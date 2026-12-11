// Browser test of step 112 (docs/briefs/step-112-promotions-on-profile.md, Stacey 2026-12-10): freelancers and agencies
// add promotions from the Profile. The editor has a "Your promotions" card ("Add a promotion on the Lawfecta website",
// "Manage my promotions", "See my promotions on my profile"); the profile page has a Promotions tab. The tab shows to
// attorneys (and in "Preview as attorney") only when the member has a current promotion; the member always sees it while
// editing, so they can add one. Pro may add; Plus sees "comes with the Pro membership". Switch fl_promotions; off, none of it.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/promotions-card-test.js
const { chromium } = require("playwright");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }

async function open(browser, uid, plan, query) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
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
const attr = (page, sel, a) => page.evaluate(([s, a]) => { const e = document.querySelector(".dela-host").shadowRoot.querySelector(s); return e ? e.getAttribute(a) : null; }, [sel, a]);
const has = async (page, sel) => (await attr(page, sel, "id")) !== null || (await page.evaluate((s) => !!document.querySelector(".dela-host").shadowRoot.querySelector(s), sel));
const shot = async (page, sel, name) => { if (process.env.SHOTS) await (await page.evaluateHandle((s) => document.querySelector(".dela-host").shadowRoot.querySelector(s), sel)).asElement().screenshot({ path: path.join(process.env.SHOTS, name) }); };

(async () => {
  const browser = await chromium.launch();
  try {
    await sql(`update feature_switches set state = 'everyone' where key in ('profiles', 'community', 'fl_promotions');
      insert into people (bd_member_id, display_name, email) values (2701, 'Pia Promo', 'pia@login.invalid'), (2702, 'Ned None', 'ned@login.invalid'), (2703, 'Pat Plus', 'pat@login.invalid'), (2704, 'Ann Attorney', 'ann@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = 2701), 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = 2702), 'freelancer', 'fl_business', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = 2703), 'freelancer', 'fl_plus', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = 2704), 'attorney', 'att_plus', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (2701, 'access'), (2702, 'access'), (2703, 'access'), (2704, 'access') on conflict do nothing; select 1`);

    // ---------- A Pro freelancer with a current promotion ----------
    let s = await open(browser, 2701, "", "tab=profile");
    let p = s.page;
    let t = await waitFor(p, "Your promotions");
    ok(t.includes("Post an offer for attorneys"), "the editor has the Your promotions card with what it is for");
    await shot(p, "#sec-promotions", "promotions-card-pro.png");
    ok(await attr(p, "#pf-promotions-write", "href") === "/account/promotions/add" && await attr(p, "#pf-promotions-write", "target") === "_blank", "Add a promotion opens the website's add page in a new tab");
    ok(await attr(p, "#pf-promotions-manage", "href") === "/account/promotions/view", "Manage my promotions opens the website's list");
    ok(!t.includes("comes with the Pro membership"), "no upgrade note on Pro");
    await dela(p).locator("#pf-promotions-see").click();
    t = await waitFor(p, "Editing your profile");
    t = await waitFor(p, "New client discount");
    ok(await attr(p, "#tp-tab-promotions", "aria-selected") === "true" && t.includes("Promotions (1)") && t.includes("FIRST10"), "See my promotions opens the profile on its Promotions tab, with the promotion");
    ok(await attr(p, "#tp-promotion-write", "href") === "/account/promotions/add", "the tab has the same Add button while editing");
    await dela(p).locator("#tp-tab-services").click();
    t = await text(p);
    ok(!t.includes("FIRST10"), "the Services tab no longer repeats the promotions");
    await dela(p).locator("#tp-mode-preview").click();
    t = await waitFor(p, "Previewing as an attorney");
    ok(await has(p, "#tp-tab-promotions") && !(await has(p, "#tp-promotion-write")), "attorney preview: the Promotions tab shows (there is a promotion), without the Add button");
    await dela(p).locator("#tp-tab-overview").click();
    await waitFor(p, "Current promotion");
    await dela(p).locator("#tp-see-promotions").click();
    await p.waitForTimeout(200);
    ok(await attr(p, "#tp-tab-promotions", "aria-selected") === "true", "Overview: \"See promotions\" opens the Promotions tab (it opened Services before)");
    await s.ctx.close();

    // ---------- A Business freelancer with no promotion ----------
    s = await open(browser, 2702, "", "tab=profile");
    p = s.page;
    await waitFor(p, "Your promotions");
    await dela(p).locator("#pf-promotions-see").click();
    t = await waitFor(p, "You have no current promotions");
    ok(t.includes("Attorneys do not see this tab until you add one.") && await has(p, "#tp-promotion-write"), "editing: the empty Promotions tab shows to the member, with the Add button");
    await shot(p, "#tp-panel", "promotions-tab-empty.png");
    await dela(p).locator("#tp-mode-preview").click();
    await waitFor(p, "Previewing as an attorney");
    ok(!(await has(p, "#tp-tab-promotions")), "attorney preview: no Promotions tab when there is no promotion");
    await s.ctx.close();

    // ---------- A Plus freelancer: the plan note ----------
    s = await open(browser, 2703, "", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your promotions");
    ok(t.includes("Adding promotions on the Lawfecta website comes with the Pro membership or higher on the website."), "Plus: the upgrade note names Pro");
    ok(await attr(p, "#pf-promotions-upgrade", "href") === "/account/upgrade" && !(await has(p, "#pf-promotions-write")), "an upgrade button, no add button");
    await shot(p, "#sec-promotions", "promotions-card-plus.png");
    await s.ctx.close();

    // ---------- A website Plus plan (7) refuses promotions, whatever the DELA plan ----------
    s = await open(browser, 2701, "7", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your promotions");
    ok(t.includes("comes with the Pro membership") && !(await has(p, "#pf-promotions-write")), "Dela AI Pro on a website Plus plan: the upgrade note, no add button");
    await s.ctx.close();

    // ---------- An attorney: no card ----------
    s = await open(browser, 2704, "", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your profile");
    ok(!t.includes("Your promotions") && !(await has(p, "#sec-promotions")), "attorneys have no promotions card");
    await s.ctx.close();

    // ---------- Both website addresses emptied: the card says it is being set up ----------
    await sql(`update settings set value = '""' where key in ('bd.promotions_write_path', 'bd.promotions_manage_path'); select 1`);
    s = await open(browser, 2701, "", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your promotions");
    ok(t.includes("Adding a promotion from here is being set up.") && !(await has(p, "#pf-promotions-write")) && !(await has(p, "#pf-promotions-manage")) && await has(p, "#pf-promotions-see"), "no addresses: no website buttons, a note, and See my promotions");
    await s.ctx.close();
    await sql(`update settings set value = '"/account/promotions/add"' where key = 'bd.promotions_write_path'; update settings set value = '"/account/promotions/view"' where key = 'bd.promotions_manage_path'; select 1`);

    // ---------- Switch off: no card, and no empty tab ----------
    await sql(`update feature_switches set state = 'off' where key = 'fl_promotions'; select 1`);
    s = await open(browser, 2702, "", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your profile");
    ok(!t.includes("Your promotions") && !(await has(p, "#sec-promotions")), "switch off: no promotions card");
    await s.ctx.close();
    s = await open(browser, 2701, "", "tab=profile");
    p = s.page;
    await waitFor(p, "Your profile");
    ok(!(await has(p, "#sec-promotions")), "switch off: no card for a Pro member either");
    await dela(p).locator("#prof-live").click();
    t = await waitFor(p, "At a glance");
    ok(!(await has(p, "#tp-tab-promotions")), "switch off: the profile page has no Promotions tab, even with a promotion");
    await dela(p).locator("#tp-tab-services").click();
    t = await waitFor(p, "FIRST10");
    ok(t.includes("New client discount"), "switch off: promotions stay inside Services, as before step 112");
    await s.ctx.close();
    // Later suites run on the same database: the switch is left off, as a new site has it
    console.log(passed + " passed");
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
