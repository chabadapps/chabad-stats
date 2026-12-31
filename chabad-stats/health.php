<?php
/**
 * Tracking Health (4.0): is everything recording, storing and sending as it should?
 *   GET /health              everything, as a list of checks with ok | warn | bad and what to do
 *   GET /health/test?site=…&since=ms   test visit: page views from YOUR address since you pressed the button (asked every few seconds by the app)
 */
if ( ! defined( 'ABSPATH' ) ) exit;

add_action( 'rest_api_init', function () {
	register_rest_route( 'cbv/v1', '/health', array( 'methods' => 'GET', 'callback' => 'cbv_r_health', 'permission_callback' => 'cbv_can' ) );
	register_rest_route( 'cbv/v1', '/health/test', array( 'methods' => 'GET', 'callback' => 'cbv_r_health_test', 'permission_callback' => 'cbv_can' ) );
} );
// why an email was refused, for the page below (the address and the text of the email are not kept)
add_action( 'wp_mail_failed', function ( $e ) { $l = (array) get_option( 'cbv_mail_log', array() ); $l['err'] = mb_substr( wp_strip_all_tags( $e->get_error_message() ), 0, 160 ); $l['err_at'] = time(); update_option( 'cbv_mail_log', $l, false ); } );

/** How long a website may be silent before that is strange: time in which about 15 page views normally come, at least 6 hours. null = too few visitors to say. */
function cbv_health_sites() {
	global $wpdb; $t = cbv_own_t(); $now = (int) ( microtime( true ) * 1000 ); $H = 3600000; $out = array();
	foreach ( cbv_sites() as $s => $x ) {
		$v14  = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$t['hit']} WHERE site = %s AND type = 1 AND t > %d", $s, $now - 14 * 24 * $H ) );
		$last = (int) $wpdb->get_var( $wpdb->prepare( "SELECT MAX(t) FROM {$t['hit']} WHERE site = %s", $s ) );
		$exp  = $v14 >= 30 ? max( 6, (int) ceil( 15 / ( $v14 / 336 ) ) ) : null;
		$gap  = $last ? ( $now - $last ) / $H : null;
		$out[ $s ] = array( 's' => $s, 'name' => $x['name'], 'host' => $x['host'], 'last' => $last,
			'views24' => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$t['hit']} WHERE site = %s AND type = 1 AND t > %d", $s, $now - 24 * $H ) ), 'views14' => $v14,
			'rec' => (int) $wpdb->get_var( $wpdb->prepare( "SELECT MAX(rp_t0 + rp_ms) FROM {$t['sess']} WHERE site = %s AND rp_ms > 0 AND t0 > %d", $s, $now - 30 * 24 * $H ) ),
			'rec24' => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$t['sess']} WHERE site = %s AND rp_ms > 0 AND t0 > %d", $s, $now - 24 * $H ) ),
			'visits24' => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$t['sess']} WHERE site = %s AND t0 > %d", $s, $now - 24 * $H ) ),
			'ping' => (int) $wpdb->get_var( $wpdb->prepare( "SELECT MAX(t0 + el) FROM {$t['pg']} WHERE site = %s", $s ) ),
			'full' => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$t['sess']} WHERE site = %s AND rp_bytes > %d AND t0 > %d", $s, 30 * 1024 * 1024, $now - 30 * 24 * $H ) ),
			'expect_h' => $exp, 'silent' => null !== $exp && null !== $gap && $gap > $exp ? 1 : 0 );
	}
	return $out;
}
/** Called once an hour. Not on Shabbos and Yom Tov or in the first hours after, when visitors are fewer anyway. */
function cbv_health_alerts( $dry = false ) {
	if ( cbv_quiet_now() || cbv_quiet_now( time() - 8 * HOUR_IN_SECONDS ) ) return array();
	$out = array();
	foreach ( cbv_health_sites() as $s => $x ) if ( $x['silent'] ) {
		$h = (int) round( ( microtime( true ) * 1000 - $x['last'] ) / 3600000 );
		$out[] = array( 'health', $s, 'silent', $x['name'] . ' stopped reporting', 'Nothing was recorded for ' . $h . ' hours. Normally something comes at least every ' . $x['expect_h'] . ' hours.', cbv_app_url( 'health' ) );
	}
	if ( ! $dry ) foreach ( $out as $o ) cbv_alert_raise( ...$o );
	return $out;
}
function cbv_dir_size( $dir ) { // [files, bytes]
	$n = 0; $b = 0;
	if ( is_dir( $dir ) ) foreach ( new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $dir, FilesystemIterator::SKIP_DOTS ) ) as $f ) if ( $f->isFile() ) { $n++; $b += $f->getSize(); }
	return array( $n, $b );
}
function cbv_r_health() {
	global $wpdb; $now = time(); $c = array();
	$add = function ( $k, $ok, $n, $x, $do = '' ) use ( &$c ) { $c[] = array( 'k' => $k, 'ok' => $ok, 'n' => $n, 'x' => $x, 'do' => $do ); };
	$ago = function ( $t ) use ( $now ) { return $t ? human_time_diff( $t, $now ) . ' ago' : 'never'; };
	$sites = cbv_health_sites();
	foreach ( $sites as $x ) {
		$add( 'site-' . $x['s'], $x['silent'] ? 'bad' : ( $x['last'] ? 'ok' : 'warn' ), $x['name'], $x['last'] ? 'Last heard from ' . $ago( (int) ( $x['last'] / 1000 ) ) . ', ' . $x['views24'] . ' page views in 24 hours' . ( null === $x['expect_h'] ? '. Too few visitors to notice a silence by itself' : '' ) : 'Nothing recorded yet',
			$x['silent'] ? 'Open the website, then press Test visit. If nothing arrives, the tracking tag is missing from the page or something blocks it.' : '' );
		if ( $x['visits24'] >= 20 && ! $x['rec24'] ) $add( 'rec-' . $x['s'], 'warn', $x['name'] . ': no recordings', 'There were visits in the last 24 hours but no session recording.', 'Check that the recorder script is on the page.' );
	}
	$pl = cbv_place();
	$add( 'place', $pl['set'] ? 'ok' : 'warn', 'Shabbos and Yom Tov times', $pl['set'] ? 'Worked out for ' . ( $pl['name'] ?: 'your place' ) . '.' : 'Your place is not set. To be safe nothing is sent from Friday 1 PM until Saturday midnight, and the same around Yom Tov.', $pl['set'] ? '' : 'Enter your place in Settings.' );
	$col = array( 'n' => 0, 'err' => 0, 'by' => array() );
	$light = get_transient( 'cbv_health_door' ); // does the light door answer? (asked at most once an hour)
	if ( ! is_array( $light ) ) { $r = wp_remote_get( plugins_url( 'c.php', CBV_FILE ), array( 'timeout' => 6, 'redirection' => 0 ) ); $light = array( 'code' => is_wp_error( $r ) ? 0 : (int) wp_remote_retrieve_response_code( $r ) ); set_transient( 'cbv_health_door', $light, HOUR_IN_SECONDS ); }
	$add( 'collector', 'ok', 'Collector', 405 === $light['code'] ? 'The fast way in (c.php) answers.' : ( cbv_alone() ? 'The fast way in (c.php) did not answer from this server, so the slower one is used when needed.' : 'The fast way in (c.php) did not answer from this server. The tracker then goes through WordPress, which works too but is slower.' ) );
	$sz = get_transient( 'cbv_health_size' );
	if ( ! is_array( $sz ) ) { $r = cbv_dir_size( CBV_DATA . '/replays' ); $a = cbv_dir_size( CBV_DATA ); $sz = array( 'rn' => $r[0], 'rb' => $r[1], 'b' => $a[1] ); set_transient( 'cbv_health_size', $sz, HOUR_IN_SECONDS ); }
	$free = @disk_free_space( CBV_DATA ); $tot = @disk_total_space( CBV_DATA );
	if ( $free && $tot ) $add( 'disk', $free < 2e9 ? 'bad' : ( $free / $tot < .08 ? 'warn' : 'ok' ), 'Storage', size_format( $sz['b'], 1 ) . ' used by Chabad Stats (' . number_format( $sz['rn'] ) . ' recordings, ' . size_format( $sz['rb'], 1 ) . '). ' . size_format( $free, 1 ) . ' free on the disk.', $free / $tot < .08 ? 'The disk is nearly full. When it is full nothing can be recorded.' : '' );
	if ( ! is_writable( CBV_DATA ) ) $add( 'write', 'bad', 'Data folder', 'The folder cannot be written to.', 'Give the web server the right to write there.' );
	$full = array_sum( array_column( $sites, 'full' ) );
	$add( 'limit', $full ? 'warn' : 'ok', 'Recording limits', $full ? $full . ' recordings of the last 30 days reached 30 MB and end early.' : 'No recording reached its size limit in the last 30 days.' );
	$db = array(); foreach ( $wpdb->get_results( $wpdb->prepare( 'SELECT table_name n, table_rows r, data_length + index_length b FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name LIKE %s', $wpdb->esc_like( $wpdb->prefix . 'cbv_' ) . '%' ), ARRAY_N ) as $r ) $db[] = array( substr( $r[0], strlen( $wpdb->prefix ) ), (int) $r[1], (int) $r[2] );
	$need = array_diff( array( 'cbv_hit', 'cbv_sess', 'cbv_pg', 'cbv_sig', 'cbv_visit', 'cbv_click', 'cbv_heat' ), array_column( $db, 0 ) );
	$add( 'db', $need ? 'bad' : 'ok', 'Database', $need ? 'Missing tables: ' . implode( ', ', $need ) : count( $db ) . ' tables, ' . size_format( array_sum( array_column( $db, 2 ) ), 1 ), $need ? 'Turn the plugin off and on again: it makes what is missing.' : '' );
	$cron = array();
	foreach ( array( 'cbv_alert_tick' => array( 'Alerts and notifications', 900 ), 'cbv_daily' => array( 'Cleaning up old recordings', 10800 ), 'cbv_report_tick' => array( 'Email reports', 10800 ) ) + ( cbv_alone() ? array() : array( 'cbv_bots_hourly' => array( 'Checking who the bots are', 7200 ) ) ) as $h => $x ) {
		$n = (int) wp_next_scheduled( $h ); $late = ! $n || $now - $n > $x[1]; $cron[] = array( 'hook' => $h, 'n' => $x[0], 'next' => $n, 'late' => $late ? 1 : 0 );
	}
	$late = array_filter( array_column( $cron, 'late' ) );
	$add( 'cron', $late ? 'bad' : 'ok', 'Scheduled tasks', $late ? count( $late ) . ' did not run when they should have.' : 'All ran on time.', $late ? ( cbv_alone() ? 'They run after visits' : 'WordPress runs them when somebody opens the site' ) . '. A server cron job every 5 minutes makes them exact.' : '' );
	$ml = (array) get_option( 'cbv_mail_log', array() ); $q = count( (array) get_option( 'cbv_alert_queue', array() ) );
	$add( 'mail', ! empty( $ml['n'] ) ? 'bad' : 'ok', 'Email', ( ! empty( $ml['ok'] ) ? 'Last email handed over ' . $ago( $ml['ok'] ) : 'No email sent since this check was added' ) . ( $q ? ', ' . $q . ' waiting' : '' ) . ( cbv_quiet_now() ? ' (resting now)' : '' ) . '.' . ( ! empty( $ml['n'] ) ? ' The last ' . $ml['n'] . ' failed' . ( ! empty( $ml['err'] ) ? ': ' . $ml['err'] : '' ) . '.' : '' ), ! empty( $ml['n'] ) ? 'Check the website’s email settings.' : '' );
	$push = array(); foreach ( cbv_push_subs() as $id => $s ) $push[] = array( 'id' => $id, 'last_ok' => (int) $s['last_ok'], 'created' => (int) $s['created'], 'ua' => (string) $s['ua'] );
	$add( 'push', cbv_push_ready() ? 'ok' : 'warn', 'Notifications', cbv_push_ready() ? ( $push ? count( $push ) . ' device' . ( 1 === count( $push ) ? '' : 's' ) . ', last delivery ' . $ago( max( array_column( $push, 'last_ok' ) ) ) : 'No device has notifications on.' ) : 'Notifications are not set up on this server.' );
	$g = array( 'ok' => 0, 'why' => 'Site Kit is not active.' );
	if ( ! cbv_gsc_props() ) $g['why'] = 'Not connected.';
	elseif ( defined( 'GOOGLESITEKIT_PLUGIN_MAIN_FILE' ) ) {
		$g = get_transient( 'cbv_health_gsc' );
		if ( ! is_array( $g ) ) { try { $d = cbv_gsc_query( array_key_first( cbv_gsc_props() ), cbv_ymd_add( cbv_today(), -10 ), cbv_today(), array( 'date' ), 20 ); $g = array( 'ok' => 1, 'to' => $d ? end( $d )[0][0] : '', 'at' => $now ); } catch ( \Throwable $x ) { $g = array( 'ok' => 0, 'why' => mb_substr( $x->getMessage(), 0, 160 ), 'at' => $now ); } set_transient( 'cbv_health_gsc', $g, HOUR_IN_SECONDS ); }
	}
	if ( ! cbv_alone() ) $add( 'gsc', $g['ok'] ? 'ok' : 'warn', 'Google Search Console', $g['ok'] ? 'Answers. Newest day with numbers: ' . ( $g['to'] ?: 'none' ) . '.' : $g['why'], $g['ok'] ? '' : 'Sign in to Google again in Site Kit.' );
	return array( 'at' => $now * 1000, 'checks' => $c, 'sites' => array_values( $sites ), 'collector' => $col, 'storage' => $sz + array( 'free' => $free, 'total' => $tot ), 'db' => $db, 'cron' => $cron, 'mail' => $ml, 'push' => $push, 'gsc' => $g, 'quiet' => cbv_quiet_window( null, true ), 'my_ip' => cbv_visitor_ip() );
}
/** Test visit: the app opens the website in a private window and asks here what arrived from the same internet address. */
function cbv_r_health_test( WP_REST_Request $q ) {
	global $wpdb; $t = cbv_own_t(); $s = (string) $q['site']; $ip = cbv_visitor_ip();
	if ( ! isset( cbv_sites()[ $s ] ) ) return new WP_Error( 'bad', 'Which website?', array( 'status' => 400 ) );
	$since = max( ( time() - 900 ) * 1000, (int) $q['since'] );
	$r = $ip ? $wpdb->get_row( $wpdb->prepare( "SELECT visit, t0, t1, views, rp_ms, rp_t0, browser, os, device FROM {$t['sess']} WHERE site = %s AND ip = %s AND t1 >= %d ORDER BY t1 DESC LIMIT 1", $s, $ip, $since ), ARRAY_A ) : null;
	$u = $r ? (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$t['pg']} WHERE visit = %s", $r['visit'] ) ) : 0;
	return array( 'now' => (int) ( microtime( true ) * 1000 ), 'open' => 'https://' . cbv_sites()[ $s ]['host'] . '/', 'view' => $r ? 1 : 0, 'use' => $u ? 1 : 0, 'recording' => $r && (int) $r['rp_ms'] > 0 ? 1 : 0, 'visit' => $r ?: null,
		'steps' => array( array( 'Page view', $r ? 1 : 0 ), array( 'Active time and scrolling', $u ? 1 : 0 ), array( 'Recording', $r && (int) $r['rp_ms'] > 0 ? 1 : 0 ) ),
		'note' => 'Use a private window: visits of people signed in to the website are left out on purpose. Both windows must be on the same internet connection.' );
}
