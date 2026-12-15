// Step 131: the playbook holds the whole process (docs/briefs/step-128-playbook-container.md). The routes with the
// switch playbook_container off (every answer as before) and on: the Library list, "How we handle it" and the owner role
// on a heading (sensitive data removed, limits, a stale page), "Move into a playbook", checklists on Workflows,
// "Always use this checklist", the judgment "Playbook" type retired for new documents, the gig draft that brings the
// always-used checklist and groups its items into milestones in the same one Dela AI call (success, Dela AI down, a
// junk answer, no Dela AI), and the Team work run started by itself. The real handler and the local test database,
// with an OpenAI stand-in. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/playbook_container_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { GIG_SYSTEM } from "./lib/gigs/model.ts";
import { GIG_CHECKLIST_MARK, guidanceIn, milestonesErrorText, ownerRoleIn } from "./lib/library/container.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";

const LAWFECTA = "sk-lawfecta" + "P".repeat(40); // rules-ok: a made-up test key
const OWN_KEY = "sk-proj-member" + "c".repeat(40); // rules-ok: a made-up test key
const sent: Array<{ system: string; user: string; key: string }> = [];
// The member's own key answers 401 (a key that stopped working)
let ownKeyDown = false;
let gigMode: "ok" | "down" | "junk" = "ok";
// Runs while Dela AI drafts a gig (between the preview of the always-used checklist and the gig being made), to make
// the checklist change in the meantime
let onGigAi: (() => Promise<unknown>) | null = null;
const answer = (content: string) => Response.json({ model: "gpt-test", choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
const GIG_MARK = GIG_SYSTEM.slice(0, 60);
const GIG_PUBLIC = { title: "Open new client matters", task: "Open each new client matter in the firm's system.", outcome: "Matters open and organized", steps: ["Create", "Organize"],
  tools: [], timing: "2 hours", state: "TX", practice_area: "Family law", skills: [] };

const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const key = (new Headers(init.headers ?? {}).get("authorization") ?? "").replace("Bearer ", "");
  // The own-key test when a member saves a key
  if (url.startsWith("https://api.openai.com/v1/models")) return Response.json({ data: [{ id: "gpt-5.4-mini" }] });
  if (!url.startsWith("https://api.openai.com/v1/chat/completions")) throw new Error("unexpected fetch " + url);
  const body = JSON.parse(String(init.body));
  const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
  sent.push({ system, user, key });
  if (key === OWN_KEY && ownKeyDown) return Response.json({ error: { code: "invalid_api_key" } }, { status: 401 });
  if (system.startsWith(GIG_MARK)) {
    if (onGigAi) await onGigAi();
    if (gigMode === "down") return Response.json({ error: { code: "server_error" } }, { status: 503 });
    if (gigMode === "junk") return answer("Here is a lovely gig, I hope it helps.");
    if (!system.includes(GIG_CHECKLIST_MARK)) return answer(JSON.stringify(GIG_PUBLIC));
    const part = user.split("The checklist the firm always uses with this work.")[1] ?? "";
    const ids = [...part.matchAll(/\[([A-Za-z0-9_-]+)\]/g)].map((m) => m[1]);
    return answer("```json\n" + JSON.stringify({ ...GIG_PUBLIC, milestones: [
      { name: "Matter set up", deliverable: "The matter record and the organized documents.", item_ids: ids.slice(0, 2) },
      { name: "Welcome letter ready", deliverable: "The draft welcome letter.", item_ids: ids.slice(2) },
    ] }) + "\n```");
  }
  return answer(JSON.stringify(body.response_format ? { client_info: false, kinds: [] } : {}));
}) as typeof fetch;

const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: "playbook-container-test-secret-0123456789" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
  }), deps);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
type M = { token: string; id: string; bd: number };
async function member(n: number, plan: string): Promise<M> {
  const bd = 8_960_000 + RUN * 10 + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Container " + n, `pc${n}-${RUN}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const gigCalls = () => sent.filter((x) => x.system.startsWith(GIG_MARK)).length;
const credits = async (m: M) => Number((await one("select coalesce(sum(used + reserved), 0)::int n from quota_usage where person_id = $1 and feature_key = 'ai.runs'", [m.id])).n);
const setSwitch = (key: string, state: string) => pool.query("update feature_switches set state = $1 where key = $2", [state, key]);
const SWITCHES = ["playbook_container", "ai_generation", "playbook_library", "library_areas", "library_headings", "library_checklists", "document_standard", "team_assignments",
  "flex_gigs", "engagements", "profiles", "milestone_check", "hide_last_names", "byok", "library_sources", "handoff_kit", "gig_categories"];
const saved: Record<string, string> = {};
let savedLinkedin: unknown = null;

let own: M, ed: M, vw: M, other: M, fl: M;
let org = "", sop = "", wf = "", ck = "", pj = "", h1 = "", h2 = "";
let ids: string[] = [];
const INTAKE = [
  { text: "Create the matter record", required: true },
  { text: "Organize the received documents", required: true },
  { text: "Draft the welcome letter", required: true },
  { text: "Confirm the conflict check", required: true, role: "attorney_only" },
];
const SOP_BODY = {
  schema: 2, type: "sop", title: "Open a new client matter", lifecycle: "INT", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Open every new client matter the same way.",
  scope: "Every new client matter.", trigger: "A client signs.", before_you_start: ["Access to the matter system"], timing: "Same day.", quality_check: ["The matter is open"],
  done_when: "The matter is open.", saved_in: "The matter system", related_links: [], decisions: [],
  steps: [{ text: "Create the matter.", raci: { Paralegal: "R,A" }, role: "Paralegal" }, { text: "Approve the engagement.", raci: { Attorney: "R,A" }, role: "Attorney", attorney_decides: true }],
};
async function doc(type: string, title: string, body: Record<string, unknown>): Promise<string> {
  const id = (await one(`insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type, area_key, lifecycle) values ($1, $2, $3, $4, 100, $5, 'client_intake', 'INT') returning id`,
    [org, title, "pc-" + type + "-" + crypto.randomUUID(), own.id, type])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [id, { schema: 2, type, title, ...body }, own.id]);
  return id;
}
const draft = (who: M, req: string, extra: Record<string, unknown> = {}) =>
  call("POST", "/gigs/draft", who.token, { playbook_id: sop, request_id: req + "-" + RUN, budget_min: 300, budget_max: 900, ...extra }).then((r) => r.body);

Deno.test("helpers: what a request sends for How we handle it, and the plain reasons", () => {
  assertEquals(guidanceIn(undefined), { ok: true, guidance: null });
  assertEquals(guidanceIn({ principles: "  Listen first\r\nThen act ", examples: "" }), { ok: true, guidance: { principles: "Listen first\nThen act", examples: "" } });
  assertEquals(guidanceIn({ secret: "x" }), { ok: false });
  assertEquals(guidanceIn({ principles: 5 }), { ok: false });
  assertEquals(guidanceIn(["principles"]), { ok: false });
  assertEquals(ownerRoleIn("  Intake   paralegal "), "Intake paralegal");
  assertEquals(ownerRoleIn(null), null);
  for (const c of ["ai_off", "no_ai", "ai_failed", "bad_answer", "no_freelancer_items"] as const) {
    const t = milestonesErrorText(c);
    assert(t.length > 20 && !t.includes("—") && t.endsWith("."), c);
  }
});

Deno.test("setup", async () => {
  for (const k of SWITCHES) saved[k] = (await one("select state from feature_switches where key = $1", [k]))?.state;
  savedLinkedin = (await one("select value from settings where key = 'verify.freelancer_linkedin'"))?.value;
  for (const k of ["ai_generation", "playbook_library", "library_areas", "library_headings", "library_checklists", "document_standard", "team_assignments", "flex_gigs", "engagements", "profiles"]) await setSwitch(k, "everyone");
  for (const k of ["playbook_container", "milestone_check", "hide_last_names", "byok", "library_sources", "handoff_kit", "gig_categories"]) await setSwitch(k, "off");
  await pool.query("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
  [own, ed, vw, other, fl] = [await member(1, "att_pro"), await member(2, "att_pro"), await member(3, "att_pro"), await member(4, "att_pro"), await member(5, "fl_plus")];
  org = (await one("select dela_side_org($1, 'attorney') o", [own.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member'), ($1, $3, 'member') on conflict do nothing", [org, ed.id, vw.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $4), ($1, $3, 'viewer', $4)", [org, ed.id, vw.id, own.id]);
  await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Container Legal\"}', '{}', 100)", [own.id]);
  await pool.query("insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'pc', 'TX', $2, $2, 'C', 'video', 'verified')", [own.id, "PC" + own.bd]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [own.id]);
  await pool.query("insert into firm_profiles (org_id, body) values ($1, $2) on conflict (org_id) do update set body = excluded.body", [org, { signatory_name: "Cora Admin", billing_address: "1 Main St, Austin TX", service_email: "notices@example.com" }]);
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"Fay\"}', '{}', 100, now())", [fl.id]);
  sop = await doc("sop", "Open a new client matter", SOP_BODY);
  wf = await doc("workflow", "Intake to signed engagement", {});
  pj = await doc("playbook", "An upset client", { situations: ["A client is unhappy with a bill"], principles: ["Listen first"], preferred: "Call the client the same day.",
    fallbacks: ["Offer a meeting"], hard_limits: ["Never promise a refund"], escalation: [{ issue: "The client threatens to leave", decider_role: "Attorney", how_fast: "Same day" }],
    scripts: ["Thank you for telling us."], examples: ["A client called about an invoice."] });
  const c = (await call("POST", "/checklists/create", own.token, { org_id: org, request_id: "pc-ck-" + RUN, title: "New client intake list", area_key: "client_intake", items: INTAKE })).body;
  assertEquals(c.ok, true, JSON.stringify(c));
  ck = c.id;
  ids = (await one("select body from playbook_versions where playbook_id = $1 and version = 1", [ck])).body.items.map((x: any) => x.id);
  assertEquals((await call("POST", "/playbooks/status", own.token, { id: ck, action: "approve" })).body.ok, true, "the checklist is approved");
});

Deno.test("switch off: every answer is as before", async () => {
  const lib = (await call("GET", `/library?org=${org}`, own.token)).body;
  assert(!("container" in lib) && !("container" in lib.list), "no container flag: " + JSON.stringify(Object.keys(lib)));
  const h = (await call("POST", "/library/headings", own.token, { org_id: org, title: "Off heading", request_id: "pc-off-" + RUN, guidance: { principles: "ignored" }, owner_role: "Paralegal" })).body;
  assertEquals(h.ok, true, JSON.stringify(h));
  assert(!("guidance" in h.headings[0]) && !("owner_role" in h.headings[0]), "the step 127 answer, guidance ignored");
  assertEquals((await one("select guidance, owner_role from library_headings where id = $1", [h.id])), { guidance: {}, owner_role: "" });
  await pool.query("update library_headings set removed_at = now() where id = $1", [h.id]);
  assertEquals((await call("POST", "/library/headings/guidance-from", own.token, { heading_id: h.id, playbook_id: pj, request_id: "gf-off" })).body, { ok: false, reason: "container_off" });
  assertEquals((await call("POST", "/library/headings/guidance-from", own.token, { heading_id: h.id, playbook_id: pj })).status, 400, "a request id is needed");
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "always", on: true })).status, 400, "no \"always\" with the switch off");
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: wf, action: "set", checklist_id: ck })).body.reason, "sop_only", "no link on a Workflow");
  const lg = (await call("GET", `/checklists/link?sop=${sop}`, own.token)).body;
  assert(lg.ok && !("always_use" in lg) && !("doc_type" in lg), JSON.stringify(lg));
  const st = (await call("GET", "/documents/starters", own.token)).body;
  assert("playbook" in st.types && st.starters.some((x: any) => x.type === "playbook"), "the Playbook type is still offered");
  assertEquals((await call("POST", "/playbooks/create", own.token, { org_id: org, request_id: "pc-pb-off-" + RUN, title: "Old kind", type: "playbook" })).body.ok, true, "a Playbook can still be made");
});

Deno.test("switch on: the Library list, How we handle it, the owner role, sensitive data, limits and a stale page", async () => {
  await setSwitch("playbook_container", "everyone");
  const lib = (await call("GET", `/library?org=${org}`, own.token)).body;
  assertEquals([lib.container, lib.list.container], [true, true]);
  // A reader, another firm and a freelancer cannot make one
  assertEquals((await call("POST", "/library/headings", vw.token, { org_id: org, title: "Reader", request_id: "pc-r" })).body.reason, "not_allowed");
  assertEquals((await call("POST", "/library/headings", other.token, { org_id: org, title: "Other", request_id: "pc-o" })).body.reason, "not_found");
  assertEquals((await call("POST", "/library/headings", own.token, { org_id: org, title: "Bad", request_id: "pc-b", guidance: { secret: "x" } })).body.reason, "bad_request");
  assertEquals((await call("POST", "/library/headings", own.token, { org_id: org, title: "Bad", request_id: "pc-b", guidance: "text" })).body.reason, "bad_request");
  const ownerMax = Number((await one("select value from settings where key = 'library.owner_role_max_chars'")).value);
  const tooLong = (await call("POST", "/library/headings", own.token, { org_id: org, title: "Bad", request_id: "pc-b", owner_role: "r".repeat(ownerMax + 1) })).body;
  assertEquals([tooLong.reason, tooLong.max], ["owner_role_too_long", ownerMax], "the limit comes from Settings");
  const max = Number((await one("select value from settings where key = 'library.guidance_max_chars'")).value);
  const long = (await call("POST", "/library/headings", own.token, { org_id: org, title: "Long", request_id: "pc-l", guidance: { examples: "x".repeat(max + 1) } })).body;
  assertEquals([long.reason, long.field, long.max], ["guidance_too_long", "examples", max], "the limit comes from Settings");
  const body = { org_id: org, title: "New client intake", description: "From inquiry to open matter", area_key: "client_intake", request_id: "pc-h1-" + RUN, owner_role: "Intake paralegal",
    guidance: { principles: "Listen first.", hard_limits: "Never promise a result. Password: hunter2secret" } };
  const r = (await call("POST", "/library/headings", ed.token, body)).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  h1 = r.id;
  assert(r.notices?.some((n: string) => n.includes("sensitive data")), "the notice says sensitive data was removed: " + JSON.stringify(r.notices));
  const saved1 = await one("select guidance, owner_role from library_headings where id = $1", [h1]);
  assert(!JSON.stringify(saved1.guidance).includes("hunter2secret"), "the password is never saved");
  assertEquals([saved1.guidance.principles, saved1.owner_role], ["Listen first.", "Intake paralegal"]);
  assertEquals((await call("POST", "/library/headings", ed.token, body)).body.id, h1, "a double click makes one");
  const hd = r.headings.find((x: any) => x.id === h1);
  assertEquals(Object.keys(hd.guidance).sort(), ["escalation", "examples", "hard_limits", "principles", "scripts"]);
  assertEquals([hd.owner_role, hd.description], ["Intake paralegal", "From inquiry to open matter"]);
  assert(typeof hd.updated_at === "string", "updated_at is on each heading");
  // A box left out keeps its text; a stale page is refused with the current headings
  const up = (await call("POST", "/library/headings", own.token, { org_id: org, id: h1, title: "New client intake", description: "From inquiry to open matter", guidance: { scripts: "Thank you for calling." }, expected: hd.updated_at })).body;
  assertEquals([up.ok, up.changed], [true, true], JSON.stringify(up));
  const g2 = (await one("select guidance from library_headings where id = $1", [h1])).guidance;
  assertEquals([g2.principles, g2.scripts], ["Listen first.", "Thank you for calling."]);
  const stale = (await call("POST", "/library/headings", ed.token, { org_id: org, id: h1, title: "New client intake", guidance: { scripts: "Old page" }, expected: hd.updated_at })).body;
  assertEquals(stale.reason, "stale", JSON.stringify(stale));
  assert(Array.isArray(stale.headings));
  // A reader sees the guidance; another firm's Library is closed
  const rd = (await call("GET", `/library?org=${org}`, vw.token)).body.list.headings.find((x: any) => x.id === h1);
  assertEquals(rd.guidance.scripts, "Thank you for calling.");
  // Another firm asking for this Library gets its own Library instead (the org it may not see is ignored), never this one
  const ownOrg = (await one("select dela_side_org($1, 'attorney') o", [other.id])).o;
  const ot = await call("GET", `/library?org=${org}`, other.token);
  assertEquals([ot.status, ot.body.ok, ot.body.org_id], [200, true, ownOrg], "another firm gets its own Library: " + JSON.stringify(ot.body).slice(0, 200));
  assert(ownOrg !== org && !JSON.stringify(ot.body).includes("Thank you for calling."), "another firm sees nothing of this one");
  // A freelancer is refused at the door
  assertEquals(await call("GET", `/library?org=${org}`, fl.token), { status: 403, body: { error: "clients_only" } }, "a freelancer never sees the guidance");
});

Deno.test("switch on: the page learns the limits, sensitive data in the name, description and owner, and Save details keeps the area (review fixes)", async () => {
  // The longest box and owner role come with the Library list, from Settings
  const L = (await call("GET", `/library?org=${org}`, own.token)).body.list;
  const gMax = Number((await one("select value from settings where key = 'library.guidance_max_chars'")).value);
  const oMax = Number((await one("select value from settings where key = 'library.owner_role_max_chars'")).value);
  assertEquals([L.guidance_max_chars, L.owner_role_max_chars], [gMax, oMax], "the page limits the boxes as the database does");
  // A Social Security number typed into the name, "What this playbook covers" and the owner is never saved
  const ssn = "123-45-6789";
  const r = (await call("POST", "/library/headings", ed.token, { org_id: org, title: "Intake " + ssn, description: "For the client with SSN " + ssn, owner_role: "Paralegal " + ssn, request_id: "pc-ssn-" + RUN })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assert(r.notices?.some((n: string) => n.includes("sensitive data")), "the notice says sensitive data was removed: " + JSON.stringify(r.notices));
  const row = await one("select title, description, owner_role from library_headings where id = $1", [r.id]);
  assert(![row.title, row.description, row.owner_role].some((t: string) => t.includes(ssn)), "the number is in none of them: " + JSON.stringify(row));
  assert(row.title.startsWith("Intake ") && row.description.startsWith("For the client") && row.owner_role.startsWith("Paralegal"), JSON.stringify(row));
  // The same on a change to the details
  const hd = r.headings.find((x: any) => x.id === r.id);
  const ch = (await call("POST", "/library/headings", ed.token, { org_id: org, id: r.id, title: "Intake", description: "Password: hunter2secret", expected: hd.updated_at })).body;
  assertEquals([ch.ok, ch.notices?.length], [true, 1], JSON.stringify(ch));
  assert(!(await one("select description from library_headings where id = $1", [r.id])).description.includes("hunter2secret"), "the password is never saved");
  // "Save details" with a new area keeps it after a reload; a request without area_key keeps it too
  let at = ch.heading.updated_at;
  const area = (await call("POST", "/library/headings", ed.token, { org_id: org, id: r.id, title: "Intake", description: "", area_key: "billing", expected: at })).body;
  assertEquals([area.ok, area.changed, area.heading?.area_key], [true, true, "billing"], JSON.stringify(area));
  assertEquals((await call("GET", `/library?org=${org}`, ed.token)).body.list.headings.find((x: any) => x.id === r.id).area_key, "billing", "the area is there after a reload");
  at = area.heading.updated_at;
  const same = (await call("POST", "/library/headings", ed.token, { org_id: org, id: r.id, title: "Intake", description: "", area_key: "billing", expected: at })).body;
  assertEquals([same.ok, same.changed], [true, false], "the same area again changes nothing");
  const keep = (await call("POST", "/library/headings", ed.token, { org_id: org, id: r.id, title: "Intake", description: "Kept area", expected: at })).body;
  assertEquals([keep.ok, keep.heading?.area_key], [true, "billing"], "an older page without area_key keeps the area: " + JSON.stringify(keep));
  at = keep.heading.updated_at;
  // An area turned off for the firm is refused; the area already saved stays even when it is turned off later
  await pool.query("insert into library_org_areas (org_id, area_key, enabled) values ($1, 'marketing', false) on conflict (org_id, area_key) do update set enabled = false", [org]);
  try {
    const off = (await call("POST", "/library/headings", ed.token, { org_id: org, id: r.id, title: "Intake", description: "Kept area", area_key: "marketing", expected: at })).body;
    assertEquals(off.reason, "area_not_enabled", JSON.stringify(off));
    assertEquals((await one("select area_key from library_headings where id = $1", [r.id])).area_key, "billing", "nothing saved");
    await pool.query("insert into library_org_areas (org_id, area_key, enabled) values ($1, 'billing', false) on conflict (org_id, area_key) do update set enabled = false", [org]);
    const still = (await call("POST", "/library/headings", ed.token, { org_id: org, id: r.id, title: "Intake", description: "Area turned off since", area_key: "billing", expected: at })).body;
    assertEquals([still.ok, still.heading?.area_key], [true, "billing"], "its own area, turned off since, does not block a save: " + JSON.stringify(still));
    const clear = (await call("POST", "/library/headings", ed.token, { org_id: org, id: r.id, title: "Intake", description: "Area turned off since", area_key: "", expected: still.heading.updated_at })).body;
    assertEquals([clear.ok, clear.changed, clear.heading?.area_key], [true, true, null], "an empty area clears it: " + JSON.stringify(clear));
  } finally {
    await pool.query("delete from library_org_areas where org_id = $1 and area_key in ('marketing', 'billing')", [org]);
  }
  await pool.query("update library_headings set removed_at = now() where id = $1", [r.id]);
});

Deno.test("switch on: one document under several headings, each in its own order", async () => {
  const h = (await call("POST", "/library/headings", own.token, { org_id: org, title: "Matter opening", request_id: "pc-h2-" + RUN })).body;
  h2 = h.id;
  let list = h.headings;
  const at = (id: string) => list.find((x: any) => x.id === id).updated_at;
  let r = (await call("POST", "/library/headings/items", ed.token, { org_id: org, id: h1, items: [sop, wf], expected: at(h1) })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  list = r.headings;
  r = (await call("POST", "/library/headings/items", ed.token, { org_id: org, id: h2, items: [wf, sop], expected: at(h2) })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assertEquals([r.headings.find((x: any) => x.id === h1).items, r.headings.find((x: any) => x.id === h2).items], [[sop, wf], [wf, sop]], "both keep the documents, each in its own order");
  assertEquals((await call("POST", "/library/headings/items", vw.token, { org_id: org, id: h1, items: [sop], expected: at(h1) })).body.reason, "not_allowed");
  // "Take out of heading" from one playbook leaves the document in the other (review fix: heading_id)
  const out = (await call("POST", "/library/headings/take-out", ed.token, { org_id: org, playbooks: [wf], heading_id: h2 })).body;
  assertEquals([out.ok, out.taken_out], [true, 1], JSON.stringify(out));
  assertEquals([out.headings.find((x: any) => x.id === h1).items, out.headings.find((x: any) => x.id === h2).items], [[sop, wf], [sop]], "out of the second playbook only");
  assertEquals((await call("POST", "/library/headings/take-out", ed.token, { org_id: org, playbooks: [wf], heading_id: "nope" })).status, 400, "heading_id is an id");
  const back = (await call("POST", "/library/headings/items", ed.token, { org_id: org, id: h2, items: [wf, sop], expected: out.headings.find((x: any) => x.id === h2).updated_at })).body;
  assertEquals(back.ok, true, JSON.stringify(back));
});

Deno.test("switch on: Move into a playbook copies a judgment document once", async () => {
  const req = "gf-" + RUN;
  assertEquals((await call("POST", "/library/headings/guidance-from", vw.token, { heading_id: h1, playbook_id: pj, request_id: req })).body.reason, "not_allowed");
  assertEquals((await call("POST", "/library/headings/guidance-from", other.token, { org_id: org, heading_id: h1, playbook_id: pj, request_id: req })).body.reason, "not_found");
  assertEquals((await call("POST", "/library/headings/guidance-from", own.token, { heading_id: h1, playbook_id: sop, request_id: req + "x" })).body.reason, "bad_type", "only a judgment document");
  const r = (await call("POST", "/library/headings/guidance-from", ed.token, { heading_id: h1, playbook_id: pj, request_id: req })).body;
  assertEquals([r.ok, r.changed], [true, true], JSON.stringify(r));
  assert(!("notices" in r), "nothing removed, no notice");
  const g = (await one("select guidance from library_headings where id = $1", [h1])).guidance;
  assert(g.principles.startsWith("Listen first.\n\n") && g.principles.includes("Preferred approach:\nCall the client the same day.") && g.principles.includes("Acceptable fallbacks:\n- Offer a meeting"), g.principles);
  assertEquals(g.hard_limits.split("\n\n").at(-1), "- Never promise a refund");
  assertEquals(g.escalation, "- The client threatens to leave (who decides: Attorney, how fast: Same day)");
  assertEquals(g.scripts, "Thank you for calling.\n\nThank you for telling us.", "appended after what was there");
  const again = (await call("POST", "/library/headings/guidance-from", ed.token, { heading_id: h1, playbook_id: pj, request_id: req })).body;
  assertEquals(again.changed, false, "the same request again changes nothing");
  assertEquals((await one("select guidance from library_headings where id = $1", [h1])).guidance, g);
  assertEquals((await one("select body->>'title' t from playbook_versions where playbook_id = $1 and version = 1", [pj])).t, "An upset client", "the judgment document itself is not changed");
});

Deno.test("switch on: Move into a playbook never copies sensitive data (review fix)", async () => {
  const ssn = "123-45-6789";
  const pjs = await doc("playbook", "A caller with an old record", { principles: ["Check who is calling"], hard_limits: ["Never read out the SSN " + ssn + " on the phone"],
    scripts: ["The password: hunter2secret is for the portal"] });
  const h = (await call("POST", "/library/headings", own.token, { org_id: org, title: "Phone calls", request_id: "pc-hs-" + RUN })).body;
  assertEquals(h.ok, true, JSON.stringify(h));
  // A newer version of the document than the one the api read: refused, nothing saved (the database copies only the version read)
  const st = await pool.query("select dela_lib_heading_guidance_from($1, 'attorney', $2, $3, $4, $5, $6, 0)", [ed.id, org, h.id, pjs, "gfs2-" + RUN, { principles: ["x"] }]);
  assertEquals(st.rows[0].dela_lib_heading_guidance_from.reason, "stale");
  assert(Object.values((await one("select guidance from library_headings where id = $1", [h.id])).guidance).every((x) => x === ""), "nothing saved");
  const r = (await call("POST", "/library/headings/guidance-from", ed.token, { heading_id: h.id, playbook_id: pjs, request_id: "gfs-" + RUN })).body;
  assertEquals([r.ok, r.changed], [true, true], JSON.stringify(r));
  assert(r.notices?.some((n: string) => n.includes("sensitive data")), "the usual notice: " + JSON.stringify(r.notices));
  const g = (await one("select guidance from library_headings where id = $1", [h.id])).guidance;
  assert(!JSON.stringify(g).includes(ssn) && !JSON.stringify(g).includes("hunter2secret"), "never saved in the playbook: " + JSON.stringify(g));
  assert(g.hard_limits.startsWith("- Never read out the [removed: Social Security number]") && g.principles === "- Check who is calling", JSON.stringify(g));
  assertEquals((await call("POST", "/library/headings/guidance-from", ed.token, { heading_id: h.id, playbook_id: pjs, request_id: "gfs-" + RUN })).body.changed, false, "a double click appends once");
  await pool.query("update library_headings set removed_at = now() where id = $1", [h.id]);
});

Deno.test("Fix (AI review issue 116): when the read of the document fails, Move into a playbook stops and copies nothing", async () => {
  const ssn = "321-54-9876";
  const pjf = await doc("playbook", "A caller in a hurry", { principles: ["Slow down and listen"], hard_limits: ["Never read out the SSN " + ssn] });
  const h = (await call("POST", "/library/headings", own.token, { org_id: org, title: "Hurried calls", request_id: "pc-hf-" + RUN })).body;
  assertEquals(h.ok, true, JSON.stringify(h));
  // The database answers everything else; only the read of the document fails (a brief database hiccup)
  const failing: Deps = { ...deps, rpc: (fn, args) => fn === "dela_pb_get" ? Promise.reject(new Error("connection reset by peer")) : deps.rpc(fn, args) };
  const res = await handle(new Request("http://localhost/functions/v1/api/library/headings/guidance-from", {
    method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": ed.token, "content-type": "application/json" },
    body: JSON.stringify({ org_id: org, heading_id: h.id, playbook_id: pjf, request_id: "gff-" + RUN }),
  }), failing);
  const r = JSON.parse(await res.text());
  assertEquals([res.status, r.error], [500, "server_error"], "the plain try again answer: " + JSON.stringify(r));
  const g = await one("select guidance, guidance_from from library_headings where id = $1", [h.id]);
  assert(Object.values(g.guidance ?? {}).every((x) => x === ""), "nothing copied: " + JSON.stringify(g.guidance));
  assertEquals(g.guidance_from, [], "no move recorded");
  // Clicking again once the database answers moves it, cleaned, with the same request id
  const again = (await call("POST", "/library/headings/guidance-from", ed.token, { org_id: org, heading_id: h.id, playbook_id: pjf, request_id: "gff-" + RUN })).body;
  assertEquals([again.ok, again.changed], [true, true], JSON.stringify(again));
  const g2 = (await one("select guidance from library_headings where id = $1", [h.id])).guidance;
  assert(!JSON.stringify(g2).includes(ssn) && g2.principles === "- Slow down and listen", JSON.stringify(g2));
  await pool.query("update library_headings set removed_at = now() where id = $1", [h.id]);
});

Deno.test("switch on: the Playbook type is not offered for new documents", async () => {
  const st = (await call("GET", "/documents/starters", own.token)).body;
  assert(!("playbook" in st.types) && !st.starters.some((x: any) => x.type === "playbook") && "sop" in st.types, "starters without the Playbook type");
  const retired = (await call("POST", "/playbooks/create", own.token, { org_id: org, request_id: "pc-pb-on-" + RUN, title: "New kind", type: "playbook" })).body;
  assertEquals(retired.reason, "type_retired");
  assert(typeof retired.message === "string" && retired.message.includes("How we handle it"));
  assertEquals((await call("POST", "/documents/draft", own.token, { org_id: org, type: "playbook", request_id: "pc-d-" + RUN, answers: { name: "Handle an upset client" } })).body.reason, "type_retired");
  assertEquals((await call("POST", "/documents/type", own.token, { id: sop, type: "playbook" })).body.reason, "type_retired");
  assertEquals((await call("POST", "/documents/type", vw.token, { id: sop, type: "playbook" })).body.reason, "not_allowed", "a reader is told no before anything else");
  // An existing judgment document still opens
  const pg = (await call("GET", `/playbooks/get?id=${pj}`, own.token)).body;
  assertEquals(pg.ok, true);
  // A save never turns an SOP into the retired type (review fix); a document already of that type saves normally
  const sg = (await call("GET", `/playbooks/get?id=${sop}`, own.token)).body;
  const toPj = (await call("POST", "/playbooks/save", own.token, { id: sop, base_version: sg.playbook.version, body: { ...sg.body, type: "playbook" } })).body;
  assertEquals(toPj.reason, "type_retired", JSON.stringify(toPj).slice(0, 200));
  assertEquals((await one("select doc_type from playbooks where id = $1", [sop])).doc_type, "sop", "the SOP is still an SOP");
  const keep = (await call("POST", "/playbooks/save", own.token, { id: pj, base_version: pg.playbook.version, body: { ...pg.body, examples: [...(pg.body.examples ?? []), "A client asked for a call back."] } })).body;
  assertEquals(keep.ok, true, "a judgment document saves normally: " + JSON.stringify(keep).slice(0, 300));
  assertEquals((await one("select doc_type from playbooks where id = $1", [pj])).doc_type, "playbook");
});

Deno.test("switch on: checklists on Workflows, and Always use this checklist", async () => {
  // A Workflow links a checklist now
  const w = (await call("POST", "/checklists/link", ed.token, { sop_id: wf, action: "set", checklist_id: ck })).body;
  assertEquals([w.ok, w.changed], [true, true], JSON.stringify(w));
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: wf, action: "always", on: true })).body.ok, true, "a Workflow can always use it");
  // Refusals
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "always", on: true })).body.reason, "no_link", "no checklist linked yet");
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: pj, action: "always", on: true })).body.reason, "bad_type");
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "always" })).status, 400, "on must be true or false");
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "set", checklist_id: ck, required: false })).body.ok, true);
  assertEquals((await call("POST", "/checklists/link", vw.token, { sop_id: sop, action: "always", on: true })).body.reason, "not_allowed", "a reader");
  assertEquals((await call("POST", "/checklists/link", other.token, { sop_id: sop, action: "always", on: true })).body.reason, "not_found", "another firm");
  const on = (await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "always", on: true })).body;
  assertEquals([on.ok, on.changed], [true, true], JSON.stringify(on));
  assertEquals((await call("POST", "/checklists/link", ed.token, { sop_id: sop, action: "always", on: true })).body.changed, false, "twice changes nothing");
  const before = (await call("GET", `/checklists/link?sop_id=${sop}`, ed.token)).body;
  assertEquals([before.ok, before.always_use, before.link?.always_use, before.doc_type, before.may_edit, before.approved], [true, true, true, "sop", true, null], JSON.stringify(before));
  const rd = (await call("GET", `/checklists/link?sop=${sop}`, vw.token)).body;
  assertEquals([rd.link, rd.always_use, rd.may_edit], [null, false, false], "a reader sees the approved link only, and there is none yet");
  // The document's approval pins it
  assertEquals((await call("POST", "/playbooks/status", own.token, { id: sop, action: "approve" })).body.ok, true);
  const after = (await call("GET", `/checklists/link?sop=${sop}`, vw.token)).body;
  assertEquals([after.approved?.always_use, after.approved?.checklist_id, after.always_use], [true, ck, true], JSON.stringify(after));
  assertEquals((await call("GET", `/checklists/link?sop=${sop}`, other.token)).body.reason, "not_found");
  // The Library list tags the approved SOP "Always uses a checklist" (always_use on its row), for editors and readers;
  // the Workflow is ticked but not approved yet, and a document with no such link carries no field
  for (const who of [own, vw]) {
    const rows = (await call("GET", `/library?org=${org}`, who.token)).body.list.playbooks as Array<Record<string, unknown>>;
    assertEquals(rows.find((x) => x.id === sop)?.always_use, true, "the approved SOP always uses its checklist");
    assert(!("always_use" in (rows.find((x) => x.id === wf) ?? {})), "the Workflow's tick takes effect with its next approval");
    assert(!("always_use" in (rows.find((x) => x.id === ck) ?? {})), "a checklist row carries no field");
  }
});

Deno.test("switch on: the gig draft brings the checklist and groups it into milestones in the same one Dela AI call", async () => {
  const c0 = await credits(own), n0 = gigCalls();
  gigMode = "ok";
  const g = await draft(own, "gd1");
  assertEquals(g.ok, true, JSON.stringify(g));
  assertEquals(gigCalls() - n0, 1, "one Dela AI call for the gig and the grouping");
  assertEquals(await credits(own) - c0, Number((await one("select value from settings where key = 'ai.credits.chat'")).value), "the gig draft's one charge");
  const prompt = sent.filter((x) => x.system.startsWith(GIG_MARK)).at(-1)!;
  assert(prompt.system.includes(GIG_CHECKLIST_MARK) && prompt.user.includes("[" + ids[0] + "]") && !prompt.user.includes("[" + ids[3] + "]"), "the freelancer's items only, with their ids");
  assertEquals([g.checklist?.auto_attached, g.checklist?.reason], [true, { document_title: "Open a new client matter", checklist_title: "New client intake list" }], JSON.stringify(g.checklist));
  assertEquals(g.milestones_from_checklist, true);
  assertEquals(g.milestones.map((m: any) => [m.title, m.item_ids]), [["Matter set up", ids.slice(0, 2)], ["Welcome letter ready", [ids[2]]]]);
  assert(!("milestones_error" in g));
  assertEquals((await one("select milestones from gigs where id = $1", [g.id])).milestones.map((m: any) => m.title), ["Matter set up", "Welcome letter ready"], "the gig's milestones, titles only");
  const items = (await one("select items, auto_attached, from_sop from gig_checklists where gig_id = $1", [g.id]));
  assertEquals([items.auto_attached, items.from_sop], [true, true]);
  assertEquals(items.items.map((x: any) => [x.scope, x.milestone]), [["freelancer", 0], ["freelancer", 0], ["freelancer", 1], ["firm", null]], "each item under its milestone, the attorney's item with the firm");
  const got = (await call("GET", `/gigs/get?id=${g.id}`, own.token)).body;
  assertEquals(got.checklist?.checklist?.auto_attached ?? got.checklist?.auto_attached, true, "the gig page carries the reason line");
  // A double click makes one gig and one charge
  const c1 = await credits(own);
  const dup = await draft(own, "gd1");
  assertEquals([dup.id, dup.duplicate], [g.id, true]);
  assert(!("milestones_error" in dup));
  assert(await credits(own) - c1 <= 0, "no second charge");
});

Deno.test("switch on: Dela AI down or a junk answer keeps the checklist, invents no milestone, and says why", async () => {
  for (const mode of ["down", "junk"] as const) {
    gigMode = mode;
    const c0 = await credits(own);
    const g = await draft(own, "gd-" + mode);
    assertEquals(g.ok, true, JSON.stringify(g));
    assertEquals(g.checklist?.auto_attached, true, "the checklist stays attached (" + mode + ")");
    assertEquals(g.milestones_error_code, mode === "down" ? "ai_failed" : "bad_answer");
    assert(typeof g.milestones_error === "string" && g.milestones_error.length > 20);
    assert(!g.milestones_from_checklist && !("milestones" in g));
    assertEquals((await one("select milestones from gigs where id = $1", [g.id])).milestones, [], "no milestone is invented");
    assert((await one("select items from gig_checklists where gig_id = $1", [g.id])).items.every((x: any) => x.milestone === null), "no item placed");
    if (mode === "down") assertEquals(await credits(own) - c0, 0, "nothing is charged when Dela AI fails");
  }
  gigMode = "ok";
  const n0 = gigCalls();
  const noAi = await draft(own, "gd-noai", { use_ai: false });
  assertEquals([noAi.ok, noAi.checklist?.auto_attached, noAi.milestones_error_code], [true, true, "no_ai"], JSON.stringify(noAi));
  assertEquals(gigCalls(), n0, "no Dela AI call without Dela AI");
});

Deno.test("switch on: a checklist that does not come along after all leaves no milestones from it (review fix)", async () => {
  // The checklist is archived while Dela AI drafts: the preview said it comes along, the gig is made without it
  const was = (await one("select status from playbooks where id = $1", [ck])).status;
  gigMode = "ok";
  onGigAi = () => pool.query("update playbooks set status = 'archived' where id = $1", [ck]);
  try {
    const g = await draft(own, "gd-race");
    assertEquals(g.ok, true, JSON.stringify(g));
    assertEquals(g.milestones_error_code, "not_attached", JSON.stringify(g));
    assert(typeof g.milestones_error === "string" && g.milestones_error.length > 20 && !g.milestones_error.includes("—"));
    assert(!("checklist" in g) && !g.milestones_from_checklist && !("milestones" in g), JSON.stringify(g));
    assertEquals((await one("select count(*)::int n from gig_checklists where gig_id = $1", [g.id])).n, 0, "no checklist attached");
    assertEquals((await one("select milestones from gigs where id = $1", [g.id])).milestones, [], "the gig keeps no milestone from the checklist it does not have");
    // With suggested milestones asked for, the gig keeps the suggestions instead
    await pool.query("update playbooks set status = $1 where id = $2", [was, ck]);
    const s2 = await draft(own, "gd-race2", { suggest_milestones: true });
    assertEquals(s2.milestones_error_code, "not_attached", JSON.stringify(s2));
    const kept = (await one("select milestones from gigs where id = $1", [s2.id])).milestones.map((m: any) => m.title);
    assertEquals(kept, (s2.milestone_ideas ?? []).map((m: any) => m.title), "the suggested milestones, not the checklist's");
  } finally {
    onGigAi = null;
    await pool.query("update playbooks set status = $1 where id = $2", [was, ck]);
  }
});

Deno.test("switch on: the gig draft's charge is the setting as it is: 0 is free, missing refuses (review fix)", async () => {
  const row = await one("select row_to_json(s) r from settings s where key = 'ai.credits.chat'");
  gigMode = "ok";
  try {
    await pool.query("update settings set value = '0' where key = 'ai.credits.chat'");
    const c0 = await credits(own);
    const free = await draft(own, "gd-free");
    assertEquals([free.ok, free.source, free.milestones_from_checklist], [true, "ai", true], JSON.stringify(free).slice(0, 300));
    assertEquals(await credits(own) - c0, 0, "0 means the draft is free");
    for (const bad of ["missing", "not a number"]) {
      await pool.query("delete from settings where key = 'ai.credits.chat'");
      if (bad === "not a number") await pool.query(`insert into settings select * from json_populate_record(null::settings, $1)`, [{ ...row.r, value: "one" }]);
      const n0 = gigCalls(), req = "gd-cost-" + bad.replace(/ /g, "");
      const r = await draft(own, req);
      assertEquals([r.ok, r.reason, r.setting], [false, "settings_missing", "ai.credits.chat"], bad + ": " + JSON.stringify(r));
      assertEquals(gigCalls(), n0, "no Dela AI call (" + bad + ")");
      assertEquals((await one("select count(*)::int n from gigs where request_id = $1", [req + "-" + RUN])).n, 0, "no gig made (" + bad + ")");
    }
  } finally {
    await pool.query("delete from settings where key = 'ai.credits.chat'");
    await pool.query("insert into settings select * from json_populate_record(null::settings, $1)", [row.r]);
  }
});

// AI review issue 116 (Tests 3): the charge rule is outside the switch, so it reaches every member. This proves the
// switch-off path that members use today: 1 charges one action, 0 is free, missing or not a number refuses.
Deno.test("switch off: the gig draft's charge is the setting as it is for every member: 1 is one action, 0 is free, missing or not a number refuses", async () => {
  const row = await one("select row_to_json(s) r from settings s where key = 'ai.credits.chat'");
  const was = (await one("select state from feature_switches where key = 'playbook_container'")).state;
  gigMode = "ok";
  try {
    await setSwitch("playbook_container", "off");
    await pool.query("update settings set value = '1' where key = 'ai.credits.chat'");
    const c0 = await credits(own);
    const paid = await draft(own, "gd-off-one");
    assertEquals([paid.ok, paid.source], [true, "ai"], JSON.stringify(paid).slice(0, 300));
    assertEquals(paid.milestones_from_checklist, undefined, "no milestones from a checklist with the switch off");
    assertEquals(await credits(own) - c0, 1, "1 means one Dela AI action");
    await pool.query("update settings set value = '0' where key = 'ai.credits.chat'");
    const free = await draft(own, "gd-off-free");
    assertEquals([free.ok, free.source], [true, "ai"], JSON.stringify(free).slice(0, 300));
    assertEquals(await credits(own) - c0, 1, "0 means the draft is free");
    for (const bad of ["missing", "not a number"]) {
      await pool.query("delete from settings where key = 'ai.credits.chat'");
      if (bad === "not a number") await pool.query(`insert into settings select * from json_populate_record(null::settings, $1)`, [{ ...row.r, value: "one" }]);
      const n0 = gigCalls(), req = "gd-off-cost-" + bad.replace(/ /g, "");
      const r = await draft(own, req);
      assertEquals([r.ok, r.reason, r.setting], [false, "settings_missing", "ai.credits.chat"], bad + ": " + JSON.stringify(r));
      assertEquals(gigCalls(), n0, "no Dela AI call (" + bad + ")");
      assertEquals((await one("select count(*)::int n from gigs where request_id = $1", [req + "-" + RUN])).n, 0, "no gig made (" + bad + ")");
    }
  } finally {
    await pool.query("delete from settings where key = 'ai.credits.chat'");
    await pool.query("insert into settings select * from json_populate_record(null::settings, $1)", [row.r]);
    await setSwitch("playbook_container", was);
  }
});

Deno.test("switch on: the milestones cannot be placed when the checklist changes while Dela AI drafts: plain milestones, ai_failed (review fix)", async () => {
  const v = await one("select body from playbook_versions where playbook_id = $1 and version = 1", [ck]);
  gigMode = "ok";
  // The link as approved with the SOP (the newest row wins; both tables only take new rows) points at another checklist version
  const relink = (version: number) => pool.query(`insert into playbook_checklist_link_approvals (org_id, sop_id, sop_version, checklist_id, checklist_version, required, approved_by, always_use)
    select org_id, sop_id, sop_version, checklist_id, $2, required, approved_by, always_use from playbook_checklist_link_approvals where sop_id = $1 order by id desc limit 1`, [sop, version]);
  // While Dela AI works, the SOP's link takes in a checklist version whose items have new ids: the grouping Dela AI was
  // given no longer fits the checklist the gig gets, so the milestones cannot be placed (dela_ck_gig_update refuses)
  onGigAi = async () => {
    await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 2, $2, $3) on conflict do nothing",
      [ck, { ...v.body, items: v.body.items.map((x: any) => ({ ...x, id: x.id + "x" })) }, own.id]);
    await relink(2);
  };
  try {
    const g = await draft(own, "gd-moved");
    assertEquals(g.ok, true, JSON.stringify(g));
    assertEquals([g.checklist?.auto_attached, g.milestones_error_code], [true, "ai_failed"], JSON.stringify(g).slice(0, 400));
    assert(typeof g.milestones_error === "string" && g.milestones_error.length > 20);
    assert(!g.milestones_from_checklist && !("milestones" in g), "no milestones from the checklist in the answer");
    assertEquals((await one("select milestones from gigs where id = $1", [g.id])).milestones, [], "the gig goes back to its plain milestones (none asked for)");
    assert((await one("select items from gig_checklists where gig_id = $1", [g.id])).items.every((x: any) => x.milestone === null), "no item placed");
  } finally {
    onGigAi = null;
    await relink(1);
  }
});

Deno.test("switch on: the gig draft's grouping on the member's own key: nothing counted, and never Lawfecta's key when it fails (review fix)", async () => {
  gigMode = "ok";
  await setSwitch("byok", "everyone");
  try {
    const k = (await call("POST", "/ai/key", own.token, { provider: "openai", key: OWN_KEY, request_id: crypto.randomUUID() })).body;
    assertEquals(k.ok, true, JSON.stringify(k));
    let mark = sent.length, c0 = await credits(own);
    const g = await draft(own, "gd-own");
    assertEquals([g.ok, g.source, g.milestones_from_checklist, g.checklist?.auto_attached], [true, "ai", true, true], JSON.stringify(g).slice(0, 300));
    assertEquals(await credits(own) - c0, 0, "no Dela AI actions counted on the member's own key");
    let used = sent.slice(mark).filter((x) => x.system.startsWith(GIG_MARK)).map((x) => x.key);
    assertEquals(used, [OWN_KEY], "the one draft call went to the member's key");
    ownKeyDown = true;
    mark = sent.length; c0 = await credits(own);
    const f = await draft(own, "gd-own-down");
    assertEquals([f.ok, f.checklist?.auto_attached, f.milestones_error_code], [true, true, "ai_failed"], JSON.stringify(f).slice(0, 300));
    assert(!f.milestones_from_checklist && !("milestones" in f));
    used = sent.slice(mark).map((x) => x.key);
    assert(used.length >= 1 && used.every((key) => key === OWN_KEY), "never Lawfecta's key: " + used.map((u) => u.slice(0, 12)).join(","));
    assertEquals(await credits(own) - c0, 0, "nothing counted");
  } finally {
    ownKeyDown = false;
    await call("POST", "/ai/key/remove", own.token, {});
    await pool.query("update ai_prefs set mode = 'lawfecta' where person_id = $1", [own.id]);
    await setSwitch("byok", "off");
  }
});

Deno.test("switch on: Team work starts the checklist run at once", async () => {
  const a = (await call("POST", "/team-work/assign", own.token, { playbook_id: sop, assignee: vw.id, request_id: "pc-as-" + RUN })).body;
  assertEquals(a.ok, true, JSON.stringify(a));
  assert(typeof a.run_id === "string", "the run is started: " + JSON.stringify(a));
  const run = await one("select kind, state, started_by from checklist_runs where id = $1", [a.run_id]);
  assertEquals([run.kind, run.started_by], ["assignment", own.id]);
  const again = (await call("POST", "/team-work/assign", own.token, { playbook_id: sop, assignee: vw.id, request_id: "pc-as-" + RUN })).body;
  assertEquals([again.id, again.duplicate, again.run_id], [a.id, true, a.run_id], "a double click starts one run");
  const t = (await call("GET", `/team-work/one?id=${a.id}`, vw.token)).body;
  assertEquals(t.checklist?.run?.id, a.run_id, "the Team work page shows the run that started: " + JSON.stringify(t.checklist));
});

Deno.test("switch off again: no reason line, no run started, the old answers", async () => {
  await setSwitch("playbook_container", "off");
  const g = await draft(own, "gd-off", { use_ai: false });
  assertEquals(g.ok, true, JSON.stringify(g));
  assert(!("checklist" in g) && !("milestones_error" in g), "the gig draft answers as before");
  assertEquals((await one("select count(*)::int n from gig_checklists where gig_id = $1", [g.id])).n, 0, "nothing attached by itself");
  const a = (await call("POST", "/team-work/assign", own.token, { playbook_id: sop, assignee: ed.id, request_id: "pc-as-off-" + RUN })).body;
  assertEquals(a.ok, true, JSON.stringify(a));
  assert(!("run_id" in a), "no run started: " + JSON.stringify(a));
  const lib = (await call("GET", `/library?org=${org}`, own.token)).body;
  assert(!("container" in lib));
  assert(!("guidance" in lib.list.headings[0]));
  assert((lib.list.playbooks as Array<Record<string, unknown>>).every((x) => !("always_use" in x)), "no always_use on any row with the switch off");
});

Deno.test("teardown", async () => {
  for (const k of SWITCHES) if (saved[k] !== undefined) await setSwitch(k, saved[k]);
  if (savedLinkedin !== undefined && savedLinkedin !== null) await pool.query("update settings set value = $1 where key = 'verify.freelancer_linkedin'", [JSON.stringify(savedLinkedin)]);
  await pool.end();
});
