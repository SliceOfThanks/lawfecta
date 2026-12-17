// Step 134: one process document, the SOP (switch sop_one_document), on the server. What the model keeps on an SOP
// (the chart, the "Share with the freelancer" ticks), which checks no longer ask for a box, the long-SOP advice from
// its setting, the export with the seven sections first and a box left out, the freelancer's copy with and without a
// shared box, what the gig draft tells Dela AI, and through the real api and database with a fake AI: the switch in
// the sign-in answer, the ticks written on the first save, the chart route on an SOP, and "Write it with Dela AI"
// (off, not an SOP, no steps, a reader, the cost from settings, a made-up target dropped, nothing saved).
// Every switch and setting this file changes is put back in "teardown". Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/sop_one_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { gigBoxNote, gigDocView, handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { blocks, BOX_SHARE_DEFAULT, boxFilled, boxShared, checkDoc, docToMarkdown, normalizeDoc, readBoxShare, type CheckContext, type DocMeta } from "./lib/documents/model.ts";
import { normalizeSwimlane, swimlanePrompt } from "./lib/documents/swimlane.ts";
import { buildPacket } from "./lib/documents/reviewer.ts";

const CHART = { v: 1, made_by: "you", from_steps: "k3x9", lanes: [{ id: "l1", name: "Paralegal" }], stages: [{ id: "s1", name: "Draft" }], boxes: [{ id: "b1", lane: "l1", stage: "s1", text: "Draft the motion", kind: "task", attorney: false }], arrows: [] };
const META: DocMeta = { version: 2, date: "2026-12-17", status: "draft", firm: "Test Legal", doc_id: "LIT-01", last_reviewed: "", next_review: "", changes: [] };
const KPI = { name: "Filed on time", measures: "Motions filed before the deadline.", kind: "lagging", source: "Clio report", owner_role: "Paralegal", baseline: "", target: "95%", rhythm: "monthly" };
const sop = (extra: Record<string, unknown> = {}) => normalizeDoc({ schema: 2, type: "sop", title: "Filing a motion", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], purpose: "File every motion the same way.", scope: "Every family law motion.",
  trigger: "The attorney asks for a motion.", before_you_start: ["Access to Clio"], steps: [{ text: "Draft the motion.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, stage: "Draft" }, { text: "File the motion.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } }],
  timing: "Within two business days.", quality_check: ["The filed copy is in Clio"], done_when: "The filed motion is saved.", saved_in: "Clio", kpis: [KPI], ...extra });
const C: CheckContext = { systems: ["Clio"], maxWords: 4000, maxConsulted: 3, kpiMin: 3, kpiMax: 7, skipped: [] };

// ---------- The model ----------
Deno.test("model: an SOP keeps its chart and its share ticks; other types do not", () => {
  const b = sop({ swimlane: CHART, box_share: { kpis: true, timing: false, nonsense: true, scope: "yes" } });
  assertEquals(b.swimlane?.boxes.length, 1);
  assertEquals(b.swimlane?.from_steps, "k3x9", "the mark of the steps the chart was drawn from is kept");
  assertEquals(normalizeSwimlane({ ...CHART, from_steps: "Not A Mark!" })?.from_steps, undefined, "a bad mark is dropped");
  assertEquals(b.box_share, { kpis: true, timing: false }, "only known boxes with a yes or a no");
  for (const type of ["policy", "checklist"]) { const o = normalizeDoc({ schema: 2, type, title: "T", swimlane: CHART, box_share: { kpis: true } }); assert(!("swimlane" in o) && !("box_share" in o), type); }
  assertEquals(readBoxShare(null), null);
  assertEquals(readBoxShare({ change_log: true }), null, "the change log has no tick");
});

Deno.test("model: what is shared by default, and a tick that overrides it", () => {
  assertEquals(BOX_SHARE_DEFAULT, { timing: true, quality_check: true, scope: true, kpis: false });
  const plain = sop();
  assertEquals(["timing", "quality_check", "scope", "kpis", "change_log"].map((k) => boxShared(plain, k)), [true, true, true, false, false]);
  const ticked = sop({ box_share: { kpis: true, timing: false } });
  assertEquals([boxShared(ticked, "kpis"), boxShared(ticked, "timing"), boxShared(ticked, "scope")], [true, false, true]);
  assertEquals([boxFilled(plain, "kpis"), boxFilled(sop({ kpis: [] }), "kpis"), boxFilled(plain, "change_log", 0), boxFilled(plain, "change_log", 2), boxFilled(sop({ scope: "" }), "scope")], [true, false, false, true, false]);
});

Deno.test("checks: with the new page an empty box is never asked for; without it the checks are the old ones", () => {
  const bare = sop({ scope: "", quality_check: [], related_links: [], timing: "", kpis: [] });
  const ids = (c: CheckContext) => checkDoc(bare, c).items.filter((i) => i.status !== "pass").map((i) => i.label + " " + i.detail).join(" | ");
  const oldWay = ids(C), newWay = ids({ ...C, oneDoc: true, sopLongSteps: 15 });
  assert(/Scope|Quality check/.test(oldWay), "before: " + oldWay);
  assert(!/Scope|Quality check|Related links/.test(newWay), "after: " + newWay);
});

Deno.test("checks: the long-SOP advice follows its setting, is advice only, and is silent without the setting", () => {
  const long = sop({ steps: Array.from({ length: 4 }, (_, i) => ({ text: "Do part " + (i + 1) + " of the filing.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } })) });
  const item = (c: CheckContext) => checkDoc(long, c).items.find((i) => i.id === "long_sop");
  assertEquals(item({ ...C, oneDoc: true, sopLongSteps: 3 })?.status, "attention");
  assert(item({ ...C, oneDoc: true, sopLongSteps: 3 })!.detail.includes("3"), "it names the number from settings");
  assertEquals(item({ ...C, oneDoc: true, sopLongSteps: 4 })?.status ?? "pass", "pass");
  assertEquals(item({ ...C, oneDoc: true, sopLongSteps: null }), undefined, "no setting, no advice (never a number from the code)");
  assertEquals(item({ ...C, sopLongSteps: 3 }), undefined, "switch off, no advice");
});

Deno.test("export: the seven sections first, then the filled boxes; a box left out is not there; the old order without the switch", () => {
  const b = sop({ swimlane: CHART });
  const heads = (m: DocMeta) => blocks(b, m).map((x) => x.title).filter(Boolean);
  const one = heads({ ...META, one: true });
  const order = ["Purpose", "Trigger", "Roles", "Before you start", "Steps", "Swimlane chart", "Decision points and escalation", "Done when", "Scope", "Timing", "Quality check", "KPIs"].filter((t) => one.includes(t));
  assertEquals(one.filter((t) => order.includes(t)), order, one.join(", "));
  for (const t of ["Purpose", "Trigger", "Steps", "Done when", "Scope", "Timing", "Quality check", "KPIs"]) assert(one.includes(t), t + " in " + one.join(", "));
  assert(one.indexOf("Done when") < one.indexOf("Scope"), "the boxes come after the page");
  const less = heads({ ...META, one: true, leave_out: ["kpis", "scope"] });
  assert(!less.includes("KPIs") && !less.includes("Scope") && less.includes("Timing"), less.join(", "));
  const md = docToMarkdown(b, { ...META, one: true, leave_out: ["kpis"] });
  assert(!md.includes("Filed on time") && md.includes("Every family law motion."), "the Markdown follows");
  assert(!heads({ ...META, one: true }).some((t) => t === "Related documents"), "an empty box is never exported");
  const old = heads(META);
  assert(old.indexOf("Scope") < old.indexOf("Steps") && !old.includes("KPIs") && !old.includes("Swimlane chart"), "switch off: " + old.join(", "));
});

Deno.test("AI review: the reader is not sent an empty box to complain about", () => {
  const bare = sop({ scope: "", quality_check: [], timing: "" });
  const keys = (o: { oneDoc?: boolean }) => JSON.stringify(buildPacket(bare, "in_house", o));
  assert(!/"(scope|quality_check)"/.test(keys({ oneDoc: true })) || keys({ oneDoc: true }).length < keys({}).length, "smaller with the new page");
});

Deno.test("chart: Dela AI is told it is an SOP, with its trigger and its done-when", () => {
  const p = swimlanePrompt("create", sop(), null, "");
  assert(p.includes("The SOP:") && p.includes("The attorney asks for a motion.") && p.includes("The filed motion is saved."), p.slice(0, 500));
  assert(!p.includes("Process owner"), "an SOP has no process owner line");
});

// ---------- The freelancer's copy ----------
// deno-lint-ignore no-explicit-any
const part = (b: any): any => ({ ok: false, nos: [1, 2], of: 2, whole: true, before: "", after: "", purpose: b.purpose, before_you_start: b.before_you_start, steps: b.steps, before_images: [], timing: b.timing, quality_check: b.quality_check, done_when: b.done_when });
Deno.test("freelancer's copy: an SOP without ticks is handed over exactly as before", () => {
  const b = sop(), v = gigDocView(b, part(b)) as Record<string, unknown>;
  assert(!("scope" in v) && !("kpis" in v), "no new parts");
  assertEquals([v.timing, v.quality_check], ["Within two business days.", ["The filed copy is in Clio"]]);
});
Deno.test("freelancer's copy: the default ticks share Scope, Timing and Quality check, never the KPIs", () => {
  const b = sop({ box_share: { ...BOX_SHARE_DEFAULT } }), v = gigDocView(b, part(b)) as Record<string, unknown>;
  assertEquals(v.scope, "Every family law motion.");
  assert(!("kpis" in v), "KPIs stay with the firm");
  assert(!JSON.stringify(v).includes("95%"), "no KPI target anywhere in the copy");
});
Deno.test("freelancer's copy: a box the firm unticks is gone; KPIs come only when ticked", () => {
  const b = sop({ box_share: { timing: false, quality_check: false, scope: false, kpis: true } }), v = gigDocView(b, part(b)) as Record<string, unknown>;
  assertEquals([v.timing, v.quality_check, v.no_deadlines], ["", [], false]);
  assert(!("scope" in v));
  assertEquals(v.kpis, [{ name: "Filed on time", measures: "Motions filed before the deadline.", target: "95%", rhythm: "monthly" }]);
  assert(!JSON.stringify(v).includes("Within two business days") && !JSON.stringify(v).includes("The filed copy is in Clio"), JSON.stringify(v).slice(0, 400));
});
Deno.test("gig draft: Dela AI may use a shared box, and is told never to quote one that is not shared", () => {
  const b = sop({ box_share: { ...BOX_SHARE_DEFAULT } }), n = gigBoxNote(b, part(b));
  const [open, closed] = n.split("For your reading only.");
  assert(open.includes("Scope: Every family law motion."), n);
  assert(closed.includes("Filed on time") && closed.includes("Never quote them"), n);
  assert(!open.includes("Filed on time"), "the KPIs are not in the shareable part");
  assertEquals(gigBoxNote(sop({ scope: "", kpis: [] }), part(sop())), "", "nothing extra, nothing said");
});

// ---------- Through the api ----------
const LAWFECTA = "sk-lawfecta" + "B".repeat(40); // rules-ok: a made-up test key
const BOX_MARK = "You help a law firm write one optional part of a standard operating procedure";
let boxAnswer = "";
const sent: string[] = [];
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://api.openai.com/v1/models")) return Response.json({ data: [{ id: "gpt-5.4-mini" }] });
  if (!url.endsWith("/chat/completions")) return new Response("{}", { status: 404 });
  const body = JSON.parse(String(init.body));
  const system = String(body.messages[0].content);
  let text = JSON.stringify(body.response_format && system.includes("legal operations tool") ? { client_info: false, kinds: [] } : {});
  if (system.startsWith(BOX_MARK)) { sent.push(String(body.messages.at(-1).content)); text = boxAnswer; }
  return Response.json({ model: body.model, choices: [{ message: { content: text } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: "sop-one-test-secret-0123456789abcdef" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() };
}
// deno-lint-ignore no-explicit-any
const one = async (q: string, a: unknown[] = []): Promise<any> => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
type M = { token: string; id: string; bd: number };
// Member numbers: this file's own block (2_640_000_000 and up), far from every other test file's
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = 2_640_000_000 + RUN * 10 + k;
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `sop1${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, 'attorney', $2, 'staff_grant')", [id, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, 'attorney', 1, now() + interval '1 hour')", [await sessionHash(token), id]);
  return { token, id, bd };
}
const credits = async (m: M) => Number((await one("select coalesce(sum(used + reserved), 0)::int n from quota_usage where feature_key = 'ai.runs' and person_id in ($1, dela_quota_subject($1, 'attorney', 'ai.runs'))", [m.id])).n);
const SWITCHES = ["document_standard", "playbook_library", "ai_generation", "document_editor_v2", "swimlane_editor", "sop_one_document", "client_details_allowed", "byok"];
const SETTINGS = ["documents.sop_long_steps", "ai.credits.improve_section"];
let att: M, viewer: M, org = "", SOP = "", POL = "";
// deno-lint-ignore no-explicit-any
let switchesWas: any[] = [], settingsWas: any[] = [];
const make = async (type: string, body: Record<string, unknown>) => {
  const id = (await one(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle) values ($1, $2, 'draft', 1, 80, $3, $4, $5, 'INT') returning id`, [org, body.title, "sop1-" + RUN + "-" + type, att.id, type])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [id, JSON.stringify(body), att.id]);
  return id as string;
};
const get = async (id: string, who: M = att) => (await call("GET", "/playbooks/get?id=" + id, who.token)).body;
const write = (who: M, body: Record<string, unknown>) => call("POST", "/documents/box-write", who.token, { request_id: crypto.randomUUID(), ...body });

Deno.test("api setup: an administrator, a reader, an SOP and a Policy", async () => {
  switchesWas = (await pool.query("select key, state from feature_switches where key = any ($1)", [SWITCHES])).rows;
  settingsWas = (await pool.query("select key, value from settings where key = any ($1)", [SETTINGS])).rows;
  assertEquals(switchesWas.find((w) => w.key === "sop_one_document")?.state, "off", "the switch ships off");
  assertEquals(settingsWas.find((w) => w.key === "documents.sop_long_steps")?.value, 15, "the approved number");
  await pool.query("update feature_switches set state = 'everyone' where key = any ($1)", [SWITCHES.filter((k) => !["sop_one_document", "client_details_allowed", "byok"].includes(k))]);
  await pool.query("update feature_switches set state = 'off' where key = any ($1)", [["sop_one_document", "client_details_allowed", "byok"]]);
  att = await member(1, "att_business", "Olga Owner"); viewer = await member(2, "att_free", "Vera Viewer");
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member') on conflict do nothing", [org, viewer.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'viewer', $3)", [org, viewer.id, att.id]);
  assertEquals((await call("POST", "/documents/firm", att.token, { size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] }, roles: [{ name: "Attorney", kind: "attorney", person_id: att.id }, { name: "Paralegal", kind: "staff" }] })).body.ok, true);
  SOP = await make("sop", sop({ scope: "", quality_check: [], kpis: [] }));
  POL = await make("policy", normalizeDoc({ schema: 2, type: "policy", title: "Trust accounting", owner_role: "Attorney", roles: ["Attorney"], purpose: "Keep trust money safe.", rules: ["Never move trust money without the attorney."] }));
});

Deno.test("api: switch off, so no flag, no extras on the document, no chart and no box writing", async () => {
  const me = (await call("GET", "/me", att.token)).body.me;
  assert(!me.switches?.sop_one_document, "no flag in /me");
  const g = await get(SOP);
  assertEquals(g.sop_one, undefined);
  assertEquals((await write(att, { id: SOP, box: "scope" })).body.reason, "feature_off");
  assertEquals((await call("POST", "/documents/swimlane", att.token, { id: SOP, mode: "create" })).body.reason, "not_a_workflow");
  const sv = (await call("POST", "/playbooks/save", att.token, { id: SOP, base_version: g.playbook.version, body: { ...g.body, done_when: "The filed motion is saved in Clio." } })).body;
  assertEquals(sv.ok, true, JSON.stringify(sv).slice(0, 300));
  assertEquals((await get(SOP)).body.box_share, undefined, "a save with the switch off writes no ticks");
  assertEquals(sent.length, 0);
});

Deno.test("api: switch on for staff only reaches a test account and not another member", async () => {
  await pool.query("update feature_switches set state = 'staff' where key = 'sop_one_document'");
  assert(!(await call("GET", "/me", att.token)).body.me.switches.sop_one_document, "an ordinary member does not get it at 'staff'");
  await pool.query("insert into test_members (email, plan_code, bd_member_id, note, expires_at) values ($1, 'att_business', $2, 'sop one test', now() + interval '1 hour')", [`sop1${att.bd}@test.invalid`, att.bd]);
  assertEquals((await one("select dela_sop_one_on($1) v", [att.id])).v, true, "a listed test account gets it at 'staff'");
  assertEquals((await call("GET", "/me", att.token)).body.me.switches.sop_one_document, true, "and the page is told so");
  assert(!(await call("GET", "/me", viewer.token)).body.me.switches.sop_one_document, "another member of the firm does not");
  await pool.query("delete from test_members where bd_member_id = $1", [att.bd]);
  await pool.query("update feature_switches set state = 'everyone' where key = 'sop_one_document'");
});

Deno.test("api: switch on, the flag, the numbers from settings, and the ticks written on the first save", async () => {
  assertEquals((await call("GET", "/me", att.token)).body.me.switches.sop_one_document, true);
  const g = await get(SOP);
  assertEquals(g.sop_one, { kpi_max: g.sop_one.kpi_max, long_steps: 15, write_credits: (settingsWas.find((w) => w.key === "ai.credits.improve_section")?.value) ?? null });
  assert(Number.isInteger(g.sop_one.kpi_max) && g.sop_one.kpi_max > 0, "the KPI limit comes from settings");
  await pool.query("update settings set value = '9'::jsonb where key = 'documents.sop_long_steps'");
  assertEquals((await get(SOP)).sop_one.long_steps, 9, "a changed setting is followed on the next request");
  await pool.query("update settings set value = '15'::jsonb where key = 'documents.sop_long_steps'");
  const sv = (await call("POST", "/playbooks/save", att.token, { id: SOP, base_version: g.playbook.version, body: { ...g.body, swimlane: CHART } })).body;
  assertEquals(sv.ok, true, JSON.stringify(sv).slice(0, 300));
  const now = await get(SOP);
  assertEquals(now.body.box_share, { ...BOX_SHARE_DEFAULT }, "the first save with the new page writes the default ticks");
  assertEquals(now.body.swimlane?.boxes.length, 1, "an SOP keeps its chart");
  const sv2 = (await call("POST", "/playbooks/save", att.token, { id: SOP, base_version: now.playbook.version, body: { ...now.body, box_share: { ...BOX_SHARE_DEFAULT, kpis: true } } })).body;
  assertEquals(sv2.ok, true);
  assertEquals((await get(SOP)).body.box_share.kpis, true, "the firm's own tick is kept");
});

Deno.test("api: Write it with Dela AI. Who may, what it costs, what comes back, and that nothing is saved", async () => {
  assertEquals((await write(att, { id: POL, box: "scope" })).body.reason, "not_an_sop");
  assertEquals((await write(att, { id: SOP, box: "timing" })).status, 400, "Dela AI never writes a deadline");
  assert((await write(viewer, { id: SOP, box: "scope" })).body.ok !== true, "a reader cannot");
  const g = await get(SOP);
  assertEquals((await write(att, { id: SOP, box: "scope", doc: { ...g.body, steps: [] } })).body.reason, "steps_first");
  assertEquals(sent.length, 0, "nothing was sent to the AI so far");
  const c0 = await credits(att), cost = Number(settingsWas.find((w) => w.key === "ai.credits.improve_section")?.value);
  boxAnswer = JSON.stringify({ kpis: [{ ...KPI, target: "99%", owner_role: "Nobody Here" }, { ...KPI, name: "Returned drafts", owner_role: "Paralegal", target: "2" }] });
  const k = (await write(att, { id: SOP, box: "kpis", doc: g.body })).body;
  assertEquals([k.ok, k.box, k.credits], [true, "kpis", cost], JSON.stringify(k).slice(0, 300));
  assertEquals(k.value.map((x: { target: string; owner_role: string }) => [x.target, x.owner_role]), [["", ""], ["", "Paralegal"]], "no made-up target; no owner who is not a role");
  assertEquals(await credits(att) - c0, cost, "the cost is the setting ai.credits.improve_section");
  assert(sent.at(-1)!.includes("Filing a motion"), "Dela AI was given the SOP");
  assertEquals((await get(SOP)).body.kpis.length, 0, "the route never saves; the page does when the attorney keeps it");
  boxAnswer = JSON.stringify({ items: ["Confirm the caption", "Check the exhibits"] });
  assertEquals((await write(att, { id: SOP, box: "quality_check", doc: g.body })).body.value, ["Confirm the caption", "Check the exhibits"]);
  // An answer Dela AI could not be read from is not charged
  const c1 = await credits(att);
  boxAnswer = "not json at all";
  const bad = (await write(att, { id: SOP, box: "scope", doc: g.body })).body;
  assert(bad.ok !== true, JSON.stringify(bad));
  assertEquals(await credits(att), c1, "nothing charged for an answer that could not be used");
  // The price follows the setting
  await pool.query("update settings set value = '3'::jsonb where key = 'ai.credits.improve_section'");
  boxAnswer = JSON.stringify({ scope: "This covers filing. It does not cover the hearing." });
  const s3 = (await write(att, { id: SOP, box: "scope", doc: g.body })).body;
  assertEquals([s3.value, s3.credits], ["This covers filing. It does not cover the hearing.", 3]);
});

Deno.test("api: the export leaves out the boxes the attorney unticked", async () => {
  const g = await get(SOP);
  const sv = (await call("POST", "/playbooks/save", att.token, { id: SOP, base_version: g.playbook.version, body: { ...g.body, scope: "Every family law motion.", kpis: [KPI] } })).body;
  assertEquals(sv.ok, true, JSON.stringify(sv).slice(0, 300));
  const md = async (leave_out?: string[]) => { const r = (await call("POST", "/playbooks/export", att.token, { id: SOP, format: "md", request_id: crypto.randomUUID(), leave_out })).body; return JSON.stringify(r); };
  const all = await md(), less = await md(["kpis", "nonsense"]);
  assert(all.includes("Filed on time") && all.includes("Every family law motion."), all.slice(0, 600));
  assert(!less.includes("Filed on time") && less.includes("Every family law motion."), "KPIs left out, the rest kept");
});

Deno.test("teardown", async () => {
  for (const w of switchesWas) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  for (const w of settingsWas) await pool.query("update settings set value = $2::jsonb where key = $1", [w.key, JSON.stringify(w.value)]);
  await pool.end();
});
