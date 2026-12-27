// Step 144 (docs/briefs/step-144-community-hub.md): the new Community through the real handler and the local test
// database. The page's frame for each kind of member, the lists with their filters and search, a discussion read by
// its id, editing your own post (cleaned of contact details and checked for sensitive data like a new post), marking
// the answer, and a member of another space refused on every route.
//   deno test -A supabase/functions/api/community_hub_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const deps: Deps = { rpc, env: (k) => ({ AI_KEY_ENCRYPTION_SECRET: "hub-test-secret-0123456789", DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: (async () => new Response("{}", { status: 404 })) as typeof fetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const BD = await numberBlock();
type M = { token: string; id: string };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `hub${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id };
}
const rid = () => "req-" + crypto.randomUUID();
const tag = "hub" + BD; // words only this file's discussions hold
let att: M, fl: M, own: M, mem: M;
let was: Array<{ key: string; state: string }> = [];
let t1 = "", t3 = "", r1 = "";

Deno.test("setup: an attorney, a freelancer, an agency owner and their team member", async () => {
  was = (await pool.query("select key, state from feature_switches where key in ('community', 'community_hub', 'agency_team', 'client_details_allowed')")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('community', 'agency_team', 'client_details_allowed')");
  await pool.query("update feature_switches set state = 'off' where key = 'community_hub'");
  att = await member(1, "att_pro", "Ann Attorney"); fl = await member(2, "fl_plus", "Fay Freelancer"); own = await member(3, "fl_business", "Olga Owner"); mem = await member(4, "fl_free", "Mia Member");
  const org = (await one("select dela_agency_ensure($1) id", [own.id])).id;
  assert(org, "the Business freelancer has an agency");
  await pool.query("insert into org_members (org_id, person_id, member_role, status) values ($1, $2, 'member', 'active')", [org, mem.id]);
});

Deno.test("with the switch off the new page is closed and the old routes still answer", async () => {
  assertEquals((await call("GET", "/community/hub", att.token)).body.on, false);
  assertEquals((await call("GET", "/community/hub/topics", att.token)).body.reason, "not_open");
  assertEquals((await call("POST", "/community/edit", att.token, { topic_id: crypto.randomUUID(), title: "A fine title", body: "x" })).body.reason, "not_open");
  assertEquals((await call("POST", "/community/solve", att.token, { topic_id: crypto.randomUUID() })).body.reason, "not_open");
  const old = await call("GET", "/community", att.token);
  assertEquals(old.body.boards.map((b: { key: string }) => b.key), ["everyone", "attorneys", "help"], "today's boards are unchanged");
  assertEquals((await call("GET", "/me", att.token)).body.me?.switches?.community_hub, false, "the page is told the switch is off");
});

Deno.test("the frame: each kind of member gets their spaces", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = 'community_hub'");
  const names = async (m: M) => (await call("GET", "/community/hub", m.token)).body.spaces.map((x: { name: string }) => x.name);
  assertEquals(await names(att), ["Everyone", "Attorney Room", "Help with Lawfecta"]);
  assertEquals(await names(fl), ["Everyone", "Freelancer Lounge", "Help with Lawfecta"]);
  assertEquals(await names(own), ["Everyone", "Freelancer Lounge", "Agency Owners Lounge", "Help with Lawfecta"]);
  assertEquals(await names(mem), ["Everyone", "Freelancer Lounge", "Help with Lawfecta"], "a team member has no owners' lounge");
  const h = (await call("GET", "/community/hub", own.token)).body;
  assertEquals([h.on, h.agency_owner, h.team, h.open_reports], [true, true, false, null]);
});

Deno.test("posting, the lists, the filters and search", async () => {
  const p1 = await call("POST", "/community/post", att.token, { board: "everyone", title: `Briefing a freelancer ${tag}`, body: "What goes in your first message?", request_id: rid() });
  assertEquals(p1.body.ok, true); t1 = p1.body.id;
  const p3 = await call("POST", "/community/post", own.token, { board: "agency_owners", title: `Quality checks ${tag}`, body: "How do you document them?", request_id: rid() });
  assertEquals(p3.body.ok, true, "the owner posts in the lounge"); t3 = p3.body.id;
  assertEquals((await call("POST", "/community/post", mem.token, { board: "agency_owners", title: `Let me in ${tag}`, body: "x", request_id: rid() })).body.reason, "not_found", "a team member cannot");
  assertEquals((await call("POST", "/community/post", att.token, { board: "agency_owners", title: `Let me in ${tag}`, body: "x", request_id: rid() })).body.reason, "not_found", "an attorney cannot");
  const list = (await call("GET", `/community/hub/topics?q=${tag}`, fl.token)).body;
  assertEquals(list.ok, true);
  assertEquals(list.topics.map((x: { id: string }) => x.id), [t1], "a freelancer's search holds Everyone and not the owners' lounge");
  assertEquals([list.topics[0].board_name, list.topics[0].needs_answer, list.topics[0].solved, list.topics[0].author.role, list.topics[0].mine], ["Everyone", true, false, "Attorney", false]);
  assertEquals((await call("GET", `/community/hub/topics?q=${tag}`, own.token)).body.total, 2, "the owner's search holds both");
  assertEquals((await call("GET", `/community/hub/topics?q=${tag}`, mem.token)).body.total, 1, "the team member's does not");
  assertEquals((await call("GET", "/community/hub/topics?board=agency_owners", fl.token)).body.reason, "not_found");
  assertEquals((await call("GET", "/community/hub/topics?board=attorneys", fl.token)).body.reason, "not_found");
  assertEquals((await call("GET", `/community/hub/topic?id=${t3}`, mem.token)).body.reason, "not_found", "nor open it by its id");
  assertEquals((await call("POST", "/community/reply", mem.token, { topic_id: t3, body: "hello", request_id: rid() })).body.reason, "not_found", "nor answer it");
  assertEquals((await call("POST", "/community/report", mem.token, { topic_id: t3, reason: "x" })).body.reason, "not_found", "nor report it");
  assertEquals((await call("GET", `/community/hub/topics?q=${tag}&filter=unanswered`, fl.token)).body.total, 1);
  assertEquals((await call("GET", `/community/hub/topics?q=${tag}&filter=solved`, fl.token)).body.total, 0);
  assertEquals((await call("GET", `/community/hub/topics?q=${encodeURIComponent("%")}${tag}`, fl.token)).body.total, 0, "a percent sign is plain text");
  assertEquals((await call("GET", "/community/hub/topic?id=not-an-id", fl.token)).status >= 400, true, "an id that is no id is refused");
});

Deno.test("a reply, the answer, and who may mark it", async () => {
  const r = await call("POST", "/community/reply", fl.token, { topic_id: t1, body: "A short goal, the deadline and one example.", request_id: rid() });
  assertEquals(r.body.ok, true); r1 = r.body.id;
  assertEquals((await call("POST", "/community/solve", fl.token, { topic_id: t1, reply_id: r1 })).body.reason, "not_yours", "the member who answered cannot mark their own answer");
  assertEquals((await call("POST", "/community/solve", mem.token, { topic_id: t3, reply_id: r1 })).body.reason, "not_found", "a discussion the member cannot read");
  const s = await call("POST", "/community/solve", att.token, { topic_id: t1, reply_id: r1 });
  assertEquals([s.body.ok, s.body.solved], [true, true]);
  const t = (await call("GET", `/community/hub/topic?id=${t1}`, fl.token)).body;
  assertEquals([t.topic.solved, t.topic.answer, t.replies[0].is_answer, t.replies[0].can_edit, t.topic.can_edit, t.topic.can_solve], [true, r1, true, true, false, false]);
  assertEquals((await call("GET", `/community/hub/topics?q=${tag}&filter=solved`, fl.token)).body.topics.map((x: { id: string }) => x.id), [t1]);
  assertEquals((await call("GET", `/community/hub/topics?q=${tag}&filter=unanswered`, fl.token)).body.total, 0);
  assertEquals((await one("select count(*)::int n from notifications where person_id = $1 and title = 'Your reply was marked as the answer'", [fl.id])).n, 1);
  const off = await call("POST", "/community/solve", att.token, { topic_id: t1 });
  assertEquals([off.body.ok, off.body.solved], [true, false], "the author takes the mark back");
});

Deno.test("editing: your own post only, cleaned and checked like a new one", async () => {
  assertEquals((await call("POST", "/community/edit", fl.token, { topic_id: t1, title: "Taken over", body: "Mine now" })).body.reason, "not_found", "someone else's discussion");
  assertEquals((await call("POST", "/community/edit", att.token, { reply_id: r1, body: "Changed by the asker" })).body.reason, "not_found", "someone else's reply");
  assertEquals((await call("POST", "/community/edit", att.token, { topic_id: t1, title: "Hi", body: "Still here" })).body.reason, "title_needed");
  const e = await call("POST", "/community/edit", att.token, { topic_id: t1, title: `Briefing a new freelancer ${tag}`, body: "What goes in your first message? Write to me at ann@example.com or 555-201-3344." });
  assertEquals(e.body.ok, true);
  assert(e.body.removed?.words, "the member is told contact details were taken out");
  const row = await one("select title, body, edited_at from community_topics where id = $1", [t1]);
  assert(!/ann@example\.com/.test(row.body) && !/555-201-3344/.test(row.body), "the saved words hold no email or phone");
  assert(row.edited_at, "the discussion is marked as edited");
  assertEquals((await one("select old_title, old_body from community_edits where topic_id = $1", [t1])).old_body, "What goes in your first message?", "the earlier words are kept");
  const sd = await call("POST", "/community/edit", fl.token, { reply_id: r1, body: "My SSN is 123-45-6789" });
  assertEquals(sd.body.reason, "sensitive_data", "sensitive data stops an edit as it stops a post");
  assertEquals((await one("select body from community_replies where id = $1", [r1])).body, "A short goal, the deadline and one example.", "and nothing was saved");
  const er = await call("POST", "/community/edit", fl.token, { reply_id: r1, body: "A short goal, the deadline, and one good example." });
  assertEquals(er.body.ok, true);
  const t = (await call("GET", `/community/hub/topic?id=${t1}`, att.token)).body;
  assertEquals([t.replies[0].body, !!t.replies[0].edited_at, !!t.topic.edited_at, t.topic.can_edit, t.topic.can_solve], ["A short goal, the deadline, and one good example.", true, true, true, true]);
});

Deno.test("cleanup", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  await pool.end();
});
