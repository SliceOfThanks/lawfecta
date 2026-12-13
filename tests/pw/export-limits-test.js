// Browser test of step 105, monthly document export limits: a Plus attorney (15 a month) downloads a document, downloads
// it again in another format (free), and at the limit a second document opens "Limit reached" with the count, the reset
// date, "Upgrade to Pro" and "Not now"; Subscription, "Usage & Limits" shows "Document exports per month".
// Step 123 (Stacey 2026-12-12): Free has 0 exports a month, so the counted flow runs on Plus (it ran on Free with 3).
//   node tests/pw/export-limits-test.js   (with tests/pw/server.ts running)
// "Approved version" page (version, approval date and approver, the document as exported, no Save button); "Edit a new draft"
// opens the form; after a save the approved version stays in use, the draft page links back to it and exports the draft
// marked DRAFT; with the switch off the document opens as before.
//   node tests/pw/approved-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, widget, uid, query) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  // Step 43: the folded sections of "Agreement and work" are open, as with "Open all sections" (the folded page has its own checks in engagements-test.js)
  await ctx.addInitScript((all) => { try { if (all) (localStorage.setItem("dela_eg_all", "1"), localStorage.setItem("dela_pf_all", "1")); else localStorage.removeItem("dela_eg_all"); } catch (e) { /* no storage */ } }, true);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=${query || ""}`);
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
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
const click = (page, name) => dela(page).getByRole("button", { name, exact: true }).first().click();
const label = (page, name) => dela(page).getByLabel(name, { exact: true }).first();
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + ".png") });
const STEP = (text, extra = {}) => ({ text, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, ...extra });
const PARENT = {
  schema: 2, type: "sop", title: "New client intake", lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Bring a new client in the same way every time.", scope: "Every new client.", trigger: "A client signs the engagement letter.", before_you_start: ["Access to Clio"],
  steps: [STEP("Send the intake questionnaire."), STEP("Send a reminder if it is not back in 2 days."), STEP("Log the returned form in the matter."), STEP("Draft the intake summary."),
    STEP("Decide whether the matter needs a second attorney.", { attorney_decides: true, role: "Attorney", raci: { Attorney: "R,A" } }), STEP("Advise the client on next steps.", { attorney_decides: true, role: "Attorney", raci: { Attorney: "R,A" } })],
  quality_check: ["The form is logged"], done_when: "The summary is in the matter.", kpis: [{ name: "Days to intake", measures: "Days", kind: "lagging", source: "Clio", owner_role: "Attorney", baseline: "", target: "2", rhythm: "Monthly" },
    { name: "Forms returned", measures: "Share", kind: "lagging", source: "Clio", owner_role: "Attorney", baseline: "", target: "90%", rhythm: "Monthly" }, { name: "Rework", measures: "Count", kind: "lagging", source: "Clio", owner_role: "Attorney", baseline: "", target: "0", rhythm: "Monthly" }],
};
const ATT = 4430;

(async () => {
  const browser = await chromium.launch();
  let s, p, t, before = null;
  try {
    before = (await sql("select jsonb_object_agg(key, state) sw from feature_switches where key in ('new_layout', 'document_standard', 'playbook_library', 'profiles', 'approved_view')"))[0].sw;
    await sql("update feature_switches set state = 'everyone' where key in ('new_layout', 'document_standard', 'playbook_library', 'profiles', 'approved_view'); update settings set value = 'true' where key = 'exports.own_library_counts'; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Ella Export', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_plus', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    const body = JSON.stringify(PARENT).replace(/'/g, "''");
    const doc = async (title, did) => {
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
        values ('${ids.org}', '${title}', 'approved', 1, 1, 100, 'exl-${did}-' || extract(epoch from clock_timestamp())::text, '${ids.att}', 'sop', 'INT', '${did}') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, '${body}', '${ids.att}');
        insert into document_changes (playbook_id, version, kind, what, person_id) values ('${id}', 1, 'approval', 'Approved', '${ids.att}'); select 1`);
      return id;
    };
    const n = Date.now() % 90 + 10;
    const a = await doc("Export test one", "INT-1" + n), b = await doc("Export test two", "INT-2" + n);
    const used = async () => Number((await sql(`select coalesce(sum(used + reserved), 0) u from quota_usage where person_id = '${ids.att}' and feature_key = 'att.exports' and period_start = dela_period_start('month')`))[0].u);

    // ---------- The first export of a document counts once ----------
    s = await open(browser, "DELA-App", ATT, `&tab=library&pb=${a}`); p = s.page;
    t = await waitFor(p, "Export the approved version:", 15000);
    // Step 105b: the line under the export buttons
    ok(t.includes("15 of 15 document exports left this month. Downloading a document again this month is free."), "before any export: 15 of 15 left");
    let dl = p.waitForEvent("download");
    await click(p, "Markdown");
    ok((await dl).suggestedFilename().endsWith(".md"), "the first document downloads");
    ok(await used() === 1, "it counts 1");
    t = await waitFor(p, "14 of 15 document exports left this month");
    ok(true, "after one export the line says 14 of 15 left, without a reload");
    dl = p.waitForEvent("download");
    await click(p, "Word");
    ok((await dl).suggestedFilename().endsWith(".docx"), "the same document in Word downloads");
    ok(await used() === 1, "the same document again this month uses nothing");
    await p.waitForTimeout(800);
    t = await text(p);
    ok(t.includes("14 of 15 document exports left this month") && !t.includes("13 of 15"), "a re-download leaves the line at 14 of 15");

    // ---------- At the limit: a second document opens "Limit reached" ----------
    await sql(`update quota_usage set used = 15 where person_id = '${ids.att}' and feature_key = 'att.exports' and period_start = dela_period_start('month'); select 1`);
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library&pb=${b}`);
    t = await waitFor(p, "Export the approved version:", 15000);
    ok(t.includes("No document exports left this month. They reset on ") && t.includes("Documents you already exported this month still download."), "at the limit the line says none are left, the reset date and that re-downloads work");
    await click(p, "Markdown");
    t = await waitFor(p, "Limit reached");
    ok(t.includes("You have exported 15 documents this month. Your exports reset on ") && t.includes("You can still download a document you already exported this month, in any format."), "the box says how many, when they reset, and that re-downloads still work");
    ok(t.includes("Upgrade to Pro to export more."), "it names the next plan");
    ok(await dela(p).getByRole("link", { name: "Upgrade to Pro" }).count() === 1 && await dela(p).getByRole("button", { name: "Not now" }).count() === 1, "Upgrade to Pro and Not now");
    await shot(p, "export-limit-reached");
    await click(p, "Not now");
    ok(!(await text(p)).includes("Limit reached"), "Not now closes the box");
    ok(await used() === 15, "the refused export used nothing");

    // ---------- The first document still downloads at the limit ----------
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library&pb=${a}`);
    await waitFor(p, "Export the approved version:", 15000);
    dl = p.waitForEvent("download");
    await click(p, "Step checklist");
    ok((await dl).suggestedFilename().endsWith(".csv"), "a document already exported this month downloads at the limit");

    // ---------- Subscription: Usage & Limits ----------
    await s.ctx.close();
    s = await open(browser, "DELA-App", ATT, "&tab=subscription"); p = s.page;
    await waitFor(p, "Usage & Limits", 15000);
    await dela(p).getByRole("tab", { name: /Usage/ }).first().click();
    t = await waitFor(p, "Document exports per month");
    ok(t.includes("15 of 15 this month"), "the Usage tab shows 15 of 15 this month");
    await shot(p, "export-limit-usage");

    // ---------- Step 123 (Stacey 2026-12-12): Attorney Free has no exports ----------
    // The same attorney moved to Free: the line and the box say exports are not in the plan, the Upgrade button opens
    // the plans inside Dela AI in a new tab, and the document exported earlier this month still downloads.
    await sql(`update side_profiles set plan_code = 'att_free' where person_id = '${ids.att}' and side = 'attorney'; select 1`);
    await s.ctx.close();
    s = await open(browser, "DELA-App", ATT, `&tab=library&pb=${b}`); p = s.page;
    t = await waitFor(p, "Export the approved version:", 15000);
    ok(t.includes("Document exports are not included in your plan. Upgrade to export a document.") && !t.includes("of 0"), "Free: the line under the export buttons says exports are not in the plan");
    await click(p, "Markdown");
    t = await waitFor(p, "Limit reached");
    ok(t.includes("Document exports are not included in your plan. Upgrade to Plus to export documents.") && !t.includes("You have exported 0"), "Free: the box says exports are not in the plan and names the next plan");
    const upFree = dela(p).getByRole("link", { name: "Upgrade to Plus" });
    const upHref = await upFree.getAttribute("href");
    ok(upHref.includes("tab=subscription") && upHref.includes("sub=compare") && !upHref.includes("/account/") && !upHref.includes("pb=") && await upFree.getAttribute("target") === "_blank", "Free: Upgrade opens the plans inside Dela AI in a new tab: " + upHref);
    await click(p, "Not now");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library&pb=${a}`);
    await waitFor(p, "Export the approved version:", 15000);
    dl = p.waitForEvent("download");
    await click(p, "Step checklist");
    ok((await dl).suggestedFilename().endsWith(".csv"), "Free: a document exported earlier this month still downloads");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=subscription&sub=compare`);
    t = await waitFor(p, "Compare attorney plans", 15000);
    const cells = await p.evaluate(() => [...document.querySelector(".dela-host").shadowRoot.querySelectorAll(".subp tr")].map((r) => r.innerText.replace(/\s+/g, " ")).filter((x) => /^(Saved documents|Document exports per month)/.test(x)));
    ok(cells.some((x) => /^Document exports per month Not included 15 a month 30 a month No cap/.test(x)), "Compare Plans: exports are Not included on Free, 15 and 30 a month, no cap on Business: " + cells.join(" | "));
    await sql(`update side_profiles set plan_code = 'att_plus' where person_id = '${ids.att}' and side = 'attorney'; select 1`);

    // ---------- Counting off: no line ----------
    await sql("update settings set value = 'false' where key = 'exports.own_library_counts'; select 1");
    await s.ctx.close();
    s = await open(browser, "DELA-App", ATT, `&tab=library&pb=${a}`); p = s.page;
    t = await waitFor(p, "Export the approved version:", 15000);
    ok(!t.includes("document exports left this month") && !t.includes("No document exports left"), "with counting off there is no line");
    console.log(`\nexport-limits-test: ${passed} checks passed`);
  } catch (e) {
    if (p) await shot(p, "export-limits-FAILED").catch(() => {});
    console.error(e.message || e);
    process.exitCode = 1;
  } finally {
    await sql("update settings set value = 'false' where key = 'exports.own_library_counts'; select 1").catch(() => {});
    if (before) await sql(`update feature_switches f set state = x.value from jsonb_each_text('${JSON.stringify(before)}'::jsonb) x where f.key = x.key; select 1`).catch(() => {});
    await browser.close();
  }
})();
