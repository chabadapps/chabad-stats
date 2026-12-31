<?php
/**
 * What the collector does with a "ping" (4.0): how a page view was really used. Stand-alone: no WordPress functions here, because the light
 * collector uses it too. The caller gives $run( sql with ? marks, args ) → rows for SELECT, number of changed rows otherwise.
 *
 * The tracker sends totals for one page view (id "pv"), again and again while the page is open; the newest total replaces the older one, so a
 * ping that arrives twice or late never counts twice.
 *   en active time · vi time the tab was visible · el time since the page opened · dp how far down (0-100) · ac trusted inputs
 *   hw how: 1 mouse, 2 click or tap, 4 keyboard, 8 wheel or finger · la last input · pf speed · es buttons seen and clicked · sg signals
 *   tab the browser tab · op the tab it was opened from · nav how the page was reached (load, reload, back, spa) · ver the page's layout
 *   sp when it was active and visible, { a: [[from, to], …], v: … } in ms since the page opened. Active time of a visit is the union of these
 *      over all its tabs, so two tabs never count the same second twice
 *   at which parts were on screen: { id: [kind, label, exposures, active ms, visible ms, most % seen, clicks, top, height, first seen] }
 */

/** Words in an address that are keys, not pages: their value is never stored. */
function cbv_clean_query( $q ) {
	if ( '' === (string) $q ) return '';
	$out = array();
	foreach ( explode( '&', (string) $q ) as $kv ) {
		if ( preg_match( '/^(_?token|access_token|refresh_token|id_token|api_?key|key|pass|passwd|password|pwd|secret|client_secret|sig|signature|auth|otp|pin|code|session|sessionid|sid|sso|nonce|_wpnonce|reset_?key|jwt|card|cvc|cvv)=/i', $kv ) ) $kv = strtok( $kv, '=' ) . '=…';
		$out[] = $kv;
	}
	return implode( '&', $out );
}
function cbv_ping_uuid( $s ) { return is_string( $s ) && preg_match( '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $s ); }
function cbv_ping_cut( $s, $n ) {
	$s = is_scalar( $s ) ? trim( preg_replace( '/[\x00-\x1F\x7F]+/', ' ', (string) $s ) ) : '';
	if ( function_exists( 'mb_check_encoding' ) && ! mb_check_encoding( $s, 'UTF-8' ) ) $s = mb_convert_encoding( $s, 'UTF-8', 'UTF-8' );
	return function_exists( 'mb_substr' ) ? mb_substr( $s, 0, $n, 'UTF-8' ) : substr( $s, 0, $n );
}
function cbv_sig_kinds() { return array( 'rage', 'dead', 'error', 'broken', 'reload', 'nf', 'formerr', 'copy', 'tabdup' ); }
/** [[from, to], …] put in order, overlaps joined, at most 80 kept. */
function cbv_spans( $L, $max = 86400000 ) {
	$o = array();
	foreach ( is_array( $L ) ? array_slice( $L, 0, 400 ) : array() as $x ) if ( is_array( $x ) && isset( $x[0], $x[1] ) ) { $a = max( 0, min( $max, (int) $x[0] ) ); $b = max( 0, min( $max, (int) $x[1] ) ); if ( $b > $a ) $o[] = array( $a, $b ); }
	sort( $o );
	$r = array();
	foreach ( $o as $x ) { $n = count( $r ); if ( $n && $x[0] <= $r[ $n - 1 ][1] ) $r[ $n - 1 ][1] = max( $r[ $n - 1 ][1], $x[1] ); else $r[] = $x; }
	return $r;
}

/** Stores one ping. $T = table prefix. $rule = [ active ms, inputs ] a visit needs before it may be told about. Returns true when this ping made the visit "real" for the notifications. */
function cbv_ping_store( $site, array $pl, $T, $run, array $rule = array( 5000, 2 ) ) {
	$pv = (string) ( $pl['pv'] ?? '' ); $visit = (string) ( $pl['visit'] ?? '' );
	if ( ! preg_match( '/^[0-9a-f]{16}$/', $pv ) || ! cbv_ping_uuid( $visit ) ) return false;
	$own  = $run( "SELECT site FROM {$T}cbv_sess WHERE visit = ?", array( $visit ) );
	if ( ! $own || $own[0]['site'] !== $site ) return false;           // no such visit here
	$had  = $run( "SELECT visit FROM {$T}cbv_pg WHERE pv = ?", array( $pv ) );
	if ( $had ? $had[0]['visit'] !== $visit : (int) $run( "SELECT COUNT(*) n FROM {$T}cbv_pg WHERE visit = ?", array( $visit ) )[0]['n'] >= 300 ) return false; // a page view of another visit (its id is in a shared recording), or a program inventing page views
	$now  = (int) round( microtime( true ) * 1000 );
	$cnow = (float) ( $pl['now'] ?? 0 );
	$skew = $cnow > 1e12 ? $now - (int) $cnow : 0;                 // the visitor's clock may be wrong: every moment is moved to the server's clock
	$at   = function ( $ms ) use ( $now, $skew ) { $ms = (float) $ms; return $ms > 1e12 ? max( $now - 86400000, min( $now, (int) $ms + $skew ) ) : 0; };
	$i    = function ( $k, $max = 86400000 ) use ( $pl ) { return max( 0, min( $max, (int) ( $pl[ $k ] ?? 0 ) ) ); };
	$el   = $i( 'el' ); $vi = min( $i( 'vi' ), $el ); $en = min( $i( 'en' ), $vi );
	$pf   = is_array( $pl['pf'] ?? null ) ? $pl['pf'] : array();
	$f    = function ( $k, $max ) use ( $pf ) { return isset( $pf[ $k ] ) && is_numeric( $pf[ $k ] ) ? max( 0, min( $max, (int) round( $pf[ $k ] ) ) ) : -1; }; // -1 = the browser did not say
	$path = cbv_ping_cut( parse_url( (string) ( $pl['url'] ?? '/' ), PHP_URL_PATH ) ?: '/', 500 );
	$els  = array();
	if ( is_array( $pl['es'] ?? null ) ) foreach ( array_slice( $pl['es'], 0, 60, true ) as $k => $x ) if ( is_array( $x ) ) $els[ cbv_ping_cut( $k, 140 ) ] = array( empty( $x[0] ) ? 0 : 1, max( 0, min( 999, (int) ( $x[1] ?? 0 ) ) ), $at( $x[2] ?? 0 ) );
	$els  = $els ? (string) json_encode( $els, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) : '';
	if ( strlen( $els ) > 15000 ) $els = '';
	$sp   = is_array( $pl['sp'] ?? null ) ? $pl['sp'] : array();
	$sp   = array( 'a' => array_slice( cbv_spans( $sp['a'] ?? null, $el ), 0, 80 ), 'v' => array_slice( cbv_spans( $sp['v'] ?? null, $el ), 0, 80 ) );
	$sp   = $sp['a'] || $sp['v'] ? (string) json_encode( $sp ) : '';
	$seen = array();
	if ( is_array( $pl['at'] ?? null ) ) foreach ( array_slice( $pl['at'], 0, 120, true ) as $k => $x ) {
		if ( ! is_array( $x ) || count( $x ) < 10 ) continue;
		$n = function ( $j, $m ) use ( $x ) { return max( 0, min( $m, (int) $x[ $j ] ) ); };
		$vis = min( $n( 4, 86400000 ), $el );
		$seen[ cbv_ping_cut( $k, 100 ) ] = array( preg_replace( '/[^a-z]/', '', (string) $x[0] ), cbv_ping_cut( $x[1], 80 ), $n( 2, 9999 ), min( $n( 3, 86400000 ), $vis ), $vis, $n( 5, 100 ), $n( 6, 999 ), $n( 7, 1000000 ), $n( 8, 1000000 ), $n( 9, 86400000 ) );
	}
	$seen = $seen ? (string) json_encode( $seen, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) : '';
	if ( strlen( $seen ) > 40000 ) $seen = '';
	$h16  = function ( $k ) use ( $pl ) { return preg_match( '/^[0-9a-f]{16}$/', (string) ( $pl[ $k ] ?? '' ) ) ? (string) $pl[ $k ] : ''; };
	$nav  = in_array( $pl['nav'] ?? '', array( 'load', 'reload', 'back', 'spa' ), true ) ? $pl['nav'] : 'load';
	$ver  = substr( preg_replace( '/[^a-z0-9]/', '', (string) ( $pl['ver'] ?? '' ) ), 0, 12 );
	$la   = $at( $pl['la'] ?? 0 );
	$net  = preg_replace( '/[^a-z0-9-]/', '', (string) ( $pf['net'] ?? '' ) );
	$run( "INSERT INTO {$T}cbv_pg (pv, site, visit, t0, path, en, vi, el, dp, ac, hw, la, ex, vw, ph, lcp, inp, cls, ttfb, ld, net, els, tab, op, nav, ver, sp, att) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
		ON DUPLICATE KEY UPDATE els = IF(VALUES(els) = '' OR VALUES(el) < el, els, VALUES(els)), sp = IF(VALUES(sp) = '' OR VALUES(el) < el, sp, VALUES(sp)), att = IF(VALUES(att) = '' OR VALUES(el) < el, att, VALUES(att)), tab = IF(VALUES(tab) = '', tab, VALUES(tab)), op = IF(VALUES(op) = '', op, VALUES(op)), ver = IF(ver = '', VALUES(ver), ver),
		en = GREATEST(en, VALUES(en)), vi = GREATEST(vi, VALUES(vi)), el = GREATEST(el, VALUES(el)), dp = GREATEST(dp, VALUES(dp)), ac = GREATEST(ac, VALUES(ac)), hw = hw | VALUES(hw), la = GREATEST(la, VALUES(la)), ex = GREATEST(ex, VALUES(ex)), ph = GREATEST(ph, VALUES(ph)),
		lcp = GREATEST(lcp, VALUES(lcp)), inp = GREATEST(inp, VALUES(inp)), cls = GREATEST(cls, VALUES(cls)), ttfb = GREATEST(ttfb, VALUES(ttfb)), ld = GREATEST(ld, VALUES(ld)), net = IF(VALUES(net) = '', net, VALUES(net))",
		array( $pv, $site, $visit, $now - $el, $path, $en, $vi, $el, $i( 'dp', 100 ), $i( 'ac', 60000 ), $i( 'hw', 15 ), $la, empty( $pl['ex'] ) ? 0 : 1, $i( 'vw', 20000 ), $i( 'ph', 1000000 ),
			$f( 'lcp', 120000 ), $f( 'inp', 60000 ), $f( 'cls', 100000 ), $f( 'ttfb', 120000 ), $f( 'ld', 300000 ), substr( $net, 0, 10 ), $els, $h16( 'tab' ), $h16( 'op' ), $nav, $ver, $sp, $seen ) );
	if ( is_array( $pl['sg'] ?? null ) ) {
		$had = $run( "SELECT COUNT(*) n FROM {$T}cbv_sig WHERE visit = ?", array( $visit ) );
		$t0   = (int) ( $run( "SELECT t0 FROM {$T}cbv_pg WHERE pv = ?", array( $pv ) )[0]['t0'] ?? $now - $el );
		$born = $cnow - (int) ( $pl['el'] ?? 0 ); // when the page opened, on the visitor's clock: the same in every ping, so a signal sent twice gets the same moment
		$room = 200 - (int) ( $had[0]['n'] ?? 0 ); // one broken page can shout thousands of errors
		foreach ( array_slice( $pl['sg'], 0, max( 0, min( 20, $room ) ) ) as $s ) {
			if ( ! is_array( $s ) || ! in_array( $s[1] ?? '', cbv_sig_kinds(), true ) ) continue;
			$run( "INSERT IGNORE INTO {$T}cbv_sig (site, visit, pv, t, kind, path, info) VALUES (?,?,?,?,?,?,?)", array( $site, $visit, $pv, $t0 + max( 0, min( 86400000, (int) ( (float) ( $s[0] ?? 0 ) - $born ) ) ), $s[1], $path, cbv_ping_cut( $s[2] ?? '', 300 ) ) );
		}
	}
	if ( $la ) $run( "UPDATE {$T}cbv_sess SET t1 = GREATEST(t1, ?) WHERE visit = ?", array( $la, $visit ) );
	return cbv_ping_real( $visit, $T, $run, $rule );
}

/** Notifications: is this visit worth telling about? (Whether it counts as a person's visit is decided separately, see measure.php.) Works without a recording. */
function cbv_ping_real( $visit, $T, $run, array $rule ) {
	$x = $run( "SELECT SUM(en) en, SUM(ac) ac, COUNT(*) n FROM {$T}cbv_pg WHERE visit = ?", array( $visit ) );
	$en = (int) ( $x[0]['en'] ?? 0 ); $ac = (int) ( $x[0]['ac'] ?? 0 ); $n = (int) ( $x[0]['n'] ?? 0 );
	if ( $en < $rule[0] || ! $ac || ( $ac < $rule[1] && $n < 2 && $en < 30000 ) ) return false;
	$run( "UPDATE {$T}cbv_sess SET person = 1 WHERE visit = ? AND person = 0", array( $visit ) );
	return 1 === $run( "UPDATE {$T}cbv_sess SET told = 1 WHERE visit = ? AND told = 0 AND au = 0", array( $visit ) );
}

/**
 * The same event twice: a form or gift confirmed by the server is not counted again when the browser reports it too, or when the thank-you
 * page is opened again. A form sent a second time on purpose has a new "form-attempt" in between and does count; a gift goes by its transaction id.
 */
function cbv_event_seen( $visit, $name, $data, $T, $run, $now ) {
	if ( ! preg_match( '/^(form|form-attempt|donation|donation-attempt|donation-start|donation-view)$/', $name ) ) return false;
	$txn = (string) ( $data['txn'] ?? '' );
	$srv = 0 === strpos( (string) ( $data['via'] ?? '' ), 'server.' ); // our server's own report is never held back by what a page said before
	$no  = $srv ? (int) ( $data['gift'] ?? 0 ) : 0; // two gifts with different numbers are two gifts
	if ( '' !== $txn && preg_match( '/^donation/', $name ) ) {
		foreach ( $run( "SELECT data FROM {$T}cbv_hit WHERE visit = ? AND type = 2 AND name = ?", array( $visit, $name ) ) as $r ) { $d = (array) json_decode( (string) $r['data'], true ); if ( (string) ( $d['txn'] ?? '' ) === $txn && ( ! $srv || 0 === strpos( (string) ( $d['via'] ?? '' ), 'server.' ) ) && ( ! $no || empty( $d['gift'] ) || $no === (int) $d['gift'] ) ) return true; }
		return false;
	}
	$go   = (string) ( $data['go'] ?? '' ); // one press of Send
	$of   = function ( $d ) use ( $name ) { return (string) ( $d[ 'donation-view' === $name ? 'page' : 'form' ] ?? '' ); }; // the form was shown: once per page address
	$key  = $of( $data );
	$last = 0; $try = 0;
	foreach ( $run( "SELECT name, t, data FROM {$T}cbv_hit WHERE visit = ? AND type = 2 AND name IN (?, 'form-attempt')", array( $visit, $name ) ) as $r ) {
		$d = json_decode( (string) $r['data'], true );
		if ( $of( (array) $d ) !== $key ) continue;
		if ( $srv && 0 !== strpos( (string) ( $d['via'] ?? '' ), 'server.' ) ) continue;
		if ( $no && $no !== (int) ( $d['gift'] ?? 0 ) ) continue;
		if ( '' !== $go && $r['name'] === $name && (string) ( $d['go'] ?? '' ) === $go ) return true;
		if ( $r['name'] === $name ) $last = max( $last, (int) $r['t'] ); else $try = max( $try, (int) $r['t'] );
	}
	if ( ! $last || '' !== $go ) return false;
	if ( 'form' === $name ) return $try <= $last;
	return $now - $last < ( 'form-attempt' === $name ? 2000 : 1800000 );
}
