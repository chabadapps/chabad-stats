<?php
/**
 * Measures (4.0): how a visit was really used, from what the tracker sends about each page view (tables cbv_pg and cbv_sig, see ping.php).
 *   cbv_measures()   time looked at, time on each page and tab, how far down, signs of trouble. Two tabs never count the same second twice.
 *   cbv_class()      person, brief visit, unknown, likely automated, known bot; always with the reasons.
 * Notifications have their own rule (sess.person / sess.told); nothing here changes who is told about.
 * Visits from before 4.0 have no measures: they stay "not measured" (null), never 0.
 */
if ( ! defined( 'ABSPATH' ) ) exit;
require_once __DIR__ . '/ping.php'; // cbv_spans()

/* ---------- settings of the whole engine (option cbv_intel; only what was changed is stored) ---------- */
function cbv_intel_defaults() {
	return array(
		'human_ms'   => 5000,   // active time that makes a visit a person's visit, together with …
		'human_acts' => 1,      // … this many real inputs (move, tap, scroll, key)
		'brief_ms'   => 2000,   // visible time that makes a brief visit when there was no input
		'cloud_auto' => 1,      // no input from a cloud computer = likely automated
		'place_auto' => 1,      // the places left out of Visitor Activity count as likely automated, unless they gave, wrote or called
		'join_likely' => 1,     // join visits across your sites by address + device + time, only for visits from before links carried the visit
		'read_ms'    => 45000,  // active time on a page that counts as extended engagement
		'info_ms'    => 5000,   // active time a success point must have been on screen
		'expose_ms'  => 1000,   // told to nobody: exposures shorter than this are not counted (the tracker's own rule)
		'slow_ms'    => 4000,  // a page whose main part shows later than this is slow
		'days'       => 90,     // days the attention details of page views are kept
		'search'     => array( 's', 'q', 'search' ),          // words in the address that carry a search on your site
		'search_hide' => array(),                              // searches containing one of these words are never listed
		'cats'       => cbv_default_cats(),
		'purposes'   => cbv_default_purposes(),
		'points'     => cbv_default_points(),
		'actions'    => cbv_default_actions(),
		'tools'      => array( array( 'k' => 'calc', 'n' => 'Calculator on a page', 'm' => 'calculator|converter' ) ), // forms that only work something out on the page: using one sends nothing to anybody, so it is never a conversion
		'reg_words'  => 'register|registration|registrations|rsvp|reserve|reservation|reservations|enroll|enrollment|sign up for|signup for|event sign up|event signup', // whole words in the name of a form, or in the address of its page, that make it a registration
		'reg_cats'   => array( 'events' ),                     // a form on a page of these content groups is a registration too
		'reg_not'    => 'contact|newsletter|subscribe|email updates|mailing list|search|comment|comments|feedback|survey|login|ask the rabbi|ask a question', // … but never a form with one of these in its name
		'form_types' => array(),                               // your own choice for one form: name of the form => registration | form
		'repeat'     => 3,      // the same page loaded again, or the same form refused, this many times in one visit = repeated
		'values'     => array(),                               // money value of a conversion: goal id => amount
	);
}
function cbv_intel_cfg() {
	static $c = null, $of = null;
	$o = get_option( 'cbv_intel', array() );
	$o = is_array( $o ) ? $o : array();
	if ( null === $c || $of !== $o ) { $of = $o; $c = array_merge( cbv_intel_defaults(), $o ); }
	return $c;
}
/** Changes when a rule changes: kept summaries made with other rules are made again. */
function cbv_intel_ver() {
	$c = cbv_intel_cfg();
	unset( $c['values'], $c['repeat'], $c['search_hide'], $c['days'], $c['join_likely'], $c['slow_ms'], $c['human_ms'], $c['human_acts'], $c['brief_ms'], $c['cloud_auto'], $c['place_auto'] ); // not part of what is kept
	return substr( md5( 'v9' . wp_json_encode( $c ) ), 0, 8 );
}

/** Content groups. A pattern: a piece of the address ("/events"), "=/x/" exactly that page, "host:key/" one site, "wp:Name" a WordPress category or parent page. */
function cbv_default_cats() {
	return array(
		array( 'k' => 'home', 'n' => 'Home pages', 'm' => array( '=/' ) ),
		array( 'k' => 'donate', 'n' => 'Donations', 'm' => array( '/donate', '/chai-club', '/chai-society', '/year-end-giving', '/planned-giving', '/giving' ) ),
		array( 'k' => 'events', 'n' => 'Events', 'm' => array( '/event', '/rsvp', 'menorah-lighting' ) ),
		array( 'k' => 'kosher', 'n' => 'Kosher food', 'm' => array( '/kosher', '-kosher', 'wp:kosher-recipes' ) ),
		array( 'k' => 'shabbos', 'n' => 'Shabbos', 'm' => array( '/shabb', '/zmanim', '/candle', '/havdal', '/kiddush' ) ),
		array( 'k' => 'holidays', 'n' => 'Holidays', 'm' => array( '/chanukah', '/purim', '/passover', '/pesach', '/rosh-hashana', '/yom-kippur', '/sukk', '/shavu', '/simchat', '/high-holiday', '/holiday', 'menorah', '/lag-ba', 'wp:Holidays', 'wp:Chanukah', 'wp:Passover', 'wp:High Holidays', 'wp:Purim' ) ),
		array( 'k' => 'school', 'n' => 'Hebrew School', 'm' => array( '/hebrew-school', '/bar-mitzvah', '/bat-mitzvah', '/camp', '/cteen', '/kids' ) ),
		array( 'k' => 'visit', 'n' => 'Visitor information', 'm' => array( '/visiting', '/tourist', '/minyan', '/weekday-minyanim', '/shul', '/synagogue', '/hotel', 'wp:Tourist Info', 'wp:Synagogue' ) ),
		array( 'k' => 'life', 'n' => 'Lifecycle services', 'm' => array( '/life-cycle', '/bris', '/wedding', '/marriage', '/funeral', '/shiva', '/yahrzeit', '/mikvah', '/mezuzah', '/tefillin', '/conversion', '/baby' ) ),
		array( 'k' => 'community', 'n' => 'Community resources', 'm' => array( '/community', '/vaad', '/hospital', '/chaplain', '/prison', '/police', '/jewish-population' ) ),
		array( 'k' => 'contact', 'n' => 'Contact pages', 'm' => array( '/contact', '/directions', '/location' ) ),
		array( 'k' => 'history', 'n' => 'History', 'm' => array( '/history', 'wp:*History' ) ),
		array( 'k' => 'about', 'n' => 'About', 'm' => array( '/about', '/our-', '/leadership', '/rabbi', '/staff', 'wp:About' ) ),
		array( 'k' => 'learn', 'n' => 'Torah and Jewish learning', 'm' => array( '/learn', '/torah', '/glossary', '/chitas', '/tanya', '/tehillim', '/psalm', '/rebbe', '/moshiach', '/shema', '/halacha', '/jewish-law', '/question', '/parsha', '/letter' ) ),
	);
}
/** The groups of a page, best first. */
function cbv_page_cats( $site, $path, $cfg = null ) {
	static $mem = array(), $memv = null;
	$cfg = $cfg ?: cbv_intel_cfg();
	if ( $memv !== $cfg['cats'] ) { $mem = array(); $memv = $cfg['cats']; }
	$p = strtolower( strtok( (string) $path, '#' ) ?: '/' );
	$k = "$site|$p";
	if ( isset( $mem[ $k ] ) ) return $mem[ $k ];
	$out = array(); $wp = null;
	foreach ( $cfg['cats'] as $c ) foreach ( (array) $c['m'] as $m ) {
		if ( 0 === strpos( $m, 'wp:' ) ) { if ( null === $wp ) $wp = cbv_wp_groups()[ $k ] ?? array(); $n = strtolower( substr( $m, 3 ) ); $hit = in_array( $n, $wp, true ); if ( ! $hit && '*' === ( $n[0] ?? '' ) ) foreach ( $wp as $w ) if ( str_ends_with( (string) $w, substr( $n, 1 ) ) ) { $hit = true; break; } } // "wp:*History" = any that ends so
		else $hit = cbv_path_is( $site, $p, $m );
		if ( $hit ) { $out[] = $c['k']; break; }
	}
	if ( count( $mem ) > 20000 ) $mem = array();
	return $mem[ $k ] = $out;
}
function cbv_path_is( $site, $path, $m ) {
	$m = strtolower( trim( (string) $m ) );
	if ( '' === $m ) return false;
	if ( preg_match( '#^([a-z]{2,8}):(/.*)$#', $m, $x ) ) { if ( $x[1] !== $site ) return false; $m = $x[2]; if ( '/' === $m ) return true; }
	if ( '=' === $m[0] ) return rtrim( substr( $m, 1 ), '/' ) === rtrim( $path, '/' );
	return false !== strpos( $path, $m );
}
/** "site|path" => names of its WordPress categories and of its section, for pages of this WordPress. Made once a day. */
function cbv_wp_groups() {
	static $g = null;
	if ( null !== $g ) return $g;
	$f = CBV_DATA . '/wp-groups.json';
	$g = is_readable( $f ) ? json_decode( (string) file_get_contents( $f ), true ) : array();
	return $g = is_array( $g ) ? $g : array();
}
function cbv_wp_groups_make() {
	if ( function_exists( 'cbv_alone' ) && cbv_alone() ) return 0;
	global $wpdb;
	$host = preg_replace( '/^www\./', '', (string) parse_url( home_url(), PHP_URL_HOST ) ); $site = '';
	foreach ( cbv_sites_base() as $k => $s ) if ( preg_replace( '/^www\./', '', $s['host'] ) === $host ) $site = $k;
	if ( ! $site ) return 0;
	$tax = array(); $sec = array(); $name = array();
	foreach ( $wpdb->get_results( "SELECT r.object_id o, t.name n FROM {$wpdb->term_relationships} r JOIN {$wpdb->term_taxonomy} x ON x.term_taxonomy_id = r.term_taxonomy_id AND x.taxonomy = 'category' JOIN {$wpdb->terms} t ON t.term_id = x.term_id", ARRAY_A ) as $r ) $tax[ $r['o'] ][] = strtolower( $r['n'] );
	$extra = apply_filters( 'cbv_wp_groups', array() ); // post id => [names], for sites that keep their sections elsewhere
	$out = array();
	foreach ( $wpdb->get_results( "SELECT ID, post_name, post_parent, post_type FROM {$wpdb->posts} WHERE post_status = 'publish' AND post_type IN ('page','post')", ARRAY_A ) as $p ) $name[ $p['ID'] ] = $p;
	foreach ( $name as $id => $p ) {
		$n = array_merge( $tax[ $id ] ?? array(), (array) ( $extra[ $id ] ?? array() ) );
		$a = $p; $i = 0; $path = $p['post_name'];
		while ( $a['post_parent'] && isset( $name[ $a['post_parent'] ] ) && $i++ < 6 ) { $a = $name[ $a['post_parent'] ]; $n[] = strtolower( $a['post_name'] ); $path = $a['post_name'] . '/' . $path; }
		if ( ! $n ) continue;
		$u = 'page' === $p['post_type'] ? '/' . $path . '/' : (string) parse_url( get_permalink( $id ), PHP_URL_PATH );
		$out[ $site . '|' . strtolower( $u ) ] = array_values( array_unique( $n ) );
	}
	file_put_contents( CBV_DATA . '/wp-groups.json', wp_json_encode( $out ), LOCK_EX );
	return count( $out );
}
add_action( 'cbv_daily', 'cbv_wp_groups_make' );

/* ---------- measures ---------- */
/** [[from, to], …] joined; the length of the result is time nobody counts twice. */
function cbv_span_len( array $L ) { $n = 0; foreach ( cbv_spans( $L, PHP_INT_MAX ) as $x ) $n += $x[1] - $x[0]; return $n; }

/** What the tracker measured for these visits: visit => m. Visits without measures are left out. */
function cbv_measures( array $ids ) {
	global $wpdb;
	$t = cbv_own_t(); $pg = array(); $sg = array(); $out = array();
	foreach ( array_chunk( array_values( array_unique( $ids ) ), 400 ) as $ch ) {
		$in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT pv, visit, t0, path, tab, op, nav, en, vi, el, dp, ac, hw, la, ex, sp, att FROM {$t['pg']} WHERE visit IN ($in) ORDER BY t0, pv", $ch ), ARRAY_A ) as $r ) $pg[ $r['visit'] ][] = $r;
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT visit, kind, COUNT(*) n FROM {$t['sig']} WHERE visit IN ($in) GROUP BY visit, kind", $ch ), ARRAY_A ) as $r ) $sg[ $r['visit'] ][ $r['kind'] ] = (int) $r['n'];
	}
	foreach ( $pg as $v => $rows ) $out[ $v ] = cbv_measure_of( $rows, $sg[ $v ] ?? array() );
	return $out;
}
function cbv_measure_of( array $rows, array $sg ) {
	$A = $V = $tabs = $pages = $best = array(); $ac = $dp = $hw = $sumE = $sumV = $la = 0; $end = 0; $start = PHP_INT_MAX;
	foreach ( $rows as $r ) { $k = $r['tab'] ?: '-'; if ( ! isset( $tabs[ $k ] ) ) $tabs[ $k ] = count( $tabs ) + 1; }
	foreach ( $rows as $r ) {
		$t0 = (int) $r['t0']; $sp = json_decode( (string) $r['sp'], true ); $sp = is_array( $sp ) ? $sp : array();
		foreach ( (array) ( $sp['a'] ?? array() ) as $x ) $A[] = array( $t0 + $x[0], $t0 + $x[1] );
		foreach ( (array) ( $sp['v'] ?? array() ) as $x ) { $V[] = array( $t0 + $x[0], $t0 + $x[1] ); $end = max( $end, $t0 + $x[1] ); }
		$start = min( $start, $t0 ); $la = max( $la, (int) $r['la'] );
		$ac += (int) $r['ac']; $dp = max( $dp, (int) $r['dp'] ); $hw |= (int) $r['hw']; $sumE += (int) $r['en']; $sumV += (int) $r['vi'];
		$pages[] = array( $r['pv'], $t0, $r['path'], $tabs[ $r['tab'] ?: '-' ], $r['nav'], (int) $r['en'], (int) $r['vi'], (int) $r['el'], (int) $r['dp'], (int) $r['ex'], $r['op'] ? ( $tabs[ $r['op'] ] ?? 0 ) : 0, $sp );
		foreach ( (array) json_decode( (string) $r['att'], true ) as $id => $x ) {
			if ( ! is_array( $x ) || count( $x ) < 5 || ! in_array( $x[0], array( 'heading', 'section', 'form', 'info', 'video' ), true ) || $x[3] < 1000 ) continue; // pictures and buttons that ride along at the top of every screen say nothing
			if ( ! $best || $x[3] > $best[3] ) $best = array( (string) $id, $x[1], $r['path'], (int) $x[3] );
		}
	}
	// pages whose spans did not arrive still count, but never more than the time they were open
	$en = $A ? cbv_span_len( $A ) : $sumE; $vi = $V ? cbv_span_len( $V ) : $sumV;
	$end = max( $end, $la ); if ( ! $end ) foreach ( $rows as $r ) $end = max( $end, (int) $r['t0'] + min( (int) $r['el'], 1800000 ) );
	$el = max( 0, $end - $start );
	return array( 'en' => min( $en, max( $el, $sumE ) ), 'el' => max( $el, $en ), 'vi' => $vi, 'dp' => $dp, 'ac' => $ac, 'hw' => $hw, 'tabs' => count( $tabs ), 'pages' => $pages, 'sg' => (object) $sg, 'at' => $best ?: null, 'end' => $end );
}
/** Since when pages are measured (first row), as ms; 0 = nothing yet. */
function cbv_measured_since() {
	static $s = null;
	if ( null !== $s ) return $s;
	global $wpdb;
	$s = (int) $wpdb->get_var( 'SELECT MIN(t0) FROM ' . cbv_own_t()['pg'] );
	return $s;
}

/* ---------- person or program ---------- */
function cbv_class_reasons() {
	return array(
		'conv' => 'Sent a confirmed form or gave', 'tool' => 'Used a calculator on a page', 'label' => 'A visitor you named', 'contact' => 'Clicked a phone, email or directions link', 'engaged' => 'Active on the page long enough, with real input',
		'recorded' => 'The recording shows a person (before 4.0)', 'pages' => 'Opened several pages (before 4.0)', 'input' => 'Real input, but only for a short time', 'visible' => 'The page was on screen for a short time, without input',
		'nomeasure' => 'Nothing measured: too short, or the browser sent nothing', 'noshow' => 'The page was never on screen long enough to tell', 'cloud' => 'Comes from a cloud computer', 'place' => 'From a place you leave out',
		'driven' => 'The browser says a program drives it', 'bot' => 'Gives itself the name of a known bot',
		'norec' => 'No recording', 'short' => 'Recording under 5 seconds', 'still' => 'Recording shows no movement',
	);
}
/** [class, [reason keys]] of a visit. Uses its events, label, provider, place and measures. */
function cbv_class( $v, $cfg = null ) {
	$cfg = $cfg ?: cbv_intel_cfg();
	$m   = $v['m'] ?? null;
	$isp = (string) ( $v['x']['isp'] ?? '' );
	$cloud = '' !== $isp && cbv_push_skip_net( $isp );
	$place = cbv_push_skip_place( $v['cc'], $v['ct'] );
	if ( ! empty( $v['bot'] ) ) return array( 'bot', array( 'bot' ) );
	foreach ( $v['e'] as $e ) if ( 'form' === $e[1] || 'donation' === $e[1] || 'donation-undone' === $e[1] ) return array( 'human', array( 'conv' ) );
	foreach ( $v['e'] as $e ) if ( 'tool-use' === $e[1] ) return array( 'human', array( 'tool' ) );
	if ( '' !== ( $v['lb'] ?? '' ) ) return array( 'human', array( 'label' ) );
	if ( ! empty( $v['au'] ) ) return array( 'auto', array( 'driven' ) );
	if ( $place && $cfg['place_auto'] ) return array( 'auto', array( 'place' ) );
	foreach ( $v['e'] as $e ) if ( 'outbound' === $e[1] && cbv_contact_url( (string) ( $e[3] ?? '' ) ) && ( ! $m || $m['ac'] > 0 ) ) return array( 'human', array( 'contact' ) );
	if ( $m ) {
		if ( $m['en'] >= $cfg['human_ms'] && $m['ac'] >= max( 1, $cfg['human_acts'] ) ) return array( 'human', array( 'engaged' ) );
		if ( ! $m['ac'] && $cloud && $cfg['cloud_auto'] ) return array( 'auto', array( 'cloud' ) );
		if ( $m['ac'] ) return array( 'brief', array( 'input' ) );
		if ( $m['vi'] >= $cfg['brief_ms'] ) return array( 'brief', array( 'visible' ) );
		return array( 'unclassified', array( 'noshow' ) );
	}
	if ( ! empty( $v['pn'] ) ) return array( 'human', array( 'recorded' ) );
	if ( $cloud ) return array( 'auto', array( 'cloud' ) );
	$wy = $v['wy'] ?? 'norec';
	if ( '' === $wy ) return array( 'human', array( 'pages' ) );
	return array( 'unclassified', array( 'nomeasure', $wy ) );
}
function cbv_contact_url( $u ) { return (bool) preg_match( '#^(tel|mailto|sms):|^https?://(www\.)?(google\.[a-z.]+/maps|maps\.google\.|maps\.apple\.com|goo\.gl/maps|maps\.app\.goo\.gl|(www\.)?waze\.com|wa\.me/|api\.whatsapp\.com/)#i', $u ); }

/* ---------- the things a visitor did, with their details (the day files keep only the names) ---------- */
/* A "donation" event says a gift was made. Whether it was, is decided here, in one place, for every report, goal, email and alert (cbv_gifts_resolve).
   ok      a completed gift: GiveWP has it on record, or our own server reported it as completed with a transaction number (any donation system)
   undone  given back, failed or left
   unsure  reported, not verified: only a web page said so, or the record does not fit (another amount, a test) */
/** How a gift was reported is in the event's data: "via" = "server." and a signature, made with a key browsers never see. A page can send the word, not the signature (and the collector takes the word away). */
function cbv_gift_sig( array $d ) {
	$k = (string) get_option( 'cbv_own_secret' );
	return strlen( $k ) < 20 ? '' : substr( hash_hmac( 'sha256', implode( '|', array( 'gift', (int) ( $d['gift'] ?? 0 ), (string) ( $d['txn'] ?? '' ), number_format( (float) ( $d['amount'] ?? 0 ), 2, '.', '' ), strtoupper( (string) ( $d['currency'] ?? '' ) ), strtolower( (string) ( $d['status'] ?? '' ) ) ) ), $k ), 0, 24 );
}
/** Marks the data of an event as reported by this server. Never call it with data that came from a visitor's browser. */
function cbv_gift_sign( array $d ) { $x = cbv_gift_sig( $d ); unset( $d['via'] ); if ( $x ) $d['via'] = 'server.' . $x; return $d; }
function cbv_gift_signed( array $d ) { $x = cbv_gift_sig( $d ); return '' !== $x && is_string( $d['via'] ?? null ) && hash_equals( 'server.' . $x, $d['via'] ); }

/** Is GiveWP in use here? The app's own requests may run without loading it (to be fast), so its records are read from the database, never through its functions: the app, the emails and the exports then always agree. */
function cbv_give_here() { // also when GiveWP is on for the whole network, or not loaded in this request; never without its table
	static $on = null; global $wpdb;
	if ( null !== $on ) return $on;
	$on = false; if ( function_exists( 'cbv_alone' ) && cbv_alone() ) return $on;
	$all = (string) $wpdb->get_var( "SELECT option_value FROM {$wpdb->options} WHERE option_name = 'active_plugins'" ) . ( is_multisite() ? serialize( get_site_option( 'active_sitewide_plugins', array() ) ) : '' );
	$g   = preg_replace( '/posts$/', 'give_donationmeta', $wpdb->posts );
	if ( function_exists( 'give_get_meta' ) || false !== strpos( $all, '/give.php"' ) ) $on = $g === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $g ) ) );
	return $on;
}
/** One gift as GiveWP has it now: [status, total, mode], or null. */
function cbv_give_row( $id ) {
	static $did = array(); global $wpdb; $id = (int) $id;
	if ( ! array_key_exists( $id, $did ) ) {
		$g = preg_replace( '/posts$/', 'give_donationmeta', $wpdb->posts );
		$did[ $id ] = $wpdb->get_row( $wpdb->prepare( "SELECT p.post_status, MAX( CASE WHEN m.meta_key = '_give_payment_total' THEN m.meta_value END ), MAX( CASE WHEN m.meta_key = '_give_payment_mode' THEN m.meta_value END ) FROM {$wpdb->posts} p LEFT JOIN $g m ON m.donation_id = p.ID AND m.meta_key IN ('_give_payment_total','_give_payment_mode') WHERE p.ID = %d AND p.post_type = 'give_payment' GROUP BY p.ID, p.post_status", $id ), ARRAY_N );
	}
	return $did[ $id ];
}
/** GiveWP's word about one of its gifts. */
function cbv_gift_record( $id, $amt ) {
	$r = cbv_give_row( $id );
	if ( ! $r || 'test' === $r[2] ) return 'unsure';
	if ( in_array( $r[0], array( 'refunded', 'revoked', 'cancelled', 'failed', 'abandoned' ), true ) ) return 'undone';
	return in_array( $r[0], array( 'publish', 'complete' ), true ) && ( ! $amt || abs( $amt - (float) $r[1] ) < 0.005 ) ? 'ok' : 'unsure';
}
/** GiveWP gifts of this form and amount begun at most an hour before: for events without our server's mark (all of them before 4.0). */
function cbv_gift_near( $d, $t ) {
	static $did = array(); global $wpdb;
	$amt = round( (float) ( $d['amount'] ?? 0 ), 2 ); $form = (int) ( $d['form'] ?? 0 ); $id = (int) ( $d['gift'] ?? 0 ); $at = (int) ( $t / 1000 ); $key = "$form|$amt|$id|$at";
	if ( ! $form || ! $amt ) return array();
	if ( isset( $did[ $key ] ) ) return $did[ $key ];
	$m = $wpdb->posts; $g = preg_replace( '/posts$/', 'give_donationmeta', $m );
	$L = $wpdb->get_col( $wpdb->prepare( "SELECT p.ID FROM $m p JOIN $g a ON a.donation_id = p.ID AND a.meta_key = '_give_payment_total' JOIN $g f ON f.donation_id = p.ID AND f.meta_key = '_give_payment_form_id' WHERE p.post_type = 'give_payment' AND p.post_status IN ('publish','refunded') AND f.meta_value = %s AND ABS( a.meta_value - %f ) < 0.005 AND p.post_date BETWEEN %s AND %s ORDER BY p.post_date, p.ID LIMIT 50", (string) $form, $amt, wp_date( 'Y-m-d H:i:s', $at - 3600 ), wp_date( 'Y-m-d H:i:s', $at + 120 ) ) );
	return $did[ $key ] = array_values( array_filter( array_map( 'intval', (array) $L ), function ( $x ) use ( $id ) { return ! $id || $x === $id; } ) );
}
/**
 * The verdict on "donation" events. $rows: any key => [visit, t, d (the event's data)]. Adds: state (ok | undone | unsure), ref (which gift), dup (the same gift again).
 * First every event is checked, then repeats are taken out: of one gift, our server's report goes before a page's. Two gifts with different numbers are always two,
 * also with the same amount in the same minute. A report that cannot be verified is a repeat when it fits another one of the same visit within 10 minutes.
 */
function cbv_gifts_resolve( array $rows ) {
	$give = cbv_give_here(); $used = $byt = $best = $kept = $txs = array();
	uasort( $rows, function ( $a, $b ) { return $a['t'] <=> $b['t']; } );
	foreach ( $rows as $k => &$r ) {
		$d = $r['d'] = (array) $r['d']; $id = (int) ( $d['gift'] ?? 0 ); $tx = is_scalar( $d['txn'] ?? '' ) ? (string) ( $d['txn'] ?? '' ) : ''; $r['state'] = 'unsure'; $r['ref'] = ''; $r['dup'] = 0; $r['_r'] = 0; $r['_x'] = $tx; $r['_a'] = round( (float) ( $d['amount'] ?? 0 ), 2 );
		if ( ! ( $r['srv'] = cbv_gift_signed( $d ) ? 1 : 0 ) ) continue;
		$s = strtolower( (string) ( $d['status'] ?? '' ) );
		if ( $id && $give ) $r['state'] = cbv_gift_record( $id, $r['_a'] );
		elseif ( in_array( $s, array( 'refunded', 'revoked', 'cancelled', 'failed', 'abandoned' ), true ) ) $r['state'] = 'undone';
		elseif ( '' !== $tx && in_array( $s, array( 'complete', 'completed' ), true ) ) $r['state'] = 'ok';
		if ( 'unsure' === $r['state'] ) continue;
		$r['_r'] = 2; $r['ref'] = $id ? 'g' . $id : 't' . $tx; $used[ $r['ref'] ] = 1; if ( $id && '' !== $tx ) $byt[ $tx ] = $r['ref'];
	}
	unset( $r );
	if ( $give ) foreach ( $rows as $k => &$r ) if ( ! $r['srv'] && ( $L = cbv_gift_near( $r['d'], $r['t'] ) ) ) {
		$L = array_values( array_filter( $L, function ( $x ) use ( $r ) { return 'unsure' !== cbv_gift_record( $x, $r['_a'] ); } ) ); if ( ! $L ) continue;
		$id = end( $L ); foreach ( $L as $x ) if ( ! isset( $used[ 'g' . $x ] ) ) { $id = $x; break; }
		$r['state'] = cbv_gift_record( $id, $r['_a'] ); $r['_r'] = 1; $r['ref'] = 'g' . $id; $used[ $r['ref'] ] = 1;
	}
	unset( $r );
	foreach ( $rows as $k => &$r ) if ( $r['ref'] ) { if ( 't' === $r['ref'][0] && isset( $byt[ $r['_x'] ] ) ) $r['ref'] = $byt[ $r['_x'] ]; $b = $best[ $r['ref'] ] ?? null; if ( null === $b || $r['_r'] > $rows[ $b ]['_r'] ) $best[ $r['ref'] ] = $k; }
	unset( $r );
	foreach ( $rows as $k => &$r ) if ( $r['ref'] ) { if ( $best[ $r['ref'] ] !== $k ) { $r['dup'] = 1; continue; } $kept[ $r['visit'] ][] = $k; if ( '' !== $r['_x'] ) $txs[ $r['_x'] ] = 1; }
	unset( $r );
	foreach ( $rows as $k => &$r ) if ( ! $r['ref'] ) {
		if ( '' !== $r['_x'] && isset( $txs[ $r['_x'] ] ) ) { $r['dup'] = 1; continue; }
		$f = (string) ( $r['d']['form'] ?? '' );
		foreach ( $kept[ $r['visit'] ] ?? array() as $o ) { $o = $rows[ $o ]; $of = (string) ( $o['d']['form'] ?? '' ); if ( abs( $r['t'] - $o['t'] ) < 600000 && ( ! $r['_a'] || ! $o['_a'] || $r['_a'] === $o['_a'] ) && ( '' === $f || '' === $of || $f === $of ) && ( '' === $r['_x'] || '' === $o['_x'] ) ) { $r['dup'] = 1; break; } }
		if ( ! $r['dup'] ) { $kept[ $r['visit'] ][] = $k; if ( '' !== $r['_x'] ) $txs[ $r['_x'] ] = 1; }
	}
	unset( $r );
	foreach ( $rows as &$r ) unset( $r['_r'], $r['_x'], $r['_a'] );
	return $rows;
}
/** All gifts reported in these visits, by event number, with the verdict; repeats are marked (dup), not left out. */
function cbv_gifts_in( array $ids ) {
	global $wpdb; $G = array();
	foreach ( array_chunk( $ids, 400 ) as $ch ) foreach ( (array) $wpdb->get_results( $wpdb->prepare( 'SELECT id, visit, t, path, data FROM ' . cbv_own_t()['hit'] . " WHERE type = 2 AND name = 'donation' AND visit IN (" . implode( ',', array_fill( 0, count( $ch ), '%s' ) ) . ')', $ch ), ARRAY_A ) as $r ) { $d = json_decode( (string) $r['data'], true ); $G[ (int) $r['id'] ] = array( 'visit' => $r['visit'], 't' => (int) $r['t'], 'path' => $r['path'], 'd' => is_array( $d ) ? $d : array() ); }
	return cbv_gifts_resolve( $G );
}
/** Names of the events in the list of a visit, by verdict: only "donation" is a conversion and reaches a goal. */
function cbv_gift_names( array &$visits, array $rows ) {
	$G = array();
	foreach ( $rows as $k => $L ) if ( isset( $visits[ $k ] ) ) foreach ( $L as $x => $e ) if ( '|donation' === strstr( $x, '|' ) ) $G[ $k . '|' . $x ] = array( 'visit' => (string) $k, 't' => (int) $x, 'd' => $e[2] );
	foreach ( cbv_gifts_resolve( $G ) as $k => $g ) { $n = $g['dup'] ? 'donation-repeat' : array( 'ok' => 'donation', 'undone' => 'donation-undone', 'unsure' => 'donation-unverified' )[ $g['state'] ]; if ( 'donation' === $n ) continue; foreach ( $visits[ $g['visit'] ]['e'] as &$e ) if ( 'donation' === $e[1] && (int) $e[0] === $g['t'] ) $e[1] = $n; unset( $e ); }
}

/** The link, file or form of each event: [visit => ["time|name" => [text, page view, data]]]. */
function cbv_event_rows( array $sites, $from_ms, $to_ms ) {
	global $wpdb;
	$in = implode( ',', array_fill( 0, count( $sites ), '%s' ) ); $out = array();
	foreach ( (array) $wpdb->get_results( $wpdb->prepare( 'SELECT visit, t, name, data, pv FROM ' . cbv_own_t()['hit'] . " WHERE site IN ($in) AND t >= %d AND t < %d AND type = 2", array_merge( $sites, array( $from_ms, $to_ms ) ) ), ARRAY_A ) as $r ) {
		$d = json_decode( (string) $r['data'], true ); $d = is_array( $d ) ? $d : array();
		$x = (string) ( $d['url'] ?? ( $d['file'] ?? ( $d['form'] ?? ( $d['page'] ?? '' ) ) ) );
		$out[ $r['visit'] ][ $r['t'] . '|' . $r['name'] ] = array( $x, $r['pv'], $d );
	}
	return $out;
}
