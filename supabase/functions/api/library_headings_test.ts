// Step 127: headings in the Library (docs/briefs/step-127-library-headings.md). GET /library with the switch
// library_headings on and off, POST /library/headings, /library/headings/items, /library/headings/take-out,
// /library/headings/order and /library/headings/remove.
// Run: deno test -A supabase/functions/api/library_headings_test.ts   (after tools/dbtest.sh)
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { headingNote, headingTitle, idList } from "./lib/library/headings.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";

const ENV: Record<string, string> = { BD_SHARED_SECRET: "x".repeat(40), DELA_ORIGINS: "https://lawfecta.com" };
const deps: Deps = { rpc, env: (k) => ENV[k] ?? "", fetch: (() => { throw new Error("no outside calls"); }) as typeof fetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
  }), deps);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const RUN = Date.now() % 1000000;
async function member(n: number): Promise<{ token: string; id: string }> {
  const bd = 8_700_000 + RUN * 10 + n;
  const id = (await pool.query("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Headings " + n, `lh${n}@test.invalid`])).rows[0].id;
  await pool.query("select dela_ensure_side($1, 'attorney', 'att_free', 'staff_grant')", [id]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, 'attorney', 1, now() + interval '1 hour')", [await sessionHash(token), id]);
  return { token, id };
}
async function playbook(org: string, by: string, title: string, area = "client_intake") {
  const id = (await pool.query("insert into playbooks (org_id, title, request_id, created_by, completeness, area_key) values ($1, $2, $3, $4, 100, $5) returning id",
    [org, title, crypto.randomUUID(), by, area])).rows[0].id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [id, JSON.stringify({ title }), by]);
  return id as string;
}
const setSwitches = (areas: string, headings: string) => Promise.all([
  pool.query("update feature_switches set state = $1 where key = 'library_areas'", [areas]),
  pool.query("update feature_switches set state = $1 where key = 'library_headings'", [headings]),
]);

let own = { token: "", id: "" }, ed = { token: "", id: "" }, vw = { token: "", id: "" }, other = { token: "", id: "" }, org = "", otherOrg = "";
let saved: Record<string, string> = {};
let p1 = "", p2 = "", p3 = "", px = "", h1 = "", h2 = "";
Deno.test("setup", async () => {
  saved = Object.fromEntries((await pool.query("select key, state from feature_switches where key in ('playbook_library', 'library_areas', 'library_headings', 'playbook_container')")).rows.map((r: any) => [r.key, r.state]));
  await pool.query("update feature_switches set state = 'everyone' where key = 'playbook_library'");
  // Step 127 as it is with step 131's playbook_container off (one heading per document), whatever the switch was
  // (AI review of step 131); teardown puts it back
  await pool.query("update feature_switches set state = 'off' where key = 'playbook_container'");
  [own, ed, vw, other] = [await member(1), await member(2), await member(3), await member(4)];
  org = (await call("GET", "/library", own.token)).body.org_id;
  otherOrg = (await call("GET", "/library", other.token)).body.org_id;
  assert(org && otherOrg && org !== otherOrg);
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member'), ($1, $3, 'member') on conflict do nothing", [org, ed.id, vw.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $4), ($1, $3, 'viewer', $4)", [org, ed.id, vw.id, own.id]);
  p1 = await playbook(org, own.id, "New client intake");
  p2 = await playbook(org, own.id, "Conflict check");
  p3 = await playbook(org, own.id, "Open a matter", "matter_management");
  px = await playbook(otherOrg, other.id, "Other firm's playbook");
});

Deno.test("pure helpers: names, notes and id lists", () => {
  assertEquals(headingTitle("  New   client\nintake "), "New client intake");
  assertEquals([headingTitle(5), headingNote(null), headingNote(" Run  these in order ")], ["", "", "Run these in order"]);
  const a = crypto.randomUUID(), b = crypto.randomUUID().toUpperCase();
  assertEquals(idList([a, b]), [a, b.toLowerCase()]);
  assertEquals([idList("x"), idList([a, "nope"]), idList([a, 3]), idList(new Array(501).fill(a))], [null, null, null, null]);
  assertEquals(idList([]), []);
});

Deno.test("switch off: no headings in the list, and nothing can be made", async () => {
  await setSwitches("everyone", "off");
  const L = (await call("GET", "/library?org=" + org, own.token)).body.list;
  assertEquals(L.headings_on, undefined);
  assertEquals(L.headings, undefined);
  const r = await call("POST", "/library/headings", own.token, { org_id: org, title: "Intake", request_id: "x1" });
  assertEquals(r.body.reason, "headings_off");
});

Deno.test("headings need the new Library: with library_areas off the list has none", async () => {
  await setSwitches("off", "everyone");
  const L = (await call("GET", "/library?org=" + org, own.token)).body.list;
  assertEquals(L.headings_on, undefined);
});

Deno.test("an editor makes a heading, once, and the list carries it", async () => {
  await setSwitches("everyone", "everyone");
  let r = await call("POST", "/library/headings", vw.token, { org_id: org, title: "Intake", request_id: "v1" });
  assertEquals(r.body.reason, "not_allowed");
  r = await call("POST", "/library/headings", own.token, { org_id: org, title: "Intake", area_key: "bad key!", request_id: "b1" });
  assertEquals(r.body.reason, "bad_area");
  r = await call("POST", "/library/headings", own.token, { org_id: org, title: "   ", request_id: "e1" });
  assertEquals(r.body.reason, "title_needed");
  // Sensitive data in a heading name or description is refused, and nothing is saved
  r = await call("POST", "/library/headings", ed.token, { org_id: org, title: "Intake for SSN 123-45-6789", request_id: "s1" });
  assertEquals(r.body.reason, "sensitive_data");
  r = await call("POST", "/library/headings", ed.token, { org_id: org, title: "Intake", description: "password: hunter22", request_id: "s2" });
  assertEquals(r.body.reason, "sensitive_data");
  assertEquals((await pool.query("select count(*)::int n from library_headings where org_id = $1", [org])).rows[0].n, 0);
  const body = { org_id: org, title: " New  client intake ", description: "Run these in order", area_key: "client_intake", request_id: "rq-" + RUN };
  r = await call("POST", "/library/headings", ed.token, body);
  assert(r.body.ok && r.body.changed, JSON.stringify(r.body));
  h1 = r.body.id;
  r = await call("POST", "/library/headings", ed.token, body);
  assert(r.body.ok && !r.body.changed && r.body.id === h1, "a double click makes it once");
  const L = (await call("GET", "/library?org=" + org, vw.token)).body.list;
  assertEquals(L.headings_on, true);
  assertEquals(L.headings.length, 1);
  assertEquals([L.headings[0].title, L.headings[0].description, L.headings[0].area_key, L.headings[0].items], ["New client intake", "Run these in order", "client_intake", []]);
  // Another firm sees none of it, and cannot touch it
  assertEquals((await call("GET", "/library", other.token)).body.list.headings, []);
  r = await call("POST", "/library/headings", other.token, { org_id: org, title: "Mine", request_id: "o1" });
  assertEquals(r.body.reason, "not_found");
});

Deno.test("steps in order: add, move, stale page, other firm", async () => {
  let H = (await call("GET", "/library?org=" + org, ed.token)).body.list.headings[0];
  let r = await call("POST", "/library/headings/items", ed.token, { org_id: org, id: h1, items: [p1, p2, p3], expected: H.updated_at });
  assert(r.body.ok && r.body.changed, JSON.stringify(r.body));
  assertEquals(r.body.headings[0].items, [p1, p2, p3]);
  // The page that still has the old time is refused, with the saved order
  r = await call("POST", "/library/headings/items", ed.token, { org_id: org, id: h1, items: [p3, p2, p1], expected: H.updated_at });
  assertEquals(r.body.reason, "stale");
  assertEquals(r.body.headings[0].items, [p1, p2, p3]);
  H = r.body.headings[0];
  r = await call("POST", "/library/headings/items", ed.token, { org_id: org, id: h1, items: [p2, p1, p3], expected: H.updated_at });
  assertEquals(r.body.headings[0].items, [p2, p1, p3]);
  r = await call("POST", "/library/headings/items", vw.token, { org_id: org, id: h1, items: [p1], expected: r.body.headings[0].updated_at });
  assertEquals(r.body.reason, "not_allowed");
  H = (await call("GET", "/library?org=" + org, ed.token)).body.list.headings[0];
  r = await call("POST", "/library/headings/items", ed.token, { org_id: org, id: h1, items: [p1, px], expected: H.updated_at });
  assertEquals(r.body.reason, "not_found");
  r = await call("POST", "/library/headings/items", ed.token, { org_id: org, id: h1, items: "p1", expected: H.updated_at });
  assertEquals(r.body.reason, "bad_request");
  // Grouping makes no version and keeps the area
  const v = (await pool.query("select count(*)::int as n from playbook_versions where playbook_id = $1", [p3])).rows[0].n;
  assertEquals(v, 1);
  assertEquals((await pool.query("select area_key from playbooks where id = $1", [p3])).rows[0].area_key, "matter_management");
});

Deno.test("a second heading, the order of headings, take out and remove", async () => {
  let r = await call("POST", "/library/headings", own.token, { org_id: org, title: "Matter opening", area_key: "matter_management", request_id: "rq2-" + RUN });
  h2 = r.body.id;
  const H2 = r.body.headings.find((h: any) => h.id === h2);
  r = await call("POST", "/library/headings/items", own.token, { org_id: org, id: h2, items: [p3], expected: H2.updated_at });
  assertEquals(r.body.headings.find((h: any) => h.id === h1).items, [p2, p1], "taken from the first heading");
  r = await call("POST", "/library/headings/order", own.token, { org_id: org, ids: [h2, h1] });
  assertEquals(r.body.headings.map((h: any) => h.id), [h2, h1]);
  r = await call("POST", "/library/headings/order", own.token, { org_id: org, ids: [] });
  assertEquals(r.body.reason, "bad_request");
  r = await call("POST", "/library/headings/take-out", ed.token, { org_id: org, playbooks: [p2] });
  assert(r.body.ok && r.body.taken_out === 1);
  assertEquals(r.body.headings.find((h: any) => h.id === h1).items, [p1]);
  r = await call("POST", "/library/headings/take-out", vw.token, { org_id: org, playbooks: [p1] });
  assertEquals(r.body.reason, "not_allowed");
  // Rename, then remove from an older page (refused) and from the current one
  let H = (await call("GET", "/library?org=" + org, own.token)).body.list.headings.find((h: any) => h.id === h1);
  r = await call("POST", "/library/headings", own.token, { org_id: org, id: h1, title: "Intake, in order", description: "", expected: H.updated_at });
  assert(r.body.ok && r.body.changed);
  r = await call("POST", "/library/headings/remove", own.token, { org_id: org, id: h1, expected: H.updated_at });
  assertEquals(r.body.reason, "stale");
  H = r.body.headings.find((h: any) => h.id === h1);
  r = await call("POST", "/library/headings/remove", own.token, { org_id: org, id: h1, expected: H.updated_at });
  assert(r.body.ok && r.body.changed);
  assertEquals(r.body.headings.map((h: any) => h.id), [h2]);
  assertEquals((await pool.query("select count(*)::int as n from playbooks where id = $1 and status <> 'deleted'", [p1])).rows[0].n, 1, "the playbook stays");
});

Deno.test("teardown", async () => {
  for (const [k, v] of Object.entries(saved)) await pool.query("update feature_switches set state = $1 where key = $2", [v, k]);
  await pool.end();
});
