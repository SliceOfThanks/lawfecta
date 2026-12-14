// The gaps the AI reviews 66, 67 and 68 listed for the document page, on the server (the guiding chat has its own
// file). Limits are read from Settings (migration 0342), never typed in code; two requests at the same moment give one
// result; a blocked document is refused when the server is asked directly; someone who reads only changes nothing;
// another firm, a freelancer and a bad login get the exact refusal; a guest from outside the firm is given no names;
// the "rules and deadlines" check on Timing; role names with a dash, in the browser and on the server.
// Through the real api and database. Every setting and switch this file changes is put back in "teardown".
// Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/doc_gaps_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { memberBlock } from "../../../tests/lib/bd_ids.ts";
import { SHEET_LIMITS } from "../../../tests/lib/doc_limits.ts";
import { checkDoc, docLimits, normalizeDoc, removeRole, renameRole, roleUses, setDocLimits, type CheckContext } from "./lib/documents/model.ts";
import { normalizeMilestones } from "./lib/gigs/model.ts";

const LAWFECTA = "sk-lawfecta" + "G".repeat(40); // rules-ok: a made-up test key
let draftAnswer: Record<string, unknown> = {};
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content);
    let out: unknown = {};
    if (system.includes("document assistant inside Lawfecta, writing one")) out = draftAnswer;
    else if (system.includes("public version of a Flex Gig")) out = { title: "Close a matter", task: "Close the matter.", outcome: "The matter is closed.", steps: ["Check the balance."], tools: ["Clio"], timing: "", state: "", practice_area: "", skills: [] };
    else if (body.response_format && system.includes("legal operations tool")) out = { client_info: false, kinds: [] };
    return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const storage: Storage = { signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.reject(new Error("missing")), remove: () => Promise.resolve(), put: () => Promise.resolve() };
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() };
}
// deno-lint-ignore no-explicit-any
const one = async (q: string, a: unknown[] = []): Promise<any> => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
const BD = await memberBlock(); // this file's own website member numbers (tests/lib/bd_ids.ts)
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `gaps${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const STEPS = ["Check the trust balance in Clio.", "Send the closing letter.", "Approve the file for archiving."];
const sopDraft = (title: string) => ({ document: { type: "sop", title, lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Do " + title.toLowerCase() + ".", scope: "Every matter.",
  trigger: "The work is asked for.", before_you_start: ["Access to Clio"], timing: "Within 1 business day.", quality_check: ["The result is in the matter notes"], done_when: "The result is recorded.", saved_in: "Clio",
  related_links: [{ label: "Matter checklist", url: "" }], decisions: [{ if: "something is unusual", then: "Send it to the attorney.", attorney_decides: true, escalate_to: "Attorney" }],
  steps: STEPS.map((text, i) => ({ text, raci: i === 2 ? { Attorney: "R,A" } : { Paralegal: "R,A" }, role: i === 2 ? "Attorney" : "Paralegal", menu_path: "Clio > Matters" })) }, questions: [], notices: [] });
async function draft(who: M, o: string, title: string, rid: string): Promise<string> {
  draftAnswer = sopDraft(title);
  const r = (await call("POST", "/documents/draft", who.token, { org_id: o, type: "sop", request_id: rid, answers: { name: title, trigger: "The work is asked for", done: "Recorded", roles: ["Attorney", "Paralegal"], systems: ["Clio"], timing: "1 day", attorney_steps: "none", problems: "none" } })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  return r.id;
}
const get = async (who: M, id: string) => (await call("GET", "/playbooks/get?id=" + id, who.token)).body;
// deno-lint-ignore no-explicit-any
async function saveRaw(who: M, id: string, change: (b: any) => void) {
  const cur = await get(who, id);
  const body = JSON.parse(JSON.stringify(cur.body));
  change(body);
  return (await call("POST", "/playbooks/save", who.token, { id, base_version: cur.playbook.version, body, note: "" })).body;
}
// deno-lint-ignore no-explicit-any
async function save(who: M, id: string, change: (b: any) => void) { const r = await saveRaw(who, id, change); assertEquals(r.ok, true, JSON.stringify(r)); return r; }
const firmBody = (owner: M) => ({ size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] },
  roles: [{ name: "Attorney", kind: "attorney", person_id: owner.id }, { name: "Paralegal", kind: "staff" }, { name: "Outsourced freelancer", kind: "freelancer" }] });
const setTo = (key: string, v: unknown) => pool.query("update settings set value = $2::jsonb where key = $1", [key, JSON.stringify(v)]);
const LIMIT_KEYS = ["documents.roles.max", "documents.roles.name_max_chars", "documents.firm_roles.max", "documents.time_rules.max", "documents.triggers.max", "gig.milestones.max"];
const SWITCHES = ["document_standard", "playbook_library", "flex_gigs", "engagements", "ai_generation", "profiles", "library_areas", "document_editor_v2", "handoff_kit"];

let att: M, mate: M, viewer: M, guest: M, other: M, fl: M;
let org = "", org2 = "", A = "", B = "", C = "", X = "";
// deno-lint-ignore no-explicit-any
let switchesWas: any[] = [], settingsWas: any[] = [];

Deno.test("setup", async () => {
  switchesWas = (await pool.query("select key, state from feature_switches where key = any ($1)", [SWITCHES])).rows;
  settingsWas = (await pool.query("select * from settings where key = any ($1)", [[...LIMIT_KEYS, "verify.freelancer_linkedin"]])).rows;
  await pool.query("update feature_switches set state = 'everyone' where key = any ($1)", [SWITCHES]);
  await pool.query("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
  att = await member(1, "att_business", "Ada Owner"); mate = await member(2, "att_free", "Maria Lopez"); viewer = await member(3, "att_free", "Vic Viewer");
  guest = await member(4, "att_free", "Gil Guest"); other = await member(5, "att_pro", "Otto Other"); fl = await member(6, "fl_plus", "Fran Free");
  for (const m of [att, other]) {
    await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Gaps Legal\",\"practice_areas\":[\"Family law\"]}', '{}', 100)", [m.id]);
    await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [m.id, "G" + m.bd]);
    await pool.query("select dela_profile_refresh($1, 'attorney')", [m.id]);
  }
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  org2 = (await one("select dela_side_org($1, 'attorney') o", [other.id])).o;
  // Maria edits and Vic reads, both in the firm. Gil is a guest from outside the firm, invited to read the real way
  // (the Library's "Team" card, further down): that is what a guest is in the database, whatever a test writes by hand.
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member'), ($1, $3, 'member') on conflict do nothing", [org, mate.id, viewer.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $4), ($1, $3, 'viewer', $4)", [org, mate.id, viewer.id, att.id]);
  assertEquals((await call("POST", "/documents/firm", att.token, firmBody(att))).body.ok, true);
  assertEquals((await call("POST", "/documents/firm", other.token, firmBody(other))).body.ok, true);
  A = await draft(att, org, "Close a matter", "ga1");
  B = await draft(att, org, "Bill a matter", "gb1");
  C = await draft(att, org, "Archive the file", "gc1");
  X = await draft(other, org2, "Secret merger intake", "gx1");
  assertEquals((await call("POST", "/playbooks/team", att.token, { org_id: org, bd_member_id: guest.bd, role: "viewer" })).body.ok, true, "the administrator invites the guest to read");
  assertEquals(await one("select role, guest from library_roles where org_id = $1 and person_id = $2 and removed_at is null", [org, guest.id]), { role: "viewer", guest: true }, "an invited reader is a guest of the Library");
  await pool.query("update playbooks set area_key = (select key from library_area_catalog where default_enabled order by sort limit 1) where org_id = any ($1::uuid[])", [[org, org2]]);
  for (const id of [A, B, C]) assertEquals((await get(att, id)).check.blocking, 0, "the draft has nothing that blocks");
});

// ---------- Limits are settings, not numbers in code (reviews 67 and 68, Payments and limits) ----------
Deno.test("limits: each one is a setting that holds the number the code had, and the code holds no number of its own", async () => {
  const rows = (await pool.query("select key, value, status from settings where key = any ($1)", [LIMIT_KEYS])).rows;
  assertEquals(Object.fromEntries(rows.map((r: { key: string; value: unknown }) => [r.key, r.value])), { "documents.roles.max": 20, "documents.roles.name_max_chars": 60, "documents.firm_roles.max": 30,
    "documents.time_rules.max": 30, "documents.triggers.max": 20, "gig.milestones.max": 8 }, "the six settings, each with the number the code had before");
  assertEquals(rows.map((r: { status: string }) => r.status).join(""), "RRRRRR", "each is recorded as proposed, waiting for the owner");
  assertEquals(SHEET_LIMITS, { roles: 20, role_chars: 60, time_rules: 30, triggers: 20, firm_roles: 30, gig_milestones: 8 }, "config/decisions.json says the same");
  assertEquals(await rpc("dela_doc_limits", {}), { roles: 20, role_chars: 60, firm_roles: 30, time_rules: 30, triggers: 20, gig_milestones: 8 });
  // The model applies what it is handed and nothing else
  const many = { schema: 2, type: "sop", title: "T", roles: Array.from({ length: 40 }, (_, i) => "Role " + (i + 1) + " " + "x".repeat(80)), time_rules: Array.from({ length: 40 }, (_, i) => ({ do: "Do " + i })), triggers: Array.from({ length: 40 }, (_, i) => "Start " + i) };
  setDocLimits(null);
  let b = normalizeDoc(many);
  assertEquals([b.roles.length, b.roles[0].length > 60, b.time_rules.length, b.triggers.length], [40, true, 40, 40], "with no limit handed over the model cuts nothing: it has no number of its own");
  setDocLimits({ roles: 3, role_chars: 9, time_rules: 2, triggers: 1 });
  b = normalizeDoc(many);
  assertEquals([b.roles, b.time_rules.length, b.triggers.length], [["Role 1 xx", "Role 2 xx", "Role 3 xx"], 2, 1], "and it cuts at the numbers it is handed");
  assertEquals(docLimits(), { roles: 3, role_chars: 9, time_rules: 2, triggers: 1 });
  assertEquals(setDocLimits({ roles: 0, role_chars: "60", time_rules: 2.5, triggers: -1 }), { roles: Infinity, role_chars: Infinity, time_rules: Infinity, triggers: Infinity }, "a value that is not a whole number above zero is not a limit");
  setDocLimits(SHEET_LIMITS);
  assertEquals(normalizeMilestones(Array.from({ length: 12 }, (_, i) => ({ title: "M" + i })), 8).length, 8);
  assertEquals(normalizeMilestones(Array.from({ length: 12 }, (_, i) => ({ title: "M" + i })), 3).map((m) => m.title), ["M0", "M1", "M2"], "milestones are cut at the number passed in");
  // No typed number is left where the review found them
  const model = await Deno.readTextFile(new URL("./lib/documents/model.ts", import.meta.url)), app = await Deno.readTextFile(new URL("./app.ts", import.meta.url));
  const gigs = await Deno.readTextFile(new URL("./lib/gigs/model.ts", import.meta.url));
  assert(!model.includes("ROLES_CEILING") && !app.includes("ROLES_CEILING") && !/const out = v\.slice\(0, \d+\)/.test(model), "the document model has no typed limit for roles, time rules or triggers");
  assert(!app.includes("Array.from({ length: 100 }") && !/slice\(0, 8\)/.test(gigs), "the most milestones is not found by counting made-up milestones any more");
  for (const fn of ["dela_doc_firm_role_add", "dela_doc_firm_save", "dela_doc_firm_save_side"]) {
    const src = (await one("select pg_get_functiondef(p.oid) d from pg_proc p where p.proname = $1", [fn])).d as string;
    assert(src.includes("documents.firm_roles.max") && !/>= 30|limit 30|'max', 30|, 60\)/.test(src), fn + " reads its limits from the settings");
  }
});

Deno.test("limits: the api follows the settings on the same request, and the screens are told the number", async () => {
  let r = (await call("GET", "/documents/role-categories", att.token)).body;
  assertEquals([r.max_roles, r.max_role_chars], [20, 60], "the role picker is told the numbers");
  let d = await get(att, A);
  assertEquals([d.max_roles, d.max_role_chars], [20, 60], "an open document carries them too");
  // 25 roles, a long name, 35 time rules and 25 triggers: cut at the settings' numbers, as before
  const big = (b: any) => { // deno-lint-ignore-line no-explicit-any
    b.roles = [...b.roles, ...Array.from({ length: 23 }, (_, i) => "Extra role " + (i + 1)), "L" + "o".repeat(80) + "ng"];
    b.time_rules = Array.from({ length: 35 }, (_, i) => ({ after: { kind: "text", text: "the matter ends" }, amount: i + 1, unit: "days", do: "Do thing " + (i + 1) + ".", who: "Paralegal", hard: false, source: { name: "", link: "" } }));
    b.triggers = Array.from({ length: 25 }, (_, i) => ({ kind: "event", text: "Start " + (i + 1) + "." }));
  };
  await save(att, C, big);
  d = await get(att, C);
  assertEquals([d.body.roles.length, d.body.time_rules.length, d.body.triggers.length, d.body.roles.every((x: string) => x.length <= 60)], [20, 30, 20, true], "today's numbers: 20 roles, 30 time rules, 20 triggers, 60 characters");
  // The Team changes the settings: the very next request follows them, with no new code
  await setTo("documents.roles.max", 4); await setTo("documents.roles.name_max_chars", 12); await setTo("documents.time_rules.max", 2); await setTo("documents.triggers.max", 1);
  r = (await call("GET", "/documents/role-categories", att.token)).body;
  assertEquals([r.max_roles, r.max_role_chars], [4, 12]);
  await save(att, C, (b) => { big(b); b.title = "Archive the file again"; });
  d = await get(att, C);
  assertEquals([d.max_roles, d.max_role_chars, d.body.roles.length, d.body.time_rules.length, d.body.triggers.length, d.body.roles.every((x: string) => x.length <= 12)], [4, 12, 4, 2, 1, true], "a save is cut at the new numbers: " + JSON.stringify(d.body.roles));
  await setTo("documents.roles.max", 22);
  await save(att, B, (b) => { b.roles = [...b.roles, ...Array.from({ length: 30 }, (_, i) => "R" + (i + 1))]; });
  assertEquals((await get(att, B)).body.roles.length, 22, "a higher number is followed too");
  await save(att, B, (b) => { b.roles = ["Attorney", "Paralegal"]; });
  for (const k of ["documents.roles.max", "documents.roles.name_max_chars", "documents.time_rules.max", "documents.triggers.max"]) await setTo(k, settingsWas.find((s) => s.key === k).value);

  // "Save this role for the firm" and the firm profile read the same setting
  const n = (await one("select jsonb_array_length(body->'documents'->'roles') n from firm_profiles where org_id = $1", [org])).n;
  await setTo("documents.firm_roles.max", n);
  assertEquals((await call("POST", "/documents/firm/role", att.token, { org_id: org, name: "Bookkeeper", kind: "staff" })).body, { ok: false, reason: "too_many_roles", max: n }, "the profile is full at the setting's number, and the answer names it");
  await setTo("documents.firm_roles.max", n + 1);
  assertEquals((await call("POST", "/documents/firm/role", att.token, { org_id: org, name: "Bookkeeper", kind: "staff" })).body.ok, true);
  assertEquals((await call("POST", "/documents/firm/role", att.token, { org_id: org, name: "Law clerk", kind: "staff" })).body, { ok: false, reason: "too_many_roles", max: n + 1 });
  await setTo("documents.roles.name_max_chars", 5);
  await setTo("documents.firm_roles.max", 30);
  r = (await call("POST", "/documents/firm/role", att.token, { org_id: org, name: "Receptionist", kind: "staff" })).body;
  assertEquals([r.ok, r.roles.at(-1).name], [true, "Recep"], "the longest role name follows its setting");
  await setTo("documents.roles.name_max_chars", 60);
  await setTo("documents.firm_roles.max", 2);
  assertEquals((await call("POST", "/documents/firm", att.token, { ...firmBody(att), roles: [...firmBody(att).roles, { name: "Bookkeeper", kind: "staff" }] })).body.ok, true);
  assertEquals((await one("select body->'documents'->'roles' r from firm_profiles where org_id = $1", [org])).r.map((x: { name: string }) => x.name), ["Attorney", "Paralegal"], "saving the firm profile keeps the first roles up to the setting");
  await setTo("documents.firm_roles.max", 30);
  assertEquals((await call("POST", "/documents/firm", att.token, firmBody(att))).body.ok, true);
});

Deno.test("limits: the most milestones of a gig is its own setting", async () => {
  await save(att, A, (b) => { b.title = "Close a matter"; });
  assertEquals((await call("POST", "/playbooks/status", att.token, { id: A, action: "approve" })).body.ok, true);
  const ids = (await get(att, A)).body.steps.map((st: { id: string }) => st.id);
  // Three steps with three different doers would be two or three milestones: with the setting at 1 they are joined into one
  await setTo("gig.milestones.max", 1);
  let g = (await call("POST", "/gigs/draft", att.token, { budget_min: 300, budget_max: 600, playbook_id: A, request_id: "gm1", step_ids: ids.slice(0, 2), suggest_milestones: true })).body;
  assertEquals(g.ok, true, JSON.stringify(g));
  const gig = g.gig_id ?? g.id ?? g.gig?.id;
  assertEquals((await one("select jsonb_array_length(milestones) n from gigs where id = $1", [gig])).n, 1, "the suggested milestones fit the setting");
  await setTo("gig.milestones.max", 3);
  const ms = Array.from({ length: 12 }, (_, i) => ({ title: "Milestone " + (i + 1) }));
  const pub = (await call("GET", "/gigs/get?id=" + gig, att.token)).body.gig.public;
  g = (await call("POST", "/gigs/save", att.token, { id: gig, public: pub, milestones: ms })).body;
  assertEquals(g.ok, true, JSON.stringify(g));
  assertEquals((await one("select milestones from gigs where id = $1", [gig])).milestones.map((m: { title: string }) => m.title), ["Milestone 1", "Milestone 2", "Milestone 3"], "a saved plan is cut at the setting, not at a number in code");
  await setTo("gig.milestones.max", 8);
  g = (await call("POST", "/gigs/save", att.token, { id: gig, public: pub, milestones: ms })).body;
  assertEquals((await one("select jsonb_array_length(milestones) n from gigs where id = $1", [gig])).n, 8, "today's number: 8");
});

Deno.test("limits: a missing setting stops the save with a plain reason, and nothing is guessed", async () => {
  const row = settingsWas.find((s) => s.key === "documents.roles.max");
  const v0 = (await get(att, B)).playbook.version;
  await pool.query("delete from settings where key = 'documents.roles.max'");
  try {
    assertEquals(await saveRaw(att, B, (b) => { b.title = "Bill a matter, changed"; }), { ok: false, reason: "limit_not_set" }, "a document is not saved while a document limit is missing");
    assertEquals((await get(att, B)).playbook.version, v0, "no version was made");
    const r = (await call("GET", "/documents/role-categories", att.token)).body;
    assertEquals([r.ok, r.max_roles, r.max_role_chars], [true, null, 60], "the screen is told there is no number, not a made-up one");
    await setTo("documents.roles.max", "twenty");
  } finally {
    await pool.query("insert into settings (key, value, label, section, unit, status, source, note) values ($1, $2::jsonb, $3, $4, $5, $6, $7, $8) on conflict (key) do update set value = excluded.value",
      [row.key, JSON.stringify(row.value), row.label, row.section, row.unit, row.status, row.source, row.note]);
  }
  await pool.query("update settings set value = '\"lots\"' where key = 'documents.firm_roles.max'");
  assertEquals((await call("POST", "/documents/firm/role", att.token, { org_id: org, name: "Bookkeeper", kind: "staff" })).body, { ok: false, reason: "limit_not_set" }, "a setting that is not a number adds no role");
  assertEquals((await call("POST", "/documents/firm", att.token, firmBody(att))).status, 503, "and the firm profile is not saved");
  await setTo("documents.firm_roles.max", 30);
  await pool.query("update settings set value = '0' where key = 'gig.milestones.max'");
  const gig = (await one("select id from gigs where request_id = 'gm1' and created_by = $1", [att.id])).id;
  const res = await call("POST", "/gigs/save", att.token, { id: gig, public: {}, milestones: [{ title: "One" }] });
  assertEquals([res.status, res.body], [503, { error: "limit_not_set" }], "a gig's milestones are not saved without their limit");
  await setTo("gig.milestones.max", 8);
  assertEquals((await save(att, B, (b) => { b.title = "Bill a matter"; })).ok, true, "with the settings back, saving works again");
});

// ---------- Two requests at the same moment (review 66, Tests 2; review 67, Tests 3) ----------
Deno.test("two clicks at the same moment: one \"Send for review\", one \"Approve\", one saved version", async () => {
  const acts = async (id: string, action: string) => (await one("select count(*)::int n from playbook_activity where playbook_id = $1 and action = $2", [id, action])).n;
  const notices = async (key: string) => (await one("select count(*)::int n from notifications where dedupe_key like $1", [key + "%"])).n;
  const v = (await get(mate, B)).playbook.version;
  // Send for review, twice at once (Maria, an editor)
  const sent = await Promise.all([1, 2].map(() => call("POST", "/playbooks/status", mate.token, { id: B, action: "submit" })));
  assertEquals(sent.map((x) => [x.status, x.body.ok]), [[200, true], [200, true]], JSON.stringify(sent.map((x) => x.body)));
  assertEquals(sent.filter((x) => x.body.duplicate === true).length, 1, "one of the two is told it was already done");
  assertEquals([(await one("select status from playbooks where id = $1", [B])).status, await acts(B, "sent_for_review")], ["in_review", 1], "the document was sent once");
  assertEquals(await notices("pbreview:" + B + ":" + v + ":"), 1, "and the author is told once");
  // Approve, twice at once (Ada, the author)
  const done = await Promise.all([1, 2].map(() => call("POST", "/playbooks/status", att.token, { id: B, action: "approve" })));
  assertEquals(done.map((x) => [x.status, x.body.ok]), [[200, true], [200, true]], JSON.stringify(done.map((x) => x.body)));
  assertEquals(done.filter((x) => x.body.duplicate === true).length, 1);
  const p = await one("select status, approved_version, current_version from playbooks where id = $1", [B]);
  assertEquals([p.status, p.approved_version, await acts(B, "approved"), (await one("select count(*)::int n from document_changes where playbook_id = $1 and kind = 'approval'", [B])).n], ["approved", p.current_version, 1, 1], "one approval is recorded");
  // A third click later changes nothing either
  assertEquals((await call("POST", "/playbooks/status", att.token, { id: B, action: "approve" })).body, { ok: true, duplicate: true });
  assertEquals(await acts(B, "approved"), 1);
  // The same save sent twice at once (a double click on "Save"): one new version
  const cur = await get(att, B);
  const body = { ...cur.body, done_when: "The invoice is sent and recorded." };
  const two = await Promise.all([1, 2].map(() => call("POST", "/playbooks/save", att.token, { id: B, base_version: cur.playbook.version, body, note: "" })));
  const after = await one("select current_version v, (select count(*)::int from playbook_versions where playbook_id = $1) n from playbooks where id = $1", [B]);
  assertEquals([after.v, after.n], [cur.playbook.version + 1, cur.playbook.version + 1], "two saves at once make one version: " + JSON.stringify(two.map((x) => x.body.reason ?? x.body.version)));
  assert(two.some((x) => x.body.ok === true && x.body.version === cur.playbook.version + 1), "one of them is the save");
  assert(two.every((x) => x.status === 200), "and neither is a server error");
});

// ---------- A blocked document, asked for directly (review 66, Tests 2) ----------
Deno.test("the server refuses to approve or send a document with something to fix, whatever the screen shows", async () => {
  // Two Accountable people on step 1: the check blocks
  const r = await save(att, C, (b) => { b.steps[0].raci = { Paralegal: "R,A", Attorney: "A" }; });
  assert(r.check.blocking > 0, "the change blocks approval");
  const before = await one("select status, approved_version from playbooks where id = $1", [C]);
  for (const action of ["approve", "submit"]) {
    const x = await call("POST", "/playbooks/status", att.token, { id: C, action });
    assertEquals([x.status, x.body.ok, x.body.reason, x.body.items.length > 0], [200, false, "checks_failing", true], "\"" + action + "\" is refused with what to fix: " + JSON.stringify(x.body).slice(0, 200));
  }
  // Two at the same moment are both refused
  const two = await Promise.all([1, 2].map(() => call("POST", "/playbooks/status", att.token, { id: C, action: "approve" })));
  assertEquals(two.map((x) => x.body.reason), ["checks_failing", "checks_failing"]);
  assertEquals(await one("select status, approved_version from playbooks where id = $1", [C]), before, "nothing changed");
  assertEquals((await one("select count(*)::int n from playbook_activity where playbook_id = $1 and action in ('approved', 'sent_for_review')", [C])).n, 0);
  await save(att, C, (b) => { b.steps[0].raci = { Paralegal: "R,A" }; });
});

// ---------- Someone who reads only (review 66, Tests 4) ----------
Deno.test("someone who reads only: the server refuses every change, with the reason the screen shows", async () => {
  for (const who of [viewer, guest]) {
    const d = await get(who, C);
    assertEquals([d.ok, d.role, d.approver?.can_approve ?? false], [true, "viewer", false], "a reader opens the document as a viewer");
    const v = d.playbook.version;
    const s = await call("POST", "/playbooks/save", who.token, { id: C, base_version: v, body: { ...d.body, title: "Changed by a reader" }, note: "" });
    assertEquals([s.body.ok, s.body.reason], [false, "not_allowed"], JSON.stringify(s.body));
    assertEquals((await call("POST", "/playbooks/status", who.token, { id: C, action: "submit" })).body, { ok: false, reason: "not_allowed" });
    assertEquals((await call("POST", "/playbooks/status", who.token, { id: C, action: "approve" })).body, { ok: false, reason: "author_or_administrator" });
    assertEquals((await call("POST", "/playbooks/status", who.token, { id: C, action: "archive" })).body, { ok: false, reason: "administrator_only" });
    const w = await call("POST", "/playbooks/working", who.token, { id: C, base_version: v, body: { ...d.body, title: "A reader's working copy" } });
    assertEquals(w.body.ok, false, "no working copy for a reader: " + JSON.stringify(w.body));
    const p = await one("select title, status, current_version v from playbooks where id = $1", [C]);
    assertEquals([p.status, p.v], ["draft", v], "nothing changed");
  }
  assertEquals((await call("POST", "/documents/firm/role", viewer.token, { org_id: org, name: "Bookkeeper", kind: "staff" })).body, { ok: false, reason: "owner_or_manager_only" }, "a firm member who is not a manager adds no role to the firm");
  assertEquals((await call("POST", "/documents/firm/role", guest.token, { org_id: org, name: "Bookkeeper", kind: "staff" })).body, { ok: false, reason: "owner_or_manager_only" }, "and neither does a guest");
  // Losing the right while the page is open: Maria could send for review, then is made a viewer
  await pool.query("update library_roles set role = 'viewer' where org_id = $1 and person_id = $2", [org, mate.id]);
  assertEquals((await call("POST", "/playbooks/status", mate.token, { id: C, action: "submit" })).body, { ok: false, reason: "not_allowed" }, "the right is checked when the button is pressed, not when the page loaded");
  await pool.query("update library_roles set role = 'editor' where org_id = $1 and person_id = $2", [org, mate.id]);
});

// ---------- Another firm, a freelancer and a bad login (review 67, Tests 4; review 68, Tests 6) ----------
Deno.test("the picker, the steps and the people of a firm: another firm, a freelancer and a bad login get the exact refusal", async () => {
  const mine = await call("GET", "/documents/picker?org=" + org, att.token);
  assertEquals([mine.status, mine.body.ok, mine.body.documents.some((d: { id: string }) => d.id === A), mine.body.documents.some((d: { id: string }) => d.id === X)], [200, true, true, false], "the firm's own picker lists its documents and never another firm's");
  for (const path of ["/documents/picker?org=" + org, "/documents/picker?org=" + org + "&q=close", "/documents/steps?id=" + A, "/documents/members?org=" + org]) {
    const o = await call("GET", path, other.token);
    assertEquals([o.status, o.body], [200, { ok: false, reason: "not_found" }], "another firm, " + path);
    const f = await call("GET", path, fl.token);
    assertEquals([f.status, f.body], [403, { error: "clients_only" }], "a freelancer, " + path);
    const bad = await call("GET", path, "ds_test_nobody");
    assertEquals(bad.status, 401, "a bad login, " + path);
    assert(!JSON.stringify([o.body, f.body, bad.body]).includes("Close a matter") && !JSON.stringify([o.body, f.body, bad.body]).includes("Ada Owner"), "and nothing of the firm is in the answer");
  }
  // The other way round: this firm cannot read the other firm's document through these addresses
  assertEquals((await call("GET", "/documents/steps?id=" + X, att.token)).body, { ok: false, reason: "not_found" });
  assertEquals((await call("GET", "/documents/picker?org=" + org2, att.token)).body, { ok: false, reason: "not_found" });
  assertEquals((await call("GET", "/documents/members?org=" + org2, att.token)).body, { ok: false, reason: "not_found" });
  assertEquals((await call("GET", "/playbooks/get?id=" + X, att.token)).body.ok, false);
  // The role categories and "Save this role for the firm"
  const rc = await call("GET", "/documents/role-categories", fl.token);
  assertEquals([rc.status, rc.body], [403, { error: "clients_only" }]);
  for (const [who, want] of [[other, { ok: false, reason: "not_found" }], [mate, { ok: false, reason: "owner_or_manager_only" }]] as Array<[M, unknown]>) {
    assertEquals((await call("POST", "/documents/firm/role", who.token, { org_id: org, name: "Spy", kind: "staff" })).body, want);
  }
  assertEquals((await call("POST", "/documents/firm/role", fl.token, { org_id: org, name: "Spy" })).status, 403);
  assertEquals((await call("POST", "/documents/firm/role", "ds_test_nobody", { org_id: org, name: "Spy" })).status, 401);
  assert(!(await one("select body->'documents'->'roles' r from firm_profiles where org_id = $1", [org])).r.some((x: { name: string }) => x.name === "Spy"), "no role was added");
  // A trigger or a related link that points at another firm's document is not kept as a link to it
  await save(att, C, (b) => { b.triggers = [{ kind: "document", doc: X, step: "", title: "Secret merger intake", code: "INT-01" }]; b.related_links = [{ label: "Secret merger intake", url: "", kind: "before", doc: X }]; });
  const c = await get(att, C);
  assert(!JSON.stringify(c.body.triggers).includes(X) && !JSON.stringify(c.body.related_links).includes(X), "another firm's document is not linked: " + JSON.stringify([c.body.triggers, c.body.related_links]));
});

// ---------- A real guest from outside the firm (review 68, Tests 3) ----------
Deno.test("a guest invited to the Library from outside the firm is given no names, and is not offered as a person to pick", async () => {
  await save(att, C, (b) => { b.triggers = []; b.related_links = []; b.steps[0].person = mate.id; b.owner_person = att.id; });
  const own = await get(att, C);
  // Fixed stays fixed: the guest was listed under "People in your firm" (migration 0342 leaves guests out)
  assertEquals([own.people.team, own.people.members.map((m: { name: string }) => m.name).sort()], [true, ["Ada Owner", "Maria Lopez", "Vic Viewer"]], "the firm's own people see the team, and the guest is not one of them");
  assertEquals((await call("GET", "/documents/members?org=" + org, mate.token)).body.members.some((m: { person_id: string }) => m.person_id === guest.id), false, "the guest is not offered as a person to pick");
  // A guest put beside a role anyway (an older browser, or a request written by hand) is called out by the check
  const named = await save(att, C, (b) => { b.steps[1].person = guest.id; });
  const stored = (await get(att, C)).body.steps[1].person ?? "";
  assert(stored === "" || named.check.items.some((i: { status: string; detail: string }) => i.status !== "pass" && /team|firm/i.test(i.detail)), "a guest beside a role is dropped or flagged: " + JSON.stringify([stored, named.check.items.filter((i: { status: string }) => i.status !== "pass").map((i: { id: string }) => i.id)]));
  await save(att, C, (b) => { delete b.steps[1].person; });
  // A firm of one attorney with one guest has no team to pick from
  assertEquals((await call("POST", "/playbooks/team", other.token, { org_id: org2, bd_member_id: viewer.bd, role: "commenter" })).body.ok, true);
  assertEquals((await get(other, X)).people, { team: false, members: [] }, "one attorney and a guest are not a team");
  assertEquals((await call("POST", "/playbooks/team", other.token, { org_id: org2, bd_member_id: viewer.bd, role: "remove" })).body.ok, true);
  const g = await get(guest, C);
  assertEquals([g.ok, g.people], [true, { team: false, members: [] }], "opening the document gives the guest no list");
  const m = await call("GET", "/documents/members?org=" + org, guest.token);
  assertEquals([m.status, m.body], [200, { ok: true, team: false, members: [] }], "and neither does the people address");
  // Maria is beside step 1 and Vic is in the firm: the guest reads neither name anywhere in the answer (the person
  // beside a role is an id, and there is no list to match it with). The Library's administrator, who invited the
  // guest, is named as before step 119h (the line "administrator" and the document's own history of changes).
  const text = JSON.stringify([g, m.body]);
  for (const name of ["Maria Lopez", "Vic Viewer"]) assert(!text.includes(name), name + " is not named to the guest: " + text.slice(Math.max(text.indexOf(name) - 300, 0), text.indexOf(name) + 60));
  assertEquals(g.body.steps[0].person, mate.id, "the document still says someone is beside the role, by id");
  // A reader inside the firm still sees the team (names stay inside the firm, and Vic is inside)
  assertEquals((await get(viewer, C)).people.team, true);
  // Someone with a Library role and no place in the firm at all (the invitation was taken back in the firm, and the
  // Library row was left behind) cannot open the document, so there is nothing to name to them
  await pool.query("update org_members set status = 'removed' where org_id = $1 and person_id = $2", [org, guest.id]);
  assertEquals((await get(guest, C)).ok, false, "no place in the firm: the document does not open");
  assertEquals((await call("GET", "/documents/members?org=" + org, guest.token)).body, { ok: false, reason: "not_found" });
  assertEquals((await call("GET", "/documents/picker?org=" + org, guest.token)).body, { ok: false, reason: "not_found" });
  await pool.query("update org_members set status = 'active' where org_id = $1 and person_id = $2", [org, guest.id]);
  await save(att, C, (b) => { delete b.steps[0].person; delete b.owner_person; });
});

// ---------- The "rules and deadlines" check on Timing (review 67, Tests 6) ----------
Deno.test("rules and deadlines: Timing needs the rule's link and no verify-by date, and its old date is not called out of date", () => {
  const CC: CheckContext = { systems: [], maxWords: 900, maxConsulted: 2, kpiMin: 3, kpiMax: 5, skipped: [] };
  const base = { schema: 2, type: "sop", title: "File the response", lifecycle: "LIT", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" }, purpose: "File on time.", scope: "Every case.",
    trigger: "The respondent is served.", before_you_start: ["Access to Clio"], steps: [{ text: "Draft the response.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } }], quality_check: ["It is filed"], done_when: "Filed." };
  const item = (b: unknown, id: string) => checkDoc(normalizeDoc(b), CC).items.find((i) => i.id === id)!;
  const noLink = item({ ...base, timing: "File within 30 days under the statute.", timing_rule: { name: "Cal. Fam. Code 2020", link: "", verify_by: "" } }, "rules");
  assertEquals([noLink.status, noLink.detail.startsWith("Timing mention"), noLink.detail.includes("Add the rule's link under Timing."), noLink.detail.includes("a date to verify")], ["attention", true, true, false],
    "Timing with a rule and no link is a suggestion, and the words ask for the link only: " + noLink.detail);
  assertEquals(item({ ...base, timing: "File within 30 days under the statute.", timing_rule: { name: "Cal. Fam. Code 2020", link: "https://example.org/code", verify_by: "" } }, "rules").status, "pass", "a link with no verify-by date passes");
  assertEquals(item({ ...base, time_rules: [{ after: { kind: "text", text: "the respondent is served" }, amount: 30, unit: "days", do: "File the response under the statute.", who: "Paralegal", hard: true, source: { name: "Cal. Fam. Code 2020", link: "https://example.org/code" } }] }, "rules").status, "pass",
    "a time rule with its source's link passes too");
  const old = { ...base, timing: "File within 30 days under the statute.", timing_rule: { name: "Cal. Fam. Code 2020", link: "https://example.org/code", verify_by: "2020-01-31" } };
  assertEquals([item(old, "rules").status, item(old, "rules_current").status], ["pass", "pass"], "an old verify-by date on Timing is not flagged");
  // A step's rule still needs both, and a past date on a step is still flagged
  const step = (rule: unknown) => ({ ...base, steps: [{ ...base.steps[0], text: "File under the statute.", rule }] });
  const s1 = item(step({ name: "Rule 4", link: "https://example.org/r4", verify_by: "" }), "rules");
  assertEquals([s1.status, s1.detail.includes("Add the rule's link and a date to verify it.")], ["attention", true], s1.detail);
  assertEquals(item(step({ name: "Rule 4", link: "https://example.org/r4", verify_by: "2020-01-31" }), "rules_current").status, "attention", "a step's rule past its date is still called out");
  const both = item({ ...step({ name: "Rule 4", link: "", verify_by: "" }), timing: "File within 30 days under the statute.", timing_rule: { name: "Code 2020", link: "", verify_by: "" } }, "rules");
  assert(both.detail.startsWith("Steps 1 and Timing mention") && both.detail.includes("Add each rule's link, and a date to verify the rules in the steps."), both.detail);
});

// ---------- Role names with a dash, in the browser and on the server (review 67, Tests 7) ----------
Deno.test("a role name with a long or a short dash: the browser and the server give the same document", async () => {
  const src = await Deno.readTextFile(new URL("../../../app/dela-app.js", import.meta.url));
  const from = src.indexOf("// ---- role helpers: start ----"), to = src.indexOf("// ---- role helpers: end ----");
  assert(from > 0 && to > from);
  // The browser is told the longest role name by the server; here it is told the same number the model was handed
  // deno-lint-ignore no-explicit-any
  const Bw: any = new Function(src.slice(from, to) + "\nROLE_CEILING.chars = " + docLimits().role_chars + ";\nreturn ROLE_FNS;")();
  const doc = () => normalizeDoc({ schema: 2, type: "sop", title: "Close a matter", owner_role: "Paralegal", roles: ["Paralegal", "Attorney", "Bookkeeper"],
    steps: [{ id: "s1", text: "Gather the file", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } }, { id: "s2", text: "Check the balance", role: "Bookkeeper", raci: { Bookkeeper: "R,A", Paralegal: "C" } }],
    decisions: [{ if: "The balance is not zero", then: "Hold", escalate_to: "Paralegal" }], quality_check: ["Signed"], quality_reviewer_role: "Paralegal" });
  const names = ["Paralegal — Family", "Paralegal – Family", "Paralegal—Family", "Paralegal - Family", "Para—legal – Family — Law", "— Paralegal —", "L" + "o".repeat(70) + "ng — name"];
  for (const name of names) {
    const s = renameRole(doc(), "Paralegal", name), bw = Bw.rename(doc(), "Paralegal", name), kept = Bw.clean(name);
    assertEquals(bw, s, "renaming to \"" + name + "\" gives the same document in the browser and on the server");
    assert(s.roles.includes(kept) && !s.roles.includes("Paralegal"), "the role is renamed to the same name on both: " + JSON.stringify([kept, s.roles]));
    assert(!/[\u2014\u2013]/.test(kept) && kept.length <= docLimits().role_chars && kept === kept.trim() && kept !== "", "no long dash is left, and the name fits: " + JSON.stringify(kept));
    assertEquals(normalizeDoc(JSON.parse(JSON.stringify(s))), s, "and the server keeps that name as it is when the document is saved");
    assertEquals(Bw.uses(bw, kept), roleUses(s, kept), "the uses of the renamed role are counted the same");
    assertEquals(Bw.remove(bw, kept, "Attorney"), removeRole(s, kept, "Attorney"), "removing it again gives the same document too");
  }
});

Deno.test("teardown", async () => {
  for (const w of switchesWas) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  for (const s of settingsWas) await pool.query("update settings set value = $2::jsonb where key = $1", [s.key, JSON.stringify(s.value)]);
  assertEquals(await rpc("dela_doc_limits", {}), { roles: 20, role_chars: 60, firm_roles: 30, time_rules: 30, triggers: 20, gig_milestones: 8 }, "the limits are back");
  await pool.end();
});
