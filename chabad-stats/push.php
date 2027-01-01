<?php
/**
 * Notifications on your phone or computer (web push): new visits, visitors you asked about, smart alerts. The message itself never passes
 * through the push service: it only wakes the device, which then fetches the text from here. Nothing is sent on Shabbos and Yom Tov.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_push_ready() { return function_exists( 'openssl_pkey_new' ) && '' !== cbv_vapid_pub(); }
function cbv_push_table() { global $wpdb; return $wpdb->prefix . 'cbv_push_q'; }
function cbv_push_install() {
	global $wpdb;
	$wpdb->query( 'CREATE TABLE IF NOT EXISTS ' . cbv_push_table() . ' ( id bigint unsigned NOT NULL AUTO_INCREMENT, sub_id varchar(32) NOT NULL, payload text NOT NULL, created_at datetime NOT NULL, PRIMARY KEY (id), KEY sub_id (sub_id) ) ' . $wpdb->get_charset_collate() );
}

/* ---------- this website's own key for the push services (VAPID), made once ---------- */
function cbv_vapid_key() {
	$f = CBV_DATA . '/vapid.pem';
	if ( ! is_file( $f ) ) {
		if ( ! is_dir( CBV_DATA ) ) return null;
		$k = openssl_pkey_new( array( 'curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC ) );
		if ( ! $k || ! openssl_pkey_export( $k, $pem ) ) return null;
		if ( ! file_put_contents( $f, $pem ) ) return null;
		@chmod( $f, 0600 );
		$d = openssl_pkey_get_details( $k );
		update_option( 'cbv_vapid_pub', cbv_b64u( "\x04" . str_pad( $d['ec']['x'], 32, "\0", STR_PAD_LEFT ) . str_pad( $d['ec']['y'], 32, "\0", STR_PAD_LEFT ) ), false );
	}
	return openssl_pkey_get_private( file_get_contents( $f ) );
}
function cbv_vapid_pub() { if ( ! get_option( 'cbv_vapid_pub' ) || ! is_file( CBV_DATA . '/vapid.pem' ) ) cbv_vapid_key(); return (string) get_option( 'cbv_vapid_pub' ); }
function cbv_der2raw( $der ) { // DER ECDSA signature → raw 64-byte r||s
	$o = 2 + ( ( ord( $der[1] ) & 0x80 ) ? ( ord( $der[1] ) & 0x7f ) : 0 ); $out = '';
	for ( $i = 0; $i < 2; $i++ ) { $len = ord( $der[ $o + 1 ] ); $out .= str_pad( ltrim( substr( $der, $o + 2, $len ), "\0" ), 32, "\0", STR_PAD_LEFT ); $o += 2 + $len; }
	return $out;
}
function cbv_vapid_auth( $endpoint ) {
	$p = parse_url( $endpoint );
	$h = cbv_b64u( wp_json_encode( array( 'typ' => 'JWT', 'alg' => 'ES256' ) ) );
	$c = cbv_b64u( wp_json_encode( array( 'aud' => $p['scheme'] . '://' . $p['host'], 'exp' => time() + 12 * 3600, 'sub' => CBV_URL . '/' ) ) );
	$key = cbv_vapid_key();
	if ( ! $key || ! openssl_sign( "$h.$c", $der, $key, OPENSSL_ALGO_SHA256 ) ) return null;
	return 'vapid t=' . "$h.$c." . cbv_b64u( cbv_der2raw( $der ) ) . ', k=' . cbv_vapid_pub();
}

function cbv_push_subs() { $s = get_option( 'cbv_push_subs', array() ); return is_array( $s ) ? $s : array(); }
function cbv_push_save( $s ) { update_option( 'cbv_push_subs', $s, false ); }

function cbv_push_freqs() { return array( 'now' => 0, '15m' => 900, '1h' => 3600, '3h' => 10800, '1d' => 86400 ); }
function cbv_push_prefs( $p ) {
	$p = (array) $p; $f = (string) ( $p['freq'] ?? 'now' );
	$k = array(); foreach ( array_keys( function_exists( 'cbv_alert_kinds' ) ? cbv_alert_kinds() : array() ) as $x ) $k[ $x ] = ! isset( $p['kinds'][ $x ] ) || ! empty( $p['kinds'][ $x ] ); // smart alerts this device wants
	$off = array_values( array_intersect( array_keys( cbv_sites_base() ), (array) ( $p['off'] ?? array() ) ) ); // websites this device does not want to hear about
	return array( 'visits' => ! empty( $p['visits'] ), 'alerts' => ! empty( $p['alerts'] ), 'freq' => isset( cbv_push_freqs()[ $f ] ) ? $f : 'now', 'kinds' => $k, 'off' => $off, 'after' => ! isset( $p['after'] ) || ! empty( $p['after'] ) ); // after = send what waited when Shabbos ends
}
/** Is now a time when nothing is pushed? Chabad Mail's nightly quiet hours still count; its fixed Friday 3 PM rule does not, the real times do. */
function cbv_push_quiet( $ts = null ) {
	$ts = $ts ?: time();
	if ( cbv_quiet_now( $ts ) ) return true;
	if ( ! function_exists( 'cbm_quiet' ) ) return false;
	$q = cbm_quiet(); if ( empty( $q['on'] ) ) return false;
	$now = ( new DateTime( '@' . $ts ) )->setTimezone( cbv_tz() )->format( 'H:i' );
	return $q['from'] <= $q['to'] ? ( $now >= $q['from'] && $now < $q['to'] ) : ( $now >= $q['from'] || $now < $q['to'] );
}
function cbv_push_hold( $id, $item ) {
	$h = get_option( 'cbv_push_held', array() ); $h = is_array( $h ) ? $h : array();
	$h[ $id ][] = $item + array( 'at' => time() ); $h[ $id ] = array_slice( $h[ $id ], -40 );
	update_option( 'cbv_push_held', $h, false );
}
/** When it is over: up to three by themselves, more as one list. */
function cbv_push_release() {
	$h = get_option( 'cbv_push_held', array() ); if ( ! is_array( $h ) || ! $h || cbv_push_quiet() || ! cbv_push_ready() ) return 0;
	delete_option( 'cbv_push_held' );
	$n = 0; $subs = cbv_push_subs();
	foreach ( $h as $id => $L ) {
		if ( ! isset( $subs[ $id ] ) || empty( cbv_push_prefs( $subs[ $id ]['prefs'] )['after'] ) ) continue;
		if ( count( $L ) <= 3 ) foreach ( $L as $x ) cbv_push_queue( $id, $x['title'], wp_date( 'D g:i a', $x['at'], cbv_tz() ) . ' · ' . $x['body'], $x['url'], $x['tag'], $x['of'] ?? null );
		else {
			$names = array(); foreach ( $L as $x ) { $t = $x['title']; if ( ! empty( $x['of'] ) ) $t = cbv_push_title( ...$x['of'] ); $names[ $t ] = ( $names[ $t ] ?? 0 ) + 1; }
			$txt = array(); foreach ( $names as $t => $c ) $txt[] = $t . ( $c > 1 ? ' (' . $c . ' times)' : '' );
			cbv_push_queue( $id, count( $L ) . ' alerts while notifications rested', mb_substr( implode( ' · ', $txt ), 0, 240 ), CBV_URL . '/#/activity', 'cbv-held' );
		}
		if ( cbv_push_wake( $id ) ) $n++;
	}
	return $n;
}
add_action( 'cbv_alert_tick', 'cbv_push_release', 25 );
/** A smart alert (settings.php, cbv_alert_raise) to every device that wants its kind and website. */
function cbv_push_alert( $kind, $site, $title, $text, $url, $tag ) {
	if ( ! cbv_push_ready() ) return 0;
	$quiet = cbv_push_quiet(); $n = 0;
	foreach ( cbv_push_subs() as $id => $s ) {
		$p = cbv_push_prefs( $s['prefs'] );
		if ( empty( $p['kinds'][ $kind ] ) || in_array( $site, $p['off'], true ) ) continue;
		$x = array( 'title' => mb_substr( $title, 0, 90 ), 'body' => mb_substr( $text, 0, 200 ), 'url' => $url, 'tag' => 'a-' . substr( md5( $tag ), 0, 12 ) );
		if ( $quiet ) { cbv_push_hold( $id, $x ); continue; }
		cbv_push_queue( $id, $x['title'], $x['body'], $x['url'], $x['tag'] );
		if ( cbv_push_wake( $id ) ) $n++;
	}
	return $n;
}
/** Places left out in Setup never notify. */
function cbv_push_skip_place( $cc, $city ) { $l = array_map( 'strtolower', (array) cbv_opt( 'skip_places' ) ); return ( $cc && in_array( strtolower( (string) $cc ), $l, true ) ) || ( $city && in_array( strtolower( trim( (string) $city ) ), $l, true ) ); }

/** Wake one device (empty push). Removes devices the push service says are gone. */
function cbv_push_wake( $id ) {
	$subs = cbv_push_subs();
	if ( empty( $subs[ $id ]['endpoint'] ) || ! cbv_push_ready() ) return false;
	$auth = cbv_vapid_auth( $subs[ $id ]['endpoint'] );
	if ( ! $auth ) return false;
	$r    = wp_remote_post( $subs[ $id ]['endpoint'], array( 'timeout' => 8, 'headers' => array( 'TTL' => '86400', 'Urgency' => 'normal', 'Authorization' => $auth, 'Content-Length' => '0' ), 'body' => '' ) );
	$code = is_wp_error( $r ) ? 0 : (int) wp_remote_retrieve_response_code( $r );
	if ( in_array( $code, array( 404, 410 ), true ) ) { unset( $subs[ $id ] ); cbv_push_save( $subs ); return false; }
	if ( $code >= 200 && $code < 300 ) { $subs[ $id ]['last_ok'] = time(); cbv_push_save( $subs ); return true; }
	return false;
}
/** Title of a visit's notification, with the names as they are now. */
function cbv_push_title( $site, $lid, $page, $maybe = 0 ) {
	$n = $lid ? ( cbv_labels()['l'][ $lid ]['n'] ?? '' ) : '';
	return mb_substr( ( '' !== $n ? ( $maybe ? 'Possibly ' : '⭐ ' ) . $n . ' · ' : '' ) . ( cbv_sites()[ $site ]['name'] ?? $site ) . ' ' . ( $page ?: '/' ), 0, 90 );
}
/** $of = array( site key, label id, page, only possibly that label ): kept with a waiting notification, so a site or label renamed meanwhile shows its new name. */
function cbv_push_queue( $id, $title, $body, $url, $tag, $of = null ) {
	global $wpdb;
	$wpdb->insert( cbv_push_table(), array( 'sub_id' => 'v' . $id, 'payload' => wp_json_encode( array( 'title' => $title, 'body' => $body, 'url' => $url, 'tag' => $tag, 'of' => $of ) ), 'created_at' => current_time( 'mysql', true ) ) );
}
/** Queue a notification for every device that wants it, then wake them. $alert = it is about a labelled visitor with "tell me when back" on. */
function cbv_push_notify( $alert, $title, $body, $url, $tag, $digest = array() ) {
	if ( ! cbv_push_ready() ) return 0;
	$quiet = cbv_push_quiet();
	$woke  = 0;
	foreach ( cbv_push_subs() as $id => $s ) {
		if ( in_array( $digest['site'] ?? '', (array) ( $s['prefs']['off'] ?? array() ), true ) ) continue;
		$now = $alert && ! empty( $s['prefs']['alerts'] ); // labelled visitors: always right away
		if ( $quiet ) { // kept for when it is over
			if ( $now ) cbv_push_hold( $id, array( 'title' => $title, 'body' => $body, 'url' => $url, 'tag' => $tag, 'of' => $digest['of'] ?? null ) );
			elseif ( ! empty( $s['prefs']['visits'] ) ) cbv_push_digest_add( $id, $digest );
			continue;
		}
		if ( ! $now && empty( $s['prefs']['visits'] ) ) continue;
		if ( ! $now && 'now' !== ( $s['prefs']['freq'] ?? 'now' ) ) { cbv_push_digest_add( $id, $digest ); continue; } // summary later
		cbv_push_queue( $id, $title, $body, $url, $tag, $digest['of'] ?? null );
		if ( cbv_push_wake( $id ) ) $woke++;
	}
	return $woke;
}

/* ---------- summaries (every 15 min / hour / 3 hours / day) ----------
   Option cbv_push_digest {device id: {n, sites: {name: n}, places: {name: n}, last: time sent}}; cbv_alert_tick (every 5 minutes) sends them. */
function cbv_push_digest_add( $id, $d ) {
	$all = get_option( 'cbv_push_digest', array() ); if ( ! is_array( $all ) ) $all = array();
	$g = $all[ $id ] ?? array( 'n' => 0, 'sites' => array(), 'places' => array(), 'last' => time() );
	$g['n']++;
	if ( ! empty( $d['site'] ) ) $g['sites'][ $d['site'] ] = ( $g['sites'][ $d['site'] ] ?? 0 ) + 1;
	if ( ! empty( $d['place'] ) ) $g['places'][ $d['place'] ] = ( $g['places'][ $d['place'] ] ?? 0 ) + 1;
	if ( count( $g['places'] ) > 60 ) { arsort( $g['places'] ); $g['places'] = array_slice( $g['places'], 0, 40, true ); }
	$all[ $id ] = $g;
	update_option( 'cbv_push_digest', $all, false );
}
function cbv_push_digest_tick() {
	if ( ! cbv_push_ready() ) return;
	if ( cbv_push_quiet() ) return; // quiet hours, Shabbos, Yom Tov: keep counting, send after
	$all  = get_option( 'cbv_push_digest', array() ); if ( ! is_array( $all ) || ! $all ) return;
	$subs = cbv_push_subs(); $F = cbv_push_freqs(); $ch = false;
	foreach ( $all as $id => $g ) {
		if ( ! isset( $subs[ $id ] ) ) { unset( $all[ $id ] ); $ch = true; continue; }
		$f = $subs[ $id ]['prefs']['freq'] ?? 'now';
		if ( empty( $g['n'] ) ) continue;
		if ( empty( cbv_push_prefs( $subs[ $id ]['prefs'] )['after'] ) && 'now' === $f ) { unset( $all[ $id ] ); $ch = true; continue; }
		$last = (int) ( $g['last'] ?? 0 );
		if ( 'now' === $f ) $due = true; // counted only while nothing was pushed
		elseif ( '1d' === $f ) { // once a day, at 8 PM (site time)
			$due = (int) wp_date( 'G', null, cbv_tz() ) >= 20 && wp_date( 'Y-m-d', $last, cbv_tz() ) !== cbv_today();
		} else {
			$due = time() - $last >= $F[ $f ] - 60;
		}
		if ( ! $due ) continue;
		arsort( $g['sites'] ); arsort( $g['places'] );
		$sites = array(); foreach ( $g['sites'] as $k => $n ) $sites[] = ( cbv_sites()[ $k ]['name'] ?? $k ) . ' ' . $n; // counted by site key, named when sent
		$per   = array( '15m' => 'in the last 15 minutes', '1h' => 'in the last hour', '3h' => 'in the last 3 hours', '1d' => 'today' );
		$per['now'] = 'while notifications rested';
		$title = $g['n'] . ' new visit' . ( 1 === (int) $g['n'] ? '' : 's' ) . ' ' . ( $per[ $f ] ?? '' );
		$body  = implode( ' · ', $sites ) . ( $g['places'] ? ' — ' . implode( ', ', array_slice( array_keys( $g['places'] ), 0, 4 ) ) . ( count( $g['places'] ) > 4 ? '…' : '' ) : '' );
		cbv_push_queue( $id, mb_substr( $title, 0, 90 ), mb_substr( $body, 0, 160 ), CBV_URL . '/#/activity', 'cbv-sum' );
		cbv_push_wake( $id );
		$all[ $id ] = array( 'n' => 0, 'sites' => array(), 'places' => array(), 'last' => time() ); $ch = true;
	}
	if ( $ch ) update_option( 'cbv_push_digest', $all, false );
}
add_action( 'cbv_alert_tick', 'cbv_push_digest_tick', 30 );

function cbv_push_fetch( $secret ) {
	global $wpdb;

	$ep = '';
	if ( 'ep' === $secret ) {
		$b  = json_decode( (string) file_get_contents( 'php://input', false, null, 0, 4096 ), true );
		$ep = is_array( $b ) && isset( $b['ep'] ) && is_string( $b['ep'] ) ? $b['ep'] : '';
		$secret = '';
	}
	nocache_headers();
	header( 'Cache-Control: no-store, max-age=0, private' );
	header( 'Content-Type: application/json; charset=utf-8' );
	header( 'X-Robots-Tag: noindex' );
	$id = ''; $key = '';
	foreach ( cbv_push_subs() as $k => $s ) {
		if ( ( '' !== $secret && hash_equals( (string) $s['secret'], $secret ) ) || ( '' !== $ep && hash_equals( (string) $s['endpoint'], $ep ) ) ) { $id = $k; $key = (string) $s['secret']; break; }
	}
	if ( ! $id || ! cbv_push_ready() ) { echo '{"items":[]}'; exit; }
	$t    = cbv_push_table();
	$rows = $wpdb->get_results( $wpdb->prepare( "SELECT payload FROM $t WHERE sub_id = %s AND created_at > %s ORDER BY id DESC LIMIT 20", 'v' . $id, gmdate( 'Y-m-d H:i:s', time() - DAY_IN_SECONDS ) ), ARRAY_A );
	$wpdb->query( $wpdb->prepare( "DELETE FROM $t WHERE sub_id = %s", 'v' . $id ) );
	$items = array_map( function ( $r ) { return json_decode( $r['payload'], true ); }, array_reverse( $rows ) );

	// under the same tag, instead of a bare "New visitor activity"
	$last = get_option( 'cbv_push_last', array() ); if ( ! is_array( $last ) ) $last = array();
	$again = 0;
	if ( $items ) { $last[ $id ] = array( 't' => time(), 'items' => array_slice( $items, -3 ) ); update_option( 'cbv_push_last', $last, false ); }
	elseif ( ! empty( $last[ $id ] ) && time() - (int) $last[ $id ]['t'] < 900 ) { $items = $last[ $id ]['items']; $again = 1; }
	foreach ( $items as &$it ) { if ( ! empty( $it['of'] ) ) $it['title'] = cbv_push_title( ...$it['of'] ); unset( $it['of'] ); }
	unset( $it );
	$out = array( 'items' => $items, 'again' => $again );
	if ( '' !== $ep ) $out['k'] = $key;
	echo wp_json_encode( $out );
	exit;
}

/* ---------- REST: this device on/off, what it wants, test ---------- */
add_action( 'rest_api_init', function () {
	foreach ( array( array( '/push', 'GET', 'cbv_push_r_info' ), array( '/push/subscribe', 'POST', 'cbv_push_r_sub' ), array( '/push/prefs', 'POST', 'cbv_push_r_prefs' ), array( '/push/unsubscribe', 'POST', 'cbv_push_r_unsub' ), array( '/push/test', 'POST', 'cbv_push_r_test' ) ) as $r )
		register_rest_route( 'cbv/v1', $r[0], array( 'methods' => $r[1], 'callback' => $r[2], 'permission_callback' => 'cbv_can' ) );
} );
function cbv_push_r_info( WP_REST_Request $q ) {
	$id = (string) $q['id']; $s = cbv_push_subs(); $m = cbv_dev_mark();
	if ( '' !== $m && isset( $s[ $id ] ) && $m !== ( $s[ $id ]['ses'] ?? '' ) ) { $s[ $id ]['ses'] = $m; cbv_push_save( $s ); } // whose sign-in it is: signing that device out stops these (devices.php)
	return array( 'ready' => cbv_push_ready(), 'key' => cbv_push_ready() ? cbv_vapid_pub() : '', 'on' => isset( $s[ $id ] ), 'k' => isset( $s[ $id ] ) ? (string) $s[ $id ]['secret'] : '', 'prefs' => cbv_push_prefs( $s[ $id ]['prefs'] ?? array( 'visits' => true, 'alerts' => true ) ), 'devices' => count( $s ) );
}
function cbv_push_r_sub( WP_REST_Request $q ) {
	$b   = (array) $q->get_json_params();
	$ep  = esc_url_raw( (string) ( $b['sub']['endpoint'] ?? '' ) );
	if ( ! $ep || ! preg_match( '#^https://#', $ep ) ) return new WP_Error( 'cbv', 'This device did not give a push address.', array( 'status' => 400 ) );
	$subs = cbv_push_subs();
	foreach ( $subs as $k => $s ) if ( $s['endpoint'] === $ep ) unset( $subs[ $k ] ); // the same device again
	$id = substr( md5( $ep ), 0, 16 );
	$subs[ $id ] = array( 'endpoint' => $ep, 'secret' => wp_generate_password( 32, false, false ), 'prefs' => cbv_push_prefs( $b['prefs'] ?? array( 'visits' => 1, 'alerts' => 1 ) ), 'ua' => substr( sanitize_text_field( $_SERVER['HTTP_USER_AGENT'] ?? '' ), 0, 160 ), 'created' => time(), 'last_ok' => 0, 'ses' => cbv_dev_mark() );
	cbv_push_save( array_slice( $subs, -20, null, true ) );
	return array( 'id' => $id, 'secret' => $subs[ $id ]['secret'] );
}
function cbv_push_r_prefs( WP_REST_Request $q ) {
	$b = (array) $q->get_json_params(); $subs = cbv_push_subs(); $id = (string) ( $b['id'] ?? '' );
	if ( ! isset( $subs[ $id ] ) ) return new WP_Error( 'cbv', 'Notifications are off on this device.', array( 'status' => 404 ) );
	$subs[ $id ]['prefs'] = cbv_push_prefs( $b['prefs'] ?? array() ); cbv_push_save( $subs );
	return array( 'ok' => 1 );
}
function cbv_push_r_unsub( WP_REST_Request $q ) { $b = (array) $q->get_json_params(); $subs = cbv_push_subs(); unset( $subs[ (string) ( $b['id'] ?? '' ) ] ); cbv_push_save( $subs ); return array( 'ok' => 1 ); }
function cbv_push_r_test( WP_REST_Request $q ) {
	$b = (array) $q->get_json_params(); $id = (string) ( $b['id'] ?? '' ); $subs = cbv_push_subs();
	if ( ! isset( $subs[ $id ] ) ) return new WP_Error( 'cbv', 'Notifications are off on this device.', array( 'status' => 404 ) );
	cbv_push_queue( $id, 'Chabad Stats', 'Notifications are working on this device.', CBV_URL . '/#/activity', 'test' );
	return cbv_push_wake( $id ) ? array( 'ok' => 1 ) : new WP_Error( 'cbv', 'The push service did not accept it. Turn notifications off and on again.', array( 'status' => 502 ) );
}

/* ---------- a new visit ----------
   An ordinary visit is told only once there are signs of a person (told = 1: a few seconds of active time or recording, with movements or
   clicks). Visitors with "tell me when back" are told at once. */
add_action( 'cbv_new_visit', function ( $r, $lid ) {
	if ( 'yes' !== cbv_visitor_notify( $r, $lid )['tell'] ) return;
	cbv_push_visit( $r, $lid, ...cbv_where( $r['ip'] ) );
}, 10, 2 );
function cbv_push_visit( $r, $lid, $cc, $rg, $ct ) {
	if ( ! cbv_push_ready() || ! cbv_push_subs() ) return;
	if ( in_array( $r['ip'], (array) cbv_opt( 'skip_ips' ), true ) ) return;
	$nt = cbv_visitor_notify( $r, $lid ); // what was chosen for this visitor: in its notes, or on its label
	if ( 'never' === $nt['tell'] ) return; // also hidden visitors (our own visits)
	$alert = 'yes' === $nt['tell'];
	if ( $alert ) {
		$c = max( 'day' === $nt['how'] ? 20 : 0, $nt['cool'] ); $k = 'cbv_nl_' . ( $lid ?: md5( $r['vid'] ?: $r['sess'] ) );
		if ( $c && get_transient( $k ) ) return;
		if ( $c ) set_transient( $k, 1, $c * HOUR_IN_SECONDS );
	}
	if ( ! $alert ) {
		if ( cbv_push_skip_place( $cc, $ct ) || cbv_push_skip_net( $r['isp'] ) ) return;
		$k = 'cbv_pn_' . floor( time() / 60 ); $n = (int) get_transient( $k ); // at most 10 a minute for ordinary visits
		if ( $n >= 10 ) return;
		set_transient( $k, $n + 1, 120 );
	}
	$place = implode( ', ', array_filter( array( $ct, preg_replace( '/^[A-Z]{2}-/', '', $rg ), 'US' === $cc ? '' : $cc ) ) );
	$ref   = preg_replace( '/^www\./', '', (string) parse_url( (string) ( $r['ref'] ?? '' ), PHP_URL_HOST ) );
	$own   = preg_replace( '/^www\./', '', cbv_sites_base()[ $r['site'] ]['host'] );
	$of    = array( $r['site'], $lid, $r['page'], $lid && 'network' === ( $r['lm'] ?? '' ) ? 1 : 0 );
	$title = cbv_push_title( ...$of );
	$body  = implode( ' · ', array_filter( array( 'network' === ( $r['lm'] ?? '' ) ? 'Same address and kind of device' : '', $place, $r['md'] ?: trim( preg_replace( '/\s[\d.]+$/', '', (string) $r['br'] ) . ( $r['os'] ? ' / ' . $r['os'] : '' ) ), $r['isp'], $ref && $ref !== $own ? 'from ' . $ref : '' ) ) );
	$url   = CBV_URL . '/#/visitor?s=' . rawurlencode( $r['site'] ) . '&sid=' . rawurlencode( $r['sess'] ) . '&vid=' . rawurlencode( $r['vid'] ) . '&v=' . rawurlencode( $r['visit'] );
	cbv_push_notify( $alert, $title, mb_substr( $body, 0, 160 ), $url, 'v-' . substr( $r['visit'], 0, 13 ), array( 'site' => $r['site'], 'place' => $place, 'of' => $of ) );
}
/** Cloud computers are bots. Cloudflare, Fastly and Akamai are NOT here: iPhones with Private Relay come through them. */
function cbv_push_skip_net( $isp ) { return (bool) preg_match( '/tencent|huawei|alibaba|google(?!.*fiber)|amazon|microsoft|digitalocean|hetzner|linode|vultr|oracle|contabo|bytedance/i', (string) $isp ); }
/** One visit the collector found real (told = 1): make its notification, once. */
function cbv_push_real( $visit ) {
	global $wpdb;
	$s = cbv_own_t()['sess']; $h = cbv_own_t()['hit']; $v = cbv_t()['v'];
	$x = $wpdb->get_row( $wpdb->prepare( "SELECT v.*, s.cc, s.rg, s.ct FROM $s s JOIN $v v ON v.visit = s.visit WHERE s.visit = %s AND s.told = 1", $visit ), ARRAY_A );
	if ( ! $x ) return false; // done already, or its IP and device are not stored yet: the tick tries again
	if ( 1 !== $wpdb->query( $wpdb->prepare( "UPDATE $s SET told = 2 WHERE visit = %s AND told = 1", $visit ) ) ) return false;
	$p   = $wpdb->get_row( $wpdb->prepare( "SELECT path, rd FROM $h WHERE visit = %s AND type = 1 ORDER BY t ASC, id ASC LIMIT 1", $visit ), ARRAY_A );
	$r   = array( 'site' => $x['site'], 'sess' => $x['sess'], 'visit' => $visit, 'vid' => $x['vid'], 'ip' => $x['ip'], 'isp' => $x['isp'], 'br' => $x['browser'], 'os' => $x['os'], 'md' => $x['model'],
		'page' => (string) ( $p['path'] ?? '' ), 'ref' => empty( $p['rd'] ) ? '' : 'https://' . $p['rd'] . '/' );
	list( $lid, $r['lm'] ) = cbv_label_match( $r );
	if ( 'yes' === cbv_visitor_notify( $r, $lid )['tell'] ) return true; // was told when the visit began
	cbv_push_visit( $r, $lid, $x['cc'], $x['rg'], $x['ct'] );
	return true;
}
add_action( 'rest_api_init', function () {
	register_rest_route( 'cbv/v1', '/real', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => function () { // the tracker, with the key the collector gave it
		$b = cbv_body(); $v = cbv_uuid( $b['v'] ?? '' ); $sec = (string) get_option( 'cbv_own_secret' );
		if ( ! $v || ! $sec || ! is_string( $b['k'] ?? null ) || ! hash_equals( hash_hmac( 'sha256', 'real' . $v, $sec ), $b['k'] ) ) return cbv_cors( new WP_REST_Response( array( 'ok' => 0 ), 403 ) );
		return cbv_cors( new WP_REST_Response( array( 'ok' => (int) cbv_push_real( $v ) ), 200 ) );
	} ) );
} );
add_action( 'cbv_alert_tick', function () { // any the tracker could not hand over
	global $wpdb;
	foreach ( $wpdb->get_col( $wpdb->prepare( 'SELECT visit FROM ' . cbv_own_t()['sess'] . ' WHERE told = 1 AND t0 > %d LIMIT 50', ( time() - 2 * HOUR_IN_SECONDS ) * 1000 ) ) as $v ) cbv_push_real( $v );
}, 20 );
