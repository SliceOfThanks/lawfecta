// Step 99: the Help Center (docs/briefs/step-99-help-center.md). Grouped by login: the attorney, the freelancer, then the
// owner (admin area). Members see only their side's guides, search works, an article shows its steps and pictures,
// "Learn more" opens the page's guide in a panel, "Was this helpful?" is kept once, an article for the other side or
// a feature that is off is not shown, and the Team edits and publishes with no release.
//   node tests/pw/help-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const path = require("path");

const BASE = process.env.DELA_TEST_BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || "";
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, widget, uid, query) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); const f = u.pathname.split("@")[1].split("/").slice(1).join("/"); const file = path.join(ROOT, f); if (!require("fs").existsSync(file)) return route.fulfill({ status: 404, body: "" }); route.fulfill({ path: file, contentType: f.endsWith(".png") ? "image/png" : "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=${query || ""}`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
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
const ATT = 4991, FL = 4992, OWNER = 4993;
const person = (bd) => `(select id from people where bd_member_id = ${bd})`;
async function makeMember(bd, side, plan) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, 'Member ${bd}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side(${person(bd)}, '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + ".png") }); };

(async () => {
  const browser = await chromium.launch();
  const keep = await sql("select key, state from feature_switches where key in ('help_center', 'new_layout', 'member_webhooks', 'ai_generation', 'meetings', 'dispute_center', 'byok', 'flex_gigs', 'playbook_library', 'recorder', 'engagements')");
  let s, p, t;
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('help_center', 'new_layout', 'ai_generation', 'meetings', 'dispute_center', 'flex_gigs', 'playbook_library', 'recorder', 'engagements'); update feature_switches set state = 'off' where key in ('member_webhooks', 'byok')");
    await makeMember(ATT, "attorney", "att_pro");
    await makeMember(FL, "freelancer", "fl_plus");
    await makeMember(OWNER, "attorney", "att_pro");
    await sql(`insert into staff_roles (person_id, role) select ${person(OWNER)}, 'owner' where not exists (select 1 from staff_roles where person_id = ${person(OWNER)} and role = 'owner' and revoked_at is null); select 1`);

    // ---------- Log in as the attorney ----------
    s = await open(browser, "DELA-App", ATT, "&tab=help"); p = s.page;
    t = await waitFor(p, "Help Center");
    ok(t.includes("Start here") && t.includes("Attorney quick start") && t.includes("For every member") && t.includes("Fees, minimums and refunds"), "the attorney's Help Center opens with Start here and the guides for every member");
    ok(!t.includes("Freelancer quick start") && !t.includes("For freelancers"), "no freelancer guide shows in the attorney workspace");
    ok(t.includes("For attorneys") && t.includes("Post a gig") && t.includes("The Library and the four document types") && t.includes("Record a process"), "wave 3: the attorney guides are listed under For attorneys");
    ok(!t.includes("Webhooks (advanced)"), "a guide for a feature that is off (webhooks) does not show");
    ok(t.includes("Contact the Lawfecta Team") && t.includes("Sensitive data: what never goes in Dela AI"), "the old Help links and the sensitive data rule stay under the guides");
    await shot(p, "help-center-attorney");
    // Search
    await dela(p).locator("#hc-q").fill("refund");
    await dela(p).locator("#hc-search").click();
    t = await waitFor(p, "for \"refund\"");
    ok(t.includes("Fees, minimums and refunds"), "searching \"refund\" finds Fees, minimums and refunds");
    await dela(p).locator("#hc-q").fill("zzqqxx");
    await dela(p).locator("#hc-search").click();
    t = await waitFor(p, "No guides match");
    ok(t.includes("Try fewer or other words"), "a search with no match says so plainly");
    await dela(p).locator("#hc-clear").click();
    await waitFor(p, "Start here");
    // An article: sections, numbers from settings, a flow, a link to another article
    await dela(p).getByRole("button", { name: /Fees, minimums and refunds/ }).first().click();
    t = await waitFor(p, "What this guide covers");
    ok(["What it is", "Why you would use it", "How to use it", "The goal", "Use it to full capacity"].every((x) => t.includes(x)), "the article has the six parts");
    ok(/pays [0-9.]+%, charged with each milestone/.test(t) && /\$[0-9]+/.test(t) && !t.includes("{pct:") && !t.includes("{money:"), "fees and minimums are filled in from settings");
    ok(p.url().includes("article=fees-minimums-refunds"), "the address names the article, so it can be shared");
    // A link to a guide whose feature is off shows as plain words (own API key, switch settings_tabs, is off here)
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=help&article=dela-actions-and-usage`);
    t = await waitFor(p, "What this guide covers");
    ok(t.includes("Use your own API key (OpenAI or Claude)") && await dela(p).locator(".hc-link[data-slug=own-api-key]").count() === 0 && await dela(p).locator(".hc-link[data-slug=plans-and-limits]").count() > 0,
      "a link to a guide for a feature that is off is plain words; a link to an open guide is a button");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=help&article=fees-minimums-refunds`);
    await waitFor(p, "What this guide covers");
    await dela(p).getByRole("button", { name: "Disputes and chargebacks" }).first().click();
    t = await waitFor(p, "dispute center");
    ok(t.includes("Dispute opened") || t.includes("Other side answers") || t.includes("Disputes and chargebacks"), "a link inside an article opens the other article");
    // Was this helpful?
    await dela(p).locator("#hc-fb-note").fill("Clear, thank you");
    await dela(p).locator("#hc-yes").click();
    await waitFor(p, "Thank you. Your answer helps");
    ok((await sql(`select count(*)::int n from help_feedback where person_id = ${person(ATT)}`))[0].n === 1, "the answer is saved once");
    await p.reload(); t = await waitFor(p, "Thank you. Your answer helps");
    ok(true, "after a reload the article remembers the member answered");
    // The other side's article by its address
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=help&article=quick-start-freelancer`);
    t = await waitFor(p, "This article is for freelancers");
    ok(!t.includes("Pass the LinkedIn check"), "an attorney who opens a freelancer article by its address sees who it is for, not the article");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=help&article=webhooks`);
    t = await waitFor(p, "not available");
    ok(true, "an article for a feature that is off reads as not available");
    // Learn more on a page with a guide
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=meetings`);
    await waitFor(p, "Learn more about this page", 10000);
    await dela(p).locator("#hc-learn").click();
    t = await waitFor(p, "Meetings and calls");
    ok(await dela(p).locator(".hc-panel").isVisible(), "Learn more opens the page's guide in a panel beside the page");
    await shot(p, "help-learn-more");
    await p.keyboard.press("Escape");
    ok(await dela(p).locator(".hc-panel").count() === 0, "Escape closes the panel");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=projects`);
    await waitFor(p, "Learn more about this page", 10000);
    await dela(p).locator("#hc-learn").click();
    t = await waitFor(p, "Set up your gig");
    ok(t.includes("Post a gig") && t.includes("Review & post"), "Learn more on Projects opens the Post a gig guide");
    await p.keyboard.press("Escape");

    // Fix (wave 3 ChatGPT check, step 5): a picture that cannot load says so in the guide, instead of vanishing
    await p.route("**/docs/images/help/what-is-dela/2.png", (r) => r.fulfill({ status: 404, body: "" }));
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=help&article=what-is-dela`);
    t = await waitFor(p, "The picture could not load.", 10000);
    ok(await dela(p).locator(".hc-fig.hc-broken a").count() === 1 && await dela(p).locator(".hc-fig:not(.hc-broken) img.hc-img").count() >= 1,
      "Fix: a picture that cannot load shows a line saying so, with a link to open it; the other picture still shows");
    ok(await dela(p).locator("img.hc-img[loading=lazy]").count() === 0, "Fix: pictures in a guide load at once, not when scrolled to");
    await p.unroute("**/docs/images/help/what-is-dela/2.png");

    await s.ctx.close();
    // On a phone-size screen the pictures in a guide load at once, without scrolling
    {
      const ph = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const pp = await ph.newPage();
      await pp.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); const f = u.pathname.split("@")[1].split("/").slice(1).join("/"); const file = path.join(ROOT, f); if (!require("fs").existsSync(file)) return route.fulfill({ status: 404, body: "" }); route.fulfill({ path: file, contentType: f.endsWith(".png") ? "image/png" : "application/javascript" }); });
      await pp.route("https://fonts.googleapis.com/**", (r) => r.abort());
      await pp.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=help&article=quick-start-attorney`);
      await waitFor(pp, "What this guide covers", 10000);
      let loaded = false;
      for (let i = 0; i < 25 && !loaded; i++) {
        loaded = await pp.evaluate(() => { const imgs = [...document.querySelector(".dela-host").shadowRoot.querySelectorAll(".hc-img")]; return imgs.length > 0 && imgs.every((im) => im.complete && im.naturalWidth > 0); });
        if (!loaded) await pp.waitForTimeout(200);
      }
      ok(loaded, "Fix: on a phone-size screen every picture in a guide loads without scrolling to it");
      await ph.close();
    }

    // ---------- Log in as the freelancer ----------
    s = await open(browser, "DELA-App", FL, "&tab=help"); p = s.page;
    t = await waitFor(p, "Freelancer quick start");
    ok(!t.includes("Attorney quick start") && !t.includes("For attorneys"), "the freelancer sees freelancer guides, not attorney ones");
    ok(t.includes("Set up payouts") && t.includes("Write a proposal that wins") && t.includes("Questions and answers") && t.includes("Questions freelancers ask") && !t.includes("Questions attorneys ask"),
      "wave 4: the freelancer guides and the freelancer FAQ are listed; the attorney FAQ is not");
    await dela(p).getByRole("button", { name: /Freelancer quick start/ }).click();
    t = await waitFor(p, "Pass the LinkedIn check");
    ok(t.includes("Set up payouts") && t.includes("Complete your profile"), "the freelancer quick start shows its five steps");
    ok(await dela(p).locator("ol.hc-flow li").count() === 5, "the flow line shows the five steps in order");
    await dela(p).locator("#hc-no").click();
    await waitFor(p, "Thank you. Your answer helps");
    // "Learn more" inside a "?" tip: the proposal allowance tip on Work opens "Write a proposal that wins" beside the page
    await p.goto(`${BASE}/page/DELA-App?uid=${FL}&plan=&tab=work`);
    await waitFor(p, "proposals");
    await p.waitForTimeout(600); // the list of guides this member may open loads with the page
    await dela(p).getByRole("button", { name: "What is the proposal allowance?" }).click();
    ok(await dela(p).locator(".tipbox:not([hidden]) .tip-more:not([hidden])").count() === 1, "the \"?\" tip has a Learn more line when its guide is open to this member");
    await dela(p).locator(".tipbox:not([hidden]) .tip-more").click();
    t = await waitFor(p, "Write a proposal that wins");
    ok(await dela(p).locator(".hc-panel").isVisible() && await dela(p).locator(".tipbox:not([hidden])").count() === 0, "Learn more closes the tip and opens the full guide in the help panel");
    await dela(p).locator("#hc-close").click();
    ok(await dela(p).locator(".hc-panel").count() === 0, "the panel closes again");
    // Misuse: a tip never offers a guide the member may not open (the other side's, or one for a feature that is off)
    ok(await p.evaluate(() => { const D = window.DELA; return D.guideFor(["pay-and-review-milestones"]) === null && D.guideFor(["pay-and-review-milestones", "deliver-a-milestone"]) === "deliver-a-milestone" && D.guideFor(["webhooks"]) === null; }),
      "a tip skips a guide for attorneys or for a feature that is off, and picks the freelancer's own guide");
    // With the Help Center off, the tip is as before: its words, no Learn more
    await sql("update feature_switches set state = 'off' where key = 'help_center'");
    await p.goto(`${BASE}/page/DELA-App?uid=${FL}&plan=&tab=work`);
    await waitFor(p, "proposals");
    await p.waitForTimeout(600);
    await dela(p).getByRole("button", { name: "What is the proposal allowance?" }).click();
    ok(await dela(p).locator(".tipbox:not([hidden])").count() === 1 && await dela(p).locator(".tipbox:not([hidden]) .tip-more:not([hidden])").count() === 0, "with the Help Center off, the tip shows its words and no Learn more");
    await sql("update feature_switches set state = 'everyone' where key = 'help_center'");
    await s.ctx.close();

    // ---------- Log in as the owner (admin area) ----------
    s = await open(browser, "DELA-Admin", OWNER, "&tab=help"); p = s.page;
    t = await waitFor(p, "The Help Center switch is");
    ok(t.includes("Hidden: waiting on switch") && t.includes("Webhooks (advanced)"), "the Team sees each guide's state in words, including one waiting on its switch");
    ok(/Helpful: 1, not helpful: 0/.test(t), "the Team sees the answers members gave");
    await shot(p, "help-admin-list");
    await dela(p).locator(".help-row[data-slug=fees-minimums-refunds] button", { hasText: "Edit" }).click();
    await waitFor(p, "With the numbers filled in");
    const title = dela(p).locator("#help-f-title");
    await title.fill("Fees, minimums and refunds (checked)");
    await dela(p).locator("#help-save").click();
    await waitFor(p, "Version 2");
    // A script typed into a guide shows as words, never runs
    const bodyBox = dela(p).locator("#help-f-body");
    await bodyBox.fill((await bodyBox.inputValue()) + "\n<script>window.__x=1</script> <img src=x onerror=window.__x=1>");
    await dela(p).locator("#help-save").click();
    await waitFor(p, "Version 3");
    await s.ctx.close();

    // ---------- Check the results (the attorney) ----------
    s = await open(browser, "DELA-App", ATT, "&tab=help&article=fees-minimums-refunds"); p = s.page;
    t = await waitFor(p, "Fees, minimums and refunds (checked)");
    ok(true, "the Team's change shows to the member at once, with no release");
    ok(t.includes("<script>window.__x=1</script>") && !(await p.evaluate(() => window.__x)), "text that looks like code shows as plain words and never runs");
    await s.ctx.close();

    // ---------- The website's Help button (docs/briefs/help-index-for-help-hub.md) ----------
    // The public list: no login, and its headings are the ones the Help Center page shows
    const idxRes = await fetch(BASE + "/api/public/help-index.json");
    const idx = await idxRes.json();
    ok(idxRes.status === 200 && Array.isArray(idx) && idx.length > 10 && idx.every((x) => x.title && x.group && /^\/dela\?tab=help&article=[a-z0-9-]+$/.test(x.url)), "the public list of guides answers without a login: " + idx.length + " guides, each with its own link");
    const appCode = require("fs").readFileSync(path.join(ROOT, "app", "dela-app.js"), "utf8");
    const shown = JSON.parse(/var HC_GROUPS = (\[\[.*?\]\]);/.exec(appCode)[1]).map((g) => g[1]);
    const used = [...new Set(idx.map((x) => x.group))];
    ok(used.every((g) => shown.includes(g)), "every heading in the public list is a heading of the Help Center page: " + used.join(", "));
    const groupOf = async (aud, kind) => (await sql(`select dela_help_group_label('${aud}', '${kind}') as g`))[0].g;
    for (const g of JSON.parse(/var HC_GROUPS = (\[\[.*?\]\]);/.exec(appCode)[1])) {
      const got = g[0] === "quick_start" || g[0] === "faq" ? await groupOf("everyone", g[0]) : await groupOf(g[0], "article");
      ok(got === g[1], "the database and the page use the same heading for " + g[0] + ": " + got);
    }
    const fees = idx.find((x) => x.url.endsWith("article=fees-minimums-refunds"));
    ok(fees && fees.group === "For every member", "Fees, minimums and refunds is in the list under For every member");
    ok(!idx.some((x) => x.title === "Webhooks (advanced)"), "a guide for a feature that is off is not in the public list");
    // A logged-in member opens a link from the list in a new tab and lands on that guide
    s = await open(browser, "DELA-App", ATT, "&" + fees.url.split("?")[1]); p = s.page;
    await waitFor(p, "Fees, minimums and refunds (checked)");
    ok(await dela(p).locator("#hc-title").isVisible() && await dela(p).locator("#hc-back").isVisible(), "a link from the list opens that one guide, open and readable");
    await s.ctx.close();
    // A visitor who is not logged in is asked to log in, with no error, and lands on the guide after the log in
    s = await open(browser, "DELA-App", 0, "&" + fees.url.split("?")[1]); p = s.page;
    t = await text(p);
    ok(t.includes("Log in to use Dela AI") && !t.includes("could not load"), "logged out, the link shows the log in card and no error");
    ok(await p.evaluate(() => sessionStorage.getItem("dela.helpArticle")) === "fees-minimums-refunds", "the guide is remembered in this browser tab");
    // The website sends a member to /dela after the log in, with nothing else in the address
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=`);
    await waitFor(p, "Fees, minimums and refunds (checked)");
    ok(await dela(p).locator("#hc-title").isVisible(), "after the log in the first Dela AI page is the guide the link named");
    ok(await p.evaluate(() => sessionStorage.getItem("dela.helpArticle")) === null, "the remembered guide is used once");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=`);
    await text(p);
    await p.waitForTimeout(500);
    ok(await dela(p).locator("#hc-title").count() === 0, "the next visit opens Home as usual, not the guide again");
    await s.ctx.close();
    // A remembered guide never wins over an address that names its own page
    s = await open(browser, "DELA-App", 0, "&tab=help&article=fees-minimums-refunds"); p = s.page;
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=ai`);
    await text(p);
    await p.waitForTimeout(500);
    ok(await dela(p).locator("#hc-title").count() === 0 && await p.evaluate(() => sessionStorage.getItem("dela.helpArticle")) === null, "an address that names another page opens that page, and the remembered guide is dropped");
    await s.ctx.close();
    // Misuse: a made-up article name in the address is not kept as anything but a plain name, and opens "not available"
    s = await open(browser, "DELA-App", 0, "&tab=help&article=%3Cscript%3E"); p = s.page;
    ok(await p.evaluate(() => sessionStorage.getItem("dela.helpArticle")) === null, "an article name that is not a plain name is not remembered");
    await s.ctx.close();
    console.log("help tests passed: " + passed);
  } finally {
    for (const k of keep) await sql(`update feature_switches set state = '${k.state}' where key = '${k.key}'`);
    await sql(`update staff_roles set revoked_at = now() where person_id = ${person(OWNER)} and revoked_at is null`);
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
