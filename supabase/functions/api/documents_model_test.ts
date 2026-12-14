// The document standard engine: structure, conversion, scrubbing, the self-check, RACI fixes, the word count, gigs and exports.
//   deno test -A supabase/functions/api/documents_model_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { unzipSync, strFromU8 } from "npm:fflate@0.8.2";
import { bodyWords, carryImages, changeSummary, checkDoc, imageSize, withoutImages, classifyLegacy, codeFix, docToCsv, docToDocx, docToMarkdown, fromLegacy, gigPart, namesToRoles, normalizeDoc, scrubCredentials, vagueWords, type DocBody } from "./lib/documents/model.ts";
import { normalize } from "./lib/playbooks/model.ts";
import { cleanMarks, imageIdsIn, inlineSegs, keepImages, marksToMarkdown, richBlocks, stripMarks, videoInfo } from "./lib/documents/marks.ts";
import { docToHtml } from "./lib/documents/model.ts";
import { DOC_CHAT_SYSTEM, readDocAnswer } from "./lib/documents/ai.ts";
import { CHAT_SYSTEM } from "./lib/playbooks/ai.ts";

const CTX = { systems: ["Clio", "LawPay"], maxWords: 900, maxConsulted: 2, kpiMin: 3, kpiMax: 5, skipped: [] as string[] };
const META = { version: 2, date: "2026-11-05", status: "draft", firm: "Example Legal", doc_id: "INT-01", last_reviewed: "", next_review: "2027-02-05", changes: [{ at: "2026-11-05", what: "First version", by: "Attorney", approved_by: "" }] };
const roles = ["Attorney", "Paralegal", "Outsourced freelancer"];
const st = (text: string, raci: Record<string, string>, extra: Record<string, unknown> = {}) => ({ text, raci, role: Object.keys(raci)[0], ...extra });
function goodSop(): DocBody {
  return normalizeDoc({
    type: "sop", title: "Run a conflict check", lifecycle: "INT", owner_role: "Paralegal", roles, purpose: "Find conflicts before a consult.", scope: "Every new matter, all practice areas.",
    trigger: "A prospective client asks for a consult.", before_you_start: ["Access to Clio"], timing: "Within 1 business day of the request.", quality_check: ["The result is in the matter notes"],
    done_when: "The result is recorded.", saved_in: "Clio, matter notes", related_links: [{ label: "INT-02 Respond to a new inquiry", url: "INT-02" }],
    decisions: [{ if: "a possible conflict appears", then: "Stop and send it to the attorney.", attorney_decides: true, escalate_to: "Attorney" }],
    steps: [st("Search the party names in Clio.", { Paralegal: "R,A" }, { menu_path: "Clio > Contacts > Search" }), st("Record the search results in the matter notes.", { Paralegal: "R,A", Attorney: "I" }, { handoff: "The results, in the matter notes, for the Attorney" }),
      st("Decide whether to accept the matter.", { Attorney: "R,A", Paralegal: "C" }, { attorney_decides: true })],
  });
}

Deno.test("step 80b: bold, italic, bullets and links are marks in the text; checks read the words, exports show the looks", () => {
  // The marks, read as pieces
  assertEquals(inlineSegs("Open **Clio** and *wait*."), [{ t: "Open " }, { t: "Clio", b: true }, { t: " and " }, { t: "wait", i: true }, { t: "." }]);
  assertEquals(inlineSegs("See [the rule](https://example.org/rule) first"), [{ t: "See " }, { t: "the rule", href: "https://example.org/rule" }, { t: " first" }]);
  assertEquals(inlineSegs("2 * 3 = 6 and \\*not italic\\*"), [{ t: "2 * 3 = 6 and *not italic*" }], "a star the member typed is a star");
  assertEquals(inlineSegs("**open and never closed"), [{ t: "**open and never closed" }], "an opening mark with no end stays as typed");
  assertEquals(inlineSegs("2 * 3 * 4 and 5 ** 2 ** 3"), [{ t: "2 * 3 * 4 and 5 ** 2 ** 3" }], "stars with spaces around them are arithmetic, not marks");
  assertEquals(stripMarks("**Search** the *party* names in [Clio](https://clio.example)."), "Search the party names in Clio.");
  // A link that is not https keeps its words and loses its link, on every save
  assertEquals(cleanMarks("Read [this](javascript:alert(1)) and [that](http://plain.example) and [ok](https://fine.example)"), "Read this) and that and [ok](https://fine.example)");
  assertEquals(inlineSegs("[x](javascript:alert(1))").some((g) => g.href), false);
  const b = goodSop();
  b.purpose = "Find **conflicts** before a consult.\n- one\n- *two*";
  b.steps[0].text = "**Search** the party names in [Clio](https://clio.example/search).";
  b.before_you_start = ["**Access** to Clio"];
  const saved = normalizeDoc(JSON.parse(JSON.stringify({ ...b, scope: "Every matter. See [bad](javascript:alert(1))." })));
  assertEquals(saved.before_you_start, ["**Access** to Clio"], "a list line that starts with bold keeps its stars");
  assertEquals(saved.scope, "Every matter. See bad).", "saving drops a link that is not https");
  assertEquals(saved.steps[0].text, b.steps[0].text);
  // The checks read the plain words: a step that starts with a bold verb still starts with a verb
  assertEquals(checkDoc(b, CTX).items.filter((i) => i.status !== "pass").map((i) => i.id), []);
  // What a freelancer or a gig gets is plain text
  assertEquals(gigPart(b).steps[0].text, "Search the party names in Clio.");
  assertEquals(gigPart(b).before_you_start, ["Access to Clio"]);
  assert(docToCsv(b).includes("Search the party names in Clio.") && !docToCsv(b).includes("**"));
  // The web page shows the looks, and escapes everything else
  b.done_when = "The result is <recorded> & **kept**.";
  const html = docToHtml(b, META);
  assert(html.includes("<p>Find <strong>conflicts</strong> before a consult.</p><ul><li>one</li><li><em>two</em></li></ul>"), "bold, bullets and italic in the web page");
  assert(html.includes('<strong>Search</strong> the party names in <a href="https://clio.example/search" rel="noopener noreferrer">Clio</a>.'), "a link in a step");
  assert(html.includes("The result is &lt;recorded&gt; &amp; <strong>kept</strong>."), "the member's own angle brackets stay text");
  assert(!html.includes("**") && !html.includes("javascript:"));
  // Word: bold and italic runs, a bullet, and a link with its address written out
  const xml = strFromU8(unzipSync(docToDocx(b, META))["word/document.xml"]);
  assert(xml.includes('<w:rPr><w:b/></w:rPr><w:t xml:space="preserve">conflicts</w:t>') && xml.includes('<w:rPr><w:i/></w:rPr><w:t xml:space="preserve">two</w:t>'), "bold and italic runs in Word");
  assert(xml.includes("Clio (https://clio.example/search)") && xml.includes("• ") && !xml.includes("**"), "a link carries its address in Word, and a bullet its dot");
  // Markdown keeps the marks, which are Markdown already
  assert(docToMarkdown(b, META).includes("**Search** the party names in [Clio](https://clio.example/search)."));
});

Deno.test("step 88: headings, numbered lists, underline, alignment, tables, pictures and video are marks too; unknown or unsafe ones fall back to words", () => {
  const ID = "0a1b2c3d-1111-2222-3333-444455556666";
  // Underline, and underscores that are not underline
  assertEquals(inlineSegs("Sign __here__ now"), [{ t: "Sign " }, { t: "here", u: true }, { t: " now" }]);
  assertEquals(inlineSegs("Name: ________ and file_name__x and \\_\\_typed\\_\\_"), [{ t: "Name: ________ and file_name__x and __typed__" }], "a blank to fill in and typed underscores stay as typed");
  assertEquals(inlineSegs("**__both__**"), [{ t: "both", b: true, u: true }]);
  // Lines
  const text = ["{center} ## Before you file", "Check the court.", "{right} Signed today", "### Details", "1. first", "7. second", "- a dot", "| Court | Fee |", "| Small claims | **75** |", "![The form](image:" + ID + ")", "@[How to file](https://youtu.be/dQw4w9WgXcQ)", "{justify} A long line."].join("\n");
  const bl = richBlocks(text);
  assertEquals(bl.map((x) => x.kind), ["h1", "p", "p", "h2", "ol", "ul", "table", "image", "video", "p"]);
  assertEquals([(bl[0] as any).align, (bl[1] as any).align, (bl[2] as any).align, (bl[9] as any).align], ["center", undefined, "right", "justify"]);
  assertEquals((bl[4] as any).lines.length, 2, "numbered lines that follow each other are one list");
  assertEquals((bl[6] as any).rows.map((r: any) => r.map((c: any) => c.map((g: any) => g.t).join(""))), [["Court", "Fee"], ["Small claims", "75"]]);
  assertEquals([(bl[7] as any).id, (bl[7] as any).caption, (bl[8] as any).title], [ID, "The form", "How to file"]);
  // The plain words: what the checks, a gig and a freelancer read
  assertEquals(stripMarks(text), ["Before you file", "Check the court.", "Signed today", "Details", "first", "second", "a dot", "Court, Fee", "Small claims, 75", "The form", "How to file (https://youtu.be/dQw4w9WgXcQ)", "A long line."].join("\n"));
  assertEquals(stripMarks("- **Call** the client"), "Call the client", "a bullet's dash is not part of the words");
  // Video: three sites, in known forms, and the address the player loads from
  assertEquals(videoInfo("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s"), { site: "YouTube", embed: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" });
  assertEquals(videoInfo("https://vimeo.com/123456789"), { site: "Vimeo", embed: "https://player.vimeo.com/video/123456789" });
  assertEquals(videoInfo("https://www.loom.com/share/0123456789abcdef0123456789abcdef"), { site: "Loom", embed: "https://www.loom.com/embed/0123456789abcdef0123456789abcdef" });
  for (const bad of ["https://evil.example/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ", "http://youtu.be/dQw4w9WgXcQ", "https://youtu.be/short", "javascript:alert(1)", "https://www.youtube.com/embed/dQw4w9WgXcQ\"><script>", "https://vimeo.com/user/x"])
    assertEquals(videoInfo(bad), null, "refused: " + bad);
  // On every save: a video on another site keeps its title as words, a table is cut to the limits, links as before
  assertEquals(cleanMarks("@[Our intro](https://evil.example/v/1)\n@[Fine](https://vimeo.com/123456789)\nSee [x](javascript:alert(1))"), "Our intro\n@[Fine](https://vimeo.com/123456789)\nSee x)");
  assertEquals(cleanMarks("![cap](image:" + ID + ")"), "![cap](image:" + ID + ")", "a picture line is kept");
  assertEquals(cleanMarks("| a | b | c |\n| 1 | 2 | 3 |\n| 4 | 5 | 6 |\nafter", 2, 2), "| a | b |\n| 1 | 2 |\nafter");
  assertEquals(richBlocks("@[x](https://evil.example/1)")[0].kind, "p", "a video line that is not allowed is read as plain words even before it is cleaned");
  // Pictures a text refers to
  assertEquals(imageIdsIn(text), [ID]);
  assertEquals(keepImages(text, () => false).includes("image:"), false);
  // A document: the checks read the words, the exports show the looks
  const b = goodSop();
  b.purpose = text;
  b.steps[0].text = "## Search\n**Search** the party names.\n| A | B |\n| 1 | 2 |";
  const saved = normalizeDoc(JSON.parse(JSON.stringify(b)));
  assertEquals([saved.purpose, saved.steps[0].text], [text, b.steps[0].text], "saving keeps every mark it knows");
  assertEquals(gigPart(b).steps[0].text, "Search\nSearch the party names.\nA, B\n1, 2");
  const html = docToHtml(b, META);
  assert(html.includes('<p class="sub1" style="text-align:center"><strong>Before you file</strong></p><p>Check the court.</p><p style="text-align:right">Signed today</p><p class="sub2"><strong>Details</strong></p><ol><li>first</li><li>second</li></ol><ul><li>a dot</li></ul><table><tr><th>Court</th><th>Fee</th></tr><tr><td>Small claims</td><td><strong>75</strong></td></tr></table>'), "headings, alignment, lists and a table in the web page");
  assert(html.includes('<p class="cap">[Image: The form]</p><p class="vid">Video: <a href="https://youtu.be/dQw4w9WgXcQ" rel="noopener noreferrer">How to file</a></p><p style="text-align:justify">A long line.</p>'), "a picture without its bytes is a line of words; a video is its title and link");
  assert(!html.includes("<iframe") && !html.includes("{center}") && !html.includes("## "), "no frame and no typed marks in an export");
  const xml = strFromU8(unzipSync(docToDocx(b, META))["word/document.xml"]);
  assert(xml.includes('<w:jc w:val="center"/>') && xml.includes('<w:jc w:val="right"/>') && xml.includes('<w:jc w:val="both"/>'), "alignment in Word");
  assert(xml.includes('<w:rPr><w:b/><w:sz w:val="26"/></w:rPr><w:t xml:space="preserve">Before you file</w:t>') && xml.includes('<w:t xml:space="preserve">1. </w:t>') && xml.includes('<w:t xml:space="preserve">2. </w:t>'), "a heading and a renumbered list in Word");
  assert(xml.includes('<w:t xml:space="preserve">Small claims</w:t>') && xml.includes("Video: How to file (https://youtu.be/dQw4w9WgXcQ)") && xml.includes("[Image: The form]") && !xml.includes("{center}") && !xml.includes("##"), "a table, a video and a picture in Word");
  b.done_when = "Sign __here__.";
  assert(strFromU8(unzipSync(docToDocx(b, META))["word/document.xml"]).includes('<w:u w:val="single"/>'), "underline in Word");
  const md = docToMarkdown(b, META);
  assert(md.includes("### Before you file") && md.includes("| Court | Fee |\n| --- | --- |\n| Small claims | **75** |") && md.includes("[Image: The form]") && md.includes("[How to file](https://youtu.be/dQw4w9WgXcQ)") && !md.includes("{center}"), "Markdown: " + marksToMarkdown(text));
});

Deno.test("a complete SOP passes every check; dashes are removed", () => {
  const b = goodSop();
  const r = checkDoc(b, CTX);
  assertEquals(r.items.filter((i) => i.status !== "pass").map((i) => i.id), []);
  assertEquals(r.blocking, 0);
  assertEquals(normalizeDoc({ title: "Intake — the fast way" }).title, "Intake, the fast way");
});

Deno.test("blocking: a judgment step without the flag, two A's, an attorney decision owned by staff", () => {
  const b = goodSop();
  b.steps[2].attorney_decides = false;
  let r = checkDoc(b, CTX);
  assertEquals(r.items.find((i) => i.id === "judgment")?.status, "blocking", "\"Decide whether to accept the matter\" is legal judgment");
  b.steps[2].not_judgment = true;
  assertEquals(checkDoc(b, CTX).items.find((i) => i.id === "judgment")?.status, "pass", "the attorney can mark it as not a judgment step");
  const c = goodSop();
  c.steps[0].raci = { Paralegal: "R,A", Attorney: "A" };
  r = checkDoc(c, CTX);
  assertEquals([r.items.find((i) => i.id === "one_a")?.status, r.items.find((i) => i.id === "one_a")?.steps], ["blocking", [1]], "exactly one A");
  const d = goodSop();
  d.steps[2].raci = { Paralegal: "R,A" };
  assertEquals(checkDoc(d, CTX).items.find((i) => i.id === "attorney_a")?.status, "blocking", "an attorney must own an Attorney decides step");
  // Fix it (code): flags the judgment step and moves the A to the attorney
  const fixed = codeFix(codeFix(d, "attorney_a"), "one_a");
  assertEquals(fixed.steps[2].raci.Attorney, "A");
  assertEquals(checkDoc(fixed, CTX).blocking, 0);
  const e = goodSop(); e.steps[2].attorney_decides = false;
  assertEquals(codeFix(e, "judgment").steps[2].attorney_decides, true);
  const many = goodSop(); many.roles.push("Billing/bookkeeper", "Office manager");
  many.steps[0].raci = { Paralegal: "R,A", Attorney: "C", "Billing/bookkeeper": "C", "Office manager": "C" };
  assertEquals(checkDoc(many, CTX).items.find((i) => i.id === "consulted")?.status, "attention", "a warning above two C's");
});

Deno.test("attention items: vague words, verbs, one action, menu paths, rules without links, skipped questions, length", () => {
  assertEquals(vagueWords("Reply promptly. Send it as needed."), ["as needed", "promptly"]);
  assertEquals(vagueWords("Reply promptly (within 1 business day)."), [], "allowed with a specific value");
  const b = goodSop();
  b.steps.push(...normalizeDoc({ steps: [{ text: "The client gets a call and then an email.", raci: { Paralegal: "R,A" } }, { text: "File the answer within 21 days after service under the court rule.", raci: { Paralegal: "R", Attorney: "A" }, menu_path: "[Add the menu path in your system]" }] }).steps);
  const r = checkDoc(b, { ...CTX, skipped: ["What goes wrong today"] });
  const st = (id: string) => r.items.find((i) => i.id === id)?.status;
  assertEquals([st("verbs"), st("one_action"), st("menu_paths"), st("rules"), st("skipped")], ["attention", "attention", "attention", "attention", "attention"]);
  b.steps[4].rule = { name: "Court rule", link: "https://courts.example.gov/rule", verify_by: "2099-01-01" };
  assertEquals(checkDoc(b, CTX).items.find((i) => i.id === "rules")?.status, "pass");
  const long = goodSop();
  long.purpose = "word ".repeat(950);
  const lr = checkDoc(long, CTX);
  assertEquals([lr.items.find((i) => i.id === "length")?.status, lr.items.find((i) => i.id === "length")?.fix, lr.blocking], ["attention", "split", 0], "over 900 words never blocks");
  assert(bodyWords(goodSop()) < 120, "the header, RACI and change log do not count");
});

Deno.test("client data and credentials: found, and credentials removed by code; names become roles", () => {
  const b = goodSop();
  b.steps[0].text = "Search Clio. The password: Hunter22 and account number 123456789012.";
  b.purpose = "For our client John Smith, SSN 123-45-6789.";
  const r = checkDoc(b, CTX);
  assertEquals([r.items.find((i) => i.id === "credentials")?.status, r.items.find((i) => i.id === "client_data")?.status], ["attention", "attention"]);
  const f = codeFix(b, "credentials");
  assert(!f.steps[0].text.includes("Hunter22") && f.steps[0].text.includes("[removed: password]") && !f.steps[0].text.includes("123456789012"));
  assertEquals(scrubCredentials("login: ann@firm.example").removed, true);
  const n = namesToRoles(normalizeDoc({ ...goodSop(), purpose: "Maria Lopez runs this for Ann." }), [{ name: "Maria Lopez", role: "Paralegal" }]);
  assertEquals([n.body.purpose, n.replaced], ["the Paralegal runs this for Ann.", ["Maria Lopez"]]);
});

Deno.test("workflows: KPIs from listed systems, gigs only from the freelancer's R steps; policies and playbooks never", () => {
  const wf = normalizeDoc({
    type: "workflow", title: "Intake to signed engagement", owner_role: "Attorney", process_owner_role: "Attorney", start_point: "An inquiry", end_point: "Signed letter", roles,
    steps: [{ stage: "Inquiry", text: "Answer the inquiry.", raci: { "Outsourced freelancer": "R", Attorney: "A" }, handoff: "Lead form in Clio", target_time: "1 hour", linked_sop: "INT-02" },
      { stage: "Conflicts", text: "Run the conflict check.", raci: { Paralegal: "R", Attorney: "A" }, handoff: "Notes", target_time: "1 day", linked_sop: "INT-01" },
      { stage: "Decide", text: "Decide whether to accept the matter.", raci: { Attorney: "R,A" }, attorney_decides: true, handoff: "Decision", target_time: "1 day", linked_sop: "" },
      { stage: "Letter", text: "Prepare the engagement letter draft.", raci: { "Outsourced freelancer": "R", Attorney: "A" }, handoff: "Draft in Clio", target_time: "1 day", linked_sop: "ENG-01" }],
    decisions: [{ if: "a conflict", then: "stop", attorney_decides: true }],
    kpis: [{ name: "Lead response time", measures: "Hours to first reply", kind: "leading", source: "Clio lead report", owner_role: "Attorney", baseline: "measure for 30 days first", target: "under 2 hours", rhythm: "weekly" },
      { name: "Consult to signed", measures: "Percent signed", kind: "lagging", source: "Clio matters report", owner_role: "Attorney", baseline: "40%", target: "55%", rhythm: "weekly" }],
  });
  let r = checkDoc(wf, CTX);
  assertEquals(r.items.find((i) => i.id === "kpis")?.status, "attention", "2 KPIs is too few");
  wf.kpis.push({ name: "Days to signed letter", measures: "Days", kind: "lagging", source: "HubSpot deal report", owner_role: "Attorney", baseline: "9", target: "5", rhythm: "weekly" });
  r = checkDoc(wf, CTX);
  assert(r.items.find((i) => i.id === "kpis")?.detail.includes("Days to signed letter"), "a KPI from a system the firm did not list");
  wf.kpis[2].source = "Start logging: date the letter was signed";
  assertEquals(checkDoc(wf, CTX).items.find((i) => i.id === "kpis")?.status, "pass");
  const g = gigPart(wf);
  assertEquals([g.ok, g.steps.map((x) => x.stage)], [true, ["Inquiry", "Letter"]], "only the freelancer's R steps");
  assertEquals(gigPart(normalizeDoc({ type: "playbook", title: "Upset client" })).reason, "type_not_for_gigs");
  assertEquals(gigPart(normalizeDoc({ type: "policy", title: "AI use" })).reason, "type_not_for_gigs");
  assertEquals(gigPart(goodSop()).checkpoints, [3], "an SOP: every step, with the attorney checkpoints");
});

Deno.test("older playbooks: the type check and the converter keep the content and the attorney points", () => {
  const v1 = normalize({ title: "Open a matter", outcome: "The matter is open", practice_area: "Family law", jurisdiction: "TX", when_to_use: "After the letter is signed", roles: "Paralegal: opens it\nAttorney: approves",
    needs: ["Signed letter"], steps: [{ text: "Create the matter in Clio", who: "Paralegal", tool: "Clio" }, { text: "Approve the matter", who: "Attorney", tag: "keep" }],
    checks: ["Matter number recorded"], review_points: ["Attorney approves the fee"], never_delegate: ["Setting the fee"], deliverables: "An open matter", resources: ["Matter checklist"] });
  assertEquals(classifyLegacy(v1).type, "sop");
  const d = fromLegacy(v1, "sop");
  assertEquals([d.purpose, d.steps[1].attorney_decides, d.steps[1].raci.Attorney, d.quality_check[0], d.done_when], ["The matter is open", true, "R,A", "Matter number recorded", "An open matter"]);
  assert(d.decisions.some((x) => x.attorney_decides && x.if === "Setting the fee"), "never-delegate points become attorney decisions");
  assertEquals(classifyLegacy(normalize({ title: "Upset client", steps: [{ text: "Listen first, then consider whether to offer options" }, { text: "Depending on the client, use one of the fallbacks" }] })).type, "playbook");
});

Deno.test("exports: bold section headings on their own line, the draft banner, RACI, the change log; Word opens", () => {
  const md = docToMarkdown(goodSop(), META);
  for (const h of ["**Header**", "**Purpose**", "**Scope**", "**Trigger**", "**Roles**", "**Before you start**", "**Steps**", "**Decision points and escalation**", "**Timing**", "**Quality check**", "**Done when**", "**Related links**", "**Change log**", "**RACI**"]) assert(md.includes("\n" + h + "\n"), h);
  assert(md.includes("Draft, not approved") && md.includes("ATTORNEY DECIDES"));
  assert(!docToMarkdown(goodSop(), { ...META, status: "approved" }).includes("Draft, not approved"));
  assert(docToCsv(goodSop()).includes("Accountable (A)"));
  const xml = strFromU8(unzipSync(docToDocx(goodSop(), META))["word/document.xml"]);
  assert(xml.includes("Draft, not approved") && xml.includes("Decision points and escalation") && xml.includes("INT-01"));
  assertEquals(changeSummary(goodSop(), { ...goodSop(), purpose: "New purpose." }), "Changed: Purpose");
});

Deno.test("reading the AI's answer", () => {
  const a = readDocAnswer({ document: { type: "sop", title: "X" }, suggested_type: { type: "playbook", reason: "It needs judgment." }, questions: ["Which system?"], notices: ["Removed a client name"] });
  assertEquals([a.body?.title, a.suggested?.type, a.questions.length, a.notices.length], ["X", "playbook", 1, 1]);
  assertEquals(readDocAnswer(null).body, null);
});

Deno.test("images: where they may go, the checks, carried past the AI, sizes, and Word at full width", () => {
  const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";
  const raw = { type: "sop", title: "Open a matter", roles, steps: [st("Create the matter in Clio.", { Paralegal: "R,A" }, { images: [{ id: A, caption: "The New matter button" }, { id: "not-an-id", caption: "x" }] }), st("Add the team.", { Paralegal: "R,A" })],
    section_images: { before_you_start: [{ id: B, caption: "" }], chart: [{ id: A, caption: "x" }] } };
  const b = normalizeDoc(raw);
  assertEquals([b.steps[0].images.length, b.section_images.before_you_start.length, "chart" in b.section_images], [1, 1, false], "bad ids and other types' sections are dropped");
  assertEquals(normalizeDoc({ ...raw, type: "policy" }).section_images, {}, "Policies hold no images");
  assertEquals(normalizeDoc({ ...raw, type: "policy" }).steps.every((x) => !x.images.length), true);
  const noFacts = checkDoc(b, CTX);
  const it = (r: ReturnType<typeof checkDoc>, id: string) => r.items.find((i) => i.id === id)!;
  assertEquals([it(noFacts, "image_checks").status, it(noFacts, "image_checks").images], ["blocking", [A, B]]);
  assertEquals(it(noFacts, "image_captions").detail, "Before you start image is missing a caption.");
  const facts = { [A]: { confirmed: true }, [B]: { confirmed: true } } as any;
  assertEquals(it(checkDoc(b, { ...CTX, images: facts }), "image_checks").status, "pass");
  assertEquals(bodyWords(b), bodyWords({ ...b, steps: b.steps.map((x) => ({ ...x, images: [] })), section_images: {} }), "captions are not words");
  assertEquals(checkDoc(normalizeDoc({ ...raw, steps: [st("x", { P: "R,A" }, { images: [1, 2, 3, 4].map((i) => ({ id: `${i}${i}${i}${i}${i}${i}${i}${i}-1111-4111-8111-111111111111`, caption: "c" })) })] }), { ...CTX, imagesPerSlot: 3 }).items.find((i) => i.id === "image_count")!.status, "attention");
  // The AI never sees images; they come back on the step with the same text, and nothing is lost when the text changes
  const ai = normalizeDoc({ ...withoutImages(b), steps: [st("Create the matter in Clio.", { Paralegal: "R,A" }), st("Add the whole team to the matter.", { Paralegal: "R,A" })] });
  assertEquals(withoutImages(b).steps[0].images, []);
  const back = carryImages(b, ai);
  assertEquals([back.steps[0].images[0].id, back.section_images.before_you_start[0].id], [A, B]);
  assertEquals(carryImages(b, normalizeDoc({ ...ai, steps: [st("Something else entirely.", { Paralegal: "R,A" })] })).steps[0].images[0].id, A);
  assertEquals(carryImages(b, normalizeDoc({ ...ai, type: "playbook" })).steps.every((x) => !x.images.length), true, "a Playbook has no step images");
  const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAK0lEQVR4nO3NMQ0AAAgDsAlDCYqRhQw4mvRvpvpExGKxWCwWi8VisVj8N16B+mj7BBLoxAAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
  assertEquals(imageSize(png), { w: 40, h: 30 });
  assertEquals(imageSize(Uint8Array.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 30, 0, 40, 3, 0, 0, 0, 0, 0, 0])), { w: 40, h: 30 });
  assertEquals(gigPart(b).images, 2);
  const z = unzipSync(docToDocx(b, META, new Map([[A, { bytes: png, ext: "png", w: 40, h: 30 }]])));
  const xml = strFromU8(z["word/document.xml"]);
  assert(z["word/media/image1.png"] && xml.includes('cx="5943600" cy="4457700"') && xml.includes("The New matter button"), "full width, kept in proportion, caption below");
  assert(xml.includes("[Image: no caption]"), "an image not loaded shows as its caption");
  assert(strFromU8(z["[Content_Types].xml"]).includes('Extension="png"'));
  assert(docToMarkdown(b, META).includes("[Image: The New matter button]"));
  assertEquals(changeSummary(b, { ...b, steps: b.steps.map((x) => ({ ...x, images: [] })) }).includes("Images"), true);
});

Deno.test("the Accountable check says which steps have no A and which have more than one", () => {
  const b = normalizeDoc({ type: "sop", title: "X", roles, steps: [st("Search the names.", { Paralegal: "R" }), st("Record the result.", { Paralegal: "R,A", Attorney: "A" }), st("File the notes.", { Paralegal: "R,A" })] });
  const it = checkDoc(b, CTX).items.find((i) => i.id === "one_a")!;
  assertEquals(it.detail, "Step 1 has no Accountable (A). Give each step one owner. Step 2 has more than one Accountable (A). Two owners means no owner.");
  const none = checkDoc(normalizeDoc({ ...b, steps: [st("Search the names.", { Paralegal: "R" }), st("Record it.", { Paralegal: "R" })] }), CTX).items.find((i) => i.id === "one_a")!;
  assertEquals(none.detail, "Steps 1, 2 have no Accountable (A). Give each step one owner.");
});

Deno.test("a conditional step with a clear action passes the verb check (UX review D03)", () => {
  const verbsOf = (texts: string[]) => {
    const b = goodSop();
    b.steps = normalizeDoc({ steps: texts.map((t) => ({ text: t, raci: { Paralegal: "R,A" } })) }).steps;
    return checkDoc(b, CTX).items.find((i) => i.id === "verbs");
  };
  assertEquals(verbsOf(["If the client signs, send the engagement letter.", "When the retainer arrives, open the matter in Clio."])?.status, "pass");
  assertEquals(verbsOf(["If the client signs, the letter goes out."])?.status, "attention", "a condition still needs an action after it");
  assertEquals(verbsOf(["The client gets a call."])?.status, "attention");
});

// Fix (ChatGPT check 13, 2026-11-19): DELA said "I added a final step" for a change that was only a suggestion.
Deno.test("the document chat is told to word a change as a suggestion, never as done", () => {
  for (const sys of [DOC_CHAT_SYSTEM, CHAT_SYSTEM]) assert(sys.includes('word a change as a suggestion that has not been made yet'), sys.slice(0, 80));
  assert(!CHAT_SYSTEM.includes("what you changed"));
});

// Fix (run 44667310501): the drafting rules must not carry the sentence that marks the newcomer check's own prompt,
// or anything that tells the two prompts apart (the test stand-ins, a log search) takes a draft for a check.
Deno.test("the newcomer check's prompt and the drafting rules stay apart", async () => {
  const { RULES, draftSystem, FIX_SYSTEM } = await import("./lib/documents/ai.ts");
  const { NEWCOMER_SYSTEM, NEWCOMER_FILL_SYSTEM } = await import("./lib/documents/newcomer.ts");
  const mark = "has never worked with this firm";
  assert(NEWCOMER_SYSTEM.includes(mark));
  for (const p of [RULES, draftSystem("sop"), FIX_SYSTEM, NEWCOMER_FILL_SYSTEM]) assert(!p.includes(mark), p.slice(0, 60));
  assert(RULES.includes("new to the firm") && RULES.includes("[Add where this lives]"), "new drafts are written for someone new");
  assert(!NEWCOMER_FILL_SYSTEM.includes("fixing a law firm document") && !NEWCOMER_SYSTEM.includes("writing one"));
});

Deno.test("step 72: a step says where it comes from; code never trusts a label over an open placeholder", async () => {
  const { settleBasis, gigPrereqs } = await import("./lib/documents/model.ts");
  const { RULES } = await import("./lib/documents/ai.ts");
  const doc = normalizeDoc({ type: "sop", title: "Send the newsletter", roles, steps: [
    { text: "Draft the newsletter in Mailchimp.", basis: "said" }, { text: "Send a test to yourself.", basis: "proposed" },
    { text: "Open the list.", menu_path: "[Add the menu path in your system]", basis: "said" }, { text: "Archive the campaign.", basis: "made up" }, { text: "Check this: who approves the send?" }] });
  assertEquals(doc.steps.map((s) => s.basis), ["said", "proposed", "said", undefined, undefined], "only the four known labels are kept");
  assertEquals("basis" in doc.steps[3], false, "a step with no label keeps its old shape");
  assertEquals(settleBasis(doc).steps.map((s) => s.basis), ["said", "proposed", "unknown", undefined, "unknown"], "a step that still has a placeholder or a Check this is not known, whatever the label said");
  const old = normalizeDoc({ type: "sop", title: "Old", roles, steps: [{ text: "Check this: the fee." }, { text: "File it." }] });
  assertEquals(settleBasis(old).steps.map((s) => s.basis), [undefined, undefined], "a document written before labels gets none added");
  // DELA's answer goes through the same rule
  const read = readDocAnswer({ document: { type: "sop", title: "T", roles, steps: [{ text: "Call the client. Check this: which number?", basis: "said" }, { text: "Log the call.", basis: "source" }] } });
  assertEquals(read.body!.steps.map((s) => s.basis), ["unknown", "source"]);
  assert(RULES.includes('"proposed": it is your own suggestion') && RULES.includes("a step nobody stated is \"proposed\""), "Dela AI is told to label its own suggestions as such");
  assertEquals(gigPrereqs(doc, [2, 3]).map((x) => x.no), [1]);
});

// Step 126: a Workflow's "Starts when" is a list of triggers, as an SOP's "Trigger" is. The sentence stays in start_point.
const DOC126 = "7d0c2a4e-1b3f-4c5d-8e9f-0a1b2c3d4e5f";
const docTrig126 = { kind: "document", doc: DOC126, title: "Intake checklist", code: "INT-01" };
const wf126 = (extra: Record<string, unknown> = {}) => ({ type: "workflow", title: "Inquiry to consult", owner_role: "Attorney", process_owner_role: "Attorney", end_point: "Consult booked", roles,
  steps: [{ stage: "Inquiry", text: "Answer the inquiry.", raci: { Paralegal: "R", Attorney: "A" } }], ...extra });

Deno.test("step 126: a Workflow saved before step 126 reads its Starts when words as one trigger", async () => {
  const { triggerField } = await import("./lib/documents/model.ts");
  assertEquals([triggerField("workflow"), triggerField("sop"), triggerField("playbook")], ["start_point", "trigger", "trigger"]);
  const old = normalizeDoc(wf126({ start_point: "An inquiry", triggers: [] }));
  assertEquals(old.triggers.map((g) => [g.kind, g.text]), [["event", "An inquiry"]], "an empty list beside the words: the words are the trigger");
  assertEquals(normalizeDoc(wf126({ start_point: "An inquiry" })).triggers.map((g) => g.text), ["An inquiry"], "no list at all reads the same");
  assertEquals(normalizeDoc(wf126({ start_point: "", triggers: [] })).triggers, [], "no words and no list: no trigger");
  assertEquals(old.start_point, "An inquiry");
});

Deno.test("step 126: on a Workflow the triggers and the Starts when words stay the same on every save", async () => {
  const { syncOldFields } = await import("./lib/documents/model.ts");
  const save = (before: DocBody | null, raw: Record<string, unknown>) => syncOldFields(before, normalizeDoc(raw), raw);
  const first = save(null, wf126({ start_point: "An inquiry", triggers: [] })).body;
  assertEquals(first.triggers.map((g) => g.text), ["An inquiry"]);
  // A document trigger added beside the event: both, joined by "; or "
  let r = save(first, { ...first, triggers: [...first.triggers, docTrig126] });
  assertEquals([r.body.start_point, r.kept], ["An inquiry; or Intake checklist (INT-01) is completed.", []]);
  assertEquals(r.body.triggers.map((g) => g.kind), ["event", "document"]);
  // Only the document trigger: its sentence
  r = save(first, { ...first, triggers: [docTrig126] });
  assertEquals([r.body.start_point, r.body.trigger], ["Intake checklist (INT-01) is completed.", ""], "the Workflow's words go in Starts when, never in Trigger");
  const withDoc = r.body;
  // Every trigger taken out: the words go too
  r = syncOldFields(withDoc, { ...withDoc, triggers: [] });
  assertEquals([r.body.start_point, r.body.triggers], ["", []]);
  r = save(withDoc, { ...withDoc, triggers: [], start_point: "" });
  assertEquals([r.body.start_point, r.body.triggers], ["", []], "from the browser: an empty list and no words");
  // Only the words changed, with one plain trigger: the trigger is rebuilt from the words and keeps its id
  r = save(first, { ...first, start_point: "A call comes in" });
  assertEquals([r.body.triggers.map((g) => [g.kind, g.text]), r.body.triggers[0].id, r.kept], [[["event", "A call comes in"]], first.triggers[0].id, []]);
  assertEquals(r.body.start_point, "A call comes in");
  // Only the words changed while a document trigger is there: the list stays, the words are written from it again
  r = save(withDoc, { ...withDoc, start_point: "Something else" });
  assertEquals([r.body.start_point, r.body.triggers.map((g) => g.doc), r.kept], ["Intake checklist (INT-01) is completed.", [DOC126], ["Starts when"]]);
});

Deno.test("step 126: an SOP's Trigger works as before, and its start_point is never touched", async () => {
  const { syncOldFields } = await import("./lib/documents/model.ts");
  const raw0 = { ...goodSop(), start_point: "Left alone" };
  const first = syncOldFields(null, normalizeDoc(raw0), raw0).body;
  assertEquals([first.trigger, first.triggers.map((g) => g.text), first.start_point], ["A prospective client asks for a consult.", ["A prospective client asks for a consult."], "Left alone"]);
  const raw1 = { ...first, triggers: [...first.triggers, docTrig126] };
  let r = syncOldFields(first, normalizeDoc(raw1), raw1);
  assertEquals([r.body.trigger, r.body.start_point, r.kept], ["A prospective client asks for a consult.; or Intake checklist (INT-01) is completed.", "Left alone", []]);
  const raw2 = { ...r.body, trigger: "Free words" };
  r = syncOldFields(r.body, normalizeDoc(raw2), raw2);
  assertEquals([r.body.trigger, r.body.start_point, r.kept], ["A prospective client asks for a consult.; or Intake checklist (INT-01) is completed.", "Left alone", ["Trigger"]]);
  const raw3 = { ...first, trigger: "A call comes in" };
  r = syncOldFields(first, normalizeDoc(raw3), raw3);
  assertEquals([r.body.triggers.map((g) => g.text), r.body.start_point], [["A call comes in"], "Left alone"]);
  const raw4 = { ...first, triggers: [] };
  r = syncOldFields(first, normalizeDoc(raw4), raw4);
  assertEquals([r.body.trigger, r.body.triggers], ["", []], "an SOP's empty list is read as it is");
});

Deno.test("step 126: a freelancer's copy of a Workflow names no document of the firm in Starts when", async () => {
  const { freelancerCopy, syncOldFields, OTHER_DOC_TRIGGER } = await import("./lib/documents/model.ts");
  const raw = wf126({ triggers: [{ kind: "event", text: "An inquiry" }, docTrig126] });
  const wf = syncOldFields(null, normalizeDoc(raw), raw).body;
  assert(wf.start_point.includes("Intake checklist (INT-01)"), "the firm's own copy names the document");
  const fc = freelancerCopy(wf, null);
  assert(fc.start_point.includes(OTHER_DOC_TRIGGER), fc.start_point);
  assert(!fc.start_point.includes("Intake checklist") && !fc.start_point.includes("INT-01"), fc.start_point);
  assertEquals(fc.start_point, "An inquiry; or " + OTHER_DOC_TRIGGER);
  const md = docToMarkdown(fc, META);
  assert(!md.includes("Intake checklist") && !md.includes(DOC126), "nor does the file made from it");
  // Only a document trigger: the plain words alone
  const raw2 = wf126({ triggers: [docTrig126] });
  assertEquals(freelancerCopy(syncOldFields(null, normalizeDoc(raw2), raw2).body, null).start_point, OTHER_DOC_TRIGGER);
});

// Fix (AI review of step 126, must fix): "Next after this is done" in a Workflow's export named the firm's other
// documents, and the freelancer's copy kept those links. Fix (AI review 83): every link of a Workflow to a Library
// document is left out of the copy, whatever its kind, and the gig page names none that the firm did not attach.
Deno.test("Fix step 126: a freelancer's copy and gig page of a Workflow leave out the firm's other documents", async () => {
  const { freelancerCopy, syncOldFields } = await import("./lib/documents/model.ts");
  const { gigRelated } = await import("./app.ts");
  const NEXT = "55555555-5555-4555-8555-555555555555", WITH = "66666666-6666-4666-8666-666666666666", REF = "77777777-7777-4777-8777-777777777777";
  const raw = wf126({ triggers: [{ kind: "event", text: "An inquiry" }], related_links: [{ label: "Secret billing workflow", url: "", kind: "next", doc: NEXT }, { label: "Call the client back", url: "", kind: "next" }, { label: "Fee schedule", url: "https://example.org/fees", kind: "with" }, { label: "Hidden pay policy", url: "", kind: "with", doc: WITH }, { label: "Shared letters playbook", url: "", kind: "next", doc: REF }] });
  const wf = syncOldFields(null, normalizeDoc(raw), raw).body;
  assert(docToMarkdown(wf, META).includes("Next after this is done: Secret billing workflow; Call the client back"), "the firm's own file names them");
  const fc = freelancerCopy(wf, null);
  assert(!fc.related_links.some((l) => l.doc), JSON.stringify(fc.related_links));
  const md = docToMarkdown(fc, META);
  for (const no of ["Secret billing workflow", "Hidden pay policy", NEXT, WITH]) assert(!md.includes(no), no + " in " + md);
  assert(md.includes("Next after this is done: Call the client back"), "what the firm typed itself stays");
  // The gig page: a hired or invited freelancer sees only the firm's own words, web links and the attached document
  const refs = [{ id: REF, title: "Shared letters playbook", doc_id: "PB-01" }];
  for (const see of ["titles", "shared"] as const) {
    const g = gigRelated(wf, refs, see);
    assertEquals(g.map((x) => x.title), ["Call the client back", "Shared letters playbook", "Fee schedule"], see + ": " + JSON.stringify(g));
    assert(!JSON.stringify(g).includes(NEXT) && !JSON.stringify(g).includes(WITH), see);
  }
  assertEquals(gigRelated(wf, refs, "all").length, 5, "the firm's own preview lists every link, saying what is shared");
  // An SOP's copy and gig page are as they were: a hired freelancer reads the title of a document not shared
  const sop = normalizeDoc({ ...goodSop(), related_links: [{ label: "Archive the file", url: "", kind: "next", doc: NEXT }] });
  assertEquals(freelancerCopy(sop, null).related_links.map((l) => l.doc), [NEXT]);
  assertEquals(gigRelated(sop, [], "titles").map((x) => x.title), ["Archive the file"]);
});

// Fix (AI review 83, must fix): a Workflow whose saved list disagreed with its typed "Starts when" words (an SOP's
// triggers kept through "Change type") had the typed words replaced by the old list on the next save
Deno.test("Fix step 126: a Workflow's typed Starts when words win over a leftover trigger list that names no document", async () => {
  const { syncOldFields } = await import("./lib/documents/model.ts");
  const raw = wf126({ start_point: "The client signs the engagement letter.", triggers: [{ id: "gold", kind: "event", text: "A new SOP request comes in." }] });
  const b = normalizeDoc(raw);
  assertEquals(b.triggers.map((g) => [g.id, g.kind, g.text]), [["gold", "event", "The client signs the engagement letter."]]);
  const saved = syncOldFields(null, b, raw).body;
  assertEquals([saved.start_point, saved.triggers.length], ["The client signs the engagement letter.", 1]);
  // Saved again from that version, with nothing changed: still the typed words
  const again = syncOldFields(saved, normalizeDoc(JSON.parse(JSON.stringify(saved))), saved);
  assertEquals([again.body.start_point, again.kept], ["The client signs the engagement letter.", []]);
  // A list that says the same as the words (spaces aside) stays as it is, with every trigger
  const two = normalizeDoc(wf126({ start_point: "A consult is booked.;  or a referral arrives.", triggers: [{ id: "g1", kind: "event", text: "A consult is booked." }, { id: "g2", kind: "event", text: "a referral arrives." }] }));
  assertEquals(two.triggers.map((g) => g.id), ["g1", "g2"]);
  // A list that names another document is the news, as before: its words are written from it on save
  const doc = normalizeDoc(wf126({ start_point: "Typed long ago.", triggers: [{ id: "g3", kind: "document", doc: "88888888-8888-4888-8888-888888888888", title: "Intake", code: "INT-01" }] }));
  assertEquals(doc.triggers.map((g) => g.kind), ["document"]);
  // A Workflow saved before step 126 (no list) still turns its words into its first trigger
  assertEquals(normalizeDoc(wf126({ start_point: "An inquiry comes in.", triggers: undefined })).triggers.map((g) => g.text), ["An inquiry comes in."]);
});

Deno.test("step 126: what the AI reads leaves out a Workflow's trigger list that only repeats Starts when", async () => {
  const { withoutMirrors } = await import("./lib/documents/model.ts");
  const plain = normalizeDoc(wf126({ start_point: "An inquiry", triggers: [{ id: "gabc", kind: "event", text: "An inquiry" }] }));
  assertEquals("triggers" in withoutMirrors(plain), false, "a list that says what the words say is left out");
  const more = normalizeDoc(wf126({ start_point: "Intake checklist (INT-01) is completed.", triggers: [docTrig126] }));
  assertEquals(withoutMirrors(more).triggers?.map((g) => g.doc), [DOC126], "a list that holds more goes along");
  // An SOP still compares with its Trigger words
  const sop = normalizeDoc({ ...goodSop(), start_point: "Unrelated" });
  assertEquals("triggers" in withoutMirrors(sop), false);
});

Deno.test("step 126: a Workflow's export has one Starts when line per trigger and names what comes next", async () => {
  const { syncOldFields } = await import("./lib/documents/model.ts");
  const raw = wf126({ triggers: [{ kind: "event", text: "An inquiry" }, docTrig126],
    related_links: [{ label: "Send the engagement letter", url: "ENG-01", kind: "next" }, { label: "Fee schedule", url: "", kind: "with" }, { label: "Book the consult", url: "", kind: "next" }] });
  const wf = syncOldFields(null, normalizeDoc(raw), raw).body;
  const md = docToMarkdown(wf, META);
  assert(md.includes("Starts when: An inquiry\n"), md);
  assert(md.includes("Starts when: Intake checklist (INT-01) is completed."), md);
  assert(!md.includes("Starts when: An inquiry; or"), "two triggers: two lines, not one joined sentence");
  assert(md.includes("Next after this is done: Send the engagement letter (ENG-01); Book the consult"), md);
  assert(!/Next after this is done:[^\n]*Fee schedule/.test(md), "a document used with it is not next");
  const xml = strFromU8(unzipSync(docToDocx(wf, META))["word/document.xml"]);
  assert(xml.includes("Next after this is done") && xml.includes("Starts when: Intake checklist (INT-01) is completed."), "Word too");
  // One trigger and nothing next: one line from the words, no "Next" line
  const one = normalizeDoc(wf126({ start_point: "An inquiry", triggers: [] }));
  const md1 = docToMarkdown(one, META);
  assertEquals(md1.split("Starts when:").length - 1, 1);
  assert(md1.includes("Starts when: An inquiry") && !md1.includes("Next after this is done"), md1);
  assert(docToMarkdown(normalizeDoc(wf126({})), META).includes("Starts when: Not set"));
});

Deno.test("Fix step 126c: a reader who cannot open a linked document never sees its saved name, code or step", async () => {
  const { refsSeen, HIDDEN_DOC } = await import("./lib/documents/model.ts");
  const secret = "99999999-9999-4999-8999-999999999999", open = "77777777-7777-4777-8777-777777777777";
  const b = normalizeDoc(wf126({
    triggers: [{ id: "g1", kind: "document", doc: secret, title: "Partner merger plan", code: "SEC-09", step: "s9", step_no: 4, step_text: "Board votes" },
      { id: "g2", kind: "document", doc: open, title: "Intake", code: "INT-01" }],
    related_links: [{ label: "Partner merger plan", url: "", kind: "next", doc: secret }, { label: "Intake", url: "", kind: "next", doc: open }],
  }));
  b.start_point = "Step 4, Board votes, of Partner merger plan (SEC-09) is done.; or Intake (INT-01) is completed.";
  const seen = refsSeen(b, new Map([[open, "Intake"]]));
  const words = JSON.stringify(seen);
  for (const w of ["Partner merger plan", "SEC-09", "Board votes"]) assertEquals(words.includes(w), false, w);
  assertEquals(seen.related_links.map((l) => [l.label, l.doc]), [[HIDDEN_DOC, secret], ["Intake", open]]);
  assertEquals(seen.triggers.map((g) => [g.doc, g.title]), [[secret, ""], [open, "Intake"]]);
  assertEquals(seen.start_point, "Step 4 of Another document is done.; or Intake (INT-01) is completed.");
  // The export of what this reader sees names neither
  const md = docToMarkdown(seen, META);
  assert(!md.includes("Partner merger plan") && !md.includes("SEC-09"), md);
  // A reader who may open both sees the document as it was saved
  assertEquals(refsSeen(b, new Map([[open, "Intake"], [secret, "Partner merger plan"]])), b);
});

Deno.test("Fix step 126c: a part of a body with the steps alone (a chat card) reads as no links and no triggers", async () => {
  const { refsSeen, docRefs } = await import("./lib/documents/model.ts");
  const part = { steps: [{ id: "s1", text: "Check the trust balance.", uses: { doc: "77777777-7777-4777-8777-777777777777", title: "Intake" } }] } as any;
  assertEquals(docRefs(part), ["77777777-7777-4777-8777-777777777777"]);
  assertEquals(refsSeen(part, new Map()), part, "nothing to hide outside the steps, which usesSeen covers");
  assertEquals(docRefs({} as any), []);
});
