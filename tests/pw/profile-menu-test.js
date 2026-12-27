// Browser test of step 130c (docs/briefs/step-130c-profile-editor-refinement.md, switch profile_menu): on the freelancer
// and agency Profile page, one "Profile sections" menu at the left replaces the tab row and the inner menu. Its items open a
// section of the form (Basics, Categories & skills, Experience & education, Contact details, Profile documents, Work hours
// & agreement) or a part of the page (Services, Work availability, LinkedIn check, Meeting hours, Articles, Promotions,
// Reviews). Summary is inside Basics, under Headline, with the "public profile" notice after it. A mark shows what needs
// attention. Every place a link names (the banner, the checklist, Home) still opens, now through the menu.
// Switch off: the page is as before. Attorney workspace: unchanged with the switch on.
// AI review 112 (its Tests section): links that name no item (Home's "Continue setup" with nothing missing, the next-step
// card's "Add it now", "Add a photo" and the attorney's license link), a required item the page does not know, a Freelancer
// Free account with meetings, reviews and profile documents off, the services with profile_tabs off, the Help Center
// note's words, and which guide "Help" opens, also when the list of guides for each page cannot be read.
// Review of e4b19501: a link that names an item puts the cursor in that item's own box with the menu and in the layout
// most members have today, also after "Preview profile" and when another part was open; the readiness card's "Add it"
// does the same for attorneys and the older layout; the meeting hours note's "Open my profile" opens the time zone.
// AI review 114 (its Tests section): every button that closes a preview left open has its own check (Get started's three,
// the older Home's, Settings' "What Dela AI knows about you"); the meeting card keeps every change not saved (lengths,
// hours, days off), for one person only, also after a failed "Save availability"; an attorney's Meetings "Open my
// Profile" with Talent off; the Work availability cursor on the card's first choice; the Help checks wait for the page.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/profile-menu-test.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
const FL = 12801, AG = 12802, ATT = 12803;
// AI review 112: Nell misses only the tech tools, Fay is on Freelancer Free, Lena is an attorney whose license check needs more
const FL2 = 12804, FREE = 12805, ATT2 = 12806;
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
const SWITCHES = ["profile_menu", "profile_header", "profile_tabs", "skills_layout", "profiles", "freelancer_verification", "community", "fl_promotions", "profile_documents", "file_uploads", "meetings", "reviews", "agency_team"];
// Every other switch this test changes, so the finally block always puts them back for the browser tests after it
const ALSO = ["help_center", "new_layout", "bd_profile_sync", "profile_two_way", "article_editor", "ai_generation", "guided_onboarding", "onboarding_nudges", "fl_ask_page", "fl_writing_help", "attorney_verification", "flex_gigs", "talent_search"];
// Mona's profile without a summary, services and tech tools; the rest of what is required is filled
const BODY = { first_name: "Mona", last_name: "Menu", headline: "Litigation paralegal for small firms", practice_areas: ["Family law"], experience: "Six years of family law support.", timezone: "Central", capacity_hours_week: 20, linkedin: "https://www.linkedin.com/in/mona-menu", acknowledged: true };
// Nell's profile has everything required but the tech tools; Fay's misses what Mona's misses
const BODY2 = { first_name: "Nell", last_name: "Next", headline: "Discovery paralegal for solo attorneys", summary: "I prepare discovery responses and keep calendars for solo family law attorneys.", practice_areas: ["Family law"],
  services: [{ title: "Discovery responses", for_whom: "Solo attorneys", price_from_cents: 30000, price_to_cents: 90000, unit: "fixed" }], experience: "Eight years of family law support.", timezone: "Central", capacity_hours_week: 20, linkedin: "https://www.linkedin.com/in/nell-next", acknowledged: true };
const BODY3 = { first_name: "Fay", last_name: "Free", headline: "Family law paralegal", practice_areas: ["Family law"], experience: "Four years of family law support.", timezone: "Central", capacity_hours_week: 10, linkedin: "https://www.linkedin.com/in/fay-free", acknowledged: true };
// A required item a later setting could add, which the page has no name or place for (AI review 112, gap 2)
const NEW_KEY = "court_admissions";
// hcMovedNote in app/dela-app.js with the menu on, word for word
const MOVED_NOTE = "Ask Dela AI is now built into the places where you work. Ask how something works in the box below. For writing help, use \"✦ Write with Dela AI\" on your Profile, \"✦ Draft my proposal with Dela AI\" on a gig, and \"✦ Draft an article with Dela AI\" under \"Articles\" in the menu of your Profile, when your plan includes articles.";

async function open(browser, uid, opts) {
  opts = opts || {};
  // The browser's own time zone is fixed (UTC, as on GitHub), so a check that a time zone picked stays never passes only
  // because the computer running the test is set to that zone (tests review of a085fb7a)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: "UTC" });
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
  if (opts.profileEdit) await page.route((u) => u.pathname.endsWith("/api/profile"), async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const res = await route.fetch();
    const j = await res.json();
    opts.profileEdit(j);
    route.fulfill({ response: res, body: JSON.stringify(j), headers: Object.assign({}, res.headers(), { "content-type": "application/json" }) });
  });
  // meEdit: changes what the page signs in with (POST /api/bootstrap) and reads again later (GET /api/me), for a state the
  // server does not send today
  if (opts.meEdit) await page.route((u) => u.pathname.endsWith("/api/bootstrap") || u.pathname.endsWith("/api/me"), async (route) => {
    const res = await route.fetch();
    const j = await res.json();
    if (j && j.me) opts.meEdit(j.me);
    route.fulfill({ response: res, body: JSON.stringify(j), headers: Object.assign({}, res.headers(), { "content-type": "application/json" }) });
  });
  // before: anything else the check needs on the page before it loads (a blocked request, a listener)
  if (opts.before) await opts.before(page);
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=&tab=${opts.tab || "profile"}` + (opts.query ? "&" + opts.query : ""));
  await text(page);
  return { ctx, page };
}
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
const dela = (page) => page.locator(".dela-host");
const $ = (page, sel) => dela(page).locator(sel);
// Runs in the page: r is the shadow root of the app
const sr = (page, body) => page.evaluate(new Function("const r = document.querySelector('.dela-host').shadowRoot; " + body));
const shown = (page, sel) => sr(page, `const e = r.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length > 0;`);
// The menu as a person and a screen reader meet it: the groups, each item's name, its mark and what is current
const readMenu = (page) => sr(page, `const m = r.querySelector("#pf-menu"); if (!m) return null;
  return { label: m.getAttribute("aria-label"), tag: m.tagName, head: (m.querySelector(".pf-nav-h") || {}).textContent || "",
    groups: [...m.querySelectorAll("h3.pf-menu-g")].map((x) => x.textContent.trim()),
    items: [...m.querySelectorAll("button")].map((b) => ({ id: b.id.replace("pf-go-", ""), name: (b.querySelector(".grow") || {}).textContent || "", mark: b.getAttribute("data-mark") || "",
      sr: (b.querySelector(".sr") || {}).textContent || "", current: b.getAttribute("aria-current") === "true", dot: !!b.querySelector(".pf-dot"), group: (() => { let e = b.previousElementSibling; while (e && e.tagName !== "H3") e = e.previousElementSibling; return e ? e.textContent.trim() : ""; })() })) };`);
const current = async (page) => ((await readMenu(page)).items.filter((i) => i.current).map((i) => i.id)).join(",");
const activeInfo = (page) => sr(page, `const a = r.activeElement; if (!a) return null; const sec = (id) => !!a.closest("#" + id);
  return { tag: a.tagName, id: a.id, text: (a.textContent || "").trim().slice(0, 60), pf: a.closest("[data-pf]") ? a.closest("[data-pf]").getAttribute("data-pf") : "",
    panel: a.closest(".pf-panel") ? a.closest(".pf-panel").id : "", inBasics: sec("pf-sec-basics"), inServices: sec("pf-sec-services"), inSvc: sec("pf-svc"), inAvail: sec("sec-availability"), inVerify: sec("sec-verify"), inTools: sec("pf-tools"),
    seen: (() => { const b = a.getBoundingClientRect(); return b.height > 0 && b.top >= 0 && b.bottom <= innerHeight; })() };`);
async function until(fn, ms = 10000) { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; }
// After a click, wait until the focus has moved (or up to 3 seconds when the click keeps it where it was), then read it
const focusKey = (page) => sr(page, `const a = r.activeElement; return a ? (a.id || a.tagName) + "|" + (a.textContent || "").slice(0, 30) + "|" + (r.querySelector("#pf-menu [aria-current=true]") || {}).id : "";`);
async function focusAfter(page, loc) {
  const was = await focusKey(page);
  await loc.click();
  await until(async () => (await focusKey(page)) !== was, 3000);
  await page.waitForTimeout(80);
  return activeInfo(page);
}
async function showAll(page) {
  const st = await sr(page, `const l = r.querySelector("#pf-checklist"), a = r.querySelector("#pfb-all"); return { hidden: l ? l.hidden : null, all: a ? a.getAttribute("aria-expanded") : null };`);
  if (st.hidden) await $(page, "#pfb-toggle").click();
  // Step 130e: "Show all requirements" sits inside "How matching works"
  if (await sr(page, `const d = r.querySelector("#pfb-how"); return !!d && !d.open;`)) await $(page, "#pfb-how > summary").click();
  if (await sr(page, `const a = r.querySelector("#pfb-all"); return !!a && a.getAttribute("aria-expanded") === "false";`)) await $(page, "#pfb-all").click();
}
const panelShown = (page) => sr(page, `return [...r.querySelectorAll(".pf-mmain > .pf-panel")].filter((p) => p.style.display !== "none").map((p) => p.id).join(",");`);
// Sets switches for one part of the test. The function it gives back puts them as they were, for a finally block.
async function setSwitches(map) {
  const keys = Object.keys(map);
  const was = await sql(`select key, state from feature_switches where key in (${keys.map((k) => `'${k}'`).join(", ")})`);
  for (const k of keys) await sql(`update feature_switches set state = '${map[k]}' where key = '${k}'; select 1`);
  return async () => { for (const r of was) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`); };
}
// Waits until the cursor is where want says, with its box on the screen (the page may still be scrolling), then reads it
async function cursorAt(page, want, ms) {
  let x = null;
  const got = await until(async () => { x = await activeInfo(page); return !!x && want(x) && x.seen; }, ms || 5000);
  return { got, x };
}
// The help panel beside the page: its name, the title of the guide in it, and whether that title has the focus
const helpPanel = (page) => sr(page, `const a = r.querySelector("aside.hc-panel"); if (!a) return null; const t = a.querySelector("#hc-title");
  return { role: a.getAttribute("role"), label: a.getAttribute("aria-label"), title: t ? t.textContent : "", focused: !!t && r.activeElement === t };`);
const guideTitle = async (slug) => ((await sql(`select title from help_articles where slug = '${slug}'`))[0] || {}).title;

(async () => {
  const browser = await chromium.launch();
  const before = await sql(`select key, state from feature_switches where key in (${SWITCHES.concat(ALSO).map((k) => `'${k}'`).join(", ")})`);
  const liSetting = await sql("select value::text v from settings where key = 'verify.freelancer_linkedin'");
  const reqSetting = await sql("select value::text v from settings where key = 'profile.required.freelancer'");
  const reqAttSetting = await sql("select value::text v from settings where key = 'profile.required.attorney'");
  try {
    // The switch row comes from migration 0522; on an older database it is added here, off
    await sql(`insert into feature_switches (key, label, gate) values ('profile_menu', 'Freelancer Profile: one Profile sections menu (step 130c)', 'test') on conflict (key) do nothing;
      update feature_switches set state = 'everyone' where key in (${SWITCHES.filter((k) => k !== "profile_menu").map((k) => `'${k}'`).join(", ")});
      update feature_switches set state = 'off' where key in ('profile_menu', 'help_center', 'new_layout', 'bd_profile_sync', 'profile_two_way', 'article_editor', 'ai_generation');
      update settings set value = 'true' where key = 'verify.freelancer_linkedin';
      insert into people (bd_member_id, display_name, email) values (${FL}, 'Mona Menu', 'mona@login.invalid'), (${AG}, 'Amy Agency', 'amy@login.invalid'), (${ATT}, 'Arlo Attorney', 'arlo@login.invalid') on conflict do nothing;
      select dela_ensure_side(${PID(FL)}, 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side(${PID(AG)}, 'freelancer', 'fl_business', 'staff_grant');
      select dela_ensure_side(${PID(ATT)}, 'attorney', 'att_plus', 'staff_grant');
      insert into member_profiles (person_id, side, body, missing, score, availability, availability_confirmed_at) values (${PID(FL)}, 'freelancer', '${JSON.stringify(BODY)}', '{summary,services,software}', 0, 'available', null)
        on conflict (person_id, side) do update set body = excluded.body, missing = excluded.missing, availability = 'available', availability_confirmed_at = null;
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values (${PID(AG)}, 'freelancer', '{"first_name":"Amy","last_name":"Agency","headline":"Agency headline","firm_name":"Amy Support Group"}', '{}', 0, now())
        on conflict (person_id, side) do nothing;
      update linkedin_checks set status = 'withdrawn' where person_id = ${PID(FL)} and status <> 'withdrawn';
      select dela_profile_refresh(${PID(FL)}, 'freelancer');
      select dela_profile_refresh(${PID(AG)}, 'freelancer');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${FL}, ${AG}, ${ATT}]) x where not exists (select 1 from access_list a where a.bd_member_id = x and a.channel = 'access' and a.revoked_at is null); select 1`);
    const miss = (await sql(`select missing from member_profiles where person_id = ${PID(FL)} and side = 'freelancer'`))[0].missing;
    console.log("missing for the test freelancer: " + JSON.stringify(miss));
    ok(["summary", "services", "software"].every((k) => miss.indexOf(k) >= 0), "(the test freelancer has no summary, services or tech tools)");
    // AI review 112: Nell (Freelancer Pro) has every required item but the tech tools, no LinkedIn check and no confirmed
    // availability. Fay is on Freelancer Free. Lena is an attorney with a complete profile whose license check needs one more
    // thing from her (the Lawfecta Team asked for something), so her next step is "Open the check".
    await sql(`insert into people (bd_member_id, display_name, email) values (${FL2}, 'Nell Next', 'nell@login.invalid'), (${FREE}, 'Fay Free', 'fay@login.invalid'), (${ATT2}, 'Lena License', 'lena@login.invalid') on conflict do nothing;
      select dela_ensure_side(${PID(FL2)}, 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side(${PID(FREE)}, 'freelancer', 'fl_free', 'staff_grant');
      select dela_ensure_side(${PID(ATT2)}, 'attorney', 'att_plus', 'staff_grant');
      insert into member_profiles (person_id, side, body, missing, score, availability, availability_confirmed_at) values (${PID(FL2)}, 'freelancer', '${JSON.stringify(BODY2)}', '{software}', 0, 'available', null)
        on conflict (person_id, side) do update set body = excluded.body, missing = excluded.missing, availability = 'available', availability_confirmed_at = null;
      insert into member_profiles (person_id, side, body, missing, score, availability, availability_confirmed_at) values (${PID(FREE)}, 'freelancer', '${JSON.stringify(BODY3)}', '{summary,services,software}', 0, 'available', null)
        on conflict (person_id, side) do update set body = excluded.body, missing = excluded.missing, availability = 'available', availability_confirmed_at = null;
      insert into member_profiles (person_id, side, body, missing, score) values (${PID(ATT2)}, 'attorney', '{"first_name":"Lena","last_name":"License","firm_name":"License Law"}', '{}', 100)
        on conflict (person_id, side) do update set body = excluded.body, missing = excluded.missing;
      update linkedin_checks set status = 'withdrawn' where person_id in (${PID(FL2)}, ${PID(FREE)}) and status <> 'withdrawn';
      insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status, reason) values (${PID(ATT2)}, 'menu-112', 'TX', 'MENU${ATT2}', 'MENU${ATT2}', 'Lena License', 'video', 'needs_more', 'Tell us the name on your bar record.')
        on conflict (person_id, request_id) do update set status = 'needs_more';
      select dela_profile_refresh(${PID(FL2)}, 'freelancer'); select dela_profile_refresh(${PID(FREE)}, 'freelancer'); select dela_profile_refresh(${PID(ATT2)}, 'attorney');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${FL2}, ${FREE}, ${ATT2}]) x where not exists (select 1 from access_list a where a.bd_member_id = x and a.channel = 'access' and a.revoked_at is null); select 1`);

    // ---------- Switch off: the page is as before (step 129's tabs) ----------
    let s = await open(browser, FL);
    let p = s.page;
    await $(p, "#pf-banner").waitFor({ timeout: 10000 });
    ok(await $(p, "#pf-menu").count() === 0 && await $(p, ".pf-tabs[role=tablist]").count() === 1 && await $(p, ".pf-grid nav.pf-nav").count() === 1, "switch off: no new menu; the tab row and the inner menu are there as before");
    ok(await $(p, "#pf-sec-summary").count() === 1 && await $(p, "#pf-go-basics").count() === 0, "switch off: Summary is its own section");
    await s.ctx.close();

    await sql("update feature_switches set state = 'everyone' where key = 'profile_menu'; select 1");

    // ---------- The menu needs the new header: with profile_header off the page is as before (AI review 111) ----------
    await sql("update feature_switches set state = 'off' where key = 'profile_header'; select 1");
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-ready").waitFor({ timeout: 10000 });
    ok(await $(p, "#pf-menu").count() === 0 && await $(p, "#pf-banner").count() === 0 && await $(p, ".pf-tabs[role=tablist]").count() === 1 && await $(p, ".pf-grid nav.pf-nav").count() === 1 && await $(p, "#pf-sec-summary").count() === 1,
      "menu on, header off: no menu and no banner; the tab row, the inner menu, the status line and Summary's own section are there as before");
    await $(p, "#pf-reqs").click();
    ok(await until(() => shown(p, "#ready-card"), 5000), "menu on, header off: \"View requirements\" still opens the readiness card");
    await s.ctx.close();
    await sql("update feature_switches set state = 'everyone' where key = 'profile_header'; select 1");

    // ---------- Home: each row of "Complete your profile" opens its part through the menu, the cursor in the item's box ----------
    // Home's card is part of the newer Home (switch new_layout), without the guided start or the one-next-thing card
    const homeSw = await sql(`select key, state from feature_switches where key in ('guided_onboarding', 'onboarding_nudges')`);
    await sql(`update feature_switches set state = 'everyone' where key = 'new_layout'; update feature_switches set state = 'off' where key in ('guided_onboarding', 'onboarding_nudges'); select 1`);
    const HOME_ROWS = [[/Summary/, "basics", (x) => x.pf === "summary" && x.inBasics, "Summary"], [/At least one service/, "services", (x) => x.pf === "services" && x.inSvc, "At least one service"],
      [/Tech tools you use/, "services", (x) => x.pf === "software" && x.inTools, "Tech tools you use"], ["Continue setup", "basics", (x) => x.pf === "summary" && x.inBasics, "Continue setup (the first missing item, Summary)"]];
    // The switches go back in a finally, so a failed check here does not change the page for the tests that run after this one
    try {
    for (const [name, want, inBox, what] of HOME_ROWS) {
      s = await open(browser, FL, { tab: "home" });
      p = s.page;
      await waitFor(p, "Complete your profile", 15000);
      const card = dela(p).locator(".card", { hasText: "Complete your profile" }).last();
      await card.getByRole("button", typeof name === "string" ? { name, exact: true } : { name }).first().click();
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      // The page scrolls smoothly to the box, so the check waits for the scroll to end as well as for the cursor
      const got = await until(async () => { const x = await activeInfo(p); return !!x && inBox(x) && x.seen; }, 5000);
      const x = await activeInfo(p);
      ok(got && await current(p) === want && x.seen, "Home's \"" + what + "\" opens \"" + want + "\" in the menu, with the cursor in the item's own box, on the screen: " + JSON.stringify([await current(p), x]));
      await s.ctx.close();
    }
    } finally {
      await sql("update feature_switches set state = 'off' where key = 'new_layout'; select 1");
      for (const r of homeSw) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`);
    }

    // ---------- AI review 112, gaps 1 and 4: links that name no item, the services with profile_tabs off, the Help Center note ----------
    // On the newer Home (new_layout), without the guided start. Each link opens the right item of the menu and puts the
    // cursor in the part it opened, on the screen; a page error would stop the run (page.on("pageerror")).
    let backHome = await setSwitches({ new_layout: "everyone", guided_onboarding: "off", onboarding_nudges: "off" });
    try {
      // Home's "Continue setup" with nothing missing. Today the server says "incomplete" only with a missing item, so the
      // page gets that list empty here: the button then names no item and opens the first part, Basics.
      s = await open(browser, FL, { tab: "home", meEdit: (me) => { if (me.home && me.home.profile) { me.home.profile.missing = []; me.home.profile.missing_labels = []; } } });
      p = s.page;
      await waitFor(p, "Complete your profile", 15000);
      let hcardEl = dela(p).locator(".card", { hasText: "Complete your profile" }).last();
      ok(await hcardEl.locator(".hneed").count() === 0, "(Home's card lists no missing item)");
      await hcardEl.getByRole("button", { name: "Continue setup", exact: true }).click();
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      let c = await cursorAt(p, (x) => x.inBasics);
      ok(c.got && await current(p) === "basics" && (await panelShown(p)) === "pf-panel-public" && await shown(p, "#pf-sec-basics"),
        "Home's \"Continue setup\" with nothing missing opens Basics, the current item of the menu, with the cursor in Basics on the screen: " + JSON.stringify([await current(p), c.x]));
      await s.ctx.close();

      // Gap 4: "At least one service" with profile_tabs off still opens the menu's own "Services" part (secFor)
      const backTabs = await setSwitches({ profile_tabs: "off" });
      try {
        s = await open(browser, FL, { tab: "home" });
        p = s.page;
        await waitFor(p, "Complete your profile", 15000);
        hcardEl = dela(p).locator(".card", { hasText: "Complete your profile" }).last();
        await hcardEl.getByRole("button", { name: /At least one service/ }).first().click();
        await $(p, "#pf-menu").waitFor({ timeout: 10000 });
        c = await cursorAt(p, (x) => x.pf === "services" && x.inSvc);
        ok(c.got && await current(p) === "services" && await shown(p, "#pf-panel-services") && await shown(p, "#pf-sec-services") && await $(p, ".pf-tabs").count() === 0,
          "with profile_tabs off, Home's \"At least one service\" opens \"Services & skills\" in the menu, with the cursor in the services: " + JSON.stringify([await current(p), c.x]));
        await s.ctx.close();
      } finally { await backTabs(); }

      // Gap 4: the Help Center note for a freelancer without the Ask page (an old link to it) names the menu, word for word
      const backNote = await setSwitches({ ai_generation: "everyone", fl_ask_page: "off", help_center: "everyone", fl_writing_help: "everyone" });
      try {
        s = await open(browser, FL, { tab: "ask" });
        p = s.page;
        await $(p, "#hc-moved").waitFor({ state: "visible", timeout: 15000 });
        const note = await $(p, "#hc-moved").textContent();
        ok(note === MOVED_NOTE, "the Help Center note with the menu on says, word for word: " + note);
        await s.ctx.close();
        // The place it names is there: "Articles" in the Profile menu holds "✦ Draft an article with Dela AI"
        s = await open(browser, FL);
        p = s.page;
        await $(p, "#pf-menu").waitFor({ timeout: 10000 });
        await focusAfter(p, $(p, "#pf-go-articles"));
        ok(await current(p) === "articles" && await shown(p, "#pf-panel-articles #pf-article-open") && (await $(p, "#pf-article-open").textContent()).trim() === "✦ Draft an article with Dela AI",
          "the place the note names is there: \"Articles\" in the menu holds \"✦ Draft an article with Dela AI\"");
        await s.ctx.close();
      } finally { await backNote(); }

      // ----- The next-step card (switch onboarding_nudges): the server picks one thing, its button opens the place -----
      await sql("update feature_switches set state = 'everyone' where key = 'onboarding_nudges'; select 1");
      const monaNext = (await sql(`select dela_next_thing(${PID(FL)}, 'freelancer') n`))[0].n;
      ok(monaNext && monaNext.kind === "field" && monaNext.field === "summary" && monaNext.button === "Add it now", "(Mona's next thing is the summary: " + JSON.stringify(monaNext && [monaNext.kind, monaNext.field, monaNext.button]) + ")");
      s = await open(browser, FL, { tab: "home" });
      p = s.page;
      await $(p, "#home-next-go").waitFor({ timeout: 15000 });
      ok((await $(p, "#home-next-go").textContent()) === "Add it now", "(the next-step card shows \"Add it now\")");
      await $(p, "#home-next-go").click();
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      c = await cursorAt(p, (x) => x.pf === "summary" && x.inBasics);
      ok(c.got && await current(p) === "basics", "the next-step card's \"Add it now\" for Summary opens Basics in the menu, with the cursor in Summary: " + JSON.stringify([await current(p), c.x]));
      await s.ctx.close();
      // The card's link to the whole profile names no item: it opens the first part, Basics
      s = await open(browser, FL, { tab: "home" });
      p = s.page;
      await $(p, "#home-next-all").waitFor({ timeout: 15000 });
      const allWord = (await $(p, "#home-next-all").textContent()).trim();
      await $(p, "#home-next-all").click();
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      c = await cursorAt(p, (x) => x.inBasics);
      ok(c.got && await current(p) === "basics" && (await panelShown(p)) === "pf-panel-public", "the card's \"" + allWord + "\" opens Basics, the current item of the menu: " + JSON.stringify([await current(p), c.x]));
      await s.ctx.close();

      // Nell misses only the tech tools: "Add it now" opens Services & skills at the tech tools
      s = await open(browser, FL2, { tab: "home" });
      p = s.page;
      await $(p, "#home-next-go").waitFor({ timeout: 15000 });
      await $(p, "#home-next-go").click();
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      c = await cursorAt(p, (x) => x.pf === "software" && x.inTools);
      ok(c.got && await current(p) === "services", "the next-step card's \"Add it now\" for the tech tools opens Services & skills at the tech tools, on the screen: " + JSON.stringify([await current(p), c.x]));
      let nm = Object.fromEntries((await readMenu(p)).items.map((i) => [i.id, i.mark]));
      ok(!nm.basics && nm.services === "need", "(with only the tech tools missing, Basics has no mark and Categories & skills has one: " + JSON.stringify(nm) + ")");
      await s.ctx.close();

      // ---------- Gap 2: a required item the page does not know goes to "Profile information", and Basics gets the dot ----------
      // A later setting may add an item the page has no name or place for. It must still be listed and counted, never lost.
      try {
        await sql(`update settings set value = value || '["${NEW_KEY}"]'::jsonb where key = 'profile.required.freelancer'; select 1`);
        const reqLen = (await sql("select jsonb_array_length(value) n from settings where key = 'profile.required.freelancer'"))[0].n;
        // A save works out what is missing with the new setting, as it does for every member
        s = await open(browser, FL2);
        p = s.page;
        await $(p, "#pf-menu").waitFor({ timeout: 10000 });
        await $(p, "#sec-profile .pf-save button.blue").click();
        const listed = await until(async () => ((await sql(`select missing from member_profiles where person_id = ${PID(FL2)} and side = 'freelancer'`))[0].missing || []).indexOf(NEW_KEY) >= 0, 10000);
        ok(listed, "(a save lists the new required item as missing)");
        await s.ctx.close();
        s = await open(browser, FL2);
        p = s.page;
        await $(p, "#pf-menu").waitFor({ timeout: 10000 });
        await showAll(p);
        const unk = await sr(p, `const l = r.querySelector("#pf-checklist"), row = l && l.querySelector("li.pfb-row[data-key=${NEW_KEY}]"), ms = row && row.closest("li.pfb-ms");
          const rows = l ? [...l.querySelectorAll("li.pfb-row")] : [], keys = rows.map((x) => x.getAttribute("data-key"));
          return { ms: ms && ms.getAttribute("data-ms"), msTitle: ms && (ms.querySelector(".pfb-ms-h") || {}).textContent, open: !!row && !row.classList.contains("pfb-done"), seen: !!row && row.getClientRects().length > 0,
            label: row && (row.querySelector("b") || {}).textContent, rows: rows.length, once: new Set(keys).size === keys.length, inMs: rows.filter((x) => !!x.closest("li.pfb-ms")).length,
            done: rows.filter((x) => x.classList.contains("pfb-done")).length, mss: l ? l.querySelectorAll("li.pfb-ms").length : 0, mssDone: l ? l.querySelectorAll("li.pfb-ms.pfb-done").length : 0, count: (r.querySelector("#pfb-count") || {}).textContent };`);
        console.log("the checklist row of the unknown item reads: " + JSON.stringify(unk.label));
        // Fixed (AI review 112 follow-up): the row showed the raw name "court_admissions"; it reads in words, as the server
        // (labelState) and Home name it
        ok(unk.label === "court admissions", "an unknown required item is named in words, \"court admissions\", not \"" + NEW_KEY + "\": " + JSON.stringify(unk.label));
        ok(unk.ms === "info" && unk.msTitle === "Profile information" && unk.open && unk.seen, "an unknown required item is listed under \"Profile information\", not done: " + JSON.stringify(unk));
        ok(unk.rows === reqLen + 2 && unk.once && unk.inMs === unk.rows && unk.mss === 5 && unk.count === unk.mssDone + " of 5 complete",
          "every step is listed once, each in a milestone (" + reqLen + " required items, the check and availability), and the count is the five milestones: " + JSON.stringify([unk.rows, unk.count]));
        const bas = (await readMenu(p)).items.find((i) => i.id === "basics");
        ok(bas.mark === "need" && bas.dot && bas.sr.trim() === "(needs attention)", "the Basics item of the menu gets the orange dot for it: " + JSON.stringify(bas));
        await s.ctx.close();
      } finally {
        await sql(`update settings set value = '${reqSetting[0].v.replace(/'/g, "''")}' where key = 'profile.required.freelancer';
          update member_profiles set missing = array_remove(missing, '${NEW_KEY}') where person_id = ${PID(FL2)} and side = 'freelancer'; select dela_profile_refresh(${PID(FL2)}, 'freelancer'); select 1`);
      }

      // ----- "Add a photo": the last next step, for a match-ready freelancer with no photo -----
      try {
        await sql(`update member_profiles set body = body || '{"software":["Clio"]}'::jsonb, missing = '{}', availability = 'available', availability_confirmed_at = now() where person_id = ${PID(FL2)} and side = 'freelancer';
          insert into linkedin_checks (person_id, url, status, reason, decided_at) values (${PID(FL2)}, 'https://www.linkedin.com/in/nell-next', 'verified', '', now());
          select dela_profile_refresh(${PID(FL2)}, 'freelancer'); select 1`);
        const nx = (await sql(`select dela_next_thing(${PID(FL2)}, 'freelancer') n`))[0].n;
        ok(nx && nx.kind === "photo" && nx.section === "pf-sec-basics", "(for a match-ready freelancer with no photo, the next step is the photo: " + JSON.stringify(nx && [nx.kind, nx.section, nx.button]) + ")");
        s = await open(browser, FL2, { tab: "home" });
        p = s.page;
        await $(p, "#home-next-go").waitFor({ timeout: 15000 });
        const photoWord = await $(p, "#home-next-go").textContent();
        await $(p, "#home-next-go").click();
        await $(p, "#pf-menu").waitFor({ timeout: 10000 });
        // Fixed (AI review 112 follow-up): the cursor went to "Fill from my Lawfecta listing", the first button of Basics;
        // it goes on the photo button itself
        c = await cursorAt(p, (x) => x.inBasics && x.id === "photo-upload");
        ok(photoWord === nx.button && c.got && await current(p) === "basics" && (await panelShown(p)) === "pf-panel-public" && await shown(p, "#photo-upload"),
          "the next-step card's \"" + photoWord + "\" opens Basics in the menu, with the photo box open and the cursor on \"Upload a photo\" on the screen: " + JSON.stringify([await current(p), c.x]));
        await s.ctx.close();
        // The same with the menu off (the page every member has today): the cursor goes on the photo button
        const backMenu = await setSwitches({ profile_menu: "off" });
        try {
          s = await open(browser, FL2, { tab: "home" });
          p = s.page;
          await $(p, "#home-next-go").waitFor({ timeout: 15000 });
          await $(p, "#home-next-go").click();
          await $(p, "#pf-sec-basics").waitFor({ timeout: 10000 });
          c = await cursorAt(p, (x) => x.id === "photo-upload");
          ok(c.got && await $(p, "#pf-menu").count() === 0, "with the menu off, \"" + photoWord + "\" puts the cursor on \"Upload a photo\" too: " + JSON.stringify(c.x));
          await s.ctx.close();
        } finally { await backMenu(); }
      } finally {
        // Not match-ready again, so the suites after this one never find Nell in Talent
        await sql(`update linkedin_checks set status = 'withdrawn' where person_id = ${PID(FL2)} and status <> 'withdrawn';
          update member_profiles set availability_confirmed_at = null where person_id = ${PID(FL2)} and side = 'freelancer'; select dela_profile_refresh(${PID(FL2)}, 'freelancer'); select 1`);
      }

      // ----- The license link: attorneys only, where the menu is never drawn. With the menu switches on it still opens the check -----
      const backLic = await setSwitches({ attorney_verification: "everyone" });
      try {
        const lx = (await sql(`select dela_next_thing(${PID(ATT2)}, 'attorney') n`))[0].n;
        ok(lx && lx.kind === "license" && lx.section === "sec-verify", "(Lena's next step is her license check: " + JSON.stringify(lx && [lx.kind, lx.section, lx.button]) + ")");
        s = await open(browser, ATT2, { tab: "home" });
        p = s.page;
        await $(p, "#home-next-go").waitFor({ timeout: 15000 });
        const licWord = await $(p, "#home-next-go").textContent();
        await $(p, "#home-next-go").click();
        await waitFor(p, "Profile and verification");
        // Third review of the focus fixes: no box is open (her license is on file), so the card's heading takes the cursor.
        // It went to the license's first button, which sends a request at once when Enter is pressed
        c = await cursorAt(p, (x) => x.inVerify && x.tag === "H2");
        const tabSel = await sr(p, `const t = r.querySelector("#pf-tab-match"); return t ? t.getAttribute("aria-selected") : "";`);
        ok(licWord === lx.button && c.got && tabSel === "true" && await shown(p, "#sec-verify") && await $(p, "#pf-menu").count() === 0,
          "the attorney's \"" + licWord + "\" opens \"Firm & verification\" at the license check, with the cursor in it, and no Profile sections menu: " + JSON.stringify([tabSel, c.x]));
        await s.ctx.close();
      } finally {
        await backLic();
        // Out of the Lawfecta Team's list of checks to look at, for the suites after this one
        await sql(`update licenses set status = 'withdrawn' where person_id = ${PID(ATT2)} and request_id = 'menu-112'; select dela_profile_refresh(${PID(ATT2)}, 'attorney'); select 1`);
      }
    } finally { await backHome(); }

    // ---------- Attorney workspace: unchanged with the switch on ----------
    s = await open(browser, ATT);
    p = s.page;
    await waitFor(p, "Profile and verification");
    ok(await $(p, "#pf-menu").count() === 0 && await $(p, ".pf-tabs[role=tablist]").count() === 1, "attorney workspace: no new menu, the attorney tabs as before");
    // Step 130f is for freelancers only: the attorney's form keeps Website, LinkedIn profile address and Booking link
    const attLinks = await sr(p, `const q = (x) => r.querySelectorAll(x).length; return [q("[data-pf='phone']"), q("[data-pf='website']"), q("[data-pf='linkedin']"), q("[data-pf='booking_link']")];`);
    ok(attLinks.join(",") === "1,1,1,1", "step 130f: the attorney's form keeps its Business phone, Website, LinkedIn profile address and Booking link boxes: " + attLinks.join(","));
    await s.ctx.close();

    // ---------- Freelancer with the menu: the layout ----------
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    let m = await readMenu(p);
    const lay = await sr(p, `const g = r.querySelector(".pf-mgrid"), hd = r.querySelector("#pf-hdr");
      return { first: g && g.firstElementChild && g.firstElementChild.id, second: g && g.children[1] && g.children[1].className, n: g && g.children.length,
        hdrAbove: !!(hd && g && (hd.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING)), tablist: r.querySelectorAll("[role=tablist]").length, tabs: r.querySelectorAll(".pf-tabs").length,
        navs: r.querySelectorAll("nav.pf-nav").length, rail: r.querySelectorAll(".pf-rail").length, dircard: r.querySelectorAll("#pf-dircard").length, oldGrid: r.querySelectorAll(".pf-grid").length,
        availTop: !!r.querySelector(".pf > #sec-availability") };`);
    ok(lay.first === "pf-menu" && /pf-mmain/.test(lay.second || "") && lay.n === 2 && lay.hdrAbove, "the menu is at the left of the open part, under the header: " + JSON.stringify(lay));
    ok(lay.tablist === 0 && lay.tabs === 0 && lay.navs === 1 && lay.rail === 0 && lay.dircard === 0 && lay.oldGrid === 0, "no tab row, no second menu and no right column: " + JSON.stringify(lay));
    ok(!lay.availTop && await $(p, "#pf-panel-avail #sec-availability").count() === 1, "\"Your availability\" is not above the page any more: it is the Work availability part");
    ok(m.tag === "NAV" && m.label === "Profile sections" && m.head.trim() === "Profile sections", "the menu is a nav named \"Profile sections\": " + JSON.stringify([m.tag, m.label, m.head]));
    ok(m.groups.join(" | ") === "More", "the menu is one flat list, with \"More\" above the last parts: " + m.groups.join(" | "));
    const wantItems = "basics=Basics, services=Services & skills, experience=Experience, avail=Work availability, meet=Meeting hours, verify=LinkedIn check, docs=Documents, articles=Articles, promotions=Promotions, reviews=Reviews";
    ok(m.items.map((i) => i.id + "=" + i.name).join(", ") === wantItems, "the menu's items, in order: " + m.items.map((i) => i.id + "=" + i.name).join(", "));
    ok(m.items.filter((i) => i.group === "").length === 7 && m.items.filter((i) => i.group === "More").map((i) => i.id).join(",") === "articles,promotions,reviews", "the seven parts of the mock-up come first, then Articles, Promotions and Reviews under \"More\"");
    ok(await current(p) === "basics" && await shown(p, "#pf-sec-basics") && (await panelShown(p)) === "pf-panel-public", "Basics opens first, and the menu marks it as current (aria-current)");
    // Marks: the parts with a required item empty, availability not confirmed, the LinkedIn check not started
    const marks = Object.fromEntries(m.items.map((i) => [i.id, i.mark]));
    ok(marks.basics === "need" && marks.services === "need" && marks.avail === "need" && marks.verify === "need", "the parts that need attention are marked: " + JSON.stringify(marks));
    ok(!marks.experience && !marks.docs && !("svc" in marks) && !("work" in marks) && !("contact" in marks) && !marks.meet && !marks.articles && !marks.promotions && !marks.reviews, "parts with nothing required left have no mark: " + JSON.stringify(marks));
    ok(m.items.filter((i) => i.mark === "need").every((i) => i.sr.trim() === "(needs attention)") && m.items.filter((i) => !i.mark).every((i) => i.sr === ""), "a screen reader hears \"(needs attention)\" on each marked item, nothing on the others");
    ok(m.items.find((i) => i.id === "basics").dot && m.items.find((i) => i.id === "avail").dot, "a part that needs attention has the orange dot, Work availability too");

    // ---------- Basics: the picture with the name, the names side by side, Headline, Summary and the notice ----------
    const bas = await sr(p, `const b = r.querySelector("#pf-sec-basics"), q = (x) => b.querySelector(x);
      const sum = q("[data-pf=summary]"), note = q("#pf-pub-note"), head = q("[data-pf=headline]");
      return { fillInHead: !!b.querySelector(".pf-sec-h #pf-fill"), fillText: q("#pf-fill") && q("#pf-fill").textContent.trim(), fillNote: (q("#pf-fill-note") || {}).textContent || "", fillDesc: q("#pf-fill") && q("#pf-fill").getAttribute("aria-describedby"), names: q("#pf-names") && { open: q("#pf-names").open, sum: q("#pf-names > summary").textContent.trim(), inWho: !!q("#pf-who-t #pf-names") },
        photoBox: q("#pf-photo-box") && { open: q("#pf-photo-box").open, sum: q("#pf-photo-box > summary").textContent.trim(), pics: q("#pf-photo-box").querySelectorAll("#prof-avatars button, #prof-avatars [role=button], #prof-avatars img").length },
        desc: ["headline", "summary"].map((k) => { const x = q("[data-pf=" + k + "]"); return x ? x.getAttribute("aria-describedby") || "" : ""; }),
        noteAfterSum: !!(note && sum && (sum.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING)), subs: ["work", "contact"].map((k) => { const d = q("#pf-sec-" + k); return d ? d.tagName + ":" + d.querySelector("summary").textContent.replace("⌄", "").trim() + ":" + d.open : ""; }),
        save: (r.querySelector("#sec-profile .pf-save button.blue") || {}).textContent || "", next: r.querySelectorAll("#pf-next").length,
        who: q("#pf-who-n") && q("#pf-who-n").textContent.trim(), role: (q(".pf-who-t span") || {}).textContent || "", photoBtn: q("#photo-upload") && q("#photo-upload").textContent.trim(),
        twoCol: !!q(".pf-2col [data-pf=first_name]") && !!q(".pf-2col [data-pf=last_name]"), aboutYou: [...b.querySelectorAll("h3")].some((x) => x.textContent === "About you"),
        sum: !!sum, head: !!head, sumAfterHead: !!(head && sum && (head.compareDocumentPosition(sum) & Node.DOCUMENT_POSITION_FOLLOWING)),
        noteBeforeHead: !!(note && head && (note.compareDocumentPosition(head) & Node.DOCUMENT_POSITION_FOLLOWING)), noteAfterNames: !!(note && q(".pf-2col") && (q(".pf-2col").compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING)), noteText: note && note.textContent,
        notes: r.querySelectorAll("#sec-profile .notice[role=note]").length, summarySec: !!r.querySelector("#pf-sec-summary") };`);
    ok(bas.fillInHead && bas.fillText === "Fill from listing" && /fills only empty boxes/i.test(bas.fillNote), "\"Fill from listing\" sits at the right of the Basics heading, with its note: " + JSON.stringify([bas.fillInHead, bas.fillNote]));
    ok(bas.who === "Mona Menu" && bas.role === "Freelancer" && /photo/i.test(bas.photoBtn || ""), "the picture has the name and \"Freelancer\" beside it, and its photo button: " + JSON.stringify([bas.who, bas.role, bas.photoBtn]));
    ok(bas.twoCol && !bas.aboutYou && bas.names && bas.names.sum === "Edit name" && !bas.names.open && bas.names.inWho, "First name and Last name are behind \"Edit name\" beside the name, folded while both are filled: " + JSON.stringify(bas.names));
    ok(bas.photoBox && bas.photoBox.open && /^Add a photo/.test(bas.photoBox.sum), "with no photo yet, the \"Add a photo\" box is open with the upload button and the ready-made pictures: " + JSON.stringify(bas.photoBox));
        ok(bas.subs.join(" | ") === "DETAILS:Work hours & agreement:false | DETAILS:Contact details:false", "\"Work hours & agreement\" and \"Contact details\" are folded boxes at the end of Basics (nothing in them is missing): " + bas.subs.join(" | "));
    // Step 130f (Stacey 2026-12-21, "this allows them to go off platform"): a freelancer's form has no "Website", no
    // "Booking link" and no "LinkedIn profile address" box. The agreement and the business phone stay where they were.
    const noLinks = await sr(p, `const q = (x) => r.querySelectorAll(x).length; const t = (x) => r.querySelector(x).textContent;
      return { web: q("[data-pf='website']"), book: q("[data-pf='booking_link']"), li: q("[data-pf='linkedin']"), phone: q("[data-pf='phone']"), city: q("#pf-sec-contact [data-pf='city']"),
        ack: q("#pf-sec-work [data-pf='acknowledged']"), words: /website|booking link|linkedin|phone/i.test(t("#pf-sec-contact") + " " + t("#pf-sec-work")) };`);
    ok(noLinks.web === 0 && noLinks.book === 0 && noLinks.li === 0 && noLinks.phone === 0 && !noLinks.words, "step 130f: the freelancer's form has no Business phone, Website, Booking link or LinkedIn profile address box: " + JSON.stringify(noLinks));
    ok(noLinks.city === 1 && noLinks.ack === 1, "step 130f: \"Contact details\" keeps City, and \"Work hours & agreement\" keeps the agreement: " + JSON.stringify(noLinks));
    {
      // Lin has every required item but the LinkedIn address, and no LinkedIn check. The item is filled in "LinkedIn
      // check": the orange dot sits there, the checklist row opens it, and the address given there completes the item.
      const LIN = 12819, LI_URL = "https://www.linkedin.com/in/lin-kedd-130f";
      const BODY_LIN = { ...BODY2, first_name: "Lin", last_name: "Kedd", software: ["Clio"], linkedin: "", website: "", booking_link: "" };
      await sql(`insert into people (bd_member_id, display_name, email) values (${LIN}, 'Lin Kedd', 'lin@login.invalid') on conflict do nothing;
        select dela_ensure_side(${PID(LIN)}, 'freelancer', 'fl_pro', 'staff_grant');
        insert into member_profiles (person_id, side, body, missing, score, availability, availability_confirmed_at) values (${PID(LIN)}, 'freelancer', '${JSON.stringify(BODY_LIN)}', '{linkedin}', 0, 'available', now())
          on conflict (person_id, side) do update set body = excluded.body, missing = excluded.missing, availability = 'available', availability_confirmed_at = now();
        delete from linkedin_checks where person_id = ${PID(LIN)};
        select dela_profile_refresh(${PID(LIN)}, 'freelancer');
        insert into access_list (bd_member_id, channel) select ${LIN}, 'access' where not exists (select 1 from access_list a where a.bd_member_id = ${LIN} and a.channel = 'access' and a.revoked_at is null); select 1`);
      const linRow = async () => (await sql(`select body->>'linkedin' li, body->>'headline' hl, coalesce(body->>'website', '') web, coalesce(body->>'booking_link', '') book, coalesce(body->>'phone', '') ph, to_json(missing)::text m from member_profiles where person_id = ${PID(LIN)} and side = 'freelancer'`))[0];
      let s3 = await open(browser, LIN), p3 = s3.page;
      try {
        await $(p3, "#pf-menu").waitFor({ timeout: 10000 });
        const mk = {}; (await readMenu(p3)).items.forEach((i) => { mk[i.id] = i.mark || ""; });
        ok(mk.verify === "need" && mk.basics === "", "step 130f: a missing LinkedIn address puts the orange dot on \"LinkedIn check\", not on \"Basics\": " + JSON.stringify([mk.basics, mk.verify]));
        await showAll(p3);
        await $(p3, "#pf-checklist li.pfb-row[data-key=linkedin] .pfb-act").click();
        const at = await until(async () => await current(p3) === "verify");
        const liBox = await sr(p3, `const c = r.querySelector("#sec-verify"); return { card: !!c && c.getClientRects().length > 0, box: !!c && c.querySelectorAll("input[type=url]").length, form: r.querySelectorAll("[data-pf='linkedin']").length, workOpen: r.querySelector("#pf-sec-work").open };`);
        ok(at && liBox.card && liBox.box === 1 && liBox.form === 0, "step 130f: the checklist's \"LinkedIn profile address\" row opens \"LinkedIn check\", where the one address box is: " + JSON.stringify([await current(p3), liBox]));
        ok(liBox.workOpen === false, "step 130f: a missing LinkedIn address does not unfold \"Work hours & agreement\" (its box is not there): " + JSON.stringify(liBox));
        // AI review 128: typing in Basics, then asking for the check, then "Save changes" keeps the typing and saves once
        await $(p3, "#pf-go-basics").click();
        await $(p3, "#pf-sec-basics [data-pf='headline']").fill("Billing paralegal, typed before the check");
        await $(p3, "#pf-go-verify").click();
        await $(p3, "#sec-verify input[type=url]").fill(LI_URL);
        await $(p3, "#li-by-hand").click();
        await waitFor(p3, "Sent to the Lawfecta Team", 10000);
        let row = await linRow();
        ok(row.li === LI_URL && row.m === "[]" && row.hl !== "Billing paralegal, typed before the check", "step 130f: asking for the check keeps its address as the profile's LinkedIn address and completes the item; the typing is not saved yet: " + JSON.stringify(row));
        await $(p3, "#pf-go-basics").click();
        const typed = await $(p3, "#pf-sec-basics [data-pf='headline']").inputValue();
        ok(typed === "Billing paralegal, typed before the check", "step 130f: the headline typed before the check is still in its box: " + typed);
        await $(p3, "#pf-sec-basics").locator("xpath=ancestor::*[contains(@class,'card')][1]").getByRole("button", { name: "Save changes", exact: true }).click();
        const savedOk = await until(async () => (await linRow()).hl === "Billing paralegal, typed before the check");
        row = await linRow();
        ok(savedOk && row.li === LI_URL && row.m === "[]", "step 130f: \"Save changes\" after the check saves the typing at the first click (no older-copy refusal) and keeps the address: " + JSON.stringify(row));
        const mk2 = {}; (await readMenu(p3)).items.forEach((i) => { mk2[i.id] = i.mark || ""; });
        ok(mk2.verify === "wait" && mk2.basics === "", "step 130f: with the check sent, \"LinkedIn check\" shows the clock and nothing is marked in \"Basics\": " + JSON.stringify([mk2.basics, mk2.verify]));
        // "Fill from listing": the test website's listing has a website (listinglaw.com). It is never brought into the profile.
        await $(p3, "#pf-fill").click();
        await waitFor(p3, "from your listing", 10000).catch(() => waitFor(p3, "Your listing had nothing new", 5000));
        const dirty = await sr(p3, `return !!r.querySelector("#pf-sec-basics");`);
        await $(p3, "#pf-sec-basics").locator("xpath=ancestor::*[contains(@class,'card')][1]").getByRole("button", { name: "Save changes", exact: true }).click();
        await new Promise((res) => setTimeout(res, 1500));
        row = await linRow();
        ok(dirty && row.web === "" && row.book === "" && row.ph === "" && row.li === LI_URL, "step 130f: \"Fill from listing\" and a save bring no phone, website, booking link or other LinkedIn address into the freelancer's profile: " + JSON.stringify(row));
        await s3.ctx.close();
        // With LinkedIn checks turned off there is no "LinkedIn check" to type the address in, so the box is back in the form
        await sql(`update member_profiles set body = body || '{"linkedin":""}', missing = '{linkedin}' where person_id = ${PID(LIN)} and side = 'freelancer'; delete from linkedin_checks where person_id = ${PID(LIN)}; select dela_profile_refresh(${PID(LIN)}, 'freelancer')`);
        const backVer = await setSwitches({ freelancer_verification: "off" });
        try {
          s3 = await open(browser, LIN); p3 = s3.page;
          await $(p3, "#pf-menu").waitFor({ timeout: 10000 });
          const off = await sr(p3, `return { box: r.querySelectorAll("#pf-sec-work [data-pf='linkedin']").length, web: r.querySelectorAll("[data-pf='website']").length };`);
          ok(off.box === 1 && off.web === 0, "step 130f: with LinkedIn checks turned off, the LinkedIn address box is in \"Work hours & agreement\" so the required item can still be filled: " + JSON.stringify(off));
        } finally { await backVer(); }
      } finally {
        await s3.ctx.close().catch(() => null);
        await sql(`delete from linkedin_checks where person_id = ${PID(LIN)}; delete from member_profiles where person_id = ${PID(LIN)}; select 1`);
      }
    }
    ok(bas.save.trim() === "Save changes" && bas.next === 0 && bas.fillDesc === "pf-fill-note", "the button is \"Save changes\", there is no \"Next:\" link, and the fill button is described by its note: " + JSON.stringify([bas.save, bas.next, bas.fillDesc]));
    ok(bas.sum && !bas.summarySec && bas.sumAfterHead, "Summary is in Basics, under Headline, and has no section of its own");
    // AI review 111: the notice is read before the first public box a member writes in (the sensitive data rule)
    ok(bas.noteAfterSum && /Your profile is public: anyone can open your Lawfecta directory page\. Leave out client names, case details and confidential client information\./.test(bas.noteText || "") && bas.notes === 0 && bas.desc.every((d) => d.split(" ").indexOf("pf-pub-note") >= 0),
      "the public profile notice is one line under Summary, and a screen reader hears it on Headline and on Summary (the sensitive data rule): " + JSON.stringify([bas.noteAfterSum, bas.noteText, bas.notes, bas.desc]));
    await p.screenshot({ path: path.join(SHOTS, "profile-menu-basics.png"), fullPage: false });
    // The name beside the picture follows what is typed, and the typed name stays while other parts open
    await $(p, "#pf-names-sum").click();
    const first = $(p, "#pf-sec-basics").getByLabel("First name", { exact: true });
    await first.fill("Monica");
    ok((await $(p, "#pf-who-n").textContent()).trim() === "Monica Menu", "typing a first name changes the name beside the picture");
    const firstEl = await first.elementHandle();

    // ---------- Each item opens its part, and the menu says which one is open ----------
    let a = await focusAfter(p, $(p, "#pf-go-avail"));
    ok((await panelShown(p)) === "pf-panel-avail" && await current(p) === "avail" && await shown(p, "#sec-availability"), "\"Work availability\" opens \"Your availability\" alone, and becomes the current item");
    ok(a && a.tag === "H2" && a.panel === "pf-panel-avail" && a.text === "Your availability", "the focus goes to the heading of the part that opened: " + JSON.stringify(a));
    a = await focusAfter(p, $(p, "#pf-go-verify"));
    const verify = await sr(p, `const m = r.querySelector("#pf-panel-match"); return { first: m.firstElementChild && m.firstElementChild.id, ready: !!m.querySelector("#ready-card"), order: !!(m.querySelector("#sec-verify") && m.querySelector("#ready-card") && (m.querySelector("#sec-verify").compareDocumentPosition(m.querySelector("#ready-card")) & Node.DOCUMENT_POSITION_FOLLOWING)), name: m.getAttribute("aria-label"), role: m.getAttribute("role") };`);
    ok((await panelShown(p)) === "pf-panel-match" && await current(p) === "verify" && verify.first === "sec-verify" && verify.order, "\"LinkedIn check\" opens the check first, then the readiness card: " + JSON.stringify(verify));
    ok(verify.role === "region" && verify.name === "LinkedIn check" && a && a.text === "LinkedIn check", "the part is a region named \"LinkedIn check\", and its heading gets the focus: " + JSON.stringify([verify, a && a.text]));
    a = await focusAfter(p, $(p, "#pf-go-services"));
    ok(await current(p) === "services" && await shown(p, "#pf-sec-services") && await shown(p, "#pf-svc") && !(await shown(p, "#pf-sec-basics")) && await $(p, "#pf-go-svc").count() === 0,
      "\"Services & skills\" opens the categories and skills with the services and prices under them, as one part");
    const svcSave = await sr(p, `const one = [...r.querySelectorAll("#sec-profile .pf-foot, #pf-panel-services .pf-save")].filter((e) => e.getClientRects().length > 0); return { n: one.length, word: (r.querySelector("#pf-panel-services .pf-save button.blue") || {}).textContent || "" };`);
    ok(svcSave.n === 1 && svcSave.word.trim() === "Save changes", "\"Services & skills\" has one \"Save changes\" button, at its end: " + JSON.stringify(svcSave));
    a = await focusAfter(p, $(p, "#pf-go-meet"));
    ok((await panelShown(p)) === "pf-panel-meet" && await current(p) === "meet", "\"Meeting hours\" opens the meeting hours");
    for (const [id, sel] of [["articles", "#sec-articles"], ["promotions", "#sec-promotions"], ["reviews", "#pf-panel-reviews .card"]]) {
      await focusAfter(p, $(p, "#pf-go-" + id));
      ok((await panelShown(p)) === "pf-panel-" + id && await current(p) === id && await shown(p, sel), "\"" + id + "\" opens its part (" + sel + ")");
    }
    a = await focusAfter(p, $(p, "#pf-go-services"));
    ok((await panelShown(p)) === "pf-panel-public,pf-panel-services" && await current(p) === "services" && await shown(p, "#pf-sec-services") && !(await shown(p, "#pf-sec-basics")), "\"Services & skills\" opens that section of the form, without Basics");
    ok(a && a.tag === "H2" && a.text === "Services & skills", "the focus goes to the section's heading: " + JSON.stringify(a));
    for (const [id, name] of [["experience", "Experience & education"], ["docs", "Profile documents"]]) {
      a = await focusAfter(p, $(p, "#pf-go-" + id));
      ok(await current(p) === id && await shown(p, "#pf-sec-" + id) && a && a.text === name, "\"" + name + "\" opens its section: " + JSON.stringify(a));
    }
    ok(!(await shown(p, "#sec-profile .pf-foot")), "Documents saves each file as it is added, so it has no \"Save changes\" button under it");
    await focusAfter(p, $(p, "#pf-go-basics"));
    // Step 130e: the work hours, the agreement and the contact details are boxes inside Basics. A checklist row opens its box
    ok(await $(p, "#pf-go-work").count() === 0 && await $(p, "#pf-go-contact").count() === 0 && await sr(p, `return !r.querySelector("#pf-sec-work").open && !!r.querySelector("#pf-sec-work #pf-tz");`), "the menu has no \"Work hours & agreement\" or \"Contact details\" item, and the time zone box is folded away");
    await showAll(p);
    a = await focusAfter(p, $(p, "#pf-checklist li.pfb-row[data-key=timezone] .pfb-act"));
    const tzAt = await cursorAt(p, (x) => x.id === "pf-tz");
    ok(tzAt.got && await current(p) === "basics" && await sr(p, `return r.querySelector("#pf-sec-work").open && !r.querySelector("#pf-sec-contact").open;`), "the checklist's \"Time zone\" row opens Basics, unfolds \"Work hours & agreement\" and puts the cursor in \"Time zone\": " + JSON.stringify(tzAt.x));
    await $(p, "#pf-sec-h-contact").click();
    ok(await sr(p, `const d = r.querySelector("#pf-sec-contact"); return d.open && [...d.querySelectorAll("input")].some((x) => x.getClientRects().length > 0);`), "\"Contact details\" unfolds on a click and shows its boxes");
    ok(await firstEl.evaluate((e) => e.isConnected) && (await firstEl.evaluate((e) => e.value)) === "Monica", "moving through the menu never redraws the page: the typed first name is still in its box");
    // Keyboard: Tab moves through the items, Enter opens one
    await $(p, "#pf-go-basics").focus();
    await p.keyboard.press("Tab");
    ok((await activeInfo(p)).id === "pf-go-services", "Tab moves from one item to the next");
    await p.keyboard.press("Enter");
    await p.waitForTimeout(300);
    ok(await current(p) === "services" && (await activeInfo(p)).text === "Services & skills", "Enter opens the item and the focus goes to its heading");

    // ---------- The banner and the checklist open their place through the menu ----------
    await focusAfter(p, $(p, "#pf-go-avail"));
    a = await focusAfter(p, $(p, "#pfb-go"));
    ok(await current(p) === "basics" && a && a.pf === "summary" && a.inBasics, "\"Continue setup\" opens Basics and puts the cursor in Summary (the first missing item): " + JSON.stringify(a));
    a = await focusAfter(p, $(p, "#pf-checklist li.pfb-ms[data-ms=skills] .pfb-ms-act"));
    ok(await current(p) === "services" && a && a.inSvc && a.pf === "services", "\"Edit: Services & skills\" opens Services & skills at the services, its first step left: " + JSON.stringify(a));
    await showAll(p);
    a = await focusAfter(p, $(p, "#pf-checklist li.pfb-row[data-key=software] .pfb-act"));
    await p.waitForTimeout(500);
    a = await activeInfo(p);
    ok(await current(p) === "services" && a && a.inTools && a.pf === "software" && a.seen, "\"Edit: Tech tools you use\" opens Services & skills at the tech tools, on the screen: " + JSON.stringify(a));
    // Fixed: the "Practice areas" box folds and is the part itself, so its own title line takes the cursor, as since step
    // 128. The rule for a part with no box (third review of the focus fixes) put it on the title's text instead
    await focusAfter(p, $(p, "#pf-checklist li.pfb-row[data-key=practice_areas] .pfb-act"));
    const areasAt = await cursorAt(p, (x) => x.tag === "SUMMARY");
    const onAreas = await sr(p, `const d = r.querySelector("#prof-areas"), a = r.activeElement; return !!d && d.open && !!a && a === d.querySelector(":scope > summary");`);
    ok(await current(p) === "services" && areasAt.got && onAreas, "\"Edit: Practice areas\" opens Services & skills with the cursor on the \"Practice areas\" box's title line, the box open, on the screen: " + JSON.stringify([areasAt.x, onAreas]));
    // The cursor is on the card's first choice, not anywhere in the card (AI review 114): not on its "?" or its title
    a = await focusAfter(p, $(p, "#pf-checklist li.pfb-ms[data-ms=avail] .pfb-ms-act"));
    const onFirstChoice = await sr(p, `const b = r.querySelector("#sec-availability .pf-av-opts button:not(.help-q)"); return !!b && r.activeElement === b;`);
    ok(await current(p) === "avail" && a && a.inAvail && a.tag === "BUTTON" && a.text === "Available for new work" && onFirstChoice,
      "\"Update availability: Work availability\" opens Work availability with the cursor on its first choice, \"Available for new work\": " + JSON.stringify(a));
    a = await focusAfter(p, $(p, "#pf-checklist li.pfb-ms[data-ms=li] .pfb-ms-act"));
    ok(await current(p) === "verify" && a && a.inVerify, "\"Start the LinkedIn check: LinkedIn verification\" opens LinkedIn check: " + JSON.stringify(a));
    a = await focusAfter(p, $(p, "#pf-checklist li.pfb-row[data-key=summary] .pfb-act"));
    ok(await current(p) === "basics" && a && a.pf === "summary", "\"Edit: Summary\" opens Basics at Summary: " + JSON.stringify(a));
    ok((await firstEl.evaluate((e) => e.value)) === "Monica", "the banner's links keep the typed first name");

    // ---------- Save: "Saving..." while it runs, then the marks follow the saved profile ----------
    await $(p, "#pf-sec-basics").getByLabel("Summary", { exact: true }).fill("I support solo attorneys with e-filing and calendars.");
    let release;
    const held = new Promise((res) => { release = res; });
    const isSave = (u) => u.pathname.endsWith("/api/profile/save");
    const hold = async (route) => { await held; await route.continue(); };
    await p.route(isSave, hold);
    const saveBtn = $(p, "#sec-profile .pf-save button.blue");
    ok((await saveBtn.textContent()).trim().length > 0 && (await $(p, "#pf-unsaved").textContent()).trim() === "Unsaved changes", "before saving, the line by the button says \"Unsaved changes\": " + (await saveBtn.textContent()).trim());
    await saveBtn.click();
    await p.waitForTimeout(300);
    ok((await $(p, "#pf-unsaved").textContent()).trim() === "Saving..." && (await $(p, "#pf-unsaved-svc").textContent()).trim() === "Saving...", "while the save runs, the line by the button says \"Saving...\" (also on Services), not \"Unsaved changes\"");
    release();
    await until(async () => (await sql(`select body->>'summary' s from member_profiles where person_id = ${PID(FL)} and side = 'freelancer'`))[0].s === "I support solo attorneys with e-filing and calendars.");
    await p.unroute(isSave, hold);
    // The page reads the profile again after a save and draws the menu with the new marks
    const redrawn = await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot, b = r.querySelector("#pf-go-basics"), u = r.querySelector("#pf-unsaved"); return b && !b.getAttribute("data-mark") && u && u.textContent === ""; }, null, { timeout: 10000 }).then(() => true, () => false);
    ok(redrawn, "after the save the page reads the profile again: the menu is drawn anew and the line by the button is empty");
    m = await readMenu(p);
    const saved = (await sql(`select body->>'summary' s, body->>'first_name' f, missing from member_profiles where person_id = ${PID(FL)} and side = 'freelancer'`))[0];
    ok(saved.s === "I support solo attorneys with e-filing and calendars." && saved.f === "Monica" && saved.missing.indexOf("summary") < 0, "the save keeps the summary and the first name: " + JSON.stringify(saved));
    ok(!m.items.find((i) => i.id === "basics").mark && m.items.find((i) => i.id === "services").mark === "need" && await current(p) === "basics", "after the save, Basics has no mark, Services & skills still has one, and Basics is still the open part: " + JSON.stringify(m.items.map((i) => i.id + ":" + i.mark)));
    // A save that fails: the words go back to "Unsaved changes"
    await $(p, "#pf-sec-basics").getByLabel("Headline", { exact: true }).fill("Litigation paralegal, e-filing");
    const fail = (route) => route.abort();
    await p.route(isSave, fail);
    await saveBtn.click();
    const backToUnsaved = await p.waitForFunction(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("#pf-unsaved"); return e && e.textContent === "Unsaved changes"; }, null, { timeout: 8000 }).then(() => true, () => false);
    ok(backToUnsaved && (await $(p, "#pf-unsaved").textContent()).trim() === "Unsaved changes", "when the save fails, the line goes back to \"Unsaved changes\"");
    await p.unroute(isSave, fail);
    await s.ctx.close();

    // ---------- The marks follow the check and availability ----------
    await sql(`insert into linkedin_checks (person_id, url, status, reason, decided_at) values (${PID(FL)}, 'https://www.linkedin.com/in/mona-menu', 'pending', '', null);
      update member_profiles set availability_confirmed_at = now() where person_id = ${PID(FL)} and side = 'freelancer'; select 1`);
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    m = await readMenu(p);
    let it = Object.fromEntries(m.items.map((i) => [i.id, i]));
    ok(it.verify.mark === "wait" && it.verify.sr.trim() === "(in progress)" && it.avail.mark === "done" && it.avail.sr.trim() === "(done)", "a pending check is \"in progress\", and confirmed availability is \"done\" (green tick): " + JSON.stringify([it.verify.mark, it.avail.mark]));
    await s.ctx.close();
    await sql(`update linkedin_checks set status = 'verified', decided_at = now() where person_id = ${PID(FL)} and status = 'pending'; select 1`);
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    m = await readMenu(p);
    it = Object.fromEntries(m.items.map((i) => [i.id, i]));
    ok(it.verify.mark === "done" && it.verify.sr.trim() === "(done)", "a passed check is \"done\" (green tick)");
    // AI review 126: a done milestone's button is clicked, not only read. "View status" opens the check itself
    if (await sr(p, `return r.querySelector("#pf-checklist").hidden;`)) await $(p, "#pfb-toggle").click();
    const liDone = await sr(p, `const m = r.querySelector("#pf-checklist li.pfb-ms[data-ms=li]"), b = m && m.querySelector(".pfb-ms-act"); return m && { done: m.classList.contains("pfb-done"), word: b && b.getAttribute("aria-label"), more: !!m.querySelector(".pfb-more") };`);
    let dn = await focusAfter(p, $(p, "#pf-checklist li.pfb-ms[data-ms=li] .pfb-ms-act"));
    ok(liDone && liDone.done && liDone.word === "View status: LinkedIn verification" && await current(p) === "verify" && (await panelShown(p)) === "pf-panel-match" && dn && dn.inVerify, "\"View status\" on a passed LinkedIn verification opens the LinkedIn check, with the cursor in its card: " + JSON.stringify([liDone, await current(p), dn]));
    const doneMs = await sr(p, `return [...r.querySelectorAll("#pf-checklist li.pfb-ms.pfb-done")].map((m) => m.getAttribute("data-ms")).filter((k) => k === "info" || k === "skills" || k === "exp");`);
    const DEST = { info: "basics", skills: "services", exp: "experience" };
    for (const k of doneMs) {
      dn = await focusAfter(p, $(p, "#pf-checklist li.pfb-ms[data-ms=" + k + "] .pfb-ms-act"));
      ok(await current(p) === DEST[k] && await shown(p, "#pf-sec-" + DEST[k]), "\"Edit\" on the done milestone \"" + k + "\" opens " + DEST[k] + ": " + JSON.stringify([await current(p), dn]));
    }
    console.log("done milestones clicked: li" + (doneMs.length ? ", " + doneMs.join(", ") : ""));
    await p.screenshot({ path: path.join(SHOTS, "profile-menu-marks.png"), fullPage: false });
    await s.ctx.close();

    // ---------- Step 130e: "Write with Dela AI" at the right of the label, and the facts box it opens under the box ----------
    const backAi = await setSwitches({ ai_generation: "everyone" });
    try {
      s = await open(browser, FL);
      p = s.page;
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      const aiAt = await sr(p, `return ["headline", "summary"].map((k) => { const x = r.querySelector("#pf-sec-basics [data-pf=" + k + "]"); let w = x; while (w && !w.querySelector(".ai-btn")) w = w.parentElement; const b = w && w.querySelector(".ai-btn"), l = b && b.parentElement.firstElementChild;
        return !!b && !!l && l !== b && /Write with Dela AI/.test(b.textContent) && b.getBoundingClientRect().bottom <= x.getBoundingClientRect().top + 2 && b.getBoundingClientRect().left > l.getBoundingClientRect().right; });`);
      ok(aiAt.every(Boolean), "\"Write with Dela AI\" sits above the box, at the right of the Headline and the Summary labels: " + JSON.stringify(aiAt));
      await $(p, "#pf-sec-basics .pf-ai-link").nth(1).click();
      const aiBox = await sr(p, `const x = r.querySelector("#pf-sec-basics [data-pf=summary]"), hb = r.querySelector("#pf-sec-basics .helpbox"); return !!hb && hb.getClientRects().length > 0 && hb.getBoundingClientRect().top >= x.getBoundingClientRect().bottom - 2;`);
      ok(aiBox, "the button opens its facts box under the Summary box");
      await $(p, "#pf-sec-basics .pf-ai-link").nth(1).click();
      ok(await $(p, "#pf-sec-basics .helpbox").count() === 0, "a second click closes the facts box");
      await s.ctx.close();
    } finally { await backAi(); }

    // ---------- AI review 126: the folded boxes of Basics in their other states ----------
    // A filled name: the checklist's "Edit" on First name unfolds "Edit name" and puts the cursor in the box
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    ok(await sr(p, `return !r.querySelector("#pf-names").open;`), "(both names are filled, so \"Edit name\" starts folded)");
    await showAll(p);
    await focusAfter(p, $(p, "#pf-checklist li.pfb-row[data-key=first_name] .pfb-act"));
    const fnAt = await cursorAt(p, (x) => x.pf === "first_name" && x.inBasics);
    ok(fnAt.got && await current(p) === "basics" && await sr(p, `return r.querySelector("#pf-names").open;`), "the checklist's \"Edit\" on a filled First name unfolds \"Edit name\" with the cursor in First name: " + JSON.stringify(fnAt.x));
    await s.ctx.close();
    // A missing last name, a photo, and a missing contact item
    const keepProf = (await sql(`select body::text b, missing from member_profiles where person_id = ${PID(FL)} and side = 'freelancer'`))[0];
    try {
      await sql(`update member_profiles set body = body || '{"last_name":"","photo_url":"https://www.lawfecta.co/images/menu-test.png"}'::jsonb, missing = array_cat(array_remove(array_remove(missing, 'last_name'), 'city'), array['last_name','city']) where person_id = ${PID(FL)} and side = 'freelancer'; select 1`);
      s = await open(browser, FL);
      p = s.page;
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      const st2 = await sr(p, `const q = (x) => r.querySelector(x); return { names: q("#pf-names").open, who: q("#pf-who-n").textContent.trim(), photoOpen: q("#pf-photo-box").open, photoSum: q("#pf-photo-box > summary").textContent.replace("⌄", "").trim(), upload: q("#photo-upload").textContent.trim(),
        contact: q("#pf-sec-contact").open, work: q("#pf-sec-work").open};`);
      ok(st2.names === true, "with a last name missing, \"Edit name\" is open by itself, so the member finds the box: " + JSON.stringify(st2));
      ok(st2.photoOpen === false && st2.photoSum === "Change photo" && st2.upload === "Upload another photo", "with a photo, \"Change photo\" starts folded and the button in it reads \"Upload another photo\": " + JSON.stringify([st2.photoOpen, st2.photoSum, st2.upload]));
      const srvMiss = (await sql(`select missing from member_profiles where person_id = ${PID(FL)} and side = 'freelancer'`))[0].missing;
      ok(srvMiss.indexOf("city") < 0 || st2.contact === true, "with a required contact item missing, \"Contact details\" is open by itself: " + JSON.stringify([srvMiss, st2.contact]));
      console.log("contact item kept as missing by the server: " + (srvMiss.indexOf("city") >= 0));
      await $(p, "#pf-photo-sum").click();
      ok(await shown(p, "#photo-upload") && await sr(p, `return r.querySelector("#pf-photo-box").open;`), "a click on \"Change photo\" shows the upload button");
      await s.ctx.close();
    } finally { await sql(`update member_profiles set body = '${keepProf.b.replace(/'/g, "''")}'::jsonb, missing = '{${keepProf.missing.join(",")}}' where person_id = ${PID(FL)} and side = 'freelancer'; select 1`); }

    // ---------- AI review 126: with the menu off (the page every member has today), "Write with Dela AI" still opens one box and closes it ----------
    const backOldAi = await setSwitches({ profile_menu: "off", ai_generation: "everyone" });
    try {
      for (const [who, uid] of [["freelancer", FL], ["attorney", ATT]]) {
        s = await open(browser, uid);
        p = s.page;
        // The attorney's form is behind the page button "Profile"; a box of the form may sit in a section that is not open
        if (who === "attorney") { await waitFor(p, "Profile and verification"); await $(p, ".pf-tabs[role=tablist]").getByRole("tab", { name: "Profile", exact: true }).click(); }
        await $(p, "#sec-profile .ai-btn:visible").first().waitFor({ timeout: 15000 });
        const btn = $(p, "#sec-profile .ai-btn:visible").first();
        ok(await $(p, "#pf-menu").count() === 0 && await $(p, "#sec-profile .pf-ai-link").count() === 0, "menu off, " + who + ": the older page, with the button under its box");
        await btn.click();
        const one = await $(p, "#sec-profile .helpbox").count();
        await btn.click();
        const none = await $(p, "#sec-profile .helpbox").count();
        await btn.click();
        const again = await $(p, "#sec-profile .helpbox").count();
        ok(one === 1 && none === 0 && again === 1, "menu off, " + who + ": \"Write with Dela AI\" opens one facts box, a second click closes it, a third opens one again: " + JSON.stringify([one, none, again]));
        await s.ctx.close();
      }
    } finally { await backOldAi(); }

    // ---------- An agency owner (Freelancer Business) editing their freelancer profile: the same menu ----------
    s = await open(browser, AG);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 }).catch(() => {});
    m = await readMenu(p);
    ok(m && m.items[0] && m.items[0].id === "basics" && m.items.some((i) => i.id === "verify") && (await $(p, "#pf-who-n").textContent()).trim() === "Amy Agency", "agency owner: the same menu and Basics: " + JSON.stringify(m && m.items.map((i) => i.id)));
    await s.ctx.close();

    // ---------- AI review 112, gap 3: Freelancer Free, with meetings, reviews and profile documents off ----------
    // A part shows only when its feature is on: no item opens an empty part, and the current item still follows what is open
    const backFree = await setSwitches({ meetings: "off", reviews: "off", profile_documents: "off" });
    try {
      ok((await sql(`select plan_code from side_profiles where person_id = ${PID(FREE)} and side = 'freelancer'`))[0].plan_code === "fl_free", "(Fay is on Freelancer Free)");
      s = await open(browser, FREE);
      p = s.page;
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      m = await readMenu(p);
      const freeItems = "basics=Basics, services=Services & skills, experience=Experience, avail=Work availability, verify=LinkedIn check, articles=Articles, promotions=Promotions";
      ok(m.items.map((i) => i.id + "=" + i.name).join(", ") === freeItems, "Free account: the menu lists only the parts that are on, in order: " + m.items.map((i) => i.id + "=" + i.name).join(", "));
      ok(m.groups.join(" | ") === "More", "Free account: the same flat list with \"More\": " + m.groups.join(" | "));
      const gone = await sr(p, `return [...r.querySelectorAll("#pf-go-meet, #pf-go-reviews, #pf-go-docs, #pf-panel-meet, #pf-panel-reviews, #pf-sec-docs, #sec-docs")].map((e) => e.id);`);
      ok(gone.length === 0, "Free account: no Meeting hours, Reviews or Profile documents, in the menu or on the page: " + JSON.stringify(gone));
      ok(await current(p) === "basics" && (await panelShown(p)) === "pf-panel-public" && await shown(p, "#pf-sec-basics"), "Free account: Basics opens first and is the current item");
      // Each item opens its part, with the part's heading: a section of the form, or a part of the page
      const PART = { basics: "", services: "", experience: "", avail: "avail", verify: "match", articles: "articles", promotions: "promotions" };
      // The part's own heading: the menu says "Experience" for short, the part is headed "Experience & education"
      const HEAD = { experience: "Experience & education" };
      for (const it of m.items) {
        const x = await focusAfter(p, $(p, "#pf-go-" + it.id));
        const to = PART[it.id];
        const part = to === "" ? (await panelShown(p)) === (it.id === "services" ? "pf-panel-public,pf-panel-services" : "pf-panel-public") && await shown(p, "#pf-sec-" + it.id) && !!x && x.text === (HEAD[it.id] || it.name)
          : (await panelShown(p)) === "pf-panel-" + to && !!x && x.panel === "pf-panel-" + to;
        ok(to !== undefined && part && await current(p) === it.id && x && x.tag === "H2" && x.text.length > 0, "Free account: \"" + it.name + "\" opens its part, headed \"" + (x && x.text) + "\", and is the current item");
      }
      // The plan rule shows inside a part, never as a missing part: the plans that may write articles and add promotions
      // come from the settings bd.articles_plans and bd.promotions_plans
      const plans = Object.fromEntries((await sql("select key, value from settings where key in ('bd.articles_plans', 'bd.promotions_plans')")).map((x) => [x.key, x.value]));
      await focusAfter(p, $(p, "#pf-go-articles"));
      ok(await shown(p, (plans["bd.articles_plans"] || []).indexOf("fl_free") >= 0 ? "#pf-articles-write" : "#pf-articles-plan"), "Free account: Articles shows what the plan allows (the plan note or the write button)");
      await focusAfter(p, $(p, "#pf-go-promotions"));
      ok(await shown(p, (plans["bd.promotions_plans"] || []).indexOf("fl_free") >= 0 ? "#pf-promotions-add" : "#pf-promotions-plan"), "Free account: Promotions shows what the plan allows (the plan note or the add button)");
      // The banner's main button still opens its place with fewer parts
      a = await focusAfter(p, $(p, "#pfb-go"));
      ok(await current(p) === "basics" && a && a.pf === "summary" && a.inBasics, "Free account: \"Continue setup\" opens Basics at Summary: " + JSON.stringify(a));
      await s.ctx.close();
    } finally { await backFree(); }

    // ---------- With profile_tabs off the menu is the same (the menu does not need step 129's switch) ----------
    await sql("update feature_switches set state = 'off' where key = 'profile_tabs'; select 1");
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 }).catch(() => {});
    m = await readMenu(p);
    ok(m && m.items.map((i) => i.id).join(",") === "basics,services,experience,avail,meet,verify,docs,articles,promotions,reviews" && await $(p, ".pf-tabs").count() === 0, "with profile_tabs off, the menu is the same and there is still no tab row");
    await s.ctx.close();

    // ---------- Every save updates the directory listing (bd_profile_sync, on for members since step 115; AI review 111) ----------
    await sql("update feature_switches set state = 'everyone' where key = 'bd_profile_sync'; select 1");
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    await waitFor(p, "Every save updates your directory listing.");
    const dir = await sr(p, `const f = r.querySelector("#sec-profile .pf-foot"), line = r.querySelector("#pf-dir-line"), row = r.querySelector("#sec-profile .pf-save"), btn = row && row.querySelector("button.blue");
      return { line: line && line.textContent, shown: !!line && line.getClientRects().length > 0, inFoot: !!(f && line && f.contains(line)), above: !!(line && row && (line.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING)),
        btn: btn && btn.textContent.trim(), card: r.querySelectorAll("#pf-dircard").length, rail: r.querySelectorAll(".pf-rail").length };`);
    ok(dir.line === "Every save updates your directory listing." && dir.shown && dir.inFoot && dir.above && dir.card === 0 && dir.rail === 0, "with the listing link on, its lines sit just above the Save button, with no \"Directory listing\" card: " + JSON.stringify(dir));
    ok(dir.btn === "Save changes", "the Save button is \"Save changes\", with the line above it saying the listing is updated: " + dir.btn);
    await focusAfter(p, $(p, "#pf-go-experience"));
    ok(await current(p) === "experience" && await shown(p, "#pf-dir-line") && await shown(p, "#sec-profile .pf-save"), "the listing lines and Save stay under the part the menu opens (Experience)");
    await s.ctx.close();
    await sql("update feature_switches set state = 'off' where key = 'bd_profile_sync'; select 1");

    // ---------- The article editor: "← Back to your profile" opens Articles in the menu (manageArticles) ----------
    await sql("update feature_switches set state = 'everyone' where key = 'article_editor'; select 1");
    // With the editor on, the list of the member's articles copies in the articles written on the website before. The
    // test website hands every member the same sample article (post 3), and a website article belongs to one person,
    // so the copy made here is taken away again: articles-card-test.js later needs that sample for its own member.
    try {
      s = await open(browser, FL);
      p = s.page;
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      await focusAfter(p, $(p, "#pf-go-articles"));
      await $(p, "#pf-articles-write").click();
      await $(p, "#art-back").waitFor({ timeout: 10000 });
      await $(p, "#art-back").click();
      const backOk = await until(async () => await $(p, "#pf-menu").count() === 1 && await current(p) === "articles" && await shown(p, "#sec-articles"), 8000);
      ok(backOk && (await panelShown(p)) === "pf-panel-articles", "\"← Back to your profile\" in the article editor opens \"Articles\" in the menu: " + JSON.stringify([await current(p), await panelShown(p)]));
      await s.ctx.close();
    } finally {
      await sql(`update feature_switches set state = 'off' where key = 'article_editor';
        delete from member_articles where person_id = ${PID(FL)} and imported; select 1`);
    }

    // ---------- The status could not be read: the banner says so, and the menu claims nothing (no marks, no ticks) ----------
    s = await open(browser, FL, { profileEdit: (j) => { delete j.state; } });
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    await waitFor(p, "Checking status");
    m = await readMenu(p);
    ok(m.items.length === 10 && m.items.every((i) => !i.mark && !i.sr) && (await $(p, "#pfb-go").textContent()).includes("Retry"), "with no status, the banner offers \"Retry\" and no menu item has a mark or a tick: " + JSON.stringify(m.items.filter((i) => i.mark).map((i) => i.id)));
    await s.ctx.close();

    // ---------- Links that name an item put the cursor in that item's own box, in every layout (review of e4b19501) ----------
    // Fixed: after "Preview profile", Home's links showed the preview and their jump waited for "← Back to the profile form". With the
    // menu off, a link to an item put the cursor on the first control of the section (the field help "?" or "Fill from my
    // Lawfecta listing"). A link that names only the form (Home's "Headline") missed a box in a part that was not open. The
    // readiness card's "Add it" did the same for attorneys and for the older layout. The meeting hours note's "Open my
    // profile" named no box. Jo misses Headline and Summary; Abe is an attorney with no firm name and no city.
    const JO = 12807, ABE = 12808;
    const BODY_JO = { first_name: "Jo", last_name: "Jump", practice_areas: ["Family law"], services: [{ title: "Calendar upkeep", for_whom: "Solo attorneys", price_from_cents: 20000, price_to_cents: 60000, unit: "fixed" }],
      software: ["Clio"], experience: "Five years of family law support.", timezone: "Central", capacity_hours_week: 15, linkedin: "https://www.linkedin.com/in/jo-jump", acknowledged: true };
    const BODY_ABE = { first_name: "Abe", last_name: "Add", practice_areas: ["Family law"], jurisdictions: ["TX"], state: "TX" };
    await sql(`insert into people (bd_member_id, display_name, email) values (${JO}, 'Jo Jump', 'jo@login.invalid'), (${ABE}, 'Abe Add', 'abe@login.invalid') on conflict do nothing;
      select dela_ensure_side(${PID(JO)}, 'freelancer', 'fl_pro', 'staff_grant'); select dela_ensure_side(${PID(ABE)}, 'attorney', 'att_plus', 'staff_grant');
      insert into member_profiles (person_id, side, body, missing, score, availability, availability_confirmed_at) values (${PID(JO)}, 'freelancer', '${JSON.stringify(BODY_JO)}', '{headline,summary}', 0, 'available', null)
        on conflict (person_id, side) do update set body = excluded.body, missing = excluded.missing, availability = 'available', availability_confirmed_at = null;
      insert into member_profiles (person_id, side, body, missing, score) values (${PID(ABE)}, 'attorney', '${JSON.stringify(BODY_ABE)}', '{firm_name,city}', 0)
        on conflict (person_id, side) do update set body = excluded.body, missing = excluded.missing;
      select dela_profile_refresh(${PID(JO)}, 'freelancer'); select dela_profile_refresh(${PID(ABE)}, 'attorney');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${JO}, ${ABE}]) x where not exists (select 1 from access_list a where a.bd_member_id = x and a.channel = 'access' and a.revoked_at is null); select 1`);
    const joMiss = (await sql(`select missing from member_profiles where person_id = ${PID(JO)} and side = 'freelancer'`))[0].missing;
    const abeMiss = (await sql(`select missing from member_profiles where person_id = ${PID(ABE)} and side = 'attorney'`))[0].missing;
    ok(["headline", "summary"].every((k) => joMiss.indexOf(k) >= 0) && ["firm_name", "city"].every((k) => abeMiss.indexOf(k) >= 0), "(Jo misses Headline and Summary, Abe misses the firm name and the city: " + JSON.stringify([joMiss, abeMiss]) + ")");
    // Home's "Complete your profile" card is part of the newer Home (new_layout), without the guided start or the next-step card
    const backJump = await setSwitches({ new_layout: "everyone", guided_onboarding: "off", onboarding_nudges: "off", profile_tabs: "everyone", meetings: "everyone" });
    const homeNav = (pg) => $(pg, "nav.nl-side button.nl-item[data-tip='Home']");
    const homeRow = async (pg, name) => {
      await waitFor(pg, "Complete your profile", 15000);
      await dela(pg).locator(".card", { hasText: "Complete your profile" }).last().getByRole("button", { name }).first().click();
    };
    const tabOn = (pg, id) => sr(pg, `const t = r.querySelector("#${id}"); return t ? t.getAttribute("aria-selected") : "";`);
    // Each check opens its own page, and a check that cannot go on (a button that is not there) is a failed check, so a
    // run on the code before the fix lists every check that fails. opts: as for open (a blocked request, a changed "me")
    const each = async (what, uid, fn, opts) => {
      const one = await open(browser, uid, opts);
      try { await fn(one.page); } catch (e) { ok(false, what + ": " + String(e.message || e).split("\n")[0]); } finally { await one.ctx.close(); }
    };
    const fromHome = async (pg, name) => { await homeNav(pg).click(); await homeRow(pg, name); };
    // more: other changes on the meeting card, made before the note's link is clicked
    const tzNote = async (pg, more) => {
      await waitFor(pg, "Your availability for meetings");
      await dela(pg).getByLabel("Time zone for meetings").selectOption("America/New_York");
      await waitFor(pg, "Your profile says your time zone is Central");
      if (more) await more();
      await dela(pg).getByRole("button", { name: "Open my profile" }).click();
    };
    try {
      // ----- With the menu (switch profile_menu) -----
      await each("menu: Home's \"Headline\" after \"Preview profile\"", JO, async (pg) => {
        await $(pg, "#pf-menu").waitFor({ timeout: 10000 });
        await $(pg, "#prof-live").click();
        await $(pg, "#tp-self-back").waitFor({ timeout: 10000 });
        await fromHome(pg, /Headline/);
        const c = await cursorAt(pg, (x) => x.pf === "headline" && x.inBasics);
        ok(c.got && await $(pg, "#tp-self-back").count() === 0 && await current(pg) === "basics",
          "after \"Preview profile\", Home's \"Headline\" opens the form at Basics, not the preview, with the cursor in Headline: " + JSON.stringify([await $(pg, "#tp-self-back").count(), c.x]));
      });
      // "Headline" names only the form (it has no section of its own): Basics opens even when another part was open
      await each("menu: Home's \"Headline\" with another part open", JO, async (pg) => {
        await $(pg, "#pf-menu").waitFor({ timeout: 10000 });
        await focusAfter(pg, $(pg, "#pf-go-experience"));
        await fromHome(pg, /Headline/);
        const c = await cursorAt(pg, (x) => x.pf === "headline" && x.inBasics);
        ok(c.got && await current(pg) === "basics", "with \"Experience\" open before, Home's \"Headline\" opens Basics with the cursor in Headline: " + JSON.stringify([await current(pg), c.x]));
      });
      // The meeting hours note: the profile says Central, the meetings use New York
      await each("menu: the meeting hours note's \"Open my profile\"", JO, async (pg) => {
        await $(pg, "#pf-menu").waitFor({ timeout: 10000 });
        await focusAfter(pg, $(pg, "#pf-go-meet"));
        await tzNote(pg);
        const c = await cursorAt(pg, (x) => x.id === "pf-tz");
        ok(c.got && await current(pg) === "basics" && await sr(pg, `const d = r.querySelector("#pf-sec-work"); return !!d && d.tagName === "DETAILS" && d.open;`), "the meeting hours note's \"Open my profile\" opens Basics with the \"Work hours & agreement\" box open and the cursor in \"Time zone\": " + JSON.stringify([await current(pg), c.x]));
        // Fixed (second review): the link drew the whole page again, so the meeting time zone just picked was lost unsaved
        await focusAfter(pg, $(pg, "#pf-go-meet"));
        const kept = await dela(pg).getByLabel("Time zone for meetings").inputValue();
        ok(kept === "America/New_York", "back on \"Meeting hours\", the meeting time zone picked before (not saved yet) is still America/New_York: " + kept);
      });

      // ----- The page most members have today: no menu, no new header, no folded skills boxes, no step 129 tabs -----
      const backToday = await setSwitches({ profile_menu: "off", profile_header: "off", skills_layout: "off", profile_tabs: "off" });
      try {
        await each("older layout: the page", JO, async (pg) => {
          await $(pg, "#pf-ready").waitFor({ timeout: 10000 });
          ok(await $(pg, "#pf-menu").count() === 0 && await $(pg, "#pf-banner").count() === 0 && await $(pg, "#pf-nav-work").count() === 1, "(the older layout: no menu, no banner, the inner menu of the form)");
          const old = await sr(pg, `const q = (x) => r.querySelectorAll(x).length; return [q("[data-pf='phone']"), q("[data-pf='website']"), q("[data-pf='booking_link']")];`);
          ok(old.join(",") === "1,1,1", "step 130f: the older layout is as it was (Business phone, Website and Booking link are still in its form) until the new page is on: " + old.join(","));
        });
        await each("older layout: Home's \"Headline\" with another section open", JO, async (pg) => {
          await $(pg, "#pf-nav-work").waitFor({ timeout: 10000 });
          await $(pg, "#pf-nav-work").click();
          await fromHome(pg, /Headline/);
          const c = await cursorAt(pg, (x) => x.pf === "headline" && x.inBasics);
          ok(c.got && await shown(pg, "#pf-sec-basics"), "older layout: Home's \"Headline\" opens Basics with the cursor in Headline, also when \"Work hours & agreement\" was open: " + JSON.stringify(c.x));
        });
        await each("older layout: Home's \"Summary\"", JO, async (pg) => {
          await $(pg, "#pf-ready").waitFor({ timeout: 10000 });
          await fromHome(pg, /Summary/);
          const c = await cursorAt(pg, (x) => x.pf === "summary");
          ok(c.got, "older layout: Home's \"Summary\" puts the cursor in the Summary box, not on its \"?\": " + JSON.stringify(c.x));
        });
        // The readiness card on "Matching & verification": "Add it" opens "Public profile" at the item's own box
        for (const [item, key] of [["Headline", "headline"], ["Summary", "summary"]]) {
          await each("older layout: \"Add it: " + item + "\"", JO, async (pg) => {
            await $(pg, "#pf-tab-match").waitFor({ timeout: 10000 });
            await $(pg, "#pf-tab-match").click();
            await dela(pg).getByRole("button", { name: "Add it: " + item }).click();
            const c = await cursorAt(pg, (x) => x.pf === key);
            ok(c.got && await tabOn(pg, "pf-tab-public") === "true", "older layout: the readiness card's \"Add it: " + item + "\" opens \"Public profile\" with the cursor in " + item + ": " + JSON.stringify(c.x));
          });
        }
        await each("older layout: Home's \"Headline\" after \"Preview profile\"", JO, async (pg) => {
          await $(pg, "#prof-live").waitFor({ timeout: 10000 });
          await $(pg, "#prof-live").click();
          await $(pg, "#tp-self-back").waitFor({ timeout: 10000 });
          await fromHome(pg, /Headline/);
          const c = await cursorAt(pg, (x) => x.pf === "headline");
          ok(c.got && await $(pg, "#tp-self-back").count() === 0, "older layout: after \"Preview profile\", Home's \"Headline\" opens the form, not the preview: " + JSON.stringify(c.x));
        });
        await each("older layout: the meeting hours note's \"Open my profile\"", JO, async (pg) => {
          await $(pg, "#pf-tab-meet").waitFor({ timeout: 10000 });
          await $(pg, "#pf-tab-meet").click();
          await tzNote(pg);
          const c = await cursorAt(pg, (x) => x.id === "pf-tz");
          ok(c.got && await tabOn(pg, "pf-tab-public") === "true", "older layout: the meeting hours note's \"Open my profile\" opens \"Public profile\" with the cursor in \"Time zone\": " + JSON.stringify(c.x));
          await $(pg, "#pf-tab-meet").click();
          const kept = await dela(pg).getByLabel("Time zone for meetings").inputValue();
          ok(kept === "America/New_York", "older layout: back on \"Meeting schedule\", the meeting time zone picked before is still America/New_York: " + kept);
        });
      } finally { await backToday(); }

      // ----- An attorney: the readiness card on "Firm & verification" -----
      for (const [item, key] of [["Firm name", "firm_name"], ["City", "city"]]) {
        await each("attorney: \"Add it: " + item + "\"", ABE, async (pg) => {
          await waitFor(pg, "Profile and verification");
          await $(pg, "#pf-tab-match").click();
          await dela(pg).getByRole("button", { name: "Add it: " + item }).click();
          const c = await cursorAt(pg, (x) => x.pf === key);
          ok(c.got && await tabOn(pg, "pf-tab-public") === "true", "attorney: the readiness card's \"Add it: " + item + "\" opens \"Profile\" with the cursor in \"" + item + "\" (not on its \"?\"): " + JSON.stringify(c.x));
        });
      }

      // ---------- Second review of the focus fixes ----------
      // What the page shows the first time it is drawn after a click, before anything waits: the tab that is open and the
      // sections of the form that are drawn. It is read at the end of the drawing, so a tab opened later shows up here.
      const watchFirst = (pg) => sr(pg, `window.__first = null; const o = new MutationObserver(() => { if (window.__first || !r.querySelector("#sec-profile")) return;
        const t = (id) => { const x = r.querySelector("#" + id); return x ? x.getAttribute("aria-selected") : ""; };
        const secs = [...r.querySelectorAll("#sec-profile .pf-sec")].filter((x) => x.getClientRects().length).map((x) => x.id);
        window.__first = { pub: t("pf-tab-public"), match: t("pf-tab-match"), secs }; o.disconnect(); }); o.observe(r, { childList: true, subtree: true }); return true;`);
      const firstSeen = async (pg) => { await until(async () => !!(await pg.evaluate(() => window.__first)), 8000); return pg.evaluate(() => window.__first); };
      // Fixed: a link that names an item opened the right tab 60 ms after the page was drawn, so the old tab showed first
      await each("attorney: Home's \"Firm name\" draws \"Profile\" first", ABE, async (pg) => {
        await waitFor(pg, "Profile and verification");
        await $(pg, "#pf-tab-match").click();
        ok(await tabOn(pg, "pf-tab-match") === "true", "(Abe has \"Firm & verification\" open before going to Home)");
        await homeNav(pg).click();
        await waitFor(pg, "Complete your profile", 15000);
        await watchFirst(pg);
        await dela(pg).locator(".card", { hasText: "Complete your profile" }).last().getByRole("button", { name: /Firm name/ }).first().click();
        const f = await firstSeen(pg);
        const c = await cursorAt(pg, (x) => x.pf === "firm_name");
        ok(f && f.pub === "true" && f.match !== "true" && c.got, "attorney: Home's \"Firm name\" draws the page with \"Profile\" open from the start, not \"Firm & verification\" first: " + JSON.stringify([f, c.x]));
      });
      const backOld = await setSwitches({ profile_menu: "off", profile_header: "off", skills_layout: "off", profile_tabs: "off" });
      try {
        await each("older layout: Home's \"Summary\" draws \"Public profile\" first", JO, async (pg) => {
          await $(pg, "#pf-tab-match").waitFor({ timeout: 10000 });
          await $(pg, "#pf-tab-match").click();
          await homeNav(pg).click();
          await waitFor(pg, "Complete your profile", 15000);
          await watchFirst(pg);
          await dela(pg).locator(".card", { hasText: "Complete your profile" }).last().getByRole("button", { name: /Summary/ }).first().click();
          const f = await firstSeen(pg);
          ok(f && f.pub === "true" && f.match !== "true" && f.secs.join(",") === "pf-sec-summary", "older layout: after \"Matching & verification\", Home's \"Summary\" draws \"Public profile\" open from the start, at the Summary section: " + JSON.stringify(f));
        });
      } finally { await backOld(); }
      // With the menu: "Headline" draws Basics from the start, not "Work hours & agreement" first (tests review of a085fb7a)
      await each("menu: Home's \"Headline\" draws Basics first", JO, async (pg) => {
        await $(pg, "#pf-menu").waitFor({ timeout: 10000 });
        await focusAfter(pg, $(pg, "#pf-go-experience"));
        await homeNav(pg).click();
        await waitFor(pg, "Complete your profile", 15000);
        await watchFirst(pg);
        await dela(pg).locator(".card", { hasText: "Complete your profile" }).last().getByRole("button", { name: /Headline/ }).first().click();
        const f = await firstSeen(pg);
        ok(f && f.secs.join(",") === "pf-sec-basics", "with \"Experience\" open before, Home's \"Headline\" draws Basics from the start: " + JSON.stringify(f));
      });

      // Fixed: a link that names no item ("See all details in my profile") opened the section used last and lost the cursor
      // in a part that was not drawn
      const backNx = await setSwitches({ onboarding_nudges: "everyone" });
      try {
        await each("menu: \"See all details\" after \"Experience\"", JO, async (pg) => {
          await $(pg, "#pf-menu").waitFor({ timeout: 10000 });
          await focusAfter(pg, $(pg, "#pf-go-experience"));
          await homeNav(pg).click();
          await $(pg, "#home-next-all").waitFor({ timeout: 15000 });
          const word = (await $(pg, "#home-next-all").textContent()).trim();
          await $(pg, "#home-next-all").click();
          await $(pg, "#pf-menu").waitFor({ timeout: 10000 });
          const c = await cursorAt(pg, (x) => x.inBasics && x.pf === "headline");
          ok(c.got && await current(pg) === "basics" && await shown(pg, "#pf-sec-basics"), "with \"Experience\" open before, the card's \"" + word + "\" opens Basics with the cursor in its first box (Headline: the names are behind \"Edit name\"), not on \"Fill from listing\": " + JSON.stringify([await current(pg), c.x]));
        });
        const backOld2 = await setSwitches({ profile_menu: "off", profile_header: "off", skills_layout: "off", profile_tabs: "off" });
        try {
          await each("older layout: \"See all details\" after \"Work hours & agreement\"", JO, async (pg) => {
            await $(pg, "#pf-nav-work").waitFor({ timeout: 10000 });
            await $(pg, "#pf-nav-work").click();
            await homeNav(pg).click();
            await $(pg, "#home-next-all").waitFor({ timeout: 15000 });
            await $(pg, "#home-next-all").click();
            await $(pg, "#pf-sec-basics").waitFor({ timeout: 10000 });
            const c = await cursorAt(pg, (x) => x.inBasics && x.pf === "first_name");
            ok(c.got && await shown(pg, "#pf-sec-basics") && !(await shown(pg, "#pf-sec-work")), "older layout: with \"Work hours & agreement\" open before, \"See all details\" opens Basics with the cursor in First name: " + JSON.stringify(c.x));
          });
          // The next-step card's "Add it now", the Home link most members click today, puts the cursor in the item's own
          // box in the older layout too, also after "Preview profile" (tests review of 681e0877)
          await each("older layout: the next-step card's \"Add it now\" after \"Preview profile\"", JO, async (pg) => {
            const nx = (await sql(`select dela_next_thing(${PID(JO)}, 'freelancer') n`))[0].n;
            ok(nx && nx.kind === "field" && ["headline", "summary"].indexOf(nx.field) >= 0, "(Jo's next step is one of her missing items: " + JSON.stringify(nx && [nx.kind, nx.field, nx.button]) + ")");
            await $(pg, "#prof-live").waitFor({ timeout: 10000 });
            await $(pg, "#prof-live").click();
            await $(pg, "#tp-self-back").waitFor({ timeout: 10000 });
            await homeNav(pg).click();
            await $(pg, "#home-next-go").waitFor({ timeout: 15000 });
            await $(pg, "#home-next-go").click();
            const c = await cursorAt(pg, (x) => x.pf === nx.field);
            ok(c.got && await $(pg, "#tp-self-back").count() === 0, "older layout: after \"Preview profile\", the next-step card's \"" + nx.button + "\" opens the form with the cursor in the " + nx.field + " box: " + JSON.stringify(c.x));
          });
        } finally { await backOld2(); }
      } finally { await backNx(); }

      // Fixed: a required item the page has no box for (a later setting) put the cursor in the part used last; it opens
      // Basics, where the menu marks it
      try {
        await sql(`update settings set value = value || '["${NEW_KEY}"]'::jsonb where key = 'profile.required.freelancer';
          update member_profiles set missing = array_append(array_remove(missing, '${NEW_KEY}'), '${NEW_KEY}') where person_id = ${PID(JO)} and side = 'freelancer'; select dela_profile_refresh(${PID(JO)}, 'freelancer'); select 1`);
        await each("menu: Home's \"court admissions\" after \"Experience\"", JO, async (pg) => {
          await $(pg, "#pf-menu").waitFor({ timeout: 10000 });
          await focusAfter(pg, $(pg, "#pf-go-experience"));
          await fromHome(pg, /court admissions/);
          const c = await cursorAt(pg, (x) => x.inBasics);
          ok(c.got && await current(pg) === "basics", "with \"Experience\" open before, Home's \"court admissions\" (an item the page has no box for) opens Basics with the cursor in it: " + JSON.stringify([await current(pg), c.x]));
        });
        const backOld3 = await setSwitches({ profile_menu: "off", profile_header: "off", skills_layout: "off", profile_tabs: "off" });
        try {
          await each("older layout: Home's \"court admissions\" after \"Work hours & agreement\"", JO, async (pg) => {
            await $(pg, "#pf-nav-work").waitFor({ timeout: 10000 });
            await $(pg, "#pf-nav-work").click();
            await fromHome(pg, /court admissions/);
            const c = await cursorAt(pg, (x) => x.inBasics);
            ok(c.got && await shown(pg, "#pf-sec-basics"), "older layout: Home's \"court admissions\" opens Basics with the cursor in it: " + JSON.stringify(c.x));
          });
        } finally { await backOld3(); }
      } finally {
        await sql(`update settings set value = '${reqSetting[0].v.replace(/'/g, "''")}' where key = 'profile.required.freelancer';
          update member_profiles set missing = array_remove(missing, '${NEW_KEY}') where person_id = ${PID(JO)} and side = 'freelancer'; select dela_profile_refresh(${PID(JO)}, 'freelancer'); select 1`);
      }

      // Fixed: an attorney's "Tech tools you use" (when a setting makes it required) did nothing: its link named a part
      // that only freelancers have
      const reqAtt = await sql("select value::text v from settings where key = 'profile.required.attorney'");
      try {
        await sql(`update settings set value = value || '["software"]'::jsonb where key = 'profile.required.attorney';
          update member_profiles set missing = array_append(array_remove(missing, 'software'), 'software') where person_id = ${PID(ABE)} and side = 'attorney'; select dela_profile_refresh(${PID(ABE)}, 'attorney'); select 1`);
        await each("attorney: Home's \"Tech tools you use\"", ABE, async (pg) => {
          await waitFor(pg, "Profile and verification");
          await fromHome(pg, /Tech tools/);
          const c = await cursorAt(pg, (x) => x.pf === "software");
          ok(c.got && await tabOn(pg, "pf-tab-public") === "true", "attorney: Home's \"Tech tools you use\" opens \"Profile\" with the cursor in the tech tools: " + JSON.stringify(c.x));
        });
      } finally {
        if (reqAtt[0]) await sql(`update settings set value = '${reqAtt[0].v.replace(/'/g, "''")}' where key = 'profile.required.attorney';
          update member_profiles set missing = array_remove(missing, 'software') where person_id = ${PID(ABE)} and side = 'attorney'; select dela_profile_refresh(${PID(ABE)}, 'attorney'); select 1`);
      }

      // The readiness card's "Start the license check" puts the attorney's cursor in the first box of the license form, the
      // state, so Enter does not fold the form away (the "Add a license" heading had the cursor before the review of e4b19501)
      const backAv = await setSwitches({ attorney_verification: "everyone" });
      try {
        await each("attorney: \"Start the license check\"", ABE, async (pg) => {
          await waitFor(pg, "Profile and verification");
          await $(pg, "#pf-tab-match").click();
          await dela(pg).getByRole("button", { name: /^Start the license check/ }).click();
          const c = await cursorAt(pg, (x) => x.inVerify && x.tag === "SELECT");
          ok(c.got && await tabOn(pg, "pf-tab-match") === "true", "attorney: \"Start the license check\" puts the cursor in the license form's first box (the state), on \"Firm & verification\": " + JSON.stringify(c.x));
        });
      } finally { await backAv(); }

      // Fixed: Work's "Open my profile and availability" (and the other "Finish/Open my profile" buttons) showed the preview
      // when "Preview profile" was left open
      const backWork = await setSwitches({ flex_gigs: "everyone" });
      try {
        await each("Work's \"Open my profile and availability\" after \"Preview profile\"", JO, async (pg) => {
          await $(pg, "#prof-live").waitFor({ timeout: 10000 });
          await $(pg, "#prof-live").click();
          await $(pg, "#tp-self-back").waitFor({ timeout: 10000 });
          await $(pg, "nav.nl-side button.nl-item[data-tip='Work']").click();
          await dela(pg).getByRole("button", { name: "Open my profile and availability" }).click();
          await $(pg, "#sec-profile").waitFor({ timeout: 10000 });
          ok(await $(pg, "#tp-self-back").count() === 0 && await shown(pg, "#sec-profile"), "Work's \"Open my profile and availability\" opens the form, not the preview left open");
        });
      } finally { await backWork(); }

      // ---------- Third review of the focus fixes ----------
      // Fixed: the meeting time zone picked and not saved was lost when the page was drawn again after a save of the
      // profile, which the note asks the member to make. It stays until "Save availability"
      const joTz = async () => (await sql(`select body->>'timezone' tz from member_profiles where person_id = ${PID(JO)} and side = 'freelancer'`))[0].tz;
      // A day off two months ahead; the card takes any date and checks it only at "Save availability"
      const DAY_OFF = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
      for (const [lay, sw, goMeet] of [["menu", null, "#pf-go-meet"], ["older layout", { profile_menu: "off", profile_header: "off", skills_layout: "off", profile_tabs: "off" }, "#pf-tab-meet"]]) {
        const backLay = sw ? await setSwitches(sw) : async () => {};
        try {
          await each(lay + ": the meeting time zone picked stays when the profile is saved", JO, async (pg) => {
            await $(pg, goMeet).waitFor({ timeout: 10000 });
            await $(pg, goMeet).click();
            // AI review 114: the card's other changes are kept the same way: a meeting length (the first box, from the
            // setting's list), Monday's hours, and a day off added last with "Add day off" (the date box alone keeps nothing)
            let lenName = "", lenWas = null, offWas = "";
            await tzNote(pg, async () => {
              lenName = await sr(pg, `const b = r.querySelector("input[type=checkbox][aria-label$=' minutes']"); return b ? b.getAttribute("aria-label") : "";`);
              const lenBox = dela(pg).getByLabel(lenName, { exact: true });
              lenWas = await lenBox.isChecked();
              await lenBox.setChecked(!lenWas);
              await dela(pg).getByLabel("Monday from", { exact: true }).fill("10:30");
              await dela(pg).getByLabel("Pick a day off", { exact: true }).fill(DAY_OFF);
              await dela(pg).getByRole("button", { name: "Add day off" }).click();
              offWas = await dela(pg).getByLabel("Days off", { exact: true }).inputValue();
            });
            ok((await cursorAt(pg, (x) => x.id === "pf-tz")).got, "(" + lay + ": the note's link puts the cursor in the profile's \"Time zone\")");
            // The meeting card as drawn now; the one drawn after the save has no mark
            await sr(pg, `const t = r.querySelector("[aria-label='Time zone for meetings']"); if (t) t.__before = true; return true;`);
            await $(pg, "#pf-tz").selectOption("Eastern");
            await $(pg, "#sec-profile .pf-save button.blue").click();
            ok(await until(async () => (await joTz()) === "Eastern", 10000), "(" + lay + ": the profile is saved with Eastern)");
            ok(await until(() => sr(pg, `const t = r.querySelector("[aria-label='Time zone for meetings']"); return !!t && !t.__before;`), 10000), "(" + lay + ": the page is drawn again after the save)");
            await $(pg, goMeet).click();
            await waitFor(pg, "Your availability for meetings");
            const kept = await dela(pg).getByLabel("Time zone for meetings").inputValue();
            const note = await shown(pg, "#tz-differs");
            const line = await sr(pg, `const e = r.querySelector("#meet-unsaved"); return e ? e.textContent : null;`);
            ok(kept === "America/New_York" && !note && line === "Unsaved changes", lay + ": after the profile is saved with Eastern, the meeting time zone picked before (not saved) is still America/New_York, the note is gone, and the line by \"Save availability\" says \"Unsaved changes\": " + JSON.stringify([kept, note, line]));
            const more = await sr(pg, `const q = (l) => r.querySelector("[aria-label='" + l + "']"), b = q(${JSON.stringify(lenName)});
              return { len: b ? b.checked : null, mon: (q("Monday from") || {}).value, off: (q("Days off") || {}).value };`);
            ok(!!lenName && more.len === !lenWas && more.mon === "10:30" && offWas.indexOf(DAY_OFF) >= 0 && more.off === offWas,
              lay + ": the meeting length changed (" + lenName + "), Monday's hours from 10:30 and the day off added with \"Add day off\" (" + DAY_OFF + ") are kept too: " + JSON.stringify([lenWas, more, offWas]));
          });
        } finally {
          await sql(`update member_profiles set body = jsonb_set(body, '{timezone}', '"Central"') where person_id = ${PID(JO)} and side = 'freelancer'; select dela_profile_refresh(${PID(JO)}, 'freelancer'); select 1`);
          await backLay();
        }
      }
      // "Save availability" still saves, and a change made after it is kept the same way. Jo's meeting times are taken
      // away again afterwards, so the checks above find them never saved on the next run
      try { await each("menu: after \"Save availability\", a later change is kept too", JO, async (pg) => {
        await $(pg, "#pf-go-meet").waitFor({ timeout: 10000 });
        await $(pg, "#pf-go-meet").click();
        await waitFor(pg, "Your availability for meetings");
        const box = dela(pg).getByLabel("Time zone for meetings");
        await box.selectOption("America/Chicago");
        const meetLine = () => sr(pg, `const e = r.querySelector("#meet-unsaved"); return e ? e.textContent : null;`);
        ok(await meetLine() === "Unsaved changes", "a change on the meeting card says \"Unsaved changes\" by \"Save availability\"");
        await dela(pg).getByRole("button", { name: "Save availability" }).click();
        await waitFor(pg, "Availability saved");
        ok(await meetLine() === "", "once saved, the line by \"Save availability\" is empty: " + JSON.stringify(await meetLine()));
        ok(await until(async () => ((await sql(`select timezone from meeting_availability where person_id = ${PID(JO)}`))[0] || {}).timezone === "America/Chicago", 8000), "(the meeting time zone is saved as America/Chicago)");
        await box.selectOption("America/Denver");
        await sr(pg, `const t = r.querySelector("[aria-label='Time zone for meetings']"); if (t) t.__before = true; return true;`);
        // Any save of the profile draws the page again
        await $(pg, "#pf-go-basics").click();
        await $(pg, "#sec-profile .pf-save button.blue").click();
        ok(await until(() => sr(pg, `const t = r.querySelector("[aria-label='Time zone for meetings']"); return !!t && !t.__before;`), 10000), "(the page is drawn again after the save)");
        await $(pg, "#pf-go-meet").click();
        const v = await dela(pg).getByLabel("Time zone for meetings").inputValue();
        ok(v === "America/Denver", "a change made after \"Save availability\" is kept too (America/Denver): " + v);
      }); } finally { await sql(`delete from meeting_availability where person_id = ${PID(JO)}; select 1`); }

      // Fixed: Home's "Update my profile" (Quick actions) and the Meetings page's "Open my Profile" showed a preview left
      // open. The Meetings button opens the meeting card its words name
      await sql(`insert into home_layouts (person_id, side, widgets) values (${PID(JO)}, 'freelancer', '["attention", "quick"]') on conflict (person_id, side) do update set widgets = excluded.widgets; select 1`);
      try {
        await each("Home's \"Update my profile\" after \"Preview profile\"", JO, async (pg) => {
          await $(pg, "#prof-live").waitFor({ timeout: 10000 });
          await $(pg, "#prof-live").click();
          await $(pg, "#tp-self-back").waitFor({ timeout: 10000 });
          await homeNav(pg).click();
          const btn = $(pg, "[data-widget=quick]").getByRole("button", { name: "Update my profile" });
          await btn.waitFor({ timeout: 15000 });
          await btn.click();
          await $(pg, "#sec-profile").waitFor({ timeout: 10000 });
          ok(await $(pg, "#tp-self-back").count() === 0 && await shown(pg, "#sec-profile"), "after \"Preview profile\", Home's \"Update my profile\" opens the form, not the preview");
        });
      } finally { await sql(`delete from home_layouts where person_id = ${PID(JO)} and side = 'freelancer'; select 1`); }
      for (const [lay, sw] of [["menu", null], ["older layout", { profile_menu: "off", profile_header: "off", skills_layout: "off", profile_tabs: "off" }]]) {
        const backLay = sw ? await setSwitches(sw) : async () => {};
        try {
          await each(lay + ": Meetings' \"Open my Profile\" after \"Preview profile\"", JO, async (pg) => {
            await $(pg, "#prof-live").waitFor({ timeout: 10000 });
            await $(pg, "#prof-live").click();
            await $(pg, "#tp-self-back").waitFor({ timeout: 10000 });
            await $(pg, "nav.nl-side button.nl-item[data-tip='Meetings']").click();
            const btn = $(pg, "#meetings-none").getByRole("button", { name: "Open my Profile" });
            await btn.waitFor({ timeout: 15000 });
            await btn.click();
            // The meeting card's part is the one shown, so the form itself is drawn but not shown
            await $(pg, "#pf-panel-meet").waitFor({ timeout: 10000 });
            const at = sw ? await tabOn(pg, "pf-tab-meet") : await current(pg);
            ok(await $(pg, "#tp-self-back").count() === 0 && at === (sw ? "true" : "meet") && await shown(pg, "#pf-panel-meet"),
              lay + ": after \"Preview profile\", the Meetings page's \"Open my Profile\" opens the form at the meeting card it names, not the preview: " + JSON.stringify([await $(pg, "#tp-self-back").count(), at]));
          });
        } finally { await backLay(); }
      }

      // Fixed: an attorney's Home "Verify license" put the cursor on "Add a license", so Enter folded the license form away
      const backAv2 = await setSwitches({ attorney_verification: "everyone" });
      try {
        await each("attorney: Home's \"Verify license\"", ABE, async (pg) => {
          await waitFor(pg, "Profile and verification");
          await homeNav(pg).click();
          const btn = dela(pg).getByRole("button", { name: /^Verify license/ }).first();
          await btn.waitFor({ timeout: 15000 });
          await btn.click();
          const c = await cursorAt(pg, (x) => x.inVerify && x.tag === "SELECT");
          ok(c.got && await tabOn(pg, "pf-tab-match") === "true", "attorney: Home's \"Verify license\" puts the cursor in the license form's first box (the state), not on \"Add a license\": " + JSON.stringify(c.x));
        });
      } finally { await backAv2(); }

      // ---------- AI review 114 (its Tests section) ----------
      // Each button that closes a preview left open has a check of its own: "Preview profile", then the page with the
      // button, then the button: the form opens, not the preview. The older attorney Home's "Set up your profile and
      // verification" has none: an attorney has no "Preview profile". Gil is new, and Home takes him to "Get started".
      const GIL = 12809;
      const BODY_GIL = Object.assign({}, BODY_JO, { first_name: "Gil", last_name: "Guide", linkedin: "https://www.linkedin.com/in/gil-guide" });
      await sql(`insert into people (bd_member_id, display_name, email) values (${GIL}, 'Gil Guide', 'gil@login.invalid') on conflict do nothing;
        select dela_ensure_side(${PID(GIL)}, 'freelancer', 'fl_pro', 'staff_grant');
        insert into member_profiles (person_id, side, body, missing, score, availability, availability_confirmed_at) values (${PID(GIL)}, 'freelancer', '${JSON.stringify(BODY_GIL)}', '{headline,summary}', 0, 'available', null)
          on conflict (person_id, side) do update set body = excluded.body, missing = excluded.missing, availability = 'available', availability_confirmed_at = null;
        delete from start_progress where person_id = ${PID(GIL)};
        select dela_profile_refresh(${PID(GIL)}, 'freelancer');
        insert into access_list (bd_member_id, channel) select ${GIL}, 'access' where not exists (select 1 from access_list a where a.bd_member_id = ${GIL} and a.channel = 'access' and a.revoked_at is null); select 1`);
      const preview = async (pg) => {
        await $(pg, "#prof-live").waitFor({ timeout: 10000 });
        await $(pg, "#prof-live").click();
        await $(pg, "#tp-self-back").waitFor({ timeout: 10000 });
      };
      // The form is shown (with the menu, or the form itself), and the preview's "← Back to the profile form" is not there
      const formShown = async (pg) => {
        const form = async () => (await shown(pg, "#sec-profile")) || (await shown(pg, "#pf-menu"));
        await until(form, 10000);
        return { form: await form(), preview: await $(pg, "#tp-self-back").count() };
      };
      const formOk = (f) => f.form && f.preview === 0;
      const startFresh = () => sql(`delete from start_progress where person_id = ${PID(GIL)}; select 1`);
      // Get started (switch guided_onboarding): Home takes a new freelancer whose profile is not finished there, once a visit
      const backStart = await setSwitches({ guided_onboarding: "everyone" });
      try {
        await startFresh();
        await each("Get started's \"I will fill in my profile myself\" after \"Preview profile\"", GIL, async (pg) => {
          await preview(pg);
          await homeNav(pg).click();
          await $(pg, "#st-own").waitFor({ timeout: 15000 });
          await $(pg, "#st-own").click();
          const f = await formShown(pg);
          ok(formOk(f), "after \"Preview profile\", Get started's \"I will fill in my profile myself\" opens the form, not the preview: " + JSON.stringify(f));
        });
        // The path is finished after this page opened (in another tab, say), so Home still takes Gil to Get started,
        // which shows its last screen
        await startFresh();
        await each("the last screen of Get started: \"Finish my profile\" after \"Preview profile\"", GIL, async (pg) => {
          await preview(pg);
          await sql(`insert into start_progress (person_id, side, step, max_step, done_at) values (${PID(GIL)}, 'freelancer', 5, 5, now())
            on conflict (person_id, side) do update set step = 5, max_step = 5, done_at = now(), dismissed_at = null; select 1`);
          await homeNav(pg).click();
          const btn = $(pg, "#st-see-profile");
          await btn.waitFor({ timeout: 15000 });
          const word = (await btn.textContent()).trim();
          await btn.click();
          const f = await formShown(pg);
          ok(formOk(f), "after \"Preview profile\", \"" + word + "\" on the last screen of Get started opens the form, not the preview: " + JSON.stringify(f));
        });
        // Get started cannot be read (its request fails): it says so and offers "Open my Profile"
        await startFresh();
        await each("Get started's \"Open my Profile\" after a problem, after \"Preview profile\"", GIL, async (pg) => {
          await preview(pg);
          await homeNav(pg).click();
          const btn = $(pg, "#start").getByRole("button", { name: "Open my Profile" });
          await btn.waitFor({ timeout: 15000 });
          ok(await shown(pg, "#st-failed"), "(Get started says it could not open)");
          await btn.click();
          const f = await formShown(pg);
          ok(formOk(f), "after \"Preview profile\", Get started's \"Open my Profile\" (when it could not open) opens the form, not the preview: " + JSON.stringify(f));
        }, { before: (pg) => pg.route((u) => u.pathname.endsWith("/api/start"), (route) => route.request().method() === "GET"
          ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ ok: false, error: "server_error" }) }) : route.continue()) });
      } finally { await backStart(); await startFresh(); }
      // The older Home (new_layout off): "Your match checklist" says "Finish your profile" while the profile is not finished
      const backOldHome = await setSwitches({ new_layout: "off" });
      try {
        await each("older Home's \"Finish your profile\" after \"Preview profile\"", JO, async (pg) => {
          await preview(pg);
          await $(pg, "nav.nav").getByRole("button", { name: "Home", exact: true }).click();
          const btn = dela(pg).locator(".card", { hasText: "Your match checklist" }).getByRole("button", { name: "Finish your profile" });
          await btn.waitFor({ timeout: 15000 });
          await btn.click();
          const f = await formShown(pg);
          ok(formOk(f), "older Home: after \"Preview profile\", \"Finish your profile\" in \"Your match checklist\" opens the form, not the preview: " + JSON.stringify(f));
        });
      } finally { await backOldHome(); }
      await each("Settings' \"Open your profile\" after \"Preview profile\"", JO, async (pg) => {
        await preview(pg);
        await $(pg, "nav.nl-side button.nl-item[data-tip='Settings']").click();
        const btn = dela(pg).locator(".card", { hasText: "What Dela AI knows about you" }).getByRole("button", { name: "Open your profile" });
        await btn.waitFor({ timeout: 15000 });
        await btn.click();
        const f = await formShown(pg);
        ok(formOk(f), "after \"Preview profile\", Settings' \"Open your profile\" (in \"What Dela AI knows about you\") opens the form, not the preview: " + JSON.stringify(f));
      });

      // The meeting card's changes not saved belong to one person and one side. An attorney has no meeting card, so the
      // check is that another person in the same page does not get them: the page reads who is signed in again (the
      // Notifications panel's "Mark all read" does that) and the answer names Nell. The page never changes person by
      // itself (another account signing in stops it), so the answer is changed here. Jo's notifications that were not
      // read are marked not read again afterwards.
      const unsavedLine = (pg) => sr(pg, `const e = r.querySelector("#meet-unsaved"); return e ? e.textContent : null;`);
      const markCard = (pg) => sr(pg, `const t = r.querySelector("[aria-label='Time zone for meetings']"); if (t) t.__before = true; return !!t;`);
      const cardAgain = (pg) => until(() => sr(pg, `const t = r.querySelector("[aria-label='Time zone for meetings']"); return !!t && !t.__before;`), 10000);
      const firstLength = (pg) => sr(pg, `const b = r.querySelector("input[type=checkbox][aria-label$=' minutes']"); return b ? b.getAttribute("aria-label") : "";`);
      const nell = (await sql(`select id from people where bd_member_id = ${FL2}`))[0].id;
      const joUnread = (await sql(`select id from notifications where person_id = ${PID(JO)} and channel = 'in_app' and read_at is null`)).map((x) => `'${x.id}'`);
      let asNell = false, nellReads = 0;
      try {
        await each("menu: another person in the same page does not get the meeting card's changes", JO, async (pg) => {
          await $(pg, "#pf-go-meet").waitFor({ timeout: 10000 });
          await $(pg, "#pf-go-meet").click();
          await waitFor(pg, "Your availability for meetings");
          const tzBox = dela(pg).getByLabel("Time zone for meetings");
          // Saved times first (America/Chicago), then a change not saved (New York)
          await tzBox.selectOption("America/Chicago");
          await dela(pg).getByRole("button", { name: "Save availability" }).click();
          await waitFor(pg, "Availability saved");
          await tzBox.selectOption("America/New_York");
          ok(await unsavedLine(pg) === "Unsaved changes", "(Jo's meeting time zone is changed to New York, not saved)");
          asNell = true;
          await markCard(pg);
          await $(pg, "button.bell[aria-label^='Notifications']").click();
          await dela(pg).getByRole("button", { name: "Mark all read" }).click();
          ok(await cardAgain(pg) && nellReads > 0, "(the page read who is signed in again, the answer named Nell, and it drew the Profile again)");
          const v = await tzBox.inputValue(), line = await unsavedLine(pg);
          ok(v === "America/Chicago" && line === "", "another person in the same page (Nell) sees the saved meeting time zone (America/Chicago), not Jo's change to New York, and no \"Unsaved changes\": " + JSON.stringify([v, line]));
        }, { meEdit: (me) => { if (asNell && me.person) { me.person.id = nell; me.person.name = "Nell Next"; nellReads++; } } });
      } finally {
        asNell = false;
        await sql(`delete from meeting_availability where person_id = ${PID(JO)};` + (joUnread.length ? ` update notifications set read_at = null where id in (${joUnread.join(", ")});` : "") + " select 1");
      }

      // A failed "Save availability" (answered with a server error here) keeps the changes and "Unsaved changes", also
      // when the page is drawn again after it; nothing is saved
      let availPosts = 0;
      await each("menu: a failed \"Save availability\" keeps the changes", JO, async (pg) => {
        await $(pg, "#pf-go-meet").waitFor({ timeout: 10000 });
        await $(pg, "#pf-go-meet").click();
        await waitFor(pg, "Your availability for meetings");
        await dela(pg).getByLabel("Time zone for meetings").selectOption("America/Denver");
        const lenName = await firstLength(pg);
        const lenBox = dela(pg).getByLabel(lenName, { exact: true });
        const lenWas = await lenBox.isChecked();
        await lenBox.setChecked(!lenWas);
        await dela(pg).getByRole("button", { name: "Save availability" }).click();
        ok(await until(async () => availPosts > 0 && await shown(pg, ".toast.bad"), 8000), "(the save was sent, answered with an error, and the page says it did not work)");
        const read = () => sr(pg, `const q = (l) => r.querySelector("[aria-label='" + l + "']"), b = q(${JSON.stringify(lenName)}), e = r.querySelector("#meet-unsaved");
          return { tz: (q("Time zone for meetings") || {}).value, len: b ? b.checked : null, line: e ? e.textContent : null };`);
        let x = await read();
        const none = (await sql(`select count(*)::int c from meeting_availability where person_id = ${PID(JO)}`))[0].c === 0;
        ok(x.tz === "America/Denver" && x.len === !lenWas && x.line === "Unsaved changes" && none,
          "after a failed \"Save availability\", the time zone and the meeting length changed (" + lenName + ") are still there, the line says \"Unsaved changes\", and nothing was saved: " + JSON.stringify([x, none]));
        // The page drawn again (a save of the profile): the changes are still kept
        await markCard(pg);
        await $(pg, "#pf-go-basics").click();
        await $(pg, "#sec-profile .pf-save button.blue").click();
        ok(await cardAgain(pg), "(the page is drawn again after the save of the profile)");
        await $(pg, "#pf-go-meet").click();
        x = await read();
        ok(x.tz === "America/Denver" && x.len === !lenWas && x.line === "Unsaved changes", "after the failed save, the changes and \"Unsaved changes\" stay when the page is drawn again: " + JSON.stringify(x));
      }, { before: (pg) => pg.route((u) => u.pathname.endsWith("/api/availability"), (route) => {
        if (route.request().method() !== "POST") return route.continue();
        availPosts++;
        return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ ok: false, error: "server_error" }) });
      }) });

      // An attorney with Talent off: the Meetings page offers "Open my Profile", which names the meeting card. An
      // attorney's Profile has none, so it opens at its first part, "Firm & verification". The page opens on Meetings
      const backTalent = await setSwitches({ talent_search: "off" });
      try {
        await each("attorney: Meetings' \"Open my Profile\" with Talent off", ABE, async (pg) => {
          const btn = $(pg, "#meetings-none").getByRole("button", { name: "Open my Profile" });
          await btn.waitFor({ timeout: 15000 });
          await btn.click();
          const at = await until(async () => (await tabOn(pg, "pf-tab-match")) === "true" && await shown(pg, "#pf-panel-match"), 10000);
          ok(at && await $(pg, "#tp-self-back").count() === 0, "attorney, Talent off: the Meetings page's \"Open my Profile\" opens the Profile at its first part, \"Firm & verification\" (an attorney has no meeting card): " + JSON.stringify([await tabOn(pg, "pf-tab-match"), await shown(pg, "#pf-panel-match")]));
        }, { tab: "meetings" });
      } finally { await backTalent(); }
    } finally { await backJump(); }

    // ---------- Help Center on: one Help, and it opens the guide for the page ----------
    await sql("update feature_switches set state = 'everyone' where key = 'help_center'; select 1");
    // AI review 112, gap 5: "Help" opens the guide that the list of guides for each page (GET /api/help/screens) names for
    // the Profile. The check waits for that list, so the normal way and the fallback are told apart.
    // AI review 114: no fixed wait. The page is drawn again once the list names a guide for it (hcLoadScreens), so the
    // list's answer is held until the page is drawn and its "Help" is marked; a "Help" without the mark is the page drawn
    // with the list. holdList(answer): the answer given (or the server's own), let go by release()
    const isList = (u) => u.pathname.endsWith("/api/help/screens");
    const holdList = (answer) => {
      const l = { hits: 0, body: null };
      const held = new Promise((res) => { l.release = res; });
      l.before = (pg) => pg.route(isList, async (route) => {
        l.hits++;
        const body = answer ? JSON.stringify(answer) : await (await route.fetch()).text();
        l.body = JSON.parse(body);
        await held;
        await route.fulfill({ status: 200, contentType: "application/json", body });
      });
      return l;
    };
    const markHelp = (pg) => sr(pg, `const b = r.querySelector("#pfb-help"); if (b) b.__old = true; return !!b;`);
    const helpAgain = (pg) => until(() => sr(pg, `const b = r.querySelector("#pfb-help"); return !!b && !b.__old;`), 8000);
    let list = holdList(null);
    s = await open(browser, FL, { before: list.before });
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    ok(await until(async () => list.body !== null, 8000), "(the page read the list of guides for each page)");
    const pageGuides = (list.body && list.body.screens) || {};
    ok(pageGuides.profile === "profile-status-banner", "(the list names \"profile-status-banner\" for the Profile, the first of its two guides in their order: " + JSON.stringify(pageGuides.profile) + ")");
    ok(await markHelp(p), "(the Profile has its \"Help\" before the list comes)");
    list.release();
    ok(await helpAgain(p), "(the page is drawn again with the list)");
    ok(await $(p, "#pfb-help").count() === 1 && await $(p, "#hc-learn").count() === 0, "one Help on the page: the header's \"Help\", no \"Learn more about this page\"");
    await $(p, "#pfb-help").click();
    await $(p, "aside.hc-panel #hc-title").waitFor({ timeout: 8000 }).catch(() => {});
    let hp = await helpPanel(p);
    ok(hp && hp.title === "Your Profile status banner" && hp.title === await guideTitle(pageGuides.profile) && await $(p, "#pf-menu").count() === 1,
      "\"Help\" opens \"Your Profile status banner\" in the panel beside the page, and the menu stays: " + JSON.stringify(hp));
    ok(hp && hp.role === "dialog" && hp.label === "Help for this page" && hp.focused, "the panel is named \"Help for this page\" and the guide's title gets the focus: " + JSON.stringify(hp));
    await $(p, "#hc-close").click();
    ok(await $(p, "aside.hc-panel").count() === 0 && (await activeInfo(p)).id === "pfb-help", "\"Close\" closes the panel and the focus goes back to \"Help\"");
    await s.ctx.close();
    // When the list names the other Profile guide, "Help" opens that one: the list chooses, not the fallback
    list = holdList({ ok: true, on: true, screens: { profile: "profile-menu" } });
    s = await open(browser, FL, { before: list.before });
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    await until(async () => list.hits > 0, 8000);
    await markHelp(p);
    list.release();
    ok(await helpAgain(p), "(the page is drawn again with the list naming \"profile-menu\")");
    await $(p, "#pfb-help").click();
    await $(p, "aside.hc-panel #hc-title").waitFor({ timeout: 8000 }).catch(() => {});
    hp = await helpPanel(p);
    ok(list.hits > 0 && hp && hp.title === "Find your way around your Profile" && hp.title === await guideTitle("profile-menu"), "with the list naming \"profile-menu\" for the Profile, \"Help\" opens \"Find your way around your Profile\": " + JSON.stringify(hp));
    await s.ctx.close();
    // The list cannot be read (its request fails): "Help" still opens the Profile's guide, "profile-status-banner". The
    // page changes nothing when it fails, so the check waits only until the request has failed
    let blocked = 0, failedList = 0;
    s = await open(browser, FL, { before: (pg) => { pg.on("requestfailed", (rq) => { if (isList(new URL(rq.url()))) failedList++; }); return pg.route(isList, (route) => { blocked++; route.abort(); }); } });
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    ok(await until(async () => blocked > 0 && failedList > 0, 8000), "(the request for the list failed)");
    await $(p, "#pfb-help").click();
    await $(p, "aside.hc-panel #hc-title").waitFor({ timeout: 8000 }).catch(() => {});
    hp = await helpPanel(p);
    ok(blocked > 0 && hp && hp.title === "Your Profile status banner" && hp.title === await guideTitle("profile-status-banner") && await $(p, "#pf-menu").count() === 1,
      "with the list blocked, \"Help\" still opens \"Your Profile status banner\" beside the page: " + JSON.stringify([blocked, hp]));
    await s.ctx.close();

    console.log("\n" + passed + " checks passed");
    if (failed.length) throw new Error(failed.length + " checks failed:\n- " + failed.join("\n- "));
  } finally {
    // Leave the switches as the earlier suites had them, for the suites after this one
    for (const r of before) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    if (liSetting[0]) await sql(`update settings set value = '${liSetting[0].v.replace(/'/g, "''")}' where key = 'verify.freelancer_linkedin'; select 1`).catch(() => {});
    if (reqSetting[0]) await sql(`update settings set value = '${reqSetting[0].v.replace(/'/g, "''")}' where key = 'profile.required.freelancer'; select 1`).catch(() => {});
    if (reqAttSetting[0]) await sql(`update settings set value = '${reqAttSetting[0].v.replace(/'/g, "''")}' where key = 'profile.required.attorney'; select 1`).catch(() => {});
    // Also when the run stopped early: Jo (12807) and Abe (12808) as the focus checks found them (tests review of a085fb7a)
    await sql(`update member_profiles set missing = array_remove(missing, '${NEW_KEY}'), body = jsonb_set(body, '{timezone}', '"Central"') where person_id = ${PID(12807)} and side = 'freelancer';
      update member_profiles set missing = array_remove(missing, 'software') where person_id = ${PID(12808)} and side = 'attorney';
      delete from home_layouts where person_id = ${PID(12807)} and side = 'freelancer'; delete from meeting_availability where person_id = ${PID(12807)};
      select dela_profile_refresh(${PID(12807)}, 'freelancer'); select dela_profile_refresh(${PID(12808)}, 'attorney'); select 1`).catch(() => {});
    // Also when the run stopped early: Gil (12809) has not started, finished or put away Get started (AI review 114)
    await sql(`delete from start_progress where person_id = ${PID(12809)}; select 1`).catch(() => {});
    // Also when the run stopped early: Nell is not match-ready and Lena's license is not waiting for the Lawfecta Team
    await sql(`update linkedin_checks set status = 'withdrawn' where person_id = ${PID(FL2)} and status <> 'withdrawn';
      update member_profiles set availability_confirmed_at = null, missing = array_remove(missing, '${NEW_KEY}') where person_id = ${PID(FL2)} and side = 'freelancer';
      update licenses set status = 'withdrawn' where person_id = ${PID(ATT2)} and request_id = 'menu-112';
      select dela_profile_refresh(${PID(FL2)}, 'freelancer'); select dela_profile_refresh(${PID(ATT2)}, 'attorney'); select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
