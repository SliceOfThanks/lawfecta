// The guiding chat beside a document, after the AI review of version 0.68 (migration 0340). Each test here failed
// before its fix and passes after it ("Fixed stays fixed"):
//   - the two sides stay apart: the chat, its drafts and "Clear it" answer only on the side the document's Library is on
//   - "Add to playbook" and "Undo" are refused for a document that was archived or moved to the trash meanwhile
//   - a draft the code refuses, and a draft that could not be saved, use no Dela AI action
//   - "Clear it" deletes what was said
//   - the number of free questions left is the smaller of the chat's and the month's, also right after "Clear it"
//   - the server says whether the chat runs on Lawfecta's key
// and what was never tested: the month's limit across cleared chats, an AI outage, a member on their own AI key.
// After the AI review of version 0.71: a refused draft counts as a free question (and uses a Dela AI action once none is
// left), the document a step uses is not read to the AI or shown on a draft card to someone who may not open it, the
// right to edit removed while Dela AI writes, and two clicks at the same moment, each held in place so they overlap.
// Through the real api and database, with a stand-in for the AI whose answers each test writes. The test makes its own
// people and documents, counts only its own rows, and puts every switch and setting back. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/document_chat_harden_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";
import { GUIDE_WRITE_NOW } from "./lib/documents/guide.ts";

const LAWFECTA = "sk-lawfecta" + "H".repeat(40); // rules-ok: a made-up test key
const OWN = "sk-member-own-" + "k".repeat(40); // rules-ok: a made-up test key
type Sent = { key: string; user: string };
const sent: Sent[] = [];
// What the AI stand-in answers in the guiding chat: each test lines its answers up; an object is sent as JSON
const script: Array<unknown> = [];
let draftAnswer: Record<string, unknown> = {};
// "down": the provider is out for every key. "own_down": only for the member's own key.
let trouble: "" | "down" | "own_down" = "";
// Something that happens while Dela AI is writing (a member clicks "New chat" in another tab)
let meanwhile: (() => Promise<void>) | null = null;
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const key = (new Headers(init.headers ?? {}).get("authorization") ?? "").replace("Bearer ", "");
  if (url.endsWith("/models")) return Response.json({ data: [{ id: "gpt-5.4-mini" }] });
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
    let out: unknown = {};
    if (system.includes("in a chat beside the document")) {
      sent.push({ key, user });
      if (trouble === "down" || (trouble === "own_down" && key === OWN)) return Response.json({ error: { code: "server_error" } }, { status: 503 });
      if (meanwhile) { const m = meanwhile; meanwhile = null; await m(); }
      out = script.length ? script.shift() : { kind: "answer", reply: "Nothing was lined up for this call." };
    } else if (system.includes("document assistant inside Lawfecta, writing one")) out = draftAnswer;
    else if (body.response_format && system.includes("legal operations tool")) out = { client_info: false, kinds: [] };
    return Response.json({ model: body.model, choices: [{ message: { content: typeof out === "string" ? out : JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const storage: Storage = { signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.reject(new Error("missing")), remove: () => Promise.resolve(), put: () => Promise.resolve() };
// Holds one database call in place (AI review of 0.71, tests 1): the first call of "fn" that comes after this is set
// gets its answer and then waits for "release", so a test decides exactly where two clicks overlap. "held" says the
// call is waiting, with what the database answered.
let hold: { fn: string; release: Promise<void>; held: (answer: unknown) => void } | null = null;
const heldRpc: typeof rpc = async (fn, args) => {
  const r = await rpc(fn, args);
  if (hold && hold.fn === fn) { const h = hold; hold = null; h.held(r); await h.release; }
  return r;
};
const deps: Deps = { rpc: heldRpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: "chat-harden-test-encryption-secret-0123456789" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function session(id: string, side: string): Promise<string> {
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return token;
}
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `harden${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  return { token: await session(id, side), id, bd };
}
const R = (raci: Record<string, string>, text: string) => ({ text, raci, role: Object.keys(raci)[0], menu_path: "Clio > Matters" });
const sopDraft = (title: string, steps: string[]) => ({ document: { type: "sop", title, lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Do " + title.toLowerCase() + ".", scope: "Every matter.",
  trigger: "The work is asked for.", before_you_start: ["Access to Clio"], timing: "Within 1 business day.", quality_check: ["The result is in the matter notes"], done_when: "The result is recorded.", saved_in: "Clio",
  related_links: [{ label: "Matter checklist", url: "" }], decisions: [{ if: "something is unusual", then: "Send it to the attorney.", attorney_decides: true, escalate_to: "Attorney" }],
  steps: steps.map((t, i) => R(i === steps.length - 1 ? { Attorney: "R,A" } : { Paralegal: "R,A" }, t)) }, questions: [], notices: [] });
async function draft(who: M, o: string, title: string, steps: string[], rid: string): Promise<string> {
  draftAnswer = sopDraft(title, steps);
  const r = (await call("POST", "/documents/draft", who.token, { org_id: o, type: "sop", request_id: rid, answers: { name: title, trigger: "The work is asked for", done: "Recorded", roles: ["Attorney", "Paralegal"], systems: ["Clio"], timing: "1 day", attorney_steps: "none", problems: "none" } })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  return r.id;
}
// The document as it is stored: its version, how many versions there are, its purpose
const stored = async (id: string) => (await one("select p.current_version v, (select count(*)::int from playbook_versions where playbook_id = p.id) n, v.body->>'purpose' purpose, p.status from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = $1", [id])) as { v: number; n: number; purpose: string; status: string };
const used = async (who: M) => (await one("select coalesce(sum(used),0)::int u, coalesce(sum(reserved),0)::int r from quota_usage where person_id = $1 and feature_key = 'ai.runs'", [who.id])) as { u: number; r: number };
const freeCount = async (who: M) => (await one("select count(*)::int n from ai_free_questions where person_id = $1", [who.id])).n as number;
// What is kept of one member's chats about one document
const kept = async (who: M, id: string) => (await one(`select (select count(*)::int from document_chat_messages m join document_chats c on c.id = m.chat_id where c.person_id = $1 and c.playbook_id = $2) msgs,
  (select count(*)::int from document_chat_drafts d where d.person_id = $1 and d.playbook_id = $2) drafts, (select count(*)::int from document_chats c where c.person_id = $1 and c.playbook_id = $2) chats,
  (select count(*)::int from document_chats c where c.person_id = $1 and c.playbook_id = $2 and c.closed_at is null) open`, [who.id, id])) as { msgs: number; drafts: number; chats: number; open: number };
let rq = 0;
const rid = () => "h" + RUN + "-" + ++rq;
const chat = async (token: string, id: string, body: Record<string, unknown>) => (await call("POST", "/playbooks/chat", token, { id, request_id: rid(), ...body })).body;
const getChat = async (token: string, id: string) => (await call("GET", "/playbooks/chat?id=" + id, token)).body;
const clear = async (token: string, id: string) => (await call("POST", "/playbooks/chat/clear", token, { id })).body;
const PURPOSE = { kind: "section", section: "purpose" };
// A draft for the Purpose section, as the AI stand-in writes it
const purposeDraft = (words: string) => ({ kind: "draft", reply: "I suggest this wording.", draft: { values: { purpose: words }, note: "Clearer purpose", assumed: [] } });
const question = (text: string) => ({ kind: "question", reply: "", question: text, choices: ["Yes", "No"] });

const SWITCHES = ["document_standard", "playbook_library", "ai_generation", "profiles", "document_editor_v2", "guided_document_chat", "byok", "agency_team", "agency_hiring"];
const SETTINGS = ["ai.conversation.free_questions_per_chat", "ai.conversation.free_questions_per_month", "ai.conversation.free_question_max_chars", "verify.freelancer_linkedin"];
const was: { switches: Array<{ key: string; state: string }>; settings: Array<{ key: string; value: unknown }> } = { switches: [], settings: [] };
const setting = (key: string, value: unknown) => pool.query("update settings set value = $2::jsonb where key = $1", [key, JSON.stringify(value)]);
const settingNow = async (key: string) => Number((await one("select value from settings where key = $1", [key])).value);

let att: M, mate: M, ed: M, own: M, other: M, rae: M;
let attFl = ""; // the same person as att, signed in to their Freelancer workspace (they run an agency there)
let org = "", agency = "", A = "", B = "", C = "", CREDITS = 0, PER_CHAT = 0, PER_MONTH = 0;

Deno.test("setup: a firm with two documents, an editor, a member on their own AI key, and the owner's Freelancer workspace", async () => {
  was.switches = (await pool.query("select key, state from feature_switches where key = any($1::text[])", [SWITCHES])).rows;
  was.settings = (await pool.query("select key, value from settings where key = any($1::text[])", [SETTINGS])).rows;
  await pool.query("update feature_switches set state = 'everyone' where key = any($1::text[])", [SWITCHES]);
  await setting("verify.freelancer_linkedin", false);
  att = await member(1, "att_pro", "Ada Owner"); mate = await member(2, "att_pro", "Maria Lopez"); ed = await member(3, "att_pro", "Ed Editor"); own = await member(4, "att_pro", "Olga Ownkey"); other = await member(5, "att_pro", "Otto Other");
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member'), ($1, $3, 'member'), ($1, $4, 'member') on conflict do nothing", [org, mate.id, ed.id, own.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $5), ($1, $3, 'editor', $5), ($1, $4, 'editor', $5)", [org, mate.id, ed.id, own.id, att.id]);
  assertEquals((await call("POST", "/documents/firm", att.token, { size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] },
    roles: [{ name: "Attorney", kind: "attorney", person_id: att.id }, { name: "Paralegal", kind: "staff" }] })).body.ok, true);
  A = await draft(att, org, "Close a matter", ["Check the trust balance in Clio.", "Send the closing letter.", "Approve the file for archiving."], rid());
  B = await draft(att, org, "Bill a matter", ["Review the time entries in Clio.", "Send the final invoice.", "Approve the write-offs."], rid());
  C = await draft(att, org, "Open a matter", ["Run the conflict check in Clio.", "Send the engagement letter.", "Approve the new matter."], rid());
  // The owner also holds a Freelancer workspace, where they run an agency: one person, two sides
  await pool.query("select dela_ensure_side($1, 'freelancer', 'fl_business', 'staff_grant')", [att.id]);
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', $2, '{}', 100, now()) on conflict do nothing", [att.id, { first_name: "Ada", last_name: "Owner", practice_areas: ["Family law"], firm_name: "Owner Support Group", headline: "Ada" }]);
  attFl = await session(att.id, "freelancer");
  agency = (await call("GET", "/agency", attFl)).body.agency.id;
  assert(agency && agency !== org);
  assertEquals((await call("GET", "/me", attFl)).status, 200);
  // Olga uses her own OpenAI key
  const k = (await call("POST", "/ai/key", own.token, { provider: "openai", key: OWN, request_id: crypto.randomUUID() })).body;
  assertEquals(k.ok, true, JSON.stringify(k));
  assertEquals((await call("GET", "/ai", own.token)).body.mode, "own_key");
  CREDITS = await settingNow("ai.credits.playbook");
  PER_CHAT = await settingNow("ai.conversation.free_questions_per_chat");
  PER_MONTH = await settingNow("ai.conversation.free_questions_per_month");
  assert(CREDITS > 0 && PER_CHAT > 0 && PER_MONTH > 0);
});

Deno.test("the two sides stay apart: the chat, its drafts and \"Clear it\" answer only on the side the document's Library is on", async () => {
  // On the Attorney side: a question, then a draft
  script.push(question("Who closes the file?"));
  const q = await chat(att.token, A, { message: "Help me with the purpose", focus: PURPOSE });
  assertEquals([q.ok, q.kind, q.free], [true, "question", true], JSON.stringify(q));
  script.push(purposeDraft("Close every file the same way."));
  const d = await chat(att.token, A, { message: "The paralegal", focus: PURPOSE });
  assertEquals([d.kind, d.draft.status], ["draft", "open"], JSON.stringify(d));
  const before = await stored(A), k = await kept(att, A), u = await used(att), f = await freeCount(att), n = sent.length;
  assertEquals([k.msgs, k.drafts, k.open], [4, 1, 1]);

  // The same person, signed in to their Freelancer workspace: nothing of the attorney document's chat is reached
  assertEquals(await getChat(attFl, A), { ok: false, reason: "not_found" }, "the chat is not read from the other side");
  const ap = await call("POST", "/playbooks/chat/apply", attFl, { draft_id: d.draft.id });
  assertEquals([ap.status, ap.body.ok], [404, undefined], "a draft is not added from the other side: " + JSON.stringify(ap.body));
  assertEquals(await clear(attFl, A), { ok: false, reason: "not_found" }, "the chat is not cleared from the other side");
  const c = await chat(attFl, A, { message: "Who closes the file?", focus: PURPOSE });
  assertEquals([c.ok, c.reason], [false, "not_found"], "and no message is sent from the other side: " + JSON.stringify(c));
  assertEquals([await stored(A), await kept(att, A), await used(att), await freeCount(att), sent.length - n,
    (await one("select count(*)::int n from ai_free_questions where person_id = $1 and side = 'freelancer'", [att.id])).n,
    (await one("select coalesce(sum(used),0)::int n from quota_usage where person_id = $1 and side = 'freelancer' and feature_key = 'ai.runs'", [att.id])).n],
    [before, k, u, f, 0, 0, 0], "nothing changed, no AI call was made, and nothing was counted against the Freelancer plan");

  // A chat or a draft that was stored for the other side is refused too (the database kept no side in its rule)
  const chatId = (await one("select id from document_chats where person_id = $1 and playbook_id = $2 and closed_at is null", [att.id, A])).id;
  await pool.query("update document_chats set side = 'freelancer' where id = $1", [chatId]);
  const g = await getChat(att.token, A);
  assertEquals([g.ok, g.chat_id, g.messages], [true, null, []], "a chat stored for the other side is not shown");
  assertEquals((await call("POST", "/playbooks/chat/apply", att.token, { draft_id: d.draft.id })).status, 404, "and its draft is not added");
  assertEquals((await stored(A)).v, before.v);
  await pool.query("update document_chats set side = 'attorney' where id = $1", [chatId]);

  // On its own side it all works: the chat is read, the draft is added and taken back
  const mine = await getChat(att.token, A);
  assertEquals([mine.ok, mine.chat_id, mine.messages.length], [true, chatId, 4]);
  const ok = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: d.draft.id })).body;
  assertEquals([ok.ok, ok.version, (await stored(A)).purpose], [true, before.v + 1, "Close every file the same way."], JSON.stringify(ok));
  // "Undo" is not reached from the other side either
  const un = await call("POST", "/playbooks/chat/undo", attFl, { draft_id: d.draft.id, undo_token: ok.undo_token });
  assertEquals([un.status, (await stored(A)).v], [404, before.v + 1]);
  const back = (await call("POST", "/playbooks/chat/undo", att.token, { draft_id: d.draft.id, undo_token: ok.undo_token })).body;
  assertEquals([back.ok, (await stored(A)).purpose], [true, before.purpose], JSON.stringify(back));

  // Another firm, and a login that is not valid
  assertEquals(await getChat(other.token, A), { ok: false, reason: "not_found" });
  assertEquals(await clear(other.token, A), { ok: false, reason: "not_found" });
  assertEquals((await call("POST", "/playbooks/chat/apply", other.token, { draft_id: d.draft.id })).status, 404);
  assertEquals((await call("GET", "/playbooks/chat?id=" + A, "ds_test_nobody")).status, 401);
  for (const path of ["/playbooks/chat/apply", "/playbooks/chat/undo", "/playbooks/chat/clear"]) assertEquals((await call("POST", path, "ds_test_nobody", { id: A, draft_id: d.draft.id })).status, 401, path);
  assertEquals(await kept(att, A), k, "none of this touched the member's chat");
});

Deno.test("a document archived or moved to the trash after the draft was written: \"Add to playbook\" and \"Undo\" are refused", async () => {
  script.push(purposeDraft("Bill every matter the same way."));
  const d = await chat(att.token, B, { message: "Skip the questions and make the purpose clearer", focus: PURPOSE });
  assertEquals([d.kind, d.draft.status], ["draft", "open"], JSON.stringify(d));
  const before = await stored(B);
  for (const status of ["archived", "trash"]) {
    await pool.query("update playbooks set status = $2 where id = $1", [B, status]);
    const no = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: d.draft.id })).body;
    assertEquals([no.ok, no.reason, no.status], [false, "not_allowed", status], "not added to a document that is " + status + ": " + JSON.stringify(no));
    assert(String(no.message).includes("cannot be changed"), no.message);
    assertEquals([(await stored(B)).v, (await stored(B)).n, (await one("select status from document_chat_drafts where id = $1", [d.draft.id])).status], [before.v, before.n, "open"], "no version was saved and the draft is still there");
  }
  // Back in use: the draft is added
  await pool.query("update playbooks set status = $2 where id = $1", [B, before.status]);
  const ok = (await call("POST", "/playbooks/chat/apply", att.token, { draft_id: d.draft.id })).body;
  assertEquals([ok.ok, ok.version, (await stored(B)).purpose], [true, before.v + 1, "Bill every matter the same way."], JSON.stringify(ok));
  // Archived again: "Undo" is refused, and nothing is saved
  await pool.query("update playbooks set status = 'archived' where id = $1", [B]);
  const no = (await call("POST", "/playbooks/chat/undo", att.token, { draft_id: d.draft.id, undo_token: ok.undo_token })).body;
  assertEquals([no.ok, no.reason, (await stored(B)).v, (await one("select status from document_chat_drafts where id = $1", [d.draft.id])).status], [false, "not_allowed", before.v + 1, "applied"], JSON.stringify(no));
  await pool.query("update playbooks set status = $2 where id = $1", [B, before.status]);
  const back = (await call("POST", "/playbooks/chat/undo", att.token, { draft_id: d.draft.id, undo_token: ok.undo_token })).body;
  assertEquals([back.ok, (await stored(B)).purpose, (await stored(B)).v], [true, before.purpose, before.v + 2], JSON.stringify(back));
});

Deno.test("a draft the code refuses uses no Dela AI action, and is counted as one free question", async () => {
  const u = await used(mate), f = await freeCount(mate), now = await stored(C), n0 = sent.length;
  // Dela AI "changes" the purpose to the words it already has: nothing would change, so there is no draft to add.
  // Step 125: it is told why and tries once more; it gives the same again
  script.push(purposeDraft(now.purpose), purposeDraft(now.purpose));
  const r = await chat(mate.token, C, { message: "Skip the questions and make the purpose clearer", focus: PURPOSE });
  assertEquals([r.ok, r.kind, r.draft, r.free, sent.length - n0], [true, "answer", null, true, 2], JSON.stringify(r));
  assert(r.reply.length > 10 && !r.reply.includes("I suggest this wording"), "the member is told in plain words: " + r.reply);
  assertEquals([await used(mate), await freeCount(mate)], [u, f + 1], "the reserved action was given back, and the refused draft is one of the free questions");
  assertEquals((await one("select credits, ok from ai_usage where person_id = $1 order by id desc limit 1", [mate.id])), { credits: 0, ok: true });
  assertEquals((await kept(mate, C)).drafts, 0);
  // A draft that can be added still uses one action, once
  script.push(purposeDraft("Open every matter the same way."));
  const d = await chat(mate.token, C, { message: "Skip the questions and say it covers every matter", focus: PURPOSE });
  assertEquals([d.kind, d.free, (await used(mate)).u - u.u, (await used(mate)).r], ["draft", false, CREDITS, 0], JSON.stringify(d));
  assertEquals((await clear(mate.token, C)).ok, true);
});

Deno.test("a draft that could not be saved uses no Dela AI action, and the same request sent again is counted once", async () => {
  const u = await used(mate), n = sent.length;
  script.push(purposeDraft("Open every matter the same way, in Clio."));
  // While Dela AI is writing, the member clicks "New chat" in another tab: the chat this draft was for is gone
  meanwhile = async () => { assertEquals((await clear(mate.token, C)).ok, true); };
  const id = rid();
  const body = { id: C, request_id: id, message: "Skip the questions and name the tool", focus: PURPOSE };
  const r = (await call("POST", "/playbooks/chat", mate.token, body)).body;
  assertEquals([r.ok, typeof r.reason, sent.length - n], [false, "string", 1], JSON.stringify(r));
  assert(String(r.message).includes("No Dela AI action was used"), "the member is told in plain words: " + r.message);
  assertEquals([await used(mate), await kept(mate, C).then((k) => [k.msgs, k.drafts])], [u, [0, 0]], "the action was given back, and no half-finished message or draft is kept");
  // The same request again: Dela AI is asked again, the draft is saved, and it is counted once
  script.push(purposeDraft("Open every matter the same way, in Clio."));
  const again = (await call("POST", "/playbooks/chat", mate.token, body)).body;
  assertEquals([again.ok, again.kind, again.draft.status, (await used(mate)).u - u.u, (await used(mate)).r], [true, "draft", "open", CREDITS, 0], JSON.stringify(again));
  // And once more: the stored answer, no AI call, nothing more counted
  const m = sent.length;
  const third = (await call("POST", "/playbooks/chat", mate.token, body)).body;
  assertEquals([third.duplicate, third.draft.id, sent.length - m, (await used(mate)).u - u.u, (await kept(mate, C)).drafts], [true, again.draft.id, 0, CREDITS, 1]);
  assertEquals((await clear(mate.token, C)).ok, true);
});

Deno.test("\"Clear it\" deletes what was said: the messages and the drafts are gone, and a change already added stays in the document", async () => {
  // A chat that was closed the old way (before this fix) still holds its words
  script.push({ kind: "answer", reply: "Jane Roe is the client in this example." });
  assertEquals((await chat(mate.token, A, { message: "Who is the client in the Roe matter?" })).kind, "answer");
  await pool.query("select dela_doc_chat_close($1, $2)", [mate.id, A]);
  // A new chat: a question, a draft that is added, and a draft that is left open
  script.push(question("Who closes the file?"));
  assertEquals((await chat(mate.token, A, { message: "Help me with the purpose", focus: PURPOSE })).kind, "question");
  script.push(purposeDraft("Close every file within five days."));
  const d1 = await chat(mate.token, A, { message: "The paralegal, within five days", focus: PURPOSE });
  const added = (await call("POST", "/playbooks/chat/apply", mate.token, { draft_id: d1.draft.id })).body;
  assertEquals(added.ok, true, JSON.stringify(added));
  script.push(purposeDraft("Close every file within three days."));
  const d2 = await chat(mate.token, A, { message: "Make it three days", focus: PURPOSE });
  assertEquals(d2.draft.status, "open");
  const k = await kept(mate, A), f = await freeCount(mate), v = await stored(A);
  assertEquals([k.msgs, k.drafts, k.chats, k.open, f], [8, 2, 2, 1, 2], "one free question in this chat, and the refused draft of the earlier test");
  const chats = (await pool.query("select id from document_chats where person_id = $1 and playbook_id = $2", [mate.id, A])).rows.map((x: { id: string }) => x.id);

  const c = await clear(mate.token, A);
  assertEquals(c, { ok: true }, JSON.stringify(c));
  assertEquals(await kept(mate, A), { msgs: 0, drafts: 0, chats: 2, open: 0 }, "every message and draft is deleted, also those of the chat cleared earlier");
  assertEquals((await one("select count(*)::int n from document_chat_messages where chat_id = any($1::uuid[])", [chats])).n, 0);
  assert(!JSON.stringify((await pool.query("select * from document_chats where id = any($1::uuid[])", [chats])).rows).includes("Roe"), "what is kept of a cleared chat holds no words");
  const g = await getChat(mate.token, A);
  assertEquals([g.ok, g.chat_id, g.messages], [true, null, []], "the page gets an empty chat");
  // What was already added is its own version of the document and stays; its "Undo" went with the chat
  assertEquals([await stored(A), await freeCount(mate)], [v, f], "the document is as it was, and the free question stays counted");
  assertEquals((await call("POST", "/playbooks/chat/undo", mate.token, { draft_id: d1.draft.id, undo_token: added.undo_token })).status, 404);
  assertEquals((await call("POST", "/playbooks/chat/apply", mate.token, { draft_id: d2.draft.id })).status, 404, "a draft of a cleared chat can no longer be added");
  // Twice does nothing more, and another member's chat about the same document is untouched
  assertEquals(await clear(mate.token, A), { ok: true, duplicate: true });
  assertEquals((await kept(att, A)).msgs, 4, "the owner's chat about the same document is still there");
  // The next message starts a new chat that remembers nothing
  const n = sent.length;
  script.push({ kind: "answer", reply: "The paralegal." });
  assertEquals((await chat(mate.token, A, { message: "Who sends the closing letter?" })).kind, "answer");
  assert(sent.length === n + 1 && !JSON.stringify(sent.at(-1)).includes("Roe"), "nothing of the cleared chats is sent to the AI");
  assertEquals((await clear(mate.token, A)).ok, true);
  // Document A keeps the purpose that was added here ("Close every file within five days."): no later test counts on its first purpose
  assertEquals((await stored(A)).purpose, "Close every file within five days.");
});

Deno.test("the month's free questions are used up across cleared chats, and the number shown is the smaller of the two limits", async () => {
  await setting("ai.conversation.free_questions_per_chat", 5);
  await setting("ai.conversation.free_questions_per_month", 2);
  assertEquals(await freeCount(ed), 0);
  const first = await getChat(ed.token, C);
  assertEquals([first.questions_left, first.lawfecta_key], [2, true], "before the first message: the month's 2, not the chat's 5");
  // A teammate in the same firm, before Ed asks anything: the owner asked one free question this month (the first test)
  const mateBefore = [(await getChat(att.token, C)).questions_left, await freeCount(att)];
  assertEquals(mateBefore, [1, 1]);
  const u = await used(ed);
  // Chat 1: one free question, then "Clear it"
  script.push(question("Who opens the matter?"));
  const q1 = await chat(ed.token, C, { message: "Help me with the purpose", focus: PURPOSE });
  assertEquals([q1.kind, q1.free, q1.questions_left], ["question", true, 1], JSON.stringify(q1));
  assertEquals((await clear(ed.token, C)).ok, true);
  assertEquals((await getChat(ed.token, C)).questions_left, 1, "clearing the chat does not give the month's free questions back");
  // Chat 2: the month's last free question
  script.push(question("Is a conflict check run first?"));
  const q2 = await chat(ed.token, C, { message: "Help me with the purpose", focus: PURPOSE });
  assertEquals([q2.kind, q2.free, q2.questions_left, await freeCount(ed), await used(ed)], ["question", true, 0, 2, u], JSON.stringify(q2));
  assertEquals((await clear(ed.token, C)).ok, true);
  assertEquals((await getChat(ed.token, C)).questions_left, 0, "a new chat shows no free questions, though this chat has asked none");
  // Chat 3: no free question is left this month. Dela AI is told to write the draft now; a question it asks anyway is
  // not given for free and not counted
  const n = sent.length;
  script.push(question("Who signs the letter?"), question("Who signs the letter?"));
  const no = await chat(ed.token, C, { message: "Help me with the purpose", focus: PURPOSE });
  assertEquals([no.ok, no.reason, sent.length - n, await freeCount(ed), await used(ed)], [false, "ai_failed", 2, 2, u], JSON.stringify(no));
  assert(sent.at(-1)!.user.includes(GUIDE_WRITE_NOW), "Dela AI was told to write the draft and ask nothing");
  // The draft it writes is one Dela AI action, with the quiet line about the free questions
  script.push(purposeDraft("Open every matter the same way, after the conflict check."));
  const d = await chat(ed.token, C, { message: "Help me with the purpose", focus: PURPOSE });
  assertEquals([d.kind, d.free, d.notice_code, d.questions_left, await freeCount(ed), (await used(ed)).u - u.u, (await used(ed)).r], ["draft", false, "free_questions_used", 0, 2, CREDITS, 0], JSON.stringify(d));
  // A fourth chat after another "Clear it": still none
  assertEquals((await clear(ed.token, C)).ok, true);
  script.push(purposeDraft("Open every matter the same way, after the conflict check is clear."));
  const d2 = await chat(ed.token, C, { message: "Help me with the purpose", focus: PURPOSE });
  assertEquals([d2.kind, d2.free, await freeCount(ed), (await used(ed)).u - u.u], ["draft", false, 2, CREDITS * 2], "clearing chats never brings a free question back: " + JSON.stringify(d2));
  // Another member's month is their own (AI review of 0.71, tests 4): Ed has none left, and his teammate in the same
  // firm, on the same document, has exactly what they had
  assertEquals([(await getChat(ed.token, C)).questions_left, [(await getChat(att.token, C)).questions_left, await freeCount(att)]], [0, mateBefore], "one member's free questions never count against a teammate");
  // And another firm does not reach the chat at all
  assertEquals((await getChat(other.token, C)).reason, "not_found");
  await setting("ai.conversation.free_questions_per_chat", PER_CHAT);
  await setting("ai.conversation.free_questions_per_month", PER_MONTH);
  assertEquals((await getChat(ed.token, C)).questions_left, Math.max(PER_MONTH - 2, 0), "with the settings back, the number is what the month has left (step 125: a chat has no limit of its own)");
  assertEquals((await clear(ed.token, C)).ok, true);
});

Deno.test("an AI outage during the chat: a plain error, no Dela AI action, no free question and no half-finished message", async () => {
  const u = await used(ed), f = await freeCount(ed), k = await kept(ed, B), n = sent.length;
  trouble = "down";
  const id = rid();
  const body = { id: B, request_id: id, message: "Skip the questions and make the purpose clearer", focus: PURPOSE };
  const r = (await call("POST", "/playbooks/chat", ed.token, body)).body;
  trouble = "";
  assertEquals([r.ok, r.reason, r.code, r.source], [false, "ai_failed", "provider_down", "lawfecta"], JSON.stringify(r));
  assert(sent.length > n, "the AI was asked");
  assertEquals([await used(ed), await freeCount(ed), (await kept(ed, B)).msgs, (await kept(ed, B)).drafts], [u, f, k.msgs, k.drafts], "the reserved action was given back and nothing was stored");
  assertEquals((await one("select ok, credits from ai_usage where person_id = $1 order by id desc limit 1", [ed.id])), { ok: false, credits: 0 });
  // The same request when the AI is back: it is answered, and counted once
  script.push(purposeDraft("Bill every matter within two days."));
  const again = (await call("POST", "/playbooks/chat", ed.token, body)).body;
  assertEquals([again.ok, again.kind, (await used(ed)).u - u.u, (await used(ed)).r, (await kept(ed, B)).msgs], [true, "draft", CREDITS, 0, k.msgs + 2], JSON.stringify(again));
  // An outage while Dela AI was asked a question is not a free question either
  trouble = "down";
  const q = await chat(ed.token, B, { message: "Who sends the invoice?", focus: PURPOSE });
  trouble = "";
  assertEquals([q.ok, q.reason, await freeCount(ed), (await used(ed)).u - u.u, (await kept(ed, B)).msgs], [false, "ai_failed", f, CREDITS, k.msgs + 2], JSON.stringify(q));
  assertEquals((await clear(ed.token, B)).ok, true);
});

Deno.test("a member on their own AI key: never Lawfecta's key, no Dela AI actions and no free questions counted, and the server says so", async () => {
  const u = await used(own), n = sent.length;
  const g = await getChat(own.token, B);
  assertEquals([g.ok, g.lawfecta_key, g.questions_left], [true, false, null], "the chat does not run on Lawfecta's key, so nothing is said about actions or free questions: " + JSON.stringify(g));
  assertEquals((await getChat(att.token, B)).lawfecta_key, true, "a member without a key of their own is on Lawfecta's");
  // A question, a draft, and a draft the code refuses: all on her key, nothing counted
  script.push(question("Who sends the invoice?"));
  const q = await chat(own.token, B, { message: "Help me with the purpose", focus: PURPOSE });
  assertEquals([q.kind, q.source, q.free, q.questions_left], ["question", "own_key", false, null], JSON.stringify(q));
  script.push(purposeDraft("Bill every matter on the first of the month."));
  const d = await chat(own.token, B, { message: "The paralegal, on the first of the month", focus: PURPOSE });
  assertEquals([d.kind, d.source, d.draft.status], ["draft", "own_key", "open"], JSON.stringify(d));
  script.push(purposeDraft((await stored(B)).purpose), purposeDraft((await stored(B)).purpose));
  const no = await chat(own.token, B, { message: "Skip the questions and write it again", focus: PURPOSE });
  assertEquals([no.kind, no.draft, no.source], ["answer", null, "own_key"], JSON.stringify(no));
  assertEquals([await used(own), await freeCount(own), sent.slice(n).map((x) => x.key === OWN)], [u, 0, [true, true, true, true]], "four calls on her own key (step 125: the refused draft is tried once more); no action and no free question counted");
  assertEquals((await pool.query("select distinct source, credits from ai_usage where person_id = $1 and task = 'chat'", [own.id])).rows, [{ source: "own_key", credits: 0 }]);
  // The draft is added like any other
  const ok = (await call("POST", "/playbooks/chat/apply", own.token, { draft_id: d.draft.id })).body;
  assertEquals([ok.ok, (await stored(B)).purpose], [true, "Bill every matter on the first of the month."], JSON.stringify(ok));

  // Her key fails: a plain reason, and Lawfecta's key is not used in its place
  trouble = "own_down";
  const m = sent.length, k = await kept(own, B);
  const id = rid();
  const body = { id: B, request_id: id, message: "Skip the questions and make it shorter", focus: PURPOSE };
  const f = (await call("POST", "/playbooks/chat", own.token, body)).body;
  assertEquals([f.ok, f.reason, f.source], [false, "ai_failed", "own_key"], JSON.stringify(f));
  assert(sent.length > m && sent.slice(m).every((x) => x.key === OWN), "Lawfecta's key was never tried");
  assertEquals([await used(own), (await kept(own, B)).msgs], [u, k.msgs], "nothing counted and nothing stored");
  // Only when she clicks "Use Lawfecta's Dela AI actions this time" does it run on Lawfecta's key, as one action
  script.push(purposeDraft("Bill every matter monthly."));
  const once = (await call("POST", "/playbooks/chat", own.token, { ...body, attempt: 1, lawfecta_once: true })).body;
  trouble = "";
  assertEquals([once.ok, once.kind, once.source, sent.at(-1)!.key === LAWFECTA, (await used(own)).u - u.u, (await used(own)).r], [true, "draft", "lawfecta", true, CREDITS, 0], JSON.stringify(once));
  assertEquals((await getChat(own.token, B)).lawfecta_key, false, "and the chat is on her own key again");
  assertEquals((await clear(own.token, B)).ok, true);
});

// Fix (AI review of 0.71, payments 1): a refused draft was free every time, with no limit, so a member could make
// Lawfecta's key answer again and again for nothing. It is one of the free questions now.
Deno.test("a refused draft never uses a Dela AI action: it counts as a free question while any are left, and is still free after the month's or the chat's limit", async () => {
  rae = await member(6, "att_pro", "Rae Refused");
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member') on conflict do nothing", [org, rae.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $3)", [org, rae.id, att.id]);
  await setting("ai.conversation.free_questions_per_chat", 5);
  await setting("ai.conversation.free_questions_per_month", 2);
  const u = await used(rae), now = await stored(C), n = sent.length;
  const same = () => purposeDraft(now.purpose); // Dela AI "rewrites" the purpose exactly as it is
  // Step 125: a refused draft is tried once more with the reason, at no cost; the stand-in gives the same again
  const ask = async (words: string) => { script.push(same(), same()); return await chat(rae.token, C, { message: words, focus: PURPOSE }); };
  const last = async () => await one("select credits, ok from ai_usage where person_id = $1 order by id desc limit 1", [rae.id]);
  assertEquals((await getChat(rae.token, C)).questions_left, 2);
  // The first two refused drafts: free, each one of the month's two free questions
  const r1 = await ask("Rewrite the purpose exactly as it is");
  assertEquals([r1.ok, r1.kind, r1.draft, r1.free, r1.questions_left, await freeCount(rae), await used(rae), await last()], [true, "answer", null, true, 1, 1, u, { credits: 0, ok: true }], JSON.stringify(r1));
  const r2 = await ask("Rewrite the purpose exactly as it is, again");
  assertEquals([r2.kind, r2.free, r2.questions_left, await freeCount(rae), await used(rae)], ["answer", true, 0, 2, u], JSON.stringify(r2));
  // The month's free questions are used up: the next refused draft is still free (Stacey 2026-12-13: nothing changed, so no action)
  const id3 = rid(), body3 = { id: C, request_id: id3, message: "Rewrite the purpose exactly as it is, once more", focus: PURPOSE };
  script.push(same(), same());
  const r3 = (await call("POST", "/playbooks/chat", rae.token, body3)).body;
  assertEquals([r3.ok, r3.kind, r3.draft, r3.free, r3.questions_left], [true, "answer", null, true, 0], JSON.stringify(r3));
  assertEquals([await freeCount(rae), (await used(rae)).u - u.u, (await used(rae)).r, await last()], [2, 0, 0, { credits: 0, ok: true }], "no Dela AI action for a draft that changes nothing");
  // The same request sent again: the stored answer, no AI call and nothing more counted
  const m = sent.length;
  const again = (await call("POST", "/playbooks/chat", rae.token, body3)).body;
  assertEquals([again.duplicate, again.kind, sent.length - m, (await used(rae)).u - u.u, await freeCount(rae)], [true, "answer", 0, 0, 2]);
  // And the one after that: free again. "Clear it" brings no free question back.
  const r4 = await ask("Rewrite the purpose exactly as it is, a fourth time");
  assertEquals([r4.free, (await used(rae)).u - u.u, await freeCount(rae)], [true, 0, 2], JSON.stringify(r4));
  assertEquals((await clear(rae.token, C)).ok, true);
  const r5 = await ask("Rewrite the purpose exactly as it is, in a new chat");
  assertEquals([r5.kind, r5.free, r5.questions_left, (await used(rae)).u - u.u, await freeCount(rae)], ["answer", true, 0, 0, 2], JSON.stringify(r5));
  assertEquals((await clear(rae.token, C)).ok, true);
  // Step 125 (Stacey 2026-12-13): a chat has no limit of its own. With room in the month, a chat limit of 1 stops nothing,
  // and each refused draft (with its one more try) is one free question
  await setting("ai.conversation.free_questions_per_month", 10);
  await setting("ai.conversation.free_questions_per_chat", 1);
  const c1 = await ask("Rewrite the purpose exactly as it is");
  const c2 = await ask("Rewrite the purpose exactly as it is, again");
  assertEquals([c1.free, c1.questions_left, c2.free, c2.questions_left, await freeCount(rae), (await used(rae)).u - u.u, (await used(rae)).r], [true, 7, true, 6, 4, 0, 0], JSON.stringify([c1, c2]));
  // Nothing was added to the document, no draft was kept, and every call went to Lawfecta's key (each refused draft twice)
  assertEquals([await stored(C), (await kept(rae, C)).drafts, sent.slice(n).every((x) => x.key === LAWFECTA), sent.length - n], [now, 0, true, 14]);
  // A free refused draft takes nothing from a teammate
  assertEquals(await freeCount(ed), 2);
  await setting("ai.conversation.free_questions_per_chat", PER_CHAT);
  await setting("ai.conversation.free_questions_per_month", PER_MONTH);
  assertEquals((await clear(rae.token, C)).ok, true);
});

// AI review of 0.71, tests 3: the fix of 0.68 names this case ("the right to edit was just removed") and nothing tested it
Deno.test("the right to edit is removed while Dela AI is writing: no Dela AI action is used and no draft is kept", async () => {
  const u = await used(rae), f = await freeCount(rae), k = await kept(rae, C), v = await stored(C), n = sent.length;
  script.push(purposeDraft("Open every matter the same way, with a conflict check first."));
  // While Dela AI is writing, the administrator makes this editor a viewer
  meanwhile = async () => { await pool.query("update library_roles set role = 'viewer' where org_id = $1 and person_id = $2", [org, rae.id]); };
  const body = { id: C, request_id: rid(), message: "Skip the questions and name the conflict check", focus: PURPOSE };
  const r = (await call("POST", "/playbooks/chat", rae.token, body)).body;
  assertEquals([r.ok, r.reason, sent.length - n, (await one("select role from library_roles where org_id = $1 and person_id = $2", [org, rae.id])).role], [false, "not_allowed", 1, "viewer"], JSON.stringify(r));
  assert(String(r.message).includes("No Dela AI action was used"), "the member is told in plain words: " + r.message);
  assertEquals([await used(rae), await freeCount(rae), (await kept(rae, C)).drafts, (await kept(rae, C)).msgs, await stored(C)], [u, f, 0, k.msgs, v], "the action was given back, nothing is counted, and no draft or half-finished message is kept");
  assertEquals((await one("select credits, ok from ai_usage where person_id = $1 order by id desc limit 1", [rae.id])), { credits: 0, ok: true });
  // As a viewer the same request gets an answer only, never a draft (Dela AI is asked again: nothing was stored for it)
  script.push(purposeDraft("Open every matter the same way, with a conflict check first."));
  const asViewer = (await call("POST", "/playbooks/chat", rae.token, body)).body;
  assertEquals([asViewer.ok, asViewer.kind, asViewer.draft, (await kept(rae, C)).drafts, await stored(C)], [true, "answer", null, 0, v], JSON.stringify(asViewer));
  // An editor again: the draft is written, kept and counted once
  await pool.query("update library_roles set role = 'editor' where org_id = $1 and person_id = $2", [org, rae.id]);
  const u2 = await used(rae);
  script.push(purposeDraft("Open every matter the same way, with a conflict check first."));
  const d = await chat(rae.token, C, { message: "Skip the questions and name the conflict check", focus: PURPOSE });
  assertEquals([d.kind, d.draft.status, (await used(rae)).u - u2.u, (await used(rae)).r, (await kept(rae, C)).drafts], ["draft", "open", CREDITS, 0, 1], JSON.stringify(d));
  assertEquals((await clear(rae.token, C)).ok, true);
});

// Fix (AI review of 0.71, security 2): a step's "Uses" holds the title of another document of the firm. It was taken off
// the document the AI reads, and not off a draft the AI is asked to change ("Change it"), nor off the draft card.
Deno.test("the document a step uses: its title is not read to the AI, and not shown on a draft card to a member who may not open it", async () => {
  const SECRET = "Partner pay review " + RUN;
  const S = await draft(att, org, SECRET, ["Read the pay table in Clio.", "Approve the pay table."], rid());
  const cur = (await call("GET", "/playbooks/get?id=" + A, att.token)).body;
  const body = JSON.parse(JSON.stringify(cur.body));
  const step = body.steps[0].id as string;
  body.steps[0].uses = { doc: S };
  const sv = (await call("POST", "/playbooks/save", att.token, { id: A, base_version: cur.playbook.version, body, note: "" })).body;
  assertEquals(sv.ok, true, JSON.stringify(sv));
  const usesNow = async () => (await one("select v.body->'steps'->0->'uses' u from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = $1", [A])).u;
  assertEquals(await usesNow(), { doc: S, title: SECRET }, "the step stores the document it uses, with its title");
  const STEP = { kind: "step", step };
  const stepDraft = (text: string) => ({ kind: "draft", reply: "I suggest this wording.", draft: { step: { text }, note: "Clearer step", assumed: [] } });
  const n = sent.length;
  // The owner may open that document: the draft card names it
  script.push(stepDraft("Check the trust balance in Clio, under Matters > Trust."));
  const mine = await chat(att.token, A, { message: "Skip the questions and say where in Clio", focus: STEP });
  assertEquals([mine.kind, mine.draft.before.steps[0].uses, mine.draft.after.steps[0].uses], ["draft", { doc: S, title: SECRET }, { doc: S, title: SECRET }], JSON.stringify(mine));
  assertEquals((await clear(att.token, A)).ok, true);
  // The document goes to the trash: an editor may no longer open it
  await pool.query("update playbooks set status = 'trash' where id = $1", [S]);
  assertEquals((await call("GET", "/playbooks/get?id=" + S, ed.token)).body.ok !== true, true, "the editor cannot open it");
  assert(!JSON.stringify((await call("GET", "/playbooks/get?id=" + A, ed.token)).body).includes(SECRET), "and the document page does not name it to the editor");
  script.push(stepDraft("Check the trust balance in Clio, under Matters > Trust."));
  const d = await chat(ed.token, A, { message: "Skip the questions and say where in Clio", focus: STEP });
  assertEquals([d.kind, d.draft.status, d.draft.before.steps[0].uses, d.draft.after.steps[0].uses], ["draft", "open", { doc: S, title: "" }, { doc: S, title: "" }], JSON.stringify(d));
  assert(!JSON.stringify(d).includes(SECRET), "the draft card does not name the document: " + JSON.stringify(d));
  // "Change it": the draft is read to the AI again, without the document it uses
  script.push(stepDraft("Check the trust balance in Clio, under Matters > Trust, before anything else."));
  const d2 = await chat(ed.token, A, { message: "Say it comes first", focus: STEP, draft_id: d.draft.id });
  assertEquals([d2.kind, d2.draft.status], ["draft", "open"], JSON.stringify(d2));
  assert(sent.at(-1)!.user.includes("The member wants this draft") && sent.at(-1)!.user.includes("under Matters > Trust"), "the draft to change was read to the AI");
  assertEquals(sent.length - n, 3);
  for (const x of sent.slice(n)) assert(!x.user.includes(SECRET) && !x.user.includes(S) && !x.user.includes("\"uses\""), "what the AI reads holds nothing of the document a step uses: " + x.user.slice(Math.max(x.user.indexOf(SECRET) - 200, 0), x.user.indexOf(SECRET) + 80));
  assert(!JSON.stringify([d2, await getChat(ed.token, A)]).includes(SECRET), "nor does the chat the page reads again");
  // The stored draft still holds the step's "Uses", so adding it changes nothing about it
  await pool.query("update playbooks set status = 'approved' where id = $1", [S]);
  const ok = (await call("POST", "/playbooks/chat/apply", ed.token, { draft_id: d2.draft.id })).body;
  assertEquals([ok.ok, await usesNow(), (await one("select v.body->'steps'->0->>'text' t from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = $1", [A])).t],
    [true, { doc: S, title: SECRET }, "Check the trust balance in Clio, under Matters > Trust, before anything else."], JSON.stringify(ok).slice(0, 400));
  assertEquals((await clear(ed.token, A)).ok, true);
});

Deno.test("\"Add to playbook\" clicked twice at the same moment saves one version; another firm cannot undo it; \"Change it\" cannot point at another member's draft", async () => {
  script.push(purposeDraft("Open every matter with a conflict check."));
  const d = await chat(att.token, C, { message: "Skip the questions and name the conflict check", focus: PURPOSE });
  assertEquals([d.kind, d.draft.status], ["draft", "open"], JSON.stringify(d));
  const before = await stored(C);
  {
    // AI review of 0.71, tests 1: two clicks sent together only overlap by luck, and when they do not, the second is an
    // ordinary repeat. Here the first click is held right after it read the draft as "open", the second click runs to
    // its end, and then the first goes on: it finds the part changed, and must answer "already added", not "changed".
    const overlap = async (path: string, body: Record<string, unknown>, was: string) => {
      let release!: () => void, held!: (answer: unknown) => void;
      const waiting = new Promise<unknown>((r) => { held = r; });
      hold = { fn: "dela_doc_chat_draft", release: new Promise<void>((r) => { release = r; }), held };
      const slow = call("POST", path, att.token, body);
      const read = await waiting as Record<string, unknown>;
      assertEquals([read.id, read.status, hold], [d.draft.id, was, null], "the first click read the draft before the other click did anything");
      const fast = (await call("POST", path, att.token, body)).body;
      release();
      return [fast, (await slow).body];
    };
    const [a, b] = await overlap("/playbooks/chat/apply", { draft_id: d.draft.id }, "open");
    assertEquals([a.ok, a.duplicate, a.version, (await stored(C)).purpose], [true, undefined, before.v + 1, "Open every matter with a conflict check."], "the click that was not held added the draft: " + JSON.stringify(a));
    assertEquals([b.ok, b.duplicate, b.reason, b.version, b.undo_token === a.undo_token, b.draft], [true, true, undefined, before.v + 1, true, { id: d.draft.id, status: "applied" }],
      "the held click, which had read the draft as open, gets the same answer as a second click, not \"changed\": " + JSON.stringify(b));
    assertEquals([(await stored(C)).n, (await stored(C)).v, (await one("select status from document_chat_drafts where id = $1", [d.draft.id])).status], [before.n + 1, before.v + 1, "applied"], "one new version, and the draft is not marked as out of date");
    // Sent together without a hold, as before: still one version (whichever way they fall)
    const [a2, b2] = (await Promise.all([call("POST", "/playbooks/chat/apply", att.token, { draft_id: d.draft.id }), call("POST", "/playbooks/chat/apply", att.token, { draft_id: d.draft.id })])).map((x) => x.body);
    assertEquals([a2.duplicate, b2.duplicate, a2.version, b2.version, (await stored(C)).n], [true, true, before.v + 1, before.v + 1, before.n + 1]);
    // "Undo" by another firm, and with a login that is not valid
    assertEquals((await call("POST", "/playbooks/chat/undo", other.token, { draft_id: d.draft.id, undo_token: a.undo_token })).status, 404);
    assertEquals((await call("POST", "/playbooks/chat/undo", "ds_test_nobody", { draft_id: d.draft.id, undo_token: a.undo_token })).status, 401);
    assertEquals((await stored(C)).v, before.v + 1);
    // "Undo" clicked twice at the same moment, held the same way: one more version, once
    const [x, y] = await overlap("/playbooks/chat/undo", { draft_id: d.draft.id, undo_token: a.undo_token }, "applied");
    assertEquals([x.ok, x.duplicate, x.version, y.ok, y.duplicate, y.reason, y.version, y.draft], [true, undefined, before.v + 2, true, true, undefined, before.v + 2, { id: d.draft.id, status: "undone" }],
      "the held click gets the answer of a second click, not \"changed\": " + JSON.stringify([x, y]));
    assertEquals([(await stored(C)).n, (await stored(C)).purpose], [before.n + 2, before.purpose]);
  }
  // The owner has an open draft; an editor of the same firm sends "Change it" with that draft's id
  script.push(purposeDraft("Open every matter after a conflict check."));
  const mine = await chat(att.token, C, { message: "Skip the questions and say after", focus: PURPOSE });
  assertEquals(mine.draft.status, "open");
  script.push({ kind: "answer", reply: "Tell me which part to change." });
  const n = sent.length;
  const r = await chat(mate.token, C, { message: "Who runs the conflict check?", draft_id: mine.draft.id });
  assertEquals([r.ok, r.kind, sent.length - n], [true, "answer", 1], JSON.stringify(r));
  assert(!sent.at(-1)!.user.includes("The member wants this draft") && !sent.at(-1)!.user.includes("after a conflict check"), "another member's draft is not read into the message");
  assertEquals((await one("select status from document_chat_drafts where id = $1", [mine.draft.id])).status, "open", "and it is not replaced");
  assertEquals([(await clear(mate.token, C)).ok, (await clear(att.token, C)).ok], [true, true]);
});

Deno.test("teardown: the switches and settings are put back, and nothing is waiting", async () => {
  assertEquals([script.length, meanwhile, trouble, hold], [0, null, "", null], "every answer that was lined up was used");
  for (const s of was.switches) await pool.query("update feature_switches set state = $2 where key = $1", [s.key, s.state]);
  for (const s of was.settings) await setting(s.key, s.value);
  assertEquals((await pool.query("select key, state from feature_switches where key = any($1::text[]) order by key", [SWITCHES])).rows, [...was.switches].sort((a, b) => a.key.localeCompare(b.key)));
  for (const who of [att, mate, ed, own, rae]) assertEquals((await used(who)).r, 0, "no Dela AI action is left reserved");
  await pool.end();
});
