// Browser test of step 134 release 2, the KPIs typed once (switch sop_two_types): on the "Delegate" tab of "Ask Dela AI",
// under "Other ways to hand this off", the delegation of an SOP's steps opens with "3. Metrics and KPIs". With nothing
// saved there yet, "Quality checklist, one per line" starts from the SOP's "KPIs" box (one line per KPI, "name: target")
// and "What done means" starts from the SOP's "Done when", with the note "Started from this SOP's ... Change anything,
// then save. Nothing is saved yet." (#dg-from-kpis). Opening the tab saves nothing. What the attorney saved there before
// is shown as it was saved, with no note. Once the SOP for the delegated steps is approved the boxes are locked: no fill
// and no note. With the switch off the boxes are the ones from before.
//
// How each case is prepared (the same database functions the api calls, no stand-in for the api):
//   the review of the approved version   dela_automate_save      (what "Find what to automate or delegate" stores)
//   the delegation                       dela_delegation_start   (what "Delegate these steps" stores; kpis is '{}')
//   saved KPIs (case 2)                  dela_delegation_save    (what "Save the KPIs" stores, in delegations.kpis)
//   the approved SOP for the steps (3)   a playbooks row with status 'approved', tied with dela_delegation_save (sop_id).
//                                        The app makes it with "Draft the SOP for these steps" and "Approve the SOP";
//                                        here the row is inserted, as tests/pw/automate-test.js inserts its documents.
// The panel with these boxes opens only on the page of the document ("Open the delegation"); with the Ask Dela AI
// workspace on (dela_workspace_v2 and ask_dela_workspace) that button goes to the workspace's hand-off page instead, so
// this test turns those two switches off.
// Real widgets, api and database. Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/sop-two-delegate-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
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
const ATT = 5780;
const WIDE = { viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 };

async function open(browser, uid, query, wait) {
  const ctx = await browser.newContext(WIDE);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${query || ""}`);
  await page.locator(".dela-host").locator(wait || ".dp-page, .doc-grid").first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(700);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
async function until(fn, ms) { const end = Date.now() + (ms || 10000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 250)); } return false; }
// "3. Metrics and KPIs" of the open delegation, as the page shows it (null until the delegation is drawn)
const seen = (page) => inShadow(page, (r) => {
  const pnl = r.querySelector("#dg-others #delegate-panel"); if (!pnl) return null;
  const chk = pnl.querySelector("textarea[aria-label='Quality checklist, one per line']"), done = pnl.querySelector("textarea[aria-label='What done means']"); if (!chk || !done) return null;
  const note = pnl.querySelector("#dg-from-kpis"), sec = [].slice.call(pnl.querySelectorAll(".soft")).filter((x) => x.contains(chk))[0];
  return { head: (pnl.querySelector("h2") || {}).textContent || "", sec: sec ? (sec.querySelector("h3") || {}).textContent || "" : "", chk: chk.value, done: done.value,
    note: note ? note.textContent : null, noteRole: note ? note.getAttribute("role") : null, noteShown: !!note && note.getClientRects().length > 0, noteInSec: !!note && !!sec && sec.contains(note),
    noteFirst: !!note && !!sec && !!(note.compareDocumentPosition(chk) & Node.DOCUMENT_POSITION_FOLLOWING), notes: r.querySelectorAll("#dg-from-kpis").length,
    off: [chk.disabled, done.disabled, (pnl.querySelector("input[aria-label='Turnaround (business days)']") || {}).disabled, (pnl.querySelector("input[aria-label='Accuracy target (%)']") || {}).disabled],
    days: (pnl.querySelector("input[aria-label='Turnaround (business days)']") || {}).value, acc: (pnl.querySelector("input[aria-label='Accuracy target (%)']") || {}).value,
    save: [].slice.call(pnl.querySelectorAll("button")).some((b) => b.textContent === "Save the KPIs"), tab: (r.querySelector("#ew-tab-delegate") || { getAttribute: () => null }).getAttribute("aria-selected") };
});

const STEP = (text, role, stage) => ({ text, role: role || "Paralegal", stage: stage || "", raci: { [role || "Paralegal"]: "R" } });
// The SOP's "KPIs" box: two with a target, one with a name only
const KPIS = [{ name: "Days to first call", target: "1 business day" }, { name: "Invoices explained", target: "90%" }, { name: "Rework" }];
const KPI_LINES = "Days to first call: 1 business day\nInvoices explained: 90%\nRework";
const DONE_WHEN = "The outcome is recorded in Clio.";
const SOP = (title, more) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Handle a fee question the same way every time.", scope: "Every invoice question.", trigger: "A client questions an invoice.", before_you_start: ["Access to Clio"],
  steps: [STEP("Call the client within one business day."), STEP("Walk through the invoice."), STEP("Record the outcome in Clio.")],
  decisions: [{ if: "the client asks for a discount", then: "Tell the Attorney.", attorney_decides: true, escalate_to: "Attorney" }], done_when: DONE_WHEN, kpis: KPIS, ...(more || {}) });
// What Dela AI's review of the approved version stores: one group of steps to hand to a freelancer
const RECS = [{ id: "r1", kind: "delegate", title: "Call and walk through the invoice", steps: [1, 2], why: "Repeatable, with a clear result.", share: 0.5, skills: ["Billing"] }];
// What the attorney saved in "3. Metrics and KPIs" before (case 2)
const SAVED = { turnaround_days: 3, accuracy_pct: 98, checklist: ["Every call is logged in Clio", "The invoice is attached to the note"], done: "The client confirmed by email." };

(async () => {
  const browser = await chromium.launch();
  const on = "('playbook_library', 'ai_generation', 'document_standard', 'document_editor_v2', 'editor_workspace', 'document_images', 'swimlane_editor', 'client_details_allowed', 'sop_one_document', 'sop_two_types', 'dela_conversation', 'new_layout', 'ai_helpers', 'file_uploads', 'handoff_kit', 'flex_gigs', 'automate_delegate')";
  // Off: the Ask Dela AI workspace (its "Open the delegation" leaves the document page), and the other cards of "Other ways to hand this off"
  const off = "('dela_workspace_v2', 'ask_dela_workspace', 'talent_search', 'team_assignments', 'tech_catalog')";
  const was = await sql("select key, state from feature_switches where key in " + on + " or key in " + off);
  let s;
  try {
    await sql("update feature_switches set state = 'everyone' where key in " + on + "; update feature_switches set state = 'off' where key in " + off + "; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Dana Delegate', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const me = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${me.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    const run = Date.now();
    let made = 0;
    // An approved document (the Delegate tab and "Automate or delegate" work on the approved version)
    const make = async (body) => {
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, lifecycle)
        values ('${me.org}', '${body.title}', 'approved', 1, 1, 100, 'sop2dg-${run}-${++made}', '${me.att}', '${body.type}', 'INT') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, '${JSON.stringify(body).replace(/'/g, "''")}', '${me.att}'); select 1`);
      return id;
    };
    // The review of its approved version and the delegation of steps 1 and 2, with nothing saved in it yet
    const hand = async (pb) => {
      const rv = (await sql(`select dela_automate_save('${me.att}', '${pb}', 1, '${JSON.stringify(RECS)}'::jsonb, '{"frequency":"weekly","minutes":60}'::jsonb, 'test', null, null) r`))[0].r;
      if (!rv || !rv.ok || !rv.id) throw new Error("the review could not be prepared: " + JSON.stringify(rv));
      const dg = (await sql(`select dela_delegation_start('${me.att}', '${rv.id}', 'r1', 'delegate', '${RECS[0].title}', '{1,2}'::int[], '') r`))[0].r;
      if (!dg || !dg.ok || !dg.id) throw new Error("the delegation could not be prepared: " + JSON.stringify(dg));
      return dg.id;
    };
    const keep = async (dg, p) => { const r = (await sql(`select dela_delegation_save('${me.att}', '${dg}', '${JSON.stringify(p).replace(/'/g, "''")}'::jsonb) r`))[0].r; if (!r || !r.ok) throw new Error("the delegation could not be saved: " + JSON.stringify(r)); };
    const row = async (dg) => (await sql(`select kpis::text kpis, stage, status, steps::text steps, sop_id, gig_id, updated_at::text at from delegations where id = '${dg}'`))[0];
    // Everything opening the tab could write to, for one document
    const marks = async (pb) => (await sql(`select (select count(*)::int from delegations where playbook_id = '${pb}') delegations, (select count(*)::int from automate_reviews where playbook_id = '${pb}') reviews,
      (select count(*)::int from playbook_versions where playbook_id = '${pb}') versions, (select current_version from playbooks where id = '${pb}') version, (select status from playbooks where id = '${pb}') status,
      (select count(*)::int from playbooks where org_id = '${me.org}') documents`))[0];

    const A = await make(SOP("Answering a fee question")), B = await make(SOP("Explaining a late fee")), C = await make(SOP("Sending a fee reminder"));
    const dgA = await hand(A), dgB = await hand(B), dgC = await hand(C);
    await keep(dgB, { kpis: SAVED, stage: 4 });
    // Case 3: the SOP for just the delegated steps exists and is approved, which locks "3. Metrics and KPIs". Nothing was saved in it.
    const child = await make(SOP("Call and walk through the invoice (delegated)", { steps: [STEP("Call the client within one business day.", "Outsourced freelancer"), STEP("Walk through the invoice.", "Outsourced freelancer")], kpis: [] }));
    await keep(dgC, { sop_id: child, stage: 4 });
    ok((await row(dgA)).kpis === "{}" && (await row(dgC)).kpis === "{}" && JSON.parse((await row(dgB)).kpis).done === SAVED.done, "prepared: two delegations with nothing saved in \"Metrics and KPIs\", and one with saved KPIs");

    const url = (id) => "&tab=library&pb=" + id;
    let p, sent;
    // The document, the "Delegate" tab of Ask Dela AI, "Other ways to hand this off", "Open the delegation"
    const panel = async (id) => {
      s = await open(browser, ATT, url(id)); p = s.page;
      sent = [];
      p.on("request", (q) => { if (q.method() !== "GET" && q.url().includes("/automate")) sent.push(q.method() + " " + new URL(q.url()).pathname); });
      await dela(p).locator("#ew-tab-delegate").click();
      await dela(p).locator("#ew-askbody #ew-delegate").waitFor({ timeout: 10000 });
      await p.waitForFunction(() => { const q = document.querySelector(".dela-host").shadowRoot.querySelector("#ew-delegate"); return q && !q.innerText.includes("Loading..."); }, null, { timeout: 15000 });
      await dela(p).locator("#dg-others-h").click();
      await dela(p).locator("#dg-others #automate-card").getByRole("button", { name: "Open the delegation", exact: true }).first().waitFor({ timeout: 15000 });
      await dela(p).locator("#dg-others #automate-card").getByRole("button", { name: "Open the delegation", exact: true }).first().click();
      let st = null;
      if (!(await until(async () => { st = await seen(p); return !!st; }, 15000))) throw new Error("FAILED: the delegation did not open under \"Other ways to hand this off\"");
      await p.waitForTimeout(400);
      return await seen(p);
    };

    // ---------- 1. KPIs on the SOP, nothing saved in Delegate: the boxes start from the SOP, and nothing is written ----------
    const rowA = await row(dgA), marksA = await marks(A);
    let st = await panel(A);
    ok(st.tab === "true" && st.head === "Delegate: " + RECS[0].title && st.sec === "3. Metrics and KPIs", "the delegation opens on the \"Delegate\" tab of Ask Dela AI, with \"3. Metrics and KPIs\": " + st.head);
    ok(st.chk === KPI_LINES, "with nothing saved, \"Quality checklist, one per line\" starts from the SOP's \"KPIs\" box, one line per KPI as \"name: target\": " + JSON.stringify(st.chk));
    ok(st.done === DONE_WHEN, "and \"What done means\" starts from the SOP's \"Done when\": " + JSON.stringify(st.done));
    ok(st.note === "Started from the \"KPIs\" box and \"Done when\" of this SOP. Change anything, then save. Nothing is saved yet." && st.noteRole === "note" && st.noteShown && st.notes === 1, "the note says where the words came from and that nothing is saved yet: " + st.note);
    ok(st.noteInSec && st.noteFirst && st.save && st.off.every((x) => !x), "the note sits in \"3. Metrics and KPIs\" above the boxes, which can be changed, with \"Save the KPIs\" under them");
    await dela(p).locator("#dg-others").scrollIntoViewIfNeeded();
    await dela(p).locator("#dg-from-kpis").scrollIntoViewIfNeeded().catch(() => null);
    await p.screenshot({ path: path.join(SHOTS, "sop-two-delegate-from-kpis.png") });
    await p.waitForTimeout(1200);
    const rowA2 = await row(dgA), marksA2 = await marks(A);
    ok(JSON.stringify(rowA2) === JSON.stringify(rowA) && rowA2.kpis === "{}", "opening the tab saved nothing in the delegation: " + JSON.stringify(rowA2));
    ok(JSON.stringify(marksA2) === JSON.stringify(marksA), "and made no version, no SOP for the steps, no review and no second delegation: " + JSON.stringify(marksA2));
    ok(sent.length === 0, "the page sent nothing to save while the tab was opened: " + JSON.stringify(sent));
    await s.ctx.close(); s = null;

    // ---------- 2. The attorney saved a checklist and "What done means" before: shown as saved, and no note ----------
    const rowB = await row(dgB);
    st = await panel(B);
    ok(st.chk === SAVED.checklist.join("\n") && st.done === SAVED.done, "what was saved in \"Metrics and KPIs\" is shown as it was saved, not the SOP's KPIs: " + JSON.stringify([st.chk, st.done]));
    ok(st.days === String(SAVED.turnaround_days) && st.acc === String(SAVED.accuracy_pct), "with the saved turnaround and accuracy: " + st.days + " and " + st.acc);
    ok(st.note === null && st.notes === 0, "and there is no \"Started from this SOP's ...\" note");
    ok(st.save && st.off.every((x) => !x), "the boxes can still be changed and saved");
    ok(JSON.stringify(await row(dgB)) === JSON.stringify(rowB) && sent.length === 0, "opening it changed nothing that was saved");
    await s.ctx.close(); s = null;

    // ---------- 3. The SOP for the delegated steps is approved: the boxes are locked, nothing is filled in, no note ----------
    const rowC = await row(dgC);
    st = await panel(C);
    ok(st.off.every((x) => x === true) && !st.save, "once the SOP for the steps is approved, the four boxes are locked and \"Save the KPIs\" is gone: " + JSON.stringify(st.off));
    ok(st.note === null && st.notes === 0, "a locked \"Metrics and KPIs\" has no \"Started from this SOP's ...\" note");
    ok(st.chk !== KPI_LINES && !st.chk.includes("Days to first call") && st.done !== DONE_WHEN, "and its boxes are not filled from the SOP's \"KPIs\" box or \"Done when\": " + JSON.stringify([st.chk, st.done]));
    ok(JSON.stringify(await row(dgC)) === JSON.stringify(rowC) && sent.length === 0, "opening it changed nothing");
    await p.screenshot({ path: path.join(SHOTS, "sop-two-delegate-locked.png") });
    await s.ctx.close(); s = null;

    // ---------- Switch off: the boxes from before, and no note ----------
    await sql("update feature_switches set state = 'off' where key = 'sop_two_types'; select 1");
    st = await panel(A);
    ok(st.note === null && st.notes === 0 && st.chk !== KPI_LINES && st.done !== DONE_WHEN, "switch off: nothing starts from the SOP and there is no note: " + JSON.stringify([st.chk, st.done]));
    ok((await row(dgA)).kpis === "{}", "switch off: still nothing saved");
    await s.ctx.close(); s = null;
  } finally {
    if (s) await s.ctx.close().catch(() => null);
    for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    await browser.close();
  }
  console.log(passed + " checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
