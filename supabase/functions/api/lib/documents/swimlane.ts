// Step 126: the swimlane chart of a Workflow document (body.swimlane). Lanes are roles (rows), stages are columns, boxes
// stand in one cell each, arrows join two boxes. This file reads a chart (normalizeSwimlane), draws it as a static
// picture for the HTML and PDF exports (swimlaneSvg), lists it as a table for Word and Markdown (swimlaneTable), and
// holds what Dela AI is told when it draws or changes a chart (SWIMLANE_SYSTEM, swimlanePrompt, readSwimlaneAnswer).
// The limits (swimlane.max_lanes and the others) are settings: the api reads them and hands them in. The numbers in
// SWIM_CEILING are only the hard ceilings while reading a body, the same idea as CHECKLIST_CEILING.
import type { DocBody } from "./model.ts";
import { stripMarks } from "./marks.ts";

export type SwimKind = "task" | "decision" | "start" | "end";
export const SWIM_KINDS: SwimKind[] = ["task", "decision", "start", "end"];
export type SwimLane = { id: string; name: string };
export type SwimStage = { id: string; name: string };
export type SwimBox = { id: string; lane: string; stage: string; text: string; kind: SwimKind; attorney: boolean };
export type SwimArrow = { id: string; from: string; to: string; label: string };
// Step 134: from_steps is a short mark of the steps a chart on an SOP was drawn from (the page works it out and compares
// it, to say when the steps changed since); absent on every chart drawn before, and on a Workflow's chart
export type Swimlane = { v: 1; lanes: SwimLane[]; stages: SwimStage[]; boxes: SwimBox[]; arrows: SwimArrow[]; made_by: "dela" | "you"; from_steps?: string };
// The settings, as the api reads them (swimlane.max_lanes, .max_stages, .max_boxes, .max_arrows, .box_chars)
export type SwimLimits = { lanes: number; stages: number; boxes: number; arrows: number; box_chars: number };
export const SWIM_CEILING: SwimLimits = { lanes: 30, stages: 40, boxes: 200, arrows: 400, box_chars: 300 };
export const SWIM_NAME_CHARS = 60, SWIM_LABEL_CHARS = 40;

const ID = /^[a-z][a-z0-9_-]{0,23}$/;
// No em or en dashes (writing rule), no formatting marks, one line, trimmed and cut
const clean = (v: unknown, max: number) => {
  const t = typeof v === "string" ? v.slice(0, max * 4) : typeof v === "number" ? String(v) : "";
  return stripMarks(t).replace(/\s*[—–]\s*/g, ", ").replace(/,\s*,/g, ",").replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim().slice(0, max).trim();
};
const cap = (n: unknown, ceiling: number) => (typeof n === "number" && Number.isInteger(n) && n > 0 ? Math.min(n, ceiling) : ceiling);

// A chart as it is stored. Bad or repeated ids get new ones; a box whose lane or stage is gone is dropped, and so is an
// arrow whose box is gone, an arrow from a box to itself and a second arrow between the same two boxes. Cut at the
// hard ceilings, or at the limits when they are given. A chart with no lanes reads as null.
export function normalizeSwimlane(raw: unknown, limits?: Partial<SwimLimits> | null): Swimlane | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, any>;
  const L: SwimLimits = { lanes: cap(limits?.lanes, SWIM_CEILING.lanes), stages: cap(limits?.stages, SWIM_CEILING.stages), boxes: cap(limits?.boxes, SWIM_CEILING.boxes),
    arrows: cap(limits?.arrows, SWIM_CEILING.arrows), box_chars: cap(limits?.box_chars, SWIM_CEILING.box_chars) };
  // Each list: ids are unique in it, and the raw id (as typed) points at the id kept, so boxes and arrows still find
  // what they named. A repeated id gets a new one; whatever pointed at it keeps pointing at the first.
  const ids = <T extends Record<string, any>>(list: unknown, max: number, prefix: string, read: (o: Record<string, any>, i: number) => Omit<T, "id"> | null): { out: T[]; map: Map<string, string> } => {
    const out: T[] = [], map = new Map<string, string>(), used = new Set<string>();
    const raws = new Set((Array.isArray(list) ? list : []).map((x: any) => (x && typeof x === "object" ? String(x.id ?? "") : "")));
    const fresh = () => { let i = 1; while (used.has(prefix + i) || raws.has(prefix + i)) i++; used.add(prefix + i); return prefix + i; };
    for (const x of Array.isArray(list) ? list : []) {
      if (out.length >= max) break;
      if (!x || typeof x !== "object") continue;
      const body = read(x as Record<string, any>, out.length);
      if (!body) continue;
      const rawId = typeof x.id === "string" || typeof x.id === "number" ? String(x.id) : "";
      const id = ID.test(rawId) && !used.has(rawId) ? (used.add(rawId), rawId) : fresh();
      if (rawId && !map.has(rawId)) map.set(rawId, id);
      out.push({ ...body, id } as unknown as T);
    }
    return { out, map };
  };
  const lanes = ids<SwimLane>(r.lanes, L.lanes, "lane", (o, i) => ({ name: clean(o.name, SWIM_NAME_CHARS) || "Lane " + (i + 1) }));
  if (!lanes.out.length) return null;
  const stages = ids<SwimStage>(r.stages, L.stages, "stage", (o, i) => ({ name: clean(o.name, SWIM_NAME_CHARS) || "Stage " + (i + 1) }));
  const laneOf = (v: unknown) => lanes.map.get(String(v ?? "")) ?? "", stageOf = (v: unknown) => stages.map.get(String(v ?? "")) ?? "";
  const boxes = ids<SwimBox>(r.boxes, L.boxes, "box", (o) => {
    const lane = laneOf(o.lane), stage = stageOf(o.stage), text = clean(o.text, L.box_chars);
    if (!lane || !stage || !text) return null;
    return { lane, stage, text, kind: SWIM_KINDS.includes(o.kind) ? o.kind : "task", attorney: o.attorney === true };
  });
  const seen = new Set<string>();
  const arrows = ids<SwimArrow>(r.arrows, L.arrows, "arrow", (o) => {
    const from = boxes.map.get(String(o.from ?? "")) ?? "", to = boxes.map.get(String(o.to ?? "")) ?? "";
    if (!from || !to || from === to || seen.has(from + ">" + to)) return null;
    seen.add(from + ">" + to);
    return { from, to, label: clean(o.label, SWIM_LABEL_CHARS) };
  });
  return { v: 1, lanes: lanes.out, stages: stages.out, boxes: boxes.out, arrows: arrows.out, made_by: r.made_by === "dela" ? "dela" : "you",
    ...(typeof r.from_steps === "string" && /^[a-z0-9]{1,16}$/.test(r.from_steps) ? { from_steps: r.from_steps } : {}) };
}

// The first setting a chart goes over, or null when it keeps within them all. A save and a chat change refuse such a
// chart with this (reason swimlane_too_big), never cut it: only Dela AI's own answer is cut to the settings.
export function swimOver(c: Swimlane, limits: SwimLimits): { limit: keyof SwimLimits; most: number } | null {
  const counts: Array<[keyof SwimLimits, number]> = [["lanes", c.lanes.length], ["stages", c.stages.length], ["boxes", c.boxes.length], ["arrows", c.arrows.length],
    ["box_chars", Math.max(0, ...c.boxes.map((b) => b.text.length))]];
  for (const [k, n] of counts) if (n > limits[k]) return { limit: k, most: limits[k] };
  return null;
}

// For Word and Markdown: one row per lane, one column per stage, each cell the boxes in it joined with "; "
export function swimlaneTable(c: Swimlane): { head: string[]; rows: string[][] } {
  return {
    head: ["Lane", ...c.stages.map((s) => s.name)],
    rows: c.lanes.map((l) => [l.name, ...c.stages.map((s) => c.boxes.filter((b) => b.lane === l.id && b.stage === s.id).map((b) => b.text + (b.attorney ? " (attorney decides)" : "")).join("; "))]),
  };
}

// ---------- The picture (HTML and PDF exports): the same layout as the editor ----------
const LW = 150, SH = 44, CW = 196, BW = 164, BH = 54, GAP = 26, PAD = 16, MINROW = 104;
const xe = (t: string) => t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
function wrap(text: string, max: number, most: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const w of text.split(" ").filter(Boolean)) {
    const word = w.length > max ? w.slice(0, max - 1) + "…" : w;
    if ((cur + " " + word).trim().length > max) { if (cur) lines.push(cur); cur = word; } else cur = (cur + " " + word).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > most) { const cut = lines.slice(0, most); cut[most - 1] = cut[most - 1].slice(0, max - 1) + "…"; return cut; }
  return lines;
}
const n = (v: number) => String(Math.round(v * 10) / 10);
export function swimlaneSvg(c: Swimlane): string {
  const inCell = (l: string, s: string) => c.boxes.filter((b) => b.lane === l && b.stage === s);
  const rows = new Map<string, { y: number; h: number }>();
  let y = SH;
  for (const l of c.lanes) {
    const most = Math.max(1, ...c.stages.map((s) => inCell(l.id, s.id).length));
    const h = Math.max(MINROW, PAD * 2 + most * BH + (most - 1) * GAP);
    rows.set(l.id, { y, h });
    y += h;
  }
  const col = new Map(c.stages.map((s, i) => [s.id, LW + i * CW]));
  const pos = new Map<string, { x: number; y: number; w: number; h: number }>();
  for (const l of c.lanes) for (const s of c.stages) {
    const list = inCell(l.id, s.id), r = rows.get(l.id)!, x = col.get(s.id)!;
    const top = r.y + (r.h - (list.length * BH + (list.length - 1) * GAP)) / 2;
    list.forEach((b, i) => pos.set(b.id, { x: x + (CW - BW) / 2, y: top + i * (BH + GAP), w: BW, h: BH }));
  }
  const W = LW + Math.max(1, c.stages.length) * CW + 40, H = y + 24;
  const out: string[] = [];
  // Step 126e: drawn at its real size; the HTML around it sizes it (SWIM_HTML_CSS in model.ts), so the Web page keeps it
  // readable with a scroll bar and the print view fits it to a sideways page
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Swimlane chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif">`);
  out.push(`<title>Swimlane chart</title><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#475569"/></marker></defs>`);
  out.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>`);
  // Stage headers, then the lanes (header column and their row)
  out.push(`<rect x="0" y="0" width="${LW}" height="${SH}" fill="#f1f5f9" stroke="#e2e8f0"/>`);
  c.stages.forEach((s, i) => {
    const x = col.get(s.id)!, lines = wrap((i + 1) + "  " + s.name, 26, 2);
    out.push(`<rect x="${x}" y="0" width="${CW}" height="${SH}" fill="#f1f5f9" stroke="#e2e8f0"/>`);
    lines.forEach((t, k) => out.push(`<text x="${n(x + CW / 2)}" y="${n(SH / 2 + 5 + (k - (lines.length - 1) / 2) * 15)}" text-anchor="middle" font-size="13" font-weight="600" fill="#0f172a">${xe(t)}</text>`));
  });
  c.lanes.forEach((l, i) => {
    const r = rows.get(l.id)!;
    out.push(`<rect x="${LW}" y="${r.y}" width="${Math.max(1, c.stages.length) * CW}" height="${r.h}" fill="${i % 2 ? "#fbfcfe" : "#ffffff"}" stroke="#e2e8f0"/>`);
    for (const s of c.stages) out.push(`<rect x="${col.get(s.id)}" y="${r.y}" width="${CW}" height="${r.h}" fill="none" stroke="#eef2f7"/>`);
    out.push(`<rect x="0" y="${r.y}" width="${LW}" height="${r.h}" fill="#f8fafc" stroke="#e2e8f0"/>`);
    const lines = wrap(l.name, 15, 4);
    lines.forEach((t, k) => out.push(`<text x="14" y="${n(r.y + r.h / 2 + 5 + (k - (lines.length - 1) / 2) * 16)}" font-size="13" font-weight="600" fill="#0f172a">${xe(t)}</text>`));
  });
  // Arrows: forward to a later stage, up or down in the same stage, or back under the boxes to an earlier stage
  const stageNo = new Map(c.stages.map((s, i) => [s.id, i]));
  const boxOf = new Map(c.boxes.map((b) => [b.id, b]));
  for (const a of c.arrows) {
    const p = pos.get(a.from), q = pos.get(a.to), fb = boxOf.get(a.from), tb = boxOf.get(a.to);
    if (!p || !q || !fb || !tb) continue;
    const ci = stageNo.get(fb.stage)!, cj = stageNo.get(tb.stage)!;
    let d: string, lx: number, ly: number;
    if (cj > ci) {
      const x1 = p.x + p.w, y1 = p.y + p.h / 2, x2 = q.x, y2 = q.y + q.h / 2, mx = x1 + (x2 - x1) / 2;
      d = `M${n(x1)} ${n(y1)} H${n(mx)} V${n(y2)} H${n(x2 - 2)}`; lx = x1 + 6; ly = y1 - 6;
    } else if (cj === ci) {
      const cx = p.x + p.w / 2, down = q.y > p.y, ya = down ? p.y + p.h : p.y, yb = down ? q.y : q.y + q.h;
      d = `M${n(cx)} ${n(ya)} V${n(yb + (down ? -2 : 2))}`; lx = cx + 8; ly = ya + (down ? 14 : -6);
    } else {
      const bx1 = p.x + p.w / 2, by1 = p.y + p.h, bx2 = q.x + q.w / 2, by2 = q.y + q.h, low = Math.max(by1, by2) + 14;
      d = `M${n(bx1)} ${n(by1)} V${n(low)} H${n(bx2)} V${n(by2 + 2)}`; lx = (bx1 + bx2) / 2; ly = low - 4;
    }
    out.push(`<path d="${d}" fill="none" stroke="#475569" stroke-width="1.6" marker-end="url(#ah)"/>`);
    if (a.label) out.push(`<text x="${n(lx)}" y="${n(ly)}" font-size="12" fill="#334155" paint-order="stroke" stroke="#ffffff" stroke-width="4">${xe(a.label)}</text>`);
  }
  // Boxes: decisions are diamonds, start and end are rounded, an attorney's box is orange with a scale
  for (const b of c.boxes) {
    const p = pos.get(b.id);
    if (!p) continue;
    const stroke = b.attorney ? "#b45309" : "#94a3b8", fill = b.attorney ? "#fff7ed" : "#ffffff";
    if (b.kind === "decision") out.push(`<path d="M${n(p.x + p.w / 2)} ${n(p.y - 6)} L${n(p.x + p.w + 4)} ${n(p.y + p.h / 2)} L${n(p.x + p.w / 2)} ${n(p.y + p.h + 6)} L${n(p.x - 4)} ${n(p.y + p.h / 2)} Z" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`);
    else if (b.kind === "start" || b.kind === "end") out.push(`<rect x="${n(p.x)}" y="${n(p.y)}" width="${p.w}" height="${p.h}" rx="${p.h / 2}" fill="${b.attorney ? fill : b.kind === "start" ? "#ecfdf5" : "#f1f5f9"}" stroke="${stroke}" stroke-width="1.4"/>`);
    else out.push(`<rect x="${n(p.x)}" y="${n(p.y)}" width="${p.w}" height="${p.h}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`);
    const lines = wrap(b.text, b.kind === "decision" ? 18 : 22, 3);
    lines.forEach((t, k) => out.push(`<text x="${n(p.x + p.w / 2)}" y="${n(p.y + p.h / 2 + 5 + (k - (lines.length - 1) / 2) * 15)}" text-anchor="middle" font-size="12.5" fill="#0f172a">${xe(t)}</text>`));
    if (b.attorney) out.push(`<text x="${n(p.x + p.w - 4)}" y="${n(p.y + 13)}" text-anchor="end" font-size="11" fill="#b45309">⚖</text>`);
  }
  out.push(`</svg>`);
  return out.join("");
}

// ---------- Dela AI draws or changes the chart ----------
export const SWIMLANE_SYSTEM = `You draw the swimlane chart of a law firm workflow, inside Lawfecta's Dela AI. You answer with JSON only:
{"reply": "one or two plain sentences that say what you drew or changed", "chart": {"lanes": [{"id", "name"}], "stages": [{"id", "name"}], "boxes": [{"id", "lane", "stage", "text", "kind", "attorney"}], "arrows": [{"id", "from", "to", "label"}]}}
How a swimlane chart works:
- Lanes are roles (rows), for example "Intake specialist", "Paralegal", "Attorney". Stages are columns, in the order the work moves.
- Every box stands in one lane and one stage (their ids). "kind" is "task" (a piece of work), "decision" (a question with more than one way on; write it as a short question), "start" or "end" (where the workflow starts and where it is finished).
- A step where the attorney uses legal judgment (accepting a matter, approving a fee, advice, signing, settling) is a decision box in the attorney's lane with "attorney": true. Every other box has "attorney": false.
- Arrows join two boxes in the order the work moves ("from" and "to" are box ids). An arrow out of a decision says which way it goes in its label, for example "Yes" or "No". Other labels may be "".
- Ids are short: lowercase letters, numbers, "-" or "_", starting with a letter, for example "l1", "s2", "b7", "a3".
Rules:
- Use only what the workflow says. Never invent client data: no client names, case numbers, dates of birth or contact details, and never sensitive data.
- Never use names of people. Use roles only, even when the workflow or the request names a person.
- When you change a chart, keep the id of every lane, stage, box and arrow you do not change, change only what was asked, and send the whole chart back.
- Keep within the limits you are given. Box texts are short, in plain words, starting with a verb where it is a task.
- Plain words. No em dashes.`;

// The workflow, in words, for Dela AI
export function swimlanePrompt(mode: "create" | "change", doc: DocBody, chart: Swimlane | null, message: string, limits?: SwimLimits | null): string {
  const lines: string[] = [];
  // Step 134: an SOP has a chart too. It starts at its trigger and ends at "Done when"; a step's stage is its phase.
  const sop = doc.type === "sop";
  lines.push((sop ? "The SOP: " : "The workflow: ") + (doc.title || "(no title)"));
  if (!sop) lines.push("Process owner (role): " + (doc.process_owner_role || "(not set)"));
  lines.push("Starts when: " + ((sop ? stripMarks(doc.trigger) : doc.start_point) || "(not set)"));
  lines.push("Finished when: " + ((sop ? stripMarks(doc.done_when).replaceAll("\n", " ") : doc.end_point) || "(not set)"));
  lines.push("Roles: " + (doc.roles.length ? doc.roles.join(", ") : "(none listed)"));
  lines.push("Steps, in order:");
  doc.steps.forEach((st, i) => lines.push((i + 1) + ". Stage: " + (st.stage || "(no stage name)") + " | Role: " + (st.role || "(not set)") + " | " + stripMarks(st.text).replaceAll("\n", " ")
    + (st.handoff ? " | Handoff: " + st.handoff : "") + (st.attorney_decides ? " | Attorney decides" : "")));
  if (!doc.steps.length) lines.push("(no steps yet)");
  if (doc.decisions.length) {
    lines.push("Decision points:");
    for (const d of doc.decisions) lines.push("- " + (d.if ? "If " + d.if + ": " : "") + d.then + (d.attorney_decides ? " (attorney decides)" : "") + (d.escalate_to ? " (escalate to " + d.escalate_to + ")" : ""));
  }
  if (limits) lines.push(`Limits: at most ${limits.lanes} lanes, ${limits.stages} stages, ${limits.boxes} boxes and ${limits.arrows} arrows; each box text at most ${limits.box_chars} characters.`);
  if (mode === "change" && chart) {
    lines.push("", "The chart now:", JSON.stringify({ lanes: chart.lanes, stages: chart.stages, boxes: chart.boxes, arrows: chart.arrows }));
    lines.push("", "Change the chart as the attorney asks, and keep everything else as it is:", message);
  } else {
    // Step 126e (Stacey's third check): a role with no step got an empty lane
    lines.push("", sop
      ? "Draw the swimlane chart of this SOP: one lane for each role that does at least one step (leave out a role with no step), one column for each stage name the steps carry in their order (where the steps carry no stage name, group them into a few columns and name each after what happens in it), the start and the end, and arrows in the order the work moves."
      : "Draw the swimlane chart of this workflow: one lane for each role that does at least one step (leave out a role with no step), one stage per column in the order of the steps, the start and the end, and arrows in the order the work moves.");
    if (message) lines.push("The attorney adds: " + message);
  }
  return lines.join("\n");
}

// Step 126e (Stacey's third check): Dela AI's first drawing keeps only the lanes that hold a box. A chart with no box at
// all stays as it is. Lanes made by hand or asked for in the chat are never dropped (this runs on "create" only).
export function swimDropEmptyLanes(c: Swimlane): Swimlane {
  const used = new Set(c.boxes.map((b) => b.lane));
  if (!used.size) return c;
  return { ...c, lanes: c.lanes.filter((l) => used.has(l.id)) };
}

// Dela AI's answer, or null when it holds no usable chart (then nothing is charged)
export function readSwimlaneAnswer(j: unknown, limits?: Partial<SwimLimits> | null): { chart: Swimlane; reply: string } | null {
  if (!j || typeof j !== "object") return null;
  const o = j as Record<string, any>;
  const chart = normalizeSwimlane(o.chart && typeof o.chart === "object" ? { ...o.chart, made_by: "dela" } : null, limits);
  if (!chart || !chart.stages.length || !chart.boxes.length) return null;
  return { chart, reply: clean(o.reply, 600) || "Dela AI drew the chart." };
}
