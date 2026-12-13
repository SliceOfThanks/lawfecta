// Step 125 (docs/briefs/step-125-doc-chat-fixes.md, Stacey 2026-12-13): the chat beside a document. Drafts that change
// several parts at once, a step written under "values" or under a finding on the steps, one more try when a draft
// cannot be used, the other parts to work on next, free questions counted by the month only, pictures in the chat,
// and menu paths that are optional (the checklist, the independent reviewer). The first tests read the libraries
// alone; the rest go through the real api and database with a stand-in for the AI. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/document_chat_fixes_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { checkDoc, normalizeDoc, noHelpHomePaths, sameDoc, stepsWithoutPath, type DocBody } from "./lib/documents/model.ts";
import { applyPatch, buildDraft, draftCard, draftProblem, isMulti, namedTarget, partAfter, partNow, readAlso, readFocus, repairPrompt, undoPatch, type MultiPatch } from "./lib/documents/guide.ts";
import { buildPacket, onlyAboutPath, readReview, RUBRIC_VERSION, CRITERIA } from "./lib/documents/reviewer.ts";

// Stacey's workflow of 2026-12-13, much shortened: "New lead intake and consult booking"
const WF = (): any => ({ schema: 2, type: "workflow", title: "New lead intake and consult booking", lifecycle: "INT", process_owner_role: "Intake specialist", roles: ["Attorney", "Intake specialist", "Smith.ai receptionist"],
  role_kinds: { Attorney: "attorney", "Intake specialist": "staff", "Smith.ai receptionist": "freelancer" }, start_point: "A new lead calls or fills in the form.", end_point: "The consult is booked.",
  steps: [{ id: "w1", text: "Answer the call and take the lead's details.", role: "Intake specialist", raci: { "Intake specialist": "R,A" }, system: "Clio Grow", stage: "Intake", handoff: "The lead's details, in Clio Grow, for the attorney" },
    { id: "w2", text: "Check for conflicts.", role: "Intake specialist", raci: { "Intake specialist": "R", Attorney: "A" }, system: "Clio Manage", stage: "Conflicts" },
    { id: "w3", text: "Email the consult confirmation.", role: "Intake specialist", raci: { "Intake specialist": "R,A" }, system: "Helpwise", stage: "Booking" }],
  decisions: [{ if: "there is a conflict", then: "Stop and tell the attorney.", attorney_decides: true, escalate_to: "Attorney" }] });
const OPTS = { said: "", allowAdd: false, allowSplit: false, forceProposed: false };
const HELPWISE = "Helpwise > the right inbox > Create email > Saved replies > New consult > update the email, date, time and location > Send";

Deno.test("the Smith.ai answer: owner, roles and each step's RACI in ONE draft, added together and undone together", () => {
  const b = normalizeDoc(WF());
  const raw = { parts: [
    { section: "owner", values: { process_owner_role: "Attorney" } },
    { step_id: "w1", step: { text: "Answer the call and take the lead's details.", role: "Smith.ai receptionist", raci: { "Smith.ai receptionist": "R", Attorney: "A" }, system: "Clio Grow" } },
    { step_id: "w2", step: { text: "Check for conflicts.", role: "Smith.ai receptionist", raci: { "Smith.ai receptionist": "R", Attorney: "A" }, system: "Clio Manage" } },
    { step_id: "w3", step: { text: "Email the consult confirmation.", role: "Smith.ai receptionist", raci: { "Smith.ai receptionist": "R", Attorney: "A" }, system: "Helpwise" } },
    // the same step twice, and a part that stays the same, are left out
    { step_id: "w3", step: { text: "Email it." } }], note: "Smith.ai does the work; the attorney approves" };
  const r = buildDraft(b, { kind: "section", section: "owner" }, raw, { ...OPTS, maxParts: 6 });
  assert(r.ok && isMulti(r.patch), JSON.stringify(r));
  const p = r.patch as MultiPatch;
  assertEquals(p.parts.length, 4, "the owner and three steps, each once");
  assertEquals(r.label.split("; ").length, 4);
  const next = applyPatch(b, p)!;
  assertEquals([next.process_owner_role, next.steps.map((st) => st.role), next.steps.map((st) => st.raci)], ["Attorney", ["Smith.ai receptionist", "Smith.ai receptionist", "Smith.ai receptionist"],
    [{ "Smith.ai receptionist": "R", Attorney: "A" }, { "Smith.ai receptionist": "R", Attorney: "A" }, { "Smith.ai receptionist": "R", Attorney: "A" }]]);
  assertEquals([next.steps.map((st) => st.id), next.steps[0].handoff, next.decisions], [["w1", "w2", "w3"], b.steps[0].handoff, b.decisions], "nothing else moves");
  // The card names every part
  const card = draftCard("d1", "open", p, r.before, { note: r.note, assumed: [], confirm: [], removes_review: false, base_version: 3, label: r.label, labels: ["Name and process owner", "Stage 1", "Stage 2", "Stage 3"] });
  assertEquals([card.action, card.target.kind, card.parts.length, card.parts[1].target.label, card.parts[1].after.steps[0].role], ["multi", "multi", 4, "Stage 1", "Smith.ai receptionist"], JSON.stringify(card).slice(0, 300));
  // Taken back: all parts at once
  assert(sameDoc(partNow(b, p), r.before), "the parts read as they did when the draft was written");
  const undo = { before: r.before as any, after: partAfter(next, p) as any };
  const back = undoPatch(next, p, undo);
  assert(back.ok && sameDoc(back.next, b), "undone, the document is what it was");
  // A part typed over by hand in between: nothing is undone, not even the other parts
  const typed = normalizeDoc({ ...next, steps: next.steps.map((st) => (st.id === "w2" ? { ...st, text: "Run the conflict check by hand." } : st)) });
  const no = undoPatch(typed, p, undo);
  assert(!no.ok, "all or nothing");
  // max_parts holds
  const two = buildDraft(b, { kind: "section", section: "owner" }, raw, { ...OPTS, maxParts: 2 });
  assert(two.ok && isMulti(two.patch) && (two.patch as MultiPatch).parts.length === 2);
});

Deno.test("the Helpwise answer: a finding on the steps, answered with one step and its path, is a draft for that step", () => {
  const b = normalizeDoc(WF());
  const f = readFocus({ kind: "finding", section: "steps", text: "Stage 3 does not say how the confirmation is sent.", ref: "f-3" }, b)!;
  assert(f, "the finding is read");
  const raw = { step_id: "w3", step: { text: "Send the consult confirmation from the saved reply.", system: "Helpwise", menu_path: HELPWISE, role: "Intake specialist" } };
  const r = buildDraft(b, { kind: "section", section: "steps" }, raw, { ...OPTS, loose: true });
  assert(r.ok && !isMulti(r.patch) && (r.patch as any).target.kind === "step" && (r.patch as any).target.step === "w3", JSON.stringify(r).slice(0, 400));
  const next = applyPatch(b, r.patch)!;
  assertEquals([next.steps[2].menu_path, next.steps[2].system, next.steps[0].text, next.steps[1].text], [HELPWISE, "Helpwise", b.steps[0].text, b.steps[1].text]);
  // "Stage 3" is as good as its id
  assertEquals(namedTarget(b, { step_id: "Stage 3", step: {} }), { kind: "step", step: "w3" });
});

Deno.test("a step written under \"values\", or under values.steps, is read as the step", () => {
  const b = normalizeDoc(WF());
  const r = buildDraft(b, { kind: "step", step: "w3" }, { values: { text: "Email the consult confirmation.", menu_path: HELPWISE, system: "Helpwise" } }, OPTS);
  assert(r.ok, JSON.stringify(r));
  assertEquals(applyPatch(b, r.patch)!.steps[2].menu_path, HELPWISE);
  const s = buildDraft(b, { kind: "step", step: "w3" }, { values: { steps: [{ id: "w1", text: "HACKED" }, { id: "w3", text: "Email the consult confirmation.", menu_path: HELPWISE }] } }, OPTS);
  assert(s.ok, JSON.stringify(s));
  const n = applyPatch(b, s.patch)!;
  assertEquals([n.steps[2].menu_path, n.steps[0].text], [HELPWISE, b.steps[0].text], "only its own step is taken");
});

Deno.test("a draft that removes an attorney's decision, in any of its parts, is marked", () => {
  const b = normalizeDoc(WF());
  const r = buildDraft(b, { kind: "section", section: "owner" }, { parts: [
    { section: "owner", values: { process_owner_role: "Attorney" } },
    { section: "decisions", values: { decisions: [{ if: "there is a conflict", then: "The receptionist decides.", attorney_decides: false }] } }] }, OPTS);
  assert(r.ok && isMulti(r.patch) && r.removesReview === true, JSON.stringify(r).slice(0, 300));
  const safe = buildDraft(b, { kind: "section", section: "owner" }, { parts: [{ section: "owner", values: { process_owner_role: "Attorney" } }, { step_id: "w1", step: { text: "Answer the call and write down the lead's details." } }] }, OPTS);
  assert(safe.ok && safe.removesReview === false);
});

Deno.test("the other parts to work on next: only this document's parts, never one the draft changes, at most the setting", () => {
  const b = normalizeDoc(WF());
  const r = buildDraft(b, { kind: "step", step: "w3" }, { step: { text: "Send the consult confirmation from the saved reply.", menu_path: HELPWISE } }, OPTS);
  assert(r.ok);
  const also = readAlso(b, [{ part: "w3", why: "the same step" }, { step_id: "w1", why: "Smith.ai answers the call now" }, { section: "decisions", why: "Who stops for a conflict" }, "Stage 2", { section: "nowhere" }, { section: "start_end", why: "x" }], r.patch, 2);
  assertEquals(also.map((x) => x.focus.step ?? x.focus.section), ["w1", "decisions"]);
  assertEquals(also[0].why, "Smith.ai answers the call now");
  assertEquals(readAlso(b, [{ step_id: "w1" }], r.patch, 0), []);
});

Deno.test("the one more try is told why, with the step ids; the member's message after a second failure names what to do", () => {
  const b = normalizeDoc(WF());
  const f = readFocus({ kind: "section", section: "owner" }, b)!;
  const p = repairPrompt("no_change", f, b, { values: { process_owner_role: "Intake specialist" } });
  assert(p.includes("nothing would change") && p.includes("\"parts\"") && p.includes("1=w1, 2=w2, 3=w3") && p.includes("Intake specialist"), p);
  assert(repairPrompt("no_content", f, b, {}).includes("for one step, put the whole step in \"step\""));
  assert(!draftProblem("no_change", f, b).includes("I did not prepare a draft"), "the old words Stacey saw are gone");
  assert(draftProblem("no_content", f, b).includes("✦"));
});

Deno.test("pictures: a draft may put on a step only a picture attached in this chat, and the step keeps its own", () => {
  const pic = "11111111-2222-4333-8444-555555555555", other = "99999999-2222-4333-8444-555555555555", own = "77777777-2222-4333-8444-555555555555";
  const doc = WF();
  doc.steps[2].images = [{ id: own, caption: "Old" }];
  const b = normalizeDoc(doc);
  const r = buildDraft(b, { kind: "step", step: "w3" }, { step: { text: "Send the saved reply from Helpwise.", images: [{ id: pic, caption: "The saved reply" }, { id: other, caption: "Not attached" }] } }, { ...OPTS, pictures: [pic] });
  assert(r.ok, JSON.stringify(r));
  const ids = (applyPatch(b, r.patch)!.steps[2].images ?? []).map((x: any) => x.id ?? x);
  assert(ids.includes(own) && ids.includes(pic) && !ids.includes(other), JSON.stringify(ids));
  const none = buildDraft(b, { kind: "step", step: "w3" }, { step: { text: "Send the saved reply from Helpwise.", images: [{ id: pic }] } }, OPTS);
  assert(none.ok && !(applyPatch(b, none.patch)!.steps[2].images ?? []).some((x: any) => (x.id ?? x) === pic), "no picture attached in this chat: none is placed");
});

Deno.test("menu paths are optional: blank is allowed, a help home page is blanked, and the checklist item is optional, never blocking", () => {
  const b = normalizeDoc(WF());
  assertEquals(stepsWithoutPath(b), [1, 2, 3], "three stages name a system and give no path");
  const item = () => checkDoc(b, { systems: ["Clio Grow"], maxWords: 900, maxConsulted: 2, kpiMin: 3, kpiMax: 5, skipped: [] }).items.find((i) => i.id === "menu_paths")!;
  const it = item();
  assertEquals([it.status, it.steps, it.label], ["attention", [1, 2, 3], "Menu paths in your systems (optional)"]);
  assert(it.detail.startsWith("Optional:") && it.detail.includes("still works"), it.detail);
  b.steps[2].menu_path = HELPWISE;
  b.steps[0].menu_path = "Clio Grow > Leads > New";
  b.steps[1].menu_path = "Clio Manage > Conflicts";
  assertEquals(item().status, "pass");
  b.steps[1].menu_path = "[Add the Clio Manage menu path in your system]";
  assertEquals([item().status, item().steps], ["attention", [2]], "a placeholder still counts, once");
  b.steps[1].system = "";
  b.steps[1].menu_path = "";
  assertEquals(item().status, "pass", "a step in no system needs no path");
  b.steps[0].menu_path = "Open the Clio Help Center.";
  assertEquals(noHelpHomePaths(b).steps[0].menu_path, "");
});

Deno.test("the independent reviewer: a missing menu path is at most one improvement, and the rubric is new", () => {
  assertEquals(RUBRIC_VERSION, "2");
  assert(onlyAboutPath("No menu path for step 2. Which menu does the person open?"));
  assert(onlyAboutPath("Button names are missing"));
  assert(!onlyAboutPath("No menu path, and the person has no access to Clio"), "a gap about access is not only about the path");
  assert(!onlyAboutPath("Who approves the letter?"));
  const b = normalizeDoc(WF());
  const pk = buildPacket(b, "Intake specialist");
  const criteria = CRITERIA.map((k) => ({ key: k, assessment: "sufficient", reason: "ok", section: "document" }));
  const f = (title: string, severity: string, section = "step-2") => ({ criterion: "resources", section, quote: "", absent: true, severity, title, impact: "x", question: "Which menu path does the person use?", recommendation: "State the menu path." });
  const r = readReview({ summary: "s", criteria, findings: [f("No menu path in Clio Manage", "important"), f("Missing menu path for stage 3", "blocking", "step-3"), f("Who approves the booking?", "important", "steps")] }, pk)!;
  assert(r, "the answer is read");
  const path = r.findings.filter((x) => onlyAboutPath(x.title + " " + x.question + " " + x.recommendation));
  assertEquals(path.map((x) => x.severity), ["improvement"], "one path finding is kept, as an improvement");
  assertEquals(r.dropped, 1);
  assert(r.findings.some((x) => x.title === "Who approves the booking?" && x.severity === "important"), "other findings keep their severity");
});

// ---------- Through the api and the database ----------
const LAWFECTA = "sk-lawfecta" + "H".repeat(40); // rules-ok: a made-up test key
type Sent = { user: string; all: string; images: number };
const sent: Sent[] = [];
const script: Array<unknown> = [];
let draftAnswer: Record<string, unknown> = {};
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content);
    const last = body.messages.at(-1).content;
    const user = typeof last === "string" ? last : (last as Array<Record<string, any>>).filter((x) => x.type === "text").map((x) => x.text).join("\n");
    const images = typeof last === "string" ? 0 : (last as Array<Record<string, any>>).filter((x) => x.type === "image_url").length;
    let out: unknown = {};
    if (system.includes("in a chat beside the document")) {
      sent.push({ user, all: JSON.stringify(body), images });
      out = script.length ? script.shift() : { kind: "answer", reply: "Nothing was lined up for this call." };
    } else if (system.includes("document assistant inside Lawfecta, writing one")) out = draftAnswer;
    else if (body.response_format && system.includes("legal operations tool")) out = { client_info: false, kinds: [] };
    return Response.json({ model: body.model, choices: [{ message: { content: typeof out === "string" ? out : JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
const storage: Storage = { signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.resolve(PNG), remove: () => Promise.resolve(), put: () => Promise.resolve() };
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = 9_600_000 + RUN * 10 + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `fixes${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const used = async (who: M) => (await one("select coalesce(sum(used),0)::int u, coalesce(sum(reserved),0)::int r from quota_usage where person_id = $1 and feature_key = 'ai.runs'", [who.id])) as { u: number; r: number };
const freeCount = async (who: M) => (await one("select count(*)::int n from ai_free_questions where person_id = $1", [who.id])).n as number;
const stored = async (id: string) => { const r = await one("select v.body, p.current_version v from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = $1", [id]); return { body: r.body as DocBody, v: r.v as number }; };
let rq = 0;
const chat = async (who: M, id: string, body: Record<string, unknown>) => (await call("POST", "/playbooks/chat", who.token, { id, request_id: "fx" + RUN + "-" + ++rq, ...body })).body;
const setting = (key: string, value: unknown) => pool.query("update settings set value = $2::jsonb where key = $1", [key, JSON.stringify(value)]);

const SWITCHES = ["document_standard", "playbook_library", "ai_generation", "profiles", "document_editor_v2", "guided_document_chat", "client_details_allowed", "doc_chat_pictures"];
const SETTINGS = ["ai.conversation.free_questions_per_chat", "ai.conversation.free_questions_per_month", "documents.chat.also_max", "documents.chat.images_per_message", "documents.chat.max_parts"];
const was: { switches: Array<{ key: string; state: string }>; settings: Array<{ key: string; value: unknown }> } = { switches: [], settings: [] };
let att: M, mate: M;
let org = "", A = "", CREDITS = 0;
let step: string[] = [];
const PURPOSE = { kind: "section", section: "purpose" };

async function picture(who: M, doc: string, status = "ready", ext = "png"): Promise<string> {
  const g = crypto.randomUUID();
  const f = (await one(`insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, uploaded_by, side, request_id, no_client_info_ticked_at)
    values ($1, $2, 1, true, $3, $4, 1000, $5, $6, $7, 'attorney', $8, now()) returning id`, [org, g, "Screen." + ext, ext, "fx/" + g + "/1", status, who.id, "fx-" + g])).id;
  return (await one("insert into doc_images (org_id, playbook_id, file_id, caption, created_by, request_id) values ($1, $2, $3, 'A screen', $4, $5) returning id", [org, doc, f, who.id, "fx-i-" + g])).id;
}

Deno.test("setup", async () => {
  was.switches = (await pool.query("select key, state from feature_switches where key = any($1::text[])", [SWITCHES])).rows;
  was.settings = (await pool.query("select key, value from settings where key = any($1::text[])", [SETTINGS])).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('document_standard', 'playbook_library', 'ai_generation', 'profiles', 'document_editor_v2', 'guided_document_chat')");
  await pool.query("update feature_switches set state = 'off' where key in ('client_details_allowed', 'doc_chat_pictures')");
  await setting("ai.conversation.free_questions_per_chat", 8);
  await setting("ai.conversation.free_questions_per_month", 60);
  att = await member(1, "att_pro", "Fay Owner"); mate = await member(2, "att_pro", "Fin Editor");
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member') on conflict do nothing", [org, mate.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $3)", [org, mate.id, att.id]);
  const firm = { size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] },
    roles: [{ name: "Attorney", kind: "attorney", person_id: att.id }, { name: "Intake specialist", kind: "staff" }, { name: "Smith.ai receptionist", kind: "freelancer" }] };
  assertEquals((await call("POST", "/documents/firm", att.token, firm)).body.ok, true);
  const steps = ["Answer the call and take the lead's details.", "Check for conflicts.", "Email the consult confirmation."];
  draftAnswer = { document: { type: "sop", title: "New lead intake", lifecycle: "INT", owner_role: "Intake specialist", roles: ["Attorney", "Intake specialist", "Smith.ai receptionist"], purpose: "Book every new lead's consult.", scope: "Every new lead.",
    trigger: "A new lead calls.", before_you_start: ["Access to Clio"], timing: "Within 1 business day.", quality_check: ["The consult is in the calendar"], done_when: "The consult is booked.", saved_in: "Clio",
    related_links: [{ label: "Intake form", url: "" }], decisions: [{ if: "there is a conflict", then: "Send it to the attorney.", attorney_decides: true, escalate_to: "Attorney" }],
    steps: steps.map((t) => ({ text: t, role: "Intake specialist", raci: { "Intake specialist": "R", Attorney: "A" }, system: "Clio" })) }, questions: [], notices: [] };
  const r = (await call("POST", "/documents/draft", att.token, { org_id: org, type: "sop", request_id: "fx-a-" + RUN, answers: { name: "New lead intake", trigger: "A new lead calls", done: "Booked", roles: ["Attorney", "Intake specialist"], systems: ["Clio"], timing: "1 day", attorney_steps: "none", problems: "none" } })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  A = r.id;
  step = (await stored(A)).body.steps.map((st) => st.id);
  assertEquals(step.length, 3);
  CREDITS = Number((await one("select value from settings where key = 'ai.credits.playbook'")).value);
  assert(CREDITS > 0);
});

Deno.test("Smith.ai: one plain answer changes the roles and every step in ONE draft, added as one version and undone together", async () => {
  const before = await stored(A), u = await used(mate);
  const R = (i: number, text: string) => ({ step_id: step[i], step: { text, role: "Smith.ai receptionist", raci: { "Smith.ai receptionist": "R", Attorney: "A" } } });
  script.push({ kind: "draft", reply: "Smith.ai does each step and the attorney approves.", draft: { parts: [R(0, "Answer the call and take the lead's details."), R(1, "Check for conflicts."), R(2, "Email the consult confirmation.")] },
    also: [{ section: "decisions", why: "Who stops for a conflict" }, { section: "quality_check", why: "Who checks the booking" }, { section: "done_when", why: "a" }, { section: "timing", why: "b" }, { section: "scope", why: "c" }] });
  await setting("documents.chat.also_max", 2);
  const r = await chat(mate, A, { message: "attorney approves, smith ai receptionist handles work, and does all steps without attorney oversight", focus: { kind: "section", section: "roles" } });
  assertEquals([r.ok, r.kind, r.draft?.action, r.draft?.parts?.length], [true, "draft", "multi", 3], JSON.stringify(r).slice(0, 600));
  assertEquals(r.also.map((x: any) => x.focus.section), ["decisions", "quality_check"], "the other parts, capped at the setting");
  assertEquals((await used(mate)).u - u.u, CREDITS, "one Dela AI action for the whole draft");
  const ok = (await call("POST", "/playbooks/chat/apply", mate.token, { draft_id: r.draft.id })).body;
  assertEquals([ok.ok, ok.version], [true, before.v + 1], JSON.stringify(ok).slice(0, 300));
  const after = await stored(A);
  assertEquals(after.body.steps.map((st) => st.role), ["Smith.ai receptionist", "Smith.ai receptionist", "Smith.ai receptionist"]);
  assertEquals([after.body.purpose, after.body.decisions], [before.body.purpose, before.body.decisions], "nothing else changed");
  const back = (await call("POST", "/playbooks/chat/undo", mate.token, { draft_id: r.draft.id, undo_token: ok.undo_token })).body;
  assert(back.ok && sameDoc((await stored(A)).body.steps, before.body.steps), JSON.stringify(back).slice(0, 300));
  await setting("documents.chat.also_max", 3);
});

Deno.test("Helpwise: a finding on the steps, answered with one step and its path, gives a draft for that step", async () => {
  const before = await stored(A);
  script.push({ kind: "draft", reply: "I checked your path: it is in order. Step 3 now sends the saved reply.", draft: { step_id: step[2], step: { text: "Send the consult confirmation from the saved reply.", system: "Helpwise", menu_path: HELPWISE } } });
  const r = await chat(mate, A, { message: "access the right helpwise inbox > create email> select saved reply for new consult > update emal, date and time and location > send", focus: { kind: "finding", section: "steps", text: "Step 3 does not say how it is sent.", ref: "f-9" } });
  assertEquals([r.kind, r.draft?.action, r.draft?.target?.step], ["draft", "replace_step", step[2]], JSON.stringify(r).slice(0, 600));
  const ok = (await call("POST", "/playbooks/chat/apply", mate.token, { draft_id: r.draft.id })).body;
  assert(ok.ok, JSON.stringify(ok));
  const after = await stored(A);
  assertEquals([after.body.steps[2].menu_path, after.body.steps[2].system, after.body.steps[0].text], [HELPWISE, "Helpwise", before.body.steps[0].text]);
});

Deno.test("a draft that cannot be used goes back to Dela AI once, with the reason; when that works it is the draft", async () => {
  const now = await stored(A), n = sent.length, u = await used(mate);
  script.push({ kind: "draft", reply: "I suggest this.", draft: { values: { purpose: now.body.purpose } } },
    { kind: "draft", reply: "I suggest this.", draft: { values: { purpose: "Book every new lead's consult within one business day." } } });
  const r = await chat(mate, A, { message: "Skip the questions and say within one business day", focus: PURPOSE });
  assertEquals([r.kind, r.draft?.after?.purpose, sent.length - n, (await used(mate)).u - u.u], ["draft", "Book every new lead's consult within one business day.", 2, CREDITS], JSON.stringify(r).slice(0, 400));
  assert(sent.at(-1)!.user.includes("Your last draft could not be used") && sent.at(-1)!.user.includes("nothing would change"), sent.at(-1)!.user.slice(-800));
  // When the one more try fails too: one free question, no action, and a plain message
  const f = await freeCount(mate), m = sent.length, u2 = await used(mate);
  script.push({ kind: "draft", reply: "x", draft: { values: { purpose: now.body.purpose } } }, { kind: "draft", reply: "x", draft: { values: { purpose: now.body.purpose } } });
  const no = await chat(mate, A, { message: "Skip the questions and keep it", focus: PURPOSE });
  assertEquals([no.kind, no.draft, no.free, sent.length - m, await freeCount(mate) - f, (await used(mate)).u - u2.u], ["answer", null, true, 2, 1, 0], JSON.stringify(no));
  assert(!no.reply.includes("I did not prepare a draft"), no.reply);
});

Deno.test("free questions: more than 8 in one chat while the month has them, and the month's limit still holds", async () => {
  await setting("ai.conversation.free_questions_per_chat", 8);
  await setting("ai.conversation.free_questions_per_month", (await freeCount(att)) + 10);
  assertEquals((await call("POST", "/playbooks/chat/clear", att.token, { id: A })).body.ok, true);
  for (let i = 1; i <= 10; i++) {
    script.push({ kind: "question", reply: "", question: "Question " + i + "?" });
    const q = await chat(att, A, { message: "Help me with the purpose " + i, focus: PURPOSE });
    assertEquals([q.kind, q.free, q.questions_left], ["question", true, 10 - i], "question " + i + ": " + JSON.stringify(q).slice(0, 300));
  }
  // The month is used: Dela AI writes the draft now
  script.push({ kind: "draft", reply: "I suggest this.", draft: { values: { purpose: "Book the consult the same day." } } });
  const d = await chat(att, A, { message: "Book it the same day", focus: PURPOSE });
  assertEquals([d.kind, d.notice_code, d.questions_left], ["draft", "free_questions_used", 0], JSON.stringify(d).slice(0, 300));
  assert(sent.at(-1)!.user.includes("Write the draft now"));
  await setting("ai.conversation.free_questions_per_month", 60);
  assertEquals((await call("POST", "/playbooks/chat/clear", att.token, { id: A })).body.ok, true);
});

Deno.test("pictures: off by the switch; with it on, only this member's checked pictures, capped, sent to Dela AI and placed only when attached here", async () => {
  const mine = await picture(mate, A), held = await picture(mate, A, "held"), owners = await picture(att, A);
  assertEquals((await chat(mate, A, { message: "Look at this", focus: PURPOSE, image_ids: [mine] })).reason, "feature_off");
  assertEquals((await call("GET", "/playbooks/chat?id=" + A, mate.token)).body.pictures, false);
  await pool.query("update feature_switches set state = 'everyone' where key = 'doc_chat_pictures'");
  const g = (await call("GET", "/playbooks/chat?id=" + A, mate.token)).body;
  assertEquals([g.pictures, g.pictures_max], [true, 3]);
  await setting("documents.chat.images_per_message", 1);
  assertEquals((await chat(mate, A, { message: "Look", focus: PURPOSE, image_ids: [mine, owners] })).reason, "too_many_pictures");
  await setting("documents.chat.images_per_message", 3);
  assertEquals((await chat(mate, A, { message: "Look", focus: PURPOSE, image_ids: [held] })).reason, "picture_not_ready", "a held picture is not sent");
  assertEquals((await chat(mate, A, { message: "Look", focus: PURPOSE, image_ids: [owners] })).reason, "picture_not_ready", "another member's picture is not sent");
  const n = sent.length;
  script.push({ kind: "answer", reply: "That is the Helpwise saved reply screen." });
  const a = await chat(mate, A, { message: "", focus: { kind: "step", step: step[2] }, image_ids: [mine] });
  assertEquals([a.ok, a.kind, sent.length - n, sent.at(-1)!.images], [true, "answer", 1, 1], JSON.stringify(a).slice(0, 300));
  assert(sent.at(-1)!.user.includes("picture") && sent.at(-1)!.user.includes(mine), "Dela AI is told which picture it is");
  const msgs = (await call("GET", "/playbooks/chat?id=" + A, mate.token)).body.messages;
  assert(msgs.some((m: any) => m.role === "user" && (m.images ?? []).some((x: any) => x.id === mine)), "the chat shows the picture again");
  // A draft puts the attached picture on the step, and not a picture that was never attached here
  const stranger = await picture(mate, A);
  script.push({ kind: "draft", reply: "I added your picture to step 3.", draft: { step: { text: "Send the consult confirmation from the saved reply.", images: [{ id: mine, caption: "The saved reply" }, { id: stranger, caption: "x" }] } } });
  const d = await chat(mate, A, { message: "Put the picture on this step", focus: { kind: "step", step: step[2] } });
  assertEquals(d.kind, "draft", JSON.stringify(d).slice(0, 300));
  const ok = (await call("POST", "/playbooks/chat/apply", mate.token, { draft_id: d.draft.id })).body;
  assert(ok.ok, JSON.stringify(ok));
  const imgs = ((await stored(A)).body.steps[2].images ?? []).map((x: any) => x.id ?? x);
  assert(imgs.includes(mine) && !imgs.includes(stranger), JSON.stringify(imgs));
  await pool.query("update feature_switches set state = 'off' where key = 'doc_chat_pictures'");
});

Deno.test("teardown: the switches and settings are put back", async () => {
  for (const x of was.switches) await pool.query("update feature_switches set state = $2 where key = $1", [x.key, x.state]);
  for (const x of was.settings) await setting(x.key, x.value);
  await pool.end();
});
