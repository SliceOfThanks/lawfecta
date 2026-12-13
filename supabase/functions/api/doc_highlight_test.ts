// Highlights in a document's text (the owner, 2026-12-13: "highlight text in yellow, pink and green"): the stored
// marks, what the cleaning takes away, what the checks, Dela AI, the hand-over and the exports read.
//   deno test -A supabase/functions/api/doc_highlight_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { strFromU8, unzipSync } from "npm:fflate@0.8.2";
import { cleanHighlights, cleanMarks, HIGHLIGHTS, highlightsOnly, inlineSegs, marksToHtml, marksToMarkdown, richBlocks, stripMarks, withoutHighlights } from "./lib/documents/marks.ts";
import { aiEdited, bodyWords, carryHighlights, changeSummary, checkDoc, docToDocx, docToHtml, docToMarkdown, freelancerCopy, gigPart, normalizeDoc, plainDoc, type DocBody } from "./lib/documents/model.ts";

const META = { version: 2, date: "2026-12-13", status: "draft", firm: "Example Legal", doc_id: "INT-01", last_reviewed: "", next_review: "2027-03-13", changes: [{ at: "2026-12-13", what: "First version", by: "Attorney", approved_by: "" }] };
const roles = ["Attorney", "Paralegal"];
const st = (text: string, raci: Record<string, string>, extra: Record<string, unknown> = {}) => ({ text, raci, role: Object.keys(raci)[0], ...extra });
const sop = (x: Record<string, unknown> = {}): DocBody => normalizeDoc({
  type: "sop", title: "Run a conflict check", lifecycle: "INT", owner_role: "Paralegal", roles, purpose: "Find {hl:yellow}conflicts{/hl} before a consult.", scope: "Every new matter, all practice areas.",
  trigger: "A prospective client asks for a consult.", before_you_start: ["Access to {hl:green}Clio{/hl}"], timing: "Within 1 business day of the request.", quality_check: ["The result is in the matter notes"],
  done_when: "The result is {hl:pink}recorded{/hl}.", saved_in: "Clio, matter notes",
  steps: [st("Search the {hl:pink}**party names**{/hl} in Clio.", { Paralegal: "R,A" }, { menu_path: "Clio > Contacts > Search" }), st("Record the search results in the matter notes.", { Paralegal: "R,A", Attorney: "I" }),
    st("Decide whether to accept the matter.", { Attorney: "R,A", Paralegal: "C" }, { attorney_decides: true })], ...x,
});
const esc = (t: string) => t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const lum = (hex: string) => { const c = [0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255).map((v) => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

Deno.test("a highlight is one of three named marks in the text: yellow, pink, green", () => {
  assertEquals(inlineSegs("Close {hl:yellow}every matter{/hl} the {hl:pink}same{/hl} {hl:green}way{/hl}."),
    [{ t: "Close " }, { t: "every matter", hl: "yellow" }, { t: " the " }, { t: "same", hl: "pink" }, { t: " " }, { t: "way", hl: "green" }, { t: "." }]);
  assertEquals(Object.keys(HIGHLIGHTS), ["yellow", "pink", "green"]);
  // Dark words on each tint read at 4.5 to 1 or better (the web page and Word exports)
  for (const h of Object.values(HIGHLIGHTS)) assert(contrast(h.tint, h.ink) >= 4.5, h.name + " " + contrast(h.tint, h.ink));
  // With bold, italic, underline and a link, in either order
  assertEquals(inlineSegs("**{hl:yellow}a{/hl}** {hl:pink}*b* __c__{/hl}"), [{ t: "a", b: true, hl: "yellow" }, { t: " " }, { t: "b", i: true, hl: "pink" }, { t: " ", hl: "pink" }, { t: "c", u: true, hl: "pink" }]);
  assertEquals(inlineSegs("{hl:green}[the form](https://example.com/f){/hl}"), [{ t: "the form", href: "https://example.com/f", hl: "green" }]);
  assertEquals(inlineSegs("[{hl:green}the form{/hl}](https://example.com/f)"), [{ t: "the form", href: "https://example.com/f" }], "the words of a link carry no marks of their own");
  // In a list, a heading, an aligned line and a table cell
  const bl = richBlocks("- {hl:yellow}one{/hl}\n## {hl:pink}Head{/hl}\n{center} {hl:green}mid{/hl}\n| {hl:yellow}a{/hl} | b |");
  assertEquals(bl.map((b) => b.kind), ["ul", "h1", "p", "table"]);
  assertEquals((bl[0] as any).lines[0][0], { t: "one", hl: "yellow" });
  assertEquals((bl[1] as any).lines[0][0], { t: "Head", hl: "pink" });
  assertEquals((bl[2] as any).align, "center");
  assertEquals((bl[3] as any).rows[0][0][0], { t: "a", hl: "yellow" });
});

Deno.test("anything that is not one of the three stays words: no free colour, nothing unclosed, nothing a member typed", () => {
  // Read as written (older code, and a text that was never cleaned): the mark is words, nothing breaks
  assertEquals(inlineSegs("{hl:purple}x{/hl}"), [{ t: "{hl:purple}x{/hl}" }]);
  assertEquals(inlineSegs("{hl:#ff0000}x{/hl}"), [{ t: "{hl:#ff0000}x{/hl}" }]);
  assertEquals(inlineSegs("{hl:yellow}never closed"), [{ t: "{hl:yellow}never closed" }]);
  assertEquals(inlineSegs("a close {/hl} alone"), [{ t: "a close {/hl} alone" }]);
  assertEquals(inlineSegs("{HL:yellow}x{/hl}"), [{ t: "{HL:yellow}x{/hl}" }]);
  // A highlight never crosses a line
  assertEquals(stripMarks("{hl:yellow}one\ntwo{/hl}"), "{hl:yellow}one\ntwo{/hl}");
  // What the member typed themself is kept with a backslash and read back as typed
  assertEquals(inlineSegs("type \\{hl:yellow}word\\{/hl} to mark"), [{ t: "type {hl:yellow}word{/hl} to mark" }]);
  // Saving cleans them away and keeps the words
  assertEquals(cleanMarks("{hl:purple}x{/hl} and {hl:#ff0000}y{/hl}"), "x and y");
  assertEquals(cleanMarks("{hl:yellow}never closed"), "never closed");
  assertEquals(cleanMarks("a close {/hl} alone"), "a close  alone");
  assertEquals(cleanMarks("{hl:yellow}{/hl}empty"), "empty");
  assertEquals(cleanMarks("{hl:yellow}a {hl:yellow}b{/hl} c{/hl}"), "{hl:yellow}a b{/hl} c");
  assertEquals(cleanMarks("{hl:yellow}a {hl:pink}b{/hl} c{/hl}"), "{hl:yellow}a {/hl}{hl:pink}b{/hl} c");
  assertEquals(cleanMarks("{hl:yellow}one\ntwo{/hl}"), "one\ntwo");
  assertEquals(cleanMarks("| {hl:yellow}a | b{/hl} |"), "| a | b |", "a highlight never crosses a table cell");
  assertEquals(cleanMarks("| {hl:yellow}a{/hl} | b |"), "| {hl:yellow}a{/hl} | b |");
  assertEquals(cleanMarks("\\{hl:yellow}typed\\{/hl}"), "\\{hl:yellow}typed\\{/hl}");
  assertEquals(cleanMarks('{hl:yellow" onmouseover="x}y{/hl}'), '{hl:yellow" onmouseover="x}y', "a mark with anything else in it is not a mark; the close with nothing open goes");
  // A good one is left exactly as it is, and cleaning twice changes nothing
  const good = "Close {hl:yellow}**every matter**{/hl} the {hl:pink}[same way](https://example.com/way){/hl}.";
  assertEquals(cleanMarks(good), good);
  for (const t of ["{hl:yellow}a {hl:pink}b{/hl} c{/hl}", "{hl:green}x", "x{/hl}{/hl}", good]) assertEquals(cleanMarks(cleanMarks(t)), cleanMarks(t));
  assertEquals(cleanHighlights("no marks here"), "no marks here");
});

Deno.test("older documents open unchanged", () => {
  for (const t of ["Plain words.", "**bold** and *italic* and __under__", "{center} A centered line", "Use {client name} in the letter", "a == b and c==d==e", "{hl} {hl:} {/h} { hl:yellow }", "- a bullet\n1. a number\n| a | b |",
    "![cap](image:11111111-2222-3333-4444-555555555555)", "@[Intro](https://youtu.be/abcdefghijk)"]) {
    assertEquals(cleanMarks(t), t);
    assertEquals(withoutHighlights(t), t);
    assertEquals(stripMarks(highlightsOnly(t)), stripMarks(t));
    assert(!richBlocks(t).some((b) => "lines" in b && b.lines.some((l) => l.some((s) => s.hl))), t);
  }
  const old = normalizeDoc({ type: "sop", title: "Old", purpose: "Find conflicts before a consult.", steps: [{ text: "Search the **party names**.", role: "Paralegal" }] });
  assertEquals(old.purpose, "Find conflicts before a consult.");
  assertEquals(old.steps[0].text, "Search the **party names**.");
});

Deno.test("saving keeps a highlight; the checks, the word count, a gig and Dela AI read the words without it", () => {
  const b = sop();
  assertEquals(b.purpose, "Find {hl:yellow}conflicts{/hl} before a consult.");
  assertEquals(b.steps[0].text, "Search the {hl:pink}**party names**{/hl} in Clio.");
  const bad = normalizeDoc({ type: "sop", title: "T", purpose: "A {hl:orange}free{/hl} colour and {hl:yellow}one not closed", steps: [{ text: "Step {hl:pink}one{/hl}.", role: "Paralegal" }] });
  assertEquals(bad.purpose, "A free colour and one not closed");
  assertEquals(bad.steps[0].text, "Step {hl:pink}one{/hl}.");
  // The marks are looks
  assertEquals(stripMarks(b.purpose), "Find conflicts before a consult.");
  assertEquals(stripMarks(b.steps[0].text), "Search the party names in Clio.");
  const plain = plainDoc(b), same = sop({ purpose: "Find conflicts before a consult.", before_you_start: ["Access to Clio"], done_when: "The result is recorded.",
    steps: [st("Search the party names in Clio.", { Paralegal: "R,A" }, { menu_path: "Clio > Contacts > Search" }), b.steps[1], b.steps[2]] });
  assert(!JSON.stringify(plain).includes("{hl:") && !JSON.stringify(plain).includes("{/hl}"), "what Dela AI and the checks are given holds no highlight");
  assertEquals(plain.purpose, same.purpose);
  assertEquals(bodyWords(b), bodyWords(same));
  const ctx = { systems: ["Clio"], maxWords: 900, maxConsulted: 2, kpiMin: 3, kpiMax: 5, skipped: [] as string[] };
  assertEquals(checkDoc(b, ctx).items.map((i) => i.id + i.status), checkDoc(same, ctx).items.map((i) => i.id + i.status));
  // A gig hands over the plain words
  const part = gigPart(b);
  assertEquals(part.steps[0].text, "Search the party names in Clio.");
  assertEquals(part.purpose, "Find conflicts before a consult.");
  // Beside them, the same words with the highlight only: bold and the rest are taken out, the words are the same
  assertEquals(highlightsOnly(b.steps[0].text), "Search the {hl:pink}party names{/hl} in Clio.");
  assertEquals(stripMarks(highlightsOnly(b.steps[0].text)), part.steps[0].text);
  assertEquals(highlightsOnly("{hl:yellow}a **b**{/hl} [c](https://example.com/c) \\{hl:pink}typed"), "{hl:yellow}a b{/hl} c \\{hl:pink}typed");
  assertEquals(highlightsOnly("| {hl:yellow}a{/hl} | b |\n- {hl:green}c{/hl}"), "{hl:yellow}a{/hl}, b\n{hl:green}c{/hl}");
  // The freelancer's file keeps the highlight, as it keeps bold
  assertEquals(freelancerCopy(b, null).steps[0].text, "Search the {hl:pink}**party names**{/hl} in Clio.");
});

Deno.test("the exports: the three colours on a web page and in Word, ==words== in Markdown", () => {
  const h = marksToHtml("A {hl:yellow}yellow{/hl}, a {hl:pink}**pink**{/hl} and a {hl:green}[green](https://example.com/g){/hl} <b>.", esc);
  assertEquals(h, '<p>A <mark class="hl hl-yellow" style="background-color:#FFF3A3;color:#1C2230" title="Highlighted yellow">yellow</mark>, a <mark class="hl hl-pink" style="background-color:#FFD1E3;color:#1C2230" title="Highlighted pink"><strong>pink</strong></mark> and a ' +
    '<a href="https://example.com/g" rel="noopener noreferrer"><mark class="hl hl-green" style="background-color:#C9F2D0;color:#1C2230" title="Highlighted green">green</mark></a> &lt;b&gt;.</p>');
  assertEquals(marksToHtml("{hl:red}x{/hl} <script>", esc), "<p>{hl:red}x{/hl} &lt;script&gt;</p>", "an unknown colour is words, and every word is escaped");
  const b = sop();
  const html = docToHtml(b, META);
  assert(html.includes('<mark class="hl hl-yellow" style="background-color:#FFF3A3;color:#1C2230" title="Highlighted yellow">conflicts</mark>'), "web page: yellow");
  assert(html.includes('title="Highlighted pink"><strong>party names</strong></mark>') && html.includes('title="Highlighted green">Clio</mark>'), "web page: pink with bold, and green");
  assert(!html.includes("{hl:") && !html.includes("{/hl}"));
  const xml = strFromU8(unzipSync(docToDocx(b, META))["word/document.xml"]);
  assert(xml.includes('<w:shd w:val="clear" w:color="auto" w:fill="FFF3A3"/></w:rPr><w:t xml:space="preserve">conflicts</w:t>'), "Word: yellow shading on the words");
  assert(/<w:b\/>[^>]*(<[^>]*>)*<w:shd w:val="clear" w:color="auto" w:fill="FFD1E3"\/><\/w:rPr><w:t xml:space="preserve">party names<\/w:t>/.test(xml), "Word: pink with bold");
  assert(xml.includes('w:fill="C9F2D0"') && !xml.includes("{hl:") && !xml.includes("{/hl}"), "Word: green, and no mark as text");
  const md = docToMarkdown(b, META);
  assert(md.includes("Find ==conflicts== before a consult.") && md.includes("Search the ==**party names**== in Clio.") && !md.includes("{hl:"), "Markdown: ==words==");
  assertEquals(marksToMarkdown("{hl:pink}a{/hl} \\{hl:pink}typed\\{/hl} {hl:teal}b{/hl}\n| {hl:green}c{/hl} | d |"), "==a== {hl:pink}typed{/hl} b\n| ==c== | d |\n| --- | --- |");
});

Deno.test("a highlight is not a change of wording in the list of versions", () => {
  const before = sop({ purpose: "Find conflicts before a consult." }), after = sop();
  assertEquals(withoutHighlights(after.purpose), before.purpose);
  assertEquals(withoutHighlights("{hl:pink}**a**{/hl} \\{hl:pink}b"), "**a** \\{hl:pink}b", "only the highlight goes; bold and typed words stay");
  assertEquals(changeSummary(before, after), "Changed: Highlights");
  assertEquals(changeSummary(after, before), "Changed: Highlights");
  assertEquals(changeSummary(after, after), "No change to the content");
  const reworded = sop({ purpose: "Find {hl:yellow}every conflict{/hl} before a consult." });
  assertEquals(changeSummary(before, reworded), "Changed: Purpose");
  const both = sop({ purpose: "Find {hl:yellow}conflicts{/hl} before a consult.", scope: "Every new matter." });
  assertEquals(changeSummary(before, both), "Changed: Scope, Highlights");
});

Deno.test("Dela AI's edits keep a highlight where the words are unchanged, and drop it where they are reworded", () => {
  const before = sop();
  // What the AI hands back: plain words. One step reworded, the purpose and the first step word for word.
  const ai = plainDoc(sop());
  ai.steps[1] = { ...ai.steps[1], text: "Write the search results in the matter notes." };
  ai.done_when = "The result is written down.";
  const next = aiEdited(before, ai, []);
  assertEquals(next.purpose, "Find {hl:yellow}conflicts{/hl} before a consult.");
  assertEquals(next.steps[0].text, "Search the {hl:pink}**party names**{/hl} in Clio.");
  assertEquals(next.before_you_start, ["Access to {hl:green}Clio{/hl}"]);
  assertEquals(next.steps[1].text, "Write the search results in the matter notes.");
  assertEquals(next.done_when, "The result is written down.");
  // A document without highlights goes through untouched
  const plain = plainDoc(sop());
  assertEquals(carryHighlights(plain, { ...plain, purpose: "New words." }).purpose, "New words.");
  assertEquals(JSON.stringify(carryHighlights(plain, plain)), JSON.stringify(plain));
  // A highlighted line that reads the same as a role or a system never changes the role or the system
  const one = normalizeDoc({ ...sop(), before_you_start: ["{hl:yellow}Paralegal{/hl}", "{hl:pink}Clio{/hl}"] });
  const back = carryHighlights(one, plainDoc(one));
  assertEquals(back.before_you_start, ["{hl:yellow}Paralegal{/hl}", "{hl:pink}Clio{/hl}"]);
  assertEquals(JSON.stringify(back.roles), JSON.stringify(plainDoc(one).roles));
  assertEquals(JSON.stringify(back.steps.map((st) => [st.role, st.system])), JSON.stringify(plainDoc(one).steps.map((st) => [st.role, st.system])));
  assertEquals(JSON.stringify(back).split("{hl:").length, JSON.stringify(one).split("{hl:").length);
});
