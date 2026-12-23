// Step 96b: the guided path for a new attorney (docs/briefs/step-96b-attorney-path.md). Five screens: the firm, the
// practice, the tools the firm runs on, one task off the desk, and the first document. With the switch at "Lawfecta
// Team" only the listed test accounts and the Team get it. On it: DELA drafts the firm from a few sentences; practice
// areas and states are tags and are the same in the firm profile for documents; tools are tapped, searched, or pasted
// as a website (an address inside a private network is refused); leaving and coming back opens the same screen; the
// first document is written with the firm's tools; "Find someone to do this" opens it with Delegate. The bar license is
// asked in place at "Send message" (a test account passes at once and the conversation opens) and at "Post the gig"
// (a real license waits for the Team: the gig is "Ready to go live" and goes live by itself once it is verified).
// Also: Home's card for an attorney with a complete profile, a skipped screen named on Home, a freelancer never sees the
// attorney's path, the accessibility rules on every screen, and the attorney counts in the admin area.
//   node tests/pw/start-attorney-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(__dirname, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
let popups = 0;
async function open(browser, uid, query, widget) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: "America/Chicago" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => { popups++; d.accept(); });
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); const f = u.pathname.split("@")[1].split("/").slice(1).join("/"); route.fulfill({ path: path.join(ROOT, f), contentType: f.endsWith(".png") ? "image/png" : "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget || "DELA-App"}?uid=${uid}&plan=${query || ""}`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(200);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2500));
}
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const val = (p, sel) => sr(p, "const e = r.querySelector(a); return e ? e.value : null", sel);
const focusId = (p) => sr(p, "return r.activeElement ? r.activeElement.id : ''");
const pressed = (p, sel) => sr(p, "const e = r.querySelector(a); return e ? e.getAttribute('aria-pressed') : null", sel);
const tags = (p, id) => sr(p, "return [...r.querySelectorAll('#' + a + ' .st-tag > span:first-child')].map((x) => x.textContent)", id);
const saved = async (p) => { const end = Date.now() + 8000; let s = ""; while (Date.now() < end) { s = await sr(p, "const e = r.querySelector('#st-saved'); return e ? e.textContent : ''"); if (s.indexOf("Saved ") === 0) return s; await p.waitForTimeout(150); } throw new Error("FAILED: the page never said Saved. It says: " + s); };
const person = (bd) => `(select id from people where bd_member_id = ${bd})`;
async function makeMember(bd, side, plan, name) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side(${person(bd)}, '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const axe = async (page, what, within) => {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
  const v = await page.evaluate(async (w) => {
    const r = await window.axe.run({ include: [[".dela-host", w]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return r.violations.map((x) => x.id + " (" + x.impact + "): " + x.nodes.slice(0, 3).map((n) => n.target.join(" ") + " [" + (n.failureSummary || "").split("\n").slice(1, 3).join("; ").slice(0, 160) + "]").join(" || "));
  }, within || "#start");
  ok(v.length === 0, "accessibility rules pass on " + what + (v.length ? ": " + v.join(" ### ") : ""));
};
const A = 5971, B = 5972, FLX = 5973, OWNER = 5974, OLD = 5975;
const KEYS = "'profiles', 'ai_generation', 'new_layout', 'attorney_verification', 'freelancer_verification', 'flex_gigs', 'guided_onboarding', 'document_standard', 'playbook_library', 'talent_search', 'gig_chat', 'library_workspace', 'document_editor_v2', 'gen_progress'";
const NOTES = "We are a family law firm of three attorneys in Austin, Texas. We handle divorce and custody in Texas state courts. We use Clio, LawPay and CaseTool Pro.";
const gigFor = async (bd, title, req) => (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
  select dela_side_org(${person(bd)}, 'attorney'), ${person(bd)}, pb.id, 1, '${title}', '{"title": "${title}", "task": "Answer each new inquiry the same day.", "outcome": "Every inquiry logged", "steps": ["Log it", "Reply"]}', 50000, 80000, '${req}'
  from playbooks pb where pb.org_id = dela_side_org(${person(bd)}, 'attorney') order by pb.created_at limit 1 returning id`))[0].id;

(async () => {
  const browser = await chromium.launch();
  let s, p, t, before = null;
  try {
    before = (await sql(`select jsonb_object_agg(key, state) sw from feature_switches where key in (${KEYS})`))[0].sw;
    await sql(`update feature_switches set state = 'everyone' where key in (${KEYS}); update feature_switches set state = 'staff' where key = 'guided_onboarding'; select 1`);
    await makeMember(A, "attorney", "att_plus", "Rosa Rivera");
    await makeMember(B, "attorney", "att_plus", "Ben Becker");
    await makeMember(FLX, "freelancer", "fl_plus", "Fiona Fit");
    await makeMember(OWNER, "attorney", "att_free", "Olive Owner");
    await makeMember(OLD, "attorney", "att_plus", "Otto Older");
    await sql(`insert into staff_roles (person_id, role) select ${person(OWNER)}, 'owner' where not exists (select 1 from staff_roles where person_id = ${person(OWNER)} and role = 'owner' and revoked_at is null); select 1`);
    await sql(`delete from start_progress where person_id in (${person(A)}, ${person(B)}, ${person(OLD)}); select 1`);
    // A is a listed test account (step 95): their license passes as it is sent
    await sql(`select dela_test_member_set('m${A}@test.invalid', 'att_plus', 1, 'attorney path test'); select 1`);
    // A freelancer attorneys can write to (profile complete, LinkedIn checked, available)
    await sql(`select dela_profile_save(${person(FLX)}, jsonb_build_object('side', 'freelancer', 'body', '{"first_name": "Fiona", "last_name": "Fit", "headline": "Intake specialist for family law firms", "practice_areas": ["Family law"]}'::jsonb, 'missing', '[]'::jsonb, 'version', coalesce((select version from member_profiles where person_id = ${person(FLX)} and side = 'freelancer'), 0)));
      select dela_linkedin_submit(${person(FLX)}, 'https://www.linkedin.com/in/fiona-fit-5973') where not exists (select 1 from linkedin_checks where person_id = ${person(FLX)});
      update linkedin_checks set status = 'verified', decided_at = now() where person_id = ${person(FLX)};
      select dela_profile_availability(${person(FLX)}, 'available'); select dela_profile_refresh(${person(FLX)}, 'freelancer'); select 1`);
    // An attorney whose profile is already complete (like the site's test attorney)
    await sql(`select dela_profile_save(${person(OLD)}, jsonb_build_object('side', 'attorney', 'body', '{"first_name": "Otto", "last_name": "Older", "firm_name": "Older Law", "practice_areas": ["Tax"], "jurisdictions": ["CA"], "city": "Fresno", "state": "CA"}'::jsonb, 'missing', '[]'::jsonb, 'version', coalesce((select version from member_profiles where person_id = ${person(OLD)} and side = 'attorney'), 0))); select 1`);

    // ---------- At "Lawfecta Team": a test account gets the path, another attorney does not ----------
    s = await open(browser, B, "&tab=home"); p = s.page;
    t = await waitFor(p, "Complete your profile");
    ok(!t.includes("Tell Dela AI about your firm") && (await dela(p).locator("#home-start").count()) === 0, "with the switch at the Team, an attorney who is not a test account sees Home as before");
    await p.goto(`${BASE}/page/DELA-App?uid=${B}&plan=&tab=start`);
    t = await text(p);
    ok(!t.includes("Tell Dela AI about your firm"), "and the address of the path shows nothing of it");
    await s.ctx.close();

    // ---------- Screen 1: the test account lands on "Get started" ----------
    s = await open(browser, A, "&tab=home"); p = s.page;
    t = await waitFor(p, "Tell Dela AI about your firm");
    ok(t.includes("Get started") && t.includes("Step 1 of 5") && t.includes("What Dela AI sets up for you") && t.includes("Your bar license is checked later: before you post a gig, write to a freelancer or book a call."), "a new attorney lands on \"Get started\", screen 1 of 5, and is told the license comes later");
    ok((await val(p, "#st-first")) === "Member" && (await val(p, "#st-last")) === String(A), "the name comes from the account");
    const names = await sr(p, "return [...r.querySelectorAll('#st-steps button')].map((b) => b.getAttribute('aria-label'))");
    ok(names.length === 5 && names[1].includes("Your practice") && names[2].includes("What does your firm run on?") && names[3].includes("What would you like off your desk?") && names[4].includes("Your first document is ready"), "the five screens are named as planned: " + names.join(" | "));
    await axe(p, "the attorney's screen 1");
    await p.screenshot({ path: path.join(SHOTS, "96b-1-tell-dela.png"), fullPage: true });
    await dela(p).locator("#st-way-site").click();
    ok((await sr(p, "return r.querySelector('#st-notes').placeholder")) === "Paste the About text from your firm's website here." && (await focusId(p)) === "st-notes", "\"Paste my firm's About text\" readies the box");
    await dela(p).locator("#st-notes").fill("family law");
    await dela(p).locator("#st-draft").click();
    ok((await sr(p, "return r.querySelector('#st-draft-status').textContent")).includes("Write or paste a little more first"), "too little is not sent");
    await dela(p).locator("#st-notes").fill(NOTES);
    await dela(p).locator("#st-draft").click();
    t = await waitFor(p, "Step 2 of 5", 15000);
    ok((await focusId(p)) === "st-h" && t.includes("Your practice"), "after the draft the attorney is on screen 2, with the keyboard on its title");

    // ---------- Screen 2: the practice, as tags; the firm size as buttons ----------
    ok((await tags(p, "st-areas")).join() === "Family law" && (await tags(p, "st-juris")).join() === "TX,Federal courts", "practice areas and states are tags Dela AI filled in, only from Dela AI's lists");
    ok((await pressed(p, "#st-size-2-5")) === "true" && (await val(p, "#st-headline")) === "Family law for Texas parents", "the firm size Dela AI read is chosen, and the one line is written");
    ok((await text(p)).includes("Which counties do you practice in?"), "Dela AI says what it could not tell");
    await saved(p);
    let row = (await sql(`select body from member_profiles where person_id = ${person(A)} and side = 'attorney'`))[0].body;
    ok(row.firm_name === "Rivera Family Law" && row.city === "Austin" && row.state === "TX" && row.first_name === "Member", "the firm name, city and state Dela AI read are saved on the profile: " + JSON.stringify(row).slice(0, 200));
    await dela(p).locator("#st-areas-add").selectOption("Immigration");
    await dela(p).getByRole("button", { name: "Remove Federal courts" }).click();
    await dela(p).locator("#st-size-6-20").click();
    ok((await pressed(p, "#st-size-6-20")) === "true" && (await pressed(p, "#st-size-2-5")) === "false", "one firm size at a time");
    await dela(p).locator("#st-size-2-5").click();
    await saved(p);
    ok((await tags(p, "st-areas")).join() === "Family law,Immigration" && (await tags(p, "st-juris")).join() === "TX", "a tag is added from the list and removed with its own button");
    await axe(p, "the attorney's screen 2");
    await p.screenshot({ path: path.join(SHOTS, "96b-2-practice.png"), fullPage: true });

    // ---------- Screen 3: what the firm runs on ----------
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "Step 3 of 5");
    ok((await tags(p, "st-tools-chosen")).join() === "Clio,LawPay" && (await pressed(p, "[data-tool='Clio']")) === "true" && t.includes("Dela AI also saw CaseTool Pro"), "the tools Dela AI found are chosen; one not in the catalog is named with a way to add it");
    await dela(p).locator("#st-tool-q").fill("docus");
    ok((await sr(p, "return [...r.querySelectorAll('[data-tool]')].map((b) => b.dataset.tool)")).join() === "DocuSign", "the search box narrows the list");
    await dela(p).locator("[data-tool='DocuSign']").click();
    ok((await pressed(p, "[data-tool='DocuSign']")) === "true" && (await tags(p, "st-tools-chosen")).includes("DocuSign") && (await focusId(p)) === "", "a tap adds a tool");
    await dela(p).locator("#st-tool-q").fill("zzz");
    ok((await text(p)).includes("No tool in Dela AI's list has that name."), "a name not in the list says to paste its website");
    await dela(p).locator("#st-tool-q").fill("");
    await dela(p).locator("#st-tool-url").fill("http://www.casetool.example");
    await dela(p).locator("#st-tool-add").click();
    await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#st-tool-status").textContent.includes("https"));
    ok(true, "an address without https is refused");
    await dela(p).locator("#st-tool-url").fill("https://intranet-tool.example");
    // Fix (step 96b check, 2026-11-29): the https hint stayed after the box held an https address, and the agent read it as the answer
    const stale = await p.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector("#st-tool-status").textContent);
    ok(!stale.includes("https address"), "the https hint goes as soon as the box holds an https address: \"" + stale + "\"");
    await dela(p).locator("#st-tool-add").click();
    await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#st-tool-status").textContent.includes("private network"));
    ok(!(await p.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector("#st-tool-status").textContent)).includes("https address"), "an address inside a private network is refused, and the answer replaces the hint");
    await dela(p).locator("#st-tool-url").fill("www.casetool.example");
    await dela(p).locator("#st-tool-name").fill("CaseTool Pro");
    await dela(p).locator("#st-tool-add").click();
    await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#st-tool-status").textContent.includes("CaseTool Pro added."));
    const chosen1 = (await tags(p, "st-tools-chosen")).join();
    ok(chosen1 === "Clio,LawPay,DocuSign,CaseTool Pro" && !(await text(p)).includes("Dela AI also saw"), "the pasted product is added by its website and name: " + chosen1);
    await dela(p).getByRole("button", { name: "Remove LawPay" }).click();
    ok((await pressed(p, "[data-tool='LawPay']")) === "false" && (await focusId(p)) === "st-tool-q", "a tool is removed with its own button; the keyboard goes to the search box");
    await saved(p);
    await axe(p, "the attorney's screen 3");
    await p.screenshot({ path: path.join(SHOTS, "96b-3-tools.png"), fullPage: true });
    // Leave here and come back: the same screen
    await s.ctx.close();
    s = await open(browser, A, "&tab=home"); p = s.page;
    t = await waitFor(p, "Step 3 of 5");
    ok(t.includes("What does your firm run on?"), "leaving at screen 3 and coming back opens screen 3");
    // The firm's list is saved on Continue; until then the taps are kept on the profile, and a pasted one is named again
    ok((await tags(p, "st-tools-chosen")).join() === "Clio,DocuSign" && t.includes("Dela AI also saw CaseTool Pro"), "the taps were kept; the pasted tool is named again with a way to add it: " + (await tags(p, "st-tools-chosen")).join());
    await dela(p).locator("[data-tool='LawPay']").click();
    await dela(p).locator("#st-tool-url").fill("https://www.casetool.example");
    await dela(p).locator("#st-tool-name").fill("CaseTool Pro");
    await dela(p).locator("#st-tool-add").click();
    await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#st-tool-status").textContent.includes("added."));
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "Step 4 of 5", 10000);
    row = (await sql(`select (select jsonb_agg(name order by lower(name)) from firm_tools where org_id = dela_side_org(${person(A)}, 'attorney') and status = 'active') tools,
      (select body->'documents' from firm_profiles where org_id = dela_side_org(${person(A)}, 'attorney')) docs, (select body->'software' from member_profiles where person_id = ${person(A)} and side = 'attorney') sw`))[0];
    ok(JSON.stringify(row.tools) === JSON.stringify(["CaseTool Pro", "Clio", "DocuSign", "LawPay"]) && row.docs.size === "2-5" && row.docs.systems.practice_management.join() === "Clio" && row.docs.systems.e_signature.join() === "DocuSign" && row.docs.systems.other.join() === "CaseTool Pro",
      "Continue saves the tools, and the firm profile for documents gets them as its systems: " + JSON.stringify(row).slice(0, 300));
    ok(JSON.stringify(row.docs.practice_areas) === JSON.stringify(["Family law", "Immigration"]) && row.docs.jurisdictions === "TX" && row.sw.includes("CaseTool Pro"), "one source: the profile's practice areas and states are the firm's for documents, and the profile lists the tools");

    // ---------- Screen 4: one task off the desk ----------
    const cards = await sr(p, "return [...r.querySelectorAll('#st-tasks .dw-start')].map((b) => b.querySelector('b').textContent)");
    ok(cards.length === 3 && t.includes("Free: this first document does not use your monthly Dela AI actions."), "three tasks for this practice, and the first document is free: " + cards.join(" | "));
    await dela(p).locator("#st-next").click();
    ok((await sr(p, "return r.querySelector('#st-doc-status').textContent")).includes("Pick one of the three tasks"), "\"Write my first document\" without a task says what to do");
    await dela(p).locator("#st-task-1").click();
    ok((await pressed(p, "#st-task-1")) === "true" && (await pressed(p, "#st-task-2")) === "false", "a task card is chosen with one click");
    await axe(p, "the attorney's screen 4");
    await p.screenshot({ path: path.join(SHOTS, "96b-4-off-your-desk.png"), fullPage: true });
    // AI review of step 143 (tests 6): with the switch gen_progress off, as it is for most members until it opens to
    // everyone, the screen is the one from before: the old wording and no countdown. Then, with the switch on, a first
    // document that fails takes its countdown away. The test server holds Dela AI's answer ("hold") and then makes it
    // fail ("down"), so nothing here depends on how fast the machine is.
    const draftWait = (mode) => fetch(BASE + "/test/draftwait", { method: "POST", body: mode });
    const writing = () => sr(p, "var a = r.querySelector('#st-doc-status'), b = r.querySelector('#st-doc-left'), g = r.querySelector('#st-next'); return { status: a ? a.textContent : '', left: b ? b.textContent : null, off: !!(g && g.disabled) }");
    const waitUntil = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await p.waitForTimeout(200); } return false; };
    const docsOfA = async () => (await sql(`select count(*)::int n from playbooks where org_id = dela_side_org(${person(A)}, 'attorney')`))[0].n;
    const docsBefore = await docsOfA();
    for (const sw of ["off", "everyone"]) {
      await sql(`update feature_switches set state = '${sw}' where key = 'gen_progress'; select 1`);
      await s.ctx.close();
      s = await open(browser, A, "&tab=home"); p = s.page;
      await waitFor(p, "Step 4 of 5");
      await dela(p).locator("#st-task-1").click();
      await draftWait("hold");
      try {
        await dela(p).locator("#st-next").click();
        ok(await waitUntil(async () => (await writing()).status.includes("Dela AI is writing your first document"), 8000), "switch " + sw + ": the status line says Dela AI is writing the first document");
        let w = await writing();
        if (sw === "off") ok(w.status === "Dela AI is writing your first document, with your tools in the steps. This takes up to a minute." && w.left === null && w.off, "switch off: the wording from before, \"This takes up to a minute.\", and no countdown: " + w.status);
        else ok(w.status.includes("Keep this page open until it is ready.") && /^(About (\d+ seconds|\d+ minutes?) left|A few seconds left)$/.test(w.left || "") && w.off, "switch on: the countdown shows under the status line: " + w.left);
        if (sw === "everyone") {
          // Step 143 fix 1 (AI review 144, payments 2 and tests 7): the sentence and the first countdown are built from
          // the server's first wait (the setting documents.draft_job.estimate_seconds, 90 seconds, until three
          // background writings are measured), not from a number in the page's code.
          const n = Number((await sql("select dela_draft_job_estimate() n"))[0].n), measured = Number((await sql("select count(*)::int n from doc_draft_jobs where status = 'ready' and finished_at is not null"))[0].n);
          const halves = Math.max(1, Math.round(n / 30));
          const about = halves === 1 ? "about half a minute" : halves === 2 ? "about a minute" : halves === 3 ? "about a minute and a half" : "about " + Math.floor(halves / 2) + (halves % 2 ? " and a half" : "") + " minutes";
          const left = n > 90 ? "About " + Math.ceil(n / 60) + " minutes left" : n > 5 ? "About " + (Math.ceil(n / 5) * 5) + " seconds left" : "A few seconds left";
          ok(measured >= 3 || (n === 90 && about === "about a minute and a half" && left === "About 90 seconds left"), "the server's first wait is 90 seconds until three writings are measured (" + n + " seconds, " + measured + " measured)");
          ok(w.status === "Dela AI is writing your first document, with your tools in the steps. This usually takes " + about + ". Keep this page open until it is ready.", "the sentence says \"This usually takes " + about + ".\": " + w.status);
          ok(w.left === left, "and the first countdown reads \"" + left + "\": " + w.left);
        }
        await draftWait("down");
        ok(await waitUntil(async () => { const x = await writing(); return !x.status.includes("Dela AI is writing your first document") && !x.off; }, 30000), "switch " + sw + ": Dela AI fails, the status line says so and the button works again");
        w = await writing();
        ok(w.left === null && w.status.length > 10 && !/undefined|\[object/.test(w.status), "switch " + sw + ": no countdown is left after the failure (#st-doc-left is removed): " + w.status);
      } finally {
        await draftWait("");
      }
    }
    ok((await docsOfA()) === docsBefore, "the two failed tries wrote no document");
    // Step 143 (switch gen_progress): while the first document is written, a countdown shows under the status line.
    // Dela AI takes four seconds here (POST /test/draftwait), so the line can be seen.
    await fetch(BASE + "/test/draftwait", { method: "POST", body: "4000" });
    try {
      await dela(p).locator("#st-next").click();
      await dela(p).locator("#st-doc-left").waitFor({ timeout: 3000 });
      const w = await sr(p, "var a = r.querySelector('#st-doc-status'), b = r.querySelector('#st-doc-left'); return { status: a.textContent, left: b.textContent, under: a.nextElementSibling === b, hidden: b.getAttribute('aria-hidden') }");
      ok(w.under && /^About (\d+ seconds|\d+ minutes?) left$/.test(w.left) && w.hidden === "true" && w.status.includes("Keep this page open until it is ready."), "while the first document is written a countdown shows under the status line: " + w.left + " / " + w.status);
      t = await waitFor(p, "Step 5 of 5", 20000);
      ok(!(await sr(p, "return !!r.querySelector('#st-doc-left')")), "the countdown is gone once the document is ready");
    } finally {
      await fetch(BASE + "/test/draftwait", { method: "POST", body: "" });
    }
    t = await waitFor(p, "Step 5 of 5", 20000);
    ok(t.includes("Your first document is ready") && t.includes("A draft in your Library.") && t.includes("Open it") && t.includes("Find someone to do this") && t.includes("Do this later"), "the first document is ready, with its three buttons: " + t.slice(t.indexOf("Step 5"), t.indexOf("Step 5") + 600).replace(/\n/g, " | "));
    ok(t.includes("Checked before you post a gig, write to a freelancer or book a call.") && t.includes("Firm basics") && t.includes("Firm details for paid work") && t.includes("Asked at your first agreement.") && t.includes("CaseTool Pro"), "the license is not asked here; the firm's tools are listed");
    row = (await sql(`select sp.doc_id is not null d, pb.title, (select count(*)::int from quota_reservations q where q.person_id = ${person(A)}) q from start_progress sp join playbooks pb on pb.id = sp.doc_id where sp.person_id = ${person(A)} and sp.side = 'attorney'`))[0];
    ok(row.d && t.includes(row.title) && row.q === 0, "the document is in the Library, and no Dela AI action was used: " + JSON.stringify(row));
    await axe(p, "the attorney's screen 5");
    await p.screenshot({ path: path.join(SHOTS, "96b-5-first-document.png"), fullPage: true });
    // "Find someone to do this" opens the document with Delegate
    await dela(p).locator("#st-find").click();
    await dela(p).locator("#dp-panel").waitFor({ timeout: 10000 });
    t = await text(p);
    ok(t.includes("Delegate") && (await sr(p, "return r.querySelector('#dp-panel').getAttribute('aria-label')")) === "Delegate this document", "\"Find someone to do this\" opens the document with the Delegate panel");
    ok((await sql(`select done_at is not null d from start_progress where person_id = ${person(A)} and side = 'attorney'`))[0].d === true, "the path is finished");
    await s.ctx.close();

    // ---------- "Send message": the license is asked in place, then the conversation opens ----------
    s = await open(browser, A, "&tab=talent&person=" + (await sql(`select id from people where bd_member_id = ${FLX}`))[0].id); p = s.page;
    await waitFor(p, "Send message", 10000);
    await dela(p).getByRole("button", { name: "Send message" }).first().click();
    await dela(p).locator("#lic-ask").waitFor({ timeout: 8000 });
    t = await sr(p, "return r.querySelector('#lic-ask').innerText");
    ok(t.includes("Add your bar license") && t.includes("Freelancers hear only from verified attorneys.") && (await focusId(p)) === "lic-region", "\"Send message\" opens the license form in place, with the reason, and the keyboard in it");
    await axe(p, "the license form", "#lic-ask");
    await p.screenshot({ path: path.join(SHOTS, "96b-6-license-in-place.png"), fullPage: true });
    await dela(p).locator("#lic-send").click();
    await p.waitForFunction(() => { const m = document.querySelector(".dela-host").shadowRoot.querySelector("#lic-msg"); return m && m.textContent && m.textContent !== "Saving..."; });
    ok((await dela(p).locator("#lic-ask").count()) === 1, "an empty form is not sent");
    await dela(p).locator("#lic-region").selectOption("TX");
    await dela(p).locator("#lic-num").fill("24" + A);
    await dela(p).locator("#lic-m-video").check();
    ok(await sr(p, "return r.querySelector('#lic-email').closest('div[hidden]') !== null"), "a video call needs no email box");
    await dela(p).locator("#lic-send").click();
    await waitFor(p, "Inbox", 10000);
    await p.waitForFunction(() => !document.querySelector(".dela-host").shadowRoot.querySelector("#lic-ask"));
    row = (await sql(`select (select status from licenses where person_id = ${person(A)} order by created_at desc limit 1) lic, (select count(*)::int from threads where intro_attorney = ${person(A)}) th`))[0];
    ok(row.lic === "verified" && row.th === 1, "the test account's license passes as it is sent, and the conversation opens: " + JSON.stringify(row));
    await s.ctx.close();

    // ---------- Everyone: a real license waits for the Team, and the gig waits to go live ----------
    await sql("update feature_switches set state = 'everyone' where key = 'guided_onboarding'; select 1");
    await sql(`select dela_profile_save(${person(B)}, jsonb_build_object('side', 'attorney', 'body', '{"first_name": "Ben", "last_name": "Becker", "firm_name": "Becker Law", "practice_areas": ["Family law"], "jurisdictions": ["TX"], "city": "Dallas", "state": "TX"}'::jsonb, 'missing', '[]'::jsonb, 'version', coalesce((select version from member_profiles where person_id = ${person(B)} and side = 'attorney'), 0)));
      insert into playbooks (org_id, title, request_id, created_by) select dela_side_org(${person(B)}, 'attorney'), 'Answer new inquiries', 'sat-pb', ${person(B)} where not exists (select 1 from playbooks where request_id = 'sat-pb'); select 1`);
    const gig = await gigFor(B, "Answer new inquiries", "sat-g1");
    s = await open(browser, B, "&tab=projects&gig=" + gig); p = s.page;
    await waitFor(p, "What freelancers will read", 10000);
    await dela(p).locator("#gs-continue").click();
    await dela(p).locator("#gs-confirm").check();
    // QA review S3: a refusal at "Post the gig" stays under the button, not only in a 4 second message
    await p.route("**/api/gigs/wait", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, reason: "profile_incomplete" }) }));
    await dela(p).locator("#gs-post").click();
    await p.waitForFunction(() => { const m = document.querySelector(".dela-host").shadowRoot.querySelector("#gs-post-msg"); return m && !m.hidden; }, null, { timeout: 10000 });
    await p.waitForTimeout(5000);
    ok((await sr(p, "const m = r.querySelector('#gs-post-msg'); return m && !m.hidden ? m.textContent : ''")) === "Finish your profile first: open Profile and fill in what is missing. Then post the gig.", "a refusal of \"Post the gig\" is still written under the button 5 seconds later");
    await p.unroute("**/api/gigs/wait");
    await dela(p).locator("#gs-post").click();
    await dela(p).locator("#lic-ask").waitFor({ timeout: 10000 });
    t = await sr(p, "return r.querySelector('#lic-ask').innerText");
    ok(t.includes("Freelancers only see gigs from verified attorneys."), "\"Post the gig\" asks for the license in place, with the reason");
    await dela(p).locator("#lic-region").selectOption("TX");
    await dela(p).locator("#lic-num").fill("24" + B);
    await dela(p).locator("#lic-m-video").check();
    await dela(p).locator("#lic-send").click();
    t = await waitFor(p, "Ready to go live when your license is verified", 10000);
    row = (await sql(`select g.status, w.state from gigs g join gig_go_live w on w.gig_id = g.id where g.id = '${gig}'`))[0];
    ok(row.status === "draft" && row.state === "waiting" && t.includes("Do not post it by itself"), "the gig waits as a draft, and the page says it goes live by itself: " + JSON.stringify(row));
    await axe(p, "the waiting gig", "#gig-go-live");
    await p.screenshot({ path: path.join(SHOTS, "96b-7-gig-waits.png"), fullPage: true });
    // Stopped, then asked again: the license is already with the Team, so no form this time
    await dela(p).locator("#gig-go-live-stop").click();
    await waitFor(p, "It will not go live by itself");
    ok((await sql(`select state from gig_go_live where gig_id = '${gig}'`))[0].state === "stopped", "\"Do not post it by itself\" stops the wait");
    await dela(p).locator("#gs-continue").waitFor({ state: "attached", timeout: 8000 });
    await p.waitForTimeout(500);
    if (await dela(p).locator("#gs-continue").isVisible()) await dela(p).locator("#gs-continue").click();
    await p.screenshot({ path: path.join(SHOTS, "96b-7b-after-stop.png"), fullPage: true });
    await dela(p).locator("#gs-confirm").check();
    await dela(p).locator("#gs-post").click();
    await dela(p).locator("#lic-ask").waitFor({ timeout: 10000 }).catch(() => null);
    if (await dela(p).locator("#lic-ask").count()) {
      ok((await sr(p, "return r.querySelector('#lic-ask').innerText")).includes("Your license is with the Lawfecta Team"), "with a license already sent, the dialog says it is with the Team");
      await dela(p).locator("#lic-ok").click();
    }
    await waitFor(p, "Ready to go live when your license is verified", 10000);
    ok((await sql(`select state from gig_go_live where gig_id = '${gig}'`))[0].state === "waiting", "posting again keeps the gig waiting, without a second license");
    // The list says so too
    await p.goto(`${BASE}/page/DELA-App?uid=${B}&plan=&tab=projects`);
    await dela(p).locator("#pj-tab-gigs").click();
    t = await waitFor(p, "Ready to go live", 10000);
    ok(true, "the Projects list marks the gig \"Ready to go live\"");
    // "Send message" with the license still with the Team
    await p.goto(`${BASE}/page/DELA-App?uid=${B}&plan=&tab=talent&person=` + (await sql(`select id from people where bd_member_id = ${FLX}`))[0].id);
    await waitFor(p, "Send message", 10000);
    await dela(p).getByRole("button", { name: "Send message" }).first().click();
    await dela(p).locator("#lic-ok").waitFor({ timeout: 8000 });
    await dela(p).locator("#lic-ok").click();
    t = await waitFor(p, "You can write to", 6000);
    ok((await sql(`select count(*)::int n from threads where intro_attorney = ${person(B)}`))[0].n === 0, "while the license is with the Team, no conversation opens, and the attorney is told why");
    // QA review S1: the Team asks for more: the gig keeps waiting, and the page, the list and a notice say it needs the attorney
    await sql(`update licenses set status = 'needs_more', decided_at = now() where person_id = ${person(B)} and status = 'pending'; select 1`);
    await p.goto(`${BASE}/page/DELA-App?uid=${B}&plan=&tab=projects&gig=${gig}`);
    t = await waitFor(p, "Waiting for your license.", 10000);
    ok(t.includes("could not verify your license yet") && !t.includes("Ready to go live when your license is verified") && t.includes("Open my license check"), "\"More needed\": the gig page says the license needs the attorney first");
    row = (await sql(`select (select state from gig_go_live where gig_id = '${gig}') st, (select count(*)::int from notifications where person_id = ${person(B)} and channel = 'in_app' and title = 'Your gig is waiting for your license') n`))[0];
    ok(row.st === "waiting" && row.n === 1, "the gig keeps waiting, and the attorney has one notice: " + JSON.stringify(row));
    await p.goto(`${BASE}/page/DELA-App?uid=${B}&plan=&tab=projects`);
    await dela(p).locator("#pj-tab-gigs").click();
    t = await waitFor(p, "Waiting for your license", 10000);
    ok(true, "the Projects list marks the gig \"Waiting for your license\"");
    await sql(`update licenses set status = 'pending' where person_id = ${person(B)} and status = 'needs_more'; select 1`);
    // The Lawfecta Team verifies the license: the gig goes live by itself
    await sql(`update licenses set status = 'verified', decided_at = now() where person_id = ${person(B)}; select 1`);
    row = (await sql(`select g.status, w.state, (select count(*)::int from notifications n where n.person_id = ${person(B)} and n.dedupe_key = 'golive:${gig}:in_app') n from gigs g join gig_go_live w on w.gig_id = g.id where g.id = '${gig}'`))[0];
    ok(row.status === "open" && row.state === "live" && row.n === 1, "once verified, the gig is open and the attorney has a notice: " + JSON.stringify(row));
    await p.goto(`${BASE}/page/DELA-App?uid=${B}&plan=&tab=projects&gig=${gig}`);
    t = await waitFor(p, "Answer new inquiries", 10000);
    ok(!t.includes("Ready to go live") && popups === 0, "the gig page no longer says it waits, and no browser pop-up was used");
    await s.ctx.close();

    // ---------- An attorney whose profile is complete is offered it from Home; a skipped screen is named ----------
    s = await open(browser, OLD, "&tab=home"); p = s.page;
    t = await waitFor(p, "Set up your firm with Dela AI", 10000);
    ok((await dela(p).locator("#start").count()) === 0 && t.includes("Let Dela AI set up my firm"), "Home offers the path once, as a card, and does not open it by itself");
    await dela(p).locator("#home-start").click();
    await waitFor(p, "Tell Dela AI about your firm");
    ok((await val(p, "#st-firm")) === "Older Law", "what the profile already has is kept");
    await dela(p).locator("#st-skip-draft").click();
    await waitFor(p, "Step 2 of 5");
    await dela(p).locator("#st-next").click();
    await waitFor(p, "Step 3 of 5");
    await dela(p).locator("#st-skip").click();
    await waitFor(p, "Step 4 of 5");
    await dela(p).locator("#st-skip").click();
    t = await waitFor(p, "Step 5 of 5");
    ok(t.includes("No document yet") && t.includes("Write my first document"), "skipping the task leaves the last screen with a way back to it");
    await dela(p).locator("#st-later").click();
    t = await waitFor(p, "One thing left from Get started", 10000);
    ok(t.includes("What does your firm run on?"), "Home names the first screen that was skipped");
    await dela(p).locator("#home-start-skipped").click();
    t = await waitFor(p, "Step 3 of 5");
    ok(t.includes("What does your firm run on?"), "its button opens that screen");
    // Fix (code review 2026-11-30): skipping the tools screen left the firm profile unmade, and the document then
    // refused with "go back one screen". DELA saves the tools itself and writes the document.
    await dela(p).locator("#st-skip").click();
    await waitFor(p, "Step 4 of 5");
    await dela(p).locator("#st-task-1").click();
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "Open it", 40000);
    ok(t.includes("Step 5 of 5") && !t.includes("were not saved yet") && t.includes("Firm basics") && t.includes("Firm details for paid work"), "after skipping the tools screen the first document is still written, and the last screen opens");
    ok((await sr(p, "return r.querySelector('.avatar').textContent")).length >= 1 && (await sr(p, "return !!r.querySelector('#dela-skip')")), "the page keeps its account button and its skip link");
    await s.ctx.close();

    // ---------- A freelancer never gets the attorney's path ----------
    s = await open(browser, FLX, "&tab=start"); p = s.page;
    t = await text(p);
    ok(!t.includes("What does your firm run on?") && !t.includes("Tell Dela AI about your firm"), "a freelancer does not get the attorney's screens");
    await s.ctx.close();

    // ---------- The counts in the admin area ----------
    s = await open(browser, OWNER, "&tab=jobs", "DELA-Admin"); p = s.page;
    await dela(p).locator("#start-funnel-att").waitFor({ timeout: 8000 });
    t = await sr(p, "return r.querySelector('#start-funnel-att').innerText");
    // Other suites leave attorneys on the path too, so the numbers are compared with the database's own counts
    const want = (await sql(`select count(*)::int n, count(*) filter (where doc_id is not null)::int d, count(*) filter (where exists (select 1 from gig_go_live w where w.person_id = s.person_id and w.state = 'live'))::int l from start_progress s where side = 'attorney'`))[0];
    ok(t.includes("Guided path for new attorneys") && new RegExp("Opened the first screen\\s+" + want.n).test(t) && new RegExp("Got a first document\\s+" + want.d).test(t) && new RegExp("That gig went live by itself\\s+" + want.l).test(t) && want.d >= 1 && want.l >= 1,
      "the Jobs page counts the attorney path: " + t.replace(/\n/g, " | "));
    ok(!t.includes("Member " + A) && !t.includes("Member " + B), "no member is named in the counts");
    await s.ctx.close();
    console.log("\nALL " + passed + " CHECKS PASSED");
  } finally {
    await sql(`delete from test_members where email = 'm${A}@test.invalid'; select 1`).catch(() => {});
    if (before) await sql(`update feature_switches f set state = x.value from jsonb_each_text('${JSON.stringify(before)}'::jsonb) x where f.key = x.key; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
