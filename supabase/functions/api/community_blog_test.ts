// Step 155 API tests (docs/briefs/step-155-community-blog-tab.md): Community's "Articles" tab lists the Lawfecta blog
// (website post type 14), read from the website each time and never stored. The switch community_blog, the setting
// bd.blog_data_id, what is kept and what is dropped, every field of a card, the link to the article, the audiences
// read from the post's tags, the order, the topics, and what the page gets when the website fails or has no articles.
// The real handler and the local test database, with a stand-in for the website's API. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/community_blog_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

// What the stand-in website answers: its posts, a failure (500), or "nothing found" (404)
let site: "ok" | "down" | "none" = "ok";
let posts: Array<Record<string, string>> = [];
const calls: string[] = [];
const fakeFetch = (async (input: string | URL | Request) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  calls.push(url.pathname + url.search);
  if (url.hostname !== "bd.test") return new Response("{}", { status: 404 });
  if (url.pathname === "/api/v2/data_posts/get" && url.searchParams.get("property") === "data_id") {
    if (site === "down") return Response.json({ status: "error", message: "The website is busy" }, { status: 500 });
    if (site === "none") return Response.json({ status: "error", message: "data_posts not found" }, { status: 404 });
    // A website that sends more than it was asked for: every post, also the ones of another post type
    return Response.json({ status: "success", message: posts });
  }
  // The writers of the posts. 1 is Lawfecta's blog writer, an active member. 7 is a member who is not active, 8 is a
  // member the website no longer has, and for 9 the website fails.
  const who = url.pathname.match(/^\/api\/v2\/user\/get\/([0-9]+)$/);
  if (who) {
    if (who[1] === "8") return Response.json({ status: "error", message: "user not found" }, { status: 404 });
    if (who[1] === "9") return Response.json({ status: "error", message: "The website is busy" }, { status: 500 });
    return Response.json({ status: "success", message: [{ user_id: who[1], active: who[1] === "7" ? "3" : "2" }] });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const storage: Storage = {
  signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.reject(new Error("missing")), remove: () => Promise.resolve(), put: () => Promise.resolve(),
};
const deps: Deps = { rpc, env: (k) => ({ BD_API_KEY: "bd-test-key", DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };
type M = { token: string; id: string; bd: number };
async function get(path: string, m: M) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method: "GET", headers: { origin: "https://lawfecta.com", "x-dela-session": m.token } }), deps);
  return await res.json() as Record<string, any>;
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const blogCalls = () => calls.filter((c) => c.includes("/data_posts/get")).length;

const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
const POSTS = await numberBlock(); // and its own post numbers on the stand-in website: POSTS + n
async function member(n: number, plan: string): Promise<M> {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name) values ($1, $2) returning id", [bd, "Blog " + n])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
// A day n days from today, as the website writes it (20261231)
// "Today" is the day in Lawfecta's time zone (setting quota.timezone), as the server reads it
const ZONE = "America/Los_Angeles";
const dayOf = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + n * 864e5));
const day = (n: number) => dayOf(n).replaceAll("-", "");
const SW = ["community", "master_pages", "community_blog"];
const SET = ["site.url", "bd.blog_data_id", "community.blog_path", "bd.articles_data_id"];
let was: Array<{ key: string; state: string }> = [], settingsWas: Array<{ key: string; value: unknown }> = [];
let att: M, fl: M;
const pid = (n: number) => String(POSTS + n);
// A blog article (post type 14) and a member's community article (post type 15), as the website sends them
const B = (n: number, o: Record<string, string>) => ({ post_id: pid(n), data_id: "14", user_id: "1", post_status: "1", post_content: "<p>Words.</p>", post_category: "", post_tags: "", post_filename: "blog/article-" + n, ...o });
const byId = (r: Record<string, any>, n: number) => (r.articles as Array<Record<string, any>>).find((a) => a.post_id === pid(n));

Deno.test("setup", async () => {
  was = (await pool.query("select key, state from feature_switches where key = any($1)", [SW])).rows;
  settingsWas = (await pool.query("select key, value from settings where key = any($1)", [SET])).rows;
  await pool.query("update feature_switches set state = 'everyone' where key = any($1)", [SW]);
  await pool.query("update settings set value = '\"https://bd.test\"' where key = 'site.url'");
  await pool.query("update settings set value = '14' where key = 'bd.blog_data_id'");
  await pool.query("update settings set value = '15' where key = 'bd.articles_data_id'");
  await pool.query("update settings set value = '\"blog\"' where key = 'community.blog_path'");
  att = await member(1, "att_free"); fl = await member(2, "fl_free");
  posts = [
    B(1, { post_title: "Hiring a freelance paralegal &amp; what to ask", post_filename: "blog/hiring-a-freelance-paralegal", post_tags: "AudienceAttorneys, legal tech", post_category: "Hiring", post_live_date: "20261201090000",
      post_image: "/uploads/news-pictures/b1.webp", post_content: "<p>First line.</p><p>Second <b>bold</b> line.</p><script>steal()</script><style>p{color:red}</style>" }),
    // The address without the folder, and it starts with the folder's letters: it still gets the folder in front
    B(2, { post_title: "Blogging for freelancers", post_filename: "blogging-for-freelancers", post_tags: "AudienceFreelancers,AudienceAgencies,AudienceFreelancers", post_category: "Growth", post_live_date: "2026-12-10T09:00:00-08:00",
      post_image: "https://bd.test/uploads/news-pictures/b2.png" }),
    B(3, { post_title: "News for everyone", post_filename: "/blog/news-for-everyone", post_tags: "legal tech, legal AI", post_category: "Hiring", post_live_date: "20261120090000", post_image: "https://evil.example/x.png" }),
    B(4, { post_title: "An address that climbs out", post_filename: "../x", post_tags: "audience attorneys", post_category: "", post_live_date: "20261115090000", post_image: "/uploads/../secret.png" }),
    B(5, { post_title: "An address that is a script", post_filename: "javascript:alert(1)", post_category: "Automation", post_live_date: "20261114090000", post_image: "javascript:alert(1)" }),
    B(6, { post_title: "An address with spaces", post_filename: "my article", post_live_date: "20261113090000", post_image: "/uploads/my picture.png" }),
    B(7, { post_title: "No address at all", post_filename: "", post_live_date: "20261112090000" }),
    B(8, { post_title: "<b>Bold</b> <img src=x onerror=alert(1)>title &lt;script&gt;alert(1)&lt;/script&gt;", post_filename: "blog/markup", post_live_date: "20261111090000", post_category: "<i>Growth</i>",
      post_content: "<p>" + "Long text. ".repeat(80) + "</p>" }),
    // The same day as article 8: the higher post number comes first
    B(9, { post_title: "Same day, later post", post_filename: "blog/same-day", post_live_date: "20261111120000" }),
    B(10, { post_title: "A draft", post_status: "0", post_live_date: "20261125090000", post_category: "Drafts" }),
    B(11, { post_title: "Out next week", post_live_date: day(7) + "090000", post_category: "Later" }),
    B(12, { post_title: "<p> </p>", post_live_date: "20261126090000", post_category: "Untitled" }),
    // A member's community article: another post type, never part of the blog
    { post_id: pid(13), data_id: "15", user_id: String(BD + 2), post_status: "1", post_title: "A member's community article", post_content: "<p>Mine.</p>", post_category: "Member Topic", post_tags: "AudienceAttorneys", post_filename: "community-articles/mine", post_live_date: "20261205090000" },
    B(14, { post_title: "Out today", post_filename: "blog/out-today", post_live_date: day(0) + "000000", post_tags: "AudienceAgencies" }),
    // Fix (check of 2026-12-30): old articles still published on the website whose writer is not an active member.
    // The website's own blog does not list them, and neither does this list.
    B(15, { post_title: "Sample Blog Article 1", user_id: "7", post_filename: "blog/sample-blog-article-1", post_category: "Category 1", post_live_date: "20200322090000" }),
    B(16, { post_title: "What is Mediation?", user_id: "8", post_filename: "blog/what-is-mediation", post_category: "Category 1", post_live_date: "20220210090000" }),
    B(17, { post_title: "No writer on the row", user_id: "", post_filename: "blog/no-writer", post_category: "Category 2", post_live_date: "20220211090000" }),
  ];
});

Deno.test("Closed: the switch off, the post type set to 0, or Community off, and the website is never asked", async () => {
  calls.length = 0;
  await pool.query("update feature_switches set state = 'off' where key = 'community_blog'");
  for (const who of [att, fl]) {
    const r = await get("/master/site-blog", who);
    assertEquals([r.ok, r.reason, "articles" in r], [false, "not_open", false], "the switch off: " + JSON.stringify(r));
  }
  await pool.query("update feature_switches set state = 'everyone' where key = 'community_blog'");
  await pool.query("update settings set value = '0' where key = 'bd.blog_data_id'");
  assertEquals((await get("/master/site-blog", att)).reason, "not_open", "the post type set to 0 closes the list");
  await pool.query("update settings set value = '\"nonsense\"' where key = 'bd.blog_data_id'");
  assertEquals((await get("/master/site-blog", att)).reason, "not_open", "a post type that is not a number closes the list");
  await pool.query("update settings set value = '14' where key = 'bd.blog_data_id'");
  await pool.query("update feature_switches set state = 'off' where key = 'community'");
  assertEquals((await get("/master/site-blog", fl)).reason, "not_open", "Community closed: no blog");
  await pool.query("update feature_switches set state = 'everyone' where key = 'community'");
  assertEquals(blogCalls(), 0, "the website was not asked once: " + calls.join(" "));
  // Without a sign-in nobody reads it
  const res = await handle(new Request("http://localhost/functions/v1/api/master/site-blog", { method: "GET", headers: { origin: "https://lawfecta.com" } }), deps);
  assert(res.status === 401 || res.status === 403, "no session: " + res.status);
  await res.body?.cancel();
  assertEquals(blogCalls(), 0);
});

Deno.test("The list: published blog articles only, newest first, each field of a card, for both sides, read each time and never stored", async () => {
  calls.length = 0;
  const kept = await one("select (select count(*) from bd_posts)::int posts, (select count(*) from jobs)::int jobs");
  const r = await get("/master/site-blog", att);
  assertEquals([r.ok, r.website_ok, r.blog_url], [true, true, "https://bd.test/blog"], JSON.stringify(r).slice(0, 300));
  assertEquals(r.articles.map((a: Record<string, any>) => a.post_id), [14, 2, 1, 3, 4, 5, 6, 7, 9, 8].map(pid), "newest first, the higher post number first on the same day; a draft, one dated next week, one with no title and a member's article are not listed");
  assertEquals(r.total, 10);
  assert(!JSON.stringify(r).includes("community article") && !r.topics.includes("Member Topic"), "a row of post type 15 never comes through, even when the website sends it");
  assert(![15, 16, 17].some((n) => byId(r, n)) && !r.topics.some((t: string) => t.startsWith("Category")), "an article whose writer is not active, is gone from the website or is not named is not listed, and its topic is not offered");
  assertEquals(calls.filter((c) => c.startsWith("/api/v2/user/get/")).sort(), ["/api/v2/user/get/1", "/api/v2/user/get/7", "/api/v2/user/get/8"], "each writer is asked for once");
  assertEquals(r.topics, ["Automation", "Growth", "Hiring"], "the topics of the listed articles, each once, A to Z; none from a dropped article");
  assertEquals(Object.keys(r.articles[0]).sort(), ["audiences", "image_url", "link", "post_id", "posted", "text", "title", "topic"], "a card gets these fields and no other");
  assertEquals(byId(r, 1), { post_id: pid(1), title: "Hiring a freelance paralegal & what to ask", text: "First line. Second bold line.", topic: "Hiring", posted: "2026-12-01",
    image_url: "https://bd.test/uploads/news-pictures/b1.webp", link: "https://bd.test/blog/hiring-a-freelance-paralegal", audiences: ["attorneys"] }, "every field, from an address that has the folder");
  assertEquals(byId(r, 2), { post_id: pid(2), title: "Blogging for freelancers", text: "Words.", topic: "Growth", posted: "2026-12-10",
    image_url: "https://bd.test/uploads/news-pictures/b2.png", link: "https://bd.test/blog/blogging-for-freelancers", audiences: ["freelancers", "agencies"] }, "an address without the folder gets it; two audiences on one article, each once");
  const a3 = byId(r, 3)!;
  assertEquals([a3.link, a3.audiences, a3.image_url], ["https://bd.test/blog/news-for-everyone", [], ""], "a leading slash is fine; no audience keyword means no audience; a picture from another site is dropped");
  assertEquals(byId(r, 4)!.audiences, ["attorneys"], "the keyword is read whatever its capitals and spaces");
  assertEquals(byId(r, 14)!.posted, dayOf(0), "an article dated today, in Lawfecta's time zone, is out");
  // An address that cannot be trusted opens the blog itself
  for (const n of [4, 5, 6, 7]) assertEquals(byId(r, n)!.link, "https://bd.test/blog", "the blog's own address for: " + byId(r, n)!.title);
  for (const n of [4, 5, 6]) assertEquals(byId(r, n)!.image_url, "", "a picture is kept only as a plain path on the website: " + byId(r, n)!.title);
  for (const a of r.articles) assert(/^https:\/\/bd\.test\/blog(\/[A-Za-z0-9._\/-]+)?$/.test(a.link) && !a.link.includes(".."), "every link stays on the website's blog: " + a.link);
  // Markup comes out as words
  const a8 = byId(r, 8)!;
  assertEquals([a8.title, a8.topic], ["Bold title <script>alert(1)</script>", "Growth"], "tags are taken out of the title and the topic; what was written as text stays text");
  assert(a8.text.length === 400 && a8.text.startsWith("Long text. Long text.") && !a8.text.includes("<"), "only a short opening of the article is sent: " + a8.text.length);
  assert(!/steal|color:red|<p>|<b>/.test(JSON.stringify(r)), "no script, style or tag of an article reaches the page");
  // The freelancer gets the same list
  const f = await get("/master/site-blog", fl);
  assertEquals([f.ok, f.total, f.articles.map((a: Record<string, any>) => a.post_id)], [true, 10, r.articles.map((a: Record<string, any>) => a.post_id)], "the same articles for a freelancer");
  // Read from the website each time, post type 14, and nothing is kept
  assertEquals(blogCalls(), 2, "one question to the website for each visit: " + calls.join(" "));
  assert(calls.filter((c) => c.includes("/data_posts/get")).every((c) => c.startsWith("/api/v2/data_posts/get?property=data_id&property_value=14")), "the blog's post type is asked for: " + calls[0]);
  assertEquals(await one("select (select count(*) from bd_posts)::int posts, (select count(*) from jobs)::int jobs"), kept, "no copy is stored and no job is queued");
});

Deno.test("The settings decide the post type and the folder of the link", async () => {
  await pool.query("update settings set value = '\"articles\"' where key = 'community.blog_path'");
  const r = await get("/master/site-blog", att);
  assertEquals([r.blog_url, byId(r, 2)!.link, byId(r, 1)!.link, byId(r, 7)!.link], ["https://bd.test/articles", "https://bd.test/articles/blogging-for-freelancers", "https://bd.test/articles/blog/hiring-a-freelance-paralegal", "https://bd.test/articles"]);
  await pool.query("update settings set value = '\"blog\"' where key = 'community.blog_path'");
  // Fix (AI review 169): the post type of the members' community articles is never shown as the blog. Their contact
  // details are not taken out here, so the list closes and the website is not asked.
  calls.length = 0;
  await pool.query("update settings set value = '15' where key = 'bd.blog_data_id'");
  const other = await get("/master/site-blog", att);
  assertEquals([other.ok, other.reason, "articles" in other, calls.length], [false, "not_open", false, 0], "the community article post type closes the list: " + JSON.stringify(other));
  // Another post type that is not the members' one: its rows and only its rows
  await pool.query("update settings set value = '16' where key = 'bd.blog_data_id'");
  const keep16 = posts; posts = [...posts, { ...B(20, { post_title: "Of post type 16" }), data_id: "16" }];
  const p16 = await get("/master/site-blog", att);
  assertEquals([p16.articles.map((a: Record<string, any>) => a.title), calls.some((c) => c.includes("property_value=16"))], [["Of post type 16"], true]);
  posts = keep16;
  await pool.query("update settings set value = '14' where key = 'bd.blog_data_id'");
});

Deno.test("The website fails: the page is told so and gets the blog's address. The website has no articles: an empty list", async () => {
  site = "down";
  const down = await get("/master/site-blog", att);
  assertEquals(down, { ok: true, website_ok: false, total: 0, articles: [], topics: [], blog_url: "https://bd.test/blog" }, "a website that fails is not an error of the page");
  site = "none";
  const none = await get("/master/site-blog", att);
  assertEquals(none, { ok: true, website_ok: true, total: 0, articles: [], topics: [], blog_url: "https://bd.test/blog" }, "the website's \"nothing found\" is an empty blog");
  site = "ok";
  const keep = posts; posts = [];
  assertEquals([(await get("/master/site-blog", fl)).total, (await get("/master/site-blog", fl)).website_ok], [0, true], "an empty list from the website too");
  posts = keep;
  assertEquals((await get("/master/site-blog", att)).total, 10, "and the next visit reads the website again");
  // The marks the website's editor leaves in a title and a text are read as letters; an unknown one stays as it is
  posts = [B(1, { post_title: "It&rsquo;s &ldquo;here&rdquo; &mdash; now&hellip;", post_content: "<p>Don&#8217;t &#x201C;wait&#x201D; &bogus; &#60;b&#62;</p>", post_category: "Tips &ndash; tricks" })];
  const marks = byId(await get("/master/site-blog", att), 1)!;
  assertEquals([marks.title, marks.text, marks.topic], ["It's \u201Chere\u201D \u2014 now...", "Don\u2019t \u201Cwait\u201D &bogus; &#60;b&#62;", "Tips \u2013 tricks"], "curly quotes, dashes and numbered marks are letters; angle brackets are never made from a number");
  // An article dated tomorrow in Lawfecta's time zone is not out, whatever the day is elsewhere
  posts = [B(1, { post_title: "Tomorrow", post_live_date: day(1) + "090000" })];
  assertEquals((await get("/master/site-blog", att)).total, 0, "an article dated tomorrow is not listed");
  // A picture address that starts with two slashes would name another website: it is dropped
  // Fix (check of 2026-12-30): the day on the card is the website's "Start/Publish" day, not the day the article was
  // written. An article written today and scheduled for next week is not out, whatever its status says.
  posts = [B(1, { post_title: "Written a day before it went out", post_live_date: "20261002170900", post_start_date: "20261003170900" }),
    B(2, { post_title: "Written today, scheduled for next week", post_live_date: day(0) + "090000", post_start_date: day(7) + "090000" })];
  const sched = await get("/master/site-blog", att);
  assertEquals([sched.total, byId(sched, 1)!.posted], [1, "2026-10-03"], "the Start/Publish day is shown, and a scheduled article is not listed: " + JSON.stringify(sched.articles));
  // Scheduled for the last second of today: not out yet. Out since the first second of today: listed.
  posts = [B(1, { post_title: "Later today", post_start_date: day(0) + "235959" }), B(2, { post_title: "Since midnight", post_start_date: day(0) + "000000" })];
  assertEquals((await get("/master/site-blog", att)).articles.map((a: Record<string, any>) => a.title), ["Since midnight"], "an article scheduled for later today waits for its hour");
  // Thirteen writers with one old article each, sent ahead of the blog writer's two: the blog writer is still asked for
  posts = [...Array.from({ length: 13 }, (_, i) => B(30 + i, { post_title: "Old " + i, user_id: String(100 + i), post_live_date: "20200101090000" })).map((x, i) => ({ ...x, user_id: i < 13 ? "8" + String(10 + i) : x.user_id })),
    B(1, { post_title: "Blog one" }), B(2, { post_title: "Blog two" })];
  calls.length = 0;
  const many = await get("/master/site-blog", att);
  assert(many.articles.some((a: Record<string, any>) => a.title === "Blog one") && many.articles.some((a: Record<string, any>) => a.title === "Blog two"), "the writer with the most articles is among those asked for: " + many.total);
  assert(calls.filter((c) => c.startsWith("/api/v2/user/get/")).length <= 12, "no more than twelve writers are asked for in one visit");
  calls.length = 0;
  await get("/master/site-blog", att);
  assertEquals(calls.filter((c) => c.startsWith("/api/v2/user/get/")).length <= 1, true, "the next visit within ten minutes does not ask for the same writers again: " + calls.join(" "));
  // The website fails while it is asked about a writer: the list is not shown short, the page is told the website failed
  posts = [B(1, { post_title: "By the blog writer" }), B(2, { post_title: "By a writer the website fails for", user_id: "9" })];
  assertEquals(await get("/master/site-blog", att), { ok: true, website_ok: false, total: 0, articles: [], topics: [], blog_url: "https://bd.test/blog" }, "a failed question about a writer is a website that did not answer");
  posts = [B(1, { post_title: "Two slashes", post_image: "//evil.example/x.png" })];
  assertEquals(byId(await get("/master/site-blog", att), 1)!.image_url, "", "a picture address with two slashes in a row is not shown");
  posts = keep;
});

Deno.test("teardown", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $1 where key = $2", [w.state, w.key]);
  for (const s of settingsWas) await pool.query("update settings set value = $1 where key = $2", [JSON.stringify(s.value), s.key]);
  await pool.end();
});
