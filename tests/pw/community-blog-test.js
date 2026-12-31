// Browser test of step 155 (docs/briefs/step-155-community-blog-tab.md): Community's "Articles" tab lists the Lawfecta
// blog behind the switch community_blog. With the switch off, the member articles and their intro line, as before.
// With it on: the new intro line, "Browse by audience" with its four buttons, the Topic list, the counts, both filters
// together, the empty message, a card's links (a new tab, on the website), a list with no links, the message when the
// website does not answer, the same list for a freelancer and on the older Community page, and a member article opened
// from the Overview, which still opens inside Dela AI. The website is the stand-in in tests/pw/server.ts.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/community-blog-test.js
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
// What the stand-in website answers for the blog: { posts: [...] }, { down: true }, or {} for its samples
const website = (o) => fetch(BASE + "/test/blog", { method: "POST", body: JSON.stringify(o || {}) }).then((r) => r.json());
const SITE = "https://www.lawfecta.co";
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
async function open(browser, uid, extra) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, deviceScaleFactor: 1 });
  // The website's own pages (an article, the blog) and pictures: answered here, the real site is never asked
  await ctx.route(SITE + "/**", (r) => r.request().url().includes("/uploads/") ? r.fulfill({ status: 200, contentType: "image/png", body: PIXEL })
    : r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Lawfecta blog stand-in</title><h1>Stand-in for the Lawfecta website</h1>" }));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  // Every question the page asks Dela AI, to see which list it read
  const asked = [];
  page.on("request", (q) => { const u = new URL(q.url()); if (u.origin === BASE && u.pathname.includes("/master/")) asked.push(u.pathname.slice(u.pathname.indexOf("/master/"))); });
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=` + (extra || ""));
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return { ctx, page, asked };
}
const dela = (page) => page.locator(".dela-host");
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const shot = (pg, name) => pg.screenshot({ path: path.join(SHOTS, "155-" + name + ".png"), fullPage: true });
// This suite's own attorney and freelancer. The author of the member article is the freelancer of master-test.js (4811),
// written here exactly as that suite writes them, because the stand-in website's community articles carry that number.
const ATT = 4870, FL = 4871, AUTHOR = 4811;
const SW = ["profiles", "talent_search", "new_layout", "community", "community_hub", "master_pages", "hide_last_names", "community_blog"];
const SET = ["verify.freelancer_linkedin", "community.blog_path", "bd.blog_data_id"];
const ABOUT_BLOG = "Articles from the Lawfecta blog, newest first. An article opens on the Lawfecta website in a new tab.";
const ABOUT_MEMBERS = "Articles written by Lawfecta freelancers, newest first. Contact details are taken out, and names are a first name and last initial.";
const P = (n, o) => Object.assign({ post_id: String(155000 + n), data_id: "14", user_id: "1", post_status: "1", post_content: "<p>Words of article " + n + ".</p>", post_tags: "", post_category: "" }, o);
const POSTS = [
  P(1, { post_title: "B155 Hiring a freelance paralegal", post_category: "Hiring", post_tags: "AudienceAttorneys, legal tech", post_filename: "blog/b155-hiring-a-freelance-paralegal", post_image: "/uploads/news-pictures/b155.webp", post_live_date: "20261210090000",
    post_content: "<p>Start with the goal &amp; the deadline.</p><script>window.hacked155 = 1</script><p>" + "Then the details. ".repeat(30) + "</p>" }),
  P(2, { post_title: "B155 Growing your freelance practice", post_category: "Growth", post_tags: "AudienceFreelancers,AudienceAgencies", post_filename: "b155-growing-your-freelance-practice", post_live_date: "20261208090000" }),
  P(3, { post_title: "B155 Legal tech news", post_category: "Hiring", post_tags: "legal tech, legal AI", post_filename: "blog/b155-legal-tech-news", post_live_date: "20261205090000" }),
  P(4, { post_title: "B155 Running an agency", post_category: "Growth", post_tags: "AudienceAgencies", post_filename: "blog/b155-running-an-agency", post_live_date: "20261203090000" }),
  // No address of its own: its links open the blog itself
  P(5, { post_title: "B155 Automating intake", post_category: "Automation", post_tags: "AudienceAttorneys", post_filename: "", post_live_date: "20261201090000" }),
  P(6, { post_title: "B155 A draft", post_status: "0", post_category: "Drafts", post_tags: "AudienceAttorneys", post_filename: "blog/b155-draft", post_live_date: "20261209090000" }),
  // A member's community article in the website's answer: never part of the blog
  // Fix (check of 2026-12-30): an old sample article whose writer is not an active member. The website's blog does not list it, and the tab does not either.
  P(8, { user_id: "1499", post_title: "B155 Sample Blog Article", post_filename: "blog/b155-sample", post_category: "Category 1", post_live_date: "20200322090000" }),
  { post_id: "155007", data_id: "15", user_id: String(AUTHOR), post_status: "1", post_title: "B155 A member's article", post_content: "<p>Mine.</p>", post_category: "Member Topic", post_tags: "AudienceAttorneys", post_filename: "community-articles/b155-mine", post_live_date: "20261211090000" },
];
const T = (n) => POSTS[n - 1].post_title;
// What the Articles tab shows now
const state = (pg) => sr(pg, `var q = function (s) { return r.querySelector(s); }; return {
  about: (q("#blog-about") || {}).textContent, count: (q("#blog-count") || {}).textContent, live: (q("#com-body [role=status]") || {}).textContent,
  label: (q("#blog-audience strong") || {}).textContent, group: q("#blog-audience") ? q("#blog-audience").getAttribute("role") + ":" + q("#blog-audience").getAttribute("aria-label") : "",
  buttons: [...r.querySelectorAll("#blog-audience button")].map(function (b) { return b.id + "=" + b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : b.getAttribute("aria-pressed") === "false" ? "" : "?"); }).join(","),
  topics: [...r.querySelectorAll("#blog-topic option")].map(function (o) { return o.textContent; }).join(","), topic: (q("#blog-topic") || {}).value,
  titles: [...r.querySelectorAll("#blog-list .mp-card .mp-title")].map(function (t) { return t.textContent; }),
  none: (q("#blog-none") || {}).textContent, down: (q("#blog-down") || {}).textContent, links: r.querySelectorAll("#blog-list a").length, readButtons: r.querySelectorAll("#blog-list .mp-card button").length }`);
// Wait for the list to be drawn with this heading, then read the tab
async function listed(pg, heading) { await dela(pg).locator("#blog-count", { hasText: heading }).waitFor({ timeout: 20000 }); await pg.waitForTimeout(150); return state(pg); }
const pick = (pg, key) => dela(pg).locator("#blog-audience-" + key).click();
const toArticles = async (pg) => { await dela(pg).locator("#hb-nav button", { hasText: "Articles" }).click(); await dela(pg).locator("#blog-about").waitFor({ timeout: 20000 }); };
const away = async (pg) => { await dela(pg).locator("#hb-nav button", { hasText: "Events" }).click(); await dela(pg).locator("#ev-filter").waitFor({ timeout: 20000 }); };

(async () => {
  const browser = await chromium.launch();
  let was = null, wasSet = null;
  try {
    was = await sql("select key, state from feature_switches where key in ('" + SW.join("','") + "')");
    wasSet = await sql("select key, value::text as value from settings where key in ('" + SET.join("','") + "')");
    await website({ posts: POSTS });
    await sql("update feature_switches set state = 'everyone' where key in ('" + SW.join("','") + "'); update feature_switches set state = 'off' where key = 'community_blog'; update settings set value = 'false' where key = 'verify.freelancer_linkedin'; update settings set value = '14'::jsonb where key = 'bd.blog_data_id'; update settings set value = '\"blog\"'::jsonb where key = 'community.blog_path'; delete from bd_posts; delete from bd_posts_state; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Bea Reader', '${ATT}@test.invalid'), (${FL}, 'Finn Reader', '${FL}@test.invalid'), (${AUTHOR}, 'Nia Chrono', '${AUTHOR}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'freelancer', 'fl_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${AUTHOR}), 'freelancer', 'fl_plus', 'staff_grant');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${ATT}, ${FL}, ${AUTHOR}]) x where not exists (select 1 from access_list where bd_member_id = x and channel = 'access' and revoked_at is null);
      insert into member_profiles (person_id, side, body, missing, score) select id, 'attorney', '{"first_name":"Bea","last_name":"Reader","firm_name":"Reader Legal"}', '{}', 100 from people where bd_member_id = ${ATT} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Finn","last_name":"Reader"}', '{}', 100 from people where bd_member_id = ${FL} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"Nia","last_name":"Chrono","headline":"Nurse reviewer for injury firms","categories":["s275"],"services":[{"title":"M83 Medical chronology","for_whom":"Personal injury firms","price_from_cents":30000,"price_to_cents":60000,"unit":"fixed"},{"title":"M83 Record review","for_whom":"","price_from_cents":9500,"price_to_cents":null,"unit":"hour"}]}', '{}', 100, now() from people where bd_member_id = ${AUTHOR} on conflict do nothing;
      update side_profiles set verification_state = 'verified', readiness_state = 'match_ready' where person_id in (select id from people where bd_member_id = ${AUTHOR}) and side = 'freelancer'; select 1`);

    // ---------- The switch off: the member articles, as before ----------
    let s = await open(browser, ATT, "&tab=community"), p = s.page;
    await dela(p).locator("#hb-nav").waitFor({ timeout: 20000 });
    await toArticles(p);
    let st = await listed(p, /Articles \(\d+\)/);
    ok(st.about === ABOUT_MEMBERS, "with the switch off the tab keeps its intro line: " + st.about);
    ok(st.titles.includes("M83 How I build a chronology") && !st.titles.some((t) => t.startsWith("B155")), "and lists the articles members wrote, none of the blog's: " + st.titles.join(", "));
    ok(!st.buttons && !st.label && st.links === 0 && st.readButtons > 0, "there is no \"Browse by audience\", and an article opens inside Dela AI (a button, no link)");
    ok(s.asked.some((u) => u.startsWith("/master/blog")) && !s.asked.some((u) => u.startsWith("/master/site-blog")), "the page read the member articles and never asked for the blog");
    await s.ctx.close();

    // ---------- The switch on: the Lawfecta blog ----------
    await sql("update feature_switches set state = 'everyone' where key = 'community_blog'; select 1");
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav").waitFor({ timeout: 20000 });
    await toArticles(p);
    st = await listed(p, /Articles \(\d+\)/);
    ok(st.about === ABOUT_BLOG, "with the switch on the intro line names the Lawfecta blog: " + st.about);
    ok(st.label === "Browse by audience" && st.group === "group:Browse by audience", "\"Browse by audience\" is a named group of buttons");
    ok(st.buttons === "blog-audience-all=All articles*,blog-audience-attorneys=Attorneys,blog-audience-freelancers=Freelancers,blog-audience-agencies=Agencies", "its four buttons, \"All articles\" pressed: " + st.buttons);
    ok(st.count === "Articles (5)" && st.titles.join("|") === [1, 2, 3, 4, 5].map(T).join("|"), "the published blog articles, newest first; the draft and the member's article are not listed: " + st.titles.join(", "));
    ok(st.topics === "All topics,Automation,Growth,Hiring" && st.topic === "", "the Topic list holds the topics of the listed articles: " + st.topics);
    ok(st.live === "5 articles" && !st.none && !st.down, "a screen reader hears the number: " + st.live);
    ok(s.asked.filter((u) => u.startsWith("/master/site-blog")).length === 1 && !s.asked.some((u) => u.startsWith("/master/blog")), "the page read the blog once and did not read the member articles");

    // A card: the title and "Read the article" open the article on the website in a new tab
    let c = await sr(p, `var c = [...r.querySelectorAll("#blog-list .mp-card")].find(function (x) { return x.querySelector(".mp-title").textContent === a; }), t = c.querySelector(".mp-title a"), b = c.querySelector("a.btn");
      return { tag: c.tagName, title: [t.getAttribute("href"), t.target, t.rel].join(" "), read: [b.textContent, b.getAttribute("href"), b.target, b.rel].join(" "), label: b.getAttribute("aria-label"), badges: [...c.querySelectorAll(".badge")].map(function (x) { return x.textContent; }).join(","),
        img: (c.querySelector("img") || {}).src, text: c.querySelector(".mp-text").textContent, posted: /Posted .*2026/.test(c.innerText), buttons: c.querySelectorAll("button").length, html: c.innerHTML }`, T(1));
    ok(c.tag === "ARTICLE" && c.title === SITE + "/blog/b155-hiring-a-freelance-paralegal _blank noopener", "the title is a link to the article on the website, in a new tab: " + c.title);
    ok(c.read === "Read the article " + SITE + "/blog/b155-hiring-a-freelance-paralegal _blank noopener" && c.buttons === 0, "\"Read the article\" is a link to the same page, in a new tab: " + c.read);
    ok(c.label === "Read the article: " + T(1) + " (opens in a new tab)", "its name for a screen reader says it opens in a new tab");
    ok(!(await sr(p, `return r.querySelector("#blog-list").innerText + [...r.querySelectorAll("#blog-topic option")].map(function (o) { return o.textContent; }).join("|")`)).match(/Sample Blog Article|Category 1/), "an article whose writer is not an active member is not listed, and its topic is not offered");
    // Fix (Stacey 2026-12-30: "links are blue and shouldnt be blue as it clashes with branding"): the title is in Dela AI's dark red, the colour of the other titles that open something
    const ink = await sr(p, `var t = r.querySelector("#blog-list .mp-card .mp-title a"), b = document.createElement("button"); b.className = "linkish"; r.querySelector(".dela").appendChild(b); var want = getComputedStyle(b).color; b.remove(); return { got: getComputedStyle(t).color, want: want, line: getComputedStyle(t).textDecorationLine }`);
    ok(ink.got === ink.want && ink.got !== "rgb(0, 0, 238)" && ink.line === "none", "an article's title is dark red like the other titles, not the browser's blue, with no line under it: " + JSON.stringify(ink));
    ok(c.badges === "Hiring,For Attorneys" && c.posted, "the card shows the topic, who it is for and the day it was posted: " + c.badges);
    ok(c.img === SITE + "/uploads/news-pictures/b155.webp", "and the article's picture from the website: " + c.img);
    ok(c.text.startsWith("Start with the goal & the deadline. Then the details.") && c.text.endsWith("...") && c.text.length <= 261 && !/script|hacked155|<p>/.test(c.html) && !(await p.evaluate(() => window.hacked155)), "a short opening as plain words; a script in the article does not run");
    c = await sr(p, `return [...r.querySelectorAll("#blog-list .mp-card")].map(function (c) { return c.querySelector("a.btn").getAttribute("href") + " " + [...c.querySelectorAll(".badge")].map(function (x) { return x.textContent; }).join(","); })`);
    ok(c[1] === SITE + "/blog/b155-growing-your-freelance-practice Growth,For Freelancers,For Agencies", "an address the website keeps without its folder gets the folder; an article for two audiences says both: " + c[1]);
    ok(c[2] === SITE + "/blog/b155-legal-tech-news Hiring", "an article with no audience keyword shows no audience");
    ok(c[4] === SITE + "/blog Automation,For Attorneys", "an article with no address of its own opens the blog itself: " + c[4]);
    ok(await sr(p, `return [...r.querySelectorAll("#blog-list a")].every(function (x) { return x.target === "_blank" && x.rel === "noopener" && x.href.indexOf(a) === 0; })`, SITE + "/blog"), "every link of the list opens in a new tab and stays on the website's blog");
    const [tab] = await Promise.all([s.ctx.waitForEvent("page"), dela(p).locator("#blog-list .mp-card", { hasText: T(3) }).locator("a.btn").click()]);
    await tab.waitForLoadState("domcontentloaded");
    ok(tab.url() === SITE + "/blog/b155-legal-tech-news" && /tab=community/.test(p.url()) && (await state(p)).count === "Articles (5)", "clicking it opens the article in a new tab and Dela AI stays where it was");
    await tab.close();
    await shot(p, "blog-all");

    // Browse by audience
    await pick(p, "attorneys");
    st = await state(p);
    ok(st.count === "Articles (2)" && st.titles.join("|") === [T(1), T(5)].join("|"), "Attorneys: the two articles for attorneys: " + st.titles.join(", "));
    ok(st.buttons === "blog-audience-all=All articles,blog-audience-attorneys=Attorneys*,blog-audience-freelancers=Freelancers,blog-audience-agencies=Agencies" && st.live === "2 articles with these filters", "the pressed button moved to Attorneys: " + st.live);
    ok(await sr(p, `var a = r.activeElement || document.activeElement; return a && a.id`) === "blog-audience-attorneys", "the button just pressed keeps the keyboard focus");
    await pick(p, "freelancers");
    st = await state(p);
    ok(st.count === "Articles (1)" && st.titles.join("|") === T(2) && st.live === "1 article with these filters", "Freelancers: one article");
    await pick(p, "agencies");
    st = await state(p);
    ok(st.count === "Articles (2)" && st.titles.join("|") === [T(2), T(4)].join("|"), "Agencies: an article for two audiences shows under each");
    await pick(p, "all");
    ok((await state(p)).count === "Articles (5)", "All articles shows every article again, the ones for no audience too");

    // Topic, and both together
    await dela(p).locator("#blog-topic").selectOption("Hiring");
    st = await state(p);
    ok(st.count === "Articles (2)" && st.titles.join("|") === [T(1), T(3)].join("|"), "Topic Hiring: its two articles: " + st.titles.join(", "));
    await pick(p, "attorneys");
    st = await state(p);
    ok(st.count === "Articles (1)" && st.titles.join("|") === T(1) && st.topic === "Hiring", "Hiring and Attorneys together: the one article that is both");
    await dela(p).locator("#blog-topic").selectOption("Growth");
    st = await state(p);
    ok(st.count === "Articles (0)" && st.titles.length === 0 && st.none === "No article matches these choices yet." && st.live === "0 articles with these filters", "Growth and Attorneys: nothing, and the page says so: " + st.none);
    await shot(p, "blog-no-match");
    await pick(p, "agencies");
    st = await state(p);
    ok(st.count === "Articles (2)" && st.titles.join("|") === [T(2), T(4)].join("|") && !st.none, "Growth and Agencies: two articles, and the message is gone");
    // The choices stay while the member looks at another tab of Community
    await away(p);
    await toArticles(p);
    st = await listed(p, /Articles \(\d+\)/);
    ok(st.count === "Articles (2)" && st.topic === "Growth" && /blog-audience-agencies=Agencies\*/.test(st.buttons), "coming back to the tab keeps the audience and the topic: " + st.count + " " + st.topic);
    await dela(p).locator("#blog-topic").selectOption("");
    await pick(p, "all");
    ok((await state(p)).count === "Articles (5)", "\"All topics\" and \"All articles\" show everything again");

    // ---------- A member article opened from the Overview still opens inside Dela AI ----------
    await dela(p).locator("#hb-nav button", { hasText: "Overview" }).click();
    await dela(p).locator("#hb-articles-list .hb-title", { hasText: "M83 How I build a chronology" }).click({ timeout: 20000 });
    await dela(p).locator("#blog-article").waitFor({ timeout: 20000 });
    st = await sr(p, `return { h: r.querySelector("#blog-article h2").textContent, back: r.querySelector("#blog-back").textContent, text: r.querySelector("#blog-article").innerText, aud: !!r.querySelector("#blog-audience"), about: !!r.querySelector("#blog-about"), nav: [...r.querySelectorAll("#hb-nav button[aria-selected=true]")].map(function (b) { return b.textContent; }).join("") }`);
    ok(st.h === "M83 How I build a chronology" && /Start with the intake notes\./.test(st.text) && st.nav === "Articles", "\"Professional articles\" on the Overview opens the member's article in the reader, with the switch on");
    ok(st.back === "← Articles" && !st.aud && !st.about, "the reader shows \"← Articles\" and nothing of the blog list");
    await shot(p, "member-article");
    await dela(p).locator("#blog-back").click();
    st = await listed(p, /Articles \(\d+\)/);
    ok(st.about === ABOUT_BLOG && st.count === "Articles (5)" && /blog-audience-all=All articles\*/.test(st.buttons) && !(await sr(p, `return !!r.querySelector("#blog-article")`)), "\"← Articles\" goes to the blog list");

    // ---------- The website has no articles; the website does not answer ----------
    await website({ posts: [] });
    await away(p); await toArticles(p);
    st = await listed(p, "Articles (0)");
    ok(st.none === "No articles yet." && st.titles.length === 0 && st.topics === "All topics" && !st.down, "an empty blog says \"No articles yet.\"");
    await website({ down: true });
    await away(p); await toArticles(p);
    await dela(p).locator("#blog-down").waitFor({ timeout: 20000 });
    st = await state(p);
    ok(st.down === "Dela AI could not load the articles from the Lawfecta website just now. Open this tab again in a minute, or read them on the Lawfecta blog (opens in a new tab).", "the website does not answer: the page says so in plain words: " + st.down);
    ok(await sr(p, `return r.querySelector("#blog-filter").hidden`) === true, "with no list to choose from, the card with the audience buttons and the Topic box is not shown");
    c = await sr(p, `var x = r.querySelector("#blog-down a"); return [x.getAttribute("href"), x.target, x.rel, r.querySelector("#blog-down").getAttribute("role")].join(" ")`);
    ok(c === SITE + "/blog _blank noopener alert", "with a link to the blog on the website, in a new tab: " + c);
    ok(st.count === "Articles" && st.titles.length === 0 && !st.none, "no card, no count and no \"No articles yet.\" while the website is away: " + st.count);
    await shot(p, "website-away");
    // The website answers again: the tab reads it again
    await website({ posts: POSTS });
    await away(p); await toArticles(p);
    ok((await listed(p, "Articles (5)")).titles.length === 5, "the next visit to the tab reads the website again");

    // ---------- No address for the blog: no links at all ----------
    await sql(`update settings set value = '"/"'::jsonb where key = 'community.blog_path'; select 1`);
    await away(p); await toArticles(p);
    st = await listed(p, "Articles (5)");
    c = await sr(p, `return { text: r.querySelector("#blog-list").innerText, spans: r.querySelectorAll("#blog-list .mp-title span").length }`);
    ok(st.links === 0 && st.titles.length === 5 && c.spans === 5 && !/Read the article/.test(c.text), "an article with no link shows its title as words and no \"Read the article\"");
    await website({ down: true });
    await away(p); await toArticles(p);
    await dela(p).locator("#blog-down").waitFor({ timeout: 20000 });
    st = await state(p);
    ok(st.down === "Dela AI could not load the articles from the Lawfecta website just now. Open this tab again in a minute." && st.links === 0, "and the message for a website that is away has no link then: " + st.down);
    await sql(`update settings set value = '"blog"'::jsonb where key = 'community.blog_path'; select 1`);
    await website({ posts: POSTS });
    await s.ctx.close();

    // ---------- A freelancer gets the same blog ----------
    s = await open(browser, FL, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav").waitFor({ timeout: 20000 });
    await toArticles(p);
    st = await listed(p, /Articles \(\d+\)/);
    ok(st.about === ABOUT_BLOG && st.count === "Articles (5)" && /blog-audience-all=All articles\*/.test(st.buttons), "a freelancer sees the same five articles, starting on \"All articles\"");
    await pick(p, "freelancers");
    ok((await state(p)).titles.join("|") === T(2), "and can browse by audience");
    await s.ctx.close();

    // ---------- The post type set to 0 closes the list ----------
    await sql("update settings set value = '0'::jsonb where key = 'bd.blog_data_id'; select 1");
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav").waitFor({ timeout: 20000 });
    await toArticles(p);
    await dela(p).locator("#blog-list [role=alert]").waitFor({ timeout: 20000 });
    st = await state(p);
    ok((await dela(p).locator("#blog-list [role=alert]").textContent()) === "This page is not open for your account yet." && st.titles.length === 0 && st.count === "Articles", "with the blog's post type set to 0 the tab says it is not open, with no card");
    await sql("update settings set value = '14'::jsonb where key = 'bd.blog_data_id'; select 1");
    await s.ctx.close();

    // ---------- The older Community page (community_hub off): its "Blog" tab shows the blog too ----------
    await sql("update feature_switches set state = 'off' where key = 'community_hub'; select 1");
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#com-boards").waitFor({ timeout: 20000 });
    await dela(p).locator("#com-boards button", { hasText: "Blog" }).click();
    st = await listed(p, /Blog \(\d+\)/);
    ok(st.about === ABOUT_BLOG && st.count === "Blog (5)" && st.titles.length === 5 && /blog-audience-all=All articles\*/.test(st.buttons), "on the older Community page the Blog tab lists the Lawfecta blog, under the name Blog: " + st.count);
    await s.ctx.close();

    console.log("community blog browser tests passed:", passed);
  } finally {
    await website({}).catch(() => null);
    if (was) for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    if (wasSet) for (const w of wasSet) await sql(`update settings set value = '${String(w.value).split("'").join("''")}'::jsonb where key = '${w.key}'; select 1`);
    await sql("delete from bd_posts; delete from bd_posts_state; select 1").catch(() => null);
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
