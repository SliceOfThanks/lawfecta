// Step 109c: Library checklists, checklist runs and checklists on gigs (docs/briefs/step-109c-library-checklists.md).
// The milestone helpers (lib/library/checklists.ts), every new route, the payloads that carry a checklist (library,
// starters, Team work, gig, agreement, submission) with the switch library_checklists off (exactly as before) and on.
// The real handler and the local test database, with an OpenAI stand-in. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/library_checklists_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { CK_MILESTONE_SYSTEM, ckMilestonePrompt, groupMilestones } from "./lib/library/checklists.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const LAWFECTA = "sk-lawfecta" + "C".repeat(40); // rules-ok: a made-up test key
const OWN_KEY = "sk-proj-member" + "m".repeat(40); // rules-ok: a made-up test key
const sent: Array<{ system: string; user: string; key: string }> = [];
let ckMode: "intake" | "messy" | "down" | "junk" | "slow" = "intake";
let ownKeyDown = false;
const answer = (content: string) => Response.json({ model: "gpt-test", choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
const MARK = CK_MILESTONE_SYSTEM.slice(0, 60);
// DELA's checklist draft (POST /documents/draft with type "checklist"): the system prompt for that type starts with this
const DRAFT_MARK = "You are Dela AI, the document assistant inside Lawfecta, writing one Checklist ";
const DRAFTED = { schema: 2, type: "checklist", title: "Drafted intake", lifecycle: "INT", roles: ["Paralegal"], items: [
  { text: "Open the matter in the system", required: true, role: "Paralegal" },
  { text: "Send the engagement letter", required: true },
  { text: "Confirm the conflict check", required: true, role: "attorney_only" },
] };

const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const h = new Headers(init.headers ?? {});
  const key = (h.get("authorization") ?? "").replace("Bearer ", "");
  // The own-key test when a member saves a key
  if (url.startsWith("https://api.openai.com/v1/models")) return Response.json({ data: [{ id: "gpt-5.4-mini" }] });
  if (!url.startsWith("https://api.openai.com/v1/chat/completions")) throw new Error("unexpected fetch " + url);
  const body = JSON.parse(String(init.body));
  const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
  sent.push({ system, user, key });
  if (key === OWN_KEY && ownKeyDown) return Response.json({ error: { code: "invalid_api_key" } }, { status: 401 });
  if (system.startsWith(DRAFT_MARK)) return answer(JSON.stringify({ document: DRAFTED, questions: [], notices: [] }));
  if (system.startsWith(MARK)) {
    if (ckMode === "down") return Response.json({ error: { code: "server_error" } }, { status: 503 });
    if (ckMode === "junk") return answer("Here are some milestones, I hope they help.");
    if (ckMode === "slow") await new Promise((r) => setTimeout(r, 400));
    const ids = [...user.matchAll(/\[([A-Za-z0-9_-]+)\]/g)].map((m) => m[1]);
    if (ckMode === "messy") {
      // An unknown id, a repeated id and a left-out item
      return answer(JSON.stringify({ milestones: [{ name: "First part", deliverable: "The first part.", item_ids: [ids[0], "zz-unknown", ids[0]] }, { name: "Empty", item_ids: ["nope"] }, { name: "Second part", deliverable: "The rest.", item_ids: [ids[2]] }] }));
    }
    return answer("```json\n" + JSON.stringify({ milestones: [
      { name: "Matter set up", deliverable: "The matter record and the organized documents.", item_ids: ids.slice(0, 2) },
      { name: "Intake packet ready for review", deliverable: "The list of what is missing and the welcome letter draft.", item_ids: ids.slice(2) },
    ] }) + "\n```");
  }
  return answer(JSON.stringify(body.response_format ? { client_info: false, kinds: [] } : {}));
}) as typeof fetch;

const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: "library-checklists-test-secret-0123456789" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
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
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Checklist " + n, `lc${n}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const ckCalls = () => sent.filter((x) => x.system.startsWith(MARK)).length;
const SWITCHES = ["ai_generation", "playbook_library", "library_areas", "library_checklists", "document_standard", "team_assignments", "flex_gigs", "engagements", "milestone_check", "profiles", "hide_last_names", "byok", "library_sources"];
const SETTINGS = ["verify.freelancer_linkedin", "ai.credits.milestones_from_checklist", "ai.credits.chat", "agency.playbooks_saved", "library.checklist_max_items",
  "library.checklist_item_max_chars", "access.mode"];
const setSetting = (key: string, value: unknown) => pool.query("update settings set value = $2 where key = $1", [key, JSON.stringify(value)]);
const restoreSetting = (key: string) => setSetting(key, savedSettings[key]);
// The DELA actions counted on Lawfecta's key for a member this month (used and held)
const credits = async (m: M) => Number((await one("select coalesce(sum(used + reserved), 0)::int n from quota_usage where person_id = $1 and feature_key = 'ai.runs'", [m.id])).n);
const setSwitch = (key: string, state: string) => pool.query("update feature_switches set state = $1 where key = $2", [state, key]);
const saved: Record<string, string> = {};
const savedSettings: Record<string, unknown> = {};

// Stacey's intake example: four items the freelancer can do, and the conflict check that only an attorney records
const INTAKE = [
  { text: "Create the matter record", required: true },
  { text: "Organize the received documents", required: true },
  { text: "List what is missing", required: false, role: "Paralegal" },
  { text: "Draft the welcome letter", required: true },
  { text: "Confirm the conflict check", required: true, role: "attorney_only" },
];
let own: M, ed: M, vw: M, other: M, fl: M, fl2: M;
let org = "", ck = "", sop = "", ids: string[] = [], gig = "", ag = "", asg = "", run = "";

Deno.test("helpers: the prompt, the grouping made safe", () => {
  const items = [{ id: "a", text: "One", required: true }, { id: "b", text: "Two", required: false }, { id: "c", text: "Three", required: true }];
  assertEquals(ckMilestonePrompt(items), "The freelancer's items, in order:\n1. [a] One\n2. [b] Two (optional)\n3. [c] Three");
  assert(CK_MILESTONE_SYSTEM.includes("item_ids") && CK_MILESTONE_SYSTEM.includes("exactly one milestone"));
  assertEquals(groupMilestones({ milestones: [{ name: "Start", deliverable: "x", item_ids: ["a", "b"] }, { name: "End", item_ids: ["c"] }] }, items, 8)!.map((g) => g.item_ids), [["a", "b"], ["c"]]);
  const messy = groupMilestones({ milestones: [{ name: "Start", item_ids: ["c", "zz", "c"] }, { name: "", item_ids: ["a"] }, { name: "None", item_ids: [] }] }, items, 8)!;
  assertEquals(messy.map((g) => [g.title, g.item_ids]), [["Start", ["a", "b", "c"]]], "unknown and repeated ids dropped, a nameless milestone dropped, the rest in the last, in order");
  assertEquals(groupMilestones({ milestones: [{ name: "A", item_ids: ["a"] }, { name: "B", item_ids: ["b"] }, { name: "C", item_ids: ["c"] }] }, items, 2)!.map((g) => g.item_ids), [["a"], ["b", "c"]], "past the limit the rest join the last");
  assertEquals(groupMilestones("nonsense", items, 8), null);
  assertEquals(groupMilestones({ milestones: [{ name: "X", item_ids: ["zz"] }] }, items, 8), null);
});

Deno.test("setup", async () => {
  for (const k of SWITCHES) saved[k] = (await one("select state from feature_switches where key = $1", [k])).state;
  for (const k of SETTINGS) savedSettings[k] = (await one("select value from settings where key = $1", [k]))?.value;
  for (const k of ["ai_generation", "playbook_library", "library_areas", "document_standard", "team_assignments", "flex_gigs", "engagements", "profiles"]) await setSwitch(k, "everyone");
  await setSwitch("library_checklists", "off");
  await setSwitch("milestone_check", "off");
  await setSwitch("hide_last_names", "off");
  await setSwitch("byok", "off");
  await setSwitch("library_sources", "off");
  await pool.query("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
  [own, ed, vw, other] = [await member(1, "att_pro"), await member(2, "att_pro"), await member(3, "att_pro"), await member(4, "att_pro")];
  [fl, fl2] = [await member(5, "fl_plus"), await member(6, "fl_plus")];
  org = (await one("select dela_side_org($1, 'attorney') o", [own.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member'), ($1, $3, 'member') on conflict do nothing", [org, ed.id, vw.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $4), ($1, $3, 'viewer', $4)", [org, ed.id, vw.id, own.id]);
  // The firm's administrator is a verified attorney (a license that counts), with the firm details signing needs
  await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Checklist Legal\"}', '{}', 100)", [own.id]);
  await pool.query("insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'lc', 'TX', $2, $2, 'C', 'video', 'verified')", [own.id, "LC" + own.bd]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [own.id]);
  await pool.query("insert into firm_profiles (org_id, body) values ($1, $2) on conflict (org_id) do update set body = excluded.body", [org, { signatory_name: "Cora Admin", billing_address: "1 Main St, Austin TX", service_email: "notices@example.com" }]);
  for (const f of [fl, fl2]) await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"Fay\",\"last_name\":\"Lance\"}', '{}', 100, now())", [f.id]);
  // An SOP in the current format, approved later through the route
  sop = (await one(`insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type, area_key, lifecycle) values ($1, 'Open a new client matter', $2, $3, 100, 'sop', 'client_intake', 'INT') returning id`, [org, "lc-sop-" + RUN, own.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [sop, {
    schema: 2, type: "sop", title: "Open a new client matter", lifecycle: "INT", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Open every new client matter the same way.",
    scope: "Every new client matter.", trigger: "A client signs.", before_you_start: ["Access to the matter system"], timing: "Same day.", quality_check: ["The matter is open"],
    done_when: "The matter is open.", saved_in: "The matter system", related_links: [], decisions: [],
    steps: [{ text: "Create the matter.", raci: { Paralegal: "R,A" }, role: "Paralegal" }, { text: "Approve the engagement.", raci: { Attorney: "R,A" }, role: "Attorney", attorney_decides: true }],
  }, own.id]);
});

Deno.test("switch off: every payload and route is exactly as before", async () => {
  const lib = (await call("GET", `/library?org=${org}`, own.token)).body.list;
  assert(!("checklists_on" in lib) && !("checklist_max_items" in lib), "no checklist keys in the Library list");
  const st = (await call("GET", "/documents/starters", own.token)).body;
  assert(st.ok && !("checklist" in st.types) && "sop" in st.types, "no checklist type to start from");
  const off = { ok: false, reason: "checklists_off" };
  assertEquals((await call("POST", "/checklists/create", own.token, { org_id: org, request_id: "off-1", title: "x", items: ["a"] })).body, off);
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "set", checklist_id: sop })).body.reason, "checklists_off");
  assertEquals((await call("POST", "/checklists/runs/start", own.token, { kind: "standalone", checklist_id: sop, request_id: "x" })).body.reason, "checklists_off");
  assertEquals((await call("GET", `/checklists/page?id=${sop}`, own.token)).body.reason, "checklists_off");
  assertEquals((await call("GET", `/checklists/choices?org=${org}`, own.token)).body.reason, "checklists_off");
  assertEquals((await call("GET", `/checklists/link?sop=${sop}`, own.token)).body.reason, "checklists_off");
  assertEquals((await call("POST", "/gigs/checklist/suggest-milestones", own.token, { gig_id: crypto.randomUUID(), request_id: "x" })).body, off);
  // pbSave never turns a document into a checklist, switch on or off
  const pb = (await one("select current_version v from playbooks where id = $1", [sop])).v;
  assertEquals((await call("POST", "/playbooks/save", own.token, { id: sop, base_version: pb, body: { schema: 2, type: "checklist", title: "Sneaky", items: [{ text: "a" }] } })).body.reason, "checklist_type_fixed");
});

Deno.test("create: a checklist by hand, item ids kept, sensitive data scrubbed, the size check blocks", async () => {
  await setSwitch("library_checklists", "everyone");
  const lib = (await call("GET", `/library?org=${org}`, own.token)).body.list;
  assertEquals([lib.checklists_on, lib.checklist_max_items, lib.checklist_item_max_chars], [true, Number(savedSettings["library.checklist_max_items"]), Number(savedSettings["library.checklist_item_max_chars"])], "the limits come from Settings");
  assert("checklist" in (await call("GET", "/documents/starters", own.token)).body.types);
  assertEquals((await call("POST", "/checklists/create", own.token, { org_id: org, request_id: "c0", title: "", items: [] })).body, { ok: false, reason: "name_needed" });
  // An area that is not in the catalog, and a checklist with no items: refused, and nothing is saved
  assertEquals((await call("POST", "/checklists/create", own.token, { org_id: org, request_id: "c0", title: "x", area_key: "astrology", items: ["a"] })).body, { ok: false, reason: "bad_area" });
  assertEquals((await call("POST", "/checklists/create", own.token, { org_id: org, request_id: "c0", title: "x", area_key: "client_intake", items: [] })).body, { ok: false, reason: "checklist_items_needed" });
  assertEquals((await call("POST", "/checklists/create", own.token, { org_id: org, request_id: "c0", title: "x", items: [{ text: "  " }] })).body, { ok: false, reason: "checklist_items_needed" });
  assertEquals((await one("select count(*)::int n from playbooks where org_id = $1 and title = 'x'", [org])).n, 0, "no empty checklist called x is left behind");
  // Review A: the member's place in the Library first. A reader is told no; another firm learns nothing (no count, limit or kind)
  assertEquals((await call("POST", "/checklists/create", vw.token, { org_id: org, request_id: "c-vw", title: "Viewer list", items: ["a"] })).body, { ok: false, reason: "not_allowed" }, "a viewer cannot create");
  assertEquals((await call("POST", "/checklists/create", other.token, { org_id: org, request_id: "c-ot", title: "Other list", items: ["a"] })).body, { ok: false, reason: "not_found" }, "another firm");
  assertEquals((await call("POST", "/checklists/create", fl.token, { org_id: org, request_id: "c-fl", title: "Freelancer list", items: ["a"] })).status, 403, "the freelancer side is not a client");
  const items = [...INTAKE.slice(0, 3), { text: "Draft the welcome letter. Password: hunter2secret", required: true }, INTAKE[4]];
  const r = (await call("POST", "/checklists/create", own.token, { org_id: org, request_id: "c1-" + RUN, title: "New client intake", area_key: "client_intake", items })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assert(!r.check.items.some((i: any) => i.id === "sections" && i.status !== "pass"), "a checklist is not asked for an owner role it has no field for: " + JSON.stringify(r.check.items));
  ck = r.id;
  assertEquals((await call("POST", "/checklists/create", own.token, { org_id: org, request_id: "c1-" + RUN, title: "New client intake", area_key: "client_intake", items })).body.duplicate, true, "two clicks make one");
  const v = (await one("select p.doc_type, p.area_key, v.body from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = $1", [ck]));
  assertEquals([v.doc_type, v.area_key, v.body.type, v.body.items.length], ["checklist", "client_intake", "checklist", 5]);
  assert(!JSON.stringify(v.body).includes("hunter2secret"), "the password is removed before saving");
  assertEquals(v.body.items[4].role, "attorney_only");
  ids = v.body.items.map((x: any) => x.id);
  assert(ids.every((x) => /^[A-Za-z0-9_-]{1,40}$/.test(x)) && new Set(ids).size === 5);
  // A second version keeps the ids the page sends back
  const b2 = { ...v.body, items: v.body.items.map((x: any, i: number) => i === 3 ? { ...x, text: "Draft the welcome letter" } : x) };
  const sv = (await call("POST", "/playbooks/save", own.token, { id: ck, base_version: 1, body: b2 })).body;
  assertEquals(sv.ok, true, JSON.stringify(sv));
  const v2 = (await one("select body from playbook_versions where playbook_id = $1 order by version desc limit 1", [ck])).body;
  assertEquals(v2.items.map((x: any) => x.id), ids, "stable item ids across versions");
  assertEquals((await call("POST", "/playbooks/save", own.token, { id: ck, base_version: sv.version ?? 2, body: { ...b2, type: "sop" } })).body.reason, "checklist_type_fixed", "a checklist stays a checklist");
  // Too many characters: approval waits (blocking)
  await setSetting("library.checklist_item_max_chars", 10);
  try {
    const gate = (await call("POST", "/playbooks/status", own.token, { id: ck, action: "approve" })).body;
    assertEquals([gate.reason, gate.items?.[0]?.id ?? gate.items?.[0]?.key], ["checks_failing", "checklist_size"], JSON.stringify(gate));
  } finally { await restoreSetting("library.checklist_item_max_chars"); }
  // Review I: one place reads the limits. Lowered in Settings, the Library list, the checklist page and the approval check all follow
  await setSetting("library.checklist_max_items", 3);
  try {
    assertEquals((await call("GET", `/library?org=${org}`, own.token)).body.list.checklist_max_items, 3);
    assertEquals((await call("GET", `/checklists/page?id=${ck}`, own.token)).body.max_items, 3);
    const gate = (await call("POST", "/playbooks/status", own.token, { id: ck, action: "approve" })).body;
    assertEquals([gate.reason, gate.items?.[0]?.id ?? gate.items?.[0]?.key], ["checks_failing", "checklist_size"], "5 items over a limit of 3: " + JSON.stringify(gate));
    // A setting that is missing is a plain error, never a typed-in number
    await setSetting("library.checklist_max_items", null);
    const l2 = (await call("GET", `/library?org=${org}`, own.token)).body.list;
    assertEquals([l2.checklist_settings_missing, "checklist_max_items" in l2], [true, false]);
    assertEquals((await call("GET", `/checklists/page?id=${ck}`, own.token)).body, { ok: false, reason: "checklist_settings_missing", setting: "library.checklist_max_items" });
    const g2 = (await call("POST", "/playbooks/status", own.token, { id: ck, action: "approve" })).body;
    assertEquals([g2.reason, g2.items?.[0]?.id ?? g2.items?.[0]?.key], ["checks_failing", "checklist_size"], "approval waits until the setting is back: " + JSON.stringify(g2));
  } finally { await restoreSetting("library.checklist_max_items"); }
  assertEquals((await call("GET", `/checklists/page?id=${ck}`, own.token)).body.max_items, Number(savedSettings["library.checklist_max_items"]));
});

Deno.test("link: the approval gate, permissions, the page and the choices", async () => {
  assertEquals((await call("POST", "/checklists/link", vw.token, { sop_id: sop, action: "set", checklist_id: ck })).body.reason, "not_allowed", "a viewer cannot link");
  assertEquals((await call("POST", "/checklists/link", other.token, { sop_id: sop, action: "set", checklist_id: ck })).body.reason, "not_found", "another firm");
  assertEquals((await call("POST", "/checklists/link", fl.token, { sop_id: sop, action: "set", checklist_id: ck })).status, 403, "the freelancer side");
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: ck, action: "set", checklist_id: ck })).body.reason, "sop_only");
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "weird" })).status, 400);
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "required" })).status, 400, "required needs true or false");
  const l = (await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "set", checklist_id: ck, required: true })).body;
  assertEquals([l.ok, l.changed, l.link?.checklist_id], [true, true, ck], JSON.stringify(l));
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "set", checklist_id: ck, required: true })).body.changed, false, "the same again changes nothing");
  const gate = (await call("POST", "/playbooks/status", own.token, { id: sop, action: "approve" })).body;
  assertEquals(gate.reason, "checklist_not_approved", JSON.stringify(gate));
  assertEquals((await call("POST", "/playbooks/status", own.token, { id: ck, action: "approve" })).body.ok, true);
  const ap = (await call("POST", "/playbooks/status", own.token, { id: sop, action: "approve" })).body;
  assertEquals(ap.ok, true, JSON.stringify(ap));
  const lg = (await call("GET", `/checklists/link?sop=${sop}`, vw.token)).body;
  assertEquals([lg.ok, lg.may_edit, lg.approved?.required, lg.approved?.checklist_id], [true, false, true, ck], JSON.stringify(lg));
  assertEquals((await call("GET", `/checklists/link?sop=${sop}`, other.token)).body.reason, "not_found");
  const ch = (await call("GET", `/checklists/choices?org=${org}&area=client_intake`, ed.token)).body;
  assert(ch.ok && ch.checklists.some((c: any) => c.id === ck && c.approved_version >= 1), JSON.stringify(ch));
  assertEquals((await call("GET", `/checklists/choices?org=${org}`, other.token)).body.ok, false, "another firm's choices are closed");
  const page = (await call("GET", `/checklists/page?id=${ck}`, vw.token)).body;
  assert(page.ok && page.sops.some((x: any) => x.id === sop && x.required === true), "the checklist page lists the SOP linking to it: " + JSON.stringify(page));
  assertEquals((await call("GET", `/checklists/page?id=${ck}`, other.token)).body.reason, "not_found");
});

Deno.test("Team work: the required checklist gates Mark as done; start resumes; ticks with revisions; complete", async () => {
  asg = (await one("insert into team_assignments (org_id, playbook_id, playbook_version, title, assigned_by, assignee, status) values ($1, $2, 1, 'Open the Smith matter', $3, $4, 'accepted') returning id", [org, sop, own.id, vw.id])).id;
  const t = (await call("GET", `/team-work/one?id=${asg}`, vw.token)).body;
  assertEquals([t.checklist?.has_checklist, t.checklist?.required, t.checklist?.title, t.checklist?.run], [true, true, "New client intake", null], JSON.stringify(t.checklist));
  const blocked = (await call("POST", "/team-work/act", vw.token, { id: asg, action: "submit" })).body;
  assertEquals(blocked.reason, "checklist_open", JSON.stringify(blocked));
  assertEquals((await call("POST", "/checklists/runs/start", other.token, { kind: "assignment", assignment_id: asg })).body.reason, "not_found");
  const s1 = (await call("POST", "/checklists/runs/start", vw.token, { kind: "assignment", assignment_id: asg })).body;
  assertEquals(s1.ok, true, JSON.stringify(s1));
  run = s1.run.id;
  assertEquals((await call("POST", "/checklists/runs/start", vw.token, { kind: "assignment", assignment_id: asg })).body.run.id, run, "a second start resumes the same run");
  assertEquals((await call("POST", "/checklists/runs/item", vw.token, { run_id: run, item_id: ids[0], state: "maybe", revision: 0 })).status, 400);
  const tk = (await call("POST", "/checklists/runs/item", vw.token, { run_id: run, item_id: ids[0], state: "done", revision: 0 })).body;
  assertEquals([tk.ok, tk.changed, tk.item?.state, tk.item?.revision], [true, true, "done", 1], JSON.stringify(tk));
  const stale = (await call("POST", "/checklists/runs/item", vw.token, { run_id: run, item_id: ids[0], state: "open", revision: 0 })).body;
  assertEquals([stale.reason, stale.item?.state], ["stale", "done"], "an old revision is stale and answers with the saved state");
  assertEquals((await call("POST", "/checklists/runs/item", vw.token, { run_id: run, item_id: ids[0], state: "done", revision: 0 })).body.changed, false, "the same state again changes nothing");
  assertEquals((await call("POST", "/checklists/runs/item", own.token, { run_id: run, item_id: ids[1], state: "done", revision: 0 })).body.reason, "assignee_only", "the assigner does not tick the assignee's items");
  assertEquals((await call("POST", "/checklists/runs/item", vw.token, { run_id: run, item_id: ids[4], state: "done", revision: 0 })).body.reason, "attorney_only", "the assignee is not a verified attorney");
  assertEquals((await call("POST", "/checklists/runs/item", own.token, { run_id: run, item_id: ids[4], state: "done", revision: 0 })).body.changed, true, "the verified attorney records the conflict check");
  const c1 = (await call("POST", "/checklists/runs/complete", vw.token, { run_id: run })).body;
  assertEquals([c1.reason, c1.item?.id], ["required_open", ids[1]], JSON.stringify(c1));
  for (const id of [ids[1], ids[3]]) assertEquals((await call("POST", "/checklists/runs/item", vw.token, { run_id: run, item_id: id, state: "done", revision: 0 })).body.ok, true);
  const g = (await call("GET", `/checklists/runs/get?id=${run}`, vw.token)).body;
  assertEquals([g.run?.done, g.run?.total, g.run?.may_complete], [4, 5, true], JSON.stringify(g));
  assertEquals((await call("GET", `/checklists/runs/get?id=${run}`, other.token)).body.reason, "not_found");
  assertEquals((await call("POST", "/checklists/runs/complete", vw.token, { run_id: run })).body.ok, true);
  assertEquals((await call("POST", "/checklists/runs/complete", vw.token, { run_id: run })).body.duplicate, true, "complete twice is safe");
  assertEquals((await call("POST", "/checklists/runs/item", vw.token, { run_id: run, item_id: ids[2], state: "done", revision: 0 })).body.reason, "run_completed", "a completed run is read-only");
  assertEquals((await call("POST", "/team-work/act", vw.token, { id: asg, action: "submit" })).body.ok, true, "now Mark as done works");
  assertEquals((await call("GET", `/team-work/one?id=${asg}`, vw.token)).body.checklist.run.state, "completed");
  // With the switch off nothing is gated and Team work carries no checklist
  const a2 = (await one("insert into team_assignments (org_id, playbook_id, playbook_version, title, assigned_by, assignee, status) values ($1, $2, 1, 'Open the Lee matter', $3, $4, 'accepted') returning id", [org, sop, own.id, vw.id])).id;
  await setSwitch("library_checklists", "off");
  try {
    assert(!("checklist" in (await call("GET", `/team-work/one?id=${a2}`, vw.token)).body), "no checklist key with the switch off");
    assertEquals((await call("POST", "/team-work/act", vw.token, { id: a2, action: "submit" })).body.ok, true, "switch off: not gated");
  } finally { await setSwitch("library_checklists", "everyone"); }
});

Deno.test("standalone: Start new checklist, one run per request, the page lists it", async () => {
  assertEquals((await call("POST", "/checklists/runs/start", own.token, { kind: "standalone", checklist_id: ck })).status, 400, "a request id is needed");
  const a = (await call("POST", "/checklists/runs/start", ed.token, { kind: "standalone", checklist_id: ck, request_id: "st-1" })).body;
  assertEquals(a.ok, true, JSON.stringify(a));
  assertEquals((await call("POST", "/checklists/runs/start", ed.token, { kind: "standalone", checklist_id: ck, request_id: "st-1" })).body.run.id, a.run.id, "two clicks start one run");
  assertEquals((await call("POST", "/checklists/runs/start", other.token, { kind: "standalone", checklist_id: ck, request_id: "st-x" })).body.reason, "not_found");
  assertEquals((await call("POST", "/checklists/runs/item", vw.token, { run_id: a.run.id, item_id: ids[0], state: "done", revision: 0 })).body.reason, "not_found", "a viewer cannot see another member's run");
  const page = (await call("GET", `/checklists/page?id=${ck}`, own.token)).body;
  assert(page.runs.some((x: any) => x.id === a.run.id) && page.may_start === true, JSON.stringify(page));
});

Deno.test("gig: attach from the SOP, scopes, publish gate, Dela AI suggests milestones", async () => {
  gig = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, request_id)
    values ($1, $2, $3, 1, 'Intake help', '{"task":"Intake","outcome":"An intake packet"}', 50000, 90000, 'draft', $4) returning id`, [org, own.id, sop, "lc-g-" + RUN])).id;
  const g0 = (await call("GET", `/gigs/get?id=${gig}`, own.token)).body;
  assertEquals([g0.checklist?.full, g0.checklist?.linked_available, g0.checklist?.checklist], [true, true, null], JSON.stringify(g0.checklist));
  assertEquals((await call("POST", "/gigs/checklist/attach", other.token, { gig_id: gig, from_sop: true })).body.reason, "not_found");
  assertEquals((await call("POST", "/gigs/checklist/attach", ed.token, { gig_id: gig, from_sop: true })).body.reason, "not_found", "a member who does not manage gigs");
  assertEquals((await call("POST", "/gigs/checklist/attach", own.token, { gig_id: gig, checklist_id: sop })).body.reason, "not_a_checklist");
  const at = (await call("POST", "/gigs/checklist/attach", own.token, { gig_id: gig, from_sop: true })).body;
  assertEquals([at.ok, at.checklist?.from_sop, at.checklist?.freelancer_items], [true, true, 4], JSON.stringify(at));
  assertEquals(at.checklist.items.find((x: any) => x.id === ids[4]).scope, "firm", "the attorney-only item stays with the firm");
  let t = at.checklist.updated_at;
  assertEquals((await call("POST", "/gigs/checklist/update", own.token, { gig_id: gig, items: [{ id: ids[0], scope: "everyone" }], expected: t })).body.reason, "bad_scope");
  assertEquals((await call("POST", "/gigs/checklist/update", own.token, { gig_id: gig, items: [{ id: "nope", scope: "firm" }], expected: t })).body.reason, "unknown_item");
  assertEquals((await call("POST", "/gigs/checklist/update", own.token, { gig_id: gig, items: [{ id: "bad id!" }] })).status, 400);
  const allFirm = (await call("POST", "/gigs/checklist/update", own.token, { gig_id: gig, items: ids.slice(0, 4).map((id) => ({ id, scope: "firm" })), expected: t })).body;
  assertEquals([allFirm.ok, allFirm.checklist?.freelancer_items], [true, 0]);
  assertEquals((await call("POST", "/gigs/checklist/update", own.token, { gig_id: gig, items: [{ id: ids[0], scope: "freelancer" }], expected: t })).body.reason, "stale", "an old copy of the page");
  assertEquals((await call("POST", "/gigs/publish", own.token, { id: gig })).body.reason, "checklist_no_scope", "no posting with nothing for the freelancer");
  t = allFirm.checklist.updated_at;
  assertEquals((await call("POST", "/gigs/checklist/suggest-milestones", own.token, { gig_id: gig, request_id: "sg-0", expected: t })).body.reason, "checklist_no_scope");
  const back = (await call("POST", "/gigs/checklist/update", own.token, { gig_id: gig, items: ids.map((id) => ({ id, scope: "freelancer" })), expected: t })).body;
  assertEquals(back.checklist.freelancer_items, 4, "the attorney-only item is forced back to the firm");
  t = back.checklist.updated_at;
  // DELA's grouping: Stacey's intake example
  const before = ckCalls();
  const sg = (await call("POST", "/gigs/checklist/suggest-milestones", own.token, { gig_id: gig, request_id: "sg-1", expected: t })).body;
  assertEquals(sg.ok, true, JSON.stringify(sg));
  assertEquals(ckCalls() - before, 1);
  const prompt = sent.filter((x) => x.system.startsWith(MARK)).at(-1)!.user;
  assert(prompt.includes("Create the matter record") && !prompt.includes("Confirm the conflict check"), "only the freelancer's items go to Dela AI");
  assertEquals(sg.milestones.map((m: any) => [m.title, m.item_ids, m.due]), [["Matter set up", ids.slice(0, 2), ""], ["Intake packet ready for review", ids.slice(2, 4), ""]]);
  assert(sg.milestones.every((m: any) => !("share_pct" in m)), "no price share is suggested: the gig's milestones carry titles only, as before this step");
  assertEquals(sg.checklist.items.filter((x: any) => x.scope === "freelancer").map((x: any) => x.milestone), [0, 0, 1, 1], "the grouping is saved on the gig's checklist");
  t = sg.checklist.updated_at;
  // A messy answer is made safe; a failed one changes nothing
  ckMode = "messy";
  const mz = (await call("POST", "/gigs/checklist/suggest-milestones", own.token, { gig_id: gig, request_id: "sg-2", expected: t })).body;
  assertEquals(mz.milestones.map((m: any) => m.item_ids), [[ids[0]], [ids[1], ids[2], ids[3]]], JSON.stringify(mz));
  t = mz.checklist.updated_at;
  for (const mode of ["down", "junk"] as const) {
    ckMode = mode;
    const f = (await call("POST", "/gigs/checklist/suggest-milestones", own.token, { gig_id: gig, request_id: "sg-" + mode, expected: t })).body;
    assertEquals(f.ok, false, JSON.stringify(f));
    assertEquals((await one("select updated_at from gig_checklists where gig_id = $1", [gig])).updated_at.toISOString(), new Date(t).toISOString(), "nothing changes when Dela AI fails (" + mode + ")");
  }
  ckMode = "intake";
  const again = (await call("POST", "/gigs/checklist/suggest-milestones", own.token, { gig_id: gig, request_id: "sg-3", expected: t })).body;
  assertEquals(again.ok, true, JSON.stringify(again));
  const callsBefore = ckCalls();
  const old = (await call("POST", "/gigs/checklist/suggest-milestones", own.token, { gig_id: gig, request_id: "sg-4", expected: t })).body;
  assertEquals([old.reason, old.checklist?.updated_at], ["stale", again.checklist.updated_at], "an old page cannot overwrite the grouping, and gets the saved checklist back");
  assertEquals(ckCalls(), callsBefore, "a stale request is answered before Dela AI runs, so it spends no Dela AI action");
  // The page fills the gig's milestone list from the answer (titles only)
  await pool.query("update gigs set milestones = $2 where id = $1", [gig, JSON.stringify(again.milestones.map((m: any) => ({ title: m.title })))]);
});

Deno.test("hiring: the pre-hire view, signing makes the job run, each side sees its part, the warning never blocks", async () => {
  await pool.query("update gigs set status = 'open', opened_at = now(), closes_at = now() + interval '14 days' where id = $1", [gig]);
  const prop = (await one(`insert into proposals (gig_id, freelancer_id, status, price_cents, included, excluded, schedule, days_to_deliver, sent_at)
    values ($1, $2, 'sent', 80000, 'Intake packet', 'Court filings', 'Two weeks', 10, now()) returning id`, [gig, fl.id])).id;
  const pre = (await call("GET", `/gigs/get?id=${gig}`, fl.token)).body;
  assertEquals(pre.checklist, { full: false, checklist: { title: "New client intake", freelancer_items: 4 } }, "before hiring: the title and the count only");
  assert(!JSON.stringify(pre).includes("Create the matter record"), "no item text before hiring");
  const pre2 = (await call("GET", `/gigs/get?id=${gig}`, fl2.token)).body;
  assertEquals([pre2.ok, pre2.reason, pre2.checklist, pre2.gig], [false, "not_found", undefined, undefined], "a freelancer the gig was not shown to gets nothing");
  // A freelancer the gig is shown to (a match) without a proposal: the title and the count, never an item
  await pool.query("insert into gig_matches (gig_id, person_id, fit, tier) values ($1, $2, 80, 1) on conflict do nothing", [gig, fl2.id]);
  const pre3 = (await call("GET", `/gigs/get?id=${gig}`, fl2.token)).body;
  assertEquals([pre3.ok, pre3.checklist], [true, { full: false, checklist: { title: "New client intake", freelancer_items: 4 } }], JSON.stringify(pre3.checklist));
  assert(!JSON.stringify(pre3).includes("Create the matter record") && !JSON.stringify(pre3).includes(ids[0]), "no item text or id for another freelancer");
  await pool.query("update proposals set status = 'selected' where id = $1", [prop]);
  await pool.query("update gigs set status = 'filled' where id = $1", [gig]);
  ag = (await one("insert into agreements (gig_id, proposal_id, attorney_org, attorney_person, freelancer_person, total_cents) values ($1, $2, $3, $4, $5, 80000) returning id", [gig, prop, org, own.id, fl.id])).id;
  const v1 = (await call("GET", `/agreements/get?id=${ag}`, own.token)).body;
  assertEquals(v1.current?.version, 1, JSON.stringify(v1).slice(0, 400));
  assertEquals(v1.checklist, undefined, "no run before signing");
  assertEquals((await call("POST", "/agreements/sign", own.token, { id: ag, version: 1, typed_name: "Cora Admin", consent: true })).body.both_signed, false);
  assertEquals((await call("POST", "/gigs/checklist/update", own.token, { gig_id: gig, items: [{ id: ids[0], scope: "firm" }] })).body.ok, true, "one signature: still editable");
  await call("POST", "/gigs/checklist/update", own.token, { gig_id: gig, items: [{ id: ids[0], scope: "freelancer", milestone: 0 }] });
  const both = (await call("POST", "/agreements/sign", fl.token, { id: ag, version: 1, typed_name: "Fay Lance", consent: true })).body;
  assertEquals(both.both_signed, true, JSON.stringify(both));
  assertEquals((await one("select count(*)::int n from checklist_runs where agreement_id = $1", [ag])).n, 1, "the job run is made at signing");
  assertEquals((await call("POST", "/gigs/checklist/remove", own.token, { gig_id: gig })).body.reason, "gig_signed", "fixed after signing");
  // The freelancer's side: only their items, progress by milestone, never the firm's items
  const fv = (await call("GET", `/agreements/get?id=${ag}`, fl.token)).body;
  const fj = fv.checklist;
  assertEquals([fj?.role, fj?.run?.items?.length, fj?.run?.firm], ["freelancer", 4, null], JSON.stringify(fj));
  assert(!JSON.stringify(fv).includes("Confirm the conflict check") && !JSON.stringify(fj).includes(ids[4]), "the firm's item never reaches the freelancer");
  assertEquals(fj.run.progress.map((p: any) => [p.title, p.done, p.total]), [["Matter set up", 0, 2], ["Intake packet ready for review", 0, 2]]);
  assertEquals((await call("GET", `/checklists/job?agreement=${ag}`, fl2.token)).body.reason, "not_found", "a freelancer not on the job");
  assertEquals((await call("GET", `/checklists/job?agreement=${ag}`, other.token)).body.reason, "not_found", "another firm");
  const cj = (await call("GET", `/checklists/job?agreement=${ag}`, own.token)).body;
  assertEquals([cj.role, cj.run.items.length, cj.run.firm], ["client", 5, { done: 0, total: 1 }]);
  const jr = fj.run.id;
  assertEquals((await call("POST", "/checklists/runs/item", fl.token, { run_id: jr, item_id: ids[0], state: "done", revision: 0 })).body.changed, true);
  assertEquals((await call("POST", "/checklists/runs/item", fl.token, { run_id: jr, item_id: ids[4], state: "done", revision: 0 })).body.reason, "not_found", "the firm's item does not exist for the freelancer");
  assertEquals((await call("POST", "/checklists/runs/item", own.token, { run_id: jr, item_id: ids[1], state: "done", revision: 0 })).body.reason, "freelancer_item");
  assertEquals((await call("POST", "/checklists/runs/item", own.token, { run_id: jr, item_id: ids[4], state: "done", revision: 0 })).body.changed, true, "the client records the conflict check");
  assertEquals((await call("POST", "/checklists/runs/complete", fl.token, { run_id: jr })).body.reason, "not_for_jobs");
  // A later edit of the Library checklist, saved and approved through the routes, never changes the job
  const cur = await one("select current_version v, (select body from playbook_versions where playbook_id = p.id order by version desc limit 1) b from playbooks p where id = $1", [ck]);
  const nb = { ...cur.b, items: [{ ...cur.b.items[0], text: "Create the matter record in the new system" }, ...cur.b.items.slice(1)] };
  const saveNew = (await call("POST", "/playbooks/save", own.token, { id: ck, base_version: cur.v, body: nb })).body;
  assertEquals(saveNew.ok, true, JSON.stringify(saveNew));
  const apNew = (await call("POST", "/playbooks/status", own.token, { id: ck, action: "approve" })).body;
  assertEquals(apNew.ok, true, JSON.stringify(apNew));
  const live = await one("select approved_version a from playbooks where id = $1", [ck]);
  assert(live.a > cur.v, "a newer version is approved");
  const after = (await call("GET", `/checklists/job?agreement=${ag}`, fl.token)).body.run.items;
  assertEquals(after.map((x: any) => x.text), ["Create the matter record", "Organize the received documents", "List what is missing", "Draft the welcome letter"], "the job keeps the version it was signed with");
  // "Submit for review" with an open required item: a warning, never a block
  const ms = (await call("GET", `/agreements/get?id=${ag}`, fl.token)).body.milestones;
  assertEquals(ms.map((m: any) => m.title), ["Matter set up", "Intake packet ready for review"]);
  await pool.query("update milestones set status = 'in_progress' where agreement_id = $1", [ag]);
  const sub = (await call("POST", "/milestones/submit", fl.token, { milestone_id: ms[0].id, statement: "The matter record is made. The documents come next.", request_id: "lc-s1" })).body;
  assertEquals(sub.ok, true, JSON.stringify(sub));
  assertEquals(sub.checklist_warning, [{ id: ids[1], text: "Organize the received documents" }], "the open item comes back as a warning");
  assertEquals((await one("select status from milestone_submissions where id = $1", [sub.id])).status, "with_attorney", "and the submission went on to the attorney");
  const warned = (await call("GET", `/agreements/get?id=${ag}`, own.token)).body.checklist.warnings;
  assertEquals(warned.map((w: any) => [w.milestone_id, w.open.map((x: any) => x.id)]), [[ms[0].id, [ids[1]]]], "the attorney's review shows it");
  const fw = (await call("GET", `/checklists/job?agreement=${ag}`, fl.token)).body.warnings;
  assertEquals(fw.map((w: any) => w.open.map((x: any) => x.id)), [[ids[1]]], "the freelancer sees the same warning: only their own items, never the firm's");
  // The switch off: the job, the gig and the submission answer as before
  await setSwitch("library_checklists", "off");
  try {
    assert(!("checklist" in (await call("GET", `/agreements/get?id=${ag}`, own.token)).body), "no checklist key on the agreement");
    const g = (await call("GET", `/gigs/get?id=${gig}`, own.token)).body;
    assert(g.checklist === null || g.checklist === undefined, "no checklist on the gig");
    // The attorney asks for changes; the freelancer submits again with the same item still open
    const back = (await call("POST", "/milestones/decide", own.token, { submission_id: sub.id, accept: false, note: "Please organize the documents too." })).body;
    assertEquals(back.ok, true, JSON.stringify(back));
    const s2 = (await call("POST", "/milestones/submit", fl.token, { milestone_id: ms[0].id, statement: "The matter record is made, sending it again.", request_id: "lc-s2" })).body;
    assertEquals([s2.ok, "checklist_warning" in s2], [true, false], JSON.stringify(s2));
  } finally { await setSwitch("library_checklists", "everyone"); }
});

Deno.test("link: use the newer version, remove", async () => {
  const nv = (await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "newer" })).body;
  assert(nv.ok, JSON.stringify(nv));
  const rm = (await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "remove" })).body;
  assertEquals([rm.ok, rm.changed], [true, true]);
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "remove" })).body.changed, false, "removing twice changes nothing");
  assert((await one("select count(*)::int n from audit_log where object_id = $1 and action like 'checklist_link_%'", [sop])).n >= 2, "audit lines");
});

Deno.test("review D: a freelancer without checklists on cannot see the items, so nothing is saved or shown as open for their submission", async () => {
  // The second milestone (the first already has a submission with the attorney); its items are open
  const ms0 = (await one("select id from milestones where agreement_id = $1 order by seq offset 1 limit 1", [ag])).id;
  await pool.query("update milestones set status = 'in_progress' where id = $1", [ms0]);
  // The playbook's attorney decision on this job is made (the last milestone waits for it)
  await pool.query("update engagement_checkpoints set status = 'approved' where agreement_id = $1", [ag]);
  // The switch is on for a list; the firm is on it, the freelancer is not (anyone may open DELA)
  await setSetting("access.mode", "everyone");
  await pool.query("update access_list set revoked_at = now() where bd_member_id = $1 and channel = 'access'", [fl.bd]);
  await setSwitch("library_checklists", "list");
  try {
    assertEquals((await call("GET", `/checklists/job?agreement=${ag}`, fl.token)).body, { ok: false, reason: "checklists_off" }, "the freelancer has no checklist card");
    const cj = (await call("GET", `/checklists/job?agreement=${ag}`, own.token)).body;
    assertEquals([cj.ok, cj.freelancer_on], [true, false], "the firm's card knows the freelancer cannot tick items: " + JSON.stringify(cj).slice(0, 200));
    assertEquals((await call("GET", `/agreements/get?id=${ag}`, own.token)).body.checklist.freelancer_on, false);
    const sub = (await call("POST", "/milestones/submit", fl.token, { milestone_id: ms0, statement: "The matter record is made, here it is again.", request_id: "lc-d1-" + RUN })).body;
    assertEquals([sub.ok, "checklist_warning" in sub], [true, false], JSON.stringify(sub));
    assertEquals((await one("select checklist_open from milestone_submissions where id = $1", [sub.id])).checklist_open, [], "no open items are saved for a freelancer who could not see them");
    const w = (await call("GET", `/agreements/get?id=${ag}`, own.token)).body.checklist.warnings;
    assert(!w.some((x: any) => x.submission_id === sub.id), "the attorney's view says nothing about open items for that submission: " + JSON.stringify(w));
  } finally {
    await setSwitch("library_checklists", "everyone");
    await pool.query("update access_list set revoked_at = null where bd_member_id = $1 and channel = 'access'", [fl.bd]);
    await restoreSetting("access.mode");
  }
  assertEquals((await call("GET", `/checklists/job?agreement=${ag}`, own.token)).body.freelancer_on, true, "with the switch on for the freelancer, the line goes away");
});

Deno.test("switch off: the run, gig and job routes answer checklists_off on real items, and nothing changes", async () => {
  const pageRuns = (await call("GET", `/checklists/page?id=${ck}`, ed.token)).body.runs;
  const r = pageRuns.find((x: any) => x.state !== "completed") ?? pageRuns[0];
  const g2 = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, request_id)
    values ($1, $2, $3, 1, 'Switch off gig', '{"task":"Intake","outcome":"An intake packet"}', 50000, 90000, 'draft', $4) returning id`, [org, own.id, sop, "lc-g-off-" + RUN])).id;
  const at = (await call("POST", "/gigs/checklist/attach", own.token, { gig_id: g2, checklist_id: ck })).body;
  assertEquals(at.ok, true, JSON.stringify(at));
  const runBefore = await one("select revision, state from checklist_runs where id = $1", [r.id]).catch(() => null);
  const gcBefore = (await one("select updated_at from gig_checklists where gig_id = $1", [g2])).updated_at.toISOString();
  await setSwitch("library_checklists", "off");
  try {
    const off = { ok: false, reason: "checklists_off" };
    assertEquals((await call("POST", "/checklists/runs/item", ed.token, { run_id: r.id, item_id: ids[2], state: "done", revision: 0 })).body, off, "tick");
    assertEquals((await call("POST", "/checklists/runs/complete", ed.token, { run_id: r.id })).body, off, "complete");
    assertEquals((await call("GET", `/checklists/runs/get?id=${r.id}`, ed.token)).body, off, "get");
    assertEquals((await call("POST", "/gigs/checklist/attach", own.token, { gig_id: g2, checklist_id: ck })).body, off, "attach");
    assertEquals((await call("POST", "/gigs/checklist/update", own.token, { gig_id: g2, items: [{ id: ids[0], scope: "firm" }] })).body, off, "update");
    assertEquals((await call("POST", "/gigs/checklist/remove", own.token, { gig_id: g2 })).body, off, "remove");
    assertEquals((await call("GET", `/checklists/job?agreement=${ag}`, own.token)).body, off, "job");
    assertEquals((await call("POST", "/checklists/create", own.token, { org_id: org, request_id: "off-c2", title: "Off", items: ["a"] })).body, off, "create");
  } finally { await setSwitch("library_checklists", "everyone"); }
  assertEquals(await one("select revision, state from checklist_runs where id = $1", [r.id]).catch(() => null), runBefore, "the run is unchanged");
  assertEquals((await one("select updated_at from gig_checklists where gig_id = $1", [g2])).updated_at.toISOString(), gcBefore, "the gig's checklist is unchanged");
  await pool.query("update gigs set status = 'cancelled' where id = $1", [g2]).catch(() => null);
});

Deno.test("a member whose plan ended keeps their Library role: they still read and tick; a closed account cannot sign in", async () => {
  // The plan ending is the side dropping to the free plan (side_profiles.plan_code); a Library role does not depend on the plan
  await pool.query("update side_profiles set plan_code = 'att_free' where person_id = $1 and side = 'attorney'", [ed.id]);
  try {
    const st = (await call("POST", "/checklists/runs/start", ed.token, { kind: "standalone", checklist_id: ck, request_id: "lapsed-" + RUN })).body;
    assertEquals(st.ok, true, JSON.stringify(st));
    const item = st.run.items[0].id;
    assertEquals((await call("POST", "/checklists/runs/item", ed.token, { run_id: st.run.id, item_id: item, state: "done", revision: 0 })).body.changed, true);
    assertEquals((await call("GET", `/checklists/page?id=${ck}`, ed.token)).body.ok, true);
  } finally { await pool.query("update side_profiles set plan_code = 'att_pro' where person_id = $1 and side = 'attorney'", [ed.id]); }
  const gone = await member(7, "att_pro");
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member') on conflict do nothing", [org, gone.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $3)", [org, gone.id, own.id]);
  assertEquals((await call("GET", `/checklists/page?id=${ck}`, gone.token)).body.ok, true);
  await pool.query("update people set status = 'closed' where id = $1", [gone.id]);
  assertEquals((await call("GET", `/checklists/page?id=${ck}`, gone.token)).status, 401, "a closed account");
  assertEquals((await call("POST", "/checklists/runs/start", gone.token, { kind: "standalone", checklist_id: ck, request_id: "closed-" + RUN })).status, 401);
});

Deno.test("review F and G: what Suggest milestones costs, own keys, two clicks at once, a colleague's change while Dela AI works", async () => {
  const g3 = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, request_id)
    values ($1, $2, $3, 1, 'Credits gig', '{"task":"Intake","outcome":"An intake packet"}', 50000, 90000, 'draft', $4) returning id`, [org, own.id, sop, "lc-g-cr-" + RUN])).id;
  let t = (await call("POST", "/gigs/checklist/attach", own.token, { gig_id: g3, checklist_id: ck })).body.checklist.updated_at;
  let n = 0;
  const suggest = async () => {
    const r = (await call("POST", "/gigs/checklist/suggest-milestones", own.token, { gig_id: g3, request_id: "cr-" + RUN + "-" + (++n), expected: t })).body;
    if (r.checklist?.updated_at) t = r.checklist.updated_at;
    return r;
  };
  const cost = async (fn: () => Promise<any>) => { const a = await credits(own), c = ckCalls(); const r = await fn(); return { r, charged: await credits(own) - a, ai: ckCalls() - c }; };
  try {
    // The same cost as the gig draft (ai.credits.chat, as it is)
    await setSetting("ai.credits.milestones_from_checklist", "same_as_gig_draft");
    await setSetting("ai.credits.chat", 2);
    let x = await cost(suggest);
    assertEquals([x.r.ok, x.r.saved, x.r.source, x.charged, x.ai], [true, true, "lawfecta", 2, 1], JSON.stringify(x.r).slice(0, 200));
    // A number of its own replaces it
    await setSetting("ai.credits.milestones_from_checklist", 4);
    x = await cost(suggest);
    assertEquals([x.r.ok, x.charged, x.ai], [true, 4, 1]);
    // 0 is a real value: DELA runs and nothing is counted
    await setSetting("ai.credits.milestones_from_checklist", 0);
    x = await cost(suggest);
    assertEquals([x.r.ok, x.charged, x.ai], [true, 0, 1]);
    // A missing or wrong setting is a configuration problem: refused before DELA runs, nothing charged, never a typed-in 1
    await setSetting("ai.credits.milestones_from_checklist", "same_as_gig_draft");
    await setSetting("ai.credits.chat", null);
    x = await cost(suggest);
    assertEquals([x.r, x.charged, x.ai], [{ ok: false, reason: "ai_not_set_up" }, 0, 0]);
    await restoreSetting("ai.credits.chat");
    await setSetting("ai.credits.milestones_from_checklist", "many");
    x = await cost(suggest);
    assertEquals([x.r, x.charged, x.ai], [{ ok: false, reason: "ai_not_set_up" }, 0, 0]);
    await restoreSetting("ai.credits.milestones_from_checklist");
    const unit = Number(savedSettings["ai.credits.chat"]);
    // Review G: two clicks at the same moment cost one DELA action; the second answers busy without asking DELA
    ckMode = "slow";
    const before = await credits(own), calls0 = ckCalls();
    const both = await Promise.all([1, 2].map((i) => call("POST", "/gigs/checklist/suggest-milestones", own.token, { gig_id: g3, request_id: "par-" + RUN + "-" + i, expected: t })));
    const bodies = both.map((b) => b.body);
    assertEquals(bodies.filter((b) => b.ok === true).length, 1, JSON.stringify(bodies).slice(0, 300));
    assertEquals(bodies.find((b) => b.ok !== true), { ok: false, reason: "busy" });
    assertEquals([ckCalls() - calls0, await credits(own) - before], [1, unit], "one Dela AI call, one charge");
    t = bodies.find((b) => b.ok === true).checklist.updated_at;
    // A colleague changes the checklist while DELA works: the member still gets DELA's grouping, marked not saved,
    // with the checklist as it is now (the page offers "Use these milestones" to save it with one click)
    const c1 = await credits(own);
    const pending = call("POST", "/gigs/checklist/suggest-milestones", own.token, { gig_id: g3, request_id: "stale-" + RUN, expected: t });
    await new Promise((r) => setTimeout(r, 150));
    const colleague = (await call("POST", "/gigs/checklist/update", own.token, { gig_id: g3, items: [{ id: ids[3], scope: "firm" }], expected: t })).body;
    assertEquals(colleague.ok, true, JSON.stringify(colleague));
    const late = (await pending).body;
    assertEquals([late.ok, late.saved, late.reason, late.checklist?.updated_at, late.milestones?.length], [true, false, "stale", colleague.checklist.updated_at, 2], JSON.stringify(late).slice(0, 300));
    assert(Array.isArray(late.grouping) && late.grouping.length === 4, "the grouping comes back to apply");
    assertEquals(await credits(own) - c1, unit, "the Dela AI action was used: the answer was delivered");
    // "Use these milestones" saves it against the checklist as it is now (the item the colleague kept for the firm stays there)
    const use = (await call("POST", "/gigs/checklist/update", own.token, { gig_id: g3, items: late.grouping.map((x: any) => ({ id: x.id, milestone: x.milestone })), expected: late.checklist.updated_at })).body;
    assertEquals(use.ok, true, JSON.stringify(use));
    assertEquals(use.checklist.items.find((x: any) => x.id === ids[3]).scope, "firm");
    t = use.checklist.updated_at;
    ckMode = "intake";
    // The member's own key: nothing is counted, and Lawfecta's key is never used, not even when the own key fails
    await setSwitch("byok", "everyone");
    const k = (await call("POST", "/ai/key", own.token, { provider: "openai", key: OWN_KEY, request_id: crypto.randomUUID() })).body;
    assertEquals(k.ok, true, JSON.stringify(k));
    const mark = sent.length;
    x = await cost(suggest);
    assertEquals([x.r.ok, x.r.source, x.charged, x.ai], [true, "own_key", 0, 1], JSON.stringify(x.r).slice(0, 200));
    ownKeyDown = true;
    x = await cost(suggest);
    assertEquals([x.r.ok, x.r.reason, x.charged], [false, "ai_failed", 0], JSON.stringify(x.r));
    const used = sent.slice(mark).map((c) => c.key);
    assert(used.length >= 2 && used.every((key) => key === OWN_KEY), "every call went to the member's own key, never Lawfecta's: " + used.map((u) => u.slice(0, 12)).join(","));
  } finally {
    ckMode = "intake";
    ownKeyDown = false;
    await call("POST", "/ai/key/remove", own.token, {});
    await pool.query("update ai_prefs set mode = 'lawfecta' where person_id = $1", [own.id]);
    await setSwitch("byok", "off");
    await restoreSetting("ai.credits.chat");
    await restoreSetting("ai.credits.milestones_from_checklist");
    await pool.query("update gigs set status = 'cancelled' where id = $1", [g3]).catch(() => null);
  }
});

Deno.test("Dela AI drafts a checklist: POST /documents/draft with type checklist, switch on and off", async () => {
  const saved = (await one("select dela_doc_firm_save($1, $2::jsonb) r", [own.id, JSON.stringify({ size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", roles: [{ name: "Attorney", kind: "attorney" }, { name: "Paralegal", kind: "staff" }], systems: {} })])).r;
  assertEquals(saved.ok, true, JSON.stringify(saved));
  const d = (await call("POST", "/documents/draft", own.token, { org_id: org, request_id: "dr-" + RUN, type: "checklist", answers: { name: "Drafted intake" } })).body;
  assertEquals(d.ok, true, JSON.stringify(d).slice(0, 300));
  const v = await one("select p.doc_type, v.body from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = $1", [d.id]);
  assertEquals([v.doc_type, v.body.type, v.body.items.map((x: any) => x.text)], ["checklist", "checklist", DRAFTED.items.map((x) => x.text)]);
  assertEquals(v.body.items[2].role, "attorney_only", "a firm keeps Dela AI's Attorney only item");
  // Switch off: the four process types only. The checklist type is not asked for; DELA is asked for an SOP
  await setSwitch("library_checklists", "off");
  try {
    const mark = sent.length;
    const off = (await call("POST", "/documents/draft", own.token, { org_id: org, request_id: "dr-off-" + RUN, type: "checklist", answers: { name: "Not a checklist" } })).body;
    const asked = sent.slice(mark).map((c) => c.system.slice(0, 80));
    assert(asked.length >= 1 && asked.every((x) => !x.startsWith(DRAFT_MARK)) && asked[0].includes("writing one SOP"), "Dela AI is asked for an SOP: " + JSON.stringify(asked));
    assertEquals(off.ok, false, "the stand-in gives no SOP, so nothing is saved: " + JSON.stringify(off));
    assertEquals((await one("select count(*)::int n from playbooks where org_id = $1 and doc_type = 'checklist' and title = 'Not a checklist'", [org])).n, 0);
  } finally { await setSwitch("library_checklists", "everyone"); }
});

Deno.test("changing the type into or out of a checklist is refused", async () => {
  const intoCk = await call("POST", "/documents/type", own.token, { id: sop, type: "checklist" });
  assertEquals(intoCk.status, 400, "a checklist is not a type an SOP can become");
  assertEquals((await call("POST", "/documents/type", own.token, { id: ck, type: "sop" })).body, { ok: false, reason: "checklist_type_fixed" }, "a checklist cannot become an SOP");
  assertEquals((await one("select doc_type from playbooks where id = $1", [sop])).doc_type, "sop");
  assertEquals((await one("select doc_type from playbooks where id = $1", [ck])).doc_type, "checklist");
  // Review E: the database refuses it too, whatever path tries
  const err = await pool.query("update playbooks set doc_type = 'sop' where id = $1", [ck]).then(() => "", (e: Error) => String(e.message));
  assert(err.includes("checklist_type_fixed"), err);
  const err2 = await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 999, $2, $3)", [ck, { schema: 2, type: "sop", title: "Not a checklist", steps: [] }, own.id]).then(() => "", (e: Error) => String(e.message));
  assert(err2.includes("checklist_type_fixed"), err2);
});

Deno.test("export: a checklist as CSV has the columns #, Item, Required, Who", async () => {
  const r = (await call("POST", "/playbooks/export", own.token, { id: ck, format: "csv", request_id: crypto.randomUUID() })).body;
  assertEquals([r.ok, r.type], [true, "text/csv"], JSON.stringify(r).slice(0, 200));
  assert(/^Dela AI - INT-\d+ New client intake - v\d+ - \d{4}-\d{2}-\d{2}\.csv$/.test(r.name), r.name);
  assertEquals(r.text, "\uFEFF" + [
    ["#", "Item", "Required", "Who"],
    ["1", "Create the matter record in the new system", "Yes", "Anyone"],
    ["2", "Organize the received documents", "Yes", "Anyone"],
    ["3", "List what is missing", "No", "Paralegal"],
    ["4", "Draft the welcome letter", "Yes", "Anyone"],
    ["5", "Confirm the conflict check", "Yes", "Attorney only"],
  ].map((row) => row.map((c) => '"' + c + '"').join(",") + "\r\n").join(""), "one row per item, the role or Attorney only or Anyone");
});

Deno.test("agency: no \"Attorney only\" item in an agency's Library; the Library limit refuses a checklist like a playbook", async () => {
  const hiring = (await one("select state from feature_switches where key = 'agency_hiring'")).state;
  await setSwitch("agency_hiring", "everyone");
  try {
    const bd = BD + 9;
    const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, 'Checklist agency', 'lc9@test.invalid') returning id", [bd])).id;
    await pool.query("select dela_ensure_side($1, 'freelancer', 'fl_business', 'staff_grant')", [id]);
    await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
    const agency = (await one("insert into organizations (kind, name, owner_person_id) values ('agency', 'Checklist Agency LLC', $1) returning id", [id])).id;
    const tok = "ds_test_" + crypto.randomUUID();
    await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, 'freelancer', 1, now() + interval '1 hour')", [await sessionHash(tok), id]);
    const fs = (await one("select dela_doc_firm_save_side($1, 'freelancer', $2::jsonb) r", [id, JSON.stringify({ size: "solo", practice_areas: ["Marketing"], jurisdictions: "Texas", roles: [{ name: "Owner", kind: "staff" }], systems: {} })])).r;
    assertEquals(fs.ok, true, JSON.stringify(fs));
    const L = (await call("GET", "/library?org=" + agency, tok)).body;
    assertEquals([L.org_id, L.list?.checklists_on, L.list?.agency], [agency, true, true], JSON.stringify(L).slice(0, 300));
    assertEquals((await call("GET", `/library?org=${org}`, own.token)).body.list.agency, false, "a firm's Library is not an agency's");
    const bad = (await call("POST", "/checklists/create", tok, { org_id: agency, request_id: "ag-1-" + RUN, title: "Agency intake", items: [{ text: "Check the brief", role: "attorney_only" }] })).body;
    assertEquals(bad, { ok: false, reason: "attorney_only_agency" }, "an agency's checklist cannot have an Attorney only item");
    const okc = (await call("POST", "/checklists/create", tok, { org_id: agency, request_id: "ag-2-" + RUN, title: "Agency intake", items: [{ text: "Check the brief" }] })).body;
    assertEquals(okc.ok, true, JSON.stringify(okc));
    const v = (await one("select current_version v, (select body from playbook_versions where playbook_id = p.id order by version desc limit 1) b from playbooks p where id = $1", [okc.id]));
    const sv = (await call("POST", "/playbooks/save", tok, { id: okc.id, base_version: v.v, body: { ...v.b, items: v.b.items.map((x: any) => ({ ...x, role: "attorney_only" })) } })).body;
    assertEquals(sv.reason, "attorney_only_agency", "and a save cannot add one: " + JSON.stringify(sv));
    // DELA's draft for an agency: an "Attorney only" item in DELA's answer is saved with no role (nobody there could tick it)
    const dr = (await call("POST", "/documents/draft", tok, { org_id: agency, request_id: "ag-dr-" + RUN, type: "checklist", answers: { name: "Agency drafted intake" } })).body;
    assertEquals(dr.ok, true, JSON.stringify(dr).slice(0, 300));
    const db = (await one("select p.doc_type, v.body from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = $1", [dr.id]));
    assertEquals([db.doc_type, db.body.items.map((x: any) => x.role ?? "")], ["checklist", ["Paralegal", "", ""]], JSON.stringify(db.body.items));
    // The agency's playbook limit: a checklist is a Library document and is refused exactly as a playbook is.
    // Review H: one below the limit, the same request twice: saved, then "already saved" although the Library is now full
    const n = (await one("select dela_pb_count($1) n", [agency])).n;
    await pool.query("update settings set value = $1 where key = 'agency.playbooks_saved'", [JSON.stringify(n + 1)]);
    const last = (await call("POST", "/checklists/create", tok, { org_id: agency, request_id: "ag-5-" + RUN, title: "The last one", items: [{ text: "Item" }] })).body;
    assertEquals(last.ok, true, JSON.stringify(last));
    assertEquals((await call("POST", "/checklists/create", tok, { org_id: agency, request_id: "ag-5-" + RUN, title: "The last one", items: [{ text: "Item" }] })).body, { ok: true, duplicate: true, id: last.id }, "a repeat answers already saved");
    const full = (await call("POST", "/checklists/create", tok, { org_id: agency, request_id: "ag-3-" + RUN, title: "One more", items: [{ text: "Item" }] })).body;
    const pbFull = (await call("POST", "/playbooks/create", tok, { org_id: agency, request_id: "ag-4-" + RUN, title: "One more playbook" })).body;
    assertEquals(full, { ok: false, reason: "playbook_limit", count: n + 1, limit: n + 1 }, JSON.stringify(full));
    assertEquals([pbFull.reason, pbFull.count, pbFull.limit], [full.reason, full.count, full.limit], "the same refusal a playbook gets: " + JSON.stringify(pbFull));
    // Review A: someone outside the full agency learns nothing of it (no count, no limit, no kind)
    assertEquals((await call("POST", "/checklists/create", other.token, { org_id: agency, request_id: "ag-x-" + RUN, title: "Probe", items: [{ text: "Item", role: "attorney_only" }] })).body, { ok: false, reason: "not_found" });
    assertEquals((await call("POST", "/checklists/create", own.token, { org_id: agency, request_id: "ag-y-" + RUN, title: "Probe", items: [{ text: "Item" }] })).body, { ok: false, reason: "not_found" });
  } finally {
    if (savedSettings["agency.playbooks_saved"] !== undefined) await pool.query("update settings set value = $1 where key = 'agency.playbooks_saved'", [JSON.stringify(savedSettings["agency.playbooks_saved"])]);
    // Leave no agency behind (history is append-only: the test firm is closed and stops being an agency)
    await pool.query("update organizations set kind = 'firm', status = 'closed' where kind = 'agency' and name = 'Checklist Agency LLC'");
    assertEquals((await one("select count(*)::int n from organizations where kind = 'agency' and name = 'Checklist Agency LLC'")).n, 0);
    await setSwitch("agency_hiring", hiring);
  }
});

Deno.test("teardown", async () => {
  for (const k of SWITCHES) await setSwitch(k, saved[k]);
  for (const k of SETTINGS) if (savedSettings[k] !== undefined) await pool.query("update settings set value = $2 where key = $1", [k, JSON.stringify(savedSettings[k])]);
  await pool.end();
});
