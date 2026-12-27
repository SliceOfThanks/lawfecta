// Browser test of step 109c (docs/briefs/step-109c-library-checklists.md): checklists in the Library, linked to SOPs,
// run in Team work and on their own, attached to gigs and saved with the job. Both sides and misuse:
// - the attorney writes a checklist ("New playbook", then "Checklist"): title and items, Required, Who does this, moving,
//   removing, the most items and the longest item from Settings, the sensitive-data notice, "Save draft", Approve;
// - the read view is a plain numbered list, never tick boxes; "Start checklist" makes a run of its own: ticks, who and when,
//   "Complete checklist" refused with the open required item named and focused, another tab's change first (a conflict);
// - an SOP's "Linked checklist": "Create a checklist" from the SOP, the approval refused while that checklist is a draft,
//   "Choose a checklist", "Required before the work is marked done", a reader sees only the title;
// - Team work: the required checklist stops "Submit for review" with "Resume checklist" in place; "Attorney only" items
//   are disabled for a member who is not a verified attorney (forcing it is refused); a keyboard-only pass of the run;
// - the gig draft: "Checklist for this gig", who does each item, posting refused with nothing for the freelancer,
//   "✦ Suggest milestones from the checklist" (Stacey's intake example), "Move to", "Use these milestones";
// - before hiring the freelancer sees only the title and their count; on the signed job the freelancer ticks their items
//   by milestone and finds them ticked after a reload, the attorney sees progress and ticks the firm's item, "Submit for
//   DELA's check" warns about open required items and the attorney sees the warning; a Library edit after signing leaves
//   the job unchanged;
// - 320px wide without sideways scrolling; with library_checklists off nothing new shows and no checklist request is made.
//   node tests/pw/library-checklists-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
// A page error is kept and reported at the next check, so the switches and settings are always put back (finally below)
let pageErr = null;
function ok(cond, msg) { if (pageErr) throw new Error("page error: " + pageErr.message); if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
// What DELA's milestone stand-in answers (tests/pw/server.ts): "" for Stacey's intake grouping, "down" for a failure
async function ckSays(mode) { await fetch(BASE + "/test/ckmode", { method: "POST", body: mode }); }
async function open(browser, widget, uid, query, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 }, opts || {}));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { pageErr = pageErr || e; });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=${query || ""}`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { if (pageErr) break; t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(150); }
  if (pageErr) throw new Error("page error: " + pageErr.message);
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
// true once the check holds, false when the time is up (for ok(), so a check can really fail)
async function soon(check, ms) {
  const end = Date.now() + (ms || 8000);
  while (Date.now() < end && !pageErr) { if (await check()) return true; await new Promise((r) => setTimeout(r, 150)); }
  return false;
}
async function waitSel(page, sel, ms) { await dela(page).locator(sel).first().waitFor({ state: "visible", timeout: ms || 10000 }); }
const $ = (page, sel) => dela(page).locator(sel).first();
const count = (page, sel) => dela(page).locator(sel).count();
const inner = (page, sel) => $(page, sel).innerText();
const active = (page) => page.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.activeElement; return a ? { id: a.id, tag: a.tagName, text: a.textContent } : {}; });
// A tick box's id carries its run's id ("ck-i-<run>-<item>"), so a label in "Earlier months" never ticks this month's box
const bx = (iid) => "input[type=checkbox][id^='ck-i-'][id$='-" + iid + "']";
const isBox = (id, iid) => typeof id === "string" && id.startsWith("ck-i-") && id.endsWith("-" + iid) && id.length > ("ck-i--" + iid).length;
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name), fullPage: true });

const ATT = 4700, ED = 4701, VW = 4702, FL = 4703;
const SWITCHES = ["document_standard", "playbook_library", "profiles", "approved_view", "library_workspace", "file_uploads", "library_areas", "library_sources", "library_checklists",
  "ai_generation", "new_layout", "ask_dela_workspace", "dela_workspace_v2", "team_assignments", "flex_gigs", "engagements", "milestone_check", "hide_last_names", "live_payments"];
const SETTINGS = ["library.checklist_max_items", "library.checklist_item_max_chars", "verify.freelancer_linkedin", "access.mode"];
const SOP_BODY = {
  schema: 2, type: "sop", title: "Open a new client matter", lifecycle: "INT", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Open every new client matter the same way.",
  scope: "Every new client matter.", trigger: "A client signs.", before_you_start: ["Access to the matter system"], timing: "Same day.", quality_check: ["The matter is open"],
  done_when: "The matter is open.", saved_in: "The matter system", related_links: [], decisions: [],
  steps: [{ text: "Create the matter.", raci: { Paralegal: "R,A" }, role: "Paralegal" }, { text: "Approve the engagement.", raci: { Attorney: "R,A" }, role: "Attorney", attorney_decides: true }],
};
const ITEMS = ["Create the matter record", "Organize the received documents", "List what is missing", "Prepare the packet for attorney review"];

(async () => {
  const browser = await chromium.launch();
  let s, p, t;
  const before = await sql(`select key, state from feature_switches where key in (${SWITCHES.map((k) => "'" + k + "'").join(", ")})`);
  const setBefore = await sql(`select key, value from settings where key in (${SETTINGS.map((k) => "'" + k + "'").join(", ")})`);
  const sw = (keys, state) => sql(`update feature_switches set state = '${state}' where key in (${keys.map((k) => "'" + k + "'").join(", ")}); select 1`);
  const setting = (key, value) => sql(`update settings set value = '${JSON.stringify(value)}' where key = '${key}'; select 1`);
  try {
    await sw(["document_standard", "playbook_library", "profiles", "approved_view", "library_workspace", "file_uploads", "library_areas", "ai_generation", "team_assignments", "flex_gigs", "engagements"], "everyone");
    await sw(["library_sources", "library_checklists", "new_layout", "ask_dela_workspace", "dela_workspace_v2", "milestone_check", "hide_last_names", "live_payments"], "off");
    await setting("verify.freelancer_linkedin", false);
    await ckSays("");
    for (const [bd, name, side, plan] of [[ATT, "Cora Checklist", "attorney", "att_pro"], [ED, "Eli Checklist", "attorney", "att_pro"], [VW, "Val Checklist", "attorney", "att_pro"], [FL, "Fay Lance", "freelancer", "fl_plus"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, (select id from people where bd_member_id = ${ED}) ed, (select id from people where bd_member_id = ${VW}) vw,
      (select id from people where bd_member_id = ${FL}) fl, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`insert into org_members (org_id, person_id, member_role) values ('${ids.org}', '${ids.ed}', 'member'), ('${ids.org}', '${ids.vw}', 'member') on conflict do nothing;
      insert into library_roles (org_id, person_id, role, added_by) values ('${ids.org}', '${ids.ed}', 'editor', '${ids.att}'), ('${ids.org}', '${ids.vw}', 'viewer', '${ids.att}') on conflict do nothing; select 1`);
    // The firm's administrator is a verified attorney with the firm details signing needs; the freelancer is match-ready
    await sql(`insert into member_profiles (person_id, side, body, missing, score) values ('${ids.att}', 'attorney', '{"firm_name":"Checklist Legal"}', '{}', 100) on conflict do nothing;
      insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) select '${ids.att}', 'lcpw', 'TX', 'LCPW4700', 'LCPW4700', 'C', 'video', 'verified'
        where not exists (select 1 from licenses where person_id = '${ids.att}');
      select dela_profile_refresh('${ids.att}', 'attorney');
      insert into firm_profiles (org_id, body) values ('${ids.org}', '{"signatory_name":"Cora Checklist","billing_address":"1 Main St, Austin TX","service_email":"notices@example.com"}') on conflict (org_id) do update set body = excluded.body;
      insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values ('${ids.fl}', 'freelancer', '{"first_name":"Fay","last_name":"Lance"}', '{}', 100, now()) on conflict do nothing; select 1`);
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"solo","practice_areas":["Immigration"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    // A run before this one leaves its records: mark them deleted so this run starts clean
    await sql(`update playbooks set status = 'deleted', request_id = request_id || '-' || id where org_id = '${ids.org}' and status <> 'deleted';
      update team_assignments set status = 'canceled' where org_id = '${ids.org}' and status not in ('done', 'canceled', 'declined'); select 1`);
    const RUN = Date.now().toString(36);
    // An SOP in the current format, a draft in the area "Client intake": linked and approved through the page below
    const sop = (await sql(`insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type, area_key, area_method, lifecycle, status, current_version, next_review_at)
      values ('${ids.org}', 'Open a new client matter', 'lcpw-sop-${RUN}', '${ids.att}', 100, 'sop', 'client_intake', 'manual', 'INT', 'draft', 1, '2099-01-01') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${sop}', 1, '${JSON.stringify(SOP_BODY).replace(/'/g, "''")}', '${ids.att}'); select 1`);
    const MAX = 5, CHARS = 80;
    await setting("library.checklist_max_items", MAX);
    await setting("library.checklist_item_max_chars", CHARS);

    // ---------- Switch off: the Library, the SOP and Team work are as before, with no checklist request ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    const ckAsks = [];
    p.on("request", (r) => { if (/\/(checklists|gigs\/checklist)\//.test(r.url())) ckAsks.push(r.url()); });
    await waitFor(p, "Browse by area", 15000);
    await $(p, "#lib2-new").click();
    await waitSel(p, "#lib2-page-h");
    ok(await count(p, "#lib2-checklist") === 0, "switch off: New playbook offers no \"Checklist\"");
    await s.ctx.close();
    s = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + sop); p = s.page;
    p.on("request", (r) => { if (/\/(checklists|gigs\/checklist)\//.test(r.url())) ckAsks.push(r.url()); });
    await waitFor(p, "Open a new client matter", 15000);
    await p.waitForLoadState("networkidle");
    ok(await count(p, "#ck-sop") === 0 && !(await text(p)).includes("Linked checklist"), "switch off: the SOP's page has no \"Linked checklist\"");
    ok(ckAsks.length === 0, "switch off: no checklist request at all (" + ckAsks.join(", ") + ")");
    await s.ctx.close();

    await sw(["library_checklists"], "everyone");

    // ---------- The attorney writes a checklist: New playbook, then Checklist ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, '.lib2-area[data-area="client_intake"]').click();
    await $(p, "#lib2-new").click();
    await waitSel(p, "#lib2-checklist");
    ok((await inner(p, "#lib2-checklist")).includes("Checklist"), "New playbook offers \"Checklist\"");
    await $(p, "#lib2-checklist").click();
    await waitSel(p, "#ck-title");
    t = await text(p);
    ok(t.includes("New checklist") && t.includes("Checklist title") && t.includes("Who does this") && t.includes("Add item"), "the authoring page: title, items, who does each one, Add item");
    ok(await $(p, "#ck-area").inputValue() === "client_intake", "the area chosen in the Library is filled in");
    ok(/SSN|sensitive|Social Security/i.test(await inner(p, ".ck-editor")), "the sensitive-data notice is above the items");
    ok((await inner(p, "#ck-count")).includes("1 of " + MAX + " items") && (await inner(p, "#ck-count")).includes(CHARS + " characters"), "the counter shows the most items and the longest item from Settings");
    // Misuse: no title, then an empty list
    await $(p, "#ck-save").click();
    ok((await inner(p, "#ck-title-err")).includes("Enter a checklist title.") && (await active(p)).id === "ck-title", "no title: said in place, the title box has the focus");
    await $(p, "#ck-title").fill("New client intake");
    await $(p, "#ck-save").click();
    ok((await inner(p, "#ck-err")).includes("Add at least one item.") && (await active(p)).id === "ck-r1-text", "no item: said in place, the first item box has the focus");
    // The items: Stacey's intake example, then a firm item marked Attorney only and optional
    await $(p, "#ck-r1-text").fill(ITEMS[1]);
    for (let i = 2; i <= MAX; i++) await $(p, "#ck-add").click();
    ok(await $(p, "#ck-add").isDisabled() && (await inner(p, "#ck-count")).includes(MAX + " of " + MAX + " items"), "at the most items, \"Add item\" is off and the counter says so");
    await $(p, "#ck-r2-text").fill(ITEMS[0]);
    await $(p, "#ck-r3-text").fill(ITEMS[2]);
    await $(p, "#ck-r4-text").fill(ITEMS[3]);
    await $(p, "#ck-r5-text").fill("Confirm the conflict check");
    ok(await $(p, "#ck-r5-text").getAttribute("maxlength") === String(CHARS) && (await inner(p, "#ck-r5-len")).includes("26 of " + CHARS + " characters"), "each item box is held to the longest item, with a character count");
    // Move item 2 up (keyboard focus follows the button), Remove and put back
    await $(p, "#ck-r2-up").click();
    ok(await $(p, "#ck-r1-text").inputValue() === ITEMS[0] && await $(p, "#ck-r2-text").inputValue() === ITEMS[1], "\"Move up\" moves the item");
    ok((await active(p)).id === "ck-r1-down", "after moving to the top, the focus stays on that item's move button");
    await $(p, "#ck-r2-role").selectOption("Paralegal");
    ok((await $(p, "#ck-r2-role").locator("option").allTextContents()).join("|") === "Anyone|Attorney only|Attorney|Paralegal", "\"Who does this\": Anyone, Attorney only and the firm's roles");
    await $(p, "#ck-r5-role").selectOption("attorney_only");
    await $(p, "#ck-r5-req").uncheck();
    await $(p, "#ck-r5-rm").click();
    ok(await count(p, "#ck-r5-text") === 0 && !(await $(p, "#ck-add").isDisabled()), "\"Remove\" takes the item out and \"Add item\" is back");
    await $(p, "#ck-add").click();
    await $(p, "#ck-r5-text").fill("Confirm the conflict check");
    await $(p, "#ck-r5-role").selectOption("attorney_only");
    await $(p, "#ck-r5-req").uncheck();
    await shot(p, "checklist-authoring.png");
    await $(p, "#ck-save").click();
    await waitSel(p, "#ck-doc-h", 15000);
    t = await text(p);
    ok(t.includes("Checklist saved as a draft") && t.includes("Draft, not approved"), "\"Save draft\" opens the checklist's own page as a draft");
    const ck = (await sql(`select id from playbooks where org_id = '${ids.org}' and doc_type = 'checklist' and title = 'New client intake' and status = 'draft'`))[0].id;
    const items = (await sql(`select body->'items' items from playbook_versions where playbook_id = '${ck}' order by version desc limit 1`))[0].items;
    ok(items.map((x) => x.text).join("|") === ITEMS.join("|") + "|Confirm the conflict check" && items[1].role === "Paralegal" && items[4].role === "attorney_only" && items[4].required === false && items.every((x) => /^[A-Za-z0-9_-]{1,40}$/.test(x.id)),
      "the saved items: order, roles, Required, and an id the server gave each one");
    const IID = items.map((x) => x.id);
    ok((await sql(`select area_key from playbooks where id = '${ck}'`))[0].area_key === "client_intake", "saved in the area chosen");
    // The draft page: edited in place, then approved like any playbook
    ok(await count(p, "#ck-edit #ck-title") === 1 && await count(p, "#ck-approve") === 1 && await count(p, "#ck-submit") === 1, "the draft page: the editor, \"Send for review\" and \"Approve\"");
    ok((await inner(p, "#ck-use")).includes("Approve this checklist first"), "a draft cannot be started yet, and the page says why");
    await $(p, "#ck-approve").click();
    await waitFor(p, "Approved", 10000);
    await waitSel(p, "#ck-read");
    t = await inner(p, "#ck-read");
    ok(t.includes(ITEMS[0]) && t.includes("Required") && t.includes("Optional") && t.includes("Attorney only") && t.includes("Paralegal"), "approved: a plain numbered list with Required or Optional and who does it");
    ok(await count(p, "#ck-items-card input[type=checkbox]") === 0, "the Library checklist itself has no tick boxes");
    ok((await sql(`select status from playbooks where id = '${ck}'`))[0].status === "approved", "the checklist is approved");
    await shot(p, "checklist-page.png");

    // ---------- Start checklist: a run of its own ----------
    await waitSel(p, "#ck-start");
    await $(p, "#ck-start").click();
    await waitSel(p, "#ck-run");
    ok((await inner(p, "#ck-run-prog")).includes("0 of 5 done") && (await active(p)).id === "ck-run-h", "\"Start checklist\": a new run, 0 of 5 done, the focus on its heading");
    const runId = await $(p, "#ck-run").getAttribute("data-run");
    ok(runId && await count(p, "#ck-i-" + runId + "-" + IID[0]) === 1 && await count(p, "label[for='ck-i-" + runId + "-" + IID[0] + "']") === 1, "each tick box id and its label carry the run's id");
    await $(p, bx(IID[0])).check();
    await soon(async () => (await inner(p, "#ck-run-prog")).includes("1 of 5 done"));
    t = await inner(p, "#ck-run");
    ok(t.includes("1 of 5 done") && t.includes("Ticked by "), "a tick is saved at once, with who and when");
    ok(await soon(async () => ((await say(p, "ck-run-say")) || "").includes("1 of 5 done")), "the change is announced politely");
    await $(p, "#ck-complete").click();
    await waitSel(p, "#ck-run-err");
    ok((await inner(p, "#ck-run-err")).includes("\"" + ITEMS[1] + "\" is required and still open") && isBox((await active(p)).id, IID[1]), "\"Complete checklist\" with a required item open: the item is named and has the focus");
    // Another tab changes the same item first: this page shows the saved state again and says so
    const s2 = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + ck);
    await waitSel(s2.page, "#ck-runs");
    await dela(s2.page).getByRole("button", { name: /Open the run from/ }).first().click();
    await waitSel(s2.page, "#ck-run");
    ok((await inner(s2.page, "#ck-run-prog")).includes("1 of 5 done"), "a second tab resumes the same run");
    await $(s2.page, bx(IID[2])).check();
    await soon(async () => (await inner(s2.page, "#ck-run-prog")).includes("2 of 5 done") && !(await $(s2.page, bx(IID[2])).isDisabled()));
    await $(s2.page, bx(IID[2])).uncheck();
    ok(await soon(async () => (await inner(s2.page, "#ck-run")).includes("Unticked by ")), "the second tab ticks an item and unticks it again");
    await s2.ctx.close();
    await $(p, bx(IID[2])).check();
    ok(await soon(async () => (await inner(p, "#ck-run-err").catch(() => "")).includes("Someone else changed this checklist a moment ago")), "a tick on an old copy: said in place");
    ok(!(await $(p, bx(IID[2])).isChecked()) && (await inner(p, "#ck-run")).includes("Unticked by ") && isBox((await active(p)).id, IID[2]), "and the run is shown again as saved, the focus on that item");
    for (const i of [1, 2, 3]) { await $(p, bx(IID[i])).check(); await soon(async () => !(await $(p, bx(IID[i])).isDisabled()) && await $(p, bx(IID[i])).isChecked()); }
    await $(p, "#ck-complete").click();
    await waitSel(p, "#ck-run-done");
    ok((await inner(p, "#ck-run-done")).includes("Completed on") && (await active(p)).id === "ck-run-done", "completed: \"Completed on\" the date, the focus moves there");
    ok(await count(p, "#ck-run input[type=checkbox]:not([disabled])") === 0 && await count(p, "#ck-complete") === 0, "a completed run is read-only");
    await s.ctx.close();

    // ---------- The SOP's "Linked checklist": create one from the SOP, the approval gate, choose, require ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + sop); p = s.page;
    await waitSel(p, "#ck-sop", 15000);
    t = await inner(p, "#ck-sop");
    ok(t.includes("Linked checklist") && t.includes("No checklist is linked") && t.includes("Required before the work is marked done") && t.includes("Create a checklist"), "an editor sees \"Linked checklist\" with its choices");
    ok((await $(p, "#ck-choose").locator("option").allTextContents()).some((o) => o.startsWith("New client intake")), "\"Choose a checklist\" lists the approved checklist");
    await $(p, "#ck-create").click();
    await waitSel(p, "#ck-title");
    ok((await text(p)).includes("Back to the SOP") && await $(p, "#ck-area").inputValue() === "client_intake", "\"Create a checklist\" opens the authoring page with the SOP's area");
    await $(p, "#ck-title").fill("Intake extras");
    await $(p, "#ck-r1-text").fill("Send the welcome letter");
    await $(p, "#ck-save").click();
    await waitSel(p, "#ck-sop-pending", 15000);
    ok((await text(p)).includes("linked to this SOP") && (await inner(p, "#ck-sop")).includes("Intake extras"), "saved, then back on the SOP with the new checklist linked");
    await dela(p).getByRole("button", { name: "Approve", exact: true }).first().click();
    await waitSel(p, "#ck-approve-err");
    ok((await inner(p, "#ck-approve-err")).includes("Approve the checklist before approving this SOP.") && (await active(p)).id === "ck-approve-open", "approving the SOP with a draft checklist is refused at the button, with \"Open the checklist\"");
    ok((await sql(`select status from playbooks where id = '${sop}'`))[0].status === "draft", "and the SOP stays a draft");
    await $(p, "#ck-required").check();
    await soon(async () => !(await $(p, "#ck-required").isDisabled()));
    await $(p, "#ck-choose").selectOption({ label: (await $(p, "#ck-choose").locator("option").allTextContents()).find((o) => o.startsWith("New client intake")) });
    await $(p, "#ck-link-go").click();
    await soon(async () => (await inner(p, "#ck-sop").catch(() => "")).includes("Version 1 · 5 items"));
    t = await inner(p, "#ck-sop");
    ok(t.includes("New client intake") && t.includes("Version 1 · 5 items") && await $(p, "#ck-required").isChecked(), "\"Change checklist\": the approved checklist is linked and required");
    await dela(p).getByRole("button", { name: "Approve", exact: true }).first().click();
    ok(await soon(async () => (await sql(`select status from playbooks where id = '${sop}'`))[0].status === "approved"), "now the SOP is approved");
    const sopV = (await sql(`select approved_version v from playbooks where id = '${sop}'`))[0].v;
    ok((await sql(`select count(*)::int n from playbook_checklist_link_approvals where sop_id = '${sop}' and checklist_id = '${ck}' and required`))[0].n === 1, "the link is saved with the SOP's approval");
    await waitSel(p, "#ck-sop", 15000);
    await shot(p, "checklist-sop-linked.png");
    await s.ctx.close();
    // A reader sees the title only
    s = await open(browser, "DELA-App", VW, "&tab=library&pb=" + sop); p = s.page;
    await waitSel(p, "#ck-sop", 15000);
    ok((await inner(p, "#ck-sop-open")).includes("New client intake") && (await inner(p, "#ck-sop")).includes("Required before the work is marked done") && await count(p, "#ck-choose,#ck-create,#ck-remove") === 0, "a reader sees the linked checklist's title as a link, nothing to change");
    await s.ctx.close();

    // ---------- Team work: the required checklist, Attorney only, keyboard only ----------
    const asg = (await sql(`insert into team_assignments (org_id, playbook_id, playbook_version, title, assigned_by, assignee, status)
      values ('${ids.org}', '${sop}', ${sopV}, 'Open the Smith matter', '${ids.att}', '${ids.vw}', 'accepted') returning id`))[0].id;
    s = await open(browser, "DELA-App", VW, "&tab=teamwork&assignment=" + asg); p = s.page;
    await waitSel(p, "#tw-checklist", 15000);
    t = await inner(p, "#tw-checklist");
    ok(t.includes("New client intake") && t.includes("Required before the work is marked done") && await count(p, "#tw-ck-start") === 1, "Team work shows the SOP's checklist with \"Start checklist\"");
    const pair = await page_boxes(p, "#tw-steps", "#tw-checklist");
    ok(pair && pair.b.left > pair.a.left + 100 && Math.abs(pair.b.top - pair.a.top) < 40, "wide screen: the checklist is beside the steps");
    await $(p, "#tw-submit").click();
    await waitSel(p, "#tw-ck-gate");
    ok((await inner(p, "#tw-ck-gate")).includes("Complete the checklist before marking this work done.") && (await active(p)).id === "tw-ck-gate-go", "\"Submit for review\" with the required checklist open: refused in place, the focus on the way back");
    ok((await sql(`select status from team_assignments where id = '${asg}'`))[0].status === "accepted", "and nothing was submitted");
    await $(p, "#tw-ck-gate-go").click();
    await waitSel(p, "#ck-run");
    ok((await active(p)).id === "ck-run-h", "\"Start checklist\" from the message starts the run and moves the focus to it");
    ok(await $(p, bx(IID[4])).isDisabled() && (await inner(p, "#ck-run")).includes("Attorney only"), "an Attorney only item is off for a member who is not a verified attorney");
    // Misuse: the box forced on in the page is still refused by the server
    await page_enable(p, bx(IID[4]));
    await $(p, bx(IID[4])).check({ force: true });
    ok(await soon(async () => (await inner(p, "#ck-run-err").catch(() => "")).includes("Only a verified attorney of the firm can tick this item.")), "forcing the Attorney only box is refused and said in place");
    ok(!(await $(p, bx(IID[4])).isChecked()), "and the box is unticked again");
    // Keyboard only: Tab to each box, Space to tick, Tab to Complete checklist, Enter
    await $(p, "#ck-run-h").focus();
    for (let i = 0; i < 4; i++) {
      await p.keyboard.press("Tab");
      ok(isBox((await active(p)).id, IID[i]), "keyboard: Tab reaches item " + (i + 1));
      await p.keyboard.press("Space");
      ok(await soon(async () => (await inner(p, "#ck-run-prog")).includes((i + 1) + " of 5 done") && isBox((await active(p)).id, IID[i])), "keyboard: Space ticks item " + (i + 1) + " and the focus stays on it");
    }
    await p.keyboard.press("Tab");
    ok((await active(p)).text === "Complete checklist", "keyboard: the disabled Attorney only box is skipped; Tab reaches \"Complete checklist\"");
    await p.keyboard.press("Enter");
    await waitSel(p, "#ck-run-done");
    ok((await active(p)).id === "ck-run-done", "keyboard: Enter completes the checklist; the focus is on \"Completed on\"");
    ok(await count(p, "#tw-ck-gate") === 0, "the \"Complete the checklist\" message goes once the checklist is complete");
    await shot(p, "checklist-teamwork.png");
    await $(p, "#tw-submit").click();
    ok(await soon(async () => (await sql(`select status from team_assignments where id = '${asg}'`))[0].status === "submitted"), "with the checklist complete, \"Submit for review\" works");
    await s.ctx.close();

    // ---------- The gig draft: attach, who does each item, posting refused, DELA suggests milestones ----------
    const gig = (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, request_id)
      values ('${ids.org}', '${ids.att}', '${sop}', ${sopV}, 'Intake help', '{"task":"Help with new client intake","outcome":"An intake packet ready for review"}', 50000, 90000, 'draft', 'lcpw-g-${RUN}') returning id`))[0].id;
    s = await open(browser, "DELA-App", ATT, "&tab=projects&gig=" + gig + "&view=details"); p = s.page;
    await waitSel(p, "#ck-gig", 15000);
    t = await inner(p, "#ck-gig");
    ok(t.includes("Checklist for this gig") && t.includes("Use the checklist linked to this playbook") && t.includes("Choose a checklist from the Library"), "the gig draft: \"Checklist for this gig\" with both ways to attach one");
    await $(p, "#ck-gig-choose").click();
    await waitSel(p, "#ck-gig-pick");
    ok((await $(p, "#ck-gig-pick").locator("option").allTextContents()).some((o) => o.startsWith("New client intake")), "\"Choose a checklist from the Library\" lists the approved checklist");
    await $(p, "#ck-gig-linked").click();
    await waitSel(p, "#ck-gig-items");
    ok((await inner(p, "#ck-gig-count")).includes("4 of 5 items for the freelancer"), "attached from the SOP: 4 of 5 items for the freelancer");
    ok(await $(p, `#ck-sc-${IID[4]}-firm`).isChecked() && await $(p, `#ck-sc-${IID[4]}-freelancer`).isDisabled() && (await inner(p, "#ck-gig-items")).includes("so it stays with the firm"), "the Attorney only item is fixed on \"Stays with the firm\" with the reason");
    for (let i = 0; i < 4; i++) {
      await $(p, `#ck-sc-${IID[i]}-firm`).check();
      ok(await soon(async () => (await inner(p, "#ck-gig-count")).includes((3 - i) + " of 5 items")), "\"Stays with the firm\" for item " + (i + 1));
    }
    ok((await inner(p, "#ck-gig-noscope")).includes("No item is for the freelancer yet"), "nothing for the freelancer: a warning on the card");
    await dela(p).getByRole("button", { name: "Post the gig", exact: true }).click();
    ok(await soon(async () => (await inner(p, "#gs-post-msg").catch(() => "")).includes("Choose at least one checklist item for the freelancer")), "\"Post the gig\" is refused under the button");
    ok((await sql(`select status from gigs where id = '${gig}'`))[0].status === "draft", "and the gig is not posted");
    for (let i = 0; i < 4; i++) {
      await $(p, `#ck-sc-${IID[i]}-freelancer`).check();
      await soon(async () => (await inner(p, "#ck-gig-count")).includes((i + 1) + " of 5 items"));
    }
    ok((await inner(p, "#ck-gig-count")).includes("4 of 5 items"), "\"Freelancer does this\" for the four items again");
    ok(await $(p, "#gs-post-msg").isHidden(), "and the refusal under \"Post the gig\" is gone");
    ok(/SSN|sensitive|Social Security/i.test(await inner(p, "#ck-gig")) && (await inner(p, "#ck-gig")).includes("Uses Dela AI actions"), "the AI button carries the notice and the credit wording");
    // DELA down: nothing changes, said in place
    await ckSays("down");
    await $(p, "#ck-gig-suggest").click();
    ok(await soon(async () => !(await $(p, "#ck-gig-err").isHidden())), "Dela AI failing is said in place");
    ok(await count(p, "#ck-gig-sugg") === 0, "and no suggestion is shown");
    await ckSays("");
    await $(p, "#ck-gig-suggest").click();
    await waitSel(p, "#ck-gig-sugg");
    ok((await active(p)).id === "ck-sugg-h", "the suggestion opens with the focus on \"Suggested milestones\"");
    t = await inner(p, "#ck-sugg-1");
    const t2 = await inner(p, "#ck-sugg-2");
    ok(t.includes("Milestone 1: Matter set up") && t.includes(ITEMS[0]) && t.includes(ITEMS[1]) && t2.includes("Milestone 2: Intake packet ready for review") && t2.includes(ITEMS[2]) && t2.includes(ITEMS[3]),
      "Dela AI groups Stacey's example: \"Matter set up\" with the first two, \"Intake packet ready for review\" with the last two");
    ok(!(await inner(p, "#ck-gig-sugg")).includes("Confirm the conflict check"), "the firm's item is not in the suggestion");
    // Move one item to milestone 2 and back
    await $(p, "#ck-move-" + IID[1]).selectOption("1");
    ok((await inner(p, "#ck-sugg-2")).includes(ITEMS[1]) && !(await inner(p, "#ck-sugg-1")).includes(ITEMS[1]) && (await active(p)).id === "ck-move-" + IID[1], "\"Move to\" moves the item; the focus stays on its list");
    await shot(p, "checklist-gig-suggest.png");
    await $(p, "#ck-move-" + IID[1]).selectOption("0");
    ok((await inner(p, "#ck-sugg-1")).includes(ITEMS[1]), "and back");
    await $(p, "#ck-sugg-use").click();
    await waitSel(p, "#ck-gig-flash", 15000);
    ok(await dela(p).getByLabel("Milestones, one per line").inputValue() === "Matter set up\nIntake packet ready for review", "\"Use these milestones\" fills the gig's milestones");
    ok(await soon(async () => (await sql(`select milestones from gigs where id = '${gig}'`))[0].milestones.map((m) => m.title).join("|") === "Matter set up|Intake packet ready for review"), "and the gig is saved with them");
    ok((await sql(`select milestones from gigs where id = '${gig}'`))[0].milestones.every((m) => m.share_pct == null && !("amount_cents" in m)), "\"Use these milestones\" saves titles only: no price share the attorney did not see (share unset, as the gig save leaves it)");
    const placed = (await sql(`select items from gig_checklists where gig_id = '${gig}'`))[0].items;
    ok(placed.filter((x) => x.scope === "freelancer").map((x) => x.milestone).join(",") === "0,0,1,1", "each item is saved under its milestone");
    ok((await inner(p, "#ck-gig-items")).includes("Under Milestone 1: Matter set up"), "the card says which milestone each item is under");
    await shot(p, "checklist-gig.png");
    await s.ctx.close();

    // ---------- Before hiring: the freelancer sees the title and their count only ----------
    await sql(`update gigs set status = 'open', opened_at = now(), closes_at = now() + interval '14 days' where id = '${gig}'; select 1`);
    const prop = (await sql(`insert into proposals (gig_id, freelancer_id, status, price_cents, included, excluded, schedule, days_to_deliver, sent_at)
      values ('${gig}', '${ids.fl}', 'sent', 80000, 'Intake packet', 'Court filings', 'Two weeks', 10, now()) returning id`))[0].id;
    s = await open(browser, "DELA-App", FL, "&tab=work&gig=" + gig); p = s.page;
    await waitSel(p, "#ck-gig-line", 15000);
    ok((await inner(p, "#ck-gig-line")).includes("Checklist: New client intake, 4 items for you"), "before hiring: \"Checklist: New client intake, 4 items for you\"");
    t = await text(p);
    ok(!t.includes(ITEMS[0]) && !t.includes("Confirm the conflict check"), "and no item text");
    await s.ctx.close();

    // ---------- Hired and signed: the job's checklist ----------
    await sql(`update proposals set status = 'selected' where id = '${prop}'; update gigs set status = 'filled' where id = '${gig}';
      insert into agreements (gig_id, proposal_id, attorney_org, attorney_person, freelancer_person, total_cents) values ('${gig}', '${prop}', '${ids.org}', '${ids.att}', '${ids.fl}', 80000); select 1`);
    const ag = (await sql(`select id from agreements where gig_id = '${gig}'`))[0].id;
    // Opening the agreement makes its first version; both sign through the database
    s = await open(browser, "DELA-App", ATT, "&tab=projects&gig=" + gig + "&view=agreement"); p = s.page;
    await waitFor(p, "Sign", 15000);
    ok(await count(p, "#eg-checklist") === 0, "no job checklist before both sign");
    await s.ctx.close();
    for (const role of ["attorney", "freelancer"]) await sql(`select dela_agreement_sign(${role}_person, '${role}', id, '{"version":1,"typed_name":"Signed For The Test","consent":true}') from agreements where id = '${ag}'`);
    ok((await sql(`select count(*)::int n from checklist_runs where agreement_id = '${ag}'`))[0].n === 1, "signing saves the checklist with the job");
    // A Library edit after signing: a new approved version; the job keeps the agreed one
    s = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + ck); p = s.page;
    await waitSel(p, "#ck-new-draft", 15000);
    await $(p, "#ck-new-draft").click();
    await waitSel(p, "#ck-r1-text");
    await $(p, "#ck-r1-text").fill("Create the matter record in Clio");
    await $(p, "#ck-save").click();
    await waitFor(p, "Saved as version 2", 15000);
    await $(p, "#ck-approve").click();
    ok(await soon(async () => (await sql(`select approved_version v from playbooks where id = '${ck}'`))[0].v === 2), "the Library checklist is edited and approved again (version 2)");
    await s.ctx.close();
    s = await open(browser, "DELA-App", ATT, "&tab=projects&gig=" + gig + "&view=details"); p = s.page;
    await waitSel(p, "#ck-gig-saved", 15000);
    ok((await inner(p, "#ck-gig")).includes("Saved with the job") && await count(p, "#ck-gig input,#ck-gig-remove,#ck-gig-suggest") === 0, "after signing the gig's card is read-only: \"Saved with the job\"");
    await s.ctx.close();
    s = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + sop); p = s.page;
    await waitSel(p, "#ck-newer", 15000);
    ok((await inner(p, "#ck-sop")).includes("Version 2 of this checklist is approved"), "the SOP offers \"Use the newer version\"");
    await s.ctx.close();
    // A new gig from the SOP still gets the version the SOP links (1); "Use the newer version" attaches version 2 and stays linked
    const gig2 = (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, request_id)
      values ('${ids.org}', '${ids.att}', '${sop}', ${sopV}, 'Intake help again', '{"task":"Help with new client intake","outcome":"An intake packet ready for review"}', 50000, 90000, 'draft', 'lcpw-g2-${RUN}') returning id`))[0].id;
    s = await open(browser, "DELA-App", ATT, "&tab=projects&gig=" + gig2 + "&view=details"); p = s.page;
    await waitSel(p, "#ck-gig-linked", 15000);
    await $(p, "#ck-gig-linked").click();
    await waitSel(p, "#ck-gig-newer");
    t = await inner(p, "#ck-gig");
    ok(t.includes("version 1") && t.includes("linked to this playbook") && t.includes("A newer approved version"), "a gig from the SOP: version 1, linked to this playbook, and the newer version is offered");
    await $(p, "#ck-gig-newer").click();
    ok(await soon(async () => (await sql(`select checklist_version v from gig_checklists where gig_id = '${gig2}'`))[0].v === 2), "\"Use the newer version\" attaches version 2");
    ok(await soon(async () => { const x = await inner(p, "#ck-gig"); return x.includes("version 2") && x.includes("linked to this playbook") && !x.includes("A newer approved version"); }), "and the card says version 2, still linked to this playbook, with no newer version left");
    await s.ctx.close();
    await sql(`delete from gig_checklists where gig_id = '${gig2}'; update gigs set status = 'canceled' where id = '${gig2}'; select 1`);

    // The freelancer: their items by milestone, ticks kept after a reload, the warning before submitting
    await sql(`update milestones set status = 'in_progress' where agreement_id = '${ag}' and seq = 1; select 1`);
    s = await open(browser, "DELA-App", FL, "&tab=work&gig=" + gig); p = s.page;
    await waitSel(p, "#eg-checklist", 15000);
    t = await inner(p, "#eg-checklist");
    ok(t.includes("Milestone 1: Matter set up") && t.includes("Milestone 2: Intake packet ready for review") && t.includes(ITEMS[0]) && !t.includes("in Clio"), "the freelancer's job checklist: by milestone, the agreed version (not the Library edit)");
    ok(!(await text(p)).includes("Confirm the conflict check") && await count(p, "#ck-ms-firm") === 0, "the firm's item never shows to the freelancer");
    ok(await count(p, "#ck-gig-line") === 0, "once hired, the before-hiring line is gone");
    ok((await inner(p, "#ck-ms-prog-1")).includes("0 of 2 done"), "progress per milestone: 0 of 2 done");
    await $(p, bx(IID[0])).check();
    ok(await soon(async () => (await inner(p, "#ck-ms-prog-1")).includes("1 of 2 done")), "a tick: 1 of 2 done on milestone 1");
    await p.reload();
    await waitSel(p, "#eg-checklist", 15000);
    ok(await $(p, bx(IID[0])).isChecked() && (await inner(p, "#ck-ms-prog-1")).includes("1 of 2 done"), "after a reload the freelancer picks up where they left off");
    await shot(p, "checklist-job-freelancer.png");
    // "Submit for DELA's check" with a required item open: a warning, then "Go back to the checklist" or "Submit anyway"
    await dela(p).getByLabel("Completion statement").first().fill("The matter record is made. The documents come next.");
    await dela(p).getByRole("button", { name: "Submit for Dela AI's check", exact: true }).first().click();
    await waitSel(p, "#eg-ck-warn-1");
    ok((await inner(p, "#eg-ck-warn-1")).includes(ITEMS[1]) && (await active(p)).id === "eg-ck-warn-go-1", "a warning lists the open required item, the focus on \"Submit anyway\"");
    ok((await sql(`select count(*)::int n from milestone_submissions s join milestones m on m.id = s.milestone_id where m.agreement_id = '${ag}'`))[0].n === 0, "nothing is submitted yet");
    await $(p, "#eg-ck-warn-back-1").click();
    ok(isBox((await active(p)).id, IID[1]) && await $(p, "#eg-ck-warn-1").isHidden(), "\"Go back to the checklist\" puts the focus on the open item");
    await dela(p).getByRole("button", { name: "Submit for Dela AI's check", exact: true }).first().click();
    await waitSel(p, "#eg-ck-warn-go-1");
    await $(p, "#eg-ck-warn-go-1").click();
    ok(await soon(async () => (await sql(`select count(*)::int n from milestone_submissions s join milestones m on m.id = s.milestone_id where m.agreement_id = '${ag}'`))[0].n === 1), "\"Submit anyway\" submits: the warning never blocks");
    await s.ctx.close();
    // At 320px: the job checklist without sideways scrolling
    s = await open(browser, "DELA-App", FL, "&tab=work&gig=" + gig, { viewport: { width: 320, height: 800 } }); p = s.page;
    await waitSel(p, "#eg-checklist", 15000);
    ok(await noSideScroll(p), "320px: the freelancer's job checklist has no sideways scroll");
    await shot(p, "checklist-job-320.png");
    await s.ctx.close();

    // The attorney: the freelancer's progress by milestone, the firm's own item, the warning on the submission
    s = await open(browser, "DELA-App", ATT, "&tab=projects&gig=" + gig + "&view=agreement"); p = s.page;
    await waitSel(p, "#eg-checklist", 15000);
    t = await inner(p, "#eg-checklist");
    ok(t.includes("The freelancer's items: 1 of 4 done") && t.includes("Your firm's items: 0 of 1 done") && (await inner(p, "#ck-ms-prog-1")).includes("1 of 2 done"), "the attorney sees progress by milestone and the firm's count");
    ok(t.includes("Ticked by ") && await $(p, bx(IID[0])).isDisabled() && t.includes("The freelancer ticks this."), "the freelancer's items are read-only for the attorney, with who ticked and when");
    await $(p, bx(IID[4])).check();
    ok(await soon(async () => (await inner(p, "#eg-checklist")).includes("Your firm's items: 1 of 1 done")), "the attorney ticks the firm's own item");
    ok((await inner(p, "[id^=eg-ck-open-]")).includes(ITEMS[1]), "the submission shows the checklist items still open when it was sent");
    ok(await count(p, "#eg-ck-fl-off") === 0, "the freelancer has checklists on: no line about it");
    await shot(p, "checklist-job-attorney.png");
    await s.ctx.close();
    // A canceled milestone: its items show under "Not under a milestone" on both sides, never vanish
    const m2 = (await sql(`select id, status from milestones where agreement_id = '${ag}' and seq = 2`))[0];
    await sql(`update milestones set status = 'canceled' where id = '${m2.id}'; select 1`);
    for (const [uid, q] of [[FL, "&tab=work&gig=" + gig], [ATT, "&tab=projects&gig=" + gig + "&view=agreement"]]) {
      s = await open(browser, "DELA-App", uid, q); p = s.page;
      await waitSel(p, "#ck-ms-none", 15000);
      t = await inner(p, "#ck-ms-none");
      ok(t.includes("Not under a milestone") && t.includes(ITEMS[2]) && t.includes(ITEMS[3]) && !(await inner(p, "#eg-checklist")).includes("Milestone 2: Intake packet"), "a canceled milestone: its items show under \"Not under a milestone\" (" + (uid === FL ? "freelancer" : "attorney") + ")");
      await s.ctx.close();
    }
    await sql(`update milestones set status = '${m2.status}' where id = '${m2.id}'; select 1`);
    // The freelancer does not have checklists on (the switch is on for a list that leaves them out): the attorney's card says so
    await setting("access.mode", "everyone");
    await sql(`update access_list set revoked_at = now() where bd_member_id = ${FL} and channel = 'access' and revoked_at is null; select 1`);
    await sw(["library_checklists"], "list");
    try {
      s = await open(browser, "DELA-App", ATT, "&tab=projects&gig=" + gig + "&view=agreement"); p = s.page;
      await waitSel(p, "#eg-ck-fl-off", 15000);
      ok((await inner(p, "#eg-ck-fl-off")) === "The freelancer on this job does not have checklists turned on yet, so they cannot tick items here.", "the attorney's job card says the freelancer cannot tick items");
      ok(await count(p, "#eg-checklist") === 1, "the firm still sees its checklist card");
      await s.ctx.close();
    } finally {
      await sw(["library_checklists"], "everyone");
      await sql(`update access_list set revoked_at = null where bd_member_id = ${FL} and channel = 'access'; select 1`);
      const am = setBefore.find((r) => r.key === "access.mode");
      if (am) await setting("access.mode", am.value);
    }

    // ---------- 320px: the authoring page and a run ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library", { viewport: { width: 320, height: 800 } }); p = s.page;
    await waitSel(p, "#lib2-new", 15000);
    await $(p, "#lib2-new").click();
    await $(p, "#lib2-checklist").click();
    await waitSel(p, "#ck-title");
    await $(p, "#ck-add").click();
    ok(await noSideScroll(p), "320px: the authoring page has no sideways scroll");
    await shot(p, "checklist-authoring-320.png");
    await s.ctx.close();
    s = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + ck, { viewport: { width: 320, height: 800 } }); p = s.page;
    await waitSel(p, "#ck-runs", 15000);
    await dela(p).getByRole("button", { name: /Open the run from/ }).first().click();
    await waitSel(p, "#ck-run");
    ok(await noSideScroll(p), "320px: a run has no sideways scroll");
    await s.ctx.close();

    // ---------- Switch off again: the job, the gig, Team work and the SOP look as before ----------
    await sw(["library_checklists"], "off");
    const offAsks = [];
    for (const [uid, q, words] of [[ATT, "&tab=library&pb=" + sop, "Open a new client matter"], [VW, "&tab=teamwork&assignment=" + asg, "Open the Smith matter"],
      [ATT, "&tab=projects&gig=" + gig + "&view=details", "Intake help"], [FL, "&tab=work&gig=" + gig, "Intake help"], [ATT, "&tab=projects&gig=" + gig + "&view=agreement", "Milestone"]]) {
      s = await open(browser, "DELA-App", uid, q); p = s.page;
      p.on("request", (r) => { if (/\/(checklists|gigs\/checklist)\//.test(r.url())) offAsks.push(r.url()); });
      await waitFor(p, words, 15000);
      await p.waitForLoadState("networkidle");
      ok(await count(p, "#ck-sop,#tw-checklist,#ck-gig,#ck-gig-line,#eg-checklist,[id^=eg-ck-open-]") === 0, "switch off: nothing new on " + q.split("&")[1]);
      await s.ctx.close();
    }
    ok(offAsks.length === 0, "switch off: no checklist request (" + offAsks.join(", ") + ")");
    // The checklist's own record with the switch off: read-only, one plain line, nothing to edit, start or approve
    s = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + ck); p = s.page;
    await waitSel(p, "#ck-off", 15000);
    ok((await inner(p, "#ck-off")).includes("Checklists are turned off") && (await inner(p, "#ck-read")).includes(ITEMS[0]), "switch off: the checklist's page is read-only with one plain line");
    ok(await count(p, "#ck-edit,#ck-use,#ck-start,#ck-runs,#ck-submit,#ck-approve,#ck-new-draft,#ck-save,#ck-run,input[type=checkbox]") === 0, "switch off: nothing to edit, start or approve on the checklist's page");
    await s.ctx.close();

    if (pageErr) throw new Error("page error: " + pageErr.message);
    // Nothing left behind that other suites trip on
    ok((await sql("select count(*)::int n from playbooks where doc_type is null and status <> 'deleted' and org_id = '" + ids.org + "'"))[0].n === 0, "no playbook without a type is left");
    console.log(`\n${passed} checks passed`);
  } finally {
    await ckSays("").catch(() => {});
    for (const r of setBefore) await sql(`update settings set value = '${JSON.stringify(r.value).replace(/'/g, "''")}' where key = '${r.key}'; select 1`).catch(() => {});
    for (const r of before) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });

// The text of a status line (aria-live) by id
function say(page, id) { return page.evaluate((i) => { const s = document.querySelector(".dela-host").shadowRoot.querySelector("#" + i); return s ? s.textContent : null; }, id); }
// Two boxes on the page, for "beside" checks
function page_boxes(page, a, b) {
  return page.evaluate(([x, y]) => { const r = document.querySelector(".dela-host").shadowRoot; const A = r.querySelector(x), B = r.querySelector(y); if (!A || !B) return null; return { a: A.getBoundingClientRect().toJSON(), b: B.getBoundingClientRect().toJSON() }; }, [a, b]);
}
// Misuse: turn a disabled box on in the page, as someone editing the page would
function page_enable(page, sel) { return page.evaluate((s) => { const el = document.querySelector(".dela-host").shadowRoot.querySelector(s); if (el) el.disabled = false; }, sel); }
