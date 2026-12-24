// Step 146 (docs/briefs/step-146-community-market.md): the Community Marketplace and Resources, through the real
// handler and the local test database. A resource file is checked, stored privately and reaches a member only as a
// short-lived link made after the server checked the member may have it; the Marketplace lists are for attorneys;
// the Team's routes refuse a member; and with the switch off nothing of this release answers.
//   deno test -A supabase/functions/api/community_market_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { zipSync } from "npm:fflate@0.8.2";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const kept = new Map<string, Uint8Array>();
const signed: Array<{ path: string; seconds: number; name?: string }> = [];
const storage = {
  signUpload: (p: string) => Promise.resolve("https://storage.test/up/" + p),
  signDownload: (p: string, s: number, name?: string) => { signed.push({ path: p, seconds: s, name }); return Promise.resolve(`https://storage.test/get/${p}?exp=${s}`); },
  put: (p: string, b: Uint8Array) => { kept.set(p, b); return Promise.resolve(); }, remove: (ps: string[]) => { for (const p of ps) kept.delete(p); return Promise.resolve(); },
} as unknown as Storage;
const deps: Deps = { rpc, env: (k) => ({ AI_KEY_ENCRYPTION_SECRET: "market-test-secret-0123456789", DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: (async () => new Response("{}", { status: 404 })) as typeof fetch, storage };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
async function upload(session: string, id: string, name: string, bytes: Uint8Array, type = "application/octet-stream") {
  const res = await handle(new Request(`http://localhost/functions/v1/api/admin/resources/file?id=${id}&name=${encodeURIComponent(name)}`, { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": session, "content-type": type }, body: bytes as Uint8Array<ArrayBuffer> }), deps);
  return { status: res.status, body: await res.json() };
}
const text = (s: string) => new TextEncoder().encode(s);
// A real 1 by 1 PNG
const PNG1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const BD = await numberBlock();
type M = { token: string; id: string };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `mkt${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id };
}
const tag = "mkt" + BD;
const SW = ["community", "community_hub", "community_market", "master_pages", "talent_search", "profiles"];
let att: M, fl: M, team: M;
let was: Array<{ key: string; state: string }> = [];
let wasLinkedin: unknown = null;
let link = "", file = "", draft = "";
const MEMBER_ROUTES: Array<[string, string, unknown?]> = [["GET", "/community/market/resources"], ["GET", "/community/market/services"], ["GET", "/community/market/promotions"], ["POST", "/community/market/resource/open", { id: crypto.randomUUID() }]];

Deno.test("setup: an attorney, a freelancer with a service and a promotion, and a Team member", async () => {
  was = (await pool.query("select key, state from feature_switches where key = any($1)", [SW])).rows;
  wasLinkedin = (await one("select value from settings where key = 'verify.freelancer_linkedin'"))?.value ?? null;
  await pool.query("update feature_switches set state = 'everyone' where key = any($1) and key <> 'community_market'", [SW]);
  await pool.query("update feature_switches set state = 'off' where key = 'community_market'");
  await pool.query("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
  att = await member(1, "att_pro", "Ann Attorney"); fl = await member(2, "fl_plus", "Fay Freelancer"); team = await member(3, "att_pro", "Tess Team");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [team.id]);
  await pool.query(`insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', $2, '{}', 100, now())`,
    [fl.id, JSON.stringify({ first_name: "Fay", last_name: "Freelancer", headline: "Paralegal", practice_areas: [], software: [], skills: [], capacity_hours_week: 10, states_excluded: [],
      services: [{ title: `Discovery drafting ${tag}`, for_whom: "Family law firms", price_from_cents: 15000, price_to_cents: null, unit: "fixed" }] })]);
  await pool.query("select dela_profile_refresh($1, 'freelancer')", [fl.id]);
  await pool.query("insert into bd_posts (post_id, kind, bd_member_id, title, body, posted_on) values ($1, 'promotion', $2, $3, 'On your first project.', current_date)", [BD + 9, BD + 2, `Rush upgrade ${tag}`]);
  // The website's posts count as read just now, so the lists do not go and fetch them
  await pool.query("insert into bd_posts_state (id, ok, fetched_at, tried_at) values (1, true, now(), now()) on conflict (id) do update set ok = true, fetched_at = now(), tried_at = now()");
});

Deno.test("the switch off: nothing of this release answers a member, and the pages under Talent still do", async () => {
  for (const who of [att, fl]) for (const [m, path, body] of MEMBER_ROUTES) {
    const r = await call(m, path, who.token, body);
    assertEquals(r.body.reason, "not_open", `off: ${path} is shut`);
  }
  const me = await call("GET", "/me", att.token);
  assert(!me.body.switches?.community_market, "the page is told the switch is off");
  const sv = await call("GET", "/master/services?q=" + tag, att.token);
  assert(sv.body.ok && sv.body.services.length === 1, "the Services page under Talent answers as before: " + JSON.stringify(sv.body).slice(0, 200));
});

Deno.test("the Team's routes refuse a member, and take no file from one", async () => {
  for (const who of [att, fl]) {
    for (const [m, path, body] of [["GET", "/admin/resources"], ["GET", "/admin/resources/link?id=" + crypto.randomUUID()], ["POST", "/admin/resources/save", { title: `By a member ${tag}`, category: "Delegation", kind: "link", url: "https://example.com/a" }]] as Array<[string, string, unknown?]>) {
      const no = await call(m, path, who.token, body);
      assert(no.status === 403 || no.body.ok === false, "a member is refused " + path + ": " + no.status);
      assert(!JSON.stringify(no.body).includes("rows"), "and reads no list");
    }
    const up = await upload(who.token, crypto.randomUUID(), "guide.txt", text("A guide."));
    assert(up.status === 403 || up.body.ok === false, "a member cannot send a file");
  }
  assertEquals(kept.size, 0, "nothing reached storage");
  assertEquals((await one("select count(*)::int n from community_resources where title like $1", ["%" + tag])).n, 0, "and no resource was made");
});

Deno.test("the Team builds the catalog: a link, a file, and what is refused", async () => {
  const a = await call("POST", "/admin/resources/save", team.token, { title: `Readiness checklist ${tag}`, summary: "Identify tasks and roles.", category: "Delegation", format: "checklist", kind: "link", url: "https://example.com/readiness", audience: "attorneys", access: "everyone", sort: 10 });
  assert(a.body.ok && a.body.id, "a link resource for attorneys: " + JSON.stringify(a.body));
  link = a.body.id;
  assertEquals((await call("POST", "/admin/resources/save", team.token, { title: `Plan locked ${tag}`, category: "Delegation", kind: "link", url: "https://example.com/p", access: "plan" })).body.reason, "access_not_available", "a plan rule cannot be chosen yet");
  assertEquals((await call("POST", "/admin/resources/save", team.token, { title: `Bad link ${tag}`, category: "Delegation", kind: "link", url: "http://example.com/p" })).body.reason, "link_needed", "a link must start with https://");
  assertEquals((await call("POST", "/admin/resources/save", team.token, { title: `Client 123-45-6789 ${tag}`, category: "Delegation", kind: "link", url: "https://example.com/p" })).body.reason, "sensitive_data", "sensitive data in the words is refused");
  const f = await call("POST", "/admin/resources/save", team.token, { title: `Kickoff guide ${tag}`, summary: "Clarify scope and timelines.", category: "Freelance business", format: "guide", kind: "file", audience: "both", sort: 20 });
  assert(f.body.ok, "a file resource for everyone: " + JSON.stringify(f.body));
  file = f.body.id;
  const d = await call("POST", "/admin/resources/save", team.token, { title: `Team draft ${tag}`, category: "Drafts", kind: "link", url: "https://example.com/draft", audience: "both", access: "team" });
  draft = d.body.id;

  // The file: its name must be an allowed type, its contents must match, it must be within the size, and hold no sensitive data
  assertEquals((await upload(team.token, file, "tool.exe", text("MZ"))).body.reason, "wrong_type", "a type that is not on the list");
  assertEquals((await upload(team.token, file, "guide", text("no ending"))).body.reason, "wrong_type", "a name with no ending");
  assertEquals((await upload(team.token, file, "guide.pdf", text("this is not a PDF"))).body.reason, "wrong_type", "contents that are not what the name says");
  assertEquals((await upload(team.token, file, "guide.png", text("not a picture"))).body.reason, "wrong_type", "a picture that is no picture");
  assertEquals((await upload(team.token, file, "guide.txt", text("Client SSN 123-45-6789"))).body.reason, "sensitive_data", "a file that holds sensitive data");
  // Fix (AI review, issue 147): a file that passes for a DOCX but whose words cannot be read cannot be checked for
  // sensitive data. It used to be kept unchecked; it is refused.
  {
    const z = zipSync({ "[Content_Types].xml": text("<Types/>"), "word/document.xml": text("<w:document><w:body><w:p><w:r><w:t>" + "Client SSN 123-45-6789 ".repeat(300) + "</w:t></w:r></w:p></w:body></w:document>") }, { level: 9 });
    const name = text("word/document.xml");
    let at = -1;
    for (let i = 0; at < 0 && i < z.length - name.length; i++) if (name.every((c, j) => z[i + j] === c)) at = i;
    for (let i = at + name.length + 2; i < at + name.length + 30; i++) z[i] = 0xff;
    const kept = [...(storage as unknown as { files?: Map<string, unknown> }).files?.keys() ?? []].length;
    assertEquals((await upload(team.token, file, "guide.docx", z)).body.reason, "not_checked", "a file whose words cannot be read is refused, not kept unchecked");
    assertEquals([...(storage as unknown as { files?: Map<string, unknown> }).files?.keys() ?? []].length, kept, "and nothing of it is stored");
  }
  assertEquals((await upload(team.token, file, "guide.txt", new Uint8Array(0))).body.reason, "bad_request", "an empty file");
  await pool.query("update settings set value = '100'::jsonb where key = 'community.resource_max_kb'");
  const big = await upload(team.token, file, "guide.txt", text("A".repeat(100 * 1024 + 1)));
  assert(big.body.reason === "file_too_big" && big.body.max_kb === 100, "a file over the size in settings: " + JSON.stringify(big.body));
  await pool.query("update settings set value = '20480'::jsonb where key = 'community.resource_max_kb'");
  assertEquals((await upload(team.token, link, "guide.txt", text("A guide."))).body.reason, "not_a_file", "a link resource takes no file");
  assertEquals((await upload(team.token, crypto.randomUUID(), "guide.txt", text("A guide."))).body.reason, "not_found", "nor does a resource that is not there");
  assertEquals(kept.size, 0, "every refused file left storage empty");

  const up = await upload(team.token, file, "../Kickoff guide.txt", text("Step one: agree the scope."));
  assert(up.body.ok && !("path" in up.body) && !("old_path" in up.body), "a clean file is taken, and the answer does not carry its place in storage: " + JSON.stringify(up.body));
  const row = await one("select file, file_name, file_ext, file_bytes from community_resources where id = $1", [file]);
  assert(/^[0-9a-f-]{36}\.txt$/.test(row.file) && row.file_name === "Kickoff guide.txt" && row.file_ext === "txt" && row.file_bytes === 26, "it is stored under a made-up name; the member's download gets the tidy real one: " + JSON.stringify(row));
  assert(kept.has(`resources/${file}/${row.file}`) && kept.size === 1, "the bytes are in private storage");
  // A second file replaces the first, which leaves storage; a picture is cleaned like a discussion's image
  const up2 = await upload(team.token, file, "Kickoff.PNG", PNG1, "image/png");
  assert(up2.body.ok, "a picture is taken too: " + JSON.stringify(up2.body));
  const row2 = await one("select file, file_ext from community_resources where id = $1", [file]);
  assert(row2.file_ext === "png" && kept.size === 1 && kept.has(`resources/${file}/${row2.file}`) && !kept.has(`resources/${file}/${row.file}`), "the new file took the old one's place in storage");
  const list = await call("GET", "/admin/resources?q=" + tag, team.token);
  assert(list.body.ok && list.body.rows.length === 3 && list.body.max_kb === 20480 && list.body.link_minutes === 5 && list.body.switch_on === false, "the Team's list, with the numbers from settings: " + JSON.stringify(list.body).slice(0, 300));
  assert(!JSON.stringify(list.body).includes("resources/"), "it never carries a place in storage");
  const open = await call("GET", "/admin/resources/link?id=" + file, team.token);
  assert(open.body.ok && /^https:\/\/storage\.test\/get\/resources\//.test(open.body.url), "the Team opens the file from its page through a short link");
});

Deno.test("members: who sees what, and a file only as a short link after the check", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key = 'community_market'");
  const a = await call("GET", "/community/market/resources?q=" + tag, att.token);
  assert(a.body.ok && a.body.total === 2 && a.body.resources[0].id === link && a.body.resources[1].id === file, "an attorney sees the attorney resource and the one for everyone, in order: " + JSON.stringify(a.body).slice(0, 300));
  assert(!JSON.stringify(a.body).includes("example.com") && !JSON.stringify(a.body).includes("resources/"), "the list carries no address and no place in storage");
  const f = await call("GET", "/community/market/resources?q=" + tag, fl.token);
  assert(f.body.total === 1 && f.body.resources[0].id === file, "a freelancer sees only the one for everyone");
  assertEquals((await call("GET", `/community/market/resources?q=${tag}&category=Delegation`, att.token)).body.total, 1, "the category filter");
  assertEquals((await call("POST", "/community/market/resource/open", fl.token, { id: link })).body.reason, "not_found", "a freelancer cannot open the attorney resource by its id");
  assertEquals((await call("POST", "/community/market/resource/open", att.token, { id: draft })).body.reason, "not_found", "a \"Lawfecta Team only\" resource is not there for a member");
  const ln = await call("POST", "/community/market/resource/open", att.token, { id: link });
  assert(ln.body.ok && ln.body.kind === "link" && ln.body.url === "https://example.com/readiness", "the attorney opens the link");
  signed.length = 0;
  const dl = await call("POST", "/community/market/resource/open", fl.token, { id: file });
  assert(dl.body.ok && dl.body.kind === "file" && dl.body.minutes === 5 && dl.body.name === "Kickoff.PNG" && /^https:\/\/storage\.test\/get\/resources\//.test(dl.body.url) && !("path" in dl.body), "a freelancer gets a download link, never the place in storage: " + JSON.stringify(dl.body));
  assert(signed.length === 1 && signed[0].seconds === 300 && signed[0].name === "Kickoff.PNG", "the link lasts the minutes in settings and carries the file's name: " + JSON.stringify(signed));
  // A locked resource: listed as locked, and no link is ever made for it
  await pool.query("update community_resources set access = 'plan', access_ref = '{\"plans\": [\"att_business\"]}' where id = $1", [file]);
  signed.length = 0;
  const locked = await call("GET", "/community/market/resources?q=" + tag, fl.token);
  assert(locked.body.resources[0].locked === true, "a resource kept for another plan shows as locked");
  assertEquals((await call("POST", "/community/market/resource/open", fl.token, { id: file })).body.reason, "locked", "and the server refuses to open it");
  assertEquals(signed.length, 0, "no link was made");
  await pool.query("update community_resources set access = 'everyone', access_ref = '{}' where id = $1", [file]);
  // Hidden: gone at once
  await call("POST", "/admin/resources/save", team.token, { id: file, hidden: true });
  assertEquals((await call("POST", "/community/market/resource/open", fl.token, { id: file })).body.reason, "not_found", "a hidden resource does not open");
  await call("POST", "/admin/resources/save", team.token, { id: file, hidden: false });
  assertEquals((await call("POST", "/community/market/resource/open", att.token, { id: "not-an-id" })).status, 400, "a made-up id is a bad request");
});

Deno.test("the Marketplace: attorneys read Member Services and Member Promotions, freelancers are refused", async () => {
  const sv = await call("GET", "/community/market/services?q=" + tag, att.token);
  assert(sv.body.ok && sv.body.total === 1 && sv.body.services[0].title === `Discovery drafting ${tag}` && sv.body.services[0].source === "member" && sv.body.services[0].owner === fl.id, "Member Services: " + JSON.stringify(sv.body).slice(0, 300));
  const pr = await call("GET", "/community/market/promotions?q=" + tag, att.token);
  assert(pr.body.ok && pr.body.total === 1 && pr.body.promotions[0].title === `Rush upgrade ${tag}` && pr.body.promotions[0].source === "member", "Member Promotions: " + JSON.stringify(pr.body).slice(0, 300));
  for (const path of ["/community/market/services", "/community/market/promotions"]) {
    const no = await call("GET", path + "?q=" + tag, fl.token);
    assert(no.body.ok === false && no.body.reason === "not_open" && !JSON.stringify(no.body).includes(tag), "a freelancer is refused " + path);
  }
  await pool.query("update feature_switches set state = 'off' where key = 'community_hub'");
  assertEquals((await call("GET", "/community/market/services", att.token)).body.reason, "not_open", "with the new Community off the Marketplace is off too");
  assertEquals((await call("GET", "/community/market/resources", att.token)).body.reason, "not_open", "and so are Resources");
  await pool.query("update feature_switches set state = 'everyone' where key = 'community_hub'");
});

Deno.test("a file resource turned into a link leaves nothing in storage", async () => {
  assertEquals(kept.size, 1);
  const r = await call("POST", "/admin/resources/save", team.token, { id: file, kind: "link", url: "https://example.com/kickoff" });
  assert(r.body.ok && !("old_path" in r.body), "saved: " + JSON.stringify(r.body));
  assertEquals(kept.size, 0, "the old file left storage");
});

Deno.test("cleanup", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  if (wasLinkedin !== null) await pool.query("update settings set value = $1::jsonb where key = 'verify.freelancer_linkedin'", [JSON.stringify(wasLinkedin)]);
  await pool.query("update community_resources set hidden = true where title like $1", ["%" + tag]);
  await pool.end();
});
