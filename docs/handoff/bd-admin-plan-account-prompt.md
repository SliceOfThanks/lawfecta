Website: Lawfecta (www.lawfecta.co), Brilliant Directories.

Goal: a member on membership plan 4 ("Admin - Blog Author") must be able to open the website's own /account pages, so that "Login To Create Post" in the admin area works. Every other member must still land on www.lawfecta.co/dela. Two small changes do this.

Please do these two things, in this order:

1. On the page with the address /dela (the page that holds the widget DELA-App), add the widget DELA-Plan-Flag to the page content, on its own line directly above the DELA-App widget. Place it the same way DELA-App is placed there (the widget shortcode with the name DELA-Plan-Flag). Leave everything else on that page unchanged. Stacey adds the DELA-Plan-Flag widget code herself before this step. If the widget DELA-Plan-Flag does not exist yet, stop, change nothing at all, and say so.

2. In Design Settings, Custom CSS / HEAD (the head code box), there is a script that starts with the line "DELA-No-Website-Dashboard, version 1.3.0". Replace that whole script, from its <script> tag to its </script> tag, with the script below, exactly as written. Leave everything else in the head box unchanged. If you cannot edit the head box, change nothing there and say so.

Do not touch: member accounts, membership plans and their posting settings, prices, the DELA-App widget and every other widget's code, other pages, menus, email templates, redirect settings.

When done, report:
- the ID of the /dela page, and its page content after the change, so it shows DELA-Plan-Flag directly above DELA-App;
- the ID of the widget DELA-Plan-Flag;
- whether the head box now holds "DELA-No-Website-Dashboard, version 1.4.0", and that "version 1.3.0" is gone;
- that there is only one copy of the script in the head box;
- anything you could not do, and why.

The script for step 2:

<script>
/* DELA-No-Website-Dashboard, version 1.4.0 (Stacey 2026-12-01: members never land on the website's own member dashboard, they always go to /dela).
   Paste in Brilliant Directories: Design Settings, Custom CSS / HEAD, the head code box, so it runs on every page before the page shows.
   1. Anyone who opens /account or /account/home (typed, bookmarked, the "go to your dashboard" link on the login page, a login redirect) is sent to /dela at once. The page is hidden first, so the dashboard never flashes.
   2. Every link on the page that points to /account or /account/home is changed to /dela, and a click on one added later still goes to /dela.
   3. (1.1.0) The other /account pages stay open because DELA sends members there (upgrade, usage, bookmarks). On those pages the website's left menu (Member ID, My Dashboard, Manage Listing, Account, Logout) is hidden, the page's own box fills the width and a "Back to DELA" link is put above it. The page's buttons and forms are not touched, so "Continue with Upgrade" works as before.
   4. (1.2.0, Stacey 2026-12-12: the email verification link landed on /account/contact) Every other /account page goes to /dela as well. Only the pages in the list kept_open below stay open, because DELA links to them: the upgrade pages, usage, bookmarks and writing articles.
   5. (1.3.0, Stacey 2026-12-21: nobody opens the website's search results page) Anyone who opens /search_results, logged in or not, with or without search words in the address, is sent to /dela?tab=talent. Links to /search_results on any page are changed to /dela?tab=talent. Dela AI itself decides what a visitor who is not logged in or a freelancer sees there.
   6. (1.4.0, Stacey 2026-12-24: "Login To Create Post" in the website's admin area landed on /dela) A member on a plan in the list admin_plans below (plan 4, Admin - Blog Author) opens every /account page as the website draws it: no move to /dela, the left menu stays, account links are left alone. Everyone else is sent to /dela as before. The widget DELA-Plan-Flag on the /dela page says which plan the logged-in member is on. The first time such a member opens an /account page after logging in, the page passes through /dela once and comes straight back; after that the browser remembers it until the login or logout page is opened. /search_results still goes to Talent for everyone.
   Notes are block comments only: the website may save this script on one line. */
(function () {
  var to = '/dela';
  function clean(path) {
    var p = String(path || '').toLowerCase();
    while (p.length > 1 && p.charAt(p.length - 1) === '/') { p = p.slice(0, -1); }
    return p;
  }
  /* The only /account pages a member may open. A page in this list also opens its own sub-pages (/account/upgrade/...). */
  var kept_open = ['/account/upgrade', '/account/usage', '/account/favorite-members', '/account/articles/add', '/account/articles/view'];
  function keptOpen(p) {
    for (var i = 0; i < kept_open.length; i++) { if (p === kept_open[i] || p.indexOf(kept_open[i] + '/') === 0) { return true; } }
    return false;
  }
  var talent = '/dela?tab=talent';
  /* Where a closed page sends its visitor: an empty answer means the page stays open. */
  function dest(path) {
    var p = clean(path);
    if (p === '/search_results') { return talent; }
    if (p === '/account' || (p.indexOf('/account/') === 0 && !keptOpen(p))) { return to; }
    return '';
  }
  /* The website plans whose members use the website's own /account pages (Stacey 2026-12-24): plan 4, Admin - Blog Author. */
  var admin_plans = ['4'];
  var plan_key = 'dela_bd_plan', back_key = 'dela_account_back';
  function isAdminPlan(v) {
    for (var i = 0; i < admin_plans.length; i++) { if (String(v) === admin_plans[i]) { return true; } }
    return false;
  }
  /* The website login this browser holds, when the page may read it. The plan is remembered for that login only. */
  function who() {
    var parts = String(document.cookie || '').split(';');
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split('=');
      if (kv.length > 1 && kv[0].split(' ').join('') === 'userid') { return kv.slice(1).join('='); }
    }
    return '';
  }
  function store() { try { return window.localStorage; } catch (e) { return null; } }
  function getKey(box, k) { try { return box ? String(box.getItem(k) || '') : ''; } catch (e) { return ''; } }
  function setKey(box, k, v) { try { if (box) { if (v) { box.setItem(k, v); } else { box.removeItem(k); } } } catch (e) { } }
  function tab() { try { return window.sessionStorage; } catch (e) { return null; } }
  function remembered() {
    var v = getKey(store(), plan_key), cut = v.indexOf('|');
    if (cut < 0) { return ''; }
    return v.slice(cut + 1) === who() ? v.slice(0, cut) : '';
  }
  var here = clean(location.pathname);
  /* The login and logout pages forget the plan: the next member in this browser starts fresh. */
  if (here === '/login' || here.indexOf('/login/') === 0 || here === '/logout' || here.indexOf('/logout/') === 0) { setKey(store(), plan_key, ''); }
  /* What the page itself says (DELA-Plan-Flag, when it ran before this script) wins over what the browser remembers. */
  var siteAdmin = isAdminPlan(typeof window.dela_bd_plan === 'undefined' ? remembered() : window.dela_bd_plan);
  function isAccount(p) { return p === '/account' || p.indexOf('/account/') === 0; }
  if (dest(location.pathname) && !(siteAdmin && isAccount(here))) {
    try { document.documentElement.style.visibility = 'hidden'; } catch (e) { }
    /* Keep the page that was asked for, so a member on an admin plan comes straight back from /dela. */
    if (isAccount(here)) { setKey(tab(), back_key, location.pathname + location.search); }
    location.replace(dest(location.pathname));
    return;
  }
  /* A page that holds DELA-Plan-Flag (the /dela page): remember an admin plan, forget any other, and send an admin plan back to the /account page it asked for. Once only: it goes back only when the browser kept the plan. */
  function learn() {
    if (typeof window.dela_bd_plan === 'undefined') { return; }
    var box = store(), back = getKey(tab(), back_key);
    setKey(tab(), back_key, '');
    if (!isAdminPlan(window.dela_bd_plan)) { setKey(box, plan_key, ''); siteAdmin = false; return; }
    setKey(box, plan_key, String(window.dela_bd_plan) + '|' + who());
    siteAdmin = true;
    if (back && isAccount(clean(back.split('?')[0])) && back.charAt(0) === '/' && back.charAt(1) !== '/' && isAdminPlan(remembered())) {
      try { document.documentElement.style.visibility = 'hidden'; } catch (e) { }
      location.replace(back);
    }
  }
  /* A link an admin plan may follow as it is: any /account page. */
  function adminOpen(path) { return siteAdmin && isAccount(clean(path)); }
  function sameSite(a) { return !a.host || a.host === location.host; }
  function ready(fn) { if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', fn); } else { fn(); } }

  var accountPage = clean(location.pathname).indexOf('/account/') === 0 && !siteAdmin;
  var shown = !accountPage;
  function show() {
    if (shown) { return; }
    shown = true;
    var st = document.getElementById('dela-acct-hide');
    if (st && st.parentNode) { st.parentNode.removeChild(st); }
  }
  if (accountPage) {
    /* Hide the page until the menu is gone, so it never flashes. Shown after 4 seconds whatever happens. */
    try {
      var st = document.createElement('style');
      st.id = 'dela-acct-hide';
      st.textContent = 'body{visibility:hidden}';
      (document.head || document.documentElement).appendChild(st);
    } catch (e) { shown = true; }
    setTimeout(show, 4000);
  }

  function text(el) { return String(el.textContent || '').toLowerCase(); }
  function isLogout(a) {
    var t = text(a);
    while (t.length && (t.charAt(0) === ' ' || t.charAt(0) === '-' || t.charAt(0) === String.fromCharCode(10))) { t = t.slice(1); }
    return (sameSite(a) && clean(a.pathname) === '/logout') || t.indexOf('logout') === 0 || t.indexOf('log out') === 0;
  }
  function accountLinks(el) {
    var n = 0, seen = {}, ls = el.getElementsByTagName('a');
    for (var i = 0; i < ls.length; i++) {
      var p = clean(ls[i].pathname);
      if (sameSite(ls[i]) && p.indexOf('/account') === 0 && !seen[p]) { seen[p] = 1; n++; }
    }
    return n;
  }
  function mainBox(skip) {
    var forms = document.getElementsByTagName('form');
    for (var i = 0; i < forms.length; i++) { if (!skip.contains(forms[i]) && !forms[i].contains(skip)) { return forms[i]; } }
    return document.getElementById('dela-app');
  }
  function hideMenu() {
    var links = document.getElementsByTagName('a');
    for (var i = 0; i < links.length; i++) {
      if (!isLogout(links[i])) { continue; }
      var main = mainBox(links[i]);
      if (!main) { return; }
      /* Climb from Logout to the biggest block that still leaves the page's own box out: that block is the menu */
      var menu = links[i];
      while (menu.parentNode && menu.parentNode !== document.body && !menu.parentNode.contains(main)) { menu = menu.parentNode; }
      if (menu === document.body || menu.contains(main)) { continue; }
      var tag = String(menu.tagName || '').toLowerCase();
      if (tag === 'header' || tag === 'nav' || tag === 'footer') { continue; }
      /* Only the account menu: it shows the Member ID or holds several account links. A Logout in the site header is left alone. */
      if (text(menu).indexOf('member id') < 0 && accountLinks(menu) < 4) { continue; }
      menu.style.display = 'none';
      var row = menu.parentNode, col = main;
      while (col.parentNode && col.parentNode !== row) { col = col.parentNode; }
      if (col.parentNode === row) {
        col.style.width = '100%';
        col.style.maxWidth = '100%';
        col.style.flex = '0 0 100%';
        col.style.marginLeft = '0';
        var back = document.createElement('p');
        back.id = 'dela-back';
        back.style.margin = '0 0 12px';
        var a = document.createElement('a');
        a.href = to;
        a.textContent = String.fromCharCode(8592) + ' Back to Dela AI';
        a.style.fontWeight = '600';
        back.appendChild(a);
        col.insertBefore(back, col.firstChild);
      }
      return;
    }
  }
  function fix() {
    var links = document.getElementsByTagName('a');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (a.getAttribute('href') && sameSite(a) && dest(a.pathname) && !adminOpen(a.pathname)) { a.setAttribute('href', dest(a.pathname)); }
    }
  }
  ready(function () {
    try { learn(); } catch (e) { }
    if (accountPage) { try { hideMenu(); } catch (e) { } }
    fix();
    show();
  });
  document.addEventListener('click', function (ev) {
    var a = ev.target;
    while (a && a.tagName !== 'A') { a = a.parentNode; }
    if (a && a.getAttribute && a.getAttribute('href') && sameSite(a) && dest(a.pathname) && !adminOpen(a.pathname)) { a.setAttribute('href', dest(a.pathname)); }
  }, true);
})();
</script>
