Website: Lawfecta (www.lawfecta.co), Brilliant Directories.

Goal: nobody should open the search results page www.lawfecta.co/search_results. Everyone who opens it must land on www.lawfecta.co/dela?tab=talent. A script in the head code box does this. It needs to be replaced with its new version.

Please do this one thing:

1. In Design Settings, Custom CSS / HEAD (the head code box), there is a script that starts with the line "DELA-No-Website-Dashboard, version 1.2.0". Replace that whole script, from its <script> tag to its </script> tag, with the script below, exactly as written. Leave everything else in the head box unchanged. If you cannot edit the head box, change nothing and say so.

Do not touch: the search results page itself, its settings or its design, member accounts, plans, prices, widgets, other pages, menus, email templates, redirect settings.

When done, report:
- whether the head box now holds "DELA-No-Website-Dashboard, version 1.3.0", and that "version 1.2.0" is gone;
- that there is only one copy of the script in the head box;
- anything you could not do, and why.

The script:

<script>
/* DELA-No-Website-Dashboard, version 1.3.0 (Stacey 2026-12-01: members never land on the website's own member dashboard, they always go to /dela).
   Paste in Brilliant Directories: Design Settings, Custom CSS / HEAD, the head code box, so it runs on every page before the page shows.
   1. Anyone who opens /account or /account/home (typed, bookmarked, the "go to your dashboard" link on the login page, a login redirect) is sent to /dela at once. The page is hidden first, so the dashboard never flashes.
   2. Every link on the page that points to /account or /account/home is changed to /dela, and a click on one added later still goes to /dela.
   3. (1.1.0) The other /account pages stay open because DELA sends members there (upgrade, usage, bookmarks). On those pages the website's left menu (Member ID, My Dashboard, Manage Listing, Account, Logout) is hidden, the page's own box fills the width and a "Back to DELA" link is put above it. The page's buttons and forms are not touched, so "Continue with Upgrade" works as before.
   4. (1.2.0, Stacey 2026-12-12: the email verification link landed on /account/contact) Every other /account page goes to /dela as well. Only the pages in the list kept_open below stay open, because DELA links to them: the upgrade pages, usage, bookmarks and writing articles.
   5. (1.3.0, Stacey 2026-12-21: nobody opens the website's search results page) Anyone who opens /search_results, logged in or not, with or without search words in the address, is sent to /dela?tab=talent. Links to /search_results on any page are changed to /dela?tab=talent. Dela AI itself decides what a visitor who is not logged in or a freelancer sees there.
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
  if (dest(location.pathname)) {
    try { document.documentElement.style.visibility = 'hidden'; } catch (e) { }
    location.replace(dest(location.pathname));
    return;
  }
  function sameSite(a) { return !a.host || a.host === location.host; }
  function ready(fn) { if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', fn); } else { fn(); } }

  var accountPage = clean(location.pathname).indexOf('/account/') === 0;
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
      if (a.getAttribute('href') && sameSite(a) && dest(a.pathname)) { a.setAttribute('href', dest(a.pathname)); }
    }
  }
  ready(function () {
    if (accountPage) { try { hideMenu(); } catch (e) { } }
    fix();
    show();
  });
  document.addEventListener('click', function (ev) {
    var a = ev.target;
    while (a && a.tagName !== 'A') { a = a.parentNode; }
    if (a && a.getAttribute && a.getAttribute('href') && sameSite(a) && dest(a.pathname)) { a.setAttribute('href', dest(a.pathname)); }
  }, true);
})();
</script>
