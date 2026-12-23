// Browser test of step 130 (docs/briefs/step-130-profile-header.md): the top header of the freelancer Profile editor.
// "Edit profile" with the breadcrumb, the identity line, "Preview profile" and "Help", and one status banner that says
// whether attorneys can find the member in Talent, with the count, the checklist and one main button.
// Each banner state is made in the database (or, for "checking" and an expired check, by changing the answer of
// GET /profile in the browser), then read on the page. Switch off: the old header. Attorney workspace: no banner.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/profile-header-test.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
const FL = 2530, ATT = 2531, AG = 2532;
let passed = 0;
const failed = [];
// A failed check is reported and the run goes on to the next state, so one run lists every difference; the run fails at the end
function ok(cond, msg) { if (!cond) { failed.push(msg); console.log("FAILED:", msg); return; } passed++; console.log("ok", msg); }
async function sql(q) {
  const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) });
  const j = await r.json();
  if (!j.rows) throw new Error("SQL failed: " + JSON.stringify(j).slice(0, 400) + "\n" + q.slice(0, 300));
  return j.rows;
}
const PID = `(select id from people where bd_member_id = ${FL})`;
// The days a confirmation of availability lasts, read from settings at the start (never assumed)
let DAYS = null;
const REQUIRED = ["first_name", "last_name", "headline", "summary", "practice_areas", "services", "experience", "software", "timezone", "capacity", "linkedin", "acknowledged"];

// One state of the freelancer's profile, written straight into the tables GET /profile reads (dela_profile_state)
async function setState(o) {
  const miss = o.missing || [];
  const conf = o.confirmedDaysAgo === null ? "null" : `now() - make_interval(days => ${o.confirmedDaysAgo === undefined ? 1 : o.confirmedDaysAgo})`;
  await sql(`update side_profiles set status = '${o.status || "active"}' where person_id = ${PID} and side = 'freelancer';
    update member_profiles set missing = '{${miss.join(",")}}'::text[], availability = '${o.avail || "available"}', availability_confirmed_at = ${conf}
      where person_id = ${PID} and side = 'freelancer';
    update linkedin_checks set status = 'withdrawn' where person_id = ${PID} and status <> 'withdrawn';
    ${o.check ? `insert into linkedin_checks (person_id, url, status, reason, decided_at) values (${PID}, 'https://www.linkedin.com/in/hana-header', '${o.check}', '${(o.reason || "").replace(/'/g, "''")}', ${o.check === "pending" ? "null" : "now()"});` : ""}
    select 1`);
}

async function open(browser, uid, opts) {
  opts = opts || {};
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  if (opts.init) await ctx.addInitScript(opts.init);
  if (opts.storage) await ctx.addInitScript((kv) => { try { if (!sessionStorage.getItem("pfh-seeded")) { sessionStorage.setItem("pfh-seeded", "1"); Object.keys(kv).forEach((k) => localStorage.setItem(k, kv[k])); } } catch (e) { /* no storage */ } }, opts.storage);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://www.lawfecta.co/**", (r) => r.fulfill({ status: 404, body: "" }));
  if (opts.profileEdit) await page.route((u) => u.pathname.endsWith("/api/profile"), async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const res = await route.fetch();
    const j = await res.json();
    opts.profileEdit(j);
    route.fulfill({ response: res, body: JSON.stringify(j), headers: Object.assign({}, res.headers(), { "content-type": "application/json" }) });
  });
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=&tab=profile`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
const $ = (page, sel) => dela(page).locator(sel);
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(250); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 1500));
}
async function banner(page, ms) {
  try { await $(page, "#pf-banner").waitFor({ timeout: ms || 10000 }); } catch (e) { throw new Error("FAILED: no #pf-banner on the Profile page. Page says:\n" + (await text(page)).slice(0, 1500)); }
  // The banner follows GET /profile: wait until it is out of its first drawing
  return readBanner(page);
}
async function readBanner(page) {
  return page.evaluate(() => {
    // The words a person reads and a screen reader says: decorative arrows and chevrons (aria-hidden) are left out
    const said = (e) => { const c = e.cloneNode(true); c.querySelectorAll("[aria-hidden=true]").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
    const r = document.querySelector(".dela-host").shadowRoot, q = (s) => r.querySelector(s), tx = (s) => (q(s) ? said(q(s)) : null);
    const bar = q("#pfb-bar"), tg = q("#pfb-toggle"), list = q("#pf-checklist");
    return { state: q("#pf-banner").getAttribute("data-state"), h: tx("#pfb-h"), say: tx("#pfb-say"), go: tx("#pfb-go"), count: tx("#pfb-count"),
      barRole: bar && bar.getAttribute("role"), barText: bar && bar.getAttribute("aria-valuetext"),
      toggle: tg && { text: said(tg), expanded: tg.getAttribute("aria-expanded"), controls: tg.getAttribute("aria-controls") },
      listHidden: list ? list.hasAttribute("hidden") : null,
      rows: list ? [...list.querySelectorAll("li.pfb-row")].map((li) => ({ group: li.getAttribute("data-group"), done: li.classList.contains("pfb-done"), attn: li.classList.contains("pfb-attn"),
        act: li.querySelector(".pfb-act") ? li.querySelector(".pfb-act").getAttribute("aria-label") : null, text: li.textContent.replace(/\s+/g, " ").trim() })) : [] };
  });
}
// The count the banner must show (step 130e, Stacey's mock-up of 2026-12-20): the milestones, not the items. A milestone
// is done only when every item in it is done. Time zone, hours a week and the agreement are in "Profile information".
const MS_OF = { practice_areas: "skills", services: "skills", software: "skills", categories: "skills", experience: "exp", education: "exp", linkedin: "li" };
function msGroups(o) {
  const miss = o.missing || [], g = { info: [], skills: [], exp: [], li: [], avail: [] };
  const fresh = o.confirmedDaysAgo !== null && (o.confirmedDaysAgo === undefined ? 1 : o.confirmedDaysAgo) < DAYS;
  REQUIRED.forEach((k) => g[MS_OF[k] || "info"].push(miss.indexOf(k) < 0));
  g.li.push(o.check === "verified");
  g.avail.push(fresh && (o.avail || "available") !== "unavailable");
  return Object.keys(g).filter((k) => g[k].length).map((k) => g[k].every(Boolean));
}
function expectCount(o) { const g = msGroups(o); return g.filter(Boolean).length + " of " + g.length + " complete"; }
const allCount = () => { const n = msGroups({}).length; return n + " of " + n + " complete"; };
const activeInfo = (page) => page.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.activeElement; if (!a) return null;
  const sec = (id) => !!a.closest("#" + id); return { tag: a.tagName, id: a.id, label: a.getAttribute("aria-label") || "", text: (a.textContent || "").trim().slice(0, 60), inAvail: sec("sec-availability"), inServices: sec("pf-sec-services"), inSvc: sec("pf-svc"), inSummary: sec("pf-sec-summary"), inBasics: sec("pf-sec-basics"), inWork: sec("pf-sec-work"), inVerify: sec("sec-verify"), inBanner: sec("pf-banner"), inTools: sec("pf-tools"), inAreas: sec("prof-areas"), pf: a.closest("[data-pf]") ? a.closest("[data-pf]").getAttribute("data-pf") : "",
    seen: (() => { const r = a.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; })() }; });
// Clicks a button and gives back where the focus landed once the page has scrolled there
async function focusAfter(page, loc) { await loc.click(); await page.waitForTimeout(500); return activeInfo(page); }
// Step 130c: the steps sit folded inside their milestones. "Show all requirements" opens every milestone, so a step's own
// link can be clicked (the checklist itself is opened first when it is folded)
async function showAll(page) {
  const st = await page.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, l = r.querySelector("#pf-checklist"), a = r.querySelector("#pfb-all"); return { hidden: l ? l.hidden : null, all: a ? a.getAttribute("aria-expanded") : null }; });
  if (st.hidden) await $(page, "#pfb-toggle").click();
  // Step 130e: "Show all requirements" sits inside "How matching works"
  if (await page.evaluate(() => { const d = document.querySelector(".dela-host").shadowRoot.querySelector("#pfb-how"); return !!d && !d.open; })) await $(page, "#pfb-how > summary").click();
  if (await page.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.querySelector("#pfb-all"); return !!a && a.getAttribute("aria-expanded") === "false"; })) await $(page, "#pfb-all").click();
}
async function rowAfter(page, loc) { await showAll(page); return focusAfter(page, loc); }
// The milestones of the checklist, in the order they are shown
async function readMs(page) {
  return page.evaluate(() => {
    const said = (e) => { if (!e) return null; const c = e.cloneNode(true); c.querySelectorAll("[aria-hidden=true]").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
    const r = document.querySelector(".dela-host").shadowRoot;
    return [...r.querySelectorAll("#pf-checklist li.pfb-ms")].map((li) => { const more = li.querySelector(".pfb-ms-row .pfb-more"), items = li.querySelector("ul.pfb-items"), act = li.querySelector(".pfb-ms-row .pfb-act");
      return { key: li.getAttribute("data-ms"), title: said(li.querySelector(".pfb-ms-h")), done: li.classList.contains("pfb-done"), now: li.classList.contains("pfb-now"), note: said(li.querySelector(".pfb-ms-row .pfb-note")) || "",
        sr: said(li.querySelector(".pfb-ms-row .sr")), act: act && act.getAttribute("aria-label"), more: more && { text: said(more), expanded: more.getAttribute("aria-expanded"), controls: more.getAttribute("aria-controls") },
        items: items ? items.querySelectorAll("li.pfb-row").length : 0, itemsHidden: items ? items.hidden : null, itemsId: items && items.id,
        firstItemDone: items && items.querySelector("li.pfb-row") ? items.querySelector("li.pfb-row").classList.contains("pfb-done") : null }; });
  });
}

(async () => {
  const browser = await chromium.launch();
  const before = await sql("select key, state from feature_switches where key in ('profile_header', 'help_center', 'profiles', 'freelancer_verification', 'attorney_verification', 'bd_profile_sync', 'profile_two_way', 'new_layout', 'profile_tabs', 'skills_layout', 'profile_menu') order by key");
  const liSetting = await sql("select value::text v from settings where key = 'verify.freelancer_linkedin'");
  const reqSetting = await sql("select value::text v from settings where key = 'profile.required.freelancer'");
  try {
    DAYS = Number((await sql("select value::text v from settings where key = 'profile.availability_reconfirm_days'"))[0].v);
    if (!(DAYS > 0)) throw new Error("FAILED: the setting profile.availability_reconfirm_days is missing");
    console.log("availability lasts " + DAYS + " days (profile.availability_reconfirm_days)");
    // The row comes from migration 0520; on an older database it is added here, off
    await sql(`insert into feature_switches (key, label, gate) values ('profile_header', 'Freelancer Profile: new header with the status banner and checklist (step 130)', 'test') on conflict (key) do nothing;
      insert into feature_switches (key, label, gate) values ('profile_menu', 'Freelancer Profile: one Profile sections menu (step 130c)', 'test') on conflict (key) do nothing;
      update feature_switches set state = 'everyone' where key in ('profiles', 'freelancer_verification', 'attorney_verification');
      update feature_switches set state = 'off' where key in ('profile_header', 'help_center', 'bd_profile_sync', 'profile_two_way', 'profile_tabs', 'skills_layout', 'profile_menu');
      update settings set value = 'true' where key = 'verify.freelancer_linkedin';
      insert into people (bd_member_id, display_name, email) values (${FL}, 'Hana Header', 'hana@login.invalid'), (${ATT}, 'Abe Attorney', 'abe@login.invalid'), (${AG}, 'Ada Agency', 'ada@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${AG}), 'freelancer', 'fl_business', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'freelancer', 'fl_plus', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_plus', 'staff_grant');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${FL}, ${ATT}, ${AG}]) x where not exists (select 1 from access_list a where a.bd_member_id = x and a.channel = 'access' and a.revoked_at is null);
      insert into member_profiles (person_id, side, body, missing, score, availability, availability_confirmed_at) values (${PID}, 'freelancer',
        '{"first_name":"Hana","last_name":"Header","headline":"Saved headline","summary":"I support solo attorneys with e-filing.","practice_areas":["Family law"],"services":[{"title":"E-filing","price_from_cents":15000}],"experience":"Six years of family law support.","software":["Clio"],"timezone":"Central","capacity_hours_week":20,"linkedin":"https://www.linkedin.com/in/hana-header","acknowledged":true}',
        '{}', 100, 'available', now()) on conflict (person_id, side) do nothing; select 1`);

    // ---------- Switch off: the old header, unchanged ----------
    await setState({ missing: ["services"], check: null, confirmedDaysAgo: 1 });
    let s = await open(browser, FL);
    let p = s.page;
    let t = await waitFor(p, "Your availability");
    ok(await $(p, "#pf-banner").count() === 0 && await $(p, "#pf-hdr").count() === 0, "switch off: no status banner and no new header");
    ok((await $(p, ".pf-head h1").innerText()).trim() === "Your profile" && (await $(p, "#pf-reqs").innerText()).trim() === "View requirements" && await $(p, "#pf-ready").count() === 1, "switch off: the old title \"Your profile\", the readiness line and \"View requirements\" are there");
    ok(!t.includes("Edit profile") && !t.includes("View checklist"), "switch off: nothing of the new header shows");
    await s.ctx.close();

    await sql("update feature_switches set state = 'everyone' where key = 'profile_header'; select 1");

    // ---------- Attorney workspace: unchanged even with the switch on ----------
    s = await open(browser, ATT);
    p = s.page;
    t = await waitFor(p, "Profile and verification");
    ok(await $(p, "#pf-banner").count() === 0 && await $(p, "#pf-hdr").count() === 0, "attorney workspace: no banner and no new header with the switch on");
    await s.ctx.close();

    // ---------- An agency owner (Freelancer Business) editing their own freelancer profile: the same header ----------
    s = await open(browser, AG);
    p = s.page;
    const agB = await banner(p).catch(() => null);
    const agHd = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, q = (x) => r.querySelector(x); return { title: q("#pfb-title") && q("#pfb-title").textContent.trim(), who: q("#pfb-who") && q("#pfb-who").textContent.trim(), crumb: !!q("#pfb-account"), live: !!q("#pf-hdr #prof-live") }; });
    ok(agB && agB.state && agB.h && agHd.title === "Edit profile" && agHd.who === null && agHd.crumb && agHd.live, "agency owner (Freelancer Business): \"Edit profile\" with no line under it (step 130e), the breadcrumb, \"Preview profile\" and the banner: " + JSON.stringify([agHd, agB && agB.state]));
    await s.ctx.close();

    // ---------- Incomplete (also: the header, the open checklist on a first visit, the rows, Edit, the typed headline) ----------
    const inc = { missing: ["summary", "software"], check: null, confirmedDaysAgo: 1 };
    await setState(inc);
    s = await open(browser, FL);
    p = s.page;
    let b = await banner(p);
    ok(b.state === "incomplete" && b.h === "Hidden from Talent" && b.say === "Finish your profile so attorneys can find you." && b.go === "Continue setup", "incomplete: " + JSON.stringify([b.state, b.h, b.say, b.go]));
    ok(b.count === expectCount(inc) && b.barRole === "progressbar" && b.barText === expectCount(inc), "the count and the progress bar say " + expectCount(inc) + ": " + JSON.stringify([b.count, b.barRole, b.barText]));
    // The header
    const hd = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, q = (s) => r.querySelector(s);
      const nav = q("#pf-hdr nav.pfb-crumbs"), cur = nav && nav.querySelector("[aria-current=page]");
      return { nav: !!nav && nav.getAttribute("aria-label"), acct: q("#pfb-account") && q("#pfb-account").tagName + ":" + q("#pfb-account").textContent.trim(), cur: cur && cur.textContent.trim(),
        title: q("#pfb-title") && q("#pfb-title").tagName + ":" + q("#pfb-title").textContent.trim(), who: q("#pfb-who") && q("#pfb-who").textContent.trim(),
        live: q("#prof-live") && q("#prof-live").textContent.trim(), liveIn: !!q("#pf-hdr #prof-live"), help: !!q("#pfb-help"), oldReqs: !!q("#pf-reqs"), oldTitle: [...r.querySelectorAll("h1")].map((x) => x.textContent.trim()) }; });
    ok(hd.nav === "Breadcrumb" && hd.acct === "BUTTON:Account" && hd.cur === "Profile", "the breadcrumb is \"Account / Profile\", Account a button, Profile the current page: " + JSON.stringify(hd));
    ok(hd.title === "H1:Edit profile" && hd.oldTitle.indexOf("Your profile") < 0 && !hd.oldReqs, "the title is \"Edit profile\", and the old title and \"View requirements\" are gone: " + JSON.stringify(hd.oldTitle));
    ok(hd.who === null, "step 130e: no line under the title, as in the mock-up: " + hd.who);
    ok(hd.live === "Preview profile" && hd.liveIn, "\"Preview profile\" is in the header");
    ok(!hd.help, "\"Help\" is not shown while the Help Center is off");
    // The checklist: open on a first visit while steps are left
    ok(b.toggle && b.toggle.text === "Hide checklist" && b.toggle.expanded === "true" && b.toggle.controls === "pf-checklist" && b.listHidden === false, "first visit with steps left: the checklist is open: " + JSON.stringify(b.toggle));
    ok(b.rows.length === REQUIRED.length + 2, "one row per readiness step (" + b.rows.length + ")");
    // Step 130c: the steps sit in milestones. The milestone of the step to do next comes first and is highlighted, then the
    // other milestones with steps left, then the done ones; inside each, the steps left come first
    let ms = await readMs(p);
    ok(ms.map((m) => m.key).join(" ") === "info skills li exp avail", "the milestones are in order, the one to do next first, the done ones last: " + ms.map((m) => m.key + (m.done ? "+" : "-")).join(" "));
    ok(ms.map((m) => m.title).join(" | ") === "Profile information | Services & skills | LinkedIn verification | Professional experience | Work availability", "the five milestone names (step 130e: time zone, hours a week and the agreement are in Profile information): " + ms.map((m) => m.title).join(" | "));
    ok(ms[0].now && ms.filter((m) => m.now).length === 1 && ms.slice(0, 3).every((m) => !m.done && m.sr === "Needs attention") && ms.slice(3).every((m) => m.done && m.sr === "Done"), "only the milestone of the next step is highlighted; the others say \"Needs attention\" or \"Done\" for screen readers: " + JSON.stringify(ms.map((m) => [m.key, m.now, m.sr])));
    ok(ms.reduce((n, m) => n + m.items, 0) === REQUIRED.length + 2 && ms.every((m) => m.itemsHidden === true), "every step is in one milestone (" + ms.reduce((n, m) => n + m.items, 0) + "), and the milestones start folded");
    ok(ms[0].note === "Next: Summary (6 of 7 done)" && ms[1].note === "Next: Tech tools you use (2 of 3 done)" && ms[2].note === "Ask the Lawfecta Team to check your LinkedIn profile." && ms[3].note === "" && /^Good until .+\.$/.test(ms[4].note), "each milestone says what is next in it: " + JSON.stringify(ms.map((m) => m.note)));
    ok(ms[0].act === "Edit: Profile information" && ms[1].act === "Edit: Services & skills" && ms[2].act === "Start the LinkedIn check: LinkedIn verification" && ms[3].act === "Edit: Professional experience" && ms[4].act === "Update availability: Work availability", "each milestone's link names it: " + JSON.stringify(ms.map((m) => m.act)));
    ok(ms.every((m) => m.firstItemDone === m.done), "inside a milestone, the steps left come first");
    ok(ms[0].more && ms[0].more.text === "Show 7 items" && ms[0].more.expanded === "false" && ms[0].more.controls === ms[0].itemsId && !ms.find((m) => m.key === "avail").more && !ms.find((m) => m.key === "exp").more, "a milestone with steps left and more than one step has \"Show N items\" (aria-expanded, aria-controls); a done one and one with a single step have none (step 130e: one action per row): " + JSON.stringify(ms.map((m) => m.more && m.more.text)));
    ok(b.rows.filter((r) => !r.done).length === 3 && b.rows.filter((r) => r.group === "check").length === 1 && b.rows.filter((r) => r.group === "avail").length === 1 && b.rows.filter((r) => r.group === "profile").length === REQUIRED.length, "the rows are the account's own steps: 12 profile items, the check and availability");
    const acts = b.rows.filter((r) => !r.done).map((r) => r.act);
    ok(acts.indexOf("Edit: Summary") >= 0 && acts.indexOf("Edit: Tech tools you use") >= 0 && acts.indexOf("Start the LinkedIn check: LinkedIn check passed by the Lawfecta Team") >= 0, "each row's link names its step: " + JSON.stringify(acts));
    ok(b.rows.filter((r) => r.done && r.group === "profile").every((r) => /^Edit: /.test(r.act || "")), "done profile items keep their Edit link");
    const hidden = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, rows = [...r.querySelectorAll("#pf-checklist li.pfb-row")];
      return { done: rows.filter((li) => li.classList.contains("pfb-done")).every((li) => li.textContent.includes("Done")), attn: rows.filter((li) => !li.classList.contains("pfb-done")).every((li) => li.textContent.includes("Needs attention")) }; });
    ok(hidden.done && hidden.attn, "done rows say \"Done\" and the others \"Needs attention\" for screen readers: " + JSON.stringify(hidden));
    const how = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, d = r.querySelector("details#pfb-how"); return d && { sum: d.querySelector("summary").textContent.trim(), inList: !!d.closest("#pf-checklist") || !!d.closest("#pf-banner") }; });
    ok(how && how.sum.replace("⌄", "").trim() === "How matching works" && how.inList, "\"How matching works\" folds out inside the checklist area: " + JSON.stringify(how));
    const srvDays = Number((await sql(`select dela_profile_state(${PID}, 'freelancer')->>'availability_days' d`))[0].d);
    ok(srvDays === DAYS, "the server's availability days (st.availability_days) are the setting profile.availability_reconfirm_days: " + srvDays + " and " + DAYS);
    const howText = await p.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector("details#pfb-how").textContent);
    ok(b.rows.some((r) => r.group === "avail" && r.text.includes("in the last " + DAYS + " days")) && howText.includes("in the last " + DAYS + " days"), "the availability row and \"How matching works\" say \"in the last " + DAYS + " days\"");
    await p.screenshot({ path: path.join(SHOTS, "profile-header-incomplete.png"), fullPage: false });

    // A headline typed and not saved stays in its box while the checklist is closed and opened (no redraw)
    const head = $(p, "#sec-profile").getByLabel("Headline", { exact: true });
    await head.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
    const headEl = await head.elementHandle();
    await head.fill("Typed but not saved");
    const bannerEl = await $(p, "#pf-banner").elementHandle();
    await $(p, "#pfb-toggle").click();
    b = await readBanner(p);
    ok(b.toggle.text === "View checklist" && b.toggle.expanded === "false" && b.listHidden === true, "\"Hide checklist\" folds it: " + JSON.stringify(b.toggle));
    ok(await p.evaluate(() => localStorage.getItem("dela_pf_check")) === "0", "the folded choice is kept in the browser (dela_pf_check = 0)");
    await $(p, "#pfb-toggle").click();
    b = await readBanner(p);
    ok(b.toggle.text === "Hide checklist" && b.toggle.expanded === "true" && b.listHidden === false && await p.evaluate(() => localStorage.getItem("dela_pf_check")) === "1", "\"View checklist\" opens it again, and the choice is kept (1)");
    ok(await headEl.evaluate((e) => e.isConnected) && await bannerEl.evaluate((e) => e.isConnected) && (await headEl.evaluate((e) => e.value)) === "Typed but not saved", "opening and closing the checklist does not redraw the page: the same box still holds the typed headline");
    // Keyboard: Enter and Space on the toggle
    await $(p, "#pfb-toggle").focus();
    await p.keyboard.press("Enter");
    b = await readBanner(p);
    ok(b.toggle.expanded === "false" && b.listHidden === true, "Enter on the toggle folds the checklist");
    await p.keyboard.press("Space");
    b = await readBanner(p);
    ok(b.toggle.expanded === "true" && b.listHidden === false, "Space on the toggle opens it again");
    ok((await activeInfo(p)).id === "pfb-toggle", "focus stays on the toggle");
    // Step 130c: "Show 7 items" opens that milestone only, with no redraw; "Show all requirements" opens them all
    await $(p, "#pfb-more-info").click();
    ms = await readMs(p);
    ok(ms[0].itemsHidden === false && ms[0].more.text === "Hide items" && ms[0].more.expanded === "true" && ms.slice(1).every((m) => m.itemsHidden), "\"Show 7 items\" opens that milestone only, and its button says \"Hide items\": " + JSON.stringify(ms.map((m) => [m.key, m.itemsHidden])));
    ok(await headEl.evaluate((e) => e.isConnected) && (await headEl.evaluate((e) => e.value)) === "Typed but not saved" && (await activeInfo(p)).id === "pfb-more-info", "opening a milestone does not redraw the page (the typed headline stays) and the focus stays on its button");
    await $(p, "#pfb-more-info").click();
    ms = await readMs(p);
    ok(ms[0].itemsHidden === true && ms[0].more.text === "Show 7 items" && ms[0].more.expanded === "false", "\"Hide items\" folds it again");
    const allBtn = () => p.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.querySelector("#pfb-all"); return a && { text: a.textContent.trim(), expanded: a.getAttribute("aria-expanded"), controls: (a.getAttribute("aria-controls") || "").split(" ").filter(Boolean).length }; });
    let all = await allBtn();
    // Step 130e: it sits inside "How matching works", which starts folded, so the checklist has one action per row
    const allIn = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, a = r.querySelector("#pfb-all"), d = r.querySelector("#pfb-how"); return { inHow: !!a && !!a.closest("#pfb-how"), open: d.open, seen: !!a && a.getClientRects().length > 0 }; });
    ok(allIn.inHow && !allIn.open, "\"Show all requirements\" is inside \"How matching works\", folded at first: " + JSON.stringify(allIn));
    await $(p, "#pfb-how summary").click();
    ok(all && all.text === "Show all requirements" && all.expanded === "false" && all.controls === 5, "\"Show all requirements\" (aria-expanded, it controls the 5 milestones): " + JSON.stringify(all));
    await $(p, "#pfb-all").click();
    ms = await readMs(p);
    all = await allBtn();
    ok(ms.every((m) => m.itemsHidden === false) && all.text === "Show milestones only" && all.expanded === "true" && ms[0].more.text === "Hide items", "\"Show all requirements\" opens every milestone and says \"Show milestones only\": " + JSON.stringify(all));
    await $(p, "#pfb-all").click();
    ms = await readMs(p);
    ok(ms.every((m) => m.itemsHidden === true) && (await allBtn()).text === "Show all requirements", "\"Show milestones only\" folds them all again");
    // A milestone's own link goes straight to its first step that is not done
    let msGo = await focusAfter(p, $(p, "#pf-checklist li.pfb-ms[data-ms=skills] .pfb-ms-act"));
    ok(msGo && msGo.pf === "software", "\"Edit: Services & skills\" goes to its first step not done (tech tools): " + JSON.stringify(msGo));
    msGo = await focusAfter(p, $(p, "#pf-checklist li.pfb-ms[data-ms=li] .pfb-ms-act"));
    ok(msGo && msGo.inVerify, "\"Start the LinkedIn check: LinkedIn verification\" goes to the LinkedIn check: " + JSON.stringify(msGo));
    ok((await headEl.evaluate((e) => e.value)) === "Typed but not saved", "the milestone links keep the typed headline");
    // Edit on a profile row opens its section and focuses a field in it
    await showAll(p);
    await $(p, "#pf-checklist").getByRole("button", { name: "Edit: Summary", exact: true }).click();
    await p.waitForTimeout(400);
    let a = await activeInfo(p);
    ok(a && a.inSummary && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tag), "\"Edit: Summary\" opens the Summary section and focuses a box in it: " + JSON.stringify(a));
    ok(await $(p, "#pf-sec-summary").isVisible(), "the Summary section is shown");
    ok((await headEl.evaluate((e) => e.value)) === "Typed but not saved", "opening a missing item keeps the typed headline");
    // Continue setup goes to the first missing item
    await $(p, "#pfb-go").click();
    await p.waitForTimeout(400);
    a = await activeInfo(p);
    ok(a && a.inSummary, "\"Continue setup\" goes to the first missing item (Summary): " + JSON.stringify(a));
    // Account in the breadcrumb opens Settings (tab "ai"; the page heads it "AI settings")
    await $(p, "#pfb-account").click();
    t = await waitFor(p, "AI settings");
    ok(await $(p, "#pf-banner").count() === 0 && t.includes("Account and security"), "\"Account\" opens Settings");
    await s.ctx.close();

    // ---------- Services first: the main button says "Add services" ----------
    const svc = { missing: ["services", "software"], check: null, confirmedDaysAgo: 1 };
    await setState(svc);
    s = await open(browser, FL);
    p = s.page;
    b = await banner(p);
    ok(b.state === "incomplete" && b.go === "Add services" && b.count === expectCount(svc), "incomplete with services first: \"Add services\": " + JSON.stringify([b.state, b.go, b.count]));
    await $(p, "#pfb-go").click();
    await p.waitForTimeout(400);
    a = await activeInfo(p);
    ok(a && a.inServices, "\"Add services\" opens Services & skills and focuses a box there: " + JSON.stringify(a));
    ok(a && a.pf === "services" && a.label !== "Category to browse", "\"Add services\" puts the cursor in the services themselves (the first service or \"Add a service\"), not in \"Lawfecta categories\": " + JSON.stringify(a));
    await s.ctx.close();

    // ---------- Tech tools first: "Continue setup" (never "Add services"), and the cursor goes to the tools ----------
    const sw = { missing: ["software"], check: null, confirmedDaysAgo: 1 };
    await setState(sw);
    s = await open(browser, FL);
    p = s.page;
    b = await banner(p);
    ok(b.state === "incomplete" && b.go === "Continue setup" && b.count === expectCount(sw), "tech tools first: the button says \"Continue setup\", not \"Add services\": " + JSON.stringify([b.state, b.go, b.count]));
    a = await focusAfter(p, $(p, "#pfb-go"));
    ok(a && a.inServices && a.pf === "software" && a.tag === "SUMMARY", "\"Continue setup\" for tech tools puts the cursor on the first tool group: " + JSON.stringify(a));
    await s.ctx.close();

    // ---------- Step 129's tabs on (switch profile_tabs): the header stays above the tabs, "Add services" opens the Services tab ----------
    const hasTabs = (await sql("select count(*)::int n from feature_switches where key = 'profile_tabs'"))[0].n > 0;
    if (hasTabs) {
      await setState(svc);
      await sql("update feature_switches set state = 'everyone' where key = 'profile_tabs'; select 1");
      s = await open(browser, FL);
      p = s.page;
      b = await banner(p);
      const order = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const hd = r.querySelector("#pf-hdr"), tb = r.querySelector(".pf-tabs"); return { hd: !!hd, tb: !!tb, before: !!(hd && tb && (hd.compareDocumentPosition(tb) & Node.DOCUMENT_POSITION_FOLLOWING)) }; });
      ok(order.hd && order.tb && order.before, "with profile_tabs on, the new header sits above the tab bar: " + JSON.stringify(order));
      ok(b.state === "incomplete" && b.go === "Add services", "with profile_tabs on, the banner still says \"Add services\": " + JSON.stringify([b.state, b.go]));
      await $(p, "#pfb-go").click();
      await p.waitForTimeout(500);
      a = await activeInfo(p);
      const sel = await $(p, "#pf-tab-services").getAttribute("aria-selected");
      ok(a && a.inSvc && sel === "true", "with profile_tabs on, \"Add services\" opens the Services tab and focuses a box there: " + JSON.stringify([a, sel]));
      ok(a && a.pf === "services", "with profile_tabs on, the cursor is in the services themselves: " + JSON.stringify(a));
      await s.ctx.close();
      // Tech tools first with tabs on: they live in "Skills & tools" on the Public profile tab, so the button says "Continue setup"
      await setState(sw);
      s = await open(browser, FL);
      p = s.page;
      b = await banner(p);
      ok(b.state === "incomplete" && b.go === "Continue setup", "with profile_tabs on, tech tools first says \"Continue setup\", not \"Add services\": " + JSON.stringify([b.state, b.go]));
      a = await focusAfter(p, $(p, "#pfb-go"));
      const selPub = await $(p, "#pf-tab-public").getAttribute("aria-selected");
      ok(a && a.inServices && a.pf === "software" && selPub === "true", "with profile_tabs on, \"Continue setup\" opens the Public profile tab at the tech tools: " + JSON.stringify([a, selPub]));
      await s.ctx.close();
      await sql("update feature_switches set state = 'off' where key = 'profile_tabs'; select 1");
    } else console.log("profile_tabs switch not in this database: tabs check skipped");

    // ---------- Step 128's layout on (switch skills_layout): practice areas and tech tools sit in boxes that start folded ----------
    // "Continue setup" and "Edit" open the item's own box, put the cursor there and scroll it onto the screen, with tabs off and on
    const hasSkills = (await sql("select count(*)::int n from feature_switches where key = 'skills_layout'"))[0].n > 0;
    if (hasSkills) {
      const two = { missing: ["practice_areas", "software"], check: null, confirmedDaysAgo: 1 };
      for (const tabs of hasTabs ? ["off", "everyone"] : ["off"]) {
        await setState(two);
        await sql(`update feature_switches set state = 'everyone' where key = 'skills_layout'; ${hasTabs ? `update feature_switches set state = '${tabs}' where key = 'profile_tabs';` : ""} select 1`);
        const how = "with skills_layout on and profile_tabs " + tabs;
        s = await open(browser, FL);
        p = s.page;
        b = await banner(p);
        ok(b.state === "incomplete" && b.go === "Continue setup" && b.count === expectCount(two), how + ", practice areas and tech tools missing: \"Continue setup\": " + JSON.stringify([b.state, b.go, b.count]));
        ok(await $(p, "#pf-tools").count() === 1 && !(await $(p, "#pf-tools").evaluate((d) => d.open)), how + ", the \"Tech tools\" box starts folded");
        a = await focusAfter(p, $(p, "#pfb-go"));
        await p.waitForTimeout(700);
        a = await activeInfo(p);
        const areasOpen = await $(p, "#prof-areas").evaluate((d) => d.open);
        ok(a && a.inAreas && a.tag === "SUMMARY" && areasOpen && a.seen, how + ", \"Continue setup\" opens the \"Practice areas\" box, puts the cursor on it and shows it: " + JSON.stringify([a, areasOpen]));
        a = await rowAfter(p, $(p, "#pf-checklist li.pfb-row[data-key=software] .pfb-act"));
        await p.waitForTimeout(700);
        a = await activeInfo(p);
        const toolsOpen = await $(p, "#pf-tools").evaluate((d) => d.open);
        ok(a && a.inTools && a.pf === "software" && a.tag === "SUMMARY" && toolsOpen, how + ", \"Edit: Tech tools\" opens the \"Tech tools\" box and puts the cursor on the first tool group, not in the main category: " + JSON.stringify([a, toolsOpen]));
        ok(a && a.seen, how + ", the page scrolls the tool group onto the screen, so the cursor can be seen: " + JSON.stringify(a));
        await s.ctx.close();
        // The older card "Match-ready: ... steps done" ("Matching & verification") has its own "Add it" links: they open the
        // folded "Tech tools" box the same way, so the cursor is never lost inside a folded box
        s = await open(browser, FL);
        p = s.page;
        await banner(p);
        // The card sits on the "Matching & verification" tab, which is there with or without the step 129 tabs
        await dela(p).getByRole("tab", { name: "Matching & verification" }).click();
        await $(p, "#ready-steps").evaluate((d) => { d.open = true; });
        a = await focusAfter(p, $(p, "#ready-card").getByRole("button", { name: "Add it: Tech tools you use", exact: true }));
        await p.waitForTimeout(700);
        a = await activeInfo(p);
        const toolsOpen2 = await $(p, "#pf-tools").evaluate((d) => d.open);
        ok(a && a.inTools && a.pf === "software" && a.tag === "SUMMARY" && toolsOpen2 && a.seen, how + ", the card's \"Add it: Tech tools you use\" opens the \"Tech tools\" box and puts the cursor on the first tool group, on the screen: " + JSON.stringify([a, toolsOpen2]));
        await s.ctx.close();
      }
      await sql(`update feature_switches set state = 'off' where key in ('skills_layout', 'profile_tabs'); select 1`);
    } else console.log("skills_layout switch not in this database: step 128 layout check skipped");

    // ---------- Edit on Headline and LinkedIn profile address: their own sections ----------
    await setState({ missing: ["headline", "linkedin"], check: null, confirmedDaysAgo: 1 });
    s = await open(browser, FL);
    p = s.page;
    b = await banner(p);
    const liRow = b.rows.find((r) => !r.done && /^Edit: LinkedIn/.test(r.act || ""));
    ok(b.state === "incomplete" && b.rows.some((r) => r.act === "Edit: Headline" && !r.done) && liRow && liRow.act === "Edit: LinkedIn profile address", "Headline and LinkedIn profile address need attention: " + JSON.stringify(b.rows.filter((r) => !r.done).map((r) => r.act)));
    a = await rowAfter(p, $(p, "#pf-checklist").getByRole("button", { name: "Edit: Headline", exact: true }));
    ok(a && a.inBasics && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tag), "\"Edit: Headline\" focuses a box in Basics: " + JSON.stringify(a));
    ok(a && a.pf === "headline" && a.label === "Headline", "\"Edit: Headline\" puts the cursor in the Headline box itself, not in First name: " + JSON.stringify(a));
    a = await rowAfter(p, $(p, "#pf-checklist").getByRole("button", { name: (liRow && liRow.act) || "Edit: LinkedIn profile address", exact: true }));
    ok(a && a.inWork && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tag), "\"" + ((liRow && liRow.act) || "Edit: LinkedIn") + "\" focuses a box in How you work: " + JSON.stringify(a));
    ok(a && a.pf === "linkedin", "the LinkedIn row's Edit puts the cursor in the LinkedIn box itself, not in Time zone: " + JSON.stringify(a));
    // Rows already done keep their Edit, and each one lands in its own box too
    for (const [key, want] of [["last_name", (x) => x.pf === "last_name" && x.label === "Last name"], ["capacity", (x) => x.pf === "capacity_hours_week"], ["acknowledged", (x) => x.pf === "acknowledged" && x.tag === "INPUT"], ["timezone", (x) => x.id === "pf-tz"], ["practice_areas", (x) => x.tag === "SUMMARY"]]) {
      a = await rowAfter(p, $(p, "#pf-checklist li.pfb-row[data-key=" + key + "] .pfb-act"));
      ok(a && want(a), "\"Edit\" on the " + key + " row puts the cursor in its own box: " + JSON.stringify(a));
    }
    await s.ctx.close();
    // The rows know their item by name: with LinkedIn first in the required list, every link still lands in the right box
    const reordered = ["linkedin"].concat(REQUIRED.filter((k) => k !== "linkedin"));
    await sql(`update settings set value = '${JSON.stringify(reordered)}' where key = 'profile.required.freelancer'; select 1`);
    s = await open(browser, FL);
    p = s.page;
    b = await banner(p);
    ok(b.rows[0] && /^Edit: LinkedIn/.test(b.rows[0].act || "") && b.go === "Continue setup", "with LinkedIn first in the required list, the first row is LinkedIn: " + JSON.stringify(b.rows.slice(0, 2).map((r) => r.act)));
    a = await focusAfter(p, $(p, "#pfb-go"));
    ok(a && a.pf === "linkedin", "\"Continue setup\" goes to LinkedIn, now the first missing item: " + JSON.stringify(a));
    a = await rowAfter(p, $(p, "#pf-checklist").getByRole("button", { name: "Edit: Headline", exact: true }));
    ok(a && a.pf === "headline", "with the other order, \"Edit: Headline\" still puts the cursor in Headline: " + JSON.stringify(a));
    await s.ctx.close();
    await sql(`update settings set value = '${reqSetting[0].v.replace(/'/g, "''")}' where key = 'profile.required.freelancer'; select 1`);

    // ---------- Priority: missing items come before a rejected check and "Not taking new work" ----------
    await setState({ missing: ["summary"], check: "not_verified", reason: "The name does not match.", avail: "unavailable", confirmedDaysAgo: 1 });
    s = await open(browser, FL);
    p = s.page;
    b = await banner(p);
    ok(b.state === "incomplete" && b.go === "Continue setup", "a missing item comes first, before the check and availability: " + b.state);
    await s.ctx.close();

    // ---------- Verify start (and: the check comes before "Not taking new work") ----------
    await setState({ missing: [], check: null, avail: "unavailable", confirmedDaysAgo: 1 });
    s = await open(browser, FL);
    p = s.page;
    b = await banner(p);
    ok(b.state === "verify_start" && b.h === "Hidden from Talent" && b.say === "Ask the Lawfecta Team to check your LinkedIn profile." && b.go === "Start the LinkedIn check", "verify_start, before unavailable: " + JSON.stringify([b.state, b.h, b.say, b.go]));
    a = await focusAfter(p, $(p, "#pfb-go"));
    ok(a && a.inVerify, "\"Start the LinkedIn check\" puts the focus in the LinkedIn check (#sec-verify): " + JSON.stringify(a));
    a = await rowAfter(p, $(p, "#pf-checklist").locator("li.pfb-row[data-group=check] .pfb-act"));
    ok(a && a.inVerify, "the check row's \"Start the LinkedIn check\" goes there too: " + JSON.stringify(a));
    await s.ctx.close();

    // ---------- Verify fix: rejected with the Team's reason, and without one ----------
    await setState({ missing: [], check: "not_verified", reason: "The name on LinkedIn does not match your profile.", confirmedDaysAgo: 1 });
    s = await open(browser, FL);
    p = s.page;
    b = await banner(p);
    ok(b.state === "verify_fix" && b.h === "Hidden from Talent" && /^Your LinkedIn check/.test(b.say || "") && b.say.includes("The name on LinkedIn does not match your profile.") && b.go === "Review details", "verify_fix with the Team's reason: " + JSON.stringify([b.state, b.say, b.go]));
    ok(b.rows.some((r) => !r.done && r.group === "check" && /^Review details: /.test(r.act || "")), "the check's row says \"Review details\"");
    a = await focusAfter(p, $(p, "#pfb-go"));
    ok(a && a.inVerify, "\"Review details\" puts the focus in the LinkedIn check (#sec-verify): " + JSON.stringify(a));
    a = await rowAfter(p, $(p, "#pf-checklist").locator("li.pfb-row[data-group=check] .pfb-act"));
    ok(a && a.inVerify, "the check row's \"Review details\" goes there too: " + JSON.stringify(a));
    await s.ctx.close();
    await setState({ missing: [], check: "not_verified", reason: "", confirmedDaysAgo: 1 });
    s = await open(browser, FL);
    p = s.page;
    b = await banner(p);
    ok(b.state === "verify_fix" && b.say === "Your LinkedIn check needs a correction.", "verify_fix without a reason: " + b.say);
    await s.ctx.close();
    // Expired (only an attorney's license can expire in the database today): the answer of GET /profile is changed
    await setState({ missing: [], check: "verified", confirmedDaysAgo: 1 });
    s = await open(browser, FL, { profileEdit: (j) => { if (j.state) { j.state.verification = "expired"; j.state.readiness = "verification_pending"; } } });
    p = s.page;
    b = await banner(p);
    ok(b.state === "verify_fix" && b.say === "Your LinkedIn check is out of date. Renew it." && b.go === "Review details", "an expired check: " + JSON.stringify([b.state, b.say, b.go]));
    await s.ctx.close();

    // ---------- Unavailable (verified, profile complete) ----------
    const unav = { missing: [], check: "verified", avail: "unavailable", confirmedDaysAgo: 1 };
    await setState(unav);
    s = await open(browser, FL);
    p = s.page;
    const avReq = [];
    p.on("request", (r) => { if (r.url().includes("/profile/availability")) avReq.push(r.method() + " " + r.url()); });
    b = await banner(p);
    ok(b.state === "unavailable" && b.h === "Hidden from Talent" && b.say === "You've chosen not to take new work." && b.go === "Update availability" && b.count === expectCount(unav), "unavailable: " + JSON.stringify([b.state, b.say, b.go, b.count]));
    ok(b.rows.some((r) => !r.done && r.group === "avail" && /^Update availability: /.test(r.act || "")), "the availability row says \"Update availability\"");
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await $(p, "#pfb-go").click();
    await p.waitForTimeout(800);
    a = await activeInfo(p);
    ok(a && a.inAvail && a.tag === "BUTTON", "\"Update availability\" focuses the first choice in \"Your availability\": " + JSON.stringify(a));
    const inView = await p.evaluate(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("#sec-availability").getBoundingClientRect(); return e.bottom > 0 && e.top < window.innerHeight; });
    ok(inView, "and \"Your availability\" is scrolled into view");
    await showAll(p);
    await $(p, "#pf-checklist").locator("li.pfb-row[data-group=avail] .pfb-act").click();
    await p.waitForTimeout(500);
    ok((await activeInfo(p)).inAvail, "the availability row's link goes to the same place");
    ok(avReq.length === 0, "no availability request is sent: " + JSON.stringify(avReq));
    await s.ctx.close();

    // ---------- Stale (and: stale comes before a pending check) ----------
    for (const [label, st] of [["never confirmed", { missing: [], check: "verified", confirmedDaysAgo: null }], ["older than the days", { missing: [], check: "verified", confirmedDaysAgo: DAYS + 2 }], ["with a pending check", { missing: [], check: "pending", confirmedDaysAgo: DAYS + 2 }]]) {
      await setState(st);
      s = await open(browser, FL);
      p = s.page;
      const req = [];
      p.on("request", (r) => { if (r.url().includes("/profile/availability")) req.push(r.method() + " " + r.url()); });
      b = await banner(p);
      ok(b.state === "stale" && b.h === "Hidden from Talent" && /^Confirm your availability so attorneys can find you\./.test(b.say || "") && b.go === "Confirm availability" && b.count === expectCount(st), "stale, " + label + ": " + JSON.stringify([b.state, b.say, b.go, b.count]));
      await $(p, "#pfb-go").click();
      await p.waitForTimeout(800);
      a = await activeInfo(p);
      ok(a && a.inAvail && a.tag === "BUTTON" && req.length === 0, "\"Confirm availability\" only focuses the choices and sends nothing (" + label + "): " + JSON.stringify([a, req]));
      ok(b.rows.some((r) => !r.done && r.group === "avail" && /^Update availability: /.test(r.act || "")), "the availability row says \"Update availability\" (" + label + ")");
      if (st.confirmedDaysAgo) ok(/^Confirm your availability so attorneys can find you\. Last confirmed .+; it ran out on .+\.$/.test(b.say || "") && !/valid until/.test(b.say || ""), "a confirmation that ran out names the day it ran out (" + label + "): " + b.say);
      if (label === "never confirmed") {
        // The member confirms: the banner moves on without a reload, and the count goes up by one
        await $(p, "#sec-availability").locator("button").filter({ hasText: "Available for new work" }).first().click();
        await p.waitForFunction(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("#pf-banner"); return e && e.getAttribute("data-state") !== "stale"; }, null, { timeout: 8000 }).catch(() => {});
        const after = await readBanner(p);
        ok(after.state === "ready" && after.h === "Visible in Talent" && after.count === allCount() && req.length === 1, "choosing \"Available for new work\" saves once and the banner says \"Visible in Talent\" with every step done: " + JSON.stringify([after.state, after.count, req]));
      }
      await s.ctx.close();
    }

    // ---------- Pending ----------
    const pend = { missing: [], check: "pending", confirmedDaysAgo: 1 };
    await setState(pend);
    s = await open(browser, FL);
    p = s.page;
    b = await banner(p);
    ok(b.state === "pending" && b.h === "Hidden from Talent" && b.say === "The Lawfecta Team is reviewing your information." && b.go === "View status" && b.count === expectCount(pend), "pending: " + JSON.stringify([b.state, b.say, b.go, b.count]));
    ok(b.rows.some((r) => !r.done && r.group === "check" && /^View status: /.test(r.act || "")), "the check's row says \"View status\"");
    a = await focusAfter(p, $(p, "#pfb-go"));
    ok(a && a.inVerify, "\"View status\" puts the focus in the LinkedIn check (#sec-verify): " + JSON.stringify(a));
    a = await rowAfter(p, $(p, "#pf-checklist").locator("li.pfb-row[data-group=check] .pfb-act"));
    ok(a && a.inVerify, "the check row's \"View status\" goes there too: " + JSON.stringify(a));
    t = await text(p);
    ok(!/Ask for the check again|Send it again/i.test(b.say + " " + b.rows.map((r) => r.text).join(" ")), "a pending check is never asked for again");
    await s.ctx.close();

    // ---------- Ready (folded by default; Help when the Help Center is on) ----------
    const rdy = { missing: [], check: "verified", confirmedDaysAgo: 1 };
    await setState(rdy);
    await sql("update feature_switches set state = 'everyone' where key = 'help_center'; select 1");
    s = await open(browser, FL);
    p = s.page;
    b = await banner(p);
    ok(b.state === "ready" && b.h === "Visible in Talent" && b.say === "Attorneys can find and invite you." && b.go === "Preview profile" && b.count === expectCount(rdy) && b.count === allCount(), "ready: " + JSON.stringify([b.state, b.h, b.say, b.go, b.count]));
    // Step 130e (Stacey's mock-up of 2026-12-20): one action per row. Every milestone is done, so none has "Show N
    // items", and a passed "LinkedIn verification" says "View status" and opens the check, not the LinkedIn address box
    const rdyMs = await readMs(p);
    ok(rdyMs.length === 5 && rdyMs.every((m) => m.done && !m.more), "ready: five done milestones, none with \"Show N items\": " + JSON.stringify(rdyMs.map((m) => [m.key, m.done, m.more && m.more.text])));
    ok((rdyMs.find((m) => m.key === "li") || {}).act === "View status: LinkedIn verification" && rdyMs.filter((m) => m.key !== "li" && m.key !== "avail").every((m) => /^Edit: /.test(m.act || "")), "a passed LinkedIn verification says \"View status\"; the profile milestones say \"Edit\": " + JSON.stringify(rdyMs.map((m) => m.act)));
    ok(b.toggle.text === "View checklist" && b.toggle.expanded === "false" && b.listHidden === true, "ready with no choice kept: the checklist is folded");
    ok(b.rows.every((r) => r.done && !r.attn), "every row is done");
    // Step 130c (design review, Phase A): one Help. It opens the guide for this page beside it, and there is no "Learn more" link
    const help = await p.evaluate(() => { const l = document.querySelector(".dela-host").shadowRoot.querySelector("#pfb-help"); return l && { tag: l.tagName, text: l.textContent.trim(), popup: l.getAttribute("aria-haspopup") }; });
    ok(help && help.tag === "BUTTON" && help.text === "Help" && help.popup === "dialog", "\"Help\" is a button that opens the guide beside the page while the Help Center is on: " + JSON.stringify(help));
    ok(await $(p, "#hc-learn").count() === 0, "the freelancer Profile has one Help: no \"Learn more about this page\" link");
    const helpTitle = (await sql("select title from help_articles where slug = 'profile-status-banner'"))[0].title;
    await $(p, "#pfb-help").click();
    await $(p, "aside.hc-panel #hc-title").waitFor({ timeout: 8000 }).catch(() => {});
    const pan = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, t = r.querySelector("aside.hc-panel #hc-title"); return { title: t && t.textContent.trim(), focus: r.activeElement && r.activeElement.id, banner: !!r.querySelector("#pf-banner") }; });
    ok(pan.title === helpTitle && pan.focus === "hc-title" && pan.banner, "\"Help\" opens \"" + helpTitle + "\" in the panel beside the Profile, and the Profile stays: " + JSON.stringify(pan));
    await p.keyboard.press("Escape");
    await p.waitForTimeout(200);
    ok(await $(p, "aside.hc-panel").count() === 0 && (await activeInfo(p)).id === "pfb-help", "Escape closes the guide and the focus goes back to \"Help\"");
    await $(p, "#pfb-toggle").click();
    b = await readBanner(p);
    ok(b.listHidden === false && await $(p, "details#pfb-how").count() === 1, "\"How matching works\" stays after everything is done");
    await p.screenshot({ path: path.join(SHOTS, "profile-header-ready.png"), fullPage: false });
    await $(p, "#pfb-go").click();
    await waitFor(p, "Previewing as an attorney");
    ok(true, "\"Preview profile\" in the banner opens the profile as an attorney sees it");
    await s.ctx.close();
    await sql(`update feature_switches set state = '${(before.find((x) => x.key === "help_center") || {}).state || "off"}' where key = 'help_center'; select 1`);

    // The choice is kept: open while steps are left unless the member folded it
    await setState(inc);
    s = await open(browser, FL, { storage: { dela_pf_check: "0" } });
    p = s.page;
    b = await banner(p);
    ok(b.state === "incomplete" && b.toggle.expanded === "false" && b.listHidden === true, "a member who folded the checklist finds it folded, even with steps left");
    await $(p, "#pfb-toggle").click();
    await p.reload();
    b = await banner(p);
    ok(b.toggle.expanded === "true" && b.listHidden === false, "and opened again, it stays open after a reload");
    await s.ctx.close();
    await setState(rdy);
    s = await open(browser, FL, { storage: { dela_pf_check: "1" } });
    p = s.page;
    b = await banner(p);
    ok(b.state === "ready" && b.toggle.expanded === "true" && b.listHidden === false, "a member who kept it open finds it open when ready");
    await s.ctx.close();
    await setState(inc);
    s = await open(browser, FL, { storage: { dela_pf_check_seen: "1" } });
    p = s.page;
    b = await banner(p);
    ok(b.state === "incomplete" && b.toggle.expanded === "false" && b.listHidden === true, "a later visit with no choice made starts folded, even with steps left (as the help article says)");
    await s.ctx.close();
    await setState(rdy);

    // ---------- Paused (first, even with missing items) ----------
    // The Help page is drawn in the new layout only (helpView), so new_layout and help_center are on for this part
    const paused = { missing: ["summary"], check: null, confirmedDaysAgo: 1, status: "restricted" };
    await setState(paused);
    await sql("update feature_switches set state = 'everyone' where key in ('help_center', 'new_layout'); select 1");
    s = await open(browser, FL);
    p = s.page;
    b = await banner(p);
    ok(b.state === "paused" && b.h === "Matching paused" && b.say === "Matching is paused on your account. Contact the Lawfecta Team." && b.go === "Contact support", "paused comes first: " + JSON.stringify([b.state, b.h, b.say, b.go]));
    ok(await p.evaluate(() => typeof window.HelpCrunch) === "undefined", "(no HelpCrunch chat on this page)");
    await $(p, "#pfb-go").click();
    await $(p, "#pf-banner").waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    // The Help page's own sentence (never the text of a timeout message, which quotes the words it waited for)
    t = await waitFor(p, "Guides for the freelancer workspace").catch(() => "");
    ok(await $(p, "#pf-banner").count() === 0 && t.includes("Help Center") && t.includes("Guides for the freelancer workspace"), "with no support chat on the page, \"Contact support\" opens the Help page: " + (await $(p, "#pf-banner").count() ? "the Profile is still shown" : t.slice(0, 200).replace(/\n/g, " | ")));
    await s.ctx.close();
    // With the HelpCrunch chat on the page: a stand-in that records what DELA asks of it
    s = await open(browser, FL, { init: () => { window.__hcCalls = []; window.HelpCrunch = function () { window.__hcCalls.push([].slice.call(arguments).filter((x) => typeof x === "string").join(" ")); }; } });
    p = s.page;
    b = await banner(p);
    ok(b.state === "paused", "paused, with the support chat on the page");
    await $(p, "#pfb-go").click();
    await p.waitForTimeout(400);
    const hcCalls = await p.evaluate(() => window.__hcCalls);
    ok(hcCalls.indexOf("openChat") >= 0 && await $(p, "#pf-banner").count() === 1, "\"Contact support\" opens the support chat (HelpCrunch openChat) and stays on the Profile: " + JSON.stringify(hcCalls));
    await s.ctx.close();
    for (const k of ["help_center", "new_layout"]) await sql(`update feature_switches set state = '${(before.find((x) => x.key === k) || {}).state || "off"}' where key = '${k}'; select 1`);
    await setState(rdy);

    // ---------- Checking: GET /profile without a state; Retry reads it again ----------
    let broken = true;
    s = await open(browser, FL, { profileEdit: (j) => { if (broken) delete j.state; } });
    p = s.page;
    b = await banner(p);
    ok(b.state === "checking" && b.h === "Checking status" && b.say === "We could not check your status." && b.go === "Retry", "with no state from the server: " + JSON.stringify([b.state, b.h, b.say, b.go]));
    ok(b.count === null && b.toggle === null && !(await text(p)).match(/\b0 of \d+ complete/) && !(await text(p)).includes("Visible in Talent"), "no count, no checklist button and no guessed visibility");
    ok(await p.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector("#pf-banner").classList.contains("pfb-checking")), "the \"Checking status\" banner has its own class (pfb-checking), so its icon takes its colour");
    // A real outage: the reading fails outright. The banner stays, "Retry" turns itself back on and says why.
    const isProfile = (u) => u.pathname.endsWith("/api/profile");
    const fail = (route) => (route.request().method() === "GET" ? route.abort() : route.continue());
    await p.route(isProfile, fail);
    await $(p, "#pfb-go").click();
    await p.waitForFunction(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("#pfb-go"); return e && !e.disabled; }, null, { timeout: 8000 }).catch(() => {});
    b = await readBanner(p);
    const goOn = await p.evaluate(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("#pfb-go"); return !!e && !e.disabled; });
    ok(b.state === "checking" && b.go === "Retry" && goOn && b.say === "We could not check your status. Try again in a minute.", "when the reading fails outright, the banner stays, \"Retry\" works again and says to try again: " + JSON.stringify([b.state, b.go, goOn, b.say]));
    await p.unroute(isProfile, fail);
    broken = false;
    await $(p, "#pfb-go").click();
    await p.waitForFunction(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("#pf-banner"); return e && e.getAttribute("data-state") !== "checking"; }, null, { timeout: 8000 }).catch(() => {});
    b = await readBanner(p);
    ok(b.state === "ready" && b.h === "Visible in Talent", "\"Retry\" reads the status again: " + b.state);
    await s.ctx.close();
    // A sign-in that ended: "Retry" gets a 401 answer. The whole page then says so and offers "Refresh", so the member is
    // told what to do instead of being asked to try again in a minute (AI review issue 106)
    broken = true;
    s = await open(browser, FL, { profileEdit: (j) => { if (broken) delete j.state; } });
    p = s.page;
    b = await banner(p);
    const ended = (route) => (route.request().method() === "GET" ? route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "signed_out" }) }) : route.continue());
    await p.route(isProfile, ended);
    await $(p, "#pfb-go").click();
    await dela(p).getByRole("button", { name: "Refresh", exact: true }).waitFor({ timeout: 8000 }).catch(() => {});
    const endTxt = await text(p);
    ok(endTxt.includes("Your sign in ended") && endTxt.includes("Refresh the page to keep going") && await dela(p).getByRole("button", { name: "Refresh", exact: true }).count() === 1, "when the sign-in has ended, \"Retry\" leads to the page \"Your sign in ended\" with its \"Refresh\" button: " + endTxt.slice(0, 200));
    await p.unroute(isProfile, ended);
    broken = false;
    await s.ctx.close();
    // Typed work survives a status that could not be read and the Retry after it
    broken = false;
    s = await open(browser, FL, { profileEdit: (j) => { if (broken) delete j.state; } });
    p = s.page;
    b = await banner(p);
    ok(b.state === "ready", "(ready before the next reading fails)");
    await $(p, "#sec-profile").getByLabel("Headline", { exact: true }).fill("Typed before the check failed");
    broken = true;
    // Choosing "Available for new work" saves availability and reads the profile again; this answer has no state
    await $(p, "#sec-availability").locator("button").filter({ hasText: "Available for new work" }).first().click();
    await p.waitForFunction(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("#pf-banner"); return e && e.getAttribute("data-state") === "checking"; }, null, { timeout: 8000 }).catch(() => {});
    b = await readBanner(p);
    ok(b.state === "checking", "the next reading without a state shows \"Checking status\": " + b.state);
    ok(await $(p, "#sec-profile").getByLabel("Headline", { exact: true }).inputValue() === "Typed before the check failed", "the typed headline is still in its box while the status is being checked");
    broken = false;
    await $(p, "#pfb-go").click();
    await p.waitForFunction(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("#pf-banner"); return e && e.getAttribute("data-state") !== "checking"; }, null, { timeout: 8000 }).catch(() => {});
    b = await readBanner(p);
    const kept = await $(p, "#sec-profile").getByLabel("Headline", { exact: true }).inputValue();
    ok(b.state === "ready" && kept === "Typed before the check failed", "after \"Retry\" the status is back and the typed headline is kept: " + JSON.stringify([b.state, kept]));
    await s.ctx.close();

    console.log("\n" + passed + " checks passed");
    if (failed.length) throw new Error(failed.length + " checks failed:\n- " + failed.join("\n- "));
  } finally {
    // Leave the switches as the earlier suites had them, for the suites after this one
    for (const r of before) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    if (liSetting[0]) await sql(`update settings set value = '${liSetting[0].v.replace(/'/g, "''")}' where key = 'verify.freelancer_linkedin'; select 1`).catch(() => {});
    if (reqSetting[0]) await sql(`update settings set value = '${reqSetting[0].v.replace(/'/g, "''")}' where key = 'profile.required.freelancer'; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
