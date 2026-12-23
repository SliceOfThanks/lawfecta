// Browser test of step 119h, parts S and V (the plan "the document page on a phone", sections S and V):
// S. A step's buttons: one toolbar at the right end of the step's top line ("Details", "Add image", "..."), the menu's
//    four worded actions ("Move up", "Move down", "Duplicate step", "Delete step" with its question), and the line at
//    the bottom of the step that says where it comes from ("Confirm this step", "Yes, it is right", "Change it",
//    "Confirmed"). None of them makes the page jump.
// V. "Decision points and escalation": each decision is a bordered card ("Decision 1") with "If", "Then", "Escalate to"
//    (a dropdown of the document's roles that keeps a role typed earlier), its own "The attorney decides this" line and
//    a "..." menu. The same fields are saved as before. Someone who only reads sees each card as one sentence.
// Real widget, api and database (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/doc-steps-test.js          (BASE picks the server, default http://127.0.0.1:8787)
//   SHOTS=<folder> also saves pictures of a step and of the decision cards, light and dark.
const { chromium } = require("playwright");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const SHOTS = process.env.SHOTS || "";
const ROOT = path.join(__dirname, "..", "..");
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, uid, query, width) {
  const ctx = await browser.newContext({ viewport: { width: width || 1400, height: 900 } });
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
const dela = (page) => page.locator(".dela-host");
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
// Runs a function inside the widget (r is its root)
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
// Step 125: a step's role, system and other facts fold into "Step info (N)". This opens it and reads them the way the
// old tags read: the role and the system alone, the rest as "Label: value", plus any tag still shown
const facts = (page, sel) => inShadow(page, (r, s) => { const c = r.querySelector(s); if (!c) return []; const b = c.querySelector(".dp-tags .dp-facts-b"); if (b && b.getAttribute("aria-expanded") !== "true") b.click();
  return [...c.querySelectorAll(".dp-tags .dp-tag")].map((x) => x.textContent).concat([...c.querySelectorAll(".dp-tags .dp-facts dt")].map((dt) => (dt.textContent === "Role" || dt.textContent === "System" ? "" : dt.textContent + ": ") + dt.nextElementSibling.textContent)); }, sel);
const topOf = (page, sel) => inShadow(page, (r, s) => { const e = r.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top * 10) / 10 : null; }, sel);
const stepSel = (i) => '.dp-step[data-i="' + i + '"]';
const decSel = (i) => '.dp-dec[data-i="' + i + '"]';
const stepText = (page, i) => inShadow(page, (r, s) => { const e = r.querySelector(s + " .dp-step-text"); return e ? e.textContent.trim() : null; }, stepSel(i));
const center = (page, sel) => inShadow(page, (r, s) => { r.querySelector(s).scrollIntoView({ block: "center" }); return window.scrollY; }, sel);
const near = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 2;
// A picture brings its subject into view, so the window is put back where it was afterwards
const shot = async (page, sel, name) => { if (!SHOTS) return; const y = await page.evaluate(() => window.scrollY); await dela(page).locator(sel).first().screenshot({ path: path.join(SHOTS, name + ".png") }); await page.evaluate((v) => window.scrollTo(0, v), y); };
const theme = (page, dark) => inShadow(page, (r, d) => { const e = r.querySelector(".dela"); if (d) e.setAttribute("data-theme", "dark"); else e.removeAttribute("data-theme"); }, dark);
// The "..." menu of a step or a decision: opens it, then clicks one of its worded actions
const menuOf = (page, what) => dela(page).getByRole("button", { name: "More actions for " + what, exact: true });
const pick = async (page, what, action) => { await menuOf(page, what).click(); await dela(page).getByRole("menuitem", { name: action, exact: true }).click(); };
const modalOpen = (page) => inShadow(page, (r) => { const m = r.querySelector(".dela-modal"); return m ? { title: m.getAttribute("aria-label"), buttons: [...m.querySelectorAll("button")].map((b) => b.textContent) } : null; });

const ATT = 4480;
const STEP = (text, extra = {}) => ({ text, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said", ...extra });
const DOC = {
  schema: 2, type: "sop", title: "Closing a matter, the steps", lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close every matter the same way, so nothing is left open.", scope: "Every matter that ends. Not matters that are only paused.", trigger: "The last invoice is paid.",
  before_you_start: ["Access to Clio", "The closing letter template", "The trust ledger for the matter"],
  steps: [STEP("Confirm that the last invoice is paid."), STEP("Send the closing letter to the client.", { system: "Clio", menu_path: "Documents" }), STEP("Return the original documents to the client.", { basis: "unknown" }),
    // A rule with a "Verify by" date from before the date box was taken away (plan section W)
    STEP("Move the file to the closed matters folder.", { rule: { name: "Local Rule 3.1", link: "https://example.com/rule-3-1", verify_by: "2027-03-01" } }), STEP("Set the date the file may be destroyed.", { basis: "proposed" }), STEP("Mark the matter closed in Clio.")],
  decisions: [{ if: "Money is left in trust", then: "Stop and ask the attorney", attorney_decides: true, escalate_to: "Attorney" },
    { if: "The client does not answer the closing letter.", then: "Send it again after ten days.", attorney_decides: false, escalate_to: "Office manager" },
    { if: "If an original document is missing", then: "Tell the paralegal the same day", attorney_decides: false, escalate_to: "" }],
  timing: "Within five business days of the last invoice.", quality_check: ["The closing letter is in the file", "The trust balance is zero"], quality_reviewer_role: "Attorney",
  done_when: "The matter shows as closed and the file is in the closed folder.", saved_in: "The closed matters folder", related_links: [{ label: "Closing letter template", url: "CLO-02" }],
};

(async () => {
  const browser = await chromium.launch();
  let s, p;
  const keys = "('document_standard', 'playbook_library', 'document_editor_v2', 'editor_workspace', 'document_images')";
  const before = await sql("select key, state from feature_switches where key in " + keys);
  try {
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Stella Steps', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    // New documents on every run, so the test can run twice on one database
    const run = Date.now();
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    const make = async (title, status, tag, n) => {
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
        values ('${ids.org}', '${title}', '${status}', 1, 100, '${tag}${run}', '${ids.att}', 'sop', 'INT', 'INT-${run % 9000 + n}') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, '${JSON.stringify({ ...DOC, title }).replace(/'/g, "''")}', '${ids.att}'); select 1`);
      return id;
    };
    const pb = await make(DOC.title, "draft", "steps", 500);
    const pbRead = await make("Closing a matter, to read", "archived", "stepsro", 501);
    const saved = async () => (await sql(`select v.version, v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = '${pb}'`))[0];
    const working = async () => { const r = await sql(`select body from playbook_working where playbook_id = '${pb}'`); return r.length ? r[0].body : null; };
    const save = async (v) => { await dela(p).getByRole("button", { name: "Save", exact: true }).first().click(); let sv = await saved(); for (let i = 0; i < 60 && sv.version < v; i++) { await p.waitForTimeout(250); sv = await saved(); } return sv; };

    s = await open(browser, ATT, `&tab=library&pb=${pb}`); p = s.page;
    await waitFor(p, "Confirm that the last invoice is paid.", 20000);
    ok(await dela(p).locator(".dp-page .dp-step").count() === 6, "the test document opens in the editor with its 6 steps");

    // ---------- S. One toolbar on a step ----------
    await center(p, stepSel(1));
    let st = await inShadow(p, (r, sel) => {
      const c = r.querySelector(sel), tb = c.querySelectorAll(".dp-tools"), top = c.querySelector(".dp-step-top"), text = c.querySelector(".dp-step-text").getBoundingClientRect(), tr = tb[0].getBoundingClientRect();
      return { bars: tb.length, inTop: top.contains(tb[0]), right: tr.left >= text.right - 1, sameLine: Math.abs(tr.top - text.top) < 12, role: tb[0].getAttribute("role"),
        buttons: [...tb[0].querySelectorAll("button")].map((b) => ({ label: b.getAttribute("aria-label"), title: b.getAttribute("title"), text: b.textContent.trim(), cls: b.className })),
        old: c.querySelectorAll(".dp-ic, .dp-meta").length, handle: !!c.querySelector(".dp-handle"), arrows: [...c.querySelectorAll("button")].filter((b) => ["↑", "↓", "✕"].includes(b.textContent.trim())).length };
    }, stepSel(1));
    ok(st.bars === 1 && st.inTop && st.right && st.sameLine && st.role === "toolbar", "step 2 has one toolbar, at the right end of its top line: " + JSON.stringify(st));
    ok(st.buttons.length === 3 && st.buttons[0].label === "Details of step 2" && st.buttons[0].text === "Details" && st.buttons[1].label === "Add image to step 2" && st.buttons[1].title === "Add image" && st.buttons[2].label === "More actions for step 2" && st.buttons[2].title === "More actions",
      "the toolbar holds \"Details\", \"Add image\" and \"...\", each with a name and a title: " + JSON.stringify(st.buttons));
    ok(st.buttons.every((b) => b.cls.split(" ").includes("dp-tb")) && st.old === 0 && st.arrows === 0 && st.handle, "all three are in one style, the bare arrow and \"x\" buttons are gone and the drag handle stays");
    await p.mouse.move(5, 5);
    await inShadow(p, (r) => { if (r.activeElement) r.activeElement.blur(); });
    await p.waitForTimeout(250);
    const shown = (i) => inShadow(p, (r, sel) => getComputedStyle(r.querySelector(sel + " .dp-tools")).opacity, stepSel(i));
    ok(await shown(1) === "0", "a step that is not pointed at shows no toolbar");
    await shot(p, stepSel(1), "step-closed-rest-light");
    await dela(p).locator(stepSel(1) + " .dp-step-text").hover();
    await p.waitForTimeout(250);
    ok(await shown(1) === "1" && await shown(0) === "0", "pointing at a step shows its toolbar, and only its own");
    await shot(p, stepSel(1), "step-closed-light");
    await theme(p, true); await p.waitForTimeout(200); await shot(p, stepSel(1), "step-closed-dark"); await theme(p, false);

    // "Details": the arrow turns, the form is in two columns, "Done" is at the bottom
    let y0 = await topOf(p, stepSel(1));
    await dela(p).getByRole("button", { name: "Details of step 2", exact: true }).click();
    st = await inShadow(p, (r, sel) => {
      const c = r.querySelector(sel), d = c.querySelector(".dp-details"), b = c.querySelector(".dp-det"), kids = [...d.children], box = (e) => e.getBoundingClientRect();
      const role = d.querySelector('select[aria-label="Responsible role for step 2"]'), sys = d.querySelector('input[aria-label="System for step 2"]'), last = kids[kids.length - 1];
      return { exp: b.getAttribute("aria-expanded"), word: b.textContent.trim(), turn: getComputedStyle(b.querySelector(".dp-det-a")).transform !== "none", cols: getComputedStyle(d).gridTemplateColumns.split(" ").length,
        side: Math.abs(box(role).top - box(sys).top) < 4 && box(sys).left > box(role).right, done: last.textContent.trim(), open: c.classList.contains("dp-open"), move: document.activeElement === null };
    }, stepSel(1));
    ok(st.exp === "true" && st.word === "Details" && st.turn && st.open, "\"Details\" opens the form in place and its small arrow turns to point up: " + JSON.stringify(st));
    ok(st.cols === 2 && st.side && st.done === "Done", "the details form has two columns on a wide page (role beside system) and \"Done\" at the bottom");
    ok(near(await topOf(p, stepSel(1)), y0), "opening \"Details\" leaves step 2 where it was");
    await p.mouse.move(5, 5); await p.waitForTimeout(250);
    ok(await shown(1) === "1", "a step whose details are open keeps its toolbar in view");
    await shot(p, stepSel(1), "step-open-light");
    await theme(p, true); await p.waitForTimeout(200); await shot(p, stepSel(1), "step-open-dark"); await theme(p, false);
    // Plan section W: no calendar date in a step's "Details". The rule's name and link stay, and a date stored earlier is kept, unseen.
    st = await inShadow(p, (r, sel) => { const d = r.querySelector(sel + " .dp-details"); return { dates: d.querySelectorAll('input[type="date"], input[type="datetime-local"], input[type="month"]').length, text: d.innerText,
      labels: [].map.call(d.querySelectorAll("[aria-label]"), (x) => x.getAttribute("aria-label")) }; }, stepSel(1));
    ok(st.dates === 0 && !st.text.includes("Verify by") && !st.labels.includes("Verify by") && st.labels.includes("Rule or statute") && st.labels.includes("Link to the rule"), "a step's \"Details\" has no date box and no \"Verify by\"; the rule's name and link are still there");
    await dela(p).locator(stepSel(1) + " .dp-details").getByRole("button", { name: "Done", exact: true }).click();
    await dela(p).getByRole("button", { name: "Details of step 4", exact: true }).click();
    st = await inShadow(p, (r, sel) => { const c = r.querySelector(sel), d = c.querySelector(".dp-details"); return { dates: d.querySelectorAll('input[type="date"]').length, name: d.querySelector('input[aria-label="Rule or statute"]').value, text: d.innerText + " " + [].map.call(d.querySelectorAll("input"), (x) => x.value).join(" ") }; }, stepSel(3));
    st.tags = await facts(p, stepSel(3));
    ok(st.dates === 0 && st.name === "Local Rule 3.1" && !st.text.includes("2027") && st.tags.includes("Rule: Local Rule 3.1") && !st.tags.some((x) => /verify|2027/i.test(x)), "a step that holds an older \"Verify by\" date shows the rule and no date, in \"Details\" and on its tag: " + st.tags.join(" | "));
    await dela(p).locator(stepSel(3) + ' input[aria-label="Rule or statute"]').fill("Local Rule 3.2");
    await dela(p).locator(stepSel(3) + " .dp-details").getByRole("button", { name: "Done", exact: true }).click();
    ok(await dela(p).locator(".dp-page .dp-details").count() === 0 && await inShadow(p, (r, sel) => r.querySelector(sel + " .dp-det").getAttribute("aria-expanded"), stepSel(1)) === "false", "\"Done\" closes the form and the arrow points down again");

    // ---------- S. The "..." menu: four worded actions, by mouse and by keyboard ----------
    await center(p, stepSel(1));
    y0 = await topOf(p, stepSel(1));
    await menuOf(p, "step 2").click();
    const menu = () => inShadow(p, (r) => { const m = r.querySelector(".dp-menu"); return m ? { role: m.getAttribute("role"), items: [...m.querySelectorAll("[role=menuitem]")].map((b) => b.textContent + (b.disabled ? " (off)" : "")), red: getComputedStyle(m.querySelector(".bad")).color, ink: getComputedStyle(m.querySelector("[role=menuitem]")).color, focus: r.activeElement ? r.activeElement.textContent : "" } : null; });
    st = await menu();
    ok(st && st.role === "menu" && JSON.stringify(st.items) === JSON.stringify(["Move up", "Move down", "Duplicate step", "Delete step"]) && st.red !== st.ink && st.focus === "Move up", "\"...\" opens a menu with \"Move up\", \"Move down\", \"Duplicate step\" and a red \"Delete step\", and the first one has the focus: " + JSON.stringify(st));
    await shot(p, "#dp-steps-sec", "step-menu-light");
    await theme(p, true); await p.waitForTimeout(200); await shot(p, "#dp-steps-sec", "step-menu-dark"); await theme(p, false);
    await p.keyboard.press("ArrowDown");
    ok((await menu()).focus === "Move down", "the down arrow key moves to the next action");
    await p.keyboard.press("Escape");
    st = { menu: await menu(), focus: await inShadow(p, (r) => r.activeElement && r.activeElement.getAttribute("aria-label")), top: await topOf(p, stepSel(1)) };
    ok(st.menu === null && st.focus === "More actions for step 2" && near(st.top, y0), "Escape closes the menu, gives \"...\" the focus back and moves nothing: " + JSON.stringify(st) + " from " + y0);
    await p.keyboard.press("Enter");
    ok((await menu()).focus === "Move up", "Enter on \"...\" opens the menu again from the keyboard");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    ok(await stepText(p, 2) === "Send the closing letter to the client." && await stepText(p, 1) === "Return the original documents to the client.", "\"Move down\", chosen with the keyboard, makes step 2 step 3");
    ok(near(await topOf(p, stepSel(2)), y0), "the step that moved down sits where it was on the screen (" + y0 + " then " + await topOf(p, stepSel(2)) + ")");
    await pick(p, "step 3", "Move up");
    ok(await stepText(p, 1) === "Send the closing letter to the client." && near(await topOf(p, stepSel(1)), y0), "\"Move up\" makes it step 2 again and it sits where it was (" + y0 + " then " + await topOf(p, stepSel(1)) + ")");
    await menuOf(p, "step 1").click();
    ok((await menu()).items[0] === "Move up (off)", "\"Move up\" is off on the first step");
    await dela(p).locator(".dp-title").click();
    ok(await menu() === null, "a click anywhere else closes the menu");

    // "Duplicate step": a copy right after it, counted as written by a person
    await center(p, stepSel(1));
    y0 = await topOf(p, stepSel(1));
    await pick(p, "step 2", "Duplicate step");
    ok(await dela(p).locator(".dp-page .dp-step").count() === 7 && await stepText(p, 1) === "Send the closing letter to the client." && await stepText(p, 2) === "Send the closing letter to the client." && await stepText(p, 3) === "Return the original documents to the client.",
      "\"Duplicate step\" puts a copy right after step 2");
    ok(near(await topOf(p, stepSel(1)), y0), "step 2 sits where it was after the copy (" + y0 + " then " + await topOf(p, stepSel(1)) + ")");
    st = await inShadow(p, (r, sel) => { const c = r.querySelector(sel); return { line: c.querySelector(".dp-basis").innerText.trim() }; }, stepSel(2));
    st.tags = await facts(p, stepSel(2));
    ok(st.tags.includes("Clio") && st.tags.includes("Where: Documents") && st.line === "Confirmed", "the copy carries the step's details and is marked as a person's own step: " + JSON.stringify(st));

    // "Delete step": asks first, with the real number; both answers
    y0 = await topOf(p, stepSel(2));
    await pick(p, "step 3", "Delete step");
    st = await modalOpen(p);
    ok(st && st.title === "Delete step 3?" && JSON.stringify(st.buttons) === JSON.stringify(["Cancel", "Delete step"]), "\"Delete step\" asks \"Delete step 3?\" first: " + JSON.stringify(st));
    await dela(p).locator(".dela-modal").getByRole("button", { name: "Cancel", exact: true }).click();
    ok(await modalOpen(p) === null && await dela(p).locator(".dp-page .dp-step").count() === 7 && near(await topOf(p, stepSel(2)), y0), "\"Cancel\" deletes nothing and the page stays where it was");
    await pick(p, "step 3", "Delete step");
    await dela(p).locator(".dela-modal").getByRole("button", { name: "Delete step", exact: true }).click();
    ok(await modalOpen(p) === null && await dela(p).locator(".dp-page .dp-step").count() === 6 && await stepText(p, 2) === "Return the original documents to the client.", "\"Delete step\" in the question deletes step 3");
    ok(near(await topOf(p, stepSel(2)), y0), "the next step takes its place on the screen (" + y0 + " then " + await topOf(p, stepSel(2)) + ")");

    // ---------- S. The line at the bottom of a step ----------
    const line = (i) => inShadow(p, (r, sel) => { const c = r.querySelector(sel), b = c.querySelector(".dp-basis"), body = c.querySelector(".dp-step-b"); return { text: b.querySelector(".dp-basis-t") ? b.querySelector(".dp-basis-t").textContent : b.innerText.trim(), buttons: [...b.querySelectorAll("button:not(.dp-ask-b)")].map((x) => x.textContent), last: body.lastElementChild === b, tick: !!b.querySelector(".dp-basis-ok svg"), badge: c.querySelectorAll(".basis-tag").length }; }, stepSel(i));
    // The line is closed at first ("Not confirmed yet"); a click on it opens it in place (tests/pw/doc-confirm-line-test.js)
    st = await line(2);
    ok(st.text === "!\nNot confirmed yet" && st.buttons.length === 0 && st.last, "a step nobody confirmed shows one closed line, \"Not confirmed yet\": " + JSON.stringify(st));
    await dela(p).locator(stepSel(2) + " .dp-ask-b").click();
    await dela(p).locator(stepSel(4) + " .dp-ask-b").click();
    st = await line(2);
    ok(st.text === "Nobody has confirmed this step yet." && JSON.stringify(st.buttons) === JSON.stringify(["Confirm this step", "Change it"]) && st.last && st.badge === 0, "a step nobody confirmed says so in a line at its bottom, with \"Confirm this step\" and \"Change it\": " + JSON.stringify(st));
    st = await line(4);
    ok(st.text === "Dela AI wrote this step. Is it right?" && JSON.stringify(st.buttons) === JSON.stringify(["Yes, it is right", "Change it"]) && st.last, "Dela AI's suggestion asks \"Dela AI wrote this step. Is it right?\" with \"Yes, it is right\" and \"Change it\": " + JSON.stringify(st));
    st = await line(0);
    ok(st.text === "Confirmed" && st.tick && st.buttons.length === 0 && st.last, "a confirmed step shows a small tick with \"Confirmed\" and no button, in the same place: " + JSON.stringify(st));
    ok((await text(p)).includes("Confirm all 1 suggestion"), "\"Confirm all\" is still offered above the steps");
    await center(p, stepSel(2));
    await shot(p, stepSel(2), "step-not-confirmed-light");
    await theme(p, true); await p.waitForTimeout(200); await shot(p, stepSel(2), "step-not-confirmed-dark"); await theme(p, false);

    // "Change it" puts the cursor in the step's text
    y0 = await topOf(p, stepSel(2));
    await dela(p).locator(stepSel(2) + " .dp-change").click();
    ok(await inShadow(p, (r, sel) => r.activeElement === r.querySelector(sel + " .dp-step-text"), stepSel(2)) && near(await topOf(p, stepSel(2)), y0), "\"Change it\" puts the cursor in the step's text and the page does not move");
    st = await line(2);
    ok(st.text === "Nobody has confirmed this step yet.", "the cursor alone confirms nothing");
    // "Confirm this step" does what "Confirm" did, and it is saved
    await dela(p).locator(stepSel(2) + " .dp-confirm").click();
    st = await line(2);
    ok(st.text === "Confirmed" && st.buttons.length === 0 && st.tick, "\"Confirm this step\" turns the line into \"Confirmed\": " + JSON.stringify(st));
    ok(near(await topOf(p, stepSel(2)), y0), "after \"Confirm this step\" step 3 sits where it was (" + y0 + " then " + await topOf(p, stepSel(2)) + ")");
    await center(p, stepSel(4));
    y0 = await topOf(p, stepSel(4));
    await dela(p).locator(stepSel(4) + " .dp-confirm").click();
    st = await line(4);
    ok(st.text === "Confirmed" && near(await topOf(p, stepSel(4)), y0) && await dela(p).locator("#basis-summary").count() === 0, "\"Yes, it is right\" confirms a suggestion the same way, in place, and the note above the steps goes");
    let sv = await save(2);
    ok(sv.version === 2 && sv.body.steps.length === 6 && sv.body.steps[2].basis === "said" && sv.body.steps[4].basis === "said" && sv.body.steps[2].text === "Return the original documents to the client.", "read back after \"Save\": both steps are confirmed in the saved document");
    ok(sv.body.steps[1].text === "Send the closing letter to the client." && sv.body.steps[1].system === "Clio" && sv.body.steps.map((x) => x.text).join("|") === DOC.steps.map((x) => x.text).join("|"), "and the steps are in their first order, each once, after the moves, the copy and the delete");

    // ---------- V. Decision cards ----------
    await center(p, decSel(0));
    st = await inShadow(p, (r) => [...r.querySelectorAll("#dp-rows-decisions .dp-dec")].map((c) => {
      const cs = getComputedStyle(c), ck = c.querySelector(".dp-dec-ck"), box = c.getBoundingClientRect(), kb = ck.getBoundingClientRect(), ls = [...c.querySelectorAll(".dp-dec-l")], tx = c.querySelector(".dp-dec-row .dp-t").getBoundingClientRect(), m = c.querySelector(".dp-dec-mark");
      return { n: c.querySelector(".dp-dec-n").textContent, border: parseFloat(cs.borderTopWidth) >= 1 && cs.borderTopStyle === "solid" && parseFloat(cs.borderBottomWidth) >= 1, labels: ls.map((l) => l.textContent), lined: new Set(ls.map((l) => Math.round(l.getBoundingClientRect().left))).size === 1,
        beside: tx.left > ls[0].getBoundingClientRect().right - 1 && Math.abs(tx.top - ls[0].getBoundingClientRect().top) < 8, wide: tx.right > box.right - 40, ck: ck.innerText.trim(), ckIn: kb.top > box.top && kb.bottom < box.bottom && kb.top > c.querySelector(".dp-dec-rows").getBoundingClientRect().bottom - 1,
        checked: ck.querySelector("input").checked, mark: m ? m.textContent : "", markRight: m ? m.getBoundingClientRect().left > box.left + box.width / 2 && m.getBoundingClientRect().top < box.top + 50 : null, x: c.querySelectorAll(".dp-row-x").length, role: c.querySelector("select").tagName, top: box.top, bottom: box.bottom };
    }));
    ok(st.length === 3 && st.map((c) => c.n).join("|") === "Decision 1|Decision 2|Decision 3" && st.every((c) => c.border) && st[1].top - st[0].bottom >= 8 && st[2].top - st[1].bottom >= 8, "each decision is its own bordered card with space around it, numbered \"Decision 1\" to \"Decision 3\"");
    ok(st.every((c) => JSON.stringify(c.labels) === JSON.stringify(["If", "Then", "Escalate to"]) && c.lined && c.beside && c.wide), "inside a card: \"If\", \"Then\" and \"Escalate to\", labels in one column, the text using the full width: " + JSON.stringify(st[0]));
    ok(st.every((c) => c.ck === "The attorney decides this" && c.ckIn && c.x === 0) && st[0].checked && !st[1].checked, "\"The attorney decides this\" is one line at the bottom of its own card, inside the border, and the bare \"x\" is gone");
    ok(st[0].mark === "Attorney decides" && st[0].markRight && st[1].mark === "" && st[2].mark === "", "a ticked card shows the \"Attorney decides\" mark at its top right, the others do not");
    ok(await dela(p).locator("#dp-rows-decisions .dp-row-add").innerText() === "+ Add a decision" && await inShadow(p, (r) => { const b = r.querySelector("#dp-rows-decisions"); return b.lastElementChild.classList.contains("dp-row-add"); }), "\"+ Add a decision\" sits under the last card");
    await shot(p, "#dp-rows-decisions", "decisions-light");
    await theme(p, true); await p.waitForTimeout(200); await shot(p, "#dp-rows-decisions", "decisions-dark"); await theme(p, false);

    // "Escalate to" lists the document's roles and keeps a role typed earlier
    const roleOf = (n) => dela(p).getByLabel("Escalate to, decision " + n, { exact: true });
    // (the shared role dropdown: "Choose a role" is the empty choice, and "+ Add new role" is the last one)
    const opts = (n) => roleOf(n).evaluate((e) => ({ value: e.selectedIndex > 0 ? e.options[e.selectedIndex].textContent : "", list: [...e.options].map((o) => o.textContent).slice(1, -1), ends: e.options[0].textContent + "|" + e.options[e.options.length - 1].textContent }));
    st = await opts(1);
    ok(st.ends === "Choose a role|+ Add new role" && st.value === "Attorney" && JSON.stringify(st.list) === JSON.stringify(["Attorney", "Paralegal", "Office manager"]), "\"Escalate to\" is a dropdown of the document's roles (a role typed in a decision earlier has joined them): " + JSON.stringify(st));
    st = await opts(2);
    ok(st.value === "Office manager" && JSON.stringify(st.list) === JSON.stringify(["Attorney", "Paralegal", "Office manager"]), "a role typed earlier that is not in the list is kept as an extra choice and stays chosen: " + JSON.stringify(st));
    st = await opts(3);
    ok(st.value === "" && st.list.includes("Office manager"), "a decision with no role shows no choice, and offers the same one list of roles");

    // Ticking the checkbox shows the mark, in place
    y0 = await topOf(p, decSel(1));
    await dela(p).getByLabel("The attorney decides this, decision 2", { exact: true }).check();
    ok(await dela(p).locator(decSel(1) + " .dp-dec-mark").innerText() === "Attorney decides" && near(await topOf(p, decSel(1)), y0), "ticking \"The attorney decides this\" on decision 2 shows its mark, and the page does not move");
    await roleOf(3).selectOption({ label: "Paralegal" });
    await dela(p).getByRole("textbox", { name: "Then, decision 3", exact: true }).fill("Tell the paralegal the same day.");
    await dela(p).locator(".dp-title").click();
    sv = await save(3);
    const want = [{ if: "Money is left in trust", then: "Stop and ask the attorney", attorney_decides: true, escalate_to: "Attorney" },
      { if: "The client does not answer the closing letter.", then: "Send it again after ten days.", attorney_decides: true, escalate_to: "Office manager" },
      { if: "If an original document is missing", then: "Tell the paralegal the same day.", attorney_decides: false, escalate_to: "Paralegal" }];
    ok(sv.version === 3 && JSON.stringify(sv.body.decisions.map((x) => ({ if: x.if, then: x.then, attorney_decides: x.attorney_decides, escalate_to: x.escalate_to }))) === JSON.stringify(want) && sv.body.decisions.every((x) => Object.keys(x).sort().join(",") === "attorney_decides,escalate_to,if,then"),
      "read back after \"Save\": the same four fields as before, the tick as true, the old typed role kept, the chosen role saved: " + JSON.stringify(sv.body.decisions));
    const rl = sv.body.steps[3].rule || {};
    ok(rl.name === "Local Rule 3.2" && rl.link === "https://example.com/rule-3-1" && rl.verify_by === "2027-03-01", "the step's rule is saved with its new name, and the older \"Verify by\" date is still in the document: " + JSON.stringify(sv.body.steps[3].rule));

    // Clearing the rule's name and its link removes the rule: the older date nobody can see does not keep it in the document
    await dela(p).locator(stepSel(3)).scrollIntoViewIfNeeded();
    await dela(p).getByRole("button", { name: "Details of step 4", exact: true }).click();
    ok(await dela(p).locator(stepSel(3) + ' input[aria-label="Rule or statute"]').inputValue() === "Local Rule 3.2", "step 4 still shows its rule after the save");
    await dela(p).locator(stepSel(3) + ' input[aria-label="Rule or statute"]').fill("");
    await dela(p).locator(stepSel(3) + ' input[aria-label="Link to the rule"]').fill("");
    await dela(p).locator(stepSel(3) + " .dp-details").getByRole("button", { name: "Done", exact: true }).click();
    ok(!(await facts(p, stepSel(3))).some((x) => /^Rule/.test(x)), "with the rule's name and link cleared, step 4 has no \"Rule\" tag");
    sv = await save(4);
    ok(sv.version === 4 && sv.body.steps[3].text === "Move the file to the closed matters folder." && !sv.body.steps[3].rule && !JSON.stringify(sv.body.steps[3]).includes("2027"),
      "read back after \"Save\": the step has no rule, and the older \"Verify by\" date is gone with it: " + JSON.stringify(sv.body.steps[3].rule));

    // The card's menu: move and delete (asks first)
    await center(p, decSel(1));
    await menuOf(p, "decision 2").click();
    st = await menu();
    ok(JSON.stringify(st.items) === JSON.stringify(["Move up", "Move down", "Delete decision"]) && st.red !== st.ink, "a card's \"...\" menu holds \"Move up\", \"Move down\" and a red \"Delete decision\": " + JSON.stringify(st.items));
    await p.keyboard.press("Escape");
    y0 = await topOf(p, decSel(1));
    await pick(p, "decision 2", "Move down");
    const ifOf = (i) => inShadow(p, (r, sel) => r.querySelector(sel + " .dp-dec-row .dp-t").textContent.trim(), decSel(i));
    ok(await ifOf(2) === "The client does not answer the closing letter." && await ifOf(1) === "If an original document is missing" && near(await topOf(p, decSel(2)), y0), "\"Move down\" makes decision 2 decision 3 and the screen follows it");
    await pick(p, "decision 3", "Move up");
    ok(await ifOf(1) === "The client does not answer the closing letter." && near(await topOf(p, decSel(1)), y0), "\"Move up\" puts it back");
    await dela(p).locator("#dp-rows-decisions .dp-row-add").click();
    ok(await dela(p).locator("#dp-rows-decisions .dp-dec").count() === 4 && await inShadow(p, (r) => r.activeElement && r.activeElement.getAttribute("aria-label")) === "If, decision 4", "\"+ Add a decision\" adds card 4 and puts the cursor in its \"If\"");
    await p.keyboard.type("the fee is unusual");
    await pick(p, "decision 4", "Delete decision");
    st = await modalOpen(p);
    ok(st && st.title === "Delete decision 4?" && JSON.stringify(st.buttons) === JSON.stringify(["Cancel", "Delete decision"]), "\"Delete decision\" asks \"Delete decision 4?\" first: " + JSON.stringify(st));
    await p.keyboard.press("Escape");
    ok(await modalOpen(p) === null && await dela(p).locator("#dp-rows-decisions .dp-dec").count() === 4, "Escape answers no: nothing is deleted");
    await pick(p, "decision 4", "Delete decision");
    y0 = await topOf(p, decSel(2));
    await dela(p).locator(".dela-modal").getByRole("button", { name: "Delete decision", exact: true }).click();
    st = { cards: await dela(p).locator("#dp-rows-decisions .dp-dec").count(), gone: !(await text(p)).includes("the fee is unusual"), top: await topOf(p, decSel(2)) };
    ok(st.cards === 3 && st.gone && near(st.top, y0), "\"Delete decision\" in the question deletes card 4 and the page stays where it was: " + JSON.stringify(st) + " from " + y0);
    await p.waitForTimeout(2600);
    const wk = await working();
    ok(!wk || (wk.decisions.length === 3 && wk.decisions[1].attorney_decides === true), "the copy being worked on holds the three decisions");

    // ---------- Narrow page: the tools are always there, the rows stack ----------
    await s.ctx.close();
    s = await open(browser, ATT, `&tab=library&pb=${pb}`, 600); p = s.page;
    await waitFor(p, "Confirm that the last invoice is paid.", 20000);
    await center(p, stepSel(1));
    await p.mouse.move(2, 2);
    st = await inShadow(p, (r, sel) => { const c = r.querySelector(sel), tb = c.querySelector(".dp-tools"), tx = c.querySelector(".dp-step-text").getBoundingClientRect(), b = tb.getBoundingClientRect(); return { op: getComputedStyle(tb).opacity, wide: tx.width, over: !(b.bottom <= tx.top + 1 || b.top >= tx.bottom - 1), page: document.documentElement.scrollWidth <= window.innerWidth + 1 }; }, stepSel(1));
    ok(st.op === "1" && !st.over && st.wide > 200 && st.page, "on a narrow page a step's toolbar always shows, on its own line, and the text keeps the width: " + JSON.stringify(st));
    await shot(p, stepSel(1), "step-narrow-light");
    await dela(p).getByRole("button", { name: "Details of step 2", exact: true }).click();
    ok(await inShadow(p, (r) => getComputedStyle(r.querySelector(".dp-details")).gridTemplateColumns.split(" ").length) === 1, "and the details form is one column");
    await center(p, decSel(0));
    st = await inShadow(p, (r, sel) => { const c = r.querySelector(sel), l = c.querySelector(".dp-dec-l").getBoundingClientRect(), tx = c.querySelector(".dp-dec-row .dp-t").getBoundingClientRect(); return { above: l.bottom <= tx.top + 1, left: Math.abs(l.left - tx.left) < 14 }; }, decSel(0));
    ok(st.above && st.left, "in a decision card the rows stack, label above text: " + JSON.stringify(st));
    await shot(p, "#dp-rows-decisions", "decisions-narrow-light");
    await theme(p, true); await p.waitForTimeout(200); await shot(p, "#dp-rows-decisions", "decisions-narrow-dark");

    // ---------- Someone who only reads ----------
    await s.ctx.close();
    s = await open(browser, ATT, `&tab=library&pb=${pbRead}`); p = s.page;
    await waitFor(p, "Confirm that the last invoice is paid.", 20000);
    st = await inShadow(p, (r) => {
      const pg = r.querySelector(".dp-page");
      return { ro: pg.classList.contains("ro"), tools: pg.querySelectorAll(".dp-tools, .dp-menu-box, .dp-confirm, .dp-change, .dp-dec-ck, #dp-rows-decisions select, .dp-row-add").length,
        cards: [...pg.querySelectorAll("#dp-rows-decisions .dp-dec")].map((c) => ({ n: c.querySelector(".dp-dec-n").textContent, line: c.querySelector(".dp-dec-read").textContent, bold: [...c.querySelectorAll(".dp-dec-read b")].map((b) => b.textContent.trim()), mark: c.querySelector(".dp-dec-mark") ? c.querySelector(".dp-dec-mark").textContent : "" })),
        steps: [...pg.querySelectorAll(".dp-step")].map((c) => ({ line: c.querySelector(".dp-basis").innerText.trim(), badge: c.querySelector(".basis-tag") ? c.querySelector(".basis-tag").textContent : "" })) };
    });
    ok(st.ro && st.tools === 0, "a reader gets no toolbar, no menu, no buttons and no checkbox");
    ok(st.cards.length === 3 && st.cards[0].line === "If Money is left in trust, then Stop and ask the attorney. Escalate to: Attorney." && st.cards[0].mark === "Attorney decides" && JSON.stringify(st.cards[0].bold) === JSON.stringify(["If", "then", "Escalate to:"]),
      "in the read view a card reads as one sentence, with the \"Attorney decides\" mark: " + JSON.stringify(st.cards[0]));
    ok(st.cards[1].line === "If The client does not answer the closing letter, then Send it again after ten days. Escalate to: Office manager." && st.cards[1].mark === "" && st.cards[2].line === "If an original document is missing, then Tell the paralegal the same day.",
      "full stops are not doubled, a second \"If\" is not written and a card with no role ends after \"then\": " + JSON.stringify(st.cards.slice(1).map((c) => c.line)));
    ok(st.steps[2].badge === "Not known yet" && st.steps[4].badge === "Dela AI's suggestion" && st.steps[2].line === "" && st.steps[0].line === "Confirmed" && st.steps[0].badge === "", "a reader keeps the tags on unconfirmed steps, and the other steps show \"Confirmed\": " + JSON.stringify(st.steps));
    await center(p, decSel(0));
    await shot(p, "#dp-rows-decisions", "decisions-read-light");
    await theme(p, true); await p.waitForTimeout(200); await shot(p, "#dp-rows-decisions", "decisions-read-dark");

    console.log("\nAll " + passed + " checks passed.");
  } finally {
    for (const b of before) await sql("update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; select 1").catch(() => {});
    if (s) await s.ctx.close().catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
