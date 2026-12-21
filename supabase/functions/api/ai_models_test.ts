// Step 133 API tests: the owner chooses the AI models (OpenAI and Claude), which one is the main AI, and whether the
// secondary steps in when the main AI fails. The real handler against the local test database, with stand-ins for
// OpenAI, Claude (Anthropic) and file storage.
// Run: deno test -A supabase/functions/api/ai_models_test.ts   (after tools/dbtest.sh)
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { strToU8 } from "npm:fflate@0.8.2";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { jsonObjectOf, openaiModelKind } from "./lib/ai/providers.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const WORKER = "test-worker-secret-0123456789abcdef0123";
const ENC = "test-encryption-secret-0123456789abcdefghijkl";
const LF_OPENAI = "sk-lawfecta" + "L".repeat(40); // rules-ok: a made-up test key
const LF_CLAUDE = "sk-ant-lawfecta-" + "M".repeat(40); // rules-ok: a made-up test key
const OA_MEMBER = "sk-proj-member" + "a".repeat(40); // rules-ok: a made-up test key
const PLAIN_KEYS = [LF_OPENAI, LF_CLAUDE, OA_MEMBER];

// ---------- Stand-ins ----------

type Call = { url: string; key: string; body: any };
type Trouble = "" | "down" | "rate" | "no_credit" | "bad_key" | "gone" | "too_long" | "refused" | "bad_request" | "no_effort";
const calls: Call[] = [];
const trouble: { openai: Trouble; anthropic: Trouble } = { openai: "", anthropic: "" };
// What each provider offers today; a test changes these lists to act out a release or a retirement
let openaiList = ["gpt-5.4-mini", "gpt-5.4", "gpt-transcribe", "whisper-1", "text-embedding-3-small", "gpt-image-2", "gpt-realtime"];
let claudeList = [
  { id: "claude-opus-5-5", display_name: "Claude Opus 5.5", created_at: "2026-09-01T00:00:00Z" },
  { id: "claude-sonnet-5-5", display_name: "Claude Sonnet 5.5", created_at: "2026-09-15T00:00:00Z" },
];
const objects = new Map<string, Uint8Array>();
const responses: string[] = [];

const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const h = new Headers(init.headers ?? (input instanceof Request ? input.headers : {}));
  const key = (h.get("authorization") ?? "").replace("Bearer ", "") || (h.get("x-api-key") ?? "");
  const body = typeof init.body === "string" ? JSON.parse(init.body) : null;
  calls.push({ url, key, body });
  if (url.startsWith("https://api.openai.com/v1/")) {
    const t = trouble.openai;
    if (t === "bad_key") return Response.json({ error: { code: "invalid_api_key" } }, { status: 401 });
    if (t === "no_credit") return Response.json({ error: { code: "insufficient_quota" } }, { status: 429 });
    if (t === "rate") return Response.json({ error: { code: "rate_limit_exceeded" } }, { status: 429 });
    if (t === "down") return Response.json({ error: { code: "server_error" } }, { status: 503 });
    if (url.endsWith("/models")) return Response.json({ data: openaiList.map((id, i) => ({ id, created: 1760000000 + i })) });
    if (url.endsWith("/chat/completions")) {
      if (t === "gone" || !openaiList.includes(body.model)) return Response.json({ error: { code: "model_not_found" } }, { status: 404 });
      if (t === "too_long") return Response.json({ error: { code: "context_length_exceeded" } }, { status: 400 });
      if (t === "bad_request") return Response.json({ error: { code: "invalid_request" } }, { status: 400 });
      if (t === "refused") return Response.json({ model: body.model, choices: [{ message: { refusal: "I cannot help with that." } }], usage: { prompt_tokens: 5, completion_tokens: 1 } });
      const seen = JSON.stringify(body.messages);
      const text = body.response_format ? JSON.stringify({ client_info: seen.includes("Jane Roe"), kinds: seen.includes("Jane Roe") ? ["client_name"] : [] }) : "OpenAI answer";
      return Response.json({ model: body.model + "-2026-03-17", choices: [{ message: { content: text } }], usage: { prompt_tokens: 120, completion_tokens: 40 } });
    }
  }
  if (url.startsWith("https://api.anthropic.com/v1/")) {
    const t = trouble.anthropic;
    if (t === "bad_key") return Response.json({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }, { status: 401 });
    if (t === "no_credit") return Response.json({ type: "error", error: { type: "billing_error", message: "credit balance too low" } }, { status: 402 });
    if (t === "rate") return Response.json({ type: "error", error: { type: "rate_limit_error", message: "slow down" } }, { status: 429 });
    if (t === "down") return Response.json({ type: "error", error: { type: "overloaded_error", message: "overloaded" } }, { status: 529 });
    if (url.includes("/v1/models")) return Response.json({ data: claudeList.map((m) => ({ ...m, type: "model" })), has_more: false, first_id: claudeList[0]?.id ?? null, last_id: claudeList.at(-1)?.id ?? null });
    if (url.includes("/v1/messages")) {
      if (t === "gone" || !claudeList.some((m) => m.id === body.model)) return Response.json({ type: "error", error: { type: "not_found_error", message: "model: " + body.model } }, { status: 404 });
      if (t === "too_long") return Response.json({ type: "error", error: { type: "invalid_request_error", message: "prompt is too long: 1200000 tokens > 1000000 maximum" } }, { status: 400 });
      // A model that does not take the optional fields says so; the same request without them is accepted
      if (t === "no_effort" && body.output_config) return Response.json({ type: "error", error: { type: "invalid_request_error", message: "output_config.effort: this model does not support the effort parameter" } }, { status: 400 });
      const system = typeof body.system === "string" ? body.system : JSON.stringify(body.system ?? "");
      const seen = JSON.stringify(body.messages);
      // Claude has no JSON switch: asked for one JSON object, it is acted out here at its worst, with words and a code fence around it
      const wantsJson = system.includes("Answer with one JSON object");
      const text = wantsJson
        ? "Here is the result:\n```json\n" + JSON.stringify({ client_info: seen.includes("Jane Roe"), kinds: seen.includes("Jane Roe") ? ["client_name"] : [] }) + "\n```"
        : "Claude answer";
      return Response.json({ id: "msg_1", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 80, output_tokens: 20 } });
    }
  }
  throw new Error("unexpected fetch " + url);
}) as typeof fetch;

const storage: Storage = {
  signUpload: (path) => Promise.resolve("https://storage.test/upload/" + path + "?token=t"),
  signDownload: (path, seconds) => Promise.resolve(`https://storage.test/sign/${path}?exp=${seconds}`),
  size: (path) => Promise.resolve(objects.get(path)?.length ?? null),
  read: (path) => {
    const b = objects.get(path);
    return b ? Promise.resolve(b) : Promise.reject(new Error("missing"));
  },
  remove: (paths) => { paths.forEach((p) => objects.delete(p)); return Promise.resolve(); },
  put: (p, b) => { objects.set(p, b); return Promise.resolve(); },
};

const ENV: Record<string, string> = { BD_SHARED_SECRET: "x".repeat(40), DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: ENC, OPENAI_API_KEY: LF_OPENAI, ANTHROPIC_API_KEY: LF_CLAUDE };
const deps: Deps = { rpc, env: (k) => ENV[k] ?? "", fetch: fakeFetch, storage };

async function call(method: string, path: string, opts: { body?: unknown; session?: string } = {}) {
  const headers: Record<string, string> = { origin: "https://lawfecta.com" };
  if (opts.session) headers["x-dela-session"] = opts.session;
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) }), deps);
  const text = await res.text();
  responses.push(text);
  const body = text ? JSON.parse(text) : null;
  return { status: res.status, body, data: body?.data ?? body };
}

const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
async function member(n: number, plan: string, staff = ""): Promise<string> {
  const bd = BD + n;
  const p = (await pool.query("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Model member " + n, `mm${n}-${RUN}@test.invalid`])).rows[0].id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [p, plan.startsWith("att") ? "attorney" : "freelancer", plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  if (staff) await pool.query("insert into staff_roles (person_id, role) values ($1, $2)", [p, staff]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')",
    [await sessionHash(token), p, plan.startsWith("att") ? "attorney" : "freelancer"]);
  return token;
}
const personOf = async (token: string) => (await pool.query("select person_id from sessions where token_hash = $1", [await sessionHash(token)])).rows[0].person_id;
const used = async (token: string) => (await pool.query("select coalesce(sum(used), 0)::int as u, coalesce(sum(reserved), 0)::int as r from quota_usage where person_id = $1 and feature_key = 'ai.runs'", [await personOf(token)])).rows[0];
const lastUse = async (token: string, task = "chat") => (await pool.query("select provider, model, ok, error, fallback, source from ai_usage where person_id = $1 and task = $2 order by at desc, id desc limit 1", [await personOf(token), task])).rows[0];
const chatCalls = (from: number) => calls.slice(from).filter((c) => c.url.endsWith("/chat/completions") || c.url.includes("/v1/messages")).map((c) => (c.url.includes("anthropic") ? "claude:" : "openai:") + c.body.model);
const REASON = "step 133 test " + RUN;
const set = (key: string, value: unknown, session = owner) => call("POST", "/admin/settings", { session, body: { key, value, status: "C", reason: REASON } });
// Straight in the database, for a state the owner's screen would refuse (a model that has since been retired)
const force = (key: string, value: unknown) => pool.query("update settings set value = $2::jsonb where key = $1", [key, JSON.stringify(value)]);
let n = 0;
const ask = (session: string, content = "Draft a checklist for opening a new matter") => call("POST", "/ai/chat/send", { session, body: { content, request_id: "m130-" + RUN + "-" + (++n) } });

let ann = "", bo = "", owner = "", support = "";
const WAS: Record<string, unknown> = {};
const KEYS = ["ai.default_provider", "ai.model.openai", "ai.model.anthropic", "ai.model.transcribe", "ai.secondary_on", "ai.secondary_within_seconds", "ai.models.new_days"];
const SWITCHES = ["byok", "ai_generation", "file_uploads"];
const SWITCH_WAS: Record<string, string> = {};

Deno.test("setup: AI on, members signed in, the model list empty", async () => {
  await pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
  for (const r of (await pool.query("select key, value from settings where key = any($1)", [KEYS])).rows) WAS[r.key] = r.value;
  for (const r of (await pool.query("select key, state from feature_switches where key = any($1)", [SWITCHES])).rows) SWITCH_WAS[r.key] = r.state;
  await pool.query("update feature_switches set state = 'everyone' where key = any($1)", [SWITCHES]);
  await pool.query("delete from ai_models");
  await pool.query("delete from ai_model_refreshes");
  await force("ai.default_provider", "openai");
  await force("ai.model.openai", "gpt-5.4-mini");
  await force("ai.model.anthropic", "claude-opus-5-5");
  await force("ai.secondary_on", false);
  ann = await member(1, "att_free");
  bo = await member(2, "fl_free");
  owner = await member(3, "att_pro", "owner");
  support = await member(4, "att_free", "support");
});

Deno.test("reading a model list: chat and speech models kept, the rest left out; a JSON answer found inside other words", () => {
  assertEquals(["gpt-5.4-mini", "gpt-transcribe", "whisper-1", "text-embedding-3-small", "gpt-image-2", "gpt-realtime", "o4-mini", "dall-e-3", "tts-1", "omni-moderation-latest"].map(openaiModelKind),
    ["chat", "speech", "speech", null, null, null, null, null, null, null]);
  assertEquals(JSON.parse(jsonObjectOf('Here you go:\n```json\n{"a": {"b": "}"}, "c": 1}\n```\nAnything else?')), { a: { b: "}" }, c: 1 });
  assertEquals(jsonObjectOf("no object here"), "no object here");
});

Deno.test("the card is for owners only", async () => {
  assertEquals((await call("GET", "/admin/ai-models", { session: ann })).status, 403);
  for (const [m, p, b] of [["GET", "/admin/ai-models", undefined], ["POST", "/admin/ai-models/refresh", {}], ["POST", "/admin/ai-models/test", { provider: "openai", model: "gpt-5.4-mini" }]] as const) {
    const r = await call(m, p, { session: support, body: b });
    assert(r.status === 403 || r.data?.ok === false, "a Team member who is not an owner gets nothing from " + p + ": " + JSON.stringify(r.body));
  }
  const before = calls.length;
  await call("POST", "/admin/ai-models/test", { session: support, body: { provider: "openai", model: "gpt-5.4-mini" } });
  assertEquals(calls.length, before, "no provider was called for someone who is not an owner");
});

Deno.test("Refresh the list now: both providers' models are saved, nothing is 'New' on the first fill", async () => {
  const r = await call("POST", "/admin/ai-models/refresh", { session: owner, body: {} });
  assertEquals([r.data.openai.ok, r.data.openai.found, r.data.anthropic.ok, r.data.anthropic.found], [true, 4, true, 2], JSON.stringify(r.body));
  const d = (await call("GET", "/admin/ai-models", { session: owner })).data;
  assertEquals([d.main, d.secondary_on, d.chosen.openai, d.chosen.anthropic, d.chosen.speech], ["openai", false, "gpt-5.4-mini", "claude-opus-5-5", "gpt-transcribe"]);
  const ids = (p: string, k: string) => d.models.filter((m: any) => m.provider === p && m.kind === k).map((m: any) => m.id).sort();
  assertEquals(ids("openai", "chat"), ["gpt-5.4", "gpt-5.4-mini"]);
  assertEquals(ids("openai", "speech"), ["gpt-transcribe", "whisper-1"]);
  assertEquals(ids("anthropic", "chat"), ["claude-opus-5-5", "claude-sonnet-5-5"]);
  assert(d.models.every((m: any) => m.offered === true && m.is_new === false), "the first fill marks nothing as new: " + JSON.stringify(d.models));
  assertEquals(d.models.find((m: any) => m.id === "claude-sonnet-5-5").name, "Claude Sonnet 5.5");
  assertEquals([d.ready.lawfecta_openai, d.ready.lawfecta_anthropic], [true, true]);
  for (const k of PLAIN_KEYS) assert(!JSON.stringify(d).includes(k));
});

Deno.test("a new release shows as New; a retired model is marked, and the chosen model is never changed for the owner", async () => {
  openaiList = openaiList.filter((x) => x !== "gpt-5.4").concat("gpt-6-mini");
  claudeList = claudeList.concat({ id: "claude-opus-6", display_name: "Claude Opus 6", created_at: new Date().toISOString() });
  // The daily timer does the same as the button
  await pool.query("select dela_job_enqueue('ai_models_refresh', '{}', now(), 'ai_models_refresh:test-' || $1)", [String(RUN)]);
  for (let i = 0; i < 20 && Number((await pool.query("select count(*)::int as c from ai_model_refreshes where trigger = 'timer'")).rows[0].c) < 2; i++) {
    await handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), deps);
  }
  const d = (await call("GET", "/admin/ai-models", { session: owner })).data;
  const m = (id: string) => d.models.find((x: any) => x.id === id);
  assertEquals([m("gpt-6-mini").is_new, m("gpt-6-mini").offered, m("claude-opus-6").is_new], [true, true, true], JSON.stringify(d.models));
  assertEquals([m("gpt-5.4").offered, m("gpt-5.4").is_new], [false, false], "a model the provider stopped offering stays listed, marked");
  assertEquals([d.chosen.openai, d.chosen.anthropic], ["gpt-5.4-mini", "claude-opus-5-5"], "a new release never changes the chosen model");
  // The worker may also run the day's own refresh, so the release is looked for in every timer refresh, not only the last
  const timer = (await pool.query("select provider, max(added)::int as added, max(gone)::int as gone from ai_model_refreshes where trigger = 'timer' and ok group by provider order by provider")).rows;
  assertEquals(timer, [{ provider: "anthropic", added: 1, gone: 0 }, { provider: "openai", added: 1, gone: 1 }], "the timer's refresh counted the release and the retirement");
  assertEquals(d.refreshes.map((x: any) => [x.provider, x.ok]).sort(), [["anthropic", true], ["openai", true]], "the card shows the last refresh of each provider");
});

Deno.test("a provider that cannot be reached keeps the saved list", async () => {
  trouble.openai = "down";
  const r = await call("POST", "/admin/ai-models/refresh", { session: owner, body: {} });
  trouble.openai = "";
  assertEquals([r.data.openai.ok, r.data.openai.reason, r.data.anthropic.ok], [false, "provider_down", true], JSON.stringify(r.body));
  const d = (await call("GET", "/admin/ai-models", { session: owner })).data;
  assert(d.models.some((x: any) => x.id === "gpt-5.4-mini" && x.offered === true), "a failed refresh marks nothing as gone");
  assert(d.refreshes.some((x: any) => x.provider === "openai" && x.ok === false), JSON.stringify(d.refreshes));
});

Deno.test("saving: only a model on the list, only OpenAI or Claude as the main AI, only an owner", async () => {
  assertEquals((await set("ai.model.openai", "gpt-typo")).data.reason, "model_not_in_list");
  assertEquals((await set("ai.model.openai", "gpt-5.4")).data.reason, "model_not_in_list", "a model no longer offered cannot be chosen");
  assertEquals((await set("ai.model.openai", "claude-opus-5-5")).data.reason, "model_not_in_list", "a Claude model cannot be the OpenAI model");
  assertEquals((await set("ai.model.anthropic", "gpt-5.4-mini")).data.reason, "model_not_in_list");
  assertEquals((await set("ai.model.transcribe", "gpt-5.4-mini")).data.reason, "model_not_in_list", "a chat model cannot be the speech model");
  assertEquals((await set("ai.default_provider", "gemini")).data.reason, "bad_value");
  assertEquals((await set("ai.secondary_within_seconds", 301)).data.reason, "bad_value", "the same top limit as the server uses");
  const notOwner = await set("ai.model.anthropic", "claude-sonnet-5-5", support);
  assert(notOwner.status === 403 || notOwner.data?.ok === false, JSON.stringify(notOwner.body));
  assertEquals((await pool.query("select value from settings where key = 'ai.model.anthropic'")).rows[0].value, "claude-opus-5-5");
  assertEquals((await set("ai.model.anthropic", "claude-sonnet-5-5")).data.ok, true);
  assertEquals((await set("ai.model.openai", "gpt-6-mini")).data.ok, true);
  assertEquals((await set("ai.model.openai", "gpt-5.4-mini")).data.ok, true);
  assertEquals((await set("ai.model.transcribe", "whisper-1")).data.ok, true);
  assertEquals((await set("ai.model.transcribe", "gpt-transcribe")).data.ok, true);
  const hist = (await pool.query("select count(*)::int as c from settings_history where key = 'ai.model.anthropic' and reason = $1", [REASON])).rows[0].c;
  assertEquals(hist, 1, "the change is in the settings history with its reason");
});

Deno.test("Test this model: one short question, the answer and the model that answered, nothing saved", async () => {
  const before = calls.length;
  const ok = await call("POST", "/admin/ai-models/test", { session: owner, body: { provider: "anthropic", model: "claude-opus-6" } });
  assertEquals([ok.data.ok, ok.data.answer, ok.data.model], [true, "Claude answer", "claude-opus-6"], JSON.stringify(ok.body));
  assertEquals(chatCalls(before), ["claude:claude-opus-6"]);
  assertEquals(calls.at(-1)!.key, LF_CLAUDE);
  const oa = await call("POST", "/admin/ai-models/test", { session: owner, body: { provider: "openai", model: "gpt-6-mini" } });
  assertEquals([oa.data.ok, oa.data.model], [true, "gpt-6-mini-2026-03-17"]);
  assertEquals((await call("POST", "/admin/ai-models/test", { session: owner, body: { provider: "openai", model: "gpt-typo" } })).data.reason, "model_not_in_list");
  trouble.anthropic = "no_credit";
  const bad = await call("POST", "/admin/ai-models/test", { session: owner, body: { provider: "anthropic", model: "claude-opus-6" } });
  trouble.anthropic = "";
  assertEquals([bad.data.ok, bad.data.reason], [false, "no_credit"]);
  assertEquals((await pool.query("select value from settings where key = 'ai.model.anthropic'")).rows[0].value, "claude-sonnet-5-5", "testing a model does not choose it");
  assertEquals((await lastUse(owner, "key_test")).ok, false, "each test is in the usage log");
});

Deno.test("main OpenAI, secondary off: OpenAI answers; when it fails the member gets the plain failure", async () => {
  let from = calls.length;
  const r = await ask(ann);
  assertEquals([r.body.ok, r.body.reply.content, r.body.reply.source], [true, "OpenAI answer", "lawfecta"], JSON.stringify(r.body));
  assertEquals(chatCalls(from), ["openai:gpt-5.4-mini"]);
  assertEquals(await lastUse(ann), { provider: "openai", model: "gpt-5.4-mini-2026-03-17", ok: true, error: "", fallback: false, source: "lawfecta" });
  const before = await used(ann);
  trouble.openai = "down";
  from = calls.length;
  const f = await ask(ann);
  trouble.openai = "";
  assertEquals([f.body.ok, f.body.reason, f.body.code], [false, "ai_failed", "provider_down"]);
  assertEquals(chatCalls(from), ["openai:gpt-5.4-mini"], "with the secondary off, Claude is never called");
  assertEquals((await used(ann)).u, before.u, "the Dela AI action is given back");
});

Deno.test("secondary on: each failure that is the provider's brings in Claude once, and it is recorded", async () => {
  assertEquals((await set("ai.secondary_on", true)).data.ok, true);
  const had = (await call("GET", "/admin/ai-models", { session: owner })).data.fallbacks_7d;
  for (const t of ["down", "rate", "no_credit", "bad_key", "gone"] as Trouble[]) {
    const before = await used(ann);
    trouble.openai = t;
    const from = calls.length;
    const r = await ask(ann);
    trouble.openai = "";
    assertEquals([r.body.ok, r.body.reply?.content], [true, "Claude answer"], t + ": " + JSON.stringify(r.body));
    assertEquals(chatCalls(from), ["openai:gpt-5.4-mini", "claude:claude-sonnet-5-5"], t + ": the main first, then the secondary, once each");
    assertEquals(calls.at(-1)!.key, LF_CLAUDE, "on Lawfecta's Claude key");
    assertEquals(await lastUse(ann), { provider: "anthropic", model: "claude-sonnet-5-5", ok: true, error: "", fallback: true, source: "lawfecta" }, t);
    const saved = (await pool.query("select m.provider, m.model from ai_messages m where m.id = $1", [r.body.reply.id])).rows[0];
    assertEquals(saved, { provider: "anthropic", model: "claude-sonnet-5-5" }, t + ": the saved answer names the AI that wrote it");
    const after = await used(ann);
    assertEquals([after.u - before.u, after.r], [1, 0], t + ": one Dela AI action, whichever AI answered");
  }
  const d = (await call("GET", "/admin/ai-models", { session: owner })).data;
  assertEquals(d.fallbacks_7d - had, 5, "the card counts the times the secondary answered");
  assert(d.answered.some((x: any) => x.provider === "anthropic" && x.model === "claude-sonnet-5-5" && x.fallback >= 5), JSON.stringify(d.answered));
});

Deno.test("secondary on: a failure that is the request's own is not tried again on the other AI", async () => {
  for (const [t, code] of [["too_long", "too_long"], ["refused", "refused"], ["bad_request", "bad_request"]] as [Trouble, string][]) {
    const before = await used(ann);
    trouble.openai = t;
    const from = calls.length;
    const r = await ask(ann);
    trouble.openai = "";
    assertEquals([r.body.ok, r.body.code], [false, code], t + ": " + JSON.stringify(r.body));
    assertEquals(chatCalls(from), ["openai:gpt-5.4-mini"], t + ": Claude was not called");
    assertEquals((await used(ann)).u, before.u, t + ": the Dela AI action is given back");
  }
});

Deno.test("secondary on: both fail, the member gets one plain failure and the Dela AI action back", async () => {
  const before = await used(ann);
  trouble.openai = "down";
  trouble.anthropic = "no_credit";
  const from = calls.length;
  const r = await ask(ann);
  trouble.openai = "";
  trouble.anthropic = "";
  assertEquals([r.body.ok, r.body.reason], [false, "ai_failed"], JSON.stringify(r.body));
  assertEquals(chatCalls(from), ["openai:gpt-5.4-mini", "claude:claude-sonnet-5-5"], "each AI was tried once, no loop");
  assertEquals([(await used(ann)).u, (await used(ann)).r], [before.u, 0]);
  for (const k of PLAIN_KEYS) assert(!JSON.stringify(r.body).includes(k));
});

Deno.test("secondary on: it steps in only when the main AI failed quickly enough", async () => {
  await force("ai.secondary_within_seconds", 0);
  const slow = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("api.openai.com")) await new Promise((r) => setTimeout(r, 15));
    return fakeFetch(input, init);
  }) as typeof fetch;
  trouble.openai = "down";
  const from = calls.length;
  const headers = { origin: "https://lawfecta.com", "x-dela-session": ann, "content-type": "application/json" };
  const res = await handle(new Request("http://localhost/functions/v1/api/ai/chat/send", { method: "POST", headers, body: JSON.stringify({ content: "A slow failure", request_id: "m130-slow-" + RUN }) }), { ...deps, fetch: slow });
  const body = await res.json();
  trouble.openai = "";
  await force("ai.secondary_within_seconds", 40);
  assertEquals([body.ok, body.code], [false, "provider_down"], JSON.stringify(body));
  assertEquals(chatCalls(from), ["openai:gpt-5.4-mini"], "too late for the secondary: the member gets the failure instead of a long wait");
});

Deno.test("a member's own key is never swapped: not to the secondary, not to Lawfecta's key", async () => {
  assertEquals((await call("POST", "/ai/key", { session: bo, body: { provider: "openai", key: OA_MEMBER, request_id: crypto.randomUUID() } })).body.ok, true);
  let from = calls.length;
  const ok = await ask(bo);
  assertEquals([ok.body.ok, ok.body.reply.source], [true, "own_key"], JSON.stringify(ok.body));
  assertEquals([chatCalls(from), calls.at(-1)!.key], [["openai:gpt-5.4-mini"], OA_MEMBER]);
  trouble.openai = "down";
  from = calls.length;
  const f = await ask(bo);
  trouble.openai = "";
  assertEquals(f.body.ok, false, JSON.stringify(f.body));
  assertEquals(chatCalls(from), ["openai:gpt-5.4-mini"], "Claude was not called for a member on their own OpenAI key");
  assert(calls.slice(from).every((c) => c.key !== LF_OPENAI && c.key !== LF_CLAUDE), "Lawfecta's keys were not used");
  await call("POST", "/ai/key/remove", { session: bo, body: {} });
});

Deno.test("main Claude: answers and the background checks run on Claude, and a JSON answer wrapped in words is still read", async () => {
  assertEquals((await set("ai.secondary_on", false)).data.ok, true);
  assertEquals((await set("ai.default_provider", "anthropic")).data.ok, true);
  let from = calls.length;
  const r = await ask(ann);
  assertEquals([r.body.ok, r.body.reply.content, r.body.reply.source], [true, "Claude answer", "lawfecta"], JSON.stringify(r.body));
  assertEquals(chatCalls(from), ["claude:claude-sonnet-5-5"]);
  assertEquals(await lastUse(ann), { provider: "anthropic", model: "claude-sonnet-5-5", ok: true, error: "", fallback: false, source: "lawfecta" });
  const d = (await call("GET", "/admin/ai-models", { session: owner })).data;
  assertEquals(d.main, "anthropic");

  // The file safety check, one of the jobs that used to be fixed to OpenAI
  from = calls.length;
  const s = await call("POST", "/files/start", { session: ann, body: { name: "Roe notes.txt", size_bytes: 36, ticked: true, request_id: crypto.randomUUID() } });
  assertEquals(s.body.ok, true, JSON.stringify(s.body));
  objects.set(String(s.body.upload_url).split("/upload/")[1].split("?")[0], strToU8("Notes for Jane Roe about the filing."));
  const c = await call("POST", "/files/complete", { session: ann, body: { file_id: s.body.file_id } });
  assertEquals(c.body.status, "held", "Claude's check held the file: " + JSON.stringify(c.body));
  assertEquals(chatCalls(from), ["claude:claude-sonnet-5-5"], "the check ran on the main AI, not on OpenAI");
  const u = await lastUse(ann, "client_check");
  assertEquals([u.provider, u.ok, u.fallback], ["anthropic", true, false]);
});

Deno.test("main Claude, secondary on: OpenAI steps in when Claude fails, for answers and for background checks", async () => {
  assertEquals((await set("ai.secondary_on", true)).data.ok, true);
  trouble.anthropic = "down";
  let from = calls.length;
  const r = await ask(ann);
  assertEquals([r.body.ok, r.body.reply?.content], [true, "OpenAI answer"], JSON.stringify(r.body));
  assertEquals(chatCalls(from), ["claude:claude-sonnet-5-5", "openai:gpt-5.4-mini"]);
  assertEquals(await lastUse(ann), { provider: "openai", model: "gpt-5.4-mini-2026-03-17", ok: true, error: "", fallback: true, source: "lawfecta" });
  from = calls.length;
  const s = await call("POST", "/files/start", { session: ann, body: { name: "Roe letter.txt", size_bytes: 36, ticked: true, request_id: crypto.randomUUID() } });
  objects.set(String(s.body.upload_url).split("/upload/")[1].split("?")[0], strToU8("Letter to Jane Roe about the filing."));
  const c = await call("POST", "/files/complete", { session: ann, body: { file_id: s.body.file_id } });
  trouble.anthropic = "";
  assertEquals(c.body.status, "held", JSON.stringify(c.body));
  assertEquals(chatCalls(from), ["claude:claude-sonnet-5-5", "openai:gpt-5.4-mini"]);
  assertEquals((await lastUse(ann, "client_check")).fallback, true);
});

Deno.test("Claude: a model without the optional fields is asked once more without them; a request that is too long is not sent twice", async () => {
  await set("ai.secondary_on", false);
  trouble.anthropic = "no_effort";
  let from = calls.length;
  const r = await ask(ann);
  assertEquals([r.body.ok, r.body.reply?.content], [true, "Claude answer"], JSON.stringify(r.body));
  const sent = calls.slice(from).filter((c) => c.url.includes("/v1/messages"));
  assertEquals(sent.map((c) => !!c.body.output_config), [true, false], "the second try leaves the optional fields out");
  trouble.anthropic = "too_long";
  from = calls.length;
  const long = await ask(ann);
  trouble.anthropic = "";
  assertEquals(long.body.ok, false, JSON.stringify(long.body));
  assertEquals(chatCalls(from), ["claude:claude-sonnet-5-5"], "a request Claude refuses for its own content goes out once");
});

Deno.test("a chosen model that has since been retired fails plainly on Lawfecta's key: no quiet substitute", async () => {
  await set("ai.secondary_on", false);
  await force("ai.model.anthropic", "claude-retired");
  const from = calls.length;
  const r = await ask(ann);
  assertEquals([r.body.ok, r.body.code], [false, "model_not_found"], JSON.stringify(r.body));
  assertEquals(chatCalls(from), ["claude:claude-retired"]);
  const d = (await call("GET", "/admin/ai-models", { session: owner })).data;
  assertEquals(d.chosen.anthropic, "claude-retired");
  assert(!d.models.some((x: any) => x.provider === "anthropic" && x.id === "claude-retired" && x.offered), "the card can tell the chosen model is not offered");
  await force("ai.model.anthropic", "claude-sonnet-5-5");
});

Deno.test("the main AI's key is missing: the secondary runs everything while it is on, and nothing runs while it is off", async () => {
  const noClaude: Deps = { ...deps, env: (k) => k === "ANTHROPIC_API_KEY" ? "" : ENV[k] ?? "" };
  const send = async (d: Deps) => {
    const headers = { origin: "https://lawfecta.com", "x-dela-session": ann, "content-type": "application/json" };
    const res = await handle(new Request("http://localhost/functions/v1/api/ai/chat/send", { method: "POST", headers, body: JSON.stringify({ content: "Draft a short intake note", request_id: "m130-nokey-" + RUN + "-" + (++n) }) }), d);
    const t = await res.text();
    responses.push(t);
    return JSON.parse(t);
  };
  let from = calls.length;
  const off = await send(noClaude);
  assertEquals(off.ok, false, "main Claude without a Claude key, secondary off: " + JSON.stringify(off));
  assertEquals(chatCalls(from), [], "no provider was called");
  await set("ai.secondary_on", true);
  from = calls.length;
  const on = await send(noClaude);
  assertEquals([on.ok, on.reply?.content], [true, "OpenAI answer"], JSON.stringify(on));
  assertEquals(chatCalls(from), ["openai:gpt-5.4-mini"]);
});

Deno.test("the client details reminder names who receives the text", async () => {
  const was = (await pool.query("select state from feature_switches where key = 'client_details_allowed'")).rows[0]?.state ?? "off";
  await pool.query("update feature_switches set state = 'everyone' where key = 'client_details_allowed'");
  try {
    const text = "Summarize the intake call with our client Jane Roe, case number 24-CV-01234, phone 415-555-0134";
    const both = await ask(ann, text);
    assertEquals([both.body.ok, both.body.rule], [false, "ai"], JSON.stringify(both.body));
    assertEquals(both.body.note, "This includes client details. They go to Anthropic (Claude) or OpenAI to run Dela AI. OpenAI may keep them up to 30 days for abuse checks. Continue?");
    await set("ai.secondary_on", false);
    const one = await ask(ann, text);
    assertEquals(one.body.note, "This includes client details. They go to Anthropic (Claude) to run Dela AI. Continue?", "nothing is claimed about how long Anthropic keeps text");
    await set("ai.default_provider", "openai");
    const oa = await ask(ann, text);
    assertEquals(oa.body.note, "This includes client details. They go to OpenAI to run Dela AI, which may keep them up to 30 days for abuse checks. Continue?");
  } finally {
    await pool.query("update feature_switches set state = $1 where key = 'client_details_allowed'", [was]);
  }
});

Deno.test("no response ever carried a key", () => {
  for (const r of responses) for (const k of PLAIN_KEYS) assert(!r.includes(k), "a response held a key");
});

Deno.test("teardown: settings and switches back as they were", async () => {
  for (const k of KEYS) if (k in WAS) await force(k, WAS[k]);
  for (const k of SWITCHES) if (k in SWITCH_WAS) await pool.query("update feature_switches set state = $2 where key = $1", [k, SWITCH_WAS[k]]);
  await pool.query("delete from ai_models");
  await pool.end();
});
