// Step 150 (docs/briefs/step-150-community-products.md): "Courses & Products" in Community's Learning menu, through
// the real handler and the local test database, with a stand-in for the website's API. Each side gets only its own
// post type, asking for the other side is refused, the price is the website's own text, a link stays on the website's
// own host, markup becomes plain text, an unpublished or deleted product leaves at the next read, a website that does
// not answer keeps the last list, the field names come from one setting, and the Team's routes refuse a member.
//   deno test -A supabase/functions/api/community_products_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const WORKER = "test-worker-secret-products-0123456789abcdef";
const BD = await numberBlock();
const TYPE_ATT = BD + 900, TYPE_FL = BD + 901; // made-up post type ids, this file's own
let site: "ok" | "refuse" = "ok";
let posts: Array<Record<string, unknown>> = [];
let groups: Array<Record<string, unknown>> = []; // multi-image posts, which is where the website keeps a digital product
const calls: string[] = [];
const fakeFetch = (async (input: string | URL | Request) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  calls.push(url.pathname + url.search);
  if (url.hostname !== "www.lawfecta.co") return new Response("{}", { status: 404 });
  if (site === "refuse") return Response.json({ status: "error", message: "The website is busy" }, { status: 500 });
  if (url.pathname === "/api/v2/users_portfolio_groups/get" && url.searchParams.get("property") === "data_id") {
    const g = groups.filter((x) => String(x.data_id) === url.searchParams.get("property_value"));
    return g.length ? Response.json({ status: "success", total: String(g.length), message: g }) : Response.json({ status: "error", message: "No records found" });
  }
  if (url.pathname === "/api/v2/data_posts/get" && url.searchParams.get("property") === "data_id") return Response.json({ status: "success", message: posts.filter((x) => String(x.data_id) === url.searchParams.get("property_value")) });
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ BD_API_KEY: "bd-test-key", DELA_ORIGINS: "https://lawfecta.com", DELA_WORKER_SECRET: WORKER } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
async function call(method: string, path: string, m: M, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": m.token, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() as Record<string, any> };
}
const get = async (path: string, m: M) => (await call("GET", path, m)).body;
// The cron migration is Supabase only, so the test database has no worker check of its own: this one knows this file's made-up value
const workerReady = () => pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
const worker = () => handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), deps).then((r) => r.body?.cancel());
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `prd${bd}@example.com`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const SW = ["community", "community_hub", "community_products", "community_programs", "community_market"];
const SET = ["site.url", "community.products_attorney_post_type", "community.products_freelancer_post_type", "community.products_fields", "community.products_text_chars"];
let was: Array<{ key: string; state: string }> = [], wasSet: Array<{ key: string; value: unknown }> = [];
let att: M, fl: M, fl2: M, team: M;
const setTo = (key: string, value: unknown) => pool.query("update settings set value = $2::jsonb where key = $1", [key, JSON.stringify(value)]);
const sw = (key: string, state: string) => pool.query("update feature_switches set state = $2 where key = $1", [key, state]);
const due = () => pool.query("update bd_products_state set tried_at = now() - interval '2 hours'");
const titles = (r: Record<string, any>) => (r.products ?? []).map((x: Record<string, any>) => x.title);
const P = (n: number) => String(BD + 100 + n);
const productCalls = () => calls.filter((c) => c.includes("property_value=" + TYPE_ATT) || c.includes("property_value=" + TYPE_FL)).length;

Deno.test("setup: an attorney, two freelancers, a Team member and the website's products", async () => {
  was = (await pool.query("select key, state from feature_switches where key = any($1)", [SW])).rows;
  wasSet = (await pool.query("select key, value from settings where key = any($1)", [SET])).rows;
  await pool.query("update feature_switches set state = 'everyone' where key = any($1)", [["community", "community_hub", "community_programs"]]);
  await sw("community_products", "off"); await sw("community_market", "off");
  await setTo("site.url", "https://www.lawfecta.co"); await setTo("community.products_attorney_post_type", TYPE_ATT); await setTo("community.products_freelancer_post_type", TYPE_FL);
  await pool.query("delete from bd_posts where kind in ('product_attorney', 'product_freelancer')"); await pool.query("delete from bd_products_state");
  att = await member(1, "att_pro", "Ann Attorney"); fl = await member(2, "fl_pro", "Fay Freelancer"); fl2 = await member(3, "fl_free", "Finn Freelancer"); team = await member(4, "att_pro", "Tess Team");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [team.id]);
  posts = [
    { post_id: P(1), data_id: String(TYPE_ATT), post_status: "1", user_id: "1", post_title: "Firm Intake <b>Toolkit</b>", post_caption: "", post_content: "<p>Checklists &amp; scripts for intake.</p><script>alert(1)</script><p>Second line.</p>",
      post_price: "$49.00", post_category: "Templates", post_image: "/images/intake.png", post_filename: "attorney-resources/firm-intake-toolkit", post_live_date: "20261201120000", api_key: "should-not-be-kept" },
    { post_id: P(2), data_id: String(TYPE_ATT), post_status: "1", post_title: "Delegation Masterclass", post_caption: "A short course.", post_content: "The long text.", post_price: "", post_category: "Courses",
      post_image: "https://cdn.other.example/pic.png", post_filename: "https://evil.example/attorney-resources/masterclass", post_live_date: "20261210120000" },
    { post_id: P(3), data_id: String(TYPE_ATT), post_status: "0", post_title: "Not out yet", post_price: "$5", post_filename: "attorney-resources/not-out-yet" },
    { post_id: P(4), data_id: String(TYPE_ATT), post_status: "1", post_title: "Script link", post_price: "From 10", post_filename: "javascript:alert(1)", post_image: "//other.example/x.png", post_live_date: "20261101120000" },
    { post_id: P(5), data_id: String(TYPE_FL), post_status: "1", post_title: "Paratechnologist Course", post_caption: "Learn the tools law firms use.", post_price: "$199", post_category: "Courses",
      post_filename: "freelancer-resources/paratechnologist-course", post_image: "https://www.lawfecta.co/images/para.png", post_live_date: "20261215120000" },
    { post_id: P(6), data_id: String(TYPE_FL), post_status: "1", post_title: "Proposal Templates", post_content: "x".repeat(700), post_price: "9.5", post_category: "templates", post_filename: "/freelancer-resources/proposal-templates", post_live_date: "20261201120000" },
    { post_id: P(7), data_id: "999999", post_status: "1", post_title: "Another post type", post_filename: "elsewhere" },
  ];
});

Deno.test("with the switch off nothing is read and nothing is open", async () => {
  const r = await get("/community/products", att);
  assertEquals([r.ok, r.reason], [false, "not_open"]);
  assertEquals(productCalls(), 0, "the website was not asked for products");
  // The posts job runs and still leaves the products alone
  await workerReady();
  await pool.query("select dela_job_enqueue('posts_sync', '{}'::jsonb, now(), $1, null)", ["posts_sync:test:" + BD]);
  for (let i = 0; i < 5; i++) await worker();
  assertEquals(productCalls(), 0, "the job does not ask for products while the switch is off");
  assertEquals((await one("select count(*)::int n from bd_posts where kind like 'product_%'")).n, 0);
  // The switch on without the new Community: still closed
  await sw("community_products", "everyone"); await sw("community_hub", "off");
  assertEquals((await get("/community/products", att)).reason, "not_open", "it works only inside the new Community");
  await sw("community_hub", "everyone");
});

Deno.test("an attorney sees only the attorney products, as the website gives them", async () => {
  const r = await get("/community/products", att);
  assertEquals(r.ok, true, JSON.stringify(r));
  assertEquals([r.audience, r.team, r.total, r.site_host], ["attorney", false, 3, "www.lawfecta.co"]);
  assertEquals(titles(r), ["Delegation Masterclass", "Firm Intake Toolkit", "Script link"], "published only, newest first, nothing of the freelancer post type or of another post type");
  const kit = r.products[1], mc = r.products[0], bad = r.products[2];
  assertEquals(kit.price, "$49.00", "the price is the website's own text");
  assertEquals(kit.text, "Checklists & scripts for intake. Second line.", "markup and the script are gone; plain text is left");
  assertEquals([kit.url, kit.image_url, kit.category], ["https://www.lawfecta.co/attorney-resources/firm-intake-toolkit", "https://www.lawfecta.co/images/intake.png", "Templates"]);
  assertEquals([mc.price, mc.text], ["", "A short course."], "no price field, no price; the caption comes before the long text");
  assertEquals([mc.url, mc.image_url], [null, null], "a link or a picture on another site is not kept");
  assertEquals([bad.url, bad.image_url, bad.price], [null, null, "From 10"], "a script link and a two-slash address are not kept; a price in words is copied as it is");
  assert(!JSON.stringify(r).includes("should-not-be-kept") && !("raw" in kit) && !("fields" in kit), "what the website sent is not in a member's answer");
  assertEquals(r.categories, ["Courses", "Templates"]);
  assert(r.fetched_at && r.website_ok === true);
  const n = productCalls();
  assertEquals(n, 4, "the website was asked once for each post type: its groups list, then its posts list when no group is there");
  await get("/community/products", att);
  assertEquals(productCalls(), n, "a second visit reads Dela AI's copy");
  assertEquals(titles(await get("/community/products?q=intake", att)), ["Firm Intake Toolkit"]);
  assertEquals(titles(await get("/community/products?category=courses", att)), ["Delegation Masterclass"]);
  const page = await get("/community/products?limit=1&offset=1", att);
  assertEquals([titles(page), page.total], [["Firm Intake Toolkit"], 3]);
});

Deno.test("a freelancer sees only the freelancer products, and the other side is refused", async () => {
  const r = await get("/community/products", fl);
  assertEquals([r.audience, titles(r)], ["freelancer", ["Paratechnologist Course", "Proposal Templates"]]);
  assertEquals(r.products[0].image_url, "https://www.lawfecta.co/images/para.png", "a full address on the website's own host is kept as its path");
  assertEquals(r.products[1].url, "https://www.lawfecta.co/freelancer-resources/proposal-templates");
  assertEquals(r.products[1].price, "9.5", "no rounding, no currency sign added");
  await setTo("community.products_text_chars", 100);
  const cut = (await get("/community/products", fl)).products[1].text;
  assertEquals([cut.length, cut.endsWith("...")], [103, true], "a long description is cut at the setting");
  for (const [who, side] of [[fl, "attorney"], [att, "freelancer"], [fl, "both"], [fl2, "attorney"]] as Array<[M, string]>) {
    const x = await call("GET", "/community/products?side=" + side, who);
    assertEquals([x.status, x.body.ok, x.body.reason, x.body.products], [403, false, "forbidden", undefined], "asking for " + side + " is refused");
  }
  assertEquals((await get("/community/products?side=freelancer", fl)).ok, true, "naming your own side is fine");
  // The Lawfecta Team may look at both
  const t = await get("/community/products?side=freelancer", team);
  assertEquals([t.audience, t.team, titles(t).length], ["freelancer", true, 2]);
  assertEquals((await get("/community/products", team)).audience, "attorney");
});

// Step 150b (docs/briefs/step-150b-product-inline.md): one product, for the page that shows it inside Dela AI
Deno.test("one product opens for a member of its side only, and only with a page on the website", async () => {
  const r = await get("/community/products/one?id=" + P(1), att);
  assertEquals([r.ok, r.audience, r.site_host], [true, "attorney", "www.lawfecta.co"], JSON.stringify(r));
  assertEquals([r.product.id, r.product.title, r.product.price, r.product.category, r.product.url], [P(1), "Firm Intake Toolkit", "$49.00", "Templates", "https://www.lawfecta.co/attorney-resources/firm-intake-toolkit"]);
  assert(Number.isInteger(r.wait_seconds) && r.wait_seconds >= 3 && r.wait_seconds <= 120, "the wait before the fallback comes from settings");
  assert(!JSON.stringify(r).includes("should-not-be-kept") && !("raw" in r.product), "what the website sent is not in a member's answer");
  assertEquals((await get("/community/products/one?id=" + P(5), fl)).product.title, "Paratechnologist Course");
  // The other side, an unpublished product, a product with no page on the website, an unknown id, no id, a bad id
  for (const [who, id, why] of [[att, P(5), "the other side"], [fl, P(1), "the other side"], [att, P(3), "unpublished"], [att, P(2), "a link on another site"], [att, P(4), "a script link"], [att, P(99), "unknown"], [att, "", "no id"],
    [att, "abc", "not a number"], [att, P(1) + "%27%20or%201=1", "not a number"]] as Array<[M, string, string]>) {
    const x = await get("/community/products/one?id=" + id, who);
    assertEquals([x.ok, x.reason, x.product], [false, "not_found", undefined], why + " does not open");
  }
  // Naming the other side is refused, except for the Lawfecta Team
  for (const [who, side] of [[fl, "attorney"], [att, "freelancer"], [att, "both"]] as Array<[M, string]>) {
    const x = await call("GET", "/community/products/one?id=" + P(5) + "&side=" + side, who);
    assertEquals([x.status, x.body.reason, x.body.product], [403, "forbidden", undefined], "a member naming " + side + " is refused");
  }
  const t = await get("/community/products/one?id=" + P(5) + "&side=freelancer", team);
  assertEquals([t.ok, t.audience, t.product.title], [true, "freelancer", "Paratechnologist Course"], "the Lawfecta Team may open a product of the other side");
  // Closed with the switch
  await sw("community_products", "off");
  assertEquals((await get("/community/products/one?id=" + P(1), att)).reason, "not_open");
  await sw("community_products", "everyone");
});

Deno.test("a product that is a program the member is enrolled in says so", async () => {
  const pid = (await one("insert into programs (name, audience, bd_product_id, published) values ($1, 'freelancer', $2, true) returning id", ["Paratechnologist " + BD, P(5)])).id;
  await pool.query("select dela_program_enroll_set($1, $2, true, 'hand', 'Test enrollment', null, null)", [pid, fl.id]);
  const mine = (await get("/community/products", fl)).products;
  assertEquals([mine[0].program_id, mine[1].program_id], [pid, null], "only the matching product, only for the enrolled member");
  assertEquals((await get("/community/products", fl2)).products[0].program_id, null, "a member who is not enrolled does not get it");
  assertEquals((await get("/community/products?side=freelancer", team)).products[0].program_id, null, "nor the Team looking in");
  await sw("community_programs", "off");
  assertEquals((await get("/community/products", fl)).products[0].program_id, null, "with My Programs off there is nothing to open");
  assertEquals((await get("/community/products", fl)).ok, true, "and the page does not need My Programs");
  await sw("community_programs", "everyone");
  await pool.query("select dela_program_enroll_set($1, $2, false, 'hand', 'Removed in the test', null, null)", [pid, fl.id]);
  assertEquals((await get("/community/products", fl)).products[0].program_id, null, "after a removal the tag is gone");
  await pool.query("update programs set published = false, bd_product_id = '' where id = $1", [pid]);
});

Deno.test("the copy follows the website: unpublished, deleted, not answering", async () => {
  posts = posts.filter((x) => x.post_id !== P(2));                       // deleted on the website
  (posts.find((x) => x.post_id === P(1)) as Record<string, unknown>).post_status = "0"; // unpublished
  assertEquals(titles(await get("/community/products", att)).length, 3, "until the copy is due the last list shows");
  await workerReady();
  await due();
  await get("/community/products", att); // due: a job is queued and the last copy still shows
  for (let i = 0; i < 10 && (await one("select count(*)::int n from bd_posts where kind = 'product_attorney' and published")).n !== 1; i++) await worker();
  assertEquals(titles(await get("/community/products", att)), ["Script link"], "the deleted and the unpublished product are gone");
  // The website stops answering: the last list stays, and the answer says so
  site = "refuse"; await due();
  await get("/community/products", att);
  for (let i = 0; i < 10 && (await one("select ok from bd_products_state where side = 'attorney'")).ok; i++) await worker();
  const r = await get("/community/products", att);
  assertEquals([titles(r), r.website_ok, !!r.fetched_at], [["Script link"], false, true]);
  site = "ok";
});

Deno.test("the field names are one setting, and the Team sees what the website sent", async () => {
  // The website turns out to use other names: nothing is guessed, the setting is corrected and the Team reads again
  posts = [{ post_id: P(8), data_id: String(TYPE_ATT), post_status: "1", name: "Renamed fields", short_description: "Mapped by the setting.", cost: "USD 12", url_path: "attorney-resources/renamed", cover: "/images/c.png", group_category: "Guides", sku: "SKU-8", download_password: "hunter2", license_key: "LK-1", download_url: "https://www.lawfecta.co/files/paid.zip" }];
  const refused = await call("POST", "/admin/products/sync", att, {});
  assertEquals(refused.status, 403, "a member cannot read from the website on demand");
  assertEquals((await call("GET", "/admin/products", fl)).status, 403, "nor open the Team's page");
  const s1 = await call("POST", "/admin/products/sync", team, {});
  assertEquals([s1.status, s1.body.ok, s1.body.read_ok], [200, true, true], JSON.stringify(s1.body));
  assertEquals(titles(await get("/community/products", att)), [], "no title field found: the product is not shown, and nothing is invented");
  // Fix 2026-12-24: such a row was dropped, so the Team's page had nothing to show and the names could not be matched
  const a0 = (await call("GET", "/admin/products?post=" + P(8), team)).body;
  const side0 = a0.sides.find((x: Record<string, any>) => x.side === "attorney");
  assertEquals([side0.total, side0.published, a0.one?.title, a0.one?.fields?.name], [1, 0, "(no name read from the website)", "Renamed fields"], "the row is kept for the Team, not published, with the fields as sent");
  await setTo("community.products_fields", { title: ["name"], description: ["short_description"], price: ["cost"], link: ["url_path"], image: ["cover"], category: ["group_category"], product_id: ["sku"] });
  await call("POST", "/admin/products/sync", team, {});
  const r = await get("/community/products", att);
  assertEquals([r.products[0].title, r.products[0].text, r.products[0].price, r.products[0].url, r.products[0].category], ["Renamed fields", "Mapped by the setting.", "USD 12", "https://www.lawfecta.co/attorney-resources/renamed", "Guides"]);
  const a = (await call("GET", "/admin/products?post=" + P(8), team)).body;
  assertEquals(a.ok, true, JSON.stringify(a));
  const sideA = a.sides.find((x: Record<string, any>) => x.side === "attorney"), sideF = a.sides.find((x: Record<string, any>) => x.side === "freelancer");
  assertEquals([sideA.post_type, sideA.total, sideA.published, sideA.ok, sideF.post_type], [TYPE_ATT, 1, 1, true, TYPE_FL]);
  assertEquals([a.one.title, a.one.fields.cost, a.one.fields.download_password, a.one.fields.license_key, a.one.fields.download_url, a.one.read.product_id], ["Renamed fields", "USD 12", "(not kept)", "(not kept)", "(not kept)", "SKU-8"], "the fields as sent; a value under a password-like name is not kept");
  // A setting that is not a list of names stops the read and keeps the last list
  await setTo("community.products_fields", "nonsense");
  const s2 = await call("POST", "/admin/products/sync", team, {});
  assertEquals(s2.body.read_ok, false);
  assertEquals(titles(await get("/community/products", att)), ["Renamed fields"]);
  assert(String((await one("select error from bd_products_state where side = 'attorney'")).error).includes("community.products_fields"));
  // The Team's read works while the switch is off, and members still get nothing
  await setTo("community.products_fields", { title: ["name"], link: ["url_path"] });
  await sw("community_products", "off");
  assertEquals((await call("POST", "/admin/products/sync", team, {})).body.read_ok, true);
  assertEquals((await get("/community/products", att)).reason, "not_open");
  await sw("community_products", "everyone");
  // A post type of 0 turns a side off
  await setTo("community.products_attorney_post_type", 0);
  assertEquals((await get("/community/products", att)).total, 0);
});

Deno.test("a digital product is read from the website's groups list, under the names it uses there", async () => {
  // Fix 2026-12-25: the real products were in users_portfolio_groups; data_posts answered with no row and the page stayed empty
  await setTo("community.products_attorney_post_type", TYPE_ATT);
  await setTo("community.products_fields", { title: ["group_name", "post_title"], description: ["group_desc"], price: ["post_promo"], link: ["group_filename"], image: ["post_image"], category: ["group_category"], product_id: ["post_id"] });
  posts = [];
  groups = [{ group_id: "11", data_id: String(TYPE_ATT), data_type: "4", group_status: "1", group_name: "Law Firm Growth Sprint: January 2027", group_desc: "<h2>Who it is for</h2><p>Firms &mdash; small &#8217;uns &ldquo;too&rdquo;</p>", revision_timestamp: "1766600000", post_promo: "", group_filename: "attorney-resources/law-firm-growth-sprint-january-2027", post_image: "", group_category: "", group_token: "tok-1" },
    { group_id: "12", data_id: String(TYPE_ATT), data_type: "4", group_status: "0", group_name: "A draft", group_filename: "attorney-resources/a-draft" }];
  const s = await call("POST", "/admin/products/sync", team, {});
  assertEquals([s.status, s.body.read_ok], [200, true], JSON.stringify(s.body));
  const r = await get("/community/products", att);
  assertEquals(titles(r), ["Law Firm Growth Sprint: January 2027"], "the published group shows; the draft does not");
  assertEquals([r.products[0].text, r.products[0].price, r.products[0].url, r.products[0].image_url], ["Who it is for Firms - small 'uns \"too\"", "", "https://www.lawfecta.co/attorney-resources/law-firm-growth-sprint-january-2027", null], "a heading ends its line and the editor's entities read as letters; a number that is no date does not stop the read");
  const row = await one("select post_id::text as id, product_ref, raw->>'group_token' as tok from bd_posts where kind = 'product_attorney' and title like 'Law Firm%'");
  assertEquals([row.id, row.product_ref, row.tok], ["9000000000011", "11", "(not kept)"], "kept apart from a post with the same number; the product number is the group's own; the token is not kept");
  groups = [];
});

Deno.test("a row of another kind is never overwritten by a product", async () => {
  await setTo("community.products_attorney_post_type", TYPE_ATT);
  await pool.query("insert into bd_posts (post_id, kind, bd_member_id, title) values ($1, 'event', 0, 'An event')", [BD + 150]);
  posts = [{ post_id: String(BD + 150), data_id: String(TYPE_ATT), post_status: "1", name: "Would take the event's place", url_path: "x" }];
  await call("POST", "/admin/products/sync", team, {});
  assertEquals((await one("select kind, title from bd_posts where post_id = $1", [BD + 150])), { kind: "event", title: "An event" });
  await pool.query("delete from bd_posts where post_id = $1", [BD + 150]);
});

Deno.test("cleanup", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  for (const w of wasSet) await pool.query("update settings set value = $2::jsonb where key = $1", [w.key, JSON.stringify(w.value)]);
  await pool.query("delete from bd_posts where kind in ('product_attorney', 'product_freelancer')"); await pool.query("delete from bd_products_state");
  await pool.query("update jobs set status = 'cancelled' where kind = 'posts_sync' and status in ('queued', 'delayed')").catch(() => null);
  await pool.end();
});
