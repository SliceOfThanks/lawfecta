// Browser test of the Team help in the admin area (2026-11-29): seven pages (To do, Verification, Agencies, Tech catalog,
// Dela AI training, Jobs, Release Control) each have a "How this page works" panel at the top. It starts closed, opens to show its text,
// names buttons and cards that are really on the page, and this browser remembers it open or closed per page.
// The Guide page lists the seven topics. A member who is not on the Lawfecta Team never sees the admin area.
//   node tests/pw/admin-help-test.js   (with tests/pw/server.ts running)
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
async function context(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await ctx.route("https://fonts.googleapis.com/**", (r) => r.abort());
  return ctx;
}
async function load(page, widget, uid, query) {
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=${query || ""}`);
  return text(page);
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
// The page's words without the help panel, so a name is checked against the screen, not against the help itself
async function screenText(page) {
  return page.evaluate(() => {
    const d = document.querySelector(".dela-host").shadowRoot.querySelector(".dela").cloneNode(true);
    d.querySelectorAll("[id^=pg-]").forEach((x) => x.remove());
    return d.textContent;
  });
}
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
const dela = (page) => page.locator(".dela-host");

const OWN = 4990, MEM = 4991;
// For each page: the tab, a word that says it has loaded, and two names the help uses that must be on the screen
const PAGES = [
  ["todo", "Waiting on the Team", ["Daily summary", "Save my choices"]],
  ["verify", "Freelancer LinkedIn checks", ["Freelancer LinkedIn checks", "Attorney licenses"]],
  ["agencies", "Agency benches and splits", ["Agency benches and splits", "Bench assignments"]],
  ["catalog", "Add a help address", ["Help addresses Dela AI reads", "Add and confirm"]],
  ["jobs", "Guided path for new attorneys", ["Job problems", "Guided path for new attorneys"]],
  ["training", "While it is off, Dela AI uses nothing from this page", ["Category training", "State rules"]],
  ["control", "Version history", ["Version history", "Activity"]],
];

(async () => {
  const browser = await chromium.launch();
  let ctx;
  try {
    for (const [bd, name, side, plan] of [[OWN, "Hana Helpowner", "attorney", "att_free"], [MEM, "Milo Member", "freelancer", "fl_free"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    await sql(`insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = ${OWN} and not exists (select 1 from staff_roles r where r.person_id = people.id and r.role = 'owner' and r.revoked_at is null); select 1`);

    // ---------- 1. As the owner: each of the seven pages has the panel, closed at first ----------
    ctx = await context(browser);
    let page = await ctx.newPage();
    page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
    page.on("dialog", (d) => d.accept());
    for (const [tab, loaded, names] of PAGES) {
      await load(page, "DELA-Admin", OWN, "&tab=" + tab);
      await waitFor(page, loaded);
      const btn = dela(page).locator("#pg-" + tab + "-btn");
      ok(await btn.count() === 1 && (await btn.innerText()).trim() === "How this page works", tab + ": the page has a \"How this page works\" button");
      ok(await btn.getAttribute("aria-expanded") === "false" && await dela(page).locator("#pg-" + tab + "-body").isHidden(), tab + ": the panel starts closed");
      const top = await page.evaluate((id) => { const r = document.querySelector(".dela-host").shadowRoot; const p = r.getElementById(id); const c = [].filter.call(r.querySelectorAll(".card"), (x) => x.offsetParent); return c[0] === p; }, "pg-" + tab);
      ok(top, tab + ": the panel is the first card on the page");
      await btn.click();
      const body = dela(page).locator("#pg-" + tab + "-body");
      ok(await body.isVisible() && await btn.getAttribute("aria-expanded") === "true", tab + ": clicking the button opens the panel");
      const lines = await body.locator("li").allInnerTexts();
      ok(lines.length >= 4 && lines.length <= 8, tab + ": the panel has 4 to 8 lines (" + lines.length + ")");
      const all = lines.join(" ");
      ok(!all.includes("—"), tab + ": no em dashes in the help");
      // QA review N4 and N5: no "tell Claude", and no numbers written in that belong to settings
      ok(!/tell Claude/i.test(all) && !/every 6 hours|10 minute call|Five wrong tries|30 minutes|more than 10 minutes/.test(all), tab + ": the help says \"open Claude Code\" and writes no fixed numbers for settings");
      const screen = await screenText(page);
      for (const n of names) ok(all.includes(n) && screen.includes(n), tab + ": the help names \"" + n + "\" and the page shows it");
      await page.screenshot({ path: path.join(SHOTS, "admin-help-" + tab + ".png") });
      // Close it again, except on Verification, which stays open to check it is remembered
      if (tab !== "verify") { await btn.click(); ok(await body.isHidden(), tab + ": clicking again closes it"); }
    }

    // ---------- 2. The choice is remembered per page, in this browser ----------
    await load(page, "DELA-Admin", OWN, "&tab=verify");
    await waitFor(page, "Freelancer LinkedIn checks");
    ok(await dela(page).locator("#pg-verify-body").isVisible() && (await dela(page).locator("#pg-verify-btn").innerText()).includes("Hide"), "Verification's panel is still open after the page loads again");
    await load(page, "DELA-Admin", OWN, "&tab=jobs");
    await waitFor(page, "Job problems");
    ok(await dela(page).locator("#pg-jobs-body").isHidden(), "Jobs' panel stays closed: the choice is kept per page");

    // ---------- 2b. QA review N3: on Switches, "staff" names the test accounts for the four switches that reach them ----------
    await load(page, "DELA-Admin", OWN, "&tab=switches");
    await waitFor(page, "Features that are built stay off");
    const optText = async (key) => page.evaluate((k) => { const r = document.querySelector(".dela-host").shadowRoot; const row = [].filter.call(r.querySelectorAll("tr"), (x) => x.textContent.includes(k))[0]; const o = row && row.querySelector("select option[value=staff]"); return o ? o.textContent : ""; }, key);
    for (const k of ["guided_onboarding", "onboarding_nudges", "proposals_while_checking", "tool_reading"]) ok((await optText(k)) === "Lawfecta Team and test accounts", k + ": \"staff\" reads \"Lawfecta Team and test accounts\"");
    ok((await optText("community")) === "Lawfecta Team only", "other switches keep \"Lawfecta Team only\"");

    // ---------- 3. The Guide page lists the seven topics ----------
    await load(page, "DELA-Admin", OWN, "&tab=guide");
    await waitFor(page, "Help on each page");
    await dela(page).getByRole("button", { name: "Help on each page", exact: true }).first().click();
    const g = await waitFor(page, "Seven pages have a \"How this page works\" button");
    ok(["To do", "Verification", "Agencies", "Tech catalog", "Dela AI training", "Jobs", "Release Control"].every((x) => g.includes(x)), "the Guide's section names all seven pages");
    await ctx.close();

    // ---------- 4. A member who is not on the Team never sees the admin area or its help ----------
    ctx = await context(browser);
    page = await ctx.newPage();
    page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
    const t = await load(page, "DELA-Admin", MEM, "&tab=todo");
    ok(t.includes("Lawfecta Team only") && !t.includes("How this page works") && !t.includes("Daily summary"), "a member who is not on the Team sees \"Lawfecta Team only\" and no admin page or help");
    await ctx.close();
    console.log("\nAll " + passed + " checks passed.");
  } catch (e) {
    console.error(e.message || e);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
