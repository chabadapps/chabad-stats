<?php
/**
 * Chabad Stats without WordPress: signing in and out at /login.
 * After 8 wrong tries from one address, or 25 for one person, in 15 minutes, it waits.
 */
defined( 'CBV_SA_DIR' ) || exit;

function cbv_sa_login_next() {
	$n = isset( $_REQUEST['next'] ) && is_string( $_REQUEST['next'] ) ? wp_unslash( $_REQUEST['next'] ) : '';
	return preg_match( '#^/admin/[A-Za-z0-9./?=&_%-]*$#', $n ) ? $n : '';
}
function cbv_sa_login_page() {
	nocache_headers();
	header( 'X-Robots-Tag: noindex, nofollow' );
	header( 'X-Frame-Options: DENY' );
	header( 'Referrer-Policy: same-origin' );
	header( 'Content-Type: text/html; charset=utf-8' );
	$next = cbv_sa_login_next();
	$to   = '' !== $next ? home_url( $next ) : home_url( '/' );
	if ( isset( $_GET['signout'] ) && 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) { wp_clear_auth_cookie(); wp_redirect( home_url( '/login' ), 303 ); exit; }
	$err = ''; $user = '';
	if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
		$from = (string) ( $_SERVER['HTTP_ORIGIN'] ?? '' );
		$user = strtolower( trim( sanitize_text_field( (string) wp_unslash( is_string( $_POST['email'] ?? null ) ? $_POST['email'] : '' ) ) ) );
		$pw   = (string) wp_unslash( is_string( $_POST['pw'] ?? null ) ? $_POST['pw'] : '' );
		$ka = 'cbv_sa_li_' . md5( cbv_ip_real() ); $kb = 'cbv_sa_lu_' . md5( $user );
		$a  = (int) get_transient( $ka ); $b = (int) get_transient( $kb );
		if ( '' !== $from && 'null' !== $from && $from !== home_url() ) $err = 'Please sign in from this page.';
		elseif ( $a >= 8 || $b >= 25 ) $err = 'Too many wrong tries. Please wait 15 minutes and try again.';
		else {
			$u = wp_authenticate( $user, $pw );
			if ( ! is_wp_error( $u ) ) { delete_transient( $ka ); delete_transient( $kb ); wp_set_auth_cookie( $u->ID, true ); wp_redirect( $to, 303 ); exit; }
			set_transient( $ka, $a + 1, 15 * MINUTE_IN_SECONDS ); set_transient( $kb, $b + 1, 15 * MINUTE_IN_SECONDS );
			$err = 'That email or password isn’t right. Please try again.';
		}
	} elseif ( is_user_logged_in() ) { wp_redirect( $to, 302 ); exit; }
	cbv_front_login( $err, $user, home_url( '/login' ) . ( '' !== $next ? '?next=' . rawurlencode( $next ) : '' ) );
	exit;
}
