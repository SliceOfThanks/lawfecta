// Browser test of step 150 (docs/briefs/step-150-community-products.md): "Courses & Products" in Community's Learning
// menu. The switch off (the row of links unchanged); the page for an attorney and for a freelancer, each with only
// their own list; the price as the website gives it; "View on Lawfecta" in a new tab on the website's own host; a link
// to another site never written; a description with a script shown as plain text; the other side refused; the Team's
// two buttons; "You have this" and "Open in My Programs"; My Programs' empty state; the search box; the Overview
// button; the entry with and without the Learning menu of step 146; the admin page "Products" with "Read from the
// website now" and "Fields the website sent"; a product unpublished or deleted on the website; the website not
// answering; no products at all; and a phone's width.
// Needs tools/dbtest.sh, then tests/pw/server.ts.   BASE=http://127.0.0.1:8798 node tests/pw/community-products-test.js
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
const website = (b) => fetch(BASE + "/test/products", { method: "POST", body: JSON.stringify(b || {}) }).then((r) => r.json());
// The product pages and pictures live on the Lawfecta website. Here a stand-in answers for that host, so nothing leaves this machine.
const SITE = "https://www.lawfecta.co";
async function open(browser, uid, extra, size, widget) {
  const ctx = await browser.newContext({ viewport: size || { width: 1400, height: 950 }, deviceScaleFactor: 1 });
  await ctx.route(SITE + "/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.startsWith("/images/")) return route.fulfill({ contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg' width='400' height='200'><rect width='400' height='200' fill='#8a1c3c'/></svg>" });
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Product</title><body><h1 id='product-h'>Product page on the Lawfecta website</h1><p>" + u.pathname + "</p></body>" });
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget || "DELA-App"}?uid=${uid}&plan=` + (extra || ""));
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const shot = (pg, name) => pg.screenshot({ path: path.join(SHOTS, "150-" + name + ".png") });
const ATT = 4890, FL = 4891, FL2 = 4892, TEAM = 4893;
const SW = ["profiles", "talent_search", "new_layout", "community", "community_hub", "community_products", "community_programs", "community_market", "master_pages", "flex_gigs"];
const PROGRAM = "Paratechnologist Program P150";
// Two products the stand-in website does not have by itself: one whose link points at another site, one with a long name
const EXTRA = [
  { post_id: "7504", data_id: "75", user_id: "1", post_status: "1", post_title: "Off-site link product", post_caption: "Its link points at another site.", post_price: "Free", post_category: "Guides", post_filename: "https://evil.example/attorney-resources/x", post_live_date: "20261101090000" },
  { post_id: "7403", data_id: "74", user_id: "1", post_status: "1", post_title: "Client Onboarding Kit for Legal Freelancers with a very long name that must wrap on a narrow phone screen", post_caption: "Forms and emails.", post_price: "$9", post_category: "Templates", post_filename: "freelancer-resources/client-onboarding-kit", post_live_date: "20261101090000" }];
const navNames = (pg) => sr(pg, "return [...r.querySelectorAll('#hb-nav > button[data-view], #hb-nav > details > summary')].map((b) => b.textContent.trim())");
const titles = (pg) => sr(pg, "return [...r.querySelectorAll('#hb-prod-list .pr-card h3')].map((x) => x.textContent)");
const card = (pg, title) => dela(pg).locator("#hb-prod-list .pr-card", { hasText: title });
const cards = async (pg, n) => { await pg.waitForFunction((k) => { const r = document.querySelector(".dela-host").shadowRoot; return r.querySelectorAll("#hb-prod-list .pr-card").length === k && !r.querySelector("#hb-prod-list .muted"); }, n, { timeout: 15000 }).catch(() => null); return titles(pg); };
// Nothing on the page reaches past the screen's right edge (the row of links scrolls sideways by design)
const wide = (pg, sel) => pg.evaluate((s) => { const r = document.querySelector(".dela-host").shadowRoot; const vw = document.documentElement.clientWidth;
  const bad = [...r.querySelectorAll(s)].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && !e.closest(".hb-nav, .hb-spacetabs, .scroll") && (b.right > vw + 1 || b.left < -1); }).map((e) => e.tagName + "." + e.className + ":" + Math.round(e.getBoundingClientRect().right));
  return { vw, page: document.documentElement.scrollWidth, bad: bad.slice(0, 5) }; }, sel);
const due = () => sql("update bd_products_state set tried_at = now() - interval '2 hours'; select 1");
// The Team reads from the website at once, on the admin page
async function readNow(browser, expect) {
  const s = await open(browser, TEAM, "&tab=products", null, "DELA-Admin");
  await dela(s.page).locator("#pra-read").click();
  await dela(s.page).getByText(expect).first().waitFor({ timeout: 15000 });
  await s.ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  let was = null, wasSet = null;
  try {
    was = await sql("select key, state from feature_switches where key in ('" + SW.join("','") + "')");
    wasSet = await sql("select key, value::text as value from settings where key in ('site.url', 'community.products_attorney_post_type', 'community.products_freelancer_post_type', 'community.products_fields')");
    await website({ extra: EXTRA });
    await sql("update feature_switches set state = 'everyone' where key in ('" + SW.join("','") + "'); select 1");
    await sql(`update settings set value = '"${SITE}"'::jsonb where key = 'site.url';
      update settings set value = '75'::jsonb where key = 'community.products_attorney_post_type'; update settings set value = '74'::jsonb where key = 'community.products_freelancer_post_type';
      delete from bd_posts where kind in ('product_attorney', 'product_freelancer'); delete from bd_products_state;
      insert into people (bd_member_id, display_name, email) values (${ATT}, 'Alex Morgan', '${ATT}@test.invalid'), (${FL}, 'Jordan Mills', '${FL}@test.invalid'), (${FL2}, 'Riley Frost', '${FL2}@test.invalid'), (${TEAM}, 'Lawfecta Team', '${TEAM}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${TEAM}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL2}), 'freelancer', 'fl_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${ATT}, ${FL}, ${FL2}, ${TEAM}]) x where not exists (select 1 from access_list where bd_member_id = x and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'support' from people where bd_member_id = ${TEAM} and not exists (select 1 from staff_roles s where s.person_id = people.id);
      insert into member_profiles (person_id, side, body, missing, score) select id, 'attorney', '{"first_name":"Alex","last_name":"Morgan","firm_name":"Morgan Legal"}', '{}', 100 from people where bd_member_id = ${ATT} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Jordan","last_name":"Mills"}', '{}', 100 from people where bd_member_id = ${FL} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Riley","last_name":"Frost"}', '{}', 100 from people where bd_member_id = ${FL2} on conflict do nothing;
      update program_enrollments set active = false where person_id in (select id from people where bd_member_id in (${ATT}, ${FL}, ${FL2}, ${TEAM}));
      update programs set published = false, bd_product_id = '' where name = '${PROGRAM}';
      select 1`);

    // ---------- The switch off: the site looks as it does now ----------
    await sql("update feature_switches set state = 'off' where key = 'community_products'; select 1");
    let s = await open(browser, ATT, "&tab=community"), p = s.page;
    await dela(p).locator("#hb-nav").waitFor();
    const navOff = await navNames(p);
    ok(navOff.join("|") === "Overview|Discussions|Articles|Learning|Marketplace", "switch off: no \"Courses & Products\" in the row of links: " + navOff.join("|"));
    await dela(p).locator("#hb-g-learning").click();
    const menuOff = await sr(p, "return [...r.querySelectorAll('details[data-group=learning] .hb-menu button')].map((b) => b.textContent.trim())");
    ok(menuOff.join("|") === "My Programs|Resources|Events", "switch off: the Learning menu is as it was: " + menuOff.join("|"));
    ok(await sr(p, "return !r.querySelector('#hb-products-tile') && !r.querySelector('#hb-learn-offer')"), "switch off: no button on the Overview");
    await s.ctx.close();
    s = await open(browser, ATT, "&tab=community&view=products"); p = s.page;
    await dela(p).locator("#hb-welcome").waitFor();
    ok(await sr(p, "return !r.querySelector('#hb-prod-h')"), "switch off: a link to the page shows the Overview");
    ok((await sql("select count(*)::int n from bd_products_state"))[0].n === 0, "switch off: the website was not asked for products");
    await s.ctx.close();

    // ---------- On, without the Learning menu of step 146 and without My Programs ----------
    await sql("update feature_switches set state = 'everyone' where key = 'community_products'; update feature_switches set state = 'off' where key in ('community_market', 'community_programs'); select 1");
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav").waitFor();
    ok((await navNames(p)).join("|") === "Overview|Discussions|Articles|Learning|Events", "with step 146 and My Programs off, \"Learning\" is one link in the row: " + (await navNames(p)).join("|"));
    const tile = await sr(p, "const t = r.querySelector('#hb-learn-offer #hb-products-tile'); return t ? [t.querySelector('strong').textContent, t.querySelector('small').textContent] : null");
    ok(tile && tile[0] === "Courses & Products" && tile[1] === "Courses and tools from Lawfecta", "the Overview has one button \"Courses & Products\" with its line: " + JSON.stringify(tile));
    await shot(p, "01-overview-attorney");
    await dela(p).locator('#hb-nav button[data-view="learning"]').click();
    await dela(p).locator("#hb-prod-h").waitFor();
    let list = await cards(p, 3);
    ok(list.join("|") === "Delegation Masterclass|Firm Intake Toolkit|Off-site link product", "an attorney sees the attorney products, published only, newest first: " + list.join("|"));
    const head = await sr(p, "return [r.querySelector('#hb-prod-h').textContent, r.querySelector('#hb-prod-h').parentNode.querySelector('p').textContent, r.querySelector('#hb-prod-count').textContent, r.querySelector('#hb-prod-q').placeholder]");
    ok(head[0] === "Courses & Products" && head[1] === "Courses, templates and tools from Lawfecta." && head[2] === "Showing 3 of 3 products.", "the heading, the line and the count: " + JSON.stringify(head));
    ok(await sr(p, "return !r.querySelector('#hb-learn-tabs') && !r.querySelector('#hb-prod-team .hb-chip')"), "one section under Learning, and no Team buttons for a member");
    const kit = await sr(p, "const c = [...r.querySelectorAll('.pr-card')].find((x) => x.querySelector('h3').textContent === 'Firm Intake Toolkit'); const go = c.querySelector('a.pr-go'); return { price: c.querySelector('.pr-price').textContent, text: c.querySelector('.pr-text').textContent, cat: c.querySelector('.hb-art .hb-tag').textContent, href: go.getAttribute('href'), target: go.target, rel: go.rel, label: go.textContent, img: (c.querySelector('img.pr-img') || {}).src || '', html: c.innerHTML.includes('<script') }");
    ok(kit.price === "$49.00" && kit.cat === "Templates", "the card shows the price as the website gives it, and the category: " + kit.price + " / " + kit.cat);
    ok(kit.text === "Checklists & scripts for a firm's intake. Ready to edit." && !kit.html && await p.evaluate(() => window.hacked === undefined), "a description with markup and a script shows as plain text, and nothing ran: " + kit.text);
    ok(kit.label === "View on Lawfecta" && kit.href === SITE + "/attorney-resources/firm-intake-toolkit" && kit.target === "_blank" && /noopener/.test(kit.rel), "\"View on Lawfecta\" is a link to the product's own page, in a new tab: " + kit.href);
    ok(kit.img === SITE + "/images/products/intake.png", "the picture comes from the website's own host: " + kit.img);
    const mc = await sr(p, "const c = [...r.querySelectorAll('.pr-card')].find((x) => x.querySelector('h3').textContent === 'Delegation Masterclass'); return { price: !!c.querySelector('.pr-price'), text: c.querySelector('.pr-text').textContent, img: !!c.querySelector('img') }");
    ok(!mc.price && mc.text === "A short course on handing work over well." && !mc.img, "a product with no price shows none, and one with no picture shows the plain card");
    const off = await sr(p, "const c = [...r.querySelectorAll('.pr-card')].find((x) => x.querySelector('h3').textContent === 'Off-site link product'); return { a: c.querySelectorAll('a').length, note: (c.querySelector('.pr-nolink') || {}).textContent || '', evil: c.innerHTML.includes('evil.example'), price: c.querySelector('.pr-price').textContent }");
    ok(off.a === 0 && !off.evil && off.note === "The page for this one is not ready yet." && off.price === "Free", "a link to another site is never written as a link: " + JSON.stringify(off));
    ok(!(await sr(p, "return r.querySelector('#hb-prod-list').textContent")).match(/Attorney draft product|Paratechnologist|Proposal Templates/), "no unpublished product and nothing from the freelancer list");
    const note = await sr(p, "return [r.querySelector('#hb-prod-note').textContent, r.querySelector('.mp-fresh').textContent]");
    ok(/You buy on the Lawfecta website \(www\.lawfecta\.co\)/.test(note[0]) && /^Last read from the Lawfecta website /.test(note[1]), "the page says where buying happens and when the list was read");
    await shot(p, "02-products-attorney");
    // The button opens the product's page on the website in a new tab
    const [tabPage] = await Promise.all([s.ctx.waitForEvent("page"), card(p, "Firm Intake Toolkit").locator("a.pr-go").click()]);
    await tabPage.waitForLoadState();
    ok(tabPage.url() === SITE + "/attorney-resources/firm-intake-toolkit" && (await tabPage.locator("#product-h").count()) === 1, "it opens on www.lawfecta.co in a new tab, and Dela AI stays open: " + tabPage.url());
    await tabPage.close();
    ok(await sr(p, "return !!r.querySelector('#hb-prod-h')"), "the Courses & Products page is still there");
    // Search and the category list
    await dela(p).locator("#hb-prod-q").fill("intake"); await dela(p).locator("#hb-prod-q").press("Enter");
    list = await cards(p, 1);
    ok(list.join("|") === "Firm Intake Toolkit" && (await sr(p, "return r.querySelector('#hb-prod-count').textContent")) === "Showing 1 of 1 product.", "the search box narrows the list: " + list.join("|"));
    await dela(p).locator("#hb-prod-q").fill("zzzz nothing"); await dela(p).locator("#hb-prod-q").press("Enter");
    await dela(p).locator("#hb-prod-none").waitFor();
    ok((await sr(p, "return r.querySelector('#hb-prod-none').textContent")) === "No course or product matches your search.", "a search with no match says so");
    await dela(p).locator("#hb-prod-q").fill(""); await dela(p).locator("#hb-prod-q").press("Enter");
    await cards(p, 3);
    const cats = await sr(p, "return [...r.querySelectorAll('#hb-prod-cat option')].map((o) => o.textContent)");
    ok(cats.join("|") === "All categories|Courses|Guides|Templates", "the category list holds this side's categories: " + cats.join("|"));
    await dela(p).locator("#hb-prod-cat").selectOption("Courses");
    list = await cards(p, 1);
    ok(list.join("|") === "Delegation Masterclass", "the category filter works");
    await dela(p).locator("#hb-prod-cat").selectOption("");
    await cards(p, 3);
    // Community's search box finds products too
    await dela(p).locator("#hb-find").fill("toolkit"); await dela(p).locator("#hb-find-go").click();
    await dela(p).locator("#hb-found-p .pr-row").first().waitFor();
    const found = await sr(p, "return [r.querySelector('#hb-found-sub').textContent, r.querySelector('#hb-found-p h2').textContent, [...r.querySelectorAll('#hb-found-p .pr-row-t')].map((x) => x.textContent).join('|'), r.querySelector('#hb-found-p .pr-row a.pr-go').getAttribute('href'), r.querySelector('#hb-found-p .hb-meta').textContent]");
    ok(found[0] === "Discussions in your spaces, articles and products." && found[1] === "Courses & Products (1)" && found[2] === "Firm Intake Toolkit" && found[3] === SITE + "/attorney-resources/firm-intake-toolkit" && /\$49\.00/.test(found[4]),
      "Community's search finds products: " + JSON.stringify(found));
    await shot(p, "03-search");
    // The other side is refused by the server, whatever the page asks for
    const headers = await new Promise((resolve) => { p.on("request", function h(r) { if (r.url().includes("/api/community/products")) { p.off("request", h); resolve(r.headers()); } }); dela(p).locator("#hb-find").fill("masterclass").then(() => dela(p).locator("#hb-find-go").click()); });
    const refused = await p.evaluate(async ([base, hs]) => { const out = []; for (const q of ["?side=freelancer", "?side=both"]) { const r = await fetch(base + "/api/community/products" + q, { headers: { "x-dela-session": hs["x-dela-session"] } }); const j = await r.json(); out.push([r.status, j.ok, j.reason, !!j.products]); } return out; }, [BASE, headers]);
    ok(refused.every((x) => x[0] === 403 && x[1] === false && x[2] === "forbidden" && x[3] === false), "an attorney asking the server for the freelancer list is refused: " + JSON.stringify(refused));
    const adminTry = await p.evaluate(async ([base, hs]) => { const a = await fetch(base + "/api/admin/products", { headers: { "x-dela-session": hs["x-dela-session"] } }); const b = await fetch(base + "/api/admin/products/sync", { method: "POST", headers: { "x-dela-session": hs["x-dela-session"], "content-type": "application/json" }, body: "{}" }); return [a.status, b.status]; }, [BASE, headers]);
    ok(adminTry[0] === 403 && adminTry[1] === 403, "a member cannot open the Team's page or read from the website on demand: " + adminTry.join(", "));
    await s.ctx.close();
    // The Overview button, and a direct link
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-products-tile").click();
    await dela(p).locator("#hb-prod-h").waitFor();
    ok((await cards(p, 3)).length === 3, "the Overview button opens the page");
    await s.ctx.close();
    s = await open(browser, ATT, "&tab=community&view=products"); p = s.page;
    await dela(p).locator("#hb-prod-h").waitFor();
    ok(true, "a link with view=products opens the page");
    await s.ctx.close();

    // ---------- A freelancer: only the freelancer list ----------
    s = await open(browser, FL, "&tab=community"); p = s.page;
    const flTile = await sr(p, "const t = r.querySelector('#hb-offer #hb-products-tile'); return t ? t.querySelector('strong').textContent + '|' + t.querySelector('small').textContent : ''");
    ok(flTile === "Courses & Products|Courses and tools from Lawfecta", "a freelancer's Overview has the button beside their other buttons: " + flTile);
    await dela(p).locator('#hb-nav button[data-view="learning"]').click();
    await dela(p).locator("#hb-prod-h").waitFor();
    list = await cards(p, 3);
    ok(list[0] === "Paratechnologist Course" && list[1] === "Proposal Templates for Legal Freelancers" && /^Client Onboarding Kit/.test(list[2]) && list.length === 3, "a freelancer sees the freelancer products only: " + list.join("|"));
    const para = await sr(p, "const c = r.querySelector('.pr-card'); return [c.querySelector('.pr-price').textContent, c.querySelector('a.pr-go').getAttribute('href'), !!c.querySelector('.pr-have')]");
    ok(para[0] === "$199" && para[1] === SITE + "/freelancer-resources/paratechnologist-course" && !para[2], "with its own price and link, and no \"You have this\" yet: " + JSON.stringify(para));
    ok((await sr(p, "return [...r.querySelectorAll('.pr-card .pr-price')].map((x) => x.textContent).join('|')")) === "$199|From $19|$9", "a price in words is shown as it is");
    await shot(p, "04-products-freelancer");
    await s.ctx.close();

    // ---------- With the Learning menu of step 146 and My Programs ----------
    await sql("update feature_switches set state = 'everyone' where key in ('community_market', 'community_programs'); select 1");
    s = await open(browser, FL, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-g-learning").click();
    const menu = await sr(p, "return [...r.querySelectorAll('details[data-group=learning] .hb-menu button')].map((b) => b.textContent.trim())");
    ok(menu.join("|") === "My Programs|Courses & Products|Resources|Events", "in the Learning menu, \"Courses & Products\" sits after \"My Programs\" and before \"Resources\": " + menu.join("|"));
    await shot(p, "05-learning-menu");
    // My Programs' empty state links to the page
    await dela(p).locator('#hb-nav button[data-view="learning"]').click();
    await dela(p).locator("#pg-empty").waitFor();
    ok((await sr(p, "return r.querySelector('#pg-browse').textContent")) === "Browse Courses & Products", "My Programs' empty state has the link \"Browse Courses & Products\"");
    await shot(p, "06-my-programs-empty");
    await dela(p).locator("#pg-browse").click();
    await dela(p).locator("#hb-prod-h").waitFor();
    ok((await cards(p, 3)).length === 3 && (await sr(p, "return r.querySelector('#hb-g-learning').classList.contains('on')")), "it opens Courses & Products, under Learning");
    await s.ctx.close();
    // Enrolled in the program that this product sells: "You have this" and "Open in My Programs"
    await sql(`insert into programs (name, summary, audience, bd_product_id, published) select '${PROGRAM}', 'Course lessons and tools.', 'freelancer', '', true where not exists (select 1 from programs where name = '${PROGRAM}');
      update programs set bd_product_id = '7401', published = true, audience = 'freelancer' where name = '${PROGRAM}';
      select dela_program_enroll_set((select id from programs where name = '${PROGRAM}'), (select id from people where bd_member_id = ${FL}), true, 'hand', 'Enrolled for the browser test', null, null); select 1`);
    s = await open(browser, FL, "&tab=community&view=products"); p = s.page;
    await dela(p).locator("#hb-prod-h").waitFor();
    await cards(p, 3);
    const mine = await sr(p, "return [...r.querySelectorAll('.pr-card')].map((c) => [c.querySelector('h3').textContent.slice(0, 12), (c.querySelector('.pr-have') || {}).textContent || '', (c.querySelector('.hb-lacts button, .hb-lacts a') || {}).textContent])");
    ok(mine[0][1] === "You have this" && mine[0][2] === "Open in My Programs" && mine[1][1] === "" && mine[1][2] === "View on Lawfecta", "the product the member has says \"You have this\" and \"Open in My Programs\"; the other stays \"View on Lawfecta\": " + JSON.stringify(mine));
    await shot(p, "07-you-have-this");
    await card(p, "Paratechnologist Course").locator("button", { hasText: "Open in My Programs" }).click();
    await dela(p).locator("#pg-name").waitFor();
    ok((await sr(p, "return r.querySelector('#pg-name').textContent")) === PROGRAM, "\"Open in My Programs\" opens that program");
    await s.ctx.close();
    s = await open(browser, FL2, "&tab=community&view=products"); p = s.page;
    await dela(p).locator("#hb-prod-h").waitFor();
    await cards(p, 3);
    ok(await sr(p, "return !r.querySelector('.pr-have') && r.querySelectorAll('a.pr-go').length === 3"), "a freelancer who is not enrolled sees \"View on Lawfecta\" on every product");
    await s.ctx.close();

    // ---------- The Lawfecta Team: both lists, two small buttons ----------
    s = await open(browser, TEAM, "&tab=community&view=products"); p = s.page;
    await dela(p).locator("#hb-prod-team .hb-chip").first().waitFor();
    const chips = await sr(p, "return [...r.querySelectorAll('#hb-prod-team .hb-chip')].map((b) => b.textContent + ':' + b.getAttribute('aria-pressed'))");
    ok(chips.join("|") === "Attorney products:true|Freelancer products:false", "the Team has two small buttons, on the list of their own workspace first: " + chips.join("|"));
    await dela(p).locator('#hb-prod-team .hb-chip[data-products="freelancer"]').click();
    await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot; const h3 = r.querySelector("#hb-prod-list .pr-card h3"); return h3 && h3.textContent === "Paratechnologist Course"; });
    ok((await titles(p)).length === 3 && await sr(p, "return r.querySelector('#hb-prod-team .hb-chip[data-products=freelancer]').getAttribute('aria-pressed') === 'true' && !r.querySelector('.pr-have')"), "\"Freelancer products\" shows the freelancer list, never the two together");
    await shot(p, "08-team");
    await s.ctx.close();

    // ---------- The admin page "Products" ----------
    s = await open(browser, TEAM, "&tab=products", null, "DELA-Admin"); p = s.page;
    await dela(p).locator("#pra-attorney-table").waitFor({ timeout: 20000 });
    const adm = await sr(p, "return { type: [r.querySelector('#pra-attorney-type').textContent, r.querySelector('#pra-freelancer-type').textContent], state: r.querySelector('#pra-attorney-state').textContent, sw: r.querySelector('#pra-switch').textContent, where: r.querySelector('#pra-where').textContent, rows: [...r.querySelectorAll('#pra-attorney-table tbody tr')].map((t) => [...t.children].slice(0, 4).map((c) => c.textContent).join(' ~ ')) }");
    ok(adm.type[0] === "Website post type id: 75" && adm.type[1] === "Website post type id: 74", "the admin page shows the two post type ids: " + adm.type.join(" / "));
    ok(/^4 products read, 3 published\. Last read /.test(adm.state) && /On for everyone/.test(adm.sw) && /Settings, Community/.test(adm.where), "how many were read, when, the switch, and where the ids are changed: " + adm.state);
    ok(adm.rows.length === 4 && adm.rows.some((x) => /^Firm Intake Toolkit.* ~ \$49\.00 ~ Published ~ Open on the website$/.test(x)) && adm.rows.some((x) => /^Delegation Masterclass.* ~ No price sent ~ Published/.test(x))
      && adm.rows.some((x) => /^Attorney draft product.* ~ \$5 ~ Not published/.test(x)) && adm.rows.some((x) => /^Off-site link product.* ~ Free ~ Published ~ No link read$/.test(x)), "each product with its price as sent, published or not, and its link: " + JSON.stringify(adm.rows));
    ok(/Program: Paratechnologist Program P150/.test(await sr(p, "return r.querySelector('#pra-freelancer-table').textContent")), "a product that a program names says which program");
    ok(await sr(p, "return !r.querySelector('#pra-attorney-table input, #pra-attorney-table select, #pra-attorney-table textarea')"), "nothing on a product can be edited here");
    await dela(p).locator('#pra-attorney-table tr[data-product="7501"] button').click();
    await dela(p).locator("#pra-fields-table").waitFor();
    const fld = await sr(p, "return { for: r.querySelector('#pra-fields-for').textContent, fields: Object.fromEntries([...r.querySelectorAll('#pra-fields-table tbody tr')].map((t) => [t.children[0].textContent, t.children[1].textContent])), read: Object.fromEntries([...r.querySelectorAll('#pra-read-table tbody tr')].map((t) => [t.children[0].textContent, t.children[1].textContent])) }");
    ok(/^Firm Intake Toolkit · Website post 7501 · Attorney products$/.test(fld.for) && fld.fields.post_price === "$49.00" && fld.fields.post_filename === "attorney-resources/firm-intake-toolkit" && fld.fields.post_status === "1",
      "\"Fields the website sent\" lists every field of the chosen product: " + Object.keys(fld.fields).join(", "));
    ok(fld.read.Price === "$49.00" && fld.read["Link (a path on the website)"] === "/attorney-resources/firm-intake-toolkit" && fld.read.Title === "Firm Intake Toolkit", "and what Dela AI read from it");
    ok((await sr(p, "return r.querySelector('#pra-names-table').textContent")).includes("post_price, price"), "the field names in use are shown");
    await shot(p, "09-admin");
    await s.ctx.close();

    // ---------- The copy follows the website ----------
    // One product deleted and one unpublished on the website: gone after the next read
    const now = await (await fetch(BASE + "/test/products", { method: "POST", body: "{}" })).json();
    ok(now.ok, "the stand-in website answers");
    const sample = [
      { post_id: "7501", data_id: "75", post_status: "0", post_title: "Firm Intake Toolkit", post_price: "$49.00", post_filename: "attorney-resources/firm-intake-toolkit" },
      { post_id: "7504", data_id: "75", post_status: "1", post_title: "Off-site link product", post_price: "Free", post_filename: "https://evil.example/attorney-resources/x" },
      { post_id: "7401", data_id: "74", post_status: "1", post_title: "Paratechnologist Course", post_price: "$199", post_filename: "freelancer-resources/paratechnologist-course" }];
    await website({ posts: sample });
    await readNow(browser, "Read from the website.");
    s = await open(browser, ATT, "&tab=community&view=products"); p = s.page;
    await dela(p).locator("#hb-prod-h").waitFor();
    list = await cards(p, 1);
    ok(list.join("|") === "Off-site link product", "a product deleted or unpublished on the website is gone after the next read: " + list.join("|"));
    await s.ctx.close();
    // The website does not answer: the last list stays, and the page says so
    await website({ down: true });
    await readNow(browser, "The website did not answer for every list");
    s = await open(browser, ATT, "&tab=community&view=products"); p = s.page;
    await dela(p).locator("#hb-prod-h").waitFor();
    list = await cards(p, 1);
    ok(list.join("|") === "Off-site link product" && /did not answer the last time Dela AI asked/.test(await sr(p, "return r.querySelector('.mp-fresh').textContent")), "the website not answering keeps the last list, and the page says it may be out of date");
    await s.ctx.close();
    s = await open(browser, TEAM, "&tab=products", null, "DELA-Admin"); p = s.page;
    await dela(p).locator("#pra-attorney-state").waitFor({ timeout: 20000 });
    ok(/did not work/.test(await sr(p, "return r.querySelector('#pra-attorney-state').textContent")), "and the admin page says the last try did not work");
    await s.ctx.close();
    // No products at all
    await website({ posts: [] });
    await readNow(browser, "Read from the website.");
    s = await open(browser, ATT, "&tab=community&view=products"); p = s.page;
    await dela(p).locator("#hb-prod-none").waitFor();
    ok((await sr(p, "return r.querySelector('#hb-prod-none').textContent")) === "No courses or products yet. New ones show here when Lawfecta publishes them.", "with no products the page says so");
    await shot(p, "10-none");
    await s.ctx.close();
    await website({ extra: EXTRA });
    await readNow(browser, "Read from the website.");

    // ---------- A phone's width ----------
    const PHONE = { width: 390, height: 800 };
    s = await open(browser, FL, "&tab=community&view=products", PHONE); p = s.page;
    await dela(p).locator("#hb-prod-h").waitFor();
    await cards(p, 3);
    let w = await wide(p, "#hb-main *");
    ok(w.page <= w.vw + 1 && !w.bad.length, "Courses & Products fits a phone, a long title included: page " + w.page + ", screen " + w.vw + " " + w.bad.join(", "));
    await shot(p, "11-phone-products");
    await dela(p).locator("#hb-find").fill("onboarding"); await dela(p).locator("#hb-find-go").click();
    await dela(p).locator("#hb-found-p .pr-row").first().waitFor();
    w = await wide(p, "#hb-main *");
    ok(w.page <= w.vw + 1 && !w.bad.length, "the search results fit a phone: page " + w.page + " " + w.bad.join(", "));
    await shot(p, "12-phone-search");
    await s.ctx.close();
    s = await open(browser, TEAM, "&tab=community&view=products", PHONE); p = s.page;
    await dela(p).locator("#hb-prod-team .hb-chip").first().waitFor();
    await cards(p, 3);
    w = await wide(p, "#hb-main *");
    ok(w.page <= w.vw + 1 && !w.bad.length, "the Team's two buttons fit a phone: page " + w.page + " " + w.bad.join(", "));
    await s.ctx.close();
    s = await open(browser, TEAM, "&tab=products", PHONE, "DELA-Admin"); p = s.page;
    await dela(p).locator("#pra-attorney-table").waitFor({ timeout: 20000 });
    ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 391, "the admin page Products has no sideways scroll on a phone");
    await shot(p, "13-phone-admin");
    await s.ctx.close();
    console.log("community products browser tests passed:", passed);
  } finally {
    await website({}).catch(() => null);
    await sql(`update programs set published = false, bd_product_id = '' where name = '${PROGRAM}'; update program_enrollments set active = false where program_id in (select id from programs where name = '${PROGRAM}');
      delete from bd_posts where kind in ('product_attorney', 'product_freelancer'); delete from bd_products_state; select 1`).catch(() => null);
    if (was) for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    if (wasSet) for (const w of wasSet) await sql(`update settings set value = '${w.value.replace(/'/g, "''")}'::jsonb where key = '${w.key}'; select 1`);
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
