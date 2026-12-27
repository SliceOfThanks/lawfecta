// Browser test of plan section W: "Timing" on the document page is a short list of time rules (editor workspace on).
// A rule says what starts the clock ("After"), how long ("Within": a number and a unit, never a date), what must
// happen ("Do this"), who, whether it is a hard deadline and where it comes from. An older document's Timing sentence
// opens as the first rule. Real widgets, api and database (tests/pw/server.ts).
// Needs tools/dbtest.sh, then tests/pw/server.ts.   node tests/pw/doc-timing-test.js   (BASE picks the server)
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

async function open(browser, uid, query, size) {
  const ctx = await browser.newContext({ viewport: size || { width: 1400, height: 900 } });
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
// Runs a function inside the widget (r is its root)
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const topOf = (page, sel) => inShadow(page, (r, s) => { const e = r.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top * 10) / 10 : null; }, sel);
const near = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 2;
// The "Timing" section as the page shows it
const timing = (page) => inShadow(page, (r) => {
  const sec = [].filter.call(r.querySelectorAll(".dp-page .dp-sec"), (x) => x.querySelector(".dp-h") && x.querySelector(".dp-h").textContent === "Timing")[0];
  if (!sec) return null;
  const val = (c, l) => { const e = [].filter.call(c.querySelectorAll("input,select,[role=textbox]"), (x) => (x.getAttribute("aria-label") || "").indexOf(l) === 0)[0]; return !e ? null : e.matches("[role=textbox]") ? e.innerText.trim() : e.value; };
  return {
    cards: [].map.call(sec.querySelectorAll(".tr-card"), (c) => ({ id: c.getAttribute("data-id"), n: c.querySelector(".tr-n").textContent, kind: val(c, "What starts the clock"), after: val(c, "After,"), step: val(c, "Which step"), amount: val(c, "How many"), unit: val(c, "Unit of time"),
      do: val(c, "Do this"), who: val(c, "Who,"), hard: c.querySelector(".tr-hard input").checked, name: val(c, "Rule or statute"), link: val(c, "Link to the rule"), from: c.querySelector(".tr-from summary").textContent, fromOpen: c.querySelector(".tr-from").open,
      warn: (c.querySelector(".tr-warn") || {}).textContent || "", ask: (c.querySelector(".tr-ask") || {}).innerText || "", prop: (c.querySelector(".tr-prop") || {}).innerText || "",
      steps: [].map.call(c.querySelectorAll('select[aria-label^="Which step"] option'), (o) => o.textContent), menu: [].map.call(c.querySelectorAll(".tr-menu .menu-item"), (b) => b.textContent + (b.disabled ? " (off)" : "")) })),
    dates: sec.querySelectorAll('input[type="date"], input[type="datetime-local"], input[type="month"]').length, labels: [].map.call(sec.querySelectorAll("[aria-label]"), (x) => x.getAttribute("aria-label")),
    add: (sec.querySelector("#tr-add") || {}).textContent || "", none: sec.querySelector("#tr-nodl") ? sec.querySelector("#tr-nodl").checked : null, noneWords: (sec.querySelector(".tr-nodl") || {}).innerText || "",
    again: sec.querySelector("#tr-recheck") ? { value: sec.querySelector("#tr-recheck").value, options: [].map.call(sec.querySelectorAll("#tr-recheck option"), (o) => o.textContent), label: sec.querySelector(".tr-again .tr-l").textContent, say: sec.querySelector("#tr-again-say").textContent } : null,
    read: [].map.call(sec.querySelectorAll(".tr-item"), (x) => ({ s: x.querySelector(".tr-s").innerText.replace(/\s+/g, " ").trim(), bold: [].map.call(x.querySelectorAll(".tr-s > b"), (b) => b.textContent), marks: [].map.call(x.querySelectorAll(".tr-marks > *"), (m) => m.textContent), href: (x.querySelector("a.tr-src") || {}).href || "" })),
    boxes: sec.querySelectorAll("input,select,textarea,[contenteditable]").length, text: sec.innerText,
  };
});
const rows = (page) => inShadow(page, (r) => [].map.call(r.querySelectorAll("#ew-askbody #quality-check .qc-row"), (x) => x.getAttribute("data-check")));

const ATT = 4480;
const STEP = (text, extra = {}) => ({ text, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said", ...extra });
const BASE_DOC = {
  schema: 2, type: "sop", lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Answer every petition on time.", scope: "Every family law matter where the firm's client is served.", trigger: "The client is served with a petition.",
  before_you_start: ["Access to Clio", "The response template"],
  steps: [STEP("Record the date of service in Clio."), STEP("Draft the response from the template."), STEP("Review and sign the response.", { attorney_decides: true, role: "Attorney", raci: { Attorney: "R,A" } }), STEP("File the response with the court.")],
  decisions: [{ if: "The date of service is unclear", then: "Stop and ask the attorney", attorney_decides: true, escalate_to: "Attorney" }],
  quality_check: ["The filed response is in the matter folder"], quality_reviewer_role: "Attorney", done_when: "The court's stamped copy is saved to the matter.", saved_in: "The matter folder", related_links: [],
};
// A document as it was saved before time rules: one sentence, a rule name, a link and a "verify by" date
const OLD = { ...BASE_DOC, title: "Respond to a petition, timing", timing: "Send the closing letter the same day the final invoice is paid.", timing_rule: { name: "Firm policy 4", link: "https://example.org/policy", verify_by: "2027-01-31" } };
const EMPTY = { ...BASE_DOC, title: "Close a matter, no timing", timing: "" };
const PROPOSED = { ...BASE_DOC, title: "Open a matter, suggested timing", time_rules: [{ id: "tp1", after: { kind: "trigger", text: "", step: "" }, amount: 2, unit: "business_days", do: "Send the engagement letter.", who: "Paralegal", hard: false, source: { name: "", link: "" }, basis: "proposed" }] };

(async () => {
  const browser = await chromium.launch();
  let s, p;
  const keys = "('document_standard', 'playbook_library', 'document_editor_v2', 'editor_workspace', 'approved_view')";
  const before = await sql("select key, state from feature_switches where key in " + keys);
  try {
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Tina Timing', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    // New documents on every run, so the test can run twice on one database
    const run = Date.now();
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    const make = async (doc, n) => {
      const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id, area_key, area_method)
        values ('${ids.org}', '${doc.title}', 'draft', 1, 100, 'timing${n}${run}', '${ids.att}', 'sop', 'INT', 'INT-${(run + n) % 9000 + 500}', 'client_intake', 'manual') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '${JSON.stringify(doc).replace(/'/g, "''")}', '${ids.att}'); select 1`);
      return pb;
    };
    const working = async (pb) => ((await sql(`select body from playbook_working where playbook_id = '${pb}'`))[0] || {}).body || null;
    // Waits until what is kept on the server says what the test expects
    const kept = async (pb, test, what) => {
      let b = null;
      for (let i = 0; i < 50; i++) { b = await working(pb); if (b && test(b)) return b; await p.waitForTimeout(200); }
      throw new Error("FAILED: not kept: " + what + ". Kept: " + JSON.stringify(b && { time_rules: b.time_rules, no_deadlines: b.no_deadlines, timing: b.timing, months: b.time_rules_recheck_months }));
    };
    const go = async (pb, size) => { if (s) await s.ctx.close(); s = await open(browser, ATT, `&tab=library&pb=${pb}`, size); p = s.page; await dela(p).locator(".dp-page").waitFor({ timeout: 20000 }); await p.waitForTimeout(800); };
    const label = (l) => dela(p).getByLabel(l, { exact: true });
    const menu = async (n, item) => { await dela(p).locator('summary[aria-label="More for time rule ' + n + '"]').click(); await dela(p).locator(".tr-card").nth(n - 1).getByRole("button", { name: item, exact: true }).click(); await p.waitForTimeout(150); };
    const checklist = async () => { await dela(p).locator("#ew-tab-checklist").click(); await p.waitForTimeout(300); return rows(p); };
    const approve = async (pb) => {
      await dela(p).locator("#ew-tab-checklist").click();
      await dela(p).locator("#qc-approve").click();
      for (let i = 0; i < 60 && (await sql("select status from playbooks where id = '" + pb + "'"))[0].status !== "approved"; i++) await p.waitForTimeout(300);
      ok((await sql("select status from playbooks where id = '" + pb + "'"))[0].status === "approved", "the document is approved from the \"Checklist\" tab");
    };
    const shots = async (name) => {
      await inShadow(p, (r) => { [].filter.call(r.querySelectorAll(".dp-page .dp-h"), (x) => x.textContent === "Timing")[0].scrollIntoView({ block: "start" }); window.scrollBy(0, -90); });
      await p.waitForTimeout(200);
      await p.screenshot({ path: path.join(SHOTS, name + "-light.png") });
      await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(SHOTS, name + "-dark.png") });
      await p.emulateMedia({ colorScheme: "light" }); await p.waitForTimeout(200);
    };

    // ---------- An older document: its sentence is the first rule, its rule name and link are where it comes from ----------
    const old = await make(OLD, 1);
    await go(old);
    let t = await timing(p);
    ok(t && t.cards.length === 1 && t.cards[0].n === "Time rule 1" && t.cards[0].do === OLD.timing && t.cards[0].kind === "text" && t.cards[0].after === "" && t.cards[0].unit === "" && !t.cards[0].hard, "an older document opens with its Timing sentence as the first rule's \"Do this\": " + JSON.stringify(t && t.cards[0]));
    ok(t.cards[0].name === "Firm policy 4" && t.cards[0].link === "https://example.org/policy" && t.cards[0].from === "Where this comes from: Firm policy 4" && !t.cards[0].fromOpen, "its rule name and link are under \"Where this comes from\", folded: " + t.cards[0].from);
    ok(t.dates === 0 && !t.text.includes("Verify by") && !t.text.includes("2027") && !t.labels.includes("Verify by") && !t.labels.includes("Timing"), "the section has no date box, no \"Verify by\" and no free Timing box");
    ok(t.add === "+ Add a time rule" && t.none === null && t.cards[0].menu.join("|") === "Move up (off)|Move down (off)|Delete time rule", "under the list is \"+ Add a time rule\"; the card's menu has \"Move up\", \"Move down\" and \"Delete time rule\": " + t.cards[0].menu.join("|"));
    ok(await working(old) === null, "opening the older document changes nothing by itself");

    // ---------- "Check this rule again every": the server's choices, saved with the document ----------
    const raw = (await sql("select value from settings where key = 'documents.time_rules.recheck_months'"))[0].value, choices = typeof raw === "string" ? JSON.parse(raw) : raw;
    ok(t.again && t.again.label === "Check this rule again every" && t.again.options.join("|") === choices.map((m) => m + " months").concat(["No reminder"]).join("|") && t.again.value === "", "\"Check this rule again every\" lists the choices from the settings and \"No reminder\": " + JSON.stringify(t.again));
    ok(t.again.say === "Saved with the document. The reminder itself comes in a later update.", "one line says the reminder is not sent yet: " + t.again.say);
    await dela(p).locator("#tr-recheck").selectOption(String(choices[choices.length - 1]));
    let b = await kept(old, (x) => x.time_rules_recheck_months === choices[choices.length - 1], "the recheck choice");
    ok(b.time_rules.length === 1 && b.time_rules[0].do === OLD.timing && b.time_rules[0].source.name === "Firm policy 4" && b.timing === OLD.timing && b.timing_rule.verify_by === "2027-01-31", "the choice is kept, and nothing of the older document is lost (the verify-by date stays stored): " + JSON.stringify(b.timing_rule));

    // ---------- A hard deadline: after the respondent is served, within 30 days, the response is due ----------
    await dela(p).locator("#tr-add").click();
    t = await timing(p);
    ok(t.cards.length === 2 && t.cards[1].n === "Time rule 2" && /^[A-Za-z0-9_-]{1,40}$/.test(t.cards[1].id) && t.cards[1].id !== t.cards[0].id && await inShadow(p, (r) => r.activeElement && r.activeElement.getAttribute("aria-label")) === "After, time rule 2", "\"+ Add a time rule\" adds card 2 with its own id and puts the cursor in \"After\": " + t.cards[1].id);
    await label("After, time rule 2").fill("the respondent is served");
    await label("Unit of time, time rule 2").selectOption("days");
    ok(await dela(p).locator(".tr-card").nth(1).locator(".tr-need").isVisible(), "a unit with no number asks for the number");
    await label("How many, time rule 2").fill("30");
    await dela(p).getByRole("textbox", { name: "Do this, time rule 2", exact: true }).fill("the response is due. Calendar the deadline and a reminder 7 days before.");
    await label("Who, time rule 2").selectOption("Paralegal");
    await label("Hard deadline, time rule 2").check();
    b = await kept(old, (x) => x.time_rules.length === 2 && x.time_rules[1].hard === true && x.time_rules[1].amount === 30 && x.time_rules[1].who === "Paralegal", "the hard deadline");
    const r2 = b.time_rules[1];
    ok(r2.after.kind === "text" && r2.after.text === "the respondent is served" && r2.amount === 30 && r2.unit === "days" && r2.do === "the response is due. Calendar the deadline and a reminder 7 days before." && r2.hard === true && r2.who === "Paralegal" && r2.id === t.cards[1].id,
      "the rule is kept as data: after, amount, unit, do, hard, who and the id made in the browser: " + JSON.stringify(r2));
    ok(b.timing === OLD.timing + "\nAfter the respondent is served, within 30 days: the response is due. Calendar the deadline and a reminder 7 days before. (Hard deadline, Paralegal)", "the older Timing text is written from the rules: " + JSON.stringify(b.timing));
    t = await timing(p);
    ok(t.cards[1].fromOpen && t.cards[1].warn === "Rules change. Check this against the current rule before relying on it." && t.cards[0].warn === "" && t.dates === 0, "a hard deadline opens \"Where this comes from\" with the line that rules change; still no date box");
    // The checklist: a hard deadline with no source is a suggestion, and it clears once the source is named
    let ck = await checklist();
    ok(ck.includes("hard_sources") && !ck.includes("time_rules"), "the checklist suggests naming where the hard deadline comes from: " + ck.join("|"));
    await dela(p).locator('.qc-row[data-check="hard_sources"]').getByRole("button", { name: /^Go to it/ }).click();
    await p.waitForTimeout(300);
    ok(await inShadow(p, (r) => r.activeElement && r.activeElement.querySelector && !!r.activeElement.querySelector("#tr-list")), "\"Go to it\" on that row goes to \"Timing\"");
    await label("Rule or statute, time rule 2").fill("Cal. Fam. Code 2020");
    await label("Link to the rule, time rule 2").fill("https://example.org/code");
    b = await kept(old, (x) => x.time_rules[1] && x.time_rules[1].source.link === "https://example.org/code", "the source");
    ok(b.time_rules[1].source.name === "Cal. Fam. Code 2020", "the rule's name and link are kept");
    for (let i = 0; i < 30 && (await rows(p)).includes("hard_sources"); i++) await p.waitForTimeout(200);
    ok(!(await rows(p)).includes("hard_sources"), "the suggestion is gone once the hard deadline says where it comes from");

    // ---------- "A step is done": the document's steps, kept by the step's id ----------
    await dela(p).locator("#tr-add").click();
    await label("What starts the clock, time rule 3").selectOption("step");
    t = await timing(p);
    const stepIds = (await working(old)).steps.map((x) => x.id);
    ok(t.cards[2].steps.length === 5 && t.cards[2].steps[0] === "Choose a step" && t.cards[2].steps[2] === "Step 2: Draft the response from the template." && t.cards[2].after === null, "\"A step is done\" lists the document's steps by number and first words: " + t.cards[2].steps.join(" | "));
    await label("Which step, time rule 3").selectOption({ index: 2 });
    await label("Unit of time, time rule 3").selectOption("same_day");
    ok(!(await label("How many, time rule 3").isVisible()), "\"the same day\" needs no number");
    await dela(p).getByRole("textbox", { name: "Do this, time rule 3", exact: true }).fill("Send the draft to the attorney.");
    b = await kept(old, (x) => x.time_rules.length === 3 && x.time_rules[2].unit === "same_day" && x.time_rules[2].do === "Send the draft to the attorney.", "the step rule");
    ok(b.time_rules[2].after.kind === "step" && b.time_rules[2].after.step === stepIds[1] && /^[A-Za-z0-9_-]{1,40}$/.test(stepIds[1]) && b.time_rules[2].amount === null, "the rule keeps the step's id, not its number: " + JSON.stringify(b.time_rules[2].after));
    ok(b.timing.endsWith("\nAfter step 2, the same day: Send the draft to the attorney."), "and reads \"After step 2, the same day\"");
    await label("What starts the clock, time rule 3").selectOption("trigger");
    b = await kept(old, (x) => x.time_rules[2] && x.time_rules[2].after.kind === "trigger", "the trigger as the start");
    ok(b.time_rules[2].after.step === "" && b.timing.endsWith("\nAfter the trigger, the same day: Send the draft to the attorney."), "\"The trigger\" is kept as the start");
    await label("What starts the clock, time rule 3").selectOption("step");
    await label("Which step, time rule 3").selectOption({ index: 2 });
    await kept(old, (x) => x.time_rules[2] && x.time_rules[2].after.step === stepIds[1], "the step again");
    await shots("timing-edit");

    // ---------- "Move down" and "Move up" keep the page still ----------
    const sel2 = '.tr-card[data-id="' + r2.id + '"]';
    await inShadow(p, (r, q) => { r.querySelector(q).scrollIntoView({ block: "center" }); }, sel2);
    await inShadow(p, (r) => { r.querySelector(".dp-page").setAttribute("data-same", "1"); });
    let y0 = await topOf(p, sel2);
    await menu(2, "Move down");
    t = await timing(p);
    ok(t.cards[2].id === r2.id && t.cards[2].n === "Time rule 3" && near(await topOf(p, sel2), y0) && await inShadow(p, (r) => r.querySelector(".dp-page").getAttribute("data-same") === "1"), "\"Move down\" makes rule 2 rule 3, and it sits where it was on the screen (" + y0 + " then " + await topOf(p, sel2) + "); the page is not drawn again");
    ok(await inShadow(p, (r) => r.activeElement && r.activeElement.getAttribute("aria-label")) === "More for time rule 3", "the keyboard stays on the rule's menu");
    await kept(old, (x) => x.time_rules[2] && x.time_rules[2].id === r2.id, "the new order");
    y0 = await topOf(p, sel2);
    await menu(3, "Move up");
    t = await timing(p);
    ok(t.cards[1].id === r2.id && near(await topOf(p, sel2), y0) && t.cards[1].do.startsWith("the response is due."), "\"Move up\" puts it back, still in place (" + y0 + " then " + await topOf(p, sel2) + ")");
    await kept(old, (x) => x.time_rules[1] && x.time_rules[1].id === r2.id, "the order back");

    // ---------- "Delete time rule" asks first ----------
    await dela(p).locator("#tr-add").click();
    await dela(p).getByRole("textbox", { name: "Do this, time rule 4", exact: true }).fill("A rule to delete.");
    await kept(old, (x) => x.time_rules.length === 4, "the fourth rule");
    await menu(4, "Delete time rule");
    t = await timing(p);
    ok(t.cards.length === 4 && t.cards[3].ask.includes("Delete time rule 4?") && t.cards[3].ask.includes("Keep it") && t.cards[3].ask.includes("Delete"), "\"Delete time rule\" asks first and deletes nothing yet: " + t.cards[3].ask.replace(/\s+/g, " "));
    await dela(p).locator(".tr-card").nth(3).getByRole("button", { name: "Keep it", exact: true }).click();
    t = await timing(p);
    ok(t.cards.length === 4 && t.cards[3].ask === "" && (await working(old)).time_rules.length === 4, "\"Keep it\" keeps the rule");
    await menu(4, "Delete time rule");
    await dela(p).locator(".tr-card").nth(3).getByRole("button", { name: "Yes, delete time rule 4", exact: true }).click();
    b = await kept(old, (x) => x.time_rules.length === 3, "the delete");
    t = await timing(p);
    ok(t.cards.length === 3 && !b.timing.includes("A rule to delete."), "\"Delete\" removes it, on the page and in what is kept");

    // ---------- Reading: each rule is one sentence with its marks, and a step shows its rule ----------
    await approve(old);
    await go(old);
    t = await timing(p);
    ok(t.read.length === 3 && t.cards.length === 0 && t.boxes === 0 && t.dates === 0, "the approved page shows three rules to read and no boxes");
    ok(t.read[0].s === OLD.timing && t.read[0].marks.join("|") === "Firm policy 4 (link)" && t.read[0].href === "https://example.org/policy", "the older sentence reads as it always did, with where it comes from: " + JSON.stringify(t.read[0]));
    ok(t.read[1].s === "After the respondent is served, within 30 days: the response is due. Calendar the deadline and a reminder 7 days before." && t.read[1].bold.join("|") === "After|within 30 days", "a rule reads as one sentence: " + t.read[1].s);
    ok(t.read[1].marks.join(" · ") === "Hard deadline · Paralegal · Cal. Fam. Code 2020 (link)" && t.read[1].href === "https://example.org/code", "then its small marks: " + t.read[1].marks.join(" · "));
    ok(t.read[2].s === "After step 2, the same day: Send the draft to the attorney." && !t.text.includes("Verify by") && !t.text.includes("2027"), "a rule that counts from a step names the step: " + t.read[2].s);
    const chips = await inShadow(p, (r) => [].map.call(r.querySelectorAll(".dp-page .dp-step"), (x) => [].map.call(x.querySelectorAll(".tr-chip"), (c) => c.textContent).join("|")));
    ok(chips.join(",") === ",The same day as this step,,", "the step that starts a rule's clock shows it beside the step: " + JSON.stringify(chips));
    const savedV = (await sql(`select v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = '${old}'`))[0].body;
    ok(savedV.time_rules.length === 3 && savedV.time_rules[1].hard === true && savedV.time_rules_recheck_months === choices[choices.length - 1] && savedV.timing_rule.verify_by === "2027-01-31", "the approved version holds the rules, the recheck choice and the stored verify-by date");
    await shots("timing-read");

    // ---------- A document with no timing: the checklist suggests a rule, and "No deadlines apply" answers it ----------
    const none = await make(EMPTY, 2);
    await go(none);
    t = await timing(p);
    ok(t.cards.length === 0 && t.none === false && t.noneWords.trim() === "No deadlines apply to this document" && t.again === null && t.text.includes("No time rules yet."), "a document with no rules offers \"No deadlines apply to this document\": " + JSON.stringify(t.text));
    ck = await checklist();
    ok(ck.includes("time_rules") && !ck.includes("hard_sources"), "the checklist suggests a time rule, or saying that no deadlines apply: " + ck.join("|"));
    await dela(p).locator("#tr-nodl").check();
    b = await kept(none, (x) => x.no_deadlines === true, "no deadlines");
    ok(b.time_rules.length === 0 && b.timing === "No deadlines apply.", "\"No deadlines apply\" is kept: " + JSON.stringify([b.no_deadlines, b.timing]));
    for (let i = 0; i < 30 && (await rows(p)).includes("time_rules"); i++) await p.waitForTimeout(200);
    ok(!(await rows(p)).includes("time_rules"), "and the suggestion is gone");
    await go(none);
    t = await timing(p);
    ok(t.none === true && t.cards.length === 0, "it reads back ticked when the document is opened again");
    await approve(none);
    await go(none);
    t = await timing(p);
    ok(t.text.includes("No deadlines apply.") && t.boxes === 0 && t.read.length === 0, "the approved page says \"No deadlines apply.\"");

    // ---------- A rule Dela AI proposed says so until a person confirms it ----------
    const prop = await make(PROPOSED, 3);
    await go(prop);
    t = await timing(p);
    ok(t.cards.length === 1 && t.cards[0].prop.replace(/\s+/g, " ").trim() === "Dela AI's suggestion. Confirm it. Confirm" && t.cards[0].kind === "trigger" && t.cards[0].amount === "2" && t.cards[0].unit === "business_days", "a rule Dela AI proposed says \"Dela AI's suggestion. Confirm it.\" with \"Confirm\": " + JSON.stringify(t.cards[0].prop));
    await dela(p).getByRole("button", { name: "Confirm time rule 1", exact: true }).click();
    b = await kept(prop, (x) => x.time_rules[0] && x.time_rules[0].basis === "said", "the confirmation");
    t = await timing(p);
    ok(t.cards[0].prop === "" && b.time_rules[0].id === "tp1" && b.timing === "After the trigger, within 2 business days: Send the engagement letter. (Paralegal)", "\"Confirm\" confirms it and the line goes away; the rule is unchanged: " + b.timing);

    // ---------- Phone width: the cards fit ----------
    await go(old, { width: 393, height: 850 });
    t = await timing(p);
    const fit = await inShadow(p, (r) => { const sec = r.querySelector(".tr-read"), b2 = sec.getBoundingClientRect(); return { l: Math.round(b2.left), r: Math.round(b2.right), w: window.innerWidth }; });
    ok(t.read.length === 3 && fit.l >= 0 && fit.r <= fit.w, "at phone width the rules fit the screen: " + JSON.stringify(fit));
    await shots("timing-read-phone");
    await go(prop, { width: 393, height: 850 });
    const fit2 = await inShadow(p, (r) => { const c = r.querySelector(".tr-card"), b2 = c.getBoundingClientRect(), wide = [].filter.call(c.querySelectorAll("input,select,.dp-t,summary,label"), (x) => x.getBoundingClientRect().right > b2.right + 1 || x.getBoundingClientRect().left < b2.left - 1).length; return { l: Math.round(b2.left), r: Math.round(b2.right), w: window.innerWidth, wide: wide, doc: document.documentElement.scrollWidth }; });
    ok(fit2.l >= 0 && fit2.r <= fit2.w && fit2.wide === 0 && fit2.doc <= fit2.w, "at phone width a card and every box in it fit the screen: " + JSON.stringify(fit2));
    await shots("timing-edit-phone");

    console.log(passed + " browser checks passed");
  } finally {
    for (const x of before) await sql("update feature_switches set state = '" + x.state + "' where key = '" + x.key + "'; select 1");
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
