<?php
/**
 * REST routes for the Chabad Stats app (cbv/v1/*). All data comes from our own tables (store.php, own.php). Admins (cookie + nonce) or the Chabad Mail password session (X-CBM-Token).
 */
if ( ! defined( 'ABSPATH' ) ) exit;

/**
 * Gifts from any donation system: its server (or yours) says when a payment is complete.
 * On this server: cbv_gift_report( 'site key', array( 'amount' => 36, 'currency' => 'USD', 'txn' => 'the payment number' ), $ip, $ua ).
 * From another server: POST /wp-json/cbv/v1/api/gift with the header X-CBV-Key: the gift key (made at POST /gift-key; the read-only API keys cannot do this).
 * The same payment number is stored once, however often it is sent. True when it is on record.
 */
function cbv_gift_report( $site, array $x, $ip = '', $ua = '', $path = '/', $visit = '' ) {
	global $wpdb; $s = function ( $k, $n ) use ( $x ) { return is_scalar( $x[ $k ] ?? null ) ? mb_substr( sanitize_text_field( (string) $x[ $k ] ), 0, $n ) : ''; };
	$txn = $s( 'txn', 80 ); $amt = is_numeric( $x['amount'] ?? null ) ? round( (float) $x['amount'], 2 ) : 0; if ( '' === $txn || $amt <= 0 || ! isset( cbv_sites_base()[ $site ] ) ) return false;
	$d = array( 'form' => $s( 'form', 60 ), 'amount' => $amt, 'currency' => strtoupper( preg_replace( '/[^A-Za-z]/', '', $s( 'currency', 3 ) ) ) ?: 'USD', 'txn' => $txn, 'status' => 'complete' );
	$lock = 'cbv_gift_' . md5( $site . $txn ); if ( '1' !== (string) $wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK(%s, 5)', $lock ) ) ) return false;
	$have = false; foreach ( (array) $wpdb->get_col( $wpdb->prepare( 'SELECT data FROM ' . cbv_own_t()['hit'] . " WHERE site = %s AND t >= %d AND type = 2 AND name = 'donation' AND data LIKE %s", $site, ( time() - 100 * DAY_IN_SECONDS ) * 1000, '%"txn"%' ) ) as $j ) { $j = (array) json_decode( (string) $j, true ); if ( ( $j['txn'] ?? '' ) === $txn && cbv_gift_signed( $j ) ) { $have = true; break; } }
	$ok = $have || cbv_event( $site, 'donation', cbv_gift_sign( $d ), $path, $ip, $ua, $visit );
	$wpdb->query( $wpdb->prepare( 'SELECT RELEASE_LOCK(%s)', $lock ) ); return (bool) $ok;
}
function cbv_r_gift( WP_REST_Request $q ) {
	$b = (array) ( $q->get_json_params() ?: $q->get_body_params() ); $st = strtolower( is_scalar( $b['status'] ?? '' ) ? (string) ( $b['status'] ?? '' ) : '' );
	if ( ! in_array( $st, array( 'complete', 'completed' ), true ) ) return new WP_Error( 'status', 'Send a gift only when its payment is complete, with status = completed.', array( 'status' => 400 ) );
	$site = is_scalar( $b['site'] ?? '' ) ? (string) ( $b['site'] ?? '' ) : ''; if ( ! isset( cbv_sites_base()[ $site ] ) ) $site = cbv_site_of_origin( 'https://' . $site ); if ( ! $site ) return new WP_Error( 'site', 'Unknown website. Send its address, for example www.yoursite.org.', array( 'status' => 400 ) );
	$ip = filter_var( $b['ip'] ?? '', FILTER_VALIDATE_IP ) ?: ''; $ua = is_string( $b['ua'] ?? null ) ? substr( $b['ua'], 0, 400 ) : ''; $path = is_string( $b['path'] ?? null ) && '/' === ( $b['path'][0] ?? '' ) ? (string) strtok( $b['path'], '?#' ) : '/';
	return cbv_gift_report( $site, $b, $ip, $ua, $path, cbv_uuid( $b['visit'] ?? '' ) ) ? array( 'ok' => 1 ) : new WP_Error( 'gift', 'Not stored. A gift needs amount and txn (the payment number).', array( 'status' => 400 ) );
}
/** Only from the header: an address with the key in it would end up in logs. */
function cbv_gift_key_ok() { $k = (string) ( $_SERVER['HTTP_X_CBV_KEY'] ?? '' ); $h = (string) get_option( 'cbv_gift_key' ); return strlen( $k ) >= 32 && $h && hash_equals( $h, hash( 'sha256', $k ) ); }
/** GET: is there a key. POST {op: make | remove}: a new key is shown once and ends the old one. */
function cbv_r_gift_key( WP_REST_Request $q ) {
	$op = 'POST' === $q->get_method() ? (string) ( $q->get_json_params()['op'] ?? '' ) : ''; $k = '';
	if ( 'make' === $op ) { $k = 'cbg_' . wp_generate_password( 40, false, false ); update_option( 'cbv_gift_key', hash( 'sha256', $k ), false ); } elseif ( 'remove' === $op ) delete_option( 'cbv_gift_key' );
	return array( 'ok' => 1, 'on' => get_option( 'cbv_gift_key' ) ? 1 : 0, 'url' => rest_url( 'cbv/v1/api/gift' ) ) + ( $k ? array( 'key' => $k ) : array() );
}
add_action( 'rest_api_init', function () {
	register_rest_route( 'cbv/v1', '/api/gift', array( 'methods' => 'POST', 'callback' => 'cbv_r_gift', 'permission_callback' => 'cbv_gift_key_ok' ) );
	register_rest_route( 'cbv/v1', '/gift-key', array( 'methods' => 'GET,POST', 'callback' => 'cbv_r_gift_key', 'permission_callback' => 'cbv_can' ) );
	$r = function ( $route, $method, $cb ) { register_rest_route( 'cbv/v1', $route, array( 'methods' => $method, 'callback' => $cb, 'permission_callback' => 'cbv_can' ) ); };
	$r( '/visits', 'GET', 'cbv_r_visits' );
	$r( '/projects', 'GET', 'cbv_r_projects' );
	$r( '/visitor', 'GET', 'cbv_r_visitor' );
	$r( '/label', 'POST', 'cbv_r_label' );
	$r( '/ip', 'GET', 'cbv_r_ip' );
	$r( '/geo', 'POST', 'cbv_r_geo' );
	$r( '/bots', 'GET', 'cbv_r_bots' );
	$r( '/labels', 'GET', 'cbv_r_labels' );
	$r( '/replay', 'GET', 'cbv_r_replay' );
	$r( '/heatmap', 'GET', 'cbv_r_heatmap' );
	$r( '/site', 'POST', 'cbv_r_site' );
	$r( '/visit-intel', 'GET', function ( $q ) { return array( 'visits' => cbv_visits_by_id( explode( ',', (string) $q['id'] ) ) ); } ); // steps, evidence and single pages of up to 200 visits
} );

/** Heatmap of one page (clicks or scroll depth) from our own table. ?site=cb&from=Y-m-d&to=Y-m-d&mode=click|scroll&path=/x/ — without path, the busiest page. */
function cbv_r_heatmap( WP_REST_Request $q ) {
	global $wpdb;
	$site = (string) $q['site'];
	if ( ! isset( cbv_sites()[ $site ] ) ) return new WP_Error( 'site', 'Pick one site.', array( 'status' => 400 ) );
	$t    = cbv_today();
	$f    = cbv_ymd( $q['from'], $t );
	$e    = cbv_ymd( $q['to'], $f );
	if ( $e < $f ) list( $f, $e ) = array( $e, $f );
	$mode = 'scroll' === $q['mode'] ? 'scroll' : 'click';
	$kind = 'scroll' === $mode ? 2 : 1;
	$path = substr( (string) $q['path'], 0, 500 );
	$a    = cbv_day_ms( $f )[0]; $b = cbv_day_ms( $e )[1];
	$T    = cbv_own_t()['heat'];
	$pages = array();
	foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT path, COUNT(*) n, COUNT(DISTINCT visit) s FROM $T WHERE site = %s AND kind = %d AND t >= %d AND t < %d GROUP BY path ORDER BY n DESC LIMIT 300", $site, $kind, $a, $b ), ARRAY_A ) as $r )
		$pages[] = array( 'urlPath' => $r['path'], 'count' => (int) $r['n'], 'sessions' => (int) $r['s'] );
	if ( '' === $path && $pages ) $path = $pages[0]['urlPath'];
	$points = array(); $buckets = array();
	if ( '' !== $path ) {
		if ( 1 === $kind ) {
			foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT px, py, pw, ph, vw FROM $T WHERE site = %s AND kind = 1 AND path = %s AND t >= %d AND t < %d ORDER BY id DESC LIMIT 20000", $site, $path, $a, $b ), ARRAY_N ) as $r )
				$points[] = array( 'pageX' => (int) $r[0], 'pageY' => (int) $r[1], 'pageW' => (int) $r[2], 'pageH' => (int) $r[3], 'viewportW' => (int) $r[4], 'count' => 1 );
		} else {
			foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT MAX(pct) p, MAX(vw) w, MAX(ph) h FROM $T WHERE site = %s AND kind = 2 AND path = %s AND t >= %d AND t < %d GROUP BY visit LIMIT 20000", $site, $path, $a, $b ), ARRAY_N ) as $r )
				$buckets[] = array( 'depth' => (int) $r[0], 'sessions' => 1, 'viewportW' => (int) $r[1], 'pageH' => (int) $r[2] );
		}
	}
	return array( 'path' => $path, 'mode' => $mode, 'host' => cbv_sites()[ $site ]['host'], 'pages' => $pages, 'points' => $points, 'scroll' => array( 'buckets' => $buckets ) );
}

/** Rename a site from the Projects page (the names are our own setting, option cbv_site_names). */
function cbv_r_site( WP_REST_Request $q ) {
	$b    = $q->get_json_params();
	$site = (string) ( $b['site'] ?? '' );
	$name = trim( sanitize_text_field( (string) ( $b['name'] ?? '' ) ) );
	if ( ! isset( cbv_sites_base()[ $site ] ) || '' === $name ) return new WP_Error( 'bad', 'Missing name', array( 'status' => 400 ) );
	$n = (array) get_option( 'cbv_site_names', array() );
	$n[ $site ] = substr( $name, 0, 100 );
	update_option( 'cbv_site_names', $n, false );
	delete_transient( 'cbv_projects' );
	return array( 'ok' => 1, 'name' => $name );
}

function cbv_r_replay( WP_REST_Request $q ) {
	$site = (string) $q['site'];
	$id   = cbv_uuid( $q['id'] );
	if ( ! isset( cbv_sites()[ $site ] ) || ! $id ) return new WP_Error( 'bad', 'Bad request', array( 'status' => 400 ) );
	$files = (array) glob( CBV_DATA . "/replays/$site/*/$id.jsonl.gz" );
	if ( ! $files ) return new WP_Error( 'none', 'This recording is no longer kept (recordings are kept ' . (int) cbv_opt( 'keep' ) . ' days).', array( 'status' => 404 ) );
	sort( $files );
	cbv_replay_send( $files );
}
/** Sends recording files as {"events":[…]} and ends the request (also used for shared replays, share.php). */
function cbv_replay_send( array $files ) {
	@set_time_limit( 120 );
	while ( ob_get_level() ) ob_end_clean();
	nocache_headers();
	header( 'Content-Type: application/json; charset=utf-8' );
	header( 'Cache-Control: no-store, no-cache, must-revalidate, max-age=0, private' );
	header( 'X-Robots-Tag: noindex' );
	$gz = false !== strpos( (string) ( $_SERVER['HTTP_ACCEPT_ENCODING'] ?? '' ), 'gzip' ) && function_exists( 'deflate_init' );
	$z  = null;
	if ( $gz ) { header( 'Content-Encoding: gzip' ); header( 'Vary: Accept-Encoding' ); $z = deflate_init( ZLIB_ENCODING_GZIP, array( 'level' => 4 ) ); }
	$put = function ( $s, $end = false ) use ( $z ) { echo $z ? deflate_add( $z, $s, $end ? ZLIB_FINISH : ZLIB_NO_FLUSH ) : $s; };
	$put( '{"events":[' );
	$first = true;
	foreach ( $files as $f ) {
		$h = @gzopen( $f, 'rb' );
		if ( ! $h ) continue;
		$buf = '';
		while ( ! gzeof( $h ) ) {
			$buf .= gzread( $h, 1 << 20 );
			while ( false !== ( $nl = strpos( $buf, "\n" ) ) ) {
				$line = trim( substr( $buf, 0, $nl ) ); $buf = substr( $buf, $nl + 1 );
				if ( strlen( $line ) > 2 && '[' === $line[0] ) { $put( ( $first ? '' : ',' ) . substr( $line, 1, -1 ) ); $first = false; }
			}
		}
		gzclose( $h );
	}
	$put( ']}', true );
	exit;
}

function cbv_r_labels() {
	$out = array();
	foreach ( cbv_labels()['l'] as $id => $l ) $out[] = array( 'id' => $id, 'n' => $l['n'], 'a' => ! empty( $l['a'] ), 'h' => ! empty( $l['h'] ), 'ref' => $l['ref'] ?? null, 'keys' => count( (array) $l['k'] ), 't' => $l['t'] ?? 0 );
	usort( $out, function ( $a, $b ) { return strcasecmp( $a['n'], $b['n'] ); } );
	return array( 'labels' => $out );
}

function cbv_req_sites( $s ) {
	$all = cbv_sites();
	return ( $s && isset( $all[ $s ] ) ) ? array( $s ) : array_keys( $all );
}
function cbv_ymd( $s, $def ) { return preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $s ) ? $s : $def; }

/** Visits + clicks for a range. ?site=all|key…  &from=Y-m-d&to=Y-m-d  or  &last24=1
 *  &multi=2026-12-15:2026-12-15,last24 answers several ranges in one request: { multi: [answer, …] }.
 *  &scope=human (people and brief visits) | auto (likely automated, known bots) | all; without it everything, as always.
 *  Steps, evidence and single pages (jr, w, m.pages) come with ranges of up to two days or &full=1; for longer ones ask /visit-intel?id=…
 */
function cbv_r_visits( WP_REST_Request $q ) {
	$sites = cbv_req_sites( $q['site'] );
	$o     = array( 'scope' => (string) $q['scope'], 'full' => ! empty( $q['full'] ) );
	if ( $q['multi'] ) {
		$out = array();
		foreach ( array_slice( explode( ',', (string) $q['multi'] ), 0, 6 ) as $p ) {
			if ( 'last24' === $p ) $out[] = cbv_visits_answer( $sites, array( 'mins' => 0, 'last24' => 1, 'from' => '', 'to' => '' ) + $o );
			elseif ( preg_match( '/^(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/', $p, $m ) ) $out[] = cbv_visits_answer( $sites, array( 'mins' => 0, 'last24' => 0, 'from' => $m[1], 'to' => $m[2] ) + $o );
			else $out[] = null;
		}
		return array( 'multi' => $out );
	}
	return cbv_visits_answer( $sites, array( 'mins' => $q['mins'], 'last24' => $q['last24'], 'from' => $q['from'], 'to' => $q['to'] ) + $o );
}
function cbv_in_scope( $v, $scope ) { return 'human' === $scope ? in_array( $v['cl'], array( 'human', 'brief' ), true ) : ( 'auto' === $scope ? in_array( $v['cl'], array( 'auto', 'bot' ), true ) : true ); }
function cbv_visits_answer( array $sites, array $a ) {
	$cut = 0;
	if ( $a['mins'] ) { // Realtime: the last few minutes only
		$to   = ( time() + 60 ) * 1000;
		$from = $to - max( 5, min( 180, (int) $a['mins'] ) ) * 60000 - 60000;
	} elseif ( $a['last24'] ) {
		$to   = ( time() + 60 ) * 1000;
		$from = $to - DAY_IN_SECONDS * 1000 - 60000;
	} else {
		$t    = cbv_today();
		$f    = cbv_ymd( $a['from'], $t );
		$e    = cbv_ymd( $a['to'], $f );
		if ( $e < $f ) list( $f, $e ) = array( $e, $f );
		$days = cbv_days_between( $f, $e );
		if ( count( $days ) > 92 ) { $f = $days[ count( $days ) - 92 ]; $cut = 1; }
		$from = cbv_day_ms( $f )[0];
		$to   = cbv_day_ms( $e )[1];
	}
	$full = ! empty( $a['full'] ) || $to - $from <= 2 * DAY_IN_SECONDS * 1000 + 7200000;
	$by   = $a['mins'] ? 'active' : 'start';
	$one  = 1 === count( $sites ) ? $sites[0] : '';
	// One site shown: still say which of our other sites the same visitor's journey went through.
	$visits = cbv_visits( $one ? array_keys( cbv_sites() ) : $sites, $from, $to, $by, $full && ! $one );
	if ( $one ) {
		$b = array();
		foreach ( $visits as $v ) $b[ $v['id'] ] = array( $v['s'], $v['t0'], $v['from'] ?? '' );
		$groups = array();
		foreach ( $b as $id => $v ) { $r = $id; $n = 0; while ( '' !== $b[ $r ][2] && isset( $b[ $b[ $r ][2] ] ) && $n++ < 20 ) $r = $b[ $r ][2]; $groups[ $r ][] = $id; }
		$also = array();
		foreach ( $groups as $g ) {
			if ( count( $g ) < 2 ) continue;
			usort( $g, function ( $x, $y ) use ( $b ) { return $b[ $x ][1] <=> $b[ $y ][1]; } );
			$list = array();
			foreach ( $g as $id ) if ( end( $list ) !== $b[ $id ][0] ) $list[] = $b[ $id ][0];
			foreach ( $g as $id ) $also[ $id ] = $list;
		}
		$visits = array_values( array_filter( $visits, function ( $v ) use ( $one ) { return $v['s'] === $one; } ) );
		if ( $full ) $visits = cbv_visits_more( $visits );
		foreach ( $visits as &$v ) if ( isset( $also[ $v['id'] ] ) ) $v['also'] = $also[ $v['id'] ];
		unset( $v );
	}
	if ( ! empty( $a['scope'] ) ) $visits = array_values( array_filter( $visits, function ( $v ) use ( $a ) { return cbv_in_scope( $v, $a['scope'] ); } ) );
	foreach ( $visits as &$v ) { $c = array(); foreach ( $v['p'] as $p ) foreach ( cbv_page_cats( $v['s'], $p[1] ) ?: array( '-' ) as $x ) $c[ $x ] = 1; $v['cg'] = array_map( 'strval', array_keys( $c ) ); } // content groups of its pages, '-' = a page in none: the same as the filter "cat" of the reports
	unset( $v );
	$labels = array();
	foreach ( cbv_labels()['l'] as $id => $l ) $labels[ $id ] = array( 'n' => $l['n'], 'a' => ! empty( $l['a'] ), 'h' => ! empty( $l['h'] ) ); // h = hidden: the app leaves this visitor out of lists and reports
	$clicks = cbv_clicks( $sites, $from, $to );
	// h: a fingerprint of the answer. The app keeps the last answer on the device and draws the screen again only when this changes.
	return array( 'from' => $from, 'to' => $to, 'now' => time() * 1000, 'h' => md5( (string) wp_json_encode( array( $visits, $clicks, $labels ) ) ), 'visits' => $visits, 'clicks' => $clicks, 'labels' => $labels,
		'full' => $full ? 1 : 0, 'capped' => $cut, 'measured_since' => cbv_measured_since(), 'totals_days' => 30 ); // tv / tp count the visitor's last 30 days
}

/** Projects (home): page views per site today / yesterday / this month / total, and one number per day for the small traffic chart. */
function cbv_r_projects() {
	global $wpdb;
	$c = get_transient( 'cbv_projects' );
	if ( $c ) return $c;
	$today = cbv_today();
	$dt    = function ( $mod ) use ( $today ) { return ( new DateTime( $today, cbv_tz() ) )->modify( $mod )->format( 'Y-m-d' ); };
	$yest  = $dt( '-1 day' );
	$month = substr( $today, 0, 8 ) . '01';
	$days  = cbv_days_between( max( $dt( '-29 days' ), cbv_first_day() ), $today );
	$T     = cbv_own_t()['hit'];
	$sum   = function ( $a, $b = null ) { return 'SUM(t >= ' . (int) $a . ( null === $b ? '' : ' AND t < ' . (int) $b ) . ')'; };
	$cols  = array( $sum( cbv_day_ms( $today )[0] ), $sum( cbv_day_ms( $yest )[0], cbv_day_ms( $yest )[1] ), $sum( cbv_day_ms( $month )[0] ), $sum( cbv_day_ms( cbv_first_day() )[0] ) );
	foreach ( $days as $d ) $cols[] = $sum( cbv_day_ms( $d )[0], cbv_day_ms( $d )[1] );
	foreach ( $cols as $i => $c ) $cols[ $i ] = "$c c$i"; // named: wpdb merges columns that have the same text
	$by = array();
	foreach ( $wpdb->get_results( "SELECT site, " . implode( ', ', $cols ) . " FROM $T WHERE type = 1 GROUP BY site", ARRAY_N ) as $r ) $by[ $r[0] ] = array_map( 'intval', array_slice( $r, 1 ) );
	$rows = array();
	foreach ( cbv_sites() as $k => $s ) {
		$x = $by[ $k ] ?? array_fill( 0, 4 + count( $days ), 0 );
		$rows[] = array( 'k' => $k, 'name' => $s['name'], 'id' => $s['id'], 'today' => $x[0], 'yest' => $x[1], 'month' => $x[2], 'total' => $x[3], 'spark' => array_slice( $x, 4 ) );
	}
	$out = array( 'rows' => $rows, 'first' => cbv_first_day(), 'at' => time() );
	set_transient( 'cbv_projects', $out, 90 );
	return $out;
}

/** Magnify: every visit of one visitor (all their sessions, stitched by our visitor id). */
function cbv_r_visitor( WP_REST_Request $q ) {
	global $wpdb;
	$site = (string) $q['site'];
	if ( ! isset( cbv_sites()[ $site ] ) ) return new WP_Error( 'site', 'Unknown site', array( 'status' => 400 ) );
	$sid  = cbv_uuid( $q['sid'] );
	$vid  = cbv_vid( $q['vid'] );
	$t    = cbv_t()['v'];
	$sess = $sid ? array( $sid ) : array();
	if ( $vid ) $sess = array_merge( $sess, $wpdb->get_col( $wpdb->prepare( "SELECT DISTINCT sess FROM $t WHERE vid = %s AND site = %s", $vid, $site ) ) );
	$sess = array_values( array_unique( array_filter( $sess ) ) );
	if ( ! $sess ) return new WP_Error( 'none', 'Visitor not found', array( 'status' => 404 ) );
	$now = time() * 1000;
	$a   = max( cbv_day_ms( cbv_first_day() )[0], $now - 92 * DAY_IN_SECONDS * 1000 );
	$sess = array_slice( $sess, 0, 60 );
	$sin  = implode( ',', array_fill( 0, count( $sess ), '%s' ) );
	$rng  = $wpdb->get_row( $wpdb->prepare( 'SELECT MIN(t0) a, MAX(t1) b FROM ' . cbv_own_t()['sess'] . " WHERE site = %s AND t1 >= %d AND sess IN ($sin)", array_merge( array( $site, $a ), $sess ) ), ARRAY_A );
	$visits = array();
	if ( $rng && $rng['a'] ) {
		$from = cbv_day_ms( wp_date( 'Y-m-d', (int) ( $rng['a'] / 1000 ), cbv_tz() ) )[0];
		$to   = cbv_day_ms( wp_date( 'Y-m-d', (int) ( $rng['b'] / 1000 ), cbv_tz() ) )[1];
		foreach ( cbv_visits( array( $site ), $from, $to ) as $v ) if ( in_array( $v['sid'], $sess, true ) ) $visits[] = $v;
		$visits = $visits ? cbv_visits_more( $visits ) : array();
		usort( $visits, function ( $x, $y ) { return $y['t1'] <=> $x['t1']; } );
	}
	$in  = implode( ',', array_fill( 0, count( $sess ), '%s' ) );
	$ips = $wpdb->get_results( $wpdb->prepare(
		"SELECT ip, isp, asn, MIN(created) first, MAX(updated) last, COUNT(*) visits FROM $t WHERE site = %s AND (sess IN ($in)" . ( $vid ? ' OR vid = %s' : '' ) . ') GROUP BY ip, isp, asn ORDER BY last DESC',
		array_merge( array( $site ), $sess, $vid ? array( $vid ) : array() ) ), ARRAY_A );
	foreach ( $ips as &$i ) { $i['first'] = strtotime( $i['first'] . ' UTC' ) * 1000; $i['last'] = strtotime( $i['last'] . ' UTC' ) * 1000; }
	unset( $i );
	$labels = array();
	foreach ( cbv_labels()['l'] as $lid => $l ) $labels[ $lid ] = array( 'n' => $l['n'], 'a' => ! empty( $l['a'] ) );
	$clicks = array();
	if ( $visits ) {
		$ids = wp_list_pluck( $visits, 'id' );
		$vin = implode( ',', array_fill( 0, count( $ids ), '%s' ) );
		foreach ( $wpdb->get_results( $wpdb->prepare( 'SELECT visit, type, url, page, created FROM ' . cbv_t()['c'] . " WHERE visit IN ($vin) ORDER BY id", $ids ), ARRAY_A ) as $c ) {
			$clicks[] = array( 'v' => $c['visit'], 'ty' => $c['type'], 'u' => $c['url'], 'pg' => $c['page'], 't' => strtotime( $c['created'] . ' UTC' ) * 1000 );
		}
	}
	return array( 'site' => $site, 'sessions' => $sess, 'visits' => $visits, 'ips' => $ips, 'labels' => $labels, 'clicks' => $clicks,
		'key' => cbv_mem_key( $site, $vid, $sid ), 'note' => cbv_note_view( cbv_mem_key( $site, $vid, $sid ) ), 'history_days' => 92, 'measured_since' => cbv_measured_since() );
}

/** Labels: save (new or existing), rename, alert on/off, delete. */
function cbv_r_label( WP_REST_Request $q ) {
	$b  = $q->get_json_params();
	$L  = cbv_labels();
	$op = (string) ( $b['op'] ?? 'save' );
	$id = (string) ( $b['id'] ?? '' );
	$name = trim( sanitize_text_field( (string) ( $b['name'] ?? '' ) ) );
	if ( 'delete' === $op ) { unset( $L['l'][ $id ] ); cbv_labels_save( $L ); return array( 'ok' => 1 ); }
	if ( 'alert' === $op && isset( $L['l'][ $id ] ) ) { $L['l'][ $id ]['a'] = ! empty( $b['on'] ); cbv_labels_save( $L ); return array( 'ok' => 1 ); }
	if ( 'hide' === $op && isset( $L['l'][ $id ] ) ) { $L['l'][ $id ]['h'] = ! empty( $b['on'] ); cbv_labels_save( $L ); return array( 'ok' => 1 ); }
	if ( 'rename' === $op && isset( $L['l'][ $id ] ) && $name ) { $L['l'][ $id ]['n'] = substr( $name, 0, 60 ); cbv_labels_save( $L ); return array( 'ok' => 1 ); }
	if ( 'save' !== $op || '' === $name ) return new WP_Error( 'bad', 'Missing name', array( 'status' => 400 ) );
	// keys of the visitor being labelled
	$v    = (array) ( $b['visit'] ?? array() );
	$keys = array();
	if ( cbv_vid( $v['vid'] ?? '' ) ) $keys[] = 'v:' . $v['vid'];
	if ( filter_var( $v['ip'] ?? '', FILTER_VALIDATE_IP ) ) $keys[] = cbv_ipsig( $v['ip'], (string) ( $v['md'] ?? '' ), (string) ( $v['br'] ?? '' ) );
	if ( cbv_uuid( $v['sid'] ?? '' ) ) $keys[] = 's:' . $v['sid'];
	if ( ! $keys ) return new WP_Error( 'bad', 'Nothing to label', array( 'status' => 400 ) );
	$ka = cbv_vid( $v['vid'] ?? '' ) ? array() : array_values( preg_grep( '/^i:/', $keys ) ); // no browser id: the address itself is what you name
	// drop these keys from any other label first
	foreach ( $L['l'] as $lid => &$l ) { $l['k'] = array_values( array_diff( (array) $l['k'], $keys ) ); foreach ( array( 'ka', 'sg' ) as $x ) if ( ! empty( $l[ $x ] ) ) $l[ $x ] = array_values( array_diff( (array) $l[ $x ], $keys ) ); }
	unset( $l );
	if ( ! $id || ! isset( $L['l'][ $id ] ) ) {
		foreach ( $L['l'] as $lid => $l ) if ( 0 === strcasecmp( $l['n'], $name ) ) { $id = $lid; break; } // same name = same person
	}
	if ( ! $id || ! isset( $L['l'][ $id ] ) ) { $L['seq']++; $id = 'L' . $L['seq']; $L['l'][ $id ] = array( 'n' => '', 'k' => array(), 'a' => false, 't' => time() ); }
	$L['l'][ $id ]['n'] = substr( $name, 0, 60 );
	$L['l'][ $id ]['k'] = array_values( array_unique( array_merge( $L['l'][ $id ]['k'], $keys ) ) );
	if ( $ka ) $L['l'][ $id ]['ka'] = array_values( array_unique( array_merge( (array) ( $L['l'][ $id ]['ka'] ?? array() ), $ka ) ) );
	if ( isset( $b['alert'] ) ) $L['l'][ $id ]['a'] = ! empty( $b['alert'] );
	if ( isset( $b['hide'] ) ) $L['l'][ $id ]['h'] = ! empty( $b['hide'] );
	$site = (string) ( $v['s'] ?? '' );
	if ( isset( cbv_sites()[ $site ] ) ) $L['l'][ $id ]['ref'] = array( 'site' => $site, 'sid' => cbv_uuid( $v['sid'] ?? '' ), 'vid' => cbv_vid( $v['vid'] ?? '' ) );
	foreach ( $L['l'] as $lid => $l ) if ( ! $l['k'] && $lid !== $id ) unset( $L['l'][ $lid ] );
	cbv_labels_save( $L );
	return array( 'ok' => 1, 'id' => $id );
}

/** Lookup IP: our ISP data + every visit we have from that IP. */
function cbv_r_ip( WP_REST_Request $q ) {
	global $wpdb;
	$ip = trim( (string) $q['ip'] );
	if ( ! filter_var( $ip, FILTER_VALIDATE_IP ) ) return new WP_Error( 'bad', 'That is not an IP address.', array( 'status' => 400 ) );
	list( $asn, $isp, $cc ) = cbv_asn_lookup( $ip );
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT site, sess, visit, vid, browser, os, model, hits, created, updated FROM ' . cbv_t()['v'] . ' WHERE ip = %s ORDER BY updated DESC LIMIT 300', $ip ), ARRAY_A );
	foreach ( $rows as &$r ) { $r['created'] = strtotime( $r['created'] . ' UTC' ) * 1000; $r['updated'] = strtotime( $r['updated'] . ' UTC' ) * 1000; }
	unset( $r );
	return array( 'ip' => $ip, 'asn' => $asn, 'isp' => $isp, 'cc' => $cc, 'rows' => $rows, 'host' => '' );
}

function cbv_r_geo( WP_REST_Request $q ) {
	$p = (array) ( $q->get_json_params()['places'] ?? array() );
	$p = array_slice( array_filter( array_map( 'strval', $p ) ), 0, 3000 );
	return array( 'pos' => (object) cbv_geo_lookup( array_fill_keys( $p, true ) ) );
}

function cbv_r_bots( WP_REST_Request $q ) {
	$t = cbv_today();
	$f = cbv_ymd( $q['from'], ( new DateTime( $t, cbv_tz() ) )->modify( '-6 days' )->format( 'Y-m-d' ) );
	$e = cbv_ymd( $q['to'], $t );
	return cbv_bots_report( cbv_req_sites( $q['site'] ), $f, $e );
}
