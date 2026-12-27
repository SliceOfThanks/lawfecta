// Browser test of step 112 (docs/briefs/step-112-promotions-on-profile.md, Stacey 2026-12-10) and 112b
// (docs/briefs/step-112b-promotion-editor.md, Stacey 2026-12-11: post types are built into /dela): freelancers and
// agencies add, change and remove promotions in DELA's promotion form. The editor has a "Your promotions" card ("Add a
// promotion", the member's list with Edit and Remove, "See my promotions on my profile"); the profile page has a
// Promotions tab. Nothing links to the website's member pages (/account/...). The tab shows to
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
    ok(await has(p, "#pf-promotions-add") && !(await has(p, "#pf-promotions-write")) && !(await has(p, "#pf-promotions-manage")), "Pro: an Add a promotion button, and no website links");
    // Step 112c (Stacey 2026-12-14: "I cannot find it"): Profile sections on the left has a Promotions item that moves to the card.
    ok(await has(p, "#pf-nav-promotions"), "step 112c: Profile sections has a Promotions item");
    await p.evaluate(() => window.scrollTo(0, 0));
    await dela(p).locator("#pf-nav-promotions").click();
    await p.waitForTimeout(400);
    ok(await p.evaluate(() => { const c = document.querySelector(".dela-host").shadowRoot.querySelector("#sec-promotions"); const r = c.getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; }), "step 112c: clicking Promotions brings the Your promotions card into view");
    ok(await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const a = r.activeElement; return !!a && a.tagName === "H2" && a.textContent.includes("Your promotions"); }), "step 112c: the card's heading has the focus, for keyboard and screen reader users");
    t = await waitFor(p, "My promotions");
    ok(t.includes("New client discount") && t.includes("Current") && t.includes("Code FIRST10"), "the card lists the member's own promotion");
    ok(!(await p.evaluate(() => [...document.querySelector(".dela-host").shadowRoot.querySelectorAll("a[href]")].some((a) => a.getAttribute("href").includes("/account/promotions")))), "no link anywhere to the website's promotion pages");
    ok(!t.includes("comes with the Pro membership"), "no upgrade note on Pro");
    await dela(p).locator("#pf-promotions-see").click();
    t = await waitFor(p, "Editing your profile");
    t = await waitFor(p, "New client discount");
    ok(await attr(p, "#tp-tab-promotions", "aria-selected") === "true" && t.includes("Promotions (1)") && t.includes("FIRST10"), "See my promotions opens the profile on its Promotions tab, with the promotion");
    ok(await has(p, "#tp-promotion-add"), "the tab has the same Add button while editing");
    await dela(p).locator("#tp-tab-services").click();
    t = await text(p);
    ok(!t.includes("FIRST10"), "the Services tab no longer repeats the promotions");
    await dela(p).locator("#tp-mode-preview").click();
    t = await waitFor(p, "Previewing as an attorney");
    ok(await has(p, "#tp-tab-promotions") && !(await has(p, "#tp-promotion-add")) && !t.includes("Yes, remove"), "attorney preview: the Promotions tab shows (there is a promotion), without the Add button");
    await dela(p).locator("#tp-tab-overview").click();
    await waitFor(p, "Current promotion");
    await dela(p).locator("#tp-see-promotions").click();
    await p.waitForTimeout(200);
    ok(await attr(p, "#tp-tab-promotions", "aria-selected") === "true", "Overview: \"See promotions\" opens the Promotions tab (it opened Services before)");
    await s.ctx.close();

    // ---------- A Business freelancer with no promotion: adds, changes and removes one in DELA ----------
    s = await open(browser, 2702, "", "tab=profile");
    p = s.page;
    t = await waitFor(p, "You have no promotions yet");
    await dela(p).locator("#pf-promotions-see").click();
    t = await waitFor(p, "You have no current promotions");
    ok(t.includes("Attorneys do not see this tab until you add one.") && await has(p, "#tp-promotion-add"), "editing: the empty Promotions tab shows to the member, with the Add button");
    await shot(p, "#tp-panel", "promotions-tab-empty.png");
    await dela(p).locator("#tp-mode-preview").click();
    await waitFor(p, "Previewing as an attorney");
    ok(!(await has(p, "#tp-tab-promotions")), "attorney preview: no Promotions tab when there is no promotion");
    await s.ctx.close();

    s = await open(browser, 2702, "", "tab=profile");
    p = s.page;
    await waitFor(p, "You have no promotions yet");
    await dela(p).locator("#pf-promotions-add").click();
    t = await waitFor(p, "What attorneys get");
    ok(t.includes("Add a promotion") && t.includes("Code (optional)") && t.includes("End date"), "Add a promotion opens Dela AI's form: title, text, code and end date");
    await shot(p, "#pm-form", "promotions-form.png");
    await dela(p).locator("#pm-save").click();
    t = await waitFor(p, "Give the promotion a title.");
    ok(true, "an empty form says what is missing");
    await dela(p).locator("#pm-title").fill("Test promo: 10% off a first chronology");
    await dela(p).locator("#pm-text").fill("For new clients. Call 512-555-0142 to ask.");
    await dela(p).locator("#pm-code").fill("first-10");
    await dela(p).locator("#pm-save").click();
    t = await waitFor(p, "Choose the end date.");
    ok(true, "the end date is needed");
    await dela(p).locator("#pm-ends").fill(new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10));
    await dela(p).locator("#pm-save").click();
    t = await waitFor(p, "Promotion saved.");
    ok(t.includes("Contact details were taken out"), "saved, with a note that the phone number was taken out");
    let made = (await (await fetch(BASE + "/test/bd-articles")).json()).filter((x) => x.data_id === "7" && x.post_title.startsWith("Test promo"));
    ok(made.length === 1 && made[0].post_promo === "FIRST-10" && !made[0].post_content.includes("555-0142") && made[0].post_status === "1" && /^[0-9]{8}235900$/.test(made[0].post_expire_date), "the website got one live Promotion post: code in capitals, no phone number, the end date");
    t = await waitFor(p, "My promotions");
    ok(t.includes("Test promo: 10% off a first chronology") && t.includes("Code FIRST-10"), "the card lists the new promotion at once");
    await dela(p).locator('button[aria-label="Edit Test promo: 10% off a first chronology"]').click();
    await waitFor(p, "Change promotion");
    ok(await dela(p).locator("#pm-title").inputValue() === "Test promo: 10% off a first chronology", "Edit opens the form with the promotion in it");
    await dela(p).locator("#pm-title").fill("Test promo: 15% off a first chronology");
    await dela(p).locator("#pm-save").click();
    t = await waitFor(p, "Promotion changed.");
    made = (await (await fetch(BASE + "/test/bd-articles")).json()).filter((x) => x.data_id === "7" && x.post_title.startsWith("Test promo"));
    ok(made.length === 1 && made[0].post_title === "Test promo: 15% off a first chronology", "the change went to the same post on the website, no second post");
    await dela(p).locator("#pf-promotions-see").click();
    t = await waitFor(p, "Test promo: 15% off");
    ok(t.includes("Promotions (1)") && await attr(p, "#tp-tab-promotions", "aria-selected") === "true", "the profile's Promotions tab shows it at once");
    ok(await has(p, 'button[aria-label="Edit Test promo: 15% off a first chronology"]'), "the tab has Edit and Remove on the member's own promotion");
    await dela(p).locator("#tp-mode-preview").click();
    t = await waitFor(p, "Previewing as an attorney");
    ok(await has(p, "#tp-tab-promotions") && !(await has(p, 'button[aria-label="Edit Test promo: 15% off a first chronology"]')), "attorney preview: the tab shows now, without Edit");
    await dela(p).locator("#tp-mode-edit").click();
    await waitFor(p, "Editing your profile");
    await dela(p).locator("#tp-tab-promotions").click();
    await dela(p).locator('button[aria-label="Remove Test promo: 15% off a first chronology"]').click();
    t = await waitFor(p, "Remove this promotion?");
    await dela(p).locator('button[aria-label="Yes, remove Test promo: 15% off a first chronology"]').click();
    t = await waitFor(p, "You have no current promotions");
    made = (await (await fetch(BASE + "/test/bd-articles")).json()).filter((x) => x.data_id === "7" && x.post_title.startsWith("Test promo"));
    ok(made.length === 1 && made[0].post_status === "0", "Remove hides the post on the website (kept there, never erased), and the tab is empty again");
    await s.ctx.close();

    // ---------- A Plus freelancer: the plan note ----------
    s = await open(browser, 2703, "", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your promotions");
    ok(t.includes("Adding promotions comes with the Pro membership or higher on the Lawfecta website."), "Plus: the upgrade note names Pro");
    ok(await attr(p, "#pf-promotions-upgrade", "href") === "/account/upgrade" && !(await has(p, "#pf-promotions-add")), "an upgrade button, no add button");
    await shot(p, "#sec-promotions", "promotions-card-plus.png");
    await s.ctx.close();

    // ---------- A website Plus plan (7) refuses promotions, whatever the DELA plan ----------
    s = await open(browser, 2701, "7", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your promotions");
    ok(t.includes("comes with the Pro membership") && !(await has(p, "#pf-promotions-add")), "Dela AI Pro on a website Plus plan: the upgrade note, no add button");
    await s.ctx.close();

    // ---------- An attorney: no card ----------
    s = await open(browser, 2704, "", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your profile");
    ok(!t.includes("Your promotions") && !(await has(p, "#sec-promotions")), "attorneys have no promotions card");
    ok(!(await has(p, "#pf-nav-promotions")) && !(await has(p, "#pf-nav-articles")), "step 112c: attorneys have no Promotions or Articles item in Profile sections");
    await s.ctx.close();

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
    ok(!(await has(p, "#pf-nav-promotions")), "step 112c: switch off: no Promotions item in Profile sections");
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
