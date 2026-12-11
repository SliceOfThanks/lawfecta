// Step 113 (docs/briefs/step-113-article-editor.md): community articles written in DELA and published to the website
// through its API, never in the website's member area. The real handler and the local test database, with a stand-in for
// the website. Who may write, drafts, publishing, a change, take down, publish again, delete, articles written on the
// website before, pictures (public, only an article's own), videos, the HTML the website gets (nothing a member types
// becomes code), contact details, sensitive data, a website that does not answer, two clicks, and another member's article.
//   deno test -A supabase/functions/api/articles_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { articleCheck, articleClean, articleFromHtml, articleHtml } from "./lib/articles/marks.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";

let siteDown = false;
let nextPost = 900_000_000 + (Date.now() % 1000000) * 100;
const sent: Array<{ method: string; path: string; form: Record<string, string> }> = [];
const posts: Array<Record<string, string>> = [];
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.hostname !== "bd.test") return new Response("{}", { status: 404 });
  const method = String(init.method ?? "GET");
  const form = init.body ? Object.fromEntries(new URLSearchParams(String(init.body))) : {};
  if (method !== "GET") sent.push({ method, path: url.pathname, form });
  if (siteDown) return Response.json({ status: "error", message: "down" }, { status: 503 });
  if (url.pathname === "/api/v2/data_categories/get/15") return Response.json({ status: "success", message: [{ data_id: "15", data_type: "20", data_name: "Community Article", feature_categories: "Practice Tips, Tools" }] });
  if (url.pathname === "/api/v2/data_posts/get") return Response.json({ status: "success", message: posts.filter((x) => x[url.searchParams.get("property") ?? ""] === url.searchParams.get("property_value")) });
  if (url.pathname === "/api/v2/data_posts/create") {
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
const files = new Map<string, Uint8Array>();
const storage: Storage = {
  signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: (p) => files.has(p) ? Promise.resolve(files.get(p)!) : Promise.reject(new Error("missing")), remove: () => Promise.resolve(),
  put: (p, b) => { files.set(p, b); return Promise.resolve(); },
};
const deps: Deps = { rpc, env: (k) => ({ BD_API_KEY: "bd-test-key", DELA_ORIGINS: "https://lawfecta.com", PUBLIC_API_URL: "https://api.test/functions/v1/api" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };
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
  const bd = 8_980_000 + RUN * 10 + k;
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
  assertEquals(articleCheck("![a](art:11111111-2222-3333-4444-555555555555.jpg)\n!video(https://youtu.be/dQw4w9WgXcQ)\n!video(https://x.test)"), { pictures: ["art:11111111-2222-3333-4444-555555555555.jpg"], videos: 1, badVideo: true });
  const back = articleFromHtml('<h1>Title</h1><p>One <strong>bold</strong> and <em>soft</em> word.</p><ul><li>a</li><li>b</li></ul><ol><li>x</li></ol><img src="/images/a.jpg" alt="A"><img src="https://other.test/x.png"><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe><script>bad()</script>', "https://www.lawfecta.co");
  assertEquals(back, "## Title\nOne **bold** and *soft* word.\n\n- a\n- b\n\n1. x\n\n![A](web:/images/a.jpg)\n\n!video(https://www.youtube.com/embed/dQw4w9WgXcQ)");
});

Deno.test("setup: a freelancer on Plus with an article written on the website, another on Plus, one on Free, an attorney", async () => {
  was = (await pool.query("select key, state from feature_switches where key in ('article_editor', 'profiles', 'community', 'client_details_allowed')")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('profiles', 'community')");
  await pool.query("update feature_switches set state = 'off' where key = 'article_editor'");
  siteUrl = (await one("select value from settings where key = 'site.url'"))?.value ?? null;
  await pool.query("update settings set value = '\"https://bd.test\"' where key = 'site.url'");
  fl = await member(1, "fl_plus", "Fran Lance"); other = await member(2, "fl_plus", "Otto Other"); free = await member(3, "fl_free", "Fred Free"); att = await member(4, "att_pro", "Ann Attorney");
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', $2, '{}', 100, now())", [fl.id, { first_name: "Fran", last_name: "Lance", headline: "Docketing" }]);
  posts.push({ post_id: String(60_000_000 + RUN), user_id: String(fl.bd), data_id: "15", post_status: "1", post_title: "Old article from the website", post_content: "<h2>Part one</h2><p>Written on the <b>website</b>. Call 555-123-4567.</p>", post_category: "Tools", post_live_date: "20261101120000" });
});

Deno.test("who may write: off until the switch is on, freelancers only, a plan that may write articles", async () => {
  assertEquals((await call("GET", "/articles/mine", fl.token)).body.reason, "feature_off");
  await pool.query("update feature_switches set state = 'everyone' where key = 'article_editor'");
  assertEquals((await call("GET", "/articles/mine", att.token)).status, 403, "an attorney");
  const f = (await call("POST", "/articles/save", free.token, { title: "T", body: BODY, request_id: "f1" })).body;
  assertEquals(f.reason, "articles_plan_needed", "Free may not write: " + JSON.stringify(f).slice(0, 200));
  assertEquals((await call("POST", "/articles/image", free.token, {})).body.reason, "articles_plan_needed");
  assertEquals((await call("GET", "/me", fl.token)).body.me.switches?.article_editor, true, "the browser sees the switch");
});

Deno.test("an article written on the website before is copied in once, with its formatting and without contact details", async () => {
  const r = (await call("GET", "/articles/mine", fl.token)).body;
  assert(r.ok, JSON.stringify(r).slice(0, 200));
  assertEquals(r.articles.length, 1);
  const a = r.articles[0];
  assertEquals([a.title, a.status, a.imported, a.topic], ["Old article from the website", "published", true, "Tools"]);
  assert(a.body.startsWith("## Part one\nWritten on the **website**.") && !a.body.includes("555-123-4567"), a.body);
  assertEquals(r.topics, ["Practice Tips", "Tools"], "the website's topics");
  assertEquals((await call("GET", "/articles/mine", fl.token)).body.articles.length, 1, "read again: not copied twice");
});

let artId = "", version = 0, postId = "";
Deno.test("a draft is kept in DELA only; two clicks make one article; no title is refused", async () => {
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

Deno.test("publish: a new Community Article on the website, with the HTML DELA built", async () => {
  const r = (await call("POST", "/articles/save", fl.token, { id: artId, version, title: "Keeping the calendar <b>", body: BODY, topic: "Practice Tips", request_id: "d2", publish: true })).body;
  assert(r.ok && r.published, JSON.stringify(r).slice(0, 300));
  const c = sent.find((x) => x.path === "/api/v2/data_posts/create")!;
  assertEquals([c.form.user_id, c.form.data_id, c.form.data_type, c.form.post_status, c.form.post_category], [String(fl.bd), "15", "20", "1", "Practice Tips"]);
  assertEquals(c.form.post_title, "Keeping the calendar <b>", "the title goes as words (the website shows a title as text)");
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
});

Deno.test("the profile page shows the article with its formatting, picture links and video", async () => {
  const p = (await call("GET", "/freelancers/profile?person=" + fl.id, fl.token)).body;
  const a = (p.articles ?? []).find((x: Record<string, string>) => x.title === "Keeping the calendar right");
  assert(a && a.body.includes("!video(") && a.body.includes("## Why the calendar slips"), JSON.stringify(p.articles ?? p).slice(0, 300));
  const old = (p.articles ?? []).find((x: Record<string, string>) => x.title === "Old article from the website");
  assert(old && old.body.includes("## Part one"), "the copied article shows from DELA's copy too");
});

Deno.test("pictures: PNG or JPG, public at a long address, only an article's own; too many is refused", async () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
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

Deno.test("sensitive data stops the save; client details ask first", async () => {
  const s = (await call("POST", "/articles/save", fl.token, { title: "SSN", body: "My SSN is 123-45-6789 and that is fine to share.", request_id: "s1" })).body;
  assertEquals(s.ok, false);
  assert(["sensitive_data", "looks_like_client_info"].includes(s.reason), s.reason);
  assertEquals((await one("select count(*)::int n from member_articles where person_id = $1 and title = 'SSN'", [fl.id])).n, 0, "nothing was kept");
});

Deno.test("the website does not answer: the words are kept and the member is told", async () => {
  siteDown = true;
  const r = (await call("POST", "/articles/save", fl.token, { title: "Second article", body: BODY, request_id: "w1", publish: true })).body;
  siteDown = false;
  assertEquals([r.ok, r.reason, r.article.status, r.article.website_error], [false, "website_failed", "draft", "publish_failed"]);
  const again = (await call("POST", "/articles/state", fl.token, { id: r.article.id, action: "publish" })).body;
  assert(again.ok && again.article.status === "published" && again.article.website_error === "", JSON.stringify(again).slice(0, 200));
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

Deno.test("cleanup: the switches and the site address go back as they were", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  if (siteUrl !== null) await pool.query("update settings set value = $1 where key = 'site.url'", [JSON.stringify(siteUrl)]);
  await pool.end();
});
