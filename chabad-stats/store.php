<?php

if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_tz() { static $z = null; return $z ?: ( $z = new DateTimeZone( CBV_TZ ) ); }
function cbv_today() { return ( new DateTime( 'now', cbv_tz() ) )->format( 'Y-m-d' ); }

function cbv_day_ms( $ymd ) {
	$a = new DateTime( $ymd . ' 00:00:00', cbv_tz() );
	$b = ( clone $a )->modify( '+1 day' );
	return array( $a->getTimestamp() * 1000, $b->getTimestamp() * 1000 );
}
function cbv_days_between( $from, $to ) {
	$out = array();
	$d   = new DateTime( $from, cbv_tz() );
	$e   = new DateTime( $to, cbv_tz() );
	for ( $i = 0; $d <= $e && $i < 400; $i++ ) { $out[] = $d->format( 'Y-m-d' ); $d->modify( '+1 day' ); }
	return $out;
}
/** First day we have data for. */
function cbv_first_day() { return (string) get_option( 'cbv_first_day', '' ) ?: cbv_today(); }

function cbv_days( array $pairs ) {
	static $mem = array(); // finished days already read in this request (one request can ask for overlapping ranges)
	$today = cbv_today();
	$out   = array();
	foreach ( $pairs as $pr ) {
		list( $site, $ymd ) = $pr;
		$k = "$site|$ymd";
		if ( isset( $mem[ $k ] ) ) { $out[ $k ] = $mem[ $k ]; continue; }
		if ( $ymd > $today || $ymd < cbv_first_day() ) { $out[ $k ] = array( 'ev' => array(), 'ss' => array(), 'rp' => array() ); continue; }
		$file = CBV_DATA . "/days/$site/$ymd.json.gz";
		$end  = cbv_day_ms( $ymd )[1] / 1000;
		$done = time() > $end + 2 * HOUR_IN_SECONDS;
		if ( $done && is_readable( $file ) ) {
			$d = json_decode( (string) @gzdecode( (string) file_get_contents( $file ) ), true );
			if ( is_array( $d ) && ( $d['f'] ?? 0 ) > $end + 2 * HOUR_IN_SECONDS ) { $out[ $k ] = $mem[ $k ] = $d; continue; }
		}
		$d = cbv_own_day( $site, $ymd );
		if ( $done ) {
			$dir = dirname( $file );
			if ( ! is_dir( $dir ) ) wp_mkdir_p( $dir );
			$tmp = $file . '.' . getmypid();
			if ( false !== @file_put_contents( $tmp, gzencode( wp_json_encode( $d ), 6 ) ) ) @rename( $tmp, $file );
		}
		$out[ $k ] = $d;
	}
	return $out;
}
/** Forget the kept day files (after an import or a deletion), so they are rebuilt from the tables. */
function cbv_days_flush() { foreach ( (array) glob( CBV_DATA . '/days/*/*.json*' ) as $f ) @unlink( $f ); }

/** Last-30-days totals per visitor session id for one site: sess => [visits, page views, first activity (unix)]. Kept 10 minutes. */
function cbv_sess30( $site ) {
	global $wpdb;
	$file = CBV_DATA . "/days/$site/_sess30.json";
	if ( is_readable( $file ) && filemtime( $file ) > time() - 600 ) return (array) json_decode( (string) file_get_contents( $file ), true );
	$t   = cbv_own_t()['sess'];
	$out = array();
	foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT sess, COUNT(*) n, SUM(views) v, MIN(t0) f FROM $t WHERE site = %s AND t1 >= %d GROUP BY sess", $site, ( time() - 30 * DAY_IN_SECONDS ) * 1000 ), ARRAY_N ) as $r )
		$out[ $r[0] ] = array( (int) $r[1], (int) $r[2], (int) ( $r[3] / 1000 ) );
	if ( ! is_dir( dirname( $file ) ) ) wp_mkdir_p( dirname( $file ) );
	file_put_contents( $file, wp_json_encode( $out ), LOCK_EX );
	return $out;
}

/**
 * Record an event from the server itself (a completed donation): same tables the collector writes to.
 * $visit = the visit it belongs to, when the caller knows it. Otherwise the visit is looked for by address (last 2 hours; one that was on that page
 * or started a gift goes before others), and the event's data says so: "by": "address". People can share an address, so that is likely, not certain.
 * The same event twice (cbv_event_seen) is stored once; the answer is true then too.
 */
function cbv_event( $site, $name, array $data, $path, $ip, $ua, $visit = '' ) {
	global $wpdb;
	if ( ! isset( cbv_sites_base()[ $site ] ) ) return false;
	if ( 0 === strpos( $name, 'donation' ) && function_exists( 'cbv_gift_sign' ) ) $data = cbv_gift_sign( $data ); // reported by our server. Never pass data of a visitor's browser here
	require_once __DIR__ . '/ping.php';
	$t    = cbv_own_t();
	$now  = (int) round( microtime( true ) * 1000 );
	$row  = cbv_ping_uuid( $visit ) ? $wpdb->get_row( $wpdb->prepare( "SELECT visit, sess FROM {$t['sess']} WHERE visit = %s AND site = %s", $visit, $site ), ARRAY_A ) : null;
	if ( ! $row && $ip ) {
		$row = $wpdb->get_row( $wpdb->prepare( "SELECT s.visit, s.sess FROM {$t['sess']} s WHERE s.site = %s AND s.ip = %s AND s.t1 >= %d
			ORDER BY EXISTS( SELECT 1 FROM {$t['hit']} h WHERE h.visit = s.visit AND ( h.name IN ('donation-start','donation-attempt') OR ( h.type = 1 AND h.path = %s ) ) ) DESC, s.t1 DESC LIMIT 1", $site, $ip, $now - 2 * HOUR_IN_SECONDS * 1000, $path ), ARRAY_A );
		if ( $row ) $data['by'] = 'address';
	}
	$md   = md5( $site . '|' . $ip . '|' . $ua . '|' . gmdate( 'Y-m' ) );
	$u    = function ( $h ) { return substr( $h, 0, 8 ) . '-' . substr( $h, 8, 4 ) . '-5' . substr( $h, 13, 3 ) . '-a' . substr( $h, 17, 3 ) . '-' . substr( $h, 20, 12 ); };
	$sess = $row ? $row['sess'] : $u( $md );
	$visit = $row ? $row['visit'] : $u( md5( $md . floor( time() / 1800 ) ) );
	if ( cbv_event_seen( $visit, $name, $data, $wpdb->prefix, cbv_run(), $now ) ) return true;
	if ( ! $row ) $wpdb->query( $wpdb->prepare( "INSERT IGNORE INTO {$t['sess']} (visit, site, sess, t0, t1, ip) VALUES (%s,%s,%s,%d,%d,%s)", $visit, $site, $sess, $now, $now, $ip ) );
	$pv = $row ? (string) $wpdb->get_var( $wpdb->prepare( "SELECT pv FROM {$t['pg']} WHERE visit = %s ORDER BY ( path = %s ) DESC, GREATEST( la, t0 ) DESC LIMIT 1", $visit, $path ) ) : ''; // the page it was most likely done on
	return (bool) $wpdb->insert( $t['hit'], array( 'site' => $site, 'sess' => $sess, 'visit' => $visit, 't' => $now, 'type' => 2, 'path' => substr( $path, 0, 500 ), 'name' => substr( $name, 0, 60 ), 'data' => wp_json_encode( $data ), 'pv' => $pv ) );
}

/**
 * Attention details (which part of which page view was on screen) are big: after $days days they are added up per day, page, layout and part
 * (table cbv_att) and taken out of the page views. The page views themselves (time, depth, speed, tab) stay as long as the visits.
 */
function cbv_att_fold( $days = 90, $max = 20000 ) {
	global $wpdb;
	$t = cbv_own_t(); $done = 0;
	$sites = array_map( 'strval', array_keys( cbv_sites_base() ) );
	if ( ! $sites ) return 0;
	$in = implode( ',', array_fill( 0, count( $sites ), '%s' ) );
	while ( $done < $max ) {
		$wpdb->query( 'START TRANSACTION' );
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT pv, site, t0, path, ver, att FROM {$t['pg']} WHERE site IN ($in) AND t0 < %d AND att IS NOT NULL LIMIT 500 FOR UPDATE", array_merge( $sites, array( ( time() - $days * DAY_IN_SECONDS ) * 1000 ) ) ), ARRAY_A );
		$sum = array();
		foreach ( (array) $rows as $r ) foreach ( (array) json_decode( (string) $r['att'], true ) as $el => $x ) {
			$d = wp_date( 'Y-m-d', (int) ( $r['t0'] / 1000 ), cbv_tz() );
			$k = md5( $r['site'] . '|' . $d . '|' . $r['path'] . '|' . $r['ver'] . '|' . $el );
			if ( ! isset( $sum[ $k ] ) ) $sum[ $k ] = array( $k, $r['site'], $d, $r['path'], $r['ver'], $el, $x[0], $x[1], 0, 0, 0, 0, 0, 0, (int) $x[7], (int) $x[8] );
			$s = &$sum[ $k ];
			$s[8]++; $s[9] += $x[2] > 0 ? 1 : 0; $s[10] += $x[2]; $s[11] += $x[3]; $s[12] += $x[4]; $s[13] += $x[6];
			unset( $s );
		}
		$ok = true;
		foreach ( array_chunk( $sum, 200 ) as $ch ) {
			$ph = implode( ',', array_fill( 0, count( $ch ), '(%s,%s,%s,%s,%s,%s,%s,%s,%d,%d,%d,%d,%d,%d,%d,%d)' ) );
			$ok = $ok && false !== $wpdb->query( $wpdb->prepare( "INSERT INTO {$t['att']} (k, site, d, path, ver, el, kind, label, pvs, seen, expo, act, vis, clk, top, h) VALUES $ph
				ON DUPLICATE KEY UPDATE pvs = pvs + VALUES(pvs), seen = seen + VALUES(seen), expo = expo + VALUES(expo), act = act + VALUES(act), vis = vis + VALUES(vis), clk = clk + VALUES(clk)", array_merge( ...array_map( 'array_values', $ch ) ) ) );
		}
		if ( $rows && $ok ) $ok = false !== $wpdb->query( $wpdb->prepare( "UPDATE {$t['pg']} SET att = NULL, els = NULL WHERE pv IN (" . implode( ',', array_fill( 0, count( $rows ), '%s' ) ) . ')', array_column( $rows, 'pv' ) ) );
		$wpdb->query( $ok ? 'COMMIT' : 'ROLLBACK' );
		if ( ! $rows || ! $ok ) break;
		$done += count( $rows );
	}
	return $done;
}

/* ---------- housekeeping: replays are big, so they are kept 30 days; heatmap clicks 90 days, attention details 90 days (then daily
   totals), signs of trouble 180 days. Visits, page views and what was copied stay ---------- */
add_action( 'cbv_daily', function () {
	global $wpdb;
	$t = cbv_own_t();
	$cut = time() - (int) cbv_opt( 'keep' ) * DAY_IN_SECONDS;
	foreach ( (array) glob( CBV_DATA . '/replays/*/*/*.jsonl.gz' ) as $f ) if ( filemtime( $f ) < $cut ) @unlink( $f );
	foreach ( (array) glob( CBV_DATA . '/replays/*/*', GLOB_ONLYDIR ) as $d ) @rmdir( $d ); // only removes empty month folders
	$wpdb->query( $wpdb->prepare( "UPDATE {$t['sess']} SET rp_ms = 0 WHERE rp_ms > 0 AND t1 < %d", $cut * 1000 ) );
	$wpdb->query( $wpdb->prepare( "DELETE FROM {$t['heat']} WHERE t < %d", ( time() - 90 * DAY_IN_SECONDS ) * 1000 ) );
	cbv_att_fold();
	$wpdb->query( $wpdb->prepare( "DELETE FROM {$t['sig']} WHERE t < %d AND kind <> 'copy'", ( time() - 180 * DAY_IN_SECONDS ) * 1000 ) );
} );
add_action( 'init', function () { if ( ! wp_next_scheduled( 'cbv_daily' ) ) wp_schedule_event( time() + 3600, 'daily', 'cbv_daily' ); } );
