// Step 108 (docs/briefs/step-108-freelancer-ai-in-place.md): writing help where a freelancer works, through the real api
// and database, with an AI stand-in that tries to break the rules. The proposal draft never carries a price, a number of
// days, a blank to fill in or contact details; the article draft keeps to the member's points, needs a plan that may
// write articles, and is refused for attorneys. Typed notes go through the sensitive data check first. Nothing is saved.
//   deno test -A supabase/functions/api/writing_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { readArticleDraft, readProposalDraft } from "./lib/writing/drafts.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const LAWFECTA = "sk-lawfecta" + "W".repeat(40); // rules-ok: a made-up test key
const prompts: string[] = [];
let aiCalls = 0;
const ARTICLE = "## Why the calendar slips\nDeadlines move when nobody owns the calendar. I check it every morning.\n\n## What I do each week\n- I compare the docket with the calendar.\n- I flag anything due in ten days.\n\n" +
  "Write to me at fran@example.com for more.\n\n## A common mistake\nTeams enter the hearing date and forget the response date. I enter both, with a reminder before each one.\n\nA steady routine keeps the calendar right. It takes ten minutes a day.";
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.endsWith("/chat/completions")) return new Response("{}", { status: 404 });
  const body = JSON.parse(String(init.body));
  const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
  prompts.push(system + "\n" + user);
  aiCalls++;
  let out: unknown = {};
  if (system.includes("write a proposal for one gig")) out = { included: "Call each new client\nLog every call in Clio. All of this for $400 flat.", excluded: "Court filings are not included.", schedule: "Calls first, then the log. Done in 5 days.",
    qualifications: "Five years of intake calls for family law firms.\nI use Clio every day.", message: "Happy to start by [date]. Thank you.", price: 400, questions: ["When can you start?", "Which tools?", "A third question"] };
  else if (system.includes("draft a community article")) out = user.includes("Too thin") ? { title: "Thin", body: "Short." } : { title: "How I keep a **discovery calendar** from slipping", body: ARTICLE, questions: ["Which tool do you use?"] };
  else if (system.includes("qualifications part of a proposal")) out = { qualifications: "Five years of intake.", included: "Calls" };
  return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
}) as typeof fetch;
const storage: Storage = {
  signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.reject(new Error("missing")), remove: () => Promise.resolve(), put: () => Promise.resolve(),
};
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `wr${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const CLIENT_NOTE = "My client Jane Roe, date of birth 03/04/1980, case number 2024-CV-01234, needs this fast.";
let att: M, fl: M, free: M;
let gig = "", closed = "";
let was: Array<{ key: string; state: string }> = [];
const used = async (who: M) => Number((await one("select coalesce(sum(used), 0) u from quota_usage where feature_key = 'ai.runs' and person_id = $1", [who.id])).u);

Deno.test("the rules in code: no price, no days, no blanks, no contact details; an article needs a title and a real body", () => {
  const d = readProposalDraft({ included: "Call each client. The price is $400.", excluded: "No filings.", schedule: "Draft first. Final in 3 days.", qualifications: "Five years. Email me at a@b.co.", message: "Start by [date].", questions: ["a", "b", "c"] })!;
  assertEquals(d.included, "Call each client.", "a sentence with an amount is gone");
  assertEquals(d.schedule, "Draft first.", "a sentence with a number of days is gone from the schedule");
  assert(!d.qualifications.includes("a@b.co"), "contact details are removed");
  assertEquals(d.message, "", "a box with a blank to fill in is left empty");
  assertEquals(d.questions.length, 2);
  // AI review of step 108: a price or a length of time in words, and a number of days in any box
  const w = readProposalDraft({ included: "Call each client. All of this for four hundred dollars. Delivered in 3 days.", excluded: "No filings.", schedule: "Draft first. Done in five days.", qualifications: "Five years of intake. Ten firms." })!;
  assertEquals([w.included, w.schedule, w.qualifications], ["Call each client.", "Draft first.", "Five years of intake. Ten firms."], "a price in words and days in any box are gone; years of experience stay");
  assertEquals(readProposalDraft({ excluded: "Only this" }), null, "an answer without the main boxes is not a draft");
  assertEquals(readProposalDraft(null), null);
  assertEquals(readArticleDraft({ title: "T", body: "Short." }), null, "a body that is not an article");
  const a = readArticleDraft({ title: "**My** title", body: ARTICLE + "\n\n![x](https://x.test/a.png) See [my site](https://x.test)." })!;
  assertEquals(a.title, "My title");
  assert(!a.body.includes("fran@example.com") && !a.body.includes("https://x.test") && a.body.includes("## Why the calendar slips"), "contact details, pictures and links are gone; headings stay");
});

Deno.test("setup: an attorney with an open gig and a closed one, a freelancer on Plus and one on Free", async () => {
  was = (await pool.query("select key, state from feature_switches where key in ('flex_gigs', 'profiles', 'ai_generation', 'community', 'fl_writing_help', 'tech_catalog')")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('flex_gigs', 'profiles', 'ai_generation', 'community')");
  await pool.query("update feature_switches set state = 'off' where key in ('fl_writing_help', 'tech_catalog')");
  att = await member(1, "att_pro", "Ann Attorney"); fl = await member(2, "fl_plus", "Fran Lance"); free = await member(3, "fl_free", "Fred Free");
  const org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  const pb = (await one(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values ($1, 'Intake', 'approved', 1, 1, 100, $2, $3) returning id`, [org, "wr-pb" + RUN, att.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [pb, { title: "Intake", steps: [{ text: "Call the new client" }] }, att.id]);
  const mk = async (status: string, tag: string) => (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, kind)
    values ($1, $2, $3, 1, $4, '{"task":"Call new clients","outcome":"Every client called","steps":["Call","Log"]}', 30000, 60000, $5, now(), now() + interval '14 days', $6, 'one_off') returning id`, [org, att.id, pb, "Intake calls " + tag, status, "wr" + tag + RUN])).id;
  gig = await mk("open", "o"); closed = await mk("closed", "c");
  for (const g of [gig, closed]) await pool.query("insert into gig_invitations (gig_id, freelancer_id, invited_by) values ($1, $2, $3)", [g, fl.id, att.id]);
});

Deno.test("Draft my proposal: off until the switch is on, freelancers only, an open gig only", async () => {
  assertEquals((await call("POST", "/proposals/help", fl.token, { gig_id: gig, full: true })).body.reason, "feature_off");
  assertEquals(aiCalls, 0, "nothing ran while it was off");
  await pool.query("update feature_switches set state = 'everyone' where key = 'fl_writing_help'");
  assertEquals((await call("POST", "/proposals/help", att.token, { gig_id: gig, full: true })).status, 403, "an attorney");
  const c = (await call("POST", "/proposals/help", fl.token, { gig_id: closed, full: true })).body;
  assertEquals([c.ok, c.reason], [false, "gig_not_open"], "a gig that takes no proposals: " + JSON.stringify(c).slice(0, 200));
  assertEquals(aiCalls, 0);
});

Deno.test("Draft my proposal: every box but the price and the days, checked in code, and nothing is saved", async () => {
  assertEquals((await call("POST", "/proposals/help", fl.token, { gig_id: gig, full: true, notes: "My SSN is 123-45-6789" })).body.ok, false, "sensitive notes are stopped first");
  assertEquals(aiCalls, 0);
  const before = await used(fl);
  const r = (await call("POST", "/proposals/help", fl.token, { gig_id: gig, full: true, notes: "I can start Monday" })).body;
  assertEquals([r.ok, r.full], [true, true], JSON.stringify(r).slice(0, 300));
  assertEquals(r.included, "Call each new client\nLog every call in Clio.", "the sentence with the amount is gone");
  assertEquals(r.schedule, "Calls first, then the log.");
  assertEquals(r.message, "", "a note with a blank to fill in is not offered");
  assertEquals([r.price, r.days, r.questions.length], [undefined, undefined, 2], "no price and no days in the answer");
  assert(prompts.at(-1)!.includes("Call new clients") && prompts.at(-1)!.includes("I can start Monday"), "the gig and the notes reach the AI");
  // Step 108b (seen on the site 2026-12-09: a draft told the attorney what the freelancer lacks): gaps go to the questions
  assert(prompts.at(-1)!.includes("Never point out a gap") && !prompts.at(-1)!.includes("say so in one honest sentence"), "the draft never argues against the freelancer");
  assert(await used(fl) > before, "it uses the member's Dela AI actions on Lawfecta's AI");
  assertEquals(Number((await one("select count(*) n from proposals where gig_id = $1", [gig])).n), 0, "no proposal was saved or sent");
  // The same click again (a double click) does not use a second DELA action
  const mid = await used(fl);
  const again = (await call("POST", "/proposals/help", fl.token, { gig_id: gig, full: true, notes: "I can start Monday" })).body;
  assertEquals([again.ok, await used(fl)], [true, mid], "the same request twice is counted once");
  // Notes that look like client information ask first; after the member says it is not, the draft is written
  const ci = (await call("POST", "/proposals/help", fl.token, { gig_id: gig, full: true, notes: CLIENT_NOTE })).body;
  assertEquals([ci.ok, ci.reason], [false, "looks_like_client_info"], JSON.stringify(ci).slice(0, 200));
  assertEquals((await call("POST", "/proposals/help", fl.token, { gig_id: gig, full: true, notes: CLIENT_NOTE, confirm_no_client_info: true })).body.ok, true, "after the member confirms, the draft is written");
  // The older button still drafts the qualifications alone
  const q = (await call("POST", "/proposals/help", fl.token, { gig_id: gig })).body;
  assertEquals([q.ok, q.qualifications, q.full], [true, "Five years of intake.", undefined]);
});

Deno.test("a gig that does not open says whether the freelancer's own profile is the reason", async () => {
  // Fred's profile is not ready: he is told so, for a real gig and for an id that does not exist alike
  const a = (await call("GET", "/gigs/get?id=" + gig, free.token)).body;
  const b = (await call("GET", "/gigs/get?id=" + crypto.randomUUID(), free.token)).body;
  assertEquals([a.ok, a.profile_ready, b.ok, b.profile_ready], [false, false, false, false], JSON.stringify([a, b]).slice(0, 300));
  // Fran is invited: the gig opens and nothing is added
  const c = (await call("GET", "/gigs/get?id=" + gig, fl.token)).body;
  assertEquals([c.ok, c.profile_ready], [true, undefined]);
});

Deno.test("Draft an article: a plan that may write, the member's own points, checked in code", async () => {
  const body = { topic: "How I keep a discovery calendar from slipping", notes: "I check the docket every morning. I enter the response date and the hearing date." };
  assertEquals((await call("POST", "/articles/draft", att.token, body)).status, 403, "an attorney");
  const f = (await call("POST", "/articles/draft", free.token, body)).body;
  assertEquals(f.reason, "articles_plan_needed", "the Free plan may not write articles: " + JSON.stringify(f).slice(0, 200));
  assertEquals((await call("POST", "/articles/draft", fl.token, { topic: "Hi", notes: "x" })).body.reason, "tell_us_more");
  assertEquals((await call("POST", "/articles/draft", fl.token, { ...body, notes: body.notes + " SSN 123-45-6789" })).body.ok, false, "sensitive data is stopped first");
  const n = aiCalls;
  const r = (await call("POST", "/articles/draft", fl.token, body)).body;
  assertEquals([r.ok, r.title, r.questions.length], [true, "How I keep a discovery calendar from slipping", 1], JSON.stringify(r).slice(0, 300));
  assert(r.body.includes("## What I do each week") && !r.body.includes("fran@example.com"), "headings stay, contact details go");
  assertEquals(aiCalls, n + 1);
  const u0 = await used(fl);
  assertEquals((await call("POST", "/articles/draft", fl.token, { topic: "Too thin to be an article", notes: "Too thin. One point only, nothing else to say." })).body.reason, "ai_failed", "an answer that is not an article is refused");
  assertEquals(await used(fl), u0, "a draft Dela AI throws away is not counted against the member");
  const u1 = await used(fl);
  assertEquals((await call("POST", "/articles/draft", fl.token, body)).body.ok, true);
  assertEquals(await used(fl), u1, "the same article request twice is counted once");
  const ca = (await call("POST", "/articles/draft", fl.token, { ...body, notes: body.notes + " " + CLIENT_NOTE })).body;
  assertEquals([ca.ok, ca.reason], [false, "looks_like_client_info"], JSON.stringify(ca).slice(0, 200));
  assertEquals((await call("POST", "/articles/draft", fl.token, { ...body, notes: body.notes + " " + CLIENT_NOTE, confirm_no_client_info: true })).body.ok, true, "after the member confirms, the article is written");
  await pool.query("update feature_switches set state = 'off' where key = 'fl_writing_help'");
  assertEquals((await call("POST", "/articles/draft", fl.token, body)).body.reason, "feature_off");
});

Deno.test("cleanup: the switches go back as they were", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  await pool.end();
});
