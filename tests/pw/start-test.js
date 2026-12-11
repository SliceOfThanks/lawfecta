// Step 96a: the guided path for a new freelancer (docs/briefs/step-96a-freelancer-path.md). Five screens in place of
// an empty profile. With the switch off nothing changes. With it on, a new freelancer lands on "Get started", has DELA
// draft the profile from a few lines, checks each screen, edits in place (it saves by itself), leaves and comes back to
// the same screen, and finishes: the profile is saved, the LinkedIn check is asked for and availability is confirmed.
// Also: going on by hand, putting the path away and taking it up again from Home, the keyboard, the automatic
// accessibility rules on every screen, and the counts in the admin area.
//   node tests/pw/start-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(__dirname, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, uid, query, widget, tz) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: tz || "America/Chicago" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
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
const saved = async (p) => { const end = Date.now() + 8000; let s = ""; while (Date.now() < end) { s = await sr(p, "const e = r.querySelector('#st-saved'); return e ? e.textContent : ''"); if (s.indexOf("Saved ") === 0) return s; await p.waitForTimeout(150); } throw new Error("FAILED: the page never said Saved. It says: " + s); };
const person = (bd) => `(select id from people where bd_member_id = ${bd})`;
async function makeMember(bd, side, plan, name) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side(${person(bd)}, '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const axe = async (page, what) => {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
  const v = await page.evaluate(async () => {
    const r = await window.axe.run({ include: [[".dela-host", "#start"]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return r.violations.map((x) => x.id + " (" + x.impact + "): " + x.nodes.slice(0, 3).map((n) => n.target.join(" ") + " [" + (n.failureSummary || "").split("\n").slice(1, 3).join("; ").slice(0, 160) + "]").join(" || "));
  });
  ok(v.length === 0, "accessibility rules pass on " + what + (v.length ? ": " + v.join(" ### ") : ""));
};
const FL = 5961, FL2 = 5962, ATT = 5963, OWNER = 5964, FL3 = 5965, FL4 = 5966, FL5 = 5967;
const KEYS = "'profiles', 'ai_generation', 'new_layout', 'freelancer_verification', 'flex_gigs', 'guided_onboarding'";
const NOTES = "I have been a litigation paralegal for eight years at small firms in Texas. I draft discovery and prepare e-filings. I use Clio. I charge 45 to 60 dollars an hour.";

(async () => {
  const browser = await chromium.launch();
  let s, p, t, before = null;
  try {
    before = (await sql(`select jsonb_object_agg(key, state) sw from feature_switches where key in (${KEYS})`))[0].sw;
    await sql(`update feature_switches set state = 'everyone' where key in (${KEYS}); update feature_switches set state = 'off' where key = 'guided_onboarding'; select 1`);
    await makeMember(FL, "freelancer", "fl_free", "Sam Start");
    await makeMember(FL2, "freelancer", "fl_free", "Hana Hand");
    await makeMember(ATT, "attorney", "att_free", "Ava Attorney");
    await makeMember(OWNER, "attorney", "att_free", "Olive Owner");
    await sql(`insert into staff_roles (person_id, role) select ${person(OWNER)}, 'owner' where not exists (select 1 from staff_roles where person_id = ${person(OWNER)} and role = 'owner' and revoked_at is null); select 1`);
    await sql(`delete from start_progress where person_id in (${person(FL)}, ${person(FL2)}); select 1`);

    // ---------- Switch off: Home as it was ----------
    s = await open(browser, FL, "&tab=home"); p = s.page;
    t = await waitFor(p, "Complete your profile");
    ok(!t.includes("Get started") && (await dela(p).locator("#home-start").count()) === 0 && t.includes("Continue setup"), "switch off: Home opens as before, with no guided path");
    await p.goto(`${BASE}/page/DELA-App?uid=${FL}&plan=&tab=start`);
    t = await text(p);
    ok(!t.includes("Tell Dela AI about your work"), "switch off: the address of the path shows nothing of it");
    await s.ctx.close();

    // ---------- Switch on: a new freelancer lands on screen 1 ----------
    await sql("update feature_switches set state = 'everyone' where key = 'guided_onboarding'; select 1");
    s = await open(browser, FL, "&tab=home"); p = s.page;
    t = await waitFor(p, "Tell Dela AI about your work");
    ok(t.includes("Get started") && t.includes("Step 1 of 5") && t.includes("What Dela AI writes for you") && t.includes("Not sure where to start?"), "a new freelancer with an empty profile lands on \"Get started\", screen 1 of 5");
    ok((await sr(p, "return r.querySelector('#st-notes-hint').textContent")).includes("never ID numbers, account numbers or passwords"), "the sensitive data notice is under \"About your work\", where a resume is pasted (QA review M2, worded by the onboarding final pass)");
    // Michelle's sign-up test (2026-12-04): what the member typed on the website listing is not asked twice. The test
    // website's listing for this member is "Lia Listing", Dallas, with the About "From the directory."
    ok((await val(p, "#st-first")) === "Lia" && (await val(p, "#st-last")) === "Listing", "the first and last name come from the website listing, so the last name is never typed twice");
    ok((await val(p, "#st-notes")) === "From the directory." && (await sr(p, "const e = r.querySelector('#st-notes-from'); return e ? e.textContent : ''")) === "Your About text from your profile. Edit it, or draft your profile from it.", "the listing's About is in the box Dela AI drafts from, and the page says where it came from");
    await dela(p).locator("#st-first").fill("Sam");
    await dela(p).locator("#st-last").fill("Start");
    await dela(p).locator("#st-notes").fill("");
    const steps = await sr(p, "return [...r.querySelectorAll('#st-steps button')].map((b) => b.getAttribute('aria-label') + '|' + b.disabled + '|' + (b.getAttribute('aria-current') || ''))");
    ok(steps.length === 5 && steps[0].includes("this screen") && steps[0].endsWith("|step") && steps[1].includes("What you do, not reached yet") && steps[4].includes("|true|"), "five named steps; this one is marked, later ones cannot be opened yet: " + steps[1]);
    await axe(p, "screen 1");
    await p.screenshot({ path: path.join(SHOTS, "96a-1-tell-dela.png"), fullPage: true });
    // The three ways in set the box up
    await dela(p).locator("#st-way-linkedin").click();
    ok((await sr(p, "return r.querySelector('#st-notes').placeholder")) === "Paste your LinkedIn About section here." && (await focusId(p)) === "st-notes", "\"Paste my LinkedIn About\" readies the box and puts the cursor in it");
    await dela(p).locator("#st-way-own").click();
    ok((await val(p, "#st-notes")).startsWith("I am a (your role)"), "\"Describe it in my own words\" gives a sentence to fill in");
    // Too little
    await dela(p).locator("#st-notes").fill("paralegal");
    await dela(p).locator("#st-draft").click();
    ok((await sr(p, "return r.querySelector('#st-draft-status').textContent")).includes("Write or paste a little more first"), "one word is not sent: the page asks for a little more");
    // Sensitive data is stopped
    await dela(p).locator("#st-notes").fill(NOTES + " My SSN is 123-45-6789.");
    await dela(p).locator("#st-draft").click();
    await p.waitForFunction(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("#st-draft-status"); return e && e.textContent && !e.textContent.includes("Dela AI is reading"); });
    t = await text(p);
    ok(t.includes("Step 1 of 5") && (await sql(`select drafts from start_progress where person_id = ${person(FL)}`)).every((x) => x.drafts === 0), "text with a Social Security number is not drafted from");

    // ---------- The draft fills the next screens ----------
    await dela(p).locator("#st-notes").fill(NOTES);
    await dela(p).locator("#st-draft").click();
    t = await waitFor(p, "Step 2 of 5", 15000);
    ok(t.includes("What you do") && t.includes("Check every word"), "after the draft the member is on screen 2, \"What you do\"");
    ok((await focusId(p)) === "st-h", "the keyboard and a screen reader are put on the new screen's title");
    ok((await val(p, "#st-headline")) === "Litigation paralegal for small Texas firms" && (await val(p, "#st-summary")).includes("draft discovery") && (await val(p, "#st-experience")).includes("eight years"), "the headline, summary and experience are written and stand in boxes that can be typed into");
    let tags = await sr(p, "return { areas: [...r.querySelectorAll('#st-areas .st-tag span')].map((x) => x.textContent), tools: [...r.querySelectorAll('#st-tools .st-tag span')].map((x) => x.textContent), q: (r.querySelector('#st-questions') || {}).textContent || '' }");
    ok(tags.areas.join() === "Family law" && tags.tools.join() === "Clio" && tags.q.includes("Which courts do you file in?"), "practice areas and tools are tags, and Dela AI says what it could not tell: " + JSON.stringify(tags));
    await saved(p);
    let row = (await sql(`select dela_profile_get(${person(FL)}, 'freelancer') -> 'body' b`))[0].b;
    ok(row.first_name === "Sam" && row.last_name === "Start" && row.headline === "Litigation paralegal for small Texas firms" && row.services.length === 2, "the draft and the name are saved as the profile when the member moves on");
    await axe(p, "screen 2");
    await p.screenshot({ path: path.join(SHOTS, "96a-2-what-you-do.png"), fullPage: true });

    // ---------- Edited where it is read; it saves by itself ----------
    await dela(p).locator("#st-headline").fill("Litigation paralegal: discovery and e-filing");
    t = await saved(p);
    ok(/^Saved \d/.test(t), "typing saves by itself, and the page says when: " + t);
    await dela(p).locator("#st-areas-add").selectOption("Personal injury");
    await dela(p).getByRole("button", { name: "Remove Family law" }).click();
    await saved(p);
    tags = await sr(p, "return [...r.querySelectorAll('#st-areas .st-tag span')].map((x) => x.textContent)");
    ok(tags.join() === "Personal injury" && (await focusId(p)) === "st-areas-add", "a practice area is added from the list and removed with its own button; the keyboard stays in the list");
    await dela(p).locator("#st-summary-ai").click();
    await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#st-summary").value.includes("Senior paralegal"));
    ok(true, "\"Rewrite with Dela AI\" changes the summary in place");
    await dela(p).locator("#st-summary").fill("I draft discovery and prepare e-filings for small Texas firms.");
    await saved(p);

    // ---------- Screen 3: services and prices ----------
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "Step 3 of 5");
    ok(t.includes("Your services and prices") && (await val(p, "#st-svc-1-title")) === "Draft discovery responses" && (await val(p, "#st-svc-1-from")) === "45" && (await val(p, "#st-svc-1-to")) === "60" && (await val(p, "#st-svc-1-unit")) === "hour", "the service Dela AI wrote, with the price the member named, per hour");
    ok((await val(p, "#st-svc-2-from")) === "" && t.includes("No price yet"), "a service the member gave no price for has none");
    await dela(p).locator("#st-svc-1-to").fill("65");
    await dela(p).locator("#st-svc-add").click();
    ok((await focusId(p)) === "st-svc-3-title", "\"Add a service\" adds an empty card and puts the cursor in it");
    await dela(p).locator("#st-svc-3-title").fill("Deadline calendar");
    await dela(p).locator("#st-svc-2-remove").click();
    ok((await focusId(p)) === "st-svc-undo" && (await sr(p, "return r.querySelector('#st-svc-gone').textContent")).includes("Removed: Prepare e-filings."), "removing a service says which one and offers Undo, with the keyboard on it");
    await dela(p).locator("#st-svc-undo").click();
    ok((await val(p, "#st-svc-2-title")) === "Prepare e-filings" && (await dela(p).locator(".st-svc").count()) === 3 && (await dela(p).locator("#st-svc-undo").count()) === 0, "Undo puts the service back where it was");
    await dela(p).locator("#st-svc-2-remove").click();
    await saved(p);
    ok((await val(p, "#st-svc-2-title")) === "Deadline calendar" && (await dela(p).locator(".st-svc").count()) === 2, "a service can be removed");
    await axe(p, "screen 3");
    await p.screenshot({ path: path.join(SHOTS, "96a-3-services.png"), fullPage: true });

    // ---------- Screen 4: when you can work (keyboard) ----------
    await dela(p).locator("#st-next").focus();
    await p.keyboard.press("Enter");
    t = await waitFor(p, "Step 4 of 5");
    ok(t.includes("When you can work") && (await val(p, "#st-tz")) === "Central", "screen 4 opens with the keyboard, and the time zone is preset from the browser");
    ok((await dela(p).locator("#st-usual").count()) === 0 && (await dela(p).locator("#st-agree").count()) === 0 && (await dela(p).locator("#st-skip").count()) === 0, "screen 4 asks only what the profile needs (hours and time zone): no optional box, no agreement yet, and no \"Skip for now\" that did the same as Continue");
    ok((await sr(p, "return r.querySelector('#st-count').textContent")) === "Step 4 of 5: When you can work" && (await sr(p, "const b = r.querySelector('#dela-skip'); return !!b && b === r.querySelector('.dela').firstElementChild && b.textContent")) === "Skip to main content", "the step line carries the screen's name for a narrow window, and the page starts with \"Skip to main content\"");
    await dela(p).locator(".st-pick[data-h='20']").focus();
    await p.keyboard.press("Space");
    ok((await sr(p, "return r.querySelector(\".st-pick[data-h='20']\").getAttribute('aria-pressed')")) === "true" && (await val(p, "#st-hours-other")) === "20", "hours a week is one button, pressed with the keyboard");
    await saved(p);
    await axe(p, "screen 4");
    await p.screenshot({ path: path.join(SHOTS, "96a-4-when.png"), fullPage: true });
    await s.ctx.close();

    // ---------- Leaving and coming back opens the same screen, with everything kept ----------
    s = await open(browser, FL, "&tab=home"); p = s.page;
    t = await waitFor(p, "Step 4 of 5");
    ok((await sr(p, "return r.querySelector(\".st-pick[data-h='20']\").getAttribute('aria-pressed')")) === "true" && (await val(p, "#st-tz")) === "Central", "coming back opens screen 4 with the hours and the time zone kept");
    // Michelle's sign-up test (2026-12-04): "Outside the US" asks which time zone
    ok(await sr(p, "return r.querySelector('#st-tz-own').hidden"), "for a US time zone there is no second question");
    await dela(p).locator("#st-tz").selectOption("Outside the US");
    ok(await sr(p, "return !r.querySelector('#st-tz-own').hidden && r.querySelector('#st-tz-detail').getAttribute('aria-label') === 'Your time zone'"), "choosing \"Outside the US\" shows \"Your time zone\" right under it");
    await dela(p).locator("#st-tz-detail").selectOption("Asia/Manila");
    ok((await sr(p, "const o = r.querySelector('#st-tz-detail').selectedOptions[0]; return o ? o.textContent : ''")).startsWith("Manila (Asia/Manila), UTC+8"), "each zone is named with its city and its offset");
    await saved(p);
    ok((await sql(`select dela_profile_get(${person(FL)}, 'freelancer') -> 'body' ->> 'timezone' tz`))[0].tz === "Outside the US: Asia/Manila", "the profile keeps the zone itself: Outside the US: Asia/Manila");
    await p.reload(); await text(p);
    t = await waitFor(p, "Step 4 of 5");
    ok((await val(p, "#st-tz")) === "Outside the US" && (await val(p, "#st-tz-detail")) === "Asia/Manila" && await sr(p, "return !r.querySelector('#st-tz-own').hidden"), "after a reload both answers are still there");
    await dela(p).locator("#st-tz").selectOption("Central");
    await saved(p);
    ok(await sr(p, "return r.querySelector('#st-tz-own').hidden") && (await sql(`select dela_profile_get(${person(FL)}, 'freelancer') -> 'body' ->> 'timezone' tz`))[0].tz === "Central", "going back to a US zone hides the second question and saves the US zone");
    ok(await sr(p, "return r.querySelector('#st-step-5').disabled && !r.querySelector('#st-step-2').disabled"), "screens already seen can be opened from the step line; screen 5 not yet");
    const stepRow = await sr(p, "return [...r.querySelectorAll('#st-steps button')].map((b) => b.querySelector('.st-n').textContent + '|' + b.getAttribute('aria-label'))");
    ok(stepRow[0].startsWith("\u2713|") && stepRow[0].endsWith(", done") && stepRow[2].endsWith(", done") && stepRow[3].startsWith("4|") && stepRow[3].endsWith(", this screen") && stepRow[4].endsWith(", not reached yet"), "the step line marks the screens behind you with a check mark and the word done: " + stepRow.join(" / "));
    await dela(p).locator("#st-step-2").click();
    await waitFor(p, "Step 2 of 5");
    ok((await val(p, "#st-headline")) === "Litigation paralegal: discovery and e-filing" && (await val(p, "#st-summary")).includes("small Texas firms"), "going back shows what was changed, not the first draft");
    await dela(p).locator("#st-step-4").click();
    await waitFor(p, "Step 4 of 5");
    await dela(p).locator("#st-back").click();
    t = await waitFor(p, "Step 3 of 5");
    ok((await val(p, "#st-svc-1-to")) === "65", "\"Back\" keeps what was entered");
    await dela(p).locator("#st-next").click();
    await waitFor(p, "Step 4 of 5");
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "Step 5 of 5");
    ok(t.includes("Get verified, and you are ready") && t.includes("We never ask for ID documents"), "screen 5 asks for one thing, the LinkedIn address, and says what the check is");
    // Michelle's sign-up test (2026-12-04): the box is marked as needed for "Finish", and the way to finish without it is named
    const req = await sr(p, "const b = r.querySelector('#st-linkedin'), g = r.querySelector('#st-li-req'); return { tag: g ? g.textContent : '', req: b.getAttribute('aria-required'), near: !!g && g.closest('div').contains(r.querySelector('label[for=st-linkedin]')), hint: b.parentNode.textContent }");
    ok(req.tag === "Required to finish" && req.req === "true" && req.near && req.hint.includes("No LinkedIn yet? Use \"Finish without the check for now\"."), "the LinkedIn box says \"Required to finish\" beside its name, is marked required for a screen reader, and names the way round it: " + JSON.stringify(req));
    await axe(p, "screen 5");
    await p.screenshot({ path: path.join(SHOTS, "96a-5-verify.png"), fullPage: true });

    // ---------- Finish ----------
    await dela(p).locator("#st-next").click();
    const liBad = await sr(p, "const m = r.querySelector('#st-li-msg'), b = r.querySelector('#st-linkedin'); return { text: m.textContent, shown: !m.hidden, after: b.closest('.st-card').contains(m) && !!(b.compareDocumentPosition(m) & 4), invalid: b.getAttribute('aria-invalid'), by: b.getAttribute('aria-describedby') }");
    ok(liBad.text.includes("Paste the address of your LinkedIn profile") && liBad.shown && liBad.after && liBad.invalid === "true" && liBad.by === "st-li-msg" && (await focusId(p)) === "st-linkedin", "Finish without an address says what to paste under the box, marks the box, and puts the cursor in it: " + JSON.stringify(liBad));
    await dela(p).locator("#st-linkedin").fill("https://www.linkedin.com/in/sam-start-5961");
    ok(await sr(p, "const m = r.querySelector('#st-li-msg'), b = r.querySelector('#st-linkedin'); return m.hidden && !b.getAttribute('aria-invalid')"), "the line goes away as soon as the box is changed");
    await dela(p).locator("#st-linkedin").fill("http://www.linkedin.com/in/sam-start-5961/?utm_source=share");
    await dela(p).locator("#st-next").click();
    ok(await sr(p, "const m = r.querySelector('#st-agree-msg'), g = r.querySelector('#st-agree'); return !m.hidden && m.textContent.includes('Tick the agreement to finish') && g.getAttribute('aria-invalid') === 'true' && r.activeElement === g") && (await text(p)).includes("Step 5 of 5"), "Finish without the agreement ticked says so beside the box and puts the keyboard on it; nothing is sent");
    await dela(p).locator("#st-agree").check();
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "What happens next?", 15000);
    ok(t.includes("Your profile") && t.includes("Complete.") && t.includes("With the Lawfecta Team") && t.includes("Available for new work.") && t.includes("See open gigs") && !t.includes("your check has passed"), "the last screen shows the profile complete, the check with the Team and availability confirmed: " + t.slice(0, 400).replace(/\n/g, " | "));
    ok((await focusId(p)) === "st-h", "the keyboard is on the last screen's title");
    row = (await sql(`select dela_profile_get(${person(FL)}, 'freelancer') -> 'state' ->> 'availability' av, dela_profile_get(${person(FL)}, 'freelancer') -> 'state' ->> 'readiness' rd, (select count(*)::int from linkedin_checks l where l.person_id = ${person(FL)}) checks, (select done_at is not null from start_progress where person_id = ${person(FL)}) done, (select max_step from start_progress where person_id = ${person(FL)}) mx`))[0];
    const liUrl = (await sql(`select url from linkedin_checks where person_id = ${person(FL)} order by created_at desc limit 1`))[0].url;
    ok(liUrl === "https://www.linkedin.com/in/sam-start-5961", "an address pasted with http and tracking words is sent to the check in the one form it accepts: " + liUrl);
    ok(row.av === "available" && row.checks === 1 && row.done === true && row.mx === 5 && row.rd !== "incomplete", "on the server: available, one LinkedIn check waiting, the path finished, the profile no longer incomplete: " + JSON.stringify(row));
    await axe(p, "the last screen");
    await p.screenshot({ path: path.join(SHOTS, "96a-6-ready.png"), fullPage: true });
    await dela(p).locator("#st-see-profile").click();
    t = await waitFor(p, "Profile details complete");
    const line = (t.split("\n").find((x) => x.includes("Profile details complete")) || "").trim();
    // The LinkedIn part of the line shows only where the check is required, which other suites change
    ok(line.includes("Availability confirmed"), "\"See my profile\" opens the Profile, whose status line says the details are complete and availability is confirmed: " + line);
    ok(!t.includes("your check has passed") , "nothing claims the LinkedIn check has passed while it is with the Team");
    await s.ctx.close();
    s = await open(browser, FL, "&tab=home"); p = s.page;
    t = await text(p);
    ok(!t.includes("Step ") && (await dela(p).locator("#start").count()) === 0, "once finished, Home opens as Home");
    await s.ctx.close();

    // ---------- By hand, put away, and taken up again ----------
    s = await open(browser, FL2, "&tab=home"); p = s.page;
    await waitFor(p, "Tell Dela AI about your work");
    await dela(p).locator("#st-skip-draft").click();
    t = await waitFor(p, "Step 2 of 5");
    ok((await val(p, "#st-headline")) === "" && t.includes("None yet. Choose from the list below."), "without a draft every screen still works, with empty boxes");
    // Step 115 (Stacey 2026-12-11, AI review issue 48): a save made while typing stays in DELA; finishing the screen
    // updates the directory listing, so a member who stops partway is still on their public page
    const push = async () => (await sql(`select count(*)::int c from jobs where kind = 'bd_profile_push' and payload->>'person_id' = ${person(FL2)}::text`))[0].c;
    await p.waitForTimeout(2500); // let the save made by leaving screen 1 land before the switch goes on
    await sql("update feature_switches set state = 'everyone' where key = 'bd_profile_sync'; select 1");
    const pushBefore = await push();
    await dela(p).locator("#st-headline").fill("Paralegal for small firms");
    let typedSaved = false;
    for (let i = 0; i < 40 && !typedSaved; i++) { // the typing save runs on a timer; a slow machine needs longer
      await p.waitForTimeout(500);
      const row = (await sql(`select body->>'headline' h from member_profiles where person_id = ${person(FL2)} and side = 'freelancer'`))[0];
      typedSaved = !!row && row.h === "Paralegal for small firms";
    }
    const pushTyped = await push();
    ok(typedSaved && pushTyped === pushBefore, "typing saves the profile in Dela AI and does not write the directory listing: " + JSON.stringify({ typedSaved, pushBefore, pushTyped }));
    await dela(p).locator("#st-notools").check();
    await dela(p).locator("#st-next").click();
    await waitFor(p, "Step 3 of 5");
    ok((await push()) > pushTyped && (await sql(`select directory d, bd_state b from member_profiles where person_id = ${person(FL2)} and side = 'freelancer'`))[0].b === "waiting", "Continue sends the profile to the directory listing, before the sign-up is finished");
    await sql("update feature_switches set state = 'off' where key = 'bd_profile_sync'; select 1");
    ok((await text(p)).includes("No services yet."), "Continue moves on with empty boxes");
    await dela(p).locator("#st-own").click();
    t = await waitFor(p, "Your profile");
    ok((await dela(p).locator("#start").count()) === 0 && (await sql(`select dismissed_at is not null d from start_progress where person_id = ${person(FL2)}`))[0].d === true, "\"I will fill in my profile myself\" opens the Profile and puts the path away");
    await s.ctx.close();
    s = await open(browser, FL2, "&tab=home"); p = s.page;
    t = await waitFor(p, "Complete your profile");
    ok((await dela(p).locator("#start").count()) === 0 && t.includes("Let Dela AI fill in my profile") && t.includes("Open the full profile"), "the path does not come back by itself; Home offers it as one button");
    await dela(p).locator("#home-start").click();
    await waitFor(p, "Step 3 of 5");
    ok((await sql(`select dismissed_at is null d from start_progress where person_id = ${person(FL2)}`))[0].d === true, "the button takes the path up again at the screen it was left on");
    await s.ctx.close();

    // ---------- An attorney never sees it (step 96b: they get their own path, start-attorney-test.js) ----------
    s = await open(browser, ATT, "&tab=start"); p = s.page;
    t = await text(p);
    ok(!t.includes("Tell Dela AI about your work") && !t.includes("Your services and prices"), "an attorney does not get the freelancer path");
    await s.ctx.close();

    // ---------- The counts in the admin area ----------
    s = await open(browser, OWNER, "&tab=jobs", "DELA-Admin"); p = s.page;
    await dela(p).locator("#start-funnel").waitFor({ timeout: 8000 });
    t = await sr(p, "return r.querySelector('#start-funnel').innerText");
    ok(t.includes("Guided path for new freelancers") && t.includes("on for everyone") && /Opened the first screen\s+2/.test(t) && /Finished\s+1 \(50%\)/.test(t) && /Chose to fill in the profile themselves\s+0/.test(t) && /Had Dela AI draft the profile\s+1/.test(t), "the Jobs page counts how far members got, without names: " + t.replace(/\n/g, " | "));
    ok(!t.includes("Sam") && !t.includes("Hana"), "no member is named in the counts");
    await s.ctx.close();

    // ---------- Michelle's sign-up test (2026-12-04): a browser in Manila ----------
    await makeMember(FL3, "freelancer", "fl_free", "Mia Manila");
    await sql(`delete from start_progress where person_id = ${person(FL3)}; select 1`);
    s = await open(browser, FL3, "&tab=start", null, "Asia/Manila"); p = s.page;
    await waitFor(p, "Tell Dela AI about your work");
    await dela(p).locator("#st-notes").fill(NOTES);
    await dela(p).locator("#st-draft").click();
    await waitFor(p, "Step 2 of 5", 15000);
    await dela(p).locator("#st-step-1").waitFor();
    for (const n of [3, 4]) { await dela(p).locator("#st-next").click(); await waitFor(p, "Step " + n + " of 5"); }
    ok((await val(p, "#st-tz")) === "Outside the US" && (await val(p, "#st-tz-detail")) === "Asia/Manila" && await sr(p, "return !r.querySelector('#st-tz-own').hidden"), "a member whose browser is in Manila starts with \"Outside the US\" and Manila chosen");
    await saved(p);
    ok((await sql(`select dela_profile_get(${person(FL3)}, 'freelancer') -> 'body' ->> 'timezone' tz`))[0].tz === "Outside the US: Asia/Manila", "and that is what is saved");
    await s.ctx.close();

    // ---------- AI review 2026-12-04: a browser on UTC (test agents often are) says nothing about where the member is ----------
    await makeMember(FL5, "freelancer", "fl_free", "Uma Utc");
    await sql(`delete from start_progress where person_id = ${person(FL5)}; select 1`);
    s = await open(browser, FL5, "&tab=start", null, "Etc/UTC"); p = s.page;
    await waitFor(p, "Tell Dela AI about your work");
    await dela(p).locator("#st-notes").fill(NOTES);
    await dela(p).locator("#st-draft").click();
    await waitFor(p, "Step 2 of 5", 15000);
    await dela(p).locator("#st-step-1").waitFor();
    for (const n of [3, 4]) { await dela(p).locator("#st-next").click(); await waitFor(p, "Step " + n + " of 5"); }
    const utc = { main: await val(p, "#st-tz"), own: await sr(p, "const w = r.querySelector('#st-tz-own'); return !!w && !w.hidden") };
    ok(utc.main !== "Outside the US" && !utc.own, "a browser on UTC does not preset \"Outside the US\": " + JSON.stringify(utc));
    await s.ctx.close();

    // ---------- Michelle's sign-up test (2026-12-04): the photo uploaded on the listing shows by itself ----------
    await makeMember(FL4, "freelancer", "fl_free", "Pia Photo");
    await sql(`delete from start_progress where person_id = ${person(FL4)}; select 1`);
    s = await open(browser, FL4, "&tab=start"); p = s.page;
    t = await waitFor(p, "Tell Dela AI about your work");
    await dela(p).locator("#st-photo").waitFor();
    ok((await sr(p, "return r.querySelector('#st-photo-h').textContent")) === "Your photo" && t.includes("Your profile photo. Upload another photo") && !t.includes("Lawfecta listing"), "the photo on the listing is on the first screen with no click, and says where it comes from");
    ok(await sr(p, "const i = r.querySelector('#st-photo img'); return !!i && i.src.includes('/listing-') && i.src.includes('.webp')"), "it is the listing's own picture, copied into Dela AI");
    ok(await sr(p, "const d = r.querySelector('#st-avatars-more'); return !!d && !d.open"), "the ready-made pictures are folded away while there is a photo");
    ok((await val(p, "#st-first")) === "Pia" && (await val(p, "#st-last")) === "Photo", "the name comes from the listing too");
    await dela(p).locator("#st-notes").fill(NOTES);
    await dela(p).locator("#st-draft").click();
    await waitFor(p, "Step 2 of 5", 15000);
    await saved(p);
    ok((await sql(`select body->>'photo_file' f from member_profiles where person_id = ${person(FL4)} and side = 'freelancer'`))[0].f.includes("/listing-"), "the first save keeps the listing photo in the profile");
    await s.ctx.close();
    console.log("\nALL " + passed + " CHECKS PASSED");
  } finally {
    if (before) await sql(`update feature_switches f set state = x.value from jsonb_each_text('${JSON.stringify(before)}'::jsonb) x where f.key = x.key; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
