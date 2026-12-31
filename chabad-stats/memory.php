<?php
/**
 * Visitor Memory (4.0): what one browser did on the site over time, kept as a summary and added to as visits finish (never worked out again
 * from the whole history). Table {prefix}cbv_mem, one row per browser and site; a visitor you named is the sum of the browsers under that name.
 * It tells what was observed on the website. It is not a judgment about a person, and an address (IP) alone never joins two browsers.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_mem_t() { global $wpdb; return $wpdb->prefix . 'cbv_mem'; }
/** A browser on a site: "cb:<visitor id>", or the session id when the browser keeps no id. "L3" = a visitor you named. */
function cbv_mem_key( $site, $vid, $sid ) { return $site . ':' . ( $vid ?: $sid ); }
function cbv_mem_key_ok( $k ) { return (bool) preg_match( '/^(L\d+|[a-z]{2,8}:[A-Za-z0-9_-]{12,40})$/', (string) $k ); }

/** One finished visit as the short record that is kept. */
function cbv_mem_rec( $v ) {
	$cats = array(); foreach ( $v['p'] as $p ) foreach ( array_slice( cbv_page_cats( $v['s'], $p[1] ), 0, 1 ) as $c ) if ( 'home' !== $c ) $cats[ $c ] = ( $cats[ $c ] ?? 0 ) + 1; // a home page tells nothing about a subject
	arsort( $cats ); $src = cbv_visit_source( $v );
	return array( 'v' => $v['id'], 's' => $v['s'], 't' => $v['t0'], 'e' => $v['t1'], 'n' => $v['n'], 'en' => $v['m'] ? (int) $v['m']['en'] : -1, 'sk' => $src['k'], 'sn' => $src['n'], 'c' => (object) array_slice( $cats, 0, 6, true ),
		'o' => $v['oc']['k'], 'b' => $v['oc']['b'], 'pu' => $v['pu'][0]['k'], 'pn' => $v['pu'][0]['n'], 'pg' => array_slice( array_values( array_unique( array_map( function ( $p ) { return $p[1]; }, $v['p'] ) ) ), 0, 8 ),
		'd' => trim( ( $v['x']['md'] ?? '' ) . ' ' . preg_replace( '/ [\d.]+$/', '', (string) ( $v['x']['br'] ?? $v['b'] ) ) ), 'i' => (string) ( $v['x']['isp'] ?? '' ), 'l' => implode( ', ', array_filter( array( $v['ct'], preg_replace( '/^[A-Z]{2}-/', '', $v['rg'] ) ) ) ) );
}
/** Adds records to what is kept. A visit that is already there is replaced, so running twice changes nothing. */
function cbv_mem_add( array $data, array $recs ) {
	$L = array(); foreach ( $data['r'] ?? array() as $r ) $L[ $r['v'] ] = $r;
	foreach ( $recs as $r ) if ( $r['t'] > ( $data['old']['to'] ?? 0 ) || isset( $L[ $r['v'] ] ) ) $L[ $r['v'] ] = json_decode( wp_json_encode( $r ), true );
	uasort( $L, function ( $a, $b ) { return $a['t'] <=> $b['t']; } );
	$first = $data['first'] ?? null; $x = reset( $L );
	if ( $x && ( ! $first || $x['t'] < $first['t'] ) ) $first = array( 't' => $x['t'], 'sk' => $x['sk'], 'sn' => $x['sn'], 'c' => $x['c'], 'v' => $x['v'] );
	$old = $data['old'] ?? array( 'n' => 0, 'views' => 0, 'en' => 0, 'mn' => 0, 'c' => array(), 'conv' => array(), 'to' => 0 );
	while ( count( $L ) > 200 ) { // very old visits are kept only as totals
		$r = array_shift( $L ); $old['n']++; $old['views'] += $r['n']; if ( $r['en'] >= 0 ) { $old['en'] += $r['en']; $old['mn']++; } $old['to'] = $r['t'];
		foreach ( $r['c'] as $c => $n ) $old['c'][ $c ] = ( $old['c'][ $c ] ?? 0 ) + 1;
		if ( 'conv' === $r['o'] ) foreach ( $r['b'] as $b ) $old['conv'][ $b ] = ( $old['conv'][ $b ] ?? 0 ) + 1;
	}
	return array( 'first' => $first, 'old' => $old, 'r' => array_values( $L ) );
}
function cbv_mem_totals( array $d ) {
	$o = $d['old']; $n = $o['n']; $views = $o['views']; $en = $o['en']; $mn = $o['mn'];
	foreach ( $d['r'] as $r ) { $n++; $views += $r['n']; if ( $r['en'] >= 0 ) { $en += $r['en']; $mn++; } }
	return array( $n, $views, $en, $mn );
}

/** Takes in the visits that have finished since last time, at most one day a run ($days for a first fill). Returns the days still to do. */
function cbv_mem_run( $days = 1 ) {
	global $wpdb; $T = cbv_mem_t();
	if ( get_transient( 'cbv_mem_lock' ) ) return -1;
	set_transient( 'cbv_mem_lock', 1, 300 );
	$cur = (int) get_option( 'cbv_mem_at', 0 ) ?: cbv_day_ms( cbv_first_day() )[0];
	$end = ( time() - 3 * HOUR_IN_SECONDS ) * 1000; // younger visits may still be going on; they are added when a profile is opened
	$n = 0;
	for ( $i = 0; $i < $days && $cur < $end; $i++ ) {
		$to = min( $end, $cur + DAY_IN_SECONDS * 1000 ); $by = array();
		foreach ( cbv_visits( array_keys( cbv_sites() ), $cur, $to ) as $v ) if ( in_array( $v['cl'], array( 'human', 'brief' ), true ) ) $by[ cbv_mem_key( $v['s'], $v['x']['vid'] ?? '', $v['sid'] ) ][] = cbv_mem_rec( $v );
		foreach ( array_chunk( $by, 200, true ) as $ch ) {
			$have = array(); $in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
			foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT k, data FROM $T WHERE k IN ($in)", array_keys( $ch ) ), ARRAY_N ) as $r ) $have[ $r[0] ] = (array) json_decode( (string) $r[1], true );
			foreach ( $ch as $k => $recs ) {
				$d = cbv_mem_add( $have[ $k ] ?? array(), $recs ); $t = cbv_mem_totals( $d );
				$wpdb->query( $wpdb->prepare( "REPLACE INTO $T (k, site, first, last, n, views, en, mn, data) VALUES (%s,%s,%d,%d,%d,%d,%d,%d,%s)", $k, strtok( $k, ':' ), $d['first']['t'], end( $d['r'] )['e'], $t[0], $t[1], $t[2], $t[3], wp_json_encode( $d ) ) );
				$n++;
			}
		}
		$cur = $to; update_option( 'cbv_mem_at', $cur, false );
	}
	delete_transient( 'cbv_mem_lock' );
	return (int) ceil( max( 0, $end - $cur ) / 864e5 );
}
add_action( 'cbv_alert_tick', function () {
	if ( get_option( 'cbv_mem_ver' ) !== ( $x = cbv_intel_ver() ) ) { update_option( 'cbv_mem_ver', $x, false ); update_option( 'cbv_mem_at', 0, false ); } // a rule changed: the visits are gone through once more, each takes the place of its earlier record
	if ( (int) get_option( 'cbv_mem_at', 0 ) < ( time() - 4 * HOUR_IN_SECONDS ) * 1000 ) cbv_mem_run( 2 );
}, 30 );

/* ---------- the answer ---------- */
/** The browsers a key stands for. */
function cbv_mem_browsers( $key ) {
	if ( 'L' !== $key[0] ) return array( $key );
	$l = cbv_labels()['l'][ $key ] ?? null; if ( ! $l ) return array();
	$out = array();
	foreach ( (array) $l['k'] as $k ) if ( preg_match( '/^([vs]):(.+)$/', $k, $m ) ) foreach ( array_keys( cbv_sites() ) as $s ) $out[] = $s . ':' . $m[2];
	return $out;
}
function cbv_memory( $key ) {
	global $wpdb;
	if ( ! cbv_mem_key_ok( $key ) ) return null;
	$label = '';
	if ( 'L' !== $key[0] ) { $idx = cbv_label_index(); $id = substr( $key, strpos( $key, ':' ) + 1 ); $label = $idx[ 'v:' . $id ] ?? ( $idx[ 's:' . $id ] ?? '' ); } else $label = $key;
	$ks = cbv_mem_browsers( $label ?: $key ); if ( ! in_array( $key, $ks, true ) && 'L' !== $key[0] ) $ks[] = $key;
	if ( ! $ks ) return null;
	$ks = array_slice( $ks, 0, 400 ); $data = array(); $in = implode( ',', array_fill( 0, count( $ks ), '%s' ) );
	$rows = (array) $wpdb->get_results( $wpdb->prepare( 'SELECT k, data FROM ' . cbv_mem_t() . " WHERE k IN ($in)", $ks ), ARRAY_N );
	$recs = array(); $old = null; $first = null;
	foreach ( $rows as $r ) {
		$d = (array) json_decode( (string) $r[1], true ); $recs = array_merge( $recs, $d['r'] );
		if ( ! $first || $d['first']['t'] < $first['t'] ) $first = $d['first'];
		if ( ! $old ) $old = $d['old']; else { foreach ( array( 'n', 'views', 'en', 'mn' ) as $f ) $old[ $f ] += $d['old'][ $f ]; foreach ( array( 'c', 'conv' ) as $f ) foreach ( $d['old'][ $f ] as $k => $n ) $old[ $f ][ $k ] = ( $old[ $f ][ $k ] ?? 0 ) + $n; }
	}
	// the last hours, which are not in the summary yet
	$from = (int) get_option( 'cbv_mem_at', 0 ); $set = array_flip( $ks ); $live = array();
	foreach ( cbv_visits( array_keys( cbv_sites() ), max( $from, ( time() - 3 * DAY_IN_SECONDS ) * 1000 ), ( time() + 60 ) * 1000 ) as $v ) if ( isset( $set[ cbv_mem_key( $v['s'], $v['x']['vid'] ?? '', $v['sid'] ) ] ) ) $live[] = cbv_mem_rec( $v );
	$D = cbv_mem_add( array( 'r' => $recs, 'first' => $first, 'old' => $old ? array( 'to' => 0 ) + $old : null ), $live );
	if ( ! $D['r'] ) return null;
	$o = cbv_memory_of( $D, $label ); $o['timeline'] = cbv_mem_pages( $o['timeline'] ); return $o;
}
/** The page of each step (path) and its page view (pv), from the stored events. Empty where it is not on record. */
function cbv_mem_pages( array $tl ) {
	global $wpdb; $t = cbv_own_t(); $P = $E = $H = array(); $cfg = cbv_intel_cfg();
	foreach ( array_chunk( array_values( array_unique( array_column( $tl, 'visit' ) ) ), 300 ) as $ch ) {
		$in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT visit, path, pv FROM {$t['pg']} WHERE visit IN ($in) ORDER BY t0", $ch ), ARRAY_N ) as $r ) $P[ $r[0] ][] = array( $r[1], $r[2] );
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT visit, path FROM {$t['hit']} WHERE type = 1 AND visit IN ($in) ORDER BY t", $ch ), ARRAY_N ) as $r ) $H[ $r[0] ][] = array( $r[1], '' ); // before 4.0 pages were not measured: the address only
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT visit, name, data, path, pv FROM {$t['hit']} WHERE type = 2 AND name <> '' AND visit IN ($in) ORDER BY t", $ch ), ARRAY_N ) as $r ) { $d = json_decode( (string) $r[2], true ); $d = is_array( $d ) ? $d : array(); $E[ $r[0] ][] = array( $r[3], $r[4], $r[1], (string) ( $d['form'] ?? ( $d['url'] ?? ( $d['file'] ?? '' ) ) ) ); }
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT visit, path, pv, info FROM {$t['sig']} WHERE kind = 'copy' AND visit IN ($in) ORDER BY t", $ch ), ARRAY_N ) as $r ) $E[ $r[0] ][] = array( $r[1], $r[2], 'copy', $r[3] );
	}
	$P += $H;
	foreach ( $tl as &$x ) {
		$hit = null; $b = $x['x']; $regs = array(); foreach ( $E[ $x['visit'] ] ?? array() as $e ) if ( 0 === strpos( $e[2], 'form' ) && 'registration' === cbv_form_type( $e[3], $e[0], $x['s'] ) ) $regs[ $e[3] ] = 1;
		if ( 'visit' === $x['ev'] ) $hit = $P[ $x['visit'] ][0] ?? null;
		elseif ( 'newcat' === $x['ev'] ) { foreach ( $P[ $x['visit'] ] ?? array() as $p ) if ( in_array( cbv_page_cats( $x['s'], $p[0] )[0] ?? '', $x['c'] ?? array(), true ) ) { $hit = $p; break; } }
		else foreach ( $E[ $x['visit'] ] ?? array() as $e ) {
			$ok = 'Donation Completed' === $b ? 'donation' === $e[2] : ( 'Page Tool Used' === $b ? cbv_form_tool( $e[3] ) && 0 === strpos( $e[2], 'form' ) : ( 0 === strpos( $b, 'Form Sent' ) || 'Registration Completed' === $b ? in_array( $e[2], array( 'form', 'form-attempt' ), true ) && ! cbv_form_tool( $e[3] ) && ( 'Form Sent (not confirmed)' === $b || ( cbv_form_sure( array( 0, 'form', '', $e[3], $e[1] ) ) && ( 'Registration Completed' === $b ) === isset( $regs[ $e[3] ] ) ) ) : ( 'Possible Abandonment' === $b ? preg_match( '/^(form|donation)-(start|attempt)$/', $e[2] ) && ! cbv_form_tool( $e[3] ) : ( 'copy' === $e[2] ? ucwords( $e[3] ) . ' Copied' === $b : false ) ) ) );
			if ( ! $ok ) foreach ( $cfg['actions'] as $a ) if ( ucwords( $a['n'] ) === $b && ( 'click' === $a['t'] ? 'outbound' === $e[2] && cbv_any( $e[3], $a['m'] ) : ( 'file' === $a['t'] ? 'download' === $e[2] && cbv_file_is( $e[3], $a['m'] ) : in_array( $a['t'], array( 'form', 'any' ), true ) && 'form-start' === $e[2] && cbv_words( $e[3] . ' ' . cbv_form_name( $e[3] ), $a['m'] ) ) ) ) $ok = true;
			if ( $ok ) $hit = $e; // the last one that fits
		}
		if ( $hit ) { $x['pv'] = (string) $hit[1]; $x['path'] = $hit[0]; } unset( $x['c'] );
	}
	return $tl;
}
/** From records to sentences. */
function cbv_memory_of( array $D, $label = '' ) {
	$cfg = cbv_intel_cfg(); $cn = array_column( $cfg['cats'], 'n', 'k' ); $R = $D['r']; $N = count( $R );
	list( $n, $views, $en, $mn ) = cbv_mem_totals( $D );
	$last = $R[ $N - 1 ]; $t0 = $D['first']['t']; $span = max( 0, $last['t'] - $t0 );
	$cats = $D['old']['c']; $src = array(); $dev = array(); $net = array(); $loc = array(); $conv = $D['old']['conv']; $pages = array(); $sites = array();
	foreach ( $R as $r ) {
		foreach ( $r['c'] as $c => $x ) $cats[ $c ] = ( $cats[ $c ] ?? 0 ) + 1;
		$k = $r['sn']; if ( ! isset( $src[ $k ] ) ) $src[ $k ] = array( 'n' => $k, 'k' => $r['sk'], 'first' => $r['t'], 'last' => $r['t'], 'c' => 0 ); $src[ $k ]['c']++; $src[ $k ]['last'] = $r['t'];
		foreach ( array( array( &$dev, $r['d'] ), array( &$net, $r['i'] ), array( &$loc, $r['l'] ), array( &$sites, $r['s'] ) ) as &$z ) { if ( '' !== $z[1] ) $z[0][ $z[1] ] = array( 'c' => ( $z[0][ $z[1] ]['c'] ?? 0 ) + 1, 'last' => $r['t'] ); } unset( $z );
		foreach ( $r['pg'] as $p ) $pages[ $r['s'] . '|' . $p ] = ( $pages[ $r['s'] . '|' . $p ] ?? 0 ) + 1;
		if ( 'conv' === $r['o'] ) foreach ( $r['b'] as $b ) if ( preg_match( '/(Completed|\(confirmed\))$/', $b ) ) $conv[ $b ] = ( $conv[ $b ] ?? 0 ) + 1;
	}
	arsort( $cats ); arsort( $pages );
	$gap = $N > 1 ? ( $last['t'] - $R[0]['t'] ) / ( $N - 1 ) : 0;
	$every = function ( $ms ) { $d = $ms / 864e5; return $d < 0.75 ? 'several times a day' : ( $d < 1.5 ? 'about once a day' : ( $d < 10 && $d > 5.5 ? 'about once a week' : ( $d > 25 && $d < 36 ? 'about once a month' : 'about every ' . round( $d ) . ' days' ) ) ); };
	$day = function ( $ms ) { return wp_date( wp_date( 'Y' ) === wp_date( 'Y', (int) ( $ms / 1000 ), cbv_tz() ) ? 'F j' : 'F j, Y', (int) ( $ms / 1000 ), cbv_tz() ); };
	$list = function ( array $k ) use ( $cn ) { $k = array_map( function ( $x ) use ( $cn ) { return $cn[ $x ] ?? $x; }, $k ); return count( $k ) < 2 ? implode( '', $k ) : implode( ', ', array_slice( $k, 0, -1 ) ) . ' and ' . end( $k ); };

	// what changed: only when there is enough to compare
	$ch = array(); $early = $recent = array(); $cut = max( 1, (int) floor( $N / 2 ) );
	foreach ( $R as $i => $r ) foreach ( $r['c'] as $c => $x ) if ( $i < $cut ) $early[ $c ] = ( $early[ $c ] ?? 0 ) + 1; else $recent[ $c ] = ( $recent[ $c ] ?? 0 ) + 1;
	$firstc = array_slice( array_keys( (array) $D['first']['c'] ), 0, 2 ); $lastnew = array();
	if ( $N >= 3 ) {
		$new = array_diff_key( $recent, $early, $D['old']['c'] ); arsort( $new ); $lastnew = array_slice( array_keys( $new ), 0, 2 );
		if ( $lastnew ) $ch[] = 'Pages under ' . $list( $lastnew ) . ' appear only in the later visits.';
		$gone = array_diff_key( array_filter( $early, function ( $x ) { return $x >= 2; } ), $recent ); if ( $gone ) $ch[] = 'Pages under ' . $list( array_slice( array_keys( $gone ), 0, 2 ) ) . ' were viewed in earlier visits, not lately.';
	}
	if ( $N >= 6 ) {
		$g1 = ( $R[ $cut - 1 ]['t'] - $R[0]['t'] ) / max( 1, $cut - 1 ); $g2 = ( $last['t'] - $R[ $cut ]['t'] ) / max( 1, $N - $cut - 1 );
		if ( $g1 > 0 && $g2 > 0 && max( $g1, $g2 ) > 864e5 && ( $g1 / $g2 >= 2 || $g2 / $g1 >= 2 ) && $every( $g1 ) !== $every( $g2 ) ) $ch[] = 'Used to visit ' . $every( $g1 ) . ', now ' . $every( $g2 ) . '.';
	}
	$rec = array(); foreach ( $cats as $c => $x ) if ( $x >= 3 && $x >= $n * .5 ) $rec[] = $c; if ( $rec ) $ch[] = $list( array_slice( $rec, 0, 2 ) ) . ': viewed in at least half of the visits.';
	if ( $last['sn'] !== $D['first']['sn'] ) $ch[] = 'First arrived from ' . $D['first']['sn'] . ', most recently from ' . $last['sn'] . '.';

	$sd = (int) round( $span / 864e5 ); $over = $sd < 1 ? 'on one day' : ( $sd < 14 ? 'over ' . $sd . ' day' . ( 1 === $sd ? '' : 's' ) : ( $sd < 60 ? 'over ' . round( $sd / 7 ) . ' weeks' : 'over ' . round( $sd / 30.4 ) . ' months' ) );
	$tx = ( $n > 1 ? 'Returning visitor: ' . $n . ' sessions ' . $over . '.' : 'First known visit.' );
	$tx .= ' First seen on ' . $day( $t0 ) . ( 'direct' === $D['first']['sk'] ? '' : ', arriving from ' . $D['first']['sn'] ) . '.';
	if ( $n > 1 ) {
		if ( $firstc ) $tx .= ' Began with pages under ' . $list( $firstc ) . '.';
		$mid = array_slice( array_values( array_diff( array_keys( $cats ), $firstc, $lastnew ) ), 0, 2 ); if ( $mid ) $tx .= ' Also viewed ' . $list( $mid ) . '.';
		if ( $lastnew ) $tx .= ' More recently viewed ' . $list( $lastnew ) . '.';
		$tx .= ' Last visit: ' . $day( $last['t'] ) . '.';
	}
	if ( $cats ) $tx .= ' Most viewed section: ' . ( $cn[ array_key_first( $cats ) ] ?? array_key_first( $cats ) ) . '.';
	if ( $conv ) { $z = array(); foreach ( $conv as $k => $x ) $z[] = $x . ' × ' . strtolower( $k ); $tx .= ' Confirmed: ' . implode( ', ', $z ) . '.'; }

	$tl = array(); $seen = array();
	foreach ( $R as $i => $r ) {
		$c = array_keys( $r['c'] ); $nw = array_diff( $c, array_keys( $seen ) ); foreach ( $c as $x ) $seen[ $x ] = 1;
		$tl[] = array( 't' => $r['t'], 'x' => ( $i ? 'Visit' : 'First known visit' ) . ' from ' . $r['sn'] . ': ' . $r['n'] . ' page' . ( 1 === $r['n'] ? '' : 's' ) . ( $r['en'] >= 0 ? ', ' . cbv_dur( $r['en'] ) . ' active' : '' ) . ( $c ? ' · ' . $list( array_slice( $c, 0, 2 ) ) : '' ), 'visit' => $r['v'], 's' => $r['s'], 'pv' => '', 'ev' => 'visit' );
		if ( $i && $nw ) $tl[] = array( 't' => $r['t'] + 1, 'x' => 'First time under ' . $list( array_values( $nw ) ), 'c' => array_values( $nw ), 'visit' => $r['v'], 's' => $r['s'], 'pv' => '', 'ev' => 'newcat' );
		foreach ( $r['b'] as $b ) if ( 'info' !== $r['o'] ) $tl[] = array( 't' => $r['e'], 'x' => $b, 'visit' => $r['v'], 's' => $r['s'], 'pv' => '', 'ev' => 'conv' === $r['o'] ? 'conv' : ( 'abandon' === $r['o'] ? 'abandon' : 'action' ) );
	}
	$pc = array(); foreach ( array_slice( $pages, 0, 10, true ) as $k => $x ) { list( $s, $p ) = explode( '|', $k, 2 ); $pc[] = array( 's' => $s, 'path' => $p, 'sessions' => $x ); }
	$nl = function ( $a ) { uasort( $a, function ( $x, $y ) { return $y['last'] <=> $x['last']; } ); $o = array(); foreach ( $a as $k => $x ) $o[] = array( 'n' => $k ) + $x; return array_slice( $o, 0, 20 ); };
	$co = array(); foreach ( $cats as $k => $x ) $co[] = array( 'k' => $k, 'n' => $cn[ $k ] ?? $k, 'sessions' => $x );
	return array( 'span' => array( 'from' => $t0, 'to' => $last['e'] ), 'sessions' => $n, 'views' => $views, 'en' => $mn ? $en : null, 'en_sessions' => $mn, 'en_avg' => $mn ? (int) round( $en / $mn ) : null, 'gap' => (int) $gap, 'freq' => $N > 1 ? $every( $gap ) : '',
		'sources' => array_values( $src ), 'original' => $D['first']['sn'], 'latest' => $last['sn'], 'cats' => $co, 'pages' => $pc, 'changes' => $ch, 'text' => $tx, 'conv' => array_map( function ( $k, $x ) { return array( 'n' => $k, 'c' => $x ); }, array_keys( $conv ), $conv ),
		'devices' => $nl( $dev ), 'nets' => $nl( $net ), 'places' => $nl( $loc ), 'sites' => $nl( $sites ), 'timeline' => array_reverse( array_slice( $tl, -300 ) ), 'label' => $label, 'identity' => $label ? 'labelled' : 'browser',
		'data_from' => cbv_day_ms( cbv_first_day() )[0], 'measured_since' => cbv_measured_since() );
}

/* ---------- your notes on a visitor ---------- */
/** A named visitor's choice is on the label only, so "notify" is given here for visitors without a name. */
function cbv_note_get( $key ) { $n = (array) get_option( 'cbv_notes', array() ); $o = $n[ $key ] ?? null; if ( $o && cbv_note_label( $key ) ) unset( $o['notify'] ); return $o; }
/** For the screen: the note, and the choice wherever it is kept. */
function cbv_note_view( $key ) { $o = cbv_note_get( $key ); $l = cbv_note_label( $key ); return $l ? (array) $o + cbv_note_choice( $l ) : $o; }
/** The label of a visitor key: "L3" itself, or the label its browser was given. '' = no name. */
function cbv_note_label( $key ) { $L = cbv_labels()['l']; if ( isset( $L[ $key ] ) ) return $key; $x = cbv_label_index(); $id = substr( (string) strstr( (string) $key, ':' ), 1 ); return '' === $id ? '' : (string) ( $x[ 'v:' . $id ] ?? ( $x[ 's:' . $id ] ?? '' ) ); }
/** How you are told about a named visitor. It lives on the label ("nt", with "a" = tell me), where the emails and notifications look. notify = the same in one word. */
function cbv_note_choice( $lid ) { $l = cbv_labels()['l'][ $lid ] ?? array(); $nt = function_exists( 'cbv_label_notify' ) ? cbv_label_notify( $l ) : null; $w = empty( $l['nt'] ) || ! $nt ? 'default' : ( 'off' === $nt['how'] ? 'never' : 'always' ); return array( 'notify' => $w, 'nt' => $nt, 'told' => empty( $l['a'] ) ? 0 : 1 ); }
/** $x: {how: now|day|off, email: 0|1, cool: hours}, or always | never | default (as it was before a choice was made). */
function cbv_note_choose( $lid, $x ) {
	$L = cbv_labels(); if ( ! isset( $L['l'][ $lid ] ) ) return false; $l = $L['l'][ $lid ]; $old = (array) ( $l['nt'] ?? array() );
	if ( 'default' === $x ) { if ( ! $old ) return true; if ( isset( $old['was'] ) ) $l['a'] = (bool) $old['was']; unset( $l['nt'] ); }
	else {
		if ( is_string( $x ) && $old && $x === cbv_note_choice( $lid )['notify'] ) return true; // the same word again keeps the details
		if ( ! is_array( $x ) ) $x = 'never' === $x ? array( 'how' => 'off', 'email' => 0 ) : array( 'how' => 'now', 'email' => 1 );
		$l['nt'] = cbv_label_notify( array( 'nt' => array_filter( $x, 'is_scalar' ) + $old ) ) + array( 'was' => (int) ( $old['was'] ?? ! empty( $l['a'] ) ) ); $l['a'] = true; // "a" on: the choice in nt is followed, also when it is "off"
	}
	$L['l'][ $lid ] = $l; cbv_labels_save( $L ); return true;
}
add_action( 'rest_api_init', function () {
	register_rest_route( 'cbv/v1', '/visitor-memory', array( 'methods' => 'GET', 'permission_callback' => 'cbv_can', 'callback' => function ( $q ) {
		$k = (string) $q['id']; $m = cbv_mem_key_ok( $k ) ? cbv_memory( $k ) : null;
		if ( ! $m ) return new WP_Error( 'none', 'Nothing is remembered for this visitor.', array( 'status' => 404 ) );
		return $m + array( 'id' => $k, 'note' => cbv_note_view( $m['label'] ?: $k ) );
	} ) );
	register_rest_route( 'cbv/v1', '/visitor-note', array( 'methods' => 'POST', 'permission_callback' => 'cbv_can', 'callback' => function ( $q ) {
		$b = (array) $q->get_json_params(); $k = (string) ( $b['id'] ?? '' );
		if ( ! cbv_mem_key_ok( $k ) ) return new WP_Error( 'bad', 'Unknown visitor', array( 'status' => 400 ) );
		$n = (array) get_option( 'cbv_notes', array() ); $o = (array) ( $n[ $k ] ?? array() );
		if ( isset( $b['notes'] ) ) $o['notes'] = mb_substr( sanitize_textarea_field( (string) $b['notes'] ), 0, 4000 );
		if ( isset( $b['tags'] ) ) $o['tags'] = array_slice( array_values( array_unique( array_filter( array_map( function ( $x ) { return mb_substr( sanitize_text_field( (string) $x ), 0, 40 ); }, (array) $b['tags'] ) ) ) ), 0, 20 );
		$ch = isset( $b['nt'] ) && is_array( $b['nt'] ) ? $b['nt'] : ( isset( $b['notify'] ) ? ( in_array( $b['notify'], array( 'always', 'never' ), true ) ? $b['notify'] : 'default' ) : null ); $lid = cbv_note_label( $k ); $msg = '';
		if ( null !== $ch && $lid && function_exists( 'cbv_label_notify' ) ) cbv_note_choose( $lid, $ch ); elseif ( null !== $ch ) { if ( is_array( $ch ) ) { $w = 'off' === ( $ch['how'] ?? '' ) ? 'never' : 'always'; if ( 'day' === ( $ch['how'] ?? '' ) || ! empty( $ch['cool'] ) || ( 'always' === $w && isset( $ch['email'] ) && ! $ch['email'] ) ) $msg = 'Saved as “Always”. To choose how often, or without email, give this visitor a name first.'; $ch = $w; } $o['notify'] = $ch; }
		if ( $lid || 'default' === ( $o['notify'] ?? 'default' ) ) unset( $o['notify'] );
		$o['at'] = time();
		if ( ! ( $o['notes'] ?? '' ) && ! ( $o['tags'] ?? array() ) && empty( $o['notify'] ) ) unset( $n[ $k ] ); else $n[ $k ] = $o;
		update_option( 'cbv_notes', $n, false );
		return array( 'ok' => 1, 'note' => cbv_note_view( $k ), 'message' => $msg );
	} ) );
} );
