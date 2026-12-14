// Step 132 tests (docs/briefs/step-132-release-guard.md): a release must contain the code already live.
// On 2026-12-13 a release from an older copy of the code (2c500088) took step 125 off the site ten minutes after it went
// live (163f1831): GitHub's compare said "diverged". From step 132 dela_code_release refuses such a version. The answer
// comes from GitHub's compare page, asked by the worker (job code_check) and kept in code_ancestry for the live commit
// of that moment. dela_code_go_back is the deliberate way back, with a written reason, an Activity line and an alert.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/release_guard_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";

const RUN = (Date.now() % 1000000).toString(16).padStart(6, "0");
const WORKER = "test-worker-secret-guard-0123456789abcdef";
const sha = (c: string) => (RUN + c.repeat(40)).slice(0, 40);
const LIVE = sha("1"), AHEAD = sha("2"), BEHIND = sha("3"), DIVERGED = sha("4"), SAME = sha("5"), GONE = sha("6"), NEXT = sha("7"), OLD = sha("8");
// What the stand-in GitHub answers for compare <base>...<head>, by head
const ANSWER: Record<string, { status: string; ahead_by: number; behind_by: number }> = {
  [AHEAD]: { status: "ahead", ahead_by: 3, behind_by: 0 },
  [BEHIND]: { status: "behind", ahead_by: 0, behind_by: 4 },
  [DIVERGED]: { status: "diverged", ahead_by: 13, behind_by: 20 },
  [SAME]: { status: "identical", ahead_by: 0, behind_by: 0 },
  [NEXT]: { status: "ahead", ahead_by: 1, behind_by: 0 },
  [OLD]: { status: "behind", ahead_by: 0, behind_by: 9 },
};
let githubDown = false;
const asked: string[] = [];
const fakeFetch = (async (input: string | URL | Request) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.hostname !== "api.github.com") return new Response("{}", { status: 404 });
  if (githubDown) return new Response("down", { status: 503 });
  const m = url.pathname.match(/^\/repos\/owner\/repo\/compare\/([0-9a-f]{40})\.\.\.([0-9a-f]{40})$/);
  if (!m) return new Response("{}", { status: 404 });
  asked.push(m[1].slice(0, 7) + "..." + m[2].slice(0, 7));
  const a = ANSWER[m[2]];
  return a ? Response.json({ ...a, commits: [], files: [] }) : new Response(JSON.stringify({ message: "Not Found" }), { status: 404 });
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ DELA_WORKER_SECRET: WORKER, DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const live = async () => (await one("select value #>> '{}' v from settings where key = 'code_version'")).v as string;
// Releases and the go back are called the way a chat calls them: plain SQL
const release = async (c: string, note = "a test release") => (await one("select dela_code_release($1, $2) r", [c, note])).r as Record<string, any>;
const goBack = async (c: string, note: string) => (await one("select dela_code_go_back($1, $2) r", [c, note])).r as Record<string, any>;
async function work(times = 2) {
  for (let i = 0; i < times; i++) {
    await pool.query("update jobs set run_at = now() where status in ('queued', 'delayed') and kind = 'code_check'");
    await handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), deps);
  }
}
const setLive = async (c: string) => {
  // The test puts the site on a known commit by hand (the setting allows it; the Activity list notes it)
  await pool.query("update settings set value = to_jsonb($1::text) where key = 'code_version'", [c]);
};
let was: Array<{ key: string; value: unknown }> = [];

Deno.test("setup", async () => {
  await pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
  was = (await pool.query("select key, value from settings where key in ('code_version', 'code.source', 'code.repo')")).rows;
  await pool.query("update settings set value = '\"owner/repo\"' where key = 'code.repo'");
  // The guard holds whichever way the pages load their code; the copy rule is tested in code_store_test.ts
  await pool.query("update settings set value = '\"jsdelivr\"' where key = 'code.source'");
  await pool.query("update jobs set status = 'canceled' where kind = 'code_check' and status in ('queued', 'delayed')");
  await setLive(LIVE);
});

Deno.test("the 2026-12-13 case: a version that does not contain the live one is refused, and the site stays where it is", async () => {
  let r = await release(DIVERGED);
  assertEquals([r.ok, r.reason], [false, "checking"], "no answer from GitHub yet: ask again in a minute");
  await work();
  r = await release(DIVERGED);
  assertEquals([r.ok, r.reason, r.live, r.behind_by], [false, "drops_live", LIVE, 20], JSON.stringify(r));
  assertEquals(await live(), LIVE, "the site did not move");
  const kept = await one("select status, ahead_by, behind_by from code_ancestry where commit = $1 and live = $2", [DIVERGED, LIVE]);
  assertEquals([kept.status, kept.ahead_by, kept.behind_by], ["diverged", 13, 20]);
  assert(asked.includes(LIVE.slice(0, 7) + "..." + DIVERGED.slice(0, 7)), "GitHub was asked to compare the live commit with the new one, in that order");
  // An older version is refused the same way
  await one("select dela_code_check($1)", [BEHIND]);
  await work();
  r = await release(BEHIND);
  assertEquals([r.ok, r.reason], [false, "drops_live"]);
  assertEquals(await live(), LIVE);
});

Deno.test("a version that holds everything live, or the same code, is released", async () => {
  // The pull asks for the check itself, so a release after the copy needs nothing more
  await one("select dela_code_pull($1) r", [SAME]);
  await work();
  assertEquals((await one("select status from code_ancestry where commit = $1 and live = $2", [SAME, LIVE])).status, "identical");
  await one("select dela_code_check($1)", [AHEAD]);
  await work();
  let r = await release(AHEAD, "step 132: the release guard");
  assertEquals([r.ok, r.code_version], [true, AHEAD], JSON.stringify(r));
  assertEquals(await live(), AHEAD);
  const line = (await one("select detail from audit_log where action = 'release_version' and object_id = 'code_version' order by id desc limit 1")).detail;
  assertEquals([line.from, line.to, line.note, line.override], [LIVE, AHEAD, "step 132: the release guard", undefined]);
  // The live version again: a quiet ok, nothing written
  const n = (await one("select count(*)::int n from audit_log where action = 'release_version'")).n;
  r = await release(AHEAD);
  assertEquals([r.ok, r.code_version], [true, AHEAD]);
  assertEquals((await one("select count(*)::int n from audit_log where action = 'release_version'")).n, n);
});

Deno.test("an answer counts only for the live commit it was made against: after another release, the version is checked again", async () => {
  // SAME was checked against LIVE; the site now runs AHEAD
  let r = await release(SAME);
  assertEquals([r.ok, r.reason], [false, "checking"], "the old answer was about LIVE, not about AHEAD");
  assertEquals(await live(), AHEAD);
  // The stand-in says SAME is "identical" whatever the base; a real check against AHEAD is made and recorded
  await work();
  assertEquals((await one("select status from code_ancestry where commit = $1 and live = $2", [SAME, AHEAD])).status, "identical");
  r = await release(SAME);
  assertEquals(r.ok, true);
  await setLive(AHEAD);
});

Deno.test("GitHub down is tried again; a commit GitHub does not know is refused with a plain reason", async () => {
  githubDown = true;
  await one("select dela_code_check($1)", [NEXT]);
  await work(1);
  assertEquals(await one("select status from code_ancestry where commit = $1 and live = $2", [NEXT, AHEAD]), undefined, "nothing recorded while GitHub is down");
  assertEquals((await release(NEXT)).reason, "checking");
  githubDown = false;
  await work();
  assertEquals((await one("select status from code_ancestry where commit = $1 and live = $2", [NEXT, AHEAD])).status, "ahead");
  // GONE: GitHub answers 404
  await one("select dela_code_check($1)", [GONE]);
  await work();
  const r = await release(GONE);
  assertEquals([r.ok, r.reason], [false, "could_not_check"], JSON.stringify(r));
  assertEquals(await live(), AHEAD);
  assertEquals((await one("select dela_code_check('not-a-commit') r")).r.reason, "bad_commit");
});

Deno.test("going back on purpose needs a written reason, writes an override line in Activity and alerts the owner", async () => {
  await one("select dela_code_check($1)", [OLD]);
  await work();
  assertEquals((await release(OLD)).reason, "drops_live");
  assertEquals((await goBack(OLD, "")).reason, "note_needed");
  assertEquals((await goBack(OLD, "  oops  ")).reason, "note_needed", "a reason is a sentence, not a word");
  assertEquals((await goBack("nope", "the release broke sign in")).reason, "bad_commit");
  assertEquals(await live(), AHEAD);
  // With Dela AI's own copy in use, a version that was not copied cannot be gone back to either
  await pool.query("update settings set value = '\"storage\"' where key = 'code.source'");
  assertEquals((await goBack(OLD, "the release broke sign in")).reason, "not_copied");
  await pool.query("update settings set value = '\"jsdelivr\"' where key = 'code.source'");
  const owner = (await one("insert into people (bd_member_id, display_name, email) values ($1, 'Guard Owner', $2) returning id", [3_200_000_000 + (Date.now() % 1_000_000), "go" + RUN + "@test.invalid"])).id;
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'owner')", [owner]);
  const r = await goBack(OLD, "the release broke sign in, back to the version before");
  assertEquals([r.ok, r.code_version, r.override], [true, OLD, true], JSON.stringify(r));
  assertEquals(await live(), OLD);
  const line = (await one("select detail from audit_log where action = 'release_version' and object_id = 'code_version' order by id desc limit 1")).detail;
  assertEquals([line.from, line.to, line.override, line.note, line.drops], [AHEAD, OLD, true, "the release broke sign in, back to the version before", "behind"]);
  const alert = await one("select title, body from notifications where person_id = $1 order by created_at desc limit 1", [owner]);
  assert(alert && alert.title.includes("older version") && alert.body.includes(OLD.slice(0, 7)) && alert.body.includes("the release broke sign in"), JSON.stringify(alert));
  await pool.query("update staff_roles set revoked_at = now() where person_id = $1", [owner]);
});

Deno.test("teardown", async () => {
  for (const w of was) await pool.query("update settings set value = $1::jsonb where key = $2", [JSON.stringify(w.value), w.key]);
  await pool.query("update jobs set status = 'canceled' where kind = 'code_check' and status in ('queued', 'delayed')");
  await pool.end();
});
