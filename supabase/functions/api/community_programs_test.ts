// Step 148 (docs/briefs/step-148-community-programs.md): My Programs and program tools, through the real handler and
// the local test database. Both sides, the Team's routes refused to a member, a tool only on the website's own host,
// the purchase webhook (a wrong or missing secret, off, the same purchase twice, an unknown product, a refund under
// each rule) and the Heights job with a stand-in (it retries, and each enrollment shows its state).
//   deno test -A supabase/functions/api/community_programs_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { HeightsApi } from "./lib/heights/heights.ts";
import { purchasePayload } from "./lib/heights/heights.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

// Made-up values for the test only: no real secret is in this file
const HOOK = "test-only-webhook-value-0123456789";
const WORKER = "test-worker-secret-0123456789abcdef0123";
const sent: Array<{ what: string; email: string; id: string; kind: string }> = [];
let heightsFails = 0;
const heights: HeightsApi = {
  enroll: (s, t) => { if (heightsFails > 0) { heightsFails--; return Promise.resolve({ ok: false, error: "heights_busy" }); } sent.push({ what: "enroll", email: s.email, id: t.id, kind: t.kind }); return Promise.resolve({ ok: true }); },
  unenroll: (s, t) => { sent.push({ what: "unenroll", email: s.email, id: t.id, kind: t.kind }); return Promise.resolve({ ok: true }); },
};
const env = (k: string) => ({ AI_KEY_ENCRYPTION_SECRET: "programs-test-secret-0123456789", DELA_ORIGINS: "https://lawfecta.com", PROGRAMS_WEBHOOK_SECRET: HOOK, SUPABASE_URL: "https://project.supabase.test" } as Record<string, string>)[k] ?? "";
const deps: Deps = { rpc, env, fetch: (async () => new Response("{}", { status: 404 })) as typeof fetch, heights };
async function call(method: string, path: string, session: string, body?: unknown, d: Deps = deps) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), d);
  return { status: res.status, body: await res.json() };
}
async function hook(body: unknown, o: { secret?: string | null; query?: string; form?: boolean; d?: Deps } = {}) {
  const headers: Record<string, string> = { "content-type": o.form ? "application/x-www-form-urlencoded" : "application/json" };
  if (o.secret !== null && !o.query) headers["x-dela-webhook-secret"] = o.secret ?? HOOK;
  const res = await handle(new Request("http://localhost/functions/v1/api/programs/webhook" + (o.query ?? ""), { method: "POST", headers, body: o.form ? new URLSearchParams(body as Record<string, string>).toString() : JSON.stringify(body) }), o.d ?? deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const BD = await numberBlock();
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `prg${bd}@example.com`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const tag = "prg" + BD;
const SW = ["community", "community_hub", "community_programs"];
const SET = ["programs.purchase_webhook", "programs.heights_sync", "site.url"];
let att: M, fl: M, fl2: M, team: M;
let was: Array<{ key: string; state: string }> = [], wasSet: Array<{ key: string; value: unknown }> = [];
let prog = "", progAtt = "", group = "", tool = "", toolAtt = "";
const setTo = (key: string, value: unknown) => pool.query("update settings set value = $2::jsonb where key = $1", [key, JSON.stringify(value)]);
const sw = (key: string, state: string) => pool.query("update feature_switches set state = $2 where key = $1", [key, state]);

Deno.test("setup: an attorney, two freelancers and a Team member; the Team builds two programs", async () => {
  was = (await pool.query("select key, state from feature_switches where key = any($1)", [SW])).rows;
  wasSet = (await pool.query("select key, value from settings where key = any($1)", [SET])).rows;
  await pool.query("update feature_switches set state = 'everyone' where key = any($1)", [SW]);
  await setTo("site.url", "https://www.lawfecta.co"); await setTo("programs.purchase_webhook", false); await setTo("programs.heights_sync", false);
  att = await member(1, "att_pro", "Ann Attorney"); fl = await member(2, "fl_pro", "Fay Freelancer"); fl2 = await member(3, "fl_free", "Finn Freelancer"); team = await member(4, "att_pro", "Tess Team");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [team.id]);
  const p = await call("POST", "/admin/programs/save", team.token, { name: `Paratechnologist ${tag}`, summary: "Course lessons and the tools that go with them.", audience: "freelancer", bd_product_id: `${tag}-1`,
    heights_course_id: "course-77", heights_kind: "course", course_url: "https://courses.example/para", refund_rule: "keep", published: true });
  assert(p.body.ok, "the Team creates a program: " + JSON.stringify(p.body));
  prog = p.body.id;
  const p2 = await call("POST", "/admin/programs/save", team.token, { name: `Firm growth ${tag}`, audience: "attorney", bd_product_id: `${tag}-2`, refund_rule: "remove", published: true });
  progAtt = p2.body.id;
  const g = await call("POST", "/admin/programs/group", team.token, { program_id: prog, name: "Client onboarding" });
  assert(g.body.ok, "a heading: " + JSON.stringify(g.body));
  group = g.body.id;
  const t = await call("POST", "/admin/programs/tool", team.token, { program_id: prog, group_id: group, title: "Intake workflow builder", line: "Map a firm's intake steps.", path: "https://www.lawfecta.co/tools/intake-builder" });
  assert(t.body.ok && t.body.path === "/tools/intake-builder", "a tool, kept as its path: " + JSON.stringify(t.body));
  tool = t.body.id;
  toolAtt = (await call("POST", "/admin/programs/tool", team.token, { program_id: progAtt, title: "Firm scorecard", path: "/tools/scorecard" })).body.id;
  assert(toolAtt, "a tool on the attorney program");
});

Deno.test("a tool's page: only the website's own host, never another site or a javascript: link", async () => {
  for (const bad of ["https://evil.example/tool", "http://www.lawfecta.co/tools/x", "javascript:alert(1)", "//evil.example/x", "https://www.lawfecta.co@evil.example/x", "data:text/html,hi", "tools/no-slash"]) {
    const r = await call("POST", "/admin/programs/tool", team.token, { program_id: prog, title: "Bad tool", path: bad });
    assertEquals(r.body.reason, "page_not_on_site", "refused: " + bad);
    assertEquals(r.body.site_host, "www.lawfecta.co", "and the answer names the website's host from the setting");
  }
  assertEquals((await one("select count(*)::int n from program_tools where title = 'Bad tool'")).n, 0, "none of them was saved");
  for (const bad of ["http://courses.example/x", "javascript:alert(1)"]) assertEquals((await call("POST", "/admin/programs/save", team.token, { id: prog, course_url: bad })).body.reason, "course_link_bad", "a course link must be https: " + bad);
});

Deno.test("a member is refused every Team route", async () => {
  const gets = ["/admin/programs", "/admin/programs/one?id=" + prog];
  for (const path of gets) for (const m of [att, fl]) {
    const no = await call("GET", path, m.token);
    assert(no.status === 403, "a member is refused " + path);
    assert(!JSON.stringify(no.body).includes(tag), "and sees no program");
  }
  const posts: Array<[string, Record<string, unknown>]> = [["/admin/programs/save", { name: "Mine " + tag }], ["/admin/programs/group", { program_id: prog, name: "Mine" }],
    ["/admin/programs/tool", { program_id: prog, title: "Mine", path: "/mine" }], ["/admin/programs/enroll", { program_id: prog, action: "enroll", member: String(fl.bd), note: "Let me in" }],
    ["/admin/programs/purchase", { id: crypto.randomUUID(), action: "retry" }], ["/admin/programs/heights", { program_id: prog, person_id: fl.id }]];
  for (const [path, body] of posts) assertEquals((await call("POST", path, fl.token, body)).status, 403, "a member is refused " + path);
  assertEquals((await one("select count(*)::int n from program_enrollments where program_id = $1", [prog])).n, 0, "nobody enrolled themselves");
  assertEquals((await call("GET", "/community/programs", "ds_not_a_session")).status, 401, "and a visitor who is not signed in is refused");
});

Deno.test("My Programs: the calm empty state, then enrolled by hand", async () => {
  const none = await call("GET", "/community/programs", fl.token);
  assert(none.body.ok && none.body.on && none.body.programs.length === 0, "a member with no program gets an empty list: " + JSON.stringify(none.body));
  assertEquals((await call("POST", "/admin/programs/enroll", team.token, { program_id: prog, action: "enroll", member: String(fl.bd), note: "" })).body.reason, "note_needed", "the Team must write a note");
  const e = await call("POST", "/admin/programs/enroll", team.token, { program_id: prog, action: "enroll", member: `PRG${fl.bd}@example.com`, note: "Paid by invoice 12" });
  assert(e.body.ok && e.body.right_side === true, "the Team enrolls the freelancer by email: " + JSON.stringify(e.body));
  assert((await call("POST", "/admin/programs/enroll", team.token, { program_id: prog, action: "enroll", member: String(fl.bd), note: "Paid by invoice 12" })).body.unchanged, "a second time changes nothing");
  assert((await call("POST", "/admin/programs/enroll", team.token, { program_id: progAtt, action: "enroll", member: String(att.bd), note: "Founding member" })).body.ok, "and the attorney in the attorney program");
  const mine = await call("GET", "/community/programs", fl.token);
  assert(mine.body.programs.length === 1 && mine.body.programs[0].id === prog && mine.body.programs[0].tools === 1 && mine.body.programs[0].course === true, "the freelancer now has one program: " + JSON.stringify(mine.body));
  assert(!JSON.stringify(mine.body).includes("/tools/") && !JSON.stringify(mine.body).includes("courses.example"), "the list carries no tool address and no course link");
  const page = await call("GET", "/community/programs/one?id=" + prog, fl.token);
  assert(page.body.ok && page.body.program.course_url === "https://courses.example/para" && page.body.groups.length === 1 && page.body.groups[0].name === "Client onboarding" && page.body.groups[0].tools[0].title === "Intake workflow builder",
    "the program page: the course link and the tools under their heading: " + JSON.stringify(page.body));
  assert(!JSON.stringify(page.body).includes("/tools/"), "still no tool address");
  const open = await call("GET", "/community/programs/tool?id=" + tool, fl.token);
  assert(open.body.ok && open.body.url === "https://www.lawfecta.co/tools/intake-builder" && open.body.wait_seconds === 15 && open.body.tool.program_id === prog, "the tool's address, made from the site setting and the path: " + JSON.stringify(open.body));
  const tools = await call("GET", "/community/programs/tools", fl.token);
  assert(tools.body.on && tools.body.programs.length === 1 && tools.body.programs[0].tools.length === 1 && !JSON.stringify(tools.body).includes("/tools/"), "My tools lists the member's own tools");
});

Deno.test("misuse: a member who is not enrolled, and an attorney, get no program, no tool and no link", async () => {
  for (const m of [fl2, att]) {
    const page = await call("GET", "/community/programs/one?id=" + prog, m.token);
    assertEquals(page.body.reason, "not_found", "the program page is refused");
    assert(!JSON.stringify(page.body).includes("Intake"), "with nothing of it in the answer");
    const link = await call("GET", "/community/programs/tool?id=" + tool, m.token);
    assert(link.body.reason === "not_found" && !("url" in link.body), "the tool link is refused");
    assert(!JSON.stringify((await call("GET", "/community/programs/tools", m.token)).body).includes("Intake"), "and My tools does not list it");
  }
  assertEquals((await call("GET", "/community/programs/one?id=" + crypto.randomUUID(), fl2.token)).body.reason, "not_found", "the same answer for a program that does not exist");
  assertEquals((await call("GET", "/community/programs/one?id=not-an-id", fl2.token)).status, 400, "a made-up id is refused");
  const attTools = await call("GET", "/community/programs/tools", att.token);
  assert(attTools.body.programs.length === 1 && attTools.body.programs[0].id === progAtt, "the attorney's My tools holds only the attorney's own program");
  assertEquals((await call("GET", "/community/programs/tool?id=" + toolAtt, fl.token)).body.reason, "not_found", "and a freelancer cannot open the attorney's tool");
});

Deno.test("the switch off: nothing shows, with either switch", async () => {
  for (const key of ["community_programs", "community_hub"]) {
    await sw(key, "off");
    const mine = await call("GET", "/community/programs", fl.token);
    assert(mine.body.on === false && mine.body.programs.length === 0, key + " off: My Programs is empty");
    assertEquals((await call("GET", "/community/programs/one?id=" + prog, fl.token)).body.reason, "not_open", key + " off: no program page");
    assert(!("url" in (await call("GET", "/community/programs/tool?id=" + tool, fl.token)).body), key + " off: no tool link");
    assertEquals((await call("GET", "/community/programs/tools", fl.token)).body.programs.length, 0, key + " off: My tools is empty");
    await sw(key, "everyone");
  }
  // On for the Lawfecta Team only: a member is still out
  await sw("community_programs", "staff");
  assertEquals((await call("GET", "/community/programs", fl.token)).body.on, false, "at 'staff' a member sees nothing");
  await sw("community_programs", "everyone");
});

Deno.test("the purchase webhook: the secret, off, the same purchase twice, an unknown product", async () => {
  const buy = { order_id: `${tag}-A`, product_id: `${tag}-1`, user_id: String(fl2.bd), card_number: "4242424242424242", email: "buyer@example.com" };
  assertEquals((await hook(buy, { secret: null })).status, 401, "no secret: refused");
  assertEquals((await hook(buy, { secret: "wrong-value-wrong-value-wrong-12" })).status, 401, "a wrong secret: refused");
  // Fix (AI review, issue 147): the secret counts in the header only. In the address it would be written to request logs.
  assertEquals((await hook(buy, { secret: null, query: "?k=" + HOOK })).status, 401, "the right secret in the address, with no header: refused");
  const noSecret: Deps = { ...deps, env: (k) => k === "PROGRAMS_WEBHOOK_SECRET" ? "" : env(k) };
  assertEquals((await hook(buy, { secret: "", d: noSecret })).status, 401, "with no secret set in Supabase, nobody gets in, an empty value included");
  const off = await hook(buy);
  assert(off.status === 200 && off.body.ok === false && off.body.reason === "off", "the right secret while the setting is off: nothing happens: " + JSON.stringify(off.body));
  assertEquals((await one("select count(*)::int n from program_purchases where purchase_id = $1", [`${tag}-A`])).n, 0, "and nothing is kept");
  await setTo("programs.purchase_webhook", true);
  const first = await hook(buy);
  assert(first.body.ok && first.body.state === "enrolled", "a purchase enrolls the buyer: " + JSON.stringify(first.body));
  const row = await one("select state, payload from program_purchases where purchase_id = $1 and event = 'purchase'", [`${tag}-A`]);
  assert(row.state === "enrolled" && row.payload.order_id === `${tag}-A` && !("card_number" in row.payload) && row.payload.email === "(not kept)", "the report is kept without anything that looks like a card, and without the buyer's email: " + JSON.stringify(row.payload));
  assert((await call("GET", "/community/programs", fl2.token)).body.programs.some((x: { id: string }) => x.id === prog), "the buyer now has the program");
  const how = (await call("GET", "/admin/programs/one?id=" + prog, team.token)).body.enrollments.find((x: { person_id: string }) => x.person_id === fl2.id);
  assert(how.source === "purchase" && how.active && how.heights_state === "not_sent", "the Team sees it came from a purchase, Heights not sent: " + JSON.stringify(how));
  const again = await hook(buy);
  assert(again.body.ok && again.body.duplicate === true, "the same purchase a second time changes nothing: " + JSON.stringify(again.body));
  assertEquals((await one("select count(*)::int n from program_enrollment_events where program_id = $1 and person_id = $2", [prog, fl2.id])).n, 1, "one history record only");
  // A form instead of JSON, an unknown product, an unknown member: each is kept for the Team
  const unknown = await hook({ order_id: `${tag}-B`, product_id: `${tag}-nope`, user_id: String(fl2.bd) }, { form: true });
  assert(unknown.body.ok && unknown.body.state === "look", "an unknown product is kept, not dropped: " + JSON.stringify(unknown.body));
  const stranger = await hook({ order_id: `${tag}-C`, product_id: `${tag}-1`, user_id: String(BD + 900) });
  assertEquals(stranger.body.state, "look", "an unknown member is kept too");
  const noId = await hook({ product_id: `${tag}-1`, user_id: String(BD + 901) });
  assertEquals(noId.body.state, "look", "a report with no purchase id is kept under an id made from what it says");
  assert((await hook({ product_id: `${tag}-1`, user_id: String(BD + 901) })).body.duplicate, "and the same report again is the same one");
  const list = await call("GET", "/admin/programs", team.token);
  const mineLook = list.body.look.filter((x: { purchase_id: string; product_id: string }) => x.purchase_id.startsWith(tag) || x.product_id.startsWith(tag));
  assert(mineLook.length === 3 && mineLook.some((x: { reason: string }) => x.reason === "unknown_product") && mineLook.some((x: { reason: string }) => x.reason === "unknown_member"), "the Team's list holds all three: " + JSON.stringify(mineLook));
  assert(list.body.webhook_secret_set === true && list.body.heights_key_set === false && list.body.webhook_address === "https://project.supabase.test/functions/v1/api/programs/webhook" && !JSON.stringify(list.body).includes(HOOK),
    "the page learns whether each secret is set and the webhook's address, never a secret's value");
  const look = mineLook.find((x: { reason: string }) => x.reason === "unknown_product");
  assertEquals((await call("POST", "/admin/programs/purchase", team.token, { id: look.id, action: "handled", note: "" })).body.reason, "note_needed", "handling needs a note");
  assertEquals((await call("POST", "/admin/programs/purchase", team.token, { id: look.id, action: "handled", note: "A test order" })).body.state, "handled", "the Team marks it handled");
  await assertRejectsOversize();
});
async function assertRejectsOversize() {
  const res = await handle(new Request("http://localhost/functions/v1/api/programs/webhook", { method: "POST", headers: { "x-dela-webhook-secret": HOOK }, body: "x".repeat(70 * 1024) }), deps);
  assertEquals(res.status, 413, "a report that is far too large is refused");
  await res.body?.cancel();
}

Deno.test("a refund follows the program's rule: keep access, or remove access", async () => {
  const kept = await hook({ order_id: `${tag}-A`, product_id: `${tag}-1`, user_id: String(fl2.bd), status: "refunded" });
  assertEquals(kept.body.state, "refund_kept", "keep access: " + JSON.stringify(kept.body));
  assert((await call("GET", "/community/programs/one?id=" + prog, fl2.token)).body.ok, "the member still opens the program");
  const buy = await hook({ order_id: `${tag}-D`, product_id: `${tag}-2`, user_id: String(att.bd) });
  assertEquals(buy.body.state, "enrolled", "a purchase of the attorney program");
  const gone = await hook({ order_id: `${tag}-D`, product_id: `${tag}-2`, user_id: String(att.bd), event: "refund" });
  assertEquals(gone.body.state, "refund_removed", "remove access: " + JSON.stringify(gone.body));
  assertEquals((await call("GET", "/community/programs/one?id=" + progAtt, att.token)).body.reason, "not_found", "the member no longer opens the program");
  assertEquals((await call("GET", "/community/programs/tool?id=" + toolAtt, att.token)).body.reason, "not_found", "nor its tool");
  const hist = (await call("GET", "/admin/programs/one?id=" + progAtt, team.token)).body;
  assert(hist.events[0].action === "remove" && hist.events[0].source === "refund" && hist.events.length === 2 && hist.enrollments[0].active === false, "the removal is a new record in the history: " + JSON.stringify(hist.events));
  assert((await hook({ order_id: `${tag}-D`, product_id: `${tag}-2`, user_id: String(att.bd), event: "refund" })).body.duplicate, "the same refund twice changes nothing");
});

Deno.test("Heights: off sends nothing; on, the job retries and each enrollment shows its state", async () => {
  assertEquals(sent.length, 0, "with the Heights setting off, nothing above was sent to Heights");
  assertEquals((await call("POST", "/admin/programs/heights", team.token, { program_id: prog, person_id: fl.id })).body.reason, "heights_off", "and 'Send to Heights again' says it is off");
  await setTo("programs.heights_sync", true);
  await pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
  const work = () => handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), deps).then((r) => r.body?.cancel());
  const state = async (p: string, m: M) => await one("select heights_state s, heights_reason r, heights_want w from program_enrollments where program_id = $1 and person_id = $2", [p, m.id]);
  heightsFails = 1;
  assert((await call("POST", "/admin/programs/heights", team.token, { program_id: prog, person_id: fl.id })).body.ok, "the Team sends one enrollment again");
  for (let i = 0; i < 20 && (await state(prog, fl)).s === "not_sent"; i++) await work();
  const bad = await state(prog, fl);
  assert(bad.s === "problem" && bad.r === "heights_busy", "a failed try shows 'problem' with the reason: " + JSON.stringify(bad));
  // The job is kept for another try; bring its time forward
  await pool.query("update jobs set run_at = now() where kind = 'heights_sync' and status = 'delayed' and person_id = $1", [fl.id]);
  for (let i = 0; i < 20 && (await state(prog, fl)).s !== "sent"; i++) await work();
  assertEquals((await state(prog, fl)).s, "sent", "the next try goes through and shows 'sent'");
  assert(sent.some((x) => x.what === "enroll" && x.email === `prg${fl.bd}@example.com` && x.id === "course-77" && x.kind === "course"), "Heights was asked to enroll the member's Lawfecta email in the program's course: " + JSON.stringify(sent));
  // A removal by hand while Heights is on: the unenroll goes out by itself
  assert((await call("POST", "/admin/programs/enroll", team.token, { program_id: prog, action: "remove", person_id: fl.id, note: "Asked to leave" })).body.ok, "the Team removes the member");
  for (let i = 0; i < 20 && (await state(prog, fl)).s !== "sent"; i++) await work();
  assert(sent.some((x) => x.what === "unenroll" && x.email === `prg${fl.bd}@example.com`), "Heights was asked to take the member out");
  assertEquals((await call("GET", "/community/programs/one?id=" + prog, fl.token)).body.reason, "not_found", "and the member lost the program at once");
  // Without the real connection (no stand-in), a try shows the plain reason and is not repeated
  const bare: Deps = { ...deps, heights: undefined };
  await call("POST", "/admin/programs/enroll", team.token, { program_id: prog, action: "enroll", person_id: fl.id, note: "Back again" });
  const workBare = () => handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), bare).then((r) => r.body?.cancel());
  for (let i = 0; i < 20 && (await state(prog, fl)).s === "not_sent"; i++) await workBare();
  const nc = await state(prog, fl);
  assert(nc.s === "problem" && nc.r === "heights_not_connected", "until the connection is written, the state says so: " + JSON.stringify(nc));
  assertEquals((await one("select count(*)::int n from jobs where kind = 'heights_sync' and person_id = $1 and status in ('queued', 'delayed', 'running')", [fl.id])).n, 0, "and the job does not keep trying");
});

Deno.test("what is kept of a purchase report", () => {
  const p = purchasePayload({ order_id: "1", card_last4: "4242", cc_number: "4111", exp_date: "12/30", Password: "x", api_key: "y", nested: { a: 1 }, product_id: "z".repeat(500), n: 5,
    amount: "49.00", paid_amount: "49.00", total: 4900, buyer_email: "a@test.invalid", user_email: "a@test.invalid", phone: "555", memberId: 77, event: "purchase" });
  assertEquals(Object.keys(p).sort(), ["amount", "buyer_email", "event", "memberId", "n", "order_id", "paid_amount", "phone", "product_id", "total", "user_email"], "no card, password or key field, no nested value");
  assertEquals(p.product_id.length, 200, "long values are cut");
  assertEquals([p.order_id, p.memberId, p.event], ["1", "77", "purchase"], "what identifies the purchase is kept");
  for (const k of ["amount", "paid_amount", "total", "buyer_email", "user_email", "phone", "n"]) assertEquals(p[k], "(not kept)", "no amount and nothing personal is kept: " + k);
});

Deno.test("cleanup", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  for (const w of wasSet) await pool.query("update settings set value = $2::jsonb where key = $1", [w.key, JSON.stringify(w.value)]);
  await pool.query("update jobs set status = 'cancelled' where kind = 'heights_sync' and status in ('queued', 'delayed')").catch(() => null);
  await pool.end();
});
