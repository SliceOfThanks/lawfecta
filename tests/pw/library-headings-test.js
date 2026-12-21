// Browser test of step 127 (docs/briefs/step-127-library-headings.md): headings in the Library.
// Switch off: the list looks as before. Switch on: "Select" and "New heading" for editors, a new heading made from the
// panel, playbooks chosen with checkboxes and added in on-screen order, numbered steps, "Move up" and "Move to" from a
// row's handle (keyboard path), drag and drop between rows and onto "Not under a heading", heading options (rename,
// order, remove with the playbooks kept), the status views keep step numbers, the playbook page shows "Step 2 of 3",
// a stale page is refused with the saved order, a reader sees headings without handles or checkboxes, a narrow width.
//   node tests/pw/library-headings-test.js   (with tests/pw/server.ts running)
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
  page.on("dialog", (d) => { throw new Error("no browser pop-up is expected: " + d.message()); });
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
async function until(check, ms) {
  const end = Date.now() + (ms || 8000);
  while (Date.now() < end) { if (await check()) return; await new Promise((r) => setTimeout(r, 150)); }
  throw new Error("FAILED: the change was not saved in time");
}
async function waitSel(page, sel, ms) { await dela(page).locator(sel).first().waitFor({ state: "attached", timeout: ms || 8000 }); }
const $ = (page, sel) => dela(page).locator(sel).first();
const btn = (page, name) => dela(page).getByRole("button", { name, exact: true }).first();
const active = (page) => page.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.activeElement; return a ? { id: a.id, cls: a.className, data: a.getAttribute("data-id"), heading: a.getAttribute("data-heading"), text: a.textContent } : {}; });
// The steps of the heading on screen, in order, as "number title"
const steps = (page, hid) => page.evaluate((hid) => [].map.call(document.querySelector(".dela-host").shadowRoot.querySelectorAll(`.lib2-hgroup[data-heading="${hid}"] .lib2-row`),
  (r) => ((r.querySelector(".lib2-num") || {}).textContent || "-") + " " + r.querySelector(".lib2-title").textContent), hid);
const loose = (page) => page.evaluate(() => [].map.call(document.querySelector(".dela-host").shadowRoot.querySelectorAll(".lib2-loose .lib2-title"), (x) => x.textContent));
const saved = async (hid) => (await sql(`select coalesce(string_agg(p.title, '|' order by i.position), '') t from library_heading_items i join playbooks p on p.id = i.playbook_id where i.heading_id = '${hid}'`))[0].t;
const ATT = 4640, ED = 4641, RD = 4642;
const DOC = (title) => JSON.stringify({ schema: 2, type: "sop", title, lifecycle: "INT", roles: ["Attorney"], steps: [{ text: "Open the database." }], purpose: "Keep it consistent." }).replace(/'/g, "''");

(async () => {
  const browser = await chromium.launch();
  let s, p, t;
  const KEYS = "('new_layout', 'ask_dela_workspace', 'dela_workspace_v2', 'library_areas', 'library_headings', 'document_standard', 'playbook_library', 'profiles', 'approved_view', 'library_workspace', 'file_uploads')";
  const before = await sql(`select key, state from feature_switches where key in ${KEYS}`);
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('document_standard', 'playbook_library', 'profiles', 'approved_view', 'library_workspace', 'file_uploads', 'library_areas')");
    await sql("update feature_switches set state = 'off' where key = 'library_headings'");
    for (const [bd, name] of [[ATT, "Hana Headings"], [ED, "Hugo Editor"], [RD, "Hedy Reader"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), 'attorney', 'att_free', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, (select id from people where bd_member_id = ${ED}) ed, (select id from people where bd_member_id = ${RD}) rd,
      dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`insert into org_members (org_id, person_id, member_role) values ('${ids.org}', '${ids.ed}', 'member'), ('${ids.org}', '${ids.rd}', 'member') on conflict do nothing;
      insert into library_roles (org_id, person_id, role, added_by) values ('${ids.org}', '${ids.ed}', 'editor', '${ids.att}'), ('${ids.org}', '${ids.rd}', 'viewer', '${ids.att}') on conflict do nothing; select 1`);
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"solo","practice_areas":["Family law"],"jurisdictions":"California","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    async function pb(title, c) {
      c = Object.assign({ status: "approved", approved: 1, area: "client_intake", type: "sop" }, c);
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, lifecycle, blocking, area_key, area_method, next_review_at)
        values ('${ids.org}', '${title}', '${c.status}', 1, ${c.approved || "null"}, 100, 'lh-${title}', '${ids.att}', '${c.type}', 'INT', 0, '${c.area}', 'manual', '2099-01-01') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, '${DOC(title)}', '${ids.att}'); select 1`);
      return id;
    }
    const intake = await pb("New client intake checklist", { type: "workflow" });
    const conflict = await pb("Run the conflict check");
    const open_ = await pb("Open a new client matter");
    const policy = await pb("Engagement letter policy", { type: "policy" });
    const draft = await pb("Collect the retainer", { status: "draft", approved: null });

    // ---------- Switch off: the list as before ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    ok(await dela(p).locator("#lib2-new-heading").count() === 0 && await dela(p).locator(".lib2-grip").count() === 0, "switch off: no headings, no handles");
    await s.ctx.close();
    await sql("update feature_switches set state = 'everyone' where key = 'library_headings'");

    // ---------- The administrator makes a heading and adds playbooks with checkboxes ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    ok(await dela(p).locator("#lib2-select").count() === 1 && await dela(p).locator("#lib2-new-heading").count() === 1, "Select and New heading beside the list title");
    ok(await dela(p).locator(".lib2-loose").count() === 0, "no heading yet: no \"Not under a heading\" section");
    await $(p, `.lib2-area[data-area="client_intake"]`).click();
    await btn(p, "New heading").click();
    await waitSel(p, "#lib2-hpanel");
    await until(async () => (await active(p)).id === "lib2-hpanel-h");
    ok(true, "the panel's heading has the focus");
    ok(((await $(p, "#lib2-hnotice").textContent()) || "").includes("Never enter sensitive data"), "the sensitive data notice shows where the heading name is typed");
    await btn(p, "Create heading").click();
    await waitFor(p, "Give the heading a name.");
    ok(true, "a heading needs a name");
    await $(p, "#lib2-hname").fill("New client intake");
    await $(p, "#lib2-hdesc").fill("Run these in order");
    await btn(p, "Create heading").click();
    await waitSel(p, ".lib2-hgroup[data-heading]");
    const h1 = (await sql(`select id from library_headings where org_id = '${ids.org}' and title = 'New client intake'`))[0].id;
    ok((await sql(`select area_key, description from library_headings where id = '${h1}'`))[0].area_key === "client_intake", "the new heading goes in the area on screen");
    t = await text(p);
    ok(t.toLowerCase().includes("new client intake"), "the heading shows");
    ok(t.toLowerCase().includes("not under a heading") && t.includes("No playbooks under this heading yet"), "an empty heading invites playbooks; the rest is under \"Not under a heading\"");

    await btn(p, "Select").click();
    await waitSel(p, "#lib2-selbar");
    ok(await $(p, "#lib2-sel-add").isDisabled(), "nothing selected: Add to a heading is not available");
    // Ticked in this screen order: the conflict check, then the intake checklist (alphabetical rows: Engagement, New client, Open, Run)
    await $(p, `#lib2-sel-${conflict}`).check();
    await $(p, `#lib2-sel-${intake}`).check();
    await $(p, `#lib2-sel-${open_}`).check();
    t = await $(p, "#lib2-selcount").innerText();
    ok(t === "3 selected", "three selected (" + t + ")");
    await btn(p, "Add to a heading").click();
    await until(async () => (await active(p)).id === "lib2-hpanel-h");
    ok(await $(p, `#lib2-hpick-${h1}`).isChecked(), "the existing heading is chosen first");
    await btn(p, "Add 3 playbooks").click();
    await until(async () => (await saved(h1)) !== "");
    ok(await saved(h1) === "New client intake checklist|Open a new client matter|Run the conflict check", "added in the order they appear on screen");
    await waitSel(p, `.lib2-hgroup[data-heading="${h1}"] .lib2-num`);
    ok(JSON.stringify(await steps(p, h1)) === JSON.stringify(["1 New client intake checklist", "2 Open a new client matter", "3 Run the conflict check"]), "numbered steps under the heading");
    ok(JSON.stringify(await loose(p)) === JSON.stringify(["Engagement letter policy"]), "the policy is not under a heading");
    ok(!(await text(p)).includes("3 selected"), "the selection is cleared after adding");

    // ---------- The keyboard path: the handle opens the move choices ----------
    await btn(p, "Done selecting").click();
    // The list redraws without checkboxes; wait for it, so the key goes to the new handle (it failed once in 4 runs)
    await until(async () => await dela(p).locator(".lib2-cb").count() === 0);
    // Fix (GitHub Tests run 50840317601, and 1 of 12 runs here): after its redraw the page puts the focus back on the
    // button that was pressed, a moment later (focusSel waits one turn). When that moment came after the focus() below
    // and before the Enter key, Enter pressed "Select" again and no move choices opened. Wait for the page's own focus.
    await until(async () => (await active(p)).id === "lib2-select");
    await $(p, `.lib2-grip[data-id="${conflict}"]`).focus();
    await p.keyboard.press("Enter");
    await waitSel(p, `#lib2-move-${conflict}`);
    await until(async () => (await active(p)).text === "Move up");
    ok(true, "the first move choice has the focus");
    t = await $(p, `#lib2-move-${conflict}`).innerText();
    ok(t.includes("Move up") && !t.includes("Move down") && t.includes("Take out of heading"), "the last step can move up or out, not down");
    await p.keyboard.press("Enter");
    await until(async () => (await saved(h1)) === "New client intake checklist|Run the conflict check|Open a new client matter");
    await waitFor(p, "Moved to step 2 of 3 in New client intake");
    await until(async () => (await active(p)).data === conflict);
    ok(true, "the focus comes back to the moved row's handle");
    ok(JSON.stringify(await steps(p, h1)) === JSON.stringify(["1 New client intake checklist", "2 Run the conflict check", "3 Open a new client matter"]), "moved up to step 2");
    // Escape closes the choices
    await $(p, `.lib2-grip[data-id="${intake}"]`).click();
    await waitSel(p, `#lib2-move-${intake}`);
    await until(async () => (await active(p)).text === "Move down");
    await p.keyboard.press("Escape");
    await until(async () => await dela(p).locator(`#lib2-move-${intake}`).count() === 0 && (await active(p)).data === intake);
    ok(true, "Escape closes the move choices and keeps the focus on the handle");

    // ---------- Drag and drop ----------
    await $(p, `.lib2-grip[data-id="${open_}"]`).dragTo($(p, `li[data-id="${intake}"]`), { targetPosition: { x: 200, y: 5 } });
    await until(async () => (await saved(h1)) === "Open a new client matter|New client intake checklist|Run the conflict check");
    ok(true, "dragged onto the top half of step 1: it becomes step 1");
    await $(p, `.lib2-grip[data-id="${policy}"]`).dragTo($(p, `li[data-id="${conflict}"]`), { targetPosition: { x: 200, y: 50 } });
    await until(async () => (await saved(h1)) === "Open a new client matter|New client intake checklist|Run the conflict check|Engagement letter policy");
    ok(true, "a playbook dragged from \"Not under a heading\" onto the bottom half of the last step joins the end");
    await $(p, `.lib2-grip[data-id="${policy}"]`).dragTo($(p, ".lib2-loose"));
    await until(async () => (await saved(h1)) === "Open a new client matter|New client intake checklist|Run the conflict check");
    await waitFor(p, "Taken out of the heading");
    ok(JSON.stringify(await loose(p)) === JSON.stringify(["Engagement letter policy"]), "dragged onto \"Not under a heading\": taken out");

    // ---------- Status views keep the step numbers; the draft is a step too ----------
    t = (await sql(`select updated_at::text u from library_headings where id = '${h1}'`))[0].u;
    await sql(`select dela_lib_heading_items_set('${ids.att}', 'attorney', '${ids.org}', '${h1}', array['${open_}', '${intake}', '${draft}', '${conflict}']::uuid[], '${t}'::timestamptz)`);
    await $(p, "#lib2-st-draft").click();
    await $(p, "#lib2-st-ready").click();
    await sql("select 1");
    // The page still has the older list: the next move is refused as stale and the saved order comes back
    await $(p, `.lib2-grip[data-id="${conflict}"]`).click();
    await btn(p, "Move up").click();
    await waitFor(p, "Someone changed this heading a moment ago");
    await until(async () => (await active(p)).id === "lib2-h-err");
    ok(true, "a change from an older page is refused, said at once");
    ok(await saved(h1) === "Open a new client matter|New client intake checklist|Collect the retainer|Run the conflict check", "the saved order is kept");
    ok(JSON.stringify(await steps(p, h1)) === JSON.stringify(["1 Open a new client matter", "2 New client intake checklist", "4 Run the conflict check"]), "the page now shows the saved order; Ready to use keeps the numbers (the draft is step 3)");
    ok((await text(p)).includes("Showing 3 of 4 steps"), "it says that a step is in another view");
    await $(p, "#lib2-st-draft").click();
    await waitSel(p, `.lib2-hgroup[data-heading="${h1}"] .lib2-row[data-id="${draft}"]`);
    ok(JSON.stringify(await steps(p, h1)) === JSON.stringify(["3 Collect the retainer"]), "under Drafts the draft shows as step 3");
    await $(p, "#lib2-st-ready").click();

    // ---------- The playbook page: Step 2 of 4, with the steps before and after ----------
    await $(p, `.lib2-row[data-id="${intake}"]`).click();
    await waitSel(p, "#lib2-stepline");
    t = await $(p, "#lib2-stepline").innerText();
    ok(t.includes("Step 2 of 4 in New client intake") && t.includes("Previous step: Open a new client matter") && t.includes("Next step: Collect the retainer"), "the playbook page shows its place in the heading");
    await $(p, "#lib2-step-prev").click();
    await waitFor(p, "Step 1 of 4 in New client intake");
    ok(true, "Previous step opens step 1");
    await $(p, "#lib2-crumb-lib").click();
    await waitSel(p, ".lib2-hgroup[data-heading]");

    // ---------- Heading options: a second heading, order, rename, remove ----------
    await btn(p, "New heading").click();
    await until(async () => (await active(p)).id === "lib2-hpanel-h");
    await $(p, "#lib2-hname").fill("Matter opening");
    await p.keyboard.press("Enter");
    await until(async () => (await sql(`select count(*)::int n from library_headings where org_id = '${ids.org}' and removed_at is null`))[0].n === 2);
    const h2 = (await sql(`select id from library_headings where title = 'Matter opening' and org_id = '${ids.org}'`))[0].id;
    await waitSel(p, `.lib2-hgroup[data-heading="${h2}"]`);
    await $(p, `.lib2-grip[data-id="${open_}"]`).click();
    await btn(p, "Move to Matter opening").click();
    await until(async () => (await saved(h2)) === "Open a new client matter");
    ok(await saved(h1) === "New client intake checklist|Collect the retainer|Run the conflict check", "moved to the other heading: it left the first one");
    await $(p, `.lib2-hgrip[data-heading="${h2}"]`).click();
    await btn(p, "Move heading up").click();
    await until(async () => (await sql(`select id from library_headings where org_id = '${ids.org}' and removed_at is null order by sort limit 1`))[0].id === h2);
    await until(async () => (await active(p)).heading === h2);
    ok(true, "heading moved up, focus on its handle");
    await $(p, `.lib2-hgrip[data-heading="${h1}"]`).dragTo($(p, `.lib2-hgroup[data-heading="${h2}"]`), { targetPosition: { x: 200, y: 5 } });
    await until(async () => (await sql(`select id from library_headings where org_id = '${ids.org}' and removed_at is null order by sort limit 1`))[0].id === h1);
    ok(true, "a heading dragged onto the top of another goes before it");
    await $(p, `.lib2-hgrip[data-heading="${h1}"]`).click();
    await btn(p, "Rename heading").click();
    await until(async () => (await active(p)).id === "lib2-hpanel-h");
    await $(p, "#lib2-hname").fill("Client intake, step by step");
    await btn(p, "Save heading").click();
    await until(async () => (await sql(`select title from library_headings where id = '${h1}'`))[0].title === "Client intake, step by step");
    await until(async () => (await active(p)).heading === h1);
    ok(true, "renamed, focus on the heading");
    // Folding
    await $(p, `.lib2-hname button[data-heading="${h1}"]`).click();
    ok(await dela(p).locator(`.lib2-hgroup[data-heading="${h1}"] .lib2-row`).count() === 0 && (await $(p, `.lib2-hname button[data-heading="${h1}"]`).getAttribute("aria-expanded")) === "false", "a heading folds");
    await $(p, `.lib2-hname button[data-heading="${h1}"]`).click();
    // Remove Matter opening: an in-page question, no browser pop-up
    await $(p, `.lib2-hgrip[data-heading="${h2}"]`).click();
    await btn(p, "Remove heading").click();
    await waitFor(p, "Its playbooks stay in the Library");
    await btn(p, "Keep it").click();
    ok(await dela(p).locator(`.lib2-hgroup[data-heading="${h2}"]`).count() === 1, "Keep it keeps the heading");
    await $(p, `.lib2-hgrip[data-heading="${h2}"]`).click();
    await btn(p, "Remove heading").click();
    await $(p, "#lib2-hconfirm-yes").click();
    await until(async () => (await sql(`select removed_at is not null r from library_headings where id = '${h2}'`))[0].r === true);
    await waitFor(p, "Its playbooks are still in the Library");
    ok((await loose(p)).includes("Open a new client matter"), "after removing the heading its playbook is under \"Not under a heading\"");
    await p.screenshot({ path: path.join(SHOTS, "library-headings-editor.png"), fullPage: true });

    // ---------- Narrow width: the same controls, no overflow ----------
    await p.setViewportSize({ width: 360, height: 900 });
    await p.waitForTimeout(300);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 1, "no sideways scrolling at 360 pixels (" + over + ")");
    await s.ctx.close();

    // ---------- An editor can change headings too ----------
    s = await open(browser, "DELA-App", ED, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    if (await dela(p).locator("#lib2-lib").count()) { await $(p, "#lib2-lib").selectOption(ids.org); await waitSel(p, ".lib2-hgroup[data-heading]"); }
    ok(await dela(p).locator("#lib2-new-heading").count() === 1 && await dela(p).locator(".lib2-grip").count() > 0, "an editor has the heading controls");
    await s.ctx.close();

    // ---------- A reader: headings and numbers, no handles, no checkboxes, no New heading ----------
    s = await open(browser, "DELA-App", RD, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    if (await dela(p).locator("#lib2-lib").count()) { await $(p, "#lib2-lib").selectOption(ids.org); await waitSel(p, ".lib2-hgroup[data-heading]"); }
    t = await text(p);
    ok(t.toLowerCase().includes("client intake, step by step"), "a reader sees the heading");
    ok(await dela(p).locator(".lib2-num").count() >= 2, "with numbered steps");
    ok(await dela(p).locator(".lib2-grip").count() === 0 && await dela(p).locator("#lib2-select").count() === 0 && await dela(p).locator("#lib2-new-heading").count() === 0, "and no handles, no Select, no New heading");
    ok(await dela(p).locator(".lib2-hzone").count() === 0, "no drop zones for a reader");
    await s.ctx.close();

    console.log(`\n${passed} checks passed`);
  } finally {
    for (const r of before) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
