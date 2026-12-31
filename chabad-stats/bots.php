<?php
/**
 * Bots: the tracker does not count crawlers, so WordPress counts them itself when they ask for a page (this WordPress site only).
 * Daily totals: <data folder>/bots/<site>/<Y-m-d>.json.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_bot_list() {
	return array(
		'Googlebot' => 'Googlebot', 'Google-InspectionTool' => 'Google Inspection Tool', 'GoogleOther' => 'GoogleOther', 'AdsBot-Google' => 'Google AdsBot', 'Mediapartners-Google' => 'Google AdSense',
		'Storebot-Google' => 'Google StoreBot', 'Google-Read-Aloud' => 'Google Read Aloud', 'FeedFetcher-Google' => 'Google Feedfetcher', 'Google-Safety' => 'Google Safety',
		'bingbot' => 'Bingbot', 'BingPreview' => 'Bing Preview', 'adidxbot' => 'Bing Ads',
		'GPTBot' => 'GPTBot (OpenAI)', 'ChatGPT-User' => 'ChatGPT-User', 'OAI-SearchBot' => 'OAI-SearchBot (ChatGPT search)',
		'ClaudeBot' => 'ClaudeBot', 'Claude-User' => 'Claude-User', 'Claude-SearchBot' => 'Claude-SearchBot', 'anthropic-ai' => 'Anthropic',
		'PerplexityBot' => 'PerplexityBot', 'Perplexity-User' => 'Perplexity-User', 'Applebot' => 'Applebot', 'Amazonbot' => 'Amazonbot', 'Bytespider' => 'Bytespider (TikTok)',
		'meta-externalagent' => 'Meta AI crawler', 'meta-webindexer' => 'Meta web indexer', 'Bravebot' => 'Brave Search', 'ExaSearchBot' => 'Exa search', 'meta-externalfetcher' => 'Meta fetcher', 'facebookexternalhit' => 'Facebook preview', 'facebookcatalog' => 'Facebook catalog',
		'AhrefsBot' => 'AhrefsBot', 'AhrefsSiteAudit' => 'Ahrefs Site Audit', 'SemrushBot' => 'SemrushBot', 'SiteAuditBot' => 'Semrush Site Audit', 'MJ12bot' => 'Majestic', 'DotBot' => 'Moz DotBot', 'rogerbot' => 'Moz',
		'DataForSeoBot' => 'DataForSEO', 'Barkrowler' => 'Babbar', 'serpstatbot' => 'Serpstat', 'BLEXBot' => 'BLEXBot',
		'YandexBot' => 'YandexBot', 'YandexImages' => 'Yandex Images', 'Baiduspider' => 'Baidu', 'DuckDuckBot' => 'DuckDuckBot', 'DuckAssistBot' => 'DuckAssist', 'PetalBot' => 'PetalBot (Huawei)', 'SeznamBot' => 'Seznam', 'Sogou' => 'Sogou', 'YisouSpider' => 'Yisou',
		'CCBot' => 'Common Crawl', 'Timpibot' => 'Timpi', 'ImagesiftBot' => 'ImageSift', 'Diffbot' => 'Diffbot', 'cohere-ai' => 'Cohere', 'MistralAI' => 'Mistral', 'YouBot' => 'You.com',
		'Twitterbot' => 'Twitter/X preview', 'LinkedInBot' => 'LinkedIn preview', 'Slackbot' => 'Slack preview', 'Discordbot' => 'Discord preview', 'WhatsApp' => 'WhatsApp preview', 'TelegramBot' => 'Telegram preview', 'Pinterestbot' => 'Pinterest', 'redditbot' => 'Reddit preview', 'Iframely' => 'Iframely', 'Embedly' => 'Embedly',
		'archive.org_bot' => 'Internet Archive', 'ia_archiver' => 'Internet Archive', 'UptimeRobot' => 'UptimeRobot', 'Pingdom' => 'Pingdom', 'Jetpack' => 'Jetpack', 'WordPress/' => 'WordPress',
		'Wordfence' => 'Wordfence', 'Lighthouse' => 'Lighthouse / PageSpeed', 'Chrome-Lighthouse' => 'Lighthouse / PageSpeed', 'HeadlessChrome' => 'Headless Chrome', 'python-requests' => 'Python script', 'python-httpx' => 'Python script', 'aiohttp' => 'Python script',
		'curl/' => 'curl', 'Wget' => 'Wget', 'Go-http-client' => 'Go script', 'okhttp' => 'Java/Android script', 'Java/' => 'Java script', 'node-fetch' => 'Node script', 'axios' => 'Node script', 'Scrapy' => 'Scrapy',
	);
}
function cbv_bot_name( $ua ) {
	static $re = null, $names = null;
	if ( null === $re ) {
		$names = cbv_bot_list();
		$re    = '/' . implode( '|', array_map( function ( $k ) { return preg_quote( $k, '/' ); }, array_keys( $names ) ) ) . '/i';
	}
	if ( '' === $ua || '-' === $ua ) return 'No user agent';
	if ( preg_match( $re, $ua, $m ) ) {
		foreach ( $names as $k => $n ) if ( 0 === strcasecmp( $k, $m[0] ) ) return $n;
		return $m[0];
	}
	if ( preg_match( '/bot\b|crawler|spider|crawl|fetcher|scanner|monitor|preview|validator/i', $ua ) ) {
		if ( preg_match( '/compatible;\s*([A-Za-z][\w.-]{2,40})/', $ua, $m ) ) return $m[1];
		return preg_match( '/([A-Za-z][\w.-]*(?:bot|crawler|spider|fetcher|scanner|indexer))/i', $ua, $m ) && strlen( $m[1] ) > 7 ? $m[1] : 'Other bot';
	}
	return '';
}

/** What kind of program it is. */
function cbv_bot_kinds() { return array( 'search' => 'Search engines', 'ai' => 'AI crawlers', 'social' => 'Link previews', 'seo' => 'SEO tools', 'monitor' => 'Monitoring and speed tests', 'scan' => 'Security scanners', 'script' => 'Scripts', 'other' => 'Unknown automation' ); }
function cbv_bot_kind( $name ) {
	static $m = null;
	if ( null === $m ) {
		$m = array();
		foreach ( array(
			'search'  => 'Googlebot|Google Inspection Tool|Google AdsBot|Google AdSense|Google StoreBot|Google Feedfetcher|Google Read Aloud|Google Safety|GoogleOther|Bingbot|Bing Preview|Bing Ads|Applebot|YandexBot|Yandex Images|Baidu|DuckDuckBot|PetalBot (Huawei)|Seznam|Sogou|Yisou|Brave Search|Amazonbot|Internet Archive',
			'ai'      => 'GPTBot (OpenAI)|ChatGPT-User|OAI-SearchBot (ChatGPT search)|ClaudeBot|Claude-User|Claude-SearchBot|Anthropic|PerplexityBot|Perplexity-User|Bytespider (TikTok)|Meta AI crawler|Meta web indexer|Meta fetcher|DuckAssist|Common Crawl|Timpi|ImageSift|Diffbot|Cohere|Mistral|You.com|Exa search',
			'social'  => 'Facebook preview|Facebook catalog|Twitter/X preview|LinkedIn preview|Slack preview|Discord preview|WhatsApp preview|Telegram preview|Pinterest|Reddit preview|Iframely|Embedly',
			'seo'     => 'AhrefsBot|Ahrefs Site Audit|SemrushBot|Semrush Site Audit|Majestic|Moz DotBot|Moz|DataForSEO|Babbar|Serpstat|BLEXBot',
			'monitor' => 'UptimeRobot|Pingdom|Jetpack|WordPress|Lighthouse / PageSpeed',
			'scan'    => 'Wordfence', 'script' => 'Headless Chrome|Python script|curl|Wget|Go script|Java/Android script|Java script|Node script|Scrapy|No user agent' ) as $k => $L ) foreach ( explode( '|', $L ) as $n ) $m[ $n ] = $k;
	}
	if ( isset( $m[ $name ] ) ) return $m[ $name ];
	if ( preg_match( '/censys|shodan|zgrab|nuclei|nikto|nmap|masscan|expanse|palo|internet-?measurement|scan|secur|qualys|nessus|acunetix/i', $name ) ) return 'scan';
	if ( preg_match( '/seo|serp|backlink|siteaudit|screaming/i', $name ) ) return 'seo';
	if ( preg_match( '/monitor|uptime|check|status/i', $name ) ) return 'monitor';
	return 'other';
}

/* ---------- is it really them? ----------
   Anybody can call a program "Googlebot". The big ones publish a way to check the address: a name for it that leads back to the same address
   (Google, Bing, Apple, Yandex, Baidu, Seznam, Petal) or a list of addresses (OpenAI, Perplexity). Answers are kept for 30 days.
   Checked once an hour, never while a page is being served. When only Cloudflare's address is known, nothing can be checked, and the report says so. */
function cbv_bot_proof( $name ) {
	static $dns = array( 'Googlebot' => 'googlebot.com|google.com', 'Google Inspection Tool' => 'googlebot.com|google.com', 'GoogleOther' => 'googlebot.com|google.com', 'Google AdsBot' => 'googlebot.com|google.com', 'Bingbot' => 'search.msn.com', 'Bing Preview' => 'search.msn.com', 'Applebot' => 'applebot.apple.com', 'YandexBot' => 'yandex.ru|yandex.net|yandex.com', 'Yandex Images' => 'yandex.ru|yandex.net|yandex.com', 'Baidu' => 'baidu.com|baidu.jp', 'Seznam' => 'seznam.cz', 'PetalBot (Huawei)' => 'petalsearch.com' );
	static $list = array( 'GPTBot (OpenAI)' => 'https://openai.com/gptbot.json', 'ChatGPT-User' => 'https://openai.com/chatgpt-user.json', 'OAI-SearchBot (ChatGPT search)' => 'https://openai.com/searchbot.json', 'PerplexityBot' => 'https://www.perplexity.com/perplexitybot.json', 'Perplexity-User' => 'https://www.perplexity.com/perplexity-user.json' );
	return isset( $dns[ $name ] ) ? array( 'dns', explode( '|', $dns[ $name ] ) ) : ( isset( $list[ $name ] ) ? array( 'list', $list[ $name ] ) : null );
}
/** yes | no | hidden (behind Cloudflare) | none (this program publishes no way to check) | later (asked again at the next reading) */
function cbv_bot_verify( $name, $ip, &$left ) {
	static $kept = null, $lists = array();
	$p = cbv_bot_proof( $name ); if ( ! $p ) return 'none';
	if ( cbv_ip_cloudflare( $ip ) ) return 'hidden';
	if ( ! filter_var( $ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE ) ) return 'no';
	if ( null === $kept ) { $kept = get_option( 'cbv_bot_ips' ); $kept = is_array( $kept ) ? $kept : array(); }
	$k = $name . '|' . $ip;
	if ( isset( $kept[ $k ] ) && $kept[ $k ][1] > time() - 30 * DAY_IN_SECONDS ) return $kept[ $k ][0];
	if ( $left <= 0 ) return 'later';
	$left--;
	if ( 'list' === $p[0] ) {
		if ( ! isset( $lists[ $name ] ) ) {
			$t = 'cbv_botl_' . md5( $p[1] ); $j = get_transient( $t );
			if ( ! is_array( $j ) ) {
				$r = wp_remote_get( $p[1], array( 'timeout' => 8 ) ); $b = is_wp_error( $r ) || 200 !== (int) wp_remote_retrieve_response_code( $r ) ? null : json_decode( wp_remote_retrieve_body( $r ), true ); $j = array();
				foreach ( (array) ( $b['prefixes'] ?? array() ) as $x ) { $c = $x['ipv4Prefix'] ?? ( $x['ipv6Prefix'] ?? '' ); if ( $c ) $j[] = $c; }
				set_transient( $t, $j, $j ? 7 * DAY_IN_SECONDS : HOUR_IN_SECONDS );
			}
			$lists[ $name ] = $j;
		}
		if ( ! $lists[ $name ] ) return 'later'; // the list did not come: no verdict
		$v = 'no'; foreach ( $lists[ $name ] as $c ) if ( cbv_ip_in( $ip, $c ) ) { $v = 'yes'; break; }
	} else {
		$h = strtolower( rtrim( (string) @gethostbyaddr( $ip ), '.' ) ); $v = 'no';
		if ( $h && $h !== $ip ) foreach ( $p[1] as $d ) if ( substr( $h, -strlen( $d ) - 1 ) === '.' . $d ) {
			$a = array(); foreach ( (array) @dns_get_record( $h, false !== strpos( $ip, ':' ) ? DNS_AAAA : DNS_A ) as $x ) $a[] = @inet_pton( $x['ip'] ?? ( $x['ipv6'] ?? '' ) );
			if ( in_array( @inet_pton( $ip ), $a, true ) ) $v = 'yes';
		}
	}
	$kept[ $k ] = array( $v, time() );
	update_option( 'cbv_bot_ips', array_slice( $kept, -3000, null, true ), false );
	return $v;
}

/** Count a page asked for by a bot. Pages answered by a cache (a caching plugin, Cloudflare) never reach WordPress and are not counted. */
add_action( 'template_redirect', function () {
	$site = cbv_site_of_origin( home_url() );
	if ( '' === $site || 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) || is_user_logged_in() ) return;
	$bot = cbv_bot_name( substr( (string) ( $_SERVER['HTTP_USER_AGENT'] ?? '' ), 0, 400 ) );
	if ( '' === $bot ) return;
	add_action( 'shutdown', function () use ( $site, $bot ) { cbv_bot_note( $site, $bot, (int) http_response_code() ); } ); // the answer's code is known at the end
}, 1 );
function cbv_bot_note( $site, $bot, $code ) {
	$dir = CBV_DATA . "/bots/$site";
	if ( ! is_dir( $dir ) && ! wp_mkdir_p( $dir ) ) return;
	$h = @fopen( "$dir/" . cbv_today() . '.json', 'c+' );
	if ( ! $h || ! flock( $h, LOCK_EX ) ) return;
	$d = json_decode( (string) stream_get_contents( $h ), true );
	if ( ! is_array( $d ) ) $d = array( 'bots' => array() );
	$p = substr( (string) parse_url( $_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH ), 0, 300 );
	$b = $d['bots'][ $bot ] ?? array( 'h' => 0, 'p' => array() );
	$b['h']++;
	if ( isset( $b['p'][ $p ] ) || count( $b['p'] ) < 200 ) $b['p'][ $p ] = ( $b['p'][ $p ] ?? 0 ) + 1;
	if ( $code ) $b['c'][ $code ] = ( $b['c'][ $code ] ?? 0 ) + 1;
	$b['l'] = time();
	if ( $code >= 400 && ( isset( $b['e'][ $p ] ) || count( $b['e'] ?? array() ) < 50 ) ) $b['e'][ $p ] = ( $b['e'][ $p ] ?? 0 ) + 1;
	$ip = cbv_ip_real();
	if ( cbv_bot_proof( $bot ) && ( isset( $b['i'][ $ip ] ) || count( $b['i'] ?? array() ) < 100 ) ) $b['i'][ $ip ] = ( $b['i'][ $ip ] ?? 0 ) + 1; // until the hourly check, then removed
	$d['bots'][ $bot ] = $b;
	rewind( $h ); ftruncate( $h, 0 ); fwrite( $h, (string) wp_json_encode( $d, JSON_INVALID_UTF8_SUBSTITUTE ) );
	flock( $h, LOCK_UN ); fclose( $h );
}
/** Once an hour: were the programs who they said they were? The addresses are not kept after that. */
function cbv_bots_check() {
	$left = 40;
	foreach ( array_keys( cbv_sites_base() ) as $site ) foreach ( array( cbv_today(), cbv_ymd_add( cbv_today(), -1 ) ) as $ymd ) {
		$f = CBV_DATA . "/bots/$site/$ymd.json";
		if ( ! is_file( $f ) || ! ( $h = @fopen( $f, 'c+' ) ) || ! flock( $h, LOCK_SH ) ) continue;
		$d = json_decode( (string) stream_get_contents( $h ), true ); flock( $h, LOCK_UN );
		$done = array();
		foreach ( (array) ( $d['bots'] ?? array() ) as $bn => $b ) foreach ( (array) ( $b['i'] ?? array() ) as $ip => $n ) { $v = cbv_bot_verify( $bn, (string) $ip, $left ); if ( 'later' !== $v ) $done[] = array( $bn, (string) $ip, $v ); }
		if ( $done && flock( $h, LOCK_EX ) ) { // read again: pages were counted meanwhile
			rewind( $h ); $d = json_decode( (string) stream_get_contents( $h ), true );
			foreach ( $done as $x ) { $n = $d['bots'][ $x[0] ]['i'][ $x[1] ] ?? 0; $d['bots'][ $x[0] ]['v'][ $x[2] ] = ( $d['bots'][ $x[0] ]['v'][ $x[2] ] ?? 0 ) + $n; unset( $d['bots'][ $x[0] ]['i'][ $x[1] ] ); if ( empty( $d['bots'][ $x[0] ]['i'] ) ) unset( $d['bots'][ $x[0] ]['i'] ); }
			rewind( $h ); ftruncate( $h, 0 ); fwrite( $h, (string) wp_json_encode( $d, JSON_INVALID_UTF8_SUBSTITUTE ) ); flock( $h, LOCK_UN );
		}
		fclose( $h );
	}
}
add_action( 'cbv_bots_hourly', 'cbv_bots_check' );
add_action( 'init', function () {
	if ( ! cbv_alone() && ! wp_next_scheduled( 'cbv_bots_hourly' ) ) wp_schedule_event( time() + 300, 'hourly', 'cbv_bots_hourly' );
} );

/** Bot report for sites + days. */
function cbv_bots_report( array $sites, $from, $to ) {
	$codes = array(); $last = array(); $ver = array(); $bp = array(); $bad = array(); $trend = array(); $by = array(); $bysite = array(); $byday = array(); $pages = array(); $total = 0;
	foreach ( $sites as $site ) foreach ( cbv_days_between( $from, $to ) as $d ) {
		$f = CBV_DATA . "/bots/$site/$d.json";
		if ( ! is_readable( $f ) ) continue;
		$j = json_decode( (string) file_get_contents( $f ), true );
		if ( ! $j ) continue;
		foreach ( $j['bots'] as $name => $b ) {
			$by[ $name ] = ( $by[ $name ] ?? 0 ) + $b['h'];
			$bysite[ $site ] = ( $bysite[ $site ] ?? 0 ) + $b['h'];
			$byday[ $d ] = ( $byday[ $d ] ?? 0 ) + $b['h'];
			$total += $b['h'];
			$trend[ $name ][ $d ] = ( $trend[ $name ][ $d ] ?? 0 ) + $b['h'];
			foreach ( $b['c'] ?? array() as $c => $n ) $codes[ $name ][ $c ] = ( $codes[ $name ][ $c ] ?? 0 ) + $n;
			foreach ( $b['v'] ?? array() as $c => $n ) $ver[ $name ][ $c ] = ( $ver[ $name ][ $c ] ?? 0 ) + $n;
			foreach ( $b['e'] ?? array() as $p => $n ) { $k = $site . ' ' . $p; $bad[ $k ] = ( $bad[ $k ] ?? 0 ) + $n; }
			$last[ $name ] = max( $last[ $name ] ?? 0, (int) ( $b['l'] ?? 0 ) );
			foreach ( $b['p'] as $p => $n ) { $k = $site . ' ' . $p; $bp[ $name ][ $k ] = ( $bp[ $name ][ $k ] ?? 0 ) + $n; }
			foreach ( $b['p'] as $p => $n ) { $k = $site . ' ' . $p; $pages[ $k ] = ( $pages[ $k ] ?? 0 ) + $n; }
		}
	}
	arsort( $by ); arsort( $pages ); arsort( $bad ); ksort( $byday );
	$info = array(); $kinds = array();
	foreach ( $by as $name => $n ) {
		$k = cbv_bot_kind( $name ); $kinds[ $k ] = ( $kinds[ $k ] ?? 0 ) + $n; arsort( $bp[ $name ] ); $v = $ver[ $name ] ?? array(); $c = ( $v['yes'] ?? 0 ) + ( $v['no'] ?? 0 );
		$info[ $name ] = array( 'k' => $k, 'codes' => (object) ( $codes[ $name ] ?? array() ), 'last' => $last[ $name ], 'days' => $trend[ $name ], 'pages' => array_slice( $bp[ $name ], 0, 10, true ),
			'v' => $c ? ( empty( $v['no'] ) ? 'yes' : ( empty( $v['yes'] ) ? 'no' : 'mixed' ) ) : ( ! empty( $v['hidden'] ) ? 'hidden' : ( cbv_bot_proof( $name ) ? 'unknown' : 'none' ) ), 'vn' => (object) $v );
	}
	arsort( $kinds );
	return array( 'total' => $total, 'bots' => $by, 'sites' => $bysite, 'days' => $byday, 'pages' => array_slice( $pages, 0, 200, true ),
		'info' => (object) $info, 'kinds' => (object) $kinds, 'kind_names' => cbv_bot_kinds(), 'errors' => array_slice( $bad, 0, 50, true ),
		'note' => 'Counted when a program asks this WordPress website for a page. Pages answered from a copy (a caching plugin, Cloudflare) never reach WordPress, so the real numbers are higher.' );
}
