// Step 103, Refer and earn: the Refer and earn page inside DELA (/dela?tab=refer), its card on DELA's Home, the card on
// the website's member dashboard (widget DELA-Refer-Card) and the public invite page (widget DELA-Invite, /invite).
// DELA's member app calls DELA.refer.render; the two website widgets load this file and draw themselves.
// Amounts and rules come from DELA's settings, never from this file. Other people's names show as first names only.
(function () {
  var D = window.DELA;
  if (!D) return;
  var h = D.h;

  var REASONS = {
    unknown_code: "That code was not found. Check it and try again.",
    code_off: "That invite code is not active.",
    own_code: "You cannot use your own invite code.",
    too_late: "Invites can only be saved by new members, within the first days after joining.",
    already_claimed: "You have already saved who invited you.",
    pick_a_side: "Pick the side you will use Dela AI on.",
    blocked: "Refer and earn is not available on your account. Contact the Lawfecta Team.",
    no_code: "Enter the invite code.",
    signed_out: "Your sign in ended. Refresh the page.",
    paused: "Refer and earn is paused for a moment. Please try again later.",
  };
  function put(el, node) { if (node) el.appendChild(node); }
  function why(code) { return REASONS[code] || D.errorText(code); }

  function cookie(name) {
    var parts = String(document.cookie || "").split(";");
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split("=");
      if (kv[0].trim() === name) { try { return decodeURIComponent(kv.slice(1).join("=")); } catch (e) { return ""; } }
    }
    return "";
  }
  function setCookie(name, value, days) {
    var c = name + "=" + encodeURIComponent(value) + "; max-age=" + Math.round(days * 86400) + "; path=/; SameSite=Lax";
    if (location.protocol === "https:") c += "; Secure";
    document.cookie = c;
  }
  function dropCookie(name) { document.cookie = name + "=; max-age=0; path=/"; }

  // The same amount for both sides reads as one amount; otherwise "up to"
  function amountFor(a, b) { return a === b ? D.money(a) : "up to " + D.money(Math.max(a, b)); }

  function copyText(text, btn) {
    function done() { var t = btn.textContent; btn.textContent = "Copied"; setTimeout(function () { btn.textContent = t; }, 1800); }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, function () { done(); }); return; }
    var ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* the link is on screen to copy by hand */ }
    document.body.removeChild(ta);
    done();
  }

  var CSS = [
    ".dela.refer{min-height:0;padding:0;background:transparent}",
    ".rcard{background:var(--card);border:1px solid var(--line);border-radius:20px;overflow:hidden;box-shadow:var(--shadow)}",
    ".rcard .rhead{background:var(--hot);color:#fff;padding:18px 20px}.rcard .rhead h2{color:#fff;font-size:22px;margin:4px 0 4px}.rcard .rhead p{margin:0;color:rgba(255,255,255,.92)}",
    ".rcard .rbody{padding:16px 20px}",
    ".linkbox{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}.linkbox input{flex:1;min-width:180px;font-size:14px;background:var(--soft)}",
    ".sidepick{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.sidepick button{background:var(--card);color:var(--ink);border:1.5px solid var(--line)}.sidepick button[aria-pressed=true]{background:var(--brand);color:#fff;border-color:var(--brand)}",
    ".howto{list-style:none;margin:12px 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}",
    ".howto li{background:var(--soft);border-radius:14px;padding:12px 14px;display:flex;gap:10px;align-items:flex-start;line-height:1.45}",
    ".howto i{flex:none;width:28px;height:28px;border-radius:50%;background:var(--brand);color:#fff;font-style:normal;font-weight:800;display:flex;align-items:center;justify-content:center}",
    ".terms{margin:6px 0 0;padding-left:20px;display:grid;gap:6px;font-size:14px;line-height:1.5}",
    ".claim{border:2px solid var(--brand);background:var(--pink);border-radius:16px;padding:14px 16px;margin:12px 0}",
    ".rstat{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:10px 0}.rstat>div{background:var(--soft);border-radius:14px;padding:12px}.rstat span{display:block}.rstat b{display:block;font-size:24px}",
    ".howto span{padding-top:3px}",
    // On DELA's Home the card keeps the same space above and below as Home's own cards
    ".refer-home{margin:16px 0}.refer-home:empty{margin:0}",
  ].join("");

  // Puts this file's styles once into the shadow root that holds el
  function styles(el) {
    var host = el.getRootNode ? el.getRootNode() : document;
    var into = host && host !== document ? host : document.head;
    if (into.querySelector && into.querySelector("style[data-refer]")) return;
    into.appendChild(h("style", { "data-refer": "1", text: CSS }));
  }

  // A website widget: the card on the member dashboard, or the invite page
  function start(root) {
    var view = root.getAttribute("data-view");
    var boot = root.delaBoot || {};
    var m = D.mount(root);
    var app = m.app;
    app.className = "dela refer";
    styles(app);
    var pagePath = root.getAttribute("data-page") || "/dela?tab=refer";
    var loginUrl = root.getAttribute("data-login-url") || "/login";
    var hide = function () { root.style.display = "none"; };

    if (view === "invite") return invite(root, app, boot, pagePath, loginUrl);

    var conflict = D.loginConflict(root);
    if (boot.route !== "here") {
      // The card simply stays out of the way; the page explains
      if (view === "card") return hide();
      var title = "Refer and earn is coming soon", text = "Soon you can invite people to Lawfecta and earn credit for Dela AI. We will let you know when it opens.";
      if (conflict) { title = "Two website logins in this browser"; text = D.LOGIN_CONFLICT_TEXT.join(" "); }
      else if (boot.route === "signed_out") { title = "Log in to refer and earn"; text = "Refer and earn is part of your Lawfecta account."; }
      else if (boot.route === "paused") { title = "Refer and earn is paused"; text = boot.message || REASONS.paused; }
      else if (boot.reason === "closed") { title = "This account is closed"; text = "Contact the Lawfecta Team if you think this is a mistake."; }
      app.appendChild(h("div", { class: "rcard" }, h("div", { class: "rhead" }, h("div", { class: "eyebrow", text: "Refer and earn" }), h("h2", { text: title })),
        h("div", { class: "rbody" }, h("p", { text: text }), boot.route === "signed_out" ? h("a", { class: "btn", href: loginUrl }, "Log in") : null)));
      return;
    }

    var api = D.client(root, function () { app.signedOut(); });
    render(app, { api: api, view: view, data: boot.data, pagePath: pagePath, apiBase: root.getAttribute("data-api") });
  }

  // Draws Refer and earn into el. opts: api (a DELA client), view ("card", "home" or "page"), data (when already
  // loaded), pagePath (where "See details" goes), apiBase (for the public invite lookup).
  function render(el, opts) {
    var api = opts.api;
    var view = opts.view === "home" ? "card" : opts.view;
    var pagePath = opts.pagePath || "/dela?tab=refer";
    var app = el;
    var data = opts.data || null;
    var picking = null;
    var claimSide = "";
    var busy = false;

    function toast(t, bad) { D.toast(app, t, bad); }
    function fail(e) { toast(why(e && e.message ? e.message : String(e)), true); }

    // A new member who came through an affiliate's Partnero link is linked silently (no credit, nothing to pick)
    var aff = cookie("partnero_partner") || cookie("partnero_referral");
    function afterLoad() {
      if (data.can_claim && aff && !cookie("dela_ref")) {
        api.post("/refer/claim", { affiliate_key: aff.slice(0, 100) }).then(function (r) { data = r.data; draw(); }).catch(function () {});
      }
    }

    function rules(side) { return (data.rules || {})[side] || { referrer_cents: 0, friend_cents: 0 }; }
    function giveGet() {
      var sides = data.codes.length ? data.codes.map(function (c) { return c.side; }) : ["attorney", "freelancer"];
      var give = sides.map(function (s) { return rules(s).friend_cents; });
      var get = sides.map(function (s) { return rules(s).referrer_cents; });
      return "Give " + amountFor(Math.min.apply(null, give), Math.max.apply(null, give)) + ", get " + amountFor(Math.min.apply(null, get), Math.max.apply(null, get));
    }
    function total() { return (data.credit.attorney || 0) + (data.credit.freelancer || 0); }

    function linkRow(c) {
      var input = h("input", { value: c.link, readonly: true, "aria-label": D.SIDE[c.side] + " invite link", onfocus: function () { this.select(); } });
      var btn = h("button", { class: "small", type: "button" }, "Copy link");
      btn.addEventListener("click", function () { copyText(c.link, btn); });
      var mail = "mailto:?subject=" + encodeURIComponent("Join me on Lawfecta") + "&body=" +
        encodeURIComponent("I use Lawfecta and think you would like it. Join with my link and we both get credit for Dela AI: " + c.link);
      return h("div", null,
        data.codes.length > 1 ? h("div", { class: "small muted", style: "font-weight:700;margin-top:6px", text: D.SIDE[c.side] + " link" }) : null,
        h("div", { class: "linkbox" }, input, btn, view === "page" ? h("a", { class: "btn small ghost", href: mail, style: "background:transparent;color:var(--brand)" }, "Email it") : null));
    }

    function sidePicker(onDone) {
      var chosen = {};
      (data.codes || []).forEach(function (c) { chosen[c.side] = true; });
      var box = h("div", null, h("p", { class: "small", text: "Which side of Lawfecta do you work on? You get a link for each side you pick, and credit stays on that side." }));
      var row = h("div", { class: "sidepick", role: "group", "aria-label": "Your sides" });
      ["attorney", "freelancer"].forEach(function (s) {
        var b = h("button", { type: "button", "aria-pressed": String(!!chosen[s]) }, D.SIDE[s]);
        b.addEventListener("click", function () { chosen[s] = !chosen[s]; b.setAttribute("aria-pressed", String(!!chosen[s])); });
        row.appendChild(b);
      });
      var save = h("button", { type: "button" }, "Get my link");
      save.addEventListener("click", function () {
        var sides = Object.keys(chosen).filter(function (k) { return chosen[k]; });
        if (!sides.length) return toast(REASONS.pick_a_side, true);
        if (busy) return;
        busy = true;
        save.disabled = true;
        api.post("/refer/sides", { sides: sides }).then(function (r) { data = r.data; picking = null; busy = false; onDone(); }).catch(function (e) { busy = false; save.disabled = false; fail(e); });
      });
      box.appendChild(row);
      box.appendChild(h("div", { class: "row" }, save, data.codes.length ? h("button", { class: "ghost small", type: "button", onclick: function () { picking = null; draw(); } }, "Cancel") : null));
      return box;
    }

    // "Were you invited?" for new members, with the code from the invite page or typed in
    function claimBox(full) {
      if (!data.can_claim) return null;
      var saved = cookie("dela_ref");
      if (!saved && !full) return null;
      var box = h("div", { class: "claim" });
      var codeIn = h("input", { value: saved, maxlength: "12", placeholder: "For example FL-7KQ2MX", "aria-label": "Invite code", style: "text-transform:uppercase" });
      var who = h("p", { style: "margin:0 0 6px;font-weight:700", text: saved ? "Were you invited to Lawfecta?" : "Were you invited by someone? Enter their invite code." });
      if (saved && opts.apiBase) {
        fetch(opts.apiBase + "/refer/code?c=" + encodeURIComponent(saved)).then(function (r) { return r.json(); }).then(function (r) {
          if (r.ok) who.textContent = r.name + " invited you. Save it so you both get credit.";
        }).catch(function () {});
      }
      var row = h("div", { class: "sidepick", role: "group", "aria-label": "The side you will use" });
      ["attorney", "freelancer"].forEach(function (s) {
        var b = h("button", { type: "button", "aria-pressed": String(claimSide === s) }, s === "attorney" ? "I am an attorney" : "I am a freelancer");
        b.addEventListener("click", function () { claimSide = s; Array.prototype.forEach.call(row.children, function (x) { x.setAttribute("aria-pressed", String(x === b)); }); });
        row.appendChild(b);
      });
      var save = h("button", { type: "button" }, "Save");
      save.addEventListener("click", function () {
        var code = codeIn.value.trim().toUpperCase();
        if (!code) return toast(REASONS.no_code, true);
        if (!claimSide) return toast(REASONS.pick_a_side, true);
        if (busy) return;
        busy = true;
        save.disabled = true;
        api.post("/refer/claim", { code: code, side: claimSide, source: saved && code === saved.toUpperCase() ? "link" : "typed", affiliate_key: aff.slice(0, 100) }).then(function (r) {
          busy = false;
          dropCookie("dela_ref");
          data = r.data;
          toast(r.status === "review" ? "Saved. The Lawfecta Team will check it." : "Saved. You both get credit once you have been on a paid plan for " + data.rules.hold_days + " days.");
          draw();
        }).catch(function (e) {
          busy = false;
          save.disabled = false;
          if (e.message === "already_claimed" || e.message === "too_late" || e.message === "own_code") dropCookie("dela_ref");
          fail(e);
        });
      });
      var until = data.claim_until ? h("p", { class: "small muted", style: "margin:6px 0 0", text: "You can save this until " + D.date(data.claim_until) + "." }) : null;
      box.appendChild(who);
      box.appendChild(h("div", { class: "row" }, codeIn));
      box.appendChild(row);
      box.appendChild(h("div", { class: "row" }, save));
      put(box, until);
      return box;
    }

    function mine() {
      if (!data.mine) return null;
      return h("p", { class: "small notice ok", text: "Invited by " + data.mine.by + ": " + data.mine.status_text + "." });
    }

    function card() {
      var head = h("div", { class: "rhead" },
        h("div", { class: "eyebrow", text: "Refer and earn" }),
        h("h2", { text: giveGet() }),
        h("p", { class: "small", text: "Invite people to Lawfecta. When they stay on a paid plan, you both get credit for Dela AI." }));
      var bodyEl = h("div", { class: "rbody" });
      put(bodyEl, claimBox(false));
      if (data.blocked) bodyEl.appendChild(h("p", { class: "notice bad", text: REASONS.blocked }));
      else if (picking || !data.codes.length) bodyEl.appendChild(sidePicker(draw));
      else data.codes.forEach(function (c) { bodyEl.appendChild(linkRow(c)); });
      put(bodyEl, mine());
      bodyEl.appendChild(h("div", { class: "row", style: "justify-content:space-between;margin-top:8px" },
        h("span", { class: "small muted", text: "Your credit: " + D.money(total()) + (data.made.length ? " from " + data.made.length + (data.made.length === 1 ? " invite" : " invites") : "") }),
        opts.onDetails ? h("button", { class: "small blue", type: "button", onclick: opts.onDetails }, "See details") : h("a", { class: "btn small blue", href: pagePath }, "See details")));
      return h("div", { class: "rcard" }, head, bodyEl);
    }

    function page() {
      var r = data.rules;
      var wrap = h("div", null);
      wrap.appendChild(h("div", { class: "hero" },
        h("div", { class: "eyebrow", text: "Refer and earn" }),
        h("h2", { text: giveGet() }),
        h("p", { text: "Share your link with attorneys and freelancers you know. When someone joins with it and stays on a paid plan for " + r.hold_days + " days, you both get credit for Dela AI." })));
      if (data.environment !== "live") wrap.appendChild(h("p", { class: "notice", text: "Staging copy: test data only." }));
      put(wrap, claimBox(true));
      put(wrap, mine());

      var links = h("div", { class: "card" }, h("h2", { text: "Your invite links" }));
      if (data.blocked) links.appendChild(h("p", { class: "notice bad", text: REASONS.blocked }));
      else if (picking || !data.codes.length) links.appendChild(sidePicker(draw));
      else {
        data.codes.forEach(function (c) { links.appendChild(linkRow(c)); });
        if (data.codes.length < 2) links.appendChild(h("button", { class: "ghost small", type: "button", onclick: function () { picking = true; draw(); } }, "Add a link for my other side"));
      }
      wrap.appendChild(links);

      wrap.appendChild(h("div", { class: "card" }, h("h2", { text: "How it works" }), h("ol", { class: "howto" },
        h("li", null, h("i", { text: "1" }), h("span", { text: "Share your link. It opens a page that says you invited them." })),
        h("li", null, h("i", { text: "2" }), h("span", { text: "They join Lawfecta and save your invite on their dashboard." })),
        h("li", null, h("i", { text: "3" }), h("span", { text: "After " + r.hold_days + " days on a paid plan, you both get credit for Dela AI plans." })))));

      wrap.appendChild(h("div", { class: "card" }, h("h2", { text: "Your credit" }),
        h("div", { class: "rstat" },
          h("div", null, h("span", { class: "small muted", text: "Attorney side" }), h("b", { text: D.money(data.credit.attorney || 0) })),
          h("div", null, h("span", { class: "small muted", text: "Freelancer side" }), h("b", { text: D.money(data.credit.freelancer || 0) }))),
        h("p", { class: "small muted", text: "Credit is ready to use on Dela AI plans when Dela AI opens. Credit on each side stays on that side." })));

      var list = h("div", { class: "card" }, h("h2", { text: "People you invited" }));
      if (!data.made.length) list.appendChild(h("p", { class: "muted", text: "Nobody yet. When someone saves your invite, they show up here." }));
      else list.appendChild(h("div", { class: "scroll" }, h("table", null,
        h("thead", null, h("tr", null, h("th", { text: "Name" }), h("th", { text: "Your link" }), h("th", { text: "Joined" }), h("th", { text: "Where it stands" }), h("th", { text: "Your credit" }))),
        h("tbody", null, data.made.map(function (x) {
          return h("tr", null, h("td", { text: x.name }), h("td", { text: D.SIDE[x.side] || "" }), h("td", { text: D.date(x.claimed_at) }), h("td", { text: x.status_text }), h("td", { text: x.credit_cents ? D.money(x.credit_cents) : "" }));
        })))));
      wrap.appendChild(list);

      wrap.appendChild(h("div", { class: "card" }, h("h2", { text: "The rules" }), h("ul", { class: "terms" },
        h("li", { text: "Credit is earned when the person you invited has been on a paid Lawfecta plan for " + r.hold_days + " days. If they leave the paid plan before then, the wait starts again." }),
        h("li", { text: "New members save an invite within " + r.claim_window_days + " days of joining. Existing members cannot be referred." }),
        h("li", { text: "Credit is for Dela AI plans. It is not cash, it is never paid out, and it cannot be moved to someone else." }),
        h("li", { text: "Your Attorney side and your Freelancer side each keep their own credit. Up to " + D.money(r.cap_cents) + " of referral credit per side each year." }),
        h("li", { text: "Unused credit expires " + r.expiry_months + " months after Dela AI opens." }),
        h("li", { text: "You cannot refer yourself or another account of yours. Invites that break the rules are removed, and credit from them is taken back." }),
        h("li", { text: "Rewards are only for inviting people to a Lawfecta membership. They are never for referring a client, a case or any legal matter." }),
        h("li", { text: "Lawfecta may change or end Refer and earn. Credit you already earned stays." }))));
      return wrap;
    }

    function draw(o) {
      D.clear(app);
      if (o && o.signedOut) {
        app.appendChild(h("div", { class: "rcard" }, h("div", { class: "rbody" }, h("p", { text: REASONS.signed_out }), h("button", { type: "button", onclick: function () { location.reload(); } }, "Refresh"))));
        return;
      }
      if (!data) { app.appendChild(h("p", { class: "muted", role: "status", text: "Loading..." })); return; }
      app.appendChild(view === "card" ? card() : opts.inApp ? page() : h("div", { class: "wrap" }, page()));
    }
    app.signedOut = function () { draw({ signedOut: true }); };
    styles(app);
    if (data) { afterLoad(); draw(); }
    else {
      draw();
      api.get("/refer/me").then(function (r) { data = r.data; afterLoad(); draw(); }).catch(function (e) {
        D.clear(app);
        if (view === "card") return;
        app.appendChild(h("p", { class: "notice bad", text: why(e && e.message) }));
      });
    }
  }

  // ---------- Public invite page ----------
  function invite(root, app, b, pagePath, loginUrl) {
    var ref = root.getAttribute("data-ref") || "";
    var member = root.getAttribute("data-member") === "1";
    var join = b.signup_path || "/join";
    if (b.ok) setCookie("dela_ref", b.code, b.cookie_days || 60);
    var friend = b.ok ? amountFor(b.friend_cents.attorney, b.friend_cents.freelancer) : "";
    var title = b.ok ? b.name + " invited you to Lawfecta" : "Join Lawfecta";
    var text = b.ok
      ? "Lawfecta connects solo attorneys with freelance legal professionals. Join, then save " + b.name + "'s invite on your dashboard. Once you have been on a paid plan for a while, you get " + friend + " in welcome credit for Dela AI."
      : (ref ? "This invite link is not active, but you can still join Lawfecta." : "Lawfecta connects solo attorneys with freelance legal professionals.");
    var actions = member
      ? h("div", null, h("p", { text: "You are already a Lawfecta member, so this invite is for someone new. You have your own invite links to share." }), h("a", { class: "btn pill-white", href: pagePath }, "Go to Refer and earn"))
      : h("div", { class: "row" }, h("a", { class: "btn pill-white", href: join }, "Join Lawfecta"), h("a", { class: "btn ghost", href: loginUrl, style: "color:#fff;border-color:rgba(255,255,255,.6);background:transparent" }, "I already have an account"));
    app.appendChild(h("div", { class: "wrap" },
      h("div", { class: "hero" }, h("div", { class: "eyebrow", text: "You are invited" }), h("h2", { text: title }), h("p", { text: text }), actions),
      b.ok ? h("div", { class: "card" }, h("h2", { text: "What happens next" }), h("ol", { class: "howto" },
        h("li", null, h("i", { text: "1" }), h("span", { text: "Join Lawfecta with the button above. This browser remembers your invite." })),
        h("li", null, h("i", { text: "2" }), h("span", { text: "On your dashboard, the Refer and earn card asks who invited you. Pick your side and save." })),
        h("li", null, h("i", { text: "3" }), h("span", { text: "Stay on a paid plan and you both get credit for Dela AI." })))) : null));
  }

  D.refer = { render: render };

  // Draw every Refer and earn website widget on this page
  ["dela-refer-card", "dela-invite"].forEach(function (id) {
    var root = document.getElementById(id);
    if (root && root.delaBoot && !root.getAttribute("data-drawn")) {
      root.setAttribute("data-drawn", "1");
      start(root);
    }
  });
})();
