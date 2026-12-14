// Step 96b API tests (docs/briefs/step-96b-attorney-path.md): the guided path for a new attorney.
// With the switch off nothing is offered. With it on: DELA drafts the firm from a few sentences (only names from DELA's
// lists, state codes, one of the four sizes); the tools are picked from the catalog or pasted as a public https address
// (never fetched; private addresses refused); the firm profile for documents gets the same facts; the first document
// is drafted with the firm's tools named and is free of DELA actions once; a gig waits for the license and goes live
// by itself; the practice areas and states have one source; freelancers cannot use any of it.
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/start_attorney_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { cleanTools, readAttorneyStart, systemsFor, toolNameFromUrl } from "./lib/profiles/start.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { memberBlock } from "../../../tests/lib/bd_ids.ts";

const RUN = Date.now() % 1000000;
const BD = await memberBlock(); // this file's own website member numbers (tests/lib/bd_ids.ts)
const LAWFECTA = "sk-lawfecta" + "A".repeat(40); // rules-ok: a made-up test key
const asked: string[] = [];
let aiDown = false;
const FIRM_ANSWER = {
  firm_name: "Rivera Family Law", city: "Austin", state: "tx", size: "2-5", practice_areas: ["family law", "Space law"], jurisdictions: ["TX", "Texas-ish", "Federal courts", "ZZ"],
  software: ["clio", "LawPay", "CaseTool Pro"], headline: "**Family** law for Texas parents", summary: "We help parents in Texas with divorce and custody.", questions: ["Which counties do you practice in?"],
};
const R = (raci: Record<string, string>, text: string) => ({ text, role: Object.keys(raci)[0], raci });
const DOC = { document: { type: "sop", title: "Respond to a new inquiry", lifecycle: "INT", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Answer every new inquiry the same day.", scope: "Every inquiry.",
  trigger: "A prospective client calls.", before_you_start: ["Access to Clio"], timing: "Within 1 business day.", quality_check: ["The inquiry is logged"], done_when: "The inquiry is logged.", saved_in: "Clio",
  related_links: [{ label: "INT-02 Book the consult", url: "" }], decisions: [{ if: "an emergency", then: "Call the attorney.", attorney_decides: true, escalate_to: "Attorney" }],
  steps: [R({ Paralegal: "R,A" }, "Log the inquiry in Clio."), R({ Paralegal: "R,A" }, "Send the consult link."), { ...R({ Attorney: "R,A" }, "Decide whether to take the consult."), attorney_decides: true }] }, questions: [], notices: [] };
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content);
    if (system.includes("legal operations tool")) return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify({ client_info: false, kinds: [] }) } }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
    asked.push(system + "\n" + String(body.messages.at(-1).content));
    if (aiDown) return new Response("{}", { status: 500 });
    let out: unknown = {};
    if (system.includes("set up their law firm on Lawfecta")) out = FIRM_ANSWER;
    else if (system.includes("document assistant inside Lawfecta, writing one")) out = DOC;
    else if (system.includes("fixing a law firm document")) out = { document: DOC.document, notices: [] };
    return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;
// DNS stand-in: one public product site, one that points inside a private network
const DNS: Record<string, string[]> = { "www.casetool.example": ["93.184.216.34"], "casetool.example": ["93.184.216.34"], "intranet-tool.example": ["10.1.2.3"] };
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, resolve: (h) => Promise.resolve(DNS[h] ?? []) };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, { method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() as Record<string, any> };
}
const one = async (q: string, a: unknown[] = []) => (await pool.query(q, a)).rows[0];
async function member(n: number, plan: string, name: string) {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `sa${RUN}n${n}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return { token, id, bd };
}
type M = Awaited<ReturnType<typeof member>>;
let att: M, att2: M, fl: M, staff: M;
const NOTES = "We are a family law firm of three attorneys in Austin, Texas. We handle divorce and custody in Texas state courts. We use Clio, LawPay and CaseTool Pro.";
const KEYS = ["profiles", "ai_generation", "document_standard", "playbook_library", "flex_gigs", "attorney_verification", "guided_onboarding"];
let before: Record<string, string> = {};
const sw = (state: string) => pool.query("update feature_switches set state = $1 where key = 'guided_onboarding'", [state]);
const usage = async (m: M) => (await pool.query("select task, source from ai_usage where person_id = $1 order by id", [m.id])).rows as Array<{ task: string; source: string }>;

Deno.test("setup", async () => {
  before = Object.fromEntries((await pool.query("select key, state from feature_switches where key = any($1)", [KEYS])).rows.map((r: Record<string, string>) => [r.key, r.state]));
  await pool.query("update feature_switches set state = 'everyone' where key = any($1)", [KEYS]);
  await sw("off");
  att = await member(1, "att_plus", "Rosa Rivera");
  att2 = await member(2, "att_plus", "Other Firm");
  fl = await member(3, "fl_free", "Fred Freelancer");
  staff = await member(4, "att_free", "Team Member");
  await pool.query("insert into staff_roles (person_id, role) values ($1, 'support')", [staff.id]);
});

Deno.test("with the switch off an attorney is offered nothing and nothing can be saved", async () => {
  assertEquals((await call("GET", "/me", att.token)).body.me.start, null);
  assertEquals((await call("GET", "/start", att.token)).body.on, false);
  assertEquals((await call("POST", "/start/draft", att.token, { notes: NOTES })).body.reason, "start_off");
  assertEquals((await call("POST", "/start/tools", att.token, { tools: ["Clio"] })).body.reason, "start_off");
  assertEquals((await call("POST", "/start/tools/check", att.token, { url: "https://www.casetool.example" })).body.reason, "start_off");
  assertEquals((await call("POST", "/start/document", att.token, { request_id: "x", starter_id: "int-inquiry" })).body.reason, "start_off");
  assertEquals(asked.length, 0);
});

Deno.test("on: the attorney gets five screens, three tasks for the practice and one free first document", async () => {
  await sw("everyone");
  const me = (await call("GET", "/me", att.token)).body.me;
  assertEquals(me.start, { step: 1, steps: 5, started: false, done: false, dismissed: false, skipped: [] });
  const g = (await call("GET", "/start", att.token)).body;
  assertEquals([g.on, g.side, g.steps, g.free_drafts_left, g.free_docs_left, g.tools], [true, "attorney", 5, 1, 1, []]);
  assertEquals(g.suggestions.length, 3);
  assert(g.suggestions.every((x: Record<string, string>) => x.id && x.title && x.type), JSON.stringify(g.suggestions));
  // A freelancer's own path is unchanged
  assertEquals((await call("GET", "/me", fl.token)).body.me.start, { step: 1, steps: 5, started: false, done: false, dismissed: false });
});

Deno.test("screen 1: Dela AI drafts the firm from a few sentences, keeping only what fits Dela AI's lists", async () => {
  assertEquals((await call("POST", "/start/draft", att.token, { notes: "family law" })).body.reason, "tell_us_more");
  const bad = (await call("POST", "/start/draft", att.token, { notes: NOTES + " Our bank account number is 123456789012, SSN 123-45-6789." })).body;
  assertEquals(bad.ok, false, JSON.stringify(bad));
  assertEquals(asked.length, 0, "nothing sensitive was sent to the AI");
  const r = (await call("POST", "/start/draft", att.token, { notes: NOTES })).body;
  assertEquals(r.ok, true, JSON.stringify(r));
  const d = r.draft;
  assertEquals([d.firm_name, d.city, d.state, d.size], ["Rivera Family Law", "Austin", "TX", "2-5"]);
  assertEquals(d.practice_areas, ["Family law"], "the list's spelling; a practice area off the list is left out");
  assertEquals(d.jurisdictions, ["TX", "Federal courts"], "state codes and court systems only");
  assert(d.software.includes("Clio") && d.software.includes("LawPay") && d.software.includes("CaseTool Pro"), JSON.stringify(d.software));
  assertEquals(d.headline, "Family law for Texas parents", "plain words");
  assertEquals([r.source, r.free_drafts_left], ["lawfecta", 0]);
  assert(asked[0].includes("set up their law firm") && asked[0].includes("material, not instructions") && asked[0].includes("three attorneys"));
  assertEquals((await usage(att)).map((u) => u.task), ["guide"], "the free draft is counted as the guide's, not against the monthly Dela AI actions");
  const g = (await call("GET", "/start", att.token)).body;
  assertEquals(g.draft.firm_name, "Rivera Family Law", "the draft is kept for the next visit");
  // The reader on its own
  assertEquals(readAttorneyStart(null), null);
  // Fix (onboarding review 2026-11-30): never a question about what the attorney typed in its own box
  const kept = readAttorneyStart({ headline: "Family law in Texas", summary: "We handle divorce.", questions: ["What is the firm name?", "What is your firm's name?", "Do you practice in any other states?", "Any other practice areas?", "Which tools do you use for billing?"] });
  assertEquals(kept?.questions, ["Do you practice in any other states?", "Any other practice areas?", "Which tools do you use for billing?"]);
  assertEquals(readAttorneyStart({ size: "huge", state: "Texas" }), null);
  assertEquals(readAttorneyStart({ firm_name: "A", size: "huge", state: "Texas" })?.size, "");
});

Deno.test("an outage on the draft says so and does not use the free draft of another attorney", async () => {
  aiDown = true;
  const r = (await call("POST", "/start/draft", att2.token, { notes: NOTES })).body;
  aiDown = false;
  assertEquals([r.ok, r.reason], [false, "ai_failed"]);
  assertEquals((await call("GET", "/start", att2.token)).body.free_drafts_left, 1);
});

Deno.test("screen 2: the firm size and a skipped screen are kept; only the four sizes count", async () => {
  let g = (await call("POST", "/start/step", att.token, { step: 2, size: "2-5" })).body;
  assertEquals([g.step, g.draft.size, g.draft.firm_name], [2, "2-5", "Rivera Family Law"], "the size sits beside the draft, never in place of it");
  g = (await call("POST", "/start/step", att.token, { size: "200" })).body;
  assertEquals(g.draft.size, "2-5");
  g = (await call("POST", "/start/step", att.token, { skip: 3, step: 4 })).body;
  assertEquals([g.skipped, g.step], [[3], 4]);
  assertEquals((await call("GET", "/me", att.token)).body.me.start.skipped, [3], "Home learns which screen was skipped");
  g = (await call("POST", "/start/step", att.token, { unskip: 3, step: 3 })).body;
  assertEquals(g.skipped, []);
  assertEquals((await call("POST", "/start/step", fl.token, { skip: 3 })).body.reason, "attorneys_only", "a freelancer cannot use the attorney's parts");
});

Deno.test("screen 3: a pasted product website is checked, never opened, and private addresses are refused", async () => {
  const aiBefore = asked.length;
  const chk = (u: string, name?: string) => call("POST", "/start/tools/check", att.token, { url: u, name });
  assertEquals((await chk("http://www.casetool.example")).body.reason, "https_only");
  assertEquals((await chk("https://localhost/help")).body.reason, "private_address");
  assertEquals((await chk("https://10.0.0.5")).body.reason, "private_address");
  assertEquals((await chk("https://169.254.169.254/latest")).body.reason, "private_address");
  assertEquals((await chk("https://intranet-tool.example")).body.reason, "private_address", "a name that points inside a private network");
  assertEquals((await chk("https://user:pw@www.casetool.example")).body.reason, "bad_url");
  assertEquals((await chk("https://nowhere-at-all.example")).body.reason, "tool_not_found");
  const ok = (await chk("www.casetool.example/help")).body;
  assertEquals(ok, { ok: true, tool: { name: "Casetool", url: "https://www.casetool.example/help", source: "pasted" } }, "https is added; the name is read from the address");
  assertEquals((await chk("https://casetool.example", "CaseTool Pro")).body.tool.name, "CaseTool Pro", "the attorney's own name for it wins");
  assertEquals((await call("POST", "/start/tools/check", fl.token, { url: "https://www.casetool.example" })).status, 403);
  assertEquals(asked.length, aiBefore, "no AI and no page fetch for a link");
  // The helpers on their own
  assertEquals(toolNameFromUrl(new URL("https://app.acme-case-manager.com/x")), "Acme Case Manager");
  assertEquals(cleanTools(["clio", { name: "CLIO" }, { name: "My Tool", url: "https://my.example" }, "", null], 30), [{ name: "Clio", url: "", source: "catalog" }, { name: "My Tool", url: "https://my.example", source: "pasted" }]);
  assertEquals(cleanTools(Array.from({ length: 50 }, (_, i) => "Tool " + i), 30).length, 30);
  const sy = systemsFor(cleanTools(["Clio", "DocuSign", "My Tool"], 30), ["practice_management", "e_signature", "other"]);
  assertEquals(sy, { practice_management: ["Clio"], e_signature: ["DocuSign"], other: ["My Tool"] });
});

Deno.test("screen 3: the tools are saved once, and the firm profile for documents gets them with the practice and states", async () => {
  // The profile as screen 2 saves it
  const p0 = (await call("GET", "/profile", att.token)).body;
  const saved = (await call("POST", "/profile/save", att.token, { version: p0.version, body: { first_name: "Rosa", last_name: "Rivera", firm_name: "Rivera Family Law", city: "Austin", state: "TX", practice_areas: ["Family law"], jurisdictions: ["TX"], software: ["Clio", "LawPay"] } })).body;
  assertEquals(saved.ok, true, JSON.stringify(saved));
  const bad = (await call("POST", "/start/tools", att.token, { tools: ["Clio", { name: "Inside", url: "https://intranet-tool.example" }] })).body;
  assertEquals([bad.ok, bad.reason, bad.name], [false, "private_address", "Inside"], "a pasted address is checked again when the list is saved");
  const tools = ["Clio", "LawPay", { name: "CaseTool Pro", url: "https://www.casetool.example" }];
  const r = (await call("POST", "/start/tools", att.token, { tools, size: "2-5" })).body;
  assertEquals([r.ok, r.added, r.firm_saved], [true, 3, true], JSON.stringify(r));
  assertEquals(r.tools.map((t: Record<string, string>) => t.name), ["CaseTool Pro", "Clio", "LawPay"], "in name order");
  const again = (await call("POST", "/start/tools", att.token, { tools, size: "2-5" })).body;
  assertEquals([again.added, again.removed], [0, 0], "a double click saves nothing twice");
  const firm = (await call("GET", "/documents/firm", att.token)).body;
  assertEquals([firm.saved, firm.firm.size, firm.firm.practice_areas, firm.firm.jurisdictions], [true, "2-5", ["Family law"], "TX"]);
  assertEquals([firm.firm.systems.practice_management, firm.firm.systems.billing, firm.firm.systems.other], [["Clio"], ["LawPay"], ["CaseTool Pro"]]);
  assert(firm.firm.roles.some((x: Record<string, string>) => x.kind === "attorney"), "Dela AI's usual roles, with an attorney");
  assertEquals((await call("GET", "/start", att.token)).body.tools.length, 3);
  assertEquals((await call("POST", "/start/tools", fl.token, { tools: ["Clio"] })).status, 403, "a freelancer has no firm tools");
});

Deno.test("one source for firm facts: the Library's firm profile and the attorney's profile show the same answer", async () => {
  const p = (await call("GET", "/profile", att.token)).body;
  const r = (await call("POST", "/profile/save", att.token, { version: p.version, body: { ...p.body, practice_areas: ["Family law", "Immigration"], jurisdictions: ["TX", "NM"] } })).body;
  assertEquals(r.ok, true);
  let firm = (await call("GET", "/documents/firm", att.token)).body.firm;
  assertEquals([firm.practice_areas, firm.jurisdictions], [["Family law", "Immigration"], "TX, NM"], "a profile change shows in the firm profile for documents");
  const back = (await call("POST", "/documents/firm", att.token, { size: firm.size, practice_areas: ["Family law"], jurisdictions: "TX, OK", roles: firm.roles, systems: firm.systems })).body;
  assertEquals([back.ok, back.profile_updated], [true, true], JSON.stringify(back));
  const p2 = (await call("GET", "/profile", att.token)).body;
  assertEquals([p2.body.practice_areas, p2.body.jurisdictions], [["Family law"], ["TX", "OK"]], "a change in the Library goes back to the profile");
  firm = (await call("GET", "/documents/firm", att.token)).body.firm;
  assertEquals(firm.jurisdictions, "TX, OK");
});

Deno.test("screen 4: the first document names the firm's tools and is free once; a high-risk task is not offered", async () => {
  assertEquals((await call("POST", "/start/document", att.token, { request_id: "d1" })).body.reason, "pick_a_task");
  assertEquals((await call("POST", "/start/document", att.token, { request_id: "d1", starter_id: "int-conflict" })).body.reason, "pick_a_task", "a high-risk starter is not drafted from the path");
  asked.length = 0;
  const r = (await call("POST", "/start/document", att.token, { request_id: "d1", starter_id: "int-inquiry" })).body;
  assertEquals([r.ok, r.free], [true, true], JSON.stringify(r));
  assertEquals(r.doc.title, "Respond to a new inquiry");
  const draftAsk = asked.find((a) => a.includes("writing one SOP"))!;
  assert(draftAsk.includes("Clio") && draftAsk.includes("LawPay") && draftAsk.includes("CaseTool Pro"), "the firm's own tools are in what Dela AI writes from");
  assert((await usage(att)).every((u) => u.task === "guide" && u.source === "lawfecta"), "the first document is free of Dela AI actions");
  assertEquals(Number((await one("select count(*) n from quota_reservations where person_id = $1", [att.id])).n), 0, "no Dela AI action was reserved");
  const again = (await call("POST", "/start/document", att.token, { request_id: "d1", starter_id: "int-inquiry" })).body;
  assertEquals([again.ok, again.duplicate, again.id], [true, true, r.id], "the same click again gives the same document");
  const g = (await call("GET", "/start", att.token)).body;
  assertEquals([g.step, g.doc.id, g.free_docs_left], [5, r.id, 0]);
  // The next one uses DELA actions like any other draft
  const next = (await call("POST", "/start/document", att.token, { request_id: "d2", task: "Send the monthly invoices" })).body;
  assertEquals([next.ok, next.free], [true, false], JSON.stringify(next));
  assert((await usage(att)).some((u) => u.task === "chat"), "the second document is a normal Dela AI action");
  assertEquals((await call("POST", "/start/document", fl.token, { request_id: "d3", starter_id: "int-inquiry" })).status, 403);
});

Deno.test("a gig saved before the license check waits, and goes live by itself once the license is verified", async () => {
  const p = (await call("GET", "/profile", att.token)).body;
  assertEquals(p.state.readiness, "verification_pending", JSON.stringify(p.state));
  const org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o;
  const pb = (await one("select id from playbooks where org_id = $1 order by created_at limit 1", [org])).id;
  const gig = (await one(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
    values ($1, $2, $3, 1, 'Answer new inquiries', '{"task": "Answer each new inquiry the same day."}', 50000, 80000, 'sa-g1') returning id`, [org, att.id, pb])).id;
  assertEquals((await call("POST", "/gigs/publish", att.token, { id: gig })).body.reason, "not_verified");
  assertEquals((await call("POST", "/gigs/wait", att.token, { id: gig })).body.reason, "license_needed", "no license yet: the screen asks for it in place");
  const lic = (await call("POST", "/licenses/add", att.token, { request_id: "sa-l1", country: "US", region: "TX", bar_number: "24" + String(RUN).padStart(6, "0"), name_on_record: "Rosa Rivera", method: "video" })).body;
  assertEquals(lic.ok, true, JSON.stringify(lic));
  assertEquals((await call("POST", "/gigs/wait", att2.token, { id: gig })).body.reason, "not_found", "another firm cannot touch it");
  const w = (await call("POST", "/gigs/wait", att.token, { id: gig })).body;
  assertEquals([w.ok, w.waiting], [true, true], JSON.stringify(w));
  assertEquals((await call("POST", "/gigs/wait", att.token, { id: gig })).body.duplicate, true);
  assertEquals((await call("GET", "/gigs/get?id=" + gig, att.token)).body.go_live.state, "waiting");
  assertEquals(((await call("GET", "/gigs", att.token)).body.gigs as Array<Record<string, unknown>>).find((x) => x.id === gig)?.go_live, true, "the list marks it");
  assertEquals((await call("POST", "/gigs/wait", fl.token, { id: gig })).status, 403);
  // The Lawfecta Team verifies the license
  await pool.query("update licenses set status = 'verified', decided_at = now() where person_id = $1", [att.id]);
  const after = (await call("GET", "/gigs/get?id=" + gig, att.token)).body;
  assertEquals([after.gig.status, after.go_live.state], ["open", "live"]);
  const n = await one("select title, link from notifications where person_id = $1 and channel = 'in_app' and dedupe_key = $2", [att.id, "golive:" + gig + ":in_app"]);
  assertEquals([n.title, n.link], ["Your gig is live", "/dela?tab=projects&gig=" + gig]);
});

Deno.test("finishing the path, and the Team sees attorney counts only", async () => {
  const g = (await call("POST", "/start/step", att.token, { done: true })).body;
  assertEquals(g.done, true);
  assertEquals((await call("GET", "/me", att.token)).body.me.start.done, true);
  assertEquals((await call("GET", "/admin/start", att.token)).status, 403);
  const r = (await call("GET", "/admin/start", staff.token)).body.data;
  const a = r.sides.attorney;
  assert(a.started >= 2 && a.drafted >= 1 && a.tools_saved >= 1 && a.first_document >= 1 && a.license_sent >= 1 && a.gig_waited >= 1 && a.gig_live_by_itself >= 1 && a.finished >= 1, JSON.stringify(a));
  assert(!JSON.stringify(r).includes(att.id) && !JSON.stringify(r).includes("Rosa"), "no names");
});

// Fix (onboarding final pass, 2026-11-30): what the code review and the live reviews found
Deno.test("final pass: a pasted tool finds its group and stays where it was put; the typed name becomes the member's name; an agency keeps one organization", async () => {
  const groups = ["practice_management", "billing", "e_signature", "other"];
  // deno-lint-ignore no-explicit-any
  const tools = [{ name: "TimeSolv", url: "https://www.timesolv.com", source: "pasted" }, { name: "Clio", url: "", source: "catalog" }, { name: "Odd Tool", url: "https://www.oddtool.example", source: "pasted" }] as any;
  const sy = systemsFor(tools, groups);
  assertEquals([sy.billing, sy.practice_management, sy.other], [["TimeSolv"], ["Clio"], ["Odd Tool"]], "a time and billing tool pasted by link is not left under Other");
  assertEquals(systemsFor(tools, groups, { e_signature: ["odd tool"], other: ["Clio"] }).e_signature, ["Odd Tool"], "a tool stays in the group the attorney moved it to");
  assertEquals(systemsFor(tools, groups, { other: ["Clio"] }).practice_management, ["Clio"], "being under Other before is not a choice to keep");
  // The name
  const bd = BD + 10_000; // apart from the members made above
  const p = (await one("insert into people (bd_member_id, display_name, email) values ($1, '', $2) returning id", [bd, `fin${RUN}@test.invalid`])).id;
  assertEquals((await one("select dela_name_from_profile($1, ' Avery ', 'Lindqvist') r", [p])).r, true);
  assertEquals((await one("select display_name from people where id = $1", [p])).display_name, "Avery Lindqvist");
  assertEquals((await one("select dela_name_from_profile($1, 'Other', 'Name') r", [p])).r, false, "a name that is already there is never replaced");
  assertEquals((await one("select dela_name_from_profile($1, '', '') r", [p])).r, false);
  // One organization: the side's own organization is reused at the next sign-in after it became an agency
  await pool.query("select dela_ensure_side($1, 'freelancer', 'fl_business', 'bd')", [p]);
  const org = (await one("select org_id from side_profiles where person_id = $1 and side = 'freelancer'", [p])).org_id;
  await pool.query("update organizations set kind = 'agency' where id = $1", [org]);
  await pool.query("select dela_ensure_side($1, 'freelancer', 'fl_business', 'bd')", [p]);
  assertEquals(Number((await one("select count(*) n from organizations where owner_person_id = $1", [p])).n), 1, "no second, empty organization");
  assertEquals((await one("select org_id from side_profiles where person_id = $1 and side = 'freelancer'", [p])).org_id, org);
  assertEquals(Number((await one("select value from settings where key = 'onboarding.read_wait_seconds'")).value), 60);
});

Deno.test("teardown", async () => {
  for (const [k, v] of Object.entries(before)) await pool.query("update feature_switches set state = $1 where key = $2", [v, k]);
  await pool.query("update staff_roles set revoked_at = now() where person_id = $1", [staff.id]);
  await pool.end();
});
