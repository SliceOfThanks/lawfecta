// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/claim_in_dela_test.ts
// Step 101: the public claim page through the real api, with a stand-in website and a stand-in Brevo.
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { claimPick, claimPrepareCheck, handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const RUN = Date.now() % 100000;
const KEY = "site-test-key";
const BASE = await numberBlock();
let siteDown = false;
const members = new Map<number, Record<string, unknown>>();
const updates: Array<{ id: number; fields: Record<string, string> }> = [];
const mails: Array<{ to: string; subject: string; text: string }> = [];
const listing = (k: number, extra: Record<string, unknown> = {}) => ({ user_id: String(BASE + k), first_name: "Claim" + k, last_name: "Person" + k, email: `claim${BASE + k}@site.example`,
  subscription_id: "6", active: "2", listing_type: "Individual", city: "Austin", state_code: "TX", search_description: "Paralegal, call 512-555-0199",
  about_me: "<p>Litigation support. My password: hunter2</p>", phone_number: "512-555-0100", password: "$2y$10$secret", ...extra });
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.hostname === "api.brevo.com") {
    const b = JSON.parse(String(init.body ?? "{}"));
    mails.push({ to: b.to?.[0]?.email ?? "", subject: String(b.subject ?? ""), text: String(b.textContent ?? "") });
    return Response.json({ messageId: "m-" + mails.length }, { status: 201 });
  }
  if (url.hostname !== "bd.test") throw new Error("unexpected fetch " + url.href);
  if (siteDown) return Response.json({ status: "error", message: "down" }, { status: 503 });
  if (url.pathname === "/api/v2/user/get" && url.searchParams.get("property") === "subscription_id") {
    const rows = [...members.values()].filter((m) => String(m.subscription_id) === url.searchParams.get("property_value"));
    return rows.length ? Response.json({ status: "success", message: rows }) : Response.json({ status: "error", message: "user not found" }, { status: 404 });
  }
  if (url.pathname.startsWith("/api/v2/user/get/")) {
    const m = members.get(Number(url.pathname.split("/").pop()));
    // The real website answers a number it does not have with 200 and status "error" (claims open to everyone)
    if (!m && Number(url.pathname.split("/").pop()) === BASE + 99) return Response.json({ status: "error", message: "User not found" });
    return m ? Response.json({ status: "success", message: [m] }) : Response.json({ status: "error", message: "user not found" }, { status: 404 });
  }
  if (url.pathname === "/api/v2/user/update") {
    const form = new URLSearchParams(String(init.body ?? ""));
    const fields = Object.fromEntries(form.entries()) as Record<string, string>;
    const id = Number(fields.user_id);
    updates.push({ id, fields });
    const m = members.get(id);
    if (m) for (const [k, v] of Object.entries(fields)) if (k !== "user_id" && k !== "password") m[k] = v;
    return Response.json({ status: "success", message: [m ?? {}] });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ BD_API_KEY: KEY, BREVO_API_KEY: "brevo-test", DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
let ipN = 0;
async function call(method: string, path: string, body?: unknown, session = "", ip = "") {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method, headers: { origin: "https://lawfecta.com", "x-real-ip": ip || "10.1." + RUN % 200 + "." + (++ipN % 250),
    ...(session ? { "x-dela-session": session } : {}), ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  const j = await res.json() as Record<string, any>;
  return { status: res.status, body: (j && typeof j.data === "object" && j.data ? j.data : j) as Record<string, any> };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const lastCode = (to: string) => {
  const m = [...mails].reverse().find((x) => x.to === to);
  // Fix (check 101): the code is in the body only, never in the subject that phone previews show
  if (m) assert(!/[0-9]{6}/.test(m.subject), "no code in the subject: " + m.subject);
  const hit = m ? /code is ([0-9]{6})/.exec(m.text) : null;
  return hit ? hit[1] : "";
};
async function staff(k: number, role: string) {
  const bd = BASE + 500 + k;
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Staff " + k, `st${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, 'attorney', 'att_pro', 'staff_grant')", [id]);
  await pool.query("insert into staff_roles (person_id, role) values ($1, $2)", [id, role]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, 'attorney', 1, now() + interval '1 hour')", [await sessionHash(token), id]);
  return token;
}
const saved: Record<string, unknown> = {};
let owner = "", grower = "";

Deno.test("setup", async () => {
  for (const k of ["site.url", "email.sender", "claim.plan_ids", "claim.placeholder_domain", "claim.growth_manages", "claim.create_at_once", "claim.prepared_live_at_once"]) saved[k] = (await one("select value from settings where key = $1", [k])).value;
  // These checks are the owner-only flow, which Step 82d keeps for the settings at No; the Yes flow is in pipeline_test.ts
  await pool.query("update settings set value = 'false' where key in ('claim.growth_manages', 'claim.create_at_once', 'claim.prepared_live_at_once')");
  saved.sw = (await one("select state from feature_switches where key = 'claim_in_dela'")).state;
  saved.plans = (await pool.query("select code, bd_plan_id from plans")).rows;
  await pool.query("update settings set value = '\"https://bd.test\"' where key = 'site.url'");
  await pool.query("update settings set value = '\"brevo\"' where key = 'email.sender'");
  await pool.query("update settings set value = '{\"freelancer\": 6, \"attorney\": 15, \"agency\": 0}' where key = 'claim.plan_ids'");
  await pool.query("update settings set value = '\"claim.lawfecta.example\"' where key = 'claim.placeholder_domain'");
  await pool.query("update plans set bd_plan_id = null");
  await pool.query("update plans set bd_plan_id = x.bd from (values ('att_free',5),('att_plus',13),('att_pro',12),('att_business',14),('fl_free',3),('fl_plus',7),('fl_pro',8),('fl_business',9)) x(code, bd) where plans.code = x.code");
  await pool.query("update feature_switches set state = 'off' where key = 'claim_in_dela'");
  for (const k of [1, 2, 3, 4, 5, 6]) members.set(BASE + k, listing(k));
  members.set(BASE + 2, listing(2, { subscription_id: "15", company: "Person Law", website: "personlaw.example" }));
  members.set(BASE + 3, listing(3, { listing_type: "Company", company: "Claim Agency" }));
  members.set(BASE + 4, listing(4, { email: `listing-x@claim.lawfecta.example` }));
  members.set(BASE + 5, listing(5, { subscription_id: "3" }));
  members.set(BASE + 6, listing(6, { active: "3" }));
  owner = await staff(1, "owner"); grower = await staff(2, "growth");
});

Deno.test("what is kept of a listing: no email, phone, password or contact details", () => {
  const text = JSON.stringify(claimPick(listing(1)));
  for (const bad of ["claim", "@site.example", "555-0100", "555-0199", "hunter2", "$2y$10$"]) assert(!text.toLowerCase().includes(bad.toLowerCase()) || bad === "claim", "never kept: " + bad);
  assert(text.includes("Litigation support"), "the listing text is kept");
});

Deno.test("switched off: the page says so, and no email goes out", async () => {
  const r = await call("GET", "/public/claim?m=" + (BASE + 1));
  assertEquals(r.body.reason, "claims_off");
  const c = await call("POST", "/public/claim/code", { m: String(BASE + 1), purpose: "claim" });
  assertEquals(c.body.reason, "claims_off");
  assertEquals(mails.length, 0);
  await pool.query("update feature_switches set state = 'everyone' where key = 'claim_in_dela'");
});

Deno.test("the team's links: with claim.growth_manages No, owner makes, growth reads and cannot make; only claim listings get one", async () => {
  const g = await call("POST", "/admin/claim-links/make", { bd_member_ids: [BASE + 2] }, grower);
  assert(g.status === 403 || g.body.ok === false, "growth cannot make links");
  const r = await call("POST", "/admin/claim-links/make", { bd_member_ids: `${BASE + 2}, ${BASE + 5}, ${BASE + 6}, ${BASE + 99}` }, owner);
  const links = r.body.links as Array<Record<string, any>>;
  assertEquals(links.map((l) => l.ok ? "ok" : l.reason), ["ok", "not_claim", "inactive", "not_on_website"]);
  assert(String(links[0].url).startsWith("https://bd.test/claim?c="), "the link opens the claim page");
  const list = await call("GET", "/admin/claim-links", undefined, grower);
  assert((list.body.links as unknown[]).length >= 1, "growth reads the links");
  assert(!JSON.stringify(list.body).includes(String(links[0].url).split("c=")[1]), "the code is never shown again");
  saved.link = String(links[0].url).split("c=")[1];
});

Deno.test("final pass: the claim page shows the Talent profile, with examples marked and no contact details", async () => {
  const r = await call("GET", "/public/claim?m=" + (BASE + 1));
  const x = r.body.profile;
  assert(x && x.ok === true, "a freelancer gets a profile: " + JSON.stringify(r.body).slice(0, 200));
  assertEquals(x.name, "Claim1 Person1");
  assert(x.summary.includes("Litigation support") && !x.summary.includes("hunter2"), "the listing's own text, without the password line");
  assert(!x.example_parts.includes("summary") && x.example_parts.includes("experience"), "only empty parts are examples");
  assert(x.services.length && x.services.every((v: Record<string, unknown>) => v.example === true), "example services are marked");
  assert(x.promotions.every((v: Record<string, unknown>) => v.example === true) && x.articles.every((v: Record<string, unknown>) => v.example === true), "example promotions and articles are marked");
  const text = JSON.stringify(x);
  for (const bad of [`claim${BASE + 1}@site.example`, "555-0100", "555-0199", String(BASE + 1)]) assert(!text.includes(bad), "never in the profile: " + bad);
  assertEquals((await call("GET", "/public/claim?m=" + (BASE + 2))).body.profile, null, "an attorney gets no Talent profile");
});

Deno.test("final pass: prepared sections are checked, wait as drafts, and show once an owner approves", async () => {
  const lim = { services: 8, promotions: 3, articles: 3, list_items: 25 };
  assertEquals(claimPrepareCheck({ summary: "Call me at 512-555-0100" }, lim).problems.length, 1, "contact details are refused");
  assertEquals(claimPrepareCheck({ services: [{ title: "X", price_from_cents: 12.5 }] }, lim).problems.length, 1, "prices are whole cents");
  assertEquals(claimPrepareCheck({ nonsense: "x" }, lim).problems.length, 1, "unknown sections are refused");
  const ok = claimPrepareCheck({ headline: "Prepared headline", services: [{ title: "Prepared service", price_from_cents: 5000, unit: "hour" }] }, lim);
  assertEquals(ok.problems, []);
  const ownerId = (await one("select person_id from sessions where token_hash = $1", [await sessionHash(owner)])).person_id;
  await rpc("dela_claim_prepare_save", { p_actor: ownerId, p_rows: [{ bd_member_id: BASE + 1, body: ok.body }], p_request_id: "prep-api-" + RUN });
  assert((await call("GET", "/public/claim?m=" + (BASE + 1))).body.profile.headline !== "Prepared headline", "a draft does not show on the claim page");
  const pv = await call("GET", "/admin/claim-prepared/preview?bd=" + (BASE + 1), undefined, owner);
  assertEquals(pv.body.profile.headline, "Prepared headline", "the owner's preview shows the draft");
  assert((await call("POST", "/admin/claim-prepared/set", { bd_member_id: BASE + 1, approve: true }, grower)).status >= 400, "growth cannot approve");
  assertEquals((await call("POST", "/admin/claim-prepared/set", { bd_member_id: BASE + 1, approve: true }, owner)).body.ok, true);
  const after = (await call("GET", "/public/claim?m=" + (BASE + 1))).body.profile;
  assertEquals([after.headline, after.services[0].title, !!after.services[0].example], ["Prepared headline", "Prepared service", false], "approved sections replace the examples");
  assert(!after.example_parts.includes("headline"));
});

Deno.test("public profiles: a claim listing goes to its claim page; anyone else gets a card, never contact details", async () => {
  assertEquals((await call("GET", "/public/profile?m=" + (BASE + 1))).body.mode, "claim");
  const c = await call("GET", "/public/profile?m=" + (BASE + 5));
  assertEquals([c.body.ok, c.body.mode, c.body.card.name], [true, "card", "Claim5 Person5"]);
  const text = JSON.stringify(c.body);
  for (const bad of [`claim${BASE + 5}@site.example`, "555-0100", "555-0199", String(BASE + 5)]) assert(!text.includes(bad), "never on the public page: " + bad);
  assertEquals((await call("GET", "/public/profile?m=" + (BASE + 6))).body.reason, "not_found", "an inactive member has no page");
  assertEquals((await call("GET", "/public/profile?m=abc")).body.reason, "not_found");
});

Deno.test("profile links: the team lists every claim listing with its claim page link", async () => {
  const r = await call("GET", "/admin/profile-links", undefined, grower);
  assertEquals(r.body.ok, true);
  const ids = (r.body.listings as Array<Record<string, any>>).map((x) => x.bd_member_id);
  assert(ids.includes(BASE + 1) && ids.includes(BASE + 2) && !ids.includes(BASE + 5) && !ids.includes(BASE + 6), "claim plans only, active only: " + ids.join(","));
  const one = (r.body.listings as Array<Record<string, any>>).find((x) => x.bd_member_id === BASE + 1);
  assertEquals(one?.url, "https://bd.test/claim?m=" + (BASE + 1));
  assertEquals(r.body.profile_base, "https://bd.test/profile?m=");
  assert(!JSON.stringify(r.body).includes("@site.example"), "no email addresses");
});

Deno.test("the page shows the listing without contact details", async () => {
  const r = await call("GET", "/public/claim?m=" + (BASE + 1));
  assertEquals(r.body.ok, true);
  assertEquals(r.body.listing.kind, "freelancer");
  assert(r.body.can_email && String(r.body.email_hint).startsWith("cl***@"), "only a hint of the email");
  const text = JSON.stringify(r.body);
  for (const bad of [`claim${BASE + 1}@site.example`, "555-0100", "555-0199", "hunter2"]) assert(!text.includes(bad), "never shown: " + bad);
  // Stacey 2026-12-21: a freelancer's or an agency's website never shows on a public page; an attorney's firm website still does
  const firmSite = members.get(BASE + 2)!.website;
  members.get(BASE + 1)!.website = "freelance-site.example"; members.get(BASE + 3)!.website = "agency-site.example"; members.get(BASE + 2)!.website = "newfirm-site.example";
  try {
    for (const k of [1, 3]) { const w = await call("GET", "/public/claim?m=" + (BASE + k)); assertEquals(w.body.listing.website, "", "no website on the claim page of listing " + k); assert(!JSON.stringify(w.body).includes("-site.example"), "the website is nowhere in the answer for listing " + k); }
    // AI review 140: a website set during the test reaches the page, so the empty answers above mean something
    assertEquals((await call("GET", "/public/claim?m=" + (BASE + 2))).body.listing.website, "https://newfirm-site.example", "an attorney listing shows the firm website it has now");
  } finally { delete members.get(BASE + 1)!.website; delete members.get(BASE + 3)!.website; members.get(BASE + 2)!.website = firmSite; }
  assertEquals((await call("GET", "/public/claim?m=" + (BASE + 5))).body.reason, "not_claim", "a member on a normal plan is not a claim listing");
  assertEquals((await call("GET", "/public/claim?m=" + (BASE + 6))).body.reason, "inactive", "an inactive listing is no longer available");
  assertEquals((await call("GET", "/public/claim?c=nope")).body.reason, "link_not_valid");
  const p = await call("GET", "/public/claim?m=" + (BASE + 4));
  assertEquals(p.body.can_email, false, "a placeholder email cannot receive a code");
  assertEquals((await call("POST", "/public/claim/code", { m: String(BASE + 4), purpose: "claim" })).body.reason, "cannot_email");
});

Deno.test("claiming: a code to the listing's email, wrong code, then the claim with no password", async () => {
  const bd = BASE + 1, to = `claim${bd}@site.example`;
  const c = await call("POST", "/public/claim/code", { m: String(bd), purpose: "claim" });
  assertEquals(c.body.ok, true);
  const code = lastCode(to);
  assertEquals(code.length, 6, "the code went to the listing's own email");
  assertEquals((await call("POST", "/public/claim/code", { m: String(bd), purpose: "claim" })).body.reason, "too_soon");
  assertEquals((await call("POST", "/public/claim/confirm", { m: String(bd), code: code === "000000" ? "111111" : "000000" })).body.reason, "code_wrong");
  siteDown = true;
  assertEquals((await call("POST", "/public/claim/confirm", { m: String(bd), code, request_id: "r1" })).body.reason, "website_unreachable", "the website down: nothing changes");
  siteDown = false;
  assertEquals((await one("select count(*)::int n from people where bd_member_id = $1", [bd])).n, 0, "nobody was made while the website was down");
  const r = await call("POST", "/public/claim/confirm", { m: String(bd), code, request_id: "r2" });
  assertEquals(r.body.ok, true);
  assertEquals([r.body.trial_started, r.body.trial_plan], [true, "Pro"]);
  assert(r.body.set_token, "the password step is offered");
  assertEquals(members.get(bd)!.subscription_id, "3", "the website listing moved to Freelancer Free");
  const sp = await one("select sp.plan_code, sp.plan_source from side_profiles sp join people p on p.id = sp.person_id where p.bd_member_id = $1", [bd]);
  assertEquals([sp.plan_code, sp.plan_source], ["fl_pro", "staff_grant"]);
  const again = await call("POST", "/public/claim/confirm", { m: String(bd), code, request_id: "r3" });
  assertEquals(again.body.reason, "claimed", "a second claim is refused");
  // Fix (check 101 final): the owner's preview of a prepared listing still works once it is claimed
  const pvc = await call("GET", "/admin/claim-prepared/preview?bd=" + bd, undefined, owner);
  assertEquals([pvc.body.ok, pvc.body.claimed, pvc.body.profile?.headline], [true, true, "Prepared headline"], "preview after the claim: " + JSON.stringify(pvc.body).slice(0, 200));
  // The password step: short ones refused, then set once on the website
  assertEquals((await call("POST", "/public/claim/password", { t: r.body.set_token, password: "short1" })).body.reason, "password_short");
  const pw = await call("POST", "/public/claim/password", { t: r.body.set_token, password: "longer-password-42" });
  assertEquals(pw.body.ok, true);
  assert(updates.some((u) => u.id === bd && u.fields.password === "longer-password-42"), "the password went to the website account");
  assertEquals((await call("POST", "/public/claim/password", { t: r.body.set_token, password: "another-password-42" })).body.reason, "password_link", "only once");
  // Fix (check 101): the member sees the trial and when it ends
  const pid = (await one("select id from people where bd_member_id = $1", [bd])).id;
  const tok = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, 'freelancer', 1, now() + interval '1 hour')", [await sessionHash(tok), pid]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const sub = await call("GET", "/subscription", undefined, tok);
  assertEquals([sub.body.claim_trial?.plan_name, typeof sub.body.claim_trial?.ends_at], ["Pro", "string"], "Subscription: " + JSON.stringify(sub.body).slice(0, 200));
  const meR = await call("GET", "/me", undefined, tok);
  assertEquals(meR.body.me?.claim_trial?.plan_name, "Pro");
  const audit = JSON.stringify((await pool.query("select detail from audit_log where object_id = $1", [String(bd)])).rows);
  assert(!audit.includes("longer-password-42"), "the password is never in the audit log");
});

Deno.test("an attorney claims by the team's link; an agency gets Agency Business", async () => {
  const bdA = BASE + 2, toA = `claim${bdA}@site.example`;
  assertEquals((await call("POST", "/public/claim/code", { c: saved.link, purpose: "claim" })).body.ok, true);
  const r = await call("POST", "/public/claim/confirm", { c: saved.link, code: lastCode(toA), request_id: "ra" });
  assertEquals([r.body.ok, r.body.kind, r.body.trial_plan], [true, "attorney", "Attorney Pro"]);
  assertEquals(members.get(bdA)!.subscription_id, "5", "the website listing moved to Attorney Free");
  assertEquals((await call("GET", "/public/claim?c=" + saved.link)).body.reason, "claimed", "the link is used up");
  const bdG = BASE + 3, toG = `claim${bdG}@site.example`;
  await call("POST", "/public/claim/code", { m: String(bdG), purpose: "claim" });
  const g = await call("POST", "/public/claim/confirm", { m: String(bdG), code: lastCode(toG), request_id: "rg" });
  assertEquals([g.body.kind, g.body.trial_plan], ["agency", "Agency Business"]);
  assertEquals(members.get(bdG)!.subscription_id, "3", "the agency listing moved to Freelancer Free");
});

Deno.test("Remove me: needs the code, hides the listing on the website, and is remembered", async () => {
  members.set(BASE + 7, listing(7));
  const bd = BASE + 7, to = `claim${bd}@site.example`;
  await call("POST", "/public/claim/code", { m: String(bd), purpose: "remove" });
  const code = lastCode(to);
  assertEquals((await call("POST", "/public/claim/confirm", { m: String(bd), code, request_id: "rx" })).body.reason, "no_code", "a remove code does not claim");
  const r = await call("POST", "/public/claim/remove", { m: String(bd), code });
  assertEquals(r.body.ok, true);
  assertEquals(members.get(bd)!.active, "3", "canceled on the website, not deleted");
  assert(await one("select 1 from claim_removed where email = $1", [to]), "remembered");
  assertEquals((await call("GET", "/public/claim?m=" + bd)).body.reason, "inactive");
});

Deno.test("Fix (claims open to everyone): a member number the website does not have is not valid, not \"the website did not answer\"", async () => {
  const r = await call("GET", "/public/claim?m=" + (BASE + 99));
  assertEquals(r.body.reason, "removed", JSON.stringify(r.body));
});

Deno.test("too many requests from one address", async () => {
  let last = "";
  for (let i = 0; i < 25; i++) last = (await call("GET", "/public/claim?m=" + (BASE + 5), undefined, "", "10.9.9.9")).body.reason;
  assertEquals(last, "too_soon");
});

Deno.test("cleanup", async () => {
  for (const [k, v] of Object.entries(saved)) if (k.includes(".")) await pool.query("update settings set value = $2 where key = $1", [k, JSON.stringify(v)]);
  await pool.query("update feature_switches set state = $1 where key = 'claim_in_dela'", [saved.sw]);
  await pool.query("update plans set bd_plan_id = null");
  for (const p of saved.plans as Array<{ code: string; bd_plan_id: number | null }>) await pool.query("update plans set bd_plan_id = $2 where code = $1", [p.code, p.bd_plan_id]);
  await pool.end();
});
