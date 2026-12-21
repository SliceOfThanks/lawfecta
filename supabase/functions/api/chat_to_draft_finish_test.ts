// Step 142 (docs/briefs/step-142-chat-to-sop-first-draft.md), the part after the draft: what the card "Can someone new
// follow this?" says about what is left (review.c2d), the plan of a finishing pass (POST /documents/finish/plan) and
// the finishing pass itself in the chat beside the document (POST /playbooks/chat with "finish").
// The first tests read lib/documents/finish.ts and guide.ts alone; the rest go through the real api and database, with
// a stand-in for the AI. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/chat_to_draft_finish_test.ts
// The switch chat_to_draft and its two settings are made by migration 0720 (another part of step 142). When they are
// not in the database yet, this file adds them for its own run and takes them out again at the end.
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";
import { normalizeDoc, sameDoc, type DocBody } from "./lib/documents/model.ts";
import { AUDIENCES, buildPacket } from "./lib/documents/reviewer.ts";
import { applyPatch, buildDraft, isMulti, partAfter, undoPatch, withAudience } from "./lib/documents/guide.ts";
import { AUDIENCE_QUESTION, docAudience, finishLines, finishMessage, forPage, hasLeftover, leftoversIn, namesLegalRule, planPoints, planUsable, readFinish, withSuggestions } from "./lib/documents/finish.ts";

// Whether this build keeps the document's "written for" value on a save (lib/documents/model.ts, another part of
// step 142). The checks that need it say so and skip themselves until that part is merged in.
const AUD_KEPT = (normalizeDoc({ type: "sop", audience: "Paralegal" } as any) as any).audience === "Paralegal";
const needsAudience = (what: string) => { if (!AUD_KEPT) console.log("  SKIPPED until the document keeps \"audience\" (lib/documents/model.ts, SERVER-A): " + what); return AUD_KEPT; };

const SECOND_CALL = "[To confirm: what happens after the second unanswered call]";
const DOC = (): any => ({ schema: 2, type: "sop", title: "Website form intake", lifecycle: "INT", owner_role: "Receptionist", roles: ["Attorney", "Receptionist"], role_kinds: { Attorney: "attorney", Receptionist: "staff" },
  purpose: "Book a consultation for every website form.", scope: "Every website form.", trigger: "A website form arrives in Filevine. [Add where this lives]", before_you_start: ["Access to Filevine"],
  steps: [{ id: "st1", text: "Open the new form in Filevine.", role: "Receptionist", raci: { Receptionist: "R,A" } },
    { id: "st2", text: "Call the lead. " + SECOND_CALL, role: "Receptionist", raci: { Receptionist: "R,A" } },
    { id: "st3", text: "Write the note in Filevine. [To confirm: what the Filevine note should say]", role: "Receptionist", raci: { Receptionist: "R,A" } },
    { id: "st4", text: "Approve the consultation.", role: "Attorney", raci: { Attorney: "R,A" }, attorney_decides: true }],
  decisions: [{ if: "the lead does not answer", then: "Call again. " + SECOND_CALL, attorney_decides: false, escalate_to: "" },
    { if: "the caller is a current client", then: "[Attorney to verify: the notice period under the statute]", attorney_decides: true, escalate_to: "Attorney" }],
  timing: "Call within 1 business day.", quality_check: ["The note is in Filevine"], quality_reviewer_role: "Attorney", done_when: "The consultation is booked.", saved_in: "Filevine" });
const F = (id: string, severity: string, title: string, question: string, more: Record<string, unknown> = {}): any => ({ id, criterion: "roles", section: "document", quote: "", absent: true, severity, title, impact: "", question, recommendation: "", ...more });

Deno.test("leftovers: every placeholder with its place, the same words once, and a finding that quotes one", () => {
  const p = buildPacket(normalizeDoc(DOC()), "", {});
  const left = leftoversIn(p);
  assertEquals(left.map((l) => [l.id, l.text, l.section, l.label]), [["l1", "Add where this lives", "trigger", "Trigger"], ["l2", "what happens after the second unanswered call", "step-2", "Step 2"],
    ["l3", "what the Filevine note should say", "step-3", "Step 3"], ["l4", "Attorney to verify: the notice period under the statute", "decisions", "Decision points and escalation"]],
    "a step, a section and a decision; the words that stand twice are counted once, at the first place");
  assertEquals([left[1].raw, left[3].verify, left[0].verify], [SECOND_CALL, true, false]);
  assert(hasLeftover("Call the lead. " + SECOND_CALL) && hasLeftover("x [Fill in the name] y") && hasLeftover("[Insert the link]") && hasLeftover("[Check this]") && hasLeftover("[ATTORNEY TO VERIFY: the period]"));
  assert(!hasLeftover("Call the lead [twice].") && !hasLeftover("") && !hasLeftover(null) && !hasLeftover("To confirm: nothing in brackets"));
  // The test is asked twice in a row on purpose: a regular expression that remembers its place would miss the second
  assert(hasLeftover(SECOND_CALL) && hasLeftover(SECOND_CALL));
  assertEquals(leftoversIn(buildPacket(normalizeDoc({ ...DOC(), trigger: "A form arrives.", steps: DOC().steps.map((s: any) => ({ ...s, text: s.text.split(" [")[0] })), decisions: [] }), "", {})), []);
});

Deno.test("the plan: who it is for first, then the chat's leftovers, then the findings by how much they matter; no suggestion for a legal rule", () => {
  const b = normalizeDoc(DOC()), packet = buildPacket(b, "", {});
  const findings = [F("f1", "blocking", "The second unanswered call is open", "What happens then?", { section: "step-2", quote: SECOND_CALL, absent: false }), F("f2", "blocking", "No way to reach the attorney", "How does the receptionist reach the attorney?", { section: "roles" }),
    F("f3", "important", "Calendar access not stated", "Who gives access to the calendar?"), F("f4", "important", "Court rule for the notice is not named", "Which court rule sets the notice period?"),
    F("f5", "important", "After hours forms", "What happens to a form that arrives after hours?"), F("f6", "verify", "Confirm the retention period", "How long are intake notes kept?"), F("f7", "improvement", "Finished state could be clearer", "How can anyone tell the intake is finished?", { section: "done_when" })];
  const plan = planPoints({ packet, audience: "", leftovers: leftoversIn(packet), findings, dismissed: ["f5"], max: 12 });
  assertEquals(plan.points.map((x) => [x.id, x.source, x.group]), [["aud", "audience", "needed"], ["l1", "leftover", "chat"], ["l2", "leftover", "chat"], ["l3", "leftover", "chat"], ["l4", "leftover", "chat"],
    ["f2", "finding", "needed"], ["f3", "finding", "worth"], ["f4", "finding", "worth"], ["f6", "finding", "worth"], ["f7", "finding", "optional"]], "the finding that quotes a placeholder and the one set aside are not asked again");
  assertEquals([plan.more, plan.points[0].question, plan.points[0].choices, plan.points[5].section_label, plan.points[9].section_label, plan.points[2].question, plan.points[1].question],
    [0, AUDIENCE_QUESTION, AUDIENCES.filter((a) => a), "Roles", "Done when", "What happens after the second unanswered call?", "This is still open in the document: Add where this lives. What should it say?"]);
  assertEquals(Object.keys(forPage(plan.points[1])).sort(), ["choices", "group", "id", "question", "ref", "section", "section_label", "source", "suggest", "title"], "the page gets the named fields and nothing else");
  // With the audience known there is no such point, and the cut leaves the rest counted
  const cut = planPoints({ packet, audience: "Paralegal", leftovers: leftoversIn(packet), findings, dismissed: [], max: 3 });
  assertEquals([cut.points.map((x) => x.id), cut.more], [["l1", "l2", "l3"], 7]);
  assertEquals(planPoints({ packet, audience: "Paralegal", leftovers: [], findings: [], dismissed: [], max: 12 }), { points: [], more: 0 });
  // Dela AI's wording: a suggestion for every point, even the ones that must not get one
  const sent = { points: plan.points.map((x) => ({ id: x.id, question: "Asked plainly about " + x.id + "?", choices: ["One", "Two", "two", "Three", "Four", "Five"], suggest: x.id === "f3" ? "The filing deadline is 30 days." : x.id === "f7" ? "This follows the ethics rule on file retention." : "The usual answer for " + x.id + "." })) };
  assert(planUsable(sent, plan.points) && !planUsable({ points: "x" } as any, plan.points) && !planUsable(null, plan.points) && !planUsable({ points: [{ id: "zz", question: "x?" }] }, plan.points));
  const out = withSuggestions(plan.points, { ...sent, points: [...sent.points, { id: "made-up", question: "x?", suggest: "x" }] });
  assertEquals(out.map((x) => [x.id, x.suggest]), [["aud", ""], ["l1", "The usual answer for l1."], ["l2", "The usual answer for l2."], ["l3", "The usual answer for l3."], ["l4", ""], ["f2", "The usual answer for f2."], ["f3", ""], ["f4", ""], ["f6", ""], ["f7", ""]],
    "none for the attorney to verify, a statute, a court rule, a verify finding, a deadline or an ethics rule, and none for a point that was not asked");
  assertEquals([out.length, out[1].choices, out[0].choices.length, out[1].question, out[0].question], [10, ["One", "Two", "Three", "Four"], AUDIENCES.length - 1, "Asked plainly about l1?", AUDIENCE_QUESTION]);
  assert(namesLegalRule("the statute of limitations") && namesLegalRule("Rule 4 service") && namesLegalRule("an ethics opinion") && namesLegalRule("the deadline") && namesLegalRule("under § 12") && !namesLegalRule("Who gives access to the calendar?", "Call within one business day"));
});

Deno.test("the member's answers: read safely, written as their message, and told to Dela AI with the place each belongs", () => {
  const raw = { audience: "Paralegal", answers: [{ id: "l2", source: "leftover", ref: "l2", title: "x", question: "What happens after the second unanswered call?", answer: "  Send the closing email\nand close the inquiry. ", how: "said" },
    { id: "l1", source: "leftover", ref: "l1", title: "Add where this lives", question: "Where does the form live?", answer: "ignored", how: "na" }, { id: "f2", source: "finding", ref: "f2", title: "No way to reach the attorney", question: "How do you reach the attorney?", answer: "Text the attorney's cell.", how: "suggested" },
    { id: "x1", source: "finding", ref: "f9", question: "Empty?", answer: "   ", how: "said" }, { id: "x2", source: "finding", ref: "f9", question: "Later?", answer: "x", how: "later" }, { id: "x3", source: "elsewhere", ref: "f9", question: "q", answer: "x", how: "said" }, "junk", null] };
  const f = readFinish(raw, 12)!;
  assertEquals([f.audience, f.answers.map((a) => [a.id, a.how, a.answer])], ["Paralegal", [["l2", "said", "Send the closing email and close the inquiry."], ["l1", "na", ""], ["f2", "suggested", "Text the attorney's cell."]]], "an empty answer, \"later\" and an unknown source are left out");
  assertEquals(readFinish(raw, 2)!.answers.length, 2, "at most the setting");
  assertEquals([readFinish({ answers: [] }, 12), readFinish(null, 12), readFinish("x", 12), readFinish({ audience: "The King" }, 12), readFinish({ answers: [{ id: "a", source: "leftover", how: "said", answer: "" }] }, 12)], [null, null, null, null, null]);
  assertEquals(readFinish({ answers: [{ id: "aud", source: "audience", ref: "", answer: "Intake specialist", how: "said" }] }, 12), { answers: [], audience: "Intake specialist" }, "the answer to \"Who will follow this document?\" is the audience");
  assertEquals(finishMessage(f), "My answers to what is left:\n- Written for: Paralegal\n- What happens after the second unanswered call? Send the closing email and close the inquiry.\n- Where does the form live? Does not apply.\n- How do you reach the attorney? Text the attorney's cell.");
  const p = buildPacket(normalizeDoc(DOC()), "", {});
  const lines = finishLines(f, leftoversIn(p), [F("f2", "blocking", "No way to reach the attorney", "How?", { section: "roles" })], p);
  assert(lines.startsWith("This is the finishing pass.") && lines.includes("1. In Step 2, the placeholder " + SECOND_CALL + ".") && lines.includes("2. In Trigger, the placeholder [Add where this lives].") && lines.includes("The member's answer: does not apply")
    && lines.includes("3. In Roles, the review's finding \"No way to reach the attorney\"") && lines.includes("never leave the placeholder beside the answer") && lines.includes("Add no new step unless an answer describes one"), lines);
});

Deno.test("who the document is written for travels with the draft as one more part, and only the code can put it there", () => {
  const b = normalizeDoc(DOC());
  const O = { said: "", allowAdd: true, allowSplit: false, forceProposed: false, loose: true, maxParts: 12 };
  // Dela AI cannot write it: "audience" is no section of the document
  assertEquals(buildDraft(b, null, { section: "audience", values: { audience: "Paralegal" } }, O), { ok: false, why: "no_part" });
  const one = buildDraft(b, null, { step_id: "st2", step: { text: "Call the lead. After the second unanswered call, send the closing email." } }, O);
  assert(one.ok);
  const two = withAudience(b, one, "Paralegal")!;
  assert(two.ok && isMulti(two.patch) && two.patch.parts.length === 2, JSON.stringify(two));
  assertEquals([two.patch.parts[1], two.label.endsWith("; Written for")], [{ target: { kind: "section", section: "audience" }, action: "add_section", fields: ["audience"], values: { audience: "Paralegal" } }, true]);
  assertEquals(withAudience(b, one, ""), one, "no choice: the draft is as Dela AI wrote it");
  const alone = withAudience(b, { ok: false, why: "no_change" }, "Paralegal")!;
  assert(alone.ok && !isMulti(alone.patch) && alone.label === "Written for", "the choice alone is a draft too");
  const many = buildDraft(b, null, { parts: Array.from({ length: 6 }, (_, i) => (i < 4 ? { step_id: "st" + (i + 1), step: { text: "Step " + (i + 1) + " reworded." } } : i === 4 ? { section: "trigger", values: { trigger: "A form arrives." } } : { section: "done_when", values: { done_when: "Booked and noted." } })) }, O);
  assert(many.ok && isMulti(many.patch) && many.patch.parts.length === 6, "a finishing pass may change more parts than an ordinary draft");
  assert((buildDraft(b, null, { parts: [{ step_id: "st1", step: { text: "a." } }, { step_id: "st2", step: { text: "b." } }, { step_id: "st3", step: { text: "c." } }] }, { ...O, maxParts: 2 }) as any).patch.parts.length === 2, "and never more than its setting");
  if (!needsAudience("adding and undoing the audience part on a document")) return;
  const next = applyPatch(b, two.patch)!;
  assertEquals([docAudience(next), next.steps[1].text], ["Paralegal", "Call the lead. After the second unanswered call, send the closing email."]);
  const back = undoPatch(next, two.patch, { before: two.before as any, after: partAfter(next, two.patch) as any });
  assert(back.ok && sameDoc({ ...back.next, audience: "" }, { ...b, audience: "" }) && docAudience(back.next) === "", "one undo takes both back");
  assertEquals(withAudience(next, null, "Paralegal"), null, "the value the document already has adds nothing");
});

// ---------- Through the api and the database ----------
const LAWFECTA = "sk-lawfecta" + "G".repeat(40); // rules-ok: a made-up test key
type Sent = { system: string; user: string };
const guideSent: Sent[] = [], planSent: Sent[] = [];
const script: Array<unknown> = [];
let draftAnswer: Record<string, unknown> = {};
let planMode: "ok" | "down" = "ok";
// What the reviewer stand-in finds: the test sets the list; every criterion is "partial" unless reviewAll says otherwise
let reviewFindings: Array<Record<string, unknown>> = [], reviewAll = "partial";
const reviewerSent: string[] = [];
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
    let out: unknown = {};
    if (system.includes("You prepare the finishing pass.")) {
      planSent.push({ system, user });
      if (planMode === "down") return Response.json({ error: { code: "server_error", message: "down" } }, { status: 500 });
      // A suggestion for EVERY point, also where none is allowed: the api must take those out
      const pts = JSON.parse(user.split("The open points:\n")[1]) as Array<Record<string, any>>;
      out = { points: pts.map((x) => ({ id: x.id, question: "In plain words, " + x.id + "?", choices: ["Yes", "No", "It depends", "Ask the attorney", "A fifth one"],
        suggest: x.id === "f3" ? "The filing deadline is 30 days." : x.id === "f7" ? "This follows the ethics rule on file retention." : "The usual answer for " + x.id + "." })) };
    } else if (system.includes("in a chat beside the document")) {
      guideSent.push({ system, user });
      out = script.length ? script.shift() : { kind: "answer", reply: "Nothing was lined up for this call." };
    } else if (system.includes('independent "Can someone new follow this?" reviewer')) {
      reviewerSent.push(user);
      out = { summary: "Read from the page.", criteria: ["outcome", "trigger", "roles", "sequence", "exceptions", "timing", "quality", "resources"].map((k) => ({ key: k, assessment: reviewAll, reason: "Read from the page.", section: "document" })), findings: reviewFindings };
    } else if (system.includes("document assistant inside Lawfecta, writing one")) out = draftAnswer;
    else if (body.response_format && system.includes("legal operations tool")) out = { client_info: false, kinds: [] };
    return Response.json({ model: body.model, choices: [{ message: { content: typeof out === "string" ? out : JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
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
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `c2dfin${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, 'attorney', $2, 'staff_grant')", [id, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, 'attorney', 1, now() + interval '1 hour')", [await sessionHash(token), id]);
  return { token, id, bd };
}
const get = async (who: M, id: string) => (await call("GET", "/playbooks/get?id=" + id, who.token)).body;
async function save(who: M, id: string, change: (b: any) => void) {
  const cur = await get(who, id);
  const body = JSON.parse(JSON.stringify(cur.body));
  change(body);
  const r = (await call("POST", "/playbooks/save", who.token, { id, base_version: cur.playbook.version, body, note: "" })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  return r;
}
// A document with exactly these words: written by the writer stand-in, then saved as given
async function make(who: M, org: string, rid: string, change: (b: any) => void = () => {}): Promise<string> {
  const d = DOC();
  draftAnswer = { document: { type: "sop", title: d.title, lifecycle: "INT", owner_role: "Receptionist", roles: d.roles, purpose: d.purpose, scope: d.scope, trigger: "A website form arrives.", before_you_start: d.before_you_start, timing: d.timing,
    quality_check: d.quality_check, done_when: d.done_when, saved_in: d.saved_in, decisions: [], steps: d.steps.map((s: any) => ({ text: s.text.split(" [")[0], role: s.role, raci: s.raci })) }, questions: [], notices: [] };
  const r = (await call("POST", "/documents/draft", who.token, { org_id: org, type: "sop", request_id: rid, answers: { name: d.title, trigger: "A form arrives", done: "Booked", roles: d.roles, systems: ["Filevine"], timing: "1 day", attorney_steps: "none", problems: "none" } })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  await save(who, r.id, (b) => { b.trigger = d.trigger; b.triggers = [{ kind: "event", text: d.trigger }]; b.steps.forEach((s: any, i: number) => { s.text = d.steps[i].text; }); b.decisions = d.decisions; change(b); });
  return r.id;
}
const stored = async (id: string) => { const r = await one("select v.body, p.current_version v from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = $1", [id]); return { body: r.body as DocBody, v: r.v as number }; };
const used = async (who: M) => (await one("select coalesce(sum(used),0)::int u from quota_usage where person_id = $1 and feature_key = 'ai.runs'", [who.id])).u as number;
let rq = 0;
const chat = async (who: M, id: string, body: Record<string, unknown>) => (await call("POST", "/playbooks/chat", who.token, { id, request_id: "cf" + BD + "-" + ++rq, ...body })).body;
const review = async (who: M, id: string, more: Record<string, unknown> = {}) => (await call("POST", "/documents/review", who.token, { id, request_id: "cr" + BD + "-" + ++rq, ...more })).body;
const plan = async (who: M, id: string, request?: string) => (await call("POST", "/documents/finish/plan", who.token, { id, request_id: request ?? "cp" + BD + "-" + ++rq })).body;
const setting = (key: string, value: unknown) => pool.query("update settings set value = $2::jsonb where key = $1", [key, JSON.stringify(value)]);
const switchTo = (key: string, state: string) => pool.query("update feature_switches set state = $2 where key = $1", [key, state]);

let att: M, mate: M, viewer: M, other: M;
let org = "", D = "", PLAY = 0, CHAT = 0;
const SWITCHES = ["document_standard", "playbook_library", "ai_generation", "profiles", "document_editor_v2", "guided_document_chat", "client_details_allowed", "independent_review", "independent_review_score", "chat_to_draft"];
const SETTINGS = ["documents.chat.finish_max_parts", "documents.chat.quick_answers_max", "documents.chat.max_parts"];
const was: { switches: Array<{ key: string; state: string }>; settings: Array<{ key: string; value: unknown }>; madeSwitch: boolean; madeSettings: string[] } = { switches: [], settings: [], madeSwitch: false, madeSettings: [] };
const FINDINGS = () => [
  { criterion: "exceptions", section: "step-2", quote: SECOND_CALL, absent: false, severity: "blocking", title: "The second unanswered call is open", impact: "The receptionist cannot go on.", question: "What happens after the second unanswered call?", recommendation: "Say what happens." },
  { criterion: "roles", section: "roles", quote: "", absent: true, severity: "blocking", title: "No way to reach the attorney", impact: "The receptionist is stuck.", question: "How does the receptionist reach the attorney?", recommendation: "Say how." },
  { criterion: "resources", section: "before_you_start", quote: "", absent: true, severity: "important", title: "Calendar access not stated", impact: "The call cannot be booked.", question: "Who gives access to the calendar?", recommendation: "Name who." },
  { criterion: "timing", section: "document", quote: "", absent: true, severity: "important", title: "Court rule for the notice is not named", impact: "x", question: "Which court rule sets the notice period?", recommendation: "Name it." },
  { criterion: "trigger", section: "trigger", quote: "", absent: true, severity: "important", title: "After hours forms", impact: "x", question: "What happens to a form that arrives after hours?", recommendation: "Say it." },
  { criterion: "quality", section: "document", quote: "", absent: true, severity: "verify", title: "Confirm the retention period", impact: "x", question: "How long are intake notes kept?", recommendation: "Confirm it." },
  { criterion: "outcome", section: "done_when", quote: "", absent: true, severity: "improvement", title: "Finished state could be clearer", impact: "x", question: "How can anyone tell the intake is finished?", recommendation: "Say it." }];

Deno.test("setup", async () => {
  was.switches = (await pool.query("select key, state from feature_switches where key = any($1::text[])", [SWITCHES])).rows;
  was.settings = (await pool.query("select key, value from settings where key = any($1::text[])", [SETTINGS])).rows;
  // Migration 0720 makes the switch and its settings. Until it is merged in, this run adds them and removes them again.
  was.madeSwitch = !was.switches.some((x) => x.key === "chat_to_draft");
  if (was.madeSwitch) await pool.query("insert into feature_switches (key, label, gate) values ('chat_to_draft', 'From the Dela AI chat to a finished draft (step 142), added by a test', 'test')");
  for (const [k, v] of [["documents.chat.finish_max_parts", 12], ["documents.chat.quick_answers_max", 5]] as Array<[string, number]>) {
    if (was.settings.some((x) => x.key === k)) continue;
    await pool.query("insert into settings (key, value, label) values ($1, $2::jsonb, 'added by a test')", [k, JSON.stringify(v)]);
    was.madeSettings.push(k);
  }
  await setting("documents.chat.finish_max_parts", 12);
  await pool.query("update feature_switches set state = 'everyone' where key in ('document_standard', 'playbook_library', 'ai_generation', 'profiles', 'document_editor_v2', 'guided_document_chat', 'independent_review', 'independent_review_score')");
  await pool.query("update feature_switches set state = 'off' where key in ('chat_to_draft', 'client_details_allowed')");
  att = await member(1, "att_pro", "Ada Owner"); mate = await member(2, "att_pro", "Maria Lopez"); viewer = await member(3, "att_free", "Vic Viewer"); other = await member(4, "att_pro", "Otto Other");
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member'), ($1, $3, 'member') on conflict do nothing", [org, mate.id, viewer.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $4), ($1, $3, 'viewer', $4)", [org, mate.id, viewer.id, att.id]);
  assertEquals((await call("POST", "/documents/firm", att.token, { size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Filevine"] },
    roles: [{ name: "Attorney", kind: "attorney", person_id: att.id }, { name: "Receptionist", kind: "staff" }] })).body.ok, true);
  D = await make(att, org, "c2dfin-d-" + BD);
  const s = await stored(D);
  assertEquals([s.body.steps[1].text, s.body.decisions.length, s.body.trigger], ["Call the lead. " + SECOND_CALL, 2, DOC().trigger], "the document holds the placeholders as written");
  PLAY = Number((await one("select value from settings where key = 'ai.credits.playbook'")).value);
  CHAT = Number((await one("select value from settings where key = 'ai.credits.chat'")).value);
  assert(PLAY > 0 && CHAT > 0);
  // The first review, of version 2 (the save above), with a score: every area in part
  reviewFindings = FINDINGS();
  const r = await review(att, D);
  assertEquals([r.ok, r.review.latest.findings.length, typeof r.review.latest.score], [true, 7, "number"], JSON.stringify(r).slice(0, 400));
  assertEquals(r.review.latest.findings.map((f: any) => [f.id, f.severity]), [["f1", "blocking"], ["f2", "blocking"], ["f3", "important"], ["f4", "important"], ["f5", "important"], ["f6", "verify"], ["f7", "improvement"]]);
});

Deno.test("with the switch off nothing of step 142 is there: no c2d, no leftover flag, no plan, and \"finish\" in the chat is not read", async () => {
  const cur = await get(att, D);
  assertEquals(["c2d" in cur.review, cur.review.latest.findings.some((f: any) => "leftover" in f)], [false, false]);
  const sentBefore = reviewerSent.length;
  const again = (await call("POST", "/documents/review", att.token, { id: D, request_id: cur.review.latest.request_id })).body;
  assertEquals([again.ok, "c2d" in again.review, again.review.latest.findings.some((f: any) => "leftover" in f), reviewerSent.length], [true, false, false, sentBefore]);
  assertEquals(await plan(att, D), { ok: false, reason: "feature_off" });
  assertEquals(planSent.length, 0);
  // "finish" beside a message: an ordinary message of the guiding chat
  const u = await used(att);
  script.push({ kind: "answer", reply: "The receptionist calls the lead." });
  const fin = { answers: [{ id: "l2", source: "leftover", ref: "l2", title: "x", question: "What happens after the second unanswered call?", answer: "Send the closing email.", how: "said" }], audience: "Paralegal" };
  const r = await chat(att, D, { message: "Who calls the lead?", focus: { kind: "document" }, finish: fin });
  assertEquals([r.ok, r.kind, r.reply, r.draft], [true, "answer", "The receptionist calls the lead.", null], JSON.stringify(r).slice(0, 300));
  assert(!guideSent.at(-1)!.user.includes("This is the finishing pass.") && guideSent.at(-1)!.user.endsWith("The member says:\nWho calls the lead?"), "Dela AI is sent the message and nothing of the answers");
  // "finish" alone: a message is still needed, as before
  const n = guideSent.length;
  assertEquals((await call("POST", "/playbooks/chat", att.token, { id: D, request_id: "c2doff-" + BD, focus: { kind: "document" }, finish: fin })).status, 400);
  assertEquals([guideSent.length, await used(att) >= u], [n, true]);
});

Deno.test("review.c2d: what was written, what is left from the chat, the flag on a finding, and the earlier score", async () => {
  await switchTo("chat_to_draft", "everyone");
  let cur = await get(att, D);
  assertEquals(cur.review.c2d, { on: true, from_chat: false, facts: { steps: 4, decisions: 2, answers: null }, before: null, leftovers: [
    { id: "l1", text: "Add where this lives", section: "trigger", label: "Trigger" }, { id: "l2", text: "what happens after the second unanswered call", section: "step-2", label: "Step 2" },
    { id: "l3", text: "what the Filevine note should say", section: "step-3", label: "Step 3" }, { id: "l4", text: "Attorney to verify: the notice period under the statute", section: "decisions", label: "Decision points and escalation" }] });
  assertEquals(cur.review.latest.findings.map((f: any) => f.leftover), [true, false, false, false, false, false, false], "only the finding that quotes a placeholder");
  assertEquals(cur.review.latest.stale, false);
  // Made from a chat: its owner sees how many messages they wrote, a colleague does not
  const chatId = (await one("insert into ai_chats (person_id, side, title) values ($1, 'attorney', 'Website form intake') returning id", [att.id])).id;
  for (const [role, text] of [["user", "We get website forms."], ["assistant", "Who calls?"], ["user", "Smith.ai."], ["assistant", "When?"], ["user", "Within a day."]])
    await pool.query("insert into ai_messages (chat_id, role, content, request_id) values ($1, $2, $3, $4)", [chatId, role, text, crypto.randomUUID()]);
  await pool.query("update playbooks set from_chat = $2 where id = $1", [D, chatId]);
  assertEquals([(await get(att, D)).review.c2d.from_chat, (await get(att, D)).review.c2d.facts], [true, { steps: 4, decisions: 2, answers: 3 }]);
  assertEquals([(await get(mate, D)).review.c2d.from_chat, (await get(mate, D)).review.c2d.facts.answers], [true, null], "the chat is its owner's alone");
  assertEquals((await get(viewer, D)).review.c2d.leftovers.length, 4, "someone who only reads sees what is left too");
  // The answer of a review run carries the same
  const first = cur.review.latest;
  const same = (await call("POST", "/documents/review", att.token, { id: D, request_id: first.request_id })).body;
  assertEquals([same.review.c2d.leftovers.length, same.review.latest.findings[0].leftover, same.review.c2d.before], [4, true, null]);
});

Deno.test("POST /documents/finish/plan: the points in order, Dela AI's wording, no suggestion for a legal rule, the cut, and who may ask", async () => {
  const first = (await get(att, D)).review.latest;
  assertEquals((await call("POST", "/documents/review/dismiss", att.token, { id: D, review_id: first.id, finding: "f5", reason: "We never take forms after hours" })).body.ok, true);
  const u = await used(att), n = planSent.length;
  const r = await plan(att, D, "plan-1-" + BD);
  assertEquals([r.ok, r.more, r.suggestions, r.source], [true, 0, true, "lawfecta"], JSON.stringify(r).slice(0, 400));
  assertEquals(r.points.map((x: any) => [x.id, x.source, x.group, x.ref]), [["aud", "audience", "needed", ""], ["l1", "leftover", "chat", "l1"], ["l2", "leftover", "chat", "l2"], ["l3", "leftover", "chat", "l3"], ["l4", "leftover", "chat", "l4"],
    ["f2", "finding", "needed", "f2"], ["f3", "finding", "worth", "f3"], ["f4", "finding", "worth", "f4"], ["f6", "finding", "worth", "f6"], ["f7", "finding", "optional", "f7"]], "who it is for, the chat's leftovers, then the findings; the one set aside and the one that quotes a placeholder are left out");
  assertEquals(r.points.map((x: any) => x.suggest), ["", "The usual answer for l1.", "The usual answer for l2.", "The usual answer for l3.", "", "The usual answer for f2.", "", "", "", ""],
    "no suggestion on the audience, on what the attorney must verify, a court rule, a verify finding, a deadline or an ethics rule, even though Dela AI sent one for each");
  assertEquals([r.points[0].question, r.points[0].choices, r.points[1].question, r.points[1].choices, r.points[2].section, r.points[2].section_label, r.points[5].title, r.points[5].section_label],
    [AUDIENCE_QUESTION, AUDIENCES.filter((a) => a), "In plain words, l1?", ["Yes", "No", "It depends", "Ask the attorney"], "step-2", "Step 2", "No way to reach the attorney", "Roles"]);
  assertEquals(Object.keys(r.points[3]).sort(), ["choices", "group", "id", "question", "ref", "section", "section_label", "source", "suggest", "title"]);
  assertEquals([planSent.length - n, await used(att) - u], [1, CHAT], "one request to Dela AI, counted as one chat answer");
  assert(planSent.at(-1)!.system.startsWith("You prepare the finishing pass.") && planSent.at(-1)!.user.includes("\"no_suggestion\":true") && !planSent.at(-1)!.user.includes("\"id\":\"aud\""), "the audience point is not sent to Dela AI");
  // The same request again: the plan it got, no second request, nothing counted twice
  const twice = await plan(att, D, "plan-1-" + BD);
  assertEquals([twice.duplicate, twice.points, planSent.length - n, await used(att) - u], [true, r.points, 1, CHAT]);
  // The cut at the setting
  await setting("documents.chat.finish_max_parts", 3);
  const short = await plan(att, D);
  assertEquals([short.points.map((x: any) => x.id), short.more], [["aud", "l1", "l2"], 7]);
  await setting("documents.chat.finish_max_parts", 12);
  // Dela AI fails: the points still come, with the reviewer's own questions, and nothing is counted
  planMode = "down";
  const u2 = await used(att);
  const plain = await plan(att, D, "plan-down-" + BD);
  assertEquals([plain.ok, plain.suggestions, plain.points.length, plain.points.every((x: any) => x.suggest === ""), plain.points[5].question, plain.points[2].question, await used(att) - u2],
    [true, false, 10, true, "How does the receptionist reach the attorney?", "What happens after the second unanswered call?", 0], JSON.stringify(plain).slice(0, 300));
  planMode = "ok";
  assertEquals((await plan(att, D, "plan-down-" + BD)).suggestions, true, "a plan without suggestions is not kept, so the same request can get them once Dela AI answers");
  // Who may ask: an editor yes; someone who only reads, someone outside the firm and a document in the trash no
  assertEquals((await plan(mate, D)).ok, true);
  assertEquals(await plan(viewer, D), { ok: false, reason: "not_allowed" });
  assertEquals((await plan(other, D)).ok, false);
  assertEquals((await call("POST", "/documents/finish/plan", att.token, { id: D })).body, { ok: false, reason: "bad_request" });
  const st = (await one("select status from playbooks where id = $1", [D])).status;
  await pool.query("update playbooks set status = 'trash', status_before_trash = $2 where id = $1", [D, st]);
  const no = await plan(att, D);
  assertEquals([no.ok, no.reason, no.status], [false, "not_allowed", "trash"]);
  await pool.query("update playbooks set status = $2, status_before_trash = null where id = $1", [D, st]);
});

Deno.test("a missing setting turns the plan and the finishing pass off", async () => {
  await pool.query("update settings set key = 'documents.chat.finish_max_parts.gone' where key = 'documents.chat.finish_max_parts'");
  try {
    assertEquals(await plan(att, D), { ok: false, reason: "feature_off" });
    const n = guideSent.length;
    assertEquals((await call("POST", "/playbooks/chat", att.token, { id: D, request_id: "c2dgone-" + BD, focus: { kind: "document" }, finish: { answers: [{ id: "l2", source: "leftover", ref: "l2", question: "q?", answer: "a", how: "said" }] } })).status, 400, "\"finish\" is not read: a message is needed");
    assertEquals(guideSent.length, n);
    assertEquals((await get(att, D)).review.c2d.on, true, "the card's lines do not depend on that setting");
  } finally { await pool.query("update settings set key = 'documents.chat.finish_max_parts' where key = 'documents.chat.finish_max_parts.gone'"); }
});

let finDraft = "", finUndo = "";
Deno.test("POST /playbooks/chat with finish: the member's message is written from the answers, one draft with as many parts as its setting, one action, once", async () => {
  const before = await stored(D);
  const step = before.body.steps.map((s) => s.id);
  const fin = { audience: "Paralegal", answers: [
    { id: "l2", source: "leftover", ref: "l2", title: "what happens after the second unanswered call", question: "What happens after the second unanswered call?", answer: "Send the closing email and close the inquiry.", how: "said" },
    { id: "l1", source: "leftover", ref: "l1", title: "Add where this lives", question: "Where does the form live?", answer: "", how: "na" },
    { id: "l3", source: "leftover", ref: "l3", title: "what the Filevine note should say", question: "What should the Filevine note say?", answer: "The date, who called and what was booked.", how: "suggested" },
    { id: "f2", source: "finding", ref: "f2", title: "No way to reach the attorney", question: "How does the receptionist reach the attorney?", answer: "By text to the attorney's cell.", how: "said" },
    { id: "f7", source: "finding", ref: "f7", title: "Finished state could be clearer", question: "How can anyone tell the intake is finished?", answer: "", how: "later" }] };
  // Six parts: more than documents.chat.max_parts (4) allows an ordinary draft
  const parts = () => [{ step_id: step[0], action: "replace", step: { text: "Open the new form in Filevine, under Intake." } },
    { step_id: step[1], action: "replace", step: { text: "Call the lead. After the second unanswered call, send the closing email and close the inquiry.", basis: "said" } },
    { step_id: step[2], action: "replace", step: { text: "Write the note in Filevine: the date, who called and what was booked.", basis: "said" } },
    { section: "trigger", values: { trigger: "A website form arrives in Filevine. No other place applies." } },
    { section: "decisions", values: { decisions: [{ if: "the lead does not answer", then: "Call again. After the second unanswered call, send the closing email and close the inquiry.", attorney_decides: false, escalate_to: "" }, before.body.decisions[1]] } },
    { section: "before_you_start", values: { before_you_start: ["Access to Filevine", "The attorney's cell number, to reach the attorney by text"] } }];
  assertEquals(Number((await one("select value from settings where key = 'documents.chat.max_parts'")).value), 4);
  script.push({ kind: "draft", reply: "I suggest writing your answers into six parts.", draft: { parts: parts(), note: "Your answers to what was left" } });
  const u = await used(att), n = guideSent.length;
  const r = await chat(att, D, { focus: { kind: "document" }, finish: fin, request_id: "fin-1-" + BD });
  assertEquals([r.ok, r.guided, r.kind, r.draft?.action, r.draft?.parts?.length, r.free, r.focus.kind], [true, true, "draft", "multi", 7, false, "document"], JSON.stringify(r).slice(0, 600));
  assertEquals([r.draft.parts[6].target, r.draft.parts[6].after], [{ kind: "section", section: "audience", label: "Written for" }, { audience: "Paralegal" }], "who it is written for is one more part of the same draft");
  assertEquals([guideSent.length - n, await used(att) - u], [1, PLAY], "one request to Dela AI, counted exactly as one draft in the chat");
  const told = guideSent.at(-1)!.user;
  assert(told.includes("This is the finishing pass.") && told.includes("Write the draft now") && told.includes("1. In Step 2, the placeholder " + SECOND_CALL) && told.includes("2. In Trigger, the placeholder [Add where this lives]. Asked: Where does the form live? The member's answer: does not apply")
    && told.includes("4. In Roles, the review's finding \"No way to reach the attorney\"") && !told.includes("How can anyone tell the intake is finished?"), told.slice(-1500));
  const msg = (await one("select m.content, m.meta from document_chat_messages m join document_chats c on c.id = m.chat_id where c.playbook_id = $1 and c.person_id = $2 and m.role = 'user' order by m.id desc limit 1", [D, att.id]));
  assertEquals([msg.content, msg.meta.finish], ["My answers to what is left:\n- Written for: Paralegal\n- What happens after the second unanswered call? Send the closing email and close the inquiry.\n- Where does the form live? Does not apply.\n"
    + "- What should the Filevine note say? The date, who called and what was booked.\n- How does the receptionist reach the attorney? By text to the attorney's cell.", true], "the chat keeps the member's answers as their message");
  assertEquals((await stored(D)).v, before.v, "nothing is in the document until the member adds the draft");
  // The same request again (a second click): the same draft, no second request, nothing counted twice
  const twice = await chat(att, D, { focus: { kind: "document" }, finish: fin, request_id: "fin-1-" + BD });
  assertEquals([twice.duplicate, twice.draft.id, guideSent.length - n, await used(att) - u], [true, r.draft.id, 1, PLAY]);
  finDraft = r.draft.id;

  // Never more parts than the setting
  await setting("documents.chat.finish_max_parts", 2);
  script.push({ kind: "draft", reply: "I suggest six parts.", draft: { parts: parts() } });
  const capped = await chat(att, D, { focus: { kind: "document" }, finish: { answers: fin.answers } });
  assertEquals([capped.kind, capped.draft.parts.length], ["draft", 2], JSON.stringify(capped).slice(0, 300));
  assert(guideSent.at(-1)!.user.includes("2. In Trigger") && !guideSent.at(-1)!.user.includes("3. In Step 3"), "and never more answers than the setting");
  await setting("documents.chat.finish_max_parts", 12);

  // Only "Who will follow this document?" was answered: the draft is the member's own choice, made without Dela AI
  const u3 = await used(att), n3 = guideSent.length;
  const only = await chat(att, D, { focus: { kind: "document" }, finish: { answers: [{ id: "aud", source: "audience", ref: "", title: "Written for", question: AUDIENCE_QUESTION, answer: "Intake specialist", how: "said" }] } });
  assertEquals([only.kind, only.draft?.action, only.draft?.after, only.free, only.source, guideSent.length - n3, await used(att) - u3], ["draft", "add_section", { audience: "Intake specialist" }, true, "none", 0, 0], JSON.stringify(only).slice(0, 400));

  // Refusals: nothing usable, sensitive data, someone who only reads
  assertEquals((await chat(att, D, { focus: { kind: "document" }, finish: { answers: [{ id: "l1", source: "leftover", ref: "l1", question: "q?", answer: "x", how: "later" }] } })).reason, "bad_request");
  const ssn = await chat(att, D, { focus: { kind: "document" }, finish: { answers: [{ id: "l1", source: "leftover", ref: "l1", question: "Where does it live?", answer: "Under the client's SSN 123-45-6789", how: "said" }] } });
  assertEquals([ssn.ok, guideSent.length - n3], [false, 0], "an answer goes through the same check as a typed message: " + JSON.stringify(ssn).slice(0, 200));
  assertEquals((await chat(viewer, D, { focus: { kind: "document" }, finish: { answers: fin.answers } })).reason, "not_allowed");
});

Deno.test("the draft of a finishing pass is added as ONE version and taken back by ONE undo, the audience with it; then the review is of other words", async () => {
  const before = await stored(D);
  const ok = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: finDraft })).body;
  assertEquals([ok.ok, ok.version], [true, before.v + 1], JSON.stringify(ok).slice(0, 400));
  finUndo = ok.undo_token;
  const after = await stored(D);
  assertEquals([after.body.steps[1].text, after.body.steps[2].text, after.body.trigger.includes("["), after.body.steps[3].text], ["Call the lead. After the second unanswered call, send the closing email and close the inquiry.", "Write the note in Filevine: the date, who called and what was booked.", false, before.body.steps[3].text]);
  let cur = await get(att, D);
  assertEquals(cur.review.c2d.leftovers.map((l: any) => l.text), ["Attorney to verify: the notice period under the statute"], "one answer is left");
  assertEquals([cur.review.latest.stale, cur.review.c2d.before], [true, null], "the review is of the earlier words, so no earlier score is shown yet");
  // A plan now: the stale review's findings are not asked, only what is left in the document
  const p = await plan(att, D);
  assertEquals(p.points.filter((x: any) => x.source !== "audience").map((x: any) => [x.id, x.source, x.suggest]), [["l1", "leftover", ""]], JSON.stringify(p).slice(0, 300));
  // The next review, of the new version: the earlier score stands beside it
  const firstScore = Number((await one("select score from doc_independent_reviews where playbook_id = $1 order by created_at limit 1", [D])).score);
  reviewFindings = []; reviewAll = "sufficient";
  const r2 = await review(att, D);
  assertEquals([r2.ok, r2.review.latest.version, r2.review.latest.stale, r2.review.c2d.before], [true, before.v + 1, false, { score: firstScore, version: before.v }], JSON.stringify(r2).slice(0, 400));
  assert(Number(r2.review.latest.score) > firstScore);
  // A second review of the same version is not "earlier": the score before is still the one of the lower version
  reviewAll = "partial";
  const r3 = await review(att, D, { audience: "Bookkeeper" });
  assertEquals([r3.review.latest.audience, r3.review.c2d.before], ["Bookkeeper", { score: firstScore, version: before.v }], "an audience sent with the request is the one used");
  // With the score switched off no earlier score is shown
  await switchTo("independent_review_score", "off");
  assertEquals((await get(att, D)).review.c2d.before, null);
  await switchTo("independent_review_score", "everyone");
  if (needsAudience("the audience saved with the draft, used by the review, and undone with it")) {
    assertEquals([docAudience(after.body), r2.review.latest.audience], ["Paralegal", "Paralegal"], "the review reads the document for the audience the document names when the request sends none");
    assert(reviewerSent.at(-2)!.includes("\"audience\":\"Paralegal\""));
    assert(!(await plan(att, D)).points.some((x: any) => x.source === "audience"), "the document says who it is for, so the pass does not ask");
  }
  // Undo: every part goes back in one new version
  const back = (await call("POST", "/playbooks/chat/undo", att.token, { draft_id: finDraft, undo_token: finUndo })).body;
  assertEquals([back.ok, back.version], [true, before.v + 2], JSON.stringify(back).slice(0, 300));
  const undone = await stored(D);
  assert(sameDoc(undone.body.steps, before.body.steps) && sameDoc(undone.body.decisions, before.body.decisions) && undone.body.trigger === before.body.trigger && docAudience(undone.body) === "", "the document reads as before the pass");
  cur = await get(att, D);
  assertEquals([cur.review.c2d.leftovers.length, cur.review.latest.stale, cur.review.c2d.before], [4, true, null]);
});

Deno.test("nothing left: a document with no placeholder, no open finding and its audience named", async () => {
  if (!needsAudience("nothing_left (without the field every document still gets the question \"Who will follow this document?\")")) return;
  const E = await make(att, org, "c2dfin-e-" + BD, (b) => { b.audience = "Paralegal"; b.trigger = "A website form arrives."; b.triggers = [{ kind: "event", text: "A website form arrives." }]; b.steps.forEach((s: any) => { s.text = s.text.split(" [")[0]; }); b.decisions = []; });
  assertEquals(await plan(att, E), { ok: false, reason: "nothing_left" });
  assertEquals((await get(att, E)).review.c2d.leftovers, []);
});

Deno.test("teardown: the switches and settings are put back", async () => {
  for (const x of was.switches) await switchTo(x.key, x.state);
  for (const x of was.settings) await setting(x.key, x.value);
  if (was.madeSwitch) await pool.query("delete from feature_switches where key = 'chat_to_draft'");
  for (const k of was.madeSettings) await pool.query("delete from settings where key = $1", [k]);
  assertEquals((await pool.query("select key, state from feature_switches where key = any($1::text[]) order by key", [SWITCHES])).rows, [...was.switches].sort((a, b) => a.key.localeCompare(b.key)));
  await pool.end();
});
