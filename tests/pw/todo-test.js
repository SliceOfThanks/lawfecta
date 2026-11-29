// Browser test of step 98 (Stacey's notes of 2026-11-28, docs/briefs/step-98-notice-links-team-checks-summaries.md):
// a Team notice opens the exact check when clicked anywhere on it; the admin area opens on To do, which lists every check
// waiting on the Team with "Do it now"; a LinkedIn check and an agency business check are done from there; the owner
// turns the daily summary off in notifications and keeps reading it on To do.
//   node tests/pw/todo-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, widget, uid, query) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=${query || ""}`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
const click = (page, name) => dela(page).getByRole("button", { name, exact: true }).first().click();
const picked = (page) => page.evaluate(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector(".item-picked"); return e ? e.getAttribute("data-item") : ""; });

const OWN = 4980, FL = 4981, AG = 4982;

(async () => {
  const browser = await chromium.launch();
  let s, t;
  try {
    // ---------- Setup: an owner, a freelancer who asks for the LinkedIn check, an agency that saved its details ----------
    await sql("update feature_switches set state = 'everyone' where key in ('profiles', 'freelancer_verification')");
    for (const [bd, name, side, plan] of [[OWN, "Olive Owner", "attorney", "att_free"], [FL, "Lou Browser", "freelancer", "fl_free"], [AG, "Ari Agency", "freelancer", "fl_free"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    await sql(`insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = ${OWN} and not exists (select 1 from staff_roles r where r.person_id = people.id and r.role = 'owner' and r.revoked_at is null); select 1`);
    await sql(`select dela_profile_save((select id from people where bd_member_id = ${FL}), jsonb_build_object('side', 'freelancer', 'body', '{"first_name":"Lou","last_name":"Browser"}'::jsonb, 'missing', '[]'::jsonb, 'version', 0))`);
    await sql(`select dela_linkedin_submit((select id from people where bd_member_id = ${FL}), 'https://www.linkedin.com/in/lou-browser')`);
    const li = (await sql(`select c.id from linkedin_checks c join people p on p.id = c.person_id where p.bd_member_id = ${FL} and c.status = 'pending'`))[0].id;
    const org = (await sql(`insert into organizations (kind, name, owner_person_id, business_name, business_state) values ('agency', 'Ari Agency', (select id from people where bd_member_id = ${AG}), 'Ari Agency LLC', 'NV') returning id`))[0].id;
    await sql(`insert into audit_log (actor_type, action, object_type, object_id) values ('member', 'agency_business_saved', 'organization', '${org}'); select 1`);
    await sql(`select dela_alert('agency', 'An agency is waiting for its business check', 'Check the business name and state of Ari Agency LLC. Open the admin area, To do.', 'agencycheck:${org}:1')`);

    // ---------- 1. The notice opens the check when clicked anywhere on it ----------
    s = await open(browser, "DELA-App", OWN, "");
    await dela(s.page).locator("button.bell[aria-label^=Notifications]").first().click();
    await waitFor(s.page, "A freelancer LinkedIn profile is waiting for a check");
    t = await text(s.page);
    ok(t.includes("Open the check"), "the Team notice has a button that names where it goes");
    const nav = s.page.waitForRequest((r) => r.url().includes("/dela-admin"), { timeout: 8000 });
    await dela(s.page).locator("li.notice-click strong", { hasText: "A freelancer LinkedIn profile is waiting for a check" }).first().click();
    const went = new URL((await nav).url());
    ok(went.pathname === "/dela-admin" && went.searchParams.get("tab") === "verify" && went.searchParams.get("item") === li, "clicking the notice's title opens the admin Verification page at this check: " + went.search);
    await s.ctx.close();

    // ---------- 2. The admin page opens at the check, marked; the check is done there ----------
    s = await open(browser, "DELA-Admin", OWN, "&tab=verify&item=" + li);
    await waitFor(s.page, "Freelancer LinkedIn checks");
    await s.page.waitForFunction((id) => { const e = document.querySelector(".dela-host").shadowRoot.querySelector(".item-picked"); return e && e.getAttribute("data-item") === id; }, li, { timeout: 8000 });
    ok(await picked(s.page) === li, "the check the notice named is scrolled to and marked");
    const card = dela(s.page).locator(`[data-item="${li}"]`);
    await card.getByLabel("The name on LinkedIn matches").check();
    await card.getByLabel("LinkedIn shows its verified badge").check();
    await card.getByRole("button", { name: "Checked", exact: true }).click();
    await waitFor(s.page, "Saved and the freelancer was told");
    ok((await sql(`select status from linkedin_checks where id = '${li}'`))[0].status === "verified", "the LinkedIn check is marked done");
    await s.ctx.close();

    // ---------- 3. To do: the first page, the agency check, "Do it now" ----------
    s = await open(browser, "DELA-Admin", OWN, "");
    t = await waitFor(s.page, "Waiting on the Team (");
    ok(!t.includes("LinkedIn check: Lou Browser"), "the finished LinkedIn check is gone from To do");
    ok(t.includes("Agency business check: Ari Agency LLC") && t.includes("Ari Agency LLC, NV"), "the agency check is on To do");
    await dela(s.page).locator(`.todo-row[data-item="${org}"]`).getByRole("button", { name: "Do it now" }).click();
    await waitFor(s.page, "A Business freelancer becomes an agency");
    await s.page.waitForFunction((id) => { const e = document.querySelector(".dela-host").shadowRoot.querySelector(".item-picked"); return e && e.getAttribute("data-item") === id; }, org, { timeout: 8000 });
    ok(await picked(s.page) === org, "Do it now opens the Agencies page at that agency");
    await dela(s.page).locator(`[data-item="${org}"]`).getByRole("button", { name: "Business details are right" }).click();
    await waitFor(s.page, "Checked. The owner was told.");
    ok((await sql(`select business_checked_at is not null done from organizations where id = '${org}'`))[0].done, "the agency business check is done");
    await s.page.screenshot({ path: path.join(SHOTS, "todo-agencies.png") });

    // ---------- 4. An item that is no longer waiting says so ----------
    await s.ctx.close();
    s = await open(browser, "DELA-Admin", OWN, "&tab=verify&item=" + li.replace(/.$/, li.endsWith("0") ? "1" : "0"));
    await waitFor(s.page, "That item is no longer waiting", 15000);
    ok(true, "a link to an item that is gone says it may have been done already");
    await s.ctx.close();

    // ---------- 5. The daily summary: kept on To do, turned off in notifications ----------
    await sql("select dela_daily_summary()");
    s = await open(browser, "DELA-Admin", OWN, "&tab=todo");
    t = await waitFor(s.page, "Daily summary");
    ok(t.includes("waiting on the Lawfecta Team") && t.includes("Show it in my notifications") && t.includes("Send it to me by email"), "To do shows the latest summary and the two choices");
    await dela(s.page).getByLabel("Show it in my notifications").uncheck();
    await click(s.page, "Save my choices");
    await waitFor(s.page, "Saved. Your daily summary arrives by email only.");
    const pr = (await sql(`select summary_in_app, summary_email from member_prefs mp join people p on p.id = mp.person_id where p.bd_member_id = ${OWN}`))[0];
    ok(pr.summary_in_app === false && pr.summary_email === true, "the choice is saved");
    await dela(s.page).getByLabel("Send it to me by email").uncheck();
    await click(s.page, "Save my choices");
    await waitFor(s.page, "The daily summary is off. It is still kept here, and safety reminders still arrive.");
    await s.page.screenshot({ path: path.join(SHOTS, "todo-summary.png") });
    await s.ctx.close();

    // ---------- 6. The Notifications page: a click on the row opens it too ----------
    s = await open(browser, "DELA-App", OWN, "&tab=notices");
    await waitFor(s.page, "An agency is waiting for its business check");
    const nav2 = s.page.waitForRequest((r) => r.url().includes("/dela-admin"), { timeout: 8000 });
    await dela(s.page).locator(".notice-row.notice-click .notice-title", { hasText: "An agency is waiting for its business check" }).first().click();
    const went2 = new URL((await nav2).url());
    ok(went2.searchParams.get("tab") === "agencies" && went2.searchParams.get("item") === org, "on the Notifications page a click on the title opens the agency check: " + went2.search);
    await s.ctx.close();

    // ---------- 7. A member never gets a link into the admin area ----------
    s = await open(browser, "DELA-App", FL, "");
    await dela(s.page).locator("button.bell[aria-label^=Notifications]").first().click();
    await waitFor(s.page, "Notifications");
    t = await text(s.page);
    ok(!t.includes("Open the check") && !t.includes("Open To do"), "the freelancer's notices hold no admin buttons");
    await s.ctx.close();

    await sql("update feature_switches set state = 'off' where key in ('profiles', 'freelancer_verification')");
    console.log(`\n${passed} to do checks passed`);
  } catch (e) {
    console.error(e.message);
    if (s && s.page) await s.page.screenshot({ path: path.join(SHOTS, "todo-failure.png") }).catch(() => null);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
