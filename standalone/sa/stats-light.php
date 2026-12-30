<?php
/** What the light door (chabad-stats/c.php) needs for a page view: the settings and the database, not the app. */
define( 'CBV_SA_DIR', dirname( __DIR__ ) );
if ( ! is_file( CBV_SA_DIR . '/config.php' ) ) { http_response_code( 503 ); exit( '{"ok":0}' ); }
define( 'ABSPATH', CBV_SA_DIR . '/' );
define( 'WP_CONTENT_DIR', CBV_SA_DIR . '/data' );
define( 'CBV_SA_VER', 'light' );
define( 'CBV_SA_PLUGIN', CBV_SA_DIR . '/chabad-stats' );
require CBV_SA_DIR . '/config.php';
require CBV_SA_DIR . '/sa/wp.php';
require CBV_SA_DIR . '/sa/db.php';
$GLOBALS['wpdb'] = new wpdb( DB_USER, DB_PASSWORD, DB_NAME, DB_HOST, $table_prefix ?? 'stats_' );
if ( ! $GLOBALS['wpdb']->ready ) { http_response_code( 503 ); exit( '{"ok":0}' ); }
$wpdb = $GLOBALS['wpdb'];
cbv_sa_load_options();
require CBV_SA_PLUGIN . '/base.php';
require CBV_SA_PLUGIN . '/net.php';
require CBV_SA_PLUGIN . '/collect.php';
