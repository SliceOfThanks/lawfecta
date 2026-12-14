// Step 102 (docs/briefs/step-102-playbook-quality.md): the fixes from check 44, where a California family law
// attorney's playbook passed every check while it still had placeholders, a statute with no link and wrong step numbers.
//   deno test -A supabase/functions/api/playbook_quality_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { aiEdited, blocks, keepSources, checkDoc, guessLifecycle, helpHomePath, noHelpHomePaths, normalizeDoc, placeholdersIn, timingCoversCases, triggerCases, type DocBody } from "./lib/documents/model.ts";
import { draftSystem, memberNotices, readDocAnswer, RULES } from "./lib/documents/ai.ts";
import { newcomerInput } from "./lib/documents/newcomer.ts";
import { PLAN_MAX, readPlan, WORKSPACE_RULES } from "./lib/ai/ask.ts";
import { notesForSystems, type FirmToolNote } from "./lib/tools/note.ts";

const CTX = { systems: ["Clio Manage"], maxWords: 900, maxConsulted: 2, kpiMin: 3, kpiMax: 5, skipped: [] as string[] };
const st = (text: string, role: string, extra: Record<string, unknown> = {}) => ({ text, role, raci: { [role]: "R,A" }, ...extra });
function disclosure(): DocBody {
  return normalizeDoc({
    type: "sop", title: "Preliminary disclosure", lifecycle: "DOC", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Prepare and serve the packet.", scope: "Dissolution matters.",
    trigger: "The Petition is filed.", before_you_start: ["Access to Clio Manage"], timing: "Within 60 days.", quality_check: ["The packet is complete"], done_when: "The packet is served.", saved_in: "Clio Manage",
    related_links: [{ label: "Checklist", url: "" }], decisions: [{ if: "a record is missing", then: "Ask the Attorney.", attorney_decides: true, escalate_to: "Attorney" }],
    steps: [st("Enter the filing date in Clio Manage.", "Paralegal", { menu_path: "Clio Manage > Matters > Dates", handoff: "The dates, in the matter, for the Paralegal" }),
      st("Draft the income declaration from the pay stubs.", "Paralegal", { menu_path: "Clio Manage > Documents", handoff: "The unsigned draft, in the matter folder, for the Attorney's review" }),
      st("Review the packet and release it for signature.", "Attorney", { attorney_decides: true, menu_path: "Clio Manage > Tasks" })],
  });
}
const item = (b: DocBody, id: string) => checkDoc(b, CTX).items.find((i) => i.id === id)!;

Deno.test("Fix step 102: any reworded placeholder is open work, so the panel does not say every check passes", () => {
  const b = disclosure();
  assertEquals(item(b, "placeholders").status, "pass");
  assertEquals(item(b, "menu_paths").status, "pass");
  b.steps[0].menu_path = "[Add the Clio Manage menu path in your system]";
  b.steps[1].menu_path = "[Add the OneDrive save path and naming convention in your system]";
  const mp = item(b, "menu_paths");
  assertEquals([mp.status, mp.steps], ["attention", [1, 2]], "check 44: these passed because only one exact placeholder was known");
  b.before_you_start.push("The firm's financial questionnaire [Add where this lives]");
  const ph = item(b, "placeholders");
  assertEquals(ph.status, "attention");
  assert(ph.detail.includes("[Add where this lives]"), ph.detail);
  assertEquals(placeholdersIn(b), ["[Add where this lives]"], "a missing menu path is counted once, under its own check");
});

Deno.test("Fix step 102: a rule named on a step or on Timing needs its link and a verify-by date", () => {
  const b = disclosure();
  assertEquals(item(b, "rules").status, "pass");
  b.steps[0].rule = { name: "Family Code 2104", link: "", verify_by: "" };
  assertEquals([item(b, "rules").status, item(b, "rules").steps], ["attention", [1]], "check 44: \"Family Code 2104\" with no link passed");
  b.steps[0].rule = { name: "Family Code 2104", link: "https://leginfo.legislature.ca.gov/", verify_by: "2099-01-01" };
  assertEquals(item(b, "rules").status, "pass");
  b.timing_rule = { name: "Family Code 2104", link: "", verify_by: "" };
  assertEquals(item(b, "rules").status, "attention");
});

Deno.test("Fix step 102: an SOP step that passes work to another role says what it hands on, and the page shows it", () => {
  const b = disclosure();
  assertEquals(item(b, "handoffs").status, "pass");
  b.steps[1].handoff = "";
  const h = item(b, "handoffs");
  assertEquals([h.status, h.steps, h.fix], ["attention", [2], ""], "a suggestion; no extra AI pass, which dropped help-page links from the draft");
  b.steps[1].handoff = "The unsigned draft, for the Attorney's review";
  const steps = blocks(b, { version: 1, date: "2026-11-30", status: "draft", firm: "Example", doc_id: "DOC-01", last_reviewed: "", next_review: "", changes: [] } as never).find((x) => x.title === "Steps")!;
  assert(String(steps.items![1]).includes("Hands on: The unsigned draft"), "an SOP's export shows the hand-on line: " + steps.items![1]);
});

Deno.test("Fix step 102: \"disclosure\" is not closing a matter", () => {
  assertEquals(guessLifecycle("How we prepare and serve the Preliminary Declaration of Disclosure"), "DOC", "check 44 said \"Closing a matter\"");
  assertEquals(guessLifecycle("Close a matter and archive the file"), "CLS");
  assertEquals(guessLifecycle("Send the closing letter"), "CLS");
});

Deno.test("Fix step 102: a help center's home page is never a menu path", () => {
  assert(helpHomePath("Open Docusign Support Center.; Use the support center page."), "check 44's DocuSign step");
  assert(!helpHomePath("DocuSign > Start > Send an Envelope"));
  assert(!helpHomePath("In the Help Center, click Templates, then Use"));
  const b = disclosure();
  b.steps[2].menu_path = "Open Docusign Support Center.";
  assertEquals(noHelpHomePaths(b).steps[2].menu_path, "", "step 125: a menu path is optional, so the box is left empty, never a placeholder");
});

Deno.test("Fix step 102: the newcomer check reads numbered steps", () => {
  const text = newcomerInput({ type: "sop", steps: [{ text: "a" }, { text: "b" }, { text: "c" }] });
  assert(text.includes("\"step_number\":3,\"text\":\"c\""), "check 44: unnumbered, the AI named step 8 for step 10");
  assert(text.includes("use exactly that number"));
});

Deno.test("Fix step 102: the delegation answer covers every step and always lists the attorney's steps", () => {
  const steps = Array.from({ length: 13 }, (_, i) => ({ text: "Step " + (i + 1), attorney: i === 8 }));
  const docs = [{ id: "d1", title: "Preliminary disclosure", version: null, approved: false, steps }];
  const lines = Array.from({ length: 12 }, (_, i) => `TASK: DELEGATE | Preliminary disclosure | ${i < 8 ? i + 1 : i + 2} | Task ${i} | Do it.`).join("\n");
  const r = readPlan("Here is the split.\n" + lines, docs);
  assert(PLAN_MAX >= 13);
  assertEquals(r.tasks.length, 13, "check 44: at most eight lines, so steps 10 to 13 were left out");
  assertEquals(r.tasks.filter((t) => t.kind === "keep").map((t) => t.step), [9], "the \"Attorney decides\" step is added under \"Keep with an attorney\"");
  assertEquals(r.tasks.map((t) => t.step), Array.from({ length: 13 }, (_, i) => i + 1), "in step order");
  assertEquals(readPlan("No split here.", docs).tasks, [], "no task lines, no keep lines added");
});

Deno.test("Fix step 102: tool notes follow the firm profile's systems", () => {
  const n = (name: string) => ({ name, lines: [], terms: [], how: [], links: [] }) as FirmToolNote;
  const notes = [n("Clio"), n("DocuSign"), n("TimeSolv")];
  const sys = { practice_management: ["Clio Manage"], e_signature: ["DocuSign"], other: ["One Legal"] };
  assertEquals(notesForSystems(notes, sys).map((x) => x.name), ["Clio", "DocuSign"], "check 44: TimeSolv reached the chat after the profile listed other systems");
  assertEquals(notesForSystems(notes, {}).length, 3, "no systems listed: every note is used");
  assertEquals(notesForSystems(notes, null).length, 3);
});

Deno.test("Fix step 102: the drafting and chat rules carry the new lines", () => {
  for (const words of ["Keep every branch the attorney gave", "Use \"file\" only for what goes to a court", "appears in the quality check", "Say who signs", "fills \"handoff\"", "Stop and ask the <role> if", "gives no legal advice to the client", "Never state it from memory", "support home page is never a menu path", "process name the attorney gave as the title"]) {
    assert(RULES.includes(words), "missing: " + words);
  }
  assert(draftSystem("sop").includes("\"handoff\": \"what this step produces"), "an SOP step asks for its hand-on");
  for (const words of ["Give every numbered step one TASK line", "never say a person may do it \"without supervision\"", "Never say you used a document", "the button \"Approve\"", "\"+ New Gig\""]) {
    assert(WORKSPACE_RULES.includes(words), "missing: " + words);
  }
});

// Step 104 (docs/briefs/step-104-playbook-gates.md): the fixes from check 44b
Deno.test("Fix step 104: three of the same placeholder count as three", () => {
  const b = disclosure();
  b.before_you_start.push("Questionnaire [Add where this lives]", "Packet template [Add where this lives]", "Naming rule [Add where this lives]");
  const ph = item(b, "placeholders");
  assertEquals(placeholdersIn(b).length, 3);
  assert(ph.detail.startsWith("3 placeholders are still on the page"), "check 44b said \"1 placeholder\": " + ph.detail);
});

Deno.test("Fix step 104: Timing names a start point for every case in the Trigger", () => {
  const trig = "The Petition for Dissolution (FL-100) is filed in a new matter where the firm represents the petitioner, or the firm files a Response (FL-120) for the respondent.";
  assertEquals(triggerCases(trig), ["FL-100", "FL-120"]);
  for (const t of ["The client calls or emails the office", "A new client signs the engagement letter in Clio or returns a paper copy to the Paralegal", "The client emails Bookkeeping or calls the Office Manager"]) {
    assertEquals(triggerCases(t), [], "an everyday \"or\" with role or system names is not two cases: " + t);
  }
  const b = disclosure();
  b.trigger = trig;
  b.timing = "Serve within 60 days after the Petition is filed under Family Code 2104, and route the packet to the Attorney for review by day 40.";
  const it = item(b, "branch_timing");
  assertEquals([it.status, it.fix], ["blocking", "ai"], "check 44c: still the Petition only after the drafting rule, so it is required and Dela AI fixes it");
  assert(it.detail.includes("FL-100, FL-120"), it.detail);
  assert(!timingCoversCases("Within 60 days, or as the attorney directs.", ["FL-100", "FL-120"]), "a loose \"or\" does not cover both cases");
  b.timing = "Petitioner: count 60 days from filing the FL-100. Respondent: count 60 days from filing the FL-120.";
  assertEquals(item(b, "branch_timing"), undefined);
});

Deno.test("Fix step 104: a missing path outside the steps still counts as a placeholder", () => {
  const b = disclosure();
  b.saved_in = "[Add the OneDrive folder path]";
  assertEquals(placeholdersIn(b), ["[Add the OneDrive folder path]"]);
  b.steps[0].menu_path = "[Add the Clio Manage menu path in your system]";
  assertEquals(placeholdersIn(b), ["[Add the OneDrive folder path]"], "a step's own missing path is counted once, under \"Exact menu paths\"");
});

Deno.test("Fix step 104: tool notes need the tool, not only the maker's name", () => {
  const n = (name: string) => ({ name, lines: [], terms: [], how: [], links: [] }) as FirmToolNote;
  const sys = { document_management: ["Microsoft Word"], practice_management: ["Clio Manage"] };
  assertEquals(notesForSystems([n("Microsoft Teams"), n("Clio"), n("Microsoft Word")], sys).map((x) => x.name), ["Clio", "Microsoft Word"]);
});

Deno.test("Fix step 104: Dela AI's notes about its own workings stay off the page", () => {
  assertEquals(memberNotices(["Converted the draft playbook into the requested SOP JSON structure.", "Removed a client name and used [Client Name]."]), ["Removed a client name and used [Client Name]."]);
  assertEquals(readDocAnswer({ document: { type: "sop", title: "X" }, notices: ["Mapped the fields to the schema"] }).notices, []);
  assertEquals(memberNotices(["Added the fee structure to the quality check."]).length, 1, "a real note that says \"structure\" stays");
});

Deno.test("Fix step 104: the rules for who signs, split decisions, proof and stops", () => {
  for (const words of ["say what to count from for every case", "an attorney's approval is a separate step", "Never put an attorney's decision and another role's work in one step", "what proof is kept", "A flag alone is not enough", "never pauses the firm's own deadlines"]) {
    assert(RULES.includes(words), "missing: " + words);
  }
  for (const words of ["a client signs the client's own declarations", "gives no legal advice to the client"]) assert(WORKSPACE_RULES.includes(words), "missing: " + words);
  const b = disclosure();
  assert(!item(b, "rules").detail && checkDoc({ ...b, timing_rule: { name: "Family Code 2104", link: "", verify_by: "" } }, CTX).items.find((i) => i.id === "rules")!.detail.includes("does not check them"));
});

Deno.test("Fix step 104: an AI edit of a saved playbook keeps its title, its attorney flags and no help home page as a menu path", () => {
  const before = disclosure();
  const ai = disclosure();
  ai.title = "Preliminary disclosure workflow (Dela AI's own name)";
  ai.steps[2].attorney_decides = false;
  ai.steps[0].menu_path = "Open the Clio Help Center.";
  const next = aiEdited(before, ai, []);
  assertEquals(next.title, "Preliminary disclosure", "check 44: the AI renamed the playbook");
  assertEquals(next.steps[0].menu_path, "", "step 125: left empty, never a placeholder");
  assert(next.steps[2].attorney_decides, "\"Review the packet and release it\" stays an attorney decision");
});

Deno.test("Fix step 104: past 20 task lines, the attorney's steps stay and the last steps to delegate go", () => {
  const steps = Array.from({ length: 24 }, (_, i) => ({ text: "Step " + (i + 1), attorney: i === 22 }));
  const docs = [{ id: "d1", title: "Long process", version: null, approved: false, steps }];
  const lines = steps.map((_, i) => `TASK: DELEGATE | Long process | ${i + 1} | Task ${i + 1} | Do it.`).filter((_, i) => i !== 22).join("\n");
  const r = readPlan(lines, docs);
  assertEquals(r.tasks.length, PLAN_MAX);
  assert(r.tasks.some((t) => t.step === 23 && t.kind === "keep"), "the \"Attorney decides\" step was dropped by the limit");
  assertEquals(r.tasks.map((t) => t.step), [...r.tasks.map((t) => t.step)].sort((a, z) => a - z));
});

Deno.test("Fix step 104: a step the AI fix pass kept word for word keeps its help-page source", () => {
  const before = disclosure();
  before.steps[0] = { ...before.steps[0], source_url: "https://help.clio.com/dates", basis: "source" };
  const after = disclosure();
  after.timing = "Petitioner: 60 days from the FL-100. Respondent: 60 days from the FL-120.";
  const kept = keepSources(before, after);
  assertEquals([kept.steps[0].source_url, kept.steps[0].basis], ["https://help.clio.com/dates", "source"], "the earlier fix pass dropped \"From Clio's help page\"");
  assertEquals(kept.steps[1].source_url, undefined);
});

Deno.test("Fix step 104: check 44c's wording rules", () => {
  for (const words of ["Never write the start point of one case alone", "the form the attorney chose", "never offer to \"proceed with the incomplete set\"", "Never write \"before taking any next step\"", "never \"file the packet\"", "in the step that assembles or releases the set"]) {
    assert(RULES.includes(words), "missing: " + words);
  }
  for (const words of ["give both lists in the same answer", "with nothing after it", "approving what goes to the client for signature", "name both sections", "\"Manage sources\""]) assert(WORKSPACE_RULES.includes(words), "missing: " + words);
});
