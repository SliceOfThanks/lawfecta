// Shared set-up for the attack tests (supabase/functions/api/attack_fixes_test.ts): made-up members, a stand-in Stripe that
// records what it was asked to move, a stand-in AI that counts its calls, and signed Stripe events. Local database only.
// Test use only.
import { handle, type Deps } from "../../supabase/functions/api/app.ts";
import { sessionHash } from "../../supabase/functions/api/lib/crypto.ts";
import { stripeSignatureHeader } from "../../supabase/functions/api/lib/payments/stripe.ts";
import { pool, rpc } from "./pg_rpc.ts";
import { numberBlock } from "./test_numbers.ts";
export { pool, rpc, handle };
export const WHSEC = "whsec_test_secret";
export const env: Record<string, string> = { OPENAI_API_KEY: "sk-lawfecta" + "E".repeat(40), DELA_ORIGINS: "https://lawfecta.com", STRIPE_SECRET_KEY: "sk_test_" + "x".repeat(24), STRIPE_WEBHOOK_SECRET: WHSEC };
export const stripeCalls: Array<{ method: string; path: string; body: string; idem: string }> = [];
const stripeSeen = new Map<string, unknown>();
let n = 0;
export const atStripe: { transfers: any[]; refunds: any[]; checkouts: any[]; intents: any[] } = { transfers: [], refunds: [], checkouts: [], intents: [] };
export const knobs = { aiDelayMs: 0, aiCalls: 0 };
function stripeAnswer(method: string, path: string, body: URLSearchParams): [number, unknown] {
  if (method === "POST" && path === "/payment_intents") { const pi = { id: "pi_" + (++n), status: "succeeded", amount: Number(body.get("amount")), customer: body.get("customer"), payment_method: body.get("payment_method"), payment_id: body.get("metadata[payment_id]") }; atStripe.intents.push(pi); return [200, pi]; }
  if (method === "GET" && path === "/payment_intents/search") return [200, { data: [] }];
  if (method === "POST" && path === "/checkout/sessions") { const cs = { id: "cs_" + (++n), url: "https://checkout.stripe.test/c/" + n, amount: Number(body.get("line_items[0][price_data][unit_amount]")), payment_id: body.get("metadata[payment_id]"), success_url: body.get("success_url") }; atStripe.checkouts.push(cs); return [200, cs]; }
  if (method === "POST" && path === "/transfers") { const tr = { id: "tr_" + (++n), amount: Number(body.get("amount")), destination: body.get("destination"), transfer_group: body.get("transfer_group"), metadata: { payout_id: body.get("metadata[payout_id]") } }; atStripe.transfers.push(tr); return [200, tr]; }
  if (method === "POST" && path === "/refunds") { const re = { id: "re_" + (++n), amount: Number(body.get("amount")), payment_intent: body.get("payment_intent"), status: "succeeded", metadata: { refund_id: body.get("metadata[refund_id]") } }; atStripe.refunds.push(re); return [200, re]; }
  if (method === "GET" && path === "/transfers") return [200, { data: atStripe.transfers.filter((t) => t.transfer_group === body.get("transfer_group")) }];
  if (method === "GET" && path === "/refunds") return [200, { data: atStripe.refunds.filter((r) => r.payment_intent === body.get("payment_intent")) }];
  if (method === "GET" && path.startsWith("/payment_intents/")) return [200, { id: path.slice(17), status: "succeeded", amount: 0 }];
  return [404, { error: { message: "no such route " + path } }];
}
export const outside: string[] = [];
export const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://api.stripe.com/v2/core/")) {
    const u = new URL(url), path = u.pathname.slice(3), method = String(init.method ?? "GET");
    const body = method === "POST" ? JSON.parse(String(init.body)) : {};
    stripeCalls.push({ method, path: "v2:" + path, body: String(init.body ?? ""), idem: new Headers(init.headers).get("idempotency-key") ?? "" });
    if (method === "POST" && path === "/core/accounts") return Response.json({ id: "acct_" + (++n) });
    if (method === "POST" && path === "/core/account_links") return Response.json({ url: "https://connect.stripe.test/setup/" + body.account });
    if (method === "GET" && path.startsWith("/core/accounts/")) return Response.json({ id: path.slice(15), configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { status: "active" } } } } }, requirements: { entries: [] } });
    return Response.json({ error: { message: "no such route" } }, { status: 404 });
  }
  if (url.startsWith("https://api.stripe.com/v1")) {
    const u = new URL(url), path = u.pathname.slice(3), method = String(init.method ?? "GET"), headers = new Headers(init.headers);
    const idem = headers.get("idempotency-key") ?? "";
    stripeCalls.push({ method, path, body: String(init.body ?? u.search), idem });
    if (idem && stripeSeen.has(idem)) return Response.json(stripeSeen.get(idem));
    const [status, out] = stripeAnswer(method, path, new URLSearchParams(String(init.body ?? (method === "GET" ? u.search.slice(1) : ""))));
    if (idem && status === 200) stripeSeen.set(idem, out);
    return Response.json(out, { status });
  }
  if (url.endsWith("/chat/completions")) {
    knobs.aiCalls++;
    if (knobs.aiDelayMs) await new Promise((r) => setTimeout(r, knobs.aiDelayMs));
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
    let out: unknown = { text: "ok" };
    if (system.includes("checking one milestone")) { const ids = [...user.matchAll(/^- ([a-z]\d+)/gm)].map((m) => m[1]); out = { findings: ids.map((id) => ({ id, met: "yes", evidence: "See the statement" })) }; }
    else if (body.response_format && system.includes("legal operations tool")) out = { client_info: false, kinds: [] };
    return Response.json({ model: body.model, choices: [{ message: { content: typeof out === "string" ? out : JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  }
  outside.push(String(init.method ?? "GET") + " " + url);
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const storage = { signUpload: (p: string) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p: string, s: number) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.reject(new Error("missing")), remove: () => Promise.resolve(), put: (p: string, b: Uint8Array) => { blobs.set(p, b); return Promise.resolve(); } };
export const blobs = new Map<string, Uint8Array>();
export const deps: Deps = { rpc, env: (k) => env[k] ?? "", fetch: fakeFetch, storage: storage as any };
export async function call(method: string, path: string, session: string, body?: unknown, headers: Record<string, string> = {}) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method, headers: { origin: "https://lawfecta.com", ...(session ? { "x-dela-session": session } : {}), ...(body ? { "content-type": "application/json" } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined }), deps);
  const text = await res.text(); let j: any; try { j = JSON.parse(text); } catch { j = text; }
  return { status: res.status, body: j };
}
export async function rawPost(path: string, payload: string, headers: Record<string, string> = {}) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: payload }), deps);
  const text = await res.text(); let j: any; try { j = JSON.parse(text); } catch { j = text; }
  return { status: res.status, body: j };
}
export async function hook(ev: Record<string, unknown>, sigHeader?: string) {
  const payload = JSON.stringify(ev);
  return rawPost("/stripe/webhook", payload, { "stripe-signature": sigHeader ?? await stripeSignatureHeader(payload, WHSEC) });
}
export const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
export const all = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows;
export const BD = await numberBlock();
export const RUN = crypto.randomUUID().slice(0, 8);
export type M = { token: string; id: string; bd: number };
let k = 0;
export async function member(plan: string, name = "Atk"): Promise<M> {
  const bd = BD + (++k);
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name + " " + k, `atk-${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  return { token: await session(id, side), id, bd };
}
export async function session(id: string, side: string) {
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return token;
}
export async function baseSetup() {
  await pool.query("update feature_switches set state = 'everyone' where key in ('flex_gigs', 'engagements', 'milestone_funding', 'milestone_check', 'engagement_export', 'ai_generation', 'worker', 'profiles')");
  await pool.query("update feature_switches set state = 'off' where key = 'live_payments'");
  await pool.query("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
}
// An attorney with a verified firm, ready to sign and pay
export async function attorney(plan = "att_free"): Promise<M & { org: string; pb: string }> {
  const att = await member(plan, "Att");
  await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Example Legal\"}', '{}', 100)", [att.id]);
  await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [att.id, "E" + att.bd]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [att.id]);
  const org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  await pool.query("insert into firm_profiles (org_id, body) values ($1, $2) on conflict (org_id) do update set body = excluded.body", [org, { signatory_name: "Ann Attorney", billing_address: "1 Main St, Austin TX", service_email: "notices@example.com" }]);
  const pb = (await one(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values ($1, 'Filing', 'approved', 1, 1, 100, $3, $2) returning id`, [org, att.id, "p" + att.bd])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [pb, { title: "Filing", steps: [{ text: "Draft the petition" }], checks: ["Every exhibit is labeled"] }, att.id]);
  return { ...att, org, pb };
}
export async function freelancer(plan = "fl_free"): Promise<M> {
  const f = await member(plan, "Fl");
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"Fran\",\"last_name\":\"Lance\"}', '{}', 100, now())", [f.id]);
  return f;
}
export async function hire(att: M & { org: string; pb: string }, f: M, price: number): Promise<string> {
  const tag = crypto.randomUUID().slice(0, 8);
  const gig = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id)
    values ($1, $2, $3, 1, $4, '{"task":"Prepare the filing packet","outcome":"A filing-ready packet"}', 30000, 200000, 'filled', now(), now() + interval '14 days', $5) returning id`, [att.org, att.id, att.pb, "Filing packet " + tag, "eg" + tag])).id;
  const prop = (await one(`insert into proposals (gig_id, freelancer_id, status, price_cents, included, excluded, schedule, days_to_deliver, sent_at)
    values ($1, $2, 'selected', $3, 'Petition draft; Exhibit list', 'Filing with the court', 'Draft in a week', 10, now()) returning id`, [gig, f.id, price])).id;
  return (await one("insert into agreements (gig_id, proposal_id, attorney_org, attorney_person, freelancer_person, total_cents) values ($1, $2, $3, $4, $5, $6) returning id", [gig, prop, att.org, att.id, f.id, price])).id;
}
export const d = (kk: number) => new Date(Date.now() + kk * 86400000).toISOString().slice(0, 10);
export async function signBoth(att: M, fl: M, ag: string) {
  const v = (await call("GET", "/agreements/get?id=" + ag, att.token)).body;
  const ver = v.current.version;
  const a = (await call("POST", "/agreements/sign", att.token, { id: ag, version: ver, typed_name: "Ann Attorney", consent: true })).body;
  const b = (await call("POST", "/agreements/sign", fl.token, { id: ag, version: ver, typed_name: "Fran Lance", consent: true })).body;
  return { a, b, ver };
}
export const paidEvent = (payment: string, pi: string, extra: Record<string, unknown> = {}) => hook({ id: "evt_" + crypto.randomUUID(), type: "payment_intent.succeeded", livemode: false, data: { object: { id: pi, customer: "cus_1", payment_method: "", metadata: { payment_id: payment }, ...extra } } });
export function log(...a: unknown[]) { console.log("   >>", ...a.map((x) => typeof x === "string" ? x : JSON.stringify(x))); }
