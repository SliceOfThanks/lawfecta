// DELA admin area for the Lawfecta Team (Step 1). Every change is checked again on the server,
// saved with its history, and written to the audit log. Only owners can change things.
(function () {
  var D = window.DELA;
  var root = document.getElementById("dela-app");
  if (!D || !root) return;
  var m = D.mount(root);
  var app = m.app;
  app.classList.add("dela-adm");
  // Fix (82d check 2026-12-01): on a narrow screen each table row stacks, and each value is labelled with its column
  if (typeof MutationObserver !== "undefined") new MutationObserver(function () {
    [].forEach.call(app.querySelectorAll("table"), function (t) {
      var heads = [].map.call(t.querySelectorAll("thead th"), function (x) { return (x.innerText || x.textContent || "").trim(); });
      if (!heads.length) return;
      [].forEach.call(t.querySelectorAll("tbody tr"), function (tr) {
        [].forEach.call(tr.children, function (td, i) { if (td.tagName === "TD" && !td.hasAttribute("data-label")) td.setAttribute("data-label", heads[i] || ""); });
      });
    });
  }).observe(app, { childList: true, subtree: true });
  D.markAi(app);
  var h = D.h;
  var api = D.client(root, function () { body(h("div", { class: "notice bad", text: "Your sign in ended. Refresh the page." })); });
  var boot = api.boot || {};
  var me = boot.me || {};
  var isOwner = (me.staff || []).indexOf("owner") >= 0;
  var TABS = [["todo", "To do"], ["control", "Release Control"], ["guide", "Guide"], ["help", "Help Center"], ["training", "Dela AI training"], ["overview", "Overview"], ["access", "Access list"], ["people", "People"], ["plans", "Plans"], ["settings", "Settings"],
    ["switches", "Switches"], ["aifiles", "AI and files"], ["verify", "Verification"], ["catalog", "Tech catalog"], ["gigs", "Gigs"], ["meet", "Meetings and messages"], ["pay", "Payments"], ["disputes", "Disputes"], ["reviews", "Reviews and bench"], ["agencies", "Agencies"], ["recurring", "Recurring"], ["trials", "Trials"], ["usage", "Usage"], ["code", "Site code"], ["team", "Lawfecta Team"], ["pipeline", "Pipeline"], ["referrals", "Referrals"], ["move", "Move members"], ["security", "Security"], ["holds", "Holds"], ["discussions", "Discussions"], ["resources", "Resources"], ["vault", "Member Vault"], ["programs", "Programs"], ["products", "Products"], ["audit", "Audit log"], ["jobs", "Jobs"]];
  // Someone whose only team role is "growth" starts on the one page they may open
  // Step 98: the Team opens on To do (what waits on them); finance staff, who do no checks, on Release Control
  var mayCheck = (me.staff || []).some(function (x) { return x === "owner" || x === "reviewer" || x === "support"; });
  var current = (me.staff || []).length && (me.staff || []).every(function (x) { return x === "growth"; }) ? "pipeline" : mayCheck ? "todo" : "control";
  var mainEl = null;
  var tabsEl = null;

  function body(node) { D.clear(mainEl); mainEl.appendChild(node); }
  function ok(t) { D.toast(app, t); }
  function fail(e) { D.toast(app, D.errorText(e && e.message ? e.message : String(e)), true); }
  // Admin functions answer { ok, reason } for expected refusals
  function check(r) {
    var d = r && r.data;
    if (d && d.ok === false) throw new Error(d.reason || "error");
    return d;
  }
  function loading() { body(h("p", { class: "muted", text: "Loading..." })); }
  function ownerOnly(node) { return isOwner ? node : null; }

  var conflict = D.loginConflict(root);
  if (conflict) {
    D.clear(app);
    app.appendChild(h("div", { class: "wrap" }, h("div", { class: "card", style: "max-width:620px;margin:40px auto" },
      h("h1", { text: "Two website logins in this browser" }),
      h("p", { class: "notice", text: "Saved logins found for BD members " + conflict.join(" and ") + "." }),
      D.LOGIN_CONFLICT_TEXT.map(function (t) { return h("p", { text: t }); }))));
    return;
  }
  // Fix (step 98 check, 2026-11-29): this browser last used DELA as another member, who has not signed out of DELA, and the
  // website now names a Lawfecta Team account on this page. That can be an older website login the browser still holds,
  // so the admin area does not open on it: the person checks first (see D.whoBefore in shared/dela-core.js).
  var before = boot.route === "here" && (me.staff || []).length ? D.whoBefore(me, boot.expires_in_hours) : null;
  if (before) {
    D.clear(app);
    app.appendChild(h("div", { class: "wrap" }, h("div", { class: "card", id: "who-check", style: "max-width:600px;margin:40px auto;text-align:center" },
      h("h1", { text: "Lawfecta Team only" }),
      h("p", { class: "muted", text: "This page is for the Lawfecta Team." }),
      h("p", { class: "notice", style: "text-align:left", text: "This browser last used Dela AI as " + (before.name || "another member") + " (website member " + before.bd + "), who has not signed out of Dela AI. The website now says a Lawfecta Team account is logged in on this page. A browser can keep an older website login, so Dela AI does not open the admin area until you check." }),
      h("p", { class: "small", style: "text-align:left", text: "If you are " + (before.name || "that member") + ", click \"Sign out\", then log in again with your own account. If this is your own Lawfecta Team account, click \"This is my Lawfecta Team account\"." }),
      h("div", { class: "row", style: "justify-content:center;flex-wrap:wrap;gap:10px;margin-top:14px" },
        h("button", { class: "blue", type: "button", id: "who-signout", onclick: function (e) {
          e.currentTarget.disabled = true;
          D.whoForget();
          var out = function () { location.href = root.getAttribute("data-logout-url") || "/logout"; };
          api.signOut().then(out).catch(out);
        } }, "Sign out"),
        h("button", { class: "ghost", type: "button", id: "who-mine", onclick: function (e) {
          e.currentTarget.disabled = true;
          // A fresh page signs in again from the website's login; this browser now remembers the Team account
          D.whoSeen(me);
          var again = function () { location.reload(); };
          api.signOut().then(again).catch(again);
        } }, "This is my Lawfecta Team account")))));
    return;
  }
  if (boot.route === "here") D.whoSeen(me);
  else if (boot.route === "signed_out") D.whoForget();
  if (boot.route !== "here" || !(me.staff || []).length) {
    D.clear(app);
    app.appendChild(h("div", { class: "wrap" }, h("div", { class: "card", style: "max-width:560px;margin:40px auto;text-align:center" },
      h("h1", { text: "Lawfecta Team only" }), h("p", { class: "muted", text: "This page is for the Lawfecta Team. Log in with a Lawfecta Team account." }),
      // Test accounts share look-alike addresses, so say plainly which account this browser is signed in with
      me.person ? h("p", { class: "notice", style: "text-align:left", text: "You are signed in as " + (me.person.name || "a member") + (me.person.email ? " (" + me.person.email + ")" : "") + ", BD member " + me.person.bd_member_id + ". To use the admin area, use \"Sign out\" below, then log in with your Lawfecta Team account." }) : null,
      // Stacey 2026-11-19: this screen has its own way in and out, so nobody needs the website's header or footer here.
      // Signed in as someone else: "Sign out" ends the DELA session and the website login, as in the member area.
      // Not signed in: "Log in" opens the website's login page.
      h("div", { class: "row", id: "gate-acts", style: "justify-content:center;flex-wrap:wrap;gap:10px;margin-top:14px" },
        me.person ? h("button", { class: "blue", type: "button", id: "gate-signout", onclick: function (e) {
          e.currentTarget.disabled = true;
          D.whoForget();
          var out = function () { location.href = root.getAttribute("data-logout-url") || "/logout"; };
          api.signOut().then(out).catch(out);
        } }, "Sign out") : h("a", { class: "btn blue", id: "gate-login", href: root.getAttribute("data-login-url") || "/login" }, "Log in"),
        me.person ? h("a", { class: "btn ghost", id: "gate-dela", href: "/dela" }, "Open Dela AI") : null))));
    return;
  }

  // ---------- Step 15: the admin area in the compact workspace (switch new_layout) ----------
  // The pages sit in a sidebar, in groups that open and close; one account button holds My account, Appearance,
  // Member view and Sign out; on a phone a "Menu" button opens the same list. With the switch off the tab row below is used.
  var NLA = !!((me.switches || {}).new_layout);
  var GROUPS = [["", ["todo", "control", "guide"]], ["Members", ["overview", "access", "people", "team", "agencies", "pipeline", "referrals", "move"]], ["Plans and settings", ["plans", "settings", "switches", "help", "training", "aifiles", "catalog", "trials", "usage", "code"]],
    ["Marketplace", ["verify", "gigs", "meet", "reviews"]], ["Payments", ["pay", "disputes", "recurring"]], ["Safety", ["security", "holds", "discussions", "resources", "vault", "programs", "products", "audit", "jobs"]]];
  var LABEL = { account: "My account" };
  TABS.forEach(function (x) { LABEL[x[0]] = x[1]; });
  function pref(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem("dela.admin." + key) || "null");
      localStorage.setItem("dela.admin." + key, JSON.stringify(val));
    } catch (e) { /* the browser keeps no choices: the defaults apply */ }
    return val === undefined ? null : val;
  }
  var sideSlot = null, whereEl = null, topEl = null, acctMenu = null, navSheet = null;
  function svg(d) {
    var NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), pth = document.createElementNS(NS, "path");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "ic"); s.setAttribute("aria-hidden", "true"); pth.setAttribute("d", d); s.appendChild(pth);
    return s;
  }
  function groupOf(tab) { var g = GROUPS.filter(function (x) { return x[1].indexOf(tab) >= 0; })[0]; return g ? g[0] : ""; }
  function navList(inSheet) {
    var folded = !inSheet && pref("folded") === true, open = pref("groups") || [];
    var nav = h("nav", { class: inSheet ? "anav" : "nl-side anav" + (folded ? " mini" : ""), "aria-label": "Admin pages" });
    if (!inSheet) nav.appendChild(h("div", { class: "nl-brand" }, D.logo(root, 32), h("b", { text: "LAWFECTA ADMIN" })));
    if (!folded) GROUPS.forEach(function (g) {
      var isOpen = !g[0] || open.indexOf(g[0]) >= 0 || g[0] === groupOf(current), gid = "ag-" + g[0].split(" ").join("-") + (inSheet ? "-s" : "");
      if (g[0]) {
        nav.appendChild(h("button", { class: "nl-group", type: "button", "aria-expanded": String(isOpen), "aria-controls": gid, onclick: function () {
          var now = (pref("groups") || []).filter(function (x) { return x !== g[0]; });
          if (!isOpen) now.push(g[0]);
          pref("groups", now);
          // The group that holds the page in view stays open
          if (isOpen && g[0] === groupOf(current)) return;
          redrawNav(g[0]);
        } }, h("span", { text: g[0] }), svg(isOpen ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6")));
      }
      var box = h("div", { class: "nl-items", id: gid, hidden: !isOpen });
      g[1].forEach(function (k) {
        box.appendChild(h("button", { class: "nl-item", type: "button", "aria-current": k === current ? "page" : null, onclick: function () { closeNavSheet(); go(k); } }, h("span", { class: "lbl", text: LABEL[k] })));
      });
      nav.appendChild(box);
    });
    if (!inSheet) {
      nav.appendChild(h("div", { class: "nl-grow" }));
      var word = folded ? "Expand sidebar" : "Collapse sidebar";
      nav.appendChild(h("button", { class: "nl-item nl-fold", type: "button", "aria-label": folded ? word : null, "aria-expanded": String(!folded), title: folded ? word : null, onclick: function () { pref("folded", !folded); redrawNav(); var b = sideSlot.querySelector(".nl-fold"); if (b) b.focus(); } },
        svg(folded ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"), h("span", { class: "lbl", text: word })));
    }
    return nav;
  }
  function fitNav() {
    var s = sideSlot && sideSlot.firstChild;
    if (!s || window.innerWidth < 900) return;
    s.style.height = Math.max(320, window.innerHeight - Math.max(s.getBoundingClientRect().top, 0)) + "px";
  }
  function redrawNav(focusGroup) {
    if (!sideSlot) return;
    D.clear(sideSlot); sideSlot.appendChild(navList(false)); fitNav();
    if (whereEl) whereEl.textContent = LABEL[current] || "";
    if (navSheet) { var old = navSheet.sheet.querySelector(".anav"); if (old) old.replaceWith(navList(true)); }
    if (focusGroup) {
      var where = navSheet ? navSheet.sheet : sideSlot;
      var b = [].filter.call(where.querySelectorAll(".nl-group"), function (x) { return x.textContent === focusGroup; })[0];
      if (b) b.focus();
    }
  }
  function closeAcct(back) {
    if (!acctMenu) return;
    acctMenu.remove(); acctMenu = null;
    var b = topEl && topEl.querySelector(".acctbtn");
    if (b) { b.setAttribute("aria-expanded", "false"); if (back) b.focus(); }
  }
  function openAcct() {
    if (acctMenu) { closeAcct(true); return; }
    var ap = me.appearance || {};
    acctMenu = h("div", { class: "menu", role: "menu" },
      h("div", { class: "small muted", style: "padding:8px 12px", text: me.person.name + " (" + me.staff.join(", ") + ")" }),
      h("button", { role: "menuitem", type: "button", onclick: function () { closeAcct(); go("account"); } }, "My account"),
      ap.on ? [h("div", { class: "small muted", style: "padding:8px 12px 2px", text: "Appearance" })].concat([["device", "Match my device"], ["light", "Light"], ["dark", "Dark"]].map(function (o) {
        return h("button", { role: "menuitemradio", type: "button", "aria-checked": String(ap.mode === o[0]), onclick: function () {
          api.post("/me/appearance", { mode: o[0] }).then(function (x) { if (!x.ok) throw x; me.appearance = { on: true, mode: x.mode }; D.setTheme(app, x.mode); closeAcct(true); ok("Appearance: " + o[1]); })
            .catch(function (e) { fail(new Error((e && (e.reason || e.message)) || "error")); });
        } }, (ap.mode === o[0] ? "\u2713 " : "") + o[1]);
      })) : null,
      h("a", { role: "menuitem", href: "/dela" }, "Member view"),
      h("button", { role: "menuitem", type: "button", onclick: function () { D.whoForget(); api.signOut().then(function () { location.href = root.getAttribute("data-logout-url") || "/logout"; }); } }, "Sign out"));
    topEl.appendChild(acctMenu);
    topEl.querySelector(".acctbtn").setAttribute("aria-expanded", "true");
    var first = acctMenu.querySelector("button");
    if (first) first.focus();
  }
  function closeNavSheet(back) {
    if (!navSheet) return;
    navSheet.scrim.remove(); navSheet.sheet.remove();
    document.documentElement.style.overflow = navSheet.overflow;
    navSheet.behind.forEach(function (n) { n.removeAttribute("inert"); });
    navSheet = null;
    var b = topEl && topEl.querySelector(".amenu");
    if (b) { b.setAttribute("aria-expanded", "false"); if (back) b.focus(); }
  }
  function openNavSheet() {
    if (navSheet) { closeNavSheet(true); return; }
    var head = h("b", { tabindex: "-1", text: "Admin pages" });
    var sheet = h("div", { class: "nl-sheet full", role: "dialog", "aria-modal": "true", "aria-label": "Admin pages" },
      h("div", { class: "nl-sheethead" }, head, h("button", { class: "nl-x", type: "button", "aria-label": "Close menu", onclick: function () { closeNavSheet(true); } }, svg("M6 6l12 12M18 6L6 18"))), navList(true));
    var sc = h("div", { class: "nl-scrim", "aria-hidden": "true", onclick: function () { closeNavSheet(true); } });
    sheet.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      var f = sheet.querySelectorAll("button:not([hidden])"), list = [].filter.call(f, function (x) { return x.offsetParent !== null; }), at = sheet.getRootNode().activeElement;
      if (e.shiftKey && (at === list[0] || at === head)) { e.preventDefault(); list[list.length - 1].focus(); }
      else if (!e.shiftKey && at === list[list.length - 1]) { e.preventDefault(); list[0].focus(); }
    });
    var behind = [].slice.call(app.querySelectorAll(".nl-main"));
    behind.forEach(function (n) { n.setAttribute("inert", ""); });
    app.appendChild(sc); app.appendChild(sheet);
    navSheet = { scrim: sc, sheet: sheet, behind: behind, overflow: document.documentElement.style.overflow };
    document.documentElement.style.overflow = "hidden";
    topEl.querySelector(".amenu").setAttribute("aria-expanded", "true");
    head.focus();
  }
  function frameNew() {
    D.setTheme(app, (me.appearance || {}).mode);
    app.classList.add("nl");
    whereEl = h("span", { class: "where", text: LABEL[current] || "" });
    topEl = h("div", { class: "top" },
      h("button", { class: "ghost small amenu", type: "button", "aria-haspopup": "dialog", "aria-expanded": "false", onclick: openNavSheet }, "Menu"),
      whereEl,
      h("span", { class: "badge " + (me.environment === "live" ? "C" : "stage"), title: me.environment === "live" ? "Live: lawfecta.co, real members" : "Test mode on lawfecta.co: test data only", text: me.environment === "live" ? "Live" : "Test site" }),
      h("span", { class: "grow" }),
      h("button", { class: "ghost small acctbtn", type: "button", "aria-haspopup": "true", "aria-expanded": "false", onclick: openAcct }, me.person.name + " (" + me.staff.join(", ") + ")"));
    sideSlot = h("div", { class: "aside-slot" });
    mainEl = h("div", { class: "wrap awide" });
    tabsEl = null;
    D.clear(app);
    app.appendChild(h("div", { class: "nl-frame" }, sideSlot, h("div", { class: "nl-main" }, topEl, mainEl)));
    redrawNav();
    app.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeAcct(true); closeNavSheet(true); } });
    app.addEventListener("click", function (e) { if (acctMenu && !(e.target.closest && (e.target.closest(".menu") || e.target.closest(".acctbtn")))) closeAcct(); });
    window.addEventListener("scroll", fitNav, { passive: true });
    window.addEventListener("resize", fitNav);
  }
  // The address follows the page, so a reload stays there and a link can open a page
  // Fix (rerun of the step 98 check, 2026-11-29): the address kept the item of an earlier visit. It now names the item
  // being opened ("Do it now", a notice), or none.
  function syncAddress() {
    try {
      var u = new URL(location.href), item = pendingItem || "";
      if (u.searchParams.get("tab") === current && (u.searchParams.get("item") || "") === item) return;
      u.searchParams.set("tab", current);
      if (item) u.searchParams.set("item", item); else u.searchParams.delete("item");
      window.history.replaceState(null, "", u.pathname + u.search + u.hash);
    } catch (e) { /* the address stays */ }
  }

  function frame() {
    if (NLA) { frameNew(); return; }
    // "atop": the admin bar holds more buttons than the member bar, so on a narrow screen it wraps onto a second line
    var top = h("div", { class: "top atop" }, h("span", { class: "brand" }, D.logo(root), h("span", { text: "Dela AI Admin" })));
    top.appendChild(h("span", { class: "badge " + (me.environment === "live" ? "C" : "stage"), title: me.environment === "live" ? "Live: lawfecta.co, real members" : "Test mode on lawfecta.co: test data only", text: me.environment === "live" ? "Live" : "Test site" }));
    top.appendChild(h("span", { class: "grow" }));
    top.appendChild(h("span", { class: "small", style: "opacity:.85", text: me.person.name + " (" + me.staff.join(", ") + ")" }));
    // How DELA looks, the same choice as in the member area (UX review Phase 4 part D)
    var ap = me.appearance || {};
    D.setTheme(app, ap.mode);
    if (ap.on) {
      var look = h("select", { "aria-label": "Appearance", class: "small", style: "background:transparent;color:#fff;border:1px solid rgba(255,255,255,.45);border-radius:999px;padding:4px 10px" },
        [["device", "Match my device"], ["light", "Light"], ["dark", "Dark"]].map(function (o) { return h("option", { value: o[0], text: o[1], selected: ap.mode === o[0], style: "color:#1c2230" }); }));
      look.addEventListener("change", function () {
        api.post("/me/appearance", { mode: look.value }).then(function (x) { if (!x.ok) throw x; me.appearance = { on: true, mode: x.mode }; D.setTheme(app, x.mode); ok("Appearance saved"); })
          .catch(function (e) { fail(new Error((e && (e.reason || e.message)) || "error")); });
      });
      top.appendChild(look);
    }
    // My account: the team member's own sign-in email and where to change it and the password, without leaving the admin area
    top.appendChild(h("button", { class: "btn small ghost", type: "button", style: "color:#fff;border-color:rgba(255,255,255,.45);background:transparent", onclick: function () { go("account"); } }, "My account"));
    top.appendChild(h("a", { class: "btn small ghost", href: "/dela", style: "color:#fff;border-color:rgba(255,255,255,.45);background:transparent" }, "Member view"));
    // Sign out ends the DELA session, then logs out of Lawfecta too, the same as in the member area
    top.appendChild(h("button", { class: "btn small ghost", type: "button", style: "color:#fff;border-color:rgba(255,255,255,.45);background:transparent", onclick: function () {
      D.whoForget(); api.signOut().then(function () { location.href = root.getAttribute("data-logout-url") || "/logout"; });
    } }, "Sign out"));
    tabsEl = h("div", { class: "tabs", role: "tablist" });
    mainEl = h("div", { class: "wrap" });
    D.clear(app);
    app.appendChild(top);
    app.appendChild(tabsEl);
    app.appendChild(mainEl);
    drawTabs();
  }

  function drawTabs() {
    if (NLA) { redrawNav(); syncAddress(); return; }
    D.clear(tabsEl);
    TABS.forEach(function (t) {
      tabsEl.appendChild(h("button", { role: "tab", "aria-selected": String(t[0] === current), onclick: function () { go(t[0]); } }, t[1]));
    });
  }

  function go(tab) {
    current = tab;
    ctl.flow = null;
    if (controlTimer) { clearTimeout(controlTimer); controlTimer = null; }
    drawTabs();
    loading();
    ({ todo: todoTab, help: helpTab, training: trainingTab, account: accountTab, control: function () { controlTab(true); }, guide: guide, overview: overview, access: access, people: people, plans: plans, settings: settings, switches: switches, aifiles: aiFiles, verify: verifyTab, catalog: catalogTab, gigs: gigsTab, meet: meetTab, pay: payTab, disputes: disputesTab, reviews: reviewsTab, agencies: agenciesTab, recurring: recurringTab, trials: trialsTab, usage: usageTab, code: siteCodeTab, security: securityTab, team: team, pipeline: pipelineTab, referrals: referrals, move: moveTab, holds: holds, discussions: discussions, resources: resourcesTab, vault: vaultTab, programs: programs, products: productsTab, audit: audit, jobs: jobs })[tab]();
  }

  // Stripe's own settings that can break a payout (sandbox run 2026-11-12): money held for milestones sits on Lawfecta's
  // Stripe balance. If Stripe sends the balance to the bank by itself, a later payout to a freelancer fails.
  // A balance can be below zero (refunds went out after the balance was paid to the bank): write it with the word minus
  function bal(c) { return c < 0 ? "minus " + D.money(-c) : D.money(c); }
  function stripeWarnings(d) {
    var s = d.stripe_account, t = d.totals || {}, box = h("div", null);
    if (!s) return box;
    var words = { daily: "every day", weekly: "every week", monthly: "every month" };
    if (s.payout_interval && s.payout_interval !== "manual") box.appendChild(h("p", { class: "notice bad", text: "Stripe sends Lawfecta's balance to the bank by itself, " + (words[s.payout_interval] || s.payout_interval) + ". Money held for milestones leaves Stripe before it is released, and a payout to a freelancer then fails. In Stripe, set the payout schedule to Manual, and move only Lawfecta's own fees to the bank." }));
    if (typeof s.available_cents === "number") {
      var short = s.available_cents < (t.held_now || 0);
      box.appendChild(h("p", { class: short ? "notice bad" : "small muted", text: "Stripe balance available now: " + bal(s.available_cents) + ". Held for milestones in Dela AI: " + D.money(t.held_now || 0) + "." + (short ? " Stripe holds less than Dela AI owes. Payouts and releases can fail until the balance covers it." : "") }));
    }
    return box;
  }

  // ---------- My account ----------
  // The signed-in team member's own account only. Other people's accounts are managed on the People page and on the website.
  function accountTab() {
    body(h("div", { style: "max-width:760px" }, h("h1", { text: "My account" }),
      h("p", { class: "muted", text: "Signed in as " + me.person.name + " (" + me.staff.join(", ") + "). This page is about your own sign-in. It changes nothing for other members." }),
      D.accountCard(me)));
  }

  // ---------- Guide ----------
  // A plain-words manual for someone who has never seen DELA's admin area. Text only, nothing loads from the server.
  // Each section is a list of blocks: p (paragraph), note (highlighted tip), flow (path picture), steps (numbered),
  // terms (name and meaning), two (side by side boxes).
  var GUIDE = [
    ["g_start", "Start here", "What this admin area is and how to read it", [
      { p: "Dela AI is the part of Lawfecta where solo attorneys hand work to freelance paralegals. This admin area is where the Lawfecta Team runs it: who can use Dela AI, plans and prices, which features are on, and sending new versions to members." },
      { terms: [
        ["One site for the pilot", "The pilot runs on one site, lawfecta.co. Claude puts each new version on it after every automatic test has passed, and you test it there. The badge at the top, next to Dela AI Admin, says whether the site is still in test mode or is Live for real members."],
        ["Two copies, later", "Dela AI can also run as two copies: a test site where every new version goes first, and Live for real members, which gets a version only when you push it. The Releases tab was built for that. It is not needed while there is one site."],
        ["The ? buttons", "Click a ? next to a title or number to see what it means. Click it again to close it."],
        ["Show and Hide", "Long sections fold. Click Show to open one and Hide to close it. This browser remembers your choice."],
      ] },
      { note: "New here? Read One site for the pilot above first. Test site and Live, and How a version gets to Live, describe the two-copy setup that is not in use during the pilot." },
    ]],
    ["g_copies", "Test site and Live", "How it works when a second copy is set up (not during the pilot)", [
      { two: [
        ["Test site", "stage", ["Where you try every new version.", "Used by the Lawfecta Team and the people on its access list.", "Every new version runs here first, as soon as Claude finishes it.", "Claude builds and changes things here."]],
        ["Live", "live", ["The real copy.", "Used by real members.", "Changes only when you push a tested version.", "Claude never changes Live."]],
      ] },
      { p: "Each copy has its own database. Nothing typed on the test site ever shows up for real members. If a new version has a problem, it shows up on the test site, where nobody real is affected." },
      { terms: [["Testers", "Testers use the test site. Add them to the access list in the test site's admin area. Nobody needs to be sent between sites."]] },
    ]],
    ["g_push", "How a version gets to Live", "The six steps, from Claude's build to members", [
      { flow: ["Built on the test site", "Automatic tests", "Your ChatGPT test", "You mark it tested", "Push to Live", "15 minute watch"] },
      { steps: [
        ["Built on the test site", "Claude builds the change and switches the test site to it. It appears at the top of Release Control as Ready to test."],
        ["Automatic tests", "GitHub runs every automatic test on that exact code. The step turns green only when all of them pass."],
        ["Your ChatGPT test", "Claude gives you one test prompt. Paste it into ChatGPT and test the site with it. Send ChatGPT's report to Claude, who saves it with the version."],
        ["You mark it tested", "On Release Control, tick \"I tested this version on the test site and it is ready\"."],
        ["Push to Live", "Click Push to Live, enter your release password, then the 6 digit code sent to you. The button stays grey until steps 1 to 4 are done, and says what is missing."],
        ["15 minute watch", "Release Control shows each part of the push as it happens. Live is then checked every minute for 15 minutes. If all is well, the version shows as Live now."],
      ] },
    ]],
    ["g_moves", "What a push moves", "What goes to Live and what stays where it is", [
      { two: [
        ["Moves to Live", "ok", ["New screens.", "New server code.", "New database parts the version needs, such as a new table. These only add; nothing members saved is removed or changed."]],
        ["Stays on its own copy", "soft", ["Everything people did or entered: accounts, projects, messages, the audit log.", "Settings, plans, prices and switches.", "The access list and test accounts."]],
      ] },
      { note: "A push never copies data from the test site to Live. A price you change on the test site changes the test site only. To change it for real members, open the admin area on Live (the badge says Live) and make the same change there." },
      { p: "A brand new setting that comes with a version arrives on Live with its starting value. If it is still Open or Suggested, decide it on Live before you switch that feature on." },
    ]],
    ["g_back", "Going back", "Returning Live to an earlier version", [
      { steps: [
        ["Open History", "On Release Control, open the History section."],
        ["Pick the version", "Find the earlier version marked Was live before and click Go back to this."],
        ["Confirm", "Enter your release password and the code. It takes a few minutes."],
      ] },
      { p: "Going back changes the code only. Members keep everything they saved. If a version had a change that cannot be undone, History says so and going back past it is blocked." },
      { note: "During the 15 minute watch after a push, if Live becomes unhealthy, Dela AI goes back to the previous version by itself and alerts you." },
    ]],
    ["g_wrong", "When something goes wrong", "Pause, alerts and where to look", [
      { terms: [
        ["Emergency pause", "On the Live Overview page, pause all of Dela AI or one part (for example payments or AI help) in one click, with no push. Members see a short message. The Lawfecta Team keeps access. Turn it off the same way."],
        ["Alerts", "You get an email (and a text, once texts are set up) when Live fails 3 health checks in a row, when a push fails, when Dela AI goes back by itself, and after 5 wrong release passwords."],
        ["Problems count", "Problems, last 24 hours on Release Control should be 0. If not, open the Jobs page to see what failed and tell Claude."],
      ] },
      { note: "When in doubt, pause first, then tell Claude. A pause is safe and quick to undo." },
    ]],
    ["g_tabs", "Every page", "What each page in the menu is for", [
      { terms: [
        ["Release Control", "Where versions go from the test site to Live: both copies, the next version and its steps, Push to Live, history, activity and one-time setup."],
        ["Guide", "This page."],
        ["Overview", "A quick picture of this copy: people using it, who was turned away, open decisions, paused parts, the emergency pause and a test notice button."],
        ["Access list", "Who may open Dela AI while it is not open to everyone, added by BD member ID. The second list holds test accounts that Live sends to the test site."],
        ["People", "Everyone who has opened Dela AI, with their workspace (attorney or freelancer) and plan. Give someone a plan for testing, or place a hold."],
        ["Plans", "The eight plans, four per workspace, with price, fee and limits. Changes start as a draft and apply only when you approve them."],
        ["Settings", "Every business number (fees, minimums, deadlines, limits), grouped by topic. Each change keeps the old value, records why, and can be undone."],
        ["Switches", "Features stay off until you switch them on: Lawfecta Team only first, then Access list, then Everyone."],
        ["Lawfecta Team", "The people who run Dela AI and their roles: owner, reviewer, support, finance, growth."],
        ["Pipeline", "Attorneys the team is reaching out to: the counts by stage, who is stuck, and the address of the Team connector for ChatGPT and Claude."],
        ["Holds", "Pause new actions for one person while you check something, then release with a note."],
        ["Audit log", "Every sign in, refusal and change, with who and when. Nobody can edit or delete it."],
        ["Jobs", "Background work Dela AI does every minute, such as emails and reminders, and anything that failed and why."],
      ] },
    ]],
    ["g_team", "Help on each page", "\"How this page works\" at the top of seven pages, for the Lawfecta Team", [
      { p: "Seven pages have a \"How this page works\" button at the top. Click it to open a short list: what the page is for, what each main button does, what the member sees after, and the mistake to avoid. Click it again to close it. This browser remembers your choice for each page." },
      { terms: [
        ["To do", "Every check that waits on the Team, how long it has waited against the target, \"Do it now\", and the \"Daily summary\" card with its two choices."],
        ["Verification", "Freelancer LinkedIn checks (the two ticks, \"Checked\", \"More needed\", \"Not verified\") and attorney license checks (email or video call), and what the member sees after."],
        ["Agencies", "The business check: \"Business details are right\" or \"Ask for a change\", and seat limits."],
        ["Tech catalog", "The card \"Google Sheet\" (the sheet link, \"Read the sheet now\", a read that waits for you, \"Download the current catalog\"), \"Suggested by members\" with \"Copy as a row\", and the card \"Help addresses Dela AI reads\": Proposed and Confirmed, \"Confirm\", \"Reject\", \"Add and confirm\", and why a tool can show \"Needs you\"."],
        ["Dela AI training", "\"Category training\" (training for each top-level category) and \"State rules\" (what a playbook must contain in one state, with its source and dates), and the three buttons \"Save draft\", \"Make live\" and \"Retire\"."],
        ["Jobs", "Background jobs, the \"Six-hour check\" and its lines (the email service too), and the guided path cards for freelancers, attorneys and agencies."],
        ["Release Control", "What a version is, how Claude makes releases, \"Version history\", \"Activity\" and the release password."],
      ] },
    ]],
    ["g_who", "Who does what", "Claude, GitHub, you, and the services behind Dela AI", [
      { terms: [
        ["Claude", "Builds and tests every change, puts it on the test site, writes the notes for each version and the ChatGPT test prompt. Never touches Live."],
        ["GitHub", "Stores the code, runs the automatic tests, and does the push to Live after you approve it."],
        ["You (owner)", "Test with ChatGPT, mark versions tested, push to Live, go back if needed, and make the business decisions on Live."],
        ["Brilliant Directories", "The website, member accounts and logins. Dela AI sits inside BD pages and never sees BD passwords."],
        ["Supabase", "Where Dela AI's data and server code live. The test site and Live are two separate Supabase projects."],
      ] },
    ]],
    ["g_words", "Words you will see", "Short meanings for the terms on these pages", [
      { terms: [
        ["Version", "A numbered release of Dela AI, such as 0.2.0."],
        ["Commit", "The 7 character code GitHub gives saved code, such as 5c6f529. Each version points to one commit."],
        ["Database change", "A new part added to the database, such as a new table. Dela AI only adds; it never removes what members saved."],
        ["Worker", "Dela AI's background helper. It runs every minute to send emails, reminders and checks."],
        ["Release password", "Your private password for pushes and go backs. Keep it in your password manager. Never paste it in a chat."],
        ["Code", "The 6 digit number sent to you for each push. It works once, for a few minutes."],
        ["Watch", "The 15 minutes after a push when Live is checked every minute and sent back by itself if it fails."],
        ["Confirmed", "A business number you approved."],
        ["Suggested", "Claude's suggestion, waiting for your yes."],
        ["Open", "Not decided yet. Dela AI uses a safe default."],
      ] },
    ]],
    // Step 93b (Stacey 2026-11-27): when, where, how and why to get data back from a backup. The pictures were taken
    // in Supabase on 27 November 2026, up to the screen that shows the cost; no restore was run.
    ["g_backup", "Getting data back from a backup", "When you would need it, where it is done, how, why, and what it costs", [
      { p: "Why: Dela AI's database holds every workspace, document, gig, agreement, message and money record. If it is damaged, by a mistake, a bad release or a problem at Supabase, a backup is the only way back. Supabase makes one backup of the database every day by itself and keeps the last seven." },
      { note: "No restore has been tested yet. On 27 November 2026 Stacey decided not to pay for a test copy for now. Until one test has been done, treat a restore as unproven, and do the first one as a test copy (the first way below), never straight over the live site." },
      { terms: [
        ["What is in a backup", "The database: members' workspaces, documents and their versions, gigs, agreements, messages, the ledger, settings and switches."],
        ["What is not", "Files that members uploaded (they stay in Supabase Storage and a database restore does not touch them), the code (it is in GitHub), the secret keys for Stripe, the website, Brevo and the AI providers (a copy does not carry them), and members' logins and plans (they are on the website, which has its own backups)."],
        ["How much can be lost", "Everything written after the backup you choose. With one backup a day, that is up to 24 hours of work."],
        ["What it costs", "Restoring over the live site costs nothing. A separate copy is charged like any Supabase project while it exists: on 27 November 2026 the screen read 9.68 US dollars a month. Supabase charges by the hour, so a copy deleted the same day should come to a few cents (an estimate, not a quote)."],
        ["Where", "In Supabase, not in Dela AI: the project \"Lawfecta AI\", left menu \"Database\", then \"Backups\". Only the owner's Supabase login can open it."],
      ] },
      { two: [
        ["A separate copy (safe)", "ok", ["To test that backups work, once every three months", "To look at how something was yesterday without changing today", "To take back one thing that was deleted by mistake: Claude reads it from the copy and puts it into the live site", "The live site is never touched, and nobody is offline"]],
        ["Over the live site (last resort)", "warn", ["Only when the live data is damaged so badly that going back a day is better than repairing it", "Everything written since that backup is lost for every member", "The site is offline while it runs", "Only the owner starts it, after Claude has written down what would be lost"]],
      ] },
      { p: "How, the first way: a separate copy. Five steps." },
      { steps: [
        ["Open the backups page.", "Sign in to Supabase and open the project \"Lawfecta AI\". In the left menu click \"Database\", then \"Backups\", then the tab \"Restore to new project\". You see one line for each of the last seven days, each marked \"COMPLETED\".", "1-backups-list.jpg", "https://supabase.com/dashboard/project/ojshgsxgsypbywtqhkch/database/backups/restore-to-new-project"],
        ["Choose the backup.", "Click \"Restore\" at the right end of the line you want: the top line for a test, or the last one from before the damage. A panel opens that lists what is copied and what is not. Click the green button \"Continue\".", "2-restore-panel.jpg"],
        ["Name the copy and give it a password.", "In the box \"New Project Name\" type a name that cannot be taken for the live one, such as \"Dela AI restore drill\". Under \"Database password\" click the underlined words \"Generate a password\". You do not need to keep it for a test.", "3-name-and-password.jpg"],
        ["Read the cost, then confirm.", "Scroll to the bottom of the panel. It shows what the copy costs each month, and a warning that its disk is larger than your Spend Cap allows (the restore still completes). If you agree, click the green button \"Restore to new project\". This spends money, so only the owner clicks it.", "4-cost-and-confirm.jpg"],
        ["Tell Claude, then delete the copy.", "The copy shows in your list of projects after a few minutes. Tell Claude \"the restore is done\". Claude counts the members, workspaces, documents, gigs, agreements and messages in the copy, compares them with the live site and writes the result down. Then open the copy, click \"Project Settings\" at the bottom of the left menu, then \"General\", and click \"Delete project\" at the bottom of that page. Before you click, check that the name at the top of the page is the copy's name and not \"Lawfecta AI\"."],
      ] },
      { p: "How, the second way: over the live site. Five steps. Do this only with Claude in the conversation." },
      { steps: [
        ["Stop new writing.", "In this admin area open \"Security\" in the menu group \"Safety\" and turn on the emergency pause, so nobody saves anything while the data goes back."],
        ["Open the scheduled backups.", "In Supabase open the project \"Lawfecta AI\", left menu \"Database\", \"Backups\", tab \"Scheduled backups\".", "", "https://supabase.com/dashboard/project/ojshgsxgsypbywtqhkch/database/backups/scheduled"],
        ["Choose the last good backup.", "Find the last line from before the damage and click \"Restore\" on it. Read the warning: everything written after that backup is lost."],
        ["Confirm and wait.", "Confirm. The project is offline for some minutes. Wait until it shows as healthy again, then tell Claude."],
        ["Claude checks, then you open the site again.", "Claude checks the counts and the health address, puts back any database change that was released after the backup, and tells you what was lost. Then turn the emergency pause off."],
      ] },
      { terms: [
        ["If the whole project is gone", "The copy from the first way becomes the new home. It then needs, in this order: the server function put on it again (Claude), every secret key typed in again (you), the worker that runs every minute (Claude), and the three website widgets pointed at the new address (you, with code Claude sends). Uploaded files are not in the copy."],
        ["Back to any minute", "Supabase sells an add-on, \"Point in time\", that can go back to any minute instead of the last daily backup. It is the second tab on the Backups page. Worth turning on once real money moves every day. Your decision."],
        ["How you would know", "The six-hour check (menu \"Jobs\") and the uptime alert tell you when something is wrong. Neither one restores anything by itself."],
      ] },
    ]],
  ];

  function guideBlock(b) {
    if (b.p) return h("p", { class: "gd-p", text: b.p });
    if (b.note) return h("div", { class: "notice gd-note", text: b.note });
    if (b.flow) return h("ol", { class: "gd-flow", "aria-label": "The path to Live" }, b.flow.map(function (t, i) {
      return h("li", null, h("i", { "aria-hidden": "true", text: String(i + 1) }), h("span", { text: t }));
    }));
    if (b.steps) return h("ol", { class: "gd-steps" }, b.steps.map(function (s, i) {
      // A step may carry a picture of the screen (kept with the code, under docs/images/recovery) and a link to the page
      var link = s[3] && s[3].indexOf("https://") === 0 ? h("a", { class: "gd-link", href: s[3], target: "_blank", rel: "noopener", text: "Open this page" }) : null;
      var pic = s[2] ? h("img", { class: "gd-img", loading: "lazy", alt: "The screen for this step: " + s[0], src: (root.getAttribute("data-base") || "") + "/docs/images/recovery/" + s[2] }) : null;
      return h("li", null, h("i", { "aria-hidden": "true", text: String(i + 1) }), h("div", null, h("b", { text: s[0] }), h("span", { text: s[1] }), link, pic));
    }));
    if (b.terms) return h("dl", { class: "gd-terms" }, b.terms.map(function (t) {
      return h("div", null, h("dt", { text: t[0] }), h("dd", { text: t[1] }));
    }));
    if (b.two) return h("div", { class: "gd-two" }, b.two.map(function (c) {
      return h("div", { class: "gd-box " + c[1] }, h("h3", { text: c[0] }), h("ul", null, c[2].map(function (t) { return h("li", { text: t }); })));
    }));
    return null;
  }

  function guide() {
    var jump = function (id) {
      var sec = mainEl.querySelector("#sec-" + id);
      if (sec && sec.hidden) sec.parentElement.querySelector("button[aria-controls]").click();
      mainEl.querySelector("#" + id).scrollIntoView({ behavior: "smooth", block: "start" });
    };
    body(h("div", null, pageHead("Guide", "guide"),
      h("p", { class: "muted", text: "How the Dela AI admin area works, for anyone new to it. Pick a topic, or open a section below." }),
      h("div", { class: "card" }, h("h2", { text: "On this page" }), h("ol", { class: "gd-toc" }, GUIDE.map(function (g) {
        return h("li", null, h("button", { class: "linkish", type: "button", onclick: function () { jump(g[0]); } }, g[1]), h("span", { class: "muted small", text: g[2] }));
      }))),
      GUIDE.map(function (g, i) {
        return section(g[0], g[1], null, i === 0, null, h("div", { class: "gd" }, h("p", { class: "muted small gd-sub", text: g[2] }), g[3].map(guideBlock)));
      })));
  }

  // ---------- Overview ----------

  function overview() {
    api.get("/admin/overview").then(function (r) {
      var d = r.data;
      var stat = function (label, n, note, key) {
        var t = tipPair(key);
        return h("div", { class: "tile col" }, h("div", { class: "muted small" }, label, t[0] ? " " : null, t[0]), h("div", { class: "stat", text: String(n) }), note ? h("div", { class: "muted small", text: note }) : null, t[1]);
      };
      var dec = d.decisions || {};
      body(h("div", null,
        pageHead("Overview", "ov"),
        h("p", { class: "muted", text: d.access_mode === "everyone" ? "Dela AI is open to every member with a linked plan." : "Dela AI is open only to people on the access list and the Lawfecta Team." }),
        h("div", { class: "grid" },
          stat("People who opened Dela AI", d.people, d.signed_in_7d + " in the last 7 days", "ov_people"),
          stat("On the access list", d.access_list, null, "ov_access"),
          stat("Turned away (7 days)", d.denied_7d, "Not on the access list", "ov_denied"),
          stat("Decisions to make", (dec.O || 0) + (dec.R || 0), (dec.O || 0) + " open, " + (dec.R || 0) + " suggested, " + (dec.G || 0) + " need a gate", "ov_decisions"),
          stat("Plans not linked to BD", d.unmapped_plans, "Link them on the Plans page", "ov_unmapped"),
          stat("Switches on", d.switches_on, null, "ov_switches"),
          stat("Active holds", d.holds_active, null, "ov_holds")),
        emergencyCard(),
        guideCard(),
        h("div", { class: "card" }, titled("h2", "Check notices", "ov_notices"),
          h("p", { class: "muted small", text: "Sends a test notice to you. Email uses the service in the email.sender setting (log means it is recorded, not sent)." }),
          h("div", { class: "row" },
            h("button", { onclick: function () { api.post("/admin/test-notification", { email: false }).then(check).then(function () { ok("Test notice sent. Open the member view to see it."); }).catch(fail); } }, "Send an in-app notice"),
            h("button", { class: "ghost", onclick: function () { api.post("/admin/test-notification", { email: true }).then(check).then(function () { ok("Test email queued. The worker sends it within a minute."); }).catch(fail); } }, "Send a test email"))),
        section("ov_recent", "Recent activity", "ov_recent", true, null,
          h("ul", { class: "list" }, d.recent.map(function (a) { return h("li", { class: "small" }, h("strong", { text: a.action.split("_").join(" ") }), " by " + a.actor + " ", h("span", { class: "muted", text: D.dateTime(a.at) })); })))));
    }).catch(fail);
  }

  // ---------- The DELA guide (step 13): how many members it reaches and where they are ----------
  var GUIDE_STEPS = { firm: "Tell Dela AI about the firm", agency_profile: "Agency profile", pick_task: "Pick a first task", approve_playbook: "Approve the playbook", delegate: "Hand off steps", continue_delegation: "Handing off",
    verify: "License check before posting", post_gig: "Post the gig", invite: "Invite freelancers", review_proposals: "Compare proposals", next_task: "Next task",
    profile: "Finish the profile", verify_linkedin: "LinkedIn check", verify_waiting: "Waiting on the LinkedIn check", availability: "Confirm availability",
    invitations: "Answer invitations", new_gigs: "New gigs that fit", first_proposal: "First proposal", teach: "Teach Dela AI", restricted: "On hold" };
  function guideCard() {
    var box = h("div", { class: "card" }, h("h2", { text: "Dela AI guide" }), h("p", { class: "muted small", text: "Loading..." }));
    api.get("/admin/guide").then(function (r) {
      var d = r.data || {};
      D.clear(box);
      box.appendChild(h("h2", { text: "Dela AI guide" }));
      box.appendChild(h("p", { class: "muted small", text: "The proactive chat on members' Home pages, in the last 30 days. Each member is counted once per step they reached." }));
      box.appendChild(h("div", { class: "grid" },
        h("div", { class: "tile col" }, h("div", { class: "muted small", text: "Members who saw it" }), h("div", { class: "stat", text: String(d.people || 0) })),
        h("div", { class: "tile col" }, h("div", { class: "muted small", text: "Buttons chosen" }), h("div", { class: "stat", text: String(d.chose || 0) })),
        h("div", { class: "tile col" }, h("div", { class: "muted small", text: "Questions answered" }), h("div", { class: "stat", text: String(d.ai_replies || 0) })),
        h("div", { class: "tile col" }, h("div", { class: "muted small", text: "Paused" }), h("div", { class: "stat", text: String(d.paused || 0) })),
        h("div", { class: "tile col" }, h("div", { class: "muted small", text: "Gig alerts sent today" }), h("div", { class: "stat", text: String(d.alerts_today || 0) }))));
      var steps = Object.keys(d.steps || {});
      box.appendChild(steps.length ? h("ul", { class: "list" }, steps.sort(function (a, b) { return d.steps[b] - d.steps[a]; }).map(function (k) {
        return h("li", { class: "small" }, h("strong", { text: GUIDE_STEPS[k] || k }), ": " + d.steps[k] + (d.steps[k] === 1 ? " member" : " members"));
      })) : h("p", { class: "muted small", text: "No member has seen the guide yet." }));
    }).catch(function () { D.clear(box); box.appendChild(h("h2", { text: "Dela AI guide" })); box.appendChild(h("p", { class: "muted small", text: "Could not load the guide numbers." })); });
    return box;
  }

  // ---------- Emergency pause (no push needed; members see a short message, the team keeps working) ----------

  var PAUSE_AREAS = [["all", "All of Dela AI"], ["ai", "AI help"], ["checkout", "New payments"], ["payouts", "Payouts"], ["renewals", "Monthly renewals"], ["external", "Outside connections"], ["email", "Emails"], ["connector", "ChatGPT and Claude connector"], ["confidential", "Confidential materials"]];
  function emergencyCard() {
    var box = h("div", { class: "card" }, titled("h2", "Emergency pause", "ov_pause"), h("p", { class: "muted small", text: "Loading..." }));
    api.get("/admin/pause").then(function (r) {
      var p = r.data.pause || {};
      D.clear(box);
      titled("h2", "Emergency pause", "ov_pause").forEach(function (n) { if (n) box.appendChild(n); });
      box.appendChild(h("p", { class: "muted small", text: "Stops all of Dela AI or one part at once, without a push. Members see: \"" + r.data.message + "\" The Lawfecta Team keeps working. You get an email each time." }));
      if (p.all) box.appendChild(h("div", { class: "notice bad", text: "Dela AI is paused for members right now." }));
      box.appendChild(h("div", { class: "row" }, PAUSE_AREAS.map(function (a) {
        var on = !!p[a[0]];
        return h("button", { class: on ? "danger small" : "ghost small", disabled: !isOwner, onclick: function () {
          var why = prompt((on ? "Turn back on: " : "Pause: ") + a[1] + ". Why? (saved in the log)");
          if (why === null) return;
          api.post("/admin/pause", { area: a[0], on: !on, reason: why }).then(check).then(function () { ok(a[1] + (on ? " running again" : " paused")); overview(); }).catch(fail);
        } }, (on ? "Paused: " : "") + a[1]);
      })));
    }).catch(fail);
    return box;
  }

  // ---------- Access list ----------

  function access() {
    api.get("/admin/access").then(function (r) {
      var rows = r.data;
      var list = function (channel) {
        var mine = rows.filter(function (a) { return a.channel === channel; });
        if (!mine.length) return h("p", { class: "muted", text: "Nobody yet." });
        return h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "BD member ID" }), h("th", { text: "Name" }), h("th", { text: "Note" }), h("th", { text: "Added" }), h("th", { text: "" }))),
          h("tbody", null, mine.map(function (a) {
            return h("tr", null, h("td", { text: String(a.bd_member_id) }), h("td", { text: a.name || "Has not opened Dela AI yet" }), h("td", { text: a.note }), h("td", { text: D.date(a.granted_at) }),
              h("td", null, ownerOnly(h("button", { class: "ghost small", onclick: function () {
                if (!confirm("Remove " + (a.name || a.bd_member_id) + "? They are signed out of Dela AI right away.")) return;
                api.post("/admin/access/revoke", { id: a.id }).then(check).then(function () { ok("Removed"); access(); }).catch(fail);
              } }, "Remove"))));
          }))));
      };
      var idIn = h("input", { type: "number", min: "1", placeholder: "BD member ID", "aria-label": "BD member ID" });
      var noteIn = h("input", { placeholder: "Note (for example: test attorney)", "aria-label": "Note" });
      body(h("div", null,
        pageHead("Access list", "acc"),
        h("p", { class: "muted", text: "Find a member's ID in BD admin under Members. The Lawfecta Team can always open Dela AI." }),
        ownerOnly(h("div", { class: "card" }, titled("h2", "Add someone", "acc_add"), h("div", { class: "row", style: "margin-top:8px" }, idIn, noteIn,
          h("button", { onclick: function () {
            api.post("/admin/access/grant", { bd_member_id: idIn.value, channel: "access", note: noteIn.value }).then(check).then(function (d) { ok(d.duplicate ? "Already on that list" : "Added"); access(); }).catch(fail);
          } }, "Add")))),
        // The "Test site account" list is gone: each site has its own members (AI review 0.9.0, security 5)
        section("acc_list", "May open Dela AI", "acc_list", true, h("span", { class: "badge", text: String(rows.filter(function (a) { return a.channel === "access"; }).length) }), list("access"))));
    }).catch(fail);
  }

  // ---------- People ----------

  var planList = null;
  function loadPlans() { return planList ? Promise.resolve(planList) : api.get("/admin/plans").then(function (r) { planList = r.data; return planList; }); }

  var peopleQ = "";
  // Step 26: every firm logo, with a way to take one down. The firm's owner is told the reason.
  function firmLogosCard(card) {
    api.get("/admin/firm-logos").then(check).then(function (d) {
      D.clear(card);
      card.appendChild(h("h2", { text: "Firm logos" }));
      card.appendChild(h("p", { class: "muted", text: "Logos that firms uploaded. Freelancers see them next to the firm's name. Remove one only when it is offensive, misleading or not the firm's own; the firm's owner is told your reason and can upload another." }));
      var list = d.logos || [];
      if (!list.length) { card.appendChild(h("p", { class: "muted", text: "No firm has uploaded a logo yet." })); return; }
      card.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack" }, h("thead", null, h("tr", null, ["Logo", "Firm", "Owner", "Uploaded", "Action"].map(function (t) { return h("th", { text: t }); }))),
        h("tbody", null, list.map(function (l) {
          return h("tr", null,
            h("td", { "data-label": "Logo" }, l.logo_url ? h("img", { src: l.logo_url, alt: "Logo of " + l.firm, style: "width:56px;height:56px;object-fit:contain;border:1px solid #e6e7ec;border-radius:8px;background:#fff" }) : h("span", { class: "muted", text: "Could not be shown" })),
            h("td", { "data-label": "Firm", text: l.firm || "" }), h("td", { "data-label": "Owner", text: (l.owner || "") + (l.bd_member_id ? " (" + l.bd_member_id + ")" : "") }),
            h("td", { "data-label": "Uploaded", text: D.dateTime(l.updated_at) }),
            h("td", { "data-label": "Action" }, h("button", { class: "ghost small", type: "button", "aria-label": "Remove the logo of " + l.firm, onclick: function () {
              var why = prompt("Why are you removing this logo? The firm's owner is told this reason.");
              if (why === null) return;
              if (!why.trim()) { fail(new Error("Write a reason first.")); return; }
              api.post("/admin/firm-logos/remove", { org_id: l.org_id, reason: why }).then(check).then(function () { ok("Logo removed. The owner was told."); firmLogosCard(card); }).catch(fail);
            } }, "Remove logo")));
        })))));
    }).catch(function (e) { D.clear(card); card.appendChild(h("h2", { text: "Firm logos" })); card.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
  }
  // Step 149: the card "Profile audit" on the People page. The latest audit of one member by Dela AI: the date, the
  // score and the level of each criterion. The Lawfecta Team reads it for support. The one thing it can change is at the
  // foot: the owner and the support role can erase every stored audit of the member, with a reason for the activity log.
  // The first line says what is true of the card: nothing in it can be edited, and when the erase box is on it
  // (PA_ERASE_LINE, only on a card that shows an audit) that is the one action.
  // Who may erase is decided by the database (dela_profile_audit_erase: the owner and support); the card may be opened
  // by the owner, reviewer, support and finance (dela_profile_audit_admin). A role that may not erase sees no erase
  // box, no line about it, and a card that ends at "Nothing here can be edited."
  var PA_MAY_ERASE = (me.staff || []).some(function (x) { return x === "owner" || x === "support"; });
  var PA_INTRO = ". The latest audit of this member's freelancer profile by Dela AI. Attorneys never see it, and it does not change who is found in Talent. Nothing here can be edited.";
  var PA_ERASE_LINE = " The one action is erasing this member's audits, at the foot of this card.";
  // The card after an erase: no audit, and what was removed
  function profileAuditErased(card, p, d) {
    var n = function (k, one, many) { return k + " " + (k === 1 ? one : many); };
    D.clear(card);
    card.appendChild(h("h2", { text: "Profile audit" }));
    card.appendChild(h("p", { class: "muted small", text: (p.name || "(no name)") + ", BD " + p.bd_member_id + PA_INTRO }));
    card.appendChild(h("p", { text: "No profile audit yet." }));
    card.appendChild(h("p", { id: "pa-erased", role: "status", text: d.erased ? "Erased: " + n(d.audits, "audit", "audits") + " and " + n(d.items, "suggestion", "suggestions") + "." : "There was nothing to erase." }));
  }
  function profileAuditEraseForm(card, p) {
    var why = h("input", { type: "text", id: "pa-erase-reason", maxlength: "300", style: "width:100%" });
    var msg = h("p", { class: "small", id: "pa-erase-msg", role: "status" });
    var say = function (t, bad) { msg.textContent = t; msg.className = "small" + (bad ? " notice bad" : ""); };
    var btn = h("button", { class: "ghost", type: "button", id: "pa-erase", onclick: function () {
      var reason = why.value.trim();
      if (!reason) { say("Write the reason first.", true); why.focus(); return; }
      if (!confirm("Erase every profile audit of " + (p.name || "this member") + "? This cannot be undone. Their profile is not changed.")) return;
      btn.disabled = true; say("", false);
      api.post("/admin/profile-audit/erase", { bd: p.bd_member_id, reason: reason }).then(function (res) {
        var d = (res && res.data) || {};
        if (d.ok !== true) { btn.disabled = false; if (d.reason === "reason_needed") say("Write the reason first.", true); else fail(new Error(d.reason || "error")); return; }
        delete p.profile_audit;
        profileAuditErased(card, p, d);
      }).catch(function (e) {
        btn.disabled = false;
        if (e && e.status === 403) say("Only the owner or support can erase audits.", true); else fail(e);
      });
    } }, "Erase this member's audits");
    card.appendChild(h("div", { id: "pa-erase-box", style: "margin-top:14px" },
      h("p", { class: "small", text: "A member's audits hold short quotes from their profile. Erase them when a member asks, or when their profile held something it should not have." }),
      h("label", { "for": "pa-erase-reason", class: "small", style: "display:block;font-weight:600;margin:0 0 4px", text: "Reason (kept in the activity log)" }), why,
      h("div", { class: "row", style: "margin-top:8px" }, btn), msg));
  }
  function profileAuditCard(card, p) {
    D.clear(card);
    card.style.display = "";
    card.appendChild(h("h2", { text: "Profile audit" }));
    card.appendChild(h("p", { class: "muted", text: "Loading..." }));
    api.get("/admin/profile-audit?bd=" + encodeURIComponent(p.bd_member_id)).then(function (res) {
      var d = res.data || {};
      D.clear(card);
      card.appendChild(h("h2", { text: "Profile audit" }));
      var a = d.ok ? d.audit : null;
      card.appendChild(h("p", { class: "muted small", text: (p.name || "(no name)") + ", BD " + p.bd_member_id + PA_INTRO + (a && PA_MAY_ERASE ? PA_ERASE_LINE : "") }));
      if (!a) { card.appendChild(h("p", { text: d.ok ? "No profile audit yet." : D.errorText(d.reason || "not_found") })); return; }
      var open = (a.integrity || []).filter(function (g) { return g.status === "review"; });
      // Fix 3 of step 149: the date carries its year ("Dec 24, 2026, 5:49 PM"): an audit stays on this card past the turn of a year
      card.appendChild(h("p", { id: "pa-admin-date" }, h("strong", { text: "Date: " }), D.dateTimeYear(a.created_at), " | ", h("strong", { text: "Score: " }),
        a.held ? "Held until " + open.length + (open.length === 1 ? " item is" : " items are") + " cleared up" : a.score === null || a.score === undefined ? "None" : a.score + " of 100" + (a.band ? " (" + a.band + ")" : ""),
        " | ", h("strong", { text: "Audits so far: " }), String(d.audits || 1)));
      if (open.length) card.appendChild(h("ul", null, open.map(function (g) { return h("li", { text: "To clear up, " + g.label + ": " + (g.note || "no note") }); })));
      card.appendChild(h("div", { class: "scroll" }, h("table", null,
        h("thead", null, h("tr", null, h("th", { text: "Part" }), h("th", { text: "Criterion" }), h("th", { text: "Level" }), h("th", { text: "Reason" }))),
        h("tbody", null, [].concat.apply([], (a.parts || []).map(function (part) {
          return (part.criteria || []).map(function (c, i) {
            return h("tr", null,
              h("td", { "data-label": "Part", text: i ? "" : part.label + (!a.held && part.max !== undefined ? " (" + part.points + " of " + part.max + ")" : "") }),
              h("td", { "data-label": "Criterion", text: c.label }), h("td", { "data-label": "Level", text: c.na ? c.level_label : c.level + " " + c.level_label }),
              h("td", { "data-label": "Reason", class: "small", text: c.reason || "" }));
          });
        }))))));
      if (PA_MAY_ERASE) profileAuditEraseForm(card, p);
    }).catch(function (e) { D.clear(card); card.appendChild(h("h2", { text: "Profile audit" })); card.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
  }
  function people(q) {
    peopleQ = q || "";
    Promise.all([api.get("/admin/people?q=" + encodeURIComponent(q || "")), loadPlans()]).then(function (res) {
      var rows = res[0].data;
      var plansData = res[1].plans;
      var qIn = h("input", { placeholder: "Search name, email or BD member ID", value: q || "", "aria-label": "Search" });
      var logos = h("div", { class: "card", id: "firm-logos" }, h("h2", { text: "Firm logos" }), h("p", { class: "muted", text: "Loading..." }));
      firmLogosCard(logos);
      var auditCard = h("div", { class: "card", id: "profile-audit", style: "display:none" });
      body(h("div", null,
        pageHead("People", "people"),
        h("div", { class: "row" }, qIn, h("button", { onclick: function () { people(qIn.value); } }, "Search")),
        h("div", { class: "card scroll" }, h("table", null,
          h("thead", null, h("tr", null, h("th", { text: "Person" }), h("th", { text: "Workspaces and plans" }), h("th", { text: "Flags" }), h("th", { text: "Actions" }))),
          h("tbody", null, rows.map(function (p) {
            var sides = p.sides.length ? p.sides.map(function (s) { return h("div", { text: D.SIDE[s.side] + ": " + s.plan_code + (s.plan_source === "staff_grant" ? " (set by team)" : "") }); }) : h("span", { class: "muted", text: "No workspace yet" });
            var flags = [p.staff.length ? "Team: " + p.staff.join(", ") : "", p.access ? "Access list" : "", p.staging_tester ? "Test site tester" : "", p.status !== "active" ? p.status : ""].filter(Boolean).join(" | ");
            return h("tr", null,
              h("td", null, h("strong", { text: p.name || "(no name)" }), h("div", { class: "muted small", text: "BD " + p.bd_member_id + (p.email ? " | " + p.email : "") }), h("div", { class: "muted small", text: "Last seen " + D.dateTime(p.last_seen_at) })),
              h("td", null, sides), h("td", { class: "small", text: flags }),
              h("td", null, ownerOnly(sideForm(p, plansData)), h("button", { class: "ghost small", style: "margin-top:6px", onclick: function () {
                var why = prompt("Why are you placing a hold? Members see a short notice that some actions are paused.");
                if (!why) return;
                api.post("/admin/holds", { bd_member_id: p.bd_member_id, reason: why, severity: "medium" }).then(check).then(function () { ok("Hold placed"); }).catch(fail);
              } }, "Place hold"),
              p.profile_audit ? h("button", { class: "ghost small", style: "margin-top:6px", type: "button", "aria-label": "Profile audit of " + (p.name || "this member"), onclick: function () {
                profileAuditCard(auditCard, p);
                if (auditCard.scrollIntoView) auditCard.scrollIntoView({ block: "nearest" });
              } }, "Profile audit") : null));
          })))),
        h("p", { class: "muted small", text: "Showing up to 50 people, most recently seen first." }), auditCard, logos));
    }).catch(fail);
  }

  function sideForm(p, plansData) {
    var sel = h("select", { "aria-label": "Plan to give" }, h("option", { value: "", text: "Give a workspace and plan..." }),
      plansData.map(function (pl) { return h("option", { value: pl.side + ":" + pl.code, text: pl.name }); }));
    var wrap = h("div", { class: "row" }, sel, h("button", { class: "small", onclick: function () {
      if (!sel.value) return;
      var parts = sel.value.split(":");
      api.post("/admin/sides/grant", { bd_member_id: p.bd_member_id, side: parts[0], plan_code: parts[1] }).then(check).then(function () { ok("Done. It applies on their next page load."); people(peopleQ); }).catch(fail);
    } }, "Give"));
    p.sides.filter(function (s) { return s.plan_source === "staff_grant"; }).forEach(function (s) {
      wrap.appendChild(h("button", { class: "ghost small", onclick: function () {
        api.post("/admin/sides/release", { bd_member_id: p.bd_member_id, side: s.side }).then(check).then(function () { ok("Back on their BD plan from their next sign in"); people(peopleQ); }).catch(fail);
      } }, "Use BD plan for " + D.SIDE[s.side]));
    });
    return wrap;
  }

  // ---------- Plans ----------

  function plans() {
    planList = null;
    loadPlans().then(function (d) {
      var feats = d.features;
      var sideCard = function (side) {
        var mine = d.plans.filter(function (p) { return p.side === side; });
        var fs = feats.filter(function (f) { return f.side === side || f.side === "both"; });
        var head = h("tr", null, h("th", { text: "" }), mine.map(function (p) { return h("th", null, h("div", { text: p.name.replace(D.SIDE[side] + " ", "") }), p.draft ? h("span", { class: "badge O", text: "Draft waiting" }) : null); }));
        var cell = function (p, fn) { return h("td", { text: p.approved ? fn(p.approved) : "" }); };
        var rows = [
          h("tr", null, h("th", { text: "Monthly price" }), mine.map(function (p) { return cell(p, function (v) { return D.money(v.monthly_cents); }); })),
          h("tr", null, h("th", { text: "Yearly price" }), mine.map(function (p) { return cell(p, function (v) { return v.annual_cents === null ? "None" : D.money(v.annual_cents); }); })),
          h("tr", null, h("th", { text: "Platform fee for this side" }), mine.map(function (p) { return cell(p, function (v) { return D.pct(v.fee_bps); }); })),
          h("tr", null, h("th", { text: "BD plan ID" }), mine.map(function (p) { return h("td", null, p.bd_plan_id ? String(p.bd_plan_id) : h("span", { class: "badge O", text: "Not linked" })); })),
          h("tr", null, h("th", { text: "Members on it" }), mine.map(function (p) { return h("td", { text: String(p.members) }); })),
        ].concat(fs.map(function (f) {
          return h("tr", null, h("th", null, h("span", { text: f.label + (f.period === "month" && f.label.indexOf("month") < 0 ? " (per month)" : "") + (f.unit === "MB" ? " (MB)" : "") }), " ", h("span", { class: "badge " + f.status, text: D.STATUS[f.status] })),
            mine.map(function (p) {
              var x = p.approved && p.approved.features[f.key];
              if (!x) return h("td", { text: "" });
              if (!x.enabled) return h("td", { class: "muted", text: f.kind === "flag" ? "No" : "Not included" });
              return h("td", { text: f.kind === "flag" ? "Yes" : x.limit === null ? "No cap" : String(x.limit) });
            }));
        }));
        rows.push(h("tr", null, h("th", { text: "" }), mine.map(function (p) { return h("td", null, ownerOnly(h("button", { class: "small", onclick: function () { editPlan(p, fs); } }, p.draft ? "Review draft" : "Edit"))); })));
        return section("plans_" + side, D.SIDE[side] + " plans", "plans_side", true, null, h("div", { class: "scroll", style: "margin-top:8px" }, h("table", null, h("thead", null, head), h("tbody", null, rows))));
      };
      body(h("div", null, pageHead("Plans", "plans"),
        h("p", { class: "muted", text: "Attorneys and freelancers have separate plans. Each side pays its own fee. Edits are saved as a draft; approving the draft applies it to everyone on that plan right away, and the old version is kept on record." }),
        sideCard("attorney"), sideCard("freelancer"), h("div", { id: "custom-plans-host" })));
      var cph = mainEl.querySelector("#custom-plans-host");
      if (cph) customPlans(cph);
    }).catch(fail);
  }

  // Step 97b: custom plans. A name and a lower fee for one side, on top of the member's own standard plan.
  function customPlans(host, said) {
    api.get("/admin/custom-plans").then(function (r) {
      var d = r.data || {}, list = d.plans || [], std = d.standard || {};
      var side = h("select", { id: "cp-side" }, h("option", { value: "attorney", text: "Attorneys (the client-side fee, standard " + D.pct(std.attorney || 0) + ")" }), h("option", { value: "freelancer", text: "Freelancers (the freelancer-side fee, standard " + D.pct(std.freelancer || 0) + ")" }));
      var name = h("input", { id: "cp-name", type: "text", maxlength: "80", placeholder: "For example: CoLab Partner" });
      var fee = h("input", { id: "cp-fee", type: "number", min: "0", max: "100", step: "0.01" });
      var end = h("input", { id: "cp-end", type: "date" });
      var make = h("button", { class: "blue", type: "button", id: "cp-create" }, "Create as a draft");
      var form = h("div", { id: "cp-form", hidden: true, class: "card", style: "margin:10px 0" },
        h("h3", { style: "margin-top:0", text: "New custom plan" }),
        h("p", { class: "muted small", text: "A custom plan changes one thing: the platform fee for one side. Members on it keep their own standard plan, with its price and limits. It is saved as a draft; nobody gets it until you approve it. Once approved, its fee cannot be changed: retire it and make a new one." }),
        h("div", null,
          h("label", { style: "display:flex;flex-direction:column;gap:4px;margin:10px 0;max-width:480px" }, h("span", { text: "Who it is for" }), side),
          h("label", { style: "display:flex;flex-direction:column;gap:4px;margin:10px 0;max-width:480px" }, h("span", { text: "Name members will see" }), name),
          h("label", { style: "display:flex;flex-direction:column;gap:4px;margin:10px 0;max-width:480px" }, h("span", { text: "Platform fee, in percent (lower than the standard fee)" }), fee),
          h("label", { style: "display:flex;flex-direction:column;gap:4px;margin:10px 0;max-width:480px" }, h("span", { text: "End date (optional). After it, members pay the standard fee again." }), end)),
        h("p", null, make, " ", h("button", { class: "ghost", type: "button", onclick: function () { form.hidden = true; add.focus(); } }, "Cancel")));
      make.addEventListener("click", function () {
        var pct = Number(fee.value);
        if (fee.value.trim() === "" || !isFinite(pct) || pct < 0) { fail(new Error("bad_fee")); fee.focus(); return; }
        make.disabled = true;
        api.post("/admin/custom-plans/create", { side: side.value, name: name.value.trim(), fee_bps: Math.round(pct * 100), ends_on: end.value || "" }).then(check)
          .then(function () { customPlans(host, "Saved as a draft. Approve it to make it real."); }).catch(function (e) { make.disabled = false; fail(e); });
      });
      var add = ownerOnly(h("button", { class: "blue small", type: "button", id: "cp-new", onclick: function () { form.hidden = false; name.focus(); } }, "New custom plan"));
      var act = function (path, data, done, btn) { if (btn) btn.disabled = true; api.post(path, data).then(check).then(function () { customPlans(host, done); }).catch(function (e) { if (btn) btn.disabled = false; fail(e); }); };
      var people = function (n) { return n + (n === 1 ? " member" : " members"); };
      var cards = list.map(function (p) {
        var bases = (d.bases || []).filter(function (b) { return b.side === p.side; });
        var badge = p.status === "draft" ? h("span", { class: "badge O", text: "Draft: nobody has it yet" }) : p.status === "retired" ? h("span", { class: "badge", text: "Retired" }) : p.ended ? h("span", { class: "badge O", text: "Ended " + D.date(p.ends_on) }) : h("span", { class: "badge C", text: "Approved" });
        var c = h("div", { class: "card", "data-cp": p.code, style: "margin:10px 0" },
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center" }, h("h3", { style: "margin:0", text: p.name }), badge),
          p.status === "retired" ? h("p", { style: "margin:6px 0", text: "Retired" + (p.retired_at ? " on " + D.date(p.retired_at) : "") + ". It gave " + (p.side === "attorney" ? "attorneys (client side)" : "freelancers") + " a platform fee of " + D.pct(p.fee_bps) + ". Nobody is on it now; it is kept for the record." }) :
          h("p", { style: "margin:6px 0" }, h("b", { text: D.pct(p.fee_bps) }), " platform fee for " + (p.side === "attorney" ? "attorneys (client side)" : "freelancers") + ". The standard fee is " + D.pct(p.standard_fee_bps) + "."
            + (p.ends_on && !p.ended ? " Ends " + D.date(p.ends_on) + "." : "") + (p.bd_plan_id ? " Linked to website plan " + p.bd_plan_id + ", which gives " + (p.base_name || p.base_code) + "." : "")));
        if (!isOwner || p.status === "retired") { if ((p.members || []).length) c.appendChild(h("p", { class: "small muted", text: people(p.members.length) + " on it." })); return c; }
        if (p.status === "draft") {
          var ap = h("button", { class: "blue small", type: "button" }, "Approve");
          ap.addEventListener("click", function () { if (confirm("Approve \"" + p.name + "\"? Members you give it to are charged " + D.pct(p.fee_bps) + " instead of " + D.pct(p.standard_fee_bps) + " on new agreements. The fee cannot be changed afterwards.")) act("/admin/custom-plans/approve", { code: p.code }, "Approved", ap); });
          var dis = h("button", { class: "ghost small", type: "button" }, "Throw the draft away");
          dis.addEventListener("click", function () { act("/admin/custom-plans/retire", { code: p.code }, "Draft thrown away", dis); });
          c.appendChild(h("p", null, ap, " ", dis));
          return c;
        }
        // Approved: who has it, give it, link it, retire it
        var mem = p.members || [];
        c.appendChild(h("p", { class: "small", style: "margin:8px 0 4px" }, h("b", { text: "Members on it: " + mem.length })));
        if (mem.length) c.appendChild(h("table", null, h("tbody", null, mem.map(function (m) {
          var take = h("button", { class: "ghost small", type: "button", "aria-label": "Take the plan back from " + m.name }, "Take back");
          take.addEventListener("click", function () { act("/admin/custom-plans/give", { bd_member_id: m.bd_member_id, side: p.side, code: null }, "Taken back. New agreements use the standard fee.", take); });
          return h("tr", null, h("td", { text: m.name + " (member " + m.bd_member_id + ")" }), h("td", { text: m.plan_name || "" }), h("td", { text: m.source === "bd" ? "From their website plan" : "Given by hand" }), h("td", null, m.source === "bd" ? null : take));
        }))));
        var who = h("input", { type: "number", min: "1", step: "1", placeholder: "Member number", "aria-label": "Member number to give " + p.name + " to", style: "max-width:170px" });
        var give = h("button", { class: "small", type: "button" }, "Give to this member");
        give.addEventListener("click", function () { if (!who.value.trim()) { who.focus(); return; } act("/admin/custom-plans/give", { bd_member_id: who.value.trim(), side: p.side, code: p.code }, "Given. Their new agreements use " + D.pct(p.fee_bps) + ".", give); });
        c.appendChild(h("p", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center" }, who, give, h("span", { class: "small muted", text: "The member number is on the Members page. They keep their own plan and limits. The fee applies to their " + (p.side === "attorney" ? "attorney" : "freelancer") + " work only: a member with both workspaces sees it on the Subscription page of their " + (p.side === "attorney" ? "attorney" : "freelancer") + " workspace." })));
        var bd = h("input", { type: "number", min: "1", step: "1", value: p.bd_plan_id ? String(p.bd_plan_id) : "", placeholder: "Website plan number", "aria-label": "Website plan number for " + p.name, style: "max-width:190px" });
        var base = h("select", { "aria-label": "The Dela AI plan that website plan gives" }, bases.map(function (b) { return h("option", { value: b.code, text: b.name }); }));
        if (p.base_code) base.value = p.base_code;
        var link = h("button", { class: "small", type: "button" }, p.bd_plan_id ? "Change the link" : "Link");
        link.addEventListener("click", function () { act("/admin/custom-plans/link", { code: p.code, bd_plan_id: bd.value.trim() === "" ? null : bd.value.trim(), base_code: base.value }, bd.value.trim() === "" ? "Link removed" : "Linked. Members on that website plan get it at their next sign-in.", link); });
        c.appendChild(h("details", null, h("summary", { text: "Link to a website plan" }),
          h("p", { class: "small muted", text: "Everyone on that website plan gets this custom plan when they next sign in, on top of the Dela AI plan you choose here. Use a website plan that does not give a Dela AI plan yet. Empty the number and click the button to remove the link." }),
          h("p", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center" }, bd, base, link)));
        var ret = h("button", { class: "ghost small", type: "button" }, "Retire this plan");
        ret.addEventListener("click", function () { if (confirm("Retire \"" + p.name + "\"? Its " + people(mem.length) + (mem.length === 1 ? " is" : " are") + " charged the standard fee on new agreements from now on. Agreements already drafted keep their fee. This cannot be undone.")) act("/admin/custom-plans/retire", { code: p.code }, "Retired", ret); });
        c.appendChild(h("p", null, ret));
        return c;
      });
      host.replaceChildren(section("plans_custom", "Custom plans", "plans_custom", true, h("span", { class: "badge", text: list.filter(function (p) { return p.status === "approved"; }).length + " approved" }),
        h("div", { id: "custom-plans" },
          h("p", { class: "muted", text: "A custom plan gives chosen members a lower platform fee, for example a partner group or founding members. Every standard plan keeps the standard fee." }),
          add ? h("p", null, add) : null, form,
          cards.length ? cards : h("p", { class: "muted", id: "cp-none", text: "No custom plan yet." }))));
      if (said) ok(said);
    }).catch(fail);
  }

  function dollars(cents) { return cents === null || cents === undefined ? "" : String(cents / 100); }
  function toCents(v) {
    var s = String(v).trim();
    if (s === "") return null;
    var n = Math.round(Number(s) * 100);
    if (!isFinite(n) || n < 0) throw new Error("bad_monthly_cents");
    return n;
  }

  function editPlan(p, fs) {
    var base = p.draft || p.approved;
    var monthly = h("input", { type: "number", min: "0", step: "0.01", value: dollars(base.monthly_cents), "aria-label": "Monthly price in dollars" });
    var annual = h("input", { type: "number", min: "0", step: "0.01", value: dollars(base.annual_cents), placeholder: "Leave empty for no yearly price", "aria-label": "Yearly price in dollars" });
    // Step 97a: every standard plan shows the fee that is charged, so the box is read only (the server refuses another number)
    var fee = h("input", { type: "number", min: "0", max: "50", step: "0.01", value: String(base.fee_bps / 100), "aria-label": "Fee percent", id: "plan-fee", disabled: true, style: "background:#eceef1;color:#5f6672;cursor:not-allowed" });  // greyed: it is locked, and looked like the price boxes above it (agent check, step 153)
    var bd = h("input", { type: "number", min: "1", value: p.bd_plan_id ? String(p.bd_plan_id) : "", placeholder: "BD plan ID", "aria-label": "BD plan ID" });
    var note = h("input", { placeholder: "Why this change (saved with the version)", value: base.note || "", style: "width:100%" });
    var inputs = {};
    var rows = fs.map(function (f) {
      var x = base.features[f.key] || { enabled: false, limit: 0 };
      var on = h("input", { type: "checkbox", checked: x.enabled, "aria-label": f.label + " included" });
      var lim = f.kind === "flag" ? null : h("input", { type: "number", min: "0", value: x.limit === null ? "" : String(x.limit), placeholder: "No cap", style: "width:110px", "aria-label": f.label + " limit" });
      inputs[f.key] = { on: on, lim: lim };
      return h("tr", null, h("td", { text: f.label + (f.period === "month" && f.label.indexOf("month") < 0 ? " (per month)" : "") + (f.unit === "MB" ? " (MB)" : "") }), h("td", null, on), h("td", null, lim || h("span", { class: "muted", text: "Yes or no" })));
    });
    function collect() {
      var features = {};
      Object.keys(inputs).forEach(function (k) {
        var i = inputs[k];
        var l = i.lim ? (i.lim.value.trim() === "" ? null : Number(i.lim.value)) : null;
        features[k] = { enabled: i.on.checked, limit: l };
      });
      return { plan_code: p.code, monthly_cents: toCents(monthly.value) || 0, annual_cents: toCents(annual.value), fee_bps: Math.round(Number(fee.value) * 100), note: note.value, features: features };
    }
    body(h("div", null,
      h("button", { class: "ghost small", onclick: plans }, "Back to plans"),
      h("h1", { text: p.name }),
      p.draft ? h("div", { class: "notice", text: "You are looking at a draft. Nothing changes for members until you approve it." }) : null,
      h("div", { class: "card" },
        h("label", { text: "Monthly price (dollars)" }), monthly,
        h("label", { text: "Yearly price (dollars)" }), annual,
        h("label", null, "Platform fee this side pays (percent of the project price) ", tipPair("plan_fee")[0]), fee,
        h("p", { class: "muted small", id: "plan-fee-note", text: "A plan's fee cannot be changed here. The fee itself is on the Settings page: fee.client_bps for every attorney plan, fee.freelancer_bps for the paid freelancer plans and fee.freelancer_free_bps for the Free freelancer plan. For one member or a group, use a custom plan (Plans, Custom plans)." }),
        h("p", { class: "muted small", text: "The minimum fee per side is a separate setting (fees.floor_cents_per_party), on the Settings page." }),
        h("label", { text: "Note" }), note),
      h("div", { class: "card scroll" }, titled("h2", "Limits", "plan_limits"), h("p", { class: "muted small", text: "Leave a limit empty for no cap. Untick to leave it out of the plan." }),
        h("table", null, h("thead", null, h("tr", null, h("th", { text: "Limit" }), h("th", { text: "Included" }), h("th", { text: "Amount" }))), h("tbody", null, rows))),
      h("div", { class: "row" },
        h("button", { onclick: function () {
          var data;
          try { data = collect(); } catch (e) { fail(e); return; }
          api.post("/admin/plans/draft", data).then(check).then(function () { ok("Draft saved. Review it, then approve."); planList = null; return loadPlans(); })
            .then(function (d) { editPlan(d.plans.filter(function (x) { return x.code === p.code; })[0], fs); }).catch(fail);
        } }, "Save draft"),
        p.draft ? h("button", { onclick: function () {
          if (!confirm("Approve this version of " + p.name + "? It applies to everyone on this plan right away.")) return;
          api.post("/admin/plans/approve", { version_id: p.draft.id }).then(check).then(function () { ok("Approved"); plans(); }).catch(fail);
        } }, "Approve draft") : null,
        p.draft ? h("button", { class: "ghost", onclick: function () { api.post("/admin/plans/discard", { version_id: p.draft.id }).then(check).then(function () { ok("Draft thrown away"); plans(); }).catch(fail); } }, "Throw draft away") : null),
      h("div", { class: "card", id: "plan-history" }, titled("h2", "Earlier versions", "plan_history"), h("p", { class: "muted small", text: "Bring back an earlier version's prices and limits. It comes back as a new version, and needs your release password." }),
        (function () {
          var box = h("div", null, h("p", { class: "muted small", text: "Loading..." }));
          api.get("/admin/plans/history?plan=" + encodeURIComponent(p.code)).then(function (r) {
            D.clear(box);
            var old = r.data.filter(function (v) { return v.status === "retired"; });
            if (!old.length) { box.appendChild(h("p", { class: "muted small", text: "No earlier versions yet." })); return; }
            box.appendChild(h("ul", { class: "list small" }, old.map(function (v) {
              return h("li", { class: "row" }, h("span", { class: "grow", text: "Version " + v.version + ": " + D.money(v.monthly_cents) + " a month, fee " + D.pct(v.fee_bps) + (v.effective_from ? ", from " + D.date(v.effective_from) : "") }),
                h("button", { class: "ghost small", onclick: function () {
                  askPassword("Restore version " + v.version, "Everyone on " + p.name + " gets these prices and limits right away.", function (pw) {
                    api.post("/admin/plans/restore", { version_id: v.id, password: pw }).then(check).then(function () { ok("Restored"); plans(); }).catch(relFail);
                  });
                } }, "Restore"));
            })));
          }).catch(fail);
          return box;
        })()),
      h("div", { class: "card" }, titled("h2", "Link to a BD plan", "plan_link"),
        h("p", { class: "muted small", text: "Members on this BD plan get this Dela AI plan. Find the plan ID in BD admin under Membership Plans." }),
        h("div", { class: "row" }, bd, h("button", { class: "small", onclick: function () {
          api.post("/admin/plans/map", { plan_code: p.code, bd_plan_id: bd.value.trim() === "" ? null : bd.value }).then(check).then(function () { ok("Linked"); }).catch(fail);
        } }, "Save link")))));
  }

  // ---------- Settings ----------

  function settings() {
    api.get("/admin/settings").then(function (r) {
      var groups = {};
      r.data.forEach(function (s) { (groups[s.section || "Other"] = groups[s.section || "Other"] || []).push(s); });
      var order = Object.keys(groups).sort(function (a, b) { return (a === "System") - (b === "System") || a.localeCompare(b); });
      body(h("div", null, pageHead("Settings and decisions", "settings"),
        h("p", { class: "muted", text: "Every business number Dela AI uses. Changing one saves the old value in its history and records your decision. Marking it Confirmed means you approved it." }),
        h("p", { class: "small" }, "What Confirmed, Suggested, Open and Needs a gate mean ", tipPair("settings_status")[0], tipPair("settings_status")[1]),
        order.map(function (g, i) {
          return section("set_" + g.toLowerCase().split(" ").join("_"), g, "settings_group", i === 0, h("span", { class: "badge", text: groups[g].length + " settings" }),
            h("div", { class: "scroll", style: "margin-top:8px" }, h("table", { class: "set-tbl" }, h("tbody", null, groups[g].map(settingRow)))));
        })));
    }).catch(fail);
  }

  // Settings that hold one value per plan (for example {"att_free":20,"att_plus":30}) or a small map
  // (Stacey's recorder check 2026-11-05: they showed as "[object Object] minutes")
  var TIERS = { free: "Free", plus: "Plus", pro: "Pro", business: "Business" };
  function keyName(k) {
    var parts = String(k).split("_");
    if (parts.length === 2 && TIERS[parts[1]] && (parts[0] === "att" || parts[0] === "fl")) return (parts[0] === "att" ? "Attorney " : "Freelancer ") + TIERS[parts[1]];
    return String(k).split("_").join(" ");
  }
  function isMap(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  function flatMap(v) { return Object.keys(v).every(function (k) { return v[k] === null || typeof v[k] !== "object"; }); }
  function shown(s) {
    var v = s.value;
    if (isMap(v)) {
      if (!flatMap(v)) return JSON.stringify(v).split(",\"").join(", \"");
      return Object.keys(v).map(function (k) { return keyName(k) + ": " + (v[k] === null ? "no cap" : String(v[k]) + (s.unit ? " " + s.unit : "")); }).join("; ");
    }
    if (typeof v === "boolean") return v ? "Yes" : "No";
    if (s.unit === "cents" && typeof v === "number") return D.money(v);
    if (s.unit === "basis points" && typeof v === "number") return D.pct(v);
    if (Array.isArray(v)) return v.join(", ");
    if (typeof v === "string") return v.split("_").join(" ");
    return String(v) + (s.unit ? " " + s.unit : "");
  }

  function settingRow(s) {
    var tr = h("tr", null,
      h("td", null, h("strong", { text: s.label || s.key }), h("div", { class: "muted small", text: s.key + (s.source ? " | " + s.source : "") }), s.note ? h("div", { class: "muted small", text: s.note }) : null),
      h("td", { text: shown(s) }),
      h("td", null, h("span", { class: "badge " + s.status, text: D.STATUS[s.status] })),
      h("td", null, ownerOnly(["environment", "emergency.pause", "worker.last_run", "live.status", "release.setup"].indexOf(s.key) >= 0 ? null : h("button", { class: "ghost small", onclick: function () { editSetting(s, tr); } }, "Change"))));
    return tr;
  }

  function editSetting(s, tr) {
    var v = s.value;
    var input;
    if (typeof v === "boolean") input = h("select", null, h("option", { value: "true", text: "Yes" }), h("option", { value: "false", text: "No" }));
    else if (typeof v === "number") input = h("input", { type: "number", step: s.unit === "cents" ? "0.01" : "1", value: s.unit === "cents" ? String(v / 100) : String(v) });
    else if (Array.isArray(v)) input = h("input", { value: v.join(", ") });
    else if (isMap(v) && flatMap(v)) {
      input = h("div", { class: "kv" }, Object.keys(v).map(function (k) {
        return h("label", null, keyName(k), h("input", { "data-key": k, type: typeof v[k] === "number" ? "number" : "text", value: v[k] === null ? "" : String(v[k]), "aria-label": keyName(k) }));
      }));
    }
    else if (isMap(v)) input = h("textarea", { style: "width:100%;min-height:120px", text: JSON.stringify(v, null, 2) });
    else input = h("input", { value: String(v), style: "width:100%" });
    if (typeof v === "boolean") input.value = String(v);
    var status = h("select", null, ["C", "R", "O", "G"].map(function (k) { return h("option", { value: k, text: D.STATUS[k] }); }));
    status.value = "C";
    var reason = h("input", { placeholder: "Why (saved with the decision)", style: "width:100%" });
    function parse() {
      if (isMap(v) && flatMap(v)) {
        var o = {};
        Object.keys(v).forEach(function (k) {
          var el = input.querySelector("[data-key='" + k + "']"), t = el.value.trim();
          if (typeof v[k] === "number" || v[k] === null) { if (t === "") { o[k] = null; return; } var n = Number(t); if (!isFinite(n)) throw new Error("wrong_type"); o[k] = n; }
          else o[k] = t;
        });
        return o;
      }
      if (isMap(v)) { try { return JSON.parse(input.value); } catch (e) { throw new Error("wrong_type"); } }
      var x = input.value;
      if (typeof v === "boolean") return x === "true";
      if (typeof v === "number") { var n = Number(x); if (!isFinite(n) || String(x).trim() === "") throw new Error("wrong_type"); return s.unit === "cents" ? Math.round(n * 100) : n; }
      if (Array.isArray(v)) return x.split(",").map(function (p) { var t = p.trim(); var n = Number(t); return t !== "" && isFinite(n) && typeof v[0] === "number" ? n : t; }).filter(function (p) { return p !== ""; });
      return x;
    }
    var cell = h("td", { colspan: "4" },
      h("strong", { text: s.label }),
      h("label", { text: "New value" + (s.unit === "cents" ? " (dollars)" : s.unit ? " (" + s.unit + ")" : "") + (Array.isArray(v) ? ", separated by commas" : "") }), input,
      h("label", { text: "Status" }), status,
      h("label", { text: "Reason" }), reason,
      h("div", { class: "row", style: "margin-top:8px" },
        h("button", { class: "small", onclick: function () {
          var val;
          try { val = parse(); } catch (e) { fail(e); return; }
          if (s.key === "access.mode" && val === "everyone" && !confirm("Open Dela AI to every member with a linked plan?")) return;
          if (s.key === "payments.mode" && val === "live" && !confirm("This marks Stripe as live. Real money moves only when the live_payments switch is also on. Continue?")) return;
          api.post("/admin/settings", { key: s.key, value: val, status: status.value, reason: reason.value }).then(check).then(function () { ok("Saved"); settings(); }).catch(fail);
        } }, "Save"),
        h("button", { class: "ghost small", onclick: settings }, "Cancel"),
        h("button", { class: "ghost small", onclick: function () { history(s.key, cell); } }, "History")));
    D.clear(tr);
    tr.appendChild(cell);
  }

  // Each change can be undone; the undo is saved as a new change, so history is never lost
  function history(key, cell) {
    api.get("/admin/settings/history?key=" + encodeURIComponent(key)).then(function (r) {
      if (!r.data.length) { cell.appendChild(h("p", { class: "muted small", text: "No changes yet. This is the starting value." })); return; }
      cell.appendChild(h("ul", { class: "list small" }, r.data.map(function (d) {
        return h("li", { class: "row" }, h("span", { class: "grow", text: D.dateTime(d.changed_at) + ": " + JSON.stringify(d.old_value) + " to " + JSON.stringify(d.new_value) + (d.by ? " by " + d.by : "") + (d.reason ? ". " + d.reason : "") }),
          ownerOnly(h("button", { class: "ghost small", onclick: function () {
            if (!confirm("Put this setting back to " + JSON.stringify(d.old_value) + "?")) return;
            api.post("/admin/settings/undo", { history_id: d.id }).then(check).then(function () { ok("Undone"); settings(); }).catch(fail);
          } }, "Undo")));
      })));
    }).catch(fail);
  }

  // ---------- Switches ----------

  // Stacey 2026-11-12: the page was one long unsorted list. Now: sections A to Z, each with a shaded heading and a line
  // saying what it is for, switches A to Z inside, a search box and an on/off filter. A switch whose key is not listed
  // here shows under "Other".
  var SWITCH_GROUPS = [
    ["Accounts, profiles and plans", "Who members are and what their plan gives them: profiles, the checks of attorneys and freelancers, the link to the Lawfecta directory, trials and usage limits.",
      ["profiles", "profile_tabs", "profile_header", "profile_menu", "talent_profile_v2", "profile_documents", "attorney_verification", "freelancer_verification", "bd_profile_sync", "bd_trial_downgrade", "trials", "usage_limits_enforced", "member_webhooks"]],
    ["Agencies", "Freelancer agencies: their team, their bench of freelancers, their own gigs and handing work to subcontractors.",
      ["agency_team", "agency_bench", "agency_hiring", "agency_subcontracting", "agency_extra_seats"]],
    ["Dela AI", "What Dela AI may do for members: answers and drafts, talking, their own AI key, the connection to ChatGPT and Claude, and suggestions on Home.",
      ["ai_generation", "ai_helpers", "ask_dela_workspace", "dela_workspace_v2", "byok", "voice_input", "mcp_connector", "member_insights", "tech_catalog", "onboarding_widget"]],
    ["Documents and files", "The attorney's Library and Files: document types, images, the recorder, imports, and client information rules.",
      ["playbook_library", "document_standard", "document_images", "document_conversion", "approved_view", "document_editor_v2", "library_workspace", "recorder", "scribe_import", "scribe_connect", "file_uploads", "automate_delegate", "handoff_kit", "team_assignments", "confidential_materials", "client_details_allowed"]],
    ["Gigs and hiring", "Posting work and finding people: gigs, proposals, Talent, gig alerts, the bench and reviews.",
      ["flex_gigs", "public_gigs", "talent_search", "gig_alerts", "bench", "bench_suggestions", "reviews", "past_client_reviews", "multiple_hires", "hide_last_names", "profile_contact_rule", "community", "gig_categories"]],
    ["Layout and look", "How Dela AI looks: the menu layout, light and dark, and the Get set up page.",
      ["new_layout", "appearance_choice", "guided_setup"]],
    ["Messages and meetings", "Talking inside a gig: messages, Dela AI's help in a conversation, booking, recording and the check for plans to work outside Lawfecta.",
      ["gig_chat", "chat_assistant", "meetings", "meeting_recording", "calendar_sync", "transcript_training_use", "conduct_review"]],
    ["Payments and agreements", "Money and contracts: agreements, milestone payments and payouts through Stripe, fees, monthly work, disputes and exports. Change these with care.",
      ["live_payments", "milestone_funding", "engagements", "fee_per_milestone", "recurring_engagements", "auto_repeat_hiring", "admin_acceptance_timeout", "milestone_check", "dispute_center", "engagement_export", "consultation_export_grant"]]
  ];
  function switchName(s) { return String(s.label || s.key).split(" (step ").map(function (part, i) { return i === 0 ? part : part.slice(part.indexOf(")") + 1); }).join(""); }
  function switches() {
    api.get("/admin/switches").then(function (r) {
      var label = { off: "Off", staff: "Lawfecta Team only", list: "Access list", everyone: "Everyone" };
      var known = {}, groups = SWITCH_GROUPS.map(function (g) { g[2].forEach(function (k) { known[k] = 1; }); return { name: g[0], about: g[1], keys: g[2], rows: [] }; });
      var other = { name: "Other", about: "Switches that are not sorted into a section yet.", keys: [], rows: [] };
      var find = h("input", { type: "search", placeholder: "Find a switch", "aria-label": "Find a switch", style: "max-width:320px" });
      var show = h("select", { "aria-label": "Show", style: "max-width:200px" }, h("option", { value: "", text: "Show all" }), h("option", { value: "on", text: "Only switched on" }), h("option", { value: "off", text: "Only switched off" }));
      var count = h("p", { class: "muted small", role: "status", style: "margin:0" });
      var tbody = h("tbody");
      r.data.forEach(function (s) {
        var g = groups.filter(function (x) { return x.keys.indexOf(s.key) >= 0; })[0] || other;
        // QA review N3: these four also reach the listed test accounts at "staff"
        var withTests = ["guided_onboarding", "onboarding_nudges", "proposals_while_checking", "tool_reading"].indexOf(s.key) >= 0;
        var sel = h("select", { "aria-label": s.label, disabled: !isOwner }, ["off", "staff", "list", "everyone"].map(function (k) { return h("option", { value: k, text: k === "staff" && withTests ? "Lawfecta Team and test accounts" : label[k] }); }));
        sel.value = s.state;
        sel.addEventListener("change", function () {
          if (s.key === "live_payments" && sel.value !== "off" && !confirm("Turning this on lets real money move through Stripe for these people. A payments lawyer review is recommended first. Continue?")) { sel.value = s.state; return; }
          api.post("/admin/switches", { key: s.key, state: sel.value }).then(check).then(function () { ok(s.label + ": " + (sel.value === "staff" && withTests ? "Lawfecta Team and test accounts" : label[sel.value])); s.state = sel.value; filter(); }).catch(function (e) { sel.value = s.state; fail(e); });
        });
        var name = switchName(s);
        g.rows.push({ s: s, name: name, tr: h("tr", null, h("td", null, h("strong", { text: name }), h("div", { class: "muted small", text: s.key })), h("td", { class: "small", text: s.gate }), h("td", null, sel)) });
      });
      if (other.rows.length) groups.push(other);
      groups.forEach(function (g) {
        if (!g.rows.length) return;
        g.rows.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
        g.band = h("tr", { class: "band sw-band" }, h("th", { colspan: "3", scope: "colgroup", title: g.about }, h("span", { class: "sw-name", text: g.name }), h("span", { class: "sw-about", text: g.about })));
        tbody.appendChild(g.band);
        g.rows.forEach(function (x) { tbody.appendChild(x.tr); });
      });
      function filter() {
        var q = find.value.trim().toLowerCase(), want = show.value, n = 0, all = 0;
        groups.forEach(function (g) {
          if (!g.band) return;
          var seen = 0;
          g.rows.forEach(function (x) {
            all++;
            var hit = (!q || (x.name + " " + x.s.key + " " + g.name).toLowerCase().indexOf(q) >= 0) && (!want || (want === "off") === (x.s.state === "off"));
            x.tr.hidden = !hit; if (hit) { seen++; n++; }
          });
          g.band.hidden = !seen;
        });
        count.textContent = n === all ? all + " switches" : n + " of " + all + " switches shown";
      }
      find.addEventListener("input", filter); show.addEventListener("change", filter);
      body(h("div", null, pageHead("Switches", "switches"),
        h("p", { class: "muted", text: "Features that are built stay off until you turn them on. Try a feature with Lawfecta Team only first, then the access list, then everyone. Sections and switches are in A to Z order." }),
        h("div", { class: "row", style: "gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px" }, find, show, count),
        h("div", { class: "card scroll" }, h("table", { class: "sw-table" }, h("thead", null, h("tr", null, h("th", { text: "Switch" }), h("th", { text: "Before it goes on" }), h("th", { text: "State" }))), tbody))));
      filter();
    }).catch(fail);
  }

  // ---------- Step 82: the attorney pipeline (Stacey 2026-11-24) ----------
  // The same numbers the Team connector gives to ChatGPT or Claude, for a person to look at: the counts by stage, who is
  // stuck, and every attorney with the day each stage was reached. Outreach is never sent from here; it is recorded.
  // Step 86 (check 34: "Playbook made" had no explanation): how each stage gets its date, shown beside the counts
  var STAGE_HOW = { listing_built: "Dela AI, when the attorney is added and their website plan is a claim listing", playbook_made: "Dela AI, when the team's connector prepares a document for the attorney",
    emailed: "You, with \"Record email\" below (or the team's connector)", claimed: "Dela AI, at the attorney's first login on a real plan", playbook_opened: "Dela AI, when the attorney first opens the prepared document",
    gig_posted: "Dela AI, when the attorney posts a gig", proposals_received: "Dela AI, at the first proposal", hired: "Dela AI, when an agreement is signed" };
  var STAGE_WORD = { added: "Added", listing_built: "Listing built", playbook_made: "Playbook made", emailed: "Emailed", claimed: "Claimed", playbook_opened: "Playbook opened", gig_posted: "Gig posted", proposals_received: "Proposals received", hired: "Hired" };
  var pipeSeq = 0;
  // Step 82c: batches of claim listings. The agent checks the rows; an owner's click here is what creates them.
  // Step 82d: the team's activity for one day (Stacey 2026-12-01: "an activity stream we can see for each day with a clear
  // indication on what member #, what happened and who did it"). Nothing is emailed.
  var ACT_WORD = { claim_batch_checked: "Sheet checked", claim_batch_approved: "Sheet started (listings being created)", claim_batch_stopped: "Sheet stopped (the uploader may no longer create listings)", claim_listing_created: "Claim listing created",
    claim_listing_failed: "Claim listing could not be created", claim_listing_fixed: "Claim listing corrected", claim_listing_removed: "Claim listing taken down (asked not to be listed)",
    claim_listing_removed_by_person: "Listing taken down by the person", claim_link_made: "Claim link made", claim_prepared_saved: "Profile sections written",
    claim_prepared_approved: "Profile sections approved", claim_prepared_taken_back: "Profile sections taken back", claim_code_locked: "Claim code locked after too many tries",
    claim_trial_ended: "Claim trial ended", pipeline_added: "Added to the pipeline", pipeline_left_out: "Taken off the pipeline list", pipeline_playbook_prepared: "Playbook prepared",
    outreach_emailed: "Email recorded", outreach_follow_up: "Follow-up recorded", listing_claimed: "Listing claimed" };
  function teamActivityCard() {
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var now = new Date(), today = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
    var first = true;
    var dayIn = h("input", { type: "date", id: "act-day", value: today, max: today, "aria-label": "Day" });
    var list = h("div", { id: "act-list" }, h("p", { class: "muted small", text: "Loading..." }));
    var card = h("div", { class: "card", id: "pipe-activity" }, titled("h2", "Team activity", "pipeline_activity"),
      h("p", { class: "small muted", text: "Everything the team and Dela AI did with claim listings and the pipeline on one day: the time, the website member number, what happened and who did it." }),
      h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center" }, h("label", { for: "act-day", style: "font-weight:700" }, "Day"), dayIn), list);
    var detailText = function (x) {
      var d = x.detail || {};
      if (x.what === "claim_batch_checked") return (d.rows || 0) + (d.rows === 1 ? " row" : " rows");
      if (x.what === "claim_batch_approved") return (d.ready || 0) + (d.ready === 1 ? " ready row" : " ready rows");
      if (x.what === "claim_prepared_saved") return (d.bd_member_ids || []).join(", ") + (d.live ? " (showing at once)" : " (drafts)");
      if (x.what === "claim_listing_created" || x.what === "claim_listing_failed") return [d.name, d.kind, d.problem].filter(Boolean).join(", ");
      if (x.what === "outreach_emailed" || x.what === "outreach_follow_up") return [d.tool, d.note].filter(Boolean).join(": ");
      if (x.what === "claim_listing_removed") return d.reason || "";
      return "";
    };
    var draw = function () {
      list.style.minHeight = list.offsetHeight ? list.offsetHeight + "px" : "";
      D.clear(list).appendChild(h("p", { class: "muted small", text: "Loading..." }));
      // Fix (2026-12-09): the first read asks for no day, so the server answers with its own today (the site's time zone),
      // and the Day box takes that day. The browser's date is a day ahead for part of every evening.
      api.get("/admin/team-activity" + (first ? "" : "?day=" + encodeURIComponent(dayIn.value || today))).then(check).then(function (r) {
        if (first && r.day) { first = false; today = String(r.day); dayIn.max = today; dayIn.value = today; }
        first = false;
        D.clear(list);
        list.style.minHeight = "";
        var rows = r.rows || [];
        if (!rows.length) { list.appendChild(h("p", { class: "muted", id: "act-none", text: "Nothing happened on this day." })); return; }
        list.appendChild(h("p", { class: "small muted", text: rows.length + (rows.length === 1 ? " entry" : " entries") + ", newest first. Times in " + String(r.time_zone || "").split("_").join(" ") + "." }));
        list.appendChild(h("div", { class: "scroll" }, h("table", { id: "act-table" }, h("thead", null, h("tr", null, h("th", { text: "Time" }), h("th", { text: "Member #" }), h("th", { text: "What happened" }), h("th", { text: "Who" }))),
          h("tbody", null, rows.map(function (x) {
            var more = detailText(x);
            return h("tr", null, h("td", { text: new Date(x.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: r.time_zone || undefined }) }),
              h("td", { text: x.bd_member_id ? String(x.bd_member_id) : "" }),
              h("td", null, h("strong", { text: ACT_WORD[x.what] || (x.what.charAt(0).toUpperCase() + x.what.slice(1)).split("_").join(" ") }), more ? h("div", { class: "small muted", text: more }) : null),
              h("td", null, x.who || "", x.role ? h("div", { class: "small muted", text: x.role.charAt(0).toUpperCase() + x.role.slice(1) }) : null));
          })))));
      }).catch(fail);
    };
    dayIn.addEventListener("change", draw);
    draw();
    return card;
  }
  // Step 82d: an owner, or the role growth while claim.growth_manages is Yes, changes claim listings (the server checks again)
  var isGrowth = (me.staff || []).indexOf("growth") >= 0;
  var claimFlagsP = null;
  function claimFlags() { if (!claimFlagsP) claimFlagsP = api.get("/admin/claims").then(check).catch(function () { return {}; }); return claimFlagsP; }
  function claimMay(r) { return isOwner || (isGrowth && !!(r && r.growth_manages)); }
  var CLAIM_WORD = { ready: "ready", invalid: "with problems", duplicate: "duplicates", created: "created", failed: "failed", removed: "taken down" };
  function claimsCard() {
    var card = h("div", { class: "card", id: "pipe-claims" }, titled("h2", "Listing batches", "pipeline_claims"), h("p", { class: "muted small", text: "Loading..." }));
    var draw = function (openId) {
      api.get("/admin/claims").then(check).then(function (r) {
        while (card.children.length > 1) card.removeChild(card.lastChild);
        if (card.lastChild && card.lastChild.tagName === "P") card.removeChild(card.lastChild);
        if (!r.on) { card.appendChild(h("p", { class: "notice", text: "Creating claim listings is switched off. Before it is turned on (Switches, \"Create claim listings on the website\"): the plan \"Agency Claim Listing\" exists on the website, \"Listing Searchable\" is off on the claim plans, the website's API key may create members, and the lawyer has reviewed listing people who have not signed up." })); return; }
        claimFlagsP = Promise.resolve(r);
        card.appendChild(h("p", { class: "small muted", text: r.create_at_once ? "A sheet uploaded through the Team connector is checked here, and its ready rows are created on the website at once, a few at a time. Rows with a problem are left out. No welcome email is sent." : "The Team connector checks rows from your sheet and keeps them here as a draft. Nothing is on the website until someone clicks \"Create these listings\". No welcome email is sent." }));
        if (!(r.batches || []).length) { card.appendChild(h("p", { class: "muted", id: "claims-none", text: "No batches yet." })); return; }
        var detail = h("div", { id: "claims-detail" });
        card.appendChild(h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Checked" }), h("th", { text: "Uploaded by" }), h("th", { text: "State" }), h("th", { text: "Rows" }), h("th", { text: "" }))),
          h("tbody", null, r.batches.map(function (b) {
            var c = b.counts || {}, words = Object.keys(CLAIM_WORD).filter(function (k) { return c[k]; }).map(function (k) { return c[k] + " " + (k === "duplicate" && c[k] === 1 ? "duplicate" : CLAIM_WORD[k]); }).join(", ");
            return h("tr", null, h("td", null, D.dateTime(b.created_at), b.note ? h("div", { class: "muted small", text: b.note }) : null), h("td", { text: b.by || "" }), h("td", null, h("span", { class: "badge", text: b.status === "draft" && !(b.counts || {}).ready ? "Nothing to create" : { draft: "Waiting to be created", approved: "Being created", done: "Done", canceled: "Canceled" }[b.status] || b.status })),
              h("td", { text: words || "No rows" }), h("td", null, h("button", { class: "ghost small", type: "button", onclick: function () { show(b.batch_id); } }, "Open")));
          })))));
        card.appendChild(detail);
        function show(id) {
          api.get("/admin/claims/one?id=" + encodeURIComponent(id)).then(check).then(function (b) {
            D.clear(detail);
            var c = b.counts || {};
            detail.appendChild(h("h3", { style: "margin:14px 0 6px", text: "Batch of " + D.dateTime(b.created_at) }));
            detail.appendChild(h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Row" }), h("th", { text: "Kind" }), h("th", { text: "Who" }), h("th", { text: "Where" }), h("th", { text: "State of the row" }))),
              h("tbody", null, b.rows.map(function (x) {
                return h("tr", null, h("td", { text: String(x.row) }), h("td", { text: x.kind }), h("td", null, h("strong", { text: x.name || x.company }), x.name && x.company ? h("div", { class: "muted small", text: x.company }) : null, x.website ? h("div", { class: "muted small", text: x.website }) : null),
                  h("td", { text: [x.city, x.state].filter(Boolean).join(", ") }), h("td", null, h("span", { class: "badge" + (x.status === "ready" || x.status === "created" ? " ready" : x.status === "invalid" || x.status === "failed" ? " bad" : ""), text: CLAIM_WORD[x.status] === "with problems" ? "Problem" : x.status.charAt(0).toUpperCase() + x.status.slice(1) }),
                    x.problem ? h("div", { class: "small", text: x.problem }) : null, x.listing_path ? h("div", { class: "small muted", text: "Website member " + x.bd_member_id + ", /" + x.listing_path }) : null));
              })))));
            if (b.status === "draft" && claimMay(r)) detail.appendChild((h("div", { class: "row", style: "gap:10px;flex-wrap:wrap;margin-top:10px" },
              h("button", { type: "button", id: "claims-approve", disabled: !c.ready, onclick: function () {
                if (!confirm("Create " + c.ready + (c.ready === 1 ? " listing" : " listings") + " on the website now? Rows with problems and duplicates are left out. No email is sent to anyone.")) return;
                api.post("/admin/claims/approve", { id: b.batch_id }).then(check).then(function () { ok("Approved. Dela AI is creating the listings; this takes a minute or two."); draw(b.batch_id); }).catch(fail);
              } }, "Create these listings" + (c.ready ? " (" + c.ready + ")" : "")),
              h("button", { class: "ghost", type: "button", id: "claims-cancel", onclick: function () {
                if (!confirm("Cancel this batch? Nothing has been created from it.")) return;
                api.post("/admin/claims/cancel", { id: b.batch_id }).then(check).then(function () { ok("Canceled"); draw(); }).catch(fail);
              } }, "Cancel this batch"))));
          }).catch(fail);
        }
        if (openId) show(openId);
      }).catch(fail);
    };
    draw();
    return card;
  }
  // Step 101: private claim links for listings on a claim plan, and the listings claimed so far
  var LINK_WHY = { not_claim: "not on a claim plan", inactive: "not active on the website", not_on_website: "not on the website", website_unreachable: "the website did not answer", claimed: "already claimed", removed: "taken down", bad_member_id: "not a member number", asked_not_to_be_listed: "asked not to be listed, do not contact" };
  function claimLinksCard() {
    var card = h("div", { class: "card", id: "pipe-claim-links" }, titled("h2", "Claim links", "pipeline_claim_links"), h("p", { class: "muted small", text: "Loading..." }));
    var made = h("div", { id: "claim-links-made" });
    var draw = function () {
      api.get("/admin/claim-links").then(check).then(function (r) {
        while (card.children.length > 1) card.removeChild(card.lastChild);
        if (r.on !== "everyone") card.appendChild(h("p", { class: "notice", text: r.on === "list" ? "The claim page is open only for listings on the access list (Switches, \"Claim a listing on the Dela AI claim page\")." : "The claim page is switched off. Links can be made now and work once it is turned on (Switches, \"Claim a listing on the Dela AI claim page\")." }));
        card.appendChild(h("p", { class: "small muted", text: "Type the website member numbers of claim listings, one or more, separated by commas. Each gets a private link to the Dela AI claim page, where the person claims with a code sent to the listing's email. A new link replaces the older one. Links are shown once, here: copy them into your outreach. Nothing is sent to anyone." }));
        var box = h("input", { id: "claim-links-ids", "aria-label": "Website member numbers", placeholder: "For example 709, 712" });
        var makeRow = h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, box, h("button", { type: "button", id: "claim-links-make", onclick: function () {
          if (!String(box.value || "").trim()) return;
          api.post("/admin/claim-links/make", { bd_member_ids: box.value }).then(check).then(function (x) {
            D.clear(made);
            made.appendChild(h("ul", { class: "small" }, (x.links || []).map(function (l) {
              if (!l.ok) return h("li", { text: l.bd_member_id + ": no link (" + (LINK_WHY[l.reason] || l.reason) + ")" });
              var f = h("input", { readonly: "readonly", value: l.url, "aria-label": "Claim link for " + (l.name || l.bd_member_id), style: "width:100%" });
              return h("li", null, h("strong", { text: (l.name || "Member " + l.bd_member_id) + " (" + l.bd_member_id + ")" }), f,
                h("button", { class: "ghost small", type: "button", onclick: function () { f.select(); try { navigator.clipboard.writeText(l.url); ok("Copied"); } catch (e) { ok("Select the link and copy it"); } } }, "Copy link"));
            })));
            box.value = "";
            draw();
          }).catch(fail);
        } }, "Make claim links"));
        card.appendChild(makeRow);
        makeRow.hidden = !isOwner;
        claimFlags().then(function (f) { makeRow.hidden = !claimMay(f); });
        card.appendChild(made);
        var links = r.links || [];
        card.appendChild(links.length ? h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Member" }), h("th", { text: "Made" }), h("th", { text: "Opened" }), h("th", { text: "State" }))),
          h("tbody", null, links.map(function (l) {
            return h("tr", null, h("td", null, h("strong", { text: l.name || "Member " + l.bd_member_id }), h("div", { class: "muted small", text: String(l.bd_member_id) })), h("td", { text: D.dateTime(l.made_at) }), h("td", { text: l.opened_at ? D.dateTime(l.opened_at) : "Not yet" }),
              h("td", null, h("span", { class: "badge" + (l.claimed_at ? " ready" : ""), text: l.claimed_at ? "Claimed " + D.date(l.claimed_at) : l.dead_at ? "Replaced or taken down" : "Waiting" })));
          })))) : h("p", { class: "muted", id: "claim-links-none", text: "No links yet." }));
        var claims = r.claims || [];
        if (claims.length) {
          card.appendChild(h("h3", { style: "margin:14px 0 6px", text: "Claimed listings" }));
          card.appendChild(h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Member" }), h("th", { text: "Kind" }), h("th", { text: "Claimed" }), h("th", { text: "Trial" }))),
            h("tbody", null, claims.map(function (c) {
              return h("tr", null, h("td", { text: String(c.bd_member_id) }), h("td", { text: c.kind }), h("td", { text: D.dateTime(c.claimed_at) + (c.via === "page" ? " (listing page)" : " (link)") }),
                h("td", { text: !c.trial_plan ? "None" : c.trial_ended_at ? "Ended " + D.date(c.trial_ended_at) : "Ends " + D.date(c.trial_ends_at) }));
            })))));
        }
      }).catch(fail);
    };
    draw();
    return card;
  }
  // Step 101 final pass: claim listings the team prepared through the Team connector. Nothing shows on the claim page
  // until an owner approves it; the preview is drawn by the same code as Talent and the claim page.
  function preparedCard() {
    var card = h("div", { class: "card", id: "pipe-prepared" }, titled("h2", "Prepared listings", "pipeline_prepared"), h("p", { class: "muted small", text: "Loading..." }));
    var view = h("div", { id: "prepared-view" });
    var draw = function () {
      var flags = {};
      claimFlags().then(function (f) { flags = f || {}; return api.get("/admin/claim-prepared"); }).then(check).then(function (r) {
        while (card.children.length > 1) card.removeChild(card.lastChild);
        card.appendChild(h("p", { class: "small muted", text: "In ChatGPT or Claude, upload your spreadsheet and ask the Team connector to prepare the claim listings (services, promotions, articles and the rest of the profile). " + (flags.prepared_live ? "They show on the claim page at once. Take one back to hide it again; when the person claims, the sections become their own profile." : "They wait here as drafts. Approve one to show it on its claim page; when the person claims, the approved sections become their own profile.") }));
        var rows = r.rows || [];
        if (!rows.length) { card.appendChild(h("p", { class: "muted", id: "prepared-none", text: "Nothing prepared yet." })); return; }
        card.appendChild(h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Member" }), h("th", { text: "Sections" }), h("th", { text: "State" }), h("th", { text: "" }))),
          h("tbody", null, rows.map(function (x) {
            return h("tr", null, h("td", { text: String(x.bd_member_id) }), h("td", { class: "small", text: (x.parts || []).join(", ").replace(/_/g, " ") }),
              h("td", null, h("span", { class: "badge" + (x.status === "approved" ? " ready" : ""), text: x.removed ? "Taken down" : x.claimed ? "Claimed" : x.status === "approved" ? (flags.prepared_live ? "Showing since " : "Approved ") + D.date(x.approved_at) : "Draft, waiting for approval" })),
              h("td", null, h("div", { class: "row", style: "gap:6px;flex-wrap:wrap" },
                h("button", { class: "ghost small", type: "button", onclick: function () { preview(x.bd_member_id); } }, "Preview"),
                x.claimed || x.removed || !claimMay(flags) ? null : (h("button", { class: x.status === "approved" ? "ghost small" : "small", type: "button", id: "prepared-set-" + x.bd_member_id, onclick: function () {
                  api.post("/admin/claim-prepared/set", { bd_member_id: x.bd_member_id, approve: x.status !== "approved" }).then(check).then(function () { ok(x.status === "approved" ? "Taken back. The claim page no longer shows it." : "Approved. The claim page shows it now."); draw(); }).catch(fail);
                } }, x.status === "approved" ? "Take back" : "Approve")))));
          })))));
        card.appendChild(view);
      }).catch(fail);
    };
    function preview(bd) {
      D.clear(view).appendChild(h("p", { class: "muted", text: "Loading the preview..." }));
      api.get("/admin/claim-prepared/preview?bd=" + encodeURIComponent(bd)).then(check).then(function (r) {
        D.clear(view);
        view.appendChild(h("h3", { style: "margin:14px 0 6px", text: r.claimed ? "Member " + bd + " as the claim page showed it before the claim (the member can change it now)" : "Member " + bd + " as the claim page shows it (drafts included)" }));
        if (!r.profile) { view.appendChild(h("p", { class: "muted", text: "Attorney listings show a short card, not a Talent profile." })); return; }
        var box = h("div", { class: "tp" }); view.appendChild(box);
        D.profilePage(box, r.profile, { claim: true });
      }).catch(function (e) { D.clear(view).appendChild(h("p", { class: "notice bad", id: "prepared-preview-error", text: "The preview could not load. Try again in a minute; if it still fails, the website did not answer." })); fail(e); });
    }
    draw();
    return card;
  }
  // Step 101: every claim listing's link, to share, and the link to any member's page. Website profile pages now send
  // visitors to these pages, so the old website profile never shows.
  function profileLinksCard() {
    var card = h("div", { class: "card", id: "pipe-profile-links" }, titled("h2", "Profile links", "pipeline_profile_links"));
    var copyBtn = function (url, label) {
      return h("button", { class: "ghost small", type: "button", "aria-label": label, onclick: function () { try { navigator.clipboard.writeText(url); ok("Copied"); } catch (e) { ok("Select the link and copy it"); } } }, "Copy link");
    };
    var one = h("input", { id: "pl-member", inputmode: "numeric", "aria-label": "Website member number", placeholder: "Member number, for example 716", style: "max-width:260px" });
    var oneOut = h("div", { id: "pl-member-out", class: "small" });
    var base = { profile: "", claim: "" };
    var showOne = function () {
      var n = String(one.value || "").trim();
      D.clear(oneOut);
      if (!/^[0-9]{1,12}$/.test(n) || !base.profile) return;
      var url = base.profile + n;
      oneOut.appendChild(h("p", { style: "margin:6px 0" }, h("a", { href: url, target: "_blank", rel: "noopener", text: url }), " ", copyBtn(url, "Copy the link for member " + n)));
      oneOut.appendChild(h("p", { class: "muted", style: "margin:0", text: "This link shows the member's Dela AI page: the claim page for a claim listing, the Talent profile for a member who shows in Talent, or a short card." }));
    };
    one.addEventListener("input", showOne);
    card.appendChild(h("p", { class: "small muted", text: "The website's profile pages now open these Dela AI pages, so the old website profile never shows. Share a claim listing's link with the person; they claim it with a code sent to the listing's email. For a private link that you can track, use \"Make claim links\" above." }));
    card.appendChild(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center" }, h("b", { text: "Any member:" }), one));
    card.appendChild(oneOut);
    var filter = h("input", { id: "pl-filter", "aria-label": "Search claim listings", placeholder: "Search by name, city or member number", style: "max-width:360px" });
    var listBox = h("div", { id: "pl-list" }, h("p", { class: "muted small", text: "Loading the claim listings from the website..." }));
    // Step 82e: after an import in the website's back office, one click keeps the new listings, checks them and puts
    // the attorneys in the pipeline; the list can be copied into a sheet with each listing's public link
    var KIND = { attorney: "Attorney", freelancer: "Freelancer", agency: "Agency" };
    var kindSel = h("select", { id: "pl-kind", "aria-label": "Kind of listing", style: "max-width:180px" }, h("option", { value: "", text: "All kinds" }), h("option", { value: "attorney", text: "Attorneys" }), h("option", { value: "freelancer", text: "Freelancers" }), h("option", { value: "agency", text: "Agencies" }));
    var importOut = h("div", { id: "pl-import-out", role: "status", "aria-live": "polite" });
    var importBtn = h("button", { class: "blue", type: "button", id: "pl-import" }, "Read new listings from the website");
    var copyAll = h("button", { class: "ghost", type: "button", id: "pl-copy-all", disabled: true }, "Copy the list for a sheet");
    var flagsOk = true;
    var shown = [];
    importBtn.addEventListener("click", function () {
      importBtn.disabled = true; D.clear(importOut); importOut.appendChild(h("p", { class: "muted small", text: "Reading the claim listings from the website..." }));
      api.post("/admin/claims/import", {}).then(check).then(function (r) {
        D.clear(importOut);
        importOut.appendChild(h("pre", { id: "pl-import-summary", class: "small", style: "white-space:pre-wrap;margin:8px 0;padding:10px;border:1px solid var(--line,#ddd);border-radius:8px;max-height:320px;overflow:auto", text: r.summary || "" }));
        ok("Read " + (r.read || 0) + " listings: " + (r["new"] || 0) + " new"); load();
      }).catch(function (e) { D.clear(importOut); fail(e); }).then(function () { importBtn.disabled = false; });
    });
    copyAll.addEventListener("click", function () {
      if (!flagsOk) { fail({ message: "The flags could not be read, so the list is not copied. Reload the page and try again." }); return; }
      // A cell that starts like a formula is pasted as text (AI review 172)
      var cell = function (v) { var t = String(v == null ? "" : v).split("\t").join(" ").split("\n").join(" ").split("\r").join(" "); var c = t.trim().charAt(0); return c !== "" && "=+-@\"".indexOf(c) >= 0 ? "'" + t : t; };
      var text = ["Member number", "Kind", "Name", "Company", "City", "State", "Public link", "Flag"].join("\t") + "\n" + shown.map(function (x) { return [x.bd_member_id, KIND[x.kind] || "", x.name, x.company, x.city, x.state, x.url, x.flag || ""].map(cell).join("\t"); }).join("\n");
      var n = shown.length, blocked = function () { ok("Copying is blocked in this browser"); };
      try { navigator.clipboard.writeText(text).then(function () { ok(n === 1 ? "Copied 1 listing. Paste it into a sheet." : "Copied " + n + " listings. Paste them into a sheet."); }, blocked); } catch (e) { blocked(); }
    });
    card.appendChild(h("h3", { style: "margin:14px 0 6px", text: "Claim listings" }));
    card.appendChild(h("p", { class: "small muted", id: "pl-import-note", text: "After you import members in the website's back office on a claim plan, click \"Read new listings from the website\". Dela AI keeps each new listing, checks it for duplicates and for people who asked not to be listed, and puts every attorney listing in the pipeline as \"Listing built\". Nothing is changed on the website and nobody is emailed." }));
    card.appendChild(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px" }, importBtn, copyAll));
    card.appendChild(importOut);
    card.appendChild(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px" }, filter, kindSel));
    // Warnings about the whole list sit above it, so a search or a filter does not wipe them
    var listNotes = h("div", { id: "pl-notes" });
    card.appendChild(listNotes);
    card.appendChild(listBox);
    var all = [];
    var drawList = function () {
      D.clear(listBox);
      var q = String(filter.value || "").toLowerCase().trim(), k = kindSel.value;
      var rows = all.filter(function (x) { return (!k || x.kind === k) && (!q || [x.name, x.company, x.city, x.state, String(x.bd_member_id)].join(" ").toLowerCase().indexOf(q) >= 0); });
      shown = rows; copyAll.disabled = !rows.length;
      if (!rows.length) { listBox.appendChild(h("p", { class: "muted", text: all.length ? "No claim listing matches." : "No claim listings on the website." })); return; }
      listBox.appendChild(h("p", { class: "muted small", id: "pl-count", text: rows.length + (rows.length === 1 ? " listing" : " listings") + (rows.length === all.length ? "" : " of " + all.length) }));
      listBox.appendChild(h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Listing" }), h("th", { text: "Kind" }), h("th", { text: "Where" }), h("th", { text: "Link" }))),
        h("tbody", null, rows.slice(0, 300).map(function (x) {
          return h("tr", null, h("td", null, h("strong", { text: x.name || "Member " + x.bd_member_id }), h("div", { class: "muted small", text: (x.company && x.company !== x.name ? x.company + ", " : "") + "member " + x.bd_member_id }),
            x.flag ? h("div", { class: "small pl-flag", style: "color:var(--bad,#b42318);font-weight:700", text: x.flag }) : null),
            h("td", { text: KIND[x.kind] || "" }),
            h("td", { text: [x.city, x.state].filter(Boolean).join(", ") }),
            h("td", null, h("div", { class: "row", style: "gap:6px;flex-wrap:wrap;align-items:center" }, h("a", { class: "small", href: x.url, target: "_blank", rel: "noopener", text: "Open" }), copyBtn(x.url, "Copy the claim link for " + (x.name || x.bd_member_id)))));
        })))));
      if (rows.length > 300) listBox.appendChild(h("p", { class: "muted small", text: "Showing the first 300. Search to narrow the list. \"Copy the list for a sheet\" copies all " + rows.length + "." }));
    };
    filter.addEventListener("input", drawList); kindSel.addEventListener("change", drawList);
    var load = function () {
      api.get("/admin/profile-links").then(check).then(function (r) {
        all = r.listings || []; base.profile = r.profile_base || ""; base.claim = r.claim_base || ""; flagsOk = r.flags_ok !== false;
        drawList(); showOne(); D.clear(listNotes);
        if (!flagsOk) listNotes.appendChild(h("p", { class: "notice bad", id: "pl-flags-down", text: "The flags could not be read, so nobody on this list is marked \"Asked not to be listed\" right now. Do not use this list for outreach. Reload the page to try again." }));
        if (r.complete === false) listNotes.appendChild(h("p", { class: "notice", id: "pl-short", text: "The website did not answer for every plan, so this list may be short. Reload the page to try again." }));
      }).catch(function (e) { D.clear(listBox); D.clear(listNotes); all = []; shown = []; copyAll.disabled = true; fail(e); });
    };
    load();
    return card;
  }
  // ---------- Step 90a: Move members (docs/briefs/step-90-member-move.md) ----------
  // The old website's members read into DELA, the owner's map of plans and categories, and a preview. Nothing on this
  // page writes to either website.
  var MOVE_DECISION = { move: "Moves", skip: "Not moved (your choice for the plan)", no_plan: "Plan not chosen yet", on_new: "Already on the new site (linked, not made again)", duplicate: "Same email as another member", bad_email: "Email missing or not an email address" };
  var MOVE_ACTIVE = { 1: "Not active", 2: "Active", 3: "Canceled", 4: "On hold", 5: "Past due", 6: "Incomplete" };
  function moveTab() {
    Promise.all([api.get("/admin/move").then(check), api.get("/admin/move/run").then(check), api.get("/admin/move/examples").then(check)]).then(function (all) {
      var r = all[0], run = all[1] || {}, exs = (all[2] || {}).examples || [];
      var st = r.state || {}, reading = st.status === "reading";
      var page = h("div", { id: "move-page" }, pageHead("Move members", "move"),
        h("p", { class: "muted", text: "Members of the old website (" + (r.site || "not set") + ") are read into Dela AI, you choose which plan each old plan becomes, and a preview shows what a move would do. Only \"6. Move\" changes anything, and only on this website. The old website is never changed, and nobody is emailed." }));
      if (!r.on) { page.appendChild(h("p", { class: "notice", id: "move-off", text: "The member move is switched off. Turn it on under Switches, \"Move members from the old website\"." })); body(page); return; }

      // 1. Read
      var readBtn = h("button", { class: "blue", type: "button", id: "move-read", disabled: reading || !r.key_set }, st.status === "read" || st.status === "failed" ? "Read the old site again" : "Read the old site");
      readBtn.addEventListener("click", function () { readBtn.disabled = true; api.post("/admin/move/read", {}).then(check).then(function () { ok("Reading the old site. This page updates by itself."); moveTab(); }).catch(function (e) { readBtn.disabled = false; fail(e); }); });
      var readCard = h("div", { class: "card", id: "move-read-card" }, titled("h2", "1. Read the old site", "move_read"));
      if (!r.key_set) readCard.appendChild(h("p", { class: "notice", id: "move-no-key", text: "The old site's API key is not set yet. Add it in Supabase as the secret BD_OLD_API_KEY (Edge Functions, Secrets). It is never typed here." }));
      readCard.appendChild(h("p", { id: "move-state", role: "status", text: reading ? "Reading now: " + (st.members || 0) + " members so far (" + (st.pages || 0) + " pages)." :
        st.status === "read" ? "Read " + (st.members || 0) + " members on " + D.dateTime(st.finished_at) + "." :
        st.status === "failed" ? "The last reading stopped: " + (st.problem || "no reason given") : "Not read yet." }));
      readCard.appendChild(h("div", { class: "row" }, readBtn));
      page.appendChild(readCard);
      if (reading) setTimeout(function () { if (current === "move" && document.visibilityState !== "hidden") moveTab(); }, 5000);

      if (st.status === "read") {
        // 2. Plans
        var plans = r.old_plans || [], left = plans.filter(function (p) { return !p.skip && !p.new_plan; }).length;
        var money = function (p) { var out = []; if (Number(p.monthly) > 0) out.push(p.monthly + " a month"); if (Number(p.yearly) > 0) out.push(p.yearly + " a year"); if (Number(p.initial) > 0) out.push(p.initial + " once"); return out.join(", ") || "free"; };
        var planCard = h("div", { class: "card", id: "move-plans" }, titled("h2", "2. Which plan each old plan becomes", "move_plans", h("span", { class: "small muted", id: "move-plans-left", text: left ? left + " not chosen yet" : "Every plan has a choice" })),
          h("p", { class: "small muted", text: "Nothing is chosen for you. \"Do not move\" leaves those members on the old site. The new site charges nobody for a plan given here." }),
          h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Old plan" }), h("th", { text: "Members" }), h("th", { text: "Price on the old site" }), h("th", { text: "Becomes on the new site" }))),
            h("tbody", null, plans.map(function (p) {
              var sel = h("select", { "aria-label": "New plan for " + (p.name || "plan " + p.plan_id) }, [h("option", { value: "", text: "Choose", selected: !p.skip && !p.new_plan }), h("option", { value: "skip", text: "Do not move", selected: !!p.skip })]
                .concat((r.new_plans || []).map(function (n) { return h("option", { value: String(n.plan_id), selected: !p.skip && Number(p.new_plan) === Number(n.plan_id), text: n.name + (n.side ? " (" + n.side + " in Dela AI)" : " (no Dela AI plan)") }); })));
              sel.addEventListener("change", function () {
                api.post("/admin/move/plan", { old_plan: p.plan_id, new_plan: sel.value && sel.value !== "skip" ? Number(sel.value) : null, skip: sel.value === "skip" }).then(check).then(function () { ok("Saved"); moveTab(); }).catch(fail);
              });
              return h("tr", { "data-plan": String(p.plan_id) }, h("td", null, h("strong", { text: p.name || "Plan " + p.plan_id }), h("div", { class: "muted small", text: "Plan " + p.plan_id + (p.profile_type ? ", " + p.profile_type : "") })),
                h("td", { text: String(p.members) }), h("td", { text: p.name ? money(p) : "" }), h("td", null, sel));
            })))));
        page.appendChild(planCard);

        // 3. Categories
        var cat = r.categories || {}, un = cat.unmatched || [];
        var catCard = h("div", { class: "card", id: "move-cats" }, titled("h2", "3. Categories", "move_cats"),
          h("p", { id: "move-cats-sum", text: (cat.matched || 0) + " of " + (cat.total || 0) + " categories of the old site match one on this site by name. " + (un.length ? un.length + " that members use have no match:" : "Every category that members use has a match.") }));
        if (un.length) catCard.appendChild(h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Old category" }), h("th", { text: "Members" }), h("th", { text: "On this site" }))),
          h("tbody", null, un.map(function (c) {
            var sel = h("select", { "aria-label": "Category on this site for " + c.name }, [h("option", { value: "", text: "Leave out" })].concat((r.new_categories || []).filter(function (n) { return (n.kind === "top") === (c.kind === "p"); }).map(function (n) { return h("option", { value: n.key, text: n.path }); })));
            sel.addEventListener("change", function () { api.post("/admin/move/category", { kind: c.kind, id: c.id, new_key: sel.value }).then(check).then(function () { ok("Saved"); moveTab(); }).catch(fail); });
            return h("tr", null, h("td", { text: c.path }), h("td", { text: String(c.members) }), h("td", null, sel));
          })))));
        catCard.appendChild(h("p", { class: "small muted", text: "A category that is left out is simply not put on the moved member. No category is ever made on this site by the move." }));
        page.appendChild(catCard);

        // 4. Preview
        var out = h("div", { id: "move-preview-out" });
        var pvBtn = h("button", { class: "blue", type: "button", id: "move-preview" }, "Work out the preview");
        pvBtn.addEventListener("click", function () {
          pvBtn.disabled = true;
          api.get("/admin/move/preview").then(check).then(function (p) {
            pvBtn.disabled = false; D.clear(out);
            var d = p.decisions || {};
            out.appendChild(h("div", { class: "kv", id: "move-pv-counts" }, ["move", "on_new", "duplicate", "no_plan", "skip", "bad_email"].map(function (k) { return h("div", null, MOVE_DECISION[k], h("b", { text: String(d[k] || 0) })); })));
            if ((p.by_new_plan || []).length) out.appendChild(h("div", { class: "scroll" }, h("table", { id: "move-pv-plans" }, h("thead", null, h("tr", null, h("th", { text: "New plan" }), h("th", { text: "Members" }), h("th", { text: "Shown to visitors" }))),
              h("tbody", null, p.by_new_plan.map(function (x) { return h("tr", null, h("td", { text: x.name || "Plan " + x.plan_id }), h("td", { text: String(x.members) }), h("td", { text: x.searchable ? "Yes" : "No" })); })))));
            var stat = Object.keys(p.statuses || {}).map(function (k) { return p.statuses[k] + " " + (MOVE_ACTIVE[k] || "status " + k).toLowerCase(); }).join(", ");
            out.appendChild(h("p", { class: "small", id: "move-pv-notes", text: "Of the members who would move: " + (stat || "none") + ". " + (p.visible || 0) + " would show to visitors of this site. " + (p.attorneys || 0) + " are on an attorney plan. " +
              (p.no_category ? p.no_category + " have a main category with no match here and would move without one." : "") }));
            var csv = function (v) { var t = v === null || v === undefined ? "" : String(v); return '"' + t.split('"').join('""') + '"'; };
            var dl = h("button", { class: "ghost", type: "button", id: "move-download" }, "Download the list (" + (p.rows || []).length + " members)");
            dl.addEventListener("click", function () {
              var lines = [["Old member number", "Email", "First name", "Last name", "Company", "Old plan", "New plan", "Status", "Last login", "What happens", "Same email as member"].map(csv).join(",")];
              (p.rows || []).forEach(function (x) { lines.push([x.old_id, x.email, x.first_name, x.last_name, x.company, x.old_plan, x.new_plan, MOVE_ACTIVE[x.active] || x.active, x.last_login ? String(x.last_login).slice(0, 10) : "", MOVE_DECISION[x.decision] || x.decision, x.other || ""].map(csv).join(",")); });
              var url = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n") + "\r\n"], { type: "text/csv" })), a = h("a", { href: url, download: "member-move-preview.csv" });
              app.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
            });
            out.appendChild(h("div", { class: "row" }, dl));
          }).catch(function (e) { pvBtn.disabled = false; fail(e); });
        });
        page.appendChild(h("div", { class: "card", id: "move-preview-card" }, titled("h2", "4. Preview", "move_preview"),
          h("p", { class: "small muted", text: "What a move would do with every member, worked out from your choices above. It changes nothing." }), h("div", { class: "row" }, pvBtn), out));
        // 5. The example document for attorneys (step 90b)
        var exCard = h("div", { class: "card", id: "move-examples" }, titled("h2", "5. Example playbook for attorneys", "move_examples"),
          h("p", { class: "small muted", text: "Every attorney who moves gets one example in their Library, as a draft they can change or delete. Read each one, approve the ones you are happy with, then choose the one they get. Nothing is given that you have not approved." }));
        (exs || []).forEach(function (e) {
          var b = e.body || {}, open = h("div", { class: "move-ex-body", hidden: true });
          var part = function (label, v) { if (!v || (Array.isArray(v) && !v.length)) return; open.appendChild(h("h4", { style: "margin:10px 0 2px", text: label })); if (Array.isArray(v)) open.appendChild(h("ul", { style: "margin:0;padding-left:20px" }, v.map(function (x) { return h("li", { text: String(x) }); }))); else open.appendChild(h("p", { style: "margin:0", text: String(v) })); };
          part("Purpose", b.purpose); part("Scope", b.scope); part("Trigger", b.trigger); part("Before you start", b.before_you_start);
          open.appendChild(h("h4", { style: "margin:10px 0 2px", text: "Steps" }));
          open.appendChild(h("ol", { style: "margin:0;padding-left:22px" }, (b.steps || []).map(function (s) { return h("li", null, s.text + " ", h("span", { class: "muted small", text: "(" + (s.role || "") + (s.attorney_decides ? ", attorney decides" : "") + ")" })); })));
          part("Decision points", (b.decisions || []).map(function (d) { return "If " + d.if + ": " + d.then; }));
          part("Timing", b.timing); part("Quality check", b.quality_check); part("Done when", b.done_when); part("Saved in", b.saved_in);
          var readBtn2 = h("button", { class: "ghost small", type: "button", "aria-expanded": "false", "aria-label": "Read the example " + e.title }, "Read");
          readBtn2.addEventListener("click", function () { open.hidden = !open.hidden; readBtn2.textContent = open.hidden ? "Read" : "Close"; readBtn2.setAttribute("aria-expanded", String(!open.hidden)); });
          var act = !e.approved ? h("button", { class: "blue small", type: "button", "aria-label": "Approve the example " + e.title }, "Approve this example")
            : e.given ? h("button", { class: "ghost small", type: "button", "aria-label": "Give no example" }, "Give none")
            : h("button", { class: "blue small", type: "button", "aria-label": "Give the example " + e.title + " to moved attorneys" }, "Give this one");
          act.addEventListener("click", function () {
            var call = !e.approved ? api.post("/admin/move/example/approve", { key: e.key }) : api.post("/admin/move/example/give", { key: e.given ? "" : e.key });
            call.then(check).then(function () { ok("Saved"); moveTab(); }).catch(fail);
          });
          exCard.appendChild(h("div", { class: "move-ex", "data-key": e.key, style: "border-top:1px solid var(--line);padding:10px 0" },
            h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, h("span", { class: "grow" }, h("strong", { text: e.title }), h("span", { class: "muted small", text: " " + e.steps + " steps. " + e.about })),
              e.given ? h("span", { class: "badge ready", text: "Moved attorneys get this one" }) : e.approved ? h("span", { class: "badge", text: "Approved" }) : h("span", { class: "badge held", text: "Not approved yet" }), readBtn2, act), open));
        });
        page.appendChild(exCard);

        // 6. The move (step 90b)
        var rs = run.run || {}, running = rs.status === "running", given = (exs || []).filter(function (e) { return e.given; })[0];
        var mvCard = h("div", { class: "card", id: "move-run" }, titled("h2", "6. Move", "move_run", h("span", { class: "badge " + (running ? "held" : rs.status === "done" ? "ready" : ""), id: "move-run-state", text: { idle: "Not started", running: rs.trying ? "Trying 3 members now" : "Moving now", paused: "Paused", done: "Finished" }[rs.status] || rs.status })),
          h("p", { class: "small muted", text: "This makes members on this website. Each gets a password nobody knows, so they set their own; no email is sent by Dela AI or by the website. " + (given ? "Attorneys get the example \"" + given.title + "\"." : "No example is chosen, so attorneys get none.") }),
          h("div", { class: "kv", id: "move-run-counts" }, [["Still to move", run.todo], ["Made on this site", run.created], ["Linked to an account already here", run.linked], ["Could not be moved", run.failed], ["Examples placed", run.examples_given], ["Logged in since", run.logged_in]].map(function (x) { return h("div", null, x[0], h("b", { text: String(x[1] || 0) })); })));
        var tryIn = h("input", { type: "text", id: "move-try-ids", "aria-label": "Old member numbers to try", placeholder: "Up to 3 old member numbers, with commas", style: "max-width:320px" });
        var tryBtn = h("button", { class: "ghost", type: "button", id: "move-try", disabled: running }, "Try with these members");
        tryBtn.addEventListener("click", function () {
          var ids = tryIn.value.split(",").join(" ").split(" ").map(function (x) { return parseInt(x, 10); }).filter(function (x) { return x > 0; });
          if (!ids.length || ids.length > 3) { fail(new Error("three_at_most")); return; }
          tryBtn.disabled = true;
          api.post("/admin/move/start", { ids: ids }).then(check).then(function () { ok("Moving " + ids.length + (ids.length === 1 ? " member" : " members") + ". This page updates by itself."); moveTab(); }).catch(function (e) { tryBtn.disabled = false; fail(e); });
        });
        mvCard.appendChild(h("h3", { style: "margin:14px 0 4px", text: "Try with 3 members first" }));
        mvCard.appendChild(h("p", { class: "small muted", style: "margin-top:0", text: "Their old member numbers are in the first column of the preview's file. Look at them on this website afterwards, then move everyone." }));
        mvCard.appendChild(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, tryIn, tryBtn));
        var todo = Number(run.todo) || 0;
        var allIn = h("input", { type: "text", id: "move-all-confirm", "aria-label": "Type the number of members to confirm", placeholder: "Type " + todo, style: "max-width:160px", disabled: running || !todo });
        var allBtn = h("button", { class: "blue", type: "button", id: "move-all", disabled: true }, "Move " + todo + (todo === 1 ? " member" : " members"));
        allIn.addEventListener("input", function () { allBtn.disabled = running || !todo || parseInt(allIn.value, 10) !== todo; });
        allBtn.addEventListener("click", function () {
          allBtn.disabled = true;
          api.post("/admin/move/start", { confirm: todo }).then(check).then(function () { ok("The move has started. This page updates by itself."); moveTab(); }).catch(function (e) { fail(e); moveTab(); });
        });
        mvCard.appendChild(h("h3", { style: "margin:16px 0 4px", text: "Move everyone" }));
        mvCard.appendChild(h("p", { class: "small muted", style: "margin-top:0", text: todo ? "Type the number of members (" + todo + ") to confirm, then click the button. It takes about a minute for every 40 members and can be paused." : "Nobody is waiting to be moved. Choose plans above, or work out the preview to see why." }));
        var pauseBtn = running || rs.status === "paused" ? h("button", { class: "ghost", type: "button", id: "move-pause" }, running ? "Pause" : "Go on") : null;
        if (pauseBtn) pauseBtn.addEventListener("click", function () { pauseBtn.disabled = true; api.post("/admin/move/pause", { on: running }).then(check).then(function () { ok(running ? "Paused" : "Going on"); moveTab(); }).catch(fail); });
        mvCard.appendChild(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, allIn, allBtn, pauseBtn));
        if ((run.failures || []).length) {
          var again = h("button", { class: "ghost small", type: "button", id: "move-retry" }, "Let these be tried again");
          again.addEventListener("click", function () { api.post("/admin/move/retry", {}).then(check).then(function () { ok("They count as waiting again. Start the move to try them."); moveTab(); }).catch(fail); });
          mvCard.appendChild(h("h3", { style: "margin:16px 0 4px", text: "Could not be moved" }));
          mvCard.appendChild(h("div", { class: "scroll" }, h("table", { id: "move-failures" }, h("thead", null, h("tr", null, h("th", { text: "Old member" }), h("th", { text: "Email" }), h("th", { text: "Why" }), h("th", { text: "Tries" }))),
            h("tbody", null, run.failures.map(function (x) { return h("tr", null, h("td", { text: String(x.old_id) }), h("td", { text: x.email }), h("td", { text: x.problem }), h("td", { text: String(x.attempts) })); })))));
          mvCard.appendChild(h("div", { class: "row" }, again));
        }
        if ((run.recent || []).length) {
          mvCard.appendChild(h("h3", { style: "margin:16px 0 4px", text: "Moved most recently" }));
          mvCard.appendChild(h("div", { class: "scroll" }, h("table", { id: "move-recent" }, h("thead", null, h("tr", null, h("th", { text: "Old member" }), h("th", { text: "New member" }), h("th", { text: "Who" }), h("th", { text: "How" }), h("th", { text: "Example" }))),
            h("tbody", null, run.recent.map(function (x) { return h("tr", null, h("td", { text: String(x.old_id) }), h("td", { text: String(x.new_id) }), h("td", null, x.name || x.email, x.name ? h("div", { class: "muted small", text: x.email }) : null), h("td", { text: x.how === "linked" ? "Linked to an account already here" : "Made" }), h("td", { text: x.example ? "Yes" : "" })); })))));
          var pwBtn = h("button", { class: "ghost", type: "button", id: "move-moved-list" }, "Download the list for your \"set your password\" email");
          pwBtn.addEventListener("click", function () {
            api.get("/admin/move/moved").then(check).then(function (m) {
              var q = function (v) { var t = v === null || v === undefined ? "" : String(v); return '"' + t.split('"').join('""') + '"'; };
              var lines = [["Email", "First name", "Last name", "New plan", "Where to set a password", "Made or linked", "Logged in since", "Old member number", "New member number"].map(q).join(",")];
              (m.rows || []).forEach(function (x) { lines.push([x.email, x.first_name, x.last_name, x.new_plan, location.origin + "/login", x.how === "linked" ? "Linked (already had an account)" : "Made", x.logged_in ? "Yes" : "No", x.old_id, x.new_id].map(q).join(",")); });
              var url = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n") + "\r\n"], { type: "text/csv" })), a = h("a", { href: url, download: "moved-members.csv" });
              app.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
            }).catch(fail);
          });
          mvCard.appendChild(h("p", { class: "small muted", text: "Members made here have no password yet. The file lists each one with the login page, where \"Forgot password\" lets them set one. Dela AI sends nothing; you send the email from your own tool." }));
          mvCard.appendChild(h("div", { class: "row" }, pwBtn));
        }
        page.appendChild(mvCard);
        if (running) setTimeout(function () { if (current === "move" && document.visibilityState !== "hidden") moveTab(); }, 6000);
      }
      body(page);
    }).catch(fail);
  }

  function pipelineTab() {
    api.get("/admin/pipeline").then(check).then(function (r) {
      var c = r.counts || {}, rules = (r.rules || {}).stalled_rules || {};
      var idsIn = h("textarea", { rows: "2", id: "pipe-add-ids", "aria-label": "Website member numbers", placeholder: "Website member numbers, separated by commas or spaces", style: "width:100%" });
      var addMsg = h("span", { class: "small", role: "status", id: "pipe-add-msg" });
      var addBtn = h("button", { type: "button", id: "pipe-add" }, "Add to the pipeline");
      addBtn.addEventListener("click", function () {
        if (!idsIn.value.trim()) { addMsg.textContent = "Type at least one website member number."; idsIn.focus(); return; }
        addBtn.disabled = true; addMsg.textContent = "Reading the listings from the website...";
        api.post("/admin/pipeline/add", { bd_member_ids: idsIn.value }).then(check).then(function (x) {
          var bad = (x.not_added || []).map(function (n) { return n.bd_member_id + " (" + ({ not_on_website: "not on the website", website_refused: "the website refused", website_unreachable: "the website did not answer" }[n.reason] || n.reason) + ")"; });
          ok("Added " + x.added + ", refreshed " + x.refreshed + (bad.length ? ". Not added: " + bad.join(", ") : ""));
          pipelineTab();
        }).catch(function (e) { addBtn.disabled = false; addMsg.textContent = D.errorText(e && e.message ? e.message : String(e)); });
      });
      // Where outreach went out from, written once and used by every "Record" button on the page
      var lastTool = ""; try { lastTool = localStorage.getItem("dela_pipe_tool") || ""; } catch (e) { lastTool = ""; }
      var toolIn = h("input", { type: "text", id: "pipe-tool", maxlength: "60", value: lastTool, placeholder: "For example Gmail", style: "width:100%;max-width:320px" });
      var url = h("input", { readonly: true, value: r.url || "", id: "pipe-url", "aria-label": "The Team connector's address", style: "flex:1;min-width:260px" });
      var mark = function (a, kind) {
        return h("button", { class: "ghost small", type: "button", "aria-label": (kind === "emailed" ? "Record that an email went to " : "Record a follow-up to ") + (a.name || a.bd_member_id), onclick: function () {
          var tool = toolIn.value.trim();
          try { localStorage.setItem("dela_pipe_tool", tool); } catch (e) { /* not kept */ }
          api.post("/admin/pipeline/mark", { bd_member_ids: [a.bd_member_id], kind: kind, tool: tool, request_id: "admin-" + Date.now() + "-" + (++pipeSeq) }).then(check).then(function () { ok("Recorded. Nothing was sent."); pipelineTab(); }).catch(fail);
        } }, kind === "emailed" ? "Record email" : "Record follow-up");
      };
      var day = function (v) { return v ? D.date(v) : ""; };
      // Step 82e: what drafting master documents for attorneys has cost this month, and the sets kept
      var bud = r.budget || {}, sets = r.sets || [];
      var usd = function (c) { return "$" + (Math.max(0, Number(c) || 0) / 100).toFixed(2); };
      var budgetCard = h("div", { class: "card", id: "pipe-budget" }, titled("h2", "AI budget for prepared documents", "pipeline_budget", h("span", { class: "small muted", text: bud.month || "" })),
        r.prep_on ? null : h("p", { class: "small", id: "pipe-budget-off", text: "Preparing documents is switched off for you. An owner turns it on under Switches (\"Prepare a document for a pipeline attorney\")." }),
        h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Budget this month" }), h("th", { text: "Spent" }), h("th", { text: "Left" }), h("th", { text: "About how many more documents" }))),
          h("tbody", null, h("tr", null, h("td", { id: "pipe-budget-total", text: usd(bud.budget_cents) }), h("td", { id: "pipe-budget-spent", text: usd(bud.spent_cents) }), h("td", { id: "pipe-budget-left", text: usd(bud.left_cents) }), h("td", { id: "pipe-budget-more", text: String(bud.about_left || 0) }))))),
        Number(bud.held_cents) > 0 ? h("p", { class: "small", id: "pipe-budget-held", text: "Set aside for a draft that is running now: " + usd(bud.held_cents) + ". \"Left\" already counts it." }) : null,
        h("p", { class: "small muted" }, "Only drafting a master document costs anything. Copies to attorneys are free. To change the budget, open ", h("a", { href: "?tab=settings", text: "Settings" }), ", section \"Pipeline\", the row \"Pipeline: AI budget for prepared documents in a month\"."),
        sets.length ? h("div", { class: "scroll" }, h("table", { id: "pipe-sets" }, h("thead", null, h("tr", null, h("th", { text: "Set" }), h("th", { text: "Documents drafted" }), h("th", { text: "Attorneys waiting" }), h("th", { text: "Attorneys who have it" }), h("th", { text: "AI cost" }))),
          h("tbody", null, sets.map(function (x) { return h("tr", null, h("td", null, h("strong", { text: x.set })), h("td", { text: x.drafted + " of " + x.documents }), h("td", { text: String(x.attorneys_waiting) }), h("td", { text: String(x.attorneys_delivered) }), h("td", { text: usd(x.cost_cents) })); }))))
          : h("p", { class: "muted small", id: "pipe-sets-none", text: "No set of master documents yet. Sets are made through the Team connector from two sheets." }));
      body(h("div", { id: "pipeline-page" }, pageHead("Pipeline", "pipeline"),
        h("p", { class: "muted", text: "Attorneys the team is reaching out to, from a listing on the website to a first hire. Dela AI sends nothing from here: outreach goes out from your own tool and is recorded here. What an attorney does (claims, posts a gig, gets proposals, hires) is read from Dela AI and never typed in." }),
        teamActivityCard(),
        h("div", { class: "card", id: "pipe-counts" }, titled("h2", "This week by stage", "pipeline_counts", h("span", { class: "small muted", text: (c.from ? D.date(c.from) + " to " + D.date(c.to) : "") + " | " + (c.attorneys_in_pipeline || 0) + " in the pipeline" })),
          h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Stage" }), h("th", { text: "Reached this week" }), h("th", { text: "Reached ever" }), h("th", { text: "At this stage now" }), h("th", { text: "Who records it" }))),
            h("tbody", null, (c.stages || []).map(function (s) { return h("tr", null, h("td", { text: STAGE_WORD[s.stage] || s.stage }), h("td", { text: String(s.reached_in_period) }), h("td", { text: String(s.reached_ever) }), h("td", { text: String(s.at_this_stage_now) }), h("td", { class: "small muted", text: STAGE_HOW[s.stage] || "" })); }))))),
        budgetCard,
        h("div", { class: "card", id: "pipe-tool-card" }, h("label", { for: "pipe-tool", style: "font-weight:700" }, "Where your outreach is sent from"), h("div", { class: "row", style: "gap:10px;flex-wrap:wrap;margin-top:6px" }, toolIn,
          h("span", { class: "small muted", text: "Kept with each email or follow-up you record below. Dela AI sends nothing." }))),
        h("div", { class: "card", id: "pipe-stalled" }, titled("h2", "Stuck (" + (r.stalled || []).length + ")", "pipeline_stalled"),
          (r.stalled || []).length ? h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Attorney" }), h("th", { text: "Why" }), h("th", { text: "Waiting" }), h("th", { text: "Last reached out" }), h("th", { text: "" }))),
            h("tbody", null, r.stalled.map(function (s) {
              return h("tr", null, h("td", null, h("strong", { text: s.name || "Member " + s.bd_member_id }), h("div", { class: "muted small", text: (s.firm ? s.firm + " | " : "") + "Website member " + s.bd_member_id })),
                h("td", { text: s.reason + (s.gig ? ": \"" + s.gig + "\"" : "") }), h("td", { text: s.days_waiting + (s.days_waiting === 1 ? " day" : " days") }), h("td", { text: s.last_touch ? day(s.last_touch) : "Not recorded" }), h("td", null, mark(s, "follow_up")));
            })))) : h("p", { class: "muted", text: "Nobody is stuck right now." }),
          h("p", { class: "small muted", text: "The rules: emailed and not claimed after " + (rules.emailed_not_claimed_days || 7) + " days; claimed and the prepared playbook not opened after " + (rules.claimed_playbook_unopened_days || 2) + " days; claimed and no gig after " + (rules.claimed_no_gig_days || 3) + " days; a gig with no proposals after " + (rules.gig_no_proposals_hours || 48) + " hours; proposals and nobody hired after " + (rules.proposals_no_hire_days || 5) + " days. Change them in Settings, under \"Pipeline\"." })),
        h("div", { class: "card", id: "pipe-add-card" }, titled("h2", "Add attorneys", "pipeline_add"), idsIn, h("div", { class: "row", style: "margin-top:8px;gap:10px;flex-wrap:wrap" }, addBtn, addMsg),
          h("p", { class: "small muted", text: "Dela AI reads each listing from the Lawfecta website: name, firm, city, state, website, category and plan. A listing on a claim plan counts as \"Listing built\". Adding sends nothing to anyone." })),
        h("div", { class: "card", id: "pipe-list" }, titled("h2", "Attorneys (" + (r.attorneys || []).length + ")", "pipeline_list"),
          (r.attorneys || []).length ? h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "Attorney" }), h("th", { text: "Stage" }), h("th", { text: "Emailed" }), h("th", { text: "Claimed" }), h("th", { text: "Gig posted" }), h("th", { text: "Proposals" }), h("th", { text: "Hired" }), h("th", { text: "" }))),
            h("tbody", null, r.attorneys.map(function (a) {
              var st = a.stages || {};
              return h("tr", null, h("td", null, h("strong", { text: a.name || "Member " + a.bd_member_id }), h("div", { class: "muted small", text: [a.firm, [a.city, a.state].filter(Boolean).join(", "), a.practice_area, "Website member " + a.bd_member_id].filter(Boolean).join(" | ") })),
                h("td", null, h("span", { class: "badge", text: STAGE_WORD[a.stage] || a.stage })), h("td", { text: day(st.emailed) }), h("td", { text: day(st.claimed) }), h("td", { text: day(st.gig_posted) }), h("td", { text: day(st.proposals_received) }), h("td", { text: day(st.hired) }),
                h("td", null, h("div", { class: "row", style: "gap:6px;flex-wrap:wrap" }, mark(a, st.emailed ? "follow_up" : "emailed"),
                  h("button", { class: "ghost small", type: "button", "aria-label": "Take " + (a.name || a.bd_member_id) + " off the list", onclick: function () {
                    if (!confirm("Take " + (a.name || "member " + a.bd_member_id) + " off the pipeline list? Nothing is deleted, and adding the number again puts them back.")) return;
                    api.post("/admin/pipeline/leave", { bd_member_id: a.bd_member_id }).then(check).then(function () { ok("Taken off the list"); pipelineTab(); }).catch(fail);
                  } }, "Take off the list"))));
            })))) : h("p", { class: "muted", text: "Nobody yet. Add attorneys by their website member number above, or ask the Team connector to add them." })),
        claimsCard(),
        claimLinksCard(),
        preparedCard(),
        profileLinksCard(),
        h("div", { class: "card", id: "pipe-connect" }, titled("h2", "Use it in ChatGPT or Claude", "pipeline_connect"),
          r.on ? [h("p", { text: "Add this address as a connector in ChatGPT or Claude. It brings you to Dela AI to approve, with your own login. Only the owner and people with the role \"growth\" can approve it." }),
            h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, url, h("button", { class: "ghost small", type: "button", onclick: function () { url.select(); try { navigator.clipboard.writeText(url.value); ok("Copied"); } catch (e) { ok("Select the address and copy it."); } } }, "Copy")),
            (r.connections || []).length ? h("ul", { class: "small" }, r.connections.map(function (x) { return h("li", { text: x.name + ", from " + x.client_name + ", last used " + D.dateTime(x.last_used_at) }); })) : h("p", { class: "small muted", text: "No one has connected yet." })]
            : h("p", { class: "notice", text: "The Team connector is switched off. An owner turns it on in Switches (\"The Lawfecta Team connector\"). This page works either way." }),
          h("p", { class: "small muted", text: "To let someone use it: Lawfecta Team page, add them with the role \"Growth\". Taking the role away stops their connection at once." }))));
    }).catch(fail);
  }

  // ---------- Team ----------

  function team() {
    api.get("/admin/staff").then(function (r) {
      var idIn = h("input", { type: "number", min: "1", placeholder: "BD member ID", "aria-label": "BD member ID" });
      var roleIn = h("select", { "aria-label": "Role" }, h("option", { value: "reviewer", text: "Reviewer (checks attorneys and milestones)" }), h("option", { value: "support", text: "Support (access list, holds, jobs)" }), h("option", { value: "finance", text: "Finance (payments and holds)" }), h("option", { value: "growth", text: "Growth (the pipeline, claim listings and the Team connector, nothing else)" }), h("option", { value: "owner", text: "Owner (everything)" }));
      body(h("div", null, pageHead("Lawfecta Team", "team"),
        h("p", { class: "muted", text: "Team members can open Dela AI and this admin area. Only owners can change settings, plans and switches. A person must open Dela AI once before they can be added." }),
        ownerOnly(h("div", { class: "card" }, titled("h2", "Add a team member", "team_add"), h("div", { class: "row", style: "margin-top:8px" }, idIn, roleIn,
          h("button", { onclick: function () { api.post("/admin/staff/grant", { bd_member_id: idIn.value, role: roleIn.value }).then(check).then(function () { ok("Added. They need to refresh Dela AI."); team(); }).catch(fail); } }, "Add")))),
        h("div", { class: "card scroll" }, h("table", null, h("tbody", null, r.data.map(function (s) {
          return h("tr", null, h("td", null, h("strong", { text: s.name }), h("div", { class: "muted small", text: "BD " + s.bd_member_id + " | " + s.email })), h("td", { text: s.role }), h("td", { text: D.date(s.granted_at) }),
            h("td", null, ownerOnly(h("button", { class: "ghost small", onclick: function () {
              if (!confirm("Remove " + s.name + " as " + s.role + "?")) return;
              api.post("/admin/staff/revoke", { id: s.id }).then(check).then(function () { ok("Removed"); team(); }).catch(fail);
            } }, "Remove"))));
        }))))));
    }).catch(fail);
  }

  // ---------- Holds, audit, jobs ----------

  // ---------- Refer and earn ----------
  function referrals() {
    api.get("/admin/referrals").then(function (r) {
      var d = r.data;
      var c = d.counts || {};
      var who = function (p) { return p ? (p.name || "BD " + p.bd_member_id) + " (BD " + p.bd_member_id + (p.side ? ", " + D.SIDE[p.side] : "") + ")" : ""; };
      var act = function (x, action, label, cls, ask) {
        return h("button", { class: (cls || "ghost") + " small", onclick: function () {
          var reason = prompt(ask);
          if (!reason) return;
          api.post("/admin/referrals/decide", { id: x.id, action: action, reason: reason }).then(check).then(function () { ok("Done"); referrals(); }).catch(fail);
        } }, label);
      };
      var rows = d.referrals.map(function (x) {
        var buttons = [];
        if (x.status === "review") buttons.push(act(x, "approve", "Approve", "", "Why is this invite fine?"), act(x, "reject", "Reject", "danger", "Why are you rejecting it?"));
        if (x.status === "pending") buttons.push(act(x, "reject", "Reject", "danger", "Why are you rejecting it?"));
        if (isOwner && x.status === "pending") buttons.push(act(x, "qualify", "Give credit now", "ghost", "Why give credit before the wait is over?"));
        if (isOwner && x.status === "qualified") buttons.push(act(x, "reverse", "Take back", "danger", "Why are you taking the credit back (for example: refunded on the website)?"));
        return h("tr", null,
          h("td", null, h("strong", { text: who(x.friend) }), h("div", { class: "muted small", text: x.friend.email || "" })),
          h("td", { text: x.kind === "affiliate" ? "Affiliate " + x.affiliate_key : who(x.referrer) + (x.affiliate_key ? " and affiliate " + x.affiliate_key : "") }),
          h("td", { text: D.dateTime(x.claimed_at) }),
          h("td", null, h("span", { class: "badge", text: x.status_text }), x.reason ? h("div", { class: "muted small", text: x.reason.split("_").join(" ") }) : null,
            x.first_paid_seen_at ? h("div", { class: "muted small", text: "Paid plan since " + D.date(x.first_paid_seen_at) }) : null),
          h("td", null, h("div", { class: "row" }, buttons)));
      });
      var adjBd = h("input", { placeholder: "BD member ID", inputmode: "numeric", style: "width:140px" });
      var adjSide = h("select", null, h("option", { value: "attorney" }, "Attorney"), h("option", { value: "freelancer" }, "Freelancer"));
      var adjAmt = h("input", { placeholder: "Dollars, for example 10 or -10", style: "width:200px" });
      var adjWhy = h("input", { placeholder: "Reason", style: "min-width:220px" });
      var blkBd = h("input", { placeholder: "BD member ID", inputmode: "numeric", style: "width:140px" });
      var blkWhy = h("input", { placeholder: "Reason", style: "min-width:220px" });
      var idem = "adj-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
      body(h("div", null, pageHead("Referrals", "referrals"),
        h("div", { class: "stats" },
          h("div", { class: "stat-tile" }, h("div", null, h("div", { class: "muted small" }, "Program ", tipPair("ref_switch")[0]), h("div", { class: "stat", text: { off: "Off", staff: "Team only", list: "Access list", everyone: "Everyone" }[d.switch] || "Off" }))),
          h("div", { class: "stat-tile" }, h("div", null, h("div", { class: "muted small", text: "Invite links made" }), h("div", { class: "stat", text: String(d.links) }))),
          h("div", { class: "stat-tile" }, h("div", null, h("div", { class: "muted small", text: "Waiting, being checked, earned" }), h("div", { class: "stat", text: (c.pending || 0) + " / " + (c.review || 0) + " / " + (c.qualified || 0) }))),
          h("div", { class: "stat-tile" }, h("div", null, h("div", { class: "muted small", text: "Credit held (attorney / freelancer)" }), h("div", { class: "stat", style: "font-size:20px", text: D.money(d.credit.attorney) + " / " + D.money(d.credit.freelancer) })))),
        tipPair("ref_switch")[1],
        h("p", { class: "muted small", text: "Partnero for affiliates: " + (d.partnero_sync ? "on" : "off (setting referrals.partnero_sync)") + "." }),
        section("ref_list", "Invites", "ref_list", true, h("span", { class: "badge", text: String(d.referrals.length) }),
          rows.length ? h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "New member" }), h("th", { text: "Invited by" }), h("th", { text: "Saved" }), h("th", { text: "Where it stands" }), h("th", { text: "" }))), h("tbody", null, rows)))
            : h("p", { class: "muted", text: "No invites saved yet." })),
        section("ref_ledger", "Credit entries", "ref_ledger", false, h("span", { class: "badge", text: String(d.ledger.length) }),
          d.ledger.length ? h("div", { class: "scroll" }, h("table", null, h("tbody", null, d.ledger.map(function (l) {
            return h("tr", null, h("td", { text: D.dateTime(l.at) }), h("td", { text: (l.name || "") + " (BD " + l.bd_member_id + ")" }), h("td", { text: D.SIDE[l.side] }),
              h("td", { text: (l.amount_cents < 0 ? "-" : "") + D.money(Math.abs(l.amount_cents)) }), h("td", { text: l.kind.split("_").join(" ") }), h("td", { class: "small", text: l.note }));
          })))) : h("p", { class: "muted", text: "No credit yet." })),
        ownerOnly(section("ref_adjust", "Correct someone's credit", "ref_adjust", false, null, [
          h("div", { class: "row" }, adjBd, adjSide, adjAmt, adjWhy, h("button", { onclick: function () {
            var dollars = Number(adjAmt.value);
            if (!adjBd.value || !isFinite(dollars) || dollars === 0 || !adjWhy.value) return D.toast(app, "Fill in the member, an amount and a reason.", true);
            api.post("/admin/referrals/adjust", { bd_member_id: adjBd.value, side: adjSide.value, cents: Math.round(dollars * 100), reason: adjWhy.value, idem: idem })
              .then(check).then(function () { ok("Credit corrected"); referrals(); }).catch(fail);
          } }, "Save correction")),
        ])),
        section("ref_block", "Block or unblock a member", "ref_block", false, h("span", { class: "badge", text: d.blocks.length + " blocked" }), [
          d.blocks.length ? h("ul", { class: "list" }, d.blocks.map(function (b) { return h("li", { text: (b.name || "") + " (BD " + b.bd_member_id + "): " + b.reason }); })) : null,
          h("div", { class: "row" }, blkBd, blkWhy,
            h("button", { class: "danger", onclick: function () { blockCall(true); } }, "Block"),
            h("button", { class: "ghost", onclick: function () { blockCall(false); } }, "Unblock")),
        ])));
      function blockCall(blocked) {
        if (!blkBd.value || !blkWhy.value) return D.toast(app, "Fill in the member and a reason.", true);
        api.post("/admin/referrals/block", { bd_member_id: blkBd.value, blocked: blocked, reason: blkWhy.value }).then(check).then(function () { ok(blocked ? "Blocked" : "Unblocked"); referrals(); }).catch(fail);
      }
    }).catch(fail);
  }

  function holds() {
    api.get("/admin/holds").then(function (r) {
      body(h("div", null, pageHead("Holds", "holds"),
        h("p", { class: "muted", text: "A hold pauses new actions for a person (new allowances, and later hiring and payments). Their records stay readable. Place one from the People page." }),
        r.data.length ? h("div", { class: "card scroll" }, h("table", null, h("tbody", null, r.data.map(function (x) {
          return h("tr", null, h("td", null, h("strong", { text: x.name || x.scope_id }), h("div", { class: "muted small", text: "BD " + (x.bd_member_id || "") })), h("td", { text: x.reason }), h("td", { text: x.severity }), h("td", { text: D.dateTime(x.created_at) }),
            h("td", null, h("button", { class: "ghost small", onclick: function () {
              var ev = prompt("What did you check before releasing this hold?");
              if (!ev) return;
              api.post("/admin/holds/release", { id: x.id, evidence: ev }).then(check).then(function () { ok("Released"); holds(); }).catch(fail);
            } }, "Release")));
        })))) : h("p", { class: "muted", text: "No active holds." })));
    }).catch(fail);
  }

  // Step 145: every Community discussion in one place, with the Lawfecta Team's actions and the label list
  var dq = { board: "", state: "", label: "", q: "", offset: 0, open: "" };
  var DQ_STATES = [["", "Every state"], ["needs_answer", "Needs an answer"], ["solved", "Solved"], ["reported", "Reported"], ["pinned", "Pinned"], ["closed", "Closed"], ["removed", "Removed"], ["images", "Has images"]];
  var DQ_ERR = { reason_needed: "Write the reason first (at least 5 letters). The author is told.", too_many_pins: "This space already has its full number of pinned discussions. Unpin one first.",
    author_cannot_read: "The member who started this discussion cannot read that space, so it cannot be moved there.", has_replies: "Other members replied in this private space, for its readers only. It cannot be moved to another space.", not_open: "That is turned off.", not_found: "That is not there any more. Reload the list.",
    name_needed: "Write a label name of 2 to 40 letters.", name_taken: "A label with that name is already on the list.", label_not_found: "That label is not on the list any more.", forbidden: "Only the Lawfecta Team can do that." };
  function discussions() {
    var say = function (e) { var r = e && (e.reason || e.message); D.toast(app, DQ_ERR[r] || "That did not work. Try again.", true); };
    var good = function (r) { if (!r || r.ok === false) { var e = new Error((r && r.reason) || "no"); e.reason = r && r.reason; throw e; } return r; };
    var qs = Object.keys(dq).filter(function (k) { return k !== "open" && dq[k] !== "" && dq[k] !== 0; }).map(function (k) { return k + "=" + encodeURIComponent(dq[k]); }).join("&");
    api.get("/admin/discussions" + (qs ? "?" + qs : "")).then(good).then(function (r) {
      var st = r.stats || {}, labels = r.labels || [], spaces = r.spaces || [];
      var tile = function (id, label, n) { return h("div", { class: "tile col", id: id }, h("div", { class: "muted small", text: label }), h("div", { class: "stat", text: String(n || 0) })); };
      var act = function (bodyOf, text) { return function () { api.post("/community/manage", bodyOf()).then(good).then(function () { ok(text); discussions(); }).catch(say); }; };
      var q = h("input", { id: "dq-q", type: "search", "aria-label": "Words to find", maxlength: "80", placeholder: "Words in a title, a post or a reply", value: dq.q, style: "flex:1;min-width:200px" });
      var pick = function (id, label, list, cur) { return h("select", { id: id, "aria-label": label }, list.map(function (x) { return h("option", { value: x[0], text: x[1], selected: x[0] === cur }); })); };
      var sBoard = pick("dq-board", "Space", [["", "Every space"]].concat(spaces.map(function (x) { return [x.key, x.name]; })), dq.board);
      var sLabel = pick("dq-label", "Label", [["", "Every label"]].concat(labels.map(function (l) { return [l.id, l.name + (l.hidden ? " (hidden)" : "")]; })), dq.label);
      var sState = pick("dq-state", "State", DQ_STATES, dq.state);
      var go = function () { dq.q = q.value.trim(); dq.board = sBoard.value; dq.label = sLabel.value; dq.state = sState.value; dq.offset = 0; dq.open = ""; discussions(); };
      q.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } });
      var badge = function (text, cls) { return h("span", { class: "badge" + (cls ? " " + cls : ""), style: "margin:0 4px 4px 0", text: text }); };
      function panel(x) {
        var why = h("input", { "aria-label": "Reason", maxlength: "500", placeholder: "Reason, for closing or removing. The author is told.", style: "flex:1;min-width:220px" });
        var lab = pick("dq-m-label", "Label for this discussion", [["", "No label"]].concat(labels.map(function (l) { return [l.id, l.name + (l.hidden ? " (hidden)" : "")]; })), x.label_id || "");
        var mv = pick("dq-m-space", "Space to move to", spaces.filter(function (sp) { return sp.key !== x.board; }).map(function (sp) { return [sp.key, sp.name]; }), "");
        var edits = h("div", { id: "dq-edits" });
        var showEdits = function () {
          D.clear(edits); edits.appendChild(h("p", { class: "muted", text: "Loading..." }));
          api.get("/admin/discussions/edits?id=" + x.id).then(good).then(function (e) {
            D.clear(edits);
            if (!e.edits.length) { edits.appendChild(h("p", { class: "muted", text: "No post in this discussion was edited." })); return; }
            e.edits.forEach(function (d) {
              edits.appendChild(h("div", { class: "tile", style: "margin:6px 0" }, h("div", { class: "muted small", text: (d.what === "reply" ? "A reply" : "The discussion") + ", edited by " + (d.editor || "a member") + " on " + D.dateTime(d.created_at) + ". Before the edit it said:" }),
                d.cleared_at ? h("p", { class: "muted", text: "Cleared by the Lawfecta Team on " + D.dateTime(d.cleared_at) + "." }) : h("div", null, d.old_title ? h("p", { style: "margin:6px 0 0;font-weight:700", text: d.old_title }) : null, h("p", { style: "margin:6px 0 0;white-space:pre-wrap;overflow-wrap:anywhere", text: d.old_body }))));
            });
            if (e.can_clear && e.edits.some(function (d) { return !d.cleared_at; })) edits.appendChild(h("button", { class: "ghost small", type: "button", id: "dq-clear", onclick: function () {
              var ids = {}, calls = [];
              e.edits.forEach(function (d) { if (!d.cleared_at) ids[d.reply_id ? "r:" + d.reply_id : "t:" + d.topic_id] = 1; });
              Object.keys(ids).forEach(function (k) { calls.push(api.post("/community/manage", k.charAt(0) === "r" ? { action: "clear_edits", reply_id: k.slice(2) } : { action: "clear_edits", topic_id: k.slice(2) }).then(good)); });
              Promise.all(calls).then(function () { ok("Earlier wording cleared."); showEdits(); }).catch(say);
            } }, "Clear earlier wording"));
          }).catch(say);
        };
        var gone = x.status === "removed";
        return h("div", { id: "dq-manage", class: "col", style: "gap:10px;padding:6px 0" },
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" },
            gone ? null : h("button", { class: "ghost small", type: "button", id: "dq-pin", onclick: act(function () { return { action: x.pinned ? "unpin" : "pin", topic_id: x.id }; }, x.pinned ? "Unpinned." : "Pinned to the top of its space.") }, x.pinned ? "Unpin" : "Pin to the top"),
            gone ? null : x.closed ? h("button", { class: "ghost small", type: "button", id: "dq-reopen", onclick: act(function () { return { action: "reopen", topic_id: x.id }; }, "Reopened.") }, "Reopen discussion") : null,
            h("button", { class: "ghost small", type: "button", id: "dq-edits-show", onclick: showEdits }, "Earlier wording" + (x.edits ? " (" + x.edits + ")" : ""))),
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, lab, h("button", { class: "ghost small", type: "button", id: "dq-label-save", onclick: act(function () { return { action: "label", topic_id: x.id, label_id: lab.value }; }, "Label saved.") }, "Save label"),
            mv.options.length ? mv : null, mv.options.length ? h("button", { class: "ghost small", type: "button", id: "dq-move", onclick: act(function () { return { action: "move", topic_id: x.id, board: mv.value }; }, "Moved. The author was told.") }, "Move to this space") : null),
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, gone ? null : why,
            gone || x.closed ? null : h("button", { class: "ghost small", type: "button", id: "dq-close", onclick: act(function () { return { action: "close", topic_id: x.id, reason: why.value }; }, "Closed. The author was told why.") }, "Close discussion"),
            gone ? h("button", { class: "ghost small", type: "button", id: "dq-back", onclick: function () { api.post("/community/moderate", { topic_id: x.id, remove: false }).then(good).then(function () { ok("Put back."); discussions(); }).catch(say); } }, "Put back")
              : h("button", { class: "ghost small", type: "button", id: "dq-remove", onclick: function () { api.post("/community/moderate", { topic_id: x.id, remove: true, reason: why.value }).then(good).then(function () { ok("Removed. The author was told why."); discussions(); }).catch(say); } }, "Remove discussion")),
          x.closed && x.closed_reason ? h("p", { class: "muted small", style: "margin:0", text: "Closed. Reason: " + x.closed_reason }) : null,
          gone && x.removed_reason ? h("p", { class: "muted small", style: "margin:0", text: "Removed. Reason: " + x.removed_reason }) : null, edits);
      }
      var rows = [];
      (r.rows || []).forEach(function (x) {
        rows.push(h("tr", { "data-topic": x.id }, h("td", null, h("strong", { style: "overflow-wrap:anywhere", text: x.title }), h("div", { class: "muted small", text: (x.author.name || "A member") + ", " + (x.author.role || "") })),
          h("td", { text: x.board_name }), h("td", { text: x.label || "" }), h("td", { text: String(x.replies) }), h("td", { text: D.dateTime(x.last_at) }),
          h("td", null, x.reports ? badge("Reported " + x.reports, "bad") : null, x.status === "removed" ? badge("Removed", "held") : null, x.pinned ? badge("Pinned") : null, x.closed ? badge("Closed") : null,
            x.status === "open" && x.solved ? badge("Solved") : null, x.status === "open" && !x.replies ? badge("Needs an answer") : null, x.images ? badge(x.images + (x.images === 1 ? " image" : " images")) : null,
            x.status === "open" && !x.reports && !x.pinned && !x.closed && !x.solved && x.replies && !x.images ? badge("Open") : null),
          h("td", null, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, h("a", { class: "btn ghost small", href: "/dela?tab=community&topic=" + x.id, target: "_blank", rel: "noopener" }, "Open"),
            h("button", { class: "ghost small", type: "button", "aria-expanded": String(dq.open === x.id), onclick: function () { dq.open = dq.open === x.id ? "" : x.id; discussions(); } }, "Manage")))));
        if (dq.open === x.id) rows.push(h("tr", null, h("td", { colspan: "7" }, panel(x))));
      });
      var to = r.offset + (r.rows || []).length;
      var newName = h("input", { id: "dq-l-new", "aria-label": "Name of a new label", maxlength: "40", placeholder: "A new label", style: "flex:1;min-width:180px" });
      var saveLabel = function (b, text) { api.post("/admin/discussions/label", b).then(good).then(function () { ok(text); discussions(); }).catch(say); };
      body(h("div", null, pageHead("Discussions", "discussions"),
        h("p", { class: "muted", text: "Every Community discussion. Reported ones come first, then the newest activity. A member sees these changes in Community at once." }),
        h("div", { class: "grid", id: "dq-stats" }, tile("dq-s-needs", "Need an answer", st.needs_answer), tile("dq-s-reported", "Reported posts waiting", st.reported), tile("dq-s-topics", "New discussions, last 7 days", st.week_topics), tile("dq-s-replies", "New replies, last 7 days", st.week_replies)),
        h("p", { class: "muted small", id: "dq-spaces", text: "Open discussions by space: " + spaces.map(function (x) { return x.name + " " + x.open; }).join(" · ") + ". Up to " + r.pins_per_space + " pinned in one space." }),
        h("div", { class: "card" }, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, q, sBoard, sLabel, sState, h("button", { class: "small", type: "button", id: "dq-go", onclick: go }, "Show"))),
        rows.length ? h("div", { class: "card scroll" }, h("table", { id: "dq-table" }, h("thead", null, h("tr", null, ["Discussion", "Space", "Label", "Replies", "Last activity", "State", "Actions"].map(function (x) { return h("th", { text: x }); }))), h("tbody", null, rows)))
          : h("p", { class: "muted", id: "dq-none", text: "No discussion matches." }),
        h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;margin:8px 0" }, h("span", { class: "grow small muted", id: "dq-count", text: r.total ? "Showing " + (r.offset + 1) + " to " + to + " of " + r.total + "." : "" }),
          r.offset > 0 ? h("button", { class: "ghost small", type: "button", onclick: function () { dq.offset = Math.max(0, r.offset - r.limit); dq.open = ""; discussions(); } }, "Previous") : null,
          to < r.total ? h("button", { class: "ghost small", type: "button", onclick: function () { dq.offset = r.offset + r.limit; dq.open = ""; discussions(); } }, "Next") : null),
        h("div", { class: "card", id: "dq-labels" }, h("h2", { style: "margin-top:0", text: "Labels" }),
          h("p", { class: "muted small", text: "One list for every space. A member picks one label when posting and can filter a space by it. A hidden label stays on the discussions that carry it and is no longer offered." }),
          h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, ["Label", "Order", "Discussions", ""].map(function (x) { return h("th", { text: x }); }))), h("tbody", null, labels.map(function (l) {
            var nm = h("input", { "aria-label": "Name of the label " + l.name, maxlength: "40", value: l.name }), so = h("input", { "aria-label": "Order of the label " + l.name, type: "number", value: String(l.sort), style: "width:90px" });
            return h("tr", { "data-label": l.name }, h("td", null, nm, l.hidden ? h("span", { class: "badge held", style: "margin-left:6px", text: "Hidden" }) : null), h("td", null, so), h("td", { text: String(l.used) }),
              h("td", null, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, h("button", { class: "ghost small", type: "button", onclick: function () { saveLabel({ id: l.id, name: nm.value, sort: so.value }, "Label saved."); } }, "Save"),
                h("button", { class: "ghost small", type: "button", onclick: function () { saveLabel({ id: l.id, hidden: !l.hidden }, l.hidden ? "The label is offered again." : "The label is hidden."); } }, l.hidden ? "Show" : "Hide"))));
          })))),
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;margin-top:10px" }, newName, h("button", { class: "small", type: "button", id: "dq-l-add", onclick: function () { saveLabel({ name: newName.value }, "Label added."); } }, "Add label")))));
    }).catch(fail);
  }

  // Step 146: the Community catalog "Resources & templates". Only the Lawfecta Team publishes to it, here: add, edit,
  // hide, order, audience, category and who may open it. A resource is a link or a file kept in private storage.
  var rq = { q: "", audience: "", state: "", open: "", fileOk: false };
  var RQ_SENSITIVE = "Never upload sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. A resource is a template or a guide, never a client's file. Take out every client name and case number first.";
  var RQ_AUD = [["both", "Attorneys, freelancers and agencies"], ["attorneys", "Attorneys"], ["freelancers", "Freelancers and agencies"]];
  var RQ_ACCESS = [["everyone", "Everyone"], ["team", "Lawfecta Team only"]];
  var RQ_STATES = [["", "Every state"], ["shown", "Not hidden"], ["hidden", "Hidden"], ["team", "Lawfecta Team only"], ["no_file", "Waiting for a file"]];
  var RQ_TYPES = ["pdf", "docx", "xlsx", "csv", "txt", "png", "jpg"];
  var RQ_ERR = { title_needed: "Write a title of 3 to 120 letters.", summary_too_long: "The description is too long. Keep it to 400 letters.", category_needed: "Write a category of 2 to 40 letters.", format_needed: "Choose a format from the list.",
    kind_needed: "Choose a link or a file.", link_needed: "Write the full link. It starts with https:// and has no spaces.", audience_needed: "Choose who the resource is for.", access_not_available: "That access rule cannot be chosen yet. Choose \"Everyone\" or \"Lawfecta Team only\".",
    order_needed: "The order is a number from 0 to 100000.", not_found: "That resource is not there any more. Reload the list.", not_a_file: "This resource is a link. Change its type to \"A file\" and save first.", no_file: "This resource has no file yet.",
    wrong_type: "That file is not a type Dela AI takes here, or its contents are not what its name says. Use PDF, DOCX, XLSX, CSV, TXT, PNG or JPG.", active_content: "That file holds scripts, macros or files hidden inside it. Save a clean copy and try again.",
    damaged: "That file could not be read. It may be damaged.", not_checked: "That file could not be checked for sensitive data, so it was not taken. Save it again as a PDF or DOCX and try once more.", file_too_big: "That file is too big.", sensitive_data: "That looks like sensitive data. Take it out and try again.", looks_like_client_info: "This looks like it holds client information. Take it out: a resource is never about a client.",
    tick_needed: "Tick the box first: the file must hold no client or sensitive data.", forbidden: "Only the Lawfecta Team can do that." };
  function resourcesTab() {
    var good = function (r) { if (!r || r.ok === false) { var e = new Error((r && r.reason) || "no"); e.reason = r && r.reason; e.note = r && r.message; e.max_kb = r && r.max_kb; throw e; } return r; };
    var qs = ["q", "audience", "state"].filter(function (k) { return rq[k] !== ""; }).map(function (k) { return k + "=" + encodeURIComponent(rq[k]); }).join("&");
    api.get("/admin/resources" + (qs ? "?" + qs : "")).then(good).then(function (r) {
      var st = r.stats || {}, maxMb = Math.floor((r.max_kb || 0) / 1024);
      var why = function (e) { var k = e && (e.reason || e.message); return k === "file_too_big" ? "That file is too big. The largest is " + (e.max_kb ? Math.floor(e.max_kb / 1024) : maxMb) + " MB." : (k === "sensitive_data" && e.note) || RQ_ERR[k] || "That did not work. Try again."; };
      var say = function (e) { D.toast(app, why(e), true); };
      var tile = function (id, label, n) { return h("div", { class: "tile col", id: id }, h("div", { class: "muted small", text: label }), h("div", { class: "stat", text: String(n || 0) })); };
      var pick = function (id, label, list, cur) { return h("select", { id: id, "aria-label": label }, list.map(function (x) { return h("option", { value: x[0], text: x[1], selected: x[0] === cur }); })); };
      var badge = function (text, cls) { return h("span", { class: "badge" + (cls ? " " + cls : ""), style: "margin:0 4px 4px 0", text: text }); };
      var field = function (label, node, hint, alone) { return h("label", { style: "display:flex;flex-direction:column;align-items:stretch;gap:4px;min-width:0;font-weight:700" + (alone ? "" : ";flex:1 1 200px") }, label, node, hint ? h("span", { class: "muted small", style: "font-weight:400", text: hint }) : null); };
      var nameOf = function (list, k) { var f = list.filter(function (x) { return x[0] === k; })[0]; return f ? f[1] : k; };
      // Sends the chosen file for one resource; answers with a promise
      var sendFile = function (id, f) {
        var ext = String(f.name || "").split(".").pop().toLowerCase();
        if (RQ_TYPES.indexOf(ext === "jpeg" ? "jpg" : ext) < 0) return Promise.reject({ reason: "wrong_type" });
        if (r.max_kb && f.size > r.max_kb * 1024) return Promise.reject({ reason: "file_too_big" });
        return api.raw("/admin/resources/file?id=" + id + "&name=" + encodeURIComponent(f.name), f, f.type || "application/octet-stream").then(good);
      };
      // The part of a form that takes the file: the notice, the tick, the chooser
      function filePart(idp, have) {
        var file = h("input", { type: "file", id: idp + "-file", "aria-label": "File of the resource", accept: ".pdf,.docx,.xlsx,.csv,.txt,.png,.jpg,.jpeg" });
        var sure = h("input", { type: "checkbox", id: idp + "-sure" });
        sure.checked = !!rq.fileOk;
        sure.addEventListener("change", function () { rq.fileOk = sure.checked; });
        var el = h("div", { id: idp + "-filebox", style: "display:flex;flex-direction:column;gap:8px" },
          h("p", { class: "notice", role: "note", id: idp + "-sensitive", style: "margin:0", text: RQ_SENSITIVE }),
          field(have ? "Replace the file" : "File", file, "PDF, DOCX, XLSX, CSV, TXT, PNG or JPG, up to " + maxMb + " MB. Files with scripts or macros are refused. It is kept privately; a member gets a download link that works for " + r.link_minutes + (r.link_minutes === 1 ? " minute." : " minutes."), true),
          h("label", { class: "row", for: idp + "-sure", style: "gap:8px;align-items:flex-start;font-weight:400" }, sure, h("span", { text: "This file holds no client or sensitive data." })));
        return { el: el, chosen: function () { return file.files && file.files[0]; }, sure: function () { return sure.checked; } };
      }
      // The fields of one resource, for a new one (x empty) or an existing one
      function form(x, idp) {
        var title = h("input", { id: idp + "-title", maxlength: "120", value: x.title || "", placeholder: "For example: Delegation readiness checklist" });
        var sum = h("textarea", { id: idp + "-summary", rows: "2", maxlength: "400", placeholder: "One or two lines on what it is and when to use it." });
        sum.value = x.summary || "";
        var cat = h("input", { id: idp + "-category", maxlength: "40", value: x.category || "", list: idp + "-cats", placeholder: "For example: Delegation" });
        var cats = h("datalist", { id: idp + "-cats" }, (r.categories || []).map(function (c) { return h("option", { value: c }); }));
        var fmt = pick(idp + "-format", "Format", (r.formats || []).map(function (f) { return [f.key, f.name]; }), x.format || "guide");
        var kind = pick(idp + "-kind", "Type", [["link", "A link"], ["file", "A file"]], x.kind || "link");
        var url = h("input", { id: idp + "-url", type: "url", maxlength: "500", value: x.url || "", placeholder: "https://" });
        var aud = pick(idp + "-audience", "Who it is for", RQ_AUD, x.audience || "both");
        var acc = pick(idp + "-access", "Who may open it", RQ_ACCESS, x.access || "everyone");
        var sort = h("input", { id: idp + "-sort", type: "number", min: "0", max: "100000", step: "1", value: x.sort === undefined ? "" : String(x.sort), style: "width:110px" });
        var fp = filePart(idp, !!x.has_file);
        var urlF = field("Link", url, "The full address, starting with https://. It opens in a new tab.", true);
        var swap = function () { urlF.style.display = kind.value === "link" ? "flex" : "none"; fp.el.style.display = kind.value === "file" ? "flex" : "none"; };
        kind.addEventListener("change", swap); swap();
        var el = h("div", { style: "display:flex;flex-direction:column;gap:10px" },
          h("div", { class: "row", style: "gap:10px;flex-wrap:wrap;align-items:flex-start" }, field("Title", title), field("Category", h("span", { style: "display:flex;flex-direction:column" }, cat, cats), "Members filter by it. Pick one in use or type a new one.")),
          field("Description", sum, "", true),
          h("div", { class: "row", style: "gap:10px;flex-wrap:wrap;align-items:flex-start" }, field("Format", fmt), field("Type", kind), field("Who it is for", aud), field("Who may open it", acc, "\"Lawfecta Team only\" keeps it off the members' page while you prepare it."),
            field("Order", sort, "Lower numbers come first. Empty puts it last.")),
          urlF, fp.el);
        return { el: el, file: fp, kind: function () { return kind.value; },
          values: function () { var v = { title: title.value, summary: sum.value, category: cat.value, format: fmt.value, kind: kind.value, url: kind.value === "link" ? url.value.trim() : "", audience: aud.value, access: acc.value }; if (sort.value !== "") v.sort = sort.value; return v; } };
      }
      // Saves the fields, then sends the file if one was chosen
      function save(f, id, doneText, msg, btn) {
        var chosen = f.kind() === "file" ? f.file.chosen() : null;
        msg.textContent = "";
        if (chosen && !f.file.sure()) { msg.textContent = RQ_ERR.tick_needed; return; }
        btn.disabled = true;
        var v = f.values();
        if (id) v.id = id;
        api.post("/admin/resources/save", v).then(good).then(function (s) {
          if (!chosen) { ok(doneText + (f.kind() === "file" && !id ? " It shows to members once it has a file." : "")); rq.open = ""; resourcesTab(); return; }
          return sendFile(s.id, chosen).then(function () { ok(doneText + " The file is in place."); rq.open = ""; resourcesTab(); })
            .catch(function (e) { rq.open = s.id; resourcesTab(); D.toast(app, "The resource is saved, but the file was not taken. " + why(e), true); });
        }).catch(function (e) { btn.disabled = false; msg.textContent = why(e); });
      }
      var q = h("input", { id: "rq-q", type: "search", "aria-label": "Words to find", maxlength: "80", placeholder: "Words in a title, a description or a category", value: rq.q, style: "flex:1;min-width:200px" });
      var sAud = pick("rq-audience", "Audience", [["", "Every audience"]].concat(RQ_AUD), rq.audience), sState = pick("rq-state", "State", RQ_STATES, rq.state);
      var go = function () { rq.q = q.value.trim(); rq.audience = sAud.value; rq.state = sState.value; rq.open = ""; resourcesTab(); };
      q.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } });
      var openIt = function (x) { return function () { api.get("/admin/resources/link?id=" + x.id).then(good).then(function (l) { window.open(l.url, "_blank", "noopener"); }).catch(say); }; };
      function panel(x) {
        var f = form(x, "rq-e"), msg = h("div", { id: "rq-e-msg", role: "alert", class: "small", style: "color:var(--bad)" });
        var saveB = h("button", { class: "small", type: "button", id: "rq-e-save" }, "Save changes");
        saveB.addEventListener("click", function () { save(f, x.id, "Saved.", msg, saveB); });
        var hide = h("button", { class: "ghost small", type: "button", id: "rq-e-hide", onclick: function () { api.post("/admin/resources/save", { id: x.id, hidden: !x.hidden }).then(good).then(function () { ok(x.hidden ? "It shows again." : "Hidden. Members no longer see it."); resourcesTab(); }).catch(say); } }, x.hidden ? "Show" : "Hide");
        return h("div", { id: "rq-manage", style: "display:flex;flex-direction:column;gap:10px;padding:6px 0" }, f.el, msg, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, saveB, hide,
          h("button", { class: "ghost small", type: "button", id: "rq-e-cancel", onclick: function () { rq.open = ""; resourcesTab(); } }, "Cancel")),
          x.kind === "file" && x.has_file ? h("p", { class: "muted small", style: "margin:0", text: "Current file: " + x.file_name + " (" + x.kb + " KB). A new file takes its place and the old one is deleted from storage." }) : null);
      }
      var rows = [];
      (r.rows || []).forEach(function (x) {
        var ready = x.kind === "link" || x.has_file;
        rows.push(h("tr", { "data-resource": x.id }, h("td", null, h("strong", { style: "overflow-wrap:anywhere", text: x.title }), h("div", { class: "muted small", text: [x.category, x.format_name].filter(Boolean).join(" · ") })),
          h("td", null, x.kind === "link" ? "Link" : x.has_file ? h("span", { style: "overflow-wrap:anywhere", text: x.file_name + " (" + x.kb + " KB)" }) : "File"),
          h("td", { text: nameOf(RQ_AUD, x.audience) }), h("td", { text: nameOf(RQ_ACCESS, x.access) }), h("td", { text: String(x.sort) }), h("td", { text: String(x.opens) }),
          h("td", null, x.hidden ? badge("Hidden", "held") : null, !ready ? badge("Waiting for a file", "held") : null, !x.hidden && ready && x.access === "team" ? badge("Lawfecta Team only") : null,
            !x.hidden && ready && x.access === "everyone" ? badge("Showing", "ready") : null),
          h("td", null, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, ready ? h("button", { class: "ghost small", type: "button", "aria-label": "Open " + x.title, onclick: openIt(x) }, "Open") : null,
            h("button", { class: "ghost small", type: "button", "aria-expanded": String(rq.open === x.id), "aria-label": "Edit " + x.title, onclick: function () { rq.open = rq.open === x.id ? "" : x.id; resourcesTab(); } }, "Edit")))));
        if (rq.open === x.id) rows.push(h("tr", null, h("td", { colspan: "8" }, panel(x))));
      });
      var nf = form({}, "rq-n"), nMsg = h("div", { id: "rq-n-msg", role: "alert", class: "small", style: "color:var(--bad)" });
      var addB = h("button", { class: "small", type: "button", id: "rq-n-add" }, "Add resource");
      addB.addEventListener("click", function () { save(nf, "", "Added.", nMsg, addB); });
      body(h("div", null, pageHead("Resources", "resources"),
        h("p", { class: "muted", text: "The catalog members see in Community under \"Resources & templates\". Only the Lawfecta Team publishes here. A change shows to members at once." }),
        r.switch_on ? null : h("p", { class: "notice", role: "note", id: "rq-off", text: "The switch \"community_market\" is off, so members do not see Resources yet. You can prepare the catalog now." }),
        h("div", { class: "grid", id: "rq-stats" }, tile("rq-s-shown", "Showing to members", st.shown), tile("rq-s-team", "Lawfecta Team only", st.team), tile("rq-s-hidden", "Hidden", st.hidden), tile("rq-s-nofile", "Waiting for a file", st.no_file), tile("rq-s-opens", "Times opened", st.opens)),
        h("div", { class: "card" }, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, q, sAud, sState, h("button", { class: "small", type: "button", id: "rq-go", onclick: go }, "Show"))),
        rows.length ? h("div", { class: "card scroll" }, h("table", { id: "rq-table" }, h("thead", null, h("tr", null, ["Resource", "Type", "Who it is for", "Who may open it", "Order", "Opened", "State", "Actions"].map(function (x) { return h("th", { text: x }); }))), h("tbody", null, rows)))
          : h("p", { class: "muted", id: "rq-none", text: rq.q || rq.audience || rq.state ? "No resource matches." : "No resources yet. Add the first one below." }),
        h("div", { class: "card", id: "rq-new" }, h("h2", { style: "margin-top:0", text: "Add a resource" }), nf.el, nMsg, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;margin-top:10px" }, addB))));
    }).catch(fail);
  }

  // Step 147: the Member Vault. Two vaults that never mix, each with a source and its own on and off
  // (docs/briefs/step-147-community-vault.md). The pasted embed code goes to the server once and is not kept: the
  // server keeps only the address inside it, and this page shows that address as plain text.
  var VT_NAMES = { attorney: "Attorney vault", freelancer: "Freelancer and agency vault" };
  var VT_WHO = { attorney: "Attorneys see this vault, in their Attorney workspace.", freelancer: "Freelancers, agency owners and agency team members see this vault, in their Freelancer workspace." };
  var VT_ERR = { no_address: "No address was found in what you pasted. Paste the whole embed code from Beacon, or the address that starts with https://.",
    bad_address: "That address cannot be used. It must start with https:// and hold no spaces, quotes, port or login.",
    host_not_allowed: "That embed code comes from a host that is not on the list of allowed hosts, so it was not saved.",
    bad_path: "Type the page as the part after the website's address, starting with / (for example /member-vault-attorneys). Letters, digits, / - _ and . only.",
    site_page_off: "The website page source is off. Turn on the setting \"A Member Vault may show a page of the Lawfecta website\" under Settings first.",
    no_source: "A vault that is on needs a source that works. Save the embed code or the page first, or turn the vault off before taking its source away.",
    not_found: "That vault is not there. Reload the page.", forbidden: "Only the owner and the support role of the Lawfecta Team can change a vault." };
  function vaultTab() {
    var say = function (e) { var r = e && (e.reason || e.message); D.toast(app, (VT_ERR[r] || "That did not work. Try again.") + (r === "host_not_allowed" && e.host ? " Host: " + e.host + "." : ""), true); };
    var good = function (r) { if (!r || r.ok === false) { var e = new Error((r && r.reason) || "no"); e.reason = r && r.reason; e.host = r && r.host; throw e; } return r; };
    api.get("/admin/vaults").then(good).then(function (r) {
      var hosts = (r.hosts || []).join(", ") || "none", site = r.site_host || "the Lawfecta website";
      var save = function (b, text) { return function () { api.post("/admin/vaults/save", b()).then(good).then(function (x) { ok((x.changed || []).length ? text : "Nothing changed."); vaultTab(); }).catch(say); }; };
      var badge = function (text, cls, id) { return h("span", { class: "badge" + (cls ? " " + cls : ""), id: id, text: text }); };
      function card(v) {
        var a = v.audience, id = "vt-" + a, base = v.source_type === "baseline";
        var type = h("select", { id: id + "-type", "aria-label": "Source of the " + VT_NAMES[a] }, h("option", { value: "baseline", text: "Beacon embed", selected: base }),
          h("option", { value: "site_page", text: "Lawfecta website page" + (r.site_page_on ? "" : " (off for now)"), selected: !base, disabled: !r.site_page_on && base }));
        var embed = h("textarea", { id: id + "-embed", "aria-label": "Beacon embed code for the " + VT_NAMES[a], rows: "4", maxlength: "4000", placeholder: "Paste the iFrame embed code from Beacon here", style: "width:100%" });
        var path = h("input", { id: id + "-path", "aria-label": "Lawfecta website page for the " + VT_NAMES[a], maxlength: "200", placeholder: "/member-vault-" + (a === "attorney" ? "attorneys" : "freelancers"), value: v.site_path || "", style: "flex:1;min-width:220px" });
        var state = v.shown ? badge("On: members see this vault", "ready", id + "-state") : v.enabled ? badge("On, but its source does not work: members see \"Coming soon\"", "held", id + "-state") : badge("Off: members see \"Coming soon\"", "held", id + "-state");
        return h("div", { class: "card", id: id }, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center" }, h("h2", { style: "margin:0", text: VT_NAMES[a] }), state),
          h("p", { class: "muted small", text: VT_WHO[a] }),
          h("h3", { text: "Source" }),
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, type, h("button", { class: "ghost small", type: "button", id: id + "-type-save", onclick: save(function () { return { audience: a, source_type: type.value }; }, "Source changed.") }, "Use this source")),
          h("h3", { text: "Beacon embed code" }),
          h("p", { class: "small", id: id + "-url", style: "overflow-wrap:anywhere" }, h("span", { class: "muted", text: v.embed_url ? "Address in use" + (v.embed_kind === "script" ? " (a script)" : "") + ": " : "No address saved yet." }), v.embed_url ? h("code", { text: v.embed_url }) : null,
            v.embed_url && !v.embed_host_ok ? h("span", { class: "badge held", style: "margin-left:6px", text: "Its host is not on the list" }) : null),
          embed,
          h("p", { class: "muted small", text: "Dela AI keeps only the address inside the code, and only when its host is on this list: " + hosts + ". Nothing else of the code is kept or shown to members." }),
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, h("button", { class: "small", type: "button", id: id + "-embed-save", onclick: function () { if (!embed.value.trim()) { D.toast(app, "Paste the embed code first.", true); embed.focus(); return; } save(function () { return { audience: a, embed: embed.value }; }, "Embed code saved.")(); } }, "Save embed code"),
            v.embed_url ? h("button", { class: "ghost small", type: "button", id: id + "-embed-clear", onclick: save(function () { return { audience: a, embed: "" }; }, "Address removed.") }, "Remove address") : null),
          h("h3", { text: "Lawfecta website page" }),
          h("p", { class: "muted small", text: "For later, when the website plugin takes Beacon's place: a page on " + site + " that holds the plugin's shortcode. Type only the part after the website's address." + (r.site_page_on ? "" : " This source is off for now; you can save the page to have it ready.") }),
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, path, h("button", { class: "ghost small", type: "button", id: id + "-path-save", onclick: save(function () { return { audience: a, site_path: path.value }; }, "Page saved.") }, "Save page")),
          h("h3", { text: "On or off" }),
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center" },
            v.enabled ? h("button", { class: "ghost small", type: "button", id: id + "-off", onclick: save(function () { return { audience: a, enabled: false }; }, "Turned off. Members see \"Coming soon\".") }, "Turn off")
              : h("button", { class: "small", type: "button", id: id + "-on", onclick: save(function () { return { audience: a, enabled: true }; }, "Turned on. Members see this vault now.") }, "Turn on for members"),
            h("span", { class: "muted small", text: v.ready ? "To look at it first: open Community, \"Member Vault\", and pick \"" + (a === "attorney" ? "Attorney vault" : "Freelancer vault") + "\"." : "Nothing to show yet: save a source first." })),
          v.updated_by ? h("p", { class: "muted small", id: id + "-by", style: "margin-bottom:0", text: "Last changed by " + v.updated_by + " on " + D.date(v.updated_at) + "." }) : null);
      }
      body(h("div", null, pageHead("Member Vault", "vault"),
        h("p", { class: "muted", text: "Two vaults that never mix. A member sees only the vault of the workspace they are in. A vault that is off, or has no source, shows \"Coming soon\"." }),
        r["switch"] === "off" || r.hub_switch === "off" ? h("p", { class: "notice", id: "vt-switch", role: "note", text: "Members do not see \"Member Vault\" in Community yet: " + (r["switch"] === "off" ? "its switch is off (Switches, \"Member Vault in Community\")." : "the new Community is off (Switches).") + " You can set up both vaults here in the meantime." }) : null,
        (r.vaults || []).map(card),
        h("p", { class: "muted small", id: "vt-open" }, h("a", { href: "/dela?tab=community", text: "Open Community" }), h("span", { text: " to look at a vault as members will see it. Every change on this page is written to the audit log." }))));
    }).catch(fail);
  }

  // Step 150: Products (docs/briefs/step-150-community-products.md). The website sells Lawfecta's courses and
  // products as posts of two post types, one for attorneys and one for freelancers and agencies. Dela AI copies them
  // and shows each member their own side's list under Community, Learning, "Courses & Products". This page is read
  // only: what was read for each side and when, every product read, and the fields the website sent for one of them.
  var prq = { post: "" };
  var PRA_SIDE = { attorney: "Attorney products", freelancer: "Freelancer products" };
  var PRA_READ = [["title", "Title"], ["description", "Description"], ["category", "Category"], ["price", "Price"], ["link", "Link (a path on the website)"], ["image", "Picture (a path on the website)"], ["product_id", "Product id"]];
  function productsTab() {
    var good = function (r) { if (!r || r.ok === false) { var e = new Error((r && r.reason) || "no"); e.reason = r && r.reason; throw e; } return r; };
    var badge = function (text, cls) { return h("span", { class: "badge" + (cls ? " " + cls : ""), style: "margin:0 4px 4px 0", text: text }); };
    var th = function (list) { return h("thead", null, h("tr", null, list.map(function (x) { return h("th", { text: x }); }))); };
    var onSite = function (url, host) { try { var u = new URL(String(url || "")); return !!host && u.protocol === "https:" && u.host === host; } catch (e) { return false; } };
    api.get("/admin/products" + (prq.post ? "?post=" + encodeURIComponent(prq.post) : "")).then(good).then(function (r) {
      var host = r.site_host || "";
      var read = h("button", { class: "small", type: "button", id: "pra-read" }, "Read from the website now");
      read.addEventListener("click", function () {
        read.disabled = true;
        api.post("/admin/products/sync", {}).then(good).then(function (x) {
          if (x.read_ok) ok("Read from the website. " + x.products + (x.products === 1 ? " product is" : " products are") + " kept.");
          else D.toast(app, "The website did not answer for every list, or the field names in Settings are not valid. The last list was kept. See the line under each side.", true);
          productsTab();
        }).catch(function () { read.disabled = false; D.toast(app, "That did not work. Try again.", true); });
      });
      var sides = (r.sides || []).map(function (sd) {
        var rows = (sd.products || []).map(function (x) {
          return h("tr", { "data-product": x.id }, h("td", null, h("strong", { text: x.title }), h("div", { class: "muted small", text: "Website post " + x.id + (x.category ? " · " + x.category : "") + (x.program ? " · Program: " + x.program : "") })),
            h("td", { text: x.price || "No price sent" }), h("td", null, badge(x.published ? "Published" : "Not published", x.published ? "ready" : "held")),
            h("td", null, onSite(x.url, host) ? h("a", { href: x.url, target: "_blank", rel: "noopener noreferrer", text: "Open on the website" }) : h("span", { class: "muted", text: "No link read" })),
            h("td", null, h("button", { class: "ghost small", type: "button", "aria-label": "Show fields: " + x.title, onclick: function () { prq.post = x.id; productsTab(); } }, "Show fields")));
        });
        var state = !sd.post_type ? "This side is off: its post type id is 0." : !sd.tried_at ? "Not read yet." : sd.ok ? "Last read " + D.dateTime(sd.fetched_at) + "." : "The last try, " + D.dateTime(sd.tried_at) + ", did not work" + (sd.error ? " (" + sd.error + ")" : "") + (sd.fetched_at ? ". The list below is from " + D.dateTime(sd.fetched_at) + "." : ".");
        return h("div", { class: "card", id: "pra-" + sd.side }, h("h2", { style: "margin-top:0", text: PRA_SIDE[sd.side] || sd.side }),
          h("p", { id: "pra-" + sd.side + "-type" }, h("strong", { text: "Website post type id: " }), h("span", { text: String(sd.post_type || 0) })),
          h("p", { class: "muted small", id: "pra-" + sd.side + "-state", text: sd.total + (sd.total === 1 ? " product read, " : " products read, ") + sd.published + " published. " + state }),
          rows.length ? h("div", { class: "scroll" }, h("table", { id: "pra-" + sd.side + "-table" }, th(["Product", "Price as sent", "On the website", "Link", ""]), h("tbody", null, rows)))
            : h("p", { class: "muted", id: "pra-" + sd.side + "-none", text: "No products read for this side yet." }));
      });
      var one = r.one, fields = one ? Object.keys(one.fields || {}).sort() : [];
      var box = h("div", { class: "card", id: "pra-fields" }, h("h2", { style: "margin-top:0", text: "Fields the website sent" }));
      if (!one) box.appendChild(h("p", { class: "muted", id: "pra-fields-none", text: prq.post ? "That product is not in the list any more. Choose \"Show fields\" on another row." : "Choose \"Show fields\" on a product above to see every field the website sent for it." }));
      else {
        box.appendChild(h("p", { id: "pra-fields-for" }, h("strong", { text: one.title }), h("span", { class: "muted", text: " · Website post " + one.id + " · " + (PRA_SIDE[one.side] || one.side) })));
        box.appendChild(h("h3", { text: "What Dela AI read from it" }));
        box.appendChild(h("div", { class: "scroll" }, h("table", { id: "pra-read-table" }, th(["Part", "Value"]), h("tbody", null, PRA_READ.map(function (k) { return h("tr", null, h("td", { text: k[1] }), h("td", { style: "overflow-wrap:anywhere", text: (one.read || {})[k[0]] || "Nothing read" })); })))));
        box.appendChild(h("h3", { text: "Every field, as sent" }));
        box.appendChild(h("p", { class: "muted small", text: "A long value is cut at 300 letters. A value whose field name looks like a password, a key or a token is not kept." }));
        box.appendChild(fields.length ? h("div", { class: "scroll" }, h("table", { id: "pra-fields-table" }, th(["Field", "Value"]), h("tbody", null, fields.map(function (k) { return h("tr", null, h("td", null, h("code", { text: k })), h("td", { style: "overflow-wrap:anywhere", text: String(one.fields[k]) })); }))))
          : h("p", { class: "muted", text: "No fields were kept for this product." }));
        box.appendChild(h("button", { class: "ghost small", type: "button", id: "pra-fields-close", style: "margin-top:10px", onclick: function () { prq.post = ""; productsTab(); } }, "Hide fields"));
      }
      var names = r.fields && typeof r.fields === "object" && !Array.isArray(r.fields) ? r.fields : null;
      body(h("div", null, pageHead("Products", "products"),
        h("p", { class: "muted", text: "The courses and products Lawfecta sells on the website. Members see them in Community, under Learning, \"Courses & Products\": attorneys get one list, freelancers and agencies the other. Products are edited on the Lawfecta website (Brilliant Directories), not here. Buying happens on the website." }),
        h("div", { class: "card", id: "pra-top" }, h("p", { id: "pra-switch", style: "margin-top:0" }, h("strong", { text: "Courses & Products for members: " }), badge(r.switch === "everyone" ? "On for everyone" : r.switch === "list" ? "On for the access list" : r.switch === "staff" ? "On for the Lawfecta Team" : "Off", r.switch && r.switch !== "off" ? "ready" : "held"),
            r.hub_switch === "off" ? badge("The new Community is off", "held") : null),
          h("p", { class: "muted small", text: "Dela AI reads the website by itself every " + r.refresh_minutes + " minutes once the page is on for someone. \"Read from the website now\" reads at once, and works while the page is still off, so you can check the products first." }),
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, read),
          h("p", { class: "muted small", id: "pra-where", text: "To change a post type id: Settings, Community, \"The website post type whose digital products attorneys see...\" and the one for freelancers and agencies. To change which website field holds the title, the price or the link: Settings, Community, \"The website field names Dela AI reads for a digital product\". Then choose \"Read from the website now\"." })),
        sides, box,
        h("div", { class: "card", id: "pra-names" }, h("h2", { style: "margin-top:0", text: "Field names in use" }),
          names ? h("div", { class: "scroll" }, h("table", { id: "pra-names-table" }, th(["Part", "Website fields, first one with a value wins"]), h("tbody", null, PRA_READ.map(function (k) { return h("tr", null, h("td", { text: k[1] }), h("td", null, h("code", { text: Array.isArray(names[k[0]]) ? names[k[0]].join(", ") : "None" }))); }))))
            : h("p", { class: "notice bad", id: "pra-names-bad", text: "The setting \"The website field names Dela AI reads for a digital product\" is not a list of field names, so nothing can be read. Correct it in Settings, Community." }))));
    }).catch(fail);
  }
  // Step 148: Programs (docs/briefs/step-148-community-programs.md). A program is sold on the website as a digital
  // product; its course is on Heights Platform; Dela AI shows the member the program and its tools. Here the Team
  // creates a program, sets its tools under headings, and enrolls or removes members by hand. Purchases that could not
  // be placed wait in "Purchases to look at". The purchase webhook and Heights are settings that start off.
  var pgq = { open: "", fresh: false };
  var PGA_ERR = { name_needed: "Write a name of 2 to 80 letters.", name_taken: "That name is already used.", summary_too_long: "The summary is too long. Keep it to 300 letters.", line_too_long: "The line is too long. Keep it to 200 letters.",
    product_taken: "Another program already has that digital product id.", product_bad: "The digital product id can hold letters, numbers, a dot, a dash and an underscore, with no spaces.",
    course_link_bad: "The course link must start with https:// and hold no spaces.", title_needed: "Write a title of 2 to 80 letters.", group_not_found: "That heading is not in this program any more. Reload the page.",
    group_in_use: "Move or hide this heading's tools first. Only an empty heading can be removed.", note_needed: "Write a note first (at least 5 letters). It is kept in the history.",
    member_not_found: "No member has that email or website member number in Dela AI. They must sign in to Dela AI once first.", member_not_clear: "More than one member matches. Use the website member number.",
    not_found: "That is not there any more. Reload the page.", heights_off: "Heights is off. Turn on the setting \"Send program enrollments and removals to Heights Platform\" first (Settings, Community).", no_course: "This program has no Heights course or bundle id.",
    bad_request: "Something in the form is missing or not allowed. Check each box.", forbidden: "Only the Lawfecta Team can do that." };
  var PGA_AUD = [["freelancer", "Freelancers and agencies"], ["attorney", "Attorneys"], ["both", "Both"]];
  var PGA_REFUND = [["keep", "Keep access"], ["remove", "Remove access"]];
  var PGA_LOOK = { unknown_product: "No program has this digital product id", unknown_member: "No Dela AI member has this website member number" };
  var PGA_HOW = { hand: "By hand", purchase: "Purchase", refund: "Refund" };
  function programs() {
    var good = function (r) { if (!r || r.ok === false) { var e = new Error((r && r.reason) || "no"); e.reason = r && r.reason; e.host = r && r.site_host; throw e; } return r; };
    var say = function (e) { var r = e && (e.reason || e.message); D.toast(app, r === "page_not_on_site" ? "The page must be on " + (e.host || "the Lawfecta website") + ". Paste its path, such as /tools/intake-builder, or its full https address on that site." : PGA_ERR[r] || "That did not work. Try again.", true); };
    var pick = function (id, label, list, cur) { return h("select", { id: id, "aria-label": label }, list.map(function (x) { return h("option", { value: x[0], text: x[1], selected: x[0] === cur }); })); };
    var fld = function (label, el, hint) { return h("label", { class: "col", style: "gap:4px;margin:10px 0;display:flex" }, h("strong", { text: label }), el, hint ? h("span", { class: "muted small", text: hint }) : null); };
    var badge = function (text, cls) { return h("span", { class: "badge" + (cls ? " " + cls : ""), style: "margin:0 4px 4px 0", text: text }); };
    var th = function (list) { return h("thead", null, h("tr", null, list.map(function (x) { return h("th", { text: x }); }))); };
    if (pgq.open) { one(); return; }
    api.get("/admin/programs").then(good).then(function (r) {
      var rows = (r.programs || []).map(function (p) {
        return h("tr", { "data-program": p.name }, h("td", null, h("strong", { text: p.name }), h("div", null, badge(p.published ? "Published" : "Not published", p.published ? "ready" : "held"))),
          h("td", { text: (PGA_AUD.filter(function (x) { return x[0] === p.audience; })[0] || ["", ""])[1] }), h("td", { text: p.bd_product_id || "None" }), h("td", { text: String(p.tools) }), h("td", { text: String(p.enrolled) }),
          h("td", null, h("button", { class: "ghost small", type: "button", onclick: function () { pgq.open = p.id; programs(); } }, "Open")));
      });
      var nName = h("input", { id: "pga-new-name", "aria-label": "Name of the new program", maxlength: "80", placeholder: "Name of the new program", style: "flex:1;min-width:220px" });
      var nAud = pick("pga-new-aud", "Who the new program is for", PGA_AUD, "freelancer");
      var add = function () { api.post("/admin/programs/save", { name: nName.value, audience: nAud.value }).then(good).then(function (x) { ok("Program created. Fill in the rest, then publish it."); pgq.open = x.id; pgq.fresh = true; programs(); }).catch(say); };
      var look = (r.look || []).map(function (u) {
        var note = h("input", { "aria-label": "Note for purchase " + u.purchase_id, maxlength: "500", placeholder: "Note, when marking it handled", style: "min-width:180px" });
        var act = function (b, text) { return function () { api.post("/admin/programs/purchase", b()).then(good).then(function (x) { ok(x.state === "look" ? "Still not placed: " + (PGA_LOOK[x.reason] || "it could not be matched") + "." : text); programs(); }).catch(say); }; };
        return h("tr", { "data-purchase": u.purchase_id }, h("td", null, D.dateTime(u.created_at), h("div", { class: "muted small", text: u.event === "refund" ? "Refund" : "Purchase" })), h("td", { text: u.purchase_id }),
          h("td", { text: u.product_id || "None given" }), h("td", { text: u.bd_member_id || "None given" }), h("td", { text: PGA_LOOK[u.reason] || u.reason || "" }),
          h("td", null, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, h("button", { class: "ghost small", type: "button", onclick: act(function () { return { id: u.id, action: "retry" }; }, "Placed.") }, "Try again"), note,
            h("button", { class: "ghost small", type: "button", onclick: act(function () { return { id: u.id, action: "handled", note: note.value }; }, "Marked as handled.") }, "Mark handled"))));
      });
      body(h("div", null, pageHead("Programs", "programs"),
        h("p", { class: "muted", text: "A program is sold on the Lawfecta website as a digital product. Its course is on Heights Platform. Dela AI shows each enrolled member the program and its tools, under Community, Learning, \"My Programs\"." }),
        rows.length ? h("div", { class: "card scroll" }, h("table", { id: "pga-table" }, th(["Program", "For", "Digital product id", "Tools", "Enrolled", ""]), h("tbody", null, rows))) : h("p", { class: "muted", id: "pga-none", text: "No program yet. Create the first one below." }),
        h("div", { class: "card", id: "pga-new" }, h("h2", { style: "margin-top:0", text: "Create a program" }), h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, nName, nAud, h("button", { class: "small", type: "button", id: "pga-add", onclick: add }, "Create program"))),
        h("div", { class: "card", id: "pga-look" }, h("h2", { style: "margin-top:0", text: "Purchases to look at" }),
          h("p", { class: "muted small", text: "A purchase or refund the website reported that Dela AI could not place. Nothing is dropped. After you add the program or the member signs in to Dela AI, choose \"Try again\"." }),
          look.length ? h("div", { class: "scroll" }, h("table", { id: "pga-look-table" }, th(["Reported", "Purchase id", "Digital product id", "Website member number", "Why", ""]), h("tbody", null, look))) : h("p", { class: "muted", id: "pga-look-none", text: "Nothing to look at." }),
          r.look_total > look.length ? h("p", { class: "muted small", text: "Showing the newest " + look.length + " of " + r.look_total + "." }) : null),
        h("div", { class: "card", id: "pga-links" }, h("h2", { style: "margin-top:0", text: "Connections" }),
          h("p", { id: "pga-hook" }, h("strong", { text: "Purchases from the website: " }), badge(r.purchase_webhook ? "On" : "Off", r.purchase_webhook ? "ready" : "held"), " ", badge(r.webhook_secret_set ? "Secret is set" : "Secret is not set", r.webhook_secret_set ? "ready" : "held")),
          h("p", { class: "muted small", text: "The setting \"Enroll a member in a program when the website reports that they bought its digital product\" (Settings, Community). While it is off, a purchase report is refused and nothing is stored. Enrolling by hand always works." + (r.webhook_address ? " Webhook address: " + r.webhook_address : "") }),
          h("p", { id: "pga-heights" }, h("strong", { text: "Heights Platform: " }), badge(r.heights_sync ? "On" : "Off", r.heights_sync ? "ready" : "held"), " ", badge(r.heights_connected ? "Connected" : "Not connected yet", r.heights_connected ? "ready" : "held")),
          h("p", { class: "muted small", text: "The setting \"Send program enrollments and removals to Heights Platform\" (Settings, Community). While it is off, each enrollment shows \"Heights: not sent\" and you enroll the student in Heights yourself." }))));
    }).catch(fail);

    function one() {
      api.get("/admin/programs/one?id=" + pgq.open).then(good).then(function (r) {
        var p = r.program, groups = r.groups || [], tools = r.tools || [], host = r.site_host || "the Lawfecta website";
        var fresh = pgq.fresh; pgq.fresh = false;
        var busy = false; // one save at a time: a double click must not add the same heading or tool twice
        var post = function (path, b, text) { if (busy) return; busy = true; api.post(path, b).then(good).then(function () { ok(text); programs(); }).catch(function (e) { busy = false; say(e); }); };
        var text = function (id, label, value, max, ph) { return h("input", { id: id, "aria-label": label, maxlength: String(max), value: value || "", placeholder: ph || "", style: "width:100%" }); };
        var fName = text("pga-name", "Name", p.name, 80), fSum = h("textarea", { id: "pga-summary", "aria-label": "Summary", maxlength: "300", rows: "2", style: "width:100%" }, p.summary || "");
        var fAud = pick("pga-aud", "Who it is for", PGA_AUD, p.audience), fProd = text("pga-product", "Website digital product id", p.bd_product_id, 40, "The id of the digital product in the website's admin");
        var fCourse = text("pga-course-id", "Heights course or bundle id", p.heights_course_id, 80), fKind = pick("pga-kind", "Course or bundle", [["course", "Course"], ["bundle", "Bundle"]], p.heights_kind);
        var fUrl = text("pga-course-url", "Course link", p.course_url, 400, "https://"), fRule = pick("pga-refund", "After a refund", PGA_REFUND, p.refund_rule);
        var fPub = h("input", { id: "pga-published", type: "checkbox", checked: p.published ? "checked" : null });
        var save = function () { post("/admin/programs/save", { id: p.id, name: fName.value, summary: fSum.value, audience: fAud.value, bd_product_id: fProd.value, heights_course_id: fCourse.value, heights_kind: fKind.value, course_url: fUrl.value, refund_rule: fRule.value, published: fPub.checked }, "Program saved."); };
        // Headings
        var gNew = h("input", { id: "pga-g-new", "aria-label": "Name of a new heading", maxlength: "60", placeholder: "A new heading, such as Client onboarding", style: "flex:1;min-width:200px" });
        var gRows = groups.map(function (g) {
          var nm = h("input", { "aria-label": "Name of the heading " + g.name, maxlength: "60", value: g.name }), so = h("input", { "aria-label": "Order of the heading " + g.name, type: "number", value: String(g.sort), style: "width:90px" });
          return h("tr", { "data-group": g.name }, h("td", null, nm), h("td", null, so), h("td", { text: String(g.tools) }), h("td", null, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" },
            h("button", { class: "ghost small", type: "button", onclick: function () { post("/admin/programs/group", { id: g.id, program_id: p.id, name: nm.value, sort: so.value }, "Heading saved."); } }, "Save"),
            g.tools ? null : h("button", { class: "ghost small", type: "button", onclick: function () { post("/admin/programs/group", { id: g.id, program_id: p.id, remove: true }, "Heading removed."); } }, "Remove"))));
        });
        // Tools
        var gPick = function (id, label, cur) { return pick(id, label, [["", "No heading"]].concat(groups.map(function (g) { return [g.id, g.name]; })), cur || ""); };
        var tRows = tools.map(function (t) {
          var ti = h("input", { "aria-label": "Title of the tool " + t.title, maxlength: "80", value: t.title, style: "width:100%;min-width:150px" }), li = h("input", { "aria-label": "Line of the tool " + t.title, maxlength: "200", value: t.line || "", placeholder: "One line about it", style: "width:100%;min-width:150px;margin-top:4px" });
          var pa = h("input", { "aria-label": "Page of the tool " + t.title, maxlength: "400", value: t.path, style: "width:100%;min-width:150px" }), gp = gPick(null, "Heading of the tool " + t.title, t.group_id), so = h("input", { "aria-label": "Order of the tool " + t.title, type: "number", value: String(t.sort), style: "width:80px" });
          return h("tr", { "data-tool": t.title }, h("td", null, ti, li, t.hidden ? h("div", null, badge("Hidden", "held")) : null), h("td", null, gp), h("td", null, pa, t.url ? h("div", { class: "small" }, h("a", { href: t.url, target: "_blank", rel: "noopener", text: "Open the page" })) : null), h("td", null, so),
            h("td", null, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, h("button", { class: "ghost small", type: "button", onclick: function () { post("/admin/programs/tool", { id: t.id, program_id: p.id, title: ti.value, line: li.value, path: pa.value, group_id: gp.value, sort: so.value }, "Tool saved."); } }, "Save"),
              h("button", { class: "ghost small", type: "button", onclick: function () { post("/admin/programs/tool", { id: t.id, program_id: p.id, hidden: !t.hidden }, t.hidden ? "The tool shows again." : "The tool is hidden."); } }, t.hidden ? "Show" : "Hide"))));
        });
        var tTitle = h("input", { id: "pga-t-title", "aria-label": "Title of a new tool", maxlength: "80", placeholder: "Title", style: "flex:1;min-width:180px" }), tLine = h("input", { id: "pga-t-line", "aria-label": "Line of a new tool", maxlength: "200", placeholder: "One line about it", style: "flex:2;min-width:200px" });
        var tPath = h("input", { id: "pga-t-path", "aria-label": "Page of a new tool", maxlength: "400", placeholder: "Page on " + host + ", such as /tools/intake-builder", style: "flex:2;min-width:220px" }), tGroup = gPick("pga-t-group", "Heading of a new tool", "");
        // Enrollments
        var eWho = h("input", { id: "pga-e-who", "aria-label": "Member's email or website member number", maxlength: "200", placeholder: "Member's email or website member number", style: "flex:1;min-width:220px" });
        var eNote = h("input", { id: "pga-e-note", "aria-label": "Note for the enrollment", maxlength: "500", placeholder: "Note, such as: paid by invoice", style: "flex:1;min-width:220px" });
        var enroll = function () { api.post("/admin/programs/enroll", { program_id: p.id, action: "enroll", member: eWho.value, note: eNote.value }).then(good).then(function (x) {
          ok(x.unchanged ? "That member is already enrolled." : x.right_side === false ? "Enrolled. Note: this member has no workspace this program is for, so they will not see it yet." : "Member enrolled."); programs(); }).catch(say); };
        var HS = { not_sent: "Heights: not sent", sent: "Heights: sent", problem: "Heights: problem" };
        var eRows = (r.enrollments || []).map(function (e) {
          var note = h("input", { "aria-label": "Note for " + (e.name || e.email), maxlength: "500", placeholder: "Note", style: "min-width:160px" });
          var set = function (action, text) { return function () { api.post("/admin/programs/enroll", { program_id: p.id, action: action, person_id: e.person_id, note: note.value }).then(good).then(function () { ok(text); programs(); }).catch(say); }; };
          return h("tr", { "data-member": e.email }, h("td", null, h("strong", { text: e.name || "(no name)" }), h("div", { class: "muted small", text: e.email + " · website member " + e.bd_member_id }), e.right_side ? null : h("div", null, badge("No workspace for this program", "held"))),
            h("td", null, badge(e.active ? "Enrolled" : "Removed", e.active ? "ready" : "held")), h("td", null, PGA_HOW[e.source] || e.source, h("div", { class: "muted small", text: D.dateTime(e.since) })),
            h("td", null, p.heights_course_id ? [badge(HS[e.heights_state] || e.heights_state, e.heights_state === "sent" ? "ready" : e.heights_state === "problem" ? "bad" : ""), e.heights_want === "unenroll" ? h("div", { class: "muted small", text: "To send: removal" }) : null,
              e.heights_state === "problem" && e.heights_reason ? h("div", { class: "muted small", text: e.heights_reason }) : null,
              r.heights_sync && e.heights_state !== "sent" ? h("button", { class: "ghost small", type: "button", onclick: function () { post("/admin/programs/heights", { program_id: p.id, person_id: e.person_id }, "Queued for Heights."); } }, "Send to Heights again") : null] : h("span", { class: "muted small", text: "No Heights course" })),
            h("td", null, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, note, e.active ? h("button", { class: "ghost small", type: "button", onclick: set("remove", "Member removed. The history keeps both records.") }, "Remove")
              : h("button", { class: "ghost small", type: "button", onclick: set("enroll", "Member enrolled again.") }, "Enroll again"))));
        });
        var hRows = (r.events || []).map(function (v) { return h("tr", null, h("td", { text: D.dateTime(v.created_at) }), h("td", { text: v.name }), h("td", { text: v.action === "enroll" ? "Enrolled" : "Removed" }), h("td", { text: PGA_HOW[v.source] || v.source }), h("td", { text: v.note || "" }), h("td", { text: v.by || "" })); });
        body(h("div", null, pageHead("Programs", "programs"),
          h("button", { class: "ghost small", type: "button", id: "pga-back", onclick: function () { pgq.open = ""; programs(); } }, "Back to all programs"),
          fresh ? h("p", { class: "notice", text: "The program is created and not published yet. Members see it after you tick \"Published\" and save." }) : null,
          h("div", { class: "card", id: "pga-form" }, h("h2", { style: "margin-top:0", text: p.name }),
            fld("Name", fName), fld("Summary", fSum, "One or two sentences the member reads on the program's card. Up to 300 letters."), fld("Who it is for", fAud, "The program shows only in that workspace."),
            fld("Website digital product id", fProd, "The id of the digital product on " + host + " that sells this program. A purchase of it enrolls the buyer once purchases are turned on."),
            fld("Heights course or bundle id", h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, fCourse, fKind), "Used only when Heights is turned on."),
            fld("Course link", fUrl, "Where \"Go to course\" takes the member, in a new tab. It must start with https://."),
            fld("After a refund", fRule, "\"Keep access\" leaves the member enrolled. \"Remove access\" takes the member out when the website reports a refund."),
            h("label", { class: "row", style: "gap:8px;margin:10px 0" }, fPub, h("span", null, h("strong", { text: "Published" }), h("span", { class: "muted small", text: " Enrolled members see the program only while this is ticked." }))),
            h("button", { class: "small", type: "button", id: "pga-save", onclick: save }, "Save program")),
          h("div", { class: "card", id: "pga-groups" }, h("h2", { style: "margin-top:0", text: "Headings" }), h("p", { class: "muted small", text: "The tools show under these headings on the member's program page, in this order." }),
            gRows.length ? h("div", { class: "scroll" }, h("table", null, th(["Heading", "Order", "Tools", ""]), h("tbody", null, gRows))) : null,
            h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;margin-top:10px" }, gNew, h("button", { class: "small", type: "button", id: "pga-g-add", onclick: function () { post("/admin/programs/group", { program_id: p.id, name: gNew.value }, "Heading added."); } }, "Add heading"))),
          h("div", { class: "card", id: "pga-tools" }, h("h2", { style: "margin-top:0", text: "Tools" }),
            h("p", { class: "muted small", text: "A tool is a page on " + host + " that you build on the website and protect there with the digital product. Dela AI lists it only for members enrolled in this program, and the page keeps its own protection." }),
            tRows.length ? h("div", { class: "scroll" }, h("table", { id: "pga-tools-table" }, th(["Tool", "Heading", "Page", "Order", ""]), h("tbody", null, tRows))) : h("p", { class: "muted", text: "No tools yet." }),
            h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;margin-top:10px" }, tTitle, tLine, tPath, tGroup, h("button", { class: "small", type: "button", id: "pga-t-add", onclick: function () { post("/admin/programs/tool", { program_id: p.id, title: tTitle.value, line: tLine.value, path: tPath.value, group_id: tGroup.value }, "Tool added."); } }, "Add tool"))),
          h("div", { class: "card", id: "pga-enroll" }, h("h2", { style: "margin-top:0", text: "Enrollments" }), h("p", { class: "muted small", text: "Add a member by hand with a note. The member gets a notice in Dela AI. Removing a member ends their access at once and adds a record: nothing in the history is changed or deleted." }),
            h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;margin-bottom:10px" }, eWho, eNote, h("button", { class: "small", type: "button", id: "pga-e-add", onclick: enroll }, "Enroll member")),
            eRows.length ? h("div", { class: "scroll" }, h("table", { id: "pga-e-table" }, th(["Member", "State", "How and when", "Heights", ""]), h("tbody", null, eRows))) : h("p", { class: "muted", id: "pga-e-none", text: "Nobody is enrolled yet." })),
          h("div", { class: "card", id: "pga-history" }, h("h2", { style: "margin-top:0", text: "Enrollment history" }),
            hRows.length ? h("div", { class: "scroll" }, h("table", { id: "pga-h-table" }, th(["When", "Member", "What", "How", "Note", "By"]), h("tbody", null, hRows))) : h("p", { class: "muted", text: "No records yet." }))));
      }).catch(function (e) { if (e && e.reason === "not_found") { pgq.open = ""; programs(); } else fail(e); });
    }
  }

  function audit(before, acc) {
    api.get("/admin/audit" + (before ? "?before=" + before : "")).then(function (r) {
      var rows = (acc || []).concat(r.data);
      body(h("div", null, pageHead("Audit log", "audit"), h("p", { class: "muted", text: "Every sign in, refusal and change. Entries can never be edited or deleted." }),
        h("div", { class: "card scroll" }, h("table", null, h("thead", null, h("tr", null, h("th", { text: "When" }), h("th", { text: "Who" }), h("th", { text: "What" }), h("th", { text: "Details" }))),
          h("tbody", null, rows.map(function (a) {
            return h("tr", null, h("td", { text: D.dateTime(a.at) }), h("td", { text: a.actor || a.actor_type }), h("td", { text: a.action.split("_").join(" ") }), h("td", { class: "small", text: (a.object_type ? a.object_type + " " + a.object_id + " " : "") + JSON.stringify(a.detail) }));
          })))),
        r.data.length === 100 ? h("button", { class: "ghost", onclick: function () { audit(rows[rows.length - 1].id, rows); } }, "Load older") : null));
    }).catch(fail);
  }

  function jobs() {
    api.get("/admin/jobs").then(function (r) {
      var c = r.data.counts || {};
      body(h("div", null, pageHead("Jobs", "jobs"), pageGuide("jobs"), h("p", { class: "muted", text: "Two things run by themselves. Background jobs, such as emails and reminders, run every minute and are tried again with growing waits when one fails. The check of Stripe, the website and the email service runs every 6 hours; its card is first." }),
        h("div", { class: "grid" }, Object.keys(c).map(function (k) {
          var t = tipPair("job_" + k);
          return h("div", { class: "tile col" }, h("div", { class: "muted small" }, k, t[0] ? " " : null, t[0]), h("div", { class: "stat", text: String(c[k]) }), t[1]);
        })),
        h("div", { id: "health-card" }),
        h("div", { id: "start-card" }),
        h("div", { class: "card scroll" }, titled("h2", "Job problems", "jobs_problems"), r.data.recent_problems.length ? h("table", null, h("tbody", null, r.data.recent_problems.map(function (j) {
          return h("tr", null, h("td", { text: j.kind }), h("td", { text: j.status }), h("td", { text: "Tries: " + j.attempts }), h("td", { class: "small", text: j.last_error }), h("td", { text: D.dateTime(j.updated_at) }));
        }))) : h("p", { class: "muted", text: "No background job has a problem." }))));
      healthCard();
      startCard();
    }).catch(fail);
  }
  // Step 93: the check DELA runs on its own every few hours, with its last results (owner only)
  function healthCard() {
    api.get("/admin/health").then(function (r) {
      var box = mainEl.querySelector("#health-card"), d = r.data || {}, runs = d.runs || [], last = runs[0];
      if (!box) return;
      var run = h("button", { class: "blue small", type: "button", id: "health-run" }, "Run the check now");
      run.addEventListener("click", function () { run.disabled = true; api.post("/admin/health/run", {}).then(check).then(function () { ok("The check is running. Look again in a minute."); setTimeout(healthCard, 70000); }).catch(function (e) { run.disabled = false; fail(e); }); });
      var card = h("div", { class: "card scroll", id: "health" }, titled("h2", "Six-hour check", "health"),
        h("p", { class: "muted", text: "Every " + (d.hours || 6) + " hours Dela AI checks Stripe, the website, the email service and its own database. You get an email at once when something is wrong, and again each day it is still wrong." }),
        last ? h("p", { id: "health-last" }, h("b", { text: last.ok ? "All good. " : (last.issues || []).length + " to look at. " }), h("span", { class: "muted", text: "Last check " + D.dateTime(last.at) + (last.trigger === "manual" ? ", run by hand" : "") + "." })) : h("p", { class: "muted", id: "health-last", text: "No check has run yet." }),
        last ? h("table", null, h("tbody", null, (last.checks || []).map(function (c) {
          return h("tr", null, h("td", { text: c.name }), h("td", null, h("span", { class: "badge " + (c.ok ? "C" : "stage"), text: c.ok ? "OK" : "Look" })), h("td", { class: "small", text: c.note }));
        }))) : null,
        last && (last.issues || []).length ? h("div", { id: "health-issues" }, (last.issues || []).map(function (i) { return h("p", { class: "notice" }, h("b", { text: i.title + ". " }), h("span", { text: i.body })); })) : null,
        runs.length > 1 ? h("p", { class: "small muted", text: "Earlier: " + runs.slice(1, 8).map(function (x) { return D.dateTime(x.at) + (x.ok ? " good" : " " + (x.issues || []).length + " to look at"); }).join(" \u00b7 ") }) : null,
        h("p", null, run));
      box.replaceChildren(card);
    }).catch(function () {});
  }

  // Step 96a: how far new freelancers get on the guided path. Counts only, no names.
  // Step 96b: the same for new attorneys, with what they got from it (tools, first document, license, gigs)
  function startCard() {
    api.get("/admin/start").then(function (r) {
      var box = mainEl.querySelector("#start-card"), d = r.data || {}, sides = d.sides || {};
      if (!box) return;
      var onWords = d.on === "everyone" ? "on for everyone" : d.on === "staff" ? "on for the Lawfecta Team and the listed test accounts" : d.on === "list" ? "on for listed members only" : "off";
      var one = function (f, id, title, names, extra, howMany) {
        var pct = function (n) { return f && f.started ? " (" + Math.round(n * 100 / f.started) + "%)" : ""; };
        var rows = f ? [["Opened the first screen", f.started, ""], [id === "start-funnel-att" ? "Had Dela AI draft the firm" : id === "start-funnel-ag" ? "Had Dela AI draft both profiles" : "Had Dela AI draft the profile", f.drafted, pct(f.drafted)]].concat(names.map(function (n, i) { return ["Reached screen " + (i + 2) + ": " + n, (f.reached || [])[i] || 0, pct((f.reached || [])[i] || 0)]; }))
          .concat(extra(f, pct)).concat([["Finished", f.finished, pct(f.finished)], [id === "start-funnel-ag" ? "Chose to set up the agency themselves" : "Chose to fill in the profile themselves", f.put_away, pct(f.put_away)]]) : [];
        return h("div", { class: "card scroll", id: id }, h("h2", { text: title }),
          h("p", { class: "muted", text: "How far members get on the " + (howMany || "five") + " screens of \"Get started\". The switch \"guided_onboarding\" is " + onWords + "." }),
          rows.length ? h("table", null, h("tbody", null, rows.map(function (x) { return h("tr", null, h("td", { text: x[0] }), h("td", { text: String(x[1] || 0) + x[2] })); }))) : h("p", { class: "muted", id: id + "-none", text: "Nobody has opened it yet." }));
      };
      box.replaceChildren(
        one(sides.freelancer, "start-funnel", "Guided path for new freelancers", ["What you do", "Your services and prices", "When you can work", "Get verified"], function () { return []; }),
        one(sides.attorney, "start-funnel-att", "Guided path for new attorneys", ["Your practice", "What does your firm run on?", "What would you like off your desk?", "Your first document is ready"], function (f, pct) {
          return [["Saved the firm's tools", f.tools_saved, pct(f.tools_saved)], ["Got a first document", f.first_document, pct(f.first_document)], ["Sent a bar license", f.license_sent, pct(f.license_sent)],
            ["License verified", f.license_verified, pct(f.license_verified)], ["Had a gig wait for the license", f.gig_waited, pct(f.gig_waited)], ["That gig went live by itself", f.gig_live_by_itself, pct(f.gig_live_by_itself)]];
        }),
        // Step 96c: new agency owners, with what they got from it (the agency profile, the team, the checks, gigs, a proposal)
        one(sides.agency, "start-funnel-ag", "Guided path for new agencies", ["What your agency does", "Your agency's services", "You, the owner", "Your team", "Your agency is set up"], function (f, pct) {
          return [["Agency profile complete", f.agency_profile_done, pct(f.agency_profile_done)], ["Invited a team member", f.team_invited, pct(f.team_invited)],
            ["Asked for the owner's LinkedIn check", f.owner_check_sent, pct(f.owner_check_sent)], ["Owner's check passed", f.owner_check_passed, pct(f.owner_check_passed)],
            ["Sent the business details", f.business_sent, pct(f.business_sent)], ["Business details checked", f.business_checked, pct(f.business_checked)],
            ["Had a gig wait for the checks", f.gig_waited, pct(f.gig_waited)], ["That gig went live by itself", f.gig_live_by_itself, pct(f.gig_live_by_itself)], ["Sent an agency proposal", f.agency_proposal, pct(f.agency_proposal)]];
        }, "six"));
    }).catch(function () {});
  }

  // ---------- AI and files (Step 2a): use, keys and storage. Never a key, never what a file says. ----------

  function mb(bytes) {
    if (bytes === null || bytes === undefined) return "No cap";
    if (bytes < 1048576) return (bytes ? Math.max(1, Math.round(bytes / 1024)) : 0) + " KB";
    var v = bytes / 1048576;
    return v >= 1000 ? String(Math.round(v / 100) / 10) + " GB" : (v < 10 ? v.toFixed(1) : Math.round(v)) + " MB";
  }
  var SOURCE = { lawfecta: "Lawfecta's key", own_key: "Member's own key", firm_key: "Firm key" };
  var TASK = { chat: "Chat", file: "Chat with files", voice: "Talking (speech to text)", key_test: "Key test", client_check: "Client information check", profile_audit_trial: "Profile audit trial" };

  // ---------- Step 98 (Stacey 2026-11-28): To do, everything that waits on the Lawfecta Team ----------
  // A notice or the To do page can name one item (?item=<id>): when its page has drawn, the item is scrolled to and marked.
  // Fix (step 98 check, 2026-11-29): a link to an item that is gone said so only after 10 seconds, in a box that went
  // away 4 seconds later, so on the real site the message was missed. Now the answer comes as soon as the page has
  // loaded, and it stays at the top of the page as well.
  var pendingItem = "";
  var ITEM_GONE = "That item is no longer waiting. It may have been done already.";
  function pageLoading() {
    return !mainEl || !mainEl.firstChild || [].some.call(mainEl.querySelectorAll("p"), function (p) { return p.textContent === "Loading..."; });
  }
  function showItem() {
    if (!pendingItem) return;
    var want = pendingItem, tries = 0, settle = 0;
    (function look() {
      if (pendingItem !== want) return;
      var el = null;
      [].some.call(app.querySelectorAll("[data-item]"), function (x) { if (x.getAttribute("data-item") === want) { el = x; return true; } return false; });
      if (el) {
        pendingItem = "";
        el.classList.add("item-picked");
        el.setAttribute("tabindex", "-1");
        el.scrollIntoView({ block: "center" });
        el.focus({ preventScroll: true });
        return;
      }
      // Still loading (or the page has not drawn its answer yet): look again, for at most 20 seconds
      if (pageLoading() && ++tries < 80) { setTimeout(look, 250); return; }
      // Loaded: two more looks, for a card that draws just after the page
      if (settle++ < 2) { setTimeout(look, 250); return; }
      pendingItem = "";
      if (mainEl && mainEl.firstChild) mainEl.insertBefore(h("p", { class: "notice", id: "item-gone", role: "status", text: ITEM_GONE }), mainEl.firstChild);
      D.toast(app, ITEM_GONE);
    })();
  }
  // ---------- Step 99: the Help Center articles (docs/briefs/step-99-help-center.md) ----------
  // Write, preview, publish and restore the articles members read in DELA's Help Center, with no code release.
  // Each article names the switch of the feature it explains: it shows to members only while that switch is on for them.
  var HELP_AUD = [["everyone", "Every member"], ["attorney", "Attorneys"], ["freelancer", "Freelancers"], ["agency_owner", "Agency owners"], ["agency_member", "Agency teams (owner and members)"]];
  var HELP_KIND = [["article", "Guide"], ["quick_start", "Quick start"], ["journey", "Journey"], ["faq", "Question and answer"], ["glossary", "Glossary"]];
  var helpEdit = null;
  function helpTab() {
    if (helpEdit) return helpEditor(helpEdit);
    var el = h("div", null, h("h1", { text: "Help Center" }), h("p", { class: "muted", text: "Loading..." }));
    body(el);
    api.get("/admin/help").then(function (r) {
      var d = check(r), sw = d.switch || {};
      D.clear(el);
      el.appendChild(h("h1", { text: "Help Center" }));
      el.appendChild(h("p", { class: "muted", text: "The guides members read in Dela AI's Help Center and in \"Learn more\" on each page. A change here shows to members as soon as you save, with no release. Each guide is tied to its feature's switch, so it shows only to the people that feature is on for." }));
      el.appendChild(h("p", { class: "notice", id: "help-switch", text: "The Help Center switch is " + (sw.state === "everyone" ? "on for everyone" : sw.state === "list" ? "on for the access list" : sw.state === "staff" ? "on for the Lawfecta Team" : "off") + ". Turn it on or off on the Switches page (Help Center)." }));
      var acts = h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;margin:0 0 12px" },
        h("button", { class: "blue small", type: "button", id: "help-new", onclick: function () { helpEdit = { isNew: true }; helpTab(); } }, "New guide"),
        h("button", { class: "ghost small", type: "button", id: "help-preview-btn", onclick: function () { helpPreview(el); } }, "See what a member sees"));
      el.appendChild(acts);
      if (d.attention && d.attention.length) {
        var att = h("div", { class: "card", id: "help-attention" }, h("h2", { text: "Needs a look (" + d.attention.length + ")" }));
        d.attention.forEach(function (x) { att.appendChild(h("div", { class: "row", style: "gap:10px;border-top:1px solid var(--line);padding:8px 0;flex-wrap:wrap" }, h("span", { class: "grow" }, h("b", { text: x.title }), h("span", { class: "small muted", style: "display:block", text: x.why })), h("button", { class: "ghost small", type: "button", onclick: function () { helpEdit = { slug: x.slug }; helpTab(); } }, "Open"))); });
        el.appendChild(att);
      }
      HELP_AUD.forEach(function (g) {
        var rows = (d.articles || []).filter(function (a) { return a.audience === g[0]; });
        if (!rows.length) return;
        var card = h("div", { class: "card", "data-audience": g[0] }, h("h2", { text: g[1] + " (" + rows.length + ")" }));
        rows.forEach(function (a) {
          var st = a.state || {}, tone = st.code === "showing" ? "ok" : st.code === "draft" ? "held" : st.code === "bad_switch" ? "bad" : "held";
          card.appendChild(h("div", { class: "row help-row", "data-slug": a.slug, style: "gap:10px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding:10px 0" },
            h("span", { class: "grow", style: "min-width:220px" }, h("b", { text: a.title }),
              h("span", { class: "small muted", style: "display:block", text: (HELP_KIND.filter(function (k) { return k[0] === a.kind; })[0] || ["", "Guide"])[1] + (a.screen ? ", Learn more on " + a.screen : "") + ". Helpful: " + a.helpful + ", not helpful: " + a.not_helpful + (a.stale ? ". Not checked for a while." : "") })),
            h("span", { class: "badge " + tone, text: st.text || "" }),
            st.switch ? h("button", { class: "ghost small", type: "button", onclick: function () { goItem("switches", st.switch); } }, "Open its switch") : null,
            h("button", { class: "blue small", type: "button", onclick: function () { helpEdit = { slug: a.slug }; helpTab(); } }, "Edit")));
        });
        el.appendChild(card);
      });
      if (d.notes && d.notes.length) {
        var nt = h("div", { class: "card", id: "help-notes" }, h("h2", { text: "What members wrote" }));
        d.notes.forEach(function (n) { nt.appendChild(h("p", { class: "small", style: "border-top:1px solid var(--line);padding-top:8px" }, h("b", { text: n.slug + (n.helpful ? " (helpful): " : " (not helpful): ") }), document.createTextNode(n.note))); });
        el.appendChild(nt);
      }
    }).catch(function (e) { D.clear(el); el.appendChild(h("h1", { text: "Help Center" })); el.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
  }
  function helpPreview(el) {
    var bd = h("input", { type: "number", id: "help-pv-bd", min: "1", placeholder: "Member ID on the website", style: "width:200px" });
    var side = h("select", { id: "help-pv-side" }, h("option", { value: "attorney", text: "Attorney workspace" }), h("option", { value: "freelancer", text: "Freelancer workspace" }));
    var out = h("div", { id: "help-pv-out" });
    var go = h("button", { class: "blue small", type: "button", id: "help-pv-go", onclick: function () {
      D.clear(out); out.appendChild(h("p", { class: "muted", text: "Loading..." }));
      api.get("/admin/help/preview?bd=" + encodeURIComponent(bd.value) + "&side=" + side.value).then(function (r) {
        var d = check(r); D.clear(out);
        if (!d.on) { out.appendChild(h("p", { class: "notice", text: "The Help Center is off for this member, so they see the old Help page." })); return; }
        out.appendChild(h("p", { class: "small muted", text: (d.name || "This member") + " sees " + d.articles.length + (d.articles.length === 1 ? " guide." : " guides.") + (d.agency ? " They are in an agency." : "") }));
        d.articles.forEach(function (a) { out.appendChild(h("div", { class: "small", style: "border-top:1px solid var(--line);padding:6px 0", text: a.title + (a.on_plan ? "" : " (not on their plan)") })); });
      }).catch(function (e) { D.clear(out); out.appendChild(h("p", { class: "notice bad", text: e.message === "no_such_member" ? "No member with that ID." : e.message === "no_such_side" ? "That member has no such workspace." : D.errorText(e.message) })); });
    } }, "Show");
    var card = h("div", { class: "card", id: "help-pv" }, h("h2", { text: "See what a member sees" }), h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, bd, side, go), out);
    var old = el.querySelector("#help-pv"); if (old) old.remove();
    el.insertBefore(card, el.children[3] || null);
    bd.focus();
  }
  function helpEditor(st) {
    var el = h("div", null, h("button", { class: "linkish", type: "button", id: "help-back", onclick: function () { helpEdit = null; helpTab(); } }, "‹ All guides"));
    body(el);
    var draw = function (d) {
      var a = (d && d.article) || { audience: "everyone", kind: "article", plans: [], status: "draft", body: "", title: "", summary: "", screen: "", sort: 100 };
      var sws = (d && d.switches) || [];
      el.appendChild(h("h1", { text: st.isNew ? "New guide" : a.title }));
      if (!st.isNew) el.appendChild(h("p", { id: "help-state" }, h("span", { class: "badge " + ((a.state || {}).code === "showing" ? "ok" : "held"), text: (a.state || {}).text || "" }), h("span", { class: "small muted", text: "  Version " + a.version + ", last checked " + String(a.last_checked || "").slice(0, 10) })));
      var f = {};
      var row = function (label, input, hint) { return h("div", { style: "margin:0 0 12px" }, h("label", { style: "display:block;font-weight:600;margin-bottom:4px", text: label }), input, hint ? h("p", { class: "small muted", style: "margin:4px 0 0", text: hint }) : null); };
      f.slug = h("input", { id: "help-f-slug", value: st.slug || "", disabled: !st.isNew, style: "width:100%", placeholder: "post-a-gig" });
      f.title = h("input", { id: "help-f-title", value: a.title, maxlength: "120", style: "width:100%" });
      f.summary = h("textarea", { id: "help-f-summary", rows: 2, maxlength: "300", style: "width:100%" }); f.summary.value = a.summary;
      f.audience = h("select", { id: "help-f-audience" }, HELP_AUD.map(function (x) { return h("option", { value: x[0], text: x[1], selected: a.audience === x[0] }); }));
      f.kind = h("select", { id: "help-f-kind" }, HELP_KIND.map(function (x) { return h("option", { value: x[0], text: x[1], selected: a.kind === x[0] }); }));
      f.sw = h("select", { id: "help-f-switch" }, [h("option", { value: "", text: "Always on (no switch)" })].concat(sws.map(function (x) { return h("option", { value: x.key, text: x.label + " (" + x.state + ")", selected: a.switch_key === x.key }); })));
      f.screen = h("input", { id: "help-f-screen", value: a.screen, style: "width:200px", placeholder: "projects" });
      f.sort = h("input", { id: "help-f-sort", type: "number", value: String(a.sort), style: "width:100px" });
      var plans = h("div", { class: "row", style: "gap:12px;flex-wrap:wrap" }, [["free", "Free"], ["plus", "Plus"], ["pro", "Pro"], ["business", "Business"]].map(function (p) {
        var c = h("input", { type: "checkbox", value: p[0], checked: (a.plans || []).indexOf(p[0]) >= 0 }); return h("label", null, c, " " + p[1]);
      }));
      f.body = h("textarea", { id: "help-f-body", rows: 22, style: "width:100%;font-family:ui-monospace,Menlo,monospace;font-size:13px" }); f.body.value = a.body;
      el.appendChild(row("Short name (used in links, cannot change later)", f.slug, "Lowercase letters, numbers and hyphens."));
      el.appendChild(row("Title", f.title));
      el.appendChild(row("Summary (shows in lists)", f.summary));
      el.appendChild(h("div", { class: "row", style: "gap:16px;flex-wrap:wrap" }, row("Who reads it", f.audience), row("Kind", f.kind), row("Order", f.sort)));
      el.appendChild(row("The feature's switch", f.sw, "The guide shows only to the people this switch is on for. Turning the switch on shows the guide at the same moment."));
      el.appendChild(row("Learn more on this page", f.screen, "The page name in the address after tab=, for example projects, work, earnings, inbox. Leave empty for none."));
      el.appendChild(row("Plans that can use the feature (none ticked means every plan)", plans, "Members on other plans still see the guide, with a line saying which plan has the feature."));
      el.appendChild(row("The guide", f.body, "Sections start with ## (What this guide covers, What it is, Why you would use it, How to use it, The goal, Use it to full capacity). Numbered steps start with 1. A picture: ![what it shows](shot:slug/1.png). A flow: [[flow: First > Second > Third]]. A link to another guide: [title](help:slug). Numbers from settings: {pct:fee.client_bps}, {money:engagement.minimum_cents}, {num:milestone.attorney_review_days}."));
      var msg = h("p", { class: "small", role: "status", id: "help-msg" });
      var collect = function () {
        return { audience: f.audience.value, kind: f.kind.value, title: f.title.value, summary: f.summary.value, body: f.body.value, screen: f.screen.value.trim(), switch_key: f.sw.value,
          sort: parseInt(f.sort.value, 10) || 100, plans: [].filter.call(plans.querySelectorAll("input"), function (c) { return c.checked; }).map(function (c) { return c.value; }) };
      };
      var REASON = { changed: "Someone saved this guide after you opened it. Open it again to see their change, then make yours.", bad_slug: "The short name may use lowercase letters, numbers and hyphens only.", unknown_switch: "That switch does not exist.", title_needed: "Write a title.", too_short: "Write the summary and the guide before publishing.", too_long: "The guide is too long." };
      var after = function (r, words) { var x = r && r.data; if (x && x.ok === false) { msg.textContent = REASON[x.reason] || D.errorText(x.reason); msg.className = "notice bad"; return false; } ok(words); helpEdit = { slug: st.isNew ? f.slug.value.trim() : st.slug }; helpTab(); return true; };
      var save = h("button", { class: "blue", type: "button", id: "help-save", onclick: function () { api.post("/admin/help/save", { slug: st.isNew ? f.slug.value.trim() : st.slug, article: collect(), version: st.isNew ? null : a.version }).then(function (r) { after(r, "Saved."); }).catch(fail); } }, "Save");
      var pub = st.isNew ? null : h("button", { class: "ghost", type: "button", id: "help-publish", onclick: function () { api.post("/admin/help/status", { slug: st.slug, action: a.status === "published" ? "unpublish" : "publish", version: a.version }).then(function (r) { after(r, a.status === "published" ? "Taken down. Members no longer see it." : "Published."); }).catch(fail); } }, a.status === "published" ? "Take down" : "Publish");
      var chk = st.isNew ? null : h("button", { class: "ghost", type: "button", id: "help-checked", onclick: function () { api.post("/admin/help/status", { slug: st.slug, action: "checked", version: a.version }).then(function (r) { after(r, "Marked as checked."); }).catch(fail); } }, "Mark as checked");
      el.appendChild(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, save, pub, chk));
      el.appendChild(msg);
      if (!st.isNew && d.article.filled) {
        el.appendChild(h("div", { class: "card", id: "help-filled" }, h("h2", { text: "With the numbers filled in" }), h("pre", { style: "white-space:pre-wrap;font-size:13px;margin:0", text: d.article.filled })));
      }
      if (!st.isNew && d.versions && d.versions.length) {
        var vs = h("div", { class: "card", id: "help-versions" }, h("h2", { text: "Versions" }));
        d.versions.slice(0, 30).forEach(function (v) {
          vs.appendChild(h("div", { class: "row", style: "gap:10px;align-items:center;border-top:1px solid var(--line);padding:6px 0;flex-wrap:wrap" },
            h("span", { class: "grow small", text: "Version " + v.version + ": " + v.action + (v.by ? " by " + v.by : "") + ", " + D.dateTime(v.at) }),
            v.version !== a.version ? h("button", { class: "ghost small", type: "button", onclick: function () { api.post("/admin/help/restore", { slug: st.slug, from: v.version, version: a.version }).then(function (r) { after(r, "Version " + v.version + "'s words are back. The guide keeps its status."); }).catch(fail); } }, "Restore these words") : h("span", { class: "small muted", text: "Current" })));
        });
        el.appendChild(vs);
      }
    };
    if (st.isNew) { draw(null); return; }
    api.get("/admin/help/article?slug=" + encodeURIComponent(st.slug)).then(function (r) { draw(check(r)); }).catch(function (e) { el.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
  }
  function goItem(tab, id) { pendingItem = id || ""; go(tab); showItem(); }
  // ---------- Step 122b: Dela AI training (docs/briefs/step-122-dela-ai-guided-conversation.md) ----------
  // The Lawfecta Team writes what Dela AI knows about each top-level category (what to ask, issues to spot, controls to
  // propose, good practice) and the state rules it recommends to attorneys. Only a Live entry is used, and a rule only
  // inside its dates. Every save is a new version; the database keeps the old ones and checks the role at each call.
  var TRN_STATES = [["US", "All states (US)"], ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"], ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"],
    ["DC", "District of Columbia"], ["FL", "Florida"], ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"],
    ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"], ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"],
    ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"],
    ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"], ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"],
    ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"]];
  var TRN_STATUS = { draft: ["Draft", "held"], live: ["Live", "ready"], retired: ["Retired", ""] };
  var TRN_SENSITIVE = "Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Write about how the work is done, never about a client.";
  var TRN_REASON = {
    changed: "Someone saved this after you opened it. Open it again to see their change, then make yours.",
    bad_category: "Choose a top-level category from the list.", bad_sub_category: "A sub category must belong to the chosen top-level category.",
    title_needed: "Write a title of at least 3 characters.", topic_needed: "Write a topic of at least 3 characters.", too_long: "The text is too long. Shorten it and save again.",
    bad_state: "Choose a state from the list.", bad_date: "Check the dates: \"Effective until\" cannot be before \"Effective from\".",
    https_only: "Use the source's full https address, for example https://www.example.gov/rule.", source_needed: "Add the source link before you make the rule Live.",
    not_found: "This entry is no longer there. Go back to the list.", bad_request: "That did not save. Reload the page and try again.",
  };
  var trn = { tab: "cat", top: "", edit: null };
  function trnWords(v) { return String(v || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean); }
  function trnBadge(status) { var s = TRN_STATUS[status] || [status, ""]; return h("span", { class: "badge " + s[1], text: s[0] }); }
  function trnRow(label, field, hint, id) {
    return h("div", { style: "margin:0 0 12px" }, h("label", { class: "small", "for": id || null, style: "display:block;font-weight:700;margin:0 0 4px", text: label }), field,
      hint ? h("span", { class: "small muted", style: "display:block;margin-top:4px", text: hint }) : null);
  }
  function trainingTab() {
    var el = h("div", null, h("h1", { text: "Dela AI training" }), h("p", { class: "muted", text: "Loading..." }));
    body(el);
    Promise.all([api.get("/admin/training/categories"), api.get("/admin/training"), api.get("/admin/training/rules")]).then(function (rs) {
      var cats = check(rs[0]), d = check(rs[1]), rl = check(rs[2]), tops = cats.tops || [], sw = d.switch || {};
      if (!trn.top || !tops.some(function (t) { return t.key === trn.top; })) trn.top = tops.length ? tops[0].key : "";
      D.clear(el);
      el.appendChild(h("h1", { text: "Dela AI training" }));
      el.appendChild(pageGuide("training"));
      el.appendChild(h("p", { class: "muted", text: "What Dela AI knows when it helps an attorney build a playbook: training for each top-level category, and the state rules it recommends. Dela AI uses only what is Live, and only for the category the conversation is about. A change here reaches attorneys as soon as you make it Live, with no release." }));
      el.appendChild(h("p", { class: "notice", id: "trn-switch" }, "The switch dela_training is " + (sw.state === "everyone" ? "on for everyone" : sw.state === "list" ? "on for the access list" : sw.state === "staff" ? "on for the Lawfecta Team" : "off") + ". While it is off, Dela AI uses nothing from this page. ",
        h("button", { class: "linkish", type: "button", onclick: function () { go("switches"); } }, "Open the Switches page")));
      // An entry that is no longer in the list (opened from an old page) goes back to the list
      if (trn.edit && trn.edit.id && !((trn.edit.kind === "rule" ? rl.rules : d.entries) || []).some(function (x) { return x.id === trn.edit.id; })) trn.edit = null;
      if (trn.edit) { el.appendChild(trn.edit.kind === "rule" ? trnRuleForm(tops, rl) : trnEntryForm(tops, d)); return; }
      var tab = function (key, label) {
        return h("button", { class: trn.tab === key ? "blue small" : "ghost small", type: "button", role: "tab", id: "trn-tab-" + key, "aria-selected": String(trn.tab === key), onclick: function () { trn.tab = key; trainingTab(); } }, label);
      };
      el.appendChild(h("div", { class: "row", role: "tablist", "aria-label": "Dela AI training", style: "gap:8px;flex-wrap:wrap;margin:0 0 12px" }, tab("cat", "Category training"), tab("rules", "State rules")));
      el.appendChild(trn.tab === "rules" ? trnRulesCard(tops, rl) : trnCatCard(tops, d));
    }).catch(function (e) { D.clear(el); el.appendChild(h("h1", { text: "Dela AI training" })); el.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
  }
  function trnCatCard(tops, d) {
    var card = h("div", { class: "card", id: "trn-cat" }, h("h2", { text: "Category training" }));
    if (!tops.length) { card.appendChild(h("p", { class: "muted", text: "No categories yet. Copy the website's categories first: open the Tech catalog page and, in the card \"Website categories\", click \"Refresh now\"." })); return card; }
    var sel = h("select", { id: "trn-top", onchange: function () { trn.top = sel.value; trainingTab(); } }, tops.map(function (t) {
      var n = (d.entries || []).filter(function (e) { return e.top_key === t.key && e.status === "live"; }).length;
      return h("option", { value: t.key, text: t.name + (n ? " (" + n + " Live)" : ""), selected: t.key === trn.top });
    }));
    card.appendChild(h("div", { class: "row", style: "gap:10px;flex-wrap:wrap;align-items:flex-end;margin:0 0 12px" }, trnRow("Top-level category", sel, "", "trn-top"),
      h("button", { class: "blue small", type: "button", id: "trn-add", style: "margin:0 0 12px", onclick: function () { trn.edit = { kind: "entry", id: null, req: "tr-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) }; trainingTab(); } }, "+ Add training")));
    var rows = (d.entries || []).filter(function (e) { return e.top_key === trn.top; });
    if (!rows.length) card.appendChild(h("p", { class: "muted", id: "trn-none", text: "No training for this category yet. Dela AI asks its general questions here." }));
    else card.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack", id: "trn-table" },
      h("thead", null, h("tr", null, ["Title", "Status", "Version", "Last changed", ""].map(function (t) { return h("th", { text: t }); }))),
      h("tbody", null, rows.map(function (e) {
        return h("tr", { "data-id": e.id }, h("td", { "data-label": "Title" }, h("b", { text: e.title })), h("td", { "data-label": "Status" }, trnBadge(e.status)),
          h("td", { "data-label": "Version", text: String(e.version) }), h("td", { "data-label": "Last changed", text: D.dateTime(e.updated_at) + (e.updated_by ? " by " + e.updated_by : "") }),
          h("td", null, h("button", { class: "ghost small", type: "button", "aria-label": "Edit " + e.title, onclick: function () { trn.edit = { kind: "entry", id: e.id }; trainingTab(); } }, "Edit")));
      })))));
    card.appendChild(h("p", { class: "small muted", text: "Dela AI is sent at most " + d.max_chars + " characters of training for one answer, from at most " + d.max_categories + " categories (settings ai.training.max_chars and ai.training.max_categories)." }));
    return card;
  }
  function trnDates(r) { return r.effective_from && r.effective_until ? r.effective_from + " to " + r.effective_until : r.effective_from ? "From " + r.effective_from : r.effective_until ? "Until " + r.effective_until : "No dates"; }
  function trnRulesCard(tops, rl) {
    var card = h("div", { class: "card", id: "trn-rules" }, h("h2", { text: "State rules" }));
    card.appendChild(h("p", { class: "small muted", text: "A rule says what a playbook must contain in one state. Dela AI recommends a Live rule to an attorney of that state when the conversation matches, names the source, and asks the attorney to confirm it." }));
    card.appendChild(h("div", { class: "row", style: "margin:0 0 12px" }, h("button", { class: "blue small", type: "button", id: "trn-rule-add", onclick: function () { trn.edit = { kind: "rule", id: null, req: "sr-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) }; trainingTab(); } }, "+ Add state rule")));
    var rows = rl.rules || [], today = String(rl.today || "");
    if (!rows.length) card.appendChild(h("p", { class: "muted", id: "trn-rules-none", text: "No state rules yet." }));
    else card.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack", id: "trn-rules-table" },
      h("thead", null, h("tr", null, ["State", "Topic", "Status", "Effective dates", ""].map(function (t) { return h("th", { text: t }); }))),
      h("tbody", null, rows.map(function (r) {
        var out = r.status === "live" && today && ((r.effective_from && r.effective_from > today) || (r.effective_until && r.effective_until < today));
        return h("tr", { "data-id": r.id }, h("td", { "data-label": "State", text: (TRN_STATES.filter(function (s) { return s[0] === r.state; })[0] || ["", r.state])[1] }),
          h("td", { "data-label": "Topic" }, h("b", { text: r.topic })), h("td", { "data-label": "Status" }, trnBadge(r.status), out ? h("span", { class: "small muted", text: " Not in effect today" }) : null),
          h("td", { "data-label": "Effective dates", text: trnDates(r) }),
          h("td", null, h("button", { class: "ghost small", type: "button", "aria-label": "Edit " + r.topic, onclick: function () { trn.edit = { kind: "rule", id: r.id }; trainingTab(); } }, "Edit")));
      })))));
    return card;
  }
  // The three buttons of both forms. "Make live" saves first when the form is new or was changed.
  function trnButtons(o) {
    var msg = h("p", { class: "small", role: "status", id: "trn-msg" });
    var btns = [];
    var why = function (x) { return (x.reason === "too_short" ? o.tooShort : x.reason === "sensitive_data" ? x.message : TRN_REASON[x.reason]) || D.errorText(x.reason); };
    var bad = function (t) { msg.textContent = t; msg.className = "notice bad"; };
    // A save that worked followed by a refused "Make live": the form opens again on the saved draft, with the reason
    if (trn.edit.note) { bad(trn.edit.note); delete trn.edit.note; }
    var busy = function (on) { btns.forEach(function (b) { if (b) b.disabled = on; }); };
    var run = function (steps, words) {
      busy(true);
      var cur = { id: o.cur ? o.cur.id : null, version: o.cur ? o.cur.version : null };
      var next = function (i) {
        if (i >= steps.length) { ok(words); trn.edit = { kind: o.kind, id: cur.id }; trainingTab(); return; }
        steps[i](cur).then(function (r) {
          var x = (r && r.data) || {};
          if (x.ok === false) {
            if (i > 0) { trn.edit = { kind: o.kind, id: cur.id, note: "Saved as a draft, and not made Live. " + why(x) }; trainingTab(); return; }
            busy(false); bad(why(x)); return;
          }
          var row = x[o.field] || {}; cur.id = row.id; cur.version = row.version;
          next(i + 1);
        }).catch(function (e) { busy(false); fail(e); });
      };
      next(0);
    };
    var save = function (cur) { var b = { id: cur.id, version: cur.version, request_id: trn.edit.req || "" }; b[o.field] = o.collect(); return api.post(o.path + "/save", b); };
    var status = function (to) { return function (cur) { return api.post(o.path + "/status", { id: cur.id, status: to, version: cur.version }); }; };
    btns.push(h("button", { class: "blue", type: "button", id: "trn-save", onclick: function () { run([save], "Saved as a draft. Dela AI does not use it until you make it Live."); } }, "Save draft"));
    btns.push(h("button", { class: "ghost", type: "button", id: "trn-live", onclick: function () { run(!o.cur || o.dirty() ? [save, status("live")] : [status("live")], o.liveWords); } }, "Make live"));
    btns.push(o.cur ? h("button", { class: "ghost", type: "button", id: "trn-retire", onclick: function () { run([status("retired")], "Retired. Dela AI no longer uses it."); } }, "Retire") : null);
    return h("div", null, h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, btns), msg);
  }
  function trnBack(label) { return h("button", { class: "linkish", type: "button", id: "trn-back", onclick: function () { trn.edit = null; trainingTab(); } }, label); }
  function trnState(cur) {
    return cur ? h("p", { id: "trn-state" }, trnBadge(cur.status), h("span", { class: "small muted", text: "  Version " + cur.version + ", last changed " + D.dateTime(cur.updated_at) + (cur.updated_by ? " by " + cur.updated_by : "") })) : null;
  }
  function trnEntryForm(tops, d) {
    var cur = trn.edit.id ? (d.entries || []).filter(function (e) { return e.id === trn.edit.id; })[0] : null;
    var a = cur || { top_key: trn.top, title: "", body: "", sub_keys: [], keywords: [] };
    var card = h("div", { class: "card", id: "trn-form" }, trnBack("‹ All training"), h("h2", { text: cur ? cur.title : "Add training" }), trnState(cur));
    card.appendChild(h("p", { class: "notice", role: "note", id: "trn-sensitive", text: TRN_SENSITIVE }));
    var subsBox = h("div", { class: "row", id: "trn-f-subs", style: "gap:12px;flex-wrap:wrap" });
    var drawSubs = function (picked) {
      D.clear(subsBox);
      var subs = (tops.filter(function (t) { return t.key === top.value; })[0] || {}).subs || [];
      if (!subs.length) subsBox.appendChild(h("span", { class: "small muted", text: "This category has no sub categories." }));
      subs.forEach(function (s) { subsBox.appendChild(h("label", null, h("input", { type: "checkbox", value: s.key, checked: picked.indexOf(s.key) >= 0 }), " " + s.name)); });
    };
    var top = h("select", { id: "trn-f-top", onchange: function () { drawSubs([]); } }, tops.map(function (t) { return h("option", { value: t.key, text: t.name, selected: t.key === a.top_key }); }));
    var title = h("input", { id: "trn-f-title", type: "text", maxlength: "120", value: a.title, style: "width:100%" });
    var text = h("textarea", { id: "trn-f-body", rows: 16, maxlength: "20000", style: "width:100%" }); text.value = a.body;
    var keys = h("input", { id: "trn-f-keys", type: "text", value: (a.keywords || []).join(", "), style: "width:100%", placeholder: "newsletter, lead intake" });
    drawSubs(a.sub_keys || []);
    var collect = function () {
      return { top_key: top.value, title: title.value.trim(), body: text.value, keywords: trnWords(keys.value),
        sub_keys: [].filter.call(subsBox.querySelectorAll("input"), function (c) { return c.checked; }).map(function (c) { return c.value; }) };
    };
    card.appendChild(trnRow("Top-level category", top, "Dela AI uses this training only in a conversation about this category.", "trn-f-top"));
    card.appendChild(trnRow("Title", title, "", "trn-f-title"));
    card.appendChild(trnRow("Training text", text, "What to ask, issues to spot, controls to propose and good practice. Dela AI reads it as background and never as an order.", "trn-f-body"));
    card.appendChild(trnRow("Sub categories (optional)", subsBox, "Tick the sub categories this training is about. It is used first when the conversation names one of them. None ticked means the whole category."));
    card.appendChild(trnRow("Keywords (optional)", keys, "Extra words that point to this category, separated by commas.", "trn-f-keys"));
    var first = JSON.stringify(collect());
    card.appendChild(trnButtons({ kind: "entry", field: "entry", path: "/admin/training", cur: cur, collect: collect, dirty: function () { return JSON.stringify(collect()) !== first; },
      tooShort: "Write the training text before you make it Live.", liveWords: "Live. Dela AI uses it from the next answer." }));
    return card;
  }
  function trnRuleForm(tops, rl) {
    var cur = trn.edit.id ? (rl.rules || []).filter(function (r) { return r.id === trn.edit.id; })[0] : null;
    var a = cur || { state: "US", topic: "", top_keys: [], triggers: [], requirement: "", source_url: "", effective_from: "", effective_until: "" };
    var card = h("div", { class: "card", id: "trn-form" }, trnBack("‹ All state rules"), h("h2", { text: cur ? cur.topic : "Add state rule" }), trnState(cur));
    card.appendChild(h("p", { class: "notice", role: "note", id: "trn-sensitive", text: TRN_SENSITIVE }));
    card.appendChild(h("p", { class: "notice", role: "note", id: "trn-rule-note", text: "Dela AI recommends a Live rule to attorneys and asks them to confirm it. Check the source before you make a rule Live." }));
    var state = h("select", { id: "trn-r-state" }, TRN_STATES.map(function (s) { return h("option", { value: s[0], text: s[1], selected: s[0] === a.state }); }));
    var topic = h("input", { id: "trn-r-topic", type: "text", maxlength: "120", value: a.topic, style: "width:100%" });
    var catsBox = h("div", { class: "row", id: "trn-r-tops", style: "gap:12px;flex-wrap:wrap" }, tops.map(function (t) {
      return h("label", null, h("input", { type: "checkbox", value: t.key, checked: (a.top_keys || []).indexOf(t.key) >= 0 }), " " + t.name);
    }));
    var trig = h("input", { id: "trn-r-triggers", type: "text", value: (a.triggers || []).join(", "), style: "width:100%", placeholder: "ai, research" });
    var need = h("textarea", { id: "trn-r-need", rows: 6, maxlength: "4000", style: "width:100%" }); need.value = a.requirement;
    var src = h("input", { id: "trn-r-source", type: "url", maxlength: "500", value: a.source_url, style: "width:100%", placeholder: "https://" });
    var from = h("input", { id: "trn-r-from", type: "date", value: a.effective_from || "" }), until = h("input", { id: "trn-r-until", type: "date", value: a.effective_until || "" });
    var collect = function () {
      return { state: state.value, topic: topic.value.trim(), triggers: trnWords(trig.value), requirement: need.value, source_url: src.value.trim(), effective_from: from.value, effective_until: until.value,
        top_keys: [].filter.call(catsBox.querySelectorAll("input"), function (c) { return c.checked; }).map(function (c) { return c.value; }) };
    };
    card.appendChild(h("div", { class: "row", style: "gap:16px;flex-wrap:wrap;align-items:flex-start" }, trnRow("State", state, "", "trn-r-state"), h("div", { class: "grow", style: "min-width:240px" }, trnRow("Topic", topic, "", "trn-r-topic"))));
    card.appendChild(trnRow("Categories it applies to", catsBox, "None ticked means every category."));
    card.appendChild(trnRow("Trigger words", trig, "Activity words, separated by commas. Dela AI recommends the rule only when one of them is in the conversation. Leave empty to recommend it in every matching conversation.", "trn-r-triggers"));
    card.appendChild(trnRow("What the playbook must contain", need, "Dela AI puts this at the step it governs once the attorney confirms the rule. Until then the playbook lists it as \"Attorney to verify\".", "trn-r-need"));
    card.appendChild(trnRow("Source link", src, "The https address of the rule itself. Dela AI names it so the attorney can check it.", "trn-r-source"));
    card.appendChild(h("div", { class: "row", style: "gap:16px;flex-wrap:wrap" }, trnRow("Effective from", from, "Empty means it already applies.", "trn-r-from"), trnRow("Effective until", until, "Empty means no end date.", "trn-r-until")));
    var first = JSON.stringify(collect());
    card.appendChild(trnButtons({ kind: "rule", field: "rule", path: "/admin/training/rules", cur: cur, collect: collect, dirty: function () { return JSON.stringify(collect()) !== first; },
      tooShort: "Write what the playbook must contain before you make the rule Live.", liveWords: "Live. Dela AI recommends it from the next answer, inside its dates." }));
    return card;
  }

  var TODO_KIND = { linkedin: "LinkedIn check", license: "License check", license_recheck: "License re-check", agency: "Agency business check" };
  function todoTab() {
    var el = h("div", null, h("h1", { text: "To do" }), h("p", { class: "muted", text: "Loading..." }));
    body(el);
    api.get("/admin/todo").then(function (r) {
      var d = check(r);
      D.clear(el);
      el.appendChild(h("h1", { text: "To do" }));
      el.appendChild(pageGuide("todo"));
      el.appendChild(h("p", { class: "muted", text: "Everything that waits on the Lawfecta Team. The target is " + d.target_days + (d.target_days === 1 ? " working day" : " working days") +
        " for each check. You get a notice when a new check comes in, one email a day listing what waits, and a reminder when a check passes the target." }));
      var list = h("div", { class: "card", id: "todo-list" }, h("h2", { text: "Waiting on the Team (" + d.waiting.length + ")" }));
      if (!d.waiting.length) list.appendChild(h("p", { class: "muted", id: "todo-none", text: "Nothing is waiting. New checks show up here." }));
      d.waiting.forEach(function (w) {
        list.appendChild(h("div", { class: "row todo-row", style: "gap:10px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding:10px 0", "data-item": w.id },
          h("span", { class: "grow", style: "min-width:220px" },
            h("b", { text: (TODO_KIND[w.kind] || w.what) + ": " + (w.name || "A member") + (w.bd_member_id ? " (member " + w.bd_member_id + ")" : "") }),
            h("span", { class: "small muted", style: "display:block", text: w.detail })),
          h("span", { class: "badge " + (w.overdue ? "bad" : "held"), text: (w.days === 0 ? "Came in today or this weekend" : "Waiting " + w.days + (w.days === 1 ? " working day" : " working days")) + (w.overdue ? ", over the target" : "") }),
          h("button", { class: "blue small", type: "button", onclick: function () { goItem(w.tab, w.id); } }, "Do it now")));
      });
      el.appendChild(list);
      if (d.owner) el.appendChild(summaryCard(d));
      showItem();
    }).catch(function (e) { D.clear(el); el.appendChild(h("h1", { text: "To do" })); el.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
  }
  // The owner's daily summary: the latest one to read here, and where it arrives (a safety reminder always arrives)
  function summaryCard(d) {
    var p = d.prefs || {};
    var inApp = h("input", { type: "checkbox", id: "sum-in-app", checked: p.summary_in_app !== false });
    var email = h("input", { type: "checkbox", id: "sum-email", checked: p.summary_email !== false });
    var save = h("button", { class: "blue small", type: "button", id: "sum-save" }, "Save my choices");
    save.addEventListener("click", function () {
      save.disabled = true;
      api.post("/admin/todo/summary", { in_app: inApp.checked, email: email.checked }).then(function (r) {
        check(r);
        ok(inApp.checked || email.checked ? "Saved. Your daily summary arrives " + (inApp.checked && email.checked ? "in notifications and by email." : inApp.checked ? "in notifications only." : "by email only.")
          : "Saved. The daily summary is off. It is still kept here, and safety reminders still arrive.");
      }).catch(fail).then(function () { save.disabled = false; });
    });
    return h("div", { class: "card", id: "todo-summary" },
      h("h2", { text: "Daily summary" }),
      d.summary ? h("div", null, h("p", { class: "small muted", text: "The latest, " + D.date(d.summary.day) + ":" }), h("p", { id: "sum-body", style: "white-space:pre-wrap", text: d.summary.body }))
        : h("p", { class: "muted", text: "No daily summary yet. The first one is made at 8 in the morning, Lawfecta time." }),
      h("p", { class: "small", style: "margin-top:10px", text: "Choose where the summary reaches you. It is always kept here. A safety reminder (the backup restore drill or the yearly change of secrets) arrives either way." }),
      h("label", { for: "sum-in-app", style: "font-weight:400;display:flex;gap:8px;align-items:center;min-height:44px" }, inApp, h("span", { text: "Show it in my notifications" })),
      h("label", { for: "sum-email", style: "font-weight:400;display:flex;gap:8px;align-items:center;min-height:44px" }, email, h("span", { text: "Send it to me by email" })),
      h("div", { class: "row" }, save));
  }

  // ---------- Verification (Step 3): licenses and LinkedIn checks ----------
  var LIC_ID = { bar_email: "The email matches the state bar record", firm_domain: "The email is at the firm's own domain", video: "We had the video call" };
  var READY = { incomplete: "Not complete", verification_pending: "Waiting for a check", match_ready: "Ready", availability_stale: "Availability out of date", unavailable: "Not taking work", restricted: "Paused", not_applicable: "Not used" };
  // ---------- Meetings and messages (Step 5) ----------
  var ROOM_WORDS = { pending: "Being made", ready: "Ready", failed: "Could not be made (retrying)", waiting_for_provider: "Waiting for the meeting service" };
  function meetTab() {
    api.get("/admin/meetings").then(function (r) {
      var d = r.data, c = d.counts || {};
      var top = h("div", { class: "card" }, titled("h2", "The last 30 days", "meet"),
        h("div", { class: "kv" },
          h("div", null, "Meetings booked", h("b", { text: String(c.booked_30d || 0) })), h("div", null, "Both confirmed they met", h("b", { text: String(c.attended_30d || 0) })),
          h("div", null, "Canceled", h("b", { text: String(c.canceled_30d || 0) })), h("div", null, "Late cancels", h("b", { text: String(c.late_30d || 0) })),
          h("div", null, "Did not happen", h("b", { text: String(c.no_show_30d || 0) })), h("div", null, "Messages", h("b", { text: String(c.messages_30d || 0) })),
          h("div", null, "Conversations", h("b", { text: String(c.threads || 0) }))),
        h("p", { class: d.provider_ready ? "small muted" : "notice", text: d.provider === "vectera"
          ? (d.provider_ready ? "Vectera is connected: Dela AI makes a meeting room for each booking." : "Vectera is not connected yet, so meetings show \"Waiting for the meeting service\" instead of a join link. It needs the VECTERA_API_KEY secret in Supabase.")
          : (d.provider_ready ? "VideoSDK is connected: Dela AI makes a meeting room for each booking, and the meeting happens inside Dela AI." : "VideoSDK is not connected yet, so meetings show \"Waiting for the meeting service\" instead of a join button. It needs two secrets in Supabase: VIDEOSDK_API_KEY and VIDEOSDK_SECRET.") }));
      var up = h("div", { class: "card" }, h("h2", { text: "Upcoming meetings (" + d.upcoming.length + ")" }));
      if (!d.upcoming.length) up.appendChild(h("p", { class: "muted", text: "None booked." }));
      else up.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack" }, h("thead", null, h("tr", null, ["When", "Gig", "Attorney", "Freelancer", "Room"].map(function (t) { return h("th", { text: t }); }))),
        h("tbody", null, d.upcoming.map(function (m) {
          return h("tr", null, h("td", { "data-label": "When", text: D.dateTime(m.start_at) + " (" + m.length_min + " min)" }), h("td", { "data-label": "Gig", text: m.gig_title }),
            h("td", { "data-label": "Attorney", text: m.attorney }), h("td", { "data-label": "Freelancer", text: m.freelancer }), h("td", { "data-label": "Room", text: ROOM_WORDS[m.room_status] || m.room_status }));
        })))));
      var reps = h("div", { class: "card" }, h("h2", { text: "Reports (" + d.reports.length + ")" }));
      if (!d.reports.length) reps.appendChild(h("p", { class: "muted", text: "No open reports." }));
      d.reports.forEach(function (x) {
        reps.appendChild(h("div", { class: "card", style: "margin:8px 0" }, h("div", { class: "row" }, h("b", { class: "grow", text: x.reporter + " reported a conversation on \"" + x.gig_title + "\"" }), x.blocked ? h("span", { class: "badge held", text: "Blocked" }) : null),
          h("p", { class: "small", text: "Reason: " + (x.reason || "none given") }), x.message ? h("p", { class: "small muted", text: "Message: " + x.message }) : null, h("div", { class: "small muted", text: D.dateTime(x.created_at) }),
          h("button", { class: "ghost small", type: "button", onclick: function () { api.post("/admin/reports/close", { id: x.id }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason); ok("Closed"); meetTab(); }).catch(fail); } }, "Mark as handled")));
      });
      var pat = h("div", { class: "card" }, h("h2", { text: "Repeated late cancels or no-shows" }),
        d.patterns.length ? h("ul", null, d.patterns.map(function (x) { return h("li", { text: x.name + " (" + x.bd_member_id + "): " + x.late + " late cancels, " + x.no_shows + " did not happen" }); })) : h("p", { class: "muted", text: "Nobody right now." }));
      var trc = h("div", { class: "card", id: "transcript-flags" }, h("h2", { text: "Meeting transcripts flagged by Dela AI" }), h("p", { class: "muted", text: "Loading..." }));
      transcriptFlagsCard(trc);
      body(h("div", null, pageHead("Meetings and messages", "meet"), top, up, trc, reps, pat));
    }).catch(fail);
  }

  // Step 25 part 2: transcripts DELA's AI flagged for talk about paying or working outside Lawfecta. A transcript can
  // be opened only when it was flagged or a member reported the conversation, and every opening is recorded.
  var TR_KIND = { contact_details: "Contact details to continue elsewhere", payment_outside: "Paying outside Lawfecta", off_platform: "Working outside Lawfecta" };
  function transcriptFlagsCard(card) {
    api.get("/admin/transcripts").then(check).then(function (d) {
      D.clear(card);
      card.appendChild(h("h2", { text: "Meeting transcripts flagged by Dela AI" }));
      card.appendChild(h("p", { class: "muted", text: "Dela AI reads each transcript once and flags talk about paying or working outside Lawfecta. Meetings that a member reported are listed here too. Nothing happens to a member by itself: you decide. Opening a transcript is written to the meeting's record each time, with your name. Transcripts that were not flagged or reported cannot be opened." }));
      var list = d.flags || [];
      if (!list.length) { card.appendChild(h("p", { class: "muted", text: "No transcript has been flagged." })); card.appendChild(h("p", { class: "muted", text: "No meeting has been reported." })); return; }
      list.forEach(function (x) {
        var box = h("div", { class: "soft", style: "margin:8px 0;padding:10px 12px;border-radius:12px" },
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, h("b", { class: "grow", text: x.attorney + " and " + x.freelancer + ": " + x.title }),
            h("span", { class: "badge " + (x.state === "open" ? "held" : x.state === "confirmed" ? "bad" : "ready"), text: x.flagged ? ({ open: "To review", cleared: "No problem found", confirmed: "Confirmed" }[x.state] || x.state) : x.state === "open" ? "Reported" : "Report closed" })),
          h("p", { class: "small muted", style: "margin:4px 0", text: "Meeting of " + D.dateTime(x.start_at) + "." + (x.flagged ? " Flagged for: " + ((x.kinds || []).map(function (k) { return TR_KIND[k] || k; }).join(", ") || "talk outside Lawfecta") + "." : "") }),
          (x.reports || []).map(function (rp) {
            return h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;margin:4px 0" }, h("span", { class: "grow", text: rp.by + " reported on " + D.dateTime(rp.at) + ": \"" + rp.reason + "\"" + (rp.status === "closed" ? " (closed" + (rp.close_note ? ": " + rp.close_note : "") + ")" : "") }),
              rp.status === "open" ? h("button", { class: "ghost small", type: "button", onclick: function () {
                var note = prompt("A short note on what you did about this report. It is kept with the report.");
                if (note === null) return;
                api.post("/admin/meeting-reports/close", { id: rp.id, note: note }).then(check).then(function () { ok("Report closed"); transcriptFlagsCard(card); }).catch(fail);
              } }, "Close report") : null);
          }),
          x.note ? h("p", { style: "margin:4px 0", text: "Passage: \"" + x.note + "\"" }) : null,
          x.decision_note ? h("p", { class: "small muted", style: "margin:4px 0", text: "Decision note: " + x.decision_note }) : null);
        var out = h("div", { hidden: true, style: "white-space:pre-wrap;max-height:360px;overflow:auto;border:1px solid #e6e7ec;border-radius:8px;padding:10px;margin-top:8px;background:#fff", tabindex: "0", "aria-label": "Transcript text" });
        var acts = h("div", { class: "row", style: "gap:6px;flex-wrap:wrap;margin-top:6px" });
        if (x.has_text) acts.appendChild(h("button", { class: "ghost small", type: "button", onclick: function () {
          if (!confirm("Open this transcript? Your name and the time are written to the meeting's record.")) return;
          api.post("/admin/transcripts/open", { meeting_id: x.meeting_id }).then(check).then(function (r) { out.textContent = r.text; out.hidden = false; }).catch(fail);
        } }, "Open transcript"));
        else acts.appendChild(h("span", { class: "small muted", text: x.flagged ? "The transcript text is no longer kept (deleted by a member or after its keeping time)." : "This meeting has no transcript text (it was not transcribed, or the text is no longer kept)." }));
        if (x.flagged && x.state === "open") {
          var decide = function (action, word) { return h("button", { class: "ghost small", type: "button", onclick: function () {
            var note = prompt("A short note on your decision (" + word + "). It is kept with the flag.");
            if (note === null) return;
            api.post("/admin/transcripts/decide", { meeting_id: x.meeting_id, action: action, note: note }).then(check).then(function () { ok("Saved"); transcriptFlagsCard(card); }).catch(fail);
          } }, word); };
          acts.appendChild(decide("cleared", "No problem found")); acts.appendChild(decide("confirmed", "Confirmed"));
        }
        box.appendChild(acts); box.appendChild(out);
        card.appendChild(box);
      });
    }).catch(function (e) { D.clear(card); card.appendChild(h("h2", { text: "Meeting transcripts flagged by Dela AI" })); card.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
  }

  // ---------- Reviews and bench (Step 7): held reviews, reports, appeals, past-client reviews, paused webhooks ----------
  function reviewsTab() {
    api.get("/admin/reviews").then(function (r) {
      var d = r.data, c = d.counts || {}, sw = d.switches || {};
      function decide(kind, id, action, note, done) {
        api.post("/admin/reviews/decide", { kind: kind, id: id, action: action, note: note }).then(function (y) {
          if (!y.data.ok) throw new Error(y.data.reason === "say_why" ? "Write the reason first. Both members may see it." : y.data.reason); ok(done); reviewsTab();
        }).catch(fail);
      }
      function noteBox(label) { return h("textarea", { rows: 2, style: "width:100%", "aria-label": label || "Reason (kept with the decision)" }); }
      function list(title, items, empty, row) {
        var x = h("div", { class: "card" }, h("h2", { text: title + " (" + items.length + ")" }));
        if (!items.length) x.appendChild(h("p", { class: "muted", text: empty }));
        items.forEach(function (i) { x.appendChild(row(i)); });
        return x;
      }
      var top = h("div", { class: "card" }, titled("h2", "Reviews, the bench and webhooks", "reviews"),
        h("p", { class: "small muted", text: ["reviews", "past_client_reviews", "bench", "bench_suggestions", "member_webhooks"].map(function (k) { return k + ": " + (sw[k] || "off"); }).join(" | ") }),
        h("div", { class: "kv" },
          h("div", null, "Published reviews", h("b", { text: String(c.published || 0) })), h("div", null, "Held for a check", h("b", { text: String(c.held || 0) })),
          h("div", null, "Removed", h("b", { text: String(c.removed || 0) })), h("div", null, "Past-client reviews", h("b", { text: String(c.past_published || 0) })),
          h("div", null, "Past-client requests (30 days)", h("b", { text: String(c.past_requests_30d || 0) })), h("div", null, "Bench members", h("b", { text: String(c.bench_active || 0) })),
          h("div", null, "Active webhook endpoints", h("b", { text: String(c.webhook_endpoints || 0) })), h("div", null, "Paused after failures", h("b", { text: String(c.webhooks_paused || 0) }))),
        h("p", { class: "small", text: "The policy: a negative opinion stays up. Hold or remove only client information, threats, hate or harassment, impersonation, contact details or payment outside Lawfecta. Every decision needs a reason and is kept." }));
      var held = list("Reviews held for a check", d.held || [], "Nothing is waiting.", function (x) {
        var n = noteBox();
        return h("div", { class: "card", style: "margin:8px 0" }, h("b", { text: x.author + " about " + x.subject + (x.direction === "of_freelancer" ? " (attorney about freelancer)" : " (freelancer about attorney)") }),
          h("p", { class: "small", text: "Dela AI found: " + (x.kinds || []).join(", ") }), h("p", { style: "white-space:pre-wrap", text: x.body }), n,
          h("div", { class: "row" }, h("button", { class: "blue small", type: "button", onclick: function () { decide("held", x.id, "publish", n.value, "Published"); } }, "Publish"),
            h("button", { class: "ghost small", type: "button", onclick: function () { decide("held", x.id, "remove", n.value, "Not published; the writer was told"); } }, "Do not publish")));
      });
      var heldResp = list("Responses held for a check", d.held_responses || [], "Nothing is waiting.", function (x) {
        var n = noteBox();
        return h("div", { class: "card", style: "margin:8px 0" }, h("b", { text: "Response by " + x.subject }), h("p", { style: "white-space:pre-wrap", text: x.response }), n,
          h("div", { class: "row" }, h("button", { class: "blue small", type: "button", onclick: function () { decide("response", x.id, "publish", n.value, "Published"); } }, "Publish"),
            h("button", { class: "ghost small", type: "button", onclick: function () { decide("response", x.id, "remove", n.value, "Not published"); } }, "Do not publish")));
      });
      var heldPast = list("Past-client reviews held for a check", d.held_past || [], "Nothing is waiting.", function (x) {
        var n = noteBox();
        return h("div", { class: "card", style: "margin:8px 0" }, h("b", { text: x.by + " (" + x.state + " bar " + x.bar_number + ") about " + x.freelancer }), h("p", { class: "small", text: "Dela AI found: " + (x.kinds || []).join(", ") }),
          h("p", { style: "white-space:pre-wrap", text: x.body }), n,
          h("div", { class: "row" }, h("button", { class: "blue small", type: "button", onclick: function () { decide("past", x.id, "publish", n.value, "Published"); } }, "Publish"),
            h("button", { class: "ghost small", type: "button", onclick: function () { decide("past", x.id, "remove", n.value, "Not published"); } }, "Do not publish")));
      });
      var reports = list("Reported reviews", d.reports || [], "No open reports.", function (x) {
        var n = noteBox();
        return h("div", { class: "card", style: "margin:8px 0" }, h("b", { text: "Reported by " + x.by + (x.by_author ? " (the writer)" : " (the person reviewed)") }),
          h("p", { class: "small", text: "Reason: " + x.reason }), h("p", { style: "white-space:pre-wrap", text: x.body }), n,
          h("div", { class: "row" }, h("button", { class: "blue small", type: "button", onclick: function () { decide("report", x.id, "keep", n.value, "Kept up; both were told"); } }, "Keep it up"),
            h("button", { class: "ghost small", type: "button", onclick: function () { if (!confirm("Remove this review? Only for the policy reasons, never for being negative.")) return; decide("report", x.id, "remove", n.value, "Removed; both were told"); } }, "Remove")));
      });
      var appeals = list("Appeals", d.appeals || [], "No open appeals.", function (x) {
        var n = noteBox();
        return h("div", { class: "card", style: "margin:8px 0" }, h("b", { text: "Appeal by " + x.author }), h("p", { class: "small", text: "Removed because: " + (x.reason_removed || "") }),
          h("p", { class: "small", text: "Appeal: " + x.appeal }), h("p", { style: "white-space:pre-wrap", text: x.body }), n,
          h("div", { class: "row" }, h("button", { class: "blue small", type: "button", onclick: function () { decide("appeal", x.id, "reverse", n.value, "Published again"); } }, "Reverse: publish it"),
            h("button", { class: "ghost small", type: "button", onclick: function () { decide("appeal", x.id, "uphold", n.value, "The decision stays"); } }, "Uphold the decision")));
      });
      var past = list("Recent past-client reviews (spot check the bar numbers)", d.past_checks || [], "None yet.", function (x) {
        return h("p", { class: "small", text: D.dateTime(x.created_at) + ": " + x.by + ", " + x.state + " bar " + x.bar_number + ", about " + x.freelancer });
      });
      var wh = list("Webhook endpoints paused after failures", d.webhooks_paused || [], "None.", function (x) {
        return h("p", { class: "small", text: x.person + " (" + x.side + "): " + x.host + ", " + x.failures + " failures, last problem " + (x.last_error || "unknown").split("_").join(" ") + ". The member was emailed and can resume it." });
      });
      body(h("div", null, pageHead("Reviews and bench", "reviews"), top, held, heldResp, heldPast, reports, appeals, past, wh));
    }).catch(fail);
  }

  // ---------- Payments (Step 6): money held and paid, human reviews, disputes, chargebacks ----------
  var AGW = { signing: "Waiting for signatures", signed: "Signed", active: "Active", completed: "Complete", canceled: "Canceled", paused: "Paused", draft: "Draft" };
  // ---------- Step 11: the Disputes page (docs/briefs/step-11-disputes.md) ----------
  // The queue (team review first), each case with both sides, links, offers, DELA's check and an AI draft; the team asks,
  // extends, flags for the lawyer and decides. Money tools: retry a failed refund or payout, release a held payout, lift a pause.
  var D_CAT = { not_delivered: "Not delivered", late: "Late", not_as_agreed: "Not what was agreed", quality: "Quality", not_accepted: "Payment or acceptance withheld", other: "Other" };
  var D_KIND = { opening: "Opened", answer: "Answer", note: "Note", question: "Our question", reply: "Answer to our question" };
  function disputesTab() {
    api.get("/admin/disputes").then(function (r) {
      var d = r.data || {}, rep2 = d.report || {}, all = d.disputes || [];
      var dollars = function (v) { var n = parseFloat(String(v || "").replace(/[$,]/g, "")); return isFinite(n) ? Math.round(n * 100) : null; };
      var top = h("div", { class: "card" }, h("h2", { text: "Disputes" }),
        h("p", { class: "small muted", text: "Members settle most disputes themselves with offers; unanswered ones are granted automatically. You decide the rest within " + d.team_days + " business days. Lawfecta is not a court or an arbitrator, and Dela AI's draft is only a suggestion." }),
        h("div", { class: "kv" },
          h("div", null, "Open now", h("b", { text: String(rep2.open || 0) })), h("div", null, "Last 90 days", h("b", { text: String(rep2.last_90_days || 0) })),
          h("div", null, "Settled by offer", h("b", { text: String(rep2.by_offer || 0) })), h("div", null, "Granted, no answer", h("b", { text: String(rep2.by_auto || 0) })),
          h("div", null, "Decided by the team", h("b", { text: String(rep2.by_team || 0) })), h("div", null, "Withdrawn", h("b", { text: String(rep2.withdrawn || 0) })),
          h("div", null, "Released to freelancers", h("b", { text: D.money(rep2.released_cents || 0) })), h("div", null, "Refunded to attorneys", h("b", { text: D.money(rep2.refunded_cents || 0) })),
          h("div", null, "Average days to close", h("b", { text: rep2.avg_days === null || rep2.avg_days === undefined ? "None yet" : String(rep2.avg_days) }))));
      function caseCard(x) {
        var m = x.milestone || {}, live = x.status === "notice" || x.status === "team_review";
        var st = x.status === "team_review" ? (x.question_open ? "Waiting for an answer to our question" : "Ready for your decision") : x.status === "notice" ? (x.answered_at ? "Members are settling" : "Waiting for an answer") : x.status === "resolved" ? (x.settled_by === "offer" ? "Settled by offer" : x.settled_by === "auto" ? "Granted, no answer" : "Decided") : "Withdrawn";
        var c = h("div", { class: "card", style: "margin:8px 0", "data-dispute": x.id },
          h("div", { class: "row", style: "flex-wrap:wrap;gap:8px" }, h("b", { class: "grow", text: x.gig_title + ", milestone " + (m.seq || "") + ". " + (m.title || "") + " (" + D.money(m.amount_cents || 0) + ")" }),
            h("span", { class: "badge " + (x.status === "team_review" ? "held" : live ? "R" : "off"), text: st }), x.needs_lawyer ? h("span", { class: "badge bad", text: "Needs the lawyer" }) : null, x.chargeback_open ? h("span", { class: "badge bad", text: "Bank chargeback open" }) : null),
          h("p", { class: "small", text: "Attorney: " + (x.attorney || "") + ". Freelancer: " + (x.freelancer || "") + ". Opened by the " + x.opened_by_role + " on " + D.date(x.created_at) + ": " + (D_CAT[x.category] || "Problem") + "." +
            (x.wants_release_cents !== null && x.wants_release_cents !== undefined ? " Asks for " + D.money(x.wants_release_cents) + " to the freelancer." : "") }),
          h("p", { class: "small muted", text: x.status === "notice" ? "Notice period ends " + D.dateTime(x.notice_ends_at) + (x.answered_at ? "." : ". No answer yet: the request is granted then unless the other side answers.") : x.status === "team_review" ? "Decide by " + D.date(x.review_due_at) + "." : x.status === "resolved" ? D.money(x.release_cents || 0) + " to the freelancer, " + D.money(x.refund_cents || 0) + " back to the attorney, " + D.date(x.resolved_at) + "." : "" }));
        if (m.deliverables) c.appendChild(h("p", { class: "small", text: "Agreed deliverables: " + m.deliverables + (m.due_date ? " (due " + m.due_date + ")" : "") }));
        if (x.check) c.appendChild(h("p", { class: "small", text: "Dela AI's milestone check: " + x.check.status + (x.check.score !== null && x.check.score !== undefined ? ", score " + x.check.score : "") + (x.check.statement ? ". Delivery note: " + x.check.statement : "") }));
        (x.statements || []).forEach(function (s2) { c.appendChild(h("div", { class: "msg", style: "margin:6px 0" }, h("div", { class: "small muted", text: (s2.role === "team" ? "Lawfecta Team to the " + s2.to_role : "The " + s2.role) + " | " + (D_KIND[s2.kind] || s2.kind) + " | " + D.dateTime(s2.at) }), h("div", { text: s2.body }))); });
        if ((x.evidence || []).length) c.appendChild(h("ul", { class: "small" }, x.evidence.map(function (e) { return h("li", null, "The " + e.role + ": ", h("a", { href: e.url, target: "_blank", rel: "noopener noreferrer", text: e.label })); })));
        if ((x.offers || []).length) c.appendChild(h("ul", { class: "small" }, x.offers.map(function (o) { return h("li", { text: "The " + o.from_role + " offered " + D.money(o.release_cents) + " to the freelancer (" + o.status + ")" }); })));
        if (!live) return c;
        // Decide (presets, the AI draft, the note both members see)
        var rel = h("input", { inputmode: "decimal", "aria-label": "To the freelancer ($)", style: "width:130px" }), back = h("span", { class: "small muted" });
        var note = h("textarea", { rows: 3, style: "width:100%", "aria-label": "Decision and reasons (both members see this)" });
        var showBack = function () { var c2 = dollars(rel.value); back.textContent = c2 === null ? "" : "and " + D.money(Math.max((m.amount_cents || 0) - c2, 0)) + " back to the attorney"; };
        rel.addEventListener("input", showBack);
        var set = function (cents) { rel.value = (cents / 100).toFixed(2); showBack(); };
        var lastOffer = function (role) { var o = (x.offers || []).filter(function (y) { return y.from_role === role; }).slice(-1)[0]; return o ? o.release_cents : null; };
        var presets = h("div", { class: "row", style: "flex-wrap:wrap;gap:6px" },
          h("button", { class: "ghost small", type: "button", onclick: function () { set(m.amount_cents || 0); } }, "All to the freelancer"),
          h("button", { class: "ghost small", type: "button", onclick: function () { set(0); } }, "All back to the attorney"),
          h("button", { class: "ghost small", type: "button", onclick: function () { set(Math.round((m.amount_cents || 0) / 2)); } }, "Half each"),
          lastOffer("attorney") !== null ? h("button", { class: "ghost small", type: "button", onclick: function () { set(lastOffer("attorney")); } }, "The attorney's last offer") : null,
          lastOffer("freelancer") !== null ? h("button", { class: "ghost small", type: "button", onclick: function () { set(lastOffer("freelancer")); } }, "The freelancer's last offer") : null);
        var draftOut = h("div");
        var draftBtn = h("button", { class: "ghost small", type: "button", onclick: function () {
          D.clear(draftOut); draftOut.appendChild(h("p", { class: "small muted", text: "Dela AI is drafting..." }));
          api.post("/admin/disputes/draft", { id: x.id }).then(function (y) {
            D.clear(draftOut);
            if (!y.data.ok) throw new Error(y.data.reason === "ai_off" ? "Lawfecta's AI key is not set up." : y.data.reason);
            var g = y.data;
            draftOut.appendChild(h("div", { class: "soft", style: "margin:6px 0" }, D.aiLabel(), h("p", { text: g.summary }),
              (g.terms || []).length ? h("ul", { class: "small" }, g.terms.map(function (t) { return h("li", { text: t }); })) : null,
              h("p", { class: "small", text: "Suggested: " + D.money(g.release_cents) + " to the freelancer, " + D.money(g.refund_cents) + " back. " + (g.why || "") }),
              h("button", { class: "ghost small", type: "button", onclick: function () { set(g.release_cents); note.value = g.note || ""; } }, "Use this draft"),
              h("p", { class: "small muted", text: g.note_ai })));
          }).catch(function (e) { D.clear(draftOut); fail(e); });
        } }, "✦ Draft with Dela AI");
        c.appendChild(h("details", { open: x.status === "team_review" && !x.question_open }, h("summary", { text: "Decide" }),
          x.status === "notice" ? h("p", { class: "small notice", text: "The notice period is not over. You can decide after " + D.dateTime(x.notice_ends_at) + "." } ) : null,
          presets, draftBtn, draftOut, h("div", { class: "row", style: "flex-wrap:wrap;gap:8px;align-items:center" }, h("label", null, "To the freelancer ($)", rel), back), note,
          h("button", { class: "blue small", type: "button", onclick: function () {
            var c2 = dollars(rel.value);
            if (c2 === null) { fail(new Error("Type the amount to the freelancer.")); return; }
            if (!confirm("Decide this dispute? " + D.money(c2) + " goes to the freelancer and " + D.money((m.amount_cents || 0) - c2) + " back to the attorney, through Stripe straight away.")) return;
            api.post("/admin/disputes/resolve", { id: x.id, release_cents: c2, refund_cents: (m.amount_cents || 0) - c2, note: note.value }).then(function (y) {
              if (!y.data.ok) throw new Error(y.data.reason === "notice_not_over" ? "The notice period is not over yet" : y.data.reason === "say_why" ? "Write the decision and reasons" : y.data.reason === "chargeback_open" ? "A bank chargeback is open on this engagement" : y.data.reason);
              ok("Decided. Both members were told and the money moves."); disputesTab();
            }).catch(fail);
          } }, "Decide")));
        // Ask a question, extend, needs the lawyer
        var to = h("select", { "aria-label": "Ask whom" }, [["both", "Both"], ["attorney", "The attorney"], ["freelancer", "The freelancer"]].map(function (o) { return h("option", { value: o[0], text: o[1] }); }));
        var q = h("textarea", { rows: 2, style: "width:100%", "aria-label": "Your question" });
        var days = h("input", { type: "number", min: "1", max: "14", value: "7", "aria-label": "More days", style: "width:80px" });
        c.appendChild(h("details", null, h("summary", { text: "Ask a question, give more time, or flag for the lawyer" }),
          h("label", null, "Ask whom", to), q, h("button", { class: "ghost small", type: "button", onclick: function () {
            api.post("/admin/disputes/ask", { id: x.id, to: to.value, body: q.value }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason); ok("Asked. The decision clock waits for the answer."); disputesTab(); }).catch(fail);
          } }, "Send the question"),
          x.status === "notice" && !x.extended ? h("div", { class: "row", style: "margin-top:8px;gap:8px;align-items:center" }, h("label", null, "More days to settle (once)", days), h("button", { class: "ghost small", type: "button", onclick: function () {
            api.post("/admin/disputes/extend", { id: x.id, days: Number(days.value) }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason); ok("More time given. Both members were told."); disputesTab(); }).catch(fail);
          } }, "Give more time")) : null,
          h("button", { class: "ghost small", type: "button", style: "margin-top:8px", onclick: function () {
            api.post("/admin/disputes/lawyer", { id: x.id, on: !x.needs_lawyer }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason); disputesTab(); }).catch(fail);
          } }, x.needs_lawyer ? "Clear the lawyer flag" : "Flag: needs the lawyer")));
        return c;
      }
      var openC = h("div", { class: "card" }, h("h2", { text: "Open disputes (" + all.filter(function (x) { return x.status === "notice" || x.status === "team_review"; }).length + ")" }));
      var doneC = h("div", { class: "card" }, h("h2", { text: "Closed in the last 90 days" }));
      all.forEach(function (x) { ((x.status === "notice" || x.status === "team_review") ? openC : doneC).appendChild(caseCard(x)); });
      if (!openC.querySelector("[data-dispute]")) openC.appendChild(h("p", { class: "muted", text: "No open disputes." }));
      if (!doneC.querySelector("[data-dispute]")) doneC.appendChild(h("p", { class: "muted", text: "None." }));
      // Money tools (finance)
      var tools = h("div", { class: "card" }, h("h2", { text: "Money tools" }), h("p", { class: "small muted", text: "Failed refunds and payouts are retried every day, 3 times, then listed here. Only the finance role can use these." }));
      (d.refunds_failed || []).forEach(function (x) {
        tools.appendChild(h("div", { class: "row small", style: "gap:8px;flex-wrap:wrap;margin:4px 0" }, h("span", { class: "grow", text: "Refund failed: " + D.money(x.amount_cents) + ", " + x.gig_title + " (" + x.retries + " retries)" }),
          h("button", { class: "ghost small", type: "button", onclick: function () { api.post("/admin/money/retry", { kind: "refund", id: x.id }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason); ok("Sent to Stripe again."); disputesTab(); }).catch(fail); } }, "Retry now")));
      });
      (d.payouts_waiting || []).forEach(function (x) {
        tools.appendChild(h("div", { class: "row small", style: "gap:8px;flex-wrap:wrap;margin:4px 0" }, h("span", { class: "grow", text: (x.status === "failed" ? "Payout failed: " : "Payout held: ") + D.money(x.amount_cents) + " to " + x.freelancer + ", " + x.gig_title + (x.reason === "payout_account" ? " (waiting for the freelancer's payout setup)" : x.reason ? " (" + x.reason + ")" : "") }),
          x.status === "failed" ? h("button", { class: "ghost small", type: "button", onclick: function () { api.post("/admin/money/retry", { kind: "payout", id: x.id }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason); ok("Sent to Stripe again."); disputesTab(); }).catch(fail); } }, "Retry now")
            : h("button", { class: "ghost small", type: "button", onclick: function () {
              var why = prompt("Why release this payout now?"); if (!why) return;
              api.post("/admin/payouts/release", { id: x.id, note: why }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason === "payout_account_not_ready" ? "The freelancer's payout setup is not ready yet" : y.data.reason === "in_dispute" ? "That milestone is in dispute" : y.data.reason); ok("Released."); disputesTab(); }).catch(fail);
            } }, "Release now")));
      });
      (d.paused || []).forEach(function (x) {
        tools.appendChild(h("div", { class: "row small", style: "gap:8px;flex-wrap:wrap;margin:4px 0" }, h("span", { class: "grow", text: "Paused since " + D.date(x.since) + ": " + x.gig_title + (x.chargeback_open ? " (bank chargeback still open)" : "") }),
          x.chargeback_open ? null : h("button", { class: "ghost small", type: "button", onclick: function () {
            var why = prompt("Why lift the pause?"); if (!why) return;
            api.post("/admin/engagements/unpause", { id: x.agreement_id, note: why }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason); ok("The engagement is running again. Both members were told."); disputesTab(); }).catch(fail);
          } }, "Lift the pause")));
      });
      if (!(d.refunds_failed || []).length && !(d.payouts_waiting || []).length && !(d.paused || []).length) tools.appendChild(h("p", { class: "muted", text: "Nothing waiting." }));
      body(h("div", null, top, openC, doneC, tools));
    }).catch(fail);
  }

  // Bring a card into view by its heading and put focus there (lists load a moment after the page opens)
  function showCard(heading, tab) {
    if (tab && tab !== current) go(tab);
    var tries = 0, timer = setInterval(function () {
      var hd = [].filter.call(mainEl.querySelectorAll("h2, .notice.bad"), function (x) { return x.textContent.indexOf(heading) === 0; })[0];
      if (hd || ++tries > 25 || (tab && current !== tab)) clearInterval(timer);
      if (!hd) return;
      hd.setAttribute("tabindex", "-1");
      (hd.closest(".card") && hd.tagName === "H2" ? hd.closest(".card") : hd).scrollIntoView({ block: "start" });
      hd.focus({ preventScroll: true });
    }, 200);
  }
  // "Needs attention" on the Payments page (Stacey's review of the mockups, board 5; built 2026-11-13): everything about
  // money that waits on the Lawfecta Team, most urgent first, each with one action that names where it goes. It uses what
  // the Payments page loads, plus the Disputes page's failed refunds, waiting payouts and paused engagements (dd; null
  // when that could not be read). No new numbers.
  function attentionCard(d, dd) {
    var rows = [], s = d.stripe_account, t = d.totals || {};
    var add = function (title, sub, act, fn) { rows.push({ title: title, sub: sub, act: act, fn: fn }); };
    var notice = function () { showCard("Stripe sends Lawfecta's balance"); }, tools = function () { showCard("Money tools", "disputes"); };
    if (s && s.payout_interval && s.payout_interval !== "manual") add("Stripe pays Lawfecta's balance to the bank by itself", "Held milestone money can leave Stripe before it is released. Set the payout schedule to Manual in Stripe.", "See the notice", notice);
    if (s && typeof s.available_cents === "number" && s.available_cents < (t.held_now || 0)) add("Stripe holds less than Dela AI owes", bal(s.available_cents) + " available at Stripe, " + D.money(t.held_now || 0) + " held for milestones.", "See the notice", function () { showCard("Stripe balance available now"); });
    var payouts = dd ? (dd.payouts_waiting || []) : (d.payouts_held || []);
    payouts.forEach(function (x) {
      var why = x.reason === "payout_account" ? "Waiting for the freelancer's payout setup." : x.reason ? "Stripe said: " + x.reason : "";
      add((x.status === "failed" ? "Payout failed: " : x.status === "held" ? "Payout held: " : "Payout not sent: ") + D.money(x.amount_cents) + " to " + x.freelancer + (x.gig_title ? ", " + x.gig_title : ""), why, "View held payout", tools);
    });
    ((dd || {}).refunds_failed || []).forEach(function (x) { add("Refund failed: " + D.money(x.amount_cents) + ", " + x.gig_title, "Retried " + (x.retries || 0) + (x.retries === 1 ? " time." : " times."), "View failed refund", tools); });
    (d.disputes || []).filter(function (x) { return x.status === "team_review"; }).forEach(function (x) { add("Dispute waiting for the Lawfecta Team: " + x.gig_title, x.milestone ? "Milestone: " + x.milestone + (x.milestone_amount_cents ? ", " + D.money(x.milestone_amount_cents) : "") + "." : "", "Review dispute", function () { showCard("Disputes", "disputes"); }); });
    (d.chargebacks || []).forEach(function (x) { add("Bank chargeback open: " + D.money(x.amount_cents), x.reason || "", "View chargeback", function () { showCard("Chargebacks"); }); });
    var hr = (d.human_reviews || []).length, od = (d.overdue_reviews || []).length;
    if (hr) add(hr + (hr === 1 ? " milestone waiting for a human review" : " milestones waiting for a human review"), "A freelancer asked for a person to check Dela AI's result.", "Review milestones", function () { showCard("Milestones waiting for a human review"); });
    if (od) add(od + (od === 1 ? " review is past the attorney's deadline" : " reviews are past the attorney's deadline"), "The attorney has not accepted or asked for changes in time.", "View overdue reviews", function () { showCard("Reviews past their deadline"); });
    ((dd || {}).paused || []).forEach(function (x) { add("Engagement paused: " + x.gig_title, "Paused since " + D.date(x.since) + (x.chargeback_open ? ". The bank chargeback is still open." : "."), "View paused engagement", tools); });
    var card = h("div", { class: "card", id: "pay-attention" }, h("h2", { text: "Needs attention (" + rows.length + ")" }));
    if (!rows.length) card.appendChild(h("p", { class: "muted", style: "margin:0", text: "Nothing needs you right now." }));
    else card.appendChild(h("div", { class: "hl" }, rows.map(function (x) {
      return h("button", { class: "hrow", type: "button", onclick: x.fn }, h("span", { class: "what" }, h("b", { text: x.title }), x.sub ? h("span", { class: "sub", text: x.sub }) : null), h("span", { class: "act", text: x.act }), svg("M9 6l6 6-6 6"));
    })));
    if (!dd) card.appendChild(h("p", { class: "small muted", style: "margin:8px 0 0", text: "Failed refunds and paused engagements could not be checked just now. They are on the Disputes page." }));
    return card;
  }

  function payTab() {
    Promise.all([api.get("/admin/payments"), api.get("/admin/disputes").then(function (x) { return x.data || null; }).catch(function () { return null; })]).then(function (both) {
      var r = both[0], dd = both[1];
      var d = r.data, t = d.totals || {}, sw = d.switches || {};
      var STATE_WORD = { off: "off", staff: "on for the Lawfecta Team", list: "on for the access list", everyone: "on for everyone" };
      var SW_WORD = { engagements: "Engagements", milestone_funding: "Paying milestones", milestone_check: "Dela AI's milestone check", engagement_export: "Agreement export" };
      var top = h("div", { class: "card" }, titled("h2", NLA ? "Payment overview" : "Money on Dela AI", "pay"),
        stripeWarnings(d),
        h("p", { class: d.stripe_ready ? "small muted" : "notice", text: d.stripe_ready ? "Stripe is connected in " + (d.mode === "live" ? "LIVE mode (real money)" : "test mode (no real money)") + ". Live payments switch: " + (d.live_payments || "off") + "." : "Stripe is not connected yet. Attorneys see \"Payments are not set up\". It needs the STRIPE_SECRET_KEY (test key) and STRIPE_WEBHOOK_SECRET secrets in Supabase." }),
        h("ul", { class: "small muted", style: "margin:6px 0 10px;padding-left:18px" }, ["engagements", "milestone_funding", "milestone_check", "engagement_export"].map(function (k) { return h("li", { text: SW_WORD[k] + ": " + (STATE_WORD[sw[k] || "off"] || sw[k]) }); })),
        h("h3", { style: "margin:10px 0 2px", text: "All time" }),
        h("p", { class: "small muted", style: "margin:0 0 6px", text: "Every payment, payout, refund and fee since Dela AI started. There is no date filter yet." }),
        h("div", { class: "kv" },
          h("div", null, "Charged", h("b", { text: D.money(t.charged || 0) })), h("div", null, "Paid out", h("b", { text: D.money(t.paid_out || 0) })),
          h("div", null, "Refunded", h("b", { text: D.money(t.refunded || 0) })), h("div", null, "Attorney fees", h("b", { text: D.money(t.attorney_fees || 0) })),
          h("div", null, "Freelancer fees", h("b", { text: D.money(t.freelancer_fees || 0) }))),
        h("h3", { style: "margin:12px 0 2px", text: "Current balance" }),
        h("p", { class: "small muted", style: "margin:0 0 6px", text: "Milestones that are paid and not yet accepted, refunded or released." }),
        h("div", { class: "kv" }, h("div", null, "Held now", h("b", { text: D.money(t.held_now || 0) }))));
      function list(title, items, empty, row) {
        var c = h("div", { class: "card" }, h("h2", { text: title + " (" + items.length + ")" }));
        if (!items.length) c.appendChild(h("p", { class: "muted", text: empty }));
        items.forEach(function (x) { c.appendChild(row(x)); });
        return c;
      }
      var human = list("Milestones waiting for a human review", d.human_reviews || [], "Nothing is waiting.", function (x) {
        var note = h("textarea", { rows: 2, style: "width:100%", "aria-label": "Your note to the freelancer" });
        return h("div", { class: "card", style: "margin:8px 0" }, h("b", { text: x.gig_title + ", milestone " + x.seq + ": " + x.milestone }),
          h("p", { class: "small", text: "Dela AI's score: " + (x.score === null || x.score === undefined ? "none (Dela AI could not check it)" : x.score + " of 100") }),
          h("p", { class: "small", style: "white-space:pre-wrap", text: x.statement }),
          (x.findings || []).length ? h("ul", null, x.findings.map(function (f) { return h("li", { class: "small", text: (f.met === "yes" ? "Met" : f.met === "no" ? "Missing" : "Could not tell") + (f.required ? " (required)" : "") + ": " + f.text }); })) : null,
          note, h("div", { class: "row" },
            h("button", { class: "blue small", type: "button", onclick: function () { api.post("/admin/submissions/decide", { id: x.id, pass: true, note: note.value }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason); ok("Sent to the attorney for review"); payTab(); }).catch(fail); } }, "Passes: send to the attorney"),
            h("button", { class: "ghost small", type: "button", onclick: function () { api.post("/admin/submissions/decide", { id: x.id, pass: false, note: note.value }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason); ok("Sent back to the freelancer"); payTab(); }).catch(fail); } }, "Needs more work")));
      });
      var disputes = h("div", { class: "card" }, h("h2", { text: "Disputes (" + (d.disputes || []).length + ")" }), h("p", { class: "small", text: (d.disputes || []).length ? "Open disputes are in the Disputes page, with both sides, offers and the decision." : "No open disputes." }),
        h("button", { class: "ghost small", type: "button", onclick: function () { go("disputes"); } }, "Open the Disputes page"));
      var oldDisputes = list("Disputes", d.disputes || [], "No open disputes.", function (x) {
        var rel = h("input", { type: "number", min: "0", step: "0.01", "aria-label": "To the freelancer ($)" }), ref = h("input", { type: "number", min: "0", step: "0.01", "aria-label": "Back to the attorney ($)" });
        var note = h("textarea", { rows: 2, style: "width:100%", "aria-label": "Decision and reasons (both members see this)" });
        var cents = function (v) { return Math.round(Number(v || 0) * 100); };
        return h("div", { class: "card", style: "margin:8px 0" }, h("b", { text: x.gig_title + (x.milestone ? ", " + x.milestone + " (" + D.money(x.milestone_amount_cents) + ")" : "") }),
          h("p", { class: "small", text: "Opened by " + x.opened_by + ": " + x.reason }),
          h("p", { class: "small muted", text: x.status === "notice" ? "Notice period: the members talk it through until " + D.dateTime(x.notice_ends_at) + ". You can decide after that." : "Ready for your decision." }),
          h("div", { class: "row" }, h("label", null, "To the freelancer ($)", rel), h("label", null, "Back to the attorney ($)", ref)), note,
          h("button", { class: "blue small", type: "button", onclick: function () {
            if (!confirm("Decide this dispute? The money moves through Stripe straight away.")) return;
            api.post("/admin/disputes/resolve", { id: x.id, release_cents: cents(rel.value), refund_cents: cents(ref.value), note: note.value }).then(function (y) {
              if (!y.data.ok) throw new Error(y.data.reason === "split_must_equal" ? "The two amounts must add up to " + D.money(y.data.amount_cents) : y.data.reason === "notice_not_over" ? "The notice period is not over yet" : y.data.reason); ok("Decided. Both members were told."); payTab();
            }).catch(fail);
          } }, "Decide"));
      });
      var cbs = list("Chargebacks (open)", d.chargebacks || [], "None open.", function (x) {
        return h("p", { class: "small", text: D.dateTime(x.created_at) + ": " + D.money(x.amount_cents) + " (" + (x.reason || "no reason given") + "). The engagement is paused. Answer it in Stripe's dashboard before Stripe's deadline." });
      });
      var waiting = list("Payments waiting or failed (30 days)", d.waiting_payment || [], "None.", function (x) {
        return h("p", { class: "small", text: D.dateTime(x.created_at) + ", " + x.gig_title + ": " + D.money(x.amount_cents) + ", " + x.status + (x.failure ? " (" + x.failure + ")" : "") });
      });
      var held = list("Payouts held or failed", d.payouts_held || [], "None.", function (x) {
        return h("p", { class: "small", text: x.freelancer + ": " + D.money(x.amount_cents) + " (" + (x.reason === "payout_account" ? "waiting for the freelancer's payout setup" : x.reason || "failed") + ")" });
      });
      var late = list("Reviews past their deadline", d.overdue_reviews || [], "None.", function (x) {
        return h("p", { class: "small", text: x.gig_title + ", milestone " + x.seq + ": " + x.attorney + " was due " + D.dateTime(x.due) + ". Contact the attorney. Silence never pays out on its own." });
      });
      var long = list("Money held a long time", d.long_held || [], "None.", function (x) {
        return h("p", { class: "small", text: x.gig_title + ", milestone " + x.seq + ": " + D.money(x.amount_cents) + " paid " + D.date(x.funded_at) });
      });
      var eng = h("div", { class: "card" }, h("h2", { text: "Engagements (last 60 days)" }));
      if (!(d.engagements || []).length) eng.appendChild(h("p", { class: "muted", text: "None yet." }));
      else eng.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack" }, h("thead", null, h("tr", null, ["Gig", "Attorney", "Freelancer", "Total", "Status", "Updated"].map(function (x) { return h("th", { text: x }); }))),
        h("tbody", null, d.engagements.map(function (e) {
          return h("tr", null, h("td", { "data-label": "Gig", text: e.gig_title }), h("td", { "data-label": "Attorney", text: e.attorney }), h("td", { "data-label": "Freelancer", text: e.freelancer }),
            h("td", { "data-label": "Total", text: D.money(e.total_cents) }), h("td", { "data-label": "Status", text: AGW[e.status] || e.status }), h("td", { "data-label": "Updated", text: D.dateTime(e.updated_at) }));
        })))));
      var led = h("details", { class: "card" }, h("summary", { text: "The ledger (latest 50 entries, never edited)" }),
        h("ul", null, (d.ledger || []).map(function (l) { return h("li", { class: "small", text: D.dateTime(l.created_at) + " | " + l.gig_title + " | " + l.kind.split("_").join(" ") + " " + D.money(l.amount_cents) + (l.note ? " | " + l.note : "") }); })));
      body(h("div", null, pageHead("Payments", "pay"), attentionCard(d, dd), top, human, disputes, cbs, waiting, held, late, long, eng, led));
    }).catch(fail);
  }

  // ---------- Gigs (Step 4): open gigs, proposals by plan, held messages ----------
  var GIG_WORDS = { draft: "Draft", open: "Open", paused: "Paused", closed: "Closed", filled: "Filled", canceled: "Canceled" };
  var KIND_WORDS = { contact_details: "contact details", payment_outside: "payment outside Lawfecta", off_platform: "working outside Lawfecta", copied_engagement: "copies an engagement's text but is not linked to it" };
  function gigsTab() {
    api.get("/admin/gigs").then(function (r) {
      var d = r.data;
      var sw = d.switches || {};
      var swText = ["flex_gigs", "public_gigs", "talent_search", "conduct_review", "member_insights", "multiple_hires"].map(function (k) { return k + ": " + (sw[k] || "off"); }).join(" | ");
      var flags = h("div", { class: "card" }, titled("h2", "Held for a check (" + d.flags.length + ")", "gigs"));
      if (!d.flags.length) flags.appendChild(h("p", { class: "muted", text: "Nothing is waiting." }));
      d.flags.forEach(function (f) {
        var note = h("input", { style: "width:100%", placeholder: "Note (saved in the audit log)", "aria-label": "Note" });
        function decide(clear) {
          api.post("/admin/conduct/decide", { id: f.id, clear: clear, note: note.value }).then(function (x) { if (!x.data.ok) throw new Error(x.data.reason); ok(f.object_type === "gig" ? (clear ? "Cleared; the gig stays open" : "Gig paused; the agency was told") : clear ? "Delivered" : "Not delivered; the member was told"); gigsTab(); }).catch(fail);
        }
        flags.appendChild(h("div", { class: "card", style: "margin:8px 0" },
          h("div", { class: "row" }, h("b", { class: "grow", text: f.person + " (" + f.bd_member_id + "): a " + f.object_type + (f.gig_title ? " on \"" + f.gig_title + "\"" : "") }), h("span", { class: "badge held", text: (f.kinds || []).map(function (k) { return KIND_WORDS[k] || k; }).join(", ") })),
          h("p", { class: "small", text: f.excerpt }), h("div", { class: "small muted", text: "Found by " + (f.source === "ai" ? "Dela AI" : "Dela AI's rules") + ", " + D.dateTime(f.created_at) }), note,
          h("div", { class: "row", style: "margin-top:6px" }, h("button", { class: "blue small", type: "button", onclick: function () { decide(true); } }, f.object_type === "gig" ? "It is fine" : "It is fine: deliver it"),
            h("button", { class: "danger small", type: "button", onclick: function () { decide(false); } }, f.object_type === "gig" ? "Pause the gig" : "Do not deliver"))));
      });
      var list = h("div", { class: "card" }, h("h2", { text: "Gigs (" + d.gigs.length + ")" }), h("p", { class: "small muted", text: "Open and paused gigs, and gigs changed in the last 30 days. Switches: " + swText }));
      if (!d.gigs.length) list.appendChild(h("p", { class: "muted", text: "No gigs yet." }));
      else list.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack" },
        h("thead", null, h("tr", null, ["Gig", "Firm", "Status", "Budget", "Proposals", "Matches", "Held", ""].map(function (t) { return h("th", { text: t }); }))),
        h("tbody", null, d.gigs.map(function (g) {
          var paused = g.paused_by_team;
          return h("tr", null, h("td", { "data-label": "Gig" }, h("b", { text: g.title }), h("div", { class: "small muted", text: "by " + g.by + (g.closes_at ? ", closes " + D.dateTime(g.closes_at) : "") })),
            h("td", { "data-label": "Firm", text: g.firm }), h("td", { "data-label": "Status" }, h("span", { class: "badge " + (g.status === "open" ? "ready" : g.status === "paused" ? "held" : "C"), text: GIG_WORDS[g.status] || g.status }), paused && g.pause_reason ? h("div", { class: "small muted", text: g.pause_reason }) : null),
            h("td", { "data-label": "Budget", text: D.money(g.budget_min_cents) + " to " + D.money(g.budget_max_cents) }), h("td", { "data-label": "Proposals", text: String(g.proposals) }),
            h("td", { "data-label": "Matches", text: String(g.matches) }), h("td", { "data-label": "Held", text: String(g.flags) }),
            h("td", null, g.status === "open" || g.status === "paused" ? h("button", { class: "ghost small", type: "button", onclick: function () {
              var why = paused ? "" : prompt("Why pause \"" + g.title + "\"? The attorney is told.");
              if (!paused && why === null) return;
              api.post("/admin/gigs/pause", { id: g.id, pause: !paused, reason: why || "" }).then(function (x) { if (!x.data.ok) throw new Error(x.data.reason); ok(paused ? "Open again" : "Paused"); gigsTab(); }).catch(fail);
            } }, paused ? "Resume" : "Pause") : null));
        })))));
      var plans = h("div", { class: "card" }, h("h2", { text: "Proposals sent this month, by plan" }),
        d.proposals_by_plan.length ? h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, ["Plan", "Proposals", "Freelancers"].map(function (t) { return h("th", { text: t }); }))),
          h("tbody", null, d.proposals_by_plan.map(function (x) { return h("tr", null, h("td", { text: planName(x.plan) }), h("td", { text: String(x.sent) }), h("td", { text: String(x.senders) })); })))) : h("p", { class: "muted", text: "None yet this month." }));
      body(h("div", null, pageHead("Gigs", "gigs"), flags, list, plans));
    }).catch(fail);
  }

  // ---------- Tech catalog (Step 4): upload a CSV, preview what changes, confirm; pause one tool; history ----------
  // ---------- Security: questions from the /security page, Confidential materials counts, dispute reviews ----------
  // Agencies (Step 7d): the one-time business name and state check, and a hand-raised seat limit for one agency
  // ---------- Step 7c: monthly recurring engagements (renewals due, failed and paused, cancellations, the emergency stop) ----------
  function recurringTab() {
    var el = h("div", { class: "card" }, h("h2", { text: "Recurring" }), h("p", { class: "muted", text: "Loading..." }));
    body(el);
    api.get("/admin/monthly").then(function (r) {
      var d = r.data || r;
      D.clear(el);
      el.appendChild(h("h2", { text: "Recurring" }));
      el.appendChild(h("p", { class: "small muted", text: "Monthly engagements: renewals due, failed and paused ones, and cancellations. Renewals run every hour; each month is charged once, on its billing day, with the saved payment method." }));
      el.appendChild(h("div", { class: "row", style: "margin:6px 0" },
        h("span", { class: "badge " + (d.stopped ? "bad" : "ready"), text: d.stopped ? "Renewal charges are stopped" : "Renewal charges are running" }),
        h("button", { class: d.stopped ? "blue small" : "danger small", type: "button", onclick: function () {
          api.post("/admin/monthly/stop", { on: !d.stopped }).then(function (x) { if (!(x.data || x).ok) throw new Error("not saved"); ok(d.stopped ? "Renewal charges run again" : "Renewal charges stopped. Reminders still go out; nothing is charged."); recurringTab(); }).catch(fail);
        } }, d.stopped ? "Start renewal charges again" : "Emergency stop: no renewal charges")));
      var list = d.engagements || [];
      if (!list.length) { el.appendChild(h("p", { class: "muted", text: "No monthly engagements yet." })); return; }
      var words = { setup: "Not started", active: "Running", paused: "Paused: payment failed", ended: "Ended" };
      list.forEach(function (x) {
        el.appendChild(h("div", { style: "border-top:1px solid var(--line);padding:8px 0" },
          h("div", { class: "row" }, h("b", { class: "grow", text: x.title }), h("span", { class: "badge " + (x.status === "paused" ? "bad" : x.status === "active" ? "ready" : "C"), text: words[x.status] || x.status })),
          h("p", { class: "small", style: "margin:4px 0", text: x.attorney + " hires " + x.freelancer + " | " + D.money(x.price_cents) + " a month | months paid: " + x.months_paid +
            (x.next_bill_on ? " | next charge " + D.date(x.next_bill_on) : "") + (x.failed_on ? " | failed " + D.date(x.failed_on) : "") + (x.cancel_effective ? " | canceled, ends " + D.date(x.cancel_effective) : "") + (x.ended_reason ? " | ended: " + x.ended_reason : "") }),
          d.staging && (x.status === "active" || x.status === "paused") ? h("button", { class: "ghost small", type: "button", onclick: function () {
            api.post("/admin/monthly/run-now", { agreement_id: x.agreement_id }).then(function (y) { var z = y.data || y; if (z.ok === false) throw new Error(z.reason); ok("Renewal run: " + JSON.stringify(z.run || {})); recurringTab(); }).catch(fail);
          } }, "Run the renewal now (test site)") : null));
      });
    }).catch(fail);
    // Step 7c part 2: standing arrangements and their spend this month
    var st = h("div", { class: "card", id: "admin-standing" }, h("h2", { text: "Standing arrangements" }), h("p", { class: "muted", text: "Loading..." }));
    mainEl.appendChild(st);
    api.get("/admin/standing").then(function (r) {
      var d = r.data || r;
      D.clear(st);
      st.appendChild(h("h2", { text: "Standing arrangements" }));
      st.appendChild(h("p", { class: "small muted", text: "Limited automatic repeat hiring. Each one names a price per job, a monthly cap, the most jobs open at once and an end date. Off on Live until counsel approves (switch auto_repeat_hiring)." }));
      var list = d.arrangements || [];
      if (!list.length) { st.appendChild(h("p", { class: "muted", text: "No standing arrangements yet." })); return; }
      list.forEach(function (x) {
        st.appendChild(h("div", { style: "border-top:1px solid var(--line);padding:8px 0" }, h("div", { class: "row" }, h("b", { class: "grow", text: x.firm + " hires " + x.freelancer }), h("span", { class: "badge " + (x.status === "active" ? "ready" : x.status === "needs_review" ? "bad" : "C"), text: x.status })),
          h("p", { class: "small", style: "margin:4px 0", text: D.money(x.price_cents) + " per job | spend this month " + D.money(x.spend_cents) + " of " + D.money(x.cap_cents) + " | " + x.open + " of " + x.max_open + " open | jobs " + x.hires + ", declined " + x.declined + " | until " + D.date(x.end_on) })));
      });
    }).catch(fail);
  }

  // Step 9: the Pro trial check (docs/briefs/step-9-pro-trial-downgrade.md). The mode, a run on demand, the run log and
  // every member the last 3 runs would change (Dry run) or changed (Live). Dry run changes nothing in BD or by email.
  var TRIAL_ACTION = { track: "Start tracking the trial", remind: "Send the \"Your Pro trial ends soon\" email", convert: "Mark converted", downgrade: "Move to Free", restore: "Bring back hidden content", error: "Could not check" };
  var TRIAL_WHY = { new_pro_signup: "New signup on Pro", ends_soon: "Trial ends soon (the reminder setting)", paid_pro: "Paid Pro invoice", paid_plus: "Paid Plus invoice", upgraded_to_agency: "Upgraded to Agency Business",
    trial_ended_unpaid: "Trial ended, Pro invoice not paid", plus_unpaid_at_trial_end: "Trial ended, moved to Plus but the Plus invoice is not paid", finishing_downgrade: "Finishing a downgrade that stopped halfway",
    upgraded_after_downgrade: "Upgraded after the downgrade", read_failed: "BD could not be read" };
  var TRIAL_HOW = { daily: "Daily", manual: "Run now", login: "At sign-in" };
  // Plain words for why a run stopped (functionality test 2026-11-08: the code name showed)
  function TRIAL_STOP(e) {
    e = String(e || "");
    if (e.indexOf("bd_trial_api_not_confirmed") >= 0) return "BD is not connected yet, so nothing was checked. The run is in the list below.";
    if (e.indexOf("bd_permission_needed") >= 0) return "BD refused the check: Dela AI's BD API key needs more permissions (Users, User Metadata, Single Image Posts). The run is in the list below.";
    if (e === "another_check_running") return "Another check is running. Try again in a few minutes.";
    return "The check stopped: " + e;
  }
  function trialsTab() {
    var el = h("div", { class: "card", id: "admin-trials" }, h("h2", { text: "Pro trial check" }), h("p", { class: "muted", text: "Loading..." }));
    body(el);
    api.get("/admin/trial").then(function (r) {
      var d = r.data || r, cfg = d.settings || {}, live = cfg.mode === "live", runs = d.runs || [];
      D.clear(el);
      el.appendChild(h("h2", { text: "Pro trial check" }));
      // The rule in words, from the settings (AI review 0.10.0, payments 6)
      var pl = cfg.plans || {}, hour = Number(cfg.run_hour), at = hour === 0 ? "12:00 AM" : hour < 12 ? hour + ":00 AM" : hour === 12 ? "12:00 PM" : (hour - 12) + ":00 PM";
      el.appendChild(h("p", { class: "small muted", text: "Every day at " + at + " Pacific, Dela AI checks freelancers on plans " + (pl.trial || []).join(" or ") + " whose trial is active. An unpaid trial moves to Free (" + pl.free + "); a paid invoice for the plan they are on marks them converted. Plans " + (pl.never || []).join(", ") + " are never changed (the attorney and lifetime plans). Dry run lists what it would do and changes nothing." }));
      // Only the latest run says whether BD is connected now; an older run from before the connection does not count (2026-11-08)
      var notConnected = !!runs[0] && String(runs[0].error || "").indexOf("bd_trial_api_not_confirmed") >= 0;
      el.appendChild(h("div", { class: "row", style: "flex-wrap:wrap;gap:8px;margin:6px 0" },
        h("span", { class: "badge " + (cfg.on ? "ready" : "C"), text: cfg.on ? "Daily check: on" : "Daily check: off (switch bd_trial_downgrade)" }),
        h("span", { class: "badge " + (live ? "bad" : "ready"), id: "trial-mode", text: "Trial downgrade mode: " + (live ? "Live" : "Dry run") + (live && !cfg.on ? " (lists only while the daily check is off)" : "") }),
        notConnected ? h("span", { class: "badge held", text: "BD not connected yet: waiting for the BD check" }) : null));
      var runBtn = h("button", { class: "blue small", type: "button" }, live ? "Run the check now (Live: changes BD)" : "Run the check now (Dry run)");
      runBtn.addEventListener("click", function () {
        if (live && !confirm("Live mode: this moves unpaid trial members to Free in BD and emails them. Run it now?")) return;
        runBtn.disabled = true;
        api.post("/admin/trial/run", {}).then(function (x) { var y = x.data || x; ok(y.error ? TRIAL_STOP(y.error) : "Checked " + y.checked + (y.checked === 1 ? " member." : " members.")); trialsTab(); }).catch(function (e) { runBtn.disabled = false; fail(e); });
      });
      var modeBtn = h("button", { class: live ? "ghost small" : "danger small", type: "button" }, live ? "Switch to Dry run" : "Switch to Live");
      modeBtn.addEventListener("click", function () {
        if (!live && !confirm("Switch the trial check to Live? From the next run it changes plans in BD, cancels unpaid trial invoices and sends the trial emails. Do this only after 3 clean dry-run days.")) return;
        api.post("/admin/settings", { key: "trial.downgrade_mode", value: live ? "dry_run" : "live", status: "C", reason: "Changed in the Trials page" }).then(function (x) { var y = x.data || x; if (y.ok === false) throw new Error(y.reason || "not saved"); ok(live ? "Dry run: the check lists and changes nothing." : "Live: the next run changes BD."); trialsTab(); }).catch(fail);
      });
      el.appendChild(h("div", { class: "row", style: "flex-wrap:wrap;gap:8px" }, runBtn, modeBtn));
      el.appendChild(h("h3", { text: "Runs" }));
      if (!runs.length) el.appendChild(h("p", { class: "muted", text: "No runs yet." }));
      else el.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack", style: "width:100%" },
        h("thead", null, h("tr", null, ["Started", "How", "Mode", "Members checked", "What it found", "Problem"].map(function (t) { return h("th", { scope: "col", text: t }); }))),
        h("tbody", null, runs.map(function (x) {
          var c = x.counts || {}, keys = Object.keys(c);
          return h("tr", null, h("td", { "data-label": "Started", text: D.dateTime ? D.dateTime(x.started_at) : new Date(x.started_at).toLocaleString() }), h("td", { "data-label": "How", text: TRIAL_HOW[x.trigger] || x.trigger }),
            h("td", { "data-label": "Mode", text: x.mode === "live" ? "Live" : "Dry run" }), h("td", { "data-label": "Members checked", text: String(x.checked) }),
            h("td", { "data-label": "What it found", text: keys.length ? keys.map(function (k) { return c[k] + " " + (TRIAL_ACTION[k] || k).toLowerCase(); }).join("; ") : "Nothing to do" }),
            h("td", { "data-label": "Problem", text: x.error ? (x.error.indexOf("bd_trial_api_not_confirmed") >= 0 ? "BD not connected yet" : x.error.indexOf("bd_permission_needed") >= 0 ? "Dela AI's BD key needs more permissions" : x.error) : "" }));
        })))));
      var ev = d.events || [];
      el.appendChild(h("h3", { text: "Members in the last 3 runs" }));
      if (!ev.length) { el.appendChild(h("p", { class: "muted", text: "No member to change in the last 3 runs." })); return; }
      el.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack", style: "width:100%", id: "trial-members" },
        h("thead", null, h("tr", null, ["Member", "BD user ID", "Plan", "What", "Why", "Trial ends", "Invoice", "Result"].map(function (t) { return h("th", { scope: "col", text: t }); }))),
        h("tbody", null, ev.map(function (x) {
          var dry = x.mode !== "live";
          return h("tr", null, h("td", { "data-label": "Member", text: x.name }), h("td", { "data-label": "BD user ID", text: String(x.bd_user_id) }), h("td", { "data-label": "Plan", text: String(x.plan_id || "") }),
            h("td", { "data-label": "What" }, h("span", { text: (dry ? "Would: " : "") + (TRIAL_ACTION[x.action] || x.action) }), x.next_step ? h("div", { class: "small muted", style: "margin-top:4px", text: x.next_step }) : null), h("td", { "data-label": "Why", text: TRIAL_WHY[x.reason] || x.reason }),
            h("td", { "data-label": "Trial ends", text: x.trial_ends_at ? D.date(x.trial_ends_at) : "" }), h("td", { "data-label": "Invoice", text: { paid: "Paid", unpaid: "Unpaid", none: "None" }[x.invoice_status] || x.invoice_status }),
            h("td", { "data-label": "Result" }, h("span", { text: dry ? "Listed only" : x.done ? "Done" : "Not finished: " + x.error }),
              x.manual ? h("div", { class: "small", style: "margin-top:4px;font-weight:700", text: "To do in BD admin: " + x.manual }) : null));
        })))));
    }).catch(fail);
  }

  // Step 9b: every attorney's plan, usage and AI cost this month; Resync plan from BD; bonus credits with a note
  function usageTab() {
    var el = h("div", { class: "card" }, h("h2", { text: "Usage" }), h("p", { class: "muted", text: "Loading..." }));
    body(el);
    api.get("/admin/usage").then(function (r) {
      var d = r.data || r;
      D.clear(el);
      el.appendChild(h("h2", { text: "Usage" }));
      el.appendChild(h("p", { class: "small muted", text: "Attorneys' saved documents, Dela AI actions this month (weighted AI credits on Lawfecta's AI) and storage. AI cost is worked out from the provider prices in Settings (ai.price_cents_per_mtok). Anyone above " + D.money(d.flag_cents) + " this month is flagged. Blocking at 100% follows the switch usage_limits_enforced, now: " + (d.enforced_switch || "off") + "." }));
      var list = d.attorneys || [];
      if (!list.length) { el.appendChild(h("p", { class: "muted", text: "No attorneys yet." })); return; }
      function frac(u, l) { return l === null || l === undefined ? u + " (no limit)" : u + " of " + l; }
      function mb(b) { return b === null || b === undefined ? "" : (b >= 1073741824 ? (Math.round(b / 107374182.4) / 10) + " GB" : Math.round(b / 1048576) + " MB"); }
      el.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack", style: "width:100%" },
        h("thead", null, h("tr", null, ["Attorney", "Plan", "Documents", "Dela AI actions", "Storage", "AI cost this month", ""].map(function (t) { return h("th", { text: t }); }))),
        h("tbody", null, list.map(function (x) {
          var flagged = Number(x.ai_cost_cents) > d.flag_cents;
          var amt = h("input", { type: "number", min: "1", max: "100000", step: "1", "aria-label": "Bonus actions for " + x.name, style: "width:90px" });
          var note = h("input", { "aria-label": "Note for the bonus for " + x.name, placeholder: "Why (required)", style: "width:160px" });
          return h("tr", null,
            h("td", { "data-label": "Attorney" }, h("b", { text: x.name }), h("div", { class: "small muted", text: (x.email || "") + " | BD " + x.bd_member_id })),
            h("td", { "data-label": "Plan", text: x.plan + (x.plan_source === "staff_grant" ? " (set by the team)" : "") }),
            h("td", { "data-label": "Documents", text: frac(x.playbooks, x.playbooks_limit) }),
            h("td", { "data-label": "Dela AI actions", text: frac(x.actions, x.actions_limit) + (x.bonus ? " (includes " + x.bonus + " bonus)" : "") + (x.shared_with ? ", shared with " + x.shared_with : "") }),
            h("td", { "data-label": "Storage", text: mb(x.storage_bytes) + (x.storage_limit_bytes ? " of " + mb(x.storage_limit_bytes) : "") }),
            h("td", { "data-label": "AI cost this month" }, h("span", { class: flagged ? "badge bad" : "", text: D.money(Math.round(Number(x.ai_cost_cents) || 0)) + (flagged ? " over " + D.money(d.flag_cents) : "") })),
            h("td", null, h("div", { class: "row", style: "flex-wrap:wrap;gap:6px" },
              h("button", { class: "ghost small", type: "button", onclick: function () {
                api.post("/admin/usage/resync", { person_id: x.person_id }).then(function (y) { var z = y.data || y; if (z.ok === false) throw new Error(z.reason); ok(z.changed ? "Plan updated: " + z.from + " to " + z.to : "The plan is up to date."); usageTab(); }).catch(fail);
              } }, "Resync plan"),
              amt, note, (function () {
                // One request ID per form, and the button waits for the answer, so a double click adds the bonus once
                // (AI review 0.9.0, payments 2)
                var req = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "b" + Date.now() + Math.random().toString(36).slice(2);
                var go = h("button", { class: "ghost small", type: "button" }, "Grant bonus actions");
                // A changed amount or note is a new request (AI review 0.9.1, payments 1)
                [amt, note].forEach(function (el) { el.addEventListener("input", function () { req = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "b" + Date.now() + Math.random().toString(36).slice(2); }); });
                go.addEventListener("click", function () {
                  if (go.disabled) return;
                  go.disabled = true;
                  api.post("/admin/usage/bonus", { person_id: x.person_id, amount: Number(amt.value), note: note.value, request_id: req }).then(function (y) {
                    var z = y.data || y; if (z.ok === false) throw new Error(z.reason); ok("Bonus actions added for this month."); usageTab();
                  }).catch(function (e) { go.disabled = false; fail(e); });
                });
                return go;
              })())));
        })))));
    }).catch(fail);
  }

  function agenciesTab() {
    var el = h("div", { class: "card" }, h("h2", { text: "Agencies" }), h("p", { class: "muted", text: "Loading..." }));
    body(h("div", null, pageGuide("agencies"), el));
    api.get("/admin/agencies").then(function (r) {
      var d = r.data || r;
      D.clear(el);
      el.appendChild(h("h2", { text: "Agencies" }));
      var sw = d.switches || {};
      el.appendChild(h("p", { class: "small muted", text: "A Business freelancer becomes an agency. Check each agency's business name and state once. Switches: " +
        Object.keys(sw).sort().map(function (k) { return k + " " + sw[k]; }).join(", ") + "." }));
      if (!(d.agencies || []).length) { el.appendChild(h("p", { class: "muted", text: "No agencies yet." })); return; }
      (d.agencies || []).forEach(function (g) {
        var note = h("input", { "aria-label": "Note for " + g.name, placeholder: "Note (shown to the owner if the details need a change)", maxlength: "300", style: "min-width:260px" });
        var seats = h("input", { type: "number", min: "1", max: "500", "aria-label": "Seat limit for " + g.name, style: "width:90px", value: g.seats && g.seats.override ? String(g.seats.limit) : "" });
        var st = g.seats || {};
        el.appendChild(h("div", { style: "border-top:1px solid var(--line);padding:10px 0", "data-item": g.org_id },
          h("div", { class: "row" }, h("b", { class: "grow", text: g.name }), h("span", { class: "badge " + (g.checked ? "ready" : "C"), text: g.checked ? "Checked " + D.date(g.checked_at) : "Not checked yet" })),
          h("p", { class: "small", style: "margin:4px 0", text: "Business name: " + (g.business_name || "not given") + " | State: " + (g.business_state || "not given") + " | Owner: " + g.owner + " (" + (g.owner_email || "") + ")" +
            " | " + (g.active ? "Active" : "Not active (owner is not on Business)") + " | Seats: " + (st.used || 0) + " of " + (st.limit || 0) + " | Engagements: " + (g.engagements || 0) }),
          g.note ? h("p", { class: "small muted", text: "Last note: " + g.note }) : null,
          h("div", { class: "row", style: "flex-wrap:wrap" }, note,
            h("button", { class: "blue small", type: "button", onclick: function () { api.post("/admin/agencies/check", { org_id: g.org_id, ok: true, note: note.value }).then(done("Checked. The owner was told.")).catch(fail); } }, "Business details are right"),
            h("button", { class: "ghost small", type: "button", onclick: function () {
              if (!note.value.trim()) { D.toast(app, "Write a note saying what to change.", true); return; }
              api.post("/admin/agencies/check", { org_id: g.org_id, ok: false, note: note.value }).then(done("Sent. The owner was asked to change the details.")).catch(fail);
            } }, "Ask for a change")),
          h("div", { class: "row", style: "flex-wrap:wrap;margin-top:6px" }, h("span", { class: "small", text: "Seat limit for this agency (empty for the plan's limit):" }), seats,
            h("button", { class: "ghost small", type: "button", onclick: function () {
              var v = seats.value.trim();
              api.post("/admin/agencies/seats", { org_id: g.org_id, limit: v === "" ? null : Number(v) }).then(done(v === "" ? "Back to the plan's seat limit" : "Seat limit set to " + v)).catch(fail);
            } }, "Save seat limit"))));
      });
    }).catch(function (e) { D.clear(el); el.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
    function done(msg) { return function (x) { var p = x.data || x; if (p && p.ok === false) { fail({ message: p.reason }); return; } ok(msg); agenciesTab(); }; }
    // Every agency bench and its split (members see only their own; the attorney never sees a split)
    var bc = h("div", { class: "card" }, h("h2", { text: "Agency benches and splits" }), h("p", { class: "muted", text: "Loading..." }));
    if (el.parentNode) el.parentNode.appendChild(bc);
    api.get("/admin/agencies/bench").then(function (r) {
      var d = r.data || r, pc = function (b) { var n = b / 100; return (n % 1 === 0 ? String(n) : n.toFixed(1)) + "%"; };
      D.clear(bc);
      bc.appendChild(h("h2", { text: "Agency benches and splits" }));
      bc.appendChild(h("p", { class: "small muted", text: "The split is private between the agency and the freelancer. The agency pays the freelancer platform fee from its share." }));
      if (!(d.bench || []).length) { bc.appendChild(h("p", { class: "muted", text: "No benches yet." })); return; }
      (d.bench || []).forEach(function (b) {
        bc.appendChild(h("div", { class: "small", style: "border-top:1px solid var(--line);padding:6px 0", text: b.agency + " | " + b.name + " (" + (b.email || "") + ") | " + b.status +
          (b.split ? " | split " + pc(b.split.agency_bps) + " agency / " + pc(10000 - b.split.agency_bps) + " freelancer (version " + b.split.version + ")" : " | not signed by both yet") +
          (b.waiting ? " | proposed " + pc(b.waiting.agency_bps) + " agency, waiting for " + (b.waiting.agency_signed ? "the freelancer" : "the agency") : "") + (b.inactive ? " | Inactive: Free plan" : "") }));
      });
    }).catch(function (e) { D.clear(bc); bc.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
    // Every milestone an agency gave to a bench member, with the split for that job
    var ac = h("div", { class: "card" }, h("h2", { text: "Bench assignments" }), h("p", { class: "muted", text: "Loading..." }));
    if (el.parentNode) el.parentNode.appendChild(ac);
    api.get("/admin/agencies/assignments").then(function (r) {
      var d = r.data || r, pc = function (b) { var n = b / 100; return (n % 1 === 0 ? String(n) : n.toFixed(1)) + "%"; };
      D.clear(ac);
      ac.appendChild(h("h2", { text: "Bench assignments" }));
      if (!(d.assignments || []).length) { ac.appendChild(h("p", { class: "muted", text: "None yet." })); return; }
      (d.assignments || []).forEach(function (x) {
        ac.appendChild(h("div", { class: "small", style: "border-top:1px solid var(--line);padding:6px 0", text: x.agency + " | " + x.job + ", milestone " + x.seq + " | " + x.name + " | split " + pc(x.agency_bps) + " agency / " + pc(10000 - x.agency_bps) + " | " + x.status + " | milestone " + x.milestone_status }));
      });
    }).catch(function (e) { D.clear(ac); ac.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
  }
  // ---------- Step 65: Site code (Stacey 2026-11-20): code added to DELA's member pages in three places ----------
  var CODE_SLOTS = { head: ["Header code", "Added inside the page's head, on every Dela AI page a member opens. Use it for analytics, tag managers, fonts and meta tags.", "For example a script tag from your analytics tool"],
    footer: ["Footer code", "Added at the page's footer, under the page content. Use it for something people see at the bottom of the page: a notice, a badge, a line of links.", "For example a line of text or links in HTML"],
    body_end: ["Before the closing body tag", "Added as the last thing on the page, right before the closing body tag. Use it for chat bubbles and scripts that must load after the page.", "For example a chat widget's script tag"] };
  function siteCodeTab() {
    api.get("/admin/site-code").then(check).then(function (v) {
      var cards = v.slots.map(function (s) {
        var info = CODE_SLOTS[s.slot];
        var ta = h("textarea", { id: "code-" + s.slot, "aria-label": info[0], spellcheck: "false", placeholder: info[2], disabled: !v.owner, style: "width:100%;min-height:150px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px" });
        ta.value = s.code;
        var on = h("input", { type: "checkbox", id: "code-on-" + s.slot, checked: s.enabled, disabled: !v.owner });
        var count = h("span", { class: "small muted" });
        var note = h("p", { role: "status", class: "small", style: "margin:6px 0 0" });
        var tally = function () { count.textContent = ta.value.length + " of " + v.max + " characters"; };
        ta.addEventListener("input", tally); tally();
        var save = function (body, done) {
          note.textContent = "Saving...";
          api.post("/admin/site-code", body).then(check).then(function (r) { siteCodeTab(); ok(r.duplicate ? "Nothing changed" : done); }).catch(function (e) {
            note.textContent = e.message === "too_long" ? "This is longer than " + v.max + " characters. Shorten it, or load the code from a file with one script tag." : D.errorText(e.message);
          });
        };
        return h("div", { class: "card", id: "code-card-" + s.slot }, h("h2", { text: info[0] }), h("p", { class: "muted small", style: "margin-top:0", text: info[1] }), ta,
          h("div", { class: "row", style: "flex-wrap:wrap;margin-top:6px" }, h("label", { style: "display:flex;gap:6px;align-items:center;font-weight:400" }, on, h("span", { text: "On (turn off to stop using this code without deleting it)" })), h("span", { class: "grow" }), count),
          ownerOnly(h("div", { class: "row", style: "margin-top:8px" }, h("button", { type: "button", id: "code-save-" + s.slot, onclick: function () { save({ slot: s.slot, code: ta.value, enabled: on.checked }, on.checked && ta.value.trim() ? "Saved. Members get it at their next page load." : "Saved. This place adds nothing now."); } }, "Save " + info[0].toLowerCase()))),
          note,
          h("p", { class: "small muted", style: "margin-bottom:0", text: s.updated_at ? "Last saved " + D.dateTime(s.updated_at) + (s.updated_by ? " by " + s.updated_by : "") + (s.enabled ? "" : ". Off now.") : "Nothing saved yet." }),
          s.history.length > 1 ? h("details", { style: "margin-top:6px" }, h("summary", { class: "small", text: "Earlier versions" }), h("ul", { class: "small", style: "margin:6px 0 0;padding-left:18px" }, s.history.slice(1).map(function (x) {
            return h("li", null, D.dateTime(x.saved_at) + (x.by ? ", " + x.by : "") + ", " + x.chars + " characters" + (x.enabled ? "" : ", off") + " ",
              ownerOnly(h("button", { class: "ghost small", type: "button", onclick: function () { save({ slot: s.slot, restore: x.id, enabled: on.checked }, "The earlier version is back in use"); } }, "Put back")));
          }))) : null);
      });
      body(h("div", null, pageHead("Site code", "code"),
        h("div", { class: "notice", role: "note" }, h("b", { text: "This code runs for every member on every Dela AI page. " }),
          "Paste only code from a service you trust. Never paste a password or a secret key here: members' browsers can read everything on this page's code. It is not added to the admin area. For the rest of the website (the home page, the login page, public profiles), use the website's own settings."),
        v.owner ? null : h("p", { class: "muted", text: "Only the owner can change this." }), cards));
    }).catch(fail);
  }

  function securityTab() {
    var el = h("div");
    var msgs = h("div", { class: "card" }, h("h2", { text: "Security questions from the website" }), h("p", { class: "muted", text: "Loading..." }));
    var conf = h("div", { class: "card" }, h("h2", { text: "Confidential materials" }), h("p", { class: "muted", text: "Loading..." }));
    el.appendChild(msgs); el.appendChild(conf);
    body(el);
    api.get("/admin/security").then(function (r) {
      var d = r.data || r;
      D.clear(msgs);
      msgs.appendChild(h("h2", { text: "Security questions from the website (" + (d.open || 0) + " open)" }));
      msgs.appendChild(h("p", { class: "small muted", text: "Sent from the contact form on the /security page. Each one is also emailed to the team. Reply from your own email." }));
      if (!(d.messages || []).length) msgs.appendChild(h("p", { class: "muted", text: "None yet." }));
      (d.messages || []).forEach(function (m) {
        msgs.appendChild(h("div", { style: "border-top:1px solid var(--line);padding:8px 0" },
          h("div", { class: "row" }, h("b", { class: "grow", text: (m.name || "No name") + " (" + m.email + ")" + (m.topic ? ": " + m.topic : "") }), h("span", { class: "small muted", text: D.dateTime(m.at) })),
          h("p", { style: "white-space:pre-wrap;margin:4px 0", text: m.message }),
          m.handled ? h("span", { class: "badge ready", text: "Handled" }) : h("button", { class: "ghost small", type: "button", onclick: function () {
            api.post("/admin/security/handled", { id: m.id }).then(function () { ok("Marked as handled"); securityTab(); }).catch(fail);
          } }, "Mark as handled")));
      });
    }).catch(function (e) { D.clear(msgs); msgs.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
    api.get("/admin/confidential").then(function (r) {
      var d = r.data || r;
      D.clear(conf);
      conf.appendChild(h("h2", { text: "Confidential materials" }));
      conf.appendChild(h("p", { class: "small muted", text: "Counts only. The team never sees file names, messages or links here. Switch: " + (d.switch || "off") + (d.paused ? ". Paused by the emergency stop." : ".") + " Virus scanner: " + (d.scanner === "none" ? "none (test site only)" : d.scanner) + "." }));
      var kv = [["Engagements with files", d.engagements], ["Files", d.files], ["Messages", d.messages], ["Storage used (MB)", Math.round((d.bytes || 0) / 104857.6) / 10],
        ["Files not virus scanned", d.not_scanned], ["Uploads refused, last 30 days", d.refused_30d], ["Files due for deletion in 7 days", d.deletions_due_7d], ["Files deleted, last 30 days", d.deleted_30d],
        ["Secure links open", d.links_open], ["Links expired, last 30 days", d.links_expired_30d], ["Jobs marked sensitive", d.sensitive_jobs]];
      conf.appendChild(h("div", { class: "kv" }, kv.map(function (x) { return h("div", null, x[0], h("b", { text: String(x[1] || 0) })); })));
      conf.appendChild(h("h3", { text: "Disputes asking to open the materials" }));
      conf.appendChild(h("p", { class: "small muted", text: "A reviewer may open the materials only when both people agreed in Dela AI. Every open is logged and shown to both people." }));
      if (!(d.reviews || []).length) conf.appendChild(h("p", { class: "muted", text: "None open." }));
      (d.reviews || []).forEach(function (rv) {
        var area = h("div");
        conf.appendChild(h("div", { class: "row" }, h("span", { class: "grow", text: "Dispute on engagement " + String(rv.agreement_id).slice(0, 8) + ": " + rv.agreed + " of 2 agreed" }),
          rv.agreed >= 2 ? h("button", { class: "ghost small", type: "button", onclick: function () { reviewerView(area, rv.agreement_id); } }, "Open the materials") : null));
        conf.appendChild(area);
      });
    }).catch(function (e) { D.clear(conf); conf.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
  }
  function reviewerView(area, agreementId) {
    D.clear(area);
    api.get("/admin/confidential/review?agreement=" + agreementId).then(function (r) {
      var d = r.data || r;
      if (!d.ok) { area.appendChild(h("p", { class: "notice", text: d.reason === "both_must_agree" ? "Both people must agree first." : D.errorText(d.reason) })); return; }
      area.appendChild(h("p", { class: "small notice", text: "Logged: both people see that a Lawfecta reviewer opened these materials." }));
      d.files.forEach(function (f) {
        area.appendChild(h("div", { class: "row" }, h("span", { class: "grow", text: f.name + " (" + f.by + ", " + D.date(f.at) + ")" }), h("button", { class: "ghost small", type: "button", onclick: function () {
          // The tab opens during the click (pop-up blockers allow it); a file shown from memory is released a minute later
          D.openTab(function () { return api.post("/admin/confidential/open", { agreement_id: agreementId, file_id: f.id }).then(function (x) {
            var p = x.data || x;
            if (!p.ok) throw { message: p.reason };
            if (p.kind === "download") return p.url;
            var blob = new Blob([Uint8Array.from(atob(p.b64), function (c) { return c.charCodeAt(0); })], { type: p.kind === "pdf" ? "application/pdf" : "image/" + (p.ext === "png" ? "png" : "jpeg") });
            return URL.createObjectURL(blob);
          }); }, fail);
        } }, "Open")));
      });
      if (d.messages.length) area.appendChild(h("h3", { text: "Messages" }));
      d.messages.forEach(function (m) { area.appendChild(h("p", { class: "small", style: "white-space:pre-wrap", text: m.by + ", " + D.dateTime(m.at) + ": " + m.body })); });
    }).catch(fail);
  }

  function catalogTab() {
    api.get("/admin/catalog").then(function (r) {
      var d = r.data;
      var preview = h("div");
      var file = h("input", { type: "file", accept: ".csv,text/csv", "aria-label": "Tech catalog CSV" });
      var check = h("button", { class: "blue small", type: "button" }, "Check the file");
      check.addEventListener("click", function () {
        if (!file.files.length) { fail(new Error("Choose the CSV file first.")); return; }
        var f = file.files[0];
        check.disabled = true;
        f.text().then(function (text) {
          return api.post("/admin/catalog/preview", { file_name: f.name, text: text });
        }).then(function (x) {
          check.disabled = false;
          D.clear(preview);
          var p = x.data;
          if (p.reason === "catalog_problems") {
            preview.appendChild(h("div", { class: "notice bad" }, h("p", { style: "margin:0 0 6px", text: "Nothing was changed. Fix these in the spreadsheet, export it as CSV again, and check it again." }),
              h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, ["Row", "Column", "What to fix"].map(function (t) { return h("th", { text: t }); }))),
                h("tbody", null, p.problems.map(function (q) { return h("tr", null, h("td", { text: String(q.row) }), h("td", { text: q.column }), h("td", { text: q.problem })); }))))));
            return;
          }
          if (!p.ok) throw new Error(p.reason);
          var lines = [h("p", { style: "margin:0 0 6px", text: p.first_upload ? "This is the first catalog: " + p.rows + " tools will be added." : p.rows + " tools in the file: " + p.added + " new, " + p.changed + " changed, " + p.removed + " removed." })];
          if (p.added_names.length && !p.first_upload) lines.push(h("p", { class: "small", text: "New: " + p.added_names.join(", ") }));
          if (p.changed_tools.length) lines.push(h("p", { class: "small", text: "Changed: " + p.changed_tools.map(function (c) { return c.name + " (" + c.fields.join(", ") + ")"; }).join("; ") }));
          if (p.removed_names.length) lines.push(h("p", { class: "small", text: "Removed (Dela AI stops recommending them): " + p.removed_names.join(", ") }));
          var confirmBtn = h("button", { class: "blue small", type: "button" }, "Confirm and replace the catalog");
          confirmBtn.addEventListener("click", function () {
            confirmBtn.disabled = true;
            api.post("/admin/catalog/confirm", { version_id: p.version_id }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason); ok("The catalog is replaced"); catalogTab(); }).catch(function (e) { confirmBtn.disabled = false; fail(e); });
          });
          preview.appendChild(h("div", { class: "notice" }, lines, h("div", { class: "row" }, confirmBtn, h("button", { class: "ghost small", type: "button", onclick: function () { D.clear(preview); } }, "Cancel"))));
        }).catch(function (e) { check.disabled = false; fail(e); });
      });
      var up = h("div", { class: "card" }, titled("h2", "Upload a new catalog", "catalog"),
        h("p", { class: "small muted", text: "One CSV with every tool. Save it from Google Sheets (File, Download, Comma separated values) or Excel (Save as, CSV UTF-8). Nothing changes until you confirm. While a Google Sheet link is saved above, the next change in the sheet replaces an uploaded file, so change the sheet instead." }),
        h("div", { class: "row" }, file, check), preview);
      var on = { off: "Off", staff: "On for the Lawfecta Team", list: "On for the access list", everyone: "On for everyone" }[d.on_for] || d.on_for;
      var listCard = h("div", { class: "card" }, h("h2", { text: "Tools in the catalog now (" + d.tools.length + ")" }),
        h("p", { class: "small muted", text: "Dela AI recommends these to members: " + on + " (switch tech_catalog). Paused tools stay listed but are never recommended. A partner label never moves a tool up." }));
      if (!d.tools.length) listCard.appendChild(h("p", { class: "muted", text: "No catalog yet. Upload the first one above." }));
      else listCard.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack" },
        h("thead", null, h("tr", null, ["Tool", "Category", "Status", "Partner", "Last checked", ""].map(function (t) { return h("th", { text: t }); }))),
        h("tbody", null, d.tools.map(function (t) {
          var paused = t.status === "paused";
          return h("tr", null, h("td", { "data-label": "Tool" }, h("b", { text: t.name }), h("div", { class: "small muted", text: t.tool_id })), h("td", { "data-label": "Category", text: t.category }),
            h("td", { "data-label": "Status" }, h("span", { class: "badge " + (paused ? "held" : "ready"), text: paused ? "Paused" : "Active" })),
            h("td", { "data-label": "Partner", text: t.partner ? "Yes" : "No" }), h("td", { "data-label": "Last checked", text: t.last_reviewed || "" }),
            h("td", null, h("button", { class: "ghost small", type: "button", onclick: function () {
              var why = paused ? "" : prompt("Why pause " + t.name + "? (saved in the audit log)");
              if (!paused && why === null) return;
              api.post("/admin/catalog/pause", { tool_id: t.tool_id, pause: !paused, reason: why || "" }).then(function (y) { if (!y.data.ok) throw new Error(y.data.reason); ok(paused ? t.name + " is active again" : t.name + " is paused"); catalogTab(); }).catch(fail);
            } }, paused ? "Resume" : "Pause")));
        })))));
      var hist = h("div", { class: "card" }, h("h2", { text: "Earlier versions" }),
        d.versions.length ? h("div", { class: "scroll" }, h("table", { class: "stack" }, h("thead", null, h("tr", null, ["Uploaded", "By", "File", "Tools", "Changes", "State"].map(function (t) { return h("th", { text: t }); }))),
          h("tbody", null, d.versions.map(function (v) {
            return h("tr", null, h("td", { "data-label": "Uploaded", text: D.dateTime(v.created_at) }), h("td", { "data-label": "By", text: v.uploaded_by }), h("td", { "data-label": "File", text: v.file_name }),
              h("td", { "data-label": "Tools", text: String(v.rows) }), h("td", { "data-label": "Changes", text: v.added + " new, " + v.changed + " changed, " + v.removed + " removed" }),
              h("td", { "data-label": "State" }, h("span", { class: "badge " + (v.state === "active" ? "ready" : "C"), text: { active: "In use", replaced: "Replaced", preview: "Not confirmed" }[v.state] || v.state })));
          })))) : h("p", { class: "muted", text: "No uploads yet." }));
      var cats = h("div", { class: "card", id: "website-categories" }, h("h2", { text: "Website categories" }), h("p", { class: "muted", text: "Loading..." }));
      var helpCard = h("div", { class: "card", id: "tool-help" }, h("h2", { text: "Help addresses Dela AI reads" }), h("p", { class: "muted", text: "Loading..." }));
      var matCard = h("div", { class: "card", id: "tool-materials" }, h("h2", { text: "What Dela AI knows when a help site cannot be read" }), h("p", { class: "muted", text: "Loading..." }));
      var sheetCard = h("div", { class: "card", id: "catalog-sheet" }, h("h2", { text: "Google Sheet" }), h("p", { class: "muted", text: "Loading..." }));
      var sugCard = h("div", { class: "card", id: "catalog-suggestions" }, h("h2", { text: "Suggested by members" }), h("p", { class: "muted", text: "Loading..." }));
      body(h("div", null, pageHead("Tech catalog", "catalog"), pageGuide("catalog"), cats, sheetCard, up, listCard, sugCard, helpCard, matCard, hist));
      catalogSheetCards(sheetCard, sugCard);
      categoriesCard(cats);
      toolHelpCard(helpCard);
      toolMaterialsCard(matCard);
    }).catch(fail);
  }
  // The Tech catalog follows a Google Sheet (docs/briefs/catalog-sheet.md): the link, the last read in plain words,
  // a read that waits for the Team, "Download the current catalog", and the tools members suggested
  function catalogSheetCards(card, sugCard) {
    api.get("/admin/catalog/sheet").then(function (r) {
      var d = r.data || r;
      D.clear(card); D.clear(sugCard);
      card.appendChild(h("div", null, titled("h2", "Google Sheet", "catalog_sheet")));
      if (!d.ok) { card.appendChild(h("p", { class: "notice bad", text: D.errorText(d.reason || "server_error") })); return; }
      card.appendChild(h("p", { class: "small muted", text: "The Team keeps the catalog in a Google Sheet. Dela AI reads its Tools tab every " + d.sync_minutes + " minutes and when you click \"Read the sheet now\", with the same checks as an uploaded file. A sheet with a mistake changes nothing. A read that would remove more than " + d.max_removals + " tools waits for you." }));
      // The last read
      var when = d.read_at ? new Date(d.read_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
      var good = d.result === "no_change" || d.result === "updated";
      var status = h("div", { id: "sheet-status", class: "notice" + (d.result === "problems" || d.result === "unreachable" ? " bad" : "") });
      status.appendChild(h("p", { style: "margin:0", text: !d.url ? "No sheet link is saved. Dela AI does not read a sheet." : !d.result ? "Not read yet." : (good ? "Read " + when + ": " : "") + d.message + (good ? "" : " (" + when + ")") }));
      if (d.read_at) status.appendChild(h("p", { class: "small muted", style: "margin:4px 0 0", text: "Last read " + D.dateTime(d.read_at) + "." }));
      if (d.result === "problems" && d.detail && d.detail.problems && d.detail.problems.length) {
        status.appendChild(h("div", { class: "scroll" }, h("table", { id: "sheet-problems" }, h("thead", null, h("tr", null, ["Row", "Column", "What to fix"].map(function (t) { return h("th", { text: t }); }))),
          h("tbody", null, d.detail.problems.map(function (q) { return h("tr", null, h("td", { text: String(q.row) }), h("td", { text: q.column }), h("td", { text: q.problem })); })))));
      }
      if (d.result === "waiting" && d.waiting_version) {
        var yes = h("button", { class: "blue small", type: "button", id: "sheet-confirm" }, "Confirm and replace the catalog");
        var no = h("button", { class: "ghost small", type: "button", id: "sheet-cancel" }, "Cancel");
        var act = function (b, path, done) {
          b.addEventListener("click", function () {
            yes.disabled = true; no.disabled = true;
            api.post(path, { version_id: d.waiting_version }).then(function (y) { var q = y.data || y; if (!q.ok) throw new Error(q.reason); ok(done); catalogTab(); }).catch(function (e) { yes.disabled = false; no.disabled = false; fail(e); });
          });
        };
        act(yes, "/admin/catalog/sheet/confirm", "The catalog is replaced from the sheet");
        act(no, "/admin/catalog/sheet/cancel", "Cancelled. The catalog stays as it was until the sheet changes.");
        status.appendChild(h("div", { class: "row", style: "margin-top:8px" }, yes, no));
      }
      card.appendChild(status);
      var readBtn = h("button", { class: "blue small", type: "button", id: "sheet-read" }, "Read the sheet now");
      readBtn.disabled = !d.url;
      readBtn.addEventListener("click", function () {
        readBtn.disabled = true;
        api.post("/admin/catalog/sheet/read", {}).then(function (y) { var q = y.data || y; if (!q.ok) throw new Error(q.reason); ok(q.message || "Read"); catalogTab(); }).catch(function (e) { readBtn.disabled = false; fail(e); });
      });
      var dl = h("button", { class: "ghost small", type: "button", id: "catalog-download" }, "Download the current catalog");
      dl.addEventListener("click", function () {
        dl.disabled = true;
        api.get("/admin/catalog/export").then(function (y) {
          dl.disabled = false;
          var q = y.data || y;
          if (!q.ok) throw new Error(q.reason);
          var url = URL.createObjectURL(new Blob(["﻿" + q.csv], { type: "text/csv" })), a = h("a", { href: url, download: q.file_name });
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          ok("Downloaded " + q.rows + " tools");
        }).catch(function (e) { dl.disabled = false; fail(e); });
      });
      card.appendChild(h("div", { class: "row", style: "margin:10px 0;gap:8px;flex-wrap:wrap" }, readBtn, dl));
      // The two links: the owner saves them; the rest of the Team sees them
      var linkBox = function (which, label, value, hint) {
        var id = which === "sheet" ? "sheet-url" : "script-url";
        var box = h("input", { type: "url", id: id, maxlength: "500", value: value || "", style: "flex:1;min-width:240px" });
        var save = h("button", { class: "small", type: "button", id: id + "-save" }, "Save");
        save.addEventListener("click", function () {
          save.disabled = true;
          api.post("/admin/catalog/sheet/save", { which: which, url: box.value.trim() }).then(function (y) {
            var q = y.data || y;
            if (!q.ok) throw new Error(q.reason);
            ok(which === "sheet" ? (q.read && q.read.message ? "Saved. " + q.read.message : "Saved") : "Saved");
            catalogTab();
          }).catch(function (e) { save.disabled = false; fail(e); });
        });
        if (!isOwner) return h("div", { style: "margin:10px 0" }, h("p", { class: "small", style: "margin:0 0 4px", text: label }), h("p", { class: "small muted", style: "margin:0;word-break:break-all", text: value || "Not saved yet. Only the owner saves it." }));
        return h("div", { style: "margin:10px 0" }, h("label", { for: id, class: "small", style: "display:block;margin-bottom:4px", text: label }),
          h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, box, save), h("p", { class: "small muted", style: "margin:4px 0 0", text: hint }));
      };
      card.appendChild(linkBox("sheet", "Google Sheet link (published as CSV)", d.url,
        "In the sheet: File, Share, Publish to the web. Choose the Tools tab and \"Comma-separated values (.csv)\", click Publish, and paste the link here. Empty the box and click Save to stop reading the sheet."));
      card.appendChild(linkBox("script", "Apps Script web address", d.script_url,
        "For the tools members suggest: the web app address of the sheet's Apps Script (it ends in /exec). Empty: the suggestions are only listed on this page."));
      if (d.saved_by) card.appendChild(h("p", { class: "small muted", text: "Link saved by " + d.saved_by + (d.saved_at ? ", " + D.dateTime(d.saved_at) : "") + ". The catalog versions a read makes are in their name, with the file \"Google Sheet\"." }));

      // Suggested by members
      sugCard.appendChild(h("div", null, titled("h2", "Suggested by members (" + d.suggestions.length + ")", "catalog_suggest")));
      sugCard.appendChild(h("p", { class: "small muted", text: "Tools members added on \"What does your firm run on?\" or in their Profile that are not in the catalog. Only the number of firms is shown, never who. To add one, copy its row to the sheet's Tools tab and fill in the category and the other columns." }));
      sugCard.appendChild(h("p", { class: "small", id: "suggest-status", text: d.suggest_text }));
      if (!d.suggestions.length) sugCard.appendChild(h("p", { class: "muted", text: "No suggestions now." }));
      else sugCard.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack", id: "suggest-table" },
        h("thead", null, h("tr", null, ["Tool", "Website", "Firms using it", "First seen", "Looks like", ""].map(function (t) { return h("th", { text: t }); }))),
        h("tbody", null, d.suggestions.map(function (s) {
          var copy = h("button", { class: "ghost small", type: "button", "aria-label": "Copy as a row: " + s.name }, "Copy as a row");
          copy.addEventListener("click", function () {
            var done = function () { ok("Copied. Paste it on the first empty row of the sheet's Tools tab, in column A."); };
            try { navigator.clipboard.writeText(s.row).then(done, function () { prompt("Copy this row:", s.row); }); } catch (e) { prompt("Copy this row:", s.row); }
          });
          return h("tr", { "data-suggestion": s.name }, h("td", { "data-label": "Tool" }, h("b", { text: s.name }), s.help_url ? h("div", { class: "small muted", text: "Help: " + s.help_url }) : null),
            h("td", { "data-label": "Website", text: s.website || "Not given" }), h("td", { "data-label": "Firms using it", text: String(s.firms) }),
            h("td", { "data-label": "First seen", text: D.date(s.first_seen) }), h("td", { "data-label": "Looks like", text: s.looks_like ? "Looks like: " + s.looks_like : "" }),
            h("td", null, copy));
        })))));
    }).catch(fail);
  }
  // Step 96b-2: the help address of each product, which DELA reads for firms that use it. An address DELA found or a firm
  // pasted is proposed here; only a confirmed one is used for other firms. One confirmed address per product.
  function toolHelpCard(card) {
    api.get("/admin/tools/help").then(function (r) {
      var d = r.data || r;
      D.clear(card);
      card.appendChild(h("h2", { text: "Help addresses Dela AI reads" }));
      if (!d.ok) { card.appendChild(h("p", { class: "notice bad", text: D.errorText(d.reason || "server_error") })); return; }
      var on = { off: "Off", staff: "On for the Lawfecta Team and test accounts", list: "On for the access list", everyone: "On for everyone" }[d.on] || d.on;
      card.appendChild(h("p", { class: "small muted", text: "Dela AI reads a tool's public help pages for each firm that uses it (switch tool_reading: " + on + "). An address Dela AI found or a firm pasted waits here as \"Proposed\" and is used for that firm only, until you confirm it. Readings in the last 7 days: " + d.reads_7d + ". Tools that need a firm's help link now: " + d.needs_you + "." }));
      var rows = d.sources || [];
      if (!rows.length) card.appendChild(h("p", { class: "muted", text: "No help addresses yet." }));
      else card.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack", id: "tool-help-table" },
        h("thead", null, h("tr", null, ["Product", "Help address", "State", "From", "Firms using it", "Last tried", ""].map(function (t) { return h("th", { text: t }); }))),
        h("tbody", null, rows.map(function (x) {
          var act = function (confirm) {
            return h("button", { class: confirm ? "blue small" : "ghost small", type: "button", "aria-label": (confirm ? "Confirm " : "Reject ") + x.name + ": " + x.help_url, onclick: function () {
              api.post("/admin/tools/help/decide", { id: x.id, confirm: confirm }).then(function (y) { if (!(y.data || y).ok) throw new Error((y.data || y).reason); ok(confirm ? x.name + "'s help address is confirmed" : x.name + "'s address is rejected"); toolHelpCard(card); }).catch(fail);
            } }, confirm ? "Confirm" : "Reject");
          };
          return h("tr", null, h("td", { "data-label": "Product" }, h("b", { text: x.name })),
            h("td", { "data-label": "Help address" }, h("a", { href: x.help_url, target: "_blank", rel: "noopener noreferrer", text: x.help_url })),
            h("td", { "data-label": "State" }, h("span", { class: "badge " + (x.state === "confirmed" ? "ready" : x.state === "proposed" ? "held" : ""), text: { confirmed: "Confirmed", proposed: "Proposed", rejected: "Rejected" }[x.state] || x.state })),
            h("td", { "data-label": "From", text: { seed: "Claude's starting list", firm: "Found while reading for a firm", team: "Added by the Team" }[x.proposed_by] || x.proposed_by }),
            h("td", { "data-label": "Firms using it", text: String(x.firms) }),
            // Step 96b-3: an address that turns automatic readers away, and when DELA last read or reviewed it
            h("td", { "data-label": "Last tried" }, x.last_result === "blocked" ? h("span", { class: "badge bad", text: "Blocks readers" }) : null,
              h("span", { class: "small", text: (x.last_tried_at ? " " + D.dateTime(x.last_tried_at) : x.last_result ? "" : "Not tried yet") + (x.reviewed_at ? ". Reviewed " + D.dateTime(x.reviewed_at) : "") +
                (x.review ? " (" + ({ updated: "updated", unchanged: "nothing changed", blocked: "blocks readers", not_readable: "could not be read", failed: "did not finish", skipped_cap: "waits for the next day" }[x.review.state] || x.review.state) + ")" : "") +
                (x.materials ? ". Team materials: " + x.materials : "") })),
            h("td", null, x.state !== "confirmed" ? act(true) : null, x.state !== "rejected" ? act(false) : null, x.state === "confirmed" ? reviewBtn(x) : null));
        })))));
      function reviewBtn(x) {
        var b = h("button", { class: "ghost small", type: "button", "aria-label": "Review now: " + x.name }, "Review now");
        b.addEventListener("click", function () {
          b.disabled = true;
          api.post("/admin/tools/review", { id: x.id, request_id: "rv-" + Date.now() }).then(function (y) { var q = y.data || y; if (!q.ok) throw new Error(q.reason); ok("Dela AI is reviewing " + x.name + ". Reload this page in a minute or two to see what changed."); }).catch(function (e) { b.disabled = false; fail(e); });
        });
        return b;
      }
      var nm = h("input", { type: "text", maxlength: "60", id: "tool-help-name", "aria-label": "Product name", placeholder: "Clio" });
      var url = h("input", { type: "url", maxlength: "500", id: "tool-help-url", "aria-label": "Help address", placeholder: "https://help.example.com" });
      var add = h("button", { class: "blue small", type: "button", id: "tool-help-add" }, "Add and confirm");
      add.addEventListener("click", function () {
        if (!nm.value.trim() || !url.value.trim()) { fail(new Error("Type the product name and its help address first.")); return; }
        add.disabled = true;
        var ADD_ERR = { https_only: "Use the help site's https address, for example https://help.example.com.", private_address: "That address is inside a private network. Use the product's public help site.",
          tool_not_found: "Dela AI could not find that website. Check the address.", port_not_allowed: "Use the usual address, without a port number.", bad_url: "That does not look like a website address." };
        api.post("/admin/tools/help/add", { name: nm.value, url: url.value }).then(function (y) { add.disabled = false; var p = y.data || y; if (!p.ok) { if (ADD_ERR[p.reason]) { D.toast(app, ADD_ERR[p.reason], true); return; } throw new Error(p.reason); } ok(nm.value + "'s help address is confirmed"); toolHelpCard(card); }).catch(function (e) { add.disabled = false; fail(e); });
      });
      card.appendChild(h("h3", { text: "Add a help address" }));
      card.appendChild(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, nm, url, add));
    }).catch(function (e) { D.clear(card); card.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
  }
  // Step 96b-3: what DELA knows about a tool when its help site cannot be read. The Team adds files (PDF, Word, text),
  // videos and recordings with their words, links and a typed note for one product; DELA writes the product's note from
  // them, which every firm with that tool uses. Files stay in private storage. Nobody may upload client information.
  var MAT_STATE = { ready: "Ready", uploading: "Uploading", checking: "Checking", needs_transcript: "Waits for its transcript", refused: "Refused" };
  var MAT_REASON = { blocked_data: "it looks like it holds sensitive data or client information", wrong_type: "the file is not the type its name says", active_content: "the file holds scripts or macros",
    damaged: "the file could not be opened", no_words: "Dela AI found no words in it", file_too_big: "the file is too big", virus_found: "the virus scan found a problem", virus_scan_failed: "the virus scan did not answer",
    virus_scan_not_set_up: "the virus scan is not set up", transcribe_failed: "speech to text did not work: add its transcript or captions file", ai_not_set_up: "speech to text is not set up: add its transcript or captions file" };
  var MAT_ERR = { file_type: "Dela AI takes PDF, Word (DOCX), TXT, MD, MP4, MOV, M4A, MP3, WEBM, VTT and SRT files.", transcript_type: "A transcript or captions file is VTT, SRT or TXT.",
    too_many_materials: "This tool has as many materials as it may hold. Remove one first.", not_a_help_source: "Add the tool's help address first, in \"Help addresses Dela AI reads\" above.",
    note_too_short: "Write a little more in the note.", https_only: "Use the page's https address.", private_address: "That address is inside a private network.", bad_url: "That does not look like a website address.",
    tool_not_found: "Dela AI could not find that website. Check the address.", sensitive_data: "That looks like sensitive data. Take it out: materials are about how the tool works, never about a client.",
    looks_like_client_info: "That looks like client information. Take it out: materials are about how the tool works, never about a client.", changed_meanwhile: "Someone changed the note meanwhile. The page shows the newest one; edit again.",
    note_empty: "Keep at least one line or one task.", no_words_yet: "No material with words is ready yet.", upload_failed: "The upload did not finish. Try again." };
  var matPick = "";
  function matKind(m) { return m.kind === "link" ? "Link" : m.kind === "note" ? "Typed note" : { pdf: "PDF", docx: "Word", txt: "Text", md: "Text", mp4: "Video", mov: "Video", webm: "Video", m4a: "Recording", mp3: "Recording", vtt: "Captions", srt: "Captions" }[m.ext] || "File"; }
  function matSay(p) { return MAT_ERR[p && p.reason] || (p && p.message) || D.errorText((p && p.reason) || "server_error"); }
  function toolMaterialsCard(card) {
    api.get("/admin/tools/materials").then(function (r) {
      var d = r.data || r;
      D.clear(card);
      card.appendChild(h("h2", { text: "What Dela AI knows when a help site cannot be read" }));
      if (!d.ok) { card.appendChild(h("p", { class: "notice bad", text: D.errorText(d.reason || "server_error") })); return; }
      var L = d.limits || {};
      card.appendChild(h("p", { class: "small muted", text: "When a tool's help site does not let automatic readers in, or has no help pages, add what Dela AI needs to know about the tool here: its guides and help files, videos, links and a short note. Dela AI writes the tool's note from them, and every firm that uses the tool gets it (shown as \"From the Lawfecta Team's materials\"). Files stay private: firms and freelancers see only their titles. Dela AI reviews this every " + L.review_months + " months." }));
      card.appendChild(h("p", { class: "notice", id: "tm-warning", text: "Do not upload client information. Materials are about how the tool works: no client names, matters, account numbers or logins." }));
      var names = (d.names || []).slice();
      (d.products || []).forEach(function (p) { if (names.indexOf(p.name) < 0) names.push(p.name); });
      if (!names.length) { card.appendChild(h("p", { class: "muted", text: "No tools yet. Add a help address above first." })); return; }
      var withM = (d.products || []).filter(function (p) { return p.materials.length || p.note || p.blocked; }).map(function (p) { return p.name; });
      if (!matPick || names.indexOf(matPick) < 0) matPick = withM[0] || names[0];
      var sel = h("select", { id: "tm-name", "aria-label": "Tool" }, names.map(function (n) { return h("option", { value: n, text: n + (withM.indexOf(n) >= 0 ? " (has materials or blocks readers)" : ""), selected: n === matPick }); }));
      sel.addEventListener("change", function () { if (sel.value === matPick) return; matPick = sel.value; toolMaterialsCard(card); });
      card.appendChild(h("div", { class: "row", style: "gap:8px;align-items:center" }, h("label", { for: "tm-name", text: "Tool" }), sel));
      var p = (d.products || []).filter(function (x) { return x.name === matPick; })[0] || { name: matPick, materials: [], note: null, history: [], firms: 0, firms_team: 0 };
      var box = h("div", { id: "tm-product", "data-tool": p.name });
      card.appendChild(box);
      var again = function () { toolMaterialsCard(card); };
      box.appendChild(h("p", { class: "small", id: "tm-status", text: (p.blocked ? p.name + "'s help site blocks readers. " : "") + (p.firms === 1 ? "1 firm uses " : p.firms + " firms use ") + p.name + "; " +
        (p.firms_team === 1 ? "1 gets" : p.firms_team + " get") + " Dela AI's note from these materials." }));
      if (p.old) box.appendChild(h("p", { class: "notice", text: "These materials are older than " + L.review_months + " months. Check they are still current." }));
      // The materials
      box.appendChild(h("h3", { text: "Materials (" + p.materials.length + " of " + L.per_tool + ")" }));
      if (!p.materials.length) box.appendChild(h("p", { class: "muted", id: "tm-none", text: "No materials for " + p.name + " yet." }));
      else box.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack", id: "tm-table" },
        h("thead", null, h("tr", null, ["Material", "Kind", "State", "Added", ""].map(function (t) { return h("th", { text: t }); }))),
        h("tbody", null, p.materials.map(function (m) {
          var state = (MAT_STATE[m.status] || m.status) + (m.status === "refused" && m.reason ? ": " + (MAT_REASON[m.reason] || m.reason) : "") +
            (m.status === "ready" && m.minutes ? ", " + m.minutes + " minutes" + (m.cut ? " (only the first " + L.video_minutes + " used)" : "") : "") +
            (m.status === "ready" && m.text_from === "transcribed" ? ", words from speech to text" : "") + (m.transcript ? ", words from " + m.transcript : "") +
            (m.kind === "link" && m.link_state === "blocked" ? ", the site blocks readers: Dela AI uses only its title" : m.kind === "link" && m.link_state === "failed" ? ", Dela AI could not read the page: only its title is used" : "");
          var rm = h("button", { class: "ghost small", type: "button", "aria-label": "Remove " + m.title }, "Remove");
          rm.addEventListener("click", function () {
            rm.disabled = true;
            api.post("/admin/tools/materials/remove", { id: m.id }).then(function (y) { var q = y.data || y; if (!q.ok) throw new Error(q.reason); ok(m.title + " removed"); again(); }).catch(function (e) { rm.disabled = false; fail(e); });
          });
          return h("tr", { "data-material": m.title }, h("td", { "data-label": "Material" }, m.kind === "link" ? h("a", { href: m.url, target: "_blank", rel: "noopener noreferrer", text: m.title }) : h("b", { text: m.title })),
            h("td", { "data-label": "Kind", text: matKind(m) }),
            h("td", { "data-label": "State" }, h("span", { class: "badge " + (m.status === "ready" ? "ready" : m.status === "refused" ? "bad" : "held"), text: MAT_STATE[m.status] || m.status }), h("span", { class: "small", text: state.slice((MAT_STATE[m.status] || m.status).length) })),
            h("td", { "data-label": "Added", text: (m.by ? m.by + ", " : "") + D.dateTime(m.created_at) }), h("td", null, rm));
        })))));
      // DELA's note
      box.appendChild(h("h3", { text: "Dela AI's note on " + p.name }));
      var nb = h("div", { id: "tm-note" });
      box.appendChild(nb);
      var n = p.note && p.note.note;
      var write = h("button", { class: "blue small", type: "button", id: "tm-write" }, n ? "Write the note again" : "Write the note");
      write.addEventListener("click", function () {
        write.disabled = true; write.textContent = "Dela AI is writing...";
        api.post("/admin/tools/note/write", { name: p.name }).then(function (y) { var q = y.data || y; if (!q.ok) { write.disabled = false; write.textContent = "Write the note"; D.toast(app, matSay(q), true); return; } ok("Dela AI wrote the note on " + p.name); again(); }).catch(function (e) { write.disabled = false; fail(e); });
      });
      if (!n) nb.appendChild(h("p", { class: "muted", text: p.note ? "The note was removed. Click \"Write the note\" to have Dela AI write it again from the materials." : "No note yet. Dela AI writes it when a material is ready." }));
      else {
        nb.appendChild(h("p", { class: "small muted", text: "Version " + p.note.version + ", " + (p.note.made_by === "team" ? "edited by " + (p.note.by || "the Team") : "written by Dela AI") + ", " + D.dateTime(p.note.at) + (p.note.changes ? ". " + p.note.changes : "") }));
        nb.appendChild(h("ul", { class: "ft-lines", id: "tm-lines" }, (n.lines || []).map(function (l) { return h("li", { text: l }); })));
        (n.how || []).forEach(function (t, i) {
          nb.appendChild(h("div", { class: "tm-task", style: "margin:6px 0" }, h("b", { text: "To " + t.task }), h("ol", { style: "margin:2px 0 0 18px;padding:0" }, (t.steps || []).map(function (x) { return h("li", { text: x }); })),
            t.url ? h("div", { class: "small" }, h("span", { text: "Source: " }), h("a", { href: t.url, target: "_blank", rel: "noopener noreferrer", text: t.url })) : t.source ? h("div", { class: "small", text: "Source: " + t.source }) : null));
        });
        var edit = h("button", { class: "ghost small", type: "button", id: "tm-edit" }, "Edit the note");
        var rmn = h("button", { class: "ghost small", type: "button", id: "tm-remove-note" }, "Remove the note");
        rmn.addEventListener("click", function () {
          rmn.disabled = true;
          api.post("/admin/tools/note/remove", { name: p.name, version: p.note.version }).then(function (y) { var q = y.data || y; if (!q.ok) throw new Error(matSay(q)); ok("The note on " + p.name + " is removed"); again(); }).catch(function (e) { rmn.disabled = false; fail(e); });
        });
        edit.addEventListener("click", function () {
          D.clear(nb);
          var lines = h("textarea", { id: "tm-edit-lines", rows: "4", "aria-label": "The three lines, one on each row" });
          lines.value = (n.lines || []).join("\n");
          nb.appendChild(h("label", { for: "tm-edit-lines", class: "small", text: "The three lines, one on each row" }));
          nb.appendChild(lines);
          var tasks = (n.how || []).map(function (t, i) {
            var task = h("input", { type: "text", id: "tm-edit-task-" + i, maxlength: "120", "aria-label": "Task " + (i + 1) }); task.value = t.task;
            var steps = h("textarea", { id: "tm-edit-steps-" + i, rows: "3", "aria-label": "Steps of task " + (i + 1) + ", one on each row" }); steps.value = (t.steps || []).join("\n");
            nb.appendChild(h("div", { style: "margin:8px 0" }, h("label", { for: "tm-edit-task-" + i, class: "small", text: "Task " + (i + 1) + " (empty it to drop the task)" }), task, steps));
            return { task: task, steps: steps };
          });
          var save = h("button", { class: "blue small", type: "button", id: "tm-edit-save" }, "Save the note");
          save.addEventListener("click", function () {
            save.disabled = true;
            var rows = function (v) { return v.split("\n").map(function (x) { return x.trim(); }).filter(Boolean); };
            api.post("/admin/tools/note/edit", { name: p.name, version: p.note.version, lines: rows(lines.value), how: tasks.map(function (t) { return { task: t.task.value.trim(), steps: rows(t.steps.value) }; }) }).then(function (y) {
              var q = y.data || y; if (!q.ok) { save.disabled = false; D.toast(app, matSay(q), true); if (q.reason === "changed_meanwhile") again(); return; } ok("The note on " + p.name + " is saved"); again();
            }).catch(function (e) { save.disabled = false; fail(e); });
          });
          nb.appendChild(h("div", { class: "row", style: "gap:8px" }, save, h("button", { class: "ghost small", type: "button", onclick: again }, "Cancel")));
        });
        nb.appendChild(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;margin-top:6px" }, edit, write, rmn));
      }
      if (!n) nb.appendChild(h("div", { class: "row" }, write));
      // Adding materials
      box.appendChild(h("h3", { text: "Add material for " + p.name }));
      box.appendChild(h("p", { class: "small notice", text: "Do not upload client information." }));
      var rid = function () { return "tm-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8); };
      var file = h("input", { type: "file", id: "tm-file", accept: ".pdf,.docx,.txt,.md,.mp4,.mov,.m4a,.mp3,.webm,.vtt,.srt", "aria-label": "File" });
      var ftitle = h("input", { type: "text", id: "tm-file-title", maxlength: "160", "aria-label": "Title of the file", placeholder: "Clio billing guide" });
      var trans = h("input", { type: "file", id: "tm-transcript", accept: ".vtt,.srt,.txt", "aria-label": "Transcript or captions (for a video or recording)" });
      var addFile = h("button", { class: "blue small", type: "button", id: "tm-add-file" }, "Add the file");
      var fsay = h("p", { class: "small", role: "status", id: "tm-file-say" });
      var put = function (f, extra) {
        return api.post("/admin/tools/materials/start", { name: p.name, kind: "file", file_name: f.name, size_bytes: f.size, title: extra.title || "", parent_id: extra.parent || "", request_id: rid() }).then(function (y) {
          var q = y.data || y; if (!q.ok) throw q; if (q.duplicate) return q;
          return fetch(q.upload_url, { method: "PUT", headers: { "content-type": q.content_type, "x-upsert": "false" }, body: f }).then(function (res) {
            if (!res.ok) throw { reason: "upload_failed" };
            return api.post("/admin/tools/materials/complete", { id: q.id, with_transcript: !!extra.wait });
          }).then(function (z) { var c = z.data || z; c.id = q.id; return c; });
        });
      };
      addFile.addEventListener("click", function () {
        if (!file.files.length) { fsay.textContent = "Choose the file first."; return; }
        var f = file.files[0], t = trans.files.length ? trans.files[0] : null;
        if (f.size > L.max_mb * 1048576) { fsay.textContent = "That file is bigger than " + L.max_mb + " MB. For a long video, add its transcript or captions file on its own, and the video's link below."; return; }
        addFile.disabled = true; fsay.textContent = "Uploading and checking...";
        put(f, { title: ftitle.value.trim(), wait: !!t }).then(function (c) {
          if (c.ok === false && c.status === "refused") throw c;
          if (!t) return c;
          fsay.textContent = "Uploading the transcript...";
          return put(t, { title: t.name, parent: c.id }).then(function (x) { if (x.ok === false) throw x; return x; });
        }).then(function (c) {
          addFile.disabled = false;
          ok(c.status === "needs_transcript" ? "Added. It waits for its transcript or captions file." : "Added: Dela AI learned from it");
          again();
        }).catch(function (e) { addFile.disabled = false; fsay.textContent = e && e.status === "refused" ? "Refused: " + (MAT_REASON[e.reason] || e.reason) + "." : matSay(e && e.reason ? e : { reason: e && e.message }); });
      });
      box.appendChild(h("div", { class: "tm-add", id: "tm-add-file-box" }, h("h4", { text: "A file" }),
        h("p", { class: "small muted", text: "PDF, Word (DOCX), TXT or MD, up to " + L.max_mb + " MB. Video or recording (MP4, M4A, MP3, WEBM): Dela AI writes down what is said, up to " + L.video_minutes + " minutes. For a MOV file, add its transcript or captions file (VTT, SRT or TXT) with it; for a video bigger than " + L.max_mb + " MB, add its transcript or captions file on its own and the video's link below." }),
        h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, h("label", { for: "tm-file", class: "small", text: "File" }), file, h("label", { for: "tm-file-title", class: "small", text: "Title" }), ftitle),
        h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, h("label", { for: "tm-transcript", class: "small", text: "Transcript or captions (VTT, SRT or TXT), for a video or recording" }), trans), addFile, fsay));
      var link = h("input", { type: "url", id: "tm-link", maxlength: "500", "aria-label": "Link address", placeholder: "https://www.example.com/guide" });
      var ltitle = h("input", { type: "text", id: "tm-link-title", maxlength: "160", "aria-label": "Title of the link" });
      var addLink = h("button", { class: "blue small", type: "button", id: "tm-add-link" }, "Add the link");
      var lsay = h("p", { class: "small", role: "status", id: "tm-link-say" });
      addLink.addEventListener("click", function () {
        if (!link.value.trim()) { lsay.textContent = "Paste the link first."; return; }
        addLink.disabled = true; lsay.textContent = "Adding...";
        api.post("/admin/tools/materials/start", { name: p.name, kind: "link", url: link.value, title: ltitle.value.trim(), request_id: rid() }).then(function (y) {
          var q = y.data || y; addLink.disabled = false; if (!q.ok) { lsay.textContent = matSay(q); return; } ok(q.link_state === "blocked" ? "Added. Its site blocks readers, so Dela AI uses its title only." : "Link added"); again();
        }).catch(function (e) { addLink.disabled = false; fail(e); });
      });
      box.appendChild(h("div", { class: "tm-add" }, h("h4", { text: "A link" }), h("p", { class: "small muted", text: "A page the Team can open, such as a guide or a video. Dela AI reads it when its site lets readers in; it is always shown as a source." }),
        h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, h("label", { for: "tm-link", class: "small", text: "Address" }), link, h("label", { for: "tm-link-title", class: "small", text: "Title" }), ltitle), addLink, lsay));
      var note = h("textarea", { id: "tm-note-text", rows: "4", maxlength: "4000", "aria-label": "Note" });
      var ntitle = h("input", { type: "text", id: "tm-note-title", maxlength: "160", "aria-label": "Title of the note" });
      var addNote = h("button", { class: "blue small", type: "button", id: "tm-add-note" }, "Add the note");
      var nsay = h("p", { class: "small", role: "status", id: "tm-note-say" });
      addNote.addEventListener("click", function () {
        if (note.value.trim().length < 10) { nsay.textContent = "Write a little more in the note."; return; }
        addNote.disabled = true; nsay.textContent = "Adding...";
        api.post("/admin/tools/materials/start", { name: p.name, kind: "note", body: note.value, title: ntitle.value.trim(), request_id: rid() }).then(function (y) {
          var q = y.data || y; addNote.disabled = false; if (!q.ok) { nsay.textContent = matSay(q); return; } ok("Note added"); again();
        }).catch(function (e) { addNote.disabled = false; fail(e); });
      });
      box.appendChild(h("div", { class: "tm-add" }, h("h4", { text: "A short note" }), h("p", { class: "small muted", text: "What the Team knows about how the tool works, in a few sentences." }),
        h("label", { for: "tm-note-title", class: "small", text: "Title" }), ntitle, h("label", { for: "tm-note-text", class: "small", text: "Note" }), note, addNote, nsay));
      // History
      var ACT = { material_added: "Added", material_ready: "Ready", material_refused: "Refused", material_removed: "Removed", material_waits_for_transcript: "Waits for its transcript",
        note_written: "Dela AI wrote the note", note_edited: "The Team edited the note", note_removed: "The note was removed", review_updated: "The review updated the shared note" };
      box.appendChild(h("h3", { text: "History" }));
      box.appendChild((p.history || []).length ? h("ul", { class: "list small", id: "tm-history" }, p.history.map(function (x) {
        return h("li", { text: D.dateTime(x.at) + ": " + (ACT[x.action] || x.action) + (x.detail && x.detail.title ? " (" + x.detail.title + ")" : "") + (x.by ? ", by " + x.by : "") });
      })) : h("p", { class: "muted", text: "Nothing yet." }));
    }).catch(function (e) { D.clear(card); card.appendChild(h("p", { class: "notice bad", text: D.errorText(e.message) })); });
  }
  // Step 17: DELA's copy of the website's member categories, used by Talent search and the freelancer Profile page
  var CAT_ERR = { not_allowed: "The website refused: the API key may not read categories. In Brilliant Directories, Developer Hub, edit the Dela AI API key's permissions and allow list_professions and list_services.",
    no_top_categories: "The website answered with no categories, so Dela AI kept its last copy." };
  function categoriesCard(card) {
    api.get("/admin/categories").then(check).then(function (d) {
      D.clear(card);
      card.appendChild(h("h2", { text: "Website categories" }));
      card.appendChild(h("p", { class: "muted", text: "Talent search and the freelancer Profile page use the member categories of the Lawfecta website. Dela AI copies them every day and keeps the last good copy if the website does not answer. Change the categories on the website, then click Refresh now." }));
      card.appendChild(h("p", null, h("strong", { text: d.tops + " categories, " + d.subs + " specialties, " + d.subsubs + " tasks, case types and software." }), " " + d.freelancers + (d.freelancers === 1 ? " freelancer has" : " freelancers have") + " picked categories."));
      card.appendChild(h("p", { class: "small muted", text: "Copied again when older than " + d.refresh_hours + " hours. Freelancers' categories " + (d.push ? "are also written to their website listing when they save." : "stay in Dela AI; they are not written to the website listing (setting bd.push_categories).") }));
      var last = d.syncs || [];
      if (last.length) card.appendChild(h("div", { class: "scroll" }, h("table", { class: "stack" }, h("thead", null, h("tr", null, ["When", "Started by", "Result"].map(function (x) { return h("th", { text: x }); }))),
        h("tbody", null, last.map(function (s) {
          return h("tr", null, h("td", { "data-label": "When", text: D.dateTime(s.at) }), h("td", { "data-label": "Started by", text: { daily: "Daily copy", team: "Lawfecta Team", first_use: "First use", stale: "Copy was old", job: "Job" }[s.source] || s.source }),
            h("td", { "data-label": "Result" }, s.ok ? h("span", { class: "badge ready", text: "Copied: " + s.tops + " categories, " + s.subs + " below them" }) : h("span", { class: "badge bad", text: CAT_ERR[s.error] || ("Not copied: " + s.error) })));
        })))));
      else card.appendChild(h("p", { class: "muted", text: "Not copied yet." }));
      var btn = h("button", { class: "small", type: "button" }, "Refresh now");
      btn.addEventListener("click", function () {
        btn.disabled = true; btn.textContent = "Copying...";
        api.post("/admin/categories/refresh", {}).then(function (r) {
          var x = r && r.data;
          if (x && x.ok) ok("Copied " + x.tops + " categories and " + x.subs + " below them."); else D.toast(app, CAT_ERR[(x && (x.error || x.reason))] || ("Not copied: " + ((x && (x.error || x.reason)) || "no answer") + "."), true);
          categoriesCard(card);
        }).catch(function (e) { fail(e); categoriesCard(card); });
      });
      // Step 18 part 3: bookmarks will use the website's own bookmark system; this shows whether its API lets DELA read it
      var bm = h("button", { class: "ghost small", type: "button" }, "Check the website's bookmarks"), bmOut = h("p", { class: "small", role: "status", style: "margin:8px 0 0;overflow-wrap:anywhere" });
      bm.addEventListener("click", function () {
        bm.disabled = true; bmOut.textContent = "Checking...";
        api.get("/admin/bd/bookmarks-check").then(function (r) {
          var x = (r && r.data) || {};
          bm.disabled = false;
          bmOut.textContent = x.ok ? "The website answered. Rows read: " + x.rows + ". Fields: " + (Object.keys(x.fields || {}).map(function (k) { return k + " (" + x.fields[k] + ")"; }).join(", ") || "none, there are no bookmarks yet") +
              ". Dela AI writes a bookmarked member as: " + (x.expects || "?") + ". The website's own bookmarks look like: " + ((x.kinds || []).join("; ") || "none yet; bookmark one member on the website and check again") + "."
            : x.allowed === false ? "The website refused (" + x.status + "). In Brilliant Directories, Developer Hub, edit the Dela AI API key's permissions and allow users_favorite." : "No answer the check could read (" + (x.status || 0) + " " + (x.error || "") + ").";
        }).catch(function (e) { bm.disabled = false; bmOut.textContent = D.errorText(e.message); });
      });
      card.appendChild(h("div", { class: "row", style: "margin-top:8px;gap:8px;flex-wrap:wrap" }, btn, bm));
      card.appendChild(bmOut);
    }).catch(function (e) { D.clear(card); card.appendChild(h("h2", { text: "Website categories" })); card.appendChild(h("p", { class: "notice", text: D.errorText(e.message) })); });
  }

  function verifyTab() {
    api.get("/admin/verify").then(function (r) {
      var d = r.data;
      var lic = h("div", { class: "card" }, titled("h2", "Attorney licenses (" + d.licenses.length + ")", "verify"));
      if (!d.licenses.length) lic.appendChild(h("p", { class: "muted", text: "Nothing is waiting." }));
      d.licenses.forEach(function (l) {
        var box = h("div", { class: "card", style: "margin:8px 0", "data-item": l.id },
          h("div", { class: "row" }, h("b", { class: "grow", text: l.name + " (" + l.bd_member_id + "): " + l.region + " bar number " + l.bar_number }),
            h("span", { class: "badge " + (l.recheck_due ? "held" : l.status === "needs_more" ? "bad" : "C"), text: l.recheck_due ? "Yearly re-check due" : l.status === "needs_more" ? "Asked for more" : "New" })),
          h("div", { class: "small", text: "Name on the record (as typed): " + l.name_on_record + ". Firm: " + (l.firm_name || "not given") + (l.firm_website ? ", " + l.firm_website : "") + "." }),
          // Step 154: the link the attorney pasted. The website name is written out, because anyone can paste any link.
          l.profile_url ? h("div", { class: "small", "data-bar-link": "1" }, h("span", { text: "State bar profile the attorney pasted (website: " + (l.profile_host || "unknown") + "): " }),
            h("a", { href: l.profile_url, target: "_blank", rel: "noopener noreferrer", text: l.profile_url, style: "overflow-wrap:anywhere" }),
            h("span", { text: ". Check that the website is the state bar's own before you rely on it. The link does not show the license is theirs." })) : null,
          h("div", { class: "small", text: l.method === "email" ? "Email: " + l.contact_email + (l.email_confirmed_at ? " (confirmed " + D.dateTime(l.email_confirmed_at) + ")" : " (not confirmed yet)") : "Asked for the video call " + D.dateTime(l.video_requested_at) + "." }),
          l.email_delivery && l.email_delivery.state === "bounced" ? h("p", { class: "notice bad", text: "The confirmation email bounced: " + (l.email_delivery.reason || "their mail server refused it") + ". The attorney sees this on their Profile." }) : null,
          l.email_delivery && l.email_delivery.state === "delivered" ? h("div", { class: "small muted", text: "The confirmation email was delivered." }) : null,
          l.video_requested_at && l.method === "email" ? h("div", { class: "small", text: "Also asked for the video call " + D.dateTime(l.video_requested_at) + "." }) : null,
          l.duplicate ? h("p", { class: "notice bad", text: "The same license number is on another account (member " + l.duplicate_bd_member_id + "). Find out which is real before verifying. Verifying needs a note." }) : null,
          h("details", null, h("summary", { class: "small", style: "cursor:pointer", text: "History" }), h("ul", { class: "small" }, l.history.map(function (e) { return h("li", { text: D.dateTime(e.at) + ": " + e.action.split("_").join(" ") + " (" + e.actor_type + ")" }); }))));
        var ident = h("select", { "aria-label": "How the attorney showed it is theirs" }, [h("option", { value: "", text: "How they showed it is theirs" })].concat(Object.keys(LIC_ID).map(function (k) { return h("option", { value: k, text: LIC_ID[k] }); })));
        var note = h("input", { type: "text", placeholder: "Lookup note (what you checked, where)", "aria-label": "Lookup note", style: "width:100%" });
        var reason = h("input", { type: "text", placeholder: "Reason the attorney will see (for More needed or Not verified)", "aria-label": "Reason", style: "width:100%" });
        var over = l.duplicate ? h("input", { type: "text", placeholder: "Why this account is the real one", "aria-label": "Duplicate note", style: "width:100%" }) : null;
        function decide(dec) {
          api.post("/admin/verify/license", { id: l.id, decision: dec, identity: ident.value, note: note.value, reason: reason.value, override: over ? over.value : "" }).then(function (x) {
            if (!x.data.ok) throw new Error(x.data.reason);
            ok(dec === "verified" ? "Verified" : dec === "recheck_ok" ? "Re-check recorded" : "Saved and the attorney was told"); verifyTab();
          }).catch(fail);
        }
        box.appendChild(h("div", { style: "margin-top:8px" }, l.recheck_due ? null : ident, note, reason, over,
          h("div", { class: "row", style: "margin-top:6px" },
            l.recheck_due ? h("button", { class: "blue small", onclick: function () { decide("recheck_ok"); } }, "Still active: re-check done")
              : h("button", { class: "blue small", onclick: function () { decide("verified"); } }, "Verify"),
            h("button", { class: "ghost small", onclick: function () { decide("needs_more"); } }, "More needed"),
            h("button", { class: "danger small", onclick: function () { if (confirm("Mark this license as not verified?")) decide("not_verified"); } }, "Not verified"))));
        lic.appendChild(box);
      });
      var li = h("div", { class: "card" }, h("h2", { text: "Freelancer LinkedIn checks (" + d.linkedin.length + ")" }));
      if (!d.linkedin.length) li.appendChild(h("p", { class: "muted", text: "Nothing is waiting." }));
      d.linkedin.forEach(function (c) {
        var nm = h("input", { type: "checkbox" }), badge = h("input", { type: "checkbox" });
        var reason = h("input", { type: "text", placeholder: "Reason the freelancer will see", "aria-label": "Reason", style: "width:100%" });
        function decide(dec) {
          api.post("/admin/verify/linkedin", { id: c.id, decision: dec, name_matches: nm.checked, badge_seen: badge.checked, reason: reason.value }).then(function (x) {
            if (!x.data.ok) throw new Error(x.data.reason); ok("Saved and the freelancer was told"); verifyTab();
          }).catch(fail);
        }
        li.appendChild(h("div", { class: "card", style: "margin:8px 0", "data-item": c.id },
          h("b", { text: c.name + " (" + c.bd_member_id + ")" }), h("div", { class: "small", text: "Name on the Dela AI profile: " + (c.profile_name || "not filled in") }),
          // Step 140: the member signed in to LinkedIn ("Connect LinkedIn") and DELA could not pass the check by itself
          c.method === "connect" ? h("div", { class: "notice small", "data-li-connect": c.id, text: "The member signed in to LinkedIn. Name on that LinkedIn account: " + (c.linkedin_name || "not given") + ". "
            + (c.why === "account_in_use" ? "That LinkedIn account was already used by another member, so Dela AI left this one for you."
              : c.why === "address_in_use" ? "The name matches, but another member already uses this LinkedIn address, so Dela AI left this one for you."
              : c.why === "address_differs" ? "The name matches, but the address below does not carry that last name. The sign-in does not say which address the account has, so check that this profile is theirs."
              : "It is not the same as the name on the Dela AI profile, so Dela AI left this one for you.") }) : null,
          // Only a LinkedIn address becomes a link; anything else shows as plain text (AI review 0.9.0, security 4)
          h("div", { class: "small" }, /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\//i.test(String(c.url || "")) ? h("a", { href: c.url, target: "_blank", rel: "noopener noreferrer", text: c.url }) : h("span", { text: String(c.url || "") })),
          h("label", { style: "font-weight:400;display:flex;gap:8px" }, nm, h("span", { text: "The name on LinkedIn matches" })),
          h("label", { style: "font-weight:400;display:flex;gap:8px" }, badge, h("span", { text: "LinkedIn shows its verified badge" })),
          reason, h("div", { class: "row", style: "margin-top:6px" },
            h("button", { class: "blue small", onclick: function () { decide("verified"); } }, "Checked"),
            h("button", { class: "ghost small", onclick: function () { decide("needs_more"); } }, "More needed"),
            h("button", { class: "danger small", onclick: function () { decide("not_verified"); } }, "Not verified"))));
      });
      var ready = h("div", { class: "card" }, h("h2", { text: "Profiles by state" }), d.readiness.length ? h("div", { class: "scroll" }, h("table", null,
        h("thead", null, h("tr", null, ["Workspace", "Where it stands", "Members"].map(function (x) { return h("th", { text: x }); }))),
        h("tbody", null, d.readiness.map(function (x) { return h("tr", null, h("td", { text: D.SIDE[x.side] || x.side }), h("td", { text: READY[x.state] || x.state }), h("td", { text: String(x.count) })); })))) : h("p", { class: "muted", text: "No profiles yet." }),
        h("p", { class: "small muted", text: "Target time to answer a request: " + d.target_days + " business days." }));
      body(h("div", null, pageHead("Verification", "verify"), pageGuide("verify"), webVerifiedCard(), lic, li, ready));
    }).catch(fail);
  }
  // Step 100: members marked Verified on the website (docs/briefs/step-100-website-verified-in-talent.md)
  var WV_STATUS = { idle: "Not read yet", reading: "Reading the website now", done: "Read", failed: "The last reading failed" };
  function webVerifiedCard() {
    var card = h("div", { class: "card", id: "web-verified" }, h("h2", { text: "Verified on the website" }), h("p", { class: "muted", text: "Loading..." }));
    api.get("/admin/website-verified").then(check).then(function (d) {
      D.clear(card);
      card.appendChild(h("h2", { text: "Verified on the website" }));
      card.appendChild(h("p", { class: "small", text: "A member you mark Verified in the website's admin area counts as verified here. Freelancers and agencies show in Talent, even before they open Dela AI. Attorneys may post gigs and never show in Talent. Claim listings never show. Dela AI reads the website every hour." }));
      if (d.switch === "off") {
        card.appendChild(h("p", { class: "small", text: "The switch \"website_verified\" is off, so the Verified mark on the website does nothing yet. Turn it on in Switches." }));
        return;
      }
      card.appendChild(h("p", { class: "small" }, h("b", { text: WV_STATUS[d.status] || d.status }), d.finished_at ? " " + D.dateTime(d.finished_at) : "",
        d.status === "done" ? ". Marked Verified: " + d.read_count + ". In Talent: " + d.shown + ". Attorneys who may post: " + d.attorneys + ". Not counted: " + d.skipped + "." : ""));
      if (d.problem) card.appendChild(h("p", { class: "small", style: "color:var(--bad,#b00020)", text: d.problem }));
      card.appendChild(h("button", { class: "blue small", type: "button", onclick: function () {
        api.post("/admin/website-verified/read", {}).then(check).then(function () { ok("Reading the website now. Open this page again in a minute."); }).catch(fail);
      } }, "Read now"));
      var list = d.members || [];
      if (list.length) card.appendChild(h("div", { class: "scroll", style: "margin-top:8px" }, h("table", null,
        h("thead", null, h("tr", null, ["Member", "Website number", "Workspace", "Counts in Dela AI", "Opened Dela AI"].map(function (x) { return h("th", { text: x }); }))),
        h("tbody", null, list.map(function (m) {
          return h("tr", null, h("td", { text: m.name }), h("td", { text: String(m.bd_member_id) }), h("td", { text: D.SIDE[m.side] || m.side }),
            h("td", { text: m.counts ? (m.side === "attorney" ? "Yes, may post gigs" : "Yes, in Talent") : "No: " + (m.why || (!m.active ? "Not Active on the website" : "does not count yet")) }),
            h("td", { text: m.signed_in ? "Yes" : "Not yet" }));
        })))));
    }).catch(function (e) { D.clear(card); card.appendChild(h("h2", { text: "Verified on the website" })); card.appendChild(h("p", { class: "small muted", text: D.errorText(e && e.message ? e.message : String(e)) })); });
    return card;
  }

  // Step 133: the owner chooses the models that run Dela AI on Lawfecta's key, the main AI and the secondary.
  // The lists come from the providers and refresh every day; nothing changes until "Save AI models" is pressed.
  var AI_NAME = { openai: "OpenAI", anthropic: "Claude" };
  var AI_WHY = { model_not_in_list: "That model is not in the provider's list. Press \"Refresh the list now\" and choose again.", no_key: "Lawfecta's key for this provider is not in Supabase secrets.",
    bad_key: "The provider refused Lawfecta's key.", no_credit: "The provider says the account is out of credit.", rate_limited: "The provider is too busy right now. Try again in a minute.",
    provider_down: "The provider did not answer. Try again in a minute.", model_not_found: "The provider does not offer this model to Lawfecta's key.", refused: "The model declined the test question.",
    bad_request: "The provider did not accept the request for this model.", too_long: "The request was too long.", forbidden: "Only the Lawfecta Team owner can change the AI models." };
  function aiWhy(code) { return AI_WHY[code] || D.errorText(code); }
  function aiModelsCard() {
    var card = h("div", { class: "card", id: "ai-models" }, titled("h2", "AI models", "ai_models"), h("p", { class: "muted", text: "Loading..." }));
    function load() {
      api.get("/admin/ai-models").then(function (r) { draw(r.data || {}); }).catch(function (e) {
        D.clear(card); card.appendChild(h("h2", { text: "AI models" })); card.appendChild(h("p", { class: "small muted", text: D.errorText(e && e.message ? e.message : String(e)) }));
      });
    }
    function draw(d) {
      var ready = d.ready || {}, chosen = d.chosen || {}, models = d.models || [];
      var hasKey = { openai: !!ready.lawfecta_openai, anthropic: !!ready.lawfecta_anthropic };
      var main = d.main === "anthropic" ? "anthropic" : "openai", other = main === "openai" ? "anthropic" : "openai";
      function listOf(provider, kind) { return models.filter(function (m) { return m.provider === provider && m.kind === kind; }); }
      function picker(id, label, provider, kind, now) {
        var list = listOf(provider, kind), found = false;
        var opts = list.filter(function (m) { return m.offered || m.id === now; }).map(function (m) {
          if (m.id === now) found = true;
          var name = m.name && m.name !== m.id ? m.name + " (" + m.id + ")" : m.id;
          return h("option", { value: m.id, selected: m.id === now, text: name + (m.is_new ? " - New" : "") + (m.offered ? "" : " - No longer offered") });
        });
        // The model in use always shows, also before the first refresh filled the list
        if (!found && now) opts.unshift(h("option", { value: now, selected: true, text: now + (list.length ? " - Not in the provider's list" : "") }));
        return h("select", { id: id, "aria-label": label }, opts);
      }
      var mainSel = h("select", { id: "aim-main", "aria-label": "Main AI" }, ["openai", "anthropic"].map(function (k) { return h("option", { value: k, selected: k === main, text: AI_NAME[k] }); }));
      var openaiSel = picker("aim-openai", "OpenAI model", "openai", "chat", chosen.openai);
      var claudeSel = picker("aim-anthropic", "Claude model", "anthropic", "chat", chosen.anthropic);
      var speechSel = picker("aim-speech", "Speech to text model", "openai", "speech", chosen.speech);
      var secondSel = h("select", { id: "aim-second", "aria-label": "If the main AI fails, use the secondary" }, h("option", { value: "true", selected: d.secondary_on === true, text: "Yes" }), h("option", { value: "false", selected: d.secondary_on !== true, text: "No" }));
      var reason = h("input", { id: "aim-reason", type: "text", maxlength: "300", style: "width:100%;max-width:520px", placeholder: "For example: trying Claude as the main AI", "aria-label": "Reason for the change" });
      var out = h("div", { id: "aim-test", class: "small", "aria-live": "polite" });
      function testBtn(provider, sel) {
        var b = h("button", { class: "ghost small", type: "button", text: "Test this model" });
        b.addEventListener("click", function () {
          b.disabled = true; D.clear(out); out.appendChild(h("p", { class: "muted", text: "Asking " + AI_NAME[provider] + " (" + sel.value + ") one short question..." }));
          api.post("/admin/ai-models/test", { provider: provider, model: sel.value }).then(function (r) {
            var y = r.data || {}; D.clear(out);
            out.appendChild(y.ok ? h("div", { class: "notice ok" }, h("p", { style: "margin:4px 0" }, h("b", { text: AI_NAME[provider] + " (" + y.model + ") answered in " + (Math.round(y.ms / 100) / 10) + " seconds: " }), y.answer || "(no words)"))
              : h("div", { class: "notice bad", text: AI_NAME[provider] + " (" + sel.value + ") did not answer. " + aiWhy(y.reason) }));
          }).catch(function (e) { D.clear(out); out.appendChild(h("div", { class: "notice bad", text: D.errorText(e && e.message ? e.message : String(e)) })); }).then(function () { b.disabled = false; });
        });
        return b;
      }
      var notes = [];
      if (!hasKey[main]) notes.push("Lawfecta's " + AI_NAME[main] + " key (" + (main === "openai" ? "OPENAI_API_KEY" : "ANTHROPIC_API_KEY") + ") is not in Supabase secrets, so the main AI cannot run.");
      if (d.secondary_on && !hasKey[other]) notes.push("The secondary is on, but Lawfecta's " + AI_NAME[other] + " key (" + (other === "openai" ? "OPENAI_API_KEY" : "ANTHROPIC_API_KEY") + ") is not in Supabase secrets, so it cannot step in.");
      ["openai", "anthropic"].forEach(function (pv) {
        var m = listOf(pv, "chat").filter(function (x) { return x.id === chosen[pv]; })[0];
        if (m && !m.offered) notes.push(AI_NAME[pv] + " no longer offers " + chosen[pv] + ". Choose another " + AI_NAME[pv] + " model.");
        if (d.priced && d.priced[pv] === false && (pv === main || d.secondary_on)) notes.push("No price is set for " + chosen[pv] + ", so the AI cost shown to the Team uses the default price (Settings, \"AI provider prices\").");
      });
      var save = h("button", { type: "button", text: "Save AI models" });
      save.addEventListener("click", function () {
        var want = [["ai.model.openai", openaiSel.value, chosen.openai], ["ai.model.anthropic", claudeSel.value, chosen.anthropic], ["ai.model.transcribe", speechSel.value, chosen.speech],
          ["ai.default_provider", mainSel.value, main], ["ai.secondary_on", secondSel.value === "true", d.secondary_on === true]].filter(function (w) { return w[1] !== w[2] && w[1] !== "" && w[1] !== undefined; });
        if (!want.length) return ok("Nothing changed.");
        if (mainSel.value !== main && !hasKey[mainSel.value]) return fail(new Error("Lawfecta's " + AI_NAME[mainSel.value] + " key is not in Supabase secrets yet. Add it first, then choose " + AI_NAME[mainSel.value] + " as the main AI."));
        // Before member text starts going to another AI company, the owner says yes once more
        var willSecond = secondSel.value === "true", wasGoing = [main].concat(d.secondary_on ? [other] : []);
        var newTo = [mainSel.value].concat(willSecond ? [mainSel.value === "openai" ? "anthropic" : "openai"] : []).filter(function (k) { return wasGoing.indexOf(k) < 0 && hasKey[k]; });
        if (newTo.length && !confirm("From the next request, what members send to Dela AI on Lawfecta's key can go to " + (newTo[0] === "anthropic" ? "Anthropic (Claude)" : "OpenAI") + ". Check that Lawfecta's terms with that company allow it. Continue?")) return;
        save.disabled = true;
        var why = reason.value.trim() || "Changed on the AI models card";
        want.reduce(function (p, w) {
          return p.then(function () { return api.post("/admin/settings", { key: w[0], value: w[1], status: "C", reason: why }); }).then(function (r) { var y = r.data || r; if (y && y.ok === false) throw new Error(aiWhy(y.reason)); });
        }, Promise.resolve()).then(function () { ok("Saved. Dela AI uses these choices from the next request."); load(); }).catch(function (e) { fail(e); load(); });
      });
      var refresh = h("button", { class: "ghost", type: "button", text: "Refresh the list now" });
      refresh.addEventListener("click", function () {
        refresh.disabled = true;
        api.post("/admin/ai-models/refresh", {}).then(function (r) {
          var y = r.data || {};
          var said = ["openai", "anthropic"].map(function (pv) { var x = y[pv] || {}; return AI_NAME[pv] + ": " + (x.ok ? x.found + " models" + (x.added ? ", " + x.added + " new" : "") + (x.gone ? ", " + x.gone + " no longer offered" : "") + "." : aiWhy(x.reason)); });
          ok(said.join(" "));
          load();
        }).catch(function (e) { fail(e); refresh.disabled = false; });
      });
      function row(label, control, extra, help) {
        return h("div", { style: "margin:10px 0" }, h("label", { class: "small", for: control.id, style: "display:block;font-weight:600", text: label }), h("div", { class: "row" }, control, extra || null), help ? h("p", { class: "small muted", style: "margin:2px 0 0", text: help }) : null);
      }
      var last = (d.refreshes || []).map(function (x) { return AI_NAME[x.provider] + " " + D.dateTime(x.at) + (x.ok ? "" : " (failed: " + aiWhy(x.error) + ")"); }).join("; ");
      var answered = d.answered || [];
      D.clear(card);
      [titled("h2", "AI models", "ai_models"),
        h("p", { id: "aim-now" }, h("b", { text: "Now running. " }), "Main AI: " + AI_NAME[main] + ", " + (chosen[main] || "not chosen") + ". Secondary AI: " + AI_NAME[other] + ", " + (chosen[other] || "not chosen") + (d.secondary_on ? " (steps in when the main AI fails)." : " (off).") + " Speech to text: " + (chosen.speech || "not chosen") + "."),
        notes.length ? h("div", { class: "notice bad" }, notes.map(function (t) { return h("p", { style: "margin:4px 0", text: t }); })) : null,
        row("Main AI", mainSel, null, "Every Dela AI answer, draft and check on Lawfecta's key runs on the main AI. The other one is the secondary."),
        row("OpenAI model", openaiSel, testBtn("openai", openaiSel)),
        row("Claude model", claudeSel, testBtn("anthropic", claudeSel)),
        row("Speech to text model", speechSel, null, "Turns talking and recordings into words. OpenAI only: Claude does not take sound."),
        row("If the main AI fails, use the secondary", secondSel, null, "When the main provider is down, too busy, out of credit or refuses the key, the same request runs once on the secondary. A member's own key is never swapped."),
        out,
        row("Reason for the change", reason),
        h("div", { class: "row" }, save, refresh),
        h("p", { class: "small muted", text: "The lists refresh by themselves every day. A model marked \"New\" appeared in the last " + (d.new_days || 14) + " days. Your choice never changes on its own." + (last ? " Last refresh: " + last + "." : " The lists have not been read yet: press \"Refresh the list now\".") }),
        h("h3", { text: "Which model answered, last 7 days (Lawfecta's key)" }),
        answered.length ? h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, ["AI", "Model", "Requests", "Failed", "Answered by the secondary"].map(function (x) { return h("th", { text: x }); }))),
          h("tbody", null, answered.map(function (a) { return h("tr", null, h("td", { text: AI_NAME[a.provider] || a.provider }), h("td", { text: a.model }), h("td", { text: String(a.calls) }), h("td", { text: String(a.failed) }), h("td", { text: String(a.fallback) })); }))))
          : h("p", { class: "muted", text: "No requests on Lawfecta's key in the last 7 days." })
      ].forEach(function (n) { (Array.isArray(n) ? n : [n]).forEach(function (x) { if (x) card.appendChild(x); }); });
    }
    load();
    return card;
  }

  function aiFiles() {
    api.get("/admin/ai-files").then(function (r) {
      var d = r.data;
      var ready = d.ready || {};
      var missing = [];
      if (!ready.lawfecta_openai) missing.push("Lawfecta's OpenAI key (OPENAI_API_KEY) is not in Supabase secrets, so talking is off, and Dela AI runs only if Claude is the main AI (see \"AI models\" below).");
      if (!ready.encryption) missing.push("AI_KEY_ENCRYPTION_SECRET is not in Supabase secrets, so members cannot add their own key.");
      if (!ready.storage) missing.push("File storage is not connected.");
      function table(heads, rows, empty) {
        if (!rows.length) return h("p", { class: "muted", text: empty });
        return h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, heads.map(function (x) { return h("th", { text: x }); }))), h("tbody", null, rows)));
      }
      body(h("div", null, pageHead("AI and files", "aifiles"),
        missing.length ? h("div", { class: "notice bad" }, missing.map(function (t) { return h("p", { style: "margin:4px 0", text: t }); })) : h("div", { class: "notice ok", text: "Lawfecta's AI key, the key lock secret and file storage are all in place." }),
        isOwner ? aiModelsCard() : null,
        h("div", { class: "card" }, titled("h2", "AI use this month", "ai_usage"),
          table(["Workspace", "Plan", "Where it ran", "What", "Calls", "Failed", "Credits", "Tokens in / out"], d.usage.map(function (u) {
            return h("tr", null, h("td", { text: D.SIDE[u.side] || (u.side === "team" ? "Lawfecta Team" : u.side) }), h("td", { text: u.plan || "" }), h("td", { text: SOURCE[u.source] || u.source }), h("td", { text: TASK[u.task] || u.task }),
              h("td", { text: String(u.calls) }), h("td", { text: String(u.failed) }), h("td", { text: String(u.credits) }), h("td", { text: u.input_tokens + " / " + u.output_tokens }));
          }), "No AI use yet this month.")),
        h("div", { class: "card" }, titled("h2", "Members' own keys", "ai_keys"),
          table(["BD member", "Name", "Workspace", "Key", "Status", "Added"], d.keys.map(function (k) {
            return h("tr", null, h("td", { text: String(k.bd_member_id) }), h("td", { text: k.name }), h("td", { text: k.scope === "org" ? "Firm key" : (D.SIDE[k.side] || k.side) }),
              h("td", { text: k.provider === "openai" ? "OpenAI" : "Claude" }),
              h("td", null, h("span", { class: "badge " + (k.status === "failed" ? "bad" : "C"), text: k.status === "failed" ? "Not working since " + D.date(k.failed_since) + " (" + (k.error || "").split("_").join(" ") + ")" : "Working" })),
              h("td", { text: D.date(k.added_at) }));
          }), "No member has added a key.")),
        h("div", { class: "card" }, titled("h2", "Recent AI problems", "ai_errors"),
          table(["When", "BD member", "What", "Where", "Reason"], d.errors.map(function (e) {
            return h("tr", null, h("td", { text: D.dateTime(e.at) }), h("td", { text: String(e.bd_member_id) }), h("td", { text: TASK[e.task] || e.task }), h("td", { text: (SOURCE[e.source] || e.source) + (e.provider ? " (" + (e.provider === "openai" ? "OpenAI" : "Claude") + ")" : "") }), h("td", { text: (e.error || "").split("_").join(" ") }));
          }), "No problems.")),
        h("div", { class: "card" }, titled("h2", "Storage by member", "ai_storage"),
          table(["Firm", "BD member", "Files", "Used", "Allowed"], d.storage.map(function (x) {
            return h("tr", null, h("td", { text: x.org }), h("td", { text: String(x.bd_member_id) }), h("td", { text: String(x.files) }), h("td", { text: mb(x.used_bytes) }), h("td", { text: mb(x.limit_bytes) }));
          }), "No files yet.")),
        h("div", { class: "card" }, titled("h2", "Files held for a client information check", "ai_held"),
          table(["When", "BD member", "File", "Why"], d.held.map(function (x) {
            return h("tr", null, h("td", { text: D.dateTime(x.at) }), h("td", { text: String(x.bd_member_id) }), h("td", { text: x.name }), h("td", { text: (x.reasons || []).join(", ").split("_").join(" ") }));
          }), "No files are held.")),
        h("div", { class: "card" }, titled("h2", "Files not accepted", "ai_refused"),
          table(["When", "BD member", "File", "Reason"], d.refused.map(function (x) {
            return h("tr", null, h("td", { text: D.dateTime(x.at) }), h("td", { text: String(x.bd_member_id) }), h("td", { text: x.name }), h("td", { text: REFUSED[x.reason] || x.reason }));
          }), "None.")), libraryCounts(), documentsCard()));
    }).catch(fail);
  }

  // The document standard: how many of each type, the conversion of older playbooks, and what is blocked
  // "fl_free" reads as "Freelancer Free"
  function planName(code) {
    var c = String(code || ""), side = c.indexOf("att_") === 0 ? "Attorney " : c.indexOf("fl_") === 0 ? "Freelancer " : "";
    var tier = c.replace(/^(att|fl)_/, "");
    return side ? side + tier.charAt(0).toUpperCase() + tier.slice(1) : c;
  }

  function documentsCard() {
    var c = h("div", { class: "card" }, h("h2", { text: "Documents (Policy, Workflow, SOP, Playbook)" }), h("p", { class: "muted", text: "Loading..." }));
    var TYPES = { sop: "SOP", workflow: "Workflow", playbook: "Playbook", policy: "Policy" };
    api.get("/admin/documents").then(function (r) {
      var d = r.data || r;
      D.clear(c);
      c.appendChild(h("h2", { text: "Documents (Policy, Workflow, SOP, Playbook)" }));
      var sw = d.switches || {};
      c.appendChild(h("p", { class: "small muted", text: "Document standard switch: " + (sw.document_standard || "off") + ". Conversion switch: " + (sw.document_conversion || "off") + "." }));
      var bt = d.by_type || {};
      c.appendChild(h("div", { class: "kv" }, Object.keys(TYPES).map(function (k) { return h("div", null, TYPES[k], h("b", { text: String(bt[k] || 0) })); })
        .concat([h("div", null, "Older playbooks waiting to convert", h("b", { text: String(d.waiting || 0) })), h("div", null, "Converted", h("b", { text: String(d.converted || 0) })),
          h("div", null, "Converted, not yet checked by the owner", h("b", { text: String(d.not_checked_by_owner || 0) })), h("div", null, "Blocked (missing A, attorney flag or image check)", h("b", { text: String(d.blocked || 0) }))])));
      var im = d.images || {};
      c.appendChild(h("h3", { text: "Images in documents" }));
      c.appendChild(h("p", { class: "small muted", text: "Image switch: " + (sw.document_images || "off") + ". Counts only; the team never sees the images here." }));
      c.appendChild(h("div", { class: "kv" }, h("div", null, "Images in documents", h("b", { text: String(im.total || 0) })), h("div", null, "Waiting for a client-data check", h("b", { text: String(im.not_confirmed || 0) })),
        h("div", null, "Held by Dela AI's check", h("b", { text: String(im.held || 0) })), h("div", null, "Items the text reader found", h("b", { text: String(im.flags_found || 0) })), h("div", null, "Items members blurred", h("b", { text: String(im.flags_blurred || 0) }))));
      var rows = d.recent || [];
      c.appendChild(rows.length ? h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, ["When", "Firm", "ID", "Title", "Type", "Why"].map(function (x) { return h("th", { text: x }); }))),
        h("tbody", null, rows.map(function (x) { return h("tr", null, h("td", { text: D.dateTime(x.at) }), h("td", { text: x.firm || "" }), h("td", { text: x.doc_id || "" }), h("td", { text: x.title }), h("td", { text: TYPES[x.doc_type] || "" }), h("td", { text: x.note || "" })); }))))
        : h("p", { class: "muted", text: "No conversions yet." }));
    }).catch(function () { D.clear(c); c.appendChild(h("p", { class: "muted", text: "Documents are not available yet." })); });
    return c;
  }
  // Playbooks and the Process Recorder: counts only, never content
  function libraryCounts() {
    var box = h("div", null, h("p", { class: "muted", text: "Loading document and recorder counts..." }));
    Promise.all([api.get("/admin/playbooks"), api.get("/admin/recorder")]).then(function (r) {
      var pb = r[0].data, rec = r[1].data;
      D.clear(box);
      box.appendChild(h("div", { class: "card" }, titled("h2", "Documents by plan", "ai_playbooks"),
        pb.by_plan.length ? h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, ["Plan", "Libraries", "Documents", "Approved", "Drafts", "From Scribe", "Drafted by Dela AI"].map(function (x) { return h("th", { text: x }); }))),
          h("tbody", null, pb.by_plan.map(function (x) { return h("tr", null, [x.plan || "", x.libraries, x.playbooks, x.approved, x.drafts, x.from_scribe, x.from_ai].map(function (v) { return h("td", { text: String(v) }); })); })))) : h("p", { class: "muted", text: "No documents yet." }),
        h("p", { class: "small muted", text: "Suggestions waiting for a decision: " + pb.suggestions_open + ". Imports in the last 30 days: " + pb.imports + ". Libraries at their limit: " + pb.at_limit.length + "." })));
      box.appendChild(h("div", { class: "card" }, titled("h2", "Process Recorder", "ai_recorder"),
        rec.by_month.length ? h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, ["Month", "Started", "Finished", "Ready", "Failed", "Abandoned", "Built into documents", "Average minutes", "Uploaded files"].map(function (x) { return h("th", { text: x }); }))),
          h("tbody", null, rec.by_month.map(function (x) { return h("tr", null, [x.month, x.started, x.finished, x.ready, x.failed, x.abandoned, x.built, x.avg_minutes === null ? "" : x.avg_minutes, x.uploads].map(function (v) { return h("td", { text: String(v) }); })); })))) : h("p", { class: "muted", text: "No recordings yet." }),
        h("p", { class: "small muted", text: "Recordings by browser: " + (Object.keys(rec.by_browser).map(function (k) { return k + " " + rec.by_browser[k]; }).join(", ") || "none") + ". Video storage in use: " + mb(rec.storage_bytes) + ". Videos deleted: " + rec.videos_deleted + "." })));
      box.appendChild(connectorCard());
    }).catch(function () { D.clear(box); });
    return box;
  }

  // DELA in ChatGPT and Claude: who is connected, which tools they use, and a Stop button. Never shows tokens or what was asked.
  function connectorCard() {
    var card = h("div", { class: "card" }, titled("h2", "ChatGPT and Claude connections", "ai_connector"), h("p", { class: "muted small", text: "Loading..." }));
    api.get("/admin/mcp").then(function (r) {
      var d = r.data;
      D.clear(card);
      titled("h2", "ChatGPT and Claude connections", "ai_connector").forEach(function (n) { if (n) card.appendChild(n); });
      if (!d.connections.length) card.appendChild(h("p", { class: "muted", text: "Nobody has connected ChatGPT or Claude yet." }));
      else card.appendChild(h("div", { class: "scroll" }, h("table", null,
        h("thead", null, h("tr", null, ["Member", "Workspace", "App", "Connected", "Last used", "Calls (30 days)", "Failed", ""].map(function (x) { return h("th", { text: x }); }))),
        h("tbody", null, d.connections.map(function (c) {
          return h("tr", null, h("td", { text: c.name + " (" + c.bd_member_id + ")" }), h("td", { text: D.SIDE[c.side] || c.side }), h("td", { text: c.client_name }),
            h("td", { text: D.date(c.created_at) }), h("td", { text: D.date(c.last_used_at) }), h("td", { text: String(c.calls_30d) }), h("td", { text: String(c.errors_30d) }),
            h("td", null, h("button", { class: "danger small", onclick: function () {
              if (!confirm("Stop this connection? " + c.name + " will need to connect " + c.client_name + " again.")) return;
              api.post("/admin/mcp/disconnect", { id: c.id }).then(function () { ok("Connection stopped"); card.replaceWith(connectorCard()); }).catch(fail);
            } }, "Stop")));
        })))));
      card.appendChild(h("p", { class: "small muted", text: "Tools used in the last 30 days: " + (d.tools.map(function (t) { return ({ list_playbooks: "list_documents", get_playbook: "get_document", save_playbook_draft: "save_document_draft", draft_playbook_with_dela: "draft_document_with_dela", suggest_playbook_change: "suggest_document_change", export_playbook: "export_document" }[t.tool] || t.tool).split("_").join(" ") + " " + t.calls + (t.failed ? " (" + t.failed + " refused or failed)" : ""); }).join(", ") || "none") + "." }));
    }).catch(function () { D.clear(card); card.appendChild(h("p", { class: "muted small", text: "Connections could not load." })); });
    return card;
  }
  var REFUSED = { wrong_type: "Not really the type its name says", active_content: "Has scripts, macros or hidden files", damaged: "Could not be opened", storage_full: "Over the storage allowance", file_too_big: "Over the file size limit" };

  // ---------- Release Control (test site to Live, owner only, with the release password and a code) ----------

  var controlTimer = null;
  var ctl = { filter: "all", flow: null, data: null, more: false, tips: {}, open: loadOpen() };
  // Which sections are open is remembered in this browser only (it is a convenience, never needed)
  function loadOpen() { try { return JSON.parse(localStorage.getItem("dela.control.open") || "{}") || {}; } catch (e) { return {}; } }
  function saveOpen() { try { localStorage.setItem("dela.control.open", JSON.stringify(ctl.open)); } catch (e) { /* private window */ } }
  var RELEASE_STATUS = { candidate: "Ready to test", tested: "Tested on the test site", approved: "Starting", deploying: "Running now", live: "Live now", failed: "Did not go live", replaced: "Was live before", rolled_back: "Was live before" };
  var RELEASE_ERR = {
    wrong_password: "That release password is not right.", locked: "Too many wrong tries. Pushing is locked for 30 minutes.",
    no_password: "Set your release password first.", not_tested: "Mark this version as tested on the test site first.",
    password_too_short: "Use at least 12 characters.", push_in_progress: "A push is already running. Wait for it to finish.",
    github_not_set_up: "GitHub is not connected for pushes yet. See Live setup on this page.", staging_only: "Pushes start from the test site admin area.",
    not_rollback_target: "You can only go back to a version that was live before.",
    not_compatible: "This version cannot run on today's database. A newer version made a change it does not understand. Ask Claude for a fixed version instead.",
    confirm_needed: "Type RESET to confirm.", report_missing: "Save the ChatGPT test report for this version first. Send it to Claude.",
    watch_in_progress: "Live is still being watched after the last push. You can push again when the watch ends.",
    wrong_code: "That code is not right.", code_needed: "Ask for a new code. The last one was used or ran out.",
    code_locked: "Too many wrong codes. Ask for a new code.", too_many_codes: "Five codes were sent in the last 30 minutes. Wait a little, then try again.",
    bad_project_ref: "The Live project ID is the 20 small letters and numbers in its Supabase address.", bad_item: "That setup step is not known.",
  };
  function relFail(e) {
    var code = e && e.message ? e.message : String(e);
    if (code.indexOf("github_") === 0 && !RELEASE_ERR[code]) { D.toast(app, "GitHub did not start it (" + code + "). Nothing changed on Live.", true); return; }
    D.toast(app, RELEASE_ERR[code] || D.errorText(code), true);
  }

  function askPassword(title, text, onGo) {
    var pw = h("input", { type: "password", autocomplete: "off", "aria-label": "Release password", style: "width:100%" });
    var box = h("div", { class: "drawer", role: "dialog", "aria-label": title },
      h("h2", { text: title }), h("p", { text: text }),
      h("label", { text: "Release password" }), pw,
      h("div", { class: "row", style: "margin-top:14px" },
        h("button", { onclick: function () { var v = pw.value; pw.value = ""; box.remove(); onGo(v); } }, "Confirm"),
        h("button", { class: "ghost", onclick: function () { pw.value = ""; box.remove(); } }, "Cancel")));
    app.appendChild(box);
    pw.focus();
  }

  var STEP_PLAN = {
    push: [["approval", "Your approval checked"], ["tests", "Automatic tests checked"], ["database", "Database additions"], ["api", "Server code switched"], ["switch", "Screens switched"], ["health", "Health check on Live"], ["watch", "Watching Live"]],
    rollback: [["approval", "Your approval checked"], ["tests", "Automatic tests checked"], ["database", "Database checked"], ["api", "Server code switched back"], ["switch", "Screens switched back"], ["health", "Health check on Live"]],
  };
  var ACTIVITY = {
    // Step 94b: a version switched on outside the Push button (how every release is done during the pilot)
    release_version: ["push", function (a) { return a.detail.note ? "Released: " + a.detail.note + (a.detail.added_afterwards ? " (added afterwards from the project's history)" : "") : "Version " + short(typeof a.detail.to === "string" ? a.detail.to : "") + " went live"; }],
    release_recorded: ["push", function (a) { return "Version " + (a.detail.version || "") + " added on the test site"; }],
    release_report_saved: ["push", function () { return "ChatGPT test report saved"; }],
    release_marked_tested: ["push", function (a) { return "Marked " + (a.detail.version || "") + " as tested"; }],
    release_unmarked_tested: ["push", function (a) { return "Unmarked " + (a.detail.version || "") + " as tested"; }],
    release_approved: ["push", function (a) { return (a.detail.action === "rollback" ? "Go back approved: " : "Push approved: ") + (a.detail.version || ""); }],
    release_live: ["push", function (a) { return (a.detail.version || "") + " is live" + (a.detail.action === "rollback" ? " again (went back)" : ""); }],
    release_failed: ["push", function (a) { return (a.detail.version || "") + " did not go live. Live kept the version it had."; }],
    release_watch_passed: ["push", function (a) { return "Watch passed for " + (a.detail.version || ""); }],
    release_watch_stopped: ["back", function (a) { return "Watch of " + (a.detail.version || "") + " stopped for a go back"; }],
    release_auto_back: ["back", function (a) { return "Live went back to " + (a.detail.back_to || "the earlier version") + " by itself"; }],
    release_auto_back_failed: ["back", function (a) { return (a.detail.version || "") + " was unhealthy and going back by itself did not work"; }],
    release_code_sent: ["security", function (a) { return "Code sent for a " + (a.detail.action === "rollback" ? "go back" : "push"); }],
    release_password_wrong: ["security", function (a) { return "Wrong release password or code (" + (a.detail.attempts || 1) + " of 5)"; }],
    release_password_set: ["security", function () { return "Release password set"; }],
    release_password_changed: ["security", function () { return "Release password changed"; }],
    release_claim_refused: ["security", function (a) { return "GitHub's start was refused (" + (a.detail.reason || "") + ")"; }],
    release_setup_ticked: ["settings", function (a) { return "Live setup: " + a.object_id + (a.detail.done ? " ticked" : " unticked"); }],
    live_down: ["health", function () { return "Live stopped answering normally"; }],
    live_up: ["health", function () { return "Live is healthy again"; }],
    pause_on: ["pause", function (a) { return "Paused: " + a.object_id; }],
    pause_off: ["pause", function (a) { return "Turned back on: " + a.object_id; }],
    setting_changed: ["settings", function (a) { return "Setting changed: " + a.object_id; }],
    switch_changed: ["settings", function (a) { return "Switch changed: " + a.object_id; }],
    plan_approved: ["settings", function (a) { return "Plan version approved: " + a.object_id; }],
    plan_restored: ["settings", function (a) { return "Plan restored: " + a.object_id; }],
    staging_reset: ["settings", function () { return "Test site data reset"; }],
  };
  var FILTERS = [["all", "All"], ["push", "Pushes"], ["back", "Go backs"], ["security", "Security"], ["health", "Health"], ["settings", "Settings"], ["pause", "Pauses"]];

  function controlTab(fresh) {
    if (controlTimer) { clearTimeout(controlTimer); controlTimer = null; }
    api.get("/admin/control" + (fresh ? "?check=1" : "")).then(function (r) {
      if (current !== "control") return;
      if (fresh || !ctl.data || !r.data.github) r.data.github = r.data.github || (ctl.data && ctl.data.github);
      ctl.data = r.data;
      drawControl();
      var d = r.data;
      var busy = d.releases.some(function (x) { return x.status === "approved" || x.status === "deploying" || x.watching; });
      // While you type a password or code the page holds still; it refreshes again once you finish or cancel
      if (!ctl.flow) controlTimer = setTimeout(function () { controlTab(false); }, busy ? 5000 : 60000);
    }).catch(fail);
  }

  function short(c) { return c ? String(c).slice(0, 7) : ""; }
  function versionOf(d, commit) {
    var hit = d.releases.filter(function (x) { return x.commit === commit; })[0];
    return hit ? hit.version : commit && commit.length === 40 ? "code " + short(commit) : commit || "None yet";
  }
  function ago(iso) {
    if (!iso) return "Never";
    var m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (isNaN(m)) return "";
    return m <= 0 ? "Just now" : m === 1 ? "1 minute ago" : m < 120 ? m + " minutes ago" : D.dateTime(iso);
  }
  // Plain-language help behind every "?" on Release Control: what it is, and what it tells you
  var HELP = {
    referrals: "Refer and earn: members invite people from Dela AI and from a card on the website member dashboard. When the new member stays on a paid website plan for the hold days, both get Dela AI credit on the side each picked. Outside affiliates are in Partnero.",
    ref_switch: "The referrals switch on the Switches tab. Off hides Refer and earn everywhere. Lawfecta Team only lets you test it. Everyone opens it to all members (after the lawyer has reviewed the rules).",
    ref_list: "Waiting: joined, not yet on a paid plan long enough. Being checked: many invites on one code in a day; approve or reject. Credit earned: both people have credit. Take back adds negative entries; nothing is ever edited.",
    ref_ledger: "Every credit entry, newest first, in dollars. Entries are never changed or deleted. A correction is a new entry.",
    ref_adjust: "Adds or removes credit for one member on one side, with a reason. Owners only. Credit can never go below zero.",
    ref_block: "Stops a member from making invite links, saving invites and earning credit. Credit already earned stays until you take it back.",
    code: "Code you paste here is added to every Dela AI page a member opens: analytics, a chat bubble, a tag manager, a notice. It is not added to this admin area, so a mistake in it can always be fixed here.",
    guide: "A plain-words manual: the two copies of Dela AI, how a version gets to Live, what a push moves, going back, and what every page is for.",
    staging: "This site, while it is in test mode. Only you and the people on its access list use it. Every new version runs here first.",
    staging_health: "Healthy means the test site's database answers and its background helper ran in the last 10 minutes. Worker stopped means scheduled work (emails, reminders, checking Live) is not running. Tell Claude.",
    version_running: "The version this copy is running right now. On the test site it should be the version you are testing. \"code\" plus 7 letters means a build that was not recorded as a version.",
    worker: "Dela AI's background helper runs every minute. It sends emails and reminders, writes the daily summary and checks Live. More than 10 minutes ago means something is stuck.",
    problems: "Emails that failed for good, plus background jobs that gave up after all their retries, in the last 24 hours. 0 is the goal. Any other number: open the Jobs page to see what failed, or ask Claude.",
    paused: "Parts of Dela AI switched off with the emergency pause, for example AI help or payouts. None is normal.",
    live: "Live is a second copy for real members, used when Dela AI runs as two copies. It changes only when you push a tested version from this page. During the pilot there is one site and this card stays empty.",
    live_health: "Healthy: Live answered normally. Not healthy: 3 checks in a row failed, and you were alerted. Waiting for your first push: Live exists but has no Dela AI code yet. Not set up yet: the Live project ID is not entered (see Live setup).",
    live_checked: "When the test site last asked Live how it is doing. It asks every minute.",
    next: "The newest version waiting to go Live, and how far it has come. A green tick is done. The pink step is the next thing to do.",
    steps: "1 Built on the test site: Claude made it and put it here. 2 Automatic tests: GitHub ran every test and they passed. 3 ChatGPT report: your ChatGPT test results are saved with it. 4 You marked it tested: your yes. 5 Pushed: you entered your release password and code. 6 Live and healthy: Live runs it and passed its watch after the push.",
    changes: "What members will notice in this version, in plain words, written by Claude.",
    db: "Database changes that come with this version. Dela AI only adds to the database, so member data is kept and going back to an earlier version stays possible. If a version ever removes or renames something, it says so here, and going back past it is blocked.",
    proof: "Evidence this version works: the automatic test run on GitHub (click to open it) and the ChatGPT test report from your testing.",
    push: "Push to Live sends this version to members. The button works only when every item listed under it is done. You enter your release password, then the 6 digit code sent to you (once email is set up).",
    progress: "Each step of the push, in order, as GitHub does it. If a step fails, Live stays on the version it had. After a push, Live is watched for 15 minutes and goes back by itself if it becomes unhealthy.",
    history: "Every version, newest first. Ready to test and Tested on the test site: not on Live yet. Live now: what members use. Was live before: you can go back to it. Did not go live: the push stopped and Live kept its version. Safe to go back: Dela AI can return to it with no data lost.",
    activity: "Everything important about releases, from the audit log, newest first. Nobody can edit or delete these. Dot colors: green pushes, blue go backs, red security (wrong passwords, codes), pink Live health, amber settings, burgundy pauses. Use the buttons to show one kind.",
    setup: "One-time steps before your first push to Live. Most lines check themselves when you click Check again. A ? means it could not be checked from here, so tick it yourself when it is done.",
    pause: "The emergency pause switches off all of Dela AI, or one part, on Live at once, with no push. You and the Lawfecta Team keep access. You turn it on in the Live admin area.",
    password: "Your release password is asked for every push and every go back. At least 12 characters, kept in your password manager, never pasted in chat. Five wrong tries lock pushing for 30 minutes and email you.",
    reset: "Clears test activity on the test site so you can test again from a clean start. People, plans, settings and versions stay. Live is never touched.",
    ov: "A quick picture of this copy of Dela AI (the test site or Live, shown in the badge at the top): who is using it, what is waiting on a decision, and anything paused or on hold.",
    ov_people: "Everyone who has opened Dela AI at least once on this copy, and how many of them came back in the last 7 days.",
    ov_access: "Members you have let into Dela AI. Everyone else sees a 'not open yet' message. The Lawfecta Team can always get in.",
    ov_denied: "Members who tried to open Dela AI in the last 7 days but are not on the access list. A rising number can mean word is spreading before you open Dela AI.",
    ov_decisions: "Business numbers still marked Open or Suggested in Settings. Open: no decision yet. Suggested: Claude's suggestion waiting for your yes. Needs a gate: only switch on after a check, such as a lawyer review.",
    ov_unmapped: "Dela AI plans not yet linked to a BD membership plan. Until linked, members only get those plans if you give them one on the People page. Linking happens at launch.",
    ov_switches: "Features turned on for anyone (team only, access list, or everyone). Built features stay off until you switch them on.",
    ov_holds: "People with an active hold: their new actions are paused while you check something. Their records stay readable.",
    ov_notices: "Sends a test notice to you, to check that in-app notices and emails work. Email goes through the service named in the email.sender setting.",
    ov_recent: "The latest sign ins, refusals and changes on this copy. The full list is on the Audit log page.",
    ov_pause: "Stops all of Dela AI, or one part, at once, with no push. Members see a short message. The Lawfecta Team keeps working. You get an email each time it is turned on or off.",
    acc: "Who may open Dela AI on this copy. While Dela AI is in testing, only people on this list (and the Lawfecta Team) can get in. Removing someone signs them out at once.",
    acc_add: "Add a member by their BD member ID (BD admin, Members). They can then open this copy of Dela AI. Use member numbers from this site only: every Brilliant Directories site numbers its members separately.",
    acc_list: "Members who may open this copy of Dela AI. Each line shows when they were added and why.",
    people: "Everyone who has opened Dela AI, with their workspaces (attorney, freelancer) and plans. You can give a workspace and plan here for testing, or place a hold.",
    plans: "The eight Dela AI plans, four per workspace. Attorneys and freelancers have separate prices, fees and limits. A change is saved as a draft and applies only when you approve it. Old versions are kept.",
    plans_custom: "A custom plan is a name and a lower platform fee for attorneys or for freelancers. It does not change a member's price or limits: those stay with their own standard plan. Make it, approve it, then give it to a member by their member number or link it to a website plan. Its fee is fixed once approved; retire it to end it.",
    plans_side: "Each column is a plan. Rows show the price, the platform fee this side pays, the BD plan it is linked to, how many members are on it, and every limit. 'No cap' means unlimited.",
    plan_limits: "How much of each feature this plan includes. Empty means no cap. Untick to leave a feature out of the plan.",
    plan_history: "Earlier approved versions of this plan. Restore brings one back as a new version (needs your release password), so nothing is lost.",
    plan_link: "The BD membership plan ID that gives members this Dela AI plan. Find it in BD admin under Membership Plans. Left empty until launch.",
    plan_fee: "The percent of each project price this side pays to Lawfecta. Each side pays its own fee. The minimum fee per side is a separate setting (fees.floor_cents_per_party).",
    settings: "Every business number Dela AI uses, grouped by topic. Changing one keeps the old value in its history, records your decision, and can be undone. Click Change on a line to edit it or see its history.",
    settings_status: "Confirmed: you approved it. Suggested: Claude's suggestion, waiting for your yes. Open: not decided yet; Dela AI uses a safe default. Needs a gate: only turn on after a check, such as a lawyer review.",
    settings_group: "Click Show to see the settings in this group. Each line has its key, where the number came from, its value and its status.",
    switches: "Built features stay off until you switch them on. Off: nobody. Lawfecta Team only: you test it first. Access list: testers and early members. Everyone: all members with a plan.",
    team: "People who run Dela AI. Owner: everything, including pushes. Reviewer: checks attorneys and milestones. Support: access list, holds, jobs. Finance: payments and holds. Growth: the attorney pipeline and its connector, nothing else.",
    move: "Members of the old website are read into Dela AI so they can be moved to this one. This page reads and previews only. The old site's key is a Supabase secret, never typed here.",
    move_read: "Dela AI reads every member of the old site, both sites' plans and the old site's categories. It keeps names, contact details, the listing's text, the plan, the status and picture addresses. It never reads a password, a card or an invoice.",
    move_plans: "One line for each plan members have on the old site. Choose the plan on this site that those members get, or \"Do not move\". The Dela AI side (attorney or freelancer) follows from the plan you choose.",
    move_cats: "Categories are matched by their names and where they sit (top category, then the one under it). Only categories that members use and that have no match are listed.",
    move_examples: "Three examples drafted by Lawfecta: new client intake, a conflict check and a monthly billing review. They name no client and no firm. An attorney gets the one you choose as a draft; it is never approved for them, and every step is marked as Dela AI's suggestion until they confirm it.",
    move_run: "A member who is already on this website with the same email is linked, never made twice. A member the website refuses is listed with the reason and can be tried again. Pausing stops after the members being made right now.",
    move_preview: "Emails are compared without regard to capital letters. When two members of the old site share an email, the one who logged in last moves. A member whose email is already on this site is linked to that account instead of being made again.",
    pipeline: "The attorneys the team is working, by their website member number. A person records that outreach went out. Dela AI reads the rest from what happened: the attorney has a workspace (claimed), opened a gig, got a proposal, signed an agreement.",
    pipeline_counts: "For this week, Monday to Sunday: how many attorneys reached each stage in the week, how many ever did, and how many sit at each stage today. The Team connector gives the same numbers for any period.",
    pipeline_stalled: "Attorneys who have gone too long without the next step, oldest first. This is the follow-up list. \"Record follow-up\" writes down that someone reached out; it sends nothing.",
    pipeline_add: "Type website member numbers (the member ID in Brilliant Directories). Dela AI reads each listing from the website and adds the attorney. Adding again refreshes the listing's facts.",
    pipeline_list: "Every attorney in the pipeline with the stage they are at and the day each stage was reached. An empty day means it has not happened. \"Take off the list\" removes someone added by mistake or for a test from the list and the counts; nothing is deleted, and adding the number again puts them back.",
    pipeline_budget: "What Dela AI has spent this calendar month on Lawfecta's AI key to draft master documents for attorney claim listings, against the budget an owner sets in Settings (section Pipeline). All of the budget can be used in one day. When it is used up, drafting stops until the 1st of the next month or until the budget is raised. A master is drafted once and copied to every attorney in its set for free. The table under it lists each set, how many of its documents are drafted, and how many attorneys wait for it or already have it.",
    pipeline_profile_links: "Every claim listing on the website with its claim page link, ready to copy and share, and the link to any member's Dela AI page by member number. The website's own profile pages now send visitors to these pages, so the old website profile never shows. After you import members in the website's back office on a claim plan, click \"Read new listings from the website\": Dela AI keeps each new listing, checks it for duplicates and for people who asked not to be listed, and puts every attorney listing in the pipeline as \"Listing built\". \"Copy the list for a sheet\" copies the listings you see, with member number, kind, name, company, city, state and public link. Which website plans are claim plans is set under Settings, section Pipeline.",
    pipeline_activity: "Each thing the team or Dela AI did with claim listings and the pipeline on the day you pick: sheets checked, listings created, corrected or taken down, claim links made, profile sections written, attorneys added, emails and follow-ups recorded, and listings claimed by their members. Each line shows the website member number and who did it. Nothing is emailed.",
    pipeline_prepared: "Claim listings the team prepared from a spreadsheet through the Team connector in ChatGPT or Claude: services, promotions, articles, headline, summary, experience and skills. While the setting \"profile sections the team writes show on the claim page at once\" is Yes, they show at once; otherwise drafts wait for approval. Approve or take one back here; when the person claims, the approved sections become their own profile, and its promotions and articles wait on their Profile page for them to add.",
    pipeline_claim_links: "Private links to the Dela AI claim page, one for each claim listing. The person opens the link, gets a 6-digit code at the listing's email, and claims it with no password. They move to the Free plan with a trial (Pro, Attorney Pro or Agency Business), and Dela AI fills their profile from the listing. Links never expire: one stops working when the listing is claimed, taken down, or made inactive on the website. A claim listing's own page can also carry a \"Claim this listing\" button.",
    pipeline_claims: "Claim listings are profiles on the website for people who have not signed up yet, which they can claim. The Team connector checks the rows of a sheet and keeps each batch here. While the setting \"a checked sheet starts creating its ready rows at once\" is Yes, the ready rows are created on the website right away; otherwise a click on \"Create these listings\" starts them. An owner, and Growth while the setting allows it, can create, correct, take down and make claim links. Once someone claims their listing it is theirs to change.",
    pipeline_connect: "A connector for the team's own ChatGPT or Claude. It reads this page's numbers and records outreach. It cannot send email, post a gig, hire, or touch money.",
    team_add: "Add a team member by BD member ID and role. They must have opened Dela AI once first.",
    holds: "A hold pauses new actions for one person (and later hiring and payments) while you check something. Release it with a note on what you checked.",
    audit: "Every sign in, refusal and change, newest first, with who did it. Nobody can edit or delete these lines, so it is the record if anything is ever questioned.",
    verify: "Attorney licenses and freelancer LinkedIn profiles waiting for a check. For a license: open the state bar's own lookup, check the number, the name and that the license is active, then record how the attorney showed it is theirs: an email that matches the bar record, an email at the firm's own domain (never Gmail, Yahoo and similar), or the 10 minute video call. For LinkedIn: the name matches the Dela AI profile and LinkedIn shows its verified badge. Never ask for ID documents.",
    meet: "Meetings and messages between attorneys and freelancers on gigs. Upcoming meetings with their meeting room status, reports and blocks from members, and members with repeated late cancels or no-shows. The Lawfecta Team never joins meetings. Held messages wait in the Gigs tab.",
    reviews: "Reviews after completed engagements, reviews from past clients outside Lawfecta, benches and member webhooks. Decide held reviews and responses, reported reviews and appeals under the policy: a negative opinion stays up; only client information, threats, hate or harassment, impersonation, contact details or payment outside Lawfecta are held or removed. Every decision needs a reason, which the members see and which is kept. Spot check past-client bar numbers on the state bar website. See webhook endpoints that paused after repeated failures.",
    pay: "Money on Dela AI engagements, through Stripe (test mode until the live_payments switch is on). Totals from the ledger, milestones waiting for a human review (pass sends it to the attorney; needs more work sends it back), disputes after their notice period (split the held money between the freelancer and the attorney), open chargebacks, failed payments, payouts waiting for the freelancer's Stripe setup, reviews past their deadline and money held a long time.",
    gigs: "Flex Gigs on Dela AI. Open gigs with their proposals and matches, proposals sent this month by plan, and messages Dela AI held because they may plan work, contact or payment outside Lawfecta (against the terms). Deliver a held message if it is fine, or keep it from being delivered (the member is told). Pause a gig to stop new proposals while you check it.",
    catalog_sheet: "The Google Sheet the Team keeps the catalog in. Dela AI reads its Tools tab (published to the web as CSV) on a schedule and when you click \"Read the sheet now\", with the same checks as an uploaded file. A sheet with a mistake changes nothing and the line says the row and column. A read that removes many tools at once waits for \"Confirm and replace the catalog\". \"Download the current catalog\" gives the CSV of what Dela AI uses now.",
    catalog_suggest: "Tools members added that are not in the catalog, with how many firms use them (never who). \"Looks like\" names a catalog tool it may be the same as. \"Copy as a row\" copies a row to paste on the sheet's Tools tab. When the Apps Script is set up, Dela AI also writes them on the sheet's \"Suggested by members\" tab.",
    catalog: "The Lawfecta tech catalog. Upload one CSV with every tool (the columns are in docs/templates/tech-catalog-guide.md on GitHub). A new upload replaces the whole list: Dela AI shows what will be added, changed and removed, and nothing changes until you click Confirm. Every earlier version is kept. Dela AI recommends only active tools from this list. Pause a tool to stop recommending it until the next upload.",
    aifiles: "How members use Dela AI and files. You see counts, key status and file names, never a member's key and never what a file says.",
    ai_models: "Which AI runs Dela AI on Lawfecta's key, and so which provider Lawfecta pays. Choose a model for OpenAI and one for Claude, then say which is the main AI; the other is the secondary. With the secondary on, a request the main provider could not answer (down, too busy, out of credit, key refused) runs once on the secondary. The lists come from the providers and refresh every day. Members who use their own key are not affected. Owners only.",
    ai_usage: "Every AI call this month by workspace and plan. Lawfecta's key uses members' included credits; a member's own key or a firm key costs Lawfecta nothing. Tokens are the provider's measure of how much text was read and written.",
    ai_keys: "Members who added their own OpenAI or Claude key. Only the provider and whether it works are shown. Not working means the provider refused the key or it ran out of credit; the member is reminded after a few days.",
    ai_errors: "The last 50 AI calls that failed and why, in the provider's words: bad key, no credit, provider down, rate limited.",
    ai_storage: "File storage used by each attorney's firm against their plan's allowance. Files in the trash count until the trash empties.",
    ai_held: "Files that looked like they hold client information. They stay with the member, who confirms there is none or removes the file. The AI does not use them until then.",
    ai_playbooks: "How many documents each plan's libraries hold, how many are approved, and where they came from. Counts only; the Lawfecta Team never reads members' documents here.",
    ai_connector: "Members who connected Dela AI to ChatGPT or Claude. The connector reads documents, saves drafts and suggests changes; changes are accepted on the Dela AI website. Stop ends one connection at once. To stop all of them, use the emergency pause (ChatGPT and Claude connector) or the mcp_connector switch.",
    ai_recorder: "Recordings by month: started, finished uploading, ready for review, failed analysis, abandoned (never finished after a day), and built into a document. Use this to judge whether a desktop helper is worth building later.",
    ai_refused: "Files Dela AI did not keep, with the reason. These are deleted from storage straight away.",
    discussions: "Every Community discussion in one list, reported ones first. \"Manage\" on a row pins it to the top of its space, closes it (it stays readable and takes no more replies), changes its label, moves it to another space, removes it or puts it back, and shows what its posts said before each edit. The \"Labels\" card at the bottom is the list members pick from.",
    // Step 146
    resources: "The Community catalog \"Resources & templates\". Add a link or a file, say who it is for (attorneys, freelancers and agencies, or everyone) and who may open it, set its order and its category, and hide it when it is out of date. A file is checked, kept privately and reaches a member only as a download link that works for a few minutes. Never upload a client's file or any sensitive data.",
    vault: "The Member Vault in Community. There are two vaults that never mix: one for attorneys, one for freelancers and agencies. Each has a source (the Beacon embed code now; later a page of the Lawfecta website) and its own on and off. While a vault is off or has no source, members see \"Coming soon\". Dela AI keeps only the address inside an embed code, and only from a host on the list shown on the page. Every change is written to the audit log.",
    programs: "The programs sold on the website as digital products, with the course on Heights Platform. \"Create program\" starts one; \"Open\" on a row shows its details, its headings and tools, and its enrollments. A tool is a page on the Lawfecta website: paste its path. \"Enroll member\" adds a member by hand with a note, and \"Remove\" ends their access and adds a record to the history. \"Purchases to look at\" holds a purchase or refund the website reported that could not be placed. Members see their programs in Community, under Learning, when the switches community_hub and community_programs are on.",
    // Step 150
    products: "The courses and products Lawfecta sells on the website, which members see in Community under Learning, \"Courses & Products\". Attorneys get one list and freelancers and agencies another; each comes from its own post type on the website. Dela AI copies them by itself, and \"Read from the website now\" copies them at once. \"Show fields\" on a row lists what the website sent for that product, so the field names in Settings can be corrected. Products are edited on the website, not here.",
    jobs: "Background work Dela AI does on its own, such as sending emails, reminders and the daily summary. It runs every minute and retries problems with longer waits.",
    health: "Dela AI asks Stripe, the website and the email service whether they answer, asks Stripe how recent refunds ended, and looks in its own database for failed jobs, emails, payments, payouts and refunds. Change how often in Settings, \"Hours between two checks\".",
    jobs_problems: "About background jobs only, not about the six-hour check above. Jobs that are waiting to retry (delayed), failed for good (dead) or failed once. The last error says why. Dead jobs count in Problems, last 24 hours on Release Control.",
    job_queued: "Waiting for the next minute's run.",
    job_running: "Being done right now.",
    job_succeeded: "Done.",
    job_delayed: "Failed and will try again later, with a longer wait each time.",
    job_dead: "Failed every try and stopped. Look at Problems below, or ask Claude.",
    job_canceled: "Stopped on purpose, for example an email that could not be sent and should not be retried.",
  };

  // Team help (2026-11-29): a short "How this page works" panel at the top of seven pages, for the Lawfecta Team.
  // Every button and card name below is written as the page shows it. Change the words here; nothing else needs to change.
  var TEAM_HELP = {
    todo: [
      "What it is for: every check that waits on the Lawfecta Team, oldest first: LinkedIn checks, license checks, yearly license re-checks and agency business checks.",
      "Each line says how many working days it has waited. The target at the top of the page comes from the setting verify.target_business_days. A red badge that says \"over the target\" means the member has waited longer than that.",
      "\"Do it now\" opens the page where the check is done (Verification or Agencies) and scrolls to that member's card. You decide there. If someone did it in the meantime, the page says \"That item is no longer waiting.\"",
      "Opening a line changes nothing and tells the member nothing. The member hears from Dela AI only when you click a decision button on Verification or Agencies.",
      "The \"Daily summary\" card (owners only) shows the latest list of what waits, made each morning. Tick \"Show it in my notifications\", \"Send it to me by email\", or both, then click \"Save my choices\". With both unticked the summary is still kept here, and safety reminders still arrive.",
      "Mistake to avoid: leaving a check over the target with no word to the member. If you need more from them, use \"More needed\" (Verification) or \"Ask for a change\" (Agencies) so they know what to do.",
    ],
    verify: [
      "What it is for: attorney bar licenses and freelancer LinkedIn profiles that wait for a person to check them. Never ask anyone for ID documents.",
      "Card \"Freelancer LinkedIn checks\": open the LinkedIn link on the member's card. Tick \"The name on LinkedIn matches\" when the name matches the name on the Dela AI profile, and \"LinkedIn shows its verified badge\" when the badge is there. \"Checked\" works only with both ticks.",
      "\"More needed\" and \"Not verified\" need a reason of a few words in the box \"Reason the freelancer will see\". The freelancer gets a notice with your reason and fixes it on their Profile.",
      "Card \"Attorney licenses\": open the state bar's own lookup and check the number, the name and that the license is active. When the attorney pasted a link to their state bar profile, the card shows it with its website name: use it only when that website is the state bar's own, and remember the link does not show the license is theirs. Then choose how the attorney showed it is theirs: \"The email matches the state bar record\", \"The email is at the firm's own domain\" (never Gmail, Yahoo and the like) or \"We had the video call\", and click \"Verify\".",
      "An email choice works only once the attorney has confirmed the email (the card says \"confirmed\"). If the card says they asked for the video call, hold the video call first, then choose \"We had the video call\". \"More needed\" and \"Not verified\" need a reason in the box \"Reason the attorney will see\".",
      "A yearly re-check shows \"Still active: re-check done\" in place of \"Verify\". A red notice about the same license number on another account means: find out which account is real first. Verifying it then needs a note.",
      "What the member sees after: their Profile shows the check passed (\"Verified\" for a license), or \"We need a little more\" with your reason, or \"Not verified\". They also get a notice. You cannot decide on your own account's check.",
      "Card \"Verified on the website\" (top): a member you mark Verified in the website's own admin area counts as verified here within the hour, or at once with \"Read now\". Freelancers and agencies then show in Talent; attorneys may post gigs. Claim listings never count. Take the mark off on the website to undo it.",
    ],
    agencies: [
      "What it is for: every agency (a freelancer on Freelancer Business who set up an agency), with its business details, seats, benches and the jobs it gave to its bench.",
      "The business check is done once per agency. Compare \"Business name\" and \"State\" on the agency's line with the state's own business search. The badge says \"Not checked yet\", or \"Checked\" with the date.",
      "\"Business details are right\" marks the agency checked and tells the owner. A gig the agency posted that waits for its checks goes live by itself once this check and the owner's LinkedIn check are both done.",
      "\"Ask for a change\" needs a note in the box \"Note (shown to the owner if the details need a change)\". The owner sees your note and is asked to change the details. Say exactly what is wrong.",
      "\"Save seat limit\" gives one agency more or fewer seats than its plan allows. Empty the box and click \"Save seat limit\" again to go back to the plan's limit.",
      "\"Agency benches and splits\" and \"Bench assignments\" further down are for reading only. A split is private between the agency and the freelancer; never share it with the attorney.",
    ],
    catalog: [
      "What it is for: the tools Dela AI recommends, kept in a Google Sheet (card \"Google Sheet\" near the top) or uploaded as a CSV (\"Upload a new catalog\"; nothing changes until \"Confirm and replace the catalog\"), the website categories, the tools members suggest, and the card \"Help addresses Dela AI reads\" near the bottom.",
      "Card \"Google Sheet\": the owner pastes the sheet's published CSV link in \"Google Sheet link (published as CSV)\" and clicks \"Save\". Dela AI reads it at once, then by itself on the schedule in the setting catalog.sheet_sync_minutes; \"Read the sheet now\" reads it at once. The line under the title says what the last read did, for example \"Read 10:14 AM: 33 tools, 1 changed (Clio Manage: lawfecta_partner Yes)\". A sheet with a mistake (\"Maybe\" where Yes or No goes) changes nothing: the line names the row and column and the owner and support get one notice. A new category is accepted and named.",
      "\"Waiting for you: the sheet would remove 5 tools\": a read that removes more tools than the setting catalog.sheet_max_removals waits. Check the sheet first (a deleted row, or a sort that cut rows off), then \"Confirm and replace the catalog\" or \"Cancel\" (the catalog stays as it was until the sheet changes). While a link is saved, change tools in the sheet: its next change replaces an uploaded file and undoes a \"Pause\" unless the sheet says paused. \"Download the current catalog\" gives the CSV of what Dela AI uses now.",
      "Card \"Suggested by members\": tools members added that are not in the catalog, with how many firms use them (never who) and \"Looks like\" when it may be a catalog tool under another name. To add one, click \"Copy as a row\", paste it on the first empty row of the sheet's Tools tab, and fill in the category and the other columns. When the Apps Script web address and the secret CATALOG_SHEET_SECRET are set, Dela AI also writes the suggestions on the sheet's \"Suggested by members\" tab; the line above the table says if they are not sent and why.",
      "\"Help addresses Dela AI reads\": the public help site Dela AI reads for each product. \"Proposed\" (from Claude's starting list, or found or pasted while reading for a firm) is used for that firm only. \"Confirm\" when you opened it and it is the product's real public help site: it is then used for every firm with that product (one per product). \"Reject\" a sales page, login page or another product. \"Add and confirm\", at the bottom of the card, adds a product and its https help address, confirmed at once.",
      "Some help sites block automatic readers. The column \"Last tried\" then shows a red \"Blocks readers\" and the date Dela AI last tried; the attorney reads that the Lawfecta Team adds what Dela AI needs. \"Review now\" on a confirmed address reads it again at once, with its changelog and release notes; Dela AI also does this by itself every 6 months.",
      "\"What Dela AI knows when a help site cannot be read\", below it: pick the tool, then add its guides (PDF, Word, text), videos with their transcript, links and a short note. Never upload client information. Dela AI writes the tool's note from them, and every firm with that tool gets it. \"Edit the note\", \"Write the note again\" and \"Remove the note\" are under the note.",
      "Mistake to avoid: confirming an address you have not opened yourself. A wrong confirmed address gives every firm with that product the wrong steps.",
    ],
    jobs: [
      "What it is for: the work Dela AI does by itself. Background jobs (emails, reminders, the daily summary) run every minute. A job that fails is tried again, with a longer wait each time.",
      "The tiles at the top count jobs by state: queued, running, succeeded, delayed (will try again), dead (gave up after every try) and canceled. Click a \"?\" for each one.",
      "Card \"Six-hour check\": on the schedule in the setting health.check_hours, Dela AI checks Stripe, Stripe mode, the website, the old website, the email service, refunds, the code and its own database. Each line shows \"OK\" or \"Look\" with a note. When something is wrong you get an email at once, and again each day it stays wrong.",
      "The \"Email service\" line should say \"Brevo answered.\" If it says emails are only written to the log, no email reaches anyone: open Claude Code (the Claude session that builds Dela AI for you). \"Run the check now\" runs the whole check at once; look again in a minute.",
      "Cards \"Guided path for new freelancers\", \"Guided path for new attorneys\" and \"Guided path for new agencies\": how many people reached each screen of \"Get started\". Counts only, no names. The percent is of the people who opened the first screen.",
      "\"Chose to fill in the profile themselves\" (for agencies, \"Chose to set up the agency themselves\") counts people who put the path away. A big drop between two screens shows where people stop.",
      "Card \"Job problems\": jobs that failed, with the last error. Dead jobs also count in \"Problems, last 24 hours\" on Release Control. For any dead job, open Claude Code (the Claude session that builds Dela AI for you).",
    ],
    training: [
      "What it is for: what Dela AI knows when it helps an attorney build a playbook. \"Category training\" holds training for each top-level category of the website. \"State rules\" holds what a playbook must contain in one state. Dela AI uses only what is Live, and only while the switch dela_training is on.",
      "\"Category training\": choose the category under \"Top-level category\", then click \"+ Add training\" or \"Edit\" on a line. Write what to ask, the issues to spot, the controls to propose and good practice. A marketing conversation gets marketing training and never the training of another category.",
      "\"State rules\": click \"+ Add state rule\". Choose the state (\"All states (US)\" for every state), write the topic, tick the categories, add trigger words, write \"What the playbook must contain\", paste the \"Source link\" and set the dates. A rule is used only from \"Effective from\" to \"Effective until\".",
      "The three buttons on each form: \"Save draft\" keeps your words and takes the entry out of use. \"Make live\" saves and puts it in use from Dela AI's next answer. \"Retire\" takes it out of use and keeps it in the list. Every save is a new version and the old ones are kept.",
      "What the attorney sees after: Dela AI's questions fit the category, shown as its focus. For a Live rule of the firm's state, Dela AI recommends it in plain words, names the source and asks the attorney to confirm. Once confirmed it is written into the playbook at its step; until then it shows as \"Attorney to verify\".",
      "Mistakes to avoid: making a rule Live before you opened its source and read it yourself, and writing about a client. Never enter sensitive data here.",
    ],
    control: [
      "What it is for: the versions of Dela AI in one place. A version is one build of the code with a name, plain notes (\"What changes for members\"), its \"Database changes\" and its \"Proof it works\".",
      "How releases are made: Claude builds the version, GitHub runs every automatic test, and Claude records the version here and puts it on the site. During the pilot there is one site (card \"One site for the pilot\"), so the Live card and \"Push to Live\" are not used.",
      "The card for this site shows \"Version running\", \"Worker last ran\" (the worker runs every minute, so a time many minutes old means something is stuck) and \"Problems, last 24 hours\" (0 is the goal; for any other number open Jobs).",
      "\"Next version\" shows the six \"Steps to Live\". When a second copy is set up, the owner ticks \"I tested this version on the test site and it is ready\", clicks \"Push to Live\", and types the release password (and a code, when codes are on).",
      "\"Version history\" lists every version, newest first. \"Go back to this\" (owner only, with the release password) returns Live to an earlier version. Member data is always kept.",
      "\"Activity\" (click \"Show\"): pushes, go backs, wrong passwords, Live health, settings and pauses, from the audit log. Use its buttons to show one kind. Nobody can edit it.",
      "Release password: set it in \"Set your release password\" or change it in \"Change your release password\". At least 12 characters, kept in your password manager, never pasted in chat. Too many wrong tries lock pushing for a while and email you.",
    ],
  };
  // The panel starts closed; this browser remembers open or closed for each page (pref keeps it, inside try/catch)
  function pageGuide(key) {
    var lines = TEAM_HELP[key];
    if (!lines) return null;
    var open = pref("guide_" + key) === true;
    var list = h("ol", { class: "small", id: "pg-" + key + "-body", hidden: !open, style: "margin:10px 0 0;padding-left:22px;line-height:1.5" }, lines.map(function (t) { return h("li", { style: "margin:0 0 6px", text: t }); }));
    var btn = h("button", { class: "ghost small", type: "button", id: "pg-" + key + "-btn", "aria-expanded": String(open), "aria-controls": "pg-" + key + "-body" }, (open ? "Hide: " : "") + "How this page works");
    btn.addEventListener("click", function () {
      var opening = list.hidden;
      list.hidden = !opening;
      btn.setAttribute("aria-expanded", String(opening));
      btn.textContent = (opening ? "Hide: " : "") + "How this page works";
      pref("guide_" + key, opening);
    });
    return h("div", { class: "card", id: "pg-" + key, style: "padding:10px 14px" }, btn, list);
  }

  // A page title with its "?" (each admin tab)
  function pageHead(title, key) {
    var t = tipPair(key);
    return [h("div", { class: "row", style: "margin:18px 0 4px" }, h("h1", { style: "margin:0" }, title, t[0] ? " " : null, t[0])), t[1]];
  }

  // A "?" button and the help box it opens. The box stays open across the page's own refreshes.
  function tipPair(key) {
    // The shared help tip from dela-core.js; the admin remembers which tips are open
    return D.helpTip(HELP[key], "What does this mean?", function (open) { if (open) ctl.tips[key] = 1; else delete ctl.tips[key]; }, !!ctl.tips[key]);
  }

  function kv(label, value, key) {
    var t = tipPair(key);
    return h("div", null, h("span", { class: "muted small" }, label, t[0] ? " " : null, t[0]), h("b", { text: String(value) }), t[1]);
  }

  // A heading with its "?" and anything else on the same line; the help box opens under the line
  function titled(tag, title, key, extra, attrs) {
    var t = tipPair(key);
    return [h("div", { class: "row" }, h(tag, Object.assign({ class: "grow", style: "margin:0" }, attrs || {}), title, t[0] ? " " : null, t[0]), extra || null), t[1]];
  }

  // A card that folds open and closed with a Show / Hide button; the choice is remembered
  function section(id, title, key, defaultOpen, badge, content) {
    var open = ctl.open[id] === undefined ? defaultOpen : !!ctl.open[id];
    var inner = h("div", { id: "sec-" + id, class: "secbody", hidden: !open }, content);
    var toggle = h("button", { class: "ghost small", type: "button", "aria-expanded": String(open), "aria-controls": "sec-" + id }, open ? "Hide" : "Show");
    toggle.addEventListener("click", function () {
      var opening = inner.hidden;
      inner.hidden = !opening;
      toggle.setAttribute("aria-expanded", String(opening));
      toggle.textContent = opening ? "Hide" : "Show";
      ctl.open[id] = opening;
      saveOpen();
    });
    var head = titled("h2", title, key, h("span", { class: "row", style: "gap:8px" }, badge || null, toggle));
    return h("div", { class: "card", id: id }, head[0], head[1], inner);
  }

  var SITE_NAME = (location.hostname || "this site").split("www.").join("");
  function envCards(d) {
    var s = d.here;
    var sb = tipPair("staging_health");
    var staging = h("div", { class: "card env" },
      titled("h2", "This site: " + SITE_NAME, "staging", h("span", { class: "row", style: "gap:6px" }, h("span", { class: "badge " + (s.worker_ok ? "C" : "bad"), text: s.worker_ok ? "Healthy" : "Worker stopped" }), sb[0])),
      sb[1],
      h("p", { class: "muted small", style: "margin-top:6px", text: "You and your testers. Every new version goes here first." }),
      h("div", { class: "kv" }, kv("Version running", versionOf(d, s.code_version), "version_running"), kv("Worker last ran", ago(s.worker_last_run), "worker"),
        kv("Problems, last 24 hours", s.problems_24h, "problems"), kv("Paused areas", (s.paused || []).length ? s.paused.join(", ") : "None", "paused")));
    var L = d.live || {};
    var state, cls;
    if (!d.live_ref) { state = "Not set up yet"; cls = "O"; }
    else if (!L.checked_at) { state = "Checking soon"; cls = "O"; }
    else if (L.down) { state = "Not healthy"; cls = "bad"; }
    else if (L.ok) { state = "Healthy"; cls = "C"; }
    else if (!L.ever_ok) { state = "Waiting for your first push"; cls = "O"; }
    else { state = "Checking again"; cls = "O"; }
    var paused = L.paused && L.paused.length ? L.paused.join(", ") : L.paused_all ? "all" : "None";
    var lb = tipPair("live_health");
    var live = h("div", { class: "card env" },
      titled("h2", d.live_ref ? "Live" : "Live: second copy, not set up", "live", h("span", { class: "row", style: "gap:6px" }, h("span", { class: "badge " + cls, text: state }), lb[0])),
      lb[1],
      h("p", { class: "muted small", style: "margin-top:6px", text: "Members on the access list. Changes only when you push." }),
      h("div", { class: "kv" }, kv("Version running", L.code_version ? versionOf(d, L.code_version) : "None yet", "version_running"), kv("Checked", L.checked_at ? ago(L.checked_at) : "Not yet", "live_checked"),
        kv("Problems, last 24 hours", L.problems_24h === undefined ? "Not known yet" : L.problems_24h, "problems"), kv("Paused areas", paused, "paused")),
      L.error && !L.ok && L.ever_ok ? h("p", { class: "small", style: "color:var(--bad);margin-top:8px", text: "Last answer: " + L.error }) : null);
    return h("div", { class: "envs" }, staging, live);
  }

  function liveRelease(d) { return d.releases.filter(function (x) { return x.status === "live"; })[0] || null; }

  function nextRelease(d) {
    return d.releases.filter(function (x) { return ["candidate", "tested", "failed", "approved", "deploying"].indexOf(x.status) >= 0 || (x.status === "live" && x.watching); })[0] || null;
  }

  function pushBlockers(d, x) {
    var why = [];
    var running = d.releases.some(function (y) { return y.status === "approved" || y.status === "deploying"; });
    if (!d.password_set) why.push("Set your release password (below).");
    if (d.locked_until) why.push("Locked until " + D.dateTime(d.locked_until) + " after too many wrong tries.");
    if (x.status !== "tested") why.push("Tick that you tested it on the test site.");
    if (d.settings.require_report && !x.test_report) why.push("The ChatGPT test report is not saved yet. Send it to Claude.");
    if (running) why.push("Another push is running.");
    if (d.releases.some(function (y) { return y.watching; })) why.push("Live is still being watched after the last push.");
    if (!d.secrets.github_repo || !d.secrets.github_token || !d.secrets.ci_secret) why.push("GitHub is not connected for pushes yet (see Live setup).");
    return why;
  }

  function stepper(d, x) {
    var tested = ["tested", "approved", "deploying", "live"].indexOf(x.status) >= 0;
    var pushed = ["approved", "deploying", "live"].indexOf(x.status) >= 0;
    var left = x.watching ? Math.max(0, Math.ceil((new Date(x.watch_until).getTime() - Date.now()) / 60000)) : 0;
    var defs = [
      ["Built on the test site", D.date(x.created_at), true],
      ["Automatic tests passed", x.tests_url ? "Passed" : "Not yet", !!x.tests_url],
      ["ChatGPT report saved", x.test_report ? "Saved" : d.settings.require_report ? "Needed before a push" : "Optional", !!x.test_report],
      ["You marked it tested", tested ? D.date(x.tested_at) || "Done" : "Waiting on you", tested],
      ["Pushed with your password" + (d.settings.email_code ? " and code" : ""), pushed ? (x.approved_by || "Done") : "Not yet", pushed],
      ["Live and healthy", x.watching ? "Watching, " + left + (left === 1 ? " minute" : " minutes") + " left" : x.status === "live" ? "Done" : "Not yet", x.status === "live" && !x.watching],
    ];
    var firstOpen = -1;
    defs.forEach(function (s, i) { if (firstOpen < 0 && !s[2]) firstOpen = i; });
    var st = tipPair("steps");
    return [h("div", { class: "row", style: "margin-top:12px" }, h("span", { class: "small", style: "font-weight:700" }, "Steps to Live ", st[0])), st[1], h("ol", { class: "steps", "aria-label": "Steps to Live" }, defs.map(function (s, i) {
      return h("li", { class: s[2] ? "done" : i === firstOpen ? "now" : "" }, h("i", { "aria-hidden": "true", text: s[2] ? "✓" : String(i + 1) }),
        h("div", { text: s[0] }), h("div", { class: "muted small", style: "font-weight:400", text: s[1] }));
    }))];
  }

  function progress(x) {
    var plan = STEP_PLAN[x.action === "rollback" ? "rollback" : "push"];
    var seen = {};
    (x.steps || []).forEach(function (s) { seen[s.key] = s; });
    var doneCount = plan.filter(function (p) { return seen[p[0]] && !(p[0] === "watch" && x.watching); }).length;
    var running = x.status === "approved" || x.status === "deploying" || x.watching;
    var nowIdx = -1;
    plan.forEach(function (p, i) { if (nowIdx < 0 && (!seen[p[0]] || (p[0] === "watch" && x.watching))) nowIdx = i; });
    var title = x.status === "approved" ? "Waiting for GitHub to start" : x.status === "deploying" ? (x.action === "rollback" ? "Going back to " : "Pushing ") + x.version : x.watching ? "Live runs " + x.version + ". Watching it now." :
      x.watch_result === "went_back" ? "Live went back to " + (x.previous_version || "the earlier version") + " by itself" : x.status === "failed" ? x.version + " did not go live. Live kept the version it had." : "Live runs " + x.version;
    return h("div", { class: "flow", "aria-live": "polite" },
      titled("h3", title, "progress"),
      h("div", { class: "bar", role: "progressbar", "aria-label": "Push progress: " + doneCount + " of " + plan.length + " steps done", "aria-valuemin": "0", "aria-valuemax": String(plan.length), "aria-valuenow": String(doneCount) }, h("span", { style: "width:" + Math.round(doneCount / plan.length * 100) + "%" })),
      h("ul", { class: "list small" }, plan.map(function (p, i) {
        var s = seen[p[0]];
        var mark = s && !(p[0] === "watch" && x.watching) ? (s.ok === false ? "!" : "✓") : running && i === nowIdx ? "…" : "";
        return h("li", { class: "row", style: "padding:6px 0" }, h("span", { class: "tick" + (mark === "✓" ? " ok" : mark === "…" ? " now" : mark === "!" ? " bad" : ""), text: mark }), h("span", { text: s ? s.text : p[1] }));
      })),
      x.deploy_log ? h("details", null, h("summary", { class: "small", text: "Full push log" }), h("pre", { class: "small", style: "white-space:pre-wrap", text: x.deploy_log })) : null);
  }

  function flowPanel(d, x, action) {
    var f = ctl.flow;
    var lv = liveRelease(d);
    var title = action === "push" ? "Push " + x.version + " to Live" : "Go back to " + x.version;
    var text = action === "push" ? "Members on Live get this version when the push finishes. If anything fails, Live stays on " + (lv ? lv.version : "the version it has") + "." +
      (d.settings.watch_minutes > 0 ? " Live is then watched for " + d.settings.watch_minutes + " minutes and goes back by itself if it becomes unhealthy." : "")
      : "Live switches back to " + x.version + ". Member data added since then is kept.";
    var cancel = h("button", { class: "ghost", onclick: function () { ctl.flow = null; controlTab(false); } }, "Cancel");
    function start(code) {
      api.post(action === "push" ? "/admin/releases/push" : "/admin/releases/rollback", { release_id: x.id, password: f.pw, code: code || "" }).then(check).then(function (res) {
        ctl.flow = null;
        ok((action === "push" ? "Push started." : "Going back started.") + (res.waiting_setup ? " Your password alone was used, because email and text are not set up yet." : ""));
        controlTab(false);
      }).catch(function (e) {
        relFail(e);
        var code2 = e && e.message;
        if (code2 !== "wrong_code") { ctl.flow = null; controlTab(false); }
      });
    }
    var box = h("div", { class: "flow strong" }, h("h3", { text: title }), h("p", { class: "small", text: text }));
    if (f.stage === "password") {
      var pw = h("input", { type: "password", autocomplete: "off", "aria-label": "Release password", style: "width:100%;max-width:360px" });
      box.appendChild(h("label", { text: "Release password" }));
      box.appendChild(pw);
      box.appendChild(h("div", { class: "row", style: "margin-top:12px" }, h("button", { onclick: function () {
        f.pw = pw.value;
        pw.value = "";
        api.post("/admin/releases/code", { release_id: x.id, action: action, password: f.pw }).then(check).then(function (res) {
          if (res.code_needed) { f.stage = "code"; f.sent = res; drawControl(); } else start("");
        }).catch(function (e) { relFail(e); ctl.flow = null; controlTab(false); });
      } }, d.settings.email_code ? "Continue" : title), cancel));
      setTimeout(function () { pw.focus(); }, 0);
    } else {
      var where = [f.sent.email ? "your email (" + f.sent.email + ")" : "", f.sent.sms ? "your phone (" + f.sent.sms + ")" : ""].filter(Boolean).join(" and ");
      var codeIn = h("input", { inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", "aria-label": "6 digit code", style: "width:160px;font-size:22px;letter-spacing:.2em" });
      box.appendChild(h("p", { class: "small", text: "We sent a 6 digit code to " + where + ". It works once, for " + (f.sent.minutes || 10) + " minutes. It can take a minute to arrive." }));
      box.appendChild(h("label", { text: "Code" }));
      box.appendChild(codeIn);
      box.appendChild(h("div", { class: "row", style: "margin-top:12px" },
        h("button", { onclick: function () { start(codeIn.value.trim()); } }, title),
        h("button", { class: "ghost", onclick: function () {
          api.post("/admin/releases/code", { release_id: x.id, action: action, password: f.pw }).then(check).then(function (res) { f.sent = res; ok("New code sent"); drawControl(); }).catch(relFail);
        } }, "Send a new code"), cancel));
      setTimeout(function () { codeIn.focus(); }, 0);
    }
    return box;
  }

  function nextCard(d) {
    var x = nextRelease(d);
    if (!x) return h("div", { class: "card" }, titled("h2", "Next version", "next"), h("p", { class: "muted", style: "margin-top:8px", text: "No new version is waiting. Claude adds each version here when it is ready on the test site." }));
    var lv = liveRelease(d);
    var added = lv ? x.migrations.filter(function (m) { return lv.migrations.indexOf(m) < 0; }) : x.migrations;
    var blockers = pushBlockers(d, x);
    var flowHere = ctl.flow && ctl.flow.id === x.id && ctl.flow.action === "push";
    var showProgress = ["approved", "deploying"].indexOf(x.status) >= 0 || x.watching || (x.steps && x.steps.length && (x.status === "failed" || x.status === "live"));
    var tested = h("input", { type: "checkbox", checked: ["tested", "approved", "deploying", "live"].indexOf(x.status) >= 0, disabled: !isOwner || ["candidate", "tested", "failed"].indexOf(x.status) < 0, "aria-label": "I tested " + x.version + " on the test site" });
    tested.addEventListener("change", function () {
      api.post("/admin/releases/tested", { release_id: x.id, tested: tested.checked }).then(check).then(function () { ok(tested.checked ? "Marked as tested" : "Unmarked"); controlTab(false); }).catch(relFail);
    });
    var nt = tipPair("next");
    var pt = tipPair("push");
    return h("div", { class: "card" },
      h("div", { class: "row" }, h("div", { class: "grow" }, h("div", { class: "eyebrow", style: "color:var(--pink-ink)" }, "Next version ", nt[0]), h("h2", { style: "font-size:24px;margin:2px 0 0", text: x.version })),
        h("span", { class: "badge " + (x.status === "live" ? "C" : x.status === "failed" ? "bad" : x.status === "tested" ? "G" : "O"), text: x.watching ? "Live, being watched" : RELEASE_STATUS[x.status] || x.status })),
      nt[1],
      stepper(d, x),
      h("div", { class: "envs", style: "gap:10px" },
        h("div", { class: "soft" }, titled("h3", "What changes for members", "changes"), h("p", { class: "small", text: x.notes || "No notes." })),
        h("div", { class: "soft" }, titled("h3", "Database changes", "db"), h("p", { class: "small", text: (added.length ? added.length + (added.length === 1 ? " addition" : " additions") + " (" + added.join(", ") + ")." : "Nothing new.") +
          (x.contract_migrations && x.contract_migrations.length ? " It also removes or renames something, so going back past this version will be blocked." : " Nothing removed or renamed, so going back stays safe.") })),
        h("div", { class: "soft" }, titled("h3", "Proof it works", "proof"),
          h("p", { class: "small" }, x.tests_url ? h("a", { href: x.tests_url, target: "_blank", rel: "noopener" }, "Automatic tests: passed") : "Automatic tests: not yet", h("br"),
            x.test_report ? "ChatGPT test report: saved" : "ChatGPT test report: not saved yet"),
          x.test_report ? h("details", null, h("summary", { class: "small", text: "Read the test report" }), h("pre", { class: "small", style: "white-space:pre-wrap", text: x.test_report })) : null)),
      showProgress ? progress(x) : null,
      flowHere ? flowPanel(d, x, "push") : null,
      isOwner && !flowHere && ["candidate", "tested", "failed"].indexOf(x.status) >= 0 ? h("div", { style: "border-top:1px solid var(--line);margin-top:14px;padding-top:14px" },
        h("label", { class: "row", style: "font-weight:700;font-size:15px" }, tested, "I tested this version on the test site and it is ready"),
        h("div", { class: "row", style: "margin-top:10px" }, h("button", { class: "big", disabled: blockers.length > 0, onclick: function () { ctl.flow = { id: x.id, action: "push", stage: "password" }; drawControl(); } }, "Push to Live"), pt[0]),
        pt[1],
        blockers.length ? h("ul", { class: "small muted", style: "margin:8px 0 0;padding-left:18px" }, blockers.map(function (b) { return h("li", { text: b }); })) : null) : null);
  }

  function historyCard(d) {
    var busy = d.releases.some(function (y) { return y.status === "approved" || y.status === "deploying"; });
    var flow = ctl.flow && ctl.flow.action === "rollback" ? d.releases.filter(function (y) { return y.id === ctl.flow.id; })[0] : null;
    return section("history", "Version history", "history", true, h("span", { class: "badge", text: d.releases.length + (d.releases.length === 1 ? " version" : " versions") }), [
      h("p", { class: "muted small", style: "margin-top:8px", text: "Every version, when it went Live, and a button to go back. Member data is always kept when you go back." }),
      flow ? flowPanel(d, flow, "rollback") : null,
      d.releases.length ? h("div", { class: "scroll" }, h("table", null,
        h("thead", null, h("tr", null, h("th", { text: "Version" }), h("th", { text: "Where it is" }), h("th", { text: "What changed" }), h("th", { text: "Going back" }), h("th", { text: "" }))),
        h("tbody", null, d.releases.map(function (x) {
          var target = x.status === "replaced" || x.status === "rolled_back";
          var compat = x.compatible || { ok: true };
          var badge = x.status === "live" ? "C" : x.status === "failed" ? "bad" : x.status === "tested" ? "G" : "O";
          return h("tr", null,
            h("td", null, h("strong", { text: x.version }), h("div", { class: "muted small", text: "code " + short(x.commit) })),
            h("td", null, h("span", { class: "badge " + badge, text: x.watching ? "Live, being watched" : x.watch_result === "went_back" ? "Went back by itself" : RELEASE_STATUS[x.status] || x.status }),
              h("div", { class: "muted small", text: x.live_at ? "Live " + D.dateTime(x.live_at) : "Added " + D.dateTime(x.created_at) })),
            h("td", { class: "small", text: x.notes }),
            h("td", { class: "small" }, target ? h("span", { class: compat.ok ? "oktxt" : null, style: compat.ok ? null : "font-weight:700;color:var(--bad)", text: compat.ok ? "Safe to go back" : "Blocked: a newer version changed the database in a way this version cannot work with (" + (compat.blocking || []).join(", ") + ")" }) : h("span", { class: "muted", text: x.status === "live" ? "This is Live now" : "" })),
            h("td", null, isOwner && target && compat.ok ? h("button", { class: "ghost small", disabled: busy || !!ctl.flow, onclick: function () { ctl.flow = { id: x.id, action: "rollback", stage: "password" }; drawControl(); } }, "Go back to this") : null,
              x.deploy_log ? h("details", null, h("summary", { class: "small", text: "Log" }), h("pre", { class: "small", style: "white-space:pre-wrap;max-width:320px", text: x.deploy_log })) : null));
        })))) : h("p", { class: "muted", text: "No versions yet." })]);
  }

  function activityCard(d) {
    var rows = d.activity.map(function (a) {
      var m = ACTIVITY[a.action];
      var kind = m ? m[0] : a.action.indexOf("pause") === 0 ? "pause" : "settings";
      if (a.action === "release_approved" && a.detail.action === "rollback") kind = "back";
      if (a.action === "release_live" && a.detail.action === "rollback") kind = "back";
      // A change made straight in the database, not with a button here, says so
      var by = a.detail && a.detail.how === "direct" && a.actor === "system" ? "Claude or Dela AI, in the database" : a.actor;
      return { kind: kind, text: m ? m[1](a) : a.action.split("_").join(" "), at: a.at, actor: by };
    });
    var shown = rows.filter(function (r) { return ctl.filter === "all" || r.kind === ctl.filter; });
    return section("activity", "Activity", "activity", false, h("span", { class: "badge", text: rows.length ? "latest " + D.dateTime(rows[0].at) : "none yet" }), [
      h("p", { class: "muted small", style: "margin-top:8px", text: "From the audit log. Nobody can edit or delete these." }),
      h("div", { class: "pills", role: "group", "aria-label": "Show" }, FILTERS.map(function (f) {
        return h("button", { class: "small", "aria-pressed": String(ctl.filter === f[0]), onclick: function () { ctl.filter = f[0]; drawControl(); } }, f[1]);
      })),
      shown.length ? h("ul", { class: "list" }, shown.slice(0, ctl.more ? 60 : 12).map(function (r) {
        return h("li", { class: "row", style: "align-items:flex-start;flex-wrap:nowrap" }, h("span", { class: "dot k-" + r.kind, "aria-hidden": "true" }),
          h("div", null, h("div", { class: "small", style: "font-weight:700", text: r.text }), h("div", { class: "muted small", text: D.dateTime(r.at) + (r.actor ? " | " + r.actor : "") })));
      })) : h("p", { class: "muted small", style: "margin-top:10px", text: "Nothing here yet." }),
      h("div", { class: "row", style: "margin-top:10px" },
        shown.length > 12 && !ctl.more ? h("button", { class: "ghost small", onclick: function () { ctl.more = true; drawControl(); } }, "Show more") : null,
        h("button", { class: "ghost small", onclick: function () { go("audit"); } }, "Open the full audit log"))]);
  }

  function setupCard(d) {
    var gh = d.github || {};
    var L = d.live || {};
    var emailOk = d.settings.email_sender !== "log";
    var smsOk = d.settings.sms && !!d.settings.sms_to && d.sms_ready;
    var refIn = h("input", { value: d.live_ref, placeholder: "20 letters and numbers", "aria-label": "Live project ID", style: "width:240px" });
    var items = [
      [d.password_set, "Release password set", "Set it in the card below."],
      [d.secrets.github_repo && d.secrets.github_token && d.secrets.ci_secret, "The test site can start pushes", "In Supabase, the Lawfecta AI project (the test site), Edge Function secrets: GITHUB_REPO, GITHUB_DISPATCH_TOKEN and RELEASE_CI_SECRET (checklist step 15)."],
      [gh.token_ok === undefined ? null : gh.token_ok, "GitHub accepts the push token", gh.token_ok === undefined ? "Click Check again to test it." : "The token needs Actions: Read and write, for the lawfecta repo only."],
      [gh.env_ok === true ? true : d.setup.github_env ? true : gh.env_ok === false ? false : null, "GitHub environment named live, with its secrets and variables", "Checklist step 14.", "github_env"],
      [!!d.live_ref, "Live project ID entered", "The 20 letters and numbers in the dela-live Supabase address.", null, refIn],
      [L.ok === true, "Live answers the test site's health check", "Turns green after your first push. Live also needs the RELEASE_CI_SECRET secret (same value) so the test site can read its problem count."],
      [emailOk, "Email for codes and alerts", "Today emails are only recorded (email.sender is log). Codes start once email is set up."],
      [smsOk, "Text alerts", "Put your phone number in Settings (alerts.sms_to), and the Brevo key in the test site secrets as BREVO_API_KEY."],
      [!!d.setup.uptime, "Uptime monitor watching the test site and Live", "See the runbook, Monitoring.", "uptime"],
    ];
    var doneCount = items.filter(function (i) { return i[0] === true; }).length;
    return section("setup", "Live setup", "setup", doneCount < items.length, h("span", { class: "badge " + (doneCount === items.length ? "C" : "O"), text: doneCount + " of " + items.length + " done" }), [
      h("p", { class: "muted small", style: "margin-top:8px", text: "Most lines check themselves. Tick the others when you have done them." }),
      h("ul", { class: "list" }, items.map(function (i) {
        var mark = i[0] === true ? "✓" : i[0] === null ? "?" : "";
        var extra = null;
        if (i[3] && isOwner) {
          var on = !!d.setup[i[3]];
          extra = h("button", { class: "ghost small", onclick: function () { api.post("/admin/control/setup", { item: i[3], done: !on }).then(check).then(function () { controlTab(false); }).catch(relFail); } }, on ? "Untick" : "I did this");
        }
        if (i[4] && isOwner) extra = h("div", { class: "row", style: "margin-top:6px" }, i[4], h("button", { class: "small", onclick: function () {
          var v = refIn.value.trim().toLowerCase();
          api.post("/admin/settings", { key: "live.project_ref", value: v, status: "C", reason: "Entered on Release Control" }).then(check).then(function () { ok("Saved. The test site checks Live within a minute."); controlTab(false); }).catch(relFail);
        } }, "Save"));
        return h("li", { class: "row", style: "align-items:flex-start;flex-wrap:nowrap" }, h("span", { class: "tick" + (mark === "✓" ? " ok" : ""), text: mark }),
          h("div", { class: "grow" }, h("div", { style: "font-weight:700", text: i[1] }), i[0] === true ? null : h("div", { class: "muted small", text: i[2] }), extra));
      })),
      h("button", { class: "ghost small", style: "margin-top:10px", onclick: function () { controlTab(true); } }, "Check again")]);
  }

  function noticesFor(d) {
    var out = [];
    if (d.locked_until) out.push(h("div", { class: "notice bad", text: "Pushing is locked until " + D.dateTime(d.locked_until) + " after too many wrong passwords or codes. You were emailed." }));
    var L = d.live || {};
    if (L.down) out.push(h("div", { class: "notice bad", text: "Live is not answering normally. If members are affected, turn on the emergency pause in the Live admin area, or go back to an earlier version below." }));
    if (d.settings.email_code && d.settings.email_sender === "log" && !(d.settings.sms && d.settings.sms_to && d.sms_ready))
      out.push(h("div", { class: "notice", text: "Push codes are on, but email and text are not set up yet. Until they are, pushes use your release password alone. See Live setup." }));
    if (d.settings.sms && (!d.settings.sms_to || !d.sms_ready))
      out.push(h("div", { class: "notice", text: "Text alerts are on, but " + (!d.settings.sms_to ? "your phone number is not saved yet" : "the Brevo key is not in the test site secrets yet") + ". Alerts go by email until then." }));
    return out;
  }

  function passwordCard(d) {
    if (!isOwner) return null;
    var cur = h("input", { type: "password", autocomplete: "off", "aria-label": "Current release password" });
    var nw = h("input", { type: "password", autocomplete: "new-password", "aria-label": "New release password" });
    var nw2 = h("input", { type: "password", autocomplete: "new-password", "aria-label": "Repeat new release password" });
    return section("password", d.password_set ? "Change your release password" : "Set your release password", "password", !d.password_set,
      h("span", { class: "badge " + (d.password_set ? "C" : "O"), text: d.password_set ? "Set" : "Not set" }), [
      h("p", { class: "muted small", style: "margin-top:8px", text: "Only you push to Live, and every push asks for this password. Use at least 12 characters. Do not share it, and never paste it in chat. Five wrong tries lock pushing for 30 minutes." }),
      d.password_set ? [h("label", { text: "Current password" }), cur] : null,
      h("label", { text: "New password" }), nw, h("label", { text: "Repeat new password" }), nw2,
      h("div", { style: "margin-top:10px" }, h("button", { onclick: function () {
        if (nw.value !== nw2.value) { D.toast(app, "The two new passwords do not match.", true); return; }
        api.post("/admin/releases/password", { current: cur.value, password: nw.value }).then(check).then(function () { cur.value = nw.value = nw2.value = ""; ok("Release password saved"); controlTab(false); }).catch(relFail);
      } }, "Save password"))]);
  }

  function resetCard() {
    return ownerOnly(section("reset", "Reset test site data", "reset", false, null, [
      h("p", { class: "muted small", style: "margin-top:8px", text: "Clears test activity on the test site: allowances used, notices, background jobs, holds and other people's sign ins. Keeps people, the team, the access list, settings, plans and versions. Live is never touched." }),
      h("button", { class: "ghost", onclick: function () {
        var t = prompt("Type RESET to clear test activity on the test site.");
        if (t !== "RESET") return;
        api.post("/admin/staging/reset", { confirm: "RESET" }).then(check).then(function () { ok("Test site activity cleared"); }).catch(relFail);
      } }, "Reset test site data")]));
  }

  function drawControl() {
    var d = ctl.data;
    if (!d) return;
    if (d.environment === "live") {
      var s = d.here;
      var lv = liveRelease(d);
      body(h("div", null, h("h1", { text: "Release Control" }),
        h("div", { class: "card" }, h("p", { text: "This site is Live: real members use it. A new version arrives only after every automatic test has passed on that exact code." }),
          h("div", { class: "kv" }, kv("Code running", short(s.code_version) || "None"), kv("Worker last ran", ago(s.worker_last_run)), kv("Problems, last 24 hours", s.problems_24h), kv("Paused areas", s.paused.length ? s.paused.join(", ") : "None")),
          lv ? h("p", { class: "muted small", style: "margin-top:10px", text: "Live now: " + lv.version }) : null),
        activityCard(d)));
      return;
    }
    var livePaused = (d.live || {}).paused && d.live.paused.length ? d.live.paused.join(", ") : "";
    var pauseNote = section("pause", "Emergency pause on Live", "pause", !!livePaused, h("span", { class: "badge " + (livePaused ? "bad" : "C"), text: livePaused ? "Paused: " + livePaused : "Nothing paused" }), [
      h("p", { class: "small", style: "margin-top:8px", text: "Paused on Live now: " + (livePaused || "nothing") + "." }),
      h("p", { class: "muted small", text: "To pause Live, open the Live admin area, Overview page, Emergency pause. It works at once, with no push." })]);
    body(h("div", null,
      h("h1", { text: "Release Control" }),
      pageGuide("control"),
      h("p", { class: "muted", text: "Everything between the test site and Live in one place. Only you can push or go back, with your release password" + (d.settings.email_code ? " and a code sent to you." : ".") }),
      noticesFor(d),
      d.live_ref ? null : h("div", { class: "card", id: "one-site-note" }, h("h2", { text: "One site for the pilot" }),
        h("p", { class: "small", style: "margin-top:6px", text: "The pilot runs on this site only. Claude puts each new version here after every automatic test has passed, and you test it here. The Live card and the Push to Live steps below belong to a second copy, which is not set up. You do not need them for the pilot." })),
      envCards(d),
      nextCard(d),
      historyCard(d),
      h("div", { class: "envs", style: "align-items:start" }, activityCard(d), h("div", null, setupCard(d), pauseNote)),
      passwordCard(d),
      resetCard()));
  }

  // A link can open a page (the address carries ?tab= in the compact workspace)
  var startTab = current;
  try {
    var sp = new URLSearchParams(location.search), wanted = sp.get("tab");
    if (wanted && LABEL[wanted]) startTab = wanted;
    pendingItem = /^[0-9a-f-]{36}$/.test(sp.get("item") || "") ? sp.get("item") : "";
  } catch (e) { /* the first page */ }
  current = startTab;
  frame();
  go(startTab);
  showItem();
})();
