<?php
/* DELA-Invite: the public invite page (step 103). Place it on the page /invite (anyone may open it, logged in or not).
   Version 1.0.0. An invite link looks like /invite?ref=CODE. The page shows who invited the visitor (first name only),
   remembers the code in this browser, and sends them to join. Partnero's own script for affiliates goes on this
   same page, pasted from Partnero, once the Partnero account exists. data-api-staging is the DELA api address. */
$dela_member = '0';
if (class_exists('user') && isset($_COOKIE['userid']) && user::isUserLogged($_COOKIE)) { $dela_member = '1'; }
?>
<div id="dela-invite" data-mode="invite" data-view="invite" data-api="" data-api-staging="https://ojshgsxgsypbywtqhkch.supabase.co/functions/v1/api" data-code="SliceOfThanks/lawfecta" data-login-url="/login" data-page="/dela?tab=refer" data-member="<?php echo $dela_member; ?>"></div>
<script>
(function () {
  var root = document.getElementById('dela-invite');
  if (!root || root.getAttribute('data-started')) { return; }
  root.setAttribute('data-started', '1');
  var api = root.getAttribute('data-api') || root.getAttribute('data-api-staging');
  var code = root.getAttribute('data-code');
  var ref = '';
  try { ref = new URLSearchParams(location.search).get('ref') || ''; } catch (e) { ref = ''; }
  root.setAttribute('data-ref', ref.slice(0, 20));
  function add(src, done) {
    var s = document.createElement('script');
    s.src = src;
    s.onload = done;
    document.body.appendChild(s);
  }
  fetch(api + '/refer/code?c=' + encodeURIComponent(ref.slice(0, 20))).then(function (r) { return r.json(); }).then(function (b) {
    if (!b || (!b.base && !b.commit)) { return; }
    var cdn = b.base || ('https://cdn.jsdelivr.net/gh/' + code + '@' + b.commit);
    root.setAttribute('data-api', api);
    root.setAttribute('data-base', cdn);
    root.delaBoot = b;
    add(cdn + '/shared/dela-core.js', function () { add(cdn + '/app/dela-refer.js'); });
  }).catch(function () {});
})();
</script>
