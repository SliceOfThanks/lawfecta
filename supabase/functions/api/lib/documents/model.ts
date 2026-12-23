// The document standard (brief docs/briefs/step-2d-document-standard.md; guide docs/standards/law-firm-document-guide.txt).
// Every Library item is a document of one of four types: Policy, Workflow, SOP, Playbook. This file holds the structure of
// each type, the converter for older items, the scrub for client data and credentials, the self-check (in code, never by the
// AI), the RACI and KPI rules, the word count, the starter library and the exports.
import { strToU8, zipSync } from "npm:fflate@0.8.2";
import { BRAND_HEADER_OVERRIDE, BRAND_HEADER_REF, BRAND_HEADER_REL, brandHeaderFiles } from "../brand/docx.ts";
import { htmlBrandLine } from "../brand/logo.ts";
import type { Body as LegacyBody } from "../playbooks/model.ts";
import { patternCheck } from "../ai/clientcheck.ts";
import { carryImages, IMAGE_SECTIONS, type ExportImages, type ImageFacts, type ImageRef, placedImages, readRefs, stepsTakeImages } from "./images.ts";
export * from "./images.ts";
import { normalizeSwimlane, swimlaneSvg, swimlaneTable, type Swimlane } from "./swimlane.ts";
import { cleanMarks, HIGHLIGHTS, type Highlight, marksToHtml, marksToMarkdown, marksToPieces, type Piece, stripMarks, withoutHighlights } from "./marks.ts";
export { stripMarks } from "./marks.ts";

export type DocType = "policy" | "workflow" | "sop" | "playbook" | "checklist";
export const DOC_TYPES: DocType[] = ["policy", "workflow", "sop", "playbook", "checklist"];
// The four process types. A Checklist (step 109c) is a Library type of its own: never a conversion target, never a gig's
// document, never a type an older playbook or DELA's type check turns into.
export const PROCESS_TYPES: DocType[] = ["policy", "workflow", "sop", "playbook"];
export const TYPE_INFO: Record<DocType, { label: string; line: string; example: string }> = {
  policy: { label: "Policy", line: "The rules and boundaries. Says what must and must not happen.", example: "Trust accounting, confidentiality, AI use, file retention" },
  workflow: { label: "Workflow", line: "The map of how work moves through stages and between people.", example: "Intake to signed engagement; matter open to matter close" },
  sop: { label: "SOP", line: "Exact steps for one routine task. Same result every time.", example: "Running a conflict check, opening a matter, depositing a retainer" },
  playbook: { label: "Playbook", line: "Guidance for situations that need judgment: preferred approach, fallbacks, limits, escalation.", example: "Contract negotiation positions, an upset client, a fee dispute" },
  checklist: { label: "Checklist", line: "Short items to tick off each time the work is done. Each use is its own run; the checklist itself never gets ticks.", example: "New matter set-up, an intake packet, month-end close" },
};

// Client lifecycle groups (Section 4) and their ID prefixes
export const LIFECYCLE: Array<{ prefix: string; label: string }> = [
  { prefix: "INT", label: "Intake and conflicts" }, { prefix: "ENG", label: "Engagement and onboarding" }, { prefix: "MAT", label: "Matter management and calendaring" },
  { prefix: "DOC", label: "Documents, drafting and filing" }, { prefix: "BIL", label: "Billing, trust and collections" }, { prefix: "CLS", label: "Matter closing and file retention" },
  { prefix: "ADM", label: "Firm admin (HR, IT, marketing)" },
];
const PREFIXES = LIFECYCLE.map((l) => l.prefix);

export type RoleKind = "attorney" | "staff" | "freelancer";
export const DEFAULT_ROLES: Array<{ name: string; kind: RoleKind }> = [
  { name: "Attorney", kind: "attorney" }, { name: "Supervising attorney", kind: "attorney" }, { name: "Paralegal", kind: "staff" }, { name: "Legal assistant", kind: "staff" },
  { name: "Intake specialist", kind: "staff" }, { name: "Billing/bookkeeper", kind: "staff" }, { name: "Office manager", kind: "staff" }, { name: "Outsourced freelancer", kind: "freelancer" },
];
// The limits a document is held to: the most roles one document holds, the longest role name, and the most time
// rules and triggers. They are settings (documents.roles.max, documents.roles.name_max_chars,
// documents.time_rules.max, documents.triggers.max), never numbers typed here: the api reads them at the start of
// every request and hands them over with setDocLimits. A limit that was never handed over, or that is missing in
// Settings, is not applied (the api then refuses to save documents, see app.ts), so no number is made up here.
export type DocLimits = { roles: number; role_chars: number; time_rules: number; triggers: number };
const NO_LIMITS: DocLimits = { roles: Infinity, role_chars: Infinity, time_rules: Infinity, triggers: Infinity };
let LIMITS: DocLimits = { ...NO_LIMITS };
const limitOf = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : Infinity);
export function setDocLimits(l: Partial<Record<keyof DocLimits, unknown>> | null | undefined): DocLimits {
  LIMITS = { roles: limitOf(l?.roles), role_chars: limitOf(l?.role_chars), time_rules: limitOf(l?.time_rules), triggers: limitOf(l?.triggers) };
  return LIMITS;
}
export const docLimits = (): DocLimits => LIMITS;
export const SOLO_ROLES = ["Attorney", "Outsourced freelancer"];
export const SYSTEM_GROUPS: Array<[string, string]> = [["practice_management", "Practice management"], ["document_management", "Document management"], ["calendaring", "Calendaring"],
  ["billing", "Billing"], ["e_signature", "E-signature"], ["phone_intake", "Phone and intake"], ["other", "Other"]];

export type Raci = Record<string, string>; // role -> "R", "A", "R,A", "C", "I" or ""
export type Rule = { name: string; link: string; verify_by: string };
// Step 72: where a step comes from. "said": the firm stated or confirmed it. "source": from a file the firm attached or one
// of its approved documents. "proposed": DELA's own suggestion that nobody confirmed. "unknown": DELA could not tell and
// left a placeholder. Absent on steps written before step 72, and on steps nobody labeled.
export type Basis = "said" | "source" | "proposed" | "unknown";
export const BASES: Basis[] = ["said", "source", "proposed", "unknown"];
export type DocStep = {
  basis?: Basis;
  // Step 96b-2: the help page of one of the firm's tools this step follows (only links from DELA's notes are kept)
  source_url?: string;
  // Step 96b-3: or the Lawfecta Team's material it follows, when that has no public link ("From the Lawfecta Team's
  // materials: Clio billing guide, page 3"); only labels from DELA's notes are kept
  source_label?: string;
  text: string; role: string; raci: Raci; attorney_decides: boolean; not_judgment: boolean; system: string; menu_path: string; minutes: number | null;
  rule: Rule | null; stage: string; handoff: string; target_time: string; linked_sop: string; screenshot: string; images: ImageRef[];
  // Step 119h: the step's own id, which stays with the step when it is moved, renumbered or reworded (another document's
  // trigger and a time rule point at it). A step saved before step 119h gets one worked out from its words.
  id: string;
  // Step 119h: a person of the firm beside the role (a people id). Shown inside the firm only: see rolesOnly.
  person?: string;
  // Step 119i: a Library document of the same firm this step uses, for example a template (doc: the document's own id;
  // title: its title when the document was last saved). Absent on every step saved before, and on a step that uses
  // none. A reference, never a grant: see rolesOnly and usesSeen.
  uses?: StepUses;
};
export type StepUses = { doc: string; title: string };
export type Decision = { if: string; then: string; attorney_decides: boolean; escalate_to: string; escalate_person?: string };
export type Kpi = { name: string; measures: string; kind: "leading" | "lagging" | ""; source: string; owner_role: string; baseline: string; target: string; rhythm: string };
// Step 119h: a related document or link says what it is for ("before": comes before this document, "next": comes next,
// "with": used with it; an entry saved before step 119h reads as "with"), and may point at a Library document of the
// same firm (doc: the document's own id)
export type LinkKind = "before" | "next" | "with";
export const LINK_KINDS: LinkKind[] = ["before", "next", "with"];
export type Link = { label: string; url: string; kind: LinkKind; doc?: string };
// Step 119h: a role may remember the member category it was picked from (keys of the website's categories: a top level,
// and a sub level when the specific role was picked)
export type RoleCategory = { top: string; sub?: string };
// Step 119h: one time rule. "after" is what starts the clock: words, one of this document's steps (its id) or the
// trigger. "unit" is "" (no time given), "same_day", or a unit that goes with "amount". Never a calendar date.
export type TimeUnit = "hours" | "days" | "business_days" | "weeks" | "months" | "same_day";
export const TIME_UNITS: TimeUnit[] = ["hours", "days", "business_days", "weeks", "months", "same_day"];
export type TimeRule = { id: string; after: { kind: "text" | "step" | "trigger"; text: string; step: string }; amount: number | null; unit: TimeUnit | ""; do: string;
  who: string; who_person?: string; hard: boolean; source: { name: string; link: string }; basis?: Basis };
// Step 119h: one trigger. "event": a sentence. "document": another document of the firm is finished (doc: its id), or
// one step of it (step: the step's id; "" means the whole document is completed). title, code, step_no and step_text
// are what the other document said when this one was last saved, for words in exports and hand-offs.
export type Trigger = { id: string; kind: "event" | "document"; text: string; doc: string; step: string; title: string; code: string; step_no: number | null; step_text: string };
export const NO_DEADLINES_TEXT = "No deadlines apply.";
export type Escalation = { issue: string; decider_role: string; how_fast: string };
// Step 109c: one checklist item. The id is stable across versions (runs, gig scopes and milestones refer to it). role: ""
// (anyone), "attorney_only" (only a verified attorney of the firm records it), or a role name (shown, not enforced).
// Step 124: section is the heading the item sits under ("" for none). Headings are words on the items, in order: every
// item after a heading belongs to it until the next one, so an item with no section after a headed item takes that heading.
export type ChecklistItem = { id: string; text: string; required: boolean; role: string; section: string };
export const ATTORNEY_ONLY = "attorney_only";
// Hard ceilings while reading a body; the settings library.checklist_max_items and library.checklist_item_max_chars are
// the limits, applied by the self-check (blocking) and on create
export const CHECKLIST_CEILING = { items: 500, chars: 2000 };
// Step 142: who a document is written for. "" means nobody said. The independent review reads it (reviewer.ts).
export const AUDIENCES = ["", "Paralegal", "Legal assistant", "Administrative professional", "Bookkeeper", "Billing specialist", "Intake specialist", "Marketing specialist", "IT specialist", "Operations specialist", "Outside service"] as const;
export type DocBody = {
  schema: 2; type: DocType; title: string; lifecycle: string; high_risk: boolean; owner_role: string; process_owner_role: string;
  practice_area: string; jurisdiction: string; role_kinds: Record<string, RoleKind>;
  purpose: string; scope: string; trigger: string; roles: string[]; before_you_start: string[]; steps: DocStep[]; decisions: Decision[];
  timing: string; timing_rule: Rule | null; quality_check: string[]; quality_reviewer_role: string; done_when: string; saved_in: string; related_links: Link[];
  // Step 119h (the plan of 2026-12-12, sections R and V to AA). The older fields stay and say the same in words: "trigger" is
  // the triggers as a sentence, "timing" the time rules as sentences, "timing_rule" the first rule's source (an older
  // verify_by date stays stored there and is not used).
  role_categories: Record<string, RoleCategory>; triggers: Trigger[]; time_rules: TimeRule[]; no_deadlines: boolean;
  time_rules_recheck_months: number | null; // "Check this rule again every": months, or null for no reminder
  owner_person?: string; quality_reviewer_person?: string; // a person of the firm beside the role (see rolesOnly)
  start_point: string; end_point: string; kpis: Kpi[];
  situations: string[]; principles: string[]; preferred: string; fallbacks: string[]; hard_limits: string[]; escalation: Escalation[]; scripts: string[]; examples: string[];
  rules_must: string[]; rules_must_not: string[]; exceptions: string; exceptions_role: string;
  section_images: Record<string, ImageRef[]>; // images on sections other than steps (IMAGE_SECTIONS); never on a Policy
  skipped: string[]; // the process questions the attorney skipped (shown as quality panel flags, never exported)
  items: ChecklistItem[]; // step 109c: a Checklist's items (empty on every other type)
  swimlane?: Swimlane | null; // step 126: a Workflow's swimlane chart (lib/documents/swimlane.ts); step 134: an SOP's too
  // Step 134: on an SOP, which boxes under "Details" the hired freelancer is shown (see SOP_BOXES). The new SOP page
  // writes it; a box that is not in it follows BOX_SHARE_DEFAULT. Absent on every document saved before, and what a
  // freelancer is shown of such a document is what it was before step 134.
  box_share?: Record<string, boolean>;
  // Step 142: who the document is written for ("" or one of AUDIENCES). Absent on a document nobody set it on; a body
  // that carries the key keeps it through every save, on every type, and a value that is not on the list reads as "".
  audience?: string;
};
// Step 134 (docs/briefs/step-134-sop-one-document.md): the parts of an SOP that are boxes under "Details", not sections
// on the page, and whether each is shown to the hired freelancer unless the firm says otherwise. An empty box is
// never a fault of the document, and a filled one is used by Dela AI and by exports whether it is open or shut.
// Step 134 release 2: "Scripts and templates" and "Examples" (what judgment guidance held) are boxes of an SOP too
export const SOP_BOXES = ["timing", "quality_check", "kpis", "scope", "scripts", "examples", "related_links", "change_log"] as const;
export type SopBox = typeof SOP_BOXES[number];
export const BOX_LABEL: Record<SopBox, string> = { timing: "Timing", quality_check: "Quality check", kpis: "KPIs", scope: "Scope", scripts: "Scripts and templates", examples: "Examples", related_links: "Related documents", change_log: "Change log" };
// Related documents have no tick: a document of the firm is named to a freelancer only when it is attached to the gig
// and the change log is the firm's own record and is never handed over
export const BOX_SHARE_DEFAULT: Record<string, boolean> = { timing: true, quality_check: true, scope: true, kpis: false, scripts: true, examples: true };
export const boxShared = (b: Pick<DocBody, "box_share">, key: string): boolean => (b.box_share && typeof b.box_share[key] === "boolean" ? b.box_share[key] : BOX_SHARE_DEFAULT[key] === true);
export function readBoxShare(v: unknown): Record<string, boolean> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const out: Record<string, boolean> = {};
  for (const k of Object.keys(BOX_SHARE_DEFAULT)) { const x = (v as Record<string, unknown>)[k]; if (typeof x === "boolean") out[k] = x; }
  return Object.keys(out).length ? out : null;
}
// Whether a box holds anything (an empty box is left out of an export and of the freelancer's copy)
export function boxFilled(b: DocBody, key: string, changes = 0): boolean {
  if (key === "timing") return b.time_rules.length > 0 || b.no_deadlines || !!b.timing;
  if (key === "quality_check") return b.quality_check.length > 0 || !!b.quality_reviewer_role;
  if (key === "kpis") return b.kpis.length > 0;
  if (key === "scope") return !!b.scope;
  if (key === "scripts") return b.scripts.length > 0;
  if (key === "examples") return b.examples.length > 0;
  if (key === "related_links") return b.related_links.length > 0;
  if (key === "change_log") return changes > 0;
  return false;
}
// The same document without the boxes named (an export the member unticked a part of, a copy for someone outside)
export function withoutBoxes(b: DocBody, keys: string[]): DocBody {
  const o: DocBody = { ...b };
  if (keys.includes("timing")) { o.time_rules = []; o.no_deadlines = false; o.timing = ""; o.timing_rule = null; o.time_rules_recheck_months = null; }
  if (keys.includes("quality_check")) { o.quality_check = []; o.quality_reviewer_role = ""; delete o.quality_reviewer_person; }
  if (keys.includes("kpis")) o.kpis = [];
  if (keys.includes("scope")) o.scope = "";
  if (keys.includes("scripts")) o.scripts = [];
  if (keys.includes("examples")) o.examples = [];
  if (keys.includes("related_links")) o.related_links = [];
  return o;
}

// Step 134 release 2 (brief, Part E): what nobody does without the attorney. Always on the page of an SOP that has an
// entry, in every export and in the freelancer's copy; never a box.
export const NEVER_WITHOUT = "Never without the Attorney";
// The types a member can make or change a document into once "Workflow" and the older "Playbook" type are retired
export const LIVING_TYPES: DocType[] = ["sop", "policy", "checklist"];
export const livingType = (t: string): string => (t === "workflow" || t === "playbook" ? "sop" : t);
// An older judgment document as an SOP, part by part (brief, Part E). Nothing is written by Dela AI and nothing is lost:
// every line moves to the SOP part named in the table, and the version before stays under "Versions".
const both = (a: string, b: string, sep: string) => { const x = (a || "").trim(), y = (b || "").trim(); return !x ? y : !y || x.includes(y) ? x : x + sep + y; };
export function judgmentToSop(b: DocBody): DocBody {
  const lines = (t: string) => t.split(/\n+/).map((x) => x.replace(/^\s*(?:\d+[.)]|[-*])\s+/, "").trim()).filter(Boolean);
  const role = b.owner_role || b.roles[0] || "";
  const steps = [...b.steps, ...lines(b.preferred).map((text) => ({ text, role, ...(role ? { raci: { [role]: "A" } } : {}) }))];
  const decisions = [...b.decisions,
    ...b.fallbacks.map((f) => ({ if: "the preferred approach does not fit", then: "Staff may do this without asking: " + f, attorney_decides: false, escalate_to: "" })),
    ...b.escalation.map((e) => ({ if: e.issue, then: "Escalate" + (e.how_fast ? " (" + e.how_fast + ")" : "") + ".", attorney_decides: false, escalate_to: e.decider_role }))];
  // Nothing is dropped: where the SOP part already holds words, the older part is added after them. An older
  // Playbook-type document could never become a gig, so its scripts and examples start not shared with a freelancer.
  return normalizeDoc({ ...b, type: "sop", trigger: both(b.trigger, b.situations.join("; "), " "), purpose: both(b.purpose, b.principles.join(" "), " "), steps, decisions,
    situations: [], principles: [], preferred: "", fallbacks: [], escalation: [], box_share: { ...BOX_SHARE_DEFAULT, scripts: false, examples: false } });
}

// A Workflow as an SOP, part by part (brief, Part B table), when its editor clicks "Change to an SOP". "Starts when"
// becomes "Trigger", "Finished when" becomes "Done when", each stage is a step that starts a phase of that name, the
// target times go to the "Timing" box, and the KPIs, the linked documents, the chart and the handoffs stay as they are.
export function workflowToSop(b: DocBody): DocBody {
  const times = b.steps.map((st, i) => (st.target_time ? (st.stage || "Step " + (i + 1)) + ": " + st.target_time : "")).filter(Boolean);
  return normalizeDoc({ ...b, type: "sop", trigger: both(b.trigger, b.start_point, " "), done_when: both(b.done_when, b.end_point, " "),
    owner_role: b.owner_role || b.process_owner_role, timing: b.timing || times.join("; "), start_point: "", end_point: "", box_share: { ...BOX_SHARE_DEFAULT } });
}

// The sections of each type, in order (labels as members and exports show them)
export const SECTIONS: Record<DocType, Array<{ key: string; label: string }>> = {
  sop: [{ key: "header", label: "Header" }, { key: "purpose", label: "Purpose" }, { key: "scope", label: "Scope" }, { key: "trigger", label: "Trigger" }, { key: "roles", label: "Roles" },
    { key: "before_you_start", label: "Before you start" }, { key: "steps", label: "Steps" }, { key: "decisions", label: "Decision points and escalation" }, { key: "timing", label: "Timing" },
    { key: "quality_check", label: "Quality check" }, { key: "done_when", label: "Done when" }, { key: "related_links", label: "Related links" }, { key: "change_log", label: "Change log" }],
  workflow: [{ key: "owner", label: "Name and process owner" }, { key: "start_end", label: "Start and end points" }, { key: "stages", label: "Stages" }, { key: "handoffs", label: "Handoffs" },
    { key: "decisions", label: "Decision points" }, { key: "target_times", label: "Target time per stage" }, { key: "linked_sops", label: "Linked SOPs" }, { key: "kpis", label: "KPIs" }],
  playbook: [{ key: "situations", label: "Situations covered" }, { key: "principles", label: "Guiding principles" }, { key: "preferred", label: "Preferred approach" },
    { key: "fallbacks", label: "Acceptable fallbacks" }, { key: "hard_limits", label: "Hard limits" }, { key: "escalation", label: "Escalation" }, { key: "scripts", label: "Scripts and templates" },
    { key: "examples", label: "Examples" }],
  policy: [{ key: "header", label: "Header" }, { key: "purpose", label: "Purpose" }, { key: "scope", label: "Scope" }, { key: "rules", label: "The rules" },
    { key: "exceptions", label: "Exceptions and who approves them" }, { key: "related_links", label: "Related links" }, { key: "change_log", label: "Change log" }],
  checklist: [{ key: "header", label: "Header" }, { key: "items", label: "Items" }, { key: "change_log", label: "Change log" }],
};

// Check of 2026-12-12: asked to change "Name and process owner" of a Workflow, Dela AI changed "purpose", a part a
// Workflow does not show, so the suggestion had no place on the page. Which section shows each part of a document:
const PART_SECTION: Record<string, string[]> = { purpose: ["purpose"], scope: ["scope"], trigger: ["trigger"], before_you_start: ["before_you_start"], timing: ["timing"],
  quality_check: ["quality_check"], quality_reviewer_role: ["quality_check"], done_when: ["done_when"], saved_in: ["done_when"], related_links: ["related_links"],
  rules_must: ["rules"], rules_must_not: ["rules"], exceptions: ["exceptions"], exceptions_role: ["exceptions"], start_point: ["start_end"], end_point: ["start_end"],
  process_owner_role: ["owner"], kpis: ["kpis"], situations: ["situations"], principles: ["principles"], preferred: ["preferred"], fallbacks: ["fallbacks"],
  hard_limits: ["hard_limits", "decisions"], escalation: ["escalation"], scripts: ["scripts"], examples: ["examples"], items: ["items"] };
// A proposed change keeps, as they are now, the parts this type of document has no section for
export function keepUnshown<T extends Record<string, any>>(now: T, change: T): T {
  const shown = new Set((SECTIONS[(now as any).type as DocType] ?? []).map((x) => x.key));
  const out: Record<string, any> = { ...change };
  for (const [part, secs] of Object.entries(PART_SECTION)) if (part in now && !secs.some((k) => shown.has(k))) out[part] = (now as any)[part];
  return out as T;
}
// Review of 2026-12-18: a chat edit by Dela AI that leaves "hard_limits" out must not empty "Never without the
// Attorney". The list changes only when the answer itself carries one.
export function keepLimits<T extends Record<string, any>>(now: T, raw: unknown, change: T): T {
  return Array.isArray((raw as any)?.hard_limits) ? change : { ...change, hard_limits: (now as any).hard_limits };
}
// Whether two documents hold the same words, whatever order their parts are listed in
const sorted = (v: any): any => Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;
export const sameDoc = (a: unknown, b: unknown) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
export const sectionNames = (type: DocType) => (SECTIONS[type] ?? []).filter((x) => x.key !== "change_log").map((x) => x.label);

// ---------- Cleaning ----------
// No em or en dashes anywhere (writing rule), trimmed and length-limited
export const tidy = (t: string) => t.replace(/\s*[—–]\s*/g, ", ").replace(/,\s*,/g, ",").replace(/[ \t]+/g, " ").trim();
const s = (v: unknown, max = 3000) => cleanMarks(tidy(typeof v === "string" ? v.slice(0, max * 2) : typeof v === "number" ? String(v) : "")).slice(0, max);
// A role's name, cut at the setting documents.roles.name_max_chars
const rn = (v: unknown) => s(v, LIMITS.role_chars);
const list = (v: unknown, max = 60, len = 1000): string[] => {
  if (typeof v === "string") v = v.split("\n");
  return Array.isArray(v) ? v.map((x) => s(typeof x === "object" && x ? (x as any).text ?? (x as any).name ?? "" : x, len)).map((x) => x.replace(/^\s*(?:[-•]\s+|\*\s+|\d{1,3}[.)]\s*)+/, "").trim()).filter(Boolean).slice(0, max) : [];
};
const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
const url = (v: unknown) => { const t = s(v, 500); return /^https:\/\/[^\s]+$/i.test(t) || /^[A-Z]{3}-\d{2,3}$/.test(t) ? t : ""; };
const LETTERS = ["R", "A", "C", "I"];
function raciCell(v: unknown): string {
  const set = new Set(String(v ?? "").toUpperCase().split(/[^RACI]+|(?=[RACI])/).filter((x) => LETTERS.includes(x)));
  return LETTERS.filter((l) => set.has(l)).join(",");
}
function rule(v: unknown): Rule | null {
  if (!v || typeof v !== "object") return null;
  const r = { name: s((v as any).name, 200), link: url((v as any).link), verify_by: date((v as any).verify_by) };
  return r.name || r.link || r.verify_by ? r : null;
}

// Step 109c: a checklist's items. An item keeps its id while it has a usable one (letters, digits, _ and -; unique in the
// list); a new item, or a copy with a repeated id, gets a new one. The text is plain (no formatting marks).
const ITEM_ID = /^[A-Za-z0-9_-]{1,40}$/;
export const newItemId = () => "i" + crypto.randomUUID().replaceAll("-", "").slice(0, 12);
export function readItems(v: unknown): ChecklistItem[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: ChecklistItem[] = [];
  let under = "";
  for (const x of v.slice(0, CHECKLIST_CEILING.items)) {
    const o = (typeof x === "string" ? { text: x } : x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const text = stripMarks(s(o.text, CHECKLIST_CEILING.chars)).replace(/\s+/g, " ").trim();
    if (!text) continue;
    let id = typeof o.id === "string" && ITEM_ID.test(o.id) && !seen.has(o.id) ? o.id : "";
    while (!id || seen.has(id)) id = newItemId();
    seen.add(id);
    const named = typeof o.role === "string" ? o.role.trim() : "";
    const role = named === ATTORNEY_ONLY || o.attorney_only === true ? ATTORNEY_ONLY : rn(named);
    const sec = stripMarks(s(o.section, CHECKLIST_CEILING.chars)).replace(/\s+/g, " ").trim();
    if (sec) under = sec;
    out.push({ id, text, required: o.required !== false, role, section: under });
  }
  return out;
}
// Step 124: a checklist's items in their groups, in order: one group per run of items under the same heading (the
// items before the first heading are a group with no heading). from: the number of the group's first item, counted from 1.
export function itemGroups(items: ChecklistItem[]): Array<{ heading: string; from: number; items: ChecklistItem[] }> {
  const out: Array<{ heading: string; from: number; items: ChecklistItem[] }> = [];
  items.forEach((it, i) => {
    const last = out.at(-1);
    if (last && last.heading === (it.section || "")) last.items.push(it);
    else out.push({ heading: it.section || "", from: i + 1, items: [it] });
  });
  return out;
}

// ---------- Step 119h: ids, people, roles with a category, time rules, triggers ----------
const ANY_ID = /^[A-Za-z0-9_-]{1,40}$/;
const PERSON_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const personRef = (v: unknown): string => (typeof v === "string" && PERSON_ID.test(v) ? v : "");
const docRef = personRef; // a Library document's id has the same form
// An id worked out from the words, the same every time the same words are read (so a document saved before ids existed
// reads with the same ids on every read), with "-2", "-3" for a repeat
function wordsId(prefix: string, words: string, seen: Set<string>): string {
  let h1 = 0x811c9dc5, h2 = 5381;
  for (let i = 0; i < words.length; i++) { const c = words.charCodeAt(i); h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0; h2 = (Math.imul(h2, 33) + c) >>> 0; }
  const base = prefix + h1.toString(36) + h2.toString(36);
  let id = base, n = 2;
  while (seen.has(id)) id = base + "-" + n++;
  seen.add(id);
  return id;
}
// Each entry keeps its own id while it has a usable one that no earlier entry has; the others get one from their words
function withIds<T extends { id: string }>(list: T[], prefix: string, words: (x: T) => string): T[] {
  const seen = new Set<string>(), keep = list.map((x) => { const ok = ANY_ID.test(x.id) && !seen.has(x.id); if (ok) seen.add(x.id); return ok; });
  list.forEach((x, i) => { if (!keep[i]) x.id = wordsId(prefix, words(x), seen); });
  return list;
}
export const newStepId = () => "s" + crypto.randomUUID().replaceAll("-", "").slice(0, 12);
const CAT_TOP = /^p[0-9]{1,9}$/, CAT_SUB = /^s[0-9]{1,9}$/;
function roleCategory(v: unknown): RoleCategory | null {
  if (!v || typeof v !== "object") return null;
  const top = String((v as any).top ?? ""), sub = String((v as any).sub ?? "");
  return CAT_TOP.test(top) ? { top, ...(CAT_SUB.test(sub) ? { sub } : {}) } : null;
}
// Step 119i: what a step uses, as { doc, title } or as the bare id of the document
function readUses(v: unknown): StepUses | null {
  const doc = docRef(typeof v === "string" ? v : (v as any)?.doc);
  return doc ? { doc, title: stripMarks(s(typeof v === "string" ? "" : (v as any)?.title, 200)) } : null;
}
function readTimeRules(v: unknown[]): TimeRule[] {
  const out = v.slice(0, LIMITS.time_rules).map((x: any): TimeRule => {
    const o = x && typeof x === "object" ? x : {};
    const a = o.after && typeof o.after === "object" ? o.after : { kind: "text", text: typeof o.after === "string" ? o.after : "" };
    const kind = a.kind === "step" && ANY_ID.test(String(a.step ?? "")) ? "step" : a.kind === "trigger" ? "trigger" : "text";
    const unit: TimeUnit | "" = TIME_UNITS.includes(o.unit) ? o.unit : "";
    const n = Number(o.amount);
    const person = rn(o.who) ? personRef(o.who_person) : "";
    return { id: typeof o.id === "string" ? o.id : "", after: { kind, text: kind === "text" ? s(a.text, 300) : "", step: kind === "step" ? String(a.step) : "" },
      amount: unit && unit !== "same_day" && Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), 10000) : null, unit, do: s(o.do, 1200), who: rn(o.who), hard: o.hard === true,
      source: { name: s(o.source?.name, 200), link: url(o.source?.link) }, ...(person ? { who_person: person } : {}), ...(BASES.includes(o.basis) ? { basis: o.basis as Basis } : {}) };
  }).filter((r) => r.do || r.after.text || r.after.kind !== "text" || r.unit)
    // a unit that needs a number and has none says nothing
    .map((r) => (r.unit && r.unit !== "same_day" && r.amount === null ? { ...r, unit: "" as const } : r));
  return withIds(out, "t", (r) => JSON.stringify([r.after, r.amount, r.unit, r.do]));
}
function readTriggers(v: unknown[]): Trigger[] {
  const out = v.slice(0, LIMITS.triggers).map((x: any): Trigger => {
    const o = typeof x === "string" ? { kind: "event", text: x } : x && typeof x === "object" ? x : {};
    const doc = o.kind === "document" ? docRef(o.doc) : "";
    const no = Number(o.step_no), step = doc && ANY_ID.test(String(o.step ?? "")) ? String(o.step) : "";
    return doc ? { id: typeof o.id === "string" ? o.id : "", kind: "document", text: "", doc, step, title: stripMarks(s(o.title, 200)), code: /^[A-Z]{3}-\d{2,3}$/.test(String(o.code ?? "")) ? String(o.code) : "",
        step_no: step && Number.isInteger(no) && no > 0 && no <= 500 ? no : null, step_text: step ? stripMarks(s(o.step_text, 200)) : "" }
      : { id: typeof o.id === "string" ? o.id : "", kind: "event", text: s(o.text, 600), doc: "", step: "", title: "", code: "", step_no: null, step_text: "" };
  }).filter((g) => g.kind === "document" || g.text);
  return withIds(out, "g", (g) => JSON.stringify([g.kind, g.text, g.doc, g.step]));
}
// What the older fields give when a document has no list yet: the Timing sentence is the first rule's "Do this" and
// the rule or statute its source; the Trigger sentence is the first "Something happens" trigger
function rulesFromOld(timing: string, r: Rule | null, id = ""): TimeRule[] {
  if (!timing || timing === NO_DEADLINES_TEXT) return [];
  return readTimeRules([{ id, do: timing, source: { name: r?.name ?? "", link: r?.link ?? "" } }]);
}
const triggersFromOld = (trigger: string, id = ""): Trigger[] => (trigger ? readTriggers([{ id, kind: "event", text: trigger }]) : []);
// Step 126: a Workflow's "Starts when" is a list of triggers too, as an SOP's "Trigger" is (something happens, or another
// document or one of its steps is done). The list's sentence is kept in the older field every export, check and AI
// reads: "start_point" on a Workflow, "trigger" on every other type.
export const triggerField = (type: DocType): "trigger" | "start_point" => (type === "workflow" ? "start_point" : "trigger");

// Fix (AI review 83): a Workflow's list is used only when it says the same as its "Starts when" words, or names another
// document (those words are then written from it). A list that disagrees and names no document is left over from
// before (an SOP's triggers kept through "Change type", or words a browser without the list or Dela AI wrote): the
// typed words win and become the first trigger, so they are never replaced without a word.
const sameWords = (a: string, b: string) => { const c = (x: string) => x.replace(/\s+/g, " ").trim().slice(0, 560); return c(a) === c(b); };
function wfTriggers(list: unknown, words: string): Trigger[] {
  if (!Array.isArray(list) || !list.length) return triggersFromOld(words);
  const t = readTriggers(list);
  if (!t.length || !words || t.some((g) => g.kind === "document") || sameWords(oldTrigger({ triggers: t } as DocBody), words)) return t.length ? t : triggersFromOld(words);
  return triggersFromOld(words, t[0].id);
}
export function normalizeDoc(raw: unknown): DocBody {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const type: DocType = DOC_TYPES.includes(b.type) ? b.type : "sop";
  const roles = [...new Set(list(b.roles, LIMITS.roles, LIMITS.role_chars))];
  // Step 119h: a role may carry its member category, in role_categories or on the role itself ({ name, category })
  const cats: Record<string, RoleCategory> = {};
  for (const [k, v] of Object.entries(b.role_categories && typeof b.role_categories === "object" ? b.role_categories : {})) { const c = roleCategory(v), n = rn(k); if (c && roles.includes(n)) cats[n] = c; }
  for (const x of Array.isArray(b.roles) ? b.roles : []) { const c = roleCategory(x?.category), n = x && typeof x === "object" ? rn(x.name ?? x.text) : ""; if (c && roles.includes(n)) cats[n] = c; }
  const kinds: Record<string, RoleKind> = {};
  for (const [k, v] of Object.entries(b.role_kinds && typeof b.role_kinds === "object" ? b.role_kinds : {})) if (["attorney", "staff", "freelancer"].includes(String(v))) kinds[rn(k)] = v as RoleKind;
  for (const r of roles) if (!kinds[r]) kinds[r] = guessKind(r);
  const steps = withIds((Array.isArray(b.steps) ? b.steps : []).slice(0, 80).map((x: any): DocStep => {
    const o = typeof x === "string" ? { text: x } : (x ?? {});
    const m = Number(o.minutes);
    const raci: Raci = {};
    for (const [k, v] of Object.entries(o.raci && typeof o.raci === "object" ? o.raci : {})) { const c = raciCell(v); if (c) raci[rn(k)] = c; }
    return {
      text: s(o.text, 1200), role: rn(o.role ?? o.who), raci, attorney_decides: o.attorney_decides === true, not_judgment: o.not_judgment === true,
      system: s(o.system ?? o.tool, 120), menu_path: s(o.menu_path, 300), minutes: Number.isFinite(m) && m > 0 ? Math.min(Math.round(m), 10000) : null,
      rule: rule(o.rule), stage: s(o.stage, 120), handoff: s(o.handoff, 600), target_time: s(o.target_time, 120), linked_sop: s(o.linked_sop, 120),
      screenshot: /^[0-9a-f-]{36}$/.test(String(o.screenshot ?? "")) ? String(o.screenshot) : "",
      images: stepsTakeImages(type) ? readRefs(o.images, (t) => s(t, 200)) : [],
      id: typeof o.id === "string" ? o.id : "", ...(personRef(o.person) && rn(o.role ?? o.who) ? { person: personRef(o.person) } : {}), // a person always stands beside a role
      ...(readUses(o.uses) ? { uses: readUses(o.uses)! } : {}),
      ...(BASES.includes(o.basis) ? { basis: o.basis as Basis } : {}),
      ...(typeof o.source_url === "string" && /^https:\/\/[^\s"'<>]+$/i.test(o.source_url.trim()) && o.source_url.trim().length <= 500 ? { source_url: o.source_url.trim() } : {}),
      ...(typeof o.source_label === "string" && o.source_label.trim() && o.source_label.trim().length <= 200 && !/[<>]|https?:/i.test(o.source_label) ? { source_label: o.source_label.trim() } : {}),
    };
  }).filter((x: DocStep) => x.text), "s", (x) => x.text);
  const decisions = (Array.isArray(b.decisions) ? b.decisions : []).slice(0, 30).map((d: any): Decision => ({ if: s(d?.if, 500), then: s(d?.then, 800), attorney_decides: d?.attorney_decides === true, escalate_to: rn(d?.escalate_to),
    ...(personRef(d?.escalate_person) && rn(d?.escalate_to) ? { escalate_person: personRef(d?.escalate_person) } : {}) })).filter((d: Decision) => d.if || d.then);
  // Step 119h: one list of roles. An "Escalate to" typed by hand is added to the roles (while the list has room); one
  // that differs only in capitals takes the list's spelling.
  for (const d of decisions) {
    if (!d.escalate_to || roles.includes(d.escalate_to)) continue;
    const same = roles.find((r) => r.toLowerCase() === d.escalate_to.toLowerCase());
    if (same) d.escalate_to = same;
    else if (roles.length < LIMITS.roles) { roles.push(d.escalate_to); if (!kinds[d.escalate_to]) kinds[d.escalate_to] = guessKind(d.escalate_to); }
  }
  const timing = s(b.timing, 1200), timing_rule = rule(b.timing_rule), trigger = s(b.trigger, 600);
  const months = Number(b.time_rules_recheck_months);
  const ownerP = rn(b.owner_role) ? personRef(b.owner_person) : "", reviewerP = rn(b.quality_reviewer_role) ? personRef(b.quality_reviewer_person) : "";
  return {
    schema: 2, type, title: s(b.title, 200), lifecycle: PREFIXES.includes(b.lifecycle) ? b.lifecycle : "", high_risk: b.high_risk === true,
    owner_role: rn(b.owner_role), process_owner_role: rn(b.process_owner_role), practice_area: s(b.practice_area, 100), jurisdiction: s(b.jurisdiction, 200), role_kinds: kinds,
    purpose: s(b.purpose, 800), scope: s(b.scope, 1500), trigger, roles, before_you_start: list(b.before_you_start), steps,
    decisions, timing, timing_rule,
    // Step 119h: a list that is there is read as it is (an empty one too); a document without one reads the older field
    // Step 126: a Workflow saved before then has an empty list beside its "Starts when" words: the words are its trigger
    role_categories: cats, triggers: type === "workflow" ? wfTriggers(b.triggers, s(b.start_point, 600)) : Array.isArray(b.triggers) ? readTriggers(b.triggers) : triggersFromOld(trigger),
    time_rules: Array.isArray(b.time_rules) ? readTimeRules(b.time_rules) : b.no_deadlines === true ? [] : rulesFromOld(timing, timing_rule),
    no_deadlines: b.no_deadlines === true, time_rules_recheck_months: Number.isInteger(months) && months > 0 && months <= 120 ? months : null,
    ...(ownerP ? { owner_person: ownerP } : {}), ...(reviewerP ? { quality_reviewer_person: reviewerP } : {}),
    quality_check: list(b.quality_check), quality_reviewer_role: rn(b.quality_reviewer_role),
    done_when: s(b.done_when, 800), saved_in: s(b.saved_in, 300),
    related_links: (Array.isArray(b.related_links) ? b.related_links : []).slice(0, 30).map((l: any): Link => typeof l === "string" ? { label: s(l, 200), url: "", kind: "with" } : { label: s(l?.label, 200), url: url(l?.url), kind: LINK_KINDS.includes(l?.kind) ? l.kind : "with", ...(docRef(l?.doc) ? { doc: docRef(l?.doc) } : {}) }).filter((l: Link) => l.label),
    start_point: s(b.start_point, 600), end_point: s(b.end_point, 600),
    kpis: (Array.isArray(b.kpis) ? b.kpis : []).slice(0, 8).map((k: any): Kpi => ({ name: s(k?.name, 120), measures: s(k?.measures, 300), kind: k?.kind === "leading" || k?.kind === "lagging" ? k.kind : "",
      source: s(k?.source, 200), owner_role: rn(k?.owner_role), baseline: s(k?.baseline, 120), target: s(k?.target, 120), rhythm: s(k?.rhythm, 60) })).filter((k: Kpi) => k.name),
    situations: list(b.situations), principles: list(b.principles), preferred: s(b.preferred, 2000), fallbacks: list(b.fallbacks), hard_limits: list(b.hard_limits),
    escalation: (Array.isArray(b.escalation) ? b.escalation : []).slice(0, 20).map((e: any) => ({ issue: s(e?.issue, 300), decider_role: rn(e?.decider_role), how_fast: s(e?.how_fast, 120) })).filter((e: Escalation) => e.issue),
    scripts: list(b.scripts, 30, 2000), examples: list(b.examples, 20, 1500), rules_must: list(b.rules_must), rules_must_not: list(b.rules_must_not),
    exceptions: s(b.exceptions, 1500), exceptions_role: rn(b.exceptions_role), skipped: list(b.skipped, 10, 80),
    section_images: Object.fromEntries(IMAGE_SECTIONS[type].map((x) => [x.key, readRefs(b.section_images?.[x.key], (t) => s(t, 200))])),
    items: type === "checklist" ? readItems(b.items) : [],
    // Step 126: a body without the key stays without it (an AI answer never holds it: carryPeople puts it back)
    // Step 134: an SOP holds a chart too (the api keeps one only for a member the new SOP page reaches)
    ...((type === "workflow" || type === "sop") && "swimlane" in b ? { swimlane: normalizeSwimlane(b.swimlane) } : {}),
    ...(type === "sop" && readBoxShare(b.box_share) ? { box_share: readBoxShare(b.box_share)! } : {}),
    ...("audience" in b ? { audience: typeof b.audience === "string" && (AUDIENCES as readonly string[]).includes(b.audience) ? b.audience : "" } : {}),
  };
}

export function guessKind(role: string): RoleKind {
  const r = role.toLowerCase();
  if (/attorney|lawyer|partner|counsel/.test(r)) return "attorney";
  if (/freelanc|outsourc|contractor/.test(r)) return "freelancer";
  return "staff";
}
export const isDoc = (raw: unknown) => !!raw && typeof raw === "object" && (raw as any).schema === 2;

// An older playbook (Step 2 format) read as a document. The type comes from the type check (classifyLegacy or the AI).
export function fromLegacy(v1: LegacyBody, type: DocType = "sop"): DocBody {
  const roleLines = (v1.roles || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const roles = [...new Set(roleLines.map((l) => (l.includes(":") ? l.split(":")[0] : l).trim()).filter((r) => r && r.length <= 60))];
  for (const st of v1.steps) if (st.who && !roles.includes(st.who)) roles.push(st.who);
  const steps: DocStep[] = v1.steps.map((st) => {
    const raci: Raci = {};
    if (st.who) raci[st.who] = st.tag === "keep" ? "R,A" : "R";
    return { text: st.text, role: st.who, raci, attorney_decides: st.tag === "keep", not_judgment: false, system: st.tool, menu_path: "", minutes: st.minutes, rule: null,
      stage: "", handoff: "", target_time: "", linked_sop: "", screenshot: st.screenshot, images: [], id: "" };
  });
  const decisions: Decision[] = [
    ...v1.steps.filter((st) => st.decision).map((st) => ({ if: st.decision, then: "", attorney_decides: false, escalate_to: "" })),
    ...v1.review_points.map((t) => ({ if: t, then: "Stop. The attorney decides.", attorney_decides: true, escalate_to: "Attorney" })),
    ...v1.never_delegate.map((t) => ({ if: t, then: "Never delegated. The attorney does this.", attorney_decides: true, escalate_to: "Attorney" })),
  ];
  return normalizeDoc({
    type, title: v1.title, practice_area: v1.practice_area, jurisdiction: v1.jurisdiction, purpose: v1.outcome,
    scope: [v1.practice_area, v1.jurisdiction].filter(Boolean).join(", ") + (v1.when_to_use ? (v1.practice_area || v1.jurisdiction ? ". " : "") + v1.when_to_use : ""),
    trigger: "", roles, before_you_start: [...v1.needs, ...v1.tools.map((t) => "Access to " + t)], steps, decisions, timing: v1.deadlines,
    quality_check: v1.checks, done_when: v1.deliverables, related_links: v1.resources.map((r) => ({ label: r, url: "" })),
    situations: type === "playbook" ? [v1.when_to_use].filter(Boolean) : [], preferred: type === "playbook" ? v1.steps.map((x) => x.text).join(" ") : "",
    hard_limits: type === "playbook" ? v1.never_delegate : [], start_point: type === "workflow" ? v1.when_to_use : "", end_point: type === "workflow" ? v1.deliverables : "",
  });
}

// The guide's type check without AI (used when DELA's AI is not available): judgment words point to a Playbook, several roles
// with handoffs to a Workflow, one path to an SOP
export function classifyLegacy(v1: LegacyBody): { type: DocType; reason: string } {
  const text = [v1.title, v1.outcome, v1.when_to_use, ...v1.steps.map((x) => x.text + " " + x.decision)].join(" ").toLowerCase();
  const judgment = (text.match(/\b(depending on|use judgment|options?|fallbacks?|if the client (is|seems)|negotiat|upset|dispute|consider whether|it depends)\b/g) ?? []).length;
  const roles = new Set(v1.steps.map((x) => x.who.toLowerCase()).filter(Boolean));
  if (judgment >= 2) return { type: "playbook", reason: "It offers options and judgment calls more than one fixed path." };
  if (roles.size >= 3 && v1.steps.length >= 6) return { type: "workflow", reason: "It moves work across " + roles.size + " roles and several stages." };
  return { type: "sop", reason: "It is one clear step-by-step path." };
}

// ---------- Scrubbing: client data and credentials (before drafting and on every save) ----------
const CREDENTIALS: Array<[RegExp, string]> = [
  [/\b(password|passcode|passwd|pwd|pin)\s*(is|:|=)\s*\S+/gi, "[removed: password]"],
  [/\b(user ?name|login|log-in)\s*(is|:|=)\s*\S+/gi, "[removed: login]"],
  [/\b(account|acct|routing|aba|iban|card)\s*(number|no\.?|#)?\s*(is|:|=)?\s*[\d -]{6,}\d/gi, "[removed: account number]"],
  [/\b\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}\b/g, "[removed: card number]"],
];
export function scrubCredentials(text: string): { text: string; removed: boolean } {
  let out = text, removed = false;
  for (const [re, w] of CREDENTIALS) out = out.replace(re, () => { removed = true; return w; });
  return { text: out, removed };
}
// Step 93: sensitive data never stays in a saved document. The same numbers a message refuses (lib/confidential/rules.ts)
// are taken out of a document on every save, with a notice: a Social Security number or ITIN, and a government ID
// number named as such. Passwords, logins, account and card numbers were taken out already.
const IDS: Array<[RegExp, string]> = [
  [/\b(ssn|social security( number| no\.?)?|soc\.? sec\.?)\b[^0-9\n]{0,20}\d{3}[ -]?\d{2}[ -]?\d{4}\b/gi, "[removed: Social Security number]"],
  [/\b(itin|taxpayer identification number)\b[^0-9\n]{0,20}9\d{2}[ -]?\d{2}[ -]?\d{4}\b/gi, "[removed: Social Security number]"],
  [/\b(?!000|666)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g, "[removed: Social Security number]"],
  [/\b(driver'?s?\s+licen[cs]e|passport|state\s+id|government\s+id|green\s+card|alien\s+(registration\s+)?number|a-number)\s*(number|no\.?|num|#)?\s*(is|:|=|-)?\s*(?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{5,14}\b/gi, "[removed: government ID number]"],
];
export function scrubSensitive(text: string): { text: string; removed: boolean; ids: boolean } {
  const c = scrubCredentials(text);
  let out = c.text, ids = false;
  for (const [re, w] of IDS) out = out.replace(re, () => { ids = true; return w; });
  return { text: out, removed: c.removed || ids, ids };
}
// Client data in pasted or uploaded material is replaced with fictional placeholders before drafting (with a notice)
const CLIENT_DATA: Array<[string, RegExp, string]> = [
  ["social security numbers", /\b\d{3}-\d{2}-\d{4}\b/g, "[SSN removed]"],
  ["dates of birth", /\b(dob|d\.o\.b\.|date of birth|born on)\b[:\s]*\(?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|[a-z]+ \d{1,2},? \d{4})/gi, "[date of birth removed]"],
  ["case numbers", /\b(case|cause|docket|index|matter)\s*(no\.?|number|#)\s*[:#]?\s*[a-z0-9]*\d[a-z0-9:-]{3,}/gi, "[Case Number]"],
  ["case numbers", /\b\d{1,2}:\d{2}-[a-z]{2,4}-\d{3,6}\b/gi, "[Case Number]"],
  ["client names", /\b((?:my |our |the )?client(?:'s)?(?: is| named|:|,)?\s+)(?!name\b)[A-Z][a-z]+ [A-Z][a-z]+/g, "<keep>[Client Name]"],
  ["case captions", /\b[A-Z][a-z]+ v\.? [A-Z][a-z]+\b/g, "[Party A] v. [Party B]"],
];
export function scrubClientData(text: string): { text: string; kinds: string[] } {
  let out = text;
  const kinds: string[] = [];
  for (const [k, re, w] of CLIENT_DATA) out = out.replace(re, (...m) => { if (!kinds.includes(k)) kinds.push(k); return w.replace("<keep>", String(m[1] ?? "")); });
  return { text: out, kinds };
}

// Every text field of a document, so the scrub and the checks see all of it
// The same document with the formatting marks taken out of every text. Nothing else changes: no cutting, no cleaning.
export function plainDoc(b: DocBody): DocBody {
  const walk = (v: unknown): unknown => typeof v === "string" ? stripMarks(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)])) : v;
  return walk(b) as DocBody;
}
// "lists" false leaves out the words of the triggers and the time rules: the Trigger and Timing sentences say them too
export function eachText(b: DocBody, fn: (t: string) => string, lists = true): DocBody {
  const m = (t: string) => fn(t);
  const ml2 = (t: string) => (lists ? fn(t) : t);
  const ml = (l: string[]) => l.map(m);
  return normalizeDoc({
    ...b, title: m(b.title), purpose: m(b.purpose), scope: m(b.scope), trigger: m(b.trigger), before_you_start: ml(b.before_you_start),
    steps: b.steps.map((st) => ({ ...st, text: m(st.text), menu_path: m(st.menu_path), handoff: m(st.handoff), images: st.images.map((im) => ({ ...im, caption: m(im.caption) })) })),
    decisions: b.decisions.map((d) => ({ ...d, if: m(d.if), then: m(d.then) })), timing: m(b.timing),
    triggers: (b.triggers ?? []).map((g) => (g.kind === "event" ? { ...g, text: ml2(g.text) } : g)),
    time_rules: (b.time_rules ?? []).map((r) => ({ ...r, do: ml2(r.do), after: { ...r.after, text: ml2(r.after.text) } })), quality_check: ml(b.quality_check), done_when: m(b.done_when), saved_in: m(b.saved_in),
    related_links: b.related_links.map((l) => ({ ...l, label: m(l.label) })), start_point: m(b.start_point), end_point: m(b.end_point),
    // Step 134: a KPI's target and baseline are typed by the firm in the "KPIs" box of an SOP, so they are read too
    kpis: b.kpis.map((k) => ({ ...k, name: m(k.name), measures: m(k.measures), source: m(k.source), baseline: m(k.baseline), target: m(k.target) })),
    situations: ml(b.situations), principles: ml(b.principles), preferred: m(b.preferred), fallbacks: ml(b.fallbacks), hard_limits: ml(b.hard_limits),
    escalation: b.escalation.map((e) => ({ ...e, issue: m(e.issue) })), scripts: ml(b.scripts), examples: ml(b.examples), rules_must: ml(b.rules_must), rules_must_not: ml(b.rules_must_not), exceptions: m(b.exceptions),
    section_images: Object.fromEntries(Object.entries(b.section_images ?? {}).map(([k, v]) => [k, v.map((im) => ({ ...im, caption: m(im.caption) }))])),
    items: (b.items ?? []).map((it) => ({ ...it, text: m(it.text), section: m(it.section ?? "") })),
    ...(b.swimlane ? { swimlane: { ...b.swimlane, lanes: b.swimlane.lanes.map((l) => ({ ...l, name: m(l.name) })), stages: b.swimlane.stages.map((x) => ({ ...x, name: m(x.name) })),
      boxes: b.swimlane.boxes.map((x) => ({ ...x, text: m(x.text) })), arrows: b.swimlane.arrows.map((a) => ({ ...a, label: m(a.label) })) } } : {}),
  });
}
export function docText(b: DocBody, opts: { header?: boolean } = {}): string {
  const out: string[] = [];
  eachText(b, (t) => { if (t) out.push(t); return t; }, false);
  return (opts.header === false ? out.slice(1) : out).join("\n");
}
// Names of real people the firm entered are replaced with their roles (roles, never names)
export function namesToRoles(b: DocBody, people: Array<{ name: string; role: string }>): { body: DocBody; replaced: string[] } {
  const replaced: string[] = [];
  const list = people.filter((p) => p.name.trim().length >= 3).sort((a, z) => z.name.length - a.name.length);
  if (!list.length) return { body: b, replaced };
  const body = eachText(b, (t) => {
    let out = t;
    for (const p of list) {
      const re = new RegExp("\\b" + p.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "gi");
      out = out.replace(re, () => { if (!replaced.includes(p.name)) replaced.push(p.name); return "the " + p.role; });
    }
    return out;
  });
  return { body, replaced };
}

// ---------- Word count (body text only: not the header block, the RACI table or the change log) ----------
export function bodyWords(b: DocBody): number {
  const parts: string[] = [b.purpose, b.scope, b.trigger, ...b.before_you_start, ...b.steps.map((x) => [x.text, x.menu_path, x.handoff].join(" ")), ...b.decisions.map((d) => d.if + " " + d.then),
    b.timing, ...b.quality_check, b.done_when, b.saved_in, ...b.related_links.map((l) => l.label), b.start_point, b.end_point, ...b.kpis.map((k) => [k.name, k.measures, k.source, k.baseline, k.target].join(" ")),
    ...b.situations, ...b.principles, b.preferred, ...b.fallbacks, ...b.hard_limits, ...b.escalation.map((e) => e.issue), ...b.scripts, ...b.examples, ...b.rules_must, ...b.rules_must_not, b.exceptions, ...(b.items ?? []).map((it) => it.text), ...new Set((b.items ?? []).map((it) => it.section ?? ""))];
  return parts.join(" ").split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

// ---------- RACI ----------
export const attorneyRoles = (b: DocBody) => b.roles.filter((r) => (b.role_kinds[r] ?? guessKind(r)) === "attorney");
export const freelancerRoles = (b: DocBody) => b.roles.filter((r) => (b.role_kinds[r] ?? guessKind(r)) === "freelancer");
export const lettersOf = (raci: Raci, l: string) => Object.entries(raci).filter(([, v]) => v.split(",").includes(l)).map(([k]) => k);
export const usesRaci = (t: DocType) => t === "sop" || t === "workflow";

// Words that mean a step needs legal judgment (the checker treats an unflagged one as blocking until the attorney decides)
const JUDGMENT = /\b(decide|decides|decision on|approve|approves|approval of|accept (the |a )?(matter|client|case)|decline (the |a )?(matter|client|case)|advise|legal advice|legal opinion|legal strategy|settle|settlement|sign (the|a|on behalf)|file (it )?with the court|waive|conflict (is|of interest).*(clear|waiv)|privilege|merits)\b/i;
export const looksLikeJudgment = (t: string) => JUDGMENT.test(t);
const VAGUE = ["as needed", "if applicable", "promptly", "timely", "the usual way"];
// A vague word is allowed only with a specific value right after it (for example "promptly (within 1 business day)")
export function vagueWords(text: string): string[] {
  const found: string[] = [];
  const low = text.toLowerCase();
  for (const w of VAGUE) {
    let i = low.indexOf(w);
    while (i >= 0) {
      const after = low.slice(i + w.length, i + w.length + 40);
      if (!/^\W{0,3}(\(|within|by|in|no later than)?\s*\d/.test(after)) { if (!found.includes(w)) found.push(w); }
      i = low.indexOf(w, i + 1);
    }
  }
  return found;
}
// "If the client signs, send the letter." is a clear action: a condition before the comma, then a verb (UX review D03)
const CONDITION = /^(if|when|after|before|once|unless)\b[^,]{1,160},\s*/i;
function notVerb(text: string): boolean {
  const t = String(text ?? "").trim(), rest = t.replace(CONDITION, "");
  return rest !== t ? rest === "" || NOT_VERB.test(rest) : NOT_VERB.test(t);
}
const NOT_VERB = /^(the|a|an|this|that|these|our|your|their|it|if|when|after|before|once|client|clients|attorney|paralegal|staff|we|you|they|he|she|there|all|each|every|step|note|in|on|for|to)\b/i;
export const RULE_WORDS = /\b(rule|rules of|statute|code §|§|frcp|local rule|court rule|filing deadline|deadline to file|days (after|before|from) (service|filing|entry|judgment)|statute of limitations|limitations period)\b/i;
// Step 102: every way DELA words a missing path ("[Add the Clio Manage menu path in your system]", "[Add the OneDrive save path ...]")
const PATH_PLACEHOLDER = /\[(add|check)\b[^\]]*\b(path|menu|button)\b[^\]]*\]/i;
// Any placeholder DELA leaves: "[Add where this lives]", "[Add ...]", "[Check this]"
const ANY_PLACEHOLDER = /\[(add|check|fill in|insert)\b[^\]]{0,160}\]/gi;
// Every place a placeholder sits, so three "[Add where this lives]" count as three (check 44b: "1 placeholder" for three)
export function placeholdersIn(b: DocBody): string[] {
  const all = [...docText(b).matchAll(ANY_PLACEHOLDER)].map((m) => m[0]);
  // A missing path inside a step has its own check ("Exact menu paths in your systems"), so it is not counted twice
  for (const st of b.steps) for (const m of (st.menu_path + "\n" + st.text).matchAll(ANY_PLACEHOLDER)) {
    const at = PATH_PLACEHOLDER.test(m[0]) ? all.indexOf(m[0]) : -1;
    if (at >= 0) all.splice(at, 1);
  }
  return all.slice(0, 50);
}
// Step 104: a Trigger with two cases that each name a document or party ("the Petition (FL-100) is filed, or the firm
// files a Response (FL-120)"), and a Timing that gives one start point only (check 44b: the respondent counted from the Petition)
const CASE_WORD = /\b[A-Z]{1,4}-\d{2,}\b|\b(petitioner|respondent|plaintiff|defendant|claimant|debtor|creditor|landlord|tenant|buyer|seller)\b/i;
export function triggerCases(trigger: string): string[] {
  const words = String(trigger ?? "").split(/,?\s+\bor\b\s+/i).map((x) => x.match(CASE_WORD)?.[0] ?? "");
  return words.length >= 2 && words.every(Boolean) && new Set(words.map((x) => x.toLowerCase())).size === words.length ? words : [];
}
// Timing names each case's own word ("FL-120", "respondent")
export function timingCoversCases(timing: string, cases: string[]): boolean {
  const t = String(timing ?? "").toLowerCase();
  return cases.every((c) => t.includes(c.toLowerCase()));
}
// Step 102: a help center's home page is not a menu path (check 44: "Open Docusign Support Center.; Use the support center page.")
export function helpHomePath(p: string): boolean {
  const s = String(p ?? "").trim();
  return !!s && /\b(support|help)\s*(center|centre|site|page|home)\b/i.test(s) && !/[>›→]|\bclick\b|\bthen\b|\bselect\b|\bchoose\b/i.test(s);
}
// Step 125: a menu path is optional (Stacey 2026-12-13), so a help home page is taken out and the box left empty,
// never filled with a placeholder that then counts as open work
export function noHelpHomePaths(b: DocBody): DocBody {
  for (const st of b.steps) if (helpHomePath(st.menu_path)) st.menu_path = "";
  return b;
}
// Step 125: the steps that name a system but give no menu path. Optional: they lower the review score a little and
// show as an optional item, never as a blocker
export function stepsWithoutPath(b: DocBody): number[] {
  return b.steps.map((st, i) => (st.system.trim() && !st.menu_path.trim() ? i + 1 : 0)).filter(Boolean);
}

export type CheckItem = { id: string; label: string; status: "pass" | "attention" | "blocking"; detail: string; fix: "code" | "ai" | "split" | "image" | ""; steps?: number[]; images?: string[] };
export type CheckContext = { systems: string[]; maxWords: number; maxConsulted: number; kpiMin: number; kpiMax: number; skipped: string[]; people?: Array<{ name: string; role: string }>;
  images?: ImageFacts; imagesPerSlot?: number;
  // Step 109c: the checklist limits from Settings (the api reads them in one place); null or left out when a setting is
  // missing, and a checklist then fails its size check with a plain note instead of a number typed in here
  checklist?: { maxItems: number; itemMaxChars: number } | null;
  // Step 119h: facts about the documents this one points at (by id; one the reader may not open is left out or has
  // open false), and the people ids of the firm's active team. Left out when not known: the check is then not made.
  links?: Record<string, { open: boolean; status: string; steps: string[] }>; members?: string[];
  // Step 134: the new SOP page reaches the reader, so the parts that are boxes ("Scope", "Timing", "Quality check",
  // "Related documents") are optional, and an SOP with more steps than sopLongSteps gets a suggestion to split it
  // (null or left out: no suggestion). Left out everywhere else: the checks are then the ones from before.
  oneDoc?: boolean; sopLongSteps?: number | null;
  // Step 134 release 2: judgment guidance is an SOP, so few steps are not a fault when its decisions are written
  judgment?: boolean };

// The self-check (Sections 2, 3 and 5 of the guide, and the build prompt). Blocking items stop every export, approval and gig.
export function checkDoc(b0: DocBody, c: CheckContext): { items: CheckItem[]; blocking: number; attention: number; words: number } {
  // Step 80b: bold, italic, bullets and links are looks; every check reads the plain words
  const b = plainDoc(b0);
  const items: CheckItem[] = [];
  const add = (id: string, label: string, bad: boolean, detail: string, fix: CheckItem["fix"], level: "attention" | "blocking" = "attention", steps?: number[]) =>
    items.push({ id, label, status: bad ? level : "pass", detail: bad ? detail : "", fix: bad ? fix : "", ...(steps && bad ? { steps } : {}) });
  // Required sections for this type
  const missing: string[] = [];
  const need = (label: string, ok: boolean) => { if (!ok) missing.push(label); };
  if (b.type === "sop") {
    // Step 134: with the new SOP page, the boxes under "Details" are optional; the seven sections on the page are not
    need("Purpose", !!b.purpose); if (!c.oneDoc) need("Scope", !!b.scope); need("Trigger", !!b.trigger || b.triggers.length > 0); need("Roles", b.roles.length > 0); need("Before you start", b.before_you_start.length > 0);
    // rules-ok: 1 step and 3 lines are part of what the check "Steps (at least 3)" means for an SOP that is mostly judgment, like the 3 in its name; not a business number
    need("Steps (at least 3)", b.steps.length >= 3 || (!!c.judgment && b.steps.length >= 1 && b.decisions.length + b.hard_limits.length >= 3)); need("Decision points and escalation", b.decisions.length > 0); if (!c.oneDoc) need("Quality check", b.quality_check.length > 0);
    need("Done when", !!b.done_when); if (!c.oneDoc) need("Related links", b.related_links.length > 0);
  } else if (b.type === "workflow") {
    need("Process owner", !!b.process_owner_role); need("Start point", !!b.start_point); need("End point", !!b.end_point); need("Stages (at least 3)", b.steps.length >= 3);
    need("Handoffs", b.steps.some((x) => x.handoff)); need("Decision points", b.decisions.length > 0); need("Target time per stage", b.steps.length > 0 && b.steps.every((x) => x.target_time));
    need("Linked SOPs", b.steps.some((x) => x.linked_sop));
  } else if (b.type === "checklist") {
    need("Items (at least 1)", b.items.length > 0);
  } else if (b.type === "playbook") {
    need("Situations covered", b.situations.length > 0); need("Guiding principles", b.principles.length > 0); need("Preferred approach", !!b.preferred); need("Acceptable fallbacks", b.fallbacks.length > 0);
    need("Hard limits", b.hard_limits.length > 0); need("Escalation", b.escalation.length > 0); need("Scripts and templates", b.scripts.length > 0); need("Examples", b.examples.length > 0);
  } else {
    need("Purpose", !!b.purpose); need("Scope", !!b.scope); need("The rules", b.rules_must.length + b.rules_must_not.length > 0); need("Exceptions and who approves them", !!b.exceptions);
  }
  // A checklist has no owner field (step 109c): its items say who does each one
  if (b.type !== "checklist") need("Owner role (header)", !!b.owner_role);
  add("sections", "Every required section is filled in", missing.length > 0, "Missing: " + missing.join(", ") + ".", "ai");
  // Questions the attorney skipped
  const skipped = [...new Set([...c.skipped, ...b.skipped])];
  add("skipped", "The process questions are answered", skipped.length > 0, "You skipped: " + skipped.join(", ") + ". Dela AI left these parts general; add them for a better document.", "");
  const text = docText(b);
  const vague = vagueWords(text);
  add("vague", "No vague words without a value", vague.length > 0, "Found: " + vague.map((w) => "\"" + w + "\"").join(", ") + ". Say exactly what and when.", "ai");
  const pc = patternCheck(text);
  add("client_data", "No client names, matter facts or client data", pc.strong.length > 0, "This looks like client information (" + pc.strong.join(", ") + "). Use fictional examples.", "ai");
  add("credentials", "No passwords, logins or account numbers", scrubCredentials(text).removed, "Remove passwords, logins and account numbers. They belong in a password manager.", "code");
  if (c.people?.length) {
    const named = c.people.filter((p) => p.name.trim().length >= 3 && new RegExp("\\b" + p.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(text)).map((p) => p.name);
    add("names", "Roles, not people's names", named.length > 0, "Names found: " + named.join(", ") + ". Use roles; people leave.", "code");
  }
  // Step 102: a placeholder DELA left ("[Add where this lives]", "[Check this]") is still open work, so the panel never
  // says every check passes while one is on the page
  const open = placeholdersIn(b);
  const kinds = [...new Set(open)].slice(0, 3);
  add("placeholders", "No placeholders left", open.length > 0, open.length + (open.length === 1 ? " placeholder is" : " placeholders are") + " still on the page: " + kinds.map((k) => "\"" + k + "\"").join(", ") + ". Fill them in, or take them out if they do not apply.", "");
  // Step 104: every case in the Trigger gets its own start point in Timing
  const cases = b.type === "sop" && b.timing.trim() ? triggerCases(b.trigger) : [];
  // Check 44c: a wrong start date can miss a court deadline, so this one is required before approval, and DELA fixes it
  if (cases.length && !timingCoversCases(b.timing, cases)) {
    add("branch_timing", "Timing covers every case in the Trigger", true, "The Trigger has " + cases.length + " cases (" + cases.join(", ") + "), but Timing does not name each one. Say what to count from for each case, by name, in Timing and in the step that sets the date.", "ai", "blocking");
  }
  if (b.steps.length) {
    const verbs = b.steps.map((st, i) => (notVerb(st.text) ? i + 1 : 0)).filter(Boolean);
    add("verbs", b.type === "workflow" ? "Each stage starts with a verb" : "Each step starts with a verb", verbs.length > 0, "Steps " + verbs.join(", ") + " do not start with a verb.", "ai", "attention", verbs);
    const multi = b.steps.map((st, i) => (/\band then\b|;\s*\w|\.\s+[A-Z][a-z]+\s/.test(st.text) ? i + 1 : 0)).filter(Boolean);
    add("one_action", "One action per step", multi.length > 0, "Steps " + multi.join(", ") + " hold more than one action.", "ai", "attention", multi);
    // Step 102: any "[Add ... path ...]" wording counts, not only the one exact placeholder (check 44: "[Add the Clio Manage
    // menu path in your system]" passed), and a help center's home page is not a path
    const noPath = b.steps.map((st, i) => (PATH_PLACEHOLDER.test(st.menu_path) || PATH_PLACEHOLDER.test(st.text) || helpHomePath(st.menu_path) ? i + 1 : 0)).filter(Boolean);
    // Step 125: menu paths are optional (Stacey 2026-12-13): a step in a system with no path is an optional item, so
    // the panel says so, and nothing about a path ever blocks approval
    const blank = stepsWithoutPath(b).filter((n) => !noPath.includes(n));
    const allNo = [...noPath, ...blank].sort((x, y) => x - y);
    add("menu_paths", "Menu paths in your systems (optional)", allNo.length > 0, "Optional: add the menu path for " + (allNo.length === 1 ? "step " : "steps ") + allNo.join(", ") + " so someone new can find the screen. A step without one still works; the review score is a little lower. Dela AI never invents a path.", "", "attention", allNo);
    // Step 102: what each step hands on, where the next step belongs to someone else (an SOP; a workflow has its own check)
    if (b.type === "sop") {
      const noHand = b.steps.map((st, i) => (i < b.steps.length - 1 && st.role && b.steps[i + 1].role && st.role !== b.steps[i + 1].role && !st.handoff.trim() ? i + 1 : 0)).filter(Boolean);
      add("handoffs", "Each step says what it hands on", noHand.length > 0, "Steps " + noHand.join(", ") + " pass the work to another role. Say what they hand on, to whom and where, under the step's \"Details\".", "", "attention", noHand);
    }
  }
  // Legal guardrails and RACI (blocking)
  if (usesRaci(b.type)) {
    const atts = attorneyRoles(b);
    const unflagged = b.steps.map((st, i) => (!st.attorney_decides && !st.not_judgment && looksLikeJudgment(st.text) ? i + 1 : 0)).filter(Boolean);
    add("judgment", "Every judgment step is flagged \"Attorney decides\"", unflagged.length > 0,
      "Steps " + unflagged.join(", ") + " look like legal judgment. Flag them \"Attorney decides\", or mark them as not a judgment step.", "code", "blocking", unflagged);
    const badA = b.steps.map((st, i) => (lettersOf(st.raci, "A").length !== 1 ? i + 1 : 0)).filter(Boolean);
    const noA = badA.filter((n) => lettersOf(b.steps[n - 1].raci, "A").length === 0), twoA = badA.filter((n) => lettersOf(b.steps[n - 1].raci, "A").length > 1);
    const nums = (l: number[]) => (l.length === 1 ? "Step " + l[0] + " has" : "Steps " + l.join(", ") + " have");
    add("one_a", "Exactly one Accountable (A) for every step", badA.length > 0,
      [noA.length ? nums(noA) + " no Accountable (A). Give each step one owner." : "", twoA.length ? nums(twoA) + " more than one Accountable (A). Two owners means no owner." : ""].filter(Boolean).join(" "), "code", "blocking", badA);
    const notAtt = b.steps.map((st, i) => (st.attorney_decides && !lettersOf(st.raci, "A").some((r) => atts.includes(r)) ? i + 1 : 0)).filter(Boolean);
    add("attorney_a", "An attorney is Accountable for every \"Attorney decides\" step", notAtt.length > 0 || (b.steps.some((x) => x.attorney_decides) && !atts.length),
      atts.length ? "Steps " + notAtt.join(", ") + " are attorney decisions but the A is not an attorney role." : "Add an attorney role to the document.", "code", "blocking", notAtt);
    const manyC = b.steps.map((st, i) => (lettersOf(st.raci, "C").length > c.maxConsulted ? i + 1 : 0)).filter(Boolean);
    add("consulted", "No more than " + c.maxConsulted + " Consulted (C) per step", manyC.length > 0, "Steps " + manyC.join(", ") + " have more than " + c.maxConsulted + " C's. Every consult adds delay.", "", "attention", manyC);
  } else {
    const unflaggedP = b.type === "playbook" && b.escalation.length > 0 && !b.escalation.some((e) => /attorney|partner/i.test(e.decider_role));
    add("judgment", "Judgment calls go to an attorney", unflaggedP, "Name an attorney or partner role in Escalation for what nobody decides alone.", "ai");
  }
  // Court rules, statutes and filing deadlines need a link and a verify-by date
  const today = new Date().toISOString().slice(0, 10);
  // Step 102: a rule named on the step or on Timing counts too (check 44: "Family Code 2104" with no link passed)
  const named = (r: Rule | null) => !!(r && (r.name || r.link));
  const ruleSteps = b.steps.map((st, i) => ((RULE_WORDS.test(st.text) || named(st.rule)) && (!st.rule?.link || !st.rule?.verify_by) ? i + 1 : 0)).filter(Boolean);
  // Step 119h: Timing holds time rules with no fixed date, so it needs the rule's link and no verify-by date
  const timingRule = (RULE_WORDS.test(b.timing) || named(b.timing_rule)) && !b.timing_rule?.link && !b.time_rules.some((r) => r.source.link);
  // The words say what this check asks for: a step's rule needs its link and a verify-by date, Timing only the link
  const ruleFix = ruleSteps.length && timingRule ? "Add each rule's link, and a date to verify the rules in the steps." : timingRule ? "Add the rule's link under Timing." : "Add the rule's link and a date to verify it.";
  add("rules", "Every rule or deadline has a link and a verify-by date", ruleSteps.length > 0 || timingRule,
    [ruleSteps.length ? "Steps " + ruleSteps.join(", ") : "", timingRule ? "Timing" : ""].filter(Boolean).join(" and ") + " mention a court rule, statute or filing deadline. " + ruleFix + " Dela AI copies the rules and deadlines you give it and does not check them.", "", "attention", ruleSteps);
  const stale = b.steps.map((x) => x.rule).filter((r) => r?.verify_by && r.verify_by < today).length;
  add("rules_current", "Rule references are not past their verify-by date", stale > 0, stale + " rule reference" + (stale === 1 ? " is" : "s are") + " past the verify-by date. Check the rule again.", "");
  // Step 119h: time rules, the documents this one points at and the people it names. Suggestions, never blocking.
  // Step 134: a long SOP is hard to follow and to hand over; a suggestion, never blocking
  if (b.type === "sop" && c.oneDoc && c.sopLongSteps && b.steps.length > c.sopLongSteps) {
    add("long_sop", "The SOP is short enough to follow", true, "This SOP has " + b.steps.length + " steps. More than " + c.sopLongSteps + " is hard to follow and to hand over. Consider splitting it into two or more SOPs, one for each part of the work.", "");
  }
  if (SECTIONS[b.type].some((x) => x.key === "timing") && !(c.oneDoc && b.type === "sop")) {
    add("time_rules", "Timing has a time rule, or says no deadlines apply", !b.time_rules.length && !b.no_deadlines, "Add a time rule under Timing (what starts the clock, how long, what to do), or say that no deadlines apply.", "");
  }
  const noSource = b.time_rules.map((r, i) => (r.hard && !r.source.name && !r.source.link ? i + 1 : 0)).filter(Boolean);
  if (b.time_rules.some((r) => r.hard)) add("hard_sources", "Every hard deadline says where it comes from", noSource.length > 0, (noSource.length === 1 ? "Time rule " + noSource[0] + " is" : "Time rules " + noSource.join(", ") + " are") + " a hard deadline with no rule or statute named. Add where it comes from. Dela AI does not check deadlines.", "");
  const gone = (id: string) => { const f = c.links?.[id]; return !f || !f.open || ["archived", "trash", "deleted"].includes(f.status); };
  if (c.links && (b.related_links.some((l) => l.doc) || b.triggers.some((g) => g.kind === "document") || b.steps.some((st) => st.uses))) {
    const lost = [...b.related_links.filter((l) => l.doc && gone(l.doc!)).map((l) => "\"" + l.label + "\" under Related links"),
      ...b.steps.map((st, i) => (st.uses && gone(st.uses.doc) ? "the document " + (b.type === "workflow" ? "stage " : "step ") + (i + 1) + " uses" : "")).filter(Boolean),
      ...b.triggers.filter((g) => g.kind === "document" && gone(g.doc)).map((g) => "the trigger \"" + (g.title || "Another document") + "\""),
      ...b.triggers.filter((g) => g.kind === "document" && g.step && !gone(g.doc) && !c.links![g.doc].steps.includes(g.step)).map((g) => "a step of the trigger \"" + (g.title || "Another document") + "\"")];
    add("linked_docs", "Every linked document can still be opened", lost.length > 0, "No longer available: " + lost.join(", ") + ". Pick another document or step, or take the link out.", "");
  }
  const stepIds = new Set(b.steps.map((st) => st.id));
  const lostStep = b.time_rules.map((r, i) => (r.after.kind === "step" && !stepIds.has(r.after.step) ? i + 1 : 0)).filter(Boolean);
  if (b.time_rules.some((r) => r.after.kind === "step")) add("time_rule_steps", "Every time rule counts from a step that exists", lostStep.length > 0, "Time rule" + (lostStep.length === 1 ? " " + lostStep[0] + " counts" : "s " + lostStep.join(", ") + " count") + " from a step that no longer exists. Pick another start.", "");
  const named2 = peopleIn(b);
  if (c.members && named2.length) {
    const left = named2.filter((x) => !c.members!.includes(x.person));
    add("people", "Every person named is on the firm's team", left.length > 0, "Pick a person again for: " + [...new Set(left.map((x) => x.where))].join(", ") + ". The person named there is no longer on the team, so the document shows the role.", "");
  }
  // KPIs (workflows)
  if (b.type === "workflow") {
    const n = b.kpis.length;
    const incomplete = b.kpis.filter((k) => !k.measures || !k.kind || !k.source || !k.owner_role || !k.baseline || !k.target || !k.rhythm).map((k) => k.name);
    const sys = c.systems.map((x) => x.toLowerCase());
    const unknown = b.kpis.filter((k) => k.source && !/^start logging/i.test(k.source) && sys.length && !sys.some((x) => k.source.toLowerCase().includes(x))).map((k) => k.name);
    add("kpis", c.kpiMin + " to " + c.kpiMax + " complete KPIs from systems you use", n < c.kpiMin || n > c.kpiMax || incomplete.length > 0 || unknown.length > 0,
      [n < c.kpiMin || n > c.kpiMax ? "This workflow has " + n + " KPIs." : "", incomplete.length ? "Fill in every field for: " + incomplete.join(", ") + "." : "",
        unknown.length ? "These come from a system you did not list: " + unknown.join(", ") + ". Use a system you use, or say which field to start logging." : ""].filter(Boolean).join(" "), "ai");
  }
  // Images (docs/briefs/step-2e-document-images.md): a caption on each, and a confirmed client-data check (blocking)
  const placed = placedImages(b);
  if (placed.length) {
    const noCap = placed.filter((x) => !x.inline && !x.caption.trim());
    add("image_captions", "Every image has a caption", noCap.length > 0, noCap.map((x) => x.where + " image is missing a caption.").join(" "), "image");
    if (noCap.length) items[items.length - 1].images = noCap.map((x) => x.id);
    const unchecked = placed.filter((x) => !c.images?.[x.id]?.confirmed);
    add("image_checks", "Every image has a confirmed client-data check", unchecked.length > 0,
      unchecked.map((x) => x.where + " image has no client-data check" + (c.images?.[x.id]?.held ? " (Dela AI's check thinks it may show client information)" : "") + ".").join(" "), "image", "blocking");
    if (unchecked.length) items[items.length - 1].images = unchecked.map((x) => x.id);
    const per = c.imagesPerSlot ?? 3;
    const slots = new Map<string, number>();
    for (const x of placed) slots.set(x.where, (slots.get(x.where) ?? 0) + 1);
    const over = [...slots].filter(([, n]) => n > per).map(([w]) => w);
    add("image_count", "No more than " + per + " images on a step", over.length > 0, over.join(", ") + " " + (over.length === 1 ? "has" : "have") + " more than " + per + " images. Split the step to add more.", "");
  }
  // Step 109c: a checklist within the settings' limits (blocking: approval and exports wait until it fits)
  if (b.type === "checklist" && !c.checklist) {
    add("checklist_size", "The checklist limits are set", true, "The checklist limits (library.checklist_max_items and library.checklist_item_max_chars) are missing in Settings, so this checklist cannot be checked or approved yet. The Lawfecta Team has to set them.", "", "blocking");
  } else if (b.type === "checklist" && c.checklist) {
    const maxN = c.checklist.maxItems, maxC = c.checklist.itemMaxChars;
    const long = b.items.map((it, i) => (it.text.length > maxC ? i + 1 : 0)).filter(Boolean);
    // Step 124: a heading keeps to the item limit too
    const longHeads = [...new Set(b.items.map((it) => it.section).filter((h) => h.length > maxC))];
    add("checklist_size", "No more than " + maxN + " items, each " + maxC + " characters or less", b.items.length > maxN || long.length > 0 || longHeads.length > 0,
      [b.items.length > maxN ? "This checklist has " + b.items.length + " items." : "", long.length ? "Items " + long.join(", ") + " are longer than " + maxC + " characters. Keep each item short and observable." : "",
        longHeads.length ? (longHeads.length === 1 ? "A heading is" : longHeads.length + " headings are") + " longer than " + maxC + " characters. Keep each heading to a few words." : ""].filter(Boolean).join(" "), "", "blocking");
  }
  const words = bodyWords(b);
  if (b.type === "sop") add("length", "SOP is " + c.maxWords + " words or less", words > c.maxWords, "This SOP has " + words + " words of body text. Split it into linked SOPs.", "split");
  return { items, blocking: items.filter((x) => x.status === "blocking").length, attention: items.filter((x) => x.status === "attention").length, words };
}

// Code fixes (the "Fix it" buttons DELA can do without the AI): credentials out, names to roles, judgment steps flagged with
// an attorney as A, and one A per step where it is clear who it is
export function codeFix(b: DocBody, id: string, people: Array<{ name: string; role: string }> = []): DocBody {
  if (id === "credentials") return eachText(b, (t) => scrubCredentials(t).text);
  if (id === "names") return namesToRoles(b, people).body;
  const atts = attorneyRoles(b);
  const att = atts[0] || (b.roles.includes("Attorney") ? "Attorney" : "");
  const out = normalizeDoc(JSON.parse(JSON.stringify(b)));
  if (!att && (id === "judgment" || id === "attorney_a")) { out.roles.push("Attorney"); out.role_kinds["Attorney"] = "attorney"; }
  const A = att || "Attorney";
  for (const st of out.steps) {
    if (id === "judgment" && !st.attorney_decides && !st.not_judgment && looksLikeJudgment(st.text)) st.attorney_decides = true;
    if ((id === "judgment" || id === "attorney_a") && st.attorney_decides) setA(st, A);
    if (id === "one_a" && lettersOf(st.raci, "A").length !== 1) {
      if (st.attorney_decides) setA(st, A);
      else { const r = lettersOf(st.raci, "R"); setA(st, r.length === 1 ? r[0] : st.role && out.roles.includes(st.role) ? st.role : out.owner_role || A); }
    }
  }
  return out;
}
function setA(st: DocStep, role: string) {
  for (const k of Object.keys(st.raci)) st.raci[k] = st.raci[k].split(",").filter((x) => x !== "A").join(",");
  st.raci[role] = [...new Set([...(st.raci[role] ? st.raci[role].split(",") : []), "A"])].sort((a, z) => LETTERS.indexOf(a) - LETTERS.indexOf(z)).join(",");
  for (const k of Object.keys(st.raci)) if (!st.raci[k]) delete st.raci[k];
}

// Next review: 3 months for trust, conflicts and deadline documents, 12 for the rest
export const HIGH_RISK = /\b(trust|iolta|retainer deposit|conflict|deadline|calendar|statute of limitations|docket)\b/i;
export const looksHighRisk = (b: DocBody) => HIGH_RISK.test([b.title, b.purpose, b.scope, b.trigger].join(" "));

export function guessLifecycle(text: string): string {
  const t = text.toLowerCase();
  if (/intake|inquir|lead|conflict|consult/.test(t)) return "INT";
  if (/engagement|onboard|welcome|retain(er)? agreement/.test(t)) return "ENG";
  if (/trust|invoice|bill|collect|fee|payment|retainer|reconcil/.test(t)) return "BIL";
  // Step 102: "disclosure" holds the letters "clos"; only closing words count (check 44)
  if (/\bclos(e|es|ed|ing|ure)\b|retention|archiv|disengage/.test(t)) return "CLS";
  if (/draft|document|filing|file with|e-?fil|pleading|contract|motion|\bserve[ds]?\b|service of process|proof of service|disclosure|declaration|petition/.test(t)) return "DOC";
  if (/matter|calendar|deadline|docket|case manag/.test(t)) return "MAT";
  return "ADM";
}

// ---------- The starter library (7 lifecycle groups) ----------
export type Starter = { id: string; lifecycle: string; type: DocType; title: string; trigger: string; done: string; high_risk?: boolean; kpi?: string };
export const STARTERS: Starter[] = [
  { id: "int-inquiry", lifecycle: "INT", type: "sop", title: "Respond to a new inquiry", trigger: "A prospective client calls, emails or fills in the website form", done: "The inquiry is logged and a consult is booked or declined" },
  { id: "int-conflict", lifecycle: "INT", type: "sop", title: "Run a conflict check", trigger: "A prospective client asks for a consult", done: "The conflict result is recorded and the attorney decided to clear or decline", high_risk: true },
  { id: "int-workflow", lifecycle: "INT", type: "workflow", title: "Intake to signed engagement", trigger: "A new inquiry arrives", done: "The engagement letter is signed and the matter is open", kpi: "intake" },
  { id: "eng-letter", lifecycle: "ENG", type: "sop", title: "Send the engagement letter", trigger: "The attorney accepts the matter", done: "The signed engagement letter is saved to the matter" },
  { id: "eng-onboard", lifecycle: "ENG", type: "sop", title: "Onboard a new client", trigger: "The engagement letter is signed", done: "The client has the welcome packet and the portal invitation" },
  { id: "mat-open", lifecycle: "MAT", type: "sop", title: "Open a matter", trigger: "The engagement letter is signed and the retainer is received", done: "The matter is open in the practice management system with the team assigned" },
  { id: "mat-calendar", lifecycle: "MAT", type: "sop", title: "Calendar a court deadline", trigger: "A court order, notice or rule sets a date", done: "The deadline and its reminders are on the calendar and checked by a second person", high_risk: true },
  { id: "mat-workflow", lifecycle: "MAT", type: "workflow", title: "Matter open to matter close", trigger: "A matter is opened", done: "The matter is closed and the file is archived", kpi: "matter" },
  { id: "mat-upset", lifecycle: "MAT", type: "playbook", title: "Handle an upset client", trigger: "A client is upset or complains", done: "The client is heard, the issue is logged and the attorney decided the next step" },
  { id: "doc-review", lifecycle: "DOC", type: "sop", title: "Draft and send a document for attorney review", trigger: "A draft is assigned", done: "The attorney approved the draft or sent it back with changes", kpi: "documents" },
  { id: "doc-efile", lifecycle: "DOC", type: "sop", title: "File a document with the court", trigger: "The attorney approved a filing", done: "The filing is accepted and the stamped copy is saved to the matter", high_risk: true },
  { id: "doc-negotiate", lifecycle: "DOC", type: "playbook", title: "Contract negotiation positions", trigger: "The other side sends a markup", done: "Every change is accepted, countered or escalated to the attorney" },
  { id: "bil-trust", lifecycle: "BIL", type: "sop", title: "Deposit a retainer to trust", trigger: "A retainer payment arrives", done: "The deposit is in the trust account and recorded in the client ledger", high_risk: true },
  { id: "bil-recon", lifecycle: "BIL", type: "sop", title: "Monthly three-way trust reconciliation", trigger: "The bank statement for the month arrives", done: "Bank, trust journal and client ledgers match and the report is signed", high_risk: true, kpi: "trust" },
  { id: "bil-invoice", lifecycle: "BIL", type: "workflow", title: "Work to invoice to payment", trigger: "Time is recorded on a matter", done: "The invoice is paid", kpi: "billing" },
  { id: "bil-fee", lifecycle: "BIL", type: "playbook", title: "Handle a fee dispute", trigger: "A client disputes a bill", done: "The dispute is resolved or escalated to the attorney" },
  { id: "bil-trust-policy", lifecycle: "BIL", type: "policy", title: "Trust accounting policy", trigger: "", done: "", high_risk: true },
  { id: "cls-close", lifecycle: "CLS", type: "sop", title: "Close a matter", trigger: "The work on the matter is finished", done: "The closing letter is sent, the trust balance is zero and the file is archived" },
  { id: "cls-retention", lifecycle: "CLS", type: "policy", title: "File retention policy", trigger: "", done: "" },
  { id: "adm-confidential", lifecycle: "ADM", type: "policy", title: "Confidentiality policy", trigger: "", done: "" },
  { id: "adm-ai", lifecycle: "ADM", type: "policy", title: "AI use policy", trigger: "", done: "" },
  { id: "adm-hire", lifecycle: "ADM", type: "sop", title: "Onboard a new staff member", trigger: "A new hire's start date is set", done: "The new hire has access, training and a signed confidentiality agreement", kpi: "sop_health" },
];

// KPI starting points (Section 6, "Examples by workflow")
export const KPI_EXAMPLES: Record<string, string[]> = {
  intake: ["Lead response time", "Consult-to-signed conversion rate", "Days from consult to signed engagement letter"],
  conflicts: ["Percent of checks done before the consult", "Conflict check turnaround time"],
  matter: ["Case cycle time", "Time spent in each stage", "Missed or near-miss deadlines (target zero)"],
  documents: ["Rework rate (drafts sent back for errors)", "First-pass approval rate"],
  billing: ["Utilization rate", "Realization rate", "Collection rate", "Days from work to invoice", "A/R over 90 days"],
  trust: ["Monthly three-way reconciliation done on time", "Number of reconciliation exceptions"],
  client: ["Client satisfaction or NPS", "Response time to client messages", "Complaints"],
  sop_health: ["Percent of documents reviewed on schedule", "New hire time to working independently", "Errors traced to an unclear SOP"],
};

// ---------- What a gig hands the freelancer ----------
// An SOP: every step. A Workflow: only the steps where a freelancer role is R. Purpose, Before you start, Steps, Timing,
// Quality check and Done when; nothing else. Policies and Playbooks never become gigs.
// Step 56: a gig may hand over only some of those steps. "nos" are step numbers in the document, counted from 1; a
// number the gig may not hand over is ignored. "eligible" lists the numbers a gig of this document may choose from.
export type GigPart = { ok: boolean; reason?: string; purpose: string; before_you_start: string[]; before_images: ImageRef[]; steps: DocStep[]; timing: string; quality_check: string[]; done_when: string; checkpoints: number[]; images: number;
  nos: number[]; eligible: number[]; of: number; whole: boolean; before: string; after: string };
export function gigPart(b0: DocBody, nos?: number[] | null): GigPart {
  // Step 119h: what a gig hands over names roles only, never a person of the firm
  const b = rolesOnly(plainDoc(b0));
  const empty = { purpose: "", before_you_start: [], before_images: [], steps: [], timing: "", quality_check: [], done_when: "", checkpoints: [], images: 0, nos: [], eligible: [], of: 0, whole: true, before: "", after: "" };
  if (b.type !== "sop" && b.type !== "workflow") return { ok: false, reason: "type_not_for_gigs", ...empty };
  const fl = freelancerRoles(b);
  const all = b.steps.map((st, i) => ({ st, no: i + 1 })).filter((x) => b.type === "sop" || fl.some((r) => (x.st.raci[r] ?? "").split(",").includes("R")));
  if (!all.length) return { ok: false, reason: "no_freelancer_steps", ...empty };
  const want = Array.isArray(nos) ? nos.filter((n) => Number.isInteger(n)) : [];
  const picked = want.length ? all.filter((x) => want.includes(x.no)) : all;
  if (!picked.length) return { ok: false, reason: "no_steps_chosen", ...empty, eligible: all.map((x) => x.no), of: b.steps.length };
  const steps = picked.map((x) => x.st), first = picked[0].no, last = picked[picked.length - 1].no;
  const before_images = b.type === "sop" ? b.section_images.before_you_start ?? [] : [];
  return { ok: true, purpose: b.purpose, before_you_start: b.before_you_start, before_images, steps, timing: b.timing, quality_check: b.quality_check, done_when: b.done_when,
    checkpoints: steps.map((st, i) => (st.attorney_decides ? i + 1 : 0)).filter(Boolean), images: new Set([...before_images, ...steps.flatMap((st) => st.images)].map((x) => x.id)).size,
    nos: picked.map((x) => x.no), eligible: all.map((x) => x.no), of: b.steps.length, whole: picked.length === all.length,
    // What happens just before and just after the part, so the person doing it knows where their work sits
    before: first > 1 ? b.steps[first - 2].text : "", after: last < b.steps.length ? b.steps[last].text : "" };
}

// Step 72: what code can tell without trusting the AI's own label. A step that still carries a placeholder or a
// "Check this" is not known, whatever label came with it. A label is never upgraded here.
export function settleBasis(b: DocBody): DocBody {
  for (const st of b.steps) {
    const open = /\[Add |\[Check|Check this/i.test(st.text + " " + st.menu_path);
    if (open && st.basis && st.basis !== "unknown") st.basis = "unknown";
    else if (open && !st.basis && b.steps.some((x) => x.basis)) st.basis = "unknown";
  }
  return b;
}

// Step 71: the steps a part builds on that are not handed over. For each run of chosen steps, the step right before it:
// the freelancer starts from its result, so the firm has to supply that result (or hand the step over too).
export function gigPrereqs(b: DocBody, nos?: number[] | null): Array<{ no: number; text: string; label: string }> {
  const part = gigPart(b, nos);
  if (!part.ok || part.whole && part.nos.length === b.steps.length) return [];
  const picked = new Set(part.nos), out: Array<{ no: number; text: string; label: string }> = [];
  for (const n of part.nos) {
    const before = n - 1;
    if (before < 1 || picked.has(before) || out.some((x) => x.no === before)) continue;
    const text = stripMarks(String(b.steps[before - 1]?.text ?? "")).replace(/\s+/g, " ").trim();
    out.push({ no: before, text, label: ("Result of step " + before + ", which the firm keeps: " + text).slice(0, 200) });
  }
  return out;
}

// Plan section P ("Delegate" leads to a Flex Gig): the roles that do the work of a step. The step's own role first,
// then every role marked R in "Who does what".
export const stepDoers = (st: DocStep): string[] => [...new Set([st.role, ...Object.entries(st.raci ?? {}).filter(([, v]) => String(v ?? "").split(",").includes("R")).map(([r]) => r)]
  .map((r) => String(r ?? "").trim()).filter(Boolean))];
// Suggested milestones for a gig that hands over the steps "nos": one per run of chosen steps that follow each other
// and have the same role. Each has a title, what "done" looks like (from the steps' own words, the quality check and
// "Done when") and, where a time rule counts from one of its steps, that rule in words. Never a price, an amount or a
// calendar date, and never a person: the proposal and the agreement set the amounts.
export type GigMilestoneIdea = { title: string; done: string; due: string[]; nos: number[]; role: string };
export function gigMilestoneIdeas(b0: DocBody, nos: number[], cap: number): GigMilestoneIdea[] {
  const b = rolesOnly(plainDoc(b0));
  const word = b.type === "workflow" ? "stage" : "step", Word = b.type === "workflow" ? "Stage" : "Step";
  const one = (t: string, max: number) => { const x = String(t ?? "").replace(/\s+/g, " ").trim(); return x.length <= max ? x : x.slice(0, max).replace(/\s+\S*$/, "").replace(/[,;:.\s]+$/, "") + "..."; };
  const picked = [...new Set(nos)].filter((n) => Number.isInteger(n) && n >= 1 && n <= b.steps.length).sort((x, y) => x - y);
  const groups: Array<{ nos: number[]; role: string }> = [];
  for (const n of picked) {
    const role = stepDoers(b.steps[n - 1])[0] ?? "", g = groups.at(-1);
    if (g && g.role === role && g.nos.at(-1) === n - 1) g.nos.push(n); else groups.push({ nos: [n], role });
  }
  // More groups than a gig may hold milestones: the last ones are joined
  while (groups.length > Math.max(1, cap)) { const last = groups.pop()!, prev = groups.at(-1)!; prev.nos.push(...last.nos); if (prev.role !== last.role) prev.role = ""; }
  const span = (g: number[]) => g.length === 1 ? Word + " " + g[0] : g.every((n, i) => i === 0 || n === g[i - 1] + 1) ? Word + "s " + g[0] + " to " + g.at(-1)
    : Word + "s " + g.slice(0, -1).join(", ") + " and " + g.at(-1);
  const end = (t: string) => /[.!?]$/.test(t) ? t : t + ".";
  return groups.map((g, gi) => {
    const first = b.steps[g.nos[0] - 1], lastNo = g.nos.at(-1)!, last = b.steps[lastNo - 1], final = gi === groups.length - 1;
    const done = [last.handoff ? "Handed on: " + end(one(last.handoff, 200)) : Word + " " + lastNo + " is finished: " + end(one(last.stage && b.type === "workflow" ? last.stage + ": " + last.text : last.text, 200)),
      final && b.quality_check.length ? "Quality check: " + end(one(b.quality_check.map((q) => q.replace(/[.\s]+$/, "")).join("; "), 300)) : "",
      final && lastNo === b.steps.length && b.done_when ? "Done when: " + end(one(b.done_when, 200)) : ""].filter(Boolean).join(" ");
    const due = b.time_rules.map((r) => {
      const no = r.after.kind === "step" ? b.steps.findIndex((st) => st.id === r.after.step) + 1 : 0;
      if (!no || !g.nos.includes(no)) return "";
      const when = r.unit === "same_day" ? "Due the same day as " + word + " " + no : r.unit && r.amount ? "Due " + r.amount + " " + UNIT_WORDS[r.unit][r.amount === 1 ? 0 : 1] + " after " + word + " " + no : "";
      return when ? one(when + (r.do ? ": " + r.do.replace(/[.\s]+$/, "") : "") + (r.hard ? " (hard deadline)" : ""), 240) : "";
    }).filter(Boolean);
    return { title: one(span(g.nos) + ": " + one(b.type === "workflow" && first.stage ? first.stage : first.text, 70), 120), done, due, nos: g.nos, role: g.role };
  });
}
// The time rules that still mean something to a gig for the steps "nos": a rule that counts from a step the firm keeps
// is left out
export function gigTimingFor(b0: DocBody, nos: number[]): string {
  const b = rolesOnly(plainDoc(b0));
  if (!b.time_rules.length) return b.timing;
  return b.time_rules.filter((r) => r.after.kind !== "step" || nos.includes(b.steps.findIndex((st) => st.id === r.after.step) + 1)).map((r) => timeRuleSentence(r, b)).filter(Boolean).join("\n").slice(0, 1200);
}

// Plan sections W and X, the hand-off: the time rules that go with the steps "nos" (a rule that counts from a step
// the firm keeps, or from a step that is gone, is left out) and the rules for the whole document (they count from
// words or from the trigger). Each is a sentence, never a calendar date, with its "Hard deadline" mark, the role and
// where it comes from. Roles only: a person of the firm is never in it.
export type HandoffRule = { id: string; sentence: string; hard: boolean; who: string; source: { name: string; link: string }; step_no: number | null; from_trigger: boolean };
export function handoffTimeRules(b0: DocBody, nos: number[]): HandoffRule[] {
  const b = rolesOnly(plainDoc(b0));
  return b.time_rules.map((r): HandoffRule | null => {
    const no = r.after.kind === "step" ? b.steps.findIndex((st) => st.id === r.after.step) + 1 : 0;
    if (r.after.kind === "step" && (!no || !nos.includes(no))) return null;
    const sentence = timeRuleSentence({ ...r, hard: false, who: "" }, b);
    return sentence ? { id: r.id, sentence, hard: r.hard, who: r.who, source: { name: r.source.name, link: r.source.link }, step_no: no || null, from_trigger: r.after.kind === "trigger" } : null;
  }).filter((x): x is HandoffRule => !!x);
}
// The related documents and links of a hand-off, in the order "Comes before", "Comes next", "Used with this". What
// a freelancer may open or see of each is decided where the gig is read (a link never grants access).
export const LINK_KIND_WORDS: Record<LinkKind, string> = { before: "Comes before", next: "Comes next", with: "Used with this" };
export function handoffLinks(b0: DocBody): Link[] {
  const b = plainDoc(b0);
  return LINK_KINDS.flatMap((k) => b.related_links.filter((l) => l.kind === k));
}
// The document as a hired freelancer's own copy (their Word file): roles only, the steps handed over ("nos"; null is
// the whole document), the time rules that go with those steps, no reminder of the firm's own, and no other document
// of the firm named by a trigger.
// Fix (AI review of 0.71): a trigger that points at another document of the firm is written in the plain words of the
// gig page, once: no title, no ID and no reference to that document ever reaches the freelancer's file.
export const OTHER_DOC_TRIGGER = "Another document of the firm is finished.";
export function freelancerCopy(b0: DocBody, nos: number[] | null): DocBody {
  const db = rolesOnly(normalizeDoc(b0));
  db.time_rules_recheck_months = null;
  // Fix (AI review of step 126): a Workflow's "Next after this is done" names the firm's other documents; the copy keeps
  // only what the firm typed itself (a web link or plain words), never a link to one of its Library documents
  // Fix (AI review 83): every link of a Workflow to a Library document is left out, whatever its kind (a link of another
  // kind can stay in the body from before "Change type"); the gig page leaves them out too (gigRelated)
  if (db.type === "workflow") db.related_links = db.related_links.filter((l) => !l.doc);
  if (db.triggers.some((g) => g.kind === "document")) {
    let told = false;
    db.triggers = db.triggers.flatMap((g): Trigger[] => {
      if (g.kind !== "document") return [g];
      if (told) return [];
      told = true;
      return [{ id: g.id, kind: "event", text: OTHER_DOC_TRIGGER, doc: "", step: "", title: "", code: "", step_no: null, step_text: "" }];
    });
    db[triggerField(db.type)] = oldTrigger(db); // a Workflow's "Starts when" words name no document of the firm either
  }
  // Fix (AI review 118): the freelancer's file follows "Share with the freelancer" too. A box the firm does not share
  // is not in it; the KPIs are in no file of a document saved before the ticks existed, as before.
  if (db.type === "sop") {
    const out = db.box_share ? ["timing", "quality_check", "scope", "kpis", "scripts", "examples"].filter((k) => !boxShared(db, k)) : ["kpis"];
    Object.assign(db, withoutBoxes(db, out));
    delete db.box_share;
  }
  if (!nos) return db;
  const part = gigPart(db, nos);
  if (!part.ok) return db;
  const keep = new Set(part.steps.map((st) => st.id)), had = db.time_rules.length;
  db.steps = part.steps;
  db.time_rules = db.time_rules.filter((r) => r.after.kind !== "step" || keep.has(r.after.step));
  if (had) db.timing = db.time_rules.length ? gigTimingFor(db, db.steps.map((_, i) => i + 1)) : "";
  return db;
}

// ---------- Exports ----------
export type Change = { at: string; what: string; by: string; approved_by: string };
export type DocMeta = { version: number; date: string; status: string; firm: string; doc_id: string; last_reviewed: string; next_review: string; changes: Change[];
  // Step 134: the new SOP page reaches the person exporting: the page's sections first, then each filled box
  // ("leave_out": the boxes the member unticked for this file)
  one?: boolean; leave_out?: string[] };
const approved = (m: DocMeta) => m.status === "approved";
const DRAFT_BANNER = "Draft, not approved";
type Block = { title: string; paras?: string[]; items?: string[]; numbered?: boolean; start?: number; ck?: boolean; table?: { head: string[]; rows: string[][] }; images?: ImageRef[]; itemImages?: ImageRef[][]; svg?: string };

function raciTable(b: DocBody): Block | null {
  if (!usesRaci(b.type) || !b.steps.length || !b.roles.length) return null;
  return { title: "RACI", table: { head: [b.type === "workflow" ? "Stage" : "Step", ...b.roles], rows: b.steps.map((st, i) => [(i + 1) + ". " + stripMarks(st.stage || st.text).slice(0, 80), ...b.roles.map((r) => (st.raci[r] ?? "").replace(",", ", "))]) } };
}
function stepLine(st: DocStep, b: DocBody): string {
  const bits = [st.role && "Role: " + st.role, st.system && "System: " + st.system, st.menu_path && "Where: " + st.menu_path, st.minutes && "About " + st.minutes + " min", st.uses?.title && "Uses: " + st.uses.title,
    st.rule && (st.rule.name || st.rule.link) && "Rule: " + [st.rule.name, st.rule.link].filter(Boolean).join(" ") + (st.rule.verify_by ? " (verify by " + st.rule.verify_by + ")" : "")].filter(Boolean);
  const wf = b.type === "workflow" ? [st.handoff && "Handoff: " + st.handoff, st.target_time && "Target time: " + st.target_time, st.linked_sop && "SOP: " + st.linked_sop].filter(Boolean)
    : st.handoff ? ["Hands on: " + st.handoff] : []; // Step 102: an SOP step says what it hands on, too
  return (st.stage ? st.stage + ": " : "") + st.text + (st.attorney_decides ? " ATTORNEY DECIDES." : "") + (bits.length || wf.length ? "\n" + [...bits, ...wf].join("; ") : "");
}
export function blocks(b: DocBody, m: DocMeta): Block[] {
  const out: Block[] = [];
  const header: string[][] = [["Title", b.title], ["Type", TYPE_INFO[b.type].label], ["ID", m.doc_id], ["Version", String(m.version)], ["Owner (role)", b.owner_role], ["Last reviewed", m.last_reviewed], ["Next review", m.next_review]];
  out.push({ title: "Header", table: { head: ["", ""], rows: header.map(([k, v]) => [k, v || "Not set"]) } });
  const decisions = b.decisions.map((d) => (d.if ? "If " + d.if.replace(/^if\s+/i, "") + ", " : "") + d.then + (d.attorney_decides ? " ATTORNEY DECIDES." : "") + (d.escalate_to ? " (Escalate to: " + d.escalate_to + ")" : ""));
  // Related documents and links, in words and in the order of the page: what comes before, what comes next, what is
  // used with this document. A document that only holds older links (all "used with this") reads as it always did.
  const sorts = b.related_links.some((l) => l.kind !== "with");
  const links = handoffLinks(b).map((l) => (sorts ? LINK_KIND_WORDS[l.kind] + ": " : "") + l.label + (l.url ? " (" + l.url + ")" : ""));
  // More than one trigger: each on its own line, in words
  const trig: Block = b.triggers.length > 1 ? { title: "Trigger", items: b.triggers.map(triggerSentence).filter(Boolean) } : { title: "Trigger", paras: [b.trigger] };
  // Step 119h: each time rule is one sentence, then where it comes from (the older "verify by" date is no longer shown)
  const timeRules = b.time_rules.map((r) => { const src = [r.source.name, r.source.link].filter(Boolean).join(" "); return timeRuleSentence(r, b) + (src ? " Rule: " + src : ""); }).filter(Boolean);
  const timingBlock: Block = { title: "Timing", paras: timeRules.length ? [...timeRules, ...(b.time_rules_recheck_months ? ["Check these rules again every " + b.time_rules_recheck_months + (b.time_rules_recheck_months === 1 ? " month." : " months.")] : [])]
    : [b.no_deadlines ? NO_DEADLINES_TEXT : b.timing] };
  const kpiBlock: Block = { title: "KPIs", table: { head: ["KPI", "Measures", "Type", "Source", "Owner", "Baseline", "Target", "Review"], rows: b.kpis.map((k) => [k.name, k.measures, k.kind, k.source, k.owner_role, k.baseline, k.target, k.rhythm]) } };
  if (b.type === "sop" && m.one) {
    // Step 134: the seven sections of the page in its order, the chart after the steps, then each box that holds
    // something and was not unticked
    const has = (k: string) => !(m.leave_out ?? []).includes(k) && boxFilled(b, k, m.changes.length);
    out.push({ title: "Purpose", paras: [b.purpose] }, trig, { title: "Roles", items: b.roles });
    out.push({ title: "Before you start", items: b.before_you_start, images: b.section_images.before_you_start ?? [] }, { title: "Steps", items: b.steps.map((st) => stepLine(st, b)), numbered: true, itemImages: b.steps.map((st) => st.images) });
    const r = raciTable(b); if (r) out.push(r);
    const sl = b.swimlane?.boxes.length ? b.swimlane : null;
    if (sl) out.push({ title: "Swimlane chart", table: swimlaneTable(sl), svg: swimlaneSvg(sl) });
    out.push({ title: "Decision points and escalation", items: decisions });
    if (b.hard_limits.length) out.push({ title: NEVER_WITHOUT, items: b.hard_limits });
    out.push({ title: "Done when", paras: [b.done_when + (b.saved_in ? " Saved in: " + b.saved_in + "." : "")] });
    if (has("scope")) out.push({ title: "Scope", paras: [b.scope] });
    if (has("timing")) out.push(timingBlock);
    if (has("quality_check")) out.push({ title: "Quality check", items: [...b.quality_check, ...(b.quality_reviewer_role ? ["Reviewed by: " + b.quality_reviewer_role] : [])] });
    if (has("kpis")) out.push(kpiBlock);
    if (has("scripts")) out.push({ title: "Scripts and templates", items: b.scripts });
    if (has("examples")) out.push({ title: "Examples", items: b.examples });
    if (has("related_links")) out.push({ title: "Related documents", items: links });
    if (has("change_log")) out.push({ title: "Change log", table: { head: ["Date", "What changed", "Who", "Approved by"], rows: m.changes.map((c) => [c.at, c.what, c.by, c.approved_by]) } });
    return out;
  }
  if (b.type === "sop") {
    out.push({ title: "Purpose", paras: [b.purpose] }, { title: "Scope", paras: [b.scope] }, trig, { title: "Roles", items: b.roles });
    out.push({ title: "Before you start", items: b.before_you_start, images: b.section_images.before_you_start ?? [] }, { title: "Steps", items: b.steps.map((st) => stepLine(st, b)), numbered: true, itemImages: b.steps.map((st) => st.images) });
    const r = raciTable(b); if (r) out.push(r);
    out.push({ title: "Decision points and escalation", items: decisions });
    if (b.hard_limits.length) out.push({ title: NEVER_WITHOUT, items: b.hard_limits });
    out.push({ title: "Timing", paras: timeRules.length ? [...timeRules, ...(b.time_rules_recheck_months ? ["Check these rules again every " + b.time_rules_recheck_months + (b.time_rules_recheck_months === 1 ? " month." : " months.")] : [])]
      : [b.no_deadlines ? NO_DEADLINES_TEXT : b.timing] });
    out.push({ title: "Quality check", items: [...b.quality_check, ...(b.quality_reviewer_role ? ["Reviewed by: " + b.quality_reviewer_role] : [])] });
    out.push({ title: "Done when", paras: [b.done_when + (b.saved_in ? " Saved in: " + b.saved_in + "." : "")] }, { title: "Related links", items: links });
  } else if (b.type === "workflow") {
    out.push({ title: "Name and process owner", paras: [b.title + (b.process_owner_role ? ". Process owner: " + b.process_owner_role + "." : "")] });
    // Step 126: more than one trigger, each on its own line; the documents that come next, by name
    const nexts = b.related_links.filter((l) => l.kind === "next").map((l) => l.label + (l.url ? " (" + l.url + ")" : ""));
    out.push({ title: "Start and end points", items: [...(b.triggers.length > 1 ? b.triggers.map((g) => "Starts when: " + triggerSentence(g)).filter((x) => x.length > 13) : ["Starts when: " + (b.start_point || "Not set")]),
      "Finished when: " + (b.end_point || "Not set"), ...(nexts.length ? ["Next after this is done: " + nexts.join("; ")] : [])] });
    // Step 126: the chart drawn in the editor (a table for Word and Markdown, the picture for HTML and PDF), then any pictures attached
    const sl = b.swimlane?.boxes.length ? b.swimlane : null;
    if (sl) out.push({ title: "Swimlane chart", table: swimlaneTable(sl), svg: swimlaneSvg(sl) });
    if ((b.section_images.chart ?? []).length) out.push({ title: sl ? "Swimlane chart pictures" : "Swimlane chart", images: b.section_images.chart });
    out.push({ title: "Stages", table: { head: ["#", "Stage", "Lane (role)", "What happens"], rows: b.steps.map((st, i) => [String(i + 1), st.stage || "Stage " + (i + 1), st.role, stripMarks(st.text).replaceAll("\n", " ") + (st.attorney_decides ? " ATTORNEY DECIDES." : "")]) } });
    const withImg = b.steps.map((st, i) => ({ st, i })).filter((x) => x.st.images.length);
    if (withImg.length) out.push({ title: "Stage images", items: withImg.map((x) => "Stage " + (x.i + 1) + ": " + (x.st.stage || stripMarks(x.st.text).slice(0, 60))), itemImages: withImg.map((x) => x.st.images) });
    const r = raciTable(b); if (r) out.push(r);
    out.push({ title: "Handoffs", items: b.steps.filter((x) => x.handoff).map((x) => (x.stage || stripMarks(x.text).slice(0, 40)) + ": " + x.handoff) });
    out.push({ title: "Decision points", items: decisions });
    out.push({ title: "Target time per stage", items: b.steps.map((x, i) => (x.stage || "Stage " + (i + 1)) + ": " + (x.target_time || "Not set")) });
    out.push({ title: "Linked SOPs", items: b.steps.filter((x) => x.linked_sop).map((x) => (x.stage || stripMarks(x.text).slice(0, 40)) + ": " + x.linked_sop) });
    out.push({ title: "KPIs", table: { head: ["KPI", "Measures", "Type", "Source", "Owner", "Baseline", "Target", "Review"], rows: b.kpis.map((k) => [k.name, k.measures, k.kind, k.source, k.owner_role, k.baseline, k.target, k.rhythm]) } });
  } else if (b.type === "checklist") {
    // Step 124: one block per heading, numbered on through the whole checklist (a checklist without headings is the one
    // block "Items", as before). ck marks the blocks that hold the items.
    const line = (it: ChecklistItem) => it.text + " (" + (it.required ? "Required" : "Optional") + (it.role === ATTORNEY_ONLY ? ", attorney only" : it.role ? ", " + it.role : "") + ")";
    const groups = itemGroups(b.items);
    if (!groups.length) out.push({ title: "Items", items: [], numbered: true, ck: true });
    for (const g of groups) out.push({ title: g.heading || "Items", items: g.items.map(line), numbered: true, start: g.from, ck: true });
  } else if (b.type === "playbook") {
    out.push({ title: "Situations covered", items: b.situations }, { title: "Guiding principles", items: b.principles }, { title: "Preferred approach", paras: [b.preferred] });
    out.push({ title: "Acceptable fallbacks", items: b.fallbacks }, { title: "Hard limits", items: b.hard_limits });
    out.push({ title: "Escalation", table: { head: ["Issue", "Who decides", "How fast"], rows: b.escalation.map((e) => [e.issue, e.decider_role, e.how_fast]) } });
    out.push({ title: "Scripts and templates", items: b.scripts, images: b.section_images.scripts ?? [] }, { title: "Examples", items: b.examples, images: b.section_images.examples ?? [] });
  } else {
    out.push({ title: "Purpose", paras: [b.purpose] }, { title: "Scope", paras: [b.scope] });
    out.push({ title: "The rules", items: [...b.rules_must.map((t) => "Must: " + t), ...b.rules_must_not.map((t) => "Must not: " + t)] });
    out.push({ title: "Exceptions and who approves them", paras: [b.exceptions + (b.exceptions_role ? " Approved by: " + b.exceptions_role + "." : "")] }, { title: "Related links", items: links });
  }
  if (b.type === "sop" || b.type === "policy" || m.changes.length) out.push({ title: "Change log", table: { head: ["Date", "What changed", "Who", "Approved by"], rows: m.changes.map((c) => [c.at, c.what, c.by, c.approved_by]) } });
  return out;
}

const footerText = (m: DocMeta) => `${m.firm ? m.firm + " | " : ""}${m.doc_id ? m.doc_id + " | " : ""}Version ${m.version}${approved(m) ? "" : " | " + DRAFT_BANNER} | Exported ${m.date} from Lawfecta Dela AI`;
const NOT_SET = "Not filled in yet";

export function docToMarkdown(b: DocBody, m: DocMeta): string {
  const md = [`# ${b.title || "Document"}`, ""];
  if (!approved(m)) md.push(`> **${DRAFT_BANNER}**`, "");
  for (const bl of blocks(b, m)) {
    md.push(`**${bl.title}**`, "");
    if (bl.paras) md.push(...(bl.paras.some(Boolean) ? bl.paras.filter(Boolean).map(marksToMarkdown) : ["_" + NOT_SET + "_"]), "");
    if (bl.items) md.push(...(bl.items.length ? bl.items.map((t, i) => (bl.numbered ? `${i + (bl.start ?? 1)}. ` : "- ") + marksToMarkdown(t).replaceAll("\n", "\n   ") + (bl.itemImages?.[i] ?? []).map((im) => "\n   [Image: " + (im.caption || "no caption") + "]").join("")) : ["_" + NOT_SET + "_"]), "");
    if (bl.images?.length) md.push(...bl.images.map((im) => "[Image: " + (im.caption || "no caption") + "]"), "");
    if (bl.table) {
      const cellMd = (t: string) => stripMarks(t).replaceAll("|", "/").replaceAll("\n", " ");
      if (bl.table.head.some(Boolean)) md.push("| " + bl.table.head.map(cellMd).join(" | ") + " |", "|" + bl.table.head.map(() => " --- |").join(""));
      else md.push("| | |", "| --- | --- |");
      md.push(...(bl.table.rows.length ? bl.table.rows.map((r) => "| " + r.map(cellMd).join(" | ") + " |") : ["| " + NOT_SET + " |"]), "");
    }
  }
  md.push("---", "", "_" + footerText(m) + "_", "");
  return md.join("\n");
}

const esc = (t: string) => t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg" };
function htmlImage(im: ImageRef, imgs?: ExportImages): string {
  const x = imgs?.get(im.id);
  const cap = esc(im.caption || "");
  if (!x) return `<p class="cap">[Image: ${cap || "no caption"}]</p>`;
  let bin = "";
  for (let i = 0; i < x.bytes.length; i += 0x8000) bin += String.fromCharCode(...x.bytes.subarray(i, i + 0x8000));
  return `<figure><img src="data:${MIME[x.ext] ?? "image/png"};base64,${btoa(bin)}" alt="${cap}"><figcaption>${cap}</figcaption></figure>`;
}
// Step 126e (Stacey's third check: in the PDF the chart's words were too small to read). The print view (More options,
// PDF) and the Web page export are this one HTML. On screen the chart keeps its real size, with a scroll bar when it is
// wide. Printed, the chart and its heading go on a page of their own, turned sideways (the named page "swimchart"), as
// wide as that page; the rest of the document stays on upright pages. A browser that does not know named pages prints
// the chart upright, as before. Only a document with a chart gets these rules, so every other export is as it was.
export const SWIM_HTML_CSS = ".swimlane{overflow-x:auto}.swimlane svg{display:block}@page swimchart{size:landscape;margin:12mm}"
  + "@media print{body{max-width:none}.swimlane-page{page:swimchart;break-before:page;break-after:page;break-inside:avoid}"
  + ".swimlane-page .h{margin-top:0}.swimlane-page .swimlane{overflow:visible}.swimlane-page svg{width:100%;height:auto;max-height:165mm}}";
export function docToHtml(b: DocBody, m: DocMeta, imgs?: ExportImages): string {
  // A picture that stands inside a text (step 88)
  const inImg = (id: string, caption: string) => htmlImage({ id, caption }, imgs);
  const parts = blocks(b, m);
  const body = parts.map((bl) => {
    let inner = "";
    if (bl.paras) inner = bl.paras.some(Boolean) ? bl.paras.filter(Boolean).map((t) => marksToHtml(t, esc, inImg)).join("") : `<p><em>${NOT_SET}</em></p>`;
    if (bl.items) inner = bl.items.length ? `<${bl.numbered ? "ol" + (bl.start && bl.start > 1 ? ` start="${bl.start}"` : "") : "ul"}>${bl.items.map((t, i) => `<li>${marksToHtml(t, esc, inImg)}${(bl.itemImages?.[i] ?? []).map((im) => htmlImage(im, imgs)).join("")}</li>`).join("")}</${bl.numbered ? "ol" : "ul"}>` : `<p><em>${NOT_SET}</em></p>`;
    if (bl.svg) inner = `<div class="swimlane">${bl.svg}</div>`;
    else if (bl.table) inner = `<table>${bl.table.head.some(Boolean) ? `<tr>${bl.table.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>` : ""}${bl.table.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(stripMarks(c))}</td>`).join("")}</tr>`).join("")}</table>`;
    if (bl.images?.length) inner += bl.images.map((im) => htmlImage(im, imgs)).join("");
    const part = `<p class="h"><strong>${esc(bl.title)}</strong></p>\n${inner}`;
    // Step 126e: the chart with its heading, so the print view can give them a page of their own (SWIM_HTML_CSS)
    return bl.svg ? `<section class="swimlane-page">${part}</section>` : part;
  }).join("\n");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(b.title || "Document")}</title>
<style>body{font-family:Arial,Helvetica,sans-serif;max-width:820px;margin:32px auto;padding:0 16px;color:#1c2230;line-height:1.55}h1{color:#8b2146}.h{font-size:18px;color:#8b2146;border-bottom:1px solid #e6e7ec;padding-bottom:4px;margin:26px 0 8px}table{border-collapse:collapse;width:100%;font-size:14px}td,th{border:1px solid #d9dbe1;padding:6px 8px;text-align:left;vertical-align:top}li p{margin:0}.sub1{font-size:17px;margin:16px 0 4px}.sub2{font-size:15px;margin:14px 0 4px}table{margin:8px 0}th{background:#f1e4ea}.banner{background:#fff3d6;border:1px solid #e8c97a;padding:8px 12px;border-radius:8px;font-weight:700}figure{margin:10px 0}figure img{max-width:100%;height:auto;border:1px solid #d9dbe1}figcaption,.cap{font-style:italic;color:#5f6675;font-size:14px}footer{margin-top:40px;font-size:12px;color:#5f6675;border-top:1px solid #e6e7ec;padding-top:8px}${parts.some((bl) => bl.svg) ? SWIM_HTML_CSS : ""}</style></head>
<body>${htmlBrandLine()}<h1>${esc(b.title || "Document")}</h1>${approved(m) ? "" : `<p class="banner">${DRAFT_BANNER}</p>`}
${body}
<footer>${esc(footerText(m))}</footer></body></html>`;
}

// A cell that starts like a formula (= + - @) gets a single quote in front, so a spreadsheet shows it as words and
// never runs it (step 124: headings and items can be words Dela AI wrote)
const csvCell = (t: string) => '"' + (/^[=+\-@]/.test(t) ? "'" : "") + t.replaceAll('"', '""') + '"';
export function docToCsv(b: DocBody): string {
  if (b.type === "checklist") {
    // Step 124: a "Heading" column only when the checklist has headings (the file is as before otherwise)
    const heads = b.items.some((it) => it.section);
    const cl = [["#", ...(heads ? ["Heading"] : []), "Item", "Required", "Who"], ...b.items.map((it, i) => [String(i + 1), ...(heads ? [it.section] : []), it.text, it.required ? "Yes" : "No", it.role === ATTORNEY_ONLY ? "Attorney only" : it.role || "Anyone"])];
    return "\uFEFF" + cl.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  }
  const rows = [["#", b.type === "workflow" ? "Stage" : "Step", "What to do", "Role (R)", "Accountable (A)", "System", "Where", "Attorney decides", "Minutes", "Done"]];
  b.steps.forEach((st, i) => rows.push([String(i + 1), st.stage, stripMarks(st.text), lettersOf(st.raci, "R").join(", ") || st.role, lettersOf(st.raci, "A").join(", "), st.system, st.menu_path, st.attorney_decides ? "Yes" : "", st.minutes ? String(st.minutes) : "", ""]));
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

// Word: the layout Stacey approved for playbooks (title, a header box, tables, bullets, a shaded box for attorney decisions,
// page numbers), with each section label as a bold heading on its own line, and the draft banner until approved
const xs = (t: string) => esc(t).replaceAll("'", "&apos;");
const BRAND = "8B2146", INK = "1C2230", GREY = "5F6675", LINE = "D9DBE1", SOFT = "F6EEF2", HEAD = "F1E4EA", WARN = "FFF3D6";
type RunOpt = { b?: boolean; i?: boolean; u?: boolean; color?: string; sz?: number; hl?: Highlight };
const run = (t: string, o: RunOpt = {}) => {
  const pr = `${o.b ? "<w:b/>" : ""}${o.i ? "<w:i/>" : ""}${o.u ? '<w:u w:val="single"/>' : ""}${o.color ? `<w:color w:val="${o.color}"/>` : ""}${o.sz ? `<w:sz w:val="${o.sz}"/>` : ""}${o.hl ? `<w:shd w:val="clear" w:color="auto" w:fill="${HIGHLIGHTS[o.hl].tint}"/>` : ""}`;
  return t.split("\n").map((line, i) => `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ""}${i ? "<w:br/>" : ""}<w:t xml:space="preserve">${xs(line)}</w:t></w:r>`).join("");
};
const para = (runs: string, style = "", extra = "") => `<w:p>${style || extra ? `<w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ""}${extra}</w:pPr>` : ""}${runs}</w:p>`;
const bordr = (c = LINE) => ["top", "left", "bottom", "right", "insideH", "insideV"].map((k) => `<w:${k} w:val="single" w:sz="4" w:color="${c}"/>`).join("");
const tcell = (w: number, body: string, fill = "") => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ""}</w:tcPr>${body}</w:tc>`;
const tbl = (widths: number[], rows: string[], c = LINE) => `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, z) => a + z, 0)}" w:type="dxa"/><w:tblBorders>${bordr(c)}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="70" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${rows.join("")}</w:tbl>` + para("", "", `<w:spacing w:after="60"/>`);
const trow = (cells: string, header = false) => `<w:tr>${header ? `<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>` : `<w:trPr><w:cantSplit/></w:trPr>`}${cells}</w:tr>`;

// Images at full page width (6.5 inches), the caption in grey italics below; at most 8 inches tall
type Media = { name: string; rid: string; bytes: Uint8Array; ext: string };
const EMU_W = 5943600, EMU_HMAX = 7315200;
function docxImage(im: ImageRef, imgs: ExportImages | undefined, media: Media[]): string {
  const x = imgs?.get(im.id);
  const cap = para(run(im.caption || "No caption", { i: true, color: GREY, sz: 19 }));
  if (!x || !x.w || !x.h) return para(run("[Image: " + (im.caption || "no caption") + "]", { i: true, color: GREY }));
  const n = media.length + 1;
  const ext = x.ext === "jpg" ? "jpeg" : "png";
  const name = "image" + n + "." + ext, rid = "rIdImg" + n;
  media.push({ name, rid, bytes: x.bytes, ext });
  let cx = EMU_W, cy = Math.round(EMU_W * x.h / x.w);
  if (cy > EMU_HMAX) { cx = Math.round(cx * EMU_HMAX / cy); cy = EMU_HMAX; }
  const d = xs(im.caption || "Image");
  return `<w:p><w:pPr><w:keepNext/><w:spacing w:before="80" w:after="20"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Image ${n}" descr="${d}"/>` +
    `<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="${name}" descr="${d}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>` + cap;
}

// Step 88: a text with its headings, lists, alignment, tables and pictures as Word paragraphs
const JC: Record<string, string> = { center: "center", right: "right", justify: "both" };
function docxPiece(p: Piece, imgs: ExportImages | undefined, media: Media[], style = ""): string {
  if (p.kind === "image") return docxImage({ id: p.id, caption: p.caption }, imgs, media);
  if (p.kind === "table") {
    const n = Math.max(1, ...p.rows.map((r) => r.length)), w = Math.floor(9360 / n), W = Array(n).fill(w);
    return tbl(W, p.rows.map((r, k) => trow(W.map((cw, i) => tcell(cw, para(r[i] ?? "", "TableText"), k ? "" : HEAD)).join(""), k === 0)));
  }
  return para(p.runs, style, (p.align ? `<w:jc w:val="${JC[p.align]}"/>` : "") + (p.head ? `<w:keepNext/><w:spacing w:before="${p.head === 1 ? 200 : 160}" w:after="60"/>` : ""));
}
function docxBody(b: DocBody, m: DocMeta, imgs?: ExportImages, media: Media[] = []): string {
  const out: string[] = [];
  out.push(para(run(b.title || "Document"), "Title"));
  out.push(para(run([TYPE_INFO[b.type].label, m.doc_id, m.firm, `Version ${m.version}`, approved(m) ? "Approved" : "", `Exported ${m.date}`].filter(Boolean).join("  |  "), { color: GREY }), "Subtitle"));
  if (!approved(m)) out.push(tbl([9360], [trow(tcell(9360, para(run(DRAFT_BANNER + ". Do not use this as an approved procedure.", { b: true }), "TableText"), WARN))], "E8C97A"));
  for (const bl of blocks(b, m)) {
    out.push(para(run(bl.title), "Heading1"));
    if (bl.paras) { const ps = bl.paras.filter(Boolean); out.push(...(ps.length ? ps.flatMap((t) => marksToPieces(t, run).map((p) => docxPiece(p, imgs, media))) : [para(run(NOT_SET, { i: true, color: GREY }))])); }
    if (bl.items) {
      if (!bl.items.length) out.push(para(run(NOT_SET, { i: true, color: GREY })));
      bl.items.forEach((t, i) => {
        const att = t.includes("ATTORNEY DECIDES");
        // The first paragraph of the item stands on the item's own line; a heading, table or picture inside it follows
        const pieces = marksToPieces(t.replace(" ATTORNEY DECIDES.", ""), run), first = pieces[0]?.kind === "p" && !pieces[0].head ? pieces.shift() as Extract<Piece, { kind: "p" }> : null;
        const line = para(run((bl.numbered ? (i + (bl.start ?? 1)) + "." : "•") + "\t") + (first ? first.runs : "") + (att ? run("  Attorney decides", { b: true, color: BRAND }) : ""), "ListBullet");
        const rest = pieces.map((p) => docxPiece(p, imgs, media, p.kind === "p" && !p.head ? "ListBullet" : "")).join("");
        out.push(att ? tbl([9360], [trow(tcell(9360, line + rest, SOFT))], "E3C6D3") : line + rest);
        for (const im of bl.itemImages?.[i] ?? []) out.push(docxImage(im, imgs, media));
      });
    }
    if (bl.table) {
      const n = bl.table.head.length;
      const first = bl.title === "Header" ? 2600 : n > 4 ? 2400 : 3000;
      const rest = Math.floor((9360 - first) / Math.max(n - 1, 1));
      const W = [first, ...Array(n - 1).fill(rest)];
      const rows: string[] = [];
      if (bl.table.head.some(Boolean)) rows.push(trow(bl.table.head.map((h, i) => tcell(W[i], para(run(h, { b: true, color: "FFFFFF" }), "TableText"), BRAND)).join(""), true));
      if (!bl.table.rows.length) rows.push(trow(tcell(9360 - (n > 1 ? 0 : 0), para(run(NOT_SET, { i: true, color: GREY }), "TableText")) + W.slice(1).map((w) => tcell(w, para(run(""), "TableText"))).join("")));
      for (const r of bl.table.rows) rows.push(trow(r.map((c, i) => tcell(W[i], para(run(stripMarks(c), i === 0 && bl.title === "Header" ? { b: true, color: BRAND } : c.includes("A") && bl.title === "RACI" && i > 0 ? { b: true } : {}), "TableText"), i === 0 && bl.title === "Header" ? SOFT : "")).join("")));
      out.push(tbl(W, rows));
    }
    for (const im of bl.images ?? []) out.push(docxImage(im, imgs, media));
  }
  return out.join("");
}

export function docToDocx(b: DocBody, m: DocMeta, imgs?: ExportImages): Uint8Array {
  const ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const media: Media[] = [];
  const bodyXml = docxBody(b, m, imgs, media);
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${ns} xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${bodyXml}<w:sectPr>${BRAND_HEADER_REF}<w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1300" w:right="1440" w:bottom="1300" w:left="1440" w:header="720" w:footer="600" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const fld = (code: string) => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${code} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
  const footer = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${ns}><w:p><w:pPr><w:pStyle w:val="Footer"/><w:tabs><w:tab w:val="right" w:pos="9360"/></w:tabs></w:pPr>${run(footerText(m))}<w:r><w:tab/></w:r>${run("Page ")}${fld("PAGE")}${run(" of ")}${fld("NUMPAGES")}</w:p></w:ftr>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:color w:val="${INK}"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:pPr><w:spacing w:after="40"/></w:pPr><w:rPr><w:b/><w:color w:val="${BRAND}"/><w:sz w:val="44"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:pPr><w:spacing w:after="200"/></w:pPr><w:rPr><w:color w:val="${GREY}"/><w:sz w:val="20"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:keepNext/><w:spacing w:before="280" w:after="100"/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="3" w:color="${HEAD}"/></w:pBdr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="${BRAND}"/><w:sz w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:pPr><w:tabs><w:tab w:val="left" w:pos="360"/></w:tabs><w:spacing w:after="60"/><w:ind w:left="360" w:hanging="360"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="TableText"><w:name w:val="Table Text"/><w:pPr><w:spacing w:after="30" w:line="252" w:lineRule="auto"/></w:pPr><w:rPr><w:sz w:val="19"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:rPr><w:color w:val="${GREY}"/><w:sz w:val="16"/></w:rPr></w:style></w:styles>`;
  return zipSync({
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>${BRAND_HEADER_OVERRIDE}</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
    "word/_rels/document.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${BRAND_HEADER_REL}${media.map((x) => `<Relationship Id="${x.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${x.name}"/>`).join("")}</Relationships>`),
    ...Object.fromEntries(media.map((x) => ["word/media/" + x.name, x.bytes])),
    "word/document.xml": strToU8(doc),
    "word/styles.xml": strToU8(styles),
    "word/footer1.xml": strToU8(footer),
    ...brandHeaderFiles(),
  });
}

export function docFileName(b: DocBody, m: DocMeta, ext: string): string {
  const t = (b.title || "Document").replace(/[^A-Za-z0-9 ._-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 70) || "Document";
  return `Dela AI - ${m.doc_id ? m.doc_id + " " : ""}${t} - v${m.version} - ${m.date}.${ext}`;
}

// What changed between two versions, in plain words, for the change log
export function changeSummary(before: DocBody | null, after: DocBody): string {
  if (!before) return "First version";
  const changed: string[] = [];
  let hl = false;
  const noHl = (v: unknown): unknown => typeof v === "string" ? withoutHighlights(v) : Array.isArray(v) ? v.map(noHl) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, z]) => [k, noHl(z)])) : v;
  if (before.type !== after.type) changed.push("Type changed to " + TYPE_INFO[after.type].label);
  for (const sec of SECTIONS[after.type]) {
    const pick = (b: DocBody) => {
      switch (sec.key) {
        case "header": return [b.title, b.owner_role];
        case "steps": case "stages": return b.steps;
        case "decisions": return b.decisions;
        case "quality_check": return [b.quality_check, b.quality_reviewer_role];
        case "done_when": return [b.done_when, b.saved_in];
        case "owner": return [b.title, b.process_owner_role];
        case "start_end": return [b.start_point, b.end_point];
        case "handoffs": return b.steps.map((x) => x.handoff);
        case "target_times": return b.steps.map((x) => x.target_time);
        case "linked_sops": return b.steps.map((x) => x.linked_sop);
        case "rules": return [b.rules_must, b.rules_must_not];
        case "exceptions": return [b.exceptions, b.exceptions_role];
        case "change_log": return null;
        default: return (b as any)[sec.key];
      }
    };
    const x = pick(before), y = pick(after);
    // A highlight put on or taken off is not a change of wording: it is named once, as "Highlights"
    if (x !== null && JSON.stringify(x) !== JSON.stringify(y)) { if (JSON.stringify(noHl(x)) === JSON.stringify(noHl(y))) hl = true; else changed.push(sec.label); }
  }
  if (hl) changed.push("Highlights");
  if (JSON.stringify(before.steps.map((x) => x.raci)) !== JSON.stringify(after.steps.map((x) => x.raci)) && !changed.includes("Steps")) changed.push("RACI");
  if (JSON.stringify(placedImages(before)) !== JSON.stringify(placedImages(after))) changed.push("Images");
  if (JSON.stringify(before.swimlane ?? null) !== JSON.stringify(after.swimlane ?? null)) changed.push("Swimlane chart"); // step 126
  return changed.length ? "Changed: " + changed.slice(0, 6).join(", ") : "No change to the content";
}

// Step 104: every AI edit of a saved document goes through here. The AI never renames the document, removes an attorney
// flag, moves an attorney's A, drops an image or keeps a help center's home page as a menu path.
export function aiEdited(before: DocBody, ai: DocBody, people: Array<{ name: string; role: string }>, skipped = before.skipped): DocBody {
  // A step the attorney flagged "Attorney decides" keeps the flag: found by its words, or by its place when the count is the same
  const key = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const flagged = new Set(before.steps.filter((st) => st.attorney_decides).map((st) => key(st.text)));
  const steps = keepSources(before, ai).steps.map((st, i) => (!st.attorney_decides && (flagged.has(key(st.text)) || (ai.steps.length === before.steps.length && before.steps[i].attorney_decides)) ? { ...st, attorney_decides: true, not_judgment: false } : st));
  // Step 119h: the AI reads roles only (rolesOnly), so the people the firm picked are put back where the role is the same
  const next = carryPeople(before, carryImages(before, noHelpHomePaths(codeFix(codeFix({ ...ai, steps, title: before.title || ai.title, skipped, high_risk: before.high_risk }, "judgment", people), "attorney_a", people))));
  next.steps.forEach((st: DocBody["steps"][number], i: number) => { if (!st.screenshot && before.steps[i]?.screenshot) st.screenshot = before.steps[i].screenshot; });
  return carryHighlights(before, next);
}
// The AI reads the plain words (plainDoc), so it never sees a highlight. Where it hands a text back with its words
// unchanged, the text keeps the formatting it had, highlights included. A text the AI reworded starts plain.
export function carryHighlights(before: DocBody, after: DocBody): DocBody {
  // A highlight goes back only on the same kind of field it came from (the purpose on the purpose, a step's words on a
  // step's words), never on a role name or a system name that happens to read the same
  const had = new Map<string, string>();
  const at = (path: string, k: string) => (path ? path + "." : "") + k;
  const note = (v: unknown, path: string): void => {
    if (typeof v === "string") { if (v.indexOf("{hl:") >= 0 && withoutHighlights(v) !== v) had.set(path + "\n" + stripMarks(v), v); }
    else if (Array.isArray(v)) v.forEach((x) => note(x, path));
    else if (v && typeof v === "object") Object.entries(v as Record<string, unknown>).forEach(([k, x]) => note(x, at(path, k)));
  };
  note(before, "");
  if (!had.size) return after;
  const put = (v: unknown, path: string): unknown => typeof v === "string" ? (had.get(path + "\n" + v) ?? v) : Array.isArray(v) ? v.map((x) => put(x, path)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, put(x, at(path, k))])) : v;
  return put(after, "") as DocBody;
}

// Step 104: a step the AI kept word for word keeps where it came from (its help page, label and basis), so an AI fix pass
// never drops "From Clio's help page" from a step it did not change
export function keepSources(before: DocBody, after: DocBody): DocBody {
  const key = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const was = new Map(before.steps.map((st) => [key(st.text), st]));
  for (const st of after.steps) {
    const old = was.get(key(st.text));
    if (!old) continue;
    // Step 119h: and its own id, so a trigger or a time rule that points at it still finds it
    if (old.id && !after.steps.some((x) => x !== st && x.id === old.id) && !before.steps.some((x) => x.id === st.id)) st.id = old.id;
    if (!st.source_url && old.source_url) st.source_url = old.source_url;
    if (!st.source_label && old.source_label) st.source_label = old.source_label;
    if (old.basis && (!st.basis || st.basis === "proposed")) st.basis = old.basis;
  }
  return after;
}

// ---------- Step 119h: one list of roles, people inside the firm only, time rules, triggers, related documents ----------
// Every place a role is used in a document. Numbers count from 1, as the page shows them.
export type RoleUses = { steps: number[]; raci: number[]; decisions: number[]; time_rules: number[]; kpis: number[]; escalation: number[]; items: number[];
  owner: boolean; process_owner: boolean; quality_reviewer: boolean; exceptions: boolean; total: number };
export function roleUses(b: DocBody, role: string): RoleUses {
  const at = <T>(l: T[], f: (x: T) => boolean) => l.map((x, i) => (f(x) ? i + 1 : 0)).filter(Boolean);
  const u = { steps: at(b.steps, (st) => st.role === role), raci: at(b.steps, (st) => !!st.raci[role]), decisions: at(b.decisions, (d) => d.escalate_to === role),
    time_rules: at(b.time_rules, (r) => r.who === role), kpis: at(b.kpis, (k) => k.owner_role === role), escalation: at(b.escalation, (e) => e.decider_role === role),
    items: at(b.items ?? [], (it) => it.role === role), owner: b.owner_role === role, process_owner: b.process_owner_role === role, quality_reviewer: b.quality_reviewer_role === role,
    exceptions: b.exceptions_role === role };
  const total = new Set([...u.steps, ...u.raci]).size + u.decisions.length + u.time_rules.length + u.kpis.length + u.escalation.length + u.items.length
    + [u.owner, u.process_owner, u.quality_reviewer, u.exceptions].filter(Boolean).length;
  return { ...u, total };
}
// Renames a role everywhere the document uses it: the roles list (same place in the order), its kind and category, the
// steps and the "Who does what" chart, "Escalate to", "Who" in a time rule, the owner, the process owner, "Reviewed by",
// the KPI owners, a playbook's "Who decides", who approves exceptions and a checklist's items. When the new name is
// already a role, the two become one (the chart's letters are put together). The reserved word of a checklist item
// (ATTORNEY_ONLY) is never a role name.
export function renameRole(b: DocBody, from: string, to0: string): DocBody {
  const to = rn(to0);
  if (!from || !to || from === to || to === ATTORNEY_ONLY || from === ATTORNEY_ONLY) return b;
  const out = JSON.parse(JSON.stringify(b)) as DocBody;
  const merge = out.roles.includes(to);
  out.roles = merge ? out.roles.filter((r) => r !== from) : out.roles.map((r) => (r === from ? to : r));
  if (!merge && out.role_kinds[from]) out.role_kinds[to] = out.role_kinds[from];
  if (!merge && out.role_categories[from]) out.role_categories[to] = out.role_categories[from];
  delete out.role_kinds[from]; delete out.role_categories[from];
  const sw = (r: string) => (r === from ? to : r);
  for (const st of out.steps) {
    st.role = sw(st.role);
    if (st.raci[from]) { st.raci[to] = raciCell([st.raci[to] ?? "", st.raci[from]].join(",")); delete st.raci[from]; }
  }
  for (const d of out.decisions) d.escalate_to = sw(d.escalate_to);
  for (const r of out.time_rules) r.who = sw(r.who);
  for (const k of out.kpis) k.owner_role = sw(k.owner_role);
  for (const e of out.escalation) e.decider_role = sw(e.decider_role);
  for (const it of out.items ?? []) it.role = sw(it.role);
  out.owner_role = sw(out.owner_role); out.process_owner_role = sw(out.process_owner_role); out.quality_reviewer_role = sw(out.quality_reviewer_role); out.exceptions_role = sw(out.exceptions_role);
  return normalizeDoc(out);
}
// Takes a role off the document. "takeover" is the role that does its work from now on (it must be one of the
// document's roles); with none, the places that used the role are left with no role.
export function removeRole(b: DocBody, role: string, takeover = ""): DocBody {
  if (!b.roles.includes(role)) return b;
  if (takeover && takeover !== role && b.roles.includes(takeover)) return renameRole(b, role, takeover);
  const out = JSON.parse(JSON.stringify(b)) as DocBody;
  const off = (r: string) => (r === role ? "" : r);
  out.roles = out.roles.filter((r) => r !== role);
  delete out.role_kinds[role]; delete out.role_categories[role];
  for (const st of out.steps) { st.role = off(st.role); delete st.raci[role]; }
  for (const d of out.decisions) d.escalate_to = off(d.escalate_to);
  for (const r of out.time_rules) r.who = off(r.who);
  for (const k of out.kpis) k.owner_role = off(k.owner_role);
  for (const e of out.escalation) e.decider_role = off(e.decider_role);
  for (const it of out.items ?? []) it.role = off(it.role);
  out.owner_role = off(out.owner_role); out.process_owner_role = off(out.process_owner_role); out.quality_reviewer_role = off(out.quality_reviewer_role); out.exceptions_role = off(out.exceptions_role);
  return normalizeDoc(out);
}

// Every person a document names beside a role, and where
export function peopleIn(b: DocBody): Array<{ person: string; where: string }> {
  const out: Array<{ person: string; where: string }> = [];
  if (b.owner_person) out.push({ person: b.owner_person, where: "Owner" });
  if (b.quality_reviewer_person) out.push({ person: b.quality_reviewer_person, where: "Reviewed by" });
  b.steps.forEach((st, i) => { if (st.person) out.push({ person: st.person, where: (b.type === "workflow" ? "Stage " : "Step ") + (i + 1) }); });
  b.decisions.forEach((d, i) => { if (d.escalate_person) out.push({ person: d.escalate_person, where: "Decision " + (i + 1) + " (Escalate to)" }); });
  (b.time_rules ?? []).forEach((r, i) => { if (r.who_person) out.push({ person: r.who_person, where: "Time rule " + (i + 1) + " (Who)" }); });
  return out;
}
// THE one place people come off a document. Names stay inside the firm: whatever leaves it (a freelancer's copy, a gig
// draft, an export, what an AI reads) goes through here first and carries roles only. "keep", when given, says which
// people may stay (used on a save, never on the way out).
// Step 119i: the same holds for the document a step uses. Its title is the firm's own: on the way out (no "keep") it
// comes off every step, and usesOut puts it back only for a reader who may open that document.
export function rolesOnly<T extends DocBody>(b: T, keep?: (person: string) => boolean): T {
  const ok = (p?: string) => !!p && !!keep && keep(p);
  const noUses = (st: DocStep): DocStep => { if (keep || !st.uses) return st; const { uses: _u, ...rest } = st; return rest; };
  const out = { ...b, steps: b.steps.map(noUses).map((st) => { if (!st.person || ok(st.person)) return st; const { person: _p, ...rest } = st; return rest; }),
    decisions: b.decisions.map((d) => { if (!d.escalate_person || ok(d.escalate_person)) return d; const { escalate_person: _p, ...rest } = d; return rest; }),
    time_rules: (b.time_rules ?? []).map((r) => { if (!r.who_person || ok(r.who_person)) return r; const { who_person: _p, ...rest } = r; return rest; }) } as T;
  if (!ok(out.owner_person)) delete out.owner_person;
  if (!ok(out.quality_reviewer_person)) delete out.quality_reviewer_person;
  return out;
}

// One time rule as a sentence: "After the respondent is served, within 30 days: file the response." A rule that holds
// only "Do this" reads as those words alone, so an older Timing sentence reads as it always did.
const UNIT_WORDS: Record<TimeUnit, [string, string]> = { hours: ["hour", "hours"], days: ["day", "days"], business_days: ["business day", "business days"], weeks: ["week", "weeks"], months: ["month", "months"], same_day: ["", ""] };
export function timeRuleSentence(r: TimeRule, b: Pick<DocBody, "steps" | "type">): string {
  const no = r.after.kind === "step" ? b.steps.findIndex((st) => st.id === r.after.step) + 1 : 0;
  const after = r.after.kind === "trigger" ? "After the trigger" : r.after.kind === "step" ? (no ? "After " + (b.type === "workflow" ? "stage " : "step ") + no : "After a step that no longer exists")
    : r.after.text ? "After " + r.after.text.replace(/^after\s+/i, "") : "";
  const within = r.unit === "same_day" ? "the same day" : r.unit && r.amount ? "within " + r.amount + " " + UNIT_WORDS[r.unit][r.amount === 1 ? 0 : 1] : "";
  const head = [after, within].filter(Boolean).join(", ");
  const tail = [r.hard ? "Hard deadline" : "", r.who].filter(Boolean).join(", ");
  return (head ? head.charAt(0).toUpperCase() + head.slice(1) + (r.do ? ": " : ".") : "") + r.do + (tail ? " (" + tail + ")" : "");
}
// One trigger as words: an event's own sentence, or "Step 6, Send the final invoice, of Bill a matter (BIL-02) is done."
export function triggerSentence(g: Trigger): string {
  if (g.kind === "event") return g.text;
  const name = (g.title || "Another document") + (g.code ? " (" + g.code + ")" : "");
  return g.step ? "Step" + (g.step_no ? " " + g.step_no : "") + (g.step_text ? ", " + g.step_text.replace(/[.\s]+$/, "") + "," : "") + " of " + name + " is done." : name + " is completed.";
}
const plainRule = (r: TimeRule) => r.after.kind === "text" && !r.after.text && !r.unit && !r.who && !r.who_person && !r.hard;
const oldTiming = (b: DocBody) => s(b.time_rules.map((r) => timeRuleSentence(r, b)).filter(Boolean).join("\n"), 1200);
const oldTrigger = (b: DocBody) => s(b.triggers.map(triggerSentence).filter(Boolean).join("; or "), 600);

// Keeps the older fields and the lists saying the same, on every save. "before" is the document as it was saved last.
// - The lists were not touched and the older sentence was (a browser build from before step 119h, or an AI edit that
//   wrote the sentence): the sentence is the news. A list that holds one plain entry, or nothing, takes it. A list with
//   more in it cannot take a free sentence: the list stays and the sentence is written from it again ("kept" says so).
// - Otherwise the lists are the news, and the older fields are written from them.
// Related links: an entry that came back without its kind (an older build rebuilt it) keeps the kind and the document
// it had, found by its name and address.
// "raw" is the body as it came in, before it was read.
export function syncOldFields(before: DocBody | null, body0: DocBody, raw?: unknown): { body: DocBody; kept: string[] } {
  const body = JSON.parse(JSON.stringify(body0)) as DocBody, kept: string[] = [];
  const j = JSON.stringify;
  // Timing
  const rulesSame = !!before && j(before.time_rules) === j(body.time_rules) && before.no_deadlines === body.no_deadlines;
  const timingNew = !!before && (before.timing !== body.timing || j(before.timing_rule) !== j(body.timing_rule));
  if (rulesSame && timingNew && (body.time_rules.length === 0 || (body.time_rules.length === 1 && plainRule(body.time_rules[0])))) {
    const was = body.time_rules[0];
    body.time_rules = rulesFromOld(body.timing, body.timing_rule, was?.id ?? "").map((r) => ({ ...r, ...(was?.basis ? { basis: was.basis } : {}) }));
    if (body.timing && body.timing !== NO_DEADLINES_TEXT) body.no_deadlines = false;
  } else {
    if (rulesSame && timingNew) kept.push("Timing");
    if (body.time_rules.length) {
      body.no_deadlines = false;
      body.timing = oldTiming(body);
      const src = body.time_rules.find((r) => r.source.name || r.source.link)?.source;
      body.timing_rule = rule({ name: src?.name ?? "", link: src?.link ?? "", verify_by: body.timing_rule?.verify_by ?? "" });
    } else if (body.no_deadlines) body.timing = NO_DEADLINES_TEXT;
    else if (before && before.time_rules.length) body.timing = ""; // every rule was taken out
    else if (before && before.no_deadlines && body.timing === NO_DEADLINES_TEXT) body.timing = ""; // "No deadlines apply" was unticked
    else body.time_rules = rulesFromOld(body.timing, body.timing_rule);
  }
  // Trigger (a Workflow's "Starts when", step 126)
  const F = triggerField(body.type);
  const trigSame = !!before && j(before.triggers) === j(body.triggers);
  const trigNew = !!before && before[F] !== body[F];
  if (trigSame && trigNew && (body.triggers.length === 0 || (body.triggers.length === 1 && body.triggers[0].kind === "event"))) {
    body.triggers = triggersFromOld(body[F], body.triggers[0]?.id ?? "");
  } else {
    if (trigSame && trigNew) kept.push(F === "start_point" ? "Starts when" : "Trigger");
    if (body.triggers.length) body[F] = oldTrigger(body);
    else if (before && before.triggers.length) body[F] = "";
    else body.triggers = triggersFromOld(body[F]);
  }
  // Related links
  if (before) {
    const was = new Map(before.related_links.map((l) => [l.label + "\n" + l.url, l]));
    const rl = raw && typeof raw === "object" && Array.isArray((raw as any).related_links) ? (raw as any).related_links as unknown[] : [];
    const bare = new Set(rl.filter((x) => typeof x === "string" || (x && typeof x === "object" && !("kind" in (x as object))))
      .map((x: any) => (typeof x === "string" ? s(x, 200) + "\n" : s(x.label, 200) + "\n" + url(x.url))));
    body.related_links = body.related_links.map((l) => {
      const old = was.get(l.label + "\n" + l.url);
      return old && bare.has(l.label + "\n" + l.url) ? { ...l, kind: old.kind, ...(old.doc ? { doc: old.doc } : {}) } : l;
    });
  }
  return { body: normalizeDoc(body), kept };
}

// After an AI edit: the AI never sees the people (rolesOnly), so each person the firm picked goes back on the same
// step (by its id, or its words), decision, time rule, owner and reviewer, while the role there is still the same
export function carryPeople(before: DocBody, after: DocBody): DocBody {
  const key = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const byId = new Map(before.steps.map((st) => [st.id, st])), byText = new Map(before.steps.map((st) => [key(st.text), st]));
  for (const st of after.steps) {
    const old = byId.get(st.id) ?? byText.get(key(st.text));
    if (!st.person && old?.person && old.role === st.role) st.person = old.person;
    if (!st.uses && old?.uses) st.uses = old.uses; // step 119i: nor does the AI see what a step uses
  }
  const dec = new Map(before.decisions.map((d) => [key(d.if + " " + d.then), d]));
  for (const d of after.decisions) { const old = dec.get(key(d.if + " " + d.then)); if (!d.escalate_person && old?.escalate_person && old.escalate_to === d.escalate_to) d.escalate_person = old.escalate_person; }
  const tr = new Map((before.time_rules ?? []).map((r) => [r.id, r]));
  for (const r of after.time_rules ?? []) { const old = tr.get(r.id); if (!r.who_person && old?.who_person && old.who === r.who) r.who_person = old.who_person; }
  if (!after.owner_person && before.owner_person && before.owner_role === after.owner_role) after.owner_person = before.owner_person;
  if (!after.quality_reviewer_person && before.quality_reviewer_person && before.quality_reviewer_role === after.quality_reviewer_role) after.quality_reviewer_person = before.quality_reviewer_person;
  // Step 126: nor does it see the swimlane chart (withoutMirrors), so a Workflow keeps the chart it had
  if (after.type === before.type && (after.type === "workflow" || after.type === "sop") && !("swimlane" in after) && "swimlane" in before) after.swimlane = before.swimlane;
  // Fix (AI review 122): nor the firm's "Share with the freelancer" ticks on an SOP
  if (after.type === "sop" && before.type === "sop" && !after.box_share && before.box_share) after.box_share = { ...before.box_share };
  // Step 142: nor does an AI edit of the whole document take away who it is written for
  if (!("audience" in after) && before.audience) after.audience = before.audience;
  return after;
}
export const triggersText = (b: DocBody) => oldTrigger(b);
// For what an AI reads and writes back: a list that says nothing more than its older sentence is left out, so the AI
// changes one thing (the sentence) and the list is read from it again. A list that holds more goes along as it is.
export function withoutMirrors<T extends DocBody>(b: T): T {
  const out = { ...b } as Record<string, unknown>;
  const noId = (l: Array<{ id: string }>) => JSON.stringify(l.map((x) => ({ ...x, id: "" })));
  if (!b.no_deadlines && noId(b.time_rules ?? []) === noId(rulesFromOld(b.timing, b.timing_rule))) delete out.time_rules;
  if (noId(b.triggers ?? []) === noId(triggersFromOld(b[triggerField(b.type)]))) delete out.triggers;
  delete out.swimlane; // step 126: the chart has its own Dela AI (POST /documents/swimlane); carryPeople keeps it
  return out as T;
}

// The ids of the Library documents a document points at (related documents and document triggers), each once
export function docRefs(b: DocBody): string[] {
  return [...new Set([...b.related_links.map((l) => l.doc ?? ""), ...(b.triggers ?? []).filter((g) => g.kind === "document").map((g) => g.doc), ...b.steps.map((st) => st.uses?.doc ?? "")].filter(Boolean))];
}
// Step 119i: what one reader sees of the documents the steps use. "titles" holds the documents this reader may open
// (id -> the title as the Library has it now). Any other keeps its place with no title, so the reader learns nothing
// about it and a save by this reader does not lose the reference.
export function usesSeen<T extends DocBody>(b: T, titles: Map<string, string>): T {
  if (!b.steps.some((st) => st.uses)) return b;
  return { ...b, steps: b.steps.map((st) => (st.uses ? { ...st, uses: { doc: st.uses.doc, title: titles.get(st.uses.doc) ?? "" } } : st)) };
}
// Step 119i: on the way out of the firm (after rolesOnly took every "uses" off): a step gets its "uses" back only when
// this reader may open that document. Steps are matched by their ids.
export function usesOut<T extends DocBody>(out: T, full: DocBody, titles: Map<string, string>): T {
  const by = new Map(full.steps.filter((st) => st.uses && titles.has(st.uses.doc)).map((st) => [st.id, st.uses!.doc]));
  if (!by.size) return out;
  return { ...out, steps: out.steps.map((st) => (by.has(st.id) ? { ...st, uses: { doc: by.get(st.id)!, title: titles.get(by.get(st.id)!)! } } : st)) };
}
// Step 119i: "Suggest related documents". A plain match, no AI: which of the firm's documents (the ones this reader may
// open, given as "docs") this document's words name, by title or by ID. Each comes once, with the first place that
// names it, in the order of the page. A title must be two words or more, or one word of eight letters or more, so a title like "Intake" does not
// match half the Library.
export type DocMention = { id: string; reason: string };
export function docMentions(b: DocBody, docs: Array<{ id: string; title: string; code: string }>): DocMention[] {
  const flat = (t: string) => " " + stripMarks(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " ";
  const word = b.type === "workflow" ? "Stage" : "Step";
  const parts: Array<{ where: string; text: string }> = [];
  const put = (where: string, ...texts: Array<string | null | undefined>) => { const text = texts.filter(Boolean).join("\n"); if (text.trim()) parts.push({ where, text }); };
  // In the order of the page
  put("\"Purpose\"", b.purpose); put("\"Scope\"", b.scope); put("\"Trigger\"", b.trigger, ...(b.triggers ?? []).map((g) => g.text));
  put("\"Start and end points\"", b.start_point, b.end_point);
  put("\"Before you start\"", ...b.before_you_start);
  b.steps.forEach((st, i) => put(word + " " + (i + 1), st.stage, st.text, st.menu_path, st.handoff, st.linked_sop));
  (b.items ?? []).forEach((it, i) => put("Item " + (i + 1), it.text));
  put(b.type === "workflow" ? "\"Decision points\"" : "\"Decision points and escalation\"", ...b.decisions.map((d) => d.if + " " + d.then));
  put("\"Timing\"", b.timing, ...(b.time_rules ?? []).map((r) => r.do + " " + r.after.text));
  put("\"Quality check\"", ...b.quality_check); put("\"Done when\"", b.done_when, b.saved_in);
  put("\"Situations covered\"", ...b.situations); put("\"Guiding principles\"", ...b.principles); put("\"Preferred approach\"", b.preferred);
  put("\"Acceptable fallbacks\"", ...b.fallbacks); put("\"Hard limits\"", ...b.hard_limits); put("\"Escalation\"", ...b.escalation.map((e) => e.issue + " " + e.how_fast));
  put("\"Scripts and templates\"", ...b.scripts); put("\"Examples\"", ...b.examples);
  put("\"The rules\"", ...b.rules_must, ...b.rules_must_not); put("\"Exceptions and who approves them\"", b.exceptions);
  const flats = parts.map((p) => flat(p.text));
  const out: Array<DocMention & { at: number; title: string }> = [];
  for (const d of docs) {
    const title = flat(d.title), words = title.trim().split(" ").filter(Boolean);
    const byTitle = words.length >= 2 || (words[0] ?? "").length >= 8 ? flats.findIndex((t) => t.includes(title)) : -1;
    const code = /^[A-Z]{3}-\d{2,3}$/.test(d.code) ? d.code : "";
    const byCode = code ? parts.findIndex((p) => new RegExp("(^|[^A-Za-z0-9-])" + code + "($|[^A-Za-z0-9-])").test(p.text)) : -1;
    const at = byTitle >= 0 && (byCode < 0 || byTitle <= byCode) ? byTitle : byCode;
    if (at < 0) continue;
    out.push({ id: d.id, at, title: d.title.toLowerCase(), reason: parts[at].where + " mentions " + (at === byTitle ? "\"" + stripMarks(d.title).trim() + "\"" : "the ID " + code) + "." });
  }
  // In the order the document names them
  return out.sort((a, z) => a.at - z.at || a.title.localeCompare(z.title) || a.id.localeCompare(z.id)).map(({ id, reason }) => ({ id, reason }));
}
// The steps (or stages, or checklist items) of a document, for another document's trigger: the id to point at, the
// number and the first words
export function stepPoints(b: DocBody): Array<{ id: string; no: number; text: string; stage: string }> {
  const first = (t: string) => stripMarks(t).replace(/\s+/g, " ").trim().slice(0, 120);
  return b.type === "checklist" ? (b.items ?? []).map((it, i) => ({ id: it.id, no: i + 1, text: first(it.text), stage: "" }))
    : b.steps.map((st, i) => ({ id: st.id, no: i + 1, text: first(st.text), stage: st.stage }));
}
