// Step 131: the playbook holds the whole process (docs/briefs/step-128-playbook-container.md). Pure helpers for the
// server: what a request sends for "How we handle it", and the part of the gig draft's one Dela AI call that groups the
// freelancer's items of an always-used checklist into milestones. The database (migration 0470) checks every change:
// who may make it, the firm, the limits from Settings and the last change time.
import { ckMilestonePrompt, type ScopeItem } from "./checklists.ts";

// The five boxes of "How we handle it", in the order the page shows them
export const GUIDANCE_KEYS = ["principles", "hard_limits", "escalation", "scripts", "examples"] as const;
export type GuidanceKey = typeof GUIDANCE_KEYS[number];

// The guidance a request sends: undefined or null keeps what is saved (null); an object holds the boxes it changes,
// each as text (line breaks kept, a stray NUL dropped). "bad" when it is not an object of known boxes with text: the
// request is refused. The longest box is the setting library.guidance_max_chars, which the database applies.
export function guidanceIn(x: unknown): { ok: true; guidance: Partial<Record<GuidanceKey, string>> | null } | { ok: false } {
  if (x === undefined || x === null) return { ok: true, guidance: null };
  if (typeof x !== "object" || Array.isArray(x)) return { ok: false };
  const out: Partial<Record<GuidanceKey, string>> = {};
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    if (!(GUIDANCE_KEYS as readonly string[]).includes(k) || typeof v !== "string") return { ok: false };
    out[k as GuidanceKey] = v.split("\u0000").join("").replace(/\r\n?/g, "\n").trim();
  }
  return { ok: true, guidance: out };
}

// The owner role as typed: one line, inner runs of spaces made one. undefined or null keeps what is saved. Nothing is
// cut here: the database refuses one longer than the setting library.owner_role_max_chars with a plain reason.
export function ownerRoleIn(x: unknown): string | null {
  if (x === undefined || x === null) return null;
  return typeof x === "string" ? x.replace(/\s+/g, " ").trim() : "";
}

// Added to the gig draft's instructions when the document always uses a checklist: the same rules as "Suggest
// milestones from the checklist" (lib/library/checklists.ts), answered inside the gig draft's own JSON, so the whole
// draft is one Dela AI call and one charge.
export const GIG_CHECKLIST_MARK = "The firm always uses a checklist with this work.";
export const GIG_CHECKLIST_SYSTEM = `

${GIG_CHECKLIST_MARK} After the playbook you also get the freelancer's items of that checklist, in order, each with an id.
Add one more key to your JSON answer, "milestones": group consecutive items around one deliverable or one handoff the attorney can review. Keep the items in their order: a milestone takes the next items, never items from later in the list.
Make as few milestones as the work needs (one is fine for a short list), each with:
- "name": a short result the attorney reviews, 2 to 6 words, for example "Matter set up" or "Intake packet ready for review"
- "deliverable": one plain sentence saying what the attorney receives
- "item_ids": the ids of the items under it
Every item belongs to exactly one milestone. Use only the ids you were given.
So the answer is the gig's JSON with "milestones": [{"name": "", "deliverable": "", "item_ids": [""]}] added.`;

export function gigChecklistPrompt(items: ScopeItem[]): string {
  return "\n\nThe checklist the firm always uses with this work. " + ckMilestonePrompt(items);
}

// Why the freelancer's items were not grouped, in plain words for the card. The checklist stays attached in every case
// but not_attached (the checklist did not come along after all: the gig keeps the milestones it would have had without
// it), and no milestone is invented; the card's "Suggest milestones from the checklist" tries again.
export type MilestonesError = "ai_off" | "no_ai" | "ai_failed" | "bad_answer" | "no_freelancer_items" | "not_attached";
export function milestonesErrorText(code: MilestonesError): string {
  switch (code) {
    case "ai_off": return "Dela AI drafting is off for your account, so the checklist items are not grouped into milestones yet.";
    case "no_ai": return "You drafted this gig without Dela AI, so the checklist items are not grouped into milestones yet.";
    case "no_freelancer_items": return "Every item of this checklist stays with the firm, so there are no freelancer items to group into milestones.";
    case "bad_answer": return "Dela AI's answer did not group the checklist items, so no milestones were added.";
    case "not_attached": return "The checklist this document always uses could not be attached this time, so no milestones came from it. You can add a checklist to this gig yourself.";
    default: return "Dela AI could not group the checklist items into milestones this time, so no milestones were added.";
  }
}

// Every text inside a document's saved body (lists and objects included) through a cleaning function, for "Move into
// a playbook" (AI review of step 131): an older judgment document may hold sensitive data, and its text must never
// reach the playbook's "How we handle it" with it. removed says whether anything was taken out.
export function scrubDeep(v: unknown, fn: (t: string) => { text: string; removed: boolean }): { value: unknown; removed: boolean } {
  let removed = false;
  const walk = (x: unknown): unknown => {
    if (typeof x === "string") { const c = fn(x); if (c.removed) removed = true; return c.text; }
    if (Array.isArray(x)) return x.map(walk);
    if (x && typeof x === "object") return Object.fromEntries(Object.entries(x as Record<string, unknown>).map(([k, y]) => [k, walk(y)]));
    return x;
  };
  const value = walk(v);
  return { value, removed };
}
