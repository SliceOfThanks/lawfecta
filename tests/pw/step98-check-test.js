// Browser test of the fixes from the step 98 ChatGPT check (2026-11-29, docs/tests/step-98-todo-chatgpt-prompt.md):
// one browser used by two website members never shows one member's DELA or admin area to the other; the admin area
// stops when the website names the owner right after the freelancer used DELA in the same browser; the LinkedIn card
// keeps its answer on the page (a wrong address, the same address again, a new one); the bell panel draws once, so a
// click cannot land on the wrong notice; an old LinkedIn notice opens Verification; a link to an item that is gone
// says so at once and keeps saying it.
//   node tests/pw/step98-check-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function context(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await ctx.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await ctx.route(BASE + "/logout", (r) => r.fulfill({ body: "<h1>Logged out of the website</h1>", contentType: "text/html" }));
  return ctx;
}
async function newPage(ctx) {
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  return page;
}
// The website page for a member: the same browser can load it as another member, as BD does after a different login.
// The test website names each member "Member <number>" (tests/php/render_widget.php).
async function load(page, widget, uid, query) {
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=${query || ""}`);
  return await text(page);
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  // Fix (GitHub Tests run 51917161802): the app can redraw its host in those 150 ms, and reading it then failed with
  // "Cannot read properties of null (reading 'shadowRoot')". Read the text only from a host that is there, and wait for it.
  const h = await page.waitForFunction(() => { const el = document.querySelector(".dela-host"); const d = el && el.shadowRoot && el.shadowRoot.querySelector(".dela"); return d && d.innerText.length > 20 ? d.innerText : false; });
  return h.jsonValue();
}
const dela = (page) => page.locator(".dela-host");
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\" within " + (ms || 8000) + " ms. Page says:\n" + t.slice(0, 3000));
}

// The LinkedIn card is on the Profile page, tab "Matching & verification"
async function linkedin(page) {
  await page.waitForFunction(() => !!document.querySelector(".dela-host").shadowRoot.querySelector("#pf-tab-match"), null, { timeout: 10000 });
  await dela(page).locator("#pf-tab-match").click();
  return await waitFor(page, "LinkedIn profile address");
}

const OWN = 6980, FL = 6981;
const LI_OLD = "https://www.linkedin.com/in/lena-linkedin-verified", LI_NEW = "https://www.linkedin.com/in/dela-fictional-test-freelancer-2";

(async () => {
  const browser = await chromium.launch();
  let ctx, p, t;
  const engBefore = (await sql("select state from feature_switches where key = 'engagements'"))[0];
  try {
    // ---------- Setup: an owner (also an attorney) and a freelancer whose LinkedIn check is verified ----------
    await sql("update feature_switches set state = 'everyone' where key in ('profiles', 'freelancer_verification')");
    for (const [bd, name, side, plan] of [[OWN, "Opal Owner", "attorney", "att_free"], [FL, "Lena Freelancer", "freelancer", "fl_free"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    await sql(`insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = ${OWN} and not exists (select 1 from staff_roles r where r.person_id = people.id and r.role = 'owner' and r.revoked_at is null); select 1`);
    await sql(`select dela_profile_save((select id from people where bd_member_id = ${FL}), jsonb_build_object('side', 'freelancer', 'body', '{"first_name":"Lena","last_name":"Freelancer"}'::jsonb, 'missing', '[]'::jsonb, 'version', 0))`);
    await sql(`select dela_linkedin_submit((select id from people where bd_member_id = ${FL}), '${LI_OLD}')`);
    await sql(`update linkedin_checks set status = 'verified' where person_id = (select id from people where bd_member_id = ${FL}) and url = '${LI_OLD}'; select 1`);

    // ---------- 1. One browser, the owner first, then the freelancer: nothing of the owner's stays ----------
    ctx = await context(browser); p = await newPage(ctx);
    t = await load(p, "DELA-Admin", OWN, "");
    t = await waitFor(p, "Waiting on the Team (");
    ok(t.includes("To do"), "the owner opens the admin area on To do");
    t = await load(p, "DELA-Admin", FL, "");
    ok(t.includes("Lawfecta Team only") && !t.includes("Waiting on the Team (") && !t.includes("Member " + OWN), "the same browser, now the freelancer's website login: the admin area says Lawfecta Team only and names nobody else");
    ok(t.includes("You are signed in as Member " + FL), "it names the freelancer, the member the website says is logged in");
    await load(p, "DELA-App", FL, "&tab=profile");
    t = await linkedin(p);
    ok(t.includes(LI_OLD) && !t.includes("Member " + OWN), "the member area is the freelancer's own Dela AI");
    const calls = [];
    p.on("request", (r) => { if (r.url().includes("/api/") && !r.url().includes("/api/bootstrap")) calls.push(r.headers()["x-dela-session"] || ""); });
    await load(p, "DELA-App", FL, "&tab=profile");
    await linkedin(p);
    const tokens = (await sql(`select count(*)::int n from sessions s join people pe on pe.id = s.person_id where pe.bd_member_id = ${OWN} and s.revoked_at is null`))[0].n;
    ok(calls.length > 0 && tokens >= 1, "each page signs in afresh: the browser keeps no Dela AI sign in to reuse");

    // ---------- 2. The freelancer used DELA here; the website now names the owner on the admin page ----------
    t = await load(p, "DELA-Admin", OWN, "");
    ok(t.includes("Lawfecta Team only") && t.includes("This browser last used Dela AI as Member (website member " + FL + ")"), "the admin area stops and says this browser was just used by another member");
    ok(!t.includes("Waiting on the Team (") && !t.includes("Release Control") && !t.includes("Member " + OWN), "no To do list, no menu, no names");
    ok(await dela(p).locator("#who-signout").count() === 1 && await dela(p).locator("#who-mine").count() === 1, "it offers Sign out, and a way on for the Team account");
    await p.screenshot({ path: path.join(SHOTS, "step98-who-check.png") });
    await dela(p).getByRole("button", { name: "This is my Lawfecta Team account" }).click();
    t = await waitFor(p, "Waiting on the Team (");
    ok(!t.includes("This browser last used Dela AI as"), "the owner says it is their account: the page signs in again and opens To do");
    // A DELA sign out in the member area clears it: the next account opens straight away
    await load(p, "DELA-App", FL, "&tab=home");
    await dela(p).getByRole("button", { name: "Account menu" }).click();
    await Promise.all([p.waitForURL(/\/logout/, { timeout: 10000 }), dela(p).getByRole("menuitem", { name: "Sign out" }).click()]);
    t = await load(p, "DELA-Admin", OWN, "");
    t = await waitFor(p, "Waiting on the Team (");
    ok(!t.includes("This browser last used Dela AI as"), "after the freelancer signs out of Dela AI, the owner's admin area opens straight away");
    // QA review S6: the freelancer leaves by the website's own Logout; the next DELA page loads signed out and forgets them
    await load(p, "DELA-App", FL, "&tab=home");
    ok(await p.evaluate(() => !!localStorage.getItem("dela.who")), "the member area remembers who used Dela AI here");
    await load(p, "DELA-App", 0, "");
    ok(await p.evaluate(() => !localStorage.getItem("dela.who")), "a Dela AI page that loads signed out from the website forgets them");
    t = await load(p, "DELA-Admin", OWN, "");
    t = await waitFor(p, "Waiting on the Team (");
    ok(!t.includes("This browser last used Dela AI as"), "after the website's Logout and a signed-out Dela AI page, the owner's admin area opens straight away");
    await ctx.close();

    // ---------- 3. The LinkedIn card keeps its answer on the page ----------
    ctx = await context(browser); p = await newPage(ctx);
    await load(p, "DELA-App", FL, "&tab=profile");
    await linkedin(p);
    await waitFor(p, "Send for a new check");
    const box = dela(p).locator("#sec-verify").getByLabel("LinkedIn profile address", { exact: true });
    await box.fill("example.com/me");
    await dela(p).getByRole("button", { name: "Send for a new check" }).click();
    await p.waitForTimeout(5000);
    t = await text(p);
    ok(t.includes("Paste your LinkedIn profile address. It looks like linkedin.com/in/your-name."), "a wrong address: the card says what a LinkedIn address looks like, and still says it 5 seconds later");
    ok(t.includes("Verified") && !t.includes("Waiting for the Lawfecta Team"), "a wrong address changes nothing");
    await box.fill(LI_OLD);
    await dela(p).getByRole("button", { name: "Send for a new check" }).click();
    await waitFor(p, "already checked and verified");
    await p.waitForTimeout(5000);
    t = await text(p);
    ok(t.includes("This LinkedIn address is already checked and verified. Nothing new was sent."), "the same verified address again: the card says it is already checked, and keeps saying it");
    await box.fill(LI_NEW.replace("https://", ""));
    await dela(p).getByRole("button", { name: "Send for a new check" }).click();
    t = await waitFor(p, "Waiting for the Lawfecta Team");
    await p.waitForTimeout(4500);
    t = await text(p);
    ok(t.includes("Sent to the Lawfecta Team. You get a notice when the check is done.") && t.includes(LI_NEW), "a new address goes to the Team, and the card says so after it reloads");
    const li = (await sql(`select id from linkedin_checks where url = '${LI_NEW}' and status = 'pending'`))[0];
    ok(!!li, "the new check waits for the Team");
    await ctx.close();

    // ---------- 4. The bell panel draws once, so a click lands on the notice that was aimed at ----------
    await sql("update feature_switches set state = 'everyone' where key = 'engagements'");
    ctx = await context(browser); p = await newPage(ctx);
    await p.route("**/api/engagements*", async (r) => { await new Promise((res) => setTimeout(res, 2500)); await r.continue(); });
    await load(p, "DELA-App", OWN, "&tab=home");
    await dela(p).locator("button.bell[aria-label^=Notifications]").first().click();
    const row = dela(p).locator("#notices-updates li", { hasText: "A freelancer LinkedIn profile is waiting for a check" }).first();
    await row.waitFor({ timeout: 10000 });
    const handle = await row.elementHandle();
    const before = await row.boundingBox();
    t = await text(p);
    ok(!t.includes("Checking your work..."), "updates show only once \"Needs your action\" is known");
    await p.waitForTimeout(3500);
    ok(await handle.evaluate((e) => e.isConnected), "the notice stays the same element: the panel does not redraw under the pointer");
    const after = await row.boundingBox();
    ok(before && after && Math.abs(before.y - after.y) < 1, "the notice does not move down after the panel opens (" + (before && before.y) + " then " + (after && after.y) + ")");
    const nav = p.waitForRequest((r) => r.url().includes("/dela-admin"), { timeout: 8000 });
    await row.locator("strong").click();
    const went = new URL((await nav).url());
    ok(went.searchParams.get("tab") === "verify" && went.searchParams.get("item") === li.id, "a click on its title opens Verification at this check: " + went.search);
    await ctx.close();
    await sql(`update feature_switches set state = '${engBefore ? engBefore.state : "off"}' where key = 'engagements'`);

    // ---------- 5. An old LinkedIn notice, saved before step 98 without a link, opens Verification ----------
    await sql(`insert into notifications (person_id, kind, channel, essential, title, body, link, dedupe_key)
      select id, 'verification', 'in_app', true, 'Old LinkedIn notice for the check test', 'Open the admin area, Verification.', '', 'oldli98:' || id from people where bd_member_id = ${OWN}; select 1`);
    ctx = await context(browser); p = await newPage(ctx);
    await load(p, "DELA-App", OWN, "&tab=notices");
    await waitFor(p, "Old LinkedIn notice for the check test");
    const nav2 = p.waitForRequest((r) => r.url().includes("/dela-admin"), { timeout: 8000 });
    await dela(p).locator(".notice-row.notice-click .notice-title", { hasText: "Old LinkedIn notice for the check test" }).first().click();
    const went2 = new URL((await nav2).url());
    ok(went2.pathname === "/dela-admin" && went2.searchParams.get("tab") === "verify", "an old LinkedIn notice without a link opens Verification: " + went2.search);
    await ctx.close();

    // ---------- 5b. QA review 2026-11-30 (M1, S2): notices that link to the Tech catalog, Subscription, Community and
    // Team work have their own button, and the button opens that page ----------
    const swBefore = await sql("select key, state from feature_switches where key in ('new_layout', 'community', 'team_assignments')");
    await sql("update feature_switches set state = 'everyone' where key in ('new_layout', 'community', 'team_assignments')");
    const ASSIGN = "11111111-2222-3333-4444-555555555555";
    const QA = [["QA catalog notice", "/dela-admin?tab=catalog", "Open the Tech catalog", null, null],
      ["QA subscription notice", "/dela?tab=subscription", "Open Subscription", "subscription", "Your plan, what you have used, the other plans"],
      ["QA community notice", "/dela?tab=community", "Open Community", "community", "Talk with other members"],
      ["QA team work notice", "/dela?tab=teamwork&assignment=" + ASSIGN, "Open Team work", "teamwork", "← Team work"]];
    for (const [title, link] of QA) {
      await sql(`insert into notifications (person_id, kind, channel, essential, title, body, link, dedupe_key)
        select id, 'update', 'in_app', true, '${title}', 'QA review notice.', '${link}', 'qa98:${title}:' || id from people where bd_member_id = ${OWN}; select 1`);
    }
    for (const [title, link, label, tabName, words] of QA) {
      ctx = await context(browser); p = await newPage(ctx);
      await load(p, "DELA-App", OWN, "&tab=notices");
      await waitFor(p, title);
      const qrow = dela(p).locator(".notice-row", { hasText: title }).first();
      ok(await qrow.getByRole("button", { name: label, exact: true }).count() === 1, "the notice linking to " + link + " has the button \"" + label + "\"");
      if (!tabName) {
        const navq = p.waitForRequest((r) => r.url().includes("/dela-admin"), { timeout: 8000 });
        await qrow.getByRole("button", { name: label, exact: true }).click();
        const wq = new URL((await navq).url());
        ok(wq.pathname === "/dela-admin" && wq.searchParams.get("tab") === "catalog", "the six-month tool review notice opens the Tech catalog: " + wq.search);
      } else {
        await Promise.all([p.waitForURL((u) => new URL(u).searchParams.get("tab") === tabName, { timeout: 10000 }), qrow.getByRole("button", { name: label, exact: true }).click()]);
        const wq = new URL(p.url());
        ok(tabName !== "teamwork" || wq.searchParams.get("assignment") === ASSIGN, "the address keeps the item the notice names: " + wq.search);
        t = await waitFor(p, words);
        ok(!t.includes("could not load") && t.includes(words), "\"" + label + "\" opens that page");
      }
      await ctx.close();
    }
    for (const r of swBefore) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'`);

    // ---------- 6. A link to an item that is gone says so as soon as the page has loaded, and keeps saying it ----------
    // (with the compact workspace, as on the site, so the address follows the page)
    const layoutBefore = (await sql("select state from feature_switches where key = 'new_layout'"))[0];
    await sql("update feature_switches set state = 'everyone' where key = 'new_layout'");
    ctx = await context(browser); p = await newPage(ctx);
    await load(p, "DELA-Admin", OWN, "&tab=verify&item=00000000-0000-0000-0000-000000000000");
    await waitFor(p, "That item is no longer waiting. It may have been done already.", 3000);
    await p.waitForTimeout(6000);
    t = await text(p);
    ok(t.includes("That item is no longer waiting. It may have been done already.") && t.includes("Freelancer LinkedIn checks"), "the message comes within 3 seconds and is still on the Verification page 6 seconds later");
    await p.screenshot({ path: path.join(SHOTS, "step98-item-gone.png") });

    // ---------- 7. "Do it now" on To do: the address names the item opened, never one from an earlier visit ----------
    // The rerun of the step 98 check (2026-11-29): Verification opened at the right check, but the address kept the
    // item of an earlier link. The page above was opened with an item that is gone; now To do, then "Do it now".
    await dela(p).locator("button.nl-item, [role=tab]").filter({ hasText: /^To do$/ }).first().click();
    await waitFor(p, "Waiting on the Team (");
    ok(!new URL(p.url()).searchParams.get("item"), "on To do the address names no item: " + new URL(p.url()).search);
    await dela(p).locator(`.todo-row[data-item="${li.id}"]`).getByRole("button", { name: "Do it now" }).click();
    await waitFor(p, "Freelancer LinkedIn checks");
    await p.waitForFunction((id) => { const h = document.querySelector(".dela-host"); return !!(h && h.shadowRoot && h.shadowRoot.querySelector(`[data-item="${id}"].item-picked`)); }, li.id, { timeout: 10000 });
    const at = new URL(p.url());
    ok(at.searchParams.get("tab") === "verify" && at.searchParams.get("item") === li.id, "Do it now opens Verification at the check, and the address names that check: " + at.search);
    await p.reload();
    await p.waitForFunction((id) => { const h = document.querySelector(".dela-host"); return !!(h && h.shadowRoot && h.shadowRoot.querySelector(`[data-item="${id}"].item-picked`)); }, li.id, { timeout: 10000 });
    ok(true, "a reload of that address opens the same check");
    await ctx.close();
    await sql(`update feature_switches set state = '${layoutBefore ? layoutBefore.state : "off"}' where key = 'new_layout'`);

    // Leave the freelancer verified again, as the ChatGPT check does
    await sql(`update linkedin_checks set status = 'verified' where id = '${li.id}'; select 1`);
    await sql("update feature_switches set state = 'off' where key in ('profiles', 'freelancer_verification')");
    console.log(`\n${passed} step 98 check fixes passed`);
  } catch (e) {
    console.error(e.message);
    if (p) await p.screenshot({ path: path.join(SHOTS, "step98-check-failure.png") }).catch(() => null);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
