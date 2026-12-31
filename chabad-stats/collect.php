<?php
/**
 * The collector: takes in page views, events, session replays and heatmap clicks from the tracker (t.js, recorder.js).
 * Two doors lead here, and the tracker uses whichever answers:
 *   c.php                         light: loads only WordPress's database part, not the theme or the plugins
 *   /wp-json/cbv/v1/c             the same through WordPress, for hosts that do not allow PHP files in the plugins folder to be opened
 * ?a=send = page view or event,  ?a=ping = how the page is being used (ping.php),  ?a=record = replay pieces and heatmap clicks.
 * Requests are sent as plain text, so a browser on one of your other sites needs no extra permission round.
 */
if ( ! defined( 'ABSPATH' ) ) exit;
require_once __DIR__ . '/ping.php';

/** Returns [answer, http status]. */
function cbv_collect( $act ) {
	global $wpdb;
	if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) || ! in_array( $act, array( 'send', 'record', 'ping' ), true ) ) return array( array( 'ok' => 0 ), 404 );
	$raw = file_get_contents( 'php://input', false, null, 0, 'record' === $act ? 1600000 : ( 'ping' === $act ? 64000 : 20000 ) );
	$b   = json_decode( (string) $raw, true );
	$pl  = is_array( $b ) && is_array( $b['payload'] ?? null ) ? $b['payload'] : null;
	$sites = cbv_sites_base();
	$site = '';
	if ( $pl ) foreach ( $sites as $k => $s ) if ( $s['id'] === (string) ( $pl['website'] ?? '' ) ) $site = (string) $k;
	if ( '' === $site ) return array( array( 'ok' => 0 ), 400 );
	// only your own pages may report: the page's address must be the site it claims to be
	$o  = (string) ( $_SERVER['HTTP_ORIGIN'] ?? '' ) ?: (string) ( $_SERVER['HTTP_REFERER'] ?? '' );
	if ( cbv_bare( parse_url( $o, PHP_URL_HOST ) ) !== cbv_bare( $sites[ $site ]['host'] ) ) return array( array( 'ok' => 0 ), 403 );

	$opt = cbv_opts();
	$ua  = substr( (string) ( $_SERVER['HTTP_USER_AGENT'] ?? '' ), 0, 400 );
	$ip  = cbv_ip_real();
	// crawlers that run a page's scripts are not visitors
	if ( '' === $ua || in_array( $ip, (array) $opt['skip_ips'], true ) || preg_match( '/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|preview|facebookexternalhit|whatsapp|python|curl|wget|scrapy|httpclient|okhttp|axios|go-http|phantom|puppeteer|playwright|googleother|google-inspectiontool|google-read-aloud|google-safety|feedfetcher|mediapartners|apis-google|externalagent|externalhit|ia_archiver|semrush|ahrefs/i', $ua ) )
		return array( array( 'ok' => 1, 'skip' => 1 ), 200 );

	$secret = (string) get_option( 'cbv_own_secret' );
	if ( '' === $secret ) return array( array( 'ok' => 0 ), 503 );
	$was = $wpdb->suppress_errors( true );
	$r = 'ping' === $act ? cbv_collect_ping( $site, $pl, $secret ) : ( 'record' === $act ? cbv_collect_record( $site, $b, $pl, $secret, $opt ) : cbv_collect_send( $site, $b, $pl, $secret, $opt, $ip, $ua ) );
	$wpdb->suppress_errors( $was );
	return $r;
}

function cbv_b64u( $s ) { return rtrim( strtr( base64_encode( $s ), '+/', '-_' ), '=' ); }
function cbv_uuid_of( $s ) { $h = md5( $s ); return substr( $h, 0, 8 ) . '-' . substr( $h, 8, 4 ) . '-5' . substr( $h, 13, 3 ) . '-a' . substr( $h, 17, 3 ) . '-' . substr( $h, 20, 12 ); }
/** The visit's key: given out with a page view, needed to add to that visit's recording. */
function cbv_key_make( $secret, $site, $visit ) { $p = cbv_b64u( json_encode( array( 'v' => $visit, 's' => $site, 't' => time() ) ) ); return $p . '.' . cbv_b64u( hash_hmac( 'sha256', $p, $secret, true ) ); }
function cbv_real_key( $secret, $visit ) { return hash_hmac( 'sha256', 'real' . $visit, $secret ); }
function cbv_key_read( $secret, $key ) {
	$x = explode( '.', (string) $key );
	if ( 2 !== count( $x ) || ! hash_equals( cbv_b64u( hash_hmac( 'sha256', $x[0], $secret, true ) ), $x[1] ) ) return null;
	$p = json_decode( (string) base64_decode( strtr( $x[0], '-_', '+/' ) ), true );
	return is_array( $p ) && ( $p['t'] ?? 0 ) > time() - 86400 ? $p : null;
}

/** What ping.php asks the database with: $run( sql with ? marks, args ) gives rows for a SELECT, the number of changed rows otherwise. */
function cbv_run() {
	return function ( $sql, array $args = array() ) {
		global $wpdb;
		foreach ( $args as $a ) $sql = preg_replace( '/\?/', is_int( $a ) ? '%d' : '%s', $sql, 1 );
		if ( $args ) $sql = $wpdb->prepare( $sql, $args );
		return 0 === strpos( ltrim( $sql ), 'SELECT' ) ? (array) $wpdb->get_results( $sql, ARRAY_A ) : (int) $wpdb->query( $sql );
	};
}
/** The answer carries a key when the visit just turned out to be a real one: the tracker then asks WordPress to make its notification (cbv_push_real in push.php). */
function cbv_real_answer( $secret, $visit, $yes ) { return array( array( 'ok' => 1 ) + ( $yes ? array( 'real' => array( 'v' => $visit, 'k' => cbv_real_key( $secret, $visit ) ) ) : array() ), 200 ); }

/* ---------- how a page is being used ---------- */
function cbv_collect_ping( $site, $pl, $secret ) {
	global $wpdb;
	return cbv_real_answer( $secret, cbv_uuid( $pl['visit'] ?? '' ), cbv_ping_store( $site, $pl, $wpdb->prefix, cbv_run() ) );
}

/* ---------- replay pieces + heatmap ---------- */
function cbv_collect_record( $site, $b, $pl, $secret, $opt ) {
	global $wpdb;
	$t  = cbv_own_t();
	$tk = cbv_key_read( $secret, $b['key'] ?? '' );
	if ( ! $tk || $tk['s'] !== $site || ! cbv_uuid( $tk['v'] ) ) return array( array( 'ok' => 0 ), 401 );
	$visit = $tk['v'];
	$now   = (int) round( microtime( true ) * 1000 );
	$ev    = is_array( $pl['events'] ?? null ) ? $pl['events'] : array();
	if ( ! $ev ) return array( array( 'ok' => 1 ), 200 );
	if ( 'heatmap' === ( $b['type'] ?? '' ) ) {
		if ( ! $opt['heat'] ) return array( array( 'ok' => 1 ), 200 );
		foreach ( array_slice( $ev, 0, 60 ) as $e ) {
			$kind = 'click' === ( $e['type'] ?? '' ) ? 1 : ( 'scroll' === ( $e['type'] ?? '' ) ? 2 : 0 );
			if ( ! $kind ) continue;
			$i = function ( $k ) use ( $e ) { return max( 0, min( 1000000, (int) ( $e[ $k ] ?? 0 ) ) ); };
			$wpdb->query( $wpdb->prepare( "INSERT INTO {$t['heat']} (site, visit, t, kind, path, x, y, px, py, pw, ph, vw, vh, pct) VALUES (%s,%s,%d,%d,%s,%d,%d,%d,%d,%d,%d,%d,%d,%d)",
				$site, $visit, (int) ( $e['timestamp'] ?? $now ), $kind, cbv_cut( (string) parse_url( (string) ( $e['url'] ?? '' ), PHP_URL_PATH ), 500 ), $i( 'x' ), $i( 'y' ), $i( 'pageX' ), $i( 'pageY' ), $i( 'pageW' ), $i( 'pageH' ), $i( 'viewportW' ), $i( 'viewportH' ), min( 100, $i( 'scrollPct' ) ) ) );
		}
		return array( array( 'ok' => 1 ), 200 );
	}
	// replay: one gzip block per piece, added to the visit's file (the player reads the blocks in order)
	if ( ! $opt['replay'] ) return array( array( 'ok' => 1 ), 200 );
	$row = $wpdb->get_row( $wpdb->prepare( "SELECT rp_t0, rp_bytes FROM {$t['sess']} WHERE visit = %s", $visit ), ARRAY_A );
	if ( ! $row ) return array( array( 'ok' => 0 ), 409 );
	if ( (int) $row['rp_bytes'] > 30 * 1024 * 1024 ) return array( array( 'ok' => 1, 'full' => 1 ), 200 );
	$t0 = PHP_INT_MAX; $t1 = 0; $acts = 0;
	foreach ( $ev as $e ) if ( 3 === ( $e['type'] ?? 0 ) && in_array( $e['data']['source'] ?? 0, array( 1, 2, 3, 5, 6, 12 ), true ) ) $acts++; // mouse, tap, scroll, typing, finger, drag
	foreach ( $ev as $e ) { $ts = (int) ( $e['timestamp'] ?? 0 ); if ( $ts > 1e12 ) { $t0 = min( $t0, $ts ); $t1 = max( $t1, $ts ); } }
	if ( ! $t1 ) return array( array( 'ok' => 1 ), 200 );
	$dir = CBV_DATA . '/replays/' . $site . '/' . gmdate( 'Y-m', (int) ( $now / 1000 ) );
	if ( ! is_dir( $dir ) ) @mkdir( $dir, 0700, true );
	/* One line of the file = one piece from one page in one tab. Every event carries tb (first 8 of the tab id), and the line's second event says
	   which tab, page view and address: { type: 5, data: { tag: 'cbs:at', payload: { tab, pv, path } } }. Older recordings do not have them. */
	$h16 = function ( $k ) use ( $pl ) { return is_string( $pl[ $k ] ?? null ) && preg_match( '/^[0-9a-f]{16}$/', $pl[ $k ] ) ? $pl[ $k ] : ''; };
	if ( '' !== $h16( 'tab' ) ) {
		$tb = substr( $h16( 'tab' ), 0, 8 );
		foreach ( $ev as $j => $e ) if ( is_array( $e ) ) $ev[ $j ]['tb'] = $tb;
		array_splice( $ev, 1, 0, array( array( 'type' => 5, 'timestamp' => $t0, 'tb' => $tb, 'data' => array( 'tag' => 'cbs:at', 'payload' => array( 'tab' => $h16( 'tab' ), 'pv' => $h16( 'pv' ), 'path' => cbv_cut( (string) parse_url( (string) ( $pl['url'] ?? '' ), PHP_URL_PATH ), 500 ) ) ) ) ) );
	}
	$gz = gzencode( json_encode( $ev, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE ) . "\n", 6 );
	if ( false === @file_put_contents( "$dir/$visit.jsonl.gz", $gz, FILE_APPEND | LOCK_EX ) ) return array( array( 'ok' => 0 ), 500 );
	$from = min( (int) $row['rp_t0'] ?: $t0, $t0 );
	$wpdb->query( $wpdb->prepare( "UPDATE {$t['sess']} SET rp_t0 = %d, rp_ms = GREATEST(rp_ms, %d), rp_bytes = rp_bytes + %d WHERE visit = %s", $from, max( 0, $t1 - $from ), strlen( $gz ), $visit ) );
	// a real visit: at least 5 seconds of recording with signs of a person. Bots that stay longer make one scroll at most and leave
	if ( $acts ) $wpdb->query( $wpdb->prepare( "UPDATE {$t['sess']} SET rp_acts = rp_acts + %d WHERE visit = %s", $acts, $visit ) );
	$rule = 'rp_ms >= 5000 AND ( rp_acts >= 2 OR views >= 2 OR ( rp_acts >= 1 AND rp_ms >= 30000 ) )';
	$wpdb->query( $wpdb->prepare( "UPDATE {$t['sess']} SET person = 1 WHERE visit = %s AND person = 0 AND $rule", $visit ) );
	$new = $wpdb->query( $wpdb->prepare( "UPDATE {$t['sess']} SET told = 1 WHERE visit = %s AND told = 0 AND $rule", $visit ) );
	return cbv_real_answer( $secret, $visit, 1 === $new );
}

/* ---------- page view / event ---------- */
function cbv_collect_send( $site, $b, $pl, $secret, $opt, $ip, $ua ) {
	global $wpdb;
	$t     = cbv_own_t();
	$now   = (int) round( microtime( true ) * 1000 );
	$vid   = cbv_vid( $pl['vid'] ?? '' );
	$sess  = cbv_uuid_of( $site . '|' . ( $vid ?: $ip . '|' . $ua . '|' . gmdate( 'Y-m' ) ) );
	$visit = cbv_uuid( $pl['visit'] ?? '' ) ?: cbv_uuid_of( $sess . '|' . floor( time() / 1800 ) );
	$at    = $wpdb->get_var( $wpdb->prepare( "SELECT site FROM {$t['sess']} WHERE visit = %s", $visit ) );
	if ( $at && $at !== $site ) $visit = cbv_uuid_of( $sess . '|' . floor( time() / 1800 ) ); // a visit of another of your sites is not added to
	$name  = cbv_cut( preg_replace( '/[^\w .:\/-]/u', '', (string) ( $pl['name'] ?? '' ) ), 60 );
	$url   = (string) ( $pl['url'] ?? '/' );
	$up    = cbv_cut( (string) parse_url( $url, PHP_URL_PATH ) ?: '/', 500 );
	$uq    = cbv_cut( cbv_clean_query( (string) parse_url( $url, PHP_URL_QUERY ) ), 500 );
	$ref   = (string) ( $pl['referrer'] ?? '' );
	$rd = ''; $rp = ''; $rq = '';
	if ( preg_match( '#^https?://#i', $ref ) ) {
		$rd = cbv_cut( cbv_bare( parse_url( $ref, PHP_URL_HOST ) ), 190 );
		$rp = cbv_cut( (string) parse_url( $ref, PHP_URL_PATH ), 500 );
		$rq = cbv_cut( cbv_clean_query( (string) parse_url( $ref, PHP_URL_QUERY ) ), 500 );
	}
	$title = cbv_cut( (string) ( $pl['title'] ?? '' ), 300 );
	$d     = is_array( $pl['data'] ?? null ) ? $pl['data'] : array();
	unset( $d['via'] ); // only this server may say that it reported a gift
	if ( 0 === strpos( $name, 'donation' ) ) $d = array( 'via' => 'browser' ) + $d;
	$data  = $d ? cbv_cut( json_encode( $d, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ), 2000 ) : '';
	$view  = '' === $name ? 1 : 0;
	$pv    = is_string( $pl['pv'] ?? null ) && preg_match( '/^[0-9a-f]{16}$/', $pl['pv'] ) ? $pl['pv'] : '';
	if ( ! $view && cbv_event_seen( $visit, $name, $d, $wpdb->prefix, cbv_run(), $now ) ) return array( array( 'ok' => 1, 'dup' => 1 ), 200 );
	list( $br, $os, $dv, $screen ) = cbv_device( $ua, (string) ( $pl['screen'] ?? '' ) );
	$lang  = cbv_cut( preg_replace( '/[^A-Za-z0-9-]/', '', (string) ( $pl['language'] ?? '' ) ), 12 );
	list( $cc, $rg, $ct ) = cbv_where( $ip );
	$ok = $wpdb->query( $wpdb->prepare( "INSERT INTO {$t['sess']} (visit, site, sess, vid, t0, t1, views, browser, os, device, screen, lang, cc, rg, ct, ip) VALUES (%s,%s,%s,%s,%d,%d,%d,%s,%s,%s,%s,%s,%s,%s,%s,%s)
		ON DUPLICATE KEY UPDATE t1 = VALUES(t1), views = views + VALUES(views)", $visit, $site, $sess, $vid, $now, $now, $view, $br, $os, $dv, $screen, $lang, $cc, $rg, $ct, $ip ) );
	$row = array( 'site' => $site, 'sess' => $sess, 'visit' => $visit, 't' => $now, 'type' => $view ? 1 : 2, 'path' => $up, 'query' => $uq, 'title' => $title, 'rd' => $rd, 'rp' => $rp, 'rq' => $rq, 'name' => $name, 'data' => $data );
	$ok2 = $wpdb->insert( $t['hit'], $row + array( 'pv' => $pv ) );
	if ( false === $ok2 ) $ok2 = $wpdb->insert( $t['hit'], $row ); // the files are newer than the tables for a moment, right after an update
	// opened from another of your sites: the link itself carried the earlier visit's id. Kept only when that visit really exists, on another site, within the last 30 minutes
	$prev = $view ? cbv_uuid( $pl['prev'] ?? '' ) : '';
	if ( $prev && $prev !== $visit ) cbv_run()( "UPDATE {$t['sess']} a JOIN {$t['sess']} b ON b.visit = ? AND b.site <> a.site AND b.t0 <= a.t0 AND b.t1 > ? SET a.prev = b.visit WHERE a.visit = ? AND a.prev = ''", array( $prev, $now - 1800000, $visit ) );
	if ( ! $opt['replay'] && $view && '' === $pv ) $wpdb->query( $wpdb->prepare( "UPDATE {$t['sess']} SET person = 1 WHERE visit = %s AND person = 0", $visit ) ); // an older copy of the tracker, and nothing is recorded: nothing to judge by
	if ( false === $ok || false === $ok2 ) return array( array( 'ok' => 0 ), 500 );
	$more = array();
	if ( $view ) { // the tracker learns with the answer to a page view: parts of pages you named under Success points, and your other sites (a link to them carries this visit along)
		$su = array_values( (array) ( ( (array) get_option( 'cbv_success', array() ) )[ $site ] ?? array() ) );
		if ( $su ) $more['su'] = $su;
		$hosts = array(); foreach ( cbv_sites_base() as $k => $x ) if ( $k !== $site ) $hosts[] = cbv_bare( $x['host'] );
		if ( $hosts ) $more['own'] = $hosts;
	}
	return array( $more + array( 'ok' => 1, 'key' => cbv_key_make( $secret, $site, $visit ), 'sessionId' => $sess, 'visitId' => $visit,
		'rec' => array( 'replay' => (int) $opt['replay'], 'heat' => (int) $opt['heat'], 'mask' => $opt['inputs'], 'block' => (string) $opt['block'] ) ), 200 );
}

/** Browser, system, device and screen, named the way the app knows them. */
function cbv_device( $ua, $screen = '' ) {
	$br = 'unknown';
	foreach ( array( 'gmail' => '/GoogleImageProxy/', 'edge-ios' => '/EdgiOS\//', 'edge-chromium' => '/Edg[A]?\//', 'samsung' => '/SamsungBrowser\//', 'opera' => '/OPR\/|Opera/', 'facebook' => '/FBAN|FBAV|FB_IAB/', 'instagram' => '/Instagram/',
		'crios' => '/CriOS\//', 'fxios' => '/FxiOS\//', 'duckduckgo' => '/DuckDuckGo\//', 'firefox' => '/Firefox\//', 'chromium-webview' => '/; wv\).*Chrome\//', 'chrome' => '/Chrome\//',
		'ios' => '/(iPhone|iPad|iPod).*Version\/[\d.]+.*Safari/', 'ios-webview' => '/(iPhone|iPad|iPod).*AppleWebKit/', 'safari' => '/Safari\//' ) as $k => $re ) if ( preg_match( $re, $ua ) ) { $br = $k; break; }
	$os = 'unknown';
	foreach ( array( 'iOS' => '/iPhone|iPad|iPod/', 'Android OS' => '/Android/', 'Windows 10' => '/Windows NT 10/', 'Windows' => '/Windows/', 'Chrome OS' => '/CrOS/', 'Mac OS' => '/Macintosh|Mac OS X/', 'Linux' => '/Linux/' ) as $k => $re ) if ( preg_match( $re, $ua ) ) { $os = $k; break; }
	$screen = preg_match( '/^\d{2,5}x\d{2,5}$/', $screen ) ? $screen : '';
	$sw = (int) $screen;
	if ( in_array( $os, array( 'Windows 10', 'Windows', 'Mac OS', 'Linux', 'Chrome OS' ), true ) ) $dv = ( 'Chrome OS' === $os || ( $sw && $sw < 1920 ) ) ? 'laptop' : 'desktop';
	elseif ( in_array( $os, array( 'iOS', 'Android OS' ), true ) ) $dv = ( $sw > 479 || preg_match( '/iPad|Tablet/', $ua ) ) ? 'tablet' : 'mobile';
	else $dv = $sw >= 1920 ? 'desktop' : ( $sw >= 1024 ? 'laptop' : ( $sw >= 767 ? 'tablet' : ( $sw ? 'mobile' : 'desktop' ) ) );
	return array( $br, $os, $dv, $screen );
}
