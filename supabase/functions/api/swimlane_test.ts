// Step 126: the swimlane chart on Workflow documents, on the server. How a chart is read (bad ids, missing lanes,
// dangling arrows, ceilings and the settings' limits, no em dashes, empty reads as null, only on a Workflow), the
// static picture with every text escaped, the table for Word and Markdown, Dela AI's answer, and the two routes through
// the real api and database with a fake AI: the switch, the document's type, the reader's rights, a read-only document,
// a change with no words, client information, the member's own key, an answer Dela AI could not use (nothing charged),
// the chart kept within the settings, and the chart surviving a save, an AI edit and the HTML, Word and Markdown exports.
// Every switch and setting this file changes is put back in "teardown". Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/swimlane_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { strFromU8, unzipSync } from "npm:fflate@0.8.2";
import { handle, type Deps } from "./app.ts";
import { b64url, hmacHex, sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";
import { aiEdited, blocks, carryPeople, docText, docToHtml, docToMarkdown, eachText, namesToRoles, normalizeDoc, SWIM_HTML_CSS, withoutMirrors, type DocMeta } from "./lib/documents/model.ts";
import { normalizeSwimlane, readSwimlaneAnswer, SWIM_CEILING, swimDropEmptyLanes, swimlanePrompt, swimlaneSvg, swimlaneTable, SWIMLANE_SYSTEM, type Swimlane } from "./lib/documents/swimlane.ts";

// ---------- A chart to work with ----------
const CHART = {
  v: 1, made_by: "you",
  lanes: [{ id: "l1", name: "Intake specialist" }, { id: "l2", name: "Attorney" }],
  stages: [{ id: "s1", name: "Inquiry" }, { id: "s2", name: "Conflicts" }, { id: "s3", name: "Engagement" }],
  boxes: [
    { id: "b1", lane: "l1", stage: "s1", text: "Answer the inquiry", kind: "start", attorney: false },
    { id: "b2", lane: "l1", stage: "s2", text: "Run the conflict check", kind: "task", attorney: false },
    { id: "b3", lane: "l2", stage: "s2", text: "Accept the matter?", kind: "decision", attorney: true },
    { id: "b4", lane: "l2", stage: "s3", text: "Sign the engagement letter", kind: "end", attorney: false },
  ],
  arrows: [{ id: "a1", from: "b1", to: "b2", label: "" }, { id: "a2", from: "b2", to: "b3", label: "" }, { id: "a3", from: "b3", to: "b4", label: "Yes" }],
};
const META: DocMeta = { version: 3, date: "2026-12-13", status: "draft", firm: "Test Legal", doc_id: "INT-01", last_reviewed: "", next_review: "", changes: [] };
const wfBody = (extra: Record<string, unknown> = {}) => normalizeDoc({ schema: 2, type: "workflow", title: "Intake to signed engagement", process_owner_role: "Attorney", start_point: "An inquiry", end_point: "A signed letter",
  roles: ["Intake specialist", "Attorney"], steps: [{ stage: "Inquiry", text: "Answer the inquiry.", role: "Intake specialist", raci: { "Intake specialist": "R", Attorney: "A" } },
    { stage: "Fee", text: "Approve the fee.", role: "Attorney", raci: { Attorney: "R,A" }, attorney_decides: true, handoff: "A note in Clio" }], ...extra });

// ---------- Reading a chart ----------
Deno.test("normalize: a good chart reads as it is", () => {
  const c = normalizeSwimlane(CHART)!;
  assertEquals(c, CHART as unknown as Swimlane);
});

Deno.test("normalize: bad and repeated ids get new ones, and what pointed at them still finds them", () => {
  const c = normalizeSwimlane({ lanes: [{ id: "Lane One", name: "Paralegal" }, { id: "x", name: "Attorney" }, { id: "x", name: "Billing" }], stages: [{ id: 7, name: "Open" }],
    boxes: [{ id: "BOX!", lane: "Lane One", stage: 7, text: "Open the matter" }, { id: "bb", lane: "x", stage: "7", text: "Approve", kind: "decision", attorney: true }, { id: "bb", lane: "x", stage: "7", text: "Again" }],
    arrows: [{ id: "a", from: "BOX!", to: "bb" }] })!;
  const re = /^[a-z][a-z0-9_-]{0,23}$/;
  assert([...c.lanes, ...c.stages, ...c.boxes, ...c.arrows].every((x) => re.test(x.id)), JSON.stringify(c));
  assertEquals(c.lanes.map((l) => l.name), ["Paralegal", "Attorney", "Billing"]);
  assertEquals(new Set(c.lanes.map((l) => l.id)).size, 3, "ids are unique in each list");
  assertEquals(new Set(c.boxes.map((b) => b.id)).size, 3);
  assertEquals(c.boxes[0].lane, c.lanes[0].id, "a box keeps its lane when the lane's id was replaced");
  assertEquals(c.boxes[1].lane, "x", "a repeated id: what pointed at it points at the first");
  assertEquals([c.boxes[0].kind, c.boxes[1].kind, c.boxes[1].attorney, c.boxes[2].attorney], ["task", "decision", true, false]);
  assertEquals(c.arrows.map((a) => [a.from, a.to]), [[c.boxes[0].id, "bb"]]);
  assertEquals(c.made_by, "you");
});

Deno.test("normalize: boxes on a missing lane or stage, dangling, self and repeated arrows are dropped", () => {
  const c = normalizeSwimlane({ ...CHART, boxes: [...CHART.boxes, { id: "b9", lane: "gone", stage: "s1", text: "Lost" }, { id: "b8", lane: "l1", stage: "gone", text: "Lost too" }, { id: "b7", lane: "l1", stage: "s1", text: "   " }],
    arrows: [...CHART.arrows, { id: "a7", from: "b1", to: "b9" }, { id: "a8", from: "b2", to: "b2" }, { id: "a9", from: "b1", to: "b2", label: "again" }, { id: "a6", from: "nobody", to: "b1" }] })!;
  assertEquals(c.boxes.map((b) => b.id), ["b1", "b2", "b3", "b4"]);
  assertEquals(c.arrows.map((a) => a.id), ["a1", "a2", "a3"]);
});

Deno.test("normalize: hard ceilings while reading, the settings' limits when given, names and labels cut", () => {
  const many = { lanes: Array.from({ length: 40 }, (_, i) => ({ id: "l" + i, name: "Role " + i })), stages: Array.from({ length: 50 }, (_, i) => ({ id: "s" + i, name: "Stage " + i })),
    boxes: Array.from({ length: 250 }, (_, i) => ({ id: "b" + i, lane: "l" + (i % 10), stage: "s" + (i % 20), text: "Do " + i + " " + "w".repeat(400) })),
    arrows: Array.from({ length: 249 }, (_, i) => ({ id: "a" + i, from: "b" + i, to: "b" + (i + 1), label: "L".repeat(80) })) };
  const c = normalizeSwimlane(many)!;
  assertEquals([c.lanes.length, c.stages.length, c.boxes.length], [SWIM_CEILING.lanes, SWIM_CEILING.stages, SWIM_CEILING.boxes]);
  assert(c.boxes.every((b) => b.text.length <= SWIM_CEILING.box_chars) && c.arrows.every((a) => a.label.length <= 40));
  const lim = normalizeSwimlane(many, { lanes: 3, stages: 4, boxes: 5, arrows: 2, box_chars: 20 })!;
  assertEquals([lim.lanes.length, lim.stages.length, lim.boxes.length, lim.arrows.length], [3, 4, 5, 2]);
  assert(lim.boxes.every((b) => b.text.length <= 20 && ["l0", "l1", "l2"].includes(b.lane)));
  const long = normalizeSwimlane({ lanes: [{ id: "l1", name: "N".repeat(90) }], stages: [], boxes: [], arrows: [] })!;
  assertEquals(long.lanes[0].name.length, 60);
  assertEquals(normalizeSwimlane({ lanes: [{ id: "l1", name: "" }], stages: [{ id: "s1" }] })!.lanes[0].name, "Lane 1", "a lane with no name gets one");
});

Deno.test("normalize: no em dashes, no line breaks, no formatting marks; empty reads as null", () => {
  const c = normalizeSwimlane({ lanes: [{ id: "l1", name: "Intake — front desk" }], stages: [{ id: "s1", name: "Open – close" }], boxes: [{ id: "b1", lane: "l1", stage: "s1", text: "Call\nthe office — today" }], arrows: [] })!;
  assertEquals([c.lanes[0].name, c.stages[0].name, c.boxes[0].text], ["Intake, front desk", "Open, close", "Call the office, today"]);
  for (const x of [null, undefined, "chart", 7, [], {}, { lanes: [] }, { lanes: [{ id: "l1" }].slice(1), stages: [{ id: "s1", name: "A" }] }]) assertEquals(normalizeSwimlane(x), null, JSON.stringify(x));
});

Deno.test("the document: only a Workflow keeps a chart; a body without one stays without; eachText reaches its words", () => {
  const wf = wfBody({ swimlane: CHART });
  assertEquals(wf.swimlane, CHART as unknown as Swimlane);
  assert(!("swimlane" in wfBody()), "a workflow with no chart has no key");
  assertEquals(wfBody({ swimlane: null }).swimlane, null);
  for (const type of ["policy", "playbook", "checklist"]) assert(!("swimlane" in normalizeDoc({ schema: 2, type, title: "T", swimlane: CHART })), type + " drops it");
  // Step 134: an SOP keeps its chart (the save route decides whether the member may change it, by the switch sop_one_document)
  assert("swimlane" in normalizeDoc({ schema: 2, type: "sop", title: "T", swimlane: CHART }), "an SOP keeps it");
  // The scrub and names-to-roles reach the chart's words
  const up = eachText(wf, (t) => t.toUpperCase());
  assertEquals([up.swimlane!.lanes[0].name, up.swimlane!.stages[0].name, up.swimlane!.boxes[2].text, up.swimlane!.arrows[2].label], ["INTAKE SPECIALIST", "INQUIRY", "ACCEPT THE MATTER?", "YES"]);
  assert(docText(wf).includes("Run the conflict check"));
  const named = namesToRoles(normalizeDoc({ ...wf, swimlane: { ...CHART, boxes: [{ ...CHART.boxes[0], text: "Maria Lopez answers the inquiry" }, ...CHART.boxes.slice(1)] } }), [{ name: "Maria Lopez", role: "Intake specialist" }]);
  assertEquals([named.body.swimlane!.boxes[0].text, named.replaced], ["the Intake specialist answers the inquiry", ["Maria Lopez"]]);
  // The AI never reads the chart, and an AI edit keeps it
  assert(!("swimlane" in withoutMirrors(wf)), "what the AI reads has no chart");
  const ai = normalizeDoc({ ...withoutMirrors(wf), purpose: "New words" });
  assertEquals(carryPeople(wf, ai).swimlane, wf.swimlane, "carryPeople puts it back");
  assertEquals(aiEdited(wf, normalizeDoc({ ...withoutMirrors(wf), end_point: "The letter is signed." }), []).swimlane, wf.swimlane, "an AI edit of the document keeps the chart");
  assertEquals(carryPeople(wf, normalizeDoc({ ...wf, swimlane: null })).swimlane, null, "a chart the member removed stays removed");
});

// ---------- The picture and the table ----------
Deno.test("svg: a static picture with every text escaped", () => {
  const bad = normalizeSwimlane({ lanes: [{ id: "l1", name: "<script>alert(1)</script>" }], stages: [{ id: "s1", name: "A & B \"quoted\"" }],
    boxes: [{ id: "b1", lane: "l1", stage: "s1", text: "<img src=x onerror=alert(1)>", attorney: true, kind: "decision" }, { id: "b2", lane: "l1", stage: "s1", text: "It's done", kind: "end" }],
    arrows: [{ id: "a1", from: "b1", to: "b2", label: "</text><script>" }] })!;
  const svg = swimlaneSvg(bad);
  assert(svg.startsWith("<svg ") && svg.endsWith("</svg>"));
  assert(!svg.includes("<script") && !svg.includes("<img") && !svg.includes("</text><script"), svg);
  assert(svg.includes("&lt;script&gt;") && svg.includes("A &amp; B &quot;quoted&quot;") && svg.includes("It&#39;s done"));
  assert(!/\son[a-z]+=/i.test(svg.replaceAll("onerror=alert", "")), "no event handlers");
  const good = swimlaneSvg(normalizeSwimlane(CHART)!);
  assert(good.includes("#b45309") && good.includes("marker-end") && good.includes("Accept the matter?") && good.includes("rx=\"27\""), "attorney orange, arrows, decisions, rounded start and end");
});

Deno.test("table: one row per lane, a column per stage, attorney boxes say so", () => {
  const c = normalizeSwimlane({ ...CHART, boxes: [...CHART.boxes, { id: "b5", lane: "l1", stage: "s2", text: "Write the notes", kind: "task" }] })!;
  assertEquals(swimlaneTable(c), { head: ["Lane", "Inquiry", "Conflicts", "Engagement"], rows: [
    ["Intake specialist", "Answer the inquiry", "Run the conflict check; Write the notes", ""],
    ["Attorney", "", "Accept the matter? (attorney decides)", "Sign the engagement letter"]] });
});

Deno.test("exports: the chart block in the Workflow, the picture in HTML, the table in Markdown, attached pictures after it", () => {
  const wf = wfBody({ swimlane: CHART, section_images: { chart: [{ id: "11111111-2222-4333-8444-555555555555", caption: "Old chart" }] } });
  const bl = blocks(wf, META);
  const i = bl.findIndex((b) => b.title === "Swimlane chart");
  assert(i > 0 && bl[i].svg && bl[i].table && bl[i + 1].title === "Swimlane chart pictures" && bl[i + 2].title === "Stages", bl.map((b) => b.title).join(", "));
  const html = docToHtml(wf, META);
  assert(html.includes("<svg ") && html.includes("Swimlane chart pictures") && !html.includes("<td>Accept the matter? (attorney decides)</td>"), "HTML draws the picture instead of the table");
  const md = docToMarkdown(wf, META);
  assert(md.includes("| Lane | Inquiry | Conflicts | Engagement |") && md.includes("Accept the matter? (attorney decides)") && !md.includes("<svg"), md);
  // No chart: the attached pictures keep their old title; an empty chart adds nothing
  const old = blocks(wfBody({ section_images: { chart: [{ id: "11111111-2222-4333-8444-555555555555", caption: "Old chart" }] } }), META);
  assert(old.some((b) => b.title === "Swimlane chart" && b.images?.length) && !old.some((b) => b.svg));
  assert(!blocks(wfBody({ swimlane: { ...CHART, boxes: [], arrows: [] } }), META).some((b) => b.title.startsWith("Swimlane")));
});

// Step 126e (Stacey's third check: in the PDF the chart's words were too small to read). The print view (More options,
// PDF) and the Web page export are one HTML: printed, the chart has a sideways page of its own; on screen it keeps its size
Deno.test("exports: printed, the chart and its heading get a page of their own turned sideways; on screen the chart keeps its real size with a scroll bar", () => {
  const wf = wfBody({ swimlane: CHART });
  const html = docToHtml(wf, META);
  assert(html.includes('<section class="swimlane-page"><p class="h"><strong>Swimlane chart</strong></p>\n<div class="swimlane"><svg '), "the heading and the chart in one section");
  assertEquals(html.split(SWIM_HTML_CSS).length, 2, "the chart's rules, once");
  assert(html.indexOf(SWIM_HTML_CSS) < html.indexOf("</style>"), "in the page's style");
  // The sideways page, used only when printed
  assert(SWIM_HTML_CSS.includes("@page swimchart{size:landscape;"), SWIM_HTML_CSS);
  const print = SWIM_HTML_CSS.slice(SWIM_HTML_CSS.indexOf("@media print{"));
  assert(print.includes(".swimlane-page{page:swimchart;break-before:page;break-after:page;"), "the named page and the page breaks are print rules");
  assert(print.includes(".swimlane-page svg{width:100%;height:auto;max-height:"), "as wide as the page, in proportion, never taller than it");
  assert(print.includes("body{max-width:none}"), "the sideways page uses its whole width");
  // On screen (the Web page): the real size, a scroll bar when it is wide, never shrunk to fit
  const screen = SWIM_HTML_CSS.slice(0, SWIM_HTML_CSS.indexOf("@media print{"));
  assert(screen.includes(".swimlane{overflow-x:auto}") && !screen.includes("page:swimchart") && !screen.includes("width:100%"), screen);
  const tag = html.match(/<svg [^>]*>/)![0];
  assert(!tag.includes("max-width") && !tag.includes("style="), tag);
  const size = tag.match(/ width="(\d+)" height="(\d+)" viewBox="0 0 (\d+) (\d+)"/)!;
  assert(size && size[1] === size[3] && size[2] === size[4], "drawn at its real size: " + tag);
  // Every other part of the document is as it was: take the chart out and it is the Workflow without a chart
  const without = docToHtml(wfBody(), META);
  assertEquals(html.replace(SWIM_HTML_CSS, "").replace(/<section class="swimlane-page">[\s\S]*?<\/section>\n/, ""), without);
  // A document with no chart gets none of the chart's rules, so it prints as before
  for (const doc of [without, docToHtml(wfBody({ swimlane: { ...CHART, boxes: [], arrows: [] } }), META), docToHtml(normalizeDoc({ schema: 2, type: "sop", title: "Run a conflict check", steps: [{ text: "Search Clio." }] }), META)]) {
    assert(!doc.includes("swimchart") && !doc.includes("swimlane-page") && !doc.includes("@media print"), doc.slice(0, 200));
  }
  // Word and Markdown keep the table (the picture is for the HTML and the PDF)
  assert(docToMarkdown(wf, META).includes("| Lane | Inquiry | Conflicts | Engagement |"));
});

// ---------- Dela AI's answer and what it is told ----------
Deno.test("readSwimlaneAnswer: junk is refused, a good chart is cut to the limits and marked as Dela AI's", () => {
  for (const j of [null, "text", 5, {}, { reply: "Done" }, { chart: "x" }, { chart: { lanes: [] } }, { chart: { ...CHART, boxes: [] } }, { chart: { ...CHART, stages: [] } }]) assertEquals(readSwimlaneAnswer(j, null), null, JSON.stringify(j));
  const r = readSwimlaneAnswer({ reply: "I drew it — four boxes.", chart: { ...CHART, made_by: "you" } }, { lanes: 1, stages: 20, boxes: 80, arrows: 120, box_chars: 120 })!;
  assertEquals([r.reply, r.chart.made_by, r.chart.lanes.length, r.chart.boxes.map((b) => b.id)], ["I drew it, four boxes.", "dela", 1, ["b1", "b2"]]);
  assertEquals(readSwimlaneAnswer({ chart: CHART }, null)!.reply, "Dela AI drew the chart.");
});

Deno.test("the prompt: the workflow in words, roles only, and the chart with the request in change mode", () => {
  const wf = wfBody({ decisions: [{ if: "a conflict", then: "Stop.", attorney_decides: true, escalate_to: "Attorney" }] });
  const p = swimlanePrompt("create", wf, null, "", { lanes: 12, stages: 20, boxes: 80, arrows: 120, box_chars: 120 });
  for (const t of ["Intake to signed engagement", "Process owner (role): Attorney", "Starts when: An inquiry", "Finished when: A signed letter", "Roles: Intake specialist, Attorney",
    "1. Stage: Inquiry | Role: Intake specialist | Answer the inquiry.", "Handoff: A note in Clio | Attorney decides", "If a conflict: Stop. (attorney decides)", "at most 12 lanes"]) assert(p.includes(t), t + "\n" + p);
  const q = swimlanePrompt("change", wf, normalizeSwimlane(CHART), "Add a billing lane");
  assert(q.includes("\"id\":\"b3\"") && q.includes("Add a billing lane"));
  for (const t of ["lanes are roles", "stages are columns", "never invent client data", "names of people", "keep the id", "no em dashes", "\"attorney\": true"]) assert(SWIMLANE_SYSTEM.toLowerCase().includes(t.toLowerCase()), t);
  assert(!SWIMLANE_SYSTEM.includes("—"));
});

// Step 126e (Stacey's third check): Dela AI's first drawing gave lanes to two roles with no step (Paralegal and
// Outsourced freelancer). It is told to leave such a role out, and the first drawing loses any lane still empty.
Deno.test("empty lanes: Dela AI is told to give a lane only to a role with a step, and its first drawing loses an empty lane", () => {
  const wf = wfBody();
  assert(swimlanePrompt("create", wf, null, "").includes("one lane for each role that does at least one step (leave out a role with no step)"), "the create prompt");
  assert(!swimlanePrompt("change", wf, normalizeSwimlane(CHART), "Add a billing lane").includes("leave out a role with no step"), "a change does what the attorney asks");
  const drawn = normalizeSwimlane({ ...CHART, lanes: [CHART.lanes[0], { id: "l8", name: "Outsourced freelancer" }, CHART.lanes[1], { id: "l9", name: "Paralegal" }] })!;
  const copy = JSON.parse(JSON.stringify(drawn));
  const out = swimDropEmptyLanes(drawn);
  assertEquals(out.lanes, CHART.lanes, "the lanes with a box stay, in their order");
  assertEquals([out.stages, out.boxes, out.arrows, out.made_by], [drawn.stages, drawn.boxes, drawn.arrows, drawn.made_by], "nothing else changes");
  assertEquals(drawn, copy, "the chart given is not changed");
  // A chart with no box at all keeps every lane (nothing to go by)
  const bare = normalizeSwimlane({ lanes: CHART.lanes, stages: CHART.stages, boxes: [], arrows: [] })!;
  assertEquals(swimDropEmptyLanes(bare).lanes, CHART.lanes);
  // Every lane in use: the chart as it was
  assertEquals(swimDropEmptyLanes(normalizeSwimlane(CHART)!), normalizeSwimlane(CHART));
});

// ---------- Through the api ----------
const LAWFECTA = "sk-lawfecta" + "S".repeat(40); // rules-ok: a made-up test key
const OWN_KEY = "sk-proj-swimmer" + "w".repeat(40); // rules-ok: a made-up test key
const SWIM_MARK = "You draw the swimlane chart of a law firm workflow";
let swimAnswer = "";
let draftAnswer: Record<string, unknown> = {};
const sent: Array<{ user: string; key: string }> = [];
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://api.openai.com/v1/models")) return Response.json({ data: [{ id: "gpt-5.4-mini" }] });
  if (!url.endsWith("/chat/completions")) return new Response("{}", { status: 404 });
  const body = JSON.parse(String(init.body));
  const system = String(body.messages[0].content);
  const key = (new Headers(init.headers ?? {}).get("authorization") ?? "").replace("Bearer ", "");
  let text = JSON.stringify(body.response_format && system.includes("legal operations tool") ? { client_info: false, kinds: [] } : {});
  if (system.startsWith(SWIM_MARK)) { sent.push({ user: String(body.messages.at(-1).content), key }); text = swimAnswer; }
  else if (system.includes("document assistant inside Lawfecta, writing one")) text = JSON.stringify(draftAnswer);
  return Response.json({ model: body.model, choices: [{ message: { content: text } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
}) as typeof fetch;
const lockedIds = new Set<string>();
const deps: Deps = {
  rpc: (fn, args) => (fn === "dela_pb_locked" && lockedIds.has(String(args.p_pb)) ? Promise.resolve(true) : rpc(fn, args)),
  env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: "swimlane-test-secret-0123456789abcdef", BD_SHARED_SECRET: PASS_SECRET } as Record<string, string>)[k] ?? "", fetch: fakeFetch,
};
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() };
}
// A website sign-in pass, as DELA-Auth makes it, for the sign-in answer (POST /bootstrap)
const PASS_SECRET = "swimlane-pass-secret-0123456789abcdefghijklmn";
async function makePass(p: Record<string, unknown>) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { aud: "dela", sub: "", name: "Test", email: "t@test.invalid", jti: crypto.randomUUID(), iat: now, exp: now + 300, ...p };
  const body = b64url(new TextEncoder().encode(JSON.stringify(payload)));
  return body + "." + await hmacHex(PASS_SECRET, body);
}
// deno-lint-ignore no-explicit-any
const one = async (q: string, a: unknown[] = []): Promise<any> => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
// Member numbers: a block of this file's own (2_600_000_000 to 2_610_000_009), far from every other test file's, so two
// files on one database never make the same number. RUN from the clock keeps repeat runs on one database apart.
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `swim${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const credits = async (m: M) => Number((await one("select coalesce(sum(used + reserved), 0)::int n from quota_usage where feature_key = 'ai.runs' and person_id in ($1, dela_quota_subject($1, 'attorney', 'ai.runs'))", [m.id])).n);
const setTo = (key: string, v: unknown) => pool.query("update settings set value = $2::jsonb where key = $1", [key, JSON.stringify(v)]);
const SWITCHES = ["document_standard", "playbook_library", "ai_generation", "document_editor_v2", "help_center", "swimlane_editor", "client_details_allowed", "byok"];
const SETTINGS = ["ai.credits.swimlane_create", "ai.credits.swimlane_change", "swimlane.max_lanes", "swimlane.max_stages", "swimlane.max_boxes", "swimlane.max_arrows", "swimlane.box_chars", "verify.freelancer_linkedin"];
const AI_CHART = { ...CHART, lanes: [...CHART.lanes, { id: "l3", name: "Paralegal" }], boxes: [...CHART.boxes, { id: "b5", lane: "l3", stage: "s3", text: "File the signed letter", kind: "task", attorney: false }] };

let att: M, viewer: M, fl: M;
let org = "", WF = "", SOP = "";
// deno-lint-ignore no-explicit-any
let switchesWas: any[] = [], settingsWas: any[] = [];
const swim = (who: M, body: Record<string, unknown>) => call("POST", "/documents/swimlane", who.token, body);

Deno.test("api setup: an administrator, a reader, a freelancer, a Workflow and an SOP", async () => {
  switchesWas = (await pool.query("select key, state from feature_switches where key = any ($1)", [SWITCHES])).rows;
  settingsWas = (await pool.query("select key, value from settings where key = any ($1)", [SETTINGS])).rows;
  assertEquals(switchesWas.find((w) => w.key === "swimlane_editor")?.state, "off", "the switch ships off");
  await pool.query("update feature_switches set state = 'everyone' where key = any ($1)", [SWITCHES.filter((k) => !["swimlane_editor", "client_details_allowed", "byok"].includes(k))]);
  await pool.query("update feature_switches set state = 'off' where key = any ($1)", [["swimlane_editor", "client_details_allowed", "byok"]]);
  await setTo("verify.freelancer_linkedin", false);
  att = await member(1, "att_business", "Ada Owner"); viewer = await member(2, "att_free", "Vic Viewer"); fl = await member(3, "fl_plus", "Fran Free");
  await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Swim Legal\",\"practice_areas\":[\"Family law\"]}', '{}', 100)", [att.id]);
  await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [att.id, "S" + att.bd]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [att.id]);
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member') on conflict do nothing", [org, viewer.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'viewer', $3)", [org, viewer.id, att.id]);
  const firm = { size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] },
    roles: [{ name: "Attorney", kind: "attorney", person_id: att.id }, { name: "Intake specialist", kind: "staff" }, { name: "Paralegal", kind: "staff" }] };
  assertEquals((await call("POST", "/documents/firm", att.token, firm)).body.ok, true);
  draftAnswer = { document: { type: "workflow", title: "Intake to signed engagement", lifecycle: "INT", owner_role: "Attorney", process_owner_role: "Attorney", start_point: "An inquiry", end_point: "A signed letter",
    roles: ["Attorney", "Intake specialist", "Paralegal"], decisions: [{ if: "a conflict", then: "stop", attorney_decides: true }],
    steps: [{ stage: "Inquiry", text: "Answer the inquiry in Clio.", role: "Intake specialist", raci: { "Intake specialist": "R", Attorney: "A" }, handoff: "Lead in Clio", target_time: "1 hour" },
      { stage: "Conflicts", text: "Run the conflict check.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, handoff: "Notes", target_time: "1 day" },
      { stage: "Fee", text: "Approve the fee for the engagement letter.", role: "Attorney", raci: { Attorney: "R,A" }, attorney_decides: true, handoff: "Note", target_time: "1 day" }],
    kpis: [{ name: "Lead response time", measures: "Hours", kind: "leading", source: "Clio lead report", owner_role: "Attorney", baseline: "measure for 30 days first", target: "2 hours", rhythm: "weekly" },
      { name: "Consult to signed", measures: "Percent", kind: "lagging", source: "Clio matters report", owner_role: "Attorney", baseline: "40%", target: "55%", rhythm: "weekly" },
      { name: "Days to signed letter", measures: "Days", kind: "lagging", source: "Clio matter dates", owner_role: "Attorney", baseline: "9", target: "5", rhythm: "weekly" }] }, questions: [], notices: [] };
  const answers = { name: "Intake to signed engagement", trigger: "x", done: "y", roles: ["Attorney"], systems: ["Clio"], timing: "1 week", attorney_steps: "The fee", problems: "none" };
  const w = (await call("POST", "/documents/draft", att.token, { org_id: org, type: "workflow", request_id: "sw-w-" + RUN, answers })).body;
  assertEquals(w.ok, true, JSON.stringify(w).slice(0, 300));
  WF = w.id;
  draftAnswer = { document: { type: "sop", title: "Run a conflict check", lifecycle: "INT", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Check conflicts.", scope: "Every matter.",
    trigger: "A new inquiry.", before_you_start: ["Access to Clio"], timing: "Within 1 business day.", quality_check: ["Noted in Clio"], done_when: "Recorded.", saved_in: "Clio",
    steps: [{ text: "Search Clio for the names.", role: "Paralegal", raci: { Paralegal: "R,A" }, menu_path: "Clio > Matters" }] }, questions: [], notices: [] };
  const s = (await call("POST", "/documents/draft", att.token, { org_id: org, type: "sop", request_id: "sw-s-" + RUN, answers: { ...answers, name: "Run a conflict check" } })).body;
  assertEquals(s.ok, true, JSON.stringify(s).slice(0, 300));
  SOP = s.id;
});

Deno.test("api: the switch is off, so nothing runs and the info says so", async () => {
  const info = (await call("GET", "/documents/swimlane/info", att.token)).body;
  assertEquals([info.ok, info.on], [true, false]);
  assertEquals((await swim(att, { id: WF, mode: "create" })).body.reason, "swimlane_off");
  assertEquals(sent.length, 0);
});

Deno.test("api: info gives the costs and limits from the settings", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = 'swimlane_editor'");
  let info = (await call("GET", "/documents/swimlane/info", att.token)).body;
  assertEquals(info, { ok: true, on: true, credits: { create: 2, change: 1 }, limits: { lanes: 12, stages: 20, boxes: 80, arrows: 120, box_chars: 120 }, own_key: false });
  await setTo("ai.credits.swimlane_create", 5); await setTo("swimlane.max_lanes", 4);
  info = (await call("GET", "/documents/swimlane/info", att.token)).body;
  assertEquals([info.credits.create, info.limits.lanes], [5, 4], "a changed setting is followed on the next request");
  await setTo("ai.credits.swimlane_create", 2); await setTo("swimlane.max_lanes", 12);
  // A freelancer with no agency is not a client of the Library
  assertEquals((await call("GET", "/documents/swimlane/info", fl.token)).status, 403);
});

// 0392: while the switch is at "staff" (the Lawfecta Team), the listed test accounts get the editor too, as the tool
// picker does (step 122d), so Stacey can check the chart as the test attorney. An ordinary member does not.
Deno.test("api: at \"staff\" the editor, its switch on the page and its Help Center guide reach the listed test accounts only", async () => {
  await pool.query("update feature_switches set state = 'staff' where key = 'swimlane_editor'");
  await pool.query("insert into test_accounts (bd_member_id, note) values ($1, 'swimlane test')", [att.bd]);
  try {
    const info = (await call("GET", "/documents/swimlane/info", att.token)).body;
    assertEquals([info.ok, info.on], [true, true], JSON.stringify(info));
    const me = (await call("GET", "/me", att.token)).body.me;
    assertEquals(me.switches.swimlane_editor, true, "the page shows the editor to a test account");
    // Fix (Stacey's check of 2026-12-14): the page reads its switches from the sign-in answer, not from /me, so the
    // sign-in answer must carry the same rule, or the test attorney sees the old picture-only section
    const boot = (await call("POST", "/bootstrap", "", { pass: await makePass({ uid: att.bd, email: `swim${att.bd}@test.invalid`, name: "Ada Owner" }), side: "attorney" })).body;
    assertEquals(boot.route, "here", JSON.stringify(boot).slice(0, 200));
    assertEquals(boot.me?.switches?.swimlane_editor, true, "the sign-in answer shows the editor to a test account");
    swimAnswer = JSON.stringify({ reply: "I added a lane.", chart: AI_CHART });
    const r = (await swim(att, { id: WF, mode: "change", chart: CHART, message: "Add a lane for the test account check" })).body;
    assertEquals([r.ok, r.chart?.lanes?.length], [true, 3], JSON.stringify(r).slice(0, 300));
    const guide = (await call("GET", "/help/article?slug=swimlane-chart", att.token)).body;
    assertEquals([guide.ok, guide.article?.slug], [true, "swimlane-chart"], JSON.stringify(guide).slice(0, 200));
    // An ordinary member of the same firm: not listed, not on the Team
    const vInfo = (await call("GET", "/documents/swimlane/info", viewer.token)).body;
    assertEquals([vInfo.ok, vInfo.on], [true, false]);
    assertEquals((await swim(viewer, { id: WF, mode: "create" })).body.reason, "swimlane_off");
    assert((await call("GET", "/me", viewer.token)).body.me.switches.swimlane_editor !== true);
    const vBoot = (await call("POST", "/bootstrap", "", { pass: await makePass({ uid: viewer.bd, email: `swim${viewer.bd}@test.invalid`, name: "Vic Viewer" }), side: "attorney" })).body;
    assertEquals(vBoot.route, "here");
    assert(vBoot.me?.switches?.swimlane_editor !== true, "not for an ordinary member at sign-in either");
    const vGuide = (await call("GET", "/help/article?slug=swimlane-chart", viewer.token)).body;
    assertEquals([vGuide.ok, vGuide.reason], [false, "not_found"], "the guide stays hidden");
    // Off reaches nobody, the test accounts included
    await pool.query("update feature_switches set state = 'off' where key = 'swimlane_editor'");
    assertEquals((await call("GET", "/documents/swimlane/info", att.token)).body.on, false);
    assert((await call("GET", "/me", att.token)).body.me.switches.swimlane_editor !== true);
  } finally {
    await pool.query("delete from test_accounts where note = 'swimlane test'");
    await pool.query("update feature_switches set state = 'everyone' where key = 'swimlane_editor'");
  }
});

Deno.test("api: refusals, each before Dela AI is asked", async () => {
  const before = sent.length;
  assertEquals((await swim(att, { id: SOP, mode: "create" })).body.reason, "not_a_workflow");
  assertEquals((await swim(att, { id: crypto.randomUUID(), mode: "create" })).body.reason, "not_found");
  assertEquals((await swim(viewer, { id: WF, mode: "create" })).body.reason, "not_allowed", "a reader changes nothing");
  assertEquals((await swim(att, { id: WF, mode: "draw" })).status, 400);
  lockedIds.add(WF);
  assertEquals((await swim(att, { id: WF, mode: "create" })).body.reason, "document_read_only");
  lockedIds.delete(WF);
  assertEquals((await swim(att, { id: WF, mode: "change", chart: CHART, message: "   " })).body.reason, "message_needed");
  assertEquals((await swim(att, { id: WF, mode: "change", message: "Add a lane" })).body.reason, "no_chart");
  assertEquals((await swim(att, { id: WF, mode: "change", chart: { lanes: [] }, message: "Add a lane" })).body.reason, "no_chart");
  assertEquals((await swim(att, { id: WF, mode: "create", doc: { type: "workflow", title: "", steps: [] } })).body.reason, "nothing_to_draw");
  const ci = (await swim(att, { id: WF, mode: "change", chart: CHART, message: "Add a box: call the client, SSN 123-45-6789" })).body;
  assertEquals([ci.ok, ci.reason], [false, "looks_like_client_info"], JSON.stringify(ci));
  assert(Array.isArray(ci.kinds) && ci.kinds.length > 0);
  const inChart = (await swim(att, { id: WF, mode: "change", chart: { ...CHART, boxes: [{ ...CHART.boxes[0], text: "SSN 123-45-6789" }, ...CHART.boxes.slice(1)] }, message: "Tidy it" })).body;
  assertEquals(inChart.reason, "looks_like_client_info", "the chart's own words are checked too");
  assertEquals(sent.length, before, "Dela AI was never asked");
});

// Fix (AI review of step 126, security 1 and privacy 1): the check read only the request, the steps and the chart, while
// Dela AI was also sent the title, the start and end, the process owner, the roles, each step's role and the decisions
Deno.test("api: every field sent to Dela AI is checked for sensitive data, not only the steps and the chart", async () => {
  const before = sent.length, c0 = await credits(att);
  const ssn = "SSN 123-45-6789";
  const base = { type: "workflow", title: "Intake", start_point: "An inquiry", end_point: "A signed letter", process_owner_role: "Attorney", roles: ["Attorney", "Paralegal"],
    steps: [{ stage: "Inquiry", text: "Answer the inquiry.", role: "Paralegal" }] };
  const cases: Array<[string, Record<string, unknown>]> = [
    ["the title", { title: "Intake for " + ssn }], ["Starts when", { start_point: "A call from " + ssn }], ["Finished when", { end_point: "Filed under " + ssn }],
    ["the process owner", { process_owner_role: ssn }], ["the roles", { roles: ["Attorney", ssn] }], ["a step's role", { steps: [{ stage: "Inquiry", text: "Answer the inquiry.", role: ssn }] }],
    ["a decision point", { decisions: [{ if: "the caller gives " + ssn, then: "Stop.", escalate_to: "Attorney" }] }],
    ["a decision's escalation", { decisions: [{ if: "a conflict", then: "Stop.", escalate_to: ssn }] }],
  ];
  for (const [what, extra] of cases) for (const mode of ["create", "change"]) {
    const r = (await swim(att, { id: WF, mode, doc: { ...base, ...extra }, ...(mode === "change" ? { chart: CHART, message: "Tidy it" } : {}) })).body;
    assertEquals([r.ok, r.reason], [false, "looks_like_client_info"], what + " (" + mode + "): " + JSON.stringify(r).slice(0, 200));
  }
  // A lane name short enough to look like a placeholder inside the chart's JSON is checked as words
  const lane = (await swim(att, { id: WF, mode: "change", chart: { ...CHART, lanes: [{ id: "l1", name: "123-45-6789" }, CHART.lanes[1]] }, message: "Tidy it" })).body;
  assertEquals(lane.reason, "looks_like_client_info");
  assertEquals(sent.length, before, "Dela AI was never asked");
  assertEquals(await credits(att) - c0, 0, "nothing was charged");
});

Deno.test("api: create draws within the settings, charges the setting, never saves", async () => {
  const v0 = (await call("GET", "/playbooks/get?id=" + WF, att.token)).body.playbook.version;
  await setTo("swimlane.max_lanes", 2); await setTo("swimlane.box_chars", 12);
  swimAnswer = JSON.stringify({ reply: "I drew three stages — and two lanes.", chart: AI_CHART });
  const c0 = await credits(att);
  const r = (await swim(att, { id: WF, mode: "create" })).body;
  assertEquals([r.ok, r.source, r.credits, r.reply], [true, "lawfecta", 2, "I drew three stages, and two lanes."], JSON.stringify(r).slice(0, 300));
  assertEquals([r.chart.lanes.length, r.chart.made_by], [2, "dela"]);
  assert(r.chart.boxes.every((b: { text: string; lane: string }) => b.text.length <= 12 && b.lane !== "l3"), "cut to the settings");
  assertEquals(await credits(att) - c0, 2, "ai.credits.swimlane_create");
  const p = sent.at(-1)!.user;
  assert(p.includes("Stage: Conflicts | Role: Paralegal | Run the conflict check.") && p.includes("at most 2 lanes") && !p.includes("Ada Owner"), p);
  assertEquals((await call("GET", "/playbooks/get?id=" + WF, att.token)).body.playbook.version, v0, "nothing was saved");
  await setTo("swimlane.max_lanes", 12); await setTo("swimlane.box_chars", 120);
  // The working document the page holds is what Dela AI reads
  swimAnswer = JSON.stringify({ reply: "Done.", chart: CHART });
  const w = (await swim(att, { id: WF, mode: "create", doc: { type: "sop", title: "Unsaved title", steps: [{ stage: "Brand new stage", text: "Do the new thing.", role: "Paralegal" }] } })).body;
  assertEquals(w.ok, true);
  assert(sent.at(-1)!.user.includes("Brand new stage") && sent.at(-1)!.user.includes("Unsaved title"));
});

// Step 126e (Stacey's third check): two empty lanes in Dela AI's first drawing. "✦ Draw it with Dela AI" (create) loses
// them; a lane asked for in the chat (change) stays, even with no box yet, and so does every lane a person made.
Deno.test("api: Dela AI's first drawing has no empty lane; a lane asked for in the chat stays", async () => {
  // AI review 109 (tests 4): the switch is put back as it was, even when an assertion fails
  const was = (await one("select state from feature_switches where key = 'swimlane_editor'")).state;
  await pool.query("update feature_switches set state = 'everyone' where key = 'swimlane_editor'");
  try {
    const lanes = [CHART.lanes[0], { id: "l8", name: "Outsourced freelancer" }, CHART.lanes[1], { id: "l9", name: "Paralegal" }];
    swimAnswer = JSON.stringify({ reply: "I drew it.", chart: { ...CHART, lanes } });
    const r = (await swim(att, { id: WF, mode: "create" })).body;
    assertEquals(r.ok, true, JSON.stringify(r).slice(0, 300));
    assertEquals(r.chart.lanes.map((l: { name: string }) => l.name), ["Intake specialist", "Attorney"], "no lane without a box");
    assertEquals([r.chart.made_by, r.chart.boxes.length, r.chart.arrows.length, r.chart.stages.length], ["dela", 4, 3, 3]);
    // The chat: "Add a lane for billing" gives an empty lane, and it stays
    swimAnswer = JSON.stringify({ reply: "I added a Billing lane.", chart: { ...CHART, lanes: [...CHART.lanes, { id: "l3", name: "Billing" }] } });
    const c = (await swim(att, { id: WF, mode: "change", chart: CHART, message: "Add a lane for billing" })).body;
    assertEquals(c.ok, true, JSON.stringify(c).slice(0, 300));
    assertEquals(c.chart.lanes.map((l: { name: string }) => l.name), ["Intake specialist", "Attorney", "Billing"], "the lane the attorney asked for stays");
  } finally {
    await pool.query("update feature_switches set state = $1 where key = 'swimlane_editor'", [was]);
  }
});

Deno.test("api: change sends the chart and the request; the firm's people become roles", async () => {
  swimAnswer = JSON.stringify({ reply: "I added a lane for Ada Owner.", chart: { ...AI_CHART, lanes: [...AI_CHART.lanes.slice(0, 2), { id: "l3", name: "Ada Owner" }] } });
  const c0 = await credits(att);
  const r = (await swim(att, { id: WF, mode: "change", chart: CHART, message: "Add a lane for the paralegal who files the letter" })).body;
  assertEquals([r.ok, r.credits, await credits(att) - c0], [true, 1, 1], JSON.stringify(r).slice(0, 300));
  assertEquals(r.chart.lanes[2].name, "the Attorney", "a person's name becomes their role");
  const p = sent.at(-1)!.user;
  assert(p.includes("\"id\":\"b3\"") && p.includes("Add a lane for the paralegal who files the letter"), p);
});

Deno.test("api: an answer Dela AI could not use is not charged", async () => {
  const c0 = await credits(att);
  for (const junk of ["Here is your chart, I hope it helps.", JSON.stringify({ reply: "x", chart: { lanes: [] } }), JSON.stringify({ reply: "x", chart: { ...CHART, boxes: [] } })]) {
    swimAnswer = junk;
    const r = (await swim(att, { id: WF, mode: "change", chart: CHART, message: "Move the fee box" })).body;
    assertEquals([r.ok, r.reason], [false, "ai_failed"], JSON.stringify(r));
  }
  assertEquals(await credits(att) - c0, 0, "nothing was charged");
  // A cost of 0 in Settings is followed (0 is a real value)
  await setTo("ai.credits.swimlane_change", 0);
  swimAnswer = JSON.stringify({ reply: "Done.", chart: CHART });
  const z = (await swim(att, { id: WF, mode: "change", chart: CHART, message: "Free change" })).body;
  assertEquals([z.ok, z.credits, await credits(att) - c0], [true, 0, 0]);
  await setTo("ai.credits.swimlane_change", 1);
});

Deno.test("api: \"Try again\" after an answer Dela AI could not use, with the very same request, draws the chart and charges once", async () => {
  const req = { id: WF, mode: "change", chart: CHART, message: "Put the conflict check before the inquiry" };
  const c0 = await credits(att), n0 = sent.length;
  swimAnswer = "Sorry, I could not draw that.";
  const bad = (await swim(att, req)).body;
  assertEquals([bad.ok, bad.reason, await credits(att) - c0], [false, "ai_failed", 0], JSON.stringify(bad));
  swimAnswer = JSON.stringify({ reply: "I moved it.", chart: CHART });
  const good = (await swim(att, req)).body;
  assertEquals([good.ok, good.credits, good.chart?.boxes?.length], [true, 1, 4], "the second try is a fresh try, not the first failure again: " + JSON.stringify(good).slice(0, 200));
  assertEquals(await credits(att) - c0, 1, "charged once, for the answer that was used");
  assertEquals(sent.length - n0, 2, "Dela AI was asked again");
});

Deno.test("api: two identical requests at the same moment (two tabs) charge the setting once", async () => {
  swimAnswer = JSON.stringify({ reply: "Drawn.", chart: CHART });
  const c0 = await credits(att);
  const req = { id: WF, mode: "create", message: "Two tabs at once" };
  const [a, b] = await Promise.all([swim(att, req), swim(att, req)]);
  assert(a.body.ok && b.body.ok, JSON.stringify([a.body, b.body]).slice(0, 300));
  assertEquals(await credits(att) - c0, 2, "ai.credits.swimlane_create, once");
});

Deno.test("api: on the member's own key nothing is counted and Lawfecta's key is not used", async () => {
  try {
    await pool.query("update feature_switches set state = 'everyone' where key = 'byok'");
    const k = (await call("POST", "/ai/key", att.token, { provider: "openai", key: OWN_KEY, request_id: crypto.randomUUID() })).body;
    assertEquals(k.ok, true, JSON.stringify(k));
    assertEquals((await call("GET", "/documents/swimlane/info", att.token)).body.own_key, true);
    swimAnswer = JSON.stringify({ reply: "Drawn.", chart: CHART });
    const c0 = await credits(att);
    const r = (await swim(att, { id: WF, mode: "create" })).body;
    assertEquals([r.ok, r.source, r.credits, await credits(att) - c0], [true, "own", 0, 0], JSON.stringify(r).slice(0, 200));
    assertEquals(sent.at(-1)!.key, OWN_KEY);
  } finally {
    await call("POST", "/ai/key/remove", att.token, {});
    await pool.query("update ai_prefs set mode = 'lawfecta' where person_id = $1", [att.id]);
    await pool.query("update feature_switches set state = 'off' where key = 'byok'");
  }
});

Deno.test("api: the chart survives a save, shows in the HTML, Word and Markdown exports, and is kept within the ceilings", async () => {
  const cur = (await call("GET", "/playbooks/get?id=" + WF, att.token)).body;
  const sv = (await call("POST", "/playbooks/save", att.token, { id: WF, base_version: cur.playbook.version, body: { ...cur.body, swimlane: { ...CHART, made_by: "dela" } } })).body;
  assertEquals(sv.ok, true, JSON.stringify(sv).slice(0, 300));
  let now = (await call("GET", "/playbooks/get?id=" + WF, att.token)).body;
  assertEquals(now.body.swimlane, { ...CHART, made_by: "dela" });
  assert(now.changes.some((c: { what: string }) => c.what.includes("Swimlane chart")), JSON.stringify(now.changes).slice(0, 400));
  // The page sends the whole document, chart included, when another part changes
  const sv2 = (await call("POST", "/playbooks/save", att.token, { id: WF, base_version: now.playbook.version, body: { ...now.body, end_point: "The letter is signed." } })).body;
  assertEquals(sv2.ok, true, JSON.stringify(sv2).slice(0, 300));
  now = (await call("GET", "/playbooks/get?id=" + WF, att.token)).body;
  assertEquals(now.body.swimlane?.boxes?.length, 4, "a later save of other parts keeps the chart");
  const html = (await call("POST", "/playbooks/export", att.token, { id: WF, format: "html" })).body;
  assertEquals(html.ok, true, JSON.stringify(html).slice(0, 300));
  assert(html.text.includes("<svg ") && html.text.includes("Accept the matter?"), "the HTML export draws the chart");
  const md = (await call("POST", "/playbooks/export", att.token, { id: WF, format: "md" })).body;
  assert(md.text.includes("**Swimlane chart**") && md.text.includes("| Lane | Inquiry | Conflicts | Engagement |"), md.text.slice(0, 600));
  const docx = (await call("POST", "/playbooks/export", att.token, { id: WF, format: "docx" })).body;
  assertEquals(docx.ok, true);
  const xml = strFromU8(unzipSync(Uint8Array.from(atob(docx.b64), (c) => c.charCodeAt(0)))["word/document.xml"]);
  assert(xml.includes("Swimlane chart") && xml.includes("Accept the matter? (attorney decides)") && !xml.includes("<svg"), "Word lists the chart as a table");
  // The sensitive data scrub of a save reaches the chart's words too
  const sv3 = (await call("POST", "/playbooks/save", att.token, { id: WF, base_version: now.playbook.version, confirm_no_client_info: true,
    body: { ...now.body, swimlane: { ...CHART, boxes: [{ ...CHART.boxes[0], text: "Login password: hunter2xyz" }, ...CHART.boxes.slice(1)] } } })).body;
  if (sv3.ok) {
    const after = (await call("GET", "/playbooks/get?id=" + WF, att.token)).body.body.swimlane;
    assert(!JSON.stringify(after).includes("hunter2xyz"), "a password typed in a box is not kept: " + JSON.stringify(after.boxes[0]));
  } else assert(["sensitive_data", "looks_like_client_info"].includes(sv3.reason), JSON.stringify(sv3));
});

const getWf = async () => (await call("GET", "/playbooks/get?id=" + WF, att.token)).body;
const saveWf = (body: unknown, base: number) => call("POST", "/playbooks/save", att.token, { id: WF, base_version: base, body }).then((r) => r.body);
const workWf = (body: unknown, base: number) => call("POST", "/playbooks/working", att.token, { id: WF, base_version: base, body }).then((r) => r.body);

// Fix (AI review of step 126, payments 1): the settings were only kept by the page; a save took any chart up to the hard
// ceilings, and a chat change cut a chart over the settings without a word
Deno.test("api: a chart over the swimlane settings is refused on save, on the working copy and in a chat change, never cut", async () => {
  try {
    let now = await getWf();
    const v = now.playbook.version;
    await setTo("swimlane.max_lanes", 2);
    const sv = await saveWf({ ...now.body, swimlane: AI_CHART }, v);
    assertEquals([sv.ok, sv.reason, sv.limit, sv.most], [false, "swimlane_too_big", "lanes", 2], JSON.stringify(sv).slice(0, 300));
    const wk = await workWf({ ...now.body, swimlane: AI_CHART }, v);
    assertEquals([wk.ok, wk.reason, wk.limit], [false, "swimlane_too_big", "lanes"], JSON.stringify(wk).slice(0, 300));
    now = await getWf();
    assertEquals([now.playbook.version, now.body.swimlane.lanes.length, now.working?.body?.swimlane?.lanes?.length ?? 0 <= 2], [v, 2, true], "nothing over the limit was kept");
    const n0 = sent.length, c0 = await credits(att);
    swimAnswer = JSON.stringify({ reply: "Done.", chart: CHART });
    const ch = (await swim(att, { id: WF, mode: "change", chart: AI_CHART, message: "Rename the paralegal lane" })).body;
    assertEquals([ch.ok, ch.reason, ch.limit, ch.most], [false, "swimlane_too_big", "lanes", 2], "a chat change refuses it instead of cutting the third lane: " + JSON.stringify(ch).slice(0, 200));
    assertEquals([sent.length - n0, await credits(att) - c0], [0, 0], "Dela AI was not asked and nothing was charged");
    await setTo("swimlane.max_lanes", 12);
    // Each of the other settings
    const fresh = { ...CHART, boxes: CHART.boxes.map((b) => ({ ...b, text: b.text + " now" })) };
    for (const [key, val, limit] of [["swimlane.max_stages", 2, "stages"], ["swimlane.max_boxes", 3, "boxes"], ["swimlane.max_arrows", 2, "arrows"], ["swimlane.box_chars", 12, "box_chars"]] as const) {
      await setTo(key, val);
      const r = await saveWf({ ...now.body, swimlane: fresh }, v);
      assertEquals([r.ok, r.reason, r.limit, r.most], [false, "swimlane_too_big", limit, val], key + ": " + JSON.stringify(r).slice(0, 200));
      const c = (await swim(att, { id: WF, mode: "change", chart: fresh, message: "Tidy it" })).body;
      assertEquals([c.reason, c.limit], ["swimlane_too_big", limit], key + " in a chat change");
      await setTo(key, ({ "swimlane.max_stages": 20, "swimlane.max_boxes": 80, "swimlane.max_arrows": 120, "swimlane.box_chars": 120 } as Record<string, number>)[key]);
    }
    assertEquals(sent.length - n0, 0);
    // Within the settings it saves; a chart already saved that a lowered setting now goes over does not block saving the rest
    const ok = await saveWf({ ...now.body, swimlane: fresh }, v);
    assertEquals(ok.ok, true, JSON.stringify(ok).slice(0, 300));
    now = await getWf();
    await setTo("swimlane.max_lanes", 1);
    const rest = await saveWf({ ...now.body, end_point: "The letter is signed and filed." }, now.playbook.version);
    assertEquals(rest.ok, true, "the unchanged chart is not a change: " + JSON.stringify(rest).slice(0, 300));
    assertEquals((await getWf()).body.swimlane.lanes.length, 2);
  } finally {
    for (const [key, val] of [["swimlane.max_lanes", 12], ["swimlane.max_stages", 20], ["swimlane.max_boxes", 80], ["swimlane.max_arrows", 120], ["swimlane.box_chars", 120]] as const) await setTo(key, val);
  }
});

// Fix (AI review of step 126, security 2): a save kept a chart whether or not the swimlane_editor switch reached the person
Deno.test("api: with the switch off for the person saving, a save keeps the chart the document had and stores no new one", async () => {
  let now = await getWf();
  const had = now.body.swimlane;
  assert(had?.boxes?.length, "a chart is saved");
  await pool.query("update feature_switches set state = 'off' where key = 'swimlane_editor'");
  try {
    const sv = await saveWf({ ...now.body, swimlane: { ...CHART, made_by: "you" }, purpose: "Saved with the switch off." }, now.playbook.version);
    assertEquals(sv.ok, true, JSON.stringify(sv).slice(0, 300));
    now = await getWf();
    assertEquals([now.body.swimlane, now.body.purpose], [had, "Saved with the switch off."], "a changed chart is not stored; the rest is");
    const wk = await workWf({ ...now.body, swimlane: AI_CHART }, now.playbook.version);
    assertEquals([wk.ok, wk.cleared], [true, true], "the working copy holds nothing new: " + JSON.stringify(wk).slice(0, 200));
    const gone = await saveWf({ ...now.body, swimlane: null, end_point: "Signed." }, now.playbook.version);
    assertEquals(gone.ok, true);
    now = await getWf();
    assertEquals([now.body.swimlane, now.body.end_point], [had, "Signed."], "nor is a removal");
    // The page sends the chart as it was when another part changes: it stays
    const same = await saveWf({ ...now.body, purpose: "Saved again with the switch off." }, now.playbook.version);
    assertEquals(same.ok, true);
    now = await getWf();
    assertEquals([now.body.swimlane, now.body.purpose], [had, "Saved again with the switch off."]);
  } finally {
    await pool.query("update feature_switches set state = 'everyone' where key = 'swimlane_editor'");
  }
});

// Fix (AI review of step 126, tests 3 and privacy 2): a body with no "swimlane" key (an older page, a rollback) wiped the chart
Deno.test("api: a save with no swimlane key keeps the chart; swimlane null removes it", async () => {
  let now = await getWf();
  const had = now.body.swimlane;
  assert(had?.boxes?.length);
  const { swimlane: _gone, ...noKey } = now.body;
  const sv = await saveWf({ ...noKey, end_point: "Saved from an older page." }, now.playbook.version);
  assertEquals(sv.ok, true, JSON.stringify(sv).slice(0, 300));
  now = await getWf();
  assertEquals([now.body.swimlane, now.body.end_point], [had, "Saved from an older page."], "the chart is kept");
  const { swimlane: _g2, ...noKey2 } = now.body;
  const wk = await workWf(noKey2, now.playbook.version);
  assertEquals([wk.ok, wk.cleared], [true, true], "a working copy without the key says what the saved version says");
  const del = await saveWf({ ...now.body, swimlane: null }, now.playbook.version);
  assertEquals(del.ok, true);
  now = await getWf();
  assertEquals(now.body.swimlane ?? null, null, "null removes the chart (the page's Delete)");
  assert(now.changes.some((c: { what: string }) => c.what.includes("Swimlane chart")), "the change list says so");
  // Put it back for what follows
  assertEquals((await saveWf({ ...now.body, swimlane: had }, now.playbook.version)).ok, true);
});

// Tests review 7: a freelancer who runs an agency is a client of their agency's Library (client(ctx)); this pins down
// what the chart routes do for them today
Deno.test("api: a freelancer who runs an agency, on a Workflow in the agency's own Library", async () => {
  const hiring = (await one("select state from feature_switches where key = 'agency_hiring'")).state;
  await pool.query("update feature_switches set state = 'everyone' where key = 'agency_hiring'");
  try {
    const ag = await member(4, "fl_business", "Agnes Agency");
    const agency = (await one("insert into organizations (kind, name, owner_person_id) values ('agency', 'Swimlane Agency LLC', $1) returning id", [ag.id])).id;
    const fs = (await one("select dela_doc_firm_save_side($1, 'freelancer', $2::jsonb) r", [ag.id, JSON.stringify({ size: "solo", practice_areas: ["Marketing"], jurisdictions: "Texas", roles: [{ name: "Owner", kind: "staff" }, { name: "Writer", kind: "staff" }], systems: {} })])).r;
    assertEquals(fs.ok, true, JSON.stringify(fs));
    draftAnswer = { document: { type: "workflow", title: "Client project delivery", lifecycle: "OPS", owner_role: "Owner", process_owner_role: "Owner", start_point: "A signed order", end_point: "Delivered",
      roles: ["Owner", "Writer"], steps: [{ stage: "Brief", text: "Read the brief.", role: "Writer", raci: { Writer: "R", Owner: "A" } }, { stage: "Deliver", text: "Send the work.", role: "Owner", raci: { Owner: "R,A" } }] }, questions: [], notices: [] };
    const d = (await call("POST", "/documents/draft", ag.token, { org_id: agency, type: "workflow", request_id: "sw-ag-" + RUN, answers: { name: "Client project delivery", trigger: "x", done: "y", roles: ["Owner"], systems: [], timing: "1 week", attorney_steps: "none", problems: "none" } })).body;
    assertEquals(d.ok, true, JSON.stringify(d).slice(0, 300));
    const fl0 = Number((await one("select coalesce(sum(used + reserved), 0)::int n from quota_usage where feature_key = 'ai.runs' and person_id in ($1, dela_quota_subject($1, 'freelancer', 'ai.runs'))", [ag.id])).n);
    const info = await call("GET", "/documents/swimlane/info", ag.token);
    assertEquals([info.status, info.body.ok, info.body.on], [200, true, true], "the agency owner is a client of its Library: " + JSON.stringify(info.body).slice(0, 200));
    swimAnswer = JSON.stringify({ reply: "Drawn.", chart: { ...CHART, lanes: [{ id: "l1", name: "Writer" }, { id: "l2", name: "Owner" }] } });
    const r = (await swim(ag, { id: d.id, mode: "create" })).body;
    assertEquals([r.ok, r.source, r.credits], [true, "lawfecta", 2], JSON.stringify(r).slice(0, 300));
    const fl1 = Number((await one("select coalesce(sum(used + reserved), 0)::int n from quota_usage where feature_key = 'ai.runs' and person_id in ($1, dela_quota_subject($1, 'freelancer', 'ai.runs'))", [ag.id])).n);
    assertEquals(fl1 - fl0, 2, "the Dela AI actions of the freelancer side (the agency's own plan)");
    // A freelancer outside the agency is refused, as before
    assertEquals((await swim(fl, { id: d.id, mode: "create" })).status, 403);
  } finally {
    await pool.query("update organizations set kind = 'firm', status = 'closed' where kind = 'agency' and name = 'Swimlane Agency LLC'");
    await pool.query("update feature_switches set state = $1 where key = 'agency_hiring'", [hiring]);
  }
});

Deno.test("teardown", async () => {
  for (const w of switchesWas) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  for (const s of settingsWas) await setTo(s.key, s.value);
  await pool.end();
});
