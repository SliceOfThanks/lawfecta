// Step 109c: "Suggest milestones from the checklist" (docs/briefs/step-109c-library-checklists.md). DELA groups the
// freelancer's items, in order, around a deliverable or a handoff. Pure functions, so the rules are tested without AI.

export type ScopeItem = { id: string; text: string; required: boolean };
export type ItemGroup = { title: string; deliverables: string; item_ids: string[] };

export const CK_MILESTONE_SYSTEM = `You are Dela AI, helping an attorney turn the freelancer's part of a checklist into milestones for a gig on Lawfecta.
You get the items the freelancer does, in order, each with an id.
Group consecutive items around one deliverable or one handoff the attorney can review. Keep the items in their order: a milestone takes the next items, never items from later in the list.
Make as few milestones as the work needs (one is fine for a short list), each with:
- "name": a short result the attorney reviews, 2 to 6 words, for example "Matter set up" or "Intake packet ready for review"
- "deliverable": one plain sentence saying what the attorney receives
- "item_ids": the ids of the items under it
Every item belongs to exactly one milestone. Use only the ids you were given.
Plain words, no dashes as punctuation, no client names, no sensitive data.
Answer with one JSON object: {"milestones": [{"name": "", "deliverable": "", "item_ids": [""]}]}`;

export function ckMilestonePrompt(items: ScopeItem[]): string {
  return "The freelancer's items, in order:\n" + items.map((x, i) => `${i + 1}. [${x.id}] ${x.text}${x.required ? "" : " (optional)"}`).join("\n");
}

const clean = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

// DELA's answer made safe: unknown or repeated IDs are dropped, a milestone left with no item is dropped, every item the
// answer left out goes to the last milestone, and past `max` milestones the rest join the last one. Null when the
// answer has no usable milestone (the page keeps the attorney's own grouping).
export function groupMilestones(raw: unknown, items: ScopeItem[], max: number): ItemGroup[] | null {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(o.milestones) ? o.milestones : [];
  const known = new Set(items.map((x) => x.id));
  const used = new Set<string>();
  let groups: ItemGroup[] = [];
  for (const m of list) {
    const r = (m && typeof m === "object" ? m : {}) as Record<string, unknown>;
    const title = clean(r.name ?? r.title, 120);
    if (!title) continue;
    const ids: string[] = [];
    for (const x of (Array.isArray(r.item_ids) ? r.item_ids : []).map((v) => String(v))) {
      if (known.has(x) && !used.has(x) && !ids.includes(x)) ids.push(x);
    }
    if (!ids.length) continue;
    ids.forEach((x) => used.add(x));
    groups.push({ title, deliverables: clean(r.deliverable ?? r.deliverables, 600), item_ids: ids });
  }
  if (!groups.length || max < 1) return null;
  if (groups.length > max) {
    const rest = groups.slice(max - 1);
    groups = [...groups.slice(0, max - 1), { title: rest[0].title, deliverables: rest[0].deliverables, item_ids: rest.flatMap((g) => g.item_ids) }];
  }
  const left = items.map((x) => x.id).filter((x) => !used.has(x));
  if (left.length) groups[groups.length - 1].item_ids.push(...left);
  // The checklist's order inside each milestone
  const order = new Map(items.map((x, i) => [x.id, i]));
  for (const g of groups) g.item_ids.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  return groups;
}

// ---------- Step 124: "Generate with Dela AI" on a new checklist (docs/briefs/step-124-checklist-generate-and-headings.md) ----------
// Dela AI reads the SOP the member came from and writes the checklist's title, headings and items. Nothing is saved:
// the page fills its form and the member edits before "Save draft". Pure functions, so the rules are tested without AI.

export type SopForChecklist = { title: string; trigger: string; before: string[]; steps: Array<{ text: string; role: string; attorney_decides: boolean }>; quality_check: string[]; done_when: string };
export type GenOpts = { maxItems: number; maxChars: number; roles: string[]; agency: boolean };
export type GenItem = { text: string; required: boolean; role: string; section: string };

export function ckFromSopSystem(o: GenOpts): string {
  return `You are Dela AI, helping a law firm turn one of its SOPs into a checklist on Lawfecta.
The SOP says how the work is done. The checklist is what a person ticks to show each thing was done. Each use of the checklist is a fresh copy.
Write the checklist from the SOP you are given, and from nothing else. Add no work the SOP does not describe.
Group the items under short headings that follow the phases of the work, in the order the work happens, for example "Before closing", "Closing the file", "After closing". Use 2 to 6 headings; a short SOP may have one. A heading is 2 to 5 words.
Each item:
- "text": one short, observable thing to tick, starting with a verb, ${o.maxChars} characters or less. One action per item. Say what is done, not how: the SOP holds the how.
- "required": true, unless the SOP says the step is optional or only applies sometimes.
- "role": one of the SOP's role names when the SOP says who does it, otherwise an empty string. Use only these role names: ${o.roles.length ? o.roles.map((r) => JSON.stringify(r)).join(", ") : "(none, leave it empty)"}.
${o.agency ? '- "attorney_only": always false.' : '- "attorney_only": true only for a step the SOP marks ATTORNEY DECIDES, false otherwise.'}
Cover every step of the SOP, usually one item per step, and the SOP's quality check as items under a last heading when it has one. At most ${o.maxItems} items in all.
Plain words. No dashes as punctuation. No client names, no case facts, no sensitive data.
"title": a short name for the checklist, for example the SOP's title followed by "checklist".
Answer with one JSON object: {"title": "", "sections": [{"heading": "", "items": [{"text": "", "required": true, "role": "", "attorney_only": false}]}]}`;
}

export function ckFromSopPrompt(sop: SopForChecklist): string {
  const list = (label: string, v: string[]) => (v.length ? label + ":\n" + v.map((t) => "- " + t).join("\n") + "\n" : "");
  return "The SOP:\nTitle: " + sop.title + "\n" + (sop.trigger ? "Starts when: " + sop.trigger + "\n" : "") + list("Before you start", sop.before)
    + "Steps:\n" + sop.steps.map((st, i) => `${i + 1}. ${st.text}${st.role ? " (Role: " + st.role + ")" : ""}${st.attorney_decides ? " ATTORNEY DECIDES." : ""}`).join("\n") + "\n"
    + list("Quality check", sop.quality_check) + (sop.done_when ? "Done when: " + sop.done_when + "\n" : "");
}

// Cut to n characters at a word, without a trailing comma or the like
function fit(t: string, n: number): string {
  if (t.length <= n) return t;
  const cut = t.slice(0, n + 1), sp = cut.lastIndexOf(" ");
  return (sp > n * 0.6 ? cut.slice(0, sp) : t.slice(0, n)).replace(/[\s,;:.\-]+$/, "");
}

// Dela AI's answer made safe for the form: text and headings cleaned and cut to the item limit at a word, an unknown
// role becomes "anyone", no "Attorney only" for an agency's Library, an item said twice is kept once, a heading with
// no item is dropped, and the list stops at the item limit. cut: how many items the limit left out. Null when the
// answer has no usable item (the form stays as it was and nothing is counted).
export function readGenerated(raw: unknown, o: GenOpts): { title: string; items: GenItem[]; cut: number } | null {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const obj = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const sections = Array.isArray(r.sections) ? r.sections.map(obj) : Array.isArray(r.items) ? [{ heading: "", items: r.items }] : [];
  const roleOf = new Map(o.roles.map((x) => [x.trim().toLowerCase(), x]));
  const seen = new Set<string>();
  const items: GenItem[] = [];
  let cut = 0;
  for (const sec of sections) {
    const heading = fit(clean(sec.heading ?? sec.title, 2000), o.maxChars);
    for (const x of Array.isArray(sec.items) ? sec.items : []) {
      const it = typeof x === "string" ? { text: x } as Record<string, unknown> : obj(x);
      const text = fit(clean(it.text, 2000), o.maxChars);
      const key = text.toLowerCase();
      if (!text || seen.has(key)) continue;
      seen.add(key);
      if (items.length >= o.maxItems) { cut++; continue; }
      const named = clean(it.role, 60);
      const attorney = !o.agency && (it.attorney_only === true || named === "attorney_only");
      items.push({ text, required: it.required !== false, role: attorney ? "attorney_only" : roleOf.get(named.toLowerCase()) ?? "", section: heading });
    }
  }
  if (!items.length || o.maxItems < 1) return null;
  return { title: fit(clean(r.title, 400), 200), items, cut };
}
