// Step 143 release 2: Dela AI writes a document in the background (switch gen_background, migration 0707).
// POST /documents/draft/start, GET /documents/draft/jobs and POST /documents/draft/seen, through the real api and
// database, with a stand-in AI that answers only when the test lets it. Switch off; a refusal that comes back at once;
// a slow writing (pending, working, ready, one document); the same request twice; seen; another member; the timeout;
// the notification with and without the email; a writing that fails in the background; the wait shown to the member.
// Step 143 fix 1 (migration 0765): the server is told to keep writing after it answers (a stand-in EdgeRuntime); the
// "ready" email has no title; the plan's limit and another firm's Library on the background path; a writing that
// timed out is not written twice; the switch turned off while Dela AI writes; the numbers for the page on /me.
// Every setting and switch this file changes is put back in "teardown".
// Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/draft_jobs_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const LAWFECTA = "sk-lawfecta" + "G".repeat(40); // rules-ok: a made-up test key
let draftAnswer: Record<string, unknown> = {};
// The stand-in AI: while "hold" is set, a request to write a document waits for it; "writes" counts those requests
let hold: Promise<void> | null = null, writes = 0;
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content);
    let out: unknown = {};
    if (system.includes("document assistant inside Lawfecta, writing one")) { writes++; const answer = draftAnswer; if (hold) await hold; out = answer; }
    else if (body.response_format && system.includes("legal operations tool")) out = { client_info: false, kinds: [] };
    return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const storage: Storage = { signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.reject(new Error("missing")), remove: () => Promise.resolve(), put: () => Promise.resolve() };
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() };
}
// deno-lint-ignore no-explicit-any
const one = async (q: string, a: unknown[] = []): Promise<any> => (await pool.query(q, a)).rows[0];
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `bg${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const STEPS = ["Check the trust balance in Clio.", "Send the closing letter.", "Approve the file for archiving."];
const sopDraft = (title: string) => ({ document: { type: "sop", title, lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Do " + title.toLowerCase() + ".", scope: "Every matter.",
  trigger: "The work is asked for.", before_you_start: ["Access to Clio"], timing: "Within 1 business day.", quality_check: ["The result is in the matter notes"], done_when: "The result is recorded.", saved_in: "Clio",
  related_links: [{ label: "Matter checklist", url: "" }], decisions: [{ if: "something is unusual", then: "Send it to the attorney.", attorney_decides: true, escalate_to: "Attorney" }],
  steps: STEPS.map((text, i) => ({ text, raci: i === 2 ? { Attorney: "R,A" } : { Paralegal: "R,A" }, role: i === 2 ? "Attorney" : "Paralegal", menu_path: "Clio > Matters" })) }, questions: ["Who signs the closing letter?"], notices: [] });
const ask = (o: string, title: string, rid: string, type = "sop") => ({ org_id: o, type, request_id: rid, answers: { name: title, trigger: "The work is asked for", done: "Recorded", roles: ["Attorney", "Paralegal"], systems: ["Clio"], timing: "1 day", attorney_steps: "none", problems: "none" } });
const start = async (who: M, o: string, title: string, rid: string, type = "sop") => (await call("POST", "/documents/draft/start", who.token, ask(o, title, rid, type))).body;
const jobs = async (who: M) => (await call("GET", "/documents/draft/jobs", who.token)).body;
const firmBody = (owner: M) => ({ size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] },
  roles: [{ name: "Attorney", kind: "attorney", person_id: owner.id }, { name: "Paralegal", kind: "staff" }, { name: "Outsourced freelancer", kind: "freelancer" }] });
const setTo = (key: string, v: unknown) => pool.query("update settings set value = $2::jsonb where key = $1", [key, JSON.stringify(v)]);
// Waits for something the background writing does after the answer went out
async function until<T>(what: () => Promise<T | null | undefined | false>, why: string): Promise<T> {
  for (let i = 0; i < 200; i++) { const v = await what(); if (v) return v; await new Promise((r) => setTimeout(r, 50)); }
  throw new Error("waited too long for: " + why);
}
// The stand-in AI stops at the next document until the returned function is called
function holdAi() { let go = () => {}; hold = new Promise<void>((r) => { go = r; }); return () => { go(); hold = null; }; }
const jobRow = (id: string) => one("select * from doc_draft_jobs where id = $1", [id]);
const notes = async (who: M, channel: string) => (await pool.query("select title, body, link, status, dedupe_key from notifications where person_id = $1 and channel = $2 order by created_at", [who.id, channel])).rows;
const docsOf = async (o: string, rid: string) => Number((await one("select count(*) n from playbooks where org_id = $1 and request_id = $2", [o, rid])).n);

const SWITCHES = ["document_standard", "playbook_library", "ai_generation", "profiles", "gen_background", "gen_progress", "usage_limits_enforced"];
const KEYS = ["documents.draft_job.wait_seconds", "documents.draft_job.timeout_seconds", "documents.draft_job.away_seconds", "documents.draft_job.estimate_seconds",
  "documents.draft_job.late_seconds", "documents.draft_job.keep_days", "documents.draft_job.poll_fails"];
let att: M, other: M, bare: M;
let org = "", org2 = "", org3 = "";
// deno-lint-ignore no-explicit-any
let switchesWas: any[] = [], settingsWas: any[] = [];

Deno.test("setup", async () => {
  switchesWas = (await pool.query("select key, state from feature_switches where key = any ($1)", [SWITCHES])).rows;
  settingsWas = (await pool.query("select key, value from settings where key = any ($1)", [KEYS])).rows;
  assertEquals(Object.fromEntries(settingsWas.map((r) => [r.key, r.value])), { "documents.draft_job.wait_seconds": 3, "documents.draft_job.timeout_seconds": 360, "documents.draft_job.away_seconds": 20,
    "documents.draft_job.estimate_seconds": 90, "documents.draft_job.late_seconds": 240, "documents.draft_job.keep_days": 30, "documents.draft_job.poll_fails": 5 }, "the seven numbers are settings");
  await pool.query("update feature_switches set state = 'everyone' where key = any ($1) and key not in ('gen_background', 'usage_limits_enforced')", [SWITCHES]);
  att = await member(1, "att_business", "Ada Owner"); other = await member(2, "att_pro", "Otto Other"); bare = await member(3, "att_pro", "Nora New");
  for (const m of [att, other, bare]) {
    await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Background Legal\",\"practice_areas\":[\"Family law\"]}', '{}', 100)", [m.id]);
    await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [m.id, "B" + m.bd]);
    await pool.query("select dela_profile_refresh($1, 'attorney')", [m.id]);
  }
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  org2 = (await one("select dela_side_org($1, 'attorney') o", [other.id])).o;
  org3 = (await one("select dela_side_org($1, 'attorney') o", [bare.id])).o;
  // Ada and Otto have a firm profile for documents; Nora has none
  assertEquals((await call("POST", "/documents/firm", att.token, firmBody(att))).body.ok, true);
  assertEquals((await call("POST", "/documents/firm", other.token, firmBody(other))).body.ok, true);
});

Deno.test("switch off: the start says background_off, the list is the member's own (empty) and never an error, and nothing is written", async () => {
  assertEquals((await pool.query("select state from feature_switches where key = 'gen_background'")).rows[0].state !== "everyone", true);
  await pool.query("update feature_switches set state = 'off' where key = 'gen_background'");
  draftAnswer = sopDraft("Close a matter");
  const before = writes;
  assertEquals(await start(att, org, "Close a matter", "off1"), { ok: false, reason: "background_off" });
  assertEquals(await jobs(att), { ok: true, jobs: [], estimate_seconds: await rpc("dela_draft_job_estimate", {}), side: "attorney" });
  assertEquals([writes, await docsOf(org, "off1"), Number((await one("select count(*) n from doc_draft_jobs where person_id = $1", [att.id])).n)], [before, 0, 0], "no AI call, no document, no job");
  // The old route is untouched
  const old = (await call("POST", "/documents/draft", att.token, ask(org, "Close a matter", "off1"))).body;
  assertEquals([old.ok, old.job], [true, undefined], JSON.stringify(old));
  await pool.query("update feature_switches set state = 'everyone' where key = 'gen_background'");
});

Deno.test("a bad request and a missing login are refused as on the old route", async () => {
  assertEquals((await call("POST", "/documents/draft/start", att.token, { org_id: org, type: "sop", answers: { name: "x" } })).status, 400, "no request_id");
  assertEquals((await call("POST", "/documents/draft/start", att.token, { request_id: "x1", type: "sop" })).status, 400, "no org_id");
  assertEquals((await call("POST", "/documents/draft/start", "ds_test_nobody", ask(org, "x", "x2"))).status, 401);
  assertEquals((await call("GET", "/documents/draft/jobs", "ds_test_nobody")).status, 401);
  assertEquals((await call("POST", "/documents/draft/seen", att.token, { id: "not-an-id" })).status, 400);
});

Deno.test("a refusal comes back at once, unchanged, and no job stays unseen", async () => {
  const before = writes;
  // No firm profile for documents
  let r = await start(bare, org3, "Close a matter", "ref1");
  assertEquals([r.ok, r.reason, r.pending, r.job.status, r.job.reason], [false, "firm_profile_needed", undefined, "failed", "firm_profile_needed"], JSON.stringify(r));
  assertEquals((await jobs(bare)).jobs, [], "the browser shows the refusal itself: nothing waits in the list");
  // No name
  r = (await call("POST", "/documents/draft/start", att.token, { org_id: org, type: "sop", request_id: "ref2", answers: { name: "" } })).body;
  assertEquals([r.ok, r.reason, r.job.status], [false, "name_needed", "failed"], JSON.stringify(r));
  assertEquals((await jobs(att)).jobs, []);
  assertEquals([writes, (await notes(att, "in_app")).length, (await notes(bare, "in_app")).length], [before, 0, 0], "the AI was not asked and nobody is notified");
  // The same request again, now with a name: a failed job starts again and is written (here quickly, so it comes back whole)
  draftAnswer = sopDraft("Open a matter");
  r = await start(att, org, "Open a matter", "ref2");
  assertEquals([r.ok, r.pending, typeof r.id, r.written_as, r.questions, r.job.status, r.job.playbook_id === r.id, r.job.title], [true, undefined, "string", "sop", ["Who signs the closing letter?"], "ready", true, "Open a matter"], JSON.stringify(r));
  assertEquals([(await jobs(att)).jobs, (await notes(att, "in_app")).length, await docsOf(org, "ref2")], [[], 0, 1], "a quick answer is shown by the browser itself: seen, and no notification");
});

Deno.test("a slow writing: pending, then working in the list, then ready with the result; one document; the member is here, so a notification and no email", async () => {
  await setTo("documents.draft_job.wait_seconds", 0.2);
  draftAnswer = sopDraft("Bill a matter");
  const before = writes, release = holdAi();
  const r = await start(att, org, "Bill a matter", "slow1");
  assertEquals([r.ok, r.pending, r.id, r.job.request_id, r.job.status, typeof r.job.started_at, r.job.estimate_seconds > 0], [true, true, undefined, "slow1", "working", "string", true], JSON.stringify(r));
  let l = await jobs(att);
  assertEquals([l.ok, l.jobs.length, l.jobs[0].id, l.jobs[0].status, l.jobs[0].result, l.jobs[0].doc_type, l.jobs[0].title, l.estimate_seconds > 0], [true, 1, r.job.id, "working", null, "sop", "Bill a matter", true], JSON.stringify(l));
  assertEquals(l.side, "attorney", "the list says which workspace it is for");
  // The same request while it is being written: the same job, and the AI is not asked again
  const again = await start(att, org, "Bill a matter", "slow1");
  assertEquals([again.ok, again.pending, again.job.id, again.job.status], [true, true, r.job.id, "working"], JSON.stringify(again));
  assertEquals(await docsOf(org, "slow1"), 0, "nothing is saved yet");
  release();
  await until(async () => (await jobRow(r.job.id)).notified_at, "the job to finish and tell the member");
  l = await jobs(att);
  const j = l.jobs[0];
  assertEquals([j.id, j.status, j.reason, j.title, j.doc_type, typeof j.finished_at, j.result.ok, j.result.id, j.result.questions, j.result.written_as], [r.job.id, "ready", "", "Bill a matter", "sop", "string", true, j.playbook_id, ["Who signs the closing letter?"], "sop"], JSON.stringify(j));
  assertEquals([writes - before, await docsOf(org, "slow1")], [1, 1], "one writing, one document");
  assertEquals(await notes(att, "in_app"), [{ title: "Your SOP is ready", body: "\"Bill a matter\" is written and saved in your Library. Open it to read it and make your changes.", link: "/dela?tab=library&pb=" + j.playbook_id, status: "queued",
    dedupe_key: "draftjob:" + j.id + ":1:in_app" }]);
  assertEquals(await notes(att, "email"), [], "the member's browser was asking: no email");
  // Started again after it is ready: the same answer, nothing new
  const third = await start(att, org, "Bill a matter", "slow1");
  assertEquals([third.ok, third.pending, third.id, third.job.status, writes - before, await docsOf(org, "slow1"), (await notes(att, "in_app")).length], [true, undefined, j.playbook_id, "ready", 1, 1, 1], JSON.stringify(third));
  assertEquals((await call("GET", "/playbooks/get?id=" + j.playbook_id, att.token)).body.playbook.title, "Bill a matter", "the document is in the Library");
});

Deno.test("another member cannot see the job or mark it seen; seen hides it for its owner and is the same twice", async () => {
  const mine = (await jobs(att)).jobs[0];
  assertEquals((await jobs(other)).jobs, [], "another member's list is their own");
  assertEquals((await call("POST", "/documents/draft/seen", other.token, { id: mine.id })).body, { ok: false, reason: "not_found" });
  assertEquals((await call("POST", "/documents/draft/seen", att.token, { id: crypto.randomUUID() })).body, { ok: false, reason: "not_found" }, "a missing job answers the same");
  assertEquals((await jobs(att)).jobs.length, 1, "still there for its owner");
  assertEquals((await call("POST", "/documents/draft/seen", att.token, { id: mine.id })).body, { ok: true });
  assertEquals((await call("POST", "/documents/draft/seen", att.token, { id: mine.id })).body, { ok: true });
  assertEquals((await jobs(att)).jobs, []);
});

Deno.test("two starts of one request at the same moment write one document", async () => {
  draftAnswer = sopDraft("Archive the file");
  const before = writes, release = holdAi();
  const [a, b] = await Promise.all([start(other, org2, "Archive the file", "twice1"), start(other, org2, "Archive the file", "twice1")]);
  assertEquals([a.pending, b.pending, a.job.id === b.job.id], [true, true, true], JSON.stringify([a, b]));
  release();
  await until(async () => (await jobRow(a.job.id)).notified_at, "the job to finish");
  assertEquals([writes - before, await docsOf(org2, "twice1"), (await jobs(other)).jobs.length, (await notes(other, "in_app")).length], [1, 1, 1, 1], "one AI request, one document, one job, one notification");
});

// Step 143 fix 1b: a reload in the middle of a writing, then the click again, sends the same request a second time on
// the old route. When both end at the same moment the second must get the document, not a server error.
Deno.test("fix 1b: one request sent twice on the old route, both ending at the same moment: both answers are the one document", async () => {
  draftAnswer = sopDraft("Close the month");
  const release = holdAi();
  const both = Promise.all([call("POST", "/documents/draft", other.token, ask(org2, "Close the month", "same1")), call("POST", "/documents/draft", other.token, ask(org2, "Close the month", "same1"))]);
  await new Promise((r) => setTimeout(r, 300));
  release();
  const [a, b] = await both;
  assertEquals([a.status, b.status, a.body.ok, b.body.ok], [200, 200, true, true], JSON.stringify([a.body, b.body]));
  assertEquals([a.body.id === b.body.id, await docsOf(org2, "same1")], [true, 1], "the same document for both, and one saved");
});

Deno.test("the member has left: the notification and one email, through the mail adapter; never a second of either", async () => {
  draftAnswer = sopDraft("Remote work");
  const release = holdAi();
  const r = await start(other, org2, "Remote work", "away1", "policy");
  assertEquals(r.pending, true, JSON.stringify(r));
  // No sign from the browser for longer than the setting (20 seconds)
  await pool.query("update doc_draft_jobs set last_poll_at = now() - interval '21 seconds' where id = $1", [r.job.id]);
  release();
  await until(async () => (await notes(other, "email")).find((n: { status: string }) => n.status === "sent"), "the email to be sent");
  const row = await jobRow(r.job.id);
  const key = "draftjob:" + r.job.id + ":1";
  assertEquals((await notes(other, "in_app")).filter((n: { dedupe_key: string }) => n.dedupe_key.startsWith(key)).map((n: { title: string; link: string }) => [n.title, n.link]), [["Your policy is ready", "/dela?tab=library&pb=" + row.playbook_id]]);
  assertEquals((await notes(other, "email")).map((n: { title: string; status: string; dedupe_key: string }) => [n.title, n.status, n.dedupe_key]), [["Your policy is ready", "sent", key + ":email"]], "one email, with the subject starting with a capital letter");
  assertEquals((await one("select provider from notifications where dedupe_key = $1", [key + ":email"])).provider, "log", "sent by the mail adapter (the test site's sender only logs)");
  // The finish arriving again, and the list asked again, tell nobody twice
  assertEquals((await rpc("dela_draft_job_finish", { p_job: r.job.id, p_attempt: 1, p_ok: true, p_reason: "", p_result: { ok: true, id: row.playbook_id }, p_inline: false }) as { reason: string }).reason, "stale");
  await jobs(other);
  assertEquals([(await notes(other, "email")).length, (await notes(other, "in_app")).filter((n: { dedupe_key: string }) => n.dedupe_key.startsWith(key)).length], [1, 1]);
  // A member who stopped the optional emails gets the notification only
  await pool.query("select dela_email_optional_set($1, false)", [other.id]);
  draftAnswer = sopDraft("Travel");
  const release2 = holdAi();
  const q = await start(other, org2, "Travel", "away2", "policy");
  await pool.query("update doc_draft_jobs set last_poll_at = now() - interval '5 minutes' where id = $1", [q.job.id]);
  release2();
  await until(async () => (await one("select status from notifications where dedupe_key = $1", ["draftjob:" + q.job.id + ":1:email"]))?.status === "suppressed", "the email to be held back");
  assertEquals((await one("select count(*) n from notifications where dedupe_key = $1", ["draftjob:" + q.job.id + ":1:in_app"])).n, "1", "the notification is still there");
  await pool.query("select dela_email_optional_set($1, true)", [other.id]);
});

Deno.test("a writing that fails after the page was told to wait: a failed job and the 'could not be written' notification", async () => {
  for (const j of (await jobs(att)).jobs) await call("POST", "/documents/draft/seen", att.token, { id: j.id });
  const was = (await notes(att, "in_app")).length;
  draftAnswer = {}; // the AI answers with nothing usable
  const release = holdAi();
  const r = await start(att, org, "Conflict check", "fail1");
  assertEquals(r.pending, true, JSON.stringify(r));
  release();
  await until(async () => (await jobRow(r.job.id)).notified_at, "the job to fail and tell the member");
  const l = await jobs(att);
  assertEquals([l.jobs.length, l.jobs[0].status, l.jobs[0].reason, l.jobs[0].result, l.jobs[0].playbook_id, await docsOf(org, "fail1")], [1, "failed", "ai_failed", null, null, 0], JSON.stringify(l));
  const n = (await notes(att, "in_app")).slice(was);
  assertEquals(n.map((x: { title: string; body: string; link: string }) => [x.title, x.body, x.link]), [["Your SOP could not be written", "Nothing was saved. Open the chat and click the Generate button again.", "/dela?tab=delegate"]]);
  // Generate again with the same request: the failed job starts again and this time is written
  draftAnswer = sopDraft("Conflict check");
  const release2 = holdAi();
  const again = await start(att, org, "Conflict check", "fail1");
  assertEquals([again.pending, again.job.id, again.job.status], [true, r.job.id, "working"], JSON.stringify(again));
  release2();
  await until(async () => (await jobRow(r.job.id)).notified_at, "the second attempt to finish");
  const done = (await jobs(att)).jobs[0];
  assertEquals([done.status, done.reason, await docsOf(org, "fail1"), (await notes(att, "in_app")).slice(was).map((x: { title: string }) => x.title)], ["ready", "", 1, ["Your SOP could not be written", "Your SOP is ready"]], "each attempt tells the member once");
  await call("POST", "/documents/draft/seen", att.token, { id: done.id });
});

Deno.test("a job still working past the timeout reads, and is stored, as failed (timed_out); the queued check does the same", async () => {
  draftAnswer = sopDraft("Trust accounting");
  const release = holdAi();
  const r = await start(att, org, "Trust accounting", "late1");
  assertEquals(r.pending, true, JSON.stringify(r));
  assertEquals((await one("select count(*) n from jobs where kind = 'draft_job_check' and payload->>'job_id' = $1 and run_at > now() + interval '300 seconds'", [r.job.id])).n, "1", "a check is queued for after the timeout");
  assertEquals((await jobs(att)).jobs[0].status, "working");
  await pool.query("update doc_draft_jobs set started_at = now() - interval '361 seconds' where id = $1", [r.job.id]);
  const l = await jobs(att);
  assertEquals([l.jobs[0].id, l.jobs[0].status, l.jobs[0].reason, l.jobs[0].result], [r.job.id, "failed", "timed_out", null], JSON.stringify(l));
  const row = await jobRow(r.job.id);
  assertEquals([row.status, row.reason, row.finished_at !== null], ["failed", "timed_out", true], "stored");
  // The timeout is the setting, not a number in the code
  release();
  await until(async () => (await jobRow(r.job.id)).status === "ready", "the late writing to end");
  assertEquals((await jobs(att)).jobs[0].status, "ready", "a writing that ends after all shows its real result");
  await call("POST", "/documents/draft/seen", att.token, { id: r.job.id });
  await setTo("documents.draft_job.timeout_seconds", 5);
  draftAnswer = sopDraft("Fee agreements");
  const release2 = holdAi();
  const q = await start(att, org, "Fee agreements", "late2");
  await pool.query("update doc_draft_jobs set started_at = now() - interval '6 seconds' where id = $1", [q.job.id]);
  assertEquals(await rpc("dela_draft_job_expire", { p_job: q.job.id }), true, "the check the worker runs (job kind draft_job_check) closes it");
  assertEquals([(await jobRow(q.job.id)).reason, (await jobs(att)).jobs[0].reason], ["timed_out", "timed_out"]);
  await setTo("documents.draft_job.timeout_seconds", 360);
  release2();
  await until(async () => (await jobRow(q.job.id)).status === "ready", "the late writing to end");
  await call("POST", "/documents/draft/seen", att.token, { id: q.job.id });
});

// ---------- Step 143 fix 1 ----------

Deno.test("fix 1: the server is told to keep working after it answers: EdgeRuntime.waitUntil receives the writing", async () => {
  for (const j of (await jobs(att)).jobs) await call("POST", "/documents/draft/seen", att.token, { id: j.id });
  const got: Promise<unknown>[] = [];
  // deno-lint-ignore no-explicit-any
  (globalThis as any).EdgeRuntime = { waitUntil: (p: Promise<unknown>) => { got.push(p); } };
  try {
    draftAnswer = sopDraft("Keep writing");
    const release = holdAi();
    const r = await start(att, org, "Keep writing", "wu1");
    assertEquals([r.pending, r.job.status], [true, "working"], JSON.stringify(r));
    assertEquals(got.length, 1, "the answer went out and the rest of the writing was handed to EdgeRuntime.waitUntil, once");
    assertEquals((await jobRow(r.job.id)).status, "working", "and it has not ended yet");
    release();
    await got[0];
    assertEquals([(await jobRow(r.job.id)).status, await docsOf(org, "wu1")], ["ready", 1], "what waitUntil was given is the writing itself: when it ends, the job is ready and the document is saved");
    // An answer that comes back at once needs no waitUntil
    await setTo("documents.draft_job.wait_seconds", 3);
    const quick = (await call("POST", "/documents/draft/start", att.token, { org_id: org, type: "sop", request_id: "wu2", answers: { name: "" } })).body;
    assertEquals([quick.reason, got.length], ["name_needed", 1], JSON.stringify(quick));
    await call("POST", "/documents/draft/seen", att.token, { id: r.job.id });
  } finally {
    // deno-lint-ignore no-explicit-any
    delete (globalThis as any).EdgeRuntime;
    await setTo("documents.draft_job.wait_seconds", 0.2);
  }
});

Deno.test("fix 1: the 'ready' email has no document title; the notification inside Dela AI keeps it", async () => {
  draftAnswer = sopDraft("Closing the Smith divorce");
  const release = holdAi();
  const r = await start(att, org, "Closing the Smith divorce", "mail1");
  assertEquals(r.pending, true, JSON.stringify(r));
  await pool.query("update doc_draft_jobs set last_poll_at = now() - interval '21 seconds' where id = $1", [r.job.id]);
  release();
  const key = "draftjob:" + r.job.id + ":1";
  await until(async () => (await one("select status from notifications where dedupe_key = $1", [key + ":email"]))?.status === "sent", "the email to be sent");
  const row = await jobRow(r.job.id);
  const mail = await one("select title, body, link from notifications where dedupe_key = $1", [key + ":email"]);
  assertEquals(mail, { title: "Your SOP is ready", body: "Your SOP is written and saved in your Library. Open Dela AI to read it and make your changes.", link: "/dela?tab=library&pb=" + row.playbook_id });
  assertEquals(/smith|divorce/i.test(JSON.stringify(mail)), false, "nothing of the title is in the email");
  const inApp = await one("select title, body from notifications where dedupe_key = $1", [key + ":in_app"]);
  assertEquals(inApp, { title: "Your SOP is ready", body: "\"Closing the Smith divorce\" is written and saved in your Library. Open it to read it and make your changes." });
  await call("POST", "/documents/draft/seen", att.token, { id: r.job.id });
});

Deno.test("fix 1: at the plan's limit for saved documents the refusal comes back at once on the background path, and nothing is written", async () => {
  await setTo("documents.draft_job.wait_seconds", 3);
  const was = (await one("select state from feature_switches where key = 'usage_limits_enforced'")).state;
  await pool.query("update feature_switches set state = 'everyone' where key = 'usage_limits_enforced'");
  try {
    // A plan with a limit for saved documents in every test database (Plus)
    const free = await member(4, "att_plus", "Fay Full");
    await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Free Legal\",\"practice_areas\":[\"Family law\"]}', '{}', 100)", [free.id]);
    await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [free.id, "B" + free.bd]);
    await pool.query("select dela_profile_refresh($1, 'attorney')", [free.id]);
    const o = (await one("select dela_side_org($1, 'attorney') o", [free.id])).o;
    assertEquals((await call("POST", "/documents/firm", free.token, firmBody(free))).body.ok, true);
    const limit = Number((await one("select dela_pb_limit($1) n", [o])).n);
    assert(limit > 0 && limit < 60, "the plan has a limit for saved documents: " + limit);
    for (let i = 0; i < limit; i++) await pool.query("insert into playbooks (org_id, title, request_id, created_by) values ($1, $2, $3, $4)", [o, "Kept " + i, "kept" + i, free.id]);
    draftAnswer = sopDraft("One too many");
    const before = writes;
    const r = await start(free, o, "One too many", "lim1");
    assertEquals([r.ok, r.reason, r.pending, r.count, r.limit, r.job.status, r.job.reason], [false, "playbook_limit", undefined, limit, limit, "failed", "playbook_limit"], JSON.stringify(r));
    assertEquals([(await jobs(free)).jobs, await docsOf(o, "lim1"), writes - before, (await notes(free, "in_app")).length, (await notes(free, "email")).length], [[], 0, 0, 0, 0],
      "no job waits, no document, Dela AI was not asked, and the page shows the refusal itself: no notification");
    await pool.query("delete from jobs where person_id = $1 and kind in ('draft_job_check', 'send_email')", [free.id]);
  } finally {
    await pool.query("update feature_switches set state = $1 where key = 'usage_limits_enforced'", [was]);
    await setTo("documents.draft_job.wait_seconds", 0.2);
  }
});

Deno.test("fix 1: a start with another firm's Library is refused; no document is saved there and no job stays pending", async () => {
  await setTo("documents.draft_job.wait_seconds", 3);
  try {
    draftAnswer = sopDraft("Not my Library");
    const mine = (await jobs(other)).jobs.length;
    const r = await start(other, org, "Not my Library", "xorg1");
    assertEquals([r.ok, r.pending, typeof r.reason], [false, undefined, "string"], JSON.stringify(r));
    assertEquals([await docsOf(org, "xorg1"), Number((await one("select count(*) n from playbooks where org_id = $1 and title = 'Not my Library'", [org])).n)], [0, 0], "nothing is saved in the other firm's Library");
    const row = await one("select status, seen_at from doc_draft_jobs where person_id = $1 and request_id = 'xorg1'", [other.id]);
    // step 156 (attack test 2026-12-31): the start is refused before a job is written, so no row carries the other firm's id
    assertEquals([row, (await jobs(other)).jobs.length, (await jobs(att)).jobs.length], [undefined, mine, 0], "no job is written, and the other firm's owner never sees one");
  } finally {
    await setTo("documents.draft_job.wait_seconds", 0.2);
  }
});

Deno.test("fix 1: a writing that timed out is not written a second time while the first may still end", async () => {
  draftAnswer = sopDraft("Intake call");
  const before = writes, release = holdAi();
  const r = await start(att, org, "Intake call", "twice2");
  assertEquals(r.pending, true, JSON.stringify(r));
  await pool.query("update doc_draft_jobs set started_at = now() - interval '361 seconds' where id = $1", [r.job.id]);
  let l = await jobs(att);
  assertEquals([l.jobs[0].status, l.jobs[0].reason], ["failed", "timed_out"], JSON.stringify(l));
  assertEquals((await notes(att, "in_app")).at(-1).body, "Dela AI did not finish in time. Open the chat and click the Generate button again. If your SOP was written after all, it opens.");
  // The member clicks "Generate SOP now" again: the same request
  const again = await start(att, org, "Intake call", "twice2");
  assertEquals([again.ok, again.pending, again.job.id, again.job.status], [true, true, r.job.id, "working"], JSON.stringify(again));
  assertEquals([writes - before, (await jobRow(r.job.id)).attempt], [1, 1], "Dela AI was not asked a second time: the page waits for the first writing");
  l = await jobs(att);
  assertEquals(l.jobs[0].status, "working", "and the list does not time it out again at once");
  release();
  await until(async () => (await jobRow(r.job.id)).status === "ready", "the first writing to end");
  assertEquals([writes - before, await docsOf(org, "twice2"), (await jobs(att)).jobs[0].status], [1, 1, "ready"], "one writing, one document, shown as ready");
  await call("POST", "/documents/draft/seen", att.token, { id: r.job.id });
  // After the set time with no end, and with the document saved after all, the click finds the document
  draftAnswer = sopDraft("Engagement letter");
  const release2 = holdAi();
  const q = await start(att, org, "Engagement letter", "twice3");
  await pool.query("update doc_draft_jobs set started_at = now() - interval '361 seconds' where id = $1", [q.job.id]);
  await jobs(att);
  release2();
  // The writing saved its document but its report was lost
  await until(async () => (await jobRow(q.job.id)).status === "ready", "the late writing to end");
  const pbId = (await jobRow(q.job.id)).playbook_id;
  await pool.query("update doc_draft_jobs set status = 'failed', reason = 'timed_out', playbook_id = null, result = null, late_until = now() - interval '1 second' where id = $1", [q.job.id]);
  const w = writes;
  const found = await start(att, org, "Engagement letter", "twice3");
  assertEquals([found.ok, found.pending, found.id, found.job.status, found.job.playbook_id, writes - w, await docsOf(org, "twice3")], [true, undefined, pbId, "ready", pbId, 0, 1], JSON.stringify(found));
});

Deno.test("fix 1: the switch turned off while Dela AI writes: the member still sees the job, the same request is not written again, and it ends", async () => {
  for (const j of (await jobs(att)).jobs) await call("POST", "/documents/draft/seen", att.token, { id: j.id });
  draftAnswer = sopDraft("Switch off");
  const before = writes, release = holdAi();
  const r = await start(att, org, "Switch off", "sw1");
  assertEquals(r.pending, true, JSON.stringify(r));
  await pool.query("update feature_switches set state = 'off' where key = 'gen_background'");
  try {
    const l = await jobs(att);
    assertEquals([l.ok, l.jobs.length, l.jobs[0].id, l.jobs[0].status, l.side], [true, 1, r.job.id, "working", "attorney"], JSON.stringify(l));
    const again = await start(att, org, "Switch off", "sw1");
    assertEquals([again.ok, again.pending, again.job.id, again.job.status, again.job.result, again.job.estimate_seconds > 0], [true, true, r.job.id, "working", undefined, true], JSON.stringify(again));
    assertEquals(writes - before, 1, "the running request is not written a second time in the older way");
    // A new request, with the switch off, still goes the older way
    assertEquals(await start(att, org, "Something else", "sw2"), { ok: false, reason: "background_off" });
    release();
    await until(async () => (await jobRow(r.job.id)).status === "ready", "the writing to end with the switch off");
    const done = (await jobs(att)).jobs[0];
    assertEquals([done.id, done.status, await docsOf(org, "sw1"), writes - before], [r.job.id, "ready", 1, 1], "it ends as ready, with one document");
    // The same request once more, switch still off: the older route answers with that same document
    const old = (await call("POST", "/documents/draft", att.token, ask(org, "Switch off", "sw1"))).body;
    assertEquals([old.ok, old.id, old.duplicate, await docsOf(org, "sw1")], [true, done.playbook_id, true, 1], JSON.stringify(old));
    await call("POST", "/documents/draft/seen", att.token, { id: r.job.id });
  } finally {
    await pool.query("update feature_switches set state = 'everyone' where key = 'gen_background'");
  }
});

Deno.test("fix 1: the page gets the first wait and the failed reads it accepts with the member's own data, only with the status card on", async () => {
  await pool.query("update doc_draft_jobs set status = 'failed', reason = 'test_estimate' where status = 'ready'");
  await setTo("documents.draft_job.estimate_seconds", 120);
  let me = (await call("GET", "/me", att.token)).body.me;
  assertEquals([me.switches.gen_progress, me.gen], [true, { first_seconds: 120, poll_fails: 5 }], JSON.stringify(me.gen));
  await pool.query("update feature_switches set state = 'off' where key = 'gen_progress'");
  me = (await call("GET", "/me", att.token)).body.me;
  assertEquals([!!me.switches.gen_progress, me.gen], [false, undefined], "without the status card the page is sent no numbers");
  await pool.query("update feature_switches set state = 'everyone' where key = 'gen_progress'");
  await setTo("documents.draft_job.estimate_seconds", 90);
});

Deno.test("the wait shown: the setting until three writings finished, then the middle of the newest 20, rounded to 5 seconds", async () => {
  // Only this file writes this table. The finished jobs of the tests above are set aside for the count.
  await pool.query("update doc_draft_jobs set status = 'failed', reason = 'test_estimate' where status = 'ready'");
  await setTo("documents.draft_job.estimate_seconds", 75);
  assertEquals([(await jobs(att)).estimate_seconds, (await jobs(bare)).estimate_seconds], [75, 75], "no finished writing: the setting");
  const add = (secs: number, rid: string) => pool.query(`insert into doc_draft_jobs (person_id, side, org_id, request_id, status, started_at, finished_at, seen_at)
    values ($1, 'attorney', $2, $3, 'ready', now() - make_interval(secs => $4), now(), now())`, [bare.id, org3, rid, secs]);
  await add(41, "e1"); await add(48, "e2");
  assertEquals((await jobs(att)).estimate_seconds, 75, "two are not enough");
  await add(90, "e3");
  assertEquals((await jobs(att)).estimate_seconds, 50, "the middle of 41, 48 and 90 is 48, shown as 50");
  await add(100, "e4"); await add(102, "e5");
  assertEquals((await jobs(att)).estimate_seconds, 90, "the middle of five");
  draftAnswer = sopDraft("Calendar a deadline");
  const release = holdAi();
  const r = await start(att, org, "Calendar a deadline", "est1");
  assertEquals([r.pending, r.job.estimate_seconds], [true, 90], "the start gives the same number");
  release();
  await until(async () => (await jobRow(r.job.id)).status === "ready", "the writing to end");
  await pool.query("delete from doc_draft_jobs where person_id = $1 and request_id like 'e_'", [bare.id]);
});

Deno.test("teardown", async () => {
  for (const w of switchesWas) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  for (const s of settingsWas) await pool.query("update settings set value = $2::jsonb where key = $1", [s.key, JSON.stringify(s.value)]);
  assert((await pool.query("select 1 from feature_switches where key = 'gen_background' and state = 'off'")).rowCount === 1, "the switch is off again");
  // The jobs this file queued for the worker (the timeout checks and the emails already sent here)
  await pool.query("delete from jobs where person_id = any ($1) and kind in ('draft_job_check', 'send_email')", [[att.id, other.id, bare.id]]);
  await pool.query("delete from jobs where kind in ('draft_job_check', 'send_email') and person_id in (select id from people where bd_member_id = $1)", [BD + 4]);
  await pool.end();
});
