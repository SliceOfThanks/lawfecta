// Step 96d: nudges that finish the rest, and faster approval (docs/briefs/step-96d-nudges.md).
// With the switches at "Lawfecta Team" (the Team and the listed test accounts): Home's "Complete your profile" card
// shows one next thing, what it gains and one button; the button opens the exact screen (a missing detail, the
// license form) or does it in place (the LinkedIn check, availability), and the card moves on to the next thing.
// The link in a reminder email (?tab=home&next=KEY&side=SIDE) opens that thing, says "That is done already" when it
// was done in between, never does an in-place step by itself, and offers the other workspace when it is for that side.
// Decision 1: a freelancer waiting only for the LinkedIn check sees the expected time, finds the open gig and sends a
// proposal; the attorney sees "LinkedIn check in progress" and no "Choose" until the check has passed. Outside the
// reach, Home is as before. The accessibility rules pass on the card.
//   node tests/pw/nudges-test.js   (with tests/pw/server.ts running)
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
const focusId = (p) => sr(p, "return r.activeElement ? r.activeElement.id : ''");
const card = (p) => sr(p, "const c = r.querySelector('#home-next-card'); return c ? c.innerText : ''");
const person = (bd) => `(select id from people where bd_member_id = ${bd})`;
async function makeMember(bd, side, plan, name) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side(${person(bd)}, '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}
const team = (bd) => sql(`insert into staff_roles (person_id, role) select ${person(bd)}, 'support' where not exists (select 1 from staff_roles where person_id = ${person(bd)} and role = 'support' and revoked_at is null); select 1`);
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const axe = async (page, what, within) => {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
  const v = await page.evaluate(async (w) => {
    const r = await window.axe.run({ include: [[".dela-host", w]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return r.violations.map((x) => x.id + " (" + x.impact + "): " + x.nodes.slice(0, 3).map((n) => n.target.join(" ") + " [" + (n.failureSummary || "").split("\n").slice(1, 3).join("; ").slice(0, 160) + "]").join(" || "));
  }, within);
  ok(v.length === 0, "accessibility rules pass on " + what + (v.length ? ": " + v.join(" ### ") : ""));
};
const FL = 5941, ATT = 5942, BOTH = 5943, OUT = 5944;
const KEYS = "'profiles', 'new_layout', 'freelancer_verification', 'attorney_verification', 'flex_gigs', 'public_gigs', 'guided_onboarding', 'onboarding_nudges', 'proposals_while_checking', 'gig_chat'";
const LI = "https://www.linkedin.com/in/nora-nudge-" + FL;
const BODY = (first) => JSON.stringify({ first_name: first, last_name: "Nudge", headline: "", summary: "I prepare discovery for small family law firms.", practice_areas: ["Family law"],
  services: [{ title: "Discovery responses", for_whom: "Solo attorneys", price_from_cents: 30000, price_to_cents: 90000, unit: "fixed" }], experience: "8 years", software: ["Clio"], software_none: false,
  timezone: "Central", capacity_hours_week: 20, linkedin: LI, acknowledged: true });

(async () => {
  const browser = await chromium.launch();
  let s, p, t, before = null, liSetting = null;
  try {
    before = (await sql(`select jsonb_object_agg(key, state) sw from feature_switches where key in (${KEYS})`))[0].sw;
    liSetting = (await sql(`select value::text v from settings where key = 'verify.freelancer_linkedin'`))[0]?.v ?? null;
    await sql(`update feature_switches set state = 'everyone' where key in (${KEYS}); update feature_switches set state = 'off' where key in ('guided_onboarding', 'onboarding_nudges', 'proposals_while_checking');
      update settings set value = 'true' where key = 'verify.freelancer_linkedin'; select 1`);
    await makeMember(FL, "freelancer", "fl_plus", "Nora Nudge");
    await makeMember(ATT, "attorney", "att_pro", "Abe Attorney");
    await makeMember(BOTH, "attorney", "att_plus", "Bea Both");
    await sql(`select dela_ensure_side(${person(BOTH)}, 'freelancer', 'fl_plus', 'staff_grant'); select 1`);
    await makeMember(OUT, "freelancer", "fl_plus", "Ollie Outside");
    // On the Lawfecta Team, so the switches at "staff" reach them and the LinkedIn check waits for a person
    await team(FL); await team(ATT); await team(BOTH);
    await sql(`delete from proposals where freelancer_id = ${person(FL)}; delete from linkedin_checks where person_id = ${person(FL)};
      insert into member_profiles (person_id, side, body, missing, score) values (${person(FL)}, 'freelancer', '${BODY("Nora")}', '{headline}', 90)
        on conflict (person_id, side) do update set body = excluded.body, missing = excluded.missing, availability_confirmed_at = null;
      select dela_profile_refresh(${person(FL)}, 'freelancer'); select 1`);
    // The attorney: verified, with an open public gig
    await sql(`insert into member_profiles (person_id, side, body, missing, score) select ${person(ATT)}, 'attorney', '{"first_name": "Abe", "firm_name": "Example Legal"}', '{}', 100 on conflict do nothing;
      insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) select ${person(ATT)}, 'snd-l', 'TX', 'ND${ATT}', 'ND${ATT}', 'A', 'video', 'verified' where not exists (select 1 from licenses where request_id = 'snd-l');
      select dela_profile_refresh(${person(ATT)}, 'attorney'); select 1`);
    const attOrg = (await sql(`select dela_side_org(${person(ATT)}, 'attorney') o`))[0].o;
    const apb = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values ('${attOrg}', 'Discovery SOP', 'approved', 1, 1, 100, 'snd-pb-${Date.now()}', ${person(ATT)}) returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${apb}', 1, '{"title":"Discovery SOP","steps":[{"text":"a"}]}', ${person(ATT)}); select 1`);
    const gig = (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
      values ('${attOrg}', ${person(ATT)}, '${apb}', 1, 'Discovery responses for a divorce (96d)', '{"task":"Draft discovery responses"}', 30000, 90000, 'open', now(), now() + interval '14 days', 'snd-g-${Date.now()}', 'public') returning id`))[0].id;

    // ---------- Off: Home is as before ----------
    s = await open(browser, FL, "&tab=home"); p = s.page;
    t = await waitFor(p, "Complete your profile", 10000);
    ok((await dela(p).locator("#home-next-card").count()) === 0, "with the switch off, the old card shows and no next-thing card");
    await s.ctx.close();

    // ---------- Freelancer: one next thing at a time ----------
    await sql(`update feature_switches set state = 'staff' where key in ('onboarding_nudges', 'proposals_while_checking'); select 1`);
    s = await open(browser, OUT, "&tab=home"); p = s.page;
    await waitFor(p, "Your Workspace", 10000);
    ok((await dela(p).locator("#home-next-card").count()) === 0, "at \"Lawfecta Team\", a member outside the Team and the test list keeps Home as before");
    await s.ctx.close();

    s = await open(browser, FL, "&tab=home"); p = s.page;
    await dela(p).locator("#home-next-card").waitFor({ timeout: 10000 });
    t = await card(p);
    ok(t.includes("Complete your profile") && t.includes("11 of 12 details complete") && t.includes("Your next step") && t.includes("Add a headline") && t.includes("Attorneys read it first in search."),
      "the card names one thing, with what it gains: " + t.replace(/\n/g, " | "));
    ok((await sr(p, "return r.querySelectorAll('#home-next-card .hrow').length")) === 0 && (await sr(p, "return r.querySelector('#home-next-go').textContent")) === "Add it now", "one thing, not a list, and one button");
    await axe(p, "the next-thing card", "#home-next-card");
    await p.screenshot({ path: path.join(SHOTS, "96d-1-home-next.png"), fullPage: true });
    await dela(p).locator("#home-next-go").click();
    t = await waitFor(p, "Headline", 8000);
    ok(t.includes("Summary") && (await sr(p, "return !!r.querySelector('#pf-sec-summary')")), "\"Add it now\" opens the profile where the headline is");
    await s.ctx.close();

    // The headline added elsewhere: the email's link for it now says it is done, and shows what is next (the check)
    await sql(`update member_profiles set body = body || '{"headline": "Family law paralegal"}', missing = '{}' where person_id = ${person(FL)} and side = 'freelancer';
      select dela_profile_refresh(${person(FL)}, 'freelancer'); select 1`);
    s = await open(browser, FL, "&tab=home&next=field-headline&side=freelancer"); p = s.page;
    await dela(p).locator("#home-next-card").waitFor({ timeout: 10000 });
    t = await waitFor(p, "That is done already. Here is the next thing.", 6000);
    t = await card(p);
    ok(t.includes("One thing left") && t.includes("Send your LinkedIn profile for the check") && t.includes("within 2 business days"), "a link for something done in between says so and shows the next thing: " + t.replace(/\n/g, " | "));
    ok((await sr(p, "return r.querySelector('#home-next-li').value")) === LI, "the LinkedIn address from the profile is ready to send");
    ok(!(await p.evaluate(() => location.search)).includes("next="), "the link's request is taken off the address");
    // Step 140: with "Connect LinkedIn" on, Home sends the member to the "LinkedIn check" card, where the sign-in is
    await s.ctx.close();
    await sql("update feature_switches set state = 'everyone' where key = 'linkedin_connect'; select 1");
    s = await open(browser, FL, "&tab=home&side=freelancer"); p = s.page;
    await dela(p).locator("#home-next-card").waitFor({ timeout: 10000 });
    t = await card(p);
    ok(t.includes("Open my LinkedIn check") && t.includes("Sign in to LinkedIn there to pass the check right away.") && (await sr(p, "return !r.querySelector('#home-next-li')")), "with Connect LinkedIn on, Home's card has one button to the LinkedIn check and no address box: " + t.replace(/\n/g, " | "));
    await dela(p).locator("#home-next-go").click();
    t = await waitFor(p, "Sign in to LinkedIn to pass this check right away", 8000);
    ok((await sr(p, "return !!r.querySelector('#sec-verify #li-connect')")), "the button opens the Profile page at the \"LinkedIn check\" card with \"Connect LinkedIn\"");
    ok(Number((await sql(`select count(*)::int n from linkedin_checks where person_id = ${person(FL)}`))[0].n) === 0, "and nothing was sent by that click");
    await s.ctx.close();
    await sql("update feature_switches set state = 'off' where key = 'linkedin_connect'; select 1");
    s = await open(browser, FL, "&tab=home&side=freelancer"); p = s.page;
    await dela(p).locator("#home-next-card").waitFor({ timeout: 10000 });
    // Sent in place; a double click sends one check
    await dela(p).locator("#home-next-go").dblclick();
    await waitFor(p, "Confirm that you are available for new work", 8000);
    ok(Number((await sql(`select count(*)::int n from linkedin_checks where person_id = ${person(FL)} and status = 'pending'`))[0].n) === 1, "the check is sent once, in place, and the card moves on to availability");
    await s.ctx.close();

    // The email link for availability brings them to the button but never confirms by itself
    s = await open(browser, FL, "&tab=home&next=availability&side=freelancer"); p = s.page;
    await dela(p).locator("#home-next-card").waitFor({ timeout: 10000 });
    await p.waitForTimeout(400);
    ok((await focusId(p)) === "home-next-go" && (await sql(`select availability_confirmed_at from member_profiles where person_id = ${person(FL)} and side = 'freelancer'`))[0].availability_confirmed_at === null,
      "the link puts the keyboard on \"I am available for new work\" and confirms nothing by itself");
    await dela(p).locator("#home-next-go").click();
    await waitFor(p, "Your LinkedIn check is with the Lawfecta Team", 8000);
    t = await card(p);
    ok(t.includes("Almost ready") && t.includes("It usually takes up to 2 business days. You get a notice when it is done. You can send proposals now.") && t.includes("See open gigs"),
      "while the Team checks: the expected time from the setting, and proposals are open: " + t.replace(/\n/g, " | "));
    await axe(p, "the waiting card", "#home-next-card");
    await p.screenshot({ path: path.join(SHOTS, "96d-2-home-waiting.png"), fullPage: true });

    // ---------- Decision 1: a proposal during the check ----------
    await dela(p).locator("#home-next-go").click();
    t = await waitFor(p, "You can send proposals to the open gigs below now.", 8000);
    ok(t.includes("Discovery responses for a divorce (96d)"), "Work lists the open gig and says proposals are open during the check");
    await dela(p).getByText("Discovery responses for a divorce (96d)").first().click();
    t = await waitFor(p, "Your proposal", 8000);
    ok(t.includes("Your LinkedIn check is with the Lawfecta Team, usually within 2 business days. You can send this proposal now"), "the proposal form says the attorney sees the check in progress");
    // QA review S4: the note comes from the server's own answer. Invited while the check needs more: no promise of a send
    await sql(`insert into gig_invitations (gig_id, freelancer_id, invited_by) values ('${gig}', ${person(FL)}, ${person(ATT)});
      update linkedin_checks set status = 'needs_more', decided_at = now() where person_id = ${person(FL)} and status = 'pending'; select 1`);
    await p.goto(`${BASE}/page/DELA-App?uid=${FL}&plan=&tab=work&gig=${gig}`);
    t = await waitFor(p, "Your proposal", 10000);
    ok(!t.includes("You can send this proposal now") && (await dela(p).locator("#prop-checking").count()) === 0, "a check that needs more: the form does not say the proposal can be sent now");
    await sql(`delete from gig_invitations where gig_id = '${gig}' and freelancer_id = ${person(FL)};
      update linkedin_checks set status = 'pending', decided_at = null where person_id = ${person(FL)} and status = 'needs_more'; select 1`);
    await p.goto(`${BASE}/page/DELA-App?uid=${FL}&plan=&tab=work&gig=${gig}`);
    t = await waitFor(p, "You can send this proposal now", 10000);
    await dela(p).getByLabel("Your total price ($)").fill("500");
    await dela(p).getByLabel("Days to deliver").fill("5");
    await dela(p).getByLabel("What your price includes").fill("Responses to every interrogatory");
    await dela(p).getByRole("button", { name: /^Send proposal/ }).click();
    await waitFor(p, "The attorney sees \"LinkedIn check in progress\" and can choose your proposal once the check has passed", 8000);
    ok(Number((await sql(`select count(*)::int n from proposals where freelancer_id = ${person(FL)} and status = 'sent' and sent_while_checking`))[0].n) === 1, "the proposal is sent and remembers it went out during the check");
    await s.ctx.close();

    // ---------- The attorney: "check in progress", and Choose waits ----------
    s = await open(browser, ATT, "&tab=projects&gig=" + gig + "&view=proposals"); p = s.page;
    t = await waitFor(p, "Compare proposals", 10000);
    t = await waitFor(p, "LinkedIn check in progress", 8000);
    ok(t.includes("You can choose it once the check has passed.") && (await dela(p).getByRole("button", { name: "Choose", exact: true }).count()) === 0, "the attorney sees the check in progress and no Choose button yet");
    await p.screenshot({ path: path.join(SHOTS, "96d-3-attorney-check.png"), fullPage: true });
    await s.ctx.close();
    // The Team passes it: the attorney is told, and Choose is there
    await sql(`update linkedin_checks set status = 'verified', decided_at = now() where person_id = ${person(FL)} and status = 'pending'; select dela_profile_refresh(${person(FL)}, 'freelancer'); select 1`);
    ok(Number((await sql(`select count(*)::int n from notifications n join proposals pr on n.dedupe_key = 'propchk:' || pr.id || ':verified:in_app' where n.person_id = ${person(ATT)} and pr.freelancer_id = ${person(FL)} and n.title = 'Nora''s LinkedIn check passed'`))[0].n) === 1, "the attorney gets a notice that the check passed");
    s = await open(browser, ATT, "&tab=projects&gig=" + gig + "&view=proposals"); p = s.page;
    await waitFor(p, "Compare proposals", 10000);
    await dela(p).getByRole("button", { name: "Choose", exact: true }).waitFor({ timeout: 8000 });
    ok(!(await text(p)).includes("LinkedIn check in progress"), "once passed: no badge, and Choose is there");
    await s.ctx.close();
    // QA review N7: an email link for something done already, with nothing left: the words stay in a card on Home
    s = await open(browser, ATT, "&tab=home&next=license&side=attorney"); p = s.page;
    await waitFor(p, "That is done already. Nothing else is needed right now.", 8000);
    await p.waitForTimeout(5000);
    ok((await sr(p, "const c = r.querySelector('#home-done-card'); return c ? c.textContent : ''")) === "That is done already. Nothing else is needed right now.", "the words are in a card at the top of Home, still there 5 seconds later");
    await s.ctx.close();

    // ---------- The attorney's own next thing: the license, asked in place ----------
    await sql(`update member_profiles set body = '{"first_name": "Bea", "last_name": "Both", "firm_name": "Both Law", "practice_areas": ["Family law"], "jurisdictions": ["TX"], "city": "Austin", "state": "TX"}', missing = '{}' where person_id = ${person(BOTH)} and side = 'attorney';
      insert into member_profiles (person_id, side, body, missing, score) select ${person(BOTH)}, 'attorney', '{"first_name": "Bea", "last_name": "Both", "firm_name": "Both Law", "practice_areas": ["Family law"], "jurisdictions": ["TX"], "city": "Austin", "state": "TX"}', '{}', 100 on conflict do nothing;
      select dela_profile_refresh(${person(BOTH)}, 'attorney'); select 1`);
    s = await open(browser, BOTH, "att_plus&tab=home&next=license&side=attorney"); p = s.page;
    ok((await sql(`select side from sessions where person_id = ${person(BOTH)} order by created_at desc limit 1`))[0].side === "attorney", "the two-sided member starts in the attorney workspace");
    await dela(p).locator("#lic-ask").waitFor({ timeout: 10000 });
    ok((await sr(p, "return r.querySelector('#lic-h').textContent")) === "Add your bar license", "the email link for the license opens the license form in place");
    await axe(p, "the license form opened from the link", "#lic-ask");
    await dela(p).locator("#lic-cancel").click();
    t = await card(p);
    ok(t.includes("One thing left") && t.includes("Verify your bar license") && t.includes("Freelancers only see gigs from verified attorneys.") && (await sr(p, "return r.querySelector('#home-next-go').textContent")) === "Add my license",
      "\"Not now\" leaves the attorney's card naming the license: " + t.replace(/\n/g, " | "));
    await dela(p).locator("#home-next-go").click();
    await dela(p).locator("#lic-ask").waitFor({ timeout: 8000 });
    ok(true, "\"Add my license\" opens the same form");
    await dela(p).locator("#lic-cancel").click();
    await p.screenshot({ path: path.join(SHOTS, "96d-4-attorney-license.png"), fullPage: true });
    await s.ctx.close();
    // A link for the other workspace offers to switch to it, then opens what it asked for there
    s = await open(browser, BOTH, "att_plus&tab=home&next=field-first_name&side=freelancer"); p = s.page;
    await dela(p).locator("#home-next-side").waitFor({ timeout: 10000 });
    // Fix (step 113, 2026-12-11): the browser remembers the workspace chosen last, but a link that names a side keeps
    // this card; the remembered side is not used then
    await p.evaluate((k) => localStorage.setItem(k, "attorney"), "dela.side." + BOTH);
    await p.reload();
    await dela(p).locator("#home-next-side").waitFor({ timeout: 10000 });
    ok(true, "a link that names a side still offers the switch when another side is remembered");
    t = await sr(p, "return r.querySelector('#home-next-side').innerText");
    ok(t.includes("This link is for your freelancer workspace") && t.includes("Switch to the freelancer workspace") && (await dela(p).locator("#home-next-card").count()) === 0,
      "a link for the other workspace says so and offers to switch, without the attorney's card: " + t.replace(/\n/g, " | "));
    await axe(p, "the other-workspace card", "#home-next-side");
    await dela(p).locator("#home-next-switch").click();
    await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot; return !!r.querySelector("#pf-sec-basics"); }, null, { timeout: 10000 });
    ok((await sql(`select side from sessions where person_id = ${person(BOTH)} order by created_at desc limit 1`))[0].side === "freelancer", "after the switch, the freelancer profile opens where the first name goes");
    await s.ctx.close();

    console.log("\nALL " + passed + " CHECKS PASSED (" + popups + " pop-ups)");
  } finally {
    await sql(`update staff_roles set revoked_at = now() where person_id in (${person(FL)}, ${person(ATT)}, ${person(BOTH)}) and revoked_at is null; select 1`).catch(() => {});
    if (liSetting !== null) await sql(`update settings set value = '${liSetting}'::jsonb where key = 'verify.freelancer_linkedin'; select 1`).catch(() => {});
    if (before) await sql(`update feature_switches f set state = x.value from jsonb_each_text('${JSON.stringify(before)}'::jsonb) x where f.key = x.key; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
