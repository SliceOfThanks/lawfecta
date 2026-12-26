// Step 97b API tests (docs/briefs/step-97b-custom-plans.md): custom plans that lower the fee, and are really charged.
// A custom plan is a name and a lower fee for one side, on top of the member's own standard plan. Only the owner makes,
// approves, links, gives and retires one. The fee function every agreement reads gives the lower fee to its members
// and the standard fee to everyone else, never more than the standard fee, and the standard fee again after the end
// date or when the plan is retired. A website plan can be linked so its members get it at sign-in.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/custom_plans_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
const deps: Deps = { rpc, env: (k) => ({ DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: (() => Promise.resolve(new Response("{}", { status: 404 }))) as typeof fetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() as Record<string, any> };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
async function member(n: number, plan: string) {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Custom " + n, `cp${RUN}n${n}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd, side };
}
type M = Awaited<ReturnType<typeof member>>;
let owner: M, support: M, att: M, att2: M, fl: M;
const fee = async (m: M, side = m.side) => (await one("select dela_plan_fee_bps($1, $2) f", [m.id, side])).f;
const NAME = "Partner " + RUN;
const BD_PLAN = await numberBlock();
let code = "";

Deno.test("setup", async () => {
  owner = await member(1, "att_free");
  support = await member(2, "att_free");
  att = await member(3, "att_pro");
  att2 = await member(4, "att_free");
  fl = await member(5, "fl_plus");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'owner'), ($2, 'support')", [owner.id, support.id]);
  await pool.query("update feature_switches set state = 'everyone' where key in ('flex_gigs', 'usage_limits_enforced')");
});

Deno.test("only the owner makes a custom plan, and only with a fee lower than the standard fee", async () => {
  assertEquals((await call("POST", "/admin/custom-plans/create", att.token, { side: "attorney", name: NAME, fee_bps: 300 })).status, 403, "a member cannot");
  assertEquals((await call("POST", "/admin/custom-plans/create", support.token, { side: "attorney", name: NAME, fee_bps: 300 })).status, 403, "the Team's support role cannot");
  assertEquals((await call("GET", "/admin/custom-plans", support.token)).status, 200, "the Team may look");
  const mk = async (b: Record<string, unknown>) => (await call("POST", "/admin/custom-plans/create", owner.token, b)).body.data;
  assertEquals((await mk({ side: "both", name: NAME, fee_bps: 300 })).reason, "bad_side");
  assertEquals((await mk({ side: "attorney", name: "x", fee_bps: 300 })).reason, "bad_name");
  assertEquals((await mk({ side: "attorney", name: NAME, fee_bps: "" })).reason, "bad_fee");
  assertEquals([(await mk({ side: "attorney", name: NAME, fee_bps: 500 })).reason, (await mk({ side: "attorney", name: NAME, fee_bps: 900 })).reason], ["fee_not_lower", "fee_not_lower"], "the standard fee or more is not a custom plan");
  assertEquals((await mk({ side: "attorney", name: NAME, fee_bps: 300, ends_on: "2020-01-01" })).reason, "date_passed");
  assertEquals((await mk({ side: "attorney", name: NAME, fee_bps: 300, ends_on: "soon" })).reason, "bad_date");
  assertEquals((await mk({ side: "attorney", name: "Attorney Pro", fee_bps: 300 })).reason, "name_in_use", "a standard plan's name is taken");
  const r = await mk({ side: "attorney", name: NAME, fee_bps: 300 });
  assertEquals([r.ok, r.plan.status, r.plan.fee_bps, r.plan.standard_fee_bps, r.plan.members.length], [true, "draft", 300, 500, 0]);
  code = r.code;
  assert(/^c_partner_\d+$/.test(code), code);
  assertEquals((await mk({ side: "attorney", name: NAME.toUpperCase(), fee_bps: 200 })).reason, "name_in_use");
});

Deno.test("a draft lowers nothing and cannot be given; approved, it is really charged to its members only", async () => {
  const give = async (m: M, c: string | null, side = m.side) => (await call("POST", "/admin/custom-plans/give", owner.token, { bd_member_id: m.bd, side, code: c })).body.data;
  assertEquals((await give(att, code)).reason, "not_approved");
  assertEquals(await fee(att), 500);
  assertEquals((await call("POST", "/admin/custom-plans/approve", support.token, { code })).status, 403);
  assertEquals((await call("POST", "/admin/custom-plans/approve", owner.token, { code })).body.data.ok, true);
  assertEquals((await call("POST", "/admin/custom-plans/approve", owner.token, { code })).body.data.reason, "not_a_draft");
  assertEquals(Number((await one("select count(*) n from decision_log where decision_id = $1", ["custom_plan:" + code])).n), 1, "the approval is on record");
  assertEquals(await fee(att), 500, "approved, but nobody has it yet");
  assertEquals((await give(fl, code)).reason, "bad_side", "an attorney plan cannot go on a freelancer workspace");
  assertEquals((await give(att, code, "freelancer")).reason, "no_side");
  assertEquals((await call("POST", "/admin/custom-plans/give", owner.token, { bd_member_id: 987654321, side: "attorney", code })).body.data.reason, "no_member");
  assertEquals((await call("POST", "/admin/custom-plans/give", support.token, { bd_member_id: att.bd, side: "attorney", code })).status, 403);
  const g = await give(att, code);
  assertEquals([g.ok, g.plan.members.length, Number(g.plan.members[0].bd_member_id), g.plan.members[0].source, g.plan.members[0].plan_name], [true, 1, att.bd, "staff", "Attorney Pro"]);
  const freeBps = (await one("select dela_fee_free_bps() f")).f; // read from the setting, not typed here
  assertEquals([await fee(att), await fee(att2), await fee(fl), await fee(att, "freelancer")], [300, 500, 500, freeBps], "only this member, only on this side (with no freelancer plan, the Free plan's fee: step 153)");
  assertEquals((await one("select plan_code from side_profiles where person_id = $1 and side = 'attorney'", [att.id])).plan_code, "att_pro", "the member keeps their own standard plan");
  const a = await one("select action, detail from audit_log where action = 'custom_plan_given' and object_id = $1 order by id desc limit 1", [att.id]);
  assertEquals([a.detail.plan, a.detail.fee_bps], [code, 300]);
});

Deno.test("the member sees the fee they are charged: the Subscription page and the estimate before posting a gig", async () => {
  const sub = (await call("GET", "/subscription", att.token)).body;
  assertEquals([sub.fee_bps, sub.standard_fee_bps, sub.custom?.name, sub.custom?.fee_bps], [300, 500, NAME, 300], JSON.stringify(sub).slice(0, 300));
  const other = (await call("GET", "/subscription", att2.token)).body;
  assertEquals([other.fee_bps, other.custom ?? null], [500, null]);
  assert(!JSON.stringify(other).includes(NAME), "a member who does not have it never sees the custom plan");
  assertEquals((await call("GET", "/gigs", att.token)).body.fee?.client_bps, 300);
  assertEquals((await call("GET", "/gigs", att2.token)).body.fee?.client_bps, 500);
});

Deno.test("never more than the standard fee, and the standard fee again after the end date", async () => {
  const was = (await one("select value from settings where key = 'fee.client_bps'")).value;
  try {
    await pool.query("update settings set value = '250' where key = 'fee.client_bps'");
    assertEquals([await fee(att), await fee(att2)], [250, 250], "a custom plan can never cost more than the standard fee");
    const h = (await one("select dela_health_db() d")).d as Array<Record<string, any>>;
    assert(h.some((i) => i.code === "custom_fee_not_lower" && i.title.startsWith("1 custom plan has")), JSON.stringify(h).slice(0, 400));
  } finally {
    await pool.query("update settings set value = $1::jsonb where key = 'fee.client_bps'", [JSON.stringify(was)]);
  }
  assert(!((await one("select dela_health_db() d")).d as Array<Record<string, any>>).some((i) => i.code === "custom_fee_not_lower"));
  await pool.query("update custom_plans set ends_on = (now() at time zone 'America/Chicago')::date where code = $1", [code]);
  assertEquals(await fee(att), 300, "the end date itself still counts");
  await pool.query("update custom_plans set ends_on = (now() at time zone 'America/Chicago')::date - 1 where code = $1", [code]);
  assertEquals(await fee(att), 500, "the day after, the standard fee");
  assertEquals((await call("GET", "/subscription", att.token)).body.custom ?? null, null);
  assertEquals((await call("GET", "/admin/custom-plans", owner.token)).body.data.plans.find((p: Record<string, any>) => p.code === code).ended, true);
  await pool.query("update custom_plans set ends_on = null where code = $1", [code]);
});

Deno.test("a website plan linked to it gives the plan at sign-in, and takes it away when the website plan changes", async () => {
  const link = async (b: Record<string, unknown>) => (await call("POST", "/admin/custom-plans/link", owner.token, { code, ...b })).body.data;
  const taken = (await one("select bd_plan_id from plans where bd_plan_id is not null limit 1"))?.bd_plan_id;
  if (taken) assertEquals((await link({ bd_plan_id: taken, base_code: "att_plus" })).reason, "bd_plan_in_use", "a website plan that already gives a Dela AI plan is left alone");
  assertEquals((await link({ bd_plan_id: BD_PLAN, base_code: "fl_plus" })).reason, "bad_plan", "the Dela AI plan must be of the same side");
  assertEquals((await call("POST", "/admin/custom-plans/link", support.token, { code, bd_plan_id: BD_PLAN, base_code: "att_plus" })).status, 403);
  const l = await link({ bd_plan_id: BD_PLAN, base_code: "att_plus" });
  assertEquals([l.ok, Number(l.plan.bd_plan_id), l.plan.base_name], [true, BD_PLAN, "Attorney Plus"]);
  assertEquals((await one("select (dela_plan_for_bd($1)).code c", [BD_PLAN])).c, "att_plus");
  // A member whose website plan is the linked one
  const p = (await one("insert into people (bd_member_id, display_name, email) values ($1, 'Custom Linked', $2) returning id", [BD + 9, `cp${RUN}n9@test.invalid`])).id;
  const s = (await one("select dela_plan_sync_apply($1, $2) r", [p, BD_PLAN])).r;
  assertEquals([s.ok, s.to], [true, "att_plus"]);
  const sp = await one("select plan_code, plan_source, custom_plan, custom_source from side_profiles where person_id = $1 and side = 'attorney'", [p]);
  assertEquals(sp, { plan_code: "att_plus", plan_source: "bd", custom_plan: code, custom_source: "bd" });
  assertEquals((await one("select dela_plan_fee_bps($1, 'attorney') f", [p])).f, 300);
  // Their website plan changes to an ordinary one: the lower fee goes with it
  const std = (await one("select bd_plan_id from plans where side = 'attorney' and bd_plan_id is not null limit 1"))?.bd_plan_id;
  await pool.query("select dela_custom_plan_bd($1, $2)", [p, std ?? 1]);
  assertEquals((await one("select custom_plan from side_profiles where person_id = $1 and side = 'attorney'", [p])).custom_plan, null);
  assertEquals((await one("select dela_plan_fee_bps($1, 'attorney') f", [p])).f, 500);
  // A plan the owner gave by hand is not touched by the website plan
  await pool.query("select dela_custom_plan_bd($1, $2)", [att.id, std ?? 1]);
  assertEquals(await fee(att), 300);
  assertEquals((await link({ bd_plan_id: null })).plan.bd_plan_id, null, "the link can be removed");
  assertEquals((await one("select (dela_plan_for_bd($1)).code c", [BD_PLAN])).c, null);
});

Deno.test("taking it back and retiring it put the standard fee back; the record stays", async () => {
  const back = (await call("POST", "/admin/custom-plans/give", owner.token, { bd_member_id: att.bd, side: "attorney", code: null })).body.data;
  assertEquals([back.ok, back.taken, await fee(att)], [true, code, 500]);
  assertEquals((await call("POST", "/admin/custom-plans/give", owner.token, { bd_member_id: att.bd, side: "attorney", code: null })).body.data.reason, "not_found");
  await call("POST", "/admin/custom-plans/give", owner.token, { bd_member_id: att.bd, side: "attorney", code });
  await call("POST", "/admin/custom-plans/give", owner.token, { bd_member_id: att2.bd, side: "attorney", code });
  assertEquals([await fee(att), await fee(att2)], [300, 300]);
  assertEquals((await call("POST", "/admin/custom-plans/retire", support.token, { code })).status, 403);
  const r = (await call("POST", "/admin/custom-plans/retire", owner.token, { code })).body.data;
  assertEquals([r.ok, r.members, await fee(att), await fee(att2)], [true, 2, 500, 500]);
  const row = await one("select status, retired_at is not null gone, fee_bps from custom_plans where code = $1", [code]);
  assertEquals(row, { status: "retired", gone: true, fee_bps: 300 }, "kept for the record, with the fee it had");
  assertEquals((await call("POST", "/admin/custom-plans/give", owner.token, { bd_member_id: att.bd, side: "attorney", code })).body.data.reason, "not_approved", "a retired plan cannot be given");
  assertEquals(Number((await one("select count(*) n from decision_log where decision_id = $1", ["custom_plan:" + code])).n), 2);
  // The name is free again, and a draft is simply thrown away
  const d = (await call("POST", "/admin/custom-plans/create", owner.token, { side: "freelancer", name: NAME, fee_bps: 0 })).body.data;
  assertEquals([d.ok, d.plan.fee_bps], [true, 0], "0% is allowed");
  assertEquals((await call("POST", "/admin/custom-plans/retire", owner.token, { code: d.code })).body.data.discarded, true);
  assertEquals(Number((await one("select count(*) n from custom_plans where code = $1", [d.code])).n), 0);
});

Deno.test("the eight standard plans are untouched", async () => {
  const rows = (await pool.query("select pl.code, pv.fee_bps, dela_fee_standard(pl.side, pl.tier) charged from plans pl join plan_versions pv on pv.plan_code = pl.code and pv.status = 'approved'")).rows;
  assertEquals(rows.length, 8);
  for (const r of rows) assertEquals(r.fee_bps, r.charged, r.code);
  assertEquals((await one("select dela_admin_plan_draft($1, 'att_pro', $2::jsonb) r", [owner.id, JSON.stringify({ fee_bps: 300 })])).r.reason, "standard_fee", "a standard plan still cannot be given another fee");
});

Deno.test("teardown", async () => {
  await pool.query("update side_profiles set custom_plan = null, custom_source = null where custom_plan = $1", [code]);
  await pool.query("update staff_roles set revoked_at = now() where person_id in ($1, $2)", [owner.id, support.id]);
  await pool.end();
});
