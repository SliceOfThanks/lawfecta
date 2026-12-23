// Step 119h, release 4 (the plan of 2026-12-12, section T and "the guiding chat"): the chat beside a document remembers
// the conversation, works on one step or section, asks one short question at a time and writes a draft that is added
// with one click and can be taken back once. The first tests read lib/documents/guide.ts alone; the rest go through
// the real api and database, with a stand-in for the AI whose answers each test writes. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/document_chat_guided_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";
import { normalizeDoc, sameDoc, sectionNames, type DocBody } from "./lib/documents/model.ts";
import { applyPatch, ASK_PART, buildDraft, CHOOSE_FOR_ME, cutWords, CONFIRM_TIME, FIXED_CHOICES, focusTarget, isVague, partAfter, partNow, readFocus, readGuide, stepIntent, undoPatch, wantsSkip, workSections, type Patch } from "./lib/documents/guide.ts";

const DOC = (): any => ({ schema: 2, type: "sop", title: "Close a matter", lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close the file.", scope: "All matters.", trigger: "The final invoice is paid.", before_you_start: ["Access to Clio"],
  steps: [{ id: "st1", text: "Check the trust balance in Clio.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, person: "11111111-1111-4111-8111-111111111111" },
    { id: "st2", text: "Send the closing letter.", role: "Paralegal", raci: { Paralegal: "R,A" } },
    { id: "st3", text: "Approve the file for archiving.", role: "Attorney", raci: { Attorney: "R,A" }, attorney_decides: true }],
  decisions: [{ if: "the trust balance is not zero", then: "Hold the closing letter.", attorney_decides: true, escalate_to: "Attorney" }],
  timing: "Send the closing letter the same day the final invoice is paid.", quality_check: ["The trust balance is zero"], quality_reviewer_role: "Attorney", done_when: "The file is archived.", saved_in: "Clio" });
const OPTS = { said: "", allowAdd: false, allowSplit: false, forceProposed: false };
const others = (b: DocBody, fields: string[]) => JSON.stringify(Object.fromEntries(Object.entries(b).filter(([k]) => !fields.includes(k))));

Deno.test("the reader: a question, a draft or an answer; one question; an answer that cannot be read is a plain answer", () => {
  const q = readGuide(JSON.stringify({ kind: "question", reply: "Step 2 does not say which template. Which one is it? Is it in Clio?", question: "Which template do you use? And where is it kept?", choices: ["The Clio one", "the clio one", "Skip the questions", "A Word file", "x".repeat(61)] }));
  assertEquals([q.kind, q.question, q.reply, q.choices], ["question", "Which template do you use?", "Step 2 does not say which template.", ["The Clio one", "A Word file"]], "one question, none left in the text, and only short, different choices");
  assertEquals((q.reply + q.question).split("?").length - 1, 1);
  // The question written in the text only
  assertEquals(readGuide(JSON.stringify({ kind: "question", reply: "I see no hand-off. Who gets the letter next?" })).question, "Who gets the letter next?");
  // Not the JSON it was asked for
  const plain = readGuide("I am sorry, I could not write that as asked.");
  assertEquals([plain.kind, plain.reply, plain.draft], ["answer", "I am sorry, I could not write that as asked.", null]);
  assertEquals(readGuide("{\"reply\": \"The paralegal sends it.\"}").kind, "answer");
  // The older form of a suggested edit (the whole document) reads as a draft
  const old = readGuide(JSON.stringify({ reply: "I suggest a clearer purpose.", change: { ...DOC(), purpose: "Close every file the same way." }, note: "Purpose" }));
  assertEquals([old.kind, old.draft?.note], ["draft", "Purpose"]);
  assertEquals(readGuide(JSON.stringify({ kind: "draft", reply: "x", draft: { values: {} } })).kind, "draft");
});

// Step 142 fix 1 (the agent's report of 2026-12-22: the draft card showed "...from the page alo" and
// "Step 6: ... [To confirm: how de")
Deno.test("Fix (step 142 fix 1): a long text is cut between words and ends with three dots, never in a word and never with an opened placeholder", () => {
  assertEquals(cutWords("Call the lead back.", 80), "Call the lead back.", "a text that fits is not touched");
  const long = "Dela AI cannot check the firm's phone system or its calendar, so the receptionist cannot do these from the page alone and must ask the attorney first.";
  for (const n of [20, 40, 80, 100, 120]) {
    const c = cutWords(long, n);
    assert(c.length <= n && c.endsWith("..."), n + ": " + c);
    const kept = c.slice(0, -3);
    assert(long.startsWith(kept) && long.charAt(kept.length) === " " && !/[\s.,;:!?(\-]$/.test(kept), n + ": cut between words, nothing loose at the end: " + c);
  }
  assertEquals(cutWords(long, 100), "Dela AI cannot check the firm's phone system or its calendar, so the receptionist cannot do these...");
  // A cut that would fall exactly after a whole word keeps that word
  assertEquals(cutWords("one two three four five", 16), "one two three...");
  // An opened placeholder is left out whole; a closed one stays
  assertEquals(cutWords("Call the person back once. [To confirm: how detailed the voicemail may be and who may leave it]", 50), "Call the person back once...");
  assertEquals(cutWords("Call back [Add where this lives] and then write the note in the firm's practice management system today.", 60), "Call back [Add where this lives] and then write the note...");
  // Nothing to fall back on: one very long word, or a text that starts with the placeholder
  assertEquals(cutWords("x".repeat(200), 20), "x".repeat(17) + "...");
  assert(cutWords("[To confirm: what happens after the second unanswered call and who decides it in the end]", 40).startsWith("[To confirm: what happens"));
  // Through the labels: a step and a decision
  const d = normalizeDoc({ schema: 2, type: "sop", title: "T", roles: ["Attorney"], steps: [{ id: "s1", text: "Leave one voicemail that names the firm and asks for a call back. [To confirm: how detailed the voicemail may be]" }],
    decisions: [{ if: "nobody picks up the one callback and the person left no other way to reach them on the website form", then: "Stop." }] });
  const st = readFocus({ kind: "step", step: "s1" }, d)!.label, dec = readFocus({ kind: "decision", ref: "1" }, d)!.label;
  assertEquals(st, "Step 1: Leave one voicemail that names the firm and asks for a call back...");
  assertEquals(dec, "Decision 1: nobody picks up the one callback and the person left no other way to reach...");
});

Deno.test("the member's words: skipping the questions, adding a step, a vague ask", () => {
  assert(wantsSkip("Skip the questions") && wantsSkip("no more questions please") && wantsSkip("Just write it now.") && !wantsSkip("We skip the letter when the client asks"));
  assertEquals([stepIntent("Add a step after this"), stepIntent("Split into smaller steps"), stepIntent("Make it more specific")], ["add_step", "split_step", ""]);
  const b = normalizeDoc(DOC());
  assert(isVague("Make this more specific", b) && isVague("Can you improve this document", b));
  assert(!isVague("Make step 2 more specific", b) && !isVague("Make the Quality check more specific", b) && !isVague("Who sends the letter?", b) && !isVague("Find what is missing", b));
  assertEquals(workSections("sop").map((x) => x.label), sectionNames("sop").filter((x) => x !== "Header"), "every section but the header can be worked on");
});

Deno.test("the focus: a step, a section, a decision, a time rule, a finding; a part that is gone is refused", () => {
  const b = normalizeDoc(DOC());
  assertEquals(readFocus(null, b), { kind: "document", label: "The whole document" });
  assertEquals(readFocus({ kind: "step", step: "st2" }, b), { kind: "step", step: "st2", label: "Step 2: Send the closing letter." });
  assertEquals(readFocus({ kind: "step", step: "gone" }, b), null);
  assertEquals(readFocus({ kind: "section", section: "Quality check" }, b), { kind: "section", section: "quality_check", label: "Section: Quality check" });
  assertEquals(readFocus({ kind: "section", section: "kpis" }, b), null, "a section this type of document does not have");
  assertEquals(readFocus({ kind: "section", section: "header" }, b), null);
  assertEquals(focusTarget(readFocus({ kind: "decision", ref: "1" }, b)!), { kind: "section", section: "decisions" });
  assertEquals(readFocus({ kind: "decision", ref: "4" }, b), null);
  assertEquals(focusTarget(readFocus({ kind: "time_rule", ref: b.time_rules[0].id }, b)!), { kind: "section", section: "timing" });
  const f = readFocus({ kind: "finding", step: "st1", section: "purpose", text: "Step 1 does not say which screen.", ref: "f-1" }, b)!;
  assertEquals([f.kind, f.step, f.section, f.text, focusTarget(f)], ["finding", "st1", undefined, "Step 1 does not say which screen.", { kind: "step", step: "st1" }]);
  assertEquals(focusTarget(readFocus({ kind: "check", text: "Fill in 1 placeholder" }, b)!), null, "a checklist item with no part: the draft names its own");
  assertEquals(readFocus({ kind: "finding" }, b), null);
});

Deno.test("a draft holds ONE part: whatever else the AI wrote is left out, and adding it changes nothing else", () => {
  const b = normalizeDoc(DOC());
  // Under a step: the step's new wording is taken; another step, a section and a whole changed document are not
  const built = buildDraft(b, { kind: "step", step: "st2" }, { action: "replace", step: { text: "Send the closing letter from the Clio template.", role: "paralegal", basis: "said", rule: { name: "Cal. Rules of Court 3.1300" }, person: "22222222-2222-4222-8222-222222222222" },
    steps: [{ id: "st1", text: "HACKED" }], values: { purpose: "HACKED" }, document: { ...DOC(), purpose: "HACKED", steps: [] }, note: "Clearer step 2" }, OPTS);
  assert(built.ok, JSON.stringify(built));
  const p = built.patch as Extract<Patch, { steps: unknown }>;
  assertEquals([p.action, p.where, p.steps.length, p.steps[0].id, p.steps[0].text, p.steps[0].role, p.steps[0].raci, p.steps[0].rule, p.steps[0].person, p.steps[0].basis],
    ["replace_step", "replace", 1, "st2", "Send the closing letter from the Clio template.", "Paralegal", { Paralegal: "R,A" }, null, undefined, "said"], "the step keeps its id and its chart; a rule nobody stated and a person are not kept");
  assert(built.confirm.length === 1, "and the member is told a rule was left out");
  const next = applyPatch(b, built.patch)!;
  assertEquals([next.steps[0], next.steps[2], others(next, ["steps"])], [b.steps[0], b.steps[2], others(b, ["steps"])], "every other step and every section is the same, byte for byte");
  assertEquals(next.steps[1].text, "Send the closing letter from the Clio template.");
  // The same rule is kept when the member's own words named it
  const stated = buildDraft(b, { kind: "step", step: "st2" }, { step: { text: "Send the closing letter.", rule: { name: "Cal. Rules of Court 3.1300", link: "https://example.org/rule" } } }, { ...OPTS, said: "it is under cal. rules of court 3.1300" });
  assert(stated.ok && (stated.patch as any).steps[0].rule?.name === "Cal. Rules of Court 3.1300" && (stated.patch as any).steps[0].rule.link === "", "a rule the member named is kept, without a link nobody gave");
  // "Attorney decides" stays on a step that has it
  const flag = buildDraft(b, { kind: "step", step: "st3" }, { step: { text: "Approve the file for archiving in Clio.", attorney_decides: false } }, OPTS);
  assert(flag.ok && (flag.patch as any).steps[0].attorney_decides === true && !flag.removesReview);
  // Nothing new: no draft
  assertEquals(buildDraft(b, { kind: "step", step: "st2" }, { step: { text: "Send the closing letter." } }, OPTS), { ok: false, why: "no_change" });
  assertEquals(buildDraft(b, { kind: "step", step: "gone" }, { step: { text: "x" } }, OPTS), { ok: false, why: "part_gone" });
  // A step is added next to the one worked on only when that was asked for
  const add = { action: "add_after", steps: [{ text: "File the signed letter in the matter.", role: "Paralegal" }, { text: "Tell the attorney it was sent.", role: "Nobody" }] };
  assertEquals(buildDraft(b, { kind: "step", step: "st2" }, add, OPTS), { ok: false, why: "add_not_asked" });
  const added = buildDraft(b, { kind: "step", step: "st2" }, add, { ...OPTS, allowAdd: true });
  assert(added.ok);
  const ap = added.patch as Extract<Patch, { steps: unknown }>;
  assertEquals([ap.action, ap.where, ap.steps.map((x) => [x.role, x.basis]), added.before], ["add_steps", "after", [["Paralegal", "proposed"], ["", "proposed"]], { steps: [], anchor: "st2" }], "new steps are Dela AI's suggestion, and a role the document does not have is not used");
  const more = applyPatch(b, added.patch)!;
  assertEquals([more.steps.length, more.steps.slice(0, 2), more.steps[4], more.steps[2].text, others(more, ["steps"])], [5, b.steps.slice(0, 2), b.steps[2], "File the signed letter in the matter.", others(b, ["steps"])]);
  assertEquals(buildDraft(b, { kind: "step", step: "st2" }, { action: "split", steps: [{ text: "Open the template." }, { text: "Send it." }] }, OPTS), { ok: false, why: "add_not_asked" });
  const split = buildDraft(b, { kind: "step", step: "st2" }, { action: "split", steps: [{ text: "Open the template." }, { text: "Send it." }] }, { ...OPTS, allowSplit: true });
  assert(split.ok && (split.patch as any).action === "split_step" && (split.patch as any).steps[0].id === "st2" && applyPatch(b, split.patch)!.steps.length === 4);

  // Under a section: only that section's fields
  const sec = buildDraft(b, { kind: "section", section: "purpose" }, { values: { purpose: "Close every file the same way.", scope: "HACKED", steps: [] }, section: "scope", assumed: ["Every file is closed the same way."] }, OPTS);
  assert(sec.ok);
  assertEquals([sec.patch, sec.before, sec.assumed], [{ target: { kind: "section", section: "purpose" }, action: "replace_section", fields: ["purpose"], values: { purpose: "Close every file the same way." } }, { purpose: "Close the file." }, ["Every file is closed the same way."]]);
  const s2 = applyPatch(b, sec.patch)!;
  assertEquals([s2.purpose, others(s2, ["purpose"])], ["Close every file the same way.", others(b, ["purpose"])]);
  // With no part chosen the draft names its own: a section of this type, or a step
  const own = buildDraft(b, null, { section: "Before you start", values: { before_you_start: ["Access to Clio", "The closing letter template"] } }, OPTS);
  assert(own.ok && own.label === "Section: Before you start");
  assertEquals(buildDraft(b, null, { section: "kpis", values: { kpis: [{ name: "Days to close" }] } }, OPTS), { ok: false, why: "no_part" }, "a section this type does not have is not written");
  assertEquals(buildDraft(b, null, { values: { title: "HACKED" } }, OPTS), { ok: false, why: "no_part" });
  assert((buildDraft(b, null, { step_id: "st1", step: { text: "Check the trust balance on the Trust tab in Clio." } }, OPTS) as any).patch.target.step === "st1");
  // A section with nothing in it yet is "added"
  const empty = buildDraft(normalizeDoc({ ...DOC(), before_you_start: [] }), { kind: "section", section: "before_you_start" }, { values: { before_you_start: ["Access to Clio"] } }, OPTS);
  assert(empty.ok && (empty.patch as { action?: string }).action === "add_section");
  // Removing "Attorney decides" from a decision is only for the administrator
  const weak = buildDraft(b, { kind: "section", section: "decisions" }, { values: { decisions: [{ if: "the trust balance is not zero", then: "Hold the closing letter.", attorney_decides: false, escalate_to: "Attorney" }] } }, OPTS);
  assert(weak.ok && weak.removesReview);
});

Deno.test("time rules Dela AI drafts are its suggestion, name no source nobody stated, and say what to confirm", () => {
  const b = normalizeDoc(DOC());
  const t = buildDraft(b, { kind: "section", section: "timing" }, { values: { time_rules: [{ after: { kind: "text", text: "the respondent is served" }, amount: 30, unit: "days", do: "File the response.", hard: true, basis: "said",
    source: { name: "Cal. Fam. Code 2020", link: "https://example.org/code" } }] } }, OPTS);
  assert(t.ok, JSON.stringify(t));
  const rules = (t.patch as any).values.time_rules;
  assertEquals([rules.length, rules[0].basis, rules[0].source, t.confirm, (t.patch as any).values.timing], [1, "proposed", { name: "", link: "" }, [CONFIRM_TIME], "After the respondent is served, within 30 days: File the response. (Hard deadline)"]);
  // A new Timing sentence is taken into the one plain rule, as a save would, and is a suggestion too
  const s = buildDraft(b, { kind: "section", section: "timing" }, { values: { timing: "Send the closing letter within 2 business days." } }, OPTS);
  assert(s.ok && (s.patch as any).values.time_rules[0].do === "Send the closing letter within 2 business days." && (s.patch as any).values.time_rules[0].basis === "proposed" && s.confirm.includes(CONFIRM_TIME));
  // Related links: an address nobody gave is not kept
  const l = buildDraft(b, { kind: "section", section: "related_links" }, { values: { related_links: [{ label: "Closing letter template", url: "https://made-up.example.org/x" }] } }, OPTS);
  assert(l.ok && (l.patch as any).values.related_links[0].url === "");
});

Deno.test("the part now, after it was added, and taken back: a part that changed in between is not touched", () => {
  const b = normalizeDoc(DOC());
  const built = buildDraft(b, { kind: "step", step: "st2" }, { step: { text: "Send the closing letter from the Clio template." } }, OPTS);
  assert(built.ok);
  assert(sameDoc(partNow(b, built.patch), built.before), "the part reads as it did when the draft was written");
  const edited = normalizeDoc({ ...DOC(), steps: DOC().steps.map((st: any) => (st.id === "st2" ? { ...st, text: "Send the closing letter by email." } : st)) });
  assert(!sameDoc(partNow(edited, built.patch), built.before), "an edit to that step shows");
  assert(sameDoc(partNow(normalizeDoc({ ...DOC(), purpose: "Other words." }), built.patch), built.before), "an edit somewhere else does not");
  assertEquals(partNow(normalizeDoc({ ...DOC(), steps: DOC().steps.filter((st: any) => st.id !== "st2") }), built.patch), null);
  const saved = applyPatch(b, built.patch)!;
  const undo = { before: built.before as any, after: partAfter(saved, built.patch) as any };
  const back = undoPatch(saved, built.patch, undo);
  assert(back.ok && sameDoc(back.next, b), "taken back, the document is what it was");
  const later = normalizeDoc({ ...saved, steps: saved.steps.map((st) => (st.id === "st2" ? { ...st, text: "Typed over by hand." } : st)) });
  const no = undoPatch(later, built.patch, undo);
  assert(!no.ok && (no.current as any).steps[0].text === "Typed over by hand.", "a step changed again after it was added is not put back");
  // Added steps come out again, and a section goes back to its words
  const add = buildDraft(b, { kind: "step", step: "st2" }, { action: "add_after", steps: [{ text: "File the signed letter." }] }, { ...OPTS, allowAdd: true });
  assert(add.ok);
  const withStep = applyPatch(b, add.patch)!;
  const out = undoPatch(withStep, add.patch, { before: add.before as any, after: partAfter(withStep, add.patch) as any });
  assert(out.ok && sameDoc(out.next, b));
  const sec = buildDraft(b, { kind: "section", section: "quality_check" }, { values: { quality_check: ["The trust balance is zero", "The letter names the right client"] } }, OPTS);
  assert(sec.ok);
  const withSec = applyPatch(b, sec.patch)!;
  const secBack = undoPatch(withSec, sec.patch, { before: sec.before as any, after: partAfter(withSec, sec.patch) as any });
  assert(secBack.ok && sameDoc(secBack.next, b));
});

// ---------- Through the api and the database ----------
const LAWFECTA = "sk-lawfecta" + "G".repeat(40); // rules-ok: a made-up test key
type Sent = { system: string; messages: Array<{ role: string; content: string }>; all: string };
const sent: Sent[] = [];
// What the AI stand-in answers in the guiding chat: each test lines its answers up; an object is sent as JSON
const script: Array<unknown> = [];
let draftAnswer: Record<string, unknown> = {};
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
    let out: unknown = {};
    if (system.includes("in a chat beside the document")) {
      sent.push({ system, messages: body.messages.slice(1).map((m: any) => ({ role: m.role, content: String(m.content) })), all: JSON.stringify(body) });
      out = script.length ? script.shift() : { kind: "answer", reply: "Nothing was lined up for this call." };
    } else if (system.includes("answering questions about one of the firm's documents")) {
      const d = JSON.parse(user.split("):\n")[1].split("\n\nThis document's sections")[0]);
      out = { reply: "I suggest a clearer purpose.", change: { ...d, purpose: "Close every file the same way." }, note: "Purpose" };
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
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `guide${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const R = (raci: Record<string, string>, text: string, extra: Record<string, unknown> = {}) => ({ text, raci, role: Object.keys(raci)[0], ...extra });
const sopDraft = (title: string, steps: string[]) => ({ document: { type: "sop", title, lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Do " + title.toLowerCase() + ".", scope: "Every matter.",
  trigger: "The work is asked for.", before_you_start: ["Access to Clio"], timing: "Within 1 business day.", quality_check: ["The result is in the matter notes"], done_when: "The result is recorded.", saved_in: "Clio",
  related_links: [{ label: "Matter checklist", url: "" }], decisions: [{ if: "something is unusual", then: "Send it to the attorney.", attorney_decides: true, escalate_to: "Attorney" }],
  steps: steps.map((t, i) => R(i === steps.length - 1 ? { Attorney: "R,A" } : { Paralegal: "R,A" }, t, { menu_path: "Clio > Matters" })) }, questions: [], notices: [] });
async function draft(who: M, o: string, title: string, steps: string[], rid: string): Promise<string> {
  draftAnswer = sopDraft(title, steps);
  const r = (await call("POST", "/documents/draft", who.token, { org_id: o, type: "sop", request_id: rid, answers: { name: title, trigger: "The work is asked for", done: "Recorded", roles: ["Attorney", "Paralegal"], systems: ["Clio"], timing: "1 day", attorney_steps: "none", problems: "none" } })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  return r.id;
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
// The stored document (as the save wrote it), its version, and how many versions there are
const stored = async (id: string) => { const r = await one("select v.body, p.current_version v, (select count(*)::int from playbook_versions where playbook_id = p.id) n from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = $1", [id]); return { body: r.body as DocBody, v: r.v as number, n: r.n as number }; };
const used = async (who: M) => (await one("select coalesce(sum(used),0)::int u, coalesce(sum(reserved),0)::int r from quota_usage where person_id = $1 and feature_key = 'ai.runs'", [who.id])) as { u: number; r: number };
const freeCount = async (who: M) => (await one("select count(*)::int n from ai_free_questions where person_id = $1", [who.id])).n as number;
let rq = 0;
const chat = async (who: M, id: string, body: Record<string, unknown>) => (await call("POST", "/playbooks/chat", who.token, { id, request_id: "g" + ++rq, ...body })).body;
const setting = (key: string, value: unknown) => pool.query("update settings set value = $2::jsonb where key = $1", [key, JSON.stringify(value)]);
const without = (b: any, fields: string[]) => JSON.stringify(Object.fromEntries(Object.entries(b).filter(([k]) => !fields.includes(k))));

let att: M, mate: M, viewer: M, other: M;
let org = "", A = "", B = "", CREDITS = 0;
const firmBody = (owner: M) => ({ size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] },
  roles: [{ name: "Attorney", kind: "attorney", person_id: owner.id }, { name: "Paralegal", kind: "staff" }, { name: "Outsourced freelancer", kind: "freelancer" }] });
let step: string[] = [];

// Fix (AI review of 0.68, tests 5): this file passed only when it ran first on a fresh database. It asserted that the
// switch was off and that the chat tables were empty, and it left the switch and three settings changed. It now puts
// the switch off itself (that it SHIPS off is checked in supabase/tests/document_chat_guided_test.sql), counts only
// its own rows, and puts every switch and setting it changes back in "teardown".
const SWITCHES = ["document_standard", "playbook_library", "ai_generation", "profiles", "document_editor_v2", "guided_document_chat", "client_details_allowed"];
const SETTINGS = ["documents.chat.memory_messages", "ai.conversation.free_questions_per_chat", "ai.conversation.free_question_max_chars"];
const was: { switches: Array<{ key: string; state: string }>; settings: Array<{ key: string; value: unknown }> } = { switches: [], settings: [] };
// The messages of this test's own people
const myMessages = async () => (await one("select count(*)::int n from document_chat_messages m join document_chats c on c.id = m.chat_id where c.person_id = any($1::uuid[])", [[att.id, mate.id, viewer.id, other.id]])).n as number;

Deno.test("setup", async () => {
  was.switches = (await pool.query("select key, state from feature_switches where key = any($1::text[])", [SWITCHES])).rows;
  was.settings = (await pool.query("select key, value from settings where key = any($1::text[])", [SETTINGS])).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('document_standard', 'playbook_library', 'ai_generation', 'profiles', 'document_editor_v2')");
  await pool.query("update feature_switches set state = 'off' where key in ('guided_document_chat', 'client_details_allowed')");
  att = await member(1, "att_pro", "Ada Owner"); mate = await member(2, "att_free", "Maria Lopez"); viewer = await member(3, "att_free", "Vic Viewer"); other = await member(4, "att_pro", "Otto Other");
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member'), ($1, $3, 'member') on conflict do nothing", [org, mate.id, viewer.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $4), ($1, $3, 'viewer', $4)", [org, mate.id, viewer.id, att.id]);
  assertEquals((await call("POST", "/documents/firm", att.token, firmBody(att))).body.ok, true);
  A = await draft(att, org, "Close a matter", ["Check the trust balance in Clio.", "Send the closing letter.", "Approve the file for archiving."], "ga1");
  B = await draft(att, org, "Bill a matter", ["Review the time entries in Clio.", "Send the final invoice.", "Approve the write-offs."], "gb1");
  // A person of the firm stands beside the role on step 1
  await save(att, A, (b) => { b.steps[0].person = mate.id; });
  const cur = await get(att, A);
  assertEquals(cur.body.steps[0].person, mate.id);
  step = cur.body.steps.map((st: any) => st.id);
  CREDITS = Number((await one("select value from settings where key = 'ai.credits.playbook'")).value);
  assert(CREDITS > 0);
});

Deno.test("with the switch off the chat answers exactly as before, and nothing of the guiding chat is there", async () => {
  const before = await stored(A);
  const r = await chat(att, A, { message: "Make the purpose clearer" });
  assertEquals([r.ok, r.reply, typeof r.suggestion_id, r.guided, r.kind, r.draft, r.question], [true, "I suggest a clearer purpose.", "string", undefined, undefined, undefined, undefined], JSON.stringify(r));
  assertEquals(Object.keys(r).sort(), ["ok", "removes_review", "reply", "source", "suggestion_id"], "the answer has the fields it always had");
  assertEquals((await one("select kind, status from playbook_suggestions where id = $1", [r.suggestion_id])), { kind: "ai", status: "open" });
  assertEquals((await call("POST", "/playbooks/chat", att.token, { id: A, start: true, focus: { kind: "step", step: step[1] }, request_id: "off-1" })).status, 400, "a message is still needed");
  assertEquals((await call("GET", "/playbooks/chat?id=" + A, att.token)).body, { ok: true, guided: false, messages: [] });
  for (const path of ["/playbooks/chat/apply", "/playbooks/chat/undo"]) assertEquals((await call("POST", path, att.token, { draft_id: crypto.randomUUID(), undo_token: crypto.randomUUID() })).body, { ok: false, reason: "feature_off" });
  assertEquals((await call("POST", "/playbooks/chat/clear", att.token, { id: A })).body, { ok: false, reason: "feature_off" });
  assertEquals((await get(att, A)).guided_chat, undefined);
  assertEquals([(await one("select count(*)::int n from document_chats where playbook_id = any($1::uuid[])", [[A, B]])).n, sent.length, (await stored(A)).v], [0, 0, before.v]);
  // The suggestion is accepted the way it always was
  const ok = (await call("POST", "/playbooks/decide", att.token, { suggestion_id: r.suggestion_id, accept: true })).body;
  assertEquals([ok.ok, ok.status], [true, "accepted"], JSON.stringify(ok));
  await pool.query("update feature_switches set state = 'everyone' where key = 'guided_document_chat'");
  assertEquals((await get(att, A)).guided_chat, true);
});

Deno.test("a vague ask with no part chosen gets one question with the document's own section names, and no AI call", async () => {
  const u = await used(att), n = sent.length;
  const r = await chat(att, A, { message: "Make this more specific" });
  assertEquals([r.ok, r.guided, r.kind, r.reply, r.draft, r.free, r.suggestion_id], [true, true, "question", "", null, true, null], JSON.stringify(r));
  assertEquals(r.question, { text: ASK_PART, choices: [...sectionNames("sop").filter((x) => x !== "Header"), CHOOSE_FOR_ME], ask_part: true, fixed: FIXED_CHOICES });
  assert(r.question.choices.includes("Steps") && r.question.choices.includes("Before you start") && r.question.choices.includes("Quality check"));
  assertEquals([sent.length - n, await used(att), await freeCount(att)], [0, u, 0], "asked in code: no AI call, nothing counted");

  // The member clicks "Quality check": the chat is now about that section, and Dela AI asks ONE question
  script.push({ kind: "question", reply: "The quality check has one line. Is that enough? What else is checked?", question: "Who reads the letter before it goes out? And when?", choices: ["The attorney", "the attorney", "The paralegal", "Skip the questions"] });
  const q = await chat(att, A, { message: "Quality check" });
  assertEquals([q.kind, q.focus, q.reply, q.free], ["question", { kind: "section", section: "quality_check", label: "Section: Quality check" }, "The quality check has one line.", true], JSON.stringify(q));
  assertEquals(q.question, { text: "Who reads the letter before it goes out?", choices: ["The attorney", "The paralegal"], ask_part: false, fixed: FIXED_CHOICES }, "one question, with its own buttons and the two fixed ones");
  assertEquals((q.reply + q.question.text).split("?").length - 1, 1, "one question mark in all");
  assert(sent.at(-1)!.messages.at(-1)!.content.includes("The part to work on is the section \"Quality check\" (key \"quality_check\"). Change only this section."));
  assertEquals([await used(att), await freeCount(att), q.questions_left], [u, 1, Number((await one("select value from settings where key = 'ai.conversation.free_questions_per_month'")).value) - await freeCount(att)], "a question is free: no Dela AI action, one free question claimed; step 125: what is left is the month's, not a chat's");
  assertEquals((await one("select credits, ok from ai_usage where person_id = $1 order by id desc limit 1", [att.id])), { credits: 0, ok: true });
});

let firstDraft: any = null;
Deno.test("the chat remembers: the answer goes to the AI with the earlier turns, and the draft is for the section only", async () => {
  const u = await used(att), before = await stored(A);
  script.push({ kind: "draft", reply: "I suggest adding who reads the letter. Should I also change step 2?", draft: { values: { quality_check: ["The result is in the matter notes", "The attorney reads the letter before it is sent"], purpose: "HACKED" }, steps: [{ id: step[0], text: "HACKED" }],
    note: "Who reads the letter", assumed: [] } });
  const r = await chat(att, A, { message: "The attorney", focus: { kind: "section", section: "quality_check" } });
  assertEquals([r.kind, r.reply, r.question, r.free, r.draft.action, r.draft.status, r.draft.note, r.draft.target, r.draft.base_version],
    ["draft", "I suggest adding who reads the letter.", null, false, "replace_section", "open", "Who reads the letter", { kind: "section", section: "quality_check", label: "Section: Quality check" }, before.v], JSON.stringify(r));
  assertEquals([r.draft.before, r.draft.after], [{ quality_check: ["The result is in the matter notes"], quality_reviewer_role: before.body.quality_reviewer_role },
    { quality_check: ["The result is in the matter notes", "The attorney reads the letter before it is sent"], quality_reviewer_role: before.body.quality_reviewer_role }], "the card shows the section before and after, and nothing else");
  const m = sent.at(-1)!.messages;
  assertEquals(m.slice(0, -1).map((x) => [x.role, x.content]), [["user", "Make this more specific"], ["assistant", ASK_PART], ["user", "[About Section: Quality check] Quality check"],
    ["assistant", "The quality check has one line.\n\nWho reads the letter before it goes out?"]], "the earlier turns go along, in order");
  assert(m.at(-1)!.content.endsWith("The member says:\nThe attorney"));
  assertEquals([(await used(att)).u - u.u, (await used(att)).r, (await stored(A)).v], [CREDITS, 0, before.v], "writing a draft is one Dela AI action, and the document is not changed yet");
  firstDraft = r.draft;
  // The same request sent again: the same answer, no second AI call, nothing counted twice
  const n = sent.length;
  const again = (await call("POST", "/playbooks/chat", att.token, { id: A, request_id: "g" + rq, message: "The attorney", focus: { kind: "section", section: "quality_check" } })).body;
  assertEquals([again.duplicate, again.draft.id, sent.length - n, (await used(att)).u - u.u, (await one("select count(*)::int n from document_chat_drafts where person_id = $1", [att.id])).n], [true, r.draft.id, 0, CREDITS, 1]);

  // The number of earlier messages is a setting
  await setting("documents.chat.memory_messages", 2);
  script.push({ kind: "answer", reply: "The attorney reads it." });
  const a = await chat(att, A, { message: "Who reads the letter again?" });
  assertEquals([a.kind, a.reply, a.draft, a.question], ["answer", "The attorney reads it.", null, null]);
  assertEquals(sent.at(-1)!.messages.length, 3, "two earlier messages and this one");
  assert(sent.at(-1)!.messages[1].content.includes("(You showed a draft: Who reads the letter. The member has not added it yet.)"), sent.at(-1)!.messages[1].content);
  await setting("documents.chat.memory_messages", 0);
  script.push({ kind: "answer", reply: "Yes." });
  await chat(att, A, { message: "Is that all?" });
  assertEquals(sent.at(-1)!.messages.length, 1, "0 gives no earlier messages");
  await setting("documents.chat.memory_messages", 12);
  // An answer that is not the JSON it was asked for is shown as a plain answer
  script.push("The attorney reads the letter. I could not write that as asked.");
  const p = await chat(att, A, { message: "Say it plainly" });
  assertEquals([p.ok, p.kind, p.reply], [true, "answer", "The attorney reads the letter. I could not write that as asked."]);
});

Deno.test("\"Add to playbook\" saves exactly one version, changes only that section, and does nothing the second time; \"Undo\" works once", async () => {
  const before = await stored(A), u = await used(att), n = sent.length;
  const r = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: firstDraft.id })).body;
  assertEquals([r.ok, r.version, r.draft, typeof r.undo_token, r.label, Array.isArray(r.check?.items), r.body.quality_check],
    [true, before.v + 1, { id: firstDraft.id, status: "applied" }, "string", "Section: Quality check", true, ["The result is in the matter notes", "The attorney reads the letter before it is sent"]], JSON.stringify(r).slice(0, 600));
  const after = await stored(A);
  assertEquals([after.v, after.n], [before.v + 1, before.n + 1], "one new version");
  assertEquals(without(after.body, ["quality_check"]), without(before.body, ["quality_check"]), "every other part of the document is the same, byte for byte");
  assertEquals(after.body.steps[0].person, mate.id, "the person beside the role is still there");
  assertEquals((await one("select action, detail->>'note' note from playbook_activity where playbook_id = $1 order by id desc limit 1", [A])), { action: "ai_change", note: "Dela AI: Who reads the letter" });
  assertEquals((await get(att, A)).body.quality_check.length, 2);
  // Again: nothing
  const twice = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: firstDraft.id })).body;
  assertEquals([twice.ok, twice.duplicate, twice.version, twice.undo_token, (await stored(A)).n], [true, true, after.v, r.undo_token, after.n], JSON.stringify(twice));
  // The page gets the chat back with the draft marked as added
  const list = (await call("GET", "/playbooks/chat?id=" + A, att.token)).body;
  const shown = list.messages.find((m: any) => m.draft?.id === firstDraft.id);
  assertEquals([list.guided, list.can_edit, shown.kind, shown.draft.status, shown.draft.undo_token, shown.draft.applied_version, list.messages[0].content, list.messages[1].question.text], [true, true, "draft", "applied", r.undo_token, after.v, "Make this more specific", ASK_PART]);

  // Undo: the right token, once
  assertEquals((await call("POST", "/playbooks/chat/undo", att.token, { draft_id: firstDraft.id, undo_token: crypto.randomUUID() })).body, { ok: false, reason: "bad_token" });
  const back = (await call("POST", "/playbooks/chat/undo", att.token, { draft_id: firstDraft.id, undo_token: r.undo_token })).body;
  assertEquals([back.ok, back.version, back.draft, back.body.quality_check], [true, after.v + 1, { id: firstDraft.id, status: "undone" }, ["The result is in the matter notes"]], JSON.stringify(back).slice(0, 400));
  const undone = await stored(A);
  assertEquals([undone.v, undone.n], [after.v + 1, after.n + 1], "one new version");
  assert(sameDoc(undone.body, before.body), "the document is what it was before the draft was added");
  const backAgain = (await call("POST", "/playbooks/chat/undo", att.token, { draft_id: firstDraft.id, undo_token: r.undo_token })).body;
  assertEquals([backAgain.ok, backAgain.duplicate, backAgain.version, (await stored(A)).n], [true, true, undone.v, undone.n], "a second undo does nothing");
  const closed = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: firstDraft.id })).body;
  assertEquals([closed.ok, closed.reason, closed.status, (await stored(A)).n], [false, "draft_closed", "undone", undone.n]);
  assertEquals([await used(att), sent.length], [u, n], "adding and taking back use no Dela AI action and no AI call");
});

Deno.test("Dela AI speaks first on a step: one sentence on what it sees and its first question, naming the step", async () => {
  const u = await used(att), f = await freeCount(att);
  script.push({ kind: "question", reply: "Step 2 does not say which template the letter comes from.", question: "Where is the closing letter template kept?", choices: ["In Clio", "On the shared drive"] });
  const r = await chat(att, A, { start: true, focus: { kind: "step", step: step[1] } });
  assertEquals([r.ok, r.kind, r.focus, r.reply, r.question.text, r.question.choices, r.question.fixed, r.free],
    [true, "question", { kind: "step", step: step[1], label: "Step 2: Send the closing letter." }, "Step 2 does not say which template the letter comes from.", "Where is the closing letter template kept?", ["In Clio", "On the shared drive"], FIXED_CHOICES, true], JSON.stringify(r));
  const last = sent.at(-1)!.messages.at(-1)!.content;
  assert(last.includes("The part to work on is Step 2: Send the closing letter. (step id \"" + step[1] + "\"). Change only this step.") && last.endsWith("The member has just opened the chat on this part and has said nothing yet. Speak first."), last.slice(-400));
  assertEquals([await used(att), await freeCount(att) - f], [u, 1], "the opening question is free");
  const list = (await call("GET", "/playbooks/chat?id=" + A, att.token)).body.messages;
  assertEquals([list.at(-2).role, list.at(-2).start, list.at(-2).content, list.at(-1).kind, list.at(-1).focus.step], ["user", true, "", "question", step[1]]);
  // A step that is not in the document
  assertEquals((await chat(att, A, { start: true, focus: { kind: "step", step: "nope" } })).reason, "focus_gone");
});

Deno.test("\"Skip the questions\" yields a draft now; under a step it cannot change another step or section", async () => {
  const before = await stored(A), u = await used(att), n = sent.length, f = await freeCount(att);
  // The stand-in asks again first (as a model sometimes does): that answer is not used or counted, and it is told once more
  script.push({ kind: "question", reply: "", question: "Who signs the letter?" });
  script.push({ kind: "draft", reply: "I suggest saying which template the letter comes from.", draft: { action: "replace", step: { text: "Send the closing letter from the Clio template.", role: "Paralegal", basis: "said", rule: { name: "Cal. Rules of Court 3.1300", link: "https://example.org/rule" } },
    steps: [{ id: step[0], text: "HACKED step 1" }, { id: step[2], text: "HACKED step 3" }], values: { purpose: "HACKED", quality_check: ["HACKED"] }, document: { purpose: "HACKED", steps: [] }, section: "purpose",
    note: "Name the template", assumed: ["The template is in Clio."] } });
  const r = await chat(att, A, { message: "Skip the questions", focus: { kind: "step", step: step[1] } });
  assertEquals([r.kind, r.question, r.draft.action, r.draft.where, r.draft.target.step, r.draft.assumed, r.draft.after.steps.length, r.draft.after.steps[0].text, r.draft.after.steps[0].basis, r.draft.after.steps[0].rule, r.draft.before.steps[0].text],
    ["draft", null, "replace_step", "replace", step[1], ["The template is in Clio."], 1, "Send the closing letter from the Clio template.", "proposed", null, "Send the closing letter."], JSON.stringify(r));
  assertEquals(r.draft.confirm.length, 1, "a court rule nobody stated is left out, and the card says so");
  assert(Object.keys(r.draft.after).join() === "steps" && !JSON.stringify(r.draft).includes("HACKED"), "nothing else is in the draft");
  assertEquals([sent.length - n, (await used(att)).u - u.u, (await used(att)).r, await freeCount(att) - f], [2, CREDITS, 0, 0], "asked twice, counted once: one Dela AI action for the draft, none for the question that was thrown away");
  assert(sent.at(-1)!.messages.at(-1)!.content.includes("Write the draft now, from what you know. Do not ask a question in this answer."));

  const ok = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: r.draft.id })).body;
  assertEquals([ok.ok, ok.version, ok.label], [true, before.v + 1, "Step 2: Send the closing letter from the Clio template."], JSON.stringify(ok).slice(0, 400));
  const after = await stored(A);
  assertEquals([after.n, JSON.stringify(after.body.steps[0]), JSON.stringify(after.body.steps[2]), without(after.body, ["steps"])], [before.n + 1, JSON.stringify(before.body.steps[0]), JSON.stringify(before.body.steps[2]), without(before.body, ["steps"])],
    "steps 1 and 3 and every section are the same, byte for byte");
  assertEquals([after.body.steps[1].id, after.body.steps[1].text, after.body.steps[1].basis, after.body.steps[1].menu_path, after.body.steps.length], [step[1], "Send the closing letter from the Clio template.", "proposed", before.body.steps[1].menu_path, 3]);

  // A step is added next to it only when that was asked for
  script.push({ kind: "draft", reply: "I suggest a new step.", draft: { action: "add_after", steps: [{ text: "File the signed letter in the matter.", role: "Paralegal" }] } });
  const no = await chat(att, A, { message: "What is missing here?", focus: { kind: "step", step: step[1] } });
  assertEquals([no.kind, no.draft], ["answer", null], JSON.stringify(no));
  assert(no.reply.startsWith("I can change only Step 2: Send the closing letter from the Clio template. here."), no.reply);
  script.push({ kind: "draft", reply: "I suggest a new step.", draft: { action: "add_after", steps: [{ text: "File the signed letter in the matter.", role: "Paralegal", raci: { Paralegal: "R,A" } }], values: { purpose: "HACKED" } } });
  const add = await chat(att, A, { message: "After it is sent the letter is filed", focus: { kind: "step", step: step[1] }, action: "add_step", where: "after" });
  assertEquals([add.kind, add.draft.action, add.draft.where, add.draft.before, add.draft.after.steps.length, add.draft.after.steps[0].basis], ["draft", "add_steps", "after", { steps: [], anchor: step[1] }, 1, "proposed"], JSON.stringify(add));
  assert(sent.at(-1)!.messages.at(-1)!.content.includes("The member asked to add a step after this step"));
  const ok2 = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: add.draft.id })).body;
  const more = await stored(A);
  assertEquals([ok2.ok, more.n, more.body.steps.length, more.body.steps[2].text, JSON.stringify([more.body.steps[0], more.body.steps[1], more.body.steps[3]]), without(more.body, ["steps"])],
    [true, after.n + 1, 4, "File the signed letter in the matter.", JSON.stringify(after.body.steps), without(after.body, ["steps"])], "the new step sits after step 2, and the other steps and sections are the same");
  // Taken back: the step is gone again
  const back = (await call("POST", "/playbooks/chat/undo", att.token, { draft_id: add.draft.id, undo_token: ok2.undo_token })).body;
  assert(back.ok && sameDoc((await stored(A)).body, after.body), JSON.stringify(back).slice(0, 300));
});

Deno.test("a draft whose part changed is refused with the reason and the current words; an edit somewhere else does not stop it", async () => {
  script.push({ kind: "draft", reply: "I suggest a shorter step.", draft: { step: { text: "Email the closing letter from the Clio template." }, note: "Shorter" } });
  const d1 = (await chat(att, A, { message: "Skip the questions", focus: { kind: "step", step: step[1] } })).draft;
  script.push({ kind: "draft", reply: "I suggest a clearer purpose.", draft: { values: { purpose: "Close every matter the same way." } } });
  const d2 = (await chat(att, A, { message: "Write a clearer purpose", focus: { kind: "section", section: "purpose" } })).draft;
  assert(d1?.id && d2?.id);
  // Someone types over step 2
  await save(att, A, (b) => { b.steps[1].text = "Send the closing letter by certified mail."; });
  const before = await stored(A);
  const r = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: d1.id })).body;
  assertEquals([r.ok, r.reason, r.current_version, r.current.steps[0].text, r.label], [false, "changed", before.v, "Send the closing letter by certified mail.", "Step 2: Send the closing letter by certified mail."], JSON.stringify(r));
  assertEquals(r.message, "Step 2: Send the closing letter by certified mail. changed after Dela AI wrote this draft, so the draft was not added. Ask Dela AI to write it again.");
  assertEquals([(await stored(A)).n, (await one("select status from document_chat_drafts where id = $1", [d1.id])).status], [before.n, "stale"], "nothing was saved");
  assertEquals((await call("POST", "/playbooks/chat/apply", att.token, { draft_id: d1.id })).body.reason, "draft_closed");
  // The purpose was not touched since its draft: it is added, on top of the newer version
  const ok = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: d2.id })).body;
  const after = await stored(A);
  assertEquals([ok.ok, after.n, after.body.purpose, after.body.steps[1].text, without(after.body, ["purpose"])], [true, before.n + 1, "Close every matter the same way.", "Send the closing letter by certified mail.", without(before.body, ["purpose"])], JSON.stringify(ok).slice(0, 300));
  // A part that was changed again after it was added is not put back
  await save(att, A, (b) => { b.purpose = "Typed by hand."; });
  const n = (await stored(A)).n;
  const no = (await call("POST", "/playbooks/chat/undo", att.token, { draft_id: d2.id, undo_token: ok.undo_token })).body;
  assertEquals([no.ok, no.reason, no.current, (await stored(A)).n], [false, "changed", { purpose: "Typed by hand." }, n], JSON.stringify(no));
  // A step that was deleted
  script.push({ kind: "draft", reply: "I suggest this.", draft: { step: { text: "Approve the file for archiving in Clio." } } });
  const d3 = (await chat(att, B, { message: "Skip the questions", focus: { kind: "step", step: (await get(att, B)).body.steps[2].id } })).draft;
  await save(att, B, (b) => { b.steps.pop(); });
  const gone = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: d3.id })).body;
  assertEquals([gone.ok, gone.reason, gone.current, gone.message], [false, "changed", null, "That part is no longer in the document, so the draft was not added. Ask Dela AI to write it again."]);
});

Deno.test("\"Change it\" is another message about the draft: the new draft takes its place", async () => {
  script.push({ kind: "draft", reply: "I suggest naming the screen.", draft: { step: { text: "Check the trust balance on the Trust tab in Clio." }, note: "Name the screen" } });
  const d1 = (await chat(att, A, { message: "Skip the questions", focus: { kind: "step", step: step[0] } })).draft;
  assertEquals(d1.after.steps[0].person, mate.id, "inside the firm the card keeps the person beside the role");
  script.push({ kind: "draft", reply: "I suggest this wording instead.", draft: { step: { text: "Check that the trust balance is zero on the Trust tab in Clio." }, note: "Name the screen" } });
  const d2 = (await chat(att, A, { message: "Say that it must be zero", draft_id: d1.id })).draft;
  const asked = sent.at(-1)!.messages.at(-1)!.content;
  assert(asked.includes("The member wants this draft, which is not in the document yet, changed.") && asked.includes("Check the trust balance on the Trust tab in Clio.") && asked.includes("The part to work on is Step 1"), asked.slice(-600));
  assertEquals([d2.target.step, d2.after.steps[0].text, (await one("select status from document_chat_drafts where id = $1", [d1.id])).status], [step[0], "Check that the trust balance is zero on the Trust tab in Clio.", "replaced"]);
  assertEquals((await call("POST", "/playbooks/chat/apply", att.token, { draft_id: d1.id })).body.reason, "draft_closed");
  const ok = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: d2.id })).body;
  assertEquals([ok.ok, (await stored(A)).body.steps[0].person], [true, mate.id], "the person stays on the step when the draft is added");
});

Deno.test("the names of the firm's people never reach the AI", () => {
  assert(sent.length > 8);
  for (const s of sent) assert(!s.all.includes(mate.id) && !s.all.includes("Maria Lopez") && !s.all.includes("Vic Viewer"), "a person of the firm was sent to the AI: " + s.all.slice(0, 300));
  assert(sent.some((s) => s.all.includes("The firm's roles: Attorney (attorney), Paralegal (staff), Outsourced freelancer (freelancer). The firm's tools: Clio.")), "the firm's roles and tools go along");
});

Deno.test("the limits: free questions run out and Dela AI writes the draft instead; with no Dela AI actions left nothing is asked or counted", async () => {
  // A new chat for this. Step 125: a chat has no limit of its own, so the month is set to one more question
  assertEquals((await call("POST", "/playbooks/chat/clear", att.token, { id: A })).body, { ok: true });
  assertEquals((await call("GET", "/playbooks/chat?id=" + A, att.token)).body.messages, []);
  await setting("ai.conversation.free_questions_per_month", await freeCount(att) + 1);
  const u = await used(att), f = await freeCount(att);
  script.push({ kind: "question", reply: "The scope is one line.", question: "Which matters does this cover?" });
  const q1 = await chat(att, A, { message: "Help me with the scope", focus: { kind: "section", section: "scope" } });
  assertEquals([q1.kind, q1.free, q1.questions_left, (await used(att)).u - u.u, await freeCount(att) - f], ["question", true, 0, 0, 1], JSON.stringify(q1));
  // None left: Dela AI is told to write the draft, and says so in plain words
  script.push({ kind: "draft", reply: "I suggest saying which matters.", draft: { values: { scope: "Every family law matter the firm closes." }, assumed: ["It covers family law matters."] } });
  const d = await chat(att, A, { message: "Family law", focus: { kind: "section", section: "scope" } });
  assertEquals([d.kind, d.notice_code, d.notice, d.free, d.questions_left, d.draft.assumed], ["draft", "free_questions_used", "Dela AI has asked all its free questions for now, so it wrote this draft from what it knows. What it assumed is listed on the draft.", false, 0, ["It covers family law matters."]], JSON.stringify(d));
  assert(sent.at(-1)!.messages.at(-1)!.content.includes("Write the draft now, from what you know."));
  assertEquals([(await used(att)).u - u.u, await freeCount(att) - f], [CREDITS, 1], "the question was free and the draft is one Dela AI action");
  // A question that is too long to be a free question counts as an answer
  await setting("ai.conversation.free_questions_per_month", 60);
  await setting("ai.conversation.free_question_max_chars", 20);
  script.push({ kind: "question", reply: "This sentence is much longer than twenty characters.", question: "Who is it for?" });
  const long = await chat(att, A, { message: "And who is it for", focus: { kind: "section", section: "scope" } });
  assertEquals([long.kind, long.free, (await used(att)).u - u.u, await freeCount(att) - f], ["question", false, 2 * CREDITS, 1]);
  await setting("ai.conversation.free_question_max_chars", 700);

  // No Dela AI actions left: refused with the reason the app already uses, before the AI is asked
  const period = (await one("select dela_period_start('month') p")).p;
  const row = await one("select used from quota_usage where person_id = $1 and side = 'attorney' and feature_key = 'ai.runs' and period_start = $2", [att.id, period]);
  await pool.query("update quota_usage set used = 1000000 where person_id = $1 and side = 'attorney' and feature_key = 'ai.runs' and period_start = $2", [att.id, period]);
  try {
    const n = sent.length, msgs = await myMessages(), fq = await freeCount(att);
    const none = await chat(att, A, { message: "One more thing about the scope", focus: { kind: "section", section: "scope" } });
    assertEquals([none.ok, none.reason, sent.length - n, await myMessages() - msgs, await freeCount(att) - fq, (await used(att)).r], [false, "no_credits_left", 0, 0, 0, 0], JSON.stringify(none));
    // The question asked in code still works in a new chat: it costs nothing
    assertEquals((await call("POST", "/playbooks/chat/clear", att.token, { id: A })).body.ok, true);
    assertEquals((await chat(att, A, { message: "Make this more specific" })).kind, "question");
  } finally {
    await pool.query("update quota_usage set used = $3 where person_id = $1 and side = 'attorney' and feature_key = 'ai.runs' and period_start = $2", [att.id, period, row.used]);
  }
});

Deno.test("who may do what: a viewer gets answers only, someone who may not edit cannot add a draft, another firm's document is not_found", async () => {
  // A viewer: whatever the AI writes, an answer
  script.push({ kind: "draft", reply: "I suggest a clearer purpose.", draft: { values: { purpose: "HACKED" } } });
  const v = await chat(viewer, A, { message: "Skip the questions and change the purpose", focus: { kind: "section", section: "purpose" } });
  assertEquals([v.ok, v.kind, v.draft, v.question, v.questions_left], [true, "answer", null, null, null], JSON.stringify(v));
  assert(sent.at(-1)!.messages.at(-1)!.content.includes("This member can read the document and cannot change it."));
  assertEquals((await one("select count(*)::int n from document_chat_drafts where person_id = $1", [viewer.id])).n, 0);
  assertEquals((await call("GET", "/playbooks/chat?id=" + A, viewer.token)).body.can_edit, false);
  // Each member has a chat of their own
  assertEquals((await call("GET", "/playbooks/chat?id=" + A, mate.token)).body.messages, []);

  // An editor gets a draft, loses the right to edit, and cannot add it; with the right back, they can
  script.push({ kind: "draft", reply: "I suggest saying where it is saved.", draft: { values: { done_when: "The file is archived and the closing letter is in Clio." } } });
  const d = (await chat(mate, A, { message: "Skip the questions", focus: { kind: "section", section: "done_when" } })).draft;
  assert(d?.id);
  const before = await stored(A);
  await pool.query("update library_roles set role = 'viewer' where org_id = $1 and person_id = $2", [org, mate.id]);
  assertEquals((await call("POST", "/playbooks/chat/apply", mate.token, { draft_id: d.id })).body, { ok: false, reason: "not_allowed" });
  // Someone else of the firm cannot add another member's draft, and neither can another firm
  assertEquals((await call("POST", "/playbooks/chat/apply", att.token, { draft_id: d.id })).status, 404);
  assertEquals((await call("POST", "/playbooks/chat/apply", other.token, { draft_id: d.id })).status, 404);
  assertEquals((await stored(A)).n, before.n);
  await pool.query("update library_roles set role = 'editor' where org_id = $1 and person_id = $2", [org, mate.id]);
  const ok = (await call("POST", "/playbooks/chat/apply", mate.token, { draft_id: d.id })).body;
  assertEquals([ok.ok, (await stored(A)).n], [true, before.n + 1]);
  // Taken off the Library after adding it: no undo
  await pool.query("update library_roles set role = 'viewer' where org_id = $1 and person_id = $2", [org, mate.id]);
  assertEquals((await call("POST", "/playbooks/chat/undo", mate.token, { draft_id: d.id, undo_token: ok.undo_token })).body, { ok: false, reason: "not_allowed" });
  await pool.query("update library_roles set role = 'editor' where org_id = $1 and person_id = $2", [org, mate.id]);

  // Another firm: the document is not there for them, in any of the calls
  const n = sent.length;
  const x = await chat(other, A, { message: "What does this say?" });
  assertEquals([x.ok, x.reason, sent.length - n], [false, "not_found", 0], JSON.stringify(x));
  assertEquals((await chat(other, A, { start: true, focus: { kind: "step", step: step[0] } })).reason, "not_found");
  assertEquals((await call("GET", "/playbooks/chat?id=" + A, other.token)).body.reason, "not_found");
  assertEquals((await one("select count(*)::int n from document_chats where person_id = $1", [other.id])).n, 0);

  // Removing an "Attorney decides" flag is for the administrator only, as with a suggested edit
  script.push({ kind: "draft", reply: "I suggest letting the paralegal decide.", draft: { values: { decisions: [{ if: "something is unusual", then: "Send it to the attorney.", attorney_decides: false, escalate_to: "Attorney" }] } } });
  const w = await chat(mate, A, { message: "Skip the questions", focus: { kind: "decision", ref: "1" } });
  assertEquals([w.kind, w.removes_review, w.draft.removes_review, w.focus.section, w.focus.label], ["draft", true, true, "decisions", "Decision 1: something is unusual"], JSON.stringify(w));
  assertEquals((await call("POST", "/playbooks/chat/apply", mate.token, { draft_id: w.draft.id })).body.reason, "administrator_only");
});

Deno.test("a finding of the review opens the same chat: its words go to the AI with its part", async () => {
  script.push({ kind: "question", reply: "The review found that step 3 does not say where the approval is recorded.", question: "Where does the attorney record the approval?" });
  const r = await chat(att, A, { start: true, focus: { kind: "finding", step: step[2], text: "Step 3 does not say where the approval is recorded.", ref: "f1" } });
  assertEquals([r.kind, r.focus.kind, r.focus.step, r.focus.label, r.focus.text], ["question", "finding", step[2], "Review finding: Step 3 does not say where the approval is recorded.", "Step 3 does not say where the approval is recorded."], JSON.stringify(r));
  const last = sent.at(-1)!.messages.at(-1)!.content;
  assert(last.includes("The member wants to fix this finding of the review: \"Step 3 does not say where the approval is recorded.\"") && last.includes("Change only this step."));
  // Sensitive data in what is sent along is stopped as in any message
  await pool.query("update feature_switches set state = 'everyone' where key = 'client_details_allowed'");
  const n = sent.length;
  const stop = await chat(att, A, { message: "The client's SSN is 123-45-6789", focus: { kind: "step", step: step[2] } });
  assertEquals([stop.ok, stop.reason, sent.length - n], [false, "sensitive_data", 0], JSON.stringify(stop));
  await pool.query("update feature_switches set state = 'off' where key = 'client_details_allowed'");
});

Deno.test("teardown: the switches and settings are put back", async () => {
  for (const x of was.switches) await pool.query("update feature_switches set state = $2 where key = $1", [x.key, x.state]);
  for (const x of was.settings) await setting(x.key, x.value);
  assertEquals((await pool.query("select key, state from feature_switches where key = any($1::text[]) order by key", [SWITCHES])).rows, [...was.switches].sort((a, b) => a.key.localeCompare(b.key)));
  await pool.end();
});
