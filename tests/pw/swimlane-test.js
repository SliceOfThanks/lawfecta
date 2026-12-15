// Browser test of step 126: the swimlane chart editor on a Workflow document (switch swimlane_editor).
// The section folds and remembers it; "Use my stages" draws the chart from the stages; a box is dragged to another
// lane and the autosave keeps it; lanes, stages and boxes are added; a box's text, an arrow and its label, the
// attorney toggle, delete, undo and redo, and the keyboard; "✦ Draw it with Dela AI" and one chat change with
// "↶ Undo this" (AI stand-in in tests/pw/server.ts); "⤓ Download picture"; a reader sees the chart without tools;
// with the switch off and no chart the section is the old pictures section.
// Real widgets, api and database. Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/swimlane-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
const ATT = 5690, RD = 5691;
const WIDE = { viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1, acceptDownloads: true };

async function open(browser, uid, query, ctx, before) {
  ctx = ctx || await browser.newContext(WIDE);
  const page = await ctx.newPage();
  if (before) await before(page);
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${query || ""}`);
  await page.locator(".dela-host").locator(".dp-page, .doc-grid").first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(700);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
async function until(fn, ms) { const end = Date.now() + (ms || 10000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 250)); } return false; }
// The chart as the page draws it
const drawn = (page) => inShadow(page, (r) => {
  const q = (s) => [].slice.call(r.querySelectorAll(s));
  return { sec: !!r.querySelector("#sl-sec"), sum: (r.querySelector("#sl-sum") || {}).textContent || "", open: (r.querySelector("#sl-toggle") || { getAttribute: () => null }).getAttribute("aria-expanded"),
    bodyHidden: !!(r.querySelector(".sl-body") || {}).hidden, lanes: q(".sl-hdr[data-lane]").map((g) => g.getAttribute("aria-label")), stages: q(".sl-hdr[data-stage]").map((g) => g.getAttribute("aria-label")),
    boxes: q(".sl-box").map((g) => g.getAttribute("aria-label")), arrows: q(".sl-arrow").length, labels: q(".sl-label").map((t) => t.textContent),
    tools: !!r.querySelector("#sl-tools"), chat: !!r.querySelector("#sl-chat"), aibar: !!r.querySelector("#sl-aibar"), list: (r.querySelector("#sl-list") || {}).textContent || "",
    msgs: q(".sl-msg").map((m) => m.textContent), cost: (r.querySelector("#sl-cost-create") || {}).textContent || "", costChange: (r.querySelector("#sl-cost-change") || {}).textContent || "",
    // Step 126e: what shows on the screen, not the hidden flag (a style rule once showed the line with the flag set)
    made: (() => { const m = r.querySelector(".sl-made"); return !!m && m.getClientRects().length > 0; })(),
    slEmptyFlag: (() => { const l = r.querySelector('#ew-outline .ew-link[data-sec="sl-sec"]'); return l ? !!l.querySelector(".ew-flag:not(.ew-flag-sg)") : null; })(), pics: (r.querySelector(".sl-pics summary") || {}).textContent || "",
    oldPics: !!r.querySelector('.dp-imgsec[data-img="chart"]'), heads: q(".dp-sec .dp-h").map((x) => x.textContent), inline: !!r.querySelector(".sl-inline") };
});
// Holds the requests to an api path until release() is called (a slow answer, to see the page while it waits)
async function hold(page, end) {
  let release, seen = 0; const gate = new Promise((r) => { release = r; });
  await page.route((u) => u.pathname.endsWith(end), async (route) => { seen++; await gate; await route.continue(); });
  return { release: () => release(), seen: () => seen };
}
const isOff = (page, sel) => inShadow(page, (r, s) => { const b = r.querySelector(s); return !!(b && b.disabled); }, sel);
// The middle of an element in the shadow root, in page coordinates
const mid = (page, sel) => inShadow(page, (r, s) => { const b = r.querySelector(s).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
const boxSel = (words) => '.sl-box[aria-label*="' + words + '"]';
async function typeInline(page, words) { await dela(page).locator(".sl-inline").waitFor(); await dela(page).locator(".sl-inline").fill(words); await dela(page).locator(".sl-inline").press("Enter"); await page.waitForTimeout(100); }

const STEP = (stage, role, text, att) => ({ stage, role, text, attorney_decides: !!att, raci: { [role]: "R" } });
const BODY = (title, chart) => ({ schema: 2, type: "workflow", title, lifecycle: "INT", owner_role: "Attorney", process_owner_role: "Attorney", roles: ["Intake specialist", "Paralegal", "Attorney"],
  role_kinds: { "Intake specialist": "staff", Paralegal: "staff", Attorney: "attorney" }, start_point: "A new inquiry arrives.", end_point: "The client signs the engagement agreement.",
  steps: [STEP("Inquiry", "Intake specialist", "Log the inquiry."), STEP("Conflicts", "Paralegal", "Run the conflict check."), STEP("Decision", "Attorney", "Decide whether to accept the matter.", true), STEP("Engagement", "Paralegal", "Send the engagement agreement.")],
  decisions: [], ...(chart ? { swimlane: chart } : {}) });
const CHART = { v: 1, made_by: "you", lanes: [{ id: "l1", name: "Paralegal" }, { id: "l2", name: "Attorney" }], stages: [{ id: "s1", name: "Intake" }, { id: "s2", name: "Decision" }],
  boxes: [{ id: "b1", lane: "l1", stage: "s1", text: "Open the file", kind: "task", attorney: false }, { id: "b2", lane: "l2", stage: "s2", text: "Take the matter?", kind: "decision", attorney: true }],
  arrows: [{ id: "a1", from: "b1", to: "b2", label: "ready" }] };

(async () => {
  const browser = await chromium.launch();
  const keys = "('playbook_library', 'ai_generation', 'document_standard', 'document_editor_v2', 'editor_workspace', 'document_images', 'swimlane_editor', 'client_details_allowed')";
  // Every switch goes back to what it was, whatever happens (the suites share one database)
  const was = await sql("select key, state from feature_switches where key in " + keys);
  let s;
  try {
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    for (const [bd, name] of [[ATT, "Sally Swimlane"], [RD, "Rex Reader"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), 'attorney', 'att_business', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    const who = async (m) => (await sql(`select (select id from people where bd_member_id = ${m}) att, dela_side_org((select id from people where bd_member_id = ${m}), 'attorney') org`))[0];
    const me = await who(ATT), rd = await who(RD);
    await sql(`insert into org_members (org_id, person_id, member_role) values ('${me.org}', '${rd.att}', 'member') on conflict do nothing;
      insert into library_roles (org_id, person_id, role, added_by) values ('${me.org}', '${rd.att}', 'viewer', '${me.att}') on conflict do nothing; select 1`);
    await sql(`select dela_doc_firm_save('${me.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"},{"name":"Intake specialist","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    // New documents on every run, so the test can run twice on one database
    const run = Date.now();
    let made = 0;
    const make = async (body) => {
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle)
        values ('${me.org}', '${body.title}', 'draft', 1, 80, 'swim${run}-${++made}', '${me.att}', 'workflow', 'INT') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, '${JSON.stringify(body).replace(/'/g, "''")}', '${me.att}'); select 1`);
      return id;
    };
    const A = await make(BODY("Intake to signed engagement")), R = await make(BODY("Matter opening, drawn", CHART)), C = await make(BODY("Matter closing, no chart"));
    const url = (id) => "&tab=library&pb=" + id;
    const kept = async (id) => ((await sql(`select body->'swimlane' sw from playbook_working where playbook_id = '${id}' and person_id = '${me.att}'`))[0] || {}).sw || null;
    const keptWhen = async (id, fn) => { let sw = null; const okay = await until(async () => { sw = await kept(id); return !!(sw && fn(sw)); }, 12000); return okay ? sw : null; };

    // ---------- The section, open and shut, remembered after a reload ----------
    s = await open(browser, ATT, url(A));
    let p = s.page, st = await drawn(p);
    ok(st.sec && st.heads.includes("Swimlane chart") && st.open === "true" && !st.bodyHidden && st.sum === "(not drawn yet)", "a Workflow document shows the \"Swimlane chart\" section, open, \"(not drawn yet)\"");
    ok(st.tools && st.aibar && st.chat, "the editor shows the Dela AI bar, the chart tools and the chat");
    ok(!st.made, "an empty chart shows no \"Drawn by Dela AI\" line (step 126e)");
    ok(st.slEmptyFlag === true, "the Outline marks the swimlane section \"Empty\" while it has no chart (step 126e): " + st.slEmptyFlag);
    ok(await until(async () => (await drawn(p)).cost === "Uses 2 Dela AI actions (none on your own AI key)."), "the cost of drawing comes from settings: " + (await drawn(p)).cost);
    ok((await drawn(p)).costChange === "Each change uses 1 Dela AI action (none on your own AI key).", "the chat says what each change costs");
    ok(await inShadow(p, (r) => !!r.querySelector("#sl-chat .ew-note") && r.querySelector("#sl-chat").textContent.includes("Never enter sensitive data.") && r.querySelector("#sl-chat").textContent.includes("What counts")), "the chat has the sensitive data line with \"What counts\"");
    await dela(p).locator("#sl-toggle").click();
    st = await drawn(p);
    ok(st.open === "false" && st.bodyHidden && st.sum === "(not drawn yet)", "\"Hide\" folds the section to one line");
    await p.reload(); await dela(p).locator(".dp-page").waitFor({ timeout: 20000 }); await p.waitForTimeout(700);
    st = await drawn(p);
    ok(st.open === "false" && st.bodyHidden, "the section stays shut after a reload");
    await dela(p).locator("#sl-toggle").click();
    await p.reload(); await dela(p).locator(".dp-page").waitFor({ timeout: 20000 }); await p.waitForTimeout(700);
    st = await drawn(p);
    ok(st.open === "true" && !st.bodyHidden, "opened again, it stays open after a reload");

    // ---------- "Use my stages" ----------
    await dela(p).locator("#sl-from-stages").click();
    st = await drawn(p);
    ok(st.lanes.join("|") === "Lane: Intake specialist|Lane: Paralegal|Lane: Attorney" && st.stages.join("|") === "Stage 1: Inquiry|Stage 2: Conflicts|Stage 3: Decision|Stage 4: Engagement", "\"Use my stages\" makes one lane per role and one column per stage, in order");
    ok(st.boxes.length === 4 && st.arrows === 3 && st.boxes.includes("Decision: Decide whether to accept the matter. (attorney decides)") && st.sum === "(3 lanes, 4 boxes)", "one box per stage, arrows in order, and the attorney's stage is a decision: " + st.boxes.join(" | "));
    ok(st.msgs.some((m) => m.includes("No Dela AI actions used.") && m.includes("↶ Undo this")), "the chat says it was free");
    ok(!st.made, "a chart drawn from your stages is not marked \"Drawn by Dela AI\" (step 126e)");
    ok(st.slEmptyFlag === false, "the Outline drops \"Empty\" as soon as the chart has boxes (step 126e)");
    let sw = await keptWhen(A, (x) => x.boxes && x.boxes.length === 4);
    ok(sw && sw.lanes.length === 3 && sw.arrows.length === 3 && sw.boxes.filter((b) => b.kind === "decision" && b.attorney).length === 1, "the autosave keeps the chart in the working document");
    const laneId = (name) => sw.lanes.find((l) => l.name === name).id, stageId = (name) => sw.stages.find((x) => x.name === name).id;

    // ---------- Drag a box to another lane ----------
    const from = await mid(p, boxSel("Log the inquiry")), to = await mid(p, `.sl-cell[data-lane="${laneId("Paralegal")}"][data-stage="${stageId("Inquiry")}"]`);
    await p.mouse.move(from.x, from.y); await p.mouse.down();
    await p.mouse.move(from.x + 10, from.y + 10, { steps: 3 }); await p.mouse.move(to.x, to.y, { steps: 8 });
    ok(await inShadow(p, (r) => !!r.querySelector(".sl-ghost")), "while dragging, the target cell is outlined and nothing is drawn again");
    await p.mouse.up();
    sw = await keptWhen(A, (x) => x.boxes.find((b) => b.text === "Log the inquiry.").lane === laneId("Paralegal"));
    ok(!!sw, "a box dragged to the Paralegal lane is saved there");

    // ---------- Add a lane, a stage and a box; edit a box ----------
    await dela(p).locator("#sl-add-lane").click();
    await typeInline(p, "Billing");
    await dela(p).locator("#sl-add-stage").click();
    await typeInline(p, "Invoice");
    st = await drawn(p);
    ok(st.lanes.includes("Lane: Billing") && st.stages.includes("Stage 5: Invoice"), "\"+ Lane\" and \"+ Stage\" add one each and open the name to type");
    await dela(p).locator("#sl-add-box").click();
    ok(await inShadow(p, (r) => r.querySelector("#sl-add-box").getAttribute("aria-pressed") === "true" && r.querySelector("#sl-hint").textContent.startsWith("Click a cell")), "\"+ Box\" waits for a cell to be clicked");
    sw = await keptWhen(A, (x) => x.lanes.length === 4 && x.stages.length === 5);
    await dela(p).locator(`.sl-cell[data-lane="${laneId("Billing")}"][data-stage="${stageId("Invoice")}"]`).click();
    await typeInline(p, "Send the invoice");
    ok((await drawn(p)).boxes.includes("Step: Send the invoice"), "the new box sits in the cell, with the text typed");
    await dela(p).locator(boxSel("Run the conflict check")).dblclick();
    await typeInline(p, "Run the conflict search");
    ok((await drawn(p)).boxes.includes("Step: Run the conflict search"), "a double-click edits a box's text in place");
    sw = await keptWhen(A, (x) => x.boxes.some((b) => b.text === "Run the conflict search") && x.boxes.some((b) => b.text === "Send the invoice" && b.lane === laneId("Billing")));
    ok(!!sw, "the new lane, stage and box and the new text are saved");

    // ---------- Connect two boxes and label the arrow ----------
    await dela(p).locator("#sl-connect").click();
    await dela(p).locator(boxSel("Send the engagement agreement")).click();
    await dela(p).locator(boxSel("Send the invoice")).click();
    st = await drawn(p);
    ok(st.arrows === 4, "in \"→ Connect\", two clicks join two boxes with an arrow");
    await dela(p).locator("#sl-connect").click();
    await dela(p).locator("#sl-edit").click();
    await typeInline(p, "signed");
    ok((await drawn(p)).labels.includes("signed"), "\"✎ Edit\" on the new arrow gives it a label");
    sw = await keptWhen(A, (x) => x.arrows.some((a) => a.label === "signed"));
    ok(sw && sw.arrows.length === 4, "the arrow and its label are saved");

    // ---------- Attorney decides, delete, undo and redo, the keyboard ----------
    await dela(p).locator(boxSel("Send the invoice")).click();
    await dela(p).locator("#sl-att").click();
    ok((await drawn(p)).boxes.includes("Step: Send the invoice (attorney decides)") && await inShadow(p, (r) => r.querySelector("#sl-att").getAttribute("aria-pressed") === "true"), "\"⚖ Attorney decides\" marks the box");
    await dela(p).locator("#sl-del").click();
    st = await drawn(p);
    ok(!st.boxes.some((b) => b.includes("Send the invoice")) && st.arrows === 3, "\"🗑 Delete\" removes the box and its arrows");
    await dela(p).locator("#sl-undo").click();
    st = await drawn(p);
    ok(st.boxes.includes("Step: Send the invoice (attorney decides)") && st.arrows === 4, "\"↶ Undo\" brings it back");
    await dela(p).locator("#sl-redo").click();
    ok(!(await drawn(p)).boxes.some((b) => b.includes("Send the invoice")), "\"↷ Redo\" removes it again");
    await dela(p).locator(boxSel("Send the engagement agreement")).focus();
    await p.keyboard.press("Control+z");
    ok((await drawn(p)).boxes.some((b) => b.includes("Send the invoice")), "Ctrl+Z undoes too");
    await dela(p).locator(boxSel("Send the engagement agreement")).click();
    await p.keyboard.press("ArrowDown");
    sw = await keptWhen(A, (x) => x.boxes.find((b) => b.text === "Send the engagement agreement.").lane === laneId("Attorney"));
    ok(!!sw, "the arrow keys move a chosen box to the next lane, and it is saved");
    await p.keyboard.press("Delete");
    ok(!(await drawn(p)).boxes.some((b) => b.includes("Send the engagement agreement")), "the Delete key removes the chosen box");
    await p.keyboard.press("Control+y"); await p.keyboard.press("Control+z");
    ok((await drawn(p)).boxes.some((b) => b.includes("Send the engagement agreement")), "Ctrl+Y and Ctrl+Z step through the history");
    // One click on a box or an arrow that was not chosen draws the chart again; the keys still work after it
    const deselect = () => dela(p).locator(`.sl-cell[data-lane="${laneId("Intake specialist")}"][data-stage="${stageId("Decision")}"]`).click();
    await deselect();
    ok(await inShadow(p, (r) => r.querySelector("#sl-del").disabled), "a click on an empty cell leaves nothing chosen");
    await dela(p).locator(boxSel("Run the conflict search")).click();
    await p.keyboard.press("ArrowRight");
    sw = await keptWhen(A, (x) => x.boxes.find((b) => b.text === "Run the conflict search").stage === stageId("Decision"));
    ok(!!sw, "one click on a box, then the Right arrow key, moves it to the next stage");
    await deselect();
    const nArrows = (await drawn(p)).arrows;
    const arrowMid = await inShadow(p, (r) => { const g = r.querySelector(".sl-arrow path:nth-child(2)"), q = g.getPointAtLength(g.getTotalLength() / 2), m = g.getScreenCTM(); return { x: q.x * m.a + m.e, y: q.y * m.d + m.f }; });
    await p.mouse.click(arrowMid.x, arrowMid.y);
    await p.keyboard.press("Delete");
    ok((await drawn(p)).arrows === nArrows - 1, "one click on an arrow, then the Delete key, removes it");
    await p.keyboard.press("Control+z");
    ok((await drawn(p)).arrows === nArrows, "and Ctrl+Z brings it back");
    // Keys typed in the in-place editor or the chat box never move or delete anything
    const boxesNow = JSON.stringify((await drawn(p)).boxes);
    await dela(p).locator(boxSel("Run the conflict search")).dblclick();
    await dela(p).locator(".sl-inline").waitFor();
    for (const k of ["ArrowRight", "ArrowDown", "Delete", "Backspace"]) await dela(p).locator(".sl-inline").press(k);
    await dela(p).locator(".sl-inline").press("Escape");
    ok(JSON.stringify((await drawn(p)).boxes) === boxesNow && !(await drawn(p)).inline, "arrow keys, Delete and Backspace in the in-place editor change only its words, and Escape keeps the box as it was");
    await dela(p).locator(boxSel("Log the inquiry")).click();
    await dela(p).locator("#sl-chat-in").fill("abc");
    for (const k of ["ArrowLeft", "ArrowUp", "Delete", "Backspace", "Control+z"]) await dela(p).locator("#sl-chat-in").press(k);
    ok(JSON.stringify((await drawn(p)).boxes) === boxesNow, "keys typed in the chat box leave the chart alone, even with a box chosen");
    await dela(p).locator("#sl-chat-in").fill("");

    // ---------- "⤓ Download picture" ----------
    const [dl] = await Promise.all([p.waitForEvent("download"), dela(p).locator("#sl-png").click()]);
    ok(dl.suggestedFilename() === "Intake to signed engagement swimlane chart.png", "\"⤓ Download picture\" gives a PNG named after the document: " + dl.suggestedFilename());
    ok(await until(async () => await inShadow(p, (r) => [].some.call(r.querySelectorAll(".toast"), (t) => t.textContent === "Downloaded Intake to signed engagement swimlane chart.png")), 3000),
      "the small box at the bottom says \"Downloaded\" and the file name, as Word and Web page do (step 126e)");

    // ---------- Step 126e (Stacey's third check): room to work on a wide chart ----------
    const scrolled = (x, y) => inShadow(p, (r, a) => { const c = r.querySelector("#sl-canvas"); if (a.x !== null) c.scrollLeft = a.x; if (a.y !== null) c.scrollTop = a.y; return { over: c.scrollWidth > c.clientWidth, sl: c.scrollLeft, st: c.scrollTop, end: c.scrollLeft + c.clientWidth >= c.scrollWidth - 1 }; }, { x, y });
    const names = () => inShadow(p, (r) => { const c = r.querySelector("#sl-canvas").getBoundingClientRect(), g = r.querySelector(".sl-hdr[data-lane]").getBoundingClientRect(), s = r.querySelector(".sl-hdr[data-stage]").getBoundingClientRect(); return { cl: c.left, ct: c.top, gl: g.left, st: s.top, sl: r.querySelector("#sl-canvas").scrollLeft }; });
    ok((await scrolled(0, null)).over, "the test chart is wider than its frame, so it scrolls sideways");
    await scrolled(320, null);
    ok(await until(async () => { const q = await names(); return q.sl >= 300 && Math.abs(q.gl - q.cl) <= 2; }, 3000), "the lane names stay at the left while the chart scrolls sideways (step 126e)");
    // AI review 109 (tests 1): the picture is drawn from the chart itself, with the names in their own place, also when the
    // chart is scrolled sideways
    await p.evaluate(() => { const o = XMLSerializer.prototype.serializeToString; window.__slPicSvg = ""; XMLSerializer.prototype.serializeToString = function (n) { const t = o.call(this, n); if (n && n.getAttribute && (n.getAttribute("class") || "").includes("sl-svg")) window.__slPicSvg = t; return t; }; window.__slPicBack = () => { XMLSerializer.prototype.serializeToString = o; }; });
    await Promise.all([p.waitForEvent("download"), dela(p).locator("#sl-png").click()]);
    const picSvg = await p.evaluate(() => { window.__slPicBack(); return window.__slPicSvg; });
    const sticks = [...picSvg.matchAll(/<g[^>]*data-stick="[a-z]+"[^>]*>/g)].map((m) => m[0]);
    ok(sticks.length === 3 && sticks.every((t) => !t.includes("transform=")), "with the chart scrolled sideways, the picture has the lane and stage names in their own place (AI review 109): " + JSON.stringify(sticks));
    ok(await inShadow(p, (r) => [].some.call(r.querySelectorAll(".sl-stick"), (g) => (g.getAttribute("transform") || "").startsWith("translate(3"))), "while the chart on the screen keeps its names in view");
    // AI review 109 (tests 5): a picture that cannot be made says so
    await p.evaluate(() => { const o = XMLSerializer.prototype.serializeToString; XMLSerializer.prototype.serializeToString = function () { return "<svg"; }; window.__slPicBack = () => { XMLSerializer.prototype.serializeToString = o; }; });
    await dela(p).locator("#sl-png").click();
    ok(await until(async () => await inShadow(p, (r) => [].some.call(r.querySelectorAll(".toast"), (t) => t.textContent === "The picture could not be made. Try again, or use \"Chart as a list\".")), 3000), "a picture that cannot be made says so in the small box at the bottom (AI review 109)");
    await p.evaluate(() => window.__slPicBack());
    await dela(p).locator(".sl-hdr[data-lane]").first().dblclick();
    ok(await until(async () => await inShadow(p, (r) => { const t = r.querySelector(".sl-inline"), c = r.querySelector("#sl-canvas").getBoundingClientRect(); if (!t) return false; const b = t.getBoundingClientRect(); return b.left >= c.left && b.left < c.left + 150; }), 3000), "with the chart scrolled, a double-click on a lane name opens its name box where the name is seen");
    await dela(p).locator(".sl-inline").press("Escape");
    // A box dragged to the right edge scrolls the chart, and drops on a stage that was out of sight
    await scrolled(0, null); await p.waitForTimeout(100);
    const fromBox = await mid(p, boxSel("Log the inquiry")), rightEdge = await inShadow(p, (r) => r.querySelector("#sl-canvas").getBoundingClientRect().right - 12);
    await p.mouse.move(fromBox.x, fromBox.y); await p.mouse.down();
    await p.mouse.move(fromBox.x + 12, fromBox.y, { steps: 3 }); await p.mouse.move(rightEdge, fromBox.y, { steps: 10 });
    ok(await until(async () => (await scrolled(null, null)).end, 8000), "a box dragged to the right edge scrolls the chart that way, to its end (step 126e): " + (await scrolled(null, null)).sl);
    const far = await mid(p, `.sl-cell[data-lane="${laneId("Paralegal")}"][data-stage="${stageId("Invoice")}"]`);
    await p.mouse.move(far.x, far.y, { steps: 6 }); await p.mouse.up();
    sw = await keptWhen(A, (x) => x.boxes.find((b) => b.text === "Log the inquiry.").stage === stageId("Invoice"));
    ok(!!sw, "and the box drops on the stage that was out of sight, and is saved there");
    await dela(p).locator("#sl-undo").click();
    ok((await drawn(p)).list.includes("Paralegal: Inquiry: Log the inquiry."), "\"↶ Undo\" puts it back");
    // The "×" and an arrow's label answer on a bigger area than their marks
    await scrolled(0, null); await p.waitForTimeout(100);
    const areas = await inShadow(p, (r) => { const rm = [].map.call(r.querySelectorAll("rect.sl-rm"), (x) => x.getBoundingClientRect()), lab = r.querySelector(".sl-arrow text.sl-label"), hit = lab && lab.parentNode.querySelector(".sl-lhit"); const box = (b) => b && { l: b.left, r: b.right, h: b.height }; return { n: rm.length, small: rm.filter((b) => b.width < 24 || b.height < 24).length, lab: box(lab && lab.getBoundingClientRect()), hit: box(hit && hit.getBoundingClientRect()) }; });
    ok(areas.n === 9 && areas.small === 0, "every lane and stage \"×\" answers on an area of at least 24 by 24 pixels (step 126e): " + JSON.stringify(areas));
    ok(areas.lab && areas.hit && areas.hit.l <= areas.lab.l && areas.hit.r >= areas.lab.r && areas.hit.h >= 20, "an arrow's label answers on a box around its words (step 126e): " + JSON.stringify(areas));
    const nSt = (await drawn(p)).stages.length;
    const nearX = await inShadow(p, (r, id) => { const b = r.querySelector('rect.sl-rm[data-rm-stage="' + id + '"]').getBoundingClientRect(); return { x: b.left + 3, y: b.top + 3 }; }, stageId("Inquiry"));
    await p.mouse.click(nearX.x, nearX.y);
    ok(await until(async () => (await drawn(p)).stages.length === nSt - 1, 3000), "a click beside a stage's \"×\", not on the mark itself, removes the stage (step 126e)");
    await dela(p).locator("#sl-undo").click();
    ok((await drawn(p)).stages.length === nSt, "and \"↶ Undo\" brings it back");
    // "⛶ Full screen": the chart, every tool and the chat over the whole window, above the website's own header
    const fs = () => inShadow(p, (r) => { const d = r.querySelector("dialog.sl-fulldlg"), b = r.querySelector("#sl-full"), c = r.querySelector("#sl-canvas"), e = r.elementFromPoint(window.innerWidth - 5, 5);
      return { open: !!(d && d.open), inside: !!(d && d.contains(r.querySelector("#sl-tools")) && d.contains(r.querySelector("#sl-chat")) && d.contains(c)), w: d ? d.getBoundingClientRect().width : 0, h: d ? d.getBoundingClientRect().height : 0,
        cw: c.clientWidth, label: b.textContent, focus: r.activeElement === b, onTop: !!(d && e && d.contains(e)), back: !d && !!r.querySelector("#sl-sec .sl-ed"), boxOn: r.querySelector("#sl-add-box").getAttribute("aria-pressed") === "true" }; });
    await scrolled(0, 0);
    const wideBefore = (await fs()).cw, yBefore = await p.evaluate(() => window.scrollY);
    ok((await fs()).label === "⛶ Full screen" && await inShadow(p, (r) => { const t = r.querySelector("#sl-tools"); return t.lastElementChild === r.querySelector("#sl-full"); }), "\"⛶ Full screen\" is the last button in the row of chart tools (step 126e)");
    await dela(p).locator("#sl-full").click();
    let f = await fs();
    ok(f.open && f.inside && f.w >= 1490 && f.h >= 940 && f.onTop, "\"⛶ Full screen\" opens the chart, its tools and the chat over the whole window (step 126e): " + JSON.stringify(f));
    ok(f.cw > wideBefore + 200 && f.label === "Exit full screen" && f.focus, "the chart gets the room, and the keyboard is on \"Exit full screen\": " + f.cw + " > " + wideBefore);
    for (let i = 0; i < 6; i++) await p.keyboard.press("Tab");
    ok(await inShadow(p, (r) => r.querySelector("dialog.sl-fulldlg").contains(r.activeElement)), "Tab stays inside full screen");
    await dela(p).locator("#sl-add-box").click();
    await p.keyboard.press("Escape");
    f = await fs();
    ok(f.open && !f.boxOn, "in full screen the first Escape stops \"+ Box\" and stays in full screen (step 126e)");
    // AI review 109 (tests 2): so does the first Escape in a name's typing box
    await dela(p).locator(".sl-hdr[data-lane]").first().dblclick();
    await dela(p).locator(".sl-inline").waitFor();
    await dela(p).locator(".sl-inline").press("Escape");
    f = await fs();
    ok(f.open && !(await inShadow(p, (r) => !!r.querySelector(".sl-inline"))), "in full screen the first Escape closes a name's typing box and stays in full screen (AI review 109)");
    await p.keyboard.press("Escape");
    ok(await until(async () => (await fs()).back, 2000), "the second Escape brings the chart back into the document");
    f = await fs();
    ok(f.label === "⛶ Full screen" && f.focus && Math.abs((await p.evaluate(() => window.scrollY)) - yBefore) <= 2, "the button reads \"⛶ Full screen\" again, has the keyboard, and the page stays where it was");
    await dela(p).locator("#sl-full").click();
    const [dl2] = await Promise.all([p.waitForEvent("download"), dela(p).locator("#sl-png").click()]);
    ok(dl2.suggestedFilename() === "Intake to signed engagement swimlane chart.png" && await until(async () => await inShadow(p, (r) => { const d = r.querySelector("dialog.sl-fulldlg"); return !!d && [].some.call(d.querySelectorAll(".toast"), (t) => t.textContent.startsWith("Downloaded ")); }), 3000),
      "in full screen \"⤓ Download picture\" works and its \"Downloaded\" message shows over the chart (step 126e)");
    // AI review 109 (data 1): the document's save line shows in full screen too, beside "Exit full screen", and a save that
    // fails says so there
    const fsSay = () => inShadow(p, (r) => { const d = r.querySelector("dialog.sl-fulldlg"), x = r.querySelector("#sl-fullsay"); return d && x && d.contains(x) && x.nextElementSibling === r.querySelector("#sl-full") ? x.textContent : null; });
    ok(await until(async () => (await fsSay()) === "All changes saved", 6000), "in full screen \"All changes saved\" shows beside \"Exit full screen\" (AI review 109): " + await fsSay());
    const nLanesFs = (await drawn(p)).lanes.length;
    const working = (u) => u.pathname.endsWith("/playbooks/working"), cut = (route) => route.abort();
    await p.route(working, cut);
    await dela(p).locator("#sl-add-lane").click();
    await typeInline(p, "Save check");
    ok(await until(async () => (await fsSay()) === "Not saved yet. Dela AI will try again when you type.", 9000), "a save that fails in full screen says so over the chart: " + await fsSay());
    await p.unroute(working, cut);
    await dela(p).locator("#sl-undo").click(); await dela(p).locator("#sl-undo").click();
    ok(await until(async () => (await fsSay()) === "All changes saved", 9000) && (await drawn(p)).lanes.length === nLanesFs, "and the next save says \"All changes saved\" again: " + await fsSay());
    await p.setViewportSize({ width: 1500, height: 640 }); await p.waitForTimeout(250);
    ok(await inShadow(p, (r) => { const c = r.querySelector("#sl-canvas"); return c.scrollHeight > c.clientHeight + 1; }), "in a lower window the chart in full screen scrolls up and down");
    await scrolled(null, 120);
    ok(await until(async () => { const q = await names(); return Math.abs(q.st - q.ct) <= 2; }, 3000), "in full screen the stage names stay at the top while the chart scrolls down (step 126e)");
    await p.setViewportSize({ width: 1500, height: 950 }); await p.waitForTimeout(150);
    await dela(p).locator("#sl-full").click();
    ok((await fs()).back, "\"Exit full screen\" brings the chart back into the document");

    // ---------- "✦ Draw it with Dela AI" (it asks first: the chart exists) and one chat change ----------
    // Dela AI is slow this time: while it works, nothing changes the chart, so the answer it is charged for is used
    const gate = await hold(p, "/documents/swimlane");
    await dela(p).locator("#sl-draw").click();
    ok(await until(async () => gate.seen() === 1 && await isOff(p, "#sl-add-lane")), "while Dela AI draws, \"+ Lane\" is disabled");
    ok(await isOff(p, "#sl-from-stages") && await isOff(p, "#sl-undo") && await isOff(p, "#sl-draw") && await isOff(p, "#sl-send") && await isOff(p, ".sl-undo-this"), "and so are \"Use my stages\", \"↶ Undo\", \"✦ Draw it with Dela AI\", \"Send\" and \"↶ Undo this\"");
    ok(await until(async () => await inShadow(p, (r) => ((r.querySelector(".sl-busy") || {}).textContent || "") === "Checking your workflow..."), 3000),
      "after a moment the chart says \"Checking your workflow...\" (step 126e: the server checks first)");
    ok(await until(async () => await inShadow(p, (r) => ((r.querySelector(".sl-busy") || {}).textContent || "") === "Dela AI is drawing your chart..."), 6000),
      "and a little later \"Dela AI is drawing your chart...\"");
    const nBusy = (await drawn(p)).boxes.length;
    await inShadow(p, (r) => r.querySelector(".sl-box").focus());
    await p.keyboard.press("Delete"); await p.keyboard.press("Control+z"); await p.waitForTimeout(150);
    ok((await drawn(p)).boxes.length === nBusy && await inShadow(p, (r) => (r.querySelector("#sl-hint") || {}).textContent.includes("Dela AI is working on the chart")), "the keyboard changes nothing while Dela AI works, and the hint says why");
    gate.release();
    ok(await until(async () => (await drawn(p)).sum === "(2 lanes, 2 boxes)", 15000), "Dela AI draws a new chart in place of the old one when its answer comes: " + (await drawn(p)).sum);
    ok(!(await isOff(p, "#sl-add-lane")), "and the tools come back");
    st = await drawn(p);
    ok(st.made && st.msgs.some((m) => m.startsWith("Dela AI: Drew 2 lanes and 2 stages") && m.includes("↶ Undo this")), "the reply shows in the chat and the chart is marked as drawn by Dela AI");
    sw = await keptWhen(A, (x) => x.made_by === "dela" && x.lanes.length === 2);
    ok(!!sw, "the new chart is saved with the document");
    await dela(p).locator("#sl-chat-in").fill("Mark the first box as checked");
    await dela(p).locator("#sl-send").click();
    ok(await until(async () => (await drawn(p)).boxes.includes("Start: Log the inquiry (checked)"), 15000), "a chat message changes the chart");
    st = await drawn(p);
    ok(st.msgs.some((m) => m.includes("Mark the first box as checked")) && st.msgs.some((m) => m.startsWith("Dela AI: Renamed")), "the chat shows the message and Dela AI's reply");
    await dela(p).locator(".sl-msg.ai .sl-undo-this").last().click();
    st = await drawn(p);
    ok(st.boxes.includes("Start: Log the inquiry") && await inShadow(p, (r) => { const b = r.querySelectorAll(".sl-undo-this"); return b[b.length - 1].disabled; }), "\"↶ Undo this\" puts back the chart before that change");
    sw = await keptWhen(A, (x) => x.boxes.some((b) => b.text === "Log the inquiry"));
    ok(!!sw, "and that is saved");
    // Step 126e (Stacey's third check): a message the server refuses never shows "Dela AI is changing your chart...".
    // The refusal took 1.25 seconds in the function alone on the live site, so here it is held 1.8 seconds too.
    await inShadow(p, (r) => { window.__slBusyTexts = []; window.__slMo = new MutationObserver(() => { const b = r.querySelector(".sl-busy"); const t = b ? b.textContent : ""; if (t && window.__slBusyTexts[window.__slBusyTexts.length - 1] !== t) window.__slBusyTexts.push(t); }); window.__slMo.observe(r, { childList: true, subtree: true, characterData: true }); });
    const nBoxes = (await drawn(p)).boxes.length;
    const swimEnd = (u) => u.pathname.endsWith("/documents/swimlane");
    const slowly = async (route) => { await new Promise((r) => setTimeout(r, 1800)); await route.fallback(); };
    await p.route(swimEnd, slowly);
    await dela(p).locator("#sl-chat-in").fill("Add a step for the client whose SSN is 123-45-6789");
    await dela(p).locator("#sl-send").click();
    ok(await until(async () => (await drawn(p)).msgs.some((m) => m.startsWith("Dela AI: This looks like sensitive data")), 8000), "a chat message with an SSN is refused: " + (await drawn(p)).msgs.slice(-1)[0]);
    await p.waitForTimeout(3500);
    const busySeen = await p.evaluate(() => window.__slBusyTexts);
    ok(busySeen.join("|") === "Checking your message..." && (await drawn(p)).boxes.length === nBoxes && !(await inShadow(p, (r) => !!r.querySelector(".sl-busy"))),
      "a refusal after 1.8 seconds shows only \"Checking your message...\", never \"Dela AI is changing your chart...\", and the chart stays as it was (step 126e): " + JSON.stringify(busySeen));
    await p.unroute(swimEnd, slowly);
    await p.evaluate(() => window.__slMo && window.__slMo.disconnect());
    // One look at the section, open
    await dela(p).locator("#sl-sec").scrollIntoViewIfNeeded();
    await dela(p).locator("#sl-sec").screenshot({ path: path.join(SHOTS, "swimlane-editor-open.png") });
    // The chat and the history live through a redraw of the page
    const before = (await drawn(p)).msgs.length;
    await dela(p).locator(".dp-add").first().click({ force: true });
    await p.waitForTimeout(300);
    st = await drawn(p);
    ok(st.slEmptyFlag === false, "after the page is drawn again, the Outline still has no \"Empty\" next to the chart (step 126e)");
    ok(st.msgs.length === before && before >= 4 && st.boxes.includes("Start: Log the inquiry") && await inShadow(p, (r) => !r.querySelector("#sl-undo").disabled), "the chat, the chart and the undo history live through a redraw of the whole page (a stage was added)");
    // AI review 109 (tests 3): a redraw of the whole page while the chart is in full screen ends full screen cleanly
    await dela(p).locator("#sl-full").click();
    ok((await fs()).open, "full screen opens before the redraw");
    await inShadow(p, (r) => r.querySelector(".dp-add").click());
    await p.waitForTimeout(400);
    ok(await inShadow(p, (r) => !r.querySelector("dialog.sl-fulldlg") && r.querySelector("#sl-full").textContent === "⛶ Full screen" && !!r.querySelector("#sl-sec .sl-ed") && !r.querySelector("#sl-fullsay")),
      "a redraw of the page under full screen leaves no full screen layer or save line behind (AI review 109)");
    await dela(p).locator("#sl-full").click();
    ok((await fs()).open, "and \"⛶ Full screen\" opens again after it");
    await p.keyboard.press("Escape");
    ok(await until(async () => (await fs()).back, 2000), "and closes again");
    // Removing every lane removes the chart: the autosave sends "swimlane": null (the key is there), never leaves it out
    while ((await drawn(p)).lanes.length) { await dela(p).locator("[data-rm-lane]").first().click(); await p.waitForTimeout(150); }
    ok((await drawn(p)).sum === "(not drawn yet)", "removing every lane leaves no chart");
    ok((await drawn(p)).slEmptyFlag === true, "and the Outline says \"Empty\" again (step 126e)");
    ok(await until(async () => { const r = (await sql(`select body ? 'swimlane' has, body->'swimlane' = 'null'::jsonb gone from playbook_working where playbook_id = '${A}' and person_id = '${me.att}'`))[0]; return r && r.has === true && r.gone === true; }, 12000), "the saved working document has \"swimlane\": null, with the key present");

    await s.ctx.close(); s = null;

    // ---------- A reader sees the chart, without tools ----------
    s = await open(browser, RD, url(R)); p = s.page;
    st = await drawn(p);
    ok(st.sec && st.boxes.length === 2 && st.labels.includes("ready") && !st.tools && !st.chat && !st.aibar && !st.inline, "a reader sees the chart with no toolbar, no Dela AI bar and no chat");
    ok(st.list.includes("Paralegal: Intake: Open the file") && st.list.includes("Take the matter? (attorney decides)"), "\"Chart as a list\" reads the chart in words: " + st.list);
    await dela(p).locator(boxSel("Open the file")).dblclick();
    ok(!(await drawn(p)).inline, "a double-click changes nothing for a reader");
    ok(await inShadow(p, (r) => !!r.querySelector(".sl-robar #sl-full") && !!r.querySelector(".sl-robar #sl-png")), "a reader has \"⛶ Full screen\" under the chart, next to \"⤓ Download picture\" (step 126e)");
    await dela(p).locator("#sl-full").click();
    ok(await until(async () => await inShadow(p, (r) => { const d = r.querySelector("dialog.sl-fulldlg"); return !!(d && d.open); }), 2000), "and a reader can open the chart full screen too");
    await p.keyboard.press("Escape");
    ok(await until(async () => await inShadow(p, (r) => !r.querySelector("dialog.sl-fulldlg") && !!r.querySelector("#sl-sec .sl-ed")), 2000), "Escape brings it back");
    await s.ctx.close(); s = null;

    // ---------- The older editor (document_editor_v2 off): the same editor, kept with its "Save" button ----------
    await sql("update feature_switches set state = 'off' where key = 'document_editor_v2'; select 1");
    s = await open(browser, ATT, url(C)); p = s.page;
    ok((await drawn(p)).tools, "the older editor shows the chart editor too");
    await dela(p).locator("#sl-from-stages").click();
    ok((await drawn(p)).sum === "(3 lanes, 4 boxes)", "\"Use my stages\" works there");
    await dela(p).locator(".doc-left .card > .row button.blue", { hasText: "Save" }).click();
    ok(await until(async () => { const v = await sql(`select body->'swimlane'->'boxes' b from playbook_versions where playbook_id = '${C}' order by version desc limit 1`); return v[0] && Array.isArray(v[0].b) && v[0].b.length === 4; }), "\"Save\" keeps the chart in the new version");
    await s.ctx.close(); s = null;
    await sql("update feature_switches set state = 'everyone' where key = 'document_editor_v2'; select 1");
    const C2 = await make(BODY("Matter closing, still no chart"));

    // ---------- Settings: a cost of 0 shows as free, and nothing changes the chart until the limits are known ----------
    const costWas = await sql("select key, value from settings where key in ('ai.credits.swimlane_create', 'ai.credits.swimlane_change')");
    try {
      await sql("update settings set value = '0'::jsonb where key in ('ai.credits.swimlane_create', 'ai.credits.swimlane_change'); select 1");
      let infoGate = null;
      s = await open(browser, ATT, url(R), null, async (pg) => { infoGate = await hold(pg, "/documents/swimlane/info"); }); p = s.page;
      ok(await isOff(p, "#sl-draw") && await isOff(p, "#sl-from-stages") && await isOff(p, "#sl-add-lane") && await isOff(p, "#sl-add-stage") && await inShadow(p, (r) => r.querySelector("#sl-hint").textContent === "Loading the chart tools..."), "until the limits from settings are known, \"✦ Draw it with Dela AI\", \"Use my stages\" and the tools are disabled");
      await dela(p).locator(boxSel("Open the file")).dblclick();
      ok(!(await drawn(p)).inline, "and a double-click opens no editor");
      infoGate.release();
      ok(await until(async () => !(await isOff(p, "#sl-add-lane")) && !(await isOff(p, "#sl-draw"))), "once they are known, the tools work");
      st = await drawn(p);
      ok(st.cost === "Uses no Dela AI actions." && st.costChange === "Each change uses no Dela AI actions.", "a cost of 0 in settings shows as free: " + st.cost + " / " + st.costChange);
      await s.ctx.close(); s = null;
    } finally {
      for (const c of costWas) await sql(`update settings set value = '${JSON.stringify(c.value)}'::jsonb where key = '${c.key}'; select 1`);
    }

    // ---------- With the switch off ----------
    await sql("update feature_switches set state = 'off' where key = 'swimlane_editor'; select 1");
    s = await open(browser, ATT, url(C2)); p = s.page;
    st = await drawn(p);
    ok(!st.sec && st.heads.includes("Swimlane chart") && st.oldPics, "with the switch off and no chart, the section is the old pictures section only");
    await s.ctx.close(); s = null;
    s = await open(browser, ATT, url(R)); p = s.page;
    st = await drawn(p);
    ok(st.sec && st.boxes.length === 2 && !st.tools && !st.chat, "with the switch off, a chart already drawn still shows, without the tools");
    await s.ctx.close(); s = null;
  } finally {
    if (s) await s.ctx.close().catch(() => null);
    for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    await browser.close();
  }
  console.log(passed + " checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
