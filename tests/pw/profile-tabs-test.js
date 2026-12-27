// Browser test of step 129 (Stacey 2026-12-14): the freelancer and agency Profile page has its own tabs for Services,
// Articles, Promotions and Reviews next to "Meeting schedule", in place of cards at the bottom of Public profile.
// "Your services" (the services with prices) is on the Services tab with its own "Save services" button, which saves the
// whole profile. The left menu item "Services & skills" is now "Skills & tools", and "Profile documents" is the last
// menu item, after "Contact details"; it shows the upload box and hides the form's Save row. The attorney page is unchanged.
// The new layout is behind the switch profile_tabs (migration 0500, off by default); off keeps the older layout, which
// the older tests (profiles-test.js, articles-card-test.js, promotions-card-test.js) still check. The end checks it once.
// Runs without localStorage dela_pf_all, so one tab and one section show at a time, as members see them.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/profile-tabs-test.js
const { chromium } = require("playwright");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }

async function open(browser, uid, plan, query) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.removeItem("dela_pf_all"); localStorage.removeItem("dela_eg_all"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://www.lawfecta.co/**", (r) => r.fulfill({ status: 404, body: "" }));
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${plan}` + (query ? "&" + query : ""));
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(250); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(-1500));
}
const dela = (page) => page.locator(".dela-host");
const label = (page, name) => dela(page).getByLabel(name, { exact: true });
// Runs in the page: r is the shadow root of the app
const sr = (page, body) => page.evaluate(new Function("const r = document.querySelector('.dela-host').shadowRoot; " + body));
const inside = (page, outer, inner) => sr(page, `return !!r.querySelector(${JSON.stringify(outer + " " + inner)});`);
const shown = (page, sel) => sr(page, `const e = r.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";`);
const tabs = (page) => sr(page, "return [...r.querySelectorAll('.pf-tabs [role=tab]')].map((b) => b.id + '=' + b.textContent.trim());");
const navItems = (page) => sr(page, "return [...r.querySelectorAll('.pf-nav button')].map((b) => b.id + '=' + b.textContent.trim());");
const selected = (page) => sr(page, "const b = r.querySelector('.pf-tabs [role=tab][aria-selected=true]'); return b ? b.id : '';");
async function pickTab(page, key) { await dela(page).locator("#pf-tab-" + key).click(); await page.waitForTimeout(100); }
async function profileOf(bd) { return (await sql(`select m.body from member_profiles m join people x on x.id = m.person_id where x.bd_member_id = ${bd} and m.side = 'freelancer'`))[0].body; }

const FL = 12701, AG = 12702, ATT = 12703, FL2 = 12704, PRE = 12705;
const SWITCHES = ["profile_tabs", "profiles", "community", "fl_promotions", "profile_documents", "file_uploads", "meetings", "reviews", "agency_team"];
// Every other switch this test changes, so the finally block always puts them back for the browser tests that run after it
const ALSO = ["article_editor", "new_layout", "guided_onboarding", "onboarding_nudges", "ai_generation", "fl_ask_page"];
// Waits until the database shows what a click saved, instead of a fixed wait
async function until(fn, ms = 10000) { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; }

(async () => {
  const browser = await chromium.launch();
  const before = await sql(`select key, state from feature_switches where key in (${SWITCHES.concat(ALSO).map((k) => `'${k}'`).join(", ")})`);
  try {
    await sql(`update feature_switches set state = 'everyone' where key in (${SWITCHES.map((k) => `'${k}'`).join(", ")}); update feature_switches set state = 'off' where key = 'article_editor';
      insert into people (bd_member_id, display_name, email) values (${FL}, 'Tia Tabs', 'tia@login.invalid'), (${AG}, 'Abby Agency', 'abby@login.invalid'), (${ATT}, 'Theo Tabs', 'theo@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${AG}), 'freelancer', 'fl_business', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_plus', 'staff_grant');
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Tia","last_name":"Tabs","headline":"Old headline"}', '{}', 0 from people where bd_member_id = ${FL} on conflict (person_id, side) do update set body = excluded.body;
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"Abby","last_name":"Agency","headline":"Agency headline","firm_name":"Abby Support Group"}', '{}', 0, now() from people where bd_member_id = ${AG} on conflict do nothing;
      select dela_profile_refresh((select id from people where bd_member_id = ${FL}), 'freelancer');
      select dela_profile_refresh((select id from people where bd_member_id = ${AG}), 'freelancer');
      insert into access_list (bd_member_id, channel) values (${FL}, 'access'), (${AG}, 'access'), (${ATT}, 'access') on conflict do nothing; select 1`);
    // A Free freelancer with no services yet (Home, then the services limit), and one whose claimed listing came with
    // a promotion and an article the Lawfecta Team prepared (claims and claim_prepared, read by dela_claim_posts_of)
    await sql(`insert into people (bd_member_id, display_name, email) values (${FL2}, 'Fern Free', 'fern2@login.invalid'), (${PRE}, 'Pru Prepared', 'pru@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${FL2}), 'freelancer', 'fl_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${PRE}), 'freelancer', 'fl_pro', 'staff_grant');
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Fern","last_name":"Free","headline":"Free headline"}', '{services}', 90 from people where bd_member_id = ${FL2} on conflict (person_id, side) do update set body = excluded.body, missing = excluded.missing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Pru","last_name":"Prepared","headline":"Prepared headline"}', '{}', 0 from people where bd_member_id = ${PRE} on conflict (person_id, side) do update set body = excluded.body;
      select dela_profile_refresh((select id from people where bd_member_id = ${FL2}), 'freelancer');
      select dela_profile_refresh((select id from people where bd_member_id = ${PRE}), 'freelancer');
      insert into access_list (bd_member_id, channel) values (${FL2}, 'access'), (${PRE}, 'access') on conflict do nothing;
      insert into claims (bd_member_id, person_id, kind, side, via, request_id, free_plan) select ${PRE}, id, 'freelancer', 'freelancer', 'link', 'tabs-prep', 'fl_free' from people where bd_member_id = ${PRE} and not exists (select 1 from claims where bd_member_id = ${PRE});
      insert into claim_prepared (bd_member_id, body, status, approved_at) values (${PRE}, '{"promotions":[{"title":"Prepared promotion title","text":"Ten percent off a first chronology.","code":"FIRST10"}],"articles":[{"title":"Prepared article title","text":"How I keep a discovery calendar."}]}', 'approved', now())
        on conflict (bd_member_id) do update set body = excluded.body, status = 'approved'; select 1`);

    // ---------- A Pro freelancer: the tabs, in order ----------
    let s = await open(browser, FL, "", "tab=profile");
    let p = s.page;
    let t = await waitFor(p, "PROFILE SECTIONS");
    const want = "pf-tab-public=Public profile|pf-tab-match=Matching & verification|pf-tab-meet=Meeting schedule|pf-tab-services=Services|pf-tab-articles=Articles|pf-tab-promotions=Promotions|pf-tab-reviews=Reviews";
    let tb = (await tabs(p)).join("|");
    ok(tb === want, "the freelancer tabs, in order: " + tb);
    ok(await selected(p) === "pf-tab-public", "Public profile is the tab that opens first");
    ok(await sr(p, "return [...r.querySelectorAll('.pf-tabs [role=tab]')].every((b) => r.getElementById(b.getAttribute('aria-controls')))"), "each tab names its panel, pf-panel-<key>");

    // ---------- Each card is in its own tab, and none of them on Public profile ----------
    ok(await inside(p, "#pf-panel-articles", "#sec-articles") && !(await inside(p, "#pf-panel-public", "#sec-articles")), "Your articles (#sec-articles) is on the Articles tab, not on Public profile");
    ok(await inside(p, "#pf-panel-promotions", "#sec-promotions") && !(await inside(p, "#pf-panel-public", "#sec-promotions")), "Your promotions (#sec-promotions) is on the Promotions tab, not on Public profile");
    ok(await inside(p, "#pf-panel-services", "#pf-svc") && !(await inside(p, "#pf-panel-public", "#pf-svc")), "Your services (#pf-svc) is on the Services tab");
    ok(!(await inside(p, "#pf-panel-public", "#sec-prepared")), "nothing prepared: no Prepared for your listing card on Public profile");
    ok(!t.includes("Your articles") && !t.includes("Your promotions") && !t.includes("Your services") && !t.includes("Your reviews"), "Public profile shows none of the four cards");
    await pickTab(p, "articles");
    t = await waitFor(p, "Your articles");
    ok(await selected(p) === "pf-tab-articles" && !t.includes("PROFILE SECTIONS") && !t.includes("Your promotions"), "the Articles tab shows the articles card and not the form or the promotions");
    await pickTab(p, "promotions");
    t = await waitFor(p, "Your promotions");
    ok(!t.includes("Your articles") && !t.includes("PROFILE SECTIONS"), "the Promotions tab shows the promotions card only");
    await pickTab(p, "reviews");
    t = await waitFor(p, "Your reviews");
    ok(await inside(p, "#pf-panel-reviews", ".card") && await sr(p, "return [...r.querySelectorAll('#pf-panel-reviews h2')].some((x) => x.textContent === 'Your reviews') && ![...r.querySelectorAll('#pf-panel-public h2, #pf-panel-match h2')].some((x) => x.textContent === 'Your reviews')"), "Your reviews is on the Reviews tab, not on Public profile or Matching & verification");
    await pickTab(p, "meet");
    t = await text(p);
    ok(!t.includes("Your reviews") && !t.includes("Your services"), "the Meeting schedule tab keeps its own card only");
    await dela(p).locator("#pf-tab-meet").press("ArrowRight");
    ok(await selected(p) === "pf-tab-services", "the arrow keys reach the new tabs: Meeting schedule, then Services");
    await dela(p).locator("#pf-tab-services").press("End");
    ok(await selected(p) === "pf-tab-reviews", "End goes to the last tab, Reviews");

    // ---------- The left menu: "Skills & tools", and "Profile documents" last, after Contact details ----------
    await pickTab(p, "public");
    let nav = await navItems(p);
    ok(nav[nav.length - 1] === "pf-nav-docs=Profile documents" && nav[nav.length - 2].startsWith("pf-nav-contact="), "Profile documents is the last menu item, right after Contact details: " + nav.join(" | "));
    ok(nav.includes("pf-nav-services=Skills & tools") && !nav.some((x) => x.includes("Services & skills")), "the menu says \"Skills & tools\", not \"Services & skills\"");
    ok(!(await sr(p, "return !!r.querySelector('#pf-nav-articles, #pf-nav-promotions')")), "with the tabs on, the menu has no Articles or Promotions jump (step 112c): they are tabs");
    await dela(p).locator("#pf-nav-services").click();
    ok(await shown(p, "#pf-sec-services") && !(await inside(p, "#pf-sec-services", "[aria-label='Service 1 name']")) && await sr(p, "return ![...r.querySelectorAll('#pf-sec-services button')].some((b) => b.textContent === 'Add a service')"), "Skills & tools has no services editor any more");
    ok(await label(p, "Task skills").isVisible(), "Skills & tools still has the skills");
    await dela(p).locator("#pf-nav-contact").click();
    ok((await dela(p).locator("#pf-next").innerText()) === "Next: Profile documents →", "the foot of Contact details names Profile documents as the next section");
    await dela(p).locator("#pf-nav-docs").click();
    t = await text(p);
    ok(await shown(p, "#pf-sec-docs") && await inside(p, "#pf-sec-docs", "#sec-docs") && await shown(p, "#dela-doc-tick") && t.includes("Upload a document"), "Profile documents shows the upload box with its tick box and Upload a document");
    ok((await dela(p).locator("#pf-nav-docs").getAttribute("aria-current")) === "true" && !(await shown(p, "#pf-sec-basics")), "the section is marked in the menu and shows on its own");
    ok(!(await shown(p, ".pf-foot")) && !(await sr(p, "return [...r.querySelectorAll('#sec-profile button')].some((b) => b.textContent.startsWith('Save') && b.getClientRects().length > 0 && !b.closest('#sec-docs'))")), "the form's Save row is hidden while Profile documents shows");
    ok(!(await shown(p, "#pf-next")), "and there is no Next after the last section");
    await dela(p).locator("#pf-nav-basics").click();
    ok(await shown(p, ".pf-foot") && !(await shown(p, "#sec-docs")), "back on Basics the Save row is there again and the documents are not");
    ok(await sr(p, "return [...r.querySelectorAll('button')].filter((b) => b.textContent.trim() === 'Upload a document').length") === 1, "one Upload a document button on the page (the old card at the bottom of Public profile is gone)");

    // ---------- Services: added on the Services tab, saved with "Save services", kept after a reload ----------
    await pickTab(p, "services");
    t = await waitFor(p, "Your services");
    ok(await inside(p, "#pf-svc", "#pf-svc-notice") && (await dela(p).locator("#pf-svc-notice").textContent()).includes("Do not include confidential client information, client names or case details."), "the Services tab says not to type client information, as the form does");
    ok(await shown(p, "#pf-svc-save") && (await dela(p).locator("#pf-svc-save").innerText()).startsWith("Save services"), "the Services tab has its own Save services button: " + (await dela(p).locator("#pf-svc-save").innerText()));
    {
      const btn = await dela(p).locator("#pf-svc-save").innerText(), line = await sr(p, "return [...r.querySelectorAll('#pf-svc p.small.muted')].map((x) => x.textContent).join(' | ')");
      ok(btn === "Save services" ? line.includes("Saves your whole profile, including any other unsaved changes.") && !line.includes("directory listing") : btn === "Save services and update my directory listing" && line.includes("and updates your directory listing."), "the button and the grey line under it agree about the directory listing: " + btn + " / " + line);
    }
    ok((await dela(p).locator("#pf-unsaved-svc").textContent()) === "", "nothing is marked unsaved on the Services tab before a change");
    ok(!t.includes("PROFILE SECTIONS"), "the Services tab does not show the form");
    await dela(p).locator("#pf-svc").getByRole("button", { name: "Add a service", exact: true }).click();
    await label(p, "Service 1 name").fill("Discovery calendar setup");
    // An edit on the Services tab is marked unsaved there and beside the form's Save button on Public profile
    await pickTab(p, "public");
    ok((await dela(p).locator("#pf-unsaved").textContent()) === "Unsaved changes", "a service typed on the Services tab shows Unsaved changes on Public profile too");
    await pickTab(p, "services");
    ok((await dela(p).locator("#pf-unsaved-svc").textContent()) === "Unsaved changes" && await shown(p, "#pf-unsaved-svc"), "and beside Save services");
    await label(p, "Service 1 for whom").fill("Solo litigation attorneys");
    await label(p, "Service 1 price from").fill("120");
    await label(p, "Service 1 price to").fill("300");
    await label(p, "Service 1 price unit").selectOption("hour");
    await dela(p).locator("#pf-svc-save").click();
    await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot, m = r.querySelector("#pf-svc-msg"); return !m || m.textContent !== "Saving..."; }, null, { timeout: 10000 });
    await p.waitForTimeout(800);
    ok((await dela(p).locator("#pf-unsaved-svc").textContent()) === "" && (await dela(p).locator("#pf-unsaved").textContent()) === "", "after Save services nothing is marked unsaved");
    let body = await profileOf(FL);
    const sv = (body.services || [])[0] || {};
    ok((body.services || []).length === 1 && sv.title === "Discovery calendar setup" && sv.for_whom === "Solo litigation attorneys" && sv.price_from_cents === 12000 && sv.price_to_cents === 30000 && sv.unit === "hour", "Save services saved the service, in cents: " + JSON.stringify(body.services));
    ok(body.headline === "Old headline", "and kept the rest of the profile");
    await p.reload();
    await text(p);
    await dela(p).locator("#pf-tab-services").waitFor({ timeout: 10000 });
    await pickTab(p, "services");
    await waitFor(p, "Your services");
    ok(await label(p, "Service 1 name").inputValue() === "Discovery calendar setup" && await label(p, "Service 1 price from").inputValue() === "120" && await label(p, "Service 1 price unit").inputValue() === "hour", "after a reload the service is still there");

    // ---------- A change in Basics, then "Save services": both are saved ----------
    await pickTab(p, "public");
    await dela(p).locator("#pf-nav-basics").click();
    await label(p, "Headline").fill("Litigation support for solo attorneys");
    await pickTab(p, "services");
    await label(p, "Service 1 name").fill("Discovery calendar setup and checks");
    await dela(p).locator("#pf-svc-save").click();
    await until(async () => ((await profileOf(FL)).services || [])[0]?.title === "Discovery calendar setup and checks");
    body = await profileOf(FL);
    ok(body.headline === "Litigation support for solo attorneys" && body.services[0].title === "Discovery calendar setup and checks", "Save services saves the whole profile: the headline typed in Basics and the service");
    ok(!(await sr(p, "const m = r.querySelector('#pf-svc-msg'); return !!m && /not|could/i.test(m.textContent)")), "no error under Save services");

    // ---------- The readiness list: "Add it" for services opens the Services tab ----------
    // The service is removed on the Services tab and saved, so the readiness list asks for one again
    await dela(p).locator("#pf-svc").getByRole("button", { name: "Remove", exact: true }).click();
    ok(await label(p, "Service 1 name").count() === 0, "Remove takes the service off the Services tab");
    await dela(p).locator("#pf-svc-save").click();
    await until(async () => ((await profileOf(FL)).services || []).length === 0);
    body = await profileOf(FL);
    ok((body.services || []).length === 0, "Save services saves the removal");
    await p.reload();
    await text(p);
    await dela(p).locator("#pf-reqs").waitFor({ timeout: 10000 });
    await dela(p).locator("#pf-reqs").click();
    await waitFor(p, "steps done");
    const addSvc = dela(p).locator("#ready-card").getByRole("button", { name: /^Add it: .*service/i });
    if (await addSvc.count()) {
      await addSvc.first().click();
      await p.waitForTimeout(500);
      ok(await selected(p) === "pf-tab-services" && await shown(p, "#pf-svc"), "Add it for services opens the Services tab");
    } else {
      ok(false, "the readiness list has an Add it button for services: " + (await dela(p).locator("#ready-card").innerText()).slice(0, 600));
    }
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "profile-tabs-services.png"), fullPage: true });
    await s.ctx.close();

    // ---------- Home: the missing services row opens the Services tab ----------
    // Home's "Complete your profile" card is part of the newer Home (switch new_layout), without the guided start or the one-next-thing card
    const homeSw = await sql(`select key, state from feature_switches where key in ('new_layout', 'guided_onboarding', 'onboarding_nudges')`);
    await sql(`update feature_switches set state = 'everyone' where key = 'new_layout'; update feature_switches set state = 'off' where key in ('guided_onboarding', 'onboarding_nudges'); select 1`);
    s = await open(browser, FL2, "", "tab=home");
    p = s.page;
    await waitFor(p, "Complete your profile");
    const svcRow = dela(p).getByRole("button", { name: /At least one service/ });
    ok(await svcRow.count() >= 1, "Home lists the missing services as a row of their own");
    await svcRow.first().click();
    await dela(p).locator("#pf-svc").waitFor({ state: "visible", timeout: 10000 });
    await p.waitForTimeout(300);
    ok(await selected(p) === "pf-tab-services" && await shown(p, "#pf-svc"), "the Home row for services lands on the Services tab, with Your services showing");
    await s.ctx.close();

    // ---------- The Help page note (a freelancer without the Ask page, newer layout) names the place that exists ----------
    await sql(`update feature_switches set state = 'everyone' where key = 'ai_generation'; update feature_switches set state = 'off' where key = 'fl_ask_page'; select 1`);
    s = await open(browser, FL2, "", "tab=ask");
    p = s.page;
    await dela(p).locator("#hc-moved").waitFor({ state: "visible", timeout: 15000 });
    ok((await dela(p).locator("#hc-moved").textContent()).includes("\u2726 Draft an article with Dela AI\" in the \"Articles\" tab of your Profile."), "with the tabs on, the Help page note sends a freelancer to the Articles tab");
    await s.ctx.close();
    await sql(`update feature_switches set state = 'off' where key = 'profile_tabs'; select 1`);
    s = await open(browser, FL2, "", "tab=ask");
    p = s.page;
    await dela(p).locator("#hc-moved").waitFor({ state: "visible", timeout: 15000 });
    const oldNote = await dela(p).locator("#hc-moved").textContent();
    ok(oldNote.includes("\u2726 Draft an article with Dela AI\" under \"Your articles\" on your Profile.") && !oldNote.includes("Articles\" tab"), "with the tabs off, the note keeps the old place, under Your articles");
    await s.ctx.close();
    await sql(`update feature_switches set state = 'everyone' where key = 'profile_tabs'; select 1`);
    for (const r of homeSw) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`);

    // ---------- The most services a profile may have: Add a service adds no box past it ----------
    // FORM_LIMITS.services_max in supabase/functions/api/lib/limits.ts, sent to the page as me.limits; read from there, never typed here
    const max = Number(/services_max:\s*(\d+)/.exec(require("fs").readFileSync(path.join(ROOT, "supabase/functions/api/lib/limits.ts"), "utf8"))[1]);
    await sql(`update member_profiles set body = body || jsonb_build_object('services', (select jsonb_agg(jsonb_build_object('title', 'Service ' || i, 'for_whom', '', 'price_from_cents', null, 'price_to_cents', null, 'unit', 'fixed')) from generate_series(1, ${max}) i))
      where person_id = (select id from people where bd_member_id = ${FL2}) and side = 'freelancer'; select 1`);
    s = await open(browser, FL2, "", "tab=profile");
    p = s.page;
    await waitFor(p, "PROFILE SECTIONS");
    await pickTab(p, "services");
    await waitFor(p, "Your services");
    const nBoxes = () => sr(p, "return r.querySelectorAll('#pf-svc input[aria-label$=\" name\"]').length");
    ok(await nBoxes() === max, "a Free freelancer at the limit has " + max + " services on the tab");
    await dela(p).locator("#pf-svc").getByRole("button", { name: "Add a service", exact: true }).click();
    await p.waitForTimeout(200);
    ok(await nBoxes() === max && await label(p, "Service " + (max + 1) + " name").count() === 0, "Add a service adds no box past the limit");
    ok((await dela(p).locator("#pf-unsaved-svc").textContent()) === "", "and nothing is marked unsaved");
    await s.ctx.close();

    // ---------- Prepared items for a claimed listing: each in its own tab, one button clears them all ----------
    const prep = async () => sql(`update claims set posts_done_at = null where bd_member_id = ${PRE}; select 1`);
    await prep();
    s = await open(browser, PRE, "", "tab=profile");
    p = s.page;
    await waitFor(p, "PROFILE SECTIONS");
    const txt = (sel) => sr(p, `const e = r.querySelector(${JSON.stringify(sel)}); return e ? e.textContent : "";`);
    ok(await inside(p, "#pf-panel-articles", "#sec-prepared-articles") && await inside(p, "#pf-panel-promotions", "#sec-prepared-promotions") && !(await sr(p, "return !!r.querySelector('#sec-prepared')")), "prepared items: the article on the Articles tab, the promotion on the Promotions tab, nothing on Public profile");
    const pa = await txt("#sec-prepared-articles"), pr = await txt("#sec-prepared-promotions");
    ok(pa.includes("Prepared article title") && !pa.includes("Prepared promotion title") && pr.includes("Prepared promotion title") && !pr.includes("Prepared article title"), "each card holds only its own kind");
    ok(await txt("#sec-prepared-articles #prepared-done") === "I have added all of these" && await txt("#sec-prepared-promotions #prepared-done") === "I have added all of these", "both buttons read I have added all of these");
    ok(pa.includes("also clears what was prepared for you in the Promotions tab.") && pr.includes("also clears what was prepared for you in the Articles tab."), "each card names the other tab");
    ok((await dela(p).locator("#pf-panel-articles > *").first().getAttribute("id")) === "sec-prepared-articles" && (await dela(p).locator("#pf-panel-promotions > *").first().getAttribute("id")) === "sec-prepared-promotions", "the prepared cards are at the top of their tabs");
    await s.ctx.close();
    // Step 130g (AI review 142, tests 2): with the one Profile menu on, each card names the other item of the menu
    const before130g = await sql(`select key, state from feature_switches where key in ('profile_header', 'profile_menu', 'skills_layout')`);
    await sql(`update feature_switches set state = 'everyone' where key in ('profile_header', 'profile_menu', 'skills_layout'); select 1`);
    s = await open(browser, PRE, "", "tab=profile");
    p = s.page;
    await dela(p).locator("#pf-menu").waitFor({ timeout: 20000 });
    await dela(p).locator("#pf-menu").getByText("Articles", { exact: true }).first().click();
    await waitFor(p, "also clears what was prepared for you under \"Promotions\" in the menu.");
    const paM = await txt("#sec-prepared-articles");
    await dela(p).locator("#pf-menu").getByText("Promotions", { exact: true }).first().click();
    await waitFor(p, "also clears what was prepared for you under \"Articles\" in the menu.");
    const prM = await txt("#sec-prepared-promotions");
    ok(paM.includes("also clears what was prepared for you under \"Promotions\" in the menu.") && !paM.includes("in the Promotions tab") && prM.includes("also clears what was prepared for you under \"Articles\" in the menu.") && !prM.includes("in the Articles tab"), "with the Profile menu on, each prepared card names the other menu item, not a tab");
    await s.ctx.close();
    for (const r of before130g) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`);
    await sql(`update feature_switches set state = 'off' where key = 'fl_promotions'; select 1`);
    s = await open(browser, PRE, "", "tab=profile");
    p = s.page;
    await waitFor(p, "PROFILE SECTIONS");
    const pub = await txt("#sec-prepared"), art = await txt("#sec-prepared-articles");
    ok(await inside(p, "#pf-panel-public", "#sec-prepared") && pub.includes("Prepared promotion title") && !pub.includes("Prepared article title"), "promotions off: the promotion falls back to Prepared for your listing on Public profile");
    ok(art.includes("Prepared article title") && art.includes("in the Public profile tab.") && pub.includes("in the Articles tab."), "the article card names Public profile, and the Public profile card names Articles");
    await pickTab(p, "articles");
    await dela(p).locator("#sec-prepared-articles #prepared-done").click();
    await until(async () => (await sql(`select posts_done_at is not null d from claims where bd_member_id = ${PRE}`))[0].d);
    ok((await sql(`select posts_done_at is not null d from claims where bd_member_id = ${PRE}`))[0].d, "the button marks the prepared items as added");
    await p.reload();
    await waitFor(p, "PROFILE SECTIONS");
    ok(!(await sr(p, "return !!r.querySelector('#sec-prepared, #sec-prepared-articles, #sec-prepared-promotions')")), "after a reload no prepared card shows anywhere");
    await s.ctx.close();
    await sql(`update feature_switches set state = 'everyone' where key = 'fl_promotions'; select 1`);

    // ---------- An agency owner (Business): the same tabs ----------
    s = await open(browser, AG, "", "tab=agency");
    p = s.page;
    await waitFor(p, "Business details");
    await s.ctx.close();
    s = await open(browser, AG, "", "tab=profile");
    p = s.page;
    await waitFor(p, "PROFILE SECTIONS");
    tb = (await tabs(p)).join("|");
    ok(tb === want, "the agency owner has the same tabs: " + tb);
    ok(await inside(p, "#pf-panel-services", "#pf-svc") && await inside(p, "#pf-panel-articles", "#sec-articles") && await inside(p, "#pf-panel-promotions", "#sec-promotions") && !(await inside(p, "#pf-panel-public", "#sec-promotions")), "and the same cards in the same tabs");
    nav = await navItems(p);
    ok(nav[nav.length - 1] === "pf-nav-docs=Profile documents" && nav.includes("pf-nav-services=Skills & tools"), "and the same menu: " + nav.join(" | "));
    await s.ctx.close();

    // ---------- Switches off: no Articles or Promotions tab, no Profile documents ----------
    await sql(`update feature_switches set state = 'off' where key in ('community', 'fl_promotions', 'profile_documents'); select 1`);
    s = await open(browser, FL, "", "tab=profile");
    p = s.page;
    await waitFor(p, "PROFILE SECTIONS");
    tb = (await tabs(p)).join("|");
    ok(tb === "pf-tab-public=Public profile|pf-tab-match=Matching & verification|pf-tab-meet=Meeting schedule|pf-tab-services=Services|pf-tab-reviews=Reviews", "switches off: no Articles or Promotions tab: " + tb);
    nav = await navItems(p);
    ok(!nav.some((x) => x.startsWith("pf-nav-docs")) && nav[nav.length - 1].startsWith("pf-nav-contact=") && !(await sr(p, "return !!r.querySelector('#sec-docs')")), "documents off: no Profile documents item, Contact details is last");
    await dela(p).locator("#pf-nav-contact").click();
    ok(!(await shown(p, "#pf-next")) && await shown(p, ".pf-foot"), "Contact details is the last section again, with the Save row");
    await s.ctx.close();
    await sql(`update feature_switches set state = 'off' where key in ('meetings', 'reviews'); select 1`);
    s = await open(browser, FL, "", "tab=profile");
    p = s.page;
    await waitFor(p, "PROFILE SECTIONS");
    tb = (await tabs(p)).join("|");
    ok(tb === "pf-tab-public=Public profile|pf-tab-match=Matching & verification|pf-tab-services=Services", "meetings and reviews off: no Meeting schedule or Reviews tab (no empty tab), Services follows Matching & verification: " + tb);
    await s.ctx.close();
    await sql(`update feature_switches set state = 'everyone' where key in ('community', 'fl_promotions', 'profile_documents', 'meetings', 'reviews'); select 1`);

    // ---------- Switch profile_tabs off: the older layout, exactly as before step 129 ----------
    await sql(`update feature_switches set state = 'off' where key = 'profile_tabs'; select 1`);
    s = await open(browser, FL, "", "tab=profile");
    p = s.page;
    await waitFor(p, "PROFILE SECTIONS");
    tb = (await tabs(p)).join("|");
    ok(tb === "pf-tab-public=Public profile|pf-tab-match=Matching & verification|pf-tab-meet=Meeting schedule", "switch off: the older tabs only: " + tb);
    ok(!(await sr(p, "return !!r.querySelector('#pf-tab-services, #pf-tab-articles, #pf-tab-promotions, #pf-tab-reviews, #pf-svc, #pf-svc-save, #pf-nav-docs')")), "switch off: no Services, Articles, Promotions or Reviews tab, no Save services, no Profile documents menu item");
    ok(await inside(p, "#pf-panel-public", "#sec-articles") && await inside(p, "#pf-panel-public", "#sec-promotions") && await inside(p, "#pf-panel-public", "#sec-docs"), "switch off: the articles, promotions and documents cards are at the bottom of Public profile again");
    ok(await sr(p, "return [...r.querySelectorAll('#pf-panel-public h2')].some((x) => x.textContent === 'Your reviews')"), "switch off: Your reviews is on Public profile again");
    nav = await navItems(p);
    ok(nav.includes("pf-nav-services=Services & skills") && nav.slice(-3).join(" | ").startsWith("pf-nav-contact=") && nav[nav.length - 2] === "pf-nav-articles=Articles" && nav[nav.length - 1] === "pf-nav-promotions=Promotions", "switch off: the menu says Services & skills, then Contact details and step 112c's Articles and Promotions jumps: " + nav.join(" | "));
    ok(await inside(p, "#pf-sec-services", "[aria-label='Service 1 name']") || await sr(p, "return [...r.querySelectorAll('#pf-sec-services button')].some((b) => b.textContent === 'Add a service')"), "switch off: the services editor is back in Services & skills");
    await s.ctx.close();
    await sql(`update feature_switches set state = 'everyone' where key = 'profile_tabs'; select 1`);

    // ---------- With step 128's skills_layout on too (AI review 86): "Categories & skills", the new picker, Save services ----------
    const slWas = (await sql(`select state from feature_switches where key = 'skills_layout'`))[0].state;
    await sql(`update feature_switches set state = 'everyone' where key = 'skills_layout'; select 1`);
    try {
      s = await open(browser, FL, "", "tab=profile");
      p = s.page;
      await waitFor(p, "PROFILE SECTIONS");
      nav = await navItems(p);
      ok(nav.includes("pf-nav-services=Categories & skills") && !nav.some((x) => x.includes("Skills & tools") || x.includes("Services & skills")), "both switches on: the menu says Categories & skills: " + nav.join(" | "));
      await dela(p).locator("#pf-nav-services").click();
      await waitFor(p, "1. Your main category", 15000);
      ok(await inside(p, "#pf-sec-services", "#prof-cats") && await sr(p, "return ![...r.querySelectorAll('#pf-sec-services button')].some((b) => b.textContent === 'Add a service')") && !(await inside(p, "#pf-sec-services", "[aria-label='Service 1 name']")), "the new picker is in Categories & skills, with no Add a service");
      ok(await sr(p, "return [...r.querySelectorAll('#pf-sec-services details.fold')].every((d) => !d.open)"), "every box starts folded");
      await dela(p).locator("#cat-main > summary").click();
      await dela(p).getByRole("radio", { name: "Paralegal Services", exact: true }).click();
      await waitFor(p, "2. Specialties in Paralegal Services");
      await dela(p).getByRole("button", { name: "Family Law", exact: true }).click();
      await waitFor(p, "0 of 2 picked");
      await pickTab(p, "services");
      await waitFor(p, "Your services");
      await dela(p).locator("#pf-svc-save").click();
      let saved = null;
      for (let i = 0; i < 40 && !(saved && saved.category_top === "p40"); i++) { await p.waitForTimeout(250); saved = await profileOf(FL); }
      ok(saved.category_top === "p40" && JSON.stringify(saved.categories) === JSON.stringify(["s308"]), "Save services on the Services tab also saves the main category and the picks: " + JSON.stringify([saved.category_top, saved.categories]));
      await s.ctx.close();
    } finally {
      await sql(`update feature_switches set state = '${slWas}' where key = 'skills_layout'; select 1`);
    }

    // ---------- An attorney: the Profile page is as before ----------
    s = await open(browser, ATT, "", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Profile and verification");
    tb = (await tabs(p)).join("|");
    ok(tb === "pf-tab-match=Firm & verification|pf-tab-public=Profile", "the attorney tabs are unchanged: " + tb);
    ok(!(await sr(p, "return !!(r.querySelector('#pf-svc, #pf-svc-save, #sec-articles, #sec-promotions, #pf-nav-docs, #pf-tab-services, #pf-tab-reviews'))")), "no Services, Articles, Promotions, Reviews tab or Profile documents for an attorney");
    t = await waitFor(p, "Your reviews");
    ok(await sr(p, "return [...r.querySelectorAll('#pf-panel-match h2')].some((x) => x.textContent === 'Your reviews')"), "the attorney's reviews are still on the Firm & verification tab");
    nav = await navItems(p);
    ok(!nav.some((x) => x.includes("Skills & tools") || x.includes("Profile documents")), "the attorney menu is unchanged: " + nav.join(" | "));
    await s.ctx.close();

    console.log(passed + " passed");
  } finally {
    for (const r of before) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`);
    await sql(`update feature_switches set state = 'off' where key = 'profile_tabs'; select 1`);
    await browser.close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
