// Step 119h, F10: the count the document page reads to decide whether a Library has a team for review
// (team_review.reviewers on GET /playbooks/get). It counts the owner and every Administrator and Editor who was not
// removed; Commenters and Viewers do not count. A count only, no names; someone with no role in the Library gets
// "not_found" and no count. Who may send for review or approve is not changed by it.
// Through the real api and database. Every switch this file changes is put back in "teardown".
// Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/doc_team_review_test.ts
import { assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const storage: Storage = { signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.reject(new Error("missing")), remove: () => Promise.resolve(), put: () => Promise.resolve() };
const deps: Deps = { rpc, env: (k) => ({ DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: (() => Promise.resolve(new Response("{}", { status: 404 }))) as typeof fetch, storage };
async function get(path: string, session: string) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method: "GET", headers: { origin: "https://lawfecta.com", "x-dela-session": session } }), deps);
  return { status: res.status, body: await res.json() };
}
// deno-lint-ignore no-explicit-any
const one = async (q: string, a: unknown[] = []): Promise<any> => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function member(k: number, name: string): Promise<M> {
  const bd = BD + k;
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `teamrev${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, 'attorney', $2, 'staff_grant')", [id, k === 1 ? "att_business" : "att_free"]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, 'attorney', 1, now() + interval '1 hour')", [await sessionHash(token), id]);
  return { token, id, bd };
}
const BODY = { schema: 2, type: "sop", title: "Close a matter", lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], purpose: "Close every matter the same way.", scope: "Every matter.", trigger: "The final invoice is paid.",
  steps: [{ text: "Check the trust balance.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } }], timing: "Within two business days.", done_when: "The matter is closed." };
const SWITCHES = ["document_standard", "playbook_library", "document_editor_v2"];
// deno-lint-ignore no-explicit-any
let was: any[] = [];
let owner: M, mate: M, outsider: M, org = "", pb = "";
const role = (r: string | null) => r === null
  ? pool.query("update library_roles set removed_at = now() where org_id = $1 and person_id = $2", [org, mate.id])
  : pool.query("insert into library_roles (org_id, person_id, role, guest, added_by) values ($1, $2, $3, $4, $5) on conflict (org_id, person_id) do update set role = excluded.role, guest = excluded.guest, removed_at = null", [org, mate.id, r, r === "commenter" || r === "viewer", owner.id]);
const reviewers = async (who: M) => { const r = await get("/playbooks/get?id=" + pb, who.token); return r.body.team_review ? r.body.team_review.reviewers : r.body.reason ?? null; };

Deno.test("setup", async () => {
  was = (await pool.query("select key, state from feature_switches where key = any ($1)", [SWITCHES])).rows;
  await pool.query("update feature_switches set state = 'everyone' where key = any ($1)", [SWITCHES]);
  owner = await member(1, "Olive Owner"); mate = await member(2, "Tessa Teammate"); outsider = await member(3, "Otto Outside");
  org = (await one("select dela_side_org($1, 'attorney') o", [owner.id])).o;
  pb = (await one("insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle) values ($1, 'Close a matter', 'draft', 1, 80, $2, $3, 'sop', 'INT') returning id", [org, "teamrev-" + RUN, owner.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [pb, JSON.stringify(BODY), owner.id]);
  await pool.query("insert into org_members (org_id, person_id, member_role, status) values ($1, $2, 'member', 'active') on conflict (org_id, person_id) do update set status = 'active'", [org, mate.id]);
});

Deno.test("the owner alone is one reviewer; a Commenter or a Viewer does not add one; an Editor or an Administrator does", async () => {
  assertEquals(await reviewers(owner), 1, "a Library with its owner only has one person who can change or approve a draft");
  await role("commenter");
  assertEquals(await reviewers(owner), 1, "a Commenter does not count");
  assertEquals(await reviewers(mate), 1, "the Commenter reads the same count");
  await role("viewer");
  assertEquals(await reviewers(owner), 1, "a Viewer does not count");
  await role("editor");
  assertEquals(await reviewers(owner), 2, "an Editor counts");
  assertEquals(await reviewers(mate), 2, "and reads the same count");
  await role("administrator");
  assertEquals(await reviewers(owner), 2, "an Administrator counts");
  await role(null);
  assertEquals(await reviewers(owner), 1, "someone who was removed no longer counts");
});

Deno.test("a guest of the Library who is an Editor or an Administrator counts as a reviewer", async () => {
  for (const r of ["editor", "administrator"]) {
    await pool.query("insert into library_roles (org_id, person_id, role, guest, added_by) values ($1, $2, $3, true, $4) on conflict (org_id, person_id) do update set role = excluded.role, guest = true, removed_at = null", [org, mate.id, r, owner.id]);
    assertEquals(await reviewers(owner), 2, "a guest " + r + " can read and change or approve a draft, so the Library has two reviewers");
  }
  await role(null);
  assertEquals(await reviewers(owner), 1, "and none once the guest is removed");
});

Deno.test("only a count is given, and only to someone with a role in the Library", async () => {
  await role("editor");
  const r = await get("/playbooks/get?id=" + pb, owner.token);
  assertEquals(r.body.team_review, { reviewers: 2 }, "the field holds the count and nothing else");
  assertEquals(await reviewers(outsider), "not_found", "another firm's member gets \"not_found\" and no count");
  await role(null);
  assertEquals(await reviewers(mate), "not_found", "and so does someone who was removed from the Library");
});

Deno.test("the count changes nothing about who may send for review or approve", async () => {
  // The owner works alone on the screen, and the server still takes "submit" from them, as before
  const sent = (await one("select dela_pb_status($1, $2, 'submit') r", [owner.id, pb])).r;
  assertEquals(sent.ok, true, "the server still accepts \"Send for review\" from a firm of one");
  assertEquals((await one("select status from playbooks where id = $1", [pb])).status, "in_review");
});

Deno.test("teardown", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  await pool.end();
});
