// Step 134 release 2: SOP and Policy only (switch sop_two_types), on the server. What the model does with judgment
// guidance on an SOP ("Never without the Attorney", the boxes "Scripts and templates" and "Examples"), the two
// conversions done in code ("Change to an SOP" for an older Playbook-type document and for a Workflow), the check that
// accepts few steps when decisions are written, what Dela AI is told, and through the real api and database with a
// fake AI: the switch in the sign-in answer, the starters and the suggestion without the older types, a draft asked
// for as a Workflow written as an SOP, a type change into an older type refused, and a conversion that uses no Dela
// AI and no Dela AI actions. Every switch this file changes is put back in "teardown". Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/sop_two_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { gigBoxNote, gigBoxPrivate, handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";
import { blocks, boxFilled, boxShared, checkDoc, freelancerCopy, judgmentToSop, keepLimits, keepUnshown, livingType, NEVER_WITHOUT, normalizeDoc, withoutBoxes, workflowToSop, type CheckContext, type DocMeta } from "./lib/documents/model.ts";
import { draftSystem, convertSystem, TYPE_CHECK_SYSTEM, TYPE_CHECK_SYSTEM2, TYPES_NOW, withTypes, FIX_SYSTEM } from "./lib/documents/ai.ts";
import { BUILD_TYPES_NOW, buildWord, nowReply } from "./lib/ai/ask.ts";
import { buildPacket } from "./lib/documents/reviewer.ts";

const META: DocMeta = { version: 2, date: "2026-12-18", status: "draft", firm: "Test Legal", doc_id: "INT-01", last_reviewed: "", next_review: "", changes: [] };
const C: CheckContext = { systems: ["Clio"], maxWords: 4000, maxConsulted: 3, kpiMin: 3, kpiMax: 7, skipped: [] };
const judgment = (extra: Record<string, unknown> = {}) => normalizeDoc({ schema: 2, type: "playbook", title: "Handling a fee dispute", owner_role: "Attorney", roles: ["Attorney", "Paralegal"],
  situations: ["A client questions an invoice", "A client refuses to pay"], principles: ["Keep the client.", "Never argue by email."], preferred: "Call the client within one business day.\nOffer to walk through the invoice.",
  fallbacks: ["Offer a payment plan of up to three months"], hard_limits: ["Write off more than $500", "Threaten collections"], escalation: [{ issue: "The client mentions a bar complaint", decider_role: "Attorney", how_fast: "the same day" }],
  scripts: ["Thank you for raising this. May I walk you through the invoice?"], examples: ["A client disputed two hours of research; the paralegal walked through the entries and the client paid."], ...extra });
const flow = () => normalizeDoc({ schema: 2, type: "workflow", title: "Client intake", owner_role: "", process_owner_role: "Attorney", roles: ["Attorney", "Paralegal"], start_point: "A new inquiry arrives.", end_point: "The engagement letter is signed.",
  steps: [{ text: "Log the inquiry.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, stage: "Inquiry", target_time: "1 business day", handoff: "The inquiry record, to the Attorney." }, { text: "Run the conflict check.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, stage: "Conflicts" }],
  kpis: [{ name: "Inquiries answered in a day", measures: "Share answered within one business day.", kind: "leading", source: "Clio report", owner_role: "Paralegal", baseline: "", target: "90%", rhythm: "weekly" }] });

// ---------- The model ----------
Deno.test("types: Workflow and the older Playbook type read as SOP; the rest stay", () => {
  assertEquals(["workflow", "playbook", "sop", "policy", "checklist"].map(livingType), ["sop", "sop", "sop", "policy", "checklist"]);
});

Deno.test("Change to an SOP, judgment guidance: every part lands where the table says and nothing is lost", () => {
  const before = judgment(), sop = judgmentToSop(before);
  assertEquals(sop.type, "sop");
  assertEquals(sop.trigger, "A client questions an invoice; A client refuses to pay");
  assertEquals(sop.purpose, "Keep the client. Never argue by email.");
  assertEquals(sop.steps.map((s) => s.text), ["Call the client within one business day.", "Offer to walk through the invoice."]);
  assertEquals(sop.steps.map((s) => s.role), ["Attorney", "Attorney"], "each step goes to the document's owner until the attorney says who");
  assert(sop.decisions.some((d) => d.then.includes("Offer a payment plan of up to three months") && d.then.startsWith("Staff may do this without asking")), "a fallback is a decision staff may take");
  assert(sop.decisions.some((d) => d.if.includes("bar complaint") && d.escalate_to === "Attorney" && d.then.includes("the same day")), "an escalation keeps who decides and how fast");
  assertEquals(sop.hard_limits, before.hard_limits, "the hard limits are kept word for word");
  assertEquals([sop.scripts, sop.examples], [before.scripts, before.examples]);
  assertEquals([sop.situations, sop.principles, sop.preferred, sop.fallbacks, sop.escalation], [[], [], "", [], []], "the old parts are empty, because they moved");
  assertEquals([sop.box_share?.scripts, sop.box_share?.examples, sop.box_share?.scope], [false, false, true], "scripts and examples of a document no freelancer ever saw start not shared");
});

// AI review of 2026-12-18 (issue 124): a part that moves into a field that already holds words is added, never dropped
Deno.test("Change to an SOP keeps both texts when the SOP part is already filled", () => {
  const j = judgmentToSop(judgment({ trigger: "A fee is questioned.", purpose: "Settle fee questions fairly." }));
  assertEquals(j.trigger, "A fee is questioned. A client questions an invoice; A client refuses to pay");
  assertEquals(j.purpose, "Settle fee questions fairly. Keep the client. Never argue by email.");
  const w = workflowToSop({ ...flow(), trigger: "Someone calls.", done_when: "The file is open." });
  assertEquals([w.trigger, w.done_when], ["Someone calls. A new inquiry arrives.", "The file is open. The engagement letter is signed."]);
  assertEquals(workflowToSop({ ...flow(), trigger: "A new inquiry arrives." }).trigger, "A new inquiry arrives.", "the same words are not written twice");
});

// AI review of 2026-12-18 (issue 124): an answer from Dela AI that leaves the list out does not empty it
Deno.test("a chat edit that carries no hard limits keeps the ones the SOP has", () => {
  const now = judgmentToSop(judgment());
  const raw = { title: now.title, purpose: "Shorter." };
  assertEquals(keepLimits(now, raw, normalizeDoc({ ...raw, type: "sop" })).hard_limits, now.hard_limits);
  assertEquals(keepLimits(now, { ...raw, hard_limits: ["Write off more than $500"] }, normalizeDoc({ ...raw, hard_limits: ["Write off more than $500"], type: "sop" })).hard_limits, ["Write off more than $500"], "a list in the answer is taken");
  assert(FIX_SYSTEM.length > 0);
});

Deno.test("Change to an SOP, a Workflow: Starts when, Finished when, stages, target times and KPIs", () => {
  const sop = workflowToSop(flow());
  assertEquals([sop.type, sop.trigger, sop.done_when, sop.owner_role], ["sop", "A new inquiry arrives.", "The engagement letter is signed.", "Attorney"]);
  assertEquals(sop.steps.map((s) => s.stage), ["Inquiry", "Conflicts"], "each stage is the phase its step starts");
  assertEquals(sop.steps[0].handoff, "The inquiry record, to the Attorney.");
  assertEquals(sop.timing, "Inquiry: 1 business day");
  assertEquals(sop.kpis.length, 1, "the KPIs stay, as the optional box");
});

Deno.test("boxes: Scripts and templates and Examples are filled, shared by default, left out when unticked", () => {
  const conv = judgmentToSop(judgment());
  const sop = { ...conv, box_share: undefined } as typeof conv; // an SOP written as an SOP: the defaults apply
  assertEquals([boxFilled(sop, "scripts"), boxFilled(sop, "examples"), boxShared(sop, "scripts"), boxShared(sop, "examples")], [true, true, true, true]);
  assertEquals([boxShared(conv, "scripts"), boxShared(conv, "examples")], [false, false], "after Change to an SOP they start not shared");
  const bare = withoutBoxes(sop, ["scripts", "examples"]);
  assertEquals([bare.scripts, bare.examples, bare.hard_limits.length], [[], [], 2], "leaving the boxes out never takes the hard limits");
  const kept = freelancerCopy({ ...sop, box_share: { ...conv.box_share!, scripts: false, examples: true } }, null);
  assertEquals([kept.scripts, kept.examples.length, kept.hard_limits], [[], 1, sop.hard_limits], "the freelancer's copy follows the ticks and always has what stays with the attorney");
});

Deno.test("export: Never without the Attorney comes right after the decision points, on the new page and the older one", () => {
  const sop = judgmentToSop(judgment());
  const heads = (m: DocMeta) => blocks(sop, m).map((x) => x.title);
  const one = heads({ ...META, one: true }), old = heads(META);
  assertEquals(one[one.indexOf("Decision points and escalation") + 1], NEVER_WITHOUT);
  assertEquals(old[old.indexOf("Decision points and escalation") + 1], NEVER_WITHOUT);
  assert(one.includes("Scripts and templates") && one.includes("Examples"));
  assert(!blocks(sop, { ...META, one: true, leave_out: ["scripts"] }).some((x) => x.title === "Scripts and templates"), "an unticked box is not exported");
  assert(!blocks(normalizeDoc({ ...sop, hard_limits: [] }), { ...META, one: true }).some((x) => x.title === NEVER_WITHOUT), "no entry, no heading");
});

Deno.test("checks: few steps are not a fault when the decisions are written, only for a member the switch reaches", () => {
  const sop = judgmentToSop(judgment());
  const asks = (b: ReturnType<typeof normalizeDoc>, c: CheckContext) => checkDoc(b, c).items.some((i) => i.status !== "pass" && i.detail.includes("Steps (at least 3)"));
  assertEquals(sop.steps.length, 2);
  assertEquals(asks(sop, { ...C, oneDoc: true }), true, "without the switch, two steps are too few");
  assertEquals(asks(sop, { ...C, oneDoc: true, judgment: true }), false);
  assertEquals(asks(normalizeDoc({ ...sop, decisions: [], hard_limits: [] }), { ...C, oneDoc: true, judgment: true }), true, "two steps and no decisions are still too few");
});

Deno.test("a change from Dela AI may touch the hard limits of an SOP, and never its boxes", () => {
  const now = judgmentToSop(judgment());
  const change = { ...now, hard_limits: [...now.hard_limits, "Sign for the client"], scripts: ["Changed by Dela AI"] };
  const kept = keepUnshown(now, change);
  assertEquals(kept.hard_limits.length, 3, "shown under the decision points, so a change there is kept");
  assertEquals(kept.scripts, now.scripts, "a box is changed in the box, never from the chat");
});

Deno.test("AI review: the judgment parts of an SOP are sent to the reader only when they hold something", () => {
  const ids = (b: ReturnType<typeof normalizeDoc>) => buildPacket(b, "", { oneDoc: true }).sections.map((x) => x.id);
  assert(["hard_limits", "scripts", "examples"].every((k) => ids(judgmentToSop(judgment())).includes(k)));
  assert(!["hard_limits", "scripts", "examples"].some((k) => ids(workflowToSop(flow())).includes(k)));
});

Deno.test("gig draft: what stays with the attorney is named, and an unshared script is private", () => {
  const sop = { ...judgmentToSop(judgment()), box_share: { timing: true, quality_check: true, scope: true, kpis: false, scripts: false, examples: true } };
  const part = { ok: false, nos: [], steps: [], timing: "", quality_check: [] } as unknown as Parameters<typeof gigBoxNote>[1];
  const note = gigBoxNote(sop, part);
  assert(note.includes("Never without the Attorney") && note.includes("Write off more than $500") && note.includes("stops and asks the attorney"), note.slice(0, 300));
  assert(note.indexOf("For your reading only") > 0 && note.indexOf("Scripts and templates") > note.indexOf("For your reading only"), "an unshared script is for reading only");
  assert(note.indexOf("Examples:") < note.indexOf("For your reading only"), "a shared example may be used");
  assert(gigBoxPrivate(sop, part).some((w) => w.toLowerCase().includes("may i walk you through the invoice")), "its words are checked against the draft");
  assert(note.includes("never copy these lines into the gig") && gigBoxPrivate(sop, part).some((w) => w.toLowerCase().includes("write off more than $500")), "a gig is read before anyone is hired: the lines are not copied into it");
});

// ---------- What Dela AI is told ----------
Deno.test("Dela AI: with the switch it is told SOP or Policy only, and how judgment guidance goes into an SOP", () => {
  const on = draftSystem("sop", true), off = draftSystem("sop");
  assert(on.includes(TYPES_NOW) && on.includes('"type": "policy|sop"') && on.includes('"hard_limits"') && on.includes('"scripts"'));
  assert(!off.includes(TYPES_NOW) && off.includes("policy|workflow|sop|playbook") && !off.includes('"hard_limits": ["what nobody does'), "without the switch the instruction is the one from before");
  assert(convertSystem("sop", true).includes(TYPES_NOW) && !convertSystem("sop").includes(TYPES_NOW));
  assertEquals(withTypes(FIX_SYSTEM, false), FIX_SYSTEM);
  assert(withTypes(FIX_SYSTEM, true).endsWith(TYPES_NOW));
  assert(!/workflow|playbook/.test(TYPE_CHECK_SYSTEM2.split("Answer only")[1]) && /workflow/.test(TYPE_CHECK_SYSTEM));
  assert(/KPIs are optional/.test(TYPES_NOW) && /Never weaken or drop a line of "hard_limits"/.test(TYPES_NOW));
});

Deno.test("chat: the button is named for what it makes, Dela AI says the type first, and a checklist goes with an SOP", () => {
  assertEquals([buildWord("sop"), buildWord("policy"), buildWord("workflow")], ["SOP", "policy", "SOP"]);
  assert(nowReply("policy").includes('"Generate policy now"') && nowReply("sop").includes('"Generate SOP now"'));
  for (const w of ["never workflow or playbook", "I will write this as an SOP, because", "Generate SOP now", "Linked checklist", "One SOP holds one task"]) assert(BUILD_TYPES_NOW.includes(w), w);
});

// ---------- Through the api ----------
const LAWFECTA = "sk-lawfecta" + "C".repeat(40); // rules-ok: a made-up test key
const asked: string[] = [], chatAsked: string[] = [], typeAsked: string[] = [], convertAsked: string[] = [];
let draftAnswer = "", chatAnswer = "", typeAnswer = "", convertAnswer = "";
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://api.openai.com/v1/models")) return Response.json({ data: [{ id: "gpt-5.4-mini" }] });
  if (!url.endsWith("/chat/completions")) return new Response("{}", { status: 404 });
  const body = JSON.parse(String(init.body));
  const system = String(body.messages[0].content);
  let text = JSON.stringify(body.response_format && system.includes("legal operations tool") ? { client_info: false, kinds: [] } : {});
  if (system.startsWith("You are Dela AI, the document assistant inside Lawfecta, writing one")) { asked.push(system); text = draftAnswer; }
  else if (system.includes("While building a playbook, every answer ends with these lines")) { chatAsked.push(system); text = chatAnswer; }
  // The move of an older-format playbook (docConvert): the type check, then the rewrite. Without an answer set, both
  // answer {} as before
  else if (system.startsWith("You classify one existing law firm document")) { typeAsked.push(system); if (typeAnswer) text = typeAnswer; }
  else if (system.startsWith("You are Dela AI, rewriting an existing law firm playbook")) { asked.push(system); convertAsked.push(system); if (convertAnswer) text = convertAnswer; }
  else if (system.startsWith("You are Dela AI")) asked.push(system);
  return Response.json({ model: body.model, choices: [{ message: { content: text } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: "sop-two-test-secret-0123456789abcdef" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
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
// Member numbers: this file's own block (2_660_000_000 and up), far from every other test file's
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `sop2${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, 'attorney', $2, 'staff_grant')", [id, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, 'attorney', 1, now() + interval '1 hour')", [await sessionHash(token), id]);
  return { token, id, bd };
}
const credits = async (m: M) => Number((await one("select coalesce(sum(used + reserved), 0)::int n from quota_usage where feature_key = 'ai.runs' and person_id in ($1, dela_quota_subject($1, 'attorney', 'ai.runs'))", [m.id])).n);
const SWITCHES = ["document_standard", "playbook_library", "ai_generation", "document_editor_v2", "sop_one_document", "sop_two_types", "client_details_allowed", "byok", "editor_workspace", "library_checklists", "ask_dela_workspace", "dela_conversation", "dela_workspace_v2"];
let att: M, viewer: M, org = "", JUD = "", FLOW = "", POL = "";
// deno-lint-ignore no-explicit-any
let switchesWas: any[] = [];
const make = async (type: string, body: Record<string, unknown>) => {
  const id = (await one(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle) values ($1, $2, 'draft', 1, 80, $3, $4, $5, 'INT') returning id`, [org, body.title, "sop2-" + RUN + "-" + type + "-" + crypto.randomUUID().slice(0, 8), att.id, type])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [id, JSON.stringify(body), att.id]);
  return id as string;
};
const get = async (id: string, who: M = att) => (await call("GET", "/playbooks/get?id=" + id, who.token)).body;
const toType = (who: M, id: string, type: string) => call("POST", "/documents/type", who.token, { id, type });

Deno.test("api setup: an administrator, a reader, an older Playbook-type document, a Workflow and a Policy", async () => {
  switchesWas = (await pool.query("select key, state from feature_switches where key = any ($1)", [SWITCHES])).rows;
  assertEquals(switchesWas.find((w) => w.key === "sop_two_types")?.state, "off", "the switch ships off");
  await pool.query("update feature_switches set state = 'everyone' where key = any ($1)", [SWITCHES.filter((k) => !["sop_two_types", "client_details_allowed", "byok"].includes(k))]);
  await pool.query("update feature_switches set state = 'off' where key = any ($1)", [["sop_two_types", "client_details_allowed", "byok"]]);
  att = await member(1, "att_business", "Olga Owner"); viewer = await member(2, "att_free", "Vera Viewer");
  await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Two Legal\",\"practice_areas\":[\"Family law\"]}', '{}', 100)", [att.id]);
  await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [att.id, "T" + att.bd]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [att.id]);
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member') on conflict do nothing", [org, viewer.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'viewer', $3)", [org, viewer.id, att.id]);
  assertEquals((await call("POST", "/documents/firm", att.token, { size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] }, roles: [{ name: "Attorney", kind: "attorney", person_id: att.id }, { name: "Paralegal", kind: "staff" }] })).body.ok, true);
  JUD = await make("playbook", judgment()); FLOW = await make("workflow", flow());
  POL = await make("policy", normalizeDoc({ schema: 2, type: "policy", title: "Trust accounting", owner_role: "Attorney", roles: ["Attorney"], purpose: "Keep trust money safe.", rules_must: ["Reconcile the trust account every month."] }));
});

Deno.test("api: switch off. The four older types are offered and nothing is told to the page", async () => {
  assert(!(await call("GET", "/me", att.token)).body.me.switches?.sop_two_types, "no flag in /me");
  const st = (await call("GET", "/documents/starters", att.token)).body;
  assert(st.types.workflow && st.types.playbook && st.starters.some((x: { type: string }) => x.type === "workflow"));
  const sg = (await call("POST", "/documents/suggest", att.token, { text: "How a new matter moves from intake to the paralegal to the attorney across stages" })).body;
  assertEquals(sg.ok, true);
});

Deno.test("api: at 'staff' the switch reaches a listed test account and not another member", async () => {
  await pool.query("update feature_switches set state = 'staff' where key = 'sop_two_types'");
  assert(!(await call("GET", "/me", att.token)).body.me.switches.sop_two_types);
  await pool.query("insert into test_members (email, plan_code, bd_member_id, note, expires_at) values ($1, 'att_business', $2, 'sop two test', now() + interval '1 hour')", [`sop2${att.bd}@test.invalid`, att.bd]);
  assertEquals((await call("GET", "/me", att.token)).body.me.switches.sop_two_types, true);
  assert(!(await call("GET", "/me", viewer.token)).body.me.switches.sop_two_types);
  assertEquals((await one("select dela_help_switch_on('sop_two_types', $1) a, dela_help_switch_on('sop_two_types', $2) b", [att.id, viewer.id])), { a: true, b: false }, "the help article follows the same rule");
  await pool.query("delete from test_members where bd_member_id = $1", [att.bd]);
  await pool.query("update feature_switches set state = 'everyone' where key = 'sop_two_types'");
});

Deno.test("api: switch on. Starters and the suggestion never name an older type", async () => {
  const st = (await call("GET", "/documents/starters", att.token)).body;
  assert(!st.types.workflow && !st.types.playbook && st.types.sop && st.types.policy, Object.keys(st.types).join());
  assert(st.starters.every((x: { type: string }) => ["sop", "policy"].includes(x.type)), "a starter that was a Workflow starts an SOP");
  for (const text of ["How a new matter moves from intake to the paralegal to the attorney across stages", "What to do when a client disputes a fee and it needs judgment", "Rules for the trust account"]) {
    const sg = (await call("POST", "/documents/suggest", att.token, { text })).body;
    assert(["sop", "policy"].includes(sg.type), text + " -> " + sg.type);
    assert(!/workflow|playbook/i.test(sg.label + " " + sg.reason), sg.label + " " + sg.reason);
  }
});

Deno.test("api: a draft asked for as a Workflow is written as an SOP, with the two-type instruction, and suggests no older type", async () => {
  draftAnswer = JSON.stringify({ document: { type: "workflow", title: "Client intake", lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], purpose: "Take in every new client the same way.", trigger: "A new inquiry arrives.",
    before_you_start: ["Access to Clio"], steps: [{ text: "Log the inquiry in Clio.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, stage: "Inquiry", basis: "said" }, { text: "Run the conflict check.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said" }, { text: "Decide whether to take the matter.", role: "Attorney", raci: { Attorney: "R,A" }, attorney_decides: true, basis: "said" }],
    decisions: [{ if: "a conflict is found", then: "Stop and tell the Attorney.", attorney_decides: true, escalate_to: "Attorney" }], hard_limits: ["Quote a fee"], done_when: "The engagement letter is signed." }, suggested_type: { type: "workflow", reason: "It crosses roles." }, questions: [], notices: [] });
  asked.length = 0;
  const r = (await call("POST", "/documents/draft", att.token, { org_id: org, type: "workflow", request_id: crypto.randomUUID(), answers: { name: "Client intake", trigger: "A new inquiry arrives.", done: "The engagement letter is signed.", roles: ["Attorney", "Paralegal"], systems: ["Clio"] } })).body;
  assertEquals(r.ok, true, JSON.stringify(r).slice(0, 400));
  assertEquals([r.written_as, r.suggested_type], ["sop", null]);
  assert(asked[0].includes(TYPES_NOW) && asked[0].includes("writing one SOP"), "Dela AI was asked for an SOP: " + asked[0].slice(0, 120));
  const g = await get(r.id);
  assertEquals([g.playbook.doc_type, g.body.type, g.body.hard_limits], ["sop", "sop", ["Quote a fee"]]);
});

Deno.test("api: nothing becomes a Workflow or the older Playbook type any more; a reader changes nothing", async () => {
  for (const t of ["workflow", "playbook"]) assertEquals((await toType(att, POL, t)).body, { ok: false, reason: "type_retired" });
  assertEquals((await toType(viewer, JUD, "sop")).body.reason, "not_allowed");
});

Deno.test("api: Change to an SOP. In code, no Dela AI, no Dela AI actions, a new version, the old one kept", async () => {
  for (const [id, was] of [[JUD, "playbook"], [FLOW, "workflow"]]) {
    const before = await credits(att); asked.length = 0;
    const r = (await toType(att, id, "sop")).body;
    assertEquals(r.ok, true, JSON.stringify(r).slice(0, 300));
    assertEquals([asked.length, await credits(att) - before], [0, 0], was + ": no call to Dela AI and nothing used");
    const g = await get(id);
    assertEquals([g.playbook.doc_type, g.body.type, g.playbook.version], ["sop", "sop", 2]);
    assertEquals((await one("select body->>'type' t from playbook_versions where playbook_id = $1 and version = 1", [id])).t, was, "the version before is kept as it was");
  }
  const j = (await get(JUD)).body;
  assertEquals([j.hard_limits, j.scripts.length, j.trigger], [["Write off more than $500", "Threaten collections"], 1, "A client questions an invoice; A client refuses to pay"]);
  assertEquals((await toType(att, JUD, "sop")).body.duplicate, true, "a second click changes nothing");
  assertEquals([j.box_share.scripts, j.box_share.examples], [false, false], "not shared with a freelancer until the attorney ticks it");
  assert(!(await get(JUD)).check.items.some((i: { status: string; detail: string }) => i.status !== "pass" && String(i.detail).includes("Steps (at least 3)")), "two steps with written decisions pass");
});

Deno.test("api: two clicks at once on Change to an SOP give one new version and no error", async () => {
  const id = await make("workflow", { ...flow(), title: "Client intake twice" });
  asked.length = 0;
  const rs = await Promise.all([toType(att, id, "sop"), toType(att, id, "sop")]);
  assertEquals(rs.map((r) => r.body.ok), [true, true], JSON.stringify(rs.map((r) => r.body)).slice(0, 300));
  const g = await get(id);
  assertEquals([g.body.type, g.playbook.version, asked.length], ["sop", 2, 0]);
});

Deno.test("api: the chat with the switch on. Told SOP or Policy only, a card typed Workflow is kept as SOP", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = any ($1)", [["ask_dela_workspace", "dela_conversation", "dela_workspace_v2"]]);
  chatAnswer = "You take the call and open the matter.\n\nPLAYBOOK: Client intake | workflow | HAVE: trigger, steps | NA: none | OFFER: none | MODE: now | TOOLS: none | OPEN: none | RULES: none | READY: no\nQUESTION: Who answers the call?";
  chatAsked.length = 0;
  const r = (await call("POST", "/ai/chat/send", att.token, { content: "Help me build a playbook for how we take in a new client", request_id: "two-chat-1" })).body;
  assertEquals(r.ok, true, JSON.stringify(r).slice(0, 400));
  assert(chatAsked.length > 0 && chatAsked.every((x) => x.includes(BUILD_TYPES_NOW)), "the two-type instruction goes with every call");
  const saved = await one("select meta from ai_messages where chat_id = $1 and role = 'assistant' order by created_at desc limit 1", [r.chat_id]);
  assertEquals(saved.meta.build.type, "sop", JSON.stringify(saved.meta.build).slice(0, 200));
  const now = (await call("POST", "/ai/chat/send", att.token, { content: "Generate the playbook now", request_id: "two-chat-2", chat_id: r.chat_id })).body;
  assertEquals(now.ok, true, JSON.stringify(now).slice(0, 300));
  const last = await one("select content from ai_messages where chat_id = $1 and role = 'assistant' order by created_at desc limit 1", [r.chat_id]);
  assert(String(last.content).includes("Generate SOP now"), String(last.content).slice(0, 200));
});

Deno.test("api: an older-format playbook is moved as an SOP whatever type the check answers, asked with the two-type check, and its hard limits stay", async () => {
  const limits = ["Write off more than $500", "Threaten collections"];
  for (const answered of ["workflow", "playbook"]) {
    const title = "Fee dispute, older format (" + answered + ")";
    // A playbook that never had a type, in the format from before the document standard (no "schema": 2)
    const legacy = { title, outcome: "The client pays or a plan is agreed", when_to_use: "A client questions an invoice", steps: [{ text: "Call the client within one business day", who: "Paralegal" }, { text: "Depending on the client, consider whether to offer one of the fallbacks", who: "Paralegal" }, { text: "Approve any change to the invoice", who: "Attorney", tag: "keep" }], checks: ["The call is noted on the matter"], never_delegate: limits, deliverables: "A paid invoice or a signed payment plan" };
    const id = (await one(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by) values ($1, $2, 'draft', 1, 100, $3, $4) returning id`, [org, title, "sop2-" + RUN + "-legacy-" + crypto.randomUUID().slice(0, 8), att.id])).id as string;
    await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [id, JSON.stringify(legacy), att.id]);
    assertEquals((await one("select doc_type from playbooks where id = $1", [id])).doc_type, null, "it starts without a type");
    typeAnswer = JSON.stringify({ type: answered, lifecycle: "BIL", reason: "It offers options and crosses roles." });
    convertAnswer = JSON.stringify({ document: { type: answered, title, lifecycle: "BIL", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], purpose: "Settle a fee dispute and keep the client.", trigger: "A client questions an invoice.",
      steps: [{ text: "Call the client within one business day.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said" }, { text: "Walk the client through the invoice.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said" }, { text: "Approve any change to the invoice.", role: "Attorney", raci: { Attorney: "R,A" }, attorney_decides: true, basis: "said" }],
      decisions: [{ if: "the client still refuses to pay", then: "Stop and tell the Attorney.", attorney_decides: true, escalate_to: "Attorney" }], hard_limits: limits, done_when: "The invoice is paid or a payment plan is signed." }, questions: [], notices: [] });
    typeAsked.length = 0; convertAsked.length = 0;
    const r = (await call("POST", "/documents/convert-now", att.token, { id })).body;
    assertEquals(r, { ok: true, version: 2 }, answered + ": " + JSON.stringify(r).slice(0, 300));
    assertEquals(typeAsked, [TYPE_CHECK_SYSTEM2], answered + ": the type check that knows SOP and Policy only, once");
    assert(typeAsked[0] !== TYPE_CHECK_SYSTEM, "not the check that offers the older types");
    assertEquals(convertAsked, [convertSystem("sop", true)], answered + ": the rewrite was asked for as an SOP, with the two-type instruction");
    const g = await get(id);
    assertEquals([g.playbook.doc_type, g.body.type, g.body.schema, g.playbook.version], ["sop", "sop", 2, 2], answered + ": typed SOP, never " + answered);
    assertEquals(g.body.hard_limits, limits, answered + ": the hard limits of the answer stay");
    const saved = await one("select p.doc_type, v.body->>'type' t, v.body->'hard_limits' h from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = $1", [id]);
    assertEquals([saved.doc_type, saved.t, saved.h], ["sop", "sop", limits], answered + ": and so in the database");
    assertEquals((await one("select count(*)::int n, (min(body->>'schema')) s from playbook_versions where playbook_id = $1 and version = 1", [id])), { n: 1, s: null }, "the older version stays as it was");
  }
  typeAnswer = ""; convertAnswer = "";
});

Deno.test("api: with the switch off again, Change to an SOP from an open page is refused, and hard limits still export", async () => {
  const id = await make("workflow", { ...flow(), title: "Client intake later" });
  await pool.query("update feature_switches set state = 'off' where key = 'sop_two_types'");
  const before = await credits(att); asked.length = 0;
  assertEquals((await call("POST", "/documents/type", att.token, { id, type: "sop", no_ai: true })).body, { ok: false, reason: "switch_off" });
  assertEquals([asked.length, await credits(att) - before, (await get(id)).body.type], [0, 0, "workflow"], "nothing used and nothing changed");
  const md = (await call("POST", "/playbooks/export", att.token, { id: JUD, format: "md", which: "draft", request_id: crypto.randomUUID() })).body;
  assertEquals(md.ok, true, JSON.stringify(md).slice(0, 300));
  assert(String(md.text).includes(NEVER_WITHOUT) && String(md.text).includes("Write off more than $500"), String(md.text).slice(0, 300));
  const st = (await call("GET", "/documents/starters", att.token)).body;
  assert(st.types.workflow, "the older types are offered again");
});

Deno.test("teardown", async () => {
  await pool.query("delete from test_members where bd_member_id = $1", [att.bd]);
  for (const w of switchesWas) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  await pool.end();
});
