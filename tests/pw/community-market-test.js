// Browser test of step 146 (docs/briefs/step-146-community-market.md): the Community Marketplace and Resources.
// With the switch off the Community page is as before. With it on: "Learning" and "Marketplace" in the row of links,
// Resources & templates for both sides (search, category, a link and a download), Member Services and Member
// Promotions for attorneys only, the Overview's "Recommended resources", the admin page "Resources" (add, a file with
// the sensitive data notice, edit, hide), and every new screen at a phone's width.
// Needs tools/dbtest.sh, then tests/pw/server.ts.   BASE=http://127.0.0.1:8792 node tests/pw/community-market-test.js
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
async function open(browser, uid, extra, size, widget) {
  const ctx = await browser.newContext({ viewport: size || { width: 1400, height: 950 }, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await ctx.route("https://example.com/**", (r) => r.fulfill({ contentType: "text/html", body: "<title>Outside page</title>An outside page." }));
  await page.goto(`${BASE}/page/${widget || "DELA-App"}?uid=${uid}&plan=` + (extra || ""));
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const shot = (pg, name) => pg.screenshot({ path: path.join(SHOTS, "146-" + name + ".png") });
const toast = async (pg, words) => { await dela(pg).getByText(words).first().waitFor({ timeout: 10000 }); };
// The attorney and the two freelancers are the ones the test website has promotions for (tests/pw/server.ts)
const ATT = 4810, FL = 4811, FL2 = 4812, TEAM = 4863;
const SW = ["profiles", "talent_search", "new_layout", "community", "community_hub", "community_market", "master_pages", "hide_last_names", "flex_gigs"];
const TAG = "Mk" + Date.now();
const nav = (pg) => sr(pg, `return [...r.querySelectorAll("#hb-nav > button, #hb-nav > details > summary")].map((b) => b.textContent.trim() + (b.matches("button") ? (b.getAttribute("aria-selected") === "true" ? "*" : "") : (b.classList.contains("on") ? "*" : ""))).join(",")`);
const menu = (pg, g) => sr(pg, `return [...r.querySelectorAll("#hb-nav details[data-group=" + a + "] .hb-menu button")].map((b) => b.textContent.trim()).join(",")`, g);
// A page of a group opens from its menu; a group with one page (here "Learning", which holds Resources only) is a plain link
const pick = async (pg, group, name) => { if (await dela(pg).locator("#hb-g-" + group).count()) { await dela(pg).locator("#hb-g-" + group).click(); await dela(pg).locator("#hb-nav .hb-menu").getByRole("tab", { name, exact: true }).click(); } else await dela(pg).locator("#hb-nav").getByRole("tab", { name, exact: true }).click(); };
const titles = (pg, id) => sr(pg, `return [...r.querySelectorAll("#" + a + "-list .hb-listing h3")].map((x) => x.textContent)`, id);
const wide = (p) => p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const vw = document.documentElement.clientWidth; const bad = [...r.querySelectorAll("#community-page *, .dela-modal, .dela-modal *")].filter((e) => { const b = e.getBoundingClientRect(); const scroller = e.closest(".hb-spacetabs"); return b.width > 0 && !scroller && (b.right > vw + 1 || b.left < -1); }).map((e) => e.tagName + "." + e.className + "#" + e.id + ":" + Math.round(e.getBoundingClientRect().right)); return { vw, page: document.documentElement.scrollWidth, bad: bad.slice(0, 5) }; });

(async () => {
  const browser = await chromium.launch();
  let was = null;
  try {
    was = await sql("select key, state from feature_switches where key in ('" + SW.join("','") + "')");
    await sql("update feature_switches set state = 'everyone' where key in ('" + SW.join("','") + "'); update feature_switches set state = 'off' where key = 'community_market'; update settings set value = 'false' where key = 'verify.freelancer_linkedin'; delete from bd_posts; delete from bd_posts_state; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Mara Master', '${ATT}@test.invalid'), (${FL}, 'Nia Chrono', '${FL}@test.invalid'), (${FL2}, 'Fern Custody', '${FL2}@test.invalid'), (${TEAM}, 'Tess Team', '${TEAM}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${TEAM}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = x), 'freelancer', 'fl_plus', 'staff_grant') from unnest(array[${FL}, ${FL2}]) x;
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${ATT}, ${FL}, ${FL2}, ${TEAM}]) x where not exists (select 1 from access_list where bd_member_id = x and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'support' from people where bd_member_id = ${TEAM} and not exists (select 1 from staff_roles s where s.person_id = people.id);
      insert into member_profiles (person_id, side, body, missing, score) select id, 'attorney', '{"firm_name":"Master Legal"}', '{}', 100 from people where bd_member_id = ${ATT} on conflict do nothing;
      insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) select id, 'l', 'TX', 'MP${ATT}', 'MP${ATT}', 'A', 'video', 'verified' from people where bd_member_id = ${ATT} and not exists (select 1 from licenses l where l.person_id = people.id);
      select dela_profile_refresh((select id from people where bd_member_id = ${ATT}), 'attorney');
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"Nia","last_name":"Chrono","headline":"Nurse reviewer for injury firms","categories":["s275"],"services":[{"title":"M83 Medical chronology","for_whom":"Personal injury firms","price_from_cents":30000,"price_to_cents":60000,"unit":"fixed"},{"title":"M83 Record review","for_whom":"","price_from_cents":9500,"price_to_cents":null,"unit":"hour"}]}', '{}', 100, now() from people where bd_member_id = ${FL} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"Fern","last_name":"Custody","headline":"Family paralegal","categories":["s327"],"services":[{"title":"M83 Discovery drafting","for_whom":"Family law firms","price_from_cents":15000,"price_to_cents":null,"unit":"fixed"}]}', '{}', 100, now() from people where bd_member_id = ${FL2} on conflict do nothing;
      update side_profiles set verification_state = 'verified', readiness_state = 'match_ready' where person_id in (select id from people where bd_member_id in (${FL}, ${FL2})) and side = 'freelancer';
      update community_resources set hidden = true where not hidden; select 1`);

    // ---------- The switch off: Community is exactly as before ----------
    let s = await open(browser, ATT, "&tab=community"), p = s.page;
    await dela(p).locator("#hb-welcome").waitFor();
    ok((await nav(p)) === "Overview*,Discussions,Articles,Events", "off: the row of links is the one of step 144: " + (await nav(p)));
    let st = await sr(p, `return { groups: r.querySelectorAll(".hb-group").length, rec: !!r.querySelector("#hb-res-rec"), find: r.querySelector("#hb-find").placeholder, offer: !!r.querySelector("#hb-services") }`);
    ok(st.groups === 0 && !st.rec && st.find === "Search discussions and articles" && st.offer, "off: no groups, no \"Recommended resources\", the search box as before");
    await dela(p).locator("#hb-services").click();
    await dela(p).locator("#services-page").waitFor();
    ok(true, "off: \"Member Services\" on the Overview still opens the Services page under Talent");
    await s.ctx.close();
    s = await open(browser, ATT, "&tab=community&view=resources"); p = s.page;
    await dela(p).locator("#hb-welcome").waitFor();
    ok(await sr(p, `return !r.querySelector("#hb-res-h")`), "off: the address of the Resources page opens the Overview");
    await s.ctx.close();

    // ---------- The Lawfecta Team prepares the catalog on the admin page "Resources" ----------
    s = await open(browser, TEAM, "&tab=resources", null, "DELA-Admin"); p = s.page;
    await dela(p).locator("#rq-new").waitFor({ timeout: 20000 });
    st = await sr(p, `return { h: r.querySelector("h1, h2").textContent, off: (r.querySelector("#rq-off") || {}).textContent || "", notice: r.querySelector("#rq-n-sensitive").textContent, fileShown: r.querySelector("#rq-n-filebox").style.display !== "none", access: [...r.querySelectorAll("#rq-n-access option")].map((o) => o.textContent).join("|"), aud: [...r.querySelectorAll("#rq-n-audience option")].map((o) => o.textContent).join("|") }`);
    ok(/community_market/.test(st.off), "the page says members do not see Resources while the switch is off");
    ok(st.access === "Everyone|Lawfecta Team only" && st.aud === "Attorneys, freelancers and agencies|Attorneys|Freelancers and agencies", "access offers the two choices of this release, and the three audiences: " + st.access);
    ok(!st.fileShown, "a new resource starts as a link");
    // Mistakes first
    await dela(p).locator("#rq-n-add").click();
    await dela(p).locator("#rq-n-msg", { hasText: "Write a title of 3 to 120 letters." }).waitFor();
    await dela(p).locator("#rq-n-title").fill(`Readiness checklist ${TAG}`);
    await dela(p).locator("#rq-n-category").fill("Delegation");
    await dela(p).locator("#rq-n-url").fill("http://example.com/readiness");
    await dela(p).locator("#rq-n-add").click();
    await dela(p).locator("#rq-n-msg", { hasText: "Write the full link. It starts with https:// and has no spaces." }).waitFor();
    ok(true, "a missing title and a link without https are refused with plain words");
    await dela(p).locator("#rq-n-url").fill("https://example.com/readiness");
    await dela(p).locator("#rq-n-summary").fill("Identify the tasks, roles and readiness gaps before you delegate.");
    await dela(p).locator("#rq-n-format").selectOption("checklist");
    await dela(p).locator("#rq-n-audience").selectOption("attorneys");
    await dela(p).locator("#rq-n-sort").fill("10");
    await dela(p).locator("#rq-n-add").click();
    await toast(p, "Added.");
    await dela(p).locator("#rq-table tr[data-resource]", { hasText: `Readiness checklist ${TAG}` }).waitFor();
    // A file resource: the notice, the tick, a wrong type, sensitive data, then a clean file
    await dela(p).locator("#rq-n-title").fill(`Kickoff guide ${TAG}`);
    await dela(p).locator("#rq-n-category").fill("Freelance business");
    await dela(p).locator("#rq-n-summary").fill("Clarify scope, timelines and how you will communicate.");
    await dela(p).locator("#rq-n-kind").selectOption("file");
    st = await sr(p, `return { shown: r.querySelector("#rq-n-filebox").style.display !== "none", notice: r.querySelector("#rq-n-sensitive").textContent, link: r.querySelector("#rq-n-url").closest("label").style.display }`);
    ok(st.shown && st.link === "none" && /^Never upload sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords\./.test(st.notice), "choosing \"A file\" shows the sensitive data notice where the Team uploads: " + st.notice);
    await dela(p).locator("#rq-n-sort").fill("20");
    await dela(p).locator("#rq-n-file").setInputFiles({ name: "Kickoff guide.txt", mimeType: "text/plain", buffer: Buffer.from("Step one: agree the scope.\nStep two: agree the dates.\n") });
    await dela(p).locator("#rq-n-add").click();
    await dela(p).locator("#rq-n-msg", { hasText: "Tick the box first: the file must hold no client or sensitive data." }).waitFor();
    ok((await sql(`select count(*)::int n from community_resources where title = 'Kickoff guide ${TAG}'`))[0].n === 0, "without the tick nothing is saved");
    await dela(p).locator("#rq-n-sure").check();
    await dela(p).locator("#rq-n-add").click();
    await toast(p, "Added. The file is in place.");
    await dela(p).locator("#rq-table tr[data-resource]", { hasText: `Kickoff guide ${TAG}` }).filter({ hasText: "Kickoff guide.txt" }).waitFor();
    ok(true, "a clean file is taken and the row shows its name");
    // A second file resource whose file is refused: the resource waits for a file
    await dela(p).locator("#rq-n-title").fill(`Intake notes ${TAG}`);
    await dela(p).locator("#rq-n-category").fill("Delegation");
    await dela(p).locator("#rq-n-kind").selectOption("file");
    await dela(p).locator("#rq-n-file").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("Client SSN 123-45-6789") });
    await dela(p).locator("#rq-n-add").click();
    await toast(p, "The resource is saved, but the file was not taken.");
    await dela(p).locator("#rq-manage").waitFor();
    st = await sr(p, `var row = [...r.querySelectorAll("#rq-table tr[data-resource]")].filter((t) => t.textContent.includes(a))[0]; return { state: row.textContent, notice: !!r.querySelector("#rq-e-sensitive") }`, `Intake notes ${TAG}`);
    ok(/Waiting for a file/.test(st.state) && st.notice, "a file with sensitive data is refused; the resource waits for a file and its edit form is open with the notice");
    await dela(p).locator("#rq-e-file").setInputFiles({ name: "tool.exe", mimeType: "application/octet-stream", buffer: Buffer.from("MZ") });
    await dela(p).locator("#rq-e-save").click();
    await toast(p, "That file is not a type Dela AI takes here");
    ok(true, "a wrong file type is refused with the list of types");
    // Keep it for the Team only, as a link
    await dela(p).locator("#rq-manage").waitFor();
    await dela(p).locator("#rq-e-kind").selectOption("link");
    await dela(p).locator("#rq-e-url").fill("https://example.com/intake");
    await dela(p).locator("#rq-e-access").selectOption("team");
    await dela(p).locator("#rq-e-save").click();
    await toast(p, "Saved.");
    await dela(p).locator("#rq-table tr[data-resource]", { hasText: `Intake notes ${TAG}` }).locator(".badge", { hasText: "Lawfecta Team only" }).waitFor();
    st = await sr(p, `return { shown: r.querySelector("#rq-s-shown .stat").textContent, team: r.querySelector("#rq-s-team .stat").textContent, rows: [...r.querySelectorAll("#rq-table tr[data-resource] strong")].map((x) => x.textContent) }`);
    ok(st.shown === "2" && st.team === "1", "the numbers at the top: 2 showing, 1 for the Team only: " + JSON.stringify(st));
    await shot(p, "1-admin-resources");
    await dela(p).locator("#rq-table").getByRole("button", { name: `Edit Kickoff guide ${TAG}` }).click();
    await dela(p).locator("#rq-manage").waitFor();
    await p.waitForTimeout(4500); // the toasts leave
    await dela(p).locator("#rq-manage").scrollIntoViewIfNeeded();
    await shot(p, "2-admin-edit");
    await dela(p).locator("#rq-new").scrollIntoViewIfNeeded();
    await shot(p, "2b-admin-new");
    await dela(p).locator("#rq-e-cancel").click();
    await s.ctx.close();

    await sql("update feature_switches set state = 'everyone' where key = 'community_market'; select 1");

    // ---------- Attorney: the row of links, Resources, the Marketplace ----------
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-welcome").waitFor();
    ok((await nav(p)) === "Overview*,Discussions,Articles,Resources,Events,Marketplace", "an attorney's row of links, with Events a link of its own: " + (await nav(p)));
    // Stacey 2026-12-25: "Events should be its own tab not under learning"
    ok(await sr(p, `return !r.querySelector("details[data-group=learning]") && r.querySelector("#hb-nav > button[data-view=events]").textContent.trim() === "Events"`), "Events is a link of its own in the row, in no menu");
    ok((await menu(p, "market")) === "Member Services,Member Promotions", "\"Marketplace\" holds Member Services and Member Promotions");
    await shot(p, "3-attorney-nav-open");
    await dela(p).locator("#hb-g-market").click();
    ok(await sr(p, `return r.querySelector("details[data-group=market]").open`), "the Marketplace menu opens");
    await dela(p).locator("#hb-welcome").click();
    ok(await sr(p, `return !r.querySelector("details[data-group=market]").open`), "a click elsewhere closes the menu");
    // The Overview
    await dela(p).locator("#hb-res-rec-list .hb-row").first().waitFor();
    st = await sr(p, `return { rec: [...r.querySelectorAll("#hb-res-rec-list .hb-title")].map((x) => x.textContent), find: r.querySelector("#hb-find").placeholder, tile: !!r.querySelector("#hb-resources-tile") }`);
    ok(st.rec.join("|") === `Readiness checklist ${TAG}|Kickoff guide ${TAG}` && st.find === "Search discussions, articles and resources" && !st.tile, "the Overview recommends the first two resources, in the Team's order: " + JSON.stringify(st));
    await shot(p, "4-attorney-overview");
    await dela(p).locator("#hb-res-all").click();
    await dela(p).locator("#hb-res-list .hb-listing").first().waitFor();
    st = await sr(p, `return { h: r.querySelector("#hb-res-h").textContent, sub: r.querySelector("#hb-res-h").nextSibling.textContent, count: r.querySelector("#hb-res-count").textContent, cats: [...r.querySelectorAll("#hb-res-cat option")].map((o) => o.textContent).join("|"), first: r.querySelector("#hb-res-list .hb-listing").innerText }`);
    ok(st.h === "Resources & templates" && st.sub === "Curated and published by Lawfecta." && (await nav(p)) === "Overview,Discussions,Articles,Resources*,Events,Marketplace", "\"View all\" opens Resources & templates, and \"Resources\" is marked: " + st.h);
    ok((await titles(p, "hb-res")).join("|") === `Readiness checklist ${TAG}|Kickoff guide ${TAG}` && st.count === "Showing 2 of 2 resources." && st.cats === "All categories|Delegation|Freelance business", "the attorney sees the two open resources and not the Team's own: " + st.count + " " + st.cats);
    ok(/Lawfecta · Checklist/.test(st.first) && /View resource/.test(st.first) && /Link/.test(st.first), "a card says who published it, its format and what it is: " + st.first.replace(/\n/g, " / "));
    await shot(p, "5-attorney-resources");
    // Category and search
    await dela(p).locator("#hb-res-cat").selectOption("Freelance business");
    await p.waitForFunction((t) => { const x = document.querySelector(".dela-host").shadowRoot.querySelectorAll("#hb-res-list .hb-listing h3"); return x.length === 1 && x[0].textContent === t; }, `Kickoff guide ${TAG}`);
    await dela(p).locator("#hb-res-cat").selectOption("");
    await dela(p).locator("#hb-res-q").fill("readiness gaps");
    await p.waitForFunction((t) => { const x = document.querySelector(".dela-host").shadowRoot.querySelectorAll("#hb-res-list .hb-listing h3"); return x.length === 1 && x[0].textContent === t; }, `Readiness checklist ${TAG}`);
    ok(true, "the category list and the search box narrow the cards (search reads the description)");
    await dela(p).locator("#hb-res-q").fill("zzz nothing has these words");
    await dela(p).locator("#hb-res-none", { hasText: "No resource matches your search." }).waitFor();
    await dela(p).locator("#hb-res-q").fill("");
    await dela(p).locator("#hb-res-list .hb-listing").nth(1).waitFor();
    // A link resource opens in a new tab
    await dela(p).locator("#hb-res-list").getByRole("button", { name: `View resource: Readiness checklist ${TAG}` }).click();
    await dela(p).locator("#hb-res.dela-modal, .dela-modal #hb-res-get").first().waitFor();
    st = await sr(p, `return { by: r.querySelector("#hb-res-by").textContent, sum: r.querySelector("#hb-res-sum").textContent, btn: r.querySelector("#hb-res-get").textContent }`);
    ok(st.by === "Published by Lawfecta · Checklist · Link" && st.btn === "Open resource" && /readiness gaps/.test(st.sum), "the pop-up of a link resource: " + JSON.stringify(st));
    await shot(p, "6-resource-popup");
    let [tab2] = await Promise.all([s.ctx.waitForEvent("page"), dela(p).locator("#hb-res-get").click()]);
    await tab2.waitForLoadState();
    ok(tab2.url() === "https://example.com/readiness", "\"Open resource\" opens the link in a new tab: " + tab2.url());
    await tab2.close();
    await dela(p).locator("#hb-res-msg", { hasText: "The resource opened in a new tab." }).waitFor();
    await dela(p).locator("#hb-res-close").click();
    // A file resource downloads through a short link
    await dela(p).locator("#hb-res-list").getByRole("button", { name: `View resource: Kickoff guide ${TAG}` }).click();
    await dela(p).locator("#hb-res-get").waitFor();
    st = await sr(p, `return { by: r.querySelector("#hb-res-by").textContent, btn: r.querySelector("#hb-res-get").textContent }`);
    ok(/^Published by Lawfecta · Guide · TXT, 1 KB$/.test(st.by) && st.btn === "Download resource", "the pop-up of a file resource: " + JSON.stringify(st));
    const [dl] = await Promise.all([p.waitForEvent("download"), dela(p).locator("#hb-res-get").click()]);
    ok(dl.suggestedFilename() === "Kickoff guide.txt" && /\/test\/storage\/get\/resources\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.txt\?exp=300/.test(dl.url()), "\"Download resource\" downloads the file under its own name, through a link that lasts 5 minutes: " + dl.url());
    ok(fs.readFileSync(await dl.path(), "utf8").startsWith("Step one: agree the scope."), "and it is the file the Team uploaded");
    await dela(p).locator("#hb-res-msg", { hasText: "Your download has started. The link works for 5 minutes." }).waitFor();
    ok((await sql(`select opens from community_resources where title = 'Kickoff guide ${TAG}'`))[0].opens === 1, "the open is counted");
    await dela(p).locator("#hb-res-close").click();

    // The Marketplace
    await pick(p, "market", "Member Services");
    await dela(p).locator("#hb-services-list .hb-listing").first().waitFor({ timeout: 20000 });
    st = await sr(p, `return { h: r.querySelector("#hb-services-h").textContent, sub: r.querySelector("#hb-services-h").nextSibling.textContent, cards: [...r.querySelectorAll("#hb-services-list .hb-listing")].map((c) => c.innerText).filter((t) => /M83/.test(t)) }`);
    ok(st.h === "Member Services" && st.sub === "Explore all eligible published services from freelancers and agencies." && (await nav(p)) === "Overview,Discussions,Articles,Resources,Events,Marketplace*", "Member Services inside Community: " + st.h);
    ok(st.cards.length === 3 && st.cards.some((c) => /Nia C\./.test(c) && /M83 Medical chronology/.test(c) && /\$300/.test(c) && /View service/.test(c)), "the cards are the services of step 83, with the provider and the price: " + st.cards.length);
    await shot(p, "7-member-services");
    await dela(p).locator("#hb-services-q").fill("M83 Discovery");
    await p.waitForFunction(() => { const x = document.querySelector(".dela-host").shadowRoot.querySelectorAll("#hb-services-list .hb-listing h3"); return x.length === 1 && x[0].textContent === "M83 Discovery drafting"; });
    await dela(p).locator("#hb-services-list").getByRole("button", { name: "View service: M83 Discovery drafting" }).click();
    await dela(p).locator("#hb-offer-profile").waitFor();
    st = await sr(p, `var m = r.querySelector("#hb-offer-pop"); return { text: m.innerText, note: m.querySelector("#hb-offer-note").textContent }`);
    ok(/Family law firms/.test(st.text) && /\$150/.test(st.text) && /Fern C\./.test(st.text) && /agreed in the engagement, on Lawfecta/.test(st.note), "the service pop-up: who it is for, the price, the provider: " + st.text.replace(/\n/g, " / ").slice(0, 200));
    await shot(p, "8-service-popup");
    await dela(p).locator("#hb-offer-close").click();
    await dela(p).locator("#hb-services-q").fill("");
    await pick(p, "market", "Member Promotions");
    await dela(p).locator("#hb-promotions-list .hb-listing").first().waitFor({ timeout: 20000 });
    st = await sr(p, `return { h: r.querySelector("#hb-promotions-h").textContent, cards: [...r.querySelectorAll("#hb-promotions-list .hb-listing")].map((c) => c.innerText).filter((t) => /M83/.test(t)) }`);
    ok(st.h === "Member Promotions" && st.cards.length === 2 && st.cards.some((c) => /M83 Free rush upgrade/.test(c) && /Code: RUSH/.test(c) && /Ends December 31, 2099/.test(c) && !/512-555/.test(c)) && !st.cards.some((c) => /offer that ended/.test(c)), "Member Promotions: the active offers, with code and end date, no contact details, no ended offer");
    await shot(p, "9-member-promotions");
    await dela(p).locator("#hb-promotions-talent").click();
    await dela(p).locator("#promotions-page").waitFor();
    ok(true, "\"More filters on the Promotions page\" opens the Promotions page under Talent, which still works");
    await s.ctx.close();
    // The Overview's offer tiles lead into the Marketplace; a link can name the page
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-services").click();
    await dela(p).locator("#hb-services-h").waitFor();
    ok(await sr(p, `return !r.querySelector("#services-page")`), "on: \"Member Services\" on the Overview opens the Marketplace inside Community");
    await dela(p).getByRole("tab", { name: "Overview", exact: true }).click();
    await dela(p).locator("#hb-find").fill(TAG);
    await dela(p).locator("#hb-find").press("Enter");
    await dela(p).locator("#hb-found-resources .hb-row").first().waitFor();
    ok((await sr(p, `return r.querySelector("#hb-found-r h2").textContent`)) === "Resources (2)", "the search box of Community finds resources too");
    // Fix (check of release 76, track B): the line under the heading names resources too
    ok(/resources\.$/.test(await sr(p, `return r.querySelector("#hb-found-sub").textContent`)), "the line under \"Results for\" says resources are searched too");
    await s.ctx.close();
    s = await open(browser, ATT, "&tab=community&view=member-promotions"); p = s.page;
    await dela(p).locator("#hb-promotions-h").waitFor();
    ok(true, "the address ?tab=community&view=member-promotions opens Member Promotions");
    await s.ctx.close();

    // ---------- Freelancer: Resources, and no Marketplace ----------
    s = await open(browser, FL, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-welcome").waitFor();
    ok((await nav(p)) === "Overview*,Discussions,Articles,Resources,Events", "a freelancer's row of links has no Marketplace: " + (await nav(p)));
    await dela(p).locator("#hb-res-rec-list .hb-row").first().waitFor();
    st = await sr(p, `return { rec: [...r.querySelectorAll("#hb-res-rec-list .hb-title")].map((x) => x.textContent), tile: (r.querySelector("#hb-resources-tile") || {}).innerText || "", market: !!r.querySelector("#hb-services") }`);
    ok(st.rec.join("|") === `Kickoff guide ${TAG}` && /Resources/.test(st.tile) && /Lawfecta guides & templates/.test(st.tile) && !st.market, "a freelancer is recommended only their own resource, and has the \"Resources\" tile: " + JSON.stringify(st));
    await shot(p, "10-freelancer-overview");
    await dela(p).locator("#hb-resources-tile").click();
    await dela(p).locator("#hb-res-list .hb-listing").first().waitFor();
    ok((await titles(p, "hb-res")).join("|") === `Kickoff guide ${TAG}`, "the Resources page shows a freelancer the resource for everyone, not the attorneys' one");
    await s.ctx.close();
    s = await open(browser, FL, "&tab=community&view=member-services"); p = s.page;
    await dela(p).locator("#hb-welcome").waitFor();
    ok(await sr(p, `return !r.querySelector("#hb-services-h") && !r.querySelector(".hb-listing")`), "a freelancer who types the Marketplace address gets the Overview");

    // A locked resource (kept for a plan): shown as locked, and it does not open
    await sql(`update community_resources set access = 'plan', access_ref = '{"plans":["att_business"]}' where title = 'Kickoff guide ${TAG}'; select 1`);
    await dela(p).locator("#hb-nav").getByRole("tab", { name: "Resources", exact: true }).click();
    await dela(p).locator("#hb-res-list .hb-listing", { hasText: "Locked" }).waitFor();
    await dela(p).locator("#hb-res-list").getByRole("button", { name: `View access options: Kickoff guide ${TAG}` }).click();
    await dela(p).locator("#hb-res-locked").waitFor();
    st = await sr(p, `return { note: r.querySelector("#hb-res-locked").textContent, get: !!r.querySelector("#hb-res-get") }`);
    ok(st.note === "This resource is not part of your membership yet." && !st.get, "a locked resource says so and has no download button");
    await shot(p, "11-locked");
    await dela(p).locator("#hb-res-close").click();
    await sql(`update community_resources set access = 'everyone', access_ref = '{}' where title = 'Kickoff guide ${TAG}'; select 1`);
    await s.ctx.close();

    // ---------- The Team hides a resource: it leaves the members' page ----------
    s = await open(browser, TEAM, "&tab=resources", null, "DELA-Admin"); p = s.page;
    await dela(p).locator("#rq-table").waitFor({ timeout: 20000 });
    ok(await sr(p, `return !r.querySelector("#rq-off")`), "with the switch on the note about it is gone");
    await dela(p).locator("#rq-table").getByRole("button", { name: `Edit Readiness checklist ${TAG}` }).click();
    await dela(p).locator("#rq-e-hide").click();
    await toast(p, "Hidden. Members no longer see it.");
    await dela(p).locator("#rq-table tr[data-resource]", { hasText: `Readiness checklist ${TAG}` }).locator(".badge", { hasText: "Hidden" }).waitFor();
    await s.ctx.close();
    s = await open(browser, ATT, "&tab=community&view=resources"); p = s.page;
    await dela(p).locator("#hb-res-list .hb-listing").first().waitFor();
    ok((await titles(p, "hb-res")).join("|") === `Kickoff guide ${TAG}`, "the hidden resource left the attorney's page");
    await s.ctx.close();
    await sql(`update community_resources set hidden = false where title = 'Readiness checklist ${TAG}'; select 1`);

    // ---------- A phone's width: nothing runs off the side ----------
    s = await open(browser, ATT, "&tab=community", { width: 390, height: 800 }); p = s.page;
    await dela(p).locator("#hb-welcome").waitFor();
    await dela(p).locator("#hb-res-rec-list .hb-row").first().waitFor();
    let w = await wide(p);
    ok(w.page <= w.vw + 1 && !w.bad.length, "the Overview with the new row of links fits a phone: " + JSON.stringify(w));
    await dela(p).locator("#hb-g-market").click();
    await dela(p).locator("details[data-group=market] .hb-menu button").first().waitFor();
    w = await wide(p);
    ok(w.page <= w.vw + 1 && !w.bad.length, "the open \"Marketplace\" menu fits a phone: " + JSON.stringify(w));
    await shot(p, "12-phone-nav");
    await dela(p).locator("#hb-nav .hb-menu").getByRole("tab", { name: "Member Services", exact: true }).click();
    await dela(p).locator("#hb-services-list .hb-listing").first().waitFor({ timeout: 20000 });
    w = await wide(p);
    ok(w.page <= w.vw + 1 && !w.bad.length, "Member Services fits a phone: " + JSON.stringify(w));
    await shot(p, "13-phone-services");
    await dela(p).locator("#hb-services-list .hb-lacts button").first().click();
    await dela(p).locator("#hb-offer-profile").waitFor();
    w = await wide(p);
    ok(w.page <= w.vw + 1 && !w.bad.length, "the service pop-up fits a phone: " + JSON.stringify(w));
    await dela(p).locator("#hb-offer-close").click();
    await pick(p, "market", "Member Promotions");
    await dela(p).locator("#hb-promotions-list .hb-listing").first().waitFor({ timeout: 20000 });
    w = await wide(p);
    ok(w.page <= w.vw + 1 && !w.bad.length, "Member Promotions fits a phone: " + JSON.stringify(w));
    await pick(p, "learning", "Resources");
    await dela(p).locator("#hb-res-list .hb-listing").first().waitFor();
    w = await wide(p);
    ok(w.page <= w.vw + 1 && !w.bad.length, "Resources & templates fits a phone: " + JSON.stringify(w));
    await shot(p, "14-phone-resources");
    await dela(p).locator("#hb-res-list .hb-lacts button").first().click();
    await dela(p).locator("#hb-res-get").waitFor();
    w = await wide(p);
    ok(w.page <= w.vw + 1 && !w.bad.length, "the resource pop-up fits a phone: " + JSON.stringify(w));
    await shot(p, "15-phone-resource-popup");
    await s.ctx.close();
    console.log("community market browser tests passed:", passed);
  } finally {
    if (was) for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
