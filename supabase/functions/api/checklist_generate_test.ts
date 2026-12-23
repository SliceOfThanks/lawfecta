// Step 124: "Generate with Dela AI" on a new checklist, and headings inside a checklist
// (docs/briefs/step-124-checklist-generate-and-headings.md). The helpers (lib/library/checklists.ts, readItems,
// itemGroups, the export blocks), POST /checklists/generate with the switch checklist_generate off and on, who may use
// it, what it costs, and headings from the form through the saved checklist to a run and the exports.
// The real handler and the local test database, with an OpenAI stand-in. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/checklist_generate_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { ckFromSopPrompt, ckFromSopSystem, readGenerated } from "./lib/library/checklists.ts";
import { blocks, checkDoc, docToCsv, docToMarkdown, itemGroups, normalizeDoc, readItems } from "./lib/documents/model.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const LAWFECTA = "sk-lawfecta" + "G".repeat(40); // rules-ok: a made-up test key
const sent: Array<{ system: string; user: string }> = [];
let mode: "good" | "junk" | "down" | "empty" | "many" = "good";
const answer = (content: string) => Response.json({ model: "gpt-test", choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
const MARK = "You are Dela AI, helping a law firm turn one of its SOPs into a checklist";
const GOOD = { title: "Closing a matter checklist", sections: [
  { heading: "Before closing", items: [{ text: "Confirm the final invoice is paid", required: true, role: "Paralegal" }, { text: "Approve the closing", required: true, role: "Attorney", attorney_only: true }] },
  { heading: "Closing the file", items: [{ text: "Send the closing letter", required: true, role: "Receptionist" }, { text: "Archive the file", required: false, role: "" }, { text: "Archive the file" }] },
  { heading: "Nothing here", items: [] },
] };
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.startsWith("https://api.openai.com/v1/chat/completions")) throw new Error("unexpected fetch " + url);
  const body = JSON.parse(String(init.body));
  const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
  sent.push({ system, user });
  if (system.startsWith(MARK)) {
    if (mode === "down") return Response.json({ error: { code: "server_error" } }, { status: 503 });
    if (mode === "junk") return answer("Here is a checklist, I hope it helps.");
    if (mode === "empty") return answer(JSON.stringify({ title: "x", sections: [{ heading: "A", items: [] }] }));
    if (mode === "many") return answer(JSON.stringify({ title: "Many", sections: [{ heading: "All", items: Array.from({ length: 9 }, (_, i) => ({ text: "Do thing number " + (i + 1) })) }] }));
    return answer("```json\n" + JSON.stringify(GOOD) + "\n```");
  }
  return answer(JSON.stringify(body.response_format ? { client_info: false, kinds: [] } : {}));
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: "checklist-generate-test-secret-0123456789" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
  }), deps);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function member(n: number, plan: string): Promise<M> {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Generate " + n, `cg${n}-${RUN}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const genCalls = () => sent.filter((x) => x.system.startsWith(MARK)).length;
const credits = async (m: M) => Number((await one("select coalesce(sum(used + reserved), 0)::int n from quota_usage where person_id = $1 and feature_key = 'ai.runs'", [m.id])).n);
const SWITCHES = ["ai_generation", "playbook_library", "library_areas", "library_checklists", "checklist_generate", "document_standard", "byok", "library_sources", "hide_last_names", "approved_view"];
const SETTINGS = ["library.checklist_max_items", "library.checklist_item_max_chars", "ai.credits.playbook", "access.mode"];
const setSwitch = (key: string, state: string) => pool.query("update feature_switches set state = $1 where key = $2", [state, key]);
const setSetting = (key: string, value: unknown) => pool.query("update settings set value = $2 where key = $1", [key, JSON.stringify(value)]);
const saved: Record<string, string> = {};
const savedSettings: Record<string, unknown> = {};
let own: M, vw: M, other: M, fl: M;
let org = "", sop = "", bare = "", ck = "";
const gen = (m: M, body: Record<string, unknown> = {}) => call("POST", "/checklists/generate", m.token, { org_id: org, sop_id: sop, request_id: "g-" + RUN + "-" + crypto.randomUUID().slice(0, 8), ...body });

Deno.test("helpers: the prompt names the SOP's steps; the answer is made safe for the form", () => {
  const o = { maxItems: 4, maxChars: 30, roles: ["Attorney", "Paralegal"], agency: false };
  const sys = ckFromSopSystem(o);
  assert(sys.startsWith(MARK) && sys.includes('"Attorney", "Paralegal"') && sys.includes("At most 4 items") && sys.includes("30 characters or less") && sys.includes("ATTORNEY DECIDES"));
  assert(ckFromSopSystem({ ...o, agency: true }).includes('"attorney_only": always false'), "an agency's Library is told no Attorney only");
  const p = ckFromSopPrompt({ title: "Closing a matter", trigger: "The work is finished.", before: ["The final invoice"], steps: [{ text: "Send the letter.", role: "Paralegal", attorney_decides: false }, { text: "Approve.", role: "", attorney_decides: true }], quality_check: ["File archived"], done_when: "Closed." });
  assertEquals(p, "The SOP:\nTitle: Closing a matter\nStarts when: The work is finished.\nBefore you start:\n- The final invoice\nSteps:\n1. Send the letter. (Role: Paralegal)\n2. Approve. ATTORNEY DECIDES.\nQuality check:\n- File archived\nDone when: Closed.\n");
  const r = readGenerated(GOOD, { ...o, maxItems: 10, maxChars: 200 })!;
  assertEquals(r.title, "Closing a matter checklist");
  assertEquals(r.items, [
    { text: "Confirm the final invoice is paid", required: true, role: "Paralegal", section: "Before closing" },
    { text: "Approve the closing", required: true, role: "attorney_only", section: "Before closing" },
    { text: "Send the closing letter", required: true, role: "", section: "Closing the file" },
    { text: "Archive the file", required: false, role: "", section: "Closing the file" },
  ], "an unknown role becomes anyone, attorney only kept, a repeated item once, an empty heading dropped");
  assertEquals(r.cut, 0);
  assertEquals(readGenerated(GOOD, { ...o, maxItems: 10, maxChars: 200, agency: true })!.items[1].role, "Attorney", "an agency gets the role name, never Attorney only");
  const cut = readGenerated(GOOD, { ...o, maxItems: 2, maxChars: 20 })!;
  assertEquals([cut.items.length, cut.cut], [2, 2], "stops at the item limit and says how many were left out");
  assert(cut.items.every((x) => x.text.length <= 20 && !/[\s,]$/.test(x.text)), "cut at a word within the limit: " + JSON.stringify(cut.items.map((x) => x.text)));
  assertEquals(readGenerated({ items: ["One thing", { text: "Two things" }] }, o)!.items.map((x) => [x.text, x.section]), [["One thing", ""], ["Two things", ""]], "a flat list is read too");
  assertEquals(readGenerated("nonsense", o), null);
  assertEquals(readGenerated({ sections: [{ heading: "A", items: [] }] }, o), null);
});

Deno.test("helpers: a heading rides on each item; groups, exports and the size check", () => {
  const items = readItems([{ text: "One" }, { text: "Two", section: " Before  closing " }, { text: "Three" }, { text: "Four", section: "After closing" }, { text: "Five", section: "After closing" }]);
  assertEquals(items.map((x) => x.section), ["", "Before closing", "Before closing", "After closing", "After closing"], "an item with no heading after a headed one takes that heading");
  assertEquals(itemGroups(items).map((g) => [g.heading, g.from, g.items.length]), [["", 1, 1], ["Before closing", 2, 2], ["After closing", 4, 2]]);
  assertEquals(readItems([{ text: "Old", id: "keep1" }]), [{ id: "keep1", text: "Old", required: true, role: "", section: "" }], "an item saved before step 124 reads with no heading");
  const b = normalizeDoc({ schema: 2, type: "checklist", title: "Closing", items });
  const meta = { doc_id: "CLS-01", version: 1, status: "draft", last_reviewed: "", next_review: "", changes: [] } as unknown as Parameters<typeof blocks>[1];
  const bl = blocks(b, meta).filter((x) => x.ck);
  assertEquals(bl.map((x) => [x.title, x.start, x.items!.length]), [["Items", 1, 1], ["Before closing", 2, 2], ["After closing", 4, 2]], "one block per heading, numbered on");
  const flat = blocks(normalizeDoc({ schema: 2, type: "checklist", title: "Flat", items: [{ text: "A" }, { text: "B" }] }), meta).filter((x) => x.ck);
  assertEquals(flat.map((x) => [x.title, x.start, x.items!.length]), [["Items", 1, 2]], "without headings it is the one block Items, as before");
  const md = docToMarkdown(b, meta);
  assert(md.includes("**Before closing**") && md.includes("2. Two (Required)") && md.includes("4. Four (Required)"), md);
  assertEquals(docToCsv(b).split("\r\n")[0], '﻿"#","Heading","Item","Required","Who"');
  assertEquals(docToCsv(b).split("\r\n")[2], '"2","Before closing","Two","Yes","Anyone"');
  const sly = docToCsv(normalizeDoc({ schema: 2, type: "checklist", title: "Sly", items: [{ text: "@SUM(1)", section: "=HYPERLINK(1)" }] })).split("\r\n")[1];
  assertEquals(sly, '"1","\'=HYPERLINK(1)","\'@SUM(1)","Yes","Anyone"', "a heading or item that starts like a formula is written as words");
  const size = (bb: typeof b) => checkDoc(bb, { systems: [], maxWords: 900, maxConsulted: 2, kpiMin: 3, kpiMax: 5, skipped: [], checklist: { maxItems: 100, itemMaxChars: 20 } }).items.find((x) => x.id === "checklist_size")!;
  assertEquals(size(b).status, "pass");
  const long = size(normalizeDoc({ schema: 2, type: "checklist", title: "Closing", items: [{ text: "One", section: "A heading that is far too long for the limit" }] }));
  assertEquals([long.status, long.detail], ["blocking", "A heading is longer than 20 characters. Keep each heading to a few words."]);
});

Deno.test("setup", async () => {
  for (const k of SWITCHES) saved[k] = (await one("select state from feature_switches where key = $1", [k])).state;
  for (const k of SETTINGS) savedSettings[k] = (await one("select value from settings where key = $1", [k]))?.value;
  for (const k of ["ai_generation", "playbook_library", "library_areas", "library_checklists", "document_standard", "approved_view"]) await setSwitch(k, "everyone");
  for (const k of ["checklist_generate", "byok", "library_sources", "hide_last_names"]) await setSwitch(k, "off");
  [own, vw, other] = [await member(1, "att_pro"), await member(2, "att_pro"), await member(3, "att_pro")];
  fl = await member(4, "fl_plus");
  org = (await one("select dela_side_org($1, 'attorney') o", [own.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member') on conflict do nothing", [org, vw.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'viewer', $3)", [org, vw.id, own.id]);
  const mk = async (title: string, steps: unknown[]) => {
    const id = (await one(`insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type, area_key, lifecycle) values ($1, $2, $3, $4, 100, 'sop', 'client_intake', 'CLS') returning id`, [org, title, "cg-" + title + RUN, own.id])).id;
    await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [id, {
      schema: 2, type: "sop", title, lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Close every matter the same way.", scope: "Every matter.",
      trigger: "The work on the matter is finished.", before_you_start: ["The final invoice"], timing: "Within a week.", quality_check: ["The file is archived"], done_when: "The matter is closed.",
      saved_in: "The matter system", related_links: [], decisions: [], steps,
    }, own.id]);
    return id;
  };
  sop = await mk("Closing a matter", [{ text: "Confirm the final invoice is paid. Call 555-12-3456 if not.", raci: { Paralegal: "R,A" }, role: "Paralegal" }, { text: "Approve the closing.", raci: { Attorney: "R,A" }, role: "Attorney", attorney_decides: true }]);
  bare = await mk("No steps yet", []);
});

Deno.test("switch off: the route answers off and Dela AI is not asked", async () => {
  assertEquals((await gen(own)).body, { ok: false, reason: "checklist_generate_off" });
  await setSwitch("library_checklists", "off");
  await setSwitch("checklist_generate", "everyone");
  assertEquals((await gen(own)).body, { ok: false, reason: "checklists_off" }, "it needs library_checklists too");
  await setSwitch("library_checklists", "everyone");
  assertEquals(genCalls(), 0);
});

Deno.test("who may generate: an editor of this Library, from an SOP of this Library that has steps", async () => {
  assertEquals((await gen(vw)).body, { ok: false, reason: "not_allowed" }, "a viewer");
  assertEquals((await gen(other)).body, { ok: false, reason: "not_found" }, "another firm");
  assertEquals((await gen(fl)).status, 403, "the freelancer side");
  const otherOrg = (await one("select dela_side_org($1, 'attorney') o", [other.id])).o;
  assertEquals((await gen(other, { org_id: otherOrg })).body, { ok: false, reason: "not_found" }, "another firm's SOP through one's own Library");
  assertEquals((await gen(own, { sop_id: crypto.randomUUID() })).body, { ok: false, reason: "not_found" });
  assertEquals((await gen(own, { sop_id: bare })).body, { ok: false, reason: "sop_no_steps" });
  // Not an SOP (a checklist's own id), and an SOP in the trash: refused before Dela AI runs
  const ck = (await one(`insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type, area_key) values ($1, 'A checklist', $2, $3, 100, 'checklist', 'client_intake') returning id`, [org, "cg-ck" + RUN, own.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [ck, { schema: 2, type: "checklist", title: "A checklist", items: [{ id: "a1", text: "One" }] }, own.id]);
  assertEquals((await gen(own, { sop_id: ck })).body, { ok: false, reason: "not_an_sop" });
  await pool.query("update playbooks set status_before_trash = status, status = 'trash', trashed_at = now() where id = $1", [bare]);
  assertEquals((await gen(own, { sop_id: bare })).body, { ok: false, reason: "not_found" }, "an SOP in the trash");
  assertEquals((await call("POST", "/checklists/generate", own.token, { org_id: org, sop_id: sop })).status, 400, "a request id is needed");
  assertEquals(genCalls(), 0, "none of these asked Dela AI");
  assertEquals(await credits(own), 0);
});

Deno.test("generate: the form's title and items under headings; nothing is saved; the cost is one document draft", async () => {
  const before = (await one("select count(*)::int n from playbooks where org_id = $1", [org])).n;
  const cost = Number(savedSettings["ai.credits.playbook"]);
  const r = (await gen(own)).body;
  assertEquals([r.ok, r.source, r.title, r.cut], [true, "lawfecta", "Closing a matter checklist", 0], JSON.stringify(r).slice(0, 300));
  assertEquals(r.items.map((x: Record<string, unknown>) => [x.section, x.text, x.required, x.role]), [
    ["Before closing", "Confirm the final invoice is paid", true, "Paralegal"], ["Before closing", "Approve the closing", true, "attorney_only"],
    ["Closing the file", "Send the closing letter", true, ""], ["Closing the file", "Archive the file", false, ""]]);
  assertEquals((await one("select count(*)::int n from playbooks where org_id = $1", [org])).n, before, "nothing is saved");
  assertEquals(await credits(own), cost, "ai.credits.playbook, read from Settings");
  // The same request sent twice (a double click, a resend on a slow network) is counted once
  const same = { request_id: "g-" + RUN + "-same" };
  const usedOnce = await credits(own);
  assertEquals((await gen(own, same)).body.ok, true);
  assertEquals((await gen(own, same)).body.ok, true);
  assertEquals(await credits(own), usedOnce + cost, "one request id, one charge");
  const asked = sent.filter((x) => x.system.startsWith(MARK)).at(-1)!;
  assert(asked.user.includes("Title: Closing a matter") && asked.user.includes("2. Approve the closing. (Role: Attorney) ATTORNEY DECIDES.") && asked.user.includes("- The file is archived"), asked.user);
  assert(!asked.user.includes("555-12-3456"), "a social security number in the SOP never reaches Dela AI: " + asked.user);
  // The item limit from Settings cuts a long answer, and says how many were left out
  await setSetting("library.checklist_max_items", 5);
  mode = "many";
  const m = (await gen(own)).body;
  assertEquals([m.items.length, m.cut], [5, 4]);
  await setSetting("library.checklist_max_items", savedSettings["library.checklist_max_items"]);
  // A failed or unusable answer is not counted, and the reason comes back
  const used = await credits(own);
  for (const bad of ["junk", "down", "empty"] as const) {
    mode = bad;
    const f = (await gen(own)).body;
    assertEquals([f.ok, f.reason], [false, "ai_failed"], bad + ": " + JSON.stringify(f));
  }
  assertEquals(await credits(own), used, "nothing counted for an answer that could not be used");
  mode = "good";
  // A missing limit is a configuration problem said plainly, before Dela AI runs
  const calls = genCalls();
  await pool.query("delete from settings where key = 'library.checklist_item_max_chars'");
  assertEquals((await gen(own)).body, { ok: false, reason: "checklist_settings_missing" });
  await pool.query("insert into settings (key, value, label, section, unit, status, source, note) select 'library.checklist_item_max_chars', $1, 'Longest checklist item', 'Library', 'characters', 'C', 'test', '' where not exists (select 1 from settings where key = 'library.checklist_item_max_chars')", [JSON.stringify(savedSettings["library.checklist_item_max_chars"])]);
  await setSwitch("ai_generation", "off");
  assertEquals((await gen(own)).body, { ok: false, reason: "ai_off" });
  await setSwitch("ai_generation", "everyone");
  assertEquals(genCalls(), calls);
});

Deno.test("headings: saved with the checklist, kept through an edit, copied into a run, shown in the approved version", async () => {
  const g = (await gen(own)).body;
  const c = (await call("POST", "/checklists/create", own.token, { org_id: org, request_id: "cg-save-" + RUN, title: g.title, area_key: "client_intake", items: g.items })).body;
  assertEquals(c.ok, true, JSON.stringify(c).slice(0, 300));
  ck = c.id;
  const got = (await call("GET", "/playbooks/get?id=" + ck, own.token)).body;
  assertEquals(got.body.items.map((x: Record<string, unknown>) => x.section), ["Before closing", "Before closing", "Closing the file", "Closing the file"]);
  // An edit: one item moves under a new heading, the ids stay
  const ids = got.body.items.map((x: Record<string, unknown>) => x.id);
  const nb = { ...got.body, items: got.body.items.map((x: Record<string, unknown>, i: number) => (i === 3 ? { ...x, section: "After closing" } : x)) };
  const sv = (await call("POST", "/playbooks/save", own.token, { id: ck, base_version: got.playbook.version, body: nb, note: "" })).body;
  assertEquals(sv.ok, true, JSON.stringify(sv).slice(0, 300));
  const again = (await call("GET", "/playbooks/get?id=" + ck, own.token)).body;
  assertEquals(again.body.items.map((x: Record<string, unknown>) => [x.id, x.section]), ids.map((id: string, i: number) => [id, ["Before closing", "Before closing", "Closing the file", "After closing"][i]]));
  const ap = (await call("POST", "/playbooks/status", own.token, { id: ck, action: "approve" })).body;
  assertEquals(ap.ok, true, JSON.stringify(ap).slice(0, 300));
  const appr = (await call("GET", "/playbooks/get?id=" + ck, own.token)).body.approved;
  assertEquals(appr.blocks.filter((x: Record<string, unknown>) => x.ck).map((x: Record<string, unknown>) => [x.title, x.start]), [["Before closing", 1], ["Closing the file", 3], ["After closing", 4]]);
  const run = (await call("POST", "/checklists/runs/start", own.token, { kind: "standalone", checklist_id: ck, request_id: "cg-run-" + RUN })).body;
  assertEquals(run.ok, true, JSON.stringify(run).slice(0, 300));
  assertEquals(run.run.items.map((x: Record<string, unknown>) => x.section), ["Before closing", "Before closing", "Closing the file", "After closing"], "the run's copy carries the headings");
});

Deno.test("teardown", async () => {
  for (const k of SWITCHES) await setSwitch(k, saved[k]);
  for (const k of SETTINGS) if (savedSettings[k] !== undefined) await pool.query("update settings set value = $2 where key = $1", [k, JSON.stringify(savedSettings[k])]);
  await pool.end();
});
