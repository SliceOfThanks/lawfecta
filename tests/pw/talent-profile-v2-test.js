// Browser test of step 152 (docs/briefs/step-152-attorney-profile-redesign.md, Stacey 2026-12-24): the freelancer
// profile as an attorney sees it, in the new design (switch talent_profile_v2). Off: today's page, unchanged. On, for an
// attorney: the top card, the tabs with their counts, the right column on every tab ("Connect with ...", "Availability
// & working details", "Trust & reviews", the promotion card), the Overview, the promotion card with "Copy", the
// Portfolio with its preview window (PDF and picture shown, Word not, a refused file, "Download original"), the article
// list with its reading screen, one review count, the open tab in the address, a sparse profile and an agency. On, for
// the owner: "Preview as attorney" is the new page with the three buttons switched off; editing stays on today's page.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/talent-profile-v2-test.js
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
async function open(browser, uid, plan, query, size) {
  const ctx = await browser.newContext({ viewport: size || { width: 1280, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://www.lawfecta.co/**", (r) => r.fulfill({ status: 404, body: "" }));
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${plan}` + (query ? "&" + query : ""));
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
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
async function waitGone(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (!t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: still see \"" + words + "\"");
}
const tabNames = async (p) => (await dela(p).getByRole("tab").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim()).join("|");
const side = (p) => dela(p).locator(".tp2-side");
const main = (p) => dela(p).locator("#tp2-panel");
const ATT = 6520, FL = 6521, SPARSE = 6522, AGENCY = 6523, BARE = 6524, ATT2 = 6525;
const pid = (n) => `(select id from people where bd_member_id = ${n})`;
const SWITCHES = "'flex_gigs', 'profiles', 'talent_search', 'new_layout', 'gig_chat', 'meetings', 'reviews', 'past_client_reviews', 'fl_promotions', 'community', 'profile_documents', 'profile_header', 'profile_menu', 'profile_tabs'";
// A one-page PDF and a one-pixel PNG, small and real
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

(async () => {
  const browser = await chromium.launch();
  const axeSrc = fs.readFileSync(path.join(ROOT, "node_modules", "axe-core", "axe.min.js"), "utf8");
  const axe = async (page, sel, what) => {
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
    const v = await page.evaluate(async (s) => {
      const r = await window.axe.run({ include: [[".dela-host", s]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
      return r.violations.map((x) => x.id + " (" + x.impact + "): " + x.nodes.slice(0, 3).map((n) => n.target.join(" ") + " [" + (n.failureSummary || "").split("\n").slice(1, 3).join("; ").slice(0, 160) + "]").join(" || "));
    }, sel);
    ok(v.length === 0, "accessibility rules pass on " + what + (v.length ? ": " + v.join(" ### ") : ""));
  };
  let s, p, t, was = [], linkedinWas = [];
  try {
    // The suites share one database in GitHub Tests: what this one switches on is put back when it ends
    was = await sql(`select key, state from feature_switches where key in (${SWITCHES}, 'talent_profile_v2')`);
    linkedinWas = await sql("select value::text as value from settings where key = 'verify.freelancer_linkedin'");
    await sql(`update feature_switches set state = 'everyone' where key in (${SWITCHES}); update settings set value = 'false' where key = 'verify.freelancer_linkedin'; select 1`);
    // AI review 152: a second run on the same database starts clean. What an earlier run of this suite left is
    // taken out first (its samples, its past-client reviews), and every insert below is guarded.
    await sql(`delete from past_reviews where request_id in ('00000000-0000-4000-8000-000000152001', '00000000-0000-4000-8000-000000152002');
      delete from past_review_requests where id in ('00000000-0000-4000-8000-000000152001', '00000000-0000-4000-8000-000000152002');
      delete from files where storage_path like 'tp2/%' and purpose = 'profile'; update feature_switches set state = 'off' where key = 'talent_profile_v2'; select 1`);
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Ada Attorney', '${ATT}@test.invalid'), (${FL}, 'Lena Lane', '${FL}@test.invalid'),
        (${SPARSE}, 'Sam Sparse', '${SPARSE}@test.invalid'), (${AGENCY}, 'Gia Group', '${AGENCY}@test.invalid'), (${BARE}, 'Bo Bare', '${BARE}@test.invalid'), (${ATT2}, 'Nell Newlaw', '${ATT2}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = x), 'attorney', 'att_pro', 'staff_grant') from unnest(array[${ATT}, ${ATT2}]) x;
      select dela_ensure_side((select id from people where bd_member_id = x), 'freelancer', 'fl_pro', 'staff_grant') from unnest(array[${FL}, ${SPARSE}, ${AGENCY}, ${BARE}]) x;
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${ATT}, ${FL}, ${SPARSE}, ${AGENCY}, ${BARE}, ${ATT2}]) x where not exists (select 1 from access_list where bd_member_id = x and channel = 'access' and revoked_at is null);
      insert into member_profiles (person_id, side, body, missing, score) select id, 'attorney', '{"firm_name":"Newlaw Office"}', '{}', 100 from people where bd_member_id = ${ATT2} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"Bo","last_name":"Bare","headline":"Legal transcriptionist"}', '{}', 100, now() from people where bd_member_id = ${BARE} on conflict do nothing;
      update side_profiles set verification_state = 'verified', readiness_state = 'match_ready' where person_id = ${pid(BARE)} and side = 'freelancer';
      insert into member_profiles (person_id, side, body, missing, score) select id, 'attorney', '{"firm_name":"Attorney Legal"}', '{}', 100 from people where bd_member_id = ${ATT} on conflict do nothing;
      insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) select id, 'l', 'TX', 'TP${ATT}', 'TP${ATT}', 'A', 'video', 'verified' from people where bd_member_id = ${ATT} and not exists (select 1 from licenses where bar_key = 'TP${ATT}');
      select dela_profile_refresh(${pid(ATT)}, 'attorney');
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"Lena","last_name":"Lane","headline":"Family law paralegal for small firms","firm_name":"Lane Legal Support","state":"CA",
        "summary":"## What I do\\nI prepare family law filings and keep the file in order.\\n- Discovery responses\\n- Financial disclosures","experience":"I have ten years in family law firms. I draft discovery responses and disclosures. I keep a document index for every matter.\\n\\n## Earlier\\nLegal assistant at a two-attorney firm.",
        "education":"Paralegal certificate, ABA approved program","timezone":"Pacific","hours":"9am to 3pm","capacity_hours_week":15,"practice_areas":["Family law","Clio"],"skills":["Discovery responses","Calendaring"],"software":["Clio","MyCase"],
        "services":[{"title":"Discovery responses","for_whom":"Family law firms","price_from_cents":25000,"price_to_cents":40000,"unit":"fixed"},{"title":"Financial disclosures","for_whom":"Solo attorneys","price_from_cents":30000,"price_to_cents":30000,"unit":"fixed"},
          {"title":"Calendar clean-up","for_whom":"","price_from_cents":6000,"unit":"hour"},{"title":"File audit","for_whom":"Small firms"}],"phone":"512-555-0100","website":"https://lena.example.com"}', '{}', 100, now() from people where bd_member_id = ${FL} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"Sam","last_name":"Sparse","headline":"Bookkeeper"}', '{}', 100, now() from people where bd_member_id = ${SPARSE} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"Gia","last_name":"Group","headline":"Intake team for injury firms","summary":"We answer and qualify new calls."}', '{}', 100, now() from people where bd_member_id = ${AGENCY} on conflict do nothing;
      update side_profiles set verification_state = 'verified', readiness_state = 'match_ready' where person_id in (select id from people where bd_member_id in (${FL}, ${AGENCY})) and side = 'freelancer';
      update side_profiles set verification_state = 'pending', readiness_state = 'match_ready' where person_id = ${pid(SPARSE)} and side = 'freelancer';
      update organizations set kind = 'agency', name = 'Group Intake', business_name = 'Group Intake' where id = (select org_id from side_profiles where person_id = ${pid(AGENCY)} and side = 'freelancer'); select 1`);
    // Three samples the member shows (a PDF, a Word file, a picture) and one that is not shown
    const files = await sql(`with o as (select org_id, person_id from side_profiles where person_id = ${pid(FL)} and side = 'freelancer')
      insert into files (org_id, group_id, is_current, name, ext, mime, size_bytes, storage_path, status, check_state, uploaded_by, side, request_id, no_client_info_ticked_at, purpose, shown, created_at)
      select o.org_id, gen_random_uuid(), true, v.name, v.ext, '', v.size, 'tp2/' || v.name, 'ready', 'clear', o.person_id, 'freelancer', 'tp2-' || v.name, now(), 'profile', v.shown, now() - v.age * interval '1 minute'
      from o, (values ('Discovery checklist.pdf', 'pdf', 111616, true, 1), ('Disclosure template.docx', 'docx', 20480, true, 2), ('Index sample.png', 'png', 2048, true, 3), ('Private notes.pdf', 'pdf', 100, false, 4)) v(name, ext, size, shown, age)
      returning id, name`);
    for (const [name, bytes] of [["Discovery checklist.pdf", PDF], ["Disclosure template.docx", Buffer.from("docx")], ["Index sample.png", PNG]]) await fetch(BASE + "/test/storage/up/tp2/" + encodeURIComponent(name), { method: "PUT", body: bytes });
    const lena = (await sql(`select id from people where bd_member_id = ${FL}`))[0].id;

    // ---------- Switch off: today's page, unchanged ----------
    ok((await sql("select state from feature_switches where key = 'talent_profile_v2'"))[0].state === "off", "the switch talent_profile_v2 is created off");
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${lena}&ptab=reviews`); p = s.page;
    t = await waitFor(p, "At a glance");
    ok(await dela(p).locator(".tp2").count() === 0 && await dela(p).locator(".tp-head").count() === 1 && (await tabNames(p)).startsWith("Overview|Services|Promotions (1)|Experience|Work samples") && t.includes("About"), "with the switch off the attorney gets today's page, opened on Overview even when the address names a tab: " + await tabNames(p));
    await s.ctx.close();

    // ---------- Switch on: the attorney's view ----------
    await sql("update feature_switches set state = 'everyone' where key = 'talent_profile_v2'; select 1");
    await sql(`insert into past_review_requests (id, freelancer_person, client_name, email, email_hash, token_hash, status, expires_at) values ('00000000-0000-4000-8000-000000152001', '${lena}', 'Pat Past', 'pat@lawfirm.example', 'h152a', 't152a', 'done', now() + interval '7 days'), ('00000000-0000-4000-8000-000000152002', '${lena}', 'Quinn Past', 'quinn@lawfirm.example', 'h152b', 't152b', 'done', now() + interval '7 days');
      insert into past_reviews (request_id, freelancer_person, reviewer_name, reviewer_state, bar_number, ratings, would_again, body) values
        ('00000000-0000-4000-8000-000000152001', '${lena}', 'Pat Past', 'TX', '24012345', '{"quality":5,"deadlines":5,"communication":4,"followed_playbook":5}', true, 'Careful discovery work over two years.'),
        ('00000000-0000-4000-8000-000000152002', '${lena}', 'Quinn Past', 'CA', '24012346', '{"quality":4,"deadlines":5,"communication":5,"followed_playbook":4}', true, 'Always on time.'); select 1`);
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${lena}`); p = s.page;
    t = await waitFor(p, "How I can help your firm");
    ok(await dela(p).locator(".tp-head").count() === 0 && await dela(p).locator(".tp2").count() === 1 && !t.includes("At a glance"), "with the switch on the attorney gets the new page");
    const top = await dela(p).locator(".tp2-top").innerText();
    ok(await dela(p).locator(".tp2-kicker").textContent() === "Freelancer · Lane Legal Support", "the line above the name says Freelancer and the company: " + await dela(p).locator(".tp2-kicker").textContent());
    ok(top.includes("Lena Lane") && top.includes("Family law paralegal for small firms") && top.includes("LinkedIn check completed") && top.includes("Pacific") && top.includes("15 hours/week") && !top.includes("out of 5"), "the top card: name, headline, the LinkedIn check, time zone and hours, and no star average");
    ok(top.includes("2 reviews") && top.includes("1 current promotion") && !top.includes("Book a call") && !top.includes("Invite to gig"), "the top card links to the reviews and the promotion; the three buttons are not in it");
    ok(await dela(p).locator(".tp2-top").getByRole("button", { name: "Bookmark Lena Lane" }).count() === 1, "Bookmark stays at the top right of the top card");
    ok(await tabNames(p) === "Overview|Services|Promotions 1|Experience|Portfolio 3|Articles 1|Reviews 2", "the tabs, with a count where there is one: " + await tabNames(p));
    ok(!t.includes("512-555") && !t.includes("lena.example.com") && !t.includes("@test.invalid") && !t.includes("Private notes"), "no phone, website or email, and a sample the member does not show is left out");

    // The right column
    let sd = await side(p).innerText();
    ok(sd.includes("Connect with Lena") && sd.includes("Connect and arrange engagements through Lawfecta.") && (await side(p).locator(".tp2-connect").getByRole("button").allInnerTexts()).join("|") === "Book a call|Send message|Invite to gig", "\"Connect with Lena\" holds the three buttons in order: " + (await side(p).locator(".tp2-connect").getByRole("button").allInnerTexts()).join("|"));
    ok(sd.includes("Availability & working details") && sd.includes("15 hours/week") && sd.includes("Reported capacity") && sd.includes("9am to 3pm") && sd.includes("Pacific") && sd.includes("Lane Legal Support") && sd.includes("Based in CA"), "\"Availability & working details\" holds the hours, usual hours, time zone, company and state");
    ok(sd.includes("Trust & reviews") && sd.includes("LinkedIn check completed") && sd.includes("Experience, education and skills are provided by the member.") && sd.includes("What the check covers") && sd.includes("2 reviews"), "\"Trust & reviews\" says what was checked and counts the reviews");
    ok(/CURRENT PROMOTION|Current promotion/.test(sd) && sd.includes("New client discount") && sd.includes("FIRST10") && sd.includes("Offer ends") && sd.includes("View promotion"), "the promotion card shows the title, the code and the end date");

    // Overview
    let mn = await main(p).innerText();
    const order = ["How I can help your firm", "Services", "Experience at a glance", "Expertise & capabilities", "Portfolio", "Professional insights", "Reviews"].map((x) => mn.indexOf("\n" + x) >= 0 ? mn.indexOf("\n" + x) : mn.indexOf(x));
    ok(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), "the Overview's parts come in the agreed order: " + order.join(","));
    ok(await main(p).locator("h3.md-h").first().innerText() === "What I do" && mn.includes("Discovery responses") && !mn.includes("##"), "the About text keeps the member's own headings and lists");
    const svc = await main(p).locator(".card", { hasText: "All services" }).locator(".tp2-svc h3").allInnerTexts();
    ok(svc.join("|") === "Discovery responses|Financial disclosures|Calendar clean-up", "the Overview shows the first three services (setting profile.overview_services): " + svc.join("|"));
    ok(mn.includes("I have ten years in family law firms. I draft discovery responses and disclosures. I keep a document index for every matter.") && mn.includes("Member-reported experience.") && !mn.includes("Legal assistant at a two-attorney firm."), "\"Experience at a glance\" is the first paragraph only");
    ok(mn.includes("Specializes in") && mn.includes("Family law") && mn.includes("Professional skills") && mn.includes("Calendaring") && mn.includes("Software & tools") && mn.includes("Clio"), "\"Expertise & capabilities\" has its three rows");
    ok(mn.includes("Discovery checklist.pdf") && mn.includes("PDF · ") && mn.includes("How I organize a family law file") && mn.includes("Read article"), "the Overview shows samples with \"Preview\" and the newest article with \"Read article\"");
    // Step 152 fix 2 (Stacey's check of 2026-12-24): a name the member gave as a specialty and as a software tool shows once
    const exp = await main(p).locator(".card", { hasText: "Expertise & capabilities" }).first().innerText();
    ok(exp.split("Clio").length === 2 && exp.indexOf("Clio") > exp.indexOf("Software & tools"), "a tool that is also listed as a specialty shows once, under \"Software & tools\": " + exp.replace(/\s+/g, " "));
    await side(p).locator("summary", { hasText: "What the check covers" }).click();
    sd = await side(p).innerText();
    ok(sd.includes("Lawfecta completed the LinkedIn check.") && sd.includes("In the LinkedIn check, Lawfecta confirms the member's identity and their LinkedIn profile. It does not rate the quality of their work.") && !sd.includes("The Lawfecta Team") && !sd.includes("bar license"), "\"What the check covers\" on a freelancer's profile speaks of the LinkedIn check, not of a bar license");
    await axe(p, ".tp", "the new profile page, Overview");
    await p.screenshot({ path: path.join(SHOTS, "tp2-overview.png"), fullPage: true });

    // Tabs: keyboard, the address, the right column stays
    await dela(p).getByRole("tab", { name: "Overview" }).focus();
    await p.keyboard.press("ArrowRight");
    t = await waitFor(p, "Indicative pricing. Final scope and price are agreed in the proposal.");
    ok(await dela(p).getByRole("tab", { name: "Services" }).getAttribute("aria-selected") === "true" && p.url().includes("ptab=services"), "the arrow keys move between tabs and the address names the open tab");
    mn = await main(p).innerText();
    ok(mn.includes("File audit") && /250(\.00)? to \$?400/.test(mn.replace(/,/g, "")) && mn.includes("an hour") && mn.includes("No price given") && mn.includes("Indicative range"), "Services lists every service with its price, range or \"No price given\"");
    ok((await side(p).innerText()).includes("Connect with Lena"), "the right column stays on the Services tab");
    await p.reload();
    await waitFor(p, "Indicative pricing. Final scope and price are agreed in the proposal.");
    ok(await dela(p).getByRole("tab", { name: "Services" }).getAttribute("aria-selected") === "true", "a reload opens the same tab");

    // Promotions
    await dela(p).locator("#tp2-top-promos").click();
    t = await waitFor(p, "What attorneys get");
    ok(await dela(p).getByRole("tab", { name: "Promotions" }).getAttribute("aria-selected") === "true" && p.url().includes("ptab=promotions"), "\"1 current promotion\" in the top card opens the Promotions tab");
    mn = await main(p).innerText();
    ok(mn.includes("New client discount") && mn.includes("Promotion code") && mn.includes("FIRST10") && mn.includes("Offer ends") && mn.includes("10% off the first fixed-fee project.") && mn.includes("The price and scope of a job are confirmed in the proposal and the agreement.") && !mn.includes("A blog article"), "the promotion card: title, code, end date, what attorneys get and the proposal line");
    await main(p).getByRole("button", { name: "Copy the promotion code FIRST10" }).click();
    await waitFor(p, "Copied");
    ok(await p.evaluate(() => navigator.clipboard.readText()) === "FIRST10", "\"Copy\" puts the code on the clipboard and then says \"Copied\"");
    await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("no")); });
    await main(p).getByRole("button", { name: "Copy the promotion code FIRST10" }).click();
    await waitFor(p, "The code is selected. Copy it with your keyboard.");
    ok(!(await main(p).innerText()).includes("Copied"), "when the browser cannot copy, the page does not say \"Copied\"");
    await axe(p, ".tp", "the Promotions tab");
    await p.screenshot({ path: path.join(SHOTS, "tp2-promotions.png"), fullPage: true });

    // Experience
    await dela(p).getByRole("tab", { name: "Experience" }).click();
    t = await waitFor(p, "Experience & qualifications");
    mn = await main(p).innerText();
    ok(mn.includes("Legal assistant at a two-attorney firm.") && mn.includes("Education and credentials") && mn.includes("Paralegal certificate, ABA approved program") && mn.includes("Experience and qualifications are provided by the member.") && mn.includes("Expertise & capabilities"), "Experience: the whole text, education, who provided it, and the expertise rows");

    // Portfolio and the preview window
    await dela(p).getByRole("tab", { name: "Portfolio" }).click();
    t = await waitFor(p, "Nothing is downloaded unless you choose \"Download original\".");
    ok((await main(p).locator(".tp2-file b").allInnerTexts()).join("|") === "Discovery checklist.pdf|Disclosure template.docx|Index sample.png", "Portfolio lists the shown samples, newest first");
    let downloads = 0, popups = 0;
    p.on("download", () => { downloads++; }); p.context().on("page", () => { popups++; });
    const pv = main(p).getByRole("button", { name: "Preview Discovery checklist.pdf" });
    const dlg = dela(p).getByRole("dialog", { name: "Preview of Discovery checklist.pdf" });
    // The test browser has no PDF viewer of its own, like most phones: the window says so and downloads nothing
    await pv.click();
    await waitFor(p, "This browser cannot show a PDF inside the page. Choose \"Download original\" to open it.");
    ok((await dlg.innerText()).includes("PDF · ") && await dlg.locator("iframe").count() === 0 && downloads === 0 && popups === 0, "a browser that cannot show a PDF says so: no download and no new tab");
    ok(await p.evaluate(() => document.querySelector(".dela-host").shadowRoot.activeElement.id) === "tp2-view-close", "the keyboard starts on \"Close\"");
    await p.keyboard.press("Tab"); await p.keyboard.press("Tab"); await p.keyboard.press("Tab");
    ok(["tp2-view-close", "tp2-view-dl"].includes(await p.evaluate(() => document.querySelector(".dela-host").shadowRoot.activeElement.id)), "Tab stays inside the preview window");
    await axe(p, ".tp2-view", "the preview window");
    const got = p.waitForEvent("download");
    await dlg.getByRole("button", { name: "Download original" }).click();
    ok((await got).suggestedFilename() === "Discovery checklist.pdf" && downloads === 1, "\"Download original\" downloads the file under its own name, and only then");
    await p.keyboard.press("Escape");
    await dlg.waitFor({ state: "detached" });
    ok(await pv.evaluate((b) => b.getRootNode().activeElement === b), "Escape closes the window and the keyboard returns to \"Preview\"");
    // A browser with its own PDF viewer (Chrome, Edge, Firefox and Safari on a computer) gets the PDF in the window,
    // read into the page and given as a PDF whatever the file claims. The test browser then saves it, having no
    // viewer, so downloads are not counted for this one check.
    await p.evaluate(() => Object.defineProperty(navigator, "pdfViewerEnabled", { get: () => true }));
    await pv.click();
    await dlg.locator("#tp2-view-frame").waitFor();
    ok((await dlg.locator("#tp2-view-frame").getAttribute("src")).startsWith("blob:") && popups === 0, "a browser that can show a PDF gets it inside the window, from the page's own copy");
    await p.screenshot({ path: path.join(SHOTS, "tp2-preview.png") });
    await dela(p).getByRole("button", { name: "Close", exact: true }).click();
    downloads = 0;
    await main(p).getByRole("button", { name: "Preview Index sample.png" }).click();
    await dela(p).locator("#tp2-view-img").waitFor();
    ok(await dela(p).locator("#tp2-view-img").evaluate((i) => new Promise((r) => { if (i.complete) r(i.naturalWidth); else i.onload = () => r(i.naturalWidth); })) === 1, "a picture is shown in the window");
    ok(downloads === 0 && popups === 0, "a picture's preview downloads nothing and opens no new tab");
    await dela(p).getByRole("button", { name: "Close", exact: true }).click();
    await main(p).getByRole("button", { name: "Preview Disclosure template.docx" }).click();
    await waitFor(p, "A preview is not available for Word files.");
    ok(await dela(p).getByRole("dialog").getByRole("button", { name: "Download original" }).isEnabled(), "a Word file has no preview, and \"Download original\" is offered");
    await dela(p).getByRole("button", { name: "Close", exact: true }).click();
    // The member stops showing a sample while the attorney has the page open
    await sql(`update files set shown = false where id = '${files.find((f) => f.name === "Index sample.png").id}'; select 1`);
    await main(p).getByRole("button", { name: "Preview Index sample.png" }).click();
    await waitFor(p, "This file is no longer shared.");
    ok(await dela(p).getByRole("dialog").getByRole("button", { name: "Download original" }).isDisabled(), "a sample that is no longer shown says so, and cannot be downloaded");
    await dela(p).getByRole("button", { name: "Close", exact: true }).click();
    await sql(`update files set shown = true where id = '${files.find((f) => f.name === "Index sample.png").id}'; select 1`);

    // Articles and the reading screen
    await dela(p).getByRole("tab", { name: "Articles" }).click();
    t = await waitFor(p, "Articles are written by the member. Contact details are not shown.");
    ok((await main(p).innerText()).includes("How I organize a family law file") && !(await main(p).innerText()).includes("fern@example.com"), "Articles lists the member's articles with no contact details");
    await main(p).getByRole("button", { name: "Read the article How I organize a family law file" }).click();
    t = await waitFor(p, "Back to Lena's articles");
    mn = await main(p).innerText();
    ok(mn.includes("How I organize a family law file") && mn.includes("Lena Lane") && mn.includes("Start with the pleadings index.") && await main(p).locator(".tp2-read h2").evaluate((x) => x.getRootNode().activeElement === x) && (await side(p).innerText()).includes("Connect with Lena"), "\"Read article\" opens the article inside the profile, with the date, the author and the right column");
    ok(await dela(p).getByRole("tab", { name: "Articles" }).getAttribute("aria-selected") === "true" && p.url().includes("person=" + lena), "the reader stays on the profile's own address");
    await axe(p, ".tp", "the article reading screen");
    await p.screenshot({ path: path.join(SHOTS, "tp2-article.png"), fullPage: true });
    await dela(p).locator("#tp2-read-back").click();
    await waitGone(p, "Back to Lena's articles");
    ok(await dela(p).locator("#tp2-read-0").evaluate((b) => b.getRootNode().activeElement === b), "\"Back to Lena's articles\" returns to the list, on the same article");

    // Reviews: one count for both kinds
    await dela(p).locator("#tp2-side-reviews").click();
    t = await waitFor(p, "From past clients (outside Lawfecta)");
    mn = await main(p).innerText();
    ok(await dela(p).locator("#tp2-rev-count").innerText() === "2 reviews" && mn.includes("No reviews from Lawfecta engagements yet.") && mn.includes("Pat Past") && mn.includes("Quinn Past") && !mn.includes("No reviews yet"), "Reviews: one count, then the Lawfecta block and the past clients, with no second \"No reviews yet\"");
    ok(p.url().includes("ptab=reviews") && await dela(p).getByRole("tab", { name: "Reviews" }).evaluate((b) => b.getRootNode().activeElement === b), "\"Read reviews\" opens the Reviews tab and puts the keyboard on it");
    await axe(p, ".tp", "the Reviews tab");

    // The three buttons do what they do today
    await side(p).getByRole("button", { name: "Invite to gig" }).click();
    t = await waitFor(p, "Invite Lena Lane to submit a proposal");
    await dela(p).getByRole("button", { name: "← Back to the profile" }).click();
    await waitFor(p, "Connect with Lena");
    ok(await dela(p).getByRole("tab", { name: "Reviews" }).getAttribute("aria-selected") === "true", "\"Invite to gig\" opens today's invitation page, and the way back returns to the same tab");
    await side(p).getByRole("button", { name: "Send message" }).click();
    await waitGone(p, "Connect with Lena", 15000);
    ok(new URL(p.url()).searchParams.get("ptab") === null, "\"Send message\" opens the conversation, and the profile's tab leaves the address");
    await s.ctx.close();

    // An address with a tab the profile does not have opens Overview
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${lena}&ptab=nothere`); p = s.page;
    await waitFor(p, "How I can help your firm");
    ok(await dela(p).getByRole("tab", { name: "Overview" }).getAttribute("aria-selected") === "true" && !p.url().includes("ptab="), "an unknown tab in the address opens Overview and leaves the address");
    await click(p, "← Back to Talent search");
    await waitFor(p, "Find a freelancer");
    ok(!p.url().includes("person=") && !p.url().includes("ptab="), "the way back to Talent leaves the profile's address");
    await s.ctx.close();

    // ---------- A sparse profile: no empty cards ----------
    const sam = (await sql(`select id from people where bd_member_id = ${SPARSE}`))[0].id;
    await sql(`update member_profiles set availability = 'unavailable' where person_id = '${sam}' and side = 'freelancer'; select 1`);
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${sam}`); p = s.page;
    t = await waitFor(p, "Connect with Sam");
    mn = await main(p).innerText(); sd = await side(p).innerText();
    ok(await tabNames(p) === "Overview|Promotions 1|Articles 1|Reviews", "a sparse profile has only the tabs that hold something, and no Services tab without a service: " + await tabNames(p));
    ok(!mn.includes("How I can help your firm") && !mn.includes("Experience at a glance") && !mn.includes("Expertise & capabilities") && mn.includes("No reviews yet") && !sd.includes("Availability & working details"), "a sparse profile shows no empty card");
    ok((await dela(p).locator(".tp2-top").innerText()).includes("LinkedIn check in progress") && (await dela(p).locator(".tp2-top").innerText()).includes("Not taking new work right now") && sd.includes("Lawfecta is checking this member's LinkedIn profile."), "a check in progress and \"Not taking new work right now\" are said plainly");
    await dela(p).getByRole("tab", { name: "Reviews" }).click();
    await waitFor(p, "A review can only be left after a completed Lawfecta engagement");
    ok((await main(p).innerText()).split("No reviews yet").length === 2, "with no review of either kind the Reviews tab says \"No reviews yet\" once");
    await axe(p, ".tp", "a sparse profile");
    await s.ctx.close();

    // ---------- An agency ----------
    const gia = (await sql(`select id from people where bd_member_id = ${AGENCY}`))[0].id;
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${gia}`); p = s.page;
    t = await waitFor(p, "Connect with this agency");
    ok(await dela(p).locator(".tp2-kicker").textContent() === "Agency · Group Intake" && t.includes("How we can help your firm") && (await side(p).innerText()).includes("Group Intake"), "an agency: \"Agency\" above the name, \"Connect with this agency\" and \"How we can help your firm\"");
    await s.ctx.close();

    // ---------- A narrow screen: the right column sits under the top card ----------
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${lena}`, { width: 390, height: 844 }); p = s.page;
    await waitFor(p, "How I can help your firm");
    const ys = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, y = (q) => r.querySelector(q).getBoundingClientRect().top; return { top: y(".tp2-top"), side: y(".tp2-side"), tabs: y(".tp2-tabs"), main: y(".tp2-main"), wide: document.documentElement.scrollWidth > window.innerWidth + 1 }; });
    ok(ys.top < ys.side && ys.side < ys.tabs && ys.tabs < ys.main && !ys.wide, "on a narrow screen: the top card, the right column, the tabs, then the tab's content, with no sideways scroll: " + JSON.stringify(ys));
    await p.screenshot({ path: path.join(SHOTS, "tp2-narrow.png"), fullPage: true });
    await s.ctx.close();

    // ---------- AI review 152: the cases the first release left without a test ----------
    // A member with no service, promotion, sample or article: "A tab shows only when it has something in it"
    const bo = (await sql(`select id from people where bd_member_id = ${BARE}`))[0].id;
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${bo}`); p = s.page;
    t = await waitFor(p, "Connect with Bo");
    // Step 152 fix 2: with no review, "No reviews yet" is not in the top card as well (it was on the page three times)
    ok(!(await dela(p).locator(".tp2-top").innerText()).includes("No reviews yet") && (await side(p).innerText()).includes("No reviews yet") && (await text(p)).split("No reviews yet").length === 3, "with no review the top card does not say \"No reviews yet\"; the right column and the Overview say it once each");
    ok(await tabNames(p) === "Overview|Reviews", "a profile with nothing but a headline has the tabs Overview and Reviews only: " + await tabNames(p));
    ok(!(await side(p).innerText()).includes("promotion") && !(await dela(p).locator(".tp2-top").innerText()).includes("promotion"), "with no promotion there is no promotion card and no promotion link");

    // Two fast clicks on each of the three buttons, in their new place: one request, one conversation, nothing sent twice
    let intro = 0;
    p.on("request", (r) => { if (r.url().includes("/intro/open")) intro++; });
    const threads = async (who) => Number((await sql(`select count(*)::int as n from threads where freelancer_person = '${who}' and intro_attorney = ${pid(ATT)}`))[0].n);
    await side(p).getByRole("button", { name: "Send message" }).dblclick();
    await waitGone(p, "Connect with Bo", 15000);
    ok(intro === 1 && await threads(bo) === 1, "two fast clicks on \"Send message\" ask the server once and open one conversation: " + intro + " requests, " + await threads(bo) + " conversations");
    await s.ctx.close();
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${gia}`); p = s.page;
    await waitFor(p, "Connect with this agency");
    intro = 0; p.on("request", (r) => { if (r.url().includes("/intro/open")) intro++; });
    await side(p).getByRole("button", { name: "Book a call" }).dblclick();
    await waitGone(p, "Connect with this agency", 15000);
    ok(intro === 1 && await threads(gia) === 1, "two fast clicks on \"Book a call\" ask the server once and open one conversation: " + intro + " requests, " + await threads(gia) + " conversations");
    await s.ctx.close();
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${gia}`); p = s.page;
    await waitFor(p, "Connect with this agency");
    // A promotion with no end date (the website allows it): the card has no "Offer ends" row
    sd = await side(p).innerText();
    ok(sd.includes("New client discount") && sd.includes("FIRST10") && !sd.includes("Offer ends"), "a promotion with no end date shows in the right column without \"Offer ends\"");
    await dela(p).getByRole("tab", { name: "Promotions" }).click();
    await waitFor(p, "What attorneys get");
    ok(!(await main(p).innerText()).includes("Offer ends") && (await main(p).innerText()).includes("FIRST10"), "and on the Promotions tab without \"Offer ends\"");
    // AI review 156, gap 1: only what reached this agency is counted, with no time window
    const invites = async () => Number((await sql(`select count(*)::int as n from notifications where person_id = '${gia}'`))[0].n);
    const before = await invites();
    await side(p).getByRole("button", { name: "Invite to gig" }).dblclick();
    await waitFor(p, "to submit a proposal");
    ok(await dela(p).getByRole("button", { name: "← Back to the profile" }).count() === 1 && await invites() === before, "two fast clicks on \"Invite to gig\" open the invitation page once and send nothing");
    await s.ctx.close();

    // The browser's Back and Forward buttons: from the search to a profile, a tab, back, and forward again
    s = await open(browser, ATT, "att_pro", "tab=talent"); p = s.page;
    await waitFor(p, "Find a freelancer");
    await dela(p).locator(".talent-who", { hasText: "Lena" }).first().locator("xpath=..").getByRole("button", { name: "View profile" }).click();
    await waitFor(p, "Connect with Lena");
    await dela(p).getByRole("tab", { name: "Reviews" }).click();
    await waitFor(p, "From past clients (outside Lawfecta)");
    await p.goBack();
    await waitGone(p, "Connect with Lena");
    ok(!p.url().includes("person=") && (await text(p)).includes("Find a freelancer"), "the browser's Back button returns from the profile to the Talent search");
    await p.goForward();
    await waitFor(p, "From past clients (outside Lawfecta)");
    ok(p.url().includes("ptab=reviews") && await dela(p).getByRole("tab", { name: "Reviews" }).getAttribute("aria-selected") === "true", "the browser's Forward button opens the profile again, on the tab that was open");
    await s.ctx.close();

    // The preview window when something goes wrong, and a reader who may not see samples
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${lena}&ptab=portfolio`); p = s.page;
    await waitFor(p, "Nothing is downloaded unless you choose \"Download original\".");
    let docMode = "fail";
    await p.route("**/freelancers/doc**", async (route) => {
      if (docMode === "fail") return route.fulfill({ status: 500, contentType: "application/json", body: "{\"ok\":false,\"reason\":\"server\"}" });
      if (docMode === "slow") { await new Promise((r) => setTimeout(r, 1200)); return route.continue(); }
      return route.continue();
    });
    await main(p).getByRole("button", { name: "Preview Index sample.png" }).click();
    await dela(p).locator("#tp2-view-note").waitFor();
    await p.waitForFunction(() => { const n = document.querySelector(".dela-host").shadowRoot.querySelector("#tp2-view-note"); return n && n.textContent !== "Loading the preview..."; });
    const failNote = await dela(p).locator("#tp2-view-note").innerText();
    ok(failNote === "The preview could not be shown." || failNote === "This file is no longer shared.", "when the server fails, the preview window says so in plain words: " + failNote);
    await dela(p).getByRole("dialog").getByRole("button", { name: "Download original" }).click().catch(() => {});
    await p.waitForTimeout(600);
    ok(!/undefined|\[object|TypeError/.test(await dela(p).getByRole("dialog").innerText()), "\"Download original\" with the server failing shows a plain message: " + (await dela(p).getByRole("dialog").innerText()).replace(/\s+/g, " ").slice(-120));
    await dela(p).getByRole("button", { name: "Close", exact: true }).click();
    docMode = "slow";
    await main(p).getByRole("button", { name: "Preview Index sample.png" }).click();
    await waitFor(p, "Loading the preview...");
    await dela(p).getByRole("button", { name: "Close", exact: true }).click();
    await p.waitForTimeout(1800);
    ok(await dela(p).getByRole("dialog").count() === 0 && await dela(p).locator("#tp2-view-img").count() === 0 && (await main(p).innerText()).includes("Index sample.png"), "closing the window while the preview loads leaves the list as it was, and nothing appears later");
    await s.ctx.close();
    s = await open(browser, ATT, "att_pro", "tab=home"); p = s.page;
    await p.route("**/freelancers/profile**", async (route) => { const r = await route.fetch(), j = await r.json(); j.samples_allowed = false; j.samples = []; await route.fulfill({ response: r, json: j }); });
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=att_pro&tab=talent&person=${lena}&ptab=portfolio`);
    await waitFor(p, "Work samples are shown to members who hire.");
    ok(await dela(p).getByRole("tab", { name: "Portfolio" }).getAttribute("aria-selected") === "true" && await main(p).getByRole("button", { name: /^Preview / }).count() === 0, "a reader who may not see samples gets \"Work samples are shown to members who hire.\" and no file");
    await s.ctx.close();

    // An attorney whose license is not verified: the buttons are there, and no conversation opens
    s = await open(browser, ATT2, "att_pro", `tab=talent&person=${lena}`); p = s.page;
    await waitFor(p, "Connect with Lena");
    const made0 = Number((await sql(`select count(*)::int as n from threads where intro_attorney = ${pid(ATT2)}`))[0].n);
    await side(p).getByRole("button", { name: "Send message" }).click();
    await p.waitForTimeout(1500);
    t = await text(p);
    ok(Number((await sql(`select count(*)::int as n from threads where intro_attorney = ${pid(ATT2)}`))[0].n) === made0 && made0 === 0 && /license|License/.test(t), "an attorney without a verified license gets no conversation from \"Send message\", and the page speaks of the license");
    await s.ctx.close();

    // Step 152 fix 2 (Stacey's check of 2026-12-24, step 15): a freelancer who is hidden from Talent cannot be written
    // to. "Send message" then says why in the "Connect with" card and the words stay; before, only a notice at the
    // bottom of the screen said it, for four seconds.
    await sql(`update side_profiles set readiness_state = 'incomplete' where person_id = '${sam}' and side = 'freelancer'; select 1`);
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${sam}`); p = s.page;
    await waitFor(p, "Connect with Sam");
    ok(await dela(p).locator("#tp2-connect-say").isHidden(), "the \"Connect with\" card says nothing extra before a button is used");
    await side(p).getByRole("button", { name: "Send message" }).click();
    await dela(p).locator("#tp2-connect-say").waitFor({ state: "visible" });
    await p.waitForTimeout(5000);
    ok(await dela(p).locator(".toast").count() === 0 && await dela(p).locator("#tp2-connect-say").innerText() === "This freelancer is not taking new conversations right now." && (await side(p).innerText()).includes("Connect with Sam"), "when the freelancer cannot be written to, the reason stays in the \"Connect with\" card after the short notice is gone");
    ok(Number((await sql(`select count(*)::int as n from threads where freelancer_person = '${sam}'`))[0].n) === 0, "and no conversation was made");
    // A new try clears the line while the answer is on its way, and an answer about another person is not written here
    let held = null;
    await p.route("**/intro/open", (route) => { held = route; });
    await side(p).getByRole("button", { name: "Send message" }).click();
    await p.waitForTimeout(500);
    ok(await dela(p).locator("#tp2-connect-say").isHidden(), "a second click clears the earlier reason while the new answer is on its way");
    // AI review 156, gap 5: the other profile is really opened while the answer is held
    await dela(p).getByRole("button", { name: "← Back to Talent search" }).click();
    await waitFor(p, "freelancers found");
    await dela(p).locator(".talent-who", { hasText: "Lena" }).first().locator("xpath=ancestor::*[.//button[normalize-space()='View profile']][1]").getByRole("button", { name: "View profile" }).first().click();
    await waitFor(p, "Connect with Lena");
    await held.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, reason: "freelancer_not_available" }) });
    await p.waitForTimeout(800);
    ok((await side(p).innerText()).includes("Connect with Lena") && await dela(p).locator("#tp2-connect-say").isHidden(), "a slow answer about one freelancer is not written into the \"Connect with\" card of the freelancer opened meanwhile");
    await p.unroute("**/intro/open");
    await s.ctx.close();
    // AI review 156, gap 4: no answer at all, a server error and the daily limit each leave their reason in the card,
    // and the button can be used again
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${sam}`); p = s.page;
    await waitFor(p, "Connect with Sam");
    const sayEl = dela(p).locator("#tp2-connect-say"), sendBtn = side(p).getByRole("button", { name: "Send message" });
    const failWith = async (how, what) => {
      await p.route("**/intro/open", how);
      await sendBtn.click();
      await sayEl.waitFor({ state: "visible" });
      const said = await sayEl.innerText();
      ok(said.length > 10 && await sendBtn.isEnabled(), what + ": the card says \"" + said + "\" and \"Send message\" can be clicked again");
      await p.unroute("**/intro/open");
      return said;
    };
    await failWith((route) => route.abort(), "a dropped connection");
    await failWith((route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "error_500" }) }), "a server error");
    const lim = await failWith((route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, reason: "limit_reached", limit: 7 }) }), "the daily limit");
    ok(lim === "You have started 7 new conversations in the last day, which is the limit. Try again tomorrow, or write in one you already have.", "the daily limit message carries the number the server sent");
    await s.ctx.close();
    // "What the check covers" does not say the check was done on a profile whose check is not completed
    await sql(`update side_profiles set readiness_state = 'match_ready', verification_state = 'not_started' where person_id = '${sam}' and side = 'freelancer'; select 1`);
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${sam}`); p = s.page;
    await waitFor(p, "Connect with Sam");
    await side(p).locator("summary", { hasText: "What the check covers" }).click();
    const cov = await side(p).innerText();
    ok(cov.includes("LinkedIn check not completed") && cov.includes("Lawfecta has not completed this member's LinkedIn check.") && !cov.includes("Lawfecta completed the LinkedIn check.") && cov.includes("In the LinkedIn check, Lawfecta confirms the member's identity and their LinkedIn profile."), "on a profile whose check is not completed, \"What the check covers\" does not say the check was done");
    await s.ctx.close();
    await sql(`update side_profiles set verification_state = 'verified' where person_id = '${sam}' and side = 'freelancer'; select 1`);

    // The switch at "staff" (the Lawfecta Team only): a member outside the Team keeps today's page
    // (AI review 156, gap 6: the switch is put back even when a check in between fails)
    await sql("update feature_switches set state = 'staff' where key = 'talent_profile_v2'; select 1");
    try {
      s = await open(browser, ATT, "att_pro", `tab=talent&person=${lena}&ptab=reviews`); p = s.page;
      await waitFor(p, "At a glance");
      ok(await dela(p).locator(".tp2").count() === 0 && await dela(p).locator(".tp-head").count() === 1, "with the switch on for the Lawfecta Team only, a member outside the Team gets today's page");
      await s.ctx.close();
    } finally { await sql("update feature_switches set state = 'everyone' where key = 'talent_profile_v2'; select 1"); }

    // The Overview's counts come from the settings: one sample before "View portfolio", one promotion in the right column
    const counts = await sql("select key, value::text as value from settings where key in ('profile.overview_samples', 'profile.side_promotions')");
    try { // AI review 159, gap 3: the settings are put back whichever check fails
    await sql("update settings set value = '1' where key = 'profile.overview_samples'; select 1");
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${lena}`); p = s.page;
    await waitFor(p, "How I can help your firm");
    ok(await main(p).locator(".card", { hasText: "View portfolio" }).locator(".tp2-file").count() === 1, "the Overview shows as many samples as the setting profile.overview_samples says (1 here)");
    await s.ctx.close();
    await sql("update settings set value = '3' where key = 'profile.overview_samples'; select 1");
    s = await open(browser, ATT, "att_pro", `tab=talent&person=${lena}`); p = s.page;
    await waitFor(p, "How I can help your firm");
    ok(await main(p).locator(".card", { hasText: "View portfolio" }).locator(".tp2-file").count() === 3, "and 3 when the setting says 3");
    await s.ctx.close();
    // AI review 156, gap 2: the agency has three promotions; the right column shows as many as profile.side_promotions says
      for (const n of [1, 2]) {
        await sql(`update settings set value = '${n}' where key = 'profile.side_promotions'; select 1`);
        s = await open(browser, ATT, "att_pro", `tab=talent&person=${gia}`); p = s.page;
        await waitFor(p, "Connect with this agency");
        ok(await side(p).locator(".tp2-ps").count() === n && (await tabNames(p)).includes("Promotions 3"), "with three promotions and profile.side_promotions at " + n + ", the right column shows " + n + " and the tab counts all 3");
        await s.ctx.close();
      }
    } finally { for (const c of counts) await sql(`update settings set value = '${c.value}'::jsonb where key = '${c.key}'; select 1`); }

    // ---------- The owner: editing stays on today's page, "Preview as attorney" is the new one ----------
    s = await open(browser, FL, "fl_pro", "tab=profile"); p = s.page;
    await waitFor(p, "Preview profile", 15000);
    await click(p, "Preview profile");
    t = await waitFor(p, "Attorneys use these to reach you.", 15000);
    ok(t.includes("Previewing as an attorney") && await dela(p).locator(".tp2").count() === 1 && await dela(p).locator(".tp-head").count() === 0 && t.includes("Lena Lane"), "\"Preview profile\" opens the page as an attorney gets it, in the new design");
    const pb = side(p).locator(".tp2-connect").getByRole("button");
    ok((await pb.allInnerTexts()).join("|") === "Book a call|Send message|Invite to gig" && await pb.nth(0).isDisabled() && await pb.nth(1).isDisabled() && await pb.nth(2).isDisabled() && await dela(p).locator(".tp2-top").getByRole("button", { name: /Bookmark/ }).count() === 0, "the three buttons are shown switched off, and there is no Bookmark");
    ok(await dela(p).locator("#tp-edit-summary").count() === 0 && await tabNames(p) === "Overview|Services|Promotions 1|Experience|Portfolio 3|Articles 1|Reviews 2" && !p.url().includes("ptab="), "the preview has the attorney's tabs and no edit buttons");
    await dela(p).getByRole("tab", { name: "Portfolio" }).click();
    await main(p).getByRole("button", { name: "Preview Discovery checklist.pdf" }).click();
    await waitFor(p, "This browser cannot show a PDF inside the page.");
    ok(true, "the owner can open a sample's preview from their own preview");
    await dela(p).getByRole("button", { name: "Close", exact: true }).click();
    await axe(p, ".tp", "the owner's preview");
    await dela(p).locator("#tp-mode-edit").click();
    await waitFor(p, "Editing your profile");
    await waitFor(p, "Manage work samples");
    ok(await dela(p).locator(".tp2").count() === 0 && await dela(p).locator(".tp-head").count() === 1 && await dela(p).locator("#tp-edit-headline").count() === 1 && await dela(p).getByRole("tab", { name: "Work samples" }).getAttribute("aria-selected") === "true", "\"Edit profile\" is today's editing page, with its edit buttons, on the same tab");
    await dela(p).locator("#tp-mode-preview").click();
    await waitFor(p, "Attorneys use these to reach you.");
    ok(await dela(p).locator(".tp2").count() === 1 && await dela(p).getByRole("tab", { name: "Portfolio" }).getAttribute("aria-selected") === "true", "\"Preview as attorney\" returns to the new page, on the tab that was open");
    await dela(p).locator("#tp-self-back").click();
    await waitFor(p, "Preview profile");
    ok(true, "\"← Back to the profile form\" still works");
    await s.ctx.close();

    console.log("\n" + passed + " checks passed");
  } catch (e) {
    try { if (p) await p.screenshot({ path: path.join(SHOTS, "tp2-failed.png"), fullPage: true }); } catch (x) { /* no page */ }
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    // Put back every switch and the setting this suite changed, so the suites after it get what they expect
    try {
      // The made-up agency goes back to a one-person organization, so suites that list agencies do not meet it
      await sql(`update organizations set kind = 'freelancer_personal' where id = (select org_id from side_profiles where person_id = ${pid(AGENCY)} and side = 'freelancer'); select 1`);
      for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
      for (const w of linkedinWas) await sql(`update settings set value = '${w.value.replace(/'/g, "''")}'::jsonb where key = 'verify.freelancer_linkedin'; select 1`);
    } catch (x) { /* the test site is gone */ }
    await browser.close();
  }
})();
const click = (page, name) => dela(page).getByRole("button", { name, exact: true }).first().click();
