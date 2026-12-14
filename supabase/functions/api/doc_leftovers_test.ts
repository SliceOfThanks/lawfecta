// Step 119i, three leftovers of the document page plan: a step's "Uses" (a Library document the step uses, stored on
// the step beside the older fields), and "Suggest related documents" (a plain match of the firm's own titles and IDs
// in a document's words). The first tests read the model alone; the rest go through the real api and database.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/doc_leftovers_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { carryPeople, checkDoc, docMentions, docRefs, docToMarkdown, gigPart, normalizeDoc, rolesOnly, sameDoc, usesOut, usesSeen, type CheckContext, type DocMeta } from "./lib/documents/model.ts";

const D1 = "33333333-3333-4333-8333-333333333333", D2 = "44444444-4444-4444-8444-444444444444", D3 = "55555555-5555-4555-8555-555555555555";
const CC: CheckContext = { systems: [], maxWords: 900, maxConsulted: 2, kpiMin: 3, kpiMax: 5, skipped: [] };
const META: DocMeta = { version: 1, date: "2026-12-13", status: "approved", firm: "Doc Legal", doc_id: "CLS-01", last_reviewed: "", next_review: "", changes: [] };
// A document as it was saved before this step: no step says what it uses
const OLD = (): any => ({ schema: 2, type: "sop", title: "Close a matter", lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal", "Outsourced freelancer"],
  role_kinds: { Attorney: "attorney", Paralegal: "staff", "Outsourced freelancer": "freelancer" },
  purpose: "Close the file. See BIL-07 for the last invoice.", scope: "All matters.", trigger: "The final invoice is paid.", before_you_start: ["Access to Clio"],
  steps: [{ id: "s1", text: "Check the trust balance in Clio.", role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } },
    { id: "s2", text: "Send the **closing letter template** to the client.", role: "Paralegal", raci: { Paralegal: "R,A" } },
    { id: "s3", text: "Approve the file for archiving, as the Intake policy says.", role: "Attorney", raci: { Attorney: "R,A" }, attorney_decides: true }],
  decisions: [], timing: "The same day.", quality_check: ["The trust balance is zero. Use the file retention checklist."], quality_reviewer_role: "Attorney", done_when: "The file is archived.", saved_in: "Clio", related_links: [] });

Deno.test("a step's \"uses\": an older document reads as it did, and the new field is kept in a strict shape", () => {
  const old = normalizeDoc(OLD());
  assert(old.steps.every((st) => !("uses" in st)), "an older step has no \"uses\" at all");
  assert(sameDoc(normalizeDoc(JSON.parse(JSON.stringify(old))), old), "and reads the same again");
  assertEquals(docRefs(old), []);
  const raw = OLD();
  raw.steps[0].uses = { doc: D1, title: "Trust **balance** form", extra: "dropped" };
  raw.steps[1].uses = D2; // the bare id of the document
  raw.steps[2].uses = { doc: "not-an-id", title: "Nothing" };
  const b = normalizeDoc(raw);
  assertEquals(b.steps.map((st) => st.uses ?? null), [{ doc: D1, title: "Trust balance form" }, { doc: D2, title: "" }, null], "the id must be a document id; the title holds no formatting");
  assertEquals(normalizeDoc(JSON.parse(JSON.stringify(b))), b, "what was read reads the same again");
  assertEquals(docRefs(b), [D1, D2], "the documents the steps use are among the documents this one points at");
  // The steps of the older document are the same but for the new field
  assertEquals(b.steps.map(({ uses: _u, ...st }) => st), old.steps);
  // A title is never longer than 200 characters
  assertEquals(normalizeDoc({ ...OLD(), steps: [{ text: "Do it.", uses: { doc: D1, title: "x".repeat(500) } }] }).steps[0].uses!.title.length, 200);
});

Deno.test("a step's \"uses\" never leaves the firm by itself: it comes off on every way out, and goes back only for a reader who may open that document", () => {
  const raw = OLD();
  raw.steps[0].uses = { doc: D1, title: "Trust balance form" };
  raw.steps[1].uses = { doc: D2, title: "Closing letter template" };
  const b = normalizeDoc(raw);
  // The one way out
  const out = rolesOnly(b);
  assert(out.steps.every((st) => !("uses" in st)) && !JSON.stringify(out).includes(D2) && !JSON.stringify(out).includes("Trust balance form"), "rolesOnly takes every \"uses\" off");
  assertEquals(rolesOnly(b, () => true).steps.map((st) => st.uses?.doc ?? ""), [D1, D2, ""], "a save (which says who may stay) keeps them");
  // What a gig hands the freelancer holds none
  const part = gigPart(b);
  assert(part.ok && part.steps.every((st) => !("uses" in st)) && !JSON.stringify(part).includes(D1), "a gig's part names no document a step uses");
  // A file: the title only for a reader who may open the document
  const md = (titles: Map<string, string>) => docToMarkdown(usesOut(rolesOnly(b), b, titles), META);
  assert(!md(new Map()).includes("Uses:"), "a reader who may open none sees none");
  const one = md(new Map([[D2, "Closing letter (renamed)"]]));
  assert(one.includes("Uses: Closing letter (renamed)") && !one.includes("Trust balance form") && !one.includes("Uses: Closing letter template"), "one they may open shows with its title as it is now, the other does not: " + one.slice(0, 900));
  // On the page: a reader who may not open a document keeps the reference with no title
  assertEquals(usesSeen(b, new Map([[D1, "Trust balance form v2"]])).steps.map((st) => st.uses ?? null), [{ doc: D1, title: "Trust balance form v2" }, { doc: D2, title: "" }, null]);
  { const plain = normalizeDoc(OLD()); assert(usesSeen(plain, new Map()) === plain, "a document with no \"uses\" is left as it is"); }
  // After an AI edit (the AI never sees what a step uses) it is back on the same step
  const ai = normalizeDoc({ ...JSON.parse(JSON.stringify(rolesOnly(b))), purpose: "Close the file well." });
  assert(ai.steps.every((st) => !st.uses));
  assertEquals(carryPeople(b, ai).steps.map((st) => st.uses?.doc ?? ""), [D1, D2, ""]);
  // The check: a document that can no longer be opened is flagged, as a link is
  const gone = checkDoc(b, { ...CC, links: { [D1]: { open: true, status: "draft", steps: [] }, [D2]: { open: false, status: "", steps: [] } } }).items.find((i) => i.id === "linked_docs")!;
  assert(gone.status !== "pass" && gone.detail.includes("the document step 2 uses") && !gone.detail.includes("step 1 uses"), JSON.stringify(gone));
  assertEquals(checkDoc(b, { ...CC, links: { [D1]: { open: true, status: "draft", steps: [] }, [D2]: { open: true, status: "approved", steps: [] } } }).items.find((i) => i.id === "linked_docs")!.status, "pass");
  assert(!checkDoc(normalizeDoc(OLD()), CC).items.some((i) => i.id === "linked_docs"), "an older document has no such check");
});

Deno.test("which documents a document mentions: titles as whole words, IDs, the first place, and no loose matches", () => {
  const b = normalizeDoc(OLD());
  const docs = [{ id: D1, title: "Closing letter template", code: "DOC-01" }, { id: D2, title: "Final invoice", code: "BIL-07" }, { id: D3, title: "Archive", code: "INT-01" },
    { id: "66666666-6666-4666-8666-666666666666", title: "Intake policy", code: "" }, { id: "77777777-7777-4777-8777-777777777777", title: "Letter", code: "DOC-02" },
    { id: "88888888-8888-4888-8888-888888888888", title: "File retention checklist", code: "CLS-09" }, { id: "99999999-9999-4999-8999-999999999999", title: "Closing letter templates for court", code: "BIL-070" },
    { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", title: "Balanc", code: "" }];
  assertEquals(docMentions(b, docs), [
    { id: D2, reason: "\"Purpose\" mentions the ID BIL-07." },
    { id: D1, reason: "Step 2 mentions \"Closing letter template\"." },
    { id: "66666666-6666-4666-8666-666666666666", reason: "Step 3 mentions \"Intake policy\"." },
    { id: "88888888-8888-4888-8888-888888888888", reason: "\"Quality check\" mentions \"File retention checklist\"." }],
  "a short one-word title, a title that is only part of a word, and an ID that is only part of another are not matches");
  assertEquals(docMentions(normalizeDoc({ ...OLD(), type: "workflow" }), docs).find((m) => m.id === D1)!.reason, "Stage 2 mentions \"Closing letter template\".");
  assertEquals(docMentions(b, []), []);
  assertEquals(docMentions(normalizeDoc({ type: "sop", title: "Empty" }), docs), []);
});

// ---------- Through the api and the database ----------
const LAWFECTA = "sk-lawfecta" + "E".repeat(40); // rules-ok: a made-up test key
let draftAnswer: Record<string, unknown> = {};
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content);
    let out: unknown = {};
    if (system.includes("document assistant inside Lawfecta, writing one")) out = draftAnswer;
    else if (body.response_format && system.includes("legal operations tool")) out = { client_info: false, kinds: [] };
    return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
const storage: Storage = { signUpload: (p) => Promise.resolve("https://storage.test/up/" + p), signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: () => Promise.resolve(1), read: () => Promise.reject(new Error("missing")), remove: () => Promise.resolve(), put: () => Promise.resolve() };
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
const RUN = Date.now() % 1000000;
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = 7_700_000 + RUN * 10 + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `left${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const R = (raci: Record<string, string>, text: string, extra: Record<string, unknown> = {}) => ({ text, raci, role: Object.keys(raci)[0], ...extra });
const sopDraft = (title: string, lifecycle: string, steps: string[]) => ({ document: { type: "sop", title, lifecycle, owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Do this work the same way every time.", scope: "Every matter.",
  trigger: "The work is asked for.", before_you_start: ["Access to Clio"], timing: "Within 1 business day.", quality_check: ["The result is in the matter notes"], done_when: "The result is recorded.", saved_in: "Clio",
  related_links: [], decisions: [{ if: "something is unusual", then: "Send it to the attorney.", attorney_decides: true, escalate_to: "Attorney" }],
  steps: steps.map((t, i) => R(i === steps.length - 1 ? { Attorney: "R,A" } : { Paralegal: "R,A" }, t, { menu_path: "Clio > Matters" })) }, questions: [], notices: [] });
async function draft(who: M, o: string, title: string, lifecycle: string, steps: string[], rid: string): Promise<string> {
  draftAnswer = sopDraft(title, lifecycle, steps);
  const r = (await call("POST", "/documents/draft", who.token, { org_id: o, type: "sop", request_id: rid, answers: { name: title, trigger: "The work is asked for", done: "Recorded", roles: ["Attorney", "Paralegal"], systems: ["Clio"], timing: "1 day", attorney_steps: "none", problems: "none" } })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  return r.id;
}
const get = async (who: M, id: string) => (await call("GET", "/playbooks/get?id=" + id, who.token)).body;
async function save(who: M, id: string, change: (b: any) => void) {
  const cur = await get(who, id);
  const body = JSON.parse(JSON.stringify(cur.body));
  change(body);
  const r = (await call("POST", "/playbooks/save", who.token, { id, base_version: cur.playbook.version, body, note: "" })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  return r;
}
const suggest = async (who: M, id: string, body?: unknown) => (await call("POST", "/documents/related/suggest", who.token, body ? { id, body } : { id })).body;

let att: M, mate: M, viewer: M, other: M, fl: M;
let org = "", org2 = "", A = "", T = "", B = "", Z = "", G = "", X = "";
let switches: Array<{ key: string; state: string }> = [];
const firmBody = (owner: M) => ({ size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] },
  roles: [{ name: "Attorney", kind: "attorney", person_id: owner.id }, { name: "Paralegal", kind: "staff" }, { name: "Outsourced freelancer", kind: "freelancer" }] });

Deno.test("setup", async () => {
  switches = (await pool.query("select key, state from feature_switches")).rows;
  await pool.query("update feature_switches set state = 'everyone' where key in ('document_standard', 'playbook_library', 'ai_generation', 'document_editor_v2')");
  await pool.query("update feature_switches set state = 'off' where key in ('editor_workspace', 'library_areas')");
  att = await member(1, "att_business", "Ada Owner"); mate = await member(2, "att_free", "Maria Lopez"); viewer = await member(3, "att_free", "Vic Viewer");
  other = await member(4, "att_pro", "Otto Other"); fl = await member(5, "fl_plus", "Fran Free");
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  org2 = (await one("select dela_side_org($1, 'attorney') o", [other.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member'), ($1, $3, 'member') on conflict do nothing", [org, mate.id, viewer.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $4), ($1, $3, 'viewer', $4)", [org, mate.id, viewer.id, att.id]);
  assertEquals((await call("POST", "/documents/firm", att.token, firmBody(att))).body.ok, true);
  assertEquals((await call("POST", "/documents/firm", other.token, firmBody(other))).body.ok, true);
  A = await draft(att, org, "Close a matter", "CLS", ["Check the trust balance in Clio.", "Send the closing letter template to the client.", "Approve the file for archiving."], "la" + RUN);
  T = await draft(att, org, "Closing letter template", "DOC", ["Open the template.", "Fill in the client's name.", "Approve the letter."], "lt" + RUN);
  B = await draft(att, org, "Bill a matter", "BIL", ["Review the time entries in Clio.", "Send the final invoice.", "Approve the write-offs."], "lb" + RUN);
  Z = await draft(att, org, "Engagement letter form", "ENG", ["Open the form.", "Fill it in.", "Approve it."], "lz" + RUN);
  G = await draft(att, org, "File retention checklist", "CLS", ["Open the list.", "Tick each line.", "Approve the result."], "lg" + RUN);
  X = await draft(other, org2, "Secret merger intake", "INT", ["Log the inquiry.", "Run the conflict check.", "Approve the intake."], "lx" + RUN);
});

Deno.test("\"Suggest related documents\": only behind its switch, only documents the caller may open, and nothing is saved", async () => {
  const bCode = (await get(att, B)).playbook.doc_id;
  await save(att, A, (b) => {
    b.purpose = "Close the file. The last invoice follows " + bCode + ".";
    b.steps[0].text = "Check the trust balance in Clio, then read the Secret merger intake and the engagement letter form.";
    b.quality_check = ["The File Retention Checklist is filled in"];
  });
  const v0 = (await get(att, A)).playbook.version;
  // Behind the switch
  assertEquals(await suggest(att, A), { ok: false, reason: "feature_off" });
  await pool.query("update feature_switches set state = 'everyone' where key = 'editor_workspace'");
  // The other firm's document is named in step 1 and is never suggested
  let r = await suggest(att, A);
  assertEquals([r.ok, r.more, r.suggestions.map((x: any) => [x.title, x.reason])], [true, false, [
    ["Bill a matter", "\"Purpose\" mentions the ID " + bCode + "."], ["Engagement letter form", "Step 1 mentions \"Engagement letter form\"."],
    ["Closing letter template", "Step 2 mentions \"Closing letter template\"."], ["File retention checklist", "\"Quality check\" mentions \"File retention checklist\"."]]], JSON.stringify(r));
  const t = r.suggestions.find((x: any) => x.id === T);
  assertEquals([t.doc_type, t.type_label, t.status, t.approved, typeof t.code], ["sop", "SOP", "draft", false, "string"]);
  assert(!JSON.stringify(r).includes("Secret merger") && !JSON.stringify(r).includes(X), "nothing of the other firm is in the answer");
  assert(!r.suggestions.some((x: any) => x.id === A), "the document itself is never suggested");
  // A viewer of the Library gets the same list; it changes nothing
  assertEquals((await suggest(viewer, A)).suggestions.map((x: any) => x.id).sort(), [B, T, Z, G].sort());
  // Nobody outside the firm
  assertEquals(await suggest(other, A), { ok: false, reason: "not_found" }, "another firm's member");
  assertEquals(await suggest(att, X), { ok: false, reason: "not_found" }, "another firm's document");
  assert((await suggest(fl, A)).ok !== true, "a freelancer has no way in");
  assertEquals((await call("POST", "/documents/related/suggest", "nope", { id: A })).status, 401);
  // What is typed and not saved yet counts, and a document already linked is not suggested again
  const cur = (await get(att, A)).body;
  r = await suggest(att, A, { ...cur, purpose: "Close the file.", related_links: [{ label: "Closing letter template", url: "", kind: "with", doc: T }], steps: cur.steps.map((st: any, i: number) => (i === 2 ? { ...st, text: st.text + " Then bill a matter." } : st)) });
  assertEquals(r.suggestions.map((x: any) => [x.title, x.reason]), [["Engagement letter form", "Step 1 mentions \"Engagement letter form\"."], ["Bill a matter", "Step 3 mentions \"Bill a matter\"."], ["File retention checklist", "\"Quality check\" mentions \"File retention checklist\"."]]);
  // A document in the trash or in the archive is not suggested
  assertEquals((await call("POST", "/playbooks/status", att.token, { id: Z, action: "trash" })).body.ok, true);
  await pool.query("update playbooks set status = 'archived' where id = $1", [G]);
  assertEquals((await suggest(att, A)).suggestions.map((x: any) => x.title), ["Bill a matter", "Closing letter template"]);
  assertEquals((await suggest(mate, A)).suggestions.map((x: any) => x.title), ["Bill a matter", "Closing letter template"]);
  // A document with nothing to match
  assertEquals((await suggest(att, T)).suggestions, []);
  // Nothing was saved or linked by asking
  const after = await get(att, A);
  assertEquals([after.playbook.version, after.body.related_links], [v0, []]);
  await pool.query("update playbooks set status = 'draft' where id = $1", [G]);
});

Deno.test("a step's \"uses\" through the api: the Library's own title, never another firm's document, and only for a reader who may open it", async () => {
  const saved = await save(att, A, (b) => {
    b.steps[0].uses = { doc: X, title: "Secret merger intake" }; // another firm's
    b.steps[1].uses = { doc: T, title: "made up by the browser" };
    b.steps[2].uses = { doc: A, title: "Itself" };
  });
  assert(saved.notices.some((n: string) => n.includes("not in this Library")), JSON.stringify(saved.notices));
  let a = await get(att, A);
  assertEquals(a.body.steps.map((st: any) => st.uses ?? null), [null, { doc: T, title: "Closing letter template" }, null], "the title is the Library's, the other firm's document and the document itself are not kept");
  assert(!JSON.stringify(a).includes("Secret merger intake\"") && !JSON.stringify(a.body.steps).includes(X));
  assertEquals([a.related.refs[T].available, a.related.refs[T].title], [true, "Closing letter template"]);
  assertEquals(a.check.items.find((i: any) => i.id === "linked_docs").status, "pass");
  // The picker that offers the documents never lists the other firm's
  assertEquals((await call("GET", "/documents/picker?org=" + org + "&q=secret&exclude=" + A, att.token)).body.documents, []);
  // Saved again as it was read: the same document
  await save(att, A, () => {});
  assertEquals((await get(att, A)).body, a.body);
  // A viewer of the Library reads it too
  assertEquals((await get(viewer, A)).body.steps[1].uses, { doc: T, title: "Closing letter template" });
  // The other document is renamed: the page says the new title at once
  await save(att, T, (b) => { b.title = "Closing letter (2027)"; });
  a = await get(att, A);
  assertEquals([a.body.steps[1].uses.title, a.related.refs[T].title], ["Closing letter (2027)", "Closing letter (2027)"]);
  // A file names it for someone who may open it
  let ex = (await call("POST", "/playbooks/export", att.token, { id: A, format: "md", which: "draft" })).body;
  assertEquals(ex.ok, true, JSON.stringify(ex).slice(0, 300));
  assert(ex.text.includes("Uses: Closing letter (2027)"), ex.text.slice(0, 1500));
  // The used document goes to the trash, which only the administrator may open: the editor is told nothing of it
  assertEquals((await call("POST", "/playbooks/status", att.token, { id: T, action: "trash" })).body.ok, true);
  const m = await get(mate, A);
  assertEquals([m.body.steps[1].uses, m.related.refs[T]], [{ doc: T, title: "" }, { available: false }]);
  assert(!JSON.stringify(m).includes("Closing letter (2027)") && !JSON.stringify(m).includes("Closing letter template\""), "no title of a document the reader may not open");
  const ld = m.check.items.find((i: any) => i.id === "linked_docs");
  assert(ld.status !== "pass" && ld.detail.includes("the document step 2 uses"), JSON.stringify(ld));
  ex = (await call("POST", "/playbooks/export", mate.token, { id: A, format: "md", which: "draft" })).body;
  assert(ex.ok && !ex.text.includes("Uses:") && !ex.text.includes("Closing letter (2027)"), "and neither is the file: " + String(ex.text).slice(0, 600));
  // The editor saves another change: the reference is not lost, and its title is not replaced by what the editor was shown
  await save(mate, A, (b) => { b.scope = "Every matter that ends."; });
  const stored = (await one("select v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = $1", [A])).body;
  assertEquals(stored.steps[1].uses, { doc: T, title: "Closing letter template" });
  // An editor cannot add a reference to a document they may not open
  const again = await save(mate, A, (b) => { b.steps[0].uses = { doc: T, title: "guess" }; b.steps[2].uses = { doc: Z, title: "guess" }; });
  assert(again.notices.some((n: string) => n.includes("you cannot open")), JSON.stringify(again.notices));
  assertEquals((await get(mate, A)).body.steps.map((st: any) => st.uses?.doc ?? ""), [T, T, ""], "a document that is already used may be used by another step; one that was never there is not kept");
  // Back from the trash: the title shows again, as the Library has it now
  await pool.query("update playbooks set status = 'draft' where id = $1", [T]);
  assertEquals((await get(mate, A)).body.steps[1].uses, { doc: T, title: "Closing letter (2027)" });
  // Taking it off a step is a plain save
  await save(mate, A, (b) => { delete b.steps[0].uses; delete b.steps[1].uses; });
  const end = await get(att, A);
  assert(end.body.steps.every((st: any) => !("uses" in st)) && !(T in end.related.refs));
});

Deno.test("Fix step 126c: a linked document under Related links or in the trigger is never named to a reader who may not open it, and a save by that reader keeps its saved words", async () => {
  await save(att, A, (b) => {
    b.related_links = [{ label: "Bill a matter", url: "", kind: "next", doc: B }];
    b.triggers = [{ id: "gb", kind: "document", doc: B, step: "", title: "", code: "", step_no: null, step_text: "" }];
  });
  let a = await get(att, A);
  assertEquals([a.body.related_links[0].label, a.body.triggers[0].title], ["Bill a matter", "Bill a matter"]);
  assert(String(a.body.trigger).includes("Bill a matter"), a.body.trigger);
  // The linked document goes to the trash, which only the administrator may open: the editor is told nothing of it
  assertEquals((await call("POST", "/playbooks/status", att.token, { id: B, action: "trash" })).body.ok, true);
  const m = await get(mate, A);
  const refWords = JSON.stringify([m.body.related_links, m.body.triggers, m.body.trigger]); // the firm's own typed words (Purpose) are not about the link
  assert(!JSON.stringify(m.body).includes("Bill a matter") && !refWords.includes("BIL-"), refWords);
  assertEquals([m.body.related_links[0].doc, m.body.triggers[0].doc, m.body.triggers[0].title], [B, B, ""], "the references keep their place");
  assertEquals(m.body.trigger, "Another document is completed.");
  const ex = (await call("POST", "/playbooks/export", mate.token, { id: A, format: "md", which: "draft" })).body;
  assert(ex.ok && !ex.text.includes("Bill a matter"), "and neither is the file: " + String(ex.text).slice(0, 600));
  // The editor saves what they were shown, with one change: the saved words of the reference stay
  await save(mate, A, (b) => { b.scope = "Every matter that ends, billed or not."; });
  const stored = (await one("select v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = $1", [A])).body;
  assertEquals([stored.related_links[0].label, stored.triggers[0].title, stored.related_links[0].doc], ["Bill a matter", "Bill a matter", B]);
  assert(String(stored.trigger).includes("Bill a matter"), stored.trigger);
  // The administrator still sees it named
  a = await get(att, A);
  assertEquals([a.body.related_links[0].label, a.body.triggers[0].title], ["Bill a matter", "Bill a matter"]);
  // Back from the trash, and taken off again
  await pool.query("update playbooks set status = 'draft' where id = $1", [B]);
  assertEquals((await get(mate, A)).body.related_links[0].label, "Bill a matter");
  await save(att, A, (b) => { b.related_links = []; b.triggers = []; b.trigger = "The final invoice is paid."; });
});

Deno.test("teardown", async () => {
  for (const s of switches) await pool.query("update feature_switches set state = $2 where key = $1", [s.key, s.state]);
  await pool.end();
});
