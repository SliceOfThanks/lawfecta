// Step 109c: "Suggest milestones from the checklist" (docs/briefs/step-109c-library-checklists.md). DELA groups the
// freelancer's items, in order, around a deliverable or a handoff. Pure functions, so the rules are tested without AI.

export type ScopeItem = { id: string; text: string; required: boolean };
export type ItemGroup = { title: string; deliverables: string; item_ids: string[] };

export const CK_MILESTONE_SYSTEM = `You are DELA, helping an attorney turn the freelancer's part of a checklist into milestones for a gig on Lawfecta.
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

// Each milestone's share of the gig, by its number of items, in whole percents that add up to 100
export function sharesByItems(groups: ItemGroup[]): number[] {
  const total = groups.reduce((n, g) => n + g.item_ids.length, 0) || 1;
  const raw = groups.map((g) => (g.item_ids.length * 100) / total);
  const out = raw.map((x) => Math.floor(x));
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const order = raw.map((x, i) => [x - Math.floor(x), i] as [number, number]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0 && order.length; k = (k + 1) % order.length, left--) out[order[k][1]]++;
  return out;
}
