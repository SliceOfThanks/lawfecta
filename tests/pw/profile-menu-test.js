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
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=&tab=profile` + (opts.query ? "&" + opts.query : ""));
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
async function focusAfter(page, loc) { await loc.click(); await page.waitForTimeout(500); return activeInfo(page); }
async function showAll(page) {
  const st = await sr(page, `const l = r.querySelector("#pf-checklist"), a = r.querySelector("#pfb-all"); return { hidden: l ? l.hidden : null, all: a ? a.getAttribute("aria-expanded") : null };`);
  if (st.hidden) await $(page, "#pfb-toggle").click();
  if (st.all === "false") await $(page, "#pfb-all").click();
}
async function until(fn, ms = 10000) { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; }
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
        noteAfterSum: !!(note && sum && (sum.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING)), noteText: note && note.textContent,
        notes: r.querySelectorAll("#sec-profile .notice[role=note]").length, summarySec: !!r.querySelector("#pf-sec-summary") };`);
    ok(bas.fillInHead && bas.fillText === "Fill from my Lawfecta listing" && /fills only empty boxes/.test(bas.fillNote), "\"Fill from my Lawfecta listing\" sits at the right of the Basics heading, with its note: " + JSON.stringify([bas.fillInHead, bas.fillNote]));
    ok(bas.who === "Mona Menu" && bas.role === "Freelancer" && /photo/i.test(bas.photoBtn || ""), "the picture has the name and \"Freelancer\" beside it, and its photo button: " + JSON.stringify([bas.who, bas.role, bas.photoBtn]));
    ok(bas.twoCol && !bas.aboutYou, "First name and Last name sit side by side, with no \"About you\" heading");
    ok(bas.sum && !bas.summarySec && bas.sumAfterHead, "Summary is in Basics, under Headline, and has no section of its own");
    ok(bas.noteAfterSum && /Do not include confidential client information, client names or case details\./.test(bas.noteText || "") && bas.notes === 1, "the public profile notice is under Summary, once: " + JSON.stringify([bas.noteAfterSum, bas.notes]));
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
    await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot, b = r.querySelector("#pf-go-basics"), u = r.querySelector("#pf-unsaved"); return b && !b.getAttribute("data-mark") && u && u.textContent === ""; }, null, { timeout: 10000 }).catch(() => {});
    m = await readMenu(p);
    const saved = (await sql(`select body->>'summary' s, body->>'first_name' f, missing from member_profiles where person_id = ${PID(FL)} and side = 'freelancer'`))[0];
    ok(saved.s === "I support solo attorneys with e-filing and calendars." && saved.f === "Monica" && saved.missing.indexOf("summary") < 0, "the save keeps the summary and the first name: " + JSON.stringify(saved));
    ok(!m.items.find((i) => i.id === "basics").mark && m.items.find((i) => i.id === "services").mark === "need" && await current(p) === "basics", "after the save, Basics has no mark, Categories & skills still has one, and Basics is still the open part: " + JSON.stringify(m.items.map((i) => i.id + ":" + i.mark)));
    // A save that fails: the words go back to "Unsaved changes"
    await $(p, "#pf-sec-basics").getByLabel("Headline", { exact: true }).fill("Litigation paralegal, e-filing");
    const fail = (route) => route.abort();
    await p.route(isSave, fail);
    await saveBtn.click();
    await p.waitForFunction(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("#pf-unsaved"); return e && e.textContent === "Unsaved changes"; }, null, { timeout: 8000 }).catch(() => {});
    ok((await $(p, "#pf-unsaved").textContent()).trim() === "Unsaved changes", "when the save fails, the line goes back to \"Unsaved changes\"");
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
