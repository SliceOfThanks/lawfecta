// Step 109a: Library areas (docs/briefs/step-109a-library-areas.md). GET /library and GET /files with the switch
// library_areas on and off, POST /library/areas, POST /playbooks/area, POST /files/area and the approval gate.
// Run: deno test -A supabase/functions/api/library_areas_test.ts   (after tools/dbtest.sh)
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { AREA_KEYS, areaKey, changeTime, DEFAULT_AREAS, LIFECYCLE_AREA } from "./lib/library/areas.ts";
import { PLAIN_GROUPS } from "./lib/documents/cards.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { memberBlock } from "../../../tests/lib/bd_ids.ts";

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
const BD = await memberBlock(); // this file's own website member numbers (tests/lib/bd_ids.ts)
async function member(n: number): Promise<{ token: string; id: string }> {
  const bd = BD + n;
  const id = (await pool.query("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Areas " + n, `la${n}@test.invalid`])).rows[0].id;
  await pool.query("select dela_ensure_side($1, 'attorney', 'att_pro', 'staff_grant')", [id]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, 'attorney', 1, now() + interval '1 hour')", [await sessionHash(token), id]);
  return { token, id };
}
async function playbook(org: string, by: string, title: string, lifecycle = "") {
  const id = (await pool.query("insert into playbooks (org_id, title, request_id, created_by, lifecycle, completeness) values ($1, $2, $3, $4, $5, 100) returning id",
    [org, title, crypto.randomUUID(), by, lifecycle])).rows[0].id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [id, JSON.stringify({ title }), by]);
  return id as string;
}
// Step 113: every area starts on. The older cases below were written for a firm with four areas on, so the firm
// turns the other eight off itself (its own choice wins over the starting list).
const fourOnly = (o: string) => pool.query("insert into library_org_areas (org_id, area_key, enabled, retired_at) select $1, key, false, now() from library_area_catalog where key not in ('client_intake', 'matter_management', 'billing', 'firm_operations') on conflict (org_id, area_key) do update set enabled = false, retired_at = now()", [o]);
const setSwitch = (state: string) => pool.query("update feature_switches set state = $1 where key = 'library_areas'", [state]);
const pbOf = (L: Record<string, any>, id: string) => (L.playbooks as Array<Record<string, any>>).find((p) => p.id === id)!;

let own = { token: "", id: "" }, ed = { token: "", id: "" }, vw = { token: "", id: "" }, other = { token: "", id: "" }, org = "", otherOrg = "", libState = "";
Deno.test("setup", async () => {
  libState = (await pool.query("select state from feature_switches where key = 'playbook_library'")).rows[0].state;
  await pool.query("update feature_switches set state = 'everyone' where key = 'playbook_library'");
  [own, ed, vw, other] = [await member(1), await member(2), await member(3), await member(4)];
  org = (await call("GET", "/library", own.token)).body.org_id;
  otherOrg = (await call("GET", "/library", other.token)).body.org_id;
  assert(org && otherOrg && org !== otherOrg);
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member'), ($1, $3, 'member') on conflict do nothing", [org, ed.id, vw.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $4), ($1, $3, 'viewer', $4)", [org, ed.id, vw.id, own.id]);
});

Deno.test("pure helpers: keys, the old-category map and change times", () => {
  assertEquals(AREA_KEYS.length, 12);
  assertEquals(DEFAULT_AREAS, [...AREA_KEYS], "step 113: all twelve start on");
  for (const k of ["client_intake", "matter_management", "billing", "firm_operations", "people_training", "technology_security", "marketing", "risk_compliance"]) assert((AREA_KEYS as readonly string[]).includes(k), "the older key is kept: " + k);
  assertEquals(Object.keys(LIFECYCLE_AREA).sort(), Object.keys(PLAIN_GROUPS).sort());
  assertEquals([areaKey(" Billing "), areaKey(""), areaKey(null), areaKey("bad key!"), areaKey(5)], ["billing", "", "", null, null]);
  assertEquals([changeTime("2026-12-08T10:00:00.123456+00:00"), changeTime("soon"), changeTime(3)], ["2026-12-08T10:00:00.123456+00:00", null, null]);
});

Deno.test("the database backfill uses the same map as LIFECYCLE_AREA", async () => {
  const ids: Record<string, string> = {};
  for (const l of Object.keys(LIFECYCLE_AREA)) ids[l] = await playbook(org, own.id, "Backfill " + l, l);
  await pool.query("select dela_lib_area_backfill()");
  for (const [l, id] of Object.entries(ids)) {
    const r = (await pool.query("select area_key, area_method, area_from from playbooks where id = $1", [id])).rows[0];
    assertEquals([r.area_key, r.area_method, r.area_from], [LIFECYCLE_AREA[l], "migrated", PLAIN_GROUPS[l]], l);
  }
});

Deno.test("switch off: GET /library and GET /files are as before, and the routes are refused", async () => {
  await setSwitch("off");
  const L = (await call("GET", "/library", own.token)).body.list;
  assertEquals([L.areas, L.areas_on, L.playbooks[0].area_key], [undefined, undefined, undefined]);
  const F = (await call("GET", "/files", own.token)).body;
  assertEquals(F.areas_on, undefined);
  assertEquals((await call("POST", "/library/areas", own.token, { org_id: org, key: "marketing", enabled: true })).body.reason, "areas_off");
  const id = await playbook(org, own.id, "No area yet");
  assertEquals((await call("POST", "/playbooks/area", own.token, { id, key: "billing", expected: new Date().toISOString() })).body.reason, "areas_off");
  assertEquals((await call("POST", "/files/area", own.token, { id: crypto.randomUUID(), key: "billing" })).body.reason, "areas_off");
  // Approval without an area works as before
  assertEquals((await call("POST", "/playbooks/status", own.token, { id, action: "approve" })).body.ok, true);
});

Deno.test("switch on: GET /library carries the areas and each playbook's area", async () => {
  await setSwitch("everyone");
  const pb = await playbook(org, own.id, "Intake call", "INT");
  await pool.query("select dela_lib_area_backfill()");
  const L12 = (await call("GET", "/library", own.token)).body.list;
  assertEquals(L12.areas.map((a: { key: string }) => a.key), [...AREA_KEYS], "a firm with nothing saved gets the twelve areas in order");
  assertEquals(L12.areas.map((a: { label: string }) => a.label), ["Client intake & engagement", "Matter management", "Legal research & drafting", "Billing & finance", "Firm operations", "HR & training", "Marketing & business development", "IT & systems", "Discovery & litigation", "Filings & deadlines", "Transactions & closings", "Risk & compliance"]);
  assert(L12.areas.every((a: { enabled: boolean }) => a.enabled === true), "all on");
  await fourOnly(org);
  const L = (await call("GET", "/library", own.token)).body.list;
  assertEquals(L.areas_on, true);
  assertEquals(L.areas.map((a: { key: string }) => a.key), ["client_intake", "matter_management", "billing", "firm_operations"]);
  const a0 = L.areas[0];
  assertEquals(Object.keys(a0).sort(), ["description", "enabled", "examples", "files", "key", "label", "playbooks", "retired", "sort"]);
  assertEquals([a0.label, a0.enabled, a0.retired], ["Client intake & engagement", true, false]);
  assertEquals([pbOf(L, pb).area_key, pbOf(L, pb).area_method, pbOf(L, pb).area_from], ["client_intake", "migrated", "Client intake"]);
  assert("doc_type" in pbOf(L, pb), "the document type is in the list");
  // A reader gets the same areas and rows, without counts
  const R = (await call("GET", "/library?org=" + org, vw.token)).body;
  assertEquals(R.org_id, org);
  assertEquals(R.list.areas.map((a: { key: string }) => a.key), L.areas.map((a: { key: string }) => a.key));
  assertEquals(R.list.areas[0].playbooks, undefined);
  assertEquals(pbOf(R.list, pb).area_key, "client_intake");
});

Deno.test("POST /library/areas: administrator only, unknown key, idempotent, last area kept", async () => {
  const lib = (await call("GET", "/library?org=" + org, ed.token)).body;
  assertEquals(lib.org_id, org);
  assert(lib.list.areas[0].playbooks === undefined, "an editor sees no counts");
  assertEquals((await call("POST", "/library/areas", ed.token, { org_id: org, key: "marketing", enabled: true })).body.reason, "administrator_only");
  assertEquals((await call("POST", "/library/areas", other.token, { org_id: org, key: "marketing", enabled: true })).body.reason, "not_found");
  assertEquals((await call("POST", "/library/areas", own.token, { org_id: org, key: "astrology", enabled: true })).body.reason, "bad_area");
  assertEquals((await call("POST", "/library/areas", own.token, { org_id: org, key: "bad key", enabled: true })).body.reason, "bad_area");
  assertEquals((await call("POST", "/library/areas", own.token, { org_id: org, key: "marketing", enabled: "yes" })).status, 400);
  const on = (await call("POST", "/library/areas", own.token, { org_id: org, key: "marketing", enabled: true })).body;
  assertEquals([on.ok, on.changed, on.enabled, on.playbooks, on.files], [true, true, true, 0, 0]);
  assertEquals((await call("POST", "/library/areas", own.token, { org_id: org, key: "marketing", enabled: true })).body.changed, false);
  for (const k of ["client_intake", "matter_management", "billing", "firm_operations"]) await call("POST", "/library/areas", own.token, { org_id: org, key: k, enabled: false });
  assertEquals((await call("POST", "/library/areas", own.token, { org_id: org, key: "marketing", enabled: false })).body.reason, "last_area");
  for (const k of ["client_intake", "matter_management", "billing", "firm_operations"]) await call("POST", "/library/areas", own.token, { org_id: org, key: k, enabled: true });
  // Client intake was off while a playbook used it; it is listed again as enabled
  const keys = (await call("GET", "/library", own.token)).body.list.areas.map((a: { key: string }) => a.key);
  assertEquals(keys, ["client_intake", "matter_management", "billing", "firm_operations", "marketing"]);
});

Deno.test("POST /playbooks/area: edit access, enabled area, stale guard, no new version, and the approval gate", async () => {
  const id = await playbook(org, own.id, "Open a matter");
  const before = pbOf((await call("GET", "/library?org=" + org, ed.token)).body.list, id);
  assertEquals(before.area_key, null);
  const expected = before.updated_at;
  assertEquals((await call("POST", "/playbooks/area", vw.token, { id, key: "matter_management", expected })).body.reason, "not_allowed");
  assertEquals((await call("POST", "/playbooks/area", other.token, { id, key: "matter_management", expected })).body.reason, "not_found");
  assertEquals((await call("POST", "/playbooks/area", ed.token, { id, key: "risk_compliance", expected })).body.reason, "area_not_enabled");
  assertEquals((await call("POST", "/playbooks/area", ed.token, { id, key: "nope!", expected })).body.reason, "bad_area");
  assertEquals((await call("POST", "/playbooks/area", ed.token, { id, key: "billing" })).body.reason, "stale");
  assertEquals((await call("POST", "/playbooks/area", ed.token, { id: "x", key: "billing", expected })).status, 400);
  // Approval is refused while it has no area
  assertEquals((await call("POST", "/playbooks/status", own.token, { id, action: "approve" })).body.reason, "needs_area");
  const ok = (await call("POST", "/playbooks/area", ed.token, { id, key: "matter_management", expected })).body;
  assertEquals([ok.ok, ok.changed, ok.area_key, ok.area_method], [true, true, "matter_management", "manual"]);
  assertEquals((await call("POST", "/playbooks/area", ed.token, { id, key: "matter_management", expected })).body.changed, false);
  const stale = (await call("POST", "/playbooks/area", ed.token, { id, key: "billing", expected })).body;
  assertEquals([stale.reason, stale.area_key], ["stale", "matter_management"]);
  assertEquals((await pool.query("select count(*)::int as n from playbook_versions where playbook_id = $1", [id])).rows[0].n, 1);
  // The list shows the new area
  assertEquals(pbOf((await call("GET", "/library?org=" + org, vw.token)).body.list, id).area_key, "matter_management");
  assertEquals((await call("POST", "/playbooks/status", own.token, { id, action: "approve" })).body.ok, true);
  const L = (await call("GET", "/library", own.token)).body.list;
  assertEquals([pbOf(L, id).status, pbOf(L, id).area_key], ["approved", "matter_management"]);
  // An approved playbook moves area without a new approval, and cannot lose it
  const r = (await call("POST", "/playbooks/area", own.token, { id, key: "billing", expected: pbOf(L, id).updated_at })).body;
  assertEquals([r.ok, r.area_key], [true, "billing"]);
  assertEquals((await call("POST", "/playbooks/area", own.token, { id, key: "", expected: r.updated_at })).body.reason, "needs_area");
  assertEquals(pbOf((await call("GET", "/library", own.token)).body.list, id).status, "approved");
});

Deno.test("POST /playbooks/area carried: method carried, no expected needed, never over an area it has", async () => {
  const id = await playbook(org, own.id, "Started from New playbook");
  const c = (await call("POST", "/playbooks/area", own.token, { id, key: "billing", carried: true })).body;
  assertEquals([c.ok, c.changed, c.area_key, c.area_method], [true, true, "billing", "carried"]);
  // A second carry, or one onto a playbook a person gave an area, changes nothing
  const again = (await call("POST", "/playbooks/area", own.token, { id, key: "client_intake", carried: true })).body;
  assertEquals([again.ok, again.changed, again.kept, again.area_key], [true, false, true, "billing"]);
  const id2 = await playbook(org, own.id, "Chosen by hand");
  const exp = pbOf((await call("GET", "/library?org=" + org, own.token)).body.list, id2).updated_at;
  assertEquals((await call("POST", "/playbooks/area", own.token, { id: id2, key: "matter_management", expected: exp })).body.area_method, "manual");
  assertEquals((await call("POST", "/playbooks/area", own.token, { id: id2, key: "billing", carried: true })).body.kept, true);
  const rows = (await pool.query("select id, area_key, area_method from playbooks where id = any($1) order by title", [[id, id2]])).rows;
  assertEquals(rows.map((r: Record<string, unknown>) => [r.area_key, r.area_method]), [["matter_management", "manual"], ["billing", "carried"]]);
  // The same checks as any area change: a reader, another firm, an empty key
  assertEquals((await call("POST", "/playbooks/area", vw.token, { id: await playbook(org, own.id, "Reader try"), key: "billing", carried: true })).body.reason, "not_allowed");
  assertEquals((await call("POST", "/playbooks/area", other.token, { id, key: "billing", carried: true })).body.reason, "not_found");
  assertEquals((await call("POST", "/playbooks/area", own.token, { id, key: "", carried: true })).body.reason, "bad_area");
});

Deno.test("GET /files names the firm its files belong to (switch on), so another firm's Library does not show them", async () => {
  const F = (await call("GET", "/files", own.token)).body;
  assertEquals(F.org_id, org);
  // The editor's own files belong to the editor's own firm: the ID of that firm, not only "a different one"
  const edOrg = (await pool.query("select dela_side_org($1, 'attorney') o", [ed.id])).rows[0].o;
  assert(edOrg && edOrg !== org);
  assertEquals((await call("GET", "/files", ed.token)).body.org_id, edOrg);
});

Deno.test("every action re-checks permission: an editor whose Library role was removed can no longer change an area", async () => {
  const id = await playbook(org, own.id, "Role removed");
  const t = (await pool.query("select to_json(updated_at) #>> '{}' t from playbooks where id = $1", [id])).rows[0].t;
  await pool.query("update library_roles set removed_at = now() where org_id = $1 and person_id = $2", [org, ed.id]);
  try {
    assertEquals((await call("POST", "/playbooks/area", ed.token, { id, key: "billing", expected: t })).body.reason, "not_found");
    assertEquals((await pool.query("select area_key from playbooks where id = $1", [id])).rows[0].area_key, null);
  } finally {
    await pool.query("update library_roles set removed_at = null where org_id = $1 and person_id = $2", [org, ed.id]);
  }
});

Deno.test("an agency owner uses the areas from the freelancer side; the attorney side of the same person does not reach them", async () => {
  const hiring = (await pool.query("select state from feature_switches where key = 'agency_hiring'")).rows[0].state;
  await pool.query("update feature_switches set state = 'everyone' where key = 'agency_hiring'");
  try {
    const bd = BD + 7;
    const id = (await pool.query("insert into people (bd_member_id, display_name, email) values ($1, 'Areas agency', 'la7@test.invalid') returning id", [bd])).rows[0].id;
    await pool.query("select dela_ensure_side($1, 'freelancer', 'fl_business', 'staff_grant')", [id]);
    await pool.query("select dela_ensure_side($1, 'attorney', 'att_pro', 'staff_grant')", [id]);
    await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
    const agency = (await pool.query("insert into organizations (kind, name, owner_person_id) values ('agency', 'Areas Agency LLC', $1) returning id", [id])).rows[0].id;
    const fl = "ds_test_" + crypto.randomUUID(), att = "ds_test_" + crypto.randomUUID();
    await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $3, 'freelancer', 1, now() + interval '1 hour'), ($2, $3, 'attorney', 1, now() + interval '1 hour')",
      [await sessionHash(fl), await sessionHash(att), id]);
    const L = (await call("GET", "/library?org=" + agency, fl)).body;
    assertEquals([L.org_id, L.list.areas_on, L.list.areas.length, L.list.area_catalog.length], [agency, true, 12, 12]);
    await fourOnly(agency);
    assertEquals((await call("POST", "/library/areas", fl, { org_id: agency, key: "marketing", enabled: true })).body.changed, true);
    const pb = await playbook(agency, id, "Agency playbook");
    const t = (await pool.query("select to_json(updated_at) #>> '{}' t from playbooks where id = $1", [pb])).rows[0].t;
    // The attorney side of the same person: the agency's Library is not there, and its records cannot be changed
    assertEquals((await call("GET", "/library?org=" + agency, att)).body.org_id !== agency, true);
    assertEquals((await call("POST", "/library/areas", att, { org_id: agency, key: "risk_compliance", enabled: true })).body.reason, "not_found");
    assertEquals((await call("POST", "/playbooks/area", att, { id: pb, key: "marketing", expected: t })).body.reason, "not_found");
    const r = (await call("POST", "/playbooks/area", fl, { id: pb, key: "marketing", expected: t })).body;
    assertEquals([r.ok, r.changed, r.area_key], [true, true, "marketing"]);
  } finally {
    // Leave no agency behind: other suites look for "the" agency. History is append-only, so the test firm is closed
    // and stops being an agency instead of being deleted.
    await pool.query("update organizations set kind = 'firm', status = 'closed' where kind = 'agency' and name = 'Areas Agency LLC'");
    assertEquals((await pool.query("select count(*)::int n from organizations where kind = 'agency' and name = 'Areas Agency LLC'")).rows[0].n, 0);
    await pool.query("update feature_switches set state = $1 where key = 'agency_hiring'", [hiring]);
  }
});

Deno.test("POST /files/area and GET /files with the switch on", async () => {
  const g = crypto.randomUUID();
  const fid = (await pool.query(`insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, uploaded_by, side, request_id, no_client_info_ticked_at)
    values ($1, $2, 1, true, 'Intake form.pdf', 'pdf', 100, $3, 'ready', $4, 'attorney', $5, now()) returning id`, [org, g, "la/" + g, own.id, crypto.randomUUID()])).rows[0].id;
  assertEquals((await call("POST", "/files/area", other.token, { id: fid, key: "client_intake" })).body.reason, "not_found");
  assertEquals((await call("POST", "/files/area", own.token, { id: fid, key: "risk_compliance" })).body.reason, "area_not_enabled");
  assertEquals((await call("POST", "/files/area", own.token, { id: fid, key: "%%" })).body.reason, "bad_area");
  const r = (await call("POST", "/files/area", own.token, { id: fid, key: "client_intake" })).body;
  assertEquals([r.ok, r.changed], [true, true]);
  const F = (await call("GET", "/files", own.token)).body;
  assertEquals(F.areas_on, true);
  assertEquals(F.files.find((f: { id: string }) => f.id === fid).area_key, "client_intake");
  assertEquals((await call("POST", "/files/area", own.token, { id: fid, key: "" })).body.changed, true);
  assertEquals((await call("GET", "/files", own.token)).body.files.find((f: { id: string }) => f.id === fid).area_key, null);
});

Deno.test("cleanup: the switches are left as they were found", async () => {
  await setSwitch("off");
  await pool.query("update feature_switches set state = $1 where key = 'playbook_library'", [libState]);
  await pool.end();
});
