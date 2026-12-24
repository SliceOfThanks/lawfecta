// Browser test of step 144 (docs/briefs/step-144-community-hub.md): the new Community behind the switch community_hub.
// With the switch off, today's page with its tabs. With it on: the heading by kind of member, the row of links, the
// Overview, the spaces, the composer and a discussion as pop-ups, replying, editing your own words, marking the answer,
// the filters, search, the Agency Owners Lounge for the owner only, the Team's Remove, and the left menu unchanged.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/community-hub-test.js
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
async function open(browser, uid, extra) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://www.lawfecta.co/uploads/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64") }));
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=` + (extra || ""));
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const shot = (pg, name) => pg.screenshot({ path: path.join(SHOTS, "144-" + name + ".png") });
const ATT = 4840, FL = 4841, OWN = 4842, MEM = 4843, TEAM = 4844;
const SW = ["profiles", "talent_search", "new_layout", "community", "community_hub", "master_pages", "hide_last_names", "agency_team", "article_editor", "client_details_allowed"];
const menu = (pg) => sr(pg, `return [...r.querySelectorAll(".nl-side .nl-item")].map((b) => b.innerText.trim()).join("|")`);
const titles = (pg, box) => sr(pg, `return [...r.querySelectorAll(a + " .hb-title")].map((b) => b.textContent)`, box);
const TAG = "Hub" + Date.now(); // this run's own word, so an earlier run or another suite never matches

(async () => {
  const browser = await chromium.launch();
  let was = null;
  try {
    was = await sql("select key, state from feature_switches where key in ('" + SW.join("','") + "')");
    await sql("update feature_switches set state = 'everyone' where key in ('" + SW.join("','") + "'); update feature_switches set state = 'off' where key = 'community_hub'; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Alex Morgan', '${ATT}@test.invalid'), (${FL}, 'Jordan Mills', '${FL}@test.invalid'), (${OWN}, 'Taylor Reed', '${OWN}@test.invalid'), (${MEM}, 'Mia Member', '${MEM}@test.invalid'), (${TEAM}, 'Tess Team', '${TEAM}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${TEAM}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${MEM}), 'freelancer', 'fl_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${OWN}), 'freelancer', 'fl_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${ATT}, ${FL}, ${OWN}, ${MEM}, ${TEAM}]) x where not exists (select 1 from access_list where bd_member_id = x and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'support' from people where bd_member_id = ${TEAM} and not exists (select 1 from staff_roles s where s.person_id = people.id);
      insert into member_profiles (person_id, side, body, missing, score) select id, 'attorney', '{"first_name":"Alex","last_name":"Morgan","firm_name":"Morgan Legal"}', '{}', 100 from people where bd_member_id = ${ATT} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Jordan","last_name":"Mills"}', '{}', 100 from people where bd_member_id = ${FL} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Taylor","last_name":"Reed","firm_name":"Reed Legal Support"}', '{}', 100 from people where bd_member_id = ${OWN} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Mia","last_name":"Member"}', '{}', 100 from people where bd_member_id = ${MEM} on conflict do nothing;
      select dela_agency_ensure((select id from people where bd_member_id = ${OWN}));
      insert into org_members (org_id, person_id, member_role, status) select o.id, (select id from people where bd_member_id = ${MEM}), 'member', 'active' from organizations o where o.owner_person_id = (select id from people where bd_member_id = ${OWN}) and o.kind = 'agency' on conflict do nothing;
      delete from community_reports where topic_id in (select id from community_topics where title like '%${TAG}%') or reply_id in (select r.id from community_replies r join community_topics t on t.id = r.topic_id where t.title like '%${TAG}%');
      select 1`);

    // ---------- The switch off: today's page, today's tabs ----------
    let s = await open(browser, ATT, "&tab=community"), p = s.page;
    await dela(p).locator("#com-boards").waitFor({ timeout: 20000 });
    const oldTabs = await sr(p, `return [...r.querySelectorAll("#com-boards button")].map((b) => b.innerText.trim().replace(/ \\(\\d+\\)$/, "")).join(",")`);
    ok(oldTabs === "Events,Blog,Everyone,Attorney room,Help with Lawfecta", "with the switch off the attorney has today's tabs: " + oldTabs);
    ok(!(await sr(p, `return !!r.querySelector("#hb-nav")`)), "and nothing of the new page");
    const menuOff = await menu(p);
    await s.ctx.close();

    // ---------- The switch on: the attorney ----------
    await sql("update feature_switches set state = 'everyone' where key = 'community_hub'; select 1");
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav").waitFor({ timeout: 20000 });
    ok(await menu(p) === menuOff, "the left menu is the same with the switch on: " + menuOff);
    let st = await sr(p, `return { h1: r.querySelector("#community-page h1").textContent, sub: r.querySelector("#hb-sub").textContent, nav: [...r.querySelectorAll("#hb-nav button")].map((b) => b.textContent + (b.getAttribute("aria-selected") === "true" ? "*" : "")).join(","), hint: r.querySelector("#hb-find").placeholder,
      welcome: r.querySelector("#hb-welcome h2").textContent, ask: r.querySelector("#hb-ask").textContent, write: !!r.querySelector("#hb-write") }`);
    ok(st.h1 === "Community" && st.sub === "Connect, learn and grow your law firm.", "the attorney's heading: " + st.sub);
    ok(st.nav === "Overview*,Discussions,Articles,Events", "the row of links: " + st.nav);
    ok(st.hint === "Search discussions and articles", "the search box says what it searches");
    ok(st.welcome === "Build a stronger law firm, together." && st.ask === "Ask the Community" && !st.write, "the welcome card, with Ask the Community and no Write an article for an attorney");
    await dela(p).locator("#hb-spaces .hb-space").first().waitFor();
    st = await sr(p, `return { spaces: [...r.querySelectorAll("#hb-spaces .hb-space")].map((b) => b.querySelector("strong").textContent + ": " + b.querySelector("small").textContent).join(" | "), offer: r.querySelector("#hb-offer h2").textContent, tiles: [...r.querySelectorAll("#hb-offer .hb-tile strong")].map((x) => x.textContent).join(","),
      panels: [...r.querySelectorAll(".hb-panel-h h2")].map((x) => x.textContent).join(","), chips: [...r.querySelectorAll("#hb-recent-chips button")].map((b) => b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : "")).join(","), text: r.querySelector("#community-page").innerText }`);
    ok(st.spaces === "Everyone: All Lawfecta members | Attorney Room: Attorneys only | Help with Lawfecta: Product questions and peer support", "Your spaces, each with who reads it: " + st.spaces);
    ok(st.offer === "Discover member offerings" && st.tiles === "Member Services,Member Promotions", "the attorney's card to Member Services and Member Promotions");
    ok(st.panels === "Recent discussions,Discover member offerings,Professional articles,Your spaces,Upcoming event", "the panels of the Overview: " + st.panels);
    ok(st.chips === "Latest*,Needs an answer,Solved", "the three filters: " + st.chips);
    ok(!/Preferences|Saved|weekly digest|Member Vault|Marketplace|Recommended resources/i.test(st.text), "nothing of the later releases or of 2027 shows");

    // The composer
    await dela(p).locator("#hb-ask").click();
    await dela(p).locator("#hb-compose").waitFor();
    st = await sr(p, `var m = r.querySelector("#hb-compose"); return { title: m.querySelector("h2").textContent, note: m.querySelector(".hb-callout").textContent, labels: [...m.querySelectorAll("label")].map((l) => l.textContent).join(","), spaces: [...m.querySelectorAll("#hb-c-space option")].map((o) => o.textContent).join(","),
      aud: m.querySelector("#hb-c-audience").textContent, ph: m.querySelector("#hb-c-title").placeholder + "|" + m.querySelector("#hb-c-text").placeholder, btns: [...m.querySelectorAll(".modal-foot button")].map((b) => b.textContent).join(","), ai: /Improve with Dela AI/.test(m.textContent) }`);
    ok(st.title === "Ask the Community" && st.note === "Do not include confidential client information or case identifiers.", "the composer opens as a pop-up with its notice");
    ok(st.labels === "Choose a space,Label (optional),Question or discussion title,Details,This image shows no client or sensitive data. Blur or crop anything that names a client." && st.spaces === "Everyone,Attorney Room,Help with Lawfecta", "its boxes, and only the attorney's spaces: " + st.spaces);
    ok(st.aud === "Who reads it: All Lawfecta members" && st.ph === "What would you like to discuss?|Give the community a little more context.", "who reads it, and the hints");
    ok(st.btns === "Post discussion,Cancel" && !st.ai, "Post discussion and Cancel, and no Improve with Dela AI in this release");
    await dela(p).locator("#hb-c-space").selectOption("attorneys");
    ok(await dela(p).locator("#hb-c-audience").textContent() === "Who reads it: Attorneys only", "choosing a space says who reads it");
    await dela(p).locator("#hb-c-post").click();
    await dela(p).locator("#hb-c-msg", { hasText: "Write a title" }).waitFor();
    ok(true, "an empty title is refused in the pop-up");
    await dela(p).locator("#hb-c-space").selectOption("everyone");
    await dela(p).locator("#hb-c-title").fill(`How do you brief a new freelancer? ${TAG}`);
    await dela(p).locator("#hb-c-text").fill("What goes in your first message? Call me on 555-201-3344.");
    await shot(p, "composer");
    await dela(p).locator("#hb-c-post").click();
    await dela(p).locator("#hb-thread #hb-t-title").waitFor({ timeout: 20000 });
    st = await sr(p, `var m = r.querySelector("#hb-thread"); return { title: m.querySelector("#hb-t-title").textContent, space: m.querySelector("#hb-t-space").textContent, needs: !!m.querySelector("#hb-t-needs"), body: m.querySelector(".hb-post.first .hb-body").textContent, acts: [...m.querySelectorAll(".hb-post.first .hb-acts button")].map((b) => b.textContent).join(","),
      n: m.querySelector("#hb-replies-h").textContent, first: (m.querySelector("#hb-first") || {}).textContent, lab: m.querySelector("label[for=hb-reply]").textContent, ph: m.querySelector("#hb-reply").placeholder, send: m.querySelector("#hb-reply-send").textContent, nav: [...r.querySelectorAll("#hb-nav button[aria-selected=true]")].map((b) => b.textContent).join("") }`);
    ok(st.title === `How do you brief a new freelancer? ${TAG}` && st.space === "Everyone" && st.needs, "posting opens the discussion as a pop-up, in its space, marked Needs an answer");
    ok(!/555-201-3344/.test(st.body) && /What goes in your first message/.test(st.body), "the phone number was taken out: " + st.body);
    ok(st.acts === "Reply,Edit", "its author can reply and edit it and cannot report it: " + st.acts);
    ok(await sr(p, `return [...r.querySelectorAll("#hb-thread .hb-tools")].every((x) => getComputedStyle(x).display === "none")`), "the reason box stays closed until Report or Remove is clicked");
    ok(st.n === "0 replies" && st.first === "Be the first to answer." && st.lab === "Your reply" && st.ph === "Share helpful, non-confidential advice" && st.send === "Post reply", "the reply box as the mockup writes it");
    ok(st.nav === "Discussions", "behind the pop-up the page moved to Discussions");
    const T1 = (await sql(`select id from community_topics where title like '%brief a new freelancer? ${TAG}'`))[0].id;
    await dela(p).locator("#hb-t-close").click();
    await dela(p).locator("#hb-results .hb-row").first().waitFor();
    st = await sr(p, `return { tabs: [...r.querySelectorAll("#hb-spacetabs button")].map((b) => b.textContent + (b.getAttribute("aria-selected") === "true" ? "*" : "")).join(","), name: r.querySelector("#hb-space-name").textContent, about: r.querySelector("#hb-space-about").textContent, kind: r.querySelector("#hb-space-kind").textContent,
      head: r.querySelector(".hb-heading h2").textContent + "|" + r.querySelector(".hb-heading p").textContent + "|" + r.querySelector("#hb-new").textContent, local: r.querySelector("#hb-local").placeholder, row: r.querySelector("#hb-results .hb-row").innerText }`);
    ok(st.tabs === "Everyone*,Attorney Room,Help with Lawfecta" && st.name === "Everyone" && st.about === "All Lawfecta members" && st.kind === "Member space", "Discussions: the spaces in a row, and the open space with who reads it: " + st.tabs);
    ok(st.head === "Discussions|Ask questions, learn from your peers and share knowledge.|New discussion" && st.local === "Search this space", "its heading, New discussion and Search this space");
    ok(/Alex M\. \(you\) · Attorney/.test(st.row) && /Needs an answer/.test(st.row), "a row shows who, what they are and the mark: " + st.row.replace(/\n/g, " / "));
    await dela(p).locator("#hb-spacetabs button", { hasText: "Attorney Room" }).click();
    await dela(p).locator("#hb-space-kind", { hasText: "Private space" }).waitFor();
    ok(await dela(p).locator("#hb-space-about").textContent() === "Attorneys only", "the Attorney Room is a private space for attorneys only");
    await shot(p, "attorney-discussions");
    await s.ctx.close();

    // ---------- The freelancer: their own heading and spaces, a reply, an edit ----------
    s = await open(browser, FL, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-spaces .hb-space").first().waitFor({ timeout: 20000 });
    st = await sr(p, `return { sub: r.querySelector("#hb-sub").textContent, welcome: r.querySelector("#hb-welcome h2").textContent, write: (r.querySelector("#hb-write") || {}).textContent, spaces: [...r.querySelectorAll("#hb-spaces .hb-space strong")].map((b) => b.textContent).join(","), offer: r.querySelector("#hb-offer h2").textContent, tiles: [...r.querySelectorAll("#hb-offer .hb-tile strong")].map((x) => x.textContent).join(",") }`);
    ok(st.sub === "Connect with peers, share expertise and grow your business." && st.welcome === "Grow your freelance legal business.", "the freelancer's heading and welcome");
    ok(st.write === "Write an article", "a freelancer has Write an article");
    ok(st.spaces === "Everyone,Freelancer Lounge,Help with Lawfecta", "a freelancer's spaces, with no Attorney Room and no owners' lounge: " + st.spaces);
    ok(st.offer === "Build your professional business" && st.tiles === "Professional Articles", "the freelancer's card, without Member Services or Member Promotions");
    await dela(p).locator("#hb-recent-list .hb-title", { hasText: TAG }).first().click();
    await dela(p).locator("#hb-thread #hb-t-title").waitFor();
    ok((await sr(p, `return [...r.querySelectorAll("#hb-thread .hb-post.first .hb-acts button")].map((b) => b.textContent).join(",")`)) === "Reply,Report", "another member can reply to and report the post and cannot edit it or mark an answer");
    ok((await sr(p, `var n = r.querySelector("#hb-thread #hb-reply-note"); return n && n.getBoundingClientRect().height > 0 ? n.textContent : ""`)) === "Do not include confidential client information or case identifiers.", "the confidential-data notice shows above the reply box");
    await dela(p).locator("#hb-reply").fill("A short goal, the deadline and one example.");
    await dela(p).locator("#hb-reply-send").click();
    await dela(p).locator("#hb-thread .hb-post[data-reply]").waitFor();
    st = await sr(p, `var m = r.querySelector("#hb-thread"); return { n: m.querySelector("#hb-replies-h").textContent, acts: [...m.querySelectorAll(".hb-post[data-reply] .hb-acts button")].map((b) => b.textContent).join(","), needs: !!m.querySelector("#hb-t-needs") }`);
    ok(st.n === "1 reply" && st.acts === "Reply,Edit" && !st.needs, "the reply shows, its author can edit it, and the discussion no longer needs an answer");
    await dela(p).locator("#hb-thread .hb-post[data-reply] .hb-acts button", { hasText: "Edit" }).click();
    await dela(p).locator("#hb-thread .hb-e-text").fill("A short goal, the deadline, and one good example " + TAG + ".");
    ok((await sr(p, `var n = r.querySelector("#hb-thread .hb-post[data-reply] .hb-callout"); return n && n.getBoundingClientRect().height > 0 ? n.textContent : ""`)) === "Do not include confidential client information or case identifiers.", "and above the edit box");
    await dela(p).locator("#hb-thread button", { hasText: "Save changes" }).click();
    await dela(p).locator("#hb-thread .hb-post[data-reply] .hb-body", { hasText: "one good example" }).waitFor();
    ok(/Edited/.test(await dela(p).locator("#hb-thread .hb-post[data-reply] .hb-meta").textContent()), "the edited reply is marked Edited");
    await dela(p).locator("#hb-t-close").click();
    await s.ctx.close();

    // ---------- The attorney marks the answer; the filters and search follow; the notice's link opens the discussion ----------
    s = await open(browser, ATT, `&tab=community&topic=${T1}`); p = s.page;
    await dela(p).locator("#hb-thread #hb-t-title").waitFor({ timeout: 20000 });
    ok(true, "the link of a notice opens the discussion on the new page");
    // The page drawn again just after it opened (it happens while the page starts): the discussion is open again
    await sr(p, `[...r.querySelectorAll(".nl-side .nl-item")].find((b) => b.innerText.trim() === "Community").click()`);
    await p.waitForTimeout(400);
    await dela(p).locator("#hb-thread #hb-t-title").waitFor({ timeout: 20000 });
    ok((await sr(p, `return r.querySelectorAll("#hb-thread").length`)) === 1, "a second drawing of the page does not take the opened discussion away");
    await dela(p).locator("#hb-thread .hb-post[data-reply] .hb-acts button", { hasText: "Mark as the answer" }).click();
    await dela(p).locator("#hb-thread #hb-t-solved").waitFor();
    st = await sr(p, `var m = r.querySelector("#hb-thread"); return { tag: m.querySelector(".hb-post.answer .hb-tag.green").textContent, acts: [...m.querySelectorAll(".hb-post[data-reply] .hb-acts button")].map((b) => b.textContent).join(",") }`);
    ok(st.tag === "Answer" && st.acts === "Reply,Not the answer,Report", "the reply is the Answer, and the author can take the mark back: " + st.acts);
    await shot(p, "thread-solved");
    await dela(p).locator("#hb-t-close").click();
    await dela(p).locator("#hb-recent-list .hb-row").first().waitFor();
    await dela(p).locator("#hb-recent-chips button", { hasText: "Solved" }).click();
    await dela(p).locator("#hb-recent-list .hb-tag.green").first().waitFor();
    ok((await titles(p, "#hb-recent-list")).some((x) => x.includes(TAG)), "Solved on the Overview holds the discussion");
    await dela(p).locator("#hb-recent-chips button", { hasText: "Needs an answer" }).click();
    await p.waitForTimeout(700);
    ok(!(await titles(p, "#hb-recent-list")).some((x) => x.includes(TAG)), "and Needs an answer no longer does");
    await dela(p).locator("#hb-recent-chips button", { hasText: "Latest" }).click();
    await shot(p, "attorney-overview");
    await dela(p).locator("#hb-find").fill("good example " + TAG);
    await dela(p).locator("#hb-find-go").click();
    await dela(p).locator("#hb-found-topics .hb-row").first().waitFor();
    st = await sr(p, `return { h: r.querySelector("#hb-found-h").textContent, d: r.querySelector("#hb-found-d h2").textContent, a: !!r.querySelector("#hb-found-a"), t: [...r.querySelectorAll("#hb-found-topics .hb-title")].map((b) => b.textContent) }`);
    ok(st.h === 'Results for "good example ' + TAG + '"' && st.d === "Discussions (1)" && st.a && st.t[0].includes(TAG), "search finds the words of a reply, and lists discussions and articles: " + st.d);
    await dela(p).locator("#hb-find").fill("zzqx-nothing-144");
    await dela(p).locator("#hb-find-go").click();
    await dela(p).locator("#hb-found-topics", { hasText: "No discussion has these words." }).waitFor();
    ok(true, "a search with no match says so");
    await dela(p).locator("#hb-clear").click();
    await dela(p).locator("#hb-welcome").waitFor();
    // Articles and Events are the pages of steps 83 and 84, the Blog now called Articles
    await dela(p).locator("#hb-nav button", { hasText: "Articles" }).click();
    await dela(p).locator("#blog-count", { hasText: /Articles|Blog/ }).waitFor({ timeout: 20000 });
    ok(/^Articles/.test(await dela(p).locator("#blog-count").textContent()), "Articles shows the Blog page, named Articles");
    await dela(p).locator("#hb-nav button", { hasText: "Events" }).click();
    await dela(p).locator("#ev-filter").waitFor();
    ok(true, "Events shows the Events page");
    await dela(p).locator("#hb-nav button", { hasText: "Overview" }).click();
    await dela(p).locator("#hb-services").click();
    await p.waitForFunction(() => /tab=services/.test(location.search), null, { timeout: 10000 }).catch(() => {});
    ok(await sr(p, `return !r.querySelector("#hb-nav") && /Services/.test(r.querySelector("h1").textContent)`), "Member Services opens the Services page");
    await s.ctx.close();

    // ---------- The agency owner has the lounge; their team member does not ----------
    s = await open(browser, OWN, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-spaces .hb-space").first().waitFor({ timeout: 20000 });
    st = await sr(p, `return { sub: r.querySelector("#hb-sub").textContent, welcome: r.querySelector("#hb-welcome h2").textContent, spaces: [...r.querySelectorAll("#hb-spaces .hb-space strong")].map((b) => b.textContent).join(",") }`);
    ok(st.sub === "Connect with peers and build a stronger agency." && st.welcome === "Build an agency that can grow with you.", "the agency owner's heading and welcome");
    ok(st.spaces === "Everyone,Freelancer Lounge,Agency Owners Lounge,Help with Lawfecta", "the agency owner has the Freelancer Lounge and the Agency Owners Lounge: " + st.spaces);
    await dela(p).locator('#hb-spaces .hb-space[data-space="agency_owners"]').click();
    await dela(p).locator("#hb-space-kind", { hasText: "Private space" }).waitFor();
    ok(await dela(p).locator("#hb-space-about").textContent() === "Agency owners only", "the lounge says Agency owners only");
    await dela(p).locator("#hb-new").click();
    await dela(p).locator("#hb-compose").waitFor();
    ok(await dela(p).locator("#hb-c-space").inputValue() === "agency_owners", "New discussion starts in the open space");
    await dela(p).locator("#hb-c-title").fill(`Quality checks as the agency grows ${TAG}`);
    await dela(p).locator("#hb-c-text").fill("How do you document them?");
    await dela(p).locator("#hb-c-post").click();
    await dela(p).locator("#hb-thread #hb-t-title").waitFor();
    ok(await dela(p).locator("#hb-t-space").textContent() === "Agency Owners Lounge", "the owner posts in the lounge");
    const T3 = (await sql(`select id from community_topics where title like 'Quality checks as the agency grows ${TAG}'`))[0].id;
    await dela(p).locator("#hb-t-close").click();
    await shot(p, "agency-owner-lounge");
    await s.ctx.close();

    s = await open(browser, MEM, `&tab=community&topic=${T3}`); p = s.page;
    await dela(p).locator("#hb-thread #hb-t-gone").waitFor({ timeout: 20000 });
    ok(/not open to you/.test(await dela(p).locator("#hb-t-gone").textContent()), "a team member who opens the lounge's discussion by its link is told it is not open to them");
    await dela(p).locator("#hb-t-close").click();
    await dela(p).locator("#hb-spaces .hb-space").first().waitFor();
    st = await sr(p, `return [...r.querySelectorAll("#hb-spaces .hb-space strong")].map((b) => b.textContent).join(",")`);
    ok(st === "Everyone,Freelancer Lounge,Help with Lawfecta", "an agency team member has the Freelancer Lounge and no owners' lounge: " + st);
    await dela(p).locator("#hb-find").fill("Quality checks as the agency grows " + TAG);
    await dela(p).locator("#hb-find-go").click();
    await dela(p).locator("#hb-found-topics", { hasText: "No discussion has these words." }).waitFor();
    ok(true, "and their search does not find it");
    await s.ctx.close();

    // ---------- The Lawfecta Team: every space, Remove with a reason, Put back ----------
    s = await open(browser, TEAM, `&tab=community&topic=${T1}`); p = s.page;
    await dela(p).locator("#hb-thread #hb-t-title").waitFor({ timeout: 20000 });
    await dela(p).locator("#hb-thread .hb-post[data-reply] .hb-acts button", { hasText: "Remove" }).click();
    await dela(p).locator('#hb-thread .hb-post[data-reply] input[aria-label="Reason, for this reply"]').fill("Removed for the test");
    await dela(p).locator("#hb-thread .hb-post[data-reply] button", { hasText: "Remove this post" }).click();
    await dela(p).locator("#hb-thread .hb-post.gone").waitFor();
    st = await sr(p, `var m = r.querySelector("#hb-thread"); return { note: m.querySelector(".hb-post.gone .notice").textContent, solved: !!m.querySelector("#hb-t-solved"), acts: [...m.querySelectorAll(".hb-post.gone .hb-acts button")].map((b) => b.textContent).join(",") }`);
    ok(/Removed by the Lawfecta Team. Reason: Removed for the test/.test(st.note) && !st.solved && st.acts === "Put back", "the Team removes the answer with a reason; the discussion is no longer Solved");
    await dela(p).locator("#hb-thread .hb-post.gone .hb-acts button", { hasText: "Put back" }).click();
    await dela(p).locator("#hb-thread #hb-t-solved").waitFor();
    ok(true, "Put back shows it again, and it is the answer again");
    await dela(p).locator("#hb-t-close").click();
    await dela(p).locator("#hb-spaces .hb-space").first().waitFor();
    ok((await sr(p, `return r.querySelectorAll("#hb-spaces .hb-space").length`)) === 5, "the Team has all five spaces");
    await s.ctx.close();

    console.log("community hub browser tests passed:", passed);
  } finally {
    if (was) for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
