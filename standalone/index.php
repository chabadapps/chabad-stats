<?php
/**
 * Chabad Stats (standalone): every address on this site comes here.
 *   /                the app, shared links (/r/ /l/), short links (/q/) and pixels (/p/)   (chabad-stats/front.php)
 *   /login           signing in and out                     (sa/login.php)
 *   /wp-json/...     the app's API and the tracker          (sa/rest.php)
 *   /admin/...       settings and who can sign in           (sa/admin.php)
 * Only chabad-stats/c.php, the light door for page views, is opened directly.
 */
define( 'CBV_SA_DIR', __DIR__ );
require __DIR__ . '/sa/boot.php';

$cbv_path = '/' . ltrim( (string) parse_url( (string) wp_unslash( $_SERVER['REQUEST_URI'] ?? '/' ), PHP_URL_PATH ), '/' );
if ( preg_match( '#^/wp-json(/.*)?$#', $cbv_path, $m ) ) cbv_sa_rest_serve( $m[1] ?? '/' );
if ( isset( $_GET['rest_route'] ) ) cbv_sa_rest_serve( (string) wp_unslash( $_GET['rest_route'] ) );
if ( preg_match( '#^/admin(?:/([a-z-]+\.php))?/?$#', $cbv_path, $m ) ) cbv_sa_admin( $m[1] ?? 'index.php' );
if ( '/login' === rtrim( $cbv_path, '/' ) ) cbv_sa_login_page();
if ( '/robots.txt' === $cbv_path ) { header( 'Content-Type: text/plain; charset=utf-8' ); echo "User-agent: *\nDisallow: /\n"; exit; }
if ( '/favicon.ico' === $cbv_path ) { wp_redirect( get_site_icon_url(), 301 ); exit; }
status_header( 404 );
header( 'X-Robots-Tag: noindex' );
wp_die( 'There’s nothing at this address.', 'Not found', array( 'response' => 404 ) );
