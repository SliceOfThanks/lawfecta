// Step 100 API tests (docs/briefs/step-100-website-verified-in-talent.md): members marked Verified on the website.
// A stand-in website (bd.test). What is kept of a member (never a password, contact details taken out of the text);
// the job reads the website and verified freelancers show in Talent; a website that ignores the filter is still read
// right; a refusing website is recorded and changes nothing; the mark taken away drops the member; only the Lawfecta
// Team opens the card and "Read now"; nothing is ever written to the website.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/website_verified_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, websiteVerifiedPick, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { memberBlock } from "../../../tests/lib/bd_ids.ts";

const RUN = Date.now() % 100000;
const BD = await memberBlock(); // this file's own website member numbers (tests/lib/bd_ids.ts)
const WORKER = "test-worker-secret-webver-0123456789abcdef";
const KEY = "site-test-key";
const BASE = BD;
let site: "ok" | "forbidden" | "nofilter" = "ok";
let marked: Array<Record<string, unknown>> = [];
const calls: Array<{ method: string; path: string; query: string }> = [];
const fl = (k: number, extra: Record<string, unknown> = {}) => ({ user_id: String(BASE + k), first_name: "Web" + k, last_name: "Member" + k, email: `web${k}@site.example`, subscription_id: "8", active: "2", verified: "1",
  about_me: "<p>Litigation paralegal. Call me at 512-555-0199 or write web" + k + "@site.example.</p>", search_description: "Paralegal " + k, city: "Austin", state_code: "TX",
  password: "$2y$10$abcdefghijklmnopqrstuv", token: "t".repeat(32), card_info: { last4: "4242" }, ...extra });
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  calls.push({ method: String(init.method ?? "GET"), path: url.pathname, query: url.search });
  if (url.hostname !== "bd.test") throw new Error("unexpected fetch " + url.href);
  if (String((init.headers as Record<string, string>)?.["X-Api-Key"] ?? "") !== KEY) return Response.json({ status: "error", message: "bad key" }, { status: 401 });
  if (site === "forbidden") return Response.json({ status: "error", message: "not allowed" }, { status: 403 });
  if (url.pathname === "/api/v2/user/get") {
    // A website that ignores the filter answers with everyone, the unverified too
    const rows = site === "nofilter" ? [...marked, fl(9, { verified: "0" })] : url.searchParams.get("property") === "verified" ? marked : [];
    return rows.length ? Response.json({ status: "success", message: rows }) : Response.json({ status: "error", message: "user not found" }, { status: 404 });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ BD_API_KEY: KEY, DELA_WORKER_SECRET: WORKER, DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  const j = await res.json() as Record<string, any>;
  return { status: res.status, body: (j && typeof j.data === "object" && j.data ? j.data : j) as Record<string, any> };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
async function work(times = 2) {
  for (let i = 0; i < times; i++) {
    // Jobs other suites left queued wait, so the worker's turn goes to this reading
    await pool.query("update jobs set run_at = now() + interval '1 day' where status in ('queued', 'delayed') and kind <> 'website_verified'");
    await pool.query("update jobs set run_at = now() where status in ('queued', 'delayed') and kind = 'website_verified'");
    await handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), deps);
  }
}
type M = { token: string; id: string };
async function member(k: number, plan: string): Promise<M> {
  const bd = BASE + 100 + k, side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Viewer " + k, `wv${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id };
}
const personOf = async (k: number) => (await one("select id from people where bd_member_id = $1", [BASE + k]))?.id as string | undefined;
let support: M, plain: M;
let wasSite: unknown, wasSwitch = "off", wasTalent = "off", wasPlans: Array<{ code: string; bd_plan_id: number | null }> = [];

Deno.test("setup", async () => {
  await pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
  wasSite = (await one("select value from settings where key = 'site.url'")).value;
  await pool.query("update settings set value = '\"https://bd.test\"' where key = 'site.url'");
  wasSwitch = (await one("select state from feature_switches where key = 'website_verified'")).state;
  wasTalent = (await one("select state from feature_switches where key = 'talent_search'")).state;
  await pool.query("update feature_switches set state = 'everyone' where key in ('website_verified', 'talent_search')");
  wasPlans = (await pool.query("select code, bd_plan_id from plans")).rows;
  await pool.query("update plans set bd_plan_id = null");
  await pool.query("update plans set bd_plan_id = x.bd from (values ('att_free',5),('att_plus',13),('att_pro',12),('att_business',14),('fl_free',3),('fl_plus',7),('fl_pro',8),('fl_business',9)) x(code, bd) where plans.code = x.code");
  await pool.query("update bd_verified_state set status = 'idle', problem = '' where id = 1");
  await pool.query("update bd_verified set verified = false where true");
  support = await member(1, "att_pro"); plain = await member(2, "att_pro");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [support.id]);
});

Deno.test("what is kept of one member: no password, token or card, and no contact details in the text", () => {
  const p = websiteVerifiedPick(fl(1))!;
  const text = JSON.stringify(p);
  assertEquals([p.bd, p.plan, p.active, p.verified], [BASE + 1, 8, true, true]);
  for (const bad of ["$2y$10$", "tttttttt", "4242", "555-0199", "web1@site.example.</"]) assert(!text.includes(bad), "never kept: " + bad);
  assertEquals(websiteVerifiedPick(fl(2, { verified: "0" })), null, "a member not marked Verified is not passed on");
  assertEquals(websiteVerifiedPick({ verified: "1" }), null, "a row with no member number is not passed on");
});

Deno.test("the card and Read now: the Lawfecta Team only", async () => {
  const a = await call("GET", "/admin/website-verified", plain.token);
  assert(a.status === 401 || a.status === 403, "a member may not open the card");
  const b = await call("POST", "/admin/website-verified/read", plain.token, {});
  assert(b.status === 401 || b.status === 403, "a member may not start a reading");
  const c = await call("GET", "/admin/website-verified", support.token);
  assertEquals([c.status, c.body.ok, c.body.switch], [200, true, "everyone"]);
});

Deno.test("Read now: verified freelancers and agencies show in Talent, an attorney may post, a claim listing makes nobody", async () => {
  marked = [fl(1), fl(2, { subscription_id: "9", company: "Agency Two" }), fl(3, { subscription_id: "6" }), fl(4, { subscription_id: "14" }), fl(5, { active: "1" })];
  const r = await call("POST", "/admin/website-verified/read", support.token, {});
  assertEquals(r.body.ok, true);
  await work();
  const st = await one("select * from bd_verified_state where id = 1");
  assertEquals([st.status, st.read_count, st.problem], ["done", 5, ""]);
  const p1 = await personOf(1), p2 = await personOf(2), p4 = await personOf(4);
  assert(p1 && p2 && p4, "people are made for the verified members");
  assertEquals((await one("select dela_talent_shown($1) s", [p1])).s, true);
  assertEquals((await one("select dela_talent_shown($1) s", [p2])).s, true, "the agency shows");
  assertEquals(await personOf(3), undefined, "a claim listing makes nobody");
  assertEquals(await personOf(5), undefined, "a member not Active on the website makes nobody");
  assertEquals((await one("select (dela_attorney_eligibility($1)->>'can_post')::boolean c", [p4])).c, true, "the attorney may post gigs");
  const t = await call("GET", "/talent?q=litigation%20paralegal&limit=50", plain.token);
  const ids = (t.body.people ?? []).map((x: Record<string, unknown>) => x.person_id);
  assert(ids.includes(p1) && ids.includes(p2) && !ids.includes(p4), "Talent lists 1 and 2 and never the attorney");
  const summary = String((await one("select body->>'summary' s from member_profiles where person_id = $1 and side = 'freelancer'", [p1])).s);
  assert(summary.includes("Litigation paralegal") && !summary.includes("555-0199"), "the listing's text, without contact details");
  assert(calls.every((x) => x.method === "GET"), "nothing is written to the website");
});

Deno.test("a website that ignores the filter is read right; the mark taken away drops the member", async () => {
  site = "nofilter";
  marked = [fl(2, { subscription_id: "9" }), fl(4, { subscription_id: "14" })];
  await pool.query("select dela_job_enqueue('website_verified', '{}', now(), 'website_verified:test:' || gen_random_uuid(), null)");
  await work();
  assertEquals(await personOf(9), undefined, "a member not marked Verified is not made");
  const p1 = await personOf(1), p2 = await personOf(2);
  assertEquals((await one("select dela_talent_shown($1) s", [p1])).s, false, "1 lost the mark and left Talent");
  assertEquals((await one("select dela_talent_shown($1) s", [p2])).s, true, "2 still shows");
  site = "ok";
});

Deno.test("a website that refuses: the reason is kept and nobody is dropped", async () => {
  site = "forbidden";
  await pool.query("select dela_job_enqueue('website_verified', '{}', now(), 'website_verified:test:' || gen_random_uuid(), null)");
  await work(1);
  const st = await one("select * from bd_verified_state where id = 1");
  assertEquals(st.status, "failed");
  assert(String(st.problem).includes("may not read members"));
  assertEquals((await one("select dela_talent_shown($1) s", [await personOf(2)])).s, true, "a failed reading changes nobody");
  site = "ok";
});

Deno.test("cleanup", async () => {
  await pool.query("update settings set value = $1 where key = 'site.url'", [JSON.stringify(wasSite)]);
  await pool.query("update feature_switches set state = $1 where key = 'website_verified'", [wasSwitch]);
  await pool.query("update feature_switches set state = $1 where key = 'talent_search'", [wasTalent]);
  await pool.query("update plans set bd_plan_id = null");
  for (const p of wasPlans) await pool.query("update plans set bd_plan_id = $1 where code = $2", [p.bd_plan_id, p.code]);
  await pool.query("update bd_verified set verified = false where true");
  await pool.end();
});
