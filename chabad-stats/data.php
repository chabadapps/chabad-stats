<?php

if ( ! defined( 'ABSPATH' ) ) exit;

/* ---------- labels ---------- */
function cbv_labels() {
	$l = get_option( 'cbv_labels' );
	return is_array( $l ) ? $l + array( 'seq' => 0, 'l' => array() ) : array( 'seq' => 0, 'l' => array() );
}
function cbv_labels_save( $l ) { update_option( 'cbv_labels', $l, false ); }
/** key => label id */
function cbv_label_index() {
	$idx = array();
	foreach ( cbv_labels()['l'] as $id => $x ) foreach ( (array) ( $x['k'] ?? array() ) as $k ) $idx[ $k ] = $id;
	return $idx;
}
/** The label an address + device key points to: [certain, possible]. It is only possible: a house, an office or a phone company share an address. Certain in one case:
 *  the key is in the label's 'ka', the addresses you named on purpose (a visit without a browser id was named, so its address was all there was), and this visit has none either.
 *  'k' = keys saved with a name, 'sg' = addresses its known browsers came with later. When it fits two names, neither is said. */
function cbv_label_by_address( $key, $vid = '' ) {
	static $of = null, $M = array(), $A = array();
	if ( '' === $key ) return array( '', '' );
	$L = cbv_labels()['l'];
	if ( $of !== $L ) { $of = $L; $M = $A = array(); foreach ( $L as $id => $l ) { foreach ( (array) ( $l['ka'] ?? array() ) as $k ) $A[ $k ] = $id; foreach ( array_merge( (array) ( $l['k'] ?? array() ), (array) ( $l['sg'] ?? array() ) ) as $k ) if ( 0 === strpos( $k, 'i:' ) ) $M[ $k ][ $id ] = 1; } }
	if ( ! $vid && isset( $A[ $key ] ) ) return array( (string) $A[ $key ], '' );
	return array( '', 1 === count( $M[ $key ] ?? array() ) ? (string) array_key_first( $M[ $key ] ) : '' );
}
/** IP + device model + browser family (no version, so browser updates keep the match) */
function cbv_ipsig( $ip, $model, $browser ) { return $ip ? 'i:' . $ip . '|' . $model . '|' . trim( preg_replace( '/\s[\d.]+$/', '', (string) $browser ) ) : ''; }
/** Label keys of a visit, most stable first. $all = false: without the address + device key, which several people can share (a house, an office, one kind of phone). */
function cbv_visit_keys( $v, $all = true ) {
	$k = array();
	if ( ! empty( $v['x']['vid'] ) ) $k[] = 'v:' . $v['x']['vid'];
	if ( $all && ! empty( $v['x']['ip'] ) ) $k[] = cbv_ipsig( $v['x']['ip'], $v['x']['md'], $v['x']['br'] );
	$k[] = 's:' . $v['sid'];
	return $k;
}

/* ---------- extras from our own table ---------- */
function cbv_extras( array $visit_ids, array $sids ) {
	global $wpdb;
	$t   = cbv_t()['v'];
	$byv = array();
	$bys = array();
	$cols = 'site, sess, visit, vid, ip, asn, isp, browser, os, model, created';
	foreach ( array_chunk( array_values( array_unique( $visit_ids ) ), 400 ) as $ch ) {
		$in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT $cols FROM $t WHERE visit IN ($in)", $ch ), ARRAY_A ) as $r ) $byv[ $r['visit'] ] = $r;
	}
	foreach ( array_chunk( array_values( array_unique( $sids ) ), 400 ) as $ch ) {
		$in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT $cols FROM $t WHERE sess IN ($in) ORDER BY updated ASC", $ch ), ARRAY_A ) as $r ) $bys[ $r['sess'] ] = $r; // newest wins
	}
	return array( $byv, $bys );
}
function cbv_x( $r ) {
	return $r ? array( 'vid' => $r['vid'], 'ip' => $r['ip'], 'isp' => $r['isp'], 'asn' => (int) $r['asn'], 'br' => $r['browser'], 'osv' => $r['os'], 'md' => $r['model'] ) : null;
}

/**
 * Why a visit is not in Visitor Activity ('' = it is): that list shows what the notifications tell about (cbv_push_visit), the rest is on
 * its own screen, Recent Activity > Other Visits. The reports count both.
 */
function cbv_other_why( $v ) {
	if ( '' !== $v['lb'] ) return ''; // a visitor you named
	foreach ( $v['e'] as $e ) if ( preg_match( '/^(form|donat)/i', (string) $e[1] ) ) return ''; // sent a form or gave
	if ( cbv_push_skip_place( $v['cc'], $v['ct'] ) ) return 'place';
	if ( cbv_push_skip_net( $v['x']['isp'] ?? '' ) ) return 'cloud';
	if ( $v['pn'] ) return '';
	if ( $v['n'] >= 2 && $v['t1'] - $v['t0'] >= 5000 ) return ''; // read several pages, but the recording broke off or was blocked
	return $v['rp'] <= 0 ? 'norec' : ( $v['rp'] < 5000 ? 'short' : 'still' );
}

/**
 * All visits on the given sites between two moments (ms). Newest first.
 * A visit belongs to the moment it BEGAN and is always whole: one that passes midnight, or the end of the range, is counted once, with all
 * its pages. $by = 'active': visits with any activity in the range (Live Visitors).
 * $full: with journey steps, evidence and single pages (measure.php, intel.php).
 */
function cbv_visits( array $sites, $from_ms, $to_ms, $by = 'start', $full = false ) {
	$all   = cbv_sites();
	$lo    = max( cbv_day_ms( cbv_first_day() )[0], $from_ms - DAY_IN_SECONDS * 1000 ); // the day before and after: visits that began earlier or end later
	$hi    = min( ( time() + 60 ) * 1000, $to_ms + DAY_IN_SECONDS * 1000 );
	$days  = $hi > $lo ? cbv_days_between( wp_date( 'Y-m-d', (int) ( $lo / 1000 ), cbv_tz() ), wp_date( 'Y-m-d', (int) ( ( $hi - 1 ) / 1000 ), cbv_tz() ) ) : array();
	$pairs = array();
	foreach ( $sites as $s ) foreach ( $days as $d ) $pairs[] = array( $s, $d );
	$data  = cbv_days( $pairs );

	$visits = array();
	foreach ( $pairs as $pr ) {
		list( $site, $d ) = $pr;
		$day  = $data[ "$site|$d" ] ?? null;
		if ( ! $day ) continue;
		$own  = preg_replace( '/^www\./', '', $all[ $site ]['host'] );
		foreach ( $day['ev'] as $e ) {
			$vk = $e[2];
			if ( ! isset( $visits[ $vk ] ) ) {
				$ss = $day['ss'][ $e[1] ] ?? array( '', '', '', '', '', '', '', '' );
				$visits[ $vk ] = array( 'id' => $vk, 's' => $site, 'sid' => $e[1], 't0' => $e[0], 't1' => $e[0], 'n' => 0, 'p' => array(), 'e' => array(), 'r' => null,
					'b' => $ss[0], 'os' => $ss[1], 'dv' => $ss[2], 'sc' => $ss[3], 'lg' => $ss[4], 'cc' => $ss[5], 'rg' => $ss[6], 'ct' => $ss[7], 'rp' => 0, 'pn' => 0 );
			}
			$v = &$visits[ $vk ];
			if ( '' === $v['b'] && isset( $day['ss'][ $e[1] ] ) ) {
				$ss = $day['ss'][ $e[1] ];
				list( $v['b'], $v['os'], $v['dv'], $v['sc'], $v['lg'], $v['cc'], $v['rg'], $v['ct'] ) = $ss;
			}
			$v['t0'] = min( $v['t0'], $e[0] );
			$v['t1'] = max( $v['t1'], $e[0] );
			if ( 1 === $e[3] ) {
				$v['n']++;
				$v['p'][] = array( $e[0], $e[4], $e[5], $e[6] );
				$rd = preg_replace( '/^www\./', '', strtolower( $e[7] ) );
				if ( null === $v['r'] && '' !== $rd && $rd !== $own ) $v['r'] = array( $e[7], $e[8], $e[9] );
			} else {
				$v['e'][] = array( $e[0], $e[10], $e[4] );
			}
			if ( isset( $day['pn'][ $vk ] ) ) $v['pn'] = 1;
			if ( isset( $day['rp'][ $vk ] ) ) $v['rp'] = max( $v['rp'], $day['rp'][ $vk ] );
			unset( $v );
		}
	}
	// a visit's first page must decide the referrer: if an internal page came first, the outside referrer still counts
	unset( $data );
	$visits = array_filter( $visits, function ( $v ) use ( $from_ms, $to_ms, $by ) {
		if ( ! $v['n'] && ! $v['e'] ) return false;
		return $v['t0'] < $to_ms && ( 'active' === $by ? $v['t1'] >= $from_ms : $v['t0'] >= $from_ms );
	} );
	$rows = cbv_event_rows( $sites, $lo, $hi );
	foreach ( $rows as $k => $L ) { // the link, file or form of each event
		if ( ! isset( $visits[ $k ] ) ) continue;
		foreach ( $visits[ $k ]['e'] as &$e ) if ( isset( $L[ $e[0] . '|' . $e[1] ] ) ) { $x = $L[ $e[0] . '|' . $e[1] ]; $e[3] = $x[0]; $e[4] = $x[1]; if ( 0 === strpos( $e[1], 'form' ) && cbv_form_tool( $x[0] ) ) $e[1] = 'form-start' === $e[1] ? 'tool-start' : 'tool-use'; } // a calculator is not a form somebody receives
		unset( $e );
	}
	cbv_gift_names( $visits, $rows ); unset( $rows ); // which reported gifts are confirmed

	// extras, totals, labels
	$vids = array_keys( $visits );
	$sids = array();
	foreach ( $visits as $v ) $sids[] = $v['sid'];
	list( $byv, $bys ) = cbv_extras( $vids, $sids );

	$s30 = array();
	foreach ( $sites as $s ) $s30[ $s ] = cbv_sess30( $s );

	// visitor id → all session ids of that visitor (stitches sessions across months / IP changes)
	global $wpdb;
	$t        = cbv_t()['v'];
	$vidlist  = array();
	foreach ( $visits as $k => $v ) {
		$r = $byv[ $k ] ?? ( $bys[ $v['sid'] ] ?? null );
		if ( $r && $r['vid'] ) $vidlist[ $r['vid'] ] = 1;
	}
	$vidsess = array();
	$vidfirst = array();
	foreach ( array_chunk( array_keys( $vidlist ), 400 ) as $ch ) {
		$in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT vid, sess, MIN(created) c FROM $t WHERE vid IN ($in) GROUP BY vid, sess", $ch ), ARRAY_A ) as $r ) {
			$vidsess[ $r['vid'] ][] = $r['sess'];
			$c = strtotime( $r['c'] . ' UTC' );
			$vidfirst[ $r['vid'] ] = isset( $vidfirst[ $r['vid'] ] ) ? min( $vidfirst[ $r['vid'] ], $c ) : $c;
		}
	}

	$lidx = cbv_label_index();
	foreach ( $visits as $k => &$v ) {
		$r      = $byv[ $k ] ?? ( $bys[ $v['sid'] ] ?? null );
		$v['x'] = cbv_x( $r );
		$vid    = $v['x']['vid'] ?? '';
		$sess   = array_unique( array_merge( array( $v['sid'] ), $vid ? ( $vidsess[ $vid ] ?? array() ) : array() ) );
		$tv = 0; $tp = 0; $first = PHP_INT_MAX;
		foreach ( $sess as $sid ) {
			if ( isset( $s30[ $v['s'] ][ $sid ] ) ) { $x = $s30[ $v['s'] ][ $sid ]; $tv += $x[0]; $tp += $x[1]; $first = min( $first, $x[2] ); }
		}
		if ( $vid && isset( $vidfirst[ $vid ] ) ) $first = min( $first, $vidfirst[ $vid ] );
		$v['tv'] = max( $tv, 1 );
		$v['tp'] = max( $tp, $v['n'] );
		$v['nw'] = $first >= (int) ( $v['t0'] / 1000 ) - 5 ? 1 : 0;
		$v['lb'] = '';
		foreach ( cbv_visit_keys( $v, false ) as $key ) if ( isset( $lidx[ $key ] ) ) { $v['lb'] = $lidx[ $key ]; break; }
		if ( '' === $v['lb'] && ! empty( $v['x']['ip'] ) ) list( $v[ 'lb' ], $v['lbm'] ) = cbv_label_by_address( cbv_ipsig( $v['x']['ip'], $v['x']['md'], $v['x']['br'] ), $vid );
		if ( empty( $v['lbm'] ) ) unset( $v['lbm'] );
		$v['wy'] = cbv_other_why( $v );
	}
	unset( $v );
	/* One journey across our own sites. 'from' = the visit it continues, fc = how that is known:
	   link    the link itself carried the earlier visit's id (tracker 4.0). Certain.
	   likely  the page before was on our other site, same address, same device and browser, within 30 minutes, and only one visitor fits.
	           Visits from before 4.0 are joined on this (setting join_likely). Newer ones are not: their link would have said so; 'pf' names the possible one. */
	if ( $visits ) {
		$S  = cbv_own_t()['sess']; $in = implode( ',', array_fill( 0, count( $sites ), '%s' ) );
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT visit, prev, au FROM $S WHERE site IN ($in) AND t0 >= %d AND t0 < %d AND (prev <> '' OR au <> 0)", array_merge( $sites, array( $lo, $hi ) ) ), ARRAY_A ) as $r ) {
			if ( ! isset( $visits[ $r['visit'] ] ) ) continue;
			if ( $r['au'] ) $visits[ $r['visit'] ]['au'] = 1;
			if ( '' !== $r['prev'] ) { $visits[ $r['visit'] ]['from'] = $r['prev']; $visits[ $r['visit'] ]['fc'] = 'link'; }
		}
		cbv_enrich( $visits, $sites, $lo, $hi, $full );
	}
	if ( count( $sites ) > 1 ) {
		$cfg = cbv_intel_cfg();
		$hostsite = array();
		foreach ( $all as $k => $s ) $hostsite[ preg_replace( '/^www\./', '', $s['host'] ) ] = $k;
		$byip = array();
		foreach ( $visits as $k => $v ) if ( ! empty( $v['x']['ip'] ) ) $byip[ $v['s'] . '|' . $v['x']['ip'] ][] = $k;
		$fam  = function ( $x ) { return ( $x['md'] ?? '' ) . '|' . trim( preg_replace( '/\s[\d.]+$/', '', (string) ( $x['br'] ?? '' ) ) ); };
		foreach ( $visits as $k => &$v ) {
			if ( ! empty( $v['from'] ) || ! $v['r'] || empty( $v['x']['ip'] ) ) continue;
			$from = $hostsite[ preg_replace( '/^www\./', '', strtolower( (string) $v['r'][0] ) ) ] ?? '';
			if ( ! $from || $from === $v['s'] ) continue;
			$fit = array();
			foreach ( $byip[ $from . '|' . $v['x']['ip'] ] ?? array() as $uk ) {
				$u = $visits[ $uk ];
				if ( $uk !== $k && $u['t0'] <= $v['t0'] && $v['t0'] - $u['t1'] <= 30 * 60 * 1000 && $fam( $u['x'] ) === $fam( $v['x'] ) ) $fit[ $uk ] = ( $u['x']['vid'] ?? '' ) ?: $uk;
			}
			if ( ! $fit ) continue;
			$v['fc'] = 'likely';
			$best = array_key_first( $fit ); foreach ( $fit as $uk => $x ) if ( $visits[ $uk ]['t1'] > $visits[ $best ]['t1'] ) $best = $uk;
			if ( 1 === count( array_unique( $fit ) ) && null === $v['m'] && $cfg['join_likely'] ) $v['from'] = $best; else $v['pf'] = $best;
		}
		unset( $v );
	}
	uasort( $visits, function ( $a, $b ) { return $b['t1'] <=> $a['t1']; } );
	return array_values( $visits );
}

/** Outbound / download clicks recorded by t.js between two moments (ms). */
function cbv_clicks( array $sites, $from_ms, $to_ms ) {
	global $wpdb;
	$t  = cbv_t()['c'];
	$in = implode( ',', array_fill( 0, count( $sites ), '%s' ) );
	$rows = $wpdb->get_results( $wpdb->prepare(
		"SELECT site, sess, visit, vid, type, url, page, created FROM $t WHERE site IN ($in) AND created >= %s AND created < %s ORDER BY id DESC LIMIT 20000",
		array_merge( $sites, array( gmdate( 'Y-m-d H:i:s', (int) ( $from_ms / 1000 ) ), gmdate( 'Y-m-d H:i:s', (int) ( $to_ms / 1000 ) ) ) )
	), ARRAY_A );
	$out = array();
	foreach ( $rows as $r ) $out[] = array( 't' => strtotime( $r['created'] . ' UTC' ) * 1000, 's' => $r['site'], 'sid' => $r['sess'], 'v' => $r['visit'], 'vid' => $r['vid'], 'ty' => $r['type'], 'u' => $r['url'], 'pg' => $r['page'] );
	return $out;
}
