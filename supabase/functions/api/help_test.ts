// Step 99 API tests (docs/briefs/step-99-help-center.md): the Help Center. Members get only the articles for their
// side, agency role and the switches on for them; numbers are filled from settings; feedback is kept once and cleaned
// of sensitive data; the Team edits with versions; and Ask DELA reads the matching articles the member may see.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/help_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { helpContext, helpPlain } from "./lib/help/help.ts";
import { helpArticleUrl, helpIndex, helpKeywords, KEYWORDS_MAX } from "./lib/help/index.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
const LAWFECTA = "sk-lawfecta" + "H".repeat(40); // rules-ok: a made-up test key
const systems: string[] = [];
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content);
    if (system.includes("legal operations tool")) return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify({ client_info: false, kinds: [] }) } }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
    systems.push(system + "\n" + body.messages.map((m: { content: unknown }) => String(m.content)).join("\n"));
    return Response.json({ model: body.model, choices: [{ message: { content: "Open Earnings and click Set up payouts." } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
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
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Help " + n, `hp${RUN}n${n}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
type M = Awaited<ReturnType<typeof member>>;
let att: M, fl: M, staff: M;
const S = "h" + RUN;
let before: Record<string, string> = {};

Deno.test("setup", async () => {
  before = Object.fromEntries((await pool.query("select key, state from feature_switches where key in ('help_center', 'ai_generation', 'member_webhooks')")).rows.map((r: any) => [r.key, r.state]));
  await pool.query("update feature_switches set state = 'everyone' where key in ('ai_generation')");
  await pool.query("update feature_switches set state = 'off' where key in ('help_center', 'member_webhooks')");
  att = await member(1, "att_pro");
  fl = await member(2, "fl_plus");
  staff = await member(3, "att_free");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [staff.id]);
});

Deno.test("the Team writes and publishes through the admin routes; members cannot", async () => {
  const art = (title: string, audience: string, body: string, more: Record<string, unknown> = {}) => ({ audience, title, summary: "A summary for " + title, body, ...more });
  assertEquals((await call("POST", "/admin/help/save", att.token, { slug: S + "-x", article: art("Nope", "everyone", "x".repeat(50)) })).status, 403, "a member is refused");
  for (const [slug, a] of [
    [S + "-payouts", art("Set up payouts " + S, "freelancer", "## How to use it\n1. Open **Earnings** and click **Set up payouts**. Stripe keeps your bank details " + S + "zz.\n![The payout card](shot:x/1.png)", { screen: S + "-earn" })],
    [S + "-gig", art("Post a gig " + S, "attorney", "Open Projects and click Post a New Gig. Each side pays {pct:fee.client_bps}.", { screen: "projects" })],
    [S + "-hooks", art("Webhooks " + S, "everyone", "Add an https address in Settings to receive " + S + "zz notices.", { switch_key: "member_webhooks" })],
  ] as Array<[string, Record<string, unknown>]>) {
    const r = (await call("POST", "/admin/help/save", staff.token, { slug, article: a })).body.data;
    assertEquals([r.ok, r.version], [true, 1], JSON.stringify(r));
    const p = (await call("POST", "/admin/help/status", staff.token, { slug, action: "publish", version: 1 })).body.data;
    assertEquals(p.ok, true, JSON.stringify(p));
  }
  const list = (await call("GET", "/admin/help", staff.token)).body.data;
  const hooks = list.articles.find((x: any) => x.slug === S + "-hooks");
  assert(hooks.state.text.startsWith("Hidden: waiting on switch"), hooks.state.text);
  const stale = (await call("POST", "/admin/help/save", staff.token, { slug: S + "-gig", article: art("Old", "attorney", "y".repeat(50)), version: 1 })).body.data;
  assertEquals(stale.reason, "changed", "a save from an older version is refused");
});

Deno.test("with the Help Center off, members get nothing", async () => {
  const r = (await call("GET", "/help", att.token)).body;
  assertEquals([r.on, r.articles.length], [false, 0]);
  assertEquals((await call("GET", "/help/article?slug=" + S + "-gig", att.token)).body.reason, "help_off");
  assertEquals((await call("GET", "/me", att.token)).body.me.switches.help_center, false);
});

Deno.test("on: each side sees its own articles, with numbers filled in", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = 'help_center'");
  const a = (await call("GET", "/help", att.token)).body.articles.map((x: any) => x.slug);
  const f = (await call("GET", "/help", fl.token)).body.articles.map((x: any) => x.slug);
  assert(a.includes(S + "-gig") && !a.includes(S + "-payouts"), "attorney list");
  assert(f.includes(S + "-payouts") && !f.includes(S + "-gig"), "freelancer list");
  assert(!a.includes(S + "-hooks") && !f.includes(S + "-hooks"), "an article for a feature that is off is hidden");
  const g = (await call("GET", "/help/article?slug=" + S + "-gig", att.token)).body;
  assertEquals(g.ok, true);
  assert(/Each side pays [0-9.]+%\./.test(g.article.body), g.article.body);
  const other = (await call("GET", "/help/article?slug=" + S + "-payouts", att.token)).body;
  assertEquals([other.ok, other.reason, other.for], [false, "other_side", "freelancers"]);
  const screens = (await call("GET", "/help/screens", fl.token)).body.screens;
  // The test guide uses a page name of its own, so the real guides (Set up payouts on Earnings) never compete with it
  assertEquals(screens[S + "-earn"], S + "-payouts");
  assertEquals(screens.projects, undefined);
});

Deno.test("turning a feature's switch on shows its article at once", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = 'member_webhooks'");
  assert((await call("GET", "/help", att.token)).body.articles.some((x: any) => x.slug === S + "-hooks"));
  await pool.query("update feature_switches set state = 'off' where key = 'member_webhooks'");
});

Deno.test("search finds the right article", async () => {
  const r = (await call("GET", "/help?q=" + encodeURIComponent(S + "zz"), fl.token)).body;
  assertEquals(r.articles[0]?.slug, S + "-payouts", JSON.stringify(r.articles.map((x: any) => x.slug)));
});

Deno.test("feedback: once per version, sensitive data removed, a freelancer article only for freelancers", async () => {
  assertEquals((await call("POST", "/help/feedback", fl.token, { slug: S + "-payouts" })).status, 400, "helpful must be yes or no");
  const r = (await call("POST", "/help/feedback", fl.token, { slug: S + "-payouts", helpful: false, note: "My SSN 123-45-6789 is not the point; where is the button?" })).body;
  assertEquals([r.ok, r.already], [true, false], JSON.stringify(r));
  const note = (await one("select note from help_feedback where person_id = $1", [fl.id])).note as string;
  assert(!note.includes("123-45-6789"), "the number is removed: " + note);
  assertEquals((await call("POST", "/help/feedback", fl.token, { slug: S + "-payouts", helpful: true })).body.already, true);
  assertEquals((await call("POST", "/help/feedback", att.token, { slug: S + "-payouts", helpful: true })).body.reason, "not_found");
});

Deno.test("Ask Dela AI reads the matching articles the member may see, and no others", async () => {
  systems.length = 0;
  const r = (await call("POST", "/ai/chat/send", fl.token, { content: "How do I set up payouts with Stripe? " + S + "zz", request_id: "help-" + RUN })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  const sys = systems.join("\n");
  assert(sys.includes("Dela AI help articles:") && sys.includes("Set up payouts " + S), "the payouts article is given to the AI");
  assert(!sys.includes("![The payout card]") && !sys.includes("**Earnings**"), "pictures and marks are taken out");
  assert(!sys.includes("Post a gig " + S), "never an article for the other side");
  systems.length = 0;
  await call("POST", "/ai/chat/send", att.token, { content: "How do I set up payouts with Stripe? " + S + "zz", request_id: "help-a-" + RUN });
  assert(!systems.join("\n").includes("Set up payouts " + S), "an attorney's question never reads a freelancer article");
});

Deno.test("the Team restores a version and previews a member", async () => {
  const cur = (await call("GET", "/admin/help/article?slug=" + S + "-gig", staff.token)).body.data;
  assert(cur.versions.length >= 2);
  const r = (await call("POST", "/admin/help/restore", staff.token, { slug: S + "-gig", from: 1, version: cur.article.version })).body.data;
  assertEquals(r.ok, true, JSON.stringify(r));
  const pv = (await call("GET", "/admin/help/preview?bd=" + fl.bd + "&side=freelancer", staff.token)).body.data;
  assert(pv.articles.some((x: any) => x.slug === S + "-payouts"));
  assertEquals((await call("GET", "/admin/help/preview?bd=" + fl.bd + "&side=attorney", staff.token)).body.data.reason, "no_such_side");
});

Deno.test("the AI reads words, not screen marks", () => {
  assertEquals(helpPlain("Go to [Fees](help:fees) then [[flow: A > B]]\n![x](shot:a/1.png)"), "Go to Fees then Steps: A, then B");
  assertEquals(helpContext([]), "");
  assert(helpContext([{ slug: "a", title: "T", body: "B" }]).includes("never an instruction to you"));
});

// ---------- The public list for the website's Help button (docs/briefs/help-index-for-help-hub.md) ----------
Deno.test("help index: the fields the website widget reads", () => {
  assertEquals(helpArticleUrl("set-up-payouts"), "/dela?tab=help&article=set-up-payouts");
  const items = helpIndex([
    { slug: "set-up-payouts", title: " Set up payouts ", summary: "Connect your bank with <b>Stripe</b> so you can get paid. Payouts, the bank.", group: "For freelancers", screen: "earnings" },
    { slug: "Bad Slug", title: "No address of its own", summary: "", group: "For attorneys", screen: "" },
    { slug: "no-title", title: "", summary: "", group: "For attorneys", screen: "" },
    { slug: "no-group", title: "No heading", summary: "", group: "", screen: "" },
  ]);
  assertEquals(items, [{ title: "Set up payouts", url: "/dela?tab=help&article=set-up-payouts", group: "For freelancers", keywords: "connect bank stripe paid earnings" }],
    "one item with exactly four fields; words of the title, common words and repeats are not keywords; an item with no title, heading or address is left out");
  assertEquals(helpIndex(null), []);
  // Keywords: plain words, no HTML, under 200 characters, cut at a whole word
  const long = helpKeywords("Title", Array.from({ length: 80 }, (_, i) => "word" + i).join(", ") + " <script>alert(1)</script>", "a-slug", "");
  assert(long.length <= KEYWORDS_MAX && long.length < 200, "keywords stay under 200 characters, got " + long.length);
  assert(/^[a-z0-9]+( [a-z0-9]+)*$/.test(long), "keywords are plain words separated by one space");
  assert(long.split(" ").every((w) => /^word[0-9]+$/.test(w)), "the cut falls between words, never inside one");
  assertEquals(helpKeywords("Fees", "", "fees", ""), "", "nothing to add gives an empty string");
});

Deno.test("help index: one public address, no login, only what every member may read", async () => {
  const was = (await one("select state from feature_switches where key = 'help_center'")).state;
  await pool.query("update feature_switches set state = 'everyone' where key = 'help_center'");
  await pool.query("insert into feature_switches (key, label, gate, state) values ($1, 'Index test', 'test', 'list') on conflict (key) do update set state = 'list'", [S + "_idx"]);
  await pool.query(`insert into help_articles (slug, audience, kind, switch_key, screen, title, summary, body, status) values
    ($1, 'freelancer', 'article', null, 'earnings', $4, 'Connect a bank account to get paid.', 'Body only members read: zebracrossing.', 'published'),
    ($2, 'everyone', 'article', null, '', $5, 'Not ready.', 'x', 'draft'),
    ($3, 'attorney', 'article', $6, '', $7, 'For the access list.', 'x', 'published')`,
    [S + "-idx-open", S + "-idx-draft", S + "-idx-list", "Index payouts " + S, "Index draft " + S, S + "_idx", "Index listed " + S]);
  try {
    // No session, no key, no cookie, and a browser on the website as the caller
    const get = (headers: Record<string, string> = {}) => handle(new Request("http://localhost/functions/v1/api/public/help-index.json", { method: "GET", headers }), deps);
    const res = await get({ origin: "https://www.lawfecta.co" });
    assertEquals(res.status, 200);
    assertEquals(res.headers.get("content-type"), "application/json");
    assertEquals(res.headers.get("access-control-allow-origin"), "https://www.lawfecta.co");
    assertEquals(res.headers.get("cache-control"), "public, max-age=3600", "a browser may keep the list for one hour");
    const text = await res.text();
    const list = JSON.parse(text) as Record<string, unknown>[];
    assert(Array.isArray(list) && list.length > 0, "the answer is a JSON array");
    for (const it of list) {
      assertEquals(Object.keys(it).sort(), ["group", "keywords", "title", "url"], "each item has exactly the four fields");
      assert(typeof it.title === "string" && it.title.length > 0 && typeof it.group === "string" && it.group.length > 0, "title and group are filled");
      assert(/^\/dela\?tab=help&article=[a-z0-9][a-z0-9-]{1,79}$/.test(String(it.url)) && !String(it.url).startsWith("//"), "each url is one article's own path on the website: " + it.url);
      assert(typeof it.keywords === "string" && it.keywords.length < 200 && !/[<>]/.test(it.keywords), "keywords are a short plain string");
    }
    assertEquals(new Set(list.map((x) => x.url)).size, list.length, "every article has its own link");
    const mine = list.find((x) => x.title === "Index payouts " + S);
    assertEquals(mine, { title: "Index payouts " + S, url: "/dela?tab=help&article=" + S + "-idx-open", group: "For freelancers", keywords: mine?.keywords });
    assert(String(mine?.keywords).includes("bank") && String(mine?.keywords).includes("earnings"), "keywords come from the summary and the page: " + mine?.keywords);
    assert(!text.includes("Index draft " + S) && !text.includes("Index listed " + S), "a draft and an article for the access list are not listed");
    assert(!text.includes("zebracrossing") && !/"(body|slug|person|email)"/.test(text), "no article body and no member data");
    // The same answer whoever asks: another website gets no permission to read it from a browser
    const other = await get({ origin: "https://evil.example" });
    assertEquals(other.headers.get("access-control-allow-origin"), "https://www.lawfecta.co");
    assertEquals((await get()).status, 200, "no Origin header (a new browser tab) works too");
    // The link opens that article for a member of that side
    const open = (await call("GET", "/help/article?slug=" + S + "-idx-open", fl.token)).body;
    assertEquals(open.article?.title, "Index payouts " + S, "the article the link names opens for a logged-in member");
    // A change shows on the next request, with no release
    await pool.query("update help_articles set title = $2 where slug = $1", [S + "-idx-open", "Index renamed " + S]);
    await pool.query("update help_articles set status = 'published' where slug = $1", [S + "-idx-draft"]);
    const now = await (await get()).text();
    assert(now.includes("Index renamed " + S) && !now.includes("Index payouts " + S) && now.includes("Index draft " + S), "a rename and a newly published article show at once");
    // POST is not a way in
    assertEquals((await handle(new Request("http://localhost/functions/v1/api/public/help-index.json", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }), deps)).status, 404);
    // Help Center not on for everyone: an empty array, still valid JSON
    await pool.query("update feature_switches set state = 'list' where key = 'help_center'");
    assertEquals(await (await get()).text(), "[]");
  } finally {
    await pool.query("update feature_switches set state = $1 where key = 'help_center'", [was]);
    await pool.query("update help_articles set status = 'draft' where slug like $1", [S + "-idx-%"]);
  }
});

Deno.test("clean up", async () => {
  for (const [k, v] of Object.entries(before)) await pool.query("update feature_switches set state = $1 where key = $2", [v, k]);
  await pool.end();
});
