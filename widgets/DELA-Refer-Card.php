<?php
/* DELA-Refer-Card: the Refer and earn card. Place it on the member dashboard. It hides itself while the program is off.
   Version 1.0.0. data-api-staging is the DELA Staging api address; data-api stays empty until the first push to Live.
   Uses the DELA-Auth helper widget to prove who the logged-in member is. Any member may use it while the
   referrals switch in the DELA admin area lets them; it does not need the DELA access list. */
$dela_pass = '';
$dela_why = 'auth_not_loaded';
if (function_exists('widget')) {
  $dela_lvl = ob_get_level();
  try {
    ob_start();
    widget('DELA-Auth', '', isset($w['website_id']) ? $w['website_id'] : 0, isset($w) ? $w : array());
    ob_get_clean();
  } catch (Throwable $dela_e) {
    while (ob_get_level() > $dela_lvl) { ob_end_clean(); }
  }
}
if (function_exists('dela_pass')) {
  $dela_pass = dela_pass(isset($w) ? $w : array());
  $dela_why = dela_why(isset($w) ? $w : array(), $dela_pass);
}
// A browser can hold two saved website logins (for example an older test account and the owner).
// PHP reads the first userid cookie, which may be the older one, so DELA refuses to guess and says how to fix it.
$dela_ids = array();
$dela_raw = isset($_SERVER['HTTP_COOKIE']) ? (string) $_SERVER['HTTP_COOKIE'] : '';
foreach (explode(';', $dela_raw) as $dela_part) {
  $dela_kv = explode('=', trim($dela_part), 2);
  if (count($dela_kv) == 2 && trim($dela_kv[0]) == 'userid') {
    $dela_n = (int) urldecode(trim($dela_kv[1]));
    if ($dela_n > 0 && !in_array($dela_n, $dela_ids)) { $dela_ids[] = $dela_n; }
  }
}
if (count($dela_ids) > 1) {
  $dela_pass = '';
  $dela_why = $dela_why . ',cookie_conflict,uids_' . implode('_', $dela_ids);
}
?>
<div id="dela-refer-card" data-mode="refer" data-view="card" data-api="" data-api-staging="https://ojshgsxgsypbywtqhkch.supabase.co/functions/v1/api" data-code="SliceOfThanks/lawfecta" data-login-url="/login" data-page="/refer" data-pass="<?php echo htmlspecialchars($dela_pass, ENT_QUOTES); ?>" data-why="<?php echo htmlspecialchars($dela_why, ENT_QUOTES); ?>"></div>
<script>
(function () {
  var root = document.getElementById('dela-refer-card');
  if (!root || root.getAttribute('data-started')) { return; }
  root.setAttribute('data-started', '1');
  var api = root.getAttribute('data-api') || root.getAttribute('data-api-staging');
  var pass = root.getAttribute('data-pass') || '';
  var why = root.getAttribute('data-why') || '';
  var code = root.getAttribute('data-code');
  root.removeAttribute('data-pass');
  function post(base) {
    return fetch(base + '/refer/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pass: pass, why: why }) }).then(function (r) { return r.json(); });
  }
  function add(src, done) {
    var s = document.createElement('script');
    s.src = src;
    s.onload = done;
    document.body.appendChild(s);
  }
  function load(base, boot) {
    var cdn = 'https://cdn.jsdelivr.net/gh/' + code + '@' + (boot.commit || 'main');
    root.setAttribute('data-api', base);
    root.setAttribute('data-base', cdn);
    root.delaBoot = boot;
    add(cdn + '/shared/dela-core.js', function () { add(cdn + '/refer/dela-refer.js'); });
  }
  post(api).then(function (b) {
    if (b.route === 'staging' && b.api) { return post(b.api).then(function (b2) { b2.staging = true; load(b.api, b2); }); }
    load(api, b);
  }).catch(function () {});
})();
</script>
