<?php
// Renders the DELA-Plan-Flag widget the way the /dela page would, with stand-ins for BD's login check and database.
// php tests/php/render_plan_flag.php <member id, or 0 for no userid cookie> <subscription_id in the row, or "norow"> <logged: 1 or 0> [raw Cookie header] [nodb]
class user { public static function isUserLogged($c) { return $GLOBALS['pf_logged'] === '1' && isset($c['userid']); } }
function mysql($db, $q) {
  $GLOBALS['pf_queries'][] = $q;
  return $GLOBALS['pf_plan'] === 'norow' ? false : 'res';
}
function mysql_fetch_assoc($r) { return array('subscription_id' => $GLOBALS['pf_plan']); }
$GLOBALS['pf_queries'] = array();
$GLOBALS['pf_plan'] = $argv[2];
$GLOBALS['pf_logged'] = $argv[3];
if ($argv[1] !== '0') { $_COOKIE['userid'] = $argv[1]; }
// The raw Cookie header the browser sent, to test two saved logins
if (isset($argv[4]) && $argv[4] !== '') { $_SERVER['HTTP_COOKIE'] = $argv[4]; }
$w = (isset($argv[5]) && $argv[5] === 'nodb') ? array() : array('database' => 'bd_db', 'website_id' => 1);
include __DIR__ . '/../../widgets/DELA-Plan-Flag.php';
// The query goes to stderr so a test can read it without changing what the page gets
fwrite(STDERR, implode("\n", $GLOBALS['pf_queries']));
