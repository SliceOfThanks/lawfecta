// Step 114 (docs/briefs/step-114-article-editor.md): community articles written in DELA and published to the website
// through its API, never in the website's member area. The real handler and the local test database, with a stand-in for
// the website. Who may write, drafts, publishing, a change, take down, publish again, delete, articles written on the
// website before, pictures (public, only an article's own), videos, the HTML the website gets (nothing a member types
// becomes code), contact details, sensitive data, a website that does not answer, two clicks, and another member's article.
//   deno test -A supabase/functions/api/articles_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { articleCheck, articleClean, articleFromHtml, articleHtml, articleText } from "./lib/articles/marks.ts";
import { stripImage } from "./lib/articles/strip.ts";
import { videoInfo } from "./lib/documents/marks.ts";
// A real 1 by 1 PNG
const PNG1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

let siteDown = false, createNoId = false;
// The website's topic list for Community Article (BD Post Categories); step 117 changes it as Stacey did
let cats = "Practice Tips, Tools";
// Holds the website's answer to a create until the test lets it go (two requests in the risky order)
let createGate: Promise<void> | null = null;
let savedSettings: Array<{ key: string; value: unknown }> = [];
const removed: string[] = [];
let nextPost = await numberBlock();
const OLD_POST = await numberBlock(); // two articles that were already on the website
const sent: Array<{ method: string; path: string; form: Record<string, string> }> = [];
const posts: Array<Record<string, string>> = [];
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.hostname !== "bd.test") return new Response("{}", { status: 404 });
  const method = String(init.method ?? "GET");
  const form = init.body ? Object.fromEntries(new URLSearchParams(String(init.body))) : {};
  if (method !== "GET") sent.push({ method, path: url.pathname, form });
  if (siteDown) return Response.json({ status: "error", message: "down" }, { status: 503 });
  if (url.pathname === "/api/v2/data_categories/get/15") return Response.json({ status: "success", message: [{ data_id: "15", data_type: "20", data_name: "Community Article", feature_categories: cats }] });
  if (url.pathname === "/api/v2/data_posts/get") return Response.json({ status: "success", message: posts.filter((x) => x[url.searchParams.get("property") ?? ""] === url.searchParams.get("property_value")) });
  if (url.pathname === "/api/v2/data_posts/create") {
    if (createGate) await createGate;
    const p = { ...form, post_id: String(++nextPost) };
    posts.push(p);
    // The website made the post but its answer was lost
    if (createNoId) return Response.json({ status: "success", message: {} });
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
const files = new Map<string, Uint8Array>();
const storage: Storage = {
  signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: (p) => files.has(p) ? Promise.resolve(files.get(p)!) : Promise.reject(new Error("missing")), remove: (ps) => { ps.forEach((x) => { removed.push(x); files.delete(x); }); return Promise.resolve(); },
  put: (p, b) => { files.set(p, b); return Promise.resolve(); },
};
const deps: Deps = { rpc, env: (k) => ({ AI_KEY_ENCRYPTION_SECRET: "article-test-secret-0123456789", BD_API_KEY: "bd-test-key", DELA_ORIGINS: "https://lawfecta.com", PUBLIC_API_URL: "https://api.test/functions/v1/api" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };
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
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `ar${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
let fl: M, other: M, free: M, att: M;
let was: Array<{ key: string; state: string }> = [];
let siteUrl: unknown = null;
const BODY = "## Why the calendar slips\nDeadlines move when nobody owns the calendar. I check it **every morning** and *before lunch*.\n\n### Each week\n- I compare the docket with the calendar.\n- I flag anything due in ten days.\n\n!video(https://www.youtube.com/watch?v=dQw4w9WgXcQ)\n\n1. Read\n2. Check";

Deno.test("the marks in code: the website's HTML escapes every word and keeps only what the bar makes", () => {
  const html = articleHtml(BODY + "\n<script>alert(1)</script> \"quoted\" & more\n![my desk](art:11111111-2222-3333-4444-555555555555.png)\n!video(https://evil.test/v)", (ref) => ref.startsWith("art:") ? "https://api.test/p?f=" + ref.slice(4) : "");
  assert(html.includes("<h2>Why the calendar slips</h2>") && html.includes("<h3>Each week</h3>"), "headings");
  assert(html.includes("<strong>every morning</strong>") && html.includes("<em>before lunch</em>"), "bold and italic");
  assert(html.includes("<ul>\n<li>I compare") && html.includes("<ol>\n<li>Read</li>"), "lists");
  assert(html.includes('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"'), "a YouTube video becomes the player");
  assert(!html.includes("evil.test"), "a video from another site is dropped");
  assert(!html.includes("<script>") && html.includes("&lt;script&gt;alert(1)&lt;/script&gt;") && html.includes("&quot;quoted&quot; &amp; more"), "typed code is shown as words");
  assert(html.includes('<img src="https://api.test/p?f=11111111-2222-3333-4444-555555555555.png" alt="my desk"'), "a picture of the article");
  const c = articleClean("Email me at fran@example.com\n![x](art:11111111-2222-3333-4444-555555555555.png)\n![y](img:11111111-2222-3333-4444-555555555555.png)\n!video(https://vimeo.com/123456789)\n!video(https://bad.test/x)", 20000);
  assert(!c.body.includes("fran@example.com") && c.kinds.includes("email"), "contact details are removed");
  assert(c.body.includes("art:11111111") && c.body.includes("!video(https://vimeo.com/123456789)") && !c.body.includes("bad.test"), "the picture and the Vimeo video stay, the other video goes");
  assert(!c.body.includes("img:"), "a profile picture ref is not an article picture");
  // A picture's description loses contact details too, and counts as words for the sensitive data check
  const alt = articleClean("![call 555-123-4567 now](art:11111111-2222-3333-4444-555555555555.png)", 20000);
  assert(!alt.body.includes("555-123-4567") && alt.kinds.includes("phone"), alt.body);
  assert(articleText("![SSN 123-45-6789](art:11111111-2222-3333-4444-555555555555.png)").includes("123-45-6789"), "the description is checked");
  // A website picture: only one the article already had, and only a picture file
  const web = "![a](web:/images/a.jpg)\n![b](web:/logout)\n![c](web:/images/c.png)";
  assertEquals(articleClean(web, 20000).body, "", "a member cannot type a website picture in");
  assertEquals(articleClean(web, 20000, new Set(["web:/images/a.jpg"])).body, "![a](web:/images/a.jpg)", "the article's own website picture stays");
  assertEquals(articleClean(web, 20000, "all").body, "![a](web:/images/a.jpg)\n\n![c](web:/images/c.png)", "a page that is not a picture is never kept");
  assertEquals(articleCheck("![a](art:11111111-2222-3333-4444-555555555555.jpg)\n!video(https://youtu.be/dQw4w9WgXcQ)\n!video(https://x.test)"), { pictures: ["art:11111111-2222-3333-4444-555555555555.jpg"], videos: 1, badVideo: true });
  const back = articleFromHtml('<h1>Title</h1><p>One <strong>bold</strong> and <em>soft</em> word.</p><ul><li>a</li><li>b</li></ul><ol><li>x</li></ol><img src="/images/a.jpg" alt="A"><img src="https://other.test/x.png"><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe><script>bad()</script>', "https://www.lawfecta.co");
  assertEquals(back, "## Title\nOne **bold** and *soft* word.\n\n- a\n- b\n\n1. x\n\n![A](web:/images/a.jpg)\n\n!video(https://www.youtube.com/embed/dQw4w9WgXcQ)");
});

Deno.test("setup: a freelancer on Plus with an article written on the website, another on Plus, one on Free, an attorney", async () => {
  was = (await pool.query("select key, state from feature_switches where key in ('article_editor', 'profiles', 'community', 'client_details_allowed')")).rows;
  savedSettings = (await pool.query("select key, value from settings where key like 'articles.%'")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('profiles', 'community')");
  await pool.query("update feature_switches set state = 'off' where key = 'article_editor'");
  siteUrl = (await one("select value from settings where key = 'site.url'"))?.value ?? null;
  await pool.query("update settings set value = '\"https://bd.test\"' where key = 'site.url'");
  // Step 117: these tests publish at once; the Team review tests turn review on further down
  await pool.query("update settings set value = 'false' where key = 'articles.review'");
  fl = await member(1, "fl_plus", "Fran Lance"); other = await member(2, "fl_plus", "Otto Other"); free = await member(3, "fl_free", "Fred Free"); att = await member(4, "att_pro", "Ann Attorney");
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', $2, '{}', 100, now())", [fl.id, { first_name: "Fran", last_name: "Lance", headline: "Docketing" }]);
  await pool.query("update feature_switches set state = 'off' where key = 'client_details_allowed'");
  posts.push({ post_id: String(OLD_POST), user_id: String(fl.bd), data_id: "15", post_status: "1", post_title: "Old article from the website", post_content: "<h2>Part one</h2><p>Written on the <b>website</b>. Call 555-123-4567.</p><img src=\"/images/old.jpg\" alt=\"Old\">", post_category: "Tools", post_live_date: "20261101120000" });
  // Hidden on the website (or waiting for the Team's review): it comes in held
  posts.push({ post_id: String(OLD_POST + 1), user_id: String(fl.bd), data_id: "15", post_status: "0", post_title: "Waiting for review", post_content: "<p>Not live.</p>", post_category: "", post_live_date: "20261102120000" });
});

Deno.test("who may write: off until the switch is on, freelancers only, a plan that may write articles", async () => {
  assertEquals((await call("GET", "/articles/mine", fl.token)).body.reason, "feature_off");
  await pool.query("update feature_switches set state = 'everyone' where key = 'article_editor'");
  assertEquals((await call("GET", "/articles/mine", att.token)).status, 403, "an attorney");
  const f = (await call("POST", "/articles/save", free.token, { title: "T", body: BODY, request_id: "f1" })).body;
  assertEquals(f.reason, "articles_plan_needed", "Free may not write: " + JSON.stringify(f).slice(0, 200));
  assertEquals((await call("POST", "/articles/image", free.token, {})).body.reason, "articles_plan_needed");
  assertEquals((await call("POST", "/articles/state", free.token, { id: crypto.randomUUID(), action: "publish" })).body.reason, "articles_plan_needed", "Free may not publish");
  assertEquals((await call("GET", "/articles/mine", free.token)).body.reason, "articles_plan_needed");
  assertEquals((await call("POST", "/articles/save", att.token, { title: "T", body: BODY, request_id: "a1" })).status, 403, "an attorney may not save");
  assertEquals((await call("GET", "/me", fl.token)).body.me.switches?.article_editor, true, "the browser sees the switch");
});

Deno.test("an article written on the website before is copied in once, with its formatting and without contact details", async () => {
  const r = (await call("GET", "/articles/mine", fl.token)).body;
  assert(r.ok, JSON.stringify(r).slice(0, 200));
  assertEquals(r.articles.length, 2);
  const a = r.articles.find((x: Record<string, string>) => x.title === "Old article from the website");
  assertEquals([a.title, a.status, a.imported, a.topic], ["Old article from the website", "published", true, "Tools"]);
  assert(a.body.startsWith("## Part one\nWritten on the **website**.") && !a.body.includes("555-123-4567") && a.body.includes("![Old](web:/images/old.jpg)"), a.body);
  assertEquals(r.topics, ["Practice Tips", "Tools"], "the website's topics");
  const held = r.articles.find((x: Record<string, string>) => x.title === "Waiting for review");
  assertEquals(held.status, "held", "a post that is not live on the website comes in held");
  assertEquals((await call("POST", "/articles/state", fl.token, { id: held.id, action: "publish" })).body.reason, "held_by_team", "only the Team can put it up");
  assertEquals((await call("POST", "/articles/save", fl.token, { id: held.id, version: held.version, title: "Mine now", body: BODY, request_id: "h1", publish: true })).body.reason, "held_by_team");
  assertEquals((await call("GET", "/articles/mine", fl.token)).body.articles.length, 2, "read again: not copied twice");
  // Fix 2026-12-23: the Team publishes the held post on the website; Dela AI shows it published, and held again if hidden
  const heldPost = posts.find((x) => x.post_id === String(OLD_POST + 1))!;
  const mine = async () => (await call("GET", "/articles/mine", fl.token)).body.articles.find((x: Record<string, string>) => x.id === held.id);
  // The website does not answer: a held article stays held and the list still loads
  heldPost.post_status = "1"; siteDown = true;
  assertEquals((await mine()).status, "held", "the website is down: still held");
  siteDown = false;
  // The Team also changed the words before publishing: Dela AI takes in the website's version
  heldPost.post_title = "Approved by the Team"; heldPost.post_content = "<p>The Team edited this before putting it up.</p>";
  const up = await mine();
  assertEquals([up.status, up.title, up.body], ["published", "Approved by the Team", "The Team edited this before putting it up."], "a held article the Team put up on the website is published, with the website's words");
  const same = await mine();
  assertEquals([same.status, same.version], ["published", up.version], "read again: nothing changes");
  heldPost.post_status = "0";
  assertEquals((await mine()).status, "held", "hidden again by the Team: held again");
  heldPost.post_status = "1";
  assertEquals((await mine()).status, "published", "put up a second time: published again");
  heldPost.post_status = "0";
  assertEquals((await mine()).status, "held", "left hidden for the tests below");
  // Editing the copied article: its own website picture stays, a website address typed in is dropped
  const e = (await call("POST", "/articles/save", fl.token, { id: a.id, version: a.version, title: a.title, body: a.body + "\n![x](web:/images/other.jpg)\n![y](web:/account/logout)", request_id: "o1" })).body;
  assert(e.ok && e.article.body.includes("web:/images/old.jpg") && !e.article.body.includes("other.jpg") && !e.article.body.includes("logout"), JSON.stringify(e).slice(0, 300));
});

let artId = "", version = 0, postId = "";
Deno.test("a draft is kept in Dela AI only; two clicks make one article; no title is refused", async () => {
  sent.length = 0;
  assertEquals((await call("POST", "/articles/save", fl.token, { title: "  ", body: BODY, request_id: "d0" })).body.reason, "title_needed");
  const one1 = (await call("POST", "/articles/save", fl.token, { title: "Keeping the calendar", body: BODY + "\nWrite to me at fran@example.com", topic: "Practice Tips", request_id: "d1" })).body;
  const two = (await call("POST", "/articles/save", fl.token, { title: "Keeping the calendar", body: BODY, topic: "Practice Tips", request_id: "d1" })).body;
  assert(one1.ok && !one1.published && one1.removed?.words.includes("email"), JSON.stringify(one1).slice(0, 300));
  assertEquals(two.article.id, one1.article.id, "the second click is the same article");
  assertEquals(sent.length, 0, "nothing went to the website");
  artId = one1.article.id; version = one1.article.version;
  assert(!one1.article.body.includes("fran@example.com"));
});

Deno.test("publish: a new Community Article on the website, with the HTML Dela AI built", async () => {
  const r = (await call("POST", "/articles/save", fl.token, { id: artId, version, title: "Keeping the calendar <b>", body: BODY, topic: "Practice Tips", request_id: "d2", publish: true })).body;
  assert(r.ok && r.published, JSON.stringify(r).slice(0, 300));
  const c = sent.find((x) => x.path === "/api/v2/data_posts/create")!;
  assertEquals([c.form.user_id, c.form.data_id, c.form.data_type, c.form.post_status, c.form.post_category], [String(fl.bd), "15", "20", "1", "Practice Tips"]);
  assertEquals(c.form.post_title, "Keeping the calendar b", "nothing in a title can become code on the website");
  assert(c.form.post_content.includes("<h2>Why the calendar slips</h2>") && c.form.post_content.includes("youtube-nocookie.com/embed/dQw4w9WgXcQ"), c.form.post_content.slice(0, 200));
  postId = r.article.bd_post_id; version = r.article.version;
  assertEquals(r.article.status, "published");
});

Deno.test("a change to a published article goes to the same post; a change made elsewhere is not overwritten", async () => {
  sent.length = 0;
  const r = (await call("POST", "/articles/save", fl.token, { id: artId, version, title: "Keeping the calendar right", body: BODY + "\n\nOne more line.", request_id: "d3" })).body;
  assert(r.ok && r.published, JSON.stringify(r).slice(0, 300));
  assertEquals(sent.map((x) => x.path), ["/api/v2/data_posts/update"]);
  assertEquals(sent[0].form.post_id, String(postId));
  assert(sent[0].form.post_content.includes("One more line."));
  assertEquals((await call("POST", "/articles/save", fl.token, { id: artId, version, title: "Old tab", body: BODY, request_id: "d4" })).body.reason, "version_conflict");
  version = r.article.version;
  // A topic that is not one of the website's is dropped
  const t = (await call("POST", "/articles/save", fl.token, { title: "Topic test", body: BODY, topic: "<script>x</script>", request_id: "t1" })).body;
  assertEquals(t.article.topic, "", "an unknown topic");
  // Another member cannot change it
  assertEquals((await call("POST", "/articles/save", other.token, { id: artId, version, title: "Mine", body: BODY, request_id: "x1", publish: true })).body.reason, "not_found");
});

Deno.test("the profile page shows the article with its formatting, picture links and video", async () => {
  const p = (await call("GET", "/freelancers/profile?person=" + fl.id, fl.token)).body;
  const a = (p.articles ?? []).find((x: Record<string, string>) => x.title === "Keeping the calendar right");
  assert(a && a.body.includes("!video(") && a.body.includes("## Why the calendar slips"), JSON.stringify(p.articles ?? p).slice(0, 300));
  const old = (p.articles ?? []).find((x: Record<string, string>) => x.title === "Old article from the website");
  assert(old && old.body.includes("## Part one"), "the copied article shows from Dela AI's copy too");
});

Deno.test("pictures: PNG or JPG, public at a long address, only an article's own; too many is refused", async () => {
  const png = PNG1;
  const res = await handle(new Request("http://localhost/functions/v1/api/articles/image", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token, "content-type": "image/png" }, body: png }), deps);
  const up = await res.json();
  assert(up.ok && /^art:[0-9a-f-]{36}\.png$/.test(up.ref) && up.url.startsWith("https://api.test/functions/v1/api/articles/picture?p=" + fl.id), JSON.stringify(up));
  const bad = await handle(new Request("http://localhost/functions/v1/api/articles/image", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token }, body: new Uint8Array([1, 2, 3]) }), deps);
  assertEquals((await bad.json()).reason, "not_an_image");
  const pic = await handle(new Request(up.url.replace("https://api.test", "http://localhost")), deps);
  assertEquals([pic.status, pic.headers.get("content-type")], [200, "image/png"]);
  assertEquals(new Uint8Array(await pic.arrayBuffer()), png);
  const miss = await handle(new Request("http://localhost/functions/v1/api/articles/picture?p=" + fl.id + "&f=../profiles/x.png"), deps);
  assertEquals(miss.status, 404, "only an article's picture");
  await miss.body?.cancel();
  const many = Array.from({ length: 11 }, () => "![x](" + up.ref + ")").join("\n");
  assertEquals((await call("POST", "/articles/save", fl.token, { title: "Pics", body: many, request_id: "p1" })).body.reason, "too_many_pictures");
  const vids = Array.from({ length: 6 }, () => "!video(https://youtu.be/dQw4w9WgXcQ)").join("\n");
  assertEquals((await call("POST", "/articles/save", fl.token, { title: "Vids", body: vids, request_id: "p2" })).body.reason, "too_many_videos");
});

Deno.test("sensitive data stops the save, even confirmed; client details ask first and save once confirmed", async () => {
  for (const sw of ["off", "everyone"]) {
    await pool.query("update feature_switches set state = $1 where key = 'client_details_allowed'", [sw]);
    const s = (await call("POST", "/articles/save", fl.token, { title: "SSN", body: "My SSN is 123-45-6789 and that is fine to share.", request_id: "s1" + sw, confirm_no_client_info: true })).body;
    assertEquals(s.reason, "sensitive_data", "client details switch " + sw);
    const c = (await call("POST", "/articles/save", fl.token, { title: "Caption", body: "A long enough article about the calendar.\n![SSN 123-45-6789](art:11111111-2222-3333-4444-555555555555.png)", request_id: "s2" + sw, confirm_no_client_info: true })).body;
    assertEquals(c.reason, "sensitive_data", "in a picture's description");
  }
  await pool.query("update feature_switches set state = 'off' where key = 'client_details_allowed'");
  assertEquals((await one("select count(*)::int n from member_articles where person_id = $1 and title in ('SSN', 'Caption')", [fl.id])).n, 0, "nothing was kept");
  const w = (await call("POST", "/articles/save", fl.token, { title: "Docket habits", body: "I keep case number 2024-CV-12345 in the calendar every week.", request_id: "c1" })).body;
  assertEquals(w.reason, "looks_like_client_info");
  const ok = (await call("POST", "/articles/save", fl.token, { title: "Docket habits", body: "I keep case number 2024-CV-12345 in the calendar every week.", request_id: "c1", confirm_no_client_info: true })).body;
  assert(ok.ok && ok.article.title === "Docket habits", JSON.stringify(ok).slice(0, 200));
});

Deno.test("two Publish clicks at the same moment make one website post", async () => {
  sent.length = 0;
  const body = { title: "Same moment", body: BODY, request_id: "twin", publish: true };
  const [a, b] = await Promise.all([call("POST", "/articles/save", fl.token, body), call("POST", "/articles/save", fl.token, body)]);
  assertEquals(sent.filter((x) => x.path === "/api/v2/data_posts/create").length, 1, JSON.stringify([a.body.reason, b.body.reason]));
  assertEquals(a.body.article.id, b.body.article.id);
  assert([a.body, b.body].some((x) => x.ok && x.published), "one of them published");
  const again = (await call("POST", "/articles/save", fl.token, body)).body;
  assert(again.ok && again.duplicate && again.published, "the same click later: already published");
  assertEquals(sent.filter((x) => x.path === "/api/v2/data_posts/create").length, 1, "still one post");
});

Deno.test("the website made the post but its answer was lost: Publish again uses that post", async () => {
  sent.length = 0; createNoId = true;
  const r = (await call("POST", "/articles/save", fl.token, { title: "Lost answer", body: BODY, request_id: "lost", publish: true })).body;
  createNoId = false;
  assertEquals([r.ok, r.reason], [false, "website_failed"]);
  const again = (await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "publish" })).body;
  assert(again.ok && again.article.bd_post_id, JSON.stringify(again).slice(0, 200));
  assertEquals(sent.filter((x) => x.path === "/api/v2/data_posts/create").length, 1, "no second post");
  assertEquals(sent.at(-1)?.path, "/api/v2/data_posts/update");
});

Deno.test("a picture keeps only the picture: hidden details such as a phone's GPS place are dropped", () => {
  const seg = (m: number, data: number[]) => [0xff, m, (data.length + 2) >> 8, (data.length + 2) & 0xff, ...data];
  const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 2, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, ...new TextEncoder().encode("GPS 40.7128N 74.0060W")];
  const jpg = new Uint8Array([0xff, 0xd8, ...seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]), ...seg(0xe1, exif), ...seg(0xfe, [...new TextEncoder().encode("home office")]),
    ...seg(0xdb, [0, ...Array(64).fill(1)]), ...seg(0xda, [1, 1, 0, 0, 0x3f, 0]), 0x12, 0x34, 0x56, 0xff, 0xd9]);
  const out = stripImage(jpg)!;
  const txt = new TextDecoder("latin1").decode(out.bytes);
  assert(out.type === "jpg" && !txt.includes("GPS") && !txt.includes("home office"), "the GPS place and the comment are gone");
  assert(txt.includes("Exif") && out.bytes.includes(6), "the turn (orientation 6) stays, so the photo is upright");
  assertEquals([...out.bytes.slice(-5)], [0x12, 0x34, 0x56, 0xff, 0xd9], "the picture data is kept as it was");
  // Anything after the end marker (a phone's second image or motion photo with its own GPS place) is dropped
  const tail = new Uint8Array([...jpg, 0xff, 0xd8, ...seg(0xe1, exif), 0xff, 0xd9, ...new TextEncoder().encode("GPS motion photo")]);
  const t2 = new TextDecoder("latin1").decode(stripImage(tail)!.bytes);
  assert(!t2.includes("GPS"), "nothing after the end");
  // A progressive JPG: tables and a second scan after the first, a stuffed 0xFF00 and a restart marker in the data
  const prog = new Uint8Array([0xff, 0xd8, ...seg(0xdb, [0, ...Array(64).fill(1)]), ...seg(0xda, [1, 1, 0, 0, 0x3f, 0]), 0x11, 0xff, 0x00, 0x22, 0xff, 0xd0, 0x33,
    ...seg(0xc4, [0, ...Array(17).fill(0)]), ...seg(0xda, [1, 1, 0, 0, 0x3f, 0]), 0x44, 0xff, 0xd9]);
  assertEquals(stripImage(prog)!.bytes, prog, "every scan is kept");
  const withText = new Uint8Array([...PNG1.slice(0, 33), 0, 0, 0, 7, 0x74, 0x45, 0x58, 0x74, ...new TextEncoder().encode("Comment"), 0, 0, 0, 0, ...PNG1.slice(33)]);
  assertEquals(stripImage(withText)!.bytes, PNG1, "a PNG's text is dropped");
  // Any chunk that does not draw the picture goes, such as content credentials (caBX) or a maker's private chunk
  const chunk = (t: string, d: number[]) => [0, 0, 0, d.length, ...new TextEncoder().encode(t), ...d, 0, 0, 0, 0];
  const withMore = new Uint8Array([...PNG1.slice(0, 33), ...chunk("caBX", [1, 2, 3]), ...chunk("prVt", [4]), ...chunk("sRGB", [0]), ...PNG1.slice(33)]);
  assertEquals(stripImage(withMore)!.bytes, new Uint8Array([...PNG1.slice(0, 33), ...chunk("sRGB", [0]), ...PNG1.slice(33)]), "only drawing chunks stay");
  assertEquals(stripImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])), null, "a broken file is refused");
});

Deno.test("Take down reads the website first: a post the Team already hid stays held", async () => {
  const r = (await call("POST", "/articles/save", fl.token, { title: "Stale list", body: BODY, request_id: "stale", publish: true })).body;
  posts.find((x) => x.post_id === String(r.article.bd_post_id))!.post_status = "0";
  sent.length = 0;
  const td = (await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "take_down" })).body;
  assertEquals([td.ok, td.article.status, sent.length], [true, "held", 0], "held, and nothing sent");
  assertEquals((await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "publish" })).body.reason, "held_by_team", "cannot be put back");
});

Deno.test("Delete after a lost first answer finds the post on the website and hides it", async () => {
  sent.length = 0; createNoId = true;
  const r = (await call("POST", "/articles/save", fl.token, { title: "Lost then deleted", body: BODY, request_id: "lost2", publish: true })).body;
  createNoId = false;
  assertEquals(r.reason, "website_failed");
  const made = sent.find((x) => x.path === "/api/v2/data_posts/create")!;
  const live = posts.find((x) => x.post_title === made.form.post_title && x.user_id === String(fl.bd))!;
  const d = (await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "delete" })).body;
  assertEquals(d.article.status, "deleted");
  assertEquals([sent.at(-1)?.path, sent.at(-1)?.form], ["/api/v2/data_posts/update", { post_id: live.post_id, post_status: "0" }], "the lost post is hidden");
});

Deno.test("a Team change on the website keeps the member's own pictures", async () => {
  const png = await (await handle(new Request("http://localhost/functions/v1/api/articles/image", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token, "content-type": "image/png" }, body: PNG1 }), deps)).json();
  const r = (await call("POST", "/articles/save", fl.token, { title: "Team keeps pictures", body: BODY + "\n![my desk](" + png.ref + ")", request_id: "tk", publish: true })).body;
  const post = posts.find((x) => x.post_id === String(r.article.bd_post_id))!;
  post.post_content = post.post_content.replace("Deadlines move", "Deadlines often move");
  const m = (await call("GET", "/articles/mine", fl.token)).body.articles.find((x: Record<string, string>) => x.id === r.article.id);
  assert(m.body.includes("Deadlines often move") && m.body.includes("![my desk](" + png.ref + ")"), m.body);
});

Deno.test("the Lawfecta Team changes or hides an article on the website: Dela AI follows and never puts it back", async () => {
  const r = (await call("POST", "/articles/save", fl.token, { title: "Team test", body: BODY, request_id: "team", publish: true })).body;
  const post = posts.find((x) => x.post_id === String(r.article.bd_post_id))!;
  post.post_content = "<p>The Team took out a sentence. This is long enough to publish.</p>";
  const p1 = (await call("GET", "/freelancers/profile?person=" + fl.id, fl.token)).body;
  const shown = (p1.articles ?? []).find((x: Record<string, string>) => x.title === "Team test");
  assert(shown && !shown.body && shown.text.includes("The Team took out"), "the profile shows the website's words: " + JSON.stringify(shown).slice(0, 200));
  const m = (await call("GET", "/articles/mine", fl.token)).body.articles.find((x: Record<string, string>) => x.id === r.article.id);
  assertEquals([m.status, m.body], ["published", "The Team took out a sentence. This is long enough to publish."], "Dela AI takes in the Team's version");
  post.post_status = "0";
  sent.length = 0;
  const pub = (await call("POST", "/articles/save", fl.token, { id: m.id, version: m.version, title: "Team test", body: BODY, request_id: "team2" })).body;
  assertEquals(pub.reason, "held_by_team");
  assertEquals(sent.length, 0, "nothing went to the website");
  assertEquals((await call("POST", "/articles/state", fl.token, { id: m.id, action: "publish" })).body.reason, "held_by_team");
  assertEquals((await call("POST", "/articles/state", fl.token, { id: m.id, action: "delete" })).body.article.status, "deleted", "the member can still delete it");
  assertEquals(sent.length, 0, "a held post is left as the Team set it");
  // The Team later approves it on the website: the member's Delete stands
  post.post_status = "1";
  await call("GET", "/articles/mine", fl.token);
  assertEquals([sent.at(-1)?.path, sent.at(-1)?.form], ["/api/v2/data_posts/update", { post_id: post.post_id, post_status: "0" }], "hidden again");
  post.post_status = "1";
  const pr = (await call("GET", "/freelancers/profile?person=" + fl.id, fl.token)).body;
  assert(!(pr.articles ?? []).some((x: Record<string, string>) => x.title === "Team test"), "a deleted article never shows on the profile");
});

Deno.test("the website does not answer: the words are kept and the member is told", async () => {
  siteDown = true;
  const r = (await call("POST", "/articles/save", fl.token, { title: "Second article", body: BODY, request_id: "w1", publish: true })).body;
  siteDown = false;
  assertEquals([r.ok, r.reason, r.article.status, r.article.website_error], [false, "website_failed", "draft", "publish_failed"]);
  const again = (await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "publish" })).body;
  assert(again.ok && again.article.status === "published" && again.article.website_error === "", JSON.stringify(again).slice(0, 200));
  // A change to the published article while the website is down: the profile keeps the website's words
  siteDown = true;
  const ch = (await call("POST", "/articles/save", fl.token, { id: again.article.id, version: again.article.version, title: "Second article", body: BODY + "\nNot on the website yet.", request_id: "w2" })).body;
  assertEquals([ch.ok, ch.reason], [false, "website_failed"]);
  const td = (await call("POST", "/articles/state", fl.token, { id: again.article.id, action: "take_down" })).body;
  siteDown = false;
  assertEquals([td.ok, td.reason, td.article.status], [false, "take_down_failed", "published"], "take down failed: still up, and the member is told so");
  const p = (await call("GET", "/freelancers/profile?person=" + fl.id, fl.token)).body;
  const shown = (p.articles ?? []).find((x: Record<string, string>) => x.title === "Second article");
  assert(shown && !(shown.body ?? "").includes("Not on the website yet") && !shown.text.includes("Not on the website yet"), "the profile does not show words the website does not have");
  siteDown = true;
  const dl = (await call("POST", "/articles/state", fl.token, { id: again.article.id, action: "delete" })).body;
  siteDown = false;
  assertEquals([dl.reason, dl.article.status], ["take_down_failed", "published"], "delete failed: still up");
});

Deno.test("take down, publish again, delete; another member's article is not theirs", async () => {
  sent.length = 0;
  assertEquals((await call("POST", "/articles/state", other.token, { id: artId, action: "delete" })).body.reason, "not_found", "another member");
  const td = (await call("POST", "/articles/state", fl.token, { id: artId, action: "take_down" })).body;
  assertEquals(td.article.status, "taken_down");
  assertEquals(sent.at(-1)?.form, { post_id: String(postId), post_status: "0" });
  const p = (await call("GET", "/freelancers/profile?person=" + fl.id, fl.token)).body;
  assert(!(p.articles ?? []).some((x: Record<string, string>) => x.title === "Keeping the calendar right"), "a taken down article is not on the profile");
  const pa = (await call("POST", "/articles/state", fl.token, { id: artId, action: "publish" })).body;
  assertEquals([pa.article.status, sent.at(-1)?.path, sent.at(-1)?.form.post_status], ["published", "/api/v2/data_posts/update", "1"]);
  const del = (await call("POST", "/articles/state", fl.token, { id: artId, action: "delete" })).body;
  assertEquals(del.article.status, "deleted");
  assertEquals(sent.at(-1)?.form, { post_id: String(postId), post_status: "0" }, "deleted: hidden on the website, not erased");
  assert(!(await call("GET", "/articles/mine", fl.token)).body.articles.some((x: Record<string, string>) => x.id === artId), "gone from the list");
  assertEquals((await call("POST", "/articles/state", fl.token, { id: artId, action: "publish" })).body.reason, "not_found");
});

Deno.test("a member whose plan or switch no longer allows writing can still take down and delete", async () => {
  const r = (await call("POST", "/articles/save", fl.token, { title: "Regret", body: BODY, request_id: "rg", publish: true })).body;
  await pool.query("update feature_switches set state = 'off' where key = 'article_editor'");
  assertEquals((await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "publish" })).body.reason, "feature_off");
  assertEquals((await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "take_down" })).body.article.status, "taken_down");
  assertEquals((await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "delete" })).body.article.status, "deleted");
  assertEquals((await call("POST", "/articles/state", att.token, { id: r.article.id, action: "delete" })).status, 403, "an attorney");
  await pool.query("update feature_switches set state = 'everyone' where key = 'article_editor'");
});

Deno.test("pictures: a daily allowance, shown only while an article holds them, removed with a deleted article", async () => {
  const keep = (await pool.query("select key, value from settings where key in ('articles.uploads_daily', 'articles.unsaved_picture_hours')")).rows;
  const png = PNG1;
  const up = async () => (await (await handle(new Request("http://localhost/functions/v1/api/articles/image", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": other.token, "content-type": "image/png" }, body: png }), deps)).json());
  const get = async (u: string) => { const r = await handle(new Request(u.replace("https://api.test", "http://localhost")), deps); await r.body?.cancel(); return r.status; };
  const a = await up(), b = await up();
  assert(a.ok && b.ok, JSON.stringify([a, b]));
  await pool.query("update settings set value = '2'::jsonb where key = 'articles.uploads_daily'");
  const c = await up();
  assertEquals([c.ok, c.reason, c.max], [false, "too_many_uploads", 2], "the daily allowance");
  assertEquals(await get(a.url), 200, "just uploaded: shows in the editor");
  await pool.query("update settings set value = '0'::jsonb where key = 'articles.unsaved_picture_hours'");
  assertEquals(await get(b.url), 404, "never saved in an article: not served");
  const pub = a.url.split("&e=")[0];
  assert(a.url.includes("&e=") && a.url.includes("&t="), "the author gets a signed address");
  assertEquals(await get(pub), 404, "the upload window is over (0 hours) and no article holds it: not public");
  const dr = (await call("POST", "/articles/save", other.token, { title: "With a picture", body: BODY + "\n![my desk](" + a.ref + ")", request_id: "pic1" })).body;
  assertEquals(await get(pub), 404, "in a draft: not public");
  assertEquals(await get(a.url), 200, "in a draft: the author sees it");
  assertEquals(await get(a.url.replace(/t=[0-9a-f]+/, "t=" + "0".repeat(32))), 404, "a made-up signature");
  const s = (await call("POST", "/articles/state", other.token, { id: dr.article.id, action: "publish" })).body;
  assert(s.ok, JSON.stringify(s).slice(0, 200));
  assertEquals(await get(pub), 200, "in a published article: public");
  assertEquals((await call("POST", "/articles/state", other.token, { id: s.article.id, action: "take_down" })).body.article.status, "taken_down");
  assertEquals(await get(pub), 404, "taken down: not public any more");
  assertEquals(await get(a.url), 200, "taken down: the author still sees it");
  removed.length = 0;
  assertEquals((await call("POST", "/articles/state", other.token, { id: s.article.id, action: "delete" })).body.article.status, "deleted");
  assertEquals(removed, ["articles/" + other.id + "/" + a.ref.slice(4)], "the deleted article's picture is removed");
  assertEquals(await get(a.url), 404, "and no longer served, even to the author");
  // A limit of 0 is a real limit
  await pool.query("update settings set value = '0'::jsonb where key = 'articles.uploads_daily'");
  assertEquals((await up()).reason, "too_many_uploads", "uploads paused");
  const vkeep = (await one("select value from settings where key = 'articles.max_videos'")).value;
  await pool.query("update settings set value = '0'::jsonb where key = 'articles.max_videos'");
  const v0 = (await call("POST", "/articles/save", other.token, { title: "One video", body: "!video(https://youtu.be/dQw4w9WgXcQ)", request_id: "v0" })).body;
  assertEquals([v0.reason, v0.max], ["too_many_videos", 0], "no videos allowed");
  await pool.query("update settings set value = $1 where key = 'articles.max_videos'", [JSON.stringify(vkeep)]);
  for (const k of keep) await pool.query("update settings set value = $2 where key = $1", [k.key, JSON.stringify(k.value)]);
});

Deno.test("the help article states the same limits as the Decision Sheet (change both together)", async () => {
  const dec = JSON.parse(await Deno.readTextFile(new URL("../../../config/decisions.json", import.meta.url)));
  const v: Record<string, number> = {};
  for (const sec of dec.sections) for (const it of sec.items ?? []) if (String(it.key).startsWith("articles.")) v[it.key] = Number(it.value);
  const help = await Deno.readTextFile(new URL("../../../docs/help/articles/freelancer/write-a-community-article.md", import.meta.url));
  const n = (x: number) => x.toLocaleString("en-US");
  assert(help.includes("up to " + n(v["articles.max_pictures"]) + " pictures and " + n(v["articles.max_videos"]) + " videos"), "pictures and videos");
  assert(help.includes("up to " + n(v["articles.max_chars"]) + " characters long"), "longest");
  assert(help.includes("at least " + n(v["articles.min_chars"]) + " characters"), "shortest");
  assert(help.includes("up to " + n(v["articles.picture_max_kb"] / 1024) + " MB"), "picture size");
  assert(help.includes("up to " + n(v["articles.uploads_daily"]) + " article pictures a day"), "uploads a day");
});

Deno.test("the help article about drafting now points at the editor", async () => {
  const h = await one("select summary, body from help_articles where slug = 'draft-an-article-with-dela'");
  assert(h && h.body.includes("Use this draft") && h.summary.includes("change and publish"), JSON.stringify(h).slice(0, 200));
});

Deno.test("the limits from settings: longest, shortest to publish, largest picture (said and real)", async () => {
  const set = (k: string, v: number) => pool.query("update settings set value = $2::jsonb where key = $1", [k, String(v)]);
  await set("articles.max_chars", 30);
  const long = (await call("POST", "/articles/save", fl.token, { title: "Long", body: "x".repeat(31), request_id: "lim1" })).body;
  assertEquals([long.reason, long.max], ["article_too_long", 30]);
  await set("articles.max_chars", 20000);
  await set("articles.min_chars", 50);
  const short = (await call("POST", "/articles/save", fl.token, { title: "Short", body: "**" + "y".repeat(45) + "**", request_id: "lim2", publish: true })).body;
  assertEquals([short.reason, short.min], ["article_too_short", 50], "counted without the marks");
  // A short draft is kept, but the list's Publish button refuses it too
  const d = (await call("POST", "/articles/save", fl.token, { title: "Short draft", body: "Two words", request_id: "lim3" })).body;
  assert(d.ok && d.article.status === "draft");
  sent.length = 0;
  assertEquals((await call("POST", "/articles/state", fl.token, { id: d.article.id, action: "publish" })).body.reason, "article_too_short", "every path to the website checks");
  assertEquals(sent.length, 0);
  await set("articles.min_chars", 40);
  await set("articles.picture_max_kb", 1);
  const big = new Uint8Array(2048); big.set(PNG1);
  const said = await (await handle(new Request("http://localhost/functions/v1/api/articles/image", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token, "content-type": "image/png", "content-length": "2048" }, body: big }), deps)).json();
  assertEquals([said.reason, said.max_kb], ["photo_too_big", 1], "the size the browser says");
  const stream = new ReadableStream({ start(c) { c.enqueue(big.slice(0, 1000)); c.enqueue(big.slice(1000)); c.close(); } });
  const real = await (await handle(new Request("http://localhost/functions/v1/api/articles/image", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token, "content-type": "image/png" }, body: stream, duplex: "half" } as RequestInit), deps)).json();
  assertEquals(real.reason, "photo_too_big", "the real size, read only up to the limit");
  await set("articles.picture_max_kb", 5120);
});

Deno.test("two Publish clicks in the risky order (the first finishes before the second asks) still make one post", async () => {
  sent.length = 0;
  let open!: () => void;
  createGate = new Promise((r) => { open = r; });
  const body = { title: "Risky order", body: BODY, request_id: "risky", publish: true };
  const first = call("POST", "/articles/save", fl.token, body);
  await new Promise((r) => setTimeout(r, 150));
  const secondSaved = call("POST", "/articles/save", fl.token, body);
  await new Promise((r) => setTimeout(r, 150));
  open(); createGate = null;
  const [a, b] = await Promise.all([first, secondSaved]);
  assertEquals(sent.filter((x) => x.path === "/api/v2/data_posts/create").length, 1, JSON.stringify([a.body.reason, b.body.reason]));
  assertEquals(a.body.article.id, b.body.article.id);
});

Deno.test("refusals: the Team changed it while the editor was open, a publish already under way, an old signed picture address", async () => {
  const r = (await call("POST", "/articles/save", fl.token, { title: "Open editor", body: BODY, request_id: "oe", publish: true })).body;
  posts.find((x) => x.post_id === String(r.article.bd_post_id))!.post_content = "<p>The Team rewrote this whole article on the website.</p>";
  sent.length = 0;
  const w = (await call("POST", "/articles/save", fl.token, { id: r.article.id, version: r.article.version, title: "Open editor", body: BODY + "\nMine.", request_id: "oe2" })).body;
  assertEquals([w.reason, sent.length], ["website_changed", 0], "the Team's version is never overwritten");
  assert(w.article.body.includes("The Team rewrote"), "Dela AI now holds the Team's version");
  const d = (await call("POST", "/articles/save", fl.token, { title: "Busy", body: BODY, request_id: "busy" })).body;
  await pool.query("update member_articles set publishing_at = now() where id = $1", [d.article.id]);
  assertEquals((await call("POST", "/articles/state", fl.token, { id: d.article.id, action: "publish" })).body.reason, "publish_busy");
  // A publish that stopped half way frees the article after two minutes
  await pool.query("update member_articles set publishing_at = now() - interval '3 minutes' where id = $1", [d.article.id]);
  assertEquals((await call("POST", "/articles/state", fl.token, { id: d.article.id, action: "publish" })).body.article.status, "published", "no longer stuck");
  d.article = (await call("POST", "/articles/state", fl.token, { id: d.article.id, action: "take_down" })).body.article;
  await pool.query("update member_articles set publishing_at = null where id = $1", [d.article.id]);
  const up = await (await handle(new Request("http://localhost/functions/v1/api/articles/image", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token, "content-type": "image/png" }, body: PNG1 }), deps)).json();
  await call("POST", "/articles/save", fl.token, { id: d.article.id, version: d.article.version, title: "Busy", body: BODY + "\n![x](" + up.ref + ")", request_id: "busy2" });
  const old = up.url.replace(/e=\d+/, "e=" + (Math.floor(Date.now() / 1000) - 10));
  const res = await handle(new Request(old.replace("https://api.test", "http://localhost")), deps);
  await res.body?.cancel();
  assertEquals(res.status, 404, "an address past its time");
});

Deno.test("Take down hides a just-uploaded picture at once, and a picture taken out of an article is removed", async () => {
  const get = async (u: string) => { const r = await handle(new Request(u.replace("https://api.test", "http://localhost")), deps); await r.body?.cancel(); return r.status; };
  const up = await (await handle(new Request("http://localhost/functions/v1/api/articles/image", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token, "content-type": "image/png" }, body: PNG1 }), deps)).json();
  const pub = up.url.split("&e=")[0];
  const r = (await call("POST", "/articles/save", fl.token, { title: "Window", body: BODY + "\n![x](" + up.ref + ")", request_id: "win", publish: true })).body;
  assertEquals(await get(pub), 200, "published");
  const td = (await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "take_down" })).body;
  assertEquals(await get(pub), 404, "taken down within the upload window: hidden at once");
  removed.length = 0;
  const e = (await call("POST", "/articles/save", fl.token, { id: r.article.id, version: td.article.version, title: "Window", body: BODY, request_id: "win2" })).body;
  assert(e.ok, JSON.stringify(e).slice(0, 200));
  assertEquals(removed, ["articles/" + fl.id + "/" + up.ref.slice(4)], "the picture taken out is removed");
});

Deno.test("a member who moved to a plan without articles can still take down and delete, not publish", async () => {
  const r = (await call("POST", "/articles/save", other.token, { title: "Downgrade", body: BODY, request_id: "dg", publish: true })).body;
  const plan = (await one("select plan_code from side_profiles where person_id = $1 and side = 'freelancer'", [other.id])).plan_code;
  await pool.query("update side_profiles set plan_code = 'fl_free' where person_id = $1 and side = 'freelancer'", [other.id]);
  try {
    assertEquals((await call("POST", "/articles/state", other.token, { id: r.article.id, action: "take_down" })).body.article.status, "taken_down");
    assertEquals((await call("POST", "/articles/state", other.token, { id: r.article.id, action: "publish" })).body.reason, "articles_plan_needed");
    assertEquals((await call("POST", "/articles/state", other.token, { id: r.article.id, action: "delete" })).body.article.status, "deleted");
  } finally {
    await pool.query("update side_profiles set plan_code = $2 where person_id = $1 and side = 'freelancer'", [other.id, plan]);
  }
});

Deno.test("Publish again checks for sensitive data, even in a version Dela AI never checked", async () => {
  const r = (await call("POST", "/articles/save", fl.token, { title: "Old text", body: BODY, request_id: "old1", publish: true })).body;
  await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "take_down" });
  // As if the text came in from the website (an older article, or a Team version)
  await pool.query("update member_articles set body = body || E'\\nMy SSN is 123-45-6789.' where id = $1", [r.article.id]);
  sent.length = 0;
  const y = (await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "publish" })).body;
  assertEquals([y.reason, sent.length], ["sensitive_data", 0], "nothing goes to the website");
});

Deno.test("a picture taken out of a published article stays until the website has the new version", async () => {
  const up = await (await handle(new Request("http://localhost/functions/v1/api/articles/image", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token, "content-type": "image/png" }, body: PNG1 }), deps)).json();
  const r = (await call("POST", "/articles/save", fl.token, { title: "Keep pic", body: BODY + "\n![x](" + up.ref + ")", request_id: "kp1", publish: true })).body;
  removed.length = 0; siteDown = true;
  const y = (await call("POST", "/articles/save", fl.token, { id: r.article.id, version: r.article.version, title: "Keep pic", body: BODY, request_id: "kp2" })).body;
  siteDown = false;
  assertEquals([y.ok, removed.length], [false, 0], "the website still shows the old version with the picture");
});

Deno.test("the editor screen and the server take the same video links", async () => {
  const src = await Deno.readTextFile(new URL("../../../shared/dela-core.js", import.meta.url));
  const fn = src.slice(src.indexOf("D.videoEmbed = function"), src.indexOf("D.mdVideo = function"));
  const D: Record<string, (u: string) => unknown> = {};
  new Function("D", fn)(D);
  const links = ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=10", "https://youtu.be/dQw4w9WgXcQ",
    "https://www.youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube.com/live/dQw4w9WgXcQ?si=x", "https://vimeo.com/123456789", "https://vimeo.com/123456789/abcdef1234",
    "https://player.vimeo.com/video/123456789?h=abcdef12", "https://www.loom.com/share/0123456789abcdef0123456789abcdef", "https://loom.com/embed/0123456789abcdef0123456789abcdef",
    "https://example.com/video.mp4", "http://youtu.be/dQw4w9WgXcQ", "https://www.youtube.com/watch?v=short"];
  for (const l of links) assertEquals(JSON.stringify(D.videoEmbed(l)), JSON.stringify(videoInfo(l)), l);
  const kept = articleClean(links.map((l) => "!video(" + l + ")").join("\n"), 20000).body;
  for (const l of links) assertEquals(kept.includes("!video(" + l + ")"), !!videoInfo(l), "kept by the server: " + l);
});

Deno.test("a sign-in that ended while writing: refused, nothing saved", async () => {
  const n = (await one("select count(*)::int n from member_articles where person_id = $1", [fl.id])).n;
  const y = await call("POST", "/articles/save", "expired-or-removed-session", { title: "Late", body: BODY, request_id: "late", publish: true });
  assert(y.status === 401 || y.body.ok === false, JSON.stringify(y.body));
  assertEquals((await one("select count(*)::int n from member_articles where person_id = $1", [fl.id])).n, n);
});

Deno.test("step 117: with Team review on, an article waits on the website as a draft until the Team approves it", async () => {
  await pool.query("update settings set value = 'true' where key = 'articles.review'");
  // The topics are the website's own list (Stacey replaced Category 1/2/3 in BD Post Categories)
  cats = "Access to Justice, Administrative & Executive Support, Billing & Collections";
  const m0 = (await call("GET", "/articles/mine", fl.token)).body;
  assertEquals(m0.topics, ["Access to Justice", "Administrative & Executive Support", "Billing & Collections"], "the website's topics, read each time");
  assertEquals(m0.review, true, "the screen knows the Team reviews articles");
  sent.length = 0;
  const r = (await call("POST", "/articles/save", fl.token, { title: "Reviewed first", body: BODY, topic: "Access to Justice", request_id: "rv1", publish: true })).body;
  assert(r.ok && !r.published && r.waiting, JSON.stringify(r).slice(0, 300));
  const c = sent.find((x) => x.path === "/api/v2/data_posts/create")!;
  assertEquals([c.form.post_status, c.form.post_category], ["0", "Access to Justice"], "a draft on the website, for the Team to approve");
  assertEquals(r.article.status, "waiting");
  const id = r.article.id, post = posts.find((x) => x.post_id === String(r.article.bd_post_id))!;
  // Not approved yet: still waiting, and not on the profile
  const m1 = (await call("GET", "/articles/mine", fl.token)).body.articles.find((x: Record<string, string>) => x.id === id);
  assertEquals(m1.status, "waiting");
  // Pressing Publish again while waiting does not make a second post
  sent.length = 0;
  const again = (await call("POST", "/articles/state", fl.token, { id, action: "publish" })).body;
  assert(!sent.some((x) => x.path === "/api/v2/data_posts/create"), "no second post: " + JSON.stringify(again).slice(0, 200));
  // The Team approves it in Manage Posts: the post goes live, and DELA shows it as published
  post.post_status = "1";
  const m2 = (await call("GET", "/articles/mine", fl.token)).body.articles.find((x: Record<string, string>) => x.id === id);
  assertEquals(m2.status, "published", "approved on the website");
  // A change to a published article goes back for review
  sent.length = 0;
  const ch = (await call("POST", "/articles/save", fl.token, { id, version: m2.version, title: "Reviewed first, changed", body: BODY + "\n\nA new line.", request_id: "rv2" })).body;
  assert(ch.ok && ch.waiting && !ch.published, JSON.stringify(ch).slice(0, 300));
  assertEquals(sent.map((x) => [x.path, x.form.post_status]), [["/api/v2/data_posts/update", "0"]], "the same post, as a draft again");
  assertEquals(ch.article.status, "waiting");
  // Take down while waiting, then Publish again: waiting again
  const td = (await call("POST", "/articles/state", fl.token, { id, action: "take_down" })).body;
  assertEquals([td.ok, td.article?.status], [true, "taken_down"], JSON.stringify(td).slice(0, 200));
  const pa = (await call("POST", "/articles/state", fl.token, { id, action: "publish" })).body;
  assert(pa.ok && pa.waiting, JSON.stringify(pa).slice(0, 200));
  assertEquals(post.post_status, "0", "back to the Team, not live");
  // The Team declines it (the post is removed on the website): held, and only the Team can put it back
  posts.splice(posts.indexOf(post), 1);
  const m3 = (await call("GET", "/articles/mine", fl.token)).body.articles.find((x: Record<string, string>) => x.id === id);
  assertEquals(m3.status, "held");
  assertEquals((await call("POST", "/articles/state", fl.token, { id, action: "publish" })).body.reason, "held_by_team");
});

Deno.test("step 117: a waiting article can be deleted; with review off an article goes live at once", async () => {
  const r = (await call("POST", "/articles/save", fl.token, { title: "Wait then delete", body: BODY, request_id: "rv3", publish: true })).body;
  assertEquals(r.article.status, "waiting");
  const d = (await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "delete" })).body;
  assert(d.ok, JSON.stringify(d).slice(0, 200));
  assertEquals(posts.find((x) => x.post_id === String(r.article.bd_post_id))?.post_status, "0", "hidden on the website");
  assertEquals((await call("GET", "/articles/mine", fl.token)).body.articles.some((x: Record<string, string>) => x.id === r.article.id), false);
  await pool.query("update settings set value = 'false' where key = 'articles.review'");
  sent.length = 0;
  const o = (await call("POST", "/articles/save", fl.token, { title: "No review", body: BODY, request_id: "rv4", publish: true })).body;
  assert(o.ok && o.published && !o.waiting, JSON.stringify(o).slice(0, 200));
  assertEquals(sent.find((x) => x.path === "/api/v2/data_posts/create")?.form.post_status, "1");
  assertEquals((await call("GET", "/articles/mine", fl.token)).body.review, false);
  cats = "Practice Tips, Tools";
});

Deno.test("cleanup: the switches, the article settings and the site address go back as they were", async () => {
  for (const x of savedSettings) await pool.query("update settings set value = $2 where key = $1", [x.key, JSON.stringify(x.value)]);
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  if (siteUrl !== null) await pool.query("update settings set value = $1 where key = 'site.url'", [JSON.stringify(siteUrl)]);
  await pool.end();
});
