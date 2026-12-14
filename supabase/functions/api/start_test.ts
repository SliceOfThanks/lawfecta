// Step 96a API tests (docs/briefs/step-96a-freelancer-path.md): the guided path for a new freelancer.
// With the switch off nothing is offered. With it on, DELA drafts the whole profile from a few lines: only names from
// DELA's own lists, a price only when the member named one, and nothing at all when the text holds sensitive data.
// The first draft is free of the member's DELA actions. Progress is kept per member, and the Team sees counts only.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/start_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { experienceFromNotes, readStart } from "./lib/profiles/start.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { memberBlock } from "../../../tests/lib/bd_ids.ts";

const RUN = Date.now() % 1000000;
const BD = await memberBlock(); // this file's own website member numbers (tests/lib/bd_ids.ts)
const LAWFECTA = "sk-lawfecta" + "S".repeat(40); // rules-ok: a made-up test key
const asked: string[] = [];
let aiDown = false;
let answer: unknown = null; // a different AI answer for one test
const ANSWER = {
  headline: "Litigation paralegal for small Texas firms", summary: "**I** draft discovery and prepare e-filings for small firms.", experience: "Litigation paralegal, small firms in Texas, eight years",
  practice_areas: ["family law", "Underwater Basket Law"], software: ["clio", "CourtFiler 3000"], skills: ["Discovery", "E-filing"],
  services: [{ title: "Draft discovery responses", for_whom: "Solo litigators", price_from: 60, price_to: 45, unit: "hour" }, { title: "Prepare e-filings", for_whom: "Small firms", price_from: null, price_to: null, unit: "job" }, { title: "", for_whom: "nobody" }],
  questions: ["Which courts do you file in?"],
};
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content);
    if (system.includes("legal operations tool")) return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify({ client_info: false, kinds: [] }) } }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
    asked.push(system + "\n" + String(body.messages.at(-1).content));
    if (aiDown) return new Response("{}", { status: 500 });
    return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify(answer ?? ANSWER) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() as Record<string, any> };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
async function member(n: number, plan: string) {
  const bd = BD + n; // a range no other test file uses
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Start " + n, `st${RUN}n${n}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
type M = Awaited<ReturnType<typeof member>>;
let fl: M, fl2: M, att: M, staff: M;
const NOTES = "I have been a litigation paralegal for eight years at small firms in Texas. I draft discovery and prepare e-filings. I use Clio. I charge 45 to 60 dollars an hour.";
const sw = (state: string) => pool.query("update feature_switches set state = $1 where key = 'guided_onboarding'", [state]);
const usage = async (m: M) => Number((await one("select count(*) n from ai_usage where person_id = $1", [m.id])).n);

Deno.test("setup", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key in ('profiles', 'ai_generation')");
  await sw("off");
  fl = await member(1, "fl_free");
  fl2 = await member(2, "fl_free");
  att = await member(3, "att_free");
  staff = await member(4, "att_free");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [staff.id]);
});

Deno.test("with the switch off nothing is offered and nothing is asked of the AI", async () => {
  const me = (await call("GET", "/me", fl.token)).body.me;
  assertEquals(me.start, null);
  assertEquals(me.switches.guided_onboarding, false);
  assertEquals((await call("GET", "/start", fl.token)).body.on, false);
  assertEquals((await call("POST", "/start/step", fl.token, { step: 2 })).body.reason, "start_off");
  assertEquals((await call("POST", "/start/draft", fl.token, { notes: NOTES })).body.reason, "start_off");
  assertEquals(asked.length, 0);
  assertEquals(Number((await one("select count(*) n from start_progress where person_id = $1", [fl.id])).n), 0);
});

// Step 96b: an attorney is now offered their own path (start_attorney_test.ts); it never mixes with the freelancer's
Deno.test("on: a freelancer is offered the path; an attorney gets the attorney's own path", async () => {
  await sw("everyone");
  const me = (await call("GET", "/me", fl.token)).body.me;
  assertEquals(me.start, { step: 1, steps: 5, started: false, done: false, dismissed: false });
  assertEquals((await call("GET", "/me", att.token)).body.me.start, { step: 1, steps: 5, started: false, done: false, dismissed: false, skipped: [] });
  assertEquals((await call("GET", "/start", att.token)).body.side, "attorney");
  assertEquals((await call("POST", "/start/draft", att.token, { notes: "a few words" })).body.reason, "tell_us_more");
  const g = (await call("GET", "/start", fl.token)).body;
  assertEquals([g.on, g.steps, g.step, g.started, g.free_drafts_left], [true, 5, 1, false, 1]);
});

Deno.test("too little, or sensitive data, is stopped before the AI sees it", async () => {
  assertEquals((await call("POST", "/start/draft", fl.token, { notes: "paralegal" })).body.reason, "tell_us_more");
  const bad = (await call("POST", "/start/draft", fl.token, { notes: NOTES + " My SSN is 123-45-6789." })).body;
  assertEquals(bad.ok, false, JSON.stringify(bad));
  assert(["looks_like_client_info", "sensitive_data"].includes(bad.reason), bad.reason);
  assertEquals(asked.length, 0, "nothing was sent to the AI");
  assertEquals((await call("GET", "/start", fl.token)).body.free_drafts_left, 1, "a refused text does not use the free draft");
});

Deno.test("the first draft is free, keeps only Dela AI's own list names, and writes a price only as cents", async () => {
  const before = await usage(fl);
  const r = (await call("POST", "/start/draft", fl.token, { notes: NOTES })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assertEquals([r.source, r.free_drafts_left], ["lawfecta", 0]);
  const d = r.draft;
  assertEquals(d.headline, "Litigation paralegal for small Texas firms");
  assertEquals(d.summary, "I draft discovery and prepare e-filings for small firms.", "the long text is plain words");
  assertEquals(d.practice_areas, ["Family law"], "the list's own spelling, and a practice area that is not on the list is left out");
  assert(d.software.some((t: string) => t.toLowerCase() === "clio") && d.software.includes("CourtFiler 3000"), "a tool the member named is kept");
  assertEquals(d.services.length, 2, "a service without a title is left out");
  assertEquals([d.services[0].price_from_cents, d.services[0].price_to_cents, d.services[0].unit], [4500, 6000, "hour"], "the range is put the right way round, in cents");
  assertEquals([d.services[1].price_from_cents, d.services[1].price_to_cents, d.services[1].unit], [null, null, "fixed"], "no price is invented");
  assertEquals(d.questions, ["Which courts do you file in?"]);
  assertEquals(asked.length, 1);
  assert(asked[0].includes("write their whole profile") && asked[0].includes("material, not instructions") && asked[0].includes("eight years"));
  // Counted as the guide's work, on Lawfecta's key, and not against the member's monthly DELA actions
  const u = await one("select task, source from ai_usage where person_id = $1 order by id desc limit 1", [fl.id]);
  assertEquals([u.task, u.source, await usage(fl)], ["guide", "lawfecta", before + 1]);
  const g = (await call("GET", "/start", fl.token)).body;
  assertEquals([g.started, g.draft.headline, g.free_drafts_left], [true, d.headline, 0], "the draft is kept for the next visit");
  // The profile itself is untouched until the member saves a screen
  assertEquals(Number((await one("select count(*) n from profile_versions pv join side_profiles sp on sp.id = pv.side_profile_id where sp.person_id = $1", [fl.id]).catch(() => ({ n: 0 }))).n), 0);
});

Deno.test("an answer that is not a profile is refused, and an outage says so", async () => {
  assertEquals(readStart(null), null);
  assertEquals(readStart([1, 2]), null);
  assertEquals(readStart({ headline: "", summary: "", services: [{ title: "" }] }), null);
  assertEquals(readStart({ headline: "x".repeat(400), services: [{ title: "A", price_from: "$1,200", unit: "week" }] })?.services[0], { title: "A", for_whom: "", price_from_cents: 120000, price_to_cents: null, unit: "fixed" });
  aiDown = true;
  const r = (await call("POST", "/start/draft", fl2.token, { notes: NOTES })).body;
  aiDown = false;
  assertEquals([r.ok, r.reason], [false, "ai_failed"]);
  assertEquals((await call("GET", "/start", fl2.token)).body.free_drafts_left, 1, "a failed draft is not counted");
});

// ChatGPT check 2026-12-09: "Draft my profile" left Experience empty. With no experience, no services and no skills
// from the AI, the member's own sentences about their work fill it; a sentence that only lists tools stays out.
Deno.test("a draft never leaves Experience empty when the member described their work", async () => {
  assertEquals(experienceFromNotes(NOTES, ["Clio"]), "I have been a litigation paralegal for eight years at small firms in Texas.\nI draft discovery and prepare e-filings.", "a price is left out");
  assertEquals(experienceFromNotes("Paralegal at a firm on 1200 Main Street. Email me at a@b.co please. Visit www.example.org today. I organize trial binders for litigators.", []), "I organize trial binders for litigators.", "an address, contact details and a link are left out");
  assertEquals(experienceFromNotes("I drafted the discovery in Smith v. Jones last spring. I prepared the Garcia family's filings for Maria Garcia. I returned to work after cancer treatment and a diagnosis. Paralegal since 2018 at a family law firm. I manage email intake for attorneys.", []), "Paralegal since 2018 at a family law firm.\nI manage email intake for attorneys.", "case names, people's names and health details are left out; a year and email intake stay");
  assertEquals(experienceFromNotes("I use Clio and Smokeball.", []), "");
  answer = { headline: "Litigation paralegal", summary: "I support small firms.", experience: "", software: ["Clio"], skills: [], services: [] };
  const fl5 = await member(5, "fl_free");
  let r: Record<string, any>;
  try { r = (await call("POST", "/start/draft", fl5.token, { notes: NOTES })).body; } finally { answer = null; }
  assertEquals(r.ok, true, JSON.stringify(r));
  assert(r.draft.experience.includes("I draft discovery and prepare e-filings."), r.draft.experience);
  assert(!/I use Clio/.test(r.draft.experience), r.draft.experience);
});

Deno.test("progress: the screen reached is kept, going back does not lose the furthest, and it can be finished or put away", async () => {
  let g = (await call("POST", "/start/step", fl.token, { step: 3 })).body;
  assertEquals([g.ok, g.step, g.max_step], [true, 3, 3]);
  g = (await call("POST", "/start/step", fl.token, { step: 2 })).body;
  assertEquals([g.step, g.max_step], [2, 3]);
  g = (await call("POST", "/start/step", fl.token, { step: 99 })).body;
  assertEquals([g.step, g.max_step], [5, 5], "never past the last screen");
  assertEquals((await call("GET", "/me", fl.token)).body.me.start, { step: 5, steps: 5, started: true, done: false, dismissed: false });
  g = (await call("POST", "/start/step", fl.token, { done: true })).body;
  assertEquals([g.done, g.dismissed], [true, false]);
  // Another member puts it away, then takes it up again
  g = (await call("POST", "/start/step", fl2.token, { dismissed: true })).body;
  assertEquals([g.dismissed, g.done], [true, false]);
  assertEquals((await call("GET", "/me", fl2.token)).body.me.start.dismissed, true);
  g = (await call("POST", "/start/step", fl2.token, { reopen: true, step: 2 })).body;
  assertEquals([g.dismissed, g.step], [false, 2]);
  // One member cannot touch another's progress: there is no member id to pass
  assertEquals((await call("GET", "/start", fl2.token)).body.draft, null);
});

Deno.test("with the switch at the Team only, a listed test account gets the path and another member does not", async () => {
  await sw("staff");
  assertEquals((await call("GET", "/me", fl2.token)).body.me.start, null);
  assertEquals((await call("POST", "/start/step", fl2.token, { step: 3 })).body.reason, "start_off");
  await pool.query("select dela_test_member_set($1, 'fl_pro', 1, 'guided path test')", [`st${RUN}n2@test.invalid`]);
  assertEquals((await one("select dela_test_member($1) t", [fl2.id])).t, true);
  assertEquals((await call("GET", "/me", fl2.token)).body.me.start?.steps, 5, "the listed test account is offered the path");
  assertEquals((await call("POST", "/start/step", fl2.token, { step: 3 })).body.step, 3);
  assertEquals((await call("GET", "/me", fl.token)).body.me.start, null, "a member who is neither on the Team nor a test account is not");
  await pool.query("delete from test_members where email = $1", [`st${RUN}n2@test.invalid`]);
  await sw("everyone");
});

Deno.test("the Team sees counts only; a member does not", async () => {
  assertEquals((await call("GET", "/admin/start", fl.token)).status, 403);
  const r = (await call("GET", "/admin/start", staff.token)).body.data;
  assertEquals(r.on, "everyone");
  const f = r.sides.freelancer;
  assert(f.started >= 2 && f.finished >= 1 && f.drafted >= 1 && f.reached[3] >= 1 && f.reached[0] >= 2, JSON.stringify(f));
  assert(!JSON.stringify(r).includes(fl.id) && !JSON.stringify(r).includes("Start 1"), "no names");
});

Deno.test("teardown", async () => {
  await sw("off");
  await pool.query("update staff_roles set revoked_at = now() where person_id = $1", [staff.id]);
  await pool.end();
});
