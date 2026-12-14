// Plan section P, "Delegate" leads to a Flex Gig: a gig draft for only some steps of an approved document. The chosen
// steps arrive by their own ids (ids win) or by number; what Dela AI is given and the suggested milestones come from
// the chosen steps only; milestones carry titles and no prices; a step the attorney keeps is never handed over on
// this path; a Policy and a draft document are refused; nobody's name leaves the firm. The first test reads the model
// alone; the rest go through the real api and database. Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/gig_delegate_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import type { Storage } from "./lib/files/storage.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { memberBlock } from "../../../tests/lib/bd_ids.ts";
import { gigMilestoneIdeas, gigTimingFor, normalizeDoc, stepDoers } from "./lib/documents/model.ts";

const STEPS = ["Open the matter in Clio.", "Draft the closing letter.", "Approve the closing letter.", "Send the closing letter to the client.", "Reconcile the trust ledger.", "Export the ledger report.", "Archive the file."];
const WHO = ["Paralegal", "Paralegal", "Attorney", "Paralegal", "Bookkeeper", "Bookkeeper", "Paralegal"];
const MODEL = () => normalizeDoc({ schema: 2, type: "sop", title: "Close a matter", lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal", "Bookkeeper"], role_kinds: { Attorney: "attorney", Paralegal: "staff", Bookkeeper: "staff" },
  purpose: "Close a matter the same way every time.", scope: "Every matter.", trigger: "The work is finished.", before_you_start: ["Access to Clio"], quality_check: ["The ledger shows a zero balance", "The letter names the right matter"], done_when: "The file is archived.",
  steps: STEPS.map((text, i) => ({ id: "st" + (i + 1), text, role: i === 5 ? "" : WHO[i], raci: { [WHO[i]]: "R,A" }, attorney_decides: i === 2, handoff: i === 1 ? "The draft letter goes to the attorney" : "" })),
  time_rules: [{ id: "t1", after: { kind: "step", text: "", step: "st5" }, amount: 30, unit: "days", do: "Send the ledger report to the attorney.", who: "Bookkeeper", who_person: "11111111-1111-4111-8111-111111111111", hard: true, source: { name: "Trust rule", link: "" } },
    { id: "t2", after: { kind: "step", text: "", step: "st1" }, amount: 1, unit: "business_days", do: "Tell the client.", who: "Paralegal", hard: false, source: { name: "", link: "" } },
    { id: "t3", after: { kind: "step", text: "", step: "st6" }, amount: null, unit: "same_day", do: "Save the report.", who: "", hard: false, source: { name: "", link: "" } }] });

Deno.test("suggested milestones: one per run of chosen steps with the same role, what done looks like, a time rule in words, never a price or a person", () => {
  const b = MODEL();
  assertEquals(stepDoers(b.steps[5]), ["Bookkeeper"], "a step with no role of its own takes the role marked R");
  const m = gigMilestoneIdeas(b, [6, 2, 5, 4, 4, 99], 8);
  assertEquals(m.map((x) => [x.nos, x.role]), [[[2], "Paralegal"], [[4], "Paralegal"], [[5, 6], "Bookkeeper"]], "steps that do not follow each other are separate milestones, and steps 5 and 6 are one");
  assertEquals(m.map((x) => x.title), ["Step 2: Draft the closing letter.", "Step 4: Send the closing letter to the client.", "Steps 5 to 6: Reconcile the trust ledger."]);
  assertEquals(m[0].done, "Handed on: The draft letter goes to the attorney.", "what the step hands on is what done looks like");
  assertEquals(m[1].done, "Step 4 is finished: Send the closing letter to the client.");
  assertEquals(m[2].done, "Step 6 is finished: Export the ledger report. Quality check: The ledger shows a zero balance; The letter names the right matter.", "the quality check goes on the last milestone; \"Done when\" only when the document's last step is handed over");
  assertEquals(m[2].due, ["Due 30 days after step 5: Send the ledger report to the attorney (hard deadline)", "Due the same day as step 6: Save the report"], "a time rule that counts from a chosen step, in words");
  assertEquals(m[0].due.concat(m[1].due), [], "a rule that counts from a step the firm keeps is not shown");
  const all = gigMilestoneIdeas(b, [1, 2, 3, 4, 5, 6, 7], 8);
  assert(all.at(-1)!.done.includes("Done when: The file is archived."), "the whole document ends with \"Done when\"");
  assertEquals(all.map((x) => x.nos), [[1, 2], [3], [4], [5, 6], [7]]);
  const capped = gigMilestoneIdeas(b, [1, 2, 3, 4, 5, 6, 7], 3);
  assertEquals([capped.length, capped.map((x) => x.nos), capped[2].title.startsWith("Steps 4 to 7: ")], [3, [[1, 2], [3], [4, 5, 6, 7]], true], "more groups than a gig holds milestones: the last ones are joined");
  const text = JSON.stringify([m, all, capped]);
  assert(!/\$|cents|amount|price|share|percent|%|\d{4}-\d{2}-\d{2}/i.test(text) && !text.includes("11111111-1111-4111-8111-111111111111"), "no price, no share, no date and no person: " + text.slice(0, 300));
  assertEquals(gigTimingFor(b, [5, 6]), "After step 5, within 30 days: Send the ledger report to the attorney. (Hard deadline, Bookkeeper)\nThe same day: Save the report.".replace("The same day", "After step 6, the same day"),
    "the timing of a part leaves out a rule that counts from a step the firm keeps");
  const wf = gigMilestoneIdeas(normalizeDoc({ schema: 2, type: "workflow", title: "Intake", roles: ["Paralegal"], steps: [{ stage: "Screen", text: "Screen the lead.", role: "Paralegal" }, { stage: "Sign", text: "Send the letter.", role: "Paralegal" }] }), [1, 2], 8);
  assertEquals([wf[0].title, wf[0].done], ["Stages 1 to 2: Screen", "Stage 2 is finished: Sign: Send the letter."], "a workflow speaks of stages");
});

// ---------- Through the api and the database ----------
const LAWFECTA = "sk-lawfecta" + "P".repeat(40); // rules-ok: a made-up test key
const gigPrompts: string[] = [];
let draftAnswer: Record<string, unknown> = {};
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
    let out: unknown = {};
    if (system.includes("document assistant inside Lawfecta, writing one")) out = draftAnswer;
    else if (system.includes("public version of a Flex Gig")) {
      gigPrompts.push(user);
      // The stand-in writes its description from the steps it was given, so a step it was not given cannot show up
      const steps = user.split("\n").filter((l) => /^\d+\. /.test(l)).map((l) => l.replace(/^\d+\. /, "").replace(/ \((who|tool|about)[^)]*\)/g, ""));
      out = { title: "Part of closing a matter", task: "You will: " + steps.join(" "), outcome: "The chosen steps are finished.", steps, tools: ["Clio"], timing: "", state: "", practice_area: "", skills: [] };
    } else if (body.response_format && system.includes("legal operations tool")) out = { client_info: false, kinds: [] };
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
const BD = await memberBlock(); // this file's own website member numbers (tests/lib/bd_ids.ts)
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `deleg${bd}@test.invalid`])).id;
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
async function draft(who: M, o: string, title: string, rid: string): Promise<string> {
  draftAnswer = sopDraft(title);
  const r = (await call("POST", "/documents/draft", who.token, { org_id: o, type: "sop", request_id: rid, answers: { name: title, trigger: "The work is finished", done: "Archived", roles: ["Attorney", "Paralegal", "Bookkeeper"], systems: ["Clio"], timing: "1 day", attorney_steps: "Approve the letter", problems: "none" } })).body;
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
}
const firmBody = (owner: M) => ({ size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Clio"] },
  roles: [{ name: "Attorney", kind: "attorney", person_id: owner.id }, { name: "Paralegal", kind: "staff" }, { name: "Bookkeeper", kind: "staff" }] });
const gigDraft = (who: M, body: Record<string, unknown>) => call("POST", "/gigs/draft", who.token, { budget_min: 300, budget_max: 600, ...body }).then((r) => r.body);

let att: M, mate: M, other: M, fl: M;
let org = "", org2 = "", A = "", DRAFT = "", POLICY = "";
let ids: string[] = [];
const pick = (...nos: number[]) => nos.map((n) => ids[n - 1]);

Deno.test("setup", async () => {
  await pool.query("update feature_switches set state = 'everyone' where key in ('document_standard', 'playbook_library', 'flex_gigs', 'engagements', 'ai_generation', 'profiles', 'library_areas', 'document_editor_v2', 'handoff_kit', 'gig_categories')");
  await pool.query("update settings set value = 'false' where key = 'verify.freelancer_linkedin'");
  att = await member(1, "att_business", "Ada Owner"); mate = await member(2, "att_free", "Maria Lopez"); other = await member(3, "att_pro", "Otto Other"); fl = await member(4, "fl_plus", "Fran Free");
  for (const m of [att, other]) {
    await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Delegate Legal\",\"practice_areas\":[\"Family law\"]}', '{}', 100)", [m.id]);
    await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [m.id, "P" + m.bd]);
    await pool.query("select dela_profile_refresh($1, 'attorney')", [m.id]);
  }
  await pool.query("insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ($1, 'freelancer', '{\"first_name\":\"Fran\"}', '{}', 100, now())", [fl.id]);
  await pool.query("select dela_profile_refresh($1, 'freelancer')", [fl.id]);
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  org2 = (await one("select dela_side_org($1, 'attorney') o", [other.id])).o;
  await pool.query("insert into org_members (org_id, person_id, member_role) values ($1, $2, 'member') on conflict do nothing", [org, mate.id]);
  await pool.query("insert into library_roles (org_id, person_id, role, added_by) values ($1, $2, 'editor', $3)", [org, mate.id, att.id]);
  assertEquals((await call("POST", "/documents/firm", att.token, firmBody(att))).body.ok, true);
  assertEquals((await call("POST", "/documents/firm", other.token, firmBody(other))).body.ok, true);
  // The website's categories: the Bookkeeper role is picked from one, and the document has its own
  await pool.query(`insert into bd_categories (key, kind, bd_id, top_key, parent_key, name, slug, sort, active) values
    ('p970', 'top', 970, 'p970', null, 'Bookkeeping', 'bookkeeping-p', 1, true), ('s9701', 'sub', 9701, 'p970', null, 'Trust accounting', 'trust-accounting-p', 1, true), ('s9702', 'sub', 9702, 'p970', null, 'Closing files', 'closing-files-p', 2, true)
    on conflict (key) do nothing`);
  A = await draft(att, org, "Close a matter", "a1");
  DRAFT = await draft(att, org, "Open a matter", "d1");
  await pool.query("update playbooks set area_key = (select key from library_area_catalog where default_enabled order by sort limit 1) where org_id = any ($1::uuid[])", [[org, org2]]);
  await save(att, A, (b) => {
    b.steps.forEach((st: any, i: number) => { st.role = WHO[i]; st.attorney_decides = i === 2; });
    b.steps[4].person = mate.id; b.quality_reviewer_role = "Attorney"; b.quality_reviewer_person = mate.id;
    b.role_categories = { Bookkeeper: { top: "p970", sub: "s9701" } };
    b.time_rules = [{ id: "t1", after: { kind: "step", text: "", step: b.steps[4].id }, amount: 30, unit: "days", do: "Send the ledger report to the attorney.", who: "Bookkeeper", who_person: mate.id, hard: false, source: { name: "", link: "" } },
      { id: "t2", after: { kind: "step", text: "", step: b.steps[0].id }, amount: 2, unit: "business_days", do: "Tell the client the matter is closing.", who: "Paralegal", hard: false, source: { name: "", link: "" } }];
  });
  const cur = await get(att, A);
  assertEquals(cur.check.blocking, 0, JSON.stringify(cur.check.items.filter((i: any) => i.status === "blocking")));
  assertEquals([cur.body.steps[4].person, cur.body.time_rules.length], [mate.id, 2], "the person and the time rules are on the document");
  assertEquals((await call("POST", "/playbooks/status", att.token, { id: A, action: "approve" })).body.ok, true);
  await pool.query("update playbooks set categories = '{s9702}' where id = $1", [A]);
  ids = (await get(att, A)).body.steps.map((st: any) => st.id);
  assertEquals([ids.length, new Set(ids).size], [7, 7]);
  // A Policy that is approved (written straight to the tables: the rule under test is the type, not how it got approved)
  POLICY = (await one(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type) values ($1, 'Confidentiality policy', 'approved', 1, 1, 100, 'pol1', $2, 'policy') returning id`, [org, att.id])).id;
  await pool.query("insert into playbook_versions (playbook_id, version, body, created_by) values ($1, 1, $2, $3)", [POLICY, { schema: 2, type: "policy", title: "Confidentiality policy", purpose: "Keep client matters private.", rules_must: ["Lock your screen."] }, att.id]);
});

Deno.test("the picker's steps carry each step's own id and the roles that do it", async () => {
  const r = (await call("GET", "/gigs/doc-steps?playbook=" + A, att.token)).body;
  assertEquals([r.ok, r.on, r.steps.map((x: any) => x.id), r.steps.map((x: any) => x.doers[0]), r.steps.map((x: any) => x.attorney_decides)], [true, true, ids, WHO, [false, false, true, false, false, false, false]]);
  assert(!JSON.stringify(r).includes(mate.id) && !JSON.stringify(r).includes("Maria Lopez"), "no person in the list");
});

Deno.test("a draft for part of a document, by step ids: Dela AI is given the chosen steps only, and the milestones come from them", async () => {
  const before = gigPrompts.length;
  const g = await gigDraft(att, { playbook_id: A, request_id: "p1", step_ids: pick(2, 4, 5, 6), suggest_milestones: true });
  assertEquals([g.ok, g.source], [true, "ai"], JSON.stringify(g));
  assertEquals(gigPrompts.length, before + 1);
  const sent = gigPrompts.at(-1)!;
  for (const n of [2, 4, 5, 6]) assert(sent.includes(STEPS[n - 1]), "the prompt has step " + n);
  for (const n of [1, 3, 7]) assert(!sent.includes(STEPS[n - 1]), "the prompt does not have step " + n + ", which the firm keeps: " + sent);
  assert(sent.includes("hands over only steps 2, 4, 5, 6 of the document's 7 steps") && sent.includes("Describe only this part of the work"), "and it says the gig is a part: " + sent.slice(-300));
  assert(sent.includes("Deadlines: After step 5, within 30 days: Send the ledger report to the attorney.") && !sent.includes("Tell the client the matter is closing"), "only the time rule that counts from a chosen step: " + sent);
  assert(!sent.includes("The file is archived"), "\"Done when\" of the whole document is not the outcome of a part: " + sent);
  assert(!sent.includes(mate.id) && !sent.includes("Maria Lopez") && !sent.includes(att.id), "and no person");
  // The suggested milestones: one per run of chosen steps with the same role
  assertEquals(g.milestone_ideas.map((m: any) => [m.nos, m.role]), [[[2], "Paralegal"], [[4], "Paralegal"], [[5, 6], "Bookkeeper"]]);
  assertEquals(g.milestone_ideas[2].due, ["Due 30 days after step 5: Send the ledger report to the attorney"]);
  assert(g.milestone_ideas[2].done.startsWith("Step 6 is finished: Export the ledger report.") && g.milestone_ideas[2].done.includes("Quality check: The ledger shows a zero balance."), g.milestone_ideas[2].done);
  const mine = (await call("GET", "/gigs/get?id=" + g.id, att.token)).body;
  assertEquals(mine.gig.milestones, g.milestone_ideas.map((m: any) => ({ due: "", title: m.title, share_pct: null })), "the gig keeps the titles only: no price share and no date");
  assertEquals([mine.gig_part.nos, mine.gig_part.whole, mine.milestone_ideas], [[2, 4, 5, 6], false, g.milestone_ideas], "the chosen steps are kept, and the draft page reads the same suggestions");
  assertEquals(mine.gig.public.steps, [2, 4, 5, 6].map((n) => STEPS[n - 1]), "the description names only the chosen steps");
  assert(mine.gig.public.task.includes(STEPS[1]) && !mine.gig.public.task.includes(STEPS[0]) && !mine.gig.public.task.includes(STEPS[6]));
  assertEquals(mine.gig.public.categories, ["s9701"], "the category comes from the role that does the chosen steps");
  // (the attorney's own read also carries the firm's document as the firm keeps it; everything of the draft itself is checked)
  const leaks = Object.keys(mine).filter((k) => k !== "playbook" && (JSON.stringify(mine[k]).includes(mate.id) || JSON.stringify(mine[k]).includes("Maria Lopez")));
  assert(!JSON.stringify(g).includes(mate.id) && !JSON.stringify(g).includes("Maria Lopez") && !leaks.length, "nobody's name or id is in the draft: " + leaks.join(", "));
  assert(!/share_pct":\s*\d|amount_cents|price_cents/.test(JSON.stringify([g.milestone_ideas, mine.gig.milestones])) && !JSON.stringify(g.milestone_ideas).includes("$"), "milestones carry no prices");
  // The freelancer never gets the suggestions, and their copy of the document is the chosen steps
  await pool.query("insert into gig_invitations (gig_id, freelancer_id, invited_by) values ($1, $2, $3)", [g.id, fl.id, att.id]);
  await pool.query("update gigs set status = 'open', opened_at = now(), closes_at = now() + interval '14 days' where id = $1", [g.id]);
  const seen = (await call("GET", "/gigs/get?id=" + g.id, fl.token)).body;
  assertEquals([seen.ok, seen.playbook.steps.map((st: any) => st.no), "gig_part" in seen], [true, [2, 4, 5, 6], false]);
  assert(!JSON.stringify(seen).includes("milestone_ideas") && !JSON.stringify(seen).includes(mate.id) && !JSON.stringify(seen).includes("Maria Lopez"));
  assert(!("milestone_ideas" in (await call("GET", "/gigs/get?id=" + g.id, att.token)).body), "once the gig is posted the suggestions are no longer sent");
});

Deno.test("ids win over numbers, numbers keep working for an older browser, and without the AI the draft is still the chosen steps", async () => {
  let g = await gigDraft(att, { playbook_id: A, request_id: "p2", step_ids: pick(5, 6), steps: [1, 2], use_ai: false, suggest_milestones: true });
  assertEquals([g.ok, g.source], [true, "playbook"], JSON.stringify(g));
  let mine = (await call("GET", "/gigs/get?id=" + g.id, att.token)).body;
  assertEquals([mine.gig_part.nos, mine.gig.public.steps, mine.gig.milestones.map((m: any) => m.title)], [[5, 6], [STEPS[4], STEPS[5]], ["Steps 5 to 6: Reconcile the trust ledger."]], "the ids win");
  // An older browser sends numbers and asks for no milestones: as before this step
  g = await gigDraft(att, { playbook_id: A, request_id: "p3", steps: [1, 2, 3], use_ai: false });
  assertEquals([g.ok, "milestone_ideas" in g, "dropped_steps" in g], [true, false, false], JSON.stringify(g));
  mine = (await call("GET", "/gigs/get?id=" + g.id, att.token)).body;
  assertEquals([mine.gig_part.nos, mine.gig.milestones, mine.gig_part.checkpoints], [[1, 2, 3], [], 1], "numbers work as they did: no milestones, and the attorney's step is a checkpoint");
  assertEquals(mine.gig.public.categories, ["s9702"], "no role of these steps has a category, so the document's own is used");
  // Ids that match nothing fall back to the numbers sent with them; with nothing left, the draft is refused
  g = await gigDraft(att, { playbook_id: A, request_id: "p4", step_ids: ["gone-1"], steps: [7], use_ai: false });
  assertEquals([g.ok, (await call("GET", "/gigs/get?id=" + g.id, att.token)).body.gig_part.nos], [true, [7]]);
  assertEquals((await gigDraft(att, { playbook_id: A, request_id: "p5", step_ids: ["gone-1", "gone-2"], use_ai: false })).reason, "no_steps_chosen");
  assertEquals((await gigDraft(att, { playbook_id: A, request_id: "p6", step_ids: [], use_ai: false })).reason, "no_steps_chosen", "an empty choice is never read as the whole document");
  // The same request twice makes one gig
  const again = await gigDraft(att, { playbook_id: A, request_id: "p2", step_ids: pick(5, 6), use_ai: false, suggest_milestones: true });
  assertEquals([again.ok, again.duplicate, again.id ?? again.gig_id], [true, true, mine.gig.id === again.id ? again.id : (await one("select id from gigs where request_id = 'p2' and org_id = $1", [org])).id]);
  assertEquals((await one("select count(*)::int n from gigs where request_id = 'p2' and org_id = $1", [org])).n, 1);
});

Deno.test("a step the attorney keeps is dropped with a notice, and a choice of only such steps is refused", async () => {
  const before = gigPrompts.length;
  const g = await gigDraft(att, { playbook_id: A, request_id: "k1", step_ids: pick(2, 3, 4), suggest_milestones: true });
  assertEquals([g.ok, g.dropped_steps, g.notice], [true, [3], "Step 3 stays with the attorney and is not part of this gig."], JSON.stringify(g));
  assert(!gigPrompts.at(-1)!.includes(STEPS[2]) && gigPrompts.length === before + 1, "the AI is not given the attorney's step");
  const mine = (await call("GET", "/gigs/get?id=" + g.id, att.token)).body;
  assertEquals([mine.gig_part.nos, mine.gig_part.checkpoints, mine.gig.milestones.length], [[2, 4], 0, 2]);
  const no = await gigDraft(att, { playbook_id: A, request_id: "k2", step_ids: pick(3) });
  assertEquals([no.ok, no.reason, no.dropped_steps], [false, "attorney_steps_only", [3]]);
  assertEquals(gigPrompts.length, before + 1, "and no AI action is spent on a refusal");
});

Deno.test("refused: a Policy, a document that is not approved, another firm, a freelancer, and step ids while the handoff is off", async () => {
  const n = async () => (await one("select count(*)::int n from gigs where org_id = any ($1::uuid[])", [[org, org2]])).n;
  const before = await n(), prompts0 = gigPrompts.length;
  assertEquals((await gigDraft(att, { playbook_id: POLICY, request_id: "r1", suggest_milestones: true })).reason, "type_not_for_gigs");
  assertEquals((await gigDraft(att, { playbook_id: POLICY, request_id: "r2", step_ids: ["x"], steps: [1] })).reason, "type_not_for_gigs");
  assertEquals((await gigDraft(att, { playbook_id: DRAFT, request_id: "r3", suggest_milestones: true })).reason, "playbook_not_approved");
  const outside = await gigDraft(other, { playbook_id: A, request_id: "r4", step_ids: pick(5, 6) });
  assert(outside.ok !== true, "another firm cannot draft a gig from this document: " + JSON.stringify(outside));
  const asFl = await call("POST", "/gigs/draft", fl.token, { playbook_id: A, request_id: "r5", step_ids: pick(5, 6), budget_min: 300 });
  assert(asFl.body.ok !== true, "a freelancer cannot: " + JSON.stringify(asFl.body));
  assertEquals((await call("POST", "/gigs/draft", "nope", { playbook_id: A, request_id: "r6" })).status, 401);
  await pool.query("update feature_switches set state = 'off' where key = 'handoff_kit'");
  assertEquals((await gigDraft(att, { playbook_id: A, request_id: "r7", step_ids: pick(5, 6), use_ai: false })).reason, "feature_off", "a part is never quietly turned into the whole document");
  await pool.query("update feature_switches set state = 'everyone' where key = 'handoff_kit'");
  assertEquals([await n(), gigPrompts.length], [before, prompts0], "nothing was created and no AI action was spent");
});

Deno.test("teardown", async () => { await pool.end(); });
