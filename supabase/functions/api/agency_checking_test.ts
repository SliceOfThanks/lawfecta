// API tests for the fixes from the ChatGPT check of step 96c, 2026-11-30 (docs/tests/reports/check-96c-report-2026-11-30.md).
//   1. A changed LinkedIn address is sent for a new check when the member saves on purpose (check_linkedin: the
//      profile's Save, the last screen of a path); the same address, or a save while typing, sends nothing.
//   2. Within the reach of proposals_while_checking, an agency owner whose own check is with the Team can name
//      themselves on the agency's proposal ("checking"); it is sent during the check; the attorney sees "check in
//      progress" and chooses only once every named person has passed. Outside the reach only verified members are listed.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/agency_checking_test.ts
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
async function member(n: number, plan: string, name: string) {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const email = `ac${RUN}n${n}@test.invalid`;
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, email])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  return { token: await session(id, side), id, bd, email };
}
type M = Awaited<ReturnType<typeof member>>;
const BODY = { first_name: "Ola", last_name: "Owner", headline: "Family law paralegal", summary: "I prepare discovery for small family law firms.", practice_areas: ["Family law"],
  services: [{ title: "Discovery responses", for_whom: "Solo attorneys", price_from_cents: 30000, price_to_cents: 90000, unit: "fixed" }], experience: "8 years at small firms", software: "Clio",
  timezone: "Central", capacity_hours_week: "20", acknowledged: true };
const KEYS = ["profiles", "flex_gigs", "freelancer_verification", "attorney_verification", "agency_team", "agency_hiring", "public_gigs", "guided_onboarding", "proposals_while_checking"];
let before: Record<string, string> = {};
let liBefore: unknown = null;
let owner: M, mate: M, att: M, reviewer: M, org = "", gig = "", gig2 = "";
const pending = async (id: string) => (await pool.query("select url from linkedin_checks where person_id = $1 and status in ('pending', 'needs_more')", [id])).rows.map((r: Record<string, string>) => r.url);

Deno.test("setup", async () => {
  before = Object.fromEntries((await pool.query("select key, state from feature_switches where key = any($1)", [KEYS])).rows.map((r: Record<string, string>) => [r.key, r.state]));
  await pool.query("update feature_switches set state = 'everyone' where key = any($1)", [KEYS.filter((k) => k !== "proposals_while_checking")]);
  await pool.query("update feature_switches set state = 'off' where key = 'proposals_while_checking'");
  liBefore = (await one("select value from settings where key = 'verify.freelancer_linkedin'"))?.value ?? null;
  await pool.query("update settings set value = 'true' where key = 'verify.freelancer_linkedin'");
  owner = await member(1, "fl_business", "Ola Owner");
  mate = await member(2, "fl_plus", "Max Mate");
  att = await member(3, "att_plus", "Ana Attorney");
  reviewer = await member(4, "att_free", "Rex Reviewer");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'owner')", [reviewer.id]);
  // The attorney's two open public gigs
  await pool.query(`insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{"first_name": "Ana", "last_name": "Attorney", "firm_name": "Attorney Law"}', '{}', 100) on conflict do nothing`, [att.id]);
  await pool.query("insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, $2, 'TX', $3, $3, 'Ana Attorney', 'video', 'verified')", [att.id, "ac-l" + RUN, "AC" + RUN]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [att.id]);
  const aorg = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  const pb = (await one("insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values ($1, 'Discovery SOP', 'approved', 1, 1, 100, $2, $3) returning id", [aorg, "ac-pb" + RUN, att.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [pb, { title: "Discovery SOP", steps: [{ text: "a" }] }, att.id]);
  for (const n of [1, 2]) {
    const g = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
      values ($1, $2, $3, 1, $4, '{"task": "Draft discovery responses."}', 30000, 90000, 'open', now(), now() + interval '14 days', $5, 'public') returning id`, [aorg, att.id, pb, "Discovery help " + n, "ac-g" + n + "-" + RUN])).id;
    if (n === 1) gig = g; else gig2 = g;
  }
});

Deno.test("a changed LinkedIn address is sent for a new check when the member saves on purpose; the same address sends nothing", async () => {
  const oldUrl = "https://www.linkedin.com/in/ola-owner-old-" + RUN, newUrl = "https://www.linkedin.com/in/ola-owner-new-" + RUN;
  let r = (await call("POST", "/profile/save", owner.token, { body: { ...BODY, linkedin: oldUrl }, version: 0 })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assertEquals((await call("POST", "/linkedin/submit", owner.token, { url: oldUrl })).body.ok, true);
  assertEquals(await pending(owner.id), [oldUrl]);
  // The path's saves while typing never send a check
  r = (await call("POST", "/profile/save", owner.token, { body: { ...BODY, linkedin: newUrl.slice(0, -2) }, version: r.version })).body;
  assertEquals([r.ok, r.linkedin_check], [true, undefined]);
  assertEquals(await pending(owner.id), [oldUrl], "a half-typed address is never sent");
  // A save on purpose with the same address: nothing new
  r = (await call("POST", "/profile/save", owner.token, { body: { ...BODY, linkedin: oldUrl }, version: r.version, check_linkedin: true })).body;
  assertEquals([r.ok, r.linkedin_check?.sent, r.linkedin_check?.status], [true, false, "pending"], JSON.stringify(r));
  // A save on purpose with a new address: the new check is sent and the old one withdrawn
  r = (await call("POST", "/profile/save", owner.token, { body: { ...BODY, linkedin: newUrl }, version: r.version, check_linkedin: true })).body;
  assertEquals([r.ok, r.linkedin_check?.sent, r.linkedin_check?.status], [true, true, "pending"], JSON.stringify(r));
  assertEquals(await pending(owner.id), [newUrl]);
  const p = (await call("GET", "/profile", owner.token)).body;
  assertEquals([p.linkedin?.url, p.linkedin?.status], [newUrl, "pending"], "the profile shows the check for the new address");
  // Saved again: still one check
  r = (await call("POST", "/profile/save", owner.token, { body: { ...BODY, linkedin: newUrl }, version: r.version, check_linkedin: true })).body;
  assertEquals(r.linkedin_check?.sent, false);
  assertEquals(Number((await one("select count(*) n from linkedin_checks where person_id = $1", [owner.id])).n), 2);
  // An attorney's save is never touched
  const att2 = await member(5, "att_plus", "Abe Other");
  const a = (await call("POST", "/profile/save", att2.token, { body: { first_name: "Ana", last_name: "Attorney", linkedin: newUrl }, version: 0, check_linkedin: true })).body;
  assertEquals(a.linkedin_check, undefined);
});

Deno.test("switch off: an agency owner whose check waits cannot name themselves; on: they can, the attorney sees it and chooses only after the check", async () => {
  await pool.query("update member_profiles set availability_confirmed_at = now() where person_id = $1 and side = 'freelancer'", [owner.id]);
  await pool.query("select dela_profile_refresh($1, 'freelancer')", [owner.id]);
  org = (await one("select dela_start_agency_prepare($1) o", [owner.id])).o;
  assert(org, "the owner has an agency");
  // A verified team member
  assertEquals((await call("POST", "/agency/invite", owner.token, { email: mate.email, role: "member" })).body.ok, true);
  const inv = await one("select id from agency_invites where person_id = $1 and status = 'sent'", [mate.id]);
  assertEquals((await call("POST", "/agency/invite/answer", mate.token, { id: inv.id, accept: true })).body.ok, true);
  await pool.query(`insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{"first_name": "Max"}', '{}', 100, now())
    on conflict (person_id, side) do update set missing = '{}', availability_confirmed_at = now()`, [mate.id]);
  await pool.query("insert into linkedin_checks (person_id, url, status) values ($1, $2, 'verified')", [mate.id, "https://www.linkedin.com/in/max-mate-" + RUN]);
  await pool.query("select dela_profile_refresh($1, 'freelancer')", [mate.id]);
  const send = (team: string[], g = gig, rid = "ac-p" + RUN) => call("POST", "/proposals/send", owner.token, { gig_id: g, agency_org: org, team: team.map((person_id) => ({ person_id, role: "Lead" })),
    price: 500, included: "Responses to all interrogatories", schedule: "5 days", request_id: rid });

  // Off: only the verified member is listed, and the owner cannot be named
  let o = (await call("GET", "/proposals/options?gig=" + gig, owner.token)).body;
  assertEquals(o.agencies[0].team.map((t: Record<string, string>) => t.person_id), [mate.id], JSON.stringify(o));
  assertEquals((await send([owner.id])).body.reason, "team_member_not_ready", "off: the owner whose check waits cannot be named");

  // On: the owner is listed with "checking" and sends
  await pool.query("update feature_switches set state = 'everyone' where key = 'proposals_while_checking'");
  o = (await call("GET", "/proposals/options?gig=" + gig, owner.token)).body;
  const me = o.agencies[0].team.find((t: Record<string, any>) => t.person_id === owner.id);
  assertEquals([me?.checking, me?.role, o.agencies[0].checking_on], [true, "owner", true], JSON.stringify(o));
  assertEquals(o.agencies[0].team.find((t: Record<string, any>) => t.person_id === mate.id)?.checking, false);
  assertEquals((await call("GET", "/proposals/options?gig=" + gig, mate.token)).body.agencies.length, 0, "a team member does not send for the agency");
  const r = (await send([owner.id])).body;
  assertEquals([r.ok, r.status, r.checking, r.agency], [true, "sent", true, true], JSON.stringify(r));
  assertEquals((await send([owner.id])).body.duplicate, true, "a double click sends one proposal");
  const mail = await one("select body from notifications where person_id = $1 and kind = 'gig_proposal' and channel = 'email' order by created_at desc limit 1", [att.id]);
  assert(mail.body.includes("LinkedIn check is in progress"), mail.body);
  // The attorney: "check in progress" on the proposal and beside the owner's name; cannot choose yet
  let list = (await call("GET", "/gigs/proposals?id=" + gig, att.token)).body;
  let p = list.proposals.find((x: Record<string, any>) => x.id === r.id);
  assertEquals([p.check, p.agency?.team?.[0]?.check], ["in_progress", "in_progress"], JSON.stringify(p));
  assertEquals((await call("POST", "/proposals/select", att.token, { id: r.id })).body.reason, "team_check_in_progress");
  assertEquals((await call("POST", "/proposals/select", owner.token, { id: r.id })).body.reason, "not_found", "the agency cannot choose its own proposal");
  // The Team passes the owner's check: the attorney is told, the badge goes, and the proposal can be chosen
  const c = await one("select id from linkedin_checks where person_id = $1 and status = 'pending'", [owner.id]);
  const d = (await call("POST", "/admin/verify/linkedin", reviewer.token, { id: c.id, decision: "verified", name_matches: true, badge_seen: true })).body;
  assert(d.ok !== false, JSON.stringify(d));
  const told = await one("select title, body from notifications where person_id = $1 and channel = 'in_app' and dedupe_key = $2", [att.id, "propchk:" + r.id + ":" + owner.id + ":verified:in_app"]);
  assertEquals(told?.title, "Ola's LinkedIn check passed");
  assert(String(told?.body).startsWith("You can choose the agency's proposal"), told?.body);
  list = (await call("GET", "/gigs/proposals?id=" + gig, att.token)).body;
  p = list.proposals.find((x: Record<string, any>) => x.id === r.id);
  assertEquals(p.check, null, "no badge once passed");
  const ok = (await call("POST", "/proposals/select", att.token, { id: r.id })).body;
  assertEquals(ok.ok, true, JSON.stringify(ok));
  // Now verified, the owner names the verified member on another gig: nothing waits
  const r2 = (await send([owner.id, mate.id], gig2, "ac-p2" + RUN)).body;
  assertEquals([r2.ok, r2.checking], [true, false], JSON.stringify(r2));
});

Deno.test("teardown", async () => {
  for (const [k, v] of Object.entries(before)) await pool.query("update feature_switches set state = $1 where key = $2", [v, k]);
  if (liBefore !== null) await pool.query("update settings set value = $1::jsonb where key = 'verify.freelancer_linkedin'", [JSON.stringify(liBefore)]);
  await pool.query("update staff_roles set revoked_at = now() where person_id = $1", [reviewer.id]);
  await pool.end();
});
