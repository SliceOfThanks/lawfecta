// DELA shared core: element builder, API client, formatting and styles. Loaded before the member app or the admin area.
// Everything renders inside a shadow root so Brilliant Directories styles cannot reach in (and ours cannot leak out).
// Member text is always set with textContent, never as HTML.
(function () {
  var D = (window.DELA = window.DELA || {});

  D.h = function (tag, attrs) {
    var el = document.createElement(tag);
    var a = attrs || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else if (k === "value") el.value = v;
      else if (k === "checked") el.checked = !!v;
      else el.setAttribute(k, v === true ? "" : String(v));
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  };
  function add(el, kid) {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(function (k) { add(el, k); }); return; }
    el.appendChild(typeof kid === "string" || typeof kid === "number" ? document.createTextNode(String(kid)) : kid);
  }

  D.clear = function (el) { while (el.firstChild) el.removeChild(el.firstChild); return el; };

  D.money = function (cents) {
    if (cents === null || cents === undefined) return "";
    // A missing or broken amount reads "-", never "$NaN"
    if (typeof cents !== "number" || !isFinite(cents)) return "-";
    var d = cents / 100;
    return "$" + (d % 1 === 0 ? d.toLocaleString("en-US") : d.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  };
  D.pct = function (bps) { return (bps / 100).toString() + "%"; };
  D.date = function (iso) {
    if (!iso) return "";
    // A plain date (2027-11-04) is a calendar day, not midnight UTC, so it shows the same day in every US time zone
    var s = String(iso);
    var d = s.length === 10 && s.charAt(4) === "-" && s.charAt(7) === "-" ? new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10))) : new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };
  // Today's date as YYYY-MM-DD on the member's own clock (not UTC)
  D.today = function () {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  D.dateTime = function (iso) {
    if (!iso) return "";
    var d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  };
  // A day and a time with the year, for records that stay on a page past the turn of a year: "Dec 24, 2026, 5:49 PM"
  D.dateTimeYear = function (iso) {
    if (!iso) return "";
    var d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  };
  D.firstName = function (name) { return String(name || "").split(" ")[0] || "there"; };
  // A profile time zone in words: "Eastern time", or for "Outside the US: Asia/Manila" the city and its offset,
  // "Manila time (UTC+8)" (Michelle's sign-up test, 2026-12-04)
  D.tzOffset = function (zone) {
    try {
      var parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(new Date());
      var o = parts.filter(function (x) { return x.type === "timeZoneName"; })[0];
      var t = o ? String(o.value).replace("GMT", "UTC") : "";
      return t === "UTC" ? "UTC+0" : t;
    } catch (e) { return ""; }
  };
  D.tzCity = function (zone) { return String(zone || "").split("/").pop().split("_").join(" "); };
  D.tzLabel = function (v) {
    v = String(v || "");
    if (!v) return "";
    var m = v.indexOf("Outside the US: ") === 0 ? v.slice(16) : "";
    if (m) { var off = D.tzOffset(m); return D.tzCity(m) + " time" + (off ? " (" + off + ")" : ""); }
    return v === "Outside the US" ? v : v + " time";
  };

  // How an allowance reads to a member
  // Storage allowances are kept in MB, 1024 to the GB: 51200 reads "50 GB" (Stacey's Subscription pictures, 2026-11-12)
  D.mbText = function (mb) { return mb >= 1024 ? (Math.round(mb / 1024 * 10) / 10) + " GB" : mb + " MB"; };
  // What members call a plan feature: the AI allowance is "DELA actions" everywhere
  D.featLabel = function (f) { return f && f.key === "ai.runs" ? "Dela AI actions a month on Lawfecta's AI" : (f && f.label) || ""; };
  D.limitText = function (e) {
    if (e.kind === "flag") return e.enabled ? "Included" : "Not in your plan";
    if (!e.enabled) return "Not in your plan";
    if (e.unlimited) return "No cap";
    var left = e.remaining === null ? e.limit : e.remaining;
    if (e.unit === "MB") return D.mbText(e.limit);
    if (e.unit === "seats") return e.limit + (e.limit === 1 ? " seat" : " seats") + " included";
    return e.period === "month" ? left + " of " + e.limit + " left this month" : left + " of " + e.limit + " available";
  };

  D.STATUS = { C: "Confirmed", R: "Suggested", O: "Open", G: "Needs a gate" };
  D.SIDE = { attorney: "Attorney", freelancer: "Freelancer" };

  // API client. The session token lives only in memory: a page reload signs in again with a fresh BD pass.
  D.client = function (root, onSignedOut) {
    var base = root.getAttribute("data-api");
    var boot = root.delaBoot || {};
    var token = boot.session || "";
    function req(method, path, body) {
      var opts = { method: method, headers: {} };
      if (token) opts.headers["x-dela-session"] = token;
      if (body !== undefined) { opts.headers["content-type"] = "application/json"; opts.body = JSON.stringify(body); }
      return fetch(base + path, opts).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 401 && onSignedOut) onSignedOut();
          if (r.status === 503 && j.error === "paused") { location.reload(); }
          if (!r.ok) { var e = new Error(j.error || "error_" + r.status); e.status = r.status; throw e; }
          return j;
        });
      });
    }
    return {
      boot: boot,
      get: function (p) { return req("GET", p); },
      post: function (p, b) { return req("POST", p, b || {}); },
      // Sends a recording or other raw body (talking to the AI)
      raw: function (p, blob, type) {
        var opts = { method: "POST", headers: { "content-type": type } , body: blob };
        if (token) opts.headers["x-dela-session"] = token;
        return fetch(base + p, opts).then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (r.status === 401 && onSignedOut) onSignedOut();
            if (!r.ok && !j.reason) { var e = new Error(j.error || "error_" + r.status); e.status = r.status; throw e; }
            return j;
          });
        });
      },
      signOut: function () { var t = token; token = ""; return t ? fetch(base + "/sign-out", { method: "POST", headers: { "x-dela-session": t } }).catch(function () {}) : Promise.resolve(); },
    };
  };

  // Fix (Stacey 2026-12-25, a strip of empty space above the header on a phone and on a computer): the website's
  // editor wraps the widget in a paragraph. The browser splits that into an empty paragraph above the app and one
  // below it, and the website gives every paragraph a 10 pixel margin. An empty paragraph right beside the app is
  // hidden. A paragraph with words or a picture in it is left alone, and so is everything further away.
  D.noGapAround = function (root) {
    if (!root || !root.parentNode) return;
    function empty(el) { return el.tagName === "P" && !el.children.length && !String(el.textContent || "").trim(); }
    ["previousElementSibling", "nextElementSibling"].forEach(function (side) {
      for (var n = root[side]; n; n = n[side]) {
        if (n.tagName === "SCRIPT" || n.tagName === "STYLE") continue;
        if (!empty(n)) break;
        n.style.display = "none";
      }
    });
  };

  D.mount = function (root) {
    D.noGapAround(root);
    D.clear(root);
    var host = D.h("div", { class: "dela-host" });
    root.appendChild(host);
    var shadow = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    shadow.appendChild(D.h("style", { text: D.CSS }));
    var app = D.h("div", { class: "dela", "data-theme": "auto" });
    shadow.appendChild(app);
    D.belowSiteHeader(host, app);
    return { shadow: shadow, app: app };
  };

  // The Lawfecta site has its own fixed header. DELA's sticky top bar sits just below it, so the header never covers it.
  D.belowSiteHeader = function (host, app) {
    if (typeof window === "undefined" || !document.elementsFromPoint) return;
    var last = -1, busy = false;
    function measure() {
      busy = false;
      var bottom = 0, seen = [];
      [8, window.innerWidth / 2, window.innerWidth - 8].forEach(function (x) {
        (document.elementsFromPoint(x, 1) || []).forEach(function (el) {
          for (var n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
            if (n === host || host.contains(n) || seen.indexOf(n) >= 0) continue;
            seen.push(n);
            var pos = getComputedStyle(n).position;
            if (pos !== "fixed" && pos !== "sticky") continue;
            var r = n.getBoundingClientRect();
            if (r.top <= 1 && r.bottom > bottom && r.bottom < window.innerHeight / 2) bottom = r.bottom;
          }
        });
      });
      bottom = Math.round(bottom);
      if (bottom !== last) { last = bottom; app.style.setProperty("--dela-top", bottom + "px"); }
    }
    function soon() { if (!busy) { busy = true; (window.requestAnimationFrame || setTimeout)(measure); } }
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    setTimeout(measure, 0);
  };

  // ---------- One help tip for the member app and the admin (step 39, docs/briefs/step-39-help-tips.md) ----------
  // A small "?" beside a heading or label. Its tip is a small white box that floats by the icon and never moves the
  // page. With a mouse it opens when the pointer is on the icon and stays while the pointer is on the tip; a click
  // keeps it open. With the keyboard it opens on focus, and Enter or Space keeps it open. On a touch screen a tap
  // opens it. It closes with Escape, a click or tap anywhere else, the icon again, or its "×". One tip is open at a
  // time. The tip is tied to the button with aria-controls and aria-describedby. Money, privacy and legal text always
  // stays on the page; a tip only explains a word or a feature.
  var tipN = 0, tipNow = null;
  // guides: the Help Center guides that explain this word in full, best first (step 99). The tip shows "Learn more"
  // only when the member can see one of them (D.guideFor, set by the member app), and it opens that guide in the help
  // panel beside the page. With the Help Center off, or no guide for this member, the tip is as before.
  D.helpTip = function (text, label, onToggle, startOpen, title, guides) {
    if (!text) return [null, null];
    var id = "dela-tip-" + (++tipN), pinned = false, timer = null, on = false;
    var x = D.h("button", { class: "tip-x", type: "button", tabindex: "-1", "aria-hidden": "true" }, "×");
    var more = guides && guides.length ? D.h("button", { class: "linkish tip-more", type: "button", hidden: true }, "Learn more") : null;
    var box = D.h("div", { class: "tipbox", role: "tooltip", id: id, hidden: true }, x, title ? D.h("b", { class: "tip-h", text: title }) : null, typeof text === "string" ? D.h("span", { class: "tip-t", text: text }) : text, more);
    var btn = D.h("button", { class: "help-q", type: "button", "aria-label": label || "What does this mean?", "aria-expanded": "false", "aria-controls": id, "aria-describedby": id }, "?");
    // Where the tip may be drawn: the window, or the side panel or pop-up window the icon sits in
    function bounds() {
      var r = { left: 0, top: 0, right: document.documentElement.clientWidth || window.innerWidth, bottom: window.innerHeight };
      for (var n = btn.parentNode; n && n.nodeType === 1; n = n.parentNode) {
        var st = window.getComputedStyle(n);
        if (st.transform && st.transform !== "none") { var q = n.getBoundingClientRect(); return { left: Math.max(r.left, q.left), top: Math.max(r.top, q.top), right: Math.min(r.right, q.right), bottom: Math.min(r.bottom, q.bottom) }; }
      }
      return r;
    }
    function place() {
      if (box.hidden) return;
      if (!btn.isConnected || !box.isConnected) { set(false); return; }
      box.style.left = "0px"; box.style.top = "0px";
      var r = btn.getBoundingClientRect(), t = box.getBoundingClientRect(), lim = bounds();
      var left = Math.max(lim.left + 8, Math.min(r.left - 10, lim.right - 8 - t.width));
      var under = r.bottom + 6, over = r.top - 6 - t.height;
      var top = under + t.height > lim.bottom - 8 && over >= lim.top + 8 ? over : under;
      // t.left and t.top say where "0, 0" really is: inside a pop-up window it is that window's corner
      box.style.left = Math.round(left - t.left) + "px"; box.style.top = Math.round(top - t.top) + "px";
    }
    function away(e) { var p = e.composedPath ? e.composedPath() : [e.target]; if (p.indexOf(btn) < 0 && p.indexOf(box) < 0) set(false); }
    function esc(e) { if (e.key === "Escape" && !box.hidden) { e.stopPropagation(); set(false); } }
    function listen(yes) {
      if (yes === on) return;
      on = yes;
      var f = yes ? "addEventListener" : "removeEventListener", root = btn.getRootNode ? btn.getRootNode() : document;
      document[f]("pointerdown", away, true);
      document[f]("keydown", esc, true);
      window[f]("scroll", place, true);
      window[f]("resize", place);
      if (root !== document) root[f]("scroll", place, true);
    }
    function set(open, pin) {
      clearTimeout(timer);
      pinned = !!open && !!pin;
      if (box.hidden === !open) return;
      if (open && tipNow && tipNow !== set) tipNow(false);
      box.hidden = !open; btn.setAttribute("aria-expanded", String(!!open));
      if (more) { var g = open && D.guideFor ? D.guideFor(guides) : null; more.hidden = !g; more.setAttribute("data-guide", g || ""); more.setAttribute("aria-label", g ? "Learn more: open the guide" : "Learn more"); }
      if (open) { tipNow = set; listen(true); place(); } else { if (tipNow === set) tipNow = null; listen(false); }
      if (onToggle) onToggle(!!open);
    }
    function later() { clearTimeout(timer); if (!pinned) timer = setTimeout(function () { if (!pinned) set(false); }, 200); }
    var fine = false;
    try { fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches; } catch (e) { fine = false; }
    if (fine) {
      btn.addEventListener("mouseenter", function () { clearTimeout(timer); if (box.hidden) set(true, false); });
      btn.addEventListener("mouseleave", later);
      box.addEventListener("mouseenter", function () { clearTimeout(timer); });
      box.addEventListener("mouseleave", later);
    }
    btn.addEventListener("focus", function () { var kb = false; try { kb = btn.matches(":focus-visible"); } catch (e) { kb = false; } if (kb && box.hidden) set(true, false); });
    btn.addEventListener("blur", function () { if (!pinned) later(); });
    btn.addEventListener("click", function (e) { e.stopPropagation(); if (!box.hidden && pinned) set(false); else set(true, true); });
    box.addEventListener("click", function (e) { e.stopPropagation(); });
    x.addEventListener("click", function () { set(false); });
    if (more) more.addEventListener("click", function () { var g = more.getAttribute("data-guide"); set(false); if (g && D.openGuide) D.openGuide(g); });
    if (startOpen) setTimeout(function () { if (btn.isConnected) set(true, true); }, 0);
    return [btn, box];
  };
  // Words members meet on many screens, each checked against what DELA really does (2026-11-06)
  D.HELP = {
    verified: "The Lawfecta Team checked this person: an attorney's bar license, or a freelancer's identity and LinkedIn profile. It does not rate the quality of their work.",
    match_ready: "A freelancer is match-ready when three things are true: every required profile item is filled, the Lawfecta Team's check has passed, and they confirmed in the last 14 days that they can take work. Only match-ready freelancers show in Talent and gig matches. Match-ready does not guarantee qualifications, fit or availability for a particular project.",
    bench: "Freelancers an agency hires for its own clients' work under a signed bench agreement. They never use a team seat, and the attorney never sees the agency's share.",
    platform_fee: "Lawfecta's fee on each engagement: a percentage of the price, with a minimum. The client's fee is added to what they pay; the freelancer's fee comes out of their payouts.",
    milestone: "A portion of work with its own price, due date and review. Funds are released after acceptance.",
    checklist: "The points Dela AI checks in each milestone's completion statement before the client reviews it. It is agreed at signing. Dela AI's check is not a legal review.",
    dela_check: "Dela AI scores the completion statement against the checklist. A pass needs the agreed score and every required point. The client still reviews the work.",
    dispute: "A way to settle a problem with held money. You talk it through in Messages for the notice period, then the Lawfecta Team decides. It is not a court or arbitration.",
    weekly_units: "How a monthly engagement is checked and paid: the month splits into units, each accepted and paid out like a milestone. They are not a weekly limit.",
    billing_day: "The day of the month a monthly engagement renews, set by the day month 1 is paid. The saved payment method is charged once on that day.",
    dela_actions: "Dela AI use on Lawfecta's AI each month. A larger task, such as drafting a whole document, uses more than a short answer. Your own AI key uses none.",
    read_only: "Your plan saves fewer documents than you have. The most recently edited ones stay editable; the rest can be viewed, exported and assigned, not edited.",
    sensitive: "Social Security and ID numbers, financial account numbers, health information, biometric data, and logins or passwords. Never upload them to Dela AI; link to your own storage.",
    confidential: "A private area on an engagement for client files and secure links, open only to the attorney and the hired freelancer, after signing and the first payment.",
    subcontractors: "Vetted Lawfecta freelancers an agency brings onto a job. The agency stays responsible for them, and everyone is listed under Who's working on this.",
    quality_check: "Checks Dela AI runs on how a document is written. Items marked Required before approval block export, approval and gigs until fixed. Items marked Suggestion do not block anything.",
    raci: "Who does each step: R does the work, A is accountable and approves (exactly one per step), C is consulted, I is kept informed.",
    doc_types: "Policy: a rule the firm follows. Workflow: steps across roles. SOP: one task, step by step. Playbook: how to handle a situation that needs judgment.",
    next_review: "The date the document should be checked again: 12 months after approval, or 3 months for high-risk documents about trust money, conflicts or deadlines.",
    proposal_allowance: "How many proposals you can send this month on your plan. It resets on the 1st. Proposals to gigs you were invited to do not count.",
    agency_share: "The part of the freelancer's payout an agency keeps on a bench job, agreed in the bench agreement. The attorney never sees it."
  };
  // The Help Center guide behind each word above, best first: the first one this member can see is opened (step 99).
  // A guide for the other side, an agency role the member does not have, or a feature that is off is skipped.
  D.HELP_GUIDE = {
    verified: ["verify-your-license", "linkedin-check"],
    match_ready: ["become-match-ready", "how-matching-works"],
    bench: ["agency-bench-and-split", "trusted-bench", "joining-a-bench", "joining-an-agency-bench"],
    platform_fee: ["fees-minimums-refunds"],
    milestone: ["pay-and-review-milestones", "deliver-a-milestone"],
    checklist: ["pay-and-review-milestones", "deliver-a-milestone"],
    dela_check: ["deliver-a-milestone", "pay-and-review-milestones"],
    dispute: ["disputes-and-chargebacks", "cancel-and-refunds"],
    weekly_units: ["monthly-and-repeat-work"],
    billing_day: ["monthly-and-repeat-work"],
    dela_actions: ["dela-actions-and-usage"],
    read_only: ["plans-and-limits"],
    sensitive: ["sensitive-data"],
    confidential: ["sensitive-data"],
    subcontractors: ["subcontracting", "words-you-will-see"],
    quality_check: ["quality-check"],
    raci: ["quality-check", "words-you-will-see"],
    doc_types: ["library-and-document-types"],
    next_review: ["quality-check", "review-approve-versions"],
    proposal_allowance: ["write-a-proposal"],
    agency_share: ["agency-bench-and-split", "joining-an-agency-bench"]
  };
  D.guideFor = null; // set by the member app: function (slugs) returning the first guide this member may open, or null
  D.openGuide = null; // set by the member app: function (slug) opening that guide in the help panel
  // One look for every AI action (UX review part 3): any button whose label starts with the ✦ sign gets the AI style,
  // including buttons drawn later. Members can always tell which actions use DELA's AI (and AI credits).
  D.markAi = function (root) {
    function mark(node) {
      if (!node || !node.querySelectorAll) return;
      var list = node.matches && node.matches("button") ? [node] : node.querySelectorAll("button");
      Array.prototype.forEach.call(list, function (b) { if ((b.textContent || "").trim().charAt(0) === "✦" && b.className.indexOf("ai-btn") < 0 && !(b.closest && b.closest(".nav"))) b.className += " ai-btn"; });
    }
    mark(root);
    if (window.MutationObserver) new MutationObserver(function (ms) { ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, mark); }); }).observe(root, { childList: true, subtree: true });
  };
  // A label for text DELA's AI wrote, so it is never mistaken for a person's words
  D.aiLabel = function () { return D.h("span", { class: "badge ai-label", text: "AI suggestion" }); };

  // A label with its help tip after it, for headings and short terms
  D.term = function (label, key, tag) {
    var m = /^what (.+) means$/i.exec(label); // "What match-ready means" is asked as "What does match-ready mean?" (UX review 2026-11-08)
    var t = D.helpTip(D.HELP[key], "What does " + (m ? m[1] : label).toLowerCase() + " mean?", null, false, m ? null : label, D.HELP_GUIDE[key]);
    return D.h("span", { class: "term" }, D.h(tag || "span", { text: label }), t[0] ? " " : null, t[0], t[1]);
  };

  D.toast = function (app, text, bad) {
    var t = D.h("div", { class: "toast" + (bad ? " bad" : ""), role: "status", text: text });
    app.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4000);
  };

  // Plain words for API error codes
  D.errorText = function (code) {
    var map = {
      forbidden: "Only the Lawfecta Team owner can do that.",
      billing_not_allowed: "The Lawfecta website did not let Dela AI read your billing. The Lawfecta Team has been asked to allow it.", billing_unreachable: "The Lawfecta website's billing could not be reached just now.",
      bookmarks_off: "Bookmarks are not turned on.", not_bookmarked: "Bookmark this freelancer first. Then you can add tags and a note.", bookmarks_unreachable: "The Lawfecta website's bookmarks could not be reached just now. Try again in a minute.", bookmarks_not_allowed: "The Lawfecta website did not let Dela AI use its bookmarks. The Lawfecta Team has been asked to allow it.",
      needs_completed_gig: "This opens after you have completed a gig with this freelancer. Canceled, refunded or disputed gigs do not count.",
      // Step 141, "Import from LinkedIn": the panel adds the limits from settings; these are the words without them
      not_pdf: "That file is not a PDF.", too_many_pages: "That PDF has too many pages.", pdf_protected: "That PDF is locked with a password. Save it again without a password, then choose it.", no_text: "Dela AI found no words in that PDF. It may be a scan or a picture.",
      not_linkedin: "This does not look like LinkedIn's PDF.", name_differs: "The name in this file is not the name on your profile.", import_daily_limit: "You have reached the limit of imports in 24 hours. Try again later.",
      sensitive_data: "This looks like sensitive data (a Social Security number or ITIN, a government ID number, an account or card number, or a password). Sensitive data never goes in Dela AI. Keep it in your own storage and share a link instead.",
      swimlane_too_big: "The swimlane chart is over its size limit, so this change was not saved. Remove some lanes, stages, boxes or arrows, or shorten a box, and it saves again.",
      note_required: "Add a note saying why.", bad_amount: "Enter a number of actions from 1 to 100,000.",
      document_read_only: "This document is read-only on your plan. Upgrade to edit it.", no_subscription_id: "Brilliant Directories did not say which plan this member is on.",
      bd_member_not_found: "Brilliant Directories has no member with this number.",
      not_read_yet: "Read the old site first.", three_at_most: "Give one, two or three old member numbers.", not_movable: "At least one of those members would not move (see \"What happens\" in the preview's file).", nothing_to_move: "Nobody is waiting to be moved.", count_changed: "The number of members to move has changed. The page shows the new number.", example_not_approved: "Approve the example first.",
      move_off: "The member move is switched off (Switches, \"Move members from the old website\").", plan_not_on_new_site: "That plan is not on this website. Read the old site again to refresh the list.", category_not_on_new_site: "That category is not on this website.",
      wrong_type: "That value is the wrong kind (for example, words where a number goes).",
      bad_member_id: "Enter the member's BD member ID (a number).",
      never_signed_in: "That member has not opened Dela AI yet. Ask them to open Dela AI once, then try again.",
      last_owner: "Dela AI needs at least one owner.",
      bd_plan_in_use: "That BD plan ID is already linked to another Dela AI plan.",
      locked_setting: "That setting can only be changed at setup.",
      bad_value: "That value is not allowed.",
      model_not_in_list: "That model is not in the provider's list. Choose it on the \"AI models\" card, on the \"AI and files\" page.",
      not_a_draft: "That plan version is not a draft.",
      bad_plan: "That plan does not fit this workspace.",
      signed_out: "Your sign in ended. Refresh the page.",
      // AI and files (Step 2a)
      ai_off: "Dela AI is not open for your account yet.",
      voice_off: "Talking to the AI is not open for your account yet. You can type instead.",
      paused: "This part of Dela AI is paused for a moment. Please try again soon.",
      on_hold: "Some actions are paused on your account. Contact the Lawfecta Team.",
      test_account: "This is a test account. Test accounts cannot pay or set up payouts.",
      standard_fee: "Every standard plan charges the same fee. It cannot be changed on one plan.",
      fee_not_lower: "A custom plan is for a fee lower than the standard fee. Type a lower percent.",
      bad_fee: "Type the fee as a percent, for example 3 or 2.5.",
      bad_name: "Give the plan a name of 2 to 80 characters.",
      name_in_use: "Another plan already has this name. Choose a different one.",
      bad_date: "Type the end date as year-month-day, for example 2027-06-30.",
      date_passed: "The end date has already passed. Choose a later date, or leave it empty.",
      not_approved: "This custom plan is not approved yet. Approve it first.",
      no_member: "No Dela AI member has this member number.",
      no_side: "This member does not have that workspace (attorney or freelancer) in Dela AI.",
      bad_plan_number: "Type the website plan number as a whole number.",
      ai_not_set_up: "Dela AI is still being set up. Please try again later.",
      no_credits_left: "You have used this month's included Dela AI actions. Add your own AI key in AI settings, or upgrade your plan.",
      ai_busy: "Dela AI could not start this time. No Dela AI action was used. Please try again.",
      no_key: "You chose to use your own key, but no key is saved. Add one in AI settings, or switch back to Lawfecta's AI.",
      no_backup_credits: "Lawfecta's Dela AI actions cannot be used as a backup right now.",
      key_unreadable: "Dela AI could not read your saved key. Please add it again in AI settings.",
      encryption_not_set_up: "Adding your own key is not ready yet. Please try again later.",
      byok_off: "Adding your own key opens soon.",
      not_firm_owner: "Only the firm owner on a Business plan can add a key for the whole firm.",
      not_a_key: "That does not look like an AI key. Copy the whole key from your provider and paste it again.",
      bad_provider: "Choose OpenAI or Claude.",
      file_not_usable: "One of those files cannot go to the AI yet. Files waiting for your client information check, or still being checked, cannot be used.",
      too_many_files: "Attach up to 5 files at a time.",
      tick_needed: "Tick the confirmation box above the upload first.",
      type_not_allowed: "That file type is not accepted. Use PDF, Word (.docx), text, Markdown, PNG or JPG.",
      file_too_big: "That file is too big.",
      empty_file: "That file is empty.",
      storage_full: "Your file storage is full. Delete files you no longer need, empty the trash by waiting for it to clear, or upgrade your plan.",
      too_big_after_upload: "That file turned out bigger than allowed, so it was not kept.",
      uploads_off: "File uploads are not open for your account yet.",
      attorneys_only: "File uploads are for attorneys for now.",
      bad_folder: "That folder no longer exists.",
      folder_not_empty: "Move or delete the files in this folder first.",
      name_taken: "A folder with that name already exists.",
      bad_name: "Please enter a name.",
      not_found: "That item is no longer here. Refresh the page.",
      not_available: "That file is not available right now.",
      storage_not_set_up: "File storage is still being set up. Please try again later.",
      not_uploaded: "The upload did not reach Dela AI. Check your connection and upload the file again.",
      upload_failed: "The upload did not finish. Check your connection and try again.",
      catalog_empty: "The file has no tools in it.",
      sheet_link_not_csv: "That is not a link published as CSV. In the Google Sheet: File, Share, Publish to the web, choose the Tools tab and \"Comma-separated values (.csv)\", click Publish, and paste that link.",
      sheet_link_not_google: "That is not a Google Sheets link. Paste the link from File, Share, Publish to the web.",
      script_link_bad: "That is not an Apps Script web app address. In Apps Script: Deploy, Manage deployments, copy the \"Web app\" address that ends in /exec.",
      sheet_not_set: "Save the Google Sheet link first.", not_waiting: "That read is no longer waiting. Refresh the page.",
      catalog_too_many: "The file has more tools than one upload allows.",
      photo_too_big: "That photo is too large. Use one under 3 MB.",
      not_an_image: "That file is not a PNG or JPG photo.", too_many_images: "A profile can show only a few pictures in its text. Take one out and save again.",
      server_error: "Something went wrong. Please try again.",
      // Profiles and verification (Step 3)
      profiles_off: "Profiles open soon.",
      no_side: "Choose your Dela AI workspace first.",
      changed_elsewhere: "Your profile was changed in another tab or window. Refresh the page to see the latest, then make your change again.",
      looks_like_client_info: "This looks like it may include client information. Take it out, or tick that it is not client information.",
      verification_off: "Verification opens soon.",
      country_not_yet: "For now the Lawfecta Team checks US licenses. Your profile is saved and you can keep using Dela AI's planning tools.",
      bad_region: "Choose the state that issued the license.",
      bad_bar_number: "Enter the bar number as it appears on the state bar record.",
      name_needed: "Enter your name exactly as it appears on the state bar record.",
      bad_profile_link: "That does not look like a link to a web page. Copy the address of your profile from the state bar's website and paste it here, or leave the box empty.",
      bad_email: "Enter a full email address.",
      free_email: "Use the email on your state bar record or an email at your firm's own domain. Gmail, Yahoo and other free email services do not count. Or choose the video call.",
      already_added: "You already added this license.",
      too_many: "That is a lot of tries today. Please wait until tomorrow or contact the Lawfecta Team.",
      wait_a_little: "We sent a few emails already. Please wait an hour, and check your spam folder.",
      not_now: "That cannot change right now. Refresh the page.",
      link_not_valid: "That link is not valid for this account. Sign in to Lawfecta as the attorney who added the license, then click the link again.",
      link_expired: "That link ran out. Send a new one from Profile.",
      bad_linkedin: "Paste your LinkedIn profile address. It looks like linkedin.com/in/your-name.",
      connect_off: "The LinkedIn sign-in is not open yet. Use \"Ask for the check\" and the Lawfecta Team will check your profile by hand.",
      connect_not_ready: "The LinkedIn sign-in is not ready yet. Use \"Ask for the check\" and the Lawfecta Team will check your profile by hand.",
      connect_expired: "That LinkedIn sign-in ran out or was used already. Press \"Connect LinkedIn\" to start again.",
      linkedin_refused: "LinkedIn did not accept that sign-in. Press \"Connect LinkedIn\" to start again.",
      linkedin_unreachable: "Dela AI could not reach LinkedIn just now. Try again in a few minutes, or use \"Ask for the check\" and the Lawfecta Team will check your profile by hand.",
      documents_off: "Profile documents open soon.",
      too_many_documents: "You have the most documents allowed. Remove one first.",
      not_ready: "That file is still being checked.",
      not_held: "That file does not need a check.",
      firm_staff_only: "Only the firm owner or firm staff can change the firm's details.",
      owner_only: "Only the firm owner can do that.",
      verify_first: "Your license needs to be verified before you can name firm staff.",
      not_on_team: "Add that person to your team first (Library, Team).",
      freelancers_only: "That is for freelancers.",
      tell_us_more: "Tell Dela AI a little more about your work first (a few sentences).",
      directory_not_allowed: "Dela AI cannot read your Lawfecta listing yet. You can fill in the form yourself.",
      directory_not_found: "Dela AI could not find your Lawfecta listing. You can fill in the form yourself.",
      both_checks_needed: "Tick both: the name matches, and LinkedIn shows its verified badge.",
      identity_needed: "Choose how the attorney showed the license is theirs.",
      email_not_confirmed: "The attorney has not confirmed the email yet. Wait for it, or use the video call.",
      duplicate_needs_note: "This license number is on another account. Write why this account is the real one.",
      reason_needed: "Write a short reason the member will see.",
      not_open: "That invite is already decided.",
      bad_side: "Pick Attorney or Freelancer.",
      below_zero: "That would take the member's credit below zero.",
      bad_amount: "Enter an amount in dollars and cents, up to 1,000 at a time.",
      not_qualified: "Only invites that earned credit can be taken back.",
      not_your_own: "Someone else on the Lawfecta Team has to check your own profile.",
      not_verified_yet: "That license is not verified yet.",
      directory_unreachable: "Your Lawfecta listing could not be reached just now. Try again in a minute, or fill in the form yourself.",
      bad_area: "That area is not one of the Library areas. Choose an area from the list.",
      last_area: "Keep at least one area turned on. Turn on another area first.",
      area_not_enabled: "Your firm has not turned on that area. Choose one from the list, or ask your Library administrator to turn it on in Library settings.",
      needs_area: "Choose an area for this playbook before it is approved.",
      stale: "Someone changed this a moment ago. The saved value is shown again. Make your change again if you still want it.",
      manual_kept: "The area a person chose stays. Dela AI does not replace it.",
      area_suggest_limit: "Dela AI has suggested an area as many times as it can today. Choose the area from the list.",
      areas_off: "Library areas are not turned on.",
      sources_off: "Source files are not turned on.",
      source_files_off: "Source files are turned off for drafts right now. Draft without files, or try again later.",
      search_off: "Search inside files is not turned on.",
      no_area: "Choose an area to see relevant files.",
      too_many_sources: "Choose fewer source files.",
      source_gone: "This file is no longer available. Remove it or choose another.",
      source_held: "This file is waiting for a check for client information. Open Files to confirm it, or choose another file.",
      source_not_ready: "This file is still being checked. Try again in a minute, or choose another file.",
      source_other_area: "This file is not in the chosen area. Remove it, or change the area back.",
      source_unreadable: "Dela AI could not read any text in this file, so it cannot draft from it. Choose another file.",
      source_not_usable: "Files saved from a job are not used by Dela AI. Choose another file.",
      bad_version: "That version of the playbook is not there. Reload the page and try again.",
      checklists_off: "Checklists are not turned on.",
      checklist_generate_off: "Generating a checklist with Dela AI is not turned on for your account yet.",
      not_an_sop: "Dela AI writes a checklist from an SOP only. Open the SOP and click \"Create a checklist\" there.",
      sop_no_steps: "This SOP has no steps yet. Add steps to the SOP first, then generate the checklist.",
      checklist_not_approved: "Approve the checklist before approving this SOP.",
      checklist_archived: "This checklist is archived. Choose another checklist, or ask your Library administrator to restore it.",
      not_a_checklist: "That playbook is not a checklist. Choose a checklist.",
      sop_only: "Only an SOP can have a linked checklist.",
      no_checklist: "There is no checklist here. Add one first.",
      no_linked_checklist: "The SOP this gig uses has no approved linked checklist. Choose a checklist from the Library instead.",
      checklist_type_fixed: "A checklist stays a checklist, and other playbooks cannot become one. Create a new checklist instead.",
      checklist_open: "Complete the checklist before marking this work done.",
      required_open: "A required item is still open. Tick it before completing the checklist.",
      run_completed: "This checklist is completed. It is a dated record and cannot be changed.",
      assignee_only: "Only the person this work is assigned to can do this.",
      attorney_only: "Only a verified attorney of the firm can tick this item.",
      freelancer_item: "This item is the freelancer's. The freelancer ticks it on their side of the job.",
      not_for_jobs: "A job's checklist has no separate completion. The milestone review closes the work.",
      job_closed: "This job is closed, so its checklist can no longer change.",
      gig_signed: "The agreement for this gig is signed, so its checklist is fixed. Changes apply to your next gig.",
      checklist_no_scope: "Choose at least one checklist item for the freelancer, or remove the checklist. A gig needs one before it is posted, and a posted gig keeps one.",
      attorney_only_agency: "An agency's checklist cannot have \"Attorney only\" items, because nobody on the freelancer side can tick them. Choose \"Anyone\" or a role for that item.",
      unknown_item: "That item is not on this checklist. Reload the page and try again.",
      bad_scope: "Choose \"Freelancer does this\" or \"Stays with the firm\".",
      bad_milestone: "Choose one of the gig's milestones.",
      bad_state: "That change is not possible. Reload the page and try again.",
      // Step 143 fix 1: the two switches of the wait while Dela AI writes (admin area, Switches)
      gen_progress_first: "Nothing was changed. Background writing (gen_background) can never reach more people than the status card (gen_progress). Open gen_progress to this group first, then gen_background.",
      gen_background_first: "Nothing was changed. The status card (gen_progress) can never reach fewer people than background writing (gen_background). Narrow gen_background first, then gen_progress.",
      bad_kind: "That change is not possible. Reload the page and try again.",
      busy: "Dela AI is already suggesting milestones for this checklist, from another tab or window. Wait a moment, then reload the page. No Dela AI action was used for this click.",
      checklist_items_needed: "Add at least one item.",
      checklist_settings_missing: "A checklist setting is missing in Settings, so this cannot be done yet. The Lawfecta Team has to fix it.",
    };
    return map[code] || "That did not work (" + code + ").";
  };

  // Lawfecta brand: deep navy to burgundy, burgundy and blue pill buttons, soft pink highlights, Inter type.
// Each dark rule twice: for data-theme=dark always, and for data-theme=auto when the device is dark. A rule for the root
// (".dela{...}") gets the attribute on .dela itself; every other rule is scoped inside it.
// The information notice that can be dismissed (Stacey's mockup of 2026-11-17). key names the notice; a dismissal is
// remembered in this browser until the words change. After dismissal a small link stays in its place and brings the
// notice back, so the guidance is always reachable. Dismissing changes nothing about what DELA checks or refuses.
D.infoNotice = function (text, key) {
  var h = D.h, k = "dela.notice." + key, mark = String(text.length) + ":" + text.slice(0, 24) + text.slice(-24);
  var gone = false;
  try { gone = localStorage.getItem(k) === mark; } catch (e) { gone = false; }
  var wrap = h("div", { class: "notice-wrap", "data-notice": key });
  function show(focus) {
    while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
    if (gone) {
      var back = h("button", { type: "button", class: "notice-back" }, "Show the sensitive data notice");
      back.addEventListener("click", function () { gone = false; try { localStorage.removeItem(k); } catch (e) { /* storage is off */ } show("x"); });
      wrap.appendChild(back);
      if (focus) back.focus();
      return;
    }
    var x = h("button", { type: "button", class: "notice-x", "aria-label": "Dismiss notice" }, h("span", { "aria-hidden": "true", text: "×" }));
    x.addEventListener("click", function () { gone = true; try { localStorage.setItem(k, mark); } catch (e) { /* storage is off: it comes back on the next page */ } show(true); });
    wrap.appendChild(h("div", { class: "notice info", role: "note" }, h("span", { class: "notice-i", "aria-hidden": "true", text: "i" }), h("div", { class: "notice-words", text: text }), x));
    if (focus === "x") x.focus();
  }
  show(false);
  return wrap;
};
D.darkCss = function (css) {
  var dark = "", auto = "";
  css.split("}").forEach(function (rule) {
    if (!rule) return;
    var at = rule.indexOf("{"), sel = rule.slice(0, at), body = rule.slice(at);
    var one = function (attr) { return sel.split(",").map(function (x) { x = x.trim(); return x === ".dela" ? ".dela" + attr : ".dela" + attr + " " + x; }).join(",") + body + "}"; };
    dark += one("[data-theme=dark]"); auto += one("[data-theme=auto]");
  });
  return dark + "@media (prefers-color-scheme:dark){" + auto + "}";
};
// Open a file whose short-lived link comes from the server (AI review 0.9.0, tests finding 1): the tab opens during the
// click, so pop-up blockers (Safari above all) allow it, then it is sent to the link once the server answers. A blob link
// (a file shown from memory) is released a minute later, so the copy does not stay reachable (privacy finding 6).
D.openTab = function (getUrl, onFail, opts) {
  var w = window.open("", "_blank");
  return Promise.resolve().then(getUrl).then(function (url) {
    // Only a web address or a file held in memory is followed (AI review 0.9.1, security 1)
    // (plain http only for this computer's own test server)
    if (!url || !/^(https:|blob:|http:[/][/](127[.]0[.]0[.]1|localhost)[:/])/i.test(String(url))) { if (w) w.close(); if (url && onFail) onFail({ message: "That link cannot be opened." }); return; }
    if (!w) {
      // The browser blocked the tab: say so instead of leaving the page, so nothing typed is lost (privacy 4)
      if (onFail) onFail({ message: "Your browser blocked the new tab. Allow pop-ups for this site, then click again." });
      return;
    }
    try { w.opener = null; } catch (e) { /* some browsers keep it */ }
    if (opts && opts.noReferrer) {
      // The other site is not told which page sent the visitor (privacy 5)
      var safe = String(url).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      w.document.write('<meta name="referrer" content="no-referrer"><meta http-equiv="refresh" content="0;url=' + safe + '">');
      w.document.close();
    } else w.location.href = url;
    if (String(url).indexOf("blob:") === 0) setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* already gone */ } }, 60000);
  }).catch(function (e) { if (w) w.close(); if (onFail) onFail(e); });
};
// How DELA looks: "device" follows the computer or phone, "light" and "dark" are fixed
// Account and security, the same card in the member area and the admin area. Sign-in belongs to the Lawfecta website
  // (email and password, or Google), so DELA shows the email it was given at the last sign-in and opens the website's own
  // pages for changes. DELA never holds a password, so nothing here can show or store one.
  D.accountCard = function (me) {
    var h = D.h, a = (me && me.account) || {}, em = String(((me && me.person) || {}).email || "").trim();
    function link(href, text, main) { return href ? h("a", { class: "btn small " + (main ? "blue" : "ghost"), href: href, target: "_blank", rel: "noopener" }, text) : null; }
    function row(label, value, lines, acts) {
      return h("div", { class: "acct-row" }, h("div", { class: "acct-what" }, h("b", { text: label }), value ? h("span", { class: "acct-val", text: value }) : null,
        lines.map(function (x) { return h("span", { class: "small muted", text: x }); })), h("div", { class: "acct-acts" }, acts));
    }
    // Stacey 2026-11-12: the website's own "change email" and "change password" pages open the whole Brilliant
    // Directories member dashboard, which members should not be sent into. So by default (both page settings empty) the
    // card offers the website's password reset by email, and an email change goes through the Lawfecta Team.
    var card = h("div", { class: "card acct", id: "set-account" }, h("h2", { text: "Account and security" }),
      h("p", { class: "small muted", text: "You sign in to Dela AI with your Lawfecta website account. Dela AI never sees or stores your password." }));
    card.appendChild(row("Sign-in email", em || "Not known yet. Sign out and sign in again.",
      ["This is the address your Lawfecta account had when you last signed in. Dela AI sends your emails to it.",
        a.change_email ? "Your current address stays in use until you save a new one on the Lawfecta website. After that, sign out and sign in again and Dela AI shows the new address."
          : "To change it, ask the Lawfecta Team: open Help in the menu, then \"Contact the Lawfecta Team\". Your current address stays in use until the team confirms the change."],
      [link(a.change_email, "Change email", true)]));
    card.appendChild(row("Password", "",
      [a.change_password ? "Dela AI cannot show your password. You type the new one on the Lawfecta website, where your password manager can fill it in."
        : a.forgot_password ? "Dela AI cannot show your password. To set a new one, click \"Reset password by email\". The Lawfecta website emails you a link, and you choose the new password there."
          // The website's reset page only opens for someone who is signed out (Stacey 2026-11-12: signed in, it lands in
          // the member dashboard), so with no page set the card gives the steps and no button.
          : "Dela AI cannot show your password. To set a new one:"].concat(
        a.google ? ["If you sign in with Google, Google keeps your password. Change it in your Google account."] : []),
      [link(a.change_password, "Change password", true), link(a.forgot_password, a.change_password ? "Forgot password" : "Reset password by email", !a.change_password),
        a.google ? link("https://myaccount.google.com/security", "Google account security", false) : null]));
    if (!a.change_password && !a.forgot_password) {
      var pw = card.querySelectorAll(".acct-what")[1], steps = h("ol", { class: "small muted", style: "margin:4px 0 4px 18px;padding:0" },
        h("li", { text: "Sign out (the round button at the top right, then \"Sign out\")." }),
        h("li", { text: "On the login page click \"Forgot Password? Click to Reset Password\"." }),
        h("li", { text: "The Lawfecta website emails you a link to choose a new password." }));
      if (pw) pw.insertBefore(steps, pw.children[2] || null);
    }
    return card;
  };

  D.setTheme = function (app, mode) { if (app) app.setAttribute("data-theme", mode === "light" || mode === "dark" ? mode : "auto"); };

  D.CSS = [
    ":host{all:initial}",
    ".dela{--bg:#f5f5f7;--card:#ffffff;--ink:#0b1220;--muted:#475569;--line:#dce3ea;--head:#e2e4e8;--sel:#e8ecf2;--brand:#8b2146;--brand-ink:#ffffff;--blue:#0b6fbd;--pink:#fbeef2;--pink-ink:#8b2146;",
    "--navy:#1d2030;--hero:linear-gradient(135deg,#1d2030 0%,#3a1a33 45%,#8b2146 100%);--hot:linear-gradient(120deg,#3a1238 0%,#8b2146 55%,#d23b62 100%);",
    "--ok:#2f7a4f;--warn:#a46a00;--bad:#b3261e;--soft:#f1f2f6;--shadow:0 10px 30px rgba(139,33,70,.10);--okbg:#e3f3ea;--okline:#b6dcc5;--bluebg:#eef6fd;",
    "font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:var(--ink);background:var(--bg);min-height:60vh;padding:0 0 88px;box-sizing:border-box;-webkit-font-smoothing:antialiased}",
    // Dark colors (UX review Phase 4 part D): on when the person chose Dark (data-theme=dark), or when they chose Match my
    // device and the device is dark (data-theme=auto). Light (data-theme=light) never turns dark.
    D.darkCss(".dela{--dw-hero:linear-gradient(180deg,#14263a 0%,#172c42 100%);--dw-hill:#173a45;--dw-teal:#4fd1c0;--dw-paper:#232838;--dw-artline:#475066;--dw-ico-bg:#2f1926;--dw-ico:#f19ab8;--dw-brand:#f19ab8;--dw-brand-d:#f6b3ca;--dw-b:#14263a;--dw-b-line:#254463;--dw-b-ic:#8cc4ff;--dw-t:#12302c;--dw-t-line:#1f4d46;--dw-t-ic:#6fdccc;--dw-p:#33261a;--dw-p-line:#56402a;--dw-p-ic:#f3b27a;--dw-ctx-ic:#8cc4ff;--dw-lock:#1c2130;--dw-lock-ic:#8cc4ff;--dw-sub:#c5cad6}.dw-wrap .dw-first button.dw-send,.dw-wrap .dw-2 button.dw-send{color:#1a0b12}.dw-wrap .dw-first .dw-send .ic,.dw-wrap .dw-2 .dw-send .ic{color:#1a0b12}.dw-menu{box-shadow:0 12px 32px rgba(0,0,0,.5)}.dw-wrap .dw-lock,.dw-wrap .dw-lock span{color:#eceef3}.dela{--dw-me:#1b3350;--dw-ok:#143024;--dw-ok-line:#215238;--dw-ok-ic:#2fb872;--dw-keep:#33261a;--dw-keep-line:#56402a;--dw-keep-ic:#f3b27a;--dw-src:#14263a;--dw-next:#33261a;--dw-next-line:#56402a;--dw-next-ic:#f3b27a;--dw-chip:#232838}.dw-num{color:#8fe0b4}.dw-head-acts button.dw-newchat.blue,.dw-wrap .dw-ans .dw-ans-acts>button.blue{color:#1a0b12}.dw-usage{border-left-color:#3a4a60}.dw-modal-back{background:rgba(0,0,0,.6)}.dela .dw-off[disabled]{color:#c5cad6;background:#262b39;border-color:#3a3f50}.dela .dw-wrap input,.dela .dw-wrap select,.dela .dw-wrap textarea,.dela .bm-edit input,.dela .bm-edit textarea,.dela .bm-f select{border-color:#7f8aa0}.dw-warn{background:#3a2f12;color:#f0c668;border-color:#5c4a1c}.dw-review{background:#3a2f12;color:#f0c668;border-color:#5c4a1c}.badge.dw-blue{background:#132233;color:#9cc9f0;border-color:#2c4a66}.dw-note{border-color:#2c4a66}.dela{--bg:#11131b;--card:#1a1d28;--ink:#eceef3;--muted:#a7adbb;--line:#2a2e3c;--head:#2b303c;--sel:#262b39;--brand:#c2416f;--pink:#2a1622;--pink-ink:#f19ab8;--soft:#222634;--shadow:none;--okbg:#17301f;--okline:#2b5a3b;--bluebg:#132233}.nl-side,.nl-bar,.nl-sheet{--ink:#eceef3;--muted:#a7adbb;--line:#2a2e3c}" +
      ".notice-tag{background:#132233;color:#8cc4ff}.notice-tag.action{background:#3a1d1b;color:#f5b3ad}.notice-tag.payments{background:#17301f;color:#7fd3a3}.notice-tag.disputes{background:#3a2f12;color:#f0c668}.notice-dot.on{background:#8cc4ff}" +
      "details.dmenu>summary.btn{color:#f19ab8}" +
      ".tp,.pf,.st-wrap{--tp-band:linear-gradient(100deg,#132233 0%,#1a2f47 55%,#132233 100%);--tp-tint:#2f1926;--tp-tag:#3b2130;--tp-rule:#3a2a33}.dela .pf-head #prof-live{background:transparent;color:#eceef3}.pf-ready .badge.ready{color:#7fd3a3}.dela .tp-own-b.ghost{background:transparent;color:#eceef3}.dela .tp-photo{box-shadow:0 0 0 4px #1a1d28}.tp-meta>span{border-left-color:#2c4a66}" +
      ".inbox-kind.intro{background:#132233;color:#8cc4ff}.inbox-dot.on{background:#8cc4ff}" +
      ".pfb-row.pfb-now,.pfb-ms.pfb-now>.pfb-ms-row{background:#3a2f12}.pfb-ic,.pfb-row .pfb-mark,.pfb-ms-row .pfb-mark{color:#e7b45a}.pfb-ready .pfb-ic,.pfb-row.pfb-done .pfb-mark,.pfb-ms.pfb-done>.pfb-ms-row .pfb-mark{color:#7fd3a3}.pfb-ms.pfb-done>.pfb-ms-row .pfb-mark,.pfb-items .pfb-row.pfb-done .pfb-mark{border-color:#7fd3a3}.dela .pfb-btns #prof-live,.dela .pfb-help{background:transparent;color:#eceef3}" +
      ".notice{background:#132233;border-color:#2b4a66;color:#eceef3;box-shadow:none}.notice-i{border-color:#8cc4ff;color:#8cc4ff}.notice-x{color:#eceef3}.notice-back{color:#8cc4ff}" +
      ".problem{background:#3a1d1b;border-color:#6b2c27}.notice.bad{background:#3a1d1b;border-color:#e0685f}.notice.ok{background:#17301f;border-color:#4fa873}.talent-ver{color:#7fd3a3}" +
      ".card.aio-warn{background:#3a1d1b;border-color:#e0685f}.badge.aio-on{color:#7fd3a3}.badge.aio-bad{background:#3a1d1b;border-color:#e0685f;color:#f5b3ad}.card.aio-home{background:#2f1926}#aio summary{color:#f19ab8}" +
      ".msg.mine,.flow,.helpbox{border-color:#2b4a66}button.ai-btn{background:#2a1f33;color:#e6cdf2;border-color:#9a6bb0}.badge.ai-label{background:#2a1f33;color:#e6cdf2;border-color:#9a6bb0}" +
      ".oktxt{color:#7fd3a3}" +
      // Waiting and done badges are quiet on dark: a deep tint with light text, not a bright chip
      ".badge.held{background:#3a2f12;color:#f0c668;border-color:#5c4a1c}.badge.ready{background:#17301f;color:#7fd3a3;border-color:#2b5a3b}" +
      ".hb-post.answer .hb-kids .hb-post .hb-body{color:#eceef3}.hb-tag.green,.hb-post.answer{background:#17301f;color:#7fd3a3}.hb-post.answer .hb-body,.hb-post.answer strong{color:#eceef3}.dela.nl button.hb-link,.dela.nl .hb-nav button[aria-selected=true]{color:#f19ab8}.dela.nl .hb-nav button[aria-selected=true]{border-bottom-color:#f19ab8}" +
      // Step 146: the open group in the row of links, and the price on a card, readable on dark
      ".hb-group>summary.on{color:#f19ab8;border-bottom-color:#f19ab8}.hb-price{color:#f19ab8}.hb-listing:nth-child(even) .hb-art{color:#f19ab8}" +
      // Readable text on dark (at least 4.5 to 1): links, outlined buttons, the current tab, labels and blue buttons
      "a{color:#8cc4ff}.soon{color:#8cc4ff}button.ghost,.btn.ghost,button.mic{color:#f19ab8}.nav button[aria-current=page]{color:#f19ab8}button.blue,.btn.blue,button.ai-btn.blue{background:#1f6fb2;border-color:#1f6fb2;color:#fff}" +
      // UI review 2026-11-08: lighter text links, clear selected filters, visible fields and placeholders on dark cards
      ".linkish{color:#f19ab8}.pills button[aria-pressed=true],.pills button[aria-selected=true]{background:#f19ab8;color:#11131b;border-color:#f19ab8}" +
      "input,select,textarea{background:#11131b;border-color:#6b7389}input::placeholder,textarea::placeholder{color:#9aa1b2;opacity:1}" +
      ".badge.off{color:#a7adbb;border-color:#3a3f50}"),
    ".dela *{box-sizing:border-box}",
    ".top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 16px;background:linear-gradient(120deg,#1d1426,#3a1430);color:#fff;position:sticky;top:var(--dela-top,0px);z-index:5}",
    ".brand{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none}.brand img{width:38px;height:38px;border-radius:50%;flex:0 0 auto}",
    ".brand span{font-size:12px;font-weight:700;letter-spacing:.12em;opacity:.8;text-transform:uppercase}",
    ".grow{flex:1}",
    ".badge{display:inline-block;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:var(--soft);color:var(--ink);border:1px solid var(--line);white-space:nowrap}",
    ".badge.stage{background:#fff3d6;color:#7a5200;border-color:#e8c97a}.badge.C{background:#e3f3ea;color:#21613d;border-color:#b6dcc5}.badge.R{background:#e5f1fc;color:#0b5fa3;border-color:#b9d9f4}.badge.O{background:#fff3d6;color:#7a5200;border-color:#e8c97a}.badge.G{background:var(--pink);color:var(--pink-ink);border-color:#efc3d2}",
    ".avatar{width:36px;height:36px;border-radius:50%;background:#b8315e;color:#fff;font-weight:800;font-size:13px;display:inline-flex;align-items:center;justify-content:center;border:0;padding:0;cursor:pointer}",
    ".wrap{max-width:1040px;margin:0 auto;padding:16px}",
    "h1{font-size:28px;line-height:1.2;margin:18px 0 4px;font-weight:800;letter-spacing:-.01em}h2{font-size:19px;margin:0 0 8px;font-weight:800}h3{font-size:16px;margin:0 0 6px;font-weight:700}",
    "p{margin:0 0 10px}.muted{color:var(--muted)}.small{font-size:14px}",
    ".eyebrow{font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}",
    ".guide{border-left:4px solid var(--brand)}.guide-head{align-items:center;gap:10px}.guide-head img{width:28px;height:28px;border-radius:50%}" +
      ".guide-msg{background:var(--sel);color:var(--ink);border-radius:4px 14px 14px 14px;padding:10px 14px;margin:10px 0 8px;max-width:680px}.guide-msg p{margin:0}" +
      ".guide-choices{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 4px}.guide-me{margin:10px 0 0 auto;max-width:520px;background:var(--soft);border-radius:14px 4px 14px 14px;padding:8px 12px;width:fit-content}" +
      ".guide-ask{margin-top:10px;gap:8px}.guide-ask input{flex:1;min-width:0}.guide-alerts{margin-top:8px}.guide-alerts summary{cursor:pointer;font-weight:600}.guide-toggle{display:inline-flex;align-items:center;gap:6px}",
    ".card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:20px;margin:14px 0;box-shadow:var(--shadow)}",
    ".hero{border-radius:24px;padding:24px;margin:16px 0;color:#fff;background:var(--hot);box-shadow:0 14px 34px rgba(139,33,70,.25)}.hero.navy{background:var(--hero)}",
    ".hero h2{font-size:30px;line-height:1.15;margin:8px 0 10px;color:#fff}.hero p{color:rgba(255,255,255,.9);max-width:560px}",
    ".hero .pill-white{background:#fff;color:var(--brand);border-color:#fff}",
    ".grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}",
    ".stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@media (max-width:360px){.stats{grid-template-columns:minmax(0,1fr)}}@media (min-width:800px){.stats{grid-template-columns:repeat(4,minmax(0,1fr))}}",
    ".stat-tile{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;display:flex;gap:12px;align-items:flex-start}",
    ".chip{width:38px;height:38px;border-radius:50%;background:var(--pink);color:var(--pink-ink);display:inline-flex;align-items:center;justify-content:center;font-weight:800;flex:none}",
    ".tile{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;display:flex;gap:12px;align-items:flex-start}.tile.col{flex-direction:column;gap:2px}",
    ".soon{font-size:11px;font-weight:800;color:var(--blue);text-transform:uppercase;letter-spacing:.08em}",
    // Stacey's notice mockup of 2026-11-17: an information notice is pale blue with an even border, no stripe at the
    // left, and a soft shadow. Problems (.bad) and confirmations (.ok) keep their own colors and their stripe: they are
    // a different kind of message and are not recolored.
    ".notice{background:#eaf4ff;border:1px solid #b8d8f8;color:#172b4d;padding:14px 16px;border-radius:12px;margin:12px 0;font-size:15px;line-height:1.55;box-shadow:0 2px 8px rgba(11,18,32,.08)}",
    ".notice.bad,.notice.ok{border:0;border-left:4px solid var(--bad);color:var(--ink);box-shadow:none;padding:12px 14px;font-size:14px;line-height:1.5}" +
    // The dismissible form (D.infoNotice): icon, words, and an X at the top right that never sits over the words
    ".notice.info{display:flex;gap:14px;align-items:flex-start;padding:14px 6px 14px 16px}.notice-i{flex:0 0 auto;width:24px;height:24px;margin-top:1px;border:2px solid #0d83dd;color:#0d83dd;border-radius:50%;font-weight:700;font-size:14px;line-height:20px;text-align:center;font-style:normal}" +
    ".notice-words{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}.dela .notice-x{flex:0 0 auto;width:44px;height:44px;min-height:44px;margin:-8px 0 -8px 0;padding:0;background:transparent;border:0;color:#172b4d;font-size:24px;line-height:1;border-radius:10px;cursor:pointer;justify-content:center}" +
    ".dela .notice-x:hover{background:rgba(13,131,221,.12)}.dela .notice-x:focus-visible{outline:2px solid #0d83dd;outline-offset:2px}.dela .notice-back{background:transparent;border:0;padding:6px 2px;min-height:0;color:var(--blue);font-weight:600;text-decoration:underline;cursor:pointer;font-size:13px}" +
    ".notice.bad{border-color:var(--bad);background:#fdeceb}.notice.ok{border-color:var(--ok);background:#e9f5ee}p.small.bad{color:var(--bad)}p.small.ok{color:var(--ok)}" +
    "@media (max-width:640px){table.stack thead{display:none}table.stack,table.stack tbody,table.stack tr,table.stack td{display:block;width:100%}table.stack tr{border-bottom:1px solid var(--line);padding:10px 0}table.stack td{border:0;padding:3px 0}table.stack td[data-label]:before{content:attr(data-label);display:block;font-size:12px;color:var(--muted);font-weight:700}}" +
    "@media (max-width:640px){table.stack tr.band th{display:block;width:100%}}" +
    ".watermarked{position:relative;overflow:hidden}.watermarked:after{content:attr(data-watermark);position:absolute;left:-10%;right:-10%;top:45%;text-align:center;font-size:22px;font-weight:700;color:var(--ink);opacity:.07;transform:rotate(-18deg);pointer-events:none;white-space:nowrap}" +
    ".doc-grid{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:14px;align-items:start}.doc-right{position:sticky;top:10px}@media (max-width:900px){.doc-grid{grid-template-columns:1fr}.doc-right{position:static;order:-1}}" +
    ".doc-sec{margin:14px 0}.doc-h{margin:0 0 4px}.qp-item{border-left:4px solid var(--line);padding:4px 10px}.qp-item.blocking{border-color:var(--bad)}.qp-item.attention{border-color:var(--brand)}.qp-item.pass{border-color:var(--ok)}" +
    ".raci-cell{min-width:44px;padding:4px 8px;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:8px}tr.raci-bad td:first-child{color:var(--bad);font-weight:700}" +
    // Step 119h (K): the "Who does what" card. The colors are the theme's own, so Dark follows.
    "select.raci-cell{box-sizing:border-box;min-width:0;width:100%;max-width:230px;font-size:13px}.raci td:first-child{min-width:170px;overflow-wrap:break-word}.raci-warn{color:var(--bad);font-weight:700;font-size:12px;margin-top:2px}.raci-warn[hidden]{display:none}" +
    "tr.raci-bad td:first-child .raci-step{color:var(--ink);font-weight:400}.raci-aka{font-size:13px;font-weight:400;color:var(--muted)}.raci-key{list-style:none;margin:0 0 10px;padding:0;font-size:13px;color:var(--muted)}.raci-key li{margin:0 0 2px}" +
    ".img-list{display:flex;flex-direction:column;gap:10px;margin:8px 0}.img-fig{position:relative;margin:0}.img-fig img{display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:10px;cursor:zoom-in;background:var(--bg)}.img-fig figcaption{font-style:italic;color:var(--muted);font-size:14px;margin-top:4px}" +
    ".img-tools{position:absolute;top:8px;right:8px;display:none;gap:6px;z-index:2}.img-fig.editable:hover .img-tools,.img-fig.editable:focus-within .img-tools,.img-fig.show-tools .img-tools{display:flex}.img-tools button{padding:4px 10px;font-size:13px}.img-bar{margin:6px 0}.img-drop{outline:3px dashed var(--blue);outline-offset:2px}.img-thumb{width:96px;height:64px;object-fit:cover;border:1px solid var(--line);border-radius:8px}" +
    ".img-full{position:fixed;inset:0;z-index:2147483003;background:rgba(15,18,25,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:48px 12px 12px;touch-action:pinch-zoom;overflow:auto}.img-full img{max-width:100%;max-height:85vh;object-fit:contain;touch-action:pinch-zoom}.img-full .img-cap{color:#fff;font-style:italic;margin:8px 0 0}.img-x{position:fixed;top:10px;right:10px;background:#fff;color:#1c2230;border-color:#fff;min-width:44px;min-height:44px;justify-content:center}" +
    ".dela-modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(920px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;background:var(--card);border-radius:18px;padding:18px;z-index:2147483002;box-shadow:0 20px 60px rgba(0,0,0,.3)}.modal-foot{margin-top:12px;gap:8px;flex-wrap:wrap}button.ghost.grey{color:var(--muted);border-color:var(--line)}.conf-section{margin-top:18px;padding-top:12px;border-top:1px solid var(--line)}.conf-section h3{margin:0 0 6px}.conf-file{padding:8px 0;border-bottom:1px solid var(--line)}.conf-file:last-child{border-bottom:0}.conf-upload,.conf-link-form{margin:6px 0 10px}.conf-msg{padding:6px 10px;margin:6px 0;border-radius:10px;background:var(--soft,#f4f4f6)}.conf-msg.mine{margin-left:24px}.sens-box{margin:8px 0}.agency-box{border:1px solid var(--line);border-radius:12px;padding:8px 10px;margin:6px 0}.badge.agency{background:#2b1834;color:#fff}.avatar-dot{display:inline-flex;width:32px;height:32px;border-radius:50%;background:var(--line);align-items:center;justify-content:center;font-weight:700}.img-toolbar button[aria-pressed=true]{background:var(--brand);color:var(--brand-ink)}.img-center{text-align:center}" +
    ".img-stage{position:relative;display:inline-block;margin:8px 0;max-width:100%;line-height:0}.img-canvas{display:block;max-width:100%;height:auto;cursor:crosshair;touch-action:none;border:1px solid var(--line);border-radius:10px}.img-over{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}.img-flagbar{background:#fff7cc;border:1px solid #f5c518;border-radius:10px;padding:8px 12px;margin:6px 0}.img-toolbar{gap:6px;flex-wrap:wrap}" +
    ".msg{max-width:80%;margin:8px 0;padding:10px 12px;border-radius:14px;background:var(--bg);border:1px solid var(--line)}.msg.mine{margin-left:auto;background:var(--bluebg);border-color:#b9d9f4}" +
    ".tool-group{border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin:6px 0;background:var(--card)}.tool-group summary{cursor:pointer;list-style:revert}" +
    "button.ai-btn{border-color:#7a4b8c;color:#5a2d6b;background:#f7f0fa}button.ai-btn.blue{background:var(--blue);color:#fff;border-color:var(--blue)}.badge.ai-label{background:#f7f0fa;color:#5a2d6b;border:1px solid #d8c2e2}" +
    ".dela .help-q:focus-visible{outline:2px solid var(--blue);outline-offset:3px}" +
    // The help tip (step 39): a small icon whose click and tap area is larger than the picture, and a small white box that floats
    ".dela .help-q{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;box-sizing:border-box;width:18px;height:18px;min-width:18px;min-height:0;margin:0;padding:0;border-radius:50%;border:1.5px solid var(--muted);background:transparent;color:var(--muted);font-size:11px;font-weight:700;line-height:1;text-decoration:none;box-shadow:none;cursor:pointer;vertical-align:middle}" +
    ".dela .help-q:before{content:'';position:absolute;inset:-5px;border-radius:50%}@media (pointer:coarse){.dela .help-q:before{inset:-13px}}.dela .help-q:hover,.dela .help-q[aria-expanded=true]{color:var(--ink);border-color:var(--ink);background:transparent}" +
    ".tipbox{position:fixed;left:0;top:0;z-index:40;box-sizing:border-box;width:max-content;max-width:min(300px,calc(100vw - 16px));margin:0;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 32px 10px 12px;box-shadow:0 4px 14px rgba(11,18,32,.1);font-size:14px;font-weight:400;font-style:normal;line-height:1.45;color:var(--ink);text-align:left;text-transform:none;letter-spacing:0;white-space:normal;overflow-wrap:anywhere}.tipbox[hidden]{display:none}" +
    ".tip-h{display:block;margin:0 0 3px;font-weight:700}.tip-t{display:block}.dela .tip-x{position:absolute;top:4px;right:4px;width:24px;height:24px;min-width:0;min-height:0;padding:0;border:0;border-radius:6px;background:transparent;color:var(--muted);font-size:18px;font-weight:400;line-height:1;box-shadow:none;cursor:pointer}.dela .tip-x:hover{color:var(--ink);background:var(--sel)}.dela .tip-more{display:block;margin:6px 0 0;padding:0;font-size:14px;font-weight:600}.dela .tip-more[hidden]{display:none}",
    "button,.btn{font:inherit;font-weight:700;border-radius:999px;border:1.5px solid var(--brand);background:var(--brand);color:var(--brand-ink);padding:10px 20px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:6px;line-height:1.2}",
    "button.blue,.btn.blue{background:var(--blue);border-color:var(--blue);color:#fff}",
    "button.ghost,.btn.ghost{background:transparent;color:var(--brand)}button.danger{background:var(--bad);border-color:var(--bad);color:#fff}button.small,.btn.small{padding:6px 14px;font-size:14px}",
    ".top button.ghost,.top .btn.ghost{color:#fff;border-color:rgba(255,255,255,.45)}",
    "button:disabled{opacity:.55;cursor:not-allowed}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid var(--blue);outline-offset:2px}",
    "input,select,textarea{font:inherit;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:9px 12px;max-width:100%}",
    "label{display:block;font-size:14px;font-weight:700;margin:10px 0 4px}",
    ".row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}",
    ".seg{display:inline-flex;border:1px solid rgba(255,255,255,.35);border-radius:999px;overflow:hidden}.seg button{border:0;border-radius:999px;background:transparent;color:#fff;font-weight:700;padding:6px 14px;font-size:14px}.seg button[aria-pressed=true]{background:#fff;color:var(--brand)}",
    ".sub-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin:12px 0}.sub-plan{border:1px solid var(--line);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:6px;background:var(--card)}.sub-plan.current{border:2px solid var(--pink-ink);background:var(--sel)}.sub-mine{align-self:flex-start}.sub-price{font-size:17px;font-weight:700;margin:0}.sub-feats{margin:6px 0;padding-left:18px;font-size:13px;flex:1 1 auto}.sub-feats li{margin:2px 0}.sub-plan .btn{align-self:flex-start;margin-top:auto}.limit-banner{background:#fff7d6;border-color:#e6c84f;color:#3d2f00}.dela .sub-plan a.btn.ghost{background:transparent;color:var(--pink-ink);border:1px solid var(--pink-ink)}",
    // Step 17: category search (suggestions under the box), the three lists, the category line on a result, the profile picker
    ".cat-search{position:relative}.cat-suggest{position:absolute;left:0;right:0;top:100%;z-index:30;margin:4px 0 0;padding:4px;list-style:none;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.12);max-height:320px;overflow:auto}" +
    ".cat-suggest li{padding:8px 10px;border-radius:8px;cursor:pointer;line-height:1.35}.cat-suggest li:hover,.cat-suggest li[aria-selected=true]{background:var(--sel)}" +
    ".talent-cats{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0 12px}.talent-cats select{width:100%}.cat-line{color:var(--pink-ink);font-weight:600;margin:2px 0}" +
    // Step 18: Talent results in the mockup layout (photo or initial, who, about, then the two actions with the gig to invite for)
    ".talent-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:16px 0 8px}.talent-sort select{margin-left:6px}.talent-help{margin:12px 0;padding:12px 16px;border:1px solid var(--line);border-radius:12px;background:var(--sel)}.talent-help summary{cursor:pointer}" +
    ".talent-card{margin:8px 0}.talent-top{display:grid;grid-template-columns:96px minmax(180px,280px) 1fr;gap:18px;align-items:center}.talent-photo{width:96px;height:96px;border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center}" +
    ".talent-rule{border-left:1px solid var(--line);padding-left:18px;align-self:stretch}.talent-clear{background:transparent;border:0;color:var(--pink-ink);font-weight:700;text-decoration:underline;cursor:pointer;padding:6px 4px;min-height:0}" +
    ".talent-cats{align-items:end}.talent-go{margin:8px 0;display:flex}.talent-go button{width:100%;min-height:44px}.talent-gig-word{font-weight:700;white-space:nowrap}.talent-rev{white-space:nowrap}.talent-star{color:#b7791f}" +
    ".talent-photo.none{background:var(--pink);color:var(--pink-ink);font-size:32px;font-weight:700}.talent-trust{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin-top:6px;font-size:14px}.talent-ver{color:#21613d;font-weight:700;padding-right:12px;border-right:1px solid var(--line)}" +
    ".talent-tags{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.talent-tag{font-size:12px;font-weight:600;padding:3px 10px;border-radius:999px;background:var(--pink);color:var(--pink-ink)}" +
    ".talent-acts{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}.talent-gig{display:flex;flex-direction:row;align-items:center;gap:10px;flex:1 1 320px;min-width:0;padding-left:14px;border-left:1px solid var(--line)}.talent-gig select{flex:1 1 auto;min-width:0;width:auto}.talent-acts{align-items:center}" +
    ".talent-acts button{min-height:40px}@media (max-width:720px){.talent-top{grid-template-columns:56px 1fr;align-items:start}.talent-photo{width:56px;height:56px;font-size:22px}.talent-about{grid-column:1 / -1}.talent-rule{border-left:0;padding-left:0}.talent-acts button{flex:1 1 100%}.talent-gig{flex-wrap:wrap;border-left:0;padding-left:0}}" +
    // Step 18 part 2: the full profile page (header, tabs with a clear selected and focused state, facts, items)
    ".tp-photo{width:84px;height:84px;font-size:30px}.tp-tabs{display:flex;flex-wrap:wrap;gap:4px;margin:14px 0 10px;border-bottom:1px solid var(--line)}" +
    ".dela .tp-tabs button{background:transparent;border:0;border-bottom:3px solid transparent;border-radius:0;color:var(--muted);font-weight:700;padding:10px 12px;min-height:44px}" +
    ".dela .tp-tabs button[aria-selected=true]{color:var(--pink-ink);border-bottom-color:var(--pink-ink)}.dela .tp-tabs button:focus-visible{outline:2px solid var(--pink-ink);outline-offset:-2px}" +
    "@media (max-width:700px){.dela #home-live-profile{display:none}}.pf-head{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap}.pf-head .grow{flex:1 1 300px}.pf-ready{display:flex;gap:8px 14px;align-items:center;flex-wrap:wrap;background:var(--soft);border-radius:12px;padding:10px 14px;margin:12px 0 14px}.pf-ready .pf-states{flex:1 1 280px;color:var(--muted);font-size:14px}.pf-tabs{display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid var(--line);margin:0 0 14px}.dela .pf-tabs button{background:transparent;border:0;border-bottom:3px solid transparent;border-radius:8px 8px 0 0;padding:10px 18px;min-height:44px;color:var(--muted);font-weight:600}.dela .pf-tabs button[aria-selected=true]{color:var(--pink-ink);border-bottom-color:var(--pink-ink);background:var(--sel)}.pf-grid{display:grid;grid-template-columns:220px minmax(0,1fr) 280px;gap:16px;align-items:start;margin:0 0 16px}.pf-grid>.card,.dela.nl .pf-grid>.card,.pf-rail>.card,.dela.nl .pf-rail>.card{margin:0}.pf-rail{display:flex;flex-direction:column;gap:12px}@media (max-width:1150px){.pf-grid{grid-template-columns:200px minmax(0,1fr)}.pf-rail{grid-column:1 / -1}}@media (max-width:800px){.pf-grid{grid-template-columns:minmax(0,1fr)}}.pf-nav-h{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:700;margin:0 0 6px}.dela .pf-nav button{display:block;width:100%;text-align:left;background:transparent;border:0;border-radius:8px;padding:10px 12px;min-height:44px;color:var(--ink);font-weight:500}.dela .pf-nav button[aria-current=true]{background:var(--sel);color:var(--pink-ink);font-weight:700}.pf-sec-h{gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 8px}.pf-sec-h h2{margin:0}.pf-sec-h h2:focus{outline:none}.pf-foot{border-top:1px solid var(--line);margin-top:14px;padding-top:12px}.pf-all .pf-sec+.pf-sec{border-top:1px solid var(--line);margin-top:14px;padding-top:14px}.pf-all .pf-panel+.pf-panel{margin-top:16px}.tp-ownbar{display:flex;gap:10px 12px;align-items:center;flex-wrap:wrap;background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin:0 0 12px}.tp-ownbar .grow{flex:1 1 280px}.dela .tp-ownbar button{min-height:40px}.tp-headline{margin:2px 0 8px;font-size:17px}.tp-meta{display:flex;flex-wrap:wrap;gap:6px 0;font-size:14px;align-items:center}.tp-meta>span{padding:0 12px;border-left:1px solid var(--line)}.tp-meta>span:first-child{padding-left:0;border-left:0}.tp-meta .tp-check{font-weight:700;border-right:0}.tp-rows .tp-row{display:grid;grid-template-columns:140px minmax(0,1fr);gap:8px 14px;align-items:start;padding:10px 0;border-top:1px solid var(--line)}.tp-rows .tp-row:first-child{border-top:0;padding-top:0}.tp-rows .tp-row:last-child{padding-bottom:0}.tp-row-k{margin:4px 0 0;font-size:15px}@media (max-width:600px){.tp-rows .tp-row{grid-template-columns:minmax(0,1fr)}}.tp-svc{display:flex;gap:10px 16px;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:8px 0}.tp-svc .grow{flex:1 1 220px;min-width:0}.tp-svc-p{display:flex;flex-direction:column;align-items:flex-start;min-width:110px}.tp-timeline{list-style:none;margin:0;padding:0 0 0 22px;border-left:2px solid var(--pink-ink)}.tp-timeline li{position:relative;margin:0 0 14px}.tp-timeline li:last-child{margin-bottom:0}.tp-timeline li:before{content:'';position:absolute;left:-29px;top:6px;width:12px;height:12px;border-radius:50%;background:var(--pink-ink)}.tp-timeline b{display:block;font-size:16px}.tp-tl-sub{display:block;color:var(--muted)}.dela .card.tp-empty{border-style:dashed;display:flex;gap:10px 14px;align-items:center;flex-wrap:wrap}.tp-empty h2{margin:0}.tp-empty>div{display:flex;gap:8px 12px;align-items:center;flex-wrap:wrap}.dela .tp-empty .tp-edit{margin-top:0}.tp-blank,.tp-blank-acts{text-align:center}.tp-blank{padding:14px 0 0}.tp-rev-d summary{cursor:pointer;margin:0 0 8px}.tp-rev-one{margin:0 0 10px}.tp,.pf,.st-wrap{--tp-band:linear-gradient(100deg,#eef6fd 0%,#dcecfa 55%,#f2f8fe 100%);--tp-tint:#f8e6ee;--tp-tag:#f6dce7;--tp-rule:#ecd3de}.dela .tp-ownbar{background:var(--tp-tint);border:0;border-radius:12px;padding:12px 16px}.tp-own-h{margin:0;font-size:18px;color:var(--pink-ink);display:flex;gap:8px;align-items:center}.tp-own-h svg.ic{width:20px;height:20px}.dela .tp-own-b{display:inline-flex;gap:8px;align-items:center;min-height:42px;padding:8px 16px;font-size:15px}.dela .tp-own-b.ghost{background:var(--card);border:1.5px solid var(--pink-ink);color:var(--ink)}.dela .tp-own-b[aria-pressed=true]{box-shadow:0 0 0 3px rgba(139,33,70,.18)}.tp-own-b svg.ic{width:18px;height:18px}.dela .card.tp-head{background:var(--tp-band);border:0;padding:22px 24px}.tp-head h1{font-size:32px;line-height:1.15;font-weight:800;letter-spacing:-.01em}.tp-headline{margin:4px 0 10px;font-size:19px;color:var(--muted)}.tp-head-grid{grid-template-columns:128px minmax(0,1fr) minmax(0,auto)}.dela .tp-photo{width:128px;height:128px;font-size:44px;box-shadow:0 0 0 4px #fff}.tp-meta{font-size:15px;gap:8px 0}.tp-meta>span{display:inline-flex;gap:6px;align-items:center;padding:0 14px;border-left:1px solid #b9d9f4}.tp-meta svg.ic{width:18px;height:18px}.tp-meta .tp-check{font-weight:700;color:var(--ink)}.tp-li{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:5px;background:#0a66c2;color:#fff;font-weight:800;font-size:13px;font-family:Arial,Helvetica,sans-serif;line-height:1;flex:none}.tp-okdot{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:#2f9e5b;color:#fff;font-size:12px;font-weight:800}.tp .talent-star{color:#e8a713}.dela .tp .tp-tabs{gap:8px;margin:16px 0 14px}.dela .tp .tp-tabs button{font-size:17px;font-weight:500;color:var(--ink);padding:12px 18px}.dela .tp .tp-tabs button[aria-selected=true]{color:var(--pink-ink);font-weight:700;border-bottom-color:var(--pink-ink)}.tp .tp-panel .card{position:relative;border-radius:14px;padding:20px 22px}.tp .tp-panel .card>h2,.tp-check-h{font-size:22px;margin:0 0 10px}.tp-check-h{display:flex;gap:10px;align-items:center;font-size:19px}.tp-check-h .tp-li{width:30px;height:30px;font-size:18px;border-radius:6px}.dela .tp .tp-edit{display:inline-flex;gap:6px;align-items:center;background:transparent;border:0;color:var(--pink-ink);font-weight:600;padding:6px 8px;min-height:36px}.dela .tp .tp-edit:hover{background:var(--tp-tint)}.tp .tp-edit svg.ic,.tp-add svg.ic{width:17px;height:17px}.dela .tp .tp-panel .card .tp-edit{position:absolute;top:14px;right:14px;margin:0}.dela .tp .tp-panel .card.tp-rows .tp-edit,.dela .tp .tp-panel .card .tp-editor .tp-edit{position:static;margin-top:6px}.dela .tp .tp-head .tp-edit{margin:0 0 8px;padding-left:0}.dela .tp-add{display:inline-flex;gap:6px;align-items:center;background:var(--tp-tint);border:1.5px dashed #d59ab3;color:var(--pink-ink);font-weight:700;min-height:42px;padding:8px 16px;margin-top:8px}.dela .tp-empty .tp-add{margin-top:0}.tp .talent-tag{background:var(--tp-tag);color:var(--ink);font-size:14px;font-weight:500;padding:6px 14px}.tp-rows .tp-row{border-top-color:var(--tp-rule)}.tp-tile{display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:12px;background:var(--tp-tint);color:var(--pink-ink);flex:none}.tp-tile svg.ic{width:28px;height:28px}.tp-tile.big{width:84px;height:84px;border-radius:16px;margin:0 0 12px}.tp-tile.big svg.ic{width:44px;height:44px}.tp-blank-h{margin:0 0 6px;font-size:26px}.tp-svc h3{font-size:18px}.tp-svc-p b{font-size:19px}.tp-glance{list-style:none;margin:0;padding:0}.tp-glance li{display:flex;gap:12px;align-items:center;padding:7px 0;font-size:16px}.tp-glance svg.ic{width:20px;height:20px;flex:none}.tp-rev-d,.tp-rev-one{border-radius:14px}.tp #tp-rev-sum h2{font-size:24px}.tp-timeline b{font-size:18px}@media (max-width:900px){.tp-head-grid{grid-template-columns:72px minmax(0,1fr)}.dela .tp-photo{width:72px;height:72px;font-size:28px}.tp-head h1{font-size:24px}.dela .tp .tp-panel .card .tp-edit,.dela .tp .tp-panel .card.tp-rows .tp-edit{position:static;margin-top:8px}}.pf-head h1{font-size:30px;font-weight:800;letter-spacing:-.01em}.dela .pf-head #prof-live{display:inline-flex;gap:8px;align-items:center;background:var(--card);border:1.5px solid var(--pink-ink);color:var(--pink-ink);font-weight:700;min-height:44px;padding:8px 18px}.pf-head #prof-live svg.ic{width:18px;height:18px}.dela .pf-ready{background:var(--tp-band);padding:12px 16px}.pf-ready .badge{background:var(--card);border-color:var(--tp-rule);color:var(--ink);font-weight:700;font-size:14px;padding:5px 12px}.pf-ready .badge.ready{background:var(--okbg);border-color:var(--okline);color:#21613d}.pf-ready .pf-states{color:var(--ink)}.dela .pf-ready .linkish{color:var(--pink-ink);font-weight:700}.dela .pf-tabs{gap:8px}.dela .pf-tabs button{font-size:17px;font-weight:500;color:var(--ink);padding:12px 20px}.dela .pf-tabs button[aria-selected=true]{background:var(--tp-tint);color:var(--pink-ink);font-weight:700}.pf .pf-grid>.card,.pf .pf-rail>.card{border-radius:14px}.pf-nav-h{color:var(--pink-ink)}.dela .pf-nav button{display:flex;gap:10px;align-items:center;font-size:16px}.pf-nav button svg.ic{width:19px;height:19px;flex:none;color:var(--muted)}.dela .pf-nav button[aria-current=true]{background:var(--tp-tint)}.pf-nav button[aria-current=true] svg.ic{color:var(--pink-ink)}.dela .pf-nav button:hover{background:var(--tp-tint)}.pf-sec-h h2{font-size:26px;font-weight:800}.pf-sec-h .badge{background:var(--tp-tag);border-color:var(--tp-rule);color:var(--ink);font-weight:600;padding:4px 12px}.pf-form h3{color:var(--pink-ink)}.pf-rail .card h2{font-size:19px;margin:0 0 8px}.pf-rail #pf-vis{background:var(--tp-tint);border-color:var(--tp-rule)}.pf-foot{border-top-color:var(--tp-rule)}.dela .pf-save #pf-next{font-weight:700}.pf #pf-unsaved{color:var(--pink-ink);font-weight:600}.rv-grid{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;margin:8px 0 0}.rv-left{flex:1 1 260px;max-width:420px;min-width:0}.rv-right{flex:2 1 420px;min-width:0}.dela .rv-grid .card,.dela.nl .rv-grid .card{margin:0 0 12px;border-radius:14px;padding:16px 18px}.rv-avg{margin:0;font-size:22px}.rv-avg b{font-weight:800}.rv-grid .talent-star{color:#e8a713}.rv-details summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center}.rv-details summary::-webkit-details-marker{display:none}.rv-details summary:after{content:'⌄';font-size:20px;color:var(--pink-ink)}.rv-details[open] summary:after{content:'⌃'}.rv-details-h{font-size:19px;font-weight:800}.rv-rows{margin:8px 0 0}.rv-rows div{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--line)}.rv-rows div:first-child{border-top:0}.rv-rows dt{color:var(--ink)}.rv-rows dd{margin:0;font-weight:600;text-align:right}.rv-by{margin:0;font-size:18px;font-weight:800;overflow-wrap:anywhere}.rv-when{margin:2px 0 6px}.rv-body{margin:0;white-space:pre-wrap}.rv-resp{margin:8px 0 0;padding-left:10px;border-left:3px solid var(--line)}.rv-cat{margin:10px 0 0;padding-top:8px;border-top:1px solid var(--line)}.rv-cat summary{cursor:pointer;font-weight:700;min-height:28px}.rv-cat .rv-rows div{padding:6px 0}.dela .rv-all{display:block;width:100%;background:var(--pink);border:1px solid var(--line);color:var(--pink-ink);font-weight:700;min-height:46px;border-radius:12px}.rv-past-h{margin:14px 0 4px}.ready-steps{margin:10px 0 0;border-top:1px solid var(--line);padding-top:8px}.ready-steps>summary{cursor:pointer;min-height:32px;padding:4px 0}.ready-steps-h{font-weight:700}.pf-avail{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;background:var(--card);border:1px solid var(--tp-rule);border-radius:12px;padding:10px 16px;margin:0 0 14px}.pf-avail-h{margin:0;font-size:16px;font-weight:800}.pf-av-opts{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}.pf-av-opt{display:inline-flex;gap:6px;align-items:center}.dela .pf-av-opt>button:first-child{min-height:40px}.pf-avail-say{flex:1 1 260px;margin:0;color:var(--muted)}.nc-item{border-top:1px solid var(--line);padding:10px 0}.nc-item textarea{box-sizing:border-box}.ho-part{background:var(--soft);border-radius:10px;padding:10px 12px;margin:0 0 10px}.ho-need{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}.ho-need:first-child{border-top:0}.ho-need .grow{flex:1 1 220px;min-width:0}.ho-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0}.ho-checks{border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin:8px 0 0}.ho-checks legend{font-weight:700;padding:0 6px}.ho-check{display:flex;gap:10px;align-items:flex-start;padding:6px 0}.ho-check.off{opacity:.7}.ho-check input{margin-top:4px}.wf-host:empty{display:none}.wf{list-style:none;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px;padding:0;margin:10px 0 0}.wf-step{display:flex;flex-direction:column;gap:6px;align-items:flex-start;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--card);min-width:0}.wf-n{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;border:1.5px solid var(--line);font-weight:800;font-size:13px;color:var(--muted);flex:none}.wf-b{min-width:0}.wf-t{display:block;font-size:14px;line-height:1.25}.wf-s{display:block;font-size:12px;color:var(--muted);line-height:1.3;margin-top:2px}.wf-done{background:var(--okbg);border-color:var(--okline)}.wf-done .wf-n{background:var(--ok);border-color:var(--ok);color:#fff}.wf-now{border:2px solid var(--pink-ink);background:var(--pink)}.wf-now .wf-n{background:var(--brand);border-color:var(--brand);color:#fff}.wf-next{border:2px dashed var(--pink-ink)}.wf-next .wf-n{border-color:var(--pink-ink);color:var(--pink-ink)}.wf-skip,.wf-na{border-style:dashed;opacity:.75}.wf-loop{border-style:dashed}.wf-loop.wf-now{border-style:solid}.wf-row{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}.wf-row:first-child{border-top:0;padding-top:0}.wf-row .grow{flex:1 1 180px;min-width:0}@media (max-width:1100px){.wf{grid-template-columns:repeat(4,minmax(0,1fr))}}@media (max-width:640px){.wf{grid-template-columns:minmax(0,1fr)}.wf-step{flex-direction:row;align-items:center}.wf-s{display:none}}.md>p{margin:0 0 8px}.md>:last-child{margin-bottom:0}.md .md-h{margin:12px 0 4px;font-size:16px}.md h4.md-h{font-size:15px}.md>.md-h:first-child{margin-top:0}.md .md-ol{margin:0 0 8px;padding-left:22px}.md .md-img{display:block;max-width:100%;max-height:420px;height:auto;border-radius:10px;margin:8px 0}.md-bar{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 6px}.md-rich{min-height:150px;max-height:520px;overflow:auto;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);line-height:1.5}.md-rich:focus{outline:2px solid var(--ink);outline-offset:1px}.md-rich:empty:before{content:attr(data-ph);color:var(--muted)}.md-rich ul,.md-rich ol{margin:0 0 8px;padding-left:22px}.md-rich h3{margin:12px 0 4px;font-size:16px}.md-rich img{display:block;max-width:100%;max-height:320px;height:auto;border-radius:10px;margin:8px 0;cursor:pointer}.md-alt{margin:0 0 6px}.md-alt label{display:block;margin:0 0 2px}.dela .md-alt-in{width:100%;box-sizing:border-box}.dela .md-btn{min-height:36px;padding:4px 10px}.dela .md-b{font-weight:800}.dela .md-i{font-style:italic}.md-prev{margin:10px 0 0;padding:12px 14px;border:1px solid var(--line);border-radius:10px;background:var(--soft)}.md-prev-h{margin:0 0 6px;font-weight:700}.tp-self-card{background:var(--sel);margin:0 0 12px}.dela .tp-edit{margin-top:8px}.tp-editor label{display:block;font-weight:700;margin:0 0 2px}.tp-editor textarea,.tp-editor input{box-sizing:border-box}" +
    // Step 130: the freelancer Profile header and status banner (Stacey's mock-up, 2026-12-14)
    ".pfb-head{margin:0 0 14px}.pfb-crumbs{font-size:15px;color:var(--muted);margin:0 0 4px}.dela .pfb-crumbs .linkish{color:var(--muted);font-weight:500;padding:0;min-height:32px}.pfb-crumbs [aria-current]{color:var(--ink)}"+
    ".pfb-top{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap;margin:0 0 14px}.pfb-top .grow{flex:1 1 300px}.pfb-top h1{margin:0;font-size:32px;font-weight:800;letter-spacing:-.01em}.pfb-top p{margin:2px 0 0}"+
    ".pfb-btns{display:flex;gap:10px;flex-wrap:wrap}.dela .pfb-btns #prof-live,.dela .pfb-help{display:inline-flex;gap:8px;align-items:center;background:var(--card);border:1.5px solid var(--ink);color:var(--ink);font-weight:600;min-height:44px;padding:8px 16px;border-radius:10px;text-decoration:none}.pfb-btns svg.ic{width:18px;height:18px}"+
    ".pfb{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 20px;box-shadow:0 1px 3px rgba(0,0,0,.06)}.pfb-main{display:flex;gap:14px 18px;align-items:center;flex-wrap:wrap}"+
    ".pfb-ic{flex:none;display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;border-right:1px solid var(--line);padding-right:16px;color:#b36a12}.pfb-ic svg.ic{width:34px;height:34px}.pfb-ready .pfb-ic{color:#21613d}.pfb-paused .pfb-ic,.pfb-checking .pfb-ic{color:var(--pink-ink)}"+
    ".pfb-txt{flex:1 1 340px;min-width:0}.pfb-txt h2{margin:0;font-size:21px;font-weight:800}.pfb-txt>p{margin:2px 0 8px;color:var(--muted)}.pfb-prog{display:flex;gap:8px 14px;align-items:center;flex-wrap:wrap}"+
    ".pfb-bar{flex:1 1 220px;max-width:520px;height:9px;border-radius:9px;background:var(--tp-tag,#f6dce7);overflow:hidden}.dela .pfb-bar span{background:var(--pink-ink);border-radius:9px}.dela .pfb-ready .pfb-bar span{background:#21613d}"+
    ".pfb-count{color:var(--muted);font-size:15px;white-space:nowrap}.pfb-sep{width:1px;height:20px;background:var(--line)}.dela .pfb-toggle{color:var(--pink-ink);font-weight:600;padding:4px 2px;min-height:36px;text-decoration:none}.dela .pfb-toggle:hover,.dela .pfb-act:hover{text-decoration:underline}"+
    ".dela .pfb-go{flex:none;min-height:48px;padding:10px 22px;font-size:17px;font-weight:700;border-radius:10px}.pfb-ready .pfb-go{font-size:15px;min-height:42px}"+
    ".pfb-list{border-top:1px solid var(--line);margin:14px 0 0;padding:6px 0 0}.pfb-rows{list-style:none;margin:0;padding:0}.pfb-row{display:flex;gap:10px 14px;align-items:center;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid var(--line);border-radius:8px}"+
    ".pfb-row .grow{flex:1 1 240px;min-width:0}.pfb-row b{display:block}.pfb-note{display:block}.pfb-row.pfb-now{background:#fdf1df;border-bottom-color:transparent}.pfb-mark{flex:none;display:inline-flex;color:#b36a12}.pfb-mark svg.ic{width:22px;height:22px}"+
    ".pfb-row.pfb-done .pfb-mark{color:#21613d}.dela .pfb-act{color:var(--pink-ink);font-weight:600;min-height:36px;padding:4px 6px;text-decoration:none}.pfb-how{padding:8px 12px 2px}.pfb-how summary{cursor:pointer;display:flex;gap:10px;align-items:center;color:var(--pink-ink);min-height:36px}.pfb-how summary svg.ic{width:20px;height:20px}"+
    ".pfb svg.ic,.pfb-head svg.ic{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.dela .pfb-ic svg.ic,.dela.nl .pfb-ic svg.ic{width:34px;height:34px}.dela .pfb-mark svg.ic,.dela.nl .pfb-mark svg.ic{width:22px;height:22px}"+
    // Step 130c: the checklist in milestones; each one opens to show its own steps, indented under it
    ".pfb-ms{border-bottom:1px solid var(--line)}.pfb-ms-row{display:flex;gap:10px 14px;align-items:center;flex-wrap:wrap;padding:10px 12px;border-radius:8px}.pfb-ms-row .grow{flex:1 1 240px;min-width:0}.pfb-ms-row b{display:block}"+
    ".pfb-ms.pfb-now>.pfb-ms-row{background:#fdf1df}.pfb-ms.pfb-done>.pfb-ms-row .pfb-mark{color:#21613d}.pfb-items{margin:0 0 10px 34px;padding:0 0 0 8px;border-left:2px solid var(--line)}.pfb-items[hidden]{display:none}.pfb-items .pfb-row{border-bottom:0;padding:6px 10px}.pfb-items .pfb-row b{font-weight:600}"+
    ".dela .pfb button.linkish.pfb-more{color:var(--muted);font-weight:600;min-height:36px;padding:4px 6px;text-decoration:none}.dela .pfb button.linkish.pfb-more:hover{text-decoration:underline}.pfb-allrow{padding:8px 12px 0}.dela .pfb button.linkish.pfb-all{color:var(--pink-ink);font-weight:600;min-height:36px;padding:4px 0;text-decoration:none}.dela .pfb button.linkish.pfb-all:hover{text-decoration:underline}"+
    // Step 130c (switch profile_menu): one "Profile sections" menu at the left, the open part at the right; marks for what needs attention
    ".pf-mgrid{display:grid;grid-template-columns:264px minmax(0,1fr);gap:16px;align-items:start;margin:0 0 16px}.pf-mgrid>.card,.dela.nl .pf-mgrid>.card{margin:0}.pf-mmain{min-width:0}.pf-mmain>.pf-panel>.card:first-child,.dela.nl .pf-mmain>.pf-panel>.card:first-child{margin-top:0}"+
    "@media (max-width:800px){.pf-mgrid{grid-template-columns:minmax(0,1fr)}}.pf-menu-g{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:700;margin:14px 12px 4px}.pf-menu .pf-nav-h+.pf-menu-g{margin-top:6px}"+
    ".dela .pf-menu button .grow{flex:1 1 auto;min-width:0}.pf-mk{flex:none;display:inline-flex;align-items:center;margin-left:auto}.pf-mk svg.ic,.pf-nav button .pf-mk svg.ic{width:18px;height:18px}.pf-dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:#c2410c}"+
    ".pf-mk-need,.pf-nav button[aria-current=true] .pf-mk-need svg.ic{color:#b45309}.pf-mk-done,.pf-nav button .pf-mk-done svg.ic,.pf-nav button[aria-current=true] .pf-mk-done svg.ic{color:#21613d}.pf-mk-wait,.pf-nav button .pf-mk-wait svg.ic{color:var(--muted)}.pf-nav button .pf-mk-need svg.ic{color:#b45309}"+
    ".pf-2col{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 14px}@media (max-width:600px){.pf-2col{grid-template-columns:minmax(0,1fr)}}.pf-who-t{display:flex;flex-direction:column;justify-content:center;min-width:0}.pf-who-t b{font-size:18px}.pf-who-t span{color:var(--muted)}"+
    ".pf-fill-note{color:var(--muted);font-size:14px;margin:-2px 0 10px}.dela .pf-menu button:focus-visible{outline:2px solid var(--pink-ink);outline-offset:-2px}"+
    // The menu's title reads like the card title of the mock-up; its icons are outlines, with or without the new layout
    ".pf-menu .pf-nav-h,.dela.nl .pf-menu .pf-nav-h{font-size:17px;letter-spacing:0;text-transform:none;color:var(--ink);font-weight:700;margin:0 0 4px 4px}.dela .pf-menu button{font-size:15px;line-height:1.3}"+
    ".pf-menu svg.ic,.dela.nl .pf-menu svg.ic{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.dela .pf-menu .pf-mk svg.ic{width:18px;height:18px;stroke-width:2.2}"+
    ".dela .pfb button.linkish.pfb-toggle,.dela .pfb button.linkish.pfb-act{text-decoration:none}.dela .pfb button.linkish.pfb-toggle:hover,.dela .pfb button.linkish.pfb-act:hover{text-decoration:underline}"+
    ".pfb button:focus-visible,.pfb summary:focus-visible,.pfb-head a:focus-visible,.pfb-head button:focus-visible{outline:2px solid var(--ink);outline-offset:2px}@media (max-width:700px){.pfb-ic{display:none}.dela .pfb-go{width:100%}}" +
    // Step 130e (Stacey's mock-up of 2026-12-20): a larger title; done marks as a green circled tick; "How matching works" as a full row that folds
    ".pfb-top h1,.dela.nl .pfb-top h1{font-size:40px;line-height:1.15}@media (max-width:700px){.pfb-top h1,.dela.nl .pfb-top h1{font-size:30px}}.pfb-top{align-items:center}"+
    ".pfb-ms.pfb-done>.pfb-ms-row .pfb-mark,.pfb-items .pfb-row.pfb-done .pfb-mark{width:24px;height:24px;border:2px solid #21613d;border-radius:50%;justify-content:center;align-items:center}.pfb-ms.pfb-done>.pfb-ms-row .pfb-mark svg.ic,.dela.nl .pfb-ms.pfb-done>.pfb-ms-row .pfb-mark svg.ic,.pfb-items .pfb-row.pfb-done .pfb-mark svg.ic,.dela.nl .pfb-items .pfb-row.pfb-done .pfb-mark svg.ic{width:14px;height:14px;stroke-width:3}"+
    ".pfb-ms-row .pfb-mark{width:24px;justify-content:center}.pfb-ms:last-child{border-bottom:0}.pfb-how{padding:0;border-top:1px solid var(--line)}.pfb-how summary{list-style:none;padding:8px 12px;min-height:48px}.pfb-how summary::-webkit-details-marker{display:none}.pfb-how .pfb-how-chev{font-size:20px;line-height:1;color:var(--pink-ink)}.pfb-how[open] .pfb-how-chev{transform:rotate(180deg)}.pfb-how>p{margin:0;padding:0 12px 4px 42px}.pfb-how .pfb-allrow{padding:2px 12px 6px 42px}"+
    // Step 130e: the flat menu (a rule above "More"), a solid dot and a solid green tick as marks
    ".pf-menu .pf-menu-g{border-top:1px solid var(--line);margin:10px 4px 4px;padding:12px 8px 0}.pf-menu .pf-dot{width:12px;height:12px;background:#c2700c}.pf-menu .pf-mk-done{width:22px;height:22px;border-radius:50%;background:#2f8f5b;justify-content:center}.dela .pf-menu .pf-mk-done svg.ic,.dela .pf-nav button .pf-mk-done svg.ic,.dela .pf-nav button[aria-current=true] .pf-mk-done svg.ic{color:#fff;width:13px;height:13px;stroke-width:3.2}.dela .pf-menu button{font-size:16px;padding:12px 12px}"+
    // Step 130e: Basics as in the mock-up: the name beside a larger picture, "Change photo" at the right, "Edit name" under the name, "Write with Dela AI" at the right of a label, "Save changes" at the right, folded boxes for what moved in
    ".pf-who-wrap{position:relative;margin:4px 0 6px;padding:8px 0 10px;border-bottom:1px solid var(--line)}.pf-who-wrap .pf-who>img.face,.pf-who-wrap .pf-who>.chip{width:96px !important;height:96px !important}.pf-who-wrap .pf-who-t b{font-size:28px;font-weight:800;line-height:1.2}.pf-who-wrap .pf-who-t span{font-size:17px}"+
    ".pf-photo-box>summary{position:absolute;top:36px;right:0;list-style:none;cursor:pointer;color:var(--pink-ink);font-weight:600;font-size:17px;padding:6px 4px;border-radius:6px}.pf-photo-box>summary::-webkit-details-marker{display:none}.pf-photo-box>summary:hover{text-decoration:underline}.pf-photo-in{margin:12px 0 0;padding:12px;border:1px solid var(--line);border-radius:10px}@media (max-width:600px){.pf-photo-box>summary{position:static;display:inline-block;margin-top:6px}}"+
    ".pf-names{margin:0 0 4px}.pf-names>summary{list-style:none;cursor:pointer;display:inline-block;color:var(--pink-ink);font-weight:600;font-size:14px;padding:4px 2px;border-radius:6px}.pf-names>summary::-webkit-details-marker{display:none}.pf-names>summary:hover{text-decoration:underline}.pf-who-wrap .pf-who-t{flex:1 1 auto;padding-right:150px}.pf-names[open]{margin-top:6px}@media (max-width:600px){.pf-who-wrap .pf-who-t{padding-right:0}}"+
    ".pf-photo-box>summary:focus-visible,.pf-names>summary:focus-visible,.pf-sub>summary:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}.dela button.linkish.pf-ai-link{color:var(--pink-ink);font-weight:600;text-decoration:none;min-height:32px;padding:2px 2px;background:transparent;border:0}.dela button.linkish.pf-ai-link:hover{text-decoration:underline}"+
    ".pf-form-m label{font-size:17px;font-weight:700}.pf-pub-line{margin:-2px 0 8px}.dela .pf-fill-m{display:inline-flex;gap:8px;align-items:center;font-size:16px;font-weight:700;min-height:44px;padding:8px 16px;border:1.5px solid var(--pink-ink);color:var(--ink);background:var(--card);border-radius:10px}.pf-fill-m svg.ic,.dela.nl .pf-fill-m svg.ic{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}"+
    ".pf-form-m .pf-sec-h{border-bottom:1px solid var(--line);padding-bottom:12px;margin-bottom:12px}.dela .pf-save-m{min-height:48px;padding:10px 26px;font-size:17px;font-weight:700;border-radius:10px}"+
    ".pf-sub{border:1px solid var(--line);border-radius:10px;margin:12px 0 0;padding:0 14px}.pf-sub>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;font-weight:700;font-size:16px;min-height:48px}.pf-sub>summary::-webkit-details-marker{display:none}.pf-sub .pf-sub-chev{font-size:20px;line-height:1;color:var(--pink-ink)}.pf-sub[open] .pf-sub-chev{transform:rotate(180deg)}.pf-sub[open]{padding-bottom:12px}"+
    ".tp-panel:focus-visible{outline:2px solid var(--pink-ink);outline-offset:4px}.tp-panel .card{margin:10px 0}.tp-item{padding:12px 0;border-top:1px solid var(--line)}.tp-item:first-of-type{border-top:0}" +
    ".tp-facts{margin:0}.tp-facts div{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--line)}.tp-facts div:first-child{border-top:0}.tp-facts dt{color:var(--muted)}.tp-facts dd{margin:0;font-weight:700;text-align:right}" +
    // Ready-made profile pictures: a compact grid, one choice, a clear ring on the chosen and the focused one
    ".av-box{margin:6px 0 10px}.av-grid{display:grid;grid-template-columns:repeat(auto-fill,52px);gap:6px;max-height:190px;overflow:auto;padding:4px}.dela .av-opt{width:52px;height:52px;min-height:0;padding:2px;border-radius:50%;border:2px solid transparent;background:transparent;line-height:0}" +
    ".av-opt img{width:44px;height:44px;border-radius:50%}.dela .av-opt[aria-checked=true]{border-color:var(--pink-ink);box-shadow:0 0 0 2px var(--pink)}.dela .av-opt:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}" +
    ".talent-bm{display:inline-flex;align-items:center;gap:6px;margin:4px 0 8px;cursor:pointer}.talent-marked{font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}.dela .bm-btn[aria-pressed=true]{border-color:var(--pink-ink);background:var(--pink)}" +
    // Step 75a: the Ask DELA workspace as the workflow mockups draw it: one skeleton for every page
    ".dw-head{margin:18px 0 12px}.dw-head-row{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap}.dw-head h1{font-size:28px;line-height:1.2}.dw-sub{margin:6px 0 0;max-width:820px}.dela .dw-back{display:none;margin-bottom:8px}@media (max-width:900px){.dela .dw-back{display:inline-flex}}" +
    ".dw-wrap{container-type:inline-size}.dw-cols,.dw-3{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}.dw-main,.dw-side{display:flex;flex-direction:column;gap:16px;min-width:0}.dw-main>.card,.dw-side>.card,.dw-3>.card,.dw-main>div>.card{margin:0}.dw-main>div:not(.row){display:flex;flex-direction:column;gap:16px}" +
    "@container (min-width:760px){.dw-cols{grid-template-columns:minmax(0,2.4fr) minmax(270px,1fr)}.dw-3{grid-template-columns:minmax(0,2fr) minmax(260px,1fr)}.dw-3>.dw-nav{grid-column:1 / -1}}@container (min-width:900px){.dw-3{grid-template-columns:208px minmax(0,1.9fr) minmax(236px,1fr)}.dw-3>.dw-nav{grid-column:auto}}@container (min-width:1120px){.dw-3{grid-template-columns:224px minmax(0,2.2fr) minmax(260px,1fr)}}" +
    ".dw-cap{font-size:12px;letter-spacing:.06em;text-transform:uppercase;font-weight:800;margin:0 0 8px}.dw-cap2{margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}.dw-chats{list-style:none;margin:0;padding:0}.dw-kept{margin:12px 0 0}" +
    ".dela .dw-item,.dela .dw-chat{display:block;width:100%;text-align:left;background:transparent;border:0;border-radius:10px;padding:9px 12px;min-height:40px;color:var(--ink);font-weight:600;font-size:14px}.dela .dw-item[aria-current=page]{background:var(--pink);color:var(--pink-ink)}.dela .dw-chat{font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dela .dw-chat[aria-current=true]{background:var(--sel);font-weight:700}" +
    ".dw-build-t{margin:0 0 2px}.dw-build-l{list-style:none;margin:8px 0 12px;padding:0;display:flex;flex-direction:column;gap:6px}.dw-build-l li{display:flex;gap:8px;align-items:baseline;font-size:14px}.dw-build-l li.todo,.dw-build-l li.na{color:var(--muted)}.dw-build-m{width:16px;flex:0 0 16px;text-align:center;font-weight:700}.dw-build-l li.ok .dw-build-m{color:var(--ok,#1a7f4b)}.dw-build-s{margin-left:auto;font-size:12px;white-space:nowrap}.dw-build button.blue{display:inline-flex;gap:8px;align-items:center;justify-content:center;width:100%;min-height:44px}.dw-linkform{display:flex;flex-direction:column;gap:6px;width:100%}" +
    ".dw-ask{border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;align-items:flex-start;margin:8px 0}.dw-ask-h{color:var(--pink-ink);font-size:13px}.dw-ask-q{margin:0;font-weight:600;color:var(--ink)}.dw-ask-any{opacity:.9}.dw-build-open{border-top:1px solid var(--line);margin:10px 0;padding-top:10px}.dw-build-open ul{margin:6px 0 0;padding-left:18px}.dw-build-open li{font-size:13px;margin:2px 0}.dw-build-rl{list-style:none;padding-left:0!important}.dw-build-rl li{display:flex;gap:8px;justify-content:space-between;align-items:flex-start}.dw-build-rl .badge{flex:0 0 auto}.dw-tools{align-items:stretch}.dw-tools-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.dw-tools-body{display:flex;flex-direction:column;gap:10px}.dw-tool-pick{display:flex;flex-direction:column;gap:8px}.dw-tool-pick select{max-width:100%}.dw-tool{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:10px;overflow:hidden}.dw-tool-h{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;background:var(--pink);color:var(--pink-ink);padding:8px 12px}.dw-tool-in{display:flex;flex-direction:column;gap:8px;padding:10px 12px}.dw-tool-msg{font-size:13px;font-weight:600;background:var(--pink);color:var(--pink-ink);border-radius:8px;padding:6px 10px}.dw-pills{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.dw-pill{display:inline-flex;align-items:stretch;border:1px solid var(--line);border-radius:999px;overflow:hidden;font-size:13px;max-width:100%}.dw-pill-b{display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;padding:4px 4px 4px 12px;background:none;border:0;color:inherit;font:inherit;text-align:left}button.dw-pill-b{cursor:pointer;text-decoration:underline}.dw-pill-x{display:inline-flex;align-items:center;padding:4px 10px 4px 6px;background:none;border:0;color:inherit;cursor:pointer}.dw-pill-x:hover,.dw-pill-x:focus-visible,button.dw-pill-b:focus-visible{outline:2px solid var(--pink-ink);outline-offset:-2px}.dw-pill-x{font-size:16px;line-height:1;font-weight:700}.dw-pill-done{background:var(--okbg);border-color:var(--ok)}.dw-pill-blocked{background:transparent;color:var(--muted);border-style:dashed}.dw-sec-off{color:var(--muted)}.dw-pill-need{background:var(--pink);border-color:var(--pink-ink);color:var(--pink-ink)}.dw-tools-sec{display:flex;flex-direction:column;gap:8px;border-left:4px solid var(--line);padding:2px 0 2px 12px}.dw-tools-sec-h{font-size:13px}.dw-sec-need{border-left-color:var(--pink-ink)}.dw-sec-done{border-left-color:var(--ok)}.dw-tools-list{margin:0;padding-left:18px;font-size:13px;display:flex;flex-direction:column;gap:4px}.dw-tool-done{margin:0;font-size:13px}.dw-chat-top{margin-bottom:8px}.dw-tablehead{margin-bottom:8px}.dw-tablehead input{flex:0 1 280px}" +
    ".qa-card{align-items:stretch;gap:10px;border-color:var(--pink)}.dela .qa-h{margin:0;font-size:18px;font-weight:700;line-height:1.3;color:var(--pink-ink)}.qa-h:focus{outline:2px solid var(--pink);outline-offset:3px;border-radius:4px}.qa-sub{margin:0;color:var(--muted);font-size:14px}.qa-card .ew-note{margin:0}.qa-points{display:flex;flex-direction:column;gap:10px}.qa-point{border-top:1px solid var(--line);padding-top:10px;display:flex;flex-direction:column;gap:8px}.qa-q{margin:0;font-weight:600;color:var(--ink)}.qa-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.dela .qa-in{flex:1 1 220px;min-width:0;min-height:40px}.qa-sug,.qa-a{margin:0;font-size:14px;color:var(--ink)}.qa-point.done .qa-q{font-weight:500;color:var(--muted)}.qa-acts{display:flex;gap:10px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:12px}.qa-acts button{min-height:44px}" +
    ".dw-ctx{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 10px;display:flex;flex-direction:column;gap:4px;align-items:stretch}.dw-ctx .linkish{align-self:flex-start}.dela .dw-wide{width:100%;justify-content:center}.dw-tag{white-space:normal;max-width:100%;text-align:left}.dw-line>.dw-tag{flex:0 1 auto;max-width:55%}.badge.dw-blue{background:var(--bluebg);color:#0b5c9e;border-color:#b9d9f4}" +
    ".dela .dw-act{display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:transparent;border:0;border-top:1px solid var(--line);border-radius:0;padding:12px 4px;color:var(--ink);font-weight:400}.dela .dw-act:first-of-type{border-top:0}.dw-act .hsub{display:block}.dw-chev{font-size:20px;color:var(--muted)}" +
    ".dw-note{display:flex;gap:10px;align-items:flex-start;background:var(--bluebg);border:1px solid #b9d9f4;border-radius:12px;padding:12px 14px;margin:0;font-size:14px;line-height:1.5}.dw-i{flex:none;width:18px;height:18px;border-radius:50%;background:#0d83dd;color:#fff;font-size:12px;font-weight:800;display:inline-flex;align-items:center;justify-content:center}" +
    ".dw-table th[scope=row] b{display:block}.dw-rowacts{display:flex;flex-direction:column;gap:4px;align-items:flex-end}.dela .dw-crumb{background:transparent;border:0;padding:0;min-height:0;font:inherit;color:var(--ink);font-weight:700;cursor:pointer;text-decoration:underline}.dw-crumb-sep{color:var(--muted);font-weight:400;margin:0 6px}" +
    // Step 75b: task cards to tick, lines with a state tag at the right, the yellow "needs a decision" note
    ".dw-task.on{border-color:var(--pink-ink);background:var(--pink)}.dw-task-l{display:flex;gap:10px;align-items:flex-start;font-size:17px;cursor:pointer}.dw-task-l input{margin-top:4px;flex:none}.dw-task-step{margin:4px 0 0 28px}.dw-task>.row:last-of-type{margin-left:28px}.dw-why{margin:8px 0 0 28px}" +
    ".dw-line{display:flex;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}.dw-line:first-of-type{border-top:0}h2+.dw-line,.row+.dw-line{border-top:0}.dw-count{border-top:1px solid var(--line);padding:12px 0 10px;margin-top:4px}.dw-list{margin:0 0 8px;padding-left:20px}" +
    ".dw-warn{border:1px solid #e8c97a;background:#fff3d6;color:#4a3200;border-radius:12px;padding:10px 14px;margin:10px 0;font-size:14px;line-height:1.5}" +
    // Step 75c: two fields side by side, small headings inside a card, the boxed sentence, the recipient's switched-off buttons
    ".dw-two{display:grid;grid-template-columns:minmax(0,1fr);gap:0 14px}@container (min-width:620px){.dw-two{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}.dw-h3{font-size:17px;margin:16px 0 6px}.dw-box{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:0 0 10px}.dw-acts{margin-top:4px}" +
    ".dela .dw-off[disabled]{background:var(--soft);color:#3f4a5a;border-color:var(--line);opacity:1}.dw-main .gs-field{margin:10px 0}.dw-main .gs-field input,.dw-main .gs-field select{width:100%}.dw-main .gs-field .row input{width:auto;flex:1 1 90px;min-width:0}" +
    // Step 75d: one proposed change inside the revision card, the rows of the decision queue
    ".dw-sg{border-top:1px solid var(--line);margin-top:14px;padding-top:14px}.dw-sg .sg-col:last-child{background:var(--pink);border-radius:10px;padding:8px 10px}.dw-sg .sg-col-h{text-transform:uppercase;letter-spacing:.06em;font-size:12px;color:var(--pink-ink)}.dw-cap3{font-size:14px}" +
    ".dela .dw-qrow{display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:transparent;border:0;border-top:1px solid var(--line);border-radius:0;padding:12px 8px;color:var(--ink);font-weight:400}.dela .dw-qrow:first-of-type{border-top:0}.dela .dw-qrow[aria-pressed=true]{background:var(--sel);border-radius:10px}" +
    // Review of 2026-11-23. C5: boxes on the new forms have an outline that can be seen (3 to 1). C6: the chosen line
    // of the decision queue has a dark red bar. C8: small links are easier to hit. The confirm question. D1: on a narrow
    // page the second menu is one row of buttons above the chat, and the earlier chats are a list in the chat card.
    ".dela .dw-wrap input,.dela .dw-wrap select,.dela .dw-wrap textarea,.dela .bm-edit input,.dela .bm-edit textarea,.dela .bm-f select{border-color:#7b8698}.dela .dw-qrow[aria-pressed=true]{box-shadow:inset 4px 0 0 var(--pink-ink)}" +
    ".dela .dw-wrap .linkish,.dela .dw-side>.linkish{min-height:32px;padding:6px 0;display:inline-flex;align-items:center}.dela .bm-tag{min-height:28px}.dw-confirm{margin-top:8px}.dw-confirm .dw-wide{margin-top:0}.dw-chatsel{display:none;margin:0 0 10px}.dw-chatsel select{width:100%}" +
    "@container (max-width:759px){.dw-3>.dw-nav{display:flex;flex-wrap:nowrap;gap:6px;overflow-x:auto;padding:8px;-webkit-overflow-scrolling:touch}.dw-nav .dw-cap,.dw-nav .dw-chats,.dw-nav .dw-kept,.dw-nav #dw-chats-all,.dw-nav>.hsub{display:none}.dela .dw-nav .dw-item{flex:0 0 auto;width:auto;border:1px solid var(--line);border-radius:999px;padding:8px 14px;white-space:nowrap}.dw-chatsel{display:block}}" +
    // Fix (Stacey 2026-11-23: "recent conversations isn't formatted well and is cut off"): the menu card's two small
    // headings stay small and inside the card, and a chat's title may run over two lines before it is cut
    ".dela .dw-3>.dw-nav{padding:14px 12px}.dela .dw-nav .dw-cap{font-size:12px;line-height:1.35;letter-spacing:.05em;margin:0 0 8px;padding:0 6px;overflow-wrap:anywhere}.dela .dw-nav .dw-cap2{margin-top:14px;padding-top:14px}.dela .dw-nav .dw-item{padding:9px 10px}" +
    ".dela .dw-nav .dw-chat{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;padding:7px 10px;min-height:0;line-height:1.35;font-size:13.5px;overflow-wrap:anywhere}.dw-chats li{margin:2px 0}.dela .dw-nav .linkish,.dw-nav .dw-kept,.dw-nav>.hsub{margin-left:6px;margin-right:6px}.dw-nav .dw-kept{font-size:12.5px}" +
    // Stacey 2026-11-23 ("UI of this page doesn't look good"): the workspace pages follow the mockups' plain white
    // cards. No grey band behind a card's heading, even gaps between cards, and in "Working context" each playbook's
    // name on its own line with its tag and its action under it.
    ".dela.nl .dw-wrap .card{margin:0}.dela.nl .dw-wrap .card>h2:first-child,.dela.nl .dw-wrap .card>.row:first-child:has(>h2),.dela.nl .dw-wrap .card>.row:first-child:has(>h3){margin:0 0 10px;padding:0;background:transparent;border-bottom:0;border-radius:0}.dela.nl .dw-wrap .card>h2{font-size:19px}.dela.nl .dw-wrap .card>h2.dw-cap{font-size:12px;margin:0 0 8px;padding:0 6px}.dela.nl .dw-wrap .card>h2.dw-cap2{margin-top:14px;padding-top:14px}" +
    ".dela.nl .dw-wrap .card .card.soft{margin:0 0 10px}.dw-ctx>b{overflow-wrap:anywhere;line-height:1.3}.dw-ctx-foot{gap:8px;margin-top:4px;align-items:center}.dw-ctx.on{border-color:#b6dcc5;background:var(--okbg)}.dw-msgs{margin:0 0 12px}.dw-fresh .dw-msgs{margin:0}" +
    // Step 77: the Ask DELA first screen as Stacey's mockup of 2026-11-23 draws it. The colors are sampled from the mockup.
    ".dela{--dw-hero:linear-gradient(180deg,#dcedfe 0%,#e2f0fe 100%);--dw-hill:#cae8f5;--dw-teal:#12a596;--dw-paper:#fff;--dw-artline:#c9d3e0;--dw-ico-bg:#f5ebf1;--dw-ico:#9f254c;--dw-brand:#922346;--dw-brand-d:#7b1c3a;" +
    "--dw-b:#e8f1fe;--dw-b-line:#d5e5fb;--dw-b-ic:#1869c2;--dw-t:#e4f7f3;--dw-t-line:#cfeee7;--dw-t-ic:#078a80;--dw-p:#fff2e6;--dw-p-line:#fbe3cb;--dw-p-ic:#c2681c;--dw-ctx-ic:#0962b3;--dw-lock:#f6f8fa;--dw-lock-ic:#124f95;--dw-sub:#3d4654}" +
    ".dw-head-ask{margin:22px 0 18px}.dw-head-ask .dw-head-row{align-items:center;gap:16px}.dw-ico{width:64px;height:64px;border-radius:16px;background:var(--dw-ico-bg);display:flex;align-items:center;justify-content:center;flex:none}.dela.nl .dw-ico svg.ic{width:38px;height:38px;color:var(--dw-ico);stroke-width:1.6}" +
    ".dela.nl .dw-head-ask h1{font-size:38px;line-height:1.1;font-weight:800;letter-spacing:-.01em}.dela.nl .dw-head-ask .dw-sub{margin:4px 0 0;color:var(--dw-sub);font-size:16px}.dw-head-ask .dw-head-acts{align-items:center}" +
    ".dela .dw-newchat,.dela .dw-menu-wrap>button{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:8px 16px;border-radius:10px;background:var(--card);border:1px solid var(--line);font-weight:700}.dela .dw-newchat{color:var(--dw-brand)}.dela .dw-newchat .ic,.dela .dw-menu-wrap>button .ic{width:16px;height:16px;color:currentColor}" +
    ".dw-menu-wrap{position:relative;display:inline-block}.dw-menu{position:absolute;z-index:30;top:calc(100% + 6px);left:0;min-width:270px;max-width:min(340px,86vw);max-height:min(70vh,520px);overflow:auto;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:0 12px 32px rgba(11,18,32,.16);padding:10px 8px}.dw-menu.right{left:auto;right:0}" +
    ".dela.nl .dw-menu h2.dw-cap{font-size:12px;margin:0 0 6px;padding:4px 12px;color:var(--muted)}.dela.nl .dw-menu h2.dw-cap2{margin-top:10px;padding-top:14px;border-top:1px solid var(--line)}.dw-menu .dw-kept{padding:0 12px;margin:6px 0 0}.dela .dw-menu .dw-chat{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}" +
    ".dela .dw-add-item{display:flex;gap:12px;align-items:flex-start;text-align:left}.dela .dw-add-item .ic{width:20px;height:20px;margin-top:2px;flex:none;color:var(--dw-ctx-ic)}.dw-add-item .dw-start-t b{font-size:15px}" +
    "@media (max-width:640px){.dela.nl .dw-head-ask h1{font-size:30px}.dw-ico{width:52px;height:52px}}.dw-first{display:flex;flex-direction:column;gap:20px}.dw-first-top{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;align-items:start}@container (min-width:820px){.dw-first-top{grid-template-columns:minmax(0,2.67fr) minmax(240px,1fr)}}" +
    ".dw-hero{position:relative;overflow:hidden;background:var(--dw-hero);border-radius:16px;min-height:170px;padding:28px 28px;display:flex;align-items:center}.dw-hero-t{position:relative;z-index:1;max-width:80%}.dela.nl .dw-wrap .dw-hero h2{margin:0 0 10px;font-size:27px;line-height:1.2;font-weight:800;color:var(--ink)}.dw-hero p{margin:0;font-size:16px;color:var(--ink)}" +
    ".dw-art{position:absolute;right:0;bottom:0;height:100%;max-width:30%}.dw-art-hill{fill:var(--dw-hill)}.dw-art-paper{fill:var(--dw-paper);filter:drop-shadow(0 6px 10px rgba(20,60,90,.12))}.dw-art-tick{fill:none;stroke:var(--dw-teal);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}.dw-art-line{fill:none;stroke:var(--dw-artline);stroke-width:4;stroke-linecap:round}.dw-art-spark{fill:none;stroke:var(--dw-teal);stroke-width:3;stroke-linecap:round}" +
    "@container (max-width:560px){.dw-art{display:none}.dw-hero-t{max-width:none}.dela.nl .dw-wrap .dw-hero h2{font-size:22px}.dw-ico{width:52px;height:52px}}" +
    ".dela.nl .dw-wrap .dw-ctxcard{padding:18px 20px;border-radius:16px;box-shadow:0 6px 20px rgba(11,18,32,.07);border-color:transparent}.dw-ctx-top{display:flex;gap:12px;align-items:center;margin:0 0 10px}.dela.nl .dw-ctx-top svg.ic{width:28px;height:28px;color:var(--dw-ctx-ic);flex:none}.dela.nl .dw-wrap .dw-ctx-top h2{margin:0;font-size:18px;font-weight:800}" +
    ".dw-ctx-line{margin:0 0 12px;color:var(--dw-sub);font-size:15px;line-height:1.5}.dw-ctx-more{border-top:1px solid var(--line);padding-top:12px;margin:0 0 4px}.dela.nl .dw-wrap .dw-manage{text-decoration:none;display:flex;width:100%;gap:6px;align-items:center;border-top:1px solid var(--line);padding:12px 0 0;min-height:36px;color:var(--dw-brand);font-weight:700;background:transparent;border-left:0;border-right:0;border-bottom:0;border-radius:0}.dela .dw-manage .ic{width:16px;height:16px;color:currentColor}" +
    ".dela.nl .dw-wrap .dw-chat-card.dw-fresh{padding:20px;border-radius:16px;box-shadow:0 6px 20px rgba(11,18,32,.06);border-color:transparent}@container (min-width:820px){.dw-first>.dw-fresh{max-width:88%}}" +
    ".dela .dw-composer{padding:0;border:0;box-shadow:none;background:transparent}.dela .dw-composer textarea{min-height:118px;border-radius:12px;padding:14px 18px;font-size:16px;width:100%}.dw-composer-row{gap:12px;flex-wrap:wrap;margin-top:14px;align-items:center}.dw-composer-row>div{margin:0}" +
    ".dela .dw-addb,.dela .dw-talk{display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:10px 20px;border-radius:10px;background:var(--card);border:1px solid var(--line);color:var(--ink);font-weight:600;font-size:16px}.dela .dw-addb .ic,.dela .dw-talk .ic{width:18px;height:18px;color:currentColor}.dela .dw-talk.on{border-color:var(--dw-brand);color:var(--dw-brand)}" +
    ".dela.nl .dw-wrap button.dw-send{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-width:130px;min-height:48px;font-size:16px;font-weight:700;border-radius:10px;background:var(--dw-brand);border-color:var(--dw-brand);color:#fff}.dela.nl .dw-wrap button.dw-send:hover:not([disabled]){background:var(--dw-brand-d)}.dela .dw-send .ic{width:20px;height:20px;color:#fff}" +
    ".dw-auto{margin:0;font-weight:600;display:flex;gap:6px;align-items:center}.dela.nl .dw-wrap .dw-composer .chips{margin:0 0 10px}.dela .dw-composer-row .dw-send{margin-left:auto}.dela .dw-composer-row .dw-addb,.dela .dw-composer-row .dw-talk{padding:10px 14px;white-space:nowrap}.dw-composer-row{gap:10px}@container (max-width:700px){.dela .dw-addb,.dela .dw-talk{padding:10px 14px;font-size:15px}.dw-composer-row{gap:8px}}.dw-improve{margin:12px 0 0}.dw-lock{display:flex;gap:10px;align-items:center;background:var(--dw-lock);border-radius:8px;padding:8px 14px;margin:14px 0 0;font-size:14px;color:var(--ink)}.dela .dw-lock .ic{width:18px;height:18px;color:var(--dw-lock-ic);flex:none}.dw-credits{margin:-10px 0 0}.dw-2 .dw-credits{margin:8px 0 0}" +
    ".dela.nl .dw-wrap .dw-start-h{margin:8px 0 0;font-size:24px;font-weight:800}.dw-starts{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}@container (min-width:820px){.dw-starts-3{grid-template-columns:repeat(3,minmax(0,1fr))}.dw-starts-2{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
    ".dela .dw-start{display:flex;gap:16px;align-items:center;text-align:left;width:100%;min-height:132px;padding:22px 20px;border-radius:16px;border:1px solid;font-weight:400;color:var(--ink)}.dela .dw-start.c-blue{background:var(--dw-b);border-color:var(--dw-b-line)}.dela .dw-start.c-teal{background:var(--dw-t);border-color:var(--dw-t-line)}.dela .dw-start.c-peach{background:var(--dw-p);border-color:var(--dw-p-line)}" +
    ".dela.nl .dw-start>svg.ic:first-child{width:46px;height:46px;flex:none;align-self:flex-start;stroke-width:1.7}.dela .dw-start.c-blue>.ic:first-child{color:var(--dw-b-ic)}.dela .dw-start.c-teal>.ic:first-child{color:var(--dw-t-ic)}.dela .dw-start.c-peach>.ic:first-child{color:var(--dw-p-ic)}.dela .dw-start>.ic:last-child{width:20px;height:20px;flex:none;color:var(--ink)}" +
    ".dw-start-t{display:flex;flex-direction:column;gap:6px;flex:1;min-width:0}.dw-start-t b{font-size:19px;font-weight:800;line-height:1.25}.dw-start-t span{font-size:15px;line-height:1.5}.dela .dw-start:hover{filter:brightness(.98)}.dela .dw-start:focus-visible,.dela .dw-manage:focus-visible,.dela .dw-menu-wrap>button:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}" +
    // Step 78: a conversation in progress, as Stacey's second mockup of 2026-11-23 draws it. Colors sampled from it.
    ".dela{--dw-me:#dcebfb;--dw-ok:#e3f4ea;--dw-ok-line:#cfe9da;--dw-ok-ic:#12a05c;--dw-keep:#fdf0e3;--dw-keep-line:#f8e2cb;--dw-keep-ic:#b8651b;--dw-src:#e3effc;--dw-next:#fdf1e4;--dw-next-line:#fbe6d0;--dw-next-ic:#d98324;--dw-chip:#f1f4f8}" +
    ".dela.nl .dw-wrap .dw-conv{padding:22px 22px 18px;border-radius:16px;box-shadow:0 6px 20px rgba(11,18,32,.06);border-color:transparent}.dela .dw-conv .dw-msgs{display:flex;flex-direction:column;gap:18px;margin:0 0 18px}" +
    ".dw-turn{display:flex;gap:14px;align-items:flex-start}.dw-turn.me{justify-content:flex-end}.dela .dw-turn.me .msg.user{background:var(--dw-me);border:0;border-radius:14px;padding:12px 18px;margin:0;max-width:78%;font-size:16px;color:var(--ink)}" +
    ".dela.nl .dw-2 .dw-conv .composer{position:static;padding-top:0}.dela .dw-turn>.dw-av{align-self:flex-start;height:40px;max-height:40px;padding:0}.dw-av{width:40px;height:40px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px}.dw-av.me{background:var(--dw-brand);color:#fff}.dw-av.ai{border-radius:12px;background:var(--dw-ico-bg)}.dela.nl .dw-av.ai svg.ic{width:24px;height:24px;color:var(--dw-ico)}" +
    ".dw-ans{flex:1;min-width:0;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px;display:flex;flex-direction:column;gap:12px}.dw-ans-text{white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px;line-height:1.5}.dw-ans .src{display:block;font-size:12px;color:var(--muted)}.dw-ans.muted{color:var(--muted)}" +
    ".dw-srcbar{display:flex;gap:14px;align-items:center;background:var(--dw-src);border-radius:10px;padding:10px 14px}.dela.nl .dw-srcbar>svg.ic{width:28px;height:28px;color:var(--dw-ctx-ic);flex:none}.dw-srcbar .dw-start-t{gap:2px}.dw-srcbar .dw-start-t b{font-size:16px}.dw-srcbar .dw-start-t span{font-size:14px;color:var(--dw-sub)}" +
    ".dela.nl .dw-wrap .dw-view{display:inline-flex;gap:6px;align-items:center;white-space:nowrap;font-size:14px;font-weight:600;color:var(--dw-brand);min-height:32px;flex:none}.dela.nl .dw-view svg.ic{width:15px;height:15px;color:currentColor}" +
    ".dw-tasks{border:1px solid var(--line);border-radius:12px;overflow:hidden}.dela.nl .dw-wrap .dw-tasks h3{display:flex;gap:12px;align-items:center;margin:0;padding:10px 14px;font-size:17px;font-weight:800}.dw-tasks.ok{border-color:var(--dw-ok-line)}.dw-tasks.ok h3{background:var(--dw-ok)}.dw-tasks.keep{border-color:var(--dw-keep-line);background:var(--dw-keep)}.dw-tasks.keep h3{background:transparent}" +
    ".dela.nl .dw-tasks h3 svg.ic{width:24px;height:24px;flex:none}.dela.nl .dw-tasks.ok h3 svg.ic{color:#fff;background:var(--dw-ok-ic);border-radius:50%;padding:4px;stroke-width:3}.dela.nl .dw-tasks.keep h3 svg.ic{color:var(--dw-keep-ic)}" +
    ".dw-task-list{list-style:none;margin:0;padding:0 14px}.dw-task-list li{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line);flex-wrap:wrap}.dw-task-list li:first-child{border-top:0}.dw-tasks.keep .dw-task-list li{border-top-color:var(--dw-keep-line);padding-left:36px}" +
    ".dw-task-list .dw-start-t{flex:1 1 240px;gap:3px}.dw-task-list .dw-start-t b{font-size:15px}.dw-task-list .dw-start-t span{font-size:13px;color:var(--dw-sub)}.dw-num{width:26px;height:26px;border-radius:50%;background:var(--dw-ok);color:#0b6b3d;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;flex:none}" +
    ".dw-chip{font-size:12px;background:var(--dw-chip);border:1px solid var(--line);border-radius:999px;padding:2px 10px;white-space:nowrap;color:var(--ink)}.dw-ans-acts{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:4px}" +
    ".dela.nl .dw-wrap .dw-ans-acts>button.blue,.dela.nl .dw-wrap .dw-ans-acts>button.ghost{display:inline-flex;gap:8px;align-items:center;min-height:44px;padding:8px 16px;border-radius:10px;font-weight:700}.dela.nl .dw-wrap .dw-ans-acts>button.blue{background:var(--dw-brand);border-color:var(--dw-brand);color:#fff}.dela.nl .dw-wrap .dw-ans-acts>button.ghost{background:var(--card);border:1px solid var(--dw-brand);color:var(--ink)}" +
    ".dela.nl .dw-ans-acts svg.ic{width:18px;height:18px;color:currentColor}.dela.nl .dw-wrap .dw-correct{display:inline-flex;gap:6px;align-items:center;color:var(--dw-brand);font-weight:600;min-height:44px}" +
    ".dela.nl .dw-wrap .dw-conv .dw-composer textarea{min-height:66px}.dw-lock2{background:var(--dw-src);align-items:center}.dela.nl .dw-lock2 svg.ic{width:24px;height:24px;color:var(--dw-ctx-ic)}.dw-usage{white-space:nowrap;border-left:1px solid #b9c6d6;padding-left:16px;margin-left:6px;font-size:14px}.dela.nl .dw-wrap .dw-usage .linkish{color:var(--dw-brand);font-weight:700;min-height:0;padding:0}" +
    ".dela.nl .dw-head-acts button.dw-newchat.blue{background:var(--dw-brand);border-color:var(--dw-brand);color:#fff}.dela.nl .dw-head-acts .dw-menu-wrap>button{border-color:var(--dw-brand);color:var(--dw-brand)}" +
    ".dw-srcsel{flex-direction:row;align-items:center;gap:12px;border-color:var(--dw-ok-line);background:var(--dw-ok)}.dela.nl .dw-srcsel>svg.ic{width:28px;height:28px;color:var(--dw-t-ic);flex:none}.dw-srcsel .dw-start-t{gap:2px}.dw-srcsel .dw-start-t b{font-size:15px;overflow-wrap:anywhere}" +
    ".dw-tick{width:24px;height:24px;border-radius:50%;background:var(--dw-ok-ic);display:flex;align-items:center;justify-content:center;flex:none}.dela.nl .dw-tick svg.ic{width:14px;height:14px;color:#fff;stroke-width:3.5}.dela.nl .dw-wrap .dw-manage-b{border:1px solid var(--dw-brand);color:var(--dw-brand);background:var(--card);font-weight:700;min-height:42px;border-radius:10px}" +
    ".dela.nl .dw-wrap .dw-next{background:var(--dw-next);border-color:var(--dw-next-line);border-radius:16px;padding:18px 20px}.dela.nl .dw-next .dw-ctx-top svg.ic{color:var(--dw-next-ic);width:30px;height:30px}.dw-next p{margin:0;font-size:15px;line-height:1.5}" +
    ".dw-modal-back{position:fixed;inset:0;z-index:60;background:rgba(11,18,32,.45);display:flex;align-items:flex-start;justify-content:center;padding:6vh 16px 16px;overflow:auto}.dw-modal{background:var(--card);color:var(--ink);border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.3);width:min(620px,100%);padding:22px;max-height:86vh;display:flex;flex-direction:column}" +
    // Step 141: the "Import from LinkedIn" panel (three steps, then a review with one tick box per profile section)
    ".dela .imp-modal{width:min(780px,100%)}.imp-body{overflow:auto;min-height:0;padding:2px}.imp-steps{display:flex;gap:8px;flex-wrap:wrap;list-style:none;padding:0;margin:14px 0}.imp-steps li{border:1px solid var(--line);border-radius:999px;padding:5px 14px;font-size:14px;font-weight:700;color:var(--muted);margin:0}.imp-steps li.on{background:var(--bluebg);color:var(--ink);border-color:var(--blue)}.imp-steps li.done{color:var(--ok);border-color:var(--okline);background:var(--okbg)}" +
    ".imp-how{padding-left:24px;margin:10px 0;line-height:2.1}.dela .imp-open{display:inline-flex;gap:6px;align-items:center;border:1.5px solid var(--line);border-radius:999px;padding:4px 14px;font-weight:700;color:var(--ink);text-decoration:none;background:var(--card)}.dela .imp-open:hover{border-color:var(--blue)}.imp-li{border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:var(--soft);max-width:440px;margin:0 0 4px}.imp-li-bar{display:flex;gap:6px;flex-wrap:wrap}.imp-li-bar span{border:1px solid var(--line);border-radius:999px;padding:4px 12px;font-size:13px;font-weight:700;background:var(--card)}.imp-li-bar span.f{background:var(--blue);border-color:var(--blue);color:#fff}.imp-li-bar span.hit{outline:2px solid var(--blue);outline-offset:1px}.imp-li-menu{margin:8px 0 0 auto;width:230px;max-width:100%;border:1px solid var(--line);border-radius:10px;background:var(--card);font-size:14px;padding:4px 0}.imp-li-menu div{padding:6px 12px}.imp-li-menu div.hit{background:var(--bluebg);font-weight:700}" +
    ".imp-foot{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:14px}.imp-drop{border:2px dashed var(--line);border-radius:14px;padding:22px;text-align:center}.imp-drop.over{background:var(--bluebg);border-color:var(--blue)}.imp-file{display:flex;gap:12px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:10px 0;overflow-wrap:anywhere}.imp-pdf{flex:none;background:var(--pink);color:var(--pink-ink);font-weight:800;font-size:12px;border-radius:6px;padding:6px 8px}.dela .imp-note{margin:12px 0}.imp-msg{margin:12px 0}.dela .imp-lab,.dela .imp-tick,.dela .imp-sec-t{text-transform:none;letter-spacing:0;font-size:16px;color:var(--ink)}.dela .imp-lab{display:block;font-weight:700;margin:0 0 6px}.dela .imp-tick{display:flex;gap:10px;align-items:center;font-weight:700;margin:10px 0 0;cursor:pointer}.imp-prog{margin:8px 0 12px;padding-left:22px;line-height:1.9}" +
    ".imp-sec{border:1px solid var(--line);border-radius:12px;margin:10px 0}.dela .imp-sec-t{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 12px;margin:0;font-weight:700;cursor:pointer}.imp-sec-t input,.imp-tick input{width:20px;height:20px;flex:none;margin:0}.imp-sec-b{padding:0 12px 12px 42px;overflow-wrap:anywhere;line-height:1.55}.imp-text{white-space:pre-wrap}.imp-md{white-space:normal}.imp-md p{margin:0 0 6px}.imp-two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.imp-two>div>b{display:block;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-bottom:2px}.imp-now{color:var(--muted)}.imp-chip{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:3px 10px;margin:2px 6px 2px 0;font-size:14px;background:var(--soft)}.st-import{margin:0 0 12px}.dela .st-import-btn{display:inline-flex;gap:8px;align-items:center;white-space:nowrap}.dela .st-import-btn svg.ic{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.imp-more{display:flex;gap:18px;flex-wrap:wrap;margin:10px 0 0}.st-import .hsub{margin:12px 0 0}@media (max-width:640px){.imp-two{grid-template-columns:1fr}.imp-sec-b{padding-left:12px}}" +
    ".dw-src-list{overflow:auto;min-height:120px;flex:1}.dw-modal .dw-cap{margin:12px 0 6px;color:var(--muted)}.dw-src-row{display:flex;gap:12px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 8px}.dw-src-row.on{background:var(--dw-ok);border-color:var(--dw-ok-line)}.dela .dw-src-row>svg.ic{width:22px;height:22px;color:var(--dw-ctx-ic);flex:none}.dw-src-row .dw-start-t{gap:2px}.dw-src-row .dw-start-t b{font-size:15px;overflow-wrap:anywhere}.dela .dw-modal input[type=search]{margin:0 0 10px;border-color:#7b8698;min-height:44px;border-radius:10px;padding:8px 12px}" +
    // Step 96a: the guided path for a new freelancer. Built on the Ask DELA parts; these are only its own pieces.
    ".st-wrap{display:flex;flex-direction:column;gap:18px}.st-wrap .dw-first-top{align-items:stretch}.st-nav{display:flex;flex-direction:column;gap:8px}.st-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}.st-steps.st-6{grid-template-columns:repeat(6,minmax(0,1fr))}" +
    ".dela .st-steps button{width:100%;min-height:48px;display:flex;gap:8px;align-items:center;text-align:left;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 10px;color:var(--ink);font-weight:600;font-size:13px;line-height:1.25}" +
    ".dela .st-steps button[aria-current]{border-color:var(--dw-brand);box-shadow:inset 0 0 0 1px var(--dw-brand);opacity:1}.dela .st-steps button[disabled]:not([aria-current]){background:var(--soft);opacity:1}" +
    ".st-pick[aria-pressed=true]::before{content:\"\\2713\\00a0\"}.st-undo{margin:0;padding:10px 12px;border:1px dashed var(--line);border-radius:10px}.st-count-name{display:none}@container (max-width:759px){.st-count-name{display:inline;font-weight:600}}.dela .dela-skip{position:absolute;left:-9999px;top:0}.dela .dela-skip:focus{position:fixed;left:8px;top:8px;z-index:2147483600;background:var(--card);color:var(--ink);border:2px solid var(--ink);border-radius:8px;padding:10px 14px;font-weight:700}.st-n{flex:none;width:26px;height:26px;border-radius:50%;background:var(--dw-ico-bg);color:var(--dw-brand);display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:13px}.st-steps button[aria-current] .st-n{background:var(--dw-brand);color:var(--card)}" +
    "@container (max-width:759px){.st-name{display:none}.dela .st-steps button{justify-content:center}}.st-meta{display:flex;justify-content:space-between;gap:12px;font-weight:700;font-size:14px;align-items:center}.st-meta .hsub{margin:0;font-weight:500}" +
    ".dela.nl .dw-wrap .st-title h2{margin:0 0 4px;font-size:24px;font-weight:800}.st-title p{margin:0}.dela.nl .dw-wrap .st-card{padding:20px;border-radius:16px;display:flex;flex-direction:column;gap:18px;margin:0}.dela.nl .dw-wrap .st-card h2{margin:0;font-size:24px;font-weight:800}" +
    ".st-part{display:flex;flex-direction:column;gap:6px}.st-part-h{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.st-part-h label,.st-label{font-weight:700;font-size:15px}" +
    ".dela .st-area,.dela .st-in{width:100%;border:1px solid #8a94a6;background:var(--card);border-radius:10px;padding:10px 12px;font-size:16px;line-height:1.5;color:var(--ink)}.dela .st-area{resize:vertical;min-height:60px}.dela .st-head-in{font-size:19px;font-weight:700}.dela .st-num{max-width:140px}" +
    ".st-tags{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}.st-tags:empty{display:none}.st-tag{display:inline-flex;align-items:center;gap:2px;background:var(--tp-tag);color:var(--pink-ink);border-radius:999px;padding:2px 4px 2px 12px;font-weight:600;font-size:14px}" +
    ".dela .st-tag button{min-width:32px;min-height:32px;background:transparent;border:0;color:inherit;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:50%}.dela .st-tag svg.ic{width:14px;height:14px}.dela .st-part>select{max-width:340px;min-height:44px}" +
    ".st-empty{margin:0;color:var(--muted)}.st-hint{margin:0}.st-check{display:flex;gap:10px;align-items:flex-start;font-size:15px;line-height:1.5;min-height:44px}.dela .st-check input{width:20px;height:20px;margin-top:2px;flex:none}" +
    ".st-two{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}@container (min-width:640px){.st-two{grid-template-columns:1fr 1fr}}.st-two>div,.st-price>div{margin:0}.st-two input,.st-two select,.st-price input,.st-price select{width:100%;min-height:44px}.st-price{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;max-width:520px}" +
    ".st-svcs{display:flex;flex-direction:column;gap:14px}.st-svc{border:1px solid var(--line);border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}.st-svc-top{display:flex;justify-content:space-between;align-items:center}.st-svcs>button{align-self:flex-start}" +
    ".st-hours{display:flex;gap:10px;flex-wrap:wrap}.dela .st-pick{min-height:48px;padding:10px 18px;border:1px solid #8a94a6;background:var(--card);color:var(--ink);border-radius:12px;font-weight:700}.dela .st-pick[aria-pressed=true]{border-color:var(--dw-brand);background:var(--dw-ico-bg);color:var(--dw-brand);box-shadow:inset 0 0 0 1px var(--dw-brand)}" +
    ".st-foot{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.st-foot .grow{flex:1}.dela .st-go{min-height:48px;padding:12px 22px}.st-list{list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:8px}.st-list li{display:flex;gap:8px;align-items:flex-start}.dela.nl .st-list svg.ic{width:18px;height:18px;flex:none;margin-top:2px;color:var(--dw-ok-ic)}" +
    ".st-status{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}.st-status li{display:flex;gap:12px;align-items:center;padding:12px 0;border-top:1px solid var(--line)}.st-status .grow{display:flex;flex-direction:column;gap:2px;flex:1}.dela .st-note{margin:0}.dela .st-ai svg.ic{width:16px;height:16px}.st-qs .dw-note{margin:0}" +
    // Step 96b-2: the tools DELA read (the path and the Profile card), and a step's link to the help page it follows
    ".dela .tl-help{display:flex;gap:8px;align-items:center;flex-wrap:wrap;width:100%}.dela .tl-help .grow{flex:1;min-width:200px}.dela .tl-help .hsub{flex-basis:100%;margin:0}.dela .st-status li.tl-help-row{border-top:0;padding-top:0}" +
    ".dela .ft-tool{border-top:1px solid var(--line);padding:12px 0}.dela .ft-tool:first-child{border-top:0}.dela .ft-tool h3{margin:0;font-size:16px}.dela .ft-tool ul{margin:6px 0 6px 18px;padding:0}.dela a.dp-source{text-decoration:underline;color:var(--brand)}" +
    // Step 96b: the attorney's path (tool groups, the task cards that can be chosen, the first document)
    ".dela.nl .dw-wrap .st-tgroup{margin:6px 0 2px;font-size:15px;font-weight:700}.dela .dw-start[aria-pressed=true]{border-color:var(--dw-brand);box-shadow:inset 0 0 0 2px var(--dw-brand)}" +
    ".st-doc{display:flex;gap:14px;align-items:flex-start;border:1px solid var(--line);border-radius:14px;padding:14px 16px}.dela.nl .st-doc svg.ic{width:28px;height:28px;flex:none;color:var(--dw-ctx-ic)}.dela.nl .dw-wrap .st-doc h3{margin:0 0 4px;font-size:18px}.st-doc p{margin:0}" +
    // Step 80: the document edited in place. A page of text that is typed into where it stands.
    ".nl-sub{display:flex;gap:6px;flex-wrap:wrap;margin:14px 0 4px;border-bottom:1px solid var(--line)}.dela .nl-sub-b{background:transparent;border:0;border-bottom:3px solid transparent;border-radius:0;color:var(--muted);font-weight:700;padding:8px 14px;min-height:40px}.dela .nl-sub-b[aria-current=page]{color:var(--pink-ink);border-bottom-color:var(--pink-ink)}.dela .nl-sub-b:focus-visible{outline:2px solid var(--pink-ink);outline-offset:-2px}" +
    // Step 143: Settings, AI options (the status box, the two optional extras) and the Home card "Have an OpenAI or Claude API key?"
    ".dela .card.aio-good{background:var(--okbg);border-color:var(--okline)}.dela .card.aio-warn{background:#fdeceb;border-color:var(--bad)}.dela .hhead.aio-head{justify-content:space-between;flex-wrap:nowrap;align-items:flex-start}.aio-head .badge{flex:none}.dela.nl a#aio-fix-billing{background:var(--brand);border-color:var(--brand);color:var(--brand-ink)}.dela .badge.aio-on{background:var(--okbg);border-color:var(--okline);color:#21613d}.dela .badge.aio-bad{background:#fdeceb;border-color:var(--bad);color:#8f1d1d}.dela h2.aio-sect{margin:26px 0 2px}.aio-facts{list-style:none;margin:12px 0 0;padding:0}.aio-facts li{display:flex;gap:10px;margin-top:5px;font-size:15px}.aio-facts b{flex:none;width:6.2em;color:var(--muted)}.dela .aio-acts{margin-top:14px}.aio-apps{list-style:none;margin:8px 0;padding:0}.aio-apps li{margin:8px 0}#aio details{margin-top:14px}#aio summary{color:var(--pink-ink);font-weight:700}#aio h1:focus,#aio h2:focus{outline:none}.dela .card.aio-home{background:var(--pink)}/* Step 143 fix 2 (Stacey 2026-12-22: the grey heading bands looked dull; follow her mock-up): white rounded cards with the heading inside, and dark red tab names */.dela.nl #aio .card,.dela.nl .aiow .card{border-radius:18px;padding:22px 26px;margin:18px 0}.dela.nl #aio .card>h2:first-child,.dela.nl #aio .card>.hhead:first-child,.dela.nl .aiow .card>h2:first-child,.dela.nl .aiow .card>.hhead:first-child{margin:0 0 8px;padding:0;background:transparent;border-bottom:0;border-radius:0}.dela.nl #aio .card h2,.dela.nl .aiow .card h2{font-size:21px;line-height:1.25}.dela.nl .aiow{background:var(--card,#fff);border:1px solid var(--line);border-radius:18px;padding:20px 28px 26px;margin-top:14px}.dela.nl .aiow .card{box-shadow:none}.dela.nl .aiow .aiow-explain{background:var(--pink)}.dela.nl #aio .card.aio-good{background:var(--card,#fff);border-color:var(--okline)}.dela.nl #aio .badge{border-radius:999px;padding:5px 13px;font-weight:700}.dela.nl #aio>h1{font-size:34px;margin-bottom:4px}.nl-sub.aio-tabs{gap:14px;margin-bottom:10px}.nl-sub.aio-tabs .nl-sub-b{color:var(--pink-ink);font-size:17px;padding:10px 12px}@media (max-width:700px){.dela.nl .aiow{padding:14px 16px 20px}.dela.nl #aio .card,.dela.nl .aiow .card{padding:18px 18px;border-radius:16px}.dela.nl #aio>h1{font-size:28px}}.aio-home-in{display:flex;gap:24px;align-items:center;justify-content:space-between}.aio-home-in .row{flex:none}@media (max-width:700px){.aio-home-in{display:block}.aio-home-in .row{margin-top:12px}.aio-facts b{width:5.4em}}" +
    ".ew-bar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0}.ew-stages{display:flex;gap:6px;flex-wrap:wrap;list-style:none;margin:0;padding:0}.ew-stages li{padding:4px 12px;border-radius:999px;border:1px solid var(--line);font-size:13px;color:var(--muted);background:var(--card)}.ew-stages li.done{color:var(--ink)}.ew-stages li.done::before{content:'✓ '}.ew-stages li.now{border-color:var(--pink-ink);color:var(--pink-ink);font-weight:700}" +
    ".ew-togs{display:flex;gap:6px;flex-wrap:wrap}.dela .ew-tog.on{border-color:var(--pink-ink);color:var(--pink-ink);background:var(--pink)}.ew-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}.ew-grid.o{grid-template-columns:200px minmax(0,1fr)}.ew-grid.a{grid-template-columns:minmax(0,1fr) clamp(320px,var(--ew-ask-w,340px),max(320px,100% - 316px))}.ew-grid.o.a{grid-template-columns:200px minmax(0,1fr) clamp(320px,var(--ew-ask-w,340px),max(320px,100% - 532px))}" +
    ".ew-outline,.ew-ask{position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px;min-width:0}.dela .ew-h{margin:0;font-size:1rem}.ew-list{list-style:none;margin:8px 0 0;padding:0}.dela .ew-link{display:flex;gap:6px;align-items:baseline;width:100%;text-align:left;background:none;border:0;border-left:3px solid transparent;border-radius:0;padding:6px 8px;font:inherit;font-size:14px;color:var(--ink);cursor:pointer;min-height:0}.dela .ew-link:hover{background:var(--soft,#f6f2f4)}.dela .ew-link.on{border-left-color:var(--pink-ink);font-weight:700}.ew-name{flex:1;min-width:0;overflow-wrap:anywhere}.ew-flag{font-size:12px;color:var(--muted);font-weight:400;white-space:nowrap}" +
    ".ew-sg{margin:12px 0 0;border:1px solid var(--line);border-left:4px solid var(--brand);border-radius:10px;padding:12px 14px;background:var(--card)}.ew-sg-top{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center}.ew-sg-top svg{width:16px;height:16px;flex:0 0 16px;color:var(--brand)}.ew-sg-note{margin:6px 0 2px}.ew-flag-sg{background:#eef2fb;color:var(--brand)}" +
    ".ew-close{display:none}.ew-grid.narrow,.ew-grid.narrow.o,.ew-grid.narrow.a{grid-template-columns:minmax(0,1fr)}.ew-grid.narrow .ew-outline,.ew-grid.narrow .ew-ask{top:0;z-index:5;max-height:70vh;box-shadow:0 8px 24px rgba(0,0,0,.18)}.ew-grid.narrow .ew-close{display:inline-flex}.ew-ask{display:flex;flex-direction:column;height:calc(100vh - 24px);overflow:hidden}.ew-grid.narrow .ew-ask{height:70vh}.ew-ask>*{flex:none}.ew-ask>.ew-askbody{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:var(--line) transparent}.ew-askbody.chatty{display:flex;flex-direction:column;overflow:hidden}.ew-askbody.chatty .chat{flex:1 1 auto;min-height:0;overflow-y:auto;margin:8px 0;padding-right:4px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}.ew-askbody.chatty .composer{position:static;flex:none;box-shadow:none}.ew-outline{scrollbar-width:thin;scrollbar-color:var(--line) transparent}.ew-askbody::-webkit-scrollbar,.ew-askbody .chat::-webkit-scrollbar,.ew-outline::-webkit-scrollbar{width:6px}.ew-askbody::-webkit-scrollbar-thumb,.ew-askbody .chat::-webkit-scrollbar-thumb,.ew-outline::-webkit-scrollbar-thumb{background:var(--line);border-radius:6px}.ew-askbody .composer textarea{min-height:56px;max-height:30vh}.ew-hide{display:none!important}.rv-ind{background:#e7f4eb;color:#225839}.rv-packet{margin:8px 0}.rv-packet summary{cursor:pointer;font-size:14px;font-weight:600}.rv-packet ul{margin:6px 0 0;padding-left:18px}.rv-item{border-top:1px solid var(--line);padding:10px 0}.rv-item.set{opacity:.75}.dela .rv-quote{margin:6px 0;padding:6px 10px;border-left:3px solid var(--line);background:#f7f5f6;border-radius:0 8px 8px 0}.rv-result.old .rv-item{opacity:.7}.rv-here{outline:2px solid var(--pink-ink);outline-offset:4px;border-radius:8px}.ew-tabs{display:flex;gap:4px;margin:10px 0;border-bottom:1px solid var(--line)}.dela .ew-tab{display:inline-flex;gap:6px;align-items:center;background:none;border:0;border-bottom:3px solid transparent;border-radius:0;padding:8px 10px;font:inherit;font-size:14px;font-weight:600;color:var(--muted);cursor:pointer;min-height:0}.dela .ew-tab[aria-selected=true]{color:var(--pink-ink);border-bottom-color:var(--pink-ink)}.ew-count{font-size:12px;font-weight:700;background:var(--pink);color:var(--pink-ink);border-radius:999px;padding:1px 7px}.dela .ew-sub{margin:4px 0 8px;font-size:.95rem}.ew-askbody{display:flex;flex-direction:column;gap:12px}.dela.nl .ew-askbody .card{margin:0}@container (min-width:900px){.dp-grid.solo{grid-template-columns:minmax(0,1fr)}}.dela.ew-fs,.ew-fs{background:var(--bg,#fff);overflow:auto}" +
    // Step 119e: the editor as in the mockups (header card, More menu, formatting bar, grey outline, pink suggested edit, score)
    ".ew-head{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px 16px;margin-top:14px}.ew-head-top{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.ew-doc-ic svg{width:22px;height:22px;color:var(--pink-ink);display:block}.ew-title{font-size:1.15rem;font-weight:700;overflow-wrap:anywhere}.ew-title-box{min-width:160px}" +
    ".ew-more-box{position:relative}.ew-menu-h{font-size:12px;font-weight:700;color:var(--muted);padding:8px 10px 2px;border-top:1px solid var(--line);margin-top:4px}.dela .ew-menu-i:disabled{opacity:.5;cursor:not-allowed}.dela .ew-menu-note{margin:2px 10px 6px;max-width:220px}.ew-area:empty{display:none}.dela .ew-area-sel{min-height:32px;height:32px;padding:2px 28px 2px 10px;border-radius:999px;font-size:13px;font-weight:600;max-width:190px;width:auto;background-color:var(--card);color:var(--ink);border:1px solid var(--line)}.ew-areamsg>label,.ew-areamsg>select,.ew-areamsg>.lib2-badge,.ew-areamsg>.lib2-why{display:none}.rv-auto{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin:8px 0}.rv-auto-l{display:inline-flex;gap:8px;align-items:center;cursor:pointer;margin-right:8px}.ew-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:20;min-width:200px;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.14);padding:6px;display:flex;flex-direction:column}.dela .ew-menu-i{background:none;border:0;text-align:left;padding:8px 10px;border-radius:8px;font:inherit;font-size:14px;cursor:pointer;min-height:0;color:var(--ink)}.dela .ew-menu-i:hover,.dela .ew-menu-i.on{background:var(--pink);color:var(--pink-ink)}" +
    ".ew-stages{gap:0}.ew-stages li{border:0;padding:0;background:none;border-radius:0;font-size:14px}.ew-stages li.done::before{content:none}.ew-stages li+li::before,.ew-stages li+li.done::before{content:'→';margin:0 8px;color:var(--muted);font-weight:400}" +
    ".ew-toolbar{display:flex;gap:2px;align-items:center;flex-wrap:wrap;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:6px 8px;margin:0 0 12px;position:sticky;top:8px;z-index:4}.dela .ew-tb-b{background:none;border:0;border-radius:8px;padding:6px 10px;font:inherit;font-size:14px;cursor:pointer;min-height:0;color:var(--ink)}.dela .ew-tb-b:hover{background:var(--soft,#f6f2f4)}.dela .ew-tb-b.b{font-weight:800}.dela .ew-tb-b.i{font-style:italic}.dela .ew-tb-b.u{text-decoration:underline}.ew-tb-gap{width:1px;height:18px;background:var(--line);margin:0 6px}" +
    ".ew-outline{background:#f6f5f5;border-color:transparent}.dela .ew-link{border-left:0;border-radius:8px;color:var(--muted)}.dela .ew-link.on{background:#f6e7ec;color:var(--pink-ink)}" +
    ".ew-sg{background:#f9edf0;border:1px solid #c9899b;border-left:1px solid #c9899b;border-radius:12px}.ew-sg-top svg{color:var(--pink-ink)}.ew-sg-h{color:var(--pink-ink)}.ew-sg-more{margin:8px 0 0}.ew-sg-more summary{cursor:pointer;font-size:14px;font-weight:600;color:var(--pink-ink)}.ew-sg-more .sg-diff{margin-top:8px}" +
    ".rv-scorebox{border:1px solid var(--line);border-radius:12px;padding:12px;margin:8px 0}.rv-num-row{display:flex;gap:8px;align-items:center}.rv-num{font-size:2.4rem;font-weight:800;line-height:1.15}.rv-tip{display:inline-flex;width:20px;height:20px;border-radius:50%;border:1px solid var(--muted);color:var(--muted);font-size:12px;font-weight:700;align-items:center;justify-content:center;cursor:help}.rv-how{margin-top:8px}.rv-how summary{cursor:pointer;font-size:14px;font-weight:600}" +
    ".qc-answer{margin:0 0 10px;padding:10px 12px;border-radius:10px;font-weight:700;border:1px solid var(--okline);background:var(--okbg)}.qc-answer.bad{border-color:var(--bad);background:#fdeceb}.qc .ew-sub{margin:14px 0 6px}.qc-row{border:1px solid var(--line);border-left:4px solid var(--brand);border-radius:8px;padding:8px 10px;margin:6px 0}.qc-row.blocking{border-left-color:var(--bad)}.qc-title{margin:0;font-weight:700;overflow-wrap:anywhere}.qc-more{margin:4px 0 0}.qc-more p,.qc-about p{margin:4px 0 0;overflow-wrap:anywhere}.qc-acts{gap:6px;flex-wrap:wrap;margin-top:8px}.qc-passed{margin:12px 0 0}.qc-about{margin:0 0 4px}.qc-passed ul{margin:6px 0 0;padding-left:20px}.qc-step{margin:8px 0}.qc-step p{margin:4px 0 0}" +
    D.darkCss(".qc-answer.bad{background:#3a1d1b}") +
    D.darkCss(".ew-outline{background:#1c2130}.dela .ew-link.on{background:#3a1f2c;color:#f6b3ca}.ew-sg{background:#2f1926;border-color:#7a4257}.ew-sg-h,.ew-sg-more summary,.ew-sg-top svg{color:#f6b3ca}.ew-flag-sg{background:#14263a;color:#8cc4ff}.rv-ind{background:#203c2f;color:#a9e1ba}.dela .rv-quote{background:#232838}.ew-menu{box-shadow:0 12px 32px rgba(0,0,0,.5)}.dela .ew-menu-i:hover,.dela .ew-menu-i.on{background:#3a1f2c;color:#f6b3ca}.dela .ew-tog.on{background:#3a1f2c;color:#f6b3ca;border-color:#f6b3ca}.ew-grid.narrow .ew-outline,.ew-grid.narrow .ew-ask{box-shadow:0 8px 24px rgba(0,0,0,.5)}") +
    ".dp-wrap{container-type:inline-size}.dp-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;align-items:start}@container (min-width:900px){.dp-grid{grid-template-columns:minmax(0,1fr) 300px}.dp-grid.panel{grid-template-columns:minmax(0,1fr) 380px}.dp-side{position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto}}" +
    ".dp-main{min-width:0;display:flex;flex-direction:column;gap:14px}.dp-side{display:flex;flex-direction:column;gap:14px;min-width:0}.dela.nl .dp-side .card{margin:0}.dp-top{align-items:center}.dp-status{font-size:13px;color:var(--muted)}.dp-status.bad{color:var(--bad);font-weight:700}.dela .dp-top button.on{border-color:var(--pink-ink);color:var(--pink-ink)}.dela .dp-tabs{border-radius:14px;margin:10px 0}" +
    ".dp-panel{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:12px}.dela.nl .dp-panel .card{margin:0}.dp-kv{grid-template-columns:1fr}" +
    ".dp-page{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:36px 44px 44px;box-shadow:0 6px 20px rgba(11,18,32,.05);font-size:16px;line-height:1.6;color:var(--ink)}@container (max-width:640px){.dp-page{padding:20px 16px 28px}}" +
    ".dp-t{outline:0;border-radius:6px;padding:2px 6px;margin:0 -6px;min-height:1.6em;white-space:pre-wrap;overflow-wrap:anywhere;cursor:text;transition:background .12s}.dp-page:not(.ro) .dp-t:hover{background:var(--soft)}.dp-page:not(.ro) .dp-t:focus{background:var(--card);box-shadow:0 0 0 2px var(--pink-ink)}" +
    ".dp-t:empty::before{content:attr(data-ph);color:#6b7280;font-style:italic}.dp-empty{color:var(--muted);font-style:italic}.dela.nl .dp-page h1.dp-title{font-size:30px;line-height:1.2;font-weight:800;margin:0 0 6px;padding:4px 6px}" +
    ".dp-t.rich a,#approved-body a{color:var(--pink-ink);text-decoration:underline}.dp-t ul.dp-ul,#approved-body ul.dp-ul{margin:4px 0;padding:0 0 0 22px;list-style:disc}.dp-t ul.dp-ul li,#approved-body ul.dp-ul li{margin:1px 0}" +
    ".md-vid{position:relative;padding-top:56.25%;margin:10px 0}.md-vid iframe{position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:8px}.md-vid.md-vid-edit{padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--soft);user-select:none;overflow-wrap:anywhere}.md-vid-ic{font-weight:700}.art-ed .md-rich{min-height:320px}.art-list .tp-item{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap}.art-list .grow{flex:1;min-width:200px}.dp-fmt{position:fixed;z-index:70;background:var(--card);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 24px rgba(11,18,32,.18);padding:4px;font-size:14px;max-width:calc(100vw - 16px)}.dp-fmt-row{display:flex;gap:4px;align-items:center;flex-wrap:wrap}.dp-fmt-row2{border-top:1px solid var(--line);margin-top:3px;padding-top:3px}.dela .dp-fmt input.dp-fmt-num{width:64px;min-height:32px;height:32px;padding:2px 6px;margin:0 0 0 6px;font-size:14px}.dela .dp-fmt input.dp-fmt-vt{width:170px}.dp-media{position:relative;margin:10px 0;white-space:normal;user-select:none}.dela figure.dp-img{max-width:100%;padding:0}.dela figure.dp-img img{display:block;max-width:100%;max-height:460px;border:1px solid var(--line);border-radius:8px;cursor:zoom-in}.dela figure.dp-img figcaption{font-size:13px;color:var(--muted);font-style:italic;margin-top:4px}.dp-vid{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--soft)}.dp-vid-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.dp-vid-t{flex:1;min-width:160px}.dp-vid-frame:empty{display:none}.dp-vid-frame{margin-top:10px;position:relative;padding-top:56.25%}.dp-vid-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:8px}.dp-mx{display:none;position:absolute;top:6px;right:6px;gap:4px;z-index:2}.dp-t[contenteditable=true] .dp-media:hover .dp-mx,.dp-t[contenteditable=true] .dp-media:focus-within .dp-mx,.dp-t[contenteditable=true]:focus .dp-mx{display:inline-flex}.dela .dp-mx button{min-height:0;height:26px;padding:0 8px;font-size:13px;background:var(--card)}.dp-fmt-lab{display:inline-flex;align-items:center;font-size:13px;font-weight:600;margin:0 4px}.dp-fmt-trow>.small{padding:0 4px}.dela table.dp-tbl{border-collapse:collapse;width:100%;table-layout:fixed;margin:8px 0;font-size:15px;white-space:normal}.dela table.dp-tbl th,.dela table.dp-tbl td{border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top;overflow-wrap:anywhere;min-width:40px;font-weight:400}.dela table.dp-tbl th{background:var(--soft);font-weight:700}@media (max-width:640px){.dela table.dp-tbl{display:block;overflow-x:auto;table-layout:auto}.dela table.dp-tbl th,.dela table.dp-tbl td{min-width:110px}}.dp-fmt-gap{width:1px;height:20px;background:var(--line);margin:0 4px}.dela .dp-fmt select.dp-fmt-sel{width:auto;min-height:32px;height:32px;padding:2px 26px 2px 8px;margin:0;font-size:14px;font-weight:600;border-radius:7px}.dp-fmt button.dp-fmt-b.u{text-decoration:underline}.dp-al-ic{display:inline-flex;flex-direction:column;gap:3px;width:16px;vertical-align:middle}.dp-al-ic i{display:block;height:2px;background:currentColor;border-radius:1px;width:100%}.dp-al-ic i:nth-child(2){width:62%}.dp-al-ic.c{align-items:center}.dp-al-ic.r{align-items:flex-end}.dp-al-ic.j i{width:100%}.dp-t ol.dp-ol,#approved-body ol.dp-ol,.drawer ol.dp-ol{margin:4px 0;padding:0 0 0 24px;list-style:decimal}.dp-t ol.dp-ol li,#approved-body ol.dp-ol li{margin:1px 0}.dela .dp-t h3,.dela .dp-read h3,.dela .dp-t h4,.dela .dp-read h4,.dela #approved-body li h3,.dela #approved-body li h4{margin:10px 0 2px;line-height:1.3;color:var(--ink);font-weight:800}.dela .dp-t h3,.dela .dp-read h3,.dela #approved-body li h3{font-size:18px}.dela .dp-t h4,.dela .dp-read h4,.dela #approved-body li h4{font-size:16px}.dp-read{margin:0 0 10px;white-space:pre-wrap;overflow-wrap:anywhere}.dp-read ul.dp-ul{margin:4px 0;padding:0 0 0 22px;list-style:disc}.dp-t u,.dp-read u{text-decoration:underline}" +
    // Step 119f: the simple page. The big notice and the plan banner stay off an open document; the score sits at the top of the side card.
    ".ew-doc>.notice-wrap,.ew-doc>.limit-banner,.ew-doc .limit-banner{display:none}.ew-score{border:1px solid var(--line);border-radius:12px;padding:12px;margin:10px 0}.dela .ew-score-h{margin:0 0 4px;font-size:1rem}.ew-note{margin:0 0 8px}.ew-note summary{cursor:pointer;list-style:none}.ew-note summary::-webkit-details-marker{display:none}.ew-note-more{text-decoration:underline}" +
    // Step 119h (M, G, H, I): the score that stays, the "AI review" tab in four parts, and the empty chat
    ".ew-score.old .rv-num,.rv-res-num.old{opacity:.55}.ew-score-busy{margin-left:4px}.dela .ew-score-say{margin:6px 0 0;color:var(--muted)}.dela .rv-h{font-size:1rem;font-weight:700;margin:0 0 8px}.rv-sec{border-top:1px solid var(--line);margin-top:14px;padding-top:12px}.rv-sec summary.rv-h{cursor:pointer;margin:0}.rv-sec[open] summary.rv-h{margin-bottom:8px}.rv-res-num{font-size:1.1rem}.dela .rv-when,.dela .rv-say{margin:6px 0 0}.dela .rv-say{color:var(--muted)}.dela .rv-sum{margin:8px 0 0}.rv-result{border-top:1px solid var(--line);margin-top:14px;padding-top:12px}.rv-counts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:0 0 4px}.rv-ct{display:flex;flex-direction:column;align-items:center;gap:2px;border:1px solid var(--line);border-radius:10px;padding:6px 2px;text-align:center;font-size:10px;min-width:0;line-height:1.2;color:var(--muted)}.rv-ct b{font-size:1.1rem;color:var(--ink)}.dela .rv-g{font-size:.85rem;font-weight:700;color:var(--muted);margin:14px 0 4px}.rv-group .rv-item:first-of-type{border-top:0}.rv-item{padding:8px 0}.dela .rv-top{display:flex;gap:6px;align-items:flex-start;width:100%;text-align:left;background:none;border:0;border-radius:6px;padding:2px 0;font:inherit;color:inherit;cursor:pointer;min-height:0;box-shadow:none}.rv-caret{flex:none;color:var(--muted);transition:transform .15s}.rv-item.open .rv-caret{transform:rotate(90deg)}.rv-tt{display:flex;flex-direction:column;gap:2px;min-width:0}.rv-t{font-weight:700}.dela .rv-work{margin:6px 0 0 18px}.rv-more{display:none;padding:10px 0 2px 18px}.rv-item.open .rv-more{display:block}.rv-line{margin-top:12px}.rv-lab{font-size:12px;font-weight:700;color:var(--muted);margin-bottom:3px}.dela .rv-line p,.dela .rv-line .rv-quote{margin:0}.rv-about-list{margin:0;padding-left:18px}.rv-about-list li{margin:4px 0}.ew-askbody.chatty.ew-empty{overflow-y:auto}.ew-askbody.chatty .chat.empty{flex:none;margin:4px 0 0;overflow:visible}.ew-starters{display:flex;flex-wrap:wrap;gap:6px;flex:none;padding-bottom:4px}.dela .ew-start{min-height:0;padding:5px 10px;font-size:13px}" +
    D.darkCss(".rv-quote{background:#232838}") +
    // Step 119h, release 4: the guiding chat (questions with answers to click, the draft card, the chip, the ✦ buttons)
    ".gc-top{display:flex;gap:6px 12px;align-items:center;flex:none;flex-wrap:wrap}.gc-top .grow{flex:1 1 auto}.dela .gc-top .linkish{font-size:13px}.ew-askbody.chatty .gc-chat{margin:0}" +
    ".dela .gc-turn{max-width:100%;width:100%;box-sizing:border-box;white-space:normal}.gc-turn>p{margin:0 0 6px;white-space:pre-wrap}.gc-turn>p:last-child{margin-bottom:0}.dela .gc-q{font-weight:700}.gc-wait{color:var(--muted)}" +
    ".gc-choices{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0}.dela .gc-choice{min-height:0;padding:6px 12px;font-size:14px;white-space:normal;text-align:left;max-width:100%}.gc-fixed{display:flex;flex-wrap:wrap;gap:4px 16px;margin:10px 0 0;padding-top:8px;border-top:1px solid var(--line)}.dela .gc-fixed .gc-fix{font-size:13px;color:var(--muted)}" +
    ".gc-card{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0 0;background:var(--bg);overflow-wrap:anywhere}.gc-card-h{display:flex;gap:8px;align-items:flex-start;justify-content:space-between}.gc-card .gc-for{margin:2px 0 0}.gc-card.replaced,.gc-card.undone{opacity:.7}" +
    ".gc-words>p,.gc-words>ul{margin:6px 0 0}.gc-words>ul{padding-left:20px}.dela .gc-words .gc-f{font-size:12.5px;font-weight:700;color:var(--muted);margin-top:8px}.gc-step{margin:6px 0 0}.gc-step .gc-step-t{margin:0}.gc-step .gc-chips{margin-top:4px}" +
    ".gc-assumed,.gc-confirm{margin:10px 0 0;font-size:13.5px}.gc-assumed ul,.gc-confirm ul{margin:4px 0 0;padding-left:20px}.gc-old{margin:10px 0 0}.gc-old-s{cursor:pointer;color:var(--brand);text-decoration:underline;text-underline-offset:3px;font-size:13.5px;list-style:none}.gc-old-s::-webkit-details-marker{display:none}" +
    ".gc-was{border-left:3px solid var(--line);padding-left:10px;color:var(--muted);margin-top:6px}.dela .gc-acts{gap:8px;margin:10px 0 0;flex-wrap:wrap}.dela .gc-card .gc-say{margin:8px 0 0}.dela .gc-err{margin:0}.dela .gc-cost{margin:2px 0 0;flex:1 0 100%}" +
    ".gc-chiprow{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}.gc-chip{display:inline-flex;align-items:center;gap:2px;max-width:100%;min-width:0;background:var(--pink);color:var(--pink-ink);border:1px solid var(--pink-ink);border-radius:999px;padding:1px 3px 1px 12px;font-size:13px;font-weight:700}.gc-chip-t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}" +
    ".dela .gc-x{background:transparent;border:0;box-shadow:none;min-height:0;min-width:26px;width:26px;height:26px;padding:0;border-radius:50%;color:inherit;font:inherit;font-weight:700;line-height:1;cursor:pointer;flex:none}.dela .gc-x:hover{background:var(--card)}" +
    ".dp-page .gc-on{background:var(--pink);box-shadow:0 0 0 2px var(--pink-ink);border-radius:12px}.dp-page .dp-sec.gc-on{box-shadow:0 0 0 8px var(--pink),0 0 0 10px var(--pink-ink)}" +
    ".dp-sec.gc-sec{position:relative}.dp-sec.gc-sec>.dp-h{padding-right:124px}.dela .gc-sec-b{position:absolute;top:-4px;right:0;background:transparent;border:0;box-shadow:none;min-height:32px;min-width:32px;padding:4px 8px;border-radius:8px;color:var(--pink-ink);font:inherit;font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer}.dela .gc-sec-b:hover{background:var(--soft)}" +
    ".dela .dp-tb.gc-step-b,.dela .dp-tb.gc-dec-b{color:var(--pink-ink);font-size:15px}.dela .dp-addrow .dp-add.dp-add-ai:not(:hover):not(:focus-visible):not(.end){border-color:transparent}" +
    ".dp-addrow{display:flex;gap:4px;justify-content:center;align-self:center;height:16px;margin:-2px 0}.dp-addrow .dp-add{margin:0}.dp-addrow.end{align-self:flex-start;height:auto;margin:8px 0 0;gap:8px;flex-wrap:wrap}.dela .dp-addrow .dp-add.end{margin:0}" +
    D.darkCss(".dp-menu{box-shadow:0 12px 32px rgba(0,0,0,.5)}.dela .dp-menu-i.bad{color:#ff9d94}") +
    ".dela.nl .dp-fmt.docked{position:static;box-shadow:none;border:0;padding:0;margin:0;background:transparent;visibility:visible;max-width:100%}.ew-toolbar.has-fmt .ew-tb-static,.ew-toolbar.has-fmt-undo .ew-tb-undo{display:none}.ew-tb-static,.ew-tb-undo{display:inline-flex;align-items:center;gap:2px}" +
    // Step 119h: the document page on a phone. The columns are placed by name, so a part that is not there can never
    // move the document; a phone gets a two-row header, a formatting bar that scrolls inside itself, a bar at the
    // bottom and full-screen sheets; the plan banner is off the document page at every width.
    ".ew-grid{grid-template-areas:'doc'}.ew-grid.o{grid-template-areas:'out doc'}.ew-grid.a{grid-template-areas:'doc ask'}.ew-grid.o.a{grid-template-areas:'out doc ask'}.ew-grid>.ew-outline{grid-area:out}.ew-grid>.dp-wrap{grid-area:doc;min-width:0}.ew-grid>.ew-ask{grid-area:ask}" +
    ".ew-grid.narrow{grid-template-areas:'doc'}.ew-grid.narrow.o,.ew-grid.narrow.a{grid-template-areas:'side' 'doc'}.ew-grid.narrow>.ew-outline,.ew-grid.narrow>.ew-ask{grid-area:side}.ew-grid.phone,.ew-grid.phone.o,.ew-grid.phone.a{grid-template-areas:'doc';padding-bottom:76px}.dela.ew-docpage .limit-banner{display:none!important}" +
    ".ew-head.phone{padding:8px 10px;border-radius:12px;margin-top:8px}.ew-head.phone .ew-head-top{flex-wrap:nowrap;gap:6px}.ew-head.phone .ew-title-box{min-width:0}.ew-head.phone .ew-title,.ew-head.phone #dp-id{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;overflow-wrap:normal}.ew-head.phone .ew-title{font-size:1rem}.ew-head.phone #dp-id{font-size:12px}.ew-head.phone .ew-head-top>button,.ew-head.phone .ew-more-box{flex:none}" +
    ".ew-head-row2{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px}.ew-head.phone .ew-area{flex:1 1 130px;min-width:0}.dela .ew-head.phone .ew-area-sel{width:100%;max-width:100%}.ew-head.phone .dp-status:empty{display:none}.ew-bar.phone{margin:6px 2px}.dela .ew-stage1{margin:0;font-size:13px;font-weight:600;color:var(--muted);background:none;border:0;border-radius:6px;padding:4px 2px;min-height:0;cursor:pointer;text-align:left;box-shadow:none;text-decoration:underline dotted;text-underline-offset:3px}.ew-stages{align-items:center}.dela .ew-stage-b{display:inline-flex;gap:6px;align-items:center;background:none;border:0;border-radius:999px;padding:3px 8px 3px 3px;min-height:0;font:inherit;font-size:14px;color:var(--muted);cursor:pointer;box-shadow:none}.dela .ew-stage-b:hover,.dela .ew-stage-b[aria-expanded=true]{background:var(--soft,#f6f2f4)}.ew-stage-n{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;flex:none;border-radius:50%;border:1px solid var(--line);font-size:12px;font-weight:700;color:var(--muted);background:var(--card)}.ew-stages li.done .ew-stage-b{color:var(--ink)}.ew-stages li.done .ew-stage-n{border-color:#225839;background:#e7f4eb;color:#225839}.ew-stages li.now .ew-stage-b{color:var(--pink-ink);font-weight:700}.ew-stages li.now .ew-stage-n{background:var(--pink-ink);border-color:var(--pink-ink);color:#fff}.ew-stages li+li::before,.ew-stages li+li.done::before{margin:0 4px}.ew-guide{flex:1 1 100%;min-width:0;border:1px solid var(--line);border-radius:12px;background:var(--card);padding:8px 12px}.ew-guide-row{display:flex;gap:8px 12px;flex-wrap:wrap;align-items:center}.dela .ew-guide-say{flex:1 1 260px;min-width:0;margin:0;font-size:14px}.ew-guide-stop{color:#9a2a1f}.ew-guide-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.dela .ew-guide-acts>p{flex:1 1 100%;margin:2px 0 0}.dela .ew-guide-alone{margin:4px 0 0;color:var(--muted)}.ew-stage-box{border-top:1px solid var(--line);margin-top:8px;padding-top:8px;max-width:760px}.dela .ew-stage-box h3{margin:0;font-size:.95rem}.dela .ew-stage-box p{margin:6px 0 0;font-size:14px}.ew-bar.phone{display:block}.ew-bar.phone .ew-guide{margin-top:2px;padding:0;border:0;background:none;border-radius:0}.dela .ew-bar.phone .ew-guide-say{font-size:13px;flex-basis:100%}.ew-bar.phone .ew-guide-row{gap:6px}.ew-bar.phone .ew-guide-alone{display:none}.ew-score-top{display:flex;gap:8px;align-items:flex-start}.ew-score-top .ew-score-h{flex:1;min-width:0}.dela .ew-fold{flex:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;min-height:0;padding:0;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--muted);font-size:14px;line-height:1;cursor:pointer;box-shadow:none}.dela .ew-fold:hover{color:var(--ink)}.ew-score.folded{padding:6px 8px 6px 12px}.ew-score.folded .ew-score-top{align-items:center}.dela .ew-score-line{flex:1;min-width:0;margin:0;font-size:14px;font-weight:600}.ew-tabs{position:sticky;top:0;z-index:2;background:var(--card)}.ew-grip{position:absolute;left:0;top:0;bottom:0;width:9px;cursor:col-resize;touch-action:none;border-radius:14px 0 0 14px}.ew-grip::after{content:'';position:absolute;left:3px;top:50%;width:3px;height:36px;margin-top:-18px;border-radius:3px;background:var(--line)}.ew-grip:hover::after,.ew-grip.on::after,.ew-grip:focus-visible::after{background:var(--pink-ink)}.ew-grip:focus{outline:none}.ew-grip:focus-visible::after{height:72px;margin-top:-36px;width:4px}.ew-grid:not(.phone) .ew-tb-static{flex-wrap:wrap;max-width:100%}.ew-grid.narrow .ew-grip{display:none}.dela .notice.ew-line{padding:6px 10px;margin:6px 0;font-size:13px;border-radius:10px}" +
    // The formatting bar on a phone and on a tablet-size screen (Stacey 2026-12-13: one row that scrolled sideways looked cut off, "Table" read "Tab"): it wraps onto as many rows as it needs, every button whole and at least 36 pixels tall. It stays at the top of the screen while it is short; a tall one ("loose", set in app/dela-app.js) goes up with the page.
    ".ew-grid.phone .ew-toolbar{top:0;max-width:100%;padding:4px 6px;border-radius:10px;margin:0}.ew-grid.narrow .ew-toolbar{flex-wrap:wrap;overflow:visible;row-gap:2px}.ew-grid.narrow .ew-toolbar:not(.has-fmt) .ew-tb-static,.ew-grid.narrow .ew-toolbar:not(.has-fmt-undo) .ew-tb-undo{display:contents}.ew-grid.narrow .ew-toolbar .dp-fmt-row{flex-wrap:wrap;min-width:0;max-width:100%}.dela .ew-grid.phone .ew-tb-b{padding:6px 8px}.ew-grid.phone .ew-tb-gap{margin:0 3px}.dela.nl .ew-grid.narrow .ew-toolbar .dp-fmt.docked{max-width:100%;min-width:0}.dela .ew-grid.narrow .ew-toolbar button,.dela.nl .ew-grid.narrow .ew-toolbar .dp-fmt button.dp-fmt-b{min-height:36px;white-space:nowrap}.dela .ew-grid.narrow .ew-toolbar select,.dela.nl .ew-grid.narrow .ew-toolbar .dp-fmt select{min-height:36px}.ew-grid.narrow .ew-toolbar.loose{position:static}.ew-grid.phone .dp-main{gap:10px}" +
    ".ew-dock{position:fixed;left:0;right:0;bottom:0;z-index:6;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;padding:8px 12px;background:var(--card);border-top:1px solid var(--line);box-shadow:0 -4px 14px rgba(11,18,32,.08)}.ew-dock.low{padding-bottom:calc(8px + env(safe-area-inset-bottom))}.ew-head.phone .ew-menu{max-height:70vh;overflow-y:auto}.dela .ew-dock-b{min-height:44px;justify-content:center;text-align:center;font-weight:700;border-radius:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dela .ew-dock-b.on{border-color:var(--pink-ink);color:var(--pink-ink);background:var(--pink)}" +
    ".ew-grid.phone>.ew-outline,.ew-grid.phone>.ew-ask{position:fixed;left:0;right:0;top:0;height:100vh;height:100dvh;max-height:none;z-index:90;margin:0;border:0;border-radius:0;box-shadow:none;padding:12px 14px calc(12px + env(safe-area-inset-bottom))}.ew-grid.phone>.ew-outline{overflow-y:auto;overscroll-behavior:contain}.ew-grid.phone .ew-askbody,.ew-grid.phone .ew-askbody .chat{overscroll-behavior:contain}.dela .ew-grid.phone .ew-close{min-height:40px}.dela .ew-grid.phone .ew-link{padding:12px 10px;font-size:16px}" +
    // Step 119h, F7 (Stacey's mockup of 2026-12-13): the header of the document page in three rows, and the banner under it
    ".ew-head:not(.phone){padding:0}.ew-row1{display:flex;align-items:center;gap:8px;padding:4px 10px;border-bottom:1px solid var(--line)}.ew-r1{display:flex;align-items:center;flex-wrap:wrap;justify-content:flex-end}.ew-r1>*+*{border-left:1px solid var(--line)}.dela .ew-r1b{display:inline-flex;gap:7px;align-items:center;background:none;border:0;box-shadow:none;min-height:34px;padding:4px 12px;margin:0;font:inherit;font-size:14px;font-weight:600;color:var(--pink-ink);cursor:pointer;text-decoration:none;border-radius:8px;white-space:nowrap}.dela .ew-r1b:hover,.dela .ew-r1b.on,.dela .ew-r1b[aria-expanded=true]{background:var(--pink)}.dela .ew-r1b.ew-back{padding-left:6px}.dela .ew-head .ew-ic{display:inline-flex;flex:none}.dela .ew-head .ew-ic svg.ic,.dela .ew-pencil svg.ic,.dela .ew-guide-ic svg.ic{width:17px;height:17px;display:block;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.ew-count{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--pink-ink);color:#fff;font-size:11px;font-weight:700}.ew-head:not(.phone) .ew-head-top{padding:12px 16px 12px;align-items:flex-start;gap:10px 16px}.ew-head:not(.phone) .ew-title-box{flex:1 1 320px;min-width:0}.ew-title-row{display:flex;gap:8px;align-items:center}.ew-head:not(.phone) .ew-title{font-size:1.65rem;line-height:1.2;font-weight:800;letter-spacing:-.01em}.dela .ew-pencil{flex:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;min-height:0;padding:0;margin:0;border:0;border-radius:8px;background:none;box-shadow:none;color:var(--pink-ink);cursor:pointer}.dela .ew-pencil:hover{background:var(--pink)}.dela .ew-pencil svg.ic{width:19px;height:19px}.ew-sub{flex:1 1 100%;display:flex;flex-wrap:wrap;align-items:center;row-gap:4px;margin-top:-4px;font-size:14px;color:var(--muted)}.ew-si{display:inline-flex;align-items:center;min-width:0}.ew-si+.ew-si::before{content:'·';margin:0 8px;color:var(--muted);font-weight:700}.ew-area.ew-si:empty{display:none}.ew-area-chip{position:relative;display:inline-flex;align-items:center;gap:3px;padding:2px 6px 2px 8px;margin:0 -6px 0 -8px;border-radius:999px;color:var(--ink);font-weight:600;cursor:pointer;max-width:260px}.ew-area-chip:hover{background:var(--soft,#f6f2f4)}.ew-area-chip:focus-within{outline:2px solid var(--pink-ink);outline-offset:1px}.ew-area-lab{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dela .ew-area-chip .ew-ic svg.ic{width:14px;height:14px}.dela .ew-area-chip .ew-area-sel{position:absolute;left:0;top:0;width:100%;height:100%;min-height:0;max-width:none;margin:0;padding:0;border:0;opacity:0;cursor:pointer}.ew-area-text{color:var(--ink);font-weight:600}.dela .ew-head:not(.phone) .ew-saved{display:inline-flex;align-items:center;background:none;border:0;padding:0;font-size:14px;font-weight:600;color:var(--muted);white-space:nowrap}.dela .ew-head:not(.phone) .ew-saved.ready{color:#21613d}.dela .ew-head:not(.phone) .ew-saved.off{color:#8a5a00;font-weight:700}.ew-head:not(.phone) .ew-saved.ready::before{content:'✓';display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;margin-right:6px;border-radius:50%;background:#2f7d4f;color:#fff;font-size:11px;font-weight:700}.ew-head:not(.phone) .ew-saved.off::before{content:'!';display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;margin-right:6px;border-radius:50%;background:#b7791f;color:#fff;font-size:11px;font-weight:700}.dela .ew-details-b{display:inline-flex;gap:4px;align-items:center;background:none;border:0;box-shadow:none;min-height:0;padding:2px 4px;margin:0 -4px;border-radius:6px;font:inherit;font-size:14px;color:var(--muted);cursor:pointer}.dela .ew-details-b:hover,.dela .ew-details-b.on{color:var(--ink)}.ew-details-arrow svg{transition:transform .15s}.ew-details-b.on .ew-details-arrow svg{transform:rotate(180deg)}.ew-details{margin:0 16px 12px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--soft,#f6f2f4);display:grid;gap:6px;font-size:14px;max-width:640px}.ew-details[hidden]{display:none}.ew-det{display:flex;gap:4px 12px;flex-wrap:wrap;align-items:baseline}.ew-det-k{flex:0 0 150px;font-size:13px;font-weight:700;color:var(--muted)}.ew-det .dp-status{font-size:14px;color:var(--ink)}.ew-det .dp-status:empty::after{content:'No changes since you opened it.';color:var(--muted)}.ew-head-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:flex-end;margin-left:auto}.dela .ew-head .ew-tog{display:inline-flex;gap:7px;align-items:center;white-space:nowrap}.dela .ew-head .ew-save{font-weight:700}.ew-bar:not(.phone){display:block;margin:10px 0;padding:8px 14px 10px;border:1px solid var(--line);border-radius:14px;background:var(--card)}.ew-bar:not(.phone) .ew-stages{font-size:13px}.ew-bar:not(.phone) .ew-stages li,.dela .ew-bar:not(.phone) .ew-stage-b{font-size:13px}.ew-bar:not(.phone) .ew-stage-n{width:20px;height:20px;font-size:11px}.ew-bar:not(.phone) .ew-guide{border:0;border-top:1px solid var(--line);border-radius:0;background:none;padding:8px 0 0;margin-top:6px}.ew-bar:not(.phone):has(.ew-guide.warn){background:#fff6e6;border-color:#e9b65c}.ew-bar:not(.phone) .ew-guide.warn{border-top-color:#edd3a2}.ew-guide-row{align-items:center}.ew-guide-ic{flex:none;color:#b7791f}.dela .ew-guide-ic svg.ic{width:30px;height:30px}.dela .ew-guide.warn .ew-guide-stop{color:var(--ink)}.ew-bar:not(.phone) .ew-guide.warn .ew-guide-stop{display:block;font-size:1.05rem}.ew-bar:not(.phone) .ew-guide.warn .ew-guide-what{display:block}.dela .ew-guide-note{margin:6px 0 0;font-size:12.5px;color:var(--muted)}.dela .ew-guide-note .linkish{font-size:inherit}.dela .ew-stage-link{color:var(--brand);font-weight:600;text-decoration:underline;text-underline-offset:2px}.ew-bar.phone .ew-guide-ic{display:none}.ew-bar.phone .ew-guide.warn .ew-guide-acts>span:has(button:disabled){display:none}.ew-head.phone .ew-head-row2 .ew-saved{white-space:nowrap}" +
    D.darkCss(".ew-head:not(.phone) .ew-saved{background:none;color:#a7adbb}.ew-head:not(.phone) .ew-saved.ready{color:#a9e1ba;background:none}.ew-head:not(.phone) .ew-saved.off{color:#f0c668;background:none}.ew-head:not(.phone) .ew-saved.ready::before{background:#a9e1ba;color:#14251b}.ew-head:not(.phone) .ew-saved.off::before{background:#f0c668;color:#2a2108}.ew-r1b,.ew-pencil{color:#f6b3ca}.ew-r1b:hover,.ew-r1b.on,.ew-r1b[aria-expanded=true],.ew-pencil:hover{background:#3a1f2c}.ew-count{background:#f6b3ca;color:#1c2130}.ew-area-chip:hover{background:#2a3042}.ew-area-chip:focus-within{outline-color:#f6b3ca}.ew-details{background:#232838}.ew-bar:not(.phone):has(.ew-guide.warn){background:#33270f;border-color:#8a6a2a}.ew-bar:not(.phone) .ew-guide.warn{border-top-color:#5c4a1c}.ew-guide-ic{color:#f0c668}.ew-stage-link{color:#f19ab8}.ew-guide.warn .ew-guide-stop{color:#e8eaf0}") +
    // (a dark rule is written without ".dela" in front: D.darkCss adds it)
    D.darkCss(".ew-stages li.done .ew-stage-n{background:#203c2f;border-color:#a9e1ba;color:#a9e1ba}.ew-stages li.now .ew-stage-n{background:#f6b3ca;border-color:#f6b3ca;color:#1c2130}.ew-stages li.now .ew-stage-b{color:#f6b3ca}.ew-stage-b:hover,.ew-stage-b[aria-expanded=true]{background:#2a3042}.ew-guide-stop{color:#ffb0a6}.ew-grip:hover::after,.ew-grip.on::after,.ew-grip:focus-visible::after{background:#f6b3ca}.ew-dock .ew-dock-b.on{background:#3a1f2c;color:#f6b3ca;border-color:#f6b3ca}.ew-dock{box-shadow:0 -4px 14px rgba(0,0,0,.5)}.ew-outline .ew-link.on{background:#3a1f2c;color:#f6b3ca}") +
    // The tablet-size document page (Stacey 2026-12-13): the document at the left and the same "Ask Dela AI" card at the
    // right as on a wide screen, as tall as the screen. The card keeps its usual width while the document has 380 pixels,
    // then narrows to 300. "Outline" opens over the left of the document. The cards that are not in "Ask Dela AI" (linked
    // checklist, feedback, images) sit under the document whenever the card is open and on every smaller page, never in
    // a column of their own beside it.
    ".ew-grid.tab.a,.ew-grid.tab.o.a{grid-template-columns:minmax(0,1fr) clamp(300px,var(--ew-ask-w,340px),max(300px,100% - 396px));grid-template-areas:'doc ask'}.ew-grid.tab.o{grid-template-areas:'doc'}" +
    ".ew-grid.tab>.ew-ask{grid-area:ask;top:12px;z-index:auto;max-height:none;height:calc(100vh - 24px);box-shadow:none}.ew-grid.tab>.ew-ask>.row>.ew-close{display:none}" +
    ".ew-grid.tab>.ew-outline{grid-area:doc;justify-self:start;align-self:start;position:sticky;top:12px;width:min(260px,100%);max-height:calc(100vh - 24px);z-index:6;border-color:var(--line);overflow-y:auto;overscroll-behavior:contain;box-shadow:0 8px 24px rgba(0,0,0,.2)}" +
    ".ew-grid.a .dp-grid,.ew-grid.a .dp-grid.panel,.ew-grid.narrow .dp-grid,.ew-grid.narrow .dp-grid.panel{grid-template-columns:minmax(0,1fr)}.ew-grid.a .dp-side,.ew-grid.narrow .dp-side{position:static;max-height:none;overflow:visible}.ew-grid.a .dp-main .ck-jump,.ew-grid.narrow .dp-main .ck-jump{display:block}" +
    // A closed dropdown on the document page is never wider than its column (the words of its open list are cut in app/dela-app.js, ewSelFit)
    // Step 125: the document page uses the full width (Stacey 2026-12-13: it stopped at 1120px), the folded step
    // facts, pictures in the chat, drafts that change several parts and the "Work on ... next" buttons
    ".dela .wrap.ew-doc,.dela.nl .wrap.ew-doc{max-width:none}.dp-facts-b{font:inherit;font-size:12.5px;background:none;border:1px solid var(--line);border-radius:999px;padding:2px 10px;cursor:pointer;color:var(--ink)}.dp-facts-b:hover{background:var(--soft)}.dp-facts-c{display:inline-block;width:10px}" +
    ".dp-facts{flex-basis:100%;display:grid;grid-template-columns:max-content minmax(0,1fr);gap:4px 12px;margin:6px 0 0;padding:8px 12px;background:var(--soft);border:1px solid var(--line);border-radius:10px;font-size:13px}.dp-facts dt{font-weight:700;margin:0}.dp-facts dd{margin:0;overflow-wrap:anywhere}" +
    ".gc-pics{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.gc-pic{width:72px;height:72px;object-fit:cover;border-radius:8px;border:1px solid var(--line);background:var(--soft)}.gc-pic-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:999px;padding:2px 4px 2px 2px;background:var(--card)}.gc-pic-th{width:28px;height:28px;object-fit:cover;border-radius:999px}" +
    ".gc-part{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin:8px 0}.gc-part-h{font-weight:700;margin:0 0 4px}.gc-also{margin-top:8px}.gc-also-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}.gc-left-q{margin-left:6px}.ew-picrow{display:flex}.ew-picrow .gc-pic-b{margin-top:6px}.gc-left-tip{margin-top:6px;font-size:13px}" +
    ".dela.ew-docpage select{max-width:100%;min-width:0}.dela.ew-docpage .ew-grid.narrow select{text-overflow:ellipsis}" +
    ".ew-grid.tab .ew-toolbar{max-width:100%;min-width:0}.ew-grid.tab .ew-toolbar .dp-fmt-row{flex-wrap:wrap}" +
    D.darkCss(".ew-grid.tab>.ew-ask{box-shadow:none}.ew-grid.tab>.ew-outline{box-shadow:0 8px 24px rgba(0,0,0,.55)}") +
    // Stacey 2026-12-13 ("the chat feels tight"): "Ask Dela AI" popped out into a window over the page, the round button
    // it folds to, and a message box that starts one line tall with "Send" beside it
    ".ew-askhead{gap:6px;flex-wrap:wrap;align-items:center}.ew-hslot{display:inline-flex;gap:4px 10px;align-items:center;flex-wrap:wrap}.dela .ew-hslot .linkish{font-size:13px}.dela .ew-ask .ew-pop-b{padding:3px 10px;min-height:0;font-size:13px}" +
    ".ew-ask.ew-pop{position:fixed;top:auto;left:auto;z-index:80;max-height:none;margin:0;box-shadow:0 14px 40px rgba(0,0,0,.28)}.ew-ask.ew-pop.min{display:none}.ew-ask.ew-pop.moving{user-select:none}" +
    ".ew-pop-bar{cursor:move;user-select:none;touch-action:none;flex-wrap:nowrap;padding-left:8px}.ew-pop-bar .ew-h{white-space:nowrap}.ew-pop-score{font-weight:700;font-size:13px;color:var(--muted);white-space:nowrap}" +
    ".ew-pop-grip{position:absolute;width:16px;height:16px;z-index:2;touch-action:none;cursor:nwse-resize}.ew-pop-grip.tl{left:0;top:0}.ew-pop-grip.br{right:0;bottom:0;background:linear-gradient(135deg,transparent 0 50%,var(--line) 50% 60%,transparent 60% 70%,var(--line) 70% 80%,transparent 80%)}.ew-pop-grip:focus-visible{outline:2px solid var(--pink-ink)}" +
    ".dela .ew-bubble{position:fixed;right:16px;bottom:16px;z-index:80;display:inline-flex;align-items:center;gap:8px;border-radius:999px;padding:12px 18px;font-weight:700;white-space:nowrap;box-shadow:0 8px 24px rgba(0,0,0,.28)}.ew-bubble-dot{position:absolute;top:-3px;right:-3px;width:14px;height:14px;border-radius:50%;background:#d92d20;border:2px solid var(--card)}" +
    ".ew-askbody .ew-composer{padding:8px 10px;border-radius:14px}.ew-composer .ew-note{margin:0 0 6px}.ew-sendrow{display:flex;gap:8px;align-items:flex-end}.ew-sendrow>button{flex:none}" +
    ".dela .ew-askbody .composer textarea.ew-ta{flex:1 1 auto;width:auto;min-width:0;min-height:0;max-height:none;resize:none;line-height:1.4;padding:7px 10px;margin:0;box-sizing:border-box}" +
    ".ew-composer>[role=status]{display:block;margin-top:4px}.ew-composer>[role=status]:empty{display:none}.dela .gc-acts{flex-wrap:nowrap}.dela .gc-acts>button{flex:0 1 auto;min-width:0;white-space:nowrap}.gc-credits a{font-weight:700;text-decoration:underline}" +
    D.darkCss(".ew-ask.ew-pop{box-shadow:0 14px 40px rgba(0,0,0,.65)}.ew-bubble{box-shadow:0 8px 24px rgba(0,0,0,.65)}.ew-bubble-dot{border-color:#1c2130}.gc-credits a{color:#8cc4ff}") +
    ".dela.nl .dp-fmt button.dp-fmt-b{background:transparent;border:1px solid transparent;border-radius:7px;min-width:34px;min-height:32px;padding:2px 9px;color:var(--ink);font-weight:600;font-size:14px;box-shadow:none}.dela.nl .dp-fmt button.dp-fmt-b:hover,.dela.nl .dp-fmt button.dp-fmt-b:focus-visible{background:var(--soft);border-color:var(--line)}" +
    ".dela.nl .dp-fmt button.dp-fmt-b.b{font-weight:800}.dela.nl .dp-fmt button.dp-fmt-b.i{font-style:italic;font-family:Georgia,serif}.dela.nl .dp-fmt button.dp-fmt-b.on{background:var(--pink-ink);color:#fff}.dela.nl .dp-fmt input.dp-fmt-url{width:260px;max-width:60vw;min-height:32px;padding:2px 8px;margin:0;font-size:14px}.dp-fmt-note{color:var(--bad);flex-basis:100%;padding:0 4px}.dp-fmt-note:empty{display:none}" +
    // Highlights (Stacey 2026-12-13): three named tints, darker in dark mode with light words (4.5:1 or better). The
    // same values as FMT_HL in app/dela-app.js. A highlight shows only while its tint is on the element.
    ".dela{--hl-yellow:#fff3a3;--hl-pink:#ffd1e3;--hl-green:#c9f2d0;--hl-ink:#1c2230}" +
    D.darkCss(".dela{--hl-yellow:#5c4a00;--hl-pink:#6b2145;--hl-green:#1f5132;--hl-ink:#fdfbf5}") +
    ".dela .dp-hl[data-hl][style*=background]{color:var(--hl-ink);border-radius:3px;padding:0 1px;-webkit-box-decoration-break:clone;box-decoration-break:clone}.dela .dp-hl[data-hl=yellow][style*=background]{background-color:var(--hl-yellow)!important}.dela .dp-hl[data-hl=pink][style*=background]{background-color:var(--hl-pink)!important}.dela .dp-hl[data-hl=green][style*=background]{background-color:var(--hl-green)!important}.dela .dp-hl[data-hl][style*=background] a,.dela a .dp-hl[data-hl][style*=background]{color:inherit}" +
    ".dp-hl-ic,.dp-hl-sw{display:inline-block;width:14px;height:14px;border-radius:4px;border:1px solid var(--muted);vertical-align:-2px;margin-right:6px;background:var(--hl-yellow)}.dp-hl-sw[data-hl=pink]{background:var(--hl-pink)}.dp-hl-sw[data-hl=green]{background:var(--hl-green)}.dp-hl-sw.none{background:linear-gradient(to top left,transparent 44%,var(--muted) 45%,var(--muted) 55%,transparent 56%)}" +
    ".dela.nl .dp-fmt .dp-fmt-row.dp-fmt-hlrow{flex-wrap:wrap;gap:4px;max-width:calc(100vw - 28px)}.dela.nl .dp-fmt button.dp-fmt-b.dp-fmt-hlc{min-height:36px;min-width:36px;border-color:var(--line);white-space:nowrap}.dela.nl .ew-grid.phone .ew-toolbar .dp-fmt-row.dp-fmt-hlrow{flex-wrap:wrap;flex:0 1 auto;max-width:calc(100vw - 48px);padding-right:0}" +
    // Step 144: the new Community (the mockups in docs/mockups/community), in the app's own colours so dark mode follows
    ".hb-head{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px 20px 0;margin-bottom:16px}.dela.nl .hb-head h1{margin:0}.hb-sub{color:var(--muted);margin:3px 0 0}" +
    ".hb-search{display:flex;align-items:center;gap:9px;margin:14px 0 8px;border:1px solid var(--line);border-radius:10px;padding:6px 12px;background:var(--bg);color:var(--muted)}.dela.nl .hb-search input{flex:1;min-width:0;border:0;background:transparent;color:var(--ink);padding:6px 0;outline-offset:4px;box-shadow:none}" +
    ".dela.nl button.hb-link{background:transparent;border:0;border-radius:6px;color:var(--brand);font-weight:700;font-size:14px;padding:4px 2px;min-height:0}.dela.nl button.hb-link:hover{text-decoration:underline}" +
    ".hb-nav,.hb-spacetabs{display:flex;gap:4px;flex-wrap:wrap}.dela.nl .hb-nav button{background:transparent;border:0;border-bottom:3px solid transparent;border-radius:0;color:var(--muted);font-weight:600;padding:10px 10px 11px;min-height:0}.dela.nl .hb-nav button[aria-selected=true]{border-bottom-color:var(--brand);color:var(--brand);font-weight:800}" +
    ".hb-spacetabs{gap:8px;margin:0 0 14px}.dela.nl .hb-spacetabs button{background:var(--card);border:1px solid var(--line);border-radius:8px;color:var(--ink);font-weight:600;padding:8px 12px;min-height:0}.dela.nl .hb-spacetabs button[aria-selected=true]{background:var(--pink);border-color:var(--brand);color:var(--pink-ink);font-weight:800}" +
    ".hb-overview{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(220px,1fr);gap:16px;align-items:start}.hb-stack{display:flex;flex-direction:column;gap:16px;min-width:0}@media (max-width:900px){.hb-overview{grid-template-columns:1fr}}" +
    ".hb-panel{border:1px solid var(--line);border-radius:12px;background:var(--card);padding:16px;min-width:0}.hb-panel-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}.dela.nl .hb-panel h2{font-size:17px;margin:0}.hb-panel-h small{color:var(--muted);display:block;margin-top:2px}" +
    ".hb-welcome{background:linear-gradient(120deg,var(--pink),var(--card) 83%)}.dela.nl .hb-welcome h2{font-size:22px;line-height:1.25;max-width:420px}.hb-welcome p{color:var(--muted);margin:6px 0 12px;max-width:460px}" +
    ".hb-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 14px}.dela.nl .hb-heading h2{margin:0;font-size:20px}.hb-heading p{margin:4px 0 0;color:var(--muted)}" +
    ".hb-chips{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.dela.nl button.hb-chip{background:var(--card);border:1px solid var(--line);border-radius:7px;color:var(--muted);font-weight:600;font-size:13px;padding:5px 10px;min-height:0}.dela.nl button.hb-chip[aria-pressed=true]{background:var(--pink);border-color:var(--brand);color:var(--pink-ink);font-weight:800}" +
    ".hb-tag{display:inline-flex;align-items:center;gap:4px;background:var(--pink);color:var(--pink-ink);font-size:12px;font-weight:700;border-radius:5px;padding:2px 7px;white-space:nowrap}.hb-tag.green{background:#eaf5ef;color:#266c51}.hb-tag.neutral{background:var(--soft);color:var(--muted)}.hb-tag.bad{background:var(--soft);color:var(--bad)}" +
    ".hb-row{display:flex;gap:10px;padding:12px 0;border-top:1px solid var(--line);align-items:flex-start}.hb-row:first-child{border-top:0}.hb-row-main{min-width:0;flex:1}" +
    ".hb-av,.hb-ico{display:grid;place-items:center;width:32px;height:32px;flex:0 0 32px;border-radius:50%;background:var(--pink);color:var(--pink-ink);font-weight:700;font-size:12px}.hb-ico{border-radius:8px;background:var(--sel);color:var(--brand)}.hb-ico .ic{width:16px;height:16px}" +
    ".dela.nl button.hb-title{background:transparent;border:0;border-radius:4px;color:var(--ink);font-weight:700;text-align:left;padding:0;line-height:1.35;min-height:0;overflow-wrap:anywhere}.dela.nl button.hb-title:hover{color:var(--brand);text-decoration:underline}" +
    ".hb-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:13px;color:var(--muted);margin-top:4px;line-height:1.5}.hb-count{display:inline-flex;align-items:center;gap:3px;color:var(--muted);font-size:13px;white-space:nowrap}.hb-count .ic{width:14px;height:14px}.hb-none{margin:6px 0}.hb-pager{margin-top:8px;gap:8px;flex-wrap:wrap}" +
    ".dela.nl button.hb-space,.dela.nl button.hb-tile{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:transparent;border:0;border-top:1px solid var(--line);border-radius:0;color:var(--ink);padding:10px 0;font-weight:400;min-height:0}.dela.nl button.hb-space:first-of-type{border-top:0}.hb-space strong,.hb-tile strong{display:block;font-size:14px}.hb-space small,.hb-tile small{display:block;color:var(--muted);font-size:12px}.hb-space>.ic{width:14px;height:14px;color:var(--muted)}" +
    ".hb-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.dela.nl button.hb-tile{border:1px solid var(--line);border-radius:10px;padding:12px}.dela.nl button.hb-tile:hover,.dela.nl button.hb-space:hover strong{border-color:var(--brand);color:var(--brand)}" +
    ".hb-eventline{display:flex;gap:12px;align-items:flex-start}.dela.nl .hb-eventline h3{margin:0;font-size:15px;overflow-wrap:anywhere}.hb-toolbar{margin:4px 0}.dela.nl .hb-toolbar input{width:100%}" +
    ".dela-modal.hb-modal{width:min(680px,calc(100% - 24px))}.hb-callout.hb-callout-s{padding:7px 10px;font-size:13px;margin:0 0 8px}.hb-callout{display:flex;gap:8px;align-items:flex-start;background:var(--pink);color:var(--pink-ink);border-radius:8px;padding:10px 12px;font-weight:600;margin:10px 0}.hb-callout .ic{width:16px;height:16px;flex:none;margin-top:2px}" +
    ".hb-field{margin:12px 0}.hb-field label{display:block;font-weight:700;margin-bottom:4px}.dela.nl .hb-field input,.dela.nl .hb-field select,.dela.nl .hb-field textarea,.dela.nl .hb-post textarea,.dela.nl .hb-post input.hb-e-title{width:100%}.hb-aud{display:block;color:var(--muted);margin-top:4px}.hb-msg{color:var(--bad);min-height:1em;margin-top:6px}" +
    ".dela.nl h2.hb-t-title{font-size:20px;margin:0 0 10px;overflow-wrap:anywhere}.dela.nl h3.hb-replies-h{font-size:15px;margin:16px 0 4px}.hb-post{border-top:1px solid var(--line);padding:12px 0}.hb-post.first{border-top:0;padding-top:0}.hb-post.answer{background:#eaf5ef;border-radius:10px;border-top:0;padding:12px}.hb-post.gone{opacity:.85}" +
    ".hb-post-h{display:flex;gap:10px;align-items:center}.hb-post-h .hb-meta{margin-top:0}.hb-body{white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0 0}.hb-acts{display:flex;gap:14px;flex-wrap:wrap;margin-top:6px}.hb-tools{flex-wrap:wrap;gap:8px;margin-top:6px}.hb-tools[hidden],.hb-acts[hidden]{display:none}.hb-post input.hb-e-title{margin:8px 0 6px}.hb-post textarea.hb-e-text{margin-top:8px}" +
    ".hb-tag.pin{background:var(--pink);color:var(--pink-ink)}.hb-kids{margin:10px 0 0 15px;padding-left:16px;border-left:2px solid var(--line)}.hb-kids .hb-post:first-child{border-top:0;padding-top:0}.hb-kids .hb-av{width:28px;height:28px;flex-basis:28px;font-size:11px}.hb-post.answer .hb-kids .hb-post{background:transparent}" +
    ".hb-to{color:var(--brand);font-weight:700}.hb-imgs,.hb-thumbs{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0 0}.hb-img,.hb-thumb{display:inline-flex;flex-direction:column;gap:2px;align-items:flex-start;max-width:100%}.hb-img img{display:block;width:150px;height:110px;object-fit:cover;border:1px solid var(--line);border-radius:8px;background:var(--soft)}.hb-thumb img{display:block;width:72px;height:72px;object-fit:cover;border:1px solid var(--line);border-radius:8px}" +
    ".dela.nl input.hb-file{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;padding:0;border:0}.hb-imgs-add{margin:10px 0 0;position:relative}.hb-sure{display:flex;gap:8px;align-items:flex-start;font-size:13px;color:var(--muted);margin-top:8px;font-weight:400}.dela.nl .hb-sure input{width:auto;margin-top:2px;flex:none}" +
    ".hb-closed{background:var(--soft);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-top:16px;line-height:1.5}.hb-replybox{border:1px solid var(--line);border-radius:10px;padding:10px;margin-top:8px;background:var(--bg)}.dela.nl .hb-replybox textarea{width:100%}.hb-slot .hb-tools{margin-top:8px}.dela.nl button.hb-more{margin:2px 0}" +
    ".hb-toolbar{display:flex;gap:8px;flex-wrap:wrap}.dela.nl .hb-toolbar input{flex:1 1 220px;width:auto;min-width:0}.dela.nl .hb-toolbar select{flex:0 1 220px;min-width:0}.hb-post{min-width:0}.hb-words{min-width:0}" +
    "@media (max-width:640px){.hb-head{padding:14px 14px 0}.hb-panel{padding:12px}.hb-nav,.hb-spacetabs{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:thin}.dela.nl .hb-nav button,.dela.nl .hb-spacetabs button{flex:none;white-space:nowrap}.hb-heading{align-items:flex-start}.dela.nl .hb-welcome h2{font-size:19px}" +
    ".dela-modal.hb-modal{width:calc(100% - 12px);max-height:calc(100% - 12px);padding:14px;border-radius:14px}.hb-kids{margin-left:6px;padding-left:10px}.hb-img img{width:120px;height:90px}.hb-acts{gap:6px 14px}.dela.nl .hb-toolbar select{flex:1 1 100%}.hb-tiles{grid-template-columns:1fr}.hb-row{gap:8px}.hb-pager{align-items:flex-start}.hb-post-h{align-items:flex-start}.hb-tag{white-space:normal}}" +
    // Step 146: Community Marketplace and Resources: the groups in the row of links, the catalog cards, phone widths
    ".hb-group{position:relative}.hb-group>summary{list-style:none;display:flex;align-items:center;gap:4px;cursor:pointer;border-bottom:3px solid transparent;border-radius:0;color:var(--muted);font-weight:600;padding:10px 10px 11px;white-space:nowrap}.hb-group>summary::-webkit-details-marker{display:none}.hb-group>summary .ic{width:14px;height:14px;transform:rotate(90deg)}.hb-group>summary.on{border-bottom-color:var(--brand);color:var(--brand);font-weight:800}" +
    ".hb-menu{position:absolute;left:0;top:100%;min-width:200px;background:var(--card);border:1px solid var(--line);border-radius:8px;box-shadow:0 9px 22px rgba(0,0,0,.14);z-index:6;padding:5px;display:flex;flex-direction:column}.dela.nl .hb-nav .hb-menu button{width:100%;text-align:left;border:0;border-radius:5px;padding:10px;color:var(--ink);white-space:nowrap}.dela.nl .hb-nav .hb-menu button:hover{background:var(--bg)}.dela.nl .hb-nav .hb-menu button[aria-selected=true]{background:var(--pink);color:var(--pink-ink);border-bottom-color:transparent}" +
    ".hb-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.hb-cards>.hb-none,.hb-cards>.notice{grid-column:1/-1}.hb-listing{background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden;display:flex;flex-direction:column;min-width:0}.hb-art{display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--pink);color:var(--pink-ink);min-height:64px;padding:12px 16px}.hb-art .ic{width:30px;height:30px;opacity:.8;flex:none}.hb-art .hb-tag{white-space:normal}.hb-listing:nth-child(even) .hb-art{background:var(--sel);color:var(--brand)}" +
    ".hb-lbody{padding:14px;display:flex;flex-direction:column;gap:8px;flex:1;min-width:0}.dela.nl .hb-lbody h3{font-size:16px;line-height:1.3;margin:0;overflow-wrap:anywhere}.hb-lbody p{margin:0;color:var(--muted);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.hb-lrow{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:13px;color:var(--muted);min-width:0}.hb-lrow small{overflow-wrap:anywhere}.hb-price{font-weight:700;color:var(--brand)}.hb-lacts{display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:4px}.hb-toolbar.hb-cat-tb{margin:0 0 12px}.hb-panel[hidden]{display:none}#hb-res-msg{margin-top:10px}#hb-res-msg a{font-weight:700}" +
    "@media (max-width:640px){.hb-cards{grid-template-columns:1fr}.hb-nav.hb-nav-g{flex-wrap:wrap;overflow:visible;position:relative}.hb-nav-g .hb-group{position:static}.hb-nav-g .hb-menu{left:0;right:0;min-width:0}}" +
    // Step 147: the Member Vault page (the mockups' vault frame, its "Coming soon" state, and a phone's width)
    ".hb-vault{border:1px solid var(--line);border-radius:12px;background:var(--card);overflow:hidden;min-width:0}.hb-vault-bar{display:flex;justify-content:space-between;align-items:center;gap:6px 12px;flex-wrap:wrap;padding:10px 14px;background:var(--soft);border-bottom:1px solid var(--line);color:var(--muted);font-size:13px}.hb-vault-bar span{display:inline-flex;align-items:center;gap:6px}.hb-vault-bar .ic{width:14px;height:14px}" +
    ".dela.nl a.hb-vault-tab{color:var(--brand);font-weight:700;font-size:13px;text-decoration:underline}.hb-vault-hero{background:var(--pink);padding:24px;text-align:center}.hb-vault-hero .ic{width:32px;height:32px;color:var(--brand)}.dela.nl .hb-vault-hero h3{font-size:20px;margin:8px 0 4px}.hb-vault-hero p{margin:0;color:var(--pink-ink)}" +
    ".hb-vault-body{padding:15px}.hb-vault-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.hb-vault-tile{background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:15px;min-width:0}.hb-vault-tile .ic{width:21px;height:21px;color:var(--brand)}.dela.nl .hb-vault-tile h4{margin:8px 0 4px;font-size:15px}.hb-vault-tile p{margin:0;color:var(--muted);font-size:13px}" +
    ".hb-vault-status{display:flex;align-items:center;gap:8px;padding:12px 14px;color:var(--muted)}.hb-vault-status[hidden],.hb-vault-slow[hidden]{display:none}.dela.nl .notice.hb-vault-slow{margin:12px 14px}.hb-vault iframe{display:block;width:100%;max-width:100%;border:0;background:#fff}.hb-vault-foot{display:flex;gap:6px 14px;align-items:center;flex-wrap:wrap;margin:10px 0 0;color:var(--muted);font-size:13px}.hb-vault-team{margin:0 0 12px}.hb-vault-team p{margin:4px 0 0}" +
    "@media (max-width:640px){.hb-vault-hero{padding:18px 12px}.hb-vault-body{padding:12px}.hb-vault-tiles{grid-template-columns:1fr}.hb-vault-bar{padding:10px 12px}}" +
    // Step 148: My Programs and program tools (the pg- classes; phone rules at the end)
    ".pg-row{display:flex;gap:12px;align-items:flex-start}.pg-grow{flex:1;min-width:0}.pg-card{margin-bottom:14px}.dela.nl .pg-card h3.pg-name,.dela.nl .pg-empty h3{margin:0;font-size:16px;overflow-wrap:anywhere}.pg-sum{color:var(--muted);margin:10px 0 12px;overflow-wrap:anywhere}" +
    ".pg-ico{display:grid;place-items:center;width:40px;height:40px;flex:0 0 40px;border-radius:10px;background:var(--pink);color:var(--pink-ink);font-weight:800;font-size:14px}.pg-ico .ic{width:18px;height:18px}.pg-empty{display:flex;gap:12px;align-items:flex-start}.pg-empty p{margin:4px 0 0;color:var(--muted)}" +
    ".dela.nl button.pg-crumb{display:inline-block;margin:0 0 10px;padding:4px 2px}.pg-head{margin:0 0 14px}.dela.nl .pg-head h2{margin:0;font-size:22px;overflow-wrap:anywhere}.dela.nl h3.pg-grp{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:16px 0 8px}" +
    ".pg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.pg-tool{border:1px solid var(--line);border-radius:12px;background:var(--card);padding:14px;display:flex;flex-direction:column;gap:6px;min-width:0}.pg-tool strong{overflow-wrap:anywhere}.pg-line{color:var(--muted);font-size:14px;overflow-wrap:anywhere;flex:1}.pg-hint{color:var(--muted);font-size:13px;margin:14px 0 0}" +
    ".dela.nl a.pg-btn{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:6px 14px;border-radius:9px;background:var(--brand);color:#fff;font-weight:700;font-size:14px;text-decoration:none;white-space:nowrap}.dela.nl a.pg-btn.o{background:transparent;color:var(--brand);border:1px solid var(--brand)}.dela.nl a.pg-btn:hover{filter:brightness(.95)}" +
    ".pg-toolbar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 8px}.pg-toolbar .pg-crumb{margin:0}.pg-frame{position:relative;border:1px solid var(--line);border-radius:12px;background:var(--card);overflow:hidden;height:calc(100vh - 290px);min-height:440px}" +
    ".pg-if{display:block;width:100%;height:100%;border:0;background:#fff;opacity:0}.pg-if.on{opacity:1}.pg-wait{position:absolute;left:16px;top:12px;margin:0}.pg-fall{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:6px;height:100%;padding:24px}.dela.nl .pg-fall h3{margin:0;font-size:17px}.pg-fall p{color:var(--muted);margin:0 0 8px;max-width:420px}" +
    ".pg-mt-bar{display:flex;justify-content:flex-end;margin:0 0 -34px;min-height:0;position:relative;z-index:2;pointer-events:none}.pg-mt-bar>*{pointer-events:auto}.pg-mt-bar:empty{display:none}" +
    ".pg-panel{position:fixed;top:0;right:0;bottom:0;width:min(340px,100%);background:var(--card);border-left:1px solid var(--line);box-shadow:-10px 0 30px rgba(15,18,30,.16);z-index:2147482990;display:flex;flex-direction:column;min-width:0}.pg-panel.wide{width:min(680px,100%)}" +
    ".pg-panel-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 14px;border-bottom:1px solid var(--line)}.pg-panel-h .pg-crumb{margin:0}.pg-panel-t{display:block;font-size:16px;overflow-wrap:anywhere}.pg-panel-h small{color:var(--muted);display:block}.pg-panel-b{flex:1;overflow:auto;padding:6px 14px 14px;min-height:0;display:flex;flex-direction:column}" +
    ".pg-panel.wide .pg-panel-b{padding:0}.pg-panel .pg-frame{flex:1;height:auto;min-height:0;border:0;border-radius:0}.pg-t{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line)}.pg-t strong{font-size:14px;overflow-wrap:anywhere;min-width:0}.pg-panel .pg-grp+.pg-t{border-top:0}" +
    "@media (max-width:640px){.pg-grid{grid-template-columns:1fr}.pg-row{gap:10px}.pg-card .pg-row{flex-wrap:wrap}.pg-frame{height:calc(100vh - 250px);min-height:360px}.pg-panel,.pg-panel.wide{width:100%;border-left:0}.pg-panel-name{flex:1 1 100%;order:3}.pg-mt-bar{margin:0 0 8px}.dela.nl a.pg-btn{white-space:normal;text-align:center}}" +
    // Step 150: Courses & Products (a product's picture on its card, the price, a row in the search results)
    ".hb-art.pr-art.has-img{padding:0;min-height:0;position:relative;display:block;background:var(--soft)}.hb-art.pr-art.has-img .ic{display:none}.hb-art.pr-art.has-img>span{position:absolute;left:10px;top:10px;z-index:1}.pr-img{display:block;width:100%;height:140px;object-fit:cover}" +
    ".pr-acts{display:inline-flex;align-items:center;gap:6px 14px;flex-wrap:wrap}#pr-gone{margin:0 0 12px}#pr-frame{scroll-margin:12px 0 12px}#pr-name{overflow-wrap:anywhere}.pr-price{font-size:16px;overflow-wrap:anywhere}.pr-nolink{align-self:center}.pr-row{align-items:center}.pr-row-t{overflow-wrap:anywhere}.pr-row .pg-btn,.pr-row button{flex:none}#hb-prod-team{margin:0 0 12px}#hb-prod-team p{margin:4px 0 0}#pg-browse{margin-top:8px;padding-left:0}" +
    "@media (max-width:640px){.pr-row{flex-wrap:wrap}.pr-row .pg-btn,.pr-row button{margin-left:46px}.pr-row .pr-acts button{margin-left:0}.pr-row .pr-acts{margin-left:46px}#pr-frame{scroll-margin-bottom:84px}}" +
    ".mp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:14px;margin:10px 0}.dela.nl .mp-grid .card.mp-card{margin:0;display:flex;flex-direction:column;gap:10px}.dela.nl .mp-card h3.mp-title{font-size:17px;line-height:1.3;margin:0;overflow-wrap:anywhere}.mp-text{margin:0;color:var(--ink);overflow-wrap:anywhere}.dela .mp-title a,.dela #blog-down a{color:var(--pink-ink);font-weight:700;text-decoration:none}.dela .mp-title a:hover,.dela .mp-title a:focus-visible,.dela #blog-down a{text-decoration:underline}.mp-price{font-weight:800;font-size:16px}" +
    ".mp-who{display:flex;gap:10px;align-items:center;margin-top:auto;padding-top:10px;border-top:1px solid var(--line)}.mp-face{width:40px;height:40px;border-radius:50%;object-fit:cover;flex:none;display:flex;align-items:center;justify-content:center}.mp-face.none{background:var(--pink);color:var(--pink-ink);font-weight:700}.mp-clip{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".dela.nl h2.mp-count{font-size:18px;margin:16px 0 0}.mp-foot{gap:12px;flex-wrap:wrap;align-items:center;margin:4px 0 10px}.mp-fresh{margin:8px 0}.mp-code{font-family:ui-monospace,Menlo,monospace}.mp-article p{margin:0 0 10px;overflow-wrap:anywhere}.mp-article .mp-who{margin:0 0 14px;padding:0 0 12px;border-top:0;border-bottom:1px solid var(--line)}" +
    ".ev-date{flex:none;width:52px;border:1px solid var(--line);border-radius:10px;overflow:hidden;text-align:center;background:var(--card)}.ev-mon{display:block;background:var(--pink-ink);color:#fff;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;padding:2px 0}.ev-day{display:block;font-size:20px;font-weight:800;line-height:1.5;color:var(--ink)}" +
    ".ev-img{width:100%;height:140px;object-fit:cover;border-radius:10px}.ev-hero{width:100%;max-height:300px;object-fit:cover;border-radius:12px;margin-bottom:12px}.ev-rows{display:flex;flex-direction:column;margin:10px 0;background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden}" +
    ".ev-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:10px 14px;border-bottom:1px solid var(--line)}.ev-row:last-child{border-bottom:0}.dela.nl .ev-row .ev-title{font-weight:700;font-size:16px;text-align:left}.ev-rows>p{margin:12px 14px}" +
    ".ev-views{display:flex;gap:6px;align-items:center;margin-left:auto}.dela.nl .ev-views button.ev-view{background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:999px;min-height:36px;padding:4px 14px;font-weight:600;box-shadow:none}.dela.nl .ev-views button.ev-view[aria-pressed=true]{background:var(--pink);color:var(--pink-ink);border-color:var(--pink-ink)}" +
    ".ev-facts{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:0 0 12px}.ev-facts dt{font-weight:700;color:var(--muted)}.ev-facts dd{margin:0;overflow-wrap:anywhere}.dela.nl a.btn.blue{display:inline-flex;align-items:center;min-height:40px;padding:6px 16px;border-radius:10px;background:var(--pink-ink);color:#fff;font-weight:700;text-decoration:none}" +
    ".dp-sec{margin:26px 0 0}.dela.nl .dp-page h2.dp-h{font-size:19px;font-weight:800;margin:0 0 8px;padding:0 0 6px;border-bottom:2px solid var(--line);background:transparent;border-radius:0}.dela.nl .dp-page h3.dp-h3{font-size:16px;margin:14px 0 4px}" +
    ".dp-list{margin:0;padding:0 0 0 22px}.dp-list li{margin:2px 0;padding-left:2px}.dp-pair{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;margin:10px 0 0}.dp-row{display:flex;gap:10px;align-items:flex-start;padding:2px 0 10px;border-bottom:1px dashed var(--line)}.dp-row:last-of-type{border-bottom:0}.dp-row-f{flex:1;min-width:0}.dp-row .dp-pair{margin:6px 0 0}.dp-row-ck{display:flex;gap:6px;align-items:center;font-weight:400;font-size:14px;margin-top:8px;white-space:nowrap}.dela .dp-row-x{background:transparent;border:0;color:var(--muted);font-size:14px;min-height:0;padding:6px 8px;margin-top:4px;border-radius:8px;cursor:pointer;opacity:.55}.dela .dp-row:hover .dp-row-x,.dela .dp-row-x:focus-visible{opacity:1}.dela .dp-row-add{margin-top:8px}.dp-page.ro .dp-row{border-bottom:0;padding-bottom:4px}.dp-pair-l{font-weight:700;font-size:14px;color:var(--muted)}.dp-pair .dp-t{flex:1;min-width:140px}" +
    // Step 119h (W): time rules under "Timing"
    ".tr-list{display:flex;flex-direction:column;gap:12px}.tr-card{border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:var(--card)}.tr-top{display:flex;justify-content:space-between;align-items:center;gap:8px}.tr-n{font-weight:800;font-size:14px;color:var(--muted)}" +
    ".dela .tr-menu>summary.btn{min-height:32px;padding:2px 10px}.tr-menu .menu-panel{left:auto;right:0}.tr-row{display:grid;grid-template-columns:76px minmax(0,1fr);gap:6px 12px;align-items:start;margin-top:8px}.tr-l{font-weight:700;font-size:14px;color:var(--muted);margin:0;padding-top:11px}" +
    ".tr-f{display:flex;gap:8px;flex-wrap:wrap;align-items:center;min-width:0}.dela .tr-f>input{flex:1 1 220px;min-width:0;width:auto}.dela .tr-f>select{flex:0 1 auto;max-width:100%;width:auto}.dela .tr-f>input.tr-amt{flex:0 0 116px;width:116px}.tr-wide>.dp-t,.dela .tr-wide>textarea{flex:1 1 100%;width:100%}" +
    ".tr-card .tr-wide>.dp-t{border:1px solid var(--line);border-radius:8px;margin:0;padding:8px 10px;min-height:2.6em;background:var(--card)}.dela .tr-hard{display:flex;gap:8px;align-items:flex-start;font-weight:400;font-size:14px;margin:10px 0 0}.dela .tr-hard input{flex:none;margin-top:3px}" +
    ".tr-from{margin-top:10px}.tr-from>summary{cursor:pointer;font-size:14px;font-weight:700;color:var(--muted)}.tr-from>.tr-f{margin-top:6px}.dela .tr-warn{margin:6px 0 0}.dela .tr-ask,.dela .tr-prop{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0 0;padding:8px 12px;font-size:14px}" +
    ".tr-row.tr-again{grid-template-columns:auto minmax(0,1fr);align-items:center;margin-top:14px}.tr-again .tr-l{padding-top:0}.tr-item{margin:0 0 10px}.tr-item .dp-tags{margin-top:2px}.tr-gig{margin:4px 0}" +
    // Plan sections W and X, the hand-off: the time rules and the related documents on a gig and on the "Delegate" tab
    ".ho-rules,.ho-related{margin:8px 0;overflow-wrap:anywhere}.ho-rule .tr-gig{margin:4px 0 0}.dela ul.ho-rel{margin:0 0 6px;padding-left:20px}.ho-rel li{margin:3px 0}.ho-from a{color:inherit}" +
    "@media (max-width:640px){.tr-row,.tr-row.tr-again{grid-template-columns:minmax(0,1fr);gap:4px}.tr-l{padding-top:0}.tr-card{padding:10px 12px}}" +
    // Step 119h (X, Z): the Library document picker, "Related documents and links" and the trigger cards
    ".dk{border:1px solid var(--line);border-radius:12px;background:var(--card);padding:10px;margin-top:8px;max-width:640px}.dk-top{display:flex;gap:8px;align-items:center}.dela .dk-top .dk-in{flex:1;min-width:0;margin:0}" +
    ".dk-list{position:relative;max-height:264px;overflow:auto;margin-top:6px}.dk-list:empty{display:none}.dk-opt{display:flex;gap:4px 10px;align-items:center;flex-wrap:wrap;padding:8px 10px;border-radius:8px;cursor:pointer;border:1px solid transparent}.dk-opt.on,.dk-opt:hover{background:var(--soft);border-color:var(--line)}" +
    ".dk-t{font-weight:700;flex:1 1 200px;min-width:0;overflow-wrap:anywhere}.dk-m{display:flex;gap:4px 8px;align-items:center;flex-wrap:wrap;font-size:13px;color:var(--muted)}.dk-new{font-weight:700;color:var(--pink-ink)}.dk-say{margin:6px 0 0}.dk-say:empty{display:none}" +
    ".dl-chain{margin:0 0 10px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:var(--soft);overflow-wrap:anywhere}.dl-arrow{color:var(--muted);white-space:pre}.dl-starts{margin:0 0 10px;font-size:14px}.dl-starts-l{font-weight:700;color:var(--muted)}.dl-starts ul{margin:2px 0 0;padding:0 0 0 20px}" +
    ".dl-group{margin-top:12px}.dl-group:first-child{margin-top:0}.dela.nl .dp-page .dl-group h3.dp-h3{margin:0 0 2px}.dl-hint{margin:0 0 4px}.dl-rows{list-style:none;margin:4px 0 0;padding:0}.dl-row{display:flex;gap:6px 10px;align-items:center;flex-wrap:wrap;padding:6px 0;border-bottom:1px dashed var(--line)}.dl-row:last-child{border-bottom:0}" +
    ".dl-doc,.dl-link{display:flex;gap:4px 8px;align-items:center;flex-wrap:wrap;flex:1 1 220px;min-width:0}.dela a.dl-doc{text-decoration:none;color:var(--ink)}.dela a.dl-doc:hover .dl-title,.dela a.dl-doc:focus-visible .dl-title{text-decoration:underline}.dl-title{font-weight:700;overflow-wrap:anywhere;min-width:0}.dl-doc.gone .dl-title{color:var(--muted)}" +
    ".dl-type{font-size:12px;font-weight:700;border:1px solid var(--line);border-radius:6px;padding:1px 6px;background:var(--soft);white-space:nowrap}.dl-code,.dl-url,.dl-from{font-size:13px;color:var(--muted);overflow-wrap:anywhere;min-width:0}.dl-from{font-style:italic}.dl-acts{display:flex;gap:8px;align-items:center;margin-left:auto}" +
    ".dl-choose{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}.dl-web{border:1px solid var(--line);border-radius:12px;background:var(--card);padding:10px;margin-top:8px;max-width:640px;flex:1 1 100%}.dl-web-f{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}.dela .dl-web-f input{width:100%}.dl-say{color:var(--bad);margin:4px 0}.dl-say:empty{display:none}" +
    ".dp-page.ro .dl-row{border-bottom:0;padding:2px 0}.dp-page.ro .dl-rows{list-style:disc;padding-left:22px}.dp-page.ro .dl-row{display:list-item}.dp-page.ro .dl-doc,.dp-page.ro .dl-link{display:inline}.dp-page.ro .dl-doc>*,.dp-page.ro .dl-link>*{margin-right:8px}" +
    ".dela .dl-chain a,.dela .dl-starts a,.dela .dl-link a,.dela .tg-line a{color:var(--pink-ink);text-decoration:underline}" +
    ".tg-hint{margin:0 0 6px}.tg-card{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line);border-radius:12px;background:var(--card);padding:8px 12px;margin-top:8px}.tg-card.bad{border-color:var(--bad)}.tg-b{flex:1;min-width:0}.tg-line{margin:0;overflow-wrap:anywhere}.tg-warn{color:var(--bad);font-weight:700}" +
    ".tg-pick{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px;font-weight:400}.dela .tg-pick select{flex:1 1 220px;min-width:0;max-width:100%}.dp-page.ro .tg-card{border:0;padding:0;background:transparent;margin-top:4px}.tg-card .dp-t{margin:0}" +
    // Step 126: a Workflow's "Start and end points" with its links (each part takes the full width beside its label)
    ".wl .dp-pair{align-items:flex-start}.wl .dp-pair>.dp-pair-l{flex:0 0 150px;padding-top:4px}.wl-col,.wl .wl-next,.wl .dp-pair>.dp-t{flex:1 1 320px;min-width:0}.wl-after-rows{margin-top:6px}.wl-why{font-size:14px}.dl-theirs .wl-why{color:var(--muted)}.dp-page.ro .wl .dp-pair>.dp-pair-l{padding-top:0}" +
    "@media (max-width:560px){.dl-web-f{grid-template-columns:1fr}.dl-acts{margin-left:0}}" +
    ".role-line{position:relative}.role-note{margin:0 0 6px}.role-pills{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.role-pill{position:relative;display:inline-flex;align-items:center;gap:2px;max-width:100%;padding:2px 4px 2px 12px;border-radius:999px;background:var(--pink);color:var(--ink);border:1px solid var(--line);font-size:14px;font-weight:600}.role-pill.ro{padding:4px 12px}" +
    ".dela .role-pill button{background:transparent;border:0;color:inherit;min-height:28px;min-width:0;padding:2px 6px;border-radius:999px;font:inherit;cursor:pointer;box-shadow:none}.dela .role-pill .role-name{padding:2px 4px 2px 0;text-align:left;overflow-wrap:anywhere;white-space:normal}.dela .role-pill .role-more,.dela .role-pill .role-x{min-width:28px;font-size:16px;line-height:1;color:var(--muted)}.dela .role-pill button:hover,.dela .role-pill button:focus-visible{background:var(--card);color:var(--ink)}" +
    ".dela .role-rename{min-height:28px;height:28px;padding:2px 8px;border-radius:999px;font-size:14px;width:220px;max-width:60vw}.dela button.role-addpill{padding:2px 14px;min-height:34px;background:transparent;border:1px dashed var(--pink-ink);color:var(--pink-ink);font-weight:700;cursor:pointer}.dela button.role-addpill:hover,.dela button.role-addpill[aria-expanded=true]{background:var(--pink)}" +
    ".role-menu{position:absolute;left:0;top:calc(100% + 4px);z-index:8;min-width:150px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:4px;box-shadow:0 12px 32px rgba(11,18,32,.16);display:flex;flex-direction:column}.dela .role-pill .role-menu .role-menu-i{justify-content:flex-start;text-align:left;border-radius:8px;padding:6px 10px;min-height:34px;font-weight:600;color:var(--ink)}.dela .role-pill .role-menu .role-menu-i:hover{background:var(--soft)}.dela .role-pill .role-menu .role-menu-i:disabled{opacity:.45;cursor:not-allowed;background:transparent}" +
    ".role-under:empty{display:none}.role-under{margin-top:10px}.role-ask,.role-add{border:1px solid var(--line);border-radius:14px;background:var(--card);padding:12px 14px;max-width:560px}.role-ask-t{margin:0 0 8px}.role-ask-r{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.role-ask-r select{flex:1 1 180px;min-width:0}.role-say{margin:0 0 8px;color:var(--bad);font-weight:600}" +
    ".role-add{display:flex;flex-direction:column;gap:8px;text-align:left;font-weight:400}.role-add-h{display:flex;align-items:center;justify-content:space-between;gap:8px}.dela .role-add input.role-search,.dela .role-add input.role-own{width:100%;min-width:0}.role-add-b{max-height:380px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;padding-right:4px}.role-grp-h{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin:2px 0 4px}.role-tip{margin:0 0 4px}.role-firm{display:flex;flex-wrap:wrap;gap:6px}" +
    ".dela .role-add .role-opt{display:inline-flex;align-items:baseline;gap:8px;background:var(--soft);border:1px solid var(--line);color:var(--ink);border-radius:999px;padding:4px 12px;min-height:32px;font-weight:600;font-size:14px;cursor:pointer;text-align:left;white-space:normal}.dela .role-add .role-opt:hover{border-color:var(--pink-ink)}.dela .role-add .role-opt:disabled{opacity:.6;cursor:default}.role-as{font-size:12px;font-weight:400}" +
    ".role-top-h{display:flex;align-items:center;gap:8px;border-top:1px solid var(--line);padding:2px 0}.role-top:first-child .role-top-h{border-top:0}.dela .role-add .role-top-b{flex:1;min-width:0;display:flex;align-items:center;gap:6px;background:transparent;border:0;color:var(--ink);font-weight:800;font-size:15px;text-align:left;padding:6px 4px;min-height:36px;cursor:pointer;white-space:normal;justify-content:flex-start}.role-caret{width:14px;flex:none;color:var(--muted)}.dela .role-add .role-top-add{flex:none;background:transparent;border:1px solid var(--line);color:var(--pink-ink);border-radius:999px;padding:2px 10px;min-height:28px;font-size:13px;font-weight:700;cursor:pointer}.dela .role-add .role-top-add:hover{background:var(--pink)}.dela .role-add .role-top-add:disabled{color:var(--muted);cursor:default;background:transparent}" +
    ".role-subs{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:2px 0 8px 24px}.dela .role-add .role-sub{background:transparent;border-color:transparent;border-radius:8px;font-weight:500;padding:4px 8px}.dela .role-add .role-sub:hover{background:var(--soft);border-color:var(--line)}.role-own-row{display:flex;gap:8px;align-items:center}.role-own-row input{flex:1}.role-keep{display:flex;gap:8px;align-items:center;font-weight:400;margin:0}" +
    ".role-pick{display:inline-flex;flex-wrap:wrap;gap:6px 10px;align-items:center;flex:1;min-width:0;max-width:100%}.role-pick select{max-width:100%;min-width:0}.role-pick-box{flex:1 1 100%}.role-pick-box:empty{display:none}.dp-kv .role-pick{display:flex}@media (pointer:coarse){.dela .role-pill button{min-height:36px}.dela .role-pill .role-more,.dela .role-pill .role-x{min-width:36px}}.dela .toast.role-toast{display:flex;gap:12px;align-items:center}.dela .toast.role-toast .linkish{color:inherit;text-decoration:underline;font-weight:800;min-height:0;padding:0}" +
    D.darkCss(".role-menu{box-shadow:0 12px 32px rgba(0,0,0,.5)}") +
    // The "Delegate" tab (plan P), the role dropdown inside a step, a decision and a time rule (R, V, AA), the roles
    // as quiet pills for a reader, and "Starts: ..." under a step (Z)
    // Stacey 2026-12-13 (F2): the four tabs share the row in equal columns and never scroll sideways
    // Step 134: the SOP boxes (so-): small folded cards under "Details", or under the document
    ".so-boxes{display:flex;flex-direction:column;gap:8px}.so-lead{margin:0 0 4px}.so-more{margin:22px 0 0;padding-top:14px;border-top:1px solid var(--line)}" +
    ".so-box{border:1px solid var(--line);border-radius:10px;background:var(--card,#fff)}.so-box[open]{box-shadow:0 1px 4px rgba(0,0,0,.06)}" +
    ".so-top{display:flex;align-items:baseline;gap:6px;padding:10px 12px;cursor:pointer;font-size:14px;list-style-position:inside}.so-name{font-weight:700}.so-sum,.so-sep{color:var(--muted)}" +
    ".so-dot{flex:0 0 auto;align-self:center;width:8px;height:8px;border-radius:50%;border:1.5px solid var(--muted);background:transparent}.filled>.so-top .so-dot,.so-out.filled .so-dot{background:var(--pink-ink);border-color:var(--pink-ink)}" +
    ".so-body{padding:4px 12px 12px;border-top:1px solid var(--line)}.so-body .dp-pair{margin-top:8px}.so-write{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px}.so-write[hidden]{display:none}" +
    ".so-share{display:flex;flex-direction:column;gap:2px;margin-top:12px;padding-top:10px;border-top:1px dashed var(--line);font-size:14px}.so-share label{display:flex;align-items:center;gap:6px;font-weight:600}" +
    ".so-kpi{display:flex;flex-direction:column;gap:6px;padding:10px 0;border-bottom:1px solid var(--line)}.so-kpi.ro{gap:2px}.so-kpi .row>*{flex:1 1 140px;min-width:0}.so-kpis>button{margin-top:10px}" +
    ".so-export{margin-top:6px;font-size:14px}.so-export summary{cursor:pointer;color:var(--muted)}.so-ex-row{display:flex;align-items:center;gap:6px;padding:3px 0}" +
    ".so-out-h{margin:12px 8px 2px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:700}.so-out{align-items:center}.so-phase{display:block;margin-bottom:2px;color:var(--pink-ink)}.so-stale{margin:6px 0}" +
    ".ew-tabs.four{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;overflow:hidden}.dela .ew-tabs.four .ew-tab{position:relative;justify-content:center;gap:3px;padding:8px 2px;font-size:13px;white-space:nowrap;min-width:0;overflow:hidden}.ew-tabs.four .ew-count{font-size:10px;line-height:15px;min-width:15px;padding:0 4px;text-align:center}.ew-tab-s{display:none}.ew-tabs.short .ew-tab-s{display:inline}.ew-tabs.short .ew-tab.has-s .ew-tab-f{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}" +
    // Stacey 2026-12-13 (F8): the "AI review" tab reads in bands. Each heading is a tinted band across the panel, the
    // kinds of finding carry their own soft tint, a finding is one line with a dot for its kind, and beside the
    // document the tab is one scroll area with no box inside the card.
    ".dela .rv-card .rv-h,.dela .rv-card .rv-g,.dela .ew-askbody #ew-waiting-h{display:block;box-sizing:border-box;width:100%;background:var(--soft);color:var(--ink);font-size:13px;font-weight:700;line-height:1.35;padding:8px 10px;margin:18px 0 10px;border-radius:6px}.dela .rv-card>.rv-h:first-child,.dela .ew-askbody #ew-waiting-h{margin-top:0}.dela .rv-card summary.rv-h{display:list-item;list-style-position:inside;cursor:pointer;margin:18px 0 0}.dela .rv-card .rv-sec[open] summary.rv-h{margin-bottom:10px}.dela .rv-card .rv-sec,.dela .rv-card .rv-result{border-top:0;margin-top:0;padding-top:0}" +
    ".dela .rv-card .rv-group[data-kind=blocking] .rv-g{background:#fde8e6;color:#8a1c13}.dela .rv-card .rv-group[data-kind=important] .rv-g{background:#fdf0d3;color:#6b4300}.dela .rv-card .rv-group[data-kind=verify] .rv-g{background:#e4effc;color:#17487f}" +
    D.darkCss(".rv-card .rv-group[data-kind=blocking] .rv-g{background:#4a1f1d;color:#ffd0cb}.rv-card .rv-group[data-kind=important] .rv-g{background:#47360f;color:#ffe2a8}.rv-card .rv-group[data-kind=verify] .rv-g{background:#16304d;color:#b9daff}") +
    ".dela .rv-card .rv-sum{font-size:14px;line-height:1.5;margin:8px 0 0}.dela .rv-card .rv-sum.clamp{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3;overflow:hidden}.dela .rv-card .rv-sum-more{margin:2px 0 0;padding:0;font-size:13px;min-height:0}" +
    ".rv-card .rv-counts{grid-template-columns:repeat(4,minmax(min-content,1fr));gap:4px;align-items:stretch;margin:0 0 6px}.rv-card .rv-ct{font-size:12px;line-height:1.2;padding:6px 1px;justify-content:flex-start;overflow-wrap:normal;word-break:normal;hyphens:none}.rv-card .rv-ct b{font-size:1.1rem}" +
    ".rv-card .rv-item{padding:12px 0}.dela .rv-card .rv-top{align-items:center;gap:6px}.rv-dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--muted)}.rv-dot[data-kind=blocking]{background:#c62828}.rv-dot[data-kind=important]{background:#c77800}.rv-dot[data-kind=verify]{background:#1a6fc9}.rv-card .rv-tt{flex:1 1 auto}.rv-card .rv-t{font-size:14px;font-weight:700;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rv-card .rv-item:not(.open) .rv-in{display:none}.rv-card .rv-item.open .rv-t{white-space:normal}.dela .rv-card .rv-work{margin:8px 0 0 28px}.rv-card .rv-more{padding-left:28px}" +
    ".rv-card .rv-lab{font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--muted);margin-bottom:4px}" +
    D.darkCss(".rv-dot[data-kind=blocking]{background:#ff8a80}.rv-dot[data-kind=important]{background:#ffc35c}.rv-dot[data-kind=verify]{background:#7fbcff}") +
    // Stacey 2026-12-13 (F9): "How Dela AI reviews this document": each setting is a row with its name, what it does, and its control
    ".rv-set{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:start;padding:10px 0;border-top:1px solid var(--line)}.rv-sec summary+.rv-set{border-top:0;padding-top:0}.ew-askbody .rv-set{grid-template-columns:minmax(0,1fr)}.dela .rv-set-name{display:block;font-size:14px;font-weight:700;margin:0;color:var(--ink)}.dela .rv-set-say{margin:2px 0 0}.dela .rv-set-warn{grid-column:1/-1;margin:0;color:#7a4a00;font-weight:600}.dela .rv-set-ctl select{margin:0;max-width:100%}.rv-set .rv-auto-l{margin:0;font-weight:700;font-size:14px}.rv-set-run{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--line)}" +
    ".dela input.rv-sw{-webkit-appearance:none;appearance:none;flex:none;position:relative;width:38px;height:22px;min-height:0;margin:0;padding:0;border:1px solid var(--muted);border-radius:999px;background:var(--soft);cursor:pointer;transition:background .15s}.dela input.rv-sw::after{content:\"\";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--muted);transition:left .15s}.dela input.rv-sw:checked{background:var(--pink-ink);border-color:var(--pink-ink)}.dela input.rv-sw:checked::after{left:18px;background:var(--card)}.dela input.rv-sw:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}.dela input.rv-sw:disabled{opacity:.6}" +
    D.darkCss(".rv-set-warn{color:#ffcf70}") +
    ".dela.nl .ew-askbody .card.rv-card{border:0;border-radius:0;padding:0;background:transparent;box-shadow:none;overflow:visible;max-height:none}" +
    // Stacey 2026-12-13 (F1): the formatting bar above the document, at rest and in use, is one set of four groups.
    // A group stays whole on its row, the line between two groups is not drawn at the start of a row, and "Undo" and
    // "Redo" stand at the right end.
    ".ew-toolbar.groups{display:block}.dela.nl .ew-toolbar.groups .ew-fb{display:block;width:100%;max-width:100%;min-width:0;clip-path:inset(-6px -6px -6px -3px)}.dela.nl .ew-toolbar.groups.has-fmt .ew-fb.rest{display:none}" +
    ".dela.nl .ew-toolbar .ew-fb .dp-fmt-groups,.dela.nl .ew-toolbar .ew-fb .dp-fmt-srow,.dela.nl .ew-toolbar .ew-fb .dp-fmt-trow{display:flex;flex-wrap:wrap;align-items:center;gap:2px 0;margin-left:-13px;max-width:none;min-width:0}.dela.nl .ew-toolbar .ew-fb .dp-fmt-g{display:inline-flex;flex-wrap:nowrap;align-items:center;gap:2px;position:relative;padding-left:13px;flex:0 0 auto}.dela.nl .ew-toolbar .ew-fb .dp-fmt-g::before{content:\"\";position:absolute;left:6px;top:50%;width:1px;height:18px;margin-top:-9px;background:var(--line)}.dela.nl .ew-toolbar .ew-fb .dp-fmt-g.end{margin-left:auto}.dela.nl .ew-toolbar .ew-fb .dp-fmt-g.end::before{display:none}.dela.nl .ew-toolbar .ew-fb .dp-fmt-trow .small{padding:0 4px 0 0}" +
    ".dela.nl .ew-toolbar .ew-fb button.dp-fmt-b{background:transparent;border:1px solid transparent;border-radius:7px;min-width:34px;min-height:32px;margin:0;padding:2px 9px;color:var(--ink);font:inherit;font-weight:600;font-size:14px;font-style:normal;text-decoration:none;box-shadow:none;white-space:nowrap;cursor:pointer}.dela.nl .ew-toolbar .ew-fb button.dp-fmt-b:hover,.dela.nl .ew-toolbar .ew-fb button.dp-fmt-b:focus-visible{background:var(--soft);border-color:var(--line)}.dela.nl .ew-toolbar .ew-fb button.dp-fmt-b.b{font-weight:800}.dela.nl .ew-toolbar .ew-fb button.dp-fmt-b.i{font-style:italic;font-family:Georgia,serif}.dela.nl .ew-toolbar .ew-fb button.dp-fmt-b.u{text-decoration:underline}.dela.nl .ew-toolbar .ew-fb button.dp-fmt-b.on{background:var(--pink-ink);color:#fff}.dela.nl .ew-toolbar .ew-fb button.dp-fmt-b[aria-disabled=true]{color:var(--muted)}.dela.nl .ew-toolbar .ew-fb button.dp-fmt-b[aria-pressed=true]{border-color:var(--pink-ink);color:var(--pink-ink)}.dela.nl .ew-grid.narrow .ew-toolbar .ew-fb button.dp-fmt-b{min-height:36px}.dela.nl .ew-grid.phone .ew-toolbar .ew-fb button.dp-fmt-b{padding:2px 7px}" +
    ".dg-more{margin-top:16px;padding-top:12px;border-top:1px solid var(--line)}.dg-more>summary{font-weight:700;font-size:14px;cursor:pointer;color:var(--ink)}.dg-others{display:flex;flex-direction:column;gap:12px;margin-top:10px}" +
    ".dp-page .role-pill.ro{background:var(--soft);font-weight:500;padding:3px 12px}.dp-dec-row .role-pick select,.dp-details .role-pick select{width:100%;max-width:340px}.dp-details .role-pick{display:flex}.dp-details>*:has(.role-pick-box:not(:empty)){grid-column:1 / -1}.dela .dp-starts{margin:6px 0 0;font-size:13px;color:var(--muted)}.dela .dp-uses{margin:6px 0 0;font-size:13.5px;color:var(--muted);overflow-wrap:anywhere}.dp-uses a,.dp-usesf a{color:var(--pink-ink);text-decoration:underline;overflow-wrap:anywhere}.dp-uses-doc.gone{display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap}.dp-usesf{display:flex;gap:6px 12px;align-items:center;flex-wrap:wrap;min-width:0}.dp-usesf .dk{flex:1 1 100%;min-width:0}.dp-fills{margin:6px 0 0;flex:1 1 100%;min-width:0}.dp-fills:empty{display:none}.dp-fill{display:flex;gap:4px 10px;align-items:baseline;flex-wrap:wrap}.dp-fill-t{font-size:13px;color:var(--muted);overflow-wrap:anywhere;min-width:0}.dela .dp-fill .dp-fill-b{font-size:13px;margin:0;min-height:24px;text-align:left}.dp-list li>.dp-fills{margin:2px 0 4px}.dl-sug{margin-top:14px;padding-top:12px;border-top:1px dashed var(--line)}.dl-sug-say{margin:8px 0 0}.dl-sug-row .dl-sug-why{flex:1 1 200px}.dp-starts a{color:var(--pink-ink);text-decoration:underline}" +
    D.darkCss(".dp-add.dp-add-ai{background:transparent;color:var(--pink-ink);border-color:transparent}.dp-add.dp-add-ai:hover,.dp-add.dp-add-ai:focus-visible,.dp-add.dp-add-ai.end{border-color:var(--pink-ink)}") +
    ".dp-helper{margin-top:8px}.dp-imgsec{margin-top:10px}.dp-page .img-drop{outline:3px dashed var(--pink-ink);outline-offset:4px;border-radius:12px}" +
    ".dp-steps{display:flex;flex-direction:column}.dp-step{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border:1px solid transparent;border-radius:12px;position:relative}.dp-page:not(.ro) .dp-step:hover,.dp-step:focus-within{border-color:var(--line);background:rgba(11,18,32,.015)}.dp-step.attorney{border-left:4px solid var(--bad)}" +
    ".dp-step.dragging{opacity:.45}.dp-step.drop-before{box-shadow:0 -3px 0 0 var(--pink-ink)}.dp-step.drop-after{box-shadow:0 3px 0 0 var(--pink-ink)}" +
    ".dp-step-n{display:flex;align-items:center;gap:2px;flex:none;padding-top:2px}.dp-num{width:30px;height:30px;border-radius:50%;background:var(--pink);color:var(--pink-ink);font-weight:800;display:flex;align-items:center;justify-content:center;font-size:15px}" +
    ".dela .dp-handle{background:transparent;border:0;padding:4px 2px;min-height:30px;cursor:grab;color:var(--muted);opacity:.35;border-radius:6px}.dp-step:hover .dp-handle,.dp-step:focus-within .dp-handle,.dela .dp-handle:focus-visible{opacity:1}.dela .dp-handle .ic{width:16px;height:16px}.dp-page.ro .dp-step-n{padding-left:20px}" +
    ".dp-step-b{flex:1;min-width:0}.dp-step-text{font-size:16px}.dp-stage{font-weight:800}.dp-tags{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px}.dp-tags:empty{display:none}.dp-tag{font-size:12.5px;background:var(--soft);border:1px solid var(--line);border-radius:999px;padding:2px 10px;color:var(--ink);overflow-wrap:anywhere}" +
    // Step 119h (S): a step's top line holds its text and, at the right end, one quiet toolbar
    ".dp-step-top{display:flex;gap:8px;align-items:flex-start}.dp-step-main{flex:1;min-width:0}.dp-tools{display:flex;gap:2px;align-items:center;flex:none;opacity:0;transition:opacity .12s}.dp-step:hover .dp-tools,.dp-step:focus-within .dp-tools,.dp-step.dp-open .dp-tools,.dp-step.dp-menu-on .dp-tools{opacity:1}@media (hover:none){.dp-tools,.dela .dp-handle{opacity:1}}" +
    ".dela .dp-tb{background:transparent;border:0;box-shadow:none;border-radius:8px;min-width:32px;min-height:32px;padding:4px 8px;color:var(--muted);font:inherit;font-size:13px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:2px;cursor:pointer}.dela .dp-tb:hover,.dela .dp-tb[aria-expanded=true]{background:var(--soft);color:var(--ink)}.dela .dp-tb svg.ic,.dela .dp-basis-ok svg.ic{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}.dp-det-a{display:inline-flex;transition:transform .12s}.dp-det[aria-expanded=true] .dp-det-a{transform:rotate(180deg)}" +
    ".dp-menu-box{position:relative;display:inline-flex}.dp-step.dp-menu-on,.dp-dec.dp-menu-on{z-index:6}.dp-dec{position:relative}.dp-menu{position:absolute;right:0;top:calc(100% + 4px);z-index:20;min-width:180px;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.14);padding:6px;display:flex;flex-direction:column}.dela .dp-menu-i{background:none;border:0;box-shadow:none;text-align:left;padding:8px 10px;border-radius:8px;font:inherit;font-size:14px;font-weight:400;cursor:pointer;min-height:0;color:var(--ink);white-space:nowrap}.dela .dp-menu-i:hover,.dela .dp-menu-i:focus-visible{background:var(--soft)}.dela .dp-menu-i.bad{color:var(--bad)}.dela .dp-menu-i:disabled{opacity:.45;cursor:not-allowed;background:none}" +
    // The line at the bottom of a step: a question with its buttons, or a small grey tick
    ".dp-basis{display:flex;gap:6px 10px;flex-wrap:wrap;align-items:center;margin-top:8px;font-size:13.5px}.dp-basis:empty{display:none}.dp-fills-out:empty{display:none}.dela .dp-basis .dp-ask-b{background:transparent;border:0;box-shadow:none;padding:2px 6px 2px 2px;margin:0 0 0 -2px;min-height:26px;border-radius:8px;font:inherit;font-size:12.5px;font-weight:500;color:var(--muted);display:inline-flex;align-items:center;gap:6px;cursor:pointer;text-align:left}.dela .dp-ask-b:hover,.dela .dp-ask-b[aria-expanded=true]{color:var(--ink)}.dela .dp-ask-b:hover{background:var(--soft)}" +
    ".dp-ask-i{flex:none;width:16px;height:16px;border-radius:50%;background:#fff3d6;border:1px solid #e8c97a;color:#7a4f00;font-size:11px;font-weight:800;line-height:14px;text-align:center;box-sizing:border-box}.dp-ask-a{display:inline-flex;transition:transform .12s}.dela .dp-ask-a svg.ic{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.dp-ask-b[aria-expanded=true] .dp-ask-a{transform:rotate(180deg)}" +
    ".dp-ask-box{flex:1 1 100%;min-width:0;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:var(--soft)}.dela .dp-ask-box .dp-basis-t{margin:0 0 6px;font-weight:600;color:var(--ink)}.dp-ask-row{display:flex;gap:6px 12px;flex-wrap:wrap;align-items:center}.dela .dp-ask-row .gc-link{margin:0;padding:3px 2px;text-align:left}.dp-ask-box .dp-fills{margin:8px 0 0;padding-top:8px;border-top:1px dashed var(--line)}.dela .dp-ask-box .dp-fill .dp-fill-b{padding:3px 2px}" +
    D.darkCss(".dp-ask-i{background:#493221;border-color:#7a5a2e;color:#ffcd90}") +
    ".dp-basis-ok{display:inline-flex;gap:4px;align-items:center;color:var(--muted);font-size:12.5px}.dela .dp-basis-ok svg.ic{width:13px;height:13px}.dela .dp-basis button{min-height:30px;padding:3px 10px;font-size:13px}.dela .dp-basis .dp-change{padding:3px 2px}" +
    "@container (max-width:380px){.dp-step-top{flex-direction:column;gap:0}.dp-tools{opacity:1;align-self:flex-end;order:-1}.dp-page .dp-details{grid-template-columns:minmax(0,1fr)}.dp-page .dp-dec-row{grid-template-columns:minmax(0,1fr);gap:2px}}" +
    // The three-column page on a laptop leaves the document a narrower column than a phone has, so the phone and tablet layouts stack by their own class, not by width.
    ".ew-grid.narrow .dp-step-top{flex-direction:column;gap:0}.ew-grid.narrow .dp-tools{opacity:1;align-self:flex-end;order:-1}.ew-grid.narrow .dp-page .dp-details{grid-template-columns:minmax(0,1fr)}.ew-grid.narrow .dp-page .dp-dec-row{grid-template-columns:minmax(0,1fr);gap:2px}" +
    // Step 119h (V): each decision is its own card
    ".dp-decs{display:flex;flex-direction:column;gap:12px}.dp-dec{border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:var(--card)}.dp-dec-top{display:flex;gap:8px;align-items:center;min-height:32px}.dp-dec-n{font-weight:800;font-size:14px;color:var(--muted);margin-right:auto}.dp-dec-rows{display:flex;flex-direction:column;gap:6px;margin-top:4px}.dp-dec-row{display:grid;grid-template-columns:96px minmax(0,1fr);gap:10px;align-items:baseline}.dp-dec-l{font-weight:700;font-size:14px;color:var(--muted)}.dela .dp-dec-role{width:100%;max-width:340px}" +
    ".dp-dec-ck{display:flex;gap:8px;align-items:center;font-weight:400;font-size:14px;margin:10px 0 0;padding-top:10px;border-top:1px solid var(--line)}.dela .dp-decs .dp-row-add{align-self:flex-start;margin-top:0}.dp-page.ro .dp-dec{padding:8px 14px 10px}.dp-page.ro .dp-dec-top{min-height:0}.dela .dp-dec-read{margin:2px 0 0}" +
    ".dela .dp-ic{background:transparent;border:1px solid var(--line);border-radius:8px;min-width:32px;min-height:32px;padding:2px 8px;color:var(--ink);font-weight:700}.dela .dp-ic.sure{border-color:var(--bad);color:var(--bad)}.dela .dp-ic[disabled]{opacity:.35}" +
    ".dp-details{margin-top:10px;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--soft);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px 14px;align-items:start}.dp-details>.wide{grid-column:1 / -1}.dp-details>*{margin:0;min-width:0}.dela .dp-details select{width:100%}.dp-details-ck{display:flex;gap:6px 18px;flex-wrap:wrap}" +
    ".dela .dp-add{align-self:center;background:transparent;border:1px dashed transparent;color:var(--pink-ink);font-weight:700;font-size:12px;min-height:0;height:16px;line-height:14px;margin:-2px 0;padding:0 12px;border-radius:999px;opacity:0;transition:opacity .12s}.dp-steps:hover .dp-add,.dela .dp-add:focus-visible,.dela .dp-add.end{opacity:1}.dela .dp-add:hover,.dela .dp-add:focus-visible,.dela .dp-add.end{border-color:var(--pink-ink)}.dela .dp-add.end{min-height:40px;height:auto;line-height:1.3;margin:8px 0 0;align-self:flex-start;padding:6px 16px;font-size:14px}@media (hover:none){.dela .dp-add{opacity:1}}" +
    ".dela .img-move{font-size:12px;min-height:28px;padding:2px 6px;border-radius:8px;max-width:130px}" +
    // Step 126: the swimlane chart on a Workflow document. The drawing stays white in Dark, like a picture.
    ".sl-head{display:flex;align-items:flex-end;gap:10px;border-bottom:2px solid var(--line);padding-bottom:6px;margin:0 0 8px}.dela.nl .dp-page .sl-head h2.dp-h,.sl-head .dp-h,.sl-head .doc-h{border-bottom:0;margin:0;padding:0}.sl-sum{flex:1;font-weight:400}" +
    ".dela .sl-tog{padding:4px 10px;font-size:13px}.sl-chev{display:inline-block;transition:transform .15s}.sl-closed .sl-chev{transform:rotate(-90deg)}.sl-closed .sl-head{margin-bottom:0}" +
    ".sl-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 0}.sl-sep{width:1px;height:24px;background:var(--line);margin:0 4px}.dela .sl-b{padding:5px 11px;font-size:13.5px;border-radius:9px;border:1px solid var(--line)}.dela button.sl-b.ghost{color:var(--pink-ink)}" +
    ".dela .sl-b[aria-pressed=true]{background:var(--pink-ink);border-color:var(--pink-ink);color:var(--card)}.dela .sl-b.sl-ai{border-color:var(--brand)}" +
    ".sl-canvas:focus{outline:none}.sl-canvas{position:relative;border:1px solid var(--line);border-radius:12px;overflow:auto;background:#fff;max-width:100%}.sl-svg{display:block;user-select:none;-webkit-user-select:none;touch-action:none}.sl-box{cursor:grab}.sl-box:focus{outline:none}.sl-box:focus-visible rect,.sl-box:focus-visible path{stroke:#2563eb;stroke-width:3}.sl-hdr:focus-visible rect{stroke:#2563eb;stroke-width:2}.sl-ed.ro .sl-box{cursor:default}" +
    ".dela .sl-inline{position:absolute;z-index:5;font:inherit;font-size:13px;padding:6px 8px;border:2px solid #2563eb;border-radius:8px;resize:none;background:#fff;color:#0f172a;min-height:0;box-sizing:border-box}" +
    ".sl-busy{position:absolute;inset:0;background:rgba(255,255,255,.78);display:flex;align-items:center;justify-content:center;font-weight:700;color:#8b2146;z-index:6}.sl-hint{margin:8px 2px 0}.sl-aslist{margin-top:8px}.sl-aslist summary,.sl-pics summary{cursor:pointer}.sl-made{display:flex;align-items:center;gap:6px;margin:0 0 6px}.sl-sec [hidden]{display:none}" +
    // Step 126e (Stacey's third check): the chart's full screen is a modal dialog in the browser's top layer; the chart takes the room the
    // tools and the chat leave. The "x" and an arrow's label have a bigger click area (in the page code).
    ".dela .sl-b.sl-fullb{margin-left:auto}.dela .sl-fulldlg .sl-fullsay{margin-left:auto;align-self:center;white-space:normal}.dela .sl-fulldlg .sl-fullsay+.sl-b.sl-fullb{margin-left:6px}.sl-fulldlg{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:var(--card);color:var(--ink);overflow:hidden;overscroll-behavior:contain}.sl-fulldlg::backdrop{background:rgba(15,23,42,.45)}" +
    ".sl-fulldlg .sl-ed{box-sizing:border-box;height:100%;display:flex;flex-direction:column;padding:12px 20px 14px;overflow:auto;overscroll-behavior:contain}.sl-fulldlg .sl-ed>*{flex:none}.sl-fulldlg .sl-canvas{flex:1 1 auto;min-height:220px;overscroll-behavior:contain}.sl-fulldlg .sl-msgs{max-height:120px}.sl-fulldlg .sl-chat{margin-top:8px;padding:8px 12px}.sl-fulldlg .sl-ed.ro .sl-robar{order:-1}" +
    ".sl-chat{margin-top:14px;border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:var(--soft)}.dela .sl-chat-h{margin:0 0 8px;font-size:15px}.sl-msgs{max-height:220px;overflow:auto;display:flex;flex-direction:column;gap:6px;margin-bottom:10px}.sl-msgs:empty{display:none}" +
    ".sl-msg{padding:7px 10px;border-radius:10px;font-size:14px;max-width:85%}.sl-msg.you{align-self:flex-end;background:var(--bluebg)}.sl-msg.ai{align-self:flex-start;background:var(--card);border:1px solid var(--line)}.sl-msg.bad{border-color:var(--bad)}.dela .sl-undo-this{margin-left:8px;font-size:12px;padding:2px 8px}" +
    ".sl-form{display:flex;gap:8px}.sl-form input{flex:1;min-width:0}.sl-cost-line{margin:6px 0 2px}.sl-pics{margin-top:14px}" +
    ".dw-2{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;align-items:start}@container (min-width:820px){.dw-2{grid-template-columns:minmax(0,2.2fr) minmax(250px,1fr)}}.dw-2>.card{margin:0}.dw-chat-card .composer{bottom:8px}.dw-fresh .composer{position:static}.dela.nl .dw-2 .dw-chat-card .composer{background:var(--card);padding-top:10px}" +
    ".dw-review{border:1px solid #e8c97a;background:#fff3d6;color:#4a3200;border-radius:12px;padding:12px 14px;margin-top:10px}.dw-review .hsub{color:inherit}" +
    // Step 74: the member's own tags and private note on a bookmark (blue, so they do not read as the freelancer's own pink tags)
    ".bm-note{border-top:1px solid var(--line);margin-top:12px;padding-top:10px;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}.bm-away .bm-note{border-top:0;margin-top:0;padding-top:0;margin-bottom:10px}.bm-tags{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.bm-note-text{flex:1 1 260px;margin:0;font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere}" +
    ".dela .bm-tag{min-height:0;padding:3px 10px;border-radius:999px;border:1px solid #b9d9f4;background:var(--bluebg);color:var(--ink);font-size:12px;font-weight:600}.bm-edit{flex:1 1 100%;display:grid;gap:8px}.bm-edit label,.bm-f{display:flex;flex-direction:column;gap:4px;font-size:13px;font-weight:600}.bm-edit input,.bm-edit textarea{width:100%}" +
    ".bm-filter-row{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}.bm-cats{display:contents}.bm-f{flex:1 1 170px}.bm-f select{width:100%}" +
    // Step 19: the Subscription page (four areas as tabs; on a phone the tabs become four equal buttons with short names)
    ".sub-tabs{display:flex;flex-wrap:wrap;gap:4px;margin:10px 0;border-bottom:1px solid var(--line)}.dela .sub-tabs button{background:transparent;border:0;border-bottom:3px solid transparent;border-radius:8px 8px 0 0;color:var(--muted);font-weight:700;padding:10px 14px;min-height:44px}" +
    ".dela .sub-tabs button[aria-selected=true]{color:var(--pink-ink);border-bottom-color:var(--pink-ink);background:var(--pink)}.dela .sub-tabs button:focus-visible,.dela .sub-cycle button:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}.st-short{display:none}" +
    ".sub-panel:focus-visible{outline:2px solid var(--pink-ink);outline-offset:4px}.sub-panel .card{margin:10px 0}.sub-hero{background:var(--sel)}.sub-eyebrow{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--pink-ink);margin:0 0 4px}" +
    ".sub-group{font-size:15px;margin:16px 0 4px;padding:8px 10px;background:var(--sel);border-radius:8px}.sub-line{padding:10px 0;border-top:1px solid var(--line)}.sub-group + .sub-line{border-top:0}" +
    ".sub-table{width:100%;border-collapse:collapse}.sub-table caption{text-align:left;padding:0 0 6px}.sub-table th,.sub-table td{text-align:left;padding:8px 10px;border-top:1px solid var(--line);vertical-align:top}.sub-table thead th{border-top:0;white-space:nowrap}.sub-table tbody th{font-weight:600}" +
    ".sub-cycle{display:inline-flex;border:1px solid var(--line);border-radius:999px;padding:3px;gap:2px;margin:6px 0}.dela .sub-cycle button{background:transparent;border:0;border-radius:999px;color:var(--ink);font-weight:700;padding:6px 16px;min-height:36px}.dela .sub-cycle button[aria-checked=true]{background:var(--brand);color:var(--brand-ink)}" +
    ".sub-here{font-weight:700;color:var(--pink-ink);margin:auto 0 0}.sub-plan button{align-self:flex-start;margin-top:auto;min-height:40px}" +
    "@media (max-width:720px){.sub-tabs{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid var(--line);border-radius:12px;padding:4px;gap:4px}.dela .sub-tabs button{border-radius:8px;border-bottom:0;padding:10px 2px;font-size:14px}.dela .sub-tabs button[aria-selected=true]{background:var(--brand);color:var(--brand-ink)}" +
    ".st-full{display:none}.st-short{display:inline}.sub-plan button,.subp .btn{width:100%;justify-content:center}.subp .tp-facts div{flex-direction:column;gap:2px}.subp .tp-facts dd{text-align:left}}" +
    // Step 20: the progress to match-ready on the Profile page
    ".ready-bar{height:14px;margin:12px 0 8px}.ready-what{margin:6px 0 4px}.ready-group{font-size:15px;margin:14px 0 2px}.ready-list{list-style:none;margin:0;padding:0}.ready-list .check{align-items:center}.ready-list .linkish{white-space:nowrap}" +
    ".sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
    // Step 22 (mockup 02): five filters in a row, the actions in a right-hand column of the card, the match-ready panel, DELA's accordion
    ".talent-cats{grid-template-columns:repeat(5,minmax(0,1fr));gap:0 10px;align-items:start}@media (max-width:1100px){.talent-cats{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:560px){.talent-cats{grid-template-columns:1fr}}" +
    ".talent-go2 button{min-height:44px}.talent-top{grid-template-columns:72px minmax(170px,240px) minmax(0,1fr) minmax(200px,240px)}.talent-card .talent-photo{width:72px;height:72px;font-size:26px}" +
    ".talent-top .talent-acts{flex-direction:column;flex-wrap:nowrap;align-items:stretch;gap:6px;margin:0;padding:0 0 0 18px;border-top:0;border-left:1px solid var(--line);align-self:stretch;justify-content:center}" +
    ".talent-top .talent-gig{flex:0 0 auto;flex-direction:column;align-items:stretch;gap:2px;padding-left:0;border-left:0}.talent-top .talent-gig select{width:100%}.talent-top .talent-acts button{width:100%;min-height:44px}" +
    "@media (max-width:980px){.talent-top{grid-template-columns:56px minmax(0,1fr);align-items:start}.talent-card .talent-photo{width:56px;height:56px;font-size:22px}.talent-top .talent-about,.talent-top .talent-acts{grid-column:1 / -1}.talent-top .talent-acts{border-left:0;padding:10px 0 0;border-top:1px solid var(--line)}.talent-rule{border-left:0;padding-left:0}}" +
    ".mr-wrap{position:relative;display:inline-block;margin:0 0 6px}.dela .mr-btn{background:transparent;border:0;color:var(--ink);font-weight:600;padding:6px 4px;min-height:32px;display:inline-flex;align-items:center;gap:8px;text-decoration:underline}" +
    ".mr-i{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:1.5px solid var(--muted);color:var(--muted);border-radius:50%;font-size:11px;font-weight:700;text-decoration:none}.dela .mr-btn:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}" +
    ".mr-panel{position:absolute;left:0;top:100%;z-index:40;width:min(320px,86vw);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px;box-shadow:0 4px 14px rgba(11,18,32,.1);font-size:14px;color:var(--ink)}.mr-list{margin:6px 0 0;padding:0;list-style:none}" +
    ".mr-list li{padding:3px 0 3px 24px;position:relative}.mr-list li:before{content:'✓';position:absolute;left:2px;color:#21613d;font-weight:700}@media (max-width:720px),(hover:none){.mr-wrap{display:block}.mr-panel{width:min(320px,calc(100vw - 32px))}}" +
    ".tp-head-grid{display:grid;grid-template-columns:auto minmax(0,1fr) minmax(240px,340px);gap:18px 26px;align-items:start}.tp-head .tp-meta{margin-top:12px;gap:10px 0;overflow:hidden}.tp-head .tp-meta>span:not(.badge),.tp-head .tp-meta>span:not(.badge):first-child{margin-left:-15px;padding:0 29px 0 14px;border-left:1px solid #b9d9f4}.tp-head .tp-photo{margin:4px}.tp-head-acts{display:flex;flex-direction:column;gap:10px}.tp-head-acts .tp-invite{margin:0;padding:0;border-top:0;flex-direction:column;align-items:stretch;gap:6px}" +
    ".tp-head-acts .talent-gig{flex:0 0 auto;flex-direction:column;align-items:stretch;gap:2px;padding-left:0;border-left:0}.tp-head-acts .talent-gig select{width:100%}.tp-head-acts button{min-height:44px}" +
    "@media (max-width:900px){.tp-head-grid{grid-template-columns:auto minmax(0,1fr);gap:14px 18px}.tp-head-acts{grid-column:1 / -1}.tp-head-acts .tp-top-acts{justify-content:flex-start}.tp-head-acts button{flex:1 1 auto}}" +
    // Stacey 2026-11-13: the ready-made pictures are see-through drawings, so every picture sits on the light pink of the initial circle
    "img.talent-photo,img.face,.av-opt img{background:#fbeef2}" +
    // Stacey 2026-11-13: the platform's colors changed (page #F5F5F7, text #0B1220, secondary text #475569, card border #DCE3EA,
    // card heading band #EAF1F8, changed the same day to the grey #E2E4E8, and #2B303C in the dark look); the menus keep the colors they had
    ".nl-side,.nl-bar,.nl-sheet{--ink:#1c2230;--muted:#5f6675;--line:#e6e7ec}" +
    ".dela .card.mt-card{padding:0;overflow:hidden}.mt-head{background:var(--head);color:var(--ink);padding:14px 20px;align-items:center;gap:10px}.mt-head h2{font-size:18px}.mt-body{padding:16px 20px 18px}.dela.nl .mt-head{padding:12px 16px}.dela.nl .mt-body{padding:14px 16px}" +
    // Step 29 (Stacey's review of 2026-11-13): the Filters panel, two-line summaries, and the action cost on the DELA bar
    ".talent-filters{border-top:1px solid var(--line);margin-top:10px;padding-top:10px}.talent-filters[hidden]{display:none}.dela .talent-go2 .talent-clear{min-height:44px}" +
    // Fix (ChatGPT check 4, 2026-11-17): a closed menu showed its empty white panel behind the button, and the button
    // was filled dark red. A closed menu shows nothing, and the button looks like the outlined buttons beside it.
    ".dela details.dmenu:not([open])>.menu-panel{display:none}.dela details.dmenu>summary.btn{background:var(--card);color:var(--brand);border:1.5px solid var(--line);border-radius:8px;padding:8px 14px;font-size:14px;font-weight:700}" +
    ".dela details.dmenu>summary.btn:hover{border-color:var(--brand)}.dela details.dmenu>summary.btn:focus-visible{outline:3px solid #0d83dd;outline-offset:2px}.dela details.dmenu{border:0;background:transparent;box-shadow:none;padding:0;margin:0}" +
    // Fix (Stacey's screenshot, 2026-11-17): an open menu lay under the "⋯" button of the row below it. The open menu
    // as a whole is lifted above the rows after it (the panel's own layer does not reach out of the menu in new browsers).
    // Fix (2026-11-17): these menus are "dmenu". They were "menu", the class of the older account menu, and took its
    // width (220 pixels), its box and its place, which is what drew a white box behind each button.
    ".dela details.dmenu[open]{z-index:30}" +
    ".dela details.dmenu{position:relative;display:inline-block}.dela details.dmenu>summary{list-style:none;cursor:pointer;display:inline-flex;align-items:center;min-height:40px}.dela details.dmenu>summary::-webkit-details-marker{display:none}" +
    ".menu-panel{position:absolute;z-index:5;left:0;top:calc(100% + 4px);min-width:230px;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(11,18,32,.14);padding:6px;display:flex;flex-direction:column;gap:2px}" +
    ".thread-acts details.dmenu .menu-panel{left:auto;right:0}.dela .menu-item{background:transparent;border:0;color:var(--ink);text-align:left;justify-content:flex-start;padding:10px 12px;min-height:44px;border-radius:8px;font-weight:600;width:100%;white-space:normal}.dela .menu-item:hover,.dela .menu-item:focus-visible{background:var(--soft)}" +
    ".ai-suggest{margin-top:10px;border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:var(--sel)}.ai-suggest[hidden]{display:none}.thread-head h1{overflow-wrap:anywhere}" +
    ".msg-day{display:flex;align-items:center;gap:10px;margin:10px 0;color:var(--muted);font-size:12px}.msg-day::before,.msg-day::after{content:'';flex:1 1 auto;border-top:1px solid var(--line)}" +
    // Stacey 2026-11-17: no pink behind unread rows. Every row is the card color (white in the light look, the dark card
    // in the dark look); unread is the blue dot and the bold title.
    // Step 32 (Stacey's second Inbox and messages mockups, 2026-11-17): a list with dividers and a quick preview; chat
    // bubbles as wide as their words; a compact removed line; the thread panel beside the conversation
    "@media (min-width:1000px){.inbox-cols.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start}.inbox-cols.two>.card{margin:12px 0}}@media (max-width:999.98px){.inbox-cols .inbox-pane{display:none}}.inbox-list{list-style:none;margin:0;padding:0}.inbox-list>li+li{border-top:1px solid var(--line)}" +
    ".dela .inbox-list .inbox-row{border:0;border-radius:8px;margin:2px 0;padding:12px 8px;background:transparent}.dela .inbox-list .inbox-row:hover{background:var(--soft)}.dela .inbox-list .inbox-row.sel{background:var(--sel)}.inbox-chev{flex:0 0 auto;color:var(--muted);font-size:22px;line-height:1}" +
    ".inbox-context{padding:10px 12px;border-radius:10px;margin:12px 0}.inbox-label{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:0 0 4px}.peek-msg{margin:8px 0}" +
    ".peek-bubble{display:inline-block;max-width:100%;padding:8px 12px;border-radius:12px;background:var(--bluebg);border:1px solid var(--line);overflow-wrap:anywhere;white-space:pre-wrap}" +
    ".dela .privacy-link{display:inline-flex;gap:6px;align-items:center;font-weight:700;min-height:44px}.notice-i.small-i{width:16px;height:16px;line-height:12px;font-size:11px;border-width:1.5px;margin:0}" +
    ".thread-cols.replying{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(280px,1fr);gap:16px;align-items:start}.thread-cols.replying>.thread-side{margin:12px 0}.dela .thread-back{display:none}" +
    "@media (max-width:999px){.thread-cols.replying{display:block}.thread-cols.replying .thread-main{display:none}.dela .thread-back{display:inline-flex}}" +
    ".msg-wrap{display:flex;flex-direction:column;align-items:flex-start;margin:10px 0}.msg-wrap.mine{align-items:flex-end}.msg-wrap .msg{max-width:min(560px,85%);width:fit-content;margin:0;padding:8px 12px;border-radius:14px}" +
    ".msg-wrap.picked .msg{outline:2px solid #0d83dd;outline-offset:2px}.msg-meta{margin-top:3px}.msg-acts{margin-top:2px}.dela .msg-acts details.dmenu>summary.btn{min-height:32px;padding:2px 10px}.msg-wrap.mine .menu-panel{left:auto;right:0}" +
    ".msg-gone{text-align:center;margin:10px 0}.msg-gone-pill{display:inline-block;font-size:13px;color:var(--muted);background:var(--soft);border:1px solid var(--line);border-radius:999px;padding:3px 12px}.dela .msg-file{margin-top:6px}" +
    ".thread-orig{background:var(--bluebg);border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:10px 0}.thread-empty{text-align:center;padding:28px 12px}.thread-reply-box{border-top:1px solid var(--line);padding-top:12px;margin-top:10px}" +
    // Stacey 2026-11-17: no section of a page has a pink background (menus keep theirs). A chosen row, a highlighted
    // panel and DELA's suggestion boxes are a neutral grey (--sel), so the small colored tags inside them (pink "Gig",
    // blue "Introduction") stay easy to tell apart. Small things keep their own color: tags, chips, badges, initials.
    // Step 31: the Notifications page and the panel from the bell (Stacey's mockup of 2026-11-17)
    ".notices-tabs{margin:12px 0}.dela .notices-tabs button{min-height:44px}.notice-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin:8px 0;min-height:60px}" +
    ".item-picked{outline:3px solid var(--pink);outline-offset:4px;border-radius:8px}.notice-click{cursor:pointer}.notice-click:hover .notice-title,li.notice-click:hover strong{text-decoration:underline}" +
    ".notice-row input[type=checkbox]{width:18px;height:18px;flex:0 0 auto}.notice-dot{flex:0 0 auto;width:10px;height:10px;border-radius:50%}.notice-dot.on{background:#0d6fd6}" +
    ".notice-main{flex:1 1 240px;min-width:0;display:flex;flex-direction:column;gap:2px}.notice-title{font-weight:600;overflow-wrap:anywhere}.notice-row.unread .notice-title{font-weight:800}.notice-body{color:var(--muted);overflow-wrap:anywhere}.notice-row.unread .notice-body{color:var(--ink)}" +
    ".notice-tag{flex:0 0 auto;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:#eaf4ff;color:#0b4f8f}.notice-tag.action{background:#fdeceb;color:#8a1c16}.notice-tag.payments{background:var(--okbg);color:#1f5c3a}.notice-tag.disputes{background:#fff3d6;color:#6b4700}.notice-tag.dismissed{background:var(--soft);color:var(--muted)}" +
    ".notice-when{flex:0 0 auto;white-space:nowrap}.notice-row .menu-panel{left:auto;right:0}.notice-line{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:2px 0}" +
    // Step 30: the Inbox list and the conversation view (Stacey's mockups of 2026-11-17)
    ".inbox-search label{display:block;font-weight:700;margin:8px 0 4px}.inbox-tabs{margin:12px 0}.dela .inbox-tabs button{min-height:44px}" +
    ".dela .inbox-row{display:flex;gap:12px;align-items:center;width:100%;text-align:left;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:8px 0;min-height:64px;font-weight:400;white-space:normal;cursor:pointer}" +
    ".dela .inbox-row:hover{border-color:var(--pink-ink)}.dela .inbox-row:focus-visible{outline:3px solid #0d83dd;outline-offset:2px}" +
    ".inbox-dot{flex:0 0 auto;width:10px;height:10px;border-radius:50%}.inbox-dot.on{background:#0d6fd6}.inbox-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px}" +
    ".inbox-top{display:flex;flex-wrap:wrap;gap:0 10px;align-items:baseline}.inbox-name{flex:1 1 140px;min-width:0;font-weight:600;font-size:16px;overflow-wrap:anywhere}.inbox-row.unread .inbox-name{font-weight:800}.inbox-when{flex:0 0 auto;white-space:nowrap}" +
    ".inbox-about{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.inbox-kind{font-size:12px;font-weight:700;padding:2px 9px;border-radius:999px;background:var(--pink);color:var(--pink-ink);border:1px solid transparent}" +
    ".inbox-kind.intro{background:#eaf4ff;color:#0b4f8f}.inbox-title{font-size:14px;overflow-wrap:anywhere}.inbox-prev{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;color:var(--muted)}.inbox-row.unread .inbox-prev{color:var(--ink)}" +
    ".inbox-count{flex:0 0 auto;min-width:24px;height:24px;line-height:24px;text-align:center;border-radius:999px;background:var(--brand);color:#fff;font-size:12px;font-weight:700;padding:0 7px}" +
    ".talent-help-ico{font-size:22px;color:var(--pink-ink);line-height:1;flex:0 0 auto}.talent-cost-i{display:inline-block;width:15px;height:15px;line-height:13px;margin-left:6px;border:1px solid currentColor;border-radius:50%;font-size:11px;font-weight:700;text-align:center;font-style:normal}" +
    ".dela #talent-filters-btn{display:inline-flex;align-items:center;gap:8px}#talent-filters-btn .ic{width:18px;height:18px;flex:0 0 auto;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}" +
    ".talent-help-safe{display:flex;gap:8px;align-items:center}.talent-help-safe .ic{width:18px;height:18px;flex:0 0 auto;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}" +
    ".talent-sum{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.talent-facts{margin-top:6px}" +
    ".talent-help-btn .talent-cost{flex:0 0 auto}@media (max-width:560px){.dela .talent-help-btn{flex-wrap:wrap}.talent-help-btn .talent-cost{white-space:normal;border-radius:12px;order:3;flex:1 1 100%}}" +
    "@media (max-width:980px){.talent-card .talent-acts{flex-direction:row;flex-wrap:nowrap}.talent-card .talent-acts button{flex:1 1 0;width:auto}}" +
    ".talent-help-h{margin:0;font-size:inherit}.dela .talent-help-btn{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:transparent;border:0;color:var(--ink);padding:4px 0;min-height:44px}.dela .talent-help-btn:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}" +
    ".talent-cost{border:1px solid var(--line);border-radius:999px;padding:3px 10px;background:var(--card);white-space:nowrap}.dela .cat-chip button{min-width:24px;min-height:24px}" +
    ".fit-row .talent-photo{width:48px;height:48px;font-size:20px}" +
    ".client-card .client-photo{width:56px;height:56px;font-size:22px}.client-card .talent-ver{border-right:0;padding-right:0}.client-card h2{margin-top:0}" +
    ".firm-logo{width:44px;height:44px;object-fit:contain;border-radius:8px;border:1px solid var(--line);background:#fff}.firm-logo.big{width:72px;height:72px}.firm-logo.none{display:flex;align-items:center;justify-content:center;background:transparent;color:var(--ink);font-size:12px;border-style:dashed}" +
    ".tp-two{display:grid;grid-template-columns:minmax(0,2fr) minmax(220px,1fr);gap:14px;align-items:start}.tp-two .card{margin:0 0 12px}@media (max-width:860px){.tp-two{grid-template-columns:1fr}}" +
    ".tp-lines{margin:0;padding-left:18px}.tp-lines li{margin:6px 0}@media (max-width:720px){.tp-photo{width:56px;height:56px;font-size:22px}}" +
    ".cat-picked{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.cat-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 6px 4px 12px;border-radius:999px;background:var(--pink);border:1px solid var(--line);font-size:13px}" +
    ".cat-chip button{border:0;background:transparent;color:var(--ink);cursor:pointer;font-size:15px;line-height:1;padding:2px 6px;min-height:0}.cat-browse{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0 12px}.cat-browse select{width:100%}" +
    // Step 128: the freelancer's Services & skills section: one box per step, pill buttons, the picked ones filled
    ".pf-group-h{margin:18px 0 4px;font-size:15px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}.cat-step{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:10px 0;background:var(--card)}" +
    ".cat-step-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.cat-step-h h3{margin:0;font-size:15px}.cat-step>p.small{margin:4px 0 8px}.cat-pills{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}" +
    ".dela button.cat-pill{min-height:32px;padding:5px 12px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-size:13px;font-weight:500;cursor:pointer;line-height:1.2}" +
    ".dela button.cat-pill:hover{border-color:var(--brand)}.dela button.cat-pill.on{background:var(--brand);border-color:var(--brand);color:var(--brand-ink,#fff);font-weight:600}.dela .cat-pill .cat-more{color:var(--muted)}" +
    ".dela button.cat-pill.cat-top{min-height:38px;padding:7px 14px;font-size:14px}.cat-group{border-top:1px solid var(--line);padding:8px 0 2px;margin-top:6px}.cat-group-h{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}" +
    ".cat-switch{margin:8px 0 0}.cat-step.fold{padding:0}.cat-step.fold>summary{cursor:pointer;list-style:none;padding:12px 14px;border-radius:12px}.cat-step.fold>summary::-webkit-details-marker{display:none}" +
    ".cat-step.fold>summary::after{content:'';margin-left:auto;width:8px;height:8px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(45deg);flex:none}.cat-step.fold[open]>summary::after{transform:rotate(-135deg)}.cat-step.fold[open]>summary{border-bottom:1px solid var(--line);border-radius:12px 12px 0 0}" +
    ".cat-step.fold>:not(summary){margin-left:14px!important;margin-right:14px!important}.cat-step.fold>input,.cat-step.fold>textarea,.cat-step.fold>select{width:calc(100% - 28px)!important}.cat-step.fold>:last-child:not(summary){margin-bottom:12px}.fold-sum{flex-basis:100%;padding-left:30px;order:3}.cat-step.fold>summary::after{order:2}.fold-ic:empty{border-style:dashed}.fold-ic{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;font-size:13px;font-weight:700;flex:none;border:1px solid var(--line)}" +
    ".fold-ic.need{background:#b4232c;border-color:#b4232c;color:#fff}.fold-ic.done{background:#e8f5ec;border-color:#2e7d4f;color:#2e7d4f}.cat-step.fold.needs{border-color:#e7a6aa}.cat-chip.other{background:transparent;border-style:dashed}",
    ".sw-table thead th{background:var(--head,var(--pink));color:var(--ink)}.sw-band th{background:var(--head,var(--pink));color:var(--ink);padding:12px 10px;border-top:2px solid var(--line)}.sw-name{display:block;font-size:16px;font-weight:700}.sw-about{display:block;font-size:13px;font-weight:400;color:var(--muted);margin-top:2px}.sw-table tr[hidden]{display:none}",
    "table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--muted);font-weight:700}",
    ".scroll{overflow-x:auto}",
    // Stacey 2026-12-01: a long word, code or nested setting stretched admin tables past their card and pushed "Change" out of reach.
    // In the admin area a cell breaks anywhere it must, so every table fits its card and every button stays in view.
    "@media (max-width:640px){.dela-adm thead{display:none}.dela-adm table,.dela-adm tbody,.dela-adm tr,.dela-adm td{display:block;width:auto}.dela-adm tbody tr{padding:8px 0;border-bottom:1px solid var(--line)}.dela-adm td{border:0;padding:2px 0;min-width:0!important}.dela-adm td[data-label]:not([data-label=\"\"])::before{content:attr(data-label) \": \";font-weight:700;color:var(--muted)}}",
    ".dela-adm td{overflow-wrap:anywhere;min-width:4.5em}.dela-adm .set-tbl td:first-child{min-width:15em}.dela-adm td button{overflow-wrap:normal}.dela-adm td select,.dela-adm td .badge{overflow-wrap:normal;white-space:nowrap}",
    ".tabs{display:flex;gap:4px;padding:8px 16px;background:var(--card);border-bottom:1px solid var(--line);overflow-x:auto}.tabs button{background:transparent;color:var(--ink);border-color:transparent;font-weight:700;white-space:nowrap}.tabs button[aria-selected=true]{background:var(--pink);color:var(--pink-ink);border-color:transparent}",
    ".stat{font-size:28px;font-weight:800;line-height:1.1}",
    ".list{list-style:none;padding:0;margin:0}.list li{padding:12px 0;border-bottom:1px solid var(--line)}",
    ".work{display:flex;gap:14px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px 16px;margin:10px 0}",
    // On a narrow screen a long status label ("Signed: waiting for the first payment") wraps instead of running off the card
    "@media (max-width:640px){.work{flex-wrap:wrap}.badge{white-space:normal;max-width:100%}.row>*{min-width:0}input,select,textarea{max-width:100%;min-width:0}}",
    ".bell{position:relative;background:transparent;color:#fff;border-color:rgba(255,255,255,.45)}.bell b{position:absolute;top:-6px;right:-6px;background:#d23b62;color:#fff;border-radius:999px;font-size:11px;padding:1px 6px}",
    ".drawer{position:fixed;top:0;right:0;bottom:0;width:min(380px,calc(100% - 48px));background:var(--card);border-left:1px solid var(--line);z-index:2147483001;padding:16px;padding-top:max(16px,env(safe-area-inset-top));overflow:auto;-webkit-overflow-scrolling:touch;box-shadow:-8px 0 30px rgba(0,0,0,.15)}",
    ".dela-scrim{position:fixed;inset:0;background:rgba(15,18,30,.28);z-index:2147483000}",
    ".drawer-top{position:sticky;top:0;height:0;z-index:3;display:flex;justify-content:flex-end;align-items:flex-start;overflow:visible}",
    ".drawer-x{background:var(--card)!important;flex:none;margin-top:2px}",
    ".menu{position:absolute;right:12px;top:calc(100% + 6px);background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:16px;box-shadow:0 12px 30px rgba(0,0,0,.15);padding:8px;z-index:15;min-width:220px}.menu button,.menu a{display:flex;width:100%;background:transparent;color:var(--ink);border:0;border-radius:10px;padding:10px 12px;font-weight:600}.menu button:hover,.menu a:hover{background:var(--soft)}",
    ".nav{position:fixed;left:0;right:0;bottom:0;background:var(--card);border-top:1px solid var(--line);display:flex;justify-content:space-around;padding:6px 4px calc(6px + env(safe-area-inset-bottom));z-index:6}",
    // Every tab shares the width, so seven tabs fit a 290-pixel phone (Stacey's report 2026-11-06): long names wrap instead
    ".nav button{flex:1 1 0;min-width:0;background:transparent;border:0;color:var(--muted);flex-direction:column;gap:2px;font-size:13px;font-weight:600;padding:6px 2px;border-radius:12px;white-space:normal;line-height:1.15;text-align:center}@media (max-width:380px){.nav button{font-size:11px}.nav button i{font-size:18px}}.nav button i{font-style:normal;font-size:20px;line-height:1}.nav button[aria-current=page]{color:var(--brand)}",
    // More than seven tabs (a freelancer agency has nine): the bar scrolls sideways instead of squeezing the names together (UX review 2026-11-08)
    "@media (max-width:899px){.nav.many{overflow-x:auto;justify-content:flex-start}.nav.many button{flex:1 0 64px;min-width:64px}}",
    "@media (min-width:900px){.nav{position:static;justify-content:flex-start;gap:6px;border:0;background:transparent;padding:8px 16px;max-width:1040px;margin:0 auto}.nav button{flex:none;flex-direction:row;gap:8px;font-size:15px;padding:8px 14px}.nav button[aria-current=page]{background:var(--pink)}.dela{padding-bottom:48px}}",
    ".toast{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:10px 18px;border-radius:999px;z-index:30;font-weight:700;max-width:90%}.toast.bad{background:var(--bad);color:#fff}",
    ".check{display:flex;gap:10px;align-items:flex-start;padding:6px 0}.check i{width:18px;height:18px;border-radius:50%;border:2px solid #d5aebb;flex:none;margin-top:3px;font-style:normal;font-size:12px;line-height:14px;text-align:center;color:#fff}.check.done i{background:#2f7a4f;border-color:#2f7a4f}.check.done span{color:var(--muted)}",
    // Release Control
    ".envs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px}.envs>.card{margin:0}",
    ".kv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.kv div{background:var(--soft);border-radius:12px;padding:10px 12px}.kv b{display:block;font-size:18px;line-height:1.3;overflow-wrap:anywhere}",
    ".soft{background:var(--soft);border-radius:14px;padding:14px}",
    ".badge.bad{background:#fdeceb;color:#9b1c14;border-color:#f3b8b3}",
    ".steps{list-style:none;margin:14px 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}",
    ".steps li{border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:var(--soft);font-size:14px;font-weight:700;line-height:1.35}",
    ".steps li.done{background:var(--okbg);border-color:var(--okline)}.steps li.now{background:var(--sel);border:2px solid var(--brand)}",
    ".steps i{display:inline-flex;width:28px;height:28px;border-radius:50%;align-items:center;justify-content:center;font-style:normal;font-weight:800;background:var(--card);border:1px solid var(--line);margin-bottom:6px}",
    ".steps li.done i{background:var(--ok);color:#fff;border-color:var(--ok)}.steps li.now i{background:var(--brand);color:#fff;border-color:var(--brand)}",
    ".flow{border:1px solid #b9d9f4;background:var(--bluebg);border-radius:16px;padding:16px;margin-top:14px}.flow.strong{border:2px solid var(--brand);background:var(--sel)}",
    ".bar{height:10px;border-radius:999px;background:var(--line);overflow:hidden;margin:8px 0}.bar span{display:block;height:100%;background:var(--blue);transition:width .4s}",
    ".tick{width:24px;height:24px;border-radius:50%;flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;border:1px solid var(--line);background:var(--card)}",
    ".tick.ok{background:var(--ok);border-color:var(--ok);color:#fff}.tick.now{background:var(--blue);border-color:var(--blue);color:#fff}.tick.bad{background:var(--bad);border-color:var(--bad);color:#fff}",
    ".dot{width:12px;height:12px;border-radius:50%;flex:none;margin-top:6px;background:var(--muted)}.dot.k-push{background:var(--ok)}.dot.k-back{background:var(--blue)}.dot.k-security{background:var(--bad)}.dot.k-health{background:#d23b62}.dot.k-settings{background:var(--warn)}.dot.k-pause{background:var(--brand)}",
    ".pills{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.pills button{background:var(--card);color:var(--ink);border:1px solid var(--line)}.pills button[aria-pressed=true],.pills button[aria-selected=true]{background:var(--navy);color:#fff;border-color:var(--navy)}",
    "button.big{padding:14px 28px;font-size:17px;font-weight:800}",
    "button.tip{width:24px;height:24px;min-width:24px;padding:0;border-radius:50%;font-size:13px;font-weight:800;line-height:1;justify-content:center;background:var(--card);color:var(--blue);border:1.5px solid var(--blue);vertical-align:middle}button.tip[aria-expanded=true]{background:var(--blue);color:#fff}",
    ".helpbox{background:var(--bluebg);border:1px solid #b9d9f4;border-radius:12px;padding:10px 12px;margin:8px 0;font-size:14px;font-weight:400;line-height:1.5;color:var(--ink);text-transform:none;letter-spacing:0}.helpbox[hidden],.secbody[hidden]{display:none}",
    ".gd{margin-top:4px}.gd-sub{margin:0 0 12px}.gd-p{line-height:1.6;margin:12px 0}.gd-note{margin:14px 0}" +
    ".gd-toc{margin:6px 0 0;padding-left:22px;display:grid;gap:8px}.gd-toc li{line-height:1.4}.gd-toc .linkish{font-weight:700;margin-right:8px}" +
    ".linkish{background:none;border:0;padding:0;color:var(--brand);font:inherit;cursor:pointer;text-decoration:underline;text-underline-offset:3px}" +
    ".gd-terms{margin:8px 0;display:grid;gap:0}.gd-terms>div{display:grid;grid-template-columns:minmax(120px,190px) 1fr;gap:14px;padding:11px 0;border-top:1px solid var(--line)}.gd-terms>div:first-child{border-top:0}" +
    ".gd-terms dt{font-weight:700}.gd-terms dd{margin:0;line-height:1.55;color:var(--ink)}" +
    ".gd-steps{list-style:none;margin:12px 0;padding:0;display:grid;gap:10px}.gd-steps li{display:flex;gap:12px;align-items:flex-start;background:var(--soft);border-radius:14px;padding:12px 14px}" +
    ".gd-steps i,.gd-flow i{flex:none;width:28px;height:28px;border-radius:50%;background:var(--brand);color:#fff;font-style:normal;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center}" +
    ".gd-steps b{display:block;margin-bottom:2px}.gd-steps span{line-height:1.55}" +
    ".gd-link{display:block;margin-top:6px;font-weight:700}.gd-img{display:block;margin-top:10px;width:100%;max-width:340px;height:auto;border:1px solid var(--line,#d9dee5);border-radius:10px}" +
    ".gd-flow{list-style:none;margin:12px 0 16px;padding:0;display:flex;flex-wrap:wrap;gap:8px;align-items:center}.gd-flow li{display:flex;gap:8px;align-items:center;border:1px solid var(--line);border-radius:999px;padding:6px 14px 6px 6px;font-weight:700;font-size:14px;background:var(--card)}" +
    ".gd-flow li:last-child{background:var(--okbg);border-color:var(--okline)}" +
    ".gd-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;margin:12px 0}.gd-box{border-radius:14px;padding:14px 16px;border:1px solid var(--line);background:var(--soft)}" +
    ".gd-box.ok{background:var(--okbg);border-color:var(--okline)}.gd-box.live{background:var(--okbg);border-color:var(--okline)}.gd-box.stage{background:var(--bluebg);border-color:#b9d9f4}" +
    ".gd-box ul{margin:6px 0 0;padding-left:18px;display:grid;gap:6px;line-height:1.5}",
    // AI chat and files (Step 2a)
    ".chat{display:flex;flex-direction:column;gap:10px;margin:12px 0}.msg{max-width:min(720px,92%);padding:12px 14px;border-radius:18px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}" +
    ".msg.user{align-self:flex-end;background:var(--bluebg);color:var(--ink);border-bottom-right-radius:6px}.msg.assistant{align-self:flex-start;background:var(--card);border:1px solid var(--line);border-bottom-left-radius:6px}" +
    ".msg .src{display:block;margin-top:6px;font-size:12px;color:var(--muted);white-space:normal}" +
    ".composer{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:12px;box-shadow:var(--shadow)}@media (min-width:900px){.composer{position:sticky;bottom:12px}}" +
    ".composer textarea{width:100%;min-height:84px;resize:vertical;display:block}" +
    "button.mic{background:var(--card);color:var(--brand);border-color:var(--brand)}button.mic.on{background:var(--bad);border-color:var(--bad);color:#fff}" +
    ".chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.chips span{background:var(--soft);border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:13px;display:inline-flex;gap:6px;align-items:center}" +
    ".chips button{padding:0 6px;border:0;background:transparent;color:var(--muted);font-size:15px}" +
    ".problem{border:1px solid #f3b8b3;background:#fdeceb;color:var(--ink);border-radius:14px;padding:12px 14px;margin:10px 0}" +
    ".pick{max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:6px 10px;margin:8px 0}.pick label{font-weight:400;display:flex;gap:8px;align-items:center}" +
    ".badge.held{background:#fff3d6;color:#7a5200;border-color:#e8c97a}.badge.ready{background:#e3f3ea;color:#21613d;border-color:#b6dcc5}.badge.off{background:transparent;color:var(--muted);border-color:var(--line);font-weight:600}",
    // Team roles in the firm profile: one aligned row per role, whatever the length of its name (UI review 2026-11-08)
    ".role-row{display:grid;grid-template-columns:22px minmax(0,230px) minmax(0,190px) minmax(0,1fr);gap:8px;align-items:center;margin:4px 0}.role-row .role-extra{display:flex;gap:8px;align-items:center;flex-wrap:wrap;min-width:0}.role-row select{width:100%}@media (max-width:640px){.role-row{grid-template-columns:22px 1fr}.role-row select,.role-row .role-extra{grid-column:2}}",
    // The plain-language Library (step 8b Part B): two columns of cards on a computer, one on a phone, same order inside
    ".lib-head>.grow{flex:1 1 260px}.lib-search{margin:14px 0 10px}.lib-find{width:100%;font-size:17px;padding:12px 14px;border-radius:12px}" +
    ".lib-filters{display:flex;flex-direction:column;gap:8px;margin-bottom:6px}.lib-group h2{font-size:18px;margin:20px 0 8px}" +
    ".lib-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.lib-card{margin:0;display:flex;flex-direction:column;border-radius:16px}" +
    ".lib-card .lib-title{margin:0 0 6px;font-size:17px;line-height:1.3;overflow-wrap:anywhere}.dela .lib-card .lib-title .lib-open{font:inherit;color:inherit;text-align:left;background:none;border:0;padding:0;margin:0;cursor:pointer;min-height:0;border-radius:4px}.dela .lib-card .lib-title .lib-open:hover{text-decoration:underline}.lib-card .lib-purpose{margin:0 0 10px;color:var(--muted);font-size:14px;line-height:1.45}" +
    ".lib-card>.row:last-child{margin-top:auto !important;padding-top:10px}.lib-help{margin-top:16px}" +
    "@media (max-width:640px){.lib-filters .pills{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch}.lib-filters .pills>button{flex:0 0 auto}.lib-cards{grid-template-columns:1fr;gap:10px}.lib-card{padding:14px}.lib-head h1{font-size:24px}.lib-card .lib-title{font-size:16px}}",
    "@media (max-width:600px){h1{font-size:24px}.wrap{padding:12px}.card{padding:16px}.hero{padding:20px}.hero h2{font-size:26px}.brand span{font-size:11px;letter-spacing:.08em}.top{flex-wrap:nowrap;gap:6px;padding:10px 12px}.top .bell{padding:6px 10px;font-size:13px}.top .brand{flex:0 0 auto;gap:6px}.brand img{width:32px;height:32px}.top .badge{font-size:10px;padding:2px 6px;white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}.bell{padding:6px 10px}.gd-terms>div{grid-template-columns:1fr;gap:2px}}",
    // Step 15, the compact workspace (switch new_layout): everything here applies only while .dela has the class "nl".
    // Colors come from the same variables as the rest, so light and dark follow the Appearance choice.
    ".dela.nl{padding:0;font-size:15px;--shadow:none}.nl-frame{display:flex;min-height:70vh}.nl-side{display:none}.nl-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;padding-bottom:calc(84px + env(safe-area-inset-bottom))}" +
    ".dela.nl svg.ic{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}" +
    ".dela.nl .top{background:var(--card);color:var(--ink);border-bottom:1px solid var(--line);padding:0 8px 0 14px;min-height:52px;gap:6px;flex-wrap:nowrap}" +
    ".dela.nl .top .where{font-size:16px;font-weight:700;display:none}.dela.nl .top .brand span{color:var(--ink);font-size:13px;letter-spacing:.14em}.dela.nl .top .brand img{width:28px;height:28px}" +
    ".dela.nl .top .bell{background:transparent;border:1px solid transparent;color:var(--ink);border-radius:8px;min-width:44px;height:44px;padding:0 10px;display:inline-flex;align-items:center;justify-content:center;gap:8px;position:relative;font-size:14px;font-weight:600}" +
    ".dela.nl .top .bell:not(.icon){background:var(--pink);color:var(--pink-ink);border-color:var(--brand)}.dela.nl .top .bell:not(.icon):hover{filter:brightness(.94)}" +
    ".dela.nl .top .bell .lbl{display:none}.dela.nl .top .bell b{position:absolute;top:4px;right:2px;background:var(--brand);color:#fff}.dela.nl .avatar{background:var(--brand);flex:none}" +
    ".dela.nl .top .seg{border-color:var(--line)}.dela.nl .top .seg button{color:var(--ink)}.dela.nl .top .seg button[aria-pressed=true]{background:var(--pink);color:var(--pink-ink)}" +
    ".dela.nl .wrap{max-width:1120px;width:100%;margin:0;padding:14px 16px}.dela.nl h1{font-size:22px;margin:4px 0 10px}.dela.nl h2{font-size:17px;font-weight:700}" +
    ".dela.nl .card{border-radius:12px;padding:14px 16px;margin:12px 0;box-shadow:none}.dela.nl .soft{border-radius:10px}.dela.nl .notice.bad,.dela.nl .notice.ok{border-radius:10px}" +
    ".dela.nl button.blue,.dela.nl .btn.blue{background:var(--brand);border-color:var(--brand);color:var(--brand-ink)}" +
    ".dela.nl button.blue,.dela.nl button.ghost,.dela.nl .btn{border-radius:8px}.dela.nl button.ghost{border-color:var(--line)}.dela.nl button.ghost.danger{border-color:var(--bad)}" +
    ".dela.nl button:focus-visible,.dela.nl a:focus-visible,.dela.nl input:focus-visible,.dela.nl select:focus-visible,.dela.nl textarea:focus-visible{outline:2px solid var(--ink);outline-offset:2px}" +
    // The menu items, shared by the sidebar and the More sheet
    ".nl-item{display:flex;align-items:center;gap:12px;min-height:44px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:var(--muted);font:inherit;font-size:15px;font-weight:500;text-align:left;width:100%;position:relative;cursor:pointer}" +
    ".nl-item:hover{background:var(--soft);color:var(--ink)}.nl-item[aria-current=page]{background:var(--pink);color:var(--pink-ink);font-weight:700}" +
    ".nl-item[aria-current=page]::before{content:'';position:absolute;left:0;top:8px;bottom:8px;width:3px;border-radius:3px;background:var(--pink-ink)}" +
    ".nl-item .cnt{margin-left:auto;min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:var(--brand);color:#fff;font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center}" +
    ".nl-sep{height:1px;background:var(--line);margin:8px 6px;flex:none}.nl-grow{flex:1 1 auto}" +
    // Step 109: the month's DELA actions as a percentage (sidebar and the phone More menu); a ring when the sidebar is folded
    ".dela .nl-usage{flex-direction:column;align-items:stretch;justify-content:center;gap:0;height:auto;min-height:0;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink);flex:none;margin:6px 0 0}.dela .nl-usage[hidden]{display:none}" +
    ".nl-usage .u-top{display:flex;justify-content:space-between;gap:8px;font-size:13px;font-weight:700}.nl-usage .u-pct{font-variant-numeric:tabular-nums;white-space:nowrap}.nl-usage .bar{display:block;height:6px;margin:8px 0 6px}.nl-usage .bar span{background:var(--brand)}" +
    ".nl-usage .u-sub{font-size:12px;font-weight:500;color:var(--muted);font-variant-numeric:tabular-nums}.nl-usage .usage-ring{display:none;width:40px;height:40px;margin:0}.nl-usage .usage-mid b{font-size:11px;font-weight:700}.nl-usage .usage-mid span{display:none}" +
    // Step 143: the wait while Dela AI writes a document (card, menu line, corner pop-up)
    ".gen-card{margin:12px 0 0;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--card);max-width:540px;text-align:left}.gen-top{display:flex;align-items:center;gap:8px;font-size:15px}" +
    ".gen-spin{flex:none;width:14px;height:14px;border-radius:50%;border:2px solid var(--line);border-top-color:var(--brand);animation:genspin 1s linear infinite}@keyframes genspin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.gen-spin{animation:none}.gen-bar span{transition:none}}" +
    ".gen-card p{margin:0}.gen-card .gen-stage{margin:8px 0 6px;font-weight:600}.gen-bar{height:6px;border-radius:999px;background:var(--line);overflow:hidden}.gen-bar span{display:block;height:100%;background:var(--brand);border-radius:999px;transition:width 1s linear}.gen-card .gen-left{margin:6px 0 4px;font-variant-numeric:tabular-nums}" +
    ".dela .nl-gen{height:auto;min-height:0;padding:8px 12px;gap:10px;align-items:center;text-align:left;border:1px solid var(--line);border-radius:10px;margin:0 0 8px}.nl-gen[hidden]{display:none}.nl-gen .lbl{display:flex;flex-direction:column;min-width:0}.nl-gen .g-top{font-size:13px;font-weight:700}.nl-gen .g-sub{font-size:12px;font-weight:500;color:var(--muted);font-variant-numeric:tabular-nums}" +
    ".dela .nl-side.mini .nl-gen{width:44px;height:44px;padding:0;border:0;justify-content:center}.nl-side.mini .nl-gen .lbl{display:none}" +
    ".gen-pops{position:fixed;left:16px;bottom:calc(16px + var(--lift,0px));z-index:9990;display:flex;flex-direction:column;gap:8px;width:min(340px,calc(100vw - 32px))}@media (max-width:899px){.gen-pops{bottom:calc(84px + var(--lift,0px) + env(safe-area-inset-bottom))}}" +
    ".gen-pop{display:flex;gap:10px;align-items:flex-start;padding:12px 10px 12px 14px;background:var(--card);color:var(--ink);border:1px solid var(--line);border-left:4px solid var(--brand);border-radius:12px;box-shadow:0 8px 28px rgba(16,24,40,.22);font-size:14px}.gen-pop.bad{border-left-color:var(--bad)}.gen-pop-i{flex:none;color:var(--brand);margin-top:2px}.gen-pop.bad .gen-pop-i{color:var(--bad)}" +
    ".gen-pop-t{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 auto}.gen-pop-t .small{color:var(--muted);overflow-wrap:anywhere}.dela .gen-pop-go{align-self:flex-start;font-weight:700;margin-top:4px}.dela .gen-pop-x{flex:none;border:0;background:transparent;font-size:20px;line-height:1;width:28px;height:28px;min-height:0;padding:0;border-radius:8px;cursor:pointer;color:var(--muted)}" +
    ".nl-sheet .nl-usage{margin:0 0 4px}.nl-sheet .nl-usage .u-top{font-size:15px}.nl-sheet .nl-usage .u-sub{font-size:13px}" +
    ".nl-brand{display:flex;align-items:center;gap:10px;padding:4px 8px 14px}.nl-brand img{width:32px;height:32px;border-radius:50%}.nl-brand b{font-size:15px;letter-spacing:.14em}" +
    // Phones: five labeled items at the bottom; the fifth opens the More sheet
    ".nl-bar{position:fixed;left:0;right:0;bottom:var(--lift,0px);display:grid;grid-template-columns:repeat(5,minmax(0,1fr));background:var(--card);border-top:1px solid var(--line);padding-bottom:env(safe-area-inset-bottom);z-index:6}" +
    ".nl-bar button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;height:64px;padding:0 2px;border:0;border-radius:0;background:transparent;color:var(--muted);font:inherit;font-size:12px;font-weight:500;position:relative;cursor:pointer;min-width:0}" +
    ".nl-bar button[aria-current=page],.nl-bar button[aria-expanded=true]{color:var(--pink-ink);font-weight:700}" +
    ".nl-bar button[aria-current=page]::before,.nl-bar button[aria-expanded=true]::before{content:'';position:absolute;top:0;left:22%;right:22%;height:3px;border-radius:0 0 3px 3px;background:var(--pink-ink)}" +
    ".nl-bar button.hc-new::after{content:'';position:absolute;top:9px;left:calc(50% + 6px);width:9px;height:9px;border-radius:50%;background:var(--brand);border:2px solid var(--card)}.nl-sheet .hc-badge{margin-left:auto;flex:none}" +
    "@media (max-width:340px){.nl-bar button{font-size:11px}.dela.nl .top .brand span{display:none}}" +
    ".dela.nl.kb .nl-bar{display:none}.dela.nl.kb .nl-main{padding-bottom:16px}" +
    ".nl-scrim{position:fixed;inset:0;background:rgba(12,14,20,.55);z-index:2147483000}.dela.nl.sheet .nl-bar{z-index:2147483002}" +
    ".nl-sheet{position:fixed;left:0;right:0;bottom:calc(64px + var(--lift,0px) + env(safe-area-inset-bottom));background:var(--card);border:1px solid var(--line);border-bottom:0;border-radius:16px 16px 0 0;padding:8px 12px 12px;z-index:2147483001;max-height:calc(100% - 150px);max-height:calc(100dvh - 130px - env(safe-area-inset-bottom));overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:2px}" +
    ".nl-sheet .nl-item{min-height:48px;color:var(--ink);font-size:16px}.nl-grab{width:36px;height:4px;border-radius:2px;background:var(--line);align-self:center;margin:4px 0 8px}" +
    ".nl-sheethead{display:flex;align-items:center;gap:8px;padding:0 0 6px 12px}.nl-sheethead b{font-size:16px;flex:1 1 auto}.nl-x{width:44px;height:44px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);display:inline-flex;align-items:center;justify-content:center;padding:0;cursor:pointer}" +
    // Home in the compact workspace
    ".hcols{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-items:start}.hcols .card,.dela.nl .hcols .card{margin:0}.hstack{display:flex;flex-direction:column;gap:12px}" +
    // Step 33: Home as widgets in the member's order, and the Customize panel
    ".home-top{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap;margin-bottom:14px}.home-top h1,.dela.nl .home-top h1{margin:0 0 2px}.home-top p{margin:0}.home-top .ic{width:18px;height:18px}" +
    ".home-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-items:stretch}.home-grid>.card,.dela.nl .home-grid>.card{margin:0;min-width:0}.hw{display:flex;flex-direction:column}.hw-foot{margin-top:auto;padding-top:10px}.hw-quick{display:flex;flex-wrap:wrap;gap:8px}" +
    "@media (min-width:1000px){.home-grid.cols{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row;gap:20px;align-items:start}.home-grid.cols.mz{grid-auto-flow:row dense;grid-auto-rows:4px;row-gap:0;margin-bottom:-20px}.home-grid.cols.mz>.card:nth-child(odd){grid-column:1}.home-grid.cols.mz>.card:nth-child(even){grid-column:2}}.home-grid .hrow{flex-wrap:wrap}.home-grid .hrow .what{flex:1 1 200px}.home-fixed>.card,.dela.nl .home-fixed>.card{margin:0 0 16px}#home-profile-bottom>.card,.dela.nl #home-profile-bottom>.card{margin:16px 0 0}" +
    "@media (min-width:1000px){.home-grid .hstats{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (min-width:1400px){.home-grid .hstats{grid-template-columns:repeat(4,minmax(0,1fr))}}.dela .cz-btn{min-width:40px;min-height:40px;padding:4px 8px;justify-content:center}.dela .cz-rm{min-height:40px;padding:4px 12px}" +
    ".usage-row{display:flex;align-items:center;gap:20px 28px;flex-wrap:wrap}.usage-ring{position:relative;width:148px;height:148px;flex:none;margin:4px auto}.usage-ring svg{width:100%;height:100%;display:block}" +
    ".usage-mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15}.usage-mid b{font-size:28px;font-weight:800;color:var(--ink)}.usage-mid span{font-size:13px;color:var(--muted)}" +
    ".acct-row .hstatus{flex-direction:column;align-items:flex-start;gap:10px;border:0;padding:0;background:transparent}.acct-row .hstatus>.hsub{margin-left:0 !important}.acct-row .usage-ring{width:120px;height:120px}.acct-row .usage-mid b{font-size:24px}" +
    ".usage-side{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:14px}.usage-side .bar{margin:6px 0 0}" +
    ".hstats.two,.home-grid .hstats.two{grid-template-columns:repeat(2,minmax(0,1fr))}.hw-line{gap:4px 10px;flex-wrap:wrap;align-items:baseline}.dela select.hw-period{width:auto;min-height:36px;padding:4px 28px 4px 10px;font-size:14px}.hw-tip{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:var(--sel);border-radius:10px;padding:10px 12px;font-size:14px}" +
    ".hw-bars{list-style:none;margin:0;padding:0;display:flex;gap:8px;align-items:flex-end;height:96px}.hw-bars li{flex:1 1 0;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;min-width:0}.hw-bar{flex:1 1 auto;width:100%;max-width:40px;display:flex;align-items:flex-end;background:var(--soft);border-radius:6px 6px 0 0;overflow:hidden}.hw-bar i{display:block;width:100%;background:var(--blue);border-radius:6px 6px 0 0}.hw-bar-l{font-size:12px;color:var(--muted)}" +
    "@media (max-width:480px){.cz-row{flex-wrap:wrap}.cz-row .cz-name{flex:1 1 55%}.cz-row.avail{flex-wrap:nowrap}}" +
    ".home-seg{display:inline-flex;border:1.5px solid var(--line);border-radius:10px;overflow:hidden;background:var(--card)}.home-seg[hidden]{display:none}.dela .home-seg button{border:0;border-radius:0;min-height:40px;padding:6px 14px;background:transparent;color:var(--ink);font-weight:600}.dela .home-seg button[aria-pressed=true]{background:var(--sel);color:var(--brand);font-weight:800;box-shadow:inset 0 -3px 0 var(--brand)}" +
    ".hw-team{list-style:none;margin:0;padding:0;border:1px solid var(--line);border-radius:10px}.hw-team li{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 14px;border-top:1px solid var(--line);min-height:44px}.hw-team li:first-child{border-top:0}.hw-bars.pair .hw-bar{gap:2px;background:transparent;align-items:flex-end}.hw-bars.pair .hw-bar i{width:50%}.hw-bar i.b,.hw-key i.b{background:var(--ok)}.hw-key i{display:inline-block;width:10px;height:10px;border-radius:2px;background:var(--blue);vertical-align:baseline;margin-left:6px}" +
    ".ag-hours-box{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}.dela input.ag-hours{width:84px;min-height:36px;padding:4px 8px}" +
    ".dela-scrim.light{background:rgba(15,18,30,.16)}.cz-ask{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:14px 0 0;padding:10px 12px;border:1.5px solid var(--line);border-radius:10px;background:var(--sel)}.cz-ask[hidden]{display:none}.cz-def{display:inline-block;margin-left:8px;padding:1px 7px;border-radius:999px;background:var(--soft);color:var(--muted);font-size:11px;font-weight:600;vertical-align:middle}" +
    ".hw-amount{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.hw-amount b{font-size:30px;font-weight:800;line-height:1.1;color:var(--ink)}.hw-amount span{font-size:13px;color:var(--muted)}.hw-same{margin:0 0 8px}.hw-lines{display:flex;flex-direction:column;gap:14px}" +
    // The Customize panel: Close sits in its own bar, so rows never scroll under it; the bottom holds the question and the two buttons
    ".cz-panel .drawer-top{height:auto;background:var(--card);margin:-16px -16px 0;padding:10px 16px 6px}.cz-bottom{position:sticky;bottom:-16px;background:var(--card);margin-top:16px;padding-top:1px}.cz-bottom .cz-foot{position:static;margin-top:0}.cz-bottom .cz-ask{margin:10px 0}" +
    ".dela .home-dash .linkish,.dela.nl .home-dash .linkish{display:inline-flex;align-items:center;min-height:24px;padding:2px 0}.home-dash .hacts{gap:8px 16px}" +
    // Step 38: posting a gig in three steps
    ".gs-page [hidden],#gs-step2[hidden],#gs-step3[hidden]{display:none!important}" +
    ".gs-steps{list-style:none;display:flex;flex-wrap:wrap;gap:8px 22px;margin:0 0 14px;padding:12px 14px;background:var(--card);border:1px solid var(--line);border-radius:12px}.gs-steps li{display:flex;align-items:center;gap:8px;color:var(--muted);font-weight:600}.gs-steps li.now{color:var(--pink-ink);font-weight:800}.gs-steps li.done{color:var(--ink)}" +
    ".gs-n{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;border:2px solid currentColor;font-size:14px;flex:none}.gs-steps li.now .gs-n{background:var(--pink-ink);border-color:var(--pink-ink);color:#fff}" +
    ".gs-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:0 20px;align-items:start}@media (min-width:1100px){.gs-cols{grid-template-columns:minmax(0,2fr) minmax(260px,1fr)}}.gs-main,.gs-side{min-width:0}.gs-page .card,.dela.nl .gs-page .card{margin:0 0 16px}" +
    ".gs-label{display:block;font-weight:700;margin:8px 0 4px}.gs-set{border:0;margin:0;padding:0;min-width:0}.gs-set legend{padding:0;margin-bottom:10px}.gs-kinds{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}" +
    ".gs-kind{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border:1.5px solid var(--line);border-radius:12px;font-weight:400;cursor:pointer;min-height:44px}.gs-kind:has(input:checked){border-color:var(--pink-ink);box-shadow:inset 0 0 0 1px var(--pink-ink)}.gs-kind:focus-within{outline:2px solid #0d83dd;outline-offset:2px}.dela .gs-kind input{width:20px;height:20px;min-height:0;margin:2px 0 0;flex:none}" +
    ".gs-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:4px 14px}.gs-field{min-width:0}.gs-money{display:flex;align-items:center;gap:6px}.gs-money input{flex:1 1 auto;min-width:0}.dela .gs-page input[type=number],.dela .gs-page input[type=date],.dela .gs-page select{width:100%;min-height:44px}" +
    ".gs-err{color:var(--bad);font-weight:600;font-size:14px;margin:6px 0 0}.gs-err[hidden]{display:none}.dela .gs-page [aria-invalid=true]{border-color:var(--bad);box-shadow:0 0 0 1px var(--bad)}.gs-protect{margin-top:14px;padding:12px 14px;border-radius:10px;background:#e8f2fc;color:#0b1220;border:1px solid #b9d7f3;font-size:14px}" +
    // Step 45: Ask DELA as a workspace. The chat at the left, "What DELA is using" beside it; one column when narrow
    ".aw-wrap{container-type:inline-size}.aw-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:0 20px;align-items:start}@container (min-width:860px){.aw-cols{grid-template-columns:minmax(0,1.9fr) minmax(280px,1fr)}}.aw-main,.aw-side{min-width:0}.aw-side .card,.dela.nl .aw-side .card{margin:0 0 16px}.dela .aw-side h2{margin:0 0 6px;font-size:1.1rem}.dela .aw-h3{margin:12px 0 6px;font-size:.95rem}.aw-lead{margin:6px 0 0;font-size:1.25rem;font-weight:700;color:var(--ink)}" +
    ".aw-docs{list-style:none;margin:0 0 8px;padding:0}.aw-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px;padding:8px 0;border-top:1px solid var(--line)}.aw-docs .aw-row:first-child,#aw-firm{border-top:0}.aw-row-t{flex:1 1 150px;min-width:0;display:flex;flex-direction:column;gap:2px;overflow-wrap:anywhere}.dela .aw-x{min-height:32px}.aw-pick{border:0;margin:8px 0 0;padding:0;min-width:0;max-height:260px;overflow:auto}.aw-opt{display:flex;gap:8px;align-items:flex-start;font-weight:400;padding:8px 4px;border-top:1px solid var(--line);cursor:pointer}.dela .aw-opt input{width:20px;height:20px;min-height:0;margin:2px 0 0;flex:none}" +
    ".dela .aw-act{display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;min-height:44px;margin:0 0 8px;padding:10px 12px;background:var(--card);color:var(--ink);border:1.5px solid var(--line);border-radius:10px;text-align:left;font-weight:400}.dela .aw-act:hover{background:var(--soft)}.dela .aw-act b{color:var(--pink-ink)}.aw-choices{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:2px 0 4px}.dela .aw-choices button{min-height:40px}" +
    // Step 47: a suggested edit, now and proposed side by side; one under the other when narrow
    ".sg-diff{margin:10px 0 4px;container-type:inline-size}.dela .sg-part{margin:10px 0 6px;font-size:.95rem}.sg-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}@container (min-width:560px){.sg-cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}.sg-col{min-width:0;border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--soft)}.sg-col-h{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin-bottom:6px}.sg-lines{list-style:none;margin:0;padding:0}.sg-lines li{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:baseline;padding:4px 0;overflow-wrap:anywhere}.sg-lines li.sg-removed span:last-child{text-decoration:line-through}.sg-lines li.sg-new span:last-child,.sg-lines li.sg-changed span:last-child{font-weight:600}" +
    // Step 44: step 1 of a new gig is one form card with three headings and thin dividers
    ".gs-sec{padding:18px 0;border-top:1px solid var(--line)}.gs-sec:first-child{border-top:0;padding-top:0}.gs-sec:last-child{padding-bottom:0}.dela .gs-sec h2{margin:0 0 8px;font-size:1.25rem}.gs-set legend h2{margin:0}.gs-costhost{margin-top:12px;padding:10px 12px;border:1px solid var(--line);border-radius:10px}.gs-acts-note{flex:1 1 220px;margin:0;min-width:0}.gs-field[hidden],.gs-form p[hidden]{display:none}" +
    ".gs-costline{gap:10px;padding:6px 0;border-top:1px solid var(--line);font-size:14px}.gs-costline:first-child{border-top:0}.gs-costline.strong{font-size:16px;background:var(--sel);margin:6px -8px 0;padding:8px;border-radius:8px;border-top:0}.gs-next{margin:0;padding-left:20px;display:grid;gap:10px}.gs-next li.now b{color:var(--pink-ink)}" +
    ".gs-dl{margin:8px 0 12px;display:grid;gap:10px}.gs-dl dt{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}.gs-dl dd{margin:2px 0 0}.dela .gs-acts button,.dela #gs-step2 .row>button,.dela #gs-step3 .row>button{min-height:44px}@media (max-width:520px){.dela .gs-acts .row>button{flex:1 1 100%}.gs-acts .grow{display:none}}" +
    // Step 37: Projects as a workspace
    ".pj-top{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap;margin-bottom:14px}.pj-new .menu-panel{left:auto;right:0}.dela .pj-new>summary.btn{min-height:44px}" +
    ".pj-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:0 0 14px}@media (min-width:1000px){.pj-tiles{grid-template-columns:repeat(4,minmax(0,1fr))}}@media (max-width:420px){.pj-tiles{grid-template-columns:minmax(0,1fr)}}" +
    ".dela .pj-tile{display:flex;align-items:center;gap:12px;min-height:64px;padding:12px 14px;background:var(--card);color:var(--ink);border:1.5px solid var(--line);border-radius:12px;text-align:left;font-weight:400}.dela .pj-tile:hover{background:var(--soft)}.dela .pj-tile.hot{border-color:var(--pink-ink)}" +
    ".pj-tile>span:nth-child(2){flex:1 1 auto;min-width:0;display:flex;flex-direction:column;line-height:1.2}.pj-tile b{font-size:24px;font-weight:800}.pj-tile svg.ic{width:18px;height:18px;color:var(--muted);flex:none}.pj-ic{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:10px;background:var(--sel);color:var(--brand);flex:none}.pj-ic svg.ic{width:22px;height:22px;color:inherit}" +
    ".pj-tabs{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 14px;border-bottom:1px solid var(--line)}.dela .pj-tabs button{background:transparent;border:0;border-bottom:3px solid transparent;border-radius:0;color:var(--muted);font-weight:700;padding:10px 14px;min-height:44px}.dela .pj-tabs button[aria-selected=true]{color:var(--pink-ink);border-bottom-color:var(--pink-ink)}" +
    "#pj-panel:focus-visible{outline:2px solid var(--pink-ink);outline-offset:4px}#pj-panel .card,.dela.nl #pj-panel .card{margin:0 0 16px}.pj-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:0 20px;align-items:stretch}.pj-colwrap{container-type:inline-size}@container (min-width:860px){.pj-cols{grid-template-columns:minmax(0,1.9fr) minmax(320px,1fr)}#pj-panel .pj-col .pj-quicks{flex:1 1 auto;max-height:260px;grid-auto-rows:minmax(56px,1fr)}}.pj-col{min-width:0;display:flex;flex-direction:column}#pj-panel .pj-col>.card{flex:1 1 auto;display:flex;flex-direction:column}.pj-col>.card>*{flex:0 0 auto}.dela .pj-col #pj-more{align-self:flex-start}.pj-uprow .pj-ups{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:12px;margin-top:12px}.dela .pj-uprow .pj-up .pj-up-b{flex-direction:column;flex-wrap:nowrap;align-items:flex-start;justify-content:flex-start;gap:8px;height:100%;padding:12px;border:1.5px solid var(--line);border-radius:10px}.pj-uprow .pj-up-t{flex:0 0 auto;width:100%}.pj-uprow .pj-up-d{margin-top:auto;flex-wrap:wrap;white-space:normal}.pj-full{container-type:inline-size;container-name:pjcol}.pj-table td:last-child button{white-space:nowrap}" +
    ".pj-cardhead{gap:8px;align-items:center;flex-wrap:wrap}.pj-list{list-style:none;margin:8px 0 0;padding:0}.pj-item{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;padding:10px 0;border-top:1px solid var(--line)}.pj-item:first-child{border-top:0}.pj-item .badge{white-space:nowrap}.dela .pj-item button{min-height:40px}#pj-more{margin-top:6px}" +
    ".pj-table{width:100%;border-collapse:collapse;margin-top:8px;font-size:14px}.pj-table th,.pj-table td{text-align:left;padding:10px 8px;border-top:1px solid var(--line);vertical-align:middle;font-weight:400}.pj-table thead th{border-top:0;font-size:13px;color:var(--muted);font-weight:700;padding-top:4px}.pj-table td:last-child,.pj-table thead th:last-child{text-align:right}.pj-bar{display:block;height:6px;margin-top:4px;max-width:140px}" +
    // Step 40: upcoming milestones that keep a readable width, the always-visible note, column help and folded arrangements
    ".pj-ups{list-style:none;margin:8px 0 0;padding:0}.dela .pj-up-b{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;justify-content:space-between;width:100%;min-height:44px;padding:10px 4px;background:transparent;border:0;border-top:1px solid var(--line);border-radius:0;color:var(--ink);text-align:left;font-weight:400}.pj-up:first-child .pj-up-b{border-top:0}.dela .pj-up-b:hover{background:var(--soft)}" +
    // Step 43: Agreement and work. The next action, the milestone rows, the summary and the folded sections
    ".eg-wrap{container-type:inline-size}.eg-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:0 20px;align-items:start}@container (min-width:820px){.eg-cols{grid-template-columns:minmax(0,1.75fr) minmax(300px,1fr)}}.eg-main,.eg-side{min-width:0}.eg-main>.card,.eg-side>.card,.dela.nl .eg-main>.card,.dela.nl .eg-side>.card{margin:0 0 16px}" +
    ".eg-next{border-left:4px solid var(--pink-ink)}.eg-kicker{margin:0 0 4px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--pink-ink)}.eg-next-h{align-items:center;flex-wrap:wrap;gap:8px}.dela .eg-next-t{margin:0;font-size:1.35rem}.eg-next-s{margin:4px 0 8px;font-weight:700}" +
    ".eg-next .badge[hidden],.eg-sec-body[hidden],.eg-ms-body[hidden],.eg-review[hidden]{display:none}.eg-amts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(140px,100%),1fr));gap:10px;margin:12px 0}.eg-amts>div{position:relative;background:var(--soft);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}.eg-amts b{font-size:1.25rem}.eg-amts .eg-amt-total{background:var(--sel)}.eg-amts .hsub{display:inline-flex;align-items:center;gap:6px}" +
    ".eg-review{margin-top:12px;padding:14px;border:1.5px solid var(--line);border-radius:12px;background:var(--card)}.eg-review h3:focus-visible{outline:2px solid var(--pink-ink);outline-offset:3px}.eg-line{position:relative;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 12px;padding:8px 0;border-top:1px solid var(--line)}.eg-line-l{display:inline-flex;align-items:center;gap:6px;min-width:0}.eg-line b{overflow-wrap:anywhere}.eg-line.plain b{font-weight:600;text-align:right}" +
    ".eg-line.strong,.eg-line.due{font-weight:700;padding:8px 10px;border-radius:8px;border-top:0;background:var(--soft)}.eg-line.due{background:var(--sel);margin-top:6px}.eg-sum h2+.eg-line{border-top:0}.eg-how-l{margin:8px 0 0;padding-left:18px;font-size:14px}.eg-how-l li{margin:6px 0}" +
    ".eg-mss{list-style:none;margin:10px 0 0;padding:0}.eg-ms{border-top:1px solid var(--line);padding:12px 0}.eg-ms:first-child{border-top:0}.eg-ms-h{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}.eg-ms-i{flex:0 0 auto;width:32px;height:32px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:700;border:2px solid var(--line);background:var(--soft)}.eg-ms.done .eg-ms-i{border-color:var(--ok);color:var(--ok)}" +
    ".eg-ms-t{flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:2px;overflow-wrap:break-word}.eg-ms-st{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:13px}.eg-ms-body{margin:10px 0 0 44px}@container (max-width:560px){.eg-ms-body{margin-left:0}}.dela .eg-ms-b{min-height:40px;min-width:64px}" +
    ".dela .card.eg-sec{padding:0}.eg-sec-h{display:flex;align-items:center;gap:8px;padding:6px 14px 6px 6px}.dela .eg-sec-hd{flex:1 1 auto;margin:0;min-width:0;font-size:1rem}.dela .eg-sec-b{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;min-height:56px;padding:10px 14px;background:transparent;border:0;color:var(--ink);text-align:left;font-weight:400;border-radius:12px}.dela .eg-sec-b:hover{background:var(--soft)}" +
    ".eg-sec-t{display:flex;flex-direction:column;gap:2px;min-width:0}.eg-sec-t b{font-size:1.05rem}.eg-chev{flex:0 0 auto}.eg-sec-b[aria-expanded=true] .eg-chev{transform:rotate(180deg)}.eg-sec-body{padding:0 20px 16px;border-top:1px solid var(--line)}.eg-sec-body>.card,.dela.nl .eg-sec-body>.card{border:0;box-shadow:none;padding:16px 0 0;margin:0;background:transparent;border-radius:0}.eg-sec-body>.card+.card{border-top:1px solid var(--line);margin-top:16px}" +
    ".pj-up-t{flex:1 1 150px;min-width:0;display:flex;flex-direction:column;gap:2px;overflow-wrap:break-word}.pj-up-d{flex:0 0 auto;display:inline-flex;gap:6px;align-items:center;font-size:13px;font-weight:700;white-space:nowrap}" +
    ".pj-table tbody th[scope=row]{min-width:130px}.pj-about{background:var(--sel);border-radius:10px;padding:10px 14px;margin:0 0 14px;font-size:14px;line-height:1.5;color:var(--ink)}.pj-table thead th .help-q{margin-left:2px}" +
    ".standing-fold{border:1px solid var(--line);border-radius:12px;margin:10px 0}.standing-fold>summary{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;min-height:44px;padding:8px 12px;cursor:pointer;list-style:none;border-radius:12px}.standing-fold>summary::-webkit-details-marker{display:none}.standing-fold>summary:focus-visible{outline:2px solid var(--blue);outline-offset:2px}" +
    ".standing-word:after{content:' ▾'}.standing-fold[open] .standing-word:after{content:' ▴'}.standing-fold>.standing{margin:0 8px 8px!important}" +
    "@media (max-width:820px){.pj-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.pj-table thead .help-q{display:none}.pj-table,.pj-table tbody,.pj-table tr,.pj-table th,.pj-table td{display:block}.pj-table tr{border-top:1px solid var(--line);padding:10px 0}.pj-table tbody tr:first-child{border-top:0}.pj-table th,.pj-table td{border:0;padding:3px 0}.pj-table td:before{content:attr(data-label) \": \";font-size:12px;color:var(--muted);font-weight:700;display:block}.pj-table td:last-child{text-align:left;padding-top:8px}.pj-table td:last-child:before{content:none}}" +
    "@container pjcol (max-width:700px){.pj-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.pj-table thead .help-q{display:none}.pj-table,.pj-table tbody,.pj-table tr,.pj-table th,.pj-table td{display:block}.pj-table tr{border-top:1px solid var(--line);padding:10px 0}.pj-table tbody tr:first-child{border-top:0}.pj-table th,.pj-table td{border:0;padding:3px 0}.pj-table td:before{content:attr(data-label) \": \";font-size:12px;color:var(--muted);font-weight:700;display:block}.pj-table td:last-child{text-align:left;padding-top:8px}.pj-table td:last-child:before{content:none}}" +
    ".pj-quicks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.dela .pj-quick{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:56px;padding:10px 12px;background:var(--card);color:var(--ink);border:1.5px solid var(--line);border-radius:10px;text-align:left;font-weight:400}.dela .pj-quick:hover{background:var(--soft)}.dela input.pj-find{width:min(280px,100%);min-height:40px}" +
    // Phone fix: the filter buttons shared a line with the search box and were squeezed to one word per line. They now take their own line when room runs short.
    ".dela .pj-filters>.pills{flex:1 1 320px;min-width:0}.dela .pj-filters>.pills button{white-space:nowrap;max-width:100%}@media (max-width:640px){.dela .pj-filters>.pills{flex-basis:100%}.dela .pj-filters input.pj-find{width:100%;flex:1 1 100%}.dela .pj-filters>.pills button{white-space:normal}}" +
    ".drawer.cz-panel{width:min(440px,100%)}.cz-head{align-items:center;gap:10px;margin:0 0 8px}.cz-head h3,.cz-panel h3{margin:0 0 8px}.cz-head h3{margin:0}" +
    ".cz-list{list-style:none;margin:0;padding:0;border:1px solid var(--line);border-radius:10px}.cz-row{display:flex;align-items:center;gap:10px;padding:6px 10px;border-top:1px solid var(--line);min-height:52px;background:var(--card)}.cz-row:first-child{border-top:0;border-radius:10px 10px 0 0}.cz-row:last-child{border-radius:0 0 10px 10px}.cz-row:only-child{border-radius:10px}" +
    ".cz-row.drag{background:var(--sel);box-shadow:0 4px 14px rgba(11,18,32,.18);position:relative;z-index:2}.cz-grip{cursor:grab;touch-action:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:44px;color:var(--muted);flex:none}.cz-ic{color:var(--brand);display:inline-flex;flex:none}.cz-name{font-weight:600;min-width:0}" +
    ".cz-row .menu-panel{left:auto;right:0}.dela .cz-row details.dmenu>summary.btn{min-height:40px;padding:4px 10px}" +
    ".dela input.cz-switch{-webkit-appearance:none;appearance:none;flex:none;width:42px;min-width:42px;height:24px;min-height:0;padding:0;margin:0;border:0;border-radius:999px;background:var(--muted);position:relative;cursor:pointer;transition:background .15s}.dela input.cz-switch:after{content:\"\";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .15s}" +
    ".dela input.cz-switch:checked{background:var(--brand)}.dela input.cz-switch:checked:after{left:21px}.dela input.cz-switch:focus-visible{outline:3px solid #0d83dd;outline-offset:2px}" +
    ".cz-foot{position:sticky;bottom:-16px;background:var(--card);display:flex;gap:10px;justify-content:flex-end;padding:12px 0;margin-top:16px;border-top:1px solid var(--line)}" +
    ".hhead{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}.hhead h2{margin:0}.hgap{display:flex;flex-direction:column;gap:10px}" +
    ".hl{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:10px;overflow:hidden}" +
    // Step 99: the Help Center, its articles and the "Learn more" panel
    ".hc .hc-h,.hc-article .hc-h{font-size:18px;margin:22px 0 8px}.hc-article h3.hc-h{font-size:16px;margin:16px 0 6px}.hc-sum{font-size:15px;color:var(--muted);margin:0 0 12px}" +
    ".hc-body p{margin:0 0 10px;line-height:1.55;max-width:72ch}.hc-body .hc-list,.hc-body .hc-steps{margin:0 0 12px;padding-left:22px;max-width:72ch}.hc-body li{margin:0 0 8px;line-height:1.5}" +
    ".hc-steps>li::marker{font-weight:800;color:var(--pink-ink)}.hc-fig{margin:10px 0 14px}.hc-img{display:block;max-width:100%;height:auto;border:1px solid var(--line);border-radius:10px;box-shadow:0 1px 3px rgba(0,0,0,.08)}" +
    ".hc-fig figcaption{margin-top:4px}.hc-flow{max-width:none}.hc-fb{margin-top:20px}.hc-fb h2{font-size:16px;margin:0 0 8px}.hc-plan{margin:0 0 12px}" +
    ".hc-more{display:flex;justify-content:flex-end;margin:-4px 0 8px;width:100%;flex:0 0 100%;grid-column:1/-1;box-sizing:border-box}.hc-more .linkish,.dela.nl .hc-more .linkish{display:inline-flex;gap:6px;align-items:center;font-size:14px;white-space:nowrap;flex:0 0 auto;width:auto;margin-left:auto}.hc-more svg.ic{width:16px;height:16px}" +
    ".hc-panel{position:fixed;top:0;right:0;bottom:0;width:min(440px,100%);z-index:60;background:var(--card);color:var(--ink);border-left:1px solid var(--line);box-shadow:-6px 0 24px rgba(0,0,0,.18);overflow:auto;padding:12px 18px calc(24px + env(safe-area-inset-bottom,0px));box-sizing:border-box}" +
    ".hc-ptop{gap:8px;align-items:center;position:sticky;top:-12px;background:var(--card);padding:8px 0;margin:-8px 0 8px;border-bottom:1px solid var(--line)}.hc-panel .hc-title{font-size:20px;margin:6px 0 6px}" +
    ".hrow{display:flex;align-items:center;gap:12px;min-height:44px;padding:8px 14px;border:0;border-top:1px solid var(--line);border-radius:0;background:transparent;color:var(--ink);font:inherit;font-weight:400;text-align:left;width:100%;cursor:pointer}" +
    ".hrow:first-child{border-top:0}.hrow:hover{background:var(--soft)}div.hrow{cursor:default}div.hrow:hover{background:transparent}.hrow .what{flex:1 1 auto;min-width:0}.hrow .what b{display:block;font-weight:600}.hrow .sub,.hsub{font-size:13px;color:var(--muted)}" +
    ".hrow .act{color:var(--pink-ink);font-weight:600;font-size:14px;white-space:nowrap}.hrow svg.ic{color:var(--muted);width:18px;height:18px}" +
    ".hrow .badge{white-space:nowrap}@media (max-width:899px){.hrow{flex-wrap:wrap}.hrow .what{flex:1 1 0;min-width:55%}.hrow .badge{order:3}.hrow .act{order:6;flex-basis:100%}.hrow .act+svg.ic{order:4}.helig .hrow .sub{display:none}.helig .hrow{padding:6px 14px;gap:4px 12px}.helig .hrow .act{flex-basis:auto;margin-left:auto}}" +
    ".hdot{width:10px;height:10px;border-radius:50%;flex:none;border:2px solid var(--muted)}.hdot.done{border-color:var(--ok);background:var(--ok)}.hdot.warn{border-color:var(--warn)}" +
    ".badge.pink{background:var(--pink);color:var(--pink-ink);border-color:transparent}a.hrow{box-sizing:border-box}.hneed .hrow:nth-child(n+2){display:none}.hall .hneed .hrow{display:flex}.dela.nl .top .nl-seg{display:none}.dela.nl .linkish{min-height:0}.hmini{font-size:13px;font-weight:700;margin:2px 0 0}.hbar{height:6px;border-radius:3px;background:var(--soft);overflow:hidden}.hbar span{display:block;height:100%;border-radius:3px;background:var(--brand)}" +
    ".hacts{display:flex;align-items:center;gap:8px 16px;flex-wrap:wrap}.hacts .blue{flex:1 1 100%;justify-content:center;text-align:center}" +
    ".hstats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.hstat{display:block;text-align:left;background:var(--soft);border:1px solid transparent;border-radius:10px;padding:10px 12px;color:var(--ink);font:inherit;font-weight:400;cursor:pointer;width:100%}" +
    ".hstat:hover{border-color:var(--line)}.hstat b{display:block;font-size:20px;line-height:1.2}.hstat span{display:block;font-size:13px;color:var(--muted)}.hstat small{display:block;font-size:12px;color:var(--muted)}" +
    ".hstatus{display:flex;align-items:center;gap:6px 16px;flex-wrap:wrap;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px}.hpart{display:inline-flex;align-items:center;gap:8px;font-size:14px}.hpart.warn{color:var(--warn);font-weight:600}" +
    ".hask{display:flex;align-items:center;gap:8px;border:1.5px solid var(--line);border-radius:10px;padding:4px 4px 4px 12px;background:var(--card)}.hask input{flex:1 1 auto;min-width:0;border:0;outline:0;background:transparent;color:var(--ink);font:inherit;font-size:16px;height:40px;padding:0;margin:0}" +
    ".hask:focus-within{border-color:var(--pink-ink)}.hask .send{width:40px;height:40px;min-height:0;border-radius:8px;border:0;background:var(--brand);color:#fff;display:inline-flex;align-items:center;justify-content:center;padding:0;flex:none}" +
    ".hanswer{background:var(--soft);border-radius:10px;padding:10px 12px;font-size:15px;max-height:220px;overflow-y:auto}.hline{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px}" +
    "@media (prefers-reduced-motion:reduce){.dela.nl *{transition:none !important;animation:none !important}}" +
    ".oktxt{color:var(--ok);font-weight:700}" +
    // Account and security: a label and its explanation on the left, its actions on the right; stacked on a phone
    ".acct-row{display:flex;gap:10px 16px;align-items:flex-start;flex-wrap:wrap;padding:12px 0;border-top:1px solid var(--line)}.acct-what{flex:1 1 280px;min-width:0;display:flex;flex-direction:column;gap:3px}" +
    ".acct-val{font-size:16px;overflow-wrap:anywhere}.acct-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.acct .btn{text-decoration:none}.dela .acct a.btn.ghost{background:transparent;color:var(--pink-ink);border:1px solid var(--line)}@media (max-width:600px){.acct-acts{flex:1 1 100%}.acct-acts .btn{flex:1 1 auto;text-align:center;min-height:44px;display:inline-flex;align-items:center;justify-content:center}}" +
    // Step 108b: a member with two workspaces keeps the switch in the top bar on a tablet-width window (a phone has it under More)
    "@media (min-width:601px) and (max-width:899px){.dela.nl .top .nl-seg{display:inline-flex}}" +
    ".dela .top.atop{flex-wrap:wrap;row-gap:6px}@media (max-width:600px){.dela .top.atop .grow{flex-basis:100%;height:0}.dela .top.atop>.small{flex:1 1 100%}}" +
    ".hrow svg.ic{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none;color:var(--muted)}" +
    ".hacts.hsteps .blue,.hacts.hsteps .ghost{flex:0 1 auto;text-align:left}.hsuggest{color:var(--ink);font-size:14px}" +
    // Card headings sit on their own tinted band, edge to edge, so a heading is easy to tell from the content under it
    // (Stacey 2026-11-13). The band is the card's first heading, or the first row that holds it.
    ".dela.nl .card>h2:first-child,.dela.nl .card>.hhead:first-child,.dela.nl .card>.row:first-child:has(>h2),.dela.nl .card>.row:first-child:has(>h3){margin:-14px -16px 12px;padding:10px 16px;background:var(--head);border-bottom:1px solid var(--line);border-radius:11px 11px 0 0}" +
    ".dela.nl .card>.hhead:first-child h2,.dela.nl .card>.row:first-child:has(>h2) h2{margin:0}" +
    "@media (min-width:900px){.dela.nl .card>h2:first-child,.dela.nl .card>.hhead:first-child,.dela.nl .card>.row:first-child:has(>h2),.dela.nl .card>.row:first-child:has(>h3){margin:-18px -20px 14px;padding:11px 20px}}" +
    // The admin area in the compact workspace: groups in the sidebar, the account button, the "Menu" sheet on a phone
    ".aside-slot{display:none}.anav .nl-items{display:flex;flex-direction:column;gap:2px}.anav .nl-items[hidden]{display:none}.anav .nl-item{min-height:40px}" +
    ".nl-group{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:40px;margin-top:6px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:var(--ink);font:inherit;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;text-align:left}" +
    ".nl-group:hover{background:var(--soft)}.nl-group svg.ic{width:16px;height:16px;color:var(--muted)}.dela.nl .top .amenu,.dela.nl .top .acctbtn{color:var(--ink);border:1px solid var(--line);background:transparent;border-radius:8px;font-weight:600}.dela.nl .menu a{color:var(--ink);text-decoration:none}.dela.nl .top .amenu{min-height:40px}.dela.nl .top .acctbtn{min-height:40px;max-width:60vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".nl-sheet.full{bottom:0;max-height:88%;max-height:88dvh;padding-bottom:calc(12px + env(safe-area-inset-bottom))}.dela.nl .wrap.awide{max-width:none}.dela.nl .top{position:relative}" +
    "@media (min-width:900px){.aside-slot{display:block;flex:none;align-self:flex-start;position:sticky;top:var(--dela-top,0px)}.aside-slot .nl-side{position:static}.dela.nl .top .amenu{display:none}.nl-side.anav.mini .nl-brand b{display:none}}" +
    // The holder for a trapped phone bar: no size or color of its own
    ".dela.docked{min-height:0;padding:0;background:transparent}" +
    // While More is open it is the one marked item; the page's own item goes quiet until the sheet closes
    ".dela.nl.sheet .nl-bar button[aria-current=page]:not([aria-expanded=true]){color:var(--muted);font-weight:500}.dela.nl.sheet .nl-bar button[aria-current=page]:not([aria-expanded=true])::before{display:none}" +
    // One input surface for Ask DELA in both themes: the box draws the edge, the field inside has none
    ".dela .hask input,.dela .hask input:focus{border:0 !important;background:transparent !important;box-shadow:none !important;outline:0 !important}" +
    // Desktop: the sidebar replaces the bottom bar
    "@media (min-width:900px){.nl-side{display:flex;flex-direction:column;gap:2px;width:232px;flex:none;position:sticky;top:var(--dela-top,0px);align-self:flex-start;height:calc(100vh - var(--dela-top,0px));overflow-y:auto;background:var(--card);border-right:1px solid var(--line);padding:12px 10px;box-sizing:border-box}" +
    ".nl-side .nl-item{min-height:40px}.nl-side.mini{width:64px;align-items:center;overflow:visible}.nl-side.mini .nl-item{width:44px;padding:0;justify-content:center}.nl-side.mini .lbl,.nl-side.mini .cnt,.nl-side.mini .nl-brand b,.nl-side.mini .nl-brand .badge{display:none}.nl-side.mini .nl-brand{padding:4px 0 14px}" +
    ".nl-side.mini .nl-item:hover::after,.nl-side.mini .nl-item:focus-visible::after{content:attr(data-tip);position:absolute;left:54px;top:50%;transform:translateY(-50%);background:var(--ink);color:var(--card);font-size:13px;font-weight:600;padding:6px 10px;border-radius:6px;white-space:nowrap;z-index:20}" +
    ".dela .nl-side.mini .nl-usage{width:44px;height:44px;padding:0;border:0;align-items:center;background:transparent}.nl-side.mini .nl-usage .u-top,.nl-side.mini .nl-usage .bar,.nl-side.mini .nl-usage .u-sub{display:none}.nl-side.mini .nl-usage .usage-ring{display:block}" +
    ".nl-side.mini .nl-fold{border:1px solid var(--line)}.nl-bar{display:none}.nl-main{padding-bottom:40px}.dela.nl .top{min-height:56px;padding:0 24px;gap:10px}.dela.nl .top .where{display:block}.dela.nl .top .brand{display:none}" +
    ".dela.nl .top .bell{border-color:var(--line);height:38px}.dela.nl .top .bell .lbl{display:inline}.dela.nl .top .bell.icon{border-color:transparent}.dela.nl .top .bell b{top:-6px;right:-6px}.dela.nl .top .bell.icon b{top:2px;right:2px}" +
    ".dela.nl .wrap{padding:22px 28px}.dela.nl h1{font-size:24px;margin:2px 0 14px}.dela.nl .card{padding:18px 20px;margin:16px 0}.hcols{grid-template-columns:minmax(0,1fr) 320px;gap:20px}.hcols.capped{grid-template-columns:minmax(0,760px) 320px}.hstack{gap:20px}" +
    ".hneed .hrow:nth-child(-n+3){display:flex}.dela.nl .top .nl-seg{display:inline-flex}.hstats{grid-template-columns:repeat(4,minmax(0,1fr))}.hacts .blue{flex:none}.hask input{font-size:15px;height:36px}.hask .send{width:36px;height:36px}}",
    // Step 109a: the new Library (switch library_areas; docs/briefs/step-109a-library-areas.md). Colours use the app's own
    // tokens where the handoff's roles match (--bg, --card, --ink, --muted, --brand, --pink, --pink-ink, --line); the
    // control border and the status colours are the handoff's own, light and dark.
    ".lib2{container-type:inline-size;--l2-ctl:#8a7d86;--l2-ok:#225839;--l2-okbg:#e7f4eb;--l2-rev:#79411b;--l2-revbg:#fff1db;--l2-err:#a12339;--l2-errbg:#fdedf0}" +
    D.darkCss(".lib2{--l2-ctl:#897a85;--l2-ok:#a9e1ba;--l2-okbg:#203c2f;--l2-rev:#ffcd90;--l2-revbg:#493221;--l2-err:#ffb0bb;--l2-errbg:#492631}") +
    ".lib2-crumb,.lib2-arealine{container-type:normal}.lib2-shell{padding:24px;font-size:14px;line-height:1.5;color:var(--ink)}" +
    ".lib2 .lib2-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}" +
    ".lib2-head{display:flex;flex-wrap:wrap;gap:12px 16px;align-items:flex-start;justify-content:space-between}.lib2-titles{flex:1 1 220px;min-width:0}" +
    ".dela .lib2 h1.lib2-h1{font-size:30px;line-height:1.15;font-weight:800;letter-spacing:-.01em;margin:0}.lib2-sub{margin:4px 0 0;color:var(--muted);font-size:14px}" +
    ".dela .lib2 h2.lib2-h2{font-size:18px;line-height:1.3;font-weight:800;margin:0 0 4px;overflow-wrap:anywhere}.dela .lib2 h2.lib2-page{font-size:22px;margin:4px 0 12px}.dela .lib2 h2.lib2-page:focus{outline:none}" +
    ".dela .lib2 h3.lib2-h3{font-size:16px;font-weight:700;margin:20px 0 8px}" +
    ".lib2 svg.ic{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}" +
    ".dela .lib2 .lib2-primary{display:inline-flex;gap:8px;align-items:center;justify-content:center;background:var(--brand);border:1.5px solid var(--brand);color:var(--brand-ink);border-radius:10px;min-height:44px;padding:10px 18px;font-size:14px;font-weight:700;line-height:1.2}" +
    ".dela .lib2 .lib2-btn{display:inline-flex;gap:8px;align-items:center;background:var(--card);border:1px solid var(--l2-ctl);color:var(--ink);border-radius:10px;min-height:44px;padding:10px 16px;font-size:14px;font-weight:700;line-height:1.2}" +
    ".dela .lib2 .lib2-primary:hover{filter:brightness(1.08)}.dela .lib2 .lib2-btn:hover{border-color:var(--pink-ink)}" +
    ".dela .lib2 .lib2-link{display:inline-flex;gap:6px;align-items:center;background:none;border:0;border-radius:6px;color:var(--pink-ink);font-weight:700;font-size:14px;padding:6px 2px;min-height:44px;min-width:44px;text-decoration:underline;text-underline-offset:3px;line-height:1.3;text-align:left}" +
    ".lib2-bar{display:flex;flex-wrap:wrap-reverse;align-items:flex-end;justify-content:space-between;gap:12px 24px;margin:18px 0 0;border-bottom:1px solid var(--line)}" +
    ".lib2-tabs{display:flex;gap:4px}.dela .lib2 .lib2-tab{background:transparent;border:0;border-bottom:3px solid transparent;border-radius:6px 6px 0 0;color:var(--ink);font-weight:700;font-size:16px;padding:10px 16px;min-height:44px}" +
    ".dela .lib2 .lib2-tab:hover{background:var(--soft)}.dela .lib2 .lib2-tab[aria-current=page]{color:var(--pink-ink);border-bottom-color:var(--pink-ink)}" +
    ".lib2-search{position:relative;flex:0 1 380px;min-width:0;margin:0 0 10px}.lib2-search svg.ic{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--muted);pointer-events:none}" +
    ".dela .lib2 .lib2-q{width:100%;box-sizing:border-box;min-height:44px;padding:10px 12px 10px 40px;border:1px solid var(--l2-ctl);border-radius:10px;background:var(--card);color:var(--ink);font-size:14px}.lib2 .lib2-q::placeholder{color:var(--muted);opacity:1}" +
    ".lib2-main{margin-top:20px}.lib2-body{display:grid;grid-template-columns:174px minmax(0,1fr);gap:24px;align-items:start}.lib2-col{min-width:0}" +
    ".lib2-rail{border-right:1px solid var(--line);padding:0 14px 8px 0;margin-right:-10px}.dela .lib2 h2.lib2-railh{font-size:12px;font-weight:700;color:var(--muted);margin:2px 0 8px;padding:0 10px;letter-spacing:.02em}" +
    ".lib2-areas{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}" +
    ".dela .lib2 .lib2-area{display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:transparent;border:1px solid transparent;border-radius:10px;color:var(--ink);font-weight:500;font-size:14px;padding:9px 10px;min-height:44px;line-height:1.3}" +
    ".dela .lib2 .lib2-area:hover{background:var(--soft)}.dela .lib2 .lib2-area[aria-current=true]{background:var(--pink);color:var(--pink-ink);font-weight:700}.lib2-al{min-width:0;overflow-wrap:anywhere}.lib2-off{display:block;font-size:12px;font-weight:500;color:var(--muted)}" +
    ".lib2-areapick{display:none;margin:0 0 14px}.lib2-areapick label,.lib2-libpick label{display:block;font-weight:700;margin:0 0 4px}" +
    ".dela .lib2 .lib2-sel{min-height:44px;border:1px solid var(--l2-ctl);border-radius:10px;padding:8px 12px;font-size:14px;background:var(--card);color:var(--ink);max-width:100%;box-sizing:border-box}.lib2-areapick .lib2-sel{width:100%}" +
    ".lib2-chips{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 14px}" +
    ".dela .lib2 .lib2-chip{display:inline-flex;gap:8px;align-items:center;background:var(--card);border:1px solid var(--line);color:var(--ink);border-radius:10px;min-height:44px;padding:8px 14px;font-weight:700;font-size:14px;line-height:1.2}" +
    ".dela .lib2 .lib2-chip:hover{border-color:var(--pink-ink)}.dela .lib2 .lib2-chip[aria-pressed=true]{background:var(--pink);color:var(--pink-ink);border-color:var(--pink-ink)}.lib2-n{font-variant-numeric:tabular-nums}" +
    ".lib2-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}" +
    ".dela .lib2 .lib2-row{display:flex;gap:14px;align-items:center;width:100%;box-sizing:border-box;text-align:left;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px;min-height:44px;color:var(--ink);font-weight:400;font-size:14px;line-height:1.4}" +
    ".dela .lib2 .lib2-row:hover{border-color:var(--pink-ink)}" +
    ".lib2-ico{flex:none;width:40px;height:40px;border-radius:10px;background:var(--pink);color:var(--pink-ink);display:inline-flex;align-items:center;justify-content:center}" +
    ".lib2-rt{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}.lib2 .lib2-title{font-weight:700;font-size:15px;overflow-wrap:anywhere}.lib2 .lib2-meta{color:var(--muted);font-size:13px;overflow-wrap:anywhere;margin:0}" +
    ".lib2 .lib2-badge{flex:none;display:inline-block;font-size:12px;font-weight:700;padding:4px 10px;border-radius:8px;background:var(--soft);color:var(--ink);text-align:center;max-width:100%;white-space:normal}" +
    ".lib2 .lib2-badge.ready{background:var(--l2-okbg);color:var(--l2-ok)}.lib2 .lib2-badge.review{background:var(--l2-revbg);color:var(--l2-rev)}.lib2 .lib2-badge.bad{background:var(--l2-errbg);color:var(--l2-err)}" +
    ".lib2-chev{flex:none;color:var(--muted);display:inline-flex}" +
    ".lib2-empty{background:var(--card);border:1px dashed var(--l2-ctl);border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:10px;align-items:flex-start}.lib2-empty p{margin:0}" +
    ".lib2-sechead{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:flex-start;justify-content:space-between;margin:0 0 14px}" +
    ".lib2-foot{margin-top:22px;border-top:1px solid var(--line);padding-top:8px}.lib2-links{display:flex;flex-wrap:wrap;gap:0 18px}.lib2-foot>.card{margin:10px 0}.lib2-libpick{margin:12px 0}" +
    ".lib2-back{margin:0 0 6px}" +
    ".lib2-choices{list-style:none;margin:0;padding:0;background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden}.lib2-choices>li+li{border-top:1px solid var(--line)}" +
    ".dela .lib2 .lib2-choice{display:flex;gap:14px;align-items:center;width:100%;text-align:left;background:transparent;border:0;border-radius:0;padding:16px;min-height:44px;color:var(--ink);font-weight:400;font-size:14px;line-height:1.4}" +
    ".dela .lib2 .lib2-choice:hover{background:var(--soft)}.dela .lib2 .lib2-choice:focus-visible{outline-offset:-4px}" +
    ".lib2-crumb ol{list-style:none;display:flex;flex-wrap:wrap;align-items:center;gap:0 4px;margin:10px 0 0;padding:0;font-size:14px;color:var(--muted)}.lib2-crumb li{display:inline-flex;align-items:center;min-width:0;overflow-wrap:anywhere}.lib2-crumb li+li::before{content:'/';margin:0 8px 0 4px;color:var(--muted)}.lib2-crumb [aria-current]{color:var(--ink);font-weight:600}" +
    ".lib2-arealine{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin:6px 0 10px;font-size:14px}.lib2 .lib2-k{font-weight:700}.lib2-areatext{margin:0}" +
    ".lib2 .lib2-err{color:var(--l2-err);background:var(--l2-errbg);border-radius:8px;padding:6px 10px;margin:6px 0 0;font-size:14px;flex-basis:100%}.lib2 .lib2-err[hidden]{display:none}.lib2.lib2-approve-err{display:block}" +
    ".lib2-arealist{list-style:none;margin:8px 0 0;padding:0}.lib2-arearow{display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}.lib2-arearow:first-child{border-top:0}" +
    ".lib2-arearow-t{flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:2px}.lib2 .lib2-on{display:inline-flex;gap:8px;align-items:center;min-height:44px;font-weight:700;cursor:pointer}.lib2 .lib2-on input{width:20px;height:20px;accent-color:var(--brand)}.lib2-use{flex-basis:100%;margin:0}.lib2-use:empty{display:none}" +
    // Step 109b (switch library_sources): the New playbook form and its source picker, "Suggested by DELA" and DELA's
    // question on a playbook, the Sources card, and the server search's lines
    ".lib2-srccard,.lib2-srcdone,.lib2-refused{container-type:normal}.lib2-np{display:flex;flex-direction:column;gap:14px;margin:0 0 18px}" +
    ".lib2-field label{display:block;font-weight:700;margin:0 0 4px}.lib2-field .lib2-meta{margin:4px 0 0}.lib2-np .lib2-sel{width:100%}" +
    ".dela .lib2 .lib2-in{width:100%;box-sizing:border-box;min-height:44px;border:1px solid var(--l2-ctl);border-radius:10px;padding:8px 12px;font-size:14px;background:var(--card);color:var(--ink)}.lib2 .lib2-in::placeholder{color:var(--muted);opacity:1}" +
    ".lib2-src{border:1px solid var(--line);border-radius:12px;padding:12px 16px 14px;margin:0;background:var(--card);min-width:0}.lib2-src legend{font-weight:700;padding:0 6px}.lib2-src>.lib2-meta{margin:0 0 6px}" +
    ".lib2-pick{list-style:none;margin:10px 0;padding:0;display:flex;flex-direction:column;gap:8px}" +
    ".lib2-pickrow{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:flex-start;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card)}.lib2-pickrow.gone{border-color:var(--l2-err)}" +
    ".lib2 .lib2-pickrow input{width:20px;height:20px;margin:2px 0 0;flex:none;accent-color:var(--brand)}.lib2 .lib2-pickrow input:disabled{cursor:not-allowed}" +
    ".lib2-pickl{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:2px;cursor:pointer;font-weight:400}.lib2-pickrow .lib2-err{margin:2px 0 0 32px}" +
    ".lib2-limit{margin:4px 0 6px}.lib2-limit[hidden]{display:none}.lib2-more{margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}.lib2-more .lib2-k{margin:0 0 6px}" +
    ".lib2-pager{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}.dela .lib2 .lib2-btn:disabled{cursor:not-allowed;border-color:var(--line);color:var(--muted)}" +
    ".lib2-note{background:var(--soft);border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:10px 0;display:flex;flex-direction:column;gap:8px;align-items:flex-start}.lib2-note p{margin:0}.lib2-note ul{margin:0;padding-left:20px}" +
    ".lib2 .lib2-badge.lib2-ai{background:var(--pink);color:var(--pink-ink)}.lib2-why{flex-basis:100%}.lib2-why summary{cursor:pointer;color:var(--pink-ink);font-weight:700;padding:4px 0;min-height:24px}.lib2-why p{margin:4px 0 0}" +
    ".lib2-ask{flex-basis:100%;background:var(--soft);border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:4px 0 0}.lib2-ask p{margin:0 0 6px}.lib2-askbtns{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}" +
    ".lib2-check{display:flex;gap:10px;align-items:center;margin:0 0 12px;min-height:44px}.lib2 .lib2-check input{width:20px;height:20px;accent-color:var(--brand)}.lib2-check label{font-weight:600}" +
    ".lib2 .lib2-where{display:block}.lib2-srccard{margin:22px 0;padding:16px 20px;background:var(--card);border:1px solid var(--line);border-radius:12px}" +
    ".lib2-srclist{list-style:none;margin:8px 0 0;padding:0}.lib2-srcrow{display:flex;flex-wrap:wrap;gap:2px 12px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}.lib2-srcrow:first-child{border-top:0}" +
    ".dela .lib2 summary:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}" +
    ".dela .lib2 button:focus-visible,.dela .lib2 select:focus-visible,.dela .lib2 input:focus-visible,.dela .lib2 a:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}" +
    // Step 127: headings in the Library (switch library_headings)
    ".lib2-hsec{margin:0}.lib2-htools{display:flex;flex-wrap:wrap;gap:8px}" +
    ".lib2-selbar{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;background:var(--soft);border:1px solid var(--l2-ctl);border-radius:12px;padding:10px 14px;margin:0 0 14px}.lib2-selcount{font-weight:800;margin-right:6px}" +
    ".dela .lib2 .lib2-btn[disabled]{opacity:.55;cursor:not-allowed}" +
    ".lib2-hpanel{background:var(--card);border:1px solid var(--l2-ctl);border-radius:12px;padding:16px;margin:0 0 16px;display:flex;flex-direction:column;gap:8px;align-items:flex-start}.dela .lib2 h3.lib2-h3:focus{outline:none}.lib2-hpanel .lib2-h3{margin:0}" +
    ".dela .lib2 .lib2-hin{padding-left:12px;max-width:420px}.lib2-hpick{border:0;margin:0;padding:0;display:flex;flex-direction:column}.lib2-hbtns{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}" +
    ".lib2-hgroup{margin:0 0 22px;border-radius:12px}.lib2-hhead{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin:0 0 8px}" +
    ".dela .lib2 h3.lib2-hname{margin:0;font-size:14px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--pink-ink)}.dela .lib2 h3.lib2-hplain{color:var(--muted);padding:12px 0}" +
    ".dela .lib2 .lib2-hname button{display:inline-flex;gap:6px;align-items:center;background:none;border:0;color:inherit;font:inherit;letter-spacing:inherit;text-transform:inherit;min-height:44px;padding:4px 2px;text-align:left}" +
    ".lib2-hname button svg.ic{transition:transform .15s}.lib2-hname button[aria-expanded=false] svg.ic{transform:rotate(-90deg)}" +
    ".lib2-hcount{color:var(--muted);font-size:13px}.lib2-hdesc{margin:-4px 0 10px;color:var(--muted)}.lib2-hmore{margin:8px 0 0}" +
    ".lib2-hli{display:flex;flex-direction:column}.lib2-hrow{display:flex;align-items:center;gap:6px}.dela .lib2 .lib2-hrow>.lib2-row{flex:1 1 auto;min-width:0}" +
    ".dela .lib2 .lib2-grip{flex:none;display:inline-flex;align-items:center;justify-content:center;min-width:36px;min-height:44px;padding:0;background:none;border:0;border-radius:8px;color:var(--muted);cursor:grab}.dela .lib2 .lib2-grip:hover{background:var(--soft);color:var(--ink)}" +
    ".lib2 .lib2-cb{flex:none;width:20px;height:20px;margin:0 6px;accent-color:var(--brand)}" +
    ".lib2-num{flex:none;width:28px;height:28px;border-radius:50%;background:var(--brand);color:var(--brand-ink);display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;font-variant-numeric:tabular-nums}" +
    ".lib2-movemenu{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px 42px}.lib2-hmenu{margin:0 0 10px}.lib2-hconfirm{margin:0 0 10px}" +
    ".lib2-drop-before{box-shadow:0 -3px 0 var(--pink-ink)}.lib2-drop-after{box-shadow:0 3px 0 var(--pink-ink)}.lib2-drop-in{outline:2px dashed var(--pink-ink);outline-offset:4px}.lib2-dragging{opacity:.5}" +
    ".lib2-stepline{flex-basis:100%;display:flex;flex-wrap:wrap;gap:0 16px;align-items:center}" +
    "@container (max-width:650px){.lib2-shell{padding:16px 0}.lib2-body{grid-template-columns:minmax(0,1fr);gap:0}.lib2-rail{display:none}.lib2-areapick{display:block}.lib2-search{flex:1 1 100%}" +
    ".dela .lib2 .lib2-row{flex-wrap:wrap;gap:8px 12px;padding:12px}.lib2-ico,.lib2-chev{display:none}.lib2-rt{flex:1 1 160px}.lib2-tabs{flex:1 1 100%}.lib2-head .lib2-primary{flex:1 1 auto}}" +
    "@media (forced-colors:active){.dela .lib2 .lib2-area[aria-current=true],.dela .lib2 .lib2-chip[aria-pressed=true]{border:2px solid Highlight}.dela .lib2 .lib2-tab[aria-current=page]{border-bottom-color:Highlight}.lib2 .lib2-badge{border:1px solid CanvasText}" +
    ".lib2-pickrow,.lib2-note,.lib2-ask,.lib2-srccard,.lib2-src{border:1px solid CanvasText}.lib2-pickrow.gone{border:2px solid Mark}.dela .lib2 .lib2-btn:disabled{color:GrayText;border-color:GrayText}}",
    // Step 109c: checklists (switch library_checklists). The app's own tokens, and status colours for light and dark.
    ".ck{--ck-err:#a12339;--ck-errbg:#fdedf0;--ck-ok:#225839;--ck-okbg:#e7f4eb;--ck-warn:#79411b;--ck-warnbg:#fff1db}" +
    D.darkCss(".ck{--ck-err:#ffb0bb;--ck-errbg:#492631;--ck-ok:#a9e1ba;--ck-okbg:#203c2f;--ck-warn:#ffcd90;--ck-warnbg:#493221}") +
    ".ck .ck-sr,.ck-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}" +
    ".ck-h1{margin:8px 0 4px;overflow-wrap:anywhere}.ck-h3{margin:14px 0 6px;font-size:16px}.ck-k{display:block;font-weight:700;margin:0 0 4px}.ck-field{margin:10px 0}" +
    ".ck .ck-in{width:100%;box-sizing:border-box;min-height:40px}.ck .ck-sel{max-width:100%;min-height:40px}.ck-meta{font-size:13px;color:var(--muted)}.ck-prog{margin:6px 0}" +
    ".ck-list{list-style:none;margin:8px 0;padding:0}.ck-row{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0;background:var(--card)}" +
    ".ck-rowacts{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin-top:8px}.ck-rowacts label,.ck-tick{display:flex;gap:6px;align-items:center;font-weight:400;margin:0;min-height:40px}" +
    ".ck-pick{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.ck-pick label{font-weight:400;margin:0}" +
    ".ck-err,.ck-warn,.ck-okline{border-radius:8px;padding:8px 10px;margin:8px 0;overflow-wrap:anywhere}.ck-err{color:var(--ck-err);background:var(--ck-errbg)}.ck-warn{color:var(--ck-warn);background:var(--ck-warnbg)}.ck-okline{color:var(--ck-ok);background:var(--ck-okbg)}" +
    ".ck-err[hidden],.ck-warn[hidden]{display:none}.ck-err .linkish,.ck-warn .linkish{color:inherit;text-decoration:underline}" +
    ".ck-items,.ck-plain{list-style:none;margin:6px 0;padding:0}.ck-plain li{padding:6px 0;border-top:1px solid var(--line);overflow-wrap:anywhere}.ck-plain li:first-child{border-top:0}" +
    ".ck-item{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--line)}.ck-item:first-child{border-top:0}" +
    ".ck-item input[type=checkbox]{width:22px;height:22px;margin:2px 0 0;flex:none}.ck-itxt{flex:1 1 auto;min-width:0}.ck-itxt label{font-weight:400;margin:0;overflow-wrap:anywhere;cursor:pointer}" +
    ".ck-item input:disabled+.ck-itxt label{cursor:default}.ck-tag{display:inline-block;font-size:12px;font-weight:700;border:1px solid var(--line);border-radius:999px;padding:1px 8px;margin-left:6px}" +
    ".ck-bar{height:8px;border-radius:999px;background:var(--soft);overflow:hidden;margin:4px 0 8px}.ck-bar span{display:block;height:100%;background:var(--ok)}" +
    ".ck-ms{margin:12px 0 0;padding-top:8px;border-top:1px solid var(--line)}.ck-ms h4{margin:0;font-size:15px;overflow-wrap:anywhere}" +
    ".ck-sec{margin:14px 0 2px;font-size:15px;font-weight:700;overflow-wrap:anywhere}.ck-groups>.ck-sec:first-child{margin-top:6px}.ck-gsec{margin:0 0 6px}.ck-ms .ck-sec{font-size:14px;margin-top:10px}" +
    ".ck-headrow{background:var(--soft,transparent);border-style:dashed}.ck-in-head{font-weight:700}.ck-gen{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:0 0 14px}.ck-gen .ck-h3{margin-top:6px}" +
    ".ck-read{margin:8px 0;padding-left:24px}.ck-read li{padding:4px 0;overflow-wrap:anywhere}.ck-notes{margin:6px 0;padding-left:20px}" +
    ".ck-gitems{margin:8px 0;padding-left:22px}.ck-gitem{padding:8px 0;border-top:1px solid var(--line);overflow-wrap:anywhere}.ck-gitem:first-child{border-top:0}.ck-gitem p{margin:4px 0 0}" +
    ".ck-scope{display:flex;flex-wrap:wrap;gap:4px 16px;border:0;padding:0;margin:6px 0 0;min-width:0}.ck-scope label{display:flex;gap:6px;align-items:center;font-weight:400;margin:0;min-height:40px}" +
    ".ck-sugg{margin-top:12px;padding:12px;border-radius:12px}.ck-moverow{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;justify-content:space-between}" +
    ".ck-earlier{margin-top:10px}.ck-jump{margin:6px 0}.ck-pair{container-type:inline-size}" +
    "@container (min-width:880px){.ck-pairin{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,380px);gap:16px;align-items:start}.ck-pairin>.card{margin:0}.ck-pair .ck-jump{display:none}}" +
    "@container (min-width:900px){.dp-main .ck-jump{display:none}}" +
    "@media (forced-colors:active){.ck-row,.ck-err,.ck-warn,.ck-okline,.ck-tag{border:1px solid CanvasText}.ck-bar span{background:Highlight}}" +
    ".c2d-box{margin:2px 0 10px;overflow-wrap:anywhere}.dela .c2d-done{margin:0 0 8px;font-weight:700;line-height:1.45}.dela .c2d-left-h{margin:0;font-weight:700}.dela .c2d-none{margin:0 0 8px}.dela .c2d-groups{margin:2px 0 8px;padding-left:20px}.dela .c2d-groups li{margin:2px 0;line-height:1.45}.dela .c2d-go{margin:0 0 8px}.dela .c2d-finish{white-space:normal;text-align:left;max-width:100%}.dela .c2d-delta{margin:0 0 6px;color:var(--muted)}.c2d-tag{align-self:flex-start;font-size:12px;font-weight:400;line-height:1.5;border:1px solid var(--line);border-radius:999px;padding:0 8px;color:var(--muted);white-space:nowrap}.fin-pass{display:flex;flex-direction:column;gap:8px;min-width:0;overflow-wrap:anywhere}.fin-pass>*{flex:none}.ew-askbody.chatty .fin-pass{flex:1 1 auto;min-height:0;overflow-y:auto;padding:2px 4px 2px 2px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}.dela .fin-pass p,.dela .fin-pass .ew-note{margin:0}.dela .fin-h{margin:0;font-size:18px;font-weight:700;line-height:1.3}.dela .fin-q{margin:0;font-size:15px;font-weight:700;line-height:1.45}.dela .fin-sum{font-weight:700;line-height:1.45}.fin-sug{border-left:3px solid var(--line);padding-left:10px;display:flex;flex-direction:column;gap:6px;align-items:flex-start}.fin-choices,.fin-acts{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.dela .fin-choice,.dela .fin-use{min-height:0;padding:6px 12px;font-size:14px;white-space:normal;text-align:left;max-width:100%}.dela .fin-choice[aria-pressed=true]{border-color:var(--ink);font-weight:700}.dela .fin-box{width:100%;min-height:64px;box-sizing:border-box}.fin-nav{margin-top:2px}.dela .fin-note:empty{display:none}.dela .fin-list{margin:0;padding-left:20px}.dela .fin-list li{margin:0 0 6px}.fin-list-q,.fin-list-a{display:block}@media (forced-colors:active){.c2d-tag{border:1px solid CanvasText}.fin-sug{border-left:3px solid CanvasText}}",
    // Step 149: the profile audit (docs/briefs/step-149-profile-audit.md). The card is a third column of the Profile
    // menu's grid when the grid is wide enough (pa-wide, set from its measured width) and the card is open (pa-shown);
    // otherwise it is a folded card above "Profile sections". While it is a column the page's wrap may grow (pa-room), so
    // the form keeps its width. The card is the grid's first child. Every class here starts with "pa-".
    ".dela #pa-btn{display:inline-flex;gap:8px;align-items:center;min-height:44px;padding:8px 16px;border-radius:10px;font-weight:600;white-space:nowrap}" +
    ".pa-card,.pa-under{min-width:0;overflow-wrap:anywhere}.dela .pa-card,.dela.nl .pa-card{grid-column:1 / -1;margin:0 0 16px;padding:0;position:relative}.dela .pf-mgrid>.pa-card,.dela.nl .pf-mgrid>.pa-card{margin:0}" +
    ".dela .pa-fold{display:flex;width:100%;gap:10px;align-items:center;min-height:48px;padding:10px 16px;background:transparent;border:0;border-radius:14px;color:var(--ink);font-weight:700;font-size:16px;text-align:left}" +
    ".pa-fold .grow,.pa-row-h .grow,.pa-under-h .grow,.pa-crit .grow,.pa-applied .grow,.pa-gone-list .grow{flex:1 1 auto;min-width:0}.pa-show{flex:none;color:var(--pink-ink);font-weight:600;font-size:14px}" +
    ".pa-body{padding:0 16px 16px}.pa-card:not(.pa-open) .pa-body{display:none}.pa-card [hidden]{display:none}.pa-body p{margin:0 0 8px}" +
    ".pa-h{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}.pa-h:focus,.pa-msg:focus,.pa-imsg:focus{outline:none}" +
    ".pf-mgrid.pa-wide>.pa-card{display:none}.dela .wrap.pa-room,.dela.nl .wrap.pa-room{max-width:1280px}.pf-mgrid.pa-wide.pa-shown{grid-template-columns:264px minmax(0,1fr) var(--pa-w,340px)}.pf-mgrid.pa-wide.pa-shown>.pa-card{display:block;grid-column:3;grid-row:1}.pf-mgrid.pa-wide.pa-shown>#pf-menu{grid-column:1;grid-row:1}.pf-mgrid.pa-wide.pa-shown>.pf-mmain{grid-column:2;grid-row:1}" +
    ".pf-mgrid.pa-wide .pa-fold{display:none}.pf-mgrid.pa-wide .pa-body{padding-top:16px}.pf-mgrid.pa-wide .pa-h,.dela.nl .pf-mgrid.pa-wide .pa-h{position:static;width:auto;height:auto;clip:auto;white-space:normal;font-size:19px;margin:0 0 10px}" +
    ".pa-cap{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:700}.pa-body .pa-cap,.pa-prop .pa-cap{margin:0 0 4px}.pa-cap.pa-plain{text-transform:none;letter-spacing:0;font-size:13px}" +
    ".pa-score{background:var(--soft);border-radius:12px;padding:12px 14px;margin:0 0 12px}.pa-score p:last-child{margin-bottom:0}.pa-num b{font-size:34px;line-height:1.1}.pa-band{font-weight:700}" +
    ".pa-bar{height:8px;border-radius:999px;background:var(--line);overflow:hidden;margin:0 0 8px}.pa-bar span{display:block;height:100%;background:var(--pink-ink);border-radius:999px}" +
    ".pa-sub,.dela.nl .pa-sub{font-size:16px;margin:12px 0 8px}.pa-rows{border:1px solid var(--line);border-radius:12px;margin:0 0 12px}.pa-row+.pa-row{border-top:1px solid var(--line)}" +
    ".dela .pa-row-h{display:flex;flex-wrap:wrap;width:100%;gap:4px 8px;align-items:center;min-height:48px;padding:8px 12px;background:transparent;border:0;border-radius:12px;color:var(--ink);text-align:left;font-size:15px;font-weight:700}" +
    ".pa-meta{flex:none;font-weight:500;color:var(--muted);font-size:14px}.pa-part{padding:0 12px 12px}.pa-crits{list-style:none;margin:0;padding:0}" +
    ".pa-crit{display:flex;gap:8px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--line)}.pa-crit p,.pa-body .pa-crit p{margin:2px 0 0}.pa-none,.pa-good{font-weight:600}" +
    ".pa-pill{flex:none;display:inline-block;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink);white-space:nowrap}" +
    ".pa-l3{border-color:var(--ok);color:var(--ok)}.pa-l2{border-color:var(--blue);color:var(--blue)}.pa-l1{border-color:#a46a00;background:#fff7e6;color:#6b4300}.pa-l0,.pa-hi{border-color:var(--bad);color:var(--bad)}.pa-draft{background:var(--okbg);border-color:var(--okline);color:var(--ink)}" +
    ".pa-item{border:1px solid var(--line);border-radius:12px;padding:12px;margin:10px 0 0;background:var(--card)}.pa-item p{margin:0 0 6px}.pa-item-h{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 6px}" +
    ".pa-text{white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 10px;font-size:15px;line-height:1.5;background:var(--card);color:var(--ink)}.pa-text.pa-now{background:var(--soft)}" +
    // A proposal and "Your text now" are drawn as the public profile draws the box (D.profileBox): headings, lists, bold
    ".pa-text.pa-md{white-space:normal}.pa-md .md>p,.pa-item .pa-md .md>p{margin:0 0 8px}.pa-md .md>:last-child,.pa-item .pa-md .md>:last-child{margin-bottom:0}.pa-md ul,.pa-md ol{margin:0 0 8px;padding-left:20px}.pa-md ul.tp-timeline{margin:0 0 0 6px;padding:0 0 0 18px}.pa-md .tp-timeline li:before{left:-25px}.pa-md .tp-timeline b{font-size:15px}.pa-md .md .md-h{font-size:15px;margin:10px 0 4px}.pa-md .md>.md-h:first-child{margin-top:0}.pa-md img{max-width:100%;height:auto}" +
    ".pa-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}.pa-q{margin:8px 0}.pa-q label{display:block;font-weight:600;margin:0 0 4px}.pa-q textarea{width:100%;box-sizing:border-box}" +
    ".pa-applied{display:flex;gap:8px 12px;align-items:center;flex-wrap:wrap;background:var(--okbg);border:1px solid var(--okline);color:var(--ink);border-radius:10px;padding:10px 12px;font-size:14px}" +
    ".pa-under{margin:6px 0 0}.dela .pa-under-h{display:flex;width:100%;gap:8px;align-items:center;min-height:44px;padding:6px 12px;background:var(--card);border:1px solid var(--line);border-radius:10px;color:var(--ink);font-weight:600;font-size:15px;text-align:left}" +
    ".pa-int-p,.pa-body .pa-int-p{margin:0 0 4px}.dela .pa-use-row button{flex:1 1 100%;width:100%;text-align:center;justify-content:center}.pa-left{overflow-wrap:anywhere}.pa-usedline{font-weight:600}.pa-under .pa-item{margin-top:6px}.pa-prop{margin:10px 0 0}.pa-gone-list{list-style:none;margin:0 0 8px;padding:0}.pa-gone-list li{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--line)}" +
    ".dela .pa-card button:focus-visible,.dela .pa-under button:focus-visible,.dela #pa-btn:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}" +
    "@media (max-width:800px){.dela .pa-card button,.dela .pa-under button{min-height:44px}}@media (forced-colors:active){.pa-pill,.pa-applied,.pa-item{border:1px solid CanvasText}.pa-bar span{background:Highlight}}",
    // Step 152: the profile as an attorney sees it, new design (switch talent_profile_v2). Every name starts with tp2-.
    ".tp2{--tp2-brand:#8b2146;display:grid;grid-template-columns:minmax(0,1fr) 320px;grid-template-areas:'top top' 'tabs tabs' 'main side';gap:0 24px;align-items:start}.tp2-top{grid-area:top}.tp2-tabs{grid-area:tabs}.tp2-main{grid-area:main;min-width:0}.tp2-side{grid-area:side;min-width:0}" +
    "@media (max-width:900px){.tp2{grid-template-columns:minmax(0,1fr);grid-template-areas:'top' 'side' 'tabs' 'main'}.tp2-side{margin-top:16px}}" +
    ".dela .tp2 .card,.dela.nl .tp2 .card{margin:0 0 16px;padding:20px;border-radius:16px;box-shadow:none}.tp2 h2{margin:0 0 12px;font-size:18px;line-height:1.3}.dela.nl .tp2 .card>h2:first-child{margin:0 0 12px;padding:0;background:transparent;border-bottom:0;border-radius:0}.dela.nl .tp2 .tp2-promo-side>h2:first-child{margin:0 0 8px}.tp2 h3{margin:0;font-size:16px;line-height:1.35}.tp2 .small{font-size:14px}.tp2 p.small{margin:2px 0 0}" +
    ".dela .tp2 .tp2-top,.dela.nl .tp2 .tp2-top{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px 20px;align-items:start;padding:24px;margin:0}.dela .tp2-photo{width:88px;height:88px;font-size:32px}" +
    ".tp2-kicker{margin:0;font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}.tp2-top h1{margin:2px 0 0;font-size:28px;line-height:1.2}.tp2-headline{margin:6px 0 0;font-size:17px}" +
    ".tp2-facts{list-style:none;display:flex;flex-wrap:wrap;gap:6px 18px;margin:12px 0 0;padding:0;font-size:14px;color:var(--muted)}.tp2-facts li{display:inline-flex;gap:6px;align-items:center}.tp2-facts .ic{width:16px;height:16px;flex:none}.tp2-facts li.tp2-ok{color:var(--ink);font-weight:700}" +
    ".tp2-links{display:flex;flex-wrap:wrap;gap:4px 20px;margin:10px 0 0;font-size:14px;align-items:center}.tp2-bm{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end}" +
    ".dela .tp2 button.tp2-link{background:transparent;border:0;border-radius:4px;padding:0;min-height:32px;width:auto;color:var(--pink-ink);font:inherit;font-size:14px;font-weight:700;text-decoration:underline;text-underline-offset:3px;cursor:pointer;display:inline-flex;align-items:center;white-space:nowrap;box-shadow:none}.dela .tp2 button.tp2-link:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}" +
    ".tp2-tabs{display:flex;gap:4px;overflow-x:auto;border-bottom:1px solid var(--line);margin:14px 0 18px}.dela .tp2-tabs button{background:transparent;border:0;border-bottom:3px solid transparent;border-radius:0;color:var(--muted);font-weight:700;padding:10px 14px;min-height:44px;white-space:nowrap;display:inline-flex;gap:8px;align-items:center;flex:none;width:auto;box-shadow:none}" +
    ".dela .tp2-tabs button[aria-selected=true]{color:var(--pink-ink);border-bottom-color:var(--pink-ink)}.dela .tp2-tabs button:focus-visible{outline:2px solid var(--pink-ink);outline-offset:-2px}.tp2-n{display:inline-block;min-width:20px;padding:0 6px;border-radius:999px;background:var(--head);color:var(--ink);font-size:12px;line-height:20px;text-align:center;font-weight:700}" +
    ".tp2-main:focus-visible{outline:2px solid var(--pink-ink);outline-offset:4px;border-radius:8px}.tp2-ch{display:flex;justify-content:space-between;align-items:baseline;gap:4px 12px;flex-wrap:wrap;margin:0 0 12px}.tp2-ch h2{margin:0}" +
    ".tp2-chips{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0}.tp2-chip{border:1px solid var(--line);border-radius:999px;padding:4px 12px;font-size:14px;background:var(--card);color:var(--ink);overflow-wrap:anywhere}.tp2-kv{margin:0 0 16px}.tp2-kv:last-child{margin:0}.tp2 .tp2-kv h3{margin:0 0 8px;font-size:14px;color:var(--muted);font-weight:700}" +
    ".tp2-list{list-style:none;margin:0;padding:0}.tp2-list>li{display:flex;gap:8px 16px;align-items:flex-start;flex-wrap:wrap;padding:14px 0;border-top:1px solid var(--line)}.tp2-list>li:first-child{border-top:0;padding-top:4px}.tp2-list>li:last-child{padding-bottom:0}.tp2-list .grow{flex:1 1 240px;min-width:0;overflow-wrap:anywhere}" +
    ".tp2-price{display:flex;flex-direction:column;align-items:flex-end;text-align:right;flex:0 0 auto}.tp2-list>li.tp2-file{align-items:center}.tp2-ext{flex:none;width:44px;height:52px;border-radius:8px;background:var(--pink);color:var(--pink-ink);font-size:11px;font-weight:800;display:grid;place-items:center}.tp2-excerpt{margin:6px 0 0}" +
    ".tp2-lines{margin:0;padding:0 0 0 20px}.tp2-lines li{margin:0 0 6px}.tp2-lines li:last-child{margin:0}" +
    ".dela .tp2 button.tp2-btn{width:100%;min-height:44px;border-radius:10px;font:inherit;font-weight:700;padding:10px 16px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:none}.dela .tp2 button.tp2-primary{background:var(--tp2-brand);border:1.5px solid var(--tp2-brand);color:#fff}.dela .tp2 button.tp2-ghost{background:var(--card);border:1.5px solid var(--ink);color:var(--ink)}" +
    ".dela .tp2 button.tp2-small{width:auto;min-height:36px;padding:6px 14px;font-size:14px;flex:none}.dela .tp2 button.tp2-btn[disabled]{opacity:1;background:var(--soft);border-color:var(--line);color:var(--muted);cursor:not-allowed}.dela .tp2 button.tp2-btn:focus-visible{outline:2px solid var(--pink-ink);outline-offset:2px}.tp2-acts{display:grid;gap:10px}" +
    ".tp2-dl{margin:0;display:grid;gap:12px}.tp2-dl dt{font-size:13px;color:var(--muted);font-weight:700}.tp2-dl dd{margin:2px 0 0;display:flex;flex-direction:column;overflow-wrap:anywhere}.tp2-check{display:flex;gap:8px;align-items:center;margin:0;font-weight:700}.tp2-side-rev{display:flex;justify-content:space-between;align-items:center;gap:4px 12px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}" +
    ".dela .tp2 .tp2-promo-side{background:var(--tp2-brand);border-color:var(--tp2-brand);color:#fff}.tp2 .tp2-promo-side h2{color:#fff;font-size:13px;letter-spacing:.04em;text-transform:uppercase;margin:0 0 8px}.tp2-ps{margin:0 0 14px}.tp2-ps-t{margin:0;font-size:18px;font-weight:700;line-height:1.3;color:#fff;overflow-wrap:anywhere}.tp2-ps-k{font-size:13px;font-weight:700;color:#fff}" +
    ".tp2-ps-code{display:flex;flex-direction:column;gap:2px;margin:10px 0 0;padding:8px 12px;border:1px dashed #fff;border-radius:10px}.tp2-ps-end{margin:8px 0 0;color:#fff;font-size:14px}.tp2-code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:18px;font-weight:700;letter-spacing:.04em;user-select:all;overflow-wrap:anywhere}.dela .tp2 button.tp2-onbrand{background:#fff;border:1.5px solid #fff;color:#8b2146}.dela .tp2 button.tp2-onbrand:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
    ".dela .tp2 .card.tp2-promo,.dela.nl .tp2 .card.tp2-promo{padding:0;overflow:hidden}.tp2-promo-h{background:var(--tp2-brand);padding:16px 20px}.tp2-promo-h p{margin:0;font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#fff}.tp2 .tp2-promo-h h3{margin:4px 0 0;font-size:20px;color:#fff;overflow-wrap:anywhere}.tp2-promo-b{padding:20px;display:grid;gap:16px}" +
    ".tp2-promo-facts{display:flex;flex-wrap:wrap;gap:12px}.tp2-fact{border:1px solid var(--line);border-radius:12px;padding:10px 14px;flex:1 1 200px;min-width:0}.tp2-fact-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.tp2-k{margin:0 0 4px;font-size:13px;color:var(--muted);font-weight:700}.tp2-v{margin:0;font-size:18px;font-weight:700}.tp2-line{margin:0 0 6px}" +
    ".tp2-read h2{font-size:26px;line-height:1.25;margin:0 0 4px}.tp2-read h2:focus{outline:none}.tp2-by{margin:0 0 16px;color:var(--muted);font-size:14px}.tp2-read .md,.tp2-read>p{max-width:72ch}.tp2-rev .rv-grid{margin-top:0}.tp2-count{margin:0 0 12px;font-size:18px;font-weight:700}" +
    ".dela .dela-modal.tp2-view{width:min(1000px,calc(100% - 24px));height:calc(100% - 24px);max-height:calc(100% - 24px);display:flex;flex-direction:column;padding:0;overflow:hidden}.tp2-view-head{padding:16px 18px;border-bottom:1px solid var(--line)}.tp2-view-head h2{margin:0;font-size:18px;overflow-wrap:anywhere}.tp2-view-head p{margin:2px 0 0}" +
    ".tp2-view-body{flex:1 1 auto;min-height:0;overflow:auto;background:var(--soft);display:grid;place-items:center;padding:12px;text-align:center}.tp2-view-body.tp2-frame{display:block;padding:0}.tp2-view-body iframe{width:100%;height:100%;border:0;background:#fff;display:block}.tp2-view-body img{max-width:100%;height:auto;display:block;margin:0 auto}" +
    ".dela .tp2-view .modal-foot{margin:0;padding:12px 18px;border-top:1px solid var(--line);align-items:center;gap:8px;flex-wrap:wrap}.tp2-view .modal-foot .grow{flex:1 1 160px}" +
    "@media (max-width:700px){.dela .tp2 .tp2-top,.dela.nl .tp2 .tp2-top{grid-template-columns:auto minmax(0,1fr);padding:18px}.tp2-bm{grid-column:1 / -1;justify-content:flex-start}.dela .tp2-photo{width:64px;height:64px;font-size:24px}.tp2-top h1{font-size:24px}.tp2-price{align-items:flex-start;text-align:left}.dela .dela-modal.tp2-view{width:100%;height:100%;max-height:100%;border-radius:0}}" +
    D.darkCss(".tp2 .tp2-promo-side{border-color:#a8365e}.tp2-fact,.tp2-chip{border-color:#3a3f50}"),
  ].join("");

  // Inter for DELA. Fonts must load at the page level to reach inside the shadow root.
  if (!document.getElementById("dela-font")) {
    var l = document.createElement("link");
    l.id = "dela-font";
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap";
    document.head.appendChild(l);
  }

  // Files that ship with this code version (logo and so on)
  // The widget found website logins for two different members saved in this browser (see DELA-App.php).
  // Returns the member IDs it saw, or null when there is no conflict.
  D.loginConflict = function (root) {
    var parts = String(root.getAttribute("data-why") || "").split(",");
    if (parts.indexOf("cookie_conflict") < 0) return null;
    var ids = parts.filter(function (p) { return p.indexOf("uids_") === 0; })[0];
    return ids ? ids.slice(5).split("_") : [];
  };
  // The site's own name in the help text, so it stays right when the address changes (lawfecta.co since 2026-11-11)
  var SITE_HOST = (typeof location !== "undefined" && location.hostname ? location.hostname : "this website").split("www.").join("");
  D.LOGIN_CONFLICT_TEXT = [
    "This browser has more than one website login saved, so Dela AI cannot tell which account is yours and does not sign anyone in.",
    "To fix it: 1. Log out of the website. 2. Clear this website's cookies: in Chrome, click the icon left of the web address, then Cookies and site data, then Manage on-device site data, and delete every " + SITE_HOST + " entry. In Safari or Firefox, open Settings, then Privacy, and remove the data for " + SITE_HOST + ". 3. Log in again with your own account and reload this page.",
    "Tip: test accounts are easiest in a private window, so your own login stays separate.",
  ];
  // Fix (step 98 check, 2026-11-29): the ChatGPT check opened the admin area while the test freelancer was signed in,
  // and the website's page said the owner was the one logged in there (an older owner login the browser still held).
  // DELA keeps no sign in between pages: each page signs in afresh from the website's login. So the browser
  // remembers which website member last used DELA here (number and first name only, until a DELA sign out), and the
  // admin area stops when the website now names a different member, instead of opening on what may be an old login.
  var WHO = "dela.who";
  function whoBd(me) { return me && me.person && me.person.bd_member_id != null ? String(me.person.bd_member_id) : ""; }
  D.whoSeen = function (me) {
    var bd = whoBd(me);
    if (!bd) return;
    try { localStorage.setItem(WHO, JSON.stringify({ bd: bd, name: String((me.person.name || "").split(" ")[0]).slice(0, 40), at: Date.now() })); } catch (e) { /* storage is off */ }
  };
  D.whoForget = function () { try { localStorage.removeItem(WHO); } catch (e) { /* storage is off */ } };
  // The member who used DELA in this browser before, when it is someone else and within one sign in's length; or null
  D.whoBefore = function (me, hours) {
    var bd = whoBd(me), w = null;
    try { w = JSON.parse(localStorage.getItem(WHO) || "null"); } catch (e) { w = null; }
    if (!bd || !w || !w.bd || String(w.bd) === bd) return null;
    if (!(Date.now() - Number(w.at || 0) < (Number(hours) > 0 ? Number(hours) : 8) * 3600000)) return null;
    return w;
  };
  D.asset = function (root, rel) { return (root.getAttribute("data-base") || "") + "/" + rel; };
  // The Lawfecta logo (Stacey 2026-11-09: the round mark everywhere the name shows). Also sets the browser tab icon
  // when the page has none of its own, so BD's site-wide icon is never replaced.
  D.logo = function (root, size) {
    if (!document.querySelector("link[rel~='icon']")) {
      var l = document.createElement("link"); l.rel = "icon"; l.type = "image/png"; l.href = D.asset(root, "brand/lawfecta-mark-192.png");
      document.head.appendChild(l);
    }
    var img = document.createElement("img");
    img.src = D.asset(root, "brand/lawfecta-mark-192.png"); img.alt = "Lawfecta"; img.className = "logo";
    if (size) { img.width = size; img.height = size; }
    return img;
  };
  // ---------- Step 101: the Talent profile page, shared by the member app and the public claim page ----------
  // Moved here from app/dela-app.js so the claim page shows a listing exactly as its Talent profile looks. The member
  // app keeps loading the data, editing, reviews and the attorney buttons, and hands them in through opts.
  D.ICONS = {
    filter: [["path", "M4 7h10"], ["path", "M18 7h2"], ["circle", "16", "7", "2"], ["path", "M4 17h2"], ["path", "M10 17h10"], ["circle", "8", "17", "2"]],
    shield: [["path", "M12 3l7 3v5c0 4.5-3 8.3-7 9.5C8 19.3 5 15.5 5 11V6l7-3z"]],
    meet: [["path", "M4 6h16v14H4z"], ["path", "M4 10h16"], ["path", "M8 3v5"], ["path", "M16 3v5"], ["path", "M12 13v3l2 1"]],
    plan: [["path", "M3 6h18v12H3z"], ["path", "M3 10h18"], ["path", "M7 15h4"]],
    home: [["path", "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"]],
    work: [["path", "M3 8h18v11H3z"], ["path", "M9 8V5h6v3"]],
    ask: [["path", "M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"]],
    earnings: [["path", "M12 3v18"], ["path", "M16 7.5C16 5.8 14.2 5 12 5s-4 1-4 3 2 2.6 4 3 4 1 4 3-1.8 3-4 3-4-.8-4-2.5"]],
    profile: [["circle", 12, 8, 4], ["path", "M4 21c0-4 3.6-6 8-6s8 2 8 6"]],
    agency: [["path", "M4 21V5l8-2v18"], ["path", "M12 9l8 2v10"], ["path", "M2 21h20"]],
    settings: [["path", "M4 6h16M4 12h16M4 18h16"], ["circle", 16, 6, 2], ["circle", 8, 12, 2], ["circle", 14, 18, 2]],
    help: [["circle", 12, 12, 9], ["path", "M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7"], ["path", "M12 17h.01"]],
    projects: [["path", "M3 6h6l2 2h10v11H3z"]],
    library: [["path", "M5 4h13v16H5z"], ["path", "M9 4v16"]],
    talent: [["circle", 11, 11, 6], ["path", "M20 20l-4.5-4.5"]],
    files: [["path", "M6 3h8l4 4v14H6z"], ["path", "M14 3v4h4"]],
    check: [["path", "M4 12l5 5L20 6"]],
    inbox: [["path", "M3 6h18v12H3z"], ["path", "M3 7l9 6 9-6"]],
    chat: [["path", "M4 5h16v11H10l-4 4v-4H4z"]],
    bell: [["path", "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"], ["path", "M10 20a2 2 0 0 0 4 0"]],
    more: [["circle", 5, 12, 1], ["circle", 12, 12, 1], ["circle", 19, 12, 1]],
    chev: [["path", "M9 6l6 6-6 6"]],
    collapse: [["path", "M15 6l-6 6 6 6"]],
    expand: [["path", "M4 5v14"], ["path", "M10 6l6 6-6 6"]],
    close: [["path", "M6 6l12 12M18 6L6 18"]],
    send: [["path", "M4 12l16-8-6 16-3-6z"]],
    swap: [["path", "M7 7h11l-3-3M17 17H6l3 3"]],
    out: [["path", "M10 4H5v16h5"], ["path", "M14 8l4 4-4 4M18 12H9"]],
    alert: [["path", "M12 4l9 16H3z"], ["path", "M12 10v4"], ["path", "M12 17v.5"]],
    bars: [["path", "M5 20v-7"], ["path", "M12 20V5"], ["path", "M19 20v-11"]],
    bolt: [["path", "M13 3L5 13h6l-1 8 8-10h-6z"]],
    pencil: [["path", "M4 20l1-4L16 5l3 3L8 19z"], ["path", "M14 7l3 3"]],
    full: [["path", "M4 9V4h5"], ["path", "M4 4l6 6"], ["path", "M20 15v5h-5"], ["path", "M20 20l-6-6"]],
    eye: [["path", "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"], ["circle", 12, 12, 3]],
    eyeoff: [["path", "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"], ["circle", 12, 12, 3], ["path", "M4 3l17 18"]],
    clock: [["circle", 12, 12, 9], ["path", "M12 7v5l3 2"]],
    plus: [["path", "M12 5v14M5 12h14"]],
    doc: [["path", "M7 3h7l4 4v14H7z"], ["path", "M14 3v4h4"], ["path", "M10 13h5M10 17h3"]],
    grid: [["path", "M4 4h6v6H4z"], ["path", "M14 4h6v6h-6z"], ["path", "M4 14h6v6H4z"], ["path", "M14 14h6v6h-6z"]],
    down: [["path", "M6 9l6 6 6-6"]],
    screen: [["path", "M3 5h18v11H3z"], ["path", "M9 20h6M12 16v4"], ["circle", 12, 10.5, 2]],
    image: [["path", "M4 5h16v14H4z"], ["path", "M4 16l5-5 4 4 3-3 4 4"], ["circle", 9, 9, 1.2]],
    bulb: [["path", "M9 17h6"], ["path", "M10 20h4"], ["path", "M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.1 1.1 1.9h5c.1-.8.5-1.4 1.1-1.9A6 6 0 0 0 12 3z"]],
    gavel: [["path", "M13 4l5 5"], ["path", "M10.5 6.5l5 5"], ["path", "M12 5.5l-6 6 3 3 6-6"], ["path", "M8 14l-5 5"]],
    list: [["path", "M9 6h11M9 12h11M9 18h11"], ["path", "M4 6h1M4 12h1M4 18h1"]],
    sparkles: [["path", "M14 3l1.9 5.1L21 10l-5.1 1.9L14 17l-1.9-5.1L7 10l5.1-1.9z"], ["path", "M6 14l1 2.6L9.6 17.6 7 18.6 6 21.2 5 18.6 2.4 17.6 5 16.6z"]],
    mic: [["path", "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"], ["path", "M6 11a6 6 0 0 0 12 0"], ["path", "M12 17v4M9 21h6"]],
    book: [["path", "M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5z"], ["path", "M12 6v13"]],
    target: [["circle", 12, 12, 8], ["circle", 12, 12, 3.5], ["path", "M12 12l8-8M17 4h3v3"]],
    wand: [["path", "M4 20L15 9"], ["path", "M13.5 7.5l3 3"], ["path", "M18 3v4M16 5h4"], ["path", "M8 3v2.5M6.75 4.25h2.5"], ["path", "M20 12v2.5M18.75 13.25h2.5"]],
    lock: [["path", "M6 11h12v9H6z"], ["path", "M9 11V8a3 3 0 0 1 6 0v3"]],
    // Step 109a: the new Library (areas, upload, record)
    folder: [["path", "M3 6.5h6l2 2h10V19H3z"]],
    layers: [["path", "M12 3l9 5-9 5-9-5z"], ["path", "M3 13l9 5 9-5"]],
    upload: [["path", "M12 15V4"], ["path", "M7 9l5-5 5 5"], ["path", "M4 15v5h16v-5"]],
    video: [["path", "M3 7h12v10H3z"], ["path", "M15 11l6-4v10l-6-4"]],
    grip: [["circle", 9, 6, 1], ["circle", 15, 6, 1], ["circle", 9, 12, 1], ["circle", 15, 12, 1], ["circle", 9, 18, 1], ["circle", 15, 18, 1]],
  };
  var SVG_NS = "http://www.w3.org/2000/svg"; // rules-ok: the SVG namespace name, not a web address DELA calls
  D.icon = function (name) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("class", "ic"); svg.setAttribute("aria-hidden", "true");
    (D.ICONS[name] || D.ICONS.chev).forEach(function (part) {
      var el = document.createElementNS(SVG_NS, part[0]);
      if (part[0] === "path") el.setAttribute("d", part[1]);
      else { el.setAttribute("cx", part[1]); el.setAttribute("cy", part[2]); el.setAttribute("r", part[3]); }
      svg.appendChild(el);
    });
    return svg;
  };
  // Step 50: light formatting in the profile's long text, turned into page elements one by one (never as HTML)
  D.MD_IMG = /!\[([^\]\n]{0,160})\]\(((?:img|art):[0-9a-f-]{36}\.(?:png|jpg)|web:\/[A-Za-z0-9._~%\/-]{1,300})\)/;
  // Step 114: a video in a community article, on a line of its own: !video(<YouTube, Vimeo or Loom address>)
  D.MD_VIDEO = /^!video\((https:\/\/[^\s()]{1,300})\)$/;
  D.videoEmbed = function (url) {
    var u = String(url || "").trim(), m;
    if (!/^https:\/\/[^\s<>"]+$/.test(u)) return null;
    m = /^https:\/\/(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})(?:[?&#\/][^\s]*)?$/.exec(u) || /^https:\/\/youtu\.be\/([A-Za-z0-9_-]{11})(?:[?&#\/][^\s]*)?$/.exec(u);
    if (m) return { site: "YouTube", embed: "https://www.youtube-nocookie.com/embed/" + m[1] };
    m = /^https:\/\/(?:www\.)?vimeo\.com\/(\d{6,12})(?:\/([0-9a-f]{6,16}))?(?:[?#][^\s]*)?$/.exec(u) || /^https:\/\/player\.vimeo\.com\/video\/(\d{6,12})(?:\?h=([0-9a-f]{6,16}))?$/.exec(u);
    if (m) return { site: "Vimeo", embed: "https://player.vimeo.com/video/" + m[1] + (m[2] ? "?h=" + m[2] : "") };
    m = /^https:\/\/(?:www\.)?loom\.com\/(?:share|embed)\/([0-9a-f]{32})(?:[?#][^\s]*)?$/.exec(u);
    if (m) return { site: "Loom", embed: "https://www.loom.com/embed/" + m[1] };
    return null;
  };
  // edit: the block shown inside the article editor (no player, so typing around it stays easy)
  D.mdVideo = function (url, edit) {
    var h = D.h, v = D.videoEmbed(url);
    if (!v) return null;
    if (edit) return h("div", { class: "md-vid md-vid-edit", contenteditable: "false", "data-vid": url }, h("span", { class: "md-vid-ic", "aria-hidden": "true", text: "▶" }), h("span", { text: " " + v.site + " video " }), h("span", { class: "small muted", text: url }));
    return h("div", { class: "md-vid", "data-vid": url }, h("iframe", { src: v.embed, title: v.site + " video", sandbox: "allow-scripts allow-same-origin allow-presentation allow-popups", allow: "fullscreen; picture-in-picture; encrypted-media", allowfullscreen: "", referrerpolicy: "strict-origin-when-cross-origin", loading: "lazy" }));
  };
  D.mdPicture = function (alt, ref, images) {
    var url = (images || {})[ref];
    return url ? D.h("img", { class: "md-img", src: url, alt: alt || "Picture on this profile", loading: "lazy", "data-ref": ref }) : D.h("span", { class: "small muted", text: "[Picture: " + (alt || "not available") + "]" });
  };
  D.mdInline = function (text, images) {
    var out = [], rest = String(text || ""), re = /(\*\*([^*\n]+)\*\*)|(\*([^*\n]+)\*)|(!\[([^\]\n]{0,160})\]\(((?:img|art):[0-9a-f-]{36}\.(?:png|jpg)|web:\/[A-Za-z0-9._~%\/-]{1,300})\))/;
    while (rest) {
      var m = re.exec(rest);
      if (!m) { out.push(document.createTextNode(rest)); break; }
      if (m.index) out.push(document.createTextNode(rest.slice(0, m.index)));
      if (m[1]) out.push(D.h("strong", { text: m[2] }));
      else if (m[3]) out.push(D.h("em", { text: m[4] }));
      else out.push(D.mdPicture(m[6], m[7], images));
      rest = rest.slice(m.index + m[0].length);
    }
    return out;
  };
  // opts.bullets: text written before step 50 in experience and education is one point per line, shown as a list
  D.mdRender = function (text, opts) {
    opts = opts || {};
    var h = D.h, lines = String(text || "").split("\n").map(function (l) { return l.replace(/\s+$/, ""); }), box = h("div", { class: "md" }), list = null, kind = "";
    var marked = lines.some(function (l) { return /^(#{1,4} |[-*] |[0-9]{1,2}[.)] )/.test(l.trim()) || D.MD_IMG.test(l); });
    var put = function (tag, cls, t) { list = null; kind = ""; box.appendChild(h(tag, cls ? { class: cls } : null, D.mdInline(t, opts.images))); };
    var item = function (k, cls, t) { if (!list || kind !== k) { list = h(k, cls ? { class: cls } : null); kind = k; box.appendChild(list); } list.appendChild(h("li", null, D.mdInline(t, opts.images))); };
    lines.forEach(function (raw) {
      var l = raw.trim(), m;
      if (!l) { list = null; kind = ""; return; }
      if (opts.videos && (m = D.MD_VIDEO.exec(l))) { var vb = D.mdVideo(m[1], opts.videos === "edit"); if (vb) { list = null; kind = ""; box.appendChild(vb); return; } }
      if ((m = /^(#{1,4}) (.+)$/.exec(l))) put(m[1].length <= 2 ? "h3" : "h4", "md-h", m[2]);
      else if ((m = /^[-*] (.+)$/.exec(l))) item("ul", "tp-lines", m[1]);
      else if ((m = /^[0-9]{1,2}[.)] (.+)$/.exec(l))) item("ol", "md-ol", m[1]);
      else if (opts.bullets && !marked) item("ul", "tp-lines", l);
      else put("p", "", l);
    });
    return box;
  };
  D.servicePrice = function (sv) {
    var a = sv.price_from_cents === undefined ? null : sv.price_from_cents, b = sv.price_to_cents === undefined ? null : sv.price_to_cents, per = sv.unit === "hour" ? " an hour" : "";
    if (a === null && b === null) return "";
    if (a !== null && b !== null && a !== b) return D.money(a) + " to " + D.money(b) + per;
    return (a !== null && b === null ? "From " : "") + D.money(a !== null ? a : b) + per;
  };
  D.lineList = function (text) { return String(text || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean); };

  // Experience without marks is a timeline only when every line is a role line: one role or kind of work, as members
  // write them ("Senior paralegal, family law firm, 2019 to now.", "Paralegal at Hart Law - 2019 to 2023",
  // "Litigation paralegal, small firms in Texas, eight years"), never a sentence about the work. A line is a role line when:
  // - it is at most ROLE_LINE_MAX characters long,
  // - it does not start with "I", "My", "We" or "Our" (that is a sentence about oneself),
  // - no sentence ends before the line does (a period, "!" or "?" followed by more words; a period after an
  //   abbreviation such as "Inc." or "St.", after one letter or inside "P.C." does not end a sentence), and
  // - it ends without a period, "!" or "?", or it carries a year or a length of time in figures ("2019", "8 years").
  var ROLE_LINE_MAX = 120;
  var ROLE_ABBR = ["inc", "co", "corp", "ltd", "llc", "llp", "pllc", "pc", "esq", "jr", "sr", "st", "mr", "mrs", "ms", "dr", "prof", "dept", "assoc", "univ", "no", "vs", "etc",
    "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec"];
  D.roleLine = function (line) {
    var l = String(line === null || line === undefined ? "" : line).trim();
    if (!l || l.length > ROLE_LINE_MAX) return false;
    if (/^(?:i|my|we|our)(?:\s|['\u2019])/i.test(l)) return false;
    var words = l.split(/\s+/), i, m, w;
    for (i = 0; i < words.length - 1; i++) {
      m = /^(.*?)([.!?])["')\]]*$/.exec(words[i]);
      if (!m) continue;
      if (m[2] !== ".") return false;
      w = m[1].replace(/^[("'\[]+/, "");
      if (ROLE_ABBR.indexOf(w.toLowerCase()) >= 0 || /^[A-Za-z]$/.test(w) || /^(?:[A-Za-z]\.)+[A-Za-z]$/.test(w)) continue;
      return false;
    }
    if (!/[.!?]["')\]]*$/.test(l)) return true;
    return /(?:^|[^0-9])(?:19|20)[0-9]{2}(?:[^0-9]|$)/.test(l) || /[0-9]\+?\s*(?:years?|yrs?|months?)\b/i.test(l);
  };
  // One text box of a profile (headline, summary, experience, education) as the public profile shows it. The profile
  // page below and the profile audit's proposals (step 149) both draw a box with this, so a proposal is read the way it
  // will be shown: the headline is one plain line; the summary keeps its headings, lists and bold words; experience
  // with marks is formatted text, without marks it is a timeline with one role for each line when every line is a
  // role line (D.roleLine) and paragraphs otherwise, so a sentence is never cut apart at " at " or " - "; education is
  // one point for each line.
  D.profileBox = function (key, text, images) {
    var h = D.h, t = String(text === null || text === undefined ? "" : text);
    if (key === "summary") return D.mdRender(t, { images: images });
    if (key === "education") return D.mdRender(t, { bullets: true, images: images });
    if (key !== "experience") return h("div", { text: t });
    var marked = t.split("\n").some(function (l) { return /^(#{1,4} |[-*] |[0-9]{1,2}[.)] )/.test(l.trim()) || D.MD_IMG.test(l) || /\*\*[^*]+\*\*/.test(l); });
    if (marked) return D.mdRender(t, { bullets: true, images: images });
    var lines = D.lineList(t);
    // Sentences and paragraphs: one paragraph for each line, as the summary shows plain text
    if (!lines.length || !lines.every(D.roleLine)) return D.mdRender(t, { images: images });
    var entry = function (line) {
      var parts = String(line).split(/\s+[\u2014\u2013-]\s+/), dur = parts.length > 1 && /[0-9]/.test(parts[parts.length - 1]) ? parts.pop() : "", main = parts.join(" - "), at = main.split(/\s+at\s+/i);
      return { title: at[0], sub: [at.length > 1 ? at.slice(1).join(" at ") : "", dur].filter(Boolean).join(" · ") };
    };
    return h("ul", { class: "tp-timeline" }, lines.map(function (l) { var e = entry(l); return h("li", null, h("b", { text: e.title }), e.sub ? h("span", { class: "tp-tl-sub", text: e.sub }) : null); }));
  };

  // The profile itself: the header and the tabs, appended to host. x is the /freelancers/profile data.
  // o: own (the member's own page), self (own and editing), dirty, idx (the category index), tab and onTab(name),
  // editBtn(key, host), editPart(key, host, btn), photoEdit(), acts { bookmark, call, msg, invite } (nodes),
  // articlesWrite, portfolioSelf(card), openSample(file, msg), loadReviews(box, average), claim (the public claim page).
  // On the claim page, x.example_parts lists the text parts that are examples, and each service, promotion or article
  // with example: true is marked "Example".
  D.profilePage = function (host, x, o) {
    o = o || {};
    var h = D.h, icon = D.icon, own = !!o.own, self = !!o.self, dirty = !!o.dirty, idx = o.idx || { byKey: {}, path: function () { return []; } };
    var editBtn = function (key, el) { return o.editBtn ? o.editBtn(key, el) : null; };
    var exParts = x.example_parts || [];
    var exMark = function (on) { return on ? h("span", { class: "badge held tp-example", text: "Example" }) : null; };
    var titled = function (tag, title, ex) { return h(tag, null, title, ex ? " " : null, exMark(ex)); };
    var rv = x.reviews || {}, n = rv.count || 0, verified = x.verification === "verified";
    var acts = o.acts || {};
    var headBox = h("div", { id: "tp-headline" });
    if (x.headline) headBox.appendChild(h("p", { class: "tp-headline" }, x.headline, exParts.indexOf("headline") >= 0 ? " " : null, exMark(exParts.indexOf("headline") >= 0)));
    else if (self) headBox.appendChild(h("p", { class: "muted tp-headline", text: "No headline yet. Attorneys read this line first." }));
    var hb = editBtn("headline", headBox); if (hb) headBox.appendChild(hb);
    var org = (x.agencies || []).join(", ") || x.company || "";
    var liMark = function () { return h("span", { class: "tp-li", "aria-hidden": "true", text: "in" }); };
    // ChatGPT check 2026-12-09: a check with the Team reads "in progress", not "not completed"
    var checking = !verified && x.verification === "pending";
    var checkWords = verified ? "LinkedIn check completed" : checking ? "LinkedIn check in progress" : "LinkedIn check not completed";
    // "Not taking new work" only when the member says so; a profile still waiting for its check is not "not taking work"
    var notTaking = x.availability !== undefined && x.availability !== null && x.availability !== "" ? x.availability === "unavailable" : !x.available_now;
    var meta = [h("span", { class: verified ? "tp-check" : "muted tp-check" }, liMark(), verified ? checkWords + " " : checkWords, verified ? h("span", { class: "tp-okdot", "aria-hidden": "true", text: "✓" }) : null),
      h("span", { class: n ? "" : "muted" }, n && rv.average ? h("span", { class: "talent-star", "aria-hidden": "true", text: "★ " }) : null, !n ? "No reviews yet" : rv.average ? rv.average + " out of 5 · " + n + (n === 1 ? " review" : " reviews") : n + (n === 1 ? " review" : " reviews")),
      x.capacity_hours_week ? h("span", null, icon("clock"), " " + x.capacity_hours_week + " hours/week") : null, x.timezone ? h("span", null, icon("clock"), " " + D.tzLabel(x.timezone)) : null,
      org ? h("span", null, icon("agency"), " " + org) : null, x.state ? h("span", { text: "Based in " + x.state }) : null,
      !notTaking || o.claim ? null : h("span", { class: "badge held", text: "Not taking new work right now" })].filter(Boolean);
    var hasActs = !!(acts.bookmark || acts.call || acts.msg || acts.invite || (self && !dirty && o.photoEdit));
    var head = h("div", { class: "card tp-head" },
      h("div", { class: "tp-head-grid", style: hasActs ? null : "grid-template-columns:auto minmax(0,1fr)" },
        x.photo_url ? h("img", { class: "talent-photo tp-photo", src: x.photo_url, alt: "Photo of " + x.name }) : h("span", { class: "talent-photo tp-photo none", "aria-hidden": "true", text: String(x.name || "?").trim().charAt(0).toUpperCase() }),
        h("div", null, h("h1", { style: "margin:0", text: x.name }),
          o.nameNote && /\s[A-Z]\.$/.test(x.name || "") ? h("div", { class: "small muted", id: "tp-name-note", text: "The last name shows once you have hired this freelancer." }) : null, headBox, h("div", { class: "tp-meta" }, meta)),
        !hasActs ? null : h("div", { class: "tp-head-acts" }, self && !dirty && o.photoEdit ? o.photoEdit() : null,
          h("div", { class: "row tp-top-acts", style: "gap:8px;flex-wrap:wrap;justify-content:flex-end" }, acts.bookmark ? h("span", { id: "tp-bookmark", class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center" }, acts.bookmark) : null, acts.call || null, acts.msg || null),
          acts.invite ? h("div", { class: "talent-acts tp-invite" }, acts.invite) : null)));
    host.appendChild(head);
    var promos = x.promotions || [];
    var arts = x.articles || null;
    var tab = o.tab || "overview";
    // Step 112 (Stacey 2026-12-10): a Promotions tab. Shown when the member has a current promotion, and always to the
    // member while editing their own page (o.promotionsOwn), so they can add one; attorneys and the attorney preview
    // never see an empty one.
    // The tab is behind the switch fl_promotions (x.promotions_tab, the viewer's switch); off, promotions stay inside Services
    var promoTab = x.promotions_tab === true, promoSelf = promoTab && self && !!o.promotionsOwn;
    var TABS = [["overview", "Overview"], ["services", "Services"]].concat(promoTab ? [["promotions", "Promotions" + (promos.length ? " (" + promos.length + ")" : "")]] : []).concat([["experience", "Experience"], ["portfolio", "Work samples"], ["articles", "Articles" + (arts && arts.length ? " (" + arts.length + ")" : "")], ["reviews", "Reviews" + (n ? " (" + n + ")" : "")]])
      .filter(function (tb) { return tb[0] !== "portfolio" || self || o.claim || !x.samples_allowed || (x.samples || []).length > 0; })
      .filter(function (tb) { return tb[0] !== "promotions" || promos.length > 0 || promoSelf; })
      .filter(function (tb) { return tb[0] !== "articles" || (arts && (arts.length > 0 || own)); });
    if (!TABS.some(function (tb) { return tb[0] === tab; })) tab = "overview";
    var panel = h("div", { class: "tp-panel", role: "tabpanel", id: "tp-panel", tabindex: "0" });
    var bar = h("div", { class: "tp-tabs", role: "tablist", "aria-label": "Sections of " + x.name + "'s profile" });
    var btns = TABS.map(function (tb, i) {
      var b = h("button", { type: "button", role: "tab", id: "tp-tab-" + tb[0], "aria-controls": "tp-panel", "aria-selected": String(tab === tb[0]), tabindex: tab === tb[0] ? "0" : "-1" }, tb[1]);
      b.addEventListener("click", function () { pick(i, false); });
      /* Arrow keys move between tabs, Home and End jump to the ends (the W3C tabs pattern) */
      b.addEventListener("keydown", function (e) {
        var to = e.key === "ArrowRight" ? (i + 1) % TABS.length : e.key === "ArrowLeft" ? (i + TABS.length - 1) % TABS.length : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : -1;
        if (to >= 0) { e.preventDefault(); pick(to, true); }
      });
      bar.appendChild(b); return b;
    });
    function pick(i, focus) {
      tab = TABS[i][0];
      if (o.onTab) o.onTab(tab);
      btns.forEach(function (b, k) { b.setAttribute("aria-selected", String(k === i)); b.setAttribute("tabindex", k === i ? "0" : "-1"); });
      if (focus) btns[i].focus();
      panel.setAttribute("aria-labelledby", "tp-tab-" + tab);
      D.clear(panel); SECTIONS[tab]();
    }
    function card(title, ex) { var c = h("section", { class: "card" }, titled("h2", title, ex)); panel.appendChild(c); return c; }
    function chips(list) { return h("div", { class: "talent-tags" }, list.map(function (v) { return h("span", { class: "talent-tag", text: v }); })); }
    function none(c, text) { c.appendChild(h("p", { class: "muted", text: text })); }
    function catGroups() {
      var groups = {}, order = [];
      (x.categories || []).forEach(function (k) { var c = idx.byKey[k]; if (!c) return; var top = idx.byKey[c.top], g = top ? top.name : "Other"; if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(idx.path(k).slice(1).join(" › ")); });
      return order.map(function (g) { return [g, groups[g]]; });
    }
    function glance(col) {
      var q = h("section", { class: "card" }, h("h2", { text: "At a glance" })); col.appendChild(q);
      var qf = [["clock", "Hours", x.capacity_hours_week ? x.capacity_hours_week + " hours/week" + (x.availability === "limited" ? " (limited right now)" : "") : ""], ["clock", "Usual hours", x.hours || ""], ["clock", "Time zone", x.timezone ? D.tzLabel(x.timezone) : ""], ["agency", "Agency", org]].filter(function (r) { return r[2]; });
      if (qf.length) q.appendChild(h("ul", { class: "tp-glance" }, qf.map(function (r) { return h("li", null, icon(r[0]), h("span", { class: "sr", text: r[1] + ": " }), h("span", { text: r[2] })); }))); else none(q, "Nothing added yet.");
      var v = h("section", { class: "card", id: "tp-check" }, h("h2", { class: "tp-check-h" }, liMark(), checkWords)); col.appendChild(v);
      v.appendChild(h("p", { class: "small", style: "margin:0", text: (verified ? "Lawfecta completed the LinkedIn check." : checking ? "Lawfecta is checking this member's LinkedIn profile." : "Lawfecta has not completed this member's LinkedIn check.") + " Experience, education and skills are provided by the member." }));
      v.appendChild(h("details", { class: "small", style: "margin-top:8px" }, h("summary", { style: "cursor:pointer;font-weight:700", text: "What the check covers" }),
        h("p", { text: D.HELP && D.HELP.verified ? D.HELP.verified : "The Lawfecta Team checked that this member is who they say they are. The Help page says what is checked." }),
        h("p", { text: "It does not mean Lawfecta checked a license, a certificate or each job listed, and it does not promise the member fits your project." })));
    }
    function tagRows(el, withAreas) {
      var rows = [["skills", "Skills", x.skills || []], ["software", "Software", x.software || []]];
      if (withAreas) { rows.push(["", "Practice area", x.practice_areas || []]); catGroups().forEach(function (g) { rows.push(["", g[0], g[1]]); }); }
      rows = rows.filter(function (r) { return r[2].length || (self && r[0]); });
      if (!rows.length) return null;
      var c = h("section", { class: "card tp-rows" }); el.appendChild(c);
      rows.forEach(function (r) {
        var val = h("div", { class: "tp-row-v", id: r[0] ? "tp-" + r[0] : null });
        if (r[2].length) val.appendChild(chips(r[2])); else none(val, r[0] === "skills" ? "No skills listed yet." : "No tools chosen yet.");
        var eb = r[0] ? editBtn(r[0], val) : null; if (eb) val.appendChild(eb);
        c.appendChild(h("div", { class: "tp-row" }, h("h3", { class: "tp-row-k" }, r[1], r[0] && exParts.indexOf(r[0]) >= 0 ? " " : null, exMark(r[0] && exParts.indexOf(r[0]) >= 0)), val));
      });
      return c;
    }
    var svcRow = function (sv, wide, eb) {
      var price = D.servicePrice(sv);
      if (!wide) return h("div", { class: "tp-svc" }, h("span", { class: "tp-tile", "aria-hidden": "true" }, icon("doc")), h("div", { class: "grow" }, h("h3", { style: "margin:0" }, sv.title, sv.example ? " " : null, exMark(sv.example)), h("p", { class: "small", style: "margin:2px 0 0", text: price ? price + " · Indicative pricing" : "No price given" }), sv.for_whom ? h("p", { class: "small muted", style: "margin:2px 0 0", text: sv.for_whom }) : null));
      return h("div", { class: "tp-svc" }, h("span", { class: "tp-tile", "aria-hidden": "true" }, icon("doc")), h("div", { class: "grow" }, h("h3", { style: "margin:0" }, sv.title, sv.example ? " " : null, exMark(sv.example)), sv.for_whom ? h("p", { class: "small", style: "margin:4px 0 0", text: sv.for_whom }) : null),
        h("div", { class: "tp-svc-p" }, price ? h("b", { text: price }) : h("span", { class: "small muted", text: "No price given" }), price ? h("span", { class: "small muted", text: "Indicative range" }) : null), eb || null);
    };
    var SECTIONS = {
      overview: function () {
        var left = h("div"), right = h("div");
        panel.appendChild(h("div", { class: "tp-two" }, left, right));
        var into = function (col, title, ex) { var c = h("section", { class: "card" }, titled("h2", title, ex)); col.appendChild(c); return c; };
        if (x.summary || self) {
          var a = into(left, "About", exParts.indexOf("summary") >= 0), aBody = h("div", { id: "tp-summary" }); a.appendChild(aBody);
          if (x.summary) aBody.appendChild(D.profileBox("summary", x.summary, x.images)); else none(aBody, "No summary yet. Say what you do and who you do it for.");
          var sb = editBtn("summary", aBody); if (sb) aBody.appendChild(sb);
        }
        if ((x.services || []).length) {
          var ps = into(left, "Services");
          x.services.slice(0, 6).forEach(function (sv) { ps.appendChild(svcRow(sv, false)); });
        }
        tagRows(left, true);
        if (!left.children.length) none(into(left, "About"), x.name + " has not written a summary yet.");
        glance(right);
        if (promos.length) {
          var pc = into(right, promos.length === 1 ? "Current promotion" : "Current promotions");
          promos.slice(0, 2).forEach(function (pr) { pc.appendChild(h("p", { style: "margin:4px 0" }, h("b", { text: pr.title }), pr.example ? " " : null, exMark(pr.example), pr.ends ? h("span", { class: "small muted", text: " Through " + D.date(pr.ends) }) : null)); });
          pc.appendChild(h("button", { class: "ghost small", type: "button", id: "tp-see-promotions", onclick: function () { var i = TABS.map(function (t) { return t[0]; }).indexOf(promoTab ? "promotions" : "services"); if (i >= 0) pick(i, true); } }, "See promotions"));
        }
      },
      services: function () {
        var c = card("Services offered");
        c.appendChild(h("p", { class: "small muted", text: "Indicative pricing. Final scope and price are agreed in the proposal." }));
        if (!(x.services || []).length) none(c, self ? "No services yet. Say what you do, for whom, and your usual price." : x.name + " has not listed services yet.");
        (x.services || []).forEach(function (sv) {
          var eb = self && !dirty && o.editPart ? h("button", { class: "ghost small", type: "button", "aria-label": "Edit the service " + sv.title }, icon("pencil"), " Edit service") : null;
          if (eb) eb.addEventListener("click", function () { o.editPart("services", c, eb); });
          c.appendChild(svcRow(sv, true, eb));
        });
        if (self && !dirty && o.editPart) { var add = h("button", { class: "ghost small tp-add", type: "button", id: "tp-edit-services", "aria-label": "Add or edit services" }, icon("plus"), " Add service"); add.addEventListener("click", function () { o.editPart("services", c, add); }); c.appendChild(add); }
        if (!promoTab && promos.length) SECTIONS.promotions();
      },
      experience: function () {
        var left = h("div"), right = h("div");
        panel.appendChild(h("div", { class: "tp-two" }, left, right));
        var ex = D.lineList(x.experience), ed = D.lineList(x.education);
        var into = function (title, exm) { var c = h("section", { class: "card" }, titled("h2", title, exm)); left.appendChild(c); return c; };
        if (ex.length || self) {
          var exB = h("div", { id: "tp-experience" }); into("Professional experience", exParts.indexOf("experience") >= 0).appendChild(exB);
          if (!ex.length) none(exB, "Nothing here yet. Add where you worked and what you did, one point per line.");
          else exB.appendChild(D.profileBox("experience", x.experience, x.images));
          var xb = editBtn("experience", exB); if (xb) exB.appendChild(xb);
        }
        tagRows(left, false);
        if (ed.length) { var edB = h("div", { id: "tp-education" }); into("Education and credentials", exParts.indexOf("education") >= 0).appendChild(edB); edB.appendChild(D.profileBox("education", x.education, x.images)); var eb = editBtn("education", edB); if (eb) edB.appendChild(eb); }
        else if (self) {
          var hostE = h("div", { id: "tp-education" }), addE = editBtn("education", hostE);
          if (addE) { D.clear(addE); addE.appendChild(icon("plus")); addE.appendChild(document.createTextNode(" Add education or training")); addE.className = "ghost small tp-add"; hostE.appendChild(addE); }
          hostE.appendChild(h("span", { class: "small muted", text: "This empty section is hidden in attorney preview." }));
          left.appendChild(h("section", { class: "card tp-empty" }, h("h2", { text: "Education" }), hostE));
        }
        if (!left.children.length) none(into("Experience"), x.name + " has not added experience or qualifications yet.");
        else left.appendChild(h("p", { class: "small muted", style: "margin:8px 0 0", text: "Experience and qualifications are provided by the member." }));
        glance(right);
      },
      articles: function () {
        var c = card("Articles");
        // Stacey 2026-12-01: the website's own article pages (the dashboard menu is hidden there), only for plans that may write one
        // Step 114: with the article editor on, both buttons open DELA's own screens (never the website's member area)
        if (own && o.articlesWrite && o.articleEditor) c.appendChild(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center" },
          h("button", { class: "blue small", type: "button", id: "tp-article-write", onclick: function () { o.articleEditor(""); } }, "Write an article"),
          h("button", { class: "ghost small", type: "button", id: "tp-article-manage", onclick: function () { o.articleManage(); } }, "Manage my articles")));
        else if (own && o.articlesWrite) c.appendChild(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center" },
          h("a", { class: "btn small blue", id: "tp-article-write", href: o.articlesWrite, target: "_blank", rel: "noopener" }, "Write an article on the Lawfecta website"),
          o.articlesManage ? h("a", { class: "btn small ghost", id: "tp-article-manage", href: o.articlesManage, target: "_blank", rel: "noopener" }, "Manage my articles") : null,
          h("span", { class: "small muted", text: "Opens in a new tab. New articles show here within the hour." })));
        else if (own && o.articlesMinPlan) c.appendChild(h("p", { id: "tp-article-plan" }, h("span", { class: "small", text: "Writing community articles on the Lawfecta website comes with the " + o.articlesMinPlan + " membership or higher on the website. " }),
          h("a", { class: "btn small ghost", id: "tp-article-upgrade", href: o.articlesUpgrade || "/account/upgrade", target: "_blank", rel: "noopener" }, "Upgrade on the Lawfecta website")));
        if (x.articles_ok === false) { none(c, "The articles could not be read from the website just now."); return; }
        if (!arts.length) { none(c, own ? "You have not published a community article yet." : x.name + " has not published an article yet."); return; }
        arts.forEach(function (a) {
          // Step 114: an article written in DELA shows with its headings, pictures and videos
          if (a.body) {
            var full = D.mdRender(a.body, { images: a.images || {}, videos: true }), shortTxt = a.text.length > 400;
            var wrapA = h("div", { class: "tp-art-body", style: "margin:6px 0 0" }, shortTxt ? h("p", { style: "white-space:pre-wrap;margin:0", text: a.text.slice(0, 400) + "..." }) : full);
            var moreA = shortTxt ? h("button", { class: "linkish small", type: "button", "aria-expanded": "false" }, "Read the whole article") : null;
            if (moreA) moreA.addEventListener("click", function () { var open = moreA.getAttribute("aria-expanded") === "true"; D.clear(wrapA); wrapA.appendChild(open ? h("p", { style: "white-space:pre-wrap;margin:0", text: a.text.slice(0, 400) + "..." }) : full); moreA.textContent = open ? "Read the whole article" : "Show less"; moreA.setAttribute("aria-expanded", String(!open)); });
            c.appendChild(h("div", { class: "tp-item" }, h("b", { text: a.title }), a.at ? h("span", { class: "small muted", text: " " + D.date(a.at) }) : null, wrapA, moreA));
            return;
          }
          var long = a.text.length > 400, body = h("p", { style: "white-space:pre-wrap;margin:6px 0 0", text: long ? a.text.slice(0, 400) + "..." : a.text });
          var more = long ? h("button", { class: "linkish small", type: "button", "aria-expanded": "false" }, "Read the whole article") : null;
          if (more) more.addEventListener("click", function () { var open = more.getAttribute("aria-expanded") === "true"; body.textContent = open ? a.text.slice(0, 400) + "..." : a.text; more.textContent = open ? "Read the whole article" : "Show less"; more.setAttribute("aria-expanded", String(!open)); });
          c.appendChild(h("div", { class: "tp-item" }, h("b", { text: a.title }), a.example ? " " : null, exMark(a.example), a.at ? h("span", { class: "small muted", text: " " + D.date(a.at) }) : null, body, more));
        });
        c.appendChild(h("p", { class: "small muted", style: "margin:8px 0 0", text: "Articles are written by the member. Contact details are not shown." }));
      },
      portfolio: function () {
        var c = card("Work samples");
        if (self && o.portfolioSelf) { o.portfolioSelf(c); return; }
        if (o.claim) { none(c, "Work samples you choose to share show here, such as a redacted template or checklist you made."); return; }
        var list = function (files, opener) {
          c.appendChild(h("p", { class: "small muted", text: "Samples the member chose to show. Members confirm they hold no client information. They open inside Lawfecta for a few minutes at a time." }));
          files.forEach(function (f) {
            var msg = h("span", { class: "small muted", role: "status" });
            c.appendChild(h("div", { class: "tp-item row", style: "flex-wrap:wrap;gap:8px" }, h("span", { class: "grow" }, h("b", { text: f.name }), h("span", { class: "small muted", text: " " + String(f.ext || "").toUpperCase() + (f.size_bytes && o.sizeText ? ", " + o.sizeText(f.size_bytes) : "") })),
              msg, opener ? h("button", { class: "ghost small", type: "button", "aria-label": "Open the sample " + f.name, onclick: function () { opener(f, msg); } }, "Open sample") : null));
          });
        };
        if (!x.samples_allowed) { none(c, "Work samples are shown to members who hire."); return; }
        if (!(x.samples || []).length) { none(c, x.name + " has not shown any work samples yet."); return; }
        list(x.samples, o.openSample || null);
      },
      reviews: function () {
        var box = h("div", { id: "tp-rev" }); panel.appendChild(box);
        if (o.claim || !o.loadReviews) { box.appendChild(h("section", { class: "card" }, h("h2", { text: "Reviews" }), h("p", { class: "muted", text: "Reviews from attorneys show here after your first completed job on Lawfecta. Only attorneys you worked with can review you." }))); return; }
        o.loadReviews(box, rv.average);
      },
      promotions: function () {
        var c = card("Promotions");
        // Step 112b: the member's own promotions are added, changed and removed in DELA, only while editing their own page
        if (promoSelf && o.promotionAdd) c.appendChild(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px" },
          h("button", { class: "blue small", type: "button", id: "tp-promotion-add", onclick: function () { o.promotionAdd(null); } }, "Add a promotion")));
        else if (promoSelf && o.promotionsMinPlan) c.appendChild(h("p", { id: "tp-promotion-plan" }, h("span", { class: "small", text: "Adding promotions comes with the " + o.promotionsMinPlan + " membership or higher on the Lawfecta website. " }),
          h("a", { class: "btn small ghost", id: "tp-promotion-upgrade", href: o.promotionsUpgrade || "/account/upgrade", target: "_blank", rel: "noopener" }, "Upgrade on the Lawfecta website")));
        if (x.promotions_ok === false && !promos.length) { none(c, "The promotions could not be read from the website just now."); return; }
        if (!promos.length) { none(c, self ? "You have no current promotions. Attorneys do not see this tab until you add one." : x.name + " has no current promotions."); return; }
        c.appendChild(h("p", { class: "small muted", text: "Offers this member posted on Lawfecta. The price and scope of a job are confirmed in the proposal and the agreement." }));
        promos.forEach(function (pr) {
          c.appendChild(h("div", { class: "tp-item" }, h("h3", { style: "margin:0" }, pr.title, pr.example ? " " : null, exMark(pr.example)), D.lineList(pr.text).map(function (l) { return h("p", { class: "small", style: "margin:4px 0 0", text: l }); }),
            h("p", { class: "small", style: "margin:6px 0 0" }, pr.code ? h("span", null, "Code: ", h("b", { text: pr.code }), pr.ends ? " | " : "") : null, pr.ends ? "Ends " + D.date(pr.ends) : "No end date given"),
            promoSelf && pr.id ? h("div", { class: "row", style: "gap:6px;flex-wrap:wrap;margin-top:6px" }, o.promotionAdd ? h("button", { class: "ghost small", type: "button", "aria-label": "Edit " + pr.title, onclick: function () { o.promotionAdd(pr); } }, "Edit") : null, o.promotionRemove ? o.promotionRemove(pr) : null) : null));
        });
      }
    };
    host.appendChild(bar); host.appendChild(panel);
    panel.setAttribute("aria-labelledby", "tp-tab-" + tab);
    SECTIONS[tab]();
    return { pick: function (name) { var i = TABS.map(function (t) { return t[0]; }).indexOf(name); if (i >= 0) pick(i, false); } };
  };

  // Step 152 (docs/briefs/step-152-attorney-profile-redesign.md): the profile as an attorney sees it, in the new design.
  // Drawn only with the switch talent_profile_v2 on for the viewer, for an attorney's view from Talent and for the
  // owner's "Preview as attorney". D.profilePage above is left as it is: the owner's editing page, the public claim
  // page and the Team's claim preview keep using it. Same data (GET /freelancers/profile), same buttons, same rules.
  // o: idx (the category index), tab and onTab(name), article and onArticle(index or null), nameNote, sizeText,
  // preview (the owner's preview: the three buttons are shown switched off), acts { bookmark, call, msg, invite } (nodes),
  // openFile(file, button), loadReviews(box, average).
  D.profilePageV2 = function (host, x, o) {
    o = o || {};
    var h = D.h, icon = D.icon, idx = o.idx || { byKey: {}, path: function () { return []; } };
    var rv = x.reviews || {}, n = rv.count || 0, total = n + (Number(x.past_client_reviews) || 0), verified = x.verification === "verified";
    var acts = o.acts || {}, agency = x.is_agency === true, preview = !!o.preview;
    var org = (x.agencies || []).join(", ") || x.company || "";
    var first = agency ? "" : String(x.name || "").trim().split(" ")[0] || "this member";
    var checking = !verified && x.verification === "pending";
    var checkWords = verified ? "LinkedIn check completed" : checking ? "LinkedIn check in progress" : "LinkedIn check not completed";
    var notTaking = x.availability !== undefined && x.availability !== null && x.availability !== "" ? x.availability === "unavailable" : !x.available_now;
    var promos = x.promotions || [], arts = x.articles || [], samples = x.samples_allowed ? (x.samples || []) : [], services = x.services || [];
    var promoTab = x.promotions_tab === true, lim = x.overview || {}, svcMax = lim.services || 1, artMax = lim.articles || 1, sampMax = lim.samples || 1, promoMax = lim.promotions || 1;
    var plural = function (k, one, many) { return k + " " + (k === 1 ? one : many); };
    var reviewWords = total ? plural(total, "review", "reviews") : "No reviews yet";
    var liMark = function () { return h("span", { class: "tp-li", "aria-hidden": "true", text: "in" }); };
    var arrow = function () { return h("span", { "aria-hidden": "true", text: " \u2192" }); };
    var go = function (label, to, id) { return h("button", { class: "tp2-link", type: "button", id: id || null, onclick: function () { open(to); } }, label, arrow()); };
    var cut = function (t, max) {
      t = String(t || "").trim();
      if (t.length <= max) return t;
      var s = t.slice(0, max), k = Math.max(s.lastIndexOf(". "), s.lastIndexOf("! "), s.lastIndexOf("? "));
      if (k > max * 0.4) return s.slice(0, k + 1);
      k = s.lastIndexOf(" ");
      return s.slice(0, k > 0 ? k : max) + "...";
    };
    // "Specializes in": the member's practice areas and the website categories they chose, each named once
    var special = (function () {
      var seen = {}, out = [];
      (x.practice_areas || []).concat((x.categories || []).map(function (k) { var p = idx.byKey[k] ? idx.path(k) : []; return p.length ? p[p.length - 1] : ""; })).forEach(function (v) {
        v = String(v || "").trim(); var key = v.toLowerCase();
        if (v && !seen[key]) { seen[key] = true; out.push(v); }
      });
      // A name that is also one of the member's software tools or skills is left to that row, so nothing shows twice
      var other = {}; (x.software || []).concat(x.skills || []).forEach(function (v) { other[String(v || "").trim().toLowerCase()] = true; });
      return out.filter(function (v) { return !other[v.toLowerCase()]; });
    })();
    var hasExpertise = special.length > 0 || (x.skills || []).length > 0 || (x.software || []).length > 0;
    var hasExperience = D.lineList(x.experience).length > 0 || D.lineList(x.education).length > 0 || hasExpertise;

    // ---------- The top card ----------
    // With no review yet the top card says nothing about reviews: "Trust & reviews" and the Reviews tab say it once each
    var links = [total ? go(reviewWords, "reviews", "tp2-top-reviews") : null,
      promos.length ? go(plural(promos.length, "current promotion", "current promotions"), promoTab ? "promotions" : "services", "tp2-top-promos") : null];
    var top = h("section", { class: "card tp2-top", "aria-label": "About " + x.name },
      x.photo_url ? h("img", { class: "talent-photo tp2-photo", src: x.photo_url, alt: "Photo of " + x.name }) : h("span", { class: "talent-photo tp2-photo none", "aria-hidden": "true", text: String(x.name || "?").trim().charAt(0).toUpperCase() }),
      h("div", { class: "tp2-id" },
        h("p", { class: "tp2-kicker", text: (agency ? "Agency" : "Freelancer") + (org ? " \u00b7 " + org : "") }),
        h("h1", { text: x.name }),
        o.nameNote && /\s[A-Z]\.$/.test(x.name || "") ? h("p", { class: "small muted", id: "tp-name-note", style: "margin:2px 0 0", text: "The last name shows once you have hired this freelancer." }) : null,
        x.headline ? h("p", { class: "tp2-headline", text: x.headline }) : null,
        h("ul", { class: "tp2-facts" },
          h("li", { class: verified ? "tp2-ok" : null }, liMark(), checkWords, verified ? h("span", { class: "tp-okdot", "aria-hidden": "true", text: "\u2713" }) : null),
          x.timezone ? h("li", null, icon("clock"), D.tzLabel(x.timezone)) : null,
          x.capacity_hours_week ? h("li", null, icon("clock"), x.capacity_hours_week + " hours/week") : null,
          notTaking ? h("li", null, h("span", { class: "badge held", text: "Not taking new work right now" })) : null),
        links.some(Boolean) ? h("div", { class: "tp2-links" }, links) : null),
      acts.bookmark ? h("div", { class: "tp2-bm", id: "tp-bookmark" }, acts.bookmark) : null);

    // ---------- Tabs ----------
    var tab = o.tab || "overview", article = typeof o.article === "number" ? o.article : null;
    var TABS = [["overview", "Overview", 0],
      services.length || (!promoTab && promos.length) ? ["services", "Services", 0] : null,
      promoTab && promos.length ? ["promotions", "Promotions", promos.length] : null,
      hasExperience ? ["experience", "Experience", 0] : null,
      !x.samples_allowed || samples.length ? ["portfolio", "Portfolio", samples.length] : null,
      arts.length ? ["articles", "Articles", arts.length] : null,
      ["reviews", "Reviews", total]].filter(Boolean);
    var has = function (name) { return TABS.some(function (tb) { return tb[0] === name; }); };
    if (!has(tab)) tab = "overview";
    if (tab !== "articles" || !arts[article]) article = null;
    var panel = h("div", { class: "tp2-main", role: "tabpanel", id: "tp2-panel", tabindex: "0" });
    var bar = h("div", { class: "tp2-tabs", role: "tablist", "aria-label": "Sections of " + x.name + "'s profile" });
    var btns = TABS.map(function (tb, i) {
      var b = h("button", { type: "button", role: "tab", id: "tp2-tab-" + tb[0], "aria-controls": "tp2-panel", "aria-selected": String(tab === tb[0]), tabindex: tab === tb[0] ? "0" : "-1" }, tb[1], tb[2] ? h("span", { class: "tp2-n", text: String(tb[2]) }) : null);
      b.addEventListener("click", function () { pick(i, false); });
      /* Arrow keys move between tabs, Home and End jump to the ends (the W3C tabs pattern) */
      b.addEventListener("keydown", function (e) {
        var to = e.key === "ArrowRight" ? (i + 1) % TABS.length : e.key === "ArrowLeft" ? (i + TABS.length - 1) % TABS.length : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : -1;
        if (to >= 0) { e.preventDefault(); pick(to, true); }
      });
      bar.appendChild(b); return b;
    });
    function draw() { panel.setAttribute("aria-labelledby", "tp2-tab-" + tab); D.clear(panel); SECTIONS[tab](); }
    function pick(i, focus) {
      tab = TABS[i][0]; article = null;
      if (o.onArticle) o.onArticle(null);
      if (o.onTab) o.onTab(tab);
      btns.forEach(function (b, k) { b.setAttribute("aria-selected", String(k === i)); b.setAttribute("tabindex", k === i ? "0" : "-1"); });
      if (focus) { btns[i].focus(); if (btns[i].scrollIntoView) btns[i].scrollIntoView({ block: "nearest" }); }
      draw();
    }
    // A link on the page ("All services", "Read reviews") opens its tab and puts the keyboard on that tab
    function open(name) { var i = TABS.map(function (t) { return t[0]; }).indexOf(name); if (i >= 0) pick(i, true); }

    // ---------- Parts used by more than one tab ----------
    function card(title, to, toLabel, cls) {
      var c = h("section", { class: "card" + (cls ? " " + cls : "") }, h("div", { class: "tp2-ch" }, h("h2", { text: title }), to && has(to) ? go(toLabel, to) : null));
      panel.appendChild(c); return c;
    }
    function chips(list) { return h("ul", { class: "tp2-chips" }, list.map(function (v) { return h("li", { class: "tp2-chip", text: v }); })); }
    function expertise() {
      if (!hasExpertise) return;
      var c = card("Expertise & capabilities");
      [["Specializes in", special], ["Professional skills", x.skills || []], ["Software & tools", x.software || []]].forEach(function (r) {
        if (r[1].length) c.appendChild(h("div", { class: "tp2-kv" }, h("h3", { text: r[0] }), chips(r[1])));
      });
    }
    function svcRow(sv) {
      var price = D.servicePrice(sv);
      return h("li", { class: "tp2-svc" }, h("div", { class: "grow" }, h("h3", { text: sv.title }), sv.for_whom ? h("p", { class: "small", text: sv.for_whom }) : null),
        h("div", { class: "tp2-price" }, price ? h("b", { text: price }) : h("span", { class: "small muted", text: "No price given" }), price ? h("span", { class: "small muted", text: "Indicative range" }) : null));
    }
    function fileRow(f) {
      var b = h("button", { class: "tp2-btn tp2-ghost tp2-small", type: "button", "aria-label": "Preview " + f.name }, "Preview");
      b.addEventListener("click", function () { if (o.openFile) o.openFile(f, b); });
      return h("li", { class: "tp2-file" }, h("span", { class: "tp2-ext", "aria-hidden": "true", text: String(f.ext || "file").toUpperCase().slice(0, 4) }),
        h("div", { class: "grow" }, h("b", { text: f.name }), h("p", { class: "small muted", text: String(f.ext || "").toUpperCase() + (f.size_bytes && o.sizeText ? " \u00b7 " + o.sizeText(f.size_bytes) : "") })), b);
    }
    function promoCard(pr) {
      var codeEl = pr.code ? h("span", { class: "tp2-code", text: pr.code }) : null, said = h("span", { class: "small muted", role: "status" });
      var copy = pr.code ? h("button", { class: "tp2-btn tp2-ghost tp2-small", type: "button", "aria-label": "Copy the promotion code " + pr.code }, "Copy") : null;
      // "Copied" is said only when the browser confirms it. When it cannot copy, the code is selected for the reader to copy.
      if (copy) copy.addEventListener("click", function () {
        var sel = function () {
          try { var r = document.createRange(); r.selectNodeContents(codeEl); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) { /* the code stays readable */ }
          said.textContent = "The code is selected. Copy it with your keyboard.";
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(pr.code).then(function () { said.textContent = "Copied"; }, sel); else sel();
      });
      var text = D.lineList(pr.text);
      return h("article", { class: "card tp2-promo" },
        h("div", { class: "tp2-promo-h" }, h("p", { text: "Current promotion" }), h("h3", { text: pr.title })),
        h("div", { class: "tp2-promo-b" },
          pr.code || pr.ends ? h("div", { class: "tp2-promo-facts" },
            pr.code ? h("div", { class: "tp2-fact" }, h("p", { class: "tp2-k", text: "Promotion code" }), h("div", { class: "tp2-fact-row" }, codeEl, copy), said) : null,
            pr.ends ? h("div", { class: "tp2-fact" }, h("p", { class: "tp2-k", text: "Offer ends" }), h("p", { class: "tp2-v", text: D.date(pr.ends) })) : null) : null,
          text.length ? h("div", null, h("p", { class: "tp2-k", text: "What attorneys get" }), text.map(function (l) { return h("p", { class: "tp2-line", text: l }); })) : null,
          h("p", { class: "small muted", style: "margin:0", text: "The price and scope of a job are confirmed in the proposal and the agreement." })));
    }
    // The start of the experience text for the Overview: its first paragraph cut at a sentence, or its first lines
    function experienceGlance() {
      var lines = [], raw = String(x.experience || "").split("\n");
      for (var i = 0; i < raw.length; i++) {
        var l = raw[i].trim(), skip = /^#{1,4} /.test(l) || l.indexOf("![") === 0 || l.indexOf("!video(") === 0;
        if (!l || skip) { if (lines.length) break; continue; }
        lines.push(l);
      }
      var inner = function (m, words) { return words; };
      var clean = function (l) { return l.replace(/^([-*] |[0-9]{1,2}[.)] )/, "").replace(/\*\*([^*]+)\*\*/g, inner).replace(/\*([^*\s][^*]*)\*/g, inner); };
      if (!lines.length) return null;
      if (lines.length === 1) return h("p", { style: "margin:0", text: cut(clean(lines[0]), 320) });
      return h("ul", { class: "tp2-lines" }, lines.slice(0, 3).map(function (l) { return h("li", { text: cut(clean(l), 160) }); }));
    }

    var SECTIONS = {
      overview: function () {
        if (x.summary) card(agency ? "How we can help your firm" : "How I can help your firm").appendChild(D.mdRender(x.summary, { images: x.images }));
        if (services.length) {
          var sc = card("Services", "services", "All services");
          sc.appendChild(h("ul", { class: "tp2-list" }, services.slice(0, svcMax).map(svcRow)));
        }
        var eg = experienceGlance();
        if (eg) { var ec = card("Experience at a glance", "experience", "Full experience"); ec.appendChild(eg); ec.appendChild(h("p", { class: "small muted", style: "margin:10px 0 0", text: "Member-reported experience." })); }
        expertise();
        if (samples.length) card("Portfolio", "portfolio", "View portfolio").appendChild(h("ul", { class: "tp2-list" }, samples.slice(0, sampMax).map(fileRow)));
        if (arts.length) {
          var ac = card("Professional insights", "articles", "All articles");
          ac.appendChild(h("ul", { class: "tp2-list" }, arts.slice(0, artMax).map(function (a, i) {
            return h("li", { class: "tp2-art" }, h("div", { class: "grow" }, a.at ? h("p", { class: "small muted", text: D.date(a.at) }) : null, h("h3", { text: a.title })),
              h("button", { class: "tp2-link", type: "button", "aria-label": "Read the article " + a.title, onclick: function () { read(i); } }, "Read article", arrow()));
          })));
        }
        var rc = card("Reviews", total ? "reviews" : "", "Read reviews");
        rc.appendChild(h("p", { class: total ? null : "muted", style: "margin:0", text: total ? reviewWords : "No reviews yet. A review can only be left after a completed Lawfecta engagement, so a new member starts with none." }));
      },
      services: function () {
        if (services.length) {
          var c = card("Services");
          c.appendChild(h("p", { class: "small muted", style: "margin:0 0 4px", text: "Indicative pricing. Final scope and price are agreed in the proposal." }));
          c.appendChild(h("ul", { class: "tp2-list" }, services.map(svcRow)));
        }
        if (!promoTab && promos.length) promos.forEach(function (pr) { panel.appendChild(promoCard(pr)); });
      },
      promotions: function () {
        panel.appendChild(h("h2", { class: "sr", text: "Promotions" }));
        promos.forEach(function (pr) { panel.appendChild(promoCard(pr)); });
      },
      experience: function () {
        var ex = D.lineList(x.experience), ed = D.lineList(x.education);
        var marked = String(x.experience || "").split("\n").some(function (l) { return /^(#{1,4} |[-*] |[0-9]{1,2}[.)] )/.test(l.trim()) || D.MD_IMG.test(l) || /\*\*[^*]+\*\*/.test(l); });
        if (ex.length) {
          var c = card("Experience & qualifications");
          if (marked) c.appendChild(D.mdRender(x.experience, { bullets: true, images: x.images }));
          else c.appendChild(h("ul", { class: "tp2-lines" }, ex.map(function (l) { return h("li", { text: l }); })));
        }
        if (ed.length) card("Education and credentials").appendChild(D.mdRender(x.education, { bullets: true, images: x.images }));
        if (ex.length || ed.length) panel.appendChild(h("p", { class: "small muted", style: "margin:0 0 16px", text: "Experience and qualifications are provided by the member." }));
        expertise();
      },
      portfolio: function () {
        var c = card("Portfolio");
        if (!x.samples_allowed) { c.appendChild(h("p", { class: "muted", style: "margin:0", text: "Work samples are shown to members who hire." })); return; }
        c.appendChild(h("p", { class: "small muted", style: "margin:0 0 4px", text: "Samples the member chose to show. Members confirm they hold no client information. A sample opens inside Lawfecta. Nothing is downloaded unless you choose \"Download original\"." }));
        c.appendChild(h("ul", { class: "tp2-list" }, samples.map(fileRow)));
      },
      articles: function () {
        if (article !== null) { reader(article); return; }
        var c = card("Articles");
        c.appendChild(h("ul", { class: "tp2-list" }, arts.map(function (a, i) {
          return h("li", { class: "tp2-art tp2-art-full" }, h("div", { class: "grow" }, h("h3", { text: a.title }), a.at ? h("p", { class: "small muted", text: D.date(a.at) }) : null, a.text ? h("p", { class: "tp2-excerpt", text: cut(a.text, 220) }) : null),
            h("button", { class: "tp2-link", type: "button", id: "tp2-read-" + i, "aria-label": "Read the article " + a.title, onclick: function () { read(i); } }, "Read article", arrow()));
        })));
        c.appendChild(h("p", { class: "small muted", style: "margin:10px 0 0", text: "Articles are written by the member. Contact details are not shown." }));
      },
      reviews: function () {
        var box = h("div", { id: "tp-rev", class: "tp2-rev" }); panel.appendChild(box);
        if (o.loadReviews) o.loadReviews(box, rv.average);
      }
    };
    // One article on its own reading screen, inside the Articles tab. Back returns to the list, on the same article.
    function read(i) {
      if (tab !== "articles") { var k = TABS.map(function (t) { return t[0]; }).indexOf("articles"); if (k < 0) return; pick(k, false); }
      article = i; if (o.onArticle) o.onArticle(i);
      draw();
      var t = panel.querySelector(".tp2-read h2"); if (t) t.focus();
      if (bar.scrollIntoView) bar.scrollIntoView({ block: "start" });
    }
    function reader(i) {
      var a = arts[i];
      var back = h("button", { class: "tp2-link", type: "button", id: "tp2-read-back" }, h("span", { "aria-hidden": "true", text: "\u2190 " }), first ? "Back to " + first + "'s articles" : "Back to the articles");
      back.addEventListener("click", function () { article = null; if (o.onArticle) o.onArticle(null); draw(); var b = panel.querySelector("#tp2-read-" + i); if (b) { b.focus(); if (b.scrollIntoView) b.scrollIntoView({ block: "center" }); } });
      panel.appendChild(h("p", { style: "margin:0 0 10px" }, back));
      panel.appendChild(h("article", { class: "card tp2-read" },
        h("h2", { tabindex: "-1", text: a.title }),
        h("p", { class: "tp2-by", text: [a.at ? D.date(a.at) : "", x.name].filter(Boolean).join(" \u00b7 ") }),
        a.body ? D.mdRender(a.body, { images: a.images || {}, videos: true }) : h("p", { style: "white-space:pre-wrap;margin:0", text: a.text }),
        h("p", { class: "small muted", style: "margin:16px 0 0", text: "Articles are written by the member. Contact details are not shown." })));
    }

    // ---------- The right column, on every tab ----------
    var side = h("aside", { class: "tp2-side", "aria-label": "Contact and working details" });
    var act = [acts.call, acts.msg, acts.invite].filter(Boolean);
    if (preview) act = ["Book a call", "Send message", "Invite to gig"].map(function (t) { return h("button", { type: "button", disabled: true }, t); });
    act.forEach(function (b, i) { b.className = "tp2-btn " + (i === 0 ? "tp2-primary" : "tp2-ghost"); });
    if (act.length) side.appendChild(h("section", { class: "card tp2-connect" }, h("h2", { text: agency ? "Connect with this agency" : "Connect with " + first }),
      h("div", { class: "tp2-acts" }, act),
      // What the server answered when a button could not do its work (a member who is not taking new conversations, for
      // one). It stays here; the short notice at the bottom of the screen goes after a few seconds.
      preview ? null : h("p", { class: "small", id: "tp2-connect-say", "data-person": x.person_id || "", style: "margin:12px 0 0;font-weight:700", hidden: true }),
      h("p", { class: "small muted", id: preview ? "tp2-preview-note" : null, style: "margin:12px 0 0", text: preview ? "Attorneys use these to reach you." : "Connect and arrange engagements through Lawfecta." })));
    var rows = [["Hours", x.capacity_hours_week ? x.capacity_hours_week + " hours/week" + (x.availability === "limited" ? " (limited right now)" : "") : "", "Reported capacity"],
      ["Usual hours", x.hours || ""], ["Time zone", x.timezone ? D.tzLabel(x.timezone) : ""], [(x.agencies || []).length ? "Agency" : "Company", org], ["Location", x.state ? "Based in " + x.state : ""]].filter(function (r) { return r[1]; });
    if (rows.length) side.appendChild(h("section", { class: "card" }, h("h2", { text: "Availability & working details" }),
      h("dl", { class: "tp2-dl" }, rows.map(function (r) { return h("div", null, h("dt", { text: r[0] }), h("dd", null, r[1], r[2] ? h("span", { class: "small muted", text: r[2] }) : null)); }))));
    side.appendChild(h("section", { class: "card", id: "tp-check" }, h("h2", { text: "Trust & reviews" }),
      h("p", { class: "tp2-check" }, liMark(), checkWords),
      h("p", { class: "small", style: "margin:8px 0 0", text: (verified ? "Lawfecta completed the LinkedIn check." : checking ? "Lawfecta is checking this member's LinkedIn profile." : "Lawfecta has not completed this member's LinkedIn check.") + " Experience, education and skills are provided by the member." }),
      h("details", { class: "small", style: "margin-top:8px" }, h("summary", { style: "cursor:pointer;font-weight:700", text: "What the check covers" }),
        // Step 152 fix 4 (Stacey's retest of 2026-12-25): the same names as the line above it, "Lawfecta" and "the LinkedIn
        // check", so the two do not read as two different checks. It says what the check is, whatever its state.
        h("p", { text: "In the LinkedIn check, Lawfecta confirms the member's identity and their LinkedIn profile. It does not rate the quality of their work." }),
        h("p", { text: "It does not mean Lawfecta checked a license, a certificate or each job listed, and it does not promise the member fits your project." })),
      h("div", { class: "tp2-side-rev" }, h("p", { class: total ? null : "muted", style: "margin:0;font-weight:700", id: "tp2-side-count", text: reviewWords }), total ? go("Read reviews", "reviews", "tp2-side-reviews") : null)));
    if (promos.length) side.appendChild(h("section", { class: "card tp2-promo-side" }, h("h2", { text: promos.length === 1 ? "Current promotion" : "Current promotions" }),
      promos.slice(0, promoMax).map(function (pr) {
        return h("div", { class: "tp2-ps" }, h("p", { class: "tp2-ps-t", text: pr.title }),
          pr.code ? h("div", { class: "tp2-ps-code" }, h("span", { class: "tp2-ps-k", text: "Promotion code" }), h("span", { class: "tp2-code", text: pr.code })) : null,
          pr.ends ? h("p", { class: "tp2-ps-end" }, h("span", { class: "tp2-ps-k", text: "Offer ends" }), " " + D.date(pr.ends)) : null);
      }),
      h("button", { class: "tp2-btn tp2-onbrand", type: "button", id: "tp-see-promotions", onclick: function () { open(promoTab ? "promotions" : "services"); } }, promos.length === 1 ? "View promotion" : "View promotions", arrow())));

    host.appendChild(h("div", { class: "tp2" }, top, side, bar, panel));
    draw();
    return { pick: function (name) { var i = TABS.map(function (t) { return t[0]; }).indexOf(name); if (i >= 0) pick(i, false); }, tab: function () { return tab; } };
  };
})();
