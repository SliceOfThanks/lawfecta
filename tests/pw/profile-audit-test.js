// Browser test of step 149 (docs/briefs/step-149-profile-audit.md, switches profile_audit and profile_audit_score): the
// profile audit by Dela AI on the freelancer Profile page. Switch off: nothing new on the page, and "Write with Dela AI"
// writes straight into the box as before. Switch on: the button beside "Preview profile", the card (a third column on a
// wide page, a folded card above "Profile sections" on a narrow one), a run, the six rows that open one at a time, a
// rewrite beside "Your text now", "Use this" (the box, "Unsaved changes", "In your draft"), "Undo", the member's own save,
// the line about a changed profile and "Rerun audit", the rerun that is off when nothing changed, "Dismiss" and
// "Restore", questions and a draft, "Nothing to add" on Education, the row under a box, "Go to section", "Try again",
// compare before use for "Write with Dela AI", the score block only with profile_audit_score on, the held score, an
// empty profile, an attorney who sees none of it, and a 390-wide screen where nothing runs off the side.
// The AI is the stand-in of tests/pw/server.ts (playbookAnswer, "Step 149").
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/profile-audit-test.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
// Paula (Freelancer Pro) has a thin profile and no education; Hal's summary promises a result; Emmy's profile is empty;
// Ada is an attorney
// Stored audits are append-only, so a second run on the same database (a local rerun) takes the next four members
let FL = 14901, ATT = 14902, HOLD = 14903, EMPTY = 14904;
let passed = 0;
const failed = [];
// A failed check is reported and the run goes on, so one run lists every difference; the run fails at the end
function ok(cond, msg) { if (!cond) { failed.push(msg); console.log("FAILED:", msg); return; } passed++; console.log("ok", msg); }
async function sql(q) {
  const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) });
  const j = await r.json();
  if (!j.rows) throw new Error("SQL failed: " + JSON.stringify(j).slice(0, 400) + "\n" + q.slice(0, 300));
  return j.rows;
}
const PID = (bd) => `(select id from people where bd_member_id = ${bd})`;
const SWITCHES = ["profile_audit", "profile_audit_score", "profile_menu", "profile_header", "profile_tabs", "skills_layout", "profiles", "ai_generation", "help_center", "new_layout", "bd_profile_sync", "guided_onboarding", "onboarding_nudges"];
const HEADLINE = "Paralegal", SUMMARY = "I help attorneys with many things.", EXPERIENCE = "Senior paralegal, family law firm, 2019 to now.";
const BODY = { first_name: "Paula", last_name: "Audit", headline: HEADLINE, summary: SUMMARY, practice_areas: ["Family law"], experience: EXPERIENCE, timezone: "Central", capacity_hours_week: 20, linkedin: "https://www.linkedin.com/in/paula-audit", acknowledged: true };
const BODY_HOLD = { first_name: "Hal", last_name: "Hold", headline: "Bookkeeper for law firms", summary: "I keep trust accounts in order with guaranteed results.", practice_areas: ["Family law"], experience: "Bookkeeper, two small firms, 2018 to now.", timezone: "Central", capacity_hours_week: 10, linkedin: "https://www.linkedin.com/in/hal-hold", acknowledged: true };
const BODY_EMPTY = { first_name: "Emmy", last_name: "Empty" };
// The stand-in's texts (tests/pw/server.ts)
const NEW_HEADLINE = "Family law paralegal for solo attorneys: discovery and e-filing";
const NEW_SUMMARY = "I help solo family law attorneys keep discovery on schedule. I draft the responses and you review them. I work with solo attorneys in Texas.";
const PARTS = ["Headline", "Summary", "Experience", "Services & skills", "Education", "Whole profile"];
const KEYS = ["headline", "summary", "experience", "services", "education", "whole"];

async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(250); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 1500));
}
async function until(fn, ms = 10000) { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 150)); } return false; }
const dela = (page) => page.locator(".dela-host");
const $ = (page, sel) => dela(page).locator(sel);
// Runs in the page: r is the shadow root of the app
const sr = (page, body) => page.evaluate(new Function("const r = document.querySelector('.dela-host').shadowRoot; " + body));
const shown = (page, sel) => sr(page, `const e = r.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length > 0;`);
const has = (page, sel) => sr(page, `return !!r.querySelector(${JSON.stringify(sel)});`);
const txt = (page, sel) => sr(page, `const e = r.querySelector(${JSON.stringify(sel)}); return e ? e.innerText.trim() : null;`);
const val = (page, key) => sr(page, `const e = r.querySelector("[data-pf=${key}]"); return e ? e.value : null;`);
const attr = (page, sel, a) => sr(page, `const e = r.querySelector(${JSON.stringify(sel)}); return e ? e.getAttribute(${JSON.stringify(a)}) : null;`);
const off = (page, sel) => sr(page, `const e = r.querySelector(${JSON.stringify(sel)}); return e ? !!e.disabled : null;`);
// Which rows of the card are open
const openRows = (page) => sr(page, `return [...r.querySelectorAll("#pa-card .pa-row-h")].filter((b) => b.getAttribute("aria-expanded") === "true").map((b) => b.id.replace("pa-row-", "")).join(",");`);
const rowText = (page, key) => txt(page, "#pa-row-" + key);
// Nothing of the audit, the card or a row under a box reaches past the side of the screen, and the page has no sideways scroll
const sideways = (page) => sr(page, `const w = document.documentElement.clientWidth, out = [];
  r.querySelectorAll("#pa-btn, #pa-card, #pa-card *, .pa-under, .pa-under *, .pa-prop, .pa-prop *").forEach((e) => { const b = e.getBoundingClientRect(); if (b.width > 0 && (b.right > w + 1 || b.left < -1)) out.push((e.id || e.className || e.tagName) + ":" + Math.round(b.left) + "-" + Math.round(b.right)); });
  return { width: w, scroll: document.documentElement.scrollWidth, out: out.slice(0, 6) };`);
const fits = (s) => s.out.length === 0 && s.scroll <= s.width + 1;
const audits = async (bd) => Number((await sql(`select count(*)::int n from profile_audits where person_id = ${PID(bd)}`))[0].n);
const saved = async (bd) => (await sql(`select body from member_profiles where person_id = ${PID(bd)} and side = 'freelancer'`))[0].body;
const itemState = async (bd, part) => ((await sql(`select i.state from profile_audit_items i where i.person_id = ${PID(bd)} and i.part = '${part}' and i.audit_id = (select id from profile_audits where person_id = ${PID(bd)} order by created_at desc limit 1)`))[0] || {}).state;

async function open(browser, uid, opts) {
  opts = opts || {};
  const ctx = await browser.newContext({ viewport: { width: opts.width || 1500, height: opts.height || 950 }, timezoneId: "UTC" });
  await ctx.addInitScript(() => { try { localStorage.removeItem("dela_pf_all"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://www.lawfecta.co/**", (r) => r.fulfill({ status: 404, body: "" }));
  // What the page sends to the audit routes, so the checks can read the request ids and the attempt
  const sent = [];
  page.on("request", (q) => { if (q.method() === "POST" && q.url().includes("/profile/audit/")) { try { sent.push({ path: new URL(q.url()).pathname.split("/profile/audit/")[1], body: JSON.parse(q.postData() || "{}") }); } catch (e) { /* not JSON */ } } });
  // slowRun: the run answers a little later (the real server's answer, only later), so the waiting words can be read
  if (opts.slowRun) await page.route((u) => u.pathname.endsWith("/profile/audit/run"), async (route) => { await new Promise((r) => setTimeout(r, opts.slowRun)); route.continue(); });
  // Fix 1: slowAudit holds the first answers of GET /profile/audit back (the page must not wait for it to show the
  // button); lag is set later by a check to hold back the answers of the state post and of the reads after a save
  const lag = { state: 0, reads: 0, audDone: 0, stateDone: 0, failState: false };
  if (opts.slowAudit) await page.route((u) => u.pathname.endsWith("/profile/audit"), async (route) => { await new Promise((r) => setTimeout(r, opts.slowAudit)); await route.continue(); }, { times: 1 });
  await page.route((u) => u.pathname.endsWith("/profile/audit/state"), async (route) => {
    // failState: the next state post fails. With lag.state set it fails after that wait (a post that is out for a while).
    const fail = lag.failState;
    lag.failState = false;
    if (lag.state) await new Promise((r) => setTimeout(r, lag.state));
    if (fail) { await route.abort(); return; }
    await route.continue();
  });
  page.on("response", (r) => { const u = new URL(r.url()); if (u.pathname.endsWith("/profile/audit") && r.request().method() === "GET") lag.audDone++; if (u.pathname.endsWith("/profile/audit/state")) lag.stateDone++; });
  if (opts.lagReads) await page.route((u) => (u.pathname.endsWith("/profile") || u.pathname.endsWith("/profile/audit")), async (route) => { if (lag.reads && route.request().method() === "GET") await new Promise((r) => setTimeout(r, lag.reads)); await route.fallback(); });
  if (opts.slowRewrite) await page.route((u) => u.pathname.endsWith("/profile/audit/rewrite"), async (route) => { await new Promise((r) => setTimeout(r, opts.slowRewrite)); route.continue(); });
  // How often the page read the audit
  const gets = { n: 0 };
  page.on("request", (q) => { if (q.method() === "GET" && new URL(q.url()).pathname.endsWith("/profile/audit")) gets.n++; if (q.headers()["x-dela-session"]) gets.session = q.headers()["x-dela-session"]; });
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=&tab=profile`);
  await text(page);
  return { ctx, page, sent, gets, lag };
}
const focusId = (page) => sr(page, `const a = r.activeElement; return a ? a.id || a.getAttribute("data-pf") || a.tagName : "";`);
const focusBox = (page) => sr(page, `const a = r.activeElement; return a ? a.getAttribute("data-pf") || "" : "";`);
// The contrast of a pill's text on its background (WCAG)
const contrast = (page, sel) => sr(page, `const e = r.querySelector(${JSON.stringify(sel)}); if (!e) return 0; const cs = getComputedStyle(e);
  const lum = (c) => { const m = c.match(/[\\d.]+/g).map(Number).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
  const a = lum(cs.color), b = lum(cs.backgroundColor); return Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 10) / 10;`);
// The columns of the Profile page: the menu, the form and the card
const colsOf = (page) => sr(page, `const g = r.querySelector(".pf-mgrid"), m = r.querySelector("#pf-menu").getBoundingClientRect(), f = r.querySelector(".pf-mmain").getBoundingClientRect(), c = r.querySelector("#pa-card").getBoundingClientRect();
  return { column: g.classList.contains("pa-shown"), menu: Math.round(m.left), menuR: Math.round(m.right), form: Math.round(f.left), formW: Math.round(f.width), formR: Math.round(f.right), card: Math.round(c.left), cardW: Math.round(c.width), cardTop: Math.round(c.top), cardBottom: Math.round(c.bottom), menuTop: Math.round(m.top) };`);
// The page with the audit's button on it (the audit is read after the profile)
async function openOn(browser, uid, opts) {
  const s = await open(browser, uid, opts);
  await $(s.page, "#pa-btn").waitFor({ timeout: 10000 });
  return s;
}
async function openCard(page) {
  if ((await attr(page, "#pa-card", "class") || "").indexOf("pa-open") < 0) await $(page, "#pa-btn").click();
  await until(() => shown(page, "#pa-body"));
}
async function openRow(page, key) {
  if ((await attr(page, "#pa-row-" + key, "aria-expanded")) !== "true") await $(page, "#pa-row-" + key).click();
  await until(() => has(page, "#pa-part-" + key));
}
async function save(page) {
  // The form's own "Save changes" is at the foot of a section of the form; Basics is one
  await sr(page, `r.querySelector("#pf-go-basics").click();`);
  await $(page, "#sec-profile button.pf-save-m").click();
  await waitFor(page, "Profile saved");
}

(async () => {
  const browser = await chromium.launch();
  const before = await sql(`select key, state from feature_switches where key in (${SWITCHES.map((k) => `'${k}'`).join(", ")})`);
  let s = null, p = null;
  try {
    while (Number((await sql(`select count(*)::int n from profile_audits a join people p on p.id = a.person_id where p.bd_member_id in (${FL}, ${HOLD}, ${EMPTY}, ${FL + 6})`))[0].n) > 0) { FL += 10; ATT += 10; HOLD += 10; EMPTY += 10; }
    console.log("members of this run: " + [FL, ATT, HOLD, EMPTY].join(", "));
    const sw = await sql("select key from feature_switches where key in ('profile_audit', 'profile_audit_score')");
    ok(sw.length === 2, "(the two switches of the profile audit are in the database)");
    await sql(`update feature_switches set state = 'everyone' where key in ('profile_menu', 'profile_header', 'profile_tabs', 'skills_layout', 'profiles', 'ai_generation');
      update feature_switches set state = 'off' where key in ('profile_audit', 'profile_audit_score', 'help_center', 'new_layout', 'bd_profile_sync', 'guided_onboarding', 'onboarding_nudges');
      insert into people (bd_member_id, display_name, email) values (${FL}, 'Paula Audit', 'paula${FL}@login.invalid'), (${ATT}, 'Ada Attorney', 'ada${ATT}@login.invalid'), (${HOLD}, 'Hal Hold', 'hal${HOLD}@login.invalid'), (${EMPTY}, 'Emmy Empty', 'emmy${EMPTY}@login.invalid') on conflict do nothing;
      select dela_ensure_side(${PID(FL)}, 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side(${PID(HOLD)}, 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side(${PID(EMPTY)}, 'freelancer', 'fl_free', 'staff_grant');
      select dela_ensure_side(${PID(ATT)}, 'attorney', 'att_pro', 'staff_grant');
      delete from profile_audit_items where person_id in (${PID(FL)}, ${PID(HOLD)}, ${PID(EMPTY)});
      delete from profile_audit_prefs where person_id in (${PID(FL)}, ${PID(HOLD)}, ${PID(EMPTY)});
      insert into member_profiles (person_id, side, body, missing, score, availability) values (${PID(FL)}, 'freelancer', '${JSON.stringify(BODY)}', '{}', 0, 'available')
        on conflict (person_id, side) do update set body = excluded.body;
      insert into member_profiles (person_id, side, body, missing, score, availability) values (${PID(HOLD)}, 'freelancer', '${JSON.stringify(BODY_HOLD)}', '{}', 0, 'available')
        on conflict (person_id, side) do update set body = excluded.body;
      insert into member_profiles (person_id, side, body, missing, score, availability) values (${PID(EMPTY)}, 'freelancer', '${JSON.stringify(BODY_EMPTY)}', '{}', 0, 'available')
        on conflict (person_id, side) do update set body = excluded.body;
      select dela_profile_refresh(${PID(FL)}, 'freelancer'); select dela_profile_refresh(${PID(HOLD)}, 'freelancer'); select dela_profile_refresh(${PID(EMPTY)}, 'freelancer');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${FL}, ${ATT}, ${HOLD}, ${EMPTY}]) x where not exists (select 1 from access_list a where a.bd_member_id = x and a.channel = 'access' and a.revoked_at is null); select 1`);
    const cost = { audit: Number((await sql("select value::text v from settings where key = 'ai.credits.profile_audit'"))[0].v), rewrite: Number((await sql("select value::text v from settings where key = 'ai.credits.profile_audit_rewrite'"))[0].v) };
    const uses = (n) => "Uses " + n + " Dela AI action" + (n === 1 ? "" : "s") + ".";
    console.log("cost from settings: " + JSON.stringify(cost));

    // ---------- Switch off: the page is as before, and "Write with Dela AI" writes straight into the box ----------
    s = await open(browser, FL); p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    await p.waitForTimeout(600);
    ok(!(await has(p, "#pa-btn")) && !(await has(p, "#pa-card")) && !(await has(p, ".pa-under")), "switch off: no \"Profile audit\" button, no card and no row under a box");
    ok(s.gets.n === 0, "switch off: the page does not ask for the audit at all (the sign-in answer says the switch is off): " + s.gets.n + " requests");
    ok(!(await text(p)).includes("Profile audit") && !(await text(p)).includes("Dela AI suggestion"), "switch off: the page never says \"Profile audit\" or \"Dela AI suggestion\"");
    ok(await sr(p, `const g = r.querySelector(".pf-mgrid"); return !!g && !g.classList.contains("pa-grid") && getComputedStyle(g).gridTemplateColumns.split(" ").length === 2;`), "switch off: the menu and the form are the two columns they were");
    await $(p, "#pf-sec-basics .pf-ai-link").first().click();
    await $(p, "#pf-sec-basics .helpbox textarea").fill("Family law paralegal, eight years.");
    await $(p, "#pf-sec-basics .helpbox button.blue").click();
    ok(await until(async () => (await val(p, "headline")) !== HEADLINE), "switch off: \"Write with Dela AI\" writes straight into the Headline box, as before: " + JSON.stringify(await val(p, "headline")));
    ok(!(await has(p, ".pa-prop")) && !(await text(p)).includes("Your text now"), "switch off: no proposal and no \"Your text now\"");
    await s.ctx.close();

    // ---------- Switch on, the number off ----------
    await sql("update feature_switches set state = 'everyone' where key = 'profile_audit'; select 1");
    s = await openOn(browser, FL, { slowRun: 900 }); p = s.page;
    ok((await txt(p, "#pa-btn")) === "✦ Profile audit" && (await attr(p, "#pa-btn", "aria-expanded")) === "false", "switch on: the button \"✦ Profile audit\" is there, closed: " + JSON.stringify(await txt(p, "#pa-btn")));
    ok(await sr(p, `const a = r.querySelector("#pa-btn"), b = r.querySelector("#prof-live"); if (!a || !b) return false; const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return a.parentNode === b.parentNode && Math.abs(x.top - y.top) < 12 && x.right <= y.left + 1;`), "the button sits beside \"Preview profile\", at the top right");
    ok(!(await shown(p, "#pa-card")) && !(await has(p, ".pa-under")), "before the card is opened it takes no room, and there is no row under a box before an audit");
    const colsBefore = await colsOf(p);
    await $(p, "#pa-btn").click();
    ok(await until(() => shown(p, "#pa-body")) && (await attr(p, "#pa-btn", "aria-expanded")) === "true", "the button opens the card");
    const cols = await colsOf(p);
    ok(cols.column && cols.card >= cols.formR && Math.abs(cols.cardTop - cols.menuTop) < 4 && cols.menuR <= cols.form && cols.formW >= 520 && cols.cardW >= 300 && cols.cardW <= 340,
      "wide page (1500): the card is a third column right of the form, the menu stays left of the form, the form keeps at least 520 and the card is 300 to 340 wide: " + JSON.stringify([colsBefore, cols]));
    ok(await sr(p, `const w = r.querySelector("#dela-main"); return document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 && w.getBoundingClientRect().width > 1040;`), "the page grows for the third column and nothing scrolls sideways");
    await $(p, "#pa-btn").click();
    const colsShut = await colsOf(p);
    ok(colsShut.menu === colsBefore.menu && colsShut.formW === colsBefore.formW, "closing the card gives the page its own width back: " + JSON.stringify(colsShut));
    await $(p, "#pa-btn").click();
    await until(() => shown(p, "#pa-body"));
    const t0 = await text(p);
    ok(t0.includes("Run profile audit") && (await txt(p, "#pa-run-cost")) === uses(cost.audit), "before the first audit: \"Run profile audit\" and the cost from settings: " + JSON.stringify(await txt(p, "#pa-run-cost")));
    ok(!(await shown(p, "#pa-card .pa-dirty")) && (await off(p, "#pa-run")) === false, "with nothing unsaved, the line about saving first is not shown and the run is on");
    await $(p, "[data-pf=headline]").fill(HEADLINE + " x");
    ok(await until(() => shown(p, "#pa-card .pa-dirty")) && (await txt(p, "#pa-card .pa-dirty")) === "Save your changes first. The audit reads your saved profile." && (await off(p, "#pa-run")) === true, "with unsaved changes: \"Save your changes first. The audit reads your saved profile.\" and the run is off");
    await s.ctx.close();
    ok((await audits(FL)) === 0, "(no audit yet)");

    s = await openOn(browser, FL, { slowRun: 900, slowRewrite: 700 }); p = s.page;
    await openCard(p);
    await $(p, "#pa-run").click();
    ok(await until(async () => (await txt(p, "#pa-msg")) === "Reviewing your profile...", 3000) && (await off(p, "#pa-run")) === true, "while it runs: \"Reviewing your profile...\" and the button is off");
    ok(await until(() => has(p, "#pa-rows"), 20000), "the audit arrives");
    ok((await audits(FL)) === 1, "one audit is stored");
    const rows = await sr(p, `return [...r.querySelectorAll("#pa-card .pa-row-h")].map((b) => ({ name: b.querySelector(".grow").textContent, open: b.getAttribute("aria-expanded"), show: b.querySelector(".pa-show").textContent, meta: (b.querySelector(".pa-meta") || {}).textContent }));`);
    ok(JSON.stringify(rows.map((x) => x.name)) === JSON.stringify(PARTS) && rows.every((x) => x.open === "false" && x.show === "Show"), "\"Section by section\": six closed rows in the page's order, each with \"Show\": " + JSON.stringify(rows.map((x) => x.name)));
    ok(rows.every((x) => ["Missing", "Vague", "Useful", "Strong", "Not applicable"].indexOf(x.meta) >= 0) && rows[0].meta === "Vague" && rows[5].meta === "Strong", "with the number off each row shows its lowest level: " + JSON.stringify(rows.map((x) => x.meta)));
    const t1 = await text(p);
    ok(!(await has(p, "#pa-score")) && !/PROFILE QUALITY/i.test(t1) && !/ of 100/.test(t1) && !/\d+ of \d+/.test(await txt(p, "#pa-rows")) && (await txt(p, "#pa-btn")) === "✦ Profile audit", "with profile_audit_score off: no score block, no points and no number on the button");
    ok(t1.includes("What this audit does not look at: your photo, prices, availability, meeting hours, LinkedIn check, documents and reviews."), "the card says what the audit does not look at");
    ok((await txt(p, "#pa-cost")) === "Each audit uses " + cost.audit + " Dela AI action" + (cost.audit === 1 ? "" : "s") + ". Each rewrite or draft uses " + cost.rewrite + " more." && /^Last audit: /.test(await txt(p, "#pa-date")), "the foot of the card: the cost of an audit and of a rewrite, and \"Last audit: <date>\": " + JSON.stringify([await txt(p, "#pa-cost"), await txt(p, "#pa-date")]));
    ok((await off(p, "#pa-rerun")) === true && (await txt(p, "#pa-unchanged")) === "Nothing has changed since your last audit." && !(await has(p, "#pa-stale")), "right after an audit \"Rerun audit\" is off: \"Nothing has changed since your last audit.\"");
    ok((await txt(p, "#pa-msg")) === "Your audit is ready.", "the card says \"Your audit is ready.\"");
    ok(await sr(p, `return [...r.querySelectorAll("#pa-card .pa-row-h")].every((b) => !b.hasAttribute("aria-controls"));`), "a closed row names no region it controls");

    // One row open at a time
    await $(p, "#pa-row-headline").click();
    ok((await openRows(p)) === "headline" && (await txt(p, "#pa-row-headline .pa-show")) === "Hide", "a click opens the Headline row");
    ok((await attr(p, "#pa-row-headline", "aria-controls")) === "pa-part-headline" && await has(p, "#pa-part-headline"), "the open row names its region");
    const vague = await contrast(p, "#pa-part-headline .pa-pill.pa-l1");
    ok(vague >= 5, "the \"Vague\" pill reads at a contrast of at least 5 to 1: " + vague);
    const crit = await sr(p, `return [...r.querySelectorAll("#pa-part-headline .pa-crit[data-crit]")].map((c) => ({ id: c.getAttribute("data-crit"), label: c.querySelector("b").textContent, reason: (c.querySelector("p") || {}).textContent, pill: c.querySelector(".pa-pill").textContent }));`);
    ok(crit.length === 2 && crit[0].label === "Your role" && crit[0].pill === "Useful" && crit[1].label === "Service or specialty" && crit[1].pill === "Vague" && crit.every((c) => !!c.reason), "the open row lists its criteria with a reason and a level pill: " + JSON.stringify(crit));
    await $(p, "#pa-row-summary").click();
    ok((await openRows(p)) === "summary", "opening Summary closes Headline: one row open at a time");
    await $(p, "#pa-row-summary").click();
    ok((await openRows(p)) === "", "a second click closes the row");
    await openRow(p, "whole");
    ok((await txt(p, "#pa-part-whole")).includes("Looks good. Nothing to change.") && !(await has(p, "#pa-part-whole .pa-item")), "a part where everything is Strong says \"Looks good. Nothing to change.\" and has no help item");

    // A rewrite, the comparison, "Use this", "Undo"
    await openRow(p, "headline");
    const hid = await attr(p, "#pa-part-headline .pa-item", "data-item");
    ok((await txt(p, "#pa-write-c-" + hid)) === "✦ Rewrite my headline" && (await txt(p, "#pa-part-headline .pa-cost")) === uses(cost.rewrite) && (await txt(p, "#pa-part-headline .pa-item-h .pa-pill")) === "High priority", "the Headline help: \"High priority\", \"✦ Rewrite my headline\" and its cost from settings");
    await $(p, "#pa-write-c-" + hid).click();
    ok(await until(() => has(p, "#pa-new-c-" + hid), 20000), "the rewrite arrives");
    const prop = await txt(p, "#pa-item-c-" + hid);
    ok(/Dela AI rewrite/i.test(prop) && (await txt(p, "#pa-new-c-" + hid)) === NEW_HEADLINE && prop.includes("Your text now") && (await txt(p, "#pa-now-c-" + hid)) === HEADLINE, "the proposal: the heading \"Dela AI rewrite\" (set in capitals) with the new text, and \"Your text now\" with the box's text: " + JSON.stringify([await txt(p, "#pa-new-c-" + hid), await txt(p, "#pa-now-c-" + hid)]));
    ok((await txt(p, "#pa-use-c-" + hid)) === "Use this headline" && (await txt(p, "#pa-edit-c-" + hid)) === "Edit first" && (await txt(p, "#pa-again-c-" + hid)) === "Try again" && (await txt(p, "#pa-go-c-" + hid)) === "Go to section" && prop.includes("\"Try again\" uses " + cost.rewrite + " Dela AI action"), "its buttons: \"Use this headline\", \"Edit first\", \"Try again\" (with its cost) and \"Go to section\"");
    ok((await txt(p, "#pa-left-c-" + hid)) === "Left out: The words \"best in Texas\", because a profile states facts only.", "under the proposal: what Dela AI left out: " + JSON.stringify(await txt(p, "#pa-left-c-" + hid)));
    ok(await sr(p, `const u = r.querySelector("#pa-use-c-${hid}").getBoundingClientRect(), e = r.querySelector("#pa-edit-c-${hid}").getBoundingClientRect(), a = r.querySelector("#pa-again-c-${hid}").getBoundingClientRect(), box = r.querySelector("#pa-new-c-${hid}").getBoundingClientRect();
      return Math.abs(u.width - box.width) < 3 && e.top >= u.bottom && Math.abs(a.top - e.top) < 3;`), "\"Use this headline\" takes a row of its own, full width, with the other buttons in a row beneath");
    ok((await val(p, "headline")) === HEADLINE && (await txt(p, "#pf-unsaved")) === "", "the rewrite alone changes nothing in the form");
    // "Try again" sends attempt + 1 and its own request id
    await $(p, "#pa-again-c-" + hid).click();
    ok(await until(() => s.sent.filter((x) => x.path === "rewrite").length === 2) && await until(() => has(p, "#pa-use-c-" + hid), 20000), "\"Try again\" asks for another rewrite");
    const rw = s.sent.filter((x) => x.path === "rewrite").map((x) => x.body);
    ok(rw[0].attempt === 0 && rw[1].attempt === 1 && rw[0].item_id === hid && !!rw[0].request_id && !!rw[1].request_id && rw[0].request_id !== rw[1].request_id, "the first rewrite sends attempt 0, \"Try again\" attempt 1, each with its own request id: " + JSON.stringify(rw.map((x) => [x.attempt, x.request_id])));
    ok(s.sent.filter((x) => x.path === "run").length === 1 && !!s.sent.filter((x) => x.path === "run")[0].body.request_id, "the run sent a request id");
    await $(p, "#pa-use-c-" + hid).dblclick();
    ok(await until(async () => (await val(p, "headline")) === NEW_HEADLINE), "\"Use this headline\" puts the text into the Headline box");
    await p.waitForTimeout(400);
    ok((await focusId(p)) === "pa-undo-c-" + hid && await has(p, ".pa-applied") && s.sent.filter((x) => x.path === "state").length === 1, "a double click on \"Use this headline\" uses it once and leaves the cursor on \"Undo\": " + JSON.stringify(await focusId(p)));
    ok((await txt(p, "#pa-msg")) === "" && !(await shown(p, "#pa-unchanged")), "with the suggestion in the draft the card no longer says \"Your audit is ready.\" or \"Nothing has changed since your last audit.\"");
    ok((await txt(p, "#pf-unsaved")) === "Unsaved changes", "the page has unsaved changes: " + JSON.stringify(await txt(p, "#pf-unsaved")));
    ok((await txt(p, "#pa-item-c-" + hid + " .pa-applied")).includes("Suggestion applied to your draft. Not published yet. Save when ready.") && (await txt(p, "#pa-undo-c-" + hid)) === "Undo", "the green note: \"Suggestion applied to your draft. Not published yet. Save when ready.\" with \"Undo\"");
    ok((await rowText(p, "headline")).includes("In your draft"), "the row's pill reads \"In your draft\"");
    ok((await txt(p, ".pa-under[data-under=headline]")).includes("Suggestion applied to your draft.") && await has(p, "#pa-undo-u-headline"), "the same note sits under the Headline box, with its own \"Undo\"");
    ok((await saved(FL)).headline === HEADLINE, "nothing is saved: the stored headline is still the old one");
    ok(await until(async () => (await itemState(FL, "headline")) === "used"), "the item is marked as used");
    ok(await until(() => shown(p, "#pa-card .pa-dirty")) && (await off(p, "#pa-rerun")) === true, "with the suggestion in the draft, the card says to save first");
    await $(p, "#pa-undo-c-" + hid).click();
    ok(await until(async () => (await val(p, "headline")) === HEADLINE) && !(await has(p, ".pa-applied")), "\"Undo\" puts the earlier text back and the note goes");
    ok(!(await rowText(p, "headline")).includes("In your draft") && await until(async () => (await itemState(FL, "headline")) === "new"), "after \"Undo\" the pill is gone and the item is new again");
    ok(await sr(p, `return (r.activeElement || {}).id === ${JSON.stringify("pa-use-c-" + hid)};`), "after \"Undo\" the cursor is on \"Use this headline\"");
    ok(await until(async () => (await txt(p, "#pf-unsaved")) === "", 3000) && !(await shown(p, "#pa-card .pa-dirty")) && await shown(p, "#pa-unchanged"), "\"Undo\" with nothing else edited leaves the form clean: no \"Unsaved changes\" and no \"Save your changes first\" line: " + JSON.stringify(await txt(p, "#pf-unsaved")));
    ok(await has(p, "#pa-under-h-headline") && (await itemState(FL, "headline")) === "new", "after \"Undo\" the row under the Headline box is back and the item is stored as new");
    await $(p, "[data-pf=headline]").fill("Paralegal, typed by hand");
    ok(await until(async () => (await txt(p, "#pa-now-c-" + hid)) === "Paralegal, typed by hand", 3000), "\"Your text now\" follows the box while the member types: " + JSON.stringify(await txt(p, "#pa-now-c-" + hid)));
    await $(p, "[data-pf=headline]").fill(HEADLINE);
    await until(async () => (await txt(p, "#pa-now-c-" + hid)) === HEADLINE, 3000);

    // The row under the box opens the same item
    ok((await attr(p, "#pa-under-h-headline", "aria-expanded")) === "false" && (await txt(p, "#pa-under-h-headline")).startsWith("✦ Dela AI suggestion"), "under the Headline box: a closed row \"✦ Dela AI suggestion\"");
    ok(await has(p, "#pa-under-h-experience") && !(await has(p, "#pa-under-h-education .x")) && await has(p, "#pa-under-h-summary"), "Summary and Experience have their rows too");
    await $(p, "#pa-under-h-headline").click();
    ok((await attr(p, "#pa-under-h-headline", "aria-expanded")) === "true" && (await attr(p, ".pa-under[data-under=headline] .pa-item", "data-item")) === hid && (await txt(p, "#pa-new-u-" + hid)) === NEW_HEADLINE && (await txt(p, "#pa-use-u-" + hid)) === "Use this headline",
      "the row opens the same item as the card (the same record, its rewrite and the same buttons)");
    await $(p, "#pa-use-u-" + hid).click();
    ok(await until(async () => (await val(p, "headline")) === NEW_HEADLINE) && await has(p, "#pa-undo-u-headline"), "\"Use this headline\" under the box fills the box");
    ok((await focusId(p)) === "pa-undo-u-headline", "after \"Use this headline\" under the box the cursor is on its \"Undo\": " + JSON.stringify(await focusId(p)));
    await $(p, "[data-pf=headline]").fill(NEW_HEADLINE + " and more");
    ok(await until(async () => !(await has(p, ".pa-applied")), 3000) && !(await has(p, "#pa-undo-u-headline")) && !(await rowText(p, "headline")).includes("In your draft") && (await val(p, "headline")) === NEW_HEADLINE + " and more" && (await focusBox(p)) === "headline",
      "typing in the box after \"Use this\" takes the note, \"Undo\" and the pill away and keeps the typed text and the cursor");
    ok(await until(() => has(p, "#pa-under-h-headline"), 3000) && (await itemState(FL, "headline")) === "used", "a used suggestion the member typed over is offered again in the row under the box");
    if ((await attr(p, "#pa-under-h-headline", "aria-expanded")) !== "true") await $(p, "#pa-under-h-headline").click();
    ok((await txt(p, "#pa-new-u-" + hid)) === NEW_HEADLINE && (await txt(p, "#pa-use-u-" + hid)) === "Use this headline", "that row opens the proposal with \"Use this headline\", as the card does");
    await $(p, "[data-pf=headline]").fill(NEW_HEADLINE);
    ok(await until(async () => !(await has(p, ".pa-under[data-under=headline]")), 3000), "once the box holds the suggestion's text again the row leaves");

    // The member's own save; the profile changed; rerun
    await save(p);
    ok((await saved(FL)).headline === NEW_HEADLINE, "\"Save changes\" writes the profile");
    ok(await until(() => has(p, "#pa-stale"), 10000) && (await txt(p, "#pa-stale")) === "Your profile changed since this audit. Rerun the audit to update it.", "after the save the card says \"Your profile changed since this audit. Rerun the audit to update it.\"");
    ok((await off(p, "#pa-rerun")) === false && !(await has(p, "#pa-unchanged")) && !(await has(p, ".pa-applied")), "\"Rerun audit\" is on, and the note of the applied suggestion is gone");
    ok((await attr(p, "#pa-card", "class")).indexOf("pa-open") >= 0, "the card stays open across the save");
    await openRow(p, "headline");
    ok((await txt(p, "#pa-used-c-" + hid)) === "You used this suggestion." && !(await has(p, "#pa-use-c-" + hid)) && !(await has(p, "#pa-new-c-" + hid)) && await has(p, "#pa-go-c-" + hid) && !(await has(p, "#pa-under-h-headline")),
      "after the save the used suggestion is not offered again: \"You used this suggestion.\" with \"Go to section\" only");
    ok((await txt(p, "#pa-msg")) === "", "and \"Your audit is ready.\" is gone after the save");
    await $(p, "#pa-rerun").click();
    await $(p, "[data-pf=headline]").focus();
    ok(await until(async () => (await audits(FL)) === 2, 20000) && await until(async () => (await txt(p, "#pa-msg")) === "Your audit is ready.") && (await focusBox(p)) === "headline", "a run that finishes while the member is in a box of the form leaves the cursor there: " + JSON.stringify(await focusId(p)));
    ok(await until(async () => (await audits(FL)) === 2, 20000) && await until(async () => (await off(p, "#pa-rerun")) === true && (await has(p, "#pa-unchanged")), 10000), "the rerun stores a second audit, and then \"Rerun audit\" is off again with \"Nothing has changed since your last audit.\"");
    ok(!(await has(p, "#pa-stale")), "the line about a changed profile is gone after the rerun");

    // "Dismiss" and "Restore"
    await openRow(p, "services");
    const kid = await attr(p, "#pa-part-services .pa-item", "data-item");
    ok((await txt(p, "#pa-part-services .pa-item")).includes("Go to section") && !(await has(p, "#pa-write-c-" + kid)), "Services & skills gets advice with \"Go to section\" and no one-click change");
    await $(p, "#pa-dismiss-c-" + kid).click();
    ok(await until(() => has(p, "#pa-dismissed")) && (await txt(p, "#pa-dismissed")) === "Dismissed (1)" && !(await has(p, "#pa-part-services .pa-item")), "\"Dismiss\" hides the help item, and the foot of the card says \"Dismissed (1)\"");
    ok(await sr(p, `const d = r.querySelector("#pa-dismissed"), last = r.querySelector("#pa-date"), not = r.querySelector("#pa-not"); return !!(last.compareDocumentPosition(d) & 4) && !!(not.compareDocumentPosition(d) & 4) && !d.hasAttribute("aria-controls");`), "\"Dismissed (1)\" is the last thing in the card, after the rerun block and the date");
    ok(await until(async () => (await itemState(FL, "services")) === "dismissed", 5000), "the item is stored as dismissed");
    await $(p, "#pa-dismissed").click();
    ok((await txt(p, "#pa-restore-" + kid)) === "Restore", "\"Dismissed (1)\" opens the list with \"Restore\"");
    await $(p, "#pa-restore-" + kid).click();
    ok(await until(() => has(p, "#pa-part-services .pa-item")) && !(await has(p, "#pa-dismissed")) && await until(async () => (await itemState(FL, "services")) === "new", 5000), "\"Restore\" brings the item back in its part");

    // Questions and a draft
    await openRow(p, "summary");
    const sid = await attr(p, "#pa-part-summary .pa-item", "data-item");
    const qs = await sr(p, `return [...r.querySelectorAll("#pa-part-summary .pa-q")].map((q) => ({ label: q.querySelector("label").textContent, forId: q.querySelector("label").getAttribute("for"), boxId: q.querySelector("textarea").id }));`);
    const st = await txt(p, "#pa-part-summary");
    ok(qs.length === 2 && qs.every((q) => q.label && q.forId === q.boxId) && st.includes("Leave any answer empty to skip it.") && st.includes("Never enter sensitive data") && (await txt(p, "#pa-write-c-" + sid)) === "Draft my summary",
      "Summary asks its questions, each box with its label, with the sensitive-data notice, \"Leave any answer empty to skip it.\" and \"Draft my summary\": " + JSON.stringify(qs.map((q) => q.label)));
    await $(p, "#" + qs[0].boxId).fill("Solo attorneys in Texas");
    await $(p, "#pa-write-c-" + sid).click();
    ok(await until(() => has(p, "#pa-new-c-" + sid), 20000) && (await txt(p, "#pa-new-c-" + sid)) === NEW_SUMMARY && (await txt(p, "#pa-now-c-" + sid)) === SUMMARY, "the draft is written from the answers and shown beside \"Your text now\": " + JSON.stringify(await txt(p, "#pa-new-c-" + sid)));
    const dr = s.sent.filter((x) => x.path === "rewrite").pop().body;
    ok(JSON.stringify(dr.answers) === JSON.stringify(["Solo attorneys in Texas", ""]) && dr.item_id === sid, "the answers were sent in the order of the questions, an empty one included: " + JSON.stringify(dr.answers));
    ok((await txt(p, "#pa-use-c-" + sid)) === "Use this summary", "the button reads \"Use this summary\"");
    // "Edit first" puts the text in the box and the cursor in it
    await $(p, "#pa-edit-c-" + sid).click();
    ok(await until(async () => (await val(p, "summary")) === NEW_SUMMARY && await sr(p, `const a = r.activeElement; return !!a && a.getAttribute("data-pf") === "summary";`), 5000) && await has(p, "#pa-undo-u-summary"), "\"Edit first\" puts the draft in the Summary box, with the cursor in the box and \"Undo\" under it");
    await $(p, "#pa-undo-u-summary").click();
    ok(await until(async () => (await val(p, "summary")) === SUMMARY), "\"Undo\" brings the earlier summary back");
    // After the page is loaded again the draft is still there, with its questions, and their boxes are empty
    await p.reload();
    await $(p, "#pa-btn").waitFor({ timeout: 10000 });
    await openCard(p);
    await openRow(p, "summary");
    ok(await has(p, "#pa-new-c-" + sid) && (await sr(p, `return [...r.querySelectorAll("#pa-part-summary .pa-q textarea")].map((t) => t.value).join("|");`)) === "|", "after a reload the draft is shown with its two questions, their boxes empty");
    ok(await sr(p, `const q = r.querySelector("#pa-part-summary .pa-q").getBoundingClientRect(), u = r.querySelector("#pa-use-c-${sid}").getBoundingClientRect(); return q.bottom <= u.top;`), "the questions sit above the buttons");
    const sentBefore = s.sent.filter((x) => x.path === "rewrite").length;
    await $(p, "#pa-again-c-" + sid).click();
    ok(await until(async () => (await txt(p, "#pa-imsg-c-" + sid)) === "Answer at least one question first, so Dela AI has your facts to write from.", 3000) && s.sent.filter((x) => x.path === "rewrite").length === sentBefore,
      "\"Try again\" with every answer empty asks for an answer and sends nothing: " + JSON.stringify(await txt(p, "#pa-imsg-c-" + sid)));
    await $(p, "#pa-q-c-" + sid + "-1").fill("Discovery responses");
    await $(p, "#pa-again-c-" + sid).click();
    ok(await until(() => s.sent.filter((x) => x.path === "rewrite").length === sentBefore + 1) && JSON.stringify(s.sent.filter((x) => x.path === "rewrite").pop().body.answers) === JSON.stringify(["", "Discovery responses"]),
      "\"Try again\" sends the answers the member sees: " + JSON.stringify(s.sent.filter((x) => x.path === "rewrite").pop().body.answers));
    await until(async () => (await off(p, "#pa-again-c-" + sid)) === false, 20000);

    // Experience: "Go to section", and the tools Dela AI moved out of the text
    await openRow(p, "experience");
    const eid = await attr(p, "#pa-part-experience .pa-item", "data-item");
    await $(p, "#pa-write-c-" + eid).click();
    await sr(p, `r.querySelector("#pf-go-basics").click();`);
    await $(p, "[data-pf=headline]").focus();
    ok(await until(() => has(p, "#pa-new-c-" + eid), 20000) && (await focusBox(p)) === "headline", "a rewrite that arrives while the member is in a box of the form leaves the cursor there: " + JSON.stringify(await focusId(p)));
    ok(await until(() => has(p, "#pa-new-c-" + eid), 20000), "the Experience rewrite arrives");
    const newExp = await txt(p, "#pa-new-c-" + eid);
    ok(newExp.includes("I draft discovery responses") && !/Tools:/.test(newExp), "a line that only lists tools is not in the Experience proposal: " + JSON.stringify(newExp));
    await $(p, "#pa-go-c-" + eid).click();
    ok(await until(async () => (await attr(p, "#pf-go-experience", "aria-current")) === "true" && await sr(p, `const a = r.activeElement; return !!a && a.getAttribute("data-pf") === "experience";`), 5000), "\"Go to section\" chooses \"Experience\" in the \"Profile sections\" menu and puts the cursor in the Experience box");
    await $(p, "#pa-use-c-" + eid).click();
    ok(await until(async () => (await val(p, "experience")) === newExp), "\"Use this experience\" fills the Experience box");
    // The tools Dela AI moved out of the text go to "Tech tools", as with "Write with Dela AI"; "Undo" takes them out again
    const toolsText = () => sr(p, `const t = r.querySelector("#pf-tools"); return t ? t.textContent : "";`);
    ok(await until(async () => /Clio/.test(await toolsText()) && /MyCase/.test(await toolsText()), 5000), "the tools named in the rewrite (Clio, MyCase) are in the \"Tech tools\" box of the draft: " + JSON.stringify((await toolsText()).slice(0, 160)));
    ok((await saved(FL)).software === undefined || (await saved(FL)).software.length === 0, "the tools are in the draft only: none is saved");
    await $(p, ".pa-under[data-under=experience] button").click();
    ok(await until(async () => (await val(p, "experience")) === EXPERIENCE), "\"Undo\" under the Experience box restores its text");
    ok(await until(async () => !/2 chosen/.test(await toolsText()), 5000), "and \"Undo\" takes the two tools out of the draft again: " + JSON.stringify((await toolsText()).slice(0, 160)));
    await openRow(p, "services");
    await $(p, "#pa-go-c-" + kid).click();
    ok(await until(async () => (await attr(p, "#pf-go-services", "aria-current")) === "true" && await shown(p, "#pf-sec-services"), 5000), "\"Go to section\" on Services & skills opens that section");

    // Education: "Nothing here yet." and "Nothing to add"
    await openRow(p, "education");
    const et = await txt(p, "#pa-part-education");
    ok(et.includes("Nothing here yet.") && (await txt(p, "#pa-edu-none")) === "Nothing to add" && (await attr(p, "#pa-edu-none", "aria-pressed")) === "false" && await has(p, "#pa-part-education .pa-q"), "an empty Education says \"Nothing here yet.\", asks its questions and offers \"Nothing to add\"");
    ok(et.split("Nothing here yet.").length === 2 && await sr(p, `return r.querySelectorAll("#pa-part-education .pa-crit[data-crit]").length > 0 && r.querySelectorAll("#pa-part-education .pa-crit[data-crit] p").length === 0;`), "an empty part says \"Nothing here yet.\" once: its criteria carry no reason of their own");
    ok(await has(p, "#pa-under-h-education"), "(the Education box has its row before \"Nothing to add\")");
    await $(p, "#pa-edu-none").click();
    ok(await until(async () => (await txt(p, "#pa-edu-none")) === "Nothing to add: on", 5000) && (await txt(p, "#pa-part-education")).replace(/\s+/g, " ") === "Education is left out of your audit from the next run. Nothing to add: on"
      && !(await has(p, "#pa-part-education .pa-item")) && !(await has(p, "#pa-under-h-education")) && !(await text(p)).includes("Your text changed since this audit."),
      "with \"Nothing to add\" on, Education shows one line and the button, no item, no \"Nothing here yet.\", no row under its box and no \"Your text changed since this audit.\": " + JSON.stringify(await txt(p, "#pa-part-education")));
    ok(await until(async () => (await attr(p, "#pa-edu-none", "aria-pressed")) === "true") && (await sql(`select education_none from profile_audit_prefs where person_id = ${PID(FL)}`))[0].education_none === true, "\"Nothing to add\" is stored");
    ok(await until(async () => !(await has(p, "#pa-unchanged"))), "the choice counts from the next audit: \"Nothing has changed since your last audit.\" is gone");
    // The experience "Undo" (its text and its tools) gave the clean form back, so the rerun needs no save first
    ok(!(await shown(p, "#pa-card .pa-dirty")) && (await txt(p, "#pf-unsaved")) === "" && await until(async () => (await off(p, "#pa-rerun")) === false, 5000), "after \"Undo\" of the experience suggestion and its tools the form is clean, and \"Rerun audit\" is on without a save");
    await openCard(p);
    await $(p, "#pa-rerun").click();
    ok(await until(async () => (await audits(FL)) === 3, 20000), "the rerun after \"Nothing to add\"");
    await until(() => has(p, "#pa-unchanged"));
    await openRow(p, "education");
    ok(await until(async () => (await rowText(p, "education")).includes("Not applicable")) && (await txt(p, "#pa-edu-none")) === "Nothing to add: on", "after the rerun the Education row reads \"Not applicable\", with \"Nothing to add: on\" still there to undo it: " + JSON.stringify(await rowText(p, "education")));
    // Fix 1 (finding 4): this audit already left Education out, so "from the next run" is gone
    ok((await txt(p, "#pa-part-education")).replace(/\s+/g, " ") === "Education is left out of your audit. Nothing to add: on", "fix 1: once the audit left Education out the row says \"Education is left out of your audit.\": " + JSON.stringify(await txt(p, "#pa-part-education")));

    // "Write with Dela AI" with the audit on: a proposal first
    const headNow = await val(p, "headline");
    await sr(p, `r.querySelector("#pf-go-basics").click();`);
    await $(p, "#pf-sec-basics .pf-ai-link").first().click();
    await $(p, "#pf-sec-basics .helpbox textarea").fill("Family law paralegal, eight years.");
    await $(p, "#pf-sec-basics .helpbox button.blue").first().click();
    ok(await until(() => has(p, "#pa-wwd-headline"), 20000), "switch on: \"Write with Dela AI\" shows a proposal");
    ok((await txt(p, "#pa-wwd-left-headline")) === "Left out: Your years of practice, because you did not give them.", "the \"Write with Dela AI\" proposal says what was left out: " + JSON.stringify(await txt(p, "#pa-wwd-left-headline")));
    const wNew = await txt(p, "#pa-wwd-new-headline");
    ok((await val(p, "headline")) === headNow && (await txt(p, "#pa-wwd-now-headline")) === headNow && !!wNew && (await txt(p, "#pa-wwd-use-headline")) === "Use this headline" && (await txt(p, "#pa-wwd-headline")).includes("Your text now"),
      "the result is not written into the box: it is shown with \"Your text now\" and \"Use this headline\": " + JSON.stringify([wNew, headNow]));
    await $(p, "#pa-wwd-use-headline").click();
    ok(await until(async () => (await val(p, "headline")) === wNew) && await has(p, "#pa-undo-u-headline") && (await txt(p, "#pf-unsaved")) === "Unsaved changes", "\"Use this headline\" fills the box, with the note and \"Undo\" under it, and the page has unsaved changes");
    await $(p, "#pa-undo-u-headline").click();
    ok(await until(async () => (await val(p, "headline")) === headNow) && !(await has(p, "#pa-undo-u-headline")), "\"Undo\" puts the earlier headline back");
    ok((await saved(FL)).headline === NEW_HEADLINE, "none of it saved the profile");
    // The button closes the card again
    await $(p, "#pa-btn").click();
    ok(!(await shown(p, "#pa-card")) && (await attr(p, "#pa-btn", "aria-expanded")) === "false", "the button closes the card");
    await p.screenshot({ path: path.join(SHOTS, "profile-audit-wide.png"), fullPage: false });
    await s.ctx.close();

    // ---------- The number: only with profile_audit_score on ----------
    await sql("update feature_switches set state = 'everyone' where key = 'profile_audit_score'; select 1");
    s = await openOn(browser, FL); p = s.page;
    const stored = (await sql(`select score from profile_audits where person_id = ${PID(FL)} order by created_at desc limit 1`))[0].score;
    const n = Math.round(Number(stored));
    ok((await txt(p, "#pa-btn")) === "✦ Profile audit: " + n, "with profile_audit_score on the button reads \"✦ Profile audit: " + n + "\": " + JSON.stringify(await txt(p, "#pa-btn")));
    await openCard(p);
    const sc = await txt(p, "#pa-score");
    ok(/PROFILE QUALITY/.test(sc) && (await txt(p, "#pa-num")) === n + " of 100" && !!(await txt(p, "#pa-band")) && /^Previous score: \d+$/.test(await txt(p, "#pa-prev") || ""), "the score block: \"PROFILE QUALITY\", \"" + n + " of 100\", the band and the previous score: " + JSON.stringify([await txt(p, "#pa-num"), await txt(p, "#pa-band"), await txt(p, "#pa-prev")]));
    ok(sc.includes("This rates how clearly your profile reads, not your skills.") && sc.includes("Only you see this. Attorneys never see it, and it does not change who can find you in Talent.") && sc.includes("Your checklist above shows what Talent needs. This shows how clearly your profile reads."), "the three lines under the number");
    ok(await sr(p, `const b = r.querySelector("#pa-score .pa-bar"), f = b && b.firstElementChild; return !!f && Math.abs(f.getBoundingClientRect().width / b.getBoundingClientRect().width * 100 - ${n}) < 2 && b.getAttribute("aria-label") === "${n} of 100";`), "the bar is as long as the score");
    ok(/^Headline\s*\d+ of \d+\s*Show$/.test((await rowText(p, "headline")).replace(/\n/g, " ")) && (await rowText(p, "education")).includes("Not applicable"), "each row shows its points; Education, out of the total, says \"Not applicable\": " + JSON.stringify([await rowText(p, "headline"), await rowText(p, "education")]));
    await s.ctx.close();

    // A check in review: the number is held, and the item comes first as "High priority"
    s = await openOn(browser, HOLD); p = s.page;
    await openCard(p);
    // A second request while the first is still working: the server answers "busy" (a stand-in answer here)
    const BUSY = "Dela AI is still working on your last request. Give it a moment, then try again.";
    await p.route((u) => u.pathname.endsWith("/profile/audit/run"), (route) => route.fulfill({ json: { ok: false, reason: "busy" } }), { times: 1 });
    await $(p, "#pa-run").click();
    ok(await until(async () => (await txt(p, "#pa-msg")) === BUSY, 5000) && (await off(p, "#pa-run")) === false && (await audits(HOLD)) === 0, "a run answered \"busy\" says \"" + BUSY + "\", stores nothing and leaves the button on: " + JSON.stringify(await txt(p, "#pa-msg")));
    await $(p, "#pa-run").click();
    ok(await until(() => has(p, "#pa-rows"), 20000), "(Hal's audit arrives)");
    ok((await txt(p, "#pa-held")) === "Clear up 1 item to see your score." && !(await has(p, "#pa-num")) && (await txt(p, "#pa-btn")) === "✦ Profile audit", "an integrity check in review: \"Clear up 1 item to see your score.\", no number in the card or on the button");
    await openRow(p, "summary");
    ok(await sr(p, `const part = r.querySelector("#pa-part-summary"), first = part && part.firstElementChild; return !!first && first.classList.contains("pa-int") && first.querySelector(".pa-pill").textContent === "High priority" && /promises a result/.test(first.textContent);`), "the check in review is the first thing in its part, as \"High priority\", with its note");
    ok(await sr(p, `const i = r.querySelector("#pa-part-summary .pa-int"), pill = i.querySelector(".pa-pill").getBoundingClientRect(), b = i.querySelector("b").getBoundingClientRect(); return pill.bottom <= b.top + 1;`), "its \"High priority\" pill is on a line of its own, above the words");
    // Fix 1 (finding 5): the part with the open check has one "High priority" mark, the check; its help item keeps its
    // questions and reads "Recommended" there. Under the Summary box, where the check is not shown, the item keeps its own mark.
    const pills = await sr(p, `const part = r.querySelector("#pa-part-summary"); return { all: [...part.querySelectorAll(".pa-pill")].map((x) => x.textContent), hi: part.querySelectorAll(".pa-hi").length, item: (part.querySelector(".pa-item .pa-pill") || {}).textContent, q: part.querySelectorAll(".pa-item .pa-q").length, cls: (part.querySelector(".pa-item .pa-pill") || {}).className };`);
    ok(pills.hi === 1 && pills.all.filter((x) => x === "High priority").length === 1 && pills.item === "Recommended" && pills.cls.indexOf("pa-hi") < 0 && pills.q > 0, "fix 1: a part with an open check shows one \"High priority\" mark; its help item reads \"Recommended\" and keeps its questions: " + JSON.stringify(pills));
    await sr(p, `r.querySelector("#pf-go-basics").click();`);
    if (await has(p, "#pa-under-h-summary")) {
      await $(p, "#pa-under-h-summary").click();
      ok(await until(async () => (await txt(p, ".pa-under[data-under=summary] .pa-item .pa-pill")) === "High priority", 3000), "fix 1: under the Summary box, where the check is not shown, the help item keeps \"High priority\"");
      await $(p, "#pa-under-h-summary").click();
    } else ok(false, "fix 1: (the row under the Summary box is there)");
    const heldRows = await txt(p, "#pa-rows");
    ok(!/\d+ of \d+/.test(heldRows) && (await rowText(p, "whole")).includes("Needs fixing") && (await rowText(p, "headline")).includes("Vague"), "while the score is held the rows show their lowest level, never points, and a conflict reads \"Needs fixing\": " + JSON.stringify(heldRows.replace(/\n/g, " ")));
    // A headline longer than the box takes is cut on "Use this"; and an item the server no longer marks is read again quietly
    const LONG = "Bookkeeper for small and solo law firms who keeps trust accounts, operating accounts, monthly reconciliations, vendor bills, payroll entries and year end packages in order for the attorney";
    await p.route((u) => u.pathname.endsWith("/profile/audit/rewrite"), async (route) => { const r0 = await route.fetch(); const j = await r0.json(); if (j.item) j.item.rewrite = LONG; await route.fulfill({ response: r0, json: j }); });
    await p.route((u) => u.pathname.endsWith("/profile/audit/state"), (route) => route.fulfill({ json: { ok: false, reason: "bad_state" } }));
    await openRow(p, "headline");
    const hh = await attr(p, "#pa-part-headline .pa-item", "data-item");
    await p.route((u) => u.pathname.endsWith("/profile/audit/rewrite"), (route) => route.fulfill({ json: { ok: false, reason: "busy" } }), { times: 1 });
    await $(p, "#pa-write-c-" + hh).click();
    ok(await until(async () => (await txt(p, "#pa-imsg-c-" + hh)) === BUSY, 5000) && !(await has(p, "#pa-new-c-" + hh)) && (await off(p, "#pa-write-c-" + hh)) === false, "a rewrite answered \"busy\" says the same under its button, with no proposal: " + JSON.stringify(await txt(p, "#pa-imsg-c-" + hh)));
    await $(p, "#pa-write-c-" + hh).click();
    await until(() => has(p, "#pa-new-c-" + hh), 20000);
    const getsBefore = s.gets.n;
    await $(p, "#pa-use-c-" + hh).click();
    await until(() => has(p, ".pa-applied"));
    const cut = await val(p, "headline");
    ok(LONG.length > 160 && cut.length <= 160 && LONG.indexOf(cut) === 0 && (await txt(p, "#pa-cut-u-headline")) === "Shortened to fit the headline box.", "a headline longer than the box takes is cut at a word, and the note says \"Shortened to fit the headline box.\": " + JSON.stringify([cut.length, await txt(p, ".pa-under[data-under=headline]")]));
    ok(await until(() => s.gets.n === getsBefore + 1, 5000) && !(await text(p)).includes("already decided") && !(await has(p, ".toast.bad")), "when the server does not take the mark (bad_state) the audit is read again, without a message");
    await s.ctx.close();

    // An empty profile: no audit
    s = await openOn(browser, EMPTY); p = s.page;
    await openCard(p);
    ok(await has(p, "#pa-empty") && !(await has(p, "#pa-run")) && !(await has(p, "#pa-run-cost")) && !(await txt(p, "#pa-card")).includes("Dela AI action") && (await txt(p, "#pa-empty")).includes("Fill in your headline, your summary or your experience first"), "an empty profile: the card says there is nothing to review yet, with no run button and no cost line: " + JSON.stringify(await txt(p, "#pa-empty")));
    await $(p, "#pa-empty-go").click();
    ok(await until(() => sr(p, `const a = r.activeElement; return !!a && a.getAttribute("data-pf") === "headline";`), 5000), "its \"Go to section\" puts the cursor in the Headline box");
    ok((await audits(EMPTY)) === 0, "no audit was stored for the empty profile");
    await s.ctx.close();

    // An attorney sees none of it
    s = await open(browser, ATT); p = s.page;
    await p.waitForTimeout(1200);
    ok(!(await has(p, "#pa-btn")) && !(await has(p, "#pa-card")) && !(await has(p, ".pa-under")) && !(await text(p)).includes("Profile audit"), "an attorney sees no button, no card and no row");
    ok(s.sent.length === 0 && await sr(p, `return performance.getEntriesByType("resource").every((e) => e.name.indexOf("/profile/audit") < 0);`), "the attorney's page never asks for an audit");
    await s.ctx.close();

    // ---------- A 390-wide screen: nothing runs off the side ----------
    s = await openOn(browser, FL, { width: 390, height: 844 }); p = s.page;
    const fold = await sr(p, `const c = r.querySelector("#pa-card"), m = r.querySelector("#pf-menu"), f = r.querySelector("#pa-fold"); return { above: c.getBoundingClientRect().bottom <= m.getBoundingClientRect().top + 1, folded: !r.querySelector("#pa-body").getClientRects().length, fold: f.getClientRects().length > 0 && f.getAttribute("aria-expanded") === "false", h: Math.round(f.getBoundingClientRect().height) };`);
    let side = await sideways(p);
    ok(await sr(p, `const g = r.querySelector(".pf-mgrid"), c = r.querySelector("#pa-card"); return g.firstElementChild === c && getComputedStyle(c).order === "0" && !!(c.compareDocumentPosition(r.querySelector("#pf-menu")) & 4);`), "390 wide: the card comes before \"Profile sections\" in the page itself, so the keyboard meets it first");
    ok(fold.above && fold.folded && fold.fold && fits(side), "390 wide: the card sits above \"Profile sections\", folded, and nothing runs off the side: " + JSON.stringify([fold, side]));
    await $(p, "#pa-fold").click();
    await until(() => shown(p, "#pa-body"));
    side = await sideways(p);
    ok((await attr(p, "#pa-fold", "aria-expanded")) === "true" && await sr(p, `return r.querySelector("#pa-card").getBoundingClientRect().bottom <= r.querySelector("#pf-menu").getBoundingClientRect().top + 1;`) && fits(side), "390 wide: the card opens in place, still above the menu, with the score block inside the screen: " + JSON.stringify(side));
    await openRow(p, "headline");
    const hid2 = await attr(p, "#pa-part-headline .pa-item", "data-item");
    await $(p, "#pa-write-c-" + hid2).click();
    await until(() => has(p, "#pa-new-c-" + hid2), 20000);
    side = await sideways(p);
    ok(await has(p, "#pa-new-c-" + hid2) && fits(side), "390 wide: an open row with a rewrite, the comparison and its buttons stays inside the screen: " + JSON.stringify(side));
    const small = await sr(p, `return [...r.querySelectorAll("#pa-card button, #pa-btn")].filter((b) => b.getClientRects().length && b.getBoundingClientRect().height < 44).map((b) => b.id + ":" + Math.round(b.getBoundingClientRect().height));`);
    ok(small.length === 0, "390 wide: every button of the card is at least 44 high: " + JSON.stringify(small));
    await p.screenshot({ path: path.join(SHOTS, "profile-audit-390.png"), fullPage: true });
    await $(p, "#pa-fold").click();
    await sr(p, `r.querySelector("[data-pf=headline]").scrollIntoView({ block: "center" });`);
    await $(p, "#pa-under-h-headline").click();
    await until(() => has(p, "#pa-new-u-" + hid2));
    side = await sideways(p);
    ok(await has(p, "#pa-new-u-" + hid2) && fits(side) && await sr(p, `return r.querySelector("#pa-under-h-headline").getBoundingClientRect().height >= 44;`), "390 wide: the row under the Headline box opens the same item inside the screen: " + JSON.stringify(side));
    await s.ctx.close();

    // ---------- The width of the page, with the new layout on and off ----------
    for (const [nl, width] of [["off", 1440], ["everyone", 1440], ["everyone", 1280], ["off", 1100], ["off", 820]]) {
      await sql(`update feature_switches set state = '${nl}' where key = 'new_layout'; select 1`);
      s = await openOn(browser, FL, { width, height: 900 }); p = s.page;
      await $(p, "#pa-btn").click();
      await until(() => shown(p, "#pa-body"));
      await openRow(p, "headline");
      const c = await colsOf(p), sw2 = await sideways(p);
      ok(fits(sw2) && (c.column ? c.formW >= 520 && c.cardW >= 300 && c.cardW <= 340 && c.card >= c.formR : c.cardBottom <= c.menuTop + 1 || c.cardBottom <= (await sr(p, `return r.querySelector(".pf-mmain").getBoundingClientRect().top;`)) + 1),
        width + " wide, new layout " + (nl === "off" ? "off" : "on") + ": the card is a third column beside a form of at least 520, or the folded card above the menu: " + JSON.stringify(c));
      await p.screenshot({ path: path.join(SHOTS, "profile-audit-" + width + (nl === "off" ? "" : "-nl") + ".png"), fullPage: false });
      await s.ctx.close();
    }
    await sql("update feature_switches set state = 'off' where key = 'new_layout'; select 1");

    // ---------- "Dismiss" in the row under a box; then the switch goes off while the page is open ----------
    s = await openOn(browser, FL); p = s.page;
    await openCard(p);
    await $(p, "#pa-under-h-headline").click();
    const hid3 = await attr(p, ".pa-under[data-under=headline] .pa-item", "data-item");
    await $(p, "#pa-dismiss-u-" + hid3).click();
    ok(await until(async () => !(await has(p, ".pa-under[data-under=headline]")), 5000) && (await focusBox(p)) === "headline" && (await txt(p, "#pa-dismissed")) === "Dismissed (1)", "\"Dismiss\" in the row under the Headline box takes the row away and leaves the cursor in the box: " + JSON.stringify(await focusId(p)));
    await openRow(p, "services");
    const kid3 = await attr(p, "#pa-part-services .pa-item", "data-item");
    await sql("update feature_switches set state = 'off' where key = 'profile_audit'; select 1");
    await $(p, "#pa-dismiss-c-" + kid3).click();
    ok(await until(async () => !(await has(p, "#pa-btn")) && !(await has(p, "#pa-card")) && !(await has(p, ".pa-under")), 5000), "the switch went off while the page was open: on \"Dismiss\" the button, the card and the rows leave the page");
    await p.waitForTimeout(400);
    ok(!(await text(p)).includes("already decided") && !(await text(p)).includes("Dela AI suggestion") && await sr(p, `const g = r.querySelector(".pf-mgrid"); return !g.classList.contains("pa-grid") && !r.querySelector("#dela-main").classList.contains("pa-room");`), "and no message about something else appears; the page is as it is without the audit");
    await s.ctx.close();

    // ---------- The switch goes off again: everything of the audit disappears, the stored audits stay ----------
    await sql("update feature_switches set state = 'off' where key = 'profile_audit'; select 1");
    s = await open(browser, FL); p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    await p.waitForTimeout(800);
    ok(!(await has(p, "#pa-btn")) && !(await has(p, "#pa-card")) && !(await has(p, ".pa-under")) && (await audits(FL)) === 3, "with the switch off again the button, the card and the rows are gone, and the stored audits stay");
    await s.ctx.close();

    // ---------- Fix 1, after the live check of 2026-12-24 (docs/tests/reports/step-149-profile-audit-report-2026-12-24.txt) ----------
    await sql("update feature_switches set state = 'everyone' where key = 'profile_audit'; update feature_switches set state = 'off' where key = 'profile_audit_score'; select 1");
    const FIX = FL + 6;
    const BODY_FIX = { ...BODY, first_name: "Fia", last_name: "Fixone", experience: "Paralegal, two family law firms, 2016 to now. Methods unknown." };
    await sql(`insert into people (bd_member_id, display_name, email) values (${FIX}, 'Fia Fixone', 'fia${FIX}@login.invalid') on conflict do nothing;
      select dela_ensure_side(${PID(FIX)}, 'freelancer', 'fl_pro', 'staff_grant');
      insert into member_profiles (person_id, side, body, missing, score, availability) values (${PID(FIX)}, 'freelancer', '${JSON.stringify(BODY_FIX)}', '{}', 0, 'available') on conflict (person_id, side) do update set body = excluded.body;
      select dela_profile_refresh(${PID(FIX)}, 'freelancer');
      insert into access_list (bd_member_id, channel) select ${FIX}, 'access' where not exists (select 1 from access_list a where a.bd_member_id = ${FIX} and a.channel = 'access' and a.revoked_at is null); select 1`);
    const chatCost = Number((await sql("select value::text v from settings where key = 'ai.credits.chat'"))[0].v);

    // Finding 7c: the button comes with the page, before the audit has been read (its answer is held back 3 seconds)
    s = await open(browser, FIX, { slowAudit: 3000, slowRun: 1200, lagReads: true }); p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    ok(await until(() => has(p, "#pa-btn"), 1200) && s.lag.audDone === 0 && (await txt(p, "#pa-btn")) === "✦ Profile audit", "fix 1 (7c): \"✦ Profile audit\" is on the page while the audit is still being read (" + s.lag.audDone + " answers so far)");
    await $(p, "#pa-btn").click();
    ok(s.lag.audDone === 0 && (await txt(p, "#pa-loading")) === "Loading your audit..." && (await attr(p, "#pa-btn", "aria-expanded")) === "true" && !(await has(p, "#pa-run")), "fix 1 (7c): opened before the answer, the card says \"Loading your audit...\" and offers nothing yet");
    ok(await until(() => has(p, "#pa-run"), 8000) && !(await has(p, "#pa-loading")) && (await attr(p, "#pa-card", "class")).indexOf("pa-open") >= 0, "fix 1 (7c): when the answer arrives the open card shows \"Run profile audit\"");
    // Finding 9: the waiting line under "Reviewing your profile..."
    await $(p, "#pa-run").click();
    ok(await until(async () => (await txt(p, "#pa-msg")) === "Reviewing your profile...", 3000) && (await txt(p, "#pa-wait")) === "This can take up to a minute.", "fix 1 (9): while the run works the card says \"Reviewing your profile...\" and under it \"This can take up to a minute.\": " + JSON.stringify(await txt(p, "#pa-wait")));
    ok(await until(() => has(p, "#pa-rows"), 20000) && !(await has(p, "#pa-wait")) && (await txt(p, "#pa-msg")) === "Your audit is ready.", "fix 1 (9): the waiting line leaves with the run");
    // Finding 6: one of the five Experience lines is Missing and the box has text
    ok((await rowText(p, "experience")).includes("Part missing") && (await txt(p, "#pa-row-experience .pa-meta")) === "Part missing", "fix 1 (6): a row with one Missing line and text in its box reads \"Part missing\": " + JSON.stringify(await rowText(p, "experience")));
    ok((await txt(p, "#pa-row-education .pa-meta")) === "Missing", "fix 1 (6): an empty part still reads \"Missing\": " + JSON.stringify(await rowText(p, "education")));
    ok(await sr(p, `const a = getComputedStyle(r.querySelector("#pa-row-experience .pa-meta")).color, b = getComputedStyle(r.querySelector("#pa-row-education .pa-meta")).color; return a === b;`), "fix 1 (6): \"Part missing\" has the colour of \"Missing\"");
    await openRow(p, "experience");
    const lines = await sr(p, `return [...r.querySelectorAll("#pa-part-experience .pa-crit[data-crit]")].map((x) => x.getAttribute("data-crit") + ":" + (x.querySelector(".pa-pill") || {}).textContent);`);
    ok(lines.length === 5 && lines.filter((x) => /:Missing$/.test(x)).length === 1 && !lines.some((x) => /Part missing/.test(x)), "fix 1 (6): inside the row the one line reads \"Missing\", never \"Part missing\": " + JSON.stringify(lines));

    // Finding 3: a proposal with a heading, a list and bold words is drawn as the profile draws it
    await openRow(p, "summary");
    const fsid = await attr(p, "#pa-part-summary .pa-item", "data-item");
    await $(p, "#pa-part-summary .pa-q textarea, #pa-part-summary .pa-q input").first().fill("Use a list");
    await $(p, "#pa-write-c-" + fsid).click();
    ok(await until(() => has(p, "#pa-new-c-" + fsid), 20000), "(the summary draft arrives)");
    const storedFix = (await sql(`select rewrite from profile_audit_items where id = '${fsid}'`))[0].rewrite;
    const drawn = await sr(p, `const n = r.querySelector("#pa-new-c-${fsid}"), now = r.querySelector("#pa-now-c-${fsid}");
      return { text: n.innerText, heads: [...n.querySelectorAll(".md-h")].map((x) => x.textContent), items: [...n.querySelectorAll("li")].map((x) => x.textContent), bold: [...n.querySelectorAll("b, strong")].map((x) => x.textContent), md: n.classList.contains("pa-md"), now: now.innerText.trim(), nowP: now.querySelectorAll("p").length };`);
    ok(storedFix.indexOf("## What I do\n- Discovery responses") === 0 && storedFix.includes("**status note**"), "(the stored proposal holds the marks: " + JSON.stringify(storedFix) + ")");
    ok(drawn.md && !/##|\*\*|^- /m.test(drawn.text) && drawn.heads.join("|") === "What I do" && drawn.items.join("|") === "Discovery responses|E-filing|Trial binders" && drawn.bold.join("|") === "status note",
      "fix 1 (3): under \"Dela AI rewrite\" the proposal shows a heading, a list and bold words, never their marks: " + JSON.stringify(drawn));
    ok(drawn.now === SUMMARY && drawn.nowP === 1, "fix 1 (3): \"Your text now\" is drawn the same way (here one paragraph): " + JSON.stringify(drawn.now));
    await sr(p, `r.querySelector("#pf-go-basics").click();`);
    await $(p, "#pa-use-c-" + fsid).click();
    ok(await until(async () => (await val(p, "summary")) === storedFix, 3000), "fix 1 (3): \"Use this summary\" puts the text with its marks in the box, the format the box and the profile read: " + JSON.stringify(await val(p, "summary")));
    ok((await txt(p, "#pa-marks-c-" + fsid)) === "The marks in the box show as headings, lists and bold words on your profile." && (await txt(p, "#pa-part-summary .pa-applied")).indexOf("Suggestion applied to your draft. Not published yet. Save when ready.") === 0,
      "fix 1 (3): the green note says that the marks in the box show as headings, lists and bold words: " + JSON.stringify(await txt(p, "#pa-part-summary .pa-applied")));
    await $(p, "#pa-part-summary .pa-applied button").click();
    ok(await until(async () => (await val(p, "summary")) === SUMMARY, 3000), "(\"Undo\" puts the summary back)");
    // Review of 2026-12-24, finding 1: Experience is drawn as the profile's list of roles only when every line is a role
    // line. A proposal of sentences is drawn as sentences: it was cut apart at " at " and " - " into a bold title and a grey line.
    await openRow(p, "experience");
    const feid = await attr(p, "#pa-part-experience .pa-item", "data-item");
    await $(p, "#pa-write-c-" + feid).click();
    ok(await until(() => has(p, "#pa-new-c-" + feid + " .md p"), 20000), "(the experience draft arrives)");
    const box = (sel) => sr(p, `const n = r.querySelector(${JSON.stringify(sel)}); return { timeline: !!n.querySelector("ul.tp-timeline"), p: [...n.querySelectorAll(".md > p")].map((x) => x.textContent), b: [...n.querySelectorAll("b")].map((x) => x.textContent), sub: n.querySelectorAll(".tp-tl-sub").length, li: n.querySelectorAll("li").length, text: n.innerText.trim() };`);
    const mixed = "Senior paralegal, family law firm, 2019 to now. I draft discovery responses and prepare e-filings for attorney review.";
    let px = await box("#pa-new-c-" + feid), nx = await box("#pa-now-c-" + feid);
    ok(!px.timeline && px.p.join("|") === mixed && px.b.length === 0 && px.sub === 0, "review 1: a proposal with a role and a sentence on one line is drawn as one paragraph, whole, not as a list of roles: " + JSON.stringify(px));
    ok(!nx.timeline && nx.p.join("|") === BODY_FIX.experience && nx.sub === 0, "review 1: \"Your text now\" with a sentence in it is drawn as a paragraph too: " + JSON.stringify(nx));
    // The next proposal ("Try again") holds a sentence with " at ", one with " - ", and two paragraphs
    const S_AT = "I draft discovery responses for attorney review and file at state and federal courts.";
    const S_DASH = "Each matter gets a status note every Friday - sent before noon.";
    const S_TWO = "Before that I spent six years at two family law firms in Austin.";
    await p.route((u) => u.pathname.endsWith("/profile/audit/rewrite"), async (route) => {
      const res = await route.fetch(), j = await res.json();
      if (j && j.item) j.item.rewrite = S_AT + " " + S_DASH + "\n\n" + S_TWO;
      await route.fulfill({ response: res, json: j });
    }, { times: 1 });
    await $(p, "#pa-again-c-" + feid).click();
    ok(await until(async () => (await txt(p, "#pa-new-c-" + feid)).indexOf("I draft discovery responses") === 0, 20000), "(the second proposal arrives)");
    px = await box("#pa-new-c-" + feid);
    ok(!px.timeline && px.li === 0 && px.b.length === 0 && px.sub === 0 && px.p.length === 2 && px.p[0] === S_AT + " " + S_DASH && px.p[1] === S_TWO,
      "review 1: a sentence with \" at \" and one with \" - \" are drawn as sentences, and the two paragraphs stay two: " + JSON.stringify(px));
    const gap = await sr(p, `const ps = r.querySelectorAll("#pa-new-c-${feid} .md > p"); return ps[1].getBoundingClientRect().top - ps[0].getBoundingClientRect().bottom;`);
    ok(gap >= 4, "review 1: there is space between the two paragraphs (" + gap + "px)");
    // The same box, drawn by the same code the public profile uses (D.profileBox), for the texts members write
    const draw = (t) => p.evaluate((x) => { const n = window.DELA.profileBox("experience", x, []); return { timeline: n.matches("ul.tp-timeline"), roles: [...n.querySelectorAll("li")].map((li) => (li.querySelector("b") || {}).textContent + (li.querySelector(".tp-tl-sub") ? " / " + li.querySelector(".tp-tl-sub").textContent : "")), p: [...n.querySelectorAll("p")].map((e) => e.textContent) }; }, t);
    const roles = await draw("Paralegal at Hart Law - 2019 to 2023\nSenior paralegal, family law firm, 2019 to now.\nLitigation paralegal, small firms in Texas, eight years\nOwner, Rivera Support, 2020 to now\nLegal assistant at Smith & Jones, P.C. - 2012 to 2015\nIntake specialist at Legal Aid Inc. - 3 years");
    ok(roles.timeline && roles.roles.join("|") === "Paralegal / Hart Law · 2019 to 2023|Senior paralegal, family law firm, 2019 to now.|Litigation paralegal, small firms in Texas, eight years|Owner, Rivera Support, 2020 to now|Legal assistant / Smith & Jones, P.C. · 2012 to 2015|Intake specialist / Legal Aid Inc. · 3 years",
      "review 1: a list of roles, one on each line, is still drawn as the profile's list of roles, with the employer and the dates on the grey line: " + JSON.stringify(roles));
    for (const [t, why] of [[S_AT, "a sentence with \" at \""], [S_DASH, "a sentence with \" - \""], ["Paralegal at Hart Law - 2019 to 2023\n" + S_AT, "a role line and then a sentence"], ["I worked at Hart Law - 2019 to 2023", "a line that starts with \"I\""],
      ["Six years of family law support.", "a sentence with no year in it"], ["Paralegal at Hart Law. Drafted discovery.", "two sentences on a line"]]) {
      const d = await draw(t);
      ok(!d.timeline && d.roles.length === 0 && d.p.join("\n") === t, "review 1: " + why + " is drawn as written, not as a role: " + JSON.stringify(d));
    }
    ok(await p.evaluate(() => { const D = window.DELA; return D.roleLine("Paralegal at a firm - 5 years") && D.roleLine("Senior paralegal, family law firm, 2019 to now.") && !D.roleLine("x".repeat(121)) && !D.roleLine("") && D.profileBox("headline", "A at B - C").textContent === "A at B - C"; }),
      "review 1: what counts as a role line: short, one role, no sentence; the headline stays one plain line");

    // Finding 7a: "Dismiss" changes the screen at once (the post is held back 2.5 seconds)
    s.lag.state = 2500; s.lag.stateDone = 0;
    await $(p, "#pa-dismiss-c-" + feid).click();
    ok(await until(() => has(p, "#pa-dismissed"), 700) && s.lag.stateDone === 0 && (await txt(p, "#pa-dismissed")) === "Dismissed (1)" && !(await has(p, "#pa-part-experience .pa-item")) && (await itemState(FIX, "experience")) !== "dismissed",
      "fix 1 (7a): \"Dismiss\" hides the item and shows \"Dismissed (1)\" at once, before the server has answered");
    ok(await until(async () => (await itemState(FIX, "experience")) === "dismissed", 8000) && (await txt(p, "#pa-dismissed")) === "Dismissed (1)", "fix 1 (7a): and the item is stored as dismissed when the post arrives");
    await $(p, "#pa-dismissed").click();
    s.lag.stateDone = 0;
    await $(p, "#pa-restore-" + feid).click();
    ok(await until(() => has(p, "#pa-part-experience .pa-item"), 700) && s.lag.stateDone === 0 && !(await has(p, "#pa-dismissed")), "fix 1 (7a): \"Restore\" brings the item back at once, before the server has answered");
    ok(await until(async () => (await itemState(FIX, "experience")) !== "dismissed", 8000), "(the restore is stored)");
    // A post that fails: the screen goes back, with the usual failure line
    s.lag.state = 0; s.lag.failState = true;
    await $(p, "#pa-dismiss-c-" + feid).click();
    ok(await until(async () => (await has(p, "#pa-part-experience .pa-item")) && !(await has(p, "#pa-dismissed")) && (await has(p, ".toast.bad")), 5000) && (await itemState(FIX, "experience")) !== "dismissed",
      "fix 1 (7a): a \"Dismiss\" that could not be stored puts the item back and says so: " + JSON.stringify(await txt(p, ".toast.bad")));

    // Review of 2026-12-24, finding 6: one state post for an item at a time. "Dismiss", then "Restore" while that post is
    // still out (it is held back 2 seconds and then fails): the second click does nothing, its button is off, and when the
    // post has failed the screen is back where the server is, with one failure line and one post sent.
    await until(async () => !(await has(p, ".toast.bad")), 8000);
    const posts = () => s.sent.filter((x) => x.path === "state").length;
    const before6 = posts();
    s.lag.state = 2000; s.lag.failState = true;
    await $(p, "#pa-dismiss-c-" + feid).click();
    ok(await until(() => has(p, "#pa-dismissed"), 700) && (await txt(p, "#pa-dismissed")) === "Dismissed (1)", "(the item is dismissed on the screen while its post is out)");
    await $(p, "#pa-dismissed").click();
    ok(await until(() => has(p, "#pa-restore-" + feid), 700) && (await off(p, "#pa-restore-" + feid)) === true, "review 6: while the post is out, \"Restore\" for that item is off");
    await sr(p, `r.querySelector("#pa-restore-${feid}").click(); r.querySelector("#pa-restore-${feid}").dispatchEvent(new MouseEvent("click", { bubbles: true }));`);
    await p.waitForTimeout(300);
    ok(posts() === before6 + 1 && (await txt(p, "#pa-dismissed")) === "Dismissed (1)", "review 6: a click on it sends nothing and changes nothing (" + (posts() - before6) + " post sent)");
    ok(await until(async () => (await has(p, "#pa-part-experience .pa-item")) && !(await has(p, "#pa-dismissed")) && (await has(p, ".toast.bad")), 6000) && (await itemState(FIX, "experience")) !== "dismissed" && posts() === before6 + 1,
      "review 6: when the held-back post fails, the item is back and not dismissed, as the server has it, and the failure line shows");
    ok((await off(p, "#pa-dismiss-c-" + feid)) === false, "review 6: after the answer the buttons are on again");
    // An answer that holds another state than the screen shows: the audit is read again, nothing is patched by hand
    s.lag.state = 0;
    await p.route((u) => u.pathname.endsWith("/profile/audit/state"), async (route) => {
      const res = await route.fetch(), j = await res.json();
      if (j && j.item) j.item.state = "new";
      await route.fulfill({ response: res, json: j });
    }, { times: 1 });
    const gets6 = s.gets.n;
    await $(p, "#pa-dismiss-c-" + feid).click();
    ok(await until(async () => s.gets.n > gets6, 6000), "review 6: an answer that disagrees with the screen makes the page read the audit again");
    ok(await until(async () => (await has(p, "#pa-dismissed")) && (await txt(p, "#pa-dismissed")) === "Dismissed (1)" && !(await has(p, "#pa-part-experience .pa-item")), 6000) && (await itemState(FIX, "experience")) === "dismissed",
      "review 6: and the screen shows what the server holds (the item is dismissed, \"Dismissed (1)\")");
    await $(p, "#pa-dismissed").click();
    await $(p, "#pa-restore-" + feid).click();
    ok(await until(async () => (await itemState(FIX, "experience")) !== "dismissed" && (await has(p, "#pa-part-experience .pa-item")), 8000), "(the item is restored for the checks that follow)");

    // Finding 8: beside "Write it", what it uses, with the number from settings
    await sr(p, `r.querySelector("#pf-go-basics").click();`);
    await $(p, "#pf-sec-basics .pf-ai-link").nth(1).click();
    const wb = await sr(p, `const b = [...r.querySelectorAll("#pf-sec-basics .helpbox")].pop(); const go = b.querySelector("button.blue"), c = b.querySelector(".pa-cost"); const x = go.getBoundingClientRect(), y = c ? c.getBoundingClientRect() : null;
      return { go: go.textContent, cost: c ? c.textContent : null, id: c ? c.id : null, beside: !!y && Math.abs((x.top + x.bottom) / 2 - (y.top + y.bottom) / 2) < 14 && y.left >= x.right, lead: b.querySelector("p").textContent };`);
    ok(wb.go === "Write it" && wb.cost === uses(chatCost) && wb.id === "pa-wwd-cost-summary" && wb.beside && !/like Ask Dela AI/.test(wb.lead) && wb.lead === "Dela AI uses only the facts you give and what your profile says. It never invents a qualification.",
      "fix 1 (8): beside \"Write it\" the grey line reads \"" + uses(chatCost) + "\" (ai.credits.chat), and \"like Ask Dela AI\" is gone: " + JSON.stringify(wb));

    // Finding 7b: after "Save changes" the card changes with "Profile saved", before the page has read anything again
    await openRow(p, "headline");
    const fhid = await attr(p, "#pa-part-headline .pa-item", "data-item");
    await $(p, "#pa-write-c-" + fhid).click();
    ok(await until(() => has(p, "#pa-use-c-" + fhid), 20000), "(the headline rewrite arrives)");
    await $(p, "#pa-use-c-" + fhid).click();
    ok(await until(() => has(p, "#pa-row-headline .pa-draft"), 3000) && await has(p, ".pa-applied") && (await off(p, "#pa-rerun")) === true, "(before the save: \"In your draft\", the green note, and \"Rerun audit\" off)");
    s.lag.reads = 4000; s.lag.audDone = 0;
    await sr(p, `r.querySelector("#pf-go-basics").click();`);
    await $(p, "#sec-profile button.pf-save-m").click();
    await until(async () => (await has(p, ".toast")) && /Profile saved/.test(await txt(p, ".toast")), 8000);
    const after = await until(async () => (await has(p, "#pa-stale")) && !(await has(p, ".pa-draft")) && !(await has(p, ".pa-applied")) && (await off(p, "#pa-rerun")) === false, 1000);
    ok(after && s.lag.audDone === 0 && (await txt(p, "#pa-stale")) === "Your profile changed since this audit. Rerun the audit to update it.",
      "fix 1 (7b): with \"Profile saved\" the card says \"Your profile changed since this audit. Rerun the audit to update it.\", \"In your draft\" and the green note are gone and \"Rerun audit\" is on, before the audit was read again (" + s.lag.audDone + " answers)");
    ok((await txt(p, "#pa-used-c-" + fhid)) === "You used this suggestion.", "fix 1 (7b): and the used suggestion says \"You used this suggestion.\" at once");
    s.lag.reads = 0;
    ok(await until(() => s.lag.audDone > 0, 12000) && await until(async () => (await has(p, "#pa-stale")) && (await off(p, "#pa-rerun")) === false && !(await has(p, ".pa-draft")), 3000) && (await saved(FIX)).headline === NEW_HEADLINE,
      "fix 1 (7b): when the audit has been read again the card says the same, and the profile is saved");
    await s.ctx.close();

    // Finding 7c: the sign-in answer says the member has the audit, the audit's own answer says no: the button leaves
    s = await open(browser, FIX); p = s.page;
    await p.route((u) => u.pathname.endsWith("/profile/audit"), (route) => route.fulfill({ json: { ok: true, on: false } }));
    await p.reload(); await text(p);
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    ok(await until(async () => s.lag.audDone > 0 && !(await has(p, "#pa-btn")) && !(await has(p, "#pa-card")), 6000), "fix 1 (7c): an answer that the audit is not open takes the button and the card away again");
    await s.ctx.close();
    // Step 149b fix 1 (AI review 151): the same with the button drawn from the sign-in answer and the card opened
    // while the audit is still being read. The answer is held back until the card says it is loading; then it says
    // the audit is not open, and in a second round the server fails. Each time the button and the card leave, so no
    // card stays on "Loading your audit...".
    for (const [what, answer] of [["says it is not open", { json: { ok: true, on: false } }], ["fails with a server error", { status: 500, json: { error: "server_error" } }]]) {
      s = await open(browser, FIX); p = s.page;
      let letGo = () => {};
      const held = new Promise((r) => { letGo = r; });
      let answered = 0;
      await p.route((u) => u.pathname.endsWith("/profile/audit"), async (route) => { await held; answered++; await route.fulfill(answer); });
      await p.reload(); await text(p);
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      ok(await until(() => has(p, "#pa-btn"), 3000) && answered === 0 && (await txt(p, "#pa-btn")) === "✦ Profile audit", "149b fix 1: \"✦ Profile audit\" is drawn from the sign-in answer, before the audit has answered (the audit then " + what + ")");
      await $(p, "#pa-btn").click();
      ok(answered === 0 && (await txt(p, "#pa-loading")) === "Loading your audit..." && (await attr(p, "#pa-card", "class")).indexOf("pa-open") >= 0, "149b fix 1: opened meanwhile, the card says \"Loading your audit...\"");
      letGo();
      ok(await until(async () => answered > 0 && !(await has(p, "#pa-btn")) && !(await has(p, "#pa-card")) && !(await has(p, "#pa-loading")), 6000),
        "149b fix 1: when the audit " + what + ", the button and the open card are gone, and nothing says \"Loading your audit...\"");
      await p.waitForTimeout(600);
      ok(!(await has(p, "#pa-btn")) && !(await has(p, "#pa-card")) && !(await has(p, ".pa-under")) && !(await has(p, ".pa-grid")) && !(await has(p, ".pa-shown")) && !(await has(p, ".wrap.pa-room")) && (await has(p, "#pf-menu")),
        "149b fix 1: and they stay gone: no button, no card, no row under a box, the page back at its own width, the profile form still there (" + what + ")");
      await s.ctx.close();
    }
    // The switch off: no button at any moment, and "Write it" keeps its old line
    await sql("update feature_switches set state = 'off' where key = 'profile_audit'; select 1");
    s = await open(browser, FIX, { slowAudit: 1500 }); p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    let seen = false;
    for (let i = 0; i < 10; i++) { if (await has(p, "#pa-btn")) seen = true; await p.waitForTimeout(150); }
    ok(!seen && s.gets.n === 0, "fix 1 (7c): with the switch off the button never shows, not even for a moment, and the audit is not asked for");
    await sr(p, `r.querySelector("#pf-go-basics").click();`);
    await $(p, "#pf-sec-basics .pf-ai-link").nth(1).click();
    ok(await sr(p, `const b = [...r.querySelectorAll("#pf-sec-basics .helpbox")].pop(); return b.querySelector("p").textContent === "Dela AI uses only the facts you give and what your profile says. It never invents a qualification. Uses Dela AI actions like Ask Dela AI." && !b.querySelector(".pa-cost");`),
      "fix 1 (8): with the switch off the line beside \"Write it\" is as before");
    await s.ctx.close();

    // ---------- Fix 3, after the second live check of 2026-12-24 (docs/tests/reports/step-149-profile-audit-fix1-report-2026-12-24.txt) ----------
    await sql("update feature_switches set state = 'everyone' where key = 'profile_audit'; update feature_switches set state = 'off' where key = 'profile_audit_score'; select 1");
    const FIX3 = FL + 7;
    const BODY_FIX3 = { ...BODY, first_name: "Thea", last_name: "Fixthree" };
    await sql(`insert into people (bd_member_id, display_name, email) values (${FIX3}, 'Thea Fixthree', 'thea${FIX3}@login.invalid') on conflict do nothing;
      select dela_ensure_side(${PID(FIX3)}, 'freelancer', 'fl_pro', 'staff_grant');
      insert into member_profiles (person_id, side, body, missing, score, availability) values (${PID(FIX3)}, 'freelancer', '${JSON.stringify(BODY_FIX3)}', '{}', 0, 'available') on conflict (person_id, side) do update set body = excluded.body;
      select dela_profile_refresh(${PID(FIX3)}, 'freelancer');
      insert into access_list (bd_member_id, channel) select ${FIX3}, 'access' where not exists (select 1 from access_list a where a.bd_member_id = ${FIX3} and a.channel = 'access' and a.revoked_at is null); select 1`);
    // Where a row's heading sits on the screen: its top and bottom, the lowest edge of what is stuck to the top of the
    // screen (Dela AI's own sticky bar), the top of the bottom menu when there is one, and how far the page is scrolled
    const rowAt = (page, key) => sr(page, `const b = r.querySelector("#pa-row-${key}").getBoundingClientRect(), bar = r.querySelector(".top"), nav = r.querySelector(".nl-bar");
      const stuck = bar && ["sticky", "fixed"].indexOf(getComputedStyle(bar).position) >= 0 && bar.getClientRects().length ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
      const low = nav && nav.getClientRects().length ? nav.getBoundingClientRect().top : window.innerHeight;
      return { top: Math.round(b.top), bottom: Math.round(b.bottom), stuck: Math.round(stuck), low: Math.round(low), y: Math.round(window.scrollY), inView: b.top >= stuck - 1 && b.bottom <= low + 1 };`);
    // Finding 4 of the report (step 5): on the folded card, with a long row open, "Show" on a row below it closed the
    // long one and left the row that was opened above the screen. The same in the third column of a wide page.
    for (const [nl, width, height] of [["everyone", 560, 700], ["off", 560, 700], ["off", 1500, 520]]) {
      await sql(`update feature_switches set state = '${nl}' where key = 'new_layout'; select 1`);
      s = await openOn(browser, FIX3, { width, height }); p = s.page;
      const lay = width + " wide, new layout " + (nl === "off" ? "off" : "on");
      await openCard(p);
      if (await has(p, "#pa-run")) { await $(p, "#pa-run").click(); ok(await until(() => has(p, "#pa-rows"), 20000), "(fix 3: the audit of the new member ran)"); }
      ok((await colsOf(p)).column === (width >= 1500), "(fix 3, " + lay + ": the card is " + (width >= 1500 ? "the third column" : "folded above \"Profile sections\"") + ")");
      // A row that is on the screen opens where it is: the page does not move
      await sr(p, `r.querySelector("#pa-row-headline").scrollIntoView({ block: "center" });`);
      await p.waitForTimeout(150);
      const b0 = await rowAt(p, "headline");
      await $(p, "#pa-row-headline").click();
      await until(() => has(p, "#pa-part-headline"));
      const b1 = await rowAt(p, "headline");
      ok(b0.inView && b1.inView && b1.y === b0.y && b1.top === b0.top, "fix 3 (row in view), " + lay + ": a row that is on the screen opens where it is, and the page does not move: " + JSON.stringify([b0, b1]));
      // The long row: Experience, with its five lines and a proposal beside "Your text now"
      await openRow(p, "experience");
      const eid = await attr(p, "#pa-part-experience .pa-item", "data-item");
      if (!(await has(p, "#pa-new-c-" + eid))) { await $(p, "#pa-write-c-" + eid).click(); ok(await until(() => has(p, "#pa-new-c-" + eid), 20000), "(fix 3: the experience rewrite arrives)"); }
      const longRow = await sr(p, `return Math.round(r.querySelector("#pa-part-experience").getBoundingClientRect().height);`);
      // The click as a member makes it: "Show" on the row under the long one, which is in the middle of the screen
      await sr(p, `r.querySelector("#pa-row-services").scrollIntoView({ block: "center" });`);
      await p.waitForTimeout(150);
      const c0 = await rowAt(p, "services");
      await sr(p, `r.querySelector("#pa-row-services").click();`);
      await until(() => has(p, "#pa-part-services"));
      await p.waitForTimeout(250);
      const c1 = await rowAt(p, "services");
      ok(longRow > height / 2 && c0.inView && (await openRows(p)) === "services" && c1.inView && c1.top <= c1.stuck + 12,
        "fix 3 (finding 4), " + lay + ": with the long \"Experience\" row open (" + longRow + " high), \"Show\" on \"Services & skills\" closes it and the opened row's heading is on the screen, just under the top: " + JSON.stringify([c0, c1]));
      await p.waitForTimeout(400);
      const c2 = await rowAt(p, "services");
      ok(c2.y === c1.y && c2.top === c1.top, "fix 3 (finding 4), " + lay + ": the page moved once and then stays where it is: " + JSON.stringify([c1.y, c2.y]));
      ok((await focusId(p)) === "pa-row-services", "fix 3 (finding 4), " + lay + ": the cursor is on the row that was opened");
      await p.screenshot({ path: path.join(SHOTS, "profile-audit-fix3-row-" + width + (nl === "off" ? "" : "-nl") + ".png"), fullPage: false });
      await s.ctx.close();
    }
    await sql("update feature_switches set state = 'off' where key = 'new_layout'; select 1");

    // Finding 7 of the report (steps 9 and 10): after "Save changes" the open "Summary" row kept the proposal with "Use
    // this summary", "Edit first" and "Try again" beside a "Your text now" that it was not written for
    s = await openOn(browser, FIX3, { lagReads: true }); p = s.page;
    await openCard(p);
    await openRow(p, "headline");
    const h3 = await attr(p, "#pa-part-headline .pa-item", "data-item");
    await $(p, "#pa-write-c-" + h3).click();
    ok(await until(() => has(p, "#pa-new-c-" + h3), 20000), "(fix 3: the headline proposal arrives)");
    await openRow(p, "summary");
    const s3 = await attr(p, "#pa-part-summary .pa-item", "data-item");
    await $(p, "#pa-part-summary .pa-q textarea").first().fill("Solo attorneys in Texas");
    await $(p, "#pa-write-c-" + s3).click();
    ok(await until(() => has(p, "#pa-new-c-" + s3), 20000) && (await txt(p, "#pa-use-c-" + s3)) === "Use this summary" && (await txt(p, "#pa-edit-c-" + s3)) === "Edit first" && (await txt(p, "#pa-again-c-" + s3)) === "Try again",
      "(fix 3: the summary proposal is open in the card with \"Use this summary\", \"Edit first\" and \"Try again\")");
    await sr(p, `r.querySelector("#pf-go-basics").click();`);
    await $(p, "#pa-under-h-summary").click();
    ok(await until(() => has(p, "#pa-new-u-" + s3), 3000), "(fix 3: and in the row under the Summary box)");
    // The member writes another summary in the box and saves
    const TYPED = "I review a small firm's intake and document workflows and set up the systems behind them.";
    await $(p, "[data-pf=summary]").fill(TYPED);
    s.lag.reads = 4000; s.lag.audDone = 0;
    await $(p, "#sec-profile button.pf-save-m").click();
    await until(async () => (await has(p, ".toast")) && /Profile saved/.test(await txt(p, ".toast")), 8000);
    const gone = () => sr(p, `const q = (x) => !!r.querySelector(x); return { cardNew: q("#pa-new-c-${s3}"), cardUse: q("#pa-use-c-${s3}"), cardEdit: q("#pa-edit-c-${s3}"), cardAgain: q("#pa-again-c-${s3}"), cardNow: q("#pa-now-c-${s3}"),
      underNew: q("#pa-new-u-${s3}"), underUse: q("#pa-use-u-${s3}"), underAgain: q("#pa-again-u-${s3}"),
      cardBtn: (r.querySelector("#pa-write-c-${s3}") || {}).textContent || "", underBtn: (r.querySelector("#pa-write-u-${s3}") || {}).textContent || "",
      cardQs: r.querySelectorAll("#pa-part-summary .pa-q").length, answer: (r.querySelector("#pa-part-summary .pa-q textarea") || {}).value || "", changed: (r.querySelector("#pa-part-summary .pa-changed") || {}).textContent || "" };`);
    const AWAY = (g) => !g.cardNew && !g.cardUse && !g.cardEdit && !g.cardAgain && !g.cardNow && !g.underNew && !g.underUse && !g.underAgain && g.cardBtn === "Draft my summary" && g.underBtn === "Draft my summary" && g.cardQs === 2;
    const atOnce = await until(async () => AWAY(await gone()), 1000);
    let g3 = await gone();
    ok(atOnce && s.lag.audDone === 0, "fix 3 (finding 7): with \"Profile saved\" the proposal for the earlier summary is put away in the open \"Summary\" row and under the Summary box: no \"Dela AI rewrite\", no \"Use this summary\", \"Edit first\" or \"Try again\"; the questions and \"Draft my summary\" are back (before the audit was read again): " + JSON.stringify(g3));
    ok(g3.answer === "Solo attorneys in Texas" && g3.changed === "Your text changed since this audit.", "fix 3 (finding 7): the member's answer is still in its box, and the row says \"Your text changed since this audit.\": " + JSON.stringify([g3.answer, g3.changed]));
    s.lag.reads = 0;
    ok(await until(() => s.lag.audDone > 0, 12000), "(fix 3: the audit is read again after the save)");
    await p.waitForTimeout(500);
    g3 = await gone();
    ok(AWAY(g3) && (await saved(FIX3)).summary === TYPED, "fix 3 (finding 7): it stays put away when the audit has been read again (the server answers the same): " + JSON.stringify(g3));
    ok((await sql(`select rewrite from profile_audit_items where id = '${s3}'`))[0].rewrite.indexOf("I help solo family law attorneys") === 0, "fix 3 (finding 7): nothing is deleted; the item still holds the proposal it was given");
    // A proposal for a box whose saved text did not change stays
    await openRow(p, "headline");
    ok(await has(p, "#pa-new-c-" + h3) && (await txt(p, "#pa-use-c-" + h3)) === "Use this headline" && (await txt(p, "#pa-now-c-" + h3)) === HEADLINE, "fix 3 (finding 7): the proposal for the headline, whose saved text did not change, is still there beside \"Your text now\"");
    // "Draft my summary" writes a new proposal, for the text the box holds now, and that one shows after a reload too
    await openRow(p, "summary");
    await $(p, "#pa-write-c-" + s3).click();
    ok(await until(() => has(p, "#pa-new-c-" + s3), 20000) && (await txt(p, "#pa-now-c-" + s3)) === TYPED, "fix 3 (finding 7): a new draft shows beside the saved text it was written for: " + JSON.stringify(await txt(p, "#pa-now-c-" + s3)));
    await p.reload(); await text(p);
    await $(p, "#pa-btn").waitFor({ timeout: 10000 });
    await openCard(p); await openRow(p, "summary");
    ok(await until(() => has(p, "#pa-new-c-" + s3), 5000), "fix 3 (finding 7): and it is still there after the page is loaded again, though the audit is older than the text");
    // The same for a rewrite item: the headline is saved with other words, and its row goes back to "✦ Rewrite my headline"
    await sr(p, `r.querySelector("#pf-go-basics").click();`);
    await $(p, "[data-pf=headline]").fill("Paralegal for family law firms");
    await $(p, "#sec-profile button.pf-save-m").click();
    await until(async () => (await has(p, ".toast")) && /Profile saved/.test(await txt(p, ".toast")), 8000);
    await openRow(p, "headline");
    ok(await until(async () => !(await has(p, "#pa-new-c-" + h3)) && (await txt(p, "#pa-write-c-" + h3)) === "✦ Rewrite my headline", 3000) && !(await has(p, "#pa-use-c-" + h3)),
      "fix 3 (finding 7): a rewrite item whose box was saved with other words goes back to \"✦ Rewrite my headline\"");
    await p.waitForTimeout(1500);
    ok(!(await has(p, "#pa-new-c-" + h3)) && (await txt(p, "#pa-write-c-" + h3)) === "✦ Rewrite my headline", "fix 3 (finding 7): and stays so after the audit was read again");
    await s.ctx.close();
    await sql("update feature_switches set state = 'off' where key in ('profile_audit', 'profile_audit_score'); select 1");

    // ---------- The admin area: the "Profile audit" card on People (admin/dela-admin.js) ----------
    // The card is for the Lawfecta Team and reads the stored audit, whatever the members' switches say: both are off here
    await sql("update feature_switches set state = 'off' where key in ('profile_audit', 'profile_audit_score'); select 1");
    const OWN = FL + 5;
    await sql(`insert into people (bd_member_id, display_name, email) values (${OWN}, 'Tessa Team', 'tessa${OWN}@login.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side(${PID(OWN)}, 'attorney', 'att_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${OWN}, 'access' where not exists (select 1 from access_list where bd_member_id = ${OWN} and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = ${OWN} and not exists (select 1 from staff_roles r where r.person_id = people.id and r.role = 'owner' and r.revoked_at is null); select 1`);
    const adminOpen = async (uid, q) => {
      const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, timezoneId: "UTC" });
      await ctx.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
      await ctx.route("https://fonts.googleapis.com/**", (r) => r.abort());
      await ctx.route("https://www.lawfecta.co/**", (r) => r.fulfill({ status: 404, body: "" }));
      const page = await ctx.newPage();
      page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
      const calls = [], posts = [], dialogs = { say: [], accept: true };
      page.on("dialog", (d) => { dialogs.say.push(d.message()); if (dialogs.accept) d.accept(); else d.dismiss(); });
      page.on("request", (q) => { if (q.method() === "POST" && q.url().includes("/admin/profile-audit/erase")) posts.push(JSON.parse(q.postData() || "{}")); });
      page.on("response", (r) => { const u = new URL(r.url()); if (u.pathname.includes("/admin/")) calls.push({ path: u.pathname.slice(u.pathname.indexOf("/admin/")), status: r.status(), url: r.url(), session: r.request().headers()["x-dela-session"] || "" }); });
      await page.goto(`${BASE}/page/DELA-Admin?uid=${uid}&plan=&tab=people`);
      await text(page);
      if (q) { await $(page, "input[aria-label=Search]").fill(q); await $(page, "button:text-is('Search')").click(); await page.waitForTimeout(700); }
      return { ctx, page, calls, posts, dialogs };
    };
    // The card as the screen shows it: its lines, the list of open checks and the table's rows
    const card = (page) => sr(page, `const c = r.querySelector("#profile-audit"); if (!c || c.style.display === "none") return null;
      return { h: (c.querySelector("h2") || {}).textContent, ps: [...c.querySelectorAll("p")].map((x) => x.textContent), lis: [...c.querySelectorAll("li")].map((x) => x.textContent),
        heads: [...c.querySelectorAll("th")].map((x) => x.textContent), rows: [...c.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((td) => td.textContent)) };`);
    const INTRO = (name, bd) => name + ", BD " + bd + ". The latest audit of this member's freelancer profile by Dela AI. Attorneys never see it, and it does not change who is found in Talent. Nothing here can be edited.";
    // Fix 1 (finding 1): the card that shows an audit has the erase box, and its first line says so
    const ERASE_LINE = " The one action is erasing this member's audits, at the foot of this card.";
    // Signing in gives each test member the name "Member <number>", so the search goes by member number
    const NAME = (bd) => "Member " + bd;
    let a = await adminOpen(OWN, String(FL)); p = a.page;
    ok(await sr(p, `return [...r.querySelectorAll("tbody tr")].filter((tr) => tr.textContent.includes("BD ${FL}")).length === 1;`), "admin, People: the search finds Paula");
    ok((await card(p)) === null, "the \"Profile audit\" card takes no room before a member is chosen");
    const where = await sr(p, `const tr = [...r.querySelectorAll("tbody tr")].find((x) => x.textContent.includes("BD ${FL}")), td = tr.lastElementChild, bs = [...td.querySelectorAll("button")], b = bs[bs.length - 1];
      return { head: [...r.querySelectorAll("thead th")].map((x) => x.textContent)[tr.children.length - 1], last: b.textContent, label: b.getAttribute("aria-label"), before: bs[bs.length - 2].textContent, type: b.type };`);
    ok(where.head === "Actions" && where.last === "Profile audit" && where.label === "Profile audit of " + NAME(FL) && where.before === "Place hold", "the \"Profile audit\" button is the last one in Paula's \"Actions\" cell, after \"Place hold\", named \"Profile audit of <name>\": " + JSON.stringify(where));
    await $(p, "button[aria-label='Profile audit of " + NAME(FL) + "']").click();
    ok(await until(async () => ((await card(p)) || { rows: [] }).rows.length > 0, 10000), "a click shows the card");
    let c = await card(p);
    const st3 = (await sql(`select score, created_at from profile_audits where person_id = ${PID(FL)} order by created_at desc limit 1`))[0];
    // Fix 3 (finding 9 of the second live check): the date carries its year, "Dec 24, 2026, 5:49 PM"
    const when = new Date(st3.created_at).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" });
    ok(c.h === "Profile audit" && c.ps[0] === INTRO(NAME(FL), FL) + ERASE_LINE && !/Read only/.test(c.ps.join(" ")) && await has(p, "#pa-erase-box #pa-erase-reason") && (await txt(p, "#pa-erase")) === "Erase this member's audits", "the card's heading and first line, word for word: " + JSON.stringify(c.ps[0]));
    const m3 = /^Date: (.+) \| Score: (\d+) of 100 \((.+)\) \| Audits so far: 3$/.exec(c.ps[1] || "");
    ok(!!m3 && /^[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} [AP]M$/.test(m3[1]) && m3[1].includes(", " + new Date(st3.created_at).getUTCFullYear() + ", "), "fix 3: the admin card's date has its year, as in \"Dec 24, 2026, 5:49 PM\": " + JSON.stringify(m3 && m3[1]));
    ok(!!m3 && m3[1] === when && Number(m3[2]) === Math.round(Number(st3.score)), "the line \"Date: ... | Score: N of 100 (band) | Audits so far: 3\", with the stored date and score, though profile_audit_score is off for members: " + JSON.stringify(c.ps[1]));
    ok(JSON.stringify(c.heads) === JSON.stringify(["Part", "Criterion", "Level", "Reason"]) && c.rows.length === 16 && c.lis.length === 0, "the table: \"Part\", \"Criterion\", \"Level\", \"Reason\" and 16 criteria rows, with no check to clear up");
    const LEVELS = ["0 Missing", "1 Vague", "2 Useful", "3 Strong", "Not applicable"];
    ok(c.rows.every((x) => LEVELS.indexOf(x[2]) >= 0 && !!x[1]) && c.rows[0][1] === "Your role" && c.rows[0][2] === "2 Useful" && c.rows[1][2] === "1 Vague" && c.rows.filter((x) => x[2] === "Not applicable").length === 1 && c.rows.filter((x) => x[2] === "Not applicable")[0][0].indexOf("Education") === 0,
      "each row shows its level as number and word (\"2 Useful\", \"1 Vague\"); Education, left out with \"Nothing to add\", reads \"Not applicable\": " + JSON.stringify(c.rows.map((x) => x[2])));
    ok(JSON.stringify(c.rows.map((x) => x[0]).filter(Boolean).map((x) => x.replace(/ \(\d+ of \d+\)$/, ""))) === JSON.stringify(PARTS) && c.rows.filter((x) => x[0]).every((x) => / \(\d+ of \d+\)$/.test(x[0])) && c.rows.every((x) => x[2] === "Not applicable" || /^Stand-in reason for /.test(x[3])),
      "the first row of each part names the part with its points, and each judged row has its reason: " + JSON.stringify(c.rows.map((x) => x[0]).filter(Boolean)));
    // A held audit
    await $(p, "input[aria-label=Search]").fill(String(HOLD));
    await $(p, "button:text-is('Search')").click();
    await $(p, "button[aria-label='Profile audit of " + NAME(HOLD) + "']").waitFor({ timeout: 10000 });
    await $(p, "button[aria-label='Profile audit of " + NAME(HOLD) + "']").click();
    await until(async () => ((await card(p)) || { rows: [] }).rows.length > 0, 10000);
    c = await card(p);
    ok(c.ps[0] === INTRO(NAME(HOLD), HOLD) + ERASE_LINE && /^Date: [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} [AP]M \| Score: Held until 1 item is cleared up \| Audits so far: 1$/.test(c.ps[1]), "a held audit: \"Score: Held until 1 item is cleared up\": " + JSON.stringify(c.ps[1]));
    ok(c.lis.length === 1 && /^To clear up, .+: The summary promises a result\. Say what you do instead\.$/.test(c.lis[0]), "with the open check under it: \"To clear up, <check>: <note>\": " + JSON.stringify(c.lis));
    ok(c.rows.length === 16 && c.rows.filter((x) => x[2] === "0 Needs fixing").length === 1 && c.rows.filter((x) => x[2] === "0 Needs fixing")[0][1] === "Everything agrees", "its 16 rows include one \"0 Needs fixing\", on \"Everything agrees\": " + JSON.stringify(c.rows.filter((x) => x[2] === "0 Needs fixing")[0]));
    ok(JSON.stringify(c.rows.map((x) => x[0]).filter(Boolean)) === JSON.stringify(PARTS), "a held audit shows each part by its name only, with no points: " + JSON.stringify(c.rows.map((x) => x[0]).filter(Boolean)));
    // The foot of the card: erasing the member's audits, with a reason
    const foot = await sr(p, `const b = r.querySelector("#pa-erase-box"), c = r.querySelector("#profile-audit"), i = r.querySelector("#pa-erase-reason"); if (!b) return null;
      return { last: c.lastElementChild === b, line: b.querySelector("p").textContent, label: b.querySelector("label").textContent, forId: b.querySelector("label").getAttribute("for"), max: i.getAttribute("maxlength"), btn: r.querySelector("#pa-erase").textContent, cls: r.querySelector("#pa-erase").className };`);
    ok(!!foot && foot.last && foot.line === "A member's audits hold short quotes from their profile. Erase them when a member asks, or when their profile held something it should not have." && foot.label === "Reason (kept in the activity log)" && foot.forId === "pa-erase-reason" && foot.max === "300" && foot.btn === "Erase this member's audits" && foot.cls === "ghost",
      "at the foot of the card: the line about erasing, the box \"Reason (kept in the activity log)\" (300 at most) and the outlined button \"Erase this member's audits\": " + JSON.stringify(foot));
    // A role that may not erase (a stand-in 403), and an erase that finds nothing (a stand-in answer): Hal's audit stays
    await $(p, "#pa-erase-reason").fill("Checking the refusal");
    await p.route((u) => u.pathname.endsWith("/admin/profile-audit/erase"), (route) => route.fulfill({ status: 403, json: { error: "forbidden" } }), { times: 1 });
    await $(p, "#pa-erase").click();
    ok(await until(async () => (await txt(p, "#pa-erase-msg")) === "Only the owner or support can erase audits.", 5000) && ((await card(p)) || { rows: [] }).rows.length === 16 && (await off(p, "#pa-erase")) === false, "a refused erase (403) says \"Only the owner or support can erase audits.\" and changes nothing on the card");
    await p.route((u) => u.pathname.endsWith("/admin/profile-audit/erase"), (route) => route.fulfill({ json: { data: { ok: true, bd_member_id: HOLD, name: NAME(HOLD), erased: false, audits: 0, items: 0 } } }), { times: 1 });
    await $(p, "#pa-erase").click();
    ok(await until(async () => (await txt(p, "#pa-erased")) === "There was nothing to erase.", 5000) && (await audits(HOLD)) === 1, "an erase that finds nothing says \"There was nothing to erase.\"");
    // A member without an audit has no button. The card's own empty line shows when the audit is gone by the time of the click.
    await $(p, "input[aria-label=Search]").fill(String(EMPTY));
    await $(p, "button:text-is('Search')").click();
    ok(await until(() => sr(p, `return [...r.querySelectorAll("tbody tr")].some((tr) => tr.textContent.includes("BD ${EMPTY}"));`), 10000) && !(await has(p, "button[aria-label='Profile audit of " + NAME(EMPTY) + "']")) && !(await text(p)).includes("Profile audit of"), "a member with no audit has no \"Profile audit\" button");
    await $(p, "input[aria-label=Search]").fill(String(HOLD));
    await $(p, "button:text-is('Search')").click();
    await $(p, "button[aria-label='Profile audit of " + NAME(HOLD) + "']").waitFor({ timeout: 10000 });
    await p.route((u) => u.pathname.endsWith("/admin/profile-audit"), (route) => route.fulfill({ json: { data: { ok: true, name: NAME(HOLD), bd_member_id: HOLD, audits: 0, audit: null } } }), { times: 1 });
    await $(p, "button[aria-label='Profile audit of " + NAME(HOLD) + "']").click();
    ok(await until(async () => ((await card(p)) || { ps: [] }).ps[1] === "No profile audit yet.", 5000) && (await card(p)).rows.length === 0, "an answer with no audit shows the card's empty line: \"No profile audit yet.\"");
    ok(!(await has(p, "#pa-erase")), "the empty card has nothing to erase: no reason box and no button");
    // Review of 2026-12-24, 7d: a role that may read the card and may not erase (a reviewer; the owner and support may
    // erase) sees no erase box, no line about it, and a card that ends at "Nothing here can be edited."
    const REV = FL + 8;
    await sql(`insert into people (bd_member_id, display_name, email) values (${REV}, 'Rhea Reviewer', 'rhea${REV}@login.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side(${PID(REV)}, 'attorney', 'att_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${REV}, 'access' where not exists (select 1 from access_list where bd_member_id = ${REV} and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'reviewer' from people where bd_member_id = ${REV} and not exists (select 1 from staff_roles r where r.person_id = people.id and r.role = 'reviewer' and r.revoked_at is null); select 1`);
    const rv = await adminOpen(REV, String(HOLD));
    await $(rv.page, "button[aria-label='Profile audit of " + NAME(HOLD) + "']").click();
    ok(await until(async () => ((await card(rv.page)) || { rows: [] }).rows.length === 16, 10000), "(a reviewer opens the card of a member)");
    const rc = await card(rv.page);
    ok(rc.ps[0] === INTRO(NAME(HOLD), HOLD) && rc.ps[0].endsWith("Nothing here can be edited.") && !rc.ps.join(" ").includes("erasing") && !(await has(rv.page, "#pa-erase-box")) && !(await has(rv.page, "#pa-erase")) && !(await has(rv.page, "#pa-erase-reason")),
      "review 7d: for a reviewer the card ends its first line at \"Nothing here can be edited.\" and has no erase box: " + JSON.stringify(rc.ps[0]));
    await rv.ctx.close();
    // Erasing Paula's three audits
    await $(p, "input[aria-label=Search]").fill(String(FL));
    await $(p, "button:text-is('Search')").click();
    await $(p, "button[aria-label='Profile audit of " + NAME(FL) + "']").waitFor({ timeout: 10000 });
    await $(p, "button[aria-label='Profile audit of " + NAME(FL) + "']").click();
    await $(p, "#pa-erase").waitFor({ timeout: 10000 });
    const itemsBefore = Number((await sql(`select count(*)::int n from profile_audit_items where person_id = ${PID(FL)}`))[0].n);
    a.posts.length = 0; a.dialogs.say.length = 0;
    await $(p, "#pa-erase").click();
    ok(await until(async () => (await txt(p, "#pa-erase-msg")) === "Write the reason first.", 3000) && a.posts.length === 0 && a.dialogs.say.length === 0, "\"Erase this member's audits\" with an empty reason says \"Write the reason first.\", asks nothing and sends nothing");
    const WHY = "The member asked for it by email on the 24th";
    await $(p, "#pa-erase-reason").fill(WHY);
    a.dialogs.accept = false;
    await $(p, "#pa-erase").click();
    await p.waitForTimeout(500);
    ok(a.dialogs.say.length === 1 && a.dialogs.say[0] === "Erase every profile audit of " + NAME(FL) + "? This cannot be undone. Their profile is not changed." && a.posts.length === 0 && (await audits(FL)) === 3 && ((await card(p)) || { rows: [] }).rows.length === 16,
      "with a reason the browser asks \"Erase every profile audit of <name>? This cannot be undone. Their profile is not changed.\"; on Cancel nothing is sent and nothing changes: " + JSON.stringify(a.dialogs.say));
    const bodyBefore = JSON.stringify(await saved(FL));
    a.dialogs.accept = true;
    await $(p, "#pa-erase").click();
    ok(await until(async () => (await has(p, "#pa-erased")), 10000) && JSON.stringify(a.posts) === JSON.stringify([{ bd: FL, reason: WHY }]), "on OK the erase is sent once, with the member's number and the reason: " + JSON.stringify(a.posts));
    c = await card(p);
    ok(itemsBefore > 0 && c.h === "Profile audit" && JSON.stringify(c.ps) === JSON.stringify([INTRO(NAME(FL), FL), "No profile audit yet.", "Erased: 3 audits and " + itemsBefore + " suggestions."]) && c.rows.length === 0 && !(await has(p, "#pa-erase")),
      "the card after the erase: \"No profile audit yet.\" and \"Erased: 3 audits and " + itemsBefore + " suggestions.\": " + JSON.stringify(c.ps));
    ok((await audits(FL)) === 0 && Number((await sql(`select count(*)::int n from profile_audit_items where person_id = ${PID(FL)}`))[0].n) === 0 && JSON.stringify(await saved(FL)) === bodyBefore, "the member's audits and suggestions are gone from the database, and their profile is as it was");
    const logs = await sql(`select detail::text d from audit_log where action = 'profile_audit_erased' and object_id = ${PID(FL)}::text`);
    const det = logs.length === 1 ? JSON.parse(logs[0].d) : {};
    ok(logs.length === 1 && det.reason === WHY && Number(det.audits) === 3 && Number(det.items) === itemsBefore && [NEW_HEADLINE, "Paralegal", "I help attorneys", "Senior paralegal", "Stand-in reason"].every((w) => logs[0].d.indexOf(w) < 0),
      "one activity log row \"profile_audit_erased\" holds the reason and the counts, and none of the profile's words: " + JSON.stringify(logs.map((x) => x.d)));
    await $(p, "input[aria-label=Search]").fill(String(FL));
    await $(p, "button:text-is('Search')").click();
    ok(await until(async () => !(await has(p, "#pa-erased")) && !(await has(p, "button[aria-label='Profile audit of " + NAME(FL) + "']")) && await sr(p, `return [...r.querySelectorAll("tbody tr")].some((tr) => tr.textContent.includes("BD ${FL}"));`), 10000), "on the next list the member's \"Profile audit\" button is gone");
    const adminCall = a.calls.find((x) => x.path === "/admin/profile-audit" && x.status === 200);
    ok(!!adminCall && !!adminCall.session, "(the card read /admin/profile-audit with the team member's session)");
    await a.ctx.close();
    // A member who is not on the team: no admin area, no card, and the request itself is refused
    a = await adminOpen(FL, ""); p = a.page;
    await p.waitForTimeout(800);
    ok(!(await has(p, "#profile-audit")) && !(await text(p)).includes("Profile audit") && !(await has(p, "input[aria-label=Search]")), "a member who is not on the team sees no People page and no \"Profile audit\" card");
    await a.ctx.close();
    // The member's own session, taken from a request of their own Dela AI page
    s = await open(browser, FL); p = s.page;
    await p.waitForTimeout(600);
    const tok = s.gets.session || "";
    const r2 = adminCall ? await fetch(adminCall.url.split("?")[0] + "?bd=" + FL, { headers: { "x-dela-session": tok } }) : null;
    const refused = r2 ? { sent: !!tok, status: r2.status, body: (await r2.text()).slice(0, 200) } : null;
    // The same request with the team member's session is answered, so the refusal is about who asks
    const r3 = adminCall ? await fetch(adminCall.url.split("?")[0] + "?bd=" + FL, { headers: { "x-dela-session": adminCall.session } }) : null;
    ok(!!r3 && r3.status === 200, "(the same request with the team member's session is answered)");
    ok(!!refused && refused.sent && refused.status >= 400 && !/levels|criteria|"audit"/.test(refused.body), "the member's own session asking /admin/profile-audit is refused and gets no audit: " + JSON.stringify(refused));
    await s.ctx.close();

    if (failed.length) throw new Error(failed.length + " checks failed:\n- " + failed.join("\n- "));
    console.log("\nALL PROFILE AUDIT CHECKS PASSED (" + passed + " checks)");
  } finally {
    for (const r of before) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
