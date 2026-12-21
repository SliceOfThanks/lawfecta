// Plan sections W and X, the hand-off: what a freelancer's copy of a document, the gig and the exports say about time
// rules, related documents and triggers. Time rules are sentences (never a calendar date) with the "Hard deadline"
// mark and where they come from; related documents are listed as "Comes before", "Comes next" and "Used with this"; a
// link never grants access (only a document the firm attached to the gig opens); nobody's name leaves the firm; a
// document made before these fields reads as it always did; and the reminder to check the time rules again goes to
// the document's owner once per period, counted from the last approval. The first tests read the model alone; the
// rest go through the real api and database. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/doc_handoff_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { strFromU8, unzipSync } from "npm:fflate@0.8.2";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";
import { docToMarkdown, freelancerCopy, handoffLinks, handoffTimeRules, normalizeDoc, OTHER_DOC_TRIGGER, triggerSentence, type DocMeta } from "./lib/documents/model.ts";

const STEPS = ["Open the matter in Clio.", "Draft the closing letter.", "Approve the closing letter.", "Send the closing letter to the client.", "Reconcile the trust ledger.", "Export the ledger report.", "Archive the file."];
const WHO = ["Paralegal", "Paralegal", "Attorney", "Paralegal", "Bookkeeper", "Bookkeeper", "Paralegal"];
const PERSON = "11111111-1111-4111-8111-111111111111", DOC_B = "22222222-2222-4222-8222-222222222222", DOC_C = "33333333-3333-4333-8333-333333333333";
const META: DocMeta = { version: 3, date: "2026-12-13", status: "approved", firm: "Handoff Legal", doc_id: "CLS-01", last_reviewed: "", next_review: "", changes: [] };
const RULES = (s5: string, s1: string, person: string) => [
  { id: "t1", after: { kind: "step", text: "", step: s5 }, amount: 30, unit: "days", do: "Send the ledger report to the attorney.", who: "Bookkeeper", who_person: person, hard: true, source: { name: "Trust rule 1.15", link: "https://example.org/rule" } },
  { id: "t2", after: { kind: "step", text: "", step: s1 }, amount: 2, unit: "business_days", do: "Tell the client the matter is closing.", who: "Paralegal", hard: false, source: { name: "", link: "" } },
  { id: "t3", after: { kind: "text", text: "the respondent is served", step: "" }, amount: 30, unit: "days", do: "File the response.", who: "", hard: true, source: { name: "Cal. Fam. Code 2020", link: "" } },
  { id: "t4", after: { kind: "trigger", text: "", step: "" }, amount: null, unit: "same_day", do: "Open the closing checklist.", who: "Paralegal", hard: false, source: { name: "", link: "" } }];
const MODEL = () => normalizeDoc({ schema: 2, type: "sop", title: "Close a matter", lifecycle: "CLS", owner_role: "Paralegal", owner_person: PERSON, roles: ["Attorney", "Paralegal", "Bookkeeper"], role_kinds: { Attorney: "attorney", Paralegal: "staff", Bookkeeper: "staff" },
  purpose: "Close a matter the same way every time.", scope: "Every matter.", before_you_start: ["Access to Clio"], quality_check: ["The ledger shows a zero balance"], done_when: "The file is archived.",
  steps: STEPS.map((text, i) => ({ id: "st" + (i + 1), text, role: WHO[i], raci: { [WHO[i]]: "R,A" }, attorney_decides: i === 2, ...(i === 4 ? { person: PERSON } : {}) })),
  triggers: [{ id: "g1", kind: "event", text: "The work on the matter is finished." }, { id: "g2", kind: "document", doc: DOC_B, step: "", title: "Bill a matter", code: "BIL-01" }],
  time_rules: RULES("st5", "st1", PERSON), time_rules_recheck_months: 6,
  related_links: [{ label: "Court forms page", url: "https://example.org/forms", kind: "with" }, { label: "Archive the file", url: "", kind: "next", doc: DOC_C }, { label: "Bill a matter", url: "", kind: "before", doc: DOC_B }] });
// A document as it was saved before the lists existed: one Timing sentence, one rule with a "verify by" date, plain links
const OLD = () => ({ schema: 2, type: "sop", title: "Old closing steps", lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close a matter the old way.", scope: "Every matter.", trigger: "The last invoice is paid.", before_you_start: ["Access to Clio"], timing: "Within 2 business days of the last invoice.",
  timing_rule: { name: "Firm policy 4", link: "", verify_by: "2027-01-31" }, quality_check: ["The file is complete"], done_when: "The file is archived.", saved_in: "Clio",
  related_links: [{ label: "Matter checklist", url: "" }],
  steps: ["Open the matter in Clio.", "Send the closing letter.", "Archive the file."].map((text) => ({ text, role: "Paralegal", raci: { Paralegal: "R,A" }, attorney_decides: false, menu_path: "Clio > Matters" })) });
const NO_DATE = /\d{4}-\d{2}-\d{2}/;

Deno.test("the time rules of a hand-off: the chosen steps' rules and the document-wide ones, as sentences with their marks, never a date or a person", () => {
  const b = MODEL();
  const part = handoffTimeRules(b, [5, 6]);
  assertEquals(part.map((r) => r.sentence), ["After step 5, within 30 days: Send the ledger report to the attorney.", "After the respondent is served, within 30 days: File the response.", "After the trigger, the same day: Open the closing checklist."],
    "the rule that counts from step 1, which the firm keeps, is left out");
  assertEquals(part.map((r) => [r.hard, r.who, r.source.name, r.source.link, r.step_no, r.from_trigger]), [[true, "Bookkeeper", "Trust rule 1.15", "https://example.org/rule", 5, false], [true, "", "Cal. Fam. Code 2020", "", null, false], [false, "Paralegal", "", "", null, true]]);
  assertEquals(handoffTimeRules(b, [1, 2, 3, 4, 5, 6, 7]).length, 4, "the whole document carries every rule");
  assertEquals(handoffTimeRules(b, []).map((r) => r.id), ["t3", "t4"], "with no step, only the rules for the whole document");
  assert(!JSON.stringify(part).includes(PERSON) && !NO_DATE.test(JSON.stringify(part)), "no person and no calendar date");
  // A rule that counts from a step that is gone says nothing to a freelancer
  const gone = normalizeDoc({ ...b, time_rules: [{ id: "x", after: { kind: "step", text: "", step: "nope" }, amount: 1, unit: "days", do: "Call." }] });
  assertEquals(handoffTimeRules(gone, [1, 2, 3, 4, 5, 6, 7]), []);
  // A document from before the list: its Timing sentence is the one rule, and the older "verify by" date is not shown
  const old = handoffTimeRules(normalizeDoc(OLD()), [1, 2, 3]);
  assertEquals(old.map((r) => [r.sentence, r.hard, r.who, r.source.name]), [["Within 2 business days of the last invoice.", false, "", "Firm policy 4"]]);
  assert(!NO_DATE.test(JSON.stringify(old)));
  assertEquals(handoffTimeRules(normalizeDoc({ ...OLD(), timing: "", timing_rule: null }), [1]), [], "no Timing at all: nothing");
  assertEquals(handoffLinks(b).map((l) => [l.kind, l.label]), [["before", "Bill a matter"], ["next", "Archive the file"], ["with", "Court forms page"]], "in the order of the page");
});

Deno.test("exports say the time rules, the related documents and the triggers in words, and a freelancer's copy holds only what goes with its steps", () => {
  const b = MODEL();
  const md = docToMarkdown(b, META);
  assert(md.includes("**Trigger**\n\n- The work on the matter is finished.\n- Bill a matter (BIL-01) is completed.\n"), "each trigger on its own line: " + md.slice(md.indexOf("**Trigger**"), md.indexOf("**Trigger**") + 200));
  assert(md.includes("After step 5, within 30 days: Send the ledger report to the attorney. (Hard deadline, Bookkeeper) Rule: Trust rule 1.15 https://example.org/rule\nAfter step 1, within 2 business days: Tell the client the matter is closing. (Paralegal)\n"
    + "After the respondent is served, within 30 days: File the response. (Hard deadline) Rule: Cal. Fam. Code 2020\nAfter the trigger, the same day: Open the closing checklist. (Paralegal)\nCheck these rules again every 6 months.\n"), md.slice(md.indexOf("**Timing**"), md.indexOf("**Timing**") + 600));
  assert(md.includes("**Related links**\n\n- Comes before: Bill a matter\n- Comes next: Archive the file\n- Used with this: Court forms page (https://example.org/forms)\n"), md.slice(md.indexOf("**Related links**"), md.indexOf("**Related links**") + 300));
  assert(!NO_DATE.test(md.replace(META.date, "")), "no calendar date in the body of the export");
  // The freelancer's own copy of steps 5 and 6
  const copy = freelancerCopy(b, [5, 6]);
  assertEquals([copy.steps.map((st) => st.text), copy.time_rules.map((r) => r.id), copy.time_rules_recheck_months, copy.owner_person, copy.steps.some((st) => st.person), copy.time_rules.some((r) => r.who_person)],
    [[STEPS[4], STEPS[5]], ["t1", "t3", "t4"], null, undefined, false, false]);
  const mdCopy = docToMarkdown(copy, { ...META, firm: "", doc_id: "" });
  assert(mdCopy.includes("After step 1, within 30 days: Send the ledger report to the attorney. (Hard deadline, Bookkeeper)") && !mdCopy.includes("Tell the client the matter is closing") && !mdCopy.includes("no longer exists") && !mdCopy.includes("Check these rules again"),
    "the rule counts from the step as the copy numbers it, the firm's rule and the firm's reminder are not in it: " + mdCopy.slice(mdCopy.indexOf("**Timing**"), mdCopy.indexOf("**Timing**") + 400));
  assert(!mdCopy.includes(PERSON) && !JSON.stringify(copy).includes(PERSON), "roles only");
  // Fix (AI review of 0.71): a trigger that points at another document of the firm reads as on the gig page. The
  // firm's own export (above) names it, "Bill a matter (BIL-01) is completed."; the freelancer's copy never does.
  assertEquals(copy.triggers.map((g) => [g.kind, g.text, g.doc, g.step, g.title, g.code]), [["event", "The work on the matter is finished.", "", "", "", ""], ["event", OTHER_DOC_TRIGGER, "", "", "", ""]]);
  assert(mdCopy.includes("**Trigger**\n\n- The work on the matter is finished.\n- Another document of the firm is finished.\n"), mdCopy.slice(mdCopy.indexOf("**Trigger**"), mdCopy.indexOf("**Trigger**") + 200));
  assert(!mdCopy.includes("BIL-01") && !mdCopy.includes("is completed") && !mdCopy.includes("Bill a matter (") && !JSON.stringify([copy.triggers, copy.trigger]).includes(DOC_B) && !copy.trigger.includes("Bill a matter"), "no title, no ID and no reference from a trigger");
  // The whole document handed over, two documents and one step of a document as triggers: said once, naming nothing
  const many = freelancerCopy(normalizeDoc({ ...JSON.parse(JSON.stringify(b)), triggers: [{ id: "g2", kind: "document", doc: DOC_B, step: "", title: "Bill a matter", code: "BIL-01" },
    { id: "g3", kind: "document", doc: DOC_C, step: "sx", title: "Archive the file", code: "ARC-02", step_no: 6, step_text: "Send the final invoice." }] }), null);
  const mdMany = docToMarkdown(many, { ...META, firm: "", doc_id: "" });
  assertEquals([many.triggers.length, many.trigger], [1, OTHER_DOC_TRIGGER]);
  assert(mdMany.includes("**Trigger**\n\nAnother document of the firm is finished.\n") && !/BIL-01|ARC-02|Send the final invoice|is completed|is done|Step 6/.test(mdMany.slice(mdMany.indexOf("**Trigger**"), mdMany.indexOf("**Trigger**") + 200)),
    mdMany.slice(mdMany.indexOf("**Trigger**"), mdMany.indexOf("**Trigger**") + 200));
  assertEquals(b.triggers.map((g) => g.kind), ["event", "document"], "the firm's own document is not touched");
  assertEquals(freelancerCopy(b, null).time_rules.length, 4, "the whole document keeps every rule");
  // A document from before these fields: the export reads as it always did
  const old = normalizeDoc(OLD()), mdOld = docToMarkdown(old, META);
  assert(mdOld.includes("**Trigger**\n\nThe last invoice is paid.\n") && mdOld.includes("**Timing**\n\nWithin 2 business days of the last invoice. Rule: Firm policy 4\n") && mdOld.includes("**Related links**\n\n- Matter checklist\n") && !mdOld.includes("Used with this")
    && !mdOld.includes("2027-01-31") && !mdOld.includes("Check these rules again"), mdOld);
  const oldCopy = freelancerCopy(old, [1, 2]);
  assertEquals([oldCopy.steps.length, oldCopy.timing, oldCopy.time_rules.length], [2, "Within 2 business days of the last invoice.", 1]);
});

// ---------- Through the api and the database ----------
const LAWFECTA = "sk-lawfecta" + "P".repeat(40); // rules-ok: a made-up test key
const WORKER = "test-worker-secret-0123456789abcdef0123";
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
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `handoff${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
const sopDraft = (title: string) => ({ document: { type: "sop", title, lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal", "Bookkeeper"], purpose: "Close a matter the same way every time.", scope: "Every matter.",
  trigger: "The work on the matter is finished.", before_you_start: ["Access to Clio"], timing: "Within 1 business day.", quality_check: ["The ledger shows a zero balance"], done_when: "The file is archived.", saved_in: "Clio",
  related_links: [{ label: "Matter checklist", url: "" }], decisions: [{ if: "something is unusual", then: "Send it to the attorney.", attorney_decides: true, escalate_to: "Attorney" }],
  steps: STEPS.map((text, i) => ({ text, role: WHO[i], raci: { [WHO[i]]: "R,A" }, attorney_decides: i === 2, menu_path: "Clio > Matters" })) }, questions: [], notices: [] });
const get = async (who: M, id: string) => (await call("GET", "/playbooks/get?id=" + id, who.token)).body;
async function save(who: M, id: string, change: (b: any) => void) {
  const cur = await get(who, id);
  const body = JSON.parse(JSON.stringify(cur.body));
  change(body);
  const r = (await call("POST", "/playbooks/save", who.token, { id, base_version: cur.playbook.version, body, note: "" })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
}
const firmBody = (owner: M) => ({ size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] },
  roles: [{ name: "Attorney", kind: "attorney", person_id: owner.id }, { name: "Paralegal", kind: "staff" }, { name: "Bookkeeper", kind: "staff" }] });
// A document that is approved, written straight to the tables (the rule under test is the hand-off, not how it got approved)
async function approvedDoc(o: string, by: M, type: string, title: string, body: Record<string, unknown>, rid: string): Promise<string> {
  const id = (await one(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, owner_role, last_reviewed_at)
    values ($1, $2, 'approved', 1, 1, 100, $3, $4, $5, 'Paralegal', (now() at time zone dela_tz())::date) returning id`, [o, title, rid, by.id, type])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [id, body, by.id]);
  return id;
}
// The person the firm picked beside roles in the document (the attorney who posts a gig is shown as its client, as before)
const NAMES = ["Maria Lopez"];
const noNames = (v: unknown, what: string) => { const t = JSON.stringify(v); for (const n of [...NAMES, mate.id]) assert(!t.includes(n), what + " names " + n + ": " + t.slice(Math.max(0, t.indexOf(n) - 120), t.indexOf(n) + 80)); };
const kindsOf = (list: any[]) => list.map((l) => [l.kind, l.title, l.open, l.shared, !!l.doc, l.url]);
const SENT = ["After step 5, within 30 days: Send the ledger report to the attorney.", "After the respondent is served, within 30 days: File the response.", "After the trigger, the same day: Open the closing checklist."];
const docXml = (b64: string) => strFromU8(unzipSync(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))["word/document.xml"]);

let att: M, mate: M, fl: M, hired: M, outsider: M;
let org = "", A = "", B = "", PB = "", POLICY = "", OLD_ID = "", GIG = "", OLD_GIG = "", AG = "";
let ids: string[] = [];
let settingBefore = "", switchesBefore: Array<{ key: string; state: string }> = [];

Deno.test("setup", async () => {
  switchesBefore = (await pool.query("select key, state from feature_switches")).rows;
  settingBefore = (await one("select value::text v from settings where key = 'documents.time_rules.recheck_months'")).v;
  await pool.query("update feature_switches set state = 'everyone' where key in ('document_standard', 'playbook_library', 'flex_gigs', 'engagements', 'ai_generation', 'profiles', 'library_areas', 'document_editor_v2', 'handoff_kit', 'gig_categories', 'editor_workspace', 'engagement_export')");
  await pool.query("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
  att = await member(1, "att_business", "Ada Owner"); mate = await member(2, "att_free", "Maria Lopez");
  fl = await member(3, "fl_plus", "Fran Free"); hired = await member(4, "fl_plus", "Hank Hired"); outsider = await member(5, "fl_plus", "Olga Outside");
  await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Handoff Legal\",\"practice_areas\":[\"Family law\"]}', '{}', 100)", [att.id]);
  await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [att.id, "P" + att.bd]);
  await pool.query("select dela_profile_refresh($1, 'attorney')", [att.id]);
  for (const f of [fl, hired, outsider]) {
    await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"F\"}', '{}', 100, now())", [f.id]);
    await pool.query("select dela_profile_refresh($1, 'freelancer')", [f.id]);
  }
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member') on conflict do nothing", [org, mate.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $3)", [org, mate.id, att.id]);
  assertEquals((await call("POST", "/documents/firm", att.token, firmBody(att))).body.ok, true);
  draftAnswer = sopDraft("Close a matter");
  const d = (await call("POST", "/documents/draft", att.token, { org_id: org, type: "sop", request_id: "h1", answers: { name: "Close a matter", trigger: "The work is finished", done: "Archived", roles: ["Attorney", "Paralegal", "Bookkeeper"], systems: ["Clio"], timing: "1 day", attorney_steps: "Approve the letter", problems: "none" } })).body;
  assertEquals(d.ok, true, JSON.stringify(d));
  A = d.id;
  // The documents A points at: an SOP (cannot be attached to a gig), a Playbook (attached) and a Policy (not attached)
  B = await approvedDoc(org, att, "sop", "Bill a matter", { schema: 2, type: "sop", title: "Bill a matter", purpose: "Send the final invoice.", steps: [{ text: "Send the final invoice.", role: "Paralegal" }] }, "hb");
  await pool.query("update playbooks set doc_id = 'BIL-77' where id = $1", [B]); // its ID, as a trigger of another document names it inside the firm
  PB = await approvedDoc(org, att, "playbook", "Client letters playbook", { schema: 2, type: "playbook", title: "Client letters playbook", preferred: "Write in plain words.", hard_limits: ["Never promise a result."] }, "hp");
  POLICY = await approvedDoc(org, att, "policy", "Confidentiality policy", { schema: 2, type: "policy", title: "Confidentiality policy", purpose: "Keep client matters private.", rules_must: ["Lock your screen."] }, "hc");
  OLD_ID = await approvedDoc(org, att, "sop", "Old closing steps", OLD(), "ho");
  await pool.query("update playbooks set area_key = (select key from library_area_catalog where default_enabled order by sort limit 1) where org_id = $1", [org]);
  await save(att, A, (b) => {
    b.steps.forEach((st: any, i: number) => { st.role = WHO[i]; st.attorney_decides = i === 2; });
    b.steps[4].person = mate.id; b.owner_role = "Paralegal"; b.owner_person = mate.id; b.quality_reviewer_role = "Attorney"; b.quality_reviewer_person = mate.id;
    b.time_rules = RULES(b.steps[4].id, b.steps[0].id, mate.id); b.time_rules_recheck_months = 6;
    b.triggers = [...b.triggers, { id: "gdoc", kind: "document", doc: B, step: "" }];
    b.related_links = [{ label: "Bill a matter", url: "", kind: "before", doc: B }, { label: "Client letters playbook", url: "", kind: "next", doc: PB }, { label: "Confidentiality policy", url: "", kind: "with", doc: POLICY },
      { label: "Court forms page", url: "https://example.org/forms", kind: "with" }];
  });
  const cur = await get(att, A);
  assertEquals(cur.check.blocking, 0, JSON.stringify(cur.check.items.filter((i: any) => i.status === "blocking")));
  assertEquals([cur.body.time_rules.length, cur.body.time_rules[0].who_person, cur.body.time_rules_recheck_months, cur.body.owner_person, cur.body.related_links.map((l: any) => l.doc ?? ""), cur.body.triggers.length],
    [4, mate.id, 6, mate.id, [B, PB, POLICY, ""], 2], "inside the firm the document holds the people, the rules, the links and the triggers");
  assertEquals((await call("POST", "/playbooks/status", att.token, { id: A, action: "approve" })).body.ok, true);
  ids = (await get(att, A)).body.steps.map((st: any) => st.id);
  // The gig hands over steps 5 and 6; the Playbook is attached under "Reference documents"
  const g = (await call("POST", "/gigs/draft", att.token, { playbook_id: A, request_id: "hg1", step_ids: [ids[4], ids[5]], use_ai: false, budget_min: 300, budget_max: 600 })).body;
  assertEquals(g.ok, true, JSON.stringify(g));
  GIG = g.id;
  assertEquals((await call("POST", "/gigs/reference", att.token, { gig_id: GIG, doc: PB })).body.ok, true);
  assertEquals((await call("POST", "/gigs/reference", att.token, { gig_id: GIG, doc: B })).body.reason, "reference_policies_and_playbooks", "the sharing rule is unchanged: an SOP cannot be attached");
});

Deno.test("the attorney's hand-off: the draft and its preview show the rules of the chosen steps and every related document, saying what is shared", async () => {
  const mine = (await call("GET", "/gigs/get?id=" + GIG, att.token)).body;
  assertEquals([mine.ok, mine.gig_part.nos], [true, [5, 6]]);
  const p = mine.preview;
  assertEquals(p.time_rules.map((r: any) => r.sentence), SENT, "the rule that counts from step 1, which the firm keeps, is not in the hand-off");
  assertEquals(p.time_rules.map((r: any) => [r.hard, r.who, r.source.name, r.source.link]), [[true, "Bookkeeper", "Trust rule 1.15", "https://example.org/rule"], [true, "", "Cal. Fam. Code 2020", ""], [false, "Paralegal", "", ""]]);
  assertEquals(p.timing, "After step 5, within 30 days: Send the ledger report to the attorney. (Hard deadline, Bookkeeper)\nAfter the respondent is served, within 30 days: File the response. (Hard deadline)\nAfter the trigger, the same day: Open the closing checklist. (Paralegal)",
    "the older Timing words say the same, for a browser from before this step");
  assertEquals(p.trigger, "The work on the matter is finished; or another document of the firm is finished.", "what \"the trigger\" is, without naming another document");
  assertEquals(kindsOf(p.related), [["before", "Bill a matter", false, false, true, ""], ["next", "Client letters playbook", true, true, true, ""], ["with", "Confidentiality policy", false, false, true, ""], ["with", "Court forms page", false, null, false, "https://example.org/forms"]],
    "the attorney sees every related document and whether it is shared with this gig");
  assert(!NO_DATE.test(JSON.stringify(p)), "never a calendar date");
  // Nobody's name or id in the draft (the attorney's own read also carries the firm's document as the firm keeps it)
  for (const k of Object.keys(mine).filter((k) => k !== "playbook")) noNames(mine[k], "the gig's " + k);
  assert(!JSON.stringify(mine.gig.public).includes("Bill a matter") && !JSON.stringify(mine.gig.public).includes("Client letters playbook"), "the public description names no related document");
  assert(!String(mine.gig.public.timing ?? "").includes("Tell the client"), "the description's timing has no rule of a step the firm keeps");
});

Deno.test("an invited freelancer's read-only copy: the rules as sentences with their marks, and only the related document the firm shared", async () => {
  await pool.query("insert into gig_invitations (gig_id, freelancer_id, invited_by) values ($1, $2, $3)", [GIG, fl.id, att.id]);
  await pool.query("update gigs set status = 'open', opened_at = now(), closes_at = now() + interval '14 days' where id = $1", [GIG]);
  const seen = (await call("GET", "/gigs/get?id=" + GIG, fl.token)).body;
  assertEquals([seen.ok, seen.access, seen.playbook.steps.map((st: any) => st.no)], [true, "invited", [5, 6]]);
  assertEquals(seen.playbook.time_rules.map((r: any) => r.sentence), SENT);
  assertEquals(seen.playbook.time_rules.map((r: any) => [r.hard, r.source.name]), [[true, "Trust rule 1.15"], [true, "Cal. Fam. Code 2020"], [false, ""]], "\"Hard deadline\" and \"Where this comes from\"");
  assertEquals(kindsOf(seen.playbook.related), [["next", "Client letters playbook", true, true, true, ""], ["with", "Court forms page", false, null, false, "https://example.org/forms"]],
    "the Playbook the firm attached can be opened; the SOP and the Policy that were not shared are left out");
  assertEquals([seen.playbook.related[0].doc, seen.references.map((r: any) => r.id)], [PB, [PB]], "and it opens as the gig's reference document");
  const all = JSON.stringify(seen);
  assert(!all.includes("Bill a matter") && !all.includes("Confidentiality policy") && !all.includes(B) && !all.includes(POLICY), "a document that is not shared is not named, not even by its id");
  assert(!all.includes("Tell the client the matter is closing"), "nor the rule of a step the firm keeps");
  noNames(seen, "the freelancer's copy");
  assert(!NO_DATE.test(JSON.stringify(seen.playbook)), "never a calendar date");
  assert(!("time_rules_recheck_months" in seen.playbook) && !all.includes("recheck"), "the firm's reminder is not part of the copy");
});

Deno.test("a link never grants access: the freelancer cannot open a related document through the Library, hired or not", async () => {
  for (const who of [fl, outsider]) {
    for (const id of [B, PB, POLICY, A]) {
      const r = await call("GET", "/playbooks/get?id=" + id, who.token);
      assert(r.body.ok !== true && !JSON.stringify(r.body).includes("Send the final invoice") && !JSON.stringify(r.body).includes("Lock your screen"), "not through the document read: " + JSON.stringify(r.body).slice(0, 200));
      const st = await call("GET", "/documents/steps?id=" + id, who.token);
      assert(st.body.ok !== true, "not through the steps list: " + JSON.stringify(st.body).slice(0, 200));
    }
    const pick = await call("GET", "/documents/picker?org=" + org + "&q=", who.token);
    assert(pick.body.ok !== true || (pick.body.documents ?? []).length === 0, "and the firm's Library is not listed to them");
  }
  const none = (await call("GET", "/gigs/get?id=" + GIG, outsider.token)).body;
  assert(!none.playbook && !JSON.stringify(none).includes("Client letters playbook") && !JSON.stringify(none).includes("ledger report to the attorney"), "a freelancer with no part in the gig gets no copy: " + JSON.stringify(none).slice(0, 200));
  // Taking the reference off takes the open away, at once
  assertEquals((await call("POST", "/gigs/reference", att.token, { gig_id: GIG, doc: PB, on: false })).body.ok, true);
  let seen = (await call("GET", "/gigs/get?id=" + GIG, fl.token)).body;
  assertEquals([kindsOf(seen.playbook.related), seen.references], [[["with", "Court forms page", false, null, false, "https://example.org/forms"]], []]);
  assert(!JSON.stringify(seen).includes("Client letters playbook"));
  assertEquals((await call("POST", "/gigs/reference", att.token, { gig_id: GIG, doc: PB })).body.ok, true);
  seen = (await call("GET", "/gigs/get?id=" + GIG, fl.token)).body;
  assertEquals(seen.playbook.related[0].open, true);
});

Deno.test("a hired freelancer: a related document that is not shared shows its title only, and their Word copy holds the rules of their steps", async () => {
  const pr = (await one("insert into proposals (gig_id, freelancer_id, status, price_cents, sent_at) values ($1, $2, 'selected', 50000, now()) returning id", [GIG, hired.id])).id;
  AG = (await one("insert into agreements (gig_id, proposal_id, attorney_org, attorney_person, freelancer_person, total_cents, status) values ($1, $2, $3, $4, $5, 50000, 'active') returning id", [GIG, pr, org, att.id, hired.id])).id;
  const seen = (await call("GET", "/gigs/get?id=" + GIG, hired.token)).body;
  assertEquals([seen.ok, seen.access], [true, "hired"]);
  assertEquals(seen.playbook.time_rules.map((r: any) => r.sentence), SENT);
  assertEquals(kindsOf(seen.playbook.related), [["before", "Bill a matter", false, false, false, ""], ["next", "Client letters playbook", true, true, true, ""], ["with", "Confidentiality policy", false, false, false, ""], ["with", "Court forms page", false, null, false, "https://example.org/forms"]],
    "the title only, with no id and no address, for a document that is not shared");
  assert(!JSON.stringify(seen).includes(B) && !JSON.stringify(seen).includes(POLICY) && !JSON.stringify(seen).includes("Send the final invoice") && !JSON.stringify(seen).includes("Lock your screen"), "and nothing of what it says");
  assertEquals((await call("GET", "/playbooks/get?id=" + B, hired.token)).body.ok !== true, true, "being hired does not open it either");
  noNames(seen, "the hired freelancer's copy");
  // The invited freelancer still sees only what is shared
  assertEquals(kindsOf((await call("GET", "/gigs/get?id=" + GIG, fl.token)).body.playbook.related).map((x) => x[1]), ["Client letters playbook", "Court forms page"]);
  // Their Word copy, once a milestone is accepted
  await pool.query("insert into milestones (agreement_id, seq, title, amount_cents, status, from_version) values ($1, 1, 'All', 50000, 'accepted', 1)", [AG]);
  const ex = (await call("GET", "/engagements/export?id=" + AG, hired.token)).body;
  assertEquals(ex.ok, true, JSON.stringify(ex).slice(0, 300));
  const xml = docXml(ex.b64);
  assert(xml.includes("After step 1, within 30 days: Send the ledger report to the attorney. (Hard deadline, Bookkeeper)") && xml.includes("After the respondent is served, within 30 days: File the response.") && xml.includes("Trust rule 1.15"), "the rules of their steps, in words");
  assert(!xml.includes("Tell the client the matter is closing") && !xml.includes("no longer exists") && !xml.includes("Check these rules again") && !xml.includes(STEPS[0]), "not the firm's own rule, steps or reminder");
  assert(xml.includes("Comes before: Bill a matter") && xml.includes("Comes next: Client letters playbook") && xml.includes("Used with this: Court forms page"), "the related documents in words");
  // Fix (AI review of 0.71): the trigger "Bill a matter is completed" names a document the firm did not share. The
  // Word copy says what the gig page says, with no title, no ID and no reference from the trigger.
  const stored = (await one("select v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.approved_version = v.version where p.id = $1", [A])).body;
  const other = normalizeDoc(stored).triggers.find((g) => g.kind === "document")!;
  assertEquals([other.doc, other.title, other.code], [B, "Bill a matter", "BIL-77"], "inside the firm the trigger names the other document");
  assert(xml.includes("The work on the matter is finished.") && xml.includes("Another document of the firm is finished."), "the triggers in plain words: " + xml.slice(xml.indexOf("Trigger"), xml.indexOf("Trigger") + 600));
  for (const no of [triggerSentence(other), "is completed", "Bill a matter (", "BIL-77", B, other.id]) assert(!xml.includes(no), "the Word copy holds \"" + no + "\" from a trigger");
  assertEquals(xml.split("Bill a matter").length - 1, 1, "the title is in the file once, as the related document the gig page also names");
  for (const n of [...NAMES, mate.id]) assert(!xml.includes(n), "the Word copy names " + n);
  assert(!NO_DATE.test(xml.replace(/Exported \d{4}-\d{2}-\d{2}/g, "")), "and no calendar date beyond the day it was exported");
  assertEquals((await call("GET", "/engagements/export?id=" + AG, fl.token)).body.ok !== true, true, "someone who is not on the engagement gets no file");
});

Deno.test("the firm's own exports say the rules, the related documents and the triggers in words, with roles only", async () => {
  const md = (await call("POST", "/playbooks/export", att.token, { id: A, format: "md" })).body;
  assertEquals(md.ok, true, JSON.stringify(md).slice(0, 300));
  const t = String(md.text);
  assert(t.includes("After step 5, within 30 days: Send the ledger report to the attorney. (Hard deadline, Bookkeeper) Rule: Trust rule 1.15 https://example.org/rule") && t.includes("After step 1, within 2 business days: Tell the client the matter is closing. (Paralegal)")
    && t.includes("After the trigger, the same day: Open the closing checklist. (Paralegal)") && t.includes("\nCheck these rules again every 6 months.\n"), t.slice(t.indexOf("**Timing**"), t.indexOf("**Timing**") + 700));
  assert(t.includes("- Comes before: Bill a matter\n- Comes next: Client letters playbook\n- Used with this: Confidentiality policy\n- Used with this: Court forms page (https://example.org/forms)\n"), t.slice(t.indexOf("**Related links**")));
  assert(/\*\*Trigger\*\*\n\n- The work on the matter is finished\.\n- Bill a matter( \([A-Z]{3}-\d+\))? is completed\.\n/.test(t), t.slice(t.indexOf("**Trigger**"), t.indexOf("**Trigger**") + 200));
  for (const n of [...NAMES, mate.id]) assert(!t.includes(n), "the export names " + n);
  for (const f of ["html", "docx"]) {
    const r = (await call("POST", "/playbooks/export", att.token, { id: A, format: f })).body;
    assertEquals(r.ok, true, f);
    const text = f === "docx" ? docXml(r.b64) : String(r.text);
    assert(text.includes("After the respondent is served, within 30 days: File the response. (Hard deadline)") && text.includes("Comes next: Client letters playbook") && text.includes("Check these rules again every 6 months."), f);
    for (const n of [...NAMES, mate.id]) assert(!text.includes(n), "the " + f + " export names " + n);
  }
});

Deno.test("a document made before these fields: the gig, the freelancer's copy and the export work as they did", async () => {
  const g = (await call("POST", "/gigs/draft", att.token, { playbook_id: OLD_ID, request_id: "hg2", use_ai: false, budget_min: 300, budget_max: 600 })).body;
  assertEquals(g.ok, true, JSON.stringify(g));
  OLD_GIG = g.id;
  const mine = (await call("GET", "/gigs/get?id=" + OLD_GIG, att.token)).body;
  assertEquals([mine.preview.time_rules.map((r: any) => [r.sentence, r.hard, r.source.name]), mine.preview.timing, kindsOf(mine.preview.related), "trigger" in mine.preview],
    [[["Within 2 business days of the last invoice.", false, "Firm policy 4"]], "Within 2 business days of the last invoice.", [["with", "Matter checklist", false, null, false, ""]], false]);
  await pool.query("insert into gig_invitations (gig_id, freelancer_id, invited_by) values ($1, $2, $3)", [OLD_GIG, fl.id, att.id]);
  await pool.query("update gigs set status = 'open', opened_at = now(), closes_at = now() + interval '14 days' where id = $1", [OLD_GIG]);
  const seen = (await call("GET", "/gigs/get?id=" + OLD_GIG, fl.token)).body;
  assertEquals([seen.ok, seen.playbook.steps.length, seen.playbook.time_rules.map((r: any) => r.sentence), kindsOf(seen.playbook.related)], [true, 3, ["Within 2 business days of the last invoice."], [["with", "Matter checklist", false, null, false, ""]]]);
  assert(!JSON.stringify(seen.playbook).includes("2027-01-31"), "the older \"verify by\" date is not shown");
  const md = (await call("POST", "/playbooks/export", att.token, { id: OLD_ID, format: "md" })).body;
  assert(md.ok && String(md.text).includes("Within 2 business days of the last invoice. Rule: Firm policy 4") && String(md.text).includes("- Matter checklist\n") && !String(md.text).includes("Check these rules again") && !String(md.text).includes("Used with this"), JSON.stringify(md).slice(0, 400));
});

// ---------- The reminder: "Check this rule again every 6 months" ----------
// One run of the daily reminder as if today were "day": how many new notices this document's owner got (the database
// of a test run can hold other firms' documents, so the function's own count is not used)
const inApp = async () => (await one("select count(*)::int c from notifications where channel = 'in_app' and dedupe_key like $1", ["trrecheck:" + A + ":%"])).c as number;
const tick = async (day: string) => { const before = await inApp(); await pool.query("select dela_time_rule_recheck_daily($1::date)", [day]); return (await inApp()) - before; };
const notes = async () => (await pool.query("select n.person_id, n.channel, n.title, n.body, n.link, n.kind, n.dedupe_key from notifications n where n.dedupe_key like $1 order by n.dedupe_key", ["trrecheck:" + A + ":%"])).rows;
const day = async (expr: string) => (await one(`select (${expr})::date::text d from playbooks where id = $1`, [A])).d as string;

Deno.test("the reminder goes to the document's owner once when it is due, not before, and once per period", async () => {
  const approved = await day("last_reviewed_at");
  assert(/^\d{4}-\d{2}-\d{2}$/.test(approved), "the document was approved today: " + approved);
  assertEquals([await tick(approved), await tick(await day("last_reviewed_at + interval '6 months' - interval '1 day'")), (await notes()).length], [0, 0, 0], "nothing on the approval day, nothing the day before it is due");
  const due = await day("last_reviewed_at + interval '6 months'");
  assertEquals(await tick(due), 1, "due after 6 months, counted from the last approval");
  let n = await notes();
  assertEquals(n.map((x: any) => [x.person_id, x.channel, x.title, x.link, x.kind]), [[mate.id, "email", "Time rules to check again", "/dela?tab=library&pb=" + A, "doc_review"], [mate.id, "in_app", "Time rules to check again", "/dela?tab=library&pb=" + A, "doc_review"]],
    "one notice and one email, to the person picked as the document's owner, with a link to the document");
  assert(n[0].body.includes("Close a matter\" has 4 time rules. Your firm chose to check them again every 6 months") && n[0].body.includes("approve the document again if a rule changed"), n[0].body);
  assertEquals((await one("select count(*)::int c from jobs j join notifications x on x.id::text = j.payload->>'notification_id' where j.kind = 'send_email' and x.dedupe_key like $1", ["trrecheck:" + A + ":%"])).c, 1, "the email goes through the mail queue, once");
  assertEquals((await one("select time_rules_recheck_for::text d from playbooks where id = $1", [A])).d, due);
  // Again the same day, and any day until the next period: nothing more
  assertEquals([await tick(due), await tick(await day("last_reviewed_at + interval '6 months' + interval '40 days'")), await tick(await day("last_reviewed_at + interval '12 months' - interval '1 day'")), (await notes()).length], [0, 0, 0, 2]);
  // The next period, once. Then a long gap: one notice for the period that is current, not one for each that passed
  assertEquals([await tick(await day("last_reviewed_at + interval '12 months'")), await tick(await day("last_reviewed_at + interval '12 months' + interval '3 days'")), (await notes()).length], [1, 0, 4]);
  assertEquals([await tick(await day("last_reviewed_at + interval '31 months'")), (await notes()).length], [1, 6]);
  assertEquals((await one("select time_rules_recheck_for::text d from playbooks where id = $1", [A])).d, await day("last_reviewed_at + interval '30 months'"));
  // The other documents (no choice saved, or made before these fields) never remind anyone
  assertEquals((await one("select count(*)::int c from notifications where dedupe_key like 'trrecheck:%' and dedupe_key not like $1 and person_id = any ($2::uuid[])", ["trrecheck:" + A + ":%", [att.id, mate.id]])).c, 0);
  // Told once even when the same day is worked through twice from a clean slate (the notice's own key)
  await pool.query("update playbooks set time_rules_recheck_for = null where id = $1", [A]);
  assertEquals([await tick(await day("last_reviewed_at + interval '31 months'")), (await notes()).length], [0, 6], "the same period never makes a second notice");
  noNames(n.map((x: any) => [x.title, x.body, x.link]), "the notice");
});

Deno.test("no reminder: a choice that is no longer offered, the switch off, \"No reminder\", no time rules; and the owner falls back to the firm's owner", async () => {
  const due = await day("last_reviewed_at + interval '36 months'");
  const reset = () => pool.query("update playbooks set time_rules_recheck_for = null where id = $1", [A]);
  const count = async () => (await notes()).length;
  const before = await count();
  await reset();
  await pool.query("update settings set value = '[12]' where key = 'documents.time_rules.recheck_months'");
  assertEquals([await tick(due), await count()], [0, before], "6 months is not one of the choices any more");
  await pool.query("update settings set value = $1::jsonb where key = 'documents.time_rules.recheck_months'", [settingBefore]);
  await pool.query("update feature_switches set state = 'off' where key = 'editor_workspace'");
  assertEquals([await tick(due), await count()], [0, before], "behind the editor_workspace switch");
  await pool.query("update feature_switches set state = 'everyone' where key = 'editor_workspace'");
  // "No reminder", and a document with no time rule left: a new approved version says so
  const bodyNow = (await one("select v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.approved_version = v.version where p.id = $1", [A])).body;
  const version = async (change: (b: any) => void) => {
    const b = JSON.parse(JSON.stringify(bodyNow)); change(b);
    const v = (await one("select current_version + 1 v from playbooks where id = $1", [A])).v;
    await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, $2, $3, $4)", [A, v, b, att.id]);
    await pool.query("update playbooks set current_version = $2, approved_version = $2, time_rules_recheck_for = null where id = $1", [A, v]);
  };
  await version((b) => { b.time_rules_recheck_months = null; });
  assertEquals([await tick(due), await count()], [0, before], "\"No reminder\"");
  await version((b) => { b.time_rules = []; b.no_deadlines = true; });
  assertEquals([await tick(due), await count()], [0, before], "no time rule, nothing to check again");
  // The person picked as owner left the firm: the notice goes to the firm's owner
  await version(() => {});
  await pool.query("update org_members set status = 'removed' where org_id = $1 and person_id = $2", [org, mate.id]);
  assertEquals(await tick(due), 1);
  const last = (await notes()).filter((x: any) => x.dedupe_key.includes(":" + due));
  assertEquals(last.map((x: any) => [x.person_id, x.channel]), [[att.id, "email"], [att.id, "in_app"]]);
  await pool.query("update org_members set status = 'active' where org_id = $1 and person_id = $2", [org, mate.id]);
});

// Fix (AI review of 0.71, data and privacy 2, tests 2): the reminder was always filed on the attorney side. An agency's
// Library is on the freelancer side, so its owner got the notice in the wrong workspace, or not at all.
Deno.test("the reminder for an agency's document is a notice on the freelancer side, and a firm's stays on the attorney side", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key in ('agency_team', 'agency_hiring')");
  // An agency owner who has no Attorney workspace at all
  const boss = await member(6, "fl_business", "Bea Agency");
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', $2, '{}', 100, now())", [boss.id, { first_name: "Bea", last_name: "Agency", practice_areas: ["Family law"], firm_name: "Agency Support Group", headline: "Bea" }]);
  const agency = (await call("GET", "/agency", boss.token)).body.agency?.id as string;
  assert(agency && agency !== org, "the agency has its own Library");
  assertEquals([(await one("select dela_is_agency($1) a", [agency])).a, (await one("select dela_side_org($1, 'attorney') o", [boss.id])).o], [true, null]);
  const AD = await approvedDoc(agency, boss, "sop", "Agency closing steps", { ...JSON.parse(JSON.stringify(MODEL())), title: "Agency closing steps", owner_person: undefined, triggers: [{ id: "g1", kind: "event", text: "The work is finished." }], related_links: [] }, "had" + RUN);
  const mine = async (id: string) => (await pool.query("select person_id, side, channel, title, link, body from notifications where dedupe_key like $1 order by channel", ["trrecheck:" + id + ":%"])).rows;
  const due = (await one("select (last_reviewed_at + interval '6 months')::date::text d from playbooks where id = $1", [AD])).d;
  await pool.query("update playbooks set time_rules_recheck_for = null where id = $1", [A]);
  assertEquals((await mine(AD)).length, 0);
  await pool.query("select dela_time_rule_recheck_daily($1::date)", [due]);
  const n = await mine(AD);
  assertEquals(n.map((x: any) => [x.person_id, x.side, x.channel, x.title, x.link]), [[boss.id, "freelancer", "email", "Time rules to check again", "/dela?tab=library&pb=" + AD], [boss.id, "freelancer", "in_app", "Time rules to check again", "/dela?tab=library&pb=" + AD]],
    "the agency owner is told on the freelancer side, with the link to the agency's document");
  assert(n[0].body.includes("Agency closing steps\" has 4 time rules. Your agency chose to check them again every 6 months") && !n[0].body.includes("Your firm"), n[0].body);
  assertEquals((await one("select count(*)::int c from notifications where person_id = $1 and side = 'attorney'", [boss.id])).c, 0, "nothing is filed in an Attorney workspace the owner does not have");
  // The link opens the document on that side, and not from the other side
  const list = (await call("GET", "/notifications", boss.token)).body;
  assert(JSON.stringify(list).includes("/dela?tab=library&pb=" + AD), "the notice is in the agency owner's own list: " + JSON.stringify(list).slice(0, 300));
  assertEquals((await call("GET", "/playbooks/get?id=" + AD, boss.token)).body.ok, true, "and its link opens the document there");
  // The firm's document, the same day: on the attorney side as before, in the firm's words
  const firm = (await pool.query("select distinct side, person_id from notifications where dedupe_key like $1", ["trrecheck:" + A + ":" + due + "%"])).rows;
  assertEquals(firm, [{ side: "attorney", person_id: mate.id }]);
  assert((await one("select body from notifications where dedupe_key like $1 limit 1", ["trrecheck:" + A + ":" + due + "%"])).body.includes("Your firm chose"));
  // Once per period there too
  await pool.query("select dela_time_rule_recheck_daily($1::date)", [due]);
  assertEquals((await mine(AD)).length, 2);
});

Deno.test("the daily document job runs the reminder", async () => {
  await pool.query(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$`);
  // Approved six months ago today, and not told yet
  await pool.query("update playbooks set last_reviewed_at = ((now() at time zone dela_tz())::date - interval '6 months')::date, time_rules_recheck_for = null where id = $1", [A]);
  const today = (await one("select (((now() at time zone dela_tz())::date - interval '6 months')::date + interval '6 months')::date::text d")).d;
  // Only the daily job is due now; what else waits in the queue stays there (the mail adapter of a test only logs,
  // and every address here ends in test.invalid)
  // Every test file of a run shares one database (AI review of 0.71, tests 6): the jobs moved out of the way here get
  // their own times back as soon as the worker has run, so a later file finds the queue as an earlier one left it.
  const moved = (await pool.query("update jobs j set run_at = now() + interval '1 day' from (select id, run_at from jobs where status in ('queued', 'delayed') and kind <> 'playbooks_daily' for update) o where j.id = o.id returning j.id, o.run_at as was")).rows as Array<{ id: string; was: Date }>;
  await pool.query("select dela_job_enqueue('playbooks_daily', '{}', now() - interval '1 minute', $1)", ["playbooks_daily:handoff-" + RUN]);
  await pool.query("update jobs set run_at = now() - interval '1 minute' where kind = 'playbooks_daily' and status in ('queued', 'delayed')");
  let w: Response;
  try { w = await handle(new Request("http://localhost/functions/v1/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }), deps); }
  finally { for (const j of moved) await pool.query("update jobs set run_at = $2 where id = $1 and status in ('queued', 'delayed')", [j.id, j.was]); }
  assertEquals(w.status, 200);
  const late = (await one("select count(*)::int c from jobs where id = any($1::uuid[]) and status in ('queued', 'delayed') and run_at > now() + interval '23 hours' and not (run_at = any($2::timestamptz[]))", [moved.map((j) => j.id), moved.map((j) => j.was)])).c;
  assertEquals(late, 0, "no waiting job of another test is left a day late");
  const made = (await notes()).filter((x: any) => x.dedupe_key.includes(":" + today));
  assertEquals(made.map((x: any) => [x.person_id, x.channel]), [[mate.id, "email"], [mate.id, "in_app"]], "the worker's daily document job told the owner");
});

Deno.test("teardown", async () => {
  await pool.query("update settings set value = $1::jsonb where key = 'documents.time_rules.recheck_months'", [settingBefore]);
  for (const s of switchesBefore) await pool.query("update feature_switches set state = $2 where key = $1 and state is distinct from $2", [s.key, s.state]);
  await pool.end();
});
