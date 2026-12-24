// Step 147 (docs/briefs/step-147-community-vault.md): the Member Vault, through the real handler and the local test
// database. What is taken out of a pasted embed code; the two vaults that never mix; a member refused on the Team's
// routes; hosts that are not allowed, script and javascript: addresses; the switch off; a vault with no source; and
// the website page behind its own setting.
//   deno test -A supabase/functions/api/community_vault_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, vaultEmbed, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const logged: string[] = [];
for (const k of ["log", "error", "warn"] as const) { const o = console[k]; console[k] = (...a: unknown[]) => { logged.push(a.map(String).join(" ")); o(...a); }; }
const deps: Deps = { rpc, env: (k) => ({ AI_KEY_ENCRYPTION_SECRET: "vault-test-secret-0123456789", DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: (async () => new Response("{}", { status: 404 })) as typeof fetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const BD = await numberBlock();
type M = { token: string; id: string };
async function session(id: string, side: string): Promise<string> {
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return token;
}
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `vlt${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  return { token: await session(id, side), id };
}
const A_CODE = `<iframe src="https://app.baseline.is/embed/attorney-vault-${BD}?key=k1&amp;theme=light" width="100%" height="800" frameborder="0" onload="alert(1)" allowfullscreen></iframe>`;
const A_URL = `https://app.baseline.is/embed/attorney-vault-${BD}?key=k1&theme=light`;
const F_URL = `https://baseline.is/embed/freelancer-vault-${BD}`;
let att: M, fl: M, team: M, both: M, bothFl = "";
let was: Array<{ key: string; state: string }> = [];
let rows: Array<Record<string, unknown>> = [], settingsWas: Array<{ key: string; value: unknown }> = [];
const SW = "'community', 'community_hub', 'community_vault'";

Deno.test("what is taken out of a pasted embed code", () => {
  const ok = (s: string) => { const r = vaultEmbed(s); if (!r.ok) throw new Error("refused: " + s + " (" + r.reason + ")"); return r.embed; };
  const no = (s: string) => { const r = vaultEmbed(s); return r.ok ? "taken: " + r.embed.url : r.reason; };
  assertEquals(ok(A_CODE), { url: A_URL, kind: "frame", data: {} }, "an iframe gives its src, with &amp; read as &, and nothing else of the code");
  assertEquals(ok("  https://Baseline.is/embed/x  ").url, "https://baseline.is/embed/x", "a bare address is taken as it is, the host in lower case");
  assertEquals(ok("<iframe src='//app.baseline.is/e/1'></iframe>").url, "https://app.baseline.is/e/1", "an address that starts with // is read as https");
  assertEquals(ok('<div id="b"></div><script async src="https://cdn.baseline.is/embed.js" data-guide="abc-1" data-bad="x<y" onload="steal()" data-theme="light"></script>'),
    { url: "https://cdn.baseline.is/embed.js", kind: "script", data: { "data-guide": "abc-1", "data-theme": "light" } }, "a script gives its src and its plain data- values; onload and the rest are dropped");
  assertEquals(ok('<script src="https://evil.example/x.js"></script><iframe src="https://app.baseline.is/e/2"></iframe>').kind, "frame", "an iframe is taken before a script");
  assertEquals(ok('<iframe srcdoc="<script>alert(1)</script>"></iframe><iframe src="https://app.baseline.is/e/3"></iframe>').url, "https://app.baseline.is/e/3", "an iframe with no src is skipped");
  assertEquals(no('<iframe src="javascript:alert(document.cookie)"></iframe>'), "bad_address", "javascript: is refused");
  assertEquals(no("javascript:alert(1)"), "bad_address", "also as a bare address");
  assertEquals(no('<iframe src="data:text/html,<script>alert(1)</script>"></iframe>'), "no_address", "data: with code in it is refused");
  assertEquals(no('<iframe src="data:text/html,hello"></iframe>'), "bad_address", "and so is a plain data: address");
  assertEquals(no('<iframe src="http://app.baseline.is/e/1"></iframe>'), "bad_address", "http is refused");
  assertEquals(no("https://user:pw@baseline.is/e"), "bad_address", "a name and password in the address are refused");
  assertEquals(no("https://baseline.is:8443/e"), "bad_address", "a port is refused");
  assertEquals(no("https://localhost/e"), "bad_address", "a host with no dot is refused");
  assertEquals(no("https://baseline.is/e x"), "bad_address", "a space is refused");
  assertEquals(no("<script>alert(1)</script>"), "no_address", "code with no address gives none");
  assertEquals(no("<p>Hello</p>"), "no_address", "nor does plain HTML");
  assertEquals(no("   "), "no_address", "nor an empty box");
  assertEquals(no("https://baseline.is/" + "a".repeat(700)), "bad_address", "an overlong address is refused");
});

Deno.test("setup: an attorney, a freelancer, a member with both workspaces and a Team member", async () => {
  was = (await pool.query(`select key, state from feature_switches where key in (${SW})`)).rows;
  rows = (await pool.query("select * from community_vaults")).rows;
  settingsWas = (await pool.query("select key, value from settings where key in ('community.vault_hosts', 'community.vault_site_page')")).rows;
  await pool.query("update community_vaults set enabled = false, source_type = 'baseline', embed_kind = 'frame', embed_url = '', embed_data = '{}', site_path = ''");
  await pool.query(`update settings set value = '["baseline.is", "*.baseline.is"]' where key = 'community.vault_hosts'`);
  await pool.query("update settings set value = 'false' where key = 'community.vault_site_page'");
  await pool.query("update feature_switches set state = 'everyone' where key in ('community', 'community_hub')");
  await pool.query("update feature_switches set state = 'off' where key = 'community_vault'");
  att = await member(1, "att_free", "Ann Attorney"); fl = await member(2, "fl_free", "Fay Freelancer"); team = await member(3, "att_pro", "Tess Team"); both = await member(4, "att_pro", "Bo Both");
  await pool.query("select dela_ensure_side($1, 'freelancer', 'fl_pro', 'staff_grant')", [both.id]);
  bothFl = await session(both.id, "freelancer");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [team.id]);
});

Deno.test("the switch off: no vault, no source, and the sign-in answer says so", async () => {
  await pool.query("update community_vaults set embed_url = $1, enabled = true where audience = 'attorney'", [A_URL]);
  for (const m of [att, fl, team]) assertEquals((await call("GET", "/community/vault", m.token)).body, { ok: true, on: false }, "with the switch off the route says only that it is off");
  assertEquals((await call("GET", "/community/vault?preview=freelancer", team.token)).body, { ok: true, on: false }, "also to the Team");
  const me = await call("GET", "/me", att.token);
  assert(me.status === 200 && !(me.body.switches ?? me.body.me?.switches ?? {}).community_vault, "the page is told the switch is off");
  assert(!JSON.stringify((await call("GET", "/community/hub", att.token)).body).includes("baseline"), "and the Community page's own answer holds no vault address");
  await pool.query("update community_vaults set embed_url = '', enabled = false where audience = 'attorney'");
  await pool.query("update feature_switches set state = 'everyone' where key = 'community_vault'");
});

Deno.test("a vault with no source: coming soon, for members and the Team", async () => {
  const a = await call("GET", "/community/vault", att.token);
  assert(a.body.ok && a.body.on && a.body.audience === "attorney" && a.body.state === "soon" && a.body.source === null && a.body.live === false, "the attorney sees \"soon\" and gets no source: " + JSON.stringify(a.body));
  assert(a.body.height_px === 900 && a.body.wait_seconds === 12, "the height and the wait come from settings");
  const f = await call("GET", "/community/vault", fl.token);
  assert(f.body.audience === "freelancer" && f.body.state === "soon" && f.body.source === null, "so does the freelancer");
});

Deno.test("a member is refused on the Team's routes", async () => {
  for (const m of [att, fl]) {
    const read = await call("GET", "/admin/vaults", m.token);
    assert(read.status === 403 && !JSON.stringify(read.body).includes("baseline"), "a member cannot read the admin page: " + read.status);
    const save = await call("POST", "/admin/vaults/save", m.token, { audience: "attorney", embed: A_CODE, enabled: true });
    assertEquals(save.status, 403, "a member cannot save a vault");
  }
  assertEquals((await call("GET", "/admin/vaults", "no-such-session")).status, 401, "nor can someone who is not signed in");
  assert(!(await one("select count(*)::int n from community_vaults where embed_url <> '' or enabled")).n, "nothing was saved");
});

Deno.test("the Team saves: what is refused, what is kept, and the audit record", async () => {
  const save = (b: Record<string, unknown>) => call("POST", "/admin/vaults/save", team.token, b);
  const before = (await one("select count(*)::int n from audit_log where action = 'community_vault_saved'")).n;
  const bad = await save({ audience: "attorney", embed: '<iframe src="https://evil.example/embed/x"></iframe>' });
  assert(bad.body.ok === false && bad.body.reason === "host_not_allowed" && bad.body.host === "evil.example", "an embed code from a host that is not allowed is refused and the host is named: " + JSON.stringify(bad.body));
  assertEquals((await save({ audience: "attorney", embed: "https://baseline.is.evil.example/x" })).body.reason, "host_not_allowed", "a look-alike host is refused");
  assertEquals((await save({ audience: "attorney", embed: '<iframe src="javascript:alert(1)"></iframe>' })).body.reason, "bad_address", "a javascript: address is refused");
  assertEquals((await save({ audience: "attorney", embed: "<script>document.location='https://evil.example'</script>" })).body.reason, "no_address", "a script with no address is refused");
  assertEquals((await save({ audience: "attorney", embed: '<script src="https://evil.example/x.js"></script>' })).body.reason, "host_not_allowed", "a script from a host that is not allowed is refused");
  assertEquals((await save({ audience: "attorney", embed: "x".repeat(4001) })).body.reason, "bad_address", "an overlong paste is refused");
  assertEquals((await save({ audience: "attorney", enabled: true })).body.reason, "no_source", "a vault with no source cannot be turned on");
  assertEquals((await save({ audience: "everyone", embed: A_CODE })).body.reason, "not_found", "there is no third vault");
  assertEquals((await save({ audience: "attorney", source_type: "site_page" })).body.reason, "site_page_off", "the website page is refused while its setting is off");
  assertEquals((await save({ audience: "attorney", site_path: "https://evil.example/x" })).body.reason, "bad_path", "a website page must be a path");
  assertEquals((await one("select count(*)::int n from audit_log where action = 'community_vault_saved'")).n, before, "a refused change writes no audit line");

  const a = await save({ audience: "attorney", embed: A_CODE });
  assert(a.body.ok && a.body.ready === true, "the attorney embed code is taken: " + JSON.stringify(a.body));
  const row = await one("select * from community_vaults where audience = 'attorney'");
  assert(row.embed_url === A_URL && row.embed_kind === "frame" && row.enabled === false && !JSON.stringify(row).includes("onload") && !JSON.stringify(row).includes("<"), "only the address is kept, nothing else of the code: " + JSON.stringify(row));
  const audit = await one("select actor_id, detail from audit_log where action = 'community_vault_saved' and object_id = 'attorney' order by id desc limit 1");
  assert(audit.actor_id === team.id && audit.detail.embed.to === `https://app.baseline.is/embed/attorney-vault-${BD}` && !JSON.stringify(audit.detail).includes("k1"), "the audit record names who and the address, cut at the question mark: " + JSON.stringify(audit.detail));
  // Not turned on yet: the Team sees it, a member does not
  const pre = await call("GET", "/community/vault", team.token);
  assert(pre.body.state === "ready" && pre.body.source.url === A_URL && pre.body.live === false, "the Team sees the source before it is on");
  const notYet = await call("GET", "/community/vault", att.token);
  assert(notYet.body.state === "soon" && notYet.body.source === null && !JSON.stringify(notYet.body).includes("baseline"), "a member gets no source before it is on");
  assert((await save({ audience: "attorney", enabled: true })).body.ok, "the attorney vault is turned on");
  assert((await save({ audience: "freelancer", embed: F_URL, enabled: true })).body.ok, "the freelancer vault takes a bare address and is turned on in one save");
  const list = await call("GET", "/admin/vaults", team.token);
  assert(list.body.ok && list.body.vaults.length === 2 && list.body.vaults[0].audience === "attorney" && list.body.vaults[0].shown === true && list.body.vaults[1].embed_url === F_URL
    && list.body.hosts.includes("*.baseline.is") && list.body.site_page_on === false && list.body.site_host === "www.lawfecta.co", "the admin page lists both vaults and the rules: " + JSON.stringify(list.body));
  assert(!logged.join("\n").includes("baseline"), "no address was written to a log");
});

Deno.test("two vaults that never mix", async () => {
  const a = await call("GET", "/community/vault", att.token);
  assert(a.body.state === "ready" && a.body.live === true && a.body.audience === "attorney" && a.body.source.type === "baseline" && a.body.source.kind === "frame" && a.body.source.url === A_URL, "the attorney gets the attorney vault: " + JSON.stringify(a.body));
  assert(!JSON.stringify(a.body).includes("freelancer-vault"), "and nothing of the freelancer vault");
  const f = await call("GET", "/community/vault", fl.token);
  assert(f.body.state === "ready" && f.body.audience === "freelancer" && f.body.source.url === F_URL && !JSON.stringify(f.body).includes("attorney-vault"), "the freelancer gets the freelancer vault and nothing of the attorney vault");
  const fa = await call("GET", "/community/vault?preview=attorney", fl.token);
  assert(fa.body.ok === false && fa.body.reason === "not_found" && !JSON.stringify(fa.body).includes("baseline"), "a freelancer who asks for the attorney vault gets \"not found\": " + JSON.stringify(fa.body));
  const af = await call("GET", "/community/vault?preview=freelancer", att.token);
  assert(af.body.ok === false && af.body.reason === "not_found" && !JSON.stringify(af.body).includes("baseline"), "an attorney who asks for the freelancer vault gets \"not found\"");
  for (const q of ["?audience=attorney", "?side=attorney", "?preview=ATTORNEY", "?preview=attorney%00"]) {
    const r = await call("GET", "/community/vault" + q, fl.token);
    assert(!JSON.stringify(r.body).includes("attorney-vault"), "no other way of asking gives a freelancer the attorney vault: " + q);
  }
  assertEquals((await call("GET", "/community/vault", both.token)).body.source.url, A_URL, "a member with both workspaces sees the attorney vault in the Attorney workspace");
  assertEquals((await call("GET", "/community/vault", bothFl)).body.source.url, F_URL, "and the freelancer vault in the Freelancer workspace");
  assertEquals((await call("GET", "/community/vault?preview=freelancer", both.token)).body.reason, "not_found", "and cannot name the other from here");
  const tf = await call("GET", "/community/vault?preview=freelancer", team.token);
  assert(tf.body.audience === "freelancer" && tf.body.source.url === F_URL && tf.body.team === true, "the Team can look at the other vault");
});

Deno.test("turned off again, members see coming soon; a host taken off the list stops a source at once", async () => {
  const save = (b: Record<string, unknown>) => call("POST", "/admin/vaults/save", team.token, b);
  assertEquals((await save({ audience: "freelancer", embed: "" })).body.reason, "no_source", "the address cannot be taken from a vault that is on");
  assert((await save({ audience: "freelancer", enabled: false })).body.ok, "the freelancer vault is turned off");
  const f = await call("GET", "/community/vault", fl.token);
  assert(f.body.state === "soon" && f.body.source === null, "the freelancer sees \"soon\" and gets no source");
  assert((await save({ audience: "freelancer", enabled: true })).body.ok, "and on again");
  await pool.query(`update settings set value = '["example.org"]' where key = 'community.vault_hosts'`);
  const a = await call("GET", "/community/vault", att.token);
  assert(a.body.state === "soon" && a.body.source === null, "with Baseline off the list the saved address is no longer sent");
  await pool.query(`update settings set value = '["baseline.is", "*.baseline.is"]' where key = 'community.vault_hosts'`);
});

Deno.test("the later source: a page of the website, behind its own setting", async () => {
  const save = (b: Record<string, unknown>) => call("POST", "/admin/vaults/save", team.token, b);
  assert((await save({ audience: "attorney", site_path: "/member-vault-attorneys" })).body.ok, "the page is kept ready while the setting is off");
  assertEquals((await call("GET", "/community/vault", att.token)).body.source.type, "baseline", "and the vault still shows Baseline");
  await pool.query("update settings set value = 'true' where key = 'community.vault_site_page'");
  for (const p of ["//evil.example/x", "/a/../b", "/a?next=https://evil.example", "/a b", "javascript:alert(1)", "/"]) assertEquals((await save({ audience: "attorney", site_path: p })).body.reason, "bad_path", "refused as a page: " + p);
  assert((await save({ audience: "attorney", source_type: "site_page" })).body.ok, "the Team moves the attorney vault to the website page");
  const a = await call("GET", "/community/vault", att.token);
  assert(a.body.state === "ready" && a.body.source.type === "site_page" && a.body.source.url === "https://www.lawfecta.co/member-vault-attorneys" && !JSON.stringify(a.body).includes("baseline"), "the attorney gets the page on the website's own host: " + JSON.stringify(a.body));
  assertEquals((await call("GET", "/community/vault", fl.token)).body.source.type, "baseline", "the freelancer vault is not touched");
  await pool.query("update settings set value = 'false' where key = 'community.vault_site_page'");
  assertEquals((await call("GET", "/community/vault", att.token)).body.state, "soon", "the setting turned off stops the page at once");
  assert((await save({ audience: "attorney", source_type: "baseline" })).body.ok, "and the Team moves the vault back with one change");
  assertEquals((await call("GET", "/community/vault", att.token)).body.source.url, A_URL, "Baseline shows again, its address was kept");
});

Deno.test("cleanup", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  for (const s of settingsWas) await pool.query("update settings set value = $2 where key = $1", [s.key, JSON.stringify(s.value)]);
  for (const r of rows) await pool.query("update community_vaults set enabled = $2, source_type = $3, embed_kind = $4, embed_url = $5, embed_data = $6, site_path = $7 where audience = $1",
    [r.audience, r.enabled, r.source_type, r.embed_kind, r.embed_url, JSON.stringify(r.embed_data), r.site_path]);
  await pool.end();
});
