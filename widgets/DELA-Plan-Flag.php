<?php
/*
  DELA-Plan-Flag. Place this widget on the /dela page, above DELA-App.
  It tells the browser which website membership plan the logged-in member is on, and nothing else:
  one short script line that sets window.dela_bd_plan to the plan number, or to "0" when nobody is logged in.
  It never prints the member's ID, name or email.
  Stacey 2026-12-24: plan 4, Admin - Blog Author, may open the website's /account pages; everyone else goes to /dela.
  The list of admin plans lives in widgets/DELA-No-Website-Dashboard.html, not here.
  Version 1.0.0
*/
if (!function_exists('dela_pf_db_name')) {
  function dela_pf_db_name($w) {
    if (is_array($w) && isset($w['database']) && $w['database'] != '') { return $w['database']; }
    if (isset($GLOBALS['w']) && is_array($GLOBALS['w']) && isset($GLOBALS['w']['database'])) { return $GLOBALS['w']['database']; }
    return '';
  }
}

if (!function_exists('dela_pf_cookie_conflict')) {
  // A browser can hold two saved website logins. PHP reads only the first userid cookie,
  // which may be the older one, so the plan is not guessed when the two differ.
  function dela_pf_cookie_conflict() {
    $ids = array();
    $raw = isset($_SERVER['HTTP_COOKIE']) ? (string) $_SERVER['HTTP_COOKIE'] : '';
    foreach (explode(';', $raw) as $part) {
      $kv = explode('=', trim($part), 2);
      if (count($kv) == 2 && trim($kv[0]) == 'userid') {
        $n = (int) urldecode(trim($kv[1]));
        if ($n > 0 && !in_array($n, $ids)) { $ids[] = $n; }
      }
    }
    return count($ids) > 1;
  }
}

if (!function_exists('dela_pf_plan')) {
  function dela_pf_plan($w) {
    if (!class_exists('user') || !isset($_COOKIE['userid'])) { return 0; }
    if (dela_pf_cookie_conflict()) { return 0; }
    if (!user::isUserLogged($_COOKIE)) { return 0; }
    $uid = (int) $_COOKIE['userid'];
    if ($uid <= 0) { return 0; }
    $dbn = dela_pf_db_name($w);
    if ($dbn == '' || !function_exists('mysql') || !function_exists('mysql_fetch_assoc')) { return 0; }
    $res = mysql($dbn, 'SELECT subscription_id FROM users_data WHERE user_id=' . $uid . ' LIMIT 1');
    if (!$res) { return 0; }
    $row = mysql_fetch_assoc($res);
    if (!$row || !isset($row['subscription_id'])) { return 0; }
    $plan = (int) $row['subscription_id'];
    return $plan > 0 ? $plan : 0;
  }
}

$dela_pf_n = (int) dela_pf_plan(isset($w) ? $w : array());
echo '<script>window.dela_bd_plan="' . $dela_pf_n . '";</script>';
?>
