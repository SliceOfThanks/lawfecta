// Browser test (Stacey 2026-12-01): the profile editor has a "Your articles" card, so a freelancer finds article writing
// without opening "Preview profile". A website plan that may post (here unknown, DELA plan Plus) gets "Write an article on
// the Lawfecta website" and "Manage my articles"; a website Free plan (3) gets the upgrade note and button; "See my articles
// on my profile" opens the profile's Articles tab. Attorneys have no such card.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/articles-card-test.js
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
  await page.route("https://hirelegalhelp.com/**", (r) => r.fulfill({ status: 404, body: "" }));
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

(async () => {
  const browser = await chromium.launch();
  try {
    await sql(`update feature_switches set state = 'everyone' where key in ('profiles', 'community');
      insert into people (bd_member_id, display_name, email) values (2601, 'Ada Articles', 'ada@login.invalid'), (2602, 'Fay Free', 'fay@login.invalid'), (2603, 'Abe Attorney', 'abe@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = 2601), 'freelancer', 'fl_plus', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = 2602), 'freelancer', 'fl_plus', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = 2603), 'attorney', 'att_plus', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (2601, 'access'), (2602, 'access'), (2603, 'access') on conflict do nothing; select 1`);

    // ---------- A freelancer whose plan may write ----------
    let s = await open(browser, 2601, "", "tab=profile");
    let p = s.page;
    let t = await waitFor(p, "Your articles");
    ok(t.includes("Write community articles on the Lawfecta website"), "the editor has the Your articles card with what it is for");
    if (process.env.SHOTS) await (await p.evaluateHandle(() => document.querySelector(".dela-host").shadowRoot.querySelector("#sec-articles"))).asElement().screenshot({ path: path.join(process.env.SHOTS, "articles-card-plus.png") });
    ok(await attr(p, "#pf-articles-write", "href") === "/account/articles/add", "Write an article opens the website's add page");
    ok(await attr(p, "#pf-articles-write", "target") === "_blank", "in a new tab");
    ok(await attr(p, "#pf-articles-manage", "href") === "/account/articles/view", "Manage my articles opens the website's list");
    ok(!t.includes("comes with the Plus membership"), "no upgrade note");
    await dela(p).locator("#pf-articles-see").click();
    t = await waitFor(p, "Editing your profile");
    ok(await attr(p, "#tp-article-write", "href") === "/account/articles/add", "See my articles opens the profile on its Articles tab, with the same button");
    await s.ctx.close();

    // ---------- DELA Plus from the Team, website plan Free (3): the website refuses, so the upgrade note ----------
    s = await open(browser, 2602, "3", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your articles");
    ok(t.includes("Writing community articles on the Lawfecta website comes with the Plus membership or higher on the website."), "website Free: the upgrade note");
    if (process.env.SHOTS) await (await p.evaluateHandle(() => document.querySelector(".dela-host").shadowRoot.querySelector("#sec-articles"))).asElement().screenshot({ path: path.join(process.env.SHOTS, "articles-card-free.png") });
    ok(await attr(p, "#pf-articles-upgrade", "href") === "/account/upgrade" && await attr(p, "#pf-articles-write", "href") === null, "an upgrade button, no write button");
    ok(await attr(p, "#pf-articles-see", "id") === "pf-articles-see", "See my articles on my profile is still there");
    await s.ctx.close();

    // ---------- An attorney: no card ----------
    s = await open(browser, 2603, "", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your profile");
    ok(!t.includes("Your articles") && await attr(p, "#sec-articles", "id") === null && await attr(p, "#pf-articles-see", "id") === null, "attorneys have no articles card");
    await s.ctx.close();
    console.log(passed + " passed");
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
