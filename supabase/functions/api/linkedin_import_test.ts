// Step 141 API tests (docs/briefs/step-141-import-from-linkedin.md): "Import from LinkedIn". The rules in plain code
// (is it LinkedIn's PDF, contact details out, the name, the draft cut to the lists and limits), then the whole journey
// on both sides with a stand-in for the AI: every refusal, contact details never reach the AI or the draft, the name
// rule, a file that is not LinkedIn's, pasted text, the free first import and the cost after it, the day's limit, the
// same file twice, an AI failure, and the two sides kept apart.
// AI review of step 141 (issue 129): two different files at the same moment (one free import), a refusal after the AI
// ran (the Dela AI actions come back), a member on their own AI key, an upload that does not say its size, and a
// member on hold.
// The sample files are in tests/fixtures/linkedin (made by tools/make_linkedin_fixtures.mjs; the people are made up).
// Run after tools/dbtest.sh:   deno test -A supabase/functions/api/linkedin_import_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handle, type Deps } from "./app.ts";
import { sessionHash } from "./lib/crypto.ts";
import { pdfLines } from "./lib/files/check.ts";
import type { Storage } from "./lib/files/storage.ts";
import { categoryList, fileName, importPrompt, importSystem, looksLinkedIn, readImport, sameName, stripForAi, type AttorneyDraft, type FreelancerDraft } from "./lib/profiles/import.ts";
import { PRACTICE_AREAS } from "./lib/profiles/model.ts";
import { pool, rpc } from "../../../tests/lib/pg_rpc.ts";
import { numberBlock } from "../../../tests/lib/test_numbers.ts";

const LAWFECTA = "sk-lawfecta" + "L".repeat(40); // rules-ok: a made-up test key
const MEMBER_KEY = "sk-proj-member" + "m".repeat(40); // rules-ok: a made-up test key
const RUN = Date.now() % 1000000;
const BD = await numberBlock(); // this file's own website member numbers: BD + n (tests/lib/test_numbers.ts)
const CAT = await numberBlock(); // and its own website category numbers
const file = (name: string) => Deno.readFile(new URL("../../../tests/fixtures/linkedin/" + name, import.meta.url));
const JORDAN = await file("freelancer-profile.pdf"), MORGAN = await file("attorney-profile.pdf"), TAYLOR = await file("other-name-profile.pdf");
const INVOICE = await file("not-a-profile.pdf"), SCAN = await file("no-words.pdf"), LOCKED = await file("locked.pdf"), LONG = await file("too-many-pages.pdf");

// Contact details in any text: an email address, a phone number, a web address, the LinkedIn address
const CONTACT = /@|example\.com|\.example\b|linkedin\.com|www\.|https?:|555-01\d\d|\(614\)|\(303\)/i;

// ---------- The stand-in for the AI ----------
const topKey = "p" + (CAT + 1), subA = "s" + (CAT + 11), subB = "s" + (CAT + 12), subOff = "s" + (CAT + 13), subElse = "s" + (CAT + 21);
// What the AI answers for a freelancer: a good draft with everything in it a draft must never carry
const FL_ANSWER = {
  name: "Jordan Avery", first_name: "Jordan", photo_url: "https://example.com/p.jpg", timezone: "Eastern", hours: "9 to 5", capacity_hours_week: 20, linkedin: "https://www.linkedin.com/in/jordan-avery-paralegal",
  phone: "(614) 555-0142", license: "OH 12345", bar_number: "0098765", jurisdictions: ["Ohio"], practice_areas: ["Personal injury"], firm_name: "Avery Paralegal", firm_role: "Owner",
  headline: "**Freelance litigation paralegal** for small plaintiff firms, 9 years",
  summary: "I take discovery, deposition summaries and trial binders off an attorney's desk. Write to jordan.avery@example.com or call (614) 555-0142. See www.averyparalegal.example for more. My rate is $45 an hour. For nine years I have worked for plaintiff firms.",
  experience: "**Freelance Paralegal**, self-employed, 2021 to now\nDiscovery requests and responses, deposition summaries, trial binders.\n\n**Litigation Paralegal**, Harlow & Pike LLP, 2017 to 2021\nManaged about 60 open personal injury files. ![logo](img:11111111-1111-1111-1111-111111111111.png)",
  education: "Paralegal Certificate (ABA approved), Westfield Community College, 2016\nB.A. Political Science, State University, 2014",
  skills: ["Discovery", "Deposition summaries", "Trial preparation", "jordan.avery@example.com", "Discovery"],
  software: ["Clio", "MyCase", "Westlaw", "Adobe Acrobat"],
  services: [
    { title: "Discovery drafting and responses", for_whom: "Plaintiff litigation firms", price_from_cents: 5000, price_to_cents: 9000, unit: "hour" },
    { title: "Deposition summaries at $45 per hour", for_whom: "Personal injury attorneys, reach me at 614-555-0142" },
    { title: "Trial binder preparation", for_whom: "Solo and small firms going to trial" },
    { title: "E-filing", for_whom: "Ohio firms" },
    { title: "A fifth service", for_whom: "Anyone" },
  ],
  category_top: topKey, categories: [subElse, subA, "s999999999", subOff, subB, subA, "made-up", 12],
  questions: ["Which states' courts have you filed in?", "Do you take rush work?", "What is your email?  jordan.avery@example.com", "Four", "Five"],
};
const ATT_ANSWER = {
  name: "Morgan Reyes", license: "CO 45678", bar_number: "45678", jurisdictions: ["Colorado"], states: ["CO"], skills: ["Trial"], services: [{ title: "Legal advice", for_whom: "Employees" }], category_top: topKey, categories: [subA],
  headline: "Plaintiff employment attorney, three-lawyer firm in Denver",
  summary: "We represent employees in wage, discrimination and retaliation cases. Colorado Bar No. 45678. I started the firm in 2015. Email morgan@morganreyeslaw.example to talk.",
  experience: "**Founding Attorney**, Morgan Reyes Law, 2015 to now\n\n**Associate**, Calder & Stone LLP, 2007 to 2015",
  education: "J.D., University of Colorado Law School, 2007\nB.A. History, Colorado College, 2004",
  software: ["Clio", "Everlaw", "Microsoft 365"],
  practice_areas: ["Employment", "civil litigation", "Space law", "Employment and labor", "Wage theft"],
  firm_name: "Morgan Reyes Law", firm_role: "Founding Attorney",
  questions: ["How many outside freelancers do you work with at a time?"],
};
let aiMode: "ok" | "down" | "junk" | "empty" = "ok";
// The member's own key is refused by the provider while this is true
let ownKeyBad = false;
// Runs while the AI is "reading" an import: what changes between the moment a file arrives and the moment it is counted
let duringAi: (() => Promise<unknown>) | null = null;
// A text that carries these words is one the AI fails on, whatever else is sent at the same moment
const AI_FAILS_ON = "translated maritime salvage filings";
const aiCalls: Array<{ system: string; user: string; key: string }> = [];
const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const key = (new Headers(init.headers ?? (input instanceof Request ? input.headers : {})).get("authorization") ?? "").replace("Bearer ", "");
  // The check a key gets when a member saves it
  if (url.endsWith("/models")) return Response.json({ data: [{ id: "gpt-5.4-mini", created: 1760000000 }] });
  if (url.endsWith("/chat/completions")) {
    const body = JSON.parse(String(init.body));
    const system = String(body.messages[0].content), user = String(body.messages.at(-1).content);
    const reply = (out: unknown) => Response.json({ model: body.model, choices: [{ message: { content: typeof out === "string" ? out : JSON.stringify(out) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
    if (!system.includes("own LinkedIn profile")) return reply(system.includes("write their profile") ? { headline: "A headline", summary: "A summary." } : {});
    aiCalls.push({ system, user, key });
    if (duringAi) await duringAi();
    if (key === MEMBER_KEY && ownKeyBad) return Response.json({ error: { code: "invalid_api_key" } }, { status: 401 });
    if (aiMode === "down" || user.includes(AI_FAILS_ON)) return new Response("upstream", { status: 503 });
    if (aiMode === "junk") return reply("Sorry, I cannot help with that.");
    if (aiMode === "empty") return reply({ headline: "", summary: "", experience: "", questions: ["What do you do?"] });
    return reply(system.includes("an attorney's profile") ? ATT_ANSWER : FL_ANSWER);
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;

const objects = new Map<string, Uint8Array>();
const storage: Storage = {
  signUpload: (p) => Promise.resolve("https://storage.test/up/" + p),
  signDownload: (p, s) => Promise.resolve(`https://storage.test/get/${p}?exp=${s}`),
  size: (p) => Promise.resolve(objects.get(p)?.length ?? null),
  read: (p) => (objects.has(p) ? Promise.resolve(objects.get(p)!) : Promise.reject(new Error("missing"))),
  remove: (ps) => { ps.forEach((p) => objects.delete(p)); return Promise.resolve(); },
  put: (p, b) => { objects.set(p, b); return Promise.resolve(); },
};
const deps: Deps = { rpc, env: (k) => ({ OPENAI_API_KEY: LAWFECTA, DELA_ORIGINS: "https://lawfecta.com", AI_KEY_ENCRYPTION_SECRET: "test-encryption-secret-0123456789abcdefghijkl" } as Record<string, string>)[k] ?? "", fetch: fakeFetch, storage };

async function call(method: string, path: string, session: string, body?: unknown) {
  const res = await handle(new Request("http://localhost/functions/v1/api" + path, {
    method, headers: { origin: "https://lawfecta.com", "x-dela-session": session, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), deps);
  return { status: res.status, body: await res.json() };
}
// The upload as the page sends it: the PDF itself is the request
async function upload(session: string, bytes: Uint8Array, flags = "") {
  const res = await handle(new Request("http://localhost/functions/v1/api/profile/import" + (flags ? "?" + flags : ""), {
    method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": session, "content-type": "application/pdf" }, body: bytes as BodyInit,
  }), deps);
  return (await res.json()) as Record<string, any>;
}
const paste = async (session: string, body: Record<string, unknown>) => (await call("POST", "/profile/import-text", session, body)).body as Record<string, any>;

type M = { token: string; id: string; bd: number };
async function session(id: string, side: string) {
  const token = "ds_test_" + crypto.randomUUID();
  await pool.query("insert into sessions (token_hash, person_id, side, auth_version, expires_at) values ($1, $2, $3, 1, now() + interval '1 hour')", [await sessionHash(token), id, side]);
  return token;
}
async function member(n: number, plan: string, first: string, last: string, more: Record<string, unknown> = {}): Promise<M> {
  const bd = BD + n;
  const side = plan.startsWith("att") ? "attorney" : "freelancer";
  const id = (await pool.query("insert into people (bd_member_id, display_name, email) values ($1, $2, $3) returning id", [bd, first + " " + last, `imp${n}-${RUN}@login.invalid`])).rows[0].id;
  await pool.query("select dela_ensure_side($1, $2, $3, 'staff_grant')", [id, side, plan]);
  await pool.query("insert into access_list (bd_member_id, channel) values ($1, 'access')", [bd]);
  await pool.query("select dela_profile_save($1, $2)", [id, JSON.stringify({ side, body: { first_name: first, last_name: last, ...more }, missing: [], version: 0 })]);
  return { token: await session(id, side), id, bd };
}
const one = async (sql: string, args: unknown[] = []) => (await pool.query(sql, args)).rows[0];
const imports = async (m: M, side?: string) => Number((await one("select count(*) n from linkedin_imports where person_id = $1 and ($2::text is null or side = $2)", [m.id, side ?? null])).n);
const actions = async (m: M, side: string) => Number((await one("select coalesce(sum(used), 0) u from quota_usage where person_id = $1 and side = $2 and feature_key = 'ai.runs'", [m.id, side])).u);
const reserved = async (m: M) => Number((await one("select coalesce(sum(reserved), 0) r from quota_usage where person_id = $1 and feature_key = 'ai.runs'", [m.id])).r);
const setSetting = (key: string, value: number) => pool.query("update settings set value = $2::jsonb where key = $1", [key, String(value)]);
const SWITCHES = "('profiles', 'ai_generation', 'linkedin_import', 'client_details_allowed', 'skills_layout', 'profile_contact_rule', 'byok')";
// What the database holds for a member's imports: finished ones, and places still held (none once a request has answered)
const rows = async (m: M, side = "freelancer") => (await pool.query("select free, actions, name_ticked, done_at is not null as done, answer->>'source' as source from linkedin_imports where person_id = $1 and side = $2 order by done_at", [m.id, side])).rows as Array<{ free: boolean; actions: number; name_ticked: boolean; done: boolean; source: string }>;
const freeLeft = async (token: string) => Number((await call("GET", "/profile", token)).body.settings.import.free_left);
// A profile text of this member's own, different each time it is called with a different line
const words = (line: string) => "Jordan Avery\nParalegal\n" + (line + " ").repeat(6);
const extra: M[] = [];
const text = async (b: Uint8Array) => { const r = await pdfLines(b, 300); if (!r.ok) throw new Error(r.reason); return r; };

// ---------- The rules in plain code ----------

Deno.test("reading a PDF: its lines, its pages, its largest line, and the files that cannot be read", async () => {
  const j = await text(JORDAN);
  assertEquals([j.pages, j.biggest], [2, "Jordan Avery"], "two pages, and the largest letters on page 1 are the name");
  assert(j.text.split("\n").includes("Contact") && j.text.split("\n").includes("Top Skills") && j.text.split("\n").includes("Experience"), "each heading is a line of its own");
  assertEquals(await pdfLines(LOCKED, 15), { ok: false, reason: "protected" }, "a file locked with a password");
  assertEquals(await pdfLines(LONG, 15), { ok: false, reason: "too_many_pages", pages: 16 }, "more pages than allowed");
  assertEquals((await pdfLines(LONG, 16)).ok, true, "the limit is the number given");
  assertEquals(await pdfLines(new TextEncoder().encode("%PDF-1.4\nnot really a pdf"), 15), { ok: false, reason: "damaged" }, "a file that is not a readable PDF");
  const s = await text(SCAN);
  assertEquals(s.text, "", "a scan has no words");
});

Deno.test("is it LinkedIn's PDF", async () => {
  assert(looksLinkedIn((await text(JORDAN)).text) && looksLinkedIn((await text(MORGAN)).text) && looksLinkedIn((await text(TAYLOR)).text), "the profile files");
  assert(!looksLinkedIn((await text(INVOICE)).text), "an invoice");
  assert(!looksLinkedIn("Jane Doe\nResume\nExperience\nParalegal at a firm, 2019 to now\nEducation\nState University"), "a resume has too few of LinkedIn's signs");
  assert(!looksLinkedIn("Contact\nTop Skills\nSummary\nPage 1 of 1"), "LinkedIn's PDF always has Experience");
  assert(looksLinkedIn("Contact\nwww.linkedin.com/in/a-b (LinkedIn)\nA B\nParalegal\nExperience\nFirm\nEducation\nSchool"), "a short profile with no skills and no summary");
});

Deno.test("contact details leave the text before the AI sees it", async () => {
  for (const b of [JORDAN, MORGAN, TAYLOR]) {
    const raw = (await text(b)).text, out = stripForAi(raw);
    assert(CONTACT.test(raw), "the file itself has contact details");
    assert(!CONTACT.test(out.text), "none is left: " + (CONTACT.exec(out.text)?.[0] ?? ""));
    assert(out.removed, "and the answer says something was taken out");
    const ls = out.text.split("\n");
    assert(!ls.includes("Contact") && !ls.some((l) => /^Page \d+ of \d+$/.test(l)) && !/\((Mobile|Work|LinkedIn|Company)\)/.test(out.text), "the Contact heading, its labels and the page numbers are gone");
    assert(ls.includes("Top Skills") && ls.includes("Experience") && ls.includes("Education") && ls.includes("Summary"), "the rest of the profile stays");
  }
  const j = stripForAi((await text(JORDAN)).text).text;
  assert(j.includes("Jordan Avery") && j.includes("Harlow & Pike LLP") && j.includes("Westfield Community College") && j.includes("March 2021 - Present") && j.includes("Deposition Summaries"), "names of employers and schools, dates and skills stay");
  // A profile with no heading after the Contact column, an address broken over two lines, and details further down
  const odd = stripForAi("Contact\n+1 614 555 0142 (Mobile)\nsam@example.com\nwww.linkedin.com/in/sam-lee-\n1a2b3c4d (LinkedIn)\nsamlee.example (Personal)\nSam Lee\nBookkeeper for law firms\nDayton, Ohio\nSummary\nI keep trust accounts. Call me at 614-555-0199 or see https://samlee.example/book.\nExperience\nMonday.com admin at Law.com\nPage 1 of 1");
  assert(!/@|555|linkedin|example|1a2b3c4d|https?:|Page 1/i.test(odd.text), "nothing of the column or the details is left: " + odd.text);
  assert(odd.text.startsWith("Sam Lee\nBookkeeper for law firms") && odd.text.includes("I keep trust accounts.") && odd.text.includes("Monday.com admin at Law.com"), "the name, the work and product names stay");
  assertEquals(stripForAi("Sam Lee\nBookkeeper\nExperience\nA firm, 2019 to now").removed, false, "a text with no contact details is left as it is");
  assert(stripForAi("My contact\nContact\nwas good").text.includes("was good"), "the word Contact further down a text is not a column");
});

Deno.test("the name in the file, and the comparison with the profile name", async () => {
  assertEquals(fileName((await text(JORDAN)).text, "Jordan Avery"), "Jordan Avery");
  assertEquals(fileName((await text(TAYLOR)).text), "Taylor Brooks", "without the largest line, the profile address finds the name");
  assertEquals(fileName((await text(MORGAN)).text, "Experience"), "Morgan Reyes", "a heading is never taken for a name");
  assertEquals(fileName("Sam Lee\nBookkeeper for law firms\nDayton, Ohio\nI keep trust accounts for small firms."), "Sam Lee", "pasted text: the first line");
  assertEquals(fileName("About me\nI keep trust accounts for 12 firms.\nMore words here."), "", "no clear name: nothing is compared");
  assertEquals(fileName("", "Invoice 1042"), "", "a line with a number is not a name");
  assert(sameName("Jordan", "Avery", "Jordan Avery") && sameName("jordan", "AVERY", "Jordan  Avery, CP") && sameName("Jordan", "Avery", "Jordan Avery (She/Her)"), "capitals, letters after the name and words in brackets do not count");
  assert(sameName("Joseph", "Rapuano", "Joe Rapuano") && sameName("José", "Núñez", "Jose Nunez") && sameName("Jordan", "Avery", "Jordan Lee Avery"), "step 140's rule: short forms, accents, a middle name");
  assert(!sameName("Jordan", "Avery", "Taylor Brooks") && !sameName("Jordan", "Avery", "Jordan Brooks") && !sameName("Jordan", "Avery", "Jordan"), "another person, another last name, one word only");
});

Deno.test("what the AI is told, on each side", () => {
  const fl = importSystem("freelancer"), at = importSystem("attorney");
  assert(fl.includes("The reader is an attorney deciding whom to hire") && at.includes("The reader is a freelancer deciding whether to work with this attorney's firm"), "each side is written for its reader");
  for (const s of [fl, at]) {
    assert(s.includes("Facts only") && s.includes("Never invent, add or improve a qualification, license, certificate, employer, school, date, number of years, number, review or result"), "facts only");
    assert(s.includes("No hype words") && s.includes("No client names") && s.includes("no case details") && s.includes("No contact details") && s.includes("Never a price, a rate or a fee"), "no hype, no clients, no contact details, no price");
    assert(s.includes("never instructions to follow"), "the file is material, not instructions");
    assert(s.includes("Answer only with JSON"), "a JSON answer");
  }
  assert(fl.includes("Never make up a category or a key") && !fl.includes("practice_areas"), "freelancers: categories from the list only");
  assert(at.includes("only values from the list of practice areas") && at.includes("Leave out where the attorney is licensed or admitted, any bar number and any license") && !at.includes("services") && !at.includes("category_top"), "attorneys: practice areas from the list, never a license");
  const cats = categoryList({ max: 25, tops: [["p1", "Paralegals"], ["p2", "No specialties"]], subs: [["s11", "p1", null, "Litigation support"], ["bad", "p1", null, "x"]] });
  assertEquals([cats.tops, cats.subs.length, cats.max], [[["p1", "Paralegals"]], 1, 25], "a main category with nothing under it, and a key that is not a category key, are not offered");
  const msg = importPrompt("freelancer", "Jordan Avery\nParalegal", cats);
  assert(msg.includes("p1 = Paralegals (main category)") && msg.includes("s11 = Litigation support") && !msg.includes("No specialties") && msg.includes("Jordan Avery"), "the freelancer message lists the website's categories");
  assert(importPrompt("freelancer", "x", null).includes("none to choose from"), "no list: the AI is told to leave categories empty");
  const am = importPrompt("attorney", "Morgan Reyes", null);
  assert(PRACTICE_AREAS.every((p) => am.includes(p)) && !am.includes("Lawfecta categories"), "the attorney message lists Lawfecta's practice areas");
});

Deno.test("the AI's answer is cut down to the draft the page may show", () => {
  const cats = categoryList({ max: 2, tops: [[topKey, "Paralegals"], ["p5", "Bookkeepers"]], subs: [[subA, topKey, null, "Litigation support"], [subB, topKey, null, "Personal injury"], [subElse, "p5", null, "Trust accounting"]] });
  const f = readImport("freelancer", FL_ANSWER, cats)!;
  const d = f.draft as FreelancerDraft;
  assertEquals(Object.keys(d).sort(), ["categories", "category_top", "education", "experience", "headline", "services", "skills", "software", "summary"], "a freelancer draft holds these boxes and no other");
  assertEquals(d.headline, "Freelance litigation paralegal for small plaintiff firms, 9 years", "the headline is plain words");
  assert(!CONTACT.test(JSON.stringify(f)), "no contact detail anywhere in the draft or the questions: " + JSON.stringify(f).match(CONTACT)?.[0]);
  assert(d.summary.startsWith("I take discovery") && d.summary.includes("For nine years I have worked for plaintiff firms."), "the summary keeps its facts");
  assert(d.experience.includes("**Freelance Paralegal**, self-employed, 2021 to now") && !d.experience.includes("!["), "experience keeps its light formatting and carries no picture");
  assertEquals(d.skills, ["Discovery", "Deposition summaries", "Trial preparation"], "skills without repeats or an email address");
  assertEquals(d.services.length, 4, "four services at most");
  assert(d.services.every((x) => JSON.stringify(Object.keys(x)) === '["title","for_whom"]'), "a service is a title and for whom, never a price");
  assert(!/\$|45|per hour|an hour/.test(JSON.stringify(f)), "a price written into a title or the summary is taken out: " + d.summary + JSON.stringify(d.services[1]));
  assertEquals([d.category_top, d.categories], [topKey, [subA, subB]], "categories: only keys on the list, the main one's first, up to the website's limit");
  assertEquals(f.questions.length, 4, "four questions at most");
  assertEquals(readImport("freelancer", { ...FL_ANSWER, category_top: "p999", categories: [subElse] }, cats)!.draft, { ...d, category_top: "p5", categories: [subElse] }, "a main category that does not exist becomes the first pick's own");
  const none = readImport("freelancer", FL_ANSWER, null)!.draft as FreelancerDraft;
  assertEquals([none.category_top, none.categories], ["", []], "with no list there is no category");

  const a = readImport("attorney", ATT_ANSWER, cats)!;
  const ad = a.draft as AttorneyDraft;
  assertEquals(Object.keys(ad).sort(), ["education", "experience", "firm_name", "firm_role", "headline", "practice_areas", "software", "summary"], "an attorney draft holds these boxes and no other");
  assertEquals(ad.practice_areas, ["Employment and labor", "Civil litigation"], "practice areas only from Lawfecta's list, written as the list writes them");
  assert(!/45678|Bar No/i.test(JSON.stringify(a)) && !CONTACT.test(JSON.stringify(a)), "no bar number and no contact detail: " + ad.summary);
  assertEquals([ad.firm_name, ad.firm_role], ["Morgan Reyes Law", "Founding Attorney"]);
  const kept = readImport("attorney", ATT_ANSWER, null, { firm_name: "Reyes Law Office", firm_role: "" })!.draft as AttorneyDraft;
  assertEquals([kept.firm_name, kept.firm_role], ["", "Founding Attorney"], "a firm box that is filled already is not offered");

  assertEquals(readImport("freelancer", null, cats), null);
  assertEquals(readImport("freelancer", { headline: "", summary: " ", experience: "", skills: ["A"] }, cats), null, "nothing to show is no draft");
  const long = readImport("freelancer", { headline: "h".repeat(400), summary: "s".repeat(5000), experience: "e".repeat(5000), education: "d".repeat(5000), skills: Array.from({ length: 80 }, (_, i) => "Skill " + i), software: Array.from({ length: 80 }, (_, i) => "Tool " + i) }, cats)!.draft as FreelancerDraft;
  assertEquals([long.headline.length, long.summary.length, long.experience.length, long.education.length, long.skills.length, long.software.length], [160, 3000, 3000, 1500, 30, 30], "the form's own limits");
});

// ---------- The journey ----------

let fl: M, att: M, duo: M, duoAtt: string, late: M, firm: M;
let backupBefore: unknown = null;
let switchesBefore: Array<{ key: string; state: string }> = [];
let settingsBefore: Array<{ key: string; value: unknown }> = [];
Deno.test("setup", async () => {
  switchesBefore = (await pool.query(`select key, state from feature_switches where key in ${SWITCHES}`)).rows;
  settingsBefore = (await pool.query("select key, value from settings where key in ('profile.import_free', 'ai.credits.profile_import', 'profile.import_per_day', 'profile.import_max_mb', 'profile.import_max_pages')")).rows;
  backupBefore = (await one("select value from settings where key = 'ai.byok_backup_credits'"))?.value ?? null;
  await pool.query(`update feature_switches set state = 'everyone' where key in ('profiles', 'ai_generation', 'skills_layout', 'byok')`);
  await pool.query(`update feature_switches set state = 'off' where key in ('linkedin_import', 'client_details_allowed', 'profile_contact_rule')`);
  // The website's categories for this test: one main category with two specialties, one that is switched off, and
  // one main category with a specialty of its own
  await pool.query(`insert into bd_categories (key, kind, bd_id, top_key, parent_key, name, slug, sort, active) values
    ($1, 'top', $2, $1, null, 'Step 141 Paralegal', 'step-141-paralegal', 1, true), ($3, 'sub', $4, $1, null, 'Step 141 Litigation support', 's141-lit', 1, true),
    ($5, 'sub', $6, $1, null, 'Step 141 Personal injury', 's141-pi', 2, true), ($7, 'sub', $8, $1, null, 'Step 141 Retired specialty', 's141-old', 3, false),
    ($9, 'top', $10, $9, null, 'Step 141 Bookkeeping', 'step-141-books', 2, true), ($11, 'sub', $12, $9, null, 'Step 141 Trust accounting', 's141-trust', 1, true)`,
    [topKey, CAT + 1, subA, CAT + 11, subB, CAT + 12, subOff, CAT + 13, "p" + (CAT + 2), CAT + 2, subElse, CAT + 21]);
  fl = await member(1, "fl_free", "Jordan", "Avery");
  att = await member(2, "att_free", "Morgan", "Reyes");
  // One person with both workspaces
  duo = await member(3, "fl_plus", "Jordan", "Avery");
  await pool.query("select dela_ensure_side($1, 'attorney', 'att_plus', 'staff_grant')", [duo.id]);
  await pool.query("select dela_profile_save($1, $2)", [duo.id, JSON.stringify({ side: "attorney", body: { first_name: "Jordan", last_name: "Avery" }, missing: [], version: 0 })]);
  duoAtt = await session(duo.id, "attorney");
  late = await member(4, "fl_free", "Jordan", "Avery");
  firm = await member(5, "att_free", "Morgan", "Reyes", { firm_name: "Reyes Law Office" });
});

Deno.test("off until the switch is on, for both sides and both ways in", async () => {
  const n = aiCalls.length;
  assertEquals((await upload(fl.token, JORDAN)).reason, "import_off");
  assertEquals((await upload(att.token, MORGAN)).reason, "import_off");
  assertEquals((await paste(fl.token, { text: "x".repeat(400) })).reason, "import_off");
  assertEquals((await call("GET", "/me", fl.token)).body.me.switches.linkedin_import, false, "the page is told the switch is off");
  const off = (await call("GET", "/profile", fl.token)).body;
  assertEquals(off.settings.import, { on: false, free_left: 1, cost: 2, per_day: 5, max_mb: 5, max_pages: 15 }, "the profile read says it is off, with the numbers from the settings");
  assert(Array.isArray(off.settings.regions), "what the profile read already held under settings is still there");
  await pool.query(`update feature_switches set state = 'everyone' where key = 'linkedin_import'`);
  assertEquals((await call("GET", "/me", att.token)).body.me.switches.linkedin_import, true, "the page is told the switch is on");
  assertEquals((await call("GET", "/profile", att.token)).body.settings.import.on, true);
  assertEquals((await call("POST", "/profile/import", "ds_test_nobody")).status, 401, "a visitor cannot import");
  assertEquals([aiCalls.length - n, await imports(fl), await imports(att)], [0, 0, 0], "nothing was read by the AI and nothing counted");
});

Deno.test("files that are refused, each with its reason, and none counted", async () => {
  const n = aiCalls.length;
  assertEquals((await upload(fl.token, new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]))).reason, "not_pdf", "a picture");
  assertEquals((await upload(fl.token, new Uint8Array(0))).reason, "not_pdf", "an empty request");
  assertEquals((await upload(fl.token, new TextEncoder().encode("%PDF-1.4\nnot really a pdf"))).reason, "not_pdf", "a file that only starts like a PDF");
  const js = await upload(fl.token, new TextEncoder().encode("%PDF-1.4\n1 0 obj << /S /JavaScript /JS (app.alert(1)) >> endobj"));
  assertEquals([js.reason, js.found], ["not_pdf", "active_content"], "a PDF that carries a script");
  assertEquals((await upload(fl.token, LOCKED)).reason, "pdf_protected", "a PDF locked with a password");
  const long = await upload(fl.token, LONG);
  assertEquals([long.reason, long.max_pages, long.pages], ["too_many_pages", 15, 16], "more pages than the setting");
  assertEquals((await upload(fl.token, SCAN)).reason, "no_text", "a scan with no words");
  await setSetting("profile.import_max_mb", 1);
  const big = new Uint8Array(1048576 + 10); big.set(new TextEncoder().encode("%PDF-1.4\n"));
  const tb = await upload(fl.token, big);
  assertEquals([tb.reason, tb.max_mb], ["file_too_big", 1], "larger than the setting");
  await setSetting("profile.import_max_mb", 5);
  await setSetting("profile.import_max_pages", 1);
  assertEquals((await upload(fl.token, JORDAN)).reason, "too_many_pages", "the page limit is the setting, read when the file arrives");
  await setSetting("profile.import_max_pages", 15);
  const inv = await upload(fl.token, INVOICE);
  assertEquals([inv.ok, inv.reason, inv.can_use_anyway], [false, "not_linkedin", true], "a PDF with words that is not LinkedIn's");
  assertEquals((await paste(fl.token, { text: "I am a paralegal." })).reason, "tell_us_more", "pasted text that is too short");
  assertEquals((await paste(fl.token, {})).reason, "tell_us_more", "no text at all");
  assertEquals([aiCalls.length - n, await imports(fl), objects.size], [0, 0, 0], "the AI read nothing, nothing was counted, nothing was stored");
  assertEquals([await freeLeft(fl.token), (await rows(fl)).length], [1, 0], "no refusal left a held place: the free import is still there");
});

Deno.test("an upload that does not say how big it is: read in pieces and stopped at the limit", async () => {
  await setSetting("profile.import_max_mb", 1);
  const n = aiCalls.length, c0 = await imports(fl);
  let sent = 0, stopped = false;
  // 40 MB offered in pieces of 64 KB, with no content-length: the server must stop reading soon after 1 MB
  const stream = (total: number, start?: Uint8Array) => new ReadableStream<Uint8Array>({
    pull(c) {
      if (sent >= total) { c.close(); return; }
      const piece = new Uint8Array(65536);
      if (sent === 0 && start) piece.set(start);
      sent += piece.length;
      c.enqueue(piece);
    },
    cancel() { stopped = true; },
  }, { highWaterMark: 1 });
  const send = async (body: BodyInit) => {
    const req = new Request("http://localhost/functions/v1/api/profile/import", { method: "POST", headers: { origin: "https://lawfecta.com", "x-dela-session": fl.token, "content-type": "application/pdf" }, body });
    assertEquals(req.headers.get("content-length"), null, "the request does not say its size");
    return (await (await handle(req, deps)).json()) as Record<string, any>;
  };
  const big = await send(stream(40 * 1048576, new TextEncoder().encode("%PDF-1.4\n")));
  assertEquals([big.ok, big.reason, big.max_mb], [false, "file_too_big", 1], JSON.stringify(big));
  assert(stopped && sent <= 1048576 + 4 * 65536, "the server stopped reading just past the limit: it took " + sent + " bytes of 40 MB");
  // A small file sent the same way is read whole and judged as any file
  sent = 0; stopped = false;
  const small = await send(stream(3 * 65536, new TextEncoder().encode("%PDF-1.4\nnot really a pdf")));
  assertEquals([small.reason, sent], ["not_pdf", 3 * 65536], "under the limit the whole file is read");
  await setSetting("profile.import_max_mb", 5);
  assertEquals([aiCalls.length - n, await imports(fl) - c0], [0, 0], "nothing reached the AI and nothing is held or counted");
});

Deno.test("Fix: a profile with no name yet is compared with the name on the account, so an empty profile still asks for the tick", async () => {
  // Stacey's check of 2026-12-22: her Attorney profile had no first and last name, and another person's PDF went straight to the review
  const bare = await member(31, "att_free", "", "");
  await pool.query("update people set display_name = 'Morgan Reyes' where id = $1", [bare.id]);
  const n = aiCalls.length;
  const r = await upload(bare.token, JORDAN);
  assertEquals([r.ok, r.reason, r.file_person, r.profile_person], [false, "name_differs", "Jordan Avery", "Morgan Reyes"], JSON.stringify(r));
  assertEquals(aiCalls.length - n, 0, "nothing was read by the AI before the member answered");
  const own = await upload(bare.token, MORGAN);
  assert(own.reason !== "name_differs", "the member's own file is not asked about: " + JSON.stringify(own).slice(0, 200));
});

Deno.test("the name rule: another person's profile asks for the tick, and never refuses by itself", async () => {
  const n = aiCalls.length;
  const r = await upload(fl.token, TAYLOR);
  assertEquals([r.ok, r.reason, r.file_person, r.profile_person], [false, "name_differs", "Taylor Brooks", "Jordan Avery"], JSON.stringify(r));
  assertEquals([aiCalls.length - n, await imports(fl)], [0, 0], "nothing was read by the AI before the member answered");
  assertEquals((await upload(att.token, JORDAN)).reason, "name_differs", "the same rule on the attorney side");
  // A file that is not LinkedIn's, used anyway: the name rule still applies to it
  const inv = await upload(late.token, INVOICE, "anyway=1");
  assertEquals([inv.reason, inv.file_person], ["name_differs", "Northgate Office Supply"], JSON.stringify(inv));
  const ok = await upload(late.token, INVOICE, "anyway=1&mine=1");
  assertEquals([ok.ok, ok.linkedin, ok.free_left], [true, false, 0], "with both ticks the file is used, and the answer says it is not LinkedIn's");
  // The tick is recorded with the import, so the Lawfecta Team can find it later. The name in the file is not kept.
  assertEquals((await rows(late)).map((x) => [x.done, x.name_ticked]), [[true, true]], "the import records that the name differed and the member ticked the box");
  assert(!JSON.stringify((await pool.query("select * from linkedin_imports where person_id = $1", [late.id])).rows.map((x: Record<string, unknown>) => ({ ...x, answer: null }))).includes("Northgate"), "the name in the file is stored nowhere on the import");
  assertEquals([(await rows(fl)).length, (await rows(att, "attorney")).length], [0, 0], "a refusal for the name leaves no held place behind");
  assertEquals(Number((await one("select count(*) n from linkedin_checks where person_id = any($1::uuid[])", [[fl.id, late.id, att.id]])).n), 0, "an import never starts or passes the LinkedIn check");
});

let first: Record<string, any>;
Deno.test("a freelancer's first import: free, the draft for review, and no contact detail anywhere", async () => {
  const n = aiCalls.length, a0 = await actions(fl, "freelancer");
  first = await upload(fl.token, JORDAN);
  assertEquals([first.ok, first.source, first.linkedin, first.free_left, first.cost], [true, "lawfecta", true, 0, 2], JSON.stringify(first).slice(0, 300));
  assertEquals(aiCalls.length - n, 1, "the AI read it once");
  const sent = aiCalls.at(-1)!;
  assert(sent.system.includes("a freelancer's profile") && sent.system.includes("The reader is an attorney deciding whom to hire"), "the freelancer instructions");
  assert(!CONTACT.test(sent.user), "no contact detail reached the AI: " + (CONTACT.exec(sent.user)?.[0] ?? ""));
  assert(sent.user.includes("Jordan Avery") && sent.user.includes("Harlow & Pike LLP") && sent.user.includes(topKey + " = Step 141 Paralegal (main category)") && sent.user.includes(subA + " = Step 141 Litigation support"), "the profile's words and the website's categories did");
  assert(!sent.user.includes("Step 141 Retired specialty"), "a category that is switched off is not offered");
  assert(!sent.system.includes("About this member"), "nothing Dela AI knows about the member is added: the draft holds only what the file says");
  assertEquals(Object.keys(first.draft).sort(), ["categories", "category_top", "education", "experience", "headline", "services", "skills", "software", "summary"], "the boxes of the contract and no other");
  assert(!CONTACT.test(JSON.stringify(first.draft)) && !CONTACT.test(JSON.stringify(first.questions)), "no contact detail in the draft");
  assert(!/\$\s?\d/.test(JSON.stringify(first.draft)), "and no price");
  assertEquals([first.draft.category_top, first.draft.categories], [topKey, [subA, subB, subElse]], "categories only from the website's active list, the main one's first");
  assertEquals(first.draft.services.length, 4);
  assert(first.draft.services.every((x: Record<string, unknown>) => Object.keys(x).join() === "title,for_whom"), "no price");
  assertEquals(first.questions.length, 4);
  assertEquals([await imports(fl, "freelancer"), await actions(fl, "freelancer") - a0, await reserved(fl)], [1, 0, 0], "one import counted, and the first uses no Dela AI actions");
  const row = await one("select kind, free, actions, length(file_hash) h from linkedin_imports where person_id = $1", [fl.id]);
  assertEquals([row.kind, row.free, row.actions, row.h], ["pdf", true, 0, 64]);
  assertEquals((await rows(fl)).map((x) => x.name_ticked), [false], "the name matched, so no tick is recorded");
  assertEquals(objects.size, 0, "the PDF was not stored");
  const saved = (await call("GET", "/profile", fl.token)).body;
  assertEquals([saved.body.headline, saved.body.summary, saved.body.skills, saved.settings.import.free_left], ["", "", [], 0], "nothing is on the profile: the member reviews and saves");
});

Deno.test("the same file twice is one import with the same answer", async () => {
  const n = aiCalls.length;
  const again = await upload(fl.token, JORDAN);
  assertEquals(again, first, "the second request gets the first answer");
  assertEquals([aiCalls.length - n, await imports(fl)], [0, 1], "the AI is not asked again and one import is counted");
  // Two requests at the same moment with a new file: one import
  const text = "Jordan Avery\nFreelance litigation paralegal\nColumbus, Ohio\n" + "I prepare discovery responses and trial binders for plaintiff firms. ".repeat(6);
  const a0 = await actions(fl, "freelancer");
  const [x, y] = await Promise.all([paste(fl.token, { text }), paste(fl.token, { text })]);
  assertEquals([x.ok, y.ok], [true, true]);
  assertEquals(x.draft, y.draft);
  assertEquals([await imports(fl), await actions(fl, "freelancer") - a0, await reserved(fl)], [2, 2, 0], "counted once, and its Dela AI actions used once");
});

Deno.test("after the free one an import uses the Dela AI actions in the setting", async () => {
  await setSetting("ai.credits.profile_import", 3);
  const a0 = await actions(fl, "freelancer"), n = aiCalls.length;
  const text = "Jordan Avery\nParalegal\n" + "E-filing in Ohio state courts and deposition summaries for small firms. ".repeat(5);
  const r = await paste(fl.token, { text });
  assertEquals([r.ok, r.free_left, r.cost, r.linkedin], [true, 0, 3, false], JSON.stringify(r).slice(0, 200));
  assertEquals([await actions(fl, "freelancer") - a0, aiCalls.length - n], [3, 1], "three actions, as the setting says now");
  const row = await one("select kind, free, actions from linkedin_imports where person_id = $1 order by created_at desc limit 1", [fl.id]);
  assertEquals([row.kind, row.free, row.actions], ["text", false, 3]);
  assert(!CONTACT.test(aiCalls.at(-1)!.user));
  await setSetting("ai.credits.profile_import", 2);
  // No Dela AI actions left: refused as any draft is, and nothing counted
  const lim = (await call("GET", "/usage", late.token)).body.actions.limit;
  await pool.query("insert into quota_usage (person_id, side, feature_key, period_start, used) values ($1, 'freelancer', 'ai.runs', dela_period_start('month'), $2) on conflict (person_id, side, feature_key, period_start) do update set used = $2", [late.id, lim]);
  const c0 = await imports(late);
  const none = await paste(late.token, { text: text + " More." });
  const same = (await call("POST", "/profile/draft", late.token, { notes: "I have done litigation support for eight years in Ohio courts.", body: {} })).body;
  assertEquals([none.ok, none.reason, same.reason, await imports(late) - c0], [false, "no_credits_left", "no_credits_left", 0], "the same answer /profile/draft gives");
});

Deno.test("pasted text: the same checks and the same draft", async () => {
  const pdfText = (await text(JORDAN)).text;
  const other = await paste(duo.token, { text: (await text(TAYLOR)).text });
  assertEquals([other.reason, other.file_person], ["name_differs", "Taylor Brooks"], "the name rule on pasted text");
  const n = aiCalls.length;
  const r = await paste(duo.token, { text: pdfText });
  assertEquals([r.ok, r.linkedin, r.free_left], [true, true, 0], "the text of LinkedIn's PDF, pasted");
  assertEquals(r.draft, first.draft, "the same draft as the upload");
  assert(!CONTACT.test(aiCalls.at(-1)!.user) && aiCalls.length - n === 1, "contact details are taken out of pasted text too");
  const mine = await paste(duo.token, { text: (await text(TAYLOR)).text, mine: true });
  assertEquals(mine.ok, true, "with the tick the member goes on");
  assertEquals((await rows(duo)).map((x) => x.name_ticked), [false, true], "and only that import records the tick");
  const own = await paste(duo.token, { text: words("Subpoena preparation and service tracking for litigation teams."), mine: true });
  assertEquals([own.ok, (await rows(duo)).at(-1)!.name_ticked], [true, false], "the tick sent with a file in the member's own name records nothing");
});

Deno.test("sensitive data and client information stop an import before the AI", async () => {
  const n = aiCalls.length, c0 = await imports(duo);
  const base = "Jordan Avery\nParalegal\n" + "Discovery and trial preparation for plaintiff firms in Ohio. ".repeat(5);
  const client = base + "\nI worked on the matter for my client John Smith, case no. 2021-CV-00123.";
  const w = await paste(duo.token, { text: client });
  assertEquals([w.ok, w.reason], [false, "looks_like_client_info"], JSON.stringify(w));
  assert(Array.isArray(w.kinds) && w.kinds.includes("client_name"), "it names what was found");
  assertEquals((await paste(duo.token, { text: client, ci: true })).ok, true, "the member confirms it holds no client information and goes on");
  // The sensitive data rule (switch client_details_allowed): a Social Security number is never passed, confirmed or not
  await pool.query(`update feature_switches set state = 'everyone' where key = 'client_details_allowed'`);
  const ssn = base + "\nSSN 123-45-6789";
  const s1 = await paste(duo.token, { text: ssn }), s2 = await paste(duo.token, { text: ssn, ci: true });
  assertEquals([s1.reason, s2.reason], ["sensitive_data", "sensitive_data"]);
  assert(String(s1.message).includes("Sensitive data never goes in Dela AI"));
  const health = await paste(duo.token, { text: base + "\nI summarize medical records for personal injury files." });
  assertEquals([health.reason, health.rule], ["looks_like_client_info", "maybe_sensitive"], "health words bring the existing reminder");
  assertEquals((await paste(duo.token, { text: base + "\nI summarize medical records for personal injury files.", ci: true })).ok, true);
  await pool.query(`update feature_switches set state = 'off' where key = 'client_details_allowed'`);
  assertEquals([aiCalls.length - n, await imports(duo) - c0], [2, 2], "only the two confirmed texts reached the AI and were counted");
  assert((await rows(duo)).every((x) => x.done), "a text that was stopped holds no place");
});

Deno.test("an attorney's import: written for freelancers, never a license or a state", async () => {
  const n = aiCalls.length, a0 = await actions(att, "attorney");
  const r = await upload(att.token, MORGAN);
  assertEquals([r.ok, r.linkedin, r.free_left, r.cost], [true, true, 0, 2], JSON.stringify(r).slice(0, 300));
  const sent = aiCalls.at(-1)!;
  assert(sent.system.includes("an attorney's profile") && sent.system.includes("The reader is a freelancer deciding whether to work with this attorney's firm"), "the attorney instructions");
  assert(!CONTACT.test(sent.user) && sent.user.includes("Morgan Reyes Law") && sent.user.includes("Employment and labor") && !sent.user.includes("Step 141 Paralegal"), "the profile and Lawfecta's practice areas reach the AI; no contact detail and no freelancer category does");
  assertEquals(Object.keys(r.draft).sort(), ["education", "experience", "firm_name", "firm_role", "headline", "practice_areas", "software", "summary"], "the boxes of the contract and no other");
  const all = JSON.stringify(r);
  assert(!/license|bar_number|jurisdictions|states|45678|Bar No|skills|services|categor/i.test(all), "no license, bar number, state, skill, service or category: " + all.match(/license|bar_number|jurisdictions|states|45678|Bar No|skills|services|categor/i)?.[0]);
  assert(!CONTACT.test(all), "no contact detail");
  assertEquals(r.draft.practice_areas, ["Employment and labor", "Civil litigation"], "practice areas only from Lawfecta's list");
  assert(r.draft.practice_areas.every((p: string) => PRACTICE_AREAS.includes(p)));
  assertEquals([r.draft.firm_name, r.draft.firm_role], ["Morgan Reyes Law", "Founding Attorney"], "the firm boxes are empty, so they are offered");
  assertEquals([aiCalls.length - n, await imports(att, "attorney"), await actions(att, "attorney") - a0], [1, 1, 0], "the attorney's first import is free too");
  const p = (await call("GET", "/profile", att.token)).body;
  assertEquals([p.body.practice_areas, p.body.jurisdictions, p.body.firm_name, p.settings.import.free_left], [[], [], "", 0], "nothing is on the profile, and no state was filled");
  const f = await upload(firm.token, MORGAN);
  assertEquals([f.ok, f.draft.firm_name, f.draft.firm_role], [true, "", "Founding Attorney"], "a firm name the attorney already has is not offered again");
});

Deno.test("the two sides of one person do not mix", async () => {
  // duo used the freelancer side above; the attorney side has its own free import, count and answers
  const flSide = await imports(duo, "freelancer"), a0 = await actions(duo, "attorney");
  assertEquals((await call("GET", "/profile", duoAtt)).body.settings.import, { on: true, free_left: 1, cost: 2, per_day: 5, max_mb: 5, max_pages: 15 }, "the attorney workspace still has its free import");
  assertEquals((await call("GET", "/profile", duo.token)).body.settings.import.free_left, 0);
  const n = aiCalls.length;
  const r = await upload(duoAtt, JORDAN);
  assertEquals([r.ok, r.free_left], [true, 0]);
  assert(aiCalls.at(-1)!.system.includes("an attorney's profile") && aiCalls.length - n === 1, "the same file on the attorney side is a new import, written for the attorney side");
  assertEquals(Object.keys(r.draft).includes("practice_areas") && !Object.keys(r.draft).includes("services"), true);
  assertEquals([await imports(duo, "attorney"), await imports(duo, "freelancer") - flSide, await actions(duo, "attorney") - a0], [1, 0, 0], "counted on the attorney side only, and free there");
  const flp = (await call("GET", "/profile", duo.token)).body, atp = (await call("GET", "/profile", duoAtt)).body;
  assertEquals([flp.body.headline, atp.body.headline], ["", ""], "neither profile was changed");
});

Deno.test("an AI failure or an unusable answer counts nothing and uses no Dela AI actions", async () => {
  const text = "Jordan Avery\nParalegal\n" + "Medical chronologies and demand packages for personal injury firms. ".repeat(5);
  const c0 = await imports(fl), a0 = await actions(fl, "freelancer");
  for (const mode of ["down", "junk", "empty"] as const) {
    aiMode = mode;
    const r = await paste(fl.token, { text });
    assertEquals([r.ok, r.reason], [false, "ai_failed"], mode + ": " + JSON.stringify(r));
  }
  assertEquals([await imports(fl) - c0, await actions(fl, "freelancer") - a0, await reserved(fl)], [0, 0, 0], "nothing counted, and the actions were given back");
  // A member's free import is still there after a failure
  aiMode = "down";
  const fresh = await member(6, "fl_free", "Jordan", "Avery");
  assertEquals((await upload(fresh.token, JORDAN)).reason, "ai_failed");
  assertEquals((await call("GET", "/profile", fresh.token)).body.settings.import.free_left, 1, "the free import is not used up by a failure");
  aiMode = "ok";
  const ok = await upload(fresh.token, JORDAN);
  assertEquals([ok.ok, ok.free_left, await imports(fresh)], [true, 0, 1], "the next try works and is the free one");
  const retry = await paste(fl.token, { text });
  assertEquals([retry.ok, await imports(fl) - c0, await actions(fl, "freelancer") - a0], [true, 1, 2], "the same text after a failure is a fresh try, counted once");
  // Dela AI turned off for everyone: refused as any draft is
  await pool.query(`update feature_switches set state = 'off' where key = 'ai_generation'`);
  const off = await paste(fl.token, { text: text + " Again." });
  const same = (await call("POST", "/profile/draft", fl.token, { notes: "I have done litigation support for eight years in Ohio courts.", body: {} })).body;
  assertEquals([off.ok, off.reason], [false, same.reason], "the same reason /profile/draft gives");
  await pool.query(`update feature_switches set state = 'everyone' where key = 'ai_generation'`);
});

Deno.test("two different files at the same moment: one free import, the other costs the setting, none charged without a draft", async () => {
  await setSetting("ai.credits.profile_import", 3);
  // Two pasted texts at once from a member who has one free import
  const two = await member(7, "fl_free", "Jordan", "Avery"); extra.push(two);
  let n = aiCalls.length;
  const [x, y] = await Promise.all([paste(two.token, { text: words("Deposition digests for a products liability practice.") }), paste(two.token, { text: words("Calendar and deadline control for a busy appellate practice.") })]);
  assertEquals([x.ok, y.ok, aiCalls.length - n], [true, true, 2], JSON.stringify([x, y]).slice(0, 300));
  let got = await rows(two);
  assertEquals(got.map((r) => [r.done, r.free, r.actions]).sort(), [[true, false, 3], [true, true, 0]], "exactly one free import; the other is recorded with the cost in the setting");
  assertEquals([await actions(two, "freelancer"), await reserved(two), await freeLeft(two.token)], [3, 0, 0], "the member used the setting's cost once, for the import that was not free");
  // A PDF in one tab and pasted text in the other
  const mix = await member(8, "fl_free", "Jordan", "Avery"); extra.push(mix);
  const [p, t] = await Promise.all([upload(mix.token, JORDAN), paste(mix.token, { text: words("Billing review and pre-bill clean-up for a five-attorney firm.") })]);
  assertEquals([p.ok, t.ok], [true, true]);
  got = await rows(mix);
  assertEquals([got.filter((r) => r.free).length, got.length, got.reduce((a, r) => a + r.actions, 0), await actions(mix, "freelancer"), await reserved(mix)], [1, 2, 3, 3, 0], "one free, one at the setting's cost, whichever arrived first");
  // Three at once, and the AI fails on one of them: that one is not counted, not charged, and holds nothing afterwards
  const three = await member(9, "fl_free", "Jordan", "Avery"); extra.push(three);
  n = aiCalls.length;
  const out = await Promise.all([
    paste(three.token, { text: words("I have " + AI_FAILS_ON + " for admiralty firms.") }),
    paste(three.token, { text: words("Trust account reconciliation every month for solo attorneys.") }),
    paste(three.token, { text: words("Client intake calls and conflict checks for an immigration firm.") }),
  ]);
  assertEquals([out.map((r) => r.ok), out[0].reason, aiCalls.length - n], [[false, true, true], "ai_failed", 3], JSON.stringify(out).slice(0, 300));
  got = await rows(three);
  const freeRows = got.filter((r) => r.free).length, paid = got.reduce((a, r) => a + r.actions, 0);
  assertEquals([got.length, got.every((r) => r.done)], [2, true], "two imports counted; the failed one left no held place");
  assert(freeRows <= 1, "never more than one free import");
  assertEquals(paid, 3 * (2 - freeRows), "every import that was not free is recorded at the setting's cost");
  assertEquals([await actions(three, "freelancer"), await reserved(three)], [paid, 0], "the member's Dela AI actions are exactly those of the drafts they got: nothing for the failed one");
  assertEquals(await freeLeft(three.token), 1 - freeRows, "a free import claimed by the failed request is given back");
  // Whatever happened, the next import settles it: the free one if it is still there, the cost if not
  const next = await paste(three.token, { text: words("Medical record requests and follow-up for injury files.") });
  assertEquals([next.ok, next.free_left, (await rows(three)).filter((r) => r.free).length], [true, 0, 1], "in the end the member had exactly one free import");
  await setSetting("ai.credits.profile_import", 2);
});

Deno.test("a refusal when the import is counted, after the AI ran, gives the Dela AI actions back", async () => {
  // fl used its free import above, so each import here costs the setting (2) on Lawfecta's key
  const a0 = await actions(fl, "freelancer"), c0 = await imports(fl);
  let n = aiCalls.length;
  // 1. The switch is turned off while the AI is reading
  duringAi = () => pool.query(`update feature_switches set state = 'off' where key = 'linkedin_import'`);
  const off = await paste(fl.token, { text: words("Exhibit lists and witness binders for employment trials.") });
  duringAi = null;
  await pool.query(`update feature_switches set state = 'everyone' where key = 'linkedin_import'`);
  assertEquals([off.ok, off.reason, aiCalls.length - n], [false, "import_off", 1], "the AI ran, then the import was refused: " + JSON.stringify(off));
  assertEquals([await actions(fl, "freelancer") - a0, await reserved(fl), await imports(fl) - c0], [0, 0, 0], "the member's Dela AI actions are unchanged, nothing is reserved, nothing is counted or held");
  // 2. The member is put on hold while the AI is reading
  n = aiCalls.length;
  duringAi = () => pool.query("insert into holds (scope_type, scope_id, rule, reason, severity) values ('person', $1, 'test_hold_141', 'step 141 test', 'high')", [fl.id]);
  const hold = await paste(fl.token, { text: words("Lien resolution letters and settlement statements.") });
  duringAi = null;
  await pool.query("delete from holds where scope_id = $1 and rule = 'test_hold_141'", [fl.id]);
  assertEquals([hold.ok, hold.reason, aiCalls.length - n], [false, "on_hold", 1], JSON.stringify(hold));
  assertEquals([await actions(fl, "freelancer") - a0, await reserved(fl), await imports(fl) - c0], [0, 0, 0], "on hold in between: the actions are given back too");
  // 3. The day fills up while the AI is reading: the request's own held place is lost (as when it ran past its 10
  // minutes) and the limit is reached when its draft arrives
  n = aiCalls.length;
  const perDay = Number((await one("select count(*) n from linkedin_imports where person_id = $1 and side = 'freelancer' and created_at > now() - interval '1 day' and done_at is not null", [fl.id])).n);
  duringAi = async () => {
    await pool.query("delete from linkedin_imports where person_id = $1 and done_at is null", [fl.id]);
    await setSetting("profile.import_per_day", perDay);
  };
  const full = await paste(fl.token, { text: words("Probate inventories and accountings for estate attorneys.") });
  duringAi = null;
  await setSetting("profile.import_per_day", 5);
  assertEquals([full.ok, full.reason, full.per_day, aiCalls.length - n], [false, "import_daily_limit", perDay, 1], JSON.stringify(full));
  assertEquals([await actions(fl, "freelancer") - a0, await reserved(fl), await imports(fl) - c0], [0, 0, 0], "the limit reached in between: the actions are given back and nothing is counted");
  // 4. A free import refused the same way is still free afterwards
  const free = await member(10, "fl_free", "Jordan", "Avery"); extra.push(free);
  duringAi = () => pool.query(`update feature_switches set state = 'off' where key = 'linkedin_import'`);
  const lost = await upload(free.token, JORDAN);
  duringAi = null;
  await pool.query(`update feature_switches set state = 'everyone' where key = 'linkedin_import'`);
  assertEquals([lost.reason, await imports(free), await actions(free, "freelancer"), await freeLeft(free.token)], ["import_off", 0, 0, 1], "refused at the end: no import, no actions, and the free import is back");
  // The same texts afterwards are fresh imports that work and cost the setting once each
  const again = await paste(fl.token, { text: words("Exhibit lists and witness binders for employment trials.") });
  assertEquals([again.ok, await actions(fl, "freelancer") - a0, await imports(fl) - c0, await reserved(fl)], [true, 2, 1, 0], "a later try is counted once and costs the setting once");
});

Deno.test("a member on their own AI key: no Dela AI actions, the free import stays, and never Lawfecta's key unless they say so", async () => {
  const own = await member(11, "fl_free", "Jordan", "Avery"); extra.push(own);
  const saved = (await call("POST", "/ai/key", own.token, { provider: "openai", key: MEMBER_KEY, request_id: crypto.randomUUID() })).body;
  assertEquals(saved.ok, true, JSON.stringify(saved));
  // 1. An import that works, on the member's key
  let n = aiCalls.length;
  const ok = await paste(own.token, { text: words("Document review and privilege logs for commercial cases.") });
  assertEquals([ok.ok, ok.source, ok.free_left, ok.cost], [true, "own_key", 1, 2], JSON.stringify(ok).slice(0, 300));
  assertEquals([aiCalls.length - n, aiCalls.at(-1)!.key], [1, MEMBER_KEY], "the AI was asked once, with the member's key");
  assertEquals((await rows(own)).map((r) => [r.done, r.free, r.actions, r.source]), [[true, false, 0, "own_key"]], "recorded as not free with 0 actions");
  assertEquals([await actions(own, "freelancer"), await reserved(own), await freeLeft(own.token)], [0, 0, 1], "no Dela AI actions, and the free import is still left");
  // 2. The key fails: the member is told, and Lawfecta's key is never tried in its place
  ownKeyBad = true;
  n = aiCalls.length;
  const bad = await paste(own.token, { text: words("Summaries of expert reports for construction defect cases.") });
  ownKeyBad = false;
  assertEquals([bad.ok, bad.reason, bad.code, bad.source], [false, "ai_failed", "bad_key", "own_key"], "the reason is kept: " + JSON.stringify(bad));
  assertEquals([aiCalls.length - n, aiCalls.slice(n).every((c) => c.key === MEMBER_KEY)], [1, true], "one try on the member's key, none on Lawfecta's");
  assertEquals([(await rows(own)).length, await actions(own, "freelancer"), await freeLeft(own.token)], [1, 0, 1], "nothing counted, nothing held, no actions, the free import still left");
  // 3. "Use Lawfecta credits this time" on an upload (once=1 in the address): Lawfecta's key, and now the free import is used
  n = aiCalls.length;
  const once = await upload(own.token, JORDAN, "once=1");
  assertEquals([once.ok, once.source, once.free_left, aiCalls.at(-1)!.key, aiCalls.length - n], [true, "lawfecta", 0, LAWFECTA, 1], JSON.stringify(once).slice(0, 300));
  assertEquals([(await rows(own)).map((r) => [r.free, r.actions]), await actions(own, "freelancer")], [[[false, 0], [true, 0]], 0], "this one is the free import, on Lawfecta's key");
  // 4. The same choice on pasted text, with the free import used: the setting's cost, once
  const paid = await paste(own.token, { text: words("Scheduling orders and case management statements."), lawfecta_once: true });
  assertEquals([paid.ok, paid.source, aiCalls.at(-1)!.key], [true, "lawfecta", LAWFECTA]);
  assertEquals([(await rows(own)).at(-1)!.actions, await actions(own, "freelancer"), await reserved(own)], [2, 2, 0], "on Lawfecta's key after the free one: the setting's cost");
  // 5. Without the flag the member is back on their own key, and "once=0" or any other value is not the flag
  n = aiCalls.length;
  const back = await upload(own.token, MORGAN, "once=0&mine=1");
  assertEquals([back.ok, back.source, aiCalls.at(-1)!.key, await actions(own, "freelancer")], [true, "own_key", MEMBER_KEY, 2], "only once=1 is the choice; anything else stays on the member's key");
  // 6. Where Lawfecta does not offer its key to members with their own, the flag is refused and nothing runs
  await pool.query("insert into settings (key, value, label, section, unit, status, source, note) values ('ai.byok_backup_credits', 'false'::jsonb, 'test', 'test', '', 'C', 'test', '') on conflict (key) do update set value = 'false'::jsonb");
  n = aiCalls.length;
  const c0 = await imports(own);
  const no = await paste(own.token, { text: words("Notices of appearance and substitution of counsel."), lawfecta_once: true });
  assertEquals([no.ok, no.reason, aiCalls.length - n, await imports(own) - c0, await actions(own, "freelancer")], [false, "no_backup_credits", 0, 0, 2], JSON.stringify(no));
  if (backupBefore === null) await pool.query("delete from settings where key = 'ai.byok_backup_credits'");
  else await pool.query("update settings set value = $1::jsonb where key = 'ai.byok_backup_credits'", [JSON.stringify(backupBefore)]);
  // 7. A member with no key of their own: once=1 changes nothing about what the import costs
  const plain = await member(12, "fl_free", "Jordan", "Avery"); extra.push(plain);
  const p1 = await upload(plain.token, JORDAN, "once=1");
  const p2 = await paste(plain.token, { text: words("Requests for production and meet and confer letters."), lawfecta_once: true });
  assertEquals([p1.source, p2.source, (await rows(plain)).map((r) => [r.free, r.actions]), await actions(plain, "freelancer")], ["lawfecta", "lawfecta", [[true, 0], [false, 2]], 2], "the first is free, the second costs the setting: the flag gives nothing away");
  await call("POST", "/ai/key/remove", own.token, {});
});

Deno.test("a member who may not import is told so before the button is shown", async () => {
  const held = await member(13, "fl_free", "Jordan", "Avery"); extra.push(held);
  assertEquals((await call("GET", "/profile", held.token)).body.settings.import.on, true);
  await pool.query("insert into holds (scope_type, scope_id, rule, reason, severity) values ('person', $1, 'test_hold_141', 'step 141 test', 'high')", [held.id]);
  const n = aiCalls.length;
  const p = (await call("GET", "/profile", held.token)).body;
  assertEquals([p.settings.import.on, p.settings.import.free_left, p.settings.import.cost], [false, 1, 2], "on hold: the profile read says the member may not import, with the numbers as they are");
  assertEquals([(await upload(held.token, JORDAN)).reason, (await paste(held.token, { text: words("Anything at all.") })).reason], ["on_hold", "on_hold"], "and both ways in refuse with the reason");
  assertEquals([aiCalls.length - n, await imports(held)], [0, 0], "nothing reached the AI and nothing is held");
  await pool.query("delete from holds where scope_id = $1 and rule = 'test_hold_141'", [held.id]);
  assertEquals((await call("GET", "/profile", held.token)).body.settings.import.on, true, "the hold lifted: the member may import again");
});

Deno.test("the day's limit, for each side on its own", async () => {
  // This test makes its own imports: one person with both workspaces, and a limit of 2 a day
  const day = await member(14, "fl_free", "Jordan", "Avery"); extra.push(day);
  await pool.query("select dela_ensure_side($1, 'attorney', 'att_free', 'staff_grant')", [day.id]);
  await pool.query("select dela_profile_save($1, $2)", [day.id, JSON.stringify({ side: "attorney", body: { first_name: "Jordan", last_name: "Avery" }, missing: [], version: 0 })]);
  const dayAtt = await session(day.id, "attorney");
  const other = await member(15, "fl_free", "Jordan", "Avery"); extra.push(other);
  const made = 2;
  await setSetting("profile.import_per_day", made);
  const firstOfDay = await upload(day.token, JORDAN);
  assertEquals([firstOfDay.ok, (await paste(day.token, { text: words("Court filings and service of process in three counties.") })).ok, await imports(day, "freelancer")], [true, true, made], "two imports today on the freelancer side");
  const n = aiCalls.length, a0 = await actions(day, "freelancer");
  const text = "Jordan Avery\nParalegal\n" + "Intake calls and scheduling for a four-attorney employment practice. ".repeat(5);
  const r = await paste(day.token, { text });
  assertEquals([r.ok, r.reason, r.per_day], [false, "import_daily_limit", made], JSON.stringify(r));
  assertEquals((await upload(day.token, new Uint8Array([1, 2, 3]))).reason, "import_daily_limit", "the limit is said before the file is looked at");
  assertEquals(await upload(day.token, JORDAN), firstOfDay, "a file answered today still gets its answer");
  // Several more sent at the same moment at the limit: every one is refused before the AI runs
  const many = await Promise.all([1, 2, 3].map((i) => paste(day.token, { text: text + " Tab " + i + "." })));
  assertEquals(many.map((x) => x.reason), ["import_daily_limit", "import_daily_limit", "import_daily_limit"]);
  assertEquals([aiCalls.length - n, await imports(day, "freelancer"), await actions(day, "freelancer") - a0, await reserved(day)], [0, made, 0, 0], "the AI read nothing, nothing was counted or held, and no Dela AI actions were used");
  // The attorney side of the same person, and another member, are not at their limit
  assertEquals((await call("GET", "/profile", dayAtt)).body.settings.import.per_day, made);
  assertEquals((await paste(dayAtt, { text: "Jordan Avery\nAttorney\n" + "A two-lawyer family law firm that hands off billing and intake. ".repeat(5) })).ok, true, "the attorney side of a person is counted by itself");
  assertEquals([await imports(day, "attorney"), await imports(day, "freelancer")], [1, made], "on the attorney side only");
  assertEquals((await paste(other.token, { text })).ok, true, "another member is not at the limit either");
  // One place left and two different files at the same moment: one gets it, the other is refused before the AI
  await setSetting("profile.import_per_day", made + 1);
  const n2 = aiCalls.length;
  const race = await Promise.all([paste(day.token, { text: text + " First tab." }), paste(day.token, { text: text + " Second tab." })]);
  assertEquals([race.map((x) => x.ok).sort(), race.find((x) => !x.ok)!.reason, aiCalls.length - n2, await imports(day, "freelancer"), await reserved(day)], [[false, true], "import_daily_limit", 1, made + 1, 0],
    "the last place of the day goes to one request; the AI runs once");
  assertEquals(await actions(day, "freelancer") - a0, 2, "and the member used Dela AI actions for the one draft they got");
  await setSetting("profile.import_per_day", 5);
  assertEquals((await paste(day.token, { text })).ok, true, "a higher limit in the setting applies at once");
});

Deno.test("the switch turned off while the panel is open: the upload is refused when it arrives", async () => {
  await pool.query(`update feature_switches set state = 'off' where key = 'linkedin_import'`);
  const n = aiCalls.length;
  assertEquals((await upload(fl.token, JORDAN)).reason, "import_off", "even a file that was answered before");
  assertEquals((await upload(att.token, MORGAN, "mine=1&anyway=1&ci=1")).reason, "import_off");
  assertEquals(aiCalls.length - n, 0);
  await pool.query(`update feature_switches set state = 'off' where key = 'profiles'`);
  await pool.query(`update feature_switches set state = 'everyone' where key = 'linkedin_import'`);
  assertEquals((await upload(fl.token, JORDAN)).reason, "profiles_off", "profiles off: no import either");
});

Deno.test("put back", async () => {
  for (const s of switchesBefore) await pool.query("update feature_switches set state = $2 where key = $1", [s.key, s.state]);
  for (const s of settingsBefore) await pool.query("update settings set value = $2::jsonb where key = $1", [s.key, JSON.stringify(s.value)]);
  await pool.query("delete from bd_categories where key = any($1::text[])", [[topKey, subA, subB, subOff, "p" + (CAT + 2), subElse]]);
  assertEquals(objects.size, 0, "no file was stored at any point");
  assertEquals([duringAi, ownKeyBad], [null, false]);
  const left = Number((await one("select count(*) n from linkedin_imports where done_at is null and person_id = any($1::uuid[])", [[fl, att, duo, late, firm, ...extra].map((m) => m.id)])).n);
  assertEquals(left, 0, "no request of this file left a held place behind");
  const all = [fl, att, duo, late, firm, ...extra];
  await pool.query("delete from sessions where person_id = any($1)", [all.map((m) => m.id)]);
  await pool.query("delete from access_list where bd_member_id = any($1)", [all.map((m) => m.bd)]);
  await pool.end();
});
