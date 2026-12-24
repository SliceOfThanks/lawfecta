// Step 149 (docs/briefs/step-149-profile-audit.md): the profile audit by Dela AI through the real api and database,
// with an AI stand-in that also misbehaves. Off until the switch is on (and "Write with Dela AI" is then exactly as
// before); freelancers only; no audit on an empty profile; a run stores levels and help items and uses exactly one Dela
// AI action; a failed answer uses none; the same request twice counts once; an unchanged profile is refused; after one
// box changed only the criteria that read it are judged again; not applicable and the score; a check in review holds
// the number; no number while profile_audit_score is off; a rewrite and a draft from answers use one action each and
// are kept on the item; sensitive data in an answer is refused; states, choices, another person's item; the admin read.
//   deno test -A supabase/functions/api/profile_audit_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { CRITERIA, readBands, readWeights, WRITING_RULES } from "./lib/profiles/audit.ts";
import { FIELD_GUIDE, FIELD_SYSTEM } from "./lib/profiles/model.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const LAWFECTA = "sk-lawfecta" + "A".repeat(40); // rules-ok: a made-up test key
const IDS = CRITERIA.map((c) => c.id);
// What the AI stand-in answers next. asked: the criteria each audit call was told to judge.
const asked: string[][] = [];
const prompts: Array<{ system: string; user: string }> = [];
let aiCalls = 0;
let auditAnswer: (ask: string[]) => unknown = (ask) => ({ levels: Object.fromEntries(ask.map((id) => [id, { level: 2, reason: "Reason for " + id + "." }])) });
let rewriteAnswer: unknown = { text: "A proposal." };
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.endsWith("/chat/completions")) return new Response("{}", { status: 404 });
  const body = JSON.parse(String(init.body));
  const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
  prompts.push({ system, user });
  aiCalls++;
  let out: unknown = {};
  if (system.includes("You review one freelancer's saved profile")) {
    const ask = (/^Judge these criteria: (.*)$/m.exec(user)?.[1] ?? "").split(", ").filter(Boolean);
    asked.push(ask);
    out = auditAnswer(ask);
  } else if (system.includes("You write one box of a freelancer's profile")) out = rewriteAnswer;
  else if (system.includes("write one box of their profile")) out = { text: "I help small firms with discovery.", questions: ["Which firms?"] };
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
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `pa${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
// The saved profile, as "Save changes" leaves it
const save = (who: M, body: Record<string, unknown>) => pool.query(`insert into member_profiles (person_id, side, body) values ($1, 'freelancer', $2)
  on conflict (person_id, side) do update set body = excluded.body, version = member_profiles.version + 1`, [who.id, JSON.stringify(body)]);
const used = async (who: M) => Number((await one("select coalesce(sum(used), 0) u from quota_usage where feature_key = 'ai.runs' and person_id = $1", [who.id])).u);
const audits = async (who: M) => Number((await one("select count(*) n from profile_audits where person_id = $1", [who.id])).n);
const rid = () => "pa-" + crypto.randomUUID();
const FULL = { headline: "Civil Litigation Paralegal | Discovery & Trial Preparation", summary: "I help solo and small-firm litigators with discovery and trial preparation.",
  experience: "Litigation paralegal at a small firm from 2015 to 2021. Drafted discovery for attorney review and built trial binders.", education: "Paralegal certificate, 2014",
  services: [{ title: "Discovery drafting", for_whom: "litigators" }], skills: ["Discovery"], software: ["Clio"] };
const ROUTES: Array<[string, string, unknown?]> = [["GET", "/profile/audit"], ["POST", "/profile/audit/run", { request_id: "x" }], ["POST", "/profile/audit/rewrite", { item_id: crypto.randomUUID(), request_id: "x" }],
  ["POST", "/profile/audit/state", { item_id: crypto.randomUUID(), state: "used" }], ["POST", "/profile/audit/prefs", { education_none: true }]];
let fl: M, thin: M, blank: M, other: M, att: M, team: M;
let was: Array<{ key: string; state: string }> = [];
let W: Record<string, number>, BANDS: Array<{ min: number; name: string }>;
let summaryItem = "", headlineItem = "";

Deno.test("setup: three freelancers, an attorney and a member of the Lawfecta Team", async () => {
  was = (await pool.query("select key, state from feature_switches where key in ('profiles', 'ai_generation', 'profile_audit', 'profile_audit_score', 'client_details_allowed')")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('profiles', 'ai_generation', 'client_details_allowed')");
  await pool.query("update feature_switches set state = 'off' where key in ('profile_audit', 'profile_audit_score')");
  fl = await member(1, "fl_pro", "Fran Lance"); thin = await member(2, "fl_free", "Theo Thin"); blank = await member(3, "fl_free", "Bea Blank"); other = await member(4, "fl_plus", "Otto Other");
  att = await member(5, "att_pro", "Ann Attorney"); team = await member(6, "fl_free", "Tess Team");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [team.id]);
  await save(fl, FULL);
  await save(thin, { summary: "I keep the books for small law firms.", software_none: true });
  await save(other, FULL);
  // The numbers are settings: the tests read them the way the api does
  W = readWeights((await one("select value from settings where key = 'profile_audit.weights'")).value)!;
  BANDS = readBands((await one("select value from settings where key = 'profile_audit.bands'")).value);
  assertEquals(Object.values(W).reduce((a, b) => a + b, 0), 100);
});

Deno.test("off: the routes refuse, nothing runs, and Write with Dela AI is exactly as before", async () => {
  assertEquals((await call("GET", "/profile/audit", fl.token)).body, { ok: true, on: false });
  for (const [m, p, b] of ROUTES.slice(1)) assertEquals((await call(m, p, fl.token, b)).body, { ok: false, reason: "not_open" }, p);
  assertEquals([aiCalls, await audits(fl)], [0, 0]);
  for (const key of ["summary", "experience", "headline"]) {
    const n = prompts.length;
    const d = (await call("POST", "/profile/draft", fl.token, { field: key, notes: "I do discovery for small litigation firms. " + key, body: FULL })).body;
    assertEquals([d.ok, d.field, prompts.length - n], [true, key, 1], JSON.stringify(d).slice(0, 200));
    const p = prompts.at(-1)!;
    assert(p.system.startsWith(FIELD_SYSTEM) && !p.system.includes(WRITING_RULES), "the old instructions, and none of the new rules");
    assert(p.user.startsWith(`Side: freelancer\nThe box: ${key} (${FIELD_GUIDE[key]})\nWhat the box says now:\n`), "the old guide, byte for byte: " + p.user.slice(0, 200));
  }
});

Deno.test("on: attorneys are refused on every route, and so is a visitor", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = 'profile_audit'");
  for (const [m, p, b] of ROUTES) {
    const r = await call(m, p, att.token, b);
    assertEquals([r.status, r.body.error], [403, "freelancers_only"], p);
    assertEquals((await call(m, p, "", b)).status, 401, p + " without a session");
  }
  assertEquals(aiCalls, 3);
});

Deno.test("Write with Dela AI for a member who has the audit: the brief's writing rules; an attorney keeps the old ones", async () => {
  const d = (await call("POST", "/profile/draft", fl.token, { field: "summary", notes: "I do discovery for small litigation firms, again.", body: FULL })).body;
  assertEquals([d.ok, d.field, d.text], [true, "summary", "I help small firms with discovery."], "the answer keeps its shape");
  const p = prompts.at(-1)!;
  assert(p.system.startsWith(FIELD_SYSTEM + "\n" + WRITING_RULES) && p.user.includes("The box: summary (about 80 to 180 words, first person: who the member helps"), p.user.slice(0, 200));
  await call("POST", "/profile/draft", att.token, { field: "summary", notes: "I run a small family law practice in Ohio.", body: { headline: "Family law attorney" } });
  const a = prompts.at(-1)!;
  assert(!a.system.includes(WRITING_RULES) && a.user.includes(`The box: summary (${FIELD_GUIDE.summary})`), "an attorney has no audit, so nothing changes for them");
});

Deno.test("before the first audit, and no audit on an empty profile", async () => {
  const g = (await call("GET", "/profile/audit", fl.token)).body;
  assertEquals(g, { ok: true, on: true, score_on: false, own_key: false, cost: { audit: 1, rewrite: 1 }, can_run: true, cannot_reason: "", prefs: { education_none: false }, audit: null });
  const b = (await call("GET", "/profile/audit", blank.token)).body;
  assertEquals([b.can_run, b.cannot_reason, b.audit], [false, "empty_profile", null], "a member with no saved profile");
  const n = aiCalls, u = await used(blank);
  assertEquals((await call("POST", "/profile/audit/run", blank.token, { request_id: rid() })).body, { ok: false, reason: "empty_profile" });
  await save(blank, { education: "A degree", skills: ["Filing"], software: ["Clio"] });
  assertEquals((await call("POST", "/profile/audit/run", blank.token, { request_id: rid() })).body.reason, "empty_profile", "headline, summary and experience all empty");
  assertEquals([aiCalls - n, await used(blank) - u, await audits(blank)], [0, 0, 0], "no AI call and no action");
  assertEquals((await call("POST", "/profile/audit/run", fl.token, {})).status, 400, "a run needs a request id");
});

Deno.test("a failed AI answer uses no action and stores nothing", async () => {
  const u = await used(fl), n = aiCalls;
  // One criterion left out, and a level outside 0 to 3
  auditAnswer = (ask) => ({ score: 100, levels: Object.fromEntries(ask.slice(1).map((id) => [id, { level: 3, reason: "x" }])) });
  const a = (await call("POST", "/profile/audit/run", fl.token, { request_id: rid() })).body;
  assertEquals([a.ok, a.reason], [false, "ai_failed"], JSON.stringify(a));
  auditAnswer = (ask) => ({ levels: Object.fromEntries(ask.map((id) => [id, { level: 7, reason: "x" }])) });
  assertEquals((await call("POST", "/profile/audit/run", fl.token, { request_id: rid() })).body.reason, "ai_failed");
  assertEquals([aiCalls - n, await used(fl) - u, await audits(fl)], [2, 0, 0], "the AI was asked twice, and nothing was counted or stored");
  assertEquals((await call("GET", "/profile/audit", fl.token)).body.audit, null);
});

Deno.test("a run stores levels and help items and uses exactly one action; an answer with unknown ids and a score is cleaned", async () => {
  const u = await used(fl), n = aiCalls;
  auditAnswer = (ask) => ({ score: 99, band: "Strong", points: 99,
    levels: { ...Object.fromEntries(ask.map((id) => [id, { level: id === "s1" ? 1 : id.startsWith("h") ? 3 : 2, reason: "Reason for " + id + "." }])), zz: { level: 3, reason: "not a criterion" }, score: { level: 3 } },
    integrity: { g1: { status: "clear" }, g9: { status: "review", note: "not a check" } },
    help: [{ part: "summary", kind: "rewrite", priority: "high", title: "Say who you help", reason: "An attorney wants to know whether you work with firms like theirs.", questions: [] },
      { part: "headline", kind: "rewrite", priority: "high", title: "A strong headline needs nothing", reason: "r" }, { part: "photo", kind: "rewrite", title: "Not a part", reason: "r" },
      { part: "experience", kind: "questions", priority: "recommended", title: "Say when to bring you in", reason: "It tells an attorney when you fit.", questions: ["At what point in a case do firms call you?", "How do you send updates?"] },
      { part: "whole", kind: "rewrite", priority: "recommended", title: "Check your tools", reason: "Clio is listed with nothing about what you do in it.", target_field: "headline" }] });
  const request = rid();
  const r = (await call("POST", "/profile/audit/run", fl.token, { request_id: request })).body;
  assertEquals([r.ok, r.on, r.can_run, r.cannot_reason, aiCalls - n, await used(fl) - u, await audits(fl)], [true, true, false, "unchanged", 1, 1, 1], JSON.stringify(r).slice(0, 300));
  assertEquals(asked.at(-1), IDS, "a first audit judges every criterion");
  const p = prompts.at(-1)!;
  assert(p.system.includes("Never give a score") && !p.system.includes("About this member"), "the judge gets the rubric and nothing else about the member");
  assert(p.user.includes("<<<MEMBER_DATA") && p.user.includes(FULL.summary), "the saved profile goes as data");
  const a = r.audit;
  assertEquals([a.stale, a.held, a.dismissed, a.parts.map((x: any) => x.key)], [false, false, 0, ["headline", "summary", "experience", "services", "education", "whole"]]);
  // The score switch is off: no number anywhere in the answer
  const text = JSON.stringify(r);
  for (const k of ['"score"', '"band"', '"prev_score"', '"points"', '"max"']) assert(!text.includes(k), "no " + k + " while profile_audit_score is off");
  assertEquals(a.parts[0].criteria, [{ id: "h1", label: "Your role", level: 3, level_label: "Strong", reason: "Reason for h1.", na: false }, { id: "h2", label: "Service or specialty", level: 3, level_label: "Strong", reason: "Reason for h2.", na: false }]);
  assertEquals([a.parts[0].item, a.parts[0].lowest, a.parts[1].lowest, a.parts[1].lowest_label], [null, 3, 1, "Vague"], "a part where everything is Strong gets no help item, whatever the AI sent");
  const s = a.parts[1].item, e = a.parts[2].item, w = a.parts[5].item;
  assertEquals([s.kind, s.priority, s.title, s.target_field, s.state, s.rewrite, s.text_changed, s.questions], ["rewrite", "high", "Say who you help", "summary", "new", "", false, []]);
  assertEquals([e.kind, e.target_field, e.questions], ["questions", "experience", ["At what point in a case do firms call you?", "How do you send updates?"]]);
  assertEquals([w.kind, w.target_field, w.title], ["advice", null, "Check your tools"], "Whole profile only ever gets advice, with no box to write");
  assertEquals([a.parts[3].item, a.parts[4].item], [null, null]);
  summaryItem = s.id; headlineItem = "";
  // What is stored: the sixteen levels and nothing the server does not know; the server's own score, never the AI's
  const row = await one("select levels, integrity, score, source, provider, model, request_id, box_hashes from profile_audits where person_id = $1", [fl.id]);
  assertEquals(Object.keys(row.levels).sort(), [...IDS].sort());
  assert(Object.values(row.levels).every((l: any) => l.carried === false && [1, 2, 3].includes(l.level)));
  assertEquals(Object.keys(row.integrity).sort(), ["g1", "g2", "g3", "g4"]);
  const earned = IDS.reduce((t, id) => t + W[id] * (id === "s1" ? 1 : id.startsWith("h") ? 3 : 2) / 3, 0);
  assert(Math.abs(Number(row.score) - earned) < 0.001 && Math.round(Number(row.score)) !== 99, "the score is worked out by the server: " + row.score);
  assertEquals([row.source, row.provider, row.request_id, Object.keys(row.box_hashes).length], ["lawfecta", "openai", request, 8]);
  assertEquals(Number((await one("select count(*) n from profile_audit_items where person_id = $1", [fl.id])).n), 3);
  // Reading it again uses nothing
  const g = (await call("GET", "/profile/audit", fl.token)).body;
  assertEquals([g.audit.id, g.can_run, g.cannot_reason, aiCalls - n, await used(fl) - u], [a.id, false, "unchanged", 1, 1]);
  // The same request again: the stored audit, no second AI call, no second action
  const again = (await call("POST", "/profile/audit/run", fl.token, { request_id: request })).body;
  assertEquals([again.ok, again.audit.id, aiCalls - n, await used(fl) - u, await audits(fl)], [true, a.id, 1, 1, 1], "the same request twice is counted once");
});

Deno.test("an unchanged profile is refused before any AI call", async () => {
  const u = await used(fl), n = aiCalls;
  assertEquals((await call("POST", "/profile/audit/run", fl.token, { request_id: rid() })).body, { ok: false, reason: "unchanged" });
  // A new price, a new photo or new hours are not judged, so they change nothing
  await save(fl, { ...FULL, services: [{ title: "Discovery drafting", for_whom: "litigators", price_from_cents: 7500, unit: "hour" }], hours: "9 to 5", timezone: "Eastern", capacity_hours_week: 20 });
  assertEquals((await call("POST", "/profile/audit/run", fl.token, { request_id: rid() })).body.reason, "unchanged");
  assertEquals([aiCalls - n, await used(fl) - u, await audits(fl)], [0, 0, 1]);
});

Deno.test("the number has its own switch: the score, the points, the band", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = 'profile_audit_score'");
  const g = (await call("GET", "/profile/audit", fl.token)).body;
  const earned = IDS.reduce((t, id) => t + W[id] * (id === "s1" ? 1 : id.startsWith("h") ? 3 : 2) / 3, 0);
  const band = [...BANDS].reverse().find((b) => Math.round(earned) >= b.min)!.name;
  assertEquals([g.score_on, g.audit.score, g.audit.band, g.audit.prev_score], [true, Math.round(earned), band, null]);
  assertEquals(g.audit.parts.map((p: any) => [p.points, p.max]), [[15, 15], [Math.round((W.s1 + 2 * W.s2 + 2 * W.s3) / 3), 20], [Math.round(80 / 3), 40], [Math.round(20 / 3), 10], [Math.round(10 / 3), 5], [Math.round(20 / 3), 10]]);
});

Deno.test("after one box changed, only the criteria that read it are judged again; the rest is carried over", async () => {
  const before = (await one("select levels from profile_audits where person_id = $1", [fl.id])).levels;
  const first = (await call("GET", "/profile/audit", fl.token)).body.audit;
  await save(fl, { ...FULL, headline: "Paralegal" });
  const stale = (await call("GET", "/profile/audit", fl.token)).body;
  assertEquals([stale.can_run, stale.cannot_reason, stale.audit.stale, stale.audit.id], [true, "", true, first.id], "the saved profile changed: the audit is out of date and can be run again");
  assertEquals([stale.audit.parts[1].item.text_changed, stale.audit.parts[2].item.text_changed], [false, false], "the summary and the experience did not change");
  const u = await used(fl), n = aiCalls;
  auditAnswer = (ask) => ({ levels: Object.fromEntries(ask.map((id) => [id, { level: 1, reason: "Judged again: " + id + "." }])),
    help: [{ part: "headline", kind: "rewrite", priority: "recommended", title: "Name a specialty", reason: "Your summary names discovery; the headline does not." },
      { part: "summary", kind: "rewrite", priority: "recommended", title: "The AI may not replace this one", reason: "r" }] });
  const r = (await call("POST", "/profile/audit/run", fl.token, { request_id: rid() })).body;
  assertEquals([r.ok, aiCalls - n, await used(fl) - u, await audits(fl)], [true, 1, 1, 2]);
  assertEquals(asked.at(-1), ["h1", "h2", "k1", "p1", "p2", "p3"], "the criteria that read the headline, and no other");
  const p = prompts.at(-1)!;
  assert(p.user.includes("Already settled, for context only: s1: 1 (Vague); s2: 2 (Useful)") && p.user.includes("You may give a help item for these parts: headline, services, whole"), p.user.slice(0, 400));
  const row = await one("select levels from profile_audits where person_id = $1 order by created_at desc limit 1", [fl.id]);
  for (const id of IDS) {
    const again = ["h1", "h2", "k1", "p1", "p2", "p3"].includes(id);
    assertEquals(row.levels[id], again ? { level: 1, reason: "Judged again: " + id + ".", carried: false } : { ...before[id], carried: true }, id);
  }
  // The help item of a part with no changed box is the one it had; the changed part has a new one; the previous score is shown
  const a = r.audit;
  assertEquals([a.parts[1].item.title, a.parts[2].item.kind, a.parts[0].item.title, a.parts[0].item.kind, a.parts[5].item], ["Say who you help", "questions", "Name a specialty", "rewrite", null]);
  assert(a.parts[1].item.id !== summaryItem, "it is a new record of the new audit");
  assertEquals([a.prev_score, a.score < first.score, a.stale, r.can_run], [first.score, true, false, false]);
  summaryItem = a.parts[1].item.id; headlineItem = a.parts[0].item.id;
});

Deno.test("a rewrite uses one action and is kept on the item; the same request twice counts once; Try again is one more", async () => {
  const u = await used(fl), n = aiCalls;
  rewriteAnswer = { text: "I help solo and small-firm litigators keep discovery on schedule.\n\n![x](img:1.png) More at [my site](https://x.example).", score: 100 };
  const request = rid();
  const r = (await call("POST", "/profile/audit/rewrite", fl.token, { item_id: summaryItem, request_id: request, answers: [] })).body;
  assertEquals([r.ok, r.source, r.item.id, r.item.rewrite, r.item.state, r.item.text_changed, r.software], [true, "lawfecta", summaryItem, "I help solo and small-firm litigators keep discovery on schedule.\n\n More at my site.", "new", false, undefined], JSON.stringify(r).slice(0, 300));
  assertEquals([aiCalls - n, await used(fl) - u], [1, 1]);
  const p = prompts.at(-1)!;
  assert(p.system.includes(WRITING_RULES) && p.system.includes("the summary") && p.system.includes("80 to 180 words") && !p.system.includes("About this member"), "the rewrite prompt holds the writing rules");
  assert(p.user.includes("Who you help: Reason for s1.") && p.user.includes('"box_to_write": "summary"') && p.user.includes(FULL.summary), "what the audit found and the saved profile go with it");
  assertEquals((await one("select body->>'summary' s from member_profiles where person_id = $1 and side = 'freelancer'", [fl.id])).s, FULL.summary, "the profile is never written");
  const again = (await call("POST", "/profile/audit/rewrite", fl.token, { item_id: summaryItem, request_id: request, answers: [] })).body;
  assertEquals([again.ok, again.item.rewrite, aiCalls - n, await used(fl) - u], [true, r.item.rewrite, 1, 1], "the same request twice is counted once");
  assertEquals((await call("GET", "/profile/audit", fl.token)).body.audit.parts[1].item.rewrite, r.item.rewrite, "the card reads the stored proposal");
  rewriteAnswer = { text: "A second try." };
  const t = (await call("POST", "/profile/audit/rewrite", fl.token, { item_id: summaryItem, request_id: rid(), attempt: 1, answers: [] })).body;
  assertEquals([t.item.rewrite, aiCalls - n, await used(fl) - u], ["A second try.", 2, 2], "Try again is one more action");
  // An unusable answer: no action, and the proposal before stays
  rewriteAnswer = { text: "   " };
  const bad = (await call("POST", "/profile/audit/rewrite", fl.token, { item_id: summaryItem, request_id: rid(), answers: [] })).body;
  assertEquals([bad.ok, bad.reason, await used(fl) - u], [false, "ai_failed", 2]);
  assertEquals((await call("GET", "/profile/audit", fl.token)).body.audit.parts[1].item.rewrite, "A second try.");
  // The headline: one line of plain words, within the box
  rewriteAnswer = { text: "**Civil Litigation Paralegal** | Discovery\n& Trial Preparation" };
  const h = (await call("POST", "/profile/audit/rewrite", fl.token, { item_id: headlineItem, request_id: rid() })).body;
  assertEquals([h.item.rewrite, h.item.target_field], ["Civil Litigation Paralegal | Discovery & Trial Preparation", "headline"]);
  assertEquals((await call("POST", "/profile/audit/rewrite", fl.token, { item_id: summaryItem })).status, 400, "a rewrite needs a request id");
});

Deno.test("a draft from answers; an Experience draft moves a tools line to the Tools box; sensitive data in an answer is refused", async () => {
  const exp = (await call("GET", "/profile/audit", fl.token)).body.audit.parts[2].item;
  assertEquals(exp.kind, "questions");
  const u = await used(fl), n = aiCalls;
  // Sensitive data in an answer: stopped before any AI call, and it cannot be confirmed past
  const ssn = (await call("POST", "/profile/audit/rewrite", fl.token, { item_id: exp.id, request_id: rid(), answers: ["My SSN is 123-45-6789", ""], confirm_no_client_info: true })).body;
  assertEquals([ssn.ok, ssn.reason, typeof ssn.message], [false, "sensitive_data", "string"], JSON.stringify(ssn));
  // Client details in an answer: the existing reminder, and the member can confirm
  const client = { item_id: exp.id, request_id: rid(), answers: ["When my client Jane Roe, date of birth 03/04/1980, case number 2024-CV-01234, needed it.", ""] };
  assertEquals((await call("POST", "/profile/audit/rewrite", fl.token, client)).body.reason, "looks_like_client_info");
  assertEquals([aiCalls - n, await used(fl) - u], [0, 0], "nothing went to the AI");
  rewriteAnswer = { text: "I draft discovery for attorney review and build trial binders when a trial date is set.\nI use Clio and Smokeball.\nLitigation paralegal at a small firm from 2015 to 2021." };
  const r = (await call("POST", "/profile/audit/rewrite", fl.token, { item_id: exp.id, request_id: rid(), answers: ["Firms call me when a trial date is set.", "A short email at the end of each day."] })).body;
  assertEquals([r.ok, r.item.rewrite, r.software, r.item.software], [true, "I draft discovery for attorney review and build trial binders when a trial date is set.\nLitigation paralegal at a small firm from 2015 to 2021.", ["Clio", "Smokeball"], ["Clio", "Smokeball"]], JSON.stringify(r).slice(0, 400));
  assertEquals([aiCalls - n, await used(fl) - u], [1, 1], "a draft from answers is one action");
  const p = prompts.at(-1)!;
  assert(p.user.includes('"question": "At what point in a case do firms call you?"') && p.user.includes('"answer": "Firms call me when a trial date is set."') && p.user.includes("A short email at the end of each day."), "the answers go as data");
  assertEquals(Number((await one("select count(*) n from profile_audit_items where person_id = $1 and (questions::text like '%Firms call me%' or reason like '%Firms call me%')", [fl.id])).n), 0, "the answers are not stored");
  // An advice item has no box to write
  const u2 = await used(thin);
  auditAnswer = (ask) => ({ levels: Object.fromEntries(ask.map((id) => [id, { level: 2, reason: "Reason for " + id + "." }])), help: [{ part: "whole", kind: "advice", priority: "recommended", title: "Say what you hand back", reason: "The summary names the work, not what the attorney gets." }] });
  const t = (await call("POST", "/profile/audit/run", thin.token, { request_id: rid() })).body;
  assertEquals([t.ok, await used(thin) - u2], [true, 1], JSON.stringify(t).slice(0, 200));
  const advice = t.audit.parts[5].item;
  assertEquals((await call("POST", "/profile/audit/rewrite", thin.token, { item_id: advice.id, request_id: rid() })).body, { ok: false, reason: "no_rewrite" });
  // An empty box with no answers: nothing to write from
  const head = t.audit.parts[0].item;
  assertEquals([head.kind, t.audit.parts[0].empty, t.audit.parts[0].criteria[0].reason], ["questions", true, "Nothing here yet."]);
  assertEquals((await call("POST", "/profile/audit/rewrite", thin.token, { item_id: head.id, request_id: rid(), answers: ["", "  "] })).body, { ok: false, reason: "tell_us_more" });
  assertEquals(await used(thin) - u2, 1);
});

Deno.test("not applicable for Tools and Education, and the score without them", async () => {
  // thin: a summary only, "I use no tech tools" ticked. The audit above judged it once.
  const first = (await call("GET", "/profile/audit", thin.token)).body.audit;
  const lv = (id: string, a: any) => a.parts.flatMap((p: any) => p.criteria).find((c: any) => c.id === id);
  assertEquals([lv("k2", first), lv("d1", first).level, lv("h1", first).level, lv("e5", first).level], [{ id: "k2", label: "Tools with what you do in them", level: null, level_label: "Not applicable", reason: "", na: true }, 0, 0, 0]);
  assertEquals(asked.at(-1), ["s1", "s2", "s3", "e1", "e2", "e3", "e4", "k1", "p1", "p2", "p3"], "empty boxes are Missing without asking; Tools is not asked");
  const judged = ["s1", "s2", "s3", "e1", "e2", "e3", "e4", "k1", "p1", "p2", "p3"];
  const sum = (ids: string[]) => ids.reduce((t, id) => t + W[id], 0);
  const score1 = 100 * (sum(judged) * 2 / 3) / (100 - W.k2);
  assertEquals([first.score, first.parts[3].max, first.parts[4].max, first.parts[4].points], [Math.round(score1), W.k1, W.d1, 0], "Tools leaves the total; Education is still in it");
  assertEquals(first.parts.filter((p: any) => p.item).map((p: any) => [p.key, p.item.kind, p.item.priority]), [["headline", "questions", "high"], ["experience", "questions", "high"], ["education", "questions", "recommended"], ["whole", "advice", "recommended"]],
    "an empty part gets questions");
  // "Nothing to add" on Education: no action; the audit is out of date; the next run leaves Education out of the total
  const u = await used(thin), n = aiCalls;
  const pr = (await call("POST", "/profile/audit/prefs", thin.token, { education_none: true })).body;
  assertEquals([pr.ok, pr.prefs, pr.can_run, pr.audit.stale, aiCalls - n, await used(thin) - u], [true, { education_none: true }, true, true, 0, 0]);
  assertEquals((await call("POST", "/profile/audit/prefs", thin.token, { education_none: "yes" })).status, 400);
  const r = (await call("POST", "/profile/audit/run", thin.token, { request_id: rid() })).body;
  assertEquals(asked.at(-1), ["p1", "p2"], "only the criteria that read Education are judged again (it is not applicable itself)");
  const a = r.audit;
  assertEquals([lv("d1", a).na, a.parts[4].max, a.parts[4].item, a.parts[4].lowest, a.parts[4].lowest_label], [true, 0, null, null, "Not applicable"]);
  const score2 = 100 * (sum(judged) * 2 / 3) / (100 - W.k2 - W.d1);
  assertEquals([a.score, a.prev_score, await used(thin) - u], [Math.round(score2), Math.round(score1), 1]);
  assert(score2 > score1, "a criterion that does not apply leaves the total, so the score rises without it");
  // Everything that applies at Strong reaches 100
  await save(thin, { summary: "I keep the books for small law firms, every month.", software_none: true });
  auditAnswer = (ask) => ({ levels: Object.fromEntries(ask.map((id) => [id, { level: 3, reason: "Strong." }])) });
  const top = (await call("POST", "/profile/audit/run", thin.token, { request_id: rid() })).body.audit;
  const applicable = 100 - W.k2 - W.d1, strong = sum(judged);
  assertEquals(top.score, Math.round(100 * strong / applicable), "the empty headline and experience still count as Missing");
  assertEquals((await one("select score from profile_audits where person_id = $1 order by created_at desc limit 1", [thin.id])).score * 1, 100 * strong / applicable);
});

Deno.test("an integrity check in review holds the number until it is cleared", async () => {
  await save(other, FULL);
  auditAnswer = (ask) => ({ levels: Object.fromEntries(ask.map((id) => [id, { level: 3, reason: "Strong." }])),
    integrity: { g3: { status: "review", note: "The experience names a client.", part: "experience" }, g1: { status: "clear" } } });
  const r = (await call("POST", "/profile/audit/run", other.token, { request_id: rid() })).body;
  const a = r.audit;
  assertEquals([r.ok, a.held, a.score, a.band, a.parts[2].integrity, a.parts[0].integrity], [true, true, null, "", [{ id: "g3", label: "Confidentiality and privacy", note: "The experience names a client." }], []]);
  assertEquals((await one("select score from profile_audits where person_id = $1", [other.id])).score, null, "no score is stored while a check is open");
  assertEquals([a.parts[2].points, a.parts[2].max], [40, 40], "the levels and the points of the parts stay");
  // The member fixes the text and runs again: the number is back
  await save(other, { ...FULL, experience: FULL.experience + " No client is named." });
  auditAnswer = (ask) => ({ levels: Object.fromEntries(ask.map((id) => [id, { level: 3, reason: "Strong." }])) });
  const again = (await call("POST", "/profile/audit/run", other.token, { request_id: rid() })).body.audit;
  assertEquals([again.held, again.score, again.band, again.prev_score, again.parts.every((p: any) => p.item === null)], [false, 100, "Strong", null, true], "a strong profile gets no forced suggestions");
});

Deno.test("with profile_audit_score off again, the stored audit shows levels and help and no number", async () => {
  await pool.query("update feature_switches set state = 'off' where key = 'profile_audit_score'");
  const g = (await call("GET", "/profile/audit", other.token)).body;
  const text = JSON.stringify(g);
  for (const k of ['"score"', '"band"', '"prev_score"', '"points"', '"max"']) assert(!text.includes(k), "no " + k);
  assertEquals([g.score_on, g.audit.held, g.audit.parts[0].lowest, g.audit.parts[0].criteria[0].level_label], [false, false, 3, "Strong"]);
  await pool.query("update feature_switches set state = 'everyone' where key = 'profile_audit_score'");
});

Deno.test("item states, and another person's item", async () => {
  const u = await used(fl), n = aiCalls;
  const d = (await call("POST", "/profile/audit/state", fl.token, { item_id: summaryItem, state: "dismissed" })).body;
  assertEquals([d.ok, d.item.id, d.item.state, d.item.rewrite], [true, summaryItem, "dismissed", "A second try."]);
  const g = (await call("GET", "/profile/audit", fl.token)).body.audit;
  assertEquals([g.dismissed, g.parts[1].item.state], [1, "dismissed"], "a dismissed item stays in its part, so it can be restored");
  assertEquals((await call("POST", "/profile/audit/state", fl.token, { item_id: summaryItem, state: "new" })).body.item.state, "new");
  assertEquals((await call("POST", "/profile/audit/state", fl.token, { item_id: summaryItem, state: "used" })).body.item.state, "used");
  assertEquals((await call("GET", "/profile/audit", fl.token)).body.audit.dismissed, 0);
  assertEquals((await call("POST", "/profile/audit/state", fl.token, { item_id: summaryItem, state: "published" })).body, { ok: false, reason: "bad_state" });
  assertEquals((await call("POST", "/profile/audit/state", fl.token, { item_id: "not-an-id", state: "used" })).status, 400);
  // Another member cannot mark it or have it rewritten
  assertEquals((await call("POST", "/profile/audit/state", other.token, { item_id: summaryItem, state: "dismissed" })).body, { ok: false, reason: "not_found" });
  assertEquals((await call("POST", "/profile/audit/rewrite", other.token, { item_id: summaryItem, request_id: rid(), answers: [] })).body, { ok: false, reason: "not_found" });
  assertEquals((await one("select state, rewrite from profile_audit_items where id = $1", [summaryItem])), { state: "used", rewrite: "A second try." }, "it is unchanged");
  assertEquals([aiCalls - n, await used(fl) - u, await used(other)], [0, 0, 2], "states use no action");
  // The member saves the proposal: the item says its text changed, and an item of an older audit cannot be rewritten
  const old = (await one("select i.id from profile_audit_items i join profile_audits a on a.id = i.audit_id where i.person_id = $1 and i.part = 'summary' order by a.created_at limit 1", [fl.id])).id;
  assert(old !== summaryItem);
  assertEquals((await call("POST", "/profile/audit/rewrite", fl.token, { item_id: old, request_id: rid(), answers: [] })).body, { ok: false, reason: "not_found" });
  await save(fl, { ...FULL, headline: "Paralegal", summary: "A second try." });
  const later = (await call("GET", "/profile/audit", fl.token)).body;
  assertEquals([later.can_run, later.audit.stale, later.audit.parts[1].item.text_changed, later.audit.parts[0].item.text_changed, later.audit.parts[1].item.state], [true, true, true, false, "used"]);
});

Deno.test("out of Dela AI actions: the existing answer, and the stored audit stays readable", async () => {
  await save(thin, { summary: "I keep the books for small law firms, every month and every quarter.", software_none: true });
  const left = (await one("select pf.quota_limit l from plan_features pf join plan_versions v on v.id = pf.plan_version_id where v.plan_code = 'fl_free' and v.status = 'approved' and pf.feature_key = 'ai.runs'")).l - await used(thin);
  const fill = await rpc("dela_quota_reserve", { p_person: thin.id, p_side: "freelancer", p_feature: "ai.runs", p_amount: left, p_idem: "pa-fill-" + crypto.randomUUID(), p_ref: "test" }) as Record<string, any>;
  assert(fill.ok, JSON.stringify(fill));
  const n = aiCalls, before = await audits(thin);
  const r = (await call("POST", "/profile/audit/run", thin.token, { request_id: rid() })).body;
  assertEquals([r.ok, r.reason, aiCalls - n, await audits(thin) - before], [false, "no_credits_left", 0, 0], JSON.stringify(r));
  const g = (await call("GET", "/profile/audit", thin.token)).body;
  assert(g.ok && g.audit && g.audit.stale && g.can_run, "the audit they have is still there");
});

Deno.test("the Lawfecta Team reads the latest audit; a member cannot", async () => {
  const r = await call("GET", "/admin/profile-audit?bd=" + fl.bd, team.token);
  assertEquals(r.status, 200);
  const d = r.body.data;
  assertEquals([d.ok, d.name, d.bd_member_id, d.audits, d.audit.held, typeof d.audit.score, d.audit.parts.length, d.audit.integrity.length], [true, "Fran Lance", fl.bd, 2, false, "number", 6, 4]);
  assertEquals(d.audit.parts[0].criteria[0], { id: "h1", label: "Your role", level: 1, level_label: "Vague", reason: "Judged again: h1.", na: false });
  assert(!JSON.stringify(d).includes('"item"') && !JSON.stringify(d).includes("A second try."), "the levels only: no help items and no proposals");
  await pool.query("update feature_switches set state = 'off' where key = 'profile_audit_score'");
  assertEquals(typeof (await call("GET", "/admin/profile-audit?bd=" + fl.bd, team.token)).body.data.audit.score, "number", "the team sees the score whatever the score switch says");
  assertEquals((await call("GET", "/admin/profile-audit?bd=" + blank.bd, team.token)).body.data, { ok: true, name: "Bea Blank", bd_member_id: blank.bd, audits: 0, audit: null });
  assertEquals((await call("GET", "/admin/profile-audit?bd=0", team.token)).body.data, { ok: false, reason: "not_found" });
  for (const who of [fl, att, other]) {
    const no = await call("GET", "/admin/profile-audit?bd=" + fl.bd, who.token);
    assert(no.status === 403 && !JSON.stringify(no.body).includes("Judged again"), "a member is refused: " + no.status);
  }
  assertEquals((await call("GET", "/admin/profile-audit?bd=" + fl.bd, "")).status, 401);
  // The People list carries the latest audit in short, for the button "Profile audit"
  const people = (await call("GET", "/admin/people?q=" + encodeURIComponent("pa" + fl.bd), team.token)).body.data;
  const me = people.find((p: any) => p.bd_member_id === fl.bd);
  assertEquals([Object.keys(me.profile_audit).sort(), me.profile_audit.held, me.profile_audit.score], [["band", "created_at", "held", "score"], false, d.audit.score], JSON.stringify(me).slice(0, 300));
  const none = (await call("GET", "/admin/people?q=" + encodeURIComponent("pa" + blank.bd), team.token)).body.data.find((p: any) => p.bd_member_id === blank.bd);
  assertEquals(none.profile_audit, undefined);
  assertEquals((await call("GET", "/admin/people", fl.token)).status, 403);
});

Deno.test("the switch turned off after audits exist: the member reads nothing, the audits stay", async () => {
  await pool.query("update feature_switches set state = 'off' where key = 'profile_audit'");
  assertEquals((await call("GET", "/profile/audit", fl.token)).body, { ok: true, on: false });
  assertEquals((await call("POST", "/profile/audit/state", fl.token, { item_id: summaryItem, state: "dismissed" })).body, { ok: false, reason: "not_open" });
  assertEquals((await call("POST", "/profile/audit/rewrite", fl.token, { item_id: summaryItem, request_id: rid() })).body, { ok: false, reason: "not_open" });
  assertEquals([await audits(fl), (await call("GET", "/admin/profile-audit?bd=" + fl.bd, team.token)).body.data.audits], [2, 2]);
});

Deno.test("cleanup: the switches go back as they were", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  await pool.end();
});
