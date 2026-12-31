<?php
/**
 * Chabad Stats without WordPress: start-up. Loads config.php (or the installer when there is none),
 * the WordPress-compatible layer, then the Chabad Stats plugin folder (chabad-stats) exactly as WordPress would.
 */
defined( 'CBV_SA_DIR' ) || exit;
define( 'CBV_SA_VER', '3.0.0' );
define( 'CBV_SA_DB', '1' );

if ( PHP_VERSION_ID < 80000 ) { http_response_code( 500 ); exit( 'Chabad Stats needs PHP 8.0 or newer. This server has PHP ' . PHP_VERSION . '. Ask your host to switch this site to PHP 8.1 or newer.' ); }
if ( ! extension_loaded( 'mysqli' ) ) { http_response_code( 500 ); exit( 'Chabad Stats needs the PHP mysqli extension. Ask your host to turn it on.' ); }

if ( ! defined( 'CBV_SA_PLUGIN' ) ) define( 'CBV_SA_PLUGIN', is_dir( CBV_SA_DIR . '/chabad-stats' ) ? CBV_SA_DIR . '/chabad-stats' : dirname( CBV_SA_DIR ) . '/chabad-stats' );
define( 'ABSPATH', CBV_SA_DIR . '/' );
define( 'WP_CONTENT_DIR', CBV_SA_DIR . '/data' );
define( 'WP_CONTENT_URL', '' );

require CBV_SA_DIR . '/sa/wp.php';
require CBV_SA_DIR . '/sa/db.php';
require CBV_SA_DIR . '/sa/rest.php';
require CBV_SA_DIR . '/sa/admin.php';
require CBV_SA_DIR . '/sa/login.php';

if ( ! is_file( CBV_SA_DIR . '/config.php' ) ) {
	if ( defined( 'CBV_SA_CRON' ) ) exit( "Chabad Stats is not installed yet: open its address in a browser first.\n" );
	require CBV_SA_DIR . '/sa/install.php';
	cbv_sa_installer();
	exit;
}
require CBV_SA_DIR . '/config.php';
if ( ! defined( 'CBV_SA_URL' ) || ! defined( 'CBV_SA_KEY' ) || strlen( (string) CBV_SA_KEY ) < 32 ) { http_response_code( 500 ); exit( 'config.php is missing CBV_SA_URL or CBV_SA_KEY.' ); }
if ( ! defined( 'CBV_SA_HTTP_CRON' ) ) define( 'CBV_SA_HTTP_CRON', true ); // false when a server cron job runs cron.php

$GLOBALS['wpdb'] = new wpdb( DB_USER, DB_PASSWORD, DB_NAME, DB_HOST, $table_prefix ?? 'cbv_' );
if ( ! $GLOBALS['wpdb']->ready ) {
	http_response_code( 503 );
	header( 'Retry-After: 60' );
	exit( 'Chabad Stats can’t reach its database right now (' . htmlspecialchars( $GLOBALS['wpdb']->last_error ) . '). Try again in a minute; if it keeps happening, check the database details in config.php.' );
}

// like WordPress: request data arrives with slashes added; the code takes them off with wp_unslash()
$_GET = wp_slash( $_GET ); $_POST = wp_slash( $_POST ); $_COOKIE = wp_slash( $_COOKIE ); $_SERVER = wp_slash( $_SERVER );
$_REQUEST = array_merge( $_GET, $_POST );

$GLOBALS['wpdb']->suppress_errors( true );
cbv_sa_load_options();
$GLOBALS['wpdb']->suppress_errors( false );
if ( CBV_SA_DB !== get_option( 'cbv_sa_db' ) ) cbv_sa_core_tables();

// the plugin, as WordPress loads it
require CBV_SA_PLUGIN . '/chabad-stats.php';
if ( get_option( 'cbv_sa_ver' ) !== CBV_SA_VER . '/' . CBV_VER ) { // a new version: make or update the tables (WordPress: activation + admin_init)
	foreach ( $GLOBALS['cbv_sa_activation'] as $cb ) call_user_func( $cb );
	$cbv_first = (string) get_option( 'cbv_sa_first_site', '' );
	if ( '' !== $cbv_first ) { if ( ! cbv_sites_base() ) cbv_site_add( $cbv_first ); delete_option( 'cbv_sa_first_site' ); }
	update_option( 'cbv_sa_ver', CBV_SA_VER . '/' . CBV_VER, true );
}

/* Background jobs. Without a server cron job, they run right after a page or app request has been answered. */
register_shutdown_function( function () {
	do_action( 'shutdown' );
	if ( defined( 'DOING_CRON' ) || defined( 'CBV_SA_CRON' ) || ! CBV_SA_HTTP_CRON || ! cbv_sa_cron_due() ) return;
	if ( get_transient( 'cbv_sa_spawn' ) ) return;
	set_transient( 'cbv_sa_spawn', 1, 50 );
	if ( function_exists( 'fastcgi_finish_request' ) ) {
		@fastcgi_finish_request();
		ignore_user_abort( true );
		@set_time_limit( 120 );
		cbv_sa_cron_run( 55 );
	} else {
		wp_remote_post( home_url( '/cron.php?key=' . cbv_sa_cron_key() ), array( 'blocking' => false, 'timeout' => 0.5, 'sslverify' => false ) );
	}
} );
function cbv_sa_cron_key() { return substr( hash_hmac( 'sha256', 'cron', CBV_SA_KEY ), 0, 24 ); }

do_action( 'plugins_loaded' );
do_action( 'setup_theme' );
do_action( 'after_setup_theme' );
do_action( 'init' );
do_action( 'wp_loaded' );
