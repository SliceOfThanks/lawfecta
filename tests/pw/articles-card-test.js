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

(async () => {
  const browser = await chromium.launch();
  try {
    await sql(`update feature_switches set state = 'everyone' where key in ('profiles', 'community'); update feature_switches set state = 'off' where key = 'article_editor';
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
    // Step 112c: Profile sections on the left has an Articles item that moves to the card.
    ok(await p.evaluate(() => !!document.querySelector(".dela-host").shadowRoot.querySelector("#pf-nav-articles")), "step 112c: Profile sections has an Articles item");
    await p.locator(".dela-host").locator("#pf-nav-articles").click();
    await p.waitForTimeout(400);
    ok(await p.evaluate(() => { const c = document.querySelector(".dela-host").shadowRoot.querySelector("#sec-articles"); const r = c.getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; }), "step 112c: clicking Articles brings the Your articles card into view");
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

    // ---------- Step 114 (Stacey 2026-12-10): the article editor in DELA, never the website's member area ----------
    const before = (await sql("select state from feature_switches where key = 'article_editor'"))[0].state;
    await sql(`update feature_switches set state = 'everyone' where key in ('article_editor');
      insert into people (bd_member_id, display_name, email) values (2604, 'Eve Editor', 'eve@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = 2604), 'freelancer', 'fl_pro', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (2604, 'access') on conflict do nothing; select 1`);
    s = await open(browser, 2604, "", "tab=profile");
    p = s.page;
    t = await waitFor(p, "My articles");
    ok(t.includes("Dela AI publishes them on the Lawfecta website") && await attr(p, "#pf-articles-write", "href") === null && await attr(p, "#pf-articles-manage", "id") === null, "editor on: Write an article is a Dela AI button, no website link");
    ok(t.includes("How I organize a family law file") && t.includes("Written on the website before Dela AI had its editor"), "an article written on the website before is in the list");
    await dela(p).locator("#pf-articles-write").click();
    t = await waitFor(p, "Write an article");
    ok(p.url().includes("write=new"), "the address names the editor");
    await dela(p).locator("#art-title").fill("How I keep the calendar right");
    const rich = dela(p).locator("#art-rich");
    await rich.click();
    await p.keyboard.type("Why it matters");
    await dela(p).locator("button[aria-label='Heading']").click();
    await p.keyboard.press("End"); await p.keyboard.press("Enter");
    await p.keyboard.type("Each morning");
    await dela(p).locator("button[aria-label='Subheading']").click();
    await p.keyboard.press("End"); await p.keyboard.press("Enter");
    await p.keyboard.type("I check the docket every morning before lunch.");
    // A picture, uploaded with "Add picture" and described in the box under the bar
    const png1 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    await dela(p).locator("#art-ed input.md-file").setInputFiles({ name: "desk.png", mimeType: "image/png", buffer: png1 });
    t = await waitFor(p, "Picture added");
    ok(t.includes("Picture added"), "Add picture uploads it");
    await dela(p).locator("#art-ed .md-alt-in").fill("my desk with two screens");
    await dela(p).locator("#art-ed .md-alt-in").press("Tab");
    await rich.click();
    await p.keyboard.press("Control+End");
    await dela(p).locator("button[aria-label='Add a video']").click();
    await dela(p).locator("#md-vid-in").fill("https://example.com/not-a-video");
    await dela(p).locator("#md-vid-add").click();
    t = await waitFor(p, "Use a link to a YouTube, Vimeo or Loom video");
    ok(t.includes("Use a link to a YouTube, Vimeo or Loom video"), "a link that is not a video is refused");
    await dela(p).locator("#md-vid-in").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    await dela(p).locator("#md-vid-add").click();
    t = await waitFor(p, "YouTube video");
    if (process.env.SHOTS) await (await p.evaluateHandle(() => document.querySelector(".dela-host").shadowRoot.querySelector("#art-ed"))).asElement().screenshot({ path: path.join(process.env.SHOTS, "article-editor.png") });
    await dela(p).locator("#art-preview-btn").click();
    ok(await p.evaluate(() => !!document.querySelector(".dela-host").shadowRoot.querySelector("#art-preview iframe")), "Preview shows the video player");
    // A fast double click on Publish makes one website post
    await dela(p).locator("#art-publish").dblclick();
    t = await waitFor(p, "Waiting for review");
    // Step 117: the Team reviews articles first (articles.review is on), so it goes to the website as a draft
    ok(t.includes("Sent for review") || t.includes("Waiting for review"), "Publish sends it to the Lawfecta Team: Waiting for review");
    ok(t.includes("The Lawfecta Team checks each article before it goes on the Lawfecta website and your profile"), "the list says what waiting means");
    let row = (await sql("select a.status, a.body, a.bd_post_id from member_articles a join people x on x.id = a.person_id where x.bd_member_id = 2604 and a.title = 'How I keep the calendar right'"))[0];
    ok(row && row.status === "waiting" && row.bd_post_id && row.body.includes("## Why it matters") && row.body.includes("### Each morning") && row.body.includes("!video(https://www.youtube.com/watch?v=dQw4w9WgXcQ)") && row.body.includes("I check the docket"), "published to the website with the heading and the video: " + JSON.stringify(row));
    ok(row && /!\[my desk with two screens\]\(art:[0-9a-f-]{36}\.png\)/.test(row.body), "the picture and its description are saved in the article: " + JSON.stringify(row && row.body));
    const sentHtml = (await (await fetch("http://127.0.0.1:8787/test/bd-articles")).json()).find((x) => x.post_id === String(row.bd_post_id));
    ok((await (await fetch("http://127.0.0.1:8787/test/bd-articles")).json()).filter((x) => x.post_title === "How I keep the calendar right").length === 1, "one website post for a double click");
    ok(sentHtml && sentHtml.post_status === "0", "a draft on the website until the Team approves it");
    ok(sentHtml && /<img src="[^"]+\/articles\/picture\?p=[0-9a-f-]{36}&amp;f=[0-9a-f-]{36}\.png" alt="my desk with two screens"/.test(sentHtml.post_content), "the website gets the picture: " + JSON.stringify(sentHtml && sentHtml.post_content).slice(0, 300));
    ok(!p.url().includes("write="), "back on the profile, the address is the profile's");
    // The Team approves it in the website's Manage Posts; DELA shows it as published the next time the list loads
    await fetch("http://127.0.0.1:8787/test/bd-approve?post_id=" + row.bd_post_id);
    await p.reload();
    t = await waitFor(p, "My articles");
    { const end = Date.now() + 10000; while (!t.includes("Published") && Date.now() < end) { await p.waitForTimeout(250); t = await text(p); } }
    ok((await sql("select a.status from member_articles a join people x on x.id = a.person_id where x.bd_member_id = 2604 and a.title = 'How I keep the calendar right'"))[0]?.status === "published", "approved on the website: published in Dela AI");
    await dela(p).locator("button[aria-label='Edit How I keep the calendar right']").click();
    t = await waitFor(p, "Edit article");
    ok(t.includes("This article is published") && t.includes("the Lawfecta Team checks your changes before they show there") && await attr(p, "#art-draft", "id") === null, "a published article: Publish changes, no Save draft");
    await dela(p).locator("#art-title").fill("How I keep the calendar right, every day");
    await dela(p).locator("#art-publish").click();
    t = await waitFor(p, "How I keep the calendar right, every day");
    await dela(p).locator("button[aria-label='Take down How I keep the calendar right, every day']").click();
    t = await waitFor(p, "Taken down");
    await dela(p).locator("button[aria-label='Delete How I keep the calendar right, every day']").click();
    t = await waitFor(p, "It comes off the website and off your list");
    await dela(p).locator("button[aria-label='Yes, delete How I keep the calendar right, every day']").click();
    { const end = Date.now() + 10000; do { t = await text(p); if (t.includes("My articles") && !t.includes("How I keep the calendar right, every day")) break; await p.waitForTimeout(250); } while (Date.now() < end); }
    ok(!t.includes("How I keep the calendar right, every day"), "deleted: gone from the list");
    ok(t.includes("How I organize a family law file") && !t.includes("Held by the Lawfecta Team"), "the article written on the website before is still in the list, not held");
    await dela(p).locator("#pf-articles-see").click();
    t = await waitFor(p, "Editing your profile");
    ok(await attr(p, "#tp-article-write", "href") === null && t.includes("Manage my articles"), "the profile's Articles tab: Dela AI buttons");
    await dela(p).locator("#tp-article-write").click();
    t = await waitFor(p, "Write an article");
    ok(await attr(p, "#art-title", "id") === "art-title", "Write an article on the Articles tab opens the editor");
    // Unsaved words: Cancel and the side menu ask on the page first
    await dela(p).locator("#art-title").fill("Words I have not saved");
    await dela(p).locator("#art-cancel").click();
    t = await waitFor(p, "Leave without saving?");
    await dela(p).locator("#art-leave-keep").click();
    ok(await dela(p).locator("#art-title").inputValue() === "Words I have not saved", "Keep writing: the words stay");
    await dela(p).locator(".nav button", { hasText: "Home" }).first().click();
    t = await waitFor(p, "Leave without saving?");
    ok(await attr(p, "#art-title", "id") === "art-title", "the side menu asks before leaving");
    await dela(p).locator("#art-leave-go").click();
    await p.waitForTimeout(500);
    ok(await attr(p, "#art-title", "id") === null, "Leave without saving: the editor closes");
    await s.ctx.close();
    // Opening the editor straight from its address
    s = await open(browser, 2604, "", "tab=profile&write=new");
    p = s.page;
    t = await waitFor(p, "Write an article");
    ok(await attr(p, "#art-title", "id") === "art-title", "the editor opens from its address");
    await s.ctx.close();
    await sql(`update feature_switches set state = '${before}' where key = 'article_editor'; select 1`);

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
