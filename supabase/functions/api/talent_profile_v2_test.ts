// Step 152 (docs/briefs/step-152-attorney-profile-redesign.md, Stacey 2026-12-24): the freelancer profile as an attorney
// sees it, new design (switch talent_profile_v2). The server adds three things to the profile it already sends, and only
// while the switch is on for the reader: how many past-client reviews there are, how many services and articles the
// Overview shows (settings), and whether the member is an agency. The real handler and the local test database.
//   deno test -A supabase/functions/api/talent_profile_v2_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const deps: Deps = { rpc, env: (k) => ({ AI_KEY_ENCRYPTION_SECRET: "tp2-test-secret-0123456789", DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: (async () => new Response("{}", { status: 404 })) as typeof fetch };
async function call(method: string, path: string, session: string) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method, headers: { origin: "https://lawfecta.com", "x-dela-session": session } }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const BD = await numberBlock();
type M = { token: string; id: string };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k, side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `tp${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id };
}
const KEYS = ["talent_profile_v2", "profiles", "talent_search", "reviews", "past_client_reviews"];
let att: M, fl: M, agency: M;
let was: Array<{ key: string; state: string }> = [], settingsWas: Array<Record<string, unknown>> = [];
const profile = async (who: M) => (await call("GET", "/freelancers/profile?person=" + who.id, att.token)).body;

Deno.test("setup: an attorney, a freelancer with two past-client reviews, an agency", async () => {
  was = (await pool.query("select key, state from feature_switches where key = any($1)", [KEYS])).rows;
  settingsWas = (await pool.query("select key, value, label, section, unit, status, source, note from settings where key like 'profile.overview_%' or key = 'profile.side_promotions'")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key = any($1) and key <> 'talent_profile_v2'", [KEYS]);
  await pool.query("update feature_switches set state = 'off' where key = 'talent_profile_v2'");
  att = await member(1, "att_pro", "Ann Attorney"); fl = await member(2, "fl_pro", "Fay Freelancer"); agency = await member(3, "fl_business", "Gus Group");
  for (const m of [fl, agency]) {
    await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', $2, '{}', 100, now()) on conflict do nothing", [m.id, JSON.stringify({ first_name: "F", last_name: "L", headline: "Paralegal" })]);
    await pool.query("update side_profiles set verification_state = 'verified', readiness_state = 'match_ready' where person_id = $1 and side = 'freelancer'", [m.id]);
  }
  await pool.query("update organizations set kind = 'agency' where id = (select org_id from side_profiles where person_id = $1 and side = 'freelancer')", [agency.id]);
  for (const n of ["a", "b"]) {
    const req = (await one("insert into past_review_requests (freelancer_person, client_name, email, email_hash, token_hash, status, expires_at) values ($1, 'Pat', $2, $3, $4, 'done', now() + interval '7 days') returning id", [fl.id, `p${n}@firm.example`, "h" + crypto.randomUUID(), "t" + crypto.randomUUID()])).id;
    await pool.query("insert into past_reviews (request_id, freelancer_person, reviewer_name, reviewer_state, bar_number, ratings, would_again, body) values ($1, $2, 'Pat Past', 'TX', '1', $3, true, 'Good work.')", [req, fl.id, JSON.stringify({ quality: 5, deadlines: 5, communication: 5, followed_playbook: 5 })]);
  }
});

Deno.test("switch off: the profile is sent exactly as before, with none of the three additions", async () => {
  const p = await profile(fl);
  assertEquals(p.ok, true);
  assert(!("past_client_reviews" in p) && !("overview" in p) && !("is_agency" in p), "nothing is added while the switch is off");
});

Deno.test("switch on: the past-client review count, the Overview limits from settings, and the agency mark", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = 'talent_profile_v2'");
  const p = await profile(fl);
  assertEquals(p.ok, true);
  assertEquals(p.past_client_reviews, 2);
  assertEquals(p.is_agency, false);
  const want = async (k: string) => Number((await one("select value from settings where key = $1", [k])).value);
  assertEquals(p.overview, { services: await want("profile.overview_services"), articles: await want("profile.overview_articles"), samples: await want("profile.overview_samples"), promotions: await want("profile.side_promotions") });
  assertEquals((await profile(agency)).is_agency, true);
  assertEquals((await profile(agency)).past_client_reviews, 0);
});

Deno.test("switch on: the Overview limits follow the settings, and a value out of range falls back to one", async () => {
  await pool.query("update settings set value = '5' where key = 'profile.overview_services'");
  await pool.query("update settings set value = '99' where key = 'profile.overview_articles'");
  await pool.query("update settings set value = '6' where key = 'profile.overview_samples'");
  await pool.query("update settings set value = '0' where key = 'profile.side_promotions'");
  assertEquals((await profile(fl)).overview, { services: 5, articles: 1, samples: 6, promotions: 1 });
});

// AI review 152: a setting that is not there (the migration not applied) or holds text must not break the page. The
// page then shows the smallest number, one, and never none.
Deno.test("switch on: a missing setting, or one that holds text, falls back to one", async () => {
  await pool.query("delete from settings where key in ('profile.overview_services', 'profile.overview_samples')");
  await pool.query("update settings set value = '\"many\"' where key = 'profile.overview_articles'");
  const p = await profile(fl);
  assertEquals(p.ok, true);
  assertEquals(p.overview, { services: 1, articles: 1, samples: 1, promotions: 1 });
});

// AI review 152: the rollout goes Team first. A member outside the Team then keeps today's answer.
Deno.test("switch at staff only: an attorney who is not on the Team gets none of the additions", async () => {
  // AI review 156, gap 6: the Team role and the switch are put back even when a check in between fails
  await pool.query("update feature_switches set state = 'staff' where key = 'talent_profile_v2'");
  try {
    const p = await profile(fl);
    assertEquals(p.ok, true);
    assert(!("past_client_reviews" in p) && !("overview" in p) && !("is_agency" in p), "nothing is added for a member outside the Team");
    await pool.query("insert into staff_roles (person_id, role) values ($1, 'owner')", [att.id]);
    assert("overview" in (await profile(fl)), "a Team member gets the additions");
  } finally {
    await pool.query("delete from staff_roles where person_id = $1", [att.id]);
    await pool.query("update feature_switches set state = 'everyone' where key = 'talent_profile_v2'");
  }
});

Deno.test("switch on: with past-client reviews switched off for the reader, the count is zero", async () => {
  await pool.query("update feature_switches set state = 'off' where key = 'past_client_reviews'");
  assertEquals((await profile(fl)).past_client_reviews, 0);
});

Deno.test("teardown", async () => {
  for (const s of was) await pool.query("update feature_switches set state = $2 where key = $1", [s.key, s.state]);
  for (const s of settingsWas) await pool.query("insert into settings (key, value, label, section, unit, status, source, note) values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (key) do update set value = excluded.value", [s.key, JSON.stringify(s.value), s.label, s.section, s.unit, s.status, s.source, s.note]);
  await pool.end();
});
