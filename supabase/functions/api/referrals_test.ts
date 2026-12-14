// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/referrals_test.ts
// Step 103: Refer and earn through the real api. The website card's own sign in (a "refer" session that cannot open
// DELA), links, the public invite page, a claim and its refusals, the reward after the paid-plan wait, the DELA page
// with an app session, the emergency pause, the admin routes, and Partnero for affiliates with a stand-in Partnero.
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { b64url, hmacHex, sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { memberBlock } from "../../../tests/lib/bd_ids.ts";

const RUN = Date.now() % 100000;
const BD = await memberBlock(); // this file's own website member numbers (tests/lib/bd_ids.ts)
const BASE = BD;
const SECRET = "refer-shared-secret-0123456789abcdefghij";
const WORKER = "refer-worker-secret-0123456789abcdef0123";
const partneroCalls: Array<{ method: string; url: string; body: any; auth: string }> = [];
let partneroStatus = 201;
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://api.partnero.com/v1/")) {
    const headers = (init.headers ?? {}) as Record<string, string>;
    partneroCalls.push({ method: String(init.method), url, body: init.body ? JSON.parse(String(init.body)) : null, auth: headers.authorization });
    return Response.json({ data: {} }, { status: partneroStatus });
  }
  if (url.startsWith("https://api.brevo.com/")) return Response.json({ messageId: "m" }, { status: 201 });
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const deps: Deps = {
  rpc,
  env: (k) => ({ BD_SHARED_SECRET: SECRET, DELA_ORIGINS: "https://www.lawfecta.co", PARTNERO_API_KEY: "partnero-test-key", BREVO_API_KEY: "brevo-test" } as Record<string, string>)[k] ?? "",
  fetch: fakeFetch,
};
async function makePass(p: Record<string, unknown>) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { aud: "dela", sub: "", name: "Test", email: "t@test.invalid", jti: crypto.randomUUID(), iat: now, exp: now + 300, ...p };
  const body = b64url(new TextEncoder().encode(JSON.stringify(payload)));
  return body + "." + await hmacHex(SECRET, body);
}
async function call(method: string, path: string, body?: unknown, session = "", headers: Record<string, string> = {}) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method, headers: { origin: "https://www.lawfecta.co", ...headers,
    ...(session ? { "x-dela-session": session } : {}), ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json().catch(() => ({})) as Record<string, any> };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
const start = async (k: number, plan: string, extra: Record<string, unknown> = {}) =>
  (await call("POST", "/refer/start", { pass: await makePass({ uid: BASE + k, sub: plan, name: "Ref" + k + " Person", email: `ref${BASE + k}@test.invalid`, ...extra }) })).body;
const saved: Record<string, unknown> = {};
let savedPlans: Array<{ code: string; bd_plan_id: number | null }> = [];
let ownerSession = "";

Deno.test("setup", async () => {
  for (const k of ["referrals.partnero_sync", "access.mode", "emergency.pause"]) saved[k] = (await one("select value from settings where key = $1", [k])).value;
  saved.switch = (await one("select state from feature_switches where key = 'referrals'")).state;
  savedPlans = (await pool.query("select code, bd_plan_id from plans")).rows;
  await pool.query("update plans set bd_plan_id = null");
  await pool.query("update plans set bd_plan_id = x.bd from (values ('att_free',5),('att_plus',13),('att_pro',12),('att_business',14),('fl_free',3),('fl_plus',7),('fl_pro',8),('fl_business',9)) x(code, bd) where plans.code = x.code");
  await pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, 'Owner Ref', $2) returning id", [BASE + 9, `own${BASE}@test.invalid`])).id;
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'owner')", [id]);
  ownerSession = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, auth_version, expires_at) values ($1, $2, 1, now() + interval '1 hour')", [await sessionHash(ownerSession), id]);
});

Deno.test("refer and earn: website card, links, invite page, claim, reward", async () => {
  await pool.query("update feature_switches set state = 'off' where key = 'referrals'");
  assertEquals((await start(1, "3", { jn: ago(90) })).route, "off", "switch off: the card hides");
  assertEquals((await one("select count(*)::int n from people where bd_member_id = $1", [BASE + 1])).n, 0, "switch off: nothing about the member is stored");
  await pool.query("update feature_switches set state = 'everyone' where key = 'referrals'");
  assertEquals((await call("POST", "/refer/start", {})).body.route, "signed_out");
  assertEquals((await call("POST", "/refer/start", { pass: "junk.junk" })).body.reason, "bad_pass");
  const rita = await start(1, "3", { name: "Rita Referrer", jn: ago(90) });
  assertEquals(rita.route, "here");
  assert(rita.commit, "the card learns which code version to load");
  assertEquals(rita.data.name, "Rita");
  assertEquals(rita.data.can_claim, false, "an existing member cannot claim");
  const rs = rita.session;
  assertEquals((await call("GET", "/me", undefined, rs)).status, 401, "a refer session cannot open the Dela AI app");
  assertEquals((await call("GET", "/admin/overview", undefined, rs)).status, 401, "or the admin area");
  assertEquals((await call("POST", "/refer/sides", { sides: [] }, rs)).body.error, "pick_a_side", "refusals carry their reason");
  const sides = await call("POST", "/refer/sides", { sides: ["freelancer"] }, rs);
  assertEquals(sides.status, 200);
  const code = sides.body.data.codes[0].code as string;
  assert(code.startsWith("FL-") && sides.body.data.codes[0].link.endsWith("/invite?ref=" + code));

  const inv = (await call("GET", "/refer/code?c=" + code.toLowerCase())).body;
  assertEquals([inv.ok, inv.name, inv.side], [true, "Rita", "freelancer"]);
  assert(inv.commit && inv.signup_path === "/join", "the invite page learns the code version and the join page");
  assertEquals(inv.email, undefined, "no email on the public page");
  assertEquals((await call("GET", "/refer/code?c=FL-NOPE00")).body.reason, "unknown_code");

  const nina = await start(2, "3", { name: "Nina New", jn: ago(1) });
  assertEquals(nina.data.can_claim, true);
  const ns = nina.session;
  assertEquals((await call("POST", "/refer/claim", { code, side: "" }, ns)).body.error, "pick_a_side");
  assertEquals((await call("POST", "/refer/claim", { code, side: "freelancer" }, rs)).body.error, "too_late", "Rita cannot claim");
  assertEquals((await call("POST", "/refer/claim", { code: "FL-NOPE00", side: "attorney" }, ns)).body.error, "unknown_code");
  const claim = await call("POST", "/refer/claim", { code, side: "attorney", source: "link" }, ns);
  assertEquals(claim.body.ok, true);
  assertEquals(claim.body.data.mine.by, "Rita");
  assertEquals((await call("POST", "/refer/claim", { code, side: "attorney" }, ns)).body.error, "already_claimed");
  assertEquals((await call("GET", "/refer/me", undefined, rs)).body.data.made[0].status, "pending");

  // Paid (Attorney Pro, website plan 12) on two sign ins 30 days apart
  await start(2, "12");
  await pool.query("update referrals set first_paid_seen_at = now() - interval '31 days' where code = $1", [code]);
  await start(2, "12");
  const after = (await call("GET", "/refer/me", undefined, rs)).body.data;
  assertEquals(after.made[0].status, "qualified");
  assertEquals([after.credit.freelancer, after.credit.attorney], [2500, 0], "credit stays on the side of the link");

  await pool.query("update settings set value = jsonb_set(value, '{all}', 'true') where key = 'emergency.pause'");
  assertEquals((await call("GET", "/refer/me", undefined, rs)).status, 503, "an emergency pause stops the card");
  await pool.query("update settings set value = $1 where key = 'emergency.pause'", [JSON.stringify(saved["emergency.pause"])]);
  await pool.query("update feature_switches set state = 'off' where key = 'referrals'");
  assertEquals((await call("GET", "/refer/me", undefined, rs)).status, 401, "switching off ends refer sessions");
  await pool.query("update feature_switches set state = 'everyone' where key = 'referrals'");
});

Deno.test("refer and earn: the Dela AI page works with the member's own session", async () => {
  const id = (await one("select id from people where bd_member_id = $1", [BASE + 1])).id;
  const tok = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, auth_version, expires_at) values ($1, $2, (select auth_version from people where id = $2), now() + interval '1 hour')", [await sessionHash(tok), id]);
  await pool.query("update settings set value = '\"everyone\"' where key = 'access.mode'");
  assertEquals((await call("GET", "/refer/me", undefined, tok)).body.data.name, "Rita");
  await pool.query("update settings set value = $1 where key = 'access.mode'", [JSON.stringify(saved["access.mode"])]);
});

Deno.test("refer and earn: admin routes and Partnero for affiliates", async () => {
  const d = (await call("GET", "/admin/referrals", undefined, ownerSession)).body.data;
  assert(d.referrals.length >= 1 && d.ledger.length >= 2);
  const rid = d.referrals.find((r: any) => r.friend.bd_member_id === BASE + 2).id;
  assertEquals((await call("POST", "/admin/referrals/decide", { id: rid, action: "reverse", reason: "" }, ownerSession)).body.data.reason, "reason_needed");
  assertEquals((await call("POST", "/admin/referrals/decide", { id: rid, action: "reverse", reason: "Refund" }, ownerSession)).body.data.ok, true);
  const adj = { bd_member_id: BASE + 1, side: "freelancer", cents: 500, reason: "Goodwill", idem: "t-" + RUN };
  assertEquals((await call("POST", "/admin/referrals/adjust", adj, ownerSession)).body.data.balance_cents, 500);
  assertEquals((await call("POST", "/admin/referrals/adjust", adj, ownerSession)).body.data.repeat, true, "same correction applied once");
  assertEquals((await call("POST", "/admin/referrals/adjust", { ...adj, cents: "5.5", idem: "u-" + RUN }, ownerSession)).status, 400, "whole cents only");
  assertEquals((await call("POST", "/admin/referrals/block", { bd_member_id: BASE + 1, blocked: true, reason: "Test" }, ownerSession)).body.data.ok, true);
  assertEquals((await call("POST", "/admin/referrals/block", { bd_member_id: BASE + 1, blocked: false, reason: "Test" }, ownerSession)).body.data.ok, true);

  await pool.query("update settings set value = 'true' where key = 'referrals.partnero_sync'");
  const al = await start(3, "7", { jn: ago(1) });
  assertEquals((await call("POST", "/refer/claim", { affiliate_key: "blogger" + RUN }, al.session)).body.kind, "affiliate");
  await pool.query("update referrals set first_paid_seen_at = now() - interval '31 days' where affiliate_key = $1", ["blogger" + RUN]);
  await start(3, "7");
  const job = await one("select id from jobs where kind = 'partnero_sale' and payload->>'referral_id' = (select id::text from referrals where affiliate_key = $1)", ["blogger" + RUN]);
  assert(job, "the first payment is queued for Partnero");
  await pool.query("update jobs set run_at = now() + interval '1 day' where status in ('queued', 'delayed') and id <> $1", [job.id]);
  partneroStatus = 500;
  await call("POST", "/worker", undefined, "", { "x-dela-worker": WORKER });
  assertEquals(partneroCalls.length, 1);
  assertEquals((await one("select status from jobs where id = $1", [job.id])).status, "delayed", "Partnero down: the message waits and retries");
  partneroStatus = 201;
  await pool.query("update jobs set run_at = now() where id = $1", [job.id]);
  await call("POST", "/worker", undefined, "", { "x-dela-worker": WORKER });
  const sale = partneroCalls[1];
  assertEquals([sale.method, sale.url, sale.auth], ["POST", "https://api.partnero.com/v1/transactions", "Bearer partnero-test-key"]);
  const price = (await one("select monthly_cents from plan_versions where plan_code = 'fl_plus' and status = 'approved'")).monthly_cents;
  assertEquals([sale.body.customer.key, sale.body.partner.key, sale.body.amount], [`bd-${BASE + 3}`, "blogger" + RUN, price / 100]);
  assert(String(sale.body.key).startsWith("dela-ref-"));
  assertEquals((await one("select status from jobs where id = $1", [job.id])).status, "succeeded");
  const aff = (await call("GET", "/admin/referrals", undefined, ownerSession)).body.data.referrals.find((r: any) => r.affiliate_key === "blogger" + RUN);
  await call("POST", "/admin/referrals/decide", { id: aff.id, action: "reverse", reason: "Refund" }, ownerSession);
  await pool.query("update jobs set run_at = now() + interval '1 day' where status in ('queued', 'delayed') and kind <> 'partnero_refund'");
  await call("POST", "/worker", undefined, "", { "x-dela-worker": WORKER });
  assertEquals([partneroCalls[2].method, partneroCalls[2].url], ["DELETE", "https://api.partnero.com/v1/transactions/" + sale.body.key]);
});

Deno.test("teardown", async () => {
  for (const [k, v] of Object.entries(saved)) if (k !== "switch") await pool.query("update settings set value = $1 where key = $2", [JSON.stringify(v), k]);
  await pool.query("update feature_switches set state = $1 where key = 'referrals'", [saved.switch]);
  await pool.query("update plans set bd_plan_id = null");
  for (const p of savedPlans) if (p.bd_plan_id !== null) await pool.query("update plans set bd_plan_id = $1 where code = $2", [p.bd_plan_id, p.code]);
  await pool.end();
});
