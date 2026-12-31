<?php
/**
 * Where a visit came from: ONE set of rules for the app, the emailed reports, the exports and the API (4.0).
 * The lists live in cbv_source_rules(); the app gets the same lists with its start data (cbv_boot → "src"), so nothing is kept twice.
 *
 * A host counts only when it IS the listed host or a part of it ("m.facebook.com" yes, "notfacebook.com" no).
 * how: referral   the browser named the page the visitor came from
 *      campaign   the link itself carried a campaign (utm_…) or an ad click id
 *      inferred   only a hint: an id some apps add to links (fbclid), or a source name an AI service adds by itself
 *      unknown    nothing was sent: typed address, bookmark, app, or a page that hides where its visitors go. Not the same as "direct"
 * fbclid is added to every link on Facebook and Instagram, paid or not: alone, or with a campaign name, it is NOT proof of an ad.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_source_rules() {
	return array(
		'names' => array( 'direct' => 'Direct / Unknown', 'search' => 'Organic Search', 'ai' => 'AI Referrals', 'referral' => 'Website Referrals', 'social' => 'Organic Social', 'paid' => 'Paid Traffic', 'email' => 'Email' ),
		// ".*" at the end = any country ending (google.ca, google.co.uk, google.com.br); "=" at the start = that exact host only
		'email' => array( 'mail.google.com' => 'Gmail', 'com.google.android.gm' => 'Gmail', 'outlook.live.com' => 'Outlook', 'outlook.office.com' => 'Outlook', 'outlook.office365.com' => 'Outlook', 'mail.yahoo.com' => 'Yahoo Mail', 'mail.aol.com' => 'AOL Mail', 'mail.proton.me' => 'Proton Mail', 'icloud.com' => 'iCloud Mail', 'webmail.*' => 'Webmail', 'mail.*' => 'Webmail' ),
		'ai'    => array( 'chatgpt.com' => 'ChatGPT', 'chat.openai.com' => 'ChatGPT', 'openai.com' => 'ChatGPT', 'perplexity.ai' => 'Perplexity', 'claude.ai' => 'Claude', 'gemini.google.com' => 'Gemini', 'bard.google.com' => 'Gemini', 'copilot.microsoft.com' => 'Copilot', 'copilot.cloud.microsoft' => 'Copilot',
			'meta.ai' => 'Meta AI', 'you.com' => 'You.com', 'phind.com' => 'Phind', 'deepseek.com' => 'DeepSeek', 'grok.com' => 'Grok', 'poe.com' => 'Poe', 'mistral.ai' => 'Mistral' ),
		'search' => array( '=google.*' => 'Google', '=images.google.*' => 'Google', '=news.google.com' => 'Google News', '=com.google.android.googlequicksearchbox' => 'Google', 'bing.com' => 'Bing', '=yahoo.*' => 'Yahoo', 'search.yahoo.*' => 'Yahoo', 'duckduckgo.com' => 'DuckDuckGo', 'ecosia.org' => 'Ecosia', 'search.brave.com' => 'Brave Search',
			'baidu.com' => 'Baidu', '=yandex.*' => 'Yandex', '=ya.ru' => 'Yandex', '=aol.com' => 'AOL', 'search.aol.com' => 'AOL', 'startpage.com' => 'Startpage', 'qwant.com' => 'Qwant', '=ask.com' => 'Ask', 'kagi.com' => 'Kagi', 'search.nortonsafesearch.com' => 'Norton Safe Search', 'swisscows.com' => 'Swisscows' ),
		'social' => array( 'facebook.com' => 'Facebook', 'fb.com' => 'Facebook', 'fb.me' => 'Facebook', 'messenger.com' => 'Facebook', 'instagram.com' => 'Instagram', 't.co' => 'X (Twitter)', 'twitter.com' => 'X (Twitter)', 'x.com' => 'X (Twitter)', 'linkedin.com' => 'LinkedIn', 'lnkd.in' => 'LinkedIn', 'com.linkedin.android' => 'LinkedIn', 'reddit.com' => 'Reddit',
			'pinterest.*' => 'Pinterest', 'youtube.com' => 'YouTube', 'youtu.be' => 'YouTube', 'tiktok.com' => 'TikTok', 'whatsapp.com' => 'WhatsApp', 'wa.me' => 'WhatsApp', 'threads.net' => 'Threads', 'threads.com' => 'Threads', 'nextdoor.com' => 'Nextdoor', 'snapchat.com' => 'Snapchat', 't.me' => 'Telegram', 'telegram.org' => 'Telegram', 'bsky.app' => 'Bluesky' ),
		// words people put in utm_source, and what they mean
		'us'    => array( 'chatgpt' => 'chatgpt.com', 'openai' => 'chatgpt.com', 'perplexity' => 'perplexity.ai', 'claude' => 'claude.ai', 'gemini' => 'gemini.google.com', 'copilot' => 'copilot.microsoft.com', 'google' => 'google.com', 'bing' => 'bing.com', 'facebook' => 'facebook.com', 'fb' => 'facebook.com', 'ig' => 'instagram.com', 'instagram' => 'instagram.com', 'meta' => 'facebook.com',
			'twitter' => 'twitter.com', 'x' => 'x.com', 'linkedin' => 'linkedin.com', 'youtube' => 'youtube.com', 'tiktok' => 'tiktok.com', 'whatsapp' => 'whatsapp.com', 'reddit' => 'reddit.com', 'nextdoor' => 'nextdoor.com', 'threads' => 'threads.net', 'pinterest' => 'pinterest.com', 'telegram' => 't.me' ),
		'adid'  => array( 'gclid' => 'Google Ads', 'gad_source' => 'Google Ads', 'gbraid' => 'Google Ads', 'wbraid' => 'Google Ads', 'dclid' => 'Google Ads', 'msclkid' => 'Microsoft Ads', 'ttclid' => 'TikTok Ads' ), // ids only paid clicks carry
		'words' => array( 'q', 'query', 'p', 'text', 'wd', 'word' ), // where a search engine puts what was typed
	);
}
function cbv_source_host( $h ) { return preg_replace( '/^www\./', '', rtrim( preg_replace( '/:\d+$/', '', strtolower( trim( (string) $h ) ) ), '.' ) ); }
/** Does a host match a rule from the lists above? */
function cbv_host_is( $host, $rule ) {
	if ( '' === $host ) return false;
	$only = '=' === $rule[0]; if ( $only ) $rule = substr( $rule, 1 );
	if ( 'mail.*' === $rule || 'webmail.*' === $rule ) return 0 === strpos( $host, substr( $rule, 0, -1 ) ); // any mail.… host
	if ( '.*' === substr( $rule, -2 ) ) return (bool) preg_match( '/' . ( $only ? '^' : '(?:^|\.)' ) . preg_quote( substr( $rule, 0, -2 ), '/' ) . '\.(?:com|net|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/', $host );
	return $host === $rule || ( ! $only && '.' . $rule === substr( $host, -strlen( $rule ) - 1 ) );
}
function cbv_source_find( $list, $host ) { foreach ( $list as $rule => $name ) if ( cbv_host_is( $host, (string) $rule ) ) return $name; return ''; }

/** The source of a visit: k channel, n name, how (see above), host, camp campaign name, kw words searched, q the landing address's parameters. */
function cbv_source( array $v ) {
	$R = cbv_source_rules();
	parse_str( (string) ( $v['p'][0][2] ?? '' ), $q );
	$q = array_filter( array_change_key_case( $q ), 'is_scalar' );
	$g = function ( $k ) use ( $q ) { return trim( (string) ( $q[ $k ] ?? '' ) ); };
	$d = cbv_source_host( $v['r'][0] ?? '' );
	$med = strtolower( $g( 'utm_medium' ) ); $us = strtolower( $g( 'utm_source' ) );
	$ush = $us ? ( $R['us'][ $us ] ?? cbv_source_host( $us ) ) : ''; // "facebook" and "facebook.com" are the same
	$o  = array( 'k' => 'direct', 'n' => $R['names']['direct'], 'how' => 'unknown', 'host' => $d, 'camp' => $g( 'utm_campaign' ), 'kw' => '', 'q' => $q );
	$set = function ( $k, $n, $how ) use ( &$o ) { $o['k'] = $k; $o['n'] = $n; $o['how'] = $how; return $o; };
	$ref = function ( $list ) use ( $d, $ush, $R ) { // [name, how]: the browser's word first, then the link's
		$n = cbv_source_find( $R[ $list ], $d ); if ( $n ) return array( $n, 'referral' );
		$n = $ush ? cbv_source_find( $R[ $list ], $ush ) : ''; return $n ? array( $n, 'campaign' ) : null;
	};
	$se = cbv_source_find( $R['search'], $d );
	if ( $se ) { parse_str( (string) ( $v['r'][2] ?? '' ), $rq ); foreach ( $R['words'] as $w ) if ( ! empty( $rq[ $w ] ) && is_string( $rq[ $w ] ) ) { $o['kw'] = $rq[ $w ]; break; } }
	if ( '' === $o['kw'] && $g( 'utm_term' ) && ! preg_match( '/^[\d_-]+$/', $g( 'utm_term' ) ) ) $o['kw'] = $g( 'utm_term' ); // a number there is an ad's id
	foreach ( $R['adid'] as $k => $n ) if ( '' !== $g( $k ) ) { if ( '' === $o['camp'] && $g( 'gad_campaignid' ) ) $o['camp'] = 'Google Ads #' . $g( 'gad_campaignid' ); return $set( 'paid', $n, 'campaign' ); }
	if ( preg_match( '/^(cpc|ppc|cpm|cpv|paid|paid[ _-]?(social|search|media|traffic)|display|banner|retargeting|ads?)$/', $med ) ) {
		$so = $ref( 'social' ); $sx = $ref( 'search' );
		return $set( 'paid', $so && in_array( $so[0], array( 'Facebook', 'Instagram' ), true ) ? 'Meta Ads' : ( $so ? $so[0] . ' Ads' : ( $sx ? ( 'Bing' === $sx[0] ? 'Microsoft Ads' : $sx[0] . ' Ads' ) : ( $us ?: ( $d ?: 'Paid' ) ) ) ), 'campaign' );
	}
	if ( preg_match( '/^e-?mail$|newsletter/', $med ) || preg_match( '/newsletter|mail/', $us ) ) return $set( 'email', $us ?: 'Email', 'campaign' );
	$n = cbv_source_find( $R['email'], $d ); if ( $n ) return $set( 'email', $n, 'referral' );
	$x = $ref( 'ai' ); if ( $x ) return $set( 'ai', $x[0], 'referral' === $x[1] ? 'referral' : 'inferred' );
	if ( $se ) return $set( 'search', $se, 'referral' );
	$so = cbv_source_find( $R['social'], $d ); if ( $so ) return $set( 'social', $so, 'referral' );
	if ( $us || $med ) { // a campaign link, and the browser named no known service
		$x = $ref( 'social' ); if ( $x ) return $set( 'social', $x[0], 'campaign' );
		if ( preg_match( '/^social|social$/', $med ) ) return $set( 'social', $us ?: 'Social', 'campaign' );
		$x = $ref( 'search' ); if ( $x ) return $set( 'search', $x[0], 'campaign' );
		if ( $us ) return $set( 'referral', $us, 'campaign' );
	}
	if ( $d ) return $set( 'referral', $d, 'referral' );
	if ( '' !== $g( 'fbclid' ) ) return $set( 'social', 'Facebook or Instagram', 'inferred' );
	if ( '' !== $g( 'igshid' ) || '' !== $g( 'igsh' ) ) return $set( 'social', 'Instagram', 'inferred' );
	if ( $med ) return $set( 'referral', $med, 'campaign' );
	return $o;
}
/** One line that says how sure the source is. */
function cbv_source_how( $how ) {
	return array( 'referral' => 'The browser named the page they came from', 'campaign' => 'The link carried a campaign or ad id', 'inferred' => 'Worked out from an id in the address, not certain', 'unknown' => 'Nothing was sent: typed address, bookmark, app or a page that hides it' )[ $how ] ?? '';
}
add_filter( 'cbv_boot', function ( $b ) { $b['src'] = cbv_source_rules(); return $b; } );
