// Browser test of Step 141, "Import from LinkedIn" (docs/briefs/step-141-import-from-linkedin.md): with the switch off
// "Basics" has "Fill from listing" as before; with it on, freelancers and attorneys have "Import from LinkedIn" in its
// place, in both layouts. The panel's three steps, every refusal in plain words, "Use this file anyway", the name tick,
// the review ticks, "Add to my profile" (only ticked sections, nothing saved until the save button), Cancel, a double
// click, the attorney review (never a license, bar number or state), "Get started" screen 1, and the keyboard.
// AI review 129: a member who may not import (on hold, or settings.import.on false) has neither button; the limit is
// worded as "in 24 hours"; on "Get started" a member who moves on while Dela AI reads finds screen 2 unchanged, and a
// member whose profile already has text is told that importing replaces it.
// The answers of /profile/import and /profile/import-text are played by this file (the reading of a PDF and the AI are
// tested in the API tests); everything else is the real api on the local test database.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/linkedin-import-test.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }

const FL = 2631, ATT = 2632, NEW = 2633, HELD = 2634, HAS = 2635;
const PDF = { name: "Profile.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% a stand-in for LinkedIn's PDF\n") };
const FL_DRAFT = {
  headline: "Freelance litigation paralegal for small plaintiff firms, 9 years",
  summary: "I take discovery, medical record summaries and trial binders off an attorney's desk.",
  experience: "Freelance Paralegal, self-employed, 2021 to now\nLitigation Paralegal, Harlow & Pike LLP, 2017 to 2021",
  education: "Paralegal Certificate, Westfield Community College, 2016",
  skills: ["Discovery", "Medical record summaries", "E-filing"],
  software: ["Clio", "MyCase"],
  services: [{ title: "Discovery drafting and responses", for_whom: "For plaintiff litigation firms" }, { title: "Medical record summaries", for_whom: "For personal injury attorneys" }],
  category_top: "", categories: [],
};
const ATT_DRAFT = {
  headline: "Plaintiff employment attorney, three-lawyer firm in Denver",
  summary: "We represent employees in wage, discrimination and retaliation cases.",
  experience: "Founding Attorney, Morgan Reyes Law, 2015 to now",
  education: "J.D., University of Colorado Law School, 2007",
  software: ["Clio"], practice_areas: [], firm_name: "Morgan Reyes Law", firm_role: "Founding Attorney",
  // A server would never send these; the screen must not show or use them even if one did
  jurisdictions: ["CO"], bar_number: "CO-12345", license: "Colorado 12345",
};
const good = (draft) => ({ ok: true, source: "pdf", linkedin: true, draft, questions: ["Which states' courts have you filed in?", "Do you take rush work?"], free_left: 0, cost: 2 });

// What the stand-in import answers next for each member (a list, used in order; the last one repeats), and what was sent
// slow: how long the stand-in takes to answer for a member (default 500 ms)
// got: the last real answer of GET /profile for each member
const answers = {}, sent = [], slow = {}, got = {};
// noImport: GET /profile is the real answer with settings.import.on turned to false (a member who may not import)
async function open(browser, uid, more, noImport) {
  const ctx = await browser.newContext({ viewport: { width: 1240, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("dela_pf_all", "1"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://www.lawfecta.co/**", (r) => r.fulfill({ status: 404, body: "" }));
  await page.route("**/api/profile/import*", async (route) => {
    const req = route.request(), u = new URL(req.url());
    sent.push({ uid, path: u.pathname.replace("/api", ""), query: u.search, type: req.headers()["content-type"] || "", body: u.pathname.endsWith("import-text") ? req.postDataJSON() : null });
    const list = answers[uid] || [];
    const next = list.length > 1 ? list.shift() : list[0];
    // Slow enough for the waiting screen and for a second click to land while it runs
    await new Promise((r) => setTimeout(r, slow[uid] || 500));
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(next || { ok: false, reason: "ai_failed" }) });
  });
  page.on("response", async (res) => {
    if (res.request().method() !== "GET" || !new URL(res.url()).pathname.endsWith("/api/profile")) return;
    const j = await res.json().catch(() => null);
    if (j && j.settings) got[uid] = j;
  });
  if (noImport) await page.route((u) => u.pathname.endsWith("/api/profile"), async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const res = await route.fetch(), j = await res.json();
    if (j && j.settings && j.settings.import) j.settings.import.on = false;
    route.fulfill({ response: res, json: j });
  });
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=` + (more || "&tab=profile"));
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page).catch(() => ""); if (t.includes(words)) return t; await page.waitForTimeout(250); }
  throw new Error("FAILED: never saw \"" + words + "\". The page said: " + t.slice(0, 1500));
}
const focusId = (page) => page.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.activeElement; return a ? a.id : ""; });
const panel = (page) => dela(page).locator("#imp");
const panelText = async (page) => (await panel(page).count()) ? panel(page).innerText() : "";
async function panelSays(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await panelText(page); if (t.includes(words)) return t; await page.waitForTimeout(150); }
  throw new Error("FAILED: the panel never said \"" + words + "\". It said: " + t.slice(0, 1500));
}
const body = async (bd, side) => { const r = await sql(`select body from member_profiles mp join people pe on pe.id = mp.person_id where pe.bd_member_id = ${bd} and side = '${side}'`); return r[0] ? r[0].body : {}; };
// The attorney's form is behind the "Profile" tab of "Profile and verification"
async function attForm(page) {
  if (await dela(page).locator("#pf-import, #pf-fill").first().isVisible().catch(() => false)) return;
  await dela(page).getByRole("tab", { name: "Profile", exact: true }).click();
  await page.waitForTimeout(300);
}
// Opens the panel, goes to step 2 and chooses the stand-in PDF
async function toUpload(page, button) {
  await dela(page).locator(button || "#pf-import").click();
  await panelSays(page, "LinkedIn makes a PDF of your own profile.");
  await panel(page).getByRole("button", { name: "I have the PDF", exact: true }).click();
  await panelSays(page, "Drop the PDF here");
  await panel(page).locator("#imp-file").setInputFiles(PDF);
  await panelSays(page, "Profile.pdf");
}
const read = (page) => panel(page).getByRole("button", { name: "Read my profile", exact: true });
// The part of the form the menu marks as open, and whether a box sits in it (AI review 160)
const openPart = (page) => page.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, c = r.querySelector("[id^='pf-nav-'][aria-current]"); return c ? c.id.replace("pf-nav-", "") : ""; });
const boxInPart = (page, sel, part) => page.evaluate(([q, k]) => { const r = document.querySelector(".dela-host").shadowRoot, el = r.querySelector(q); return !!el && !!el.closest("#pf-sec-" + k); }, [sel, part]);
async function gone(page, words, ms) {
  const end = Date.now() + (ms || 15000);
  while (Date.now() < end) { const t = await text(page).catch(() => words); if (!t.includes(words)) return true; await page.waitForTimeout(250); }
  return false;
}
const ticks = (page) => panel(page).locator(".imp-sec").evaluateAll((els) => Object.fromEntries(els.map((e) => [e.getAttribute("data-sec"), e.querySelector("input[type=checkbox]").checked])));

(async () => {
  const browser = await chromium.launch();
  const KEYS = ["profiles", "freelancer_verification", "ai_generation", "guided_onboarding", "linkedin_import", "profile_menu", "profile_header", "profile_tabs", "skills_layout", "new_layout"];
  let before = null;
  try {
    before = (await sql(`select jsonb_object_agg(key, state) sw from feature_switches where key in (${KEYS.map((k) => `'${k}'`).join(", ")})`))[0].sw;
    ok(before.linkedin_import === "off", "the switch linkedin_import starts off");
    await sql(`update feature_switches set state = 'everyone' where key in ('profiles', 'freelancer_verification', 'ai_generation');
      update feature_switches set state = 'off' where key in ('linkedin_import', 'profile_menu', 'profile_header', 'profile_tabs', 'skills_layout', 'new_layout', 'guided_onboarding');
      insert into people (bd_member_id, display_name, email) values (${FL}, 'Jordan Avery', 'jordan141@login.invalid'), (${ATT}, 'Morgan Reyes', 'morgan141@login.invalid'), (${NEW}, 'Nia Newcomer', 'nia141@login.invalid'), (${HELD}, 'Harper Held', 'harper141@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${HELD}), 'freelancer', 'fl_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'freelancer', 'fl_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${NEW}), 'freelancer', 'fl_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (${FL}, 'access'), (${ATT}, 'access'), (${NEW}, 'access'), (${HELD}, 'access') on conflict do nothing;
      select dela_profile_save((select id from people where bd_member_id = ${FL}), '{"side":"freelancer","body":{"first_name":"Jordan","last_name":"Avery","summary":"Paralegal with litigation experience. Available part time.","linkedin":"https://www.linkedin.com/in/jordan-avery-141"},"missing":[],"version":0}'::jsonb);
      select dela_profile_save((select id from people where bd_member_id = ${ATT}), '{"side":"attorney","body":{"first_name":"Morgan","last_name":"Reyes"},"missing":[],"version":0}'::jsonb); select 1`);

    // ---------- 1. Switch off: the old button, on both sides ----------
    let s = await open(browser, FL), p = s.page;
    await waitFor(p, "Fill from my Lawfecta listing");
    ok(await dela(p).locator("#pf-fill").count() === 1 && await dela(p).locator("#pf-import").count() === 0, "switch off, freelancer: \"Fill from my Lawfecta listing\" is there and \"Import from LinkedIn\" is not");
    await s.ctx.close();
    s = await open(browser, ATT); p = s.page;
    await attForm(p);
    ok(await dela(p).locator("#pf-fill").count() === 1 && await dela(p).locator("#pf-import").count() === 0, "switch off, attorney: \"Fill from my Lawfecta listing\" is there and \"Import from LinkedIn\" is not");
    await s.ctx.close();

    // ---------- 2. Switch on: the new button takes its place ----------
    await sql("update feature_switches set state = 'everyone' where key = 'linkedin_import'; select 1");
    s = await open(browser, FL); p = s.page;
    await waitFor(p, "Import from LinkedIn");
    ok(await dela(p).getByRole("button", { name: "Import from LinkedIn", exact: true }).count() === 1 && await dela(p).locator("#pf-fill").count() === 0, "switch on, freelancer: \"Import from LinkedIn\" is there and \"Fill from listing\" is gone");
    ok(!(await text(p)).includes("Fill from"), "no words about filling from the listing are left on the page");

    // ---------- 3. The three steps, and the keyboard ----------
    await dela(p).locator("#pf-import").focus();
    await p.keyboard.press("Enter");
    let t = await panelSays(p, "LinkedIn makes a PDF of your own profile. It takes three clicks.");
    ok(await panel(p).getAttribute("role") === "dialog" && await panel(p).getAttribute("aria-modal") === "true" && await panel(p).getAttribute("aria-labelledby") === "imp-h", "the panel is a dialog named by its heading");
    ok((await panel(p).locator(".imp-steps li").allInnerTexts()).map((x) => x.trim()).join(" | ") === "1. Get your LinkedIn PDF | 2. Upload it | 3. Review", "the three steps are named: Get your LinkedIn PDF, Upload it, Review");
    ok(t.includes("On LinkedIn, under your name, click \"More\".") && t.includes("Click \"Save to PDF\". The file goes to your Downloads folder.") && t.includes("What you will see on LinkedIn"), "step 1 says where LinkedIn's \"Save to PDF\" is");
    const link = panel(p).locator("#imp-open");
    ok((await link.innerText()).trim().startsWith("Open my LinkedIn profile") && await link.getAttribute("href") === "https://www.linkedin.com/in/jordan-avery-141" && await link.getAttribute("target") === "_blank" && (await link.getAttribute("rel")).includes("noopener"),
      "\"Open my LinkedIn profile\" opens the member's saved LinkedIn address in a new tab, with rel noopener");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-import-1-get.png") });
    await p.keyboard.press("Escape");
    await p.waitForTimeout(150);
    ok(await panel(p).count() === 0 && await focusId(p) === "pf-import", "Escape closes the panel and the keyboard is back on \"Import from LinkedIn\"");
    await dela(p).locator("#pf-import").click();
    await panelSays(p, "It takes three clicks.");
    // Tab stays inside the panel
    for (let i = 0; i < 12; i++) await p.keyboard.press("Tab");
    ok(await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; return !!r.activeElement && r.querySelector("#imp").contains(r.activeElement); }), "Tab stays inside the panel");
    await panel(p).getByRole("button", { name: "I have the PDF", exact: true }).click();
    t = await panelSays(p, "Drop the PDF here");
    const set = (await sql("select key, value from settings where key in ('profile.import_free', 'ai.credits.profile_import', 'profile.import_per_day', 'profile.import_max_mb', 'profile.import_max_pages')")).reduce((o, r) => { o[r.key] = Number(String(r.value).replace(/"/g, "")); return o; }, {});
    ok(t.includes("A PDF up to " + set["profile.import_max_mb"] + " MB."), "step 2 names the size limit from settings: " + set["profile.import_max_mb"] + " MB");
    ok(t.includes("Dela AI reads the file and does not keep it. Your email, phone and links are left out. Do not upload a file with client names or case details."), "step 2 says the file is not kept and what to leave out");
    ok(await panel(p).locator("#imp-sensitive").count() === 1 && (await panel(p).locator("#imp-sensitive").innerText()).length > 40, "the sensitive data notice is shown where the file is chosen");
    ok(t.includes("This import is free. After that each import uses " + set["ai.credits.profile_import"] + " Dela AI actions.") && t.includes("You can import up to " + set["profile.import_per_day"] + " times in 24 hours.") && !t.includes("a day"), "the cost line is built from settings (free now, then " + set["ai.credits.profile_import"] + " actions, " + set["profile.import_per_day"] + " times in 24 hours)");
    ok(await panel(p).getByRole("button", { name: "Choose the PDF", exact: true }).count() === 1 && await read(p).count() === 1, "step 2 has \"Choose the PDF\" and \"Read my profile\"");
    // Nothing chosen yet
    await read(p).click();
    await panelSays(p, "Choose the PDF first.");
    ok(sent.length === 0, "\"Read my profile\" with no file sends nothing");

    // ---------- 4. Each refusal, in plain words ----------
    // Caught in the browser: not a PDF, and a file over the limit
    await panel(p).locator("#imp-file").setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("not a pdf") });
    await panelSays(p, "That file is not a PDF. On LinkedIn, click \"More\", then \"Save to PDF\", and choose that file.");
    await panel(p).locator("#imp-file").setInputFiles({ name: "Big.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(set["profile.import_max_mb"] * 1024 * 1024 + 10, 1) });
    await panelSays(p, "That file is too big. Choose a PDF up to " + set["profile.import_max_mb"] + " MB.");
    ok(sent.length === 0, "a file that is not a PDF, or too big, is not sent at all");
    await panel(p).locator("#imp-file").setInputFiles(PDF);
    await panelSays(p, "Profile.pdf");
    const refusals = [
      [{ ok: false, reason: "not_pdf" }, "That file is not a PDF."],
      [{ ok: false, reason: "file_too_big" }, "That file is too big."],
      [{ ok: false, reason: "too_many_pages" }, "That PDF has too many pages. The most is " + set["profile.import_max_pages"] + " pages."],
      [{ ok: false, reason: "pdf_protected" }, "That PDF is locked with a password. Save it again without a password, then choose it."],
      [{ ok: false, reason: "no_text" }, "Dela AI found no words in that PDF. It may be a scan or a picture."],
      [{ ok: false, reason: "import_daily_limit" }, "You have reached the limit of " + set["profile.import_per_day"] + " imports in 24 hours. Try again later."],
      // A hold that starts while the panel is open: the words used everywhere for a member on hold
      [{ ok: false, reason: "on_hold" }, "Some actions are paused on your account. Contact the Lawfecta Team."],
      [{ ok: false, reason: "profiles_off" }, "Profiles open soon."],
      [{ ok: false, reason: "no_side" }, "Choose your Dela AI workspace first."],
      [{ ok: false, reason: "no_credits_left" }, "You have used this month's included Dela AI actions."],
      [{ ok: false, reason: "ai_failed" }, "Dela AI could not read it this time. Nothing was changed. Try again."],
      [{ ok: false, reason: "import_off" }, "Import from LinkedIn is not open for your account right now."],
      [{ ok: false, reason: "sensitive_data" }, "This looks like sensitive data"],
    ];
    for (const [answer, words] of refusals) {
      answers[FL] = [answer];
      const n = sent.length;
      await read(p).click();
      await panelSays(p, words);
      ok(sent.length === n + 1 && await panel(p).locator("#imp-msg[role=alert]").count() === 1, answer.reason + ": \"" + words + "\"");
    }
    ok(!/tomorrow|today/i.test(await panelText(p)), "no refusal says \"today\" or \"tomorrow\": the limit counts the last 24 hours");
    answers[FL] = [{ ok: false, reason: "no_credits_left" }];
    await read(p).click();
    await panelSays(p, "upgrade your plan");
    ok(await panel(p).locator("#imp-link-plan").count() === 1 && await panel(p).locator("#imp-link-ai").count() === 1, "out of Dela AI actions: the words link to AI settings and to the plan page");
    ok(sent.every((x) => x.path === "/profile/import" && x.type === "application/pdf" && x.query === ""), "the PDF goes to /profile/import as application/pdf, with no flag until the member sets one");
    ok((await body(FL, "freelancer")).headline === undefined || (await body(FL, "freelancer")).headline === "", "no refusal changed the profile");

    // "Use this file anyway"
    answers[FL] = [{ ok: false, reason: "not_linkedin", can_use_anyway: true }, { ok: false, reason: "name_differs", file_person: "Sam Other", profile_person: "Jordan Avery" }, { ok: false, reason: "looks_like_client_info" }, good(FL_DRAFT)];
    await read(p).click();
    await panelSays(p, "This does not look like LinkedIn's PDF.");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-import-2-not-linkedin.png") });
    await panel(p).getByRole("button", { name: "Use this file anyway", exact: true }).click();
    // The name tick
    t = await panelSays(p, "The name in this file is \"Sam Other\". The name on your profile is \"Jordan Avery\".");
    ok(sent[sent.length - 1].query === "?anyway=1", "\"Use this file anyway\" sends the file again with anyway=1");
    let n0 = sent.length;
    await read(p).click();
    await panelSays(p, "Tick \"This is my own LinkedIn profile\" to go on, or choose another file.");
    ok(sent.length === n0, "without the tick, a file in another name is not sent again");
    await panel(p).getByLabel("This is my own LinkedIn profile", { exact: true }).check();
    await read(p).click();
    // Client information: asked in the panel, then sent again with ci=1
    await panelSays(p, "client information");
    ok(sent[sent.length - 1].query === "?mine=1&anyway=1", "the tick sends the file again with mine=1");
    // ---------- 5. A double click sends once; the waiting screen ----------
    n0 = sent.length;
    await panel(p).getByRole("button", { name: "It has no client information", exact: true }).dblclick();
    t = await panelSays(p, "Dela AI is reading your profile. About 20 seconds.");
    ok(t.includes("Nothing is on your profile yet. You review everything on the next screen.") && await read(p).count() === 0, "while Dela AI reads, the panel says so and there is no button to send again");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-import-3-reading.png") });
    t = await panelSays(p, "Review what Dela AI wrote");
    ok(sent.length === n0 + 1 && sent[sent.length - 1].query === "?mine=1&anyway=1&ci=1", "a double click sends once, with ci=1 after the member confirmed there is no client information");

    // ---------- 6. Review: empty boxes ticked, filled boxes show "Now" and are not ticked ----------
    ok(t.includes("Check every word. Dela AI used only what is in your LinkedIn profile. Leave out client names and case details. Untick anything you do not want."), "the review starts with the warning line");
    let tk = await ticks(p);
    ok(Object.keys(tk).join(",") === "headline,summary,experience,education,skills,software,services", "the review has Headline, Summary, Experience, Education, Skills, Tech tools and Services; Category, which had nothing from the file, is not shown");
    ok(tk.headline && tk.experience && tk.education && tk.skills && tk.software && tk.services && tk.summary === false, "empty boxes are ticked; Summary, which the member already wrote, is not");
    const sumSec = await panel(p).locator(".imp-sec[data-sec=summary]").innerText();
    ok(sumSec.includes("You already wrote one") && /Now/i.test(sumSec) && /From LinkedIn/i.test(sumSec) && sumSec.includes("Paralegal with litigation experience. Available part time.") && sumSec.includes(FL_DRAFT.summary), "Summary shows \"Now\" beside \"From LinkedIn\" with \"You already wrote one\"");
    ok((await panel(p).locator(".imp-sec[data-sec=headline]").innerText()).includes("Empty on your profile"), "Headline says \"Empty on your profile\"");
    ok((await panel(p).locator(".imp-sec[data-sec=services]").innerText()).includes("You add the prices"), "Services says \"You add the prices\"");
    ok(t.includes("Dela AI asks:") && t.includes("Which states' courts have you filed in? Do you take rush work?"), "the questions are under \"Dela AI asks:\"");
    ok(t.includes("Nothing is saved until you click \"Save\" on your profile."), "the review names this page's save button: \"Save\"");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-import-4-review.png") });

    // Cancel changes nothing
    await panel(p).getByRole("button", { name: "Cancel", exact: true }).click();
    await p.waitForTimeout(150);
    ok(await panel(p).count() === 0 && await focusId(p) === "pf-import", "\"Cancel\" closes the panel and the keyboard is back on the button");
    ok(await dela(p).locator("[data-pf='headline']").inputValue() === "" && await dela(p).locator("[data-pf='summary']").inputValue() === "Paralegal with litigation experience. Available part time.", "\"Cancel\" changed no box");

    // "Add to my profile" fills only the ticked sections
    answers[FL] = [good(FL_DRAFT)];
    await toUpload(p);
    await read(p).click();
    await panelSays(p, "Review what Dela AI wrote");
    await panel(p).locator("#imp-t-education").uncheck();
    await panel(p).getByRole("button", { name: "Add to my profile", exact: true }).click();
    await waitFor(p, "Added 5 sections from LinkedIn. Check them, then click \"Save\".");
    ok(await panel(p).count() === 0 && await focusId(p) === "pf-imported", "the panel closed and the keyboard is on the note that says what was added (fix of 2026-12-25)");
    ok((await dela(p).locator("#pf-imported").innerText()).includes("Click \"Save\" to put them on your profile.") && (await dela(p).locator("#pf-imported-save").innerText()).trim() === "Save", "the note and its button use this page's own save name: \"Save\"");
    ok(await dela(p).locator("[data-pf='headline']").inputValue() === FL_DRAFT.headline && await dela(p).locator("[data-pf='experience']").inputValue() === FL_DRAFT.experience, "the ticked boxes are filled (Headline, Experience)");
    ok(await dela(p).locator("[data-pf='summary']").inputValue() === "Paralegal with litigation experience. Available part time." && await dela(p).locator("[data-pf='education']").inputValue() === "", "the boxes that were not ticked are as they were (Summary, Education)");
    ok(await dela(p).locator("[data-pf='skills']").inputValue() === "Discovery, Medical record summaries, E-filing", "the skills are in their box");
    let b = await body(FL, "freelancer");
    ok(!b.headline && !(b.skills || []).length && !(b.services || []).length, "nothing is saved by the import itself");
    await dela(p).getByRole("button", { name: "Save", exact: true }).first().click();
    await waitFor(p, "Profile saved", 15000);
    b = await body(FL, "freelancer");
    ok(b.headline === FL_DRAFT.headline && b.summary === "Paralegal with litigation experience. Available part time." && (b.skills || []).length === 3, "the save button saves it: " + b.headline);
    ok((b.services || []).length === 2 && b.services.every((v) => v.price_from_cents == null && v.price_to_cents == null), "the services are saved with no price");
    await s.ctx.close();

    // Paste the text instead
    s = await open(browser, FL); p = s.page;
    await waitFor(p, "Import from LinkedIn");
    await dela(p).locator("#pf-import").click();
    await panel(p).getByRole("button", { name: "On a phone? Paste the text instead", exact: true }).click();
    await panelSays(p, "The text of your LinkedIn profile");
    ok((await panelText(p)).includes("Dela AI reads the text and does not keep it."), "the paste step says the text is not kept");
    answers[FL] = [{ ok: false, reason: "tell_us_more" }];
    await panel(p).locator("#imp-text").fill("Paralegal.");
    n0 = sent.length;
    await read(p).click();
    await panelSays(p, "That is too short to write a profile from. Paste more of your LinkedIn profile: your About, experience, education and skills.");
    ok(sent.length === n0 + 1 && sent[sent.length - 1].path === "/profile/import-text" && sent[sent.length - 1].body.text === "Paralegal." && sent[sent.length - 1].body.mine === false, "pasted text goes to /profile/import-text");
    // Fix (Stacey's check of 2026-12-21): pasted text is called text, never a file, and the review shows **bold** as bold
    answers[FL] = [Object.assign(good(Object.assign({}, FL_DRAFT, { headline: "Litigation paralegal, pasted", experience: "**Freelance Paralegal**, self-employed, 2021 to now\nDiscovery and trial binders." })), { linkedin: false, source: "text" })];
    await panel(p).locator("#imp-text").fill("Jordan Avery. Freelance Paralegal, self-employed, 2021 to now. Discovery and trial binders for small firms.");
    await read(p).click();
    t = await panelSays(p, "Review what Dela AI wrote");
    ok(t.includes("Check every word. Dela AI used only what is in the text you pasted. Leave out client names and case details. Untick anything you do not want.") && !/your file/i.test(t), "after pasting, the review says \"the text you pasted\" and never \"your file\"");
    const expSec = panel(p).locator("[data-sec='experience']");
    ok(!(await expSec.innerText()).includes("**") && (await expSec.locator("strong, b").allInnerTexts()).some((x) => x.trim() === "Freelance Paralegal"), "the review shows the role in bold, with no asterisks");
    await panel(p).locator("#imp-t-experience").check(); await panel(p).locator("#imp-t-headline").check();
    const sumNow = panel(p).locator("[data-sec='summary'] .imp-two");
    ok(await sumNow.count() === 0 || /From your text/i.test(await sumNow.innerText()), "the column beside \"Now\" reads \"From your text\"");
    await p.keyboard.press("Escape");
    await s.ctx.close();

    // ---------- 7. The layout with the Profile menu ----------
    await sql("update feature_switches set state = 'everyone' where key in ('profile_menu', 'profile_header', 'profile_tabs', 'skills_layout'); select 1");
    s = await open(browser, FL); p = s.page;
    await waitFor(p, "Import from LinkedIn");
    ok(await dela(p).locator("#pf-sec-basics .pf-sec-h #pf-import").count() === 1 && await dela(p).locator("#pf-fill").count() === 0, "with the Profile menu the button sits in the \"Basics\" heading, and \"Fill from listing\" is gone");
    answers[FL] = [good(Object.assign({}, FL_DRAFT, { headline: "Litigation paralegal for plaintiff firms" }))];
    await toUpload(p);
    await read(p).click();
    t = await panelSays(p, "Review what Dela AI wrote");
    ok(t.includes("Nothing is saved until you click \"Save changes\" on your profile."), "here the review names \"Save changes\"");
    tk = await ticks(p);
    ok(tk.headline === false && Object.keys(tk).indexOf("skills") < 0, "a headline that is already there is not ticked, and a section that would not change (Skills) is not shown");
    await panel(p).locator("#imp-t-headline").check();
    for (const k of Object.keys(tk)) if (k !== "headline") await panel(p).locator("#imp-t-" + k).uncheck();
    await panel(p).getByRole("button", { name: "Add to my profile", exact: true }).click();
    await waitFor(p, "Added 1 section from LinkedIn. Check it, then click \"Save changes\".");
    ok((await body(FL, "freelancer")).headline === FL_DRAFT.headline, "and nothing is saved until \"Save changes\"");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-import-5-menu-layout.png") });
    await s.ctx.close();

    // ---------- 7b. Fix (Stacey 2026-12-25): an import on a profile that already has text "didn't change anything" ----------
    // Her second test freelancer had a headline, a summary and experience. The review left those three unticked without
    // saying why, "Add to my profile" left the page on Basics (which looked the same), and the four added sections were
    // never saved. Now the review says which sections are not ticked and why, the page opens on the first added section
    // under a note that stays, the note has its own "Save changes", and leaving the page asks first.
    await sql(`insert into people (bd_member_id, display_name, email) values (${HAS}, 'Casey Filled', 'casey141@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${HAS}), 'freelancer', 'fl_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (${HAS}, 'access') on conflict do nothing;
      select dela_profile_save((select id from people where bd_member_id = ${HAS}), '{"side":"freelancer","body":{"first_name":"Casey","last_name":"Filled","headline":"Virtual assistant for law firms","summary":"I help small law firms with admin work.","experience":"Two years of admin support for a solo attorney."},"missing":[],"version":0}'::jsonb); select 1`);
    s = await open(browser, HAS); p = s.page;
    await waitFor(p, "Import from LinkedIn");
    answers[HAS] = [good(FL_DRAFT)];
    const leaveAsks = () => p.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
    ok(await leaveAsks() === false, "before an import, leaving the page asks nothing");
    await toUpload(p);
    await read(p).click();
    await panelSays(p, "Review what Dela AI wrote");
    tk = await ticks(p);
    ok(tk.headline === false && tk.summary === false && tk.experience === false && tk.education === true && tk.skills === true && tk.software === true && tk.services === true, "the three sections that have text are not ticked; the four empty ones are");
    t = await panel(p).locator("#imp-held").innerText();
    ok(t.includes("Headline, Summary and Experience already have text on your profile, so they are not ticked. Tick a section to replace what is there with what Dela AI wrote."), "the review says which sections are not ticked, and why");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-import-7-held.png") });
    await panel(p).getByRole("button", { name: "Add to my profile", exact: true }).click();
    await waitFor(p, "From LinkedIn, not saved yet: Education, Skills, Tech tools and Services. They are in the form below. Click \"Save changes\" to put them on your profile.");
    t = await dela(p).locator("#pf-imported").innerText();
    ok(t.includes("Not changed: Headline, Summary and Experience. They were not ticked. To change them, click \"Import from LinkedIn\" again and tick them."), "the note names the sections that were left as they were");
    ok(await focusId(p) === "pf-imported", "the keyboard is on the note");
    ok(await dela(p).locator("#pf-go-experience[aria-current]").count() === 1 && await dela(p).locator("#pf-go-basics[aria-current]").count() === 0 && await dela(p).locator("#pf-sec-experience").isVisible(), "the page opens on \"Experience\", which holds the first added section (Education), not on \"Basics\"");
    ok((await dela(p).locator("[data-pf='education']").inputValue()).includes("Westfield Community College"), "the Education box holds the text from LinkedIn");
    ok(await leaveAsks() === true, "leaving the page now asks first: the added sections are not saved");
    ok(await gone(p, "Added 4 sections from LinkedIn. Check them"), "the short message goes away by itself");
    ok(await dela(p).locator("#pf-imported").isVisible(), "the note is still there after the short message has gone");
    b = await body(HAS, "freelancer");
    ok(!b.education && !(b.skills || []).length, "nothing is saved yet");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-import-8-not-saved-note.png") });
    await dela(p).locator("#pf-imported-save").click();
    await waitFor(p, "Profile saved");
    b = await body(HAS, "freelancer");
    ok(b.education === FL_DRAFT.education && (b.skills || []).length === 3 && (b.software || []).length === 2 && (b.services || []).length === 2, "the note's \"Save changes\" saved Education, Skills, Tech tools and Services");
    ok(b.headline === "Virtual assistant for law firms" && b.summary === "I help small law firms with admin work.", "the headline and the summary the member wrote are kept");
    await dela(p).locator("#pf-imported").waitFor({ state: "detached", timeout: 15000 });
    ok(await dela(p).locator("#pf-imported").count() === 0 && await leaveAsks() === false, "after the save the note is gone and leaving asks nothing");
    // "Tick all sections" ticks the ones that have text too
    answers[HAS] = [good(Object.assign({}, FL_DRAFT, { headline: "Freelance litigation paralegal, 9 years", education: "" }))];
    await toUpload(p);
    await read(p).click();
    await panelSays(p, "Review what Dela AI wrote");
    tk = await ticks(p);
    ok(tk.headline === false && tk.summary === false && tk.experience === false, "on a second import the sections with text start unticked again");
    await panel(p).getByRole("button", { name: "Tick all sections", exact: true }).click();
    tk = await ticks(p);
    ok(Object.keys(tk).length >= 3 && Object.keys(tk).every((k) => tk[k]), "\"Tick all sections\" ticks every section");
    await panel(p).getByRole("button", { name: "Add to my profile", exact: true }).click();
    await waitFor(p, "From LinkedIn, not saved yet: Headline, Summary, Experience and Services.");
    ok(await dela(p).locator("#pf-imported-left").count() === 0 && await dela(p).locator("#pf-go-basics[aria-current]").count() === 1, "with everything ticked nothing is listed as not changed, and the page opens on \"Basics\"");
    ok(await dela(p).locator("[data-pf='headline']").inputValue() === "Freelance litigation paralegal, 9 years", "the headline box holds the LinkedIn headline");
    await s.ctx.close();
    await sql("update feature_switches set state = 'off' where key in ('profile_menu', 'profile_header', 'profile_tabs', 'skills_layout'); select 1");

    // ---------- 7c. AI review 160: the older layout, a save that fails from the note, and a double click ----------
    const HAS_SAVED = await body(HAS, "freelancer");
    s = await open(browser, HAS); p = s.page;
    await waitFor(p, "Import from LinkedIn");
    const asks = () => p.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
    let saves = 0;
    p.on("request", (rq) => { if (rq.method() === "POST" && new URL(rq.url()).pathname.endsWith("/api/profile/save")) saves++; });
    // Only the summary differs from what is saved, so Summary is the one section and the first one added
    const onlySummary = Object.assign({}, FL_DRAFT, { headline: HAS_SAVED.headline, summary: "I take discovery and trial binders off an attorney's desk, for plaintiff firms.", experience: HAS_SAVED.experience, education: HAS_SAVED.education, skills: HAS_SAVED.skills, software: HAS_SAVED.software, services: [] });
    answers[HAS] = [good(onlySummary)];
    await toUpload(p);
    await read(p).click();
    await panelSays(p, "Review what Dela AI wrote");
    tk = await ticks(p);
    ok(Object.keys(tk).join(",") === "summary" && tk.summary === false, "the review has Summary alone, not ticked");
    ok((await panel(p).locator("#imp-held").innerText()).includes("Summary already has text on your profile, so it is not ticked."), "one section: the note says \"has\" and \"it\"");
    await panel(p).locator("#imp-t-summary").check();
    await panel(p).getByRole("button", { name: "Add to my profile", exact: true }).click();
    await waitFor(p, "From LinkedIn, not saved yet: Summary. It is in the form below.");
    let part = await openPart(p);
    ok(part === "summary" && await boxInPart(p, "[data-pf='summary']", part), "older layout: the page opens on \"Summary\", the part that holds the Summary box");
    // A save that fails: the profile was changed somewhere else since the page was read
    await sql(`update member_profiles set version = version + 1 where person_id = (select id from people where bd_member_id = ${HAS}) and side = 'freelancer'; select 1`);
    await dela(p).locator("#pf-imported-save").click();
    await p.waitForFunction(() => { const m = document.querySelector(".dela-host").shadowRoot.querySelector("#pf-imported-msg"); return !!m && m.textContent.trim() !== "" && m.textContent.trim() !== "Saving..."; }, null, { timeout: 15000 });
    t = (await dela(p).locator("#pf-imported-msg").innerText()).trim();
    ok(t.length > 10 && !/saved/i.test(t), "a save that fails says why beside the note's button: " + t);
    ok(await dela(p).locator("#pf-imported").isVisible() && await asks() === true, "after the failed save the note stays and leaving still asks first");
    ok((await body(HAS, "freelancer")).summary === HAS_SAVED.summary, "and the saved summary is as it was");
    ok(await dela(p).locator("#pf-imported-save").isEnabled(), "the note's button can be clicked again");
    await s.ctx.close();
    // A double click on the note's button saves once
    s = await open(browser, HAS); p = s.page;
    await waitFor(p, "Import from LinkedIn");
    saves = 0;
    p.on("request", (rq) => { if (rq.method() === "POST" && new URL(rq.url()).pathname.endsWith("/api/profile/save")) saves++; });
    answers[HAS] = [good(onlySummary)];
    await toUpload(p);
    await read(p).click();
    await panelSays(p, "Review what Dela AI wrote");
    await panel(p).locator("#imp-t-summary").check();
    await panel(p).getByRole("button", { name: "Add to my profile", exact: true }).click();
    await waitFor(p, "From LinkedIn, not saved yet: Summary.");
    await dela(p).locator("#pf-imported-save").dblclick();
    await waitFor(p, "Profile saved", 15000);
    await dela(p).locator("#pf-imported").waitFor({ state: "detached", timeout: 15000 });
    ok(saves === 1, "a double click on the note's button sends one save (sent " + saves + ")");
    ok((await body(HAS, "freelancer")).summary === onlySummary.summary, "and the summary is saved");
    t = await text(p);
    ok(!/changed somewhere else|try again/i.test(t), "no error follows the double click");
    await s.ctx.close();

    // ---------- 8. The attorney's side ----------
    s = await open(browser, ATT); p = s.page;
    await attForm(p);
    ok(await dela(p).getByRole("button", { name: "Import from LinkedIn", exact: true }).count() === 1 && await dela(p).locator("#pf-fill").count() === 0, "switch on, attorney: \"Import from LinkedIn\" is there and \"Fill from my Lawfecta listing\" is gone");
    const areas = await p.evaluate(() => [].slice.call(document.querySelector(".dela-host").shadowRoot.querySelectorAll("#prof-areas button[aria-pressed]")).map((x) => x.textContent));
    ok(areas.length > 1, "the attorney's form lists Lawfecta's practice areas");
    answers[ATT] = [good(Object.assign({}, ATT_DRAFT, { practice_areas: [areas[0], "A practice area Lawfecta does not have"] }))];
    await dela(p).locator("#pf-import").click();
    await panelSays(p, "LinkedIn makes a PDF of your own profile.");
    ok((await panel(p).locator("#imp-open").getAttribute("href")) === "https://www.linkedin.com/in/", "with no saved address, \"Open my LinkedIn profile\" opens LinkedIn's own profile page");
    await panel(p).getByRole("button", { name: "I have the PDF", exact: true }).click();
    await panelSays(p, "Drop the PDF here");
    await panel(p).locator("#imp-file").setInputFiles(PDF);
    await panelSays(p, "Profile.pdf");
    await read(p).click();
    t = await panelSays(p, "Review what Dela AI wrote");
    tk = await ticks(p);
    ok(Object.keys(tk).join(",") === "headline,summary,experience,education,practice_areas,software,firm", "the attorney review has Headline, Summary, Experience, Education, Practice areas, Tech tools and Firm");
    ok(Object.keys(tk).every((k) => tk[k]), "every section is ticked on an empty attorney profile");
    ok(await panel(p).locator("#imp-held").count() === 0 && await panel(p).locator("#imp-all").count() === 0, "with nothing left unticked there is no \"not ticked\" note and no \"Tick all sections\" (AI review 160)");
    ok(t.includes("Not filled from LinkedIn: your license, bar number and the states you are licensed in. The Lawfecta Team verifies those with the state bar."), "the note says what is never filled from LinkedIn");
    const secs = (await panel(p).locator(".imp-sec").allInnerTexts()).join("\n");
    ok(!secs.includes("CO-12345") && !secs.includes("Colorado 12345") && !/licen|bar number|jurisdiction/i.test(secs), "no section shows a license, a bar number or a state");
    const pa = await panel(p).locator(".imp-sec[data-sec=practice_areas]").innerText();
    ok(pa.includes("From Lawfecta's list") && pa.includes(areas[0]) && !pa.includes("A practice area Lawfecta does not have"), "practice areas come only from Lawfecta's list");
    ok((await panel(p).locator(".imp-sec[data-sec=firm]").innerText()).includes("Firm name: Morgan Reyes Law") && secs.includes("Your role at the firm: Founding Attorney"), "Firm offers the firm name and \"Your role at the firm\" for the empty boxes");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-import-6-attorney.png") });
    await panel(p).getByRole("button", { name: "Add to my profile", exact: true }).click();
    await waitFor(p, "Added 7 sections from LinkedIn. Check them, then click \"");
    ok(await dela(p).locator("[data-pf='firm_name']").inputValue() === "Morgan Reyes Law" && await dela(p).locator("[data-pf='firm_role']").inputValue() === "Founding Attorney", "the firm boxes are filled");
    ok(await dela(p).locator("[data-pf='jurisdictions']").inputValue() === "", "\"Where you are licensed or practice\" is not filled");
    b = await body(ATT, "attorney");
    ok(!b.headline && !b.firm_name && !(b.jurisdictions || []).length, "nothing is saved on the attorney's side by the import itself");
    ok(sent.filter((x) => x.uid === ATT).length === 1, "the attorney's import went once");
    // AI review 160: the attorney's note, and the part of the form that opens
    t = await dela(p).locator("#pf-imported").innerText();
    ok(t.includes("From LinkedIn, not saved yet: Headline, Summary, Experience, Education, Practice areas, Tech tools and Firm.") && await dela(p).locator("#pf-imported-left").count() === 0, "attorney: the note names the seven added sections and nothing as not changed");
    part = await openPart(p);
    ok(part === "basics" && await boxInPart(p, "[data-pf='headline']", part), "attorney: the page opens on \"Basics\", which holds the headline");
    // With the firm boxes filled, a second import does not offer Firm
    answers[ATT] = [good(Object.assign({}, ATT_DRAFT, { firm_name: "Another Firm", firm_role: "Partner" }))];
    await toUpload(p);
    await read(p).click();
    await panelSays(p, "Review what Dela AI wrote");
    ok(Object.keys(await ticks(p)).indexOf("firm") < 0, "Firm is offered only when those boxes are empty");
    await p.keyboard.press("Escape");
    await s.ctx.close();
    // AI review 160: when Practice areas, or Firm, is the first section added, the page opens on the part that holds it
    s = await open(browser, ATT); p = s.page;
    await attForm(p);
    answers[ATT] = [good({ headline: "", summary: "", experience: "", education: "", software: [], practice_areas: [areas[0]], firm_name: "", firm_role: "" })];
    await toUpload(p);
    await read(p).click();
    await panelSays(p, "Review what Dela AI wrote");
    ok(Object.keys(await ticks(p)).join(",") === "practice_areas", "the review has Practice areas alone");
    await panel(p).getByRole("button", { name: "Add to my profile", exact: true }).click();
    await waitFor(p, "From LinkedIn, not saved yet: Practice areas. It is in the form below.");
    part = await openPart(p);
    ok(part !== "" && await boxInPart(p, "#prof-areas", part), "attorney: the page opens on the part that holds the practice areas (" + part + ")");
    await s.ctx.close();
    s = await open(browser, ATT); p = s.page;
    await attForm(p);
    answers[ATT] = [good({ headline: "", summary: "", experience: "", education: "", software: [], practice_areas: [], firm_name: "Morgan Reyes Law", firm_role: "Founding Attorney" })];
    await toUpload(p);
    await read(p).click();
    await panelSays(p, "Review what Dela AI wrote");
    ok(Object.keys(await ticks(p)).join(",") === "firm", "the review has Firm alone");
    await panel(p).getByRole("button", { name: "Add to my profile", exact: true }).click();
    await waitFor(p, "From LinkedIn, not saved yet: Firm. It is in the form below.");
    part = await openPart(p);
    ok(part !== "" && await boxInPart(p, "[data-pf='firm_name']", part), "attorney: the page opens on the part that holds the firm name (" + part + ")");
    await s.ctx.close();

    // ---------- 8b. A member who may not import has neither button (AI review 129) ----------
    // On hold, for real: GET /profile says settings.import.on false
    await sql(`insert into holds (scope_type, scope_id, rule, reason, severity) values ('person', (select id from people where bd_member_id = ${HELD})::text, 'test_hold', 'step 141 browser test', 'high'); select 1`);
    s = await open(browser, HELD); p = s.page;
    await dela(p).locator("[data-pf='headline']").waitFor({ timeout: 15000 });
    ok(!!got[HELD] && !!got[HELD].settings && got[HELD].settings.import.on === false && got[HELD].settings.import.per_day > 0, "for a member on hold, GET /profile itself says settings.import.on is false");
    ok(await dela(p).locator("#pf-import").count() === 0 && await dela(p).locator("#pf-fill").count() === 0, "a freelancer on hold: no \"Import from LinkedIn\" and no \"Fill from my Lawfecta listing\" on the Profile page");
    t = await text(p);
    ok(!t.includes("Import from LinkedIn") && !t.includes("Fill from") && !t.includes("Dela AI fills your profile from the PDF"), "and no words about either button are on the page");
    await s.ctx.close();
    // The layout with the Profile menu
    await sql("update feature_switches set state = 'everyone' where key in ('profile_menu', 'profile_header', 'profile_tabs', 'skills_layout'); select 1");
    s = await open(browser, HELD); p = s.page;
    await dela(p).locator("#pf-sec-basics .pf-sec-h").waitFor({ timeout: 15000 });
    ok(await dela(p).locator("#pf-import").count() === 0 && await dela(p).locator("#pf-fill").count() === 0 && await dela(p).locator("#pf-import-note, #pf-fill-note").count() === 0, "on hold, with the Profile menu: the \"Basics\" heading has neither button and no hint for one");
    await s.ctx.close();
    // The same when GET /profile says settings.import.on is false, on both sides and in both layouts
    s = await open(browser, FL, null, true); p = s.page;
    await dela(p).locator("#pf-sec-basics .pf-sec-h").waitFor({ timeout: 15000 });
    ok(await dela(p).locator("#pf-import").count() === 0 && await dela(p).locator("#pf-fill").count() === 0, "settings.import.on false, freelancer, with the Profile menu: neither button");
    await s.ctx.close();
    s = await open(browser, ATT, null, true); p = s.page;
    await attForm(p);
    await dela(p).locator("#pf-sec-basics .pf-sec-h").waitFor({ timeout: 15000 });
    ok(await dela(p).locator("#pf-import").count() === 0 && await dela(p).locator("#pf-fill").count() === 0, "settings.import.on false, attorney, with the Profile menu: neither button");
    await s.ctx.close();
    await sql("update feature_switches set state = 'off' where key in ('profile_menu', 'profile_header', 'profile_tabs', 'skills_layout'); select 1");
    s = await open(browser, FL, null, true); p = s.page;
    await dela(p).locator("[data-pf='headline']").waitFor({ timeout: 15000 });
    ok(await dela(p).locator("#pf-import").count() === 0 && await dela(p).locator("#pf-fill").count() === 0 && !(await text(p)).includes("Import from LinkedIn"), "settings.import.on false, freelancer: neither button");
    await s.ctx.close();
    s = await open(browser, ATT, null, true); p = s.page;
    await dela(p).getByRole("tab", { name: "Profile", exact: true }).click().catch(() => null);
    await dela(p).locator("[data-pf='headline']").waitFor({ timeout: 15000 });
    ok(await dela(p).locator("#pf-import").count() === 0 && await dela(p).locator("#pf-fill").count() === 0, "settings.import.on false, attorney: neither button");
    await s.ctx.close();
    // The same members still have the button when they may import
    s = await open(browser, FL); p = s.page;
    await waitFor(p, "Import from LinkedIn");
    ok(await dela(p).locator("#pf-import").count() === 1, "and a freelancer who may import still has \"Import from LinkedIn\"");
    await s.ctx.close();

    // ---------- 9. "Get started", screen 1 (freelancers) ----------
    await sql("update feature_switches set state = 'everyone' where key in ('guided_onboarding', 'new_layout'); select 1");
    // A member who may not import: screen 1 is as it was before the import
    s = await open(browser, NEW, "&tab=start", true); p = s.page;
    t = await waitFor(p, "Tell Dela AI about your work");
    ok(await dela(p).locator("#st-import").count() === 0 && !t.includes("Import from LinkedIn") && !t.includes("or write it here") && t.includes("Paste your LinkedIn About or your resume, or write a few lines."), "\"Get started\" for a member who may not import: no \"Import from LinkedIn\", and the old line about pasting");
    await s.ctx.close();
    // The member moves on while Dela AI reads: the answer changes nothing on the next screen
    s = await open(browser, NEW, "&tab=start"); p = s.page;
    await waitFor(p, "Tell Dela AI about your work");
    answers[NEW] = [good(FL_DRAFT)]; slow[NEW] = 3000;
    await toUpload(p, "#st-import");
    ok(await panel(p).locator("#imp-replaces").count() === 0, "a member with an empty profile is not told that importing replaces text");
    let nSent = sent.length;
    await read(p).click();
    await panelSays(p, "Dela AI is reading your profile. About 20 seconds.");
    const skip = dela(p).locator("#st-skip-draft");
    ok((await skip.innerText()).trim() === "Skip this and fill in each screen myself", "screen 1 has the link \"Skip this and fill in each screen myself\"");
    // The panel covers the page, so the link is clicked from the page's own code, as a script or a slow device could
    await skip.evaluate((el) => el.click());
    await dela(p).locator("#st-headline").waitFor({ timeout: 15000 });
    ok(await dela(p).locator("#st-headline").inputValue() === "", "the member is on screen 2 with an empty headline while Dela AI still reads");
    await dela(p).locator("#st-headline").fill("My own headline");
    await panel(p).waitFor({ state: "detached", timeout: 15000 });
    await p.waitForTimeout(400);
    ok(sent.length === nSent + 1 && await dela(p).locator("#st-headline").inputValue() === "My own headline" && !(await text(p)).includes(FL_DRAFT.summary), "the answer arrived after the member moved on: screen 2 is unchanged (the headline they typed is still there, nothing from the file)");
    await s.ctx.close();
    // The same when the member closes the panel while it reads and then skips
    await sql("delete from start_progress where person_id = (select id from people where bd_member_id = " + NEW + "); select 1");
    s = await open(browser, NEW, "&tab=start"); p = s.page;
    await waitFor(p, "Tell Dela AI about your work");
    await toUpload(p, "#st-import");
    nSent = sent.length;
    await read(p).click();
    await panelSays(p, "Dela AI is reading your profile. About 20 seconds.");
    await panel(p).locator("#imp-x").click();
    await dela(p).getByRole("button", { name: "Skip this and fill in each screen myself", exact: true }).click();
    await dela(p).locator("#st-headline").waitFor({ timeout: 15000 });
    const was = await dela(p).locator("#st-headline").inputValue();
    await p.waitForTimeout(3600);
    const now = await dela(p).locator("#st-headline").inputValue();
    ok(sent.length === nSent + 1 && await panel(p).count() === 0, "closing the panel while Dela AI reads, then skipping: the file went once and the panel stays closed");
    ok(now === was && now !== FL_DRAFT.headline && !(await text(p)).includes(FL_DRAFT.summary), "and screen 2 is unchanged when the answer arrives (headline: \"" + now + "\")");
    await s.ctx.close();
    slow[NEW] = 0;
    await sql("delete from start_progress where person_id = (select id from people where bd_member_id = " + NEW + "); select 1");
    s = await open(browser, NEW, "&tab=start"); p = s.page;
    t = await waitFor(p, "Tell Dela AI about your work");
    ok(t.includes("Import your LinkedIn profile, or write a few lines. Dela AI writes your profile from it.") && t.includes("or write it here"), "screen 1 says to import the LinkedIn profile or write a few lines");
    ok(await dela(p).locator("#st-import").count() === 1 && (await dela(p).locator("#st-import").innerText()).trim() === "Import from LinkedIn", "\"Import from LinkedIn\" is above the notes box");
    answers[NEW] = [good(FL_DRAFT)];
    await toUpload(p, "#st-import");
    ok((await panel(p).locator(".imp-steps li").count()) === 2, "here the panel has two steps: the next screens are the review");
    await read(p).click();
    t = await waitFor(p, "What you do", 15000);
    await panel(p).waitFor({ state: "detached", timeout: 15000 });
    await dela(p).locator("#st-headline").waitFor({ timeout: 15000 });
    ok(await panel(p).count() === 0 && await dela(p).locator("#st-headline").inputValue() === FL_DRAFT.headline, "the file drafts screen 2: the headline is \"" + FL_DRAFT.headline + "\"");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-import-7-get-started.png") });
    await s.ctx.close();
    // A member whose profile already has a headline is told that importing replaces it
    await sql(`delete from start_progress where person_id = (select id from people where bd_member_id = ${NEW});
      select dela_profile_save((select id from people where bd_member_id = ${NEW}), jsonb_build_object('side', 'freelancer', 'missing', '[]'::jsonb,
        'version', coalesce((select mp.version from member_profiles mp join people pe on pe.id = mp.person_id where pe.bd_member_id = ${NEW} and mp.side = 'freelancer'), 0),
        'body', coalesce((select mp.body from member_profiles mp join people pe on pe.id = mp.person_id where pe.bd_member_id = ${NEW} and mp.side = 'freelancer'), '{}'::jsonb) || '{"first_name":"Nia","last_name":"Newcomer","headline":"Paralegal for family law firms"}'::jsonb)); select 1`);
    ok((await body(NEW, "freelancer")).headline === "Paralegal for family law firms", "the new member now has a saved headline");
    s = await open(browser, NEW, "&tab=start"); p = s.page;
    await waitFor(p, "Tell Dela AI about your work");
    await toUpload(p, "#st-import");
    t = await panelText(p);
    ok(t.includes("Your profile already has text. Importing replaces the headline, summary, experience, tools and services on the next screens.") && await panel(p).locator("#imp-replaces").count() === 1, "\"Get started\" with a headline already there: the upload step says importing replaces the text on the next screens");
    await p.keyboard.press("Escape");
    await s.ctx.close();
    // Attorneys' "Get started" has no import button
    s = await open(browser, ATT, "&tab=start"); p = s.page;
    await text(p);
    ok(await dela(p).locator("#st-import").count() === 0, "the attorney's \"Get started\" has no \"Import from LinkedIn\"");
    await s.ctx.close();
    // Switch off again: screen 1 is as before
    await sql("update feature_switches set state = 'off' where key = 'linkedin_import'; delete from start_progress where person_id = (select id from people where bd_member_id = " + NEW + "); select 1");
    s = await open(browser, NEW, "&tab=start"); p = s.page;
    await text(p);
    ok(await dela(p).locator("#st-import").count() === 0, "with the switch off, \"Get started\" has no \"Import from LinkedIn\"");
    await s.ctx.close();

    console.log("\n" + passed + " checks passed");
  } finally {
    if (before) await sql(Object.keys(before).map((k) => `update feature_switches set state = '${before[k]}' where key = '${k}'`).join("; ") + "; select 1").catch(() => null);
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
