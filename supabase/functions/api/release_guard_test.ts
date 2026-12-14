// Step 132 tests (docs/briefs/step-132-release-guard.md): a release must contain the code already live.
// On 2026-12-13 a release from an older copy of the code (2c500088) took step 125 off the site ten minutes after it went
// live (163f1831): GitHub's compare said "diverged". From step 132 dela_code_release refuses such a version. The answer
// comes from GitHub's compare page, asked by the worker (job code_check) and kept in code_ancestry for the live commit
// of that moment. dela_code_go_back is the deliberate way back to an older version, with a written reason, an Activity
// line and an alert. The AI review of step 132 (issue 88) added: one release at a time, the go back only to an older
// version, a plain reason when GitHub never answers, and the GitHub answers that are tried again.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/release_guard_test.ts
import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";

const RUN = (Date.now() % 1000000).toString(16).padStart(6, "0");
const WORKER = "test-worker-secret-guard-0123456789abcdef";
const sha = (c: string) => (RUN + c.repeat(40)).slice(0, 40);
const LIVE = sha("1"), AHEAD = sha("2"), BEHIND = sha("3"), DIVERGED = sha("4"), SAME = sha("5"), GONE = sha("6"), NEXT = sha("7"), OLD = sha("8");
const RACE1 = sha("9"), RACE2 = sha("a"), ODD = sha("b"), NEVER = sha("c"), WAS = sha("d"), SPLIT = sha("0");
type Answer = { status: string; ahead_by: number; behind_by: number } | number | "empty";
// What the stand-in GitHub answers for compare <base>...<head>, by head: a compare, an error status, or an empty 200
const ANSWER: Record<string, Answer> = {
  [AHEAD]: { status: "ahead", ahead_by: 3, behind_by: 0 },
  [BEHIND]: { status: "behind", ahead_by: 0, behind_by: 4 },
  [DIVERGED]: { status: "diverged", ahead_by: 13, behind_by: 20 },
  [SAME]: { status: "identical", ahead_by: 0, behind_by: 0 },
  [NEXT]: { status: "ahead", ahead_by: 1, behind_by: 0 },
  [OLD]: { status: "behind", ahead_by: 0, behind_by: 9 },
  [RACE1]: { status: "ahead", ahead_by: 2, behind_by: 0 },
  [RACE2]: { status: "ahead", ahead_by: 2, behind_by: 0 },
  [NEVER]: { status: "diverged", ahead_by: 1, behind_by: 2 },
  [WAS]: { status: "diverged", ahead_by: 5, behind_by: 6 },
  [SPLIT]: { status: "diverged", ahead_by: 4, behind_by: 3 },
};
let githubDown = false, githubThrows = false, token = "", apiCommit = "";
const asked: string[] = [];
const fakeFetch = (async (input: string | URL | Request) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.hostname !== "api.github.com") return new Response("{}", { status: 404 });
  if (githubThrows) throw new TypeError("network down");
  if (githubDown) return new Response("down", { status: 503 });
  const m = url.pathname.match(/^\/repos\/owner\/repo\/compare\/([0-9a-f]{40})\.\.\.([0-9a-f]{40})$/);
  if (!m) return new Response("{}", { status: 404 });
  asked.push(m[1].slice(0, 7) + "..." + m[2].slice(0, 7));
  // An answer for this exact pair (live...new) first, else the answer for the new commit
  const a = ANSWER[m[1] + "..." + m[2]] ?? ANSWER[m[2]];
  if (a === undefined) return new Response(JSON.stringify({ message: "Not Found" }), { status: 404 });
  if (a === "empty") return Response.json({});
  if (typeof a === "number") return new Response(JSON.stringify({ message: "no" }), { status: a });
  return Response.json({ ...a, commits: [], files: [] });
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ DELA_WORKER_SECRET: WORKER, DELA_ORIGINS: "https://lawfecta.com", GITHUB_CODE_TOKEN: token, DELA_API_COMMIT: apiCommit } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const live = async () => (await one("select value #>> '{}' v from settings where key = 'code_version'")).v as string;
// Releases and the go back are called the way a chat calls them: plain SQL
const release = async (c: string, note = "a test release") => (await one("select dela_code_release($1, $2) r", [c, note])).r as Record<string, any>;
const goBack = async (c: string, note: string) => (await one("select dela_code_go_back($1, $2) r", [c, note])).r as Record<string, any>;
const check = async (c: string) => (await one("select dela_code_check($1) r", [c])).r as Record<string, any>;
const ready = async (c: string) => (await one("select dela_code_ready($1) r", [c])).r as Record<string, any>;
const kept = async (c: string, l: string) => await one("select status, ahead_by, behind_by, problem from code_ancestry where commit = $1 and live = $2", [c, l]);
const by = async (c: string, l: string) => (await one("select answered_by from code_ancestry where commit = $1 and live = $2", [c, l])).answered_by as string;
const byHand = async (c: string, st: string, a: number | null, b: number | null, note: string) =>
  (await one("select dela_code_check_by_hand($1, $2, $3, $4, $5) r", [c, st, a, b, note])).r as Record<string, any>;
// The check gave up (a server older than step 132 does not know the job): the case a check by hand is for
const giveUp = async (c: string) => { await check(c); await pool.query("update jobs set status = 'dead' where kind = 'code_check' and payload->>'commit' = $1 and status in ('queued', 'delayed')", [c]); };
async function work(times = 2) {
  for (let i = 0; i < times; i++) {
    await pool.query("update jobs set run_at = now() where status in ('queued', 'delayed') and kind = 'code_check'");
    await handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), deps);
  }
}
// The test puts the site on a known commit by hand (the setting allows it; the Activity list notes it)
const setLive = async (c: string) => { await pool.query("update settings set value = to_jsonb($1::text) where key = 'code_version'", [c]); };
const lastLine = async () => (await one("select detail from audit_log where action = 'release_version' and object_id = 'code_version' order by id desc limit 1")).detail;
let was: Array<{ key: string; value: unknown }> = [];
let owner = "";

Deno.test("setup", async () => {
  await pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
  was = (await pool.query("select key, value from settings where key in ('code_version', 'code.source', 'code.repo')")).rows;
  await pool.query("update settings set value = '\"owner/repo\"' where key = 'code.repo'");
  // The guard holds whichever way the pages load their code; the copy rule is tested in code_store_test.ts
  await pool.query("update settings set value = '\"jsdelivr\"' where key = 'code.source'");
  await pool.query("update jobs set status = 'canceled' where kind = 'code_check' and status in ('queued', 'delayed')");
  owner = (await one("insert into people (bd_member_id, display_name, email) values ($1, 'Guard Owner', $2) returning id", [3_200_000_000 + (Date.now() % 1_000_000), "go" + RUN + "@test.invalid"])).id;
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'owner')", [owner]);
  await setLive(LIVE);
});

Deno.test("the 2026-12-13 case: a version that does not contain the live one is refused, and the site stays where it is", async () => {
  let r = await release(DIVERGED);
  assertEquals([r.ok, r.reason], [false, "checking"], "no answer from GitHub yet: ask again in a minute");
  await work();
  // Step one of a release (AI review, issue 101): ask before any database change or deploy; the answer changes nothing
  const first = await ready(DIVERGED);
  assertEquals([first.ok, first.reason], [false, "drops_live"], JSON.stringify(first));
  assert(first.say.includes("Apply nothing"), first.say);
  // The first line of the migration step stops it with the same answer, so nothing is applied (AI review, issue 102)
  await assertRejects(() => pool.query("select dela_code_ready_or_stop($1)", [DIVERGED]), Error, "drops_live");
  r = await release(DIVERGED);
  assertEquals([r.ok, r.reason, r.live, r.behind_by], [false, "drops_live", LIVE, 20], JSON.stringify(r));
  assert(r.say.includes("Merge " + LIVE.slice(0, 7)) && !r.say.includes("go_back"), "the way out is a merge, never the go back: " + r.say);
  assertEquals(await live(), LIVE, "the site did not move");
  const k = await kept(DIVERGED, LIVE);
  assertEquals([k.status, k.ahead_by, k.behind_by], ["diverged", 13, 20]);
  assert(asked.includes(LIVE.slice(0, 7) + "..." + DIVERGED.slice(0, 7)), "GitHub was asked to compare the live commit with the new one, in that order");
  // An older version is refused the same way
  await check(BEHIND);
  await work();
  r = await release(BEHIND);
  assertEquals([r.ok, r.reason], [false, "drops_live"]);
  assertEquals(await live(), LIVE);
});

Deno.test("a version that holds everything live, or the same code, is released", async () => {
  // The pull asks for the check itself, so a release after the copy needs nothing more
  await one("select dela_code_pull($1) r", [SAME]);
  await work();
  assertEquals((await kept(SAME, LIVE)).status, "identical");
  await check(AHEAD);
  await work();
  const yes = await ready(AHEAD);
  assertEquals([yes.ok, yes.status, yes.live], [true, "ahead", LIVE], JSON.stringify(yes));
  assert(yes.say.includes("dela_code_release"), yes.say);
  assertEquals(await live(), LIVE, "asking whether it may go live does not put it live");
  await pool.query("select dela_code_ready_or_stop($1)", [AHEAD]);
  let r = await release(AHEAD, "step 132: the release guard");
  assertEquals([r.ok, r.code_version], [true, AHEAD], JSON.stringify(r));
  assertEquals(await live(), AHEAD);
  const line = await lastLine();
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
  // GitHub is asked against AHEAD, the version live now, and its answer for that pair decides (AI review, issue 103)
  ANSWER[AHEAD + "..." + SAME] = { status: "diverged", ahead_by: 1, behind_by: 2 };
  const before = asked.length;
  await work();
  const pairs = asked.slice(before);
  assert(pairs.includes(AHEAD.slice(0, 7) + "..." + SAME.slice(0, 7)) && !pairs.includes(LIVE.slice(0, 7) + "..." + SAME.slice(0, 7)), pairs.join(", "));
  assertEquals((await kept(SAME, AHEAD)).status, "diverged");
  assertEquals((await release(SAME)).reason, "drops_live", "the answer about LIVE (identical) does not count");
  delete ANSWER[AHEAD + "..." + SAME];
  await check(SAME);
  await work();
  assertEquals((await kept(SAME, AHEAD)).status, "identical");
  r = await release(SAME);
  assertEquals(r.ok, true);
  await setLive(AHEAD);
});

Deno.test("two releases at the same moment: the second waits, then is checked against the version the first put live", async () => {
  await check(RACE1); await check(RACE2);
  await work();
  assertEquals([(await kept(RACE1, AHEAD)).status, (await kept(RACE2, AHEAD)).status], ["ahead", "ahead"], "both hold AHEAD, but not each other");
  const a = await pool.connect(), b = await pool.connect();
  let second: Promise<Record<string, any>> | null = null;
  try {
    await a.query("begin");
    const first = (await a.query("select dela_code_release($1, 'race one') r", [RACE1])).rows[0].r;
    assertEquals(first.ok, true);
    // The second release starts while the first is not finished; it must wait for it
    let done = false;
    const bPid = (await b.query("select pg_backend_pid() p")).rows[0].p;
    second = b.query("select dela_code_release($1, 'race two') r", [RACE2]).then((x: { rows: Array<{ r: Record<string, any> }> }) => { done = true; return x.rows[0].r; });
    // It waits on the first release's lock, not because the database is slow (AI review, issue 102)
    let waiting = "";
    for (let i = 0; i < 100 && waiting !== "Lock"; i++) {
      await new Promise((res) => setTimeout(res, 50));
      waiting = (await one("select coalesce(wait_event_type, '') w from pg_stat_activity where pid = $1", [bPid])).w;
    }
    assertEquals(waiting, "Lock", "the second release waits on the lock of the first");
    assertEquals(done, false, "the second release waits for the first");
    await a.query("commit");
    const r2 = await second!;
    assertEquals([r2.ok, r2.reason, r2.live], [false, "checking", RACE1], "it is checked against RACE1, which it may not contain");
  } finally {
    // Whatever failed above, the lock is let go and the second release is waited for, so the run never hangs
    await a.query("rollback").catch(() => {});
    if (second) await (second as Promise<unknown>).catch(() => {});
    a.release(); b.release();
  }
  assertEquals(await live(), RACE1);
  const line = await lastLine();
  assertEquals([line.from, line.to], [AHEAD, RACE1]);
  await setLive(AHEAD);
});

Deno.test("GitHub busy is tried again; an answer that cannot be used is refused with its reason", async () => {
  githubDown = true;
  await check(NEXT);
  await work(1);
  assertEquals(await kept(NEXT, AHEAD), undefined, "nothing recorded while GitHub is down");
  assertEquals((await release(NEXT)).reason, "checking");
  githubDown = false;
  await work();
  assertEquals((await kept(NEXT, AHEAD)).status, "ahead");
  // Too many asks (403 or 429, with or without a key) is tried again, never recorded as unknown
  for (const [code, key] of [[403, ""], [403, "good-token"], [429, ""]] as const) {
    ANSWER[ODD] = code; token = key;
    await pool.query("delete from code_ancestry where commit = $1", [ODD]);
    const before = asked.length;
    await check(ODD);
    await work(1);
    assertEquals(await kept(ODD, AHEAD), undefined, `GitHub ${code} ${key ? "with" : "without"} a key is tried again`);
    assert(asked.length > before, "GitHub was asked");
    const job = await one("select status from jobs where kind = 'code_check' and payload->>'commit' = $1 order by created_at desc limit 1", [ODD]);
    assertEquals(job.status, "delayed", "the job waits for another try, it is not dropped");
    await pool.query("update jobs set status = 'canceled' where kind = 'code_check' and payload->>'commit' = $1 and status in ('queued', 'delayed')", [ODD]);
  }
  // GitHub not reachable at all (a network error): tried again, never kept as an answer (AI review, issue 103)
  githubThrows = true;
  await check(ODD);
  await work(1);
  assertEquals(await kept(ODD, AHEAD), undefined);
  assertEquals((await one("select status from jobs where kind = 'code_check' and payload->>'commit' = $1 order by created_at desc limit 1", [ODD])).status, "delayed");
  await pool.query("update jobs set status = 'canceled' where kind = 'code_check' and payload->>'commit' = $1 and status in ('queued', 'delayed')", [ODD]);
  githubThrows = false;
  // A refused key and an empty answer: unknown, with the reason
  for (const [answer, key, words] of [[401, "bad-token", "GITHUB_CODE_TOKEN"], ["empty", "", "no compare status"]] as const) {
    ANSWER[ODD] = answer; token = key;
    await check(ODD);
    await work(1);
    const k = await kept(ODD, AHEAD);
    assertEquals(k.status, "unknown");
    assert(k.problem.includes(words), k.problem);
    const r = await release(ODD);
    assertEquals(r.reason, "could_not_check");
    assert(r.say.includes(words), r.say);
  }
  token = "";
  // A wrong repository setting: unknown, naming the setting
  await pool.query("update settings set value = '\"not a repository\"' where key = 'code.repo'");
  await check(ODD);
  await work(1);
  assert((await kept(ODD, AHEAD)).problem.includes("code.repo"));
  await pool.query("update settings set value = '\"owner/repo\"' where key = 'code.repo'");
  // GONE: GitHub answers 404; once it is pushed, a new check replaces the answer, even in the same minute
  await check(GONE);
  await work();
  let r = await release(GONE);
  assertEquals([r.ok, r.reason], [false, "could_not_check"], JSON.stringify(r));
  assert(r.say.includes("pushed"), r.say);
  assertEquals(await live(), AHEAD);
  ANSWER[GONE] = { status: "ahead", ahead_by: 1, behind_by: 0 };
  await check(GONE);
  // Asked again and not answered yet: it waits for the new answer, it does not repeat the old one (AI review, issue 102)
  assertEquals((await release(GONE)).reason, "checking");
  // ... and if that new check gets stuck, the release says so (AI review, issue 103)
  await pool.query("update jobs set created_at = now() - interval '30 minutes' where kind = 'code_check' and payload->>'commit' = $1 and status not in ('queued', 'delayed')", [GONE]);
  await pool.query("update code_ancestry set checked_at = now() - interval '20 minutes' where commit = $1 and live = $2", [GONE, AHEAD]);
  await pool.query("update jobs set created_at = now() - interval '11 minutes' where kind = 'code_check' and payload->>'commit' = $1 and status in ('queued', 'delayed')", [GONE]);
  const late = await release(GONE);
  assertEquals(late.reason, "could_not_check");
  assert(late.say.includes("10 minutes"), late.say);
  await pool.query("update jobs set created_at = now() where kind = 'code_check' and payload->>'commit' = $1 and status in ('queued', 'delayed')", [GONE]);
  await work();
  r = await release(GONE);
  assertEquals(r.ok, true, JSON.stringify(r));
  await setLive(AHEAD);
  assertEquals((await check("not-a-commit")).reason, "bad_commit");
});

Deno.test("a check that never gets an answer ends in a plain refusal after release.check_minutes", async () => {
  const STUCK = sha("e");
  await check(STUCK);
  assertEquals((await release(STUCK)).reason, "checking");
  // Nobody runs the job (a server function older than step 132): after the wait, the release says why
  await pool.query("update jobs set created_at = now() - interval '11 minutes' where kind = 'code_check' and payload->>'commit' = $1", [STUCK]);
  const r = await release(STUCK);
  assertEquals(r.reason, "could_not_check");
  assert(r.say.includes("10 minutes") && r.say.includes("code.repo"), r.say);
  await assertRejects(() => pool.query("select dela_code_ready_or_stop($1)", [STUCK]), Error, "could_not_check");
  // Asking again, as the message says, starts the wait again (AI review, issue 101)
  await check(STUCK);
  assertEquals((await release(STUCK)).reason, "checking", "the newest check counts, not the old stuck one");
  // A wait typed as text counts as 10 minutes and gives a normal answer, never a database error
  const was = (await one("select value from settings where key = 'release.check_minutes'")).value;
  try {
    await pool.query("update settings set value = '\"10 min\"' where key = 'release.check_minutes'");
    assertEquals((await release(STUCK)).reason, "checking");
    await pool.query("update jobs set created_at = now() - interval '11 minutes' where kind = 'code_check' and payload->>'commit' = $1", [STUCK]);
    const late = await release(STUCK);
    assertEquals(late.reason, "could_not_check");
    assert(late.say.includes("10 minutes"), late.say);
  } finally {
    await pool.query("update settings set value = $1::jsonb where key = 'release.check_minutes'", [JSON.stringify(was)]);
  }
  // A job that gave up says so at once
  const DEAD = sha("f");
  await check(DEAD);
  await pool.query("update jobs set status = 'dead' where kind = 'code_check' and payload->>'commit' = $1", [DEAD]);
  assertEquals((await release(DEAD)).reason, "could_not_check");
  await pool.query("update jobs set status = 'canceled' where kind = 'code_check' and payload->>'commit' = $1 and status in ('queued', 'delayed')", [STUCK]);
});

Deno.test("with no exact commit live (a fresh copy says main), there is nothing to protect", async () => {
  await setLive("main");
  assertEquals((await check(NEVER)).status, "nothing_to_check");
  const before = (await one("select count(*)::int n from code_ancestry where commit = $1", [NEVER])).n;
  const r = await release(NEVER);
  assertEquals(r.ok, true);
  assertEquals((await one("select count(*)::int n from code_ancestry where commit = $1", [NEVER])).n, before);
  await setLive(AHEAD);
  // With a real commit live, the guard applies again to the same version
  assertEquals((await release(NEVER)).reason, "checking");
});

Deno.test("going back on purpose: only to an older version, with a written reason, an override line in Activity and an alert", async () => {
  await check(OLD); await check(SPLIT);
  await work();
  assertEquals((await release(OLD)).reason, "drops_live");
  assertEquals((await goBack(OLD, "")).reason, "note_needed");
  assertEquals((await goBack(OLD, "  oops  ")).reason, "note_needed", "a reason is a sentence, not a word");
  assertEquals((await goBack("nope", "the release broke sign in")).reason, "bad_commit");
  // A version that splits off from the live one and was never live: no way round the merge
  let r = await goBack(SPLIT, "the release broke sign in, back to the version before");
  assertEquals([r.ok, r.reason], [false, "not_older"], JSON.stringify(r));
  // A newer version is released the normal way
  await check(NEXT); await work();
  r = await goBack(NEXT, "the release broke sign in, back to the version before");
  assertEquals(r.reason, "not_older");
  assert(r.say.includes("dela_code_release"), r.say);
  assertEquals(await live(), AHEAD);
  // With Dela AI's own copy in use, a version that was not copied cannot be gone back to either
  await pool.query("update settings set value = '\"storage\"' where key = 'code.source'");
  assertEquals((await goBack(OLD, "the release broke sign in")).reason, "not_copied");
  await pool.query("update settings set value = '\"jsdelivr\"' where key = 'code.source'");
  // An older copy of the live version ("behind")
  r = await goBack(OLD, "the release broke sign in, back to the version before");
  assertEquals([r.ok, r.code_version, r.override], [true, OLD, true], JSON.stringify(r));
  assertEquals(await live(), OLD);
  const line = await lastLine();
  assertEquals([line.from, line.to, line.override, line.note, line.drops], [AHEAD, OLD, true, "the release broke sign in, back to the version before", "behind"]);
  const alert = await one("select title, body from notifications where person_id = $1 order by created_at desc limit 1", [owner]);
  assert(alert && alert.title.includes("older version") && alert.body.includes(OLD.slice(0, 7)) && alert.body.includes("the release broke sign in"), JSON.stringify(alert));
  // Back to the version already live: a quiet ok, no line, no alert
  const lines = (await one("select count(*)::int n from audit_log where action = 'release_version'")).n;
  const alerts = (await one("select count(*)::int n from notifications where person_id = $1", [owner])).n;
  assertEquals((await goBack(OLD, "the release broke sign in, back to the version before")).ok, true);
  assertEquals([(await one("select count(*)::int n from audit_log where action = 'release_version'")).n, (await one("select count(*)::int n from notifications where person_id = $1", [owner])).n], [lines, alerts]);
});

Deno.test("an emergency go back with no check made: allowed to a version a real release put live before; a hand change or a short commit is no proof", async () => {
  await setLive(AHEAD);
  const insertLine = (d: Record<string, unknown>) => pool.query("insert into audit_log (actor_type, action, object_type, object_id, detail) values ('system', 'release_version', 'setting', 'code_version', $1::jsonb)", [JSON.stringify(d)]);
  // WAS in a line added afterwards (the short commit migration 0172 wrote) and in a change made by hand: not proof (AI review, issue 103)
  await insertLine({ to: WAS.slice(0, 7), added_afterwards: true });
  await insertLine({ from: AHEAD, to: WAS, how: "direct" });
  assertEquals(await kept(WAS, AHEAD), undefined, "no check was made");
  const note = "step 133 broke the sign in page, back to the version before it";
  assertEquals((await goBack(WAS, note)).reason, "not_older");
  // A real release took the site from WAS to the next version: WAS was live before
  await insertLine({ from: WAS, to: AHEAD, note: "an earlier release" });
  const r = await goBack(WAS, note);
  assertEquals([r.ok, r.code_version], [true, WAS], JSON.stringify(r));
  const line = await lastLine();
  assertEquals([line.from, line.to, line.override, line.drops], [AHEAD, WAS, true, "not checked"]);
});

Deno.test("when the server cannot ask GitHub, the releasing chat's own answer, recorded by hand, decides, with a line in Activity and an alert", async () => {
  const HAND = (RUN + "ab").padEnd(40, "1"), SPLIT2 = (RUN + "ac").padEnd(40, "2");
  await setLive(AHEAD);
  // A server older than step 132 (after a go back past it) does not know the job: the check gives up
  await giveUp(HAND);
  assertEquals((await release(HAND)).reason, "could_not_check");
  const note = "the server runs a version older than step 132; gh api compare said ahead by 4";
  // Only GitHub's own words and numbers, with a reason
  assertEquals((await byHand(HAND, "unknown", 0, 0, note)).reason, "bad_status");
  assertEquals((await byHand(HAND, "ahead", 4, 2, note)).reason, "bad_numbers", "ahead never has commits missing");
  assertEquals((await byHand(HAND, "identical", 1, 0, note)).reason, "bad_numbers");
  assertEquals((await byHand(HAND, "behind", 0, 0, note)).reason, "bad_numbers");
  assertEquals((await byHand(HAND, "ahead", null, 0, note)).reason, "bad_numbers");
  assertEquals((await byHand(HAND, "ahead", 4, 0, "  short ")).reason, "note_needed");
  assertEquals((await byHand("not-a-commit", "ahead", 4, 0, note)).reason, "bad_commit");
  assertEquals(await kept(HAND, AHEAD), undefined, "nothing recorded yet");
  const alerts = (await one("select count(*)::int n from notifications where person_id = $1", [owner])).n;
  const r = await byHand(HAND, "ahead", 4, 0, note);
  assertEquals([r.ok, r.status], [true, "ahead"], JSON.stringify(r));
  assertEquals([(await kept(HAND, AHEAD)).status, await by(HAND, AHEAD)], ["ahead", "by_hand"]);
  const line = (await one("select detail from audit_log where action = 'release_check_by_hand' order by id desc limit 1")).detail;
  assertEquals([line.commit, line.live, line.status, line.ahead_by, line.note], [HAND, AHEAD, "ahead", 4, note]);
  const alert = await one("select title, body from notifications where person_id = $1 order by created_at desc limit 1", [owner]);
  assert(alert.title.includes("by hand") && alert.body.includes(HAND.slice(0, 7)) && alert.body.includes("older than step 132"), JSON.stringify(alert));
  assert((await one("select count(*)::int n from notifications where person_id = $1", [owner])).n > alerts, "the owner is told");
  const rel = await release(HAND, "a fix released after a check by hand");
  assertEquals(rel.ok, true, JSON.stringify(rel));
  assertEquals(await live(), HAND);
  // An answer by hand that says the live code is missing is refused like GitHub's own
  await giveUp(SPLIT2);
  const d = await byHand(SPLIT2, "diverged", 2, 5, "gh api compare from the releasing chat said diverged");
  assertEquals([d.ok, d.reason], [false, "drops_live"]);
  assertEquals((await release(SPLIT2)).reason, "drops_live");
  assertEquals(await live(), HAND);
  // GitHub's own answer through the server, when it comes, replaces the one by hand
  ANSWER[SPLIT2] = { status: "diverged", ahead_by: 2, behind_by: 5 };
  await check(SPLIT2);
  await work();
  assertEquals([(await kept(SPLIT2, HAND)).status, await by(SPLIT2, HAND)], ["diverged", "worker"]);
});

Deno.test("a check by hand never replaces an answer GitHub gave, waits for a check still running, and never opens the way back", async () => {
  const REAL = (RUN + "ae").padEnd(40, "3"), WAIT = (RUN + "af").padEnd(40, "4"), BACKH = (RUN + "b0").padEnd(40, "5");
  const note = "the server could not ask GitHub; gh api compare said ahead by 1";
  await setLive(AHEAD);
  // GitHub said diverged through the server: a different answer by hand is refused and changes nothing (AI review, issue 103)
  ANSWER[REAL] = { status: "diverged", ahead_by: 2, behind_by: 3 };
  await check(REAL); await work();
  let r = await byHand(REAL, "ahead", 1, 0, note);
  assertEquals([r.ok, r.reason, r.status], [false, "not_needed", "diverged"], JSON.stringify(r));
  assert(r.say.includes("through the server"), r.say);
  assertEquals([(await kept(REAL, AHEAD)).status, await by(REAL, AHEAD)], ["diverged", "worker"]);
  assertEquals((await release(REAL)).reason, "drops_live");
  assertEquals(await live(), AHEAD);
  // Not asked yet: ask the server first
  r = await byHand(WAIT, "ahead", 1, 0, note);
  assertEquals(r.reason, "not_needed");
  assert(r.say.includes("Ask the server first"), r.say);
  // Asked and not answered yet: wait for it
  await check(WAIT);
  r = await byHand(WAIT, "ahead", 1, 0, note);
  assertEquals(r.reason, "not_needed");
  assert(r.say.includes("still asking"), r.say);
  // GitHub refused the server (no usable answer), then the server asks again: still wait for that answer
  ANSWER[WAIT] = 401;
  await work();
  assertEquals((await kept(WAIT, AHEAD)).status, "unknown");
  await check(WAIT);
  assertEquals((await byHand(WAIT, "ahead", 1, 0, note)).reason, "not_needed");
  assertEquals(await kept(WAIT, AHEAD).then((k) => k.status), "unknown");
  // That check ends without an answer too: now the answer by hand is taken
  await work();
  r = await byHand(WAIT, "ahead", 1, 0, note);
  assertEquals([r.ok, r.status], [true, "ahead"], JSON.stringify(r));
  assertEquals(await by(WAIT, AHEAD), "by_hand");
  // A second answer by hand does not replace the first
  r = await byHand(WAIT, "diverged", 1, 1, note);
  assertEquals(r.reason, "not_needed");
  assert(r.say.includes("recorded by hand"), r.say);
  // A later unknown from GitHub does not replace a real answer either
  await check(WAIT); await work();
  assertEquals([(await kept(WAIT, AHEAD)).status, await by(WAIT, AHEAD)], ["ahead", "by_hand"]);
  // When GitHub can answer and says the answer by hand was wrong, its answer counts and the owner is told
  ANSWER[WAIT] = { status: "diverged", ahead_by: 1, behind_by: 6 };
  await check(WAIT); await work();
  assertEquals([(await kept(WAIT, AHEAD)).status, await by(WAIT, AHEAD)], ["diverged", "worker"]);
  const told = await one("select count(*)::int n from notifications where person_id = $1 and title like '%disagrees%' and body like $2", [owner, "%" + WAIT.slice(0, 7) + "%"]);
  assert(told.n >= 1, "the owner is told GitHub disagrees with the check by hand");
  assertEquals((await release(WAIT)).reason, "drops_live");
  // A check by hand that says older ("behind") never opens the way back: only GitHub's own answer does
  await giveUp(BACKH);
  r = await byHand(BACKH, "behind", 0, 3, "gh api compare said behind by 3; the server could not ask GitHub");
  assertEquals(r.reason, "drops_live");
  r = await goBack(BACKH, "going back to the older copy on purpose after a broken release");
  assertEquals([r.ok, r.reason], [false, "not_older"], JSON.stringify(r));
  assertEquals(await live(), AHEAD);
});

Deno.test("a release's migration stops before any change unless the version may go live; a refused switch puts back only what it replaced", async () => {
  const MIG = (RUN + "b1").padEnd(40, "6");
  const val = async (q: string) => (await one(q)).v as string;
  await setLive(AHEAD);
  await pool.query("create or replace function dela_t132_probe() returns text language sql as $$ select 'live'::text $$");
  await pool.query("create or replace function dela_t132_probe2(p int) returns text language sql as $$ select 'live'::text $$");
  const sql = "create or replace function dela_t132_probe() returns text language sql as $f$ select 'new'::text $f$;\n" +
    "CREATE OR REPLACE FUNCTION public.dela_t132_probe2(p int) returns text language sql as $f$ select 'new'::text $f$;\n" +
    "create or replace function dela_t132_probe3() returns text language sql as $f$ select 'added'::text $f$;";
  try {
    // Not checked yet: an error, nothing applied, and the message says what to run
    const err = await pool.query("select dela_code_migrate($1, $2)", [MIG, sql]).then(() => "", (e: Error) => e.message);
    assert(err.includes("checking") && err.includes("Nothing was applied") && err.includes("dela_code_ready('" + MIG + "')"), err);
    assertEquals(await val("select dela_t132_probe() v"), "live");
    assertEquals((await one("select count(*)::int n from code_function_backups where commit = $1", [MIG])).n, 0);
    // A version that does not contain the live one: the same stop
    ANSWER[MIG] = { status: "diverged", ahead_by: 1, behind_by: 1 };
    assertEquals((await ready(MIG)).reason, "checking");
    await work();
    await assertRejects(() => pool.query("select dela_code_migrate($1, $2)", [MIG, sql]), Error, "drops_live");
    assertEquals(await val("select dela_t132_probe() v"), "live");
    // Once it may go live: the migration runs, and the definitions it replaced are kept
    ANSWER[MIG] = { status: "ahead", ahead_by: 1, behind_by: 0 };
    await check(MIG); await work();
    assertEquals((await ready(MIG)).ok, true);
    const m = (await one("select dela_code_migrate($1, $2) r", [MIG, sql])).r;
    assertEquals([m.ok, m.kept], [true, 2], JSON.stringify(m));
    assertEquals([await val("select dela_t132_probe() v"), await val("select dela_t132_probe2(1) v"), await val("select dela_t132_probe3() v")], ["new", "new", "added"]);
    // Run again (a retry): the definitions kept stay those from before the first try, and the function the first try
    // added is not taken for one that was there before
    assertEquals((await one("select dela_code_migrate($1, $2) r", [MIG, sql])).r.kept, 0);
    assertEquals((await one("select count(*)::int n from code_function_backups where commit = $1", [MIG])).n, 2);
    assert((await one("select definition from code_function_backups where commit = $1 and name = 'dela_t132_probe'", [MIG])).definition.includes("'live'"));
    // Another release changes probe2 before the undo: the undo leaves it and names it
    await pool.query("create or replace function dela_t132_probe2(p int) returns text language sql as $$ select 'newer'::text $$");
    const u = (await one("select dela_code_restore_functions($1) r", [MIG])).r;
    assertEquals([u.ok, u.put_back], [true, 1], JSON.stringify(u));
    assertEquals(u.left_as_they_are, ["dela_t132_probe2(p integer)"]);
    assertEquals([await val("select dela_t132_probe() v"), await val("select dela_t132_probe2(1) v")], ["live", "newer"]);
    const line = (await one("select detail from audit_log where action = 'release_functions_restored' order by id desc limit 1")).detail;
    assertEquals([line.commit, line.put_back], [MIG, 1]);
    // Run twice, the undo changes nothing more
    const again = (await one("select dela_code_restore_functions($1) r", [MIG])).r;
    assertEquals([again.put_back, again.left_as_they_are], [0, ["dela_t132_probe2(p integer)"]]);
    // A version that is live is never undone
    assertEquals((await one("select dela_code_restore_functions($1) r", [AHEAD])).r.reason, "is_live");
    assertEquals((await one("select dela_code_restore_functions('nope') r")).r.reason, "bad_commit");
  } finally {
    await pool.query("drop function if exists dela_t132_probe(); drop function if exists dela_t132_probe2(int); drop function if exists dela_t132_probe3()");
  }
});

Deno.test("the server checks that its code is not from a copy that split off from the version the pages run, and tells the owner once", async () => {
  const API_OLD = (RUN + "b2").padEnd(40, "7"), API_NEW = (RUN + "b3").padEnd(40, "8"), API_BEFORE = (RUN + "b4").padEnd(40, "9");
  // Matched by the alert's own key, which holds the full commit (the text shows only 7 characters)
  const told = async (c: string) => (await one("select count(*)::int n from notifications where person_id = $1 and title like '%server code is missing%' and dedupe_key like $2", [owner, "code_server_check:" + c + ":%"])).n as number;
  await setLive(AHEAD);
  try {
    // The health page says which commit the server code came from
    apiCommit = API_OLD;
    const h = await (await handle(new Request("http://localhost/functions/v1/api/health"), deps)).json();
    assertEquals([h.api_commit, h.code_version], [API_OLD, AHEAD]);
    // A server deployed from a copy that split off: asked once, then the owner is told, once
    ANSWER[API_OLD] = { status: "diverged", ahead_by: 1, behind_by: 4 };
    await work(); await work();
    assertEquals((await kept(API_OLD, AHEAD)).status, "diverged");
    const first = await told(API_OLD);
    assert(first > 0, "the owner is told");
    const jobs = (await one("select count(*)::int n from jobs where kind = 'code_check' and payload->>'commit' = $1", [API_OLD])).n;
    await work();
    assertEquals(await told(API_OLD), first, "told once");
    assertEquals((await one("select count(*)::int n from jobs where kind = 'code_check' and payload->>'commit' = $1", [API_OLD])).n, jobs, "asked once");
    // An older server after a release that changed only the pages ("behind"): normal, nothing to tell
    apiCommit = API_BEFORE;
    ANSWER[API_BEFORE] = { status: "behind", ahead_by: 0, behind_by: 2 };
    await work(); await work();
    assertEquals((await kept(API_BEFORE, AHEAD)).status, "behind");
    assertEquals(await told(API_BEFORE), 0);
    // A server that contains the live version (deployed before the switch): nothing to tell
    apiCommit = API_NEW;
    ANSWER[API_NEW] = { status: "ahead", ahead_by: 2, behind_by: 0 };
    await work(); await work();
    assertEquals((await kept(API_NEW, AHEAD)).status, "ahead");
    assertEquals(await told(API_NEW), 0);
    // The same commit as the pages: nothing to check
    apiCommit = AHEAD;
    await work();
    assertEquals(await kept(AHEAD, AHEAD), undefined);
  } finally {
    apiCommit = "";
  }
  // Deployed from files (no commit in its address): no check, and the health page says so with an empty value
  const h = await (await handle(new Request("http://localhost/functions/v1/api/health"), deps)).json();
  assertEquals(h.api_commit, "");
});

Deno.test("teardown", async () => {
  for (const w of was) await pool.query("update settings set value = $1::jsonb where key = $2", [JSON.stringify(w.value), w.key]);
  await pool.query("update staff_roles set revoked_at = now() where person_id = $1", [owner]);
  await pool.query("update jobs set status = 'canceled' where kind = 'code_check' and status in ('queued', 'delayed')");
  await pool.end();
});
