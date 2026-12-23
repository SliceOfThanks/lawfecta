// Browser test of step 119h, parts Q and K (the plan "the document page on a phone", sections Q and K):
// Q. Small actions inside the document do not make the page jump: "Details" and "Hide details" open and close in place
//    with no new page, and moving a step, "Confirm", adding and removing a step and deciding a suggested edit leave the
//    thing that was clicked at the same place on the screen.
// K. The "Who does what" card (the RACI chart): plain words, a key of four lines, a dropdown per cell, the warning under
//    the step, no new page on a change, and the same letters saved as before.
// Real widget, api and database (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/doc-still-test.js          (DELA_BASE picks the server, default http://127.0.0.1:8787)
const { chromium } = require("playwright");
const path = require("path");

const BASE = process.env.DELA_BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, uid, query) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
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
const btn = (page, name) => dela(page).getByRole("button", { name, exact: true }).first();
// Step 119h (S): the rare actions of a step sit behind its "..." menu
const stepMenu = async (page, n, action) => { await btn(page, "More actions for step " + n).click(); await dela(page).getByRole("menuitem", { name: action, exact: true }).click(); };
// Where a thing is on the screen, and how far the window is scrolled
const topOf = (page, sel) => inShadow(page, (r, s) => { const e = r.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top * 10) / 10 : null; }, sel);
const stepSel = (i) => '.dp-step[data-i="' + i + '"]';
const stepText = (page, i) => inShadow(page, (r, s) => { const e = r.querySelector(s + " .dp-step-text"); return e ? e.textContent.trim() : null; }, stepSel(i));
const center = (page, sel) => inShadow(page, (r, s) => { r.querySelector(s).scrollIntoView({ block: "center" }); return window.scrollY; }, sel);
// A mark on the page element: it is gone as soon as the page is drawn again
const markPage = (page) => inShadow(page, (r) => { r.querySelector(".dp-page").setAttribute("data-same", "1"); });
const samePage = (page) => inShadow(page, (r) => { const e = r.querySelector(".dp-page"); return !!e && e.getAttribute("data-same") === "1"; });
const near = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 2;

const ATT = 4470;
const LONG = "Check the trust account balance for the matter in the accounting system and write the amount into the closing note before anything else happens";
const STEP = (text, extra = {}) => ({ text, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said", ...extra });
const DOC = {
  schema: 2, type: "sop", title: "Closing a matter, still", lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close every matter the same way, so nothing is left open.", scope: "Every matter that ends. Not matters that are only paused.", trigger: "The last invoice is paid.",
  before_you_start: ["Access to Clio", "The closing letter template", "The trust ledger for the matter"],
  steps: [STEP("Confirm that the last invoice is paid."), STEP("Send the closing letter to the client."), STEP("Return the original documents to the client.", { basis: "unknown" }),
    STEP("Move the file to the closed matters folder.", { raci: { Paralegal: "R" } }), STEP(LONG, { basis: "proposed" }), STEP("Set the date the file may be destroyed."),
    STEP("Decide whether any money stays in trust.", { attorney_decides: true, role: "Attorney", raci: { Attorney: "R,A" } }), STEP("Mark the matter closed in Clio.")],
  decisions: [{ if: "Money is left in trust", then: "Stop and ask the attorney", attorney_decides: true, escalate_to: "Attorney" }],
  timing: "Within five business days of the last invoice.", quality_check: ["The closing letter is in the file", "The trust balance is zero"], quality_reviewer_role: "Attorney",
  done_when: "The matter shows as closed and the file is in the closed folder.", saved_in: "The closed matters folder", related_links: [{ label: "Closing letter template", url: "CLO-02" }],
};

(async () => {
  const browser = await chromium.launch();
  let s, p, t;
  const keys = "('document_standard', 'playbook_library', 'document_editor_v2', 'editor_workspace')";
  const before = await sql("select key, state from feature_switches where key in " + keys);
  try {
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Stella Still', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    // A new document on every run, so the test can run twice on one database
    const run = Date.now();
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
      values ('${ids.org}', '${DOC.title}', 'draft', 1, 100, 'still${run}', '${ids.att}', 'sop', 'INT', 'INT-${run % 9000 + 500}') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '${JSON.stringify(DOC).replace(/'/g, "''")}', '${ids.att}'); select 1`);
    const saved = async () => (await sql(`select v.version, v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = '${pb}'`))[0];

    s = await open(browser, ATT, `&tab=library&pb=${pb}`); p = s.page;
    await waitFor(p, "Confirm that the last invoice is paid.", 20000);
    ok(await dela(p).locator(".dp-page .dp-step").count() === 8, "the test document opens in the editor with its 8 steps");

    // ---------- Q. "Details" and "Hide details" open and close in place ----------
    await center(p, stepSel(1));
    await markPage(p);
    let y0 = await topOf(p, stepSel(1)), w0 = await p.evaluate(() => window.scrollY);
    ok(y0 > 150 && y0 < 750 && w0 > 0, "the page is scrolled so that step 2 is in the middle of the screen (top at " + y0 + ", scrolled " + w0 + ")");
    await btn(p, "Details of step 2").click();
    let st = await inShadow(p, (r, sel) => { const c = r.querySelector(sel), d = c.querySelector(".dp-details"), b = c.querySelector(".dp-det"); return { open: !!d && d.offsetHeight > 0, word: b.textContent, exp: b.getAttribute("aria-expanded"), others: r.querySelectorAll(".dp-page .dp-details").length }; }, stepSel(1));
    ok(st.open && st.word === "Details" && st.exp === "true" && st.others === 1, "\"Details\" opens the details under step 2 and the button says it is open: " + JSON.stringify(st));
    ok(await samePage(p), "opening \"Details\" does not draw the page again");
    ok(near(await topOf(p, stepSel(1)), y0) && await p.evaluate(() => window.scrollY) === w0, "after \"Details\" step 2 sits where it was (" + y0 + " then " + await topOf(p, stepSel(1)) + ")");
    await dela(p).getByLabel("System for step 2", { exact: true }).fill("Clio");
    await btn(p, "Details of step 2").click();
    st = await inShadow(p, (r, sel) => { const c = r.querySelector(sel), b = c.querySelector(".dp-det"); return { open: !!c.querySelector(".dp-details"), word: b.textContent, exp: b.getAttribute("aria-expanded") }; }, stepSel(1));
    st.tags = await facts(p, stepSel(1));
    ok(!st.open && st.word === "Details" && st.exp === "false" && st.tags.includes("Clio"), "\"Hide details\" closes them in place and what was set shows as a tag: " + JSON.stringify(st));
    ok(await samePage(p) && near(await topOf(p, stepSel(1)), y0) && await p.evaluate(() => window.scrollY) === w0, "after \"Hide details\" step 2 sits where it was and the page was not drawn again");
    await btn(p, "Details of step 2").click();
    // "Done" is at the bottom of the details: the browser brings it into view first, so the place is read after that
    const done = dela(p).locator(stepSel(1) + " .dp-details").getByRole("button", { name: "Done", exact: true });
    await done.scrollIntoViewIfNeeded();
    const yDone = await topOf(p, stepSel(1));
    await done.click();
    st = { same: await samePage(p), open: await dela(p).locator(".dp-page .dp-details").count(), top: await topOf(p, stepSel(1)) };
    ok(st.same && st.open === 0 && near(st.top, yDone), "\"Done\" closes the details in place too: " + JSON.stringify(st) + " from " + yDone);

    // ---------- Q. Moving a step: the screen follows it ----------
    await center(p, stepSel(1));
    y0 = await topOf(p, stepSel(1));
    await stepMenu(p, 2, "Move down");
    ok(await stepText(p, 2) === "Send the closing letter to the client." && await stepText(p, 1) === "Return the original documents to the client.", "\"Move step 2 down\" makes it step 3");
    ok(near(await topOf(p, stepSel(2)), y0), "the step that moved down sits where it was on the screen (" + y0 + " then " + await topOf(p, stepSel(2)) + ")");
    await stepMenu(p, 3, "Move up");
    ok(await stepText(p, 1) === "Send the closing letter to the client." && near(await topOf(p, stepSel(1)), y0), "moved up again, it is step 2 and sits where it was (" + y0 + " then " + await topOf(p, stepSel(1)) + ")");

    // ---------- Q. "Confirm" on a "Not known yet" line ----------
    await center(p, stepSel(2));
    y0 = await topOf(p, stepSel(2));
    await dela(p).locator(stepSel(2) + " .dp-ask-b").click();
    ok(near(await topOf(p, stepSel(2)), y0), "opening the line \"Not confirmed yet\" leaves step 3 where it was");
    ok((await dela(p).locator(stepSel(2) + " .dp-basis-t").innerText()) === "Nobody has confirmed this step yet.", "step 3 carries the line \"Nobody has confirmed this step yet.\"");
    await dela(p).locator(stepSel(2) + " .dp-confirm").click();
    ok(await dela(p).locator(stepSel(2) + " .dp-basis-t").count() === 0 && await dela(p).locator(stepSel(2) + " .dp-confirm").count() === 0, "\"Confirm this step\" clears the line and the button");
    ok(near(await topOf(p, stepSel(2)), y0), "after \"Confirm\" step 3 sits where it was (" + y0 + " then " + await topOf(p, stepSel(2)) + ")");

    // ---------- Q. Adding a step between two steps, and removing it ----------
    const addSel = '.dp-add[data-at="3"]';
    y0 = await topOf(p, addSel);
    await dela(p).locator(addSel).click();
    ok(await dela(p).locator(".dp-page .dp-step").count() === 9 && await stepText(p, 3) === "", "\"+ Add a step\" before step 4 adds an empty step 4");
    ok(near(await topOf(p, addSel), y0), "the place that was clicked sits where it was (" + y0 + " then " + await topOf(p, addSel) + ")");
    ok(await inShadow(p, (r, sel) => r.activeElement === r.querySelector(sel + " .dp-step-text"), stepSel(3)), "the new step has the cursor");
    y0 = await topOf(p, stepSel(3));
    await stepMenu(p, 4, "Delete step");
    y0 = await topOf(p, stepSel(3));
    await dela(p).locator(".dela-modal").getByRole("button", { name: "Delete step", exact: true }).click();
    ok(await dela(p).locator(".dp-page .dp-step").count() === 8 && await stepText(p, 3) === "Move the file to the closed matters folder.", "\"Delete step\" removes the empty step");
    ok(near(await topOf(p, stepSel(3)), y0), "the next step takes its place on the screen (" + y0 + " then " + await topOf(p, stepSel(3)) + ")");

    // ---------- K. The "Who does what" card ----------
    await btn(p, "More options").click();
    await dela(p).locator("#ew-more-menu").getByText("Details", { exact: true }).click();
    await dela(p).locator("#raci-card").waitFor();
    const card = await inShadow(p, (r) => { const c = r.querySelector("#raci-card"); return { h: c.querySelector("h2").textContent.replace(/\s+/g, " ").trim(), aka: c.querySelector("h2 .raci-aka").textContent, key: [...c.querySelectorAll(".raci-key li")].map((x) => x.textContent),
      opts: [...c.querySelector("select.raci-cell").options].map((o) => o.value + "=" + o.textContent), cells: c.querySelectorAll("select.raci-cell").length, buttons: c.querySelectorAll("button").length, text: c.innerText }; });
    ok(card.h === "Who does what (RACI chart)" && card.aka === "(RACI chart)", "the card is called \"Who does what\" with \"(RACI chart)\" beside it: " + card.h);
    ok(JSON.stringify(card.key) === JSON.stringify(["R = Responsible: does the work.", "A = Accountable: owns the result and signs off. One per step.", "C = Consulted: gives input before the work.", "I = Informed: is told when it is done."]), "the key has its four lines: " + JSON.stringify(card.key));
    ok(!card.text.includes("Click a cell to change it") && !card.text.includes("needs exactly one A"), "the old paragraph and the old warning are gone");
    ok(JSON.stringify(card.opts) === JSON.stringify(["=Not involved", "R=Does the work (R)", "A=Signs off (A)", "R,A=Does the work and signs off (R+A)", "C=Gives input (C)", "I=Is told (I)"]) && card.cells === 16 && card.buttons === 0,
      "each cell is a dropdown with the full words, holding the same six values as before: " + JSON.stringify(card.opts));
    const rows = () => inShadow(p, (r) => [...r.querySelectorAll("#raci-card tbody tr")].map((tr) => ({ bad: tr.classList.contains("raci-bad"), warn: tr.querySelector(".raci-warn").hidden ? "" : tr.querySelector(".raci-warn").innerText.trim(), step: tr.querySelector(".raci-step").textContent, vals: [...tr.querySelectorAll("select")].map((x) => x.value).join("|") })));
    let rw = await rows();
    ok(rw.map((x) => x.vals).join(" ") === "A|R A|R A|R |R A|R A|R R,A| A|R", "the dropdowns show what the document holds: " + rw.map((x) => x.vals).join(" "));
    ok(rw[3].bad && rw[3].warn === "Pick exactly one person who signs off (A)" && rw.filter((x) => x.warn).length === 1, "a step with nobody who signs off says \"Pick exactly one person who signs off (A)\" under it, and only that step");
    const cut = rw[4].step.replace(/^5\. /, "");
    ok(cut.endsWith("...") && LONG.startsWith(cut.slice(0, -3)) && LONG.charAt(cut.length - 3) === " " && rw[0].step === "1. Confirm that the last invoice is paid.", "a long step ends with \"...\" at a whole word, a short one is shown in full: " + cut);
    // Far down the card, with the window and the panel both scrolled
    await center(p, '#raci-card tr[data-i="6"]');
    await markPage(p);
    const scrolls = () => inShadow(p, (r) => { const sd = r.querySelector(".dp-side"), c = r.querySelector('#raci-card tr[data-i="6"]'); return { win: window.scrollY, side: sd ? sd.scrollTop : 0, top: Math.round(c.getBoundingClientRect().top) }; });
    const pick = (step, role, value) => dela(p).getByLabel("Step " + step + ", " + role, { exact: true }).selectOption(value);
    let sc0 = await scrolls();
    ok(sc0.win + sc0.side > 0, "the card is far enough down that something is scrolled: " + JSON.stringify(sc0));
    await pick(7, "Paralegal", "A");
    let sc1 = await scrolls();
    rw = await rows();
    ok(JSON.stringify(sc1) === JSON.stringify(sc0) && await samePage(p), "changing a cell leaves the window and the panel where they were, and the page is not drawn again: " + JSON.stringify([sc0, sc1]));
    ok(rw[6].bad && rw[6].warn === "Pick exactly one person who signs off (A)" && rw[6].vals === "R,A|A", "two people who sign off on one step: the warning shows under that step at once");
    await pick(7, "Paralegal", "I");
    await pick(4, "Attorney", "A");
    await pick(2, "Paralegal", "");
    await pick(3, "Attorney", "C");
    await pick(1, "Paralegal", "R,A");
    await pick(1, "Attorney", "C");
    rw = await rows();
    sc1 = await scrolls();
    ok(!rw[6].bad && !rw[6].warn && !rw[3].bad && !rw[3].warn && rw[2].bad && rw[2].warn && !rw[0].warn && !rw[1].warn, "the warning follows each change: it leaves a step with one person who signs off and shows on a step with none: " + JSON.stringify(rw.map((x) => x.warn ? 1 : 0)));
    ok(sc1.win === sc0.win && sc1.side === sc0.side && await samePage(p), "after seven changes the page has not moved");
    await btn(p, "Save").click();
    let sv = await saved();
    for (let i = 0; i < 40 && sv.version < 2; i++) { await p.waitForTimeout(250); sv = await saved(); }
    const letters = sv.body.steps.map((x) => Object.keys(x.raci).sort().map((k) => k + "=" + x.raci[k]).join(" "));
    ok(sv.version === 2 && JSON.stringify(letters) === JSON.stringify(["Attorney=C Paralegal=R,A", "Attorney=A", "Attorney=C Paralegal=R", "Attorney=A Paralegal=R", "Attorney=A Paralegal=R", "Attorney=A Paralegal=R", "Attorney=R,A Paralegal=I", "Attorney=A Paralegal=R"]),
      "\"Save\" keeps the same letters as before (R, A, \"R,A\", C, I, and nothing for \"Not involved\"): " + JSON.stringify(letters));
    ok(sv.version === 2 && sv.body.steps[1].system === "Clio" && sv.body.steps[2].basis === "said", "the system typed in \"Details\" and the confirmed step are saved with it");

    // ---------- Q. Accepting and rejecting a suggested edit ----------
    const suggest = async (x) => (await sql("select dela_pb_suggest('" + JSON.stringify({ person_id: ids.att, id: pb, ...x }).replace(/'/g, "''") + "'::jsonb) r"))[0].r;
    const a1 = await suggest({ kind: "ai", note: "Tighten the timing", proposed: { ...sv.body, timing: "Within two business days of the last invoice. The paralegal starts the same day the payment shows in Clio, and tells the attorney by email when the file is closed." } });
    const a2 = await suggest({ kind: "ai", note: "Say who checks", proposed: { ...sv.body, trigger: "The last invoice is paid and the attorney has checked it." } });
    ok(a1.ok && a2.ok, "two suggested edits wait on the document: " + JSON.stringify([a1, a2]));
    await s.ctx.close();
    s = await open(browser, ATT, `&tab=library&pb=${pb}`); p = s.page;
    await waitFor(p, "Tighten the timing", 20000);
    const secOf = (name) => inShadow(p, (r, n) => { const x = [...r.querySelectorAll(".dp-page .dp-sec")].filter((q) => q.querySelector(".dp-h").textContent === n)[0]; return x ? { top: Math.round(x.getBoundingClientRect().top * 10) / 10, cards: x.querySelectorAll(".ew-sg").length, text: x.innerText } : null; }, name);
    // (A section at the very end of the page cannot stay put when the page gets shorter, so these two are higher up)
    const sgBtn = (sg, what) => dela(p).locator('[id="ew-sg-' + sg.suggestion_id + '-0"] button[data-do="' + what + '"]');
    await sgBtn(a2, "reject").evaluate((b) => b.scrollIntoView({ block: "center" }));
    let sec0 = await secOf("Trigger"), win0 = await p.evaluate(() => window.scrollY);
    ok(sec0.cards === 1 && win0 > 0, "the page is scrolled to the suggested edit under \"Trigger\" (section top at " + sec0.top + ", scrolled " + win0 + ")");
    await sgBtn(a2, "reject").click();
    await waitFor(p, "Rejected", 15000);
    await p.waitForTimeout(800);
    let sec1 = await secOf("Trigger");
    ok(sec1.cards === 0 && !sec1.text.includes("the attorney has checked it") && (await saved()).version === 2, "\"Reject\" clears the card and changes no wording");
    ok(near(sec1.top, sec0.top), "after \"Reject\" the section sits where it was on the screen (" + sec0.top + " then " + sec1.top + ")");

    await sgBtn(a1, "accept").evaluate((b) => b.scrollIntoView({ block: "center" }));
    sec0 = await secOf("Timing"); win0 = await p.evaluate(() => window.scrollY);
    ok(sec0.cards === 1 && win0 > 0, "the page is scrolled to the suggested edit under \"Timing\" (section top at " + sec0.top + ", scrolled " + win0 + ")");
    await sgBtn(a1, "accept").click();
    await waitFor(p, "Within two business days of the last invoice.", 15000);
    await p.waitForTimeout(600);
    sec1 = await secOf("Timing");
    ok(sec1.cards === 0 && (await saved()).version === 3, "\"Accept\" saves the new wording as version 3 and its card is gone");
    ok(near(sec1.top, sec0.top), "after \"Accept\" the section sits where it was on the screen (" + sec0.top + " then " + sec1.top + ")");
    console.log("\nALL " + passed + " CHECKS PASSED");
  } catch (e) {
    console.error(e.message || e);
    process.exitCode = 1;
  } finally {
    await sql(before.map((b) => "update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; ").join("") + "select 1").catch(() => {});
    await browser.close();
  }
})();
