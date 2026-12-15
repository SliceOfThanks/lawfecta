// Browser test of step 130c (docs/briefs/step-130c-profile-editor-refinement.md, switch profile_menu): on the freelancer
// and agency Profile page, one "Profile sections" menu at the left replaces the tab row and the inner menu. Its items open a
// section of the form (Basics, Categories & skills, Experience & education, Contact details, Profile documents, Work hours
// & agreement) or a part of the page (Services, Work availability, LinkedIn check, Meeting hours, Articles, Promotions,
// Reviews). Summary is inside Basics, under Headline, with the "public profile" notice after it. A mark shows what needs
// attention. Every place a link names (the banner, the checklist, Home) still opens, now through the menu.
// Switch off: the page is as before. Attorney workspace: unchanged with the switch on.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/profile-menu-test.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
const FL = 12801, AG = 12802, ATT = 12803;
let passed = 0;
const failed = [];
// A failed check is reported and the run goes on, so one run lists every difference; the run fails at the end
function ok(cond, msg) { if (!cond) { failed.push(msg); console.log("FAILED:", msg); return; } passed++; console.log("ok", msg); }
async function sql(q) {
  const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) });
  const j = await r.json();
  if (!j.rows) throw new Error("SQL failed: " + JSON.stringify(j).slice(0, 400) + "\n" + q.slice(0, 300));
  return j.rows;
}
const PID = (bd) => `(select id from people where bd_member_id = ${bd})`;
const SWITCHES = ["profile_menu", "profile_header", "profile_tabs", "skills_layout", "profiles", "freelancer_verification", "community", "fl_promotions", "profile_documents", "file_uploads", "meetings", "reviews", "agency_team"];
// Every other switch this test changes, so the finally block always puts them back for the browser tests after it
const ALSO = ["help_center", "new_layout", "bd_profile_sync", "profile_two_way", "article_editor", "ai_generation"];
// Mona's profile without a summary, services and tech tools; the rest of what is required is filled
const BODY = { first_name: "Mona", last_name: "Menu", headline: "Litigation paralegal for small firms", practice_areas: ["Family law"], experience: "Six years of family law support.", timezone: "Central", capacity_hours_week: 20, linkedin: "https://www.linkedin.com/in/mona-menu", acknowledged: true };

async function open(browser, uid, opts) {
  opts = opts || {};
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.removeItem("dela_pf_all"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://www.lawfecta.co/**", (r) => r.fulfill({ status: 404, body: "" }));
  if (opts.profileEdit) await page.route((u) => u.pathname.endsWith("/api/profile"), async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const res = await route.fetch();
    const j = await res.json();
    opts.profileEdit(j);
    route.fulfill({ response: res, body: JSON.stringify(j), headers: Object.assign({}, res.headers(), { "content-type": "application/json" }) });
  });
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=&tab=${opts.tab || "profile"}` + (opts.query ? "&" + opts.query : ""));
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(250); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 1500));
}
const dela = (page) => page.locator(".dela-host");
const $ = (page, sel) => dela(page).locator(sel);
// Runs in the page: r is the shadow root of the app
const sr = (page, body) => page.evaluate(new Function("const r = document.querySelector('.dela-host').shadowRoot; " + body));
const shown = (page, sel) => sr(page, `const e = r.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length > 0;`);
// The menu as a person and a screen reader meet it: the groups, each item's name, its mark and what is current
const readMenu = (page) => sr(page, `const m = r.querySelector("#pf-menu"); if (!m) return null;
  return { label: m.getAttribute("aria-label"), tag: m.tagName, head: (m.querySelector(".pf-nav-h") || {}).textContent || "",
    groups: [...m.querySelectorAll("h3.pf-menu-g")].map((x) => x.textContent.trim()),
    items: [...m.querySelectorAll("button")].map((b) => ({ id: b.id.replace("pf-go-", ""), name: (b.querySelector(".grow") || {}).textContent || "", mark: b.getAttribute("data-mark") || "",
      sr: (b.querySelector(".sr") || {}).textContent || "", current: b.getAttribute("aria-current") === "true", dot: !!b.querySelector(".pf-dot"), group: (() => { let e = b.previousElementSibling; while (e && e.tagName !== "H3") e = e.previousElementSibling; return e ? e.textContent.trim() : ""; })() })) };`);
const current = async (page) => ((await readMenu(page)).items.filter((i) => i.current).map((i) => i.id)).join(",");
const activeInfo = (page) => sr(page, `const a = r.activeElement; if (!a) return null; const sec = (id) => !!a.closest("#" + id);
  return { tag: a.tagName, id: a.id, text: (a.textContent || "").trim().slice(0, 60), pf: a.closest("[data-pf]") ? a.closest("[data-pf]").getAttribute("data-pf") : "",
    panel: a.closest(".pf-panel") ? a.closest(".pf-panel").id : "", inBasics: sec("pf-sec-basics"), inServices: sec("pf-sec-services"), inSvc: sec("pf-svc"), inAvail: sec("sec-availability"), inVerify: sec("sec-verify"), inTools: sec("pf-tools"),
    seen: (() => { const b = a.getBoundingClientRect(); return b.height > 0 && b.top >= 0 && b.bottom <= innerHeight; })() };`);
async function until(fn, ms = 10000) { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; }
// After a click, wait until the focus has moved (or up to 3 seconds when the click keeps it where it was), then read it
const focusKey = (page) => sr(page, `const a = r.activeElement; return a ? (a.id || a.tagName) + "|" + (a.textContent || "").slice(0, 30) + "|" + (r.querySelector("#pf-menu [aria-current=true]") || {}).id : "";`);
async function focusAfter(page, loc) {
  const was = await focusKey(page);
  await loc.click();
  await until(async () => (await focusKey(page)) !== was, 3000);
  await page.waitForTimeout(80);
  return activeInfo(page);
}
async function showAll(page) {
  const st = await sr(page, `const l = r.querySelector("#pf-checklist"), a = r.querySelector("#pfb-all"); return { hidden: l ? l.hidden : null, all: a ? a.getAttribute("aria-expanded") : null };`);
  if (st.hidden) await $(page, "#pfb-toggle").click();
  if (st.all === "false") await $(page, "#pfb-all").click();
}
const panelShown = (page) => sr(page, `return [...r.querySelectorAll(".pf-mmain > .pf-panel")].filter((p) => p.style.display !== "none").map((p) => p.id).join(",");`);

(async () => {
  const browser = await chromium.launch();
  const before = await sql(`select key, state from feature_switches where key in (${SWITCHES.concat(ALSO).map((k) => `'${k}'`).join(", ")})`);
  const liSetting = await sql("select value::text v from settings where key = 'verify.freelancer_linkedin'");
  try {
    // The switch row comes from migration 0522; on an older database it is added here, off
    await sql(`insert into feature_switches (key, label, gate) values ('profile_menu', 'Freelancer Profile: one Profile sections menu (step 130c)', 'test') on conflict (key) do nothing;
      update feature_switches set state = 'everyone' where key in (${SWITCHES.filter((k) => k !== "profile_menu").map((k) => `'${k}'`).join(", ")});
      update feature_switches set state = 'off' where key in ('profile_menu', 'help_center', 'new_layout', 'bd_profile_sync', 'profile_two_way', 'article_editor', 'ai_generation');
      update settings set value = 'true' where key = 'verify.freelancer_linkedin';
      insert into people (bd_member_id, display_name, email) values (${FL}, 'Mona Menu', 'mona@login.invalid'), (${AG}, 'Amy Agency', 'amy@login.invalid'), (${ATT}, 'Arlo Attorney', 'arlo@login.invalid') on conflict do nothing;
      select dela_ensure_side(${PID(FL)}, 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side(${PID(AG)}, 'freelancer', 'fl_business', 'staff_grant');
      select dela_ensure_side(${PID(ATT)}, 'attorney', 'att_plus', 'staff_grant');
      insert into member_profiles (person_id, side, body, missing, score, availability, availability_confirmed_at) values (${PID(FL)}, 'freelancer', '${JSON.stringify(BODY)}', '{summary,services,software}', 0, 'available', null)
        on conflict (person_id, side) do update set body = excluded.body, missing = excluded.missing, availability = 'available', availability_confirmed_at = null;
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values (${PID(AG)}, 'freelancer', '{"first_name":"Amy","last_name":"Agency","headline":"Agency headline","firm_name":"Amy Support Group"}', '{}', 0, now())
        on conflict (person_id, side) do nothing;
      update linkedin_checks set status = 'withdrawn' where person_id = ${PID(FL)} and status <> 'withdrawn';
      select dela_profile_refresh(${PID(FL)}, 'freelancer');
      select dela_profile_refresh(${PID(AG)}, 'freelancer');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${FL}, ${AG}, ${ATT}]) x where not exists (select 1 from access_list a where a.bd_member_id = x and a.channel = 'access' and a.revoked_at is null); select 1`);
    const miss = (await sql(`select missing from member_profiles where person_id = ${PID(FL)} and side = 'freelancer'`))[0].missing;
    console.log("missing for the test freelancer: " + JSON.stringify(miss));
    ok(["summary", "services", "software"].every((k) => miss.indexOf(k) >= 0), "(the test freelancer has no summary, services or tech tools)");

    // ---------- Switch off: the page is as before (step 129's tabs) ----------
    let s = await open(browser, FL);
    let p = s.page;
    await $(p, "#pf-banner").waitFor({ timeout: 10000 });
    ok(await $(p, "#pf-menu").count() === 0 && await $(p, ".pf-tabs[role=tablist]").count() === 1 && await $(p, ".pf-grid nav.pf-nav").count() === 1, "switch off: no new menu; the tab row and the inner menu are there as before");
    ok(await $(p, "#pf-sec-summary").count() === 1 && await $(p, "#pf-go-basics").count() === 0, "switch off: Summary is its own section");
    await s.ctx.close();

    await sql("update feature_switches set state = 'everyone' where key = 'profile_menu'; select 1");

    // ---------- The menu needs the new header: with profile_header off the page is as before (AI review 111) ----------
    await sql("update feature_switches set state = 'off' where key = 'profile_header'; select 1");
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-ready").waitFor({ timeout: 10000 });
    ok(await $(p, "#pf-menu").count() === 0 && await $(p, "#pf-banner").count() === 0 && await $(p, ".pf-tabs[role=tablist]").count() === 1 && await $(p, ".pf-grid nav.pf-nav").count() === 1 && await $(p, "#pf-sec-summary").count() === 1,
      "menu on, header off: no menu and no banner; the tab row, the inner menu, the status line and Summary's own section are there as before");
    await $(p, "#pf-reqs").click();
    ok(await until(() => shown(p, "#ready-card"), 5000), "menu on, header off: \"View requirements\" still opens the readiness card");
    await s.ctx.close();
    await sql("update feature_switches set state = 'everyone' where key = 'profile_header'; select 1");

    // ---------- Home: each row of "Complete your profile" opens its part through the menu, the cursor in the item's box ----------
    // Home's card is part of the newer Home (switch new_layout), without the guided start or the one-next-thing card
    const homeSw = await sql(`select key, state from feature_switches where key in ('guided_onboarding', 'onboarding_nudges')`);
    await sql(`update feature_switches set state = 'everyone' where key = 'new_layout'; update feature_switches set state = 'off' where key in ('guided_onboarding', 'onboarding_nudges'); select 1`);
    const HOME_ROWS = [[/Summary/, "basics", (x) => x.pf === "summary" && x.inBasics, "Summary"], [/At least one service/, "svc", (x) => x.pf === "services" && x.inSvc, "At least one service"],
      [/Tech tools you use/, "services", (x) => x.pf === "software" && x.inTools, "Tech tools you use"], ["Continue setup", "basics", (x) => x.pf === "summary" && x.inBasics, "Continue setup (the first missing item, Summary)"]];
    // The switches go back in a finally, so a failed check here does not change the page for the tests that run after this one
    try {
    for (const [name, want, inBox, what] of HOME_ROWS) {
      s = await open(browser, FL, { tab: "home" });
      p = s.page;
      await waitFor(p, "Complete your profile", 15000);
      const card = dela(p).locator(".card", { hasText: "Complete your profile" }).last();
      await card.getByRole("button", typeof name === "string" ? { name, exact: true } : { name }).first().click();
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      // The page scrolls smoothly to the box, so the check waits for the scroll to end as well as for the cursor
      const got = await until(async () => { const x = await activeInfo(p); return !!x && inBox(x) && x.seen; }, 5000);
      const x = await activeInfo(p);
      ok(got && await current(p) === want && x.seen, "Home's \"" + what + "\" opens \"" + want + "\" in the menu, with the cursor in the item's own box, on the screen: " + JSON.stringify([await current(p), x]));
      await s.ctx.close();
    }
    } finally {
      await sql("update feature_switches set state = 'off' where key = 'new_layout'; select 1");
      for (const r of homeSw) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`);
    }

    // ---------- Attorney workspace: unchanged with the switch on ----------
    s = await open(browser, ATT);
    p = s.page;
    await waitFor(p, "Profile and verification");
    ok(await $(p, "#pf-menu").count() === 0 && await $(p, ".pf-tabs[role=tablist]").count() === 1, "attorney workspace: no new menu, the attorney tabs as before");
    await s.ctx.close();

    // ---------- Freelancer with the menu: the layout ----------
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    let m = await readMenu(p);
    const lay = await sr(p, `const g = r.querySelector(".pf-mgrid"), hd = r.querySelector("#pf-hdr");
      return { first: g && g.firstElementChild && g.firstElementChild.id, second: g && g.children[1] && g.children[1].className, n: g && g.children.length,
        hdrAbove: !!(hd && g && (hd.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING)), tablist: r.querySelectorAll("[role=tablist]").length, tabs: r.querySelectorAll(".pf-tabs").length,
        navs: r.querySelectorAll("nav.pf-nav").length, rail: r.querySelectorAll(".pf-rail").length, dircard: r.querySelectorAll("#pf-dircard").length, oldGrid: r.querySelectorAll(".pf-grid").length,
        availTop: !!r.querySelector(".pf > #sec-availability") };`);
    ok(lay.first === "pf-menu" && /pf-mmain/.test(lay.second || "") && lay.n === 2 && lay.hdrAbove, "the menu is at the left of the open part, under the header: " + JSON.stringify(lay));
    ok(lay.tablist === 0 && lay.tabs === 0 && lay.navs === 1 && lay.rail === 0 && lay.dircard === 0 && lay.oldGrid === 0, "no tab row, no second menu and no right column: " + JSON.stringify(lay));
    ok(!lay.availTop && await $(p, "#pf-panel-avail #sec-availability").count() === 1, "\"Your availability\" is not above the page any more: it is the Work availability part");
    ok(m.tag === "NAV" && m.label === "Profile sections" && m.head.trim() === "Profile sections", "the menu is a nav named \"Profile sections\": " + JSON.stringify([m.tag, m.label, m.head]));
    ok(m.groups.join(" | ") === "Your profile | Getting matched | Meetings | More on your listing", "the menu's groups: " + m.groups.join(" | "));
    const wantItems = "basics=Basics, services=Categories & skills, svc=Services, experience=Experience & education, contact=Contact details, docs=Profile documents, avail=Work availability, work=Work hours & agreement, verify=LinkedIn check, meet=Meeting hours, articles=Articles, promotions=Promotions, reviews=Reviews";
    ok(m.items.map((i) => i.id + "=" + i.name).join(", ") === wantItems, "the menu's items, in order: " + m.items.map((i) => i.id + "=" + i.name).join(", "));
    ok(m.items.filter((i) => i.group === "Your profile").length === 6 && m.items.filter((i) => i.group === "Getting matched").map((i) => i.id).join(",") === "avail,work,verify" && m.items.find((i) => i.id === "meet").group === "Meetings", "each item sits under its group");
    ok(await current(p) === "basics" && await shown(p, "#pf-sec-basics") && (await panelShown(p)) === "pf-panel-public", "Basics opens first, and the menu marks it as current (aria-current)");
    // Marks: the parts with a required item empty, availability not confirmed, the LinkedIn check not started
    const marks = Object.fromEntries(m.items.map((i) => [i.id, i.mark]));
    ok(marks.basics === "need" && marks.services === "need" && marks.svc === "need" && marks.avail === "need" && marks.verify === "need", "the parts that need attention are marked: " + JSON.stringify(marks));
    ok(!marks.experience && !marks.contact && !marks.docs && !marks.work && !marks.meet && !marks.articles && !marks.promotions && !marks.reviews, "parts with nothing required left have no mark: " + JSON.stringify(marks));
    ok(m.items.filter((i) => i.mark === "need").every((i) => i.sr.trim() === "(needs attention)") && m.items.filter((i) => !i.mark).every((i) => i.sr === ""), "a screen reader hears \"(needs attention)\" on each marked item, nothing on the others");
    ok(m.items.find((i) => i.id === "basics").dot && !m.items.find((i) => i.id === "avail").dot, "a missing item has the orange dot; Work availability has the clock instead");

    // ---------- Basics: the picture with the name, the names side by side, Headline, Summary and the notice ----------
    const bas = await sr(p, `const b = r.querySelector("#pf-sec-basics"), q = (x) => b.querySelector(x);
      const sum = q("[data-pf=summary]"), note = q("#pf-pub-note"), head = q("[data-pf=headline]");
      return { fillInHead: !!b.querySelector(".pf-sec-h #pf-fill"), fillText: q("#pf-fill") && q("#pf-fill").textContent.trim(), fillNote: (q(".pf-fill-note") || {}).textContent || "",
        who: q("#pf-who-n") && q("#pf-who-n").textContent.trim(), role: (q(".pf-who-t span") || {}).textContent || "", photoBtn: q("#photo-upload") && q("#photo-upload").textContent.trim(),
        twoCol: !!q(".pf-2col [data-pf=first_name]") && !!q(".pf-2col [data-pf=last_name]"), aboutYou: [...b.querySelectorAll("h3")].some((x) => x.textContent === "About you"),
        sum: !!sum, head: !!head, sumAfterHead: !!(head && sum && (head.compareDocumentPosition(sum) & Node.DOCUMENT_POSITION_FOLLOWING)),
        noteBeforeHead: !!(note && head && (note.compareDocumentPosition(head) & Node.DOCUMENT_POSITION_FOLLOWING)), noteAfterNames: !!(note && q(".pf-2col") && (q(".pf-2col").compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING)), noteText: note && note.textContent,
        notes: r.querySelectorAll("#sec-profile .notice[role=note]").length, summarySec: !!r.querySelector("#pf-sec-summary") };`);
    ok(bas.fillInHead && bas.fillText === "Fill from my Lawfecta listing" && /fills only empty boxes/.test(bas.fillNote), "\"Fill from my Lawfecta listing\" sits at the right of the Basics heading, with its note: " + JSON.stringify([bas.fillInHead, bas.fillNote]));
    ok(bas.who === "Mona Menu" && bas.role === "Freelancer" && /photo/i.test(bas.photoBtn || ""), "the picture has the name and \"Freelancer\" beside it, and its photo button: " + JSON.stringify([bas.who, bas.role, bas.photoBtn]));
    ok(bas.twoCol && !bas.aboutYou, "First name and Last name sit side by side, with no \"About you\" heading");
    ok(bas.sum && !bas.summarySec && bas.sumAfterHead, "Summary is in Basics, under Headline, and has no section of its own");
    // AI review 111: the notice is read before the first public box a member writes in (the sensitive data rule)
    ok(bas.noteBeforeHead && bas.noteAfterNames && /Do not include confidential client information, client names or case details\./.test(bas.noteText || "") && bas.notes === 1, "the public profile notice is just above Headline, under the names, once: " + JSON.stringify([bas.noteBeforeHead, bas.noteAfterNames, bas.notes]));
    await p.screenshot({ path: path.join(SHOTS, "profile-menu-basics.png"), fullPage: false });
    // The name beside the picture follows what is typed, and the typed name stays while other parts open
    const first = $(p, "#pf-sec-basics").getByLabel("First name", { exact: true });
    await first.fill("Monica");
    ok((await $(p, "#pf-who-n").textContent()).trim() === "Monica Menu", "typing a first name changes the name beside the picture");
    const firstEl = await first.elementHandle();

    // ---------- Each item opens its part, and the menu says which one is open ----------
    let a = await focusAfter(p, $(p, "#pf-go-avail"));
    ok((await panelShown(p)) === "pf-panel-avail" && await current(p) === "avail" && await shown(p, "#sec-availability"), "\"Work availability\" opens \"Your availability\" alone, and becomes the current item");
    ok(a && a.tag === "H2" && a.panel === "pf-panel-avail" && a.text === "Your availability", "the focus goes to the heading of the part that opened: " + JSON.stringify(a));
    a = await focusAfter(p, $(p, "#pf-go-verify"));
    const verify = await sr(p, `const m = r.querySelector("#pf-panel-match"); return { first: m.firstElementChild && m.firstElementChild.id, ready: !!m.querySelector("#ready-card"), order: !!(m.querySelector("#sec-verify") && m.querySelector("#ready-card") && (m.querySelector("#sec-verify").compareDocumentPosition(m.querySelector("#ready-card")) & Node.DOCUMENT_POSITION_FOLLOWING)), name: m.getAttribute("aria-label"), role: m.getAttribute("role") };`);
    ok((await panelShown(p)) === "pf-panel-match" && await current(p) === "verify" && verify.first === "sec-verify" && verify.order, "\"LinkedIn check\" opens the check first, then the readiness card: " + JSON.stringify(verify));
    ok(verify.role === "region" && verify.name === "LinkedIn check" && a && a.text === "LinkedIn check", "the part is a region named \"LinkedIn check\", and its heading gets the focus: " + JSON.stringify([verify, a && a.text]));
    a = await focusAfter(p, $(p, "#pf-go-svc"));
    ok((await panelShown(p)) === "pf-panel-services" && await current(p) === "svc" && await shown(p, "#pf-svc"), "\"Services\" opens the services with prices");
    a = await focusAfter(p, $(p, "#pf-go-meet"));
    ok((await panelShown(p)) === "pf-panel-meet" && await current(p) === "meet", "\"Meeting hours\" opens the meeting hours");
    for (const [id, sel] of [["articles", "#sec-articles"], ["promotions", "#sec-promotions"], ["reviews", "#pf-panel-reviews .card"]]) {
      await focusAfter(p, $(p, "#pf-go-" + id));
      ok((await panelShown(p)) === "pf-panel-" + id && await current(p) === id && await shown(p, sel), "\"" + id + "\" opens its part (" + sel + ")");
    }
    a = await focusAfter(p, $(p, "#pf-go-services"));
    ok((await panelShown(p)) === "pf-panel-public" && await current(p) === "services" && await shown(p, "#pf-sec-services") && !(await shown(p, "#pf-sec-basics")), "\"Categories & skills\" opens that section of the form alone");
    ok(a && a.tag === "H2" && a.text === "Categories & skills", "the focus goes to the section's heading: " + JSON.stringify(a));
    for (const [id, name] of [["experience", "Experience & education"], ["contact", "Contact details"], ["work", "Work hours & agreement"], ["docs", "Profile documents"]]) {
      a = await focusAfter(p, $(p, "#pf-go-" + id));
      ok(await current(p) === id && await shown(p, "#pf-sec-" + id) && a && a.text === name, "\"" + name + "\" opens its section: " + JSON.stringify(a));
    }
    await focusAfter(p, $(p, "#pf-go-basics"));
    ok(await firstEl.evaluate((e) => e.isConnected) && (await firstEl.evaluate((e) => e.value)) === "Monica", "moving through the menu never redraws the page: the typed first name is still in its box");
    // Keyboard: Tab moves through the items, Enter opens one
    await $(p, "#pf-go-basics").focus();
    await p.keyboard.press("Tab");
    ok((await activeInfo(p)).id === "pf-go-services", "Tab moves from one item to the next");
    await p.keyboard.press("Enter");
    await p.waitForTimeout(300);
    ok(await current(p) === "services" && (await activeInfo(p)).text === "Categories & skills", "Enter opens the item and the focus goes to its heading");

    // ---------- The banner and the checklist open their place through the menu ----------
    await focusAfter(p, $(p, "#pf-go-avail"));
    a = await focusAfter(p, $(p, "#pfb-go"));
    ok(await current(p) === "basics" && a && a.pf === "summary" && a.inBasics, "\"Continue setup\" opens Basics and puts the cursor in Summary (the first missing item): " + JSON.stringify(a));
    a = await focusAfter(p, $(p, "#pf-checklist li.pfb-ms[data-ms=skills] .pfb-ms-act"));
    ok(await current(p) === "svc" && a && a.inSvc && a.pf === "services", "\"Edit: Services & skills\" opens Services at the services, its first step left: " + JSON.stringify(a));
    await showAll(p);
    a = await focusAfter(p, $(p, "#pf-checklist li.pfb-row[data-key=software] .pfb-act"));
    await p.waitForTimeout(500);
    a = await activeInfo(p);
    ok(await current(p) === "services" && a && a.inTools && a.pf === "software" && a.seen, "\"Edit: Tech tools you use\" opens Categories & skills at the tech tools, on the screen: " + JSON.stringify(a));
    a = await focusAfter(p, $(p, "#pf-checklist li.pfb-ms[data-ms=avail] .pfb-ms-act"));
    ok(await current(p) === "avail" && a && a.inAvail, "\"Update availability: Work availability\" opens Work availability: " + JSON.stringify(a));
    a = await focusAfter(p, $(p, "#pf-checklist li.pfb-ms[data-ms=li] .pfb-ms-act"));
    ok(await current(p) === "verify" && a && a.inVerify, "\"Start the LinkedIn check: LinkedIn verification\" opens LinkedIn check: " + JSON.stringify(a));
    a = await focusAfter(p, $(p, "#pf-checklist li.pfb-row[data-key=summary] .pfb-act"));
    ok(await current(p) === "basics" && a && a.pf === "summary", "\"Edit: Summary\" opens Basics at Summary: " + JSON.stringify(a));
    ok((await firstEl.evaluate((e) => e.value)) === "Monica", "the banner's links keep the typed first name");

    // ---------- Save: "Saving..." while it runs, then the marks follow the saved profile ----------
    await $(p, "#pf-sec-basics").getByLabel("Summary", { exact: true }).fill("I support solo attorneys with e-filing and calendars.");
    let release;
    const held = new Promise((res) => { release = res; });
    const isSave = (u) => u.pathname.endsWith("/api/profile/save");
    const hold = async (route) => { await held; await route.continue(); };
    await p.route(isSave, hold);
    const saveBtn = $(p, "#sec-profile .pf-save button.blue");
    ok((await saveBtn.textContent()).trim().length > 0 && (await $(p, "#pf-unsaved").textContent()).trim() === "Unsaved changes", "before saving, the line by the button says \"Unsaved changes\": " + (await saveBtn.textContent()).trim());
    await saveBtn.click();
    await p.waitForTimeout(300);
    ok((await $(p, "#pf-unsaved").textContent()).trim() === "Saving..." && (await $(p, "#pf-unsaved-svc").textContent()).trim() === "Saving...", "while the save runs, the line by the button says \"Saving...\" (also on Services), not \"Unsaved changes\"");
    release();
    await until(async () => (await sql(`select body->>'summary' s from member_profiles where person_id = ${PID(FL)} and side = 'freelancer'`))[0].s === "I support solo attorneys with e-filing and calendars.");
    await p.unroute(isSave, hold);
    // The page reads the profile again after a save and draws the menu with the new marks
    const redrawn = await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot, b = r.querySelector("#pf-go-basics"), u = r.querySelector("#pf-unsaved"); return b && !b.getAttribute("data-mark") && u && u.textContent === ""; }, null, { timeout: 10000 }).then(() => true, () => false);
    ok(redrawn, "after the save the page reads the profile again: the menu is drawn anew and the line by the button is empty");
    m = await readMenu(p);
    const saved = (await sql(`select body->>'summary' s, body->>'first_name' f, missing from member_profiles where person_id = ${PID(FL)} and side = 'freelancer'`))[0];
    ok(saved.s === "I support solo attorneys with e-filing and calendars." && saved.f === "Monica" && saved.missing.indexOf("summary") < 0, "the save keeps the summary and the first name: " + JSON.stringify(saved));
    ok(!m.items.find((i) => i.id === "basics").mark && m.items.find((i) => i.id === "services").mark === "need" && await current(p) === "basics", "after the save, Basics has no mark, Categories & skills still has one, and Basics is still the open part: " + JSON.stringify(m.items.map((i) => i.id + ":" + i.mark)));
    // A save that fails: the words go back to "Unsaved changes"
    await $(p, "#pf-sec-basics").getByLabel("Headline", { exact: true }).fill("Litigation paralegal, e-filing");
    const fail = (route) => route.abort();
    await p.route(isSave, fail);
    await saveBtn.click();
    const backToUnsaved = await p.waitForFunction(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("#pf-unsaved"); return e && e.textContent === "Unsaved changes"; }, null, { timeout: 8000 }).then(() => true, () => false);
    ok(backToUnsaved && (await $(p, "#pf-unsaved").textContent()).trim() === "Unsaved changes", "when the save fails, the line goes back to \"Unsaved changes\"");
    await p.unroute(isSave, fail);
    await s.ctx.close();

    // ---------- The marks follow the check and availability ----------
    await sql(`insert into linkedin_checks (person_id, url, status, reason, decided_at) values (${PID(FL)}, 'https://www.linkedin.com/in/mona-menu', 'pending', '', null);
      update member_profiles set availability_confirmed_at = now() where person_id = ${PID(FL)} and side = 'freelancer'; select 1`);
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    m = await readMenu(p);
    let it = Object.fromEntries(m.items.map((i) => [i.id, i]));
    ok(it.verify.mark === "wait" && it.verify.sr.trim() === "(in progress)" && it.avail.mark === "done" && it.avail.sr.trim() === "(done)", "a pending check is \"in progress\", and confirmed availability is \"done\" (green tick): " + JSON.stringify([it.verify.mark, it.avail.mark]));
    await s.ctx.close();
    await sql(`update linkedin_checks set status = 'verified', decided_at = now() where person_id = ${PID(FL)} and status = 'pending'; select 1`);
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    m = await readMenu(p);
    it = Object.fromEntries(m.items.map((i) => [i.id, i]));
    ok(it.verify.mark === "done" && it.verify.sr.trim() === "(done)", "a passed check is \"done\" (green tick)");
    await p.screenshot({ path: path.join(SHOTS, "profile-menu-marks.png"), fullPage: false });
    await s.ctx.close();

    // ---------- An agency owner (Freelancer Business) editing their freelancer profile: the same menu ----------
    s = await open(browser, AG);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 }).catch(() => {});
    m = await readMenu(p);
    ok(m && m.items[0] && m.items[0].id === "basics" && m.items.some((i) => i.id === "verify") && (await $(p, "#pf-who-n").textContent()).trim() === "Amy Agency", "agency owner: the same menu and Basics: " + JSON.stringify(m && m.items.map((i) => i.id)));
    await s.ctx.close();

    // ---------- With profile_tabs off the menu is the same (the menu does not need step 129's switch) ----------
    await sql("update feature_switches set state = 'off' where key = 'profile_tabs'; select 1");
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 }).catch(() => {});
    m = await readMenu(p);
    ok(m && m.items.map((i) => i.id).join(",") === "basics,services,svc,experience,contact,docs,avail,work,verify,meet,articles,promotions,reviews" && await $(p, ".pf-tabs").count() === 0, "with profile_tabs off, the menu is the same and there is still no tab row");
    await s.ctx.close();

    // ---------- Every save updates the directory listing (bd_profile_sync, on for members since step 115; AI review 111) ----------
    await sql("update feature_switches set state = 'everyone' where key = 'bd_profile_sync'; select 1");
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    await waitFor(p, "Every save updates your directory listing.");
    const dir = await sr(p, `const f = r.querySelector("#sec-profile .pf-foot"), line = r.querySelector("#pf-dir-line"), row = r.querySelector("#sec-profile .pf-save"), btn = row && row.querySelector("button.blue");
      return { line: line && line.textContent, shown: !!line && line.getClientRects().length > 0, inFoot: !!(f && line && f.contains(line)), above: !!(line && row && (line.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING)),
        btn: btn && btn.textContent.trim(), card: r.querySelectorAll("#pf-dircard").length, rail: r.querySelectorAll(".pf-rail").length };`);
    ok(dir.line === "Every save updates your directory listing." && dir.shown && dir.inFoot && dir.above && dir.card === 0 && dir.rail === 0, "with the listing link on, its lines sit just above the Save button, with no \"Directory listing\" card: " + JSON.stringify(dir));
    ok(dir.btn === "Save and update my directory listing", "the Save button says it updates the directory listing: " + dir.btn);
    await focusAfter(p, $(p, "#pf-go-work"));
    ok(await current(p) === "work" && await shown(p, "#pf-dir-line") && await shown(p, "#sec-profile .pf-save"), "the listing lines and Save stay under the part the menu opens (Work hours & agreement)");
    await s.ctx.close();
    await sql("update feature_switches set state = 'off' where key = 'bd_profile_sync'; select 1");

    // ---------- The article editor: "← Back to your profile" opens Articles in the menu (manageArticles) ----------
    await sql("update feature_switches set state = 'everyone' where key = 'article_editor'; select 1");
    // With the editor on, the list of the member's articles copies in the articles written on the website before. The
    // test website hands every member the same sample article (post 3), and a website article belongs to one person,
    // so the copy made here is taken away again: articles-card-test.js later needs that sample for its own member.
    try {
      s = await open(browser, FL);
      p = s.page;
      await $(p, "#pf-menu").waitFor({ timeout: 10000 });
      await focusAfter(p, $(p, "#pf-go-articles"));
      await $(p, "#pf-articles-write").click();
      await $(p, "#art-back").waitFor({ timeout: 10000 });
      await $(p, "#art-back").click();
      const backOk = await until(async () => await $(p, "#pf-menu").count() === 1 && await current(p) === "articles" && await shown(p, "#sec-articles"), 8000);
      ok(backOk && (await panelShown(p)) === "pf-panel-articles", "\"← Back to your profile\" in the article editor opens \"Articles\" in the menu: " + JSON.stringify([await current(p), await panelShown(p)]));
      await s.ctx.close();
    } finally {
      await sql(`update feature_switches set state = 'off' where key = 'article_editor';
        delete from member_articles where person_id = ${PID(FL)} and imported; select 1`);
    }

    // ---------- The status could not be read: the banner says so, and the menu claims nothing (no marks, no ticks) ----------
    s = await open(browser, FL, { profileEdit: (j) => { delete j.state; } });
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    await waitFor(p, "Checking status");
    m = await readMenu(p);
    ok(m.items.length === 13 && m.items.every((i) => !i.mark && !i.sr) && (await $(p, "#pfb-go").textContent()).includes("Retry"), "with no status, the banner offers \"Retry\" and no menu item has a mark or a tick: " + JSON.stringify(m.items.filter((i) => i.mark).map((i) => i.id)));
    await s.ctx.close();

    // ---------- Help Center on: one Help, and it opens the guide for the page ----------
    await sql("update feature_switches set state = 'everyone' where key = 'help_center'; select 1");
    s = await open(browser, FL);
    p = s.page;
    await $(p, "#pf-menu").waitFor({ timeout: 10000 });
    await p.waitForTimeout(500);
    ok(await $(p, "#pfb-help").count() === 1 && await $(p, "#hc-learn").count() === 0, "one Help on the page: the header's \"Help\", no \"Learn more about this page\"");
    await $(p, "#pfb-help").click();
    await $(p, "aside.hc-panel #hc-title").waitFor({ timeout: 8000 }).catch(() => {});
    ok(await $(p, "aside.hc-panel #hc-title").count() === 1 && await $(p, "#pf-menu").count() === 1, "\"Help\" opens the guide in the panel beside the page, and the menu stays");
    await s.ctx.close();

    console.log("\n" + passed + " checks passed");
    if (failed.length) throw new Error(failed.length + " checks failed:\n- " + failed.join("\n- "));
  } finally {
    // Leave the switches as the earlier suites had them, for the suites after this one
    for (const r of before) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    if (liSetting[0]) await sql(`update settings set value = '${liSetting[0].v.replace(/'/g, "''")}' where key = 'verify.freelancer_linkedin'; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
