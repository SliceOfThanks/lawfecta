// Browser test of step 119h, fixes F3 and F4 (Stacey's testing, 2026-12-13):
// F4. A step nobody confirmed carries one quiet line at its bottom: an amber "!" (named "Needs confirming" for a screen
//     reader), the words "Not confirmed yet" ("Dela AI wrote this. Not confirmed yet" for Dela AI's own wording) and a
//     small arrow. It is a button: a click or Enter opens it in place (the step does not move) and shows what it means,
//     "Confirm this step" (or "Yes, it is right"), "Change it", "✦ Check this step with Dela AI" (guiding chat on) and
//     "Fill this in with Dela AI" for a placeholder. A confirmed step shows a small tick and "Confirmed". An open line
//     stays open when the page is drawn again.
// F3. With the guiding chat on, "✦ Improve this section" and "✦ Check these steps" and their cost line are not shown,
//     and every section heading carries "✦ Ask Dela AI". With it off the two older buttons are there as before.
// Real widget, api and database (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/doc-confirm-line-test.js          (BASE picks the server, default http://127.0.0.1:8787)
//   SHOTS=<folder> also saves pictures, light and dark, wide and on a phone.
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const SHOTS = process.env.SHOTS || "";
const ROOT = path.join(__dirname, "..", "..");
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }

async function open(browser, uid, query, viewport) {
  const ctx = await browser.newContext(viewport && viewport.width < 500 ? { viewport: viewport, hasTouch: true, isMobile: true } : { viewport: viewport || { width: 1500, height: 950 } });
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
const until = async (fn, ms) => { const end = Date.now() + (ms || 20000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
const stepSel = (i) => '.dp-step[data-i="' + i + '"]';
const topOf = (page, sel) => inShadow(page, (r, s) => { const e = r.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top * 10) / 10 : null; }, sel);
const center = (page, sel) => inShadow(page, (r, s) => { r.querySelector(s).scrollIntoView({ block: "center" }); return window.scrollY; }, sel);
const near = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 2;
const theme = (page, dark) => inShadow(page, (r, d) => { const e = r.querySelector(".dela"); if (d) e.setAttribute("data-theme", "dark"); else e.removeAttribute("data-theme"); }, dark);
const shot = async (page, sel, name) => {
  if (!SHOTS) return;
  const y = await page.evaluate(() => window.scrollY);
  for (const dark of [false, true]) { await theme(page, dark); await page.waitForTimeout(150); const l = sel ? dela(page).locator(sel).first() : page; await l.screenshot({ path: path.join(SHOTS, name + (dark ? "-dark" : "-light") + ".png") }); }
  await theme(page, false);
  await page.evaluate((v) => window.scrollTo(0, v), y);
};
// The line at the bottom of a step, as the screen shows it
const line = (page, i) => inShadow(page, (r, sel) => {
  const c = r.querySelector(sel), b = c.querySelector(".dp-basis"), body = c.querySelector(".dp-step-b"), t = b.querySelector(".dp-ask-b"), box = b.querySelector(".dp-ask-box"), ic = b.querySelector(".dp-ask-i");
  const row = box ? [...box.querySelectorAll(".dp-ask-row > button")] : [];
  return { button: !!t && t.tagName === "BUTTON", open: t ? t.getAttribute("aria-expanded") : null, controls: t ? t.getAttribute("aria-controls") : null, boxId: box ? box.id : null,
    icon: ic ? ic.textContent : "", iconRole: ic ? ic.getAttribute("role") : "", iconName: ic ? ic.getAttribute("aria-label") : "", iconInk: ic ? getComputedStyle(ic).color : "", iconBg: ic ? getComputedStyle(ic).backgroundColor : "",
    words: (b.querySelector(".dp-ask-w") || {}).textContent || "", arrow: !!b.querySelector(".dp-ask-a svg"),
    says: box ? box.querySelector(".dp-basis-t").textContent : "", row: row.map((x) => x.textContent), oneRow: row.length > 0 && row.every((x) => Math.abs(x.getBoundingClientRect().top + x.getBoundingClientRect().height / 2 - row[0].getBoundingClientRect().top - row[0].getBoundingClientRect().height / 2) < 6),
    fill: [...c.querySelectorAll(".dp-fill-b")].map((x) => x.textContent + (x.closest(".dp-ask-box") ? " (in the box)" : "")),
    done: b.querySelector(".dp-basis-ok") ? b.querySelector(".dp-basis-ok").textContent : "", tick: !!b.querySelector(".dp-basis-ok svg"), buttons: b.querySelectorAll("button").length, last: body.lastElementChild === b,
    focus: r.activeElement === t, text: b.innerText.replace(/\s+/g, " ").trim() };
}, stepSel(i));
// The two older buttons, the cost line beside them, and the guiding chat's buttons in the document
const aiButtons = (page) => inShadow(page, (r) => {
  const pg = r.querySelector(".dp-page"), secs = [...pg.querySelectorAll(".dp-sec")];
  return { old: [...pg.querySelectorAll("[data-helper] button.ai-btn")].map((x) => x.textContent), cost: [...pg.querySelectorAll("[data-helper] .muted")].map((x) => x.textContent), helpers: pg.querySelectorAll("[data-helper], .dp-helper").length,
    words: pg.innerText.includes("Improve this section") || pg.innerText.includes("Check these steps"), secs: secs.length,
    heads: secs.map((x) => { const b = x.querySelector(":scope > .gc-sec-b"); return b ? { text: b.textContent, title: b.getAttribute("title"), label: b.getAttribute("aria-label"), shown: getComputedStyle(b).opacity === "1" && b.getClientRects().length > 0, head: x.querySelector(".dp-h").textContent } : null; }).filter(Boolean),
    stepTool: (pg.querySelector('.dp-step[data-i="0"] .gc-step-b') || {}).textContent || "" };
});

const ATT = 4927;
const GAP = "[Add the menu path in your system]";
const STEP = (id, text, extra = {}) => ({ id, text, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said", ...extra });
const DOC = {
  schema: 2, type: "sop", title: "Opening a matter, the confirm line", lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Open every matter the same way.", scope: "Every new matter.", trigger: "The engagement letter is signed.", before_you_start: ["Access to Clio"],
  steps: [STEP("s1", "Run the conflict check."), STEP("s2", "Create the matter in Clio.", { basis: "unknown" }), STEP("s3", "Send the welcome email to the client.", { basis: "proposed" }),
    STEP("s4", "Set the billing rate on the matter.", { basis: "unknown", system: "Clio", menu_path: GAP }), STEP("s5", "Save the signed engagement letter to the matter."), STEP("s6", "Tell the attorney the matter is open.")],
  decisions: [], timing: "The same day.", quality_check: ["The matter shows in Clio"], quality_reviewer_role: "Attorney", done_when: "The matter is open.", saved_in: "Clio", related_links: [],
};

(async () => {
  const browser = await chromium.launch();
  let s, p, st, y0;
  // Every switch goes back to what it was, whatever happens
  const before = await sql("select key, state from feature_switches");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'ai_helpers', 'document_standard', 'playbook_library', 'document_editor_v2', 'editor_workspace'); select 1");
    await sql("update feature_switches set state = 'off' where key in ('guided_document_chat', 'independent_review', 'independent_review_score'); select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Connie Confirm', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    // A new document on every run, so the test can run twice on one database
    const run = Date.now();
    const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
      values ('${ids.org}', '${DOC.title}', 'draft', 1, 100, 'cline${run}', '${ids.att}', 'sop', 'INT', 'INT-${run % 9000 + 600}') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '${JSON.stringify(DOC).replace(/'/g, "''")}', '${ids.att}'); select 1`);
    const saved = async () => (await sql(`select v.version, v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = '${pb}'`))[0];
    const openDoc = async (viewport) => { if (s) await s.ctx.close(); s = await open(browser, ATT, `&tab=library&pb=${pb}`, viewport); p = s.page; await waitFor(p, "Run the conflict check.", 20000); await p.waitForTimeout(500); };
    const toggle = (i) => dela(p).locator(stepSel(i) + " .dp-ask-b");

    // ====================== Guiding chat off ======================
    await openDoc();
    ok(await until(async () => (await aiButtons(p)).old.length === 2, 15000), "guiding chat off: the two older buttons come");
    st = await aiButtons(p);
    ok(st.old.join("|") === "✦ Improve this section|✦ Check these steps" && st.cost.length === 2 && st.cost.every((x) => x.indexOf("Dela AI action") > 0) && st.heads.length === 0 && st.stepTool === "",
      "guiding chat off: \"✦ Improve this section\" and \"✦ Check these steps\" are there with their cost line, and no \"✦ Ask Dela AI\": " + JSON.stringify(st.old));

    // ---------- Closed by default ----------
    st = await line(p, 1);
    ok(st.button && st.open === "false" && st.icon === "!" && st.words === "Not confirmed yet" && st.arrow && st.says === "" && st.row.length === 0 && st.buttons === 1 && st.last && st.text === "! Not confirmed yet",
      "a step nobody confirmed shows one closed line at its bottom: \"!\", \"Not confirmed yet\" and a small arrow, nothing else: " + JSON.stringify(st.text));
    ok(st.iconRole === "img" && st.iconName === "Needs confirming", "the \"!\" is named \"Needs confirming\" for a screen reader");
    ok(await dela(p).locator(stepSel(1)).getByRole("button", { name: "Needs confirming Not confirmed yet", exact: true }).count() === 1, "the line is one button a screen reader hears as \"Needs confirming Not confirmed yet\"");
    const rgb = (c) => c.match(/\d+/g).slice(0, 3).map(Number);
    let c = rgb(st.iconBg);
    ok(c[0] > 200 && c[1] > 180 && c[2] < c[0] - 20, "the \"!\" sits on amber (" + st.iconBg + ")");
    st = await line(p, 2);
    ok(st.open === "false" && st.icon === "!" && st.words === "Dela AI wrote this. Not confirmed yet" && st.row.length === 0, "Dela AI's own wording says \"Dela AI wrote this. Not confirmed yet\": " + JSON.stringify(st.text));
    st = await line(p, 0);
    ok(st.done === "Confirmed" && st.tick && st.buttons === 0 && !st.button && st.last, "a confirmed step shows a small tick and \"Confirmed\", with nothing to open: " + JSON.stringify(st.text));
    st = await line(p, 3);
    ok(st.open === "false" && st.fill.length === 0, "a closed line keeps \"Fill this in with Dela AI\" inside it (step 4)");
    ok((await text(p)).includes("Confirm all 1 suggestion") && (await dela(p).locator("#basis-summary").count()) === 1, "the note above the steps still counts what is not confirmed");
    await center(p, stepSel(1));
    await shot(p, stepSel(1), "line-closed-wide");

    // ---------- It opens in place: click ----------
    y0 = await topOf(p, stepSel(1));
    let w0 = await p.evaluate(() => window.scrollY);
    await toggle(1).click();
    st = await line(p, 1);
    ok(st.open === "true" && st.controls === st.boxId && st.says === "Nobody has confirmed this step yet." && st.row.join("|") === "Confirm this step|Change it" && st.oneRow && st.last,
      "a click opens it: \"Nobody has confirmed this step yet.\", then \"Confirm this step\" and \"Change it\" in one row: " + JSON.stringify(st.row));
    ok(near(await topOf(p, stepSel(1)), y0) && (await p.evaluate(() => window.scrollY)) === w0, "the step's top is at the same place on the screen and the page did not scroll (" + y0 + " then " + (await topOf(p, stepSel(1))) + ")");
    ok(st.focus, "the keyboard stays on the line");
    await shot(p, stepSel(1), "line-open-wide");
    // Enter closes it and opens it again
    await p.keyboard.press("Enter");
    st = await line(p, 1);
    ok(st.open === "false" && st.says === "" && st.focus && near(await topOf(p, stepSel(1)), y0), "Enter closes it, in place");
    await p.keyboard.press("Enter");
    st = await line(p, 1);
    ok(st.open === "true" && st.says === "Nobody has confirmed this step yet." && st.focus && near(await topOf(p, stepSel(1)), y0), "Enter opens it again, in place");

    // ---------- Dela AI's wording, and what is still to fill in ----------
    await toggle(2).click();
    st = await line(p, 2);
    ok(st.says === "Dela AI wrote this step. Is it right?" && st.row.join("|") === "Yes, it is right|Change it", "Dela AI's wording opens to \"Dela AI wrote this step. Is it right?\" with \"Yes, it is right\" and \"Change it\"");
    await toggle(3).click();
    st = await line(p, 3);
    ok(st.fill.join("|") === "Fill this in with Dela AI (in the box)" && st.row.join("|") === "Confirm this step|Change it", "\"Fill this in with Dela AI\" for the placeholder sits in the same opened box (step 4): " + JSON.stringify(st.fill));
    await center(p, stepSel(3));
    await shot(p, stepSel(3), "line-open-fill-wide");

    // ---------- "Change it" ----------
    await center(p, stepSel(1));
    y0 = await topOf(p, stepSel(1));
    await dela(p).locator(stepSel(1) + " .dp-change").click();
    ok(await inShadow(p, (r, sel) => r.activeElement === r.querySelector(sel + " .dp-step-text"), stepSel(1)) && near(await topOf(p, stepSel(1)), y0), "\"Change it\" puts the cursor in the step's words and the page does not move");
    st = await line(p, 1);
    ok(st.open === "true" && st.says === "Nobody has confirmed this step yet.", "the cursor alone confirms nothing, and the line stays open");

    // ---------- "Yes, it is right": the page is drawn again, and the other open lines stay open ----------
    await center(p, stepSel(2));
    y0 = await topOf(p, stepSel(2));
    await dela(p).locator(stepSel(2) + " .dp-confirm").click();
    st = await line(p, 2);
    ok(st.done === "Confirmed" && st.tick && st.buttons === 0 && near(await topOf(p, stepSel(2)), y0), "\"Yes, it is right\" turns the line into \"Confirmed\", in place");
    ok((await line(p, 1)).open === "true" && (await line(p, 3)).open === "true" && (await line(p, 3)).fill.length === 1, "the lines of steps 2 and 4 are still open after the page was drawn again");
    ok(await dela(p).locator("#basis-summary").count() === 1 && !(await text(p)).includes("Confirm all"), "the note above the steps now counts only the two steps nobody confirmed");

    // ---------- "Confirm this step", and it is saved ----------
    await center(p, stepSel(1));
    y0 = await topOf(p, stepSel(1));
    await dela(p).locator(stepSel(1)).getByRole("button", { name: "Confirm this step (step 2)", exact: true }).click();
    st = await line(p, 1);
    ok(st.done === "Confirmed" && st.tick && st.buttons === 0 && st.text === "Confirmed" && near(await topOf(p, stepSel(1)), y0), "\"Confirm this step\" turns the line into a tick and \"Confirmed\", in place: " + JSON.stringify(st.text));
    await dela(p).getByRole("button", { name: "Save", exact: true }).first().click();
    ok(await until(async () => (await saved()).version >= 2), "the document is saved");
    let b = (await saved()).body;
    ok(b.steps.map((x) => x.basis).join("|") === "said|said|said|unknown|said|said", "the saved document holds steps 2 and 3 as confirmed, and step 4 as not confirmed: " + b.steps.map((x) => x.basis).join("|"));
    // Typing in a step nobody confirmed confirms it, as before
    await p.waitForTimeout(400);
    st = await line(p, 3);
    ok(st.words === "Not confirmed yet", "step 4 is still \"Not confirmed yet\" after the save");

    // ---------- Dark ----------
    await theme(p, true); await p.waitForTimeout(200);
    st = await line(p, 3);
    c = rgb(st.iconBg); const ink = rgb(st.iconInk);
    ok(c[0] + c[1] + c[2] < 300 && ink[0] + ink[1] + ink[2] > 450, "in dark the \"!\" is light on a dark amber (" + st.iconInk + " on " + st.iconBg + ")");
    await theme(p, false);

    // ---------- A phone ----------
    await openDoc({ width: 390, height: 780 });
    await center(p, stepSel(3));
    st = await line(p, 3);
    ok(st.open === "false" && st.words === "Not confirmed yet", "on a phone the line is closed at first");
    await shot(p, stepSel(3), "line-closed-phone");
    y0 = await topOf(p, stepSel(3));
    await toggle(3).click();
    st = await line(p, 3);
    let fit = await inShadow(p, (r, sel) => { const x = r.querySelector(sel + " .dp-ask-box").getBoundingClientRect(); return { page: document.documentElement.scrollWidth <= window.innerWidth + 1, box: x.right <= window.innerWidth + 1 && x.left >= -1 }; }, stepSel(3));
    ok(st.open === "true" && st.row.join("|") === "Confirm this step|Change it" && st.fill.length === 1 && near(await topOf(p, stepSel(3)), y0) && fit.page && fit.box, "on a phone it opens in place and fits the screen: " + JSON.stringify(fit));
    await shot(p, stepSel(3), "line-open-phone");

    // ====================== Guiding chat on ======================
    await sql("update feature_switches set state = 'everyone' where key = 'guided_document_chat'; select 1");
    await openDoc();
    await dela(p).locator(".dp-page .gc-sec-b").first().waitFor({ timeout: 15000 });
    await p.waitForTimeout(1500);
    st = await aiButtons(p);
    ok(st.old.length === 0 && st.cost.length === 0 && st.helpers === 0 && !st.words, "guiding chat on: \"✦ Improve this section\" and \"✦ Check these steps\" and their cost line are not shown");
    ok(st.heads.length === st.secs && st.heads.every((x) => x.text === "✦ Ask Dela AI" && x.title === "Work on this with Dela AI" && x.shown && x.label === "Ask Dela AI. Work on this with Dela AI: " + x.head),
      "every section heading carries \"✦ Ask Dela AI\" (\"Work on this with Dela AI\"), always shown: " + st.heads.length + " of " + st.secs);
    ok(st.stepTool === "✦", "on a step it stays the small ✦ in the step's toolbar");
    fit = await inShadow(p, (r) => [...r.querySelectorAll(".dp-page .dp-sec.gc-sec")].every((x) => { const hd = x.querySelector(".dp-h"), b = x.querySelector(":scope > .gc-sec-b").getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(hd); const t = rg.getBoundingClientRect(); return t.right <= b.left + 1 || t.bottom <= b.top + 1 || t.top >= b.bottom - 1; }));
    ok(fit, "\"✦ Ask Dela AI\" does not sit on a heading's words");
    await center(p, '.dp-sec[data-gc="purpose"]');
    await shot(p, '.dp-sec[data-gc="purpose"]', "ask-dela-heading-wide");
    // "✦ Ask Dela AI" beside "Steps" opens the chat on that section
    await dela(p).locator('.dp-sec[data-gc="steps"] > .gc-sec-b').click();
    ok(await until(async () => (await inShadow(p, (r) => (r.querySelector("#gc-chip .gc-chip-t") || {}).textContent || "")) === "Section: Steps", 20000), "\"✦ Ask Dela AI\" beside \"Steps\" opens the chat on that section");
    await until(async () => !(await inShadow(p, (r) => !!r.querySelector(".gc-wait"))), 30000);
    // The line of step 4 with the guiding chat on: three answers, in one row where the page has the room (a tablet,
    // where the chat is not beside the page). Beside the chat the third wraps under the first two.
    await openDoc({ width: 600, height: 950 });
    await dela(p).locator(".dp-page .gc-sec-b").first().waitFor({ timeout: 15000 });
    await center(p, stepSel(3));
    y0 = await topOf(p, stepSel(3));
    await toggle(3).click();
    st = await line(p, 3);
    ok(st.row.join("|") === "Confirm this step|Change it|✦ Check this step with Dela AI" && st.oneRow && st.fill.join("|") === "Fill this in with Dela AI (in the box)" && near(await topOf(p, stepSel(3)), y0),
      "guiding chat on: \"Confirm this step\", \"Change it\" and \"✦ Check this step with Dela AI\" in one row, with \"Fill this in with Dela AI\" under them: " + JSON.stringify(st.row));
    await shot(p, stepSel(3), "line-open-guided-wide");
    await dela(p).locator(stepSel(3)).getByRole("button", { name: "Check this step with Dela AI (step 4)", exact: true }).click();
    ok(await until(async () => (await inShadow(p, (r) => (r.querySelector("#gc-chip .gc-chip-t") || {}).textContent || "")) === "Step 4: Set the billing rate on the matter.", 20000), "\"✦ Check this step with Dela AI\" opens the chat on step 4");
    await until(async () => !(await inShadow(p, (r) => !!r.querySelector(".gc-wait"))), 30000);
    ok((await line(p, 3)).open === "true", "the line of step 4 is still open under the chat");

    // A phone, guiding chat on
    await openDoc({ width: 390, height: 780 });
    await dela(p).locator(".dp-page .gc-sec-b").first().waitFor({ timeout: 15000 });
    fit = await inShadow(p, (r) => ({ page: document.documentElement.scrollWidth <= window.innerWidth + 1, heads: [...r.querySelectorAll(".dp-page .gc-sec-b")].every((x) => x.getBoundingClientRect().right <= window.innerWidth + 1 && x.getBoundingClientRect().left >= 0) }));
    ok(fit.page && fit.heads, "on a phone \"✦ Ask Dela AI\" fits beside every heading: " + JSON.stringify(fit));
    await center(p, '.dp-sec[data-gc="purpose"]');
    await shot(p, null, "ask-dela-heading-phone");
    await s.ctx.close(); s = null;

    console.log("\nAll " + passed + " checks passed.");
  } finally {
    for (const b of before) await sql("update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; select 1").catch(() => {});
    if (s) await s.ctx.close().catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
