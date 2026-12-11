// End-to-end API tests: the real handler against a real local database (tools/dbtest.sh builds it first).
// Run: deno test -A supabase/functions/api/app_test.ts   (PGHOST, PGPORT, PGUSER as in tools/dbtest.sh)
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { b64url, hmacHex, sessionHash as sessionHashOf } from "./lib/crypto.ts";
import { verifyPass } from "./lib/pass.ts";
import { buildNotice, noticeLink } from "./lib/email.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";

const SECRET = "test-shared-secret-0123456789abcdefghij";
const WORKER = "test-worker-secret-0123456789abcdef0123";
const sent: string[] = [];
const CI = "ci-secret-0123456789abcdef0123456789abcdef";
const dispatched: any[] = [];
const outbox: any[] = [];
let githubStatus = 204;
let liveHealth: { status: number; body: Record<string, unknown> } = { status: 200, body: { ok: true, environment: "live", version: "api-0.4.0", code_version: "f".repeat(40), worker_ok: true, paused: false } };
const deps: Deps = {
  rpc,
  env: (k) => ({
    BD_SHARED_SECRET: SECRET, BD_SHARED_SECRET_NEXT: "next-shared-secret-0123456789abcdefghij", DELA_ORIGINS: "https://lawfecta.com,https://www.lawfecta.com", STAGING_API_URL: "https://staging.example.invalid/functions/v1/api",
    GITHUB_REPO: "SliceOfThanks/lawfecta", GITHUB_DISPATCH_TOKEN: "gh-token", RELEASE_CI_SECRET: CI, BREVO_API_KEY: "brevo-test-key", BD_API_KEY: "bd-test-key",
  } as Record<string, string>)[k] ?? "",
  // Stand-ins for GitHub, Brevo and the Live copy
  fetch: (async (url: string, opts: RequestInit = {}) => {
    const u = String(url);
    const headers = (opts.headers ?? {}) as Record<string, string>;
    const body = opts.body && String(opts.body).startsWith("{") ? JSON.parse(String(opts.body)) : null;
    if (u.endsWith("/dispatches")) {
      dispatched.push({ url: u, body, auth: headers.authorization });
      return new Response(null, { status: githubStatus });
    }
    if (u.startsWith("https://api.github.com/")) return new Response("{}", { status: u.endsWith("/environments/live") ? 404 : 200 });
    if (u.startsWith("https://api.brevo.com/")) {
      outbox.push({ url: u, body, key: headers["api-key"] });
      return Response.json({ messageId: "m-" + outbox.length }, { status: 201 });
    }
    if (u.endsWith("/api/v2/email_outbox/create")) {
      outbox.push({ url: u, form: Object.fromEntries(new URLSearchParams(String(opts.body))), key: headers["X-Api-Key"] });
      return Response.json({ status: "success", message: { email_id: 901 } });
    }
    if (u.endsWith(".supabase.co/functions/v1/api/health")) return Response.json(liveHealth.body, { status: liveHealth.status });
    if (u.endsWith(".supabase.co/functions/v1/api/release/status")) return Response.json({ problems_24h: 2, turned_away_24h: 0, paused: [] });
    throw new Error("unexpected fetch " + u);
  }) as typeof fetch,
};

async function makePass(p: Record<string, unknown>, secret = SECRET) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { aud: "dela", sub: "", name: "Test", email: "t@test.invalid", jti: crypto.randomUUID(), iat: now, exp: now + 300, ...p };
  const body = b64url(new TextEncoder().encode(JSON.stringify(payload)));
  return body + "." + await hmacHex(secret, body);
}

async function call(method: string, path: string, opts: { body?: unknown; session?: string; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { origin: "https://lawfecta.com", ...(opts.headers ?? {}) };
  if (opts.session) headers["x-dela-session"] = opts.session;
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) }), deps);
  return { status: res.status, body: await res.json().catch(() => null), headers: res.headers };
}


Deno.test("setup: test database", async () => {
  await pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
  await pool.query("delete from access_list; delete from staff_roles");
});

Deno.test("pass checks", async () => {
  const good = await makePass({ uid: 5 });
  assert(await verifyPass(good, SECRET));
  assertEquals(await verifyPass(await makePass({ uid: 5 }, "another-secret-0123456789abcdefghijklmnop"), SECRET), null, "wrong secret");
  assertEquals(await verifyPass(await makePass({ uid: 5, aud: "sot" }), SECRET), null, "wrong audience");
  assertEquals(await verifyPass(await makePass({ uid: 5, exp: Math.floor(Date.now() / 1000) - 1 }), SECRET), null, "expired");
  assertEquals(await verifyPass(await makePass({ uid: 5, exp: Math.floor(Date.now() / 1000) + 3600 }), SECRET), null, "too far ahead");
  assertEquals(await verifyPass(await makePass({ uid: 5, jti: "short" }), SECRET), null, "jti too short");
  assertEquals(await verifyPass(await makePass({ uid: -1 }), SECRET), null, "bad member");
  assertEquals(await verifyPass(good, "short"), null, "secret not set");
  const [b, s] = good.split(".");
  assertEquals(await verifyPass(b + "x." + s, SECRET), null, "tampered body");
});

Deno.test("cors only allows Lawfecta", async () => {
  const r = await call("GET", "/health", { headers: { origin: "https://evil.invalid" } });
  assertEquals(r.headers.get("access-control-allow-origin"), "https://lawfecta.com");
  const r2 = await call("GET", "/health", { headers: { origin: "https://www.lawfecta.com" } });
  assertEquals(r2.headers.get("access-control-allow-origin"), "https://www.lawfecta.com");
  assertEquals(r.body.environment, "staging");
});

Deno.test("cors falls back to the Dela AI BD site when DELA_ORIGINS is not set", async () => {
  const bare: Deps = { ...deps, env: (k) => (k === "DELA_ORIGINS" ? "" : deps.env(k)) };
  const req = (origin: string) => handle(new Request("http://localhost/functions/v1/api/health", { headers: { origin } }), bare);
  assertEquals((await req("https://www.lawfecta.co")).headers.get("access-control-allow-origin"), "https://www.lawfecta.co");
  assertEquals((await req("https://lawfecta.co")).headers.get("access-control-allow-origin"), "https://lawfecta.co");
  assertEquals((await req("https://www.lawfecta.com")).headers.get("access-control-allow-origin"), "https://www.lawfecta.com");
  // The pilot's address (Stacey 2026-11-11): lawfecta.co is allowed next to the old one, and is the default
  assertEquals((await req("https://lawfecta.co")).headers.get("access-control-allow-origin"), "https://lawfecta.co");
  assertEquals((await req("https://www.lawfecta.co")).headers.get("access-control-allow-origin"), "https://www.lawfecta.co");
  assertEquals((await req("https://evil.invalid")).headers.get("access-control-allow-origin"), "https://lawfecta.co");
  // Step 108 (Stacey 2026-12-04): the old test address is gone and is refused like any other site. The name is put
  // together here so it is written nowhere in the code.
  const gone = "https://www.hire" + "legalhelp.com";
  assertEquals((await req(gone)).headers.get("access-control-allow-origin"), "https://lawfecta.co", "the old test address is not an allowed site");
});

let ownerSession = "";
let attSession = "";

Deno.test("sign in, access list and admin", async () => {
  assertEquals((await call("POST", "/bootstrap", { body: {} })).body.route, "signed_out");
  assertEquals((await call("POST", "/bootstrap", { body: { pass: "junk.junk" } })).body.reason, "bad_pass");

  const p1 = await makePass({ uid: 9001, name: "Stacey" });
  const denied = await call("POST", "/bootstrap", { body: { pass: p1 } });
  assertEquals(denied.body.route, "denied");
  assertEquals(denied.body.reason, "no_access");
  assertEquals((await call("POST", "/bootstrap", { body: { pass: p1 } })).body.reason, "pass_used");

  // Setup step done by Claude: make Stacey the owner after her first sign in
  await pool.query("insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = 9001");
  const ok = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9001, name: "Stacey" }) } });
  assertEquals(ok.body.route, "here");
  assert(ok.body.session.startsWith("ds_"));
  assertEquals(ok.body.me.staff, ["owner"]);
  ownerSession = ok.body.session;

  assertEquals((await call("GET", "/admin/overview")).status, 401, "admin needs a session");
  const ov = await call("GET", "/admin/overview", { session: ownerSession });
  assertEquals(ov.status, 200);
  assertEquals(ov.body.data.environment, "staging");

  // Map plans and add a test attorney
  assertEquals((await call("POST", "/admin/plans/map", { session: ownerSession, body: { plan_code: "att_plus", bd_plan_id: "31" } })).body.data.ok, true);
  assertEquals((await call("POST", "/admin/access/grant", { session: ownerSession, body: { bd_member_id: 9100, channel: "access", note: "Test attorney" } })).body.data.ok, true);
  const att = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9100, sub: "31", name: "Test Attorney" }) } });
  assertEquals(att.body.me.side, "attorney");
  assertEquals(att.body.me.sides[0].plan_code, "att_plus");
  attSession = att.body.session;

  assertEquals((await call("GET", "/admin/overview", { session: attSession })).status, 403, "members cannot open admin");
  assertEquals((await call("GET", "/me", { session: attSession })).body.me.person.name, "Test Attorney");
  assertEquals((await call("GET", "/me", { session: "ds_madeup" })).status, 401);
});

Deno.test("admin changes settings, switches and plans", async () => {
  const bad = await call("POST", "/admin/settings", { session: ownerSession, body: { key: "gig.duration_days", value: "ten", status: "C" } });
  assertEquals(bad.body.data.reason, "wrong_type");
  const good = await call("POST", "/admin/settings", { session: ownerSession, body: { key: "gig.duration_days", value: 14, status: "C", reason: "Confirmed" } });
  assertEquals(good.body.data.ok, true);
  const sw = await call("POST", "/admin/switches", { session: ownerSession, body: { key: "ai_generation", state: "staff" } });
  assertEquals(sw.body.data.ok, true);
  const me = await call("GET", "/me", { session: ownerSession });
  assertEquals(me.body.me.switches.ai_generation, true);
  const attMe = await call("GET", "/me", { session: attSession });
  assertEquals(attMe.body.me.switches.ai_generation, false, "staff-only switch is off for members");

  assertEquals((await call("POST", "/admin/plans/draft", { session: ownerSession, body: { plan_code: "att_plus", monthly_cents: 19.5 } })).status, 400, "cents must be whole");
  const d = await call("POST", "/admin/plans/draft", { session: ownerSession, body: { plan_code: "att_plus", monthly_cents: 2900, features: { "att.gigs_active": { limit: 4 } } } });
  assertEquals(d.body.data.ok, true);
  assertEquals((await call("POST", "/admin/plans/approve", { session: ownerSession, body: { version_id: d.body.data.version_id } })).body.data.ok, true);
  const ent = (await call("GET", "/me", { session: attSession })).body.me.entitlements.find((e: any) => e.key === "att.gigs_active");
  assertEquals(ent.limit, 4, "attorney sees the new limit right away");
  const audit = await call("GET", "/admin/audit", { session: ownerSession });
  assert(audit.body.data.some((a: any) => a.action === "plan_approved"));
});

Deno.test("removing access signs the member out", async () => {
  const list = (await call("GET", "/admin/access", { session: ownerSession })).body.data;
  const row = list.find((a: any) => a.bd_member_id === 9100);
  await call("POST", "/admin/access/revoke", { session: ownerSession, body: { id: row.id } });
  assertEquals((await call("GET", "/me", { session: attSession })).status, 401);
});

Deno.test("notifications and the worker", async () => {
  const t = await call("POST", "/admin/test-notification", { session: ownerSession, body: { email: true } });
  assertEquals(t.body.data.ok, true);
  const items = (await call("GET", "/notifications", { session: ownerSession })).body.items;
  assert(items.length >= 1 && items[0].title === "Dela AI test notice");
  assertEquals((await call("POST", "/worker", { headers: { "x-dela-worker": "wrong" } })).status, 401);
  const w = await call("POST", "/worker", { headers: { "x-dela-worker": WORKER } });
  assertEquals(w.body.ok, true);
  assert(w.body.leased >= 1);
  const st = (await pool.query("select status, provider from notifications where channel = 'email' and kind = 'test' order by created_at desc limit 1")).rows[0];
  assertEquals(st, { status: "sent", provider: "log" });
  assertEquals((await call("POST", "/notifications/read", { session: ownerSession, body: { all: true } })).body.ok, true);
  // Step 31: the Notifications page. The history with dismissed ones, and marking or dismissing several at once.
  const page1 = (await call("GET", "/notifications?all=1", { session: ownerSession })).body;
  assert(Array.isArray(page1.items) && page1.items.length >= 1 && typeof page1.total === "number" && page1.items.every((n: any) => n.dismissed === false), "the page lists the history: " + JSON.stringify(page1).slice(0, 200));
  const nid = page1.items[0].id;
  assertEquals((await call("POST", "/notifications/set", { session: ownerSession, body: { ids: [nid], action: "unread" } })).body, { ok: true, count: 1 });
  assertEquals((await call("GET", "/notifications?all=1", { session: ownerSession })).body.items.find((n: any) => n.id === nid).read, false);
  assertEquals((await call("POST", "/notifications/set", { session: ownerSession, body: { ids: [nid], action: "dismiss" } })).body.count, 1);
  const after = (await call("GET", "/notifications?all=1", { session: ownerSession })).body.items.find((n: any) => n.id === nid);
  assertEquals([after.dismissed, after.read, after.action], [true, true, false], "dismissed: read, never an action, kept in the history");
  assert(!(await call("GET", "/notifications", { session: ownerSession })).body.items.some((n: any) => n.id === nid), "a dismissed notification leaves the panel");
  assertEquals((await call("POST", "/notifications/set", { session: ownerSession, body: { ids: [nid], action: "restore" } })).body.count, 1);
  assert((await call("GET", "/notifications", { session: ownerSession })).body.items.some((n: any) => n.id === nid), "restoring brings it back");
  assertEquals((await call("POST", "/notifications/set", { session: ownerSession, body: { ids: [nid], action: "delete" } })).body.reason, "bad_request", "nothing can be deleted");
  assertEquals((await call("POST", "/notifications/set", { session: ownerSession, body: { ids: ["not-an-id"], action: "read" } })).body.reason, "bad_request");
});

// Fix (AI review 0.9.0, security 5): the "Test site account" list is gone. Live never sends a member to the test site,
// because the two sites number their members separately.
Deno.test("no one can be added as a test site account, so Live never sends a member to the test site", async () => {
  await pool.query("update settings set value = '\"live\"' where key = 'environment'");
  const g = await call("POST", "/admin/access/grant", { session: ownerSession, body: { bd_member_id: 9200, channel: "staging_tester" } });
  assertEquals((g.body.data ?? g.body).reason, "bad_channel");
  // Fix (AI review 0.9.1, tests 6): even a leftover row on the old list sends no one to the test site
  await pool.query("insert into access_list (bd_member_id, channel, note) values (9200, 'staging_tester', 'leftover')");
  const r = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9200 }) } });
  assert(r.body.route !== "staging" && !r.body.session, "not sent to the test site: " + JSON.stringify(r.body));
  await pool.query("update access_list set revoked_at = now() where bd_member_id = 9200 and channel = 'staging_tester'");
  await pool.query("update settings set value = '\"staging\"' where key = 'environment'");
});

Deno.test("release gate: password, push, GitHub claim and finish", async () => {
  await pool.query("delete from release_approvals; delete from releases; delete from release_password");
  const rel = (await pool.query("select dela_release_record('v0.9.0', repeat('d', 40), 'api-0.2.0', '{}', 'Test release for the API tests', 'https://github.com/SliceOfThanks/lawfecta/actions/runs/1') as id")).rows[0].id;
  assertEquals((await call("POST", "/admin/releases/password", { session: ownerSession, body: { password: "Release-Pass-2026" } })).body.data.ok, true);
  assertEquals((await call("POST", "/admin/releases/push", { session: ownerSession, body: { release_id: rel, password: "Release-Pass-2026" } })).body.data.reason, "not_tested");
  await call("POST", "/admin/releases/tested", { session: ownerSession, body: { release_id: rel, tested: true } });
  assertEquals((await call("POST", "/admin/releases/push", { session: ownerSession, body: { release_id: rel, password: "Release-Pass-2026" } })).body.data.reason, "report_missing");
  await pool.query("select dela_release_attach_report($1, 'PASS: API test report')", [rel]);
  assertEquals((await call("POST", "/admin/releases/push", { session: ownerSession, body: { release_id: rel, password: "wrong-password-x" } })).body.data.reason, "wrong_password");

  githubStatus = 500;
  const down = await call("POST", "/admin/releases/push", { session: ownerSession, body: { release_id: rel, password: "Release-Pass-2026" } });
  assertEquals(down.body.data.reason, "github_500");
  assertEquals((await pool.query("select status from releases where id = $1", [rel])).rows[0].status, "tested", "GitHub down: version goes back to tested");

  githubStatus = 204;
  dispatched.length = 0;
  const ok = await call("POST", "/admin/releases/push", { session: ownerSession, body: { release_id: rel, password: "Release-Pass-2026" } });
  assertEquals(ok.body.data.ok, true);
  assertEquals(JSON.stringify(ok.body).includes("nonce"), false, "the approval code never reaches the browser");
  assertEquals(dispatched[0].url, "https://api.github.com/repos/SliceOfThanks/lawfecta/actions/workflows/promote.yml/dispatches");
  assertEquals(dispatched[0].auth, "Bearer gh-token");
  const nonce = dispatched[0].body.inputs.nonce;

  assertEquals((await call("POST", "/release/claim", { body: { release_id: rel, nonce } })).status, 401, "claim needs the CI secret");
  const claim = await call("POST", "/release/claim", { headers: { "x-dela-ci": CI }, body: { release_id: rel, nonce } });
  assertEquals(claim.body.commit, "d".repeat(40));
  assertEquals((await call("POST", "/release/claim", { headers: { "x-dela-ci": CI }, body: { release_id: rel, nonce } })).body.reason, "approval_not_valid");
  await call("POST", "/release/finish", { headers: { "x-dela-ci": CI }, body: { release_id: rel, ok: true, log: "done" } });
  const list = (await call("GET", "/admin/releases", { session: ownerSession })).body.data;
  assertEquals(list.live.version, "v0.9.0");
  assertEquals(list.password_set, true);
});

Deno.test("release control: code by email and text, steps, watch, Live check", async () => {
  await pool.query("update releases set watch_result = 'passed' where watch_result = ''; update release_password set failed_attempts = 0");
  const rel = (await pool.query("select dela_release_record('v0.9.1', repeat('e', 40), 'api-0.4.0', '{}', 'Second test release for the API tests', 'https://github.com/SliceOfThanks/lawfecta/actions/runs/2') as id")).rows[0].id;
  await call("POST", "/admin/releases/tested", { session: ownerSession, body: { release_id: rel, tested: true } });
  const pw = "Release-Pass-2026";
  assertEquals((await call("POST", "/admin/releases/code", { session: ownerSession, body: { release_id: rel, action: "push", password: pw } })).body.data.reason, "report_missing");
  await pool.query("select dela_release_attach_report($1, 'PASS')", [rel]);
  await pool.query(`update settings set value = '"brevo"' where key = 'email.sender'; update settings set value = '"+15555550123"' where key = 'alerts.sms_to'`);

  const asked = await call("POST", "/admin/releases/code", { session: ownerSession, body: { release_id: rel, action: "push", password: pw } });
  assertEquals(asked.body.data.code_needed, true);
  assertEquals(asked.body.data.sms, "***0123");
  assert(String(asked.body.data.email).includes("***@"));
  assertEquals(JSON.stringify(asked.body).includes('"code"'), false, "the code never goes back to the browser");

  outbox.length = 0;
  await call("POST", "/worker", { headers: { "x-dela-worker": WORKER } });
  const mail = outbox.find((o) => o.url.endsWith("/v3/smtp/email") && String(o.body.subject).includes("Your Dela AI code"));
  const text = outbox.find((o) => o.url.endsWith("/v3/transactionalSMS/sms"));
  const code = String(mail.body.subject).split(": ")[1];
  assertEquals(code.length, 6);
  assert(mail.body.subject.startsWith("[Test site]"));
  const postal = (await pool.query("select value #>> '{}' v from settings where key = 'email.postal_address'")).rows[0].v;
  assert(postal.length > 10 && String(mail.body.textContent).includes(postal), "the code email carries Lawfecta's postal address");
  assert(String(text.body.content).includes(code), "same code by text");
  assertEquals(text.body.recipient, "15555550123");
  assertEquals(text.key, "brevo-test-key");
  const job = (await pool.query("select payload from jobs where kind = 'send_code' order by created_at desc limit 1")).rows[0];
  assertEquals(job.payload.code, undefined, "the code is wiped from the job once sent");

  assertEquals((await call("POST", "/admin/releases/push", { session: ownerSession, body: { release_id: rel, password: pw } })).body.data.reason, "wrong_code");
  await pool.query("update release_password set failed_attempts = 0");
  dispatched.length = 0;
  const pushed = await call("POST", "/admin/releases/push", { session: ownerSession, body: { release_id: rel, password: pw, code } });
  assertEquals(pushed.body.data.ok, true);
  assertEquals(pushed.body.data.code_used, true);
  assertEquals(dispatched.length, 1);
  const nonce = dispatched[0].body.inputs.nonce;

  const claim = await call("POST", "/release/claim", { headers: { "x-dela-ci": CI }, body: { release_id: rel, nonce } });
  assertEquals(claim.body.watch_minutes, 15);
  assertEquals((await call("POST", "/release/step", { body: { release_id: rel, key: "tests", text: "x" } })).status, 401, "steps need the CI secret");
  assertEquals((await call("POST", "/release/step", { headers: { "x-dela-ci": CI }, body: { release_id: rel, key: "tests", text: "Automatic tests passed" } })).body.ok, true);
  await call("POST", "/release/finish", { headers: { "x-dela-ci": CI }, body: { release_id: rel, ok: true, log: "done", live_ref: "abcdefghijklmnopqrst" } });

  const d = (await call("GET", "/admin/control?check=1", { session: ownerSession })).body.data;
  assertEquals(d.releases[0].version, "v0.9.1");
  assertEquals(d.releases[0].steps[0].key, "tests");
  assertEquals(d.releases[0].watching, true);
  assertEquals(d.releases[0].previous_version, "v0.9.0");
  assertEquals(d.live_ref, "abcdefghijklmnopqrst");
  assertEquals(d.github, { token_ok: true, env_ok: false });
  assertEquals(d.secrets, { github_repo: true, github_token: true, ci_secret: true, brevo: true });
  assertEquals(JSON.stringify(d).includes("brevo-test-key"), false, "secret values are never sent");

  assertEquals((await call("POST", "/release/watch", { headers: { "x-dela-ci": CI }, body: { release_id: rel, ok: true } })).body.continue, true);
  assertEquals((await call("POST", "/release/watch-end", { headers: { "x-dela-ci": CI }, body: { release_id: rel, result: "passed", log: "healthy" } })).body.ok, true);

  // Staging checks Live every minute
  await call("POST", "/worker", { headers: { "x-dela-worker": WORKER } });
  let live = (await pool.query("select value from settings where key = 'live.status'")).rows[0].value;
  assertEquals(live.ok, true);
  assertEquals(live.problems_24h, 2);
  liveHealth = { status: 503, body: { ok: false, environment: "live" } };
  for (let i = 0; i < 3; i++) await call("POST", "/worker", { headers: { "x-dela-worker": WORKER } });
  live = (await pool.query("select value from settings where key = 'live.status'")).rows[0].value;
  assertEquals(live.down, true);
  assertEquals((await pool.query("select count(*)::int as n from notifications where title = 'Live is not healthy' and channel = 'email'")).rows[0].n, 1);

  // This copy answers Staging's status question only with the secret
  assertEquals((await call("POST", "/release/status", { body: {} })).status, 401);
  assert("problems_24h" in (await call("POST", "/release/status", { headers: { "x-dela-ci": CI }, body: {} })).body);

  assertEquals((await call("POST", "/admin/control/setup", { session: ownerSession, body: { item: "uptime", done: true } })).body.data.ok, true);
  await pool.query(`update settings set value = '"log"' where key = 'email.sender'; update settings set value = '""' where key in ('alerts.sms_to', 'live.project_ref')`);
  liveHealth = { status: 200, body: { ok: true, environment: "live" } };
});

Deno.test("BD email: notices go through BD's email outbox on the Dela AI site", async () => {
  const ownerPass = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9001, name: "Stacey" }) } });
  const owner = ownerPass.body.session;
  await pool.query(`update settings set value = '"bd"' where key = 'email.sender'`);
  outbox.length = 0;
  // A fresh notice each run (the admin test button only sends one per second)
  await pool.query(`select dela_notify(jsonb_build_object('person_id', dela_session_resolve($1)->>'person_id', 'kind', 'test', 'email', true,
    'title', 'Dela AI test notice', 'body', 'BD outbox test', 'dedupe_key', 'bd-test:' || gen_random_uuid()))`, [await sessionHashOf(owner)]);
  await call("POST", "/worker", { headers: { "x-dela-worker": WORKER } });
  const sent = outbox.find((o) => o.url.endsWith("/api/v2/email_outbox/create"));
  assertEquals(sent.url, "https://www.lawfecta.co/api/v2/email_outbox/create");
  assertEquals(sent.key, "bd-test-key");
  assertEquals(sent.form.subject, "[Test site] Dela AI test notice");
  // Each link is read as an address and its site compared exactly (a text search could be fooled by a look-alike address)
  const links = [...String(sent.form.html).matchAll(/href="([^"]+)"/g)].map((m) => new URL(m[1].replaceAll("&amp;", "&")));
  assert(links.some((u) => u.origin === "https://www.lawfecta.co" && u.pathname.startsWith("/dela")), "links point to the Dela AI site");
  const n = (await pool.query("select status, provider, provider_ref from notifications where channel = 'email' and kind = 'test' order by created_at desc limit 1")).rows[0];
  assertEquals([n.status, n.provider, n.provider_ref], ["sent", "bd", "bd-outbox-901"]);
  await pool.query(`update settings set value = '"log"' where key = 'email.sender'`);
});

Deno.test("BD email adapter explains what is missing", async () => {
  const { bd } = await import("./lib/mail/bd.ts");
  const msg = { from: { name: "Lawfecta Dela AI", email: "dela@lawfecta.com" }, to: { email: "m@test.invalid" }, subject: "s", html: "<p>h</p>", text: "h" };
  assertEquals((await bd.send(msg, "", fetch, { siteUrl: "https://www.lawfecta.co" })), { ok: false, retry: false, error: "bd_api_key_missing" });
  assertEquals((await bd.send(msg, "k", fetch, { siteUrl: "" })), { ok: false, retry: false, error: "bd_site_url_missing" });
  const refused = await bd.send(msg, "k", (async () => Response.json({ status: "error", message: "API key not valid" }, { status: 403 })) as typeof fetch, { siteUrl: "https://www.lawfecta.co" });
  assertEquals(refused, { ok: false, retry: false, error: "bd 403 API key not valid" });
  // BD skips outbox records without a send_date, so every email carries one in the site's format and time zone
  const { bdSendDate } = await import("./lib/mail/bd.ts");
  assertEquals(bdSendDate(Date.UTC(2026, 9, 28, 3, 28, 2)), "20261027202802");
  assertEquals(bdSendDate(Date.UTC(2026, 0, 15, 12, 0, 0)), "20260115040000");
  let form = new URLSearchParams();
  const grab = (async (_u: string, init: RequestInit) => { form = new URLSearchParams(String(init.body)); return Response.json({ status: "success", message: { email_id: 5 } }); }) as typeof fetch;
  await bd.send(msg, "k", grab, { siteUrl: "https://lawfecta.co", now: Date.UTC(2026, 9, 28, 3, 28, 2) });
  assertEquals([form.get("send_date"), form.get("status")], ["20261027202802", "pending"]);
  // A redirect (www to plain address) must be followed with a POST, not turned into a GET
  const seen: string[] = [];
  const hop = (async (url: string, init: RequestInit) => {
    seen.push(String(init.method) + " " + url + " " + String(init.redirect));
    if (url.startsWith("https://www.")) return new Response("", { status: 301, headers: { location: "https://lawfecta.co/api/v2/email_outbox/create" } });
    return Response.json({ status: "success", message: { email_id: 77 } });
  }) as typeof fetch;
  assertEquals(await bd.send(msg, "k", hop, { siteUrl: "https://www.lawfecta.co" }), { ok: true, messageId: "bd-outbox-77" });
  assertEquals(seen, ["POST https://www.lawfecta.co/api/v2/email_outbox/create manual", "POST https://lawfecta.co/api/v2/email_outbox/create manual"]);
  const away = (async () => new Response("", { status: 302, headers: { location: "https://elsewhere.example/login" } })) as typeof fetch;
  assertEquals(await bd.send(msg, "k", away, { siteUrl: "https://www.lawfecta.co" }), { ok: false, retry: false, error: "bd 302 redirected to https://elsewhere.example/login" });
  const busy = await bd.send(msg, "k", (async () => new Response("", { status: 503 })) as typeof fetch, { siteUrl: "https://www.lawfecta.co" });
  assertEquals(busy.ok === false && busy.retry, true);
});

Deno.test("safety nets: new secret, health, pause, undo", async () => {
  // A pass signed with the new secret works while the secret is being changed
  await pool.query("insert into access_list (bd_member_id, channel) values (9300, 'access') on conflict do nothing");
  const viaNext = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9300 }, "next-shared-secret-0123456789abcdefghij") } });
  assertEquals(viaNext.body.route, "here");
  const memberSession = viaNext.body.session;

  // Health: 503 until the worker has run, 200 after
  await pool.query("update settings set value = '\"1970-01-01T00:00:00Z\"' where key = 'worker.last_run'");
  assertEquals((await call("GET", "/health")).status, 503);
  await call("POST", "/worker", { headers: { "x-dela-worker": WORKER } });
  const h = await call("GET", "/health");
  assertEquals(h.status, 200);
  assertEquals(h.body.worker_ok, true);

  // Pause everything: members see the pause, the owner keeps working
  const ownerPass = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9001, name: "Stacey" }) } });
  const owner = ownerPass.body.session;
  assertEquals((await call("POST", "/admin/pause", { session: owner, body: { area: "all", on: true, reason: "test" } })).body.data.ok, true);
  assertEquals((await call("GET", "/me", { session: memberSession })).status, 503);
  const paused = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9300 }) } });
  assertEquals(paused.body.route, "paused");
  assert(paused.body.message.includes("paused"));
  assertEquals((await call("GET", "/me", { session: owner })).status, 200, "owner still works");
  await call("POST", "/admin/pause", { session: owner, body: { area: "all", on: false, reason: "done" } });
  assertEquals((await call("GET", "/me", { session: memberSession })).status, 200);

  // Email paused: the worker holds emails without using up their tries
  await call("POST", "/admin/pause", { session: owner, body: { area: "email", on: true } });
  await call("POST", "/admin/test-notification", { session: owner, body: { email: true } });
  const w = await call("POST", "/worker", { headers: { "x-dela-worker": WORKER } });
  assert(w.body.done.postponed >= 1, "email held while paused");
  await call("POST", "/admin/pause", { session: owner, body: { area: "email", on: false } });

  // Undo a setting through the admin area
  await call("POST", "/admin/settings", { session: owner, body: { key: "gig.extension_days", value: 10, status: "C", reason: "try" } });
  const hist = (await call("GET", "/admin/settings/history?key=gig.extension_days", { session: owner })).body.data;
  assertEquals((await call("POST", "/admin/settings/undo", { session: owner, body: { history_id: hist[0].id } })).body.data.ok, true);
  assertEquals((await pool.query("select value from settings where key = 'gig.extension_days'")).rows[0].value, 14);

  // Reset Staging needs the typed confirmation
  assertEquals((await call("POST", "/admin/staging/reset", { session: owner, body: {} })).body.data.reason, "confirm_needed");
});

Deno.test("bad requests", async () => {
  assertEquals((await call("GET", "/nope")).status, 404);
  const big = await handle(new Request("http://localhost/api/bootstrap", { method: "POST", body: "x".repeat(70000) }), deps);
  assertEquals(big.status, 413);
  const badJson = await handle(new Request("http://localhost/api/bootstrap", { method: "POST", body: "{nope" }), deps);
  assertEquals(badJson.status, 400);
  assertEquals((await call("POST", "/sign-out", { session: ownerSession })).body.ok, true);
  assertEquals((await call("GET", "/me", { session: ownerSession })).status, 401, "signed out");
});

// Pilot plan step 7 (launch review item 23): reminder and alert emails carry a postal address and a way to stop them
// with no login; emails about the account, payments and signed work always arrive
Deno.test("email footer: the postal address on every email; an unsubscribe link on reminders and alerts; unsubscribing stops only those", async () => {
  const owner = (await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9001, name: "Stacey" }) } })).body.session;
  await pool.query(`update settings set value = '"brevo"' where key = 'email.sender'`);
  const notice = async (title: string, essential: boolean) => {
    await pool.query(`select dela_notify(jsonb_build_object('person_id', dela_session_resolve($1)->>'person_id', 'kind', 'test', 'email', true, 'essential', $3::boolean,
      'title', $2::text, 'body', 'Footer test', 'dedupe_key', 'footer-test:' || gen_random_uuid()))`, [await sessionHashOf(owner), title, essential]);
    outbox.length = 0;
    await call("POST", "/worker", { headers: { "x-dela-worker": WORKER } });
    return outbox.find((o) => o.url.startsWith("https://api.brevo.com/") && String(o.body?.subject ?? "").includes(title));
  };
  try {
    const alert = await notice("A new gig fits you", false);
    assert(alert, "the alert is sent");
    assert(String(alert.body.htmlContent).includes("967 Kendall Dr Ste A, #271, San Bernardino, CA 92407") && String(alert.body.textContent).includes("967 Kendall Dr"), "the postal address is in the email");
    const token = (String(alert.body.htmlContent).match(/\/security\?unsubscribe=([0-9a-f]{48})"/) ?? [])[1];
    assert(token, "the unsubscribe link opens the public Security page: " + String(alert.body.htmlContent).slice(-600));
    assert(String(alert.body.headers?.["List-Unsubscribe"]).includes("/public/unsubscribe?t=" + token) && alert.body.headers?.["List-Unsubscribe-Post"] === "List-Unsubscribe=One-Click", "mail apps get the one-click unsubscribe");
    const money = await notice("Milestone 1 is paid", true);
    assert(String(money.body.htmlContent).includes("967 Kendall Dr") && !String(money.body.htmlContent).includes("unsubscribe"), "an email about a payment has the address and no unsubscribe link");
    assertEquals(money.body.headers?.["List-Unsubscribe"], undefined);
    // No login: the token is the proof. A wrong one changes nothing and says nothing about anyone.
    assertEquals((await call("POST", "/public/unsubscribe", { body: { t: "0".repeat(48) } })).body.reason, "bad_link");
    assertEquals((await call("POST", "/public/unsubscribe", { body: { t: "not a token" } })).body.reason, "bad_link");
    assertEquals((await call("GET", "/prefs", { session: owner })).body.optional_emails, true);
    assertEquals((await call("POST", "/public/unsubscribe", { body: { t: token } })).body.ok, true);
    assertEquals((await call("POST", "/public/unsubscribe?t=" + token, { body: {} })).body.ok, true, "a mail app's own unsubscribe button, and a second click, also answer ok");
    const offNow = (await call("GET", "/prefs", { session: owner })).body;
    assertEquals([offNow.optional_emails, offNow.emails_off_from, typeof offNow.emails_off_since], [false, "email_link", "string"], "Settings can say since when and how the emails were turned off");
    assertEquals(await notice("Another gig fits you", false), undefined, "no more alert emails");
    const held = (await pool.query("select status, error from notifications where channel = 'email' and title = 'Another gig fits you'")).rows[0];
    assertEquals([held.status, held.error], ["suppressed", "unsubscribed"]);
    assert(await notice("Milestone 2 is paid", true), "payment emails still arrive");
    // Each choice is saved on its own: turning emails back on leaves the read-receipt choice as it was
    await call("POST", "/prefs", { session: owner, body: { read_receipts: false } });
    const back = (await call("POST", "/prefs", { session: owner, body: { optional_emails: true } })).body;
    assertEquals([back.ok, back.optional_emails, back.read_receipts], [true, true, false]);
    assertEquals([back.emails_off_since, back.emails_off_from], [null, null]);
    const offHere = (await call("POST", "/prefs", { session: owner, body: { optional_emails: false } })).body;
    assertEquals([offHere.optional_emails, offHere.emails_off_from], [false, "settings"]);
    await call("POST", "/prefs", { session: owner, body: { optional_emails: true } });
    await call("POST", "/prefs", { session: owner, body: { read_receipts: true } });
    assert(await notice("A third gig fits you", false), "the member can turn them back on in their settings");
  } finally { await pool.query(`update settings set value = '"log"' where key = 'email.sender'`); await pool.query("delete from email_optouts"); }
});

// Launch review 2026-11-10, fix 5: two overlapping worker runs could both send the same email
Deno.test("an email is sent by one run only: it is claimed first, and a claim that was not used is given back", async () => {
  const owner = (await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9001, name: "Stacey" }) } })).body.session;
  const key = "claim-test:" + crypto.randomUUID();
  await pool.query(`select dela_notify(jsonb_build_object('person_id', dela_session_resolve($1)->>'person_id', 'kind', 'test', 'email', true, 'title', 'Claim test', 'body', 'x', 'dedupe_key', $2::text))`, [await sessionHashOf(owner), key]);
  const id = (await pool.query("select id from notifications where dedupe_key = $1", [key + ":email"])).rows[0].id;
  const claim = async () => (await pool.query("select dela_email_claim($1) c", [id])).rows[0].c;
  assertEquals([await claim(), await claim()], [true, false], "the first run gets it; an overlapping run does not");
  await pool.query("select dela_email_release($1)", [id]);
  assertEquals(await claim(), true, "given back after a send that did not happen");
  await pool.query("update notifications set claimed_at = now() - interval '5 minutes' where id = $1", [id]);
  assertEquals(await claim(), true, "a claim left by a run that stopped runs out before the job is tried again");
  // Through the worker: a run that finds the email claimed does not send it; it is sent once the claim is free
  await pool.query(`update settings set value = '"brevo"' where key = 'email.sender'`);
  try {
    outbox.length = 0;
    await call("POST", "/worker", { headers: { "x-dela-worker": WORKER } });
    assertEquals(outbox.filter((o) => String(o.body?.subject ?? "").includes("Claim test")).length, 0, "claimed by another run: not sent by this one");
    assertEquals((await pool.query("select status from notifications where id = $1", [id])).rows[0].status, "queued");
    await pool.query("select dela_email_release($1)", [id]);
    await pool.query("update jobs set run_at = now(), status = 'queued' where kind = 'send_email' and payload->>'notification_id' = $1", [id]);
    await call("POST", "/worker", { headers: { "x-dela-worker": WORKER } });
    await call("POST", "/worker", { headers: { "x-dela-worker": WORKER } });
    assertEquals(outbox.filter((o) => String(o.body?.subject ?? "").includes("Claim test")).length, 1, "sent once");
  } finally { await pool.query(`update settings set value = '"log"' where key = 'email.sender'`); }
});

Deno.test("notice emails stay on the Lawfecta site", () => {
  const base = { title: "Hi <b>", body: "Line", siteUrl: "https://lawfecta.com/", appPath: "/dela", environment: "staging" };
  assertEquals(noticeLink({ ...base, link: "https://evil.invalid" }), "https://lawfecta.com/dela");
  assertEquals(noticeLink({ ...base, link: "//evil.invalid" }), "https://lawfecta.com/dela");
  assertEquals(noticeLink({ ...base, link: "/dela?x=1" }), "https://lawfecta.com/dela?x=1");
  const m = buildNotice({ ...base, link: "" });
  assert(m.subject.startsWith("[Test site]"));
  assert(m.html.includes("Hi &lt;b&gt;"));
});

Deno.test("texts the database writes say page and Settings, not tab, AI settings or Dashboard (0099)", async () => {
  const r = await pool.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
      and (p.prosrc ~ '(Agency|Earnings|Files|Work|Gigs|Payments|Disputes|Security|People|Projects|Library|Talent|Recurring|Jobs|Verification|Release Control) tab'
        or p.prosrc like '%AI settings%' or p.prosrc like '%on your Dashboard%')`);
  assertEquals(r.rows.map((x: any) => x.proname), []);
  const g = await pool.query(`select count(*)::int n from pg_proc where prosrc like '%then Settings, then "Suggestions and alerts"%'`);
  assert(g.rows[0].n >= 1, "the gig alert text says where to turn alerts off");
});

Deno.test("step 62: the Members page lists, filters and opens members; only the owner closes and reopens an account", async () => {
  const ownerSession = (await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9001, name: "Stacey" }) } })).body.session;
  const g0 = await call("POST", "/admin/access/grant", { session: ownerSession, body: { bd_member_id: 9150, channel: "access", note: "Members page test" } });
  assertEquals(g0.body?.data?.ok, true, JSON.stringify([g0.status, g0.body]));
  const m = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9150, sub: "31", name: "Morgan Member" }) } });
  assertEquals(m.body.route, "here");
  const mSession = m.body.session;
  // A member cannot read the list, one member, or change a status
  assertEquals((await call("GET", "/admin/members", { session: mSession })).status, 403);
  assertEquals((await call("GET", "/admin/members/one?bd=9150", { session: mSession })).status, 403);
  assertEquals((await call("POST", "/admin/members/status", { session: mSession, body: { bd_member_id: 9150, status: "closed", reason: "I want to" } })).status, 403);
  // The list: search by name, by member ID, and the filters
  const all = (await call("GET", "/admin/members", { session: ownerSession })).body.data;
  assert(all.ok && all.owner === true && all.total >= 2 && all.people.length <= 25);
  const byName = (await call("GET", "/admin/members?q=morgan", { session: ownerSession })).body.data;
  assertEquals([byName.total, byName.people[0].bd_member_id, byName.people[0].access, byName.people[0].sides[0].side], [1, 9150, true, "attorney"]);
  assertEquals((await call("GET", "/admin/members?q=9150", { session: ownerSession })).body.data.total, 1);
  const team = (await call("GET", "/admin/members?filter=team", { session: ownerSession })).body.data;
  assert(team.people.every((p: any) => p.staff.length > 0) && team.people.some((p: any) => p.bd_member_id === 9001));
  assertEquals((await call("GET", "/admin/members?filter=closed", { session: ownerSession })).body.data.total, 0);
  // One member
  const one = (await call("GET", "/admin/members/one?bd=9150", { session: ownerSession })).body.data;
  assertEquals([one.ok, one.person.name, one.person.status, one.person.may_open, one.access.note, one.holds.length], [true, "Morgan Member", "active", true, "Members page test", 0]);
  assertEquals((await call("GET", "/admin/members/one?bd=77777777", { session: ownerSession })).body.data.reason, "not_found");
  assert(["access_list", "everyone"].includes(one.access_mode), "the member page is told whether the access list decides who gets in (check 17)");
  // Closing needs a reason, cannot be yourself or a Team member, and ends the member's session at once
  const close = (b: Record<string, unknown>) => call("POST", "/admin/members/status", { session: ownerSession, body: b });
  assertEquals((await close({ bd_member_id: 9150, status: "closed", reason: "" })).body.data.reason, "reason_needed");
  assertEquals((await close({ bd_member_id: 9001, status: "closed", reason: "Closing myself" })).body.data.reason, "not_yourself");
  assertEquals((await close({ bd_member_id: 9150, status: "gone", reason: "Not a status" })).body.data.reason, "bad_status");
  assertEquals((await close({ bd_member_id: 9150, status: "closed", reason: "Asked to leave the pilot" })).body.data.status, "closed");
  assertEquals((await close({ bd_member_id: 9150, status: "closed", reason: "Asked to leave the pilot" })).body.data.duplicate, true, "closing twice changes nothing");
  assertEquals((await call("GET", "/me", { session: mSession })).status, 401, "the open session ended");
  const again = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9150, sub: "31", name: "Morgan Member" }) } });
  assertEquals([again.body.route, again.body.reason], ["denied", "closed"], "a closed account cannot open Dela AI");
  assertEquals((await call("GET", "/admin/members?filter=closed", { session: ownerSession })).body.data.total, 1);
  const hist = (await call("GET", "/admin/members/one?bd=9150", { session: ownerSession })).body.data.history;
  assertEquals([hist[0].action, hist[0].detail.reason], ["account_closed", "Asked to leave the pilot"], "the reason is on the member's record");
  // A Team member who is not the owner can read but not close or reopen
  await pool.query("insert into people (bd_member_id, display_name) values (9151, 'Riley Reviewer') on conflict (bd_member_id) do nothing");
  await pool.query("insert into staff_roles (person_id, role) select id, 'reviewer' from people where bd_member_id = 9151");
  const rv = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9151, name: "Riley Reviewer" }) } });
  assertEquals((await call("GET", "/admin/members", { session: rv.body.session })).body.data.owner, false);
  assertEquals((await call("POST", "/admin/members/status", { session: rv.body.session, body: { bd_member_id: 9150, status: "active" } })).status, 403);
  assertEquals((await close({ bd_member_id: 9151, status: "closed", reason: "A Team member" })).body.data.reason, "team_member");
  // Reopen: the member can sign in again and nothing was lost
  assertEquals((await close({ bd_member_id: 9150, status: "active" })).body.data.status, "active");
  const back = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9150, sub: "31", name: "Morgan Member" }) } });
  assertEquals([back.body.route, back.body.me.sides[0].plan_code], ["here", "att_plus"]);
  await pool.query("update staff_roles set revoked_at = now() where person_id = (select id from people where bd_member_id = 9151)");
});

Deno.test("step 65: the owner adds code to Dela AI's pages in three places; members load only what is on; every save is kept", async () => {
  const ownerSession = (await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9001, name: "Stacey" }) } })).body.session;
  const m = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9150, sub: "31", name: "Morgan Member" }) } });
  assertEquals(m.body.site_code, {}, "nothing is added until the owner saves code");
  assertEquals((await call("GET", "/admin/site-code", { session: m.body.session })).status, 403);
  assertEquals((await call("POST", "/admin/site-code", { session: m.body.session, body: { slot: "head", code: "<script>1</script>" } })).status, 403, "a member cannot add code");
  const page = (await call("GET", "/admin/site-code", { session: ownerSession })).body.data;
  assertEquals([page.owner, page.slots.map((s: any) => s.slot), page.slots[0].code], [true, ["head", "footer", "body_end"], ""]);
  const save = (b: Record<string, unknown>, session = ownerSession) => call("POST", "/admin/site-code", { session, body: b });
  assertEquals((await save({ slot: "sidebar", code: "x" })).body.data.reason, "bad_slot");
  assertEquals((await save({ slot: "head", code: "x".repeat(20001) })).body.data.reason, "too_long");
  assertEquals((await save({ slot: "head", code: "<meta name=\"one\">" })).body.data.ok, true);
  assertEquals((await save({ slot: "head", code: "<meta name=\"one\">" })).body.data.duplicate, true, "saving the same thing twice keeps one version");
  assertEquals((await save({ slot: "head", code: "<meta name=\"two\">" })).body.data.chars, 17);
  assertEquals((await save({ slot: "body_end", code: "<script>window.x=1</script>" })).body.data.ok, true);
  assertEquals((await save({ slot: "footer", code: "<p>Footer</p>", enabled: false })).body.data.enabled, false);
  let got = (await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9150, sub: "31", name: "Morgan Member" }) } })).body.site_code;
  assertEquals(got, { head: "<meta name=\"two\">", body_end: "<script>window.x=1</script>" }, "members load the places that are on; the footer is off");
  // Put the first version back, by its place in the history
  const hist = (await call("GET", "/admin/site-code", { session: ownerSession })).body.data.slots[0].history;
  assertEquals(hist.length, 2);
  assertEquals((await save({ slot: "head", restore: hist[1].id })).body.data.ok, true);
  assertEquals((await save({ slot: "head", restore: 99999999 })).body.data.reason, "not_found");
  got = (await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9150, sub: "31", name: "Morgan Member" }) } })).body.site_code;
  assertEquals(got.head, "<meta name=\"one\">");
  // A Team member who is not the owner reads but cannot save
  await pool.query("update staff_roles set revoked_at = null where person_id = (select id from people where bd_member_id = 9151)");
  const rv = await call("POST", "/bootstrap", { body: { pass: await makePass({ uid: 9151, name: "Riley Reviewer" }) } });
  assertEquals((await call("GET", "/admin/site-code", { session: rv.body.session })).body.data.owner, false);
  assertEquals((await save({ slot: "head", code: "<script>bad()</script>" }, rv.body.session)).status, 403);
  await pool.query("update staff_roles set revoked_at = now() where person_id = (select id from people where bd_member_id = 9151)");
  assertEquals((await pool.query("select count(*)::int n from audit_log where action = 'site_code_saved'")).rows[0].n, 5, "each save is in the audit log");
  // Clean up so later pages load nothing
  for (const slot of ["head", "footer", "body_end"]) await save({ slot, code: "" });
});

Deno.test("teardown", async () => {
  await pool.end();
  assertEquals(sent.length, 0);
});
