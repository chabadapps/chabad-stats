<?php
/**
 * Settings (option cbv_settings), goals, visitor alerts, email reports, API keys, GiveWP donation → our own "donation" event.
 * Nothing is sent on Shabbos and Yom Tov (calendar.php): alerts and reports that fall then go out when it ends.
 * New in 4.0: smart alerts (cbv_alert_raise and what follows it): one place that decides whether, how often and to whom.
 */
if ( ! defined( 'ABSPATH' ) ) exit;
require_once __DIR__ . '/source.php';   // where visits come from
require_once __DIR__ . '/calendar.php'; // Shabbos and Yom Tov, Hebrew dates
require_once __DIR__ . '/health.php';   // Tracking Health

function cbv_default_goals() {
	return array(
		array( 'id' => 'donation', 'n' => 'Donation', 't' => 'event', 'm' => 'donation' ),
		array( 'id' => 'form', 'n' => 'Form sent', 't' => 'event', 'm' => 'form' ),
		array( 'id' => 'rsvp', 'n' => 'RSVP page', 't' => 'url', 'm' => 'rsvp' ),
		array( 'id' => 'download', 'n' => 'Download', 't' => 'event', 'm' => 'download' ),
		array( 'id' => 'outbound', 'n' => 'Exit link click', 't' => 'event', 'm' => 'outbound' ),
	);
}
/** Small things most people never touch (option cbv_conf): from_name, from_email = who the emails come from. The rest comes from Sites & Setup. */
function cbv_conf( $k ) {
	if ( 'skip_ips' === $k ) return (array) cbv_opt( 'skip_ips' );
	$o = get_option( 'cbv_conf' ); $o = is_array( $o ) ? $o : array();
	return $o[ $k ] ?? ( array( 'from_name' => '', 'from_email' => '', 'logs' => array() )[ $k ] ?? null );
}
/** Left-out places as the app wants them: country codes and cities, both small letters. */
function cbv_skip_places() { $l = array_values( array_map( 'strtolower', (array) cbv_opt( 'skip_places' ) ) ); return array( 'cc' => array_values( array_map( 'strtoupper', array_filter( $l, function ( $x ) { return 2 === strlen( $x ); } ) ) ), 'city' => array_values( array_filter( $l, function ( $x ) { return 2 !== strlen( $x ); } ) ) ); }
add_filter( 'cbv_boot', function ( $b ) { $b['skip'] = cbv_skip_places(); $b['has'] = array( 'games' => 0, 'gsc' => cbv_gsc_props() ? 1 : 0, 'logs' => cbv_alone() ? 0 : 1 ); return $b; } ); // logs = bots are counted here (by WordPress)
function cbv_settings() {
	$s = get_option( 'cbv_settings' );
	$d = array( 'alert_to' => (string) get_option( 'admin_email' ), 'isp_alerts' => array(), 'report_to' => (string) get_option( 'admin_email' ), 'report_freq' => 'weekly',
		'report_sites' => array_fill_keys( array_keys( cbv_sites() ), 1 ), 'goals' => cbv_default_goals(), 'api' => array(), 'hide_ips' => array() );
	return is_array( $s ) ? array_merge( $d, $s ) : $d;
}
function cbv_settings_save( $s ) { update_option( 'cbv_settings', $s, false ); }

/** What can be told about (kind => [name, on, hours before the same thing is told again, high = held visitors see it first]). */
function cbv_alert_kinds() {
	return array(
		'gift'   => array( 'Donation completed', 1, 0, 1 ),
		'conv'   => array( 'Form or registration sent', 1, 0, 1 ),
		'camp'   => array( 'A tracking link led to a form or donation', 1, 0, 1 ),
		'health' => array( 'A website stopped reporting', 1, 24, 1 ),
		'pages'  => array( 'Visitors keep reaching a missing or broken page', 1, 72, 0 ),
		'spike'  => array( 'Traffic far above normal', 1, 12, 0 ),
		'speed'  => array( 'Pages became clearly slower', 1, 168, 0 ),
		'bots'   => array( 'Unusually many bots', 0, 72, 0 ),
	);
}
function cbv_alerts() {
	$o = get_option( 'cbv_alerts' ); $o = is_array( $o ) ? $o : array(); $r = array();
	foreach ( cbv_alert_kinds() as $k => $d ) { $x = (array) ( $o['k'][ $k ] ?? array() ); $r[ $k ] = array( 'on' => (int) ( $x['on'] ?? $d[1] ), 'push' => (int) ( $x['push'] ?? 1 ), 'email' => (int) ( $x['email'] ?? 0 ), 'cool' => (int) ( $x['cool'] ?? $d[2] ) ); }
	$off = array_values( array_filter( (array) ( $o['off'] ?? array() ), 'is_string' ) ); // websites that never alert
	return array( 'k' => $r, 'off' => $off, 'spike' => max( 2, min( 20, (float) ( $o['spike'] ?? 3 ) ) ), 'spike_min' => max( 5, min( 5000, (int) ( $o['spike_min'] ?? 25 ) ) ), 'nf_min' => max( 2, min( 100, (int) ( $o['nf_min'] ?? 3 ) ) ), 'slow' => max( 10, min( 200, (int) ( $o['slow'] ?? 30 ) ) ) );
}

add_filter( 'cbv_boot', function ( $b ) { $s = cbv_settings(); $b['goals'] = $s['goals']; $b['hide'] = array_values( (array) $s['hide_ips'] ); return $b; } );

add_action( 'rest_api_init', function () {
	register_rest_route( 'cbv/v1', '/settings', array(
		array( 'methods' => 'GET', 'callback' => 'cbv_r_settings_get', 'permission_callback' => 'cbv_can' ),
		array( 'methods' => 'POST', 'callback' => 'cbv_r_settings_post', 'permission_callback' => 'cbv_can' ),
	) );
	register_rest_route( 'cbv/v1', '/alerts', array(
		array( 'methods' => 'GET', 'callback' => 'cbv_r_alerts', 'permission_callback' => 'cbv_can' ),
		array( 'methods' => 'POST', 'callback' => 'cbv_r_alerts_save', 'permission_callback' => 'cbv_can' ),
	) );
	// read-only API with a key (Settings → API)
	foreach ( array( 'visits' => 'cbv_r_visits', 'projects' => 'cbv_r_projects', 'report' => 'cbv_r_api_report', 'bots' => 'cbv_r_bots' ) as $r => $cb ) {
		register_rest_route( 'cbv/v1', '/api/' . $r, array( 'methods' => 'GET', 'callback' => $cb, 'permission_callback' => 'cbv_api_key_ok' ) );
	}
} );

function cbv_r_settings_get() {
	$s = cbv_settings();
	$keys = array();
	foreach ( (array) $s['api'] as $k ) $keys[] = array( 'id' => $k['id'], 'hint' => $k['hint'], 'name' => $k['name'], 'at' => $k['at'], 'used' => $k['used'] ?? 0 );
	$q = (array) get_option( 'cbv_alert_queue', array() );
	return array( 'alert_to' => $s['alert_to'], 'isp_alerts' => array_values( (array) $s['isp_alerts'] ), 'report_to' => $s['report_to'], 'report_freq' => $s['report_freq'],
		'report_sites' => $s['report_sites'], 'goals' => $s['goals'], 'hide_ips' => array_values( (array) $s['hide_ips'] ), 'my_ip' => cbv_ip_real(), 'api' => $keys, 'queued' => count( $q ), 'sites' => wp_list_pluck( cbv_sites(), 'name' ),
		'api_base' => rest_url( 'cbv/v1/api/' ), 'last_report' => get_option( 'cbv_last_report' ) );
}
function cbv_emails( $s ) {
	$out = array();
	foreach ( preg_split( '/[\s,;]+/', (string) $s ) as $e ) if ( is_email( $e ) ) $out[] = sanitize_email( $e );
	return implode( ', ', array_unique( $out ) );
}
function cbv_r_settings_post( WP_REST_Request $q ) {
	$b  = $q->get_json_params();
	$s  = cbv_settings();
	$op = (string) ( $b['op'] ?? 'save' );
	if ( 'save' === $op ) {
		if ( isset( $b['alert_to'] ) ) $s['alert_to'] = cbv_emails( $b['alert_to'] ) ?: (string) get_option( 'admin_email' );
		if ( isset( $b['report_to'] ) ) $s['report_to'] = cbv_emails( $b['report_to'] ) ?: (string) get_option( 'admin_email' );
		if ( isset( $b['report_freq'] ) && in_array( $b['report_freq'], array( 'daily', 'weekly', 'monthly', 'off' ), true ) ) $s['report_freq'] = $b['report_freq'];
		if ( isset( $b['report_sites'] ) && is_array( $b['report_sites'] ) ) { $rs = array(); foreach ( cbv_sites() as $k => $x ) $rs[ $k ] = empty( $b['report_sites'][ $k ] ) ? 0 : 1; $s['report_sites'] = $rs; }
		if ( isset( $b['goals'] ) && is_array( $b['goals'] ) ) {
			$g = array();
			foreach ( array_slice( $b['goals'], 0, 30 ) as $x ) {
				$n = trim( sanitize_text_field( (string) ( $x['n'] ?? '' ) ) ); $m = trim( sanitize_text_field( (string) ( $x['m'] ?? '' ) ) );
				if ( '' === $n || '' === $m ) continue;
				$g[] = array( 'id' => sanitize_key( $x['id'] ?? '' ) ?: 'g' . substr( md5( $n . $m ), 0, 6 ), 'n' => substr( $n, 0, 60 ), 't' => ( $x['t'] ?? '' ) === 'url' ? 'url' : 'event', 'm' => substr( $m, 0, 120 ) );
			}
			$s['goals'] = $g;
		}
		if ( isset( $b['isp_alerts'] ) && is_array( $b['isp_alerts'] ) ) {
			$i = array();
			foreach ( array_slice( $b['isp_alerts'], 0, 50 ) as $x ) { $asn = (int) ( $x['asn'] ?? 0 ); $nm = sanitize_text_field( (string) ( $x['name'] ?? '' ) ); if ( $asn || $nm ) $i[] = array( 'asn' => $asn, 'name' => substr( $nm, 0, 80 ) ); }
			$s['isp_alerts'] = $i;
		}
		cbv_settings_save( $s );
		return cbv_r_settings_get();
	}
	if ( 'hide_ip' === $op || 'unhide_ip' === $op ) {
		$ip = filter_var( trim( (string) ( $b['ip'] ?? '' ) ), FILTER_VALIDATE_IP );
		if ( ! $ip ) return new WP_Error( 'ip', 'That is not an IP address.', array( 'status' => 400 ) );
		$h = array_values( array_diff( (array) $s['hide_ips'], array( $ip ) ) );
		if ( 'hide_ip' === $op ) $h[] = $ip;
		$s['hide_ips'] = array_slice( $h, -200 );
		cbv_settings_save( $s );
		return cbv_r_settings_get();
	}
	if ( 'newkey' === $op ) {
		$key = 'cbv_' . wp_generate_password( 36, false, false );
		$s['api'][] = array( 'id' => substr( md5( $key ), 0, 8 ), 'hash' => hash( 'sha256', $key ), 'hint' => substr( $key, 0, 8 ) . '…' . substr( $key, -4 ), 'name' => substr( sanitize_text_field( (string) ( $b['name'] ?? 'API key' ) ), 0, 60 ), 'at' => time() );
		cbv_settings_save( $s );
		return array( 'key' => $key ) + cbv_r_settings_get();
	}
	if ( 'delkey' === $op ) {
		$s['api'] = array_values( array_filter( (array) $s['api'], function ( $k ) use ( $b ) { return $k['id'] !== ( $b['id'] ?? '' ); } ) );
		cbv_settings_save( $s );
		return cbv_r_settings_get();
	}
	if ( 'testreport' === $op ) {
		$site = isset( cbv_sites()[ $b['site'] ?? '' ] ) ? $b['site'] : cbv_home_site();
		$ok   = cbv_send_report( $site, $s['report_freq'] === 'off' ? 'weekly' : $s['report_freq'], true );
		return array( 'ok' => $ok, 'to' => $s['report_to'] );
	}
	return new WP_Error( 'bad', 'Unknown action', array( 'status' => 400 ) );
}

function cbv_api_key_ok( WP_REST_Request $q ) {
	$key = (string) ( $_SERVER['HTTP_X_CBV_KEY'] ?? ( $q['key'] ?? '' ) );
	if ( strlen( $key ) < 20 ) return false;
	$h = hash( 'sha256', $key );
	$s = cbv_settings();
	foreach ( (array) $s['api'] as $i => $k ) {
		if ( hash_equals( $k['hash'], $h ) ) {
			if ( ( $k['used'] ?? 0 ) < time() - 3600 ) { $s['api'][ $i ]['used'] = time(); cbv_settings_save( $s ); }
			return true;
		}
	}
	return false;
}
function cbv_r_api_report( WP_REST_Request $q ) {
	$site = isset( cbv_sites()[ $q['site'] ] ) ? $q['site'] : cbv_home_site();
	$t    = cbv_today();
	$f    = cbv_ymd( $q['from'], ( new DateTime( $t, cbv_tz() ) )->modify( '-6 days' )->format( 'Y-m-d' ) );
	$e    = cbv_ymd( $q['to'], $t );
	return cbv_report_data( array( $site ), $f, $e, in_array( $q['scope'], array( 'all', 'auto' ), true ) ? $q['scope'] : 'human' );
}

/* ---------- Shabbos and Yom Tov ---------- */
function cbv_is_shabbat( $ts = null ) { return cbv_quiet_now( $ts ); } // the old name, kept for callers
function cbv_mail( $to, $subject, $html ) {
	if ( cbv_is_shabbat() ) return false;
	$ok = wp_mail( $to, $subject, $html, array_merge( array( 'Content-Type: text/html; charset=UTF-8' ), is_email( cbv_conf( 'from_email' ) ) ? array( 'From: ' . preg_replace( '/[\r\n<>]/', '', (string) cbv_conf( 'from_name' ) ) . ' <' . cbv_conf( 'from_email' ) . '>' ) : array() ) );
	$l = (array) get_option( 'cbv_mail_log', array() ); $l[ $ok ? 'ok' : 'fail' ] = time(); if ( ! $ok ) $l['n'] = ( $l['n'] ?? 0 ) + 1; else $l['n'] = 0;
	update_option( 'cbv_mail_log', $l, false ); // read by Tracking Health
	return $ok;
}

/* ---------- alerts ---------- */
function cbv_alert_check( $r, $lid ) {
	$s     = cbv_settings();
	$L     = cbv_labels()['l'];
	$why   = '';
	$tkey  = '';
	$nt    = cbv_visitor_notify( $r, $lid );
	if ( 'never' === $nt['tell'] ) return;
	if ( 'yes' === $nt['tell'] ) {
		$n = $lid ? $L[ $lid ]['n'] : 'A visitor you follow';
		$why = 'network' === ( $r['lm'] ?? '' ) ? 'Possibly ' . $n . ': same address and kind of device' : $n . ' is back'; $tkey = $lid ? 'l' . $lid : 'v' . $r['vid'];
	}
	else foreach ( (array) $s['isp_alerts'] as $a ) {
		if ( ( $a['asn'] && (int) $a['asn'] === (int) $r['asn'] ) || ( ! $a['asn'] && $a['name'] && false !== stripos( $r['isp'], $a['name'] ) ) ) { $why = 'Visitor from ' . ( $r['isp'] ?: $a['name'] ); $tkey = 'i' . $r['ip']; break; }
	}
	if ( ! $why ) return;
	$mine = 'yes' === $nt['tell'];
	if ( $mine && ! $nt['email'] ) return; // this visitor: notification only
	$t = 'cbv_al_' . md5( $tkey );
	if ( get_transient( $t ) ) return; // one email per visitor per 30 minutes, or the time chosen for this visitor
	set_transient( $t, 1, max( 30 * MINUTE_IN_SECONDS, $mine ? $nt['cool'] * HOUR_IN_SECONDS : 0 ) );
	$q   = (array) get_option( 'cbv_alert_queue', array() );
	$q[] = array( 'why' => $why, 'r' => $r, 'at' => time() );
	update_option( 'cbv_alert_queue', array_slice( $q, -100 ), false );
	if ( ! cbv_is_shabbat() ) cbv_alert_flush();
}
/** What a label's owner chose for this visitor ("nt" on the label): how now|day|off, email 0|1, cool = hours. Without it: as before. */
function cbv_label_notify( $l ) {
	$n = (array) ( $l['nt'] ?? array() );
	return array( 'how' => in_array( $n['how'] ?? '', array( 'now', 'day', 'off' ), true ) ? $n['how'] : 'now', 'email' => isset( $n['email'] ) ? ( empty( $n['email'] ) ? 0 : 1 ) : 1, 'cool' => max( 0, min( 720, (int) ( $n['cool'] ?? 0 ) ) ) );
}
/** What to do about this visitor, from everything you chose: the note on the visitor (notify: always | never), then the label's "tell me when back" (a) and "nt".
 *  tell: yes = by name, at once · never = nothing at all · '' = like anybody else. A possible match (same address and device) is told as "Possibly",
 *  but it is not silenced: it may be somebody else. */
function cbv_visitor_notify( $r, $lid ) {
	$l = $lid ? ( cbv_labels()['l'][ $lid ] ?? array() ) : array(); $sure = 'network' !== ( $r['lm'] ?? '' );
	$o = cbv_label_notify( $l ); $note = '';
	if ( function_exists( 'cbv_note_get' ) ) foreach ( $lid ? array( $lid ) : array_filter( array( $r['vid'] ? $r['site'] . ':' . $r['vid'] : '', $r['sess'] ? $r['site'] . ':' . $r['sess'] : '' ) ) as $k ) { $note = (string) ( cbv_note_get( $k )['notify'] ?? '' ); if ( '' !== $note ) break; }
	if ( 'always' === $note ) $o = array( 'how' => 'now', 'cool' => 0 ) + $o;
	if ( 'never' === $note || ! empty( $l['h'] ) || ( ! empty( $l['a'] ) && 'off' === $o['how'] && 'always' !== $note ) ) $o['tell'] = $sure ? 'never' : '';
	else $o['tell'] = 'always' === $note || ! empty( $l['a'] ) ? 'yes' : '';
	return $o;
}
function cbv_alert_flush() {
	$q = (array) get_option( 'cbv_alert_queue', array() );
	if ( ! $q || cbv_is_shabbat() ) return;
	$s     = cbv_settings();
	$rows  = '';
	foreach ( $q as $a ) {
		if ( empty( $a['r'] ) ) { // a smart alert
			$rows .= '<tr><td style="padding:10px 0;border-bottom:1px solid #eee"><b style="color:#861f41">' . esc_html( $a['why'] ) . '</b><br>' . esc_html( $a['x'] ?? '' ) . '<br><span style="color:#666">' . esc_html( wp_date( 'D j M, g:i a', $a['at'], cbv_tz() ) ) . '</span><br><a href="' . esc_url( $a['u'] ?? '' ) . '">Open ›</a></td></tr>';
			continue;
		}
		$r    = $a['r'];
		$site = cbv_sites()[ $r['site'] ]['name'] ?? $r['site'];
		$link = CBV_URL . ( '/#/visitor?s=' . rawurlencode( $r['site'] ) . '&sid=' . rawurlencode( $r['sess'] ) . '&vid=' . rawurlencode( $r['vid'] ) . '&v=' . rawurlencode( $r['visit'] ) );
		$rows .= '<tr><td style="padding:10px 0;border-bottom:1px solid #eee"><b style="color:#1b4580">' . esc_html( $a['why'] ) . '</b><br>' . esc_html( $site . ( $r['page'] ? ' · ' . $r['page'] : '' ) ) .
			'<br><span style="color:#666">' . esc_html( wp_date( 'D j M, g:i a', $a['at'], cbv_tz() ) . ' · ' . trim( $r['md'] . ' ' . $r['br'] ) . ' · ' . $r['isp'] . ' (' . $r['ip'] . ')' ) . '</span><br><a href="' . esc_url( $link ) . '">See this visitor ›</a></td></tr>';
	}
	$subj = count( $q ) === 1 && empty( $q[0]['r'] ) ? $q[0]['why'] : ( count( $q ) === 1 ? $q[0]['why'] . ' on ' . ( cbv_sites()[ $q[0]['r']['site'] ]['name'] ?? '' ) : count( $q ) . ' visitor alerts' );
	$html = '<div style="font:15px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#222;max-width:560px"><h2 style="color:#1b4580;margin:0 0 8px">Visitor alert</h2><table width="100%" cellpadding="0" cellspacing="0">' . $rows . '</table><p style="color:#888;font-size:12px">From Chabad Stats. Turn alerts off under Visitor Labels or Settings.</p></div>';
	if ( cbv_mail( $s['alert_to'], $subj, $html ) ) delete_option( 'cbv_alert_queue' );
}
add_filter( 'cron_schedules', function ( $s ) { $s['cbv_5min'] = array( 'interval' => 300, 'display' => 'Every 5 minutes' ); return $s; } );
add_action( 'cbv_alert_tick', 'cbv_alert_flush' );
add_action( 'init', function () {
	if ( ! wp_next_scheduled( 'cbv_alert_tick' ) ) wp_schedule_event( time() + 300, 'cbv_5min', 'cbv_alert_tick' );
	if ( ! wp_next_scheduled( 'cbv_report_tick' ) ) {
		$t = new DateTime( 'tomorrow 08:00', cbv_tz() );
		wp_schedule_event( $t->getTimestamp(), 'daily', 'cbv_report_tick' );
	}
} );

/* ---------- smart alerts (4.0) ---------- */
function cbv_app_url( $hash ) { return CBV_URL . '/#/' . $hash; }
/**
 * One thing worth telling. $key names the thing itself (a visit, a page): the same key is told once per cooldown, and once ever when the
 * cooldown is 0. Kept in the log whether or not anybody wants a message, so the app can list it. Returns true when it was new.
 */
function cbv_alert_raise( $kind, $site, $key, $title, $text, $url ) {
	$A = cbv_alerts(); $c = $A['k'][ $kind ] ?? null;
	if ( ! $c || ! $c['on'] || in_array( $site, $A['off'], true ) ) return false;
	$seen = (array) get_option( 'cbv_alert_seen', array() ); $k = $kind . ':' . substr( md5( $site . '|' . $key ), 0, 12 ); $now = time();
	if ( isset( $seen[ $k ] ) && ( ! $c['cool'] || $now - $seen[ $k ] < $c['cool'] * HOUR_IN_SECONDS ) ) return false;
	$seen[ $k ] = $now;
	foreach ( $seen as $x => $t ) if ( $now - $t > 31 * DAY_IN_SECONDS ) unset( $seen[ $x ] );
	update_option( 'cbv_alert_seen', array_slice( $seen, -2000, null, true ), false );
	$log = (array) get_option( 'cbv_alert_log', array() );
	$log[] = array( 't' => $now, 'k' => $kind, 's' => $site, 'n' => mb_substr( $title, 0, 140 ), 'x' => mb_substr( $text, 0, 240 ), 'u' => $url );
	update_option( 'cbv_alert_log', array_slice( $log, -200 ), false );
	if ( $c['push'] && function_exists( 'cbv_push_alert' ) ) cbv_push_alert( $kind, $site, $title, $text, $url, $k );
	if ( $c['email'] ) {
		$q = (array) get_option( 'cbv_alert_queue', array() );
		$q[] = array( 'why' => $title, 'x' => $text, 'u' => $url, 'at' => $now );
		update_option( 'cbv_alert_queue', array_slice( $q, -100 ), false ); // cbv_alert_flush sends it in the next minutes, or after Shabbos
	}
	return true;
}
/** Every 5 minutes: confirmed forms and gifts since the last look. */
function cbv_smart_conversions() {
	global $wpdb; $t = cbv_own_t();
	$max = (int) $wpdb->get_var( "SELECT MAX(id) FROM {$t['hit']}" ); $last = get_option( 'cbv_smart_id' );
	if ( false === $last ) { update_option( 'cbv_smart_id', $max, false ); return 0; } // from now on, not the past
	// gifts whose completed payment was not found yet {hit id: when first looked at}: GiveWP may write the status a moment after the event
	$wait = (array) get_option( 'cbv_gift_wait', array() ); $old = $wait;
	if ( $max <= (int) $last && ! $wait ) return 0;
	if ( $max > (int) $last ) update_option( 'cbv_smart_id', $max, false ); // first, so two runs at once cannot tell the same thing twice
	$n = 0; $own = array(); $hide = (array) cbv_settings()['hide_ips']; $idx = cbv_label_index(); $LL = cbv_labels()['l'];
	foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT h.id, h.t, h.site, h.sess, h.visit, h.path, h.name, h.data, s.ip, s.vid, s.ct, s.rg FROM {$t['hit']} h LEFT JOIN {$t['sess']} s ON s.visit = h.visit WHERE ( ( h.id > %d AND h.id <= %d ) OR h.id IN (" . ( implode( ',', array_map( 'intval', array_keys( $wait ) ) ) ?: '0' ) . ") ) AND h.type = 2 AND h.name IN ('form','donation') ORDER BY h.id LIMIT 200", (int) $last, $max ), ARRAY_A ) as $r ) {
		$lid = $idx[ 'v:' . $r['vid'] ] ?? '';
		if ( ( $r['ip'] && in_array( $r['ip'], $hide, true ) ) || ( $lid && ! empty( $LL[ $lid ]['h'] ) ) ) continue; // our own tests
		$d = (array) json_decode( (string) $r['data'], true ); $gift = 'donation' === $r['name']; $sure = true;
		if ( ! $gift && cbv_form_tool( (string) ( $d['form'] ?? '' ) ) ) continue; // a calculator on a page: nobody was sent anything
		if ( $gift ) {
			$G = cbv_gifts_in( array( $r['visit'] ) )[ (int) $r['id'] ] ?? array( 'state' => 'unsure', 'dup' => 0, 'ref' => '' );
			if ( $G['dup'] ) { unset( $wait[ $r['id'] ] ); continue; } // the same gift again: told, or going to be, by the other report
			$st = $G['state']; $first = (int) ( $wait[ $r['id'] ] ?? 0 ); $sure = 'ok' === $st;
			if ( ! $sure && ( ! $first || time() - $first < 9 * MINUTE_IN_SECONDS ) ) { $wait[ $r['id'] ] = $first ?: time(); continue; } // again at the next two readings, then a verdict
			unset( $wait[ $r['id'] ] );
			if ( 'undone' === $st ) continue; // given back or never paid
		}
		$key = $gift && $G['ref'] ? 'gift' . $G['ref'] : ( $gift && ! empty( $d['txn'] ) ? 'txn' . $d['txn'] : $r['visit'] . '|' . $r['name'] . '|' . ( $d['form'] ?? '' ) );
		$who = $lid ? $LL[ $lid ]['n'] . ' · ' : ''; $site = cbv_sites()[ $r['site'] ]['name'] ?? $r['site'];
		$url = cbv_app_url( 'visitor?s=' . rawurlencode( $r['site'] ) . '&sid=' . rawurlencode( $r['sess'] ) . '&vid=' . rawurlencode( (string) $r['vid'] ) . '&v=' . rawurlencode( $r['visit'] ) );
		$sum = $gift && isset( $d['amount'] ) ? trim( ( 'USD' === ( $d['currency'] ?? 'USD' ) ? '$' : $d['currency'] . ' ' ) . number_format( (float) $d['amount'], 2 ) ) : '';
		$txt = $who . $site . ( $gift ? '' : ' · ' . ( $d['form'] ?? 'form' ) ) . ' · ' . $r['path'] . ( $r['ct'] ? ' · ' . $r['ct'] : '' );
		$camp = cbv_visit_campaign( $r['visit'] );
		if ( cbv_alert_raise( $gift ? 'gift' : 'conv', $r['site'], $sure ? $key : 'uv|' . $key, $gift ? ( $sure ? 'Donation completed' : 'Gift reported, not verified' ) . ( $sum ? ': ' . $sum : '' ) : 'Form sent', ( $sure ? '' : 'No completed gift matches it. ' ) . $txt . ( $camp ? ' · from ' . $camp : '' ), $url ) ) $n++;
		if ( $sure && $camp && ! cbv_alerts()['k'][ $gift ? 'gift' : 'conv' ]['on'] ) cbv_alert_raise( 'camp', $r['site'], $key, $camp . ' led to a ' . ( $gift ? 'donation' : 'form' ), $txt, $url ); // otherwise the line above already says it
	}
	$gone = array_filter( $wait, function ( $t ) { return time() - $t > HOUR_IN_SECONDS; } ); $wait = array_diff_key( $wait, $gone ); // e.g. our own test, skipped above
	if ( $wait !== $old ) update_option( 'cbv_gift_wait', $wait, false );
	return $n;
}
/** Name of the tracking link (or campaign) a visit came in through. */
function cbv_visit_campaign( $visit ) {
	global $wpdb;
	$q = (string) $wpdb->get_var( $wpdb->prepare( 'SELECT query FROM ' . cbv_own_t()['hit'] . " WHERE visit = %s AND type = 1 AND query LIKE '%%utm\_%%' ORDER BY t LIMIT 1", $visit ) );
	if ( '' === $q ) return '';
	parse_str( $q, $u );
	$slug = (string) ( is_string( $u['utm_content'] ?? null ) ? $u['utm_content'] : '' );
	$n = $slug && function_exists( 'cbv_more_t' ) ? (string) $wpdb->get_var( $wpdb->prepare( 'SELECT name FROM ' . cbv_more_t()['link'] . " WHERE kind = 'l' AND slug = %s", strtolower( $slug ) ) ) : '';
	return $n ?: ( is_string( $u['utm_campaign'] ?? null ) ? mb_substr( $u['utm_campaign'], 0, 60 ) : '' );
}
/** Once an hour: more visitors than this hour usually has, and missing pages people keep reaching. */
function cbv_smart_hourly( $dry = false ) {
	global $wpdb; $t = cbv_own_t(); $A = cbv_alerts(); $now = (int) ( microtime( true ) * 1000 ); $H = 3600000; $out = array();
	foreach ( cbv_sites() as $s => $x ) {
		$real = "site = %s AND person = 1";
		$n = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$t['sess']} WHERE $real AND t0 > %d", $s, $now - $H ) );
		$old = array(); // the same clock hour on the 14 days before
		for ( $i = 1; $i <= 14; $i++ ) $old[] = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$t['sess']} WHERE $real AND t0 > %d AND t0 <= %d", $s, $now - $i * 24 * $H - $H, $now - $i * 24 * $H ) );
		sort( $old ); $usual = ( $old[6] + $old[7] ) / 2;
		if ( $n >= $A['spike_min'] && $n >= $A['spike'] * max( 1, $usual ) ) $out[] = array( 'spike', $s, 'spike', $x['name'] . ': ' . $n . ' visitors in the last hour', 'This hour usually has about ' . round( $usual ) . '.', cbv_app_url( 'activity?site=' . $s . '&day=today' ) );
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT path, COUNT(DISTINCT visit) n FROM {$t['sig']} WHERE site = %s AND kind = 'nf' AND t > %d GROUP BY path HAVING n >= %d ORDER BY n DESC LIMIT 5", $s, $now - 24 * $H, $A['nf_min'] ), ARRAY_A ) as $r )
			$out[] = array( 'pages', $s, $r['path'], 'Missing page: ' . $r['path'], $r['n'] . ' visitors of ' . $x['name'] . ' reached it in the last 24 hours and it does not exist.', cbv_app_url( 'issues?site=' . $s ) );
	}
	if ( ! $dry ) foreach ( $out as $o ) cbv_alert_raise( ...$o );
	return $out;
}
/** Once a day: speed (the last 7 days against the 7 before) and bots (yesterday against its usual). */
function cbv_smart_daily( $dry = false ) {
	global $wpdb; $t = cbv_own_t(); $A = cbv_alerts(); $now = (int) ( microtime( true ) * 1000 ); $D = 86400000; $out = array();
	$p75 = function ( $s, $a, $b ) use ( $wpdb, $t ) { $L = array_map( 'intval', $wpdb->get_col( $wpdb->prepare( "SELECT lcp FROM {$t['pg']} WHERE site = %s AND t0 > %d AND t0 <= %d AND lcp > 0 ORDER BY lcp", $s, $a, $b ) ) ); return count( $L ) < 30 ? null : array( $L[ (int) floor( count( $L ) * .75 ) ], count( $L ) ); };
	foreach ( cbv_sites() as $s => $x ) {
		$a = $p75( $s, $now - 7 * $D, $now ); $b = $p75( $s, $now - 14 * $D, $now - 7 * $D );
		if ( $a && $b && $a[0] > 2500 && $a[0] >= $b[0] * ( 1 + $A['slow'] / 100 ) ) $out[] = array( 'speed', $s, 'lcp', $x['name'] . ' became slower', 'The main content shows after ' . number_format( $a[0] / 1000, 1 ) . ' s for the slowest quarter of page loads. The week before it was ' . number_format( $b[0] / 1000, 1 ) . ' s.', cbv_app_url( 'speed?site=' . $s ) );
		$c = array(); $day = cbv_today();
		for ( $i = 1; $i <= 15; $i++ ) { $f = CBV_DATA . "/bots/$s/" . cbv_ymd_add( $day, -$i ) . '.json'; $j = is_readable( $f ) ? json_decode( (string) file_get_contents( $f ), true ) : null; $c[] = $j ? array_sum( array_column( $j['bots'], 'h' ) ) : null; }
		$y = array_shift( $c ); $c = array_values( array_filter( $c, 'is_int' ) ); sort( $c );
		if ( $y && count( $c ) >= 7 && $y >= 500 && $y >= 3 * max( 1, $c[ intdiv( count( $c ), 2 ) ] ) ) $out[] = array( 'bots', $s, 'bots', $x['name'] . ': ' . number_format( $y ) . ' bot page loads yesterday', 'Usually about ' . number_format( $c[ intdiv( count( $c ), 2 ) ] ) . ' a day.', cbv_app_url( 'bots?site=' . $s ) );
	}
	if ( ! $dry ) foreach ( $out as $o ) cbv_alert_raise( ...$o );
	return $out;
}
add_action( 'cbv_alert_tick', function () {
	cbv_smart_conversions();
	if ( (int) get_option( 'cbv_smart_h' ) < time() - 3540 ) { update_option( 'cbv_smart_h', time(), false ); cbv_smart_hourly(); if ( function_exists( 'cbv_health_alerts' ) ) cbv_health_alerts(); }
	if ( cbv_today() !== get_option( 'cbv_smart_d' ) && (int) wp_date( 'G', null, cbv_tz() ) >= 9 ) { update_option( 'cbv_smart_d', cbv_today(), false ); cbv_smart_daily(); }
}, 5 );
function cbv_r_alerts() {
	$A = cbv_alerts(); $k = array();
	foreach ( cbv_alert_kinds() as $id => $d ) $k[] = array( 'id' => $id, 'n' => $d[0], 'high' => $d[3] ) + $A['k'][ $id ];
	return array( 'kinds' => $k, 'off' => $A['off'], 'spike' => $A['spike'], 'spike_min' => $A['spike_min'], 'nf_min' => $A['nf_min'], 'slow' => $A['slow'], 'log' => array_reverse( (array) get_option( 'cbv_alert_log', array() ) ) );
}
function cbv_r_alerts_save( WP_REST_Request $q ) {
	$b = (array) $q->get_json_params(); $A = cbv_alerts();
	foreach ( (array) ( $b['kinds'] ?? array() ) as $x ) { $id = (string) ( $x['id'] ?? '' ); if ( ! isset( $A['k'][ $id ] ) ) continue;
		foreach ( array( 'on', 'push', 'email' ) as $f ) if ( isset( $x[ $f ] ) ) $A['k'][ $id ][ $f ] = empty( $x[ $f ] ) ? 0 : 1;
		if ( isset( $x['cool'] ) ) $A['k'][ $id ]['cool'] = max( 0, min( 720, (int) $x['cool'] ) ); }
	if ( isset( $b['off'] ) && is_array( $b['off'] ) ) $A['off'] = array_values( array_intersect( array_keys( cbv_sites() ), $b['off'] ) );
	foreach ( array( 'spike', 'spike_min', 'nf_min', 'slow' ) as $f ) if ( isset( $b[ $f ] ) && is_numeric( $b[ $f ] ) ) $A[ $f ] = $b[ $f ] + 0;
	update_option( 'cbv_alerts', $A, false );
	return cbv_r_alerts();
}

/* ---------- reports ---------- */
add_action( 'cbv_report_tick', function () {
	$s = cbv_settings();
	if ( 'off' === $s['report_freq'] ) return;
	$now = new DateTime( 'now', cbv_tz() );
	$dow = (int) $now->format( 'N' ); $dom = (int) $now->format( 'j' );
	$due = ( 'weekly' === $s['report_freq'] && 1 === $dow ) || ( 'daily' === $s['report_freq'] && 6 !== $dow ) || ( 'monthly' === $s['report_freq'] && 1 === $dom );
	if ( ! $due ) return;
	$w = get_option( 'cbv_report_wait' ); $w = is_array( $w ) ? $w : array(); // reports that fell on Shabbos or Yom Tov wait here
	$w[] = array( $s['report_freq'], cbv_report_range( $s['report_freq'] ) );
	update_option( 'cbv_report_wait', array_slice( $w, -5 ), false );
	cbv_report_flush();
} );
function cbv_report_flush() {
	$w = get_option( 'cbv_report_wait' );
	if ( ! is_array( $w ) || ! $w || cbv_quiet_now() ) return;
	delete_option( 'cbv_report_wait' ); // before sending: two runs at once must not send twice
	$s = cbv_settings();
	foreach ( $w as $x ) foreach ( cbv_sites() as $k => $site ) if ( ! empty( $s['report_sites'][ $k ] ) ) cbv_send_report( $k, $x[0], false, $x[1] );
	update_option( 'cbv_last_report', time(), false );
}
add_action( 'cbv_alert_tick', 'cbv_report_flush', 40 );

/** Ranges for a report: [from, to, prevFrom, prevTo] (days of the website's time zone). Weekly = last Monday–Sunday. */
function cbv_report_range( $freq ) {
	$t = new DateTime( 'today', cbv_tz() );
	if ( 'daily' === $freq ) {
		$y = ( clone $t )->modify( '-1 day' );
		if ( 7 === (int) $t->format( 'N' ) ) $y = ( clone $t )->modify( '-2 days' ); // Sunday report covers Friday + Shabbos
		$from = $y->format( 'Y-m-d' ); $to = ( clone $t )->modify( '-1 day' )->format( 'Y-m-d' );
		$n = count( cbv_days_between( $from, $to ) );
		return array( $from, $to, ( new DateTime( $from, cbv_tz() ) )->modify( "-$n days" )->format( 'Y-m-d' ), ( new DateTime( $from, cbv_tz() ) )->modify( '-1 day' )->format( 'Y-m-d' ) );
	}
	if ( 'monthly' === $freq ) {
		$a = ( clone $t )->modify( 'first day of last month' ); $b = ( clone $t )->modify( 'last day of last month' );
		$pa = ( clone $a )->modify( 'first day of last month' ); $pb = ( clone $a )->modify( 'last day of last month' );
		return array( $a->format( 'Y-m-d' ), $b->format( 'Y-m-d' ), $pa->format( 'Y-m-d' ), $pb->format( 'Y-m-d' ) );
	}
	$mon = ( clone $t )->modify( 'monday this week' )->modify( '-7 days' );
	return array( $mon->format( 'Y-m-d' ), ( clone $mon )->modify( '+6 days' )->format( 'Y-m-d' ), ( clone $mon )->modify( '-7 days' )->format( 'Y-m-d' ), ( clone $mon )->modify( '-1 day' )->format( 'Y-m-d' ) );
}

/** Traffic channel of a visit, [channel, landing parameters]: the shared rules of source.php. */
function cbv_channel( $v ) { $x = cbv_source( $v ); return array( $x['k'], $x['q'] ); }
/** Is a visit part of a report? human = visits by people (what the Overview counts), all = everything recorded, auto = likely programs. */
if ( ! function_exists( 'cbv_in_scope' ) ) {
	function cbv_in_scope( $v, $scope ) {
		$c = $v['cl'] ?? ( '' === ( $v['wy'] ?? '' ) ? 'human' : ( 'cloud' === $v['wy'] ? 'auto' : 'unclassified' ) );
		return 'all' === $scope || ( 'auto' === $scope ? in_array( $c, array( 'auto', 'bot' ), true ) : 'human' === $c );
	}
}
function cbv_goal_hits( $v, $goals ) {
	$hit = array();
	foreach ( $goals as $g ) {
		$m = strtolower( $g['m'] );
		if ( 'event' === $g['t'] ) { foreach ( $v['e'] as $e ) if ( strtolower( $e[1] ) === $m ) { $hit[] = $g['id']; break; } }
		else foreach ( $v['p'] as $p ) if ( false !== strpos( strtolower( $p[1] . ( $p[2] ? '?' . $p[2] : '' ) ), $m ) ) { $hit[] = $g['id']; break; }
	}
	return $hit;
}

/** The gifts reported in these visits, each once: [visit, t, amount, cur, state ok | undone | unsure]. The rule is cbv_gifts_resolve (measure.php). */
function cbv_gifts_of( array $ids ) {
	$out = array();
	foreach ( cbv_gifts_in( $ids ) as $g ) if ( ! $g['dup'] ) $out[] = array( 'visit' => $g['visit'], 't' => $g['t'], 'amount' => (float) ( $g['d']['amount'] ?? 0 ), 'cur' => strtoupper( (string) ( $g['d']['currency'] ?? 'USD' ) ), 'state' => $g['state'] );
	return $out;
}

/** All numbers for a report / API. $scope: human (as the Overview), all, auto. Hidden visitors and addresses are left out, as in the app. */
function cbv_report_data( array $sites, $from, $to, $scope = 'human' ) {
	$all   = cbv_visits( $sites, cbv_day_ms( $from )[0], cbv_day_ms( $to )[1] );
	$hl    = cbv_labels()['l']; $hip = array_flip( (array) cbv_settings()['hide_ips'] );
	$all   = array_filter( $all, function ( $v ) use ( $hl, $hip ) { return empty( $hl[ $v['lb'] ]['h'] ) && ! isset( $hip[ $v['x']['ip'] ?? '' ] ); } );
	$vs    = array_filter( $all, function ( $v ) use ( $scope ) { return cbv_in_scope( $v, $scope ); } );
	$in    = array(); foreach ( $vs as $v ) $in[ $v['id'] ] = 1;
	$goals = cbv_settings()['goals'];
	$days  = array();
	foreach ( cbv_days_between( $from, $to ) as $d ) $days[ $d ] = array( 'pv' => 0, 'u' => array(), 'n' => array(), 'r' => array() );
	$top = $entry = $exit = $src = $ref = $kw = $camp = $cc = $city = $dev = $br = $conv = array();
	$len = 0; $lenN = 0; $act = 0; $actN = 0; $one = 0; $money = array(); $how = array(); $bounce = 0; $labels = array(); $paid = 0; $paidConv = 0;
	$host = function ( $v ) { return cbv_sites()[ $v['s'] ]['host']; };
	$inc = function ( &$a, $k, $n = 1 ) { if ( '' === $k || null === $k ) return; $a[ $k ] = ( $a[ $k ] ?? 0 ) + $n; };
	foreach ( $vs as $v ) {
		$vk = $v['s'] . ':' . ( $v['x']['vid'] ?? '' ?: $v['sid'] );
		$d0 = wp_date( 'Y-m-d', (int) ( $v['t0'] / 1000 ), cbv_tz() );
		foreach ( $v['p'] as $p ) { $d = wp_date( 'Y-m-d', (int) ( $p[0] / 1000 ), cbv_tz() ); $d = isset( $days[ $d ] ) ? $d : $d0; if ( isset( $days[ $d ] ) ) $days[ $d ]['pv']++; $inc( $top, $p[1] ); } // a visit that runs past the last midnight still belongs to this report
		if ( isset( $days[ $d0 ] ) ) { $days[ $d0 ]['u'][ $vk ] = 1; if ( $v['nw'] ) $days[ $d0 ]['n'][ $vk ] = 1; else $days[ $d0 ]['r'][ $vk ] = 1; }
		if ( $v['p'] ) { $inc( $entry, $v['p'][0][1] ); $inc( $exit, $v['p'][ count( $v['p'] ) - 1 ][1] ); }
		$so = cbv_source( $v ); $ch = $so['k'];
		$inc( $src, $ch ); $inc( $how, $so['how'] );
		if ( $v['r'] ) $inc( $ref, preg_replace( '/^www\./', '', $v['r'][0] ) );
		$inc( $kw, $so['kw'] );
		$g = cbv_goal_hits( $v, $goals );
		foreach ( $g as $id ) $inc( $conv, $id );
		if ( 'paid' === $ch ) { $paid++; if ( $g ) $paidConv++; $inc( $camp, $so['camp'] ?: 'Ads' ); }
		$inc( $cc, $v['cc'] );
		$inc( $city, $v['ct'] ? $v['ct'] . ( $v['rg'] ? ', ' . preg_replace( '/^[A-Z]{2}-/', '', $v['rg'] ) : ', ' . $v['cc'] ) : '' );
		$inc( $dev, 'mobile' === $v['dv'] ? 'Mobile' : ( 'tablet' === $v['dv'] ? 'Tablet' : 'Desktop' ) );
		static $bn = array( 'ios' => 'Safari (iOS)', 'crios' => 'Chrome for iOS', 'edge-chromium' => 'Edge', 'samsung' => 'Samsung Internet', 'facebook' => 'Facebook app', 'instagram' => 'Instagram app', 'fxios' => 'Firefox for iOS', 'chromium-webview' => 'Android WebView', 'ios-webview' => 'iOS WebView' );
		$inc( $br, $v['x']['br'] ?? '' ? preg_replace( '/ [\d.]+$/', '', $v['x']['br'] ) : ( $bn[ $v['b'] ] ?? ucfirst( $v['b'] ) ) );
		if ( ! empty( $v['m'] ) ) { $act += $v['m']['en']; $actN++; if ( $v['n'] < 2 && $v['m']['en'] >= 10000 ) $one++; } // measured since 4.0, one-page visits too
		if ( $v['n'] > 1 ) { $len += $v['t1'] - $v['t0']; $lenN++; } else $bounce++;
		if ( $v['lb'] ) $labels[ $v['lb'] ] = ( $labels[ $v['lb'] ] ?? 0 ) + 1;
	}
	global $wpdb;
	$sin  = implode( ',', array_fill( 0, count( $sites ), '%s' ) );
	$args = array_merge( $sites, array( gmdate( 'Y-m-d H:i:s', (int) ( cbv_day_ms( $from )[0] / 1000 ) ), gmdate( 'Y-m-d H:i:s', (int) ( cbv_day_ms( $to )[1] / 1000 ) ) ) );
	$clk  = $wpdb->get_results( $wpdb->prepare( 'SELECT type, url, visit FROM ' . cbv_t()['c'] . " WHERE site IN ($sin) AND created >= %s AND created < %s", $args ), ARRAY_A );
	$exl = $dls = array();
	foreach ( $clk as $c ) if ( isset( $in[ $c['visit'] ] ) ) { if ( 'download' === $c['type'] ) $inc( $dls, $c['url'] ); else $inc( $exl, $c['url'] ); }
	$unv = array( 'n' => 0, 'money' => array() ); $undone = 0;
	foreach ( cbv_gifts_of( array_keys( $in ) ) as $g ) {
		if ( 'undone' === $g['state'] ) { $undone++; continue; } // given back or never paid
		if ( 'ok' !== $g['state'] ) { $unv['n']++; $unv['money'][ $g['cur'] ] = round( ( $unv['money'][ $g['cur'] ] ?? 0 ) + $g['amount'], 2 ); continue; }
		if ( $g['amount'] ) $money[ $g['cur'] ] = round( ( $money[ $g['cur'] ] ?? 0 ) + $g['amount'], 2 );
	}
	foreach ( array( 'top', 'entry', 'exit', 'src', 'ref', 'kw', 'camp', 'cc', 'city', 'dev', 'br', 'exl', 'dls' ) as $a ) arsort( $$a );
	$daily = array();
	foreach ( $days as $d => $x ) { $u = count( $x['u'] ); $n = count( $x['n'] ); $daily[ $d ] = array( 'pv' => $x['pv'], 'uv' => $u, 'first' => $n, 'ret' => count( $x['r'] ) ); /* new and back on the same day: both */ }
	$Ln = array();
	$LL = cbv_labels()['l'];
	foreach ( $labels as $id => $n ) if ( isset( $LL[ $id ] ) ) $Ln[ $LL[ $id ]['n'] ] = $n;
	$num = function_exists( 'cbv_numbers' ) ? cbv_numbers( $vs ) : null; // the same numbers as the app's cards (reports.php)
	if ( $num ) $one = $num['single_engaged'];
	return array( 'from' => $from, 'to' => $to, 'numbers' => $num, 'sessions' => count( $vs ), 'daily' => $daily, 'top' => $top, 'entry' => $entry, 'exit' => $exit, 'sources' => $src, 'referrers' => $ref, 'keywords' => $kw,
		'campaigns' => $camp, 'paid' => $paid, 'paid_conv' => $paidConv, 'conversions' => $conv, 'goals' => $goals, 'countries' => $cc, 'cities' => $city, 'devices' => $dev, 'browsers' => $br,
		'scope' => $scope, 'tz' => cbv_tz()->getName(), 'left_out' => count( $all ) - count( $vs ), 'avg_active' => $actN ? round( ( $num['avg_active'] ?? $act / $actN ) / 1000 ) : null, 'avg_active_n' => $actN, 'engaged_one_page' => $actN ? $one : null, 'revenue' => $money, 'unverified' => $unv, 'refunded' => $undone, 'source_how' => $how,
		'exit_links' => $exl, 'downloads' => $dls, 'avg_len' => $lenN ? round( $len / $lenN / 1000 ) : 0, 'bounce' => count( $vs ) ? round( $bounce / count( $vs ) * 100 ) : 0, 'labels' => $Ln );
}

function cbv_send_report( $site, $freq, $test, $range = null ) {
	list( $f, $t, $pf, $pt ) = $range ?: cbv_report_range( $freq );
	$cur  = cbv_report_data( array( $site ), $f, $t );
	$prev = cbv_report_data( array( $site ), $pf, $pt );
	$name = cbv_sites()[ $site ]['name'];
	$fmtd = function ( $d ) { return ( new DateTime( $d, cbv_tz() ) )->format( 'j M' ); };
	$label = $fmtd( $f ) . ' - ' . $fmtd( $t ) . ' ' . substr( $t, 0, 4 );
	$kind = array( 'daily' => 'Daily', 'weekly' => 'Weekly', 'monthly' => 'Monthly' )[ $freq ] ?? 'Weekly';
	$subj = $name . ' - ' . $kind . ' Stats Report ' . $label . ( $test ? ' (test)' : '' );
	$html = cbv_report_html( $site, $cur, $prev, $kind, $label );
	return cbv_mail( cbv_settings()['report_to'], $subj, $html );
}

function cbv_report_html( $site, $c, $p, $kind, $label ) {
	$S   = cbv_sites()[ $site ];
	$e   = 'esc_html';
	$nd  = max( 1, count( $c['daily'] ) ); $pd = max( 1, count( $p['daily'] ) );
	$sum = function ( $r, $k ) { return array_sum( array_column( $r['daily'], $k ) ); };
	$tile = function ( $t, $a, $b ) use ( $e ) {
		$ch = $b ? round( ( $a - $b ) / $b * 100 ) : ( $a ? 100 : 0 );
		$arrow = $ch >= 0 ? '<span style="color:#137333">▲ ' . $ch . '%</span>' : '<span style="color:#b3261e">▼ ' . abs( $ch ) . '%</span>';
		return '<td width="25%" style="padding:6px" valign="top"><div style="border:1px solid #e3e3e3;border-radius:10px;padding:10px 8px;text-align:center"><div style="font-size:12px;color:#666">' . $e( $t ) . '</div><div style="font-size:24px;font-weight:600;color:#222">' . number_format( $a, 1 ) . '</div><div style="font-size:11px;color:#888">Prev: ' . number_format( $b, 1 ) . '</div><div style="font-size:12px">' . $arrow . '</div></div></td>';
	};
	$list = function ( $title, $rows, $total = 0, $lim = 10, $fmt = null ) use ( $e ) {
		if ( ! $rows ) return '';
		$h = '<h3 style="font-size:16px;color:#1b4580;margin:22px 0 6px">' . $e( $title ) . '</h3><table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px">';
		foreach ( array_slice( $rows, 0, $lim, true ) as $k => $n ) $h .= '<tr><td style="padding:4px 0;border-bottom:1px solid #f0f0f0;word-break:break-all">' . ( $fmt ? $fmt( $k ) : $e( $k ) ) . '</td><td align="right" style="padding:4px 0 4px 8px;border-bottom:1px solid #f0f0f0;white-space:nowrap">' . number_format( $n ) . ( $total ? ' <span style="color:#888">(' . round( $n / $total * 100 ) . '%)</span>' : '' ) . '</td></tr>';
		return $h . '</table>';
	};
	$CH = cbv_source_rules()['names'];
	$src = array(); foreach ( $c['sources'] as $k => $n ) $src[ $CH[ $k ] ?? $k ] = $n;
	$gl = array(); foreach ( $c['goals'] as $g ) $gl[ $g['n'] ] = $c['conversions'][ $g['id'] ] ?? 0;
	$cn = array(); foreach ( $c['countries'] as $k => $n ) $cn[ ( class_exists( 'Locale' ) ? Locale::getDisplayRegion( '-' . $k, 'en' ) : $k ) ] = $n;
	$dayrows = '';
	foreach ( $c['daily'] as $d => $x ) $dayrows .= '<tr><td style="padding:5px 4px;border-bottom:1px solid #f0f0f0">' . ( new DateTime( $d, cbv_tz() ) )->format( 'D j M' ) . '</td><td align="right" style="padding:5px 4px;border-bottom:1px solid #f0f0f0">' . $x['pv'] . '</td><td align="right" style="padding:5px 4px;border-bottom:1px solid #f0f0f0">' . $x['uv'] . '</td><td align="right" style="padding:5px 4px;border-bottom:1px solid #f0f0f0">' . $x['first'] . '</td><td align="right" style="padding:5px 4px;border-bottom:1px solid #f0f0f0">' . $x['ret'] . '</td></tr>';
	$tot = array( $sum( $c, 'pv' ), $sum( $c, 'uv' ), $sum( $c, 'first' ), $sum( $c, 'ret' ) ); $N = $c['numbers']; $P = $p['numbers'];
	$TT = $N ? array( $N['views'], $N['visitors'], $N['new'], $N['returning'] ) : $tot; // over the whole period a visitor counts once, not once a day
	$dayrows .= '<tr style="font-weight:600"><td style="padding:5px 4px">Whole period</td><td align="right">' . $TT[0] . '</td><td align="right">' . $TT[1] . '</td><td align="right">' . $TT[2] . '</td><td align="right">' . $TT[3] . '</td></tr>';
	$dayrows .= '<tr style="color:#666"><td style="padding:5px 4px">Avg</td><td align="right">' . round( $tot[0] / $nd, 1 ) . '</td><td align="right">' . round( $tot[1] / $nd, 1 ) . '</td><td align="right">' . round( $tot[2] / $nd, 1 ) . '</td><td align="right">' . round( $tot[3] / $nd, 1 ) . '</td></tr>';
	$dur  = function ( $s ) { return $s >= 3600 ? gmdate( 'G\h i\m', $s ) : ltrim( gmdate( 'i\m s\s', $s ), '0' ); };
	$url  = function ( $path ) use ( $S, $e ) { return '<a href="' . esc_url( 'https://' . $S['host'] . $path ) . '" style="color:#0b57d0;text-decoration:none">' . $e( $path ) . '</a>'; };
	$lnk  = function ( $u ) use ( $e ) { return '<a href="' . esc_url( $u ) . '" style="color:#0b57d0;text-decoration:none">' . $e( preg_replace( '#^https?://(www\.)?#', '', $u ) ) . '</a>'; };
	$full = CBV_URL . ( '/?site=' . $site . '&view=summary#/summary?site=' . $site . '&r=custom&from=' . $c['from'] . '&to=' . $c['to'] );
	$h  = '<div style="background:#f6f8fc;padding:16px 8px"><table align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#fff;border-radius:14px;font:14px/1.45 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#222"><tr><td style="padding:22px 20px">';
	$h .= '<div style="height:4px;background:linear-gradient(90deg,#1b4580,#2e6fd0);border-radius:2px;margin:-8px 0 16px"></div>';
	$h .= '<div style="font-size:13px;color:#666">' . $e( $kind ) . ' Stats Report</div><h1 style="margin:2px 0 0;font-size:22px;color:#1b4580"><a href="https://' . $e( $S['host'] ) . '/" style="color:#1b4580;text-decoration:none">' . $e( $S['name'] ) . '</a></h1><div style="color:#444">' . $e( $label ) . '</div>';
	$h .= '<h3 style="font-size:16px;color:#1b4580;margin:20px 0 4px">Average Daily Traffic</h3><table width="100%" cellpadding="0" cellspacing="0"><tr>' .
		$tile( 'Page Views', $tot[0] / $nd, $sum( $p, 'pv' ) / $pd ) . $tile( 'Unique Visitors', $tot[1] / $nd, $sum( $p, 'uv' ) / $pd ) . '</tr><tr>' .
		$tile( 'First-Time Visitors', $tot[2] / $nd, $sum( $p, 'first' ) / $pd ) . $tile( 'Returning Visitors', $tot[3] / $nd, $sum( $p, 'ret' ) / $pd ) . '</tr></table>';
	$h .= '<h3 style="font-size:16px;color:#1b4580;margin:22px 0 6px">Daily Traffic Breakdown</h3><table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px"><tr style="color:#666;font-size:12px"><td style="padding:4px">Day</td><td align="right">Page Views</td><td align="right">Unique Visitors</td><td align="right">First Time</td><td align="right">Returning</td></tr>' . $dayrows . '</table><p style="margin:6px 0 0;color:#888;font-size:12px">Returning: visitors with a visit that was not their first. Somebody who was new and came back counts in both, so the two can add up to more than the unique visitors.</p>';
	if ( $N ) {
		$row = function ( $t, $a, $b, $x = '' ) use ( $e ) { return '<tr><td style="padding:5px 4px;border-bottom:1px solid #f0f0f0">' . $e( $t ) . '</td><td align="right" style="padding:5px 4px;border-bottom:1px solid #f0f0f0"><b>' . number_format( $a ) . $e( $x ) . '</b></td><td align="right" style="padding:5px 4px;border-bottom:1px solid #f0f0f0;color:#888">' . number_format( $b ) . '</td></tr>'; };
		$h .= '<h3 style="font-size:16px;color:#1b4580;margin:22px 0 6px">Whole Period</h3><table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px"><tr style="color:#666;font-size:12px"><td style="padding:4px"></td><td align="right">This period</td><td align="right">Before</td></tr>' . $row( 'Sessions', $N['sessions'], $P['sessions'] ) . $row( 'Unique Visitors (each counted once)', $N['visitors'], $P['visitors'] ) . $row( 'Page Views', $N['views'], $P['views'] ) . $row( 'Sessions with a confirmed conversion', $N['conversions'], $P['conversions'] ) . '</table>';
	}
	$h .= '<p style="margin:14px 0 0;color:#444">Sessions: <b>' . number_format( $c['sessions'] ) . '</b> ' . ( $c['avg_active_n'] ? '· Average active time: <b>' . $dur( $c['avg_active'] ) . '</b>' . ( $c['avg_active_n'] < $c['sessions'] ? ' (measured in ' . number_format( $c['avg_active_n'] ) . ' of them)' : '' ) . ' · One-page visits with 10 seconds or more of active time: <b>' . number_format( $c['engaged_one_page'] ) . '</b>' : '· Average time from first to last page, visits with 2 or more pages: <b>' . $dur( $c['avg_len'] ) . '</b>' ) . ' · One-page visits: <b>' . $c['bounce'] . '%</b></p>';
	$h .= '<p style="margin:6px 0 0;color:#888;font-size:12px">These numbers count visits by people, the same as the Overview.' . ( $c['left_out'] ? ' Left out: ' . number_format( $c['left_out'] ) . ' other visits (likely programs, very short or not measured).' : '' ) . '</p>';
	$h .= $list( 'Top Pages', $c['top'], $tot[0], 10, $url ) . $list( 'Entry Pages', $c['entry'], $c['sessions'], 10, $url ) . $list( 'Exit Pages', $c['exit'], $c['sessions'], 10, $url );
	$h .= $list( 'Traffic Sources', $src, $c['sessions'], 10 ) . $list( 'Top Referrers', $c['referrers'], $c['sessions'], 10 ) . $list( 'Search Keywords', $c['keywords'], 0, 10 );
	if ( $c['paid'] ) $h .= $list( 'Paid Traffic — ' . $c['paid'] . ' sessions, ' . $c['paid_conv'] . ' converted', $c['campaigns'], $c['paid'], 10 );
	$h .= $list( 'Goals Reached (sessions)', $gl, $c['sessions'], 20 );
	foreach ( $c['revenue'] as $cur => $n ) $h .= '<p style="margin:6px 0 0;color:#444">Online donations completed: <b>' . $e( 'USD' === $cur ? '$' . number_format( $n, 2 ) : number_format( $n, 2 ) . ' ' . $cur ) . '</b></p>';
	if ( $c['unverified']['n'] ) { // told, never added up
		$m = array(); foreach ( $c['unverified']['money'] as $cur => $n ) $m[] = 'USD' === $cur ? '$' . number_format( $n, 2 ) : number_format( $n, 2 ) . ' ' . $cur;
		$h .= '<p style="margin:6px 0 0;color:#888;font-size:12px">Gifts reported, not verified: ' . number_format( $c['unverified']['n'] ) . ' (' . $e( implode( ', ', $m ) ) . '). No completed gift matches, so they are not counted.</p>';
	}
	$h .= $list( 'Countries', $cn, $c['sessions'], 5 ) . $list( 'Cities', $c['cities'], $c['sessions'], 5 ) . $list( 'Devices', $c['devices'], $c['sessions'], 5 ) . $list( 'Browsers', $c['browsers'], $c['sessions'], 5 );
	$h .= $list( 'Outbound Links', $c['exit_links'], 0, 5, $lnk ) . $list( 'Downloads', $c['downloads'], 0, 5, $lnk );
	if ( $c['labels'] ) $h .= $list( 'Labelled visitors seen', $c['labels'], 0, 20 );
	$h .= '<p style="text-align:center;margin:26px 0 8px"><a href="' . esc_url( $full ) . '" style="display:inline-block;background:#1b4580;color:#fff;text-decoration:none;padding:12px 22px;border-radius:24px;font-weight:600">View full report</a></p>';
	$h .= '<p style="color:#999;font-size:11px;text-align:center">From Chabad Stats, our own visitor records. Change or stop these emails: Chabad Stats → Settings.</p></td></tr></table></div>';
	return $h;
}

/* ---------- GiveWP donations → "donation" event ---------- */
// The donation form runs in an iframe without the tracker, so the server records the gift. The donor's IP + browser are
// saved when the donation is created (their own request), then sent with the event when GiveWP marks it complete.
add_action( 'give_insert_payment', function ( $payment_id ) {
	if ( ! function_exists( 'give_update_meta' ) ) return;
	$ua = substr( (string) ( $_SERVER['HTTP_USER_AGENT'] ?? '' ), 0, 400 );
	if ( $ua ) give_update_meta( $payment_id, '_cbv_ua', $ua );
	$ip = cbv_visitor_ip();
	if ( $ip ) give_update_meta( $payment_id, '_cbv_ip', $ip );
	$ref = (string) ( $_SERVER['HTTP_REFERER'] ?? '' );
	if ( $ref ) give_update_meta( $payment_id, '_cbv_ref', substr( $ref, 0, 500 ) );
	// the donor pressed Donate: an attempt, not a gift yet. The bank's messages, renewals and gifts typed in by staff are not a visitor's attempt.
	if ( preg_match( '/^Mozilla\//', $ua ) && $ip && cbv_gift_is_web( $payment_id ) ) cbv_donation_event( $payment_id, 'donation-attempt' );
}, 5 );
add_action( 'give_complete_donation', 'cbv_donation_event', 50 );
add_action( 'give_update_payment_status', function ( $id, $new ) { if ( 'failed' === $new && cbv_gift_is_web( $id ) ) cbv_donation_event( $id, 'donation-failed' ); }, 50, 2 );
/** A gift given on the website by the donor (not a monthly renewal, not entered by staff, not a test payment). */
function cbv_gift_is_web( $id ) {
	if ( ! function_exists( 'give_get_meta' ) ) return false;
	$p = get_post( $id );
	if ( ! $p || 'give_subscription' === $p->post_status || (int) $p->post_parent > 0 ) return false; // renewal: the visit that began it is long over
	if ( 'manual_donation' === give_get_meta( $id, '_give_payment_gateway', true ) || 'test' === give_get_meta( $id, '_give_payment_mode', true ) ) return false;
	return ! ( is_admin() && ! wp_doing_ajax() );
}
/** Status of a gift now (refunded gifts must not stay in a total): GiveWP's own word for it, '' when unknown. */
function cbv_gift_status( $id ) { return function_exists( 'give_get_payment_status' ) ? (string) give_get_payment_status( (int) $id ) : ''; }
function cbv_donation_event( $payment_id, $name = 'donation' ) {
	global $wpdb;
	if ( ! function_exists( 'give_get_meta' ) || ! cbv_gift_is_web( $payment_id ) ) return false;
	// once per gift and stage, also when the bank's message and the thank-you page arrive in the same second
	$lock = 'cbv_gift_' . (int) $payment_id; $mark = '_cbv_told_' . $name;
	if ( '1' !== (string) $wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK(%s, 5)', $lock ) ) ) return false;
	wp_cache_delete( $payment_id, 'donation_meta' );
	if ( $wpdb->get_var( $wpdb->prepare( "SELECT 1 FROM {$wpdb->prefix}give_donationmeta WHERE donation_id = %d AND meta_key = %s LIMIT 1", $payment_id, $mark ) ) ) { $wpdb->query( $wpdb->prepare( 'SELECT RELEASE_LOCK(%s)', $lock ) ); return false; }
	give_update_meta( $payment_id, $mark, time() );
	$wpdb->query( $wpdb->prepare( 'SELECT RELEASE_LOCK(%s)', $lock ) );
	$form  = (int) give_get_payment_form_id( $payment_id );
	$site  = cbv_home_site();
	$ua    = (string) give_get_meta( $payment_id, '_cbv_ua', true );
	$ip    = (string) give_get_meta( $payment_id, '_cbv_ip', true ) ?: (string) give_get_meta( $payment_id, '_give_payment_donor_ip', true );
	$ref   = (string) give_get_meta( $payment_id, '_cbv_ref', true );
	$path  = '/';
	if ( $ref && false === strpos( $ref, 'givewp-route' ) ) $path = (string) parse_url( $ref, PHP_URL_PATH ) ?: '/';
	$amount = function_exists( 'give_donation_amount' ) ? (float) give_donation_amount( $payment_id ) : 0; // what GiveWP itself has on record, not what a browser said
	$d = array( 'form' => $form, 'amount' => round( $amount, 2 ), 'currency' => function_exists( 'give_get_payment_currency_code' ) ? (string) give_get_payment_currency_code( $payment_id ) : '', 'gift' => (int) $payment_id, 'status' => array( 'donation' => 'complete', 'donation-attempt' => 'attempted', 'donation-failed' => 'failed' )[ $name ] ?? '' );
	$txn = function_exists( 'give_get_payment_transaction_id' ) ? (string) give_get_payment_transaction_id( $payment_id ) : '';
	if ( 'donation' === $name && '' !== $txn ) $d['txn'] = substr( $txn, 0, 80 );
	if ( function_exists( 'cbv_gift_sign' ) ) $d = cbv_gift_sign( $d ); // reported by this server, not by a browser
	return cbv_event( $site, $name, $d, $path, $ip, $ua );
}
