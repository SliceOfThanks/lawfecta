// Step 119h (Y): the browser's own role helpers (ROLE_FNS in app/dela-app.js, between the "role helpers" marks) give
// exactly what the server's roleUses / renameRole / removeRole give, for a document body as the server sends it.
//   deno test -A supabase/functions/api/doc_roles_browser_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { normalizeDoc, removeRole, renameRole, roleUses } from "./lib/documents/model.ts";

const src = await Deno.readTextFile(new URL("../../../app/dela-app.js", import.meta.url));
const from = src.indexOf("// ---- role helpers: start ----"), to = src.indexOf("// ---- role helpers: end ----");
assert(from > 0 && to > from, "the role helpers are marked in app/dela-app.js");
// deno-lint-ignore no-explicit-any
const B: any = new Function(src.slice(from, to) + "\nreturn ROLE_FNS;")();

const P1 = "11111111-1111-4111-8111-111111111111", P2 = "22222222-2222-4222-8222-222222222222";
const sop = () => normalizeDoc({
  schema: 2, type: "sop", title: "Close a matter", owner_role: "Supervising attorney", owner_person: P1, purpose: "Why", scope: "What", trigger: "The matter ends",
  roles: ["Paralegal", "Supervising attorney", "Bookkeeper", { name: "Paralegal · Family Law", category: { top: "p40", sub: "s308" } }, "Spare"],
  role_categories: { Paralegal: { top: "p40" } }, role_kinds: { Bookkeeper: "freelancer" },
  steps: [
    { id: "s1", text: "Gather the file", role: "Paralegal", person: P2, raci: { Paralegal: "R", "Supervising attorney": "A", Bookkeeper: "I" } },
    { id: "s2", text: "Check the trust balance", role: "Bookkeeper", raci: { Bookkeeper: "R", "Supervising attorney": "A,C", Paralegal: "C" } },
    { id: "s3", text: "Sign the closing letter", role: "Supervising attorney", person: P1, attorney_decides: true, raci: { "Supervising attorney": "R,A" } },
    { id: "s4", text: "File it", role: "Paralegal · Family Law", raci: { "Paralegal · Family Law": "R", Paralegal: "A" } },
  ],
  decisions: [{ if: "The balance is not zero", then: "Hold the letter", escalate_to: "Supervising attorney", escalate_person: P1 }, { if: "The client objects", then: "Stop", escalate_to: "Paralegal" }],
  time_rules: [{ id: "t1", after: { kind: "text", text: "the matter ends" }, amount: 5, unit: "days", do: "Send the letter", who: "Paralegal", who_person: P2, hard: false, source: { name: "", link: "" } },
    { id: "t2", after: { kind: "step", step: "s2" }, amount: 1, unit: "weeks", do: "Refund the balance", who: "Bookkeeper", hard: true, source: { name: "Rule 1.15", link: "" } }],
  quality_check: ["The letter is signed"], quality_reviewer_role: "Supervising attorney", quality_reviewer_person: P1, done_when: "Closed", saved_in: "The matter folder",
});
const workflow = () => normalizeDoc({
  schema: 2, type: "workflow", title: "Intake", process_owner_role: "Intake specialist", owner_role: "Intake specialist", roles: ["Intake specialist", "Attorney"],
  steps: [{ text: "Take the call", stage: "Call", role: "Intake specialist", raci: { "Intake specialist": "R,A" } }, { text: "Decide", stage: "Decide", role: "Attorney", raci: { Attorney: "R,A", "Intake specialist": "I" } }],
  kpis: [{ name: "Calls answered", kind: "leading", target: "95%", source: "Phone report", owner_role: "Intake specialist" }, { name: "Signed", kind: "lagging", target: "30%", source: "CRM", owner_role: "Attorney" }, { name: "Speed", kind: "leading", target: "1 day", source: "CRM", owner_role: "Intake specialist" }],
});
const playbook = () => normalizeDoc({ schema: 2, type: "playbook", title: "Fee talks", roles: ["Attorney", "Paralegal"], owner_role: "Attorney", situations: ["A client asks for a discount"],
  escalation: [{ when: "Over the limit", decider_role: "Attorney" }, { when: "A complaint", decider_role: "Paralegal" }] });
const policy = () => normalizeDoc({ schema: 2, type: "policy", title: "Trust money", roles: ["Attorney", "Bookkeeper"], owner_role: "Bookkeeper", rules_must: ["Reconcile monthly"], exceptions: "None", exceptions_role: "Attorney" });
const checklist = () => normalizeDoc({ schema: 2, type: "checklist", title: "Closing", roles: ["Paralegal", "Attorney"], items: [{ text: "Send the letter", role: "Paralegal" }, { text: "Sign it", role: "attorney_only" }, { text: "File it", role: "Attorney" }] });
const docs = { sop, workflow, playbook, policy, checklist };

Deno.test("the browser counts a role's uses as the server does", () => {
  for (const [name, make] of Object.entries(docs)) {
    const b = make();
    for (const r of [...b.roles, "Nobody", "", "attorney_only"]) assertEquals(B.uses(b, r), roleUses(b, r), name + ": uses of " + r);
  }
  const u = B.uses(sop(), "Paralegal");
  assertEquals([u.steps, u.raci, u.decisions, u.time_rules, u.total], [[1], [1, 2, 4], [2], [1], 5]);
});

Deno.test("the browser renames a role as the server does, everywhere it is used", () => {
  for (const [name, make] of Object.entries(docs)) {
    const b = make();
    for (const r of b.roles) {
      for (const to of ["Legal assistant", "  Senior   paralegal ", b.roles[0], b.roles[b.roles.length - 1], "attorney_only", "", "X".repeat(80)]) {
        assertEquals(B.rename(b, r, to), renameRole(b, r, to), name + ": " + r + " to " + JSON.stringify(to));
      }
    }
    assertEquals(B.rename(b, "attorney_only", "Attorney"), renameRole(b, "attorney_only", "Attorney"));
  }
  const out = B.rename(sop(), "Paralegal", "Legal assistant");
  assertEquals(out.roles, ["Legal assistant", "Supervising attorney", "Bookkeeper", "Paralegal · Family Law", "Spare"]);
  assertEquals([out.steps[0].role, out.steps[0].person, out.steps[0].raci["Legal assistant"], out.steps[3].raci["Legal assistant"], out.decisions[1].escalate_to, out.time_rules[0].who, out.time_rules[0].who_person, out.role_categories["Legal assistant"], out.role_categories.Paralegal],
    ["Legal assistant", P2, "R", "A", "Legal assistant", "Legal assistant", P2, { top: "p40" }, undefined]);
  // Two roles become one: the chart's letters are put together
  const merged = B.rename(sop(), "Paralegal", "Bookkeeper");
  assertEquals([merged.roles.includes("Paralegal"), merged.steps[0].raci.Bookkeeper, merged.steps[1].raci.Bookkeeper, merged.role_kinds.Bookkeeper], [false, "R,I", "R,C", "freelancer"]);
});

Deno.test("the browser removes a role as the server does, with and without someone to take its work", () => {
  for (const [name, make] of Object.entries(docs)) {
    const b = make();
    for (const r of [...b.roles, "Nobody"]) {
      for (const to of ["", ...b.roles, "Nobody"]) assertEquals(B.remove(b, r, to), removeRole(b, r, to), name + ": remove " + r + ", taken over by " + JSON.stringify(to));
    }
  }
  const off = B.remove(sop(), "Supervising attorney", "");
  assertEquals([off.owner_role, off.owner_person, off.quality_reviewer_role, off.quality_reviewer_person, off.steps[2].role, off.steps[2].person, off.decisions[0].escalate_to, off.decisions[0].escalate_person, off.steps[0].raci["Supervising attorney"]],
    ["", undefined, "", undefined, "", undefined, "", undefined, undefined]);
  const moved = B.remove(sop(), "Paralegal", "Bookkeeper");
  assertEquals([moved.steps[0].role, moved.steps[0].person, moved.time_rules[0].who, moved.time_rules[0].who_person, moved.decisions[1].escalate_to], ["Bookkeeper", P2, "Bookkeeper", P2, "Bookkeeper"]);
});
