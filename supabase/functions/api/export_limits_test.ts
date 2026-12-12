// Step 105: monthly playbook export limits for attorney plans (Stacey 2026-12-01: Plus 15, Pro 30, Business
// unlimited; Free 0 since step 123, Stacey 2026-12-12, before that 3). One export is one playbook in a month: the same
// playbook again that month, in any format, uses nothing.
// Counting waits for the setting exports.own_library_counts. Freelancer and agency numbers are unchanged.
//   deno test -A supabase/functions/api/export_limits_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";

const fakeFetch = (async () => new Response("{}", { status: 404 })) as typeof fetch;
const storage: Storage = {
  signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.reject(new Error("missing")), remove: () => Promise.resolve(), put: () => Promise.resolve(),
};
const deps: Deps = { rpc, env: (k) => ({ DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
type M = { token: string; id: string; org: string };
async function member(k: number, plan: string): Promise<M> {
  const bd = 9_450_000 + RUN * 10 + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Export " + k, `ex${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  const org = side === "attorney" ? (await one("select dela_side_org($1, 'attorney') o", [id])).o : "";
  return { token, id, org };
}
let n = 0;
async function playbook(who: M): Promise<string> {
  n++;
  const id = (await one(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by) values ($1, $2, 'draft', 1, 100, $3, $4) returning id`,
    [who.org, "Export test " + n, "ex" + RUN + "-" + n, who.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)",
    [id, { title: "Export test " + n, outcome: "Done", steps: [{ text: "Do the first thing", who: "paralegal" }] }, who.id]);
  return id;
}
const exp = async (who: M, pb: string, format = "md") =>
  (await rpc("dela_pb_export", { p_person: who.id, p_id: pb, p_format: format, p_request: crypto.randomUUID() })) as Record<string, any>;
const used = async (who: M) => Number((await one(
  "select coalesce(sum(used + reserved), 0) u from quota_usage where person_id = dela_quota_subject($1, 'attorney', 'att.exports') and feature_key = 'att.exports' and period_start = dela_period_start('month')", [who.id])).u);
const counting = (on: boolean) => pool.query("update settings set value = $1 where key = 'exports.own_library_counts'", [on ? "true" : "false"]);

let free: M, plus: M, biz: M;

Deno.test("setup: Free, Plus and Business attorneys, the Library on, counting on", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = 'playbook_library'");
  free = await member(1, "att_free"); biz = await member(2, "att_business"); plus = await member(3, "att_plus");
  await counting(true);
});

Deno.test("the plan numbers: Free 0, Plus 15, Pro 30, Business unlimited", async () => {
  const rows = (await pool.query(`select v.plan_code, pf.enabled, pf.quota_limit from plan_versions v join plan_features pf on pf.plan_version_id = v.id and pf.feature_key = 'att.exports'
    where v.status = 'approved' and v.plan_code like 'att_%' order by v.plan_code`)).rows;
  assertEquals(rows.map((r: any) => [r.plan_code, r.enabled, r.quota_limit]), [["att_business", true, null], ["att_free", true, 0], ["att_plus", true, 15], ["att_pro", true, 30]]);
  // One export line for attorneys: the shared freelancer and agency line is not on the attorney plans
  const old = await one(`select count(*)::int n from plan_versions v join plan_features pf on pf.plan_version_id = v.id and pf.feature_key = 'exports'
    where v.status = 'approved' and v.plan_code like 'att_%'`);
  assertEquals(old.n, 0, "attorney plans do not list the freelancer export line");
});

Deno.test("Free: 0 exports a month, so the first export is refused with limit 0 and the reset date, and uses nothing", async () => {
  const pbs = [await playbook(free), await playbook(free)];
  // Through the api: refused, says the limit (0) and when it resets
  const r = (await call("POST", "/playbooks/export", free.token, { id: pbs[0], format: "md", request_id: crypto.randomUUID() })).body;
  assertEquals([r.ok, r.reason, r.limit, r.feature], [false, "limit_reached", 0, "att.exports"], JSON.stringify(r));
  assert(/^\d{4}-\d{2}-01$/.test(String(r.resets_on)), "resets on the 1st: " + r.resets_on);
  // Asking again, in any format or for another document, is refused the same way: nothing was exported, so nothing repeats
  for (const f of ["docx", "pdf", "csv", "html"]) assertEquals([(await exp(free, pbs[0], f)).reason, (await exp(free, pbs[0], f)).limit], ["limit_reached", 0], "again in " + f);
  assertEquals((await exp(free, pbs[1])).reason, "limit_reached");
  assertEquals(await used(free), 0, "a refusal uses nothing");
  // What the page reads: the allowance is in the plan with a limit of 0, never "no cap"
  const me = (await call("GET", "/me", free.token)).body;
  const e = (me.me.entitlements as any[]).find((x) => x.key === "att.exports");
  assertEquals([e.enabled, e.limit, e.unlimited, e.remaining, e.counted], [true, 0, false, 0, true], JSON.stringify(e));
});

Deno.test("Plus: fifteen playbooks export, the sixteenth is refused with the reset date; a re-download stays free", async () => {
  const pbs: string[] = [];
  for (let i = 0; i < 16; i++) pbs.push(await playbook(plus));
  for (const pb of pbs.slice(0, 15)) assert((await exp(plus, pb)).ok);
  assertEquals(await used(plus), 15);
  // The same playbook again, in other formats: still free, even at the limit
  for (const f of ["docx", "pdf", "csv", "html"]) assertEquals((await exp(plus, pbs[0], f)).ok, true, "re-download in " + f);
  assertEquals(await used(plus), 15, "re-downloads use nothing");
  // A sixteenth playbook, through the api: refused, says how many and when it resets
  const r = (await call("POST", "/playbooks/export", plus.token, { id: pbs[15], format: "md", request_id: crypto.randomUUID() })).body;
  assertEquals([r.ok, r.reason, r.limit, r.feature], [false, "limit_reached", 15, "att.exports"], JSON.stringify(r));
  assert(/^\d{4}-\d{2}-01$/.test(String(r.resets_on)), "resets on the 1st: " + r.resets_on);
  assertEquals(await used(plus), 15);
});

Deno.test("Business: never stopped", async () => {
  for (let i = 0; i < 20; i++) assert((await exp(biz, await playbook(biz))).ok, "export " + (i + 1));
});

Deno.test("counting off: nobody is limited", async () => {
  await counting(false);
  const pb = await playbook(free);
  assert((await exp(free, pb)).ok, "a Free attorney exports while counting is off");
});

Deno.test("freelancer and agency allowance unchanged: Free off, Plus 2, Pro 5, Business 15", async () => {
  const rows = (await pool.query(`select v.plan_code, pf.enabled, pf.quota_limit from plan_versions v join plan_features pf on pf.plan_version_id = v.id and pf.feature_key = 'exports'
    where v.status = 'approved' and v.plan_code like 'fl_%' order by v.plan_code`)).rows;
  assertEquals(rows.map((r: any) => [r.plan_code, r.enabled, r.quota_limit]), [["fl_business", true, 15], ["fl_free", false, 0], ["fl_plus", true, 2], ["fl_pro", true, 5]]);
});

Deno.test("teardown: counting back off for the other tests", async () => {
  await counting(false);
  await pool.end();
});
