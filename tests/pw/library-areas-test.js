// Browser test of step 109a (docs/briefs/step-109a-library-areas.md): the new Library with navigation and areas.
// Switch off keeps today's Library; switch on: tabs Playbooks and Files with one search, "Browse by area", the status
// buttons with counts from the rows shown, a playbook with an approved version and an open draft under both, "Needs an
// area" for editors only, search over playbooks and files, back keeps tab, area, status, search and focus, "New playbook",
// the Area on a playbook (saved, stale, needed to approve), the Files tab keeps the area, Library settings "Areas",
// narrow widths, keyboard, accessibility rules, and light and dark screenshots.
//   node tests/pw/library-areas-test.js   (with tests/pw/server.ts running)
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
async function open(browser, widget, uid, query, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1200, height: 900 } }, opts || {}));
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
// Waits for a saved state instead of a fixed time: fails when it never comes
async function until(check, ms) {
  const end = Date.now() + (ms || 8000);
  while (Date.now() < end) { if (await check()) return; await new Promise((r) => setTimeout(r, 150)); }
  throw new Error("FAILED: the change was not saved in time");
}
async function waitSel(page, sel, ms) { await dela(page).locator(sel).first().waitFor({ state: "attached", timeout: ms || 8000 }); }
const click = (page, name) => dela(page).getByRole("button", { name, exact: true }).first().click();
const $ = (page, sel) => dela(page).locator(sel).first();
const active = (page) => page.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.activeElement; return a ? { id: a.id, cls: a.className, data: a.getAttribute("data-id"), area: a.getAttribute("data-area"), tag: a.tagName } : {}; });
const rowTitles = (page) => page.evaluate(() => [].map.call(document.querySelector(".dela-host").shadowRoot.querySelectorAll("#lib2-main .lib2-list .lib2-title"), (x) => x.textContent));
const chipN = async (page, k) => Number(await $(page, "#lib2-st-" + k + " .lib2-n").innerText());
const ATT = 4530, ED = 4531, RD = 4532;
// Old-style bodies open on the plain playbook page (with its Approve button); schema 2 opens as a document
const OLD = (title) => JSON.stringify({ title, purpose: "Do it the same way each time.", steps: [{ text: "Open the file." }] }).replace(/'/g, "''");
const DOC = (title) => JSON.stringify({ schema: 2, type: "sop", title, lifecycle: "INT", roles: ["Attorney"], steps: [{ text: "Open the database." }], purpose: "Keep it consistent." }).replace(/'/g, "''");

(async () => {
  const browser = await chromium.launch();
  let s, p, t;
  const NLKEYS = "('new_layout', 'ask_dela_workspace', 'dela_workspace_v2')";
  const nlBefore = await sql(`select key, state from feature_switches where key in ${NLKEYS}`);
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('document_standard', 'playbook_library', 'profiles', 'approved_view', 'library_workspace', 'file_uploads')");
    await sql("update feature_switches set state = 'off' where key = 'library_areas'");
    for (const [bd, name] of [[ATT, "Ava Areas"], [ED, "Eli Editor"], [RD, "Rae Reader"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), 'attorney', 'att_pro', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, (select id from people where bd_member_id = ${ED}) ed, (select id from people where bd_member_id = ${RD}) rd,
      dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`insert into org_members (org_id, person_id, member_role) values ('${ids.org}', '${ids.ed}', 'member'), ('${ids.org}', '${ids.rd}', 'member') on conflict do nothing;
      insert into library_roles (org_id, person_id, role, added_by) values ('${ids.org}', '${ids.ed}', 'editor', '${ids.att}'), ('${ids.org}', '${ids.rd}', 'viewer', '${ids.att}') on conflict do nothing; select 1`);
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"solo","practice_areas":["Immigration"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    async function pb(title, c, body) {
      c = Object.assign({ status: "draft", approved: null, current: 1, area: null, lifecycle: "", type: "sop" }, c);
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, lifecycle, blocking, area_key, area_method, next_review_at)
        values ('${ids.org}', '${title}', '${c.status}', ${c.current}, ${c.approved || "null"}, 100, '${title}', '${ids.att}', '${c.type}', '${c.lifecycle}', 0,
        ${c.area ? "'" + c.area + "'" : "null"}, ${c.area ? "'manual'" : "null"}, '2099-01-01') returning id`))[0].id;
      for (let v = 1; v <= c.current; v++) await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', ${v}, '${body}', '${ids.att}'); select 1`);
      return id;
    }
    const conflict = await pb("Run a conflict check", { status: "approved", approved: 1, area: "client_intake" }, DOC("Run a conflict check"));
    const letter = await pb("Send the engagement letter", { status: "draft", approved: 1, current: 2, area: "client_intake" }, DOC("Send the engagement letter"));
    const invoice = await pb("Prepare the monthly invoice", { area: "billing" }, OLD("Prepare the monthly invoice"));
    const visa = await pb("Visa petition checklist", {}, OLD("Visa petition checklist"));
    await pb("Draft the intake email", {}, OLD("Draft the intake email"));
    await pb("Close a matter", { status: "in_review", area: "matter_management" }, DOC("Close a matter"));
    await pb("Order office supplies", { status: "approved", approved: 1, area: "firm_operations" }, DOC("Order office supplies"));
    await pb("Old archived memo", { status: "archived", area: "firm_operations" }, OLD("Old archived memo"));
    const fileId = (await sql(`insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, check_state, uploaded_by, side, request_id, no_client_info_ticked_at, area_key)
      values ('${ids.org}', gen_random_uuid(), 1, true, 'Visa matter intake checklist.pdf', 'pdf', 2048, 'la/' || gen_random_uuid(), 'ready', 'clear', '${ids.att}', 'attorney', 'la-f1', now(), 'client_intake') returning id`))[0].id;
    await sql(`insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, check_state, uploaded_by, side, request_id, no_client_info_ticked_at, area_key)
      values ('${ids.org}', gen_random_uuid(), 1, true, 'Invoice example.docx', 'docx', 4096, 'la/' || gen_random_uuid(), 'ready', 'clear', '${ids.att}', 'attorney', 'la-f2', now(), 'billing'); select 1`);

    // ---------- Switch off: today's Library, nothing new ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    t = await waitFor(p, "Your firm's processes and policies, all in one place.", 15000);
    ok(await dela(p).locator("#lib2").count() === 0 && !t.includes("Browse by area") && !t.includes("Needs an area"), "switch off: the Library is as before, with no areas");
    await s.ctx.close();

    // ---------- Switch on: the owner (Library administrator) ----------
    await sql("update feature_switches set state = 'everyone' where key = 'library_areas'");
    // Step 113: every area starts on. The cases below were written for a firm with four areas on, so this firm turns
    // the other eight off itself; the twelve are checked near the end, once the firm's own choices are removed.
    await sql(`insert into library_org_areas (org_id, area_key, enabled, retired_at) select '${ids.org}', key, false, now() from library_area_catalog where key not in ('client_intake', 'matter_management', 'billing', 'firm_operations') on conflict (org_id, area_key) do update set enabled = false; select 1`);
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    t = await waitFor(p, "Browse by area", 15000);
    ok(await p.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelectorAll("h1").length) === 1 && (await $(p, "h1").innerText()) === "Library", "one h1, Library");
    ok(await $(p, "#lib2-tab-playbooks").getAttribute("aria-current") === "page" && await dela(p).locator("#lib2-tab-files").count() === 1, "tabs Playbooks (current) and Files");
    ok(await dela(p).getByLabel("Search playbooks and files", { exact: true }).count() === 1, "one search box, labelled Search playbooks and files");
    ok(await $(p, "#lib2-new").isVisible(), "New playbook for the administrator");
    for (const a of ["All areas", "Client intake & engagement", "Matter management", "Billing & finance", "Firm operations", "Needs an area"]) ok(t.includes(a), "the area list has " + a);
    ok(!t.includes("HR & training") && !t.includes("Discovery & litigation"), "an area turned off and unused is not in the list");
    ok(await $(p, '.lib2-area[data-area="all"]').getAttribute("aria-current") === "true", "All areas is the current area");
    ok(await $(p, "#lib2-st-ready").getAttribute("aria-pressed") === "true" && await $(p, "#lib2-st-draft").getAttribute("aria-pressed") === "false", "Ready to use is pressed by default");
    let rows = await rowTitles(p);
    ok(JSON.stringify(rows) === JSON.stringify(["Order office supplies", "Run a conflict check", "Send the engagement letter"]), "Ready to use lists the approved playbooks: " + rows.join(", "));
    ok(await chipN(p, "ready") === rows.length, "the Ready to use count matches the rows");
    ok(!t.includes("Old archived memo"), "archived playbooks are not in the list");
    const meta = await $(p, `.lib2-row[data-id="${conflict}"] .lib2-meta`).innerText();
    ok(meta === "Client intake & engagement · SOP" || meta.startsWith("Client intake & engagement · "), "a row shows Area · Type: " + meta);
    ok((await $(p, `.lib2-row[data-id="${conflict}"] .lib2-badge`).innerText()) === "Ready to use", "a row shows its status");
    await p.screenshot({ path: path.join(SHOTS, "library-areas-list.png"), fullPage: true });

    // Fix (review 2026-12-08): "Drafts due to be deleted" is read once for each load of the Library, not on every redraw
    let dueAsks = 0;
    p.on("request", (r) => { if (r.url().includes("/playbooks/drafts-due")) dueAsks++; });
    await $(p, "#lib2-st-draft").click();
    await $(p, "#lib2-st-ready").click();
    await $(p, "#lib2-st-draft").click();
    await p.waitForTimeout(300);
    ok(dueAsks === 0, "changing the status does not read the drafts due again (" + dueAsks + ")");
    rows = await rowTitles(p);
    ok(rows.includes("Send the engagement letter") && rows.includes("Prepare the monthly invoice") && rows.includes("Visa petition checklist"), "Drafts lists the drafts and the approved playbook with an open draft: " + rows.join(", "));
    ok(await chipN(p, "draft") === rows.length, "the Drafts count matches the rows");
    ok(await active(p).then((a) => a.id) === "lib2-st-draft", "the focus stays on the status button");
    await $(p, "#lib2-st-review").click();
    rows = await rowTitles(p);
    ok(rows.includes("Close a matter") && await chipN(p, "review") === rows.length, "Needs your review lists what waits for approval");

    // An area: counts come from the rows of that area
    await $(p, '.lib2-area[data-area="client_intake"]').click();
    ok(await $(p, '.lib2-area[data-area="client_intake"]').getAttribute("aria-current") === "true", "the chosen area is current");
    ok(await chipN(p, "ready") === 2 && await chipN(p, "draft") === 1 && await chipN(p, "review") === 0, "counts follow the area (2 ready, 1 draft, 0 review)");
    t = await text(p);
    ok(t.includes("Nothing in this area.") && await dela(p).locator("#lib2-change-area").count() === 1, "an empty status in an area with matches elsewhere: Nothing in this area, with Change area");
    await $(p, "#lib2-change-area").click();
    ok(await $(p, '.lib2-area[data-area="all"]').getAttribute("aria-current") === "true" && (await rowTitles(p)).includes("Close a matter") && (await active(p)).area === "all", "Change area goes to All areas and moves the focus there");
    await $(p, '.lib2-area[data-area="client_intake"]').click();
    await $(p, "#lib2-st-draft").click();
    rows = await rowTitles(p);
    ok(JSON.stringify(rows) === JSON.stringify(["Send the engagement letter"]), "Client intake drafts: the engagement letter");
    await $(p, '.lib2-area[data-area="none"]').click();
    rows = await rowTitles(p);
    ok(rows.includes("Visa petition checklist") && rows.includes("Draft the intake email"), "Needs an area lists playbooks with no area");
    await $(p, '.lib2-area[data-area="billing"]').click();
    await $(p, "#lib2-st-review").click();
    t = await text(p);
    ok(t.includes("Nothing in this area."), "nothing to review in Billing");

    // ---------- Back from a playbook keeps tab, area, status and focus ----------
    await $(p, '.lib2-area[data-area="client_intake"]').click();
    await $(p, "#lib2-st-draft").click();
    await $(p, `.lib2-row[data-id="${letter}"]`).click();
    await waitSel(p, "#lib2-crumb-lib");
    ok(await $(p, "nav.lib2-crumb").getAttribute("aria-label") === "Breadcrumb", "the playbook has a Breadcrumb");
    ok((await $(p, "nav.lib2-crumb").innerText()).includes("Client intake") && (await $(p, "nav.lib2-crumb").innerText()).includes("Send the engagement letter"), "the breadcrumb shows Library, the area and the title");
    ok(!(await dela(p).getByRole("button", { name: "← Library", exact: true }).first().isVisible().catch(() => false)), "the old back button is hidden");
    await $(p, "#lib2-crumb-lib").click();
    await waitSel(p, "#lib2-main");
    ok(await $(p, '.lib2-area[data-area="client_intake"]').getAttribute("aria-current") === "true" && await $(p, "#lib2-st-draft").getAttribute("aria-pressed") === "true", "back: the area and status are kept");
    await p.waitForTimeout(150);
    ok((await active(p)).data === letter, "back: the focus is on the row that was opened");

    // ---------- Fix (Stacey 2026-12-10): "Ready to use" opens the approved version, never the draft ----------
    // The engagement letter was just opened from Drafts. Opened again from Ready to use, it showed the draft once more.
    await $(p, "#lib2-st-ready").click();
    await $(p, `.lib2-row[data-id="${letter}"]`).click();
    t = await waitFor(p, "Approved version 1");
    ok(t.includes("A draft (version 2) is in progress") && t.includes("Open the draft") && !t.includes("Draft, not approved"), "Ready to use opens the approved version, also right after its draft was open");
    await $(p, "#lib2-crumb-lib").click();
    await waitSel(p, "#lib2-main");
    await $(p, "#lib2-st-draft").click();

    // ---------- Search ----------
    await dela(p).getByLabel("Search playbooks and files", { exact: true }).fill("visa");
    t = await waitFor(p, "Visa matter intake checklist.pdf");
    ok(t.includes("Search results") && t.includes("Visa petition checklist"), "search finds the playbook and the file");
    ok(await $(p, "#lib2-res-pb").innerText() === "Playbooks" && await $(p, "#lib2-res-files").innerText() === "Files", "results come in two groups, Playbooks and Files");
    await p.screenshot({ path: path.join(SHOTS, "library-areas-search.png"), fullPage: true });
    await $(p, `.lib2-row[data-id="${visa}"]`).click();
    await waitSel(p, "#lib2-crumb-lib");
    await $(p, "#lib2-crumb-lib").click();
    await waitSel(p, "#lib2-q");
    ok(await $(p, "#lib2-q").inputValue() === "visa" && (await text(p)).includes("Search results"), "back: the search is kept");
    await p.waitForTimeout(150);
    ok((await active(p)).data === visa, "back: the focus is on the result that was opened");
    await click(p, "Clear search");
    t = await text(p);
    ok(!t.includes("Search results") && await $(p, "#lib2-q").inputValue() === "" && (await active(p)).id === "lib2-q", "Clear search goes back to the list and focuses the search box");
    await dela(p).getByLabel("Search playbooks and files", { exact: true }).fill("zebra crossing");
    t = await waitFor(p, "Nothing matches \"zebra crossing\".");
    ok(true, "no results says what was searched");
    await click(p, "Clear search");

    // ---------- New playbook ----------
    await $(p, '.lib2-area[data-area="billing"]').click();
    await $(p, "#lib2-new").click();
    t = await waitFor(p, "Draft with Dela AI");
    ok(t.includes("New playbook") && t.includes("Import a guide") && t.includes("Record a process") && t.includes("It goes in Billing & finance."), "New playbook offers three ways and names the area it goes in");
    ok((await active(p)).id === "lib2-page-h", "the focus moves to the page heading");
    await p.screenshot({ path: path.join(SHOTS, "library-areas-new.png"), fullPage: true });
    await $(p, "#lib2-import").click();
    t = await waitFor(p, "From a file or text you already have");
    ok(t.includes("Import a guide"), "Import a guide offers a file or text");
    await click(p, "Other ways to start");
    await waitFor(p, "Record a process");
    await click(p, "Back to Library");
    await waitSel(p, ".lib2-area");
    ok((await active(p)).id === "lib2-new", "back from New playbook puts the focus on New playbook");

    // ---------- A playbook's Area: save, keep after reload, stale ----------
    await $(p, '.lib2-area[data-area="billing"]').click();
    await $(p, "#lib2-st-draft").click();
    await $(p, `.lib2-row[data-id="${invoice}"]`).click();
    await waitSel(p, "#lib2-area");
    ok(await dela(p).getByLabel("Area", { exact: true }).count() >= 1 && await $(p, "#lib2-area").inputValue() === "billing", "the Area box shows the playbook's area");
    await p.screenshot({ path: path.join(SHOTS, "library-areas-detail.png"), fullPage: true });
    await $(p, "#lib2-area").selectOption("firm_operations");
    await p.waitForFunction(() => { const s = document.querySelector(".dela-host").shadowRoot.querySelector("#lib2-area-say"); return s && s.textContent === "Area saved"; });
    ok((await sql(`select area_key from playbooks where id = '${invoice}'`))[0].area_key === "firm_operations", "the area is saved");
    ok((await active(p)).id === "lib2-area", "the focus stays on Area");
    await p.reload();
    await text(p);
    await waitSel(p, ".lib2-area");
    await $(p, '.lib2-area[data-area="firm_operations"]').click();
    await $(p, "#lib2-st-draft").click();
    await $(p, `.lib2-row[data-id="${invoice}"]`).click();
    await waitSel(p, "#lib2-area");
    ok(await $(p, "#lib2-area").inputValue() === "firm_operations", "after a reload the playbook shows the saved area");
    // Someone else moves it while the page is open
    await sql(`update playbooks set area_key = 'billing', updated_at = clock_timestamp() where id = '${invoice}'; select 1`);
    await $(p, "#lib2-area").selectOption("client_intake");
    t = await waitFor(p, "Someone changed this a moment ago.");
    ok(await $(p, "#lib2-area").inputValue() === "billing", "stale: the saved value is shown again");
    ok(await $(p, "#lib2-area").getAttribute("aria-invalid") === "true" && await $(p, "#lib2-area").getAttribute("aria-describedby") === "lib2-area-err", "stale: the box is marked and described by the message");
    ok((await sql(`select area_key from playbooks where id = '${invoice}'`))[0].area_key === "billing", "stale: nothing was overwritten");
    await $(p, "#lib2-area").selectOption("client_intake");
    await p.waitForFunction(() => { const s = document.querySelector(".dela-host").shadowRoot.querySelector("#lib2-area-say"); return s && s.textContent === "Area saved"; });
    ok(await dela(p).locator("#lib2-area-err:visible").count() === 0 && (await sql(`select area_key from playbooks where id = '${invoice}'`))[0].area_key === "client_intake", "the next change goes from the saved value");
    await $(p, "#lib2-crumb-lib").click();
    await waitSel(p, "#lib2-main");

    // ---------- Approve needs an area ----------
    await $(p, '.lib2-area[data-area="none"]').click();
    await $(p, "#lib2-st-draft").click();
    await $(p, `.lib2-row[data-id="${visa}"]`).click();
    await waitSel(p, "#lib2-area");
    ok(await $(p, "#lib2-area").inputValue() === "", "a playbook with no area shows Choose an area");
    await click(p, "Approve");
    await waitSel(p, "#lib2-approve-err");
    ok((await $(p, "#lib2-approve-err").innerText()) === "Choose an area for this playbook before it is approved.", "approve without an area: the message by the button");
    await p.waitForTimeout(100);
    ok((await active(p)).id === "lib2-area", "approve without an area: the focus moves to Area");
    ok((await sql(`select status from playbooks where id = '${visa}'`))[0].status === "draft", "the playbook stays a draft");
    await $(p, "#lib2-area").selectOption("client_intake");
    await p.waitForFunction(() => { const s = document.querySelector(".dela-host").shadowRoot.querySelector("#lib2-area-say"); return s && s.textContent === "Area saved"; });
    ok(await dela(p).locator("#lib2-approve-err").count() === 0, "choosing an area clears the message");
    await click(p, "Approve");
    const end = Date.now() + 8000;
    while (Date.now() < end && (await sql(`select status from playbooks where id = '${visa}'`))[0].status !== "approved") await p.waitForTimeout(200);
    ok((await sql(`select status from playbooks where id = '${visa}'`))[0].status === "approved", "with an area the playbook is approved");
    // The way back must be there after an approval: a missing "Library" link fails the test
    await waitSel(p, "#lib2-crumb-lib");
    await $(p, "#lib2-crumb-lib").click();
    await waitSel(p, "#lib2-main");

    // ---------- Keyboard: Tab from the status buttons to a row, Enter opens it ----------
    await $(p, '.lib2-area[data-area="all"]').click();
    await $(p, "#lib2-st-review").click();
    await $(p, "#lib2-st-review").focus();
    await p.keyboard.press("Tab");
    let a = await active(p);
    ok(a.cls === "lib2-row", "Tab from the status buttons reaches the first row");
    await p.keyboard.press("Enter");
    await waitSel(p, "#lib2-crumb-lib");
    ok(true, "Enter opens the row");
    await $(p, "#lib2-crumb-lib").click();
    await waitSel(p, "#lib2-main");

    // ---------- Files tab keeps the area ----------
    await $(p, '.lib2-area[data-area="client_intake"]').click();
    await $(p, "#lib2-tab-files").click();
    t = await waitFor(p, "Visa matter intake checklist.pdf");
    ok(await $(p, "#lib2-tab-files").getAttribute("aria-current") === "page" && await $(p, '.lib2-area[data-area="client_intake"]').getAttribute("aria-current") === "true", "the Files tab keeps the area");
    ok(t.includes("Blank forms, examples, and recordings.") && !t.includes("Invoice example.docx") && t.includes("Add files") && t.includes("Storage and Trash"), "Files: the line, only this area's files, Add files and Storage and Trash");
    ok((await $(p, `.lib2-row[data-id="${fileId}"]`).innerText()).includes("PDF"), "a file row shows its type");
    await p.screenshot({ path: path.join(SHOTS, "library-areas-files.png"), fullPage: true });
    await $(p, "#lib2-add-files").click();
    ok(await dela(p).locator("#lib2-upload").count() === 1 && await $(p, "#lib2-add-files").getAttribute("aria-expanded") === "true", "Add files opens the upload card");
    await $(p, "#lib2-add-files").click();
    await $(p, `.lib2-row[data-id="${fileId}"]`).click();
    await waitSel(p, "#lib2-file-area");
    ok(await $(p, "#lib2-file-area").inputValue() === "client_intake", "a file shows its area");
    await $(p, "#lib2-file-area").selectOption("billing");
    await until(async () => (await sql(`select area_key from files where id = '${fileId}'`))[0].area_key === "billing");
    ok((await sql(`select area_key from files where id = '${fileId}'`))[0].area_key === "billing", "a file's area is saved");
    await $(p, "#lib2-file-area").selectOption("client_intake");
    await until(async () => (await sql(`select area_key from files where id = '${fileId}'`))[0].area_key === "client_intake");
    await click(p, "Back to Library");
    await waitSel(p, ".lib2-area");
    ok((await active(p)).data === fileId, "back from a file: the focus is on its row");
    await $(p, "#lib2-tab-playbooks").click();

    // ---------- Narrow widths: the area list becomes one labelled choice ----------
    for (const w of [400, 320]) {
      await p.setViewportSize({ width: w, height: 800 });
      await p.waitForTimeout(250);
      ok(await $(p, "#lib2-area-pick").isVisible() && !(await $(p, ".lib2-rail").isVisible()), w + "px: the Area choice replaces the list");
      ok(await dela(p).getByLabel("Area", { exact: true }).first().isVisible(), w + "px: the choice is labelled Area");
      const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(over <= 0, w + "px: no sideways scrolling (" + over + ")");
      await p.screenshot({ path: path.join(SHOTS, "library-areas-" + w + ".png"), fullPage: true });
    }
    // Step 113: the narrow choice also offers only areas that hold something on this tab
    await $(p, "#lib2-area-pick").selectOption("all");
    ok(await p.evaluate(() => ![].some.call(document.querySelector(".dela-host").shadowRoot.querySelectorAll("#lib2-area-pick option"), (o) => o.value === "discovery_litigation")), "the narrow choice leaves out an empty area");
    await $(p, "#lib2-area-pick").selectOption("client_intake");
    ok(await $(p, "#lib2-area-pick").inputValue() === "client_intake" && (await $(p, "#lib2-list-h").innerText()) === "Client intake & engagement", "the narrow choice changes the area");
    await p.setViewportSize({ width: 1200, height: 900 });
    await $(p, '.lib2-area[data-area="all"]').click();

    // ---------- Accessibility rules ----------
    const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
    const axe = async (page, sel, what) => {
      if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
      const v = await page.evaluate(async (s) => {
        const r = await window.axe.run({ include: [[".dela-host", s]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
        return r.violations.map((x) => x.id + " (" + x.impact + "): " + x.nodes.slice(0, 3).map((n) => n.target.join(" ") + " [" + (n.failureSummary || "").split("\n").slice(1, 3).join("; ").slice(0, 160) + "]").join(" || "));
      }, sel);
      ok(v.length === 0, "accessibility rules pass on " + what + (v.length ? ": " + v.join(" ### ") : ""));
    };
    await axe(p, "#lib2", "the Library");
    await dela(p).getByLabel("Search playbooks and files", { exact: true }).fill("visa");
    await waitFor(p, "Search results");
    await axe(p, "#lib2", "search results");
    await click(p, "Clear search");

    // ---------- Library settings: Areas ----------
    await $(p, "#lib2-settings").click();
    await waitSel(p, "#lib2-areas-card");
    t = await $(p, "#lib2-areas-card").innerText();
    ok(t.includes("Client intake") && t.includes("Billing") && t.includes("Used by"), "Library settings has Areas with how much uses each");
    ok(t.includes("HR & training") && t.includes("Risk & compliance") && t.includes("Transactions & closings") && !(await $(p, "#lib2-on-people_training").isChecked()), "the Areas card lists the whole catalog, with the areas this firm turned off unticked");
    await p.screenshot({ path: path.join(SHOTS, "library-areas-settings.png"), fullPage: true });
    await $(p, "#lib2-on-billing").uncheck();
    await p.waitForFunction(() => { const c = document.querySelector(".dela-host").shadowRoot.querySelector("#lib2-areas-card"); return c && c.innerText.includes("still use this area"); });
    ok(true, "turning off a used area says what still uses it");
    ok((await sql(`select enabled from library_org_areas where org_id = '${ids.org}' and area_key = 'billing'`))[0].enabled === false, "Billing is off");
    for (const k of ["matter_management", "firm_operations"]) { await $(p, "#lib2-on-" + k).uncheck(); await until(async () => (await sql(`select enabled from library_org_areas where org_id = '${ids.org}' and area_key = '${k}'`)).some((r) => r.enabled === false)); }
    await $(p, "#lib2-on-client_intake").uncheck();
    await waitSel(p, "#lib2-on-err-client_intake:not([hidden])");
    ok((await $(p, "#lib2-on-err-client_intake").innerText()).includes("Keep at least one area turned on."), "the last area cannot be turned off");
    ok(await $(p, "#lib2-on-client_intake").isChecked() && await $(p, "#lib2-on-client_intake").getAttribute("aria-invalid") === "true", "the box stays on and is marked");
    for (const k of ["matter_management", "firm_operations"]) { await $(p, "#lib2-on-" + k).check(); await until(async () => (await sql(`select enabled from library_org_areas where org_id = '${ids.org}' and area_key = '${k}'`)).some((r) => r.enabled === true)); }
    await p.reload();
    await text(p);
    t = await waitFor(p, "Browse by area");
    ok(t.includes("Billing") && t.includes("Turned off"), "an area turned off that playbooks or files use stays in the list, marked Turned off");
    await sql(`delete from library_org_areas where org_id = '${ids.org}'; select 1`);
    // ---------- Step 113: a firm with nothing saved has the twelve areas, in order, everywhere ----------
    const TWELVE = ["Client intake & engagement", "Matter management", "Legal research & drafting", "Billing & finance", "Firm operations", "HR & training", "Marketing & business development", "IT & systems", "Discovery & litigation", "Filings & deadlines", "Transactions & closings", "Risk & compliance"];
    await p.reload();
    await text(p);
    await waitFor(p, "Browse by area");
    const KEYS = ["client_intake", "matter_management", "legal_research_drafting", "billing", "firm_operations", "people_training", "marketing", "technology_security", "discovery_litigation", "filings_deadlines", "transactions_closings", "risk_compliance"];
    const railKeys = () => p.evaluate(() => [].map.call(document.querySelector(".dela-host").shadowRoot.querySelectorAll(".lib2-area[data-area]"), (b) => b.getAttribute("data-area")).filter((k) => k !== "all" && k !== "none"));
    const usedNow = (await sql(`select distinct area_key k from playbooks where org_id = '${ids.org}' and status not in ('trash', 'archived') and area_key is not null`)).map((r) => r.k);
    let rail = await railKeys();
    ok(rail.length > 0 && JSON.stringify(rail) === JSON.stringify(KEYS.filter((k) => usedNow.includes(k))), "Browse by area on the Playbooks tab lists only the areas that hold a playbook, in catalog order: " + rail.join(","));
    t = await $(p, ".lib2-rail").innerText();
    ok(!t.includes("Discovery & litigation") && !t.includes("HR & training"), "an area that is on but empty is not in the list");
    ok(!(await text(p)).includes("&amp;"), "the & in a name is shown as written");
    // Every area is still offered where an area is chosen: Library settings lists the twelve, all on
    await $(p, "#lib2-settings").click();
    await waitSel(p, "#lib2-areas-card");
    t = await $(p, "#lib2-areas-card").innerText();
    for (const a of TWELVE) ok(t.includes(a), "Library settings lists " + a);
    ok((await p.evaluate((keys) => keys.every((k) => { const c = document.querySelector(".dela-host").shadowRoot.querySelector("#lib2-on-" + k); return c && c.checked; }), KEYS)), "all twelve are on for a firm with nothing saved");
    // A playbook moved into an empty area brings that area into the list
    await sql(`update playbooks set area_key = 'discovery_litigation' where id = (select id from playbooks where org_id = '${ids.org}' and status not in ('trash', 'archived') and area_key = 'client_intake' order by created_at limit 1); select 1`);
    await p.reload();
    await text(p);
    await waitFor(p, "Browse by area");
    rail = await railKeys();
    ok(rail.includes("discovery_litigation") && (await $(p, ".lib2-rail").innerText()).includes("Discovery & litigation"), "an area appears in the list once a playbook is in it: " + rail.join(","));
    await sql(`update playbooks set area_key = 'client_intake' where org_id = '${ids.org}' and area_key = 'discovery_litigation'; select 1`);
    await p.reload();
    await text(p);
    await waitFor(p, "Browse by area");
    await p.screenshot({ path: path.join(SHOTS, "library-twelve-areas.png"), fullPage: true });
    await s.ctx.close();

    // ---------- Dark ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library", { colorScheme: "dark" }); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await p.screenshot({ path: path.join(SHOTS, "library-areas-dark.png"), fullPage: true });
    await axe(p, "#lib2", "the Library in dark mode");
    await $(p, `.lib2-row[data-id="${conflict}"]`).click();
    await waitSel(p, "#lib2-crumb-lib");
    await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(SHOTS, "library-areas-detail-dark.png"), fullPage: true });
    await s.ctx.close();

    // ---------- Fix (review 2026-12-08): a timed file refresh does not wipe the upload form ----------
    const scanning = (await sql(`insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, check_state, uploaded_by, side, request_id, no_client_info_ticked_at, area_key)
      values ('${ids.org}', gen_random_uuid(), 1, true, 'Scanning now.pdf', 'pdf', 1024, 'la/' || gen_random_uuid(), 'checking', 'clear', '${ids.att}', 'attorney', 'la-f3', now(), null) returning id`))[0].id;
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, "#lib2-tab-files").click();
    await waitFor(p, "Scanning now.pdf");
    let fileAsks = 0;
    p.on("request", (r) => { if (/\/files(\?|$)/.test(new URL(r.url()).pathname + new URL(r.url()).search) && r.method() === "GET") fileAsks++; });
    await $(p, "#lib2-add-files").click();
    await $(p, "#dela-no-client").check();
    // One 4-second timer: 2 reads in 9 seconds on a quiet machine. A second timer would give 4 or more.
    await p.waitForTimeout(9000);
    ok(fileAsks >= 1 && fileAsks <= 3, "the files are looked at again while one is being checked, by one timer (" + fileAsks + " reads in 9 seconds)");
    ok(await dela(p).locator("#lib2-upload").count() === 1 && await $(p, "#dela-no-client").isChecked(), "the upload form stays open with its tick after a refresh");
    await sql(`update files set status = 'ready' where id = '${scanning}'; select 1`);
    await s.ctx.close();

    // ---------- Fix (review 2026-12-08): "New playbook" with an area chosen starts the playbook in that area ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, '.lib2-area[data-area="firm_operations"]').click();
    await $(p, "#lib2-new").click();
    await $(p, "#lib2-draft").click();
    await waitFor(p, "I know which type I want");
    await click(p, "I know which type I want");
    await waitFor(p, "Pick what to build");
    await dela(p).getByRole("button", { name: /^SOP/ }).first().click();
    await waitFor(p, "About this process");
    await dela(p).getByLabel("Process name").fill("Send the monthly statements");
    await click(p, "Draft it with Dela AI");
    let end2 = Date.now() + 20000, made = [];
    while (Date.now() < end2) { made = await sql("select area_key, area_method from playbooks where title = 'Send the monthly statements' and org_id = '" + ids.org + "'"); if (made.length && made[0].area_key) break; await p.waitForTimeout(400); }
    ok(made.length === 1 && made[0].area_key === "firm_operations" && made[0].area_method === "carried", "a playbook started with Firm operations chosen goes into Firm operations (" + JSON.stringify(made) + ")");
    await s.ctx.close();

    // ---------- The Ask DELA pages (new layout and workspace switches) ----------
    await sql(`update feature_switches set state = 'everyone' where key in ${NLKEYS}; select 1`);
    // Fix (review 2026-12-08): leaving the Library ends the "New playbook" flow; opening another playbook later does not get the area
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, '.lib2-area[data-area="firm_operations"]').click();
    await $(p, "#lib2-new").click();
    await $(p, "#lib2-draft").click();
    await waitFor(p, "I know which type I want");
    const later = await pb("Unrelated later playbook", {}, OLD("Unrelated later playbook"));
    await dela(p).getByRole("button", { name: "Ask Dela AI", exact: true }).first().click();
    await $(p, "#dw-pages").click();
    await dela(p).locator(".dw-item", { hasText: "My playbooks" }).first().click();
    await dela(p).getByRole("button", { name: "Continue Unrelated later playbook", exact: true }).click();
    await waitSel(p, "#lib2-crumb-lib", 15000);
    await p.waitForTimeout(2000);
    ok((await sql(`select area_key from playbooks where id = '${later}'`))[0].area_key === null, "a playbook opened after leaving the Library does not get the area of an earlier New playbook");
    await s.ctx.close();

    // Fix (review 2026-12-08): approving on "Playbook changes" without an area offers "Choose the area", which opens the Area box
    const phones = await pb("Answer the phones", { status: "draft", approved: 1, current: 2 }, OLD("Answer the phones"));
    s = await open(browser, "DELA-App", ATT, `&tab=delegate&ws=changes&doc=${phones}`); p = s.page;
    await waitSel(p, "#dw-chg-approve", 15000);
    await $(p, "#dw-chg-approve").click();
    await $(p, "#dw-chg-approve-yes").click();
    await waitSel(p, "#lib2-choose-area");
    ok((await $(p, "#dw-chg-say").innerText()).includes("Choose an area for this playbook before it is approved.") && (await $(p, "#lib2-choose-area").innerText()) === "Choose the area", "the refusal says why and offers Choose the area");
    ok((await sql(`select status from playbooks where id = '${phones}'`))[0].status === "draft", "the playbook is not approved");
    await $(p, "#lib2-choose-area").click();
    await waitSel(p, "#lib2-area", 15000);
    await p.waitForTimeout(200);
    ok((await active(p)).id === "lib2-area" && (await $(p, "#lib2-area-err").innerText()).includes("Choose an area for this playbook") && (await $(p, "nav.lib2-crumb").innerText()).includes("Answer the phones"), "Choose the area opens the playbook in the Library with the focus on Area");
    await s.ctx.close();
    await sql(`update feature_switches set state = 'off' where key in ${NLKEYS}; select 1`);

    // ---------- 109a AI review item 4: "Choose the area" from the two other places that approve a guide ----------
    // A guide DELA drafts for part of a playbook has no area. Approving it (delegate panel on a document, and the handoff
    // page "Partial Delegation & Dependencies") is refused with needs_area and offers "Choose the area", which opens the
    // guide in the Library with the focus on the Area box.
    const AUKEYS = "('automate_delegate', 'ai_generation', 'handoff_kit', 'flex_gigs')";
    const auBefore = await sql(`select key, state from feature_switches where key in ${AUKEYS}`);
    try {
      await sql(`update feature_switches set state = 'everyone' where key in ${AUKEYS}; select 1`);
      // Approving a guide for a freelancer needs a member who may post gigs: a profile and a checked bar license
      await sql(`insert into member_profiles (person_id, side, body, missing, score) values ('${ids.att}', 'attorney', '{"firm_name":"Areas Legal","practice_areas":["Immigration"]}', '{}', 100) on conflict do nothing;
        insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) select '${ids.att}', 'la-lic', 'TX', 'LA${ATT}', 'LA${ATT}', 'A', 'video', 'verified'
          where not exists (select 1 from licenses where person_id = '${ids.att}' and request_id = 'la-lic');
        select dela_profile_refresh('${ids.att}', 'attorney'); select 1`);
      const ASTEP = (x, o) => Object.assign({ text: x, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } }, o || {});
      const AUDOC = (title) => JSON.stringify({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
        purpose: "Bring a new client in the same way every time.", scope: "Every new client.", trigger: "The engagement letter is signed.", before_you_start: ["Access to Clio"],
        steps: [ASTEP("Send the intake questionnaire."), ASTEP("Send a reminder if it is not back in 2 days."), ASTEP("Log the returned form in the matter."),
          ASTEP("Decide whether the matter needs a second attorney.", { attorney_decides: true, role: "Attorney", raci: { Attorney: "R,A" } })],
        quality_check: ["The form is logged"], done_when: "The form is in the matter.", kpis: [{ name: "Days to intake", target: "2" }] }).replace(/'/g, "''");
      // The delegate panel on a document (the workspace switches off)
      const intake = await pb("Take in a new client", { status: "approved", approved: 1, area: "client_intake" }, AUDOC("Take in a new client"));
      s = await open(browser, "DELA-App", ATT, `&tab=library&pb=${intake}`); p = s.page;
      await waitFor(p, "Dela AI can find steps in this document to automate or hand to a freelancer.", 15000);
      await click(p, "✦ Find what to automate or delegate");
      await waitFor(p, "Delegate these steps", 15000);
      await click(p, "Delegate these steps");
      await waitFor(p, "Draft the SOP for these steps", 10000);
      await click(p, "Draft the SOP for these steps");
      await waitFor(p, "Dela AI drafted the SOP for just these steps.", 20000);
      const guide1 = (await sql(`select id, area_key from playbooks where source_ref = '${intake}' order by created_at desc limit 1`))[0];
      ok(guide1.area_key === null, "the guide Dela AI drafted for part of a playbook has no area yet");
      await click(p, "Approve the SOP");
      await waitSel(p, "#lib2-choose-area", 10000);
      ok((await text(p)).includes("Choose an area for this playbook before it is approved.") && (await $(p, "#lib2-choose-area").innerText()) === "Choose the area" && (await sql(`select status from playbooks where id = '${guide1.id}'`))[0].status !== "approved", "the delegate panel: approval refused with needs_area offers Choose the area, and nothing is approved");
      await $(p, "#lib2-choose-area").click();
      await waitSel(p, "#lib2-area", 15000);
      await p.waitForTimeout(200);
      ok((await active(p)).id === "lib2-area" && (await $(p, "#lib2-area-err").innerText()).includes("Choose an area for this playbook"), "Choose the area from the delegate panel opens the guide in the Library with the focus on Area");
      await s.ctx.close();
      // The handoff page, Partial Delegation & Dependencies (the workspace switches on)
      await sql(`update feature_switches set state = 'everyone' where key in ${NLKEYS}; select 1`);
      const intake2 = await pb("Welcome a new client", { status: "approved", approved: 1, area: "client_intake" }, AUDOC("Welcome a new client"));
      s = await open(browser, "DELA-App", ATT, `&tab=delegate&ws=opportunities&doc=${intake2}`); p = s.page;
      await p.setViewportSize({ width: 1500, height: 950 });
      await waitSel(p, "#dw-opp-find", 15000);
      await $(p, "#dw-opp-find").click();
      await dela(p).getByLabel("Select the task: Collect and log intake forms").waitFor({ timeout: 15000 });
      await dela(p).getByLabel("Select the task: Collect and log intake forms").check();
      await dela(p).locator(".dw-task.on").waitFor({ timeout: 8000 });
      await $(p, "#dw-review-deps").click();
      await waitFor(p, "Handoff summary", 15000);
      await $(p, "#dw-sop-draft").click();
      await waitFor(p, "Dela AI drafted the guide for just these steps.", 20000);
      const guide2 = (await sql(`select sop_id from delegations where playbook_id = '${intake2}' order by created_at desc limit 1`))[0].sop_id;
      await $(p, "#dw-sop-approve").click();
      await $(p, "#dw-sop-approve-yes").click();
      await waitSel(p, "#lib2-choose-area", 10000);
      ok((await $(p, "#dw-hand-say").innerText()).includes("Choose an area for this playbook before it is approved.") && (await $(p, "#lib2-choose-area").innerText()) === "Choose the area" && (await sql(`select status from playbooks where id = '${guide2}'`))[0].status !== "approved", "the handoff page: approval refused with needs_area offers Choose the area, and nothing is approved");
      await $(p, "#lib2-choose-area").click();
      await waitSel(p, "#lib2-area", 15000);
      await p.waitForTimeout(200);
      ok((await active(p)).id === "lib2-area" && (await $(p, "#lib2-area-err").innerText()).includes("Choose an area for this playbook"), "Choose the area from the handoff page opens the guide in the Library with the focus on Area");
      await s.ctx.close();
      await sql(`update feature_switches set state = 'off' where key in ${NLKEYS}; select 1`);
    } finally {
      for (const r of auBefore) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    }

    // ---------- An editor: Needs an area and New playbook ----------
    s = await open(browser, "DELA-App", ED, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    if (await dela(p).locator("#lib2-lib").count()) { await $(p, "#lib2-lib").selectOption(ids.org); await p.waitForTimeout(800); await waitSel(p, ".lib2-area"); }
    t = await text(p);
    ok(t.includes("Needs an area") && await dela(p).locator("#lib2-new").count() === 1, "an editor sees Needs an area and New playbook");
    // Fix (review 2026-12-08): files belong to the member's own firm; another firm's Library does not show them as its own
    await $(p, "#lib2-tab-files").click();
    await waitSel(p, "#lib2-files-elsewhere");
    ok((await $(p, "#lib2-files-elsewhere").innerText()).includes("Files belong to your own firm. Switch to your own Library to see them.") && await dela(p).locator("#lib2-add-files").count() === 0, "another firm's Library: the Files tab says files belong to your own firm");
    await dela(p).getByLabel("Search playbooks and files", { exact: true }).fill("visa");
    t = await waitFor(p, "Search results");
    ok(t.includes("Visa petition checklist") && await dela(p).locator("#lib2-res-files").count() === 0, "another firm's Library: search shows playbooks only");
    await s.ctx.close();

    // ---------- A reader: no Needs an area, no New playbook, the area as text ----------
    const greet = await pb("Greet visitors", { status: "approved", approved: 1 }, OLD("Greet visitors"));
    s = await open(browser, "DELA-App", RD, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    if (await dela(p).locator("#lib2-lib").count()) { await $(p, "#lib2-lib").selectOption(ids.org); await p.waitForTimeout(800); await waitSel(p, ".lib2-area"); }
    t = await text(p);
    ok(t.includes("Run a conflict check") && !t.includes("Needs an area") && await dela(p).locator("#lib2-new").count() === 0, "a reader has no Needs an area and no New playbook");
    ok(await dela(p).locator("#lib2-st-review").count() === 1 && await chipN(p, "review") === 0, "a reader has nothing to review");
    await $(p, `.lib2-row[data-id="${conflict}"]`).click();
    await waitSel(p, "#lib2-arealine");
    ok(await dela(p).locator("#lib2-area").count() === 0 && (await $(p, "#lib2-arealine").innerText()).includes("Client intake"), "a reader sees the area as text");
    // Fix (review 2026-12-08): a playbook with no area shows a reader no "Needs an area" link (that view is for editors).
    // Opened right after an approved document: the older-format page opens on Read instead of failing back to the list.
    await $(p, "#lib2-crumb-lib").click();
    await waitSel(p, `.lib2-row[data-id="${greet}"]`);
    await $(p, `.lib2-row[data-id="${greet}"]`).click();
    await waitSel(p, "#lib2-arealine");
    ok(await dela(p).locator("#lib2-crumb-area").count() === 0 && !(await $(p, "nav.lib2-crumb").innerText()).includes("Needs an area"), "a reader's breadcrumb for a playbook with no area has no area part");
    await s.ctx.close();

    // ---------- Fix (Stacey 2026-12-10): an approved version in the older format still opens from Ready to use ----------
    // Its draft was the copy moved to the current format. No approved version came at all, so the row under Ready to use
    // opened on "Draft, not approved" with no way to the version in use.
    const welcome = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, lifecycle, blocking, area_key, area_method, next_review_at)
      values ('${ids.org}', 'Greet a returning client', 'draft', 2, 1, 100, 'Greet a returning client', '${ids.att}', 'sop', 'INT', 0, 'client_intake', 'manual', '2099-01-01') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${welcome}', 1, '${OLD("Greet a returning client")}', '${ids.att}'), ('${welcome}', 2, '${DOC("Greet a returning client")}', '${ids.att}'); select 1`);
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitSel(p, `.lib2-row[data-id="${welcome}"]`);
    ok((await $(p, `.lib2-row[data-id="${welcome}"] .lib2-badge`).innerText()) === "Ready to use", "the playbook is listed under Ready to use");
    await $(p, `.lib2-row[data-id="${welcome}"]`).click();
    t = await waitFor(p, "Approved version 1");
    ok(t.includes("This approved version is in Dela AI's older format.") && t.includes("Open the file.") && !t.includes("Open the database."), "an older-format approved version shows its own words, not the draft's");
    ok(!t.includes("Draft, not approved") && !t.includes("Export the approved version:"), "the approved page is not marked as a draft and offers no export of the older format");
    ok(!t.includes("Quality notes (") && (await dela(p).locator(".badge.ready", { hasText: "Approved" }).count()) >= 1, "it is marked Approved, without the draft's quality notes");
    ok(await dela(p).locator("#approved-body .card").count() >= 1 && await dela(p).locator("#approved-body button").count() === 0, "the older-format approved version is read-only: no Comment or edit buttons in it");
    await p.screenshot({ path: path.join(SHOTS, "library-areas-approved-older.png"), fullPage: true });
    await dela(p).getByRole("button", { name: "Open the draft", exact: true }).click();
    t = await waitFor(p, "Draft, not approved");
    ok(t.includes("The approved version 1 stays in use until this one is approved.") && t.includes("View the approved version"), "the draft names the version in use and links to it");
    await dela(p).getByRole("button", { name: "View the approved version", exact: true }).click();
    await waitFor(p, "This approved version is in Dela AI's older format.");
    await s.ctx.close();

    // ---------- Step 109e: four Library fixes (docs/briefs/step-109e-library-fixes.md) ----------
    const aiBefore = await sql("select key, state from feature_switches where key = 'ai_generation'");
    try {
      await sql("update feature_switches set state = 'everyone' where key = 'ai_generation'; select 1");
      await sql(`update library_invites set status = 'canceled' where org_id = '${ids.org}' and status = 'sent'; select 1`);
      s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
      await waitFor(p, "Browse by area", 15000);
      let missCalls = 0;
      p.on("request", (r) => { if (r.url().includes("/playbooks/missing")) missCalls++; });
      // (b) One section open at a time: Recordings, then "What am I missing?", then Recordings again
      await $(p, "#lib2-rec").click();
      await waitSel(p, ".rec-card");
      ok(await $(p, "#lib2-rec").getAttribute("aria-expanded") === "true" && await $(p, "#lib2-miss").getAttribute("aria-expanded") === "false", "Recordings opens");
      await $(p, "#lib2-miss").click();
      await waitFor(p, "Documents firms like yours often have", 15000);
      ok(await dela(p).locator(".rec-card").count() === 0 && await $(p, "#lib2-rec").getAttribute("aria-expanded") === "false" && await $(p, "#lib2-miss").getAttribute("aria-expanded") === "true", "opening What am I missing? closes Recordings");
      // (a) At most 5 suggestions, each with "Start a draft"
      const rowsN = await dela(p).locator("#lib2-miss-card li").count();
      const drafts = await dela(p).locator("#lib2-miss-card li").getByRole("button", { name: "Start a draft", exact: true }).count();
      ok(rowsN === 5 && drafts === 5, "five suggestions (Dela AI answered seven), each with Start a draft (" + rowsN + ", " + drafts + ")");
      ok(await dela(p).locator("#lib2-miss-card").getByRole("button", { name: "Ask again", exact: true }).count() === 1 && await dela(p).locator("#lib2-miss-card").getByRole("button", { name: "Close", exact: true }).count() === 0, "the section has Ask again and no Close button");
      await $(p, "#lib2-rec").click();
      await waitSel(p, ".rec-card");
      ok(await dela(p).locator("#lib2-miss-card").count() === 0 && await $(p, "#lib2-miss").getAttribute("aria-expanded") === "false", "opening Recordings closes What am I missing?");
      await $(p, "#lib2-miss").click();
      await waitSel(p, "#lib2-miss-card li");
      ok(missCalls === 1, "opening it again shows the same answer without asking Dela AI again (" + missCalls + " asks)");
      await $(p, "#lib2-miss").click();
      await p.waitForTimeout(200);
      ok(await dela(p).locator("#lib2-miss-card").count() === 0 && await dela(p).locator(".rec-card").count() === 0 && await $(p, "#lib2-miss").getAttribute("aria-expanded") === "false", "clicking it again closes it");
      await $(p, "#lib2-miss").click();
      await waitSel(p, "#lib2-miss-card li");
      await p.screenshot({ path: path.join(SHOTS, "library-109e-missing.png"), fullPage: true });
      await $(p, "#lib2-miss-again").click();
      await waitSel(p, "#lib2-miss-card li", 15000);
      ok(missCalls === 2, "Ask again asks Dela AI for a fresh answer");
      await dela(p).locator("#lib2-miss-card li", { hasText: "Engagement letter and scope confirmation" }).getByRole("button", { name: "Start a draft", exact: true }).click();
      const what = dela(p).getByLabel("What would you like to document?", { exact: true }).first();
      await what.waitFor({ timeout: 15000 });
      ok(await what.inputValue() === "Engagement letter and scope confirmation: A family law firm usually documents how it confirms representation terms, fees, and the exact scope of work before starting a matter.", "Start a draft opens the drafting screen with the suggestion filled in");
      ok(missCalls === 2 && (await text(p)).includes("I know which type I want") && !(await text(p)).includes("Dela AI suggests:"), "nothing more was asked: the member clicks Next when ready");
      await p.screenshot({ path: path.join(SHOTS, "library-109e-start-draft.png"), fullPage: true });
      await click(p, "← Library");
      await waitFor(p, "Browse by area", 15000);

      // (c) Library settings: Invite someone (no member number anywhere)
      await $(p, "#lib2-settings").click();
      await waitSel(p, "#lib-inv-email");
      t = await dela(p).locator(".drawer").innerText();
      ok(t.includes("Invite someone") && t.includes("Email address") && t.includes("Role") && !t.includes("BD member ID") && !t.includes("member ID"), "Library settings: Invite someone with Email address, and no BD member ID");
      ok(await dela(p).getByLabel("Email address", { exact: true }).count() === 1 && await dela(p).getByLabel("Role", { exact: true }).count() === 1, "the boxes have visible labels");
      await dela(p).getByLabel("Email address", { exact: true }).fill("not an email");
      await $(p, "#lib-inv-role").selectOption("viewer");
      await $(p, "#lib-inv-send").click();
      await waitSel(p, "#lib-inv-err:not([hidden])");
      ok((await $(p, "#lib-inv-err").innerText()) === "That does not look like an email address.", "a bad address says so");
      await dela(p).getByLabel("Email address", { exact: true }).fill("new.person@example.com");
      await $(p, "#lib-inv-role").selectOption("viewer");
      await $(p, "#lib-inv-send").click();
      await waitSel(p, "#lib-inv-sent", 15000);
      t = await dela(p).locator(".drawer").innerText();
      ok(t.includes("Invitation sent to new.person@example.com.") && t.includes("Invitations waiting") && t.includes("new.person@example.com · Viewer · expires"), "sent: the link and Invitations waiting show");
      ok((await $(p, "#lib-inv-link").inputValue()).includes("/dela?tab=library&lib_invite="), "the invite link can be copied by hand");
      ok(await dela(p).locator("#lib-inv-sent").getByRole("button", { name: "Copy invite link", exact: true }).count() === 1, "with a Copy invite link button");
      const sentRow = (await sql(`select id, token_hash, status from library_invites where org_id = '${ids.org}' and email = 'new.person@example.com' and status = 'sent'`))[0];
      ok(sentRow && !(await $(p, "#lib-inv-link").inputValue()).includes(sentRow.token_hash), "the database keeps only the link's hash");
      await p.screenshot({ path: path.join(SHOTS, "library-109e-invite.png"), fullPage: true });
      await dela(p).locator(`#lib-inv-waiting li[data-id="${sentRow.id}"]`).getByRole("button", { name: "Cancel invite", exact: true }).click();
      await waitFor(p, "Invitation canceled");
      await waitSel(p, "#lib-inv-email");
      ok(await dela(p).locator(`#lib-inv-waiting li[data-id="${sentRow.id}"]`).count() === 0 && (await sql(`select status from library_invites where id = '${sentRow.id}'`))[0].status === "canceled", "Cancel invite removes the row");
      await s.ctx.close();

      // (d) The invitation link: a "Library invitation" card for the invited member, Accept, and the address is cleaned
      const IV = 4533, tok = "pwInviteToken" + "x".repeat(30);
      await sql(`insert into people (bd_member_id, display_name, email) values (${IV}, 'Ivo Invited', '${IV}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${IV}), 'attorney', 'att_pro', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${IV}, 'access' where not exists (select 1 from access_list where bd_member_id = ${IV} and channel = 'access' and revoked_at is null);
        insert into library_invites (org_id, email, role, guest, token_hash, invited_by, expires_at)
          values ('${ids.org}', 'someone@example.com', 'viewer', true, encode(digest('dela-verify:libinv:${tok}', 'sha256'), 'hex'), '${ids.att}', now() + interval '3 days'); select 1`);
      s = await open(browser, "DELA-App", IV, "&tab=library&lib_invite=" + tok); p = s.page;
      await waitSel(p, "#lib-invite", 15000);
      t = await $(p, "#lib-invite").innerText();
      await waitFor(p, "invited you to its Library as Viewer");
      t = await $(p, "#lib-invite").innerText();
      const inviter = (await sql(`select display_name from people where bd_member_id = ${ATT}`))[0].display_name;
      ok(t.includes("Library invitation") && t.includes("invited you to its Library as Viewer. Invited by " + inviter + "."), "the Library invitation card names the firm, the role and who invited: " + t);
      ok(await dela(p).getByRole("button", { name: "Accept", exact: true }).count() === 1 && await dela(p).getByRole("button", { name: "Decline", exact: true }).count() === 1, "with Accept and Decline");
      await click(p, "Accept");
      await waitFor(p, "You now have access");
      ok(!(await p.evaluate(() => location.search)).includes("lib_invite"), "the invitation is gone from the address");
      ok((await sql(`select dela_pb_role((select id from people where bd_member_id = ${IV}), '${ids.org}') r`))[0].r === "viewer", "the member is now a viewer of the firm's Library");
      await waitSel(p, "#lib2", 15000);
      ok(await dela(p).locator("#lib-invite").count() === 0, "the card is gone after answering");
      await s.ctx.close();
      // The same link again: already used
      s = await open(browser, "DELA-App", RD, "&tab=library&lib_invite=" + tok); p = s.page;
      await waitFor(p, "This invitation was already used.", 15000);
      ok(true, "a used link says so");
      await s.ctx.close();
    } finally {
      for (const r of aiBefore) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    }

    console.log(`\n${passed} checks passed`);
  } finally {
    await sql("update feature_switches set state = 'off' where key = 'library_areas'").catch(() => {});
    for (const r of nlBefore) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
