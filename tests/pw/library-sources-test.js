// Browser test of step 109b (docs/briefs/step-109b-library-ai-area-sources.md): DELA suggests the area, source files by
// area, the Sources card, "Use in a draft" and one search on the server. With library_sources off the 109a Library is
// unchanged. On: "New playbook" has Area first and "Source files (optional)" (suggestions, the limit with unticked boxes
// turned off, "Find more in this area" with search and pages, the area changed after files were chosen and "Restore
// previous area", a file held or moved between choosing and drafting, a limit lowered between choosing and drafting);
// after the draft, what was used and left out; a playbook shows "Suggested by DELA" with DELA's reason, DELA's question
// when it was unsure, "Ask DELA to suggest an area" and a late answer that never replaces a person's choice; a file's page
// offers "Use in a draft" or says why not; the search (short query, text inside playbooks and files, drafts for editors,
// a reader, another firm's Library); keyboard, narrow width, accessibility rules, dark.
//   node tests/pw/library-sources-test.js   (with tests/pw/server.ts running)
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
// What DELA's area stand-in answers (tests/pw/server.ts): "clear:<key>", "unsure:<a>,<b>", "down", with ":<ms>" to wait
async function areaSays(mode) { await fetch(BASE + "/test/area", { method: "POST", body: mode }); }
async function open(browser, widget, uid, query, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1200, height: 900 } }, opts || {}));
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
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { if (pageErr) break; t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  if (pageErr) throw new Error("page error: " + pageErr.message);
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
async function until(check, ms, what) {
  const end = Date.now() + (ms || 8000);
  while (Date.now() < end && !pageErr) { if (await check()) return; await new Promise((r) => setTimeout(r, 150)); }
  if (pageErr) throw new Error("page error: " + pageErr.message);
  throw new Error("FAILED: " + (what || "the change was not saved in time"));
}
// true once the check holds, false when the time is up (for ok(), so a check can really fail)
async function soon(check, ms) {
  const end = Date.now() + (ms || 8000);
  while (Date.now() < end && !pageErr) { if (await check()) return true; await new Promise((r) => setTimeout(r, 150)); }
  return false;
}
async function waitSel(page, sel, ms) { await dela(page).locator(sel).first().waitFor({ state: "attached", timeout: ms || 8000 }); }
const click = (page, name) => dela(page).getByRole("button", { name, exact: true }).first().click();
const $ = (page, sel) => dela(page).locator(sel).first();
const count = (page, sel) => dela(page).locator(sel).count();
const active = (page) => page.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.activeElement; return a ? { id: a.id, cls: a.className, data: a.getAttribute("data-id"), tag: a.tagName } : {}; });
const say = (page, id) => page.evaluate((i) => { const s = document.querySelector(".dela-host").shadowRoot.querySelector("#" + i); return s ? s.textContent : null; }, id);
// The file names in the picker's list (#lib2-src-list) or in "Find more" (#lib2-more-list), with their box state
const picker = (page, list) => page.evaluate((l) => [].map.call(document.querySelector(".dela-host").shadowRoot.querySelectorAll("#" + l + " .lib2-pickrow"), (r) => {
  const cb = r.querySelector("input"); return { name: r.querySelector(".lib2-title").textContent, meta: r.querySelector(".lib2-pickl .lib2-meta").textContent, checked: cb.checked, disabled: cb.disabled };
}), list || "lib2-src-list");
const ATT = 4630, ED = 4631, RD = 4632, OT = 4633;
const DOC = (title, extra) => JSON.stringify(Object.assign({ schema: 2, type: "sop", title, lifecycle: "MAT", roles: ["Attorney"], steps: [{ text: "Open the matter." }], purpose: "Open every matter the same way." }, extra || {})).replace(/'/g, "''");
const SWITCHES = ["document_standard", "playbook_library", "profiles", "approved_view", "library_workspace", "file_uploads", "library_areas", "library_sources", "ai_generation", "new_layout", "ask_dela_workspace", "dela_workspace_v2"];
const SETTINGS = ["library.source_page", "library.source_max"];

(async () => {
  const browser = await chromium.launch();
  let s, p, t;
  const before = await sql(`select key, state from feature_switches where key in (${SWITCHES.map((k) => "'" + k + "'").join(", ")})`);
  const setBefore = await sql(`select key, value from settings where key in (${SETTINGS.map((k) => "'" + k + "'").join(", ")})`);
  const sw = (keys, state) => sql(`update feature_switches set state = '${state}' where key in (${keys.map((k) => "'" + k + "'").join(", ")}); select 1`);
  try {
    await sw(["document_standard", "playbook_library", "profiles", "approved_view", "library_workspace", "file_uploads", "library_areas", "ai_generation"], "everyone");
    await sw(["library_sources", "new_layout", "ask_dela_workspace", "dela_workspace_v2"], "off");
    await areaSays("");
    for (const [bd, name] of [[ATT, "Ada Sources"], [ED, "Eve Sources"], [RD, "Ray Sources"], [OT, "Otto Otherfirm"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), 'attorney', 'att_pro', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, (select id from people where bd_member_id = ${ED}) ed, (select id from people where bd_member_id = ${RD}) rd,
      (select id from people where bd_member_id = ${OT}) ot, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org,
      dela_side_org((select id from people where bd_member_id = ${OT}), 'attorney') org2`))[0];
    await sql(`insert into org_members (org_id, person_id, member_role) values ('${ids.org}', '${ids.ed}', 'member'), ('${ids.org}', '${ids.rd}', 'member') on conflict do nothing;
      insert into library_roles (org_id, person_id, role, added_by) values ('${ids.org}', '${ids.ed}', 'editor', '${ids.att}'), ('${ids.org}', '${ids.rd}', 'viewer', '${ids.att}') on conflict do nothing; select 1`);
    // A run before this one leaves its records: mark them deleted so this run starts clean
    await sql(`update playbooks set status = 'deleted', request_id = request_id || '-' || id where org_id in ('${ids.org}', '${ids.org2}') and status <> 'deleted';
      update files set status = 'deleted', request_id = request_id || '-' || id where org_id in ('${ids.org}', '${ids.org2}') and status <> 'deleted'; select 1`);
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"solo","practice_areas":["Immigration"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    async function pb(title, c, body) {
      c = Object.assign({ status: "draft", approved: null, current: 1, area: null }, c);
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, lifecycle, blocking, area_key, area_method, next_review_at)
        values ('${ids.org}', '${title}', '${c.status}', ${c.current}, ${c.approved || "null"}, 100, 'ls-${title}', '${ids.att}', 'sop', 'MAT', 0,
        ${c.area ? "'" + c.area + "'" : "null"}, ${c.area ? "'manual'" : "null"}, '2099-01-01') returning id`))[0].id;
      for (let v = 1; v <= c.current; v++) await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', ${v}, '${body}', '${ids.att}'); select 1`);
      return id;
    }
    async function file(org, by, name, ext, area, body, status, check) {
      const id = (await sql(`insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, check_state, uploaded_by, side, request_id, no_client_info_ticked_at, area_key, text_chars)
        values ('${org}', gen_random_uuid(), 1, true, '${name}', '${ext}', 2048, 'ls/' || gen_random_uuid(), '${status || "ready"}', '${check || "clear"}', '${by}', 'attorney', 'ls-' || gen_random_uuid(), now(),
        ${area ? "'" + area + "'" : "null"}, ${body ? body.length : 0}) returning id`))[0].id;
      if (body) await sql(`insert into file_texts (file_id, body) values ('${id}', '${body}'); select 1`);
      return id;
    }
    const visaPb = await pb("Open a new visa matter", { status: "approved", approved: 1, area: "matter_management" }, DOC("Open a new visa matter", { steps: [{ text: "Check the zephyrcode on the form." }] }));
    await pb("Visa draft notes", { status: "draft" }, DOC("Visa draft notes"));
    await pb("Old visa memo", { status: "archived", approved: 1, area: "matter_management" }, DOC("Old visa memo"));
    const fGuide = await file(ids.org, ids.att, "Visa matter opening guide.docx", "docx", "matter_management", "Create the matter, then the folder. quasarword inside the guide.");
    const fForm = await file(ids.org, ids.att, "Visa intake form.pdf", "pdf", "matter_management", "Client name, visa type, deadline.");
    await file(ids.org, ids.att, "Matter checklist A.txt", "txt", "matter_management", "Checklist A for matters.");
    await file(ids.org, ids.att, "Matter checklist B.txt", "txt", "matter_management", "Checklist B for matters.");
    await file(ids.org, ids.att, "Matter closing memo.pdf", "pdf", "matter_management", "How to close a matter.");
    const fHeld = await file(ids.org, ids.att, "Held visa notes.pdf", "pdf", "matter_management", "secret notes", "held", "flagged");
    await file(ids.org, ids.att, "Scan without text.pdf", "pdf", "matter_management", null);
    const fBill = await file(ids.org, ids.att, "Billing worksheet.docx", "docx", "billing", "Invoices and time entries.");
    const fLoose = await file(ids.org, ids.att, "Untagged form.pdf", "pdf", null, "A form with no area.");
    await file(ids.org2, ids.ot, "Other firm visa.pdf", "pdf", "matter_management", "Other firm quasarword.");
    const matterUsable = 5;
    const SUGG = Number((await sql("select value from settings where key = 'library.source_suggestions'"))[0].value);
    const MAX = Number((await sql("select value from settings where key = 'library.source_max'"))[0].value);
    ok(SUGG >= 1 && MAX >= 2 && matterUsable > SUGG, "the settings allow the checks below (suggestions " + SUGG + ", most " + MAX + ")");

    // ---------- Switch off: the 109a Library, nothing new, no new requests ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    const newAsks = [];
    p.on("request", (r) => { if (/\/(library\/sources|library\/search|playbooks\/sources|playbooks\/area-suggest)/.test(r.url())) newAsks.push(r.url()); });
    t = await waitFor(p, "Browse by area", 15000);
    ok(await count(p, '.lib2-area[data-area="billing"]') === 0, "step 113: an area with a file and no playbook is not listed on the Playbooks tab");
    await $(p, '.lib2-area[data-area="matter_management"]').click();
    await $(p, "#lib2-new").click();
    t = await waitFor(p, "Draft with Dela AI");
    ok(t.includes("It goes in Matter management.") && await count(p, "#lib2-np") === 0 && !t.includes("Source files (optional)"), "switch off: New playbook is the 109a page, with no source picker");
    await click(p, "Back to Library");
    await dela(p).getByLabel("Search playbooks and files", { exact: true }).fill("quasarword");
    t = await waitFor(p, "Search results");
    ok(t.includes("Nothing matches") && await count(p, "#lib2-drafts") === 0, "switch off: the search is the 109a one (names only), with no drafts box");
    await click(p, "Clear search");
    await $(p, '.lib2-area[data-area="matter_management"]').click();
    await $(p, `.lib2-row[data-id="${visaPb}"]`).click();
    await waitSel(p, "#lib2-arealine");
    // Every request the page makes on opening the playbook is done before the counts below
    await p.waitForLoadState("networkidle");
    ok(await count(p, "#lib2-sources") === 0 && await count(p, "#lib2-area-ai") === 0 && await count(p, "#lib2-ask-dela") === 0, "switch off: a playbook has no Sources card and no Dela AI area words");
    ok(newAsks.length === 0, "switch off: none of the new requests is made (" + newAsks.join(", ") + ")");
    await s.ctx.close();

    // ---------- Switch on: New playbook, Area first, then Source files ----------
    await sw(["library_sources"], "everyone");
    await sql("update settings set value = '2' where key = 'library.source_page'; select 1");
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, "#lib2-new").click();
    await waitSel(p, "#lib2-np");
    t = await text(p);
    const labels = await page_labels(p);
    ok(labels.indexOf("Playbook title") >= 0 && labels.indexOf("Area") > labels.indexOf("Playbook title"), "New playbook: Playbook title, then Area (" + labels.join(", ") + ")");
    ok(await $(p, "#lib2-src legend").innerText() === "Source files (optional)" && t.includes("Never enter sensitive data"), "Source files (optional) under Area, with the sensitive data notice");
    ok(await $(p, "#lib2-np-area").inputValue() === "" && (await $(p, "#lib2-src-noarea").innerText()) === "Choose an area to see its files.", "no area chosen yet: Choose an area to see its files");
    ok((await $(p, "#lib2-src-help").innerText()).includes("up to " + MAX + " files"), "the limit in the help line comes from the server (" + MAX + ")");
    ok(t.indexOf("Source files (optional)") < t.indexOf("Draft with Dela AI") && t.includes("Import a guide") && t.includes("Record a process"), "the three ways to start stay, under the form");
    await dela(p).getByLabel("Playbook title", { exact: true }).fill("Open a visa matter");
    await dela(p).getByLabel("Area", { exact: true }).selectOption("matter_management");
    await waitSel(p, "#lib2-src-list");
    let rows = await picker(p);
    ok(rows.length === Math.min(SUGG, matterUsable) && rows.every((r) => !r.checked && !r.disabled), "suggestions: " + rows.length + " files, none ticked");
    ok(rows[0].name === "Visa matter opening guide.docx" && rows[0].meta === "Word document · Word guide", "the best match first, with its kind and use cue: " + rows[0].name + " / " + rows[0].meta);
    ok(!rows.some((r) => ["Held visa notes.pdf", "Scan without text.pdf", "Billing worksheet.docx", "Other firm visa.pdf"].includes(r.name)), "a held file, a file with no text, another area's file and another firm's file are never offered");
    ok(await soon(async () => (await say(p, "lib2-src-say")) === "Sources updated for Matter management", 4000), "the polite status says Sources updated for Matter management");
    ok((await $(p, "#lib2-src-limit").innerText()) === "No files chosen.", "the count line says No files chosen");
    await p.screenshot({ path: path.join(SHOTS, "library-sources-new.png"), fullPage: true });

    // Tick with the keyboard: Space on a focused box
    await $(p, "#lib2-src-list input").focus();
    await p.keyboard.press("Space");
    ok((await picker(p))[0].checked && (await $(p, "#lib2-src-limit").innerText()) === "You chose 1 of " + MAX + " files.", "Space ticks a file and the count follows");
    // Up to the limit, through "Find more in this area" (search and pages)
    ok(await $(p, "#lib2-src-more").innerText() === "Find more in this area", "more files than suggestions: Find more in this area");
    await $(p, "#lib2-src-more").click();
    await waitSel(p, "#lib2-more-list");
    ok(await $(p, "#lib2-src-more").getAttribute("aria-expanded") === "true" && (await active(p)).id === "lib2-more-q", "Find more opens and puts the focus on its search box");
    let more = await picker(p, "lib2-more-list");
    const PAGE = 2;
    ok(more.length === PAGE && (await text(p)).includes("Page 1 of " + Math.ceil(matterUsable / PAGE)), "Find more shows pages of the page size (" + more.length + ")");
    await $(p, "#lib2-more-next").click();
    await until(async () => (await text(p)).includes("Page 2 of"), 4000, "page 2");
    ok((await picker(p, "lib2-more-list")).length > 0, "Next page shows the next files");
    await dela(p).getByLabel("Search files in this area", { exact: true }).fill("checklist");
    ok(await soon(async () => { const m = await picker(p, "lib2-more-list"); return m.length === 2 && m.every((r) => r.name.startsWith("Matter checklist")); }, 4000), "searching in Find more finds files of this area by name");
    const extra = (await picker(p, "lib2-more-list")).find((r) => !rows.some((x) => x.name === r.name)) || (await picker(p, "lib2-more-list"))[0];
    await dela(p).locator("#lib2-more-list .lib2-pickrow").filter({ hasText: extra.name }).locator("input").check();
    ok(await soon(async () => (await picker(p)).some((r) => r.name === extra.name && r.checked), 3000), "a file ticked in Find more joins the list above, ticked");
    // Tick until the limit
    while ((await picker(p)).filter((r) => r.checked).length < MAX) {
      const free = (await picker(p)).findIndex((r) => !r.checked);
      await dela(p).locator("#lib2-src-list .lib2-pickrow input").nth(free).check();
    }
    rows = await picker(p);
    ok((await $(p, "#lib2-src-limit").innerText()) === "You chose " + MAX + " of " + MAX + " files, the most for one draft. Untick one to choose another.", "at the limit the page says so plainly");
    await dela(p).getByLabel("Search files in this area", { exact: true }).fill("");
    await until(async () => (await picker(p, "lib2-more-list")).length === PAGE && (await text(p)).includes("Page 1 of"), 4000, "Find more lists every file again");
    more = await picker(p, "lib2-more-list");
    const free = rows.concat(more).filter((r) => !r.checked);
    ok(free.length > 0 && free.every((r) => r.disabled), "at the limit, unticked boxes are turned off and still shown");
    await p.screenshot({ path: path.join(SHOTS, "library-sources-limit.png"), fullPage: true });

    // ---------- The area changed after files were chosen, and Restore previous area ----------
    const chosen = rows.filter((r) => r.checked).map((r) => r.name).sort();
    await dela(p).getByLabel("Area", { exact: true }).selectOption("billing");
    await waitSel(p, "#lib2-src-moved");
    t = await $(p, "#lib2-src-moved").innerText();
    ok(t.includes("You changed the area to Billing & finance.") && t.includes("are left out of the draft") && chosen.every((n) => t.includes(n)), "changing the area clears the files and says which are left out");
    await until(async () => (await picker(p)).some((r) => r.name === "Billing worksheet.docx"), 4000, "Billing's files");
    ok((await picker(p)).every((r) => !r.checked), "Billing's own files are offered, none ticked");
    await click(p, "Restore previous area");
    await until(async () => (await picker(p)).filter((r) => r.checked).length === MAX, 4000, "the files come back");
    ok(await $(p, "#lib2-np-area").inputValue() === "matter_management" && JSON.stringify((await picker(p)).filter((r) => r.checked).map((r) => r.name).sort()) === JSON.stringify(chosen), "Restore previous area brings the area and the files back");
    ok((await active(p)).id === "lib2-np-area" && await count(p, "#lib2-src-moved") === 0, "the focus goes to Area and the message goes away");

    // ---------- A limit lowered between choosing and drafting: refused, with the way back ----------
    await sql(`update settings set value = '${MAX - 1}' where key = 'library.source_max'; select 1`);
    await $(p, "#lib2-draft").click();
    await waitFor(p, "I know which type I want");
    ok(await dela(p).getByLabel("What would you like to document?", { exact: true }).inputValue() === "Open a visa matter", "the title typed on New playbook comes along");
    await click(p, "I know which type I want");
    await waitFor(p, "Pick what to build");
    await dela(p).getByRole("button", { name: /^SOP/ }).first().click();
    await waitFor(p, "About this process");
    ok(await dela(p).getByLabel("Process name").inputValue() === "Open a visa matter", "the Process name is the title typed");
    ok((await $(p, "#lib2-draft-src").innerText()).startsWith("Source files for this draft (Matter management):"), "the form names the source files Dela AI drafts from");
    await click(p, "Draft it with Dela AI");
    await waitSel(p, "#lib2-src-refused");
    ok((await $(p, "#lib2-src-refused").innerText()).includes("Choose fewer source files. One draft can use up to " + (MAX - 1) + "."), "too many files: refused with the server's limit");
    ok((await active(p)).id === "lib2-src-back", "the focus moves to Back to New playbook");
    await sql(`update settings set value = '${MAX}' where key = 'library.source_max'; select 1`);
    await click(p, "Back to New playbook");
    await waitSel(p, "#lib2-src-list");
    ok((await picker(p)).filter((r) => r.checked).length === MAX && await $(p, "#lib2-np-area").inputValue() === "matter_management", "back on New playbook the area and files are kept");

    // ---------- A file moved to another area between choosing and drafting: the draft is made without it ----------
    const two = ["Visa matter opening guide.docx", "Visa intake form.pdf"];
    for (const r of await picker(p)) if (r.checked && !two.includes(r.name)) await dela(p).locator("#lib2-src-list .lib2-pickrow").filter({ hasText: r.name }).locator("input").uncheck();
    for (const r of await picker(p)) if (!r.checked && two.includes(r.name)) await dela(p).locator("#lib2-src-list .lib2-pickrow").filter({ hasText: r.name }).locator("input").check();
    ok(JSON.stringify((await picker(p)).filter((r) => r.checked).map((r) => r.name).sort()) === JSON.stringify(["Visa intake form.pdf", "Visa matter opening guide.docx"]), "two files chosen: the guide and the form");
    await sql(`update files set area_key = 'billing' where id = '${fForm}'; select 1`);
    await $(p, "#lib2-draft").click();
    await waitFor(p, "I know which type I want");
    await click(p, "I know which type I want");
    await waitFor(p, "Pick what to build");
    await dela(p).getByRole("button", { name: /^SOP/ }).first().click();
    await waitFor(p, "About this process");
    await click(p, "Draft it with Dela AI");
    await waitSel(p, "#lib2-srcdone", 20000);
    t = await $(p, "#lib2-srcdone").innerText();
    ok(t.includes("Dela AI drafted from Visa matter opening guide.docx.") && t.includes("Left out:") && t.includes("Visa intake form.pdf (not in the chosen area)"), "after the draft: which file was used and which was left out, with the reason in words");
    const made = (await sql(`select id, area_key, area_method from playbooks where org_id = '${ids.org}' and title = 'Open a visa matter' order by created_at desc limit 1`))[0];
    ok(made.area_key === "matter_management" && made.area_method === "manual", "the area chosen on New playbook is the playbook's area (manual)");
    ok((await sql(`select file_name from playbook_sources where playbook_id = '${made.id}'`)).map((r) => r.file_name).join() === "Visa matter opening guide.docx", "only the usable file is recorded as a source");
    await waitSel(p, "#lib2-sources");
    t = await $(p, "#lib2-sources").innerText();
    ok(t.includes("Sources") && t.includes("Visa matter opening guide.docx") && t.includes("Version 1") && t.includes("Used ") && t.includes("Chosen in Matter management"), "the Sources card: file, version, when, and the area at the time");
    ok(await count(p, `#lib2-sources [data-file="${fGuide}"]`) === 1, "a file still there is a link to it");
    ok(await count(p, "#lib2-area-ai") === 0, "an area the person chose is not marked Suggested by Dela AI");
    await p.screenshot({ path: path.join(SHOTS, "library-sources-made.png"), fullPage: true });
    await sql(`update files set area_key = 'matter_management' where id = '${fForm}'; select 1`);
    // The link opens the file's page in Files
    await $(p, `#lib2-sources [data-file="${fGuide}"]`).click();
    await waitSel(p, "#lib2-use-draft");
    ok((await $(p, "#lib2-page-h").innerText()) === "Visa matter opening guide.docx", "the Sources link opens the file's page");
    await s.ctx.close();

    // ---------- A file trashed since: its recorded name and No longer available, no link ----------
    await sql(`update files set status = 'trash' where id = '${fGuide}'; select 1`);
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, '.lib2-area[data-area="matter_management"]').click();
    await $(p, "#lib2-st-draft").click();
    await $(p, `.lib2-row[data-id="${made.id}"]`).click();
    await waitSel(p, "#lib2-sources", 10000);
    t = await $(p, "#lib2-sources").innerText();
    ok(t.includes("Visa matter opening guide.docx") && t.includes("No longer available") && await count(p, "#lib2-sources [data-file]") === 0, "a file gone since: its recorded name, No longer available, and no link");
    await sql(`update files set status = 'ready' where id = '${fGuide}'; select 1`);
    await s.ctx.close();

    // ---------- Draft with DELA without the document standard: a file held between choosing and drafting ----------
    await sw(["document_standard"], "off");
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, "#lib2-new").click();
    await waitSel(p, "#lib2-np");
    await dela(p).getByLabel("Area", { exact: true }).selectOption("matter_management");
    await waitSel(p, "#lib2-src-list");
    const nameA = (await picker(p))[0].name;
    await dela(p).locator("#lib2-src-list .lib2-pickrow input").first().check();
    const heldId = (await sql(`select id from files where org_id = '${ids.org}' and name = '${nameA}' and status = 'ready'`))[0].id;
    await sql(`update files set status = 'held', check_state = 'flagged' where id = '${heldId}'; select 1`);
    await $(p, "#lib2-draft").click();
    await waitSel(p, "#lib2-draft-src");
    ok((await $(p, "#lib2-draft-src").innerText()).includes(nameA), "the New document form names the chosen file");
    const pbCount = async () => (await sql(`select count(*)::int n from playbooks where org_id = '${ids.org}' and status <> 'deleted'`))[0].n;
    const pbsBefore = await pbCount();
    await click(p, "Draft it with Dela AI");
    await waitSel(p, "#lib2-src-refused");
    t = await $(p, "#lib2-src-refused").innerText();
    ok(t.includes("Dela AI cannot use any of the source files you chose") && t.includes(nameA + ": This file is waiting for a check for client information."), "every chosen file held and nothing else to draft from: refused, naming the file and why");
    ok(await pbCount() === pbsBefore, "no draft was made");
    await click(p, "Back to New playbook");
    await waitSel(p, ".lib2-pickrow.gone");
    ok((await $(p, ".lib2-pickrow.gone").innerText()).includes("This file is waiting for a check for client information."), "back on New playbook the file is marked with the reason");
    await $(p, ".lib2-pickrow.gone input").click();
    ok(await count(p, ".lib2-pickrow.gone") === 0 && !(await picker(p)).some((r) => r.name === nameA), "unticking removes the marked file from the list");
    await sql(`update files set status = 'ready', check_state = 'clear' where id = '${heldId}'; select 1`);

    // ---------- A file trashed between choosing and drafting, with a description: the draft goes on and says so ----------
    await dela(p).getByLabel("Playbook title", { exact: true }).fill("Visa intake form");
    await dela(p).getByLabel("Area", { exact: true }).selectOption("matter_management");
    await waitSel(p, "#lib2-src-list");
    await dela(p).locator("#lib2-src-list .lib2-pickrow").filter({ hasText: "Visa intake form.pdf" }).locator("input").check();
    await sql(`update files set status = 'trash' where id = '${fForm}'; select 1`);
    await $(p, "#lib2-draft").click();
    await waitSel(p, 'textarea[aria-label="Describe the task"]');
    await dela(p).getByLabel("Describe the task").fill("Open every visa matter from the intake form.");
    const statuses = [];
    p.on("response", (r) => { if (r.url().includes("/playbooks/create")) statuses.push(r.status()); });
    await click(p, "Draft it with Dela AI");
    await waitSel(p, "#lib2-srcdone", 20000);
    t = await $(p, "#lib2-srcdone").innerText();
    ok(statuses.length === 1 && statuses[0] === 200 && t.includes("Dela AI did not use any of the files you chose.") && t.includes("Visa intake form.pdf (no longer available)"),
      "a file trashed since it was chosen: the draft is made from the description and the page names the file left out (" + statuses.join() + ")");
    ok(!(await text(p)).includes("Something went wrong") && !(await text(p)).includes("file_not_usable"), "no bare error");
    await sql(`update files set status = 'ready' where id = '${fForm}'; select 1`);
    await s.ctx.close();
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, "#lib2-new").click();
    await waitSel(p, "#lib2-np");

    // ---------- No area chosen: DELA suggests it ----------
    await areaSays("clear:matter_management");
    await dela(p).getByLabel("Area", { exact: true }).selectOption("");
    ok((await $(p, "#lib2-src-noarea").innerText()) === "Choose an area to see its files.", "back to no area: Choose an area to see its files");
    await $(p, "#lib2-draft").click();
    await waitSel(p, 'textarea[aria-label="Describe the task"]');
    await dela(p).getByLabel("Describe the task").fill("Open every visa matter the same way.");
    await click(p, "Draft it with Dela AI");
    await waitSel(p, "#lib2-area-ai", 20000);
    let pid = (await sql(`select id from playbooks where org_id = '${ids.org}' order by created_at desc limit 1`))[0].id;
    ok((await $(p, "#lib2-area-ai").innerText()) === "Suggested by Dela AI" && await $(p, "#lib2-area").inputValue() === "matter_management", "Dela AI's area shows Suggested by Dela AI beside the Area box");
    await $(p, "#lib2-area-why summary").click();
    ok((await $(p, "#lib2-area-why").innerText()).includes("It opens and organises a matter."), "Dela AI's short reason is there under Why Dela AI suggested it");
    ok((await sql(`select area_method from playbooks where id = '${pid}'`))[0].area_method === "ai", "the area was set by Dela AI (ai)");
    await p.screenshot({ path: path.join(SHOTS, "library-sources-suggested.png"), fullPage: true });
    await $(p, "#lib2-area").selectOption("billing");
    await until(async () => (await say(p, "lib2-area-say")) === "Area saved");
    ok(await count(p, "#lib2-area-ai") === 0 && (await sql(`select area_key, area_method from playbooks where id = '${pid}'`))[0].area_method === "manual", "the person moves it: Suggested by Dela AI goes, the choice is theirs (manual)");
    await s.ctx.close();

    // ---------- DELA unsure: one question, kept after a reload, answered as a person's choice ----------
    await areaSays("unsure:billing,client_intake");
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, "#lib2-new").click();
    await $(p, "#lib2-draft").click();
    await waitSel(p, 'textarea[aria-label="Describe the task"]');
    await dela(p).getByLabel("Describe the task").fill("Something that could go either way.");
    await click(p, "Draft it with Dela AI");
    await waitSel(p, "#lib2-ask", 20000);
    pid = (await sql(`select id from playbooks where org_id = '${ids.org}' order by created_at desc limit 1`))[0].id;
    t = await $(p, "#lib2-ask").innerText();
    ok(t.includes("Which area fits this playbook?") && t.includes("Dela AI is not sure where this belongs: Billing & finance or Client intake & engagement.") && t.includes("Choose another area"), "unsure: one question with Dela AI's two areas and Choose another area");
    ok(await $(p, "#lib2-area").inputValue() === "" && await count(p, "#lib2-area-ai") === 0, "the Area box stays empty");
    await p.reload(); await text(p);
    await waitFor(p, "Browse by area", 15000);
    await $(p, '.lib2-area[data-area="none"]').click();
    await $(p, "#lib2-st-draft").click();
    await $(p, `.lib2-row[data-id="${pid}"]`).click();
    ok(await soon(async () => (await count(p, "#lib2-ask")) === 1 && (await $(p, "#lib2-ask").innerText()).includes("Billing & finance or Client intake & engagement"), 10000), "after a reload the question is still there");
    await $(p, "#lib2-ask-other").click();
    ok((await active(p)).id === "lib2-area", "Choose another area moves the focus to the Area box");
    await $(p, "#lib2-ask-client_intake").click();
    await until(async () => (await say(p, "lib2-area-say")) === "Area saved");
    ok((await sql(`select area_key, area_method from playbooks where id = '${pid}'`))[0].area_method === "manual" && await $(p, "#lib2-area").inputValue() === "client_intake" && await count(p, "#lib2-ask") === 0, "answering the question saves a person's choice and the question goes");
    ok((await active(p)).id === "lib2-area", "the focus is on the Area box after the answer");
    await s.ctx.close();

    // ---------- DELA could not answer, then a late answer after the person chose ----------
    await areaSays("down");
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, "#lib2-new").click();
    await $(p, "#lib2-draft").click();
    await waitSel(p, 'textarea[aria-label="Describe the task"]');
    await dela(p).getByLabel("Describe the task").fill("A task Dela AI cannot place right now.");
    await click(p, "Draft it with Dela AI");
    await waitSel(p, "#lib2-ask-dela", 40000);
    pid = (await sql(`select id from playbooks where org_id = '${ids.org}' order by created_at desc limit 1`))[0].id;
    ok((await sql(`select area_key from playbooks where id = '${pid}'`))[0].area_key === null && await count(p, "#lib2-ask") === 0, "Dela AI down: the draft is made with no area, and Ask Dela AI to suggest an area is offered");
    await areaSays("clear:billing:3000");
    const lateAnswer = p.waitForResponse((r) => r.url().includes("/playbooks/area-suggest"), { timeout: 20000 });
    await $(p, "#lib2-ask-dela").click();
    await until(async () => (await $(p, "#lib2-ask-dela").isDisabled()) && (await $(p, "#lib2-ask-dela").innerText()) === "Dela AI is looking at the playbook...", 3000, "the button says Dela AI is looking");
    await $(p, "#lib2-area").selectOption("firm_operations");
    await until(async () => (await say(p, "lib2-area-say")) === "Area saved");
    const lateBody = await (await lateAnswer).json();
    await p.evaluate(() => new Promise((r) => setTimeout(r, 50)));
    ok(lateBody.reason === "manual_kept" && await $(p, "#lib2-area").inputValue() === "firm_operations" && await count(p, "#lib2-area-ai") === 0, "a late Dela AI answer does not replace the Area box the person chose (" + JSON.stringify(lateBody) + ")");
    ok(JSON.stringify((await sql(`select area_key, area_method from playbooks where id = '${pid}'`))[0]) === JSON.stringify({ area_key: "firm_operations", area_method: "manual" }), "the server kept the person's choice");
    await areaSays("");
    await s.ctx.close();

    // ---------- A late SUCCESSFUL answer after the person chose: only the page's own guard (areaGen) can stop it ----------
    // The answer is held in the browser and then given as a success, so the server's manual_kept never plays a part
    const lateOk = await pb("Late answer guard", { status: "draft" }, DOC("Late answer guard"));
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, '.lib2-area[data-area="none"]').click();
    await $(p, "#lib2-st-draft").click();
    await $(p, `.lib2-row[data-id="${lateOk}"]`).click();
    await waitSel(p, "#lib2-ask-dela", 10000);
    const answers = () => p.evaluate(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector("[data-area-answers]"); return e ? Number(e.getAttribute("data-area-answers")) : 0; });
    const answered = await answers();
    let release = null, held = 0;
    const gate = new Promise((r) => { release = r; });
    await p.route("**/playbooks/area-suggest", async (r) => {
      held++;
      await gate;
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, changed: true, updated_at: new Date().toISOString(), area: { key: "billing", method: "ai", reason: "A late answer.", options: [] } }) });
    });
    await $(p, "#lib2-ask-dela").click();
    await until(async () => held === 1, 5000, "the ask is on its way and held");
    await $(p, "#lib2-area").selectOption("client_intake");
    await until(async () => (await say(p, "lib2-area-say")) === "Area saved");
    release();
    await until(async () => (await answers()) === answered + 1, 5000, "the page handled the late answer");
    ok(await $(p, "#lib2-area").inputValue() === "client_intake" && await count(p, "#lib2-area-ai") === 0 && await count(p, "#lib2-area-why") === 0 && (await say(p, "lib2-area-say")) === "Area saved",
      "a late successful Dela AI answer is dropped by the page: the Area box keeps the person's choice, no Suggested by Dela AI");
    ok(JSON.stringify((await sql(`select area_key, area_method from playbooks where id = '${lateOk}'`))[0]) === JSON.stringify({ area_key: "client_intake", area_method: "manual" }), "and the saved area is the person's");
    await p.unroute("**/playbooks/area-suggest");
    await s.ctx.close();

    // ---------- Ask DELA on a playbook that may hold client information: the page asks first ----------
    const ciPb = await pb("Client info area", { status: "draft" }, DOC("Client info area", { steps: [{ text: "Call the client named Maria Lopez about the visa." }] }));
    await areaSays("clear:billing");
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, '.lib2-area[data-area="none"]').click();
    await $(p, "#lib2-st-draft").click();
    await $(p, `.lib2-row[data-id="${ciPb}"]`).click();
    await waitSel(p, "#lib2-ask-dela", 10000);
    const ciAsks = [];
    p.on("request", (r) => { if (r.url().includes("/playbooks/area-suggest")) ciAsks.push(r.postDataJSON() || {}); });
    const areaCallsBefore = Number((await sql(`select count(*)::int n from ai_usage where person_id = '${ids.att}' and task = 'area_ask'`))[0].n);
    await $(p, "#lib2-ask-dela").click();
    await waitSel(p, "#lib2-ask-anyway", 10000);
    ok((await $(p, "#lib2-ask-ci-note").innerText()).includes("client") && (await active(p)).id === "lib2-ask-anyway" && await $(p, "#lib2-area").inputValue() === "",
      "a playbook that may hold client information: the page asks first, with Ask anyway, it has no client information");
    ok(Number((await sql(`select count(*)::int n from ai_usage where person_id = '${ids.att}' and task = 'area_ask'`))[0].n) === areaCallsBefore && ciAsks.length === 1 && ciAsks[0].confirm_no_client_info === false,
      "nothing went to Dela AI before the member answered");
    await click(p, "Ask anyway, it has no client information");
    await until(async () => (await $(p, "#lib2-area").inputValue()) === "billing", 10000, "Dela AI's area after Ask anyway");
    ok(ciAsks.length === 2 && ciAsks[1].confirm_no_client_info === true && await count(p, "#lib2-area-ai") === 1, "Ask anyway sends the ask with the member's answer, and Dela AI's area shows");
    await areaSays("");
    await s.ctx.close();

    // ---------- library.source_max 0: source files are off, the page shows no file picker and no Use in a draft ----------
    await sql(`update settings set value = '0' where key = 'library.source_max'; select 1`);
    try {
      s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
      await waitFor(p, "Browse by area", 15000);
      const sourceCalls = [];
      p.on("request", (r) => { if (r.url().includes("/library/sources")) sourceCalls.push(r.url()); });
      await $(p, "#lib2-new").click();
      await waitSel(p, "#lib2-np-area");
      await dela(p).getByLabel("Area", { exact: true }).selectOption("matter_management");
      await waitSel(p, "#lib2-draft");
      ok(await count(p, "#lib2-src") === 0 && !(await text(p)).includes("Source files (optional)") && await $(p, "#lib2-np-area").inputValue() === "matter_management",
        "source_max 0: New playbook keeps the Area box and shows no Source files picker");
      ok(sourceCalls.length === 0, "and asks the server for no source files");
      await click(p, "Back to Library");
      await $(p, "#lib2-tab-files").click();
      await waitFor(p, "Visa intake form.pdf");
      await $(p, `.lib2-row[data-id="${fForm}"]`).click();
      await waitSel(p, "#lib2-page-h");
      ok(await count(p, "#lib2-use-draft") === 0 && await count(p, "#lib2-use-why") === 0, "source_max 0: a file's page has no Use in a draft");
      await s.ctx.close();
    } finally {
      await sql(`update settings set value = '${MAX}' where key = 'library.source_max'; select 1`);
    }

    // ---------- An editor cleared the area by hand: no "Ask DELA to suggest an area" (DELA would only say no) ----------
    await sql(`update playbooks set area_key = null, area_method = 'manual' where id = '${pid}'; select 1`);
    const noArea = await pb("Ask Dela AI shows here", { status: "draft" }, DOC("Ask Dela AI shows here"));
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, '.lib2-area[data-area="none"]').click();
    await $(p, "#lib2-st-draft").click();
    await $(p, `.lib2-row[data-id="${noArea}"]`).click();
    await waitSel(p, "#lib2-ask-dela", 10000);
    ok(await $(p, "#lib2-area").inputValue() === "", "a draft nobody placed yet offers Ask Dela AI to suggest an area");
    await $(p, "#lib2-crumb-lib").click();
    await $(p, `.lib2-row[data-id="${pid}"]`).click();
    await waitSel(p, "#lib2-arealine", 10000);
    await p.waitForLoadState("networkidle");
    ok(await $(p, "#lib2-area").inputValue() === "" && await count(p, "#lib2-ask-dela") === 0 && await count(p, "#lib2-ask") === 0, "a draft whose area an editor cleared by hand: no Ask Dela AI to suggest an area");
    await s.ctx.close();
    await sw(["document_standard"], "everyone");

    // ---------- Use in a draft, from a file's page ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, "#lib2-tab-files").click();
    await waitFor(p, "Visa intake form.pdf");
    await $(p, `.lib2-row[data-id="${fForm}"]`).click();
    await waitSel(p, "#lib2-use-draft");
    await $(p, "#lib2-use-draft").click();
    await waitSel(p, "#lib2-np");
    ok(await $(p, "#lib2-np-area").inputValue() === "matter_management" && JSON.stringify((await picker(p)).filter((r) => r.checked).map((r) => r.name)) === JSON.stringify(["Visa intake form.pdf"]), "Use in a draft opens New playbook with the file's area chosen and the file ticked");
    ok((await active(p)).id === "lib2-page-h" && (await text(p)).includes("Draft with Dela AI"), "the focus is on the New playbook heading, with Draft with Dela AI below");
    await click(p, "Back to Library");
    await $(p, "#lib2-tab-files").click();
    await $(p, '.lib2-area[data-area="all"]').click();
    await waitFor(p, "Untagged form.pdf");
    await $(p, `.lib2-row[data-id="${fLoose}"]`).click();
    await waitSel(p, "#lib2-use-why");
    ok((await $(p, "#lib2-use-why").innerText()) === "To use this file in a draft, choose its area first." && await count(p, "#lib2-use-draft") === 0, "a file with no area: it says to choose its area first");
    await $(p, "#lib2-file-area").selectOption("billing");
    ok(await soon(async () => (await count(p, "#lib2-use-draft")) === 1 && (await count(p, "#lib2-use-why")) === 0), "once the file has an area, Use in a draft appears");
    await sql(`update files set area_key = null where id = '${fLoose}'; select 1`);
    await click(p, "Back to Library");
    await waitFor(p, "Held visa notes.pdf");
    await $(p, `.lib2-row[data-id="${fHeld}"]`).click();
    await waitSel(p, "#lib2-use-why");
    ok((await $(p, "#lib2-use-why").innerText()).includes("waiting for a check for client information"), "a held file says why it cannot be used");
    await click(p, "Back to Library");

    // ---------- Search on the server ----------
    const searches = [];
    // The words go in the request body, never in the web address (the server's request logs keep addresses)
    p.on("request", (r) => { if (r.url().includes("/library/search")) searches.push({ q: (r.postDataJSON() || {}).q, url: r.url(), method: r.method() }); });
    await $(p, "#lib2-tab-playbooks").click();
    const box = dela(p).getByLabel("Search playbooks and files", { exact: true });
    await box.fill("z");
    t = await waitFor(p, "Type at least 2 letters to search.");
    // Longer than the page's wait before it searches, with no request on the way
    await p.waitForLoadState("networkidle");
    ok(searches.length === 0, "one letter: no search is sent");
    await box.fill("zephyrcode");
    await waitSel(p, `#lib2-main .lib2-row[data-id="${visaPb}"]`);
    t = await text(p);
    ok(t.includes("Found in the text: ") && t.includes("zephyrcode"), "a word inside a playbook finds it, with where it matched and the snippet");
    ok(searches.filter((x) => x.q === "zephyrcode").length === 1, "typing sends one search after a short wait (" + searches.map((x) => x.q).join(", ") + ")");
    ok(searches.every((x) => x.method === "POST" && !x.url.includes("?") && !x.url.includes("zephyrcode")), "the search words are sent in the body, never in the web address");
    await box.fill("quasarword");
    await waitSel(p, `#lib2-main .lib2-row[data-id="${fGuide}"]`);
    t = await text(p);
    ok(t.includes("Found in the file's text: ") && !t.includes("Other firm visa.pdf") && await $(p, "#lib2-res-files").innerText() === "Files", "a word only inside a file finds it under Files, never another firm's file");
    ok(await soon(async () => (await say(p, "lib2-say")) === "0 playbooks and 1 file match", 3000), "the polite status gives the counts");
    await p.screenshot({ path: path.join(SHOTS, "library-sources-search.png"), fullPage: true });
    await $(p, `#lib2-main .lib2-row[data-id="${fGuide}"]`).click();
    await waitSel(p, "#lib2-page-h");
    ok((await $(p, "#lib2-page-h").innerText()) === "Visa matter opening guide.docx", "a file result opens the file's page");
    await click(p, "Back to Library");
    await waitSel(p, "#lib2-q");
    ok(await $(p, "#lib2-q").inputValue() === "quasarword", "back: the search is kept");
    await box.fill("visa");
    await waitSel(p, "#lib2-drafts");
    await until(async () => (await text(p)).includes("Open a new visa matter"), 4000, "visa results");
    t = await text(p);
    ok(!t.includes("Visa draft notes") && !t.includes("Old visa memo"), "without the box, drafts and archived playbooks are not in the results");
    await dela(p).getByLabel("Include drafts and archived", { exact: true }).check();
    await until(async () => { const x = await text(p); return x.includes("Visa draft notes") && x.includes("Old visa memo"); }, 4000, "drafts and archived in the results");
    ok((await active(p)).id === "lib2-drafts", "Include drafts and archived adds them, and the focus stays on the box");
    ok((await $(p, "#lib2-main").innerText()).includes("Archived"), "an archived playbook says Archived");
    const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
    const axe = async (page, sel, what) => {
      if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
      const v = await page.evaluate(async (s) => {
        const r = await window.axe.run({ include: [[".dela-host", s]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
        return r.violations.map((x) => x.id + " (" + x.impact + "): " + x.nodes.slice(0, 3).map((n) => n.target.join(" ") + " [" + (n.failureSummary || "").split("\n").slice(1, 3).join("; ").slice(0, 160) + "]").join(" || "));
      }, sel);
      ok(v.length === 0, "accessibility rules pass on " + what + (v.length ? ": " + v.join(" ### ") : ""));
    };
    await axe(p, "#lib2", "the search results with the drafts box");
    await click(p, "Clear search");
    ok(await $(p, "#lib2-q").inputValue() === "" && (await active(p)).id === "lib2-q" && !(await text(p)).includes("Search results"), "Clear search empties the box and goes back to the list");
    // The server says the search is off (a switch changed while the page was open): the 109a search on the page, nothing broken
    await p.route("**/library/search**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, reason: "search_off" }) }));
    await box.fill("visa");
    await until(async () => (await text(p)).includes("Open a new visa matter") && (await count(p, "#lib2-drafts")) === 0, 5000, "the 109a search after search_off");
    ok(!(await text(p)).includes("Something went wrong") && await count(p, "#lib2-search-err") === 0, "search_off: the page falls back to the 109a search with no error");
    await p.unroute("**/library/search**");
    await click(p, "Clear search");

    // ---------- Accessibility, keyboard and narrow width on New playbook ----------
    await $(p, "#lib2-new").click();
    await dela(p).getByLabel("Area", { exact: true }).selectOption("matter_management");
    await waitSel(p, "#lib2-src-list");
    await $(p, "#lib2-src-more").click();
    await waitSel(p, "#lib2-more-list");
    await axe(p, "#lib2", "New playbook with the source picker and Find more");
    for (const w of [400, 320]) {
      await p.setViewportSize({ width: w, height: 800 });
      await p.waitForTimeout(250);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(over <= 0, w + "px: the source picker has no sideways scrolling (" + over + ")");
    }
    await p.screenshot({ path: path.join(SHOTS, "library-sources-320.png"), fullPage: true });
    await p.setViewportSize({ width: 1200, height: 900 });
    await s.ctx.close();

    // ---------- Dark ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library", { colorScheme: "dark" }); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, "#lib2-new").click();
    await dela(p).getByLabel("Area", { exact: true }).selectOption("matter_management");
    await waitSel(p, "#lib2-src-list");
    await axe(p, "#lib2", "New playbook in dark mode");
    await p.screenshot({ path: path.join(SHOTS, "library-sources-dark.png"), fullPage: true });
    await click(p, "Back to Library");
    await $(p, '.lib2-area[data-area="matter_management"]').click();
    await $(p, "#lib2-st-draft").click();
    await $(p, `.lib2-row[data-id="${made.id}"]`).click();
    await waitSel(p, "#lib2-sources", 10000);
    await axe(p, "#lib2-sources", "the Sources card in dark mode");
    await s.ctx.close();
    // The playbook DELA placed, light: the badge and the reason pass the rules
    await sql(`update playbooks set area_key = 'matter_management', area_method = 'ai', area_reason = 'It opens a matter.' where id = '${visaPb}'; select 1`);
    s = await open(browser, "DELA-App", ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    await $(p, `.lib2-row[data-id="${visaPb}"]`).click();
    await waitSel(p, "#lib2-area-ai", 10000);
    await axe(p, "#lib2-arealine", "the Area line with Suggested by Dela AI");
    await s.ctx.close();

    // ---------- An editor in another firm's Library: files are searched only in their own firm's ----------
    s = await open(browser, "DELA-App", ED, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    if (await count(p, "#lib2-lib")) { await $(p, "#lib2-lib").selectOption(ids.org); await p.waitForTimeout(800); await waitSel(p, ".lib2-area"); }
    await dela(p).getByLabel("Search playbooks and files", { exact: true }).fill("quasarword");
    await waitSel(p, "#lib2-files-own");
    ok((await $(p, "#lib2-files-own").innerText()) === "Files are searched only in your own firm's Library." && !(await text(p)).includes("Visa matter opening guide.docx"), "an editor in another firm's Library: files are searched only in their own firm's Library");
    ok(await count(p, "#lib2-drafts") === 1, "an editor has Include drafts and archived");
    await s.ctx.close();

    // ---------- A reader: approved only, no drafts box, no New playbook, the Sources card ----------
    s = await open(browser, "DELA-App", RD, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    if (await count(p, "#lib2-lib")) { await $(p, "#lib2-lib").selectOption(ids.org); await p.waitForTimeout(800); await waitSel(p, ".lib2-area"); }
    ok(await count(p, "#lib2-new") === 0, "a reader has no New playbook");
    await dela(p).getByLabel("Search playbooks and files", { exact: true }).fill("visa");
    await waitFor(p, "Open a new visa matter");
    t = await text(p);
    ok(!t.includes("Visa draft notes") && !t.includes("Old visa memo") && await count(p, "#lib2-drafts") === 0, "a reader's search: approved playbooks only, and no drafts box");
    await click(p, "Clear search");
    await $(p, `.lib2-row[data-id="${visaPb}"]`).click();
    await waitSel(p, "#lib2-arealine");
    await until(async () => (await count(p, "#lib2-area-ai")) === 1, 5000, "the reader sees Suggested by Dela AI");
    ok(await count(p, "#lib2-area") === 0 && await count(p, "#lib2-ask-dela") === 0 && (await $(p, "#lib2-arealine").innerText()).includes("Matter management"), "a reader sees the area as text with Suggested by Dela AI, and no way to change it");
    await s.ctx.close();

    // ---------- Another firm: its own Library only ----------
    s = await open(browser, "DELA-App", OT, "&tab=library"); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    ok(await count(p, "#lib2-lib") === 0 || !(await $(p, "#lib2-lib").innerText()).includes("Ada Sources"), "another firm cannot open this firm's Library");
    await dela(p).getByLabel("Search playbooks and files", { exact: true }).fill("visa");
    await waitFor(p, "Other firm visa.pdf");
    t = await text(p);
    ok(!t.includes("Open a new visa matter") && !t.includes("Visa matter opening guide.docx"), "another firm's search finds only its own records");
    await s.ctx.close();

    if (pageErr) throw new Error("page error: " + pageErr.message);
    console.log(`\n${passed} checks passed`);
  } finally {
    await areaSays("").catch(() => {});
    for (const r of setBefore) await sql(`update settings set value = '${r.value}' where key = '${r.key}'; select 1`).catch(() => {});
    for (const r of before) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });

// The visible labels of the New playbook form, in page order
function page_labels(page) { return page.evaluate(() => [].map.call(document.querySelector(".dela-host").shadowRoot.querySelectorAll("#lib2-np label"), (l) => l.textContent)); }
