<?php
/**
 * Links (yoursite/stats/q/name: counts clicks, then sends the visitor on), pixels (…/p/name.gif: counts views of an email or of a page
 * elsewhere), boards (saved pages of panels), and Google Search Console queries.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

define( 'CBV_MORE_VER', '2' ); // 2 = 4.0: campaigns, dates, archive, kinds of hits (columns added, nothing changed)
function cbv_more_t() { global $wpdb; return array( 'link' => $wpdb->prefix . 'cbv_link', 'lhit' => $wpdb->prefix . 'cbv_lhit' ); }
function cbv_more_install() {
	global $wpdb;
	$t = cbv_more_t(); $c = $wpdb->get_charset_collate();
	$wpdb->query( "CREATE TABLE IF NOT EXISTS {$t['link']} ( id int unsigned NOT NULL AUTO_INCREMENT, kind char(1) NOT NULL DEFAULT 'l', slug varchar(40) NOT NULL, name varchar(120) NOT NULL DEFAULT '', url varchar(1000) NOT NULL DEFAULT '',
	  created int unsigned NOT NULL DEFAULT 0, PRIMARY KEY (id), UNIQUE KEY slug (kind, slug) ) $c" );
	$wpdb->query( "CREATE TABLE IF NOT EXISTS {$t['lhit']} ( id bigint unsigned NOT NULL AUTO_INCREMENT, link int unsigned NOT NULL, t bigint NOT NULL, ip varchar(45) NOT NULL DEFAULT '', cc char(2) NOT NULL DEFAULT '', rg varchar(10) NOT NULL DEFAULT '',
	  ct varchar(80) NOT NULL DEFAULT '', browser varchar(30) NOT NULL DEFAULT '', os varchar(30) NOT NULL DEFAULT '', device varchar(10) NOT NULL DEFAULT '', rd varchar(190) NOT NULL DEFAULT '', PRIMARY KEY (id), KEY link_t (link, t) ) $c" );
	$add = function ( $table, $col, $def ) use ( $wpdb ) { if ( ! $wpdb->get_var( "SHOW COLUMNS FROM $table LIKE '$col'" ) ) $wpdb->query( "ALTER TABLE $table ADD COLUMN $col $def" ); };
	$add( $t['link'], 'camp', "varchar(80) NOT NULL DEFAULT ''" );     // campaign it belongs to
	$add( $t['link'], 'place', "varchar(80) NOT NULL DEFAULT ''" );    // where it is used: flyer, poster, ad, QR on the door …
	$add( $t['link'], 'utm', 'tinyint NOT NULL DEFAULT 0' );           // 1 = the campaign is added to the address by itself
	$add( $t['link'], 't_from', 'int unsigned NOT NULL DEFAULT 0' );   // works from / until (0 = always)
	$add( $t['link'], 't_to', 'int unsigned NOT NULL DEFAULT 0' );
	$add( $t['link'], 'alt', "varchar(1000) NOT NULL DEFAULT ''" );    // where it goes before and after that
	$add( $t['link'], 'arch', 'int unsigned NOT NULL DEFAULT 0' );     // put away on (0 = in use); it keeps working
	$add( $t['link'], 'qr', "varchar(300) NOT NULL DEFAULT ''" );      // look of its QR code (JSON, made in the app)
	$add( $t['lhit'], 'w', "varchar(8) NOT NULL DEFAULT ''" );         // '' or ok = looks like a person, bot = program, prev = link preview or mail scanner, gmail / apple / yahoo = that company's picture loader
	if ( ! $wpdb->get_var( "SHOW COLUMNS FROM {$t['lhit']} LIKE 'w'" ) ) return; // tried again next time
	update_option( 'cbv_more_ver', CBV_MORE_VER, false );
}

add_action( 'rest_api_init', function () {
	$r = function ( $route, $method, $cb ) { register_rest_route( 'cbv/v1', $route, array( 'methods' => $method, 'callback' => $cb, 'permission_callback' => 'cbv_can' ) ); };
	$r( '/links', 'GET', 'cbv_r_links' );
	$r( '/links', 'POST', 'cbv_r_links_save' );
	$r( '/linkstats', 'GET', 'cbv_r_linkstats' );
	$r( '/boards', 'GET', 'cbv_r_boards' );
	$r( '/boards', 'POST', 'cbv_r_boards_save' );
	$r( '/gsc', 'GET', 'cbv_r_gsc' );
} );
/* ---------- links + pixels ---------- */
function cbv_link_base() { return CBV_URL; }
/** kinds: l = short link (/q/), p = pixel (/p/….gif), r = shared replay, v = shared visitor log (the last two: share.php, address in url) */
function cbv_link_href( $r ) { return in_array( $r['kind'], array( 'r', 'v' ), true ) ? (string) $r['url'] : cbv_link_base() . ( 'p' === $r['kind'] ? '/p/' . $r['slug'] . '.gif' : '/q/' . $r['slug'] ); }
/** The address a link sends people to, with its campaign in it. Parameters already in the address are never changed. */
function cbv_link_target( $l ) {
	$u = (string) $l['url'];
	if ( empty( $l['utm'] ) || ! preg_match( '#^https?://#i', $u ) ) return $u;
	list( $b, $h ) = array_pad( explode( '#', $u, 2 ), 2, '' );
	parse_str( (string) parse_url( $b, PHP_URL_QUERY ), $has );
	$w = function ( $s ) { return trim( preg_replace( '/[^a-z0-9]+/', '-', strtolower( remove_accents( (string) $s ) ) ), '-' ); };
	$add = array( 'utm_source' => $w( $l['place'] ) ?: 'link', 'utm_medium' => preg_match( '/\b(qr|flyer|poster|sign|postcard|print)\b/i', $l['place'] ) ? 'qr' : 'link', 'utm_campaign' => $w( $l['camp'] ) ?: $w( $l['name'] ), 'utm_content' => $l['slug'] );
	$add = array_diff_key( $add, $has );
	return $b . ( $add ? ( false === strpos( $b, '?' ) ? '?' : '&' ) . http_build_query( $add ) : '' ) . ( '' !== $h ? '#' . $h : '' );
}
/** SQL: hits that look like a person. Old hits have no mark: programs were never written down then. */
function cbv_lhit_ok( $a = 'h' ) { return "( $a.w IN ('', 'ok') AND $a.browser <> 'gmail' )"; }
/** What people who came through links did on your websites: slug => [visits, active ms, measured visits, forms, gifts, amounts]. Works for links with their campaign in the address. */
function cbv_link_results( array $slugs, $from_ms, $to_ms ) {
	global $wpdb; $t = cbv_own_t(); $out = array(); $by = array();
	if ( ! $slugs ) return $out;
	foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT visit, query FROM {$t['hit']} WHERE type = 1 AND t >= %d AND t < %d AND query LIKE '%%utm\_content=%%'", $from_ms, $to_ms ), ARRAY_A ) as $r ) {
		parse_str( $r['query'], $q ); $s = is_string( $q['utm_content'] ?? null ) ? strtolower( $q['utm_content'] ) : '';
		if ( in_array( $s, $slugs, true ) && ! isset( $by[ $r['visit'] ] ) ) $by[ $r['visit'] ] = $s;
	}
	foreach ( $slugs as $s ) $out[ $s ] = array( 'visits' => 0, 'en' => 0, 'measured' => 0, 'forms' => 0, 'gifts' => 0, 'unverified' => 0, 'money' => array() );
	foreach ( $by as $v => $s ) $out[ $s ]['visits']++;
	foreach ( array_chunk( array_keys( $by ), 400 ) as $ch ) {
		$in = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT visit, SUM(en) en FROM {$t['pg']} WHERE visit IN ($in) GROUP BY visit", $ch ), ARRAY_A ) as $r ) { $out[ $by[ $r['visit'] ] ]['en'] += (int) $r['en']; $out[ $by[ $r['visit'] ] ]['measured']++; }
		$seen = array();
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT visit, data FROM {$t['hit']} WHERE visit IN ($in) AND type = 2 AND name = 'form'", $ch ), ARRAY_A ) as $r ) {
			$d = (array) json_decode( (string) $r['data'], true ); $k = $r['visit'] . '|' . ( $d['form'] ?? '' ); if ( cbv_form_tool( (string) ( $d['form'] ?? '' ) ) ) continue; // a calculator, not a form that was sent
			if ( ! isset( $seen[ $k ] ) ) { $seen[ $k ] = 1; $out[ $by[ $r['visit'] ] ]['forms']++; }
		}
	}
	foreach ( cbv_gifts_of( array_keys( $by ) ) as $g ) { // only gifts with a completed payment on record are counted
		$o = &$out[ $by[ $g['visit'] ] ];
		if ( 'ok' === $g['state'] ) { $o['gifts']++; if ( $g['amount'] ) $o['money'][ $g['cur'] ] = round( ( $o['money'][ $g['cur'] ] ?? 0 ) + $g['amount'], 2 ); }
		elseif ( 'unsure' === $g['state'] ) $o['unverified']++;
		unset( $o );
	}
	return $out;
}
function cbv_r_links() {
	global $wpdb;
	$t = cbv_more_t(); $ok = cbv_lhit_ok();
	$d7 = ( time() - 7 * DAY_IN_SECONDS ) * 1000;
	$rows = $wpdb->get_results( $wpdb->prepare( "SELECT l.id, l.kind, l.slug, l.name, l.url, l.created, l.camp, l.place, l.utm, l.t_from, l.t_to, l.alt, l.arch, l.qr, COALESCE(SUM($ok), 0) n, COUNT(DISTINCT IF($ok, h.ip, NULL)) u, COALESCE(SUM($ok AND h.t >= %d), 0) w, MAX(h.t) last,
		COUNT(h.id) raw, COALESCE(SUM(h.w = 'bot'), 0) bots, COALESCE(SUM(h.w = 'prev'), 0) prev, COALESCE(SUM(h.w = 'gmail' OR h.browser = 'gmail'), 0) gmail, COALESCE(SUM(h.w = 'apple'), 0) apple, COALESCE(SUM(h.w = 'yahoo'), 0) yahoo
		FROM {$t['link']} l LEFT JOIN {$t['lhit']} h ON h.link = l.id GROUP BY l.id ORDER BY l.created DESC", $d7 ), ARRAY_A );
	$slugs = array(); foreach ( $rows as $r ) if ( 'l' === $r['kind'] ) $slugs[] = $r['slug'];
	$res = cbv_link_results( $slugs, ( time() - 90 * DAY_IN_SECONDS ) * 1000, ( time() + 60 ) * 1000 );
	$now = time();
	foreach ( $rows as &$r ) {
		foreach ( array( 'id', 'created', 'n', 'u', 'w', 'utm', 't_from', 't_to', 'arch', 'raw', 'bots', 'prev', 'gmail', 'apple', 'yahoo' ) as $k ) $r[ $k ] = (int) $r[ $k ];
		$r['last'] = (int) $r['last']; $r['href'] = cbv_link_href( $r );
		if ( 'l' === $r['kind'] ) { $r['to'] = cbv_link_target( $r ); $r['res'] = $res[ $r['slug'] ] ?? null; $r['state'] = $r['t_from'] && $now < $r['t_from'] ? 'later' : ( $r['t_to'] && $now >= $r['t_to'] ? 'ended' : 'on' ); }
		if ( 'p' === $r['kind'] ) $r['n'] += $r['gmail'] + $r['apple'] + $r['yahoo']; // as before: pictures loaded, whoever loaded them; the parts are beside it
	}
	unset( $r );
	return array( 'rows' => $rows, 'base' => cbv_link_base(), 'results_days' => 90 );
}
function cbv_bare_host( $h ) { return preg_replace( '/^www\./', '', strtolower( (string) ( parse_url( (string) $h, PHP_URL_HOST ) ?: $h ) ) ); }
function cbv_r_links_save( WP_REST_Request $q ) {
	global $wpdb;
	$t  = cbv_more_t()['link'];
	$b  = (array) $q->get_json_params();
	$id = (int) ( $b['id'] ?? 0 );
	if ( 'delete' === ( $b['op'] ?? '' ) ) { $wpdb->delete( $t, array( 'id' => $id ) ); $wpdb->delete( cbv_more_t()['lhit'], array( 'link' => $id ) ); return array( 'ok' => 1 ); }
	if ( in_array( $b['op'] ?? '', array( 'archive', 'restore' ), true ) ) { $wpdb->update( $t, array( 'arch' => 'archive' === $b['op'] ? time() : 0 ), array( 'id' => $id ) ); return array( 'ok' => 1 ); }
	$old  = $id ? $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $t WHERE id = %d", $id ), ARRAY_A ) : null;
	if ( $id && ! $old ) return new WP_Error( 'none', 'Not found', array( 'status' => 404 ) );
	if ( $old ) $b += array( 'kind' => $old['kind'], 'name' => $old['name'], 'url' => $old['url'], 'slug' => $old['slug'] ); // an edit may send only what changed
	$kind = 'p' === ( $b['kind'] ?? 'l' ) ? 'p' : 'l';
	$name = substr( trim( sanitize_text_field( (string) ( $b['name'] ?? '' ) ) ), 0, 120 );
	$url  = 'l' === $kind ? esc_url_raw( trim( (string) ( $b['url'] ?? '' ) ), array( 'http', 'https' ) ) : '';
	$slug = strtolower( preg_replace( '/[^A-Za-z0-9_-]/', '', (string) ( $b['slug'] ?? '' ) ) );
	if ( '' === $name ) return new WP_Error( 'bad', 'Give it a name.', array( 'status' => 400 ) );
	if ( 'l' === $kind && ! $url ) return new WP_Error( 'bad', 'The address must start with https://', array( 'status' => 400 ) );
	if ( '' === $slug ) $slug = strtolower( wp_generate_password( 6, false, false ) );
	$slug = substr( $slug, 0, 40 );
	$dup  = (int) $wpdb->get_var( $wpdb->prepare( "SELECT id FROM $t WHERE kind = %s AND slug = %s", $kind, $slug ) );
	if ( $dup && $dup !== $id ) return new WP_Error( 'dup', 'That short name is already used. Pick another.', array( 'status' => 400 ) );
	$row = array( 'kind' => $kind, 'slug' => $slug, 'name' => $name, 'url' => $url );
	foreach ( array( 'camp', 'place' ) as $k ) if ( isset( $b[ $k ] ) ) $row[ $k ] = mb_substr( trim( sanitize_text_field( (string) $b[ $k ] ) ), 0, 80 );
	if ( isset( $b['utm'] ) ) $row['utm'] = empty( $b['utm'] ) ? 0 : 1; elseif ( ! $id && 'l' === $kind ) $row['utm'] = in_array( cbv_bare_host( $url ), array_map( 'cbv_bare_host', wp_list_pluck( cbv_sites_base(), 'host' ) ), true ) ? 1 : 0; // links to your own websites, unless told otherwise
	foreach ( array( 't_from', 't_to' ) as $k ) if ( isset( $b[ $k ] ) ) { // "2027-03-01T09:00" in the website's time, or empty
		$v = trim( (string) $b[ $k ] );
		try { $row[ $k ] = '' === $v ? 0 : ( ctype_digit( $v ) ? (int) $v : ( new DateTime( $v, cbv_tz() ) )->getTimestamp() ); } catch ( \Exception $x ) { return new WP_Error( 'bad', 'That date is not clear.', array( 'status' => 400 ) ); }
	}
	if ( ! empty( $row['t_from'] ) && ! empty( $row['t_to'] ) && $row['t_to'] <= $row['t_from'] ) return new WP_Error( 'bad', 'The end must be after the start.', array( 'status' => 400 ) );
	if ( isset( $b['alt'] ) ) $row['alt'] = esc_url_raw( trim( (string) $b['alt'] ), array( 'http', 'https' ) );
	if ( isset( $b['qr'] ) ) $row['qr'] = substr( (string) wp_json_encode( array_map( 'sanitize_text_field', array_filter( (array) $b['qr'], 'is_scalar' ) ) ), 0, 300 );
	$same = 'l' === $kind && empty( $b['anyway'] ) ? $wpdb->get_row( $wpdb->prepare( "SELECT id, name, slug FROM $t WHERE kind = 'l' AND arch = 0 AND url = %s AND camp = %s AND place = %s AND id <> %d LIMIT 1", $url, $row['camp'] ?? ( $old['camp'] ?? '' ), $row['place'] ?? ( $old['place'] ?? '' ), $id ), ARRAY_A ) : null;
	if ( $same && ! $id ) return new WP_Error( 'same', 'You already have a link to this address for the same campaign and place: “' . $same['name'] . '” (/q/' . $same['slug'] . ').', array( 'status' => 409, 'link' => $same ) ); // send again with anyway: 1 to make it all the same
	if ( $id ) $wpdb->update( $t, $row, array( 'id' => $id ) ); else { $row['created'] = time(); $wpdb->insert( $t, $row ); $id = (int) $wpdb->insert_id; }
	return array( 'ok' => 1, 'id' => $id );
}
function cbv_r_linkstats( WP_REST_Request $q ) {
	global $wpdb;
	$t  = cbv_more_t();
	$id = (int) $q['id'];
	$l  = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t['link']} WHERE id = %d", $id ), ARRAY_A );
	if ( ! $l ) return new WP_Error( 'none', 'Not found', array( 'status' => 404 ) );
	$td = cbv_today();
	$f  = cbv_ymd( $q['from'], ( new DateTime( $td, cbv_tz() ) )->modify( '-29 days' )->format( 'Y-m-d' ) );
	$e  = cbv_ymd( $q['to'], $td );
	$hits = $wpdb->get_results( $wpdb->prepare( "SELECT t, ip, cc, rg, ct, browser, os, device, rd, w FROM {$t['lhit']} WHERE link = %d AND t >= %d AND t < %d ORDER BY t DESC LIMIT 20000", $id, cbv_day_ms( $f )[0], cbv_day_ms( $e )[1] ), ARRAY_N );
	// who loaded it: as marked when it came, and for older ones by what is known about the address
	$by = array( 'raw' => count( $hits ), 'bot' => 0, 'prev' => 0, 'proxy' => 0, 'human' => 0, 'unknown' => 0 ); $keep = array(); $ip = array(); $net = array();
	foreach ( $hits as $h ) {
		$w = $h[9] ?: ( 'gmail' === $h[5] ? 'gmail' : '' ); $h[0] = (int) $h[0];
		if ( '' === $w || 'ok' === $w ) {
			if ( ! isset( $net[ $h[1] ] ) ) $net[ $h[1] ] = $h[1] && function_exists( 'cbv_push_skip_net' ) ? cbv_push_skip_net( cbv_asn_lookup( $h[1] )[1] ) : false;
			$w = $net[ $h[1] ] ? 'bot' : ( 'unknown' === $h[5] ? 'unknown' : 'human' );
		} elseif ( in_array( $w, array( 'gmail', 'apple', 'yahoo' ), true ) ) $w = 'proxy';
		$by[ $w ]++; $h[9] = $h[9] ?: ( 'gmail' === $h[5] ? 'gmail' : ( 'bot' === $w ? 'bot' : '' ) );
		if ( 'proxy' === $w ) { $h[2] = $h[3] = $h[4] = ''; } // the place of Google's or Apple's computer is not where the person is
		if ( in_array( $w, array( 'human', 'unknown' ), true ) ) $ip[ $h[1] ] = 1;
		if ( 'p' === $l['kind'] ? 'prev' !== $w && 'bot' !== $w : in_array( $w, array( 'human', 'unknown' ), true ) ) $keep[] = $h;
	}
	$l['href'] = cbv_link_href( $l );
	if ( 'l' === $l['kind'] ) $l['to'] = cbv_link_target( $l );
	return array( 'link' => $l, 'from' => $f, 'to' => $e, 'hits' => $keep, 'by' => $by, 'unique_ips' => count( $ip ), 'res' => 'l' === $l['kind'] ? ( cbv_link_results( array( $l['slug'] ), cbv_day_ms( $f )[0], cbv_day_ms( $e )[1] )[ $l['slug'] ] ?? null ) : null,
		'note' => 'p' === $l['kind'] ? 'A request is one loading of the picture, not one person and not proof that the message was read. Gmail loads it through Google’s computers; Apple Mail can load it by itself, also when nobody opened the message.' : 'Counted without programs, link previews and mail scanners that are known or run in data centers. Unique IPs are internet addresses, not people: a family can share one, and one phone can use several.' );
}

/* ---------- boards ---------- */
function cbv_boards() {
	$b = get_option( 'cbv_boards' );
	if ( is_array( $b ) ) return $b;
	$p = function ( $t, $s, $w = 1 ) { return array( 't' => $t, 's' => $s, 'w' => $w ); };
	return array( // what everybody starts with
		array( 'id' => 'b1', 'n' => 'Dashboard', 'r' => '7d', 'p' => array( $p( 'tiles', 'all', 2 ), $p( 'chart', 'all', 2 ), $p( 'pages', 'all' ), $p( 'sources', 'all' ), $p( 'countries', 'all' ), $p( 'devices', 'all' ) ) ),
		array( 'id' => 'b2', 'n' => 'Campaigns', 'r' => '30d', 'p' => array( $p( 'sources', 'all' ), $p( 'utm', 'all' ), $p( 'campaigns', 'all' ), $p( 'landing', 'all' ) ) ),
		array( 'id' => 'b3', 'n' => 'Events and conversions', 'r' => '30d', 'p' => array( $p( 'goals', 'all', 2 ), $p( 'events', 'all' ), $p( 'exits', 'all' ), $p( 'downloads', 'all' ) ) ),
	);
}
function cbv_r_boards() { return array( 'boards' => cbv_boards() ); }
function cbv_r_boards_save( WP_REST_Request $q ) {
	$in  = (array) ( $q->get_json_params()['boards'] ?? array() );
	$out = array();
	foreach ( array_slice( $in, 0, 40 ) as $b ) {
		if ( ! is_array( $b ) ) continue;
		$ps = array();
		foreach ( array_slice( (array) ( $b['p'] ?? array() ), 0, 30 ) as $x ) if ( is_array( $x ) ) $ps[] = array( 't' => preg_replace( '/[^a-z]/', '', (string) ( $x['t'] ?? '' ) ), 's' => preg_replace( '/[^a-z]/', '', (string) ( $x['s'] ?? 'all' ) ), 'w' => 2 === (int) ( $x['w'] ?? 1 ) ? 2 : 1 );
		$out[] = array( 'id' => preg_replace( '/[^A-Za-z0-9]/', '', (string) ( $b['id'] ?? '' ) ) ?: 'b' . wp_generate_password( 6, false, false ), 'n' => substr( sanitize_text_field( (string) ( $b['n'] ?? 'Board' ) ), 0, 60 ),
			'r' => preg_replace( '/[^a-z0-9]/', '', (string) ( $b['r'] ?? '7d' ) ), 'p' => $ps );
	}
	update_option( 'cbv_boards', $out, false );
	return array( 'ok' => 1, 'boards' => $out );
}

/* ---------- Google Search Console, through the Site Kit plugin if it is here and connected (this WordPress site only) ---------- */
/** The WordPress user whose Google sign-in Site Kit holds, 0 if none. */
function cbv_gsc_user() {
	global $wpdb;
	return (int) $wpdb->get_var( $wpdb->prepare( "SELECT user_id FROM {$wpdb->usermeta} WHERE meta_key = %s AND meta_value <> '' ORDER BY user_id LIMIT 1", $wpdb->get_blog_prefix() . 'googlesitekit_access_token' ) );
}
/** website => property: this WordPress site, as Site Kit has it. */
function cbv_gsc_props() {
	static $p = null;
	if ( null !== $p ) return $p;
	$p = array();
	if ( cbv_alone() || ! defined( 'GOOGLESITEKIT_PLUGIN_MAIN_FILE' ) || ! cbv_gsc_user() ) return $p;
	$o = get_option( 'googlesitekit_search-console_settings' );
	if ( is_array( $o ) && ! empty( $o['propertyID'] ) && cbv_home_site() ) $p[ cbv_home_site() ] = (string) $o['propertyID'];
	return $p;
}
/** Google's numbers for one property. Rows: [keys[], clicks, impressions, position]. Throws when Google does not answer. */
function cbv_gsc_query( $site, $f, $e, array $dims, $limit = 1000, array $filter = array() ) {
	static $svc = null;
	$was = get_current_user_id(); $uid = cbv_gsc_user(); wp_set_current_user( $uid );
	try {
		if ( ! $svc ) {
			$ctx = new \Google\Site_Kit\Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
			$c   = new \Google\Site_Kit\Core\Authentication\Clients\OAuth_Client( $ctx, new \Google\Site_Kit\Core\Storage\Options( $ctx ), new \Google\Site_Kit\Core\Storage\User_Options( $ctx, $uid ) );
			$c->get_access_token();
			$svc = new \Google\Site_Kit_Dependencies\Google\Service\SearchConsole( $c->get_client() );
		}
		$o = array( 'startDate' => $f, 'endDate' => $e, 'dimensions' => $dims, 'rowLimit' => $limit, 'dataState' => 'all' );
		if ( $filter ) $o['dimensionFilterGroups'] = array( array( 'filters' => array( array( 'dimension' => $filter[0], 'operator' => 'equals', 'expression' => $filter[1] ) ) ) );
		$r = $svc->searchanalytics->query( cbv_gsc_props()[ $site ], new \Google\Site_Kit_Dependencies\Google\Service\SearchConsole\SearchAnalyticsQueryRequest( $o ) )->getRows() ?: array();
	} finally { wp_set_current_user( $was ); }
	$out = array();
	foreach ( $r as $x ) $out[] = array( $x->getKeys(), (int) $x->getClicks(), (int) $x->getImpressions(), round( (float) $x->getPosition(), 1 ) );
	return $out;
}
/** Search Console for the app. As before: q and p. With &more=1 also the trend, devices and what changed against the period before.
 *  &query=… or &page=… : the history of that one, day by day. These are Google's totals; they cannot be tied to one visitor. */
function cbv_r_gsc( WP_REST_Request $q ) {
	if ( cbv_alone() ) return array( 'ok' => 0, 'why' => 'This version isn’t connected to Google Search Console, so the words people type into Google aren’t here. You can see them at search.google.com/search-console.' );
	$site = (string) $q['site'];
	if ( 'all' === $site || '' === $site ) $site = (string) array_key_first( cbv_gsc_props() );
	if ( ! cbv_gsc_props() ) return array( 'ok' => 0, 'why' => 'To see what people type into Google, install Google’s free “Site Kit” plugin and connect Search Console in it.' );
	if ( ! isset( cbv_gsc_props()[ $site ] ) ) return array( 'ok' => 0, 'why' => 'Google searches are shown for this WordPress site only. Pick it, or All sites, at the top.' );
	$td = cbv_today(); $e = min( $td, cbv_ymd( $q['to'], $td ) ); $f = min( $e, cbv_ymd( $q['from'], $e ) );
	$one = $q['query'] ? array( 'query', mb_substr( (string) $q['query'], 0, 200 ) ) : ( $q['page'] ? array( 'page', mb_substr( (string) $q['page'], 0, 800 ) ) : array() );
	$key = 'cbv_gs2_' . md5( wp_json_encode( array( $site, $f, $e, $one, (bool) $q['more'] ) ) );
	$c   = get_transient( $key );
	if ( is_array( $c ) ) return $c;
	try {
		if ( $one ) {
			$out = array( 'ok' => 1, 'from' => $f, 'to' => $e, 'of' => $one[1], 'd' => array_map( function ( $r ) { return array( $r[0][0], $r[1], $r[2], $r[3] ); }, cbv_gsc_query( $site, $f, $e, array( 'date' ), 500, $one ) ) );
			set_transient( $key, $out, 3 * HOUR_IN_SECONDS );
			return $out;
		}
		$flat = function ( $L ) { return array_map( function ( $r ) { return array( (string) $r[0][0], $r[1], $r[2], $r[3] ); }, $L ); };
		$out  = array( 'ok' => 1, 'site' => $site, 'from' => $f, 'to' => $e, 'q' => $flat( cbv_gsc_query( $site, $f, $e, array( 'query' ) ) ), 'p' => $flat( cbv_gsc_query( $site, $f, $e, array( 'page' ) ) ) );
		if ( $q['more'] ) {
			$n  = cbv_rd( $e ) - cbv_rd( $f ) + 1; $pe = cbv_ymd_add( $f, -1 ); $pf = cbv_ymd_add( $f, -$n );
			$pq = $flat( cbv_gsc_query( $site, $pf, $pe, array( 'query' ), 5000 ) ); $pp = $flat( cbv_gsc_query( $site, $pf, $pe, array( 'page' ), 5000 ) );
			$d  = cbv_gsc_query( $site, $f, $e, array( 'date' ), 500 ); $pd = cbv_gsc_query( $site, $pf, $pe, array( 'date' ), 500 );
			$sum = function ( $L ) { $c = array_sum( array_column( $L, 1 ) ); $i = array_sum( array_column( $L, 2 ) ); $p = 0; foreach ( $L as $r ) $p += $r[2] * $r[3]; return array( 'clicks' => $c, 'imp' => $i, 'ctr' => $i ? round( $c / $i * 100, 2 ) : null, 'pos' => $i ? round( $p / $i, 1 ) : null ); };
			$out += array( 'pfrom' => $pf, 'pto' => $pe, 'now' => $sum( $d ), 'prev' => $sum( $pd ), 'd' => $flat( $d ), 'pd' => $flat( $pd ), 'dev' => $flat( cbv_gsc_query( $site, $f, $e, array( 'device' ) ) ), 'pdev' => $flat( cbv_gsc_query( $site, $pf, $pe, array( 'device' ) ) ) );
			$out += cbv_gsc_changes( $out['q'], $pq, $out['p'], $pp );
			$out['note'] = 'Google’s own totals for this website, usually 2 to 3 days behind. Google leaves out rare searches, so the lists add up to less than the totals. A word here cannot be tied to one visitor.';
		}
	} catch ( \Throwable $x ) {
		return array( 'ok' => 0, 'why' => 'Search Console could not be read (' . mb_substr( $x->getMessage(), 0, 200 ) . ').' );
	}
	set_transient( $key, $out, 3 * HOUR_IN_SECONDS );
	return $out;
}
/** What changed. Rows: [name, clicks, impressions, position, clicks before, impressions before, position before|null]. */
function cbv_gsc_changes( $q, $pq, $p, $pp ) {
	$join = function ( $a, $b ) { $m = array(); foreach ( $b as $r ) $m[ $r[0] ] = $r; $o = array(); foreach ( $a as $r ) { $x = $m[ $r[0] ] ?? null; $o[] = array( $r[0], $r[1], $r[2], $r[3], $x ? $x[1] : 0, $x ? $x[2] : 0, $x ? $x[3] : null ); unset( $m[ $r[0] ] ); } foreach ( $m as $r ) $o[] = array( $r[0], 0, 0, null, $r[1], $r[2], $r[3] ); return $o; };
	$pick = function ( $L, $ok, $by ) { $L = array_values( array_filter( $L, $ok ) ); usort( $L, function ( $a, $b ) use ( $by ) { return $by( $b ) <=> $by( $a ); } ); return array_slice( $L, 0, 50 ); };
	$Q = $join( $q, $pq ); $P = $join( $p, $pp );
	return array(
		'losing'   => $pick( $P, function ( $r ) { return $r[4] >= 3 && $r[1] <= $r[4] * .7; }, function ( $r ) { return $r[4] - $r[1]; } ),                    // pages with 30% fewer clicks or worse
		'gaining'  => $pick( $P, function ( $r ) { return $r[1] >= 3 && $r[1] >= $r[4] * 1.3; }, function ( $r ) { return $r[1] - $r[4]; } ),
		'lowctr'   => $pick( $P, function ( $r ) { return $r[2] >= 100 && $r[1] / $r[2] < .01 && $r[3] && $r[3] <= 20; }, function ( $r ) { return $r[2]; } ),   // shown often on the first two pages of Google, clicked by fewer than 1 in 100
		'rising'   => $pick( $Q, function ( $r ) { return $r[5] >= 5 && $r[2] >= $r[5] * 1.5 && $r[2] - $r[5] >= 10; }, function ( $r ) { return $r[2] - $r[5]; } ),
		'emerging' => $pick( $Q, function ( $r ) { return ! $r[5] && $r[2] >= 10; }, function ( $r ) { return $r[2]; } ),                                        // searches that did not show you before
		'noclick'  => $pick( $Q, function ( $r ) { return $r[2] >= 30 && $r[1] / $r[2] < .01; }, function ( $r ) { return $r[2]; } ),
		'moved'    => $pick( $Q, function ( $r ) { return $r[2] >= 10 && $r[5] >= 10 && null !== $r[6] && abs( $r[3] - $r[6] ) >= 3; }, function ( $r ) { return abs( $r[3] - $r[6] ) * min( $r[2], 200 ); } ),
	);
}

/* ---------- opening a short link or a pixel (front.php) ---------- */
function cbv_link_open( $kind, $slug ) {
	global $wpdb;
	$t   = cbv_more_t();
	$row = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t['link']} WHERE kind = %s AND slug = %s", $kind, $slug ), ARRAY_A );
	if ( $row && 'GET' === ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) ) cbv_link_hit( $kind, (int) $row['id'] );
	if ( 'p' === $kind ) { header( 'Content-Type: image/gif' ); echo base64_decode( 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' ); exit; }
	if ( ! $row ) wp_die( 'This link does not exist.', 'Not found', array( 'response' => 404 ) );
	$now = time(); $early = ! empty( $row['t_from'] ) && $now < $row['t_from'];
	$to  = $early || ( ! empty( $row['t_to'] ) && $now >= $row['t_to'] ) ? (string) $row['alt'] : cbv_link_target( $row + array( 'utm' => 0 ) );
	if ( '' === $to ) wp_die( $early ? 'This link is not open yet.' : 'This link is no longer in use.', 'Link', array( 'response' => $early ? 404 : 410 ) );
	if ( ! preg_match( '#^https?://#i', $to ) ) wp_die( 'This link does not exist.', 'Not found', array( 'response' => 404 ) );
	wp_redirect( $to, 302, 'Chabad Stats' );
	exit;
}
/** Writes down one opening with what it looks like (column w); only people are in the main count. bot = names itself a program · prev = a link preview
 *  or a mail scanner looking at the link · gmail, apple, yahoo = that company loads the picture for the reader. */
function cbv_link_hit( $kind, $id ) {
	global $wpdb;
	$ua = substr( (string) ( $_SERVER['HTTP_USER_AGENT'] ?? '' ), 0, 400 ); $ip = cbv_ip_real();
	if ( in_array( $ip, (array) cbv_opt( 'skip_ips' ), true ) ) return;
	$w = 'ok';
	if ( preg_match( '/GoogleImageProxy/', $ua ) ) $w = 'gmail';
	elseif ( preg_match( '/YahooMailProxy/', $ua ) ) $w = 'yahoo';
	elseif ( 'p' === $kind && 'Mozilla/5.0' === trim( $ua ) ) $w = 'apple'; // Apple Mail's privacy loader calls itself just this
	elseif ( preg_match( '/facebookexternalhit|whatsapp|telegram|slack|discord|skype|twitterbot|linkedinbot|pinterest|preview|iframely|embedly|barracuda|proofpoint|mimecast|safelinks|urldefense|sophos|trendmicro|symantec|fireeye|forcepoint|link.?check/i', $ua ) || preg_match( '/prefetch|preview|prerender/i', ( $_SERVER['HTTP_SEC_PURPOSE'] ?? '' ) . ( $_SERVER['HTTP_PURPOSE'] ?? '' ) . ( $_SERVER['HTTP_X_MOZ'] ?? '' ) ) ) $w = 'prev';
	elseif ( '' === $ua || preg_match( '/bot\b|crawl|spider|slurp|headless|lighthouse|python|curl|wget|scrapy|go-http|okhttp|axios|monitor|uptime|scan|java\/|node-fetch|libwww/i', $ua ) ) $w = 'bot';
	list( $br, $os, $dv ) = cbv_device( $ua );
	if ( 'unknown' === $os ) $dv = '';
	list( $cc, $rg, $ct ) = cbv_where( $ip );
	$rd = substr( cbv_bare( parse_url( (string) ( $_SERVER['HTTP_REFERER'] ?? '' ), PHP_URL_HOST ) ), 0, 190 );
	$wpdb->insert( cbv_more_t()['lhit'], array( 'link' => $id, 't' => (int) round( microtime( true ) * 1000 ), 'ip' => $ip, 'cc' => $cc, 'rg' => $rg, 'ct' => $ct, 'browser' => $br, 'os' => $os, 'device' => $dv, 'rd' => $rd, 'w' => $w ) );
}
