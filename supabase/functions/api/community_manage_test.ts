// Step 145 (docs/briefs/step-145-community-manage.md): Community discussions managed, through the real handler and
// the local test database. An image is cleaned, stored privately and shown only as a short-lived link to a member who
// may read its discussion; a label, a reply to a reply, pinning and closing; and the admin list, which a member is
// refused on every route.
//   deno test -A supabase/functions/api/community_manage_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

// A real 1 by 1 PNG
const PNG1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
const kept = new Map<string, Uint8Array>();
const storage = {
  signUpload: (p: string) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p: string, s: number) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  put: (p: string, b: Uint8Array) => { kept.set(p, b); return Promise.resolve(); }, remove: (ps: string[]) => { for (const p of ps) kept.delete(p); return Promise.resolve(); },
} as unknown as Storage;
const deps: Deps = { rpc, env: (k) => ({ AI_KEY_ENCRYPTION_SECRET: "manage-test-secret-0123456789", DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: (async () => new Response("{}", { status: 404 })) as typeof fetch, storage };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
async function upload(session: string, bytes: Uint8Array, type = "image/png") {
  const res = await handle(new Request("http://localhost/functions/v1/api/community/image", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": session, "content-type": type }, body: bytes as Uint8Array<ArrayBuffer> }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const BD = await numberBlock();
type M = { token: string; id: string };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `mng${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id };
}
const tag = "mng" + BD;
let att: M, fl: M, team: M;
let was: Array<{ key: string; state: string }> = [];
let t1 = "", r1 = "", img = "", label = "";

Deno.test("setup: an attorney, a freelancer and a Team member", async () => {
  was = (await pool.query("select key, state from feature_switches where key in ('community', 'community_hub', 'client_details_allowed')")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('community', 'community_hub', 'client_details_allowed')");
  att = await member(1, "att_pro", "Ann Attorney"); fl = await member(2, "fl_plus", "Fay Freelancer"); team = await member(3, "att_pro", "Tess Team");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [team.id]);
  label = (await one("select id from community_labels where name = 'Delegation'")).id;
  const home = await call("GET", "/community/hub", att.token);
  assert(home.body.labels.some((l: { name: string }) => l.name === "Delegation") && home.body.limits.images_per_post === 3 && home.body.limits.image_max_kb === 5120, "the page gets the labels and the image limits from settings");
});

Deno.test("an image: cleaned, stored privately, shown as a short link only to a member who may read the discussion", async () => {
  assertEquals((await upload(att.token, new TextEncoder().encode("not a picture"))).body.reason, "not_an_image", "a file that is no picture is refused, whatever it claims");
  const up = await upload(att.token, PNG1);
  assert(up.body.ok && up.body.id && /^https:\/\/storage\.test\/get\/community\//.test(up.body.url) && !("path" in up.body), "the upload answers with an id and a link, never the place in storage: " + JSON.stringify(up.body));
  img = up.body.id;
  const row = await one("select file, status, topic_id from community_images where id = $1", [img]);
  assertEquals(row.status, "pending", "it waits until a post carries it");
  assert(kept.has(`community/${att.id}/${row.file}`), "the bytes are in private storage under the member's own folder");
  // Another member cannot attach it to their own post
  const theft = await call("POST", "/community/post", fl.token, { request_id: crypto.randomUUID(), board: "everyone", title: `Not my image ${tag}`, body: "Trying another member's image.", images: [img] });
  assert(theft.body.ok === false || (await one("select count(*)::int n from community_images where id = $1 and status = 'open'", [img])).n === 0, "another member's image is not attached to their post");
  const post = await call("POST", "/community/post", att.token, { request_id: crypto.randomUUID(), board: "attorneys", title: `With an image ${tag}`, body: "See the example.", label_id: label, images: [img] });
  assert(post.body.ok, "posted with a label and an image: " + JSON.stringify(post.body));
  t1 = post.body.id;
  const read = await call("GET", "/community/hub/topic?id=" + t1, att.token);
  assertEquals(read.body.topic.label, "Delegation");
  assertEquals(read.body.topic.images.length, 1);
  assert(/exp=600$/.test(read.body.topic.images[0].url) && !("path" in read.body.topic.images[0]) && !JSON.stringify(read.body).includes('"path"'), "the image comes as a ten-minute link and its place is never sent");
  // The Attorney Room is closed to a freelancer: no discussion, so no link to its image
  const no = await call("GET", "/community/hub/topic?id=" + t1, fl.token);
  assert(no.body.ok === false && !JSON.stringify(no.body).includes("storage.test"), "a freelancer gets neither the Attorney Room's discussion nor a link to its image");
  const list = await call("GET", "/community/hub/topics?board=attorneys&label=" + label, att.token);
  assert(list.body.topics.some((t: { id: string; label: string }) => t.id === t1 && t.label === "Delegation"), "the label filter finds it");
});

Deno.test("a reply to a reply, pinning, closing: the Team only, and a closed discussion takes no reply", async () => {
  const a = await call("POST", "/community/reply", team.token, { request_id: crypto.randomUUID(), topic_id: t1, body: "First level." });
  assert(a.body.ok, JSON.stringify(a.body)); r1 = a.body.id;
  const b = await call("POST", "/community/reply", att.token, { request_id: crypto.randomUUID(), topic_id: t1, body: "Second level.", reply_to: r1 });
  assert(b.body.ok, JSON.stringify(b.body));
  const read = await call("GET", "/community/hub/topic?id=" + t1, att.token);
  assertEquals(read.body.replies.find((x: { id: string }) => x.id === b.body.id).parent_id, r1, "the answer sits under the reply it answers");
  for (const action of ["pin", "close", "move", "label", "clear_edits", "image_remove"]) {
    const no = await call("POST", "/community/manage", att.token, { action, topic_id: t1, reason: "a member tries", board: "everyone", image_id: img });
    assert(no.status === 403 || no.body.ok === false, "a member cannot " + action + ": " + JSON.stringify(no.body));
  }
  assert(!(await one("select pinned_at, closed_at from community_topics where id = $1", [t1])).pinned_at, "and nothing changed");
  assert((await call("POST", "/community/manage", team.token, { action: "pin", topic_id: t1 })).body.ok, "the Team pins");
  assertEquals((await call("POST", "/community/manage", team.token, { action: "close", topic_id: t1, reason: "" })).body.reason, "reason_needed", "closing needs a reason");
  assert((await call("POST", "/community/manage", team.token, { action: "close", topic_id: t1, reason: "Answered in full" })).body.ok, "the Team closes with a reason");
  const closed = await call("GET", "/community/hub/topic?id=" + t1, att.token);
  assert(closed.body.topic.closed && closed.body.topic.pinned && closed.body.topic.closed_reason === "Answered in full" && closed.body.topic.can_reply === false, "the member sees it closed, with the reason");
  assertEquals((await call("POST", "/community/reply", att.token, { request_id: crypto.randomUUID(), topic_id: t1, body: "Too late." })).body.reason, "closed", "a reply to a closed discussion is refused");
  // The Team takes out one image: the post stays and the bytes leave storage
  const file = (await one("select file from community_images where id = $1", [img])).file;
  assert((await call("POST", "/community/manage", team.token, { action: "image_remove", image_id: img, reason: "Shows a client name" })).body.ok, "the Team removes the image");
  assert(!kept.has(`community/${att.id}/${file}`), "its bytes are deleted from storage");
  assertEquals((await call("GET", "/community/hub/topic?id=" + t1, att.token)).body.topic.images.length, 0, "and the post no longer shows it");
});

Deno.test("the admin list: the Team reads and manages, a member is refused", async () => {
  for (const path of ["/admin/discussions", "/admin/discussions/edits?id=" + t1]) {
    const no = await call("GET", path, att.token);
    assert(no.status === 403 || no.body.ok === false, "a member is refused " + path);
    assert(!JSON.stringify(no.body).includes(tag), "and sees no discussion");
  }
  const noLabel = await call("POST", "/admin/discussions/label", att.token, { name: "Mine " + tag });
  assert(noLabel.status === 403 || noLabel.body.ok === false, "a member cannot add a label");
  const list = await call("GET", "/admin/discussions?q=" + tag + "&state=closed", team.token);
  assert(list.body.ok && list.body.rows.length === 1 && list.body.rows[0].id === t1 && list.body.rows[0].board_name === "Attorney Room" && list.body.rows[0].label === "Delegation", "the Team finds the closed discussion: " + JSON.stringify(list.body.rows));
  assert(list.body.stats && list.body.spaces.length === 5 && list.body.pins_per_space === 3, "with the numbers, the five spaces and the pin limit from settings");
  const add = await call("POST", "/admin/discussions/label", team.token, { name: "Intake " + tag });
  assert(add.body.ok, "the Team adds a label: " + JSON.stringify(add.body));
  assertEquals((await call("POST", "/admin/discussions/label", team.token, { name: "Intake " + tag })).body.reason, "name_taken", "the same name twice is refused");
});

Deno.test("cleanup", async () => {
  for (const w of was) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  await pool.end();
});
