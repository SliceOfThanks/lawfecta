// Browser test of the highlight in the formatting bar of the document page, and of the bar keeping the chosen words
// on a touch screen (the owner, 2026-12-13: "when I am editing text on mobile I cannot highlight to bold, italic, etc.
// Add to the edit bar a highlight feature so they can highlight text in yellow, pink and green").
// Wide screen and iPhone 13 with touch: each colour, taking a highlight off, a highlight with bold, in a list and on a
// link, "Undo", saved and read back after a reload, the reading view, the freelancer's copy, the exports, the colours
// in light and dark mode, and "B", "I", "U" tapped with a finger after words were chosen.
// Real widgets, api and database (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/doc-highlight-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
const { chromium, devices } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
const ATT = 5730, FL = 5731;
const WIDE = { viewport: { width: 1500, height: 950 } }, PHONE = devices["iPhone 13"];
const q = (v) => "'" + String(v).replace(/'/g, "''") + "'";

async function open(browser, uid, opts, query) {
  const ctx = await browser.newContext(Object.assign({ acceptDownloads: true }, opts));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${query || ""}`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2500));
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
async function docReady(page) {
  await dela(page).locator(".dp-page").waitFor({ timeout: 15000 });
  await dela(page).locator("#ew-head").waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
}
// The "Purpose" box of the document page
const BOX = '.dp-page .dp-t.rich[aria-label="Purpose"]';
// Chooses words in a text box by script, the way a finger or the mouse would
const choose = (page, words, sel) => inShadow(page, (r, a) => {
  const el = r.querySelector(a.sel);
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
  let n, full = "";
  while ((n = w.nextNode())) { nodes.push([n, full.length]); full += n.nodeValue; }
  const at = a.words ? full.indexOf(a.words) : full.length;
  if (at < 0) return false;
  const pos = (off, end) => { for (const [node, start] of nodes) { const len = node.nodeValue.length; if (end ? off > start && off <= start + len : off >= start && off < start + len) return [node, off - start]; } const last = nodes[nodes.length - 1]; return [last[0], last[0].nodeValue.length]; };
  const from = pos(at, false), to = a.words ? pos(at + a.words.length, true) : from;
  const range = document.createRange();
  range.setStart(from[0], from[1]); range.setEnd(to[0], to[1]);
  if (r.activeElement !== el) el.focus();
  const s = r.getSelection ? r.getSelection() : document.getSelection();
  s.removeAllRanges(); s.addRange(range);
  return true;
}, { words, sel: sel || BOX });
// What the text box shows: its highlights (with what a screen reader is told), and the bold, italic and underlined words
const look = (page, sel) => inShadow(page, (r, sel) => {
  const el = r.querySelector(sel);
  if (!el) return null;
  const list = (qs) => [].map.call(el.querySelectorAll(qs), (x) => x.textContent).join("|");
  return { text: el.innerText, marks: [].map.call(el.querySelectorAll(".dp-hl"), (m) => ({ hl: m.getAttribute("data-hl"), text: m.textContent, title: m.title, desc: m.getAttribute("aria-description"), role: m.getAttribute("role"), back: getComputedStyle(m).backgroundColor, ink: getComputedStyle(m).color })),
    b: list("b,strong"), i: list("i,em"), u: list("u"), a: list("a") };
}, sel || BOX);
// Contrast of two "rgb(r, g, b)" colours (WCAG)
function contrast(a, b) {
  const lum = (c) => { const m = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v = Number(v) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
const theme = (page, mode) => inShadow(page, (r, mode) => { const d = r.querySelector(".dela"), was = d.getAttribute("data-theme"); d.setAttribute("data-theme", mode); return was; }, mode);
// The row of colours that "Highlight" opens
const colours = (page) => inShadow(page, (r) => {
  const row = r.querySelector("#dp-fmt .dp-fmt-hlrow"), hb = r.querySelector("#dp-fmt-hl");
  if (!row) return null;
  return { open: row.style.display !== "none", expanded: hb.getAttribute("aria-expanded"), button: hb.textContent, buttonName: hb.getAttribute("aria-label"),
    names: [].map.call(row.querySelectorAll("button"), (b) => b.textContent).join("|"), labels: [].map.call(row.querySelectorAll("button"), (b) => b.getAttribute("aria-label")).join("|"),
    boxes: [].map.call(row.querySelectorAll("button"), (b) => { const x = b.getBoundingClientRect(); return { l: Math.round(x.left), r: Math.round(x.right), t: Math.round(x.top), b: Math.round(x.bottom), w: Math.round(x.width), h: Math.round(x.height) }; }), vw: window.innerWidth, vh: window.innerHeight, bar: (() => { const tb = row.closest("#ew-toolbar") || row.closest("#dp-fmt"), x = tb.getBoundingClientRect(); return { l: Math.round(x.left), r: Math.round(x.right), scroll: tb.scrollLeft }; })(),
    focus: (r.activeElement || {}).textContent || "" };
});
const STEP = (t) => ({ text: t, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } });
const BODY = (title, x) => Object.assign({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close every matter the same way so nothing is left open.", scope: "Every matter that ends.", trigger: "The final invoice is paid.", before_you_start: ["Access to Clio"],
  steps: [STEP("Check the trust balance."), STEP("Send the closing letter."), STEP("Archive the file.")],
  timing: "Within two business days.", quality_check: ["The letter is in the file"], done_when: "The matter is closed in Clio.", related_links: [{ name: "Closing letter template", url: "https://example.com/template" }] }, x || {});

(async () => {
  const browser = await chromium.launch();
  let s, p, st, t;
  // Everything this test changes is put back at the end (doc-phone-test.js does the same)
  const was0 = await sql("select key, state from feature_switches");
  const set0 = await sql("select key, value::text v from settings where key in ('verify.freelancer_linkedin')");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('playbook_library', 'ai_generation', 'document_standard', 'library_workspace', 'new_layout', 'dela_workspace_v2', 'document_editor_v2', 'document_editor_tools', 'editor_workspace', 'handoff_kit', 'flex_gigs', 'engagements', 'profiles', 'approved_view'); update feature_switches set state = 'off' where key in ('talent_search', 'automate_delegate'); select 1");
    await sql("update settings set value = 'false' where key = 'verify.freelancer_linkedin'; select 1");
    const member = async (bd, side, plan, name) => {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, ${q(name)}, '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
      return (await sql(`select id from people where bd_member_id = ${bd}`))[0].id;
    };
    const att = await member(ATT, "attorney", "att_pro", "Hana Highlight"), fl = await member(FL, "freelancer", "fl_plus", "Finn Free");
    await sql(`insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"F"}', '{}', 100, now() from people where bd_member_id = ${FL} on conflict do nothing;
      select dela_profile_refresh(id, 'freelancer') from people where bd_member_id = ${FL}`);
    const org = (await sql(`select dela_side_org('${att}', 'attorney') o`))[0].o;
    await sql(`insert into firm_profiles (org_id, body, updated_by) values ('${org}', '{"documents":{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","systems":{"practice_management":["Clio"]},"roles":[{"name":"Attorney","kind":"attorney","person_id":"${att}","email":""},{"name":"Paralegal","kind":"staff","person_id":"","email":""}]}}', '${att}') on conflict (org_id) do nothing; select 1`);
    const make = async (key, title, body, approved) => {
      const had = (await sql(`select id from playbooks where request_id = '${key}'`))[0];
      if (had) return had.id;
      const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, lifecycle, owner_role, last_reviewed_at) values ('${org}', ${q(title)}, '${approved ? "approved" : "draft"}', 1, ${approved ? 1 : "null"}, ${approved ? 100 : 80}, '${key}', '${att}', 'sop', 'INT', 'Attorney', ${approved ? "(now() at time zone dela_tz())::date" : "null"}) returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, ${q(JSON.stringify(body))}, '${att}'); select 1`);
      return pb;
    };
    const A = await make("hl-doc-a-" + Date.now(), "Close a matter with highlights", BODY("Close a matter with highlights"), false);
    // An approved document that already holds highlights: the reading view, the freelancer's copy and the exports
    const H_PURPOSE = "Close {hl:yellow}every matter{/hl} the **same way** so {hl:pink}nothing{/hl} is left {hl:green}**open**{/hl}.";
    const H = await make("hl-doc-h", "Highlighted closing steps", BODY("Highlighted closing steps", { purpose: H_PURPOSE,
      steps: [STEP("Check the {hl:pink}trust balance{/hl}."), STEP("Send the closing letter."), STEP("Archive the file.")], done_when: "The matter is {hl:green}closed in Clio{/hl}.", related_links: [] }), true);
    // The same document with a newer draft: its approved version is then a page for reading only ("Approved version")
    const R = await make("hl-doc-r", "Highlighted steps with a draft", BODY("Highlighted steps with a draft", { purpose: H_PURPOSE, related_links: [] }), true);
    if (!(await sql(`select 1 from playbook_versions where playbook_id = '${R}' and version = 2`)).length) await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${R}', 2, ${q(JSON.stringify(BODY("Highlighted steps with a draft", { purpose: "A newer draft of the purpose.", related_links: [] })))}, '${att}'); select 1`);
    await sql(`update playbooks set current_version = 2, status = 'draft' where id = '${R}'; select 1`);
    let GIG = ((await sql(`select id from gigs where request_id = 'hl-gig-1' and org_id = '${org}'`))[0] || {}).id;
    if (!GIG) {
      GIG = (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
        values ('${org}', '${att}', '${H}', 1, 'Close matters for the firm', ${q(JSON.stringify({ title: "Close matters for the firm", task: "You will close matters.", outcome: "Each matter is closed in Clio.", steps: ["Check the trust balance."], tools: ["Clio"] }))}, 30000, 60000, 'hl-gig-1') returning id`))[0].id;
      await sql(`update gigs set status = 'open', opened_at = now(), closes_at = now() + interval '14 days' where id = '${GIG}'; select 1`);
    }
    await sql(`insert into gig_invitations (gig_id, freelancer_id, invited_by) select '${GIG}', '${fl}', '${att}' where not exists (select 1 from gig_invitations i where i.gig_id = '${GIG}' and i.freelancer_id = '${fl}'); select 1`);
    const stored = async (id, key) => (await sql(`select body->>'${key || "purpose"}' v from playbook_versions where playbook_id = '${id}' order by version desc limit 1`))[0].v;
    const untilStored = async (id, test, what) => { const end = Date.now() + 10000; let v = ""; while (Date.now() < end) { v = await stored(id); if (test(v)) return v; await new Promise((r) => setTimeout(r, 250)); } throw new Error("FAILED: " + what + ". Stored: " + v); };
    const docUrl = (id) => "&tab=library&pb=" + id;
    const save = async (page) => { await dela(page).locator("#dp-save").click(); await page.waitForTimeout(900); await docReady(page); };
    const highlight = async (page, words, colour) => {
      ok(await choose(page, words), "the words \"" + words + "\" are chosen in \"Purpose\"");
      await dela(page).locator("#dp-fmt-hl").click();
      await dela(page).locator('#dp-fmt .dp-fmt-hlrow button', { hasText: colour }).click();
      await page.waitForTimeout(150);
    };

    // ---------- A wide screen: the button, the colours, each one put on ----------
    s = await open(browser, ATT, WIDE, docUrl(A)); p = s.page;
    await docReady(p);
    ok((await stored(A)) === "Close every matter the same way so nothing is left open.", "a document without highlights opens as it was");
    await dela(p).locator(BOX).click();
    await dela(p).locator("#dp-fmt-hl").waitFor();
    st = await colours(p);
    ok(st.button === "Highlight" && st.buttonName === "Highlight the chosen words" && !st.open && st.expanded === "false", "the formatting bar has one button \"Highlight\", named \"Highlight the chosen words\" for a screen reader, with its colours closed: " + JSON.stringify([st.button, st.buttonName]));
    await choose(p, "every matter");
    await dela(p).locator("#dp-fmt-hl").click();
    st = await colours(p);
    ok(st.open && st.expanded === "true" && st.names === "Yellow|Pink|Green|No highlight|Close" && st.labels === "Highlight yellow|Highlight pink|Highlight green|No highlight|Close the highlight colours", "\"Highlight\" opens \"Yellow\", \"Pink\", \"Green\" and \"No highlight\" (and \"Close\"): " + st.names);
    await dela(p).locator('#dp-fmt .dp-fmt-hlrow button', { hasText: "Yellow" }).click();
    await p.waitForTimeout(150);
    st = await look(p);
    ok(st.marks.length === 1 && st.marks[0].hl === "yellow" && st.marks[0].text === "every matter", "\"Yellow\" marks the chosen words: " + JSON.stringify(st.marks.map((m) => [m.hl, m.text])));
    ok(st.marks[0].desc === "highlighted yellow" && st.marks[0].title === "Highlighted yellow" && st.marks[0].role === "mark", "the mark says \"highlighted yellow\" to a screen reader, so the colour is not the only signal");
    ok(!(await colours(p)).open, "the colours close once one is picked");
    await highlight(p, "nothing", "Pink");
    await highlight(p, "open", "Green");
    st = await look(p);
    ok(st.marks.map((m) => m.hl + ":" + m.text).join("|") === "yellow:every matter|pink:nothing|green:open" && st.marks.map((m) => m.desc).join("|") === "highlighted yellow|highlighted pink|highlighted green", "\"Pink\" and \"Green\" mark their words too: " + st.marks.map((m) => m.hl + ":" + m.text).join("|"));
    const light = st.marks.map((m) => ({ hl: m.hl, back: m.back, c: contrast(m.back, m.ink) }));
    ok(new Set(light.map((m) => m.back)).size === 3 && light.every((m) => m.c >= 4.5), "in light mode the three colours differ and the words on each read at 4.5 to 1 or better: " + light.map((m) => m.hl + " " + m.back + " " + m.c.toFixed(1)).join(", "));
    await p.screenshot({ path: path.join(SHOTS, "highlight-wide-light.png") });

    // Dark mode: darker tints with light words
    const was = await theme(p, "dark");
    await p.waitForTimeout(300);
    st = await look(p);
    const dark = st.marks.map((m) => ({ hl: m.hl, back: m.back, c: contrast(m.back, m.ink) }));
    ok(dark.every((m, i) => m.back !== light[i].back && m.c >= 4.5) && new Set(dark.map((m) => m.back)).size === 3, "in dark mode each colour is a darker tint with light words, at 4.5 to 1 or better: " + dark.map((m) => m.hl + " " + m.back + " " + m.c.toFixed(1)).join(", "));
    // A highlight put on in dark mode is the same highlight
    await highlight(p, "same way", "Yellow");
    st = await look(p);
    ok(st.marks.filter((m) => m.hl === "yellow").map((m) => m.text).join("|") === "every matter|same way" && st.marks.find((m) => m.text === "same way").back === dark[0].back, "a highlight put on in dark mode is the same yellow: " + JSON.stringify(st.marks.map((m) => [m.hl, m.text])));
    await dela(p).locator("#dp-fmt-hl").click();
    await p.screenshot({ path: path.join(SHOTS, "highlight-wide-dark.png") });
    await dela(p).locator('#dp-fmt .dp-fmt-hlrow button', { hasText: "Close" }).click();
    await theme(p, was || "auto");
    await p.waitForTimeout(200);

    // ---------- Saved, and read back after a reload ----------
    await save(p);
    t = await untilStored(A, (v) => v.includes("{hl:"), "the highlights are saved");
    ok(t === "Close {hl:yellow}every matter{/hl} the {hl:yellow}same way{/hl} so {hl:pink}nothing{/hl} is left {hl:green}open{/hl}.", "saved as three named marks in the text, never a colour value: " + t);
    ok((await sql(`select what from document_changes where playbook_id = '${A}' order by id desc limit 1`))[0].what === "Changed: Highlights", "the list of versions says \"Changed: Highlights\", not that the wording of \"Purpose\" changed");
    await p.reload();
    await text(p); await docReady(p);
    st = await look(p);
    ok(st.marks.map((m) => m.hl + ":" + m.text).join("|") === "yellow:every matter|yellow:same way|pink:nothing|green:open" && st.text.trim() === "Close every matter the same way so nothing is left open.", "after a reload the highlights are where they were, and the words are the same: " + st.marks.map((m) => m.hl + ":" + m.text).join("|"));

    // ---------- Taking a highlight off, changing its colour, and "Undo" ----------
    await dela(p).locator(BOX).click();
    await highlight(p, "same way", "No highlight");
    st = await look(p);
    ok(st.marks.map((m) => m.hl + ":" + m.text).join("|") === "yellow:every matter|pink:nothing|green:open", "\"No highlight\" takes the highlight off the chosen words and leaves the others: " + st.marks.map((m) => m.hl + ":" + m.text).join("|"));
    await highlight(p, "nothing", "Green");
    st = await look(p);
    ok(st.marks.map((m) => m.hl + ":" + m.text).join("|") === "yellow:every matter|green:nothing|green:open" && st.marks[1].desc === "highlighted green", "a second colour on the same words replaces the first: " + st.marks.map((m) => m.hl + ":" + m.text).join("|"));
    await highlight(p, "left", "Pink");
    ok((await look(p)).marks.some((m) => m.text === "left" && m.hl === "pink"), "\"left\" is highlighted pink");
    await dela(p).locator('#dp-fmt button[aria-label="Undo"]').click();
    await p.waitForTimeout(200);
    st = await look(p);
    ok(!st.marks.some((m) => m.text === "left") && st.marks.length === 3, "\"Undo\" in the bar takes the last highlight off again: " + st.marks.map((m) => m.hl + ":" + m.text).join("|"));
    // With no words chosen, nothing is marked and the page says what to do
    await choose(p, "");
    await dela(p).locator("#dp-fmt-hl").click();
    await dela(p).locator('#dp-fmt .dp-fmt-hlrow button', { hasText: "Yellow" }).click();
    t = await waitFor(p, "Choose the words to highlight first.");
    ok((await look(p)).marks.length === 3, "with no words chosen, a colour marks nothing and the page says \"Choose the words to highlight first.\"");

    // ---------- With bold, italic and underline, in a list and on a link ----------
    await choose(p, "every matter");
    await dela(p).locator('#dp-fmt button[aria-label="Bold"]').click();
    await choose(p, "open");
    await dela(p).locator('#dp-fmt button[aria-label="Italic"]').click();
    await choose(p, "open");
    await dela(p).locator('#dp-fmt button[aria-label="Underline"]').click();
    st = await look(p);
    ok(st.b === "every matter" && st.i === "open" && st.u === "open" && st.marks.map((m) => m.hl + ":" + m.text).join("|") === "yellow:every matter|green:nothing|green:open", "highlighted words take bold, italic and underline and keep their highlight: " + JSON.stringify([st.b, st.i, st.u]));
    await choose(p, "same way");
    await dela(p).locator('#dp-fmt button[aria-label="Link the chosen words"]').click();
    await dela(p).locator('#dp-fmt input[aria-label="Link address"]').fill("https://example.com/way");
    await dela(p).locator('#dp-fmt .dp-fmt-row button', { hasText: "Add" }).first().click();
    await p.waitForTimeout(150);
    await highlight(p, "same way", "Pink");
    st = await look(p);
    ok(st.a === "same way" && st.marks.some((m) => m.text === "same way" && m.hl === "pink"), "a link takes a highlight and stays a link");
    await choose(p, "left");
    await dela(p).locator('#dp-fmt button[aria-label="Bulleted list"]').click();
    await p.waitForTimeout(150);
    await save(p);
    t = await untilStored(A, (v) => v.includes("example.com/way"), "the highlight with bold, a link and a list is saved");
    ok(t.startsWith("- ") && t.includes("{hl:pink}[same way](https://example.com/way){/hl}") && /\*\*\{hl:yellow\}every matter\{\/hl\}\*\*|\{hl:yellow\}\*\*every matter\*\*\{\/hl\}/.test(t) && t.includes("{hl:green}nothing{/hl}") && /\{hl:green\}[*_]+open[*_]+\{\/hl\}|[*_]+\{hl:green\}open\{\/hl\}[*_]+/.test(t), "saved with the bold, the italic, the underline, the link and the list around the highlights: " + t);
    ok((t.match(/\{hl:/g) || []).length === 4 && (t.match(/\{\/hl\}/g) || []).length === 4 && !/rgb|#[0-9a-f]{6}|style|span/i.test(t), "every highlight opens and closes once, and no colour value or HTML is stored");
    st = await look(p);
    ok(st.marks.map((m) => m.hl + ":" + m.text).join("|") === "yellow:every matter|pink:same way|green:nothing|green:open" && st.b === "every matter" && st.a === "same way" && st.text.replace(/\s+/g, " ").trim() === "Close every matter the same way so nothing is left open.", "read back after the save: the same highlights, bold and link, and the same words");

    // A keyboard reaches the colours: Enter on "Highlight" lands on "Yellow", Escape goes back
    await dela(p).locator(BOX).click();
    await choose(p, "Close");
    await dela(p).locator("#dp-fmt-hl").focus();
    await p.keyboard.press("Enter");
    st = await colours(p);
    ok(st.open && st.focus === "Yellow", "with the keyboard, Enter on \"Highlight\" opens the colours and lands on \"Yellow\"");
    await p.keyboard.press("Escape");
    st = await colours(p);
    ok(!st.open && st.focus === "Highlight", "Escape closes the colours and goes back to \"Highlight\"");
    await dela(p).locator("#dp-fmt-hl").click();
    await dela(p).locator('#dp-fmt .dp-fmt-hlrow button', { hasText: "Yellow" }).focus();
    await p.keyboard.press("Enter");
    await p.waitForTimeout(150);
    ok((await look(p)).marks.some((m) => m.text === "Close" && m.hl === "yellow"), "Enter on \"Yellow\" marks the words that were chosen before the keyboard went to the bar");
    await dela(p).locator('#dp-fmt button[aria-label="Undo"]').click();
    await s.ctx.close();

    // ---------- The reading view, and the exports ----------
    s = await open(browser, ATT, WIDE, docUrl(H)); p = s.page;
    await docReady(p);
    st = await inShadow(p, (r) => ({ marks: [].map.call(r.querySelectorAll(".dp-page .dp-hl"), (m) => m.getAttribute("data-hl") + ":" + m.textContent + ":" + m.getAttribute("aria-description")), bold: [].map.call(r.querySelectorAll(".dp-page .dp-t b"), (b) => b.textContent).join("|"),
      back: [].map.call(r.querySelectorAll(".dp-page .dp-hl"), (m) => getComputedStyle(m).backgroundColor), ink: [].map.call(r.querySelectorAll(".dp-page .dp-hl"), (m) => getComputedStyle(m).color), words: r.querySelector(".dp-page").innerText }));
    ok(st.marks.join("|") === "yellow:every matter:highlighted yellow|pink:nothing:highlighted pink|green:open:highlighted green|pink:trust balance:highlighted pink|green:closed in Clio:highlighted green", "a document stored with highlights shows them in the purpose, a step and \"Done when\": " + st.marks.join("|"));
    ok(st.back[0] === light[0].back && st.back[1] === light[1].back && st.back[2] === light[2].back && st.back.every((b, i) => contrast(b, st.ink[i]) >= 4.5) && st.bold.includes("same way") && st.bold.includes("open") && !st.words.includes("{hl:") && !st.words.includes("{/hl}"), "the page uses the same three colours, keeps the bold, and never shows a mark as text");
    const exported = async (ext) => {
      await dela(p).locator("#ew-more").click();
      const [dl] = await Promise.all([p.waitForEvent("download"), dela(p).locator("#ew-export-" + ext).click()]);
      const file = path.join(SHOTS, "highlight-export." + ext);
      await dl.saveAs(file);
      await p.waitForTimeout(300);
      return file;
    };
    t = fs.readFileSync(await exported("html"), "utf8");
    ok(t.includes('<mark class="hl hl-yellow" style="background-color:#FFF3A3;color:#1C2230" title="Highlighted yellow">every matter</mark>') && t.includes('hl-pink" style="background-color:#FFD1E3') && t.includes('hl-green" style="background-color:#C9F2D0') && !t.includes("{hl:") && !t.includes("{/hl}"),
      "the web page export shows the three colours, each named in words too");
    t = fs.readFileSync(await exported("md"), "utf8");
    ok(t.includes("Close ==every matter== the **same way** so ==nothing== is left ==**open**==.") && !t.includes("{hl:"), "the Markdown export writes a highlight as ==words== (Markdown has no colours)");
    const docx = await exported("docx");
    t = execFileSync("unzip", ["-p", docx, "word/document.xml"], { maxBuffer: 64 * 1024 * 1024 }).toString("utf8");
    ok(/<w:shd w:val="clear" w:color="auto" w:fill="FFF3A3"\/><\/w:rPr><w:t xml:space="preserve">every matter<\/w:t>/.test(t) && t.includes('w:fill="FFD1E3"') && t.includes('w:fill="C9F2D0"') && !t.includes("{hl:"), "the Word export shades the highlighted words in the three colours");
    for (const f of ["html", "md", "docx"]) fs.rmSync(path.join(SHOTS, "highlight-export." + f), { force: true });
    await s.ctx.close();

    // ---------- The reading view: the approved version of a document that has a newer draft ----------
    s = await open(browser, ATT, WIDE, docUrl(R)); p = s.page;
    await docReady(p);
    await dela(p).locator("#ew-more").click();
    await dela(p).locator("#ew-more-menu button", { hasText: "Approved version" }).click();
    await dela(p).locator("#approved-body").waitFor({ timeout: 10000 });
    await p.waitForTimeout(300);
    st = await inShadow(p, (r) => { const c = r.querySelector("#approved-body"); return { edit: c.querySelectorAll("[contenteditable]").length, marks: [].map.call(c.querySelectorAll(".dp-hl"), (m) => m.getAttribute("data-hl") + ":" + m.textContent + ":" + m.getAttribute("aria-description")),
      back: [].map.call(c.querySelectorAll(".dp-hl"), (m) => getComputedStyle(m).backgroundColor), ink: [].map.call(c.querySelectorAll(".dp-hl"), (m) => getComputedStyle(m).color), bold: [].map.call(c.querySelectorAll("b"), (b) => b.textContent).join("|"), text: c.innerText }; });
    ok(st.edit === 0 && st.marks.join("|") === "yellow:every matter:highlighted yellow|pink:nothing:highlighted pink|green:open:highlighted green", "the reading view (\"Approved version\") shows the highlights, with nothing to type into: " + st.marks.join("|"));
    ok(st.back.join("|") === light.map((m) => m.back).join("|") && st.back.every((b, i) => contrast(b, st.ink[i]) >= 4.5) && st.bold.includes("same way") && !st.text.includes("{hl:"), "in the same three colours as the editing box, readable, with the bold kept");
    await p.screenshot({ path: path.join(SHOTS, "highlight-read-light.png") });
    await theme(p, "dark");
    await p.waitForTimeout(300);
    st = await inShadow(p, (r) => [].map.call(r.querySelectorAll("#approved-body .dp-hl"), (m) => [getComputedStyle(m).backgroundColor, getComputedStyle(m).color]));
    ok(st.every((x, i) => x[0] === dark[i].back && contrast(x[0], x[1]) >= 4.5), "and in dark mode the reading view uses the darker tints with light words");
    await p.screenshot({ path: path.join(SHOTS, "highlight-read-dark.png") });
    await s.ctx.close();

    // ---------- The freelancer's read-only copy ----------
    s = await open(browser, FL, WIDE, "&tab=work&gig=" + GIG); p = s.page;
    await waitFor(p, "The work handed to you");
    st = await inShadow(p, (r) => { const c = r.querySelector(".card.watermarked"); return { marks: [].map.call(c.querySelectorAll(".dp-hl"), (m) => m.getAttribute("data-hl") + ":" + m.textContent + ":" + m.getAttribute("aria-description")), text: c.innerText, bold: c.querySelectorAll(".dp-hl b").length }; });
    ok(st.marks.join("|") === "yellow:every matter:highlighted yellow|pink:nothing:highlighted pink|green:open:highlighted green|pink:trust balance:highlighted pink|green:closed in Clio:highlighted green", "the freelancer's copy shows the firm's highlights on the purpose, the steps and \"Done when\": " + st.marks.join("|"));
    ok(st.text.includes("Purpose: Close every matter the same way so nothing is left open.") && st.text.includes("Check the trust balance.") && !st.text.includes("{hl:") && !st.text.includes("{/hl}") && !st.text.includes("**") && st.bold === 0, "the words of the copy are the plain words, as before, with no mark shown as text");
    await p.screenshot({ path: path.join(SHOTS, "highlight-freelancer-copy.png") });
    await s.ctx.close();

    // ---------- A phone with touch (iPhone 13): chosen words stay chosen when a finger taps the bar ----------
    const P = await make("hl-doc-p-" + Date.now(), "Close a matter on a phone", BODY("Close a matter on a phone"), false);
    s = await open(browser, ATT, PHONE, docUrl(P)); p = s.page;
    await docReady(p);
    ok(await p.evaluate(() => navigator.maxTouchPoints > 0 && "ontouchstart" in window), "the phone is a touch screen");
    await p.tap(BOX);
    await dela(p).locator("#dp-fmt-hl").waitFor();
    for (const [name, words, key] of [["Bold", "every matter", "b"], ["Italic", "same way", "i"], ["Underline", "nothing", "u"]]) {
      await choose(p, words);
      await p.tap(`#dp-fmt button[aria-label="${name}"]`);
      await p.waitForTimeout(200);
      st = await look(p);
      ok(st[key] === words, "on a phone, with \"" + words + "\" chosen, a tap on \"" + name + "\" makes them " + name.toLowerCase() + ": " + JSON.stringify(st[key]));
      st = await inShadow(p, (r, sel) => { const s2 = r.getSelection ? r.getSelection() : document.getSelection(), el = r.querySelector(sel); return { in: !!(s2.rangeCount && el.contains(s2.getRangeAt(0).commonAncestorContainer)), words: String(s2), focus: r.activeElement === el }; }, BOX);
      ok(st.in && st.words === words && st.focus, "the words stay chosen and the cursor stays in the text after the tap");
    }
    // Fixed stays fixed: a phone can take the selection out of the text between the finger going down on the bar and
    // the click. The bar holds the chosen words from the moment the finger goes down and puts them back.
    await choose(p, "left open");
    await inShadow(p, (r) => {
      const b = r.querySelector('#dp-fmt button[aria-label="Bold"]');
      b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, cancelable: true, pointerType: "touch" }));
      const s2 = r.getSelection ? r.getSelection() : document.getSelection();
      s2.removeAllRanges();
      r.querySelector('.dp-page .dp-t.rich[aria-label="Purpose"]').blur();
    });
    await p.waitForTimeout(120);
    ok(await inShadow(p, (r) => !!r.querySelector('#dp-fmt button[aria-label="Bold"]')), "when the phone takes the cursor out of the text as the finger goes down, the bar stays");
    await inShadow(p, (r) => r.querySelector('#dp-fmt button[aria-label="Bold"]').click());
    await p.waitForTimeout(200);
    st = await look(p);
    ok(st.b === "every matter|left open", "the selection the phone took away is put back before \"B\" runs: " + st.b);
    // With no words chosen, "B" turns bold on for what is typed next
    await choose(p, "");
    await p.tap('#dp-fmt button[aria-label="Bold"]');
    await p.keyboard.type(" Done");
    st = await look(p);
    ok(st.b.endsWith("|Done") || st.b.endsWith("| Done"), "with nothing chosen, a tap on \"B\" makes what is typed next bold: " + st.b);

    // The colours on a phone: big enough for a finger, and inside the screen
    await choose(p, "Close");
    await p.tap("#dp-fmt-hl");
    await p.waitForTimeout(250);
    st = await colours(p);
    ok(st.open && st.boxes.every((b) => b.h >= 36 && b.w >= 36), "on a phone each colour and \"No highlight\" is at least 36 pixels tall: " + st.boxes.map((b) => b.w + "x" + b.h).join(", "));
    ok(st.boxes.every((b) => b.l >= st.bar.l && b.r <= st.bar.r && b.l >= 0 && b.r <= st.vw && b.t >= 0 && b.b <= st.vh) && st.bar.scroll === 0 && await fits(p), "they are inside the bar and the screen, none cut off, and the page is no wider than the screen: " + JSON.stringify(st.boxes.map((b) => [b.l, b.r])) + " in " + JSON.stringify(st.bar) + " of " + st.vw);
    await p.screenshot({ path: path.join(SHOTS, "highlight-phone-colours-light.png") });
    await p.tap('#dp-fmt .dp-fmt-hlrow button[data-hl="pink"]');
    await p.waitForTimeout(200);
    st = await look(p);
    ok(st.marks.length === 1 && st.marks[0].hl === "pink" && st.marks[0].text === "Close", "a tap on \"Pink\" highlights the chosen word: " + JSON.stringify(st.marks.map((m) => [m.hl, m.text])));
    await choose(p, "matter");
    await p.tap("#dp-fmt-hl");
    await p.tap('#dp-fmt .dp-fmt-hlrow button[data-hl="yellow"]');
    await choose(p, "same");
    await p.tap("#dp-fmt-hl");
    await p.tap('#dp-fmt .dp-fmt-hlrow button[data-hl="green"]');
    await p.waitForTimeout(200);
    st = await look(p);
    ok(st.marks.map((m) => m.hl + ":" + m.text).join("|") === "pink:Close|yellow:matter|green:same" && st.marks.every((m) => contrast(m.back, m.ink) >= 4.5), "all three colours go on with a finger: " + st.marks.map((m) => m.hl + ":" + m.text).join("|"));
    await p.screenshot({ path: path.join(SHOTS, "highlight-phone-light.png") });
    await theme(p, "dark");
    await p.waitForTimeout(300);
    st = await look(p);
    ok(st.marks.every((m) => contrast(m.back, m.ink) >= 4.5) && st.marks[0].back === dark[1].back, "on a phone in dark mode the highlights are the darker tints with light words");
    await p.screenshot({ path: path.join(SHOTS, "highlight-phone-dark.png") });
    await p.tap("#dp-fmt-hl");
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(SHOTS, "highlight-phone-colours-dark.png") });
    await p.tap('#dp-fmt .dp-fmt-hlrow button[data-hl="none"]');
    await p.waitForTimeout(200);
    ok((await look(p)).marks.map((m) => m.hl + ":" + m.text).join("|") === "pink:Close|yellow:matter", "a tap on \"No highlight\" takes the highlight off the word that is still chosen");
    await theme(p, "auto");
    await p.tap("#dp-save");
    t = await untilStored(P, (v) => v.includes("{hl:pink}Close{/hl}"), "what was done on the phone is saved");
    ok(t === "{hl:pink}Close{/hl} **every {hl:yellow}matter{/hl}** the *same way* so __nothing__ is **left open**. **Done**", "saved from the phone: the highlights that were left on, and the bold, italic and underline tapped with a finger: " + t);
    await s.ctx.close();

    console.log("\nAll " + passed + " checks passed");
  } finally {
    // Every switch and setting goes back to what it was
    for (const r of was0) await sql(`update feature_switches set state = ${q(r.state)} where key = ${q(r.key)}; select 1`).catch(() => null);
    for (const r of set0) await sql(`update settings set value = ${q(r.v)}::jsonb where key = ${q(r.key)}; select 1`).catch(() => null);
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
