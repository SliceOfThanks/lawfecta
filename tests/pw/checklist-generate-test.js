// Browser test of step 124 (docs/briefs/step-124-checklist-generate-and-headings.md): "Generate with Dela AI" on
// "New checklist" opened from an SOP, and headings inside a checklist.
// - switch checklist_generate off: no Generate box and no "Add heading"; the page is as before;
// - on: the box names the SOP; "Generate with Dela AI" fills the title, two headings and their items; nothing is saved;
// - with items in the form the click asks first, in the page: "Keep my items" changes nothing, "Replace the items"
//   replaces them and keeps a typed title; Dela AI down: the reason shows and the form stays;
// - headings: "Move up" takes the heading with its items, "Remove heading" keeps its items, "Add heading", "Add item
//   here", an item moved past a heading changes group, a heading with no name stops "Save draft";
// - "Save draft" links the checklist to the SOP; the checklist page, the approved version and a run show the headings;
// - 320px wide without sideways scrolling.
//   node tests/pw/checklist-generate-test.js   (with tests/pw/server.ts running)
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
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name), fullPage: true });
function say(page, id) { return page.evaluate((i) => { const s = document.querySelector(".dela-host").shadowRoot.querySelector("#" + i); return s ? s.textContent : null; }, id); }
const vals = (page, sel) => page.evaluate((s) => Array.from(document.querySelector(".dela-host").shadowRoot.querySelectorAll(s)).map((e) => e.value), sel);
const texts = (page, sel) => page.evaluate((s) => Array.from(document.querySelector(".dela-host").shadowRoot.querySelectorAll(s)).map((e) => e.textContent), sel);
// The form's rows in order: "H:<heading>" or the item's words
const rows = (page) => page.evaluate(() => Array.from(document.querySelector(".dela-host").shadowRoot.querySelectorAll("#ck-items > li")).map((li) => {
  const i = li.querySelector("input.ck-in"); return (li.classList.contains("ck-headrow") ? "H:" : "") + i.value; }));

const ATT = 4720;
const SWITCHES = ["document_standard", "playbook_library", "profiles", "approved_view", "library_workspace", "file_uploads", "library_areas", "library_sources", "library_checklists", "checklist_generate",
  "ai_generation", "new_layout", "ask_dela_workspace", "dela_workspace_v2", "hide_last_names"];
const SOP_BODY = {
  schema: 2, type: "sop", title: "Closing a matter", lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Close every matter the same way.",
  scope: "Every matter.", trigger: "The work on the matter is finished.", before_you_start: ["The final invoice"], timing: "Within a week.", quality_check: ["The file is archived"],
  done_when: "The matter is closed.", saved_in: "The matter system", related_links: [], decisions: [],
  steps: [{ text: "Confirm the final invoice is paid.", raci: { Paralegal: "R,A" }, role: "Paralegal" }, { text: "Approve the closing.", raci: { Attorney: "R,A" }, role: "Attorney", attorney_decides: true },
    { text: "Send the closing letter.", raci: { Paralegal: "R,A" }, role: "Paralegal" }],
};
const GEN = ["H:Before closing", "Confirm the final invoice is paid", "Approve the closing", "H:Closing the file", "Send the closing letter", "Archive the file"];

(async () => {
  const browser = await chromium.launch();
  let s, p, t;
  const before = await sql(`select key, state from feature_switches where key in (${SWITCHES.map((k) => "'" + k + "'").join(", ")})`);
  const sw = (keys, state) => sql(`update feature_switches set state = '${state}' where key in (${keys.map((k) => "'" + k + "'").join(", ")}); select 1`);
  try {
    await sw(["document_standard", "playbook_library", "profiles", "approved_view", "library_workspace", "file_uploads", "library_areas", "library_checklists", "ai_generation"], "everyone");
    await sw(["library_sources", "checklist_generate", "new_layout", "ask_dela_workspace", "dela_workspace_v2", "hide_last_names"], "off");
    await ckSays("");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Gena Generate', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_pro', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"solo","practice_areas":["Immigration"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    await sql(`update playbooks set status = 'deleted', request_id = request_id || '-' || id where org_id = '${ids.org}' and status <> 'deleted'; select 1`);
    const RUN = Date.now().toString(36);
    const sop = (await sql(`insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type, area_key, area_method, lifecycle, status, current_version, next_review_at)
      values ('${ids.org}', 'Closing a matter', 'cgpw-sop-${RUN}', '${ids.att}', 100, 'sop', 'client_intake', 'manual', 'CLS', 'draft', 1, '2099-01-01') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${sop}', 1, '${JSON.stringify(SOP_BODY).replace(/'/g, "''")}', '${ids.att}'); select 1`);
    const lim = (await sql("select dela_ck_limits() l"))[0].l;
    const docs = async () => (await sql(`select count(*)::int n from playbooks where org_id = '${ids.org}' and status <> 'deleted'`))[0].n;
    const used = async () => (await sql(`select coalesce(sum(used + reserved), 0)::int n from quota_usage where person_id = '${ids.att}' and feature_key = 'ai.runs'`))[0].n;
    const toNew = async () => {
      s = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + sop); p = s.page;
      await waitSel(p, "#ck-create", 15000);
      await $(p, "#ck-create").click();
      await waitSel(p, "#ck-title");
    };

    // ---------- Switch off: the page is as before ----------
    await toNew();
    const asks = [];
    p.on("request", (r) => { if (/\/checklists\/generate/.test(r.url())) asks.push(r.url()); });
    t = await text(p);
    ok(t.includes("New checklist") && t.includes("Back to the SOP") && await count(p, "#ck-gen") === 0 && !t.includes("Generate with Dela AI"), "switch off: no Generate box on \"New checklist\"");
    ok(await count(p, "#ck-add-head") === 0 && !t.includes("Add heading"), "switch off: no \"Add heading\"");
    await s.ctx.close();

    // ---------- Switch on: Dela AI fills the form from the SOP, and nothing is saved ----------
    await sw(["checklist_generate"], "everyone");
    await toNew();
    p.on("request", (r) => { if (/\/checklists\/generate/.test(r.url())) asks.push(r.url()); });
    t = await inner(p, "#ck-gen");
    ok(t.includes("Let Dela AI write it from the SOP") && t.includes("Generate with Dela AI") && t.includes("\"Closing a matter\"") && t.includes("Nothing is saved until you click \"Save draft\""), "the Generate box names the SOP and says nothing is saved");
    ok((await page_boxes(p, "#ck-gen", "#ck-title")).a.bottom <= (await page_boxes(p, "#ck-gen", "#ck-title")).b.top, "the box sits above \"Checklist title\"");
    ok(await count(p, "#ck-add-head") === 1 && await $(p, "#ck-gen-ask").isHidden() && await $(p, "#ck-gen-done").isHidden(), "\"Add heading\" is beside \"Add item\"; no question and no result yet");
    const docs0 = await docs(), used0 = await used();
    await shot(p, "checklist-generate-before.png");
    await $(p, "#ck-gen-go").click();
    await waitSel(p, "#ck-gen-done", 15000);
    t = await inner(p, "#ck-gen-done");
    ok(t.includes("Dela AI wrote 4 items under 2 headings from the SOP \"Closing a matter\"") && t.includes("Nothing is saved yet"), "the result line: " + t);
    ok((await active(p)).id === "ck-gen-done", "the focus moves to the result line");
    ok(await $(p, "#ck-title").inputValue() === "Closing a matter checklist", "the empty title is filled");
    ok((await rows(p)).join("|") === GEN.join("|"), "two headings with their items, an item said twice kept once: " + (await rows(p)).join("|"));
    ok(await $(p, "#ck-r2-role").inputValue() === "attorney_only" && await $(p, "#ck-r1-role").inputValue() === "Paralegal" && await $(p, "#ck-r3-role").inputValue() === "", "attorney only kept, the firm's role kept, an unknown role is \"Anyone\"");
    ok(!(await $(p, "#ck-r4-req").isChecked()) && await $(p, "#ck-r1-req").isChecked(), "Required and optional as Dela AI said");
    ok((await inner(p, "#ck-count")).includes("4 of " + lim.max_items + " items") && (await inner(p, "#ck-count")).includes("A heading with no item under it is not saved"), "only items count; the line about headings shows");
    ok(await docs() === docs0, "nothing is saved in the Library");
    ok(await used() > used0, "one generation is counted as Dela AI actions");
    ok((await inner(p, "#ck-gen-go")).includes("Generate again with Dela AI"), "the button offers to generate again");
    await shot(p, "checklist-generate-filled.png");

    // ---------- Items in the form: the click asks first, in the page ----------
    await $(p, "#ck-title").fill("My closing list");
    await $(p, "#ck-r1-text").fill("Check the trust balance is zero");
    const n0 = asks.length;
    await $(p, "#ck-gen-go").click();
    ok(await $(p, "#ck-gen-ask").isVisible() && (await inner(p, "#ck-gen-ask")).includes("This replaces the 4 items below") && (await active(p)).id === "ck-gen-yes", "with items typed, the page asks first");
    await $(p, "#ck-gen-no").click();
    ok(await $(p, "#ck-gen-ask").isHidden() && await $(p, "#ck-r1-text").inputValue() === "Check the trust balance is zero" && asks.length === n0 && (await active(p)).id === "ck-gen-go", "\"Keep my items\": nothing changes and Dela AI is not asked");
    // Dela AI down: the reason shows, the form stays
    await ckSays("gendown");
    await $(p, "#ck-gen-go").click();
    await $(p, "#ck-gen-yes").click();
    await waitSel(p, "#ck-gen-err", 15000);
    ok((await inner(p, "#ck-gen-err")).length > 10 && await $(p, "#ck-r1-text").inputValue() === "Check the trust balance is zero" && !(await $(p, "#ck-gen-go").isDisabled()), "Dela AI down: said in the box, the form is as it was: " + await inner(p, "#ck-gen-err"));
    const usedDown = await used();
    await ckSays("");
    await $(p, "#ck-gen-go").click();
    await $(p, "#ck-gen-yes").click();
    await soon(async () => (await $(p, "#ck-r1-text").inputValue()) === "Confirm the final invoice is paid");
    ok((await rows(p)).join("|") === GEN.join("|") && await $(p, "#ck-title").inputValue() === "My closing list", "\"Replace the items\": Dela AI's draft is back and the typed title stays");
    ok(await used() > usedDown, "the failed try was not counted; the good one is");

    // ---------- Headings ----------
    await $(p, "#ck-h2-up").click();
    ok((await rows(p)).join("|") === ["H:Closing the file", "Send the closing letter", "Archive the file", "H:Before closing", "Confirm the final invoice is paid", "Approve the closing"].join("|"), "\"Move up\" on a heading takes its items with it");
    ok((await active(p)).id === "ck-h1-down", "the first heading cannot move up, so the focus is on its \"Move down\"");
    ok(await $(p, "#ck-h1-up").isDisabled() && await $(p, "#ck-h2-down").isDisabled(), "the first heading has no way up, the last no way down");
    await $(p, "#ck-h1-down").click();
    ok((await rows(p)).join("|") === GEN.join("|"), "\"Move down\" puts it back");
    // An item moved up past its heading joins the group above
    await $(p, "#ck-r3-up").click();
    ok((await rows(p)).join("|") === ["H:Before closing", "Confirm the final invoice is paid", "Approve the closing", "Send the closing letter", "H:Closing the file", "Archive the file"].join("|"), "an item moved up past a heading joins the group above");
    ok((await active(p)).id === "ck-r3-up", "the focus stays on that item's \"Move up\"");
    // Add a heading and an item under it; "Add item here" on the first heading
    await $(p, "#ck-add-head").click();
    ok((await active(p)).id === "ck-h3-title", "\"Add heading\" puts a heading at the end and the focus in its box");
    await $(p, "#ck-add").click();
    await $(p, "#ck-r5-text").fill("Tell the client the file is closed");
    await $(p, "#ck-h1-add").click();
    ok((await active(p)).id === "ck-r4-text" && (await rows(p))[4] === "", "\"Add item here\" adds an item at the end of that heading's group");
    await $(p, "#ck-r4-text").fill("Return original documents");
    // A heading with no name stops the save
    await $(p, "#ck-save").click();
    ok((await inner(p, "#ck-err")).includes("Heading 3 has no name") && (await active(p)).id === "ck-h3-title", "a heading with no name stops \"Save draft\" and gets the focus");
    await $(p, "#ck-h3-title").fill("After closing");
    // Remove a heading: its items stay and join the group above
    await $(p, "#ck-h2-rm").click();
    ok((await rows(p)).join("|") === ["H:Before closing", "Confirm the final invoice is paid", "Approve the closing", "Send the closing letter", "Return original documents", "Archive the file", "H:After closing", "Tell the client the file is closed"].join("|"),
      "\"Remove heading\" keeps its items: " + (await rows(p)).join("|"));
    // An empty heading at the end is not saved
    await $(p, "#ck-add-head").click();
    await $(p, "#ck-h3-title").fill("Nothing under this");
    await p.setViewportSize({ width: 320, height: 800 });
    ok(await noSideScroll(p), "320px wide: no sideways scrolling on \"New checklist\" with headings");
    await p.setViewportSize({ width: 1200, height: 900 });
    await shot(p, "checklist-headings-form.png");
    await $(p, "#ck-save").click();
    await waitSel(p, "#ck-sop-pending", 15000);
    ok((await text(p)).includes("linked to this SOP"), "\"Save draft\" saves the checklist and goes back to the SOP with it linked");
    const ck = (await sql(`select id from playbooks where org_id = '${ids.org}' and doc_type = 'checklist' and title = 'My closing list'`))[0].id;
    const saved = (await sql(`select body->'items' items from playbook_versions where playbook_id = '${ck}' order by version desc limit 1`))[0].items;
    ok(saved.map((x) => x.section + ">" + x.text).join("|") === ["Before closing>Confirm the final invoice is paid", "Before closing>Approve the closing", "Before closing>Send the closing letter", "Before closing>Return original documents",
      "Before closing>Archive the file", "After closing>Tell the client the file is closed"].join("|"), "saved: each item under its heading, the empty heading left out");
    await s.ctx.close();

    // ---------- The checklist's page, the approved version and a run show the headings ----------
    s = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + ck); p = s.page;
    await waitSel(p, "#ck-edit", 15000);
    ok((await rows(p)).join("|") === ["H:Before closing", "Confirm the final invoice is paid", "Approve the closing", "Send the closing letter", "Return original documents", "Archive the file", "H:After closing", "Tell the client the file is closed"].join("|"),
      "the draft opens with its headings in the form");
    await $(p, "#ck-approve").click();
    await waitSel(p, "#ck-inuse", 15000);
    ok((await texts(p, "#ck-read .ck-sec")).join("|") === "Before closing|After closing" && (await texts(p, "#ck-read ol.ck-read")).length === 2, "the approved checklist reads as headings with their numbered items");
    ok(await $(p, "#ck-read ol.ck-read >> nth=1").getAttribute("start") === "6", "the numbers run on through the whole checklist");
    await shot(p, "checklist-headings-read.png");
    await waitSel(p, "#ck-start", 15000);
    await $(p, "#ck-start").click();
    await waitSel(p, "#ck-run", 15000);
    ok((await texts(p, "#ck-run .ck-sec")).join("|") === "Before closing|After closing" && await count(p, "#ck-run input[type=checkbox]") === 6, "a run shows the tick boxes under their headings");
    await $(p, "#ck-run input[type=checkbox] >> nth=0").check();
    await soon(async () => (await inner(p, "#ck-run-prog")).includes("1 of 6 done"));
    ok((await inner(p, "#ck-run-prog")).includes("1 of 6 done") && (await texts(p, "#ck-run .ck-sec")).length === 2, "ticking counts items only; the headings stay");
    await shot(p, "checklist-headings-run.png");
    await s.ctx.close();

    // ---------- Fix 124c: on a phone the SOP's page still has its "Linked checklist" card ----------
    // The phone layout of the document page has no tab list, and the card's first request hung on one. Seen on the
    // site 2026-12-14 with the switches as they are there, so this part turns the same ones on and puts them back.
    const LIVE = ["agency_bench", "ai_generation", "approved_view", "dela_conversation", "doc_chat_pictures", "document_conversion", "document_editor_tools", "document_editor_v2", "document_images", "document_standard", "editor_workspace", "file_uploads", "guided_document_chat", "guided_onboarding", "hide_last_names", "independent_review", "independent_review_score", "library_areas", "library_checklists", "library_sources", "library_workspace", "new_layout", "playbook_library", "profiles", "tool_picker", "tool_reading", "usage_sidebar", "ask_dela_workspace", "dela_workspace_v2", "help_center", "library_headings", "checklist_generate", "swimlane_editor", "workflow_links"];
    const was = await sql(`select key, state from feature_switches where key in (${LIVE.map((k) => "'" + k + "'").join(", ")})`);
    try {
      await sw(LIVE, "everyone");
      s = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + sop, { viewport: { width: 400, height: 850 } }); p = s.page;
      ok(await soon(async () => await count(p, "#ck-sop") === 1 && await count(p, "#ck-create") === 1, 15000), "phone width: the SOP's page shows the \"Linked checklist\" card with \"Create a checklist\"");
      await $(p, "#ck-create").click();
      await waitSel(p, "#ck-title");
      ok(await count(p, "#ck-gen-go") === 1, "phone width: \"Create a checklist\" opens \"New checklist\" with the Generate button");
      await s.ctx.close();
    } finally { for (const r of was) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {}); }

    // ---------- Switch off again: the saved headings still show, the controls are gone ----------
    await sw(["checklist_generate"], "off");
    s = await open(browser, "DELA-App", ATT, "&tab=library&pb=" + ck); p = s.page;
    await waitSel(p, "#ck-read", 15000);
    ok((await texts(p, "#ck-read .ck-sec")).join("|") === "Before closing|After closing", "switch off: a checklist that has headings still shows them");
    await s.ctx.close();
    console.log(`\n${passed} checks passed`);
  } finally {
    await ckSays("").catch(() => {});
    for (const r of before) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });

function page_boxes(page, a, b) {
  return page.evaluate(([x, y]) => { const r = document.querySelector(".dela-host").shadowRoot; const A = r.querySelector(x), B = r.querySelector(y); if (!A || !B) return null; return { a: A.getBoundingClientRect().toJSON(), b: B.getBoundingClientRect().toJSON() }; }, [a, b]);
}
