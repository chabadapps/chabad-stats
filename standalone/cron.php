<?php
/**
 * Chabad Stats (standalone): background jobs (weekly reports, visitor alerts, summaries, clean-up, the city and provider files).
 *
 * They run by themselves after visits. For exact timing, have the server run this every minute (or every 5):
 *   php /path/to/chabad-stats/cron.php
 *, then set CBV_SA_HTTP_CRON to false in config.php.
 * Or call https://your-address/cron.php?key=… (the key is shown in Settings → Background jobs).
 *
 * Also from the command line:
 *   php cron.php password you@example.org      set a new password (when the reset email doesn't arrive)
 *   php cron.php status                         when the jobs last ran and what is waiting
 *   php cron.php now                            run every waiting job right now
 */
define( 'CBV_SA_DIR', __DIR__ );
define( 'CBV_SA_CRON', true );
$cbv_cli = 'cli' === PHP_SAPI;
if ( $cbv_cli && empty( $_SERVER['REQUEST_URI'] ) ) $_SERVER['REQUEST_URI'] = '/cron.php';
require __DIR__ . '/sa/boot.php';

if ( ! $cbv_cli ) {
	header( 'Content-Type: text/plain; charset=utf-8' );
	header( 'X-Robots-Tag: noindex' );
	nocache_headers();
	if ( ! hash_equals( cbv_sa_cron_key(), (string) wp_unslash( $_GET['key'] ?? '' ) ) ) { status_header( 403 ); exit( "Wrong key.\n" ); }
	ignore_user_abort( true );
	@set_time_limit( 120 );
	echo 'ok ', cbv_sa_cron_run( 55 ), "\n";
	exit;
}

$cmd = $argv[1] ?? '';
if ( 'password' === $cmd ) {
	$u = get_user_by( 'email', (string) ( $argv[2] ?? '' ) );
	if ( ! $u ) { fwrite( STDERR, "Nobody with that email can sign in. People who can: " . implode( ', ', wp_list_pluck( get_users(), 'user_email' ) ) . "\n" ); exit( 1 ); }
	$pw = (string) ( $argv[3] ?? '' );
	if ( '' === $pw ) { fwrite( STDOUT, 'New password (at least 10 characters): ' ); if ( function_exists( 'shell_exec' ) && DIRECTORY_SEPARATOR === '/' ) @shell_exec( 'stty -echo' ); $pw = trim( (string) fgets( STDIN ) ); if ( DIRECTORY_SEPARATOR === '/' ) @shell_exec( 'stty echo' ); fwrite( STDOUT, "\n" ); }
	if ( strlen( $pw ) < 10 ) { fwrite( STDERR, "Too short: at least 10 characters.\n" ); exit( 1 ); }
	$GLOBALS['wpdb']->update( $GLOBALS['wpdb']->users, array( 'user_pass' => wp_hash_password( $pw ) ), array( 'ID' => $u->ID ) );
	echo "Password changed for {$u->user_email}.\n";
	exit;
}
if ( 'status' === $cmd ) {
	$last = (int) get_option( 'cbv_sa_cron_last', 0 );
	echo 'Last run: ', $last ? gmdate( 'Y-m-d H:i:s', $last ) . ' UTC (' . ( time() - $last ) . ' seconds ago)' : 'never', "\n";
	foreach ( cbv_sa_cron() as $t => $hooks ) foreach ( $hooks as $h => $L ) echo gmdate( 'Y-m-d H:i:s', $t ), ' UTC  ', $h, "\n";
	exit;
}
if ( 'now' === $cmd ) { // every waiting job, right now (to test, or after a long pause)
	$c = cbv_sa_cron(); $moved = array();
	foreach ( $c as $t => $hooks ) foreach ( $hooks as $h => $L ) foreach ( $L as $k => $e ) $moved[ time() - 1 ][ $h ][ $k ] = $e;
	cbv_sa_cron_save( $moved );
}
$n = cbv_sa_cron_run( 55 );
if ( in_array( '-v', $argv, true ) ) echo "Ran $n job(s).\n";
