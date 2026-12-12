// Step 112b (docs/briefs/step-112b-promotion-editor.md, Stacey 2026-12-11: "all on platform post types need to be built
// into /dela"): a freelancer adds, changes and removes a promotion in DELA, and DELA saves it to the website as a
// Promotion post (post type 7) through its API. The real handler and the local test database, with a stand-in for the
// website. Who may add, the checks on every box, contact details, sensitive data, two clicks, another member's promotion,
// one the Team took down, the most current promotions, removing, and a website that does not answer.
//   deno test -A supabase/functions/api/promotions_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";

let siteDown = false;
let createGate: Promise<void> | null = null;
let nextPost = 910_000_000 + (Date.now() % 1000000) * 100;
const sent: Array<{ method: string; path: string; form: Record<string, string> }> = [];
const posts: Array<Record<string, string>> = [];
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.hostname !== "bd.test") return new Response("{}", { status: 404 });
  const method = String(init.method ?? "GET");
  const form = init.body ? Object.fromEntries(new URLSearchParams(String(init.body))) : {};
  if (method !== "GET") sent.push({ method, path: url.pathname, form });
  if (siteDown) return Response.json({ status: "error", message: "down" }, { status: 503 });
  if (url.pathname === "/api/v2/data_categories/get/7") return Response.json({ status: "success", message: [{ data_id: "7", data_type: "4", data_name: "Promotion" }] });
  if (url.pathname === "/api/v2/data_posts/get") return Response.json({ status: "success", message: posts.filter((x) => x[url.searchParams.get("property") ?? ""] === url.searchParams.get("property_value")) });
  if (url.pathname === "/api/v2/data_posts/create") {
    if (createGate) await createGate;
    const p = { ...form, post_id: String(++nextPost) };
    posts.push(p);
    return Response.json({ status: "success", message: p });
  }
  if (url.pathname === "/api/v2/data_posts/update") {
    const p = posts.find((x) => x.post_id === form.post_id);
    if (!p) return Response.json({ status: "error", message: "not found" }, { status: 404 });
    Object.assign(p, form);
    return Response.json({ status: "success", message: p });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ AI_KEY_ENCRYPTION_SECRET: "promo-test-secret-0123456789", BD_API_KEY: "bd-test-key", DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = 8_970_000 + RUN * 10 + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `pr${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const day = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const rid = () => "req-" + crypto.randomUUID();
let pro: M, other: M, plus: M, att: M;
let was: Array<{ key: string; state: string }> = [];
let siteUrl: unknown = null, settingsWas: Array<{ key: string; value: unknown }> = [];

Deno.test("setup: a Pro freelancer, another Pro freelancer, one on Plus, an attorney", async () => {
  was = (await pool.query("select key, state from feature_switches where key in ('fl_promotions', 'client_details_allowed')")).rows;
  settingsWas = (await pool.query("select key, value from settings where key like 'promotions.%' or key = 'bd.promotions_data_id'")).rows;
  siteUrl = (await one("select value from settings where key = 'site.url'"))?.value ?? null;
  await pool.query("update settings set value = '\"https://bd.test\"' where key = 'site.url'");
  await pool.query("update feature_switches set state = 'off' where key = 'fl_promotions'");
  pro = await member(1, "fl_pro", "Pia Pro"); other = await member(2, "fl_pro", "Otto Other"); plus = await member(3, "fl_plus", "Pat Plus"); att = await member(4, "att_pro", "Ann Attorney");
  posts.push({ post_id: "77", data_id: "7", user_id: String(other.bd), post_status: "1", post_title: "Otto's offer", post_content: "<p>Half off.</p>", post_promo: "", post_expire_date: day(30).replace(/-/g, "") + "235900" });
});

Deno.test("who may add: switch off, attorneys, Plus; Pro may", async () => {
  const body = { title: "10% off", text: "For new clients.", ends: day(30), request_id: rid() };
  assertEquals((await call("POST", "/promotions/save", pro.token, body)).body.reason, "feature_off", "switch off: nothing");
  await pool.query("update feature_switches set state = 'everyone' where key = 'fl_promotions'");
  assertEquals((await call("POST", "/promotions/save", att.token, body)).status, 403, "attorneys cannot");
  const p = await call("POST", "/promotions/save", plus.token, body);
  assertEquals([p.body.reason, p.body.min_plan], ["promotions_plan_needed", "Pro"], "Plus is told Pro adds promotions");
  const mine = await call("GET", "/promotions/mine", plus.token);
  assertEquals([mine.body.ok, mine.body.promotions_can_write, mine.body.promotions_min_plan], [true, false, "Pro"], "Plus may still see the list");
  assertEquals(sent.length, 0, "nothing went to the website");
});

Deno.test("adds one: the website gets one live Promotion post with the code, the text as paragraphs and the end date", async () => {
  const r = await call("POST", "/promotions/save", pro.token, { title: "  10% off your first chronology ", text: "For new clients.\n\nEmail me at pia@example.com. <b>bold</b>", code: "first-10", ends: day(30), request_id: rid() });
  assert(r.body.ok && r.body.id, JSON.stringify(r.body));
  assertEquals(r.body.removed?.words !== undefined, true, "a note that contact details were taken out");
  const c = sent.find((x) => x.path === "/api/v2/data_posts/create")!;
  assertEquals([c.form.data_id, c.form.data_type, c.form.user_id, c.form.post_status, c.form.post_promo], ["7", "4", String(pro.bd), "1", "FIRST-10"]);
  assertEquals(c.form.post_title, "10% off your first chronology");
  assertEquals(c.form.post_expire_date, day(30).replace(/-/g, "") + "235900");
  assert(!c.form.post_content.includes("pia@example.com") && !c.form.post_content.includes("<b>") && c.form.post_content.startsWith("<p>For new clients.</p>"), c.form.post_content);
  const mine = await call("GET", "/promotions/mine", pro.token);
  assertEquals(mine.body.promotions.map((x: any) => [x.id, x.title, x.code, x.ends, x.ended]), [[r.body.id, "10% off your first chronology", "FIRST-10", day(30), false]]);
  assertEquals(mine.body.promotions_can_write, true);
  const prof = await call("GET", "/freelancers/profile?person=" + pro.id, att.token);
  assertEquals(prof.body.promotions.map((x: any) => x.title), ["10% off your first chronology"], "attorneys see it on the profile at once");
});

Deno.test("every box is checked", async () => {
  const base = { title: "An offer", text: "Some words.", code: "", ends: day(10) };
  const why = async (o: Record<string, unknown>) => (await call("POST", "/promotions/save", pro.token, { ...base, ...o, request_id: rid() })).body;
  assertEquals((await why({ title: "  " })).reason, "promotion_title_needed");
  assertEquals((await why({ text: "" })).reason, "promotion_text_needed");
  assertEquals((await why({ title: "x".repeat(101) })).reason, "promotion_title_too_long");
  assertEquals((await why({ text: "x".repeat(601) })).reason, "promotion_text_too_long");
  assertEquals((await why({ code: "TEN OFF!" })).reason, "promotion_code_bad");
  assertEquals((await why({ ends: "" })).reason, "promotion_end_needed");
  assertEquals((await why({ ends: "2026-02-30" })).reason, "promotion_end_needed", "a day that does not exist");
  assertEquals((await why({ ends: day(-1) })).reason, "promotion_end_past");
  const far = await why({ ends: day(400) });
  assertEquals([far.reason, far.max_days], ["promotion_end_too_far", 365]);
  assertEquals((await why({ text: "My SSN is 123-45-6789" })).reason, "sensitive_data", "sensitive data stops the save");
  assertEquals((await call("POST", "/promotions/save", pro.token, { ...base, request_id: "short" })).status, 400, "a request id is needed");
  assertEquals(sent.filter((x) => x.path === "/api/v2/data_posts/create").length, 1, "none of these reached the website");
});

Deno.test("two clicks make one promotion; the same click again says it was done", async () => {
  const before = sent.filter((x) => x.path === "/api/v2/data_posts/create").length;
  let release!: () => void;
  createGate = new Promise((r) => { release = r; });
  const req = rid(), body = { title: "Rush upgrade", text: "On your first job.", ends: day(20), request_id: req };
  const a = call("POST", "/promotions/save", pro.token, body);
  await new Promise((r) => setTimeout(r, 300));
  const b = await call("POST", "/promotions/save", pro.token, body);
  assertEquals(b.body.reason, "publish_busy", "the second click waits for the first");
  release(); createGate = null;
  assert((await a).body.ok);
  const c = await call("POST", "/promotions/save", pro.token, body);
  assertEquals([c.body.ok, c.body.duplicate], [true, true], "the same request later: done, nothing new");
  assertEquals(sent.filter((x) => x.path === "/api/v2/data_posts/create").length, before + 1, "one post on the website");
});

Deno.test("a change goes to the same post; another member's promotion or one the Team took down cannot be changed", async () => {
  const mine = (await call("GET", "/promotions/mine", pro.token)).body.promotions;
  const id = mine.find((x: any) => x.title === "Rush upgrade").id;
  const r = await call("POST", "/promotions/save", pro.token, { id, title: "Free rush upgrade", text: "On your first job.", code: "RUSH", ends: day(25), request_id: rid() });
  assert(r.body.ok, JSON.stringify(r.body));
  assertEquals(sent.at(-1)?.path, "/api/v2/data_posts/update");
  assertEquals(posts.find((x) => x.post_id === id)?.post_title, "Free rush upgrade");
  assertEquals((await call("POST", "/promotions/save", pro.token, { id: "77", title: "Mine now", text: "x", ends: day(5), request_id: rid() })).body.reason, "not_found", "another member's promotion");
  assertEquals((await call("POST", "/promotions/remove", pro.token, { id: "77" })).body.reason, "not_found", "nor removed");
  assertEquals(posts.find((x) => x.post_id === "77")?.post_title, "Otto's offer");
  posts.find((x) => x.post_id === id)!.post_status = "0";
  assertEquals((await call("POST", "/promotions/save", pro.token, { id, title: "Back up", text: "x", ends: day(5), request_id: rid() })).body.reason, "held_by_team", "one the Team took down stays down");
  assert(!(await call("GET", "/promotions/mine", pro.token)).body.promotions.some((x: any) => x.id === id), "and it is off the list");
});

Deno.test("the most current promotions; removing one makes room, and works on any plan", async () => {
  await pool.query("update settings set value = '2' where key = 'promotions.max_current'");
  await call("POST", "/promotions/save", pro.token, { title: "Second", text: "Two.", ends: day(9), request_id: rid() });
  const full = await call("POST", "/promotions/save", pro.token, { title: "Third", text: "Three.", ends: day(9), request_id: rid() });
  assertEquals(full.body.reason, "too_many_promotions");
  const id = (await call("GET", "/promotions/mine", pro.token)).body.promotions.find((x: any) => x.title === "Second").id;
  await pool.query("update side_profiles set plan_code = 'fl_free' where person_id = $1 and side = 'freelancer'", [pro.id]);
  const rm = await call("POST", "/promotions/remove", pro.token, { id });
  assertEquals(rm.body.ok, true, "removed on Free too");
  assertEquals(posts.find((x) => x.post_id === id)?.post_status, "0", "hidden on the website, never erased");
  assertEquals((await call("POST", "/promotions/remove", pro.token, { id })).body.ok, true, "removing again is fine");
  await pool.query("update side_profiles set plan_code = 'fl_pro' where person_id = $1 and side = 'freelancer'", [pro.id]);
  assert((await call("POST", "/promotions/save", pro.token, { title: "Third", text: "Three.", ends: day(9), request_id: rid() })).body.ok, "room again");
  assertEquals((await call("POST", "/promotions/remove", att.token, { id })).status, 403, "attorneys cannot remove");
  await pool.query("update settings set value = '5' where key = 'promotions.max_current'");
});

Deno.test("the website does not answer: nothing saved, and the same click can be tried again", async () => {
  siteDown = true;
  const req = rid(), body = { title: "Spring offer", text: "Ten percent.", ends: day(15), request_id: req };
  assertEquals((await call("POST", "/promotions/save", pro.token, body)).body.reason, "website_failed");
  assertEquals((await call("GET", "/promotions/mine", pro.token)).body.website_ok, false);
  siteDown = false;
  const again = await call("POST", "/promotions/save", pro.token, body);
  assertEquals([again.body.ok, again.body.duplicate], [true, undefined], "tried again: saved once");
  assertEquals(posts.filter((x) => x.post_title === "Spring offer").length, 1);
});

Deno.test("teardown", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  for (const x of settingsWas) await pool.query("update settings set value = $2 where key = $1", [x.key, JSON.stringify(x.value)]);
  if (siteUrl !== null) await pool.query("update settings set value = $1 where key = 'site.url'", [JSON.stringify(siteUrl)]);
  await pool.end();
});
