// Step 96d API tests (docs/briefs/step-96d-nudges.md): the one next thing, the reminder emails that name it, the expected
// time of a check, and proposals sent while the LinkedIn check is with the Lawfecta Team (decision 1).
// With the switches off nothing changes: /me has no next thing, the old reminder email goes out, a freelancer waiting
// for the check cannot send. On ("staff": the Team and the listed test accounts): the next thing follows the member
// through the guided path, a missing detail, the check, availability, a skipped screen, the agency's profile, the wait
// and the photo; the day 2 and day 7 emails name it, link to it, stop when nothing is left and never come twice for a
// day; a freelancer waiting for the check sends proposals, the attorney sees "check in progress" and chooses only once
// the check has passed. Both sides of one person stay apart.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/nudges_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
const fakeFetch = (async () => new Response("{}", { status: 404 })) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() as Record<string, any> };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
async function session(id: string, side: string) {
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return token;
}
async function member(n: number, plan: string, name: string, team = true) {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `nd${RUN}n${n}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  // On the Lawfecta Team, so the switches at "staff" reach them, and their checks wait for a person (a listed test
  // account's check passes by itself)
  if (team) await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [id]);
  return { token: await session(id, side), id, bd, email: `nd${RUN}n${n}@test.invalid` };
}
type M = Awaited<ReturnType<typeof member>>;
const FL_BODY = { first_name: "Nia", last_name: "Nudge", headline: "Family law paralegal", summary: "I prepare discovery for small family law firms.", practice_areas: ["Family law"],
  services: [{ title: "Discovery responses", for_whom: "Solo attorneys", price_from_cents: 30000, price_to_cents: 90000, unit: "fixed" }], experience: "8 years at small firms", software: "Clio",
  timezone: "Central", capacity_hours_week: "20", linkedin: "https://www.linkedin.com/in/nia-nudge-" + RUN, acknowledged: true };
const KEYS = ["profiles", "flex_gigs", "freelancer_verification", "attorney_verification", "guided_onboarding", "onboarding_nudges", "proposals_while_checking", "onboarding_widget", "agency_team", "public_gigs"];
let before: Record<string, string> = {};
let liBefore: unknown = null, daysBefore: unknown = null;
let fl: M, att: M, reviewer: M, outsider: M, both: M, owner: M, bothFl = "";
let gig = "";
const next = async (m: M | string) => (await call("GET", "/me", typeof m === "string" ? m : m.token)).body.me;
const state = (key: string, st: string) => pool.query("update feature_switches set state = $1 where key = $2", [st, key]);
const ago = (m: { id: string }, side: string, days: string) => pool.query("update side_profiles set created_at = now() - $3::interval where person_id = $1 and side = $2", [m.id, side, days]);
const reminders = async (id: string) => (await pool.query("select title, body, link, dedupe_key from notifications where person_id = $1 and kind = 'guide_reminder' and channel = 'email' order by created_at, dedupe_key", [id])).rows;

Deno.test("setup", async () => {
  before = Object.fromEntries((await pool.query("select key, state from feature_switches where key = any($1)", [KEYS])).rows.map((r: Record<string, string>) => [r.key, r.state]));
  await pool.query("update feature_switches set state = 'everyone' where key = any($1)", [["profiles", "flex_gigs", "freelancer_verification", "attorney_verification", "onboarding_widget", "agency_team", "public_gigs"]]);
  await pool.query("update feature_switches set state = 'off' where key = any($1)", [["guided_onboarding", "onboarding_nudges", "proposals_while_checking"]]);
  liBefore = (await one("select value from settings where key = 'verify.freelancer_linkedin'"))?.value ?? null;
  daysBefore = (await one("select value from settings where key = 'verify.target_business_days'"))?.value ?? null;
  await pool.query("update settings set value = 'true' where key = 'verify.freelancer_linkedin'");
  await pool.query("update settings set value = '[2, 7]'::jsonb where key = 'onboarding.reminder_days'");
  fl = await member(1, "fl_plus", "Nia Nudge");
  att = await member(2, "att_plus", "Ava Attorney");
  reviewer = await member(3, "att_free", "Rex Reviewer");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'owner')", [reviewer.id]);
  outsider = await member(4, "fl_plus", "Otis Outside", false);
  both = await member(5, "att_plus", "Bo Both");
  await pool.query("select dela_ensure_side($1, 'freelancer', 'fl_plus', 'staff_grant')", [both.id]);
  bothFl = await session(both.id, "freelancer");
  owner = await member(6, "fl_business", "Omi Owner");
  // The attorney's open gig: a verified license and a complete profile, so they can choose a proposal
  await pool.query(`insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{"first_name": "Ava", "last_name": "Attorney", "firm_name": "Attorney Law"}', '{}', 100) on conflict do nothing`, [att.id]);
  await pool.query("insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, $2, 'TX', $3, $3, 'Ava Attorney', 'video', 'verified')", [att.id, "nd-l" + RUN, "ND" + RUN]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [att.id]);
  const org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  const pb = (await one("insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values ($1, 'Discovery SOP', 'approved', 1, 1, 100, $2, $3) returning id", [org, "nd-pb" + RUN, att.id])).id;
  await pool.query(`insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, '{"title": "Discovery SOP", "steps": [{"text": "Draft the responses"}]}', $2)`, [pb, att.id]);
  gig = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
    values ($1, $2, $3, 1, 'Discovery responses for a divorce', '{"task": "Draft discovery responses"}', 30000, 90000, 'open', now(), now() + interval '14 days', $4, 'public') returning id`, [org, att.id, pb, "nd-g" + RUN])).id;
});

Deno.test("with the switches off: no next thing, the old reminder email, and a waiting freelancer cannot send", async () => {
  const me = await next(fl);
  assertEquals([me.next, me.checks?.days, me.checks?.send_while_checking], [null, 2, false], "the expected time is always read from the setting");
  assertEquals(await rpc("dela_next_thing", { p_person: fl.id, p_side: "freelancer" }), null);
  await ago(fl, "freelancer", "2 days 1 hour");
  await pool.query("select dela_guide_daily()");
  const r = await reminders(fl.id);
  assertEquals(r.map((x: Record<string, string>) => [x.title, x.link]), [["A few minutes to get you into matches", "/dela?tab=home"]], "the old reminder, unchanged");
  await pool.query("delete from notifications where person_id = $1 and kind = 'guide_reminder'", [fl.id]);
});

Deno.test("on at \"staff\": the Team and listed test accounts get the next thing; others do not", async () => {
  await state("onboarding_nudges", "staff");
  const me = await next(fl);
  assertEquals([me.next.key, me.next.kind, me.next.field, me.next.title, me.next.email], ["field-first_name", "field", "first_name", "Add your first name", true], JSON.stringify(me.next));
  assertEquals(me.next.link, "/dela?tab=home&next=field-first_name&side=freelancer");
  assertEquals(me.next.left, 12, "a profile never saved counts every required detail");
  assertEquals((await next(outsider)).next, null, "not on the Team and not a test account: Home as before");
  await pool.query("select dela_test_member_set($1, 'fl_plus', 1, 'nudges test')", [outsider.email]);
  assertEquals((await next(outsider)).next.key, "field-first_name", "a listed test account is reached");
  await pool.query("delete from test_members where email = $1", [outsider.email]);
  assertEquals((await next(outsider)).next, null);
});

Deno.test("the guided path comes first while it is not finished; put away, the next detail is named", async () => {
  await state("guided_onboarding", "staff");
  let n = (await next(fl)).next;
  assertEquals([n.key, n.kind, n.step, n.steps, n.title, n.button], ["start", "start", 1, 5, "Let Dela AI fill in your profile", "Let Dela AI fill in my profile"]);
  await call("POST", "/start/step", fl.token, { step: 3 });
  n = (await next(fl)).next;
  assertEquals([n.title, n.button, n.gain], ["Finish Get started: step 3 of 5, \"Your services and prices\"", "Continue: step 3 of 5", "Dela AI has filled in the next screens. You check them and continue."]);
  await call("POST", "/start/step", fl.token, { dismissed: true });
  assertEquals((await next(fl)).next.key, "field-first_name", "put away: the profile's own next detail");
  await state("guided_onboarding", "off");
});

Deno.test("freelancer: detail, then the check, then availability, then the wait (with the expected time), then a photo, then nothing", async () => {
  const half = { ...FL_BODY, headline: "", linkedin: "" };
  let r = (await call("POST", "/profile/save", fl.token, { body: half, version: 0 })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  let n = (await next(fl)).next;
  assertEquals([n.key, n.title, n.gain, n.left], ["field-headline", "Add a headline", "Attorneys read it first in search.", 2]);
  r = (await call("POST", "/profile/save", fl.token, { body: FL_BODY, version: r.version })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  n = (await next(fl)).next;
  assertEquals([n.key, n.kind, n.url, n.button], ["linkedin", "linkedin", FL_BODY.linkedin, "Send for the check"], "the address from the profile, ready to send");
  assert(n.gain.includes("within 2 business days"), n.gain);
  // The setting changes what is said
  await pool.query("update settings set value = '1' where key = 'verify.target_business_days'");
  assert((await next(fl)).next.gain.includes("within 1 business day."), "one day, singular");
  assertEquals((await next(fl)).checks.days, 1);
  await pool.query("update settings set value = '2' where key = 'verify.target_business_days'");
  // Sent twice (a double click): one check
  const a = (await call("POST", "/linkedin/submit", fl.token, { url: FL_BODY.linkedin })).body;
  const b = (await call("POST", "/linkedin/submit", fl.token, { url: FL_BODY.linkedin })).body;
  assertEquals([a.ok, b.ok, b.duplicate], [true, true, true]);
  assertEquals(Number((await one("select count(*) n from linkedin_checks where person_id = $1 and status = 'pending'", [fl.id])).n), 1);
  assertEquals(Number((await one("select count(*) n from notifications where kind = 'verification' and title like 'A freelancer LinkedIn profile is waiting%' and created_at > now() - interval '1 minute'")).n) >= 1, true, "the Team is alerted at once (step 98)");
  n = (await next(fl)).next;
  assertEquals([n.key, n.title, n.button], ["availability", "Confirm that you are available for new work", "I am available for new work"]);
  assertEquals((await call("POST", "/profile/availability", fl.token, { state: "available" })).body.ok, true);
  n = (await next(fl)).next;
  assertEquals([n.key, n.kind, n.email, n.title, n.button], ["waiting", "waiting", false, "Your LinkedIn check is with the Lawfecta Team", "See open gigs"]);
  assertEquals(n.gain, "It usually takes up to 2 business days. You get a notice when it is done.", "no promise about proposals while decision 1 is off");
  await state("proposals_while_checking", "staff");
  assertEquals((await next(fl)).next.gain, "It usually takes up to 2 business days. You get a notice when it is done. You can send proposals now.");
  assertEquals((await next(fl)).checks.send_while_checking, true);
  await state("proposals_while_checking", "off");
});

Deno.test("decision 1 off: a freelancer waiting for the check cannot send; on: they can, the attorney sees it, and chooses only after the check", async () => {
  const prop = { gig_id: gig, price: 500, included: "Responses to all interrogatories", schedule: "5 days", request_id: "nd-p" + RUN };
  let r = (await call("POST", "/proposals/send", fl.token, prop)).body;
  assertEquals([r.ok, r.reason], [false, "not_found"], "unchanged while the switch is off: a public gig is for match-ready freelancers");
  assertEquals((await call("GET", "/work", fl.token)).body.checking, false);
  await state("proposals_while_checking", "staff");
  // Availability out of date: still refused, only the check may be missing
  await pool.query("update member_profiles set availability_confirmed_at = now() - interval '30 days' where person_id = $1 and side = 'freelancer'", [fl.id]);
  assertEquals((await call("POST", "/proposals/send", fl.token, prop)).body.reason, "not_found", "availability out of date: only the check may be missing");
  assertEquals((await call("GET", "/work", fl.token)).body.checking, false);
  await pool.query("update member_profiles set availability_confirmed_at = now() where person_id = $1 and side = 'freelancer'", [fl.id]);
  const work = (await call("GET", "/work", fl.token)).body;
  assertEquals(work.checking, true);
  assert(work.open_gigs.some((g: Record<string, string>) => g.id === gig), "the open gig is listed on Work");
  assertEquals((await call("GET", "/gigs/get?id=" + gig, fl.token)).body.access, "public");
  r = (await call("POST", "/proposals/send", fl.token, prop)).body;
  assertEquals([r.ok, r.status, r.checking], [true, "sent", true], JSON.stringify(r));
  const again = (await call("POST", "/proposals/send", fl.token, prop)).body;
  assertEquals([again.ok, again.duplicate], [true, true], "a double click sends one proposal");
  assertEquals(Number((await one("select count(*) n from proposals where gig_id = $1 and freelancer_id = $2", [gig, fl.id])).n), 1);
  const mail = await one("select body from notifications where person_id = $1 and kind = 'gig_proposal' and channel = 'email' order by created_at desc limit 1", [att.id]);
  assert(mail.body.includes("Their LinkedIn check is in progress"), mail.body);
  // The attorney sees "check in progress" and cannot choose yet
  const list = (await call("GET", "/gigs/proposals?id=" + gig, att.token)).body;
  const p = list.proposals.find((x: Record<string, string>) => x.person_id === fl.id);
  assertEquals(p.check, "in_progress");
  const sel = (await call("POST", "/proposals/select", att.token, { id: p.id })).body;
  assertEquals([sel.ok, sel.reason], [false, "check_in_progress"]);
  // Another member cannot see the proposals; permission is checked when the call runs
  assertEquals((await call("GET", "/gigs/proposals?id=" + gig, outsider.token)).status, 403);
  // The Team passes the check: the attorney is told, and now chooses
  const c = await one("select id from linkedin_checks where person_id = $1 and status = 'pending'", [fl.id]);
  const d = (await call("POST", "/admin/verify/linkedin", reviewer.token, { id: c.id, decision: "verified", name_matches: true, badge_seen: true })).body;
  assert(d.ok !== false, JSON.stringify(d));
  const told = await one("select title, body, link from notifications where person_id = $1 and kind = 'gig_proposal' and channel = 'in_app' and dedupe_key like 'propchk:%'", [att.id]);
  assertEquals([told.title, told.link], ["Nia's LinkedIn check passed", "/dela?tab=projects&gig=" + gig]);
  assertEquals((await call("GET", "/gigs/proposals?id=" + gig, att.token)).body.proposals.find((x: Record<string, string>) => x.person_id === fl.id).check, null, "no badge once passed");
  const ok = (await call("POST", "/proposals/select", att.token, { id: p.id })).body;
  assertEquals(ok.ok, true, JSON.stringify(ok));
  // A check already passed: no more nudge about it
  assertEquals((await next(fl)).next.key, "photo", "only the optional photo is left");
  assertEquals((await next(fl)).next.email, false, "never emailed");
});

Deno.test("a check that does not pass: the attorney is told and cannot choose; the freelancer is asked to send it again", async () => {
  const f2 = await member(7, "fl_plus", "Kai Check");
  const body = { ...FL_BODY, first_name: "Kai", linkedin: "https://www.linkedin.com/in/kai-check-" + RUN };
  assertEquals((await call("POST", "/profile/save", f2.token, { body, version: 0 })).body.ok, true);
  await call("POST", "/linkedin/submit", f2.token, { url: body.linkedin });
  await call("POST", "/profile/availability", f2.token, { state: "available" });
  const org = (await one("select org_id from gigs where id = $1", [gig])).org_id;
  const g2 = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
    select org_id, created_by, playbook_id, 1, 'Second gig', '{"task": "x"}', 30000, 90000, 'open', now(), now() + interval '14 days', $2, 'public' from gigs where id = $1 returning id`, [gig, "nd-g2" + RUN])).id;
  assert(org);
  const r = (await call("POST", "/proposals/send", f2.token, { gig_id: g2, price: 400, included: "All of it", schedule: "3 days", request_id: "nd-p2" + RUN })).body;
  assertEquals(r.checking, true, JSON.stringify(r));
  const c = await one("select id from linkedin_checks where person_id = $1 and status = 'pending'", [f2.id]);
  await call("POST", "/admin/verify/linkedin", reviewer.token, { id: c.id, decision: "not_verified", reason: "The name does not match the profile." });
  const told = await one("select title from notifications where person_id = $1 and dedupe_key like 'propchk:%:not_verified:in_app'", [att.id]);
  assertEquals(told?.title, "Kai's LinkedIn check did not pass");
  const p = (await call("GET", "/gigs/proposals?id=" + g2, att.token)).body.proposals[0];
  assertEquals(p.check, "not_passed");
  assertEquals((await call("POST", "/proposals/select", att.token, { id: p.id })).body.reason, "freelancer_not_available");
  const n = (await next(f2)).next;
  assertEquals([n.key, n.title, n.reason], ["linkedin", "Send your LinkedIn check again", "The name does not match the profile."]);
});

Deno.test("the reminder emails name the one next thing, stop when nothing is left, and never come twice for a day", async () => {
  const f3 = await member(8, "fl_plus", "Lee Late");
  await ago(f3, "freelancer", "2 days 1 hour");
  await pool.query("select dela_guide_daily()");
  await pool.query("select dela_guide_daily()");
  let r = await reminders(f3.id);
  assertEquals(r.length, 1, "day 2: one email, even if the daily job runs twice");
  assertEquals([r[0].title, r[0].link], ["One thing left: Add your first name", "/dela?tab=home&next=field-first_name&side=freelancer"]);
  assert(r[0].body.startsWith("Attorneys see who they would work with."), r[0].body);
  const inApp = await one("select title, link from notifications where person_id = $1 and kind = 'guide_reminder' and channel = 'in_app'", [f3.id]);
  assertEquals(inApp.link, r[0].link, "the notice in Dela AI links to the same place");
  // Day 7: what is next by then
  assertEquals((await call("POST", "/profile/save", f3.token, { body: { ...FL_BODY, first_name: "Lee", linkedin: "https://www.linkedin.com/in/lee-late-" + RUN }, version: 0 })).body.ok, true);
  await ago(f3, "freelancer", "7 days 1 hour");
  await pool.query("select dela_guide_daily()");
  r = await reminders(f3.id);
  assertEquals(r.map((x: Record<string, string>) => x.title), ["One thing left: Add your first name", "One thing left: Send your LinkedIn profile for the check"]);
  // Nothing actionable left (the check is with the Team, availability confirmed): no email
  const f4 = await member(9, "fl_plus", "Max Done");
  await call("POST", "/profile/save", f4.token, { body: { ...FL_BODY, first_name: "Max", linkedin: "https://www.linkedin.com/in/max-done-" + RUN }, version: 0 });
  await call("POST", "/linkedin/submit", f4.token, { url: "https://www.linkedin.com/in/max-done-" + RUN });
  await call("POST", "/profile/availability", f4.token, { state: "available" });
  assertEquals((await next(f4)).next.kind, "waiting");
  await ago(f4, "freelancer", "2 days 1 hour");
  await pool.query("select dela_guide_daily()");
  assertEquals((await reminders(f4.id)).length, 0, "a wait is never emailed");
  // Turned off by the member: no email
  const f5 = await member(10, "fl_plus", "Una Off");
  await pool.query("insert into guide_prefs (person_id, side, alerts_email) values ($1, 'freelancer', false)", [f5.id]);
  await ago(f5, "freelancer", "2 days 1 hour");
  await pool.query("select dela_guide_daily()");
  assertEquals((await reminders(f5.id)).length, 0, "the member's own choice is kept");
});

Deno.test("both sides of one person: each side has its own next thing, and the email says which workspace", async () => {
  const a = (await next(both)).next, f = (await next(bothFl)).next;
  assertEquals([a.side, a.key], ["attorney", "field-first_name"]);
  assertEquals([f.side, f.key, f.link], ["freelancer", "field-first_name", "/dela?tab=home&next=field-first_name&side=freelancer"]);
  await pool.query("update member_profiles set missing = '{}' where person_id = $1 and side = 'attorney'", [both.id]);
  await call("POST", "/profile/save", both.token, { body: { first_name: "Bo", last_name: "Both", firm_name: "Both Law", practice_areas: ["Family law"], jurisdictions: ["TX"], city: "Austin", state: "TX" }, version: 0 });
  const a2 = (await next(both)).next;
  assertEquals([a2.key, a2.kind, a2.button], ["license", "license", "Add my license"], "the attorney side asks for the license; the freelancer side is untouched");
  assert(a2.gain.startsWith("Freelancers only see gigs from verified attorneys."), a2.gain);
  assertEquals((await next(bothFl)).next.key, "field-first_name");
  await ago(both, "attorney", "2 days 1 hour");
  await pool.query("select dela_guide_daily()");
  const r = await reminders(both.id);
  assertEquals(r.map((x: Record<string, string>) => [x.title, x.link]), [["One thing left in your attorney workspace: Verify your bar license", "/dela?tab=home&next=license&side=attorney"]]);
  // The license sent: a wait, with the expected time
  await pool.query("insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, $2, 'TX', $3, $3, 'Bo Both', 'video', 'pending')", [both.id, "nd-bl" + RUN, "NB" + RUN]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [both.id]);
  const w = (await next(both)).next;
  assertEquals([w.key, w.title, w.button ?? null], ["waiting", "Your bar license is with the Lawfecta Team", null]);
  assertEquals(w.gain, "It usually takes up to 2 business days. You get a notice when it is done.");
});

Deno.test("the attorney's path and a skipped screen; the agency owner's profile; a paused account gets nothing", async () => {
  await state("guided_onboarding", "staff");
  const a = await member(11, "att_plus", "Pat Path");
  let n = (await next(a)).next;
  assertEquals([n.key, n.title], ["start", "Let Dela AI set up your firm"]);
  await call("POST", "/start/step", a.token, { step: 3, skip: 2 });
  await call("POST", "/start/step", a.token, { step: 5, skip: 3 });
  await call("POST", "/start/step", a.token, { done: true });
  // The profile is still incomplete, so the detail comes first; complete it and the skipped screen is next
  assertEquals((await next(a)).next.kind, "field");
  await call("POST", "/profile/save", a.token, { body: { first_name: "Pat", last_name: "Path", firm_name: "Path Law", practice_areas: ["Family law"], jurisdictions: ["TX"], city: "Austin", state: "TX" }, version: 0 });
  await pool.query("insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, $2, 'TX', $3, $3, 'Pat Path', 'video', 'verified')", [a.id, "nd-al" + RUN, "NA" + RUN]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [a.id]);
  n = (await next(a)).next;
  assertEquals([n.key, n.kind, n.step, n.title], ["skipped-2", "skipped", 2, "Open \"Your practice\""]);
  assert(n.gain.startsWith("You skipped it in Get started."), n.gain);
  await call("POST", "/start/step", a.token, { unskip: 2 });
  assertEquals((await next(a)).next.key, "skipped-3", "the next skipped screen");
  await call("POST", "/start/step", a.token, { unskip: 3 });
  assertEquals((await next(a)).next, null, "nothing left: Home shows no card");
  // An agency owner whose own profile is done and who put the path away: the agency's profile is next
  const o = (await next(owner)).next;
  assertEquals([o.path, o.key], ["agency", "start"], JSON.stringify(o));
  await call("POST", "/start/step", owner.token, { dismissed: true });
  await call("POST", "/profile/save", owner.token, { body: { ...FL_BODY, first_name: "Omi", linkedin: "https://www.linkedin.com/in/omi-owner-" + RUN }, version: 0 });
  await call("POST", "/linkedin/submit", owner.token, { url: "https://www.linkedin.com/in/omi-owner-" + RUN });
  await call("POST", "/profile/availability", owner.token, { state: "available" });
  const ag = (await next(owner)).next;
  assertEquals([ag.key, ag.title, ag.button], ["agency", "Finish your agency's profile", "Open the Agency page"]);
  await state("guided_onboarding", "off");
  // A restricted account is not nudged
  await pool.query("update side_profiles set status = 'restricted' where person_id = $1 and side = 'attorney'", [a.id]);
  await pool.query("update member_profiles set missing = '{headline}' where person_id = $1 and side = 'attorney'", [a.id]);
  assertEquals(await rpc("dela_next_thing", { p_person: a.id, p_side: "attorney" }), null);
  await pool.query("update side_profiles set status = 'active' where person_id = $1 and side = 'attorney'", [a.id]);
});

Deno.test("cleanup", async () => {
  for (const [k, v] of Object.entries(before)) await state(k, v);
  if (liBefore !== null) await pool.query("update settings set value = $1 where key = 'verify.freelancer_linkedin'", [JSON.stringify(liBefore)]);
  if (daysBefore !== null) await pool.query("update settings set value = $1 where key = 'verify.target_business_days'", [JSON.stringify(daysBefore)]);
  await pool.query("update staff_roles set revoked_at = now() where person_id = any($1) and revoked_at is null", [[fl.id, att.id, reviewer.id, both.id, owner.id]]);
});
