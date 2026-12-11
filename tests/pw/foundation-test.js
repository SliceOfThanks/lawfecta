// Browser test of Step 1: the real widgets (through PHP), the real api and database, the member app and the admin area.
// Needs: tools/dbtest.sh run first, then tests/pw/server.ts running on port 8787.
// node tests/pw/foundation-test.js   (screenshots go to SHOTS, default ./shots)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }

async function open(browser, widget, uid, plan, opts) {
  const ctx = await browser.newContext(opts || { viewport: { width: 1200, height: 900 } });
  // Step 43: the folded sections of "Agreement and work" are open, as with "Open all sections" (the folded page has its own checks in engagements-test.js)
  await ctx.addInitScript((all) => { try { if (all) (localStorage.setItem("dela_eg_all", "1"), localStorage.setItem("dela_pf_all", "1")); else localStorage.removeItem("dela_eg_all"); } catch (e) { /* no storage */ } }, true);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept(d.type() === "prompt" ? "Checked in test" : undefined));
  // jsDelivr serves the repo files; here they come from this checkout
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    const rel = u.pathname.split("@")[1].split("/").slice(1).join("/");
    route.fulfill({ path: path.join(ROOT, rel), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=${plan}`);
  return { ctx, page };
}

// Text inside the DELA shadow root
// Opens a folded admin section by its id (sections remember their state only inside one browser)
async function unfold(page, id) {
  await dela(page).locator("#sec-" + id).evaluate((el, sid) => { if (el.hidden) el.parentElement.querySelector('button[aria-controls="sec-' + sid + '"]').click(); }, id);
  await page.waitForTimeout(200);
}

async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
async function click(page, name) { await dela(page).getByRole("button", { name, exact: true }).first().click(); }
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  for (;;) { const t = await text(page); if (t.includes(words)) return t; if (Date.now() > end) throw new Error("FAILED: never saw " + words); await page.waitForTimeout(150); }
}

(async () => {
  const browser = await chromium.launch();
  try {
    await sql("delete from staff_roles; delete from access_list; update plans set bd_plan_id = null");

    // Logged out
    let s = await open(browser, "DELA-App", 0, "");
    ok((await text(s.page)).includes("Log in to use Dela AI"), "logged-out members are asked to log in");
    await s.ctx.close();

    // First sign in, not on the list
    s = await open(browser, "DELA-App", 1, "");
    ok((await text(s.page)).includes("not open for your account yet"), "members off the access list see that Dela AI is not open yet");
    await s.ctx.close();

    // Claude's setup step: Stacey (BD member 1) becomes owner
    await sql("insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = 1");

    // Admin area
    s = await open(browser, "DELA-Admin", 1, "");
    let t = await text(s.page);
    // Step 98: the Team opens on To do, what waits on them
    ok(t.includes("To do") && t.includes("Waiting on the Team (") && t.includes("Daily summary"), "the admin area opens on To do, with the owner's daily summary card");
    await dela(s.page).getByRole("tab", { name: "Release Control" }).click();
    await waitFor(s.page, "Version history");
    t = await text(s.page);
    ok(t.includes("Release Control") && t.includes("Live setup") && t.includes("Version history"), "Release Control is one click away");
    ok(t.includes("One site for the pilot") && t.includes("Live: second copy, not set up") && t.includes("This site: ") && !t.includes("hirelegalhelp"), "with no second copy set up, Release Control says the pilot runs on one site");
    await dela(s.page).getByRole("tab", { name: "Overview" }).click();
    t = await text(s.page);
    ok(t.includes("Overview") && t.includes("Plans not linked to BD"), "owner opens the Overview");
    await s.page.screenshot({ path: path.join(SHOTS, "admin-overview.png"), fullPage: true });

    // BD styles do not leak into DELA
    const btnBg = await s.page.evaluate(() => getComputedStyle(document.querySelector(".dela-host").shadowRoot.querySelector("button")).backgroundColor);
    ok(btnBg !== "rgb(0, 255, 0)", "BD page styles cannot reach Dela AI buttons");

    // Access list: add a test attorney and a test freelancer
    await dela(s.page).getByRole("tab", { name: "Access list" }).click();
    await dela(s.page).getByLabel("BD member ID").fill("1100");
    await dela(s.page).getByLabel("Note").fill("Test attorney");
    await dela(s.page).getByRole("button", { name: "Add", exact: true }).click();
    await s.page.waitForTimeout(300);
    await dela(s.page).getByLabel("BD member ID").fill("1200");
    await dela(s.page).getByLabel("Note").fill("Test freelancer");
    await dela(s.page).getByRole("button", { name: "Add", exact: true }).click();
    await s.page.waitForTimeout(300);
    t = await text(s.page);
    ok(t.includes("Test attorney") && t.includes("Test freelancer"), "owner adds people to the access list");
    await s.page.screenshot({ path: path.join(SHOTS, "admin-access.png"), fullPage: true });

    // Guide: a plain manual, first section open, the rest fold open on Show
    await dela(s.page).getByRole("tab", { name: "Guide" }).click();
    t = await text(s.page);
    ok(t.includes("Start here") && t.includes("The pilot runs on one site, lawfecta.co") && !t.includes("Moves to Live") && t.includes("On this page"), "the Guide opens on Start here with other sections folded");
    await dela(s.page).getByRole("button", { name: "What a push moves" }).click();
    await s.page.waitForTimeout(300);
    ok((await text(s.page)).includes("A push never copies data from the test site to Live"), "the Guide's contents link opens and shows what a push moves to Live");
    await dela(s.page).getByRole("button", { name: "How a version gets to Live" }).click();
    await s.page.waitForTimeout(300);
    await s.page.screenshot({ path: path.join(SHOTS, "admin-guide.png"), fullPage: true });

    // Plans: link BD plans and change a price through a draft
    await dela(s.page).getByRole("tab", { name: "Plans" }).click();
    t = await text(s.page);
    ok(t.includes("Attorney plans") && t.includes("Freelancer plans") && t.includes("Proposals sent per month"), "plans show both sides with their own limits");
    await s.page.screenshot({ path: path.join(SHOTS, "admin-plans.png"), fullPage: true });
    await dela(s.page).getByRole("button", { name: "Edit" }).nth(2).click(); // Attorney Pro
    await dela(s.page).getByLabel("BD plan ID").fill("12");
    await dela(s.page).getByRole("button", { name: "Save link" }).click();
    await s.page.waitForTimeout(300);
    await dela(s.page).getByLabel("Monthly price in dollars").fill("54");
    await dela(s.page).getByLabel("Open Flex Gigs at one time limit").fill("12");
    await dela(s.page).getByRole("button", { name: "Save draft" }).click();
    await s.page.waitForTimeout(400);
    ok((await text(s.page)).includes("You are looking at a draft"), "a plan change starts as a draft");
    await dela(s.page).getByRole("button", { name: "Approve draft" }).click();
    await s.page.waitForTimeout(400);
    let rows = await sql("select monthly_cents from plan_versions where plan_code = 'att_pro' and status = 'approved'");
    ok(rows[0].monthly_cents === 5400, "approved draft sets the new price ($54)");
    rows = await sql("select bd_plan_id from plans where code = 'att_pro'");
    ok(String(rows[0].bd_plan_id) === "12", "BD plan 12 is linked to Attorney Pro");
    await sql("update plans set bd_plan_id = 20 where code = 'fl_free'");

    // Settings: change the gig length and see its history
    await dela(s.page).getByRole("tab", { name: "Settings" }).click();
    t = await text(s.page);
    ok(t.includes("Engagement money") && !t.includes("Smallest engagement allowed"), "settings groups start folded except the first");
    await unfold(s.page, "set_engagement_money");
    t = await text(s.page);
    ok(t.includes("Smallest engagement allowed"), "settings are grouped with plain labels and open with Show");
    await s.page.screenshot({ path: path.join(SHOTS, "admin-settings.png"), fullPage: true });
    const row = dela(s.page).locator("tr", { hasText: "Smallest engagement allowed" });
    await row.getByRole("button", { name: "Change" }).click();
    await dela(s.page).locator("td[colspan] input").first().fill("200");
    await dela(s.page).getByPlaceholder("Why (saved with the decision)").fill("Stacey approved $200 in test");
    await dela(s.page).getByRole("button", { name: "Save", exact: true }).click();
    await s.page.waitForTimeout(400);
    rows = await sql("select value from settings where key = 'engagement.minimum_cents'");
    ok(rows[0].value === 20000, "dollars typed in the admin area are saved as cents");

    // A setting with one value per plan shows each plan and saves each box (Stacey's recorder check 2026-11-05: "[object Object] minutes")
    await unfold(s.page, "set_process_recorder");
    t = await text(s.page);
    ok(!t.includes("[object Object]") && t.includes("Attorney Free: 20 minutes") && t.includes("Attorney Business: 60 minutes"), "per-plan settings read plainly");
    const rrow = dela(s.page).locator("tr", { hasText: "Longest recording per plan" });
    await rrow.getByRole("button", { name: "Change" }).click();
    await dela(s.page).getByLabel("Attorney Free", { exact: true }).fill("25");
    await dela(s.page).getByPlaceholder("Why (saved with the decision)").fill("Test");
    await dela(s.page).getByRole("button", { name: "Save", exact: true }).click();
    await s.page.waitForTimeout(400);
    rows = await sql("select value from settings where key = 'recorder.max_minutes'");
    ok(rows[0].value.att_free === 25 && rows[0].value.att_business === 60, "each plan's box saves its own number");

    // Tech catalog (Step 4): upload Stacey's CSV, preview, confirm, pause one tool
    await dela(s.page).getByRole("tab", { name: "Tech catalog" }).click();
    await waitFor(s.page, "Upload a new catalog");
    await dela(s.page).getByLabel("Tech catalog CSV").setInputFiles(path.join(__dirname, "..", "..", "data", "tech-catalog", "catalog-2026-11-05.csv"));
    await click(s.page, "Check the file");
    t = await waitFor(s.page, "This is the first catalog");
    ok(t.includes("33 tools will be added") && (await sql("select count(*)::int n from tech_catalog_versions where state = 'active'"))[0].n === 0, "the upload is previewed and nothing changes before Confirm");
    await click(s.page, "Confirm and replace the catalog");
    t = await waitFor(s.page, "Tools in the catalog now (33)");
    ok(t.includes("Clio Manage") && t.includes("In use"), "after Confirm the catalog lists every tool and the version is in use");
    await dela(s.page).locator("tr", { hasText: "Clio Manage" }).getByRole("button", { name: "Pause" }).click();
    await waitFor(s.page, "Clio Manage is paused");
    ok((await sql("select count(*)::int n from tech_catalog_events where tool_id = 'clio-manage' and action = 'paused'"))[0].n === 1, "a tool can be paused from the admin area");

    // Switches
    await dela(s.page).getByRole("tab", { name: "Switches" }).click();
    await dela(s.page).getByLabel("Dela AI help").selectOption("staff");
    await s.page.waitForTimeout(300);
    rows = await sql("select state from feature_switches where key = 'ai_generation'");
    ok(rows[0].state === "staff", "owner turns a switch on for the Lawfecta Team only");
    // Stacey 2026-11-12: sections A to Z with a shaded heading and a line saying what each is for, switches A to Z
    // inside a section, and a search box
    const sw = await s.page.evaluate(() => {
      const root = document.querySelector(".dela-host").shadowRoot;
      const bands = [...root.querySelectorAll("tr.sw-band")];
      const names = bands.map((b) => b.querySelector(".sw-name").textContent).filter((n) => n !== "Other");
      const firstRows = []; let el = bands[0].nextElementSibling;
      while (el && !el.classList.contains("sw-band")) { firstRows.push(el.querySelector("strong").textContent.toLowerCase()); el = el.nextElementSibling; }
      return { names, sortedNames: names.slice().sort((x, y) => x.toLowerCase() < y.toLowerCase() ? -1 : 1), firstRows, sortedRows: firstRows.slice().sort(),
        about: bands.every((b) => b.querySelector(".sw-about").textContent.length > 20), bg: getComputedStyle(bands[0].querySelector("th")).backgroundColor, card: getComputedStyle(root.querySelector(".card")).backgroundColor };
    });
    ok(sw.names.length >= 6 && JSON.stringify(sw.names) === JSON.stringify(sw.sortedNames) && sw.firstRows.length > 1 && JSON.stringify(sw.firstRows) === JSON.stringify(sw.sortedRows), "Switches: sections are A to Z and so are the switches inside one: " + sw.names.join(", "));
    ok(sw.about && sw.bg !== sw.card, "Switches: every section heading says what it is for and has its own background");
    await dela(s.page).getByLabel("Find a switch").fill("stripe");
    await s.page.waitForTimeout(200);
    t = await text(s.page);
    ok(t.includes("Real money through Stripe") && !t.includes("Member webhooks") && t.includes("switches shown"), "Switches: the search box narrows the list");
    await s.page.screenshot({ path: path.join(SHOTS, "admin-switches.png"), fullPage: true });
    await dela(s.page).getByLabel("Find a switch").fill("");
    await dela(s.page).getByRole("tab", { name: "Audit log" }).click();
    t = await text(s.page);
    ok(t.includes("switch changed") && t.includes("plan approved") && t.includes("setting changed"), "every change is in the audit log");
    await dela(s.page).getByRole("tab", { name: "Overview" }).click();
    await dela(s.page).getByRole("button", { name: "Send an in-app notice" }).click();
    await s.page.waitForTimeout(300);
    await s.ctx.close();

    // Attorney home
    s = await open(browser, "DELA-App", 1100, "12");
    t = await text(s.page);
    ok(t.includes("Plan. Delegate.") && t.includes("Verification") && t.includes("Attorney Pro"), "attorney sees Attorney Dela AI on their plan");
    ok(t.includes("Delegate") && t.includes("Talent"), "attorney has the attorney tabs");
    ok(t.includes(" of 12 available") && !t.includes("Proposals sent per month"), "attorney sees attorney limits only, with the approved change");
    ok(!t.includes("Dela AI is for operations work"), "Home has no client information banner; it shows where people type (Stacey 2026-11-05)");
    ok(t.includes("Test site"), "the test site badge shows");
    await s.page.screenshot({ path: path.join(SHOTS, "attorney-home.png"), fullPage: true });
    await dela(s.page).getByRole("button", { name: "Talent" }).click();
    ok((await text(s.page)).includes("trusted bench"), "attorney tabs open their sections");
    await s.ctx.close();

    // Freelancer home on a phone
    s = await open(browser, "DELA-App", 1200, "20", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    t = await text(s.page);
    ok(t.includes("Your match checklist") && t.includes("5 of 5 left this month") && t.includes("Earnings") && !t.includes("Talent"), "freelancer sees Freelancer Dela AI, its own tabs and 5 proposals a month");
    const wide = await s.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    ok(!wide, "no sideways scrolling on a phone");
    await s.page.screenshot({ path: path.join(SHOTS, "freelancer-home-phone.png"), fullPage: true });
    await s.ctx.close();

    // Owner gives the freelancer an attorney side too; they can switch
    await sql("select dela_admin_grant_side((select person_id from staff_roles where role = 'owner' limit 1), 1200, 'attorney', 'att_plus')");
    s = await open(browser, "DELA-App", 1200, "20");
    await text(s.page);
    await dela(s.page).getByRole("button", { name: "Attorney", exact: true }).click();
    await s.page.waitForTimeout(400);
    t = await text(s.page);
    ok(t.includes("Verification") && t.includes("Attorney Plus"), "a member with both sides switches to Attorney Dela AI");
    // Fix (step 113 test, 2026-12-11): a page opened again (a link, a reload) signs in again; it stays in Attorney DELA
    await s.page.goto(s.page.url().replace(/([?&])tab=[^&]*&?/, "$1") );
    t = await text(s.page);
    for (let i = 0; i < 20 && !t.includes("Attorney Plus"); i++) { await s.page.waitForTimeout(200); t = await text(s.page); }
    ok(t.includes("Attorney Plus"), "a page opened again keeps the workspace the member chose last");
    await s.ctx.close();

    // Owner sees the notice and the admin link
    s = await open(browser, "DELA-App", 1, "");
    t = await text(s.page);
    ok(t.includes("Almost there"), "owner without a plan sees the setup message");
    await dela(s.page).getByRole("button", { name: "Account menu" }).click();
    ok((await text(s.page)).includes("Admin area"), "the account menu has the admin link for the Lawfecta Team");
    await dela(s.page).locator("button.bell[aria-label^=Notifications]").first().click();
    await s.page.waitForTimeout(400);
    ok((await text(s.page)).includes("Dela AI test notice"), "the test notice arrives in Notices");
    await s.page.screenshot({ path: path.join(SHOTS, "notices.png") });
    await s.ctx.close();

    // Release Control: password, report, tested, code, push, progress, watch, history, go back, activity, setup
    const CI = "browser-test-ci-secret-0123456789abcdefgh";
    const ci = (p, b) => fetch(BASE + "/api" + p, { method: "POST", headers: { "content-type": "application/json", "x-dela-ci": CI }, body: JSON.stringify(b) }).then((r) => r.json());
    await sql("delete from release_codes; delete from release_approvals; update releases set previous_release_id = null; delete from releases; delete from release_password");
    await sql("select dela_release_record('v0.1.0', repeat('e', 40), 'api-0.3.0', array['0001_foundation_tables.sql'], 'Step 1 foundation: sign in, plans, admin area', 'https://github.com/SliceOfThanks/lawfecta/actions/runs/1')");
    await sql("update releases set status = 'live', live_at = now() - interval '1 day' where version = 'v0.1.0'");
    await sql("select dela_release_record('v0.2.0', repeat('f', 40), 'api-0.4.0', array['0001_foundation_tables.sql', '0010_release_control.sql'], 'Release Control dashboard for pushes and going back', 'https://github.com/SliceOfThanks/lawfecta/actions/runs/2')");
    s = await open(browser, "DELA-Admin", 1, "&tab=control");
    t = await text(s.page);
    ok(t.includes("Built on the test site") && t.includes("v0.2.0") && t.includes("Set your release password"), "Release Control shows the next version and asks for a release password");
    ok(t.includes("Tick that you tested it") && t.includes("The ChatGPT test report is not saved yet"), "it says plainly why Push is not ready");
    ok(t.includes("1 addition (0010_release_control.sql)") && t.includes("going back stays safe"), "database changes and going back are explained");
    // Help: every section and number has a "?" that explains it in plain words
    ok(!t.includes("Emails that failed for good"), "help text stays closed until asked for");
    await dela(s.page).locator(".kv > div", { hasText: "Problems, last 24 hours" }).first().getByRole("button", { name: "What does this mean?" }).click();
    ok((await text(s.page)).includes("Emails that failed for good"), "the ? next to Problems explains what the number means");
    await dela(s.page).locator(".kv > div", { hasText: "Problems, last 24 hours" }).first().getByRole("button", { name: "What does this mean?" }).click();
    ok(!(await text(s.page)).includes("Emails that failed for good"), "clicking ? again closes the help");
    ok((await dela(s.page).getByRole("button", { name: "What does this mean?" }).count()) >= 15, "help buttons on every section and number");
    // Folding sections: Activity starts closed, opens with Show, and stays open after the page refreshes
    ok(!t.includes("From the audit log"), "Activity starts folded");
    await dela(s.page).locator("#activity").getByRole("button", { name: "Show" }).click();
    ok((await text(s.page)).includes("From the audit log"), "Show opens a folded section");
    await dela(s.page).getByLabel("New release password", { exact: true }).fill("Lawfecta-Release-01");
    await dela(s.page).getByLabel("Repeat new release password").fill("Lawfecta-Release-01");
    await dela(s.page).getByRole("button", { name: "Save password" }).click();
    await s.page.waitForTimeout(500);
    ok((await text(s.page)).includes("Change your release password"), "release password saved");
    await dela(s.page).getByLabel("I tested v0.2.0 on the test site").check();
    await s.page.waitForTimeout(500);
    ok(await dela(s.page).getByRole("button", { name: "Push to Live" }).isDisabled(), "Push stays off until the ChatGPT report is saved");
    await sql("select dela_release_attach_report((select id from releases where version = 'v0.2.0'), 'PASS: both sides, mistakes and misuse')");
    await sql(`update settings set value = '"brevo"' where key = 'email.sender'`);
    await dela(s.page).getByRole("tab", { name: "Release Control" }).click();
    await s.page.waitForTimeout(500);
    ok(!(await dela(s.page).getByRole("button", { name: "Push to Live" }).isDisabled()), "Push is ready once tested, with the report saved");
    await s.page.screenshot({ path: path.join(SHOTS, "control-ready.png"), fullPage: true });

    await dela(s.page).getByRole("button", { name: "Push to Live" }).click();
    await dela(s.page).getByLabel("Release password", { exact: true }).fill("not-the-password");
    await dela(s.page).getByRole("button", { name: "Continue" }).click();
    await s.page.waitForTimeout(500);
    ok((await text(s.page)).includes("That release password is not right"), "wrong release password is refused before any code is sent");
    await dela(s.page).getByRole("button", { name: "Push to Live" }).click();
    await dela(s.page).getByLabel("Release password", { exact: true }).fill("Lawfecta-Release-01");
    await dela(s.page).getByRole("button", { name: "Continue" }).click();
    await s.page.waitForTimeout(500);
    t = await text(s.page);
    ok(t.includes("We sent a 6 digit code to your email (m***@test.invalid)"), "a code is sent to the owner's email, shown masked");
    await s.page.screenshot({ path: path.join(SHOTS, "control-code.png"), fullPage: false });
    rows = await sql("select payload->>'code' as code from jobs where kind = 'send_code' order by created_at desc limit 1");
    const theCode = rows[0].code;
    await dela(s.page).getByLabel("6 digit code").fill(theCode === "000000" ? "000001" : "000000");
    await dela(s.page).getByRole("button", { name: "Push v0.2.0 to Live" }).click();
    await s.page.waitForTimeout(500);
    ok((await text(s.page)).includes("That code is not right") && (await text(s.page)).includes("6 digit code"), "a wrong code is refused and the code box stays open");
    await dela(s.page).getByLabel("6 digit code").fill(theCode);
    await dela(s.page).getByRole("button", { name: "Push v0.2.0 to Live" }).click();
    await s.page.waitForTimeout(700);
    t = await text(s.page);
    ok(t.includes("Push started") && t.includes("Waiting for GitHub to start"), "right code and password start the push");

    // GitHub's part: claim the approval, report steps, finish
    const disp = await (await fetch(BASE + "/test/dispatch")).json();
    const relId = Number(disp.inputs.release_id);
    const claim = await ci("/release/claim", { release_id: relId, nonce: disp.inputs.nonce });
    ok(claim.ok && claim.watch_minutes === 15, "GitHub claims the approval and is told to watch for 15 minutes");
    await ci("/release/step", { release_id: relId, key: "approval", text: "Your one-use approval checked: push v0.2.0" });
    await ci("/release/step", { release_id: relId, key: "tests", text: "Automatic tests passed for this exact version" });
    await dela(s.page).getByRole("tab", { name: "Release Control" }).click();
    await s.page.waitForTimeout(600);
    t = await text(s.page);
    ok(t.includes("Pushing v0.2.0") && t.includes("Automatic tests passed for this exact version"), "progress shows each step as it happens");
    await s.page.screenshot({ path: path.join(SHOTS, "control-pushing.png"), fullPage: true });
    for (const k of ["database", "api", "switch", "health"]) await ci("/release/step", { release_id: relId, key: k, text: "Step " + k + " done" });
    await ci("/release/finish", { release_id: relId, ok: true, log: "all steps done", live_ref: "abcdefghijklmnopqrst" });
    await ci("/release/step", { release_id: relId, key: "watch", text: "Watching Live for 15 minutes" });
    await dela(s.page).getByRole("tab", { name: "Release Control" }).click();
    await s.page.waitForTimeout(600);
    t = await text(s.page);
    ok(t.includes("Live, being watched") && t.includes("Watching, 15 minutes left"), "after the push Live is shown as being watched");
    ok(t.includes("Was live before") && t.includes("Safe to go back"), "the earlier version can be gone back to");

    // Go back to v0.1.0 (email turned off: password alone, and the page says why)
    await sql(`update settings set value = '"log"' where key = 'email.sender'`);
    await dela(s.page).getByRole("tab", { name: "Release Control" }).click();
    await s.page.waitForTimeout(500);
    ok((await text(s.page)).includes("Push codes are on, but email and text are not set up yet"), "the page says when codes are waiting on email setup");
    await dela(s.page).getByRole("button", { name: "Go back to this" }).click();
    await dela(s.page).getByLabel("Release password", { exact: true }).fill("Lawfecta-Release-01");
    await dela(s.page).getByRole("button", { name: "Continue" }).click();
    await s.page.waitForTimeout(700);
    ok((await text(s.page)).includes("Going back started"), "going back needs only two clicks and the password");
    const disp2 = await (await fetch(BASE + "/test/dispatch")).json();
    ok(disp2.inputs.action === "rollback", "GitHub is asked to go back");
    const tick = await ci("/release/watch", { release_id: relId, ok: true });
    ok(tick.continue === false, "the watch of v0.2.0 is told to stop for the go back");
    await ci("/release/watch-end", { release_id: relId, result: "stopped", log: "stopped" });
    const back = Number(disp2.inputs.release_id);
    await ci("/release/claim", { release_id: back, nonce: disp2.inputs.nonce });
    await ci("/release/finish", { release_id: back, ok: true, log: "back" });
    await dela(s.page).getByRole("tab", { name: "Release Control" }).click();
    await s.page.waitForTimeout(600);
    rows = await sql("select version, status from releases order by id");
    ok(rows[0].status === "live" && rows[1].status === "replaced", "v0.1.0 is live again and v0.2.0 is kept for later");
    await dela(s.page).getByRole("button", { name: "Go backs" }).click();
    await s.page.waitForTimeout(300);
    t = await text(s.page);
    ok(t.includes("Go back approved: v0.1.0") && !t.includes("Code sent for a push"), "activity filters to go backs");
    await dela(s.page).getByRole("button", { name: "Security" }).click();
    await s.page.waitForTimeout(300);
    t = await text(s.page);
    ok(t.includes("Wrong release password or code") && t.includes("Code sent for a push"), "security activity shows wrong tries and codes");

    // Live setup
    t = await text(s.page);
    ok(t.includes("Live project ID entered") && t.includes("GitHub accepts the push token"), "Live setup lists what is done and what is left");
    await s.page.screenshot({ path: path.join(SHOTS, "control-after.png"), fullPage: true });
    await dela(s.page).getByLabel("Live project ID").fill("NOT-A-REF");
    await dela(s.page).getByRole("button", { name: "Save", exact: true }).click();
    await s.page.waitForTimeout(400);
    ok((await text(s.page)).includes("20 small letters and numbers"), "a wrong Live project ID is refused");
    rows = await sql("select value from settings where key = 'live.project_ref'");
    ok(rows[0].value === "abcdefghijklmnopqrst", "the Live project ID from the first push is kept");
    await s.ctx.close();

    // Release Control on a phone
    s = await open(browser, "DELA-Admin", 1, "&tab=control", { viewport: { width: 390, height: 844 } });
    await text(s.page);
    const sideways = await s.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    ok(!sideways, "Release Control has no sideways scrolling on a phone");
    await s.page.screenshot({ path: path.join(SHOTS, "control-phone.png"), fullPage: true });
    await s.ctx.close();
    await sql("update releases set watch_result = 'passed' where watch_result = ''");

    // Emergency pause: owner pauses everything, a member sees the pause message, then it is turned back on
    s = await open(browser, "DELA-Admin", 1, "&tab=control");
    await text(s.page);
    await dela(s.page).getByRole("tab", { name: "Overview" }).click();
    await s.page.waitForTimeout(400);
    await dela(s.page).getByRole("button", { name: "All of Dela AI", exact: true }).click();
    await s.page.waitForTimeout(600);
    ok((await text(s.page)).includes("Dela AI is paused for members right now"), "owner pauses all of Dela AI from the Overview");
    await s.page.screenshot({ path: path.join(SHOTS, "admin-emergency.png"), fullPage: false });
    const m = await open(browser, "DELA-App", 1200, "20");
    ok((await text(m.page)).includes("Dela AI is paused for a moment"), "members see the pause message");
    await m.ctx.close();
    await dela(s.page).getByRole("button", { name: "Paused: All of Dela AI" }).click();
    await s.page.waitForTimeout(600);
    ok(!(await text(s.page)).includes("Dela AI is paused for members right now"), "owner turns Dela AI back on");

    // Undo a setting change from its history
    await sql("select dela_admin_set_setting((select person_id from staff_roles where role = 'owner' limit 1), 'engagement.minimum_cents', '30000', 'O', 'try $300')");
    await dela(s.page).getByRole("tab", { name: "Settings" }).click();
    await unfold(s.page, "set_engagement_money");
    const r2 = dela(s.page).locator("tr", { hasText: "Smallest engagement allowed" });
    await r2.getByRole("button", { name: "Change" }).click();
    await dela(s.page).getByRole("button", { name: "History" }).click();
    await s.page.waitForTimeout(500);
    await dela(s.page).getByRole("button", { name: "Undo" }).first().click();
    await s.page.waitForTimeout(500);
    rows = await sql("select value from settings where key = 'engagement.minimum_cents'");
    ok(rows[0].value === 20000, "undo puts the minimum back to the value before the last change");
    await s.ctx.close();

    // Two saved website logins in one browser (an older test account and the owner): DELA signs nobody in and says how to fix it
    s = await open(browser, "DELA-Admin", 1, "&tab=control&cookie=" + encodeURIComponent("userid=688; PHPSESSID=x; userid=1"));
    t = await text(s.page);
    ok(t.includes("Two website logins in this browser") && t.includes("688 and 1") && !t.includes("Release Control"), "two saved logins: the admin area refuses and explains");
    await s.ctx.close();
    s = await open(browser, "DELA-App", 1100, "12&cookie=" + encodeURIComponent("userid=1100; userid=1200"));
    ok((await text(s.page)).includes("Two website logins in this browser"), "two saved logins: the member app refuses and explains");
    await s.ctx.close();
    s = await open(browser, "DELA-Admin", 1, "&tab=control&cookie=" + encodeURIComponent("userid=1; userid=1"));
    ok((await text(s.page)).includes("Release Control"), "the same login saved twice still signs in");
    await s.ctx.close();

    // A member cannot open the admin area
    s = await open(browser, "DELA-Admin", 1100, "12&tab=control");
    t = await text(s.page);
    ok(t.includes("Lawfecta Team only"), "members cannot open the admin area");
    ok(t.includes("You are signed in as") && t.includes("BD member 1100"), "the refusal says which account this browser is signed in with");
    // Stacey 2026-11-19: the screen has its own "Sign out" (signed in as someone else) and "Log in" (not signed in)
    ok(await dela(s.page).getByRole("button", { name: "Sign out", exact: true }).count() === 1 && await dela(s.page).locator("#gate-login").count() === 0 && await dela(s.page).locator("#gate-dela").getAttribute("href") === "/dela", "a member on the admin page gets Sign out and a way to Dela AI");
    await dela(s.page).getByRole("button", { name: "Sign out", exact: true }).click();
    await s.page.waitForURL(/logout/, { timeout: 8000 }).catch(() => {});
    ok(/logout/.test(s.page.url()), "Sign out ends the session and goes to the website's log out page (" + s.page.url() + ")");
    await s.ctx.close();
    s = await open(browser, "DELA-Admin", 0, "");
    t = await text(s.page);
    ok(t.includes("Lawfecta Team only") && await dela(s.page).locator("#gate-login").count() === 1 && /login/.test(await dela(s.page).locator("#gate-login").getAttribute("href")) && await dela(s.page).getByRole("button", { name: "Sign out", exact: true }).count() === 0, "not signed in: the admin page offers Log in, and no Sign out");
    await s.ctx.close();

    // Removing access takes effect on the next page load
    await sql("select dela_admin_access_revoke((select person_id from staff_roles where role = 'owner' limit 1), (select id from access_list where bd_member_id = 1100 and revoked_at is null))");
    s = await open(browser, "DELA-App", 1100, "12");
    ok((await text(s.page)).includes("not open for your account yet"), "removed member is turned away");
    await s.ctx.close();

    console.log("\n" + passed + " browser checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
