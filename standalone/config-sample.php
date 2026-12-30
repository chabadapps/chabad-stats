<?php
// Chabad Stats (standalone) settings. The installer writes config.php for you; this is only if you'd rather make it by hand.
// Keep config.php private: it has the database password and the secret key.
define( 'DB_NAME', 'chabadstats' );
define( 'DB_USER', 'chabadstats' );
define( 'DB_PASSWORD', '' );
define( 'DB_HOST', 'localhost' );
$table_prefix = 'stats_';

// The address Chabad Stats lives at, with https and no slash at the end.
define( 'CBV_SA_URL', 'https://stats.example.org' );
// A long random secret (64 letters and numbers). Changing it later signs everyone out and loses the saved email password.
define( 'CBV_SA_KEY', 'put-64-random-letters-and-numbers-here' );
// Background jobs run after visits. With a server cron job running cron.php, set this to false.
define( 'CBV_SA_HTTP_CRON', true );
