// Step 6 API tests: agreements, signing, milestone payments through a Stripe stand-in, DELA's check, the attorney's review,
// payouts, refunds, disputes and chargebacks. Both sides, mistakes and misuse included. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/engagements_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { keyAllowed, stripeForm, stripeSignatureHeader, verifyStripeSignature, accountStatus, accountStatusV2, findCharge, findRefund, findReversal } from "./lib/payments/stripe.ts";
import { buildBody, feeLines, proposeMilestones, rubricFor, scoreFindings, termsText } from "./lib/engagements/agreement.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const LAWFECTA = "sk-lawfecta" + "E".repeat(40); // rules-ok: a made-up test key
const STRIPE_TEST = "sk_test_" + "x".repeat(24); // rules-ok: a made-up test key
const STRIPE_LIVE = "sk_live_" + "x".repeat(24); // rules-ok: a made-up test key
const WHSEC = "whsec_test_secret"; // rules-ok: a made-up test secret
const env: Record<string, string> = { OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", STRIPE_SECRET_KEY: STRIPE_TEST, STRIPE_WEBHOOK_SECRET: WHSEC };

// ---------- The Stripe stand-in: remembers idempotency keys like Stripe does ----------
const stripeCalls: Array<{ method: string; path: string; body: string; idem: string }> = [];
const stripeSeen = new Map<string, unknown>();
let decline = false;
let checkFindings: Record<string, string> = {};
let n = 0;
let timeoutNext = 0; // the next charges on a saved payment method go through at Stripe, but DELA gets no answer
const chargeByPayment = new Map<string, Record<string, unknown>>();
const atStripe: { transfers: Array<Record<string, any>>; refunds: Array<Record<string, any>>; reversals: Array<Record<string, any>> } = { transfers: [], refunds: [], reversals: [] };
function stripeAnswer(method: string, path: string, body: URLSearchParams): [number, unknown] {
  if (method === "POST" && path === "/payment_intents") {
    if (decline) return [402, { error: { message: "Your card was declined.", code: "card_declined" } }];
    const pi = { id: "pi_" + (++n), status: "succeeded", amount: Number(body.get("amount")), customer: body.get("customer"), payment_method: body.get("payment_method") };
    chargeByPayment.set(String(body.get("metadata[payment_id]")), pi);
    return [200, pi];
  }
  if (method === "GET" && path === "/payment_intents/search") {
    const hit = chargeByPayment.get((String(body.get("query") ?? "").match(/'([0-9a-f-]{36})'/) ?? [])[1] ?? "");
    return [200, { data: hit ? [hit] : [] }];
  }
  if (method === "GET" && path.startsWith("/payment_methods/")) return path.endsWith("pm_card_1") ? [200, { id: "pm_card_1", type: "card", card: { brand: "visa", last4: "4242", exp_year: 2031 } }] : [404, { error: { message: "No such payment method" } }];
  if (method === "POST" && path === "/checkout/sessions") return [200, { id: "cs_" + (++n), url: "https://checkout.stripe.test/c/" + n }];
  // Fix 2026-11-10 (Stacey's first Stripe run): Stripe refuses the v1 Accounts API for new Connect platforms, as the sandbox does
  if (method === "POST" && (path === "/accounts" || path === "/account_links")) return [400, { error: { message: "Stripe no longer recommends Accounts v1 for new Connect integrations. Create connected accounts with POST /v2/core/accounts instead." } }];
  if (method === "POST" && path === "/transfers") {
    const tr = { id: "tr_" + (++n), amount: Number(body.get("amount")), transfer_group: body.get("transfer_group"), metadata: { payout_id: body.get("metadata[payout_id]") } };
    atStripe.transfers.push(tr);
    return [200, tr];
  }
  if (method === "POST" && path === "/refunds") {
    const re = { id: "re_" + (++n), amount: Number(body.get("amount")), payment_intent: body.get("payment_intent"), status: "succeeded", metadata: { refund_id: body.get("metadata[refund_id]") } };
    atStripe.refunds.push(re);
    return [200, re];
  }
  // Stripe's own record of transfers and refunds (what DELA checks before sending one a second time)
  if (method === "GET" && path === "/transfers") return [200, { data: atStripe.transfers.filter((t) => t.transfer_group === body.get("transfer_group")) }];
  if (method === "GET" && path === "/refunds") return [200, { data: atStripe.refunds.filter((r) => r.payment_intent === body.get("payment_intent")) }];
  if (method === "GET" && /^\/transfers\/[^/]+\/reversals$/.test(path)) return [200, { data: atStripe.reversals.filter((r) => r.transfer === path.split("/")[2]) }];
  if (method === "GET" && path.startsWith("/payment_intents/")) return [200, { id: path.slice(17), status: "succeeded", amount: 0 }];
  // The account's own settings and balance, shown to the Lawfecta Team on the admin Payments page
  if (method === "GET" && path === "/account") return [200, { id: "acct_test", settings: { payouts: { schedule: { interval: "daily" } } } }];
  if (method === "GET" && path === "/balance") return [200, { available: [{ amount: -10500, currency: "usd" }], pending: [{ amount: 0, currency: "usd" }] }];
  return [404, { error: { message: "no such route" } }];
}
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://api.stripe.com/v2/core/")) {
    // Accounts v2: JSON bodies, a version header, the recipient configuration
    const u = new URL(url), path = u.pathname.slice(3), method = String(init.method ?? "GET"), headers = new Headers(init.headers);
    assert((headers.get("authorization") ?? "").startsWith("Bearer sk_test_") && (headers.get("stripe-version") ?? "") !== "", "a test key and a version on every v2 call");
    const body = method === "POST" ? JSON.parse(String(init.body)) : {};
    stripeCalls.push({ method, path: "v2:" + path, body: String(init.body ?? ""), idem: headers.get("idempotency-key") ?? "" });
    if (method === "POST" && path === "/core/accounts") {
      assert(body.configuration.recipient.capabilities.stripe_balance.stripe_transfers.requested === true && body.dashboard === "express" && body.identity.country === "us" && String(body.contact_email).includes("@"), "a recipient account with a contact email: " + String(init.body));
      return Response.json({ id: "acct_" + (++n) });
    }
    if (method === "POST" && path === "/core/account_links") {
      // Fix 2026-11-11: Stripe's sandbox refuses a "configurations" field on the link
      if ("configurations" in body.use_case.account_onboarding) return Response.json({ error: { message: "Some fields in the request were invalid: 'use_case.account_onboarding.configurations: Unknown field.'" } }, { status: 400 });
      assert(body.use_case.type === "account_onboarding" && String(body.use_case.account_onboarding.return_url).startsWith("https://"), String(init.body));
      return Response.json({ url: "https://connect.stripe.test/setup/" + body.account });
    }
    if (method === "GET" && path.startsWith("/core/accounts/")) {
      assert(u.search.includes("include=configuration.recipient"), "the capability status is asked for");
      return Response.json({ id: path.slice(15), configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { status: "active" } } } } }, requirements: { entries: [] } });
    }
    return Response.json({ error: { message: "no such route" } }, { status: 404 });
  }
  if (url.startsWith("https://api.stripe.com/v1")) {
    const u = new URL(url);
    const path = u.pathname.slice(3);
    const method = String(init.method ?? "GET");
    const headers = new Headers(init.headers);
    assert((headers.get("authorization") ?? "").startsWith("Bearer sk_test_"), "only a test key reaches Stripe");
    const idem = headers.get("idempotency-key") ?? "";
    stripeCalls.push({ method, path, body: String(init.body ?? u.search), idem });
    if (idem && stripeSeen.has(idem)) return Response.json(stripeSeen.get(idem));
    const [status, out] = stripeAnswer(method, path, new URLSearchParams(String(init.body ?? (method === "GET" ? u.search.slice(1) : ""))));
    if (idem && status === 200) stripeSeen.set(idem, out);
    if (timeoutNext > 0 && method === "POST" && path === "/payment_intents") { timeoutNext--; if (timeoutNext > 0) stripeSeen.delete(idem); throw new Error("The operation timed out"); }
    return Response.json(out, { status });
  }
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
    let out: unknown = {};
    if (system.includes("checking one milestone")) {
      const ids = [...user.matchAll(/^- ([a-z]\d+)/gm)].map((m) => m[1]);
      out = { findings: ids.map((id) => ({ id, met: checkFindings[id] ?? "yes", evidence: "See the statement" })) };
    } else if (body.response_format && system.includes("legal operations tool")) out = { client_info: false, kinds: [] };
    return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const storage: Storage = {
  signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.reject(new Error("missing")), remove: () => Promise.resolve(), put: () => Promise.resolve(),
};
// One database call can be made to fail once, to act out an outage in the middle of handling a Stripe event
let failOnce = "";
const deps: Deps = { rpc: (fn, args) => { if (fn === failOnce) { failOnce = ""; return Promise.reject(new Error("the database was not reachable")); } return rpc(fn, args); }, env: (k) => env[k] ?? "", fetch: fakeFetch, storage };

async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
async function hook(ev: Record<string, unknown>, sign = true) {
  const payload = JSON.stringify(ev);
  const res = await handle(new Request("http://localhost/functions/v1/api/stripe/webhook", {
    method: "POST", headers: { "content-type": "application/json", "stripe-signature": sign ? await stripeSignatureHeader(payload, WHSEC) : "t=1,v1=00" }, body: payload,
  }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
// A test that changes a setting reads it first and puts the same value back, never a typed number (AI review of step 153)
type Kept = Array<{ key: string; value: unknown }>;
const settingsNow = async (...keys: string[]): Promise<Kept> => (await pool.query("select key, value from settings where key = any($1)", [keys])).rows;
const settingsBack = async (rows: Kept) => { for (const r of rows) await pool.query("update settings set value = $2::jsonb where key = $1", [r.key, JSON.stringify(r.value)]); };
const paid = (id: string, pi: string, pm = "pm_card_1") => hook({ id: "evt_" + crypto.randomUUID(), type: "payment_intent.succeeded", livemode: false, data: { object: { id: pi, customer: "cus_1", payment_method: pm, metadata: { payment_id: id } } } });

const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name) values ($1, $2) returning id", [bd, "Eng " + k])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}

let att: M, fl: M, fl2: M, other: M, team: M;
let org = "", pb = "", ag = "", ag2 = "";
let ms: Array<Record<string, any>> = [];
async function hire(f: M, price: number, tag: string): Promise<string> {
  const gig = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id)
    values ($1, $2, $3, 1, $4, '{"task":"Prepare the filing packet","outcome":"A filing-ready packet"}', 30000, 200000, 'filled', now(), now() + interval '14 days', $5) returning id`, [org, att.id, pb, "Filing packet " + tag, "eg" + tag + RUN])).id;
  const prop = (await one(`insert into proposals (gig_id, freelancer_id, status, price_cents, included, excluded, schedule, days_to_deliver, sent_at)
    values ($1, $2, 'selected', $3, 'Petition draft; Exhibit list', 'Filing with the court', 'Draft in a week', 10, now()) returning id`, [gig, f.id, price])).id;
  return (await one("insert into agreements (gig_id, proposal_id, attorney_org, attorney_person, freelancer_person, total_cents) values ($1, $2, $3, $4, $5, $6) returning id", [gig, prop, org, att.id, f.id, price])).id;
}

Deno.test("helpers: Stripe form encoding, signatures, live keys, the rubric and the score", async () => {
  assertEquals(stripeForm({ a: 1, b: { c: "x y" }, d: ["p", "q"], e: "" }), "a=1&b%5Bc%5D=x%20y&d%5B0%5D=p&d%5B1%5D=q");
  assertEquals([keyAllowed(STRIPE_TEST, false), keyAllowed(STRIPE_LIVE, false), keyAllowed(STRIPE_LIVE, true), keyAllowed("", true), keyAllowed("pk_test_x", false)], [true, false, true, false, false]);
  const h = await stripeSignatureHeader("{}", WHSEC);
  assertEquals(await verifyStripeSignature("{}", h, WHSEC), true);
  assertEquals(await verifyStripeSignature("{ }", h, WHSEC), false, "a changed body fails");
  assertEquals(await verifyStripeSignature("{}", h, "other"), false);
  assertEquals(await verifyStripeSignature("{}", await stripeSignatureHeader("{}", WHSEC, Math.floor(Date.now() / 1000) - 3600), WHSEC), false, "old events are refused");
  assertEquals(accountStatus({ payouts_enabled: true, requirements: { currently_due: [] } }).status, "ready");
  assertEquals(accountStatus({ payouts_enabled: false, requirements: { currently_due: ["external_account"] } }), { status: "pending", requirements: ["external_account"] });
  const split = proposeMilestones({ proposal: { price_cents: 100001, days_to_deliver: 10 }, gig: { milestones: [{ title: "Draft", share_pct: 30 }, { title: "Final" }] } }, new Date("2026-11-05T12:00:00Z"));
  assertEquals(split.map((m) => m.amount_cents), [30000, 70001], "whole dollars, the remainder on the last");
  assertEquals(split.map((m) => m.due_date), ["2026-11-10", "2026-11-15"]);
  const rub = rubricFor(split[1], ["Petition draft", "Exhibit list"], ["Every exhibit is labeled"], true);
  assertEquals(rub.reduce((a, c) => a + c.weight, 0), 100);
  assertEquals(rub.filter((c) => c.required).map((c) => c.id), ["c1", "c2"]);
  const crit = [{ id: "a", text: "", weight: 8999, required: false }, { id: "b", text: "", weight: 1001, required: false }];
  assertEquals(scoreFindings(crit, { findings: [{ id: "a", met: "yes" }] }, 90).passed, false, "89.99 fails a 90 threshold");
  assertEquals(scoreFindings(crit, { findings: [{ id: "a", met: "yes" }] }, 90).score, 89.99);
  const req = [{ id: "c1", text: "", weight: 50, required: true }, { id: "q", text: "", weight: 50, required: false }];
  assertEquals(scoreFindings(req, { findings: [{ id: "c1", met: "unknown" }, { id: "q", met: "yes" }] }, 10).passed, false, "unknown never counts as met, and a required item must be met");
  assertEquals(scoreFindings(req, "nonsense", 0).findings.map((f) => f.met), ["unknown", "unknown"]);
  assert(termsText({ pass_score: 85 }).includes("score of 85 or more"));
  // Fee test report 2026-11-11: every placeholder is filled in (clause 6 names the dispute days twice), and the note to
  // a lawyer is gone from the terms (Stacey 2026-11-12)
  for (const timing of ["at_start", "with_each_milestone"]) {
    const terms = termsText({ dispute_days: 14 }, [], timing);
    assert(!terms.includes("{") && !terms.includes("["), "no unfilled placeholder and no bracketed note (" + timing + ")");
    assertEquals(terms.split("14 days").length - 1, 2, "clause 6 says 14 days twice (" + timing + ")");
  }
  const b = buildBody({ proposal: { price_cents: 50000 }, fees: { attorney_bps: 500, freelancer_bps: 500, floor_cents: 1000 } }) as any;
  assertEquals([b.fees.attorney_fee_cents, b.fees.freelancer_fee_cents, b.fees.attorney_pays_cents, b.fees.freelancer_receives_cents], [2500, 2500, 52500, 47500]);
  const small = buildBody({ proposal: { price_cents: 15000 }, fees: { attorney_bps: 500, freelancer_bps: 500, floor_cents: 1000 } }) as any;
  assertEquals([small.fees.attorney_fee_cents, small.fees.freelancer_fee_cents], [1000, 1000], "the floor per party");
});

Deno.test("setup", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key in ('flex_gigs', 'engagements', 'milestone_funding', 'milestone_check', 'engagement_export', 'ai_generation', 'worker', 'profiles')");
  await pool.query("update feature_switches set state = 'off' where key = 'live_payments'");
  await pool.query("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
  await pool.query("update feature_switches set state = 'everyone' where key = 'hide_last_names'");
  att = await member(1, "att_pro"); fl = await member(2, "fl_plus"); fl2 = await member(3, "fl_free"); other = await member(4, "fl_free"); team = await member(5, "att_free");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'finance'), ($1, 'reviewer')", [team.id]);
  await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Example Legal\"}', '{}', 100)", [att.id]);
  await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [att.id, "E" + att.bd]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [att.id]);
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  for (const f of [fl, fl2]) {
    await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"Fran\",\"last_name\":\"Lance\"}', '{}', 100, now())", [f.id]);
  }
  pb = (await one(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values ($1, 'Filing', 'approved', 1, 1, 100, 'e1', $2) returning id`, [org, att.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [pb, { title: "Filing", steps: [{ text: "Draft the petition" }], checks: ["Every exhibit is labeled"] }, att.id]);
  ag = await hire(fl, 100000, "a");
  ag2 = await hire(fl2, 40000, "b");
});

Deno.test("agreement: Dela AI drafts version 1 from the facts; only the two parties see it; fees from settings (5% each side on every plan)", async () => {
  const r = (await call("GET", "/agreements/get?id=" + ag, fl.token)).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assertEquals(r.current.version, 1);
  const body = r.current.body;
  assertEquals(body.milestones.map((m: any) => [m.title, m.amount_cents]), [["Draft", 50000], ["Final", 50000]]);
  assert(String(body.terms).startsWith("1. The parties.") && !String(body.terms).includes("DRAFT FOR"), "the fixed template, with no draft line (Stacey 2026-11-10)");
  assertEquals(body.parties.client.firm, "Example Legal");
  assertEquals(body.parties.freelancer.name, "Fran Lance");
  // Step 66: until both have signed, the attorney reads "Fran L." everywhere, the agreement's own text included
  const attView = (await call("GET", "/agreements/get?id=" + ag, att.token)).body;
  assertEquals(attView.current.body.parties.freelancer.name, "Fran L.", "the attorney sees the short name in an agreement not yet signed");
  assert(!JSON.stringify(attView).includes("Fran Lance"), "the full name is nowhere in the attorney's copy before signing");
  assertEquals((await one("select body->'parties'->'freelancer'->>'name' n from agreement_versions where agreement_id = $1 and version = 1", [ag])).n, "Fran Lance", "the stored agreement keeps the full legal name");
  assertEquals((await call("GET", "/engagements", att.token)).body.engagements.find((e: any) => e.id === ag).other_name, "Fran L.", "the engagements list too");
  assertEquals((await call("GET", "/freelancers/profile?person=" + fl.id, att.token)).body.name, "Fran L.", "and the profile page");
  assertEquals((await call("GET", "/freelancers/profile?person=" + fl.id, fl.token)).body.name, "Fran Lance", "the freelancer sees their own full name");
  assertEquals((await call("GET", "/freelancers/profile?person=" + fl.id, team.token)).body.name, "Fran Lance", "the Lawfecta Team sees full names");
  assertEquals([body.fees.attorney_bps, body.fees.freelancer_bps], [500, 500], "5% each side, whatever the plan (Stacey 2026-11-05)");
  assertEquals([body.fees.attorney_fee_cents, body.fees.freelancer_fee_cents], [5000, 5000]);
  assert(r.fee_lines.some((l: string) => l.includes("$50")));
  // What each side pays or receives, from the same fees (UX review E01)
  assertEquals(r.money_summary, ["You receive $950 in total, after your $50 platform fee.", "Each milestone is paid out after the client accepts it."]);
  assertEquals((await call("GET", "/agreements/get?id=" + ag, att.token)).body.money_summary, ["Your total: $1,050", "First payment: $550 (milestone 1 and the platform fee)", "Then $500 for milestone 2",
    "The next milestone is charged automatically after you accept the previous milestone."]);
  assertEquals(r.stripe_ready, true);
  // Launch review fix 19: the screens name Stripe's test card only while a test key is in use, never with real payments
  assertEquals(r.stripe_test, true, "a test key: the test-card note may show");
  const testKey = env.STRIPE_SECRET_KEY;
  env.STRIPE_SECRET_KEY = "sk_live_" + "x".repeat(24); // rules-ok: a made-up key for the test
  await pool.query("update feature_switches set state = 'everyone' where key = 'live_payments'");
  try {
    const liveView = (await call("GET", "/agreements/get?id=" + ag, att.token)).body;
    assertEquals([liveView.stripe_ready, liveView.stripe_test], [true, false], "real payments: no test-card note");
  } finally { env.STRIPE_SECRET_KEY = testKey; await pool.query("update feature_switches set state = 'off' where key = 'live_payments'"); }
  assert(body.rubric[0].criteria.some((c: any) => c.text.includes("Every exhibit is labeled")), "the playbook's quality checks are in the rubric");
  assertEquals((await call("GET", "/agreements/get?id=" + ag, att.token)).body.current.version, 1, "opening it twice makes one version");
  assertEquals((await call("GET", "/agreements/get?id=" + ag, other.token)).body.reason, "not_found", "another freelancer cannot see it");
  // A made-up id is refused everywhere (the party check is never empty)
  const fake = crypto.randomUUID();
  assertEquals((await call("GET", "/agreements/get?id=" + fake, att.token)).body.reason, "not_found");
  assertEquals((await call("POST", "/agreements/sign", att.token, { id: fake, version: 1, typed_name: "Ann", consent: true })).body.reason, "not_found");
  assertEquals((await call("POST", "/engagements/pay", att.token, { id: fake })).body.reason, "not_found");
  assertEquals((await call("POST", "/engagements/cancel", att.token, { id: fake, reason: "x" })).body.reason, "not_found");
  assertEquals((await call("POST", "/disputes/open", fl.token, { id: fake, reason: "x" })).body.reason, "not_found");
  assertEquals((await call("GET", "/engagements/export?id=" + fake, fl.token)).body.reason, "export_not_available");
  assertEquals((await call("GET", "/agreements/get?gig=" + r.agreement.gig_id, att.token)).body.agreement.id, ag, "found from the gig too");
  const list = (await call("GET", "/engagements", fl.token)).body;
  assertEquals(list.engagements.find((e: any) => e.id === ag).needs_me, "sign");
});

Deno.test("changes and signing: checked amounts, stale versions refused, both sign the same version, signatures never change", async () => {
  const base = { id: ag, base: 1, included: "Petition draft; Exhibit list", excluded: "Filing", schedule: "Two weeks" };
  const d = (k: number) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10);
  assertEquals((await call("POST", "/agreements/propose", fl.token, { ...base, milestones: [{ title: "Tiny", amount: "10", due_date: d(3) }, { title: "Rest", amount: "990", due_date: d(9) }] })).body.reason, "milestone_too_small");
  assertEquals((await call("POST", "/agreements/propose", fl.token, { ...base, milestones: Array.from({ length: 7 }, (_, i) => ({ title: "M" + i, amount: "150" })) })).body.reason, "milestone_count");
  assertEquals((await call("POST", "/agreements/propose", fl.token, { ...base, milestones: [{ title: "All", amount: "1000", due_date: d(200) }] })).body.reason, "too_long");
  assertEquals((await call("POST", "/agreements/propose", fl.token, { ...base, milestones: [{ title: "All", amount: "1000" }], note: "pay me on venmo instead" })).body.reason, "keep_on_lawfecta", "plans to pay off Lawfecta are refused");
  const three = [{ title: "Draft petition", amount: "300", due_date: d(4), deliverables: "Petition draft" }, { title: "Exhibits", amount: "300", due_date: d(7), deliverables: "Exhibit list" }, { title: "Final packet", amount: "400", due_date: d(10), deliverables: "The finished packet" }];
  const v2 = (await call("POST", "/agreements/propose", fl.token, { ...base, milestones: three, note: "Three steps" })).body;
  assertEquals([v2.ok, v2.version], [true, 2], JSON.stringify(v2));
  assertEquals((await call("POST", "/agreements/propose", att.token, { ...base, milestones: three })).body.reason, "changed_elsewhere", "a change based on an old version is refused");
  assertEquals((await call("POST", "/agreements/sign", att.token, { id: ag, version: 1, typed_name: "Ann Attorney", consent: true })).body.reason, "not_current_version");
  assertEquals((await call("POST", "/agreements/sign", att.token, { id: ag, version: 2, typed_name: "Ann Attorney", consent: false })).body.reason, "sign_needs_name_and_consent");
  assertEquals((await call("POST", "/agreements/sign", att.token, { id: ag, version: 2, typed_name: "Ann Attorney", consent: true })).body.reason, "firm_details_missing", "the firm's signatory, address and notice email come first");
  await pool.query("insert into firm_profiles (org_id, body) values ($1, $2) on conflict (org_id) do update set body = excluded.body", [org, { signatory_name: "Ann Attorney", billing_address: "1 Main St, Austin TX", service_email: "notices@example.com" }]);
  // Notices: "Needs your action" while the agreement waits on this person, an update once they signed (UX review N01)
  const agGig = (await one("select gig_id from agreements where id = $1", [ag])).gig_id;
  await pool.query("insert into notifications (person_id, side, kind, channel, title, link, dedupe_key) values ($1, 'attorney', 'engagement', 'in_app', 'Ready to sign', $2, $3)", [att.id, "/dela?tab=projects&gig=" + agGig + "&view=agreement", "n01-" + att.id]);
  const noticeFor = async () => ((await call("GET", "/notifications", att.token)).body.items as any[]).find((n) => n.dedupe_key === undefined && n.gig_id === agGig && n.title === "Ready to sign");
  assertEquals((await noticeFor())?.action, true, "the signature notice needs action before signing");
  assertEquals((await call("POST", "/agreements/sign", att.token, { id: ag, version: 2, typed_name: "Ann Attorney", consent: true })).body.both_signed, false);
  assertEquals((await noticeFor())?.action, false, "after signing it is only an update");
  assertEquals((await call("POST", "/agreements/sign", att.token, { id: ag, version: 2, typed_name: "Ann Attorney", consent: true })).body.both_signed, false, "signing twice adds nothing");
  assertEquals((await call("POST", "/engagements/pay", att.token, { id: ag })).body.reason, "not_signed", "no payment before both sign");
  const both = (await call("POST", "/agreements/sign", fl.token, { id: ag, version: 2, typed_name: "Fran Lance", consent: true })).body;
  assertEquals([both.both_signed, both.attorney_fee_cents, both.freelancer_fee_cents], [true, 5000, 5000]);
  const v = (await call("GET", "/agreements/get?id=" + ag, att.token)).body;
  ms = v.milestones;
  assertEquals(ms.map((m: any) => m.amount_cents), [30000, 30000, 40000]);
  assertEquals(ms.reduce((a: number, m: any) => a + m.freelancer_fee_cents, 0), 5000, "the freelancer fee is spread with nothing lost to rounding");
  assertEquals(v.agreement.status, "signed");
  assertEquals(v.signatures.length, 2);
  // Step 66: hired. The attorney now sees the full name, and only for the freelancer they hired
  assertEquals([v.current.body.parties.freelancer.name, v.signatures.find((x: any) => x.role === "freelancer").typed_name], ["Fran Lance", "Fran Lance"], "after both sign, the full name shows");
  assertEquals((await call("GET", "/engagements", att.token)).body.engagements.find((e: any) => e.id === ag).other_name, "Fran Lance");
  assertEquals((await call("GET", "/freelancers/profile?person=" + fl.id, att.token)).body.name, "Fran Lance");
  assertEquals((await call("GET", "/freelancers/profile?person=" + fl2.id, att.token)).body.name, "Fran L.", "a freelancer the attorney has not hired stays short");
  await pool.query("insert into people (bd_member_id, display_name) values (99661, 'Mary Jo  van der Berg'), (99662, 'Cher')");
  assertEquals((await pool.query("select dela_short_name(id) n from people where bd_member_id in (99661, 99662) order by bd_member_id")).rows.map((x: any) => x.n), ["Mary B.", "Cher"], "with no profile yet, the short name comes from the website name");
  let refused = false;
  try { await pool.query("update agreement_signatures set typed_name = 'Someone else' where agreement_id = $1", [ag]); } catch { refused = true; }
  assert(refused, "signatures are append-only");
});

Deno.test("paying: Checkout once for two clicks; Stripe's events are signed, handled once, and fund the milestone", async () => {
  env.STRIPE_SECRET_KEY = STRIPE_LIVE;
  assertEquals((await call("POST", "/engagements/pay", att.token, { id: ag })).body.reason, "payments_not_set_up", "a live key is refused while live payments are off");
  env.STRIPE_SECRET_KEY = STRIPE_TEST;
  assertEquals((await call("POST", "/engagements/pay", fl.token, { id: ag })).status, 403, "only the attorney pays");
  const [a, b] = [await call("POST", "/engagements/pay", att.token, { id: ag }), await call("POST", "/engagements/pay", att.token, { id: ag })];
  assertEquals(a.body.status, "requires_payment", JSON.stringify(a.body));
  assertEquals(a.body.url, b.body.url, "the same Checkout page both times");
  assertEquals(stripeCalls.filter((c) => c.path === "/checkout/sessions").length, 1, "one Checkout session");
  const sess = stripeCalls.find((c) => c.path === "/checkout/sessions")!;
  assert(sess.body.includes("unit_amount%5D=35000"), "milestone 1 and the attorney's platform fee together: " + sess.body);
  assert(sess.body.includes("setup_future_usage%5D=off_session"));
  const pay = await one("select id, amount_cents, fee_cents from payments where agreement_id = $1", [ag]);
  assertEquals([pay.amount_cents, pay.fee_cents], [35000, 5000]);
  assertEquals((await hook({ id: "evt_bad", type: "payment_intent.succeeded", data: { object: { metadata: { payment_id: pay.id } } } }, false)).status, 400, "an unsigned event is refused");
  assertEquals((await hook({ id: "evt_live", type: "payment_intent.succeeded", livemode: true, data: { object: { metadata: { payment_id: pay.id } } } })).status, 400, "a live event while live payments are off");
  assertEquals((await one("select status from payments where id = $1", [pay.id])).status, "requires_payment");
  const ev = { id: "evt_paid_1", type: "payment_intent.succeeded", livemode: false, data: { object: { id: "pi_first", customer: "cus_1", payment_method: "pm_card_1", metadata: { payment_id: pay.id } } } };
  assertEquals((await hook(ev)).body.ok, true);
  assertEquals((await hook(ev)).body.duplicate, true, "the same event twice is handled once");
  const led = await one("select sum(amount_cents) filter (where kind = 'charge') c, sum(amount_cents) filter (where kind = 'attorney_fee') f, sum(amount_cents) filter (where kind = 'held') h from ledger_entries where agreement_id = $1", [ag]);
  assertEquals([Number(led.c), Number(led.f), Number(led.h)], [35000, 5000, 30000]);
  const v = (await call("GET", "/agreements/get?id=" + ag, att.token)).body;
  assertEquals([v.agreement.status, v.milestones[0].status, v.agreement.saved_payment], ["active", "funded", true]);
  // Step 43: each payment says which milestone it paid, and the paying side can read the saved card's brand and last four
  assertEquals(v.payments.map((p: any) => [p.milestone_seq, p.status]), [[1, "succeeded"]], "the payment record names its milestone");
  const pm = (await call("GET", "/engagements/pay-method?id=" + ag, att.token)).body;
  assertEquals([pm.ok, pm.saved, pm.known, pm.kind, pm.brand, pm.last4], [true, true, true, "card", "visa", "4242"], JSON.stringify(pm));
  assertEquals(Object.keys(pm).sort(), ["brand", "kind", "known", "last4", "ok", "saved"], "nothing else about the card leaves the server");
  assertEquals((await call("GET", "/engagements/pay-method?id=" + ag, fl.token)).status, 403, "the freelancer cannot read the attorney's payment method");
  assertEquals((await call("POST", "/engagements/pay", att.token, { id: ag })).body.reason, "previous_not_accepted", "the next milestone waits for this one");
  let refused = false;
  try { await pool.query("delete from ledger_entries where agreement_id = $1", [ag]); } catch { refused = true; }
  assert(refused, "the ledger is append-only");
});

Deno.test("delivery: start, submit, Dela AI's check scores in code, a failed check can go to a person", async () => {
  const m1 = ms[0].id;
  assertEquals((await call("POST", "/milestones/start", other.token, { id: m1 })).body.reason, "not_found");
  assertEquals((await call("POST", "/milestones/start", fl.token, { id: m1 })).body.ok, true);
  assertEquals((await call("POST", "/milestones/submit", fl.token, { milestone_id: m1, statement: "Done", request_id: "s0" })).body.reason, "statement_needed");
  checkFindings = { c1: "no" };
  const failed = (await call("POST", "/milestones/submit", fl.token, { milestone_id: m1, statement: "I drafted the petition from the intake form. Nothing is open.", request_id: "s1" })).body;
  assertEquals([failed.ok, failed.status], [true, "failed"], JSON.stringify(failed));
  assert(failed.score < 90);
  assertEquals((await call("POST", "/milestones/submit", fl.token, { milestone_id: m1, statement: "I drafted the petition from the intake form. Nothing is open.", request_id: "s1" })).body.duplicate, true, "two clicks submit once");
  assertEquals((await one("select count(*)::int n from ai_usage where task = 'milestone_check' and source = 'lawfecta'")).n >= 1, true, "the check uses Lawfecta's key");
  assertEquals((await call("POST", "/milestones/human", fl.token, { id: failed.id })).body.ok, true);
  const admin = (await call("GET", "/admin/payments", team.token)).body.data;
  assert(admin.human_reviews.some((h: any) => h.id === failed.id));
  // Sandbox run 2026-11-12: the admin page is told Stripe's payout schedule and balance, so an automatic payout of held money is seen
  assertEquals([admin.stripe_account?.payout_interval, admin.stripe_account?.available_cents], ["daily", -10500]);
  assertEquals((await call("GET", "/admin/payments", fl.token)).status, 403);
  assertEquals((await call("POST", "/admin/submissions/decide", team.token, { id: failed.id, pass: true })).body.data.reason, "say_why");
  assertEquals((await call("POST", "/admin/submissions/decide", team.token, { id: failed.id, pass: true, note: "The petition is there; Dela AI missed it." })).body.data.ok, true);
  assertEquals((await one("select status from milestone_submissions where id = $1", [failed.id])).status, "with_attorney");
  ms[0].sub = failed.id;
});

Deno.test("review: changes need a note and stop at the included rounds; acceptance pays out once payouts are set up, and charges the next milestone", async () => {
  const sub = ms[0].sub;
  assertEquals((await call("POST", "/milestones/decide", att.token, { submission_id: sub, accept: false })).body.reason, "say_what_to_change");
  assertEquals((await call("POST", "/milestones/decide", fl.token, { submission_id: sub, accept: true })).status, 403);
  assertEquals((await call("POST", "/milestones/decide", att.token, { submission_id: sub, accept: false, note: "Please add the case caption." })).body.revisions_left, 1);
  checkFindings = {};
  let s = (await call("POST", "/milestones/submit", fl.token, { milestone_id: ms[0].id, statement: "Added the case caption as asked. Nothing is open.", request_id: "s2" })).body;
  assertEquals([s.status, s.score], ["with_attorney", 100], JSON.stringify(s));
  // Fix (AI review 0.9.1, tests 2): a delivery waiting for the attorney shows on their Home tile
  assertEquals((await call("GET", "/me", att.token)).body.me.home.pending_reviews, 1, "the attorney's Deliveries to review tile");
  // AI review 0.10.0 (tests 6): the list says a delivery waits for the attorney's review, and says it to the attorney only
  const needs = async (who: { token: string }) => (await call("GET", "/engagements", who.token)).body.engagements.find((e: any) => e.id === ag).needs_me;
  assertEquals([await needs(att), await needs(fl)], ["review", null], "review: the attorney only");
  assertEquals((await call("POST", "/milestones/decide", att.token, { submission_id: s.id, accept: false, note: "And the county." })).body.revisions_left, 0);
  s = (await call("POST", "/milestones/submit", fl.token, { milestone_id: ms[0].id, statement: "Added the county too. Nothing is open.", request_id: "s3" })).body;
  assertEquals((await call("POST", "/milestones/decide", att.token, { submission_id: s.id, accept: false, note: "One more thing." })).body.reason, "revisions_used_up", "more rounds need a change order");
  const acc = (await call("POST", "/milestones/decide", att.token, { submission_id: s.id, accept: true, note: "Looks good." })).body;
  assertEquals(acc.ok, true, JSON.stringify(acc));
  assertEquals(acc.next_payment?.status, "succeeded", "milestone 2 is charged with the saved payment method");
  const pi = stripeCalls.filter((c) => c.path === "/payment_intents");
  assertEquals(pi.length, 1);
  assert(pi[0].body.includes("off_session=true") && pi[0].body.includes("amount=30000"), "no second platform fee: " + pi[0].body);
  assertEquals((await call("POST", "/milestones/decide", att.token, { submission_id: s.id, accept: true })).body.duplicate, true);
  let po = await one("select status, held_reason, amount_cents from payouts where milestone_id = $1", [ms[0].id]);
  assertEquals([po.status, po.held_reason, po.amount_cents], ["held", "payout_account", 30000 - ms[0].freelancer_fee_cents], "held until the freelancer sets up payouts");
  assertEquals((await call("POST", "/payouts/setup", att.token, {})).status, 403);
  // Stripe needs a contact email on the account (the first sandbox run, 2026-11-10)
  await pool.query("update people set email = '' where id = $1", [fl.id]);
  assertEquals((await call("POST", "/payouts/setup", fl.token, {})).body.reason, "payout_email_missing");
  await pool.query("update people set email = 'fran.test@example.com' where id = $1", [fl.id]);
  const setup = (await call("POST", "/payouts/setup", fl.token, {})).body;
  assert(String(setup.url).startsWith("https://connect.stripe.test/setup/acct_"), JSON.stringify(setup));
  await call("POST", "/payouts/setup", fl.token, {});
  assertEquals(stripeCalls.filter((c) => c.path === "v2:/core/accounts" && c.method === "POST").length, 1, "one Stripe account per freelancer");
  const ref = (await call("GET", "/payouts/refresh", fl.token)).body;
  assertEquals(ref.account.status, "ready");
  po = await one("select status, provider_ref from payouts where milestone_id = $1", [ms[0].id]);
  assertEquals(po.status, "sent");
  await call("GET", "/payouts/refresh", fl.token);
  assertEquals(stripeCalls.filter((c) => c.path === "/transfers").length, 1, "a payout is sent once");
  assertEquals(Number((await one("select sum(amount_cents) s from ledger_entries where agreement_id = $1 and kind = 'transfer'", [ag])).s), -(30000 - ms[0].freelancer_fee_cents));
  const v = (await call("GET", "/agreements/get?id=" + ag, fl.token)).body;
  assertEquals([v.milestones[0].status, v.milestones[1].status, v.export], ["accepted", "funded", true]);
  assertEquals(v.payments, null, "the freelancer does not see the attorney's payments");
  const ex = (await call("GET", "/engagements/export?id=" + ag, fl.token)).body;
  assertEquals(ex.ok, true, "the engagement playbook export unlocks after the first accepted milestone");
  // Fix (AI review 0.9.0, payments 3): Home shows what was really paid out, not $0.00
  const home = (await call("GET", "/me", fl.token)).body.me.home;
  assertEquals([home.paid_out_cents, home.active_projects], [30000 - ms[0].freelancer_fee_cents, 1], "the freelancer's Home counts");
  assertEquals((await call("GET", "/me", att.token)).body.me.home.active_projects, 1, "the attorney's Home counts");
  // Step 37: the engagements list names each engagement's next milestone (the first one not accepted) for the Projects page
  const nextOf = async (who: { token: string }) => (await call("GET", "/engagements", who.token)).body.engagements.find((e: any) => e.id === ag);
  const firstOpen = await one("select seq, title, status, due_date from milestones where agreement_id = $1 and status not in ('accepted', 'canceled', 'refunded') order by seq limit 1", [ag]);
  const listed = await nextOf(att);
  assertEquals(listed.next ? [listed.next.seq, listed.next.title, listed.next.status] : null, firstOpen ? [firstOpen.seq, firstOpen.title, firstOpen.status] : null, "next is the first milestone that is not accepted");
  assertEquals((await nextOf(fl)).next?.seq ?? null, firstOpen?.seq ?? null, "the freelancer's list carries the same field");
  assert(typeof listed.milestones === "number" && "needs_me" in listed && "earned_cents" in listed, "the earlier fields are still there");
});

Deno.test("a declined card falls back to Stripe's Checkout page; the work waits", async () => {
  const m2 = ms[1].id;
  await call("POST", "/milestones/start", fl.token, { id: m2 });
  const s = (await call("POST", "/milestones/submit", fl.token, { milestone_id: m2, statement: "The exhibit list is done and labeled.", request_id: "m2a" })).body;
  decline = true;
  const acc = (await call("POST", "/milestones/decide", att.token, { submission_id: s.id, accept: true })).body;
  decline = false;
  assertEquals(acc.next_payment.status, "requires_payment", JSON.stringify(acc));
  assert(acc.next_payment.failed_first.includes("declined"));
  assert(String(acc.next_payment.url).startsWith("https://checkout.stripe.test/"));
  const m3 = await one("select status from milestones where id = $1", [ms[2].id]);
  assertEquals(m3.status, "awaiting_funding");
  // AI review 0.10.0 (tests 6): the next milestone waits for payment, said to the attorney only
  const needsPay = async (who: { token: string }) => (await call("GET", "/engagements", who.token)).body.engagements.find((e: any) => e.id === ag).needs_me;
  assertEquals([await needsPay(att), await needsPay(fl)], ["pay", null], "pay: the attorney only");
  const v = (await call("GET", "/agreements/get?id=" + ag, att.token)).body;
  assert(v.payments.some((p: any) => p.status === "failed" && p.failure.includes("declined")));
  const pay = await one("select id from payments where milestone_id = $1 and status = 'requires_payment'", [ms[2].id]);
  await paid(pay.id, "pi_third");
  assertEquals((await one("select status from milestones where id = $1", [ms[2].id])).status, "funded");
});

Deno.test("disputes: 14 days of notice first, then the team splits the held money; nobody is paid twice", async () => {
  const m3 = ms[2].id;
  assertEquals((await call("POST", "/disputes/open", att.token, { id: ag, milestone_id: m3, reason: "" })).body.reason, "say_why");
  const d = (await call("POST", "/disputes/open", att.token, { id: ag, milestone_id: m3, reason: "We disagree about what the final packet includes." })).body;
  assertEquals(d.ok, true, JSON.stringify(d));
  assertEquals((await call("POST", "/disputes/open", fl.token, { id: ag, milestone_id: m3, reason: "Also me" })).body.duplicate, true, "one open dispute at a time");
  assertEquals((await call("POST", "/engagements/cancel", att.token, { id: ag, reason: "Stop" })).body.reason, "in_dispute");
  const notice = await one("select extract(day from notice_ends_at - created_at)::int d from disputes where id = $1", [d.id]);
  assertEquals(notice.d, 14);
  assertEquals((await call("POST", "/admin/disputes/resolve", team.token, { id: d.id, release_cents: 20000, refund_cents: 20000, note: "Split" })).body.data.reason, "notice_not_over");
  await pool.query("update disputes set notice_ends_at = now() - interval '1 minute' where id = $1", [d.id]);
  await pool.query("select dela_engagement_tick($1)", [{ dispute_id: d.id, kind: "dispute_notice_end" }]);
  assertEquals((await one("select status from disputes where id = $1", [d.id])).status, "team_review");
  assertEquals((await call("POST", "/admin/disputes/resolve", team.token, { id: d.id, release_cents: 30000, refund_cents: 20000, note: "Split" })).body.data.reason, "split_must_equal");
  assertEquals((await call("POST", "/admin/disputes/resolve", team.token, { id: d.id, release_cents: 20000, refund_cents: 20000, note: "Half the packet was delivered." })).body.data.ok, true);
  assertEquals((await call("POST", "/admin/disputes/resolve", team.token, { id: d.id, release_cents: 20000, refund_cents: 20000, note: "Again" })).body.data.duplicate, true);
  const refund = stripeCalls.filter((c) => c.path === "/refunds");
  assertEquals(refund.length, 1);
  assert(refund[0].body.includes("payment_intent=pi_third") && refund[0].body.includes("amount=20000"));
  const po = await one("select status, amount_cents from payouts where idem_key = $1", ["payout:" + m3 + ":dispute"]);
  assertEquals(po.status, "sent");
  assertEquals((await one("select status from refunds where agreement_id = $1", [ag])).status, "succeeded");
});

Deno.test("canceling before work starts refunds everything, the attorney's fee included", async () => {
  await call("GET", "/agreements/get?id=" + ag2, att.token);
  await call("POST", "/agreements/sign", att.token, { id: ag2, version: 1, typed_name: "Ann Attorney", consent: true });
  assertEquals((await call("POST", "/agreements/sign", fl2.token, { id: ag2, version: 1, typed_name: "Fran Two", consent: true })).body.both_signed, true);
  const r = (await call("POST", "/engagements/pay", att.token, { id: ag2 })).body;
  assertEquals(r.status, "requires_payment", "a new agreement pays on Checkout");
  const pay = await one("select id, amount_cents, fee_cents from payments where agreement_id = $1", [ag2]);
  assertEquals([pay.amount_cents, pay.fee_cents], [20000 + 2000, 2000], "the first half and the 5% fee on the whole price");
  await paid(pay.id, "pi_cancel");
  assertEquals((await call("POST", "/engagements/cancel", other.token, { id: ag2, reason: "x" })).body.reason, "not_found");
  assertEquals((await call("POST", "/engagements/cancel", att.token, { id: ag2, reason: "" })).body.reason, "say_why");
  const c = (await call("POST", "/engagements/cancel", att.token, { id: ag2, reason: "The client settled." })).body;
  assertEquals([c.ok, c.refunds, c.fee_refunded], [true, 1, true], JSON.stringify(c));
  assertEquals((await call("POST", "/engagements/cancel", att.token, { id: ag2, reason: "Again" })).body.duplicate, true);
  const rf = stripeCalls.filter((x) => x.path === "/refunds" && x.body.includes("pi_cancel"));
  assertEquals(rf.length, 1);
  assert(rf[0].body.includes("amount=22000"), "the milestone and the fee: " + rf[0].body);
  assertEquals((await call("POST", "/agreements/propose", fl2.token, { id: ag2, milestones: [{ title: "A", amount: "300" }] })).body.reason, "agreement_closed");
});

Deno.test("chargebacks pause the engagement; a lost one puts the attorney on hold for review", async () => {
  const ev = (id: string, type: string, status = "") => hook({ id, type, livemode: false, data: { object: { id: "dp_1", payment_intent: "pi_first", amount: 35000, reason: "fraudulent", status } } });
  // The dispute test above settled this engagement's last open milestone, which now completes it (launch review fix 10).
  // A chargeback pauses work in progress, so this test puts the engagement back in progress first.
  assertEquals((await one("select status from agreements where id = $1", [ag])).status, "completed", "settling the last milestone completed the engagement");
  await pool.query("update agreements set status = 'active', completed_at = null where id = $1", [ag]);
  assertEquals((await ev("evt_cb1", "charge.dispute.created")).body.ok, true);
  assertEquals((await one("select status from agreements where id = $1", [ag])).status, "paused");
  assertEquals((await call("GET", "/admin/payments", team.token)).body.data.chargebacks.length >= 1, true);
  await ev("evt_cb2", "charge.dispute.closed", "lost");
  const h = await one("select rule from holds where scope_id = $1 and rule like '%chargeback%'", [att.id]);
  assertEquals(h.rule, "first_lost_chargeback");
  assertEquals((await call("POST", "/agreements/sign", att.token, { id: ag, version: 2, typed_name: "Ann", consent: true })).body.reason, "on_hold");
  await pool.query("delete from holds where scope_id = $1", [att.id]);
  // Fix (step 11 plan, 2026-11-08): a chargeback that is won or withdrawn lifts the pause, once no other chargeback on
  // the engagement is still open. Before, the engagement stayed paused for good.
  const ev2 = (id: string, type: string, status = "") => hook({ id, type, livemode: false, data: { object: { id: "dp_2", payment_intent: "pi_first", amount: 1000, reason: "general", status } } });
  await ev2("evt_cb3", "charge.dispute.created");
  assertEquals((await one("select status from agreements where id = $1", [ag])).status, "paused");
  await ev2("evt_cb4", "charge.dispute.closed", "won");
  assertEquals((await one("select status from agreements where id = $1", [ag])).status, "active", "a won chargeback lifts the pause");
});

// Fix 2026-11-11 (the sandbox run): before Stripe's setup page is filled in, Stripe calls the account "restricted" and lists
// what it needs in its own field names. DELA showed that as a paused account with "date, ip, day, month, year".
Deno.test("payout account status: needs details in plain words until Stripe's page is filled in; restricted only when Stripe blocks it", () => {
  const cap = (status: string) => ({ configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { status } } } } } });
  const before = accountStatusV2({ ...cap("restricted"), requirements: { entries: ["external_account", "identity.attestations.terms_of_service.account.date", "identity.attestations.terms_of_service.account.ip",
    "identity.individual.date_of_birth.day", "identity.individual.date_of_birth.month", "identity.individual.given_name", "identity.individual.surname", "identity.individual.id_numbers.us_ssn_last_4"]
    .map((description) => ({ description, awaiting_action_from: "user" })) } });
  assertEquals(before, { status: "pending", requirements: ["bank account", "agreeing to Stripe's terms", "date of birth", "name", "ID number"] });
  assertEquals(accountStatusV2({ ...cap("restricted"), requirements: { entries: [{ description: "identity.individual.documents", awaiting_action_from: "stripe" }] } }).status, "restricted");
  assertEquals(accountStatusV2({ ...cap("active"), requirements: { entries: [] } }), { status: "ready", requirements: [] });
});

// Launch review 2026-11-10, fix 4: a Stripe event was marked as seen before it was processed, so when processing failed,
// Stripe's retry was dropped as a duplicate and the event was lost for good
Deno.test("a Stripe event that fails half way is processed when Stripe sends it again; one that worked is not processed twice", async () => {
  const ev = (id: string, type: string, status = "") => hook({ id, type, livemode: false, data: { object: { id: "dp_lost", payment_intent: "pi_first", amount: 2000, reason: "general", status } } });
  failOnce = "dela_chargeback_event";
  const first = await ev("evt_lost1", "charge.dispute.created");
  assert(first.status >= 500, "Stripe is told the event failed, so it sends it again: " + first.status);
  assertEquals(Number((await one("select count(*) n from chargebacks where provider_ref = 'dp_lost'")).n), 0);
  const again = await ev("evt_lost1", "charge.dispute.created");
  assertEquals([again.status, again.body.ok, again.body.duplicate ?? false], [200, true, false], "the retry is processed");
  assertEquals(Number((await one("select count(*) n from chargebacks where provider_ref = 'dp_lost' and status = 'open'")).n), 1, "the chargeback is recorded");
  assertEquals((await ev("evt_lost1", "charge.dispute.created")).body.duplicate, true, "a third delivery of an event that worked is a duplicate");
  // Step 93 (audit 2026-11-25): the same chargeback told again under a new event number writes the ledger once
  await ev("evt_lost1b", "charge.dispute.created");
  assertEquals(Number((await one("select count(*) n from ledger_entries where kind = 'chargeback' and provider_ref = 'dp_lost'")).n), 1, "one ledger line for one chargeback");
  // Step 93: Stripe does not promise the order of its notices. A late "processing" never moves a finished payment back
  const paid = await one("select id from payments where provider_ref = 'pi_first' and status = 'succeeded'");
  assert(paid, "the first payment went through earlier in this file");
  await pool.query("select dela_payment_ref($1, '', '', 'processing')", [paid.id]);
  await pool.query("select dela_payment_result($1, 'processing', 'pi_first', '', '', '')", [paid.id]);
  assertEquals((await one("select status from payments where id = $1", [paid.id])).status, "succeeded", "a paid payment stays paid");
  const lost = await one("select id from payments where status = 'failed' limit 1");
  if (lost) {
    await pool.query("select dela_payment_result($1, 'processing', '', '', '', '')", [lost.id]);
    await pool.query("select dela_payment_ref($1, '', '', 'processing')", [lost.id]);
    assertEquals((await one("select status from payments where id = $1", [lost.id])).status, "failed", "a failed payment stays failed, so the attorney can pay again");
  }
  await ev("evt_lost2", "charge.dispute.closed", "won");
  assertEquals((await one("select status from agreements where id = $1", [ag])).status, "active", "left as it was found");
});

// Launch review 2026-11-10, fix 2: a charge that got no answer from Stripe was treated as failed and a second payment was
// made; when the first had gone through, the attorney paid twice and the milestone was held twice
Deno.test("no answer from Stripe never charges twice: the same charge is asked again, and a second paid charge is refunded in full", async () => {
  const dc = await hire(fl, 60000, "dc");
  await call("GET", "/agreements/get?id=" + dc, fl.token);
  await call("POST", "/agreements/sign", fl.token, { id: dc, version: 1, typed_name: "Fran Freelancer", consent: true });
  await call("POST", "/agreements/sign", att.token, { id: dc, version: 1, typed_name: "Ann Attorney", consent: true });
  // 1. The safety net. The first payment was written off as failed, the attorney paid again, then the first one succeeds late.
  await call("POST", "/engagements/pay", att.token, { id: dc });
  const p1 = (await one("select id, amount_cents from payments where agreement_id = $1", [dc]));
  await rpc("dela_payment_result", { p_payment: p1.id, p_status: "failed", p_ref: "", p_customer: "", p_method: "", p_failure: "timed out" });
  await call("POST", "/engagements/pay", att.token, { id: dc });
  const p2 = (await one("select id from payments where agreement_id = $1 and id <> $2", [dc, p1.id]));
  await paid(p2.id, "pi_dc_second");
  await paid(p1.id, "pi_dc_late");
  const rf = await one("select amount_cents, status from refunds where payment_id = $1", [p1.id]);
  assertEquals([rf?.amount_cents, rf?.status], [p1.amount_cents, "succeeded"], "the late first charge is refunded in full, at once");
  assertEquals(Number((await one("select count(*) n from ledger_entries where agreement_id = $1 and kind = 'held'", [dc])).n), 1, "the milestone is held once");
  assertEquals(Number((await one("select count(*) n from ledger_entries where agreement_id = $1 and kind = 'attorney_fee'", [dc])).n), 1, "the platform fee is taken once");
  assert(stripeCalls.some((c) => c.path === "/refunds" && c.body.includes("pi_dc_late")), "Stripe is asked to refund the late charge");
  // 2. A timeout on the saved payment method: asked again with the same key, Stripe returns the first charge. One charge.
  const ms = (await pool.query("select id, seq from milestones where agreement_id = $1 order by seq", [dc])).rows;
  await pool.query("update milestones set status = 'accepted', accepted_at = now() where id = $1", [ms[0].id]);
  let before = stripeCalls.length;
  timeoutNext = 1;
  const r = (await call("POST", "/engagements/pay", att.token, { id: dc })).body;
  assertEquals([r.ok, r.status], [true, "succeeded"], JSON.stringify(r));
  const tries = stripeCalls.slice(before).filter((c) => c.path === "/payment_intents" && c.method === "POST");
  assertEquals([tries.length, new Set(tries.map((c) => c.idem)).size], [2, 1], "asked twice with one idempotency key");
  assertEquals(stripeCalls.slice(before).filter((c) => c.path === "/checkout/sessions").length, 0, "no second way to pay is offered");
  assertEquals(Number((await one("select count(*) n from payments where milestone_id = $1", [ms[1].id])).n), 1, "one payment for the milestone");
  // 3. Still no answer: the payment waits, nothing is marked failed, no new payment is made; Stripe's record settles it.
  const dd = await hire(fl, 60000, "dd");
  await call("GET", "/agreements/get?id=" + dd, fl.token);
  await call("POST", "/agreements/sign", fl.token, { id: dd, version: 1, typed_name: "Fran Freelancer", consent: true });
  await call("POST", "/agreements/sign", att.token, { id: dd, version: 1, typed_name: "Ann Attorney", consent: true });
  await pool.query("update agreements set provider_customer = 'cus_1', provider_payment_method = 'pm_card_1' where id = $1", [dd]);
  before = stripeCalls.length;
  timeoutNext = 2;
  const w = (await call("POST", "/engagements/pay", att.token, { id: dd })).body;
  assertEquals([w.ok, w.status], [true, "processing"], JSON.stringify(w));
  const wp = await one("select id, status from payments where agreement_id = $1", [dd]);
  assertEquals(wp.status, "processing", "being confirmed, not failed");
  assertEquals(Number((await one("select count(*) n from payments where agreement_id = $1", [dd])).n), 1, "no second payment");
  assertEquals(stripeCalls.slice(before).filter((c) => c.path === "/checkout/sessions").length, 0);
  await pool.query("update payments set updated_at = now() - interval '1 hour' where id = $1", [wp.id]);
  assert(((await rpc("dela_payments_unanswered", {})) as Array<{ id: string }>).some((x) => x.id === wp.id), "listed for the daily check");
  const found = await findCharge(fakeFetch, STRIPE_TEST, wp.id);
  assertEquals([found?.found, found?.status], [true, "succeeded"], "Stripe's own record says it went through");
  assertEquals((await findCharge(fakeFetch, STRIPE_TEST, crypto.randomUUID()))?.found, false, "and says so when it has no such charge");
});

// Launch review 2026-11-10, fix 3: a failed payout or refund is tried again a day later, after Stripe has forgotten the
// idempotency key. When the first try had in fact gone through, the money went out twice.
Deno.test("a payout or refund that is tried again is first looked up at Stripe: money that already went out is not sent twice", async () => {
  const m = await one("select id from milestones where agreement_id = $1 order by seq limit 1", [ag]);
  const po = (await one(`insert into payouts (milestone_id, agreement_id, person_id, amount_cents, fee_cents, status, held_reason, idem_key, retries, updated_at)
    values ($1, $2, $3, 1234, 0, 'failed', '', $4, 0, now() - interval '21 hours') returning id`, [m.id, ag, fl.id, "payout:lost:" + crypto.randomUUID()])).id;
  // Stripe did make the transfer the first time; DELA never got the answer, and Stripe no longer remembers the key
  atStripe.transfers.push({ id: "tr_lost_first", amount: 1234, transfer_group: "agreement_" + ag, metadata: { payout_id: po } });
  await rpc("dela_money_retry_failed", {});
  assertEquals((await one("select status, retries from payouts where id = $1", [po])).status, "pending", "the daily retry queues it again");
  const before = stripeCalls.length;
  await call("GET", "/payouts/refresh", fl.token);
  const after = await one("select status, provider_ref from payouts where id = $1", [po]);
  assertEquals([after.status, after.provider_ref], ["sent", "tr_lost_first"], "recorded with the transfer Stripe already has");
  assertEquals(stripeCalls.slice(before).filter((c) => c.method === "POST" && c.path === "/transfers" && c.body.includes("amount=1234")).length, 0, "no second transfer is made");
  // One that Stripe does not have is sent, once
  const po2 = (await one(`insert into payouts (milestone_id, agreement_id, person_id, amount_cents, fee_cents, status, held_reason, idem_key, retries)
    values ($1, $2, $3, 4321, 0, 'pending', '', $4, 1) returning id`, [m.id, ag, fl.id, "payout:new:" + crypto.randomUUID()])).id;
  await call("GET", "/payouts/refresh", fl.token);
  assertEquals((await one("select status from payouts where id = $1", [po2])).status, "sent");
  assertEquals(atStripe.transfers.filter((t) => t.metadata.payout_id === po2).length, 1, "sent once");
  // The same check for refunds
  atStripe.refunds.push({ id: "re_lost_first", amount: 500, payment_intent: "pi_lost", status: "succeeded", metadata: { refund_id: "r-1" } });
  assertEquals(await findRefund(fakeFetch, STRIPE_TEST, "pi_lost", "r-1"), "re_lost_first", "Stripe already has this refund");
  assertEquals(await findRefund(fakeFetch, STRIPE_TEST, "pi_lost", "r-2"), "", "and has no other for this payment");
  // And for taking money back from a transfer (an agency split already paid out)
  atStripe.reversals.push({ id: "trr_lost_first", transfer: "tr_split", amount: 700, metadata: { reversal_id: "v-1" } });
  assertEquals(await findReversal(fakeFetch, STRIPE_TEST, "tr_split", "v-1"), "trr_lost_first");
  assertEquals(await findReversal(fakeFetch, STRIPE_TEST, "tr_split", "v-2"), "");
  assertEquals(await findReversal(fakeFetch, STRIPE_TEST, "tr_other", "v-1"), "");
});

Deno.test("step 68: free until hired. A freelancer on Free subscribes before signing; nothing else is gated", async () => {
  const set = (k: string, v: string) => pool.query("update settings set value = to_jsonb($2::text) where key = $1", [k, v]);
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"Olga\",\"last_name\":\"Other\"}', '{}', 100, now()) on conflict do nothing", [other.id]);
  // The old rule is dormant since step 153. This test keeps it working as it was built: its agreement is from before
  // the Free plan's fee (the first day is set far ahead), so the fee in it does not move with the plan
  const were = await settingsNow("fee.freelancer_free_from", "fl.hire_min_tier", "fl.hire_gate_from");
  assertEquals(were.find((r) => r.key === "fl.hire_min_tier")?.value, "", "the rule is off as released (step 153)");
  try {
  await set("fee.freelancer_free_from", "2099-01-01");
  const fg = await hire(other, 60000, "gate");
  // With the setting empty the rule is off: nothing about it anywhere
  let v = (await call("GET", "/agreements/get?id=" + fg, other.token)).body;
  assertEquals([v.ok, v.hire_gate], [true, undefined], "off until the setting names a plan");
  assertEquals((await call("GET", "/me", other.token)).body.me.hire_gate, null);
  await set("fl.hire_min_tier", "plus");
  // The freelancer on Free: told what to do, shown the plans from Plus up with their prices, and cannot sign
  assertEquals((await call("GET", "/me", other.token)).body.me.hire_gate, { on: true, min_plan: "Freelancer Plus", needs_plan: true });
  assertEquals((await call("GET", "/me", fl.token)).body.me.hire_gate.needs_plan, false, "a freelancer on Plus is ready");
  assertEquals((await call("GET", "/me", att.token)).body.me.hire_gate, null, "attorneys have no such state");
  v = (await call("GET", "/agreements/get?id=" + fg, other.token)).body;
  assertEquals([v.hire_gate.needed, v.hire_gate.min_plan, v.hire_gate.plans.map((p: any) => p.tier), v.hire_gate.upgrade_url], [true, "Freelancer Plus", ["plus", "pro", "business"], "/account/upgrade"]);
  assert(v.hire_gate.plans.every((p: any) => Number.isInteger(p.monthly_cents) && p.monthly_cents > 0), "each plan carries its price in cents");
  assertEquals((await call("POST", "/agreements/sign", other.token, { id: fg, version: v.agreement.version, typed_name: "Olga Other", consent: true })).body.reason, "plan_needed");
  assertEquals((await one("select count(*)::int n from agreement_signatures where agreement_id = $1", [fg])).n, 0, "a refused signature leaves nothing behind");
  // The attorney sees only that they are waiting, may sign first, and cannot pay before both signed
  const av = (await call("GET", "/agreements/get?id=" + fg, att.token)).body;
  assertEquals([av.hire_gate.needed, av.hire_gate.waiting, av.hire_gate.plans], [true, true, undefined], "the attorney is not shown the freelancer's plan choices");
  assertEquals((await call("POST", "/agreements/sign", att.token, { id: fg, version: av.agreement.version, typed_name: "Ann Attorney", consent: true })).body.both_signed, false);
  assertEquals((await call("POST", "/engagements/pay", att.token, { id: fg })).body.reason, "not_signed", "the attorney is never charged before the freelancer has subscribed and signed");
  // Told once after being chosen
  assertEquals((await pool.query("select dela_hire_gate_notify($1) a, dela_hire_gate_notify($1) b", [fg])).rows[0].a, true);
  const note = await one("select count(*)::int n, min(body) body from notifications where person_id = $1 and title = 'Start your subscription to accept this job' and dedupe_key like '%:in_app'", [other.id]);
  assert(note.n === 1 && note.body.includes("free until you are hired") && note.body.includes("Freelancer Plus subscription or higher") && note.body.includes("not charged until you have both signed"), JSON.stringify(note));
  // An agreement started before the rule's first day is untouched
  await set("fl.hire_gate_from", "2099-01-01");
  assertEquals((await call("GET", "/agreements/get?id=" + fg, other.token)).body.hire_gate, undefined, "agreements started before the first day are not gated");
  await settingsBack(were.filter((r) => r.key === "fl.hire_gate_from"));
  // They subscribe on the website; DELA reads the new plan; the gate is gone and they sign
  await pool.query("update side_profiles set plan_code = 'fl_plus' where person_id = $1 and side = 'freelancer'", [other.id]);
  v = (await call("GET", "/agreements/get?id=" + fg, other.token)).body;
  assertEquals(v.hire_gate, undefined);
  assertEquals((await call("POST", "/agreements/sign", other.token, { id: fg, version: v.agreement.version, typed_name: "Olga Other", consent: true })).body.both_signed, true);
  // After signing, going back to Free stops nothing on this engagement
  await pool.query("update side_profiles set plan_code = 'fl_free' where person_id = $1 and side = 'freelancer'", [other.id]);
  v = (await call("GET", "/agreements/get?id=" + fg, other.token)).body;
  assertEquals([v.agreement.status, v.hire_gate], ["signed", undefined], "a signed engagement is never stopped by a lapsed plan");
  assertEquals((await pool.query("select (dela_hire_gate($1)->>'needed')::boolean n", [fg])).rows[0].n, false);
  } finally { await settingsBack(were); }
});

// Step 153 (Stacey 2026-12-24): "I want to remove that requirement and ... their transaction fee ... to be 7.5% instead
// of 5%. But if they're on a paid plan, then they're only paying 5%."
Deno.test("step 153: a freelancer on Free is hired with no subscription and pays the Free plan's fee; a paid plan pays the lower fee; a signed job keeps its fee", async () => {
  const set = (k: string, v: unknown) => pool.query("update settings set value = to_jsonb($2::" + (typeof v === "number" ? "int" : "text") + ") where key = $1", [k, v]);
  const plan = (m: M, code: string) => pool.query("update side_profiles set plan_code = $2 where person_id = $1 and side = 'freelancer'", [m.id, code]);
  const sign = (m: M, id: string, version: number, name: string) => call("POST", "/agreements/sign", m.token, { id, version, typed_name: name, consent: true });
  const d = (k: number) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10);
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"Olga\",\"last_name\":\"Other\"}', '{}', 100, now()) on conflict do nothing", [other.id]);
  const were = await settingsNow("fee.freelancer_free_from", "fee.freelancer_free_bps");
  const back = (k: string) => settingsBack(were.filter((r) => r.key === k));
  try {
  await set("fee.freelancer_free_from", "");
  await plan(other, "fl_free");
  // The numbers come from settings: Free 7.5%, paid 5%, and the Free plan shows its own fee
  assertEquals((await one("select dela_fee_free_bps() f, dela_fee_charged('freelancer') p, dela_fee_standard('freelancer', 'free') a, dela_fee_standard('freelancer', 'plus') b, dela_fee_standard('attorney', 'free') c")), { f: 750, p: 500, a: 750, b: 500, c: 500 });
  assertEquals((await pool.query("select plan_code, fee_bps from plan_versions where status = 'approved' and plan_code like 'fl_%' order by plan_code")).rows.map((r: any) => r.plan_code + ":" + r.fee_bps), ["fl_business:500", "fl_free:750", "fl_plus:500", "fl_pro:500"]);
  assertEquals((await pool.query("select plan_code, fee_bps from plan_versions where status = 'approved' and plan_code like 'att_%'")).rows.every((r: any) => r.fee_bps === 500), true, "every attorney plan stays at the client fee");
  // The Free plan never pays less than a paid plan, whatever the setting holds
  await set("fee.freelancer_free_bps", 300);
  assertEquals((await one("select dela_fee_free_bps() f")).f, 500);
  await back("fee.freelancer_free_bps");
  // What each freelancer is told on their own pages
  const meFree = (await call("GET", "/me", other.token)).body.me;
  assertEquals([meFree.hire_gate, meFree.fl_fee.bps, meFree.fl_fee.paid_bps, meFree.fl_fee.on_free, meFree.fl_fee.min_plan], [null, 750, 500, true, "Freelancer Plus"]);
  const mePaid = (await call("GET", "/me", fl.token)).body.me;
  assertEquals([mePaid.fl_fee.bps, mePaid.fl_fee.on_free], [500, false]);
  assertEquals((await call("GET", "/me", att.token)).body.me.fl_fee, null, "attorneys have no freelancer fee");

  // A. On Free: no subscription asked, the higher fee written in the agreement and said in dollars before signing
  const a1 = await hire(other, 80000, "fee-a");
  let v = (await call("GET", "/agreements/get?id=" + a1, other.token)).body;
  assertEquals([v.ok, v.hire_gate, v.current.body.fees.freelancer_bps, v.current.body.fees.freelancer_plan_bps, v.current.body.fees.freelancer_fee_cents, v.current.body.fees.freelancer_receives_cents], [true, undefined, 750, 750, 6000, 74000]);
  assertEquals([v.current.body.fees.attorney_bps, v.current.body.fees.attorney_fee_cents], [500, 4000], "the attorney's fee does not follow the freelancer's plan");
  assertEquals(v.fee_note, { bps: 750, paid_bps: 500, fee_cents: 6000, paid_fee_cents: 4000, to_bps: 750, to_fee_cents: 6000, monthly: false, can_update: false, must_update: false, attorney_signed: false, min_plan: "Freelancer Plus", upgrade_url: "/account/upgrade" });
  assertEquals((await call("POST", "/agreements/fee-update", other.token, { id: a1 })).body.reason, "fee_update_not_needed", "on Free there is nothing to lower");
  let av = (await call("GET", "/agreements/get?id=" + a1, att.token)).body;
  assertEquals([av.fee_note, av.hire_gate], [undefined, undefined], "the attorney is told nothing about the freelancer's plan");
  assertEquals((await sign(other, a1, 1, "Olga Other")).body.both_signed, false, "a freelancer on Free signs with no subscription");
  assertEquals((await sign(att, a1, 1, "Ann Attorney")).body.both_signed, true);
  assertEquals((await one("select freelancer_fee_cents f, attorney_fee_cents a, status from agreements where id = $1", [a1])), { f: 6000, a: 4000, status: "signed" });
  assertEquals((await one("select sum(freelancer_fee_cents)::int n from milestones where agreement_id = $1", [a1])).n, 6000, "the milestones carry the whole fee");
  // After signing, a paid plan does not lower this job's fee: the note is gone, the button refuses, a change order keeps the fee
  await plan(other, "fl_pro");
  v = (await call("GET", "/agreements/get?id=" + a1, other.token)).body;
  assertEquals(v.fee_note, undefined);
  assertEquals((await call("POST", "/agreements/fee-update", other.token, { id: a1 })).body.reason, "fee_update_not_needed");
  assertEquals((await one("select dela_agreement_fl_rate($1) r", [a1])).r, 750);
  const co = (await call("POST", "/agreements/propose", att.token, { id: a1, base: v.agreement.version, included: "Petition draft; Exhibit list", excluded: "Filing", schedule: "Two weeks",
    milestones: [{ title: "Draft", amount: "400", due_date: d(4), deliverables: "Draft" }, { title: "Final", amount: "600", due_date: d(9), deliverables: "Final" }], note: "More work" })).body;
  assertEquals(co.ok, true, JSON.stringify(co));
  v = (await call("GET", "/agreements/get?id=" + a1, other.token)).body;
  assertEquals([v.current.body.fees.freelancer_bps, v.current.body.fees.freelancer_fee_cents], [750, 7500], "a change order on a signed job keeps the signed fee");

  // B. A paid plan started before signing: the agreement is written again with the lower fee, once, by the freelancer only
  await plan(other, "fl_free");
  const a2 = await hire(other, 80000, "fee-b");
  v = (await call("GET", "/agreements/get?id=" + a2, other.token)).body;
  assertEquals([v.current.body.fees.freelancer_bps, v.fee_note.can_update], [750, false]);
  assertEquals((await sign(att, a2, 1, "Ann Attorney")).body.both_signed, false);
  await plan(other, "fl_plus");
  v = (await call("GET", "/agreements/get?id=" + a2, other.token)).body;
  assertEquals([v.fee_note.can_update, v.fee_note.must_update, v.fee_note.attorney_signed, v.fee_note.fee_cents, v.fee_note.to_bps, v.fee_note.to_fee_cents], [true, true, true, 6000, 500, 4000]);
  // The fee is fixed at the freelancer's signature from the plan held then: they cannot sign the out-of-date version
  assertEquals((await sign(other, a2, 1, "Olga Other")).body.reason, "fee_out_of_date");
  assertEquals((await one("select count(*)::int n from agreement_signatures where agreement_id = $1 and role = 'freelancer'", [a2])).n, 0, "the refused signature leaves nothing behind");
  assertEquals((await call("POST", "/agreements/fee-update", att.token, { id: a2 })).body.reason, "not_found", "only the freelancer can ask for it");
  assertEquals((await call("POST", "/agreements/fee-update", fl2.token, { id: a2 })).body.reason, "not_found", "another member cannot touch this agreement");
  assertEquals((await one("select version from agreements where id = $1", [a2])).version, 1);
  const up = (await call("POST", "/agreements/fee-update", other.token, { id: a2 })).body;
  assertEquals([up.ok, up.version], [true, 2], JSON.stringify(up));
  assertEquals((await call("POST", "/agreements/fee-update", other.token, { id: a2 })).body.reason, "fee_update_not_needed", "a second click changes nothing");
  v = (await call("GET", "/agreements/get?id=" + a2, other.token)).body;
  assertEquals([v.agreement.version, v.fee_note, v.current.body.fees.freelancer_bps, v.current.body.fees.freelancer_fee_cents, v.current.body.fees.freelancer_receives_cents, v.current.body.fees.attorney_fee_cents], [2, undefined, 500, 4000, 76000, 4000]);
  assertEquals((await sign(att, a2, 1, "Ann Attorney")).body.reason, "not_current_version", "the attorney's signature on the earlier version does not count for the new one");
  assertEquals((await sign(other, a2, 2, "Olga Other")).body.both_signed, false);
  assertEquals((await sign(att, a2, 2, "Ann Attorney")).body.both_signed, true);
  assertEquals((await one("select freelancer_fee_cents f from agreements where id = $1", [a2])).f, 4000);
  // Back on Free later: the signed job keeps the lower fee
  await plan(other, "fl_free");
  assertEquals((await one("select dela_agreement_fl_rate($1) r", [a2])).r, 500);

  // B2. Written on a paid plan, then back on Free before signing: no 5% on Free. They update, then sign at 7.5%
  await plan(other, "fl_plus");
  const a5 = await hire(other, 80000, "fee-e");
  v = (await call("GET", "/agreements/get?id=" + a5, other.token)).body;
  assertEquals([v.current.body.fees.freelancer_bps, v.fee_note], [500, undefined]);
  await plan(other, "fl_free");
  v = (await call("GET", "/agreements/get?id=" + a5, other.token)).body;
  assertEquals([v.fee_note.bps, v.fee_note.to_bps, v.fee_note.to_fee_cents, v.fee_note.can_update, v.fee_note.must_update], [500, 750, 6000, true, true]);
  assertEquals((await sign(other, a5, 1, "Olga Other")).body.reason, "fee_out_of_date", "an agreement written at 5% cannot be signed on Free");
  assertEquals((await sign(att, a5, 1, "Ann Attorney")).body.both_signed, false, "the attorney may sign first; it completes nothing");
  const up5 = (await call("POST", "/agreements/fee-update", other.token, { id: a5 })).body;
  assertEquals([up5.ok, up5.version], [true, 2], JSON.stringify(up5));
  v = (await call("GET", "/agreements/get?id=" + a5, other.token)).body;
  assertEquals([v.current.body.fees.freelancer_bps, v.current.body.fees.freelancer_fee_cents, v.fee_note.must_update, v.fee_note.can_update], [750, 6000, false, false]);
  assertEquals((await sign(other, a5, 2, "Olga Other")).body.both_signed, false);
  // B3. After their own signature the fee can still go down before the attorney signs, never up
  await plan(other, "fl_pro");
  v = (await call("GET", "/agreements/get?id=" + a5, other.token)).body;
  assertEquals([v.fee_note.can_update, v.fee_note.must_update, v.fee_note.to_bps], [true, false, 500]);
  const up6 = (await call("POST", "/agreements/fee-update", other.token, { id: a5 })).body;
  assertEquals([up6.ok, up6.version], [true, 3], JSON.stringify(up6));
  assertEquals((await sign(other, a5, 3, "Olga Other")).body.both_signed, false);
  await plan(other, "fl_free");
  assertEquals((await call("POST", "/agreements/fee-update", other.token, { id: a5 })).body.reason, "fee_update_not_needed", "signed at 5% by the freelancer: leaving the plan before the attorney signs does not raise it");
  assertEquals((await sign(att, a5, 3, "Ann Attorney")).body.both_signed, true);
  assertEquals((await one("select freelancer_fee_cents f from agreements where id = $1", [a5])).f, 4000);
  // B4. The update is checked again in the database, with the new version, under the lock a signature takes:
  // on a job both have signed it writes nothing, whatever the caller sends
  const stale = (await one("select dela_agreement_fee_version_add($1, 'freelancer', $2, '{\"fees\":{\"freelancer_bps\":500}}'::jsonb, 3) r", [other.id, a5])).r;
  assertEquals([stale.ok, stale.reason], [false, "fee_update_not_needed"]);
  assertEquals((await one("select dela_agreement_fee_version_add($1, 'attorney', $2, '{}'::jsonb, 1) r", [att.id, a1])).r.reason, "not_found", "never the attorney");
  assertEquals((await one("select version from agreements where id = $1", [a5])).version, 3);
  // An agreement past its signing day takes no fee update
  await plan(other, "fl_free");
  const a6 = await hire(other, 80000, "fee-f");
  await call("GET", "/agreements/get?id=" + a6, other.token);
  await plan(other, "fl_plus");
  await pool.query("update agreements set sign_by = now() - interval '1 hour' where id = $1", [a6]);
  assertEquals((await call("POST", "/agreements/fee-update", other.token, { id: a6 })).body.reason, "fee_update_not_needed");
  await pool.query("update agreements set status = 'canceled' where id = $1", [a6]);
  await plan(other, "fl_free");

  // C. An agreement started before the first day keeps the paid plans' fee, on Free too
  const a3 = await hire(other, 80000, "fee-c");
  await set("fee.freelancer_free_from", "2099-01-01");
  v = (await call("GET", "/agreements/get?id=" + a3, other.token)).body;
  assertEquals([v.current.body.fees.freelancer_bps, v.current.body.fees.freelancer_fee_cents, v.fee_note], [500, 4000, undefined]);
  await set("fee.freelancer_free_from", ""); // back to this test's own state; the value found is put back at the end

  // D. The smallest job allowed: both amounts stay above the minimum fee per side, and the note shows the difference
  const a4 = await hire(other, 25000, "fee-d");
  v = (await call("GET", "/agreements/get?id=" + a4, other.token)).body;
  assertEquals([v.current.body.fees.freelancer_bps, v.current.body.fees.freelancer_fee_cents, v.fee_note.fee_cents, v.fee_note.paid_fee_cents], [750, 1875, 1875, 1250]);

  // E. The guards: a plan version cannot show another fee than its plan charges, and the six-hour check is quiet
  const staff = team.id;
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'owner') on conflict do nothing", [staff]);
  try {
  assertEquals((await one("select dela_admin_plan_draft($1, 'fl_free', '{\"fee_bps\": 500}'::jsonb) r", [staff])).r.reason, "standard_fee");
  assertEquals((await one("select dela_admin_plan_draft($1, 'fl_plus', '{\"fee_bps\": 750}'::jsonb) r", [staff])).r.reason, "standard_fee");
  } finally { await pool.query("delete from staff_roles where person_id = $1 and role = 'owner'", [staff]); }
  assertEquals(JSON.stringify((await one("select dela_health_db() h")).h).includes("fees_mismatch"), false);
  // F. The rule that asked for a subscription is off
  assertEquals((await one("select value from settings where key = 'fl.hire_min_tier'")).value, "");
  } finally { await settingsBack(were); await plan(other, "fl_free"); }
});

Deno.test("every day: agreements not signed in time close and the attorney can choose again", async () => {
  const ag3 = await hire(other, 30000, "c");
  await call("GET", "/agreements/get?id=" + ag3, other.token);
  assertEquals(await pool.query("update agreements set sign_by = now() - interval '1 minute' where id = $1", [ag3]).then(() => true), true);
  assertEquals((await call("POST", "/agreements/sign", other.token, { id: ag3, version: 1, typed_name: "Other", consent: true })).body.reason, "sign_time_over");
  await pool.query("select dela_engagements_daily()");
  const a = await one("select a.status, a.cancel_reason, p.status ps from agreements a join proposals p on p.id = a.proposal_id where a.id = $1", [ag3]);
  assertEquals([a.status, a.cancel_reason, a.ps], ["canceled", "not_signed_in_time", "sent"]);
});

// Step 14 (docs/briefs/step-14-fee-with-each-milestone.md): the attorney's fee with each milestone payment
Deno.test("step 14: the fee rides on each milestone payment for new agreements; signed ones keep the fee at the start; refunds give back the matching share", async () => {
  const sw = (state: string) => pool.query("update feature_switches set state = $1 where key = 'fee_per_milestone'", [state]);
  const d = (k: number) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10);
  const signBoth = async (id: string, version: number) => {
    await call("POST", "/agreements/sign", att.token, { id, version, typed_name: "Ann Attorney", consent: true });
    return (await call("POST", "/agreements/sign", fl2.token, { id, version, typed_name: "Fran Two", consent: true })).body;
  };
  const payNext = async (id: string, pi: string) => {
    const r = (await call("POST", "/engagements/pay", att.token, { id })).body;
    assert(r.ok, JSON.stringify(r));
    const pay = await one("select id, amount_cents, fee_cents, status from payments where agreement_id = $1 order by created_at desc limit 1", [id]);
    if (pay.status !== "succeeded") await paid(pay.id, pi);
    return pay;
  };
  const fees = async (id: string) => (await pool.query("select attorney_fee_cents f from milestones where agreement_id = $1 and status <> 'canceled' order by seq", [id])).rows.map((x: any) => x.f);
  try {
    // An agreement signed while the switch is off keeps the fee at the start for its whole life
    const old = await hire(fl2, 30000, "s14old");
    await call("GET", "/agreements/get?id=" + old, att.token);
    assertEquals((await signBoth(old, 1)).both_signed, true);
    await sw("everyone");
    const oldPay = await payNext(old, "pi_s14_old");
    assertEquals([oldPay.amount_cents, oldPay.fee_cents], [16500, 1500], "signed before the change: $165 first");
    assertEquals((await one("select attorney_fee_timing t from agreements where id = $1", [old])).t, "at_start");
    assertEquals(await fees(old), [0, 0]);
    const oldView = (await call("GET", "/agreements/get?id=" + old, att.token)).body;
    assert(!JSON.stringify(oldView.fee_lines).includes("Lawfecta fee") && oldView.current.body.terms.includes("the Client's platform fee is kept"), "its text stays as signed");

    // A new agreement of $150 + $150: $157.50 each time
    const nw = await hire(fl2, 30000, "s14new");
    const v1 = (await call("GET", "/agreements/get?id=" + nw, att.token)).body;
    assertEquals(v1.current.body.fees.attorney_fee_timing, "with_each_milestone");
    assertEquals(v1.current.body.fees.milestone_fees, [{ seq: 1, attorney_fee_cents: 750 }, { seq: 2, attorney_fee_cents: 750 }]);
    assert(v1.current.body.terms.includes("is charged with each milestone payment") && v1.current.body.terms.includes("the same share of the Lawfecta fee paid on that milestone") && !v1.current.body.terms.includes("platform fee is kept"), "the terms say how the fee is charged and refunded");
    assert(v1.fee_lines.includes("Milestone 1 payment: Milestone $150.00, Lawfecta fee $7.50, Total $157.50"), JSON.stringify(v1.fee_lines));
    assert(v1.money_summary.includes("Payment 2: Milestone $150.00, Lawfecta fee $7.50, Total $157.50") && v1.money_summary[0] === "Your total: $315.00", JSON.stringify(v1.money_summary));
    const both = await signBoth(nw, 1);
    assertEquals([both.both_signed, both.attorney_fee_cents], [true, 1500]);
    assertEquals(await fees(nw), [750, 750]);
    const asAtt = (await call("GET", "/agreements/get?id=" + nw, att.token)).body, asFl = (await call("GET", "/agreements/get?id=" + nw, fl2.token)).body;
    assertEquals([asAtt.agreement.attorney_fee_timing, asAtt.milestones[0].attorney_fee_cents, asFl.milestones[0].attorney_fee_cents ?? null], ["with_each_milestone", 750, null], "the freelancer does not see the client's fee");
    const before = stripeCalls.length;
    const p1 = await payNext(nw, "pi_s14_new1");
    assertEquals([p1.amount_cents, p1.fee_cents], [15750, 750]);
    assert(stripeCalls.slice(before).some((c) => c.path === "/checkout/sessions" && c.body.includes("unit_amount%5D=15750")), "Stripe is asked for $157.50");
    assertEquals(Number((await one("select sum(amount_cents) s from ledger_entries where agreement_id = $1 and kind = 'attorney_fee'", [nw])).s), 750);
    const receipt = await one("select body from notifications where person_id = $1 and title like 'Payment receipt: milestone 1:%s14new' order by created_at desc limit 1", [att.id]);
    assertEquals(receipt.body, "Milestone $150.00. Lawfecta fee $7.50. Total $157.50.");

    // A dispute that sends $100 of the $150 back: $5.00 of the fee goes back, Lawfecta keeps $2.50
    const m1 = asAtt.milestones[0].id;
    const dsp = (await call("POST", "/disputes/open", att.token, { id: nw, milestone_id: m1, reason: "Only a third of the draft was usable." })).body;
    assertEquals(dsp.ok, true, JSON.stringify(dsp));
    await pool.query("update disputes set notice_ends_at = now() - interval '1 minute' where id = $1", [dsp.id]);
    await pool.query("select dela_engagement_tick($1)", [{ dispute_id: dsp.id, kind: "dispute_notice_end" }]);
    const settled = (await call("POST", "/admin/disputes/resolve", team.token, { id: dsp.id, release_cents: 5000, refund_cents: 10000, note: "One third was delivered." })).body.data;
    assertEquals([settled.ok, settled.fee_refund_cents], [true, 500], JSON.stringify(settled));
    const rf = await one("select amount_cents, fee_cents, status from refunds where agreement_id = $1", [nw]);
    assertEquals([rf.amount_cents, rf.fee_cents, rf.status], [10500, 500, "succeeded"]);
    assert(stripeCalls.some((c) => c.path === "/refunds" && c.body.includes("pi_s14_new1") && c.body.includes("amount=10500")), "Stripe refunds $105.00");
    assertEquals(Number((await one("select sum(amount_cents) s from ledger_entries where agreement_id = $1 and kind = 'attorney_fee'", [nw])).s), 250, "fees charged minus fees refunded");
    assertEquals((await one("select body from notifications where person_id = $1 and title like 'Refund receipt:%s14new' order by created_at desc limit 1", [att.id])).body, "Milestone amount refunded $100.00. Lawfecta fee refunded $5.00. Total refunded $105.00.");
    assert((await call("GET", "/agreements/get?id=" + nw, att.token)).body.refunds.some((x: any) => x.amount_cents === 10500 && x.fee_cents === 500 && x.seq === 1));
    // Sandbox run 2026-11-12: after a dispute settles a milestone the next one is not charged by itself, so the attorney's
    // Home lists it to pay; and a payout Stripe refuses keeps Stripe's reason for the Lawfecta Team
    const attn = (await call("GET", "/me", att.token)).body.me.home.attention;
    assert(attn.some((x: any) => x.kind === "pay" && x.seq === 2 && x.first === false && String(x.gig_title).includes("s14new")), "Home asks the attorney to pay milestone 2: " + JSON.stringify(attn));
    // Home review 2026-11-17, item 8: the row says how much, and the day a charge failed once one did
    const ms2 = await one("select id, amount_cents from milestones where agreement_id = $1 and seq = 2", [nw]);
    const payRow = attn.find((x: any) => x.kind === "pay" && x.seq === 2 && String(x.gig_title).includes("s14new"));
    assertEquals([payRow.amount_cents, payRow.failed_at], [ms2.amount_cents, null], "the amount of milestone 2, and no failed charge yet");
    const failedPay = await one("insert into payments (agreement_id, milestone_id, kind, amount_cents, status, failure, idem_key) values ($1, $2, 'milestone', $3, 'failed', 'card_declined', $4) returning id, updated_at", [nw, ms2.id, ms2.amount_cents, "pay:failed-home:" + ms2.id]);
    const payRow2 = (await call("GET", "/me", att.token)).body.me.home.attention.find((x: any) => x.kind === "pay" && x.seq === 2 && String(x.gig_title).includes("s14new"));
    assertEquals(new Date(payRow2.failed_at).getTime(), new Date(failedPay.updated_at).getTime(), "the day the charge failed");
    await pool.query("update payments set status = 'canceled' where id = $1", [failedPay.id]);
    const po = await one("insert into payouts (milestone_id, agreement_id, person_id, amount_cents, idem_key) select milestone_id, agreement_id, person_id, 0, 'payout:reason-test' from payouts where agreement_id = $1 limit 1 returning id", [nw]);
    await pool.query("select dela_payout_result($1, 'failed', '', 'You have insufficient available funds in your Stripe account.')", [po.id]);
    assertEquals((await one("select status || ': ' || held_reason s from payouts where id = $1", [po.id])).s, "failed: You have insufficient available funds in your Stripe account.");
    await pool.query("select dela_payout_result($1, 'sent', 'tr_reason_test', '')", [po.id]);
    assertEquals((await one("select held_reason from payouts where id = $1", [po.id])).held_reason, "", "the reason clears when the payout goes through");

    // Three uneven milestones: the fees add up exactly to 5%, leftover cents on the last
    const three = await hire(fl2, 100100, "s14three");
    await call("GET", "/agreements/get?id=" + three, att.token);
    const base = { id: three, included: "Petition draft; Exhibit list", excluded: "Filing", schedule: "Two weeks" };
    const pv = (await call("POST", "/agreements/propose", att.token, { ...base, base: 1, milestones: [{ title: "One", amount: "333", due_date: d(3) }, { title: "Two", amount: "333", due_date: d(6) }, { title: "Three", amount: "335", due_date: d(9) }] })).body;
    assertEquals(pv.ok, true, JSON.stringify(pv));
    assertEquals((await signBoth(three, 2)).attorney_fee_cents, 5005);
    assertEquals(await fees(three), [1665, 1665, 1675]);
    const t1 = await payNext(three, "pi_s14_three1");
    assertEquals([t1.amount_cents, t1.fee_cents], [33300 + 1665, 1665]);

    // A change both sign: the paid milestone's fee stays, the rest of the new total fee is spread over the unpaid ones
    const cv = (await call("POST", "/agreements/propose", att.token, { ...base, base: 2, milestones: [{ title: "One", amount: "333", due_date: d(3) }, { title: "Two", amount: "500", due_date: d(6) }, { title: "Three", amount: "335", due_date: d(9) }] })).body;
    assertEquals(cv.ok, true, JSON.stringify(cv));
    const cbody = (await call("GET", "/agreements/get?id=" + three, att.token)).body.current.body;
    assertEquals(cbody.fees.milestone_fees.map((x: any) => x.attorney_fee_cents), [1665, 2500, 1675], "the agreement text shows the same fees the database will charge");
    assertEquals((await signBoth(three, 3)).attorney_fee_cents, 5840);
    assertEquals(await fees(three), [1665, 2500, 1675]);
    assertEquals((await one("select attorney_fee_timing t from agreements where id = $1", [three])).t, "with_each_milestone");

    // Canceled after work started: the paid milestone not yet submitted goes back with its whole fee
    await pool.query("update milestones set status = 'in_progress', started_at = now() where agreement_id = $1 and seq = 1", [three]);
    const c = (await call("POST", "/engagements/cancel", att.token, { id: three, reason: "The matter closed." })).body;
    assertEquals([c.ok, c.refunds, c.fee_refunded], [true, 1, true], JSON.stringify(c));
    const crf = await one("select amount_cents, fee_cents from refunds where agreement_id = $1", [three]);
    assertEquals([crf.amount_cents, crf.fee_cents], [33300 + 1665, 1665]);
    assertEquals(Number((await one("select sum(amount_cents) s from ledger_entries where agreement_id = $1 and kind = 'attorney_fee'", [three])).s), 0);

    // A small engagement pays the minimum fee once, spread over its milestones (the minimum is raised here to act it out)
    await pool.query("update settings set value = '2000' where key = 'fees.floor_cents_per_party'");
    const small = await hire(fl2, 30000, "s14small");
    await call("GET", "/agreements/get?id=" + small, att.token);
    const sv = (await call("POST", "/agreements/propose", att.token, { id: small, base: 1, included: "Petition draft", excluded: "Filing", schedule: "A week", milestones: [{ title: "One", amount: "200", due_date: d(3) }, { title: "Two", amount: "100", due_date: d(6) }] })).body;
    assertEquals(sv.ok, true, JSON.stringify(sv));
    assertEquals((await signBoth(small, 2)).attorney_fee_cents, 2000, "5% would be $15; the minimum here is $20, once");
    assertEquals(await fees(small), [1333, 667]);
    await pool.query("update settings set value = '1000' where key = 'fees.floor_cents_per_party'");

    // With the switch off again, a new agreement is written the old way
    await sw("off");
    const off = await hire(fl2, 30000, "s14off");
    const ov = (await call("GET", "/agreements/get?id=" + off, att.token)).body;
    assertEquals(ov.current.body.fees.attorney_fee_timing, undefined);
    assert(ov.fee_lines.some((l: string) => l.includes("charged once, with the first milestone")));
  } finally { await sw("off"); await pool.query("update settings set value = '1000' where key = 'fees.floor_cents_per_party'"); }
});

// Step 34: the Home summaries are the same sums as the money tables, for the member's own side only
Deno.test("Home: an attorney's spend and a freelancer's earnings are the recorded sums; pending is never received", async () => {
  const sp = (await call("GET", "/home/spend?period=year", att.token)).body;
  const paid = await one(`select coalesce(sum(p.amount_cents), 0)::int a, coalesce(sum(p.fee_cents), 0)::int f from payments p join agreements a on a.id = p.agreement_id
    where p.status = 'succeeded' and p.updated_at >= date_trunc('year', now()) and a.attorney_org = $1`, [org]);
  assertEquals([sp.ok, sp.period, sp.paid_cents, sp.fee_cents, sp.work_cents], [true, "year", paid.a, paid.f, paid.a - paid.f], JSON.stringify(sp));
  assert(sp.paid_cents > 0 && sp.fee_cents > 0 && sp.milestones_accepted > 0, "this suite paid and accepted milestones: " + JSON.stringify(sp));
  assertEquals(sp.freelancers_again <= sp.freelancers_hired, true);
  assertEquals((await call("GET", "/home/spend?period=nonsense", att.token)).body.period, "month", "an unknown period is the month");
  const ea = (await call("GET", "/home/earnings?period=year", fl.token)).body;
  const po = await one(`select coalesce(sum(amount_cents) filter (where status = 'sent' and updated_at >= date_trunc('year', now())), 0)::int sent,
      coalesce(sum(amount_cents) filter (where status in ('pending', 'held')), 0)::int pend, coalesce(sum(amount_cents) filter (where status = 'failed'), 0)::int failed
    from payouts where person_id = $1`, [fl.id]);
  assertEquals([ea.ok, ea.received_cents, ea.pending_cents, ea.failed_cents], [true, po.sent, po.pend, po.failed], JSON.stringify(ea));
  assertEquals(ea.months.length, 6, "six months, the newest last");
  assertEquals(ea.months[5].cents, (await one("select coalesce(sum(amount_cents), 0)::int s from payouts where person_id = $1 and status = 'sent' and date_trunc('month', updated_at) = date_trunc('month', now())", [fl.id])).s);
  // A payout that waits is counted as waiting, never as received
  const before = ea.received_cents;
  const mark = await one("update payouts set status = 'held', held_reason = 'payout_account' where id = (select id from payouts where person_id = $1 and status = 'sent' order by updated_at desc limit 1) returning id, amount_cents", [fl.id]);
  if (mark) {
    const held = (await call("GET", "/home/earnings?period=year", fl.token)).body;
    assertEquals([held.received_cents, held.pending_cents], [before - mark.amount_cents, po.pend + mark.amount_cents], "a held payout moves from received to waiting");
    await pool.query("update payouts set status = 'sent', held_reason = '' where id = $1", [mark.id]);
  }
  // Each summary is for its own side and its own member
  assertEquals((await call("GET", "/home/spend", fl.token)).status, 403);
  assertEquals((await call("GET", "/home/earnings", att.token)).status, 403);
  assertEquals((await call("GET", "/home/spend", "ds_madeup")).status, 401);
  const stranger = (await call("GET", "/home/earnings?period=year", other.token)).body;
  assertEquals([stranger.received_cents, stranger.pending_cents], [0, 0], "another freelancer sees none of it");
});

// Step 153, asked for by the AI review of the release: the Free plan's fee on monthly work. The fee each month is
// worked out from the agreement both signed (dela_monthly_units, dela_monthly_freelancer_fee_for read the body's
// freelancer_bps), so the plan held on signing day decides every later month.
Deno.test("step 153, monthly work: signed on Free keeps the Free plan's fee every month; a paid plan started before signing lowers it; a later plan change moves nothing", async () => {
  const set = (k: string, v: string) => pool.query("update settings set value = to_jsonb($2::text) where key = $1", [k, v]);
  const plan = (m: M, code: string) => pool.query("update side_profiles set plan_code = $2 where person_id = $1 and side = 'freelancer'", [m.id, code]);
  const sign = (m: M, id: string, version: number, name: string, more: Record<string, unknown> = {}) => call("POST", "/agreements/sign", m.token, { id, version, typed_name: name, consent: true, ...more });
  const view = async (m: M, id: string) => (await call("GET", "/agreements/get?id=" + id, m.token)).body;
  const TASKS = [{ task: "Intake calls and conflict checks", frequency: "weekly", quantity: 20, turnaround: "1 business day", exclusions: "Court filings" }];
  const PRICE = 100000;
  async function monthly(tag: string): Promise<string> {
    const gig = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, kind)
      values ($1, $2, $3, 1, $4, '{"task":"Intake support every month","outcome":"Every new client called"}', 30000, 200000, 'filled', now(), now() + interval '14 days', $5, 'monthly') returning id`, [org, att.id, pb, "Monthly intake " + tag, "egm" + tag + RUN])).id;
    const prop = (await one(`insert into proposals (gig_id, freelancer_id, status, price_cents, included, schedule, days_to_deliver, sent_at) values ($1, $2, 'selected', $3, 'Intake calls; conflict checks', 'Monthly', 30, now()) returning id`, [gig, other.id, PRICE])).id;
    return (await one("insert into agreements (gig_id, proposal_id, attorney_org, attorney_person, freelancer_person, total_cents) values ($1, $2, $3, $4, $5, $6) returning id", [gig, prop, org, att.id, other.id, PRICE])).id;
  }
  // The numbers are read from settings, never typed here
  const fee = await one("select dela_fee_free_bps() free, dela_fee_charged('freelancer') paid, dela_int_setting('fees.floor_cents_per_party', 0) floor");
  assert(fee.free > fee.paid && fee.paid >= 500, "the Free plan's fee is higher than a paid plan's, and no plan is below 5%: " + JSON.stringify(fee));
  const at = (bps: number) => Math.min(Math.max(Math.round(PRICE * bps / 10000), fee.floor), PRICE);
  const were = await settingsNow("fee.freelancer_free_from", "recurring.renewals_stopped");
  const switchWas = (await one("select state from feature_switches where key = 'recurring_engagements'")).state;
  const ownerWas = (await one("select count(*)::int n from staff_roles where person_id = $1 and role = 'owner' and revoked_at is null", [team.id])).n;
  try {
  await pool.query("update feature_switches set state = 'everyone' where key = 'recurring_engagements'");
  await pool.query("update settings set value = 'false' where key = 'recurring.renewals_stopped'");
  await set("fee.freelancer_free_from", "");
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"Olga\",\"last_name\":\"Other\"}', '{}', 100, now()) on conflict do nothing", [other.id]);
  await plan(other, "fl_free");

  // A. Written and signed on Free: the agreement holds the Free plan's fee, said for each month
  const mA = await monthly("a");
  let v = await view(other, mA);
  assertEquals([v.current.body.kind, v.current.body.fees.freelancer_bps, v.current.body.fees.freelancer_plan_bps, v.current.body.fees.freelancer_fee_cents, v.current.body.fees.attorney_bps], ["monthly", fee.free, fee.free, at(fee.free), (await one("select dela_fee_charged('attorney') c")).c]);
  assertEquals([v.fee_note.monthly, v.fee_note.bps, v.fee_note.fee_cents, v.fee_note.paid_bps, v.fee_note.paid_fee_cents, v.fee_note.can_update, v.fee_note.must_update], [true, fee.free, at(fee.free), fee.paid, at(fee.paid), false, false]);
  const tA = (await call("POST", "/monthly/terms", att.token, { id: mA, tasks: TASKS, unit_mode: "weekly" })).body;
  assert(tA.ok, JSON.stringify(tA));
  v = await view(other, mA);
  assertEquals([v.current.version, v.current.body.fees.freelancer_bps, v.current.body.monthly.tasks.length], [tA.version, fee.free, 1], "the monthly terms keep the Free plan's fee");
  assertEquals(v.money_summary, [`You receive $${((PRICE - at(fee.free)) / 100).toLocaleString("en-US")} each month, after your $${(at(fee.free) / 100).toLocaleString("en-US")} platform fee.`]);
  assertEquals((await sign(other, mA, tA.version, "Olga Other")).body.ok, true, "a freelancer on Free signs monthly work with no subscription");
  assertEquals((await sign(att, mA, tA.version, "Ann Attorney", { recurring_consent: true })).body.both_signed, true);
  const p1 = await one("select id, n, price_cents from monthly_periods where agreement_id = $1", [mA]);
  assertEquals([p1.n, p1.price_cents], [1, PRICE]);
  const feeOf = async (n: number) => (await one("select coalesce(sum(m.freelancer_fee_cents), 0)::int f, count(*)::int c from milestones m join monthly_periods p on p.id = m.period_id where p.agreement_id = $1 and p.n = $2", [mA, n]));
  assertEquals((await feeOf(1)).f, at(fee.free), "month 1's units carry the Free plan's fee between them");
  // Month 1 is paid
  const pay1 = (await call("POST", "/engagements/pay", att.token, { id: mA })).body;
  assertEquals(pay1.status, "requires_payment", JSON.stringify(pay1));
  const pm1 = await one("select id from payments where agreement_id = $1 and kind = 'period' order by created_at desc limit 1", [mA]);
  assert((await paid(pm1.id, "pi_mfee_" + RUN)).body.ok);
  assertEquals((await one("select status from monthly_periods where id = $1", [p1.id])).status, "paid");

  // After both signed, a paid plan changes nothing on this job: no note, no update, the same fee next month
  await plan(other, "fl_pro");
  v = await view(other, mA);
  assertEquals(v.fee_note, undefined);
  assertEquals((await call("POST", "/agreements/fee-update", other.token, { id: mA })).body.reason, "fee_update_not_needed");
  assertEquals((await one("select dela_agreement_fl_rate($1) r, dela_monthly_freelancer_fee_for($1, $2) f", [mA, PRICE])), { r: fee.free, f: at(fee.free) });
  assertEquals((await one("select version from agreements where id = $1", [mA])).version, tA.version, "nothing was written again");
  // Month 2 (the owner's "Run the renewal now"): drafted, charged with the saved card, and its units carry the signed fee
  if (!ownerWas) await pool.query("insert into staff_roles (person_id, role) values ($1, 'owner')", [team.id]);
  const before = stripeCalls.filter((c) => c.path === "/payment_intents").length;
  const run = (await call("POST", "/admin/monthly/run-now", team.token, { agreement_id: mA })).body;
  assertEquals(run.data?.run?.succeeded ?? run.run?.succeeded, 1, JSON.stringify(run));
  const charge = stripeCalls.filter((c) => c.path === "/payment_intents").slice(before);
  const p2 = await one("select id, status, price_cents, fee_cents from monthly_periods where agreement_id = $1 and n = 2", [mA]);
  assertEquals([charge.length, p2.status, p2.price_cents], [1, "paid", PRICE]);
  assert(charge[0].body.includes("amount=" + (PRICE + p2.fee_cents)), "the attorney is charged the price and their own fee, which does not follow the freelancer's plan: " + charge[0].body);
  assertEquals(p2.fee_cents, (await one("select dela_monthly_fee_for($1, $2) f", [mA, PRICE])).f);
  const u2 = await feeOf(2);
  assertEquals([u2.f, u2.c > 0], [at(fee.free), true], "month 2, after the freelancer started a paid plan: still the fee signed on Free");
  // A unit of month 2 is accepted: the payout takes the unit's share of the signed fee
  const unit = await one("select m.id, m.amount_cents, m.freelancer_fee_cents from milestones m where m.period_id = $1 order by m.seq limit 1", [p2.id]);
  await pool.query("update milestones set status = 'submitted' where id = $1", [unit.id]);
  const sub = (await one("insert into milestone_submissions (milestone_id, n, statement, status, request_id, submitted_by) values ($1, 1, 'Done and checked.', 'with_attorney', $2, $3) returning id", [unit.id, "mfee" + RUN, other.id])).id;
  const acc = (await call("POST", "/milestones/decide", att.token, { submission_id: sub, accept: true })).body;
  assertEquals(acc.ok, true, JSON.stringify(acc));
  const po = await one("select person_id, amount_cents, fee_cents from payouts where milestone_id = $1", [unit.id]);
  assertEquals([po.person_id, po.fee_cents, po.amount_cents], [other.id, unit.freelancer_fee_cents, unit.amount_cents - unit.freelancer_fee_cents], "the payout is the unit less its share of the signed fee");
  assert(unit.freelancer_fee_cents * 10000 > unit.amount_cents * fee.paid, "more than a paid plan's share of this unit: " + JSON.stringify(unit));

  // B. Written on Free, a paid plan started before signing: the update writes the paid plans' fee, and it stays
  await plan(other, "fl_free");
  const mB = await monthly("b");
  await view(other, mB);
  const tB = (await call("POST", "/monthly/terms", att.token, { id: mB, tasks: TASKS, unit_mode: "weekly" })).body;
  assert(tB.ok, JSON.stringify(tB));
  v = await view(other, mB);
  assertEquals([v.current.body.fees.freelancer_bps, v.fee_note.can_update], [fee.free, false]);
  await plan(other, "fl_plus");
  v = await view(other, mB);
  assertEquals([v.fee_note.monthly, v.fee_note.can_update, v.fee_note.must_update, v.fee_note.to_bps, v.fee_note.to_fee_cents], [true, true, true, fee.paid, at(fee.paid)]);
  assertEquals((await sign(other, mB, tB.version, "Olga Other")).body.reason, "fee_out_of_date");
  const up = (await call("POST", "/agreements/fee-update", other.token, { id: mB })).body;
  assertEquals([up.ok, up.version], [true, tB.version + 1], JSON.stringify(up));
  v = await view(other, mB);
  assertEquals([v.fee_note, v.current.body.kind, v.current.body.fees.freelancer_bps, v.current.body.fees.freelancer_fee_cents, v.current.body.fees.freelancer_receives_cents], [undefined, "monthly", fee.paid, at(fee.paid), PRICE - at(fee.paid)]);
  assertEquals(v.current.body.monthly.tasks.map((x: any) => [x.task, x.quantity]), [[TASKS[0].task, TASKS[0].quantity]], "the update keeps the monthly tasks as they were agreed");
  assertEquals((await sign(other, mB, up.version, "Olga Other")).body.ok, true);
  assertEquals((await sign(att, mB, up.version, "Ann Attorney", { recurring_consent: true })).body.both_signed, true);
  assertEquals((await one("select coalesce(sum(m.freelancer_fee_cents), 0)::int f from milestones m join monthly_periods p on p.id = m.period_id where p.agreement_id = $1 and p.n = 1", [mB])).f, at(fee.paid));
  // Back on Free after signing: this job keeps the lower fee, this month and the next
  await plan(other, "fl_free");
  assertEquals((await one("select dela_agreement_fl_rate($1) r, dela_monthly_freelancer_fee_for($1, $2) f", [mB, PRICE])), { r: fee.paid, f: at(fee.paid) });
  assertEquals((await call("POST", "/agreements/fee-update", other.token, { id: mB })).body.reason, "fee_update_not_needed");
  } finally {
    await settingsBack(were);
    await pool.query("update feature_switches set state = $1 where key = 'recurring_engagements'", [switchWas]);
    if (!ownerWas) await pool.query("delete from staff_roles where person_id = $1 and role = 'owner'", [team.id]);
    await plan(other, "fl_free");
  }
});

// Step 153, asked for by the AI review: a custom plan (made by the owner in the admin area, Plans, "Custom plans") held
// by a freelancer whose own plan is Free. dela_plan_fee_bps takes the lower of the custom plan's fee and the plan's fee.
Deno.test("step 153, a custom plan on a Free freelancer: the custom plan's own fee is the one written, not the Free plan's; taken back before signing, the Free plan's fee returns", async () => {
  const plan = (m: M, code: string) => pool.query("update side_profiles set plan_code = $2 where person_id = $1 and side = 'freelancer'", [m.id, code]);
  const sign = (m: M, id: string, version: number, name: string) => call("POST", "/agreements/sign", m.token, { id, version, typed_name: name, consent: true });
  const view = async (m: M, id: string) => (await call("GET", "/agreements/get?id=" + id, m.token)).body;
  const fee = await one("select dela_fee_free_bps() free, dela_fee_charged('freelancer') paid, dela_int_setting('fees.floor_cents_per_party', 0) floor");
  const PRICE = 80000, CUSTOM = fee.paid - 200; // a custom plan is only ever lower than the paid plans' fee (fee_not_lower)
  const at = (bps: number) => Math.min(Math.max(Math.round(PRICE * bps / 10000), fee.floor), PRICE);
  const were = await settingsNow("fee.freelancer_free_from");
  const ownerWas = (await one("select count(*)::int n from staff_roles where person_id = $1 and role = 'owner' and revoked_at is null", [team.id])).n;
  let code = "";
  try {
  await pool.query("update settings set value = '\"\"' where key = 'fee.freelancer_free_from'");
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"Olga\",\"last_name\":\"Other\"}', '{}', 100, now()) on conflict do nothing", [other.id]);
  await plan(other, "fl_free");
  if (!ownerWas) await pool.query("insert into staff_roles (person_id, role) values ($1, 'owner')", [team.id]);
  const admin = async (path: string, b: Record<string, unknown>) => (await call("POST", "/admin/custom-plans/" + path, team.token, b)).body.data;
  // A custom plan cannot sit between the paid plans' fee and the Free plan's fee: it is always below the paid plans' fee
  assertEquals((await admin("create", { side: "freelancer", name: "Partner freelancers " + RUN, fee_bps: fee.paid })).reason, "fee_not_lower");
  assertEquals((await admin("create", { side: "freelancer", name: "Partner freelancers " + RUN, fee_bps: fee.free - 50 })).reason, "fee_not_lower");
  const mk = await admin("create", { side: "freelancer", name: "Partner freelancers " + RUN, fee_bps: CUSTOM });
  assertEquals(mk.ok, true, JSON.stringify(mk));
  code = mk.code;
  assertEquals((await admin("approve", { code })).ok, true);
  assertEquals((await one("select dela_plan_fee_bps($1, 'freelancer') f, dela_side_tier($1, 'freelancer') t", [other.id])), { f: fee.free, t: "free" }, "approved, but not given yet: the Free plan's fee");
  assertEquals((await admin("give", { bd_member_id: other.bd, side: "freelancer", code })).ok, true);
  // Their plan is still Free, and the fee they are charged is the custom plan's
  assertEquals((await one("select dela_plan_fee_bps($1, 'freelancer') f, dela_side_tier($1, 'freelancer') t, dela_fee_standard('freelancer', dela_side_tier($1, 'freelancer')) s", [other.id])), { f: CUSTOM, t: "free", s: fee.free });
  const me = (await call("GET", "/me", other.token)).body.me.fl_fee;
  assertEquals([me.bps, me.on_free, me.free_bps, me.paid_bps], [CUSTOM, true, fee.free, fee.paid]);
  const c1 = await hire(other, PRICE, "fee-custom");
  let v = await view(other, c1);
  assertEquals([v.current.body.fees.freelancer_bps, v.current.body.fees.freelancer_plan_bps, v.current.body.fees.freelancer_fee_cents, v.current.body.fees.freelancer_receives_cents], [CUSTOM, CUSTOM, at(CUSTOM), PRICE - at(CUSTOM)]);
  assertEquals(v.fee_note, undefined, "no note about the Free plan's fee: this agreement is not written with it");
  assertEquals((await call("POST", "/agreements/fee-update", other.token, { id: c1 })).body.reason, "fee_update_not_needed");
  // A paid plan would not lower it further, and does not raise it either
  await plan(other, "fl_plus");
  assertEquals((await one("select dela_agreement_fl_rate($1) r", [c1])).r, CUSTOM);
  await plan(other, "fl_free");
  assertEquals((await sign(other, c1, 1, "Olga Other")).body.ok, true);
  assertEquals((await sign(att, c1, 1, "Ann Attorney")).body.both_signed, true);
  assertEquals((await one("select freelancer_fee_cents f from agreements where id = $1", [c1])).f, at(CUSTOM));
  // A second job, not signed yet, when the custom plan is taken back: the agreement must be written again at the Free plan's fee
  const c2 = await hire(other, PRICE, "fee-custom2");
  v = await view(other, c2);
  assertEquals(v.current.body.fees.freelancer_bps, CUSTOM);
  assertEquals((await admin("give", { bd_member_id: other.bd, side: "freelancer", code: null })).ok, true);
  v = await view(other, c2);
  assertEquals([v.fee_note.bps, v.fee_note.to_bps, v.fee_note.to_fee_cents, v.fee_note.can_update, v.fee_note.must_update], [CUSTOM, fee.free, at(fee.free), true, true]);
  assertEquals((await sign(other, c2, 1, "Olga Other")).body.reason, "fee_out_of_date", "an agreement written with the custom plan's fee cannot be signed once the plan is gone");
  const up = (await call("POST", "/agreements/fee-update", other.token, { id: c2 })).body;
  assertEquals([up.ok, up.version], [true, 2], JSON.stringify(up));
  v = await view(other, c2);
  assertEquals([v.current.body.fees.freelancer_bps, v.current.body.fees.freelancer_fee_cents], [fee.free, at(fee.free)]);
  // The job both signed keeps the fee it was signed with
  assertEquals((await one("select dela_agreement_fl_rate($1) r", [c1])).r, CUSTOM);
  await pool.query("update agreements set status = 'canceled' where id = $1", [c2]);
  } finally {
    await settingsBack(were);
    if (code) {
      await pool.query("update side_profiles set custom_plan = null, custom_source = null where custom_plan = $1", [code]);
      await pool.query("update custom_plans set status = 'retired', retired_at = now() where code = $1 and status = 'approved'", [code]);
      await pool.query("delete from custom_plans where code = $1 and status = 'draft'", [code]);
    }
    if (!ownerWas) await pool.query("delete from staff_roles where person_id = $1 and role = 'owner'", [team.id]);
    await plan(other, "fl_free");
  }
});

Deno.test("teardown", async () => { await pool.end(); });

Deno.test("fees: an agreement with no fee amounts reads \"-\", never \"$NaN\" (ChatGPT re-test 2026-11-05)", () => {
  const lines = feeLines({ milestones: [{ seq: 1, title: "Draft", amount_cents: 45000 }] });
  assertEquals(lines.length, 4);
  for (const l of lines) assert(!l.includes("NaN"), l);
  assert(lines[0].endsWith(": -"), lines[0]);
  assert(feeLines({ fees: { total_cents: 60000, attorney_fee_cents: 3000, freelancer_fee_cents: 3000, freelancer_receives_cents: 57000 } })[3].endsWith("$570"));
});
