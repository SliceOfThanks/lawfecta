// Step 96c: the guided path for a new agency owner (docs/briefs/step-96c-agency-path.md). Six screens: the agency,
// what it does, its services, the owner, the team, and the agency as attorneys see it. With the switch at "Lawfecta
// Team" only the listed test accounts and the Team get it. On it: one box drafts both profiles; the agency's practice
// areas, states and tools are tags; services are cards; the owner's own profile is written from the same words;
// leaving and coming back opens the same screen; team members' emails are invited at once; the reward is the agency as
// an attorney sees it on a proposal. The business details are asked in place at the agency's first proposal (a test
// account passes at once) and at "Post the gig" (a real agency waits for the Team: the gig is "Ready to go live" and
// goes live by itself once the business check and the owner's LinkedIn check have passed).
// Also: a team member keeps the freelancer path, Home's card for a complete profile and for a skipped screen, the
// accessibility rules on every screen and on the dialog, and the agency counts in the admin area.
//   node tests/pw/start-agency-test.js   (with tests/pw/server.ts running)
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
const val = (p, sel) => sr(p, "const e = r.querySelector(a); return e ? e.value : null", sel);
const focusId = (p) => sr(p, "return r.activeElement ? r.activeElement.id : ''");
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
const AO = 5981, AB = 5982, MATE = 5983, NOTAG = 5984, STAFF = 5985, ATT = 5986;
const KEYS = "'profiles', 'ai_generation', 'new_layout', 'freelancer_verification', 'attorney_verification', 'flex_gigs', 'guided_onboarding', 'agency_team', 'agency_hiring', 'engagements', 'gig_chat', 'library_workspace', 'document_editor_v2', 'proposals_while_checking'";
const NOTES = "We are four paralegals in Austin, Texas. We draft discovery, prepare e-filings and set up case files in Clio for small family law firms in Texas and Oklahoma.";
const agencyGig = async (bd, title, req) => {
  const org = (await sql(`select dela_side_org(${person(bd)}, 'freelancer') o`))[0].o;
  const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values ('${org}', 'Client intake', 'approved', 1, 1, 100, '${req}-pb', ${person(bd)}) returning id`))[0].id;
  await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '{"title": "Client intake", "steps": [{"text": "Collect the intake form"}]}', ${person(bd)}); select 1`);
  return (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
    values ('${org}', ${person(bd)}, '${pb}', 1, '${title}', '{"title": "${title}", "task": "Collect each intake form the same day.", "outcome": "Every form saved", "steps": ["Collect it", "Save it"]}', 50000, 80000, '${req}') returning id`))[0].id;
};

(async () => {
  const browser = await chromium.launch();
  let s, p, t, before = null, liSetting = null;
  try {
    before = (await sql(`select jsonb_object_agg(key, state) sw from feature_switches where key in (${KEYS})`))[0].sw;
    liSetting = (await sql(`select value::text v from settings where key = 'verify.freelancer_linkedin'`))[0]?.v ?? null;
    await sql(`update feature_switches set state = 'everyone' where key in (${KEYS}); update feature_switches set state = 'staff' where key = 'guided_onboarding';
      update settings set value = 'true' where key = 'verify.freelancer_linkedin'; select 1`);
    await makeMember(AO, "freelancer", "fl_business", "Ria Rivera");
    await makeMember(AB, "freelancer", "fl_business", "Bo Becker");
    await makeMember(MATE, "freelancer", "fl_plus", "Mia Mate");
    await makeMember(NOTAG, "freelancer", "fl_business", "Nat Notest");
    await makeMember(STAFF, "attorney", "att_free", "Olive Owner");
    await makeMember(ATT, "attorney", "att_pro", "Ann Attorney");
    await sql(`insert into staff_roles (person_id, role) select ${person(STAFF)}, 'owner' where not exists (select 1 from staff_roles where person_id = ${person(STAFF)} and role = 'owner' and revoked_at is null); select 1`);
    await sql(`delete from start_progress where person_id in (${person(AO)}, ${person(AB)}, ${person(MATE)}, ${person(NOTAG)}); select 1`);
    // AO is a listed test account (step 95): their LinkedIn check and business details pass as they are sent
    await sql(`select dela_test_member_set('m${AO}@test.invalid', 'fl_business', 1, 'agency path test'); select 1`);
    // Fix (check 96c): an older check for another address waits, made before the account was listed (as on the site),
    // so it did not pass by itself. Screen 4 gives a new address; finishing must send it for a new check.
    await sql(`set local session_replication_role = replica;
      insert into linkedin_checks (person_id, url, status) select ${person(AO)}, 'https://www.linkedin.com/in/old-address-${AO}', 'pending' where not exists (select 1 from linkedin_checks where person_id = ${person(AO)}); select 1`);
    // An attorney's open gig the agency can send a proposal to
    await sql(`insert into member_profiles (person_id, side, body, missing, score) select ${person(ATT)}, 'attorney', '{"firm_name": "Example Legal"}', '{}', 100 on conflict do nothing;
      insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) select ${person(ATT)}, 'sag-l', 'TX', 'AG${ATT}', 'AG${ATT}', 'A', 'video', 'verified' where not exists (select 1 from licenses where request_id = 'sag-l');
      select dela_profile_refresh(${person(ATT)}, 'attorney'); select 1`);
    const attOrg = (await sql(`select dela_side_org(${person(ATT)}, 'attorney') o`))[0].o;
    const apb = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values ('${attOrg}', 'Intake SOP', 'approved', 1, 1, 100, 'sag-apb', ${person(ATT)}) returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${apb}', 1, '{"title":"Intake SOP","steps":[{"text":"a"}]}', ${person(ATT)}); select 1`);
    const attGig = (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
      values ('${attOrg}', ${person(ATT)}, '${apb}', 1, 'Intake for a family law firm', '{"task":"Intake"}', 30000, 90000, 'open', now(), now() + interval '14 days', 'sag-ag', 'public') returning id`))[0].id;

    // ---------- At "Lawfecta Team": a test account gets the path, another agency owner does not ----------
    s = await open(browser, NOTAG, "&tab=home"); p = s.page;
    t = await text(p);
    ok(!t.includes("Tell Dela AI about your agency") && (await dela(p).locator("#home-start").count()) === 0, "with the switch at the Team, an agency owner who is not a test account sees Home as before");
    await s.ctx.close();

    // ---------- Screen 1: the test account lands on "Get started" ----------
    s = await open(browser, AO, "&tab=home"); p = s.page;
    t = await waitFor(p, "Tell Dela AI about your agency", 10000);
    ok(t.includes("Get started") && t.includes("Step 1 of 6") && t.includes("What Dela AI writes for you") && t.includes("Your business details are asked later"), "a new agency owner lands on \"Get started\", screen 1 of 6, and is told the business details come later");
    ok((await val(p, "#st-first")) === "Member" && (await val(p, "#st-last")) === String(AO), "the owner's name comes from the account");
    const names = await sr(p, "return [...r.querySelectorAll('#st-steps button')].map((b) => b.getAttribute('aria-label'))");
    ok(names.length === 6 && names[1].includes("What your agency does") && names[2].includes("Your agency's services") && names[3].includes("You, the owner") && names[4].includes("Your team") && names[5].includes("Your agency is set up"), "the six screens are named as planned: " + names.join(" | "));
    ok(t.includes("Never type Social Security numbers, account numbers or passwords."), "the sensitive data notice is where they type");
    await axe(p, "the agency's screen 1");
    await p.screenshot({ path: path.join(SHOTS, "96c-1-tell-dela.png"), fullPage: true });
    await dela(p).locator("#st-way-about").click();
    ok((await sr(p, "return r.querySelector('#st-notes').placeholder")) === "Paste the About text from your agency's website here." && (await focusId(p)) === "st-notes", "\"Paste my agency's About text\" readies the box");
    await dela(p).locator("#st-notes").fill(NOTES);
    ok((await val(p, "#st-agency-name")) !== "", "the agency's name starts from the account's own");
    await dela(p).locator("#st-agency-name").fill("");
    await dela(p).locator("#st-draft").click();
    ok((await sr(p, "return r.querySelector('#st-draft-status').textContent")).includes("Type your agency's name first"), "an agency with no name is not drafted");
    await dela(p).locator("#st-agency-name").fill("Rivera Support");
    await dela(p).locator("#st-agency-state").selectOption("TX");
    await dela(p).locator("#st-notes").fill("paralegals");
    await dela(p).locator("#st-draft").click();
    ok((await sr(p, "return r.querySelector('#st-draft-status').textContent")).includes("Write or paste a little more first"), "too little is not sent");
    await dela(p).locator("#st-notes").fill(NOTES);
    await dela(p).locator("#st-draft").click();
    t = await waitFor(p, "Step 2 of 6", 15000);
    ok((await focusId(p)) === "st-h" && t.includes("What your agency does"), "after the draft the owner is on screen 2, with the keyboard on its title");

    // ---------- Screen 2: what the agency does ----------
    ok((await val(p, "#st-ag-headline")) === "Family law support team for small Texas firms" && (await val(p, "#st-ag-summary")).startsWith("We are four paralegals"), "the agency's headline and summary are drafted");
    ok((await tags(p, "st-ag-areas")).join() === "Family law" && (await tags(p, "st-ag-states")).join() === "TX,OK" && (await tags(p, "st-ag-tools")).join() === "Clio,Microsoft 365", "practice areas from Dela AI's list, the home state first, and the tools as tags");
    ok(t.includes("Which counties do you serve?") && t.includes("Complete. Attorneys can read your agency's profile."), "Dela AI says what it could not tell, and the profile is complete");
    await saved(p);
    let row = (await sql(`select o.name, o.business_name, ap.body, ap.missing from organizations o join agency_profiles ap on ap.org_id = o.id where o.id = dela_side_org(${person(AO)}, 'freelancer')`))[0];
    ok(row.name === "Rivera Support" && row.business_name === "" && row.body.headline.startsWith("Family law support") && row.missing.length === 0, "the agency's name and its profile are saved: " + JSON.stringify(row).slice(0, 200));
    await dela(p).locator("#st-ag-states-add").selectOption("NM");
    await dela(p).getByRole("button", { name: "Remove Microsoft 365" }).click();
    await dela(p).locator("#st-ag-headline").fill("short");
    ok((await text(p)).includes("1 thing left before attorneys can read your agency's profile: a headline."), "what is missing is said where it goes, while typing");
    await dela(p).locator("#st-ag-headline").fill("Family law support team for small Texas firms");
    await saved(p);
    ok((await tags(p, "st-ag-states")).join() === "TX,OK,NM" && (await tags(p, "st-ag-tools")).join() === "Clio", "a tag is added from the list and removed with its own button");
    await axe(p, "the agency's screen 2");
    await p.screenshot({ path: path.join(SHOTS, "96c-2-what-it-does.png"), fullPage: true });

    // ---------- Screen 3: the agency's services ----------
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "Step 3 of 6");
    ok((await val(p, "#st-ags-1-title")) === "Discovery responses" && (await val(p, "#st-ags-1-from")) === "300" && (await val(p, "#st-ags-1-to")) === "900" && (await val(p, "#st-ags-2-title")) === "Case file setup", "the services are drafted, with a price only where one was given");
    await dela(p).locator("#st-ags-2-remove").click();
    ok((await focusId(p)) === "st-ags-add" && (await dela(p).locator("#st-ags-2-title").count()) === 0, "a service is removed; the keyboard goes to \"Add a service\"");
    await dela(p).locator("#st-ags-add").click();
    ok((await focusId(p)) === "st-ags-2-title", "a new service opens with the keyboard in it");
    await dela(p).locator("#st-ags-2-title").fill("E-filing in Texas courts");
    await saved(p);
    await axe(p, "the agency's screen 3");
    await p.screenshot({ path: path.join(SHOTS, "96c-3-services.png"), fullPage: true });
    // Leave here and come back: the same screen
    await s.ctx.close();
    s = await open(browser, AO, "&tab=home"); p = s.page;
    t = await waitFor(p, "Step 3 of 6", 10000);
    ok(t.includes("Your agency's services") && (await val(p, "#st-ags-2-title")) === "E-filing in Texas courts", "leaving at screen 3 and coming back opens screen 3, with what was typed");

    // ---------- Screen 4: the owner ----------
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "Step 4 of 6");
    ok((await val(p, "#st-headline")) === "Senior paralegal and agency owner" && (await val(p, "#st-experience")).includes("Owner, Rivera Support"), "the owner's own profile is written from the same words");
    ok(t.includes("Your practice areas, tools and services are the agency's"), "and says what it took from the agency");
    await dela(p).locator("[data-h='20']").click();
    await dela(p).locator("#st-agree").check();
    await dela(p).locator("#st-linkedin").fill("www.example.com/me");
    await dela(p).locator("#st-next").click();
    await p.waitForFunction(() => { const n = document.querySelector(".dela-host").shadowRoot.querySelector("#st-note"); return n && !n.hidden && n.textContent.includes("LinkedIn"); });
    ok((await focusId(p)) === "st-linkedin" && (await text(p)).includes("Step 4 of 6"), "an address that is not a LinkedIn profile is not taken");
    await dela(p).locator("#st-linkedin").fill("https://www.linkedin.com/in/ria-rivera-" + AO);
    await saved(p);
    row = (await sql(`select body from member_profiles where person_id = ${person(AO)} and side = 'freelancer'`))[0].body;
    ok(JSON.stringify(row.practice_areas) === JSON.stringify(["Family law"]) && row.software.includes("Clio") && row.services.length === 2 && row.services[0].title === "Discovery responses" && row.capacity_hours_week === 20,
      "nothing typed twice: the owner's profile has the agency's practice areas, tools and services: " + JSON.stringify(row).slice(0, 300));
    await axe(p, "the agency's screen 4");
    await p.screenshot({ path: path.join(SHOTS, "96c-4-owner.png"), fullPage: true });

    // ---------- Screen 5: the team ----------
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "Step 5 of 6", 10000);
    ok(/\d+ seats?, 1 used\./.test(t), "the seats are counted for the owner: " + (t.match(/\d+ seats?, [^.]*\./) || [""])[0]);
    ok((await sr(p, "return r.querySelector('#st-next').textContent")) === "Finish", "with no email the button says \"Finish\"");
    await dela(p).locator("#st-team").fill(`nobody, ${MATE}@test.invalid`);
    ok((await sr(p, "return r.querySelector('#st-next').textContent")) === "Send invitations and finish", "with emails it sends the invitations");
    await axe(p, "the agency's screen 5");
    await p.screenshot({ path: path.join(SHOTS, "96c-5-team.png"), fullPage: true });
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "Your agency on a proposal", 15000);
    ok(t.includes("Step 6 of 6") && t.includes("Rivera Support") && t.includes("Family law support team for small Texas firms") && t.includes("Discovery responses ($300 to $900)") && t.includes("States: NM, OK, TX"), "the reward: the agency as an attorney sees it on a proposal: " + t.slice(t.indexOf("Step 6"), t.indexOf("Step 6") + 900).replace(/\n/g, " | "));
    ok(t.includes("1 of 1 invited.") && t.includes("Asked when you first post a gig or send an agency proposal.") && /Your LinkedIn check\s+Passed\./.test(t), "where things stand: the team invited, the business details later, the test account's check passed");
    row = (await sql(`select (select done_at is not null and first_value_at is not null from start_progress where person_id = ${person(AO)} and side = 'agency') d,
      (select count(*)::int from agency_invites where person_id = ${person(MATE)} and status = 'sent') inv, (select status from linkedin_checks where person_id = ${person(AO)} order by created_at desc limit 1) li,
      (select url from linkedin_checks where person_id = ${person(AO)} order by created_at desc limit 1) url, (select status from linkedin_checks where person_id = ${person(AO)} and url like '%old-address%') old,
      (select availability from member_profiles where person_id = ${person(AO)} and side = 'freelancer') av, (select readiness_state from side_profiles where person_id = ${person(AO)} and side = 'freelancer') rd`))[0];
    ok(row.d && row.inv === 1 && row.li === "verified" && row.av === "available" && row.rd === "match_ready", "finished: the invitation is sent, the check passed, the owner is available and match-ready: " + JSON.stringify(row));
    ok(row.url === "https://www.linkedin.com/in/ria-rivera-" + AO && row.old === "withdrawn", "the new address from screen 4 was sent for a new check, and the older waiting check was withdrawn: " + JSON.stringify(row));
    await axe(p, "the agency's screen 6");
    await p.screenshot({ path: path.join(SHOTS, "96c-6-set-up.png"), fullPage: true });
    await dela(p).locator("#st-see-agency").click();
    t = await waitFor(p, "Agency profile", 10000);
    ok(t.includes("Rivera Support"), "\"Open the Agency page\" opens it");
    await s.ctx.close();

    // ---------- A team member keeps the freelancer path ----------
    s = await open(browser, MATE, "&tab=agency"); p = s.page;
    await waitFor(p, "Invitation from Rivera Support", 10000);
    await dela(p).getByRole("button", { name: "Accept", exact: true }).first().click();
    await waitFor(p, "Agencies you work with", 10000);
    await p.goto(`${BASE}/page/DELA-App?uid=${MATE}&plan=&tab=start`);
    t = await text(p);
    ok(!t.includes("Tell Dela AI about your agency"), "a team member never gets the owner's agency path");
    await s.ctx.close();

    // ---------- The first agency proposal: the business details are asked in place ----------
    s = await open(browser, AO, `&tab=work&gig=${attGig}`); p = s.page;
    t = await waitFor(p, "Who will do this work (required)", 10000);
    await dela(p).getByLabel("Your total price ($)", { exact: true }).first().fill("600");
    await dela(p).getByLabel("What your price includes", { exact: true }).first().fill("The intake packet");
    await dela(p).getByLabel("Schedule", { exact: true }).first().fill("5 days");
    await dela(p).getByLabel(/^Name .* on this proposal$/).first().check();
    await dela(p).getByRole("button", { name: /^Send proposal/ }).click();
    await dela(p).locator("#agd-ask").waitFor({ timeout: 8000 });
    t = await sr(p, "return r.querySelector('#agd-ask').innerText");
    ok(t.includes("Your agency's business details") && t.includes("Your proposal goes either way.") && (await val(p, "#agd-name")) === "Rivera Support" && (await val(p, "#agd-state")) === "TX" && (await focusId(p)) === "agd-name",
      "the first agency proposal asks for the business details in place, filled in from screen 1, with the keyboard in it");
    ok((await dela(p).locator("#agd-sig").count()) === 0, "a proposal does not ask who signs: that is for paying");
    await axe(p, "the business details dialog", "#agd-ask");
    await p.screenshot({ path: path.join(SHOTS, "96c-7-details-in-place.png"), fullPage: true });
    await dela(p).locator("#agd-name").fill("Rivera Support LLC");
    await dela(p).locator("#agd-save").click();
    await waitFor(p, "sent for your agency", 10000);
    row = (await sql(`select o.business_name, o.business_state, o.business_checked_at is not null ck, (select count(*)::int from proposals pp where pp.gig_id = '${attGig}' and pp.agency_org = o.id) n from organizations o where o.id = dela_side_org(${person(AO)}, 'freelancer')`))[0];
    ok(row.business_name === "Rivera Support LLC" && row.business_state === "TX" && row.ck && row.n === 1, "the details are saved (a test account's pass at once) and the proposal goes on as the agency's: " + JSON.stringify(row));
    await s.ctx.close();

    // ---------- The agency's first gig: who signs is asked in place before it posts ----------
    const gigA = await agencyGig(AO, "Intake help A", "sag-ga");
    s = await open(browser, AO, "&tab=projects&gig=" + gigA); p = s.page;
    await waitFor(p, "What freelancers will read", 10000);
    await dela(p).locator("#gs-continue").click();
    await dela(p).locator("#gs-confirm").check();
    await dela(p).locator("#gs-post").click();
    await dela(p).locator("#agd-ask").waitFor({ timeout: 10000 });
    t = await sr(p, "return r.querySelector('#agd-ask').innerText");
    ok(t.includes("Who signs for your agency") && (await dela(p).locator("#agd-name").count()) === 0 && (await val(p, "#agd-sig")) !== "" && (await dela(p).locator("#agd-skip").count()) === 0,
      "with the business details already sent, the first gig asks only who signs, filled in from the account");
    await dela(p).locator("#agd-addr").fill("");
    await dela(p).locator("#agd-save").click();
    await p.waitForFunction(() => { const m = document.querySelector(".dela-host").shadowRoot.querySelector("#agd-msg"); return m && m.textContent && m.textContent !== "Saving..."; });
    ok((await sr(p, "return r.querySelector('#agd-msg').textContent")).includes("billing address"), "an empty billing address is said");
    await dela(p).locator("#agd-cancel").click();
    ok((await dela(p).locator("#agd-ask").count()) === 0 && (await sql(`select status from gigs where id = '${gigA}'`))[0].status === "draft", "\"Not now\" closes it and posts nothing");
    await dela(p).locator("#gs-post").click();
    await dela(p).locator("#agd-addr").waitFor({ timeout: 8000 });
    await dela(p).locator("#agd-addr").fill("1 Main St, Austin, TX 78701");
    await dela(p).locator("#agd-save").click();
    await waitFor(p, "Your gig is open until", 10000);
    ok((await sql(`select status from gigs where id = '${gigA}'`))[0].status === "open", "saved, and the test agency's gig posts at once");
    await s.ctx.close();

    // ---------- Everyone: a real agency's gig waits for its checks ----------
    await sql("update feature_switches set state = 'everyone' where key = 'guided_onboarding'; select 1");
    await sql(`select dela_agency_ensure(${person(AB)});
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values (${person(AB)}, 'freelancer', '{"first_name": "Bo", "last_name": "Becker", "headline": "Owner"}', '{}', 100, now())
        on conflict (person_id, side) do update set missing = '{}', availability_confirmed_at = now();
      insert into linkedin_checks (person_id, url, status) select ${person(AB)}, 'https://www.linkedin.com/in/bo-becker-${AB}', 'pending' where not exists (select 1 from linkedin_checks where person_id = ${person(AB)});
      update organizations set name = 'Becker Support' where id = dela_side_org(${person(AB)}, 'freelancer'); select 1`);
    const gig = await agencyGig(AB, "Intake help", "sag-g1");
    s = await open(browser, AB, "&tab=projects&gig=" + gig); p = s.page;
    await waitFor(p, "What freelancers will read", 10000);
    await dela(p).locator("#gs-continue").click();
    await dela(p).locator("#gs-confirm").check();
    await dela(p).locator("#gs-post").click();
    await dela(p).locator("#agd-ask").waitFor({ timeout: 10000 });
    t = await sr(p, "return r.querySelector('#agd-ask').innerText");
    ok(t.includes("Your agency's business details") && t.includes("Your gig can wait and go live by itself") && (await dela(p).locator("#agd-sig").count()) === 1 && (await dela(p).locator("#agd-skip").count()) === 0,
      "\"Post the gig\" asks for the business details and who signs, in place, with no way to post without them");
    await dela(p).locator("#agd-state").selectOption("TX");
    await dela(p).locator("#agd-save").click();
    await p.waitForFunction(() => { const m = document.querySelector(".dela-host").shadowRoot.querySelector("#agd-msg"); return m && m.textContent && m.textContent !== "Saving..."; });
    ok((await dela(p).locator("#agd-ask").count()) === 1 && (await sr(p, "return r.querySelector('#agd-msg').textContent")).includes("billing address"), "a missing billing address is said, and nothing is posted");
    ok((await sql(`select business_state from organizations where id = dela_side_org(${person(AB)}, 'freelancer')`))[0].business_state === "", "and nothing is saved, so \"Not now\" would leave the details unsent");
    await dela(p).locator("#agd-addr").fill("1 Main St, Dallas, TX 75201");
    await dela(p).locator("#agd-mail").fill("notices@becker.example");
    await dela(p).locator("#agd-save").click();
    t = await waitFor(p, "Ready to go live when your agency's checks are done", 10000);
    row = (await sql(`select g.status, w.state, o.business_state, o.business_checked_at is null wait, (select body->>'billing_address' from firm_profiles f where f.org_id = o.id) addr from gigs g join gig_go_live w on w.gig_id = g.id join organizations o on o.id = g.org_id where g.id = '${gig}'`))[0];
    ok(row.status === "draft" && row.state === "waiting" && row.business_state === "TX" && row.wait && row.addr.startsWith("1 Main St") && t.includes("Do not post it by itself"), "the gig waits as a draft, and the page says it goes live by itself: " + JSON.stringify(row));
    await axe(p, "the agency's waiting gig", "#gig-go-live");
    await p.screenshot({ path: path.join(SHOTS, "96c-8-gig-waits.png"), fullPage: true });
    await p.goto(`${BASE}/page/DELA-App?uid=${AB}&plan=&tab=projects`);
    await dela(p).locator("#pj-tab-gigs").click();
    await waitFor(p, "Ready to go live", 10000);
    ok(true, "the Projects list marks the agency's gig \"Ready to go live\"");
    // ---------- Fix (check 96c): an owner whose check waits names themselves on an agency proposal ----------
    await sql(`select dela_profile_refresh(${person(AB)}, 'freelancer'); select 1`);
    await p.goto(`${BASE}/page/DELA-App?uid=${AB}&plan=&tab=work&gig=${attGig}`);
    t = await waitFor(p, "Who will do this work (required)", 10000);
    await waitFor(p, "LinkedIn check in progress");
    t = await text(p);
    ok(t.includes("Bo Becker (owner)") && !t.includes("Nobody on your team") && t.includes("You can send this proposal now"), "the owner whose check waits can be named, marked \"LinkedIn check in progress\", and the form never says nobody can be named");
    ok(t.includes("can choose this proposal once every check has passed"), "the form says what the attorney sees");
    await dela(p).getByLabel("Your total price ($)", { exact: true }).first().fill("650");
    await dela(p).getByLabel("What your price includes", { exact: true }).first().fill("The intake packet");
    await dela(p).getByLabel("Schedule", { exact: true }).first().fill("5 days");
    await dela(p).getByLabel("Name Bo Becker on this proposal", { exact: true }).check();
    await dela(p).getByRole("button", { name: /^Send proposal/ }).click();
    await waitFor(p, "sent for your agency", 10000);
    row = (await sql(`select id, sent_while_checking c from proposals where gig_id = '${attGig}' and agency_org = dela_side_org(${person(AB)}, 'freelancer')`))[0];
    ok(row && row.c, "the agency proposal is sent during the check: " + JSON.stringify(row));
    const abProp = row.id;
    await p.screenshot({ path: path.join(SHOTS, "96c-fix-proposal-checking.png"), fullPage: true });
    const sa = await open(browser, ATT, "&tab=projects&gig=" + attGig + "&view=proposals");
    t = await waitFor(sa.page, "LinkedIn check in progress", 10000);
    ok(t.includes("Becker Support") && t.includes("You can choose it once the check has passed."), "the attorney sees \"LinkedIn check in progress\" on the agency's proposal and cannot choose it yet");
    await sa.ctx.close();
    // The Team checks the business; the owner's check is still pending, so it keeps waiting. Then the check passes.
    await sql(`update organizations set business_checked_at = now() where id = dela_side_org(${person(AB)}, 'freelancer'); select 1`);
    ok((await sql(`select status from gigs where id = '${gig}'`))[0].status === "draft", "one check of two: the gig keeps waiting");
    await sql(`update linkedin_checks set status = 'verified', decided_at = now() where person_id = ${person(AB)}; select 1`);
    row = (await sql(`select g.status, w.state, (select count(*)::int from notifications n where n.person_id = ${person(AB)} and n.side = 'freelancer' and n.dedupe_key = 'golive:${gig}:in_app') n from gigs g join gig_go_live w on w.gig_id = g.id where g.id = '${gig}'`))[0];
    ok(row.status === "open" && row.state === "live" && row.n === 1, "both checks passed: the gig is open and the owner has a notice on their freelancer side: " + JSON.stringify(row));
    ok((await sql(`select count(*)::int n from notifications where person_id = ${person(ATT)} and dedupe_key = 'propchk:${abProp}:' || ${person(AB)} || ':verified:in_app'`))[0].n === 1, "the attorney is told the agency's proposal can be chosen now");
    await p.goto(`${BASE}/page/DELA-App?uid=${AB}&plan=&tab=projects&gig=${gig}`);
    t = await waitFor(p, "Intake help", 10000);
    ok(!t.includes("Ready to go live") && popups === 0, "the gig page no longer says it waits, and no browser pop-up was used");
    await s.ctx.close();

    // ---------- An owner whose profile is complete is offered it from Home; a skipped screen is named ----------
    s = await open(browser, AB, "&tab=home"); p = s.page;
    t = await waitFor(p, "Set up your agency with Dela AI", 10000);
    ok((await dela(p).locator("#start").count()) === 0 && t.includes("Let Dela AI set up my agency"), "Home offers the agency path once, as a card, and does not open it by itself");
    await dela(p).locator("#home-start").click();
    await waitFor(p, "Tell Dela AI about your agency");
    ok((await sr(p, "return r.querySelector('#st-agency-name').disabled")) === true && (await val(p, "#st-agency-name")) === "Becker Support", "once the business details are sent, the name is shown and changed on the Agency page only");
    await dela(p).locator("#st-skip-draft").click();
    await waitFor(p, "Step 2 of 6");
    await dela(p).locator("#st-skip").click();
    await waitFor(p, "Step 3 of 6");
    await dela(p).locator("#st-next").click();
    await waitFor(p, "Step 4 of 6");
    await dela(p).locator("#st-next").click();
    await waitFor(p, "Step 5 of 6");
    await dela(p).locator("#st-skip").click();
    t = await waitFor(p, "Your agency on a proposal", 10000);
    ok(t.includes("Nobody invited yet.") && t.includes("Finish the agency profile"), "skipping the team finishes the path, and the reward says what is still missing");
    await p.goto(`${BASE}/page/DELA-App?uid=${AB}&plan=&tab=home`);
    // The path rewrote the owner's own profile, so Home shows "Complete your profile" with the skipped screen in it
    t = await waitFor(p, "You skipped \"What your agency does\" in Get started.", 10000);
    ok(t.includes("Complete your profile"), "Home names the first screen that was skipped");
    await dela(p).locator("#home-start-skipped").click();
    t = await waitFor(p, "Step 2 of 6");
    ok(t.includes("What your agency does"), "its button opens that screen");
    await s.ctx.close();

    // ---------- The counts in the admin area ----------
    s = await open(browser, STAFF, "&tab=jobs", "DELA-Admin"); p = s.page;
    await dela(p).locator("#start-funnel-ag").waitFor({ timeout: 8000 });
    t = await sr(p, "return r.querySelector('#start-funnel-ag').innerText");
    const want = (await sql(`select count(*)::int n, count(*) filter (where done_at is not null)::int d from start_progress where side = 'agency'`))[0];
    ok(t.includes("Guided path for new agencies") && t.includes("six screens") && new RegExp("Opened the first screen\\s+" + want.n).test(t) && new RegExp("Finished\\s+" + want.d).test(t) && /That gig went live by itself\s+[1-9]/.test(t) && /Sent an agency proposal\s+[1-9]/.test(t),
      "the Jobs page counts the agency path next to the other two: " + t.replace(/\n/g, " | "));
    ok((await dela(p).locator("#start-funnel-att").count()) === 1 && !t.includes("Member " + AO) && !t.includes("Rivera"), "beside the attorney card, and no member is named");
    await s.ctx.close();
    console.log("\nALL " + passed + " CHECKS PASSED");
  } finally {
    await sql(`delete from test_members where email = 'm${AO}@test.invalid'; select 1`).catch(() => {});
    if (liSetting !== null) await sql(`update settings set value = '${liSetting}'::jsonb where key = 'verify.freelancer_linkedin'; select 1`).catch(() => {});
    if (before) await sql(`update feature_switches f set state = x.value from jsonb_each_text('${JSON.stringify(before)}'::jsonb) x where f.key = x.key; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
