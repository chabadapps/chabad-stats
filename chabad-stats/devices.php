<?php
/**
 * Chabad Stats: "Signed-in devices" in Settings: every phone and computer that opened the app, with a way to sign one out.
 * Option cbv_seen = {sha256(token of the sign-in): { k: how it is signed in, uid, ua, ip, at, last, m: mark of its notifications, ps: mark of the password }}, written at most every 10 minutes.
 * k: app = a sign-in of this app on its own address, wp = a WordPress sign-in, sa = a sign-in without WordPress (cbv_out = the ones closed from here). Nothing leaves this server. Screen: devices.js.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_dev_opt( $k ) { $o = get_option( $k, array() ); return is_array( $o ) ? $o : array(); }
function cbv_dev_ps( $uid ) { $u = $uid ? get_userdata( $uid ) : null; return $u ? substr( hash_hmac( 'sha256', (string) $u->user_pass, wp_salt( 'auth' ) ), 0, 16 ) : ''; }
/** The sign-in this request comes with: { h, k, uid, m }, or null. */
function cbv_dev_now() {
	$uid = get_current_user_id(); $x = null;
	if ( $uid && cbv_alone() ) { if ( wp_validate_auth_cookie() && '' !== ( $t = cbv_sa_cookie_token() ) ) $x = array( 'h' => hash( 'sha256', $t ), 'k' => 'sa', 'uid' => $uid ); }
	elseif ( $uid && '' !== ( $t = (string) wp_get_session_token() ) ) $x = array( 'h' => hash( 'sha256', $t ), 'k' => 'wp', 'uid' => $uid );
	if ( ! $x && $s = cbv_session() ) $x = array( 'h' => $s['hash'], 'k' => 'app', 'uid' => (int) $s['uid'] );
	if ( $x && ! isset( $x['m'] ) ) $x['m'] = substr( hash( 'sha256', 'push|' . $x['h'] ), 0, 16 );
	return $x;
}
/** The mark of this sign-in, kept with the notifications of the device. */
function cbv_dev_mark() { $x = cbv_dev_now(); return $x ? $x['m'] : ''; }
/** Is this sign-in still good? */
function cbv_dev_ok( $h, $r ) {
	$uid = (int) $r['uid'];
	if ( 'app' === $r['k'] ) { $s = cbv_dev_opt( 'cbv_sessions' )[ $h ] ?? null; return $s && $s['exp'] > time() && ( $s['uid'] ? cbv_uid_ok( $s['uid'] ) && $s['team'] === cbv_uid_sig( $s['uid'] ) : '' !== $s['team'] && $s['team'] === cbv_team_sig() ); }
	if ( 'wp' === $r['k'] ) { $t = $uid ? get_user_meta( $uid, 'session_tokens', true ) : null; return is_array( $t ) && isset( $t[ $h ] ) && (int) ( is_array( $t[ $h ] ) ? $t[ $h ]['expiration'] : $t[ $h ] ) > time(); }
	return 'sa' === $r['k'] && $uid && $r['ps'] === cbv_dev_ps( $uid ) && ! isset( cbv_dev_opt( 'cbv_out' )[ $h ] );
}
/** Note that this device uses the app. */
function cbv_dev_touch() {
	static $done = false; if ( $done ) return; $x = cbv_dev_now(); if ( ! $x ) return; $done = true; $o = cbv_dev_opt( 'cbv_seen' ); $r = $o[ $x['h'] ] ?? null; if ( $r && time() - (int) $r['last'] < 600 ) return;
	$o[ $x['h'] ] = array( 'k' => $x['k'], 'uid' => $x['uid'], 'm' => $x['m'], 'ps' => cbv_dev_ps( $x['uid'] ), 'ua' => substr( (string) ( $_SERVER['HTTP_USER_AGENT'] ?? '' ), 0, 250 ), 'ip' => cbv_ip_real(), 'at' => (int) ( $r['at'] ?? time() ), 'last' => time() );
	$o = array_filter( $o, function ( $y ) { return $y['last'] > time() - 31 * DAY_IN_SECONDS; } ); uasort( $o, function ( $a, $b ) { return $b['last'] <=> $a['last']; } ); update_option( 'cbv_seen', array_slice( $o, 0, 60, true ), false );
}
/** No more notifications on that device. */
function cbv_dev_quiet( $m ) { if ( '' === (string) $m ) return; $s = cbv_push_subs(); $n = count( $s ); foreach ( $s as $i => $x ) if ( $m === ( $x['ses'] ?? '' ) ) unset( $s[ $i ] ); if ( count( $s ) < $n ) cbv_push_save( $s ); }
function cbv_dev_close_wp( $uid, $h ) { $t = $uid ? get_user_meta( $uid, 'session_tokens', true ) : null; if ( is_array( $t ) && isset( $t[ $h ] ) ) { unset( $t[ $h ] ); update_user_meta( $uid, 'session_tokens', $t ); } }
function cbv_dev_close( $h, $r ) {
	if ( 'app' === $r['k'] ) { $s = cbv_dev_opt( 'cbv_sessions' ); if ( ! empty( $s[ $h ]['wp'] ) ) cbv_dev_close_wp( (int) $s[ $h ]['uid'], $s[ $h ]['wp'] ); unset( $s[ $h ] ); update_option( 'cbv_sessions', $s, false ); } // it came in through WordPress: that sign-in ends too, or it would come right back
	if ( 'wp' === $r['k'] ) cbv_dev_close_wp( (int) $r['uid'], $h );
	if ( 'sa' === $r['k'] ) { $o = array_filter( cbv_dev_opt( 'cbv_out' ), function ( $t ) { return $t > time() - 31 * DAY_IN_SECONDS; } ); $o[ $h ] = time(); update_option( 'cbv_out', $o, true ); } // a sign-in lasts 30 days at most
	cbv_dev_quiet( $r['m'] ); $o = cbv_dev_opt( 'cbv_seen' ); unset( $o[ $h ] ); update_option( 'cbv_seen', $o, false );
}
/** This device signs itself out (called just before its cookie goes). */
function cbv_dev_bye() { $x = cbv_dev_now(); if ( $x ) cbv_dev_close( $x['h'], $x ); }
add_action( 'clear_auth_cookie', function () { cbv_dev_quiet( cbv_dev_mark() ); } ); // signing out of WordPress

/** [ place, provider ] of an address, from the files on this server; not from Cloudflare's headers, those are about the one who is looking. */
function cbv_dev_where( $ip ) {
	$p = array(); if ( $ip && $db = cbv_mmdb( 'city' ) ) { $x = (array) $db->get( $ip ); $p = array_filter( array( $x['city']['names']['en'] ?? '', $x['subdivisions'][0]['names']['en'] ?? '', 'US' === ( $x['country']['iso_code'] ?? '' ) ? '' : ( $x['country']['names']['en'] ?? '' ) ) ); }
	$a = $ip ? cbv_asn_lookup( $ip ) : array(); return array( implode( ', ', $p ), (string) ( $a[1] ?? '' ) );
}

function cbv_dev_list() {
	$me = cbv_dev_now(); $all = ! get_current_user_id() || current_user_can( 'manage_options' ); $o = array();
	foreach ( cbv_dev_opt( 'cbv_seen' ) as $h => $r ) {
		if ( ! cbv_dev_ok( $h, $r ) || ( ! $all && (int) $r['uid'] !== get_current_user_id() ) ) continue; $u = $r['uid'] ? get_userdata( $r['uid'] ) : null; $d = array( '', '' ); $w = array( '', '' );
		try { $d = array( ( $y = cbv_ua( $r['ua'], array() ) )['md'] ?: $y['os'], implode( ', ', array_filter( array( $y['md'] ? $y['os'] : '', $y['br'] ) ) ) ); } catch ( Throwable $e ) {} try { $w = cbv_dev_where( $r['ip'] ); } catch ( Throwable $e ) {}
		$o[] = array( 'id' => substr( $h, 0, 20 ), 'me' => $me && $me['h'] === $h, 'who' => $u ? ( $u->display_name ?: $u->user_login ) : 'Team sign-in', 'dev' => $d[0] ?: 'Unknown device', 'sys' => $d[1], 'place' => $w[0], 'isp' => $w[1], 'ip' => $r['ip'], 'at' => (int) $r['at'], 'last' => (int) $r['last'], 'wp' => 'wp' === $r['k'] ? 1 : 0 );
	}
	usort( $o, function ( $a, $b ) { return array( $b['me'], $b['last'] ) <=> array( $a['me'], $a['last'] ); } ); return array( 'name' => 'Chabad Stats', 'items' => $o, 'all' => $all );
}
function cbv_dev_r( WP_REST_Request $q ) {
	cbv_dev_touch(); if ( 'GET' === $q->get_method() ) return cbv_dev_list(); $id = (string) $q['id']; $l = cbv_dev_list(); $me = cbv_dev_now();
	if ( preg_match( '/^[0-9a-f]{20}$/D', $id ) && in_array( $id, array_column( $l['items'], 'id' ), true ) ) foreach ( cbv_dev_opt( 'cbv_seen' ) as $h => $r ) if ( 0 === strpos( (string) $h, $id ) ) {
		if ( $me && $me['h'] === (string) $h ) return new WP_Error( 'cbv', 'This is the device you are using. Use Sign out instead.', array( 'status' => 400 ) );
		cbv_dev_close( (string) $h, $r ); return cbv_dev_list();
	}
	return new WP_Error( 'cbv', 'This device is already signed out.', array( 'status' => 404 ) );
}
add_action( 'rest_api_init', function () { register_rest_route( 'cbv/v1', '/devices', array( 'methods' => 'GET, POST', 'callback' => 'cbv_dev_r', 'permission_callback' => 'cbv_can' ) ); } );
