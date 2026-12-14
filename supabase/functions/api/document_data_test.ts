// Step 119h, the data under the document page (the plan of 2026-12-12, sections R and V to AA): roles with a member
// category and one rename for the whole document, time rules, related documents, triggers that point at another
// document, a person of the firm beside a role, the pickers and the checks. The first tests read the model alone; the
// rest go through the real api and database. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/document_data_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { memberBlock } from "../../../tests/lib/bd_ids.ts";
import "../../../tests/lib/doc_limits.ts"; // the limits from the Decision Sheet, for the checks that read the model alone
import { blocks, carryPeople, checkDoc, docRefs, docToCsv, docToDocx, docToHtml, docToMarkdown, gigPart, keepSources, normalizeDoc, peopleIn, removeRole, renameRole, roleUses, rolesOnly, sameDoc, stepPoints,
  syncOldFields, timeRuleSentence, triggerSentence, withoutMirrors, type CheckContext, type DocBody, type DocMeta } from "./lib/documents/model.ts";
import { buildPacket } from "./lib/documents/reviewer.ts";

const P1 = "11111111-1111-4111-8111-111111111111", P2 = "22222222-2222-4222-8222-222222222222", D1 = "33333333-3333-4333-8333-333333333333", D2 = "44444444-4444-4444-8444-444444444444";
const CC: CheckContext = { systems: [], maxWords: 900, maxConsulted: 2, kpiMin: 3, kpiMax: 5, skipped: [] };
const META: DocMeta = { version: 1, date: "2026-12-12", status: "approved", firm: "Doc Legal", doc_id: "CLS-01", last_reviewed: "", next_review: "", changes: [] };
// A document as it was saved before step 119h: no ids, no lists, a plain Trigger and Timing, links without a kind
const OLD = (): any => ({ schema: 2, type: "sop", title: "Close a matter", lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close the file.", scope: "All matters.", trigger: "The final invoice is paid.", before_you_start: ["Access to Clio"],
  steps: [{ text: "Check the trust balance in Clio.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } }, { text: "Send the closing letter.", role: "Paralegal", raci: { Paralegal: "R,A" } },
    { text: "Approve the file for archiving.", role: "Attorney", raci: { Attorney: "R,A" }, attorney_decides: true }],
  decisions: [{ if: "the trust balance is not zero", then: "Hold the closing letter.", attorney_decides: true, escalate_to: "Supervising attorney" }],
  timing: "Send the closing letter the same day the final invoice is paid.", timing_rule: { name: "Firm policy 4", link: "https://example.org/policy", verify_by: "2027-01-31" },
  quality_check: ["The trust balance is zero"], quality_reviewer_role: "Attorney", done_when: "The file is archived.", saved_in: "Clio",
  related_links: [{ label: "Closing letter template", url: "https://example.org/template" }, { label: "Open a matter", url: "MAT-01" }] });

Deno.test("an older document reads as before: the older fields are untouched, and the lists say the same in words", () => {
  const b = normalizeDoc(OLD());
  const old = OLD();
  for (const k of ["title", "purpose", "scope", "trigger", "timing", "done_when", "saved_in", "owner_role", "quality_reviewer_role", "before_you_start", "quality_check"] as const) assertEquals((b as any)[k], (old as any)[k], k);
  assertEquals(b.timing_rule, { name: "Firm policy 4", link: "https://example.org/policy", verify_by: "2027-01-31" }, "the older verify-by date stays in the document");
  assertEquals(b.steps.map((st) => [st.text, st.role, st.raci]), old.steps.map((st: any) => [st.text, st.role, st.raci]));
  assertEquals(b.related_links, [{ label: "Closing letter template", url: "https://example.org/template", kind: "with" }, { label: "Open a matter", url: "MAT-01", kind: "with" }], "older links read as \"Used with this\"");
  // The Timing sentence is the first rule's "Do this", the rule and link its source; the Trigger sentence the first trigger
  assertEquals(b.time_rules.length, 1);
  assertEquals([b.time_rules[0].do, b.time_rules[0].source, b.time_rules[0].after, b.time_rules[0].unit, b.time_rules[0].hard], ["Send the closing letter the same day the final invoice is paid.", { name: "Firm policy 4", link: "https://example.org/policy" }, { kind: "text", text: "", step: "" }, "", false]);
  assert(!JSON.stringify(b.time_rules).includes("2027-01-31"), "the verify-by date is not used by the time rules");
  assertEquals(b.triggers.map((g) => [g.kind, g.text]), [["event", "The final invoice is paid."]]);
  assertEquals([b.no_deadlines, b.time_rules_recheck_months, b.role_categories], [false, null, {}]);
  // "Escalate to" typed by hand joins the roles
  assertEquals(b.roles, ["Attorney", "Paralegal", "Supervising attorney"]);
  assertEquals(b.role_kinds["Supervising attorney"], "attorney");
  // Every step has an id, the same on every read, so a read never differs from the read before it
  assert(b.steps.every((st) => /^s[a-z0-9]+$/.test(st.id)) && new Set(b.steps.map((st) => st.id)).size === 3);
  assertEquals(normalizeDoc(OLD()), b, "two reads of the same older document are the same");
  assertEquals(normalizeDoc(JSON.parse(JSON.stringify(b))), b, "what was read reads the same again");
  // A save of what was read changes nothing (the existing page sends the whole body back)
  const again = syncOldFields(b, normalizeDoc(JSON.parse(JSON.stringify(b))), JSON.parse(JSON.stringify(b)));
  assert(sameDoc(again.body, b) && again.kept.length === 0, "an older document saved as it was read is the same document");
  assert(sameDoc(syncOldFields(null, b, OLD()).body, b), "and so is its first save");
  // The Word, web and text files say what they said, less the verify-by date
  const md = docToMarkdown(b, META);
  assert(md.includes("Send the closing letter the same day the final invoice is paid. Rule: Firm policy 4 https://example.org/policy") && !md.includes("verify by"), md);
  assert(md.includes("- Closing letter template (https://example.org/template)") && md.includes("The final invoice is paid."));
  // No person, no check about people or links, and Timing still counts as filled in
  const chk = checkDoc(b, CC);
  assertEquals(chk.items.find((i) => i.id === "time_rules")?.status, "pass");
  assert(!chk.items.some((i) => ["hard_sources", "linked_docs", "people", "time_rule_steps"].includes(i.id)), "checks that do not apply are not listed");
  assert(!String(chk.items.find((i) => i.id === "sections")?.detail).includes("Timing"));
});

Deno.test("a save from an older browser build keeps every new field, and its Timing and Trigger edits are taken", () => {
  const stored = syncOldFields(null, normalizeDoc({ ...OLD(), roles: ["Attorney", "Paralegal", { name: "Law clerk", category: { top: "p12", sub: "s340" } }], time_rules_recheck_months: 6, owner_person: P1, quality_reviewer_person: P2,
    steps: OLD().steps.map((st: any, i: number) => ({ ...st, id: "step" + i, ...(i === 0 ? { person: P1 } : {}) })), decisions: [{ ...OLD().decisions[0], escalate_person: P2 }],
    related_links: [{ label: "Open a matter", url: "", kind: "before", doc: D1 }, { label: "Closing letter template", url: "https://example.org/template", kind: "with" }] })).body;
  assertEquals(stored.role_categories, { "Law clerk": { top: "p12", sub: "s340" } });
  // The older build holds the whole body it was given, changes what it knows, and sends all of it back
  const sent: any = JSON.parse(JSON.stringify(stored));
  sent.timing = "Send the closing letter within 2 days."; sent.trigger = "The client pays the final invoice."; sent.purpose = "Close the file the same way every time.";
  // ...and it builds the links again from its two boxes (a name and an address), without a kind
  sent.related_links = stored.related_links.map((l) => ({ label: l.label, url: l.url }));
  const out = syncOldFields(stored, normalizeDoc(sent), sent);
  assertEquals(out.kept, []);
  const b = out.body;
  assertEquals([b.role_categories, b.time_rules_recheck_months, b.owner_person, b.quality_reviewer_person, b.steps[0].person, b.steps.map((st) => st.id), b.decisions[0].escalate_person],
    [{ "Law clerk": { top: "p12", sub: "s340" } }, 6, P1, P2, P1, ["step0", "step1", "step2"], P2], "nothing new is lost");
  assertEquals(b.related_links, stored.related_links, "a link sent back without its kind keeps its kind and its document");
  assertEquals([b.timing, b.time_rules.length, b.time_rules[0].do, b.time_rules[0].id, b.time_rules[0].source.name], ["Send the closing letter within 2 days.", 1, "Send the closing letter within 2 days.", stored.time_rules[0].id, "Firm policy 4"], "the older Timing box edits the one plain rule");
  assertEquals([b.trigger, b.triggers.map((g) => g.text), b.triggers[0].id], ["The client pays the final invoice.", ["The client pays the final invoice."], stored.triggers[0].id]);
  assertEquals(b.timing_rule?.verify_by, "2027-01-31");

  // Once the lists hold more than one plain sentence, the older boxes cannot change them: the lists stay and say so
  const rich = syncOldFields(b, normalizeDoc({ ...b, time_rules: [{ id: "r1", after: { kind: "text", text: "the respondent is served" }, amount: 30, unit: "days", do: "File the response.", who: "Paralegal", hard: true, source: { name: "Cal. Fam. Code 2020", link: "https://example.org/code" } },
    { id: "r2", after: { kind: "step", step: "step1" }, unit: "same_day", do: "Archive the file." }], triggers: [{ kind: "event", text: "The final invoice is paid." }, { kind: "document", doc: D1, step: "abc", title: "Bill a matter", code: "BIL-02", step_no: 6, step_text: "Send the final invoice." }] })).body;
  assertEquals(rich.timing, "After the respondent is served, within 30 days: File the response. (Hard deadline, Paralegal)\nAfter step 2, the same day: Archive the file.", "the older Timing text is written from the rules");
  // The Word, web and text files print each rule as its own sentence, each with where it comes from
  const mdRich = docToMarkdown(rich, META);
  assert(mdRich.includes("After the respondent is served, within 30 days: File the response. (Hard deadline, Paralegal) Rule: Cal. Fam. Code 2020 https://example.org/code\nAfter step 2, the same day: Archive the file.\n"), mdRich);
  assert(docToMarkdown(normalizeDoc({ ...b, time_rules: [], no_deadlines: true }), META).includes("**Timing**\n\nNo deadlines apply.\n"), "a document with no deadlines says so in its files");
  assertEquals(rich.trigger, "The final invoice is paid.; or Step 6, Send the final invoice, of Bill a matter (BIL-02) is done.");
  assertEquals(rich.timing_rule, { name: "Cal. Fam. Code 2020", link: "https://example.org/code", verify_by: "2027-01-31" }, "the first source is the older rule; the verify-by date stays stored");
  const typed: any = JSON.parse(JSON.stringify(rich)); typed.timing = "Something else."; typed.trigger = "Another start.";
  const kept = syncOldFields(rich, normalizeDoc(typed), typed);
  assertEquals(kept.kept, ["Timing", "Trigger"]);
  assertEquals([kept.body.time_rules, kept.body.triggers, kept.body.timing, kept.body.trigger], [rich.time_rules, rich.triggers, rich.timing, rich.trigger], "the lists win, and nothing in them is lost");
  // Taking every rule out empties the older text too; "No deadlines apply" says so in words
  assertEquals(syncOldFields(rich, normalizeDoc({ ...rich, time_rules: [] })).body.timing, "");
  const none = syncOldFields(rich, normalizeDoc({ ...rich, time_rules: [], no_deadlines: true })).body;
  assertEquals([none.timing, none.time_rules, none.no_deadlines], ["No deadlines apply.", [], true]);
  assertEquals(checkDoc(none, CC).items.find((i) => i.id === "time_rules")?.status, "pass");
  assertEquals(normalizeDoc(JSON.parse(JSON.stringify(none))).time_rules, [], "\"No deadlines apply\" is not read as a rule");
  // What an AI is given leaves out a list that only repeats its sentence, so a sentence the AI changes is taken
  const forAi: any = withoutMirrors(b);
  assert(!("time_rules" in forAi) && !("triggers" in forAi) && "time_rules" in (withoutMirrors(rich) as any));
  forAi.timing = "Within 1 business day.";
  assertEquals(syncOldFields(b, normalizeDoc(forAi), forAi).body.time_rules.map((r) => r.do), ["Within 1 business day."]);
});

Deno.test("roles: one list, a category kept beside the name, one rename for the whole document, and who uses a role", () => {
  const b = normalizeDoc({ ...OLD(), type: "workflow", process_owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], role_categories: { Paralegal: { top: "p3", sub: "s31" }, Attorney: { top: "nope" }, Ghost: { top: "p9" } },
    time_rules: [{ do: "Calendar it.", who: "Paralegal" }], kpis: [{ name: "Days to close", owner_role: "Paralegal" }], exceptions_role: "Paralegal",
    decisions: [{ if: "x", then: "y", escalate_to: "paralegal" }, { if: "a", then: "b", escalate_to: "Office manager" }] });
  assertEquals(b.role_categories, { Paralegal: { top: "p3", sub: "s31" } }, "only a real category of a role the document has is kept");
  assertEquals([b.decisions[0].escalate_to, b.roles], ["Paralegal", ["Attorney", "Paralegal", "Office manager"]], "a spelling that differs only in capitals takes the list's; a new one is added");
  const u = roleUses(b, "Paralegal");
  assertEquals([u.steps, u.raci, u.decisions, u.time_rules, u.kpis, u.owner, u.process_owner, u.quality_reviewer, u.exceptions, u.total], [[1, 2], [1, 2], [1], [1], [1], true, true, false, true, 8]);
  assertEquals(roleUses(b, "Office manager").total, 1);
  const r = renameRole(b, "Paralegal", "Senior paralegal");
  assertEquals(roleUses(r, "Paralegal").total, 0, "the old name is used nowhere");
  assertEquals(roleUses(r, "Senior paralegal"), { ...u });
  assertEquals([r.roles, r.role_kinds["Senior paralegal"], r.role_categories, r.steps[0].raci, r.owner_role, r.process_owner_role, r.time_rules[0].who, r.kpis[0].owner_role, r.exceptions_role, r.decisions[0].escalate_to],
    [["Attorney", "Senior paralegal", "Office manager"], "staff", { "Senior paralegal": { top: "p3", sub: "s31" } }, { "Senior paralegal": "R", Attorney: "A" }, "Senior paralegal", "Senior paralegal", "Senior paralegal", "Senior paralegal", "Senior paralegal", "Senior paralegal"]);
  assert(!JSON.stringify(r).includes("\"Paralegal\""), "no place still says the old name");
  // Renaming onto a role the document already has makes them one: the chart's letters are put together
  const m = renameRole(b, "Paralegal", "Attorney");
  assertEquals([m.roles, m.steps[0].raci, m.steps[1].raci], [["Attorney", "Office manager"], { Attorney: "R,A" }, { Attorney: "R,A" }]);
  // Taking a role off: someone takes over, or its places are left empty
  assertEquals(roleUses(removeRole(b, "Paralegal", "Office manager"), "Office manager").total, 9);
  const gone = removeRole(b, "Office manager");
  assertEquals([gone.roles, gone.decisions[1].escalate_to], [["Attorney", "Paralegal"], ""]);
  // A full list takes no more roles from "Escalate to" (the limit of 20 stays), and the decision keeps its words
  const full = normalizeDoc({ ...OLD(), roles: Array.from({ length: 20 }, (_, i) => "Role " + (i + 1)), decisions: [{ if: "x", then: "y", escalate_to: "One more" }] });
  assertEquals([full.roles.length, full.roles.includes("One more"), full.decisions[0].escalate_to], [20, false, "One more"]);
  assertEquals(normalizeDoc({ ...OLD(), roles: ["A".repeat(80)] }).roles[0].length, 60);
});

Deno.test("time rules and triggers: what is kept, how they read, and a step reference that follows the step", () => {
  const b = syncOldFields(null, normalizeDoc({ ...OLD(), steps: OLD().steps.map((st: any, i: number) => ({ ...st, id: "st" + i })), time_rules_recheck_months: 12,
    time_rules: [{ after: { kind: "step", step: "st2" }, amount: 2, unit: "business_days", do: "Archive the file.", who: "Paralegal", who_person: P1, basis: "proposed" },
      { after: "the client signs", amount: 1, unit: "weeks", do: "Send the welcome packet." }, { after: { kind: "trigger" }, amount: 3, unit: "fortnights", do: "Call the client." },
      { after: { kind: "text", text: "the hearing" }, amount: 0, unit: "hours", hard: true }, {}, { unit: "same_day", do: "" }],
    triggers: ["A matter ends", { kind: "document", doc: D1, step: "x9", title: "Bill a matter", code: "BIL-02", step_no: 6, step_text: "Send the final invoice." }, { kind: "document", doc: "not-an-id" }, { kind: "document", doc: D2, title: "Open a matter" }] })).body;
  assertEquals(b.time_rules.map((r) => [r.after.kind, r.after.text || r.after.step, r.amount, r.unit, r.do, r.who, r.who_person ?? "", r.hard, r.basis ?? ""]), [
    ["step", "st2", 2, "business_days", "Archive the file.", "Paralegal", P1, false, "proposed"], ["text", "the client signs", 1, "weeks", "Send the welcome packet.", "", "", false, ""],
    ["trigger", "", null, "", "Call the client.", "", "", false, ""], ["text", "the hearing", null, "", "", "", "", true, ""], ["text", "", null, "same_day", "", "", "", false, ""]], "an unknown unit or a number that is not above zero is not kept; an empty rule is dropped");
  assert(new Set(b.time_rules.map((r) => r.id)).size === 5 && b.time_rules.every((r) => r.id));
  assertEquals(b.time_rules.map((r) => timeRuleSentence(r, b)), ["After step 3, within 2 business days: Archive the file. (Paralegal)", "After the client signs, within 1 week: Send the welcome packet.", "After the trigger: Call the client.", "After the hearing. (Hard deadline)", "The same day."]);
  assertEquals(b.triggers.map(triggerSentence), ["A matter ends", "Step 6, Send the final invoice, of Bill a matter (BIL-02) is done.", "Open a matter is completed."], "no step means the whole document");
  assertEquals(b.triggers.map((g) => [g.kind, g.doc, g.step]), [["event", "", ""], ["document", D1, "x9"], ["document", D2, ""]]);
  assertEquals(docRefs(b), [D1, D2]);
  // The steps are moved: the rule still points at the same step, under its new number
  const moved = syncOldFields(b, normalizeDoc({ ...b, steps: [b.steps[2], b.steps[0], b.steps[1]] })).body;
  assertEquals([moved.steps.map((st) => st.id), timeRuleSentence(moved.time_rules[0], moved), moved.timing.split("\n")[0]], [["st2", "st0", "st1"], "After step 1, within 2 business days: Archive the file. (Paralegal)", "After step 1, within 2 business days: Archive the file. (Paralegal)"]);
  assertEquals(stepPoints(moved).map((x) => [x.id, x.no]), [["st2", 1], ["st0", 2], ["st1", 3]]);
  // A reworded step keeps its id; an AI answer without ids gets them back for the steps it kept word for word
  const reworded = normalizeDoc({ ...b, steps: b.steps.map((st, i) => (i === 0 ? { ...st, text: "Check the trust ledger in Clio." } : st)) });
  assertEquals(reworded.steps.map((st) => st.id), ["st0", "st1", "st2"]);
  const fromAi = keepSources(b, normalizeDoc({ ...b, steps: b.steps.map(({ id: _id, ...st }) => st) }));
  assertEquals(fromAi.steps.map((st) => st.id), ["st0", "st1", "st2"]);
  // The step is deleted: the rule says so and the checklist flags it; a hard deadline needs its source
  const cut = normalizeDoc({ ...b, steps: b.steps.slice(0, 2) });
  assertEquals(timeRuleSentence(cut.time_rules[0], cut), "After a step that no longer exists, within 2 business days: Archive the file. (Paralegal)");
  const items = checkDoc(cut, CC).items;
  assertEquals([items.find((i) => i.id === "time_rule_steps")?.status, items.find((i) => i.id === "hard_sources")?.status, items.find((i) => i.id === "hard_sources")?.detail.includes("Time rule 4")], ["attention", "attention", true]);
  assertEquals(checkDoc(normalizeDoc({ ...b, time_rules: [{ do: "File it.", hard: true, source: { name: "FRCP 12" } }] }), CC).items.find((i) => i.id === "hard_sources")?.status, "pass");
  // A document with steps and no time rule is asked for one, as a suggestion
  const empty = checkDoc(normalizeDoc({ ...OLD(), timing: "", timing_rule: null }), CC);
  assertEquals([empty.items.find((i) => i.id === "time_rules")?.status, empty.blocking], ["attention", 0]);
  // The checks about other documents and about people, from facts the api gives
  const linked = normalizeDoc({ ...b, related_links: [{ label: "Onboard the client", kind: "next", doc: D2 }], owner_person: P2 });
  const flagged = checkDoc(linked, { ...CC, links: { [D1]: { open: true, status: "approved", steps: ["other"] }, [D2]: { open: true, status: "archived", steps: [] } }, members: [P1] }).items;
  const ld = flagged.find((i) => i.id === "linked_docs")!;
  assert(ld.status === "attention" && ld.detail.includes("\"Onboard the client\" under Related links") && ld.detail.includes("a step of the trigger \"Bill a matter\"") && ld.detail.includes("the trigger \"Open a matter\""), ld.detail);
  assertEquals([flagged.find((i) => i.id === "people")?.status, flagged.find((i) => i.id === "people")?.detail.includes("Owner"), flagged.find((i) => i.id === "people")?.detail.includes("Time rule")], ["attention", true, false]);
  const fine = checkDoc(linked, { ...CC, links: { [D1]: { open: true, status: "approved", steps: ["x9"] }, [D2]: { open: true, status: "draft", steps: [] } }, members: [P1, P2] }).items;
  assertEquals([fine.find((i) => i.id === "linked_docs")?.status, fine.find((i) => i.id === "people")?.status], ["pass", "pass"]);
  assertEquals(checkDoc(linked, { ...CC, links: {} }).items.find((i) => i.id === "linked_docs")?.status, "attention", "a document that cannot be opened is flagged");
});

Deno.test("people stay inside the firm: one function takes them off, and every way out uses it", () => {
  const b = syncOldFields(null, normalizeDoc({ ...OLD(), owner_person: P1, quality_reviewer_person: P2, steps: OLD().steps.map((st: any, i: number) => ({ ...st, id: "st" + i, person: i === 1 ? P2 : P1 })),
    decisions: [{ ...OLD().decisions[0], escalate_person: P1 }], time_rules: [{ do: "Calendar it.", who: "Paralegal", who_person: P2 }], roles: ["Attorney", "Paralegal", "Outsourced freelancer"] })).body;
  assertEquals(peopleIn(b).map((x) => x.where), ["Owner", "Reviewed by", "Step 1", "Step 2", "Step 3", "Decision 1 (Escalate to)", "Time rule 1 (Who)"]);
  assertEquals(normalizeDoc({ ...OLD(), owner_person: "Maria Lopez", steps: [{ text: "Do it.", person: "not-an-id" }] }).owner_person, undefined, "a person is an id, never a name");
  assertEquals(peopleIn(normalizeDoc({ ...OLD(), quality_reviewer_role: "", quality_reviewer_person: P1, steps: [{ text: "Do it.", person: P1 }], decisions: [{ if: "x", then: "y", escalate_person: P1 }], time_rules: [{ do: "z", who_person: P1 }] })), [], "a person always stands beside a role");
  const out = rolesOnly(b);
  const has = (v: unknown) => JSON.stringify(v).includes(P1) || JSON.stringify(v).includes(P2);
  assert(has(b) && !has(out) && peopleIn(out).length === 0, "no person is left");
  assertEquals([out.owner_role, out.quality_reviewer_role, out.steps.map((st) => st.role), out.decisions[0].escalate_to, out.time_rules[0].who], [b.owner_role, b.quality_reviewer_role, b.steps.map((st) => st.role), b.decisions[0].escalate_to, "Paralegal"], "the roles stay");
  assert(has(b), "the document itself is not changed");
  assertEquals(peopleIn(rolesOnly(b, (p) => p === P1)).map((x) => x.person), [P1, P1, P1, P1], "on a save, only the people of the firm stay");
  // The freelancer's read-only copy and the gig draft are made from gigPart
  const part = gigPart(b);
  assert(part.ok && part.steps.length === 3 && !has(part), "what a gig hands over names roles only");
  // The AI review reads the packet
  assert(!has(buildPacket(b, "")), "the reviewer's packet names roles only");
  // Exports
  assert(!has(blocks(b, META)) && !has(docToMarkdown(b, META)) && !has(docToHtml(b, META)) && !has(docToCsv(b)), "no file names a person");
  assert(!new TextDecoder("latin1").decode(docToDocx(b, META)).includes(P1));
  // After an AI edit (the AI never saw the people) each person is back where the role is still the same
  const ai = normalizeDoc({ ...JSON.parse(JSON.stringify(out)), purpose: "Close the file well.", steps: out.steps.map((st, i) => (i === 1 ? { ...st, role: "Attorney" } : st)) });
  const back = carryPeople(b, ai);
  assertEquals([back.owner_person, back.quality_reviewer_person, back.steps.map((st) => st.person ?? ""), back.decisions[0].escalate_person, back.time_rules[0].who_person], [P1, P2, [P1, "", P1], P1, P2]);
});

// ---------- Through the api and the database ----------
const LAWFECTA = "sk-lawfecta" + "E".repeat(40); // rules-ok: a made-up test key
const prompts: string[] = [];
let draftAnswer: Record<string, unknown> = {};
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
    prompts.push(system + "\n" + user);
    let out: unknown = {};
    if (system.includes("document assistant inside Lawfecta, writing one")) out = draftAnswer;
    else if (system.includes("fixing a law firm document")) { const d = JSON.parse(user.split("The document:\n")[1].split("\n\n")[0]); d.purpose = "Close the file the same way every time."; out = { document: d, notices: [] }; }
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
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
const BD = await memberBlock(); // this file's own website member numbers (tests/lib/bd_ids.ts)
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `data${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const R = (raci: Record<string, string>, text: string, extra: Record<string, unknown> = {}) => ({ text, raci, role: Object.keys(raci)[0], ...extra });
const sopDraft = (title: string, lifecycle: string, steps: string[]) => ({ document: { type: "sop", title, lifecycle, owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Do " + title.toLowerCase() + ".", scope: "Every matter.",
  trigger: "The work is asked for.", before_you_start: ["Access to Clio"], timing: "Within 1 business day.", quality_check: ["The result is in the matter notes"], done_when: "The result is recorded.", saved_in: "Clio",
  related_links: [{ label: "Matter checklist", url: "" }], decisions: [{ if: "something is unusual", then: "Send it to the attorney.", attorney_decides: true, escalate_to: "Attorney" }],
  steps: steps.map((t, i) => R(i === steps.length - 1 ? { Attorney: "R,A" } : { Paralegal: "R,A" }, t, { menu_path: "Clio > Matters" })) }, questions: [], notices: [] });
async function draft(who: M, o: string, title: string, lifecycle: string, steps: string[], rid: string): Promise<string> {
  draftAnswer = sopDraft(title, lifecycle, steps);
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

let att: M, mate: M, viewer: M, other: M, solo: M, fl: M;
let org = "", org2 = "", A = "", B = "", C = "", X = "";
const firmBody = (owner: M) => ({ size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] },
  roles: [{ name: "Attorney", kind: "attorney", person_id: owner.id }, { name: "Paralegal", kind: "staff" }, { name: "Outsourced freelancer", kind: "freelancer" }] });

Deno.test("setup", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key in ('document_standard', 'playbook_library', 'flex_gigs', 'engagements', 'ai_generation', 'profiles', 'library_areas', 'document_editor_v2')");
  await pool.query("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
  att = await member(1, "att_business", "Ada Owner"); mate = await member(2, "att_free", "Maria Lopez"); viewer = await member(3, "att_free", "Vic Viewer");
  other = await member(4, "att_pro", "Otto Other"); solo = await member(5, "att_free", "Sol Solo"); fl = await member(6, "fl_plus", "Fran Free");
  for (const m of [att, other]) {
    await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Data Legal\",\"practice_areas\":[\"Family law\"]}', '{}', 100)", [m.id]);
    await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [m.id, "E" + m.bd]);
    await pool.query("select dela_profile_refresh($1, 'attorney')", [m.id]);
  }
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"Fran\"}', '{}', 100, now())", [fl.id]);
  await pool.query("select dela_profile_refresh($1, 'freelancer')", [fl.id]);
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  org2 = (await one("select dela_side_org($1, 'attorney') o", [other.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member'), ($1, $3, 'member') on conflict do nothing", [org, mate.id, viewer.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $4), ($1, $3, 'viewer', $4)", [org, mate.id, viewer.id, att.id]);
  assertEquals((await call("POST", "/documents/firm", att.token, firmBody(att))).body.ok, true);
  assertEquals((await call("POST", "/documents/firm", other.token, firmBody(other))).body.ok, true);
  A = await draft(att, org, "Close a matter", "CLS", ["Check the trust balance in Clio.", "Send the closing letter.", "Approve the file for archiving."], "a1");
  B = await draft(att, org, "Bill a matter", "BIL", ["Review the time entries in Clio.", "Send the final invoice.", "Approve the write-offs."], "b1");
  C = await draft(att, org, "Archive the file", "CLS", ["Scan the paper file.", "Move the matter to the archive.", "Approve the destruction date."], "c1");
  X = await draft(other, org2, "Secret merger intake", "INT", ["Log the inquiry.", "Run the conflict check.", "Approve the intake."], "x1");
  // With areas on, a document needs its area before it is approved
  await pool.query("update playbooks set area_key = (select key from library_area_catalog where default_enabled order by sort limit 1) where org_id = any ($1::uuid[])", [[org, org2]]);
});

Deno.test("an existing document saved through the existing save comes back the same", async () => {
  const before = await get(att, A);
  assertEquals(before.check.blocking, 0, JSON.stringify(before.check.items.filter((i: any) => i.status !== "pass")));
  assertEquals([before.body.triggers.map((g: any) => g.text), before.body.time_rules.map((r: any) => r.do), before.body.related_links], [[before.body.trigger], [before.body.timing], [{ label: "Matter checklist", url: "", kind: "with" }]]);
  // The page sends back exactly what it was given
  const r = (await call("POST", "/playbooks/save", att.token, { id: A, base_version: before.playbook.version, body: before.body, note: "" })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  const after = await get(att, A);
  assertEquals(after.body, before.body, "the body is the same, field for field");
  assertEquals(after.check.items, before.check.items);
  // The working copy of the same words holds nothing
  const w = (await call("POST", "/playbooks/working", att.token, { id: A, base_version: after.playbook.version, body: after.body })).body;
  assertEquals(w.ok, true, JSON.stringify(w));
  // A body as an older build would have built it from scratch (no ids, no lists) reads the same too
  const { triggers: _t, time_rules: _r, role_categories: _c, no_deadlines: _n, time_rules_recheck_months: _m, ...bare } = after.body;
  bare.steps = bare.steps.map(({ id: _id, ...st }: any) => st);
  bare.related_links = bare.related_links.map((l: any) => ({ label: l.label, url: l.url }));
  assertEquals((await call("POST", "/playbooks/save", att.token, { id: A, base_version: after.playbook.version, body: bare, note: "" })).body.ok, true);
  assertEquals((await get(att, A)).body, before.body, "and nothing new is lost or changed by it");
});

Deno.test("the Library picker and a document's steps: only what the caller may open, never another firm's", async () => {
  const all = (await call("GET", "/documents/picker?org=" + org, att.token)).body;
  assertEquals([all.ok, all.documents.map((d: any) => d.title).sort()], [true, ["Archive the file", "Bill a matter", "Close a matter"]]);
  const hit = (await call("GET", "/documents/picker?org=" + org + "&q=bill%20sop&exclude=" + A, att.token)).body.documents;
  assertEquals(hit.map((d: any) => [d.title, d.doc_type, d.type_label, d.code, d.status, d.approved]), [["Bill a matter", "sop", "SOP", "BIL-01", "draft", false]]);
  const area = (await one("select c.key, c.label from library_area_catalog c where c.default_enabled order by c.sort limit 1"));
  assertEquals([hit[0].area_key, hit[0].area], [area.key, area.label], "each document comes with its area");
  assertEquals((await call("GET", "/documents/picker?org=" + org + "&q=" + encodeURIComponent(String(area.label).split(" ")[0]), att.token)).body.documents.length, 3, "the area's name finds its documents");
  assertEquals((await call("GET", "/documents/picker?org=" + org + "&q=BIL-01", viewer.token)).body.documents.length, 1, "a viewer of the Library may search it");
  assertEquals((await call("GET", "/documents/picker?org=" + org + "&q=merger", att.token)).body.documents, [], "another firm's document is never listed");
  assertEquals((await call("GET", "/documents/picker?org=" + org2, att.token)).body, { ok: false, reason: "not_found" }, "another firm's Library cannot be searched");
  assert((await call("GET", "/documents/picker?org=" + org, fl.token)).body.ok !== true, "a freelancer has no way in");
  assertEquals((await call("GET", "/documents/picker?org=" + org, "nope")).status, 401);
  const st = (await call("GET", "/documents/steps?id=" + B, mate.token)).body;
  assertEquals([st.ok, st.title, st.code, st.kind, st.steps.map((x: any) => [x.no, x.text])], [true, "Bill a matter", "BIL-01", "steps", [[1, "Review the time entries in Clio."], [2, "Send the final invoice."], [3, "Approve the write-offs."]]]);
  assertEquals(st.steps.map((x: any) => x.id), (await get(att, B)).body.steps.map((x: any) => x.id), "the ids are the document's own");
  assertEquals((await call("GET", "/documents/steps?id=" + X, att.token)).body, { ok: false, reason: "not_found" });
  assertEquals((await call("GET", "/documents/steps?id=" + B, other.token)).body, { ok: false, reason: "not_found" });
});

Deno.test("related documents and triggers: both ends know, worked out on the read; a reference follows its step; another firm's document is never kept or shown", async () => {
  const bSteps = (await get(att, B)).body.steps;
  const invoice = bSteps[1].id;
  const saved = await save(att, A, (b) => {
    b.related_links = [{ label: "Archive the file", url: "", kind: "next", doc: C }, { label: "Bill a matter", url: "BIL-01" }, { label: "Their intake", url: "", kind: "before", doc: X }, { label: "Itself", url: "", kind: "with", doc: A }];
    b.triggers = [{ kind: "event", text: "The client asks to close." }, { kind: "document", doc: B, step: invoice, title: "made up", code: "ZZZ-99" }, { kind: "document", doc: X, title: "Secret merger intake" }];
  });
  assert(saved.notices.some((n: string) => n.includes("not in this Library")), JSON.stringify(saved.notices));
  const a = await get(att, A);
  assertEquals(a.body.related_links, [{ label: "Archive the file", url: "", kind: "next", doc: C }, { label: "Bill a matter", url: "BIL-01", kind: "with", doc: B }, { label: "Their intake", url: "", kind: "before" }, { label: "Itself", url: "", kind: "with" }],
    "the address BIL-01 became a reference to that document; the other firm's document and the document itself are not references");
  assertEquals(a.body.triggers.map((g: any) => [g.kind, g.doc, g.step, g.title, g.code, g.step_no, g.step_text]), [["event", "", "", "", "", null, ""], ["document", B, invoice, "Bill a matter", "BIL-01", 2, "Send the final invoice."]], "the trigger carries the real name, ID and step, never what the browser sent");
  assertEquals(a.body.trigger, "The client asks to close.; or Step 2, Send the final invoice, of Bill a matter (BIL-01) is done.");
  assert(!JSON.stringify(a).includes("Secret merger") && !JSON.stringify(a).includes(X), "nothing of the other firm is in the answer");
  assertEquals([a.related.refs[B].available, a.related.refs[B].title, a.related.refs[B].steps.length, a.related.refs[C].code, "steps" in a.related.refs[C]], [true, "Bill a matter", 3, "CLS-02", false]);
  assertEquals(a.related.before.map((d: any) => [d.title, d.via, d.listed]), [["Bill a matter", "own_trigger", false]], "the trigger's document comes before this one, by itself");
  assertEquals(a.check.items.find((i: any) => i.id === "linked_docs").status, "pass");
  // The other ends, with nothing written into them
  const b = await get(att, B);
  assertEquals([b.body.related_links, b.body.triggers.length], [[{ label: "Matter checklist", url: "", kind: "with" }], 1], "B itself is unchanged");
  assertEquals(b.related.starts.map((d: any) => [d.title, d.code, d.step, d.step_no, d.step_missing]), [["Close a matter", "CLS-01", invoice, 2, false]], "\"Starts: Close a matter\" on the right step");
  assertEquals(b.related.next.map((d: any) => [d.title, d.via]), [["Close a matter", "their_trigger"]]);
  const c = await get(viewer, C);
  assertEquals([c.related.before.map((d: any) => [d.id, d.title, d.via, d.listed]), c.related.next, c.related.starts], [[[A, "Close a matter", "their_next", false]], [], []], "\"Comes before: Close a matter\"");
  const x = await get(other, X);
  assertEquals([x.related.before, x.related.next, x.related.starts], [[], [], []], "the other firm's document hears nothing of it");
  assertEquals((await call("GET", "/playbooks/get?id=" + A, other.token)).body.ok, false);
  // B's steps are moved and reworded: the reference follows the step
  await save(att, B, (bb) => { bb.steps = [bb.steps[1], bb.steps[0], bb.steps[2]]; bb.steps[0].text = "Send the final invoice to the client."; });
  const b2 = await get(att, B);
  assertEquals([b2.body.steps[0].id, b2.related.starts[0].step_no], [invoice, 1]);
  const a2 = await get(att, A);
  assertEquals(a2.related.refs[B].steps.find((s: any) => s.id === invoice), { id: invoice, no: 1, text: "Send the final invoice to the client.", stage: "" });
  assertEquals(a2.check.items.find((i: any) => i.id === "linked_docs").status, "pass");
  assertEquals((await save(att, A, () => {})).ok, true);
  assertEquals((await get(att, A)).body.trigger, "The client asks to close.; or Step 1, Send the final invoice to the client, of Bill a matter (BIL-01) is done.", "the next save carries the step as it is now");
  // The step is deleted: flagged on both ends
  await save(att, B, (bb) => { bb.steps = [{ ...bb.steps[1], raci: { Paralegal: "R,A" } }, bb.steps[2], { text: "File the invoice copy.", role: "Paralegal", raci: { Paralegal: "R,A" }, menu_path: "Clio > Bills" }]; });
  const a3 = await get(att, A);
  const ld = a3.check.items.find((i: any) => i.id === "linked_docs");
  assert(ld.status === "attention" && ld.detail.includes("a step of the trigger \"Bill a matter\""), JSON.stringify(ld));
  assertEquals((await get(att, B)).related.starts[0].step_missing, true);
  assertEquals(a3.check.blocking, 0, "a suggestion, never a block");
  // C is archived: "No longer available" on A, and C drops out of the picker
  const ap = (await call("POST", "/playbooks/status", att.token, { id: C, action: "approve" })).body;
  assertEquals(ap.ok, true, JSON.stringify(ap));
  assertEquals((await call("POST", "/playbooks/status", att.token, { id: C, action: "archive" })).body.ok, true);
  const a4 = await get(att, A);
  assertEquals([a4.related.refs[C].available, a4.related.refs[C].status], [false, "archived"]);
  assert(a4.check.items.find((i: any) => i.id === "linked_docs").detail.includes("\"Archive the file\" under Related links"));
  assertEquals((await call("GET", "/documents/picker?org=" + org + "&q=archive", att.token)).body.documents, []);
  // The reference that was already saved stays (so it can be flagged); a save does not drop it
  await save(att, A, (bb) => { bb.purpose = "Close the matter and the file."; });
  assertEquals((await get(att, A)).body.related_links[0], { label: "Archive the file", url: "", kind: "next", doc: C });
  // Taking the link out on A takes it off C's page too
  await save(att, A, (bb) => { bb.related_links = bb.related_links.filter((l: any) => l.doc !== C); bb.triggers = bb.triggers.filter((g: any) => g.kind === "event"); });
  assertEquals([(await get(att, C)).related.before, (await get(att, B)).related.starts, (await get(att, A)).body.trigger], [[], [], "The client asks to close."]);
});

// AI review of step 126 (must fix): a save sent by hand that links another firm's document to a Workflow, as a trigger
// and as the next document
Deno.test("step 126: a Workflow never keeps a link to another firm's document, and its Starts when words never name it", async () => {
  const W = (await one(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
    values ($1, 'Intake flow', 'draft', 1, 100, 'wf126', $2, 'workflow', 'INT', 'INT-77') returning id`, [org, att.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [W, JSON.stringify({ schema: 2, type: "workflow", title: "Intake flow", process_owner_role: "Attorney",
    roles: ["Attorney", "Paralegal"], start_point: "A consult is booked.", end_point: "The form is complete.", steps: [{ text: "Book the consult.", stage: "Book" }, { text: "Send the form.", stage: "Form" }, { text: "Check the form.", stage: "Check" }] }), att.id]);
  const w0 = await get(att, W);
  assertEquals(w0.body.triggers.map((g: any) => [g.kind, g.text]), [["event", "A consult is booked."]], "an older Workflow's words read as its first trigger");
  const r = await save(att, W, (b) => {
    b.triggers = [...b.triggers, { kind: "document", doc: X, title: "Secret merger intake", code: "INT-01" }, { kind: "document", doc: B, title: "made up", code: "ZZZ-99" }];
    b.start_point = "A consult is booked.; or Secret merger intake (INT-01) is completed.; or made up (ZZZ-99) is completed.";
    b.related_links = [{ label: "Their intake", url: "", kind: "next", doc: X }, { label: "Bill a matter", url: "", kind: "next", doc: B }];
  });
  assert(r.notices.some((n: string) => n.includes("not in this Library")), JSON.stringify(r.notices));
  const w = await get(att, W);
  assertEquals(w.body.triggers.map((g: any) => [g.kind, g.doc, g.title, g.code]), [["event", "", "", ""], ["document", B, "Bill a matter", "BIL-01"]], "the other firm's trigger is gone, and the real name and ID are used");
  assertEquals(w.body.start_point, "A consult is booked.; or Bill a matter (BIL-01) is completed.", "the words are written from the list, so they never name the other firm's document");
  assertEquals(w.body.related_links, [{ label: "Their intake", url: "", kind: "next" }, { label: "Bill a matter", url: "", kind: "next", doc: B }], "the other firm's document is not a reference");
  assert(!JSON.stringify(w).includes(X) && !JSON.stringify(w).includes("Secret merger"), "nothing of the other firm is in the answer");
  // Both ends know: B starts nothing new from its own side, but says what comes before it and what it starts
  const b = await get(att, B);
  assert(b.related.starts.some((d: any) => d.id === W && d.title === "Intake flow" && d.step === ""), JSON.stringify(b.related.starts));
  assert(b.related.before.some((d: any) => d.id === W && d.via === "their_next"), JSON.stringify(b.related.before));
  const x = await get(other, X);
  assertEquals([x.related.before, x.related.next, x.related.starts], [[], [], []], "the other firm's document hears nothing of it");
  // Every trigger taken out: the words are empty too
  await save(att, W, (bb) => { bb.triggers = []; bb.start_point = ""; bb.related_links = []; });
  const w2 = await get(att, W);
  assertEquals([w2.body.triggers, w2.body.start_point, (await get(att, B)).related.starts.some((d: any) => d.id === W)], [[], "", false]);
});

Deno.test("the people of the firm: the picker's list, a person beside a role, and what happens when they leave", async () => {
  const m = (await call("GET", "/documents/members?org=" + org, mate.token)).body;
  assertEquals([m.ok, m.team, m.members.map((x: any) => [x.name, x.member_role, x.roles])], [true, true, [["Ada Owner", "owner", ["Attorney"]], ["Maria Lopez", "member", []], ["Vic Viewer", "member", []]]]);
  assertEquals((await call("GET", "/documents/members?org=" + org2, att.token)).body, { ok: false, reason: "not_found" }, "another firm's people are never listed");
  assertEquals((await call("GET", "/documents/members?org=" + org, other.token)).body, { ok: false, reason: "not_found" });
  assert((await call("GET", "/documents/members?org=" + org, fl.token)).body.ok !== true);
  assertEquals((await call("GET", "/documents/members?org=" + org2, other.token)).body, { ok: true, team: false, members: [] }, "a firm with one person gets no list");
  const a = await get(att, A);
  assertEquals([a.people.team, a.people.members.length, (await get(other, X)).people], [true, 3, { team: false, members: [] }]);
  // Fixed stays fixed: a guest of the Library, with no place in the firm itself, opens the document and is given no names
  await pool.query("update library_roles set guest = true where org_id = $1 and person_id = $2", [org, viewer.id]);
  const guest = await get(viewer, A);
  assertEquals([guest.ok, guest.people], [true, { team: false, members: [] }], "a guest of the Library sees no list of the firm's people");
  assertEquals((await call("GET", "/documents/members?org=" + org, viewer.token)).body, { ok: true, team: false, members: [] });
  await pool.query("update library_roles set guest = false where org_id = $1 and person_id = $2", [org, viewer.id]);
  // A person of the firm is kept; a person of another firm is not
  const saved = await save(att, A, (b) => { b.quality_reviewer_role = "Attorney"; b.quality_reviewer_person = mate.id; b.owner_person = other.id; b.steps[0].person = mate.id; b.steps[1].person = fl.id; b.decisions[0].escalate_person = att.id;
    b.time_rules = [{ do: "Calendar the closing letter.", who: "Paralegal", who_person: mate.id, amount: 2, unit: "days", after: { kind: "trigger" } }]; b.time_rules_recheck_months = 6; });
  assert(saved.notices.some((n: string) => n.includes("not on this firm's team")), JSON.stringify(saved.notices));
  let b = (await get(att, A)).body;
  assertEquals([b.quality_reviewer_person, b.owner_person, b.steps[0].person, b.steps[1].person, b.decisions[0].escalate_person, b.time_rules[0].who_person, b.time_rules_recheck_months], [mate.id, undefined, mate.id, undefined, att.id, mate.id, 6]);
  assertEquals(b.timing, "After the trigger, within 2 days: Calendar the closing letter. (Paralegal)");
  // "Check this rule again every": only a choice the setting offers
  assertEquals((await get(att, A)).time_rules_recheck_choices, [6, 12]);
  await save(att, A, (bb) => { bb.time_rules_recheck_months = 7; });
  assertEquals((await get(att, A)).body.time_rules_recheck_months, 6, "a number that is not offered is not saved");
  await pool.query("update settings set value = '[3]' where key = 'documents.time_rules.recheck_months'");
  await save(att, A, (bb) => { bb.time_rules_recheck_months = 3; });
  assertEquals((await get(att, A)).body.time_rules_recheck_months, 3, "the choices come from the setting");
  await pool.query("update settings set value = '[6,12]' where key = 'documents.time_rules.recheck_months'");
  // An AI edit never sees the people and never loses them
  prompts.length = 0;
  await save(att, A, (bb) => { bb.steps[1].text = "The closing letter goes out promptly."; });
  const fx = (await call("POST", "/documents/fix", att.token, { id: A, check_id: "verbs" })).body;
  assertEquals(fx.ok, true, JSON.stringify(fx));
  const sent = prompts.find((p) => p.includes("fixing a law firm document"))!;
  assert(sent.includes("The closing letter goes out promptly.") && !sent.includes(mate.id) && !sent.includes(att.id), "the AI reads roles only");
  b = (await get(att, A)).body;
  assertEquals([b.purpose, b.quality_reviewer_person, b.steps[0].person, b.decisions[0].escalate_person, b.time_rules[0].who_person], ["Close the file the same way every time.", mate.id, mate.id, att.id, mate.id], "and the people are still on the document after it");
  // Everything that leaves the firm names roles only: exports, the gig draft, the attorney's preview of the freelancer's page
  await save(att, A, (bb) => { bb.steps[1].text = "Send the closing letter."; bb.roles = [...bb.roles, "Outsourced freelancer"]; });
  assertEquals((await get(att, A)).check.blocking, 0);
  assertEquals((await call("POST", "/playbooks/status", att.token, { id: A, action: "approve" })).body.ok, true);
  for (const format of ["md", "html", "csv", "docx"]) {
    const ex = (await call("POST", "/playbooks/export", att.token, { id: A, format })).body;
    assertEquals(ex.ok, true, format + ": " + JSON.stringify(ex).slice(0, 300));
    const text = ex.text ?? new TextDecoder("latin1").decode(Uint8Array.from(atob(ex.b64), (ch) => ch.charCodeAt(0)));
    assert(!text.includes(mate.id) && !text.includes(att.id) && !text.includes("Maria Lopez"), format + " names roles only");
  }
  const g = (await call("POST", "/gigs/draft", att.token, { playbook_id: A, request_id: "g1", budget_min: 300, budget_max: 600, use_ai: false })).body;
  assertEquals(g.ok, true, JSON.stringify(g));
  assert(!JSON.stringify(g).includes(mate.id), "the gig draft names roles only");
  const mine = (await call("GET", "/gigs/get?id=" + g.id, att.token)).body;
  assert(!JSON.stringify(mine.handoff ?? {}).includes(mate.id) && !JSON.stringify(mine.preview ?? {}).includes(mate.id));
  await pool.query("insert into gig_invitations (gig_id, freelancer_id, invited_by) values ($1, $2, $3)", [g.id, fl.id, att.id]);
  await pool.query("update gigs set status = 'open', opened_at = now(), closes_at = now() + interval '14 days' where id = $1", [g.id]);
  const seen = (await call("GET", "/gigs/get?id=" + g.id, fl.token)).body;
  assertEquals([seen.ok, seen.playbook.steps.length], [true, 3], JSON.stringify(seen).slice(0, 300));
  assert(!JSON.stringify(seen).includes(mate.id) && !JSON.stringify(seen).includes("Maria Lopez") && !("people" in seen), "the freelancer's read-only copy names roles only");
  // Maria leaves the firm: the document keeps the role, and the checklist says to pick a person
  await pool.query("update org_members set status = 'removed' where org_id = $1 and person_id = $2", [org, mate.id]).catch(async () => { await pool.query("delete from org_members where org_id = $1 and person_id = $2", [org, mate.id]); });
  const gone = await get(att, A);
  const pc = gone.check.items.find((i: any) => i.id === "people");
  assert(pc.status === "attention" && pc.detail.includes("Reviewed by") && pc.detail.includes("Step 1") && !pc.detail.includes("Decision 1"), JSON.stringify(pc));
  assertEquals([gone.check.blocking, gone.body.quality_reviewer_role, gone.people.members.map((x: any) => x.name)], [0, "Attorney", ["Ada Owner", "Vic Viewer"]]);
});

Deno.test("saving a role for the firm: the owner or a manager only, once, and not before the firm profile exists", async () => {
  const r = (await call("POST", "/documents/firm/role", att.token, { org_id: org, name: "  Digital   marketer " })).body;
  assertEquals([r.ok, r.duplicate, r.roles.map((x: any) => x.name).at(-1), r.roles.at(-1).kind], [true, false, "Digital marketer", "staff"]);
  assertEquals((await call("POST", "/documents/firm/role", att.token, { name: "digital marketer" })).body.duplicate, true);
  assertEquals((await call("GET", "/documents/firm", att.token)).body.firm.roles.map((x: any) => x.name), ["Attorney", "Paralegal", "Outsourced freelancer", "Digital marketer"]);
  assertEquals((await get(att, A)).firm_roles.map((x: any) => x.name).includes("Digital marketer"), true, "the role is offered in the firm's documents");
  assertEquals((await call("POST", "/documents/firm/role", viewer.token, { org_id: org, name: "Bookkeeper" })).body.reason, "owner_or_manager_only", "a member who is not a manager adds to the document only");
  await pool.query("update org_members set member_role = 'manager' where org_id = $1 and person_id = $2", [org, viewer.id]);
  assertEquals((await call("POST", "/documents/firm/role", viewer.token, { org_id: org, name: "Bookkeeper", kind: "staff" })).body.ok, true);
  assertEquals((await call("POST", "/documents/firm/role", other.token, { org_id: org, name: "Spy" })).body, { ok: false, reason: "not_found" }, "someone of another firm cannot add to this firm's roles");
  assertEquals((await call("POST", "/documents/firm/role", att.token, { name: "" })).body.reason, "name_needed");
  assertEquals((await call("POST", "/documents/firm/role", solo.token, { name: "Law clerk" })).body.reason, "firm_profile_first");
  assertEquals((await call("POST", "/documents/firm/role", att.token, { name: "SSN 123-45-6789" })).body.ok, false, "sensitive data is refused");
  assertEquals((await one("select jsonb_array_length(body->'documents'->'roles') n from firm_profiles where org_id = $1", [org2])).n, 3, "another firm's profile is untouched");
});

Deno.test("the member categories for the role picker: the stored copy of the website's categories, two levels only", async () => {
  await pool.query("delete from bd_categories");
  await pool.query(`insert into bd_categories (key, kind, bd_id, top_key, parent_key, name, slug, sort, active) values
    ('p900', 'top', 900, 'p900', null, 'Paralegal Services', 'paralegal-services', 1, true), ('p901', 'top', 901, 'p901', null, 'Attorneys', 'attorneys', 2, true),
    ('s9001', 'sub', 9001, 'p900', null, 'Family Law', 'family-law', 1, true), ('s9002', 'sub', 9002, 'p900', 's9001', 'Clio', 'clio', 2, true), ('s9003', 'sub', 9003, 'p900', null, 'Probate', 'probate', 3, false), ('s9004', 'sub', 9004, 'p900', null, 'HubSpot', 'hubspot', 4, true)`);
  await pool.query("insert into bd_category_syncs (source, ok) values ('test', true)").catch(() => null);
  let r = (await call("GET", "/documents/role-categories", att.token)).body;
  assertEquals([r.ok, r.max_roles, r.tops], [true, 20, [{ key: "p900", name: "Paralegal Services", title: "Paralegal Services", subs: [{ key: "s9001", name: "Family Law", title: "Family Law" }] }, { key: "p901", name: "Attorneys", title: "Attorneys", subs: [] }]],
    "the third level (software such as Clio), a second-level value with nothing under it (HubSpot) and a category that is switched off are not offered");
  await pool.query(`update settings set value = '{"Paralegal Services":"Paralegal"}' where key = 'documents.role_titles'`);
  r = (await call("GET", "/documents/role-categories", att.token)).body;
  assertEquals([r.tops[0].title, r.tops[1].title], ["Paralegal", "Attorneys"], "the job title comes from the setting");
  await pool.query("update settings set value = '{}' where key = 'documents.role_titles'");
  assert((await call("GET", "/documents/role-categories", fl.token)).body.ok !== true, "attorney side only");
  assertEquals((await call("GET", "/documents/role-categories", "nope")).status, 401);
  // A role picked from the tree keeps its category through a save
  const d = await draft(att, org, "Onboard the client", "ENG", ["Send the welcome packet.", "Invite the client to the portal.", "Approve the fee note."], "d1");
  await save(att, d, (b) => { b.roles = [...b.roles, "Paralegal · Family Law"]; b.role_categories = { "Paralegal · Family Law": { top: "p900", sub: "s9001" } }; });
  assertEquals((await get(att, d)).body.role_categories, { "Paralegal · Family Law": { top: "p900", sub: "s9001" } });
});

Deno.test("teardown", async () => { await pool.end(); });
