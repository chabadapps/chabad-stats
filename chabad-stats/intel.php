<?php
/**
 * What a visit was for, how it ended and what happened in it (4.0). Rules only, no outside service; every answer carries its evidence.
 *   pu  apparent purposes of the session (first = strongest), puh the earlier ones as the session went on
 *   oc  observed outcome: conv confirmed, action a measurable action, info shown information, abandon started and not finished, none not known
 *   jr  the steps of the session in order, jm = 1 when parts were not measured
 * These describe a session on the website. They say nothing about what a person believes, owns or intends.
 * Finished visits are worked out once and kept in {prefix}cbv_sum; a changed rule makes them again when they are next asked for.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

/* ---------- default rules (all can be changed: Settings → intel-config) ----------
   event also knows registration, registration-start, registration-attempt (a form that is a registration) and otherform, otherform-start, otherform-attempt
   (every other form); click with "button:" before it looks for whole words in the text of a clicked button.
   rule: [type, match, weight]. Types: page (address), cat (content group), land (first page), click (link address), event (name), form (name of a
   form that was begun), conv (name of a confirmed form or "donation"), copy (what was copied), el (part of a page that was on screen), search (words), read (ms active on one page), pages (number of
   different pages of a group: "events|3"). A page on its own is weak evidence (1); time on it adds; doing something is strong (5 and more). */
function cbv_default_purposes() {
	return array(
		array( 'k' => 'donate', 'n' => 'Donation options', 'r' => array( array( 'cat', 'donate', 1 ), array( 'event', 'donation-start', 5 ), array( 'form', 'donat', 5 ), array( 'conv', 'donation', 9 ) ) ),
		array( 'k' => 'register', 'n' => 'Registration', 'r' => array( array( 'event', 'registration-start', 3 ), array( 'event', 'registration-attempt', 6 ), array( 'event', 'registration', 8 ), array( 'page', '/rsvp', 2 ), array( 'page', '#rsvp', 2 ), array( 'page', '/register', 2 ), array( 'click', 'button:rsvp|register', 3 ) ) ), // which forms are registrations: cbv_form_type
		array( 'k' => 'form', 'n' => 'Filling in a form', 'r' => array( array( 'event', 'otherform-start', 3 ), array( 'event', 'otherform-attempt', 6 ), array( 'event', 'otherform', 8 ) ) ),
		array( 'k' => 'contact', 'n' => 'Contact information', 'r' => array( array( 'cat', 'contact', 2 ), array( 'click', 'tel:', 6 ), array( 'click', 'mailto:', 6 ), array( 'click', 'sms:', 6 ), array( 'click', 'wa.me', 6 ), array( 'copy', 'phone', 5 ), array( 'copy', 'email', 5 ), array( 'el', 'contact', 1 ) ) ),
		array( 'k' => 'directions', 'n' => 'Directions', 'r' => array( array( 'page', '/directions', 3 ), array( 'click', 'maps', 6 ), array( 'click', 'waze', 6 ), array( 'copy', 'address', 5 ) ) ),
		array( 'k' => 'events', 'n' => 'Event information', 'r' => array( array( 'cat', 'events', 2 ), array( 'click', '.ics', 5 ) ) ),
		array( 'k' => 'kosher', 'n' => 'Kosher food information', 'r' => array( array( 'cat', 'kosher', 2 ), array( 'search', 'kosher', 3 ) ) ),
		array( 'k' => 'candles', 'n' => 'Candle-lighting times', 'r' => array( array( 'page', '/zmanim', 3 ), array( 'page', '/candle', 3 ), array( 'search', 'candle', 3 ), array( 'search', 'zman', 3 ) ) ),
		array( 'k' => 'hours', 'n' => 'Hours and service times', 'r' => array( array( 'page', '/minyan', 3 ), array( 'page', '/weekday-minyanim', 3 ), array( 'page', '/hours', 3 ), array( 'page', '/shul', 2 ) ) ),
		array( 'k' => 'education', 'n' => 'Educational programs', 'r' => array( array( 'cat', 'school', 2 ), array( 'page', '/adult-education', 2 ), array( 'page', '/torah-study', 2 ) ) ),
		array( 'k' => 'compare', 'n' => 'Comparing programs', 'r' => array( array( 'pages', 'events|3', 4 ), array( 'pages', 'school|3', 4 ) ) ),
		array( 'k' => 'services', 'n' => 'Community services', 'r' => array( array( 'cat', 'life', 2 ), array( 'cat', 'community', 2 ) ) ),
		array( 'k' => 'visit', 'n' => 'Visiting the area', 'r' => array( array( 'cat', 'visit', 2 ) ) ),
		array( 'k' => 'read', 'n' => 'Articles and learning pages', 'r' => array( array( 'read', 'learn|holidays|history|about', 3 ), array( 'cat', 'learn', 1 ), array( 'cat', 'holidays', 1 ), array( 'cat', 'history', 1 ) ) ),
	);
}
/** Places on the site that answer a question by being seen. t: url, el (id, data-cbs-success name or label of a part). */
function cbv_default_points() {
	return array(
		array( 'k' => 'contact', 'n' => 'Contact information viewed', 't' => 'url', 'm' => '/contact' ),
		array( 'k' => 'times', 'n' => 'Shabbos times viewed', 't' => 'url', 'm' => '/zmanim' ),
		array( 'k' => 'minyan', 'n' => 'Schedule viewed', 't' => 'url', 'm' => '/weekday-minyanim' ),
		array( 'k' => 'events', 'n' => 'Event schedule viewed', 't' => 'url', 'm' => '/events' ),
		array( 'k' => 'kosher', 'n' => 'Kosher food information viewed', 't' => 'url', 'm' => '/kosher-food' ),
		array( 'k' => 'visiting', 'n' => 'Visitor information viewed', 't' => 'url', 'm' => '/visiting' ),
		array( 'k' => 'marked', 'n' => 'Marked information viewed', 't' => 'el', 'm' => 'x:' ),
	);
}
/** Actions counted separately. t: click (link address), file, copy, event, page, form and any (whole words and phrases). A click is a click: nobody knows whether the call was made. */
function cbv_default_actions() {
	return array(
		array( 'k' => 'call', 'n' => 'Phone link clicked', 't' => 'click', 'm' => 'tel:', 'on' => 1 ),
		array( 'k' => 'text', 'n' => 'Text link clicked', 't' => 'click', 'm' => 'sms:', 'on' => 1 ),
		array( 'k' => 'email', 'n' => 'Email link clicked', 't' => 'click', 'm' => 'mailto:', 'on' => 1 ),
		array( 'k' => 'whatsapp', 'n' => 'WhatsApp opened', 't' => 'click', 'm' => 'wa.me|api.whatsapp.com', 'on' => 1 ),
		array( 'k' => 'directions', 'n' => 'Directions opened', 't' => 'click', 'm' => '/maps|maps.google|maps.apple|maps.app.goo|waze.com', 'on' => 1 ),
		array( 'k' => 'ics', 'n' => 'Event added to calendar file', 't' => 'file', 'm' => '.ics', 'on' => 1 ), // a downloaded file counts for the first of these that fits
		array( 'k' => 'calendar', 'n' => 'Jewish calendar downloaded', 't' => 'file', 'm' => 'jewish calendar|hebrew calendar|chabad calendar|jewish art calendar|jewish year calendar', 'on' => 1 ),
		array( 'k' => 'download', 'n' => 'Document downloaded', 't' => 'file', 'm' => '', 'on' => 1 ),
		array( 'k' => 'copy', 'n' => 'copied', 't' => 'copy', 'm' => '', 'on' => 1 ),
		array( 'k' => 'rsvp', 'n' => 'RSVP opened', 't' => 'any', 'm' => 'rsvp', 'on' => 1 ), // any: a form begun or a button clicked with this in its name; a page address with it is only noted
		array( 'k' => 'candles', 'n' => 'Candle-lighting times opened', 't' => 'page', 'm' => '/zmanim', 'on' => 1, 'weak' => 1 ), // opening a page is no action by itself: reported, not an outcome
		array( 'k' => 'rabbi', 'n' => 'Rabbinical help form started', 't' => 'form', 'm' => 'ask the rabbi|ask a rabbi|ask our rabbi|ask your rabbi|ask the rav|ask a question|question for the rabbi|rabbinical', 'on' => 1 ),
		array( 'k' => 'gift-start', 'n' => 'Donation form started', 't' => 'event', 'm' => 'donation-start', 'on' => 1, 'weak' => 1 ),
		array( 'k' => 'gift', 'n' => 'Donation completed', 't' => 'event', 'm' => 'donation', 'on' => 1, 'weak' => 1 ),
	);
}
function cbv_any( $hay, $m ) { // one of the pieces "a|b|c" is in the text ('' or * = always)
	if ( '' === $m || '*' === $m ) return true;
	$hay = strtolower( (string) $hay );
	foreach ( explode( '|', strtolower( $m ) ) as $x ) if ( '' !== $x && false !== strpos( $hay, $x ) ) return true;
	return false;
}
/** One of the words or phrases "a|b c" is in the text as whole words ("ask" is not in "task"); "donat*" = words that begin so. */
function cbv_words( $hay, $m ) {
	$z = function ( $x ) { return trim( mb_strtolower( preg_replace( '/[^\p{L}\p{M}\p{N}]+/u', ' ', preg_replace( '/(?<=\p{Ll})(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u', ' ', $x ) ?? $x ) ?? '' ) ); };
	$h = ' ' . $z( (string) $hay ) . ' ';
	foreach ( explode( '|', (string) $m ) as $x ) if ( '' !== ( $y = $z( $x ) ) && false !== strpos( $h, ' ' . $y . ( '*' === substr( trim( $x ), -1 ) ? '' : ' ' ) ) ) return true;
	return false;
}
/** A downloaded file fits a rule: ".ics" = the kind of file, a piece of its address, or whole words of its name. '' = every file. */
function cbv_file_is( $url, $m ) {
	if ( '' === $m || '*' === $m ) return true;
	$u = strtolower( preg_replace( '#^[a-z]+://[^/]*#i', '', (string) $url ) ); $rest = array();
	foreach ( explode( '|', strtolower( $m ) ) as $x ) { if ( preg_match( '/^\.[a-z0-9]+$/', $x ) ) { if ( preg_match( '/' . preg_quote( $x, '/' ) . '(?![a-z0-9])/', $u ) ) return true; } elseif ( '' !== $x ) $rest[] = $x; }
	return $rest && ( cbv_any( $url, implode( '|', $rest ) ) || cbv_words( rawurldecode( basename( (string) parse_url( (string) $url, PHP_URL_PATH ) ) ), implode( '|', $rest ) ) );
}
function cbv_title_short( $t, $path ) {
	$t = trim( html_entity_decode( (string) $t, ENT_QUOTES, 'UTF-8' ) );
	if ( '' === $t ) return '/' === $path ? 'the home page' : $path;
	$x = preg_split( '/\s+[|–—·]\s+|\s+-\s+(?=[^-]*$)/u', $t )[0];
	return mb_substr( mb_strlen( $x ) >= 3 ? $x : $t, 0, 70 );
}
function cbv_dur( $ms ) { $s = (int) round( $ms / 1000 ); return $s < 60 ? $s . 's' : floor( $s / 60 ) . 'm' . ( $s % 60 ? ' ' . $s % 60 . 's' : '' ); }
/** Confirmed form? Before 4.0 a form was counted when Send was pressed; only Gravity Forms waited for the confirmation. */
function cbv_form_sure( $e ) {
	if ( cbv_form_tool( (string) ( $e[3] ?? '' ) ) ) return false;
	return 0 === strpos( (string) ( $e[3] ?? '' ), 'gf-' ) || '' !== (string) ( $e[4] ?? '' ); // the new tracker names the page view and sends "form" only after a confirmation
}

/** What a form is: "registration", "tool" (a calculator) or "form" (every other one). Your own choice (form_types) first, then the words in its name, then its page. */
function cbv_form_type( $f, $path = '', $site = '' ) {
	static $c = array(), $of = null; $g = cbv_intel_cfg(); $r = array( $g['form_types'], $g['reg_words'], $g['reg_not'], $g['reg_cats'], $g['cats'], $g['tools'] ); if ( $of !== $r ) { $of = $r; $c = array(); }
	$f = (string) $f; $k = $f . '|' . $site . '|' . $path; if ( isset( $c[ $k ] ) ) return $c[ $k ];
	if ( cbv_form_tool( $f ) ) return $c[ $k ] = 'tool';
	if ( $t = $r[0][ $f ] ?? ( $r[0][ cbv_form_stem( $f ) ] ?? '' ) ) return $c[ $k ] = $t;
	$n = $f . ' ' . cbv_form_name( $f );
	return $c[ $k ] = ! cbv_words( $n, $r[2] ) && ( cbv_words( $n, $r[1] ) || cbv_words( $path, $r[1] ) || ( '' !== $path && array_intersect( (array) $r[3], cbv_page_cats( $site, $path ) ) ) ) ? 'registration' : 'form';
}
/** The forms of a visit that are registrations: name => 1. A form that was a registration when it was begun still is on its thank-you page. */
function cbv_regs_in( $v, array $T ) { $o = array(); foreach ( $T as $x ) if ( 'ev' === $x['y'] && preg_match( '/^form(-start|-attempt)?$/', $x['name'] ) && ! isset( $o[ $x['x'] ] ) && 'registration' === cbv_form_type( $x['x'], $x['path'], $v['s'] ) ) $o[ $x['x'] ] = 1; return $o; }

/* ---------- one list of everything that happened, in order ---------- */
function cbv_timeline( $v ) {
	$L = array(); $byt = array();
	$m = $v['m'] ?? null;
	foreach ( $m['pages'] ?? array() as $p ) $byt[] = $p;
	$n = 0;
	foreach ( $v['p'] as $p ) { // the page view and its measures are two messages of the same moment: the measured start is a few ms to a few seconds away
		$g = null; $gi = -1; $bd = 8001;
		foreach ( $byt as $i => $q ) { $d = abs( $q[1] - $p[0] ); if ( $d < $bd && rtrim( $q[2], '/' ) === rtrim( strtok( $p[1], '#' ), '/' ) ) { $bd = $d; $gi = $i; } }
		if ( $gi >= 0 ) { $g = $byt[ $gi ]; unset( $byt[ $gi ] ); }
		$L[] = array( 't' => $p[0], 'y' => 'page', 'path' => $p[1], 'title' => $p[3], 'q' => $p[2], 'g' => $g, 'i' => $n++ );
	}
	foreach ( $byt as $q ) if ( 'back' === $q[4] ) $L[] = array( 't' => $q[1], 'y' => 'page', 'path' => $q[2], 'title' => '', 'q' => '', 'g' => $q, 'i' => $n++, 'again' => 1 );
	foreach ( $v['e'] as $e ) $L[] = array( 't' => $e[0], 'y' => 'ev', 'name' => $e[1], 'path' => $e[2], 'x' => (string) ( $e[3] ?? '' ), 'pv' => (string) ( $e[4] ?? '' ), 'e' => $e, 'i' => $n++ );
	foreach ( $v['sig'] ?? array() as $s ) $L[] = array( 't' => $s[0], 'y' => 'sig', 'name' => $s[1], 'path' => $s[2], 'x' => $s[3], 'pv' => $s[4], 'i' => $n++ );
	usort( $L, function ( $a, $b ) { return $a['t'] <=> $b['t'] ?: $a['i'] <=> $b['i']; } );
	return $L;
}

/* ---------- purposes ---------- */
function cbv_purposes_of( $v, array $T, $cfg, $upto = PHP_INT_MAX ) {
	$score = $why = $direct = array(); $catpages = array(); $npages = 0; $seenp = array();
	$hit = function ( $k, $w, $txt ) use ( &$score, &$why, &$direct ) {
		if ( in_array( $txt, $why[ $k ] ?? array(), true ) ) return;
		$score[ $k ] = ( $score[ $k ] ?? 0 ) + $w; $why[ $k ][] = $txt;
		if ( $w >= 5 ) $direct[ $k ] = 1;
	};
	$names = array_column( $cfg['cats'], 'n', 'k' ); $regs = cbv_regs_in( $v, $T );
	foreach ( $T as $x ) {
		if ( $x['t'] > $upto ) break;
		if ( 'page' === $x['y'] ) {
			$cats = cbv_page_cats( $v['s'], $x['path'], $cfg ); $en = $x['g'][5] ?? 0;
			if ( empty( $seenp[ $x['path'] ] ) ) { $npages++; foreach ( $cats as $c ) $catpages[ $c ][ $x['path'] ] = 1; }
			$seenp[ $x['path'] ] = 1; $ti = cbv_title_short( $x['title'], $x['path'] );
			parse_str( (string) $x['q'], $q ); $s = '';
			foreach ( $cfg['search'] as $k ) if ( ! empty( $q[ $k ] ) && is_string( $q[ $k ] ) ) $s = $q[ $k ];
			foreach ( $cfg['purposes'] as $p ) foreach ( $p['r'] as $r ) {
				$ok = 'page' === $r[0] ? cbv_path_is( $v['s'], strtolower( $x['path'] ), $r[1] ) : ( 'cat' === $r[0] ? in_array( $r[1], $cats, true ) : ( 'land' === $r[0] ? 0 === $x['i'] && cbv_path_is( $v['s'], strtolower( $x['path'] ), $r[1] ) : false ) );
				if ( $ok ) { $hit( $p['k'], $r[2], 'Opened “' . $ti . '”' ); if ( $en >= 15000 ) $hit( $p['k'], $en >= 45000 ? 2 : 1, 'Active on “' . $ti . '” for ' . cbv_dur( $en ) ); }
				if ( 'read' === $r[0] && $en >= $cfg['read_ms'] && ( $x['g'][8] ?? 0 ) >= 40 && array_intersect( explode( '|', $r[1] ), $cats ) ) $hit( $p['k'], $r[2], 'Active on “' . $ti . '” for ' . cbv_dur( $en ) . ', ' . $x['g'][8] . '% of the page shown' );
				if ( 'search' === $r[0] && '' !== $s && cbv_any( $s, $r[1] ) ) $hit( $p['k'], $r[2], 'Searched the site for “' . mb_substr( $s, 0, 40 ) . '”' );
				if ( 'pages' === $r[0] ) { list( $c, $n ) = array_pad( explode( '|', $r[1] ), 2, 3 ); if ( count( $catpages[ $c ] ?? array() ) >= (int) $n ) $hit( $p['k'], $r[2], 'Opened ' . (int) $n . ' or more pages under ' . ( $names[ $c ] ?? $c ) ); }
			}
		} elseif ( 'ev' === $x['y'] ) {
			$sure = 'donation' === $x['name'] || ( 'form' === $x['name'] && cbv_form_sure( $x['e'] ) );
			$kind = 'form-start' === $x['name'] || 'form-attempt' === $x['name'] || ( 'form' === $x['name'] && $sure ) ? ( isset( $regs[ $x['x'] ] ) ? 'registration' : 'otherform' ) . substr( $x['name'], 4 ) : '';
			foreach ( $cfg['purposes'] as $p ) foreach ( $p['r'] as $r ) {
				if ( 'click' === $r[0] && in_array( $x['name'], array( 'outbound', 'download' ), true ) && cbv_any( $x['x'], $r[1] ) ) $hit( $p['k'], $r[2], cbv_click_text( $x['x'], $x['name'] ) );
				elseif ( 'event' === $r[0] && ( $x['name'] === $r[1] || ( '' !== $kind && $kind === $r[1] ) ) ) $hit( $p['k'], $r[2], cbv_event_text( $x ) );
				elseif ( 'form' === $r[0] && preg_match( '/^form/', $x['name'] ) && cbv_any( $x['x'], $r[1] ) ) $hit( $p['k'], $r[2], cbv_event_text( $x ) );
				elseif ( 'conv' === $r[0] && $sure && ( 'donation' === $x['name'] ? 'donation' === $r[1] : 'donation' !== $r[1] && cbv_any( $x['x'], $r[1] ) ) ) $hit( $p['k'], $r[2], cbv_event_text( $x ) );
			}
		} elseif ( 'copy' === $x['name'] ) foreach ( $cfg['purposes'] as $p ) foreach ( $p['r'] as $r ) if ( 'copy' === $r[0] && cbv_any( $x['x'], $r[1] ) ) $hit( $p['k'], $r[2], cbv_copy_text( $x['x'] ) );
	}
	foreach ( $v['clk'] ?? array() as $x ) if ( $x[0] <= $upto ) foreach ( $cfg['purposes'] as $p ) foreach ( $p['r'] as $r ) if ( 'click' === $r[0] && 0 === stripos( $r[1], 'button:' ) && cbv_words( $x[1], substr( $r[1], 7 ) ) ) $hit( $p['k'], $r[2], 'Clicked the button “' . $x[1] . '”' );
	if ( ! empty( $v['m']['at'] ) && PHP_INT_MAX === $upto ) foreach ( $cfg['purposes'] as $p ) foreach ( $p['r'] as $r ) if ( 'el' === $r[0] && cbv_any( $v['m']['at'][1], $r[1] ) ) $hit( $p['k'], $r[2], '“' . $v['m']['at'][1] . '” on screen for ' . cbv_dur( $v['m']['at'][3] ) );
	$out = array(); $order = array_flip( array_column( $cfg['purposes'], 'k' ) ); $nm = array_column( $cfg['purposes'], 'n', 'k' );
	uksort( $score, function ( $a, $b ) use ( $score, $order ) { return $score[ $b ] <=> $score[ $a ] ?: $order[ $a ] <=> $order[ $b ]; } );
	foreach ( array_slice( $score, 0, 3, true ) as $k => $s ) $out[] = array( 'k' => $k, 'n' => $nm[ $k ], 'c' => ! empty( $direct[ $k ] ) ? 'high' : ( $s >= 4 ? 'medium' : 'low' ), 'w' => array_slice( $why[ $k ], 0, 6 ) );
	if ( ! $out ) $out[] = $npages >= 2 ? array( 'k' => 'browse', 'n' => 'General browsing', 'c' => 'low', 'w' => array( 'Opened ' . $npages . ' pages, no clear subject' ) ) : array( 'k' => 'unknown', 'n' => 'Unknown', 'c' => 'low', 'w' => array() );
	return $out;
}
function cbv_click_text( $u, $name ) {
	if ( 'download' === $name ) return 'Downloaded ' . rawurldecode( basename( (string) parse_url( $u, PHP_URL_PATH ) ) ?: 'a file' );
	if ( preg_match( '/^tel:/i', $u ) ) return 'Clicked a phone link';
	if ( preg_match( '/^mailto:/i', $u ) ) return 'Clicked an email link';
	if ( preg_match( '/^sms:/i', $u ) ) return 'Clicked a text-message link';
	if ( preg_match( '#wa\.me|api\.whatsapp#i', $u ) ) return 'Opened WhatsApp';
	if ( cbv_contact_url( $u ) ) return 'Opened directions';
	return 'Opened ' . ( preg_replace( '/^www\./', '', (string) parse_url( $u, PHP_URL_HOST ) ) ?: 'another website' );
}
function cbv_copy_text( $k ) { return array( 'phone' => 'Copied the phone number', 'email' => 'Copied the email address', 'address' => 'Copied the address' )[ $k ] ?? 'Copied “' . mb_substr( $k, 0, 50 ) . '”'; }
/** The rule (settings "tools") that makes a form a calculator on the page, or null. */
function cbv_form_tool( $f ) {
	static $c = array(), $of = null; $T = cbv_intel_cfg()['tools']; if ( $of !== $T ) { $of = $T; $c = array(); } $f = (string) $f; if ( array_key_exists( $f, $c ) ) return $c[ $f ];
	$r = null; if ( '' !== $f ) foreach ( $T as $t ) if ( '' !== $t['m'] && cbv_any( $f, $t['m'] ) ) { $r = $t; break; }
	return $c[ $f ] = $r;
}
/** A page can give the same form another name on every load ("birthday-496"). The name without that last part, but only when several names on record share it. */
function cbv_form_stem( $f ) {
	static $n = null; $f = (string) $f;
	$cut = function ( $f ) { return preg_match( '/^(gf|cf7|wpcf7|wpforms|forminator|ninja|nf|fluentform|frm|give|mc4wp|hs|hsForm)[-_]/i', $f ) || ! preg_match( cbv_form_tool( $f ) ? '/^(.{3,})[-_.](\d+|(?=[a-z]*\d)[a-z0-9]{4,})$/i' : '/^(.{3,})[-_.](\d{3,}|(?=[a-z]*\d)[a-z0-9]{6,})$/i', $f, $m ) ? '' : $m[1]; }; // form plugins number their forms: there another number is another form
	if ( '' === ( $s = $cut( $f ) ) ) return $f;
	if ( null === $n ) {
		global $wpdb; $k = 'cbv_form_stems_' . substr( md5( $wpdb->prefix . wp_json_encode( cbv_intel_cfg()['tools'] ) ), 0, 8 ); $n = get_transient( $k );
		if ( ! is_array( $n ) ) { $n = $h = array(); foreach ( (array) $wpdb->get_col( 'SELECT DISTINCT JSON_UNQUOTE( IF( JSON_VALID( data ), JSON_EXTRACT( data, \'$.form\' ), NULL ) ) FROM ' . cbv_own_t()['hit'] . " WHERE type = 2 AND name IN ('form','form-start','form-attempt') AND data LIKE '{%'" ) as $x ) if ( '' !== ( $y = $cut( (string) $x ) ) ) $h[ $y ][ $x ] = 1; foreach ( $h as $y => $L ) if ( count( $L ) > 1 ) $n[ $y ] = 1; set_transient( $k, $n, HOUR_IN_SECONDS ); }
	}
	return isset( $n[ $s ] ) ? $s : $f;
}
function cbv_form_name( $f ) {
	if ( preg_match( '/^gf-(\d+)$/', $f, $m ) ) return apply_filters( 'cbv_form_name', cbv_gf_title( (int) $m[1] ), $f );
	if ( $t = cbv_form_tool( $f ) ) return $t['n'];
	if ( '' !== $f && '/' === $f[0] ) { // a form without a name is known by its address: /contact/send.php → Contact form
		$w = array_filter( explode( '/', $f ), function ( $x ) { return '' !== $x && ! preg_match( '/\.[a-z]+$|^(wp-admin|index)$/i', $x ); } );
		return $w ? ucfirst( str_replace( array( '-', '_' ), ' ', end( $w ) ) ) . ' form' : 'Form without a name';
	}
	if ( strlen( $f ) < 3 || 'form' === $f ) return 'Form without a name';
	$s = cbv_form_stem( $f ); return $s === $f ? $f : ucfirst( str_replace( array( '-', '_' ), ' ', $s ) );
}
function cbv_gf_title( $id ) {
	static $t = null;
	if ( null === $t ) { global $wpdb; $t = array(); $was = $wpdb->suppress_errors( true ); foreach ( (array) $wpdb->get_results( "SELECT id, title FROM {$wpdb->prefix}gf_form", ARRAY_A ) as $r ) $t[ $r['id'] ] = $r['title']; $wpdb->suppress_errors( $was ); }
	return $t[ $id ] ?? 'form ' . $id;
}
function cbv_event_text( $x ) {
	$f = cbv_form_name( $x['x'] );
	switch ( $x['name'] ) {
		case 'form-start': return 'Started the form “' . $f . '”';
		case 'form-attempt': return 'Pressed Send on “' . $f . '”';
		case 'form': return cbv_form_sure( $x['e'] ) ? 'Form “' . $f . '” sent' : 'Pressed Send on “' . $f . '” (before 4.0: result not recorded)';
		case 'tool-start': return 'Began using “' . $f . '”';
		case 'tool-use': return 'Used “' . $f . '” on the page';
		case 'donation-view': return 'Donation form shown';
		case 'donation-start': return 'Clicked into the donation form';
		case 'donation-attempt': return 'Donation payment attempted';
		case 'donation': return 'Donation completed';
		case 'donation-unverified': return 'A gift was reported, but no completed gift matches it (not verified)';
		case 'donation-undone': return 'A gift that was given back, or whose payment was not completed';
		case 'donation-repeat': return 'The same gift, reported again';
		case 'outbound': case 'download': return cbv_click_text( $x['x'], $x['name'] );
	}
	return ucfirst( str_replace( '-', ' ', $x['name'] ) );
}

/* ---------- outcome ---------- */
function cbv_outcome_of( $v, array $T, $cfg ) {
	$conv = $act = $info = $weak = array(); $w = array(); $open = array(); $acts = array(); $err = array(); $regs = cbv_regs_in( $v, $T );
	foreach ( $T as $x ) {
		if ( 'ev' === $x['y'] ) {
			if ( 'donation' === $x['name'] ) { $conv[] = 'Donation Completed'; $w[] = 'Donation confirmed by the server'; $open = array(); }
			elseif ( 'tool-use' === $x['name'] ) { $act[] = 'Page Tool Used'; $w[] = cbv_event_text( $x ); }
			elseif ( 'donation-undone' === $x['name'] ) { $act[] = 'Gift Not Completed Or Given Back'; $w[] = cbv_event_text( $x ); unset( $open['gift'] ); }
			elseif ( 'donation-unverified' === $x['name'] ) { $act[] = 'Gift Reported (not verified)'; $w[] = cbv_event_text( $x ); unset( $open['gift'] ); }
			elseif ( 'form' === $x['name'] ) {
				if ( cbv_form_sure( $x['e'] ) ) { $conv[] = isset( $regs[ $x['x'] ] ) ? 'Registration Completed' : 'Form Sent (confirmed)'; $w[] = 'Form “' . cbv_form_name( $x['x'] ) . '” confirmed'; unset( $open[ 'f:' . $x['x'] ] ); foreach ( $open as $k => $_ ) if ( 0 === strpos( $k, 'f:' ) ) unset( $open[ $k ] ); }
				else { $act[] = 'Form Sent (not confirmed)'; $w[] = cbv_event_text( $x ); }
			} elseif ( 'form-start' === $x['name'] || 'form-attempt' === $x['name'] ) $open[ 'f:' . $x['x'] ] = array( $x['name'], cbv_form_name( $x['x'] ), $x['x'] );
			elseif ( 'donation-start' === $x['name'] || 'donation-attempt' === $x['name'] ) $open['gift'] = array( $x['name'], 'Donation', 'gift' );
		}
		if ( 'sig' === $x['y'] && 'formerr' === $x['name'] ) $err[ $x['x'] ] = 1;
		$file = null; if ( 'ev' === $x['y'] && 'download' === $x['name'] && ! preg_match( '/\.(jpe?g|png|gif|webp|heic)$/i', (string) parse_url( $x['x'], PHP_URL_PATH ) ) ) foreach ( $cfg['actions'] as $a ) if ( 'file' === $a['t'] && ! empty( $a['on'] ) && cbv_file_is( $x['x'], $a['m'] ) && ( null === $file || '' !== $a['m'] ) ) { $file = $a['k']; if ( '' !== $a['m'] ) break; } // one file, one action: the first rule that names it, else "any file"
		foreach ( $cfg['actions'] as $a ) {
			if ( empty( $a['on'] ) || ( isset( $acts[ $a['k'] . ( 'copy' === $a['t'] ? $x['x'] ?? '' : '' ) ] ) && ( 'any' !== $a['t'] || 2 !== $acts[ $a['k'] ] ) ) ) continue;
			$ok = false; $n = $a['n'];
			if ( 'ev' === $x['y'] ) {
				if ( 'click' === $a['t'] ) $ok = 'outbound' === $x['name'] && cbv_any( $x['x'], $a['m'] );
				elseif ( 'file' === $a['t'] ) $ok = $file === $a['k'];
				elseif ( 'event' === $a['t'] ) $ok = $x['name'] === $a['m'];
				elseif ( 'form' === $a['t'] || 'any' === $a['t'] ) $ok = 'form-start' === $x['name'] && cbv_words( $x['x'] . ' ' . cbv_form_name( $x['x'] ), $a['m'] );
			} elseif ( 'sig' === $x['y'] ) { if ( 'copy' === $a['t'] && 'copy' === $x['name'] && cbv_any( $x['x'], $a['m'] ) ) { $ok = true; $n = 'copied' === $n ? ucwords( $x['x'] ) . ' Copied' : $n; } }
			elseif ( 'any' === $a['t'] ) { $ok = cbv_words( (string) strstr( $x['path'], '#' ), $a['m'] ); if ( ! $ok && cbv_words( $x['path'], $a['m'] ) ) $acts[ $a['k'] ] = 2; } // a jump to that part of a page ("#rsvp", in records from before 4.0) is an action; a page that was only opened is noted
			elseif ( 'page' === $a['t'] ) $ok = cbv_path_is( $v['s'], strtolower( $x['path'] ), $a['m'] );
			if ( ! $ok ) continue;
			$acts[ $a['k'] . ( 'copy' === $a['t'] ? $x['x'] : '' ) ] = 1;
			if ( empty( $a['weak'] ) ) { $act[] = ucwords( $n ); $w[] = 'page' === $x['y'] ? 'Opened ' . $x['path'] : ( 'sig' === $x['y'] ? cbv_copy_text( $x['x'] ) : cbv_event_text( $x ) ); }
		}
		if ( 'page' === $x['y'] && $x['g'] && $x['g'][5] >= $cfg['info_ms'] ) foreach ( $cfg['points'] as $p ) if ( 'url' === $p['t'] && cbv_path_is( $v['s'], strtolower( $x['path'] ), $p['m'] ) && ! isset( $info[ $p['k'] ] ) ) { $info[ $p['k'] ] = ucwords( $p['n'] ); $weak[] = $x['path'] . ' on screen and active for ' . cbv_dur( $x['g'][5] ); }
	}
	foreach ( $v['clk'] ?? array() as $x ) foreach ( $cfg['actions'] as $a ) if ( 'any' === $a['t'] && ! empty( $a['on'] ) && 1 !== ( $acts[ $a['k'] ] ?? 0 ) && cbv_words( $x[1], $a['m'] ) ) { $acts[ $a['k'] ] = 1; if ( empty( $a['weak'] ) ) { $act[] = ucwords( $a['n'] ); $w[] = 'Clicked the button “' . $x[1] . '”'; } }
	foreach ( $v['ats'] ?? array() as $id => $x ) foreach ( $cfg['points'] as $p ) if ( 'el' === $p['t'] && $x[3] >= $cfg['info_ms'] && cbv_any( $id . ' ' . $x[1], $p['m'] ) && ! isset( $info[ $p['k'] . $id ] ) ) { $info[ $p['k'] . $id ] = '“' . $x[1] . '” Viewed'; $weak[] = '“' . $x[1] . '” on screen for ' . cbv_dur( $x[3] ); }
	foreach ( $open as $k => $o ) if ( 'form-attempt' === $o[0] && 0 !== strpos( $o[2], 'gf-' ) && empty( $err[ $o[2] ] ) ) { // a form that never says whether it worked (a calculator, a form of another plugin): sent, result not known
		$act[] = 'Form Sent (not confirmed)'; $w[] = 'Pressed Send on “' . $o[1] . '”; this form does not report its result'; unset( $open[ $k ] );
	}
	foreach ( $v['ats'] ?? array() as $id => $x ) if ( preg_match( '/^s:([a-z0-9_-]+)(~\d+)?$/', (string) $id, $mm ) && $x[3] >= $cfg['info_ms'] ) foreach ( $cfg['points'] as $p ) if ( 'sel' === $p['t'] && $p['k'] === $mm[1] && ! isset( $info[ $p['k'] ] ) ) { $info[ $p['k'] ] = ucwords( $p['n'] ); $weak[] = '“' . $p['n'] . '” on screen and active for ' . cbv_dur( $x[3] ); } // a part of the page chosen by CSS selector
	$ab = array(); foreach ( $open as $o ) $ab[] = 'Donation' === $o[1] ? 'Donation started, not completed' : 'Form “' . $o[1] . '” ' . ( 'form-attempt' === $o[0] ? 'attempted' : 'started' ) . ', no confirmation seen';
	$out = $conv ? 'conv' : ( $act ? 'action' : ( $ab ? 'abandon' : ( $info ? 'info' : 'none' ) ) );
	$b = array_values( array_unique( array_merge( $conv, $act, $conv || ! $ab ? array() : array( 'Possible Abandonment' ), 'info' === $out ? array_values( $info ) : array() ) ) );
	return array( 'k' => $out, 'b' => array_slice( $b, 0, 6 ), 'w' => array_slice( array_values( array_unique( array_merge( $w, $ab, 'info' === $out ? $weak : array() ) ) ), 0, 8 ), 'a' => array_keys( $acts ), 'ab' => $ab ? 1 : 0 );
}
function cbv_outcome_names() { return array( 'conv' => 'Confirmed conversion', 'action' => 'Meaningful action', 'info' => 'Potentially successful information visit', 'none' => 'Unclassified exit', 'abandon' => 'Possible abandonment' ); }

/* ---------- the steps ---------- */
function cbv_visit_source( $v ) {
	if ( function_exists( 'cbv_source' ) ) return cbv_source( $v );
	$c = function_exists( 'cbv_channel' ) ? cbv_channel( $v )[0] : 'direct';
	$h = $v['r'] ? preg_replace( '/^www\./', '', strtolower( $v['r'][0] ) ) : '';
	$n = $h; if ( 'search' === $c && preg_match( '/(google|bing|yahoo|duckduckgo|ecosia|baidu|yandex)\./', $h, $m ) ) $n = 'duckduckgo' === $m[1] ? 'DuckDuckGo' : ucfirst( $m[1] );
	return array( 'k' => $c, 'n' => 'direct' === $c ? 'Direct / Unknown' : ( $n ?: ucfirst( $c ) ), 'how' => 'direct' === $c ? 'unknown' : ( $h ? 'referral' : 'inferred' ), 'host' => $h );
}
function cbv_journey_of( $v, array $T, $cfg ) {
	$J = array(); $m = $v['m'] ?? null; $src = cbv_visit_source( $v );
	$J[] = array( 't' => $v['t0'], 'k' => 'arrive', 'x' => 'direct' === $src['k'] ? 'Arrived directly, or the source is not known.' : 'Arrived from ' . $src['n'] . '.', 'path' => $T ? $T[0]['path'] : '/', 'tab' => 1, 'pv' => '', 'ev' => '' );
	$tabseen = array(); $seen = array(); $home = null; $pvtab = array(); $titles = array();
	foreach ( $m['pages'] ?? array() as $p ) $pvtab[ $p[0] ] = $p[3];
	$add = function ( $k, $x, $t, $path, $tab = 1, $pv = '', $ev = '' ) use ( &$J ) { $J[] = array( 't' => $t, 'k' => $k, 'x' => $x, 'path' => $path, 'tab' => $tab, 'pv' => $pv, 'ev' => $ev ); };
	$lastpath = null;
	foreach ( $T as $x ) {
		if ( 'page' === $x['y'] ) {
			$g = $x['g']; $tab = $g[3] ?? 1; $pv = $g[0] ?? ''; $ti = cbv_title_short( $x['title'], $x['path'] );
			if ( '' === $x['title'] && isset( $titles[ $x['path'] ] ) ) $ti = $titles[ $x['path'] ]; else $titles[ $x['path'] ] = $ti;
			if ( '/' === $x['path'] ) $ti = 'the home page'; else $ti = '“' . $ti . '”';
			if ( $m && $m['tabs'] > 1 && ! isset( $tabseen[ $tab ] ) && $tabseen ) $add( 'tab', 'Opened a new tab with ' . $ti . '.', $x['t'], $x['path'], $tab, $pv );
			elseif ( $lastpath === $x['path'] ) { if ( $g && 'reload' === $g[4] ) $add( 'reload', 'Loaded ' . $ti . ' again.', $x['t'], $x['path'], $tab, $pv ); }
			else $add( 'page', ( isset( $seen[ $x['path'] ] ) ? 'Returned to ' : 'Opened ' ) . $ti . '.', $x['t'], $x['path'], $tab, $pv );
			$tabseen[ $tab ] = 1; $seen[ $x['path'] ] = 1; $lastpath = $x['path'];
			if ( $g && $g[5] >= $cfg['read_ms'] ) $add( 'read', 'Stayed active on ' . $ti . ' for ' . cbv_dur( $g[5] ) . ( $g[8] ? ', ' . $g[8] . '% of it shown' : '' ) . '.', $x['t'] + 1, $x['path'], $tab, $pv );
		} elseif ( 'ev' === $x['y'] ) {
			$known = preg_match( '/^(form|donation|tool)/', $x['name'] ) || in_array( $x['name'], array( 'outbound', 'download' ), true );
			$k = 'donation' === $x['name'] || 'form' === $x['name'] ? ( 'form' === $x['name'] && ! cbv_form_sure( $x['e'] ) ? 'form' : 'conv' ) : ( preg_match( '/^(form|donation|tool)/', $x['name'] ) ? 'form' : ( 'outbound' === $x['name'] ? 'click' : ( 'download' === $x['name'] ? 'download' : 'event' ) ) );
			$add( $k, cbv_event_text( $x ) . '.', $x['t'], $x['path'], $pvtab[ $x['pv'] ] ?? 1, $x['pv'], $known ? $x['name'] : 'site:' . $x['name'] );
		} else {
			$tx = array( 'copy' => cbv_copy_text( $x['x'] ), 'formerr' => 'The form “' . cbv_form_name( $x['x'] ) . '” showed an error', 'rage' => 'Clicked again and again on ' . $x['x'], 'error' => 'A script error happened on the page', 'nf' => 'Reached a page that does not exist' )[ $x['name'] ] ?? '';
			if ( $tx ) $add( 'copy' === $x['name'] ? 'copy' : 'trouble', $tx . '.', $x['t'], $x['path'], $pvtab[ $x['pv'] ] ?? 1, $x['pv'], $x['name'] );
		}
	}
	if ( $m && $m['tabs'] > 1 ) { // going back to an earlier tab: its active time starts again after another tab was active
		$S = array();
		foreach ( $m['pages'] as $p ) foreach ( cbv_spans( $p[11]['a'] ?? array(), PHP_INT_MAX ) as $s ) $S[] = array( $p[1] + $s[0], $p[3], $p, $s[0] );
		usort( $S, function ( $a, $b ) { return $a[0] <=> $b[0]; } );
		$cur = $S ? $S[0][1] : 0; $was = array( $cur => 1 );
		foreach ( $S as $s ) { if ( $s[1] !== $cur && isset( $was[ $s[1] ] ) && $s[3] > 1500 ) $add( 'switch', 'Went back to tab ' . $s[1] . ' (' . ( '/' === $s[2][2] ? 'the home page' : '“' . ( $titles[ $s[2][2] ] ?? $s[2][2] ) . '”' ) . ').', $s[0], $s[2][2], $s[1], $s[2][0] ); $cur = $s[1]; $was[ $cur ] = 1; }
	}
	$i = 0; foreach ( $J as &$j ) $j['_'] = $i++; unset( $j );
	usort( $J, function ( $a, $b ) { return $a['t'] <=> $b['t'] ?: $a['_'] <=> $b['_']; } );
	// the same kind of thing many times in a row becomes one step with a count
	$O = array(); $cnt = array();
	foreach ( $J as $j ) {
		$n = count( $O );
		if ( $n && $O[ $n - 1 ]['x'] === $j['x'] ) { $O[ $n - 1 ]['c'] = ( $O[ $n - 1 ]['c'] ?? 1 ) + 1; continue; }
		if ( 'event' === $j['k'] ) { if ( ( $cnt[ $j['x'] ] = ( $cnt[ $j['x'] ] ?? 0 ) + 1 ) > 2 ) continue; }
		if ( 'trouble' === $j['k'] ) { if ( ( $cnt['!'] = ( $cnt['!'] ?? 0 ) + 1 ) > 4 ) continue; }
		unset( $j['_'] ); $O[] = $j;
	}
	if ( count( $O ) > 40 ) { // keep what matters: arrival, conversions, actions, first and last pages
		$keep = array(); $n = count( $O );
		foreach ( $O as $i => $j ) if ( $i < 12 || $i >= $n - 8 || in_array( $j['k'], array( 'conv', 'form', 'click', 'download', 'copy' ), true ) ) $keep[] = $j;
		$O = array_slice( $keep, 0, 60 );
	}
	return $O;
}

/* ---------- everything for a list of visits ---------- */
/** Adds pu, puh, oc, jr, jm to one visit that already has m, sig and ats. */
function cbv_intel( $v ) {
	$cfg = cbv_intel_cfg();
	$T   = cbv_timeline( $v );
	$v['pu'] = cbv_purposes_of( $v, $T, $cfg );
	$v['puh'] = array();
	if ( count( $T ) > 1 && count( $T ) <= 60 ) { // how the first impression changed while the session went on
		$last = '';
		foreach ( $T as $x ) { $p = cbv_purposes_of( $v, $T, $cfg, $x['t'] )[0]; if ( $p['k'] !== $last ) { $v['puh'][] = array( 'k' => $p['k'], 'n' => $p['n'], 't' => $x['t'] ); $last = $p['k']; } }
		if ( count( $v['puh'] ) < 2 ) $v['puh'] = array();
	}
	$v['oc'] = cbv_outcome_of( $v, $T, $cfg );
	$v['jr'] = cbv_journey_of( $v, $T, $cfg );
	$mp = 0; foreach ( $T as $x ) if ( 'page' === $x['y'] && ! $x['g'] ) $mp = 1;
	$v['jm'] = $mp;
	return $v;
}

/** The steps and evidence for a few visits taken from a longer list. */
function cbv_visits_more( array $list ) {
	$by = array(); foreach ( $list as $v ) $by[ $v['id'] ] = $v;
	foreach ( array_chunk( $by, 300, true ) as $ch ) { cbv_enrich( $ch, array_values( array_unique( array_column( $ch, 's' ) ) ), min( array_column( $ch, 't0' ) ), max( array_column( $ch, 't1' ) ) + 1000, true ); $by = array_merge( $by, $ch ); }
	return array_values( $by );
}
/** Visits by their ids, with everything. */
function cbv_visits_by_id( array $ids ) {
	global $wpdb; $ids = array_values( array_unique( array_filter( array_map( 'cbv_uuid', $ids ) ) ) ); if ( ! $ids ) return array();
	$ids = array_slice( $ids, 0, 200 ); $in = implode( ',', array_fill( 0, count( $ids ), '%s' ) );
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT visit, site, t0 FROM ' . cbv_own_t()['sess'] . " WHERE visit IN ($in)", $ids ), ARRAY_A );
	$out = array(); $days = array();
	foreach ( $rows as $r ) $days[ $r['site'] . '|' . wp_date( 'Y-m-d', (int) ( $r['t0'] / 1000 ), cbv_tz() ) ] = 1;
	foreach ( array_keys( $days ) as $d ) { list( $s, $y ) = explode( '|', $d ); foreach ( cbv_visits( array( $s ), cbv_day_ms( $y )[0], cbv_day_ms( $y )[1] ) as $v ) if ( in_array( $v['id'], $ids, true ) ) $out[] = $v; }
	return cbv_visits_more( $out );
}
function cbv_sum_t() { global $wpdb; return $wpdb->prefix . 'cbv_sum'; }
/**
 * Adds everything new to the visits of a list (by reference, keyed by visit id): m, sg, cl, clw, pu, puh, oc, jr, jm.
 * $full: with the steps, evidence and single pages; without, only what lists and reports need (a month of visits is a big answer).
 */
function cbv_enrich( array &$visits, array $sites, $from_ms, $to_ms, $full = false ) {
	if ( ! $visits ) return;
	global $wpdb;
	$S  = cbv_sum_t(); $t = cbv_own_t(); $ver = cbv_intel_ver(); $now = time() * 1000;
	$in = implode( ',', array_fill( 0, count( $sites ), '%s' ) );
	$have = array(); $was = $wpdb->suppress_errors( true );
	$cols = 'visit, lite' . ( $full ? ', more' : '' );
	if ( count( $visits ) <= 400 ) $q = $wpdb->prepare( "SELECT $cols FROM $S WHERE visit IN (" . implode( ',', array_fill( 0, count( $visits ), '%s' ) ) . ') AND ver = %s', array_merge( array_keys( $visits ), array( $ver ) ) );
	else $q = $wpdb->prepare( "SELECT $cols FROM $S WHERE site IN ($in) AND t0 >= %d AND t0 < %d AND ver = %s", array_merge( $sites, array( $from_ms - 1000, $to_ms, $ver ) ) );
	foreach ( (array) $wpdb->get_results( $q, ARRAY_N ) as $r ) if ( isset( $visits[ $r[0] ] ) ) $have[ $r[0] ] = $r;
	foreach ( $have as $k => $r ) foreach ( $visits[ $k ]['e'] as $e ) if ( preg_match( '/^donation(-unverified|-undone|-repeat)?$/', $e[1] ) ) { unset( $have[ $k ] ); break; } // a gift can still be given back or confirmed: looked at every time
	$wpdb->suppress_errors( $was );
	$need = array();
	foreach ( $visits as $k => $v ) if ( ! isset( $have[ $k ] ) ) $need[] = $k;
	if ( $need ) {
		$M = cbv_measures( $need ); $sig = $att = $clk = array();
		foreach ( array_chunk( array_keys( $M ), 400 ) as $ch ) {
			$i2 = implode( ',', array_fill( 0, count( $ch ), '%s' ) );
			foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT visit, t, kind, path, info, pv FROM {$t['sig']} WHERE visit IN ($i2) ORDER BY t", $ch ), ARRAY_N ) as $r ) $sig[ $r[0] ][] = array( (int) $r[1], $r[2], $r[3], $r[4], $r[5] );
			foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT visit, att, els FROM {$t['pg']} WHERE visit IN ($i2) AND ( att LIKE '%%\"info\"%%' OR els <> '' )", $ch ), ARRAY_N ) as $r ) {
				$y = (array) json_decode( (string) $r[1], true ); foreach ( $y as $id => $x ) if ( is_array( $x ) && 'info' === $x[0] ) $att[ $r[0] ][ $id ] = $x;
				foreach ( (array) json_decode( (string) $r[2], true ) as $id => $x ) if ( ! empty( $x[1] ) && 'button' === ( $y[ $id ][0] ?? '' ) && '' !== (string) $y[ $id ][1] ) $clk[ $r[0] ][] = array( (int) ( $x[2] ?? 0 ), (string) $y[ $id ][1] ); // buttons that were clicked: when first, and their text
			}
		}
		$prev = array(); // when the same browser was here before
		foreach ( array_chunk( $need, 400 ) as $ch ) foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT a.visit, (SELECT MAX(b.t0) FROM {$t['sess']} b WHERE b.vid = a.vid AND b.site = a.site AND b.t0 < a.t0) p FROM {$t['sess']} a WHERE a.vid <> '' AND a.visit IN (" . implode( ',', array_fill( 0, count( $ch ), '%s' ) ) . ')', $ch ), ARRAY_N ) as $r ) $prev[ $r[0] ] = (int) $r[1];
		$rows = array();
		foreach ( $need as $k ) {
			$v = $visits[ $k ]; $v['m'] = $M[ $k ] ?? null; $v['sig'] = $sig[ $k ] ?? array(); $v['ats'] = $att[ $k ] ?? array(); $v['clk'] = $clk[ $k ] ?? array();
			$v = cbv_intel( $v );
			$m = $v['m']; $pages = $m['pages'] ?? null; if ( $m ) unset( $m['pages'] );
			$lite = array( 'm' => $m, 'pu' => array_map( function ( $p ) { unset( $p['w'] ); return $p; }, $v['pu'] ), 'oc' => array( 'k' => $v['oc']['k'], 'b' => $v['oc']['b'], 'a' => $v['oc']['a'], 'ab' => $v['oc']['ab'] ), 'jm' => $v['jm'], 'pr' => $prev[ $k ] ?? 0 );
			$more = array( 'pages' => $pages, 'pw' => array_column( $v['pu'], 'w' ), 'puh' => $v['puh'], 'ow' => $v['oc']['w'], 'jr' => $v['jr'] );
			$have[ $k ] = array( $k, $lite, $more );
			if ( $now - max( $v['t1'], $m['end'] ?? 0 ) > 2 * HOUR_IN_SECONDS * 1000 ) $rows[] = array( $k, $v['s'], $v['t0'], $ver, wp_json_encode( $lite ), wp_json_encode( $more ) );
		}
		$was = $wpdb->suppress_errors( true );
		foreach ( array_chunk( $rows, 200 ) as $ch ) {
			$a = array(); foreach ( $ch as $r ) foreach ( $r as $x ) $a[] = $x;
			$wpdb->query( $wpdb->prepare( "REPLACE INTO $S (visit, site, t0, ver, lite, more) VALUES " . implode( ',', array_fill( 0, count( $ch ), '(%s,%s,%d,%s,%s,%s)' ) ), $a ) );
		}
		$wpdb->suppress_errors( $was );
	}
	$cfg = cbv_intel_cfg();
	foreach ( $visits as $k => &$v ) {
		$h = $have[ $k ]; $L = is_array( $h[1] ) ? $h[1] : json_decode( (string) $h[1], true );
		$v['m'] = $L['m']; $v['pu'] = $L['pu']; $v['oc'] = $L['oc']; $v['jm'] = $L['jm']; $v['pr'] = $L['pr'] ?? 0;
		if ( $v['m'] ) { if ( $v['m']['end'] > $v['t1'] ) $v['t1'] = (int) $v['m']['end']; $v['m']['sg'] = (object) $v['m']['sg']; }
		if ( $full ) {
			$X = is_array( $h[2] ?? null ) ? $h[2] : json_decode( (string) ( $h[2] ?? '' ), true );
			if ( $v['m'] ) $v['m']['pages'] = $X['pages'] ?: array();
			foreach ( $v['pu'] as $i => &$p ) $p['w'] = $X['pw'][ $i ] ?? array(); unset( $p );
			$v['puh'] = $X['puh']; $v['oc']['w'] = $X['ow']; $v['jr'] = $X['jr'];
		}
		list( $v['cl'], $v['clw'] ) = cbv_class( $v, $cfg );
	}
	unset( $v );
}

/* ---------- tables of this part ---------- */
define( 'CBV_INTEL_DB', '1' );
function cbv_intel_install() {
	global $wpdb; $c = $wpdb->get_charset_collate(); $p = $wpdb->prefix;
	$wpdb->query( "CREATE TABLE IF NOT EXISTS {$p}cbv_sum (visit char(36) NOT NULL, site varchar(8) NOT NULL, t0 bigint NOT NULL, ver char(8) NOT NULL, lite text NULL, more mediumtext NULL, PRIMARY KEY (visit), KEY site_t (site, t0)) $c" );
	$wpdb->query( "CREATE TABLE IF NOT EXISTS {$p}cbv_mem (k varchar(60) NOT NULL, site varchar(8) NOT NULL, first bigint NOT NULL, last bigint NOT NULL, n int NOT NULL DEFAULT 0, views int NOT NULL DEFAULT 0, en bigint NOT NULL DEFAULT 0, mn int NOT NULL DEFAULT 0, data mediumtext NULL, PRIMARY KEY (k), KEY last (last)) $c" );
	$wpdb->query( "CREATE TABLE IF NOT EXISTS {$p}cbv_mark (id bigint unsigned NOT NULL AUTO_INCREMENT, visit char(36) NOT NULL, t bigint NOT NULL, note varchar(500) NOT NULL DEFAULT '', at bigint NOT NULL, PRIMARY KEY (id), KEY visit (visit)) $c" );
	foreach ( array( 'cbv_sum', 'cbv_mem', 'cbv_mark' ) as $x ) if ( ! $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $p . $x ) ) ) return false;
	update_option( 'cbv_intel_db', CBV_INTEL_DB, false );
	return true;
}
add_action( 'init', function () { if ( get_option( 'cbv_intel_db' ) !== CBV_INTEL_DB ) cbv_intel_install(); }, 5 );
/* attention details are big: kept 90 days (setting "days"), the numbers of the page view stay */
add_action( 'cbv_daily', function () {
	global $wpdb; $d = max( 14, (int) cbv_intel_cfg()['days'] );
	$wpdb->query( $wpdb->prepare( 'UPDATE ' . cbv_own_t()['pg'] . ' SET att = NULL, els = NULL WHERE t0 < %d AND att IS NOT NULL', ( time() - $d * DAY_IN_SECONDS ) * 1000 ) );
} );
