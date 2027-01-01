// Browser test of Step 5 on both sides: a freelancer sets availability for meetings; the attorney messages them from the gig,
// attaches a file and books a meeting from their open times; a held message; the freelancer reads, replies, asks DELA for a
// summary, moves the meeting and confirms it happened; the Lawfecta Team's Meetings and messages tab; phone width.
// Real widgets, api and database; AI and storage stand-ins (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts.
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

async function open(browser, widget, uid, query, viewport) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 1200, height: 900 }, acceptDownloads: true });
  // Step 43: the folded sections of "Agreement and work" are open, as with "Open all sections" (the folded page has its own checks in engagements-test.js)
  await ctx.addInitScript((all) => { try { if (all) (localStorage.setItem("dela_eg_all", "1"), localStorage.setItem("dela_pf_all", "1")); else localStorage.removeItem("dela_eg_all"); } catch (e) { /* no storage */ } }, true);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept(d.type() === "prompt" ? "Test reason" : undefined));
  if (process.env.DEBUG_MEET) { page.on("response", async (r) => { if (r.url().includes("/api/")) console.log("resp", r.request().method(), r.url().split("/api")[1].slice(0, 80), (await r.text().catch(() => "")).slice(0, 160)); }); page.on("console", (m) => console.log("console", m.text())); }
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    const rel = u.pathname.split("@")[1].split("/").slice(1).join("/");
    route.fulfill({ path: path.join(ROOT, rel), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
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
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2500));
}
const click = (page, name) => dela(page).getByRole("button", { name, exact: true }).first().click();
const label = (page, name) => dela(page).getByLabel(name, { exact: true }).first();
async function makeMember(bd, side, plan) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, 'Member ${bd}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}

(async () => {
  const browser = await chromium.launch();
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('flex_gigs', 'meetings', 'gig_chat', 'chat_assistant', 'conduct_review', 'ai_generation', 'profiles', 'file_uploads', 'playbook_library')");
    await sql("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
    await makeMember(2700, "attorney", "att_pro");
    await makeMember(2701, "freelancer", "fl_plus");
    await makeMember(1, "attorney", "att_pro");
    await sql("insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = 1 and not exists (select 1 from staff_roles s where s.person_id = people.id)");
    await sql(`insert into member_profiles (person_id, side, body, missing, score) select id, 'attorney', '{"firm_name":"Example Legal"}', '{}', 100 from people where bd_member_id = 2700;
      insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) select id, 'l', 'TX', '2700', '2700', 'A', 'video', 'verified' from people where bd_member_id = 2700;
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"Fran","last_name":"Meets","practice_areas":["Family law"]}', '{}', 100, now() from people where bd_member_id = 2701;
      select dela_profile_refresh(id, 'attorney') from people where bd_member_id = 2700; select dela_profile_refresh(id, 'freelancer') from people where bd_member_id = 2701`);
    await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) select dela_side_org(id, 'attorney'), 'Intake', 'approved', 1, 1, 100, 'mt1', id from people where bd_member_id = 2700;
      insert into playbook_versions (playbook_id, version, body, created_by) select id, 1, '{"title":"Intake","steps":[{"text":"a"}]}', created_by from playbooks where request_id = 'mt1';
      insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id)
        select p.org_id, p.created_by, p.id, 1, 'Client intake help', '{"task":"Intake","practice_area":"Family law"}', 30000, 60000, 'open', now(), now() + interval '14 days', 'mtg' from playbooks p where p.request_id = 'mt1';
      insert into gig_invitations (gig_id, freelancer_id, invited_by) select g.id, f.id, g.created_by from gigs g, people f where g.request_id = 'mtg' and f.bd_member_id = 2701;
      select dela_gig_match_refresh(id) from gigs where request_id = 'mtg';
      insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, check_state, uploaded_by, side, request_id, no_client_info_ticked_at)
        select org_id, gen_random_uuid(), 1, true, 'Intake template.docx', 'docx', 100, 'test/' || gen_random_uuid(), 'ready', 'clear', created_by, 'attorney', 'mtf', now() from gigs where request_id = 'mtg'`);
    const gigId = (await sql("select id from gigs where request_id = 'mtg'"))[0].id;

    // ---------- Freelancer: availability for meetings ----------
    await sql(`update member_profiles set body = body || '{"timezone":"Eastern"}' where person_id = (select id from people where bd_member_id = 2701) and side = 'freelancer'; select 1`);
    let s = await open(browser, "DELA-App", 2701, "&tab=profile");
    let p = s.page;
    await waitFor(p, "Your availability for meetings");
    await label(p, "Time zone for meetings").selectOption("America/Chicago");
    // UX review 2026-11-08: the profile's own time zone differs, so the card says so; days off can be picked from a calendar
    let tzText = await waitFor(p, "Your profile says your time zone is Eastern");
    ok(tzText.includes("Meeting times use the one chosen here (America/Chicago)."), "availability: a different time zone on the profile is pointed out");
    await label(p, "Time zone for meetings").selectOption("America/New_York");
    await p.waitForTimeout(200);
    ok(!(await text(p)).includes("Your profile says your time zone is"), "availability: the note goes when the two time zones match");
    await label(p, "Time zone for meetings").selectOption("America/Chicago");
    await label(p, "Pick a day off").fill("2026-12-24");
    await click(p, "Add day off");
    ok((await label(p, "Days off").inputValue()).includes("2026-12-24"), "availability: a day off picked from the calendar is added to the list");
    await label(p, "Saturday").check();
    await label(p, "Sunday").check();
    await click(p, "Save availability");
    await waitFor(p, "Availability saved");
    const av = (await sql("select timezone, lengths, hours from meeting_availability a join people pe on pe.id = a.person_id where pe.bd_member_id = 2701"))[0];
    ok(av && av.timezone === "America/Chicago" && av.hours["6"] && av.lengths.includes(30), "availability saved in the freelancer's own time zone");
    await s.ctx.close();

    // ---------- Attorney: message from the gig, attach a file, book a meeting, a held message ----------
    s = await open(browser, "DELA-App", 2700, "&tab=projects&gig=" + gigId);
    p = s.page;
    await waitFor(p, "Gig views", 6000).catch(() => null);
    await dela(p).getByRole("tab", { name: /^Matches/ }).click();
    await waitFor(p, "Freelancers who fit");
    await dela(p).locator(".card .card", { hasText: "Fran Meets" }).getByRole("button", { name: "Message" }).click();
    let t = await waitFor(p, "No messages yet");
    ok(t.includes("Keep all work, contact and payment on Lawfecta"), "the thread opens from the gig, with the reminder to stay on Lawfecta");
    await label(p, "Your message").fill("Can you start Monday? Our template is attached.");
    // Step 30: the visible label "Message", and "Attach a file" is a menu with the two ways to add a file
    ok(await dela(p).locator("label[for=thread-message]").innerText() === "Message" && (await label(p, "Your message").getAttribute("placeholder")) === "Write your message...", "the message box has a visible label and a short placeholder");
    ok((await dela(p).locator("#thread-about").innerText()).startsWith("Gig: "), "the header says which gig the conversation is about");
    await dela(p).locator("#thread-attach-btn").click();
    ok(await dela(p).getByRole("button", { name: "Upload a new file", exact: true }).isVisible() && await dela(p).getByRole("button", { name: "Choose from Lawfecta Files", exact: true }).isVisible(), "Attach a file offers a new upload or a file already in Lawfecta Files");
    await click(p, "Choose from Lawfecta Files");
    await dela(p).getByText("Intake template.docx").click();
    ok(await dela(p).locator("#thread-chips .cat-chip", { hasText: "Intake template.docx" }).count() === 1 && await dela(p).getByRole("button", { name: "Remove attachment: Intake template.docx" }).count() === 1, "the chosen file shows as a chip that can be removed");
    await click(p, "Send");
    t = await waitFor(p, "Can you start Monday?");
    ok(t.includes("Open Intake template.docx"), "the message shows with its attachment");
    // A saved draft is flagged before sending (UX review 2026-11-08): the warning shows when the box is left and goes
    // when the text changes; nothing is sent
    await label(p, "Your message").fill("Text me at 512-555-0199 and pay me directly");
    await label(p, "Your message").blur();
    t = await waitFor(p, "Before you send: this draft looks like it plans contact or payment outside Lawfecta.");
    ok(await dela(p).locator("#thread-draft-flag").isVisible() && !t.includes("Being checked by the Lawfecta Team"), "a draft that would be held is flagged under the box before anything is sent");
    await label(p, "Your message").fill("I can start Monday.");
    await label(p, "Your message").blur();
    await p.waitForTimeout(800);
    ok(!(await dela(p).locator("#thread-draft-flag").isVisible()), "an ordinary draft has no warning");
    await label(p, "Your message").fill("");
    await label(p, "Your message").blur();
    // Fix (Stacey's ChatGPT check of step 9c, step 3): with the new rule on, sensitive data in a conversation is refused
    // in words that stay under the message box (a toast faded before it was read)
    await sql("update feature_switches set state = 'everyone' where key = 'client_details_allowed'; select 1");
    await label(p, "Your message").fill("Her passport number is X12345678");
    await click(p, "Send");
    await p.waitForTimeout(6000);
    t = await waitFor(p, "a government ID number");
    ok(await dela(p).locator("#thread-say").isVisible() && t.includes("share a link") && !t.includes("X12345678</"), "the refusal is still on screen after 6 seconds, under the message box");
    await sql("update feature_switches set state = 'off' where key = 'client_details_allowed'; select 1");
    await label(p, "Your message").fill("Or text me at 512-555-0199 and I will pay you directly");
    await click(p, "Send");
    t = await waitFor(p, "Being checked by the Lawfecta Team");
    ok(true, "a message with contact details and payment outside Lawfecta is held");
    const slotsResp = p.waitForResponse((r) => r.url().includes("/meetings/slots"));
    await click(p, "Book a meeting");
    const slotsJson = await (await slotsResp).json();
    t = await waitFor(p, "Times are shown in your time zone (");
    // Step 8b Part C (R05): a date first, then that date's times, 8 at first, the time zone named, full dates for screen readers
    const bookCard = dela(p).locator(".card[aria-label='Book a meeting']");
    const perDay = await p.evaluate((slots) => {
      const out = [], seen = {};
      slots.forEach((x) => { const d = new Date(x).toDateString(); if (!(d in seen)) { seen[d] = out.length; out.push(0); } out[seen[d]]++; });
      return out;
    }, (slotsJson.slots || []));
    ok(await bookCard.getByLabel("Date", { exact: true }).count() === 1 && await bookCard.locator("#book-times button.slot").count() === Math.min(8, perDay[0]), "one date's times, 8 at first");
    ok(/times in [A-Z][a-z]+/.test(await bookCard.locator("#book-times").innerText()) && /\d{4}/.test(await bookCard.locator("#book-times b").innerText()), "the full date and the time zone are named above the times");
    const aria = await bookCard.locator("#book-times button.slot").first().getAttribute("aria-label");
    ok(/, [A-Z][a-z]+day, [A-Z][a-z]+ \d+, \d{4}$/.test(aria), "each time's name includes the full date (" + aria + ")");
    // Fix (AI review 0.9.0, tests 4; the Track B bug where times stopped at 2:45 PM): every open time of the date is
    // offered once "Show more times" is opened, including the day's last time. Fix (2026-11-09): use the date with the
    // most open times, because late in the day the first date has only a few left and the check failed on GitHub.
    const dateBox = bookCard.getByLabel("Date", { exact: true });
    const busiest = perDay.indexOf(Math.max(...perDay));
    await dateBox.selectOption(await dateBox.locator("option").nth(busiest).getAttribute("value"));
    while (await bookCard.getByRole("button", { name: /^Show more times/ }).count()) await bookCard.getByRole("button", { name: /^Show more times/ }).first().click();
    ok(perDay[busiest] > 24 && await bookCard.locator("#book-times button.slot").count() === perDay[busiest], "every open time of the date is offered, past the old cut-off of 24 (" + perDay[busiest] + ")");
    const other = busiest === 0 ? 1 : 0;
    await dateBox.selectOption(await dateBox.locator("option").nth(other).getAttribute("value"));
    ok(await bookCard.locator("#book-times button.slot").count() === Math.min(8, perDay[other]), "choosing another date shows that date's times");
    ok(!(await dela(p).locator("#book-summary").isVisible()), "no empty box under the times before a time is picked (UI review 2026-11-08)");
    await dela(p).locator(".card[aria-label='Book a meeting'] button.slot").first().click();
    ok((await dela(p).locator("#book-summary").innerText()).includes("Selected:"), "picking a time shows what was selected before booking (UX review I03)");
    await click(p, "Review booking");
    t = await waitFor(p, "Your meetings", 10000).catch(() => text(p));
    t = await waitFor(p, "Time confirmed", 10000);
    // Fix (ChatGPT check 3, 2026-11-13): a room that is still being made says so; "not connected yet" is only for a
    // meeting service that really is not connected
    ok(t.includes("The room opens at") || t.includes("meeting service is connected") || t.includes("Your meeting room is being set up"), "the page says when the room opens, that it is being set up, or that the link comes once the meeting service is connected");
    const roomWas = (await sql(`select room_status from meetings where gig_id = '${gigId}' and status = 'confirmed'`))[0].room_status;
    await sql(`update meetings set room_status = 'pending' where gig_id = '${gigId}' and status = 'confirmed'; select 1`);
    const s2 = await open(browser, "DELA-App", 2700, "&tab=meetings");
    const t2 = await waitFor(s2.page, "Your meeting room is being set up", 10000);
    ok(!t2.includes("Meeting room not connected yet"), "a room that is being made does not say the meeting service is not connected");
    await s2.ctx.close();
    await sql(`update meetings set room_status = '${roomWas}' where gig_id = '${gigId}' and status = 'confirmed'; select 1`);
    ok((await sql(`select count(*)::int n from meetings where gig_id = '${gigId}' and status = 'confirmed'`))[0].n === 1, "one meeting booked");
    await p.screenshot({ path: path.join(SHOTS, "meeting-booked.png"), fullPage: true });
    // Stacey 2026-11-13: "Meetings" is in the menu
    // (the menu of the new layout; the old bottom bar keeps its seven items and has no room for it)
    const menuNow = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; return { nl: r.querySelector(".dela").classList.contains("nl"), has: [...r.querySelectorAll(".nl-side button, .nav button")].some((b) => b.textContent.includes("Meetings")) }; });
    ok(menuNow.nl ? menuNow.has : !menuNow.has, "Meetings is in the menu of the new layout, and not in the old bottom bar (new layout: " + menuNow.nl + ")");
    // Stacey 2026-11-13: the meetings page is a quick view of what is scheduled, with past and canceled folded away
    await dela(p).getByRole("button", { name: "← All meetings" }).click().catch(() => {});
    t = await waitFor(p, "Scheduled (1)", 10000);
    ok(t.includes("\"Join the meeting\" appears on a meeting 10 minutes before it starts.") && !t.includes("Nothing scheduled yet."), "Your meetings lists what is scheduled and says when Join the meeting appears");
    // Fix (2026-11-13): a VideoSDK room opens inside the page, so shortly BEFORE the start time "Join the meeting" must be
    // a button too, not a link to nowhere. The meeting is put inside its join window with a ready VideoSDK room, checked, and put back.
    const was = (await sql(`select id, start_at, end_at from meetings where gig_id = '${gigId}' and status = 'confirmed'`))[0];
    await sql(`update meetings set provider = 'videosdk', room_status = 'ready', room_ref = 'test-room-0001', room_url_attorney = 'dela:join', room_url_freelancer = 'dela:join', start_at = now() + interval '5 minutes', end_at = now() + interval '35 minutes' where id = '${was.id}'; select 1`);
    await s.ctx.close();
    s = await open(browser, "DELA-App", 2700, "&tab=meetings"); p = s.page;
    await dela(p).getByRole("button", { name: "Join the meeting", exact: true }).waitFor({ timeout: 20000 });
    ok(await dela(p).getByRole("button", { name: "Join the meeting", exact: true }).count() === 1 && await dela(p).locator('a[href^="dela:"]').count() === 0, "before the start time, Join the meeting is a button that opens the room in the page, not a link");
    // Stacey 2026-12-10: the transcript tick box is not on the card; it is on "Before you join", required to start the meeting
    ok(!(await text(p)).includes("Transcribe this meeting"), "the meeting card has no transcript tick box");
    await sql(`update meetings set provider = 'vectera', room_status = 'waiting_for_provider', room_ref = '', room_url_attorney = '', room_url_freelancer = '', start_at = '${was.start_at}', end_at = '${was.end_at}' where id = '${was.id}'; select 1`);
    await s.ctx.close();

    // ---------- Freelancer: Inbox, reply, DELA's summary, move the meeting ----------
    s = await open(browser, "DELA-App", 2701, "");
    p = s.page;
    t = await text(p);
    ok(/Inbox\s*1/.test(t) || t.includes("Inbox"), "the Inbox in the top bar");
    await click(p, "Inbox");
    t = await waitFor(p, "Client intake help");
    // Step 30: the Inbox list. Search, filters with counts, an unread mark, what the conversation is about, a preview.
    const row = dela(p).locator(".inbox-row", { hasText: "Client intake help" }).first();
    ok(await dela(p).getByLabel("Search conversations", { exact: true }).isVisible() && /^All \(\d+\)$/.test((await dela(p).getByRole("tab", { name: /^All/ }).innerText()).trim()) && await dela(p).getByRole("tab", { name: /^Unread/ }).count() === 1 && await dela(p).getByRole("tab", { name: /^Gigs/ }).count() === 1 && await dela(p).getByRole("tab", { name: /^Introductions/ }).count() === 1, "the Inbox has a search box and four filters with counts");
    ok((await row.locator(".inbox-kind").innerText()) === "Gig" && (await row.locator(".inbox-prev").innerText()).length > 3 && !(await row.innerText()).includes("512-555-0199"), "a row says what the conversation is and shows the newest message, never one that is being held from this person");
    await dela(p).getByLabel("Search conversations", { exact: true }).fill("zzz nothing like this");
    await waitFor(p, "No conversation matches");
    await dela(p).getByLabel("Search conversations", { exact: true }).fill("intake");
    await p.waitForTimeout(400);
    ok(await dela(p).locator(".inbox-row").count() >= 1 && !(await text(p)).includes("No conversation matches"), "search finds a conversation by its gig");
    await dela(p).getByRole("tab", { name: /^Introductions/ }).click();
    ok(await dela(p).getByRole("tab", { name: /^Introductions/ }).getAttribute("aria-selected") === "true" && await dela(p).locator(".inbox-row", { hasText: "Client intake help" }).count() === 0, "the Introductions filter leaves gig conversations out");
    await dela(p).getByRole("tab", { name: /^All/ }).click();
    // Step 32 (Stacey's second Inbox mockup, 2026-11-17): one list with a quick preview beside it; the privacy rule is a
    // small link, not a banner; "Your meetings" left the page; every row has a real date
    t = await text(p);
    // "Your meetings" left the Inbox where "Meetings" is in the menu (the new layout); the old layout keeps the button
    const nlNow = await p.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").classList.contains("nl"));
    const look32 = { banner: await dela(p).locator(".inbox-page .notice.info").count(), link: await dela(p).getByRole("button", { name: "Privacy and secure sharing" }).count(), meetings: await dela(p).getByRole("button", { name: "Your meetings", exact: true }).count(), nl: nlNow };
    ok(look32.banner === 0 && look32.link === 1 && look32.meetings === (nlNow ? 0 : 1), "no banner; the privacy rule is a link; Your meetings only where the menu has no Meetings: " + JSON.stringify(look32));
    await dela(p).getByRole("button", { name: "Privacy and secure sharing" }).click();
    ok((await text(p)).includes("Dela AI is for operations work") && await dela(p).getByRole("button", { name: "Close the privacy notice" }).count() === 1, "the link opens the approved notice in place");
    await dela(p).getByRole("button", { name: "Close the privacy notice" }).click();
    ok(!(await text(p)).includes("Dela AI is for operations work"), "and it closes again");
    ok(await dela(p).locator("#inbox-list > li").count() >= 1 && (await dela(p).locator("#inbox-total").innerText()).endsWith(" total") && (await dela(p).locator(".inbox-row .inbox-when").first().innerText()).trim().length > 3 && await dela(p).getByLabel("Sort conversations").count() === 1, "the conversations are one list with a count, a date on each row and a sort order");
    const gigRow = dela(p).locator(".inbox-row", { hasText: "Client intake help" }).first();
    if (!((await gigRow.getAttribute("class")) || "").includes("sel")) await gigRow.click();
    // The two small labels are drawn in capitals, so the page's text is compared without regard to case
    await dela(p).locator("#inbox-preview .peek-bubble").first().waitFor({ timeout: 10000 });
    t = (await text(p)).toLowerCase();
    ok(await dela(p).locator("#inbox-preview").isVisible() && t.includes("quick preview") && t.includes("conversation context") && t.includes("recent messages") && await dela(p).locator("#inbox-preview .peek-bubble").count() >= 1 && !(await dela(p).locator("#inbox-preview").innerText()).includes("512-555-0199") && await gigRow.getAttribute("aria-current") === "true", "choosing a row shows its newest messages beside the list, without the held one");
    ok(await dela(p).locator("#inbox-list").isVisible() && await dela(p).getByLabel("Your message").count() === 0, "the preview does not open the conversation");
    // ChatGPT check 4, 2026-11-17: "Open conversation" moved down when the messages loaded. It now sits above them.
    const actsAbove = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const b = r.querySelector("#inbox-open").getBoundingClientRect(), m = r.querySelector("#inbox-preview .peek-bubble").getBoundingClientRect(); return b.bottom <= m.top; });
    ok(actsAbove, "Open conversation sits above the recent messages, so it does not move while they load");
    // Stacey 2026-11-17: no section of a page has a pink background. The chosen row is a neutral grey, and the small
    // tags inside it keep their own colors so they stay easy to tell apart.
    const selLook = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const row = r.querySelector(".inbox-row.sel"); return { row: getComputedStyle(row).backgroundColor, tag: getComputedStyle(row.querySelector(".inbox-kind")).backgroundColor }; });
    ok(selLook.row === "rgb(232, 236, 242)" && selLook.tag !== selLook.row, "the chosen row is grey, not pink, and its tag has a different color: " + JSON.stringify(selLook));
    await dela(p).locator("#inbox-open").click();
    t = await waitFor(p, "Can you start Monday?");
    ok(!t.includes("512-555-0199") && await dela(p).getByLabel("Your message").count() === 1, "Open conversation opens it, and the held message is not shown to the freelancer");
    // Fix (ChatGPT check 4, 2026-11-17): a closed menu shows nothing behind its button, and the button is outlined like
    // the ones beside it, not filled; the header names the person and their firm, with no second card
    const menuLook = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const d = r.querySelector("#thread-ai-btn").parentElement; const c = getComputedStyle(r.querySelector("#thread-ai-btn"));
      return { open: d.open, panel: getComputedStyle(d.querySelector(".menu-panel")).display, bg: c.backgroundColor, box: getComputedStyle(d).boxShadow, who: (r.querySelector("#thread-who") || {}).innerText || "", cards: [...r.querySelectorAll(".card h2")].map((x) => x.innerText) }; });
    ok(menuLook.open === false && menuLook.panel === "none" && menuLook.bg !== "rgb(139, 33, 70)" && menuLook.box === "none", "a closed menu shows no panel and its button is not filled: " + JSON.stringify(menuLook));
    ok(/Attorney/.test(menuLook.who) && !menuLook.cards.includes("Who you are talking with"), "the header says who the freelancer is talking with, in one card: " + JSON.stringify(menuLook));
    // ChatGPT check 4, 2026-11-17: the bubbles named the firm while the header named the person. One name now.
    const names = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; return { head: r.querySelector(".thread-head h1").innerText.trim(), bubble: r.querySelector(".msg-wrap:not(.mine) .msg-meta").innerText.split(" · ")[0].trim() }; });
    ok(names.head.length > 0 && names.head === names.bubble, "the other person's messages carry the same name as the header: " + JSON.stringify(names));
    // The AI tools sit in one menu by the message box; Report and Block sit under More
    ok(await dela(p).locator("#thread-more").count() === 1 && await dela(p).getByRole("button", { name: "✦ Draft an agenda" }).count() === 0 && !t.includes("AI help"), "Report and Block sit under More, and the agenda button is gone from the conversation");
    await dela(p).locator("#thread-ai-btn").click();
    ok((await dela(p).locator("#thread-ai-btn").locator("xpath=..").locator(".menu-item").allInnerTexts()).join("|") === "Draft a reply|Suggest next steps|Summarize conversation", "one AI tools menu with the three tools");
    await click(p, "Summarize conversation");
    t = await waitFor(p, "The attorney asked about intake");
    ok(t.includes("Summary of this conversation") && t.includes("does not change the gig") && t.includes("AI suggestion"), "Dela AI's summary is labeled as an AI suggestion, for reading only");
    await click(p, "Dismiss");
    await dela(p).locator("#thread-ai-btn").click();
    await click(p, "Draft a reply");
    t = await waitFor(p, "Suggested draft");
    ok(t.includes("Thanks, Monday works for me.") && t.includes("A suggestion, not sent.") && (await label(p, "Your message").inputValue()) === "", "the drafted reply is shown as a suggestion and is not put in the box by itself");
    await click(p, "Use suggestion");
    ok((await label(p, "Your message").inputValue()) === "Thanks, Monday works for me.", "Use suggestion puts the draft in the message box, for the member to send");
    await click(p, "Send");
    await waitFor(p, "Thanks, Monday works for me.");
    // Step 32 (Stacey's second messages mockup): bubbles at the sender's side and only as wide as their words; "Edit"
    // and "Remove" in a three-dot menu while the 15 minutes last; a reply in a thread beside the conversation
    const mineWrap = dela(p).locator(".msg-wrap.mine", { hasText: "Thanks, Monday works for me." }).last();
    const sides = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const L = r.querySelector(".msg-list").getBoundingClientRect(); const mine = [...r.querySelectorAll(".msg-wrap.mine .msg")].pop().getBoundingClientRect(); const theirs = r.querySelector(".msg-wrap:not(.mine) .msg").getBoundingClientRect();
      return { mineRight: L.right - mine.right < 60, theirsLeft: theirs.left - L.left < 60, narrow: mine.width < L.width * 0.86 }; });
    ok(sides.mineRight && sides.theirsLeft && sides.narrow, "my message sits at the right, theirs at the left, and a bubble is not full width: " + JSON.stringify(sides));
    await mineWrap.locator("details.dmenu summary").click();
    ok((await mineWrap.locator(".menu-item").allInnerTexts()).join("|") === "Edit message|Remove message" && (await mineWrap.innerText()).includes("Shown only within 15 minutes of sending."), "a fresh message of mine has Edit and Remove in its three-dot menu, with the 15 minute note");
    await p.keyboard.press("Escape");
    ok(await dela(p).locator(".msg-wrap:not(.mine) details.dmenu").count() === 0, "the other person's messages have no such menu");
    const theirs = dela(p).locator(".msg-wrap:not(.mine)", { hasText: "Can you start" }).first();
    await theirs.locator(".msg-reply").click();
    t = await waitFor(p, "No replies yet");
    ok(await dela(p).locator("#thread-side").isVisible() && t.includes("Original message") && t.includes("Reply to this specific message without interrupting the main conversation.") && await dela(p).getByLabel("Reply in thread", { exact: true }).count() === 1 && await dela(p).getByLabel("Your message").isVisible(), "Reply in thread opens the thread beside the conversation, which stays in view");
    await dela(p).getByLabel("Reply in thread", { exact: true }).fill("Yes, I can start Monday morning.");
    await click(p, "Send reply →");
    await waitFor(p, "Reply sent in the thread.");
    await dela(p).locator("#thread-side .msg-wrap", { hasText: "Yes, I can start Monday morning." }).waitFor({ timeout: 8000 });
    ok(await dela(p).locator(".thread-main .msg-wrap", { hasText: "Yes, I can start Monday morning." }).count() === 0 && (await theirs.locator(".msg-reply").innerText()).includes("1 reply"), "the reply stays in its thread, and the message counts 1 reply");
    await dela(p).getByRole("button", { name: "Close the thread" }).click();
    ok(await dela(p).locator("#thread-side").isHidden(), "the X closes the thread");
    await s.ctx.close();
    s = await open(browser, "DELA-App", 2701, "&tab=meetings");
    p = s.page;
    t = await waitFor(p, "Time confirmed");
    ok(/(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \w+ \d+, 20\d\d, .* (Time|Universal|Coordinated)/.test(t), "the meeting shows the full date with the year and the time zone by name (UX review I02)");
    await click(p, "Change the time");
    await waitFor(p, "Choose a new time");
    await waitFor(p, "Times are shown in your time zone (");
    // Fix (2027-01-01): choose the second date before taking its 4th time. Late in the freelancer's day the first date has
    // only 1 to 3 times left (12 hours' notice, and the meeting's own time is left out), so the 4th never appeared and the
    // check failed on GitHub between about 09:30 and 10:15 UTC. The second date always has 30 or more.
    const newDate = dela(p).locator(".card[aria-label='Book a meeting']").getByLabel("Date", { exact: true });
    await newDate.selectOption(await newDate.locator("option").nth(1).getAttribute("value"));
    await dela(p).locator(".card[aria-label='Book a meeting'] button.slot").nth(3).waitFor({ timeout: 15000 });
    await dela(p).locator(".card[aria-label='Book a meeting'] button.slot").nth(3).click();
    await click(p, "Review the new time");
    await waitFor(p, "One update went to both of you", 10000);
    const ms = await sql(`select status from meetings where gig_id = '${gigId}' order by created_at`);
    ok(ms.map((x) => x.status).join(",") === "rescheduled,confirmed", "the new time replaces the old one");
    const moved = (await sql("select count(*)::int n from notifications where title like 'Meeting moved%' and channel = 'in_app'"))[0].n;
    ok(moved === 2, "one update reaches both people");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    const wide = await p.evaluate(() => { const out = []; document.querySelector(".dela-host").shadowRoot.querySelectorAll("*").forEach((e) => { const r = e.getBoundingClientRect(); if (r.right > 392) out.push(e.tagName + "." + e.className + " " + Math.round(r.right) + " " + (e.textContent || "").slice(0, 40)); }); return out.slice(0, 8); });
    if (wide.length) console.log("wide:", wide.join(" | "));
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 392, "the meetings page fits a phone screen");
    await s.ctx.close();

    // ---------- After the meeting ----------
    await sql(`update meetings set start_at = now() - interval '1 hour', end_at = now() - interval '30 minutes' where gig_id = '${gigId}' and status = 'confirmed'`);
    s = await open(browser, "DELA-App", 2701, "&tab=meetings");
    p = s.page;
    await waitFor(p, "Did the meeting happen?");
    // Step 8b Part C: no answer is chosen for the member
    ok(await label(p, "Did the meeting happen?").inputValue() === "", "the attendance answer starts with no choice selected");
    await label(p, "Short summary").fill("We agreed I will send a proposal by Friday.");
    await click(p, "Send");
    await waitFor(p, "Choose what happened first.");
    await label(p, "Did the meeting happen?").selectOption("yes");
    await click(p, "Send");
    t = await waitFor(p, "Waiting for the other person");
    ok(t.includes("One person confirmed"), "attendance waits for both");
    await s.ctx.close();

    // ---------- Lawfecta Team ----------
    s = await open(browser, "DELA-Admin", 1, "&tab=control");
    p = s.page;
    await dela(p).getByRole("tab", { name: "Meetings and messages" }).click();
    t = await waitFor(p, "The last 30 days");
    ok(t.includes("VideoSDK is not connected yet") && t.includes("VIDEOSDK_API_KEY") && t.includes("Meetings booked"), "the team sees the counts and that the meeting service is not connected");
    await dela(p).getByRole("tab", { name: "Gigs" }).click();
    t = await waitFor(p, "Held for a check");
    ok(t.includes("512-555-0199"), "the held message waits in the Gigs tab for a decision");
    await s.ctx.close();

    // ---------- Cancel from the meeting card (found reading the page for the UX handoff, 2026-11-18): the button asks
    // why, with the late-cancel hours from the settings, and cancels. It used to stop on a missing value. ----------
    // The meeting of this test is put back as a confirmed meeting three days ahead, whatever the steps above left it as
    console.log("meeting before the cancel check:", JSON.stringify(await sql(`select status from meetings where gig_id = '${gigId}' order by created_at`)));
    await sql(`update meetings set status = 'confirmed', start_at = now() + interval '3 days', end_at = now() + interval '3 days 30 minutes' where id = (select id from meetings where gig_id = '${gigId}' and status <> 'rescheduled' order by created_at desc limit 1); select 1`);
    s = await open(browser, "DELA-App", 2701, "&tab=meetings");
    p = s.page;
    await waitFor(p, "Change the time");
    let asked = "";
    p.on("dialog", (d) => { asked = d.message(); });
    await click(p, "Cancel");
    for (let i = 0; i < 40 && (await sql(`select count(*)::int n from meetings where gig_id = '${gigId}' and status = 'canceled'`))[0].n === 0; i++) await p.waitForTimeout(200);
    ok(/^Why are you canceling\? Both of you are told\. Less than \d+ hours? before counts as a late cancel\.$/.test(asked), "Cancel asks why and names the late-cancel hours: " + asked);
    ok((await sql(`select count(*)::int n from meetings where gig_id = '${gigId}' and status = 'canceled'`))[0].n === 1 && (await sql(`select count(*)::int n from meetings where gig_id = '${gigId}' and status = 'confirmed'`))[0].n === 0, "Cancel on the meeting card cancels the meeting");
    await s.ctx.close();

    console.log("\n" + passed + " browser checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
