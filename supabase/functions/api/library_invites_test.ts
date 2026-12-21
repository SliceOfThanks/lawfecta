// Step 109e: four Library fixes (docs/briefs/step-109e-library-fixes.md). The invitation routes (send, a new link,
// cancel, the team read, remove by person, open and answer the link), the link's format, the token never kept in the
// table (only its hash), the switch library_areas off, and "What am I missing?" honouring playbooks.suggest_missing_max.
// The real handler and the local test database, with an OpenAI stand-in. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/library_invites_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash, sha256Hex } from "./lib/crypto.ts";
import { MISSING_SYSTEM, missingSystem } from "./lib/playbooks/ai.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const LAWFECTA = "sk-lawfecta" + "I".repeat(40); // rules-ok: a made-up test key
const sent: Array<{ system: string; user: string }> = [];
const answer = (content: string) => Response.json({ model: "gpt-test", choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
const EIGHT = Array.from({ length: 8 }, (_, i) => ({ title: "Suggested process " + (i + 1), why: "A firm like yours usually documents this." }));

const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.startsWith("https://api.openai.com/v1/chat/completions")) throw new Error("unexpected fetch " + url);
  const body = JSON.parse(String(init.body));
  const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
  sent.push({ system, user });
  // DELA answers with more than asked: the server cuts the list to the setting
  if (system.includes("lists the playbooks it already has")) return answer(JSON.stringify({ suggestions: EIGHT }));
  return answer(JSON.stringify(body.response_format ? { client_info: false, kinds: [] } : {}));
}) as typeof fetch;

const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: "library-invites-test-secret-0123456789" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
  }), deps);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function member(n: number, plan: string): Promise<M> {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Invite " + n, `li${n}-${RUN}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const setSwitch = (key: string, state: string) => pool.query("update feature_switches set state = $1 where key = $2", [state, key]);
const setSetting = (key: string, value: unknown) => pool.query("update settings set value = $2 where key = $1", [key, JSON.stringify(value)]);
const SWITCHES = ["ai_generation", "playbook_library", "library_areas", "byok"];
const SETTINGS = ["site.url", "playbooks.suggest_missing_max", "access.mode"];
const saved: Record<string, string> = {};
const savedSettings: Record<string, unknown> = {};
let own: M, ed: M, fl: M, out: M;
let org = "";
const tokenOf = (link: string) => new URL(link).searchParams.get("lib_invite") ?? "";

Deno.test("setup", async () => {
  for (const k of SWITCHES) saved[k] = (await one("select state from feature_switches where key = $1", [k])).state;
  for (const k of SETTINGS) savedSettings[k] = (await one("select value from settings where key = $1", [k]))?.value;
  for (const k of ["ai_generation", "playbook_library"]) await setSwitch(k, "everyone");
  await setSwitch("library_areas", "off");
  await setSwitch("byok", "off");
  await setSetting("site.url", "https://www.lawfecta.co/");
  [own, ed, out] = [await member(1, "att_business"), await member(2, "att_pro"), await member(3, "att_pro")];
  fl = await member(4, "fl_plus");
  org = (await one("select dela_side_org($1, 'attorney') o", [own.id])).o;
  await pool.query("update organizations set name = 'Invite Legal' where id = $1", [org]);
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member') on conflict do nothing", [org, ed.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $3)", [org, ed.id, own.id]);
});

Deno.test("the prompt carries the number; the older prompt still says 8", () => {
  assert(missingSystem(5).includes("Suggest up to 5 ") && missingSystem(5).includes("Never suggest more than 5."));
  assert(MISSING_SYSTEM.includes("Suggest up to 8 "), "older callers keep the prompt they had");
});

Deno.test("What am I missing? gives at most playbooks.suggest_missing_max suggestions", async () => {
  sent.length = 0;
  const r = await call("POST", "/playbooks/missing", own.token, { org_id: org, request_id: "li-m1-" + RUN });
  assertEquals(r.body.ok, true, JSON.stringify(r.body));
  assertEquals(r.body.suggestions.length, 5, "eight answered, five kept");
  assertEquals(r.body.suggestions[0], { title: "Suggested process 1", why: "A firm like yours usually documents this." });
  assert(sent[0].system.includes("Suggest up to 5 ") && sent[0].user.includes("Suggest at most 5."), "the model is told the number");
  await setSetting("playbooks.suggest_missing_max", 3);
  const r3 = await call("POST", "/playbooks/missing", own.token, { org_id: org, request_id: "li-m2-" + RUN });
  assertEquals(r3.body.suggestions.length, 3, "the setting is read when it runs");
  assert(sent.at(-1)!.system.includes("Suggest up to 3 "));
  await setSetting("playbooks.suggest_missing_max", 50);
  const r8 = await call("POST", "/playbooks/missing", own.token, { org_id: org, request_id: "li-m3-" + RUN });
  assertEquals(r8.body.suggestions.length, 8, "kept at 8 at most");
  await setSetting("playbooks.suggest_missing_max", savedSettings["playbooks.suggest_missing_max"]);
});

Deno.test("with library_areas off every administrator route answers not_available", async () => {
  await setSwitch("library_areas", "off");
  for (const [m, p, b] of [["GET", `/library/team?org=${org}`, undefined], ["POST", "/library/invite", { org_id: org, email: "a@example.com", role: "viewer" }],
    ["POST", "/library/invite/link", { org_id: org, invite_id: crypto.randomUUID() }], ["POST", "/library/invite/cancel", { org_id: org, invite_id: crypto.randomUUID() }],
    ["POST", "/library/member/remove", { org_id: org, person_id: ed.id }]] as const) {
    const r = await call(m, p, own.token, b);
    assertEquals(r.body, { ok: false, reason: "not_available" }, p);
  }
  assertEquals(Number((await one("select count(*) n from library_invites where org_id = $1", [org])).n), 0, "nothing was sent");
  // The older team routes keep working
  assertEquals((await call("GET", `/playbooks/team?org=${org}`, own.token)).body.ok, true);
});

Deno.test("send, the link, a new link, cancel, the team read", async () => {
  await setSwitch("library_areas", "everyone");
  const bad = await call("POST", "/library/invite", own.token, { org_id: org, email: "not an email", role: "viewer" });
  assertEquals(bad.body.reason, "bad_email");
  assertEquals((await call("POST", "/library/invite", ed.token, { org_id: org, email: "a@example.com", role: "viewer" })).body.reason, "administrator_only");
  const r = await call("POST", "/library/invite", own.token, { org_id: org, email: "Guest.One@Example.com", role: "viewer" });
  assertEquals(r.body.ok, true, JSON.stringify(r.body));
  assert(/^https:\/\/www\.lawfecta\.co\/dela\?tab=library&lib_invite=[A-Za-z0-9_-]{40,}$/.test(r.body.link), "the full link from site.url: " + r.body.link);
  const token = tokenOf(r.body.link);
  const row = await one("select * from library_invites where id = $1", [r.body.id]);
  assertEquals(row.email, "guest.one@example.com");
  assertEquals(row.token_hash, await sha256Hex("dela-verify:libinv:" + token), "only the hash is kept");
  assertEquals(Number((await one("select count(*) n from library_invites where token_hash like '%' || $1 || '%' or email like '%' || $1 || '%'", [token])).n), 0, "the token itself is not in the table");
  const mail = await one("select * from notifications where id = $1", [row.notification_id]);
  assertEquals([mail.channel, mail.to_email, mail.link, mail.title], ["email", "guest.one@example.com", "/dela?tab=library&lib_invite=" + token, "Invite Legal invited you to its Library on Lawfecta"]);

  const team = await call("GET", `/library/team?org=${org}`, own.token);
  assertEquals(team.body.ok, true);
  assertEquals(team.body.invites.map((x: any) => [x.email, x.role]), [["guest.one@example.com", "viewer"]]);
  assertEquals(team.body.members[0].person_id, ed.id);
  assertEquals((await call("GET", `/library/team?org=${org}`, ed.token)).body.invites, [], "an editor sees no invitations");

  const nl = await call("POST", "/library/invite/link", own.token, { org_id: org, invite_id: r.body.id });
  assertEquals(nl.body.ok, true);
  const token2 = tokenOf(nl.body.link);
  assert(token2 && token2 !== token, "a new token");
  assertEquals((await call("POST", "/library/invite/get", out.token, { token })).body.reason, "not_found", "the earlier link stops working");
  const got = await call("POST", "/library/invite/get", out.token, { token: token2 });
  assertEquals([got.body.state, got.body.firm, got.body.role, got.body.inviter], ["open", "Invite Legal", "viewer", "Invite 1"]);
  assert(!JSON.stringify(got.body).includes("guest.one"), "never the address");

  assertEquals((await call("POST", "/library/invite/cancel", own.token, { org_id: org, invite_id: r.body.id })).body.ok, true);
  assertEquals((await call("POST", "/library/invite/get", out.token, { token: token2 })).body.state, "canceled");
  assertEquals((await call("POST", "/library/invite/answer", out.token, { token: token2, accept: true })).body.reason, "invite_canceled");
  assertEquals((await call("GET", `/library/team?org=${org}`, own.token)).body.invites, []);
});

Deno.test("the invited person opens and answers the link, whatever their own switches; remove by person", async () => {
  const r = await call("POST", "/library/invite", own.token, { org_id: org, email: "someone@example.com", role: "viewer" });
  const token = tokenOf(r.body.link);
  // The invited person's own switches are off: the link still works
  await setSwitch("library_areas", "off");
  assertEquals((await call("POST", "/library/invite/get", fl.token, { token })).body.state, "open");
  assertEquals((await call("POST", "/library/invite/get", fl.token, {})).body.reason, "not_found");
  const a = await call("POST", "/library/invite/answer", fl.token, { token, accept: true });
  assertEquals([a.body.ok, a.body.org_id, a.body.role], [true, org, "viewer"], JSON.stringify(a.body));
  assertEquals((await one("select dela_pb_role($1, $2) r", [fl.id, org])).r, "viewer");
  assertEquals((await call("POST", "/library/invite/answer", fl.token, { token, accept: true })).body.duplicate, true);
  assertEquals((await call("POST", "/library/invite/answer", out.token, { token, accept: true })).body.reason, "invite_used");
  assertEquals((await call("POST", "/library/invite/get", own.token, { token })).body.state, "used");
  // Decline
  await setSwitch("library_areas", "everyone");
  const d = await call("POST", "/library/invite", own.token, { org_id: org, email: "other@example.com", role: "commenter" });
  await setSwitch("library_areas", "off");
  const dt = tokenOf(d.body.link);
  assertEquals((await call("POST", "/library/invite/answer", out.token, { token: dt, accept: false })).body.declined, true);
  assertEquals((await one("select status from library_invites where id = $1", [d.body.id])).status, "declined");
  // Remove by person
  assertEquals((await call("POST", "/library/member/remove", own.token, { org_id: org, person_id: fl.id })).body.reason, "not_available", "switch off");
  await setSwitch("library_areas", "everyone");
  assertEquals((await call("POST", "/library/member/remove", ed.token, { org_id: org, person_id: fl.id })).body.reason, "administrator_only");
  assertEquals((await call("POST", "/library/member/remove", own.token, { org_id: org, person_id: fl.id })).body.ok, true);
  assertEquals((await one("select dela_pb_role($1, $2) r", [fl.id, org])).r, null);
  assertEquals((await call("POST", "/library/member/remove", own.token, { org_id: org })).status, 400, "a person is needed");
});

Deno.test("teardown", async () => {
  for (const k of SWITCHES) await setSwitch(k, saved[k]);
  for (const k of SETTINGS) if (savedSettings[k] !== undefined) await setSetting(k, savedSettings[k]);
  await pool.end();
});
