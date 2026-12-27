// Step 96c API tests (docs/briefs/step-96c-agency-path.md): the guided path for a new agency owner.
// With the switch off nothing is offered. With it on: an agency owner (Freelancer Business) gets six screens on their
// freelancer side; one box drafts both profiles (the agency's and the owner's own), free once; the agency's name and
// home state are kept; screens 2 to 5 may be skipped; team members' emails are invited at once through the Agency
// page's own invitation (seats, duplicates and non-members handled); a gig the agency posts before its checks waits and
// goes live by itself once the business check and the owner's LinkedIn check have passed. A team member, a freelancer
// without an agency and an attorney keep their own paths and cannot use the agency's parts.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/start_agency_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { readAgencyStart, teamEmails } from "./lib/profiles/start.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
const LAWFECTA = "sk-lawfecta" + "A".repeat(40); // rules-ok: a made-up test key
const asked: string[] = [];
let aiDown = false;
const AGENCY_ANSWER = {
  agency: { headline: "**Family law** support team for small Texas firms", summary: "We are four paralegals who prepare discovery and organize case files for small family law firms. The notes do not say what we charge.",
    practice_areas: ["family law", "Space law"], states_served: ["tx", "Oklahoma", "OK", "ZZ"], tools: ["clio", "Microsoft 365", "CaseTool Pro"],
    services: [{ title: "Discovery responses", description: "Drafted for attorney review", price_from: "900", price_to: 300 }, { title: "Case file setup", description: "In Clio", price_from: null, price_to: null }, { title: "x" }] },
  owner: { headline: "Senior paralegal and agency owner", summary: "I run a small team of family law paralegals in Austin.", experience: "Owner, Rivera Support, 2020 to now\nParalegal, small firms, 8 years", skills: ["Discovery", "E-filing"] },
  questions: ["Which counties do you serve?"],
};
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content);
    if (system.includes("legal operations tool")) return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify({ client_info: false, kinds: [] }) } }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
    asked.push(system + "\n" + String(body.messages.at(-1).content));
    if (aiDown) return new Response("{}", { status: 500 });
    const out = system.includes("set up their agency on Lawfecta") ? AGENCY_ANSWER : {};
    return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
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
async function member(n: number, plan: string, name: string) {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const email = `sg${RUN}n${n}@test.invalid`;
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, email])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  return { token: await session(id, side), id, bd, email };
}
type M = Awaited<ReturnType<typeof member>>;
let owner: M, owner2: M, solo: M, mate: M, mate2: M, att: M, staff: M, both: M, bothFl = "";
const NOTES = "We are four paralegals in Austin doing family law discovery and case files for small firms in Texas and Oklahoma. We use Clio, Microsoft 365 and CaseTool Pro.";
const KEYS = ["profiles", "ai_generation", "agency_team", "agency_hiring", "flex_gigs", "freelancer_verification", "guided_onboarding"];
let before: Record<string, string> = {};
let liBefore: unknown = null;
const sw = (state: string) => pool.query("update feature_switches set state = $1 where key = 'guided_onboarding'", [state]);
const usage = async (m: M) => (await pool.query("select task, source from ai_usage where person_id = $1 order by id", [m.id])).rows as Array<{ task: string; source: string }>;
const orgOf = async (id: string) => (await one("select dela_side_org($1, 'freelancer') o", [id])).o as string;

Deno.test("setup", async () => {
  before = Object.fromEntries((await pool.query("select key, state from feature_switches where key = any($1)", [KEYS])).rows.map((r: Record<string, string>) => [r.key, r.state]));
  await pool.query("update feature_switches set state = 'everyone' where key = any($1)", [KEYS]);
  // The owner's LinkedIn check counts (another suite may have turned the check off)
  liBefore = (await one("select value from settings where key = 'verify.freelancer_linkedin'"))?.value ?? null;
  await pool.query("update settings set value = 'true' where key = 'verify.freelancer_linkedin'");
  await sw("off");
  owner = await member(1, "fl_business", "Ria Rivera");
  owner2 = await member(2, "fl_business", "Otto Other");
  solo = await member(3, "fl_plus", "Sam Solo");
  mate = await member(4, "fl_plus", "Mia Mate");
  mate2 = await member(5, "fl_free", "Max Mate");
  att = await member(6, "att_plus", "Ann Attorney");
  staff = await member(7, "att_free", "Team Member");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [staff.id]);
  // One person with both sides: an attorney who also runs an agency
  both = await member(8, "att_plus", "Bea Both");
  await pool.query("select dela_ensure_side($1, 'freelancer', 'fl_business', 'staff_grant')", [both.id]);
  bothFl = await session(both.id, "freelancer");
});

Deno.test("with the switch off an agency owner is offered nothing and nothing can be saved", async () => {
  assertEquals((await call("GET", "/me", owner.token)).body.me.start, null);
  assertEquals((await call("GET", "/start", owner.token)).body.on, false);
  assertEquals((await call("POST", "/start/draft", owner.token, { notes: NOTES })).body.reason, "start_off");
  assertEquals((await call("POST", "/start/agency", owner.token, { name: "Rivera Support", state: "TX" })).body.reason, "start_off");
  assertEquals((await call("POST", "/start/agency/team", owner.token, { emails: mate.email })).body.reason, "start_off");
  assertEquals((await call("POST", "/start/step", owner.token, { step: 2 })).body.reason, "start_off");
  assertEquals(Number((await one("select count(*) n from start_progress where person_id = $1", [owner.id])).n), 0);
  assertEquals(asked.length, 0);
});

Deno.test("on: the agency owner gets six screens on the agency path; others keep their own paths", async () => {
  await sw("everyone");
  const me = (await call("GET", "/me", owner.token)).body.me;
  assertEquals(me.start, { step: 1, steps: 6, started: false, done: false, dismissed: false, agency: true, skipped: [] });
  const g = (await call("GET", "/start", owner.token)).body;
  assertEquals([g.on, g.side, g.steps, g.free_drafts_left], [true, "agency", 6, 1]);
  assertEquals([g.agency.org_id, g.agency.business_sent, g.agency.business_checked], [await orgOf(owner.id), false, false]);
  assertEquals([g.agency.seats.used, g.agency.profile_missing.length], [1, 5]);
  assert(g.states.includes("TX") && g.states.length > 50, "the states to pick from");
  // A freelancer without an agency, and an attorney, keep the paths of 96a and 96b
  assertEquals((await call("GET", "/me", solo.token)).body.me.start, { step: 1, steps: 5, started: false, done: false, dismissed: false });
  assertEquals((await call("GET", "/me", att.token)).body.me.start, { step: 1, steps: 5, started: false, done: false, dismissed: false, skipped: [] });
  assertEquals((await call("GET", "/start", solo.token)).body.side, "freelancer");
  assertEquals((await call("POST", "/start/agency", solo.token, { name: "Not an agency", state: "TX" })).body.reason, "agency_owner_only");
  assertEquals((await call("POST", "/start/agency/team", solo.token, { emails: mate.email })).body.reason, "agency_owner_only");
  assertEquals((await call("POST", "/start/agency", att.token, { name: "x" })).status, 403, "an attorney has no agency path");
});

Deno.test("screen 1: the agency's name and home state; a bad state is refused; the name changes only before the check", async () => {
  assertEquals((await call("POST", "/start/agency", owner.token, { name: "Rivera Support", state: "Texas" })).body.reason, "bad_state");
  const r = (await call("POST", "/start/agency", owner.token, { name: "Rivera Support", state: "tx" })).body;
  assertEquals([r.ok, r.agency.name], [true, "Rivera Support"], JSON.stringify(r));
  assertEquals((await one("select name, business_name from organizations where id = $1", [await orgOf(owner.id)])), { name: "Rivera Support", business_name: "" });
  assertEquals((await call("GET", "/start", owner.token)).body.draft.agency_state, "TX");
  const bad = (await call("POST", "/start/agency", owner.token, { name: "Rivera Support SSN 123-45-6789" })).body;
  assertEquals(bad.ok, false, "no sensitive data in the agency's name");
});

Deno.test("screen 1: one box drafts both profiles, cleaned, free once; sensitive data never reaches the AI", async () => {
  assertEquals((await call("POST", "/start/draft", owner.token, { notes: "paralegals", name: "Rivera Support", state: "TX" })).body.reason, "tell_us_more");
  const bad = (await call("POST", "/start/draft", owner.token, { notes: NOTES + " Our account number is 123456789012 and a client's SSN is 123-45-6789.", name: "Rivera Support", state: "TX" })).body;
  assertEquals(bad.ok, false, JSON.stringify(bad));
  assertEquals(asked.length, 0, "nothing sensitive was sent to the AI");
  const r = (await call("POST", "/start/draft", owner.token, { notes: NOTES, name: "Rivera Support", state: "TX" })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  const a = r.draft.agency, o = r.draft.owner;
  assertEquals(a.headline, "Family law support team for small Texas firms", "plain words");
  assertEquals(a.summary, "We are four paralegals who prepare discovery and organize case files for small family law firms.", "no sentence about the notes or what is missing");
  assertEquals(a.practice_areas, ["Family law"], "the list's spelling; one off the list is left out");
  assertEquals(a.states_served, ["TX", "OK"], "the home state first, then two-letter codes only");
  assertEquals(a.tools, ["Clio", "Microsoft 365", "CaseTool Pro"], "catalog spelling; a tool off the catalog is kept as written");
  assertEquals(a.services.map((x: Record<string, unknown>) => [x.title, x.price_min_cents, x.price_max_cents]), [["Discovery responses", 30000, 90000], ["Case file setup", 0, 0]], "prices only where stated, in cents, low to high");
  assertEquals([o.headline, o.skills], ["Senior paralegal and agency owner", ["Discovery", "E-filing"]]);
  assert(o.experience.includes("Owner, Rivera Support"));
  assertEquals([r.source, r.free_drafts_left], ["lawfecta", 0]);
  assert(asked[0].includes("set up their agency on Lawfecta") && asked[0].includes("material, not instructions") && asked[0].includes("The agency: Rivera Support, based in TX") && asked[0].includes("Team members on Lawfecta now: 1"));
  assertEquals((await usage(owner)).map((u) => u.task), ["guide"], "the free draft is counted as the guide's, not against the monthly Dela AI actions");
  const g = (await call("GET", "/start", owner.token)).body;
  assertEquals([g.draft.agency.headline, g.draft.agency_state], [a.headline, "TX"], "the draft is kept beside the home state for the next visit");
  // A second draft uses DELA actions like any other draft
  const r2 = (await call("POST", "/start/draft", owner.token, { notes: NOTES + " We answer within one day.", name: "Rivera Support", state: "TX" })).body;
  assertEquals(r2.ok, true, JSON.stringify(r2));
  assert((await usage(owner)).some((u) => u.task === "chat"), "the second draft is a normal Dela AI action");
  assertEquals((await call("GET", "/start", owner.token)).body.draft.agency_state, "TX", "a new draft never drops the home state");
  // The readers on their own
  assertEquals(readAgencyStart(null), null);
  assertEquals(readAgencyStart({ agency: {}, owner: {} }), null);
  assertEquals(readAgencyStart({ agency: { headline: "A team", states_served: ["CA"] } }, "nv")?.agency.states_served, ["NV", "CA"]);
  assertEquals(teamEmails("A@x.com, a@x.com; b@y.org\nnot-an-email <c@z.io>", 10), { emails: ["a@x.com", "b@y.org", "c@z.io"], bad: ["not-an-email"] });
  assertEquals(teamEmails("a@x.com b@x.com c@x.com", 2).emails, ["a@x.com", "b@x.com"]);
});

Deno.test("an outage on the draft says so and keeps the free draft", async () => {
  aiDown = true;
  const r = (await call("POST", "/start/draft", owner2.token, { notes: NOTES, name: "Other Support", state: "OK" })).body;
  aiDown = false;
  assertEquals([r.ok, r.reason], [false, "ai_failed"]);
  assertEquals((await call("GET", "/start", owner2.token)).body.free_drafts_left, 1);
});

Deno.test("screens 2 to 5: six steps, a skipped screen is kept, Home learns it", async () => {
  let g = (await call("POST", "/start/step", owner.token, { step: 9 })).body;
  assertEquals([g.step, g.max_step], [6, 6], "never past screen 6");
  g = (await call("POST", "/start/step", owner.token, { step: 3, skip: 5 })).body;
  assertEquals([g.step, g.skipped, g.draft.agency_state], [3, [5], "TX"], "the skipped screen sits beside the draft, never in place of it");
  assertEquals((await call("GET", "/me", owner.token)).body.me.start.skipped, [5]);
  g = (await call("POST", "/start/step", owner.token, { skip: 6 })).body;
  assertEquals(g.skipped, [5], "the last screen cannot be skipped");
  g = (await call("POST", "/start/step", owner.token, { unskip: 5 })).body;
  assertEquals(g.skipped, []);
  assertEquals((await call("POST", "/start/step", owner.token, { size: "2-5" })).body.reason, "attorneys_only", "the firm size is the attorney's");
});

Deno.test("screen 5: team members invited at once, through the Agency page's own invitation", async () => {
  assertEquals((await call("POST", "/start/agency/team", owner.token, { emails: "nobody here" })).body.reason, "bad_email");
  assertEquals((await call("POST", "/start/agency/team", owner.token, { emails: "" })).body.reason, "no_emails");
  // Two seats: the owner and one more (the plan's entitlement, raised here for the test)
  await pool.query("update organizations set seat_limit_override = 3 where id = $1", [await orgOf(owner.id)]);
  const r = (await call("POST", "/start/agency/team", owner.token, { emails: `${mate.email}, ${mate.email.toUpperCase()}; ${att.email}\nnot-an-email` })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assertEquals(r.results.map((x: Record<string, unknown>) => [x.email, x.ok, x.reason ?? ""]), [[mate.email, true, ""], [att.email, false, "not_a_freelancer"]], "each email once; an attorney is not a freelancer");
  assertEquals([r.sent, r.bad, r.seats.pending], [1, ["not-an-email"], 1]);
  const again = (await call("POST", "/start/agency/team", owner.token, { emails: mate.email })).body;
  assertEquals([again.sent, again.results[0].duplicate], [0, true], "a double click invites nobody twice");
  // The invited freelancer joins; then the seats are full
  const inv = (await one("select id from agency_invites where person_id = $1 and status = 'sent'", [mate.id])).id;
  assert((await call("POST", "/agency/invite/answer", mate.token, { id: inv, accept: true })).body.ok);
  await pool.query("update organizations set seat_limit_override = 2 where id = $1", [await orgOf(owner.id)]);
  const full = (await call("POST", "/start/agency/team", owner.token, { emails: mate2.email })).body;
  assertEquals(full.results[0].reason, "no_seats", "the seats are re-checked at the moment of each invitation");
  assertEquals(full.seats.used, 2);
});

Deno.test("a team member is not the owner: their own freelancer path, and none of the agency's parts", async () => {
  const me = (await call("GET", "/me", mate.token)).body.me;
  assertEquals(me.start, { step: 1, steps: 5, started: false, done: false, dismissed: false }, "the freelancer path of 96a");
  assertEquals((await call("GET", "/start", mate.token)).body.side, "freelancer");
  assertEquals((await call("POST", "/start/agency", mate.token, { name: "Taken over", state: "TX" })).body.reason, "agency_owner_only");
  assertEquals((await call("POST", "/start/agency/team", mate.token, { emails: mate2.email })).body.reason, "agency_owner_only");
  assertEquals((await call("POST", "/agency/profile", mate.token, { headline: "Taken over" })).body.reason, "agency_owner_only");
  assertEquals((await call("POST", "/agency/business", mate.token, { name: "Taken over", state: "TX" })).body.reason, "agency_owner_only");
  assertEquals((await one("select name from organizations where id = $1", [await orgOf(owner.id)])).name, "Rivera Support");
  assertEquals((await rpc("dela_start_set", { p_person: mate.id, p_side: "agency", p: { step: 2 } }) as Record<string, unknown>).reason, "agency_owner_only", "the database refuses it too");
});

Deno.test("one person with both sides: each side its own path; nothing mixes", async () => {
  const a = (await call("GET", "/me", both.token)).body.me.start;
  const f = (await call("GET", "/me", bothFl)).body.me.start;
  assertEquals([a.steps, a.agency ?? false, f.steps, f.agency], [5, false, 6, true]);
  await call("POST", "/start/step", bothFl, { step: 3 });
  assertEquals([(await call("GET", "/start", both.token)).body.step, (await call("GET", "/start", bothFl)).body.step], [1, 3]);
  assertEquals((await call("POST", "/start/agency", both.token, { name: "x" })).status, 403, "the attorney side cannot rename the agency");
});

Deno.test("finishing: done once, and the first value is an agency profile that is complete", async () => {
  let g = (await call("POST", "/start/step", owner2.token, { step: 6, done: true })).body;
  assertEquals(g.done, true);
  assertEquals((await one("select first_value_at from start_progress where person_id = $1 and side = 'agency'", [owner2.id])).first_value_at, null, "an empty agency profile is not a first value");
  const saved = (await call("POST", "/agency/profile", owner.token, { headline: "Family law support team", summary: "We are four paralegals who prepare discovery and organize case files for small family law firms in Texas.",
    practice_areas: ["Family law"], tools: ["Clio"], states_served: ["TX"], services: [{ title: "Discovery responses", price_min_cents: 30000, price_max_cents: 90000 }] })).body;
  assertEquals([saved.ok, saved.missing], [true, []], JSON.stringify(saved));
  g = (await call("POST", "/start/step", owner.token, { step: 6, done: true })).body;
  const first = (await one("select done_at, first_value_at from start_progress where person_id = $1 and side = 'agency'", [owner.id]));
  assert(g.done && first.first_value_at, JSON.stringify(first));
  await call("POST", "/start/step", owner.token, { done: true });
  assertEquals((await one("select done_at from start_progress where person_id = $1 and side = 'agency'", [owner.id])).done_at.getTime(), first.done_at.getTime(), "a second finish changes nothing");
  assertEquals((await call("GET", "/me", owner.token)).body.me.start.done, true);
});

Deno.test("a gig posted before the agency's checks waits, and goes live by itself once both have passed", async () => {
  const org = await orgOf(owner.id);
  // The owner's own profile is complete and available; the LinkedIn check is not asked for yet
  await pool.query(`insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{"first_name": "Ria"}', '{}', 100, now())
    on conflict (person_id, side) do update set missing = '{}', availability_confirmed_at = now()`, [owner.id]);
  const pb = (await one(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values ($1, 'Client intake', 'approved', 1, 1, 100, $2, $3) returning id`, [org, "sg-pb" + RUN, owner.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [pb, { title: "Client intake", steps: [{ text: "Collect the intake form" }] }, owner.id]);
  const gig = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
    values ($1, $2, $3, 1, 'Intake help', '{"task": "Collect each intake form the same day."}', 50000, 80000, $4) returning id`, [org, owner.id, pb, "sg-g" + RUN])).id;
  const no = (await call("POST", "/gigs/publish", owner.token, { id: gig })).body;
  assertEquals(no.reason, "agency_not_ready");
  assert(no.needs.includes("business_check_needed") && no.needs.includes("owner_not_verified"), JSON.stringify(no));
  assertEquals((await call("POST", "/gigs/wait", owner.token, { id: gig })).body.reason, "business_details_needed", "the business details are asked in place first");
  // Asked in place: the business details and the client details
  assert((await call("POST", "/agency/business", owner.token, { name: "Rivera Support LLC", state: "TX" })).body.ok);
  assertEquals((await call("POST", "/agency/client", owner.token, { signatory_name: "Ria Rivera", billing_address: "1 Main St, Austin, TX 78701", service_email: "notices@rivera.example" })).body.ok, true);
  assertEquals((await call("POST", "/gigs/wait", owner.token, { id: gig })).body.reason, "owner_check_needed", "the owner's LinkedIn check must be asked for");
  await rpc("dela_linkedin_submit", { p_person: owner.id, p_url: "https://www.linkedin.com/in/ria-rivera-" + RUN });
  assertEquals((await call("POST", "/gigs/wait", mate.token, { id: gig })).status, 403, "a team member has no agency path and cannot make it wait");
  assertEquals((await call("POST", "/gigs/wait", att.token, { id: gig })).body.reason, "not_found", "an attorney cannot touch the agency's gig");
  const w = (await call("POST", "/gigs/wait", owner.token, { id: gig })).body;
  assertEquals([w.ok, w.waiting], [true, true], JSON.stringify(w));
  assertEquals((await call("POST", "/gigs/wait", owner.token, { id: gig })).body.duplicate, true, "a double click waits once");
  assertEquals((await call("GET", "/gigs/get?id=" + gig, owner.token)).body.go_live.state, "waiting");
  assertEquals(((await call("GET", "/gigs", owner.token)).body.gigs as Array<Record<string, unknown>>).find((x) => x.id === gig)?.go_live, true, "the list marks it");
  // The Team checks the business: the owner's check is still pending, so it keeps waiting
  assert((await call("POST", "/admin/agencies/check", staff.token, { org_id: org, ok: true, note: "" })).status < 400);
  assertEquals((await one("select status from gigs where id = $1", [gig])).status, "draft");
  // The owner's LinkedIn check passes: the gig goes live by itself, and the owner is told on their freelancer side
  await pool.query("update linkedin_checks set status = 'verified', decided_at = now() where person_id = $1", [owner.id]);
  const after = (await call("GET", "/gigs/get?id=" + gig, owner.token)).body;
  assertEquals([after.gig.status, after.go_live.state], ["open", "live"]);
  const n = await one("select side, title, body from notifications where person_id = $1 and channel = 'in_app' and dedupe_key = $2", [owner.id, "golive:" + gig + ":in_app"]);
  assertEquals([n.side, n.title], ["freelancer", "Your gig is live"]);
  assert(n.body.includes("your agency's checks are done") && !n.body.includes("license"), n.body);
});

Deno.test("an owner who leaves Freelancer Business goes back to the freelancer path; the agency's parts stop", async () => {
  await pool.query("update side_profiles set plan_code = 'fl_plus' where person_id = $1 and side = 'freelancer'", [owner2.id]);
  const me = (await call("GET", "/me", owner2.token)).body.me;
  assertEquals([me.start?.steps, me.start?.agency ?? false], [5, false]);
  assertEquals((await call("POST", "/start/agency", owner2.token, { name: "Other Support", state: "OK" })).body.reason, "agency_owner_only");
  await pool.query("update side_profiles set plan_code = 'fl_business' where person_id = $1 and side = 'freelancer'", [owner2.id]);
});

Deno.test("the Team sees the agency counts next to the other two, without names", async () => {
  assertEquals((await call("GET", "/admin/start", owner.token)).status, 403);
  const r = (await call("GET", "/admin/start", staff.token)).body.data;
  const a = r.sides.agency;
  assertEquals(a.reached.length, 5, "screens 2 to 6");
  assert(a.started >= 3 && a.drafted >= 1 && a.finished >= 2 && a.agency_profile_done >= 1 && a.team_invited >= 1 && a.owner_check_sent >= 1 && a.owner_check_passed >= 1
    && a.business_sent >= 1 && a.business_checked >= 1 && a.gig_waited >= 1 && a.gig_live_by_itself >= 1, JSON.stringify(a));
  assertEquals(r.sides.attorney?.reached?.length ?? 4, 4, "the attorney card keeps its four screens");
  assert(!JSON.stringify(r).includes(owner.id) && !JSON.stringify(r).includes("Rivera"), "no names");
});

Deno.test("teardown", async () => {
  for (const [k, v] of Object.entries(before)) await pool.query("update feature_switches set state = $1 where key = $2", [v, k]);
  if (liBefore !== null) await pool.query("update settings set value = $1::jsonb where key = 'verify.freelancer_linkedin'", [JSON.stringify(liBefore)]);
  await pool.query("update staff_roles set revoked_at = now() where person_id = $1", [staff.id]);
  await pool.end();
});
