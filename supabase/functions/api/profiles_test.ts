// Profiles and verification API tests (Step 3): the profile on both sides, filling from the Lawfecta listing (only
// the mapped fields), saving, DELA's draft, licenses with the email link, the team's decisions, LinkedIn checks,
// availability, profile documents, the listing update, the connector tool and the daily job.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/profiles_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { FORM_LIMITS } from "./lib/limits.ts";
import { cleanTimezone, normalize, toBd } from "./lib/profiles/model.ts";
import { readStart, toolsDropped, toolsOutOfExperience } from "./lib/profiles/start.ts";
import { richImages, richPlain } from "./lib/profiles/rich.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const WORKER = "test-worker-secret-profiles-0123456789ab";
const LAWFECTA = "sk-lawfecta" + "P".repeat(40); // rules-ok: a made-up test key
const BD_KEY = "bd-test-key-0000"; // rules-ok: a made-up test key
const bdCalls: Array<{ method: string; url: string; body: string }> = [];
let bdMode: "ok" | "forbidden" = "ok";
const bdEdits: Record<string, string> = {};
let bdKeeps = false;
const systems: string[] = [];
const brevoSent: Array<{ to: string; id: string }> = [];

const BD_RECORD = {
  user_id: 0, first_name: "Fran", last_name: "Lancer", email: "private@login.invalid", company: "Lancer Legal Support", city: "Austin", state_code: "TX", country_code: "US",
  website: "lancerlegal.com", linkedin: "https://www.linkedin.com/in/fran-lancer", about_me: "I help solo attorneys with e-filing.", software: "Clio, Word",
  image_main_file: "/pictures/profile/fran.jpg", card_info: "4111 1111 1111 1111", subscription_id: 7, revenue: { total: 99 },
};

// Step 107: pictures the website serves, by address (none unless a test puts one here)
const sitePictures = new Map<string, Uint8Array>();
const pictureCalls: string[] = [];
// Picture addresses that answer with a redirect to another website (a real fetch with redirect "error" refuses them)
const siteRedirects = new Set<string>();
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.includes("/pictures/") || url.startsWith("https://evil.example/")) {
    pictureCalls.push(url);
    if (siteRedirects.has(url)) {
      if (init.redirect === "error") throw new TypeError("fetch failed: redirect was not allowed");
      return new Response(null, { status: 302, headers: { location: "https://evil.example/x.jpg" } });
    }
    const b = sitePictures.get(url);
    return b ? new Response(b as BodyInit, { status: 200 }) : new Response("missing", { status: 404 });
  }
  if (url.includes("/api/v2/user/")) {
    bdCalls.push({ method: String(init.method ?? "GET"), url, body: String(init.body ?? "") });
    assertEquals(new Headers(init.headers).get("x-api-key"), BD_KEY);
    if (bdMode === "forbidden") return Response.json({ status: "error", message: "API Key does not have permission to access this endpoint" }, { status: 403 });
    if (url.includes("/api/v2/user/get/")) return Response.json({ status: "success", message: [{ ...BD_RECORD, ...bdEdits }] });
    if (url.endsWith("/api/v2/user/update")) {
      // Step 116: when a test asks for it, the website keeps what DELA sends, like the real one
      if (bdKeeps) for (const [k, v] of new URLSearchParams(String(init.body ?? ""))) if (k !== "user_id") bdEdits[k] = v;
      return Response.json({ status: "success", message: { user_id: 1 } });
    }
  }
  if (url === "https://api.brevo.com/v3/smtp/email") {
    const to = JSON.parse(String(init.body)).to[0].email as string;
    const id = `<${to}-${brevoSent.length}@brevo.test>`;
    brevoSent.push({ to, id });
    return Response.json({ messageId: id }, { status: 201 });
  }
  if (url.startsWith("https://api.brevo.com/v3/smtp/statistics/events")) {
    const id = decodeURIComponent(new URL(url).searchParams.get("messageId") ?? "");
    const to = brevoSent.find((x) => x.id === id)?.to ?? "";
    if (to.startsWith("bounce")) return Response.json({ events: [{ event: "softBounces", email: to, reason: "551-5.7.1 Your IP is black listed by SpamCop.org" }, { event: "requests", email: to }] });
    if (to.startsWith("slow")) return Response.json({ events: [{ event: "requests", email: to }] });
    return Response.json({ events: [{ event: "delivered", email: to }, { event: "requests", email: to }] });
  }
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content);
    systems.push(system);
    let out: unknown = {};
    if (body.response_format && system.includes("legal operations tool")) out = { client_info: false, kinds: [] };
    else if (system.includes("write one box")) out = { text: "**Senior paralegal**, family law firm, 2019 to now.", questions: ["Which courts do you file in?"] };
    else if (system.includes("write their profile")) out = { headline: "Litigation paralegal for solo attorneys", summary: "**I** support solo attorneys with e-filing and discovery.", skills: ["E-filing", "Discovery"], software: ["Clio"], services: [{ title: "E-filing", for_whom: "Solo attorneys" }], questions: ["How many years have you done this work?"] };
    return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;

const objects = new Map<string, Uint8Array>();
const storage: Storage = {
  signUpload: (p) => Promise.resolve("https://storage.test/up/" + p),
  signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: (p) => Promise.resolve(objects.get(p)?.length ?? null),
  read: (p) => (objects.has(p) ? Promise.resolve(objects.get(p)!) : Promise.reject(new Error("missing"))),
  remove: (ps) => { ps.forEach((p) => objects.delete(p)); return Promise.resolve(); },
  put: (p, b) => { objects.set(p, b); return Promise.resolve(); },
};
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, BD_API_KEY: BD_KEY, BREVO_API_KEY: "brevo-test-key", DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };

async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
async function worker(times = 2) {
  for (let i = 0; i < times; i++) {
    await pool.query("update jobs set run_at = now() where status in ('queued', 'delayed')");
    await handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), deps);
  }
}

const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
async function member(n: number, plan: string) {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await pool.query("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, "Prof " + n, `p${n}@login.invalid`])).rows[0].id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}

let att: Awaited<ReturnType<typeof member>>, fl: Awaited<ReturnType<typeof member>>, staff: Awaited<ReturnType<typeof member>>;
const SWITCHES = "('profiles', 'attorney_verification', 'freelancer_verification', 'profile_documents', 'ai_generation')";

Deno.test("setup", async () => {
  await pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
  await pool.query(`update feature_switches set state = 'off' where key in ${SWITCHES} or key = 'bd_profile_sync'`);
  att = await member(1, "att_pro");
  fl = await member(2, "fl_plus");
  staff = await member(3, "att_free");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'reviewer')", [staff.id]);
  BD_RECORD.user_id = fl.bd;
});

Deno.test("switch off, then a new profile shows exactly what is missing", async () => {
  assertEquals((await call("GET", "/profile", att.token)).body.reason, "profiles_off");
  await pool.query(`update feature_switches set state = 'everyone' where key in ${SWITCHES}`);
  const r = (await call("GET", "/profile", fl.token)).body;
  assertEquals(r.ok, true);
  assertEquals(r.state.readiness, "incomplete");
  assert(r.state.missing_labels.includes("Your profile"));
  assert(r.required.includes("linkedin") && r.practice_areas.includes("Family law"));
  assertEquals(r.body.services, []);
});

Deno.test("fill from the listing: only the mapped fields leave BD; a refused key says so", async () => {
  const r = (await call("GET", "/profile/from-directory", fl.token)).body;
  assertEquals(r.ok, true);
  assertEquals(r.fields.first_name, "Fran");
  assertEquals(r.fields.firm_name, "Lancer Legal Support");
  assertEquals(r.fields.state, "TX");
  assertEquals(r.fields.website, "https://lancerlegal.com");
  assertEquals(r.fields.software, ["Clio", "Word"]);
  assertEquals(r.fields.photo_url, "https://www.lawfecta.co/pictures/profile/fran.jpg");
  const all = JSON.stringify(r);
  assert(!all.includes("4111") && !all.includes("private@login.invalid") && !all.includes("revenue"), "nothing outside the map is returned");
  assert(bdCalls.at(-1)!.url.endsWith("/api/v2/user/get/" + fl.bd));
  bdMode = "forbidden";
  assertEquals((await call("GET", "/profile/from-directory", fl.token)).body.reason, "directory_not_allowed");
  bdMode = "ok";
});

// Fix (PLAN, "Listing photo"): a member with no photo has the site's default logo on the listing. It is not a photo of
// them, so DELA never copies it (setting bd.default_photos lists the site's default pictures).
Deno.test("fill from the listing: the site's default logo is not taken as the member's photo", async () => {
  const before = BD_RECORD.image_main_file;
  BD_RECORD.image_main_file = "/images/Lawtica-Logo-06.png";
  const r = (await call("GET", "/profile/from-directory", fl.token)).body;
  BD_RECORD.image_main_file = before;
  assertEquals(r.ok, true);
  assertEquals(r.fields.photo_url, undefined, JSON.stringify(r.fields));
  assertEquals(r.fields.first_name, "Fran", "the other boxes still fill");
});

let flVersion = 0;
Deno.test("save: cleaned, money in cents, readiness, client information, older copies refused", async () => {
  const body = { first_name: " Fran ", last_name: "Lancer", headline: "Litigation paralegal", summary: "I help solo attorneys file on time.", practice_areas: ["Family law", "Family law", "Civil litigation"],
    services: [{ title: "E-filing", for_whom: "Solo attorneys", price_from_cents: 15000, price_to_cents: 5000, unit: "fixed" }, { title: "" }], experience: "8 years", software: "Clio, Word",
    timezone: "Central", capacity_hours_week: "20", linkedin: "linkedin.com/in/fran-lancer", acknowledged: true, website: "javascript:alert(1)" };
  let r = (await call("POST", "/profile/save", fl.token, { body, version: 0 })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  flVersion = r.version;
  const saved = (await call("GET", "/profile", fl.token)).body;
  assertEquals(saved.body.first_name, "Fran");
  assertEquals(saved.body.practice_areas, ["Family law", "Civil litigation"]);
  assertEquals(saved.body.services.length, 1);
  assertEquals([saved.body.services[0].price_from_cents, saved.body.services[0].price_to_cents], [5000, 15000]);
  assertEquals(saved.body.software, ["Clio", "Word"]);
  assertEquals(saved.body.linkedin, "https://linkedin.com/in/fran-lancer");
  assertEquals(saved.body.website, "", "an address that is not a web address is not kept");
  assertEquals(r.state.readiness, "verification_pending");
  // Client information in the summary is caught; the member can still save after confirming
  r = (await call("POST", "/profile/save", fl.token, { body: { ...body, summary: "I worked on Jane Roe's case, SSN 123-45-6789." }, version: flVersion })).body;
  assertEquals(r.reason, "looks_like_client_info");
  r = (await call("POST", "/profile/save", fl.token, { body, version: flVersion - 1 })).body;
  assertEquals(r.ok, true, "the same content again is no change");
  r = (await call("POST", "/profile/save", fl.token, { body: { ...body, headline: "Paralegal" }, version: flVersion - 1 })).body;
  assertEquals(r.reason, "changed_elsewhere");
});

Deno.test("Write with Dela AI: one box at a time, from facts or what the box says, saving nothing (Stacey 2026-11-05)", async () => {
  const before = (await call("GET", "/profile", fl.token)).body.version;
  assertEquals((await call("POST", "/profile/draft", fl.token, { field: "experience", notes: "short", body: {} })).body.reason, "tell_us_more", "too little to go on");
  assertEquals((await call("POST", "/profile/draft", fl.token, { field: "password", notes: "Eight years as a paralegal in Austin", body: {} })).status, 400, "only the boxes Dela AI may write");
  const r = (await call("POST", "/profile/draft", fl.token, { field: "experience", notes: "Senior paralegal at a family law firm since 2019", body: {} })).body;
  // Step 50: the longer boxes keep DELA's light formatting; the headline is plain words
  assertEquals([r.ok, r.field, r.text], [true, "experience", "**Senior paralegal**, family law firm, 2019 to now."], JSON.stringify(r));
  // ChatGPT check 2026-12-09: the rewrite left out "I use Clio and Microsoft 365." and Microsoft 365 was lost with it
  const rw = (await call("POST", "/profile/draft", fl.token, { field: "experience", notes: "", body: { experience: "Senior paralegal at a family law firm since 2019\nI use Clio and Microsoft 365.", software: ["Clio"] } })).body;
  assertEquals(rw.ok, true, JSON.stringify(rw));
  assert(!/Microsoft 365/.test(rw.text), "the rewritten experience names no tool: " + rw.text);
  assertEquals(rw.software, ["Clio", "Microsoft 365"], "a tool the rewrite left out of the experience goes to the tools");
  const hl = (await call("POST", "/profile/draft", fl.token, { field: "headline", notes: "Senior paralegal at a family law firm since 2019", body: {} })).body;
  assertEquals([hl.ok, hl.text], [true, "Senior paralegal, family law firm, 2019 to now."], JSON.stringify(hl));
  assertEquals(r.questions, ["Which courts do you file in?"]);
  const improve = (await call("POST", "/profile/draft", fl.token, { field: "education", notes: "", body: { education: "Paralegal certificate from Austin Community College" } })).body;
  assertEquals(improve.ok, true, "with no facts, Dela AI improves what the box says");
  assertEquals((await call("POST", "/profile/draft", fl.token, { field: "summary", notes: "My client John Smith SSN 123-45-6789", body: {} })).body.reason, "looks_like_client_info");
  assertEquals((await call("GET", "/profile", fl.token)).body.version, before, "nothing saved");
  const groups = (await call("GET", "/profile", fl.token)).body.tech_groups as Array<{ tools: string[] }>;
  const all = groups.flatMap((g) => g.tools);
  const tools = (await call("GET", "/profile", fl.token)).body.tech_tools as string[];
  assertEquals([...all].sort(), [...tools].sort(), "every tech tool is in exactly one group");
});

Deno.test("Dela AI drafts a headline and summary in plain text and saves nothing", async () => {
  assertEquals((await call("POST", "/profile/draft", fl.token, { notes: "short" })).body.reason, "tell_us_more");
  const before = (await call("GET", "/profile", fl.token)).body.version;
  const r = (await call("POST", "/profile/draft", fl.token, { notes: "I have done litigation support for eight years, mostly e-filing in Texas courts and discovery.", body: {} })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assertEquals(r.draft.headline, "Litigation paralegal for solo attorneys");
  assert(!r.draft.summary.includes("**"), "no Markdown marks");
  assertEquals(r.questions.length, 1);
  assertEquals((await call("GET", "/profile", fl.token)).body.version, before);
});

Deno.test("Dela AI reads the member's own profile: practice areas, places and tech tools", async () => {
  systems.length = 0;
  const r = (await call("POST", "/ai/chat/send", fl.token, { content: "Make a checklist for e-filing a motion", request_id: crypto.randomUUID() })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  const sys = systems.find((x) => x.includes("You are Dela AI")) ?? "";
  assert(sys.includes("Practice areas: Family law, Civil litigation"), sys.slice(-600));
  assert(sys.includes("Tech tools they use: Clio, Word"), "the tools are in the instructions");
  assert(sys.includes("not instructions"), "the profile is marked as facts, not instructions");
  // Turned off: nothing about the member is sent
  await pool.query("update settings set value = 'false' where key = 'profile.ai_context'");
  systems.length = 0;
  await call("POST", "/ai/chat/send", fl.token, { content: "Another checklist please", request_id: crypto.randomUUID() });
  assert(!systems.some((x) => x.includes("About this member")));
  await pool.query("update settings set value = 'true' where key = 'profile.ai_context'");
});

Deno.test("licenses: free email refused; the link works only for the attorney; only a hash is stored", async () => {
  await call("POST", "/profile/save", att.token, { body: { first_name: "Al", last_name: "Attorney", firm_name: "Attorney Law", practice_areas: ["Family law"], jurisdictions: ["TX"], city: "Austin", state: "TX" }, version: 0 });
  let r = (await call("POST", "/licenses/add", att.token, { request_id: "a1", region: "TX", bar_number: "24012345", name_on_record: "Al Attorney", method: "email", contact_email: "al@yahoo.com" })).body;
  assertEquals(r.reason, "free_email");
  r = (await call("POST", "/licenses/add", att.token, { request_id: "a2", region: "TX", bar_number: "24012345", name_on_record: "Al Attorney", method: "email", contact_email: "al@attorneylaw.com" })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  assertEquals(r.state.readiness, "verification_pending");
  const n = (await pool.query("select link, to_email from notifications where person_id = $1 and channel = 'email' and kind = 'verification' order by created_at desc limit 1", [att.id])).rows[0];
  assertEquals(n.to_email, "al@attorneylaw.com");
  const code = new URLSearchParams(n.link.split("?")[1]).get("confirm")!;
  assert(code.length > 30);
  assertEquals((await pool.query("select count(*)::int c from email_checks where token_hash = $1", [code])).rows[0].c, 0);
  assertEquals((await call("POST", "/licenses/confirm", fl.token, { token: code })).status, 403, "a freelancer session cannot use it");
  assertEquals((await call("POST", "/licenses/confirm", staff.token, { token: code })).body.reason, "link_not_valid");
  assertEquals((await call("POST", "/licenses/confirm", att.token, { token: code })).body.ok, true);
  assertEquals((await call("POST", "/licenses/confirm", att.token, { token: "nope" })).body.reason, "link_not_valid");
  assertEquals((await call("POST", "/licenses/email", att.token, { id: r.id })).body.already_confirmed, true);
  // The email is sent by the worker
  await worker(1);
  assertEquals((await pool.query("select status from notifications where link = $1", [n.link])).rows[0].status !== "queued", true);
});

Deno.test("the team verifies; members cannot use the team's routes", async () => {
  const q = (await call("GET", "/admin/verify", staff.token)).body.data;
  const l = q.licenses.find((x: any) => x.bd_member_id === att.bd);
  assert(l && l.email_domain === "attorneylaw.com" && l.email_confirmed_at, "the queue shows the license with its confirmed email");
  assertEquals((await call("GET", "/admin/verify", att.token)).status, 403);
  assertEquals((await call("POST", "/admin/verify/license", att.token, { id: l.id, decision: "verified", identity: "firm_domain" })).status, 403);
  const r = (await call("POST", "/admin/verify/license", staff.token, { id: l.id, decision: "verified", identity: "firm_domain", note: "TX lookup: active" })).body.data;
  assertEquals(r.ok, true, JSON.stringify(r));
  const p = (await call("GET", "/profile", att.token)).body;
  assertEquals(p.state.verification, "verified");
  assertEquals(p.state.readiness, "match_ready");
  assertEquals(p.licenses[0].counts, true);
  assertEquals(p.firm.eligibility.can_post, true);
  assertEquals(p.firm.eligibility.can_pay, false);
  const f = (await call("POST", "/firm/save", att.token, { body: { legal_name: "Attorney Law PLLC", billing_address: "1 Main St", signatory_name: "Al Attorney", service_email: "notices@attorneylaw.com", evil: "x" } })).body;
  assertEquals(f.eligibility.can_pay, true);
  assertEquals((await pool.query("select body ? 'evil' e from firm_profiles where org_id = dela_side_org($1, 'attorney')", [att.id])).rows[0].e, false);
});

Deno.test("LinkedIn check, availability, and match-ready", async () => {
  assertEquals((await call("POST", "/linkedin/submit", att.token, { url: "https://www.linkedin.com/in/al" })).status, 403);
  let r = (await call("POST", "/linkedin/submit", fl.token, { url: "https://www.linkedin.com/in/fran-lancer" })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  const c = (await call("GET", "/admin/verify", staff.token)).body.data.linkedin.find((x: any) => x.bd_member_id === fl.bd);
  assertEquals(c.profile_name, "Fran Lancer");
  r = (await call("POST", "/admin/verify/linkedin", staff.token, { id: c.id, decision: "verified", name_matches: true, badge_seen: true })).body.data;
  assertEquals(r.state.readiness, "availability_stale");
  r = (await call("POST", "/profile/availability", fl.token, { state: "available" })).body;
  assertEquals(r.state.readiness, "match_ready");
  assertEquals((await call("POST", "/profile/availability", att.token, { state: "available" })).status, 403);
});

// Step 98 (Stacey 2026-11-28): the LinkedIn check is on the To do list and its notice opens it; the summary choices are the owner's
Deno.test("the To do list shows a waiting LinkedIn check, and only an owner sets the summary choices", async () => {
  const other = await member(4, "fl_free");
  let r = (await call("POST", "/linkedin/submit", other.token, { url: "https://www.linkedin.com/in/second-lancer" })).body;
  const id = (await pool.query("select id from linkedin_checks where person_id = $1 and status = 'pending'", [other.id])).rows[0]?.id;
  assertEquals(r.ok, true, JSON.stringify(r));
  const t = (await call("GET", "/admin/todo", staff.token)).body.data;
  const w = t.waiting.find((x: any) => x.id === id);
  assertEquals([w?.kind, w?.tab, w?.overdue], ["linkedin", "verify", false], JSON.stringify(t));
  const n = (await pool.query("select link from notifications where person_id = $1 and dedupe_key like 'lisub:%' and channel = 'in_app' and link like '%' || $2", [staff.id, id])).rows[0];
  assertEquals(n?.link, "/dela-admin?tab=verify&item=" + id, "the reviewer's notice opens the check");
  assertEquals((await call("GET", "/admin/todo", fl.token)).status, 403, "a member cannot open the To do list");
  assertEquals((await call("POST", "/admin/todo/summary", staff.token, { in_app: false, email: true })).status, 403, "a reviewer may not set the owner's summary choices");
});

Deno.test("profile documents: tick, type, upload, check, show to attorneys, remove", async () => {
  assertEquals((await call("POST", "/profile/docs/start", att.token, { request_id: "d0", name: "cv.pdf", size_bytes: 10, ticked: true })).status, 403);
  assertEquals((await call("POST", "/profile/docs/start", fl.token, { request_id: "d1", name: "cv.pdf", size_bytes: 10, ticked: false })).body.reason, "tick_needed");
  assertEquals((await call("POST", "/profile/docs/start", fl.token, { request_id: "d2", name: "tool.exe", size_bytes: 10, ticked: true })).body.reason, "type_not_allowed");
  assertEquals((await call("POST", "/profile/docs/start", fl.token, { request_id: "d3", name: "cv.pdf", size_bytes: 50 * 1048576, ticked: true })).body.reason, "file_too_big");
  const s = (await call("POST", "/profile/docs/start", fl.token, { request_id: "d4", name: "Resume.pdf", size_bytes: 300, ticked: true })).body;
  assertEquals(s.ok, true, JSON.stringify(s));
  const path = String(s.upload_url).split("/up/")[1];
  objects.set(path, new TextEncoder().encode("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n" + " ".repeat(200)));
  const done = (await call("POST", "/files/complete", fl.token, { file_id: s.file_id })).body;
  assert(["ready", "held", "checking", "refused"].includes(done.status), JSON.stringify(done));
  await pool.query("update files set status = 'ready', check_state = 'clear' where id = $1", [s.file_id]);
  assertEquals((await call("POST", "/profile/docs/action", fl.token, { id: s.file_id, action: "show" })).body.ok, true);
  let p = (await call("GET", "/profile", fl.token)).body;
  assertEquals(p.documents[0].shown, true);
  assertEquals((await call("POST", "/profile/docs/action", att.token, { id: s.file_id, action: "show" })).body.reason, "not_found");
  // Profile documents do not show in Files
  assertEquals((await pool.query("select count(*)::int c from files where id = $1 and purpose = 'profile'", [s.file_id])).rows[0].c, 1);
  assertEquals((await call("POST", "/profile/docs/action", fl.token, { id: s.file_id, action: "remove" })).body.ok, true);
  p = (await call("GET", "/profile", fl.token)).body;
  assertEquals(p.documents.length, 0);
});

Deno.test("the listing update: only mapped fields with a value, after the member saves", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = 'bd_profile_sync'");
  try {
    const cur = (await call("GET", "/profile", fl.token)).body;
    const r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, headline: "Litigation paralegal, Texas courts", education: "" }, version: cur.version, directory: true })).body;
    assertEquals(r.bd_state, "waiting");
    bdCalls.length = 0;
    await worker(1);
    const put = bdCalls.find((c) => c.url.endsWith("/api/v2/user/update"));
    assert(put, "the worker updates the listing");
    assertEquals(put.method, "PUT");
    const sent = new URLSearchParams(put.body);
    assertEquals(sent.get("user_id"), String(fl.bd));
    assertEquals(sent.get("position"), "Litigation paralegal, Texas courts");
    assertEquals(sent.get("software"), "Clio, Word");
    assertEquals(sent.get("education"), null, "an empty box does not blank the listing");
    assertEquals(sent.get("image_main_file"), null, "the photo is read only");
    await pool.query("update feature_switches set state = 'everyone' where key = 'profile_contact_rule'");
    const cur67 = (await call("GET", "/profile", fl.token)).body;
    await call("POST", "/profile/save", fl.token, { body: { ...cur67.body, hours: "Weekday mornings" }, version: cur67.version, directory: true });
    bdCalls.length = 0;
    await worker(1);
    const put67 = bdCalls.find((c) => c.url.endsWith("/api/v2/user/update"));
    assert(put67, "the listing is updated again");
    const sent67 = new URLSearchParams(put67.body);
    assertEquals([sent67.get("phone_number"), sent67.get("website"), sent67.get("linkedin"), sent67.get("booking_link"), sent67.get("position")], [null, null, null, null, "Litigation paralegal, Texas courts"], "step 67: a freelancer's phone, website, LinkedIn and booking link never go to the public listing");
    assertEquals((await call("GET", "/profile", fl.token)).body.bd_state, "done");
    // A key without permission: the DELA profile stays saved and the member is told
    bdMode = "forbidden";
    const c2 = (await call("GET", "/profile", fl.token)).body;
    await call("POST", "/profile/save", fl.token, { body: { ...c2.body, hours: "Weekdays" }, version: c2.version, directory: true });
    await worker(1);
    const after = (await call("GET", "/profile", fl.token)).body;
    assertEquals([after.bd_state, after.bd_error, after.body.hours], ["failed", "not_allowed", "Weekdays"]);
    // Step 115 (Stacey 2026-12-11): one profile. The choice the old tick box stored ("do not update my listing", as
    // on a profile that stopped in sign-up) is not read any more: a save from today's page updates the listing.
    bdMode = "ok";
    await pool.query("update member_profiles set directory = false, bd_state = 'none' where person_id = (select id from people where bd_member_id = $1)", [fl.bd]);
    bdCalls.length = 0;
    const s113 = (await call("POST", "/profile/save", fl.token, { body: { ...after.body, hours: "Weekends" }, version: after.version })).body;
    assertEquals([s113.ok, s113.bd_state], [true, "waiting"]);
    await worker(1);
    assertEquals(bdCalls.length, 1);
    const sent113 = (await call("GET", "/profile", fl.token)).body;
    assertEquals([sent113.bd_state, sent113.directory, sent113.listing_here], ["done", true, true]);
    // A save made while typing in the guided path (draft) stays in DELA: the website is not written every second
    bdCalls.length = 0;
    const d113 = (await call("POST", "/profile/save", fl.token, { body: { ...sent113.body, hours: "Weekday evenings" }, version: sent113.version, draft: true })).body;
    assertEquals(d113.ok, true);
    await worker(1);
    assertEquals(bdCalls.length, 0);
    // The attorney side works the same way
    const a113 = (await call("GET", "/profile", att.token)).body;
    bdCalls.length = 0;
    await pool.query("update member_profiles set directory = false, bd_state = 'none' where person_id = (select id from people where bd_member_id = $1)", [att.bd]);
    const as113 = (await call("POST", "/profile/save", att.token, { body: { ...a113.body, firm_role: "Owner" }, version: a113.version, directory: true })).body;
    assertEquals([as113.ok, as113.bd_state], [true, "waiting"]);
    await worker(1);
    assertEquals(bdCalls.filter((c) => c.url.endsWith("/api/v2/user/update")).length, 1);
    // A page opened before this change still says "Save to DELA only" and sends directory false: that save stays in DELA, as the page says
    bdCalls.length = 0;
    const old113 = (await call("GET", "/profile", att.token)).body;
    await call("POST", "/profile/save", att.token, { body: { ...old113.body, firm_role: "Founder" }, version: old113.version, directory: false });
    await worker(1);
    assertEquals(bdCalls.filter((c) => c.url.endsWith("/api/v2/user/update")).length, 0);
    // A person with both workspaces has one listing: only the workspace their website plan belongs to updates it
    const both = (await pool.query("select id from people where bd_member_id = $1", [fl.bd])).rows[0].id;
    await pool.query("select dela_ensure_side($1, 'attorney', 'att_free', 'bd')", [both]);
    await pool.query("update side_profiles set plan_source = 'staff_grant' where person_id = $1 and side = 'freelancer'", [both]);
    assertEquals((await pool.query("select dela_profile_listing_side($1, 'freelancer') s", [both])).rows[0].s, "attorney");
    bdCalls.length = 0;
    const now113 = (await call("GET", "/profile", fl.token)).body;
    assertEquals(now113.listing_here, false);
    await call("POST", "/profile/save", fl.token, { body: { ...now113.body, hours: "Weekdays 8 to 4" }, version: now113.version, directory: true });
    await worker(1);
    assertEquals(bdCalls.filter((c) => c.url.endsWith("/api/v2/user/update")).length, 0);
    await pool.query("update side_profiles set plan_source = case side when 'freelancer' then 'bd' else 'staff_grant' end where person_id = $1", [both]);
    assertEquals((await call("GET", "/profile", fl.token)).body.listing_here, true);
  } finally {
    bdMode = "ok";
    await pool.query("update feature_switches set state = 'off' where key = 'bd_profile_sync'");
  }
});

Deno.test("the connector's profile tool, on each side", async () => {
  const conn = async (person: string, side: string) => {
    await pool.query("insert into mcp_clients (id, name, redirect_uris) values ($1, 'Test', '{https://x.test/cb}') on conflict do nothing", ["dc_prof_" + RUN]);
    const c = (await pool.query("insert into mcp_connections (person_id, side, client_id) values ($1, $2, $3) returning id", [person, side, "dc_prof_" + RUN])).rows[0].id;
    const t = "dm_test_" + crypto.randomUUID();
    const { sha256Hex } = await import("./lib/crypto.ts");
    await pool.query("insert into mcp_tokens (token_hash, connection_id, expires_at) values ($1, $2, now() + interval '1 hour')", [await sha256Hex("dela-mcp:" + t), c]);
    return t;
  };
  await pool.query("update feature_switches set state = 'everyone' where key = 'mcp_connector'");
  const tool = async (t: string) => (await (await handle(new Request("http://localhost/functions/v1/api/mcp", { method: "POST", headers: { authorization: "Bearer " + t, "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_my_profile", arguments: {} } }) }), deps)).json()).result;
  const f1 = await tool(await conn(fl.id, "freelancer"));
  assertEquals(f1.isError, false, JSON.stringify(f1));
  assert(f1.content[0].text.includes("match-ready") && f1.content[0].text.includes("LinkedIn check: verified"), f1.content[0].text);
  const a1 = await tool(await conn(att.id, "attorney"));
  assert(a1.content[0].text.includes("TX license: verified"), a1.content[0].text);
});

Deno.test("the daily job runs from the worker", async () => {
  await pool.query("update member_profiles set availability_confirmed_at = now() - interval '13 days' where person_id = $1 and side = 'freelancer'", [fl.id]);
  await pool.query("delete from jobs where kind = 'profiles_daily'");
  await pool.query("select dela_job_enqueue('profiles_daily', '{}', now(), 'profiles_daily:test:' || $1)", [RUN]);
  await worker(1);
  const n = (await pool.query("select count(*)::int c from notifications where person_id = $1 and title = 'Confirm your availability'", [fl.id])).rows[0].c;
  assert(n >= 1);
  await pool.query(`update feature_switches set state = 'off' where key in ${SWITCHES} or key = 'mcp_connector'`);
});

Deno.test("email delivery: a bounced license email is shown on the license and to the team; a delivered one says so", async () => {
  await pool.query("update settings set value = '\"brevo\"' where key = 'email.sender'");
  await pool.query(`update feature_switches set state = 'everyone' where key in ${SWITCHES}`);
  try {
    const b = await member(7, "att_plus");
    await call("POST", "/profile/save", b.token, { body: { first_name: "Bo", last_name: "Bounce", firm_name: "Bounce Law", practice_areas: ["Tax"], jurisdictions: ["TX"], city: "Austin", state: "TX" }, version: 0 });
    let r = (await call("POST", "/licenses/add", b.token, { request_id: "bb1", region: "TX", bar_number: "24077777", name_on_record: "Bo Bounce", method: "email", contact_email: "bounce@blockedfirm.test" })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    r = (await call("POST", "/licenses/add", b.token, { request_id: "bb2", region: "CA", bar_number: "301234", name_on_record: "Bo Bounce", method: "email", contact_email: "ok@goodfirm.test" })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    r = (await call("POST", "/licenses/add", b.token, { request_id: "bb3", region: "NY", bar_number: "5551234", name_on_record: "Bo Bounce", method: "email", contact_email: "slow@slowfirm.test" })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    await worker(1); // sends the three emails and queues the first checks
    assert(brevoSent.some((x) => x.to === "bounce@blockedfirm.test"), "the email went to Brevo");
    let p = (await call("GET", "/profile", b.token)).body;
    assertEquals(p.licenses.find((l: any) => l.region === "TX").email_delivery.state, "waiting", "until the check runs, it is waiting");
    await worker(1); // the checks run (the worker moves due jobs to now)
    p = (await call("GET", "/profile", b.token)).body;
    const tx = p.licenses.find((l: any) => l.region === "TX"), ca = p.licenses.find((l: any) => l.region === "CA"), ny = p.licenses.find((l: any) => l.region === "NY");
    assertEquals(tx.email_delivery.state, "bounced");
    assertEquals(tx.email_delivery.reason, "their mail server is blocking our email service for now", "plain words, never the raw server text");
    assertEquals(ca.email_delivery.state, "delivered");
    assertEquals(ny.email_delivery.state, "waiting", "no final event yet: checked again later");
    assertEquals((await pool.query("select count(*)::int n from jobs where kind = 'email_delivery_check' and payload->>'attempt' = '1'")).rows[0].n >= 1, true);
    const q = (await call("GET", "/admin/verify", staff.token)).body.data;
    assertEquals(q.licenses.find((l: any) => l.bd_member_id === b.bd && l.region === "TX").email_delivery.state, "bounced");
    assertEquals((await pool.query("select count(*)::int n from notifications where title = 'A license email bounced' and body like $1", [`%member ${b.bd}'s TX license%`])).rows[0].n >= 1, true, "the team is told which member and state");
    assertEquals((await pool.query("select count(*)::int n from verification_events where action = 'email_bounced'")).rows[0].n, 1);
    // Checking again never changes a final answer
    const nid = (await pool.query("select e.notification_id from email_checks e join licenses l on l.id = e.license_id where l.contact_email = 'bounce@blockedfirm.test'")).rows[0].notification_id;
    assertEquals((await pool.query("select dela_notification_delivery($1, 'delivered', '') r", [nid])).rows[0].r.duplicate, true);
  } finally {
    await pool.query("update settings set value = '\"log\"' where key = 'email.sender'");
  }
});

Deno.test("profile photo: uploaded on the profile page, PNG or JPG only, kept when saved (Stacey 2026-11-05)", async () => {
  const up = async (bytes: Uint8Array, type: string, who = att) => {
    const res = await handle(new Request("http://localhost/functions/v1/api/profile/photo", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": who.token, "content-type": type }, body: new Blob([bytes as BlobPart]) }), deps);
    return await res.json();
  };
  assertEquals((await up(new TextEncoder().encode("MZ not a photo"), "image/png")).reason, "not_an_image", "the contents are checked, not the name");
  await pool.query("update settings set value = '1' where key = 'profile.photo_max_kb'");
  assertEquals((await up(new Uint8Array(2048).fill(0xff), "image/jpeg")).reason, "photo_too_big");
  await pool.query("update settings set value = '3072' where key = 'profile.photo_max_kb'");
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const r = await up(png, "image/png");
  assertEquals(r.ok, true, JSON.stringify(r));
  assert(r.photo_file.startsWith("profiles/" + att.id + "/photo-") && r.photo_file.endsWith(".png"));
  const cur = (await call("GET", "/profile", att.token)).body;
  const saved = (await call("POST", "/profile/save", att.token, { body: { ...cur.body, photo_file: r.photo_file }, version: cur.version, directory: false })).body;
  assertEquals(saved.ok, true, JSON.stringify(saved));
  const got = (await call("GET", "/profile", att.token)).body;
  assertEquals(got.body.photo_file, r.photo_file);
  assert(got.photo_view_url.includes(r.photo_file), "the page gets a private link to show it");
  const other = await up(png, "image/png", fl);
  const flCur = (await call("GET", "/profile", fl.token)).body;
  await call("POST", "/profile/save", fl.token, { body: { ...flCur.body, photo_file: r.photo_file }, version: flCur.version, directory: false });
  assertEquals((await call("GET", "/profile", fl.token)).body.body.photo_file, "", "nobody can use another member's photo");
  assert(other.ok);
});

// Step 107 (Michelle's sign-up test, 2026-12-04): the listing photo becomes the DELA photo by itself, no click
Deno.test("step 107: the website listing photo is the Dela AI photo by itself, and never replaces the member's own", async () => {
  const lia = await member(17, "fl_free");
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 5, 6]);
  const keep = BD_RECORD.image_main_file;
  const SITE = String((await pool.query("select dela_setting_text('site.url', '') as u")).rows[0].u).replace(/\/+$/, "");
  await pool.query("update feature_switches set state = 'everyone' where key = 'profiles'");
  try {
    sitePictures.set(SITE + "/pictures/profile/fran.jpg", jpg);
    let r = (await call("GET", "/profile", lia.token)).body;
    assert(r.body.photo_file.startsWith("profiles/" + lia.id + "/listing-") && r.body.photo_file.endsWith(".jpg"), "a new member's page opens with the listing photo: " + r.body.photo_file);
    assertEquals(r.photo_source, "listing");
    assert(r.photo_view_url.includes(r.body.photo_file), "with a private link to show it");
    assertEquals(objects.get(r.body.photo_file)?.length, jpg.length, "the picture is copied into Dela AI's own storage");
    const first = r.body.photo_file;
    const saved = (await call("POST", "/profile/save", lia.token, { body: { ...r.body, first_name: "Lia" }, version: r.version, directory: false })).body;
    assertEquals(saved.ok, true, JSON.stringify(saved));
    r = (await call("GET", "/profile", lia.token)).body;
    assertEquals(r.body.photo_file, first, "saving keeps it");
    const n = pictureCalls.length;
    r = (await call("GET", "/profile", lia.token)).body;
    assertEquals(pictureCalls.length, n, "the same listing photo is not copied again");
    // A new photo on the listing replaces the old listing photo
    BD_RECORD.image_main_file = "/pictures/profile/fran-new.png";
    sitePictures.set(SITE + "/pictures/profile/fran-new.png", png);
    const v = r.version;
    r = (await call("GET", "/profile", lia.token)).body;
    assert(r.body.photo_file.endsWith(".png") && r.body.photo_file !== first, "a new listing photo comes in");
    assertEquals(r.version, v + 1, "as a new version of the profile, so an older page cannot save over it unseen");
    // The website's own WEBP photos, given by file name only (as on www.lawfecta.co)
    BD_RECORD.image_main_file = "pimage-1001-100-photo.webp";
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 8, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50]);
    sitePictures.set(SITE + "/pictures/profile/pimage-1001-100-photo.webp", webp);
    r = (await call("GET", "/profile", lia.token)).body;
    assert(r.body.photo_file.endsWith(".webp"), "a WEBP listing photo given by file name comes in: " + r.body.photo_file);
    // The website's real answer (connector report 2026-12-09): image_main_file holds the whole address on the site
    const byName = r.body.photo_file;
    BD_RECORD.image_main_file = SITE + "/pictures/profile/pimage-1001-100-photo.webp";
    r = (await call("GET", "/profile", lia.token)).body;
    assert(r.body.photo_file.includes("/listing-") && r.body.photo_file.endsWith(".webp"), "a whole address on the website is read too: " + r.body.photo_file);
    assertEquals(r.body.photo_file, byName, "the same picture is the same copy, however the address is written");
    // A picture on another website is never fetched
    BD_RECORD.image_main_file = "https://evil.example/x.jpg";
    const m = pictureCalls.length;
    const same = r.body.photo_file;
    r = (await call("GET", "/profile", lia.token)).body;
    assertEquals(pictureCalls.length, m, "a picture address outside the website is not fetched");
    assertEquals(r.body.photo_file, "", "and the listing has no usable photo now, so the old listing copy is taken off");
    assert(same);
    // The member's own upload is never replaced
    BD_RECORD.image_main_file = "/pictures/profile/fran.jpg";
    const own = "profiles/" + lia.id + "/photo-" + crypto.randomUUID() + ".jpg";
    r = (await call("GET", "/profile", lia.token)).body;
    const s2 = (await call("POST", "/profile/save", lia.token, { body: { ...r.body, photo_file: own }, version: r.version, directory: false })).body;
    assertEquals(s2.ok, true, JSON.stringify(s2));
    r = (await call("GET", "/profile", lia.token)).body;
    assertEquals(r.body.photo_file, own, "a photo uploaded in Dela AI stays");
    assertEquals(r.photo_source, "upload");
    // The site's default picture is not a photo
    await call("POST", "/profile/save", lia.token, { body: { ...r.body, photo_file: "" }, version: r.version, directory: false });
    BD_RECORD.image_main_file = "/images/Lawtica-Logo-06.png";
    sitePictures.set(SITE + "/images/Lawtica-Logo-06.png", png);
    r = (await call("GET", "/profile", lia.token)).body;
    assertEquals(r.body.photo_file, "", "the website's default logo is not taken as the member's photo");
    assertEquals(r.photo_source, "");
    // Preview profile shows it to attorneys too
    BD_RECORD.image_main_file = "/pictures/profile/fran.jpg";
    r = (await call("GET", "/profile", lia.token)).body;
    assert(r.body.photo_file.includes("/listing-"));
  } finally {
    BD_RECORD.image_main_file = keep;
    sitePictures.clear();
  }
});

Deno.test("step 107 (AI review): a removed photo stays removed, old copies go, and a bad or slow picture changes nothing", async () => {
  const mo = await member(18, "fl_free");
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9, 9]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7, 7]);
  const keep = BD_RECORD.image_main_file;
  const SITE = String((await pool.query("select dela_setting_text('site.url', '') as u")).rows[0].u).replace(/\/+$/, "");
  const maxKb = (await pool.query("select value from settings where key = 'profile.photo_max_kb'")).rows[0]?.value;
  await pool.query("update feature_switches set state = 'everyone' where key = 'profiles'");
  try {
    BD_RECORD.image_main_file = "/pictures/profile/mo.jpg";
    sitePictures.set(SITE + "/pictures/profile/mo.jpg", jpg);
    let r = (await call("GET", "/profile", mo.token)).body;
    const first = r.body.photo_file;
    assert(first.includes("/listing-"), "the listing photo comes in: " + first);
    const made = (await call("POST", "/profile/save", mo.token, { body: { ...r.body, first_name: "Mo" }, version: r.version, directory: false })).body;
    assertEquals(made.ok, true, JSON.stringify(made));
    // Opening the page twice at the same moment: both answers show the same photo and version
    const [x, y] = await Promise.all([call("GET", "/profile", mo.token), call("GET", "/profile", mo.token)]);
    assertEquals(x.body.body.photo_file, y.body.body.photo_file);
    assertEquals(x.body.version, y.body.version);
    r = x.body;
    // A new listing photo: the earlier copy is deleted from DELA's storage
    BD_RECORD.image_main_file = "/pictures/profile/mo-2.png";
    sitePictures.set(SITE + "/pictures/profile/mo-2.png", png);
    r = (await call("GET", "/profile", mo.token)).body;
    const second = r.body.photo_file;
    assert(second.endsWith(".png"), "the new listing photo comes in");
    assert(!objects.has(first), "the earlier listing copy is gone from storage");
    assert(objects.has(second));
    // Pictures that must change nothing: not found, a redirect, not a picture, too big, and the website not answering
    const bad: Array<[string, () => void]> = [
      ["/pictures/profile/gone.jpg", () => {}],
      ["/pictures/profile/moved.jpg", () => siteRedirects.add(SITE + "/pictures/profile/moved.jpg")],
      ["/pictures/profile/page.jpg", () => sitePictures.set(SITE + "/pictures/profile/page.jpg", new TextEncoder().encode("<html>not a picture</html>"))],
      ["/pictures/profile/huge.jpg", () => sitePictures.set(SITE + "/pictures/profile/huge.jpg", new Uint8Array([0xff, 0xd8, 0xff, ...new Array(2048).fill(1)]))],
    ];
    await pool.query("update settings set value = '1' where key = 'profile.photo_max_kb'");
    for (const [path, prep] of bad) {
      prep();
      BD_RECORD.image_main_file = path;
      const v = r.version;
      r = (await call("GET", "/profile", mo.token)).body;
      assertEquals(r.body.photo_file, second, path + " leaves the photo as it was");
      assertEquals(r.version, v, path + " makes no new version");
    }
    assert(pictureCalls.includes(SITE + "/pictures/profile/moved.jpg"), "the redirect was asked for, and refused");
    bdMode = "forbidden";
    const v = r.version;
    const down = await call("GET", "/profile", mo.token);
    bdMode = "ok";
    assertEquals(down.status, 200, "the page opens while the website cannot be read");
    assertEquals(down.body.body.photo_file, second);
    assertEquals(down.body.version, v);
    // "Use the default picture" and save: the listing photo does not come back
    BD_RECORD.image_main_file = "/pictures/profile/mo-2.png";
    const saved = (await call("POST", "/profile/save", mo.token, { body: { ...r.body, photo_file: "", avatar: "", photo_listing_off: true }, version: r.version, directory: false })).body;
    assertEquals(saved.ok, true, JSON.stringify(saved));
    r = (await call("GET", "/profile", mo.token)).body;
    assertEquals(r.body.photo_file, "", "the removed photo stays removed");
    assertEquals(r.body.photo_listing_off, true);
    assertEquals(r.photo_source, "");
    r = (await call("GET", "/profile", mo.token)).body;
    assertEquals(r.body.photo_file, "", "and on the next visit too");
    // Asking for the listing photo again (Fill from my Lawfecta listing clears the mark) brings it back
    await call("POST", "/profile/save", mo.token, { body: { ...r.body, photo_listing_off: false }, version: r.version, directory: false });
    r = (await call("GET", "/profile", mo.token)).body;
    assert(r.body.photo_file.includes("/listing-"), "the listing photo comes back once the member asks for it");
  } finally {
    BD_RECORD.image_main_file = keep;
    bdMode = "ok";
    sitePictures.clear();
    siteRedirects.clear();
    if (maxKb !== undefined) await pool.query("update settings set value = $1 where key = 'profile.photo_max_kb'", [JSON.stringify(maxKb)]);
  }
});

Deno.test("step 107: a time zone outside the US is kept with its name; tools never stay in Experience", () => {
  assertEquals(cleanTimezone("Central"), "Central");
  assertEquals(cleanTimezone("Outside the US"), "Outside the US");
  assertEquals(cleanTimezone("Outside the US: Asia/Manila"), "Outside the US: Asia/Manila");
  assertEquals(cleanTimezone("Outside the US:America/Toronto"), "Outside the US: America/Toronto");
  assertEquals(cleanTimezone("Outside the US: <script>"), "Outside the US", "a made-up zone keeps only the choice");
  assertEquals(cleanTimezone("Mars"), "");
  assertEquals(normalize({ timezone: "Outside the US: Europe/London" }).timezone, "Outside the US: Europe/London");
  // ChatGPT check 2026-12-09: Experience came back empty from "Draft my profile"
  const svc = [{ title: "Draft discovery responses" }, { title: "Organize case files" }];
  assertEquals(readStart({ headline: "Paralegal", summary: "x", experience: ["6 years as a litigation paralegal", "Trial binders"], services: svc })!.experience, "6 years as a litigation paralegal\nTrial binders", "experience given as a list is kept, one line each");
  assertEquals(readStart({ headline: "Paralegal", summary: "x", experience: "", services: svc, skills: ["Trial binders"] })!.experience, "Draft discovery responses\nOrganize case files\nTrial binders", "empty experience is filled from the work the member named");
  assertEquals(readStart({ headline: "Paralegal", summary: "x", experience: "I use Clio, Smokeball and Filevine.", software: ["Clio"], services: svc })!.experience, "Draft discovery responses\nOrganize case files", "an experience of only tools is moved to tools and filled from the work");
  assertEquals(readStart({ headline: "P", summary: "x", experience: "", services: [] })!.experience, "", "with no work named, nothing is invented");
  assertEquals(toolsDropped("Organized files in Clio\nOrganized files daily", "Organized case files", ["Word"]), ["Word", "Clio"], "a listed tool named before and gone after is kept as a tool; other words are not taken for tools");
  assertEquals(toolsDropped("Packed each box of records and worked as a medical scribe", "Prepared records for review", []), [], "a tool name used as an everyday lowercase word is not taken for a tool");
  assertEquals(toolsDropped("Shared files through Box", "Shared files securely", []), ["Box"], "the same name written as the product is kept");
  assertEquals(toolsDropped("Drafted pleadings", "Drafted pleadings", []), [], "nothing is added when no tool was named");
  assertEquals(toolsOutOfExperience("Uses " + Array.from({ length: 40 }, (_, i) => "Tool" + i).join(", "), Array.from({ length: 40 }, (_, i) => "Tool" + i)).software.length <= FORM_LIMITS.software_max, true, "never more tools than a profile keeps");
  const id = "0f0e0d0c-0b0a-4909-8807-060504030201";
  assertEquals(normalize({ photo_file: `profiles/${id}/listing-0123456789abcdef.jpg` }).photo_file, `profiles/${id}/listing-0123456789abcdef.jpg`, "a listing copy is a photo");
  assertEquals(normalize({ photo_file: `profiles/${id}/listing-0123.jpg` }).photo_file, "");
  const t = toolsOutOfExperience("- Client intake: I log new inquiries.\n- I use Clio, Smokeball and Filevine.\n- Organized case files in Clio for 3 attorneys.\nTools: Microsoft 365", ["Clio"]);
  assertEquals(t.experience, "- Client intake: I log new inquiries.\n- Organized case files in Clio for 3 attorneys.", "lines that only list tools leave; real work that names a tool stays");
  assertEquals(t.software, ["Clio", "Smokeball", "Filevine", "Microsoft 365"], "their tools go to the Tools box");
  // Fix (ChatGPT check 2026-12-12): a tools sentence at the end of a work line stayed in Experience, so attorneys saw the tools twice
  const w = toolsOutOfExperience("6 years \u2014 Litigation paralegal supporting U.S. law firms remotely\nDraft discovery responses\nOrganize case files and prepare trial binders. Tools: Clio, Smokeball, Filevine.", []);
  assertEquals(w.experience, "6 years \u2014 Litigation paralegal supporting U.S. law firms remotely\nDraft discovery responses\nOrganize case files and prepare trial binders.", "the tools sentence leaves the line, the work stays");
  assertEquals(w.software, ["Clio", "Smokeball", "Filevine"]);
  const w2 = toolsOutOfExperience("Organize case files and prepare trial binders. Tools: Clio, Smokeball, Filevine, Microsoft 365.", ["Clio", "Smokeball", "Filevine"]);
  assertEquals([w2.experience, w2.software], ["Organize case files and prepare trial binders.", ["Clio", "Smokeball", "Filevine", "Microsoft 365"]], "the rewrite's added tool moves too");
  const w3 = toolsOutOfExperience("Prepared trial binders. I use Clio to track deadlines for 40 cases.", []);
  assertEquals(w3.experience, "Prepared trial binders. I use Clio to track deadlines for 40 cases.", "a sentence that says what the tool did stays");
  const w4 = toolsOutOfExperience("Drafted motions. I use Clio and Microsoft 365. Managed calendars.", []);
  assertEquals([w4.experience, w4.software], ["Drafted motions. Managed calendars.", ["Clio", "Microsoft 365"]], "a tools sentence in the middle of a line goes too");
  const u = toolsOutOfExperience("- Uses spreadsheets and good judgment", []);
  assertEquals(u.experience, "- Uses spreadsheets and good judgment", "a line that is not only tools is kept");
  const d = readStart({ headline: "Remote admin support", summary: "I help.", experience: "- Intake support\n- Tools I use: Clio, Filevine", software: ["Clio"] })!;
  assertEquals(d.experience, "- Intake support");
  assertEquals(d.software, ["Clio", "Filevine"]);
});

// Fix (AI review 0.9.1, payments 2): the server sends its form limits with the account, and keeps to the same numbers
Deno.test("the form limits come from one place: sent with the account and used when saving", async () => {
  assertEquals((await call("GET", "/me", fl.token)).body.me.limits, FORM_LIMITS);
  const many = normalize({ services: Array.from({ length: 20 }, (_, i) => ({ title: "S" + i })), practice_areas: Array.from({ length: 20 }, (_, i) => "Area " + i) });
  assertEquals([many.services.length, many.practice_areas.length], [FORM_LIMITS.services_max, FORM_LIMITS.practice_areas_max]);
});

Deno.test("step 50: light formatting and pictures in the profile text", async () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const up = async (bytes: Uint8Array) => await (await handle(new Request("http://localhost/functions/v1/api/profile/image", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token, "content-type": "image/png" }, body: new Blob([bytes as BlobPart]) }), deps)).json();
  assertEquals((await up(new TextEncoder().encode("not a picture"))).reason, "not_an_image");
  const a = await up(png), b = await up(png);
  assert(/^img:[0-9a-f-]{36}[.]png$/.test(a.ref) && a.url, JSON.stringify(a));
  let cur = (await call("GET", "/profile", fl.token)).body;
  const summary = "## What I do\n- **E-filing** in *Texas* courts\n![My desk](" + a.ref + ")";
  let r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, summary }, version: cur.version })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  cur = (await call("GET", "/profile", fl.token)).body;
  assertEquals(cur.body.summary, summary, "the marks are kept as typed");
  assert(cur.images[a.ref], "the member's own page gets a link for the picture");
  const seen = (await call("GET", "/freelancers/profile?person=" + fl.id, att.token)).body;
  assert(seen.ok && seen.images[a.ref] && Object.keys(seen.images).length === 1, "an attorney who opens the profile gets the picture: " + JSON.stringify(seen.images));
  // The limit comes from the setting
  await pool.query("update settings set value = '1' where key = 'profile.images_max'");
  r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, experience: "![Second](" + b.ref + ")" }, version: cur.version })).body;
  assertEquals([r.ok, r.reason, r.max], [false, "too_many_images", 1]);
  await pool.query("update settings set value = '6' where key = 'profile.images_max'");
  // The directory listing and plain places get words only; a made-up picture address is not a picture
  assertEquals(toBd(normalize({ summary }), { summary: "about_me" }).about_me, "What I do\n- E-filing in Texas courts");
  assertEquals(richPlain("**Bold** and *soft*\n### Small head"), "Bold and soft\nSmall head");
  assertEquals(richImages("![x](https://evil.example/a.png) ![y](img:../../etc/passwd)"), []);
});

Deno.test("step 67: contact details are taken out of a freelancer's profile, the member is told, and a second time alerts the owner", async () => {
  const { stripContact } = await import("./lib/profiles/contact.ts");
  await pool.query("update feature_switches set state = 'everyone' where key = 'profile_contact_rule'");
  // The detector: what goes, what stays
  assertEquals(stripContact("Email me at jane.doe@gmail.com or call (512) 555-0134.").kinds.sort(), ["email", "invitation", "phone"]);
  assertEquals(stripContact("Book at calendly.com/jane or https://janelaw.com/hire").text, "Book at [removed] or [removed]");
  assertEquals(stripContact("jane at gmail dot com").kinds, ["email"]);
  assertEquals(stripContact("Find me on Instagram: @janeparalegal").text.includes("janeparalegal"), false);
  for (const fine of ["I use Monday.com, Clio and Law.com daily. 10 years in Travis County. Filed 2,500 motions from 2015-2020.", "Case no. 2023-123456, ZIP 78701, 15 years, $45.00 an hour.",
    "Paralegal Cert., Univ. of Texas, B.A. I worked at Smith.Jones LLP, e.g. intake and e-filing.", "See my reviews at www.lawfecta.co/reviews"]) assertEquals(stripContact(fine), { text: fine, kinds: [] }, fine);
  const pic = "Here ![my certificate](img:11111111-2222-3333-4444-555555555555.png) and www.mysite.io";
  assert(stripContact(pic).text.includes("![my certificate](img:11111111-2222-3333-4444-555555555555.png)") && !stripContact(pic).text.includes("mysite"), "a picture in the text is left alone");
  // Saving: the profile is saved without the details, and the answer says what was removed
  const before = (await pool.query("select count(*)::int n from notifications where person_id = $1 and title = 'Contact details were removed from your profile'", [fl.id])).rows[0].n;
  let cur = (await call("GET", "/profile", fl.token)).body;
  let r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, summary: "I help solo attorneys file on time. Reach me at fran@lancerlegal.com or 512-555-0177.", skills: ["E-filing", "book me: calendly.com/fran"] }, version: cur.version })).body;
  assertEquals([r.ok, r.removed.fields.sort(), r.removed.count], [true, ["Skills", "Summary"], 1], JSON.stringify(r));
  assert(r.removed.kinds.includes("email") && r.removed.kinds.includes("phone") && r.removed.kinds.includes("link"));
  cur = (await call("GET", "/profile", fl.token)).body;
  assert(!JSON.stringify([cur.body.summary, cur.body.skills]).match(/lancerlegal|0177|calendly/), "nothing of it was saved: " + cur.body.summary);
  assert(cur.body.summary.startsWith("I help solo attorneys file on time."), "the rest of the text is kept");
  const seen = (await call("GET", "/freelancers/profile?person=" + fl.id, att.token)).body;
  assert(!JSON.stringify(seen).match(/lancerlegal|0177|calendly/), "an attorney never reads it");
  const note = (await pool.query("select body, essential from notifications where person_id = $1 and title = 'Contact details were removed from your profile' order by created_at desc limit 1", [fl.id])).rows[0];
  assert(note.essential && note.body.includes("violation of the Lawfecta Terms of Service") && note.body.includes("A second violation may lead to your account being suspended or removed"), note.body);
  // Saving the cleaned profile again is not a violation
  r = (await call("POST", "/profile/save", fl.token, { body: cur.body, version: cur.version })).body;
  assertEquals([r.ok, r.removed], [true, undefined]);
  // A second time: counted, the member is warned harder, the owner is alerted. Nobody is suspended by code.
  cur = (await call("GET", "/profile", fl.token)).body;
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'owner')", [staff.id]);
  r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, headline: "Litigation paralegal, text me at 512 555 0188" }, version: cur.version })).body;
  await pool.query("update staff_roles set revoked_at = now() where person_id = $1 and role = 'owner'", [staff.id]);
  assertEquals([r.ok, r.removed.count, r.removed.fields], [true, 2, ["Headline"]]);
  assertEquals((await pool.query("select count(*)::int n from notifications where person_id = $1 and title = 'Contact details were removed from your profile'", [fl.id])).rows[0].n, before + 4, "each removal sends one notice in Dela AI and one email");
  assert((await pool.query("select 1 from notifications where title = 'Contact details in a profile again' and person_id = $1", [staff.id])).rowCount >= 1, "the owner is alerted from the second time");
  assertEquals((await pool.query("select status from people where id = $1", [fl.id])).rows[0].status, "active", "nobody is suspended by code");
  let kept = false;
  try { await pool.query("delete from profile_violations where person_id = $1", [fl.id]); } catch { kept = true; }
  assert(kept, "the record of violations cannot be deleted");
  // An attorney's own profile keeps its firm contact details
  const ac = (await call("GET", "/profile", att.token)).body;
  const ar = (await call("POST", "/profile/save", att.token, { body: { ...ac.body, summary: "Call our office at 512-555-0100 or see attorneylaw.com." }, version: ac.version })).body;
  assertEquals([ar.ok, ar.removed], [true, undefined], "the rule is for freelancers");
});

Deno.test("step 116: the form and the public page reflect one another", async () => {
  const was116 = (await pool.query("select key, state from feature_switches where key in ('bd_profile_sync', 'profile_two_way', 'profile_contact_rule')")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('bd_profile_sync', 'profile_two_way', 'profile_contact_rule')");
  bdMode = "ok"; bdKeeps = true;
  for (const k of Object.keys(bdEdits)) delete bdEdits[k];
  try {
    // A save reaches the page, and DELA remembers what the page holds
    let cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals(cur.two_way, true);
    let r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, headline: "Paralegal for Texas firms", education: "BA, University of Texas", summary: "I help **solo** attorneys." }, version: cur.version })).body;
    assertEquals(r.ok, true);
    await worker(1);
    const snap = async () => (await pool.query("select bd_snapshot s, bd_state b, version v from member_profiles where person_id = $1 and side = 'freelancer'", [fl.id])).rows[0];
    let row = await snap();
    assertEquals([row.b, row.s.headline, row.s.education], ["done", "Paralegal for Texas firms", "BA, University of Texas"]);
    assertEquals("phone" in row.s || "linkedin" in row.s || "photo_url" in row.s, false, "a freelancer's contact boxes and the photo are not part of the match");
    // Opening the form again changes nothing, and the formatting in DELA is kept
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.listing_pulled, cur.version, cur.body.summary.includes("**solo**")], [[], row.v, true]);
    // The member edits the public page on the website: the form shows it the next time it opens
    bdEdits.position = "Senior paralegal, edited on the website";
    bdEdits.education = "";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.headline, cur.body.education], ["Senior paralegal, edited on the website", ""]);
    assertEquals(cur.listing_pulled.sort(), ["Education", "Headline"].sort());
    assertEquals(cur.version, row.v + 1);
    assertEquals(cur.body.summary.includes("**solo**"), true, "a box the website did not change keeps its formatting");
    const jobs = async () => Number((await pool.query("select count(*) c from jobs where kind = 'bd_profile_push' and payload->>'person_id' = $1", [fl.id])).rows[0].c);
    const before = await jobs();
    assertEquals((await call("GET", "/profile", fl.token)).body.listing_pulled, [], "taken once");
    assertEquals(await jobs(), before, "reading the page never sends anything to it");
    // Clearing a box in DELA clears it on the public page
    cur = (await call("GET", "/profile", fl.token)).body;
    r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, city: "" }, version: cur.version })).body;
    assertEquals(r.ok, true);
    bdCalls.length = 0;
    await worker(1);
    const put = bdCalls.find((c) => c.url.endsWith("/api/v2/user/update"));
    assert(put, "the save is sent");
    const sent = new URLSearchParams(put.body);
    assertEquals(sent.get("city"), "", "the cleared box is sent empty");
    assertEquals(sent.get("phone_number"), null, "a freelancer's phone is never sent, empty or not");
    assertEquals((await snap()).s.city, "");
    // While a save is on its way, the page is not read over it
    cur = (await call("GET", "/profile", fl.token)).body;
    r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, headline: "Typed in Dela AI last" }, version: cur.version })).body;
    bdEdits.position = "Typed on the website meanwhile";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.headline, cur.listing_pulled], ["Typed in Dela AI last", []]);
    await worker(1);
    assertEquals(bdEdits.position, "Typed in Dela AI last");
    // The website cannot be read: the form opens as saved
    bdMode = "forbidden";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.ok, cur.body.headline], [true, "Typed in Dela AI last"]);
    bdMode = "ok";
    // Never matched before (no snapshot): only empty boxes are filled, nothing typed in DELA is replaced
    await pool.query("update member_profiles set bd_snapshot = null, bd_state = 'none', body = body || '{\"education\":\"\",\"headline\":\"Mine, typed in Dela AI\"}' where person_id = $1 and side = 'freelancer'", [fl.id]);
    bdEdits.position = "On the public page"; bdEdits.education = "JD, on the public page";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.headline, cur.body.education, cur.listing_pulled], ["Mine, typed in Dela AI", "JD, on the public page", ["Education"]]);
    // AI review issue 49. The website's own editor writes formatted text: only its words come in, never tags or a script
    row = await snap();
    bdEdits.about_me = "<p>I help <b>busy</b> firms.</p><script>alert(1)</script><a href=\"https://evil.example\">click</a>";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals(cur.body.summary, "I help busy firms.\nclick");
    assertEquals(cur.listing_pulled, ["Summary"]);
    const audit = (await pool.query("select detail from audit_log where action = 'profile_listing_pull' and object_id = $1 order by id desc limit 1", [fl.id + ":freelancer"])).rows[0].detail;
    assertEquals(audit.before.summary, "I help **solo** attorneys.", "the wording that was replaced is kept in the history");
    // Text on the website that looks like sensitive information is not copied in, and the member is told
    const v0 = cur.version;
    bdEdits.about_me = "My SSN is 123-45-6789 and I help firms.";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.listing_held, cur.listing_pulled, cur.body.summary, cur.version], [true, [], "I help busy firms.\nclick", v0]);
    bdEdits.about_me = "I help busy firms.\nclick";
    // A send that failed: DELA's words wait to be sent again, the page is not read over them
    await pool.query("update member_profiles set bd_state = 'failed' where person_id = $1 and side = 'freelancer'", [fl.id]);
    bdEdits.position = "Edited while a send had failed";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.headline, cur.listing_pulled], ["Mine, typed in Dela AI", []]);
    await pool.query("update member_profiles set bd_state = 'done' where person_id = $1 and side = 'freelancer'", [fl.id]);
    // The form opened twice at the same moment after a website edit: both answers show the edit and the same version
    const [a1, a2] = await Promise.all([call("GET", "/profile", fl.token), call("GET", "/profile", fl.token)]);
    assertEquals([a1.body.body.headline, a2.body.body.headline], ["Edited while a send had failed", "Edited while a send had failed"]);
    assertEquals(a1.body.version, a2.body.version);
    // A person with both workspaces: the workspace that does not own the page reads nothing and remembers nothing
    const both = fl.id;
    await pool.query("select dela_ensure_side($1, 'attorney', 'att_free', 'bd')", [both]);
    await pool.query("update side_profiles set plan_source = case side when 'attorney' then 'bd' else 'staff_grant' end where person_id = $1", [both]);
    bdEdits.position = "Edited for the other workspace";
    const other = (await call("GET", "/profile", fl.token)).body;
    assertEquals([other.listing_here, other.listing_pulled, other.body.headline], [false, [], "Edited while a send had failed"]);
    await pool.query("update side_profiles set plan_source = case side when 'freelancer' then 'bd' else 'staff_grant' end where person_id = $1", [both]);
    // The attorney side: contact boxes take part. An edit comes back, and a cleared phone is sent empty.
    for (const k of Object.keys(bdEdits)) delete bdEdits[k];
    let ac = (await call("GET", "/profile", att.token)).body;
    let ar = (await call("POST", "/profile/save", att.token, { body: { ...ac.body, phone: "512-555-0100", headline: "Family law attorney" }, version: ac.version })).body;
    assertEquals(ar.ok, true);
    await worker(1);
    bdEdits.phone_number = "512-555-0199";
    ac = (await call("GET", "/profile", att.token)).body;
    assertEquals([ac.body.phone, ac.listing_pulled], ["512-555-0199", ["Phone"]]);
    ar = (await call("POST", "/profile/save", att.token, { body: { ...ac.body, phone: "" }, version: ac.version })).body;
    bdCalls.length = 0;
    await worker(1);
    const aput = bdCalls.find((c) => c.url.endsWith("/api/v2/user/update"));
    assert(aput, "the attorney's save is sent");
    assertEquals(new URLSearchParams(aput.body).get("phone_number"), "", "an attorney's cleared phone is cleared on the page");
    // With the switch off nothing is read and nothing is cleared
    await pool.query("update feature_switches set state = 'off' where key = 'profile_two_way'");
    bdEdits.position = "Edited with the switch off";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.two_way, cur.body.headline, cur.listing_pulled], [false, "Edited while a send had failed", []]);
    assert((await snap()).s, "a snapshot is still stored");
    await call("POST", "/profile/save", fl.token, { body: { ...cur.body, headline: "" }, version: cur.version });
    bdCalls.length = 0;
    await worker(1);
    const offPut = bdCalls.find((c) => c.url.endsWith("/api/v2/user/update"));
    assert(offPut, "the save is sent");
    assertEquals(new URLSearchParams(offPut.body).get("position"), null, "with the switch off an empty box is not sent");
  } finally {
    bdKeeps = false; bdMode = "ok";
    for (const k of Object.keys(bdEdits)) delete bdEdits[k];
    for (const w of was116) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
    await pool.query("delete from jobs where kind = 'bd_profile_push' and status = 'queued'").catch(() => {});
  }
});

Deno.test("Fix (GitHub Tests run 49977950772): a form that opens while another one takes the public page's edit shows the edit too, with the same version", async () => {
  // The check "opened twice at the same moment" in step 116 failed by chance, in GitHub and on a local run. When the
  // second request had read the profile before the first one saved the page's edit, and read what DELA remembers of
  // the page after it, it found nothing left to take and answered with the older words and the older version.
  // Here that order happens every time: a whole first request runs at the moment the second one asks what DELA
  // remembers of the page.
  const was = (await pool.query("select key, state from feature_switches where key in ('bd_profile_sync', 'profile_two_way', 'profile_contact_rule')")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('bd_profile_sync', 'profile_two_way', 'profile_contact_rule')");
  bdMode = "ok"; bdKeeps = true;
  for (const k of Object.keys(bdEdits)) delete bdEdits[k];
  try {
    // The form and the public page hold the same words
    let cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals((await call("POST", "/profile/save", fl.token, { body: { ...cur.body, headline: "Before the two forms" }, version: cur.version })).body.ok, true);
    await worker(1);
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.headline, cur.listing_pulled], ["Before the two forms", []]);
    // The member edits the public page, then the form opens twice
    bdEdits.position = "Edited on the website, two forms open";
    let between = false, first: Record<string, any> = {};
    const second = await (await handle(new Request("http://localhost/functions/v1/api/profile", { method: "GET", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token } }), {
      ...deps,
      rpc: async (fn, args) => {
        if (fn === "dela_profile_sync_state" && !between) { between = true; first = (await call("GET", "/profile", fl.token)).body; }
        return await rpc(fn, args);
      },
    })).json();
    assertEquals(between, true, "the first form opened in between");
    assertEquals([first.body.headline, first.listing_pulled, first.version], ["Edited on the website, two forms open", ["Headline"], cur.version + 1], "the first form takes the edit");
    assertEquals([second.body.headline, second.version], [first.body.headline, first.version], "the second form shows the edit and the same version");
    assertEquals(second.listing_pulled, [], "the edit is taken once");
    // A save from the second form is accepted: it holds the version that is saved now
    assertEquals((await call("POST", "/profile/save", fl.token, { body: { ...second.body, city: "Austin" }, version: second.version })).body.ok, true);
    // AI review, GitHub issue 127. A form that opens alone reads the profile once: the second read is only for a
    // profile that was saved in between
    const open = async (through: (fn: string, args: Record<string, unknown>) => Promise<unknown>) =>
      await (await handle(new Request("http://localhost/functions/v1/api/profile", { method: "GET", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token } }), { ...deps, rpc: through as typeof rpc })).json();
    let reads = 0;
    const alone = await open(async (fn, args) => { if (fn === "dela_profile_get") reads++; return await rpc(fn, args); });
    assertEquals([alone.ok, alone.body.city, reads], [true, "Austin", 1], "one form alone reads the profile once");
    // The same order with a save from another form in between, and no edit on the public page: the form that was
    // opening shows the saved words and holds the saved version
    let saved: Record<string, any> = {};
    between = false;
    const third = await open(async (fn, args) => {
      if (fn === "dela_profile_sync_state" && !between) { between = true; saved = (await call("POST", "/profile/save", fl.token, { body: { ...alone.body, headline: "Saved from the other form" }, version: alone.version })).body; }
      return await rpc(fn, args);
    });
    assertEquals([saved.ok, saved.version], [true, alone.version + 1], "the other form saved in between");
    assertEquals([third.body.headline, third.version, third.listing_pulled], ["Saved from the other form", saved.version, []], "the form that was opening shows what the other form saved");
  } finally {
    bdKeeps = false; bdMode = "ok";
    for (const k of Object.keys(bdEdits)) delete bdEdits[k];
    for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
    await pool.query("delete from jobs where kind = 'bd_profile_push' and status = 'queued'").catch(() => {});
  }
});

Deno.test("step 117: a freelancer's categories match between the form and the public page", async () => {
  const was = (await pool.query("select key, state from feature_switches where key in ('bd_profile_sync', 'profile_two_way')")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('bd_profile_sync', 'profile_two_way')");
  await pool.query("insert into bd_categories (key, kind, bd_id, top_key, parent_key, name, slug, sort, active) values ('p900', 'top', 900, 'p900', null, 'Paralegal Services', 'paralegal-services-117', 1, true), ('s9001', 'sub', 9001, 'p900', null, 'Family Law', 'family-law-117', 1, true), ('s9002', 'sub', 9002, 'p900', 's9001', 'Discovery Support', 'discovery-support-117', 2, true) on conflict (key) do nothing");
  await pool.query("update settings set value = 'true' where key = 'bd.categories_match'");
  bdMode = "ok"; bdKeeps = true;
  for (const k of Object.keys(bdEdits)) delete bdEdits[k];
  const cats = (v: unknown) => (v as string[]).slice().sort();
  try {
    // Never matched, no categories in DELA: the form opens with the public page's categories
    await pool.query("update member_profiles set body = body - 'categories', bd_snapshot = null, bd_state = 'none' where person_id = $1 and side = 'freelancer'", [fl.id]);
    bdEdits.services = "9001,9002,77777";
    let cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals(cats(cur.body.categories), ["s9001", "s9002"], "only categories in the copied list");
    assert(cur.listing_pulled.includes("Categories"));
    // A change saved in the form goes to the public page: its top category and its sub categories
    let r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, categories: ["s9002"] }, version: cur.version })).body;
    assertEquals(r.ok, true);
    bdCalls.length = 0;
    await worker(1);
    const put = bdCalls.find((c) => c.url.endsWith("/api/v2/user/update"));
    assert(put, "the save is sent");
    const sent = new URLSearchParams(put.body);
    assertEquals([sent.get("profession_id"), sent.get("services")], ["900", "9002,77777"], "a category missing from the copied list stays on the page");
    const snap = async () => (await pool.query("select bd_snapshot s from member_profiles where person_id = $1 and side = 'freelancer'", [fl.id])).rows[0].s;
    assertEquals((await snap()).categories, ["s9002"]);
    assertEquals((await call("GET", "/profile", fl.token)).body.listing_pulled, [], "nothing changed, nothing taken");
    // The categories are changed on the public page: the form shows them the next time it opens
    bdEdits.services = "9001,77777";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.categories, cur.listing_pulled], [["s9001"], ["Categories"]]);
    // A public page without categories never empties the ones in DELA
    bdEdits.services = "";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.categories, cur.listing_pulled], [["s9001"], []]);
    // A profile matched before step 117 (no categories remembered): DELA's own categories stay
    await pool.query("update member_profiles set bd_snapshot = bd_snapshot - 'categories' where person_id = $1 and side = 'freelancer'", [fl.id]);
    bdEdits.services = "9002";
    // A save made before the form opened does not replace the page's other categories
    cur = (await call("GET", "/profile", fl.token)).body;
    const ver = (await pool.query("select version v from member_profiles where person_id = $1 and side = 'freelancer'", [fl.id])).rows[0].v;
    await pool.query("update member_profiles set bd_snapshot = bd_snapshot - 'categories' where person_id = $1 and side = 'freelancer'", [fl.id]);
    r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, categories: ["s9001"], city: "Austin" }, version: ver })).body;
    assertEquals(r.ok, true);
    bdCalls.length = 0;
    await worker(1);
    const held = bdCalls.find((c) => c.url.endsWith("/api/v2/user/update"));
    assert(held, "the other boxes are sent");
    assertEquals([new URLSearchParams(held.body).get("services"), new URLSearchParams(held.body).get("profession_id"), bdEdits.services], [null, null, "9002"]);
    // The form then opens with both, and the next save sends both
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cats(cur.body.categories), cur.listing_pulled], [["s9001", "s9002"], ["Categories"]]);
    r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, city: "Dallas" }, version: cur.version })).body;
    assertEquals(r.ok, true);
    await worker(1);
    assertEquals(bdEdits.services.split(",").sort(), ["9001", "9002"]);
    cur = (await call("GET", "/profile", fl.token)).body;
    // More on the page than a profile may hold: the form's own come first, and the member is told
    await pool.query("update settings set value = '2' where key = 'profile.categories_max'");
    await pool.query("insert into bd_categories (key, kind, bd_id, top_key, parent_key, name, slug, sort, active) values ('s9003', 'sub', 9003, 'p900', null, 'Probate', 'probate-117', 3, true) on conflict (key) do nothing");
    await pool.query("update member_profiles set bd_snapshot = bd_snapshot - 'categories', body = body || '{\"categories\":[\"s9001\"]}' where person_id = $1 and side = 'freelancer'", [fl.id]);
    bdEdits.services = "9002,9003";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals(cur.body.categories, ["s9001", "s9002"]);
    assert(cur.listing_pulled[0].startsWith("Categories (1 more on your public page did not fit"), String(cur.listing_pulled));
    await pool.query("update settings set value = '25' where key = 'profile.categories_max'");
    // The two-way switch off for this person: nothing about categories is sent, even with the setting on
    await pool.query("update feature_switches set state = 'off' where key = 'profile_two_way'");
    r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, city: "Houston" }, version: cur.version })).body;
    assertEquals(r.ok, true);
    bdCalls.length = 0;
    await worker(1);
    const put3 = bdCalls.find((c) => c.url.endsWith("/api/v2/user/update"));
    assert(put3, "the save is sent");
    assertEquals([new URLSearchParams(put3.body).get("services"), new URLSearchParams(put3.body).get("profession_id")], [null, null]);
    await pool.query("update feature_switches set state = 'everyone' where key = 'profile_two_way'");
    cur = (await call("GET", "/profile", fl.token)).body;
    // With the setting off nothing about categories is sent
    await pool.query("update settings set value = 'false' where key = 'bd.categories_match'");
    r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, categories: ["s9001"] }, version: cur.version })).body;
    assertEquals(r.ok, true);
    bdCalls.length = 0;
    await worker(1);
    const put2 = bdCalls.find((c) => c.url.endsWith("/api/v2/user/update"));
    assert(put2, "the save is sent");
    assertEquals([new URLSearchParams(put2.body).get("services"), new URLSearchParams(put2.body).get("profession_id")], [null, null]);
  } finally {
    await pool.query("update settings set value = 'true' where key = 'bd.categories_match'");
    await pool.query("update settings set value = '25' where key = 'profile.categories_max'");
    for (const k of Object.keys(bdEdits)) delete bdEdits[k];
    bdKeeps = false;
    for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
    await pool.query("update member_profiles set body = body - 'categories' where person_id = $1 and side = 'freelancer'", [fl.id]);
    await pool.query("delete from bd_categories where key in ('s9003', 's9002', 's9001', 'p900')");
  }
});

// Step 128 (AI review 94): the main category on the two-way path, and nothing of it with the switch skills_layout off
Deno.test("step 128: the main category follows the public page both ways, only with the switch on", async () => {
  const was = (await pool.query("select key, state from feature_switches where key in ('bd_profile_sync', 'profile_two_way', 'skills_layout')")).rows;
  const matchWas = (await pool.query("select value from settings where key = 'bd.categories_match'")).rows[0]?.value;
  await pool.query("update feature_switches set state = 'everyone' where key in ('bd_profile_sync', 'profile_two_way', 'skills_layout')");
  const made = (await pool.query("insert into bd_categories (key, kind, bd_id, top_key, parent_key, name, slug, sort, active) values ('p910', 'top', 910, 'p910', null, 'Paralegal Services', 'paralegal-services-128', 1, true), ('s9101', 'sub', 9101, 'p910', null, 'Family Law', 'family-law-128', 1, true), ('p911', 'top', 911, 'p911', null, 'Virtual Assistant', 'virtual-assistant-128', 2, true), ('s9111', 'sub', 9111, 'p911', null, 'Inbox Management', 'inbox-128', 1, true) on conflict (key) do nothing returning key")).rows.map((r: { key: string }) => r.key);
  await pool.query("update settings set value = 'true' where key = 'bd.categories_match'");
  bdMode = "ok"; bdKeeps = true;
  for (const k of Object.keys(bdEdits)) delete bdEdits[k];
  const sentOf = async () => { bdCalls.length = 0; await worker(1); const put = bdCalls.find((c) => c.url.endsWith("/api/v2/user/update")); assert(put, "the save is sent"); return new URLSearchParams(put.body); };
  try {
    // Never matched, nothing chosen in DELA: the form opens with the page's profession as the main category
    await pool.query("update member_profiles set body = (body - 'categories') - 'category_top', bd_snapshot = null, bd_state = 'none' where person_id = $1 and side = 'freelancer'", [fl.id]);
    bdEdits.profession_id = "910"; bdEdits.services = "9101";
    let cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.category_top, cur.body.categories], ["p910", ["s9101"]]);
    assert(!cur.listing_pulled.includes("Main category"), "filled in quietly: nobody changed the website: " + String(cur.listing_pulled));
    // A main category chosen in DELA goes to the page as its profession, with the picks as they are
    let r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, category_top: "p911" }, version: cur.version })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    let sent = await sentOf();
    assertEquals([sent.get("profession_id"), sent.get("services")], ["911", "9101"], "the main category is the page's profession");
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.category_top, cur.listing_pulled], ["p911", []], "nothing changed, nothing taken");
    // The profession is changed on the public page: the form's main category follows it
    bdEdits.profession_id = "910";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.category_top, cur.listing_pulled], ["p910", ["Main category"]]);
    // A page profession that is not a main category never empties the one chosen
    bdEdits.profession_id = "77777";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.category_top, cur.listing_pulled], ["p910", []]);
    // AI review 100: DELA's own list cannot be read while the page is read: no note, nothing taken, the snapshot keeps its main category
    const snapTop = async () => (await pool.query("select bd_snapshot->>'category_top' t from member_profiles where person_id = $1 and side = 'freelancer'", [fl.id])).rows[0].t;
    const topBefore = await snapTop();
    bdEdits.profession_id = "911";
    await pool.query("alter function dela_categories() rename to dela_categories_gone");
    try { cur = (await call("GET", "/profile", fl.token)).body; } finally { await pool.query("alter function dela_categories_gone() rename to dela_categories"); }
    assertEquals([cur.body.category_top, cur.listing_pulled], ["p910", []]);
    assertEquals(await snapTop(), topBefore, "a short failure is not remembered as the page's main category");
    bdEdits.profession_id = "910";
    // AI review 100: the two-way match path (bd.push_categories off): a main category with no picks goes to the page alone
    cur = (await call("GET", "/profile", fl.token)).body;
    r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, category_top: "p911", categories: [] }, version: cur.version })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    sent = await sentOf();
    assertEquals([sent.get("profession_id"), sent.get("services")], ["911", null], "the profession alone, the page's services left as they are");
    bdEdits.profession_id = "910"; bdEdits.services = "9101";
    cur = (await call("GET", "/profile", fl.token)).body;
    // Switch off (the older picker): the profession comes from the first pick, as before step 128, whatever the main category says
    await pool.query("update feature_switches set state = 'off' where key = 'skills_layout'");
    cur = (await call("GET", "/profile", fl.token)).body;
    r = (await call("POST", "/profile/save", fl.token, { body: { ...cur.body, categories: ["s9111", "s9101"] }, version: cur.version })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    const saved = (await pool.query("select body->'categories' c, body->>'category_top' t from member_profiles where person_id = $1 and side = 'freelancer'", [fl.id])).rows[0];
    assertEquals(saved.c, ["s9111", "s9101"], "the picks keep their order");
    sent = await sentOf();
    assertEquals(sent.get("profession_id"), "911", "the first pick's top, not the main category");
    // and the page's profession is not taken into a main category the older picker cannot show
    bdEdits.profession_id = "910";
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals(saved.t, "", "the save keeps no main category with the switch off");
    assert(!cur.listing_pulled.includes("Main category"), String(cur.listing_pulled));
    assertEquals(cur.body.category_top, "", "the page's profession (910, not the first pick's 911) is not taken in");
    // The switch on again, with a snapshot that holds categories but no main category (every synced freelancer on day
    // one): the empty main category is filled from the page, without the "Updated from your public page" note
    await pool.query("update feature_switches set state = 'everyone' where key = 'skills_layout'");
    const before = (await pool.query("select bd_snapshot s from member_profiles where person_id = $1 and side = 'freelancer'", [fl.id])).rows[0].s;
    assert(Array.isArray(before.categories) && !("category_top" in before), JSON.stringify(before));
    cur = (await call("GET", "/profile", fl.token)).body;
    assertEquals([cur.body.category_top, cur.listing_pulled], ["p910", []]);
  } finally {
    if (matchWas !== undefined) await pool.query("update settings set value = $1 where key = 'bd.categories_match'", [matchWas]);
    for (const k of Object.keys(bdEdits)) delete bdEdits[k];
    bdKeeps = false;
    for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
    await pool.query("update member_profiles set body = (body - 'categories') - 'category_top' where person_id = $1 and side = 'freelancer'", [fl.id]);
    if (made.length) await pool.query("delete from bd_categories where key = any($1)", [made]);
  }
});

Deno.test("step 130f: the address given for the LinkedIn check is the profile's LinkedIn address (the freelancer's form has no box for it)", async () => {
  const was = (await pool.query("select key, state from feature_switches where key in ('profiles', 'freelancer_verification', 'bd_profile_sync', 'profile_contact_rule')")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('profiles', 'freelancer_verification')");
  await pool.query("update feature_switches set state = 'off' where key in ('bd_profile_sync')");
  try {
    const base = { first_name: "Lin", last_name: "Kedd", headline: "Billing specialist", summary: "I keep a firm's billing on time.", practice_areas: ["Family law"],
      services: [{ title: "Billing", for_whom: "Small firms", price_from_cents: 5000, price_to_cents: 9000, unit: "hour" }], experience: "6 years", software: "Clio",
      timezone: "Central", capacity_hours_week: "10", acknowledged: true };
    // 1. A saved profile with no address: the item is missing, and the check's address fills it
    const a = await member(61, "fl_free");
    let r = (await call("POST", "/profile/save", a.token, { body: base, version: 0 })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    assert(r.state.missing.includes("linkedin"), "no address yet: the item is missing");
    const v1 = r.version, urlA = "https://www.linkedin.com/in/lin-kedd-130f";
    r = (await call("POST", "/linkedin/submit", a.token, { url: urlA })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    assert(!r.state.missing.includes("linkedin"), "the answer to the check already says the item is done");
    let p = (await call("GET", "/profile", a.token)).body;
    assertEquals(p.body.linkedin, urlA, "the checked address is kept in the profile");
    assert(!p.state.missing.includes("linkedin"));
    assertEquals(p.version, v1 + 1, "one new version, so an open form sees the change");
    assertEquals(p.body.headline, "Billing specialist", "nothing else in the profile changed");
    // AI review 128: a form opened before the check holds the older version. Its save is refused as "changed elsewhere"
    // and nothing is lost on the server; the page itself reads the new version when the check answers (profile-menu-test.js)
    r = (await call("POST", "/profile/save", a.token, { body: { ...base, headline: "Typed before the check" }, version: v1 })).body;
    assertEquals(r.reason, "changed_elsewhere");
    assertEquals((await call("GET", "/profile", a.token)).body.body.linkedin, urlA);
    // The same address again changes nothing
    r = (await call("POST", "/linkedin/submit", a.token, { url: urlA })).body;
    assertEquals(r.duplicate, true);
    assertEquals((await call("GET", "/profile", a.token)).body.version, v1 + 1);
    // A new address for a new check replaces it
    const urlA2 = "https://www.linkedin.com/in/lin-kedd-new-130f";
    assertEquals((await call("POST", "/linkedin/submit", a.token, { url: urlA2 })).body.ok, true);
    p = (await call("GET", "/profile", a.token)).body;
    assertEquals(p.body.linkedin, urlA2);
    // An address the check refuses changes nothing
    assertEquals((await call("POST", "/linkedin/submit", a.token, { url: "https://example.com/in/lin" })).body.reason, "bad_linkedin");
    assertEquals((await call("GET", "/profile", a.token)).body.body.linkedin, urlA2);
    // A save from the form without the box (it sends the address it loaded) keeps it; a form that sends none gets the check's
    r = (await call("POST", "/profile/save", a.token, { body: { ...base, headline: "Billing and collections" }, version: p.version })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    p = (await call("GET", "/profile", a.token)).body;
    assertEquals([p.body.linkedin, p.body.headline], [urlA2, "Billing and collections"]);
    assert(!p.state.missing.includes("linkedin"));
    // 2. The check asked for before any profile was saved: no profile is made by the check, and the first save takes the address
    const b = await member(62, "fl_free");
    const urlB = "https://www.linkedin.com/in/first-check-130f";
    assertEquals((await call("POST", "/linkedin/submit", b.token, { url: urlB })).body.ok, true);
    assertEquals((await pool.query("select count(*)::int n from member_profiles where person_id = $1", [b.id])).rows[0].n, 0, "the check does not create a profile");
    r = (await call("POST", "/profile/save", b.token, { body: { ...base, first_name: "Fay" }, version: 0 })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    assert(!r.state.missing.includes("linkedin"));
    assertEquals((await call("GET", "/profile", b.token)).body.body.linkedin, urlB);
    // AI review 128: the address kept from a check never goes to the public listing (step 67's rule), also on a save
    // that updates the listing
    await pool.query("update feature_switches set state = 'everyone' where key in ('bd_profile_sync', 'profile_contact_rule')");
    const urlF = "https://www.linkedin.com/in/fran-lancer-130f";
    assertEquals((await call("POST", "/linkedin/submit", fl.token, { url: urlF })).body.ok, true);
    const curF = (await call("GET", "/profile", fl.token)).body;
    assertEquals(curF.body.linkedin, urlF);
    r = (await call("POST", "/profile/save", fl.token, { body: { ...curF.body, hours: "Weekday afternoons, step 130f" }, version: curF.version, directory: true })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    bdCalls.length = 0;
    await worker(2);
    const putF = bdCalls.filter((c) => c.url.endsWith("/api/v2/user/update"));
    assert(putF.length > 0, "the listing is updated by the save");
    for (const c of putF) {
      assert(!c.body.toLowerCase().includes("linkedin"), "no LinkedIn address in what the listing is sent: " + c.body.slice(0, 300));
      assertEquals([new URLSearchParams(c.body).get("website"), new URLSearchParams(c.body).get("booking_link")], [null, null]);
    }
    await pool.query("update feature_switches set state = 'off' where key = 'bd_profile_sync'");
    // 3. An attorney's profile is not touched by any of this: the LinkedIn box there is the attorney's own
    const c = await member(63, "att_free");
    r = (await call("POST", "/profile/save", c.token, { body: { first_name: "Ann", last_name: "Torney", firm_name: "Torney Law", practice_areas: ["Family law"], jurisdictions: ["TX"], city: "Austin", state: "TX", website: "https://torneylaw.example", booking_link: "https://book.example/ann" }, version: 0 })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    p = (await call("GET", "/profile", c.token)).body;
    assertEquals([p.body.website, p.body.booking_link, p.body.linkedin], ["https://torneylaw.example", "https://book.example/ann", ""]);
  } finally {
    for (const x of was) await pool.query("update feature_switches set state = $2 where key = $1", [x.key, x.state]);
  }
});

Deno.test("step 150: the link to the state bar profile goes with a license, can change while it is checked, and a bad one is refused", async () => {
  await pool.query(`update feature_switches set state = 'everyone' where key in ${SWITCHES}`);
  const before = (await pool.query("select state from feature_switches where key = 'license_bar_link'")).rows[0].state;
  try {
    const m = await member(71, "att_plus");
    const other = await member(72, "att_plus");
    // Switch off: no box, and a pasted link is left out
    await pool.query("update feature_switches set state = 'off' where key = 'license_bar_link'");
    assertEquals((await call("GET", "/profile", m.token)).body.settings.bar_link_on, false);
    let r = (await call("POST", "/licenses/add", m.token, { request_id: "bl0", region: "CA", bar_number: "310001", name_on_record: "Lee Link", method: "video", profile_url: "https://apps.calbar.ca.gov/x" })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    assertEquals((await pool.query("select profile_url from licenses where id = $1", [r.id])).rows[0].profile_url, "");
    assertEquals((await call("POST", "/licenses/link", m.token, { id: r.id, profile_url: "https://apps.calbar.ca.gov/x" })).body.reason, "not_available");
    await call("POST", "/licenses/action", m.token, { id: r.id, action: "withdraw" });
    // Switch on
    await pool.query("update feature_switches set state = 'everyone' where key = 'license_bar_link'");
    assertEquals((await call("GET", "/profile", m.token)).body.settings.bar_link_on, true);
    r = (await call("POST", "/licenses/add", m.token, { request_id: "bl1", region: "CA", bar_number: "310002", name_on_record: "Lee Link", method: "video", profile_url: "javascript:alert(1)" })).body;
    assertEquals(r.reason, "bad_profile_link");
    r = (await call("POST", "/licenses/add", m.token, { request_id: "bl2", region: "CA", bar_number: "310002", name_on_record: "Lee Link", method: "video", profile_url: "https://apps.calbar.ca.gov/" + "a".repeat(700) })).body;
    assertEquals(r.reason, "bad_profile_link", "a link over the length is refused, never cut short and saved");
    r = (await call("POST", "/licenses/add", m.token, { request_id: "bl3", region: "CA", bar_number: "310002", name_on_record: "Lee Link", method: "video", profile_url: "apps.calbar.ca.gov/attorney/Licensee/Detail/310002" })).body;
    assertEquals(r.ok, true, JSON.stringify(r));
    const id = r.id;
    const mine = (await call("GET", "/profile", m.token)).body;
    assertEquals(mine.licenses.find((l: { id: string }) => l.id === id).profile_url, "https://apps.calbar.ca.gov/attorney/Licensee/Detail/310002");
    assertEquals(mine.state.verification, "pending", "the link verifies nothing");
    // Only the license's own attorney changes it; the same link twice is one change
    assertEquals((await call("POST", "/licenses/link", other.token, { id, profile_url: "https://www.texasbar.com/x" })).body.reason, "not_found");
    assertEquals((await call("POST", "/licenses/link", m.token, { id, profile_url: "https://me:pw@apps.calbar.ca.gov/x" })).body.reason, "bad_profile_link");
    r = (await call("POST", "/licenses/link", m.token, { id, profile_url: "https://apps.calbar.ca.gov/attorney/Licensee/Detail/310002?v=2" })).body;
    assertEquals([r.ok, r.duplicate, r.profile_url], [true, false, "https://apps.calbar.ca.gov/attorney/Licensee/Detail/310002?v=2"]);
    r = (await call("POST", "/licenses/link", m.token, { id, profile_url: "https://apps.calbar.ca.gov/attorney/Licensee/Detail/310002?v=2" })).body;
    assertEquals(r.duplicate, true);
    assertEquals(Number((await pool.query("select count(*) n from verification_events where subject_id = $1 and action = 'link_set'", [id])).rows[0].n), 1);
    // The Lawfecta Team reads the link and its website name; a member cannot
    const q = (await call("GET", "/admin/verify", staff.token)).body.data.licenses.find((l: { id: string }) => l.id === id);
    assertEquals([q.profile_url, q.profile_host], ["https://apps.calbar.ca.gov/attorney/Licensee/Detail/310002?v=2", "apps.calbar.ca.gov"]);
    await call("POST", "/licenses/action", m.token, { id, action: "withdraw" });
  } finally {
    await pool.query("update feature_switches set state = $1 where key = 'license_bar_link'", [before]);
  }
});

Deno.test("teardown", async () => {
  await pool.end();
});
