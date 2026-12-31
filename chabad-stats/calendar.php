<?php
/**
 * Shabbos and Yom Tov (4.0): when notifications and emails wait. Times are worked out here, for the place chosen in Settings; nobody is asked.
 * A window opens at candle lighting (18 minutes before sunset, or your number) and closes at nightfall (sun 8.5° below the horizon, or your
 * number of minutes after sunset). Days that follow one another (Yom Tov next to Shabbos) are one window. Recording goes on as always.
 * Checked against the times on Chabad.org for one city, 28 candle lightings and endings through 2027: within 1 minute.
 * The place is a setting (option cbv_place). Until it is set nothing is guessed: Friday 1 PM to Saturday midnight, and the same around Yom Tov,
 * in the website's own time zone. The app says so and asks for the place. "Local" visitors are a setting too: cbv_is_local().
 * Also here: Hebrew dates, and the ranges that line up this year's holiday with last year's.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

/* ---------- Hebrew calendar (own arithmetic: PHP's calendar extension is not on every server) ---------- */
function cbv_rd( $ymd ) { return (int) floor( ( new DateTime( $ymd . ' 12:00', new DateTimeZone( 'UTC' ) ) )->getTimestamp() / 86400 ) + 719163; }
function cbv_rd_ymd( $rd ) { return gmdate( 'Y-m-d', ( $rd - 719163 ) * 86400 + 43200 ); }
function cbv_heb_leap( $y ) { return ( 7 * $y + 1 ) % 19 < 7; }
function cbv_heb_elapsed( $y ) { $m = intdiv( 235 * $y - 234, 19 ); $p = 12084 + 13753 * $m; $d = 29 * $m + intdiv( $p, 25920 ); return ( 3 * ( $d + 1 ) ) % 7 < 3 ? $d + 1 : $d; }
/** Day number of 1 Tishrei. */
function cbv_heb_new( $y ) {
	static $c = array();
	if ( isset( $c[ $y ] ) ) return $c[ $y ];
	$a = cbv_heb_elapsed( $y - 1 ); $b = cbv_heb_elapsed( $y ); $n = cbv_heb_elapsed( $y + 1 );
	return $c[ $y ] = -1373427 + $b + ( 356 === $n - $b ? 2 : ( 382 === $b - $a ? 1 : 0 ) );
}
/** Months from Tishrei on: [month number (Nissan = 1), days]. Adar of an ordinary year = 12; Adar I = 12, Adar II = 13. */
function cbv_heb_months( $y ) {
	$len = cbv_heb_new( $y + 1 ) - cbv_heb_new( $y );
	$r = array( array( 7, 30 ), array( 8, 5 === $len % 10 ? 30 : 29 ), array( 9, 3 === $len % 10 ? 29 : 30 ), array( 10, 29 ), array( 11, 30 ) );
	if ( cbv_heb_leap( $y ) ) { $r[] = array( 12, 30 ); $r[] = array( 13, 29 ); } else $r[] = array( 12, 29 );
	foreach ( array( 30, 29, 30, 29, 30, 29 ) as $i => $n ) $r[] = array( $i + 1, $n );
	return $r;
}
/** [year, month, day] of a civil day (its daytime). */
function cbv_hebrew( $ymd ) {
	$rd = cbv_rd( $ymd ); $y = (int) substr( $ymd, 0, 4 ) + 3761;
	while ( cbv_heb_new( $y ) > $rd ) $y--;
	$d = $rd - cbv_heb_new( $y );
	foreach ( cbv_heb_months( $y ) as $m ) { if ( $d < $m[1] ) return array( $y, $m[0], $d + 1 ); $d -= $m[1]; }
	return array( $y, 6, 29 );
}
/** Civil day of a Hebrew date. "Adar" for Purim = the last Adar. */
function cbv_from_hebrew( $y, $m, $d ) {
	if ( 'adar' === $m ) $m = cbv_heb_leap( $y ) ? 13 : 12;
	$rd = cbv_heb_new( $y );
	foreach ( cbv_heb_months( $y ) as $x ) { if ( $x[0] === $m ) return cbv_rd_ymd( $rd + $d - 1 ); $rd += $x[1]; }
	return '';
}
function cbv_ymd_add( $ymd, $n ) { return cbv_rd_ymd( cbv_rd( $ymd ) + $n ); }
/** Name of the Yom Tov (no work) on a civil day, '' = none. */
function cbv_yomtov( $ymd, $israel = false ) {
	list( , $m, $d ) = cbv_hebrew( $ymd ); $k = "$m-$d";
	$a = array( '7-1' => 'Rosh Hashanah', '7-2' => 'Rosh Hashanah', '7-10' => 'Yom Kippur', '7-15' => 'Sukkos', '7-22' => $israel ? 'Simchas Torah' : 'Shemini Atzeres', '1-15' => 'Pesach', '1-21' => 'Pesach', '3-6' => 'Shavuos' );
	if ( ! $israel ) $a += array( '7-16' => 'Sukkos', '7-23' => 'Simchas Torah', '1-16' => 'Pesach', '1-22' => 'Pesach', '3-7' => 'Shavuos' );
	return $a[ $k ] ?? '';
}

/* ---------- the place, and the sun there ---------- */
/** on · name · lat, lon (null = not set) · tz ('' = the website's own) · israel · before = minutes before sunset · end sun|min, after = minutes after sunset for "min"
 *  · digest · regions ["US-CA", or a whole country "US"] and km = what counts as local. "set" is worked out: is there a place? */
function cbv_place() {
	$p = get_option( 'cbv_place' ); $p = is_array( $p ) ? $p : array();
	$p = array_merge( array( 'on' => 1, 'name' => '', 'lat' => null, 'lon' => null, 'tz' => '', 'israel' => 0, 'before' => 18, 'end' => 'sun', 'after' => 0, 'digest' => 1, 'regions' => array(), 'km' => 0 ), $p );
	$p['set'] = is_numeric( $p['lat'] ) && is_numeric( $p['lon'] ) ? 1 : 0;
	return $p;
}
function cbv_place_tz( $p = null ) {
	$p = $p ?: cbv_place();
	if ( ! empty( $p['tz'] ) ) try { return new DateTimeZone( $p['tz'] ); } catch ( \Exception $e ) { return cbv_tz(); }
	return cbv_tz();
}
/** Is a visitor from your area? By region or country, or by distance from the place. true | false | null = nothing is set, or their place is not known.
 *  Give it a visit, or $cc "US", $rg "US-CA", $ct city. */
function cbv_is_local( $cc, $rg = '', $ct = '' ) {
	if ( is_array( $cc ) ) { $v = $cc; $cc = (string) ( $v['cc'] ?? '' ); $rg = (string) ( $v['rg'] ?? '' ); $ct = (string) ( $v['ct'] ?? '' ); }
	static $p = null, $far = array();
	if ( null === $p ) $p = cbv_place();
	$byd = $p['set'] && $p['km'] > 0;
	if ( ! $p['regions'] && ! $byd ) return null;
	if ( '' === (string) $cc ) return null;
	if ( in_array( $cc, $p['regions'], true ) || ( $rg && in_array( $rg, $p['regions'], true ) ) ) return true;
	if ( ! $byd ) return $rg || ! preg_grep( '/^' . preg_quote( $cc, '/' ) . '-/', $p['regions'] ) ? false : null; // the right country, region not known
	if ( '' === (string) $ct ) return null; // only a country: its middle says nothing about the distance
	$k = "$cc|$rg|$ct";
	if ( ! array_key_exists( $k, $far ) ) { $x = cbv_geo_lookup( array( $k => true ) ); $far[ $k ] = isset( $x[ $k ] ) ? cbv_km( $p['lat'], $p['lon'], $x[ $k ][0], $x[ $k ][1] ) : null; }
	return null === $far[ $k ] ? null : $far[ $k ] <= $p['km'];
}
function cbv_km( $a, $b, $c, $d ) { $r = M_PI / 180; $h = sin( ( $c - $a ) * $r / 2 ) ** 2 + cos( $a * $r ) * cos( $c * $r ) * sin( ( $d - $b ) * $r / 2 ) ** 2; return 12742 * asin( min( 1, sqrt( $h ) ) ); }
/** "California", "within 40 km of …": for the app. '' = not set. */
function cbv_local_name() { $p = cbv_place(); $a = $p['regions'] ? implode( ', ', $p['regions'] ) : ''; $b = $p['set'] && $p['km'] > 0 ? 'within ' . $p['km'] . ' km of ' . ( $p['name'] ?: 'your place' ) : ''; return implode( ', or ', array_filter( array( $a, $b ) ) ); }
add_filter( 'cbv_boot', function ( $b ) { $p = cbv_place(); $b['place'] = array( 'set' => $p['set'], 'name' => $p['name'] ); $b['local'] = array( 'regions' => $p['regions'], 'km' => $p['km'], 'n' => cbv_local_name() ); return $b; } );
/** When the sun is $below degrees under the horizon on that civil day, evening side. Unix time, or null where it never gets there. */
function cbv_sun( $ymd, $lat, $lon, $below ) {
	$noon = ( new DateTime( $ymd . ' 12:00', new DateTimeZone( 'UTC' ) ) )->getTimestamp() - $lon * 240; // clock noon at that longitude
	$t = $noon + 6 * 3600; $r = M_PI / 180;
	for ( $i = 0; $i < 5; $i++ ) {
		$c  = ( $t / 86400 + 2440587.5 - 2451545 ) / 36525;
		$L  = fmod( 280.46646 + $c * ( 36000.76983 + $c * 0.0003032 ), 360 ); $M = 357.52911 + $c * ( 35999.05029 - 0.0001537 * $c ); $e = 0.016708634 - $c * 0.000042037;
		$C  = sin( $r * $M ) * ( 1.914602 - $c * 0.004817 ) + sin( 2 * $r * $M ) * 0.019993 + sin( 3 * $r * $M ) * 0.000289;
		$om = 125.04 - 1934.136 * $c; $la = $L + $C - 0.00569 - 0.00478 * sin( $r * $om );
		$ob = 23.4392911 - 0.0130042 * $c + 0.00256 * cos( $r * $om );
		$de = asin( sin( $r * $ob ) * sin( $r * $la ) );
		$y  = tan( $r * $ob / 2 ) ** 2;
		$eq = 4 / $r * ( $y * sin( 2 * $r * $L ) - 2 * $e * sin( $r * $M ) + 4 * $e * $y * sin( $r * $M ) * cos( 2 * $r * $L ) - $y * $y / 2 * sin( 4 * $r * $L ) - 1.25 * $e * $e * sin( 2 * $r * $M ) );
		$h  = ( cos( $r * ( 90 + $below ) ) - sin( $r * $lat ) * sin( $de ) ) / ( cos( $r * $lat ) * cos( $de ) );
		if ( abs( $h ) > 1 ) return null;
		$t  = $noon - $eq * 60 + acos( $h ) / $r * 240;
	}
	return (int) round( $t );
}
function cbv_at( $ymd, $hm, $p ) { return ( new DateTime( "$ymd $hm", cbv_place_tz( $p ) ) )->getTimestamp(); }
function cbv_candles( $ymd, $p = null ) {
	$p = $p ?: cbv_place(); if ( ! $p['set'] ) return cbv_at( $ymd, '13:00', $p );
	$s = cbv_sun( $ymd, $p['lat'], $p['lon'], 0.833 );
	return $s ? $s - 60 * (int) $p['before'] : cbv_at( $ymd, '13:00', $p );
}
function cbv_nightfall( $ymd, $p = null ) {
	$p = $p ?: cbv_place(); if ( ! $p['set'] ) return cbv_at( cbv_ymd_add( $ymd, 1 ), '00:00', $p );
	$s = cbv_sun( $ymd, $p['lat'], $p['lon'], 0.833 );
	if ( ! $s ) return cbv_at( cbv_ymd_add( $ymd, 1 ), '00:00', $p );
	if ( 'min' === $p['end'] && (int) $p['after'] > 0 ) return $s + 60 * (int) $p['after'];
	$n = cbv_sun( $ymd, $p['lat'], $p['lon'], 8.5 );
	return $n ? (int) ceil( $n / 60 ) * 60 : $s + 72 * 60; // far north in summer the sun never goes that low
}

/** Shabbos / Yom Tov window that a moment falls in: [from, to, name], or null. With $next = true: the coming one when we are not in one. */
function cbv_quiet_window( $ts = null, $next = false, $p = null ) {
	$ts = $ts ?: time(); $p = $p ?: cbv_place();
	if ( empty( $p['on'] ) && ! $next ) return null;
	$name = function ( $d ) use ( $p ) { $y = cbv_yomtov( $d, ! empty( $p['israel'] ) ); return array( $y, 6 === (int) gmdate( 'w', ( cbv_rd( $d ) - 719163 ) * 86400 ) ); };
	$d0  = ( new DateTime( '@' . $ts ) )->setTimezone( cbv_place_tz( $p ) )->format( 'Y-m-d' );
	for ( $i = -3, $end = $next ? 20 : 3; $i <= $end; $i++ ) {
		$d = cbv_ymd_add( $d0, $i ); list( $y, $s ) = $name( $d );
		if ( ! $y && ! $s ) continue;
		if ( array_filter( $name( cbv_ymd_add( $d, -1 ) ) ) && $i > -3 ) continue; // not the first day of its row
		$n = array(); $e = $d;
		while ( true ) { list( $y, $s ) = $name( $e ); if ( ! $y && ! $s ) break; if ( $s ) $n['Shabbos'] = 1; if ( $y ) $n[ $y ] = 1; $e = cbv_ymd_add( $e, 1 ); }
		$from = cbv_candles( cbv_ymd_add( $d, -1 ), $p ); $to = cbv_nightfall( cbv_ymd_add( $e, -1 ), $p );
		if ( $ts < $to && ( $next || $ts >= $from ) ) return array( $from, $to, implode( ' and ', array_keys( $n ) ) );
	}
	return null;
}
function cbv_quiet_now( $ts = null ) { return null !== cbv_quiet_window( $ts ); }

/* ---------- the same holiday, this year and last ---------- */
/** [id, name, from, to, lastFrom, lastTo] (civil days): the latest one that has begun, or the coming one when it is less than 45 days away. */
function cbv_hebrew_ranges( $today = null ) {
	$t = $today ?: cbv_today(); $y0 = cbv_hebrew( $t )[0]; $out = array();
	$L = array( // id, name, [month, day] from, to; an offset in days may follow
		array( 'before-rh', 'Three weeks before Rosh Hashanah', array( 7, 1, -22 ), array( 7, 1, -2 ) ), array( 'rh', 'Rosh Hashanah to Yom Kippur', array( 7, 1, -1 ), array( 7, 10, 0 ) ), array( 'sukkos', 'Sukkos and Simchas Torah', array( 7, 14, 0 ), array( 7, 23, 0 ) ),
		array( 'chanukah', 'Chanukah', array( 9, 24, 0 ), array( 9, 25, 7 ) ), array( 'before-chanukah', 'Two weeks before Chanukah', array( 9, 25, -15 ), array( 9, 25, -2 ) ), array( 'purim', 'Purim, with the week before', array( 'adar', 14, -7 ), array( 'adar', 15, 0 ) ),
		array( 'before-pesach', 'Four weeks before Pesach', array( 1, 14, -28 ), array( 1, 14, 0 ) ), array( 'pesach', 'Pesach', array( 1, 14, 0 ), array( 1, 22, 0 ) ), array( 'lag', 'Lag BaOmer, with the week before', array( 2, 18, -7 ), array( 2, 18, 0 ) ), array( 'shavuos', 'Shavuos, with the week before', array( 3, 6, -7 ), array( 3, 7, 0 ) ),
		array( 'summer', 'Shavuos to Rosh Chodesh Elul', array( 3, 8, 0 ), array( 5, 30, 0 ) ) );
	$at = function ( $y, $x ) { return cbv_ymd_add( cbv_from_hebrew( $y, $x[0], $x[1] ), $x[2] ); };
	foreach ( $L as $x ) {
		$pick = null;
		for ( $y = $y0 + 1; $y >= $y0 - 1; $y-- ) if ( $at( $y, $x[2] ) <= cbv_ymd_add( $t, 45 ) ) { $pick = $y; break; }
		if ( $pick ) $out[] = array( $x[0], $x[1], $at( $pick, $x[2] ), $at( $pick, $x[3] ), $at( $pick - 1, $x[2] ), $at( $pick - 1, $x[3] ) );
	}
	usort( $out, function ( $a, $b ) { return strcmp( $b[2], $a[2] ); } );
	return $out;
}
/** "21 Teves 5787" */
function cbv_hebrew_text( $ymd ) {
	list( $y, $m, $d ) = cbv_hebrew( $ymd );
	$n = array( 1 => 'Nissan', 'Iyar', 'Sivan', 'Tammuz', 'Av', 'Elul', 'Tishrei', 'Cheshvan', 'Kislev', 'Teves', 'Shevat', cbv_heb_leap( $y ) ? 'Adar I' : 'Adar', 'Adar II' );
	return $d . ' ' . $n[ $m ] . ' ' . $y;
}

/* ---------- REST: /quiet ---------- */
add_action( 'rest_api_init', function () {
	register_rest_route( 'cbv/v1', '/quiet', array(
		array( 'methods' => 'GET', 'callback' => 'cbv_r_quiet', 'permission_callback' => 'cbv_can' ),
		array( 'methods' => 'POST', 'callback' => 'cbv_r_quiet_save', 'permission_callback' => 'cbv_can' ) ) );
} );
function cbv_r_quiet() {
	$p = cbv_place(); $next = array(); $ts = time();
	for ( $i = 0; $i < 6; $i++ ) { $w = cbv_quiet_window( $ts, true, array( 'on' => 1 ) + $p ); if ( ! $w ) break; $next[] = array( 'from' => $w[0], 'to' => $w[1], 'name' => $w[2] ); $ts = $w[1] + 60; }
	return array( 'place' => $p, 'note' => $p['set'] ? '' : 'Your place is not set, so the exact times are not known. To be safe nothing is sent from Friday 1 PM until Saturday midnight, and the same around Yom Tov. Enter your place for the real times.', 'local' => cbv_local_name(), 'now' => cbv_quiet_now() ? 1 : 0, 'next' => $next, 'tz' => cbv_place_tz( $p )->getName(), 'site_tz' => cbv_tz()->getName(), 'today' => cbv_hebrew_text( cbv_today() ), 'ranges' => cbv_hebrew_ranges(), 'waiting' => count( (array) get_option( 'cbv_alert_queue', array() ) ) );
}
function cbv_r_quiet_save( WP_REST_Request $q ) {
	$b = (array) $q->get_json_params(); $p = cbv_place();
	foreach ( array( 'on', 'israel', 'digest' ) as $k ) if ( isset( $b[ $k ] ) ) $p[ $k ] = empty( $b[ $k ] ) ? 0 : 1;
	if ( isset( $b['before'] ) ) $p['before'] = max( 0, min( 90, (int) $b['before'] ) );
	if ( isset( $b['after'] ) ) $p['after'] = max( 0, min( 120, (int) $b['after'] ) );
	if ( isset( $b['name'] ) ) $p['name'] = mb_substr( sanitize_text_field( (string) $b['name'] ), 0, 80 );
	if ( isset( $b['end'] ) ) $p['end'] = 'min' === $b['end'] ? 'min' : 'sun';
	if ( 'min' === $p['end'] && ! $p['after'] ) return new WP_Error( 'after', 'How many minutes after sunset does Shabbos end?', array( 'status' => 400 ) );
	if ( isset( $b['tz'] ) ) { $z = trim( (string) $b['tz'] ); if ( '' !== $z && ! in_array( $z, timezone_identifiers_list( DateTimeZone::ALL_WITH_BC ), true ) ) return new WP_Error( 'tz', 'That time zone is not known. It looks like America/Chicago.', array( 'status' => 400 ) ); $p['tz'] = $z; }
	if ( isset( $b['km'] ) ) $p['km'] = max( 0, min( 2000, (int) $b['km'] ) );
	if ( isset( $b['regions'] ) ) { $L = is_array( $b['regions'] ) ? $b['regions'] : preg_split( '/[\s,;]+/', (string) $b['regions'] ); $p['regions'] = array_values( array_unique( array_filter( array_map( function ( $x ) { $x = strtoupper( trim( (string) $x ) ); return preg_match( '/^[A-Z]{2}(-[A-Z0-9]{1,3})?$/', $x ) ? $x : ''; }, array_slice( $L, 0, 60 ) ) ) ) ); }
	if ( array_key_exists( 'lat', $b ) && array_key_exists( 'lon', $b ) && '' === trim( (string) $b['lat'] . (string) $b['lon'] ) ) { $p['lat'] = $p['lon'] = null; }
	elseif ( isset( $b['lat'], $b['lon'] ) ) {
		if ( ! is_numeric( $b['lat'] ) || ! is_numeric( $b['lon'] ) || abs( $b['lat'] ) > 66 || abs( $b['lon'] ) > 180 ) return new WP_Error( 'place', 'Those coordinates are not a place these times can be worked out for.', array( 'status' => 400 ) );
		$p['lat'] = round( (float) $b['lat'], 4 ); $p['lon'] = round( (float) $b['lon'], 4 );
	}
	unset( $p['set'] );
	update_option( 'cbv_place', $p, false );
	return cbv_r_quiet();
}
