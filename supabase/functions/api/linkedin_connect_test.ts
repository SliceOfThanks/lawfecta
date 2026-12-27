// Step 140 API tests (docs/briefs/step-140-connect-linkedin.md): "Connect LinkedIn". The name comparison, the sign-in
// address, and the whole journey with a stand-in for LinkedIn: a matching name passes at once, a different name goes
// to the Lawfecta Team, cancelling changes nothing, and a code LinkedIn refuses or an outage says so plainly.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/linkedin_connect_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { addressFits, authorizeUrl, namesMatch, nameWords } from "./lib/profiles/linkedin.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const CLIENT = "li-test-client", SECRET = "li-test-secret-0000"; // rules-ok: made-up test keys
// What the stand-in LinkedIn answers for each one-use code
const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
const people: Record<string, { sub: string; given_name: string; family_name: string; name: string }> = {
  "code-fran": { sub: "li-sub-fran-" + RUN, given_name: "Fran", family_name: "Lancer", name: "Fran Lancer" },
  "code-other-name": { sub: "li-sub-olga-" + RUN, given_name: "Olga", family_name: "Someone-Else", name: "Olga Someone-Else" },
  "code-una": { sub: "li-sub-una-" + RUN, given_name: "Una", family_name: "Honest", name: "Una Honest" },
  "code-fran-two": { sub: "li-sub-fran2-" + RUN, given_name: "Fran", family_name: "Lancer", name: "Fran Lancer" },
  "code-fran-married": { sub: "li-sub-fran-" + RUN, given_name: "Fran", family_name: "Newname", name: "Fran Newname" },
  "code-same-account": { sub: "li-sub-fran-" + RUN, given_name: "Theo", family_name: "Third", name: "Theo Third" },
};
const liCalls: Array<{ url: string; body: string; auth: string }> = [];
let liMode: "ok" | "down" = "ok";
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  liCalls.push({ url, body: String(init.body ?? ""), auth: new Headers(init.headers).get("authorization") ?? "" });
  if (liMode === "down") return new Response("upstream", { status: 503 });
  if (url === "https://www.linkedin.com/oauth/v2/accessToken") {
    const q = new URLSearchParams(String(init.body));
    assertEquals(q.get("client_id"), CLIENT); assertEquals(q.get("client_secret"), SECRET); assertEquals(q.get("grant_type"), "authorization_code");
    assertEquals(q.get("redirect_uri"), "https://lawfecta.com/dela");
    const code = q.get("code") ?? "";
    return people[code] ? Response.json({ access_token: "at-" + code, expires_in: 60 }) : Response.json({ error: "invalid_request" }, { status: 400 });
  }
  if (url === "https://api.linkedin.com/v2/userinfo") {
    const code = (new Headers(init.headers).get("authorization") ?? "").replace("Bearer at-", "");
    return people[code] ? Response.json(people[code]) : new Response("{}", { status: 401 });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;

let keys = true;
const deps: Deps = { rpc, env: (k) => ({ DELA_ORIGINS: "https://lawfecta.com", ...(keys ? { LINKEDIN_CLIENT_ID: CLIENT, LINKEDIN_CLIENT_SECRET: SECRET } : {}) } as Record<string, string>)[k] ?? "", fetch: fakeFetch };

async function call(method: string, path: string, session: string, body?: unknown, origin = "https://lawfecta.com") {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin, "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}

async function member(n: number, plan: string, first: string, last: string) {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await pool.query("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, first + " " + last, `li${n}-${RUN}@login.invalid`])).rows[0].id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  await pool.query("select dela_profile_save($1, $2)", [id, JSON.stringify({ side, body: { first_name: first, last_name: last }, missing: [], version: 0 })]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const FRAN = "https://www.linkedin.com/in/fran-lancer-" + RUN; // one address per run, so a second run does not meet the first
const stateOf = (go: string) => new URL(go).searchParams.get("state") ?? "";
const SWITCHES = "('profiles', 'freelancer_verification', 'linkedin_connect')";
type M = Awaited<ReturnType<typeof member>>;
let fl: M, olga: M, theo: M, att: M, staff: M;

Deno.test("the name comparison: the same person under small differences, and no one else", () => {
  assert(namesMatch("Joseph", "Rapuano", "Joe", "Rapuano"), "a known short form");
  assert(namesMatch("Rob", "Stone", "Robert", "Stone"), "one name starts with the other");
  assert(namesMatch("José", "Núñez", "Jose", "Nunez"), "accents do not count");
  assert(namesMatch("MARY ANNE", "O'Neil", "Mary", "Oneil"), "capitals, a middle name and an apostrophe do not count");
  assert(namesMatch("Ana", "De La Cruz", "Ana", "Delacruz"), "a last name written together or apart");
  assert(namesMatch("Nicole", "Roach", "Nicole R.", "Roach, Esq."), "an initial and a title do not count");
  assert(namesMatch("Lina", "Smith-Jones", "Lina", "Jones"), "one shared last name is enough");
  assert(!namesMatch("Brenda", "Rodriguez", "Brendaly", "Financial"), "a business name is not the person");
  assert(!namesMatch("Joe", "Rapuano", "Joe", "Romano"), "a different last name");
  assert(!namesMatch("Maria", "Stone", "Mark", "Stone"), "a different first name with the same last name");
  assert(!namesMatch("Ana", "De La Cruz", "Ana", "De La Rosa"), "small words alone (de, la) are not a shared last name");
  assert(!namesMatch("Al", "Li", "Alan", "Li"), "two letters are too few to start with");
  assert(!namesMatch("", "Stone", "Mark", "Stone") && !namesMatch("Mark", "Stone", "Mark", ""), "a missing name never matches");
  assertEquals(nameWords("Dr. Zoë  van-der Berg Jr."), ["zoe", "van", "der", "berg"]);
});

Deno.test("the address typed must carry the last name LinkedIn gave", () => {
  assert(addressFits("https://www.linkedin.com/in/joe-rapuano-358010207", "Rapuano"));
  assert(addressFits("https://www.linkedin.com/in/francineaharris/", "Harris"), "written together");
  assert(addressFits("https://uk.linkedin.com/in/jos%C3%A9-n%C3%BA%C3%B1ez-1", "Núñez"), "accents and a country address");
  assert(addressFits("https://www.linkedin.com/in/lina-jones", "Smith-Jones"), "one full word of a double last name");
  assert(!addressFits("https://www.linkedin.com/in/brendaly-financial-a572433b3", "Rodriguez"), "a business page name");
  assert(!addressFits("https://www.linkedin.com/in/someone-else", "Rapuano"), "another person's handle");
  assert(addressFits("https://www.linkedin.com/in/li-wei", "Li"), "a two-letter last name");
  assert(!addressFits("https://example.com/in/rapuano", "Rapuano") && !addressFits("https://www.linkedin.com/in/rapuano", ""), "not LinkedIn, or no name");
});

Deno.test("the LinkedIn address asks only for the name", () => {
  const u = new URL(authorizeUrl("abc", "https://www.lawfecta.co/dela", "st4te"));
  assertEquals(u.origin + u.pathname, "https://www.linkedin.com/oauth/v2/authorization");
  assertEquals(u.searchParams.get("scope"), "openid profile");
  assertEquals(u.searchParams.get("redirect_uri"), "https://www.lawfecta.co/dela");
  assertEquals(u.searchParams.get("response_type"), "code");
  assertEquals(u.searchParams.get("state"), "st4te");
});

let una: M, fran2: M;
let switchesBefore: Array<{ key: string; state: string }> = [];
Deno.test("setup", async () => {
  switchesBefore = (await pool.query(`select key, state from feature_switches where key in ${SWITCHES}`)).rows;
  await pool.query(`update feature_switches set state = 'everyone' where key in ('profiles', 'freelancer_verification')`);
  await pool.query(`update feature_switches set state = 'off' where key = 'linkedin_connect'`);
  fl = await member(1, "fl_free", "Fran", "Lancer");
  olga = await member(2, "fl_plus", "Olive", "Lancer");
  theo = await member(3, "fl_pro", "Theo", "Third");
  att = await member(4, "att_free", "Al", "Attorney");
  staff = await member(5, "att_free", "Sam", "Staff");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'reviewer')", [staff.id]);
  una = await member(6, "fl_free", "Una", "Honest");
  fran2 = await member(7, "fl_free", "Fran", "Lancer");
});

Deno.test("off, not set up, and who may use it", async () => {
  const url = FRAN;
  assertEquals((await call("POST", "/linkedin/connect/start", fl.token, { url })).body.reason, "connect_off");
  assertEquals((await call("GET", "/me", fl.token)).body.me.switches.linkedin_connect, false, "the page is told the switch is off");
  await pool.query(`update feature_switches set state = 'everyone' where key = 'linkedin_connect'`);
  assertEquals((await call("GET", "/me", fl.token)).body.me.switches.linkedin_connect, true, "the page is told the switch is on");
  keys = false;
  assertEquals((await call("POST", "/linkedin/connect/start", fl.token, { url })).body.reason, "connect_not_ready", "without the LinkedIn keys nothing starts");
  keys = true;
  assertEquals((await call("POST", "/linkedin/connect/start", att.token, { url })).status, 403, "attorneys have a license check, not this one");
  assertEquals((await call("POST", "/linkedin/connect/finish", att.token, { state: "x", code: "y" })).status, 403);
  assertEquals((await call("POST", "/linkedin/connect/start", fl.token, { url: "https://example.com/fran" })).body.reason, "bad_linkedin");
  assertEquals((await call("POST", "/linkedin/connect/start", fl.token, { url }, "https://evil.example")).status, 400, "LinkedIn only ever sends the member back to an allowed site");
  assertEquals((await pool.query("select count(*)::int n from linkedin_connects where person_id = $1", [fl.id])).rows[0].n, 0, "nothing was started by the refused tries");
});

Deno.test("a matching name passes the check at once, and the Team is not asked", async () => {
  const s = (await call("POST", "/linkedin/connect/start", fl.token, { url: FRAN })).body;
  assert(s.ok && s.go.startsWith("https://www.linkedin.com/oauth/v2/authorization?"), "the page is sent to LinkedIn's own sign-in");
  // Step 130f: the address given for the sign-in is kept as the profile's LinkedIn address (the form has no box for it)
  const kept130f = (await pool.query("select body->>'linkedin' li from member_profiles where person_id = $1 and side = 'freelancer'", [fl.id])).rows[0];
  assert(kept130f && kept130f.li === FRAN, "the profile holds the address the sign-in was started with: " + JSON.stringify(kept130f));
  const go = new URL(s.go), state = stateOf(s.go);
  assertEquals(go.searchParams.get("client_id"), CLIENT);
  assertEquals(go.searchParams.get("redirect_uri"), "https://lawfecta.com/dela");
  assert(state.length >= 40, "a long secret word ties the sign-in to this member");
  assertEquals((await pool.query("select count(*)::int n from linkedin_connects where state_hash = $1", [state])).rows[0].n, 0, "the secret word itself is not stored, only its hash");
  // Another member who got hold of the link cannot use it
  assertEquals((await call("POST", "/linkedin/connect/finish", olga.token, { state, code: "code-fran" })).body.reason, "connect_expired");
  liCalls.length = 0;
  const r = (await call("POST", "/linkedin/connect/finish", fl.token, { state, code: "code-fran" })).body;
  assert(r.ok && r.outcome === "verified" && r.status === "verified", JSON.stringify(r));
  assertEquals(r.state.verification, "verified");
  assertEquals(liCalls.map((c) => c.url), ["https://www.linkedin.com/oauth/v2/accessToken", "https://api.linkedin.com/v2/userinfo"]);
  const c = (await pool.query("select method, status, name_matches, decided_by, li_name, li_account, url from linkedin_checks where person_id = $1 and status <> 'withdrawn'", [fl.id])).rows[0];
  assertEquals([c.method, c.status, c.name_matches, c.decided_by, c.li_name, c.url], ["connect", "verified", true, null, "Fran Lancer", FRAN]);
  assert(/^[0-9a-f]{64}$/.test(c.li_account) && !c.li_account.includes("li-sub-fran"), "the LinkedIn account number is kept only as a hash");
  assertEquals((await call("GET", "/profile", fl.token)).body.linkedin.status, "verified");
  assert(!(await call("GET", "/admin/verify", staff.token)).body.data.linkedin.some((x: any) => x.bd_member_id === fl.bd), "the Team's list does not get it");
  // The page loads twice on the way back: the same answer, and LinkedIn is not asked again
  liCalls.length = 0;
  const again = (await call("POST", "/linkedin/connect/finish", fl.token, { state, code: "code-fran" })).body;
  assert(again.ok && again.duplicate && again.outcome === "verified");
  assertEquals(liCalls.length, 0);
  assertEquals((await pool.query("select count(*)::int n from linkedin_checks where person_id = $1", [fl.id])).rows[0].n, 1);
  const dup = (await call("POST", "/linkedin/connect/start", fl.token, { url: FRAN + "/" })).body;
  assert(dup.ok && dup.duplicate && dup.status === "verified" && !dup.go, "an address that is verified does not go to LinkedIn again");
});

Deno.test("a different name, or an account that passed for someone else, goes to the Team", async () => {
  let s = (await call("POST", "/linkedin/connect/start", olga.token, { url: "https://www.linkedin.com/in/olive-lancer-" + RUN })).body;
  let r = (await call("POST", "/linkedin/connect/finish", olga.token, { state: stateOf(s.go), code: "code-other-name" })).body;
  assert(r.ok && r.outcome === "team" && r.status === "pending" && r.reason === "name_differs", JSON.stringify(r));
  const row = (await call("GET", "/admin/verify", staff.token)).body.data.linkedin.find((x: any) => x.bd_member_id === olga.bd);
  assertEquals([row.method, row.linkedin_name, row.why, row.profile_name], ["connect", "Olga Someone-Else", "name_differs", "Olive Lancer"]);
  s = (await call("POST", "/linkedin/connect/start", theo.token, { url: "https://www.linkedin.com/in/theo-third-" + RUN })).body;
  r = (await call("POST", "/linkedin/connect/finish", theo.token, { state: stateOf(s.go), code: "code-same-account" })).body;
  assert(r.ok && r.outcome === "team" && r.reason === "account_in_use", "one LinkedIn account does not pass for two members");
  // The Team still decides by hand as before
  const mine = (await call("GET", "/admin/verify", staff.token)).body.data.linkedin.find((x: any) => x.bd_member_id === theo.bd);
  assert((await call("POST", "/admin/verify/linkedin", staff.token, { id: mine.id, decision: "verified", name_matches: true, badge_seen: true })).body.data.ok);
});

Deno.test("cancelled, refused by LinkedIn, LinkedIn down, and an unknown sign-in", async () => {
  const before = (await pool.query("select count(*)::int n from linkedin_checks where person_id = $1", [olga.id])).rows[0].n;
  let s = (await call("POST", "/linkedin/connect/start", olga.token, { url: "https://www.linkedin.com/in/olive-lancer-" + RUN })).body;
  let r = (await call("POST", "/linkedin/connect/finish", olga.token, { state: stateOf(s.go), error: "user_cancelled_login" })).body;
  assert(r.ok && r.outcome === "cancelled");
  s = (await call("POST", "/linkedin/connect/start", olga.token, { url: "https://www.linkedin.com/in/olive-lancer-" + RUN })).body;
  r = (await call("POST", "/linkedin/connect/finish", olga.token, { state: stateOf(s.go), code: "code-nobody-knows" })).body;
  assertEquals([r.ok, r.reason], [false, "linkedin_refused"]);
  s = (await call("POST", "/linkedin/connect/start", olga.token, { url: "https://www.linkedin.com/in/olive-lancer-" + RUN })).body;
  liMode = "down";
  r = (await call("POST", "/linkedin/connect/finish", olga.token, { state: stateOf(s.go), code: "code-fran" })).body;
  liMode = "ok";
  assertEquals([r.ok, r.reason], [false, "linkedin_unreachable"]);
  assertEquals((await call("POST", "/linkedin/connect/finish", olga.token, { state: "never-made", code: "code-fran" })).body.reason, "connect_expired");
  assertEquals((await call("POST", "/linkedin/connect/finish", olga.token, { code: "code-fran" })).status, 400);
  assertEquals((await pool.query("select count(*)::int n from linkedin_checks where person_id = $1", [olga.id])).rows[0].n, before, "none of these made or changed a check");
});

// AI review issue 123. LinkedIn's sign-in gives a name and never the profile address, so the address typed is not
// proven by the sign-in: these go to a person.
Deno.test("someone else's LinkedIn address does not pass by a sign-in to one's own account", async () => {
  // Her own account and her own name, but the address of a member who is verified
  let s = (await call("POST", "/linkedin/connect/start", una.token, { url: FRAN })).body;
  let r = (await call("POST", "/linkedin/connect/finish", una.token, { state: stateOf(s.go), code: "code-una" })).body;
  assert(r.ok && r.outcome === "team" && r.status === "pending" && r.reason === "address_differs", JSON.stringify(r));
  // The same name as the verified member, a LinkedIn account made for it, and her address
  s = (await call("POST", "/linkedin/connect/start", fran2.token, { url: FRAN + "/" })).body;
  r = (await call("POST", "/linkedin/connect/finish", fran2.token, { state: stateOf(s.go), code: "code-fran-two" })).body;
  assert(r.ok && r.outcome === "team" && r.reason === "address_in_use", JSON.stringify(r));
  const rows = (await call("GET", "/admin/verify", staff.token)).body.data.linkedin;
  assertEquals(rows.find((x: any) => x.bd_member_id === una.bd).why, "address_differs");
  assertEquals(rows.find((x: any) => x.bd_member_id === fran2.bd).why, "address_in_use");
  assertEquals((await call("GET", "/profile", fl.token)).body.linkedin.status, "verified", "the member whose address it is stays verified");
});

Deno.test("a verified member stays verified when a new sign-in does not pass", async () => {
  const s = (await call("POST", "/linkedin/connect/start", fl.token, { url: "https://www.linkedin.com/in/fran-newname-" + RUN })).body;
  const r = (await call("POST", "/linkedin/connect/finish", fl.token, { state: stateOf(s.go), code: "code-fran-married" })).body;
  assert(r.ok && r.outcome === "unchanged" && r.status === "verified" && r.reason !== "", JSON.stringify(r));
  const p = (await call("GET", "/profile", fl.token)).body.linkedin;
  assertEquals([p.status, p.url], ["verified", FRAN]);
  assertEquals((await pool.query("select count(*)::int n from linkedin_checks where person_id = $1", [fl.id])).rows[0].n, 1, "no check was made or ended");
});

Deno.test("cleanup", async () => {
  // The switches go back to what they were, and the test sign-ins and the staff role are removed (AI review issue 123)
  for (const s of switchesBefore) await pool.query("update feature_switches set state = $2 where key = $1", [s.key, s.state]);
  const ids = [fl, olga, theo, att, staff, una, fran2].map((m) => m.id);
  await pool.query("delete from sessions where person_id = any($1)", [ids]);
  await pool.query("delete from staff_roles where person_id = any($1)", [ids]);
  await pool.query("delete from access_list where bd_member_id = any($1)", [[fl, olga, theo, att, staff, una, fran2].map((m) => m.bd)]);
  await pool.end();
});
