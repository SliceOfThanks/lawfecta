// DELA claim page (docs/briefs/step-101-claim-in-dela.md). Loaded by the DELA-Claim widget on the website's /claim page.
// Anyone can open it, with no login: the person proves the listing is theirs with a code emailed to the listing's
// address. The page never shows the listing's email or phone. Claiming needs no password; choosing one afterwards is
// how the person signs in to the website, and from there to DELA.
(function () {
  var D = window.DELA;
  var root = document.getElementById("dela-claim");
  if (!D || !root) return;
  var h = D.h;
  var api = D.client(root);
  var mounted = D.mount(root);
  var app = mounted.app;
  var shadow = mounted.shadow;
  shadow.appendChild(h("style", { text:
    ".dela{padding-bottom:24px;min-height:0}.cl-wrap{max-width:1040px;margin:0 auto}.cl-form{max-width:420px}.cl-form input{width:100%;display:block}" +
    ".cl-code{letter-spacing:6px;font-size:22px;text-align:center}.cl-status{margin-top:12px}.cl-status:empty{display:none}" +
    ".cl-acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}.cl-about{white-space:pre-line;overflow-wrap:anywhere}.dela h1:focus,.dela h2:focus{outline:none}"
  }));

  var params = {};
  try { var q = new URLSearchParams(location.search); params = { c: q.get("c") || "", m: q.get("m") || "" }; } catch (e) { params = { c: "", m: "" }; }
  // The link names the listing: a private link from the team (c), or the listing's own page button (m)
  function who() { return params.c ? { c: params.c } : { m: params.m }; }
  function rid() { return "cl-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10); }
  function withWho(extra) { var o = who(); for (var k in extra) o[k] = extra[k]; return o; }

  var WORDS = {
    link_not_valid: "This claim link is not valid. Check that you opened the whole link from the email.",
    claims_off: "Claiming listings is not open yet. Please try again later.",
    claimed: "This listing has already been claimed. Sign in on the website with its email address.",
    removed: "This listing is no longer available.",
    inactive: "This listing is no longer available.",
    not_claim: "This listing cannot be claimed here.",
    cannot_email: "The email on this listing cannot receive a code. Contact Lawfecta, and the team will correct it and send you a new link.",
    too_soon: "A code was sent a moment ago. Wait a minute before asking for another.",
    code_wrong: "That code is not right. Check the newest email from Lawfecta and try again.",
    code_expired: "That code has run out. Ask for a new one.",
    too_many_tries: "Too many tries. Wait 30 minutes, then ask for a new code.",
    no_code: "Ask for a code first.",
    already_member: "This email address already belongs to another account on the website. Sign in to that account instead.",
    website_unreachable: "The website did not answer, so nothing was changed. Please try again in a few minutes.",
    password_short: "Use at least 10 characters, with a letter and a number.",
    password_link: "This step has run out. Use \"Forgot password\" on the website's sign-in page instead.",
    paused: "Dela AI is paused for a moment. Please try again in a few minutes."
  };
  function say(box, reason, bad) {
    D.clear(box).appendChild(h("p", { class: "notice" + (bad === false ? " ok" : " bad"), role: "alert", text: WORDS[reason] || reason || "That did not go through. Please try again in a minute." }));
  }
  function page(kids) {
    var main = h("main", { class: "wrap cl-wrap" }, kids);
    D.clear(app).appendChild(main);
    var first = main.querySelector("h1,h2");
    if (first) { first.setAttribute("tabindex", "-1"); first.focus(); }
    return main;
  }
  function plain(title, text) { page([h("div", { class: "card" }, h("h1", { text: title }), h("p", { text: text }))]); }

  // The listing in DELA's public profile look. Only the fields the api gives back, none of them contact details.
  function listingCard(l) {
    var name = l.kind === "agency" ? (l.company || l.name) : l.name;
    var place = [l.city, l.state].filter(Boolean).join(", ");
    var initials = String(name || "?").split(" ").map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase();
    return h("section", { class: "card tp", id: "cl-listing", "aria-labelledby": "cl-name" },
      h("div", { class: "tp-head" }, h("div", { class: "row", style: "gap:14px;align-items:center;flex-wrap:wrap" },
        h("div", { class: "avatar tp-photo", "aria-hidden": "true", text: initials }),
        h("div", null,
          h("h2", { id: "cl-name", style: "margin:0", text: name || "Your listing" }),
          l.kind !== "agency" && l.company ? h("div", { class: "muted", text: l.company }) : null,
          h("div", { class: "muted small", text: [{ freelancer: "Legal professional", attorney: "Attorney", agency: "Agency" }[l.kind] || "", l.category, place].filter(Boolean).join(", ") })))),
      l.description ? h("p", { class: "cl-about", text: l.description }) : null,
      l.website ? h("p", { class: "small muted", text: "Website: " + l.website }) : null);
  }

  /* The band and a one-line summary of the listing stay on every step (check 101) */
  var current = null;
  function band() {
    return h("div", { class: "hero" }, h("p", { class: "eyebrow", text: "Lawfecta" }), h("h1", { text: "Claim your Lawfecta listing" }),
      current ? h("p", { id: "cl-summary", text: [current.kind === "agency" ? (current.company || current.name) : current.name, [current.city, current.state].filter(Boolean).join(", ")].filter(Boolean).join(", ") }) : null);
  }
  function start(r) {
    var l = r.listing || {};
    current = l;
    var status = h("div", { class: "cl-status", "aria-live": "polite" });
    var claimBtn = h("button", { type: "button", id: "cl-claim" }, "This is me, claim it");
    var removeBtn = h("button", { class: "ghost", type: "button", id: "cl-remove" }, "Remove me");
    claimBtn.onclick = function () { ask("claim", claimBtn, status); };
    removeBtn.onclick = function () { ask("remove", removeBtn, status); };
    /* Freelancers and agencies see their listing exactly as their Talent profile looks to attorneys, drawn by the same
       code as Talent (D.profilePage). Sections marked Example show what they could add. */
    var profileBox = null;
    if (r.profile && D.profilePage) {
      profileBox = h("div", { class: "tp", id: "cl-profile" });
      D.profilePage(profileBox, r.profile, { claim: true });
    }
    var hasExamples = r.profile && ((r.profile.example_parts || []).length || (r.profile.services || []).concat(r.profile.promotions || [], r.profile.articles || []).some(function (v) { return v.example; }));
    page([
      h("div", { class: "hero" }, h("p", { class: "eyebrow", text: "Lawfecta" }), h("h1", { text: "Claim your Lawfecta listing" }),
        h("p", { text: "Lawfecta made this listing from public information. Claim it to make it yours, or ask us to remove it." })),
      profileBox ? null : listingCard(l),
      h("div", { class: "card", id: "cl-claim-card" },
        h("h2", { text: "Claim this listing" }),
        h("p", { id: "cl-listing-line" }, h("strong", { text: l.kind === "agency" ? (l.company || l.name || "") : (l.name || "") }), [l.kind === "attorney" ? l.company : "", l.city, l.state].filter(Boolean).length ? ", " + [l.kind === "attorney" ? l.company : "", l.city, l.state].filter(Boolean).join(", ") : ""),
        h("p", { text: r.can_email
          ? "We will email a 6-digit code to " + (r.email_hint || "the address on this listing") + ". Only that inbox can claim or remove this listing. You do not need a password to claim it."
          : WORDS.cannot_email }),
        r.trial_words ? h("p", { class: "small", text: r.trial_words }) : null,
        r.can_email ? h("div", { class: "cl-acts" }, claimBtn, removeBtn) : null, status),
      profileBox ? h("div", { class: "card", id: "cl-profile-note" }, h("h2", { text: "Your profile on Lawfecta" }),
        h("p", { text: "This is how attorneys see you in Lawfecta's Talent search once you claim this listing and finish your profile." + (hasExamples ? " Sections marked Example show what you could add. They are not part of your listing until you write your own." : "") })) : null,
      profileBox,
      h("p", { class: "small muted", text: "Never put sensitive data in your listing: Social Security numbers, government ID numbers, account numbers, health information or passwords." })
    ]);
  }

  // Step 2: the code goes to the listing's email, then the person types it in
  function ask(purpose, btn, status) {
    btn.disabled = true;
    api.post("/public/claim/code", withWho({ purpose: purpose, request_id: rid() })).then(function (r) {
      btn.disabled = false;
      if (!r || !r.ok) { say(status, r && r.reason); return; }
      codeStep(purpose, r.sent_to);
    }).catch(function () { btn.disabled = false; say(status, ""); });
  }
  function codeStep(purpose, sentTo) {
    var status = h("div", { class: "cl-status", "aria-live": "polite" });
    var input = h("input", { id: "cl-code-box", class: "cl-code", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", "aria-describedby": "cl-code-help" });
    var go = h("button", { type: "submit", id: "cl-confirm" }, purpose === "remove" ? "Remove my listing" : "Claim my listing");
    var again = h("button", { class: "ghost", type: "button", id: "cl-again" }, "Send a new code");
    var form = h("form", { class: "cl-form" },
      h("label", { for: "cl-code-box", text: "Code from the email" }), input,
      h("p", { class: "small muted", id: "cl-code-help", text: "We sent it to " + (sentTo || "the listing's email") + ". It can take a minute to arrive. Check your spam folder too." }),
      h("div", { class: "cl-acts" }, go, again), status);
    form.onsubmit = function (e) {
      e.preventDefault();
      var code = String(input.value || "").split(" ").join("");
      if (code.length !== 6) { say(status, "code_wrong"); return; }
      go.disabled = true;
      api.post(purpose === "remove" ? "/public/claim/remove" : "/public/claim/confirm", withWho({ code: code, request_id: rid() })).then(function (r) {
        go.disabled = false;
        if (!r || !r.ok) { say(status, r && r.reason); return; }
        if (purpose === "remove") plain("Your listing is removed", "It no longer shows on the Lawfecta website, and we will not list you again. Thank you for telling us.");
        else claimed(r);
      }).catch(function () { go.disabled = false; say(status, ""); });
    };
    again.onclick = function () { ask(purpose, again, status); };
    page([band(), h("div", { class: "card" }, h("h2", { text: purpose === "remove" ? "Remove your listing" : "Claim your listing" }), form)]);
    input.focus();
  }

  // Step 3: the listing is theirs. A password is offered so they can sign in; it is never needed to claim.
  function claimed(r) {
    var status = h("div", { class: "cl-status", "aria-live": "polite" });
    /* No minlength: the browser's own pop-up would hide the page's message (check 101) */
    var pw = h("input", { id: "cl-pw", type: "password", autocomplete: "new-password", "aria-describedby": "cl-pw-help" });
    var save = h("button", { type: "submit", id: "cl-pw-save" }, "Save my password");
    var form = h("form", { class: "cl-form" }, h("label", { for: "cl-pw", text: "Choose a password" }), pw,
      h("p", { class: "small muted", id: "cl-pw-help", text: "At least 10 characters, with a letter and a number. You will use it with " + (r.email_hint || "your email") + " to sign in. If you skip this, use \"Forgot password\" on the website's sign-in page later." }),
      h("div", { class: "cl-acts" }, save, h("a", { class: "btn ghost", id: "cl-skip", href: r.forgot_url || "/login" }, "Skip for now")), status);
    form.onsubmit = function (e) {
      e.preventDefault();
      var v = String(pw.value || "");
      if (v.length < 10 || !/[A-Za-z]/.test(v) || !/[0-9]/.test(v)) { say(status, "password_short"); return; }
      save.disabled = true;
      api.post("/public/claim/password", { t: r.set_token, password: v }).then(function (x) {
        save.disabled = false;
        if (!x || !x.ok) { say(status, x && x.reason); return; }
        page([band(), h("div", { class: "card" }, h("h2", { text: "Your password is saved" }),
          h("p", { text: "Sign in on the website with " + (r.email_hint || "your email") + " and the password you just chose. Dela AI opens after you sign in." }),
          h("div", { class: "cl-acts" }, h("a", { class: "btn blue", id: "cl-signin", href: x.login_url || "/login" }, "Sign in")))]);
      }).catch(function () { save.disabled = false; say(status, ""); });
    };
    page([band(), h("div", { class: "card" },
      h("h2", { text: "Your listing is yours" }),
      h("p", { text: r.trial_started ? "You are on the Free plan with a " + r.trial_days + "-day " + r.trial_plan + " trial." : "You are on the Free plan." }),
      r.kind === "attorney" ? h("p", { text: "Attorneys do not show in Talent. You can post gigs and hire from Dela AI." })
        : h("p", { text: "Attorneys can find you in Talent once your profile is ready: finish your profile, pass the LinkedIn check and confirm your availability." }),
      form)]);
  }

  /* Step 101, public profiles (Stacey 2026-12-01: "The old profiles should never show"): the website's profile pages send
     visitors to /profile?m=MEMBER, served by this same widget. A claim listing goes on to its claim page; a member who
     shows in Talent gets their Talent profile; anyone else a short card. No contact details. */
  var onProfile = /\/profile\/?$/.test(location.pathname);
  function profilePage(r) {
    if (r.mode === "profile" && r.profile && D.profilePage) {
      var box = h("div", { class: "tp", id: "pp-profile" });
      D.profilePage(box, r.profile, { claim: false });
      page([h("div", { class: "hero" }, h("p", { class: "eyebrow", text: "Lawfecta" }), h("h1", { text: r.profile.name }),
          h("p", { text: "A legal professional on Lawfecta. Attorneys invite and hire through Dela AI, Lawfecta's workspace." })),
        box,
        h("div", { class: "card", id: "pp-hire" }, h("h2", { text: "Work with " + String(r.profile.name || "").split(" ")[0] }),
          h("p", { text: "Attorneys on Lawfecta invite, message and hire from this profile in Dela AI. Sign in to continue." }),
          h("div", { class: "cl-acts" }, h("a", { class: "btn blue", id: "pp-open", href: r.hire_url || "/dela" }, "Open in Dela AI")))]);
      return;
    }
    var c = r.card || {}, place = [c.city, c.state].filter(Boolean).join(", ");
    page([h("div", { class: "hero" }, h("p", { class: "eyebrow", text: "Lawfecta" }), h("h1", { text: c.name || "Lawfecta member" }),
        h("p", { text: [{ attorney: "Attorney", agency: "Agency", freelancer: "Legal professional" }[c.kind] || "", c.company, place].filter(Boolean).join(", ") })),
      h("div", { class: "card", id: "pp-card" }, c.headline ? h("p", { text: c.headline }) : null,
        h("p", { class: "muted", text: c.kind === "attorney" ? "This attorney is a member of Lawfecta." : "This member's Lawfecta profile is not complete yet. Check back soon." }))]);
  }
  if (!params.c && !params.m) { plain(onProfile ? "Lawfecta profile" : "Claim your Lawfecta listing", onProfile ? "This profile address is not complete." : WORDS.link_not_valid); return; }
  if (onProfile) {
    page([h("p", { class: "muted", text: "Loading the profile..." })]);
    api.get("/public/profile?m=" + encodeURIComponent(params.m)).then(function (r) {
      if (r && r.ok && r.mode === "claim") { location.replace("/claim?m=" + encodeURIComponent(params.m)); return; }
      if (!r || !r.ok) { plain("Lawfecta profile", r && r.reason === "too_soon" ? WORDS.too_soon : "This profile is not available."); return; }
      profilePage(r);
    }).catch(function () { plain("Lawfecta profile", "This page could not load. Please refresh the page."); });
    return;
  }
  page([h("p", { class: "muted", text: "Loading your listing..." })]);
  var path = params.c ? "/public/claim?c=" + encodeURIComponent(params.c) : "/public/claim?m=" + encodeURIComponent(params.m);
  api.get(path).then(function (r) {
    /* A member who is not a claim listing (or is no longer one) has a profile page instead */
    if (r && !r.ok && (r.reason === "not_claim" || r.reason === "claimed") && params.m) { location.replace("/profile?m=" + encodeURIComponent(params.m)); return; }
    if (!r || !r.ok) { plain("Claim your Lawfecta listing", WORDS[(r && r.reason) || "link_not_valid"] || WORDS.link_not_valid); return; }
    start(r);
  }).catch(function () { plain("Claim your Lawfecta listing", "This page could not load. Please refresh the page."); });
})();
