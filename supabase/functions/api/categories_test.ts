// Step 17 API tests (docs/briefs/step-17-talent-categories.md): the copy of the website's categories, freelancers'
// categories on their profile, Talent search by category and by free words, website outages and admin rights.
// The real handler and the local test database, with a stand-in for the website's API. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/categories_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, mainTopForget, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { normalize } from "./lib/profiles/model.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const WORKER = "test-worker-secret-cats-0123456789abcdef";
// The website: two top categories; Paralegal Services has Family Law with two sub subs; one sub hangs under a top category that is gone
let site: "ok" | "refuse" | "empty" = "ok";
const calls: string[] = [];
const TOPS = [{ profession_id: "39", name: "Legal Nurse & Medical Records", filename: "legal-nurse" }, { profession_id: "40", name: "Paralegal Services", filename: "paralegal-services" }];
const SUBS = [
  { service_id: "267", profession_id: "39", master_id: "0", name: "Medical Malpractice Review" },
  { service_id: "275", profession_id: "39", master_id: "267", name: "Medical Chronology Creation" },
  { service_id: "308", profession_id: "40", master_id: "0", name: "Family Law" },
  { service_id: "327", profession_id: "40", master_id: "308", name: "Discovery Support" },
  { service_id: "331", profession_id: "40", master_id: "308", name: "Clio" },
  { service_id: "309", profession_id: "40", master_id: "0", name: "Civil Litigation" },
  { service_id: "70", profession_id: "32", master_id: "69", name: "Chapter 7" },
];
// The website's bookmark table (users_favorite), as its API reference shows it: camelCase fields, values as text
const favs: Array<Record<string, string>> = [];
let favSeq = 910000, favs403 = false;
let feedPosts: Array<Record<string, string>> = [], feedCalls = 0;
let billing: "none" | "some" | "refuse" = "none";
// Step 128: website listings of a few members (others are not found, as before) and the listing updates sent
const listings: Record<number, Record<string, string>> = {};
const updates: Array<Record<string, string>> = [];
let listingWait = 0; // a slow website: milliseconds before it answers a listing read
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  calls.push(url.pathname + url.search);
  if (url.hostname !== "bd.test") return new Response("{}", { status: 404 });
  if (url.pathname.startsWith("/api/v2/user/get/") && listingWait) await new Promise((r) => setTimeout(r, listingWait));
  if (url.pathname.startsWith("/api/v2/user/get/") && listings[Number(url.pathname.split("/").pop())]) {
    return Response.json({ status: "success", message: [{ user_id: url.pathname.split("/").pop(), ...listings[Number(url.pathname.split("/").pop())] }] });
  }
  if (url.pathname === "/api/v2/user/update" && init.method === "PUT") {
    updates.push(Object.fromEntries(new URLSearchParams(String(init.body ?? ""))));
    return Response.json({ status: "success", message: {} });
  }
  // The website's billing for one member (step 19): nothing on record, or a membership with invoices
  if (url.pathname === "/api/v2/user/transactions") {
    if (billing === "refuse") return Response.json({ status: "error", message: "API Key does not have permission" }, { status: 403 });
    if (billing === "none") return Response.json({ status: "error", message: "user_id or client_id is required" }, { status: 400 });
    const sub = { id: "9", userid: "1", packageid: "12", regdate: "2026-01-05", nextduedate: "2026-12-05", billingcycle: "Monthly", amount: "49.00", domainstatus: "Active", notes: "internal: gave a discount" };
    return Response.json({ status: "success", message: { total: 2, invoices: [
      { invoice_details: { id: "501", invoicenum: "", date: "2026-10-05", duedate: "2026-10-05", datepaid: "2026-10-05 10:00:00", total: "49.00", status: "Paid", notes: "admin only: card ending 4242", items: [{ description: "Attorney Pro (10/05/2026 - 11/04/2026)", amount: "49.00" }] }, subscription_details: sub },
      { invoice_details: { id: "502", invoicenum: "INV-502", date: "2026-11-05", duedate: "2026-11-05", datepaid: "0000-00-00 00:00:00", total: "49.00", status: "Unpaid", notes: "", items: [{ description: "Attorney Pro (11/05/2026 - 12/04/2026)", amount: "49.00" }] }, subscription_details: sub }] } });
  }
  if (url.pathname.startsWith("/api/v2/users_favorite/")) {
    if (favs403) return Response.json({ status: "error", message: "API Key does not have permission" }, { status: 403 });
    const form = new URLSearchParams(String(init.body ?? ""));
    if (url.pathname.endsWith("/get")) {
      const who = url.searchParams.get("property") === "userId" ? url.searchParams.get("property_value") : null;
      const rows = favs.filter((x) => !who || x.userId === who);
      return rows.length ? Response.json({ status: "success", message: rows.map((x) => ({ ...x, tablesExists: true })) }) : Response.json({ status: "error", message: "users_favorite not found" }, { status: 404 });
    }
    if (url.pathname.endsWith("/create") && init.method === "POST") {
      const row = { id: String(++favSeq), userId: form.get("userId") ?? "", ownerId: form.get("ownerId") ?? "", postId: form.get("postId") ?? "", dataType: form.get("dataType") ?? "", featureId: form.get("featureId") ?? "", checked: form.get("checked") ?? "" };
      favs.push(row);
      return Response.json({ status: "success", message: row });
    }
    if (url.pathname.endsWith("/delete") && init.method === "DELETE") {
      const i = favs.findIndex((x) => x.id === form.get("id"));
      if (i < 0) return Response.json({ status: "error", message: "not found" }, { status: 404 });
      favs.splice(i, 1);
      return Response.json({ status: "success", message: "users_favorite record was deleted" });
    }
  }
  // The website's posts of one member (step 18 part 2): a live promotion, an expired one, a draft, another post type, another member's
  if (url.pathname === "/api/v2/data_posts/get") {
    if (site === "refuse") return Response.json({ status: "error", message: "API Key does not have permission" }, { status: 403 });
    const uid = url.searchParams.get("property_value");
    // Step 69: every member's posts of one type, for Recent activity
    if (url.searchParams.get("property") === "data_id") { feedCalls++; return Response.json({ status: "success", message: feedPosts.filter((x) => x.data_id === uid) }); }
    return Response.json({ status: "success", message: [
      { post_id: "6", data_id: "15", user_id: uid, post_status: "1", post_title: "How I build a medical chronology", post_content: "<p>Start with the intake notes.</p><p>Questions? Email me at nurse@example.com or see nursesite.com.</p>", post_live_date: "20261101120000" },
      { post_id: "7", data_id: "15", user_id: uid, post_status: "0", post_title: "An unpublished article", post_content: "", post_live_date: "20261102120000" },
      { post_id: "1", data_id: "7", user_id: uid, post_status: "1", post_title: "New client discount", post_content: "<p>10% off the first fixed-fee project.</p><p>Ask in your invitation&nbsp;note.</p><script>x()</script>", post_promo: "FIRST10", post_expire_date: "20991231" },
      { post_id: "2", data_id: "7", user_id: uid, post_status: "1", post_title: "Old offer", post_content: "", post_promo: "", post_expire_date: "20200101" },
      { post_id: "3", data_id: "7", user_id: uid, post_status: "0", post_title: "Draft offer", post_content: "", post_promo: "", post_expire_date: "" },
      { post_id: "4", data_id: "14", user_id: uid, post_status: "1", post_title: "A blog article", post_content: "", post_promo: "", post_expire_date: "" },
      { post_id: "5", data_id: "7", user_id: "999999", post_status: "1", post_title: "Someone else's offer", post_content: "", post_promo: "", post_expire_date: "" }] });
  }
  if (site === "refuse") return Response.json({ status: "error", message: "API Key does not have permission" }, { status: 403 });
  if (url.pathname === "/api/v2/list_professions/get") return Response.json({ status: "success", message: site === "empty" ? [] : TOPS });
  if (url.pathname === "/api/v2/list_services/get") {
    // Two pages, as BD sends them
    if (!url.searchParams.get("page")) return Response.json({ status: "success", message: SUBS.slice(0, 4), next_page: "MipfKjEwMA==" });
    return Response.json({ status: "success", message: SUBS.slice(4) });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const storage: Storage = {
  signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.reject(new Error("missing")), remove: () => Promise.resolve(), put: () => Promise.resolve(),
};
const deps: Deps = { rpc, env: (k) => ({ BD_API_KEY: "bd-test-key", DELA_ORIGINS: "https://lawfecta.com", DELA_WORKER_SECRET: WORKER } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };

async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];

const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function member(n: number, plan: string): Promise<M> {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name) values ($1, $2) returning id", [bd, "Cat " + n])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
async function verifiedAttorney(m: M) {
  await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', $2, '{}', 100)", [m.id, { first_name: "Ann", last_name: "Attorney", firm_name: "Example Legal" }]);
  await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l1', 'TX', $2, $2, 'Ann Attorney', 'video', 'verified')`, [m.id, "C" + m.bd]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [m.id]);
}
async function readyFreelancer(m: M, body: Record<string, unknown>) {
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', $2, '{}', 100, now())", [m.id, { first_name: "F", last_name: String(m.bd), ...body }]);
  await pool.query("select dela_profile_refresh($1, 'freelancer')", [m.id]);
}
const ids = (r: { body: Record<string, any> }) => ((r.body.people ?? []) as Array<Record<string, any>>).map((p) => p.person_id);

let att: M, fNurse: M, fFamily: M, fNone: M, team: M;
let siteUrl: unknown = null;

Deno.test("the profile shape keeps only category keys, without repeats", () => {
  assertEquals(normalize({ categories: ["s331", "s331", "p40", "x", 7, "s12345678901", "s308"] }).categories, ["s331", "s308"]);
  assertEquals(normalize({}).categories, []);
});

Deno.test("step 128: the profile shape keeps a main category only as a top category key", () => {
  assertEquals(normalize({ category_top: "p40" }).category_top, "p40");
  for (const bad of ["s308", "p", "p1234567890", "40", " p40", 40, null]) assertEquals(normalize({ category_top: bad }).category_top, "", String(bad));
  assertEquals(normalize({}).category_top, "");
});

Deno.test("setup", async () => {
  await pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
  await pool.query("update feature_switches set state = 'everyone' where key in ('talent_search', 'profiles')");
  await pool.query("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
  siteUrl = (await one("select value from settings where key = 'site.url'"))?.value ?? null;
  await pool.query("update settings set value = '\"https://bd.test\"' where key = 'site.url'");
  await pool.query("delete from bd_categories"); await pool.query("delete from bd_category_syncs");
  att = await member(1, "att_free"); fNurse = await member(2, "fl_free"); fFamily = await member(3, "fl_plus"); fNone = await member(4, "fl_free");
  team = await member(5, "att_free");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'reviewer')", [team.id]);
  await verifiedAttorney(att);
});

Deno.test("the first member to need the lists copies them from the website, every page, without orphans", async () => {
  const r = (await call("GET", "/categories", att.token)).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assertEquals(r.tops, [["p39", "Legal Nurse & Medical Records"], ["p40", "Paralegal Services"]]);
  const subs = r.subs as Array<[string, string, string | null, string]>;
  assert(subs.some((x) => x[0] === "s331" && x[1] === "p40" && x[2] === "s308" && x[3] === "Clio"), "a sub sub keeps its parent");
  assert(subs.some((x) => x[0] === "s309" && x[2] === null), "a sub category sits under its top category");
  assert(!subs.some((x) => x[0] === "s70"), "a category under a top category that is gone is not offered");
  assert(calls.some((c) => c.includes("list_services/get?limit=100&page=")), "the second page was read");
  assertEquals([r.stale, r.empty, r.max], [false, false, 25]);
  // Freelancers see the lists too; signed-out visitors do not
  assertEquals((await call("GET", "/categories", fNone.token)).body.ok, true);
  assertEquals((await call("GET", "/categories", "ds_test_nobody")).status, 401);
});

Deno.test("freelancers save their categories: only real ones, in order, capped; attorneys have none", async () => {
  await readyFreelancer(fNone, { practice_areas: ["Family law"], software: ["Clio"], skills: [], capacity_hours_week: 10, states_excluded: [] });
  const cur = (await call("GET", "/profile", fNone.token)).body;
  const body = { ...cur.body, categories: ["s331", "s70", "s999", "p40", "s331", "s327"] };
  const r = (await call("POST", "/profile/save", fNone.token, { body, version: cur.version })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assertEquals((await one("select body->'categories' c from member_profiles where person_id = $1 and side = 'freelancer'", [fNone.id])).c, ["s331", "s327"]);
  await pool.query("update settings set value = '1' where key = 'profile.categories_max'");
  assertEquals((await rpc("dela_categories_clean", { p_keys: ["s327", "s331"] })), ["s327"], "the setting caps how many");
  await pool.query("update settings set value = '25' where key = 'profile.categories_max'");
  const a = (await call("GET", "/profile", att.token)).body;
  await call("POST", "/profile/save", att.token, { body: { ...a.body, categories: ["s331"] }, version: a.version });
  assertEquals((await one("select body->'categories' c from member_profiles where person_id = $1 and side = 'attorney'", [att.id])).c, [], "attorneys keep no categories");
  // Back to match-ready with no categories, for the search test (the bare test profile above is incomplete once saved)
  await pool.query("update member_profiles set body = body - 'categories', missing = '{}', score = 100 where person_id = $1 and side = 'freelancer'", [fNone.id]);
  await pool.query("select dela_profile_refresh($1, 'freelancer')", [fNone.id]);
});

Deno.test("Talent: a category finds everyone in it and below it; free words also match category names", async () => {
  await readyFreelancer(fNurse, { headline: "Nurse reviewer", practice_areas: [], software: [], skills: [], capacity_hours_week: 10, states_excluded: [], categories: ["s275"] });
  await readyFreelancer(fFamily, { headline: "Family paralegal", practice_areas: ["Family law"], software: [], skills: [], capacity_hours_week: 10, states_excluded: ["TX"], categories: ["s327"] });
  const t = (q: string) => call("GET", "/talent?limit=50&" + q, att.token);
  const all = ids(await t(""));
  assert([fNurse.id, fFamily.id, fNone.id].every((x) => all.includes(x)), "no filter: everyone match-ready, with or without categories");
  assertEquals(ids(await t("category=p39")).filter((x) => [fNurse.id, fFamily.id, fNone.id].includes(x)), [fNurse.id], "a top category finds its sub subs");
  assertEquals(ids(await t("category=s267")).filter((x) => [fNurse.id, fFamily.id, fNone.id].includes(x)), [fNurse.id], "a sub category finds its sub subs");
  assertEquals(ids(await t("category=s275")).filter((x) => [fNurse.id, fFamily.id, fNone.id].includes(x)), [fNurse.id], "the sub sub itself");
  assertEquals(ids(await t("category=s308")).filter((x) => [fNurse.id, fFamily.id, fNone.id].includes(x)), [fFamily.id]);
  assertEquals(ids(await t("category=s331")).filter((x) => [fNurse.id, fFamily.id, fNone.id].includes(x)), [], "a sibling sub sub does not match");
  assertEquals(ids(await t("category=p40&state=TX")).filter((x) => [fNurse.id, fFamily.id, fNone.id].includes(x)), [], "the state filter still applies");
  assertEquals(ids(await t("q=chronology")).filter((x) => [fNurse.id, fFamily.id, fNone.id].includes(x)), [fNurse.id], "free words match the names of the categories picked");
  assertEquals(ids(await t("q=family%20paralegal")).filter((x) => [fNurse.id, fFamily.id, fNone.id].includes(x)), [fFamily.id], "and the profile's own words");
  const card = ((await t("category=p39")).body.people as Array<Record<string, any>>).find((p) => p.person_id === fNurse.id)!;
  assertEquals(card.categories, ["s275"], "results carry the freelancer's categories");
  // Step 18: what the result cards show; the photo path never leaves, contact details never do
  assertEquals([card.verification, card.availability, card.reviews.count, card.photo_url, "photo_file" in card], [(await one("select verification_state v from side_profiles where person_id = $1 and side = 'freelancer'", [fNurse.id])).v, "available", 0, "", false]);
  await pool.query(`update member_profiles set body = body || jsonb_build_object('photo_file', 'profiles/' || person_id || '/photo-' || gen_random_uuid() || '.png') where person_id = $1 and side = 'freelancer'`, [fNurse.id]);
  const withPic = ((await t("category=p39")).body.people as Array<Record<string, any>>).find((p) => p.person_id === fNurse.id)!;
  assert(String(withPic.photo_url).startsWith("https://storage.test/get/profiles/") && !("photo_file" in withPic), "a Dela AI photo comes as a signed link");
  assertEquals((await t("category=s99999")).body.reason, "category_gone", "a category that is not on the website is said so");
  assertEquals(ids(await t("category=drop%20table")).length, all.length, "a key that is not a category key is ignored");
  assertEquals((await call("GET", "/talent?category=p39", fNurse.token)).status, 403, "freelancers do not search Talent");
  // Step 22 (Talent revision package): software is searched on its own, every typed word counts in any order,
  // and the page gets the software list and the real number of days behind "match-ready"
  await pool.query(`update member_profiles set body = body || '{"software":["Filevine"]}' where person_id = $1 and side = 'freelancer'`, [fFamily.id]);
  const mine = (r: { body: Record<string, any> }) => ids(r).filter((x) => [fNurse.id, fFamily.id, fNone.id].includes(x));
  assertEquals(mine(await t("q=filevine")), [fFamily.id], "typing a software name finds it, with no category chosen");
  assertEquals(mine(await t("tool=Filevine")), [fFamily.id], "the Software filter works on its own");
  assertEquals(mine(await t("q=paralegal%20filevine%20family")), [fFamily.id], "every word must appear, in any order");
  assertEquals(mine(await t("q=filevine%20nurse")), [], "a word that appears nowhere finds nobody");
  assertEquals(mine(await t("tool=Filevine&category=p39")), [], "filters narrow each other");
  const cats = (await call("GET", "/categories", att.token)).body;
  assert(Array.isArray(cats.software) && cats.software.includes("Clio") && cats.software.includes("Filevine"), "the Software filter offers the Profile page's list");
  assertEquals((await t("")).body.availability_days, Number((await one("select value v from settings where key = 'profile.availability_days'")).v), "the match-ready days come from Settings");
  await pool.query(`update member_profiles set body = body || '{"software":[]}' where person_id = $1 and side = 'freelancer'`, [fFamily.id]);
});

Deno.test("the full profile: what the page shows, never contact details; shown samples for members who hire; promotions from the website", async () => {
  await pool.query(`update member_profiles set body = body || $2::jsonb where person_id = $1 and side = 'freelancer'`, [fNurse.id, JSON.stringify({ summary: "I review records.", experience: "Nurse reviewer, 2019 to now", education: "RN",
    services: [{ title: "Medical chronology", for_whom: "PI firms", price_from_cents: 25000, price_to_cents: null, unit: "fixed" }], timezone: "Central", capacity_hours_week: 15,
    phone: "512-555-0100", website: "https://nurse.example.com", linkedin: "https://www.linkedin.com/in/nurse", booking_link: "https://cal.example.com/nurse" })]);
  const org = (await one("select dela_side_org($1, 'freelancer') o", [fNurse.id])).o;
  const mk = async (name: string, shown: boolean, status = "ready") => (await one(`insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, check_state, uploaded_by, side, request_id, no_client_info_ticked_at, purpose, shown)
    values ($1, gen_random_uuid(), 1, true, $2, 'pdf', 2048, 'profiles/docs/' || gen_random_uuid(), $4, 'clear', $3, 'freelancer', gen_random_uuid()::text, now(), 'profile', $5) returning id`, [org, name, fNurse.id, status, shown])).id;
  const shown = await mk("Sample chronology.pdf", true), hidden = await mk("Private resume.pdf", false);
  const r = (await call("GET", "/freelancers/profile?person=" + fNurse.id, att.token)).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assertEquals([r.name.startsWith("F "), r.education, r.timezone, r.capacity_hours_week, r.services[0].price_from_cents, r.categories, r.reviews.count], [true, "RN", "Central", 15, 25000, ["s275"], 0]);
  const raw = JSON.stringify(r);
  assert(!/512-555|nurse\.example|linkedin|cal\.example|bd_member_id|photo_file|storage_path/.test(raw), "no phone, website, LinkedIn, booking link, website member number or storage path: " + raw.slice(0, 300));
  assertEquals([r.samples_allowed, r.samples.map((f: any) => f.name)], [true, ["Sample chronology.pdf"]], "only the documents marked as shown");
  assertEquals(r.promotions, [{ title: "New client discount", text: "10% off the first fixed-fee project.\nAsk in your invitation note.", code: "FIRST10", ends: "2099-12-31" }], "live, unexpired promotions of this member only, as plain text");
  assertEquals(r.promotions_ok, true);
  // Another freelancer sees the profile without the samples; the freelancer sees their own
  const other = (await call("GET", "/freelancers/profile?person=" + fNurse.id, fFamily.token)).body;
  assertEquals([other.ok, other.samples_allowed, other.samples], [true, false, []]);
  assertEquals((await call("GET", "/freelancers/profile?person=" + fNurse.id, fNurse.token)).body.samples.length, 1);
  // Opening a sample: shown ones only, for members who hire, with an audit line
  const d = (await call("GET", `/freelancers/doc?person=${fNurse.id}&file=${shown}`, att.token)).body;
  assert(d.ok && String(d.url).startsWith("https://storage.test/get/profiles/docs/"), JSON.stringify(d));
  assertEquals((await call("GET", `/freelancers/doc?person=${fNurse.id}&file=${hidden}`, att.token)).body.reason, "not_found", "a private document stays private");
  assertEquals((await call("GET", `/freelancers/doc?person=${fNurse.id}&file=${shown}`, fFamily.token)).body.reason, "not_found", "another freelancer cannot open it");
  assertEquals((await call("GET", `/freelancers/doc?person=${fFamily.id}&file=${shown}`, att.token)).body.reason, "not_found", "a file cannot be reached through someone else's profile");
  assert(await one("select 1 x from audit_log where action = 'profile_sample_opened' and actor_id = $1 and object_id = $2", [att.id, shown]), "opening a sample is in the audit log");
  // The website does not answer: the profile still opens, without promotions
  site = "refuse";
  const noBd = (await call("GET", "/freelancers/profile?person=" + fNurse.id, att.token)).body;
  assertEquals([noBd.ok, noBd.promotions, noBd.promotions_ok], [true, [], false]);
  site = "ok";
  assertEquals((await call("GET", "/freelancers/profile?person=" + att.id, att.token)).body.reason, "not_found", "an attorney has no freelancer profile");
  assertEquals((await call("GET", "/freelancers/profile?person=" + fNurse.id, "ds_test_nobody")).status, 401);
});

Deno.test("ready-made pictures: offered only from the list, an uploaded photo comes first, the same picture on Talent and the profile", async () => {
  const BASE = "https://www.lawfecta.co/images/Avatars/", PIC = "jimis-avatar-icons-collection-40.png";
  const got = (await call("GET", "/profile", fFamily.token)).body;
  assertEquals([got.avatars.base, got.avatars.files.length, got.avatars.files.includes(PIC)], [BASE, 48, true]);
  // With no folder address nothing is offered
  await pool.query(`update settings set value = jsonb_set(value, '{base}', '""') where key = 'profile.avatars'`);
  assertEquals((await call("GET", "/profile", fFamily.token)).body.avatars, { base: "", files: [] });
  await pool.query(`update settings set value = jsonb_set(value, '{base}', $1::jsonb) where key = 'profile.avatars'`, [JSON.stringify(BASE)]);
  const save = async (avatar: string) => { const c = (await call("GET", "/profile", fFamily.token)).body; return (await call("POST", "/profile/save", fFamily.token, { body: { ...c.body, avatar }, version: c.version })).body; };
  const av = async () => (await one("select body->>'avatar' a from member_profiles where person_id = $1 and side = 'freelancer'", [fFamily.id])).a;
  assertEquals((await save("../../evil.png")).ok, true); assertEquals(await av(), "", "a name that is not a plain file name is dropped");
  assertEquals((await save("9999---Not-In-The-List.png")).ok, true); assertEquals(await av(), "", "a picture that is not in the list is dropped");
  assertEquals((await save(PIC)).ok, true); assertEquals(await av(), PIC);
  // Saving a bare test profile marks it incomplete; put it back to match-ready for the search
  await pool.query("update member_profiles set missing = '{}', score = 100 where person_id = $1 and side = 'freelancer'", [fFamily.id]);
  await pool.query("select dela_profile_refresh($1, 'freelancer')", [fFamily.id]);
  const card = ((await call("GET", "/talent?category=s308", att.token)).body.people as Array<Record<string, any>>).find((p) => p.person_id === fFamily.id)!;
  // Step 29, review note 8: the card can say when availability was last confirmed
  assert(/^\d{4}-\d{2}-\d{2}T/.test(String(card.availability_confirmed_at)) && Date.now() - new Date(card.availability_confirmed_at).getTime() < 14 * 86400000, "the search returns the day availability was confirmed: " + card.availability_confirmed_at);
  assertEquals([card.photo_url, "avatar" in card], [BASE + PIC, false], "Talent shows the chosen picture");
  assertEquals((await call("GET", "/freelancers/profile?person=" + fFamily.id, att.token)).body.photo_url, BASE + PIC, "and so does the profile page");
  assertEquals((await call("GET", "/freelancers/card?person=" + fFamily.id, att.token)).body.photo_url, BASE + PIC, "and the small card");
  await pool.query(`update member_profiles set body = body || jsonb_build_object('photo_file', 'profiles/' || person_id || '/photo-' || gen_random_uuid() || '.png') where person_id = $1 and side = 'freelancer'`, [fFamily.id]);
  assert(String((await call("GET", "/freelancers/profile?person=" + fFamily.id, att.token)).body.photo_url).startsWith("https://storage.test/get/profiles/"), "the member's own photo comes first");
  await pool.query("update member_profiles set body = body - 'photo_file' - 'avatar' where person_id = $1 and side = 'freelancer'", [fFamily.id]);
  // The bookmarks check for the team: field names only; the website's refusal is said plainly
  await pool.query("update staff_roles set role = 'support' where person_id = $1", [team.id]);
  const bm = (await call("GET", "/admin/bd/bookmarks-check", team.token)).body.data;
  assertEquals([bm.ok, bm.status, bm.allowed], [false, 404, true], "no bookmarks on the website yet: said as such, not as a refusal");
  await pool.query("update staff_roles set role = 'reviewer' where person_id = $1", [team.id]);
  assertEquals((await call("GET", "/admin/bd/bookmarks-check", team.token)).status, 403, "owners and support only");
});

Deno.test("a conversation before a gig: who may start one, messages only, the usual checks, a daily limit", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = 'gig_chat'");
  assertEquals((await call("POST", "/intro/open", fNurse.token, { freelancer: fFamily.id })).status, 403, "freelancers do not start one");
  assertEquals((await call("POST", "/intro/open", team.token, { freelancer: fNurse.id })).body.reason, "verify_first", "an attorney whose license is not verified cannot contact freelancers");
  assertEquals((await call("POST", "/intro/open", att.token, { freelancer: att.id })).body.reason, "not_found");
  await pool.query("update side_profiles set readiness_state = 'incomplete' where person_id = $1 and side = 'freelancer'", [fNone.id]);
  assertEquals((await call("POST", "/intro/open", att.token, { freelancer: fNone.id })).body.reason, "freelancer_not_available", "only match-ready freelancers");
  await pool.query("update side_profiles set readiness_state = 'match_ready' where person_id = $1 and side = 'freelancer'", [fNone.id]);
  const o = (await call("POST", "/intro/open", att.token, { freelancer: fNurse.id })).body;
  assert(o.ok && o.thread_id && !o.existing, JSON.stringify(o));
  const again = (await call("POST", "/intro/open", att.token, { freelancer: fNurse.id })).body;
  assertEquals([again.thread_id, again.existing], [o.thread_id, true], "one conversation per firm and freelancer");
  // Messages both ways; the freelancer sees it in the Inbox as an introduction
  const sent = (await call("POST", "/threads/send", att.token, { thread_id: o.thread_id, body: "Do you have time for medical chronologies next month?", request_id: "i1" })).body;
  assertEquals(sent.ok, true, JSON.stringify(sent));
  const inbox = ((await call("GET", "/threads", fNurse.token)).body.threads as Array<Record<string, any>>).find((x) => x.id === o.thread_id)!;
  assertEquals([inbox.kind, inbox.gig_id, inbox.unread], ["intro", null, 1]);
  const view = (await call("GET", "/threads/get?id=" + o.thread_id, fNurse.token)).body;
  assertEquals([view.ok, view.role, view.writable, view.thread.kind, String(view.thread.gig_title).startsWith("Introduction from ")], [true, "freelancer", true, "intro", true]);
  assertEquals((await call("POST", "/threads/send", fNurse.token, { thread_id: o.thread_id, body: "Yes, about 10 hours a week.", request_id: "i2" })).body.ok, true);
  assert(await one("select 1 x from notifications where person_id = $1 and kind = 'message' and link like '%' || $2", [fNurse.id, o.thread_id]), "the freelancer is told about the first message");
  // Messages only, and the same checks as any conversation
  assertEquals((await call("POST", "/threads/send", att.token, { thread_id: o.thread_id, body: "See the attached.", attachments: [crypto.randomUUID()], request_id: "i3" })).body.reason, "bench_no_files", "no files before a gig");
  await call("POST", "/threads/send", att.token, { thread_id: o.thread_id, body: "Email me at ann@example.com and we skip the fees", request_id: "i4" });
  assertEquals((await one("select status from messages where thread_id = $1 and request_id = 'i4'", [o.thread_id])).status, "held", "an off-platform message is held, as everywhere");
  // Nobody outside the conversation reads it
  assertEquals((await call("GET", "/threads/get?id=" + o.thread_id, fFamily.token)).body.reason, "not_found");
  assertEquals((await call("GET", "/threads/get?id=" + o.thread_id, team.token)).body.reason, "not_found");
  // The freelancer can block it; the daily limit stops bulk contact
  assertEquals((await call("POST", "/threads/block", fNurse.token, { thread_id: o.thread_id })).body.ok, true);
  assertEquals((await call("POST", "/threads/send", att.token, { thread_id: o.thread_id, body: "Hello again", request_id: "i5" })).body.reason, "blocked");
  await pool.query("update settings set value = '1' where key = 'intro.max_new_per_day'");
  assertEquals((await call("POST", "/intro/open", att.token, { freelancer: fFamily.id })).body.reason, "limit_reached");
  assertEquals((await call("POST", "/intro/open", att.token, { freelancer: fNurse.id })).body.existing, true, "a conversation already open does not count against the limit");
  await pool.query("update settings set value = '10' where key = 'intro.max_new_per_day'");
  await pool.query("update settings set value = 'false' where key = 'intro.chat_on'");
  assertEquals((await call("POST", "/intro/open", att.token, { freelancer: fFamily.id })).body.reason, "chat_off", "the setting turns it off");
  await pool.query("update settings set value = 'true' where key = 'intro.chat_on'");
});

// Step 23 (Stacey 2026-11-13): an introductory call before any gig, booked in the conversation before a gig
Deno.test("a call before a gig: booked by the attorney in the conversation, same times and room rules, hires nobody", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key in ('gig_chat', 'meetings')");
  const o = (await call("POST", "/intro/open", att.token, { freelancer: fFamily.id })).body;
  assert(o.ok && o.thread_id, JSON.stringify(o));
  const th = o.thread_id as string;
  const slotsOf = (who: M, extra = "") => call("GET", `/meetings/slots?thread=${th}&length=30${extra}`, who.token);
  assertEquals((await slotsOf(att)).body.no_availability, true, "no availability set: nothing to book, and the page says so");
  await pool.query("insert into meeting_availability (person_id) values ($1) on conflict (person_id) do nothing", [fFamily.id]);
  const slots = (await slotsOf(att)).body.slots as string[];
  assert(slots.length > 3, "the freelancer's open times are offered with no gig");
  assertEquals((await slotsOf(fNurse)).body.reason, "not_found", "someone outside the conversation sees nothing");
  assertEquals((await call("GET", `/meetings/slots?thread=${crypto.randomUUID()}&length=30`, att.token)).body.reason, "not_found");
  // Only the attorney starts a call
  assertEquals((await call("POST", "/meetings/hold", fFamily.token, { thread_id: th, start_at: slots[0], length: 30, request_id: "ic-f" })).body.reason, "attorneys_only");
  // Off by one setting
  await pool.query("update settings set value = '\"false\"' where key = 'intro.calls_on'");
  assertEquals((await call("POST", "/meetings/hold", att.token, { thread_id: th, start_at: slots[0], length: 30, request_id: "ic-off" })).body.reason, "intro_calls_off");
  await pool.query("update settings set value = '\"true\"' where key = 'intro.calls_on'");
  const h = (await call("POST", "/meetings/hold", att.token, { thread_id: th, start_at: slots[0], length: 30, request_id: "ic-1" })).body;
  assertEquals([h.ok, h.status], [true, "held"], JSON.stringify(h));
  assertEquals((await call("POST", "/meetings/hold", att.token, { thread_id: th, start_at: slots[0], length: 30, request_id: "ic-1" })).body.duplicate, true, "two clicks hold once");
  const c = (await call("POST", "/meetings/confirm", att.token, { id: h.id })).body;
  assertEquals(c.ok, true, JSON.stringify(c));
  const row = await one("select gig_id, intro_thread, attorney_person, freelancer_person, status from meetings where id = $1", [h.id]);
  assertEquals([row.gig_id, row.intro_thread, row.attorney_person, row.freelancer_person, row.status], [null, th, att.id, fFamily.id, "confirmed"]);
  // Both people see it, named as an introductory call; both are told; no gig, agreement or invitation was made
  for (const who of [att, fFamily]) {
    const m = ((await call("GET", "/meetings?id=" + h.id, who.token)).body.meetings as Array<Record<string, any>>)[0];
    assertEquals([m?.gig_title, m?.intro_thread, m?.gig_id, m?.status], ["Introductory call", th, null, "confirmed"], "the list shows the call to " + who.id);
  }
  assertEquals((await one("select count(*)::int n from notifications where person_id = $1 and title = 'Meeting booked: Introductory call' and channel = 'in_app'", [fFamily.id])).n, 1, "the freelancer is told");
  assertEquals((await one("select body b from notifications where person_id = $1 and title = 'Meeting booked: Introductory call' and channel = 'in_app'", [fFamily.id])).b.startsWith("A 30-minute introductory call is booked."), true, "the notice reads naturally for a call with no gig");
  assertEquals((await call("GET", "/meetings?id=" + h.id, fNurse.token)).body.meetings.length, 0, "nobody else sees it");
  // Step 26: the Inbox and the meeting card carry the other person's picture as a link; file paths never leave
  const avBefore = (await one("select value v from settings where key = 'profile.avatars'")).v;
  await pool.query("update settings set value = $1 where key = 'profile.avatars'", [JSON.stringify({ base: "https://www.example.com/a/", files: ["one.png"] })]);
  await pool.query("update member_profiles set body = body || '{\"avatar\":\"one.png\"}' where person_id = $1 and side = 'freelancer'", [fFamily.id]);
  const inbox = ((await call("GET", "/threads", att.token)).body.threads as Array<Record<string, any>>).find((t) => t.id === th)!;
  assertEquals([inbox.photo_url, "face" in inbox, "photo_file" in inbox, "avatar" in inbox], ["https://www.example.com/a/one.png", false, false, false], JSON.stringify(inbox));
  const mCard = ((await call("GET", "/meetings?id=" + h.id, att.token)).body.meetings as Array<Record<string, any>>)[0];
  assertEquals([mCard.photo_url, "face" in mCard, "photo_file" in mCard], ["https://www.example.com/a/one.png", false, false]);
  assertEquals(((await call("GET", "/meetings?id=" + h.id, fFamily.token)).body.meetings as Array<Record<string, any>>)[0].photo_url, "", "an attorney with no picture shows an initial");
  await pool.query("update member_profiles set body = body - 'avatar' where person_id = $1 and side = 'freelancer'", [fFamily.id]);
  await pool.query("update settings set value = $1 where key = 'profile.avatars'", [JSON.stringify(avBefore)]);
  // Step 24: the conversation itself shows the booked call to both people
  for (const who of [att, fFamily]) assertEquals((await call("GET", "/threads/get?id=" + th, who.token)).body.intro_call?.id, h.id, "the conversation shows the call");
  // The room is made as for any meeting (the provider stand-in has no key here, so it waits for the provider)
  assertEquals((await one("select dela_meeting_for_job($1) j", [h.id])).j.gig_title, "Introductory call");
  // One upcoming call per conversation
  assertEquals((await call("POST", "/meetings/hold", att.token, { thread_id: th, start_at: slots[2], length: 30, request_id: "ic-2" })).body.reason, "intro_call_booked");
  // Consent works for both; the freelancer moves the call to another time
  assertEquals((await call("POST", "/meetings/consent", att.token, { id: h.id, consent: true })).body.ok, true);
  assertEquals((await call("POST", "/meetings/consent", fFamily.token, { id: h.id, consent: true })).body.ok, true);
  const free = (await slotsOf(fFamily, "&except=" + h.id)).body.slots as string[];
  const mv = (await call("POST", "/meetings/hold", fFamily.token, { reschedule_of: h.id, start_at: free[1], length: 30, request_id: "ic-mv" })).body;
  assertEquals(mv.ok, true, JSON.stringify(mv));
  assertEquals((await call("POST", "/meetings/confirm", fFamily.token, { id: mv.id })).body.ok, true);
  const moved = await one("select m.intro_thread, m.gig_id, m.replaces, m.status, (select status from meetings where id = $2) old from meetings m where m.id = $1", [mv.id, h.id]);
  assertEquals([moved.intro_thread, moved.gig_id, moved.replaces, moved.status, moved.old], [th, null, h.id, "confirmed", "rescheduled"], "a moved call stays with the conversation");
  // The attorney cancels; a gig meeting's rules for who may cancel still hold
  assertEquals((await call("POST", "/meetings/cancel", fNurse.token, { id: mv.id })).body.reason, "not_found");
  assertEquals((await call("POST", "/meetings/cancel", att.token, { id: mv.id, reason: "Plans changed" })).body.ok, true);
  assertEquals((await one("select count(*)::int n from notifications where person_id = $1 and title = 'Meeting canceled: Introductory call' and channel = 'in_app'", [fFamily.id])).n, 1);
  assertEquals((await call("GET", "/threads/get?id=" + th, att.token)).body.intro_call, null, "a canceled call no longer shows in the conversation");
  // Blocking the conversation cancels an upcoming call and stops new ones
  const h2 = (await call("POST", "/meetings/hold", att.token, { thread_id: th, start_at: slots[3], length: 30, request_id: "ic-3" })).body;
  assertEquals((await call("POST", "/meetings/confirm", att.token, { id: h2.id })).body.ok, true, JSON.stringify(h2));
  assertEquals((await call("POST", "/threads/block", fFamily.token, { thread_id: th, block: true })).body.ok, true);
  assertEquals((await one("select status, cancel_reason from meetings where id = $1", [h2.id])), { status: "canceled", cancel_reason: "blocked" });
  assertEquals((await slotsOf(att)).body.reason, "not_available");
  assertEquals((await one("select count(*)::int n from gigs where created_by = $1 and created_at > now() - interval '1 minute'", [att.id])).n, 0, "no gig was made");
});

Deno.test("the freelancers who fit a document: the firm's own documents only, scored with reasons", async () => {
  const org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  const body = { title: "Prepare discovery responses", practice_area: "Family law", jurisdiction: "Texas (TX)", steps: [{ text: "Open the matter", tool: "Clio" }, { text: "Draft responses" }] };
  const pb = (await one(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, practice_area, request_id, created_by) values ($1, $2, 'approved', 1, 1, 100, 'Family law', 'fit1', $3) returning id`, [org, body.title, att.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [pb, body, att.id]);
  await pool.query(`update member_profiles set body = body || '{"software":["Clio"],"states_excluded":[]}'::jsonb where person_id = $1 and side = 'freelancer'`, [fFamily.id]);
  const r = (await call("GET", "/playbooks/fits?id=" + pb, att.token)).body;
  assertEquals([r.ok, r.on, r.practice_area], [true, true, "Family law"], JSON.stringify(r).slice(0, 300));
  const fam = (r.people as Array<Record<string, any>>).find((p) => p.person_id === fFamily.id)!;
  assert(fam && fam.reasons.includes("Family law") && fam.reasons.includes("Uses Clio") && !("photo_file" in fam) && !("avatar" in fam), JSON.stringify(fam));
  assert(!(r.people as Array<Record<string, any>>).some((p) => p.person_id === fNurse.id), "a freelancer outside the practice area is not suggested");
  // An old or hand-made profile with odd shapes (hours as text, software not a list) must not break the suggestions for everyone
  await pool.query(`update member_profiles set body = body || '{"capacity_hours_week":"about 12.5","software":"Clio","states_excluded":null}'::jsonb where person_id = $1 and side = 'freelancer'`, [fNone.id]);
  const odd = (await call("GET", "/playbooks/fits?id=" + pb, att.token)).body;
  assertEquals(odd.ok, true, "an odd profile does not break the list: " + JSON.stringify(odd).slice(0, 200));
  assert((odd.people as Array<Record<string, any>>).some((p) => p.person_id === fFamily.id));
  await pool.query(`update member_profiles set body = body || '{"capacity_hours_week":10,"software":["Clio"],"states_excluded":[]}'::jsonb where person_id = $1 and side = 'freelancer'`, [fNone.id]);
  // A document in the document standard names a step's tool as "system"
  const body2 = { schema: 2, title: "Open a matter", practice_area: "Family law", jurisdiction: "Texas state courts", steps: [{ text: "Open the matter", system: "Clio" }] };
  const pb2 = (await one(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, practice_area, request_id, created_by) values ($1, $2, 'approved', 1, 1, 100, 'Family law', 'fit2', $3) returning id`, [org, body2.title, att.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [pb2, body2, att.id]);
  const fam2 = ((await call("GET", "/playbooks/fits?id=" + pb2, att.token)).body.people as Array<Record<string, any>>).find((p) => p.person_id === fFamily.id)!;
  assert(fam2 && fam2.reasons.includes("Uses Clio"), "the tool is read from a document-standard step: " + JSON.stringify(fam2));
  // A state the freelancer does not work in takes them out
  await pool.query(`update member_profiles set body = body || '{"states_excluded":["TX"]}'::jsonb where person_id = $1 and side = 'freelancer'`, [fFamily.id]);
  assert(!((await call("GET", "/playbooks/fits?id=" + pb, att.token)).body.people as Array<Record<string, any>>).some((p) => p.person_id === fFamily.id), "the document's state is respected");
  assertEquals((await call("GET", "/playbooks/fits?id=" + pb, team.token)).body.reason, "not_found", "another firm cannot ask about this document");
  assertEquals((await call("GET", "/playbooks/fits?id=" + pb, fNurse.token)).body.reason, "not_found");
});

Deno.test("step 70: a document and a gig carry categories, and a freelancer in the gig's category fits better", async () => {
  const { normalizePublic } = await import("./lib/gigs/model.ts");
  assertEquals(normalizePublic({ title: "T", categories: ["s275", "s275", "p40", "x", 7, "s308"] }).categories, ["s275", "s308"], "only category keys, without repeats");
  assertEquals("categories" in normalizePublic({ title: "T" }), false, "a gig without categories keeps its old shape");
  const org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  const pb = (await one(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values ($1, 'Build a medical chronology', 'approved', 1, 1, 100, 'cat70', $2) returning id`, [org, att.id])).id;
  // The document's categories: an editor sets them, only real ones are kept, another firm cannot
  let r = (await call("POST", "/playbooks/categories", att.token, { id: pb, categories: ["s267", "p39", "bogus", "s267"] })).body;
  assertEquals([r.ok, r.categories], [true, ["s267"]], JSON.stringify(r));
  assertEquals((await pool.query("select dela_pb_categories($1, $2) c", [att.id, pb])).rows[0].c, ["s267"]);
  assertEquals((await pool.query("select dela_pb_categories($1, $2) c", [fNurse.id, pb])).rows[0].c, null, "another member reads nothing");
  assertEquals((await pool.query("select dela_category_family(array['s267']) f")).rows[0].f.sort(), ["s267", "s275"], "a category's branch: itself and what sits under it");
  assertEquals((await pool.query("select dela_category_family(array['s275']) f")).rows[0].f.sort(), ["s267", "s275"], "and what it sits under");
  // A gig in that category, with no practice area: bookkeeping, a chronology, a newsletter
  const gig = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id)
    values ($1, $2, $3, 1, 'Medical chronology', '{"task":"Build the chronology","categories":["s267"]}', 30000, 60000, 'open', now(), now() + interval '14 days', 'cat70g') returning id`, [org, att.id, pb])).id;
  await pool.query("update member_profiles set body = body || '{\"categories\":[\"s275\"],\"capacity_hours_week\":20}'::jsonb where person_id = $1 and side = 'freelancer'", [fNurse.id]);
  await pool.query("update member_profiles set body = body || '{\"categories\":[\"s327\"],\"capacity_hours_week\":20}'::jsonb where person_id = $1 and side = 'freelancer'", [fFamily.id]);
  const matches = async () => { await pool.query("select dela_gig_match_refresh($1)", [gig]); return (await pool.query("select person_id, fit, reasons from gig_matches where gig_id = $1", [gig])).rows as Array<Record<string, any>>; };
  // With the switch off nothing changes: both freelancers score the same, by hours and activity only
  let m = await matches();
  assertEquals(m.find((x) => x.person_id === fNurse.id)?.fit, m.find((x) => x.person_id === fFamily.id)?.fit, "off: categories play no part");
  await pool.query("update feature_switches set state = 'everyone' where key = 'gig_categories'");
  try {
    m = await matches();
    const nurse = m.find((x) => x.person_id === fNurse.id), fam = m.find((x) => x.person_id === fFamily.id);
    assert(nurse && nurse.reasons.includes("Works in Medical Chronology Creation"), "the freelancer in the gig's branch fits, and the reason says so: " + JSON.stringify(m));
    assert(!fam || fam.fit < nurse.fit - 25, "a freelancer outside the gig's categories no longer fits as well: " + JSON.stringify(m));
    // A gig with no categories is matched as before
    await pool.query("update gigs set public = public - 'categories' where id = $1", [gig]);
    m = await matches();
    assertEquals(m.find((x) => x.person_id === fNurse.id)?.fit, m.find((x) => x.person_id === fFamily.id)?.fit, "no categories on the gig: as before");
  } finally { await pool.query("update feature_switches set state = 'off' where key = 'gig_categories'"); }
});

Deno.test("bookmarks live in the website's own bookmark table: save, list, filter Talent, remove; nobody is told", async () => {
  const notes = async () => Number((await one("select count(*)::int n from notifications where person_id = $1", [fFamily.id])).n);
  const before = await notes();
  assertEquals((await call("GET", "/bookmarks", att.token)).body, { ok: true, on: true, people: [] }, "no bookmarks yet (the website answers 404 for none)");
  assertEquals((await call("POST", "/bookmarks/set", fNurse.token, { person: fFamily.id })).status, 403, "only members who hire bookmark freelancers");
  assertEquals((await call("POST", "/bookmarks/set", att.token, { person: att.id })).body.reason, "not_found", "only freelancers can be bookmarked");
  // A post the attorney liked on the website, and another member's bookmark: neither is a DELA bookmark of this attorney
  favs.push({ id: "1", userId: String(att.bd), ownerId: String(fNurse.bd), postId: "87", dataType: "20", featureId: "8", checked: "0" });
  favs.push({ id: "2", userId: "424242", ownerId: String(fNurse.bd), postId: "0", dataType: "10", featureId: "1", checked: "0" });
  const r = (await call("POST", "/bookmarks/set", att.token, { person: fFamily.id })).body;
  assertEquals([r.ok, r.bookmarked, r.duplicate], [true, true, undefined], JSON.stringify(r));
  const row = favs.find((x) => x.userId === String(att.bd) && x.postId === "0")!;
  assertEquals([row.ownerId, row.dataType, row.featureId, row.checked], [String(fFamily.bd), "10", "1", "1"], "written the way the website marks a bookmarked member");
  assertEquals((await call("POST", "/bookmarks/set", att.token, { person: fFamily.id })).body.duplicate, true, "asking twice makes one bookmark");
  assertEquals(favs.filter((x) => x.userId === String(att.bd) && x.postId === "0").length, 1);
  assertEquals((await call("GET", "/bookmarks", att.token)).body.people, [fFamily.id], "the liked post and the other member's bookmark are not in the list");
  assertEquals(await notes(), before, "the freelancer is not told");
  // Talent, bookmarked only
  const only = ((await call("GET", "/talent?bookmarked=1", att.token)).body.people as Array<Record<string, any>>).map((p) => p.person_id);
  assertEquals(only, [fFamily.id]);
  assertEquals(ids(await call("GET", "/talent?bookmarked=1&category=p39", att.token)), [], "with a category that does not fit, nobody");
  // The Bookmarks tab: names come with ?names=1, so a bookmarked freelancer who is not listed right now can still be shown
  const named = (await call("GET", "/bookmarks?names=1", att.token)).body;
  assertEquals([named.people, named.names.map((x: any) => x.person_id), typeof named.names[0].name, Object.keys(named.names[0]).sort()], [[fFamily.id], [fFamily.id], "string", ["name", "person_id"]], "names only: " + JSON.stringify(named.names));
  assertEquals((await call("GET", "/bookmarks", att.token)).body.names, undefined, "without names=1 nothing more is returned");
  // Step 74: tags and a private note on a bookmark, the member's own; filters by tag
  const noteOf = async (tok: string) => (await call("GET", "/bookmarks?notes=1", tok)).body.notes;
  assertEquals(await noteOf(att.token), { items: {}, tags: [], limits: { tags: 8, tag_length: 30, note_length: 1000 } }, "no tags or notes yet, and the limits come from settings");
  assertEquals((await call("POST", "/bookmarks/note", fNurse.token, { person: fFamily.id, tags: ["x"] })).status, 403, "only members who hire");
  assertEquals((await call("POST", "/bookmarks/note", att.token, { person: fNurse.id, tags: ["x"], note: "" })).body.reason, "not_bookmarked", "only on a freelancer the member bookmarked");
  assertEquals((await call("POST", "/bookmarks/note", att.token, { person: att.id, tags: ["x"] })).body.reason, "not_found");
  const saved = (await call("POST", "/bookmarks/note", att.token, { person: fFamily.id, tags: ["  Probate ", "probate", "Fast   replies", ""], note: "  Great with deadlines.  " })).body;
  assertEquals(saved, { ok: true, tags: ["Probate", "Fast replies"], note: "Great with deadlines." }, "trimmed; a tag written twice counts once");
  assertEquals((await call("POST", "/bookmarks/note", att.token, { person: fFamily.id, tags: ["Probate", "Fast replies"], note: "Great with deadlines." })).body, saved, "the same save twice changes nothing");
  assertEquals(Number((await one("select count(*)::int n from bookmark_notes where owner_id = $1", [att.id])).n), 1);
  assertEquals((await noteOf(att.token)).items[fFamily.id], { tags: ["Probate", "Fast replies"], note: "Great with deadlines." });
  assertEquals((await noteOf(att.token)).tags, ["Fast replies", "Probate"], "the tags in use, in A to Z order");
  assertEquals((await call("POST", "/bookmarks/note", att.token, { person: fFamily.id, tags: "abcdefghi".split("") })).body, { ok: false, reason: "too_many_tags", limit: 8 });
  assertEquals((await call("POST", "/bookmarks/note", att.token, { person: fFamily.id, tags: ["x".repeat(31)] })).body.reason, "tag_too_long");
  assertEquals((await call("POST", "/bookmarks/note", att.token, { person: fFamily.id, tags: [], note: "n".repeat(1001) })).body.reason, "note_too_long");
  const ssn = (await call("POST", "/bookmarks/note", att.token, { person: fFamily.id, tags: ["Probate"], note: "SSN 123-45-6789" })).body;
  assertEquals(ssn.ok, false, "sensitive data is not saved in a note: " + JSON.stringify(ssn));
  assertEquals((await noteOf(att.token)).items[fFamily.id].note, "Great with deadlines.", "a refused save leaves the note as it was");
  assertEquals(ids(await call("GET", "/talent?bookmarked=1&tag=PROBATE", att.token)), [fFamily.id], "the tag filter, whatever the capitals");
  assertEquals(ids(await call("GET", "/talent?bookmarked=1&tag=Nobody", att.token)), [], "a tag nobody has finds nobody");
  assertEquals(ids(await call("GET", "/talent?bookmarked=1&tag=Probate&category=p39", att.token)), [], "the tag and a category that does not fit: nobody");
  assertEquals(await notes(), before, "the freelancer is not told about tags or notes");
  // Another member never reads them, and the freelancer never does
  assertEquals((await call("GET", "/bookmarks?notes=1", fFamily.token)).status, 403);
  assertEquals(Number((await one("select count(*)::int n from bookmark_notes where owner_id <> $1", [att.id])).n), 0);
  await pool.query("update member_profiles set availability = 'unavailable' where person_id = $1 and side = 'freelancer'", [fFamily.id]);
  assertEquals(ids(await call("GET", "/talent?bookmarked=1", att.token)), [], "an unavailable freelancer leaves the search");
  assertEquals((await call("GET", "/bookmarks?names=1", att.token)).body.names.map((x: any) => x.person_id), [fFamily.id], "and is still named among the bookmarks, so the tab can show them as not available");
  await pool.query("update member_profiles set availability = 'available' where person_id = $1 and side = 'freelancer'", [fFamily.id]);
  // The website refuses: said plainly, and "bookmarked only" shows nobody instead of everybody
  favs403 = true;
  assertEquals((await call("GET", "/bookmarks", att.token)).body.reason, "bookmarks_not_allowed");
  assertEquals((await call("POST", "/bookmarks/set", att.token, { person: fNurse.id })).body.reason, "bookmarks_not_allowed");
  const refused = (await call("GET", "/talent?bookmarked=1", att.token)).body;
  assertEquals([refused.ok, refused.reason, refused.people], [false, "bookmarks_not_allowed", undefined]);
  favs403 = false;
  // Remove
  assertEquals((await call("POST", "/bookmarks/set", att.token, { person: fFamily.id, on: false })).body.bookmarked, false);
  assertEquals([favs.length, (await call("GET", "/bookmarks", att.token)).body.people], [2, []], "only Dela AI's own bookmark row was deleted");
  assertEquals((await call("GET", "/bookmarks?notes=1", att.token)).body.notes.items, {}, "with the bookmark gone, its tags and note are not shown");
  assertEquals((await one("select note from bookmark_notes where owner_id = $1 and person_id = $2", [att.id, fFamily.id])).note, "Great with deadlines.", "and they are kept, so they come back if the member bookmarks the freelancer again");
  assertEquals((await call("POST", "/bookmarks/set", att.token, { person: fFamily.id, on: false })).body.duplicate, true);
  await pool.query(`update settings set value = jsonb_set(value, '{on}', 'false') where key = 'bd.bookmarks'`);
  assertEquals([(await call("GET", "/bookmarks", att.token)).body.on, (await call("POST", "/bookmarks/set", att.token, { person: fFamily.id })).body.reason], [false, "bookmarks_off"], "the setting turns bookmarks off");
  await pool.query(`update settings set value = jsonb_set(value, '{on}', 'true') where key = 'bd.bookmarks'`);
});

Deno.test("subscription: what the member is billed comes from the website's records for that member only, and is never guessed", async () => {
  const sub = (await call("GET", "/subscription", att.token)).body;
  assertEquals([sub.ok, sub.exports_counted, sub.plan_source], [true, false, "staff_grant"], "exporting the member's own documents is not counted unless the setting says so");
  // Nothing on record: said as such, no dates or amounts
  assertEquals((await call("GET", "/subscription/billing", att.token)).body, { ok: true, has_account: false, membership: null, invoices: [] });
  billing = "some";
  const b = (await call("GET", "/subscription/billing", att.token)).body;
  assertEquals(b.membership, { status: "Active", cycle: "Monthly", amount_cents: 4900, next_due: "2026-12-05", started: "2026-01-05", plan_id: 12 });
  assertEquals(b.invoices.map((x: any) => [x.number, x.date, x.status, x.total_cents, x.paid, x.due]), [["INV-502", "2026-11-05", "Unpaid", 4900, "", "2026-11-05"], ["501", "2026-10-05", "Paid", 4900, "2026-10-05", "2026-10-05"]], "newest first; an unpaid invoice has no paid date");
  assert(!/admin only|4242|internal: gave|notes/.test(JSON.stringify(b)), "the website's admin notes never reach the member");
  // Asked with the member's own website number, never with a billing record number
  const asked = calls.filter((c) => c.startsWith("/api/v2/user/transactions"));
  assert(asked.length > 0);
  billing = "refuse";
  assertEquals((await call("GET", "/subscription/billing", att.token)).body, { ok: false, reason: "billing_not_allowed" });
  billing = "none";
  assertEquals((await call("GET", "/subscription/billing", "ds_test_nobody")).status, 401);
});

Deno.test("Talent comes a page at a time: the setting's size, the total, the next page, one order across pages", async () => {
  const get = async (q: string) => (await call("GET", "/talent?" + q, att.token)).body as Record<string, any>;
  const all = await get("limit=50");
  assert(all.total >= 3 && all.people.length === all.total, "with room for everyone, everyone comes: " + all.total);
  // The page size is a setting (10); nothing is cut off at 40 any more
  await pool.query("update settings set value = '2' where key = 'talent.page_size'");
  const p1 = await get(""), p2 = await get("offset=2");
  assertEquals([p1.people.length, p1.limit, p1.offset, p1.total, p2.offset], [2, 2, 0, all.total, 2]);
  assertEquals(p1.people.map((x: any) => x.person_id).concat(p2.people.map((x: any) => x.person_id)), all.people.slice(0, 2 + p2.people.length).map((x: any) => x.person_id), "the pages follow each other in the same order, with nobody twice");
  await pool.query("update settings set value = '10' where key = 'talent.page_size'");
  assertEquals((await get("")).limit, 10);
  // Sorting happens before the pages are cut, so page 2 continues page 1
  const byName = (await get("limit=50&sort=name")).people.map((x: any) => String(x.name).toLowerCase());
  assertEquals(byName, [...byName].sort(), "name order");
  const n1 = await get("limit=1&sort=name"), n2 = await get("limit=1&offset=1&sort=name");
  assertEquals([String(n1.people[0].name).toLowerCase(), String(n2.people[0].name).toLowerCase()], byName.slice(0, 2));
  assertEquals([(await get("limit=500")).limit, (await get("limit=0")).limit, (await get("offset=-5")).offset, (await get("sort=drop")).ok], [50, 1, 0, true], "limits are kept between 1 and 50, and an unknown order is ignored");
  assertEquals((await get("offset=100000")).people, [], "past the end: nobody, no error");
  // A filter narrows the total too
  const cat = await get("category=p39&limit=50");
  assert(cat.total === cat.people.length && cat.total < all.total);
});

Deno.test("the website refuses or answers with nothing: the lists stay as they were", async () => {
  site = "refuse";
  const a = (await call("POST", "/admin/categories/refresh", team.token)).status;
  assertEquals(a, 403, "a reviewer cannot refresh; owners and support can");
  await pool.query("update staff_roles set role = 'support' where person_id = $1", [team.id]);
  const r = (await call("POST", "/admin/categories/refresh", team.token)).body.data;
  assertEquals([r.ok, r.reason, r.error], [false, "website_refused", "not_allowed"]);
  site = "empty";
  assertEquals((await call("POST", "/admin/categories/refresh", team.token)).body.data.reason, "no_top_categories");
  assertEquals(((await call("GET", "/categories", att.token)).body.tops as unknown[]).length, 2, "still the last good copy");
  const adm = (await call("GET", "/admin/categories", team.token)).body.data;
  assertEquals([adm.tops, adm.subs, adm.subsubs, adm.push], [2, 3, 3, false]);
  assertEquals([adm.syncs[0].ok, adm.syncs[0].error, adm.syncs[1].error], [false, "no_top_categories", "not_allowed"]);
  assertEquals((await call("GET", "/admin/categories", fNurse.token)).status, 403);
  assert(await one("select 1 x from audit_log where action = 'categories_refreshed' and actor_id = $1", [team.id]), "the team's refresh is in the audit log");
  site = "ok";
});

Deno.test("a category removed from the website stops counting; a stale copy queues a refresh", async () => {
  const keep = SUBS.splice(SUBS.findIndex((x) => x.service_id === "275"), 1);
  assertEquals((await call("POST", "/admin/categories/refresh", team.token)).body.data.ok, true);
  assertEquals((await call("GET", "/talent?category=s275", att.token)).body.reason, "category_gone");
  assert(!ids(await call("GET", "/talent?category=p39", att.token)).includes(fNurse.id), "the freelancer no longer shows under it");
  SUBS.push(...keep);
  await pool.query("update bd_category_syncs set at = at - interval '2 days'");
  await call("GET", "/categories", att.token);
  assert(await one("select 1 x from jobs where kind = 'categories_sync' and status in ('queued', 'delayed')"), "a refresh job waits");
  const job = (await one("select id from jobs where kind = 'categories_sync' and status in ('queued', 'delayed') order by created_at desc limit 1")).id;
  await pool.query("update jobs set run_at = now() - interval '1 second' where id = $1", [job]);
  const w = await handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), deps);
  assertEquals(w.status, 200);
  assertEquals((await call("GET", "/categories", att.token)).body.stale, false, "the job copied them again");
  assert(ids(await call("GET", "/talent?category=s275", att.token)).includes(fNurse.id), "back on the website, back in search");
});

Deno.test("the website listing gets categories only when the setting is on", async () => {
  assertEquals(await rpc("dela_categories_bd", { p_keys: ["s327", "s275"] }), { on: false, profession_id: "40", services: "327,275" });
  await pool.query("update settings set value = 'true' where key = 'bd.push_categories'");
  assertEquals(((await rpc("dela_categories_bd", { p_keys: ["s275"] })) as Record<string, unknown>).on, true);
  await pool.query("update settings set value = 'false' where key = 'bd.push_categories'");
});

// Step 128 (Services & skills on the freelancer Profile): a freelancer picks one main category, then specialties and tasks under it
const savedOf = async (m: M, side = "freelancer") => (await one("select body->'categories' c, body->>'category_top' t from member_profiles where person_id = $1 and side = $2", [m.id, side]));
// The website's "Attorneys" (a top with nothing under it), added for a test and removed after it only if the test added it
const addP49 = async () => (await pool.query("insert into bd_categories (key, kind, bd_id, top_key, name) values ('p49', 'top', 49, 'p49', 'Attorneys') on conflict (key) do nothing returning key")).rows.length > 0;
const dropP49 = async (made: boolean) => { if (made) await pool.query("delete from bd_categories where key = 'p49'"); };
// Switches set for a test and put back as they were after it
async function switchesFor(states: Record<string, string>) {
  const was = (await pool.query("select key, state from feature_switches where key = any($1)", [Object.keys(states)])).rows;
  for (const [k, v] of Object.entries(states)) await pool.query("update feature_switches set state = $2 where key = $1", [k, v]);
  return async () => { for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]); };
}
const settingOf = async (k: string) => (await pool.query("select value from settings where key = $1", [k])).rows[0]?.value;
async function listingPut(m: M) {
  updates.length = 0;
  for (let i = 0; i < 3 && !updates.some((u) => u.user_id === String(m.bd)); i++) {
    await pool.query("update jobs set run_at = now() where status in ('queued', 'delayed')");
    await handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), deps);
  }
  return updates.find((u) => u.user_id === String(m.bd));
}
async function saveCats(m: M, category_top: unknown, categories: string[]) {
  const cur = (await call("GET", "/profile", m.token)).body;
  const r = (await call("POST", "/profile/save", m.token, { body: { ...cur.body, category_top, categories }, version: cur.version, directory: false })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  return await savedOf(m);
}

Deno.test("step 128: a save keeps a real main category, cleans a wrong one, fills an empty one, and puts its picks first", async () => {
  // A top category with nothing under it (the website's "Attorneys") is not a freelancer's main category
  const p49 = await addP49();
  const restore = await switchesFor({ skills_layout: "everyone", bd_profile_sync: "off" });
  const pushWas = await settingOf("bd.push_categories");
  const fMain = await member(6, "fl_free");
  try {
    assertEquals(await saveCats(fMain, "p39", ["s327", "s275", "s308"]), { t: "p39", c: ["s275", "s327", "s308"] }, "a real main category is kept, its picks first");
    assertEquals(await saveCats(fMain, "p39", []), { t: "p39", c: [] }, "a main category alone, before any specialty");
    assertEquals(await saveCats(fMain, "p49", []), { t: "", c: [] }, "a top with no categories under it is cleaned");
    assertEquals(await saveCats(fMain, "p77", []), { t: "", c: [] }, "a top the website does not have is cleaned");
    assertEquals(await saveCats(fMain, "s308", ["s308"]), { t: "p40", c: ["s308"] }, "a key that is not a top is cleaned, then the first pick's top is used");
    assertEquals(await saveCats(fMain, "", ["s327", "s275"]), { t: "p40", c: ["s327", "s275"] }, "no main category: the first pick's top");
    assertEquals(await saveCats(fMain, "", ["s275", "s327", "s267"]), { t: "p39", c: ["s275", "s267", "s327"] }, "the main category's picks first, each group in its order");
    assertEquals(await saveCats(fMain, "p49", ["s327", "s275"]), { t: "p40", c: ["s327", "s275"] }, "a refused top with picks becomes the first pick's top");
    assertEquals(await saveCats(fMain, "p40", ["s275", "s309", "s267", "s327"]), { t: "p40", c: ["s309", "s327", "s275", "s267"] });
    // AI review 94: DELA's list cannot be read during a save: the main category saved before is kept, not the one sent
    const curF = (await call("GET", "/profile", fMain.token)).body;
    await pool.query("alter function dela_categories() rename to dela_categories_gone");
    try {
      const rf = (await call("POST", "/profile/save", fMain.token, { body: { ...curF.body, category_top: "p49", categories: [] }, version: curF.version, directory: false })).body;
      assertEquals(rf.ok, true, JSON.stringify(rf));
    } finally { await pool.query("alter function dela_categories_gone() rename to dela_categories"); }
    assertEquals(await savedOf(fMain), { t: "p40", c: [] }, "the saved main category is kept, not the one sent");
    // The website listing gets the main category as its profession, from the first pick
    await pool.query("update feature_switches set state = 'everyone' where key = 'bd_profile_sync'");
    await pool.query("update settings set value = 'true' where key = 'bd.push_categories'");
    const cur = (await call("GET", "/profile", fMain.token)).body;
    const r = (await call("POST", "/profile/save", fMain.token, { body: { ...cur.body, category_top: "p39", categories: ["s327", "s275"] }, version: cur.version, directory: true })).body;
    assertEquals(r.bd_state, "waiting", JSON.stringify(r));
    const put = await listingPut(fMain);
    assert(put, "the worker updated the listing");
    assertEquals([put.profession_id, put.services], ["39", "275,327"], "the listing's profession is the main category");
    assert(!("category_top" in put), "the main category is not a listing box of its own");
    // AI review 86: a main category with no picks under it still is the listing's profession, not an older pick's top
    const cur2 = (await call("GET", "/profile", fMain.token)).body;
    const r2 = (await call("POST", "/profile/save", fMain.token, { body: { ...cur2.body, category_top: "p39", categories: ["s327"] }, version: cur2.version, directory: true })).body;
    assertEquals(r2.ok, true, JSON.stringify(r2));
    assertEquals(await savedOf(fMain), { t: "p39", c: ["s327"] }, "the main category is kept with a pick only elsewhere");
    const put2 = await listingPut(fMain);
    assert(put2, "the worker updated the listing again");
    assertEquals([put2.profession_id, put2.services], ["39", "327"], "the listing shows the main category the member chose");
    // AI review 89: a main category saved with no picks yet still becomes the listing's profession; its services are left alone
    const cur3 = (await call("GET", "/profile", fMain.token)).body;
    const r3 = (await call("POST", "/profile/save", fMain.token, { body: { ...cur3.body, category_top: "p40", categories: [] }, version: cur3.version, directory: true })).body;
    assertEquals(r3.ok, true, JSON.stringify(r3));
    assertEquals(await savedOf(fMain), { t: "p40", c: [] });
    const put3 = await listingPut(fMain);
    assert(put3, "the worker updated the listing with the main category alone");
    assertEquals(put3.profession_id, "40", "the listing's profession is the new main category");
    assert(!("services" in put3), "the listing's services are not sent when there are no picks");
    // AI review 94: with the categories setting off (and no two-way match), the main category alone is not sent either
    await pool.query("update settings set value = 'false' where key = 'bd.push_categories'");
    const cur4 = (await call("GET", "/profile", fMain.token)).body;
    const r4 = (await call("POST", "/profile/save", fMain.token, { body: { ...cur4.body, category_top: "p39", categories: [], city: "Reno" }, version: cur4.version, directory: true })).body;
    assertEquals(r4.ok, true, JSON.stringify(r4));
    const put4 = await listingPut(fMain);
    assert(put4, "the save is sent");
    assert(!("profession_id" in put4) && !("services" in put4), "nothing about categories goes to the listing: " + JSON.stringify(put4));
    // AI review 97: the push checks the main category again: one the list does not hold is never sent as the profession
    await pool.query("update settings set value = 'true' where key = 'bd.push_categories'");
    await pool.query("update member_profiles set body = body || '{\"category_top\": \"p49\"}' where person_id = $1 and side = 'freelancer'", [fMain.id]);
    const cur5 = (await call("GET", "/profile", fMain.token)).body;
    await pool.query("alter function dela_categories() rename to dela_categories_gone");
    try {
      const r5 = (await call("POST", "/profile/save", fMain.token, { body: { ...cur5.body, categories: [], city: "Ogden" }, version: cur5.version, directory: true })).body;
      assertEquals(r5.ok, true, JSON.stringify(r5));
    } finally { await pool.query("alter function dela_categories_gone() rename to dela_categories"); }
    assertEquals((await savedOf(fMain)).t, "p49", "kept while the list could not be read");
    const put5 = await listingPut(fMain);
    assert(put5, "the save is sent");
    assert(!("profession_id" in put5), "a main category the list does not hold is not sent: " + JSON.stringify(put5));
    // AI review 100: a valid main category is not sent either while the list cannot be read when the update goes out
    await pool.query("update member_profiles set body = body || '{\"category_top\": \"p39\"}' where person_id = $1 and side = 'freelancer'", [fMain.id]);
    const cur6 = (await call("GET", "/profile", fMain.token)).body;
    const r6 = (await call("POST", "/profile/save", fMain.token, { body: { ...cur6.body, categories: [], city: "Provo" }, version: cur6.version, directory: true })).body;
    assertEquals(r6.ok, true, JSON.stringify(r6));
    assertEquals((await savedOf(fMain)).t, "p39");
    await pool.query("alter function dela_categories() rename to dela_categories_gone");
    let put6;
    try { put6 = await listingPut(fMain); } finally { await pool.query("alter function dela_categories_gone() rename to dela_categories"); }
    assert(put6, "the save is sent");
    assert(!("profession_id" in put6), "no profession while the list cannot be read: " + JSON.stringify(put6));
  } finally {
    await restore();
    await pool.query("update settings set value = $1 where key = 'bd.push_categories'", [pushWas ?? "false"]);
    await dropP49(p49);
  }
  // Attorneys never keep one
  const a = (await call("GET", "/profile", att.token)).body;
  assertEquals(a.body.category_top, "");
  assertEquals((await call("POST", "/profile/save", att.token, { body: { ...a.body, category_top: "p39", categories: ["s331"] }, version: a.version, directory: false })).body.ok, true);
  assertEquals(await savedOf(att, "attorney"), { t: "", c: [] });
});

Deno.test("step 128: the profile shows a main category when none is saved: the first pick's top, else the listing's profession", async () => {
  const fShow = await member(7, "fl_free"), fList = await member(8, "fl_free");
  const p49 = await addP49();
  const restore = await switchesFor({ skills_layout: "everyone" });
  // nothing kept from an earlier test; a short wait for the website, so the slow-website check needs no timing luck
  mainTopForget(300);
  try {
  const gets = (m: M) => calls.filter((c) => c === "/api/v2/user/get/" + m.bd).length;
  const shown = async (m: M) => (await call("GET", "/profile", m.token)).body.body.category_top;
  // photo_listing_off: the profile page does not read the listing photo, so every website read below is the main category's
  await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'freelancer', $2, '{}', 50)", [fShow.id, { first_name: "Show", photo_listing_off: true, categories: ["s327", "s275"] }]);
  listings[fShow.bd] = { profession_id: "39" };
  let before = gets(fShow);
  assertEquals(await shown(fShow), "p40", "the first pick's top, not the listing's");
  assertEquals(gets(fShow), before, "picks settle it without asking the website");
  assertEquals((await savedOf(fShow)).t, null, "shown, not saved");
  await pool.query("update member_profiles set body = body || '{\"category_top\": \"p39\"}' where person_id = $1 and side = 'freelancer'", [fShow.id]);
  before = gets(fShow);
  assertEquals(await shown(fShow), "p39", "a saved main category is kept");
  assertEquals(gets(fShow), before);
  // No picks: the profession on the website listing, when it is a main category a freelancer may have
  await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'freelancer', $2, '{}', 50)", [fList.id, { first_name: "List", photo_listing_off: true }]);
  listings[fList.bd] = { profession_id: "39" };
  assertEquals(await shown(fList), "p39", "the listing's profession");
  assertEquals((await savedOf(fList)).t, null, "shown, not saved");
  // AI review 86: opening the Profile again does not ask the website again for a while
  before = gets(fList);
  listings[fList.bd] = { profession_id: "40" };
  assertEquals(await shown(fList), "p39", "the answer kept from the first look");
  assertEquals(await shown(fList), "p39");
  assertEquals(gets(fList), before, "the website is not asked on every load");
  mainTopForget();
  assertEquals(await shown(fList), "p40", "asked again once the kept answer is forgotten");
  // A website that hangs: the page still opens, without a main category, within the wait (300 ms here)
  mainTopForget(); listingWait = 4000;
  const t0 = Date.now();
  try {
    assertEquals(await shown(fList), "", "a slow website leaves the main category empty");
    assert(Date.now() - t0 < 3500, "the page does not wait for the slow website (" + (Date.now() - t0) + " ms)");
  } finally { listingWait = 0; }
  // Let the slow answer arrive before the test ends, so no timer is left running
  await new Promise((r) => setTimeout(r, Math.max(0, 4200 - (Date.now() - t0))));
  assertEquals(await shown(fList), "", "the slow answer is kept too, so a slow website is not asked on every load");
  mainTopForget();
  listings[fList.bd] = { profession_id: "49" };
  assertEquals(await shown(fList), "", "a profession with nothing under it");
  listings[fList.bd] = { profession_id: "77" }; mainTopForget();
  assertEquals(await shown(fList), "", "a profession the copy does not have");
  // AI review 100: DELA's own list cannot be read: nothing is shown, and nothing kept, so the next load asks again
  listings[fList.bd] = { profession_id: "39" }; mainTopForget();
  await pool.query("alter function dela_categories() rename to dela_categories_gone");
  try { assertEquals(await shown(fList), "", "the list cannot be read"); } finally { await pool.query("alter function dela_categories_gone() rename to dela_categories"); }
  assertEquals(await shown(fList), "p39", "asked again once the list reads");
  mainTopForget();
  listings[fList.bd] = { profession_id: "" }; mainTopForget();
  assertEquals(await shown(fList), "");
  delete listings[fList.bd]; mainTopForget();
  assertEquals(await shown(fList), "", "the website does not find the member");
  site = "refuse"; mainTopForget();
  try { assertEquals((await call("GET", "/profile", fList.token)).body.ok, true, "a website refusal does not stop the page"); } finally { site = "ok"; }
  // The member saves the page as shown: the main category is kept
  listings[fList.bd] = { profession_id: "39" }; mainTopForget();
  const cur = (await call("GET", "/profile", fList.token)).body;
  assertEquals((await call("POST", "/profile/save", fList.token, { body: cur.body, version: cur.version, directory: false })).body.ok, true);
  assertEquals(await savedOf(fList), { t: "p39", c: [] });
  // An attorney never gets one, even with one in the stored profile
  await pool.query("update member_profiles set body = body || '{\"category_top\": \"p39\"}' where person_id = $1 and side = 'attorney'", [att.id]);
  assertEquals(await shown(att), "");
  } finally {
    mainTopForget(3000);
    await restore();
    await dropP49(p49);
    delete listings[fShow.bd]; delete listings[fList.bd];
  }
});

// AI review 94: with the switch skills_layout off, the profile and the listing work exactly as before step 128
Deno.test("step 128: with the switch off, no main category is shown, chosen or sent", async () => {
  const restore = await switchesFor({ skills_layout: "off", bd_profile_sync: "everyone" });
  const pushWas = await settingOf("bd.push_categories");
  await pool.query("update settings set value = 'true' where key = 'bd.push_categories'");
  const fOff = await member(9, "fl_free");
  mainTopForget();
  try {
    // No picks and a listing profession: nothing is filled in, and the website is not asked for it
    await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'freelancer', $2, '{}', 50)", [fOff.id, { first_name: "Off", photo_listing_off: true }]);
    listings[fOff.bd] = { profession_id: "39" };
    const before = calls.filter((c) => c === "/api/v2/user/get/" + fOff.bd).length;
    let cur = (await call("GET", "/profile", fOff.token)).body;
    assertEquals(cur.body.category_top, "", "no main category on the older picker");
    assertEquals(calls.filter((c) => c === "/api/v2/user/get/" + fOff.bd).length, before, "the website is not asked for one");
    // A save keeps the picks in their order and keeps no main category; the listing's profession is the first pick's top
    let r = (await call("POST", "/profile/save", fOff.token, { body: { ...cur.body, category_top: "p39", categories: ["s327", "s275"] }, version: cur.version, directory: true })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    assertEquals(await savedOf(fOff), { t: "", c: ["s327", "s275"] }, "the picks are not reordered, and no main category is kept");
    const put = await listingPut(fOff);
    assert(put, "the worker updated the listing");
    assertEquals([put.profession_id, put.services], ["40", "327,275"], "the first pick's top and the picks in their order, as before step 128");
    // A main category chosen while the switch was on, then no picks: it is not sent as the profession, and the save drops it
    await pool.query("update member_profiles set body = body || '{\"category_top\": \"p39\"}' where person_id = $1 and side = 'freelancer'", [fOff.id]);
    cur = (await call("GET", "/profile", fOff.token)).body;
    assertEquals(cur.body.category_top, "p39", "shown as stored; the older picker does not show it");
    r = (await call("POST", "/profile/save", fOff.token, { body: { ...cur.body, categories: [], city: "Boise" }, version: cur.version, directory: true })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    const put2 = await listingPut(fOff);
    assert(put2, "the save is sent");
    assert(!("profession_id" in put2), "no profession from a main category the member cannot see: " + JSON.stringify(put2));
    assertEquals(await savedOf(fOff), { t: "", c: [] });
  } finally {
    await restore();
    await pool.query("update settings set value = $1 where key = 'bd.push_categories'", [pushWas ?? "false"]);
    delete listings[fOff.bd];
  }
});

Deno.test("step 69: community. Discussions inside Dela AI by audience, articles on the profile, Recent activity on Home", async () => {
  const get = (path: string, m: M) => call("GET", path, m.token).then((r) => r.body);
  const post = (path: string, m: M, body: Record<string, unknown>) => call("POST", path, m.token, body).then((r) => r.body);
  // Off until the switch is on
  assertEquals((await get("/community", att)).on, false);
  assertEquals((await get("/community/feed", att)).on, false);
  assertEquals((await get("/freelancers/profile?person=" + fNurse.id, att)).articles, undefined);
  await pool.query("update feature_switches set state = 'everyone' where key in ('community', 'hide_last_names')");
  try {
    // Boards by audience
    assertEquals((await get("/community", att)).boards.map((b: any) => b.key), ["everyone", "attorneys", "help"]);
    assertEquals((await get("/community", fNurse)).boards.map((b: any) => b.key), ["everyone", "freelancers", "help"]);
    assertEquals((await get("/community", team)).boards.length, 4, "the Lawfecta Team reads every board");
    assertEquals((await get("/community/topics?board=freelancers", att)).reason, "not_found", "an attorney cannot open the freelancers' board");
    assertEquals((await get("/community/topics?board=attorneys", fNurse)).reason, "not_found", "a freelancer cannot open the attorneys' board");
    assertEquals((await post("/community/post", att, { board: "freelancers", title: "Let me in", body: "Hello", request_id: "c0" })).reason, "not_found");
    assertEquals((await post("/community/post", fNurse, { board: "everyone", title: "Hi", body: "x", request_id: "c0" })).reason, "title_needed");
    // A freelancer starts a topic: contact details are taken out, sensitive data is refused, a retry makes one topic
    const t1 = await post("/community/post", fNurse, { board: "freelancers", title: "How do you price a chronology?", body: "I charge per page. Write to me at nurse@example.com or 512-555-0100 to compare notes.", request_id: "c1" });
    assertEquals([t1.ok, !!t1.removed, t1.removed.words.includes("an email address")], [true, true, true], JSON.stringify(t1));
    assertEquals((await post("/community/post", fNurse, { board: "freelancers", title: "How do you price a chronology?", body: "again", request_id: "c1" })).duplicate, true);
    assert(["sensitive_data", "looks_like_client_info"].includes((await post("/community/post", fNurse, { board: "freelancers", title: "A client file", body: "Her SSN is 123-45-6789.", request_id: "c2" })).reason), "sensitive data is stopped before a post is saved");
    assertEquals((await pool.query("select count(*)::int n from community_topics where title = 'A client file'")).rows[0].n, 0);
    let topic = await get("/community/topic?id=" + t1.id, fFamily);
    assert(!/nurse@example|555-0100/.test(JSON.stringify(topic)) && topic.topic.body.includes("[removed]"), "nobody reads the contact details");
    assertEquals(topic.topic.author.name, "F " + String(fNurse.bd).slice(0, 1) + ".", "another freelancer sees the short name");
    assertEquals((await get("/community/topic?id=" + t1.id, fNurse)).topic.author.name, "F " + fNurse.bd, "the author sees their own full name");
    assertEquals((await get("/community/topic?id=" + t1.id, att)).reason, "not_found", "an attorney cannot open a topic of the freelancers' board by its address");
    // Replies, with a notice to the topic's author
    const r1 = await post("/community/reply", fFamily, { topic_id: t1.id, body: "Per hour here, with a cap.", request_id: "r1" });
    assertEquals(r1.ok, true);
    assertEquals((await post("/community/reply", att, { topic_id: t1.id, body: "Me too", request_id: "r2" })).reason, "not_found");
    assert((await pool.query("select 1 from notifications where person_id = $1 and title = 'New reply in your discussion'", [fNurse.id])).rowCount, "the author is told about a reply");
    assertEquals((await get("/community/topics?board=freelancers", fNurse)).topics.map((x: any) => [x.title, x.replies, x.mine]), [["How do you price a chronology?", 1, true]]);
    // An attorney posts in Everyone and is shown by first name and last initial
    const t2 = await post("/community/post", att, { board: "everyone", title: "What makes a good handoff?", body: "Tell me what you wish attorneys wrote down.", request_id: "c3" });
    assertEquals((await get("/community/topic?id=" + t2.id, fNurse)).topic.author.name, "Ann A.", "an attorney is shown by first name and last initial");
    // Report and removal: a member reports, only the Team removes, with a reason; the author is told; members no longer see it
    assertEquals((await post("/community/report", fNurse, { reply_id: r1.id, reason: "Off topic" })).ok, true);
    assertEquals((await post("/community/moderate", fNurse, { reply_id: r1.id, reason: "I do not like it" })).error, "forbidden");
    assertEquals((await get("/community", team)).open_reports, 1);
    assertEquals((await post("/community/moderate", team, { reply_id: r1.id, reason: "" })).reason, "reason_needed");
    assertEquals((await post("/community/moderate", team, { reply_id: r1.id, reason: "Not about the topic" })).ok, true);
    topic = await get("/community/topic?id=" + t1.id, fNurse);
    assertEquals(topic.replies.length, 0, "a removed reply is gone for members");
    assertEquals((await get("/community/topic?id=" + t1.id, team)).replies[0].removed_reason, "Not about the topic", "the Team still sees it, with the reason");
    assert((await pool.query("select 1 from notifications where person_id = $1 and title = 'A post of yours was removed' and body like '%Not about the topic%'", [fFamily.id])).rowCount, "the author is told why");
    assertEquals((await get("/community", team)).open_reports, 0);
    // The daily allowance
    await pool.query("update settings set value = '1' where key = 'community.topics_per_day'");
    assertEquals((await post("/community/post", fNurse, { board: "everyone", title: "A second topic today", body: "Hello", request_id: "c4" })).reason, "too_many_today");
    await pool.query("update settings set value = '5' where key = 'community.topics_per_day'");

    // Articles on the profile: published ones only, cleaned, never a link to the website page
    const prof = await get("/freelancers/profile?person=" + fNurse.id, att);
    assertEquals(prof.articles.map((a: any) => [a.title, a.at]), [["How I build a medical chronology", "2026-11-01"]]);
    assert(prof.articles[0].text.startsWith("Start with the intake notes.") && !/nurse@example|nursesite/.test(JSON.stringify(prof.articles)), "an article is shown without contact details: " + prof.articles[0].text);
    assertEquals([prof.articles_ok, prof.articles_write, prof.articles_manage, prof.articles_min_plan], [true, "", "", ""], "only the author gets the links to write one");
    // Fix (Stacey 2026-12-01): the button pointed to the website dashboard (/account/home), which now sends members to /dela.
    // It opens the website's own article pages, and only for a plan the website lets add a Community Article.
    const free = await get("/freelancers/profile?person=" + fNurse.id, fNurse);
    assertEquals([free.articles_write, free.articles_manage, free.articles_min_plan, free.articles_upgrade], ["", "", "Plus", "/account/upgrade"], "Free cannot write one on the website: the author is told which plan can, with the website's upgrade page");
    await pool.query("update side_profiles set plan_code = 'fl_plus' where person_id = $1 and side = 'freelancer'", [fNurse.id]);
    const plus = await get("/freelancers/profile?person=" + fNurse.id, fNurse);
    assertEquals([plus.articles_write, plus.articles_manage, plus.articles_min_plan], ["/account/articles/add", "/account/articles/view", ""], "Plus gets the website's write and manage pages");
    assertEquals(plus.articles_upgrade, "", "no upgrade button when they can write");
    // The same links on the profile editor's "Your articles" card (Stacey 2026-12-01)
    const ed = await get("/profile", fNurse);
    assertEquals([ed.articles_on, ed.articles_write, ed.articles_manage, ed.articles_min_plan], [true, "/account/articles/add", "/account/articles/view", ""], "the editor card gets the write and manage pages");
    assertEquals((await get("/profile", att)).articles_on, false, "no articles card for an attorney");
    assertEquals((await get("/freelancers/profile?person=" + fNurse.id, att)).articles_write, "", "still none for someone else");
    // A plan given by the Lawfecta Team in DELA while the website plan is Free (3): the website refuses, so no button
    const signIn = (plan: string) => pool.query("select dela_audit('member', $1, 'sign_in', 'session', 'test', $2::jsonb, '')", [fNurse.id, JSON.stringify({ side: "freelancer", bd_plan_id: plan, plan_mapped: true })]);
    await signIn("3");
    const teamPlan = await get("/freelancers/profile?person=" + fNurse.id, fNurse);
    assertEquals([teamPlan.articles_write, teamPlan.articles_min_plan, teamPlan.articles_upgrade], ["", "Plus", "/account/upgrade"], "Dela AI Plus but website Free: told to upgrade on the website");
    const edFree = await get("/profile", fNurse);
    assertEquals([edFree.articles_on, edFree.articles_write, edFree.articles_min_plan, edFree.articles_upgrade], [true, "", "Plus", "/account/upgrade"], "the editor card follows the website plan too");
    await signIn("7");
    assertEquals((await get("/freelancers/profile?person=" + fNurse.id, fNurse)).articles_write, "/account/articles/add", "after upgrading on the website (signed in with plan 7) the button is back");
    await pool.query("update settings set value = '[]' where key = 'bd.articles_plans'");
    await pool.query("update side_profiles set plan_code = 'fl_free' where person_id = $1 and side = 'freelancer'", [fNurse.id]);
    assertEquals((await get("/freelancers/profile?person=" + fNurse.id, fNurse)).articles_write, "/account/articles/add", "an empty plan list lets every freelancer write");
    await pool.query("update settings set value = '[\"fl_plus\", \"fl_pro\", \"fl_business\"]' where key = 'bd.articles_plans'");

    // Step 112: "Your promotions" on the editor and the add button on the own profile, behind the switch fl_promotions
    assertEquals((await get("/profile", fNurse)).promotions_on, false, "switch off: no promotions card");
    assertEquals((await get("/freelancers/profile?person=" + fNurse.id, fNurse)).promotions_own, undefined, "switch off: no promotion links on the own profile");
    await pool.query("update feature_switches set state = 'everyone' where key = 'fl_promotions'");
    let pe = await get("/profile", fNurse);
    assertEquals([pe.promotions_on, pe.promotions_can_write, pe.promotions_min_plan, pe.promotions_upgrade], [true, false, "Pro", "/account/upgrade"], "Free in Dela AI, Plus on the website: told Pro adds promotions");
    await pool.query("update side_profiles set plan_code = 'fl_pro' where person_id = $1 and side = 'freelancer'", [fNurse.id]);
    assertEquals((await get("/profile", fNurse)).promotions_can_write, false, "Dela AI Pro but the website plan is Plus (7): the website would refuse, so no button");
    await signIn("8");
    pe = await get("/profile", fNurse);
    // Step 112b: promotions are written in DELA; the website's member pages are never sent
    assertEquals([pe.promotions_can_write, pe.promotions_write, pe.promotions_manage, pe.promotions_min_plan], [true, "", "", ""], "Pro on both: may add in Dela AI, no website pages");
    const own = await get("/freelancers/profile?person=" + fNurse.id, fNurse);
    assertEquals([own.promotions_own, own.promotions_can_write, own.promotions_write], [true, true, ""], "the own profile page may add from its Promotions tab, with no website link");
    const other = await get("/freelancers/profile?person=" + fNurse.id, att);
    assertEquals([other.promotions_own, other.promotions_can_write], [undefined, undefined], "an attorney viewing the profile gets no add button");
    assertEquals((await get("/profile", att)).promotions_on, false, "no promotions card for an attorney");
    await pool.query("update feature_switches set state = 'off' where key = 'fl_promotions'");
    await pool.query("update side_profiles set plan_code = 'fl_free' where person_id = $1 and side = 'freelancer'", [fNurse.id]);

    // Recent activity: read from the website once, kept, people without a DELA workspace left out, freelancers see articles only
    feedPosts = [
      { post_id: "20", data_id: "15", user_id: String(fNurse.bd), post_status: "1", post_title: "Five intake mistakes", post_content: "<p>The first one is skipping the conflict check.</p>", post_live_date: "20261118090000" },
      { post_id: "21", data_id: "7", user_id: String(fFamily.bd), post_status: "1", post_title: "10% off the first project", post_content: "Call 512-555-0199", post_promo: "FIRST10", post_expire_date: "20991231", post_live_date: "20261119090000" },
      { post_id: "22", data_id: "7", user_id: String(fFamily.bd), post_status: "1", post_title: "Expired offer", post_content: "", post_expire_date: "20200101", post_live_date: "20261120090000" },
      { post_id: "23", data_id: "15", user_id: "424242", post_status: "1", post_title: "From someone not in Dela AI", post_content: "", post_live_date: "20261120090000" },
      { post_id: "24", data_id: "15", user_id: String(fNone.bd), post_status: "0", post_title: "A draft", post_content: "", post_live_date: "20261120090000" }];
    feedCalls = 0;
    const feed = await get("/community/feed", att);
    assertEquals(feed.items.map((x: any) => [x.kind, x.title, x.name]), [["promotion", "10% off the first project", "F " + String(fFamily.bd).slice(0, 1) + "."], ["article", "Five intake mistakes", "F " + String(fNurse.bd).slice(0, 1) + "."]], JSON.stringify(feed.items));
    assert(!JSON.stringify(feed).includes("555-0199") && !JSON.stringify(feed).includes("bd_member"), "no contact details and no website member number in the feed");
    assertEquals((await get("/community/feed", fNone)).items.map((x: any) => x.kind), ["article"], "freelancers see articles, not other freelancers' promotions");
    await get("/community/feed", att);
    assertEquals(feedCalls, 2, "the website was read once for each post type, not on every page load");
    // The website stops answering: the last good copy stays
    await pool.query("update community_feed_cache set fetched_at = now() - interval '2 hours'");
    site = "refuse";
    const stale = await get("/community/feed", att);
    assertEquals([stale.items.length, stale.website_ok], [2, false], "the last good copy is shown when the website does not answer");
    site = "ok";
  } finally { site = "ok"; await pool.query("update feature_switches set state = 'off' where key in ('community', 'hide_last_names')"); }
});

Deno.test("teardown", async () => {
  if (siteUrl !== null) await pool.query("update settings set value = $1 where key = 'site.url'", [JSON.stringify(siteUrl)]);
  await pool.end();
});
