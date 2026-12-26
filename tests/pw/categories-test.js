// Browser test of step 17 (docs/briefs/step-17-talent-categories.md): the website's categories on Talent and on the
// freelancer Profile page. Freelancer: find a category by typing (keyboard), browse category then specialty, pick, remove,
// save. Attorney: the search box suggests categories with their path, the three lists narrow each other, results show the
// freelancer's categories, free words search, Clear. Team: the "Website categories" card on the Tech catalog page.
// The website is the stand-in in tests/pw/server.ts (two categories, four specialties, three sub subs).
//   node tests/pw/categories-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function fernStar(p) { return await p.evaluate(() => { const c = [...document.querySelector(".dela-host").shadowRoot.querySelectorAll(".talent-card")].find((x) => x.textContent.includes("Fern Family")); return c ? c.querySelectorAll(".talent-star").length : -1; }); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, widget, uid, query) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  // Step 43: the folded sections of "Agreement and work" are open, as with "Open all sections" (the folded page has its own checks in engagements-test.js)
  await ctx.addInitScript((all) => { try { if (all) (localStorage.setItem("dela_eg_all", "1"), localStorage.setItem("dela_pf_all", "1")); else localStorage.removeItem("dela_eg_all"); } catch (e) { /* no storage */ } }, true);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://www.lawfecta.co/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=${query || ""}`);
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
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
async function waitGone(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (!t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: still see \"" + words + "\"");
}
const click = (page, name) => dela(page).getByRole("button", { name, exact: true }).first().click();
const label = (page, name) => dela(page).getByLabel(name, { exact: true }).first();
const ATT = 4600, FL = 4601, FL2 = 4602, FL3 = 4603, TEAM = 4604;
const SEARCH = "Search roles, specialties, tasks and software";

(async () => {
  const browser = await chromium.launch();
  let s, p, t, before = null;
  try {
    // The suites after this one share the database: remember what this suite changes and put it back at the end
    before = (await sql("select (select jsonb_object_agg(key, state) from feature_switches where key in ('flex_gigs', 'profiles', 'talent_search', 'new_layout', 'gig_chat', 'meetings', 'skills_layout', 'reviews')) sw, (select value from settings where key = 'verify.freelancer_linkedin') li"))[0];
    // Step 18 part 3: the ready-made pictures are offered once the folder's web address is set
    await sql("update feature_switches set state = 'everyone' where key in ('flex_gigs', 'profiles', 'talent_search', 'new_layout', 'gig_chat', 'meetings', 'skills_layout', 'reviews'); update settings set value = 'false' where key = 'verify.freelancer_linkedin'; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Cara Category', '${ATT}@test.invalid'), (${FL}, 'Nia Nurse', '${FL}@test.invalid'),
        (${FL2}, 'Fern Family', '${FL2}@test.invalid'), (${FL3}, 'Pat Picker', '${FL3}@test.invalid'), (${TEAM}, 'Theo Team', '${TEAM}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = x), 'freelancer', 'fl_plus', 'staff_grant') from unnest(array[${FL}, ${FL2}, ${FL3}]) x;
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${ATT}, ${FL}, ${FL2}, ${FL3}]) x where not exists (select 1 from access_list where bd_member_id = x and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'support' from people where bd_member_id = ${TEAM} and not exists (select 1 from staff_roles s where s.person_id = people.id);
      insert into member_profiles (person_id, side, body, missing, score) select id, 'attorney', '{"firm_name":"Category Legal"}', '{}', 100 from people where bd_member_id = ${ATT} on conflict do nothing;
      insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) select id, 'l', 'TX', 'CT${ATT}', 'CT${ATT}', 'A', 'video', 'verified' from people where bd_member_id = ${ATT};
      select dela_profile_refresh((select id from people where bd_member_id = ${ATT}), 'attorney');
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"Nia","last_name":"Nurse","headline":"Nurse reviewer","categories":["s275"]}', '{}', 100, now() from people where bd_member_id = ${FL} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"Fern","last_name":"Family","headline":"Family paralegal","categories":["s327","s331"]}', '{}', 100, now() from people where bd_member_id = ${FL2} on conflict do nothing;
      update side_profiles set verification_state = 'verified', readiness_state = 'match_ready' where person_id in (select id from people where bd_member_id in (${FL}, ${FL2})) and side = 'freelancer'; select 1`);

    // ---------- Freelancer: pick categories on the Profile page ----------
    s = await open(browser, "DELA-App", FL3, "&tab=profile"); p = s.page;
    t = await waitFor(p, "1. Your main category", 15000);
    t = await waitFor(p, "Pick your main category to see its specialties.", 10000);
    ok(t.includes("Attorneys find you by what you pick here.") && t.includes("Pick your main category to see its specialties."), "the Profile page explains what the categories are for, and asks for the main category first (step 128)");
    // Step 20: what match-ready means, and one progress bar toward it (this freelancer has filled in nothing yet)
    const bar = await p.evaluate(() => { const b = document.querySelector(".dela-host").shadowRoot.querySelector("#ready-card [role=progressbar]"); return b ? b.getAttribute("aria-valuenow") + " | " + b.getAttribute("aria-valuetext") : ""; });
    ok(/^Match-ready: 0 of \d+ steps done/m.test(t) && /^0 \| 0 of \d+ steps done$/.test(bar) && t.includes("steps to go."), "the Profile page counts the steps to match-ready on one progress bar: " + bar);
    ok(t.includes("1. Your profile (0 of") && t.includes("3. Your availability (0 of 1)") && t.includes("Availability confirmed in the last 14 days") && !t.includes("2. The Lawfecta Team's check"), "the steps are grouped: the profile items, then availability (the check is left out when it is not required)");
    const shown = await p.evaluate(() => { const n = document.querySelector(".dela-host").shadowRoot.querySelector("#talent-shown"); return n ? n.textContent : ""; });
    ok(shown.startsWith("Attorneys cannot see you in Talent yet.") && / required profile items are still empty/.test(shown) && shown.includes("your availability is not confirmed") && shown.includes("your picture included"), "a profile that is not in Talent says so, with the reasons: " + shown);
    await dela(p).locator("#ready-card .ready-what > summary").click();
    ok((await text(p)).includes("That takes three things: every required profile item is filled, the Lawfecta Team's check has passed, and you confirmed in the last 14 days that you can take work."), "match-ready is defined in plain words on the page");
    await dela(p).locator("#ready-card").getByRole("button", { name: /^Add it: / }).first().click();
    await p.waitForTimeout(700);
    ok(await p.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.activeElement; return !!a && ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "SUMMARY"].includes(a.tagName) && !a.closest("#ready-card"); }), "a step that is not done has a link that jumps to where it is filled in");
    // Step 128: one main category (radio pills), then its specialties, then the tasks of each picked specialty
    // Every box starts folded; its heading shows "!" while something is still to do there (Stacey 2026-12-14)
    const fold0 = await dela(p).evaluate((host) => [...host.shadowRoot.querySelectorAll("#pf-sec-services details.fold")].map((d) => d.id + ":" + (d.open ? "open" : "closed") + ":" + (d.querySelector(".fold-ic").textContent || "-")).join(" "));
    ok(fold0 === "cat-main:closed:! cat-picks:closed:- prof-areas:closed:! pf-tools:closed:! pf-skills:closed:-", "every box starts folded, and the main category shows it needs doing: " + fold0);
    ok((await dela(p).locator("#cat-main > summary").innerText()).includes("Needs your attention.") || (await dela(p).locator("#cat-main .sr").textContent()) === " Needs your attention.", "the mark is read out to screen readers too");
    // Fixed (step 130's finding): "Add it" for tech tools opens the folded Tech tools box and puts the cursor on a control inside it
    const addTools = dela(p).locator("#ready-card").getByRole("button", { name: /^Add it: .*tech tool/i });
    ok(await addTools.count() === 1, "the readiness list has one Add it button for tech tools");
    await addTools.click();
    let jumped = "";
    for (let i = 0; i < 30 && !jumped.startsWith("open:in"); i++) { await p.waitForTimeout(100); jumped = await dela(p).evaluate((host) => { const r = host.shadowRoot, d = r.querySelector("#pf-tools"), a = r.activeElement; let hid = false; for (let n = a && a.parentNode; n && n !== d; n = n.parentNode) if (n.tagName === "DETAILS" && !n.open && a.tagName !== "SUMMARY") hid = true; return (d && d.open ? "open" : "closed") + ":" + (a && d && d.contains(a) && !hid ? "in" : "out:" + (a ? a.tagName + "#" + a.id : "none")); }); }
    ok(jumped === "open:in", "Add it for tech tools opens the Tech tools box and the cursor lands on a control you can see inside it: " + jumped);
    await dela(p).locator("#pf-tools > summary").click();
    ok(await dela(p).evaluate((host) => !host.shadowRoot.querySelector("#pf-tools").open), "the Tech tools box folds again");
    await dela(p).locator("#cat-main > summary").click();
    await dela(p).locator("#cat-picks > summary").click();
    const radios128 = dela(p).getByRole("radiogroup", { name: "Main category", exact: true }).getByRole("radio");
    ok(await radios128.count() === 2 && await dela(p).getByRole("radio", { checked: true }).count() === 0, "the main category is one choice among the website's top categories, none chosen yet");
    await dela(p).getByRole("radio", { name: "Paralegal Services", exact: true }).click();
    t = await waitFor(p, "2. Specialties in Paralegal Services");
    ok(await dela(p).getByRole("radio", { name: "Paralegal Services", exact: true }).getAttribute("aria-checked") === "true" && t.includes("Pick a specialty first"), "choosing the main category shows its specialties, and tasks wait for a specialty");
    const fold1 = await dela(p).evaluate((host) => ["cat-main", "cat-specs", "cat-tasks"].map((id) => { const d = host.shadowRoot.querySelector("#" + id); return id + ":" + (d.open ? "open" : "closed") + ":" + (d.querySelector(".fold-ic").textContent || "-"); }).join(" "));
    ok(fold1 === "cat-main:open:✓ cat-specs:open:! cat-tasks:closed:-", "the main category is marked done, its specialties open next and are marked to do: " + fold1);
    ok(await dela(p).getByRole("button", { name: "Family Law", exact: true }).count() === 1 && await dela(p).getByRole("button", { name: "Medical Malpractice Review", exact: true }).count() === 0, "only the main category's specialties are offered");
    await label(p, "Find a specialty or task").fill("discov");
    await dela(p).locator(".cat-suggest li").first().waitFor({ timeout: 5000 });
    const opt = await dela(p).locator(".cat-suggest li").first().innerText();
    ok(opt.includes("Discovery Support") && opt.includes("Paralegal Services › Family Law"), "typing suggests a task with its place in the list: " + opt);
    await label(p, "Find a specialty or task").press("ArrowDown");
    ok(await label(p, "Find a specialty or task").getAttribute("aria-activedescendant") !== null, "the arrow keys move through the suggestions");
    await label(p, "Find a specialty or task").press("Enter");
    t = await waitFor(p, "Family Law › Discovery Support");
    ok(t.includes("Your picks\n1 of 25") || (await dela(p).locator("#cat-picks-n").innerText()) === "1 of 25", "Enter picks it; the count shows the limit");
    // AI review 89: the marks change while the member works
    const markOf = (id) => dela(p).evaluate((host, id) => { const d = host.shadowRoot.querySelector("#" + id); return (d.open ? "open" : "closed") + ":" + (d.querySelector(".fold-ic").textContent || "-") + ":" + d.querySelector(".fold-sum").textContent; }, id);
    // AI review 97: wait for the mark itself to change, not a fixed time
    const markBecomes = async (id, want) => { for (let i = 0; i < 60; i++) { const m = await markOf(id); if (want(m)) return m; await p.waitForTimeout(50); } return await markOf(id); };
    ok(await markOf("cat-tasks") === "open:✓:Discovery Support" && (await markOf("cat-specs")).startsWith("open:✓:Family Law"), "a task picked by search opens 3. Tasks, and both boxes turn to a tick with what is picked: " + await markOf("cat-tasks"));
    await dela(p).locator("#prof-areas > summary").click();
    await dela(p).locator("#prof-areas").getByRole("button", { name: "Family law", exact: true }).click();
    await markBecomes("prof-areas", (m) => m === "open:✓:Family law");
    ok(await markOf("prof-areas") === "open:✓:Family law" && (await dela(p).locator("#prof-areas-n").innerText()) === "1 picked" && !(await dela(p).locator("#prof-areas").evaluate((d) => d.classList.contains("needs"))), "picking a first practice area turns its red ! into a tick, with the count and the name");
    await dela(p).locator("#prof-areas").getByRole("button", { name: "Family law", exact: true }).click();
    await markBecomes("prof-areas", (m) => m.startsWith("open:!:"));
    ok((await markOf("prof-areas")).startsWith("open:!:") && await dela(p).locator("#prof-areas").evaluate((d) => d.classList.contains("needs")), "removing it brings the red ! back");
    await dela(p).locator("#pf-tools > summary").click();
    await dela(p).getByLabel("I do not use specific legal tech tools").check();
    await markBecomes("pf-tools", (m) => m.startsWith("open:✓:"));
    ok(await markOf("pf-tools") === "open:✓:You do not use specific legal tech tools", "ticking I do not use specific legal tech tools turns the red ! into a tick: " + await markOf("pf-tools"));
    await dela(p).getByLabel("I do not use specific legal tech tools").uncheck();
    await dela(p).locator("#prof-areas > summary").click();
    await dela(p).locator("#pf-tools > summary").click();
    ok(await dela(p).getByRole("group", { name: "Tasks in Family Law", exact: true }).count() === 1 && await dela(p).getByRole("button", { name: "Family Law", exact: true }).getAttribute("aria-pressed") === "true", "the task's specialty shows as picked, with its tasks in a group of their own");
    // AI review 97: first prove the list shows for a word inside the main category, then that it goes for one outside it
    await label(p, "Find a specialty or task").fill("civil");
    await dela(p).locator(".cat-suggest li").first().waitFor({ state: "visible", timeout: 5000 });
    await label(p, "Find a specialty or task").fill("chronology");
    const gone = async () => await dela(p).locator(".cat-suggest li").count() === 0 || await dela(p).locator(".cat-suggest").isHidden();
    for (let i = 0; i < 60 && !(await gone()); i++) await p.waitForTimeout(50);
    await p.waitForTimeout(400);
    ok(await gone(), "the search offers nothing outside the main category");
    await label(p, "Find a specialty or task").fill("");
    await click(p, "Clio");
    await waitFor(p, "2 of 2 picked");
    await click(p, "Family Law");
    t = await waitFor(p, "Removed Family Law and its 2 tasks.");
    ok(t.includes("None picked yet."), "removing a specialty removes its tasks, and says so");
    await click(p, "Family Law");
    await click(p, "Discovery Support");
    t = await waitFor(p, "Family Law › Discovery Support");
    ok((await dela(p).locator("#cat-picks-n").innerText()) === "2 of 25", "a specialty and one of its tasks are two picks");
    // Changing the main category with picks asks first, on the page (no browser pop-up)
    await dela(p).getByRole("radio", { name: "Legal Nurse & Medical Records", exact: true }).click();
    t = await waitFor(p, "Switch your main category to Legal Nurse & Medical Records? Your 2 picks under Paralegal Services will be removed.");
    await click(p, "Keep Paralegal Services");
    t = await waitGone(p, "Switch your main category to");
    ok((await dela(p).locator("#cat-picks-n").innerText()) === "2 of 25" && t.includes("2. Specialties in Paralegal Services"), "Keep leaves the main category and the picks as they were");
    await dela(p).getByRole("radio", { name: "Legal Nurse & Medical Records", exact: true }).click();
    await click(p, "Switch to Legal Nurse & Medical Records");
    t = await waitFor(p, "2. Specialties in Legal Nurse & Medical Records");
    ok(t.includes("None picked yet."), "Switch changes the main category and removes the old picks");
    await dela(p).getByRole("radio", { name: "Paralegal Services", exact: true }).click();
    await waitFor(p, "2. Specialties in Paralegal Services");
    ok(await dela(p).locator("#cat-switch").count() === 0, "with no picks, the main category changes without a question");
    await click(p, "Family Law");
    await click(p, "Discovery Support");
    await waitFor(p, "Family Law › Discovery Support");
    await p.screenshot({ path: path.join(SHOTS, "categories-profile.png"), fullPage: true });
    // Step 18 part 3: a ready-made picture, from one compact group of choices
    // Michelle's sign-up test (2026-12-04): with no photo at all, the pictures are shown open beside "Upload a photo"
    const noPhoto = await dela(p).evaluate((host) => { const r = host.shadowRoot, d = r.querySelector("#prof-avatars"); return { open: !!d && d.open, sum: d ? d.querySelector("summary").textContent : "", up: (r.querySelector("#photo-upload") || {}).textContent || "" }; });
    ok(noPhoto.open && noPhoto.sum === "Add a photo: upload one, or choose a ready-made picture (48)" && noPhoto.up === "Upload a photo", "with no photo, \"Upload a photo\" and the ready-made pictures are both shown, the pictures open: " + JSON.stringify(noPhoto));
    const radios = dela(p).locator("#prof-avatars").getByRole("radio");
    ok(await radios.count() === 48 && (await text(p)).includes("It is never treated as a photo of you"), "all the ready-made pictures are offered in one group, with what they are not");
    await dela(p).locator("#prof-avatars").getByRole("radio", { name: "Ready-made picture 48 of 48", exact: true }).click();
    await waitFor(p, "A ready-made picture. It is an illustration, not a photo of you.");
    ok(await dela(p).locator("#prof-avatars").getByRole("radio", { name: "Ready-made picture 48 of 48", exact: true }).getAttribute("aria-checked") === "true" && await dela(p).locator("#prof-avatars").getByRole("radio", { checked: true }).count() === 1, "one picture is chosen and marked");
    ok((await text(p)).includes("This picture is not saved yet.") && await dela(p).locator("#photo-pending").getByRole("button", { name: "Save my picture", exact: true }).count() === 1, "choosing a picture says it is not saved yet and offers \"Save my picture\" right there");
    await dela(p).locator("#prof-avatars").getByRole("radio", { name: "Ready-made picture 48 of 48", exact: true }).focus();
    await p.keyboard.press("ArrowLeft");
    ok(await p.evaluate(() => document.querySelector(".dela-host").shadowRoot.activeElement.getAttribute("aria-label")) === "Ready-made picture 47 of 48", "the arrow keys move between the pictures");
    // The button reads "Save" or "Save and update my directory listing" (Step 115: no "DELA only" save)
    await dela(p).locator("#photo-pending").getByRole("button", { name: "Save my picture", exact: true }).click();
    await waitFor(p, "Profile saved, with your picture.", 10000);
    ok(await dela(p).locator("#photo-pending").count() === 0, "after saving, the not-saved note is gone");
    const saved = (await sql(`select body->'categories' c from member_profiles where side = 'freelancer' and person_id = (select id from people where bd_member_id = ${FL3})`))[0];
    ok(saved && JSON.stringify(saved.c) === JSON.stringify(["s308", "s327"]), "Save keeps the picks in order: " + JSON.stringify(saved && saved.c));
    ok((await sql(`select body->>'category_top' t from member_profiles where side = 'freelancer' and person_id = (select id from people where bd_member_id = ${FL3})`))[0].t === "p40", "Save keeps the main category (step 128)");
    ok((await sql(`select body->>'avatar' a from member_profiles where side = 'freelancer' and person_id = (select id from people where bd_member_id = ${FL3})`))[0].a === "jimis-avatar-icons-collection-48.png", "Save keeps the chosen picture");
    // A pick made before step 128 outside the main category stays, shown with its full path and a note
    await sql(`update member_profiles set body = jsonb_set(body, '{categories}', '["s308", "s327", "s275"]') where side = 'freelancer' and person_id = (select id from people where bd_member_id = ${FL3}); select 1`);
    await p.reload();
    t = await waitFor(p, "1 pick is outside your main category", 15000);
    ok(await dela(p).locator("#cat-picks").evaluate((d) => !d.open && d.classList.contains("needs")), "after a reload the boxes are folded again, and Your picks is marked to do");
    await dela(p).locator("#cat-picks > summary").click();
    t = await waitFor(p, "Picks shown with their full path are outside your main category.");
    ok(t.includes("Legal Nurse & Medical Records › Medical Malpractice Review › Medical Chronology Creation") && t.includes("2. Specialties in Paralegal Services"), "an older pick outside the main category is kept, named in full, and the main category stays");
    // AI review 86: the limits. At the most picks (the setting profile.categories_max), one more is refused with a message
    // and nothing changes; at the most practice areas (the form limit), the same
    const maxWas = (await sql("select value::text v from settings where key = 'profile.categories_max'"))[0].v;
    const PA = ["Bankruptcy", "Business and corporate", "Civil litigation", "Criminal defense", "Employment and labor", "Estate planning and probate", "Family law", "Immigration", "Insurance defense", "Intellectual property", "Landlord and tenant", "Personal injury", "Real estate", "Tax", "Social Security disability"];
    await sql(`update settings set value = '3' where key = 'profile.categories_max'; update member_profiles set body = jsonb_set(body, '{practice_areas}', '${JSON.stringify(PA)}') where side = 'freelancer' and person_id = (select id from people where bd_member_id = ${FL3}); select 1`);
    try {
      await p.reload();
      await waitFor(p, "3 of 3", 15000);
      await dela(p).locator("#cat-specs > summary").click();
      await dela(p).getByRole("button", { name: "Civil Litigation", exact: true }).click();
      t = await waitFor(p, "You can pick up to 3 specialties and tasks. Remove one first.");
      ok(await dela(p).getByRole("button", { name: "Civil Litigation", exact: true }).getAttribute("aria-pressed") !== "true" && await dela(p).locator("#cat-picks-n").innerText() === "3 of 3" && !(await dela(p).locator("#cat-tasks").evaluate((d) => d.innerText)).includes("Relativity"), "at the most picks, one more is refused with a message and nothing is added");
      await dela(p).locator("#prof-areas > summary").click();
      ok((await dela(p).locator("#prof-areas-n").innerText()) === PA.length + " picked", "the practice areas box counts the picks");
      await dela(p).locator("#prof-areas").getByRole("button", { name: "Consumer protection", exact: true }).click();
      t = await waitFor(p, "You can pick up to " + PA.length + " practice areas. Remove one first.");
      ok(await dela(p).locator("#prof-areas").getByRole("button", { name: "Consumer protection", exact: true }).getAttribute("aria-pressed") !== "true" && (await dela(p).locator("#prof-areas-n").innerText()) === PA.length + " picked", "at the most practice areas, one more is refused with a message and does not look picked");
    } finally {
      await sql(`update settings set value = '${maxWas}' where key = 'profile.categories_max'; select 1`);
    }
    // With the switch off, members keep the older picker (step 128 is for the Lawfecta Team first)
    await sql("update feature_switches set state = 'off' where key = 'skills_layout'; select 1");
    await p.reload();
    t = await waitFor(p, "Lawfecta categories", 15000);
    ok(!t.includes("1. Your main category") && t.includes("What you support"), "switch skills_layout off: the older Services & skills layout");
    // AI review 108: the older layout, which every member keeps until the switch is on for everyone, has the same practice
    // area limit: at the most practice areas one more is refused with a message, and the pill does not look picked
    await dela(p).locator("#prof-areas > summary").click();
    await dela(p).locator("#prof-areas").getByRole("button", { name: "Consumer protection", exact: true }).click();
    t = await waitFor(p, "You can pick up to " + PA.length + " practice areas. Remove one first.");
    ok(await dela(p).locator("#prof-areas").getByRole("button", { name: "Consumer protection", exact: true }).getAttribute("aria-pressed") !== "true" && (await dela(p).locator("#prof-areas > summary").innerText()).startsWith("Practice areas (" + PA.length + " selected)"), "the older layout refuses a practice area past the limit with a message, and the pill does not look picked");
    await sql("update feature_switches set state = 'everyone' where key = 'skills_layout'; select 1");
    // Fixed (41fc8f85; AI review 108): a link on Home into a folded box opens that box on the Profile page and puts the
    // cursor on a control a person can see inside it (prof.focusIn). Tech tools are still to do for this freelancer.
    const nudgesWas = (await sql("select state from feature_switches where key = 'onboarding_nudges'"))[0];
    await sql("update feature_switches set state = 'off' where key = 'onboarding_nudges'; select 1");
    try {
      await p.goto(`${BASE}/page/DELA-App?uid=${FL3}&plan=&tab=home`);
      await waitFor(p, "Complete your profile", 15000);
      // The card shows the first few steps; "View all N remaining details" shows the rest
      const allSteps = dela(p).getByRole("button", { name: /^View all \d+ remaining details$/ });
      if (await allSteps.count()) await allSteps.click();
      const homeTools = dela(p).getByRole("button", { name: /^Tech tools you use/ });
      ok(await homeTools.count() === 1, "Home lists tech tools as a step to do, with a link: " + (await homeTools.count() === 1 ? "" : (await text(p)).slice(0, 1500)));
      await homeTools.click();
      let homeJump = "";
      for (let i = 0; i < 40 && homeJump !== "open:in:seen"; i++) {
        await p.waitForTimeout(100);
        homeJump = await dela(p).evaluate((host) => {
          const r = host.shadowRoot, d = r.querySelector("#pf-tools"), a = r.activeElement;
          if (!d) return "no Tech tools box";
          let hid = false;
          for (let n = a && a.parentNode; n && n !== d; n = n.parentNode) if (n.tagName === "DETAILS" && !n.open && a.tagName !== "SUMMARY") hid = true;
          const box = a ? a.getBoundingClientRect() : null;
          const seen = !!box && box.height > 0 && box.bottom > 0 && box.top < window.innerHeight;
          return (d.open ? "open" : "closed") + ":" + (a && d.contains(a) && !hid ? "in" : "out:" + (a ? a.tagName + "#" + a.id : "none")) + ":" + (seen ? "seen" : "not seen");
        });
      }
      ok(homeJump === "open:in:seen", "the Home link for tech tools opens the Profile page with the Tech tools box open and the cursor on a control you can see inside it: " + homeJump);
    } finally {
      if (nudgesWas) await sql(`update feature_switches set state = '${nudgesWas.state}' where key = 'onboarding_nudges'; select 1`);
    }
    await s.ctx.close();

    // ---------- Attorney: Talent ----------
    s = await open(browser, "DELA-App", ATT, "&tab=talent"); p = s.page;
    t = await waitFor(p, "Find a freelancer", 15000);
    t = await waitFor(p, "Fern Family", 10000);
    ok(t.includes("Nia Nurse") && !t.includes("Paralegal Services: Discovery Support, Clio"), "results list everyone match-ready, on short cards without the long category lines (step 29)");
    ok(!t.includes("Tech tool") && !t.includes("Choose a category first"), "the old free-text boxes are gone and no filter waits for another");
    // Step 22 (mockup 02): five filters that each work on their own, and the match-ready help
    ok(await label(p, "Practice area / Specialty").isEnabled() && await label(p, "Services / Tasks").isEnabled() && await label(p, "Software").isEnabled() && await label(p, "State / Jurisdiction").isEnabled(), "every filter can be used without choosing a category first");
    ok(await label(p, "Software").locator("option", { hasText: "Filevine" }).count() === 1, "the Software filter lists the software names");
    // Step 29 (Stacey's review of 2026-11-13): one short introduction, and the filters wait behind "Filters (0)"
    ok(t.includes("Find verified legal professionals to support your practice.") && !t.includes("A posted gig is required to invite"), "one short introduction; the invitation rule is not above the search");
    const fBtn = dela(p).locator("#talent-filters-btn");
    ok((await fBtn.innerText()).trim() === "Filters (0)" && await fBtn.getAttribute("aria-expanded") === "false" && await dela(p).locator("#talent-filters").isHidden() && !t.includes("Practice area / Specialty"), "the filters are closed at first, and the button counts none in use");
    ok(await dela(p).getByRole("button", { name: "Clear filters", exact: true }).isVisible() && await dela(p).getByRole("button", { name: "Reset", exact: true }).count() === 0, "Search freelancers and Clear filters sit in one row with Filters");
    ok(!t.includes("Dela AI actions:"), "the usage line is not under the Talent results");
    ok(await fBtn.locator("svg").count() === 1, "the Filters button carries a filter icon (Stacey 2026-11-17)");
    await fBtn.click();
    ok(await fBtn.getAttribute("aria-expanded") === "true" && await label(p, "Category").isVisible() && await dela(p).getByRole("button", { name: "Apply filters", exact: true }).isVisible(), "Filters opens the five filters, with Apply filters");
    const mrBtn = dela(p).getByRole("button", { name: "What does match-ready mean?" });
    ok(await mrBtn.getAttribute("aria-expanded") === "false", "the match-ready help starts closed");
    await mrBtn.click();
    t = await waitFor(p, "Match-ready does not guarantee qualifications, fit or availability for a particular project.");
    ok(await mrBtn.getAttribute("aria-expanded") === "true" && t.includes("Confirmed their availability within the last 14 days") && t.includes("Passed the Lawfecta Team's member check"), "a click pins the match-ready help open, with the real number of days");
    await p.keyboard.press("Escape");
    ok(await mrBtn.getAttribute("aria-expanded") === "false" && await dela(p).locator("#mr-panel").isHidden(), "Escape closes the match-ready help");
    ok(await fernStar(p) === 0, "a freelancer with no reviews shows no star");
    // Automated accessibility rules (axe-core: WCAG 2.0, 2.1 and 2.2, levels A and AA), and a phone 320 wide
    const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
    const axe = async (page, sel, what) => {
      if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
      const v = await page.evaluate(async (s) => {
        const r = await window.axe.run({ include: [[".dela-host", s]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
        return r.violations.map((x) => x.id + " (" + x.impact + "): " + x.nodes.slice(0, 3).map((n) => n.target.join(" ") + " [" + (n.failureSummary || "").split("\n").slice(1, 3).join("; ").slice(0, 160) + "]").join(" || "));
      }, sel);
      ok(v.length === 0, "accessibility rules pass on " + what + (v.length ? ": " + v.join(" ### ") : ""));
    };
    await axe(p, ".talent-page", "the Talent search page");
    const wide = p.viewportSize();
    await p.setViewportSize({ width: 320, height: 720 }); await p.waitForTimeout(200);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "Talent fits a phone 320 wide with no sideways scrolling");
    const fernPhone = dela(p).locator(".talent-card", { hasText: "Fern Family" });
    ok(await fernPhone.getByRole("button", { name: "View profile" }).isVisible() && await fernPhone.getByRole("button", { name: "Invite to gig" }).isVisible(), "on a phone the card keeps View profile and Invite to gig");
    await p.setViewportSize(wide); await p.waitForTimeout(200);
    // Step 18: each card has two actions only, and an invitation needs a posted gig chosen first
    const fern = dela(p).locator(".talent-card", { hasText: "Fern Family" });
    const btns = await fern.getByRole("button").allInnerTexts();
    ok(btns.join("|") === "View profile|Invite to gig", "a result card has two buttons only: " + btns.join("|"));
    ok(t.includes("✓ Verified member") && !t.includes("No reviews yet") && !t.includes("It does not hire them or award the work.") && await fern.getByRole("combobox").count() === 0, "a card says Verified member, and has no gig list, no repeated rule and no empty reviews line");
    ok(await fern.locator(".talent-tag").count() <= 3, "a card shows at most three tags");
    ok((await fern.locator(".talent-facts").innerText()).includes("Availability confirmed "), "a card says when availability was last confirmed (review note 8)");
    // No posted gig: the invitation step says so, and nothing can be sent
    await fern.getByRole("button", { name: "Invite to gig" }).click();
    await waitFor(p, "Invite Fern Family to submit a proposal");
    t = await waitFor(p, "Post a gig in Projects first.");
    ok(await dela(p).getByRole("button", { name: "Send invitation to submit a proposal" }).isDisabled() && t.includes("Nobody is hired at this step."), "with no posted gig the invitation step explains and the send button is off");
    await click(p, "Cancel");
    await waitFor(p, "Fern Family");
    const org = (await sql(`select dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') o, (select id from people where bd_member_id = ${ATT}) a`))[0];
    const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type) values ('${org.o}', 'Category gig', 'approved', 1, 1, 100, 'cat-pb', '${org.a}', 'sop') returning id`))[0].id;
    await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, request_id) values ('${org.o}', '${org.a}', '${pb}', 1, 'Organize discovery responses', '{}', 30000, 40000, 'open', 'cat-gig'),
      ('${org.o}', '${org.a}', '${pb}', 1, 'A draft nobody should see', '{}', 30000, 40000, 'draft', 'cat-gig2'); select 1`);
    await click(p, "Search freelancers");
    await waitFor(p, "Fern Family");
    // Step 18 part 3 and step 29: "Invite to gig" opens the review step, where the gig is chosen; nothing is sent until
    // the attorney confirms there. With one posted gig it is already chosen.
    await fern.getByRole("button", { name: "Invite to gig" }).click();
    await waitFor(p, "Invite Fern Family to submit a proposal");
    t = await waitFor(p, "Proposals close");
    const opts = await label(p, "Existing gig").locator("option").allInnerTexts();
    ok(opts.join("|") === "Select one of your posted gigs|Organize discovery responses", "the list holds only posted gigs open for proposals: " + opts.join("|"));
    ok(t.includes("2. Review the gig") && t.includes("Organize discovery responses") && t.includes("Budget") && t.includes("Nobody is hired at this step.") && t.includes("It does not hire them, award the work or create anything to pay."), "the review step shows the gig, its budget and that nobody is hired");
    ok(await label(p, "Existing gig").inputValue() !== "" && (await sql("select count(*)::int n from gig_invitations i join gigs g on g.id = i.gig_id where g.request_id = 'cat-gig'"))[0].n === 0, "the chosen gig is kept, and nothing is sent yet");
    // Step 48: before sending, the page says what the invitation shares and what it does not
    const share = await p.evaluate(() => [...document.querySelector(".dela-host").shadowRoot.querySelectorAll("#share-list li")].map((li) => li.querySelector("b").textContent + " = " + li.querySelector(".badge").textContent));
    ok(t.includes("What Fern Family will be able to see") && share.length === 7 && share[0] === "The gig as freelancers see it = Shared" && share[1] === "The steps for this gig, from your document = Shared" && /^Files attached to this gig = Nothing to share$|file(s)? attached to this gig = Shared$/.test(share[2]) && share[4].endsWith("= Not shared") && share[5] === "Confidential materials = Not shared" && share[6] === "Your payment details = Not shared", "the sharing review lists what is shared and what is not, each in words: " + share.join(" | "));
    ok(t.includes("An invitation gives no access to your own systems") && !t.includes("It holds no client information."), "it says an invitation opens no outside system, and no longer says only the public version is seen");
    await label(p, "Message to the freelancer (optional)").fill("Your discovery experience fits this gig.");
    await click(p, "Send invitation to submit a proposal");
    t = await waitFor(p, "Invitation sent");
    ok(t.includes("Fern Family is invited to send a proposal for") && t.includes("Nobody is hired and nothing is charged until you choose a proposal"), "the confirmation says what was sent and what happens next");
    const sentInv = (await sql(`select i.message, (select count(*)::int from gig_invitations x where x.gig_id = i.gig_id) n from gig_invitations i join gigs g on g.id = i.gig_id where g.request_id = 'cat-gig' and i.freelancer_id = (select id from people where bd_member_id = ${FL2})`))[0];
    ok(sentInv && sentInv.n === 1 && sentInv.message === "Your discovery experience fits this gig." && (await sql("select count(*)::int n from agreements a join gigs g on g.id = a.gig_id where g.request_id = 'cat-gig'"))[0].n === 0, "one invitation with the note, and nobody is hired");
    await click(p, "Back to Talent search");
    await waitFor(p, "Fern Family");
    await fern.getByRole("button", { name: "Invite to gig" }).click();
    await waitFor(p, "Invite Fern Family to submit a proposal");
    await waitFor(p, "Proposals close");
    await click(p, "Send invitation to submit a proposal");
    await waitFor(p, "was already invited");
    await click(p, "Back to Talent search");
    await waitFor(p, "Nia Nurse");
    // A gig that closes while the review step is open: a clear message and no invitation
    const nia = dela(p).locator(".talent-card", { hasText: "Nia Nurse" });
    await nia.getByRole("button", { name: "Invite to gig" }).click();
    await waitFor(p, "Invite Nia Nurse to submit a proposal");
    await waitFor(p, "Proposals close");
    await sql("update gigs set status = 'closed' where request_id = 'cat-gig'; select 1");
    await click(p, "Send invitation to submit a proposal");
    await waitFor(p, "no longer takes proposals, so no invitation was sent");
    ok((await sql(`select count(*)::int n from gig_invitations i join gigs g on g.id = i.gig_id where g.request_id = 'cat-gig'`))[0].n === 1, "a closed gig takes no invitation");
    await click(p, "Cancel");
    await waitFor(p, "Nia Nurse");
    t = await text(p);
    // Step 22: a specialty can be picked with no category chosen; it shows where it sits and searches
    await label(p, "Practice area / Specialty").selectOption({ label: "Family Law" });
    await waitGone(p, "Nia Nurse");
    ok(await label(p, "Category").inputValue() === "p40" && (await text(p)).includes("Fern Family"), "picking a specialty first fills in its category and searches");
    ok((await dela(p).locator("#talent-filters-btn").innerText()).trim() === "Filters (1)", "the Filters button counts the filter in use");
    await click(p, "Clear filters");
    await waitFor(p, "Nia Nurse");
    ok(await label(p, "Category").inputValue() === "" && await label(p, "Practice area / Specialty").inputValue() === "" && (await dela(p).locator("#talent-filters-btn").innerText()).trim() === "Filters (0)", "Clear filters empties the filters and shows everyone again");
    await label(p, SEARCH).fill("chron");
    await dela(p).locator(".cat-suggest li").first().waitFor({ timeout: 5000 });
    await dela(p).locator(".cat-suggest li").first().click();
    t = await waitGone(p, "Fern Family");
    ok(t.includes("Nia Nurse") && t.includes("1 freelancer found"), "picking a suggestion searches that category");
    ok(await label(p, "Category").inputValue() === "p39" && await label(p, "Practice area / Specialty").inputValue() === "s267" && await label(p, "Services / Tasks").inputValue() === "s275", "the three lists show where the picked category sits");
    await label(p, "Category").selectOption({ label: "Paralegal Services" });
    t = await waitFor(p, "Fern Family");
    ok(!t.includes("Nia Nurse"), "a category finds everyone in the categories below it");
    const subs = await label(p, "Practice area / Specialty").locator("option").allInnerTexts();
    ok(subs.join("|") === "Any specialty|Civil Litigation|Family Law", "the specialties are the chosen category's only: " + subs.join("|"));
    await label(p, "Practice area / Specialty").selectOption({ label: "Civil Litigation" });
    t = await waitGone(p, "Fern Family");
    ok(t.includes("No match-ready freelancers fit this search yet."), "an empty result says to try a broader category");
    await click(p, "Clear all");
    t = await waitFor(p, "Nia Nurse");
    ok(t.includes("Fern Family"), "Clear all shows everyone again");
    await label(p, SEARCH).fill("family paralegal");
    await label(p, SEARCH).press("Escape");
    ok(await label(p, SEARCH).inputValue() === "family paralegal", "Escape closes the suggestions and keeps the typed words");
    await label(p, SEARCH).press("Enter");
    t = await waitGone(p, "Nia Nurse");
    ok(t.includes("Fern Family"), "Enter searches the typed words");
    await p.screenshot({ path: path.join(SHOTS, "categories-talent.png"), fullPage: true });

    // ---------- Attorney: the full profile page (step 18 part 2) ----------
    await sql(`update member_profiles set body = body || '{"summary":"I prepare family law filings.","experience":"Paralegal, family law firm, 2019 to now\\nLegal assistant, 2016 to 2019","education":"Paralegal certificate","timezone":"Central","capacity_hours_week":15,
      "practice_areas":["Family law"],"software":["Clio"],"services":[{"title":"Discovery responses","for_whom":"Family law firms","price_from_cents":25000,"price_to_cents":40000,"unit":"fixed"}],"phone":"512-555-0100","website":"https://fern.example.com"}'::jsonb
      where side = 'freelancer' and person_id = (select id from people where bd_member_id = ${FL2}); select 1`);
    await dela(p).locator(".talent-card", { hasText: "Fern Family" }).getByRole("button", { name: "View profile" }).click();
    await waitFor(p, "← Back to Talent search");
    t = await waitFor(p, "At a glance");
    ok(p.url().includes("tab=talent") && p.url().includes("person=") && await dela(p).getByRole("dialog").count() === 0, "View profile opens a page with its own address, not a pop-up");
    await axe(p, ".tp", "the freelancer profile page");
    await p.goBack();
    await waitFor(p, "Find a freelancer");
    await waitFor(p, "Fern Family", 10000);
    ok(!p.url().includes("person=") && await label(p, SEARCH).inputValue() === "family paralegal", "the browser's Back button returns from the profile to the same search");
    await dela(p).locator(".talent-card", { hasText: "Fern Family" }).getByRole("button", { name: "View profile" }).click();
    await waitFor(p, "At a glance");
    ok(t.includes("About") && t.includes("Indicative pricing") && t.includes("Software") && t.includes("What the check covers") && t.includes("I prepare family law filings.") && t.includes("LinkedIn check completed") && t.includes("Experience, education and skills are provided by the member.") && t.includes("No reviews yet") && t.includes("15 hours/week") && !t.includes("Invite for gig:") && await dela(p).locator(".tp-head").getByRole("button", { name: "Invite to gig", exact: true }).count() === 1 && await dela(p).locator(".tp-head").getByRole("combobox").count() === 0, "the page shows who this is, what was checked, the real review state and one Invite to gig button with no gig list");
    ok(!t.includes("512-555") && !t.includes("fern.example.com") && !t.includes("@test.invalid"), "no phone, website or email on the profile");
    const tabs = await dela(p).getByRole("tab").allInnerTexts();
    ok(tabs.join("|") === "Overview|Services|Experience|Reviews", "the sections are tabs of the same page (step 112's Promotions tab is behind its switch, off here), and an empty Work samples tab is left out for an attorney: " + tabs.join("|"));
    await dela(p).getByRole("tab", { name: "Overview" }).focus();
    await p.keyboard.press("ArrowRight");
    t = await waitFor(p, "Services offered");
    ok(await dela(p).getByRole("tab", { name: "Services" }).getAttribute("aria-selected") === "true" && t.includes("Discovery responses") && /250(\.00)? to \$?400/.test(t.replace(/,/g, "")), "the arrow keys move between tabs; services show their price range");
    await dela(p).getByRole("tab", { name: "Experience", exact: true }).click();
    t = await waitFor(p, "Professional experience");
    ok(t.includes("Paralegal, family law firm, 2019 to now") && t.includes("Paralegal certificate") && t.includes("Experience and qualifications are provided by the member."), "experience and education in sections, with what is and is not checked");
    await dela(p).getByRole("tab", { name: "Reviews" }).click();
    await waitFor(p, "A review can only be left after a completed Lawfecta engagement");
    ok(await dela(p).locator(".drawer").count() === 0, "reviews are inside the profile, with no drawer");
    await dela(p).getByRole("tab", { name: "Services" }).click();
    t = await waitFor(p, "FIRST10");
    ok(t.includes("FIRST10") && t.includes("10% off the first fixed-fee project.") && !t.includes("A blog article"), "with the step 112 switch off, promotions sit inside Services and come from the website's Promotion posts only");
    await p.reload();
    await waitFor(p, "At a glance", 15000);
    await click(p, "← Back to Talent search");
    t = await waitFor(p, "Find a freelancer");
    ok(!p.url().includes("person="), "the way back leaves the profile's address");
    await s.ctx.close();
    s = await open(browser, "DELA-App", ATT, "&tab=talent"); p = s.page;
    await waitFor(p, "Fern Family", 15000);
    await label(p, SEARCH).fill("family paralegal");
    await label(p, SEARCH).press("Escape");
    await label(p, SEARCH).press("Enter");
    await waitGone(p, "Nia Nurse");
    await dela(p).locator(".talent-card", { hasText: "Fern Family" }).getByRole("button", { name: "View profile" }).click();
    await waitFor(p, "At a glance");
    await click(p, "← Back to Talent search");
    await waitFor(p, "Fern Family", 10000);
    ok(await label(p, SEARCH).inputValue() === "family paralegal" && !(await text(p)).includes("Nia Nurse"), "back from a profile, the search is as it was");
    // ---------- Step 18 part 4: a conversation before a gig, and a gig made for that freelancer ----------
    await dela(p).locator(".talent-card", { hasText: "Fern Family" }).getByRole("button", { name: "View profile" }).click();
    await waitFor(p, "At a glance");
    // Bookmarks: saved through the website's bookmark system, privately
    const bmBtn = dela(p).locator("#tp-bookmark .bm-btn");
    await dela(p).locator("#tp-bookmark").getByRole("button", { name: "Bookmark Fern Family" }).click();
    // Stacey 2026-11-13: the button turns on and off by itself; no sentence appears beside it
    await waitFor(p, "★ Bookmarked");
    ok(!(await text(p)).includes("Saved to your bookmarks") && (await dela(p).locator("#tp-bookmark [role=status]").innerText()).trim() === "", "bookmarking shows no sentence beside the button");
    ok(await bmBtn.getAttribute("aria-pressed") === "true" && (await bmBtn.innerText()).includes("Bookmarked"), "the Bookmark button saves the freelancer and shows it is on");
    await click(p, "Send message");
    t = await waitFor(p, "A conversation before any gig.");
    ok(t.includes("Fern Family") && t.includes("Messages and an introductory call only: files come with a gig. Nobody is hired here.") && !t.includes("Book a meeting") && await dela(p).getByRole("button", { name: "Book a call", exact: true }).count() === 1 && !t.includes("Open the gig"), "Send message opens a conversation with no gig: messages only, and it says nobody is hired");
    ok((await sql(`select count(*)::int n from threads where intro_attorney = (select id from people where bd_member_id = ${ATT}) and freelancer_person = (select id from people where bd_member_id = ${FL2})`))[0].n === 1, "one conversation before a gig exists for the two");
    await click(p, "Create a gig for Fern Family");
    t = await waitFor(p, "You are creating a gig for Fern Family.");
    ok(t.includes("the invitation to Fern Family opens next"), "the gig is made for that freelancer: after posting, the invitation opens");
    await s.ctx.close();
    // Step 23: "Book a call" on the profile opens the conversation with the open times; the call hires nobody and needs no gig
    await sql(`insert into meeting_availability (person_id) select id from people where bd_member_id = ${FL2} on conflict (person_id) do nothing; select 1`);
    s = await open(browser, "DELA-App", ATT, "&tab=talent"); p = s.page;
    await waitFor(p, "Fern Family", 15000);
    await dela(p).locator(".talent-card", { hasText: "Fern Family" }).getByRole("button", { name: "View profile" }).click();
    await waitFor(p, "At a glance");
    ok(await dela(p).locator(".talent-card").count() === 0 && await dela(p).locator(".tp-head").getByRole("button", { name: "Book a call", exact: true }).count() === 1, "Book a call is on the profile, not on the result cards");
    await dela(p).locator(".tp-head").getByRole("button", { name: "Book a call", exact: true }).click();
    t = await waitFor(p, "Book an introductory call", 15000);
    t = await waitFor(p, "It hires nobody, costs nothing and creates no gig.");
    await dela(p).locator("#book-panel .slot").first().waitFor({ timeout: 10000 });
    await dela(p).locator("#book-panel .slot").first().click();
    await dela(p).locator("#book-panel").getByRole("button", { name: "Review booking", exact: true }).click();
    t = await waitFor(p, "Fern Family: Introductory call", 15000);
    const callRow = (await sql(`select m.status, m.gig_id, (m.intro_thread is not null) t from meetings m where m.attorney_person = (select id from people where bd_member_id = ${ATT}) and m.freelancer_person = (select id from people where bd_member_id = ${FL2}) order by m.created_at desc limit 1`))[0];
    ok(callRow && callRow.status === "confirmed" && callRow.gig_id === null && callRow.t === true, "the introductory call is booked on the conversation, with no gig: " + JSON.stringify(callRow));
    // Step 24: the meeting leads back to its conversation, which shows the booked call and offers a gig for this freelancer
    ok(await dela(p).getByRole("button", { name: "Create a gig for Fern Family", exact: true }).count() === 1 && (await text(p)).includes("An introductory call before any gig. Nobody is hired by it."), "the meeting says it is an introductory call and offers a gig for this freelancer");
    await click(p, "Open the conversation");
    t = await waitFor(p, "An introductory call is booked for");
    ok(await dela(p).getByRole("button", { name: "Open the meeting", exact: true }).count() === 1 && await dela(p).getByRole("button", { name: "Book a call", exact: true }).count() === 0, "the conversation shows the booked call and does not offer a second one");
    await sql(`update meetings set status = 'canceled', cancel_reason = 'test' where intro_thread is not null and attorney_person = (select id from people where bd_member_id = ${ATT}); select 1`);
    await s.ctx.close();
    // ChatGPT check 4, 2026-11-17: in the attorney's own Inbox the introduction read "Introduction from" their own firm
    s = await open(browser, "DELA-App", ATT, "&tab=inbox"); p = s.page;
    t = await waitFor(p, "Your introduction to Fern Family", 15000);
    ok(!t.includes("Introduction from"), "the attorney's Inbox names an introduction from their side: Your introduction to the freelancer");
    await s.ctx.close();
    // Talent, bookmarked only
    s = await open(browser, "DELA-App", ATT, "&tab=talent"); p = s.page;
    await waitFor(p, "Nia Nurse", 15000);
    await dela(p).locator("#talent-filters-btn").click();
    await dela(p).getByLabel("Bookmarked only (freelancers you saved)").check();
    t = await waitGone(p, "Nia Nurse");
    ok(t.includes("Fern Family") && t.includes("1 freelancer found") && await dela(p).getByRole("button", { name: "Remove filter: Bookmarked" }).count() === 1 && await dela(p).locator(".talent-marked").count() === 1, "Bookmarked only shows the saved freelancers, as a removable filter, each marked");
    // Stacey 2026-11-13: "Your bookmarks" clears the other filters and lists every bookmarked freelancer
    await dela(p).getByRole("button", { name: "Remove filter: Bookmarked" }).click();
    await waitFor(p, "Nia Nurse", 15000);
    await label(p, SEARCH).fill("nurse");
    await click(p, "★ Your bookmarks");
    t = await waitGone(p, "Nia Nurse");
    ok(t.includes("Fern Family") && t.includes("1 freelancer found") && await label(p, SEARCH).inputValue() === "" && await dela(p).getByLabel("Bookmarked only (freelancers you saved)").isChecked(), "Your bookmarks lists the bookmarked freelancers with the other filters cleared");
    // Stacey 2026-11-17: a "Bookmarks" tab next to "My bench" lists the bookmarked freelancers
    await dela(p).getByRole("tab", { name: /^Bookmarks/ }).click();
    // The tab itself reads "Bookmarks (1)", so wait for the list under it, not for those words
    await dela(p).locator("#talent-bookmarks .talent-card").first().waitFor({ timeout: 10000 });
    t = await text(p);
    ok(t.includes("Fern Family") && !t.includes("Nia Nurse") && !t.includes("Find a freelancer") && await dela(p).locator("#talent-bookmarks .talent-card").count() === 1 && await dela(p).getByRole("tab", { name: /^Bookmarks/ }).getAttribute("aria-selected") === "true", "the Bookmarks tab lists only the bookmarked freelancers, on the same cards");
    ok((await dela(p).getByRole("tab", { name: /^Bookmarks/ }).innerText()).trim() === "Bookmarks (1)", "the tab itself says how many are bookmarked");
    ok((await dela(p).locator("#talent-bookmarks .talent-card").getByRole("button").allInnerTexts()).join("|") === "View profile|Invite to gig|Add tags and a note", "a bookmark card has the same two buttons, and the button for tags and a note");
    // Step 74 (Stacey 2026-11-20): tags and a private note on a bookmark, and filters by tag and by the three category levels
    ok(t.includes("No tags or note yet.") && t.includes("Filter your bookmarks") && (await dela(p).locator("#bm-tag option").allInnerTexts()).join("|") === "No tags yet", "a bookmark starts with no tags, and the filter says there are none yet");
    await dela(p).getByRole("button", { name: "Add tags and a note for Fern Family" }).click();
    await dela(p).getByLabel("Tags for Fern Family").fill("Probate, probate , Fast replies");
    await dela(p).getByLabel("Private note").fill("Great with deadlines.");
    ok((await text(p)).includes("Only you see your tags and note. The freelancer is not told."), "the editor says who sees the tags and the note, where the member types");
    await click(p, "Save tags and note");
    t = await waitFor(p, "Great with deadlines.");
    ok((await dela(p).locator("#talent-bookmarks .talent-card .bm-tag").allInnerTexts()).join("|") === "Probate|Fast replies" && t.includes("Edit tags and note"), "the saved tags and note show on the card; a tag typed twice counts once");
    ok((await dela(p).locator("#bm-tag option").allInnerTexts()).join("|") === "Any tag|Fast replies|Probate", "the tag filter lists the member's tags");
    await dela(p).locator("#bm-tag").selectOption({ label: "Probate" });
    t = await waitFor(p, "Tag: Probate");
    ok(t.includes("Bookmarks (1)") && await dela(p).locator("#talent-bookmarks .talent-card").count() === 1, "filtering by a tag keeps the freelancers with that tag");
    await dela(p).locator("#bm-top").selectOption({ label: "Legal Nurse & Medical Records" });
    t = await waitFor(p, "None of your bookmarks fit these filters.");
    ok(t.includes("Bookmarks (0)") && t.includes("Legal Nurse & Medical Records") && await dela(p).locator("#talent-bookmarks .talent-card").count() === 0, "a top category that does not fit leaves nobody");
    await dela(p).locator("#bm-top").selectOption({ label: "Paralegal Services" });
    await dela(p).locator("#talent-bookmarks .talent-card").first().waitFor({ timeout: 10000 });
    await dela(p).locator("#bm-sub").selectOption({ label: "Family Law" });
    t = await waitFor(p, "Paralegal Services › Family Law");
    await dela(p).locator("#talent-bookmarks .talent-card").first().waitFor({ timeout: 10000 });
    ok((await text(p)).includes("Bookmarks (1)") && await dela(p).locator("#bm-leaf option").count() > 1, "the category and the specialty filter the bookmarks, and the third level offers its services");
    await click(p, "Clear filters");
    t = await waitGone(p, "Tag: Probate");
    ok(await dela(p).locator("#bm-tag").inputValue() === "" && await dela(p).locator("#bm-top").inputValue() === "" && await dela(p).locator("#talent-bookmarks .talent-card").count() === 1, "Clear filters shows every bookmark again");
    // A tag on the card filters by it; too many tags are refused in plain words
    await dela(p).locator("#talent-bookmarks .talent-card").getByRole("button", { name: "Show only bookmarks tagged Fast replies" }).click();
    await waitFor(p, "Tag: Fast replies");
    await dela(p).getByRole("button", { name: "Edit tags and note for Fern Family" }).click();
    await dela(p).getByLabel("Tags for Fern Family").fill("a,b,c,d,e,f,g,h,i");
    await click(p, "Save tags and note");
    t = await waitFor(p, "That is more than 8 tags. Take some out.");
    await click(p, "Cancel");
    await dela(p).getByRole("button", { name: "Remove filter: Tag: Fast replies" }).click();
    await waitGone(p, "Tag: Fast replies");
    // From the profile: "Tags and note" opens the Bookmarks tab with this freelancer's editor
    await dela(p).locator("#talent-bookmarks .talent-card").getByRole("button", { name: "View profile" }).click();
    await dela(p).locator("#tp-bookmark").getByRole("button", { name: "Tags and note for Fern Family" }).click();
    await dela(p).getByLabel("Tags for Fern Family").waitFor({ timeout: 10000 });
    ok(await dela(p).getByLabel("Tags for Fern Family").inputValue() === "Probate, Fast replies" && await dela(p).getByLabel("Private note").inputValue() === "Great with deadlines.", "Tags and note on a bookmarked profile opens the editor with what was saved");
    await click(p, "Cancel");
    // A bookmarked freelancer who is not taking work right now is still shown, as not available, and can be removed
    await sql(`update member_profiles set availability = 'unavailable' where side = 'freelancer' and person_id = (select id from people where bd_member_id = ${FL2}); select 1`);
    await dela(p).getByRole("tab", { name: /^Bookmarks/ }).click();
    t = await waitFor(p, "Not available right now (1)");
    ok(t.includes("Bookmarks (0)") && await dela(p).locator("#bookmarks-away").getByText("Fern Family").count() === 1 && await dela(p).locator("#bookmarks-away").getByRole("button", { name: "Remove the bookmark for Fern Family" }).count() === 1, "an unavailable bookmark is listed under Not available right now, with Remove bookmark");
    ok(await dela(p).locator("#bookmarks-away .bm-tag").count() === 2 && (await dela(p).locator("#bookmarks-away").innerText()).includes("Great with deadlines."), "a bookmark that is not available keeps its tags and note");
    await sql(`update member_profiles set availability = 'available' where side = 'freelancer' and person_id = (select id from people where bd_member_id = ${FL2}); select 1`);
    await dela(p).getByRole("tab", { name: "Search", exact: true }).click();
    await waitFor(p, "Find a freelancer");
    await s.ctx.close();
    // 10 at a time with "Load more" on the same screen (the size is a setting; 1 here so two people make two pages)
    await sql("update settings set value = '1' where key = 'talent.page_size'; select 1");
    s = await open(browser, "DELA-App", ATT, "&tab=talent"); p = s.page;
    t = await waitFor(p, "Load more freelancers", 15000);
    const total = Number((t.match(/Showing 1 of (\d+) freelancers/) || [])[1] || 0);
    ok(total >= 2 && await dela(p).locator(".talent-card").count() === 1 && t.includes(total + " freelancers found"), "Talent shows one page and says how many there are in all: " + total);
    const firstName = await dela(p).locator(".talent-card h3").first().innerText();
    await click(p, "Load more freelancers");
    await waitFor(p, "Showing 2 of " + total);
    const names = await dela(p).locator(".talent-card h3").allInnerTexts();
    ok(names.length === 2 && names[0] === firstName && names[1] !== firstName && !p.url().includes("page="), "Load more adds the next freelancer under the first, on the same screen: " + names.join(", "));
    ok(await p.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.activeElement; return !!a && a.classList.contains("talent-card") && a.getAttribute("aria-label"); }) === names[1], "after Load more the keyboard is on the first new freelancer");
    await sql("update settings set value = '50' where key = 'talent.page_size'; select 1");
    await s.ctx.close();
    // DELA suggests the freelancers who fit a document; a chat starts from there
    await sql(`update playbooks set practice_area = 'Family law' where request_id = 'cat-pb';
      insert into playbook_versions (playbook_id, version, body, created_by) select id, 1, '{"title":"Category gig","practice_area":"Family law","steps":[{"text":"Open the matter","tool":"Clio"}]}', created_by from playbooks where request_id = 'cat-pb'; select 1`);
    const fitPb = (await sql("select id from playbooks where request_id = 'cat-pb'"))[0].id;
    s = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + fitPb); p = s.page;
    await waitFor(p, "Freelancers who fit this work", 20000);
    t = await waitFor(p, "Why: Family law", 10000);
    ok(t.includes("Fern Family") && t.includes("Uses Clio") && !t.includes("Nia Nurse"), "a document shows the freelancers who fit it, with the reasons");
    await dela(p).locator(".fit-row", { hasText: "Fern Family" }).getByRole("button", { name: "Start a chat" }).click();
    await waitFor(p, "A conversation before any gig.");
    ok((await sql(`select count(*)::int n from threads where intro_attorney is not null and freelancer_person = (select id from people where bd_member_id = ${FL2})`))[0].n === 1, "Start a chat opens the same conversation, not a second one");
    await s.ctx.close();

    // ---------- The Lawfecta Team: the Website categories card ----------
    s = await open(browser, "DELA-Admin", TEAM, "&tab=catalog"); p = s.page;
    t = await waitFor(p, "Website categories", 15000);
    t = await waitFor(p, "2 categories, 3 specialties, 4 tasks, case types and software.", 10000);
    // What started the first copy depends on what ran before this suite (first use, or the daily job), so only the result is checked
    ok(/[23] freelancers have picked categories\./.test(t) && t.includes("Copied: 2 categories, 7 below them"), "the card counts the copy and lists it: " + (t.split("Website categories")[1] || "").slice(0, 500));
    await click(p, "Refresh now");
    t = await waitFor(p, "Copied 2 categories and 7 below them.", 10000);
    const last = (await sql("select source, ok, subs from bd_category_syncs order by at desc limit 1"))[0];
    ok(last.source === "team" && last.ok && last.subs === 7 && t.includes("Copied: 2 categories, 7 below them"), "Refresh now copies the categories again and lists it");
    await s.ctx.close();

    // ---------- Step 69: community. Discussions by audience, Articles on the profile, Recent activity on Home ----------
    await sql("update feature_switches set state = 'everyone' where key = 'community'; select 1");
    try {
      s = await open(browser, "DELA-App", ATT); p = s.page;
      t = await waitFor(p, "Recent activity");
      t = await waitFor(p, "Five intake mistakes");
      ok(t.includes("New promotions and articles from freelancers on Lawfecta.") && t.includes("Article") && t.includes("Promotion") && t.includes("10% off the first project") && !t.includes("555-0199"), "step 69: the attorney's Home shows Recent activity with a promotion and an article, without contact details");
      // Step 152 fix: "View profile" beside an article opens the member's Articles tab (it opened Overview)
      await dela(p).locator("#home-activity-list > div", { hasText: "Five intake mistakes" }).getByRole("button", { name: /^View the profile of / }).click();
      await dela(p).locator("#tp-tab-articles[aria-selected=true]").waitFor({ timeout: 10000 }).catch(() => {});
      ok(await dela(p).locator("#tp-tab-articles").getAttribute("aria-selected") === "true" && p.url().includes("person="), "step 152 fix: \"View profile\" beside an article on Home opens that member's Articles tab, and the address names the member: " + (await dela(p).getByRole("tab").allInnerTexts()).join("|"));
      // Step 152 fix 1 (AI review 152): beside a promotion it opens Overview, and with the new profile page on, an
      // article opens that page's Articles tab with the tab in the address
      await s.ctx.close();
      s = await open(browser, "DELA-App", ATT, "&tab=home"); p = s.page;
      await waitFor(p, "10% off the first project");
      await dela(p).locator("#home-activity-list > div", { hasText: "10% off the first project" }).getByRole("button", { name: /^View the profile of / }).click();
      await dela(p).getByRole("tab", { name: "Overview" }).waitFor({ timeout: 10000 });
      ok(await dela(p).getByRole("tab", { name: "Overview" }).getAttribute("aria-selected") === "true" && p.url().includes("person="), "step 152 fix: \"View profile\" beside a promotion on Home opens that member's Overview");
      await s.ctx.close();
      const tp2Was = (await sql("select state from feature_switches where key = 'talent_profile_v2'"))[0].state;
      await sql("update feature_switches set state = 'everyone' where key = 'talent_profile_v2'; select 1");
      try {
        s = await open(browser, "DELA-App", ATT, "&tab=home"); p = s.page;
        await waitFor(p, "Five intake mistakes");
        await dela(p).locator("#home-activity-list > div", { hasText: "Five intake mistakes" }).getByRole("button", { name: /^View the profile of / }).click();
        await dela(p).locator(".tp2").waitFor({ timeout: 10000 });
        await dela(p).getByRole("tab", { name: "Articles" }).waitFor({ timeout: 10000 });
        ok(await dela(p).getByRole("tab", { name: "Articles" }).getAttribute("aria-selected") === "true" && p.url().includes("ptab=articles") && p.url().includes("person="), "step 152 fix: with the new profile page on, \"View profile\" beside an article opens its Articles tab, and the address names the tab: " + p.url().split("?")[1]);
      } finally { await sql(`update feature_switches set state = '${tp2Was}' where key = 'talent_profile_v2'; select 1`); }
      await s.ctx.close();
      s = await open(browser, "DELA-App", ATT, "&tab=community"); p = s.page;
      t = await waitFor(p, "Talk with other members.");
      const boards = await dela(p).locator("#com-boards [role=tab]").allInnerTexts();
      ok(boards.join("|") === "Everyone|Attorney room|Help with Lawfecta", "step 69: an attorney has Everyone, Attorney room and Help with Lawfecta, and no Freelancer lounge: " + boards.join("|"));
      await dela(p).getByText("Start a topic in Everyone").click();
      await dela(p).locator("#com-post").click();
      await waitFor(p, "Write a title of 3 to 160 letters.");
      await dela(p).locator("#com-title").fill("What makes a good handoff?");
      await dela(p).locator("#com-text").fill("Tell me what you wish attorneys wrote down. Reach me at ann@example.com.");
      await dela(p).locator("#com-post").click();
      t = await waitFor(p, "No replies yet");
      ok(t.includes("What makes a good handoff?") && t.includes("[removed]") && !t.includes("ann@example.com") && t.includes("(you)"), "step 69: the topic is posted, and the email address in it was taken out");
      await s.ctx.close();
      s = await open(browser, "DELA-App", FL2, "&tab=community"); p = s.page;
      await waitFor(p, "Talk with other members.");
      const fb = await dela(p).locator("#com-boards [role=tab]").allInnerTexts();
      ok(fb.join("|") === "Everyone (1)|Freelancer lounge|Help with Lawfecta", "step 69: a freelancer has Everyone, Freelancer lounge and Help with Lawfecta, and no Attorney room: " + fb.join("|"));
      await dela(p).getByRole("button", { name: "What makes a good handoff?" }).click();
      t = await waitFor(p, "No replies yet");
      ok(/, attorney \|/.test(t) && !t.includes("(you)"), "step 69: the topic names its author by a short name and side");
      await dela(p).locator("#com-reply").fill("The login to the matter file, every time.");
      await dela(p).locator("#com-reply-send").click();
      t = await waitFor(p, "1 reply");
      ok(t.includes("The login to the matter file, every time.") && t.includes("Reply posted."), "step 69: a freelancer replies in Everyone");
      await axe(p, "#community-page", "the Community page");
      await s.ctx.close();
      // Articles on the profile
      s = await open(browser, "DELA-App", ATT, "&tab=talent"); p = s.page;
      await waitFor(p, "Fern Family");
      await dela(p).locator(".talent-card", { hasText: "Fern Family" }).getByRole("button", { name: "View profile" }).click();
      await waitFor(p, "At a glance");
      await dela(p).getByRole("tab", { name: "Articles (1)" }).click();
      t = await waitFor(p, "How I organize a family law file");
      ok(t.includes("Start with the pleadings index.") && !t.includes("fern@example.com") && t.includes("Contact details are not shown."), "step 69: the profile's Articles tab shows the member's article without contact details");
      await s.ctx.close();
    } finally { await sql("update feature_switches set state = 'off' where key = 'community'; select 1"); }

    // ---------- Step 75c: the invitation with its sharing review, the gig draft and the recipient preview, as pages of the Ask DELA workspace ----------
    const sw75 = (await sql("select jsonb_object_agg(key, state) sw from feature_switches where key in ('ask_dela_workspace', 'dela_workspace_v2', 'ai_generation')"))[0].sw;
    await sql("update feature_switches set state = 'everyone' where key in ('ask_dela_workspace', 'dela_workspace_v2', 'ai_generation'); update settings set value = '50' where key = 'talent.page_size'; select 1");
    try {
      // A posted gig of its own, so the invitation has something to invite to whatever the checks above left open
      await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, request_id)
        select g.org_id, g.created_by, g.playbook_id, 1, 'Index the deposition exhibits', '{}', 30000, 40000, 'open', 'cat-gig75' from gigs g where g.request_id = 'cat-gig2' and not exists (select 1 from gigs where request_id = 'cat-gig75'); select 1`);
      s = await open(browser, "DELA-App", ATT, "&tab=talent"); p = s.page;
      await p.setViewportSize({ width: 1500, height: 950 });
      await waitFor(p, "Fern Family");
      const inv0 = (await sql("select count(*)::int n from gig_invitations"))[0].n;
      await dela(p).locator(".talent-card", { hasText: "Fern Family" }).getByRole("button", { name: "Invite to gig" }).click();
      t = await waitFor(p, "Information to be shared", 15000);
      // With more than one posted gig none is chosen yet: the page asks for one, and the two buttons are off
      if (await dela(p).locator("#dw-i-gig").inputValue() === "") {
        ok(await dela(p).locator("#dw-i-go").isDisabled() && await dela(p).locator("#dw-i-save").isDisabled(), "with no gig chosen, nothing can be prepared or reviewed");
        const gigOpts = await dela(p).locator("#dw-i-gig option").allInnerTexts();
        if (!gigOpts.some((x) => x.includes("Index the deposition exhibits"))) throw new Error("FAILED: the posted gig is not offered. The list holds: " + gigOpts.join(" | "));
        await dela(p).locator("#dw-i-gig").selectOption({ label: "Index the deposition exhibits" });
      }
      if (await dela(p).locator("#dw-i-gig").inputValue() !== "" && !(await dela(p).locator("#dw-i-gig option:checked").innerText()).includes("Index the deposition exhibits")) await dela(p).locator("#dw-i-gig").selectOption({ label: "Index the deposition exhibits" });
      await dela(p).locator("#dw-i-share .dw-line").first().waitFor({ timeout: 10000 }).catch(async () => { throw new Error("FAILED: the sharing list did not show. The box says: " + await dela(p).locator("#dw-i-share").innerText()); });
      t = await text(p);
      const shared = await p.evaluate(() => [...document.querySelector(".dela-host").shadowRoot.querySelectorAll("#dw-i-share .dw-line")].map((li) => li.querySelector("b").textContent + " = " + li.querySelector(".dw-tag").textContent));
      ok(t.includes("Invitation & Sharing Review") && t.includes("Prepare invitation") && t.includes("Recipient package preview") && t.includes("Permission checks") && t.includes("Invitation · Not sent") && await dela(p).locator("#dw-i-who").inputValue() === "Fern Family · freelancer", "Invite to gig opens the invitation page of the workspace, for this freelancer");
      ok(shared.length === 7 && shared[0] === "The gig as freelancers see it = Included" && shared[1] === "Selected instructions = Included" && shared[3] === "Your message = Not shared" && shared[6] === "Your payment details = Not shared", "the list says what is included and what is not shared: " + shared.join(" | "));
      ok(t.includes("Preparing an invitation does not send it or grant system access.") && (await dela(p).locator(".top .where").innerText()).replace(/\s+/g, " ").trim() === "Ask Dela AI / Invitation & Sharing Review", "the page says preparing is not sending, and the top bar names it");
      await dela(p).locator("#dw-i-msg").fill("Your discovery experience fits this gig.");
      await dela(p).locator("#dw-i-save").click();
      await waitFor(p, "Prepared draft saved in this browser. Nothing was sent.");
      await dela(p).locator("#dw-i-go").click();
      await dela(p).locator("#dw-i-send").waitFor({ timeout: 8000 });
      t = await text(p);
      ok(t.includes("Check the invitation before you send it") && t.includes("Review before sending") && (await sql("select count(*)::int n from gig_invitations"))[0].n === inv0, "Save prepared draft and Review before sending send nothing");
      await dela(p).locator("#dw-i-edit").click();
      await dela(p).locator("#dw-i-go").waitFor({ timeout: 8000 });
      ok(await dela(p).locator("#dw-i-msg").inputValue() === "Your discovery experience fits this gig.", "Edit goes back with the message kept");
      await dela(p).locator("#dw-i-go").click();
      await dela(p).locator("#dw-i-send").click();
      await dela(p).locator("#invite-done").waitFor({ timeout: 10000 });
      t = await text(p);
      ok((t.includes("Invitation sent") || t.includes("Already invited")) && t.includes("Nobody is hired and nothing is charged until you choose a proposal"), "Send invitation is the one step that sends, and it says what happens next");
      // The gig draft (screen 6) and what the recipient gets (screen 9)
      const dg = (await sql("select id from gigs where request_id = 'cat-gig2'"))[0].id;
      await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=delegate&ws=gig&draft=${dg}`);
      t = await waitFor(p, "Source & scope", 15000);
      ok(t.includes("Create a Gig from Dela AI") && t.includes("Draft · Not published") && t.includes("Before posting") && t.includes("Confirm budget") && await dela(p).locator("#dw-g-title").inputValue() === "A draft nobody should see" && await dela(p).locator("#dw-g-bmin").inputValue() === "300", "the gig draft opens from its address as one form, with its source and the list before posting");
      await dela(p).locator("#dw-g-task").fill("Sort and label the discovery responses.");
      await dela(p).locator("#dw-g-outcome").fill("A labeled set and an index.");
      await dela(p).locator("#dw-g-save").click();
      await waitFor(p, "Draft saved. Nothing is posted.");
      const saved75 = (await sql(`select status, public->>'task' task from gigs where id = '${dg}'`))[0];
      ok(saved75.status === "draft" && saved75.task === "Sort and label the discovery responses.", "Save draft saves and posts nothing");
      await dela(p).locator("#dw-g-review").click();
      t = await waitFor(p, "What successful completion requires", 15000);
      ok(t.includes("Recipient Review & Acceptance") && t.includes("Work package: A draft nobody should see") && t.includes("Your tasks") && t.includes("A labeled set and an index.") && t.includes("Required inputs") && t.includes("Recipient questions") && p.url().includes("ws=preview"), "Review freelancer-facing draft opens the recipient's view, read only");
      const off = dela(p).locator(".dw-off");
      ok(await off.count() === 3 && await off.nth(0).isDisabled() && await off.nth(2).isDisabled() && t.includes("They cannot be used on the recipient's behalf.") && (await sql(`select status from gigs where id = '${dg}'`))[0].status === "draft", "the recipient's buttons are shown switched off, and nothing was posted");
      await dela(p).locator("#dw-p-post").click();
      await waitFor(p, "Post the gig", 15000);
      await s.ctx.close();
    } finally { for (const k of Object.keys(sw75 || {})) await sql(`update feature_switches set state = '${sw75[k]}' where key = '${k}'; select 1`); }

    console.log(`\n${passed} checks passed`);
  } finally {
    if (before) {
      for (const k of Object.keys(before.sw || {})) await sql(`update feature_switches set state = '${before.sw[k]}' where key = '${k}'; select 1`);
      await sql(`update settings set value = '${JSON.stringify(before.li)}'::jsonb where key = 'verify.freelancer_linkedin'; select 1`);
      await sql("update settings set value = '50' where key = 'talent.page_size'; select 1");
    }
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
