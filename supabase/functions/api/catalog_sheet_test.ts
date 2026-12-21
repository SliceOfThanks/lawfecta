// The Tech catalog follows a Google Sheet (docs/briefs/catalog-sheet.md). The real handler and the local test database,
// with Google's published sheet and the Apps Script played by a stand-in fetch. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/catalog_sheet_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { hmacHex, sessionHash } from "./lib/crypto.ts";
import { catalogCsv, readCatalog } from "./lib/catalog/csv.ts";
import { changesText, scriptUrlCheck, sheetMessage, sheetUrlCheck, suggestionRow, toolIdFrom } from "./lib/catalog/sheet.ts";
import { COLUMNS } from "./lib/catalog/csv.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const STACEY_FILE = await Deno.readTextFile(new URL("../../../data/tech-catalog/catalog-2026-11-05.csv", import.meta.url));
const LINES = STACEY_FILE.trimEnd().split(/\r?\n/);
const SHEET = "https://docs.google.com/spreadsheets/d/e/2PACX-test-sheet/pub?gid=696827543&single=true&output=csv";
const SCRIPT = "https://script.google.com/macros/s/AKfycbTestScript0123456789/exec";
const SECRET = "catalog-sheet-test-secret-0123456789abcdef"; // rules-ok: a made-up test secret
const WORKER = "catalog-sheet-worker-secret-0123456789abcdef";

// What Google sends for the published link: a redirect to googleusercontent.com, then the CSV
let sheetBody = STACEY_FILE;
let sheetMode: "ok" | "down" | "404" | "html" | "elsewhere" = "ok";
let googleReads = 0;
const posts: Array<{ payload: string; signature: string }> = [];
let scriptAnswer: Record<string, unknown> = { ok: true };
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://docs.google.com/spreadsheets/")) {
    googleReads++;
    if (sheetMode === "down") throw new Error("connection timed out");
    if (sheetMode === "404") return new Response("Not found", { status: 404, headers: { "content-type": "text/html" } });
    if (sheetMode === "elsewhere") return new Response(null, { status: 307, headers: { location: "https://evil.example/sheet.csv" } });
    return new Response(null, { status: 307, headers: { location: "https://doc-0s-sheets.googleusercontent.com/pub/abc?output=csv" } });
  }
  if (url.startsWith("https://doc-0s-sheets.googleusercontent.com/")) {
    if (sheetMode === "html") return new Response("<html><title>Sign in</title></html>", { headers: { "content-type": "text/html" } });
    return new Response(sheetBody, { headers: { "content-type": "text/csv; charset=utf-8" } });
  }
  if (url.startsWith("https://script.google.com/macros/s/") && init.method === "POST") {
    const b = JSON.parse(String(init.body));
    posts.push(b);
    return new Response(null, { status: 302, headers: { location: "https://script.googleusercontent.com/macros/echo?user_content_key=k" } });
  }
  if (url.startsWith("https://script.googleusercontent.com/macros/echo")) return Response.json(scriptAnswer);
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const DNS: Record<string, string[]> = { "docs.google.com": ["142.250.80.46"], "doc-0s-sheets.googleusercontent.com": ["142.250.80.97"], "script.google.com": ["142.250.80.46"], "script.googleusercontent.com": ["142.250.80.97"], "evil.example": ["93.184.216.34"] };
let secret = SECRET;
const deps: Deps = { rpc, fetch: fakeFetch, resolve: (h) => Promise.resolve(DNS[h] ?? []), env: (k) => ({ DELA_ORIGINS: "https://lawfecta.com", CATALOG_SHEET_SECRET: secret } as Record<string, string>)[k] ?? "" };

async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
async function worker(times = 2) {
  for (let i = 0; i < times; i++) await (await handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), deps)).text();
}
const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
async function member(n: number, plan: string, role?: string) {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await pool.query("insert into people (bd_member_id, display_name) values ($1, $2) returning id", [bd, "Sheet " + n])).rows[0].id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  if (role) await pool.query("insert into staff_roles (person_id, role) values ($1, $2)", [id, role]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
let att: Awaited<ReturnType<typeof member>>, owner: Awaited<ReturnType<typeof member>>, team: Awaited<ReturnType<typeof member>>;
const activeTools = async () => (await pool.query("select t.tool_id, t.partner, t.category, t.data from tech_catalog_tools t join tech_catalog_versions v on v.id = t.version_id where v.state = 'active'")).rows;
const versions = async () => (await pool.query("select count(*)::int n from tech_catalog_versions")).rows[0].n;
const edit = (fn: (line: string) => string) => [LINES[0], ...LINES.slice(1).map(fn)].join("\n") + "\n";
const readNow = async () => (await call("POST", "/admin/catalog/sheet/read", team.token, {})).body.data;
let before: Record<string, string> = {};

Deno.test("the links: only a published CSV link of a Google Sheet, and only an Apps Script web app", () => {
  assertEquals(sheetUrlCheck(SHEET), { ok: true, url: SHEET });
  assertEquals(sheetUrlCheck("https://docs.google.com/spreadsheets/d/1FUX/edit#gid=696827543"), { ok: false, reason: "sheet_link_not_csv" }, "the edit link says what to do instead");
  assert(sheetUrlCheck("https://docs.google.com/spreadsheets/d/1FUX/export?format=csv&gid=0").ok, "a CSV download link of a shared sheet works too");
  for (const bad of ["http://docs.google.com/spreadsheets/d/e/x/pub?output=csv", "https://docs.google.com.evil.example/spreadsheets/d/e/x/pub?output=csv", "https://evil.example/?output=csv", "https://user@docs.google.com/spreadsheets/d/e/x/pub?output=csv", "not a link"]) {
    assertEquals(sheetUrlCheck(bad).ok, false, bad);
  }
  assertEquals(sheetUrlCheck(""), { ok: true, url: "" }, "empty turns the sheet off");
  assertEquals(scriptUrlCheck(SCRIPT), { ok: true, url: SCRIPT });
  assert(scriptUrlCheck("https://script.google.com/a/macros/lawfecta.com/s/AKfycbTestScript0123456789/exec").ok, "a Google Workspace script");
  assertEquals(scriptUrlCheck("https://script.google.com/macros/s/AKfycbTestScript0123456789/dev").ok, false, "the test address of a script is refused");
  assertEquals(scriptUrlCheck("https://evil.example/macros/s/AKfycbTestScript0123456789/exec").ok, false);
});

Deno.test("multi-select cells: \"A, B\" from Google Sheets is read like \"A; B\"; free text keeps its commas", () => {
  const r = readCatalog(edit((l) => (l.startsWith("clio-manage,") ? l.replace("Solo; 2-10; 11-50", "\"Solo, 2-10, 11-50\"") : l)));
  assert(r.ok);
  if (!r.ok) return;
  assertEquals(r.tools.find((t) => t.tool_id === "clio-manage")!.firm_sizes, ["Solo", "2-10", "11-50"]);
  assert((r.tools.find((t) => t.tool_id === "zapier")!.key_features as string[]).includes("8,000 plus app connections"), "a free text list keeps \"8,000\" whole");
  const bad = readCatalog(edit((l) => (l.startsWith("clio-manage,") ? l.replace("Solo; 2-10; 11-50", "\"Solo, 1-5\"") : l)));
  assert(!bad.ok && bad.problems.some((p) => p.column === "firm_sizes" && p.problem.includes("1-5")), "a choice that is not on the list is still refused");
});

Deno.test("the export reads back with no change, and the words for each result", () => {
  const r = readCatalog(STACEY_FILE);
  if (!r.ok) throw new Error("bad file");
  const again = readCatalog(catalogCsv(r.tools));
  assert(again.ok);
  if (!again.ok) return;
  assertEquals(again.tools, r.tools, "every tool reads back the same");
  const formula = catalogCsv([{ ...r.tools[0], notes_for_ai: "=HYPERLINK(\"x\")" }]);
  assert(formula.includes("\"'=HYPERLINK(\"\"x\"\")\""), "a formula is written as text");
  const back = readCatalog(formula);
  assert(back.ok && back.tools[0].notes_for_ai === "=HYPERLINK(\"x\")", "and reads back without the apostrophe");
  assertEquals(changesText({ rows: 33, changed: 1, changed_tools: [{ name: "Clio Manage", fields: { lawfecta_partner: true } }] }), "33 tools, 1 changed (Clio Manage: lawfecta_partner Yes)");
  assertEquals(sheetMessage({ result: "no_change", detail: { rows: 33 } }), "33 tools, no change");
  assertEquals(sheetMessage({ result: "problems", detail: { problems: [{ row: 5, column: "lawfecta_partner", problem: "Use Yes or No." }] } }), "Not read: row 5, column lawfecta_partner: Use Yes or No. Nothing changed.");
  assert(sheetMessage({ result: "waiting", detail: { removed: 5, removed_names: ["A", "B", "C", "D", "E"], added: 0, changed: 0 } }).startsWith("Waiting for you: the sheet would remove 5 tools (A, B, C, D, E)"));
  assertEquals(toolIdFrom("Acme Case Pro!"), "acme-case-pro");
  const row = suggestionRow(COLUMNS, { name: "=Acme", website: "https://acme.example" }, "2026-12-01").split("\t");
  assertEquals(row.length, COLUMNS.length);
  assertEquals([row[0], row[1], row[3], row[28], row[29], row[30]], ["acme", "'=Acme", "https://acme.example", "No", "active", "2026-12-01"], "tool_id, name (as text), website, Partner No, status active, today");
});

Deno.test("setup", async () => {
  before = Object.fromEntries((await pool.query("select key, value::text v from settings where key like 'catalog.sheet%'")).rows.map((r: any) => [r.key, r.v]));
  await pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
  att = await member(1, "att_pro");
  owner = await member(2, "att_free", "owner");
  team = await member(3, "att_free", "support");
});

Deno.test("only the owner saves the link; a saved link is read at once and the catalog follows the sheet", async () => {
  assertEquals((await call("POST", "/admin/catalog/sheet/save", att.token, { url: SHEET })).status, 403, "a member cannot");
  assertEquals((await call("POST", "/admin/catalog/sheet/save", team.token, { url: SHEET })).status, 403, "support cannot save the link");
  assertEquals((await call("GET", "/admin/catalog/sheet", att.token)).status, 403);
  assertEquals((await call("POST", "/admin/catalog/sheet/save", owner.token, { url: "https://docs.google.com/spreadsheets/d/1FUX/edit#gid=0" })).body.data.reason, "sheet_link_not_csv");
  const s = (await call("POST", "/admin/catalog/sheet/save", owner.token, { url: SHEET })).body.data;
  assert(s.ok && ["updated", "waiting", "no_change"].includes(s.read.outcome), JSON.stringify(s));
  // Whatever the catalog was before this suite, it is Stacey's file now
  if (s.read.outcome === "waiting") assert((await call("POST", "/admin/catalog/sheet/confirm", team.token, { version_id: s.read.detail.version_id })).body.data.ok);
  assertEquals((await activeTools()).length, 33);
  assertEquals((await readNow()).outcome, "no_change");
  const v = await versions();
  sheetBody = edit((l) => (l.startsWith("clio-manage,") ? l.replace(/,No,active,(\d{4}-\d{2}-\d{2})$/, ",Yes,active,$1") : l));
  const r = await readNow();
  assertEquals(r.outcome, "updated");
  assertEquals(r.message, "33 tools, 1 changed (Clio Manage: lawfecta_partner Yes)");
  assert((await activeTools()).find((t: any) => t.tool_id === "clio-manage").partner, "Clio is a partner");
  assertEquals(await versions(), v + 1, "one new version");
  assertEquals((await pool.query("select file_name from tech_catalog_versions where state = 'active'")).rows[0].file_name, "Google Sheet");
  assertEquals((await readNow()).outcome, "no_change", "reading again changes nothing");
  assertEquals(await versions(), v + 1, "and makes no version");
  const card = (await call("GET", "/admin/catalog/sheet", team.token)).body.data;
  assertEquals([card.url, card.result, card.message], [SHEET, "no_change", "33 tools, no change"]);
});

Deno.test("a bad Yes or No changes nothing, names the row, and tells the Team once", async () => {
  const before = JSON.stringify(await activeTools());
  sheetBody = edit((l) => (l.startsWith("mycase,") ? l.replace(/,No,active,(\d{4}-\d{2}-\d{2})$/, ",Maybe,active,$1") : l));
  const row = LINES.findIndex((l) => l.startsWith("mycase,")) + 1;
  const r = await readNow();
  assertEquals(r.outcome, "problems");
  assertEquals(r.message, `Not read: row ${row}, column lawfecta_partner: Use Yes or No. Nothing changed.`);
  assertEquals(JSON.stringify(await activeTools()), before, "the catalog is unchanged");
  await readNow();
  const n = (await pool.query("select count(*)::int n from notifications where person_id = $1 and kind = 'catalog_sheet' and channel = 'in_app'", [team.id])).rows[0].n;
  assertEquals(n, 1, "one notice, not one per read");
  assertEquals((await call("GET", "/admin/catalog/sheet", team.token)).body.data.detail.problems[0].row, row);
});

Deno.test("an unreachable link, a missing page, a sign-in page or a redirect away from Google change nothing", async () => {
  const before = JSON.stringify(await activeTools());
  sheetBody = STACEY_FILE;
  sheetMode = "down";
  let r = await readNow();
  assertEquals([r.outcome, r.message], ["unreachable", "Not read: Google did not answer in time. Dela AI tries again at the next read. Nothing changed."]);
  sheetMode = "404";
  r = await readNow();
  assertEquals(r.message, "Not read: Google says this link does not exist (404). Publish the Tools tab again and paste the new link here. Nothing changed.");
  sheetMode = "html";
  r = await readNow();
  assert(r.message.includes("did not give a CSV file"), r.message);
  sheetMode = "elsewhere";
  r = await readNow();
  assert(r.message.includes("not Google's"), r.message);
  sheetMode = "ok";
  assertEquals(JSON.stringify(await activeTools()), before);
});

Deno.test("multi-select values and a new category are accepted and reported", async () => {
  sheetBody = edit((l) => (l.startsWith("mycase,") ? l.replace("Practice management", "E-filing").replace(/Solo; 2-10(; 11-50)?/, "\"Solo, 2-10\"") : l));
  const r = await readNow();
  assertEquals(r.outcome, "updated", JSON.stringify(r));
  assert(r.message.includes("New category: E-filing"), r.message);
  const mc = (await activeTools()).find((t: any) => t.tool_id === "mycase");
  assertEquals([mc.category, mc.data.firm_sizes], ["E-filing", ["Solo", "2-10"]]);
});

Deno.test("removing more tools than the setting waits; Confirm and Cancel work", async () => {
  const keep = LINES.filter((l) => !/^(stable|harvey|calendly|zoom|lawpay),/.test(l));
  assertEquals(keep.length, LINES.length - 5);
  sheetBody = keep.join("\n") + "\n";
  const r = await readNow();
  assertEquals(r.outcome, "waiting");
  assert(r.message.startsWith("Waiting for you: the sheet would remove 5 tools"), r.message);
  assertEquals((await activeTools()).length, 33, "nothing removed yet");
  assertEquals((await call("POST", "/admin/catalog/sheet/cancel", att.token, { version_id: r.detail.version_id })).status, 403);
  assert((await call("POST", "/admin/catalog/sheet/cancel", team.token, { version_id: r.detail.version_id })).body.data.ok);
  assertEquals((await readNow()).outcome, "cancelled", "the same sheet stays cancelled");
  sheetBody = keep.filter((l) => !l.startsWith("filevine,")).join("\n") + "\n";
  const w = await readNow();
  assertEquals(w.outcome, "waiting", "the sheet changed: it waits again");
  assert((await call("POST", "/admin/catalog/sheet/confirm", team.token, { version_id: w.detail.version_id })).body.data.ok);
  assertEquals((await activeTools()).length, 27);
  assertEquals((await readNow()).outcome, "no_change");
});

Deno.test("Download the current catalog reads back with 0 changes, as a sheet and as an upload", async () => {
  sheetBody = STACEY_FILE;
  const back = await readNow();
  assertEquals(back.outcome, "updated", "putting 6 tools back adds, it does not remove");
  assertEquals((await call("GET", "/admin/catalog/export", att.token)).status, 403);
  const x = (await call("GET", "/admin/catalog/export", team.token)).body.data;
  assert(x.ok && x.rows === 33 && /^tech-catalog-\d{4}-\d{2}-\d{2}\.csv$/.test(x.file_name), JSON.stringify({ ...x, csv: "" }));
  assertEquals(x.csv.split("\r\n")[0], LINES[0], "the same columns, in the same order, as the template");
  const p = (await call("POST", "/admin/catalog/preview", team.token, { file_name: x.file_name, text: x.csv })).body.data;
  assertEquals([p.added, p.changed, p.removed], [0, 0, 0], "as an upload: 0 changes");
  sheetBody = x.csv;
  assertEquals((await readNow()).outcome, "no_change", "as the sheet: no change");
});

Deno.test("suggestions: from members' tools, no names, signed, and not sent without the secret or the address", async () => {
  const org = (await pool.query("select dela_side_org($1, 'attorney') o", [att.id])).rows[0].o;
  const name = "Sheetsuggest Case " + RUN;
  await pool.query("insert into firm_tools (org_id, name, url, source, added_by) values ($1, $2, 'https://www.sheetsuggest.example', 'pasted', $3), ($1, 'Clio Manage', '', 'catalog', $3)", [org, name, att.id]);
  // No script address: listed on the page, not sent
  await worker();
  let card = (await call("GET", "/admin/catalog/sheet", team.token)).body.data;
  const s = card.suggestions.find((x: any) => x.name === name);
  assert(s && s.firms === 1 && s.website === "https://www.sheetsuggest.example", "listed on the page");
  assert(!card.suggestions.some((x: any) => x.name === "Clio Manage"), "a catalog tool is not a suggestion");
  assert(s.row.startsWith(toolIdFrom(name) + "\t" + name + "\t"), "with a row to copy");
  assert(card.suggest_text.startsWith("Suggestions are not sent to the sheet: no Apps Script web address"), card.suggest_text);
  assertEquals(posts.length, 0);
  // The address, but no secret
  assertEquals((await call("POST", "/admin/catalog/sheet/save", owner.token, { which: "script", url: "https://evil.example/x" })).body.data.reason, "script_link_bad");
  assert((await call("POST", "/admin/catalog/sheet/save", owner.token, { which: "script", url: SCRIPT })).body.data.ok);
  secret = "";
  await pool.query("update jobs set status = 'canceled' where kind = 'catalog_sheet_sync' and status in ('queued', 'delayed')");
  await pool.query("update jobs set idempotency_key = idempotency_key || ':done' || id where kind = 'catalog_sheet_sync'");
  await worker();
  card = (await call("GET", "/admin/catalog/sheet", team.token)).body.data;
  assert(card.suggest_text.includes("CATALOG_SHEET_SECRET is not in Supabase"), card.suggest_text);
  assertEquals(posts.length, 0, "nothing sent without the secret");
  // With the secret: sent, signed, without any member
  secret = SECRET;
  await pool.query("update jobs set idempotency_key = idempotency_key || ':done' || id where kind = 'catalog_sheet_sync'");
  await worker();
  assert(posts.length >= 1, "sent");
  const last = posts.at(-1)!;
  assertEquals(last.signature, await hmacHex(SECRET, last.payload), "signed with CATALOG_SHEET_SECRET");
  const sent = JSON.parse(last.payload);
  const mine = sent.suggestions.find((x: any) => x.name === name);
  assert(mine && mine.firms === 1 && mine.website === "https://www.sheetsuggest.example" && /^\d{4}-\d{2}-\d{2}$/.test(mine.first_seen), JSON.stringify(mine));
  assertEquals(Object.keys(mine).sort(), ["firms", "first_seen", "help_link", "id", "last_seen", "looks_like", "name", "state", "website"]);
  assert(!last.payload.includes("Sheet 1") && !last.payload.includes(org) && !last.payload.includes(att.id), "no member, person or firm");
  card = (await call("GET", "/admin/catalog/sheet", team.token)).body.data;
  assert(card.suggest_text.startsWith("Suggestions sent to the sheet"), card.suggest_text);
  // Sent once: the next run sends nothing new; the script refusing is said
  const n = posts.length;
  await pool.query("update jobs set idempotency_key = idempotency_key || ':done' || id where kind = 'catalog_sheet_sync'");
  await worker();
  assertEquals(posts.length, n, "nothing new, nothing sent");
  await pool.query("insert into firm_tools (org_id, name, url, source, added_by) values ($1, $2, '', 'pasted', $3)", [org, "Other Sheetsuggest " + RUN, att.id]);
  scriptAnswer = { ok: false, reason: "bad_signature" };
  await pool.query("update jobs set idempotency_key = idempotency_key || ':done' || id where kind = 'catalog_sheet_sync'");
  await worker();
  card = (await call("GET", "/admin/catalog/sheet", team.token)).body.data;
  assert(card.suggest_text.includes("bad_signature"), card.suggest_text);
  scriptAnswer = { ok: true };
});

Deno.test("the hourly job: one per period, and running it twice changes nothing", async () => {
  await pool.query("update jobs set idempotency_key = idempotency_key || ':done' || id where kind = 'catalog_sheet_sync'");
  await pool.query("select dela_maybe_queue_catalog_sheet()");
  await pool.query("select dela_maybe_queue_catalog_sheet()");
  assertEquals((await pool.query("select count(*)::int n from jobs where kind = 'catalog_sheet_sync' and status = 'queued'")).rows[0].n, 1);
  const v = await versions(), reads = googleReads;
  await worker();
  assert(googleReads > reads, "the job read the sheet");
  assertEquals((await pool.query("select count(*)::int n from jobs where kind = 'catalog_sheet_sync' and status = 'queued'")).rows[0].n, 0, "and is done");
  await pool.query("update jobs set idempotency_key = idempotency_key || ':done' || id where kind = 'catalog_sheet_sync'");
  await worker();
  assertEquals(await versions(), v, "an unchanged sheet read twice makes no version");
});

Deno.test("teardown", async () => {
  // The other suites run without a sheet
  for (const [k, v] of Object.entries(before)) await pool.query("update settings set value = $2::jsonb where key = $1", [k, v]);
  await pool.query("update jobs set status = 'canceled' where kind = 'catalog_sheet_sync' and status in ('queued', 'delayed')");
  await pool.end();
});
