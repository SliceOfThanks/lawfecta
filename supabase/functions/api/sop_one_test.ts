// Step 134: one process document, the SOP (switch sop_one_document), on the server. What the model keeps on an SOP
// (the chart, the "Share with the freelancer" ticks), which checks no longer ask for a box, the long-SOP advice from
// its setting, the export with the seven sections first and a box left out, the freelancer's copy with and without a
// shared box, what the gig draft tells Dela AI, and through the real api and database with a fake AI: the switch in
// the sign-in answer, the ticks written on the first save, the chart route on an SOP, and "Write it with Dela AI"
// (off, not an SOP, no steps, a reader, the cost from settings, a made-up target dropped, nothing saved).
// Every switch and setting this file changes is put back in "teardown". Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/sop_one_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { gigBoxLeak, gigBoxNote, gigBoxPrivate, gigDocView, handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";
import { blocks, BOX_SHARE_DEFAULT, carryPeople, boxFilled, boxShared, checkDoc, docToMarkdown, freelancerCopy, normalizeDoc, readBoxShare, type CheckContext, type DocMeta } from "./lib/documents/model.ts";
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
Deno.test("Fix (AI review 122): an answer from Dela AI never loses an SOP's chart or its share ticks", () => {
  const before = sop({ swimlane: CHART, box_share: { timing: false, quality_check: true, scope: true, kpis: false } });
  const { swimlane: _c, box_share: _t, ...ai } = before;
  const after = carryPeople(before, normalizeDoc({ ...ai, purpose: "Reworded by Dela AI." }));
  assertEquals([after.box_share, after.swimlane?.boxes.length, after.purpose], [before.box_share, 1, "Reworded by Dela AI."]);
  assertEquals(carryPeople(sop(), normalizeDoc({ ...ai })).box_share, undefined, "an SOP without ticks gets none");
});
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
  assertEquals(BOX_SHARE_DEFAULT, { timing: true, quality_check: true, scope: true, kpis: false, scripts: true, examples: true });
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
  const bare = sop({ scope: "", quality_check: [], timing: "", related_links: [] });
  // deno-lint-ignore no-explicit-any
  const ids = (o: { oneDoc?: boolean }) => ((buildPacket(bare, "in_house", o) as any).sections as Array<{ id: string }>).map((x) => x.id);
  for (const k of ["scope", "quality_check", "timing", "related_links"]) assert(!ids({ oneDoc: true }).includes(k), k + " is not sent: " + ids({ oneDoc: true }).join());
  assert(ids({}).includes("scope"), "without the new page the reader gets every section, as before: " + ids({}).join());
  // A filled box is still read
  // deno-lint-ignore no-explicit-any
  assert(((buildPacket(sop(), "in_house", { oneDoc: true }) as any).sections as Array<{ id: string }>).some((x) => x.id === "scope"), "a filled Scope is sent");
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

Deno.test("freelancer's Word file: it follows the ticks, and never has the KPIs of an SOP without ticks", () => {
  const plain = freelancerCopy(sop(), null);
  assertEquals([plain.kpis.length, plain.scope, plain.quality_check.length], [0, "Every family law motion.", 1], "no ticks: as before, without KPIs");
  const closed = freelancerCopy(sop({ box_share: { timing: false, quality_check: false, scope: false, kpis: false } }), null);
  assertEquals([closed.kpis.length, closed.scope, closed.quality_check, closed.timing, closed.time_rules.length, closed.no_deadlines], [0, "", [], "", 0, false]);
  const md = docToMarkdown(closed, META);
  for (const w of ["95%", "Filed on time", "Every family law motion", "The filed copy is in Clio", "two business days"]) assert(!md.includes(w), w + " is in the file");
  const open = freelancerCopy(sop({ box_share: { ...BOX_SHARE_DEFAULT, kpis: true } }), [1]);
  assertEquals([open.kpis.length, open.scope, open.steps.length], [1, "Every family law motion.", 1], "shared boxes stay, for a part of the steps too");
  assert(!("box_share" in open), "the ticks themselves are the firm's and are not in the copy");
});

Deno.test("gig draft: the words of an unshared box are found in a draft that repeats them, and only then", () => {
  const b = sop({ box_share: { timing: false, quality_check: false, scope: false, kpis: false } }), w = gigBoxPrivate(b, part(b));
  for (const x of ["95%", "filed on time", "the filed copy is in clio", "every family law motion", "within two business days"]) assert(w.includes(x), x + " in " + JSON.stringify(w));
  assert(gigBoxLeak("We aim for 95% of motions on time.", w), "a target");
  assert(gigBoxLeak("KPI: Filed On Time.", w), "a KPI's name, whatever the capitals");
  assert(gigBoxLeak("The work covers every family law motion in the county.", w), "the scope's words");
  assert(!gigBoxLeak("Draft and file motions for a family law firm. Budget 1950 dollars, 195% effort.", w), "a number inside another number is not a match");
  assert(!gigBoxLeak("Prepare the motion and file it with the court.", w), "ordinary words pass");
  assertEquals(gigBoxPrivate(sop({ box_share: { ...BOX_SHARE_DEFAULT, kpis: true } }), part(sop())), [], "every box shared: nothing is private");
  assertEquals(gigBoxPrivate(sop(), part(sop())), [], "an SOP without ticks is checked as before");
});

// ---------- Through the api ----------
const LAWFECTA = "sk-lawfecta" + "B".repeat(40); // rules-ok: a made-up test key
const BOX_MARK = "You help a law firm write one optional part of a standard operating procedure";
const SWIM_MARK = "You draw the swimlane chart of a law firm workflow";
const GIG_MARK = "You are Dela AI, writing the public version of a Flex Gig";
let boxAnswer = "", swimAnswer = "", gigAnswer = "", clientInfo = false;
const gigSent: string[] = [];
const sent: string[] = [];
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://api.openai.com/v1/models")) return Response.json({ data: [{ id: "gpt-5.4-mini" }] });
  if (!url.endsWith("/chat/completions")) return new Response("{}", { status: 404 });
  const body = JSON.parse(String(init.body));
  const system = String(body.messages[0].content);
  let text = JSON.stringify(body.response_format && system.includes("legal operations tool") ? { client_info: clientInfo, kinds: clientInfo ? ["client_name"] : [] } : {});
  if (system.startsWith(BOX_MARK)) { sent.push(String(body.messages.at(-1).content)); text = boxAnswer; }
  else if (system.startsWith(SWIM_MARK)) text = swimAnswer;
  else if (system.startsWith(GIG_MARK)) { gigSent.push(String(body.messages.at(-1).content)); text = gigAnswer; }
  return Response.json({ model: body.model, choices: [{ message: { content: text } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
}) as typeof fetch;
const deps: Deps = { rpc: (fn, args) => (fn === "dela_pb_locked" && lockedIds.has(String(args.p_pb)) ? Promise.resolve(true) : rpc(fn, args)), env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: "sop-one-test-secret-0123456789abcdef" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() };
}
// deno-lint-ignore no-explicit-any
const one = async (q: string, a: unknown[] = []): Promise<any> => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
// Member numbers: this file's own block (2_640_000_000 and up), far from every other test file's
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k, side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `sop1${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const credits = async (m: M) => Number((await one("select coalesce(sum(used + reserved), 0)::int n from quota_usage where feature_key = 'ai.runs' and person_id in ($1, dela_quota_subject($1, 'attorney', 'ai.runs'))", [m.id])).n);
const SWITCHES = ["document_standard", "playbook_library", "ai_generation", "document_editor_v2", "swimlane_editor", "sop_one_document", "client_details_allowed", "byok", "flex_gigs", "engagements", "profiles", "handoff_kit", "editor_workspace"];
const SETTINGS = ["documents.sop_long_steps", "ai.credits.improve_section", "documents.kpi_max", "ai.credits.swimlane_create", "verify.freelancer_linkedin"];
let att: M, viewer: M, editor: M, fl: M, org = "", SOP = "", POL = "";
const lockedIds = new Set<string>();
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
  await pool.query("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
  att = await member(1, "att_business", "Olga Owner"); viewer = await member(2, "att_free", "Vera Viewer"); editor = await member(3, "att_free", "Ed Editor"); fl = await member(4, "fl_plus", "Fran Free");
  await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Sop Legal\",\"practice_areas\":[\"Family law\"]}', '{}', 100)", [att.id]);
  await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [att.id, "Q" + att.bd]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [att.id]);
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"F\"}', '{}', 100, now())", [fl.id]);
  await pool.query("select dela_profile_refresh($1, 'freelancer')", [fl.id]);
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  for (const [m, role] of [[viewer, "viewer"], [editor, "editor"]] as const) {
    await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member') on conflict do nothing", [org, m.id]);
    await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, $3, $4)", [org, m.id, role, att.id]);
  }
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
  // Fix (AI review 122): a price of 0 is a real price, and the page is told so
  await pool.query("update settings set value = '0'::jsonb where key = 'ai.credits.improve_section'");
  assertEquals((await get(SOP)).sop_one.write_credits, 0, "free is 0, not unknown");
  await pool.query("update settings set value = $1::jsonb where key = 'ai.credits.improve_section'", [JSON.stringify(settingsWas.find((w) => w.key === "ai.credits.improve_section")?.value ?? 1)]);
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
  assertEquals((await write(viewer, { id: SOP, box: "scope" })).body.reason, "not_allowed", "a reader cannot");
  lockedIds.add(SOP);
  assertEquals((await write(att, { id: SOP, box: "scope" })).body.reason, "document_read_only", "a locked document");
  lockedIds.delete(SOP);
  await pool.query("update feature_switches set state = 'off' where key = 'ai_generation'");
  assertEquals((await write(att, { id: SOP, box: "scope" })).body.reason, "ai_off", "Dela AI turned off");
  await pool.query("update feature_switches set state = 'everyone' where key = 'ai_generation'");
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
  // 0 is a real price: free, and the answer says 0
  await pool.query("update settings set value = '0'::jsonb where key = 'ai.credits.improve_section'");
  const c2 = await credits(att), free = (await write(att, { id: SOP, box: "scope", doc: g.body })).body;
  assertEquals([free.ok, free.credits, await credits(att) - c2], [true, 0, 0], "a setting of 0 charges nothing");
  // A missing or broken price stops the request; nothing is sent and nothing is charged
  const n0 = sent.length;
  for (const bad of ["null", '"many"', "-1", "1.5"]) {
    await pool.query("update settings set value = $1::jsonb where key = 'ai.credits.improve_section'", [bad]);
    assertEquals((await write(att, { id: SOP, box: "scope", doc: g.body })).body.reason, "setting_missing", bad);
  }
  await pool.query("update settings set value = '1'::jsonb where key = 'ai.credits.improve_section'");
  await pool.query("update settings set value = 'null'::jsonb where key = 'documents.kpi_max'");
  assertEquals((await write(att, { id: SOP, box: "kpis", doc: g.body })).body.reason, "setting_missing", "no KPI limit from the code either");
  await pool.query("update settings set value = $1::jsonb where key = 'documents.kpi_max'", [JSON.stringify(settingsWas.find((w) => w.key === "documents.kpi_max")?.value)]);
  assertEquals([sent.length - n0, await credits(att) - c2], [0, 0]);
  // Sensitive data in the SOP is refused before anything is sent to Dela AI
  const ci = (await write(att, { id: SOP, box: "scope", doc: { ...g.body, purpose: "File the motion. Client SSN 123-45-6789." } })).body;
  assertEquals([ci.ok, ci.reason, sent.length - n0], [false, "looks_like_client_info", 0], JSON.stringify(ci).slice(0, 200));
  assert(Array.isArray(ci.kinds) && ci.kinds.length > 0, "the notice says what was found");
  // A Social Security number typed in a KPI never stays in the document, whichever field it is typed in
  const cur = await get(SOP);
  const ssn = (await call("POST", "/playbooks/save", att.token, { id: SOP, base_version: cur.playbook.version, body: { ...cur.body, kpis: [{ ...KPI, measures: "Client SSN 123-45-6789 checked.", target: "SSN 123-45-6789", baseline: "123-45-6789" }] } })).body;
  const keptKpis = JSON.stringify((await get(SOP)).body.kpis);
  assert(!keptKpis.includes("123-45-6789"), "the number is not kept: " + keptKpis + " " + JSON.stringify(ssn).slice(0, 160));
  assert(keptKpis.includes("removed"), "the page is shown what was taken out: " + keptKpis);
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

Deno.test("api: the chart on an SOP with Dela AI. The cost, nothing to draw, and a member with only the chart's switch", async () => {
  const g = await get(SOP), c0 = await credits(att), cost = Number(settingsWas.find((w) => w.key === "ai.credits.swimlane_create")?.value);
  swimAnswer = JSON.stringify({ reply: "Drew 1 lane.", chart: { ...CHART, from_steps: undefined } });
  const none = (await call("POST", "/documents/swimlane", att.token, { id: SOP, mode: "create", doc: { ...g.body, steps: [] } })).body;
  assertEquals(none.reason, "nothing_to_draw", "an SOP with no steps: " + JSON.stringify(none).slice(0, 200));
  const d = (await call("POST", "/documents/swimlane", att.token, { id: SOP, mode: "create", doc: g.body })).body;
  assertEquals([d.ok, d.chart?.boxes.length], [true, 1], JSON.stringify(d).slice(0, 300));
  assertEquals(await credits(att) - c0, cost, "charged the chart's own setting");
  // At "staff" the editor is not a test account: the chart's switch alone does not open the chart on an SOP
  await pool.query("update feature_switches set state = 'staff' where key = 'sop_one_document'");
  assertEquals((await call("POST", "/documents/swimlane", editor.token, { id: SOP, mode: "create", doc: g.body })).body.reason, "not_a_workflow");
});

Deno.test("api: a mixed team. A colleague on the older page saves the SOP and the chart and the ticks stay as they were", async () => {
  // Still at "staff": the editor does not have the new page
  const g = await get(SOP, editor);
  assertEquals(g.sop_one, undefined, "the colleague is on the older page");
  const was = { chart: g.body.swimlane, ticks: g.body.box_share };
  assert(was.chart?.boxes.length === 1 && was.ticks?.kpis === true, "the SOP has a chart and the firm's ticks: " + JSON.stringify(was.ticks));
  // The older page sends the body back without them, and with ticks of its own invention
  for (const body of [{ ...g.body, swimlane: undefined, box_share: undefined, done_when: "Saved by a colleague." }, { ...g.body, swimlane: { ...CHART, boxes: [], arrows: [] }, box_share: { kpis: false, timing: false, scope: false, quality_check: false }, done_when: "Saved again." }]) {
    const cur = await get(SOP, editor);
    const sv = (await call("POST", "/playbooks/save", editor.token, { id: SOP, base_version: cur.playbook.version, body })).body;
    assertEquals(sv.ok, true, JSON.stringify(sv).slice(0, 300));
    const now = await get(SOP);
    assertEquals([now.body.swimlane, now.body.box_share, now.body.done_when], [was.chart, was.ticks, body.done_when], "kept through the colleague's save");
  }
  await pool.query("update feature_switches set state = 'everyone' where key = 'sop_one_document'");
});

Deno.test("api: a gig from some of the steps. An unticked Timing stays out, and a draft that repeats a private KPI is dropped", async () => {
  const body = sop({ box_share: { timing: false, quality_check: true, scope: true, kpis: false }, steps: [1, 2, 3].map((n) => ({ text: "Do part " + n + " of the filing.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } })),
    time_rules: [], timing: "Within two business days of the request." });
  const id = (await one(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, owner_role, last_reviewed_at)
    values ($1, $2, 'approved', 1, 1, 100, $3, $4, 'sop', 'Paralegal', (now() at time zone dela_tz())::date) returning id`, [org, body.title + " gig", "sop1g-" + RUN, att.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [id, JSON.stringify(body), att.id]);
  const stored = (await get(id)).body;
  const timingWords = /two business days/i;
  assert(timingWords.test(JSON.stringify(stored)), "the SOP holds the deadline: " + JSON.stringify([stored.timing, stored.time_rules]).slice(0, 300));
  const ids = stored.steps.map((st: { id: string }) => st.id);
  // 1. No AI, steps 1 and 2 of 3: the gig's words and the freelancer's copy have no deadline
  const g1 = (await call("POST", "/gigs/draft", att.token, { playbook_id: id, request_id: "sg1-" + RUN, step_ids: [ids[0], ids[1]], use_ai: false, budget_min: 300, budget_max: 600 })).body;
  assertEquals(g1.ok, true, JSON.stringify(g1).slice(0, 300));
  const mine = (await call("GET", "/gigs/get?id=" + g1.id, att.token)).body;
  assertEquals(mine.gig_part.nos, [1, 2]);
  assert(!timingWords.test(JSON.stringify(mine.gig.public)), "the public words have no unshared deadline: " + JSON.stringify(mine.gig.public).slice(0, 400));
  await pool.query("insert into gig_invitations (gig_id, freelancer_id, invited_by) values ($1, $2, $3)", [g1.id, fl.id, att.id]);
  await pool.query("update gigs set status = 'open', opened_at = now(), closes_at = now() + interval '14 days' where id = $1", [g1.id]);
  const seen = (await call("GET", "/gigs/get?id=" + g1.id, fl.token)).body;
  assertEquals([seen.ok, seen.playbook.steps.length], [true, 2], JSON.stringify(seen).slice(0, 300));
  const copy = JSON.stringify([seen.playbook, seen.gig.public]);
  assert(!timingWords.test(copy), "the freelancer sees no deadline of the unticked Timing box");
  for (const w of ["95%", "Filed on time"]) assert(!copy.includes(w), "the freelancer sees no KPI: " + w);
  assertEquals([seen.playbook.scope, seen.playbook.quality_check, seen.playbook.time_rules, seen.playbook.timing], ["Every family law motion.", ["The filed copy is in Clio"], [], ""], "the shared boxes are there");
  // 2. With Dela AI, which repeats the KPI's target: the draft is dropped and the gig is written from the document
  gigAnswer = JSON.stringify({ title: "Motion filing support", summary: "We file 95% of motions on time and want the same from you." });
  const usedBefore = await credits(att);
  const g2 = (await call("POST", "/gigs/draft", att.token, { playbook_id: id, request_id: "sg2-" + RUN, budget_min: 300, budget_max: 600 })).body;
  assertEquals(g2.ok, true, JSON.stringify(g2).slice(0, 300));
  // Fix (AI review 122): the dropped draft uses no Dela AI action, and the attorney is told why
  assertEquals(await credits(att), usedBefore, "a draft that is thrown away is not charged");
  assert(/not shared with the freelancer/.test(String(g2.ai_note)) && /no Dela AI action was used/.test(String(g2.ai_note)), "the attorney is told: " + g2.ai_note);
  assert(gigSent.at(-1)!.includes("For your reading only") && gigSent.at(-1)!.includes("Filed on time"), "Dela AI was given the KPIs to read");
  const pub2 = JSON.stringify((await call("GET", "/gigs/get?id=" + g2.id, att.token)).body.gig.public);
  assert(!pub2.includes("95%") && !pub2.includes("Motion filing support"), "the draft that repeated the target was not used: " + pub2.slice(0, 400));
  // 3. A draft that keeps to the rule is used
  gigAnswer = JSON.stringify({ title: "Motion filing support", summary: "Prepare and file family law motions for a small firm." });
  const g3 = (await call("POST", "/gigs/draft", att.token, { playbook_id: id, request_id: "sg3-" + RUN, budget_min: 300, budget_max: 600 })).body;
  assertEquals([g3.ok, g3.ai_note], [true, undefined]);
  assert(JSON.stringify((await call("GET", "/gigs/get?id=" + g3.id, att.token)).body.gig.public).includes("Motion filing support"), "a clean draft is kept");
  assert(await credits(att) > usedBefore, "a draft that is used is charged");
  // 4. Fix (AI review 122): an unticked Scope is not in the gig's public words, with no Dela AI in the way
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 2, $2, $3)", [id, JSON.stringify({ ...body, box_share: { ...body.box_share, scope: false } }), att.id]);
  await pool.query("update playbooks set current_version = 2, approved_version = 2 where id = $1", [id]);
  const g4 = (await call("POST", "/gigs/draft", att.token, { playbook_id: id, request_id: "sg4-" + RUN, use_ai: false, budget_min: 300, budget_max: 600 })).body;
  assertEquals(g4.ok, true, JSON.stringify(g4).slice(0, 300));
  assert(!/Every family law motion/.test(JSON.stringify((await call("GET", "/gigs/get?id=" + g4.id, att.token)).body.gig.public)), "the scope the firm does not share is not in the gig");
});

Deno.test("Fix (AI review 122): an SOP approved from the new page without Scope still exports and still makes a gig after the switch is turned off", async () => {
  const body = sop({ scope: "", quality_check: [], related_links: [], kpis: [], box_share: { ...BOX_SHARE_DEFAULT }, title: "Serving a subpoena",
    steps: [1, 2, 3].map((n) => ({ text: "Do part " + n + " of the service.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } })) });
  const id = (await one(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, owner_role, last_reviewed_at)
    values ($1, $2, 'approved', 1, 1, 100, $3, $4, 'sop', 'Paralegal', (now() at time zone dela_tz())::date) returning id`, [org, body.title, "sop1o-" + RUN, att.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [id, JSON.stringify(body), att.id]);
  await pool.query("update feature_switches set state = 'off' where key = 'sop_one_document'");
  try {
    const g = await get(id);
    assertEquals(g.sop_one, undefined, "the new page is off");
    const asked = (g.check.items as Array<{ label: string; status: string }>).filter((i) => i.status === "blocking").map((i) => i.label);
    assertEquals(asked.filter((l) => ["Scope", "Quality check", "Related links"].includes(l)), [], "the boxes are still not asked for: " + asked.join(", "));
    const gd = (await call("POST", "/gigs/draft", att.token, { playbook_id: id, request_id: "sgo-" + RUN, use_ai: false, budget_min: 300, budget_max: 600 })).body;
    assert(gd.reason !== "checks_failing", "the gig is not blocked by the older checks: " + JSON.stringify(gd).slice(0, 300));
  } finally { await pool.query("update feature_switches set state = 'everyone' where key = 'sop_one_document'"); }
});

Deno.test("teardown", async () => {
  await pool.query("delete from test_members where bd_member_id = $1", [att.bd]);
  for (const w of switchesWas) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  for (const w of settingsWas) await pool.query("update settings set value = $2::jsonb where key = $1", [w.key, JSON.stringify(w.value)]);
  await pool.end();
});
