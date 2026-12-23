// Step 142 (docs/briefs/step-142-chat-to-sop-first-draft.md): from the Dela AI chat to a draft that reads as
// finished, on the server, behind the switch chat_to_draft. Through the real api and database with a fake AI, every
// test looks at the words that were really sent to the AI and at what was saved:
// - switch off: the draft route, the chat and the document are exactly as before, and the new route answers feature_off
// - switch on: the draft is written from the chat's own record ("What the chat settled", the conversation with its
//   newest answers), who the document is written for is saved, "skipped" follows the chat, a second click makes one
//   document, another member's chat is never read, the quick answers are cut to the setting and scrubbed
// - the quick answers card: points read strictly, one Dela AI action, given back when the answer cannot be used
// Every switch and setting this file changes is put back in "teardown". Run after tools/dbtest.sh:
//   deno test -A supabase/functions/api/chat_to_draft_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";
import { carryPeople, normalizeDoc } from "./lib/documents/model.ts";
import { AUDIENCES } from "./lib/documents/reviewer.ts";
import { DRAFT_MATERIAL_MAX, draftSystem } from "./lib/documents/ai.ts";
import { BUILD_C2D, BUILD_RULES, type Build } from "./lib/ai/ask.ts";
import { C2D_RULES, chatMaterial, chatTranscript, LEGAL_POINT, QUICK_SYSTEM, readQuickAnswers, readQuickPoints, settledBlock, skippedFromBuild } from "./lib/documents/chatdraft.ts";

// ---------- In code, no database ----------
const LABELS: Array<[string, string]> = [["trigger", "What starts it"], ["done", "What done looks like"], ["roles", "Which roles touch it"], ["systems", "Which systems it uses"],
  ["timing", "Deadline or time target"], ["attorney_steps", "Steps the attorney must decide or approve"], ["problems", "What goes wrong today"]];
const build = (o: Partial<Build> = {}): Build => ({ title: "Website form intake", type: "sop", have: [], missing: [], offer: [], na: [], ready: false, mode: "now", open: [], tools: [], rules: [], ...o });

Deno.test("the document keeps who it is written for, on every type, and only a value from the list", () => {
  assert((AUDIENCES as readonly string[]).at(-1) === "Outside service" && AUDIENCES[0] === "" && AUDIENCES.includes("Intake specialist"), "the list gained Outside service at the end");
  for (const type of ["sop", "policy", "workflow", "playbook", "checklist"]) {
    assertEquals(normalizeDoc({ schema: 2, type, title: "T", audience: "Outside service" }).audience, "Outside service", type);
    assertEquals(normalizeDoc({ schema: 2, type, title: "T", audience: "Robot" }).audience, "", type + ": a value that is not on the list is empty");
    assertEquals(normalizeDoc({ schema: 2, type, title: "T", audience: 7 }).audience, "", type);
    assert(!("audience" in normalizeDoc({ schema: 2, type, title: "T" })), type + ": a document nobody set it on is as it was before");
  }
  const twice = normalizeDoc(normalizeDoc({ schema: 2, type: "sop", title: "T", audience: "Paralegal" }));
  assertEquals(twice.audience, "Paralegal", "it stays through a second read");
  // An AI edit of the whole document that leaves the field out does not take it away
  const after = carryPeople(normalizeDoc({ schema: 2, type: "sop", title: "T", audience: "Bookkeeper" }), normalizeDoc({ schema: 2, type: "sop", title: "T" }));
  assertEquals(after.audience, "Bookkeeper");
});

Deno.test("the writer's extra rules are added for this case only, and the older instruction is word for word as before", () => {
  const plain = draftSystem("sop", false), more = draftSystem("sop", false, C2D_RULES);
  assert(!plain.includes("audience") && !plain.includes("What the chat settled"), "nothing new without the extra rules");
  assertEquals(draftSystem("sop", false, ""), plain);
  assert(more.includes(C2D_RULES.trim()) && more.startsWith(plain.slice(0, 200)) && more.endsWith(plain.slice(-200)), "the rules sit between the document rules and the answer's shape");
  for (const w of ['"audience"', '"Outside service"', "does not apply is stated in one plain sentence", "Never add a step nobody described", '"[To confirm: the point]" exactly once', '"[Add where this lives]" once', "in the attorney's own terms"]) assert(C2D_RULES.includes(w), w);
  for (const a of AUDIENCES.filter((x) => x)) assert(C2D_RULES.includes('"' + a + '"'), a);
});

Deno.test("skipped follows the chat: a part the chat has, or that does not apply, is not skipped", () => {
  const empty = LABELS.map(([k]) => k);
  assertEquals(skippedFromBuild(LABELS, empty, null), LABELS.map(([, l]) => l), "no card in the chat: as before");
  assertEquals(skippedFromBuild(LABELS, empty, build({ have: ["trigger", "steps", "roles", "tools"], na: ["timing"] })), ["What done looks like", "Steps the attorney must decide or approve", "What goes wrong today"]);
  assertEquals(skippedFromBuild(LABELS, ["done"], build({ have: [] })), ["What done looks like"], "only a question that was left empty can be skipped");
  assertEquals(skippedFromBuild(LABELS, empty, build({ have: ["trigger", "steps", "roles", "tools", "timing", "attorney", "done", "problems"] })), []);
});

Deno.test("the conversation is cut in the middle, never at the end", () => {
  const lines = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "MARK" + String(i + 1).padStart(2, "0") + " " + "word ".repeat(300) }));
  const whole = chatTranscript(lines.slice(0, 3), 20000);
  assert(!whole.cut && whole.text.startsWith("Me: MARK01") && whole.text.includes("\n\nDela AI: MARK02"), "a short one goes whole, as the page wrote it");
  const cut = chatTranscript(lines, 20000);
  assert(cut.cut && cut.text.length <= 20000, String(cut.text.length));
  assert(cut.text.startsWith("Me: MARK01") && cut.text.includes("MARK30") && cut.text.includes("MARK29") && !cut.text.includes("MARK12"), "the start and the latest part are there, the middle is not");
  assert(cut.text.includes("The middle of the conversation is left out here for length"));
  assert(cut.text.trimEnd().endsWith(lines[29].content.trim()), "the newest message is whole");
  const long = chatTranscript([{ role: "user", content: "start " + "x".repeat(50000) + " THE END" }], 5000);
  assert(long.text.length <= 5000 && long.text.endsWith("THE END"), "one very long message keeps its end");
});

Deno.test("what the chat settled: not applicable, open points, rules, tools and each kind of quick answer", () => {
  const b = build({ have: ["trigger", "steps"], na: ["timing"], open: ["what the Filevine note should say"], tools: ["Filevine"], tools_removed: ["Clio"],
    rules: [{ status: "confirmed", text: "the attorney approves every engagement" }, { status: "na", text: "a firm call script" }, { status: "verify", text: "the state rule on call recording" }] });
  const t = settledBlock(b, [{ question: "Who is this document written for?", answer: "Outside service", how: "said" }, { question: "What happens after a wrong number?", answer: "Close the lead as a wrong number.", how: "suggested" }, { question: "Is there a script for the call?", answer: "", how: "na" }]);
  assert(t.startsWith("What the chat settled:\n"), t.slice(0, 60));
  for (const w of ["Who does the work (the attorney's answer): Outside service", "- deadlines or time targets", "- the rule: a firm call script", "- Is there a script for the call?", "- the attorney approves every engagement",
    "[Attorney to verify: the rule]", "- the state rule on call recording", "The tools the attorney named for this work: Filevine.", "Do not name them in any step: Clio.",
    "Answer (the attorney's own words): Outside service", "Answer (the attorney chose Dela AI's suggestion as the firm's answer): Close the lead as a wrong number.", '"[To confirm: the point]" exactly once', "- what the Filevine note should say"]) assert(t.includes(w), w + "\n" + t);
  assertEquals(settledBlock(null, []), "", "nothing settled, nothing written");
  // The same conversation sent by the page is not there twice; words the member added by hand are kept
  const lines = [{ role: "user", content: "We take website forms in Filevine." }, { role: "assistant", content: "Who calls the person back?" }];
  const same = chatMaterial({ build: b, quick: [], lines, files: "", typed: "Me: We take website forms in Filevine.\n\nDela AI: Who calls the person back?\n\nPoints the attorney has not confirmed yet.", budget: 20000 });
  assertEquals(same.split("We take website forms in Filevine.").length - 1, 1);
  const added = chatMaterial({ build: null, quick: [], lines, files: "FILE TEXT", typed: "Also call back within one hour.", budget: 20000 });
  assert(added.includes("What the attorney added by hand:\nAlso call back within one hour.") && added.includes("FILE TEXT") && added.indexOf("FILE TEXT") > added.indexOf("Who calls the person back?"), added);
  const tight = chatMaterial({ build: b, quick: [], lines: [{ role: "user", content: "first " + "a ".repeat(9000) }, { role: "user", content: "NEWEST ANSWER" }], files: "f".repeat(30000), typed: "", budget: 20000 });
  assert(tight.length <= 20000 && tight.includes("NEWEST ANSWER") && tight.startsWith("What the chat settled:"), "a big file never pushes the newest answer out: " + tight.length);
});

Deno.test("quick answers are read strictly", () => {
  const raw = [{ question: "Q1?", answer: "A1", how: "said" }, { question: "Q2?", answer: "", how: "na" }, { question: "Q3?", answer: "", how: "said" }, { question: "", answer: "x", how: "said" }, { question: "Q5?", answer: "A5", how: "later" }, "text", null,
    { question: "Q8 <b>bold</b>?", answer: "A8 ".repeat(400), how: "suggested" }];
  const got = readQuickAnswers(raw, 5);
  assertEquals(got.map((x) => [x.question, x.how]), [["Q1?", "said"], ["Q2?", "na"], ["Q8 bold?", "suggested"]], "an empty answer, an empty question, an unknown kind and a non-object are dropped");
  assert(got[2].answer.length <= 600);
  assertEquals(readQuickAnswers(raw, 1).length, 1);
  assertEquals([readQuickAnswers(raw, 0), readQuickAnswers("x", 5), readQuickAnswers(undefined, 5)], [[], [], []]);
});

Deno.test("the card's points are read strictly, and a legal rule or deadline never gets a suggestion", () => {
  assertEquals([readQuickPoints(null, 5), readQuickPoints({}, 5), readQuickPoints({ points: "x" }, 5), readQuickPoints([], 5)], [null, null, null, null], "an answer without a list of points cannot be used");
  assertEquals(readQuickPoints({ points: [] }, 5), [], "no points is a usable answer");
  const got = readQuickPoints({ points: [
    { question: "Where is the booking link kept?", choices: ["I will paste the link", "I will add it later"], suggest: "", kind: "where" },
    { question: "What happens after the second unanswered call?", choices: ["a", "b", "c", "d", "e", "a", 7], suggest: "Send one email and close the lead after two business days.", kind: "open" },
    "a string", null, { choices: ["x"] }, { question: 5 }, { question: "   " }, ["x"],
    { question: "What is the client's name?", suggest: "" },
    { question: "What happens after the second unanswered call?", kind: "gap" },
    { question: "What is the deadline to file the response?", choices: [], suggest: "30 days after service.", kind: "gap" },
    { question: "How is a declined call handled?", suggest: "Follow the state bar's ethics rule on solicitation.", kind: "strange" },
    { question: "How fast must a form be answered after hours?", suggest: "The next business morning.", kind: "gap" },
    { question: "How can anyone tell the intake is finished?", suggest: "The consultation is on the calendar.", kind: "gap" },
  ] }, 5)!;
  assertEquals(got.map((p) => p.id), ["q1", "q2", "q3", "q4", "q5"]);
  assertEquals(got.map((p) => p.kind), ["open", "where", "gap", "gap", "gap"], "the chat's open points come first; an unknown kind is a gap");
  assertEquals(got[0].choices, ["a", "b", "c", "d"], "at most four choices, each once");
  assertEquals([got[2].question, got[2].suggest], ["What is the deadline to file the response?", ""], "a deadline: no suggestion");
  assertEquals([got[3].question, got[3].suggest], ["How is a declined call handled?", ""], "a suggestion that names an ethics rule is not shown");
  assertEquals(got[4].suggest, "The next business morning.");
  assert(!got.some((p) => /client's name/.test(p.question)), "a point that asks for client data is dropped");
  assertEquals(readQuickPoints({ points: [{ question: "A?" }, { question: "B?" }, { question: "C?" }] }, 2)!.length, 2, "never more than the setting");
  for (const w of ["the filing deadline", "a court rule", "the statute of limitations", "Rule 1.4 of professional conduct", "an ethics rule", "local rules"]) assert(LEGAL_POINT.test(w), w);
  for (const w of ["How fast must a form be answered after hours?", "Who is the document written for?", "Where is the template kept?"]) assert(!LEGAL_POINT.test(w), w);
  assert(QUICK_SYSTEM.includes("You prepare the quick answers card."));
});

// ---------- Through the api ----------
const LAWFECTA = "sk-lawfecta" + "D".repeat(40); // rules-ok: a made-up test key
type Sent = { system: string; user: string };
const drafts: Sent[] = [], chats: Sent[] = [], quicks: Sent[] = [];
let draftAnswer = "", chatAnswer = "", quickAnswer = "";
// true: the AI provider is down for the quick answers card (it answers with an error, as on a day of trouble)
let quickDown = false;
// Step 142 fix 1: the key every chat call to the AI provider was made with, in order
const OWN = "sk-member-c2d-" + "o".repeat(40); // rules-ok: a made-up test key
const keysUsed: string[] = [];
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.endsWith("/chat/completions")) keysUsed.push((new Headers(init.headers ?? {}).get("authorization") ?? "").replace("Bearer ", ""));
  if (url.startsWith("https://api.openai.com/v1/models")) return Response.json({ data: [{ id: "gpt-5.4-mini" }] });
  if (!url.endsWith("/chat/completions")) return new Response("{}", { status: 404 });
  const body = JSON.parse(String(init.body));
  const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
  let text = JSON.stringify(body.response_format && system.includes("legal operations tool") ? { client_info: false, kinds: [] } : {});
  if (system.startsWith("You are Dela AI, the document assistant inside Lawfecta, writing one")) { drafts.push({ system, user }); text = draftAnswer; }
  else if (system.includes("You prepare the quick answers card.")) {
    quicks.push({ system, user });
    if (quickDown) return Response.json({ error: { code: "server_error", message: "down" } }, { status: 500 });
    text = quickAnswer;
  }
  else if (system.includes("While building a playbook, every answer ends with these lines")) { chats.push({ system, user }); text = chatAnswer; }
  return Response.json({ model: body.model, choices: [{ message: { content: text } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
}) as typeof fetch;
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: "chat-to-draft-test-secret-0123456789" } as Record<string, string>)[k] ?? "", fetch: fakeFetch };
async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), deps);
  return { status: res.status, body: await res.json() };
}
// deno-lint-ignore no-explicit-any
const one = async (q: string, a: unknown[] = []): Promise<any> => (await pool.query(q, a)).rows[0];
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
type M = { token: string; id: string; bd: number };
async function member(k: number, plan: string, name: string): Promise<M> {
  const bd = BD + k;
  const id = (await one("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, name, `c2d${bd}@test.invalid`])).id;
  await pool.query("select dela_ensure_side($1, 'attorney', $2, 'staff_grant')", [id, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, 'attorney', 1, now() + interval '1 hour')", [await sessionHash(token), id]);
  return { token, id, bd };
}
const credits = async (m: M) => Number((await one("select coalesce(sum(used + reserved), 0)::int n from quota_usage where feature_key = 'ai.runs' and person_id in ($1, dela_quota_subject($1, 'attorney', 'ai.runs'))", [m.id])).n);
// Leaves the member exactly n Dela AI actions for this month, and gives back a function that puts the count back
async function leave(m: M, n: number): Promise<() => Promise<void>> {
  const left = async () => Number((await one("select (e->>'remaining')::int r from jsonb_array_elements(dela_entitlements($1, 'attorney')) e where e->>'key' = 'ai.runs'", [m.id])).r);
  const row = await one("select id, used from quota_usage where feature_key = 'ai.runs' and person_id in ($1, dela_quota_subject($1, 'attorney', 'ai.runs')) and period_start = dela_period_start('month') order by used desc limit 1", [m.id]);
  assert(row, "the member has used Dela AI this month, so there is a row to change");
  await pool.query("update quota_usage set used = used + $2 where id = $1", [row.id, await left() - n]);
  assertEquals(await left(), n);
  return async () => { await pool.query("update quota_usage set used = $2 where id = $1", [row.id, row.used]); };
}
const freeChecks = async (m: M) => Number((await one("select count(*)::int n from ai_free_checks where person_id = $1", [m.id])).n);
const setValue = (key: string, value: unknown) => pool.query("update settings set value = $2::jsonb where key = $1", [key, JSON.stringify(value)]);
const valueOf = async (key: string) => (await one("select value from settings where key = $1", [key])).value;
const ON = ["document_standard", "playbook_library", "ai_generation", "document_editor_v2", "editor_workspace", "ask_dela_workspace", "dela_conversation", "dela_workspace_v2"];
const OFF = ["chat_to_draft", "client_details_allowed", "byok", "sop_two_types", "library_sources"];
let att: M, other: M, org = "", otherOrg = "";
// deno-lint-ignore no-explicit-any
let switchesWas: any[] = [];
const setSwitch = (state: string) => pool.query("update feature_switches set state = $1 where key = 'chat_to_draft'", [state]);
// A chat as the database holds it: the member's messages, Dela AI's answers and the card after each answer
type Msg = [role: "user" | "assistant", content: string, meta?: Record<string, unknown>];
async function mkChat(who: M, msgs: Msg[]): Promise<string> {
  const id = (await one("insert into ai_chats (person_id, side, title) values ($1, 'attorney', 'Website form intake') returning id", [who.id])).id as string;
  for (const [role, content, meta] of msgs) await pool.query("insert into ai_messages (chat_id, role, content, source, meta) values ($1, $2, $3, $4, $5)", [id, role, content, role === "assistant" ? "lawfecta" : "", JSON.stringify(meta ?? {})]);
  return id;
}
const CARD = build({ have: ["trigger", "steps", "roles", "tools"], na: ["timing"], open: ["what the Filevine note should say"], tools: ["Filevine"],
  rules: [{ status: "confirmed", text: "the attorney approves every engagement" }, { status: "na", text: "a firm call script" }] });
const TALK: Msg[] = [
  ["user", "Smith.ai answers our website forms. A new form shows up in Filevine."],
  ["assistant", "Smith.ai takes the forms that show up in Filevine. Who calls the person back?", { build: build({ have: ["trigger"] }) }],
  ["user", "The Smith.ai receptionist calls within the hour and books the consultation with the booking link."],
  ["assistant", "The receptionist calls and books with the booking link. Is there a script for the call?", { build: build({ have: ["trigger", "steps", "roles"] }) }],
  ["user", "Not applicable. They use their own greeting."],
  ["assistant", "Noted, no firm script. What should the Filevine note say?", { build: CARD }],
];
const doc = (extra: Record<string, unknown> = {}) => JSON.stringify({ document: { type: "sop", title: "Website form intake", lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Receptionist"], purpose: "Answer every website form the same way.",
  trigger: "A new form shows up in Filevine.", before_you_start: ["Access to Filevine"],
  steps: [{ text: "Open the new form in Filevine.", role: "Receptionist", raci: { Receptionist: "R", Attorney: "A" }, system: "Filevine", basis: "said" }, { text: "Call the person within the hour.", role: "Receptionist", raci: { Receptionist: "R", Attorney: "A" }, basis: "said" },
    { text: "Book the consultation with the booking link [Add where this lives].", role: "Receptionist", raci: { Receptionist: "R", Attorney: "A" }, basis: "said" }, { text: "Approve the engagement.", role: "Attorney", raci: { Attorney: "R,A" }, attorney_decides: true, basis: "said" }],
  decisions: [{ if: "nobody answers the second call", then: "Send one email.", attorney_decides: false, escalate_to: "Attorney" }], done_when: "The consultation is on the calendar.", ...extra }, suggested_type: null, questions: [], notices: [] });
const draft = (who: M, o: Record<string, unknown>) => call("POST", "/documents/draft", who.token, { org_id: who === att ? org : otherOrg, type: "sop", request_id: crypto.randomUUID(), answers: { name: "Website form intake" }, ...o });
const saved = async (id: string) => (await one("select v.body from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = $1", [id])).body;
const PAGE_TEXT = TALK.map(([r, c]) => (r === "user" ? "Me: " : "Dela AI: ") + c).join("\n\n") + "\n\nPoints the attorney has not confirmed yet. Do not guess them.";

Deno.test("api setup: two attorneys in two firms, each with a Library and a firm profile", async () => {
  switchesWas = (await pool.query("select key, state from feature_switches where key = any ($1)", [[...ON, ...OFF]])).rows;
  assertEquals(switchesWas.find((w) => w.key === "chat_to_draft")?.state, "off", "the switch ships off");
  await pool.query("update feature_switches set state = 'everyone' where key = any ($1)", [ON]);
  await pool.query("update feature_switches set state = 'off' where key = any ($1)", [OFF]);
  att = await member(1, "att_business", "Olga Owner"); other = await member(2, "att_business", "Nora Neighbor");
  for (const m of [att, other]) {
    await pool.query("insert into member_profiles (person_id, side, body, missing, score) values ($1, 'attorney', '{\"firm_name\":\"Draft Legal\",\"practice_areas\":[\"Family law\"]}', '{}', 100)", [m.id]);
    await pool.query(`insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values ($1, 'l', 'TX', $2, $2, 'A', 'video', 'verified')`, [m.id, "T" + m.bd]);
    await pool.query("select dela_profile_refresh($1, 'attorney')", [m.id]);
    assertEquals((await call("POST", "/documents/firm", m.token, { size: "2-5", practice_areas: ["Family law"], jurisdictions: "Texas", systems: { practice_management: ["Filevine"] }, roles: [{ name: "Attorney", kind: "attorney", person_id: m.id }, { name: "Receptionist", kind: "staff" }] })).body.ok, true);
  }
  org = (await one("select dela_side_org($1, 'attorney') o", [att.id])).o; otherOrg = (await one("select dela_side_org($1, 'attorney') o", [other.id])).o;
  assert(org && otherOrg && org !== otherOrg);
});

Deno.test("api: switch off. The draft is written from what the page sent, nothing about the audience is asked or saved, and the card's route is off", async () => {
  assert(!(await call("GET", "/me", att.token)).body.me.switches.chat_to_draft, "no flag in /me");
  const chat = await mkChat(att, TALK);
  quicks.length = 0;
  assertEquals((await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: chat, request_id: "off-1" })).body, { ok: false, reason: "feature_off" });
  assertEquals(quicks.length, 0, "Dela AI is not asked");
  draftAnswer = doc({ audience: "Intake specialist" }); drafts.length = 0;
  const r = (await draft(att, { from_chat: chat, text: "Me: ONLY WHAT THE PAGE SENT", quick_answers: [{ question: "Who is this document written for?", answer: "Outside service", how: "said" }] })).body;
  assertEquals([r.ok, r.from_chat, "c2d" in r], [true, true, false], JSON.stringify(r).slice(0, 300));
  assertEquals(drafts.length, 1);
  assertEquals(drafts[0].system.startsWith(draftSystem("sop", false)), true, "the instruction is the older one, word for word");
  assert(!drafts[0].system.includes("audience") && !drafts[0].system.includes("What the chat settled"));
  assert(drafts[0].user.includes("Material the attorney uploaded (already checked for client data and passwords; rewrite it to the standard):\nMe: ONLY WHAT THE PAGE SENT"), drafts[0].user.slice(-300));
  assert(!drafts[0].user.includes("What the chat settled") && !drafts[0].user.includes("Smith.ai") && !drafts[0].user.includes("Outside service"), "the chat's record and the quick answers are not read");
  const b = await saved(r.id);
  assert(!("audience" in b), "no audience is saved: " + JSON.stringify(b.audience));
  assertEquals(b.skipped, LABELS.map(([, l]) => l), "every question of the wizard counts as skipped, as before");
  // The interview is told nothing new
  chatAnswer = "You take the forms.\n\nPLAYBOOK: Website form intake | sop | HAVE: trigger | NA: none | OFFER: none | MODE: now | TOOLS: none | OPEN: none | RULES: none | READY: no\nQUESTION: Who calls back?";
  chats.length = 0;
  const c = (await call("POST", "/ai/chat/send", att.token, { content: "Help me build a playbook for how we answer website forms", request_id: "c2d-chat-off" })).body;
  assertEquals(c.ok, true, JSON.stringify(c).slice(0, 300));
  assert(chats.length > 0 && chats.every((x) => x.system.includes(BUILD_RULES) && !x.system.includes(BUILD_C2D) && !x.system.includes("Three more points for this interview")), "the interview rules are the older ones");
});

Deno.test("api: switch on. The interview gets its three more points and the older rules stay word for word", async () => {
  await setSwitch("everyone");
  assertEquals((await call("GET", "/me", att.token)).body.me.switches.chat_to_draft, true);
  chats.length = 0;
  const c = (await call("POST", "/ai/chat/send", att.token, { content: "Help me build a playbook for how we answer website forms", request_id: "c2d-chat-on" })).body;
  assertEquals(c.ok, true, JSON.stringify(c).slice(0, 300));
  assert(chats.length > 0 && chats.every((x) => x.system.includes(BUILD_RULES + BUILD_C2D)), "the three points follow the interview rules");
  for (const w of ["who will do the work", '"I will paste the link" and "I will add it later"', "Do not add more questions than these", "an outside service"]) assert(BUILD_C2D.includes(w), w);
});

let FIRST = "";
Deno.test("api: switch on. The draft is written from the chat's own record, with what the chat settled and each kind of quick answer", async () => {
  const chat = await mkChat(att, TALK);
  draftAnswer = doc({ audience: "Outside service" }); drafts.length = 0;
  const req = crypto.randomUUID();
  const body = { request_id: req, from_chat: chat, text: PAGE_TEXT, quick_answers: [
    { question: "What happens after the second unanswered call?", answer: "Send one email and close the lead after two business days.", how: "suggested" },
    { question: "Where is the booking link kept?", answer: "In the Filevine intake template, under Links.", how: "said" },
    { question: "Is there a target for forms that arrive after hours?", answer: "", how: "na" }] };
  const r = (await draft(att, body)).body;
  assertEquals([r.ok, r.c2d, r.from_chat, r.duplicate], [true, true, true, false], JSON.stringify(r).slice(0, 300));
  assertEquals(drafts.length, 1);
  const { system, user } = drafts[0];
  assert(system.includes(C2D_RULES.trim()) && system.startsWith(draftSystem("sop", false, C2D_RULES)), "the writer got the extra rules");
  assert(user.includes("The attorney described this work to Dela AI in a conversation") && !user.includes("Material the attorney uploaded"), "the material is named as a conversation");
  const at = (w: string) => { const i = user.indexOf(w); assert(i >= 0, "missing in what was sent: " + w + "\n" + user.slice(-2500)); return i; };
  at("What the chat settled:");
  assert(at("The attorney said these do not apply.") < at("- deadlines or time targets"), "the part that does not apply");
  at("- the rule: a firm call script");
  at("- Is there a target for forms that arrive after hours?");
  at("- the attorney approves every engagement");
  at("The tools the attorney named for this work: Filevine.");
  at("- Question: What happens after the second unanswered call?\n  Answer (the attorney chose Dela AI's suggestion as the firm's answer): Send one email and close the lead after two business days.");
  at("- Question: Where is the booking link kept?\n  Answer (the attorney's own words): In the Filevine intake template, under Links.");
  assert(at('Write each one as "[To confirm: the point]" exactly once') < at("- what the Filevine note should say"), "the open point");
  assert(at("What the chat settled:") < at('The conversation (the attorney is "Me"):') && at('The conversation (the attorney is "Me"):') < at("Me: Smith.ai answers our website forms."), "what was settled comes first, then the conversation");
  at("Me: Not applicable. They use their own greeting.");
  at("Dela AI: Noted, no firm script. What should the Filevine note say?");
  assertEquals(user.split("Me: Smith.ai answers our website forms.").length - 1, 1, "the conversation is there once, not also as the page sent it");
  const b = await saved(r.id);
  assertEquals(b.audience, "Outside service", "who the document is written for is saved");
  assertEquals(b.skipped, ["What done looks like", "Steps the attorney must decide or approve", "What goes wrong today"], "skipped follows the chat: what it has or what does not apply is not skipped");
  assertEquals((await call("GET", "/playbooks/get?id=" + r.id, att.token)).body.body.audience, "Outside service", "and the page gets it");
  assertEquals((await one("select count(*)::int n from playbooks where id = $1 and from_chat = $2", [r.id, chat])).n, 1, "the document keeps which chat it came from");
  FIRST = r.id;
  // A second click with the same request: the same document, no second one
  const n0 = (await one("select count(*)::int n from playbooks where org_id = $1", [org])).n;
  const again = (await draft(att, body)).body;
  assertEquals([again.ok, again.id, again.duplicate, again.c2d], [true, r.id, true, true], JSON.stringify(again).slice(0, 300));
  assertEquals((await one("select count(*)::int n from playbooks where org_id = $1", [org])).n, n0, "no second document");
});

Deno.test("api: a save from the page that does not carry the audience keeps it", async () => {
  const g = (await call("GET", "/playbooks/get?id=" + FIRST, att.token)).body;
  const { audience: _a, ...noAudience } = g.body;
  const sv = (await call("POST", "/playbooks/save", att.token, { id: FIRST, base_version: g.playbook.version, body: { ...noAudience, purpose: "Answer every website form the same way, every day." }, note: "Purpose" })).body;
  assertEquals(sv.ok, true, JSON.stringify(sv).slice(0, 300));
  assertEquals((await saved(FIRST)).audience, "Outside service");
  const g2 = (await call("GET", "/playbooks/get?id=" + FIRST, att.token)).body;
  const sv2 = (await call("POST", "/playbooks/save", att.token, { id: FIRST, base_version: g2.playbook.version, body: { ...g2.body, audience: "Paralegal" }, note: "Audience" })).body;
  assertEquals([sv2.ok, (await saved(FIRST)).audience], [true, "Paralegal"], "a save that carries one changes it");
});

Deno.test("api: an audience that is not on the list is saved empty; the member's own quick answer fills it when Dela AI says nothing", async () => {
  const chat = await mkChat(att, TALK);
  draftAnswer = doc({ audience: "Robot receptionist" });
  let r = (await draft(att, { from_chat: chat })).body;
  assertEquals([r.ok, r.c2d], [true, true], JSON.stringify(r).slice(0, 300));
  let b = await saved(r.id);
  assertEquals(["audience" in b, b.audience], [true, ""], "an unknown value is saved as empty");
  draftAnswer = doc();
  r = (await draft(att, { from_chat: chat, quick_answers: [{ question: "Who is this document written for?", answer: "outside service", how: "said" }] })).body;
  b = await saved(r.id);
  assertEquals(b.audience, "Outside service");
  r = (await draft(att, { from_chat: chat })).body;
  assertEquals((await saved(r.id)).audience, "", "nobody said: empty");
});

Deno.test("api: a chat longer than one draft can read keeps its latest messages", async () => {
  const long: Msg[] = Array.from({ length: 30 }, (_, i): Msg => [i % 2 ? "assistant" : "user", "MARK" + String(i + 1).padStart(2, "0") + " " + "word ".repeat(300), i % 2 ? { build: CARD } : undefined]);
  long.push(["user", "NEWEST ANSWER: after the second unanswered call, send one email."]);
  const chat = await mkChat(att, long);
  const pageSent = long.map(([r, c]) => (r === "user" ? "Me: " : "Dela AI: ") + c).join("\n\n");
  assert(pageSent.length > DRAFT_MATERIAL_MAX * 2 && !pageSent.slice(0, 20000).includes("NEWEST ANSWER"), "what the page sends loses the newest answer");
  draftAnswer = doc({ audience: "Outside service" }); drafts.length = 0;
  const r = (await draft(att, { from_chat: chat, text: pageSent.slice(0, 20000) })).body;
  assertEquals([r.ok, r.c2d], [true, true], JSON.stringify(r).slice(0, 300));
  const user = drafts[0].user;
  for (const w of ["Me: MARK01", "MARK29", "MARK30", "Me: NEWEST ANSWER: after the second unanswered call, send one email.", "The middle of the conversation is left out here for length", "What the chat settled:", "- what the Filevine note should say"]) assert(user.includes(w), "missing: " + w);
  assert(!user.includes("MARK12") && !user.includes("MARK15"), "the middle is what is left out");
  assert(user.indexOf("NEWEST ANSWER") > user.indexOf("MARK30"), "in order");
});

Deno.test("api: another member's chat is never read", async () => {
  const theirs = await mkChat(other, [["user", "THEIR PRIVATE PROCESS about payroll."], ["assistant", "Understood.", { build: build({ title: "Their payroll", open: ["THEIR OPEN POINT"] }) }]]);
  draftAnswer = doc({ audience: "Bookkeeper" }); drafts.length = 0;
  const r = (await draft(att, { from_chat: theirs, text: "Me: my own words about intake", quick_answers: [{ question: "Q?", answer: "QUICK WORDS", how: "said" }] })).body;
  assertEquals([r.ok, r.from_chat, "c2d" in r], [true, false, false], JSON.stringify(r).slice(0, 300));
  const { system, user } = drafts[0];
  assert(!user.includes("THEIR PRIVATE PROCESS") && !user.includes("THEIR OPEN POINT") && !user.includes("What the chat settled") && !user.includes("QUICK WORDS"), "nothing of the other chat, and the older path");
  assert(user.includes("Me: my own words about intake") && !system.includes("audience"));
  assert(!("audience" in await saved(r.id)));
  // Nor an id that is no chat at all
  const none = (await draft(att, { from_chat: crypto.randomUUID(), text: "Me: my own words about intake" })).body;
  assertEquals([none.ok, "c2d" in none], [true, false]);
  quicks.length = 0;
  assertEquals((await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: theirs, request_id: "nf-1" })).body, { ok: false, reason: "not_found" });
  assertEquals((await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: crypto.randomUUID(), request_id: "nf-2" })).body, { ok: false, reason: "not_found" });
  assertEquals(quicks.length, 0);
  assertEquals((await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: "not-an-id", request_id: "nf-3" })).status, 400);
});

Deno.test("api: quick answers over the setting are cut, bad ones dropped, and sensitive words are taken out as the route takes them out elsewhere", async () => {
  const max = Number((await one("select dela_setting_text('documents.chat.quick_answers_max', '') v")).v);
  assert(Number.isInteger(max) && max > 0, "the number comes from the setting");
  const chat = await mkChat(att, TALK);
  const many = Array.from({ length: max + 3 }, (_, i) => ({ question: "Quick question number " + (i + 1) + "?", answer: "Quick reply number " + (i + 1) + ".", how: "said" }));
  draftAnswer = doc({ audience: "Outside service" }); drafts.length = 0;
  let r = (await draft(att, { from_chat: chat, quick_answers: many })).body;
  assertEquals(r.ok, true, JSON.stringify(r).slice(0, 300));
  let user = drafts[0].user;
  assert(user.includes("Quick reply number " + max + ".") && !user.includes("Quick reply number " + (max + 1) + "."), "only the setting's number is read");
  drafts.length = 0;
  r = (await draft(att, { from_chat: chat, quick_answers: [{ question: "How do they sign in?", answer: "The password is Tr0ub4dor77 and the SSN on file is 123-45-6789.", how: "said" }, { question: "Bad kind?", answer: "DROPPED WORDS", how: "later" }, { answer: "NO QUESTION WORDS", how: "said" }, "JUST TEXT"] })).body;
  assertEquals(r.ok, true, JSON.stringify(r).slice(0, 300));
  user = drafts[0].user;
  assert(user.includes("- Question: How do they sign in?") && !user.includes("Tr0ub4dor77") && !user.includes("123-45-6789"), "the password and the number never reach Dela AI: " + user.slice(user.indexOf("How do they sign in"), user.indexOf("How do they sign in") + 300));
  assert(!user.includes("DROPPED WORDS") && !user.includes("NO QUESTION WORDS") && !user.includes("JUST TEXT"), "bad entries are dropped");
  assert(r.notices.some((n: string) => n.startsWith("Dela AI removed ") && n.includes("passwords, logins or account numbers")), "the member is told, as for any other answer: " + JSON.stringify(r.notices));
  // The same for the chat's own messages
  const leaky = await mkChat(att, [["user", "We log in with password: Hunter2secret and then open the form."], ["assistant", "Understood.", { build: build({ open: ["login is hunter2 for the portal"] }) }]]);
  drafts.length = 0;
  r = (await draft(att, { from_chat: leaky })).body;
  assert(r.ok && !drafts[0].user.includes("Hunter2secret") && !drafts[0].user.includes("login is hunter2"), drafts[0].user.slice(-600));
  // Without the setting no quick answer is read; the rest of the draft goes on
  const row = await one("select * from settings where key = 'documents.chat.quick_answers_max'");
  await pool.query("delete from settings where key = 'documents.chat.quick_answers_max'");
  try {
    drafts.length = 0;
    r = (await draft(att, { from_chat: chat, quick_answers: many })).body;
    assertEquals([r.ok, r.c2d], [true, true]);
    assert(!drafts[0].user.includes("Quick reply number 1.") && drafts[0].user.includes("What the chat settled:"), "no number in code stands in for the setting");
    quicks.length = 0;
    assertEquals((await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: chat, request_id: "noset-1" })).body, { ok: false, reason: "feature_off" }, "and the card is off");
    assertEquals(quicks.length, 0);
  } finally {
    await pool.query("insert into settings (key, value, label, section, unit, status, source, note) values ($1, $2, $3, $4, $5, $6, $7, $8)", [row.key, JSON.stringify(row.value), row.label, row.section, row.unit, row.status, row.source, row.note]);
  }
});

Deno.test("api: the quick answers card. Points read strictly, no Dela AI action for preparing it, and nothing counted when the answer cannot be used", async () => {
  const max = Number((await one("select dela_setting_text('documents.chat.quick_answers_max', '') v")).v);
  // What preparing the card costs is its own setting, 0 at release: no Dela AI action until Stacey decides
  const cost = Number(await valueOf("ai.credits.quick_answers"));
  assertEquals(cost, 0);
  const chat = await mkChat(att, TALK);
  quickAnswer = JSON.stringify({ points: [
    { question: "Where is the booking link kept?", choices: ["I will paste the link", "I will add it later"], suggest: "", kind: "where" },
    { question: "What should the Filevine note say?", choices: [], suggest: "The caller's name, the matter type and the consultation time.", kind: "open" },
    { question: "What is the deadline to answer under the court rule?", choices: [], suggest: "Within 30 days.", kind: "gap" },
    "not a point", { question: "" }, { suggest: "no question" },
    { question: "What is the client's name and case number?", suggest: "" },
    { question: "How is a wrong number handled?", choices: ["Close the lead", "Try the email", "Ask the attorney", "Skip", "A fifth choice"], suggest: "Close the lead as a wrong number.", kind: "gap" },
    { question: "How can anyone tell the intake is finished?", suggest: "The consultation is on the calendar.", kind: "gap" },
    { question: "Who can the receptionist ask?", suggest: "", kind: "gap" },
    { question: "One point too many?", suggest: "", kind: "gap" },
  ] });
  quicks.length = 0;
  let before = await credits(att);
  const r = (await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: chat, request_id: "qa-1" })).body;
  assertEquals(r.ok, true, JSON.stringify(r).slice(0, 300));
  assertEquals(await credits(att) - before, cost, "preparing the card uses no Dela AI action");
  assertEquals(Object.keys(r).sort(), ["ok", "points", "source"]);
  assertEquals(r.source, "lawfecta");
  assertEquals(r.points.length, max, "at most the setting's number");
  assertEquals(r.points.map((p: { id: string }) => p.id), Array.from({ length: max }, (_, i) => "q" + (i + 1)));
  assertEquals(r.points[0], { id: "q1", question: "What should the Filevine note say?", choices: [], suggest: "The caller's name, the matter type and the consultation time.", kind: "open" }, "the chat's open point first");
  assertEquals(r.points[1], { id: "q2", question: "Where is the booking link kept?", choices: ["I will paste the link", "I will add it later"], suggest: "", kind: "where" });
  assertEquals([r.points[2].question, r.points[2].suggest], ["What is the deadline to answer under the court rule?", ""], "no suggestion for a deadline or a court rule");
  assertEquals(r.points[3].choices, ["Close the lead", "Try the email", "Ask the attorney", "Skip"]);
  assert(!r.points.some((p: { question: string }) => /client's name|too many/.test(p.question)));
  // What Dela AI was sent: the marker, the number, what the chat settled and the conversation
  assertEquals(quicks.length, 1);
  assert(quicks[0].system.startsWith(QUICK_SYSTEM) && quicks[0].system.includes("You prepare the quick answers card."));
  for (const w of ["Name at most " + max + " points.", "- Open points: what the Filevine note should say", "- Parts the attorney said do not apply: deadlines or time targets", "- Rules the attorney said do not apply: a firm call script", "Me: Not applicable. They use their own greeting."]) assert(quicks[0].user.includes(w), "missing: " + w);
  // An answer that cannot be used: refused, and the action is given back
  for (const bad of ["no json at all", JSON.stringify({ questions: [] }), JSON.stringify({ points: "none" })]) {
    quickAnswer = bad; before = await credits(att);
    const f = (await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: chat, request_id: "qa-bad-" + crypto.randomUUID() })).body;
    assertEquals([f.ok, f.reason], [false, "ai_failed"], bad + " -> " + JSON.stringify(f));
    assertEquals(await credits(att) - before, 0, "nothing is counted for an answer Dela AI throws away");
  }
  // No points is a usable answer, and the page goes straight on to writing
  quickAnswer = JSON.stringify({ points: [] });
  assertEquals((await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: chat, request_id: "qa-none" })).body, { ok: true, points: [], source: "lawfecta" });
  // A chat with nothing from the member: no call, nothing counted
  const empty = await mkChat(att, []);
  quicks.length = 0; before = await credits(att);
  assertEquals((await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: empty, request_id: "qa-empty" })).body, { ok: true, points: [], source: "" });
  assertEquals([quicks.length, await credits(att) - before], [0, 0]);
  assertEquals((await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: chat })).status, 400, "a request needs its id");
  // With Dela AI help turned off the card says so and uses nothing
  await pool.query("update feature_switches set state = 'off' where key = 'ai_generation'");
  try {
    const off = (await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: chat, request_id: "qa-off" })).body;
    assertEquals(off.ok, false, JSON.stringify(off));
    assert(["ai_off", "ai_not_set_up"].includes(off.reason), off.reason);
  } finally {
    await pool.query("update feature_switches set state = 'everyone' where key = 'ai_generation'");
  }
});

// AI review of the step (Payments and limits 1 to 4, Tests 1)
Deno.test("api: preparing the card with no Dela AI actions left, past the day's free preparations, with a setting missing, and at a cost above 0", async () => {
  const chat = await mkChat(att, TALK);
  quickAnswer = JSON.stringify({ points: [{ question: "What should the Filevine note say?", choices: [], suggest: "", kind: "open" }] });
  const ask = async (id: string) => (await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: chat, request_id: id })).body;
  // No Dela AI actions left: the card still comes and nothing is counted; the draft itself is refused cleanly
  let back = await leave(att, 0);
  try {
    quicks.length = 0; drafts.length = 0;
    const before = await credits(att), fc = await freeChecks(att);
    const r = await ask("qa-zero");
    assertEquals([r.ok, r.points.length, r.source, quicks.length, await credits(att) - before, await freeChecks(att) - fc], [true, 1, "lawfecta", 1, 0, 1], JSON.stringify(r).slice(0, 300));
    const d = (await draft(att, { from_chat: chat })).body;
    assertEquals([d.ok, d.reason, drafts.length, await credits(att) - before], [false, "no_credits_left", 0, 0], JSON.stringify(d).slice(0, 300));
  } finally { await back(); }
  // The day's number of free preparations is used up: no card, Dela AI is not asked, and the page writes the draft at once
  const perDay = await valueOf("documents.chat.free_checks_per_day");
  await setValue("documents.chat.free_checks_per_day", await freeChecks(att));
  try {
    quicks.length = 0;
    const before = await credits(att), fc = await freeChecks(att);
    assertEquals([await ask("qa-cap"), quicks.length, await credits(att) - before, await freeChecks(att) - fc], [{ ok: true, points: [], source: "" }, 0, 0, 0]);
    // Another member has their own count
    const theirs = await mkChat(other, TALK);
    assertEquals((await call("POST", "/ai/chat/quick-answers", other.token, { chat_id: theirs, request_id: "qa-cap-other" })).body.points.length, 1);
  } finally { await setValue("documents.chat.free_checks_per_day", perDay); }
  // Either setting missing or not a whole number: the card is off, and no number in the code stands in for it
  for (const [key, bad] of [["ai.credits.quick_answers", null], ["ai.credits.quick_answers", "one"], ["ai.credits.quick_answers", 0.5], ["documents.chat.free_checks_per_day", null], ["documents.chat.free_checks_per_day", -3]] as Array<[string, unknown]>) {
    const keep = await valueOf(key);
    if (bad === null) await pool.query("update settings set key = $1 || '.gone' where key = $1", [key]); else await setValue(key, bad);
    try {
      quicks.length = 0;
      assertEquals([await ask("qa-noset-" + crypto.randomUUID()), quicks.length], [{ ok: false, reason: "feature_off" }, 0], key + " = " + JSON.stringify(bad));
    } finally { if (bad === null) await pool.query("update settings set key = $1 where key = $1 || '.gone'", [key]); else await setValue(key, keep); }
  }
  // A cost above 0 (Stacey's decision, not made yet): counted as any Dela AI call, given back when the answer cannot
  // be used, and skipped when the member's actions would not cover the card AND the draft that follows it
  const write = Number(await valueOf("ai.credits.playbook"));
  assert(write > 0);
  await setValue("ai.credits.quick_answers", 2);
  try {
    quicks.length = 0;
    let before = await credits(att), fc = await freeChecks(att);
    assertEquals([(await ask("qa-paid")).points.length, quicks.length, await credits(att) - before, await freeChecks(att) - fc], [1, 1, 2, 0], "with enough left the card is prepared and counted, and it is no free preparation");
    quickAnswer = "no json at all"; before = await credits(att);
    assertEquals([(await ask("qa-paid-bad")).reason, await credits(att) - before], ["ai_failed", 0], "an answer Dela AI throws away is given back");
    quickAnswer = JSON.stringify({ points: [{ question: "What should the Filevine note say?", choices: [], suggest: "", kind: "open" }] });
    back = await leave(att, 2 + write - 1);
    try {
      quicks.length = 0; drafts.length = 0; before = await credits(att);
      assertEquals([await ask("qa-lean"), quicks.length, await credits(att) - before], [{ ok: true, points: [], source: "" }, 0, 0], "not enough for both: no card and nothing counted");
      draftAnswer = doc({ audience: "Outside service" });
      const d = (await draft(att, { from_chat: chat })).body;
      assertEquals([d.ok, drafts.length, await credits(att) - before], [true, 1, write], "so the draft the member asked for is still written: " + JSON.stringify(d).slice(0, 200));
    } finally { await back(); }
    back = await leave(att, 2 + write);
    try {
      quicks.length = 0; before = await credits(att);
      assertEquals([(await ask("qa-both")).points.length, quicks.length, await credits(att) - before], [1, 1, 2], "exactly enough for both: prepared and counted");
    } finally { await back(); }
  } finally { await setValue("ai.credits.quick_answers", 0); }
  assertEquals([await valueOf("ai.credits.quick_answers"), await valueOf("documents.chat.free_checks_per_day")], [0, perDay]);
});

// Second AI review of the step (Tests 5, Payments and limits 3)
Deno.test("api: the same quick answers request sent again counts one free preparation and asks Dela AI once; a call where Dela AI could not be reached uses none up", async () => {
  const chat = await mkChat(att, TALK);
  quickAnswer = JSON.stringify({ points: [{ question: "What should the Filevine note say?", choices: [], suggest: "", kind: "open" }] });
  const ask = async (id: string) => (await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: chat, request_id: id })).body;
  quicks.length = 0;
  let before = await credits(att), fc = await freeChecks(att);
  const first = await ask("qa-twice");
  assertEquals([first.ok, first.points.length, quicks.length, await freeChecks(att) - fc], [true, 1, 1, 1], JSON.stringify(first).slice(0, 300));
  // The same request again (a dropped connection, or a script): one free preparation, not two, and no second call
  assertEquals([await ask("qa-twice"), await ask("qa-twice"), quicks.length, await freeChecks(att) - fc, await credits(att) - before],
    [{ ok: true, points: [], source: "" }, { ok: true, points: [], source: "" }, 1, 1, 0], "a repeat is answered without the card, so the page writes the draft at once");
  // Another request of the same chat, and the same request id on another chat, are requests of their own
  const chat2 = await mkChat(att, TALK);
  assertEquals([(await ask("qa-twice-b")).points.length, (await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: chat2, request_id: "qa-twice" })).body.points.length, quicks.length, await freeChecks(att) - fc], [1, 1, 3, 3]);
  // The AI provider is down: the member is told, and the free preparation is given back
  quickDown = true;
  try {
    quicks.length = 0; fc = await freeChecks(att); before = await credits(att);
    const down = await ask("qa-down");
    assertEquals([down.ok, down.reason, quicks.length >= 1, await freeChecks(att) - fc, await credits(att) - before], [false, "ai_failed", true, 0, 0], JSON.stringify(down).slice(0, 300));
    assert(down.code !== "bad_request", "the provider failed, it did not answer: " + JSON.stringify(down));
  } finally { quickDown = false; }
  // So the same request, sent again once Dela AI answers, gets its card and is counted then, once
  quicks.length = 0;
  const again = await ask("qa-down");
  assertEquals([again.ok, again.points.length, quicks.length, await freeChecks(att) - fc], [true, 1, 1, 1], JSON.stringify(again).slice(0, 300));
  // An answer Dela AI gave that cannot be used stays counted: the call was made (and a chat written to make every
  // answer unusable must not get past the day's number)
  quickAnswer = "no json at all"; quicks.length = 0; fc = await freeChecks(att);
  const bad = await ask("qa-unusable");
  assertEquals([bad.ok, bad.reason, bad.code, quicks.length, await freeChecks(att) - fc], [false, "ai_failed", "bad_request", 1, 1], JSON.stringify(bad).slice(0, 300));
  assertEquals([await ask("qa-unusable"), quicks.length, await freeChecks(att) - fc], [{ ok: true, points: [], source: "" }, 1, 1]);
});

// Step 142 fix 1 (Stacey 2026-12-23): "If they've brought their own key, the AI should run through that and they
// should be able to use it unlimited."
Deno.test("Fix (step 142 fix 1): on the member's own key the card is prepared past the day's number, on that key, with no free preparation and no Dela AI action; on Lawfecta's key the number still holds", async () => {
  const own = await member(3, "att_business", "Kay Keyholder");
  const chat = await mkChat(own, TALK);
  quickAnswer = JSON.stringify({ points: [{ question: "What should the Filevine note say?", choices: [], suggest: "", kind: "open" }] });
  const ask = async (id: string, more: Record<string, unknown> = {}) => (await call("POST", "/ai/chat/quick-answers", own.token, { chat_id: chat, request_id: id, ...more })).body;
  const usage = async () => Number((await one("select coalesce(sum(credits), 0)::int n from ai_usage where person_id = $1", [own.id])).n);
  const perDay = await valueOf("documents.chat.free_checks_per_day");
  await pool.query("update feature_switches set state = 'everyone' where key = 'byok'");
  // The day's number is already reached for everyone: 0 free preparations a day
  await setValue("documents.chat.free_checks_per_day", 0);
  try {
    // Without a key: capped, Dela AI is not asked
    quicks.length = 0; keysUsed.length = 0;
    assertEquals([await ask("own-nokey"), quicks.length, await freeChecks(own)], [{ ok: true, points: [], source: "" }, 0, 0]);
    const k = (await call("POST", "/ai/key", own.token, { provider: "openai", key: OWN, request_id: crypto.randomUUID() })).body;
    assertEquals(k.ok, true, JSON.stringify(k));
    assertEquals((await call("GET", "/ai", own.token)).body.mode, "own_key");
    // With the key: asked every time, on the member's key, nothing counted
    quicks.length = 0; keysUsed.length = 0;
    const before = await credits(own), u = await usage();
    for (const id of ["own-1", "own-2", "own-3"]) {
      const r = await ask(id);
      assertEquals([r.ok, r.points.length, r.source], [true, 1, "own_key"], id + ": " + JSON.stringify(r).slice(0, 300));
    }
    assertEquals(quicks.length, 3, "Dela AI was asked each time");
    assert(keysUsed.length === 3 && keysUsed.every((x) => x === OWN), "every call ran on the member's key, never on Lawfecta's: " + keysUsed.map((x) => x.slice(0, 12)).join(","));
    assertEquals([await freeChecks(own), await credits(own) - before, await usage() - u], [0, 0, 0], "no free preparation is taken and no Dela AI action is counted");
    // "Use Lawfecta's key this once" is Lawfecta's key, so the day's number holds again
    quicks.length = 0; keysUsed.length = 0;
    assertEquals([await ask("own-once", { lawfecta_once: true }), quicks.length, keysUsed.length, await freeChecks(own)], [{ ok: true, points: [], source: "" }, 0, 0, 0]);
    // With own keys switched off for everyone the member is on Lawfecta's key again
    await pool.query("update feature_switches set state = 'off' where key = 'byok'");
    quicks.length = 0;
    assertEquals([await ask("own-byok-off"), quicks.length], [{ ok: true, points: [], source: "" }, 0], "with own keys switched off the member is on Lawfecta's key and capped");
  } finally {
    await setValue("documents.chat.free_checks_per_day", perDay);
    await pool.query("update feature_switches set state = 'off' where key = 'byok'");
    await pool.query("update ai_keys set status = 'removed' where person_id = $1", [own.id]);
    await pool.query("update ai_prefs set mode = 'lawfecta' where person_id = $1", [own.id]);
  }
});

// AI review of the step (Tests 6): one person with both sides. The two sides never mix.
Deno.test("api: a chat from the same person's Freelancer side is never read on the Attorney side", async () => {
  await pool.query("select dela_ensure_side($1, 'freelancer', 'fl_free', 'staff_grant')", [att.id]);
  const mine = (await one("insert into ai_chats (person_id, side, title) values ($1, 'freelancer', 'My freelance process') returning id", [att.id])).id as string;
  for (const [role, content, meta] of [["user", "MY FREELANCER SIDE WORDS about invoicing my clients."], ["assistant", "Understood.", { build: build({ title: "Freelance invoicing", open: ["MY FREELANCER OPEN POINT"] }) }]] as Msg[])
    await pool.query("insert into ai_messages (chat_id, role, content, source, meta) values ($1, $2, $3, $4, $5)", [mine, role, content, role === "assistant" ? "lawfecta" : "", JSON.stringify(meta ?? {})]);
  assertEquals((await one("select count(*)::int n from ai_chats where id = $1 and person_id = $2 and side = 'freelancer'", [mine, att.id])).n, 1);
  quicks.length = 0;
  assertEquals((await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: mine, request_id: "side-1" })).body, { ok: false, reason: "not_found" });
  assertEquals(quicks.length, 0, "Dela AI is not asked");
  draftAnswer = doc({ audience: "Bookkeeper" }); drafts.length = 0;
  const r = (await draft(att, { from_chat: mine, text: "Me: my attorney side words about intake", quick_answers: [{ question: "Q?", answer: "QUICK WORDS", how: "said" }] })).body;
  assertEquals([r.ok, r.from_chat, "c2d" in r], [true, false, false], "the older path, with no c2d in the answer: " + JSON.stringify(r).slice(0, 300));
  const { system, user } = drafts[0];
  assert(!user.includes("MY FREELANCER SIDE WORDS") && !user.includes("MY FREELANCER OPEN POINT") && !user.includes("What the chat settled") && !user.includes("QUICK WORDS"), "nothing of the other side's chat");
  assert(user.includes("Me: my attorney side words about intake") && !system.includes("audience"));
  assertEquals((await one("select count(*)::int n from playbooks where id = $1 and from_chat is not null", [r.id])).n, 0, "and the document is not tied to that chat");
});

Deno.test("api: switch off again. Everything is as before, and a document that has an audience keeps it", async () => {
  await setSwitch("off");
  const chat = await mkChat(att, TALK);
  draftAnswer = doc({ audience: "Outside service" }); drafts.length = 0;
  const r = (await draft(att, { from_chat: chat, text: "Me: the page's words" })).body;
  assertEquals([r.ok, "c2d" in r], [true, false]);
  assert(drafts[0].user.includes("Me: the page's words") && !drafts[0].user.includes("What the chat settled"));
  assertEquals((await call("POST", "/ai/chat/quick-answers", att.token, { chat_id: chat, request_id: "off-2" })).body, { ok: false, reason: "feature_off" });
  assertEquals((await saved(FIRST)).audience, "Paralegal", "what was saved while it was on stays");
});

Deno.test("teardown", async () => {
  for (const w of switchesWas) await pool.query("update feature_switches set state = $2 where key = $1", [w.key, w.state]);
  await pool.end();
});
