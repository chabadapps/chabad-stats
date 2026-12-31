<?php
/**
 * Reports of 4.0. Every one works on the same list of visits (cbv_visits), so the same range, filters and scope give the same numbers
 * everywhere: on the screen, in the CSV made from it, in the API and in the emails.
 *   ?site=all|cb  (or sites=cb,cyp)  &from=Y-m-d &to=Y-m-d  &f=[filters, as in the app's address]  &scope=human (default) | all | auto
 * Answer: { rows, total, period: {from, to, tz, days, capped}, scope, measured_since, note, … }. A row's "f" is the filter that opens exactly its visits.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

/* ---------- the app's filters, on the server ---------- */
function cbv_us_states() { static $s = null; return $s ?: ( $s = array_combine( explode( ' ', 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY' ), explode( ',', 'Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,District of Columbia,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,Virginia,Washington,West Virginia,Wisconsin,Wyoming' ) ) ); }
/** What a filter looks at: [type, value(s)]. The names are the app's (FD in app.js); new in 4.0: cl oc pu act ens tabs rec clk rep cat, and by exact page ("site|/path/") path land last. */
function cbv_f_value( $v, $k ) {
	$url = function ( $p ) use ( $v ) { return ( cbv_sites()[ $v['s'] ]['host'] ?? '' ) . $p[1] . ( $p[2] ? '?' . $p[2] : '' ) . ' ' . $p[3]; };
	$q = array(); if ( $v['p'] ) { parse_str( (string) $v['p'][0][2], $q ); $q = array_change_key_case( $q ); }
	$ev = function ( $name ) use ( $v ) { $o = array(); foreach ( $v['e'] as $e ) if ( $e[1] === $name ) $o[] = (string) ( $e[3] ?? '' ); return $o; };
	switch ( $k ) {
		case 'len': return array( 'range', ( $v['t1'] - $v['t0'] ) / 1000 );
		case 'pv': return array( 'range', $v['n'] );
		case 'spv': return array( 'range', $v['tv'] );
		case 'ens': return array( 'range', $v['m'] ? $v['m']['en'] / 1000 : null );
		case 'tabs': return array( 'range', $v['m']['tabs'] ?? null );
		case 'rep': return array( 'range', $v['pr'] ? ( $v['t0'] - $v['pr'] ) / 864e5 : null );
		case 'dl': return array( 'text', $ev( 'download' ) );
		case 'ex': return array( 'text', $ev( 'outbound' ) );
		case 'clk': $o = array_merge( $ev( 'outbound' ), $ev( 'download' ) ); foreach ( cbv_clicked( $v['id'] ) as $x ) $o[] = $x; return array( 'text', $o );
		case 'goal': return array( 'sel', cbv_goal_hits( $v, cbv_settings()['goals'] ) );
		case 'page': return array( 'text', array_map( $url, $v['p'] ) );
		case 'path': return array( 'sel', array_map( function ( $p ) use ( $v ) { return $v['s'] . '|' . $p[1]; }, $v['p'] ) );
		case 'entry': return array( 'text', $v['p'] ? array( $url( $v['p'][0] ) ) : array() );
		case 'exit': return array( 'text', $v['p'] ? array( $url( end( $v['p'] ) ) ) : array() );
		case 'last': return array( 'sel', $v['p'] ? array( $v['s'] . '|' . end( $v['p'] )[1] ) : array() );
		case 'land': return array( 'sel', $v['p'] ? array( $v['s'] . '|' . $v['p'][0][1] ) : array() );
		case 'src': return array( 'sel', array( cbv_visit_source( $v )['k'] ) );
		case 'ref': return array( 'text', $v['r'] ? array( 'https://' . $v['r'][0] . $v['r'][1] . ( $v['r'][2] ? '?' . $v['r'][2] : '' ) ) : array() );
		case 'utmc': return array( 'text', array_filter( array( $q['utm_campaign'] ?? ( isset( $q['gad_campaignid'] ) ? 'Google Ads ' . $q['gad_campaignid'] : '' ) ) ) );
		case 'utms': return array( 'text', array_filter( array( $q['utm_source'] ?? '' ) ) );
		case 'utmm': return array( 'text', array_filter( array( $q['utm_medium'] ?? '' ) ) );
		case 'kw': parse_str( (string) ( $v['r'][2] ?? '' ), $r ); $x = ''; foreach ( array( 'q', 'p', 'query', 'text', 'wd' ) as $z ) if ( ! $x && ! empty( $r[ $z ] ) ) $x = $r[ $z ]; if ( ! $x && ! empty( $q['utm_term'] ) && ! preg_match( '/^[\d_-]+$/', $q['utm_term'] ) ) $x = $q['utm_term']; return array( 'text', array_filter( array( $x ) ) );
		case 'loc': $st = preg_replace( '/^[A-Z]{2}-/', '', $v['rg'] ); return array( 'text', array( implode( ', ', array_filter( array( $v['ct'], 'US' === $v['cc'] ? ( cbv_us_states()[ $st ] ?? $st ) : $st, $v['cc'] && class_exists( 'Locale' ) ? Locale::getDisplayRegion( '-' . $v['cc'], 'en' ) : $v['cc'] ) ) ) . ' ' . $v['cc'] . ' ' . $v['rg'] ) );
		case 'lang': return array( 'text', array( $v['lg'] ) );
		case 'ip': return array( 'text', array_filter( array( $v['x']['ip'] ?? '' ) ) );
		case 'isp': return array( 'text', array_filter( array( $v['x']['isp'] ?? '' ) ) );
		case 'os': return array( 'text', array( $v['os'] . ' ' . ( $v['x']['osv'] ?? '' ) . ' ' . cbv_dev_group( $v ) ) );
		case 'browser': return array( 'text', array( cbv_browser_name( $v ) ) );
		case 'device': return array( 'text', array( cbv_dev_group( $v ) . ' ' . ( $v['x']['md'] ?? '' ) . ' ' . $v['dv'] . ' ' . $v['sc'] ) );
		case 'label': $n = '' !== $v['lb'] ? ( cbv_labels()['l'][ $v['lb'] ]['n'] ?? '' ) : ''; return array( 'sel', $n ? array( $n, '*' ) : array() );
		case 'new': return array( 'sel', array( $v['nw'] ? 'new' : 'ret' ) );
		case 'real': return array( 'sel', array( $v['wy'] ? '0' : '1' ) );
		case 'site': return array( 'sel', array( $v['s'] ) );
		case 'area': $x = cbv_visit_local( $v ); return array( 'sel', null === $x ? array( 'none' ) : array( $x ? 'local' : 'away' ) );
		case 'grp': return array( 'sel', array( cbv_search_group( $v ) ) );
		case 'srcn': return array( 'sel', array( cbv_visit_source( $v )['n'] ) );
		case 'cl': return array( 'sel', array( $v['cl'] ) );
		case 'oc': return array( 'sel', array( $v['oc']['k'] ) );
		case 'act': return array( 'sel', $v['oc']['a'] );
		case 'pu': return array( 'sel', array_column( $v['pu'], 'k' ) );
		case 'pu1': return array( 'sel', array( $v['pu'][0]['k'] ?? '' ) );
		case 'rec': return array( 'sel', array( $v['rp'] > 0 ? '1' : '0' ) );
		case 'cat': $o = array(); foreach ( $v['p'] as $p ) foreach ( cbv_page_cats( $v['s'], $p[1] ) ?: array( '-' ) as $c ) $o[ $c ] = 1; return array( 'sel', array_map( 'strval', array_keys( $o ) ) ); // '-' = a page in no group ("Other pages")
		case 'id': return array( 'sel', array( $v['id'] ) );
	}
	return null;
}
/** Names of the buttons clicked in a visit (measured pages). Read once for the list in hand, see cbv_clicked_load. */
function cbv_clicked( $id, $load = null ) {
	static $c = array();
	if ( null !== $load ) {
		global $wpdb; $c = array();
		foreach ( array_chunk( $load, 400 ) as $ch ) foreach ( (array) $wpdb->get_results( $wpdb->prepare( 'SELECT visit, att, els FROM ' . cbv_own_t()['pg'] . ' WHERE visit IN (' . implode( ',', array_fill( 0, count( $ch ), '%s' ) ) . ") AND els <> ''", $ch ), ARRAY_N ) as $r ) {
			$a = (array) json_decode( (string) $r[1], true );
			foreach ( (array) json_decode( (string) $r[2], true ) as $k => $x ) if ( ! empty( $x[1] ) ) $c[ $r[0] ][] = ( $a[ $k ][1] ?? '' ) . ' ' . $k;
		}
		return array();
	}
	return $c[ $id ] ?? array();
}
function cbv_dev_group( $v ) { return 'mobile' === $v['dv'] ? 'Mobile' : ( 'tablet' === $v['dv'] ? 'Tablet' : 'Desktop' ); }
function cbv_browser_name( $v ) {
	static $bn = array( 'ios' => 'Safari (iOS)', 'crios' => 'Chrome for iOS', 'edge-chromium' => 'Edge', 'edge-ios' => 'Edge', 'samsung' => 'Samsung Internet', 'facebook' => 'Facebook app', 'instagram' => 'Instagram app', 'fxios' => 'Firefox for iOS', 'chromium-webview' => 'Android WebView', 'ios-webview' => 'iOS WebView' );
	return ! empty( $v['x']['br'] ) ? preg_replace( '/ [\d.]+$/', '', $v['x']['br'] ) : ( $bn[ $v['b'] ] ?? ucfirst( (string) $v['b'] ) );
}
function cbv_f_ok( $v, $f ) {
	$d = cbv_f_value( $v, (string) ( $f['k'] ?? '' ) ); if ( ! $d ) return true;
	if ( 'range' === $d[0] ) {
		$lo = isset( $f['min'] ) && '' !== $f['min'] ? (float) $f['min'] : -INF; $hi = isset( $f['max'] ) && '' !== $f['max'] ? (float) $f['max'] : INF;
		if ( null === $d[1] ) return false; // not measured: neither in nor out
		$hit = $d[1] >= $lo && $d[1] <= $hi;
	} elseif ( 'sel' === $d[0] ) $hit = in_array( (string) ( $f['v'] ?? '' ), array_map( 'strval', $d[1] ), true );
	else { $n = mb_strtolower( (string) ( $f['v'] ?? '' ) ); $hit = false; if ( '' === $n ) $hit = (bool) $d[1]; else foreach ( $d[1] as $x ) if ( false !== mb_strpos( mb_strtolower( (string) $x ), $n ) ) { $hit = true; break; } }
	return 'not' === ( $f['op'] ?? '' ) ? ! $hit : $hit;
}
function cbv_f_parse( $s ) { $f = is_array( $s ) ? $s : json_decode( (string) $s, true ); return is_array( $f ) ? array_slice( array_values( array_filter( $f, 'is_array' ) ), 0, 20 ) : array(); }

/** Visits of a question + the head of its answer. Hidden addresses and hidden visitors are left out, as in the app. */
function cbv_rep_in( $q, $from = null, $to = null ) {
	$sites = $q['sites'] ? array_values( array_intersect( explode( ',', (string) $q['sites'] ), array_keys( cbv_sites() ) ) ) : array();
	if ( ! $sites ) $sites = cbv_req_sites( $q['site'] );
	$t = cbv_today(); $f = cbv_ymd( $from ?: $q['from'], ( new DateTime( $t, cbv_tz() ) )->modify( '-29 days' )->format( 'Y-m-d' ) ); $e = cbv_ymd( $to ?: $q['to'], $t );
	if ( $e < $f ) list( $f, $e ) = array( $e, $f );
	$days = cbv_days_between( $f, $e ); $cap = 0;
	if ( count( $days ) > 92 ) { $f = $days[ count( $days ) - 92 ]; $cap = 1; $days = array_slice( $days, -92 ); }
	$scope = in_array( $q['scope'], array( 'all', 'auto', 'human' ), true ) ? $q['scope'] : 'human';
	$vs = cbv_visits( $sites, cbv_day_ms( $f )[0], cbv_day_ms( $e )[1] );
	$hide = array_flip( (array) cbv_settings()['hide_ips'] ); $L = cbv_labels()['l']; $fl = cbv_f_parse( $q['f'] );
	$vs = array_values( array_filter( $vs, function ( $v ) use ( $hide, $L, $scope ) { return ! isset( $hide[ $v['x']['ip'] ?? '-' ] ) && empty( $L[ $v['lb'] ]['h'] ) && cbv_in_scope( $v, $scope ); } ) );
	if ( $fl ) { if ( in_array( 'clk', array_column( $fl, 'k' ), true ) ) cbv_clicked( '', array_column( $vs, 'id' ) ); $vs = array_values( array_filter( $vs, function ( $v ) use ( $fl ) { foreach ( $fl as $x ) if ( ! cbv_f_ok( $v, $x ) ) return false; return true; } ) ); }
	return array( $vs, array( 'rows' => array(), 'total' => count( $vs ), 'period' => array( 'from' => $f, 'to' => $e, 'days' => count( $days ), 'tz' => cbv_tz()->getName(), 'capped' => $cap ), 'scope' => $scope, 'measured_since' => cbv_measured_since(), 'note' => $e < cbv_first_day() || $f < cbv_first_day() ? 'Records begin on ' . cbv_first_day() . '.' : '' ), $sites );
}
function cbv_pct( $a, $b ) { return $b ? round( $a / $b * 100, 1 ) : null; }
function cbv_mid( array $a, $p = .5 ) { if ( ! $a ) return null; sort( $a ); return $a[ (int) min( count( $a ) - 1, max( 0, ceil( count( $a ) * $p ) - 1 ) ) ]; }
function cbv_top( array $a, $n = 5, $key = 'n' ) { arsort( $a ); $o = array(); foreach ( array_slice( $a, 0, $n, true ) as $k => $x ) $o[] = array( $key => (string) $k, 'c' => $x ); return $o; }
function cbv_vkey( $v ) { return $v['s'] . ':' . ( ( $v['x']['vid'] ?? '' ) ?: $v['sid'] ); }
function cbv_day_of( $ms ) { return wp_date( 'Y-m-d', (int) ( $ms / 1000 ), cbv_tz() ); }

/** 1 local, 0 not, null when no local area is set or the place of the visit is not known. The area is a setting (calendar.php). */
function cbv_visit_local( $v ) { $x = function_exists( 'cbv_is_local' ) ? cbv_is_local( (string) $v['cc'], (string) $v['rg'], (string) $v['ct'] ) : null; return null === $x ? null : (int) $x; }
function cbv_local_set() { $p = function_exists( 'cbv_is_local' ) ? cbv_place() : array(); return ! empty( $p['regions'] ) || ( ! empty( $p['set'] ) && $p['km'] > 0 ); }
/** Numbers of a list of visits: one definition for the cards, comparisons, emails and the API. */
function cbv_numbers( array $vs ) {
	$cfg = cbv_intel_cfg(); $ls = 0; $u = $nu = $re = $conv = $act = array(); $mi = $ma = 0; $o = array( 'sessions' => count( $vs ), 'views' => 0, 'single' => 0, 'single_measured' => 0, 'single_engaged' => 0, 'measured' => 0, 'local' => 0, 'placed' => 0, 'mobile' => 0, 'desktop' => 0, 'tablet' => 0 ); $en = array(); $oc = array_fill_keys( array_keys( cbv_outcome_names() ), 0 );
	foreach ( $vs as $v ) {
		$k = cbv_vkey( $v ); $u[ $k ] = 1; if ( $v['nw'] ) $nu[ $k ] = 1; else $re[ $k ] = 1; /* new and came back in the range: both */ $o['views'] += $v['n']; $oc[ $v['oc']['k'] ]++;
		if ( $v['m'] ) { $o['measured']++; $en[] = $v['m']['en']; if ( 'info' === $v['oc']['k'] ) $mi++; if ( 'abandon' === $v['oc']['k'] ) $ma++; if ( $v['n'] < 2 ) $o['single_measured']++; }
		if ( $v['n'] < 2 ) { $o['single']++; if ( $v['m'] && $v['m']['en'] >= $cfg['human_ms'] ) $o['single_engaged']++; }
		if ( $v['cc'] ) { $o['placed']++; $x = cbv_visit_local( $v ); if ( null !== $x ) { $ls++; $o['local'] += $x; } }
		$o[ strtolower( cbv_dev_group( $v ) ) ]++;
	}
	$o['away'] = $ls ? $ls - $o['local'] : null; if ( ! $ls ) $o['local'] = null; // null = not set (or no place known), never zero
	return $o + array( 'local_set' => cbv_local_set() ? 1 : 0, 'pages_per_session' => $vs ? round( $o['views'] / count( $vs ), 2 ) : null, 'returning_rate' => cbv_pct( count( $re ), count( $u ) ), 'visitors' => count( $u ), 'new' => count( $nu ), 'returning' => count( $re ), 'avg_active' => $en ? (int) round( array_sum( $en ) / count( $en ) ) : null, 'median_active' => cbv_mid( $en ),
		'outcomes' => $oc, 'conversions' => $oc['conv'], 'conv_rate' => cbv_pct( $oc['conv'], count( $vs ) ), 'action_rate' => cbv_pct( $oc['action'], count( $vs ) ), 'info_rate' => cbv_pct( $mi, $o['measured'] ), 'none_rate' => cbv_pct( $oc['none'], count( $vs ) ), 'abandon_rate' => cbv_pct( $ma, $o['measured'] ) ); // these two are known only for measured visits, so they are shares of those
}

/* ---------- comparison ---------- */
/** The range to compare with: mode prev | week | month | year | custom | h:<id> (the same days of the Jewish year before). [from, to, name] or null. */
function cbv_cmp_range( $f, $t, $mode, $cf = '', $ct = '' ) {
	$z = cbv_tz(); $n = count( cbv_days_between( $f, $t ) ); $m = function ( $d, $x ) use ( $z ) { return ( new DateTime( $d, $z ) )->modify( $x )->format( 'Y-m-d' ); };
	if ( 'custom' === $mode ) return cbv_ymd( $cf, '' ) && cbv_ymd( $ct, '' ) ? array( min( $cf, $ct ), max( $cf, $ct ), 'the dates you chose' ) : null;
	if ( 'week' === $mode ) return array( $m( $f, '-7 days' ), $m( $t, '-7 days' ), 'a week earlier' );
	$back = function ( $d, $x ) { list( $y, $o, $a ) = array_map( 'intval', explode( '-', $d ) ); $o -= $x; while ( $o < 1 ) { $o += 12; $y--; } return sprintf( '%04d-%02d-%02d', $y, $o, min( $a, (int) gmdate( 't', gmmktime( 12, 0, 0, $o, 1, $y ) ) ) ); }; // the same dates of the calendar, as in the app: March 31 → February 28
	if ( 'month' === $mode ) return array( $back( $f, 1 ), $back( $t, 1 ), 'the same days last month' );
	if ( 'year' === $mode ) return array( $back( $f, 12 ), $back( $t, 12 ), 'the same days last year' );
	if ( 0 === strpos( $mode, 'h:' ) && function_exists( 'cbv_hebrew_ranges' ) ) { foreach ( cbv_hebrew_ranges() as $r ) if ( $r[0] === substr( $mode, 2 ) ) return array( $r[4], $r[5], $r[1] . ' last year' ); return null; }
	return array( $m( $f, "-$n days" ), $m( $f, '-1 day' ), 'the ' . $n . ' day' . ( 1 === $n ? '' : 's' ) . ' before' );
}
function cbv_rep_compare( $q ) {
	$mode = (string) ( $q['mode'] ?: 'prev' );
	if ( 0 === strpos( $mode, 'h:' ) && function_exists( 'cbv_hebrew_ranges' ) ) foreach ( cbv_hebrew_ranges() as $r ) if ( $r[0] === substr( $mode, 2 ) ) { $q['from'] = $r[2]; $q['to'] = min( $r[3], cbv_today() ); }
	list( $a, $h ) = cbv_rep_in( $q ); $r = cbv_cmp_range( $h['period']['from'], $h['period']['to'], $mode, $q['cfrom'], $q['cto'] );
	$h['now'] = cbv_numbers( $a ); $pa = cbv_cmp_parts( $a ); unset( $a );
	if ( ! $r || $r[1] < cbv_first_day() ) { $h['before'] = null; $h['compared'] = $r ? array( 'from' => $r[0], 'to' => $r[1], 'name' => $r[2] ) : null; $h['note'] = 'There are no records from that time (they begin on ' . cbv_first_day() . ').'; $h['parts'] = array(); foreach ( $pa as $g => $x ) { arsort( $x ); $h['parts'][ $g ] = array(); foreach ( array_slice( $x, 0, 60, true ) as $k => $n ) $h['parts'][ $g ][] = array( 'k' => (string) $k, 'now' => $n, 'before' => null, 'diff' => null ); } $h['change'] = $h['up'] = $h['down'] = array(); return $h; }
	// today is not over: the earlier range stops at the same time of day, so a half day is not compared with a whole one
	$part = $h['period']['to'] === cbv_today() && 'custom' !== $mode && 0 !== strpos( $mode, 'h:' );
	list( $b ) = cbv_rep_in( $q, $r[0], $r[1] );
	if ( $part ) { $d = new DateTime( 'now', cbv_tz() ); $stop = ( new DateTime( $r[1] . ' ' . $d->format( 'H:i:s' ), cbv_tz() ) )->getTimestamp() * 1000; $b = array_filter( $b, function ( $v ) use ( $stop ) { return $v['t0'] < $stop; } ); }
	$h['before'] = cbv_numbers( $b ); $pb = cbv_cmp_parts( $b );
	$h['compared'] = array( 'from' => $r[0], 'to' => $r[1], 'name' => $r[2], 'same_time' => $part ? 1 : 0, 'short' => $r[0] < cbv_first_day() ? 1 : 0 );
	if ( $r[0] < cbv_first_day() ) $h['note'] = 'The earlier range is not complete: records begin on ' . cbv_first_day() . '.';
	$h['change'] = array(); if ( $r[0] >= cbv_first_day() ) foreach ( $h['now'] as $k => $x ) if ( is_numeric( $x ) && is_numeric( $h['before'][ $k ] ) ) $h['change'][ $k ] = $h['before'][ $k ] ? round( ( $x - $h['before'][ $k ] ) / $h['before'][ $k ] * 100, 1 ) : null;
	$h['parts'] = array(); foreach ( $pa as $g => $x ) { $keys = array_unique( array_merge( array_keys( $x ), array_keys( $pb[ $g ] ) ) ); $L = array(); foreach ( $keys as $k ) $L[] = array( 'k' => (string) $k, 'now' => $x[ $k ] ?? 0, 'before' => $pb[ $g ][ $k ] ?? 0, 'diff' => ( $x[ $k ] ?? 0 ) - ( $pb[ $g ][ $k ] ?? 0 ) ); usort( $L, function ( $m, $n ) { return $n['now'] <=> $m['now']; } ); $h['parts'][ $g ] = array_slice( $L, 0, 60 ); if ( 'pages' === $g ) { usort( $L, function ( $m, $n ) { return $n['diff'] <=> $m['diff']; } ); $h['up'] = array_values( array_filter( array_slice( $L, 0, 8 ), function ( $m ) { return $m['diff'] > 0; } ) ); $h['down'] = array_values( array_filter( array_reverse( array_slice( $L, -8 ) ), function ( $m ) { return $m['diff'] < 0; } ) ); } }
	return $h;
}
function cbv_cmp_parts( $vs ) {
	$o = array( 'pages' => array(), 'sources' => array(), 'conv_pages' => array() );
	foreach ( $vs as $v ) { $s = cbv_visit_source( $v )['k']; $o['sources'][ $s ] = ( $o['sources'][ $s ] ?? 0 ) + 1; $seen = array(); foreach ( $v['p'] as $p ) $seen[ $v['s'] . '|' . $p[1] ] = 1; foreach ( $seen as $k => $x ) { $o['pages'][ $k ] = ( $o['pages'][ $k ] ?? 0 ) + 1; if ( 'conv' === $v['oc']['k'] ) $o['conv_pages'][ $k ] = ( $o['conv_pages'][ $k ] ?? 0 ) + 1; } }
	return $o;
}

/* ---------- groups side by side: AI, Google and other search; local and out of area ---------- */
function cbv_search_group( $v ) { $s = cbv_visit_source( $v ); return 'ai' === $s['k'] ? 'ai' : ( 'search' !== $s['k'] ? '' : ( 0 === strpos( $s['n'], 'Google' ) ? 'google' : 'other' ) ); }
/** $names: key => name; $of( $visit ) gives the key. Every group: the usual numbers now and in the earlier range, landing pages, single sources, sessions by day. */
function cbv_groups( $q, array $names, callable $of, $filter ) {
	list( $vs, $h ) = cbv_rep_in( $q ); $r = cbv_cmp_range( $h['period']['from'], $h['period']['to'], (string) ( $q['mode'] ?: 'prev' ), $q['cfrom'], $q['cto'] ); $G = $B = array_fill_keys( array_keys( $names ), array() );
	foreach ( $vs as $v ) { $k = $of( $v ); if ( isset( $G[ $k ] ) ) $G[ $k ][] = $v; } unset( $vs ); $old = $r && $r[1] >= cbv_first_day();
	if ( $old ) { list( $b ) = cbv_rep_in( $q, $r[0], $r[1] ); foreach ( $b as $v ) { $k = $of( $v ); if ( isset( $B[ $k ] ) ) $B[ $k ][] = $v; } unset( $b ); if ( $r[0] < cbv_first_day() ) $h['note'] = 'The earlier range is not complete: records begin on ' . cbv_first_day() . '.'; } else $h['note'] = 'There are no earlier records to compare with.';
	$h['compared'] = $r ? array( 'from' => $r[0], 'to' => $r[1], 'name' => $r[2], 'short' => $r[0] < cbv_first_day() ? 1 : 0 ) : null; $zero = array_fill_keys( cbv_days_between( $h['period']['from'], $h['period']['to'] ), 0 );
	foreach ( $names as $k => $n ) {
		$land = $lc = $src = $pu = $lb = array(); $days = $zero; foreach ( $B[ $k ] as $v ) if ( $v['p'] ) { $x = $v['s'] . '|' . $v['p'][0][1]; $lb[ $x ] = ( $lb[ $x ] ?? 0 ) + 1; }
		foreach ( $G[ $k ] as $v ) { if ( $v['p'] ) { $x = $v['s'] . '|' . $v['p'][0][1]; $land[ $x ] = ( $land[ $x ] ?? 0 ) + 1; if ( 'conv' === $v['oc']['k'] ) $lc[ $x ] = ( $lc[ $x ] ?? 0 ) + 1; } $x = cbv_visit_source( $v )['n']; $src[ $x ] = ( $src[ $x ] ?? 0 ) + 1; $x = $v['pu'][0]['n'] ?? ''; if ( $x ) $pu[ $x ] = ( $pu[ $x ] ?? 0 ) + 1; $x = cbv_day_of( $v['t0'] ); if ( isset( $days[ $x ] ) ) $days[ $x ]++; }
		$L = array(); foreach ( cbv_top( $land, 15, 'path' ) as $x ) $L[] = $x + array( 'before' => $old ? ( $lb[ $x['path'] ] ?? 0 ) : null, 'conv' => $lc[ $x['path'] ] ?? 0 );
		$h['rows'][] = array( 'k' => $k, 'n' => $n, 'now' => cbv_numbers( $G[ $k ] ), 'before' => $old ? cbv_numbers( $B[ $k ] ) : null, 'landing' => $L, 'sources' => cbv_top( $src, 12 ), 'purposes' => cbv_top( $pu, 6 ), 'days' => (object) $days, 'f' => array( 'k' => $filter, 'op' => 'is', 'v' => $k ) );
	}
	return $h;
}
function cbv_rep_search_ai( $q ) { $h = cbv_groups( $q, array( 'ai' => 'AI services', 'google' => 'Google', 'other' => 'Other search engines' ), 'cbv_search_group', 'grp' ); $h['about'] = 'Only visits whose source is known. Many AI apps do not say where a visitor comes from; those visits are under Direct / Unknown. Paid ads are not in here.'; return $h; }
function cbv_rep_area( $q ) {
	if ( ! cbv_local_set() ) { list( $vs, $h ) = cbv_rep_in( $q ); $h['set'] = 0; $h['note'] = 'The local area is not set. Choose it in Settings.'; return $h; }
	$h = cbv_groups( $q, array( 'local' => 'Local', 'away' => 'Out of area', 'none' => 'Place not known' ), function ( $v ) { $x = cbv_visit_local( $v ); return null === $x ? 'none' : ( $x ? 'local' : 'away' ); }, 'area' ); $h['set'] = 1; $h['about'] = 'The place comes from the internet address and can be wrong, mostly on phones.'; return $h;
}

/* ---------- website issues ---------- */
function cbv_rep_issues( $q ) {
	global $wpdb; list( $vs, $h, $sites ) = cbv_rep_in( $q ); $cfg = cbv_intel_cfg();
	$by = array(); foreach ( $vs as $v ) $by[ $v['id'] ] = $v;
	$a = cbv_day_ms( $h['period']['from'] )[0]; $b = cbv_day_ms( $h['period']['to'] )[1] + DAY_IN_SECONDS * 1000; $in = implode( ',', array_fill( 0, count( $sites ), '%s' ) ); $t = cbv_own_t();
	$G = array(); $sess = array(); $names = array( 'rage' => 'Rapid repeated clicks', 'dead' => 'Click without a response', 'error' => 'Script error', 'broken' => 'File that did not load', 'reload' => 'Page loaded again', 'nf' => 'Page not found', 'formerr' => 'Form error', 'slow' => 'Slow page', 'loop' => 'Back and forth between two pages' );
	$rn = max( 2, (int) $cfg['repeat'] ); $many = array( 'reload' => 'Page loaded again and again', 'formerr' => 'Form error, repeated' ); // once can be anything: the repeated ones stand apart
	$add = function ( $kind, $v, $path, $info, $ms, $pv, $rep = null ) use ( &$G, &$sess, $names, $many ) {
		$k = $kind . (int) $rep . '|' . $v['s'] . '|' . $path . '|' . ( in_array( $kind, array( 'reload', 'nf', 'slow' ), true ) ? '' : $info );
		if ( ! isset( $G[ $k ] ) ) $G[ $k ] = array( 'kind' => $kind, 'name' => $rep ? $many[ $kind ] : $names[ $kind ], 'rep' => $rep, 'sure' => in_array( $kind, array( 'error', 'broken', 'nf' ), true ) ? 'technical' : ( 'slow' === $kind ? 'measured' : 'suspected' ), 's' => $v['s'], 'path' => $path, 'info' => $info, 'count' => 0, 'last' => 0, '_v' => array(), 'browsers' => array(), 'devices' => array(), 'at' => array() );
		$g = &$G[ $k ]; $g['count']++; $g['_v'][ $v['id'] ] = 1; $g['last'] = max( $g['last'], $ms ); $x = cbv_browser_name( $v ); $g['browsers'][ $x ] = ( $g['browsers'][ $x ] ?? 0 ) + 1; $x = cbv_dev_group( $v ); $g['devices'][ $x ] = ( $g['devices'][ $x ] ?? 0 ) + 1;
		if ( count( $g['at'] ) < 10 ) $g['at'][] = array( 'visit' => $v['id'], 's' => $v['s'], 't' => $ms, 'pv' => $pv, 'rec' => $v['rp'] > 0 ? 1 : 0 );
		$sess[ $v['id'] ] = 1;
	};
	$L = (array) $wpdb->get_results( $wpdb->prepare( "SELECT visit, t, kind, path, info, pv FROM {$t['sig']} WHERE site IN ($in) AND t >= %d AND t < %d AND kind NOT IN ('copy','tabdup') ORDER BY t DESC LIMIT 20000", array_merge( $sites, array( $a, $b ) ) ), ARRAY_A ); $c = array(); $gk = function ( $r ) { return $r['kind'] . '|' . $r['visit'] . '|' . $r['path'] . '|' . ( 'formerr' === $r['kind'] ? $r['info'] : '' ); };
	foreach ( $L as $r ) if ( isset( $many[ $r['kind'] ] ) ) $c[ $gk( $r ) ] = ( $c[ $gk( $r ) ] ?? 0 ) + 1; // the same page, or form on it, in one visit
	foreach ( $L as $r ) if ( isset( $by[ $r['visit'] ] ) ) $add( $r['kind'], $by[ $r['visit'] ], $r['path'], $r['info'], (int) $r['t'], $r['pv'], isset( $many[ $r['kind'] ] ) ? (int) ( $c[ $gk( $r ) ] >= $rn ) : null );
	foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT visit, t0, path, lcp, pv FROM {$t['pg']} WHERE site IN ($in) AND t0 >= %d AND t0 < %d AND lcp > %d ORDER BY t0 DESC LIMIT 5000", array_merge( $sites, array( $a, $b, $cfg['slow_ms'] ) ) ), ARRAY_A ) as $r ) if ( isset( $by[ $r['visit'] ] ) ) $add( 'slow', $by[ $r['visit'] ], $r['path'], 'Main part shown after ' . round( $r['lcp'] / 1000, 1 ) . 's', (int) $r['t0'], $r['pv'] );
	foreach ( $vs as $v ) { $P = array_values( $v['p'] ); for ( $i = 3; $i < count( $P ); $i++ ) if ( $P[ $i ][1] === $P[ $i - 2 ][1] && $P[ $i - 1 ][1] === $P[ $i - 3 ][1] && $P[ $i ][1] !== $P[ $i - 1 ][1] ) { $add( 'loop', $v, $P[ $i ][1], 'with ' . $P[ $i - 1 ][1], $P[ $i ][0], '' ); break; } }
	foreach ( $G as $g ) { $g['sessions'] = count( $g['_v'] ); $g['share'] = cbv_pct( $g['sessions'], count( $vs ) ); unset( $g['_v'] ); arsort( $g['browsers'] ); arsort( $g['devices'] ); $h['rows'][] = $g; }
	usort( $h['rows'], function ( $x, $y ) { return $y['sessions'] <=> $x['sessions'] ?: $y['count'] <=> $x['count']; } );
	$h['repeat'] = $rn; $h['affected'] = count( $sess ); $h['rows_total'] = count( $h['rows'] ); $h['rows'] = array_slice( $h['rows'], 0, 300 );
	return $h;
}

/* ---------- funnels ---------- step: {t: page|cat|event|form|conv|action, m, n} */
function cbv_step_at( $v, $st, $after ) {
	$t = $st['t'] ?? 'page'; $m = (string) ( $st['m'] ?? '' );
	if ( 'page' === $t || 'cat' === $t ) { foreach ( $v['p'] as $p ) if ( $p[0] >= $after && ( 'cat' === $t ? in_array( $m, cbv_page_cats( $v['s'], $p[1] ), true ) : cbv_path_is( $v['s'], strtolower( $p[1] ), $m ) ) ) return $p[0]; return null; }
	$cfg = cbv_intel_cfg();
	foreach ( $v['e'] as $e ) {
		if ( $e[0] < $after ) continue; $x = (string) ( $e[3] ?? '' );
		if ( 'event' === $t ? $e[1] === $m : ( 'form' === $t ? 'form-start' === $e[1] && cbv_any( $x, $m ) : ( 'conv' === $t ? ( 'donation' === $m ? 'donation' === $e[1] : ( 'form' === $e[1] && cbv_form_sure( $e ) && cbv_any( $x, $m ) ) || ( '' === $m && 'donation' === $e[1] ) ) : false ) ) ) return $e[0];
		if ( 'action' === $t ) foreach ( $cfg['actions'] as $a ) if ( $a['k'] === $m && ( ( 'click' === $a['t'] && 'outbound' === $e[1] ) || ( 'file' === $a['t'] && 'download' === $e[1] ) ) && ( 'file' === $a['t'] ? cbv_file_is( $x, $a['m'] ) : cbv_any( $x, $a['m'] ) ) ) return $e[0];
	}
	return null;
}
function cbv_rep_funnel( $q ) {
	$steps = json_decode( (string) $q['steps'], true );
	if ( ! is_array( $steps ) && $q['id'] ) foreach ( (array) get_option( 'cbv_funnels', array() ) as $f ) if ( $f['id'] === $q['id'] ) { $steps = $f['steps']; if ( ! $q['days'] ) $q['days'] = $f['days'] ?? 0; }
	$steps = is_array( $steps ) ? array_slice( array_values( array_filter( $steps, 'is_array' ) ), 0, 10 ) : array();
	if ( count( $steps ) < 2 ) return new WP_Error( 'steps', 'A funnel needs at least two steps.', array( 'status' => 400 ) );
	list( $vs, $h ) = cbv_rep_in( $q ); $days = max( 0, min( 90, (int) $q['days'] ) ); $id = array_flip( array_column( $vs, 'id' ) );
	$U = array(); // days = 0: within one session (joined across your sites only when the link itself said so); otherwise the same browser within that many days
	foreach ( $vs as $i => $v ) { $k = $v['id']; if ( $days ) $k = cbv_vkey( $v ); else { $w = $v; $n = 0; while ( ! empty( $w['from'] ) && 'link' === $w['fc'] && isset( $id[ $w['from'] ] ) && $n++ < 10 ) $w = $vs[ $id[ $w['from'] ] ]; $k = $w['id']; } $U[ $k ][] = $i; }
	$R = array(); foreach ( $steps as $i => $s ) $R[ $i ] = array( 'n' => (string) ( $s['n'] ?? $s['m'] ), 't' => $s['t'], 'm' => $s['m'], 'count' => 0, '_w' => array(), 'devices' => array(), 'sources' => array(), 'left' => array(), 'visits' => array() );
	foreach ( $U as $L ) {
		usort( $L, function ( $a, $b ) use ( $vs ) { return $vs[ $a ]['t0'] <=> $vs[ $b ]['t0']; } ); $after = 0; $first = null; $f = $vs[ $L[0] ]; $dev = cbv_dev_group( $f ); $src = cbv_visit_source( $f )['k'];
		foreach ( $steps as $i => $s ) {
			$at = null; $in = null; foreach ( $L as $j ) { $x = cbv_step_at( $vs[ $j ], $s, $after ); if ( null !== $x && ( null === $at || $x < $at ) ) { $at = $x; $in = $vs[ $j ]; } }
			if ( null === $at || ( $days && null !== $first && $at - $first > $days * 864e5 ) ) { if ( $i ) { if ( count( $R[ $i - 1 ]['left'] ) < 20 ) $R[ $i - 1 ]['left'][] = array( 'visit' => $last['id'], 's' => $last['s'], 't' => $after, 'rec' => $last['rp'] > 0 ? 1 : 0 ); } break; }
			$R[ $i ]['count']++; if ( $i ) $R[ $i ]['_w'][] = $at - $after; if ( null === $first ) $first = $at;
			$R[ $i ]['devices'][ $dev ] = ( $R[ $i ]['devices'][ $dev ] ?? 0 ) + 1; $R[ $i ]['sources'][ $src ] = ( $R[ $i ]['sources'][ $src ] ?? 0 ) + 1;
			if ( count( $R[ $i ]['visits'] ) < 20 ) $R[ $i ]['visits'][] = array( 'visit' => $in['id'], 's' => $in['s'], 't' => $at, 'rec' => $in['rp'] > 0 ? 1 : 0 );
			$after = $at; $last = $in;
		}
	}
	foreach ( $R as $i => $r ) { $p = $i ? $R[ $i - 1 ]['count'] : $r['count']; $r['rate'] = cbv_pct( $r['count'], $R[0]['count'] ); $r['step_rate'] = cbv_pct( $r['count'], $p ); $r['drop'] = $p - $r['count']; $r['time'] = cbv_mid( $r['_w'] ); $r['time_avg'] = $r['_w'] ? (int) round( array_sum( $r['_w'] ) / count( $r['_w'] ) ) : null; unset( $r['_w'] ); $h['rows'][] = $r; }
	$h['total'] = count( $U ); $h['unit'] = $days ? 'visitors (browsers)' : 'sessions'; $h['rate'] = end( $h['rows'] )['rate']; $h['days'] = $days;
	return $h;
}

/* ---------- attention ---------- parts of a page that were on screen; not where anybody looked */
function cbv_rep_attention( $q ) {
	global $wpdb; list( $vs, $h, $sites ) = cbv_rep_in( $q ); $by = array(); foreach ( $vs as $v ) $by[ $v['id'] ] = 'conv' === $v['oc']['k'] ? 1 : 0;
	$a = cbv_day_ms( $h['period']['from'] )[0]; $b = cbv_day_ms( $h['period']['to'] )[1] + DAY_IN_SECONDS * 1000; $T = cbv_own_t()['pg']; $path = substr( (string) $q['path'], 0, 500 ); $scr = in_array( $q['screen'], array( 'm', 't', 'd' ), true ) ? $q['screen'] : ''; $ver = preg_replace( '/[^a-z0-9]/', '', (string) $q['ver'] );
	$in = implode( ',', array_fill( 0, count( $sites ), '%s' ) ); $args = array_merge( $sites, array( $a, $b ) ); $w = ''; if ( '' !== $path ) { $w = ' AND path = %s'; $args[] = $path; }
	$rows = (array) $wpdb->get_results( $wpdb->prepare( "SELECT site, visit, path, ver, en, dp, ph, vw, t0, els, att FROM $T WHERE site IN ($in) AND t0 >= %d AND t0 < %d$w AND att IS NOT NULL AND att <> '' ORDER BY t0 DESC LIMIT " . ( '' === $path ? 4000 : 8000 ), $args ), ARRAY_A );
	$V = array(); $E = array(); $read = array( 'brief' => 0, 'partial' => 0, 'extended' => 0, 'end' => 0 ); $views = 0; $S = array(); $scrs = array(); $H = array(); $W = array();
	foreach ( $rows as $r ) if ( isset( $by[ $r['visit'] ] ) ) { $c = substr( $r['ver'], 0, 1 ); $scrs[ $c ] = ( $scrs[ $c ] ?? 0 ) + 1; if ( $scr && $c !== $scr ) continue; if ( ! isset( $V[ $r['ver'] ] ) ) $V[ $r['ver'] ] = 0; $V[ $r['ver'] ]++; }
	arsort( $V ); if ( '' !== $path && ! $ver && $V ) $ver = (string) array_key_first( $V ); // a map is drawn for one layout only: the one most visitors had
	foreach ( $rows as $r ) {
		if ( ! isset( $by[ $r['visit'] ] ) || ( $scr && $r['ver'][0] !== $scr ) || ( '' !== $path && 'all' !== $ver && $r['ver'] !== $ver ) ) continue;
		$views++; $S[ $r['site'] . '|' . $r['path'] ][ $r['visit'] ] = 1; $H[] = (int) $r['ph']; $W[] = (int) $r['vw']; $tx = 0; $fc = (array) json_decode( (string) $r['els'], true );
		foreach ( (array) json_decode( (string) $r['att'], true ) as $id => $x ) {
			if ( ! is_array( $x ) || count( $x ) < 10 ) continue; if ( 'text' === $x[0] && $x[3] >= 1000 ) $tx += $x[3];
			$k = $r['site'] . '|' . $r['path'] . '|' . $id; if ( ! isset( $E[ $k ] ) ) $E[ $k ] = array( 's' => $r['site'], 'path' => $r['path'], 'id' => (string) $id, 'kind' => $x[0], 'label' => $x[1], 'exposures' => 0, 'en' => 0, 'vi' => 0, 'clicks' => 0, 'all' => 0, 'top' => array(), 'h' => array(), 'max' => 0, '_s' => array(), '_c' => array(), '_r' => array(), 'conv' => 0 );
			$e = &$E[ $k ]; $e['exposures'] += $x[2]; $e['en'] += $x[3]; $e['vi'] += $x[4]; $e['all'] += $x[6]; $cl = $x[2] ? max( 0, $x[6] - ( ! empty( $fc[ $id ][2] ) && $fc[ $id ][2] - $r['t0'] <= $x[9] + 50 ? 1 : 0 ) ) : 0; /* only clicks after it had been on screen: x[9] = when it first was, fc = its first click */ $e['clicks'] += $cl; $e['top'][] = $x[7]; $e['h'][] = $x[8]; $e['max'] = max( $e['max'], $x[5] );
			if ( $x[2] || $x[3] ) { if ( ! isset( $e['_s'][ $r['visit'] ] ) ) $e['conv'] += $by[ $r['visit'] ]; $e['_s'][ $r['visit'] ] = 1; } if ( $cl ) $e['_c'][ $r['visit'] ] = 1; if ( $x[2] > 1 ) $e['_r'][ $r['visit'] ] = 1; unset( $e );
		}
		$read[ $r['en'] < 10000 ? 'brief' : ( $r['en'] >= 45000 && $r['dp'] >= 60 ? 'extended' : 'partial' ) ]++; if ( $r['dp'] >= 95 ) $read['end']++;
	}
	foreach ( $E as $e ) {
		$n = count( $S[ $e['s'] . '|' . $e['path'] ] ); $x = count( $e['_s'] ); if ( ! $x && ! $e['all'] ) continue;
		$h['rows'][] = array( 's' => $e['s'], 'path' => $e['path'], 'id' => $e['id'], 'kind' => $e['kind'], 'label' => $e['label'], 'exposures' => $e['exposures'], 'sessions' => $x, 'seen_rate' => cbv_pct( $x, $n ), 'avg_active' => $x ? (int) round( $e['en'] / $x ) : 0, 'avg_visible' => $x ? (int) round( $e['vi'] / $x ) : 0,
			'clicks' => $e['clicks'], 'clicks_all' => $e['all'], 'click_sessions' => count( $e['_c'] ), 'click_rate' => cbv_pct( count( $e['_c'] ), max( $x, count( $e['_c'] ) ) ), 'again_rate' => cbv_pct( count( $e['_r'] ), $x ), 'conv' => $e['conv'], 'top' => cbv_mid( $e['top'] ), 'height' => cbv_mid( $e['h'] ) );
	}
	$pg = array(); foreach ( $S as $k => $x ) { list( $s, $p ) = explode( '|', $k, 2 ); $pg[] = array( 's' => $s, 'path' => $p, 'sessions' => count( $x ) ); } usort( $pg, function ( $x, $y ) { return $y['sessions'] <=> $x['sessions']; } );
	usort( $h['rows'], '' === $path ? function ( $x, $y ) { return $y['sessions'] <=> $x['sessions']; } : function ( $x, $y ) { return $x['top'] <=> $y['top']; } ); $h['rows_total'] = count( $h['rows'] ); $h['rows'] = array_slice( $h['rows'], 0, 400 );
	$vv = array(); foreach ( $V as $k => $n ) $vv[] = array( 'ver' => (string) $k, 'screen' => substr( $k, 0, 1 ), 'views' => $n );
	return $h + array( 'pages' => array_slice( $pg, 0, 300 ), 'views' => $views, 'screens' => $scrs, 'versions' => array_slice( $vv, 0, 20 ), 'ver' => $ver, 'page_h' => cbv_mid( $H ), 'page_w' => cbv_mid( $W ), 'reading' => $read, 'sampled' => count( $rows ) >= ( '' === $path ? 4000 : 8000 ) ? 1 : 0, 'about' => 'Estimated from what was on screen while the visitor was active. It does not show where anybody looked, or that a text was read.' );
}

/* ---------- content groups ---------- */
function cbv_rep_content( $q ) {
	list( $vs, $h ) = cbv_rep_in( $q ); $names = array_column( cbv_intel_cfg()['cats'], 'n', 'k' ) + array( '' => 'Other pages' ); $G = array();
	foreach ( $vs as $v ) {
		$in = array();
		foreach ( $v['p'] as $p ) { $c = cbv_page_cats( $v['s'], $p[1] ) ?: array( '' ); foreach ( $c as $k ) { if ( ! isset( $G[ $k ] ) ) $G[ $k ] = array( 'k' => $k, 'n' => $names[ $k ] ?? $k, 'views' => 0, 'sessions' => 0, '_u' => array(), 'conv' => 0, 'landed' => 0, 'pages' => array(), '_e' => array() ); $G[ $k ]['views']++; $x = $v['s'] . '|' . $p[1]; $G[ $k ]['pages'][ $x ] = ( $G[ $k ]['pages'][ $x ] ?? 0 ) + 1; $in[ $k ] = 1; } }
		foreach ( $in as $k => $x ) { $G[ $k ]['sessions']++; $G[ $k ]['_u'][ cbv_vkey( $v ) ] = 1; if ( 'conv' === $v['oc']['k'] ) $G[ $k ]['conv']++; if ( $v['m'] ) $G[ $k ]['_e'][] = $v['m']['en']; }
		if ( $v['p'] ) foreach ( cbv_page_cats( $v['s'], $v['p'][0][1] ) ?: array( '' ) as $k ) $G[ $k ]['landed']++;
	}
	foreach ( $G as $g ) { $g['visitors'] = count( $g['_u'] ); $g['avg_active'] = $g['_e'] ? (int) round( array_sum( $g['_e'] ) / count( $g['_e'] ) ) : null; $g['conv_rate'] = cbv_pct( $g['conv'], $g['sessions'] ); $g['pages_count'] = count( $g['pages'] ); $g['pages'] = cbv_top( $g['pages'], 10, 'path' ); $g['f'] = array( 'k' => 'cat', 'op' => 'is', 'v' => '' === (string) $g['k'] ? '-' : (string) $g['k'] ); unset( $g['_u'], $g['_e'] ); $h['rows'][] = $g; }
	usort( $h['rows'], function ( $a, $b ) { return $b['sessions'] <=> $a['sessions']; } ); $h['note'] = trim( $h['note'] . ' A page can be in more than one group. The active time is that of the whole visit.' );
	return $h;
}

/* ---------- speed ---------- */
function cbv_rep_speed( $q ) {
	global $wpdb; list( $vs, $h, $sites ) = cbv_rep_in( $q ); $by = array(); foreach ( $vs as $v ) $by[ $v['id'] ] = $v; $cfg = cbv_intel_cfg();
	$a = cbv_day_ms( $h['period']['from'] )[0]; $b = cbv_day_ms( $h['period']['to'] )[1] + DAY_IN_SECONDS * 1000; $in = implode( ',', array_fill( 0, count( $sites ), '%s' ) );
	$K = array( 'lcp', 'inp', 'cls', 'ttfb', 'ld' ); $G = array(); $D = array( 'device' => array(), 'browser' => array(), 'country' => array(), 'network' => array() ); $all = array(); $ab = array( 'slow' => array( 0, 0 ), 'fast' => array( 0, 0 ) ); $dim = (string) $q['path'];
	foreach ( (array) $wpdb->get_results( $wpdb->prepare( 'SELECT visit, site, path, t0, pv, lcp, inp, cls, ttfb, ld, net FROM ' . cbv_own_t()['pg'] . " WHERE site IN ($in) AND t0 >= %d AND t0 < %d AND (lcp >= 0 OR ttfb >= 0) ORDER BY t0 DESC LIMIT 60000", array_merge( $sites, array( $a, $b ) ) ), ARRAY_A ) as $r ) {
		$v = $by[ $r['visit'] ] ?? null; if ( ! $v || ( '' !== $dim && $dim !== $r['path'] ) ) continue;
		$put = function ( &$g ) use ( $r, $K ) { if ( ! $g ) $g = array_fill_keys( $K, array() ) + array( 'n' => 0 ); $g['n']++; foreach ( $K as $k ) if ( $r[ $k ] >= 0 ) $g[ $k ][] = (int) $r[ $k ]; };
		$k = $r['site'] . '|' . $r['path']; $put( $all ); $put( $G[ $k ] ); foreach ( array( 'device' => cbv_dev_group( $v ), 'browser' => cbv_browser_name( $v ), 'country' => $v['cc'], 'network' => $r['net'] ) as $x => $y ) if ( '' !== (string) $y ) $put( $D[ $x ][ $y ] );
		if ( $r['lcp'] >= 0 ) { $s = $r['lcp'] > $cfg['slow_ms'] ? 'slow' : 'fast'; $x = $v['n'] < 2 && in_array( $v['oc']['k'], array( 'none', 'abandon' ), true ) ? 1 : 0; $ab[ $s ][0]++; $ab[ $s ][1] += $x; $y = $G[ $k ]['lv'][ $s ] ?? array( 0, 0 ); $G[ $k ]['lv'][ $s ] = array( $y[0] + 1, $y[1] + $x ); if ( 'slow' === $s && count( $G[ $k ]['at'] ?? array() ) < 8 ) $G[ $k ]['at'][] = array( 'visit' => $v['id'], 's' => $v['s'], 't' => (int) $r['t0'], 'pv' => $r['pv'], 'rec' => $v['rp'] > 0 ? 1 : 0, 'lcp' => (int) $r['lcp'] ); }
	}
	$sum = function ( $g ) use ( $K ) { if ( ! $g ) return null; $o = array( 'n' => $g['n'] ); foreach ( $K as $k ) $o[ $k ] = $g[ $k ] ? cbv_mid( $g[ $k ], .75 ) : null; $o['grade'] = null === $o['lcp'] ? null : ( $o['lcp'] <= 2500 && ( $o['inp'] ?? 0 ) <= 200 && ( $o['cls'] ?? 0 ) <= 100 ? 'good' : ( $o['lcp'] > 4000 || ( $o['inp'] ?? 0 ) > 500 || ( $o['cls'] ?? 0 ) > 250 ? 'poor' : 'fair' ) ); return $o; };
	$lv = function ( $L ) { $L += array( 'slow' => array( 0, 0 ), 'fast' => array( 0, 0 ) ); return array( 'slow' => cbv_pct( $L['slow'][1], $L['slow'][0] ), 'fast' => cbv_pct( $L['fast'][1], $L['fast'][0] ), 'slow_n' => $L['slow'][0], 'fast_n' => $L['fast'][0] ); };
	foreach ( $G as $k => $g ) { list( $s, $p ) = explode( '|', $k, 2 ); $h['rows'][] = array( 's' => $s, 'path' => $p ) + $sum( $g ) + array( 'leave' => $lv( $g['lv'] ?? array() ), 'at' => $g['at'] ?? array(), 'need' => $g['lcp'] ? (int) round( max( 0, cbv_mid( $g['lcp'], .75 ) - 2500 ) * $g['n'] / 1000 ) : 0 ); }
	usort( $h['rows'], function ( $x, $y ) { return $y['need'] <=> $x['need'] ?: $y['n'] <=> $x['n']; } ); $h['rows_total'] = count( $h['rows'] ); $h['rows'] = array_slice( $h['rows'], 0, 200 );
	$h['all'] = $sum( $all ); $h['by'] = array(); foreach ( $D as $x => $L ) { $h['by'][ $x ] = array(); foreach ( $L as $y => $g ) $h['by'][ $x ][] = array( 'k' => (string) $y ) + $sum( $g ); usort( $h['by'][ $x ], function ( $m, $n ) { return $n['n'] <=> $m['n']; } ); }
	$h['leave'] = $lv( $ab );
	$h['about'] = 'Three of four page loads were at least this fast (75th percentile). cls is in thousandths. Safari and Firefox report only some of these. Leaving = one page, no action and no information point.';
	return $h;
}

/* ---------- purposes and exits ---------- */
function cbv_rep_purposes( $q ) {
	list( $vs, $h ) = cbv_rep_in( $q ); $G = array(); $days = array();
	foreach ( $vs as $v ) foreach ( array_slice( $v['pu'], 0, 2 ) as $i => $p ) {
		$k = $p['k']; if ( ! isset( $G[ $k ] ) ) $G[ $k ] = array( 'k' => $k, 'n' => $p['n'], 'sessions' => 0, 'second' => 0, 'conv' => 0, 'action' => 0, 'high' => 0, 'medium' => 0, 'low' => 0, 'landing' => array(), 'sources' => array(), 'days' => array(), '_e' => array() );
		if ( $i ) { $G[ $k ]['second']++; continue; }
		$g = &$G[ $k ]; $g['sessions']++; $g[ $p['c'] ]++; if ( 'conv' === $v['oc']['k'] ) $g['conv']++; if ( 'action' === $v['oc']['k'] ) $g['action']++; if ( $v['p'] ) { $x = $v['s'] . '|' . $v['p'][0][1]; $g['landing'][ $x ] = ( $g['landing'][ $x ] ?? 0 ) + 1; } $x = cbv_visit_source( $v )['k']; $g['sources'][ $x ] = ( $g['sources'][ $x ] ?? 0 ) + 1; $x = cbv_day_of( $v['t0'] ); $g['days'][ $x ] = ( $g['days'][ $x ] ?? 0 ) + 1; if ( $v['m'] ) $g['_e'][] = $v['m']['en']; unset( $g );
	}
	foreach ( $G as $g ) { $g['share'] = cbv_pct( $g['sessions'], count( $vs ) ); $g['conv_rate'] = cbv_pct( $g['conv'], $g['sessions'] ); $g['avg_active'] = $g['_e'] ? (int) round( array_sum( $g['_e'] ) / count( $g['_e'] ) ) : null; $g['landing'] = cbv_top( $g['landing'], 6, 'path' ); $g['sources'] = cbv_top( $g['sources'], 8, 'k' ); ksort( $g['days'] ); $g['days'] = (object) $g['days']; $g['f'] = array( 'k' => 'pu1', 'op' => 'is', 'v' => $g['k'] ); unset( $g['_e'] ); $h['rows'][] = $g; }
	usort( $h['rows'], function ( $a, $b ) { return $b['sessions'] <=> $a['sessions']; } ); $h['about'] = 'The apparent purpose of a session, from what was opened and clicked. It is not a statement about the visitor.';
	return $h;
}
function cbv_rep_exits( $q ) {
	list( $vs, $h ) = cbv_rep_in( $q ); $G = array(); $bd = array(); $names = cbv_outcome_names(); $o0 = array_fill_keys( array_keys( $names ), 0 ); $tot = $o0; $single = $o0; $ms = $o0; $mn = 0;
	foreach ( $vs as $v ) {
		$k = $v['oc']['k']; $tot[ $k ]++; if ( $v['m'] ) { $mn++; $ms[ $k ]++; } if ( $v['n'] < 2 ) $single[ $k ]++; foreach ( $v['oc']['b'] as $b ) $bd[ $b ] = ( $bd[ $b ] ?? 0 ) + 1; if ( ! $v['p'] ) continue; $l = end( $v['p'] );
		$x = $v['s'] . '|' . $l[1]; if ( ! isset( $G[ $x ] ) ) $G[ $x ] = array( 's' => $v['s'], 'path' => $l[1], 'title' => cbv_title_short( $l[3], $l[1] ), 'sessions' => 0, 'badges' => array(), '_e' => array() ) + $o0; $G[ $x ]['sessions']++; $G[ $x ][ $k ]++; foreach ( $v['oc']['b'] as $b ) $G[ $x ]['badges'][ $b ] = ( $G[ $x ]['badges'][ $b ] ?? 0 ) + 1; if ( $v['m'] ) $G[ $x ]['_e'][] = $v['m']['en'];
	}
	foreach ( $G as $g ) { $g['good'] = $g['conv'] + $g['action'] + $g['info']; $g['good_rate'] = cbv_pct( $g['good'], $g['sessions'] ); $g['avg_active'] = $g['_e'] ? (int) round( array_sum( $g['_e'] ) / count( $g['_e'] ) ) : null; $g['badges'] = cbv_top( $g['badges'], 5 ); $g['f'] = array( 'k' => 'last', 'op' => 'is', 'v' => $g['s'] . '|' . $g['path'] ); unset( $g['_e'] ); $h['rows'][] = $g; }
	usort( $h['rows'], function ( $a, $b ) { return $b['good'] <=> $a['good'] ?: $b['sessions'] <=> $a['sessions']; } ); $h['rows_total'] = count( $h['rows'] ); $h['rows'] = array_slice( $h['rows'], 0, 300 );
	$h['outcomes'] = array(); foreach ( $tot as $k => $n ) $h['outcomes'][] = array( 'k' => $k, 'n' => $names[ $k ], 'sessions' => $n, 'rate' => in_array( $k, array( 'info', 'abandon' ), true ) ? cbv_pct( $ms[ $k ], $mn ) : cbv_pct( $n, count( $vs ) ), 'single' => $single[ $k ], 'f' => array( 'k' => 'oc', 'op' => 'is', 'v' => $k ) );
	$h['measured'] = $mn; $h['badges'] = cbv_top( $bd, 30 ); $h['about'] = 'Potentially successful: the information was on screen while the visitor was active. It does not prove that the answer was found.';
	return $h;
}

/* ---------- journeys ---------- */
function cbv_rep_journeys( $q ) {
	list( $vs, $h ) = cbv_rep_in( $q ); $names = array_column( cbv_intel_cfg()['cats'], 'n', 'k' ); $by = 'page' === $q['by'] ? 'page' : 'group'; $all = $cv = $pair = $ab = $reg = $gift = $src = $dev = array();
	$inc = function ( &$a, $k ) { $a[ $k ] = ( $a[ $k ] ?? 0 ) + 1; };
	foreach ( $vs as $v ) {
		$seq = array(); foreach ( $v['p'] as $p ) { $c = cbv_page_cats( $v['s'], $p[1] ); $x = '/' === $p[1] ? 'Home' : ( 'page' === $by ? $p[1] : ( $c ? $names[ $c[0] ] : 'Other page' ) ); if ( end( $seq ) !== $x ) $seq[] = $x; }
		if ( ! $seq ) continue; $end = 'conv' === $v['oc']['k'] ? '✓ ' . ( $v['oc']['b'][0] ?? 'Confirmed' ) : ''; $k = implode( ' → ', array_slice( $seq, 0, 5 ) ) . ( count( $seq ) > 5 ? ' → …' : '' ); $inc( $all, $k ); if ( $end ) $inc( $cv, $k . ' → ' . $end );
		for ( $i = 1; $i < count( $seq ); $i++ ) $inc( $pair, $seq[ $i - 1 ] . ' → ' . $seq[ $i ] );
		if ( count( $seq ) > 1 ) { $inc( $src[ cbv_visit_source( $v )['k'] ], $k ); $inc( $dev[ cbv_dev_group( $v ) ], $k ); }
		if ( $v['oc']['ab'] ) $inc( $ab, $v['s'] . '|' . end( $v['p'] )[1] );
		foreach ( $v['e'] as $e ) if ( ( 'form' === $e[1] && cbv_form_sure( $e ) ) || 'donation' === $e[1] ) { $s = array(); foreach ( $v['p'] as $p ) if ( $p[0] < $e[0] ) $s[ $v['s'] . '|' . $p[1] ] = 1; foreach ( $s as $x => $z ) if ( 'form' === $e[1] ) $inc( $reg, $x ); else $inc( $gift, $x ); break; }
	}
	$h['rows'] = cbv_top( $all, 40 ); $h['converting'] = cbv_top( $cv, 25 ); $h['steps'] = cbv_top( $pair, 40 ); $h['abandon'] = cbv_top( $ab, 20, 'path' ); $h['before_form'] = cbv_top( $reg, 20, 'path' ); $h['before_gift'] = cbv_top( $gift, 20, 'path' );
	foreach ( array( 'by_source' => $src, 'by_device' => $dev ) as $k => $L ) { $h[ $k ] = array(); foreach ( $L as $x => $a ) $h[ $k ][] = array( 'k' => $x, 'rows' => cbv_top( $a, 6 ) ); }
	$h['by'] = $by; return $h;
}

/* ---------- searches on your own site ---------- */
function cbv_rep_search( $q ) {
	list( $vs, $h ) = cbv_rep_in( $q ); $cfg = cbv_intel_cfg(); $G = array(); $all = 0; $left = 0;
	foreach ( $vs as $v ) { $P = array_values( $v['p'] ); foreach ( $P as $i => $p ) {
		if ( ! $p[2] ) continue; parse_str( $p[2], $a ); $s = ''; foreach ( $cfg['search'] as $k ) if ( ! $s && ! empty( $a[ $k ] ) && is_string( $a[ $k ] ) ) $s = $a[ $k ];
		$s = mb_strtolower( trim( preg_replace( '/\s+/u', ' ', $s ) ) ); if ( '' === $s ) continue; $n = $P[ $i + 1 ] ?? null; if ( $n && $n[1] === $p[1] && $n[2] === $p[2] ) continue;
		if ( mb_strlen( $s ) > 80 || preg_match( '/@|\d{7,}|\d{3}[ -]\d{3,4}/', $s ) ) $s = '(kept private)'; else foreach ( $cfg['search_hide'] as $w ) if ( '' !== $w && false !== mb_strpos( $s, mb_strtolower( $w ) ) ) $s = '(kept private)';
		$x = $v['s'] . '|' . $s; if ( ! isset( $G[ $x ] ) ) $G[ $x ] = array( 's' => $v['s'], 'term' => $s, 'searches' => 0, '_v' => array(), 'left' => 0, 'next' => array(), 'last' => 0 ); $all++; $G[ $x ]['searches']++; $G[ $x ]['_v'][ $v['id'] ] = 1; $G[ $x ]['last'] = max( $G[ $x ]['last'], $p[0] ); if ( ! $n ) { $G[ $x ]['left']++; $left++; } else { $y = $n[1]; $G[ $x ]['next'][ $y ] = ( $G[ $x ]['next'][ $y ] ?? 0 ) + 1; }
	} }
	uasort( $G, function ( $a, $b ) { return $b['searches'] <=> $a['searches']; } ); $c = 0;
	foreach ( $G as $g ) { $g['sessions'] = count( $g['_v'] ); $g['next'] = cbv_top( $g['next'], 5, 'path' ); $g['left_rate'] = cbv_pct( $g['left'], $g['searches'] ); $g['found'] = null; if ( '(kept private)' !== $g['term'] && $c++ < 100 ) $g['found'] = apply_filters( 'cbv_search_found', cbv_search_found( $g['s'], $g['term'] ), $g['s'], $g['term'] ); unset( $g['_v'] ); $h['rows'][] = $g; }
	$h['rows_total'] = count( $h['rows'] ); $h['rows'] = array_slice( $h['rows'], 0, 400 ); $h['searches'] = $all; $h['left'] = $left; $h['about'] = 'Searches that opened a results page. "Found" is what the site finds for the words today; empty = not known.'; return $h;
}
/** How many results the site gives for these words now (this WordPress only). */
function cbv_search_found( $site, $term ) {
	$n = apply_filters( 'cbv_search_results', null, $term, $site ); if ( is_int( $n ) ) return $n; // a site with a search of its own can say how many results it gives
	return null;
}

/* ---------- conversions, each counted once ---------- */
function cbv_rep_conversions( $q ) {
	list( $vs, $h ) = cbv_rep_in( $q ); $cfg = cbv_intel_cfg(); $by = array(); foreach ( $vs as $v ) $by[ $v['id'] ] = $v; $E = array(); global $wpdb; $T = cbv_own_t()['hit'];
	foreach ( array_chunk( array_keys( $by ), 400 ) as $ch ) foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT id, visit, t, name, data, pv, path FROM $T WHERE type = 2 AND name IN ('form','form-start','form-attempt','donation','donation-start','donation-view','donation-attempt') AND visit IN (" . implode( ',', array_fill( 0, count( $ch ), '%s' ) ) . ')', $ch ), ARRAY_A ) as $r ) $E[] = $r;
	usort( $E, function ( $a, $b ) { return $a['t'] <=> $b['t']; } ); $seen = $txn = $S = $L = $money = array(); $dup = $undone = 0; $U = array(); $GR = cbv_gifts_in( array_keys( $by ) );
	foreach ( $E as $r ) {
		$d = json_decode( (string) $r['data'], true ); $d = is_array( $d ) ? $d : array(); $gift = 0 === strpos( $r['name'], 'donation' ); $f = (string) ( $d['form'] ?? '' ); $fs = $gift ? '' : cbv_form_stem( $f ); $tool = $gift ? null : cbv_form_tool( $f ); $k = $gift ? 'gift' : 'f:' . $fs; $v = $by[ $r['visit'] ];
		if ( ! isset( $S[ $k ] ) ) $S[ $k ] = array( 'k' => $k, 'n' => $gift ? 'Donation' : cbv_form_name( $f ), 'viewed' => array(), 'started' => array(), 'attempted' => array(), 'done' => 0, 'unsure' => 0, 'value' => array(), 'tool' => $tool ? 1 : 0, 'used' => 0, 'raw' => array(), 'type' => array() );
		$ty = $gift ? 'gift' : cbv_form_type( $f, (string) $r['path'], $v['s'] ); $S[ $k ]['type'][ $ty ] = ( $S[ $k ]['type'][ $ty ] ?? 0 ) + 1;
		if ( ! $gift ) $S[ $k ]['raw'][ $f ] = ( $S[ $k ]['raw'][ $f ] ?? 0 ) + 1; // the names as the pages gave them
		$st = array( 'form-start' => 'started', 'donation-start' => 'started', 'form-attempt' => 'attempted', 'donation-attempt' => 'attempted', 'donation-view' => 'viewed' )[ $r['name'] ] ?? '';
		if ( $tool && ( 'form-attempt' === $r['name'] || ( 'form' === $r['name'] && '' === (string) $r['pv'] ) ) ) $S[ $k ]['used']++;
		if ( $st ) { $S[ $k ][ $st ][ $r['visit'] ] = 1; continue; }
		if ( $tool ) { $S[ $k ]['attempted'][ $r['visit'] ] = 1; continue; } // a calculator: used, never a conversion
		if ( ! $gift && ! cbv_form_sure( array( (int) $r['t'], 'form', '', $f, $r['pv'] ) ) ) { $S[ $k ]['unsure']++; continue; }
		$tx = (string) ( $d['txn'] ?? '' ); $key = $r['visit'] . $k . $f . ( $gift ? ( $d['amount'] ?? '' ) : '' );
		$G = $gift ? $GR[ (int) $r['id'] ] ?? array( 'state' => 'unsure', 'dup' => 0, 'srv' => 0 ) : null; if ( $gift && $G['dup'] ) { $dup++; continue; } // cbv_gifts_resolve: the one rule for gifts
		if ( ! $gift && ( ( $tx && isset( $txn[ $tx ] ) ) || ( isset( $seen[ $key ] ) && $r['t'] - $seen[ $key ][0] < 600000 && ( ! $tx || ! $seen[ $key ][1] || $tx === $seen[ $key ][1] ) ) ) ) { $dup++; continue; }
		$seen[ $key ] = array( $r['t'], $tx ); if ( $tx ) $txn[ $tx ] = 1; $gs = $gift ? $G['state'] : 'ok';
		if ( 'undone' === $gs ) { $undone++; continue; } // given back or never paid: not in the total
		if ( 'unsure' === $gs ) { $S[ $k ]['unsure']++; $U[] = array( 't' => (int) $r['t'], 'n' => 'Gift reported, not verified', 'visit' => $r['visit'], 's' => $v['s'], 'path' => $r['path'], 'amount' => (float) ( $d['amount'] ?? 0 ), 'currency' => strtoupper( (string) ( $d['currency'] ?? 'USD' ) ), 'why' => ! $G['srv'] ? 'Nothing shows that our server reported it, and no completed gift of this form and amount is on record for that time.' : ( empty( $d['gift'] ) ? 'Our server reported it without “completed” or without a transaction number.' : 'Our server reported it, but its gift number does not belong to a completed gift of this amount.' ) ); continue; }
		$val = $gift ? (float) ( $d['amount'] ?? 0 ) : (float) ( $cfg['values'][ $k ] ?? ( $cfg['values'][ 'f:' . $f ] ?? 0 ) ); $cur = $gift ? strtoupper( (string) ( $d['currency'] ?? 'USD' ) ) : 'USD';
		$S[ $k ]['done']++; if ( $val ) { $S[ $k ]['value'][ $cur ] = ( $S[ $k ]['value'][ $cur ] ?? 0 ) + $val; if ( $gift ) $money[ $cur ] = ( $money[ $cur ] ?? 0 ) + $val; }
		$src = cbv_visit_source( $v ); $L[] = array( 't' => (int) $r['t'], 'k' => $k, 'type' => $ty, 'form' => $gift ? '' : $f, 'n' => $S[ $k ]['n'], 'visit' => $r['visit'], 's' => $v['s'], 'path' => $r['path'], 'amount' => $gift ? $val : null, 'currency' => $gift ? $cur : null, 'txn' => $tx, 'status' => (string) ( $d['status'] ?? '' ), 'by' => $gift ? 'server' : 'page', 'src' => $src['n'], 'how' => $src['how'], 'landing' => $v['p'][0][1] ?? '', 'device' => cbv_dev_group( $v ), 'rec' => $v['rp'] > 0 ? 1 : 0 );
	}
	foreach ( $S as $s ) { foreach ( array( 'viewed', 'started', 'attempted' ) as $f ) $s[ $f ] = count( $s[ $f ] ); $s['value'] = (object) $s['value']; arsort( $s['type'] ); $s['type'] = (string) array_key_first( $s['type'] ); $s['raw'] = array_map( 'strval', array_keys( $s['raw'] ) ); $h['rows'][] = $s; } usort( $h['rows'], function ( $a, $b ) { return $b['done'] <=> $a['done'] ?: $b['attempted'] <=> $a['attempted']; } );
	$g = array(); foreach ( cbv_settings()['goals'] as $x ) $g[ $x['id'] ] = array( 'k' => $x['id'], 'n' => $x['n'], 'sessions' => 0, 'value' => (float) ( $cfg['values'][ $x['id'] ] ?? 0 ), 'f' => array( 'k' => 'goal', 'op' => 'is', 'v' => $x['id'] ) ); foreach ( $vs as $v ) foreach ( cbv_goal_hits( $v, cbv_settings()['goals'] ) as $x ) if ( isset( $g[ $x ] ) ) $g[ $x ]['sessions']++;
	$h['list'] = array_slice( array_reverse( $L ), 0, 500 ); $h['done'] = count( $L ); $h['duplicates'] = $dup; $h['refunded'] = $undone; $h['unverified'] = array_reverse( $U ); $h['money'] = (object) $money; $h['goals'] = array_values( $g ); $h['rate'] = cbv_pct( count( array_unique( array_column( $L, 'visit' ) ) ), count( $vs ) );
	$h['about'] = 'Confirmed: a form after its thank-you message, or a gift that is on record as completed. Not known: Send was pressed but the result was not seen (every other form before version 4.0). Not verified: a gift was reported and no completed gift matches it. Page tools, such as calculators, only show an answer: their use is counted apart and is never a conversion.'; return $h;
}

/* ---------- things people save: segments, funnels, bookmarks; settings of the engine ---------- */
function cbv_save_list( $opt, $q, callable $clean ) {
	$L = array_values( (array) get_option( $opt, array() ) ); if ( 'GET' === $q->get_method() ) return array( 'rows' => $L ); $b = (array) $q->get_json_params(); $id = preg_replace( '/[^a-z0-9]/', '', (string) ( $b['id'] ?? '' ) );
	if ( 'delete' === ( $b['op'] ?? '' ) ) $L = array_values( array_filter( $L, function ( $x ) use ( $id ) { return $x['id'] !== $id; } ) );
	else { $x = $clean( $b ); if ( is_wp_error( $x ) ) return $x; $hit = false; foreach ( $L as &$y ) if ( $y['id'] === $id && $id ) { $y = array( 'id' => $id ) + $x; $hit = true; } unset( $y ); if ( ! $hit ) { $id = substr( md5( uniqid( '', true ) ), 0, 8 ); $L[] = array( 'id' => $id ) + $x; } $L = array_slice( $L, -200 ); }
	update_option( $opt, $L, false ); return array( 'ok' => 1, 'id' => $id, 'rows' => $L );
}
function cbv_name_of( $b ) { return mb_substr( trim( sanitize_text_field( (string) ( $b['name'] ?? '' ) ) ), 0, 80 ); }
function cbv_steps_clean( $L ) { $o = array(); foreach ( array_slice( (array) $L, 0, 10 ) as $s ) if ( is_array( $s ) && in_array( $s['t'] ?? '', array( 'page', 'cat', 'event', 'form', 'conv', 'action' ), true ) ) $o[] = array( 't' => $s['t'], 'm' => mb_substr( sanitize_text_field( (string) ( $s['m'] ?? '' ) ), 0, 160 ), 'n' => mb_substr( sanitize_text_field( (string) ( $s['n'] ?? '' ) ), 0, 80 ) ); return $o; }
/** The engine's settings: only known keys, only the right shape. null = back to the built-in value. */
/** A CSS selector that may be given to the tracker: short, only the usual characters, brackets and quotes closed. Whether it finds anything only a browser can tell. */
function cbv_selector_ok( $s ) {
	if ( ! is_string( $s ) ) return false; $s = trim( $s ); if ( '' === $s || strlen( $s ) > 200 || ! preg_match( '/^[\p{L}\p{N}\s_\-#.,>+~*:()\[\]="\'^$|\/]+$/u', $s ) || ! preg_match( '/[\p{L}*]/u', $s ) || preg_match( '/^[>+~,]|[>+~,]$|^\*$|^(html|body)$/i', $s ) ) return false;
	$x = preg_replace( '/"[^"]*"|\'[^\']*\'/', '', $s ); if ( preg_match( '/["\']/', $x ) ) return false; $st = array(); foreach ( str_split( $x ) as $c ) { if ( '(' === $c || '[' === $c ) $st[] = $c; elseif ( ')' === $c || ']' === $c ) { if ( ( ')' === $c ? '(' : '[' ) !== array_pop( $st ) ) return false; } } return ! $st;
}
/** For the tracker: the selectors of one website, at most 20: [[selector, name, key], …]. The page reports such a part as kind "info", id "s:<key>". */
function cbv_success_list( $site ) { $o = array(); foreach ( cbv_intel_cfg()['points'] as $p ) if ( 'sel' === $p['t'] && ( '' === ( $p['s'] ?? '' ) || $p['s'] === $site ) && cbv_selector_ok( $p['m'] ) ) $o[] = array( $p['m'], $p['n'], $p['k'] ); return array_slice( $o, 0, 20 ); }
/** Keeps them where the collector finds them without the rest of the plugin (option cbv_success); written only when something changed. */
function cbv_success_write() { $o = array(); foreach ( array_keys( cbv_sites_base() ) as $k ) if ( $l = cbv_success_list( $k ) ) $o[ $k ] = $l; if ( $o !== (array) get_option( 'cbv_success', array() ) ) update_option( 'cbv_success', $o, true ); return true; }
foreach ( array( 'cbv_daily', 'update_option_cbv_sites' ) as $x ) add_action( $x, function () { cbv_success_write(); } );
/** The forms on record (calculators left out), for choosing what each one is: k, name, type (used now), own = 1 when you chose it. */
function cbv_forms_known() {
	global $wpdb; $o = array(); $own = (array) cbv_intel_cfg()['form_types'];
	foreach ( (array) $wpdb->get_results( "SELECT JSON_UNQUOTE( IF( JSON_VALID( data ), JSON_EXTRACT( data, '$.form' ), NULL ) ) f, site, path, COUNT(*) n FROM " . cbv_own_t()['hit'] . " WHERE type = 2 AND name IN ('form','form-start','form-attempt') AND data LIKE '{%' GROUP BY f, site, path ORDER BY n DESC LIMIT 2000", ARRAY_A ) as $r ) {
		$f = (string) $r['f']; if ( '' === $f || cbv_form_tool( $f ) ) continue; $k = cbv_form_stem( $f );
		if ( ! isset( $o[ $k ] ) ) $o[ $k ] = array( 'k' => $k, 'n' => cbv_form_name( $f ), 'type' => cbv_form_type( $f, $r['path'], $r['site'] ), 'own' => isset( $own[ $k ] ) ? 1 : 0, 's' => $r['site'], 'path' => $r['path'] );
	}
	return array_slice( array_values( $o ), 0, 200 );
}
function cbv_intel_config_save( array $b ) {
	$rej = array();
	$o = (array) get_option( 'cbv_intel', array() ); $D = cbv_intel_defaults(); $tx = function ( $x, $n ) { return mb_substr( trim( sanitize_text_field( (string) $x ) ), 0, $n ); };
	$rows = function ( $L, callable $f ) { $r = array(); foreach ( array_slice( array_values( (array) $L ), 0, 60 ) as $x ) if ( is_array( $x ) ) { $k = substr( sanitize_key( $x['k'] ?? '' ), 0, 20 ); $n = mb_substr( trim( sanitize_text_field( (string) ( $x['n'] ?? '' ) ) ), 0, 80 ); if ( '' === $n ) continue; $r[] = array( 'k' => $k ?: 'c' . substr( md5( $n ), 0, 6 ), 'n' => $n ) + $f( $x ); } return $r; };
	foreach ( $b as $k => $x ) {
		if ( ! array_key_exists( $k, $D ) ) continue; if ( null === $x ) { unset( $o[ $k ] ); continue; }
		if ( is_int( $D[ $k ] ) ) $o[ $k ] = max( 0, min( 3600000, (int) $x ) );
		elseif ( in_array( $k, array( 'search', 'search_hide' ), true ) ) $o[ $k ] = array_slice( array_values( array_filter( array_map( function ( $y ) use ( $tx ) { return $tx( $y, 60 ); }, (array) $x ) ) ), 0, 60 );
		elseif ( in_array( $k, array( 'reg_words', 'reg_not' ), true ) ) $o[ $k ] = trim( $tx( is_array( $x ) ? implode( '|', array_filter( $x, 'is_scalar' ) ) : $x, 1000 ), '| ' );
		elseif ( 'reg_cats' === $k ) $o[ $k ] = array_slice( array_values( array_filter( array_map( function ( $y ) { return is_scalar( $y ) ? substr( sanitize_key( $y ), 0, 20 ) : ''; }, (array) $x ) ) ), 0, 60 );
		elseif ( 'form_types' === $k ) { $o[ $k ] = array(); foreach ( array_slice( (array) $x, 0, 300, true ) as $i => $y ) if ( in_array( $y, array( 'registration', 'form' ), true ) && '' !== $tx( $i, 150 ) ) $o[ $k ][ $tx( $i, 150 ) ] = $y; }
		elseif ( 'values' === $k ) { $o[ $k ] = array(); foreach ( array_slice( (array) $x, 0, 100, true ) as $i => $y ) $o[ $k ][ $tx( $i, 90 ) ] = round( max( 0, (float) $y ), 2 ); }
		elseif ( 'cats' === $k ) $o[ $k ] = $rows( $x, function ( $y ) use ( $tx ) { return array( 'm' => array_slice( array_values( array_filter( array_map( function ( $z ) use ( $tx ) { return $tx( $z, 120 ); }, (array) ( $y['m'] ?? array() ) ) ) ), 0, 60 ) ); } );
		elseif ( 'purposes' === $k ) $o[ $k ] = $rows( $x, function ( $y ) use ( $tx ) { $r = array(); foreach ( array_slice( (array) ( $y['r'] ?? array() ), 0, 30 ) as $z ) if ( is_array( $z ) && in_array( $z[0] ?? '', array( 'page', 'cat', 'land', 'click', 'event', 'form', 'conv', 'copy', 'el', 'search', 'read', 'pages' ), true ) && '' !== $tx( $z[1] ?? '', 120 ) ) $r[] = array( $z[0], $tx( $z[1], 120 ), max( 1, min( 10, (int) ( $z[2] ?? 1 ) ) ) ); return array( 'r' => $r ); } );
		elseif ( 'points' === $k ) {
			$x = array_values( array_filter( (array) $x, 'is_array' ) ); $bad = array(); foreach ( $x as $i => $y ) if ( 'sel' === ( $y['t'] ?? '' ) && ! cbv_selector_ok( $y['m'] ?? '' ) ) { $bad[] = is_scalar( $y['m'] ?? '' ) ? mb_substr( (string) ( $y['m'] ?? '' ), 0, 80 ) : ''; unset( $x[ $i ] ); } if ( $bad ) $rej['points'] = $bad;
			$o[ $k ] = $rows( $x, function ( $y ) use ( $tx ) { $t = in_array( $y['t'] ?? '', array( 'el', 'sel' ), true ) ? $y['t'] : 'url'; return 'sel' === $t ? array( 't' => 'sel', 'm' => trim( (string) $y['m'] ), 's' => isset( cbv_sites_base()[ $y['s'] ?? '' ] ) ? $y['s'] : '' ) : array( 't' => $t, 'm' => $tx( $y['m'] ?? '', 160 ) ?: '-' ); } );
			$u = array(); foreach ( $o[ $k ] as &$y ) { $b0 = $y['k']; $n = 2; while ( isset( $u[ $y['k'] ] ) ) $y['k'] = substr( $b0, 0, 17 ) . '-' . $n++; $u[ $y['k'] ] = 1; } unset( $y ); // the key is what the tracker sends back
		}
		elseif ( 'tools' === $k ) $o[ $k ] = array_values( array_filter( $rows( $x, function ( $y ) use ( $tx ) { return array( 'm' => trim( $tx( $y['m'] ?? '', 160 ), '| ' ) ); } ), function ( $y ) { return '' !== $y['m']; } ) );
		elseif ( 'actions' === $k ) $o[ $k ] = $rows( $x, function ( $y ) use ( $tx ) { return array( 't' => in_array( $y['t'] ?? '', array( 'click', 'file', 'copy', 'event', 'page', 'form', 'any' ), true ) ? $y['t'] : 'click', 'm' => $tx( $y['m'] ?? '', 160 ), 'on' => empty( $y['on'] ) ? 0 : 1, 'weak' => empty( $y['weak'] ) ? 0 : 1 ); } );
	}
	update_option( 'cbv_intel', $o, false ); cbv_success_write(); return $rej;
}
add_action( 'rest_api_init', function () {
	$r = function ( $route, $method, $cb ) { register_rest_route( 'cbv/v1', $route, array( 'methods' => $method, 'callback' => $cb, 'permission_callback' => 'cbv_can' ) ); };
	foreach ( array( 'issues' => 'issues', 'funnel' => 'funnel', 'attention' => 'attention', 'content' => 'content', 'speed' => 'speed', 'purposes' => 'purposes', 'exits' => 'exits', 'journeys' => 'journeys', 'search-terms' => 'search', 'conversions' => 'conversions', 'compare' => 'compare', 'search-ai' => 'search_ai', 'area' => 'area' ) as $route => $f ) $r( '/' . $route, 'GET', 'cbv_rep_' . $f );
	$r( '/funnels', 'GET,POST', function ( $q ) { return cbv_save_list( 'cbv_funnels', $q, function ( $b ) { $s = cbv_steps_clean( $b['steps'] ?? array() ); $n = cbv_name_of( $b ); return $n && count( $s ) >= 2 ? array( 'name' => $n, 'steps' => $s, 'days' => max( 0, min( 90, (int) ( $b['days'] ?? 0 ) ) ) ) : new WP_Error( 'bad', 'A funnel needs a name and at least two steps.', array( 'status' => 400 ) ); } ); } );
	$r( '/segments', 'GET,POST', function ( $q ) { return cbv_save_list( 'cbv_segments', $q, function ( $b ) { $n = cbv_name_of( $b ); if ( ! $n ) return new WP_Error( 'bad', 'Give it a name.', array( 'status' => 400 ) ); $p = array(); foreach ( array_slice( (array) ( $b['params'] ?? array() ), 0, 30, true ) as $k => $v ) $p[ substr( sanitize_key( $k ), 0, 20 ) ] = mb_substr( sanitize_text_field( is_scalar( $v ) ? (string) $v : (string) wp_json_encode( $v ) ), 0, 2000 ); return array( 'name' => $n, 'view' => substr( sanitize_key( $b['view'] ?? '' ), 0, 30 ), 'params' => $p, 'pinned' => empty( $b['pinned'] ) ? 0 : 1, 'shared' => empty( $b['shared'] ) ? 0 : 1, 'at' => time() ); } ); } );
	$r( '/bookmark', 'GET,POST', function ( $q ) {
		global $wpdb; $T = $wpdb->prefix . 'cbv_mark'; $b = 'POST' === $q->get_method() ? (array) $q->get_json_params() : array(); $v = cbv_uuid( $b['visit'] ?? $q['visit'] );
		if ( $b && 'delete' === ( $b['op'] ?? '' ) ) { $wpdb->delete( $T, array( 'id' => (int) ( $b['id'] ?? 0 ) ) ); return array( 'ok' => 1 ); }
		if ( $b ) { if ( ! $v ) return new WP_Error( 'bad', 'Unknown visit', array( 'status' => 400 ) ); $n = array( 't' => max( 0, (int) ( $b['t'] ?? 0 ) ), 'note' => mb_substr( sanitize_text_field( (string) ( $b['note'] ?? '' ) ), 0, 500 ) ); if ( ! empty( $b['id'] ) ) $wpdb->update( $T, $n, array( 'id' => (int) $b['id'] ) ); else $wpdb->insert( $T, $n + array( 'visit' => $v, 'at' => time() * 1000 ) ); }
		$L = $v ? $wpdb->get_results( $wpdb->prepare( "SELECT id, visit, t, note, at FROM $T WHERE visit = %s ORDER BY t", $v ), ARRAY_A ) : $wpdb->get_results( "SELECT id, visit, t, note, at FROM $T ORDER BY id DESC LIMIT 200", ARRAY_A );
		foreach ( $L as &$x ) foreach ( array( 'id', 't', 'at' ) as $f ) $x[ $f ] = (int) $x[ $f ]; return array( 'ok' => 1, 'rows' => $L );
	} );
	$r( '/intel-config', 'GET,POST', function ( $q ) { $rej = 'POST' === $q->get_method() ? cbv_intel_config_save( (array) $q->get_json_params() ) : array(); return array( 'ok' => 1, 'rejected' => (object) $rej, 'config' => array( 'form_types' => (object) cbv_intel_cfg()['form_types'] ) + cbv_intel_cfg(), 'forms' => cbv_forms_known(), 'defaults' => cbv_intel_defaults(), 'changed' => array_keys( (array) get_option( 'cbv_intel', array() ) ), 'reasons' => cbv_class_reasons(), 'outcomes' => cbv_outcome_names() ); } );
} );
