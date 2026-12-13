// Browser test of the gaps the AI reviews 66, 67 and 68 listed for the document page (the guiding chat has its own
// test). Someone who reads only sees the stage line and every tab of "Ask Dela AI" with nothing that changes the
// document, and sends nothing that would; an editor who is not the author sees a document in review with no
// buttons; a right lost while the page is open is refused with the plain line; "Approve" with unsaved changes on the
// page saves them first, once, and approves that version; two clicks at the same moment on "Send for review" or
// "Approve" give one result; "Approve" while it is off sends nothing; a review that fails while the score card is
// folded leaves no "Updating..." and the arrow still works; an archived document and one in the trash; another firm.
// Real widgets, api and database; AI stand-in (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts.
// Runs again on the same database (each run makes its own documents), and puts every switch and setting back.
//   node tests/pw/doc-gaps-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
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
// Ada owns the firm and its Library; Eve edits (a seat); Rea reads (invited as a viewer); Otto has his own firm
const ATT = 5710, EDITOR = 5711, READER = 5712, OTHER = 5713;
const WIDE = { viewport: { width: 1500, height: 950 } };
const RUN = String(Date.now() % 100000000);

// Requests that would change something, as the page sends them (for "nothing was sent")
const CHANGING = ["/playbooks/save", "/playbooks/status", "/playbooks/working", "/playbooks/restore", "/playbooks/fill", "/playbooks/chat", "/playbooks/decide", "/playbooks/comment", "/playbooks/delete-draft", "/playbooks/save-draft",
  "/documents/review", "/documents/fix", "/documents/type", "/documents/newcomer", "/documents/firm", "/documents/images", "/gigs/draft", "/gigs/save", "/gigs/publish"];
async function open(browser, uid, query) {
  const ctx = await browser.newContext(WIDE);
  const page = await ctx.newPage();
  const sent = [];
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  let heads = null, apiBase = "";
  page.on("request", (r) => {
    if (!r.url().includes("/api/")) return;
    const hd = r.headers();
    if (hd["x-dela-session"]) { heads = { "x-dela-session": hd["x-dela-session"] }; apiBase = r.url().slice(0, r.url().indexOf("/api/") + 4); }
    if (r.method() === "POST") sent.push(new URL(r.url()).pathname.replace(/^.*\/api/, ""));
  });
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${query || ""}`);
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return { ctx, page, sent, heads: () => heads, apiBase: () => apiBase, changing: () => sent.filter((p) => CHANGING.some((c) => p === c || p.startsWith(c + "/"))), count: (p) => sent.filter((x) => x === p).length };
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
async function docReady(page) {
  await dela(page).locator(".dp-page").waitFor({ timeout: 20000 });
  await dela(page).locator("#ew-bar").waitFor({ timeout: 20000 });
  await page.waitForTimeout(700);
}
async function until(fn, ms) { const end = Date.now() + (ms || 10000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; }
const quiet = (page) => page.waitForLoadState("networkidle").then(() => page.waitForTimeout(400));
// The stage line as the page shows it
const line = (page) => inShadow(page, (r) => {
  const g = r.querySelector("#ew-guide");
  return { steps: [].map.call(r.querySelectorAll("#ew-stages li"), (l) => l.querySelector("button").lastChild.textContent + (l.className ? " [" + l.className + "]" : "")).join(" | "),
    say: g ? g.querySelector("#ew-guide-say").innerText.replace(/\s+/g, " ").trim() : null, buttons: g ? [].map.call(g.querySelectorAll(".ew-guide-acts button"), (b) => b.textContent + (b.disabled ? " (off)" : "")).join("|") : null,
    alone: (r.querySelector("#ew-guide-alone") || {}).textContent || "", stale: (r.querySelector("#dp-stale") || { textContent: "" }).textContent.trim(),
    toasts: [].map.call(r.querySelectorAll(".toast"), (t) => (t.classList.contains("bad") ? "BAD: " : "") + t.textContent) };
});
// Every button, box and link a person can use in the stage line and in "Ask Dela AI" right now
const controls = (page) => inShadow(page, (r) => {
  const vis = (el) => !!el.getClientRects().length;
  const pick = (root) => (root ? [].filter.call(root.querySelectorAll("button, input, select, textarea, [contenteditable=true]"), vis).map((el) => ({ id: el.id || "", tag: el.tagName, text: (el.textContent || el.getAttribute("aria-label") || el.value || "").replace(/\s+/g, " ").trim().slice(0, 60), off: !!el.disabled, cls: el.className || "" })) : []);
  return { bar: pick(r.querySelector("#ew-bar")), ask: pick(r.querySelector("#ew-ask")), tab: (r.querySelector(".ew-tab[aria-selected=true]") || {}).id || "", tabs: [].map.call(r.querySelectorAll(".ew-tab"), (t) => t.id),
    edit: r.querySelectorAll(".dp-page [contenteditable=true]").length, save: !!r.querySelector("#dp-save") && vis(r.querySelector("#dp-save")) };
});
const STEP = (t) => ({ text: t, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } });
const BODY = (title) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close every matter the same way so nothing is left open.", scope: "Every matter that ends.", trigger: "The final invoice is paid.", before_you_start: ["Access to Clio"],
  steps: [STEP("Check the trust balance."), STEP("Send the closing letter."), STEP("Archive the file."), STEP("Mark the matter closed in Clio.")],
  timing: "Within two business days.", quality_check: ["The letter is in the file"], done_when: "The matter is closed in Clio.", related_links: [{ name: "Closing letter template", url: "https://example.com/template" }] });

(async () => {
  const browser = await chromium.launch();
  const keys = "('playbook_library', 'ai_generation', 'document_standard', 'library_workspace', 'new_layout', 'dela_workspace_v2', 'document_editor_v2', 'document_editor_tools', 'editor_workspace', 'handoff_kit', 'flex_gigs', 'independent_review', 'independent_review_score', 'help_center')";
  // Everything this test may touch is read first and put back at the end, whatever happens in between
  const was = await sql("select key, state from feature_switches");
  const wasSettings = await sql("select key, value from settings where key like 'documents.%' or key like 'gig.milestones.%' or key like 'review.independent.%'");
  let s, p;
  const shut = async () => { if (s) { await s.ctx.close(); s = null; } };
  try {
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    for (const [bd, name] of [[ATT, "Ada Gap"], [EDITOR, "Eve Editor"], [READER, "Rea Reader"], [OTHER, "Otto Other"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), 'attorney', '${bd === ATT ? "att_business" : "att_free"}', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    const id = async (bd) => (await sql(`select id from people where bd_member_id = ${bd}`))[0].id;
    const att = await id(ATT), editor = await id(EDITOR), reader = await id(READER), other = await id(OTHER);
    const org = (await sql(`select dela_side_org('${att}', 'attorney') org`))[0].org, org2 = (await sql(`select dela_side_org('${other}', 'attorney') org`))[0].org;
    await sql(`select dela_doc_firm_save('${att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    // The team, set the way the Library's "Team" card sets it: Eve edits (a seat), Rea reads (a guest place)
    const team = async (bd, role) => (await sql(`select dela_pb_team_set('${att}', '${org}', ${bd}, '${role}') r`))[0].r;
    ok((await team(EDITOR, "editor")).ok === true && (await team(READER, "viewer")).ok === true, "Eve is an editor of the Library and Rea reads it");
    // No review starts by itself in this test, so every request it counts was started by a click
    for (const who of [att, editor, reader]) await sql("insert into person_review_auto (person_id, auto) values ('" + who + "', false) on conflict (person_id) do update set auto = false; select 1");
    const make = async (key, title, status, by, o) => {
      const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, lifecycle) values ('${o || org}', '${title}', '${status}', 1, ${status === "approved" ? 1 : "null"}, 80, 'gaps-${key}-${RUN}', '${by || att}', 'sop', 'INT') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '${JSON.stringify(BODY(title)).replace(/'/g, "''")}', '${by || att}'); select 1`);
      return pb;
    };
    const docUrl = (pb) => "&tab=library&pb=" + pb;
    const state = async (pb) => (await sql("select status, approved_version, current_version, (select count(*)::int from playbook_versions v where v.playbook_id = p.id) versions, (select count(*)::int from playbook_activity a where a.playbook_id = p.id and a.action = 'approved') approvals, (select count(*)::int from playbook_activity a where a.playbook_id = p.id and a.action = 'sent_for_review') sends from playbooks p where id = '" + pb + "'"))[0];
    const reopen = async (uid, pb) => { await shut(); s = await open(browser, uid, docUrl(pb)); p = s.page; await docReady(p); };
    const shot = (name, sel) => (sel ? dela(p).locator(sel) : p).screenshot({ path: path.join(SHOTS, "gaps-" + name + ".png") });

    const DRAFT = await make("draft", "Close a matter", "draft"), REVIEW = await make("review", "Bill a matter", "in_review"), DONE = await make("done", "Open a matter", "approved");
    const UNSAVED = await make("unsaved", "Refund a retainer", "draft"), TWICE = await make("twice", "Send an invoice", "draft"), TWICE2 = await make("twice2", "Send a reminder", "draft");
    const BLOCKED = await make("blocked", "Pay a vendor", "draft"), FOLD = await make("fold", "Check a conflict", "draft"), LOST = await make("lost", "Close a file", "draft"), EVES = await make("eves", "Scan the mail", "draft", editor);
    const OLD = await make("archived", "Old intake", "archived"), BIN = await make("trash", "Thrown away", "trash"), THEIRS = await make("theirs", "Secret merger intake", "draft", other, org2);

    // ---------- 1. Someone who reads only: the stage line and every tab, with nothing that changes the document ----------
    const CHANGE_WORDS = /^(Send for review|Approve|Approve this document|Delegate|Post a Flex Gig|Post as a Flex Gig|Save|Save and review|Run review|Run review again|Fix|Fix this|Add to playbook|Undo|Start a new draft|Edit)$/i; // asking Dela AI a question ("Send" in the chat) changes no document
    const CHANGE_IDS = ["ew-go-send", "ew-go-approve", "ew-go-delegate", "qc-send", "qc-approve", "qc-gig", "rv-run", "rv-run-top", "rv-auto", "dp-save", "dp-new-draft"];
    // F7: "Post a Flex Gig" moved from the header into the banner (#dp-open-delegate). It opens the "Delegate" tab, which
    // this loop opens too and checks for anything that changes the document.
    const changers = (c) => c.bar.concat(c.ask).filter((x) => x.id !== "dp-open-delegate" && (CHANGE_IDS.includes(x.id) || CHANGE_WORDS.test(x.text))).map((x) => x.id || x.text);
    for (const [pb, name, say, marked] of [[DRAFT, "a draft", "This document is being written. It is not approved yet.", "Build [now]"], [REVIEW, "a document in review", "Waiting for the author or the administrator to read it.", "Team review [now]"], [DONE, "an approved document", "Approved. Version 1 is the one in use.", "Delegate [now]"]]) {
      await reopen(READER, pb);
      const before = await state(pb);
      const st = await line(p);
      ok(st.say === say && st.buttons === null || (st.say === say && st.buttons === ""), "someone who reads " + name + " reads where it stands: " + st.say);
      ok(st.steps.split(" | ").length === 4 && st.steps.includes(marked) && !st.alone, "with the four steps and no button under them: " + st.steps + " [" + (st.buttons || "") + "]");
      let c = await controls(p);
      ok(c.edit === 0 && !c.save, "nothing on the page can be typed into, and there is no \"Save\"");
      if (!c.ask.length && c.tabs.length === 0) { await dela(p).locator("#ew-t-ask").click(); await p.waitForTimeout(400); c = await controls(p); }
      ok(c.tabs.length >= 2, "\"Ask Dela AI\" shows its tabs to a reader: " + c.tabs.join(", "));
      const seen = [];
      for (const tab of c.tabs) {
        await dela(p).locator("#" + tab).click();
        await p.waitForTimeout(350);
        const t = await controls(p);
        seen.push(tab.replace("ew-tab-", "") + ": " + (t.ask.filter((x) => !/ew-tab|ew-score-fold|ew-fold/.test(x.id + " " + x.cls)).map((x) => x.id || x.text).join(", ") || "nothing"));
        ok(t.tab === tab && changers(t).length === 0, "the \"" + tab.replace("ew-tab-", "") + "\" tab opens for a reader with nothing that changes the document" + (changers(t).length ? ": " + changers(t).join(", ") : ""));
      }
      console.log("   a reader's controls on " + name + " | " + seen.join(" | "));
      // Each step still opens its box (reading is allowed), and Escape closes it
      await dela(p).locator("#ew-stage-b-2").click();
      ok(await inShadow(p, (r) => (r.querySelector("#ew-stage-box h3") || {}).textContent === "Step 3: Approve"), "a reader can open the box about a step");
      await p.keyboard.press("Escape");
      await quiet(p);
      ok(s.changing().length === 0, "and the page sent nothing that changes anything" + (s.changing().length ? ": " + s.changing().join(", ") : ""));
      const after = await state(pb);
      ok(JSON.stringify(after) === JSON.stringify(before), "the document is as it was: " + JSON.stringify(after));
      if (pb === DRAFT) await shot("reader-draft");
    }

    // ---------- 2. An editor who is not the author: a document in review shows "Waiting..." and no buttons ----------
    await reopen(EDITOR, REVIEW);
    let st = await line(p);
    ok(st.say === "Waiting for the author or the administrator to read it." && !st.buttons && !st.alone, "an editor who may not approve sees a document in review waiting, with no buttons: " + st.say + " [" + (st.buttons || "") + "]");
    await dela(p).locator("#ew-tab-checklist").click();
    ok(await inShadow(p, (r) => !r.querySelector("#qc-send") && !r.querySelector("#qc-approve")), "and the \"Checklist\" tab offers neither \"Send for review\" nor \"Approve this document\"");
    await reopen(EDITOR, DRAFT);
    st = await line(p);
    ok(st.say === "You are writing this document. When it is ready, send it to be read." && st.buttons === "Send for review" && !st.alone, "on a draft the same editor sees \"Send for review\" only: [" + st.buttons + "]");

    // ---------- 3. A right lost while the page is open: the server refuses, and the page says why ----------
    await reopen(EDITOR, LOST);
    ok((await line(p)).buttons === "Send for review", "Eve's page offers \"Send for review\"");
    await sql(`update library_roles set role = 'viewer' where org_id = '${org}' and person_id = '${editor}'; select 1`);
    await dela(p).locator("#ew-go-send").click();
    ok(await until(async () => (await line(p)).toasts.length > 0), "after her role was changed to viewer, a click on \"Send for review\" gets an answer");
    st = await line(p);
    ok(st.toasts.join("|") === "BAD: Your role in this library does not allow that." && (await state(LOST)).status === "draft" && (await state(LOST)).sends === 0, "the server refuses, the page says so in plain words, and nothing was sent: " + st.toasts.join("|"));
    await sql(`update library_roles set role = 'editor' where org_id = '${org}' and person_id = '${editor}'; select 1`);
    // The author may approve; someone who is no longer the author may not
    await reopen(EDITOR, EVES);
    st = await line(p);
    ok(st.buttons === "Send for review|Approve", "Eve wrote this document, so her page offers \"Approve\" too: [" + st.buttons + "]");
    await sql(`update playbooks set created_by = '${att}' where id = '${EVES}'; select 1`);
    await dela(p).locator("#ew-go-approve").click();
    ok(await until(async () => (await line(p)).toasts.length > 0), "after the document was given another author, a click on \"Approve\" gets an answer");
    st = await line(p);
    ok(st.toasts.join("|") === "BAD: Only the document's author or the library's administrator can do that. You can leave a comment with your suggested change." && (await state(EVES)).status === "draft" && (await state(EVES)).approvals === 0,
      "the line the help article promises is shown, and nothing was approved: " + st.toasts.join("|"));
    await shot("lost-approve");

    // ---------- 4. "Approve" with unsaved changes on the page: they are saved first, once, and that version is approved ----------
    await reopen(ATT, UNSAVED);
    const typeInto = async () => { if (await dela(p).locator("#dp-new-draft").count()) await dela(p).locator("#dp-new-draft").click(); await dela(p).locator(".dp-page .dp-t.rich").first().click(); await p.keyboard.press("End"); await p.keyboard.type(" Keep the receipt."); };
    await typeInto();
    ok(await inShadow(p, (r) => r.querySelector(".dp-page").innerText.includes("Keep the receipt.")) && (await state(UNSAVED)).versions === 1, "a change is typed and not saved (the document still has one version)");
    await dela(p).locator("#ew-tab-checklist").click();
    const promise = await inShadow(p, (r) => (r.querySelector("#qc-approve-say") || {}).textContent || "");
    ok(promise === "Makes version 2 the approved procedure your team and freelancers follow.", "the \"Checklist\" tab says which version the approval will make: " + promise);
    await dela(p).locator("#ew-go-approve").click();
    ok(await until(async () => (await state(UNSAVED)).status === "approved"), "\"Approve\" approves the document");
    await quiet(p);
    let after = await state(UNSAVED);
    const text2 = (await sql("select body::text t from playbook_versions where playbook_id = '" + UNSAVED + "' and version = 2"))[0];
    ok(after.versions === 2 && after.current_version === 2 && after.approved_version === 2 && text2 && text2.t.includes("Keep the receipt."), "what was typed was saved as version 2, and version 2 is the approved one: " + JSON.stringify(after));
    ok(s.count("/playbooks/save") === 1 && s.count("/playbooks/status") === 1 && after.approvals === 1, "with one save and one approval: " + s.sent.filter((x) => /save|status/.test(x)).join(", "));
    st = await line(p);
    ok(st.say === "Approved. Version 2 is the one in use." && !st.stale && !st.toasts.some((t) => t.startsWith("BAD")), "the line names version 2, with no warning about a newer version: " + st.say);
    ok(await inShadow(p, (r) => r.querySelector(".dp-page").innerText.includes("Keep the receipt.")), "and the page still shows what was typed");

    // ---------- 5. Two clicks at the same moment: one result ----------
    const twice = (sel) => inShadow(p, (r, q) => { const b = r.querySelector(q); b.click(); b.click(); }, sel);
    await reopen(ATT, TWICE);
    await twice("#ew-go-send");
    ok(await until(async () => (await state(TWICE)).status === "in_review"), "two clicks at once on \"Send for review\" send the document for review");
    await quiet(p);
    after = await state(TWICE);
    st = await line(p);
    ok(after.sends === 1 && s.count("/playbooks/status") === 1, "once: one request and one entry in the document's history (" + s.count("/playbooks/status") + " and " + after.sends + ")");
    ok(st.say === "Waiting for the author or the administrator to read it." && st.buttons === "Approve" && !st.toasts.some((t) => t.startsWith("BAD")), "the line moved on to Review: " + st.say);
    // "Approve", twice at once, with a change typed and not saved: one save, one approval, and no false warning
    await typeInto();
    await twice("#ew-go-approve");
    ok(await until(async () => (await state(TWICE)).status === "approved"), "two clicks at once on \"Approve\", with unsaved changes, approve the document");
    await quiet(p);
    after = await state(TWICE);
    st = await line(p);
    ok(after.versions === 2 && after.approved_version === 2 && after.approvals === 1, "one new version and one approval: " + JSON.stringify(after));
    ok(s.count("/playbooks/save") === 1 && s.count("/playbooks/status") === 2, "the second click sent nothing more: " + s.sent.filter((x) => /save|status/.test(x)).join(", "));
    ok(!st.stale && !st.toasts.some((t) => t.startsWith("BAD")) && st.say === "Approved. Version 2 is the one in use.", "and the page does not say that someone else saved a newer version: " + JSON.stringify([st.stale, st.toasts]));
    await shot("twice-approved");
    // The same on the "Checklist" tab's own button
    await reopen(ATT, TWICE2);
    await dela(p).locator("#ew-tab-checklist").click();
    await twice("#qc-approve");
    ok(await until(async () => (await state(TWICE2)).status === "approved"), "two clicks at once on \"Approve this document\" in the \"Checklist\" tab approve it");
    await quiet(p);
    after = await state(TWICE2);
    ok(after.approvals === 1 && s.count("/playbooks/status") === 1 && after.versions === 1, "once: " + JSON.stringify(after));
    // A slow connection: a click while the first is still on its way does nothing more
    const slow = async (route) => { await new Promise((r) => setTimeout(r, 1200)); await route.continue(); };
    await sql(`update playbooks set status = 'draft', approved_version = null where id = '${TWICE2}'; select 1`);
    await reopen(ATT, TWICE2);
    await p.route("**/playbooks/status", slow);
    await dela(p).locator("#ew-go-approve").click();
    await p.waitForTimeout(300);
    await inShadow(p, (r) => { const b = r.querySelector("#ew-go-approve"); if (b) b.click(); });
    ok(await until(async () => (await state(TWICE2)).status === "approved"), "a second click while the first is still on its way");
    await quiet(p);
    await p.unroute("**/playbooks/status", slow);
    after = await state(TWICE2);
    ok(after.approvals === 2 && s.count("/playbooks/status") === 1, "sends nothing: one request, one more approval in the history (" + s.count("/playbooks/status") + ")");

    // ---------- 6. "Approve" while it is off sends nothing ----------
    // Two Accountable people on step 1 (a version is never changed in real use: the test database is told to allow it once)
    await sql("set local session_replication_role = replica; update playbook_versions set body = jsonb_set(body, '{steps,0,raci}', '{\"Paralegal\": \"R,A\", \"Attorney\": \"A\"}') where playbook_id = '" + BLOCKED + "' and version = 1; select 1");
    await reopen(ATT, BLOCKED);
    st = await line(p);
    ok(/(^|\|)Send for review \(off\)\|Approve \(off\)$/.test(st.buttons) && st.say.includes("1 issue before approval"), "with something to fix both buttons are off: [" + st.buttons + "]");
    const n0 = s.sent.length;
    for (const q of ["#ew-go-approve", "#ew-go-send"]) { await dela(p).locator(q).click({ force: true }).catch(() => {}); await inShadow(p, (r, sel) => { r.querySelector(sel).click(); r.querySelector(sel).dispatchEvent(new MouseEvent("click", { bubbles: true })); }, q); }
    await dela(p).locator("#ew-tab-checklist").click();
    await inShadow(p, (r) => { r.querySelector("#qc-approve").click(); r.querySelector("#qc-send").click(); });
    await quiet(p);
    ok(s.count("/playbooks/status") === 0 && s.count("/playbooks/save") === 0, "clicks on the buttons while they are off send no request at all: " + (s.sent.slice(n0).join(", ") || "nothing sent"));
    after = await state(BLOCKED);
    ok(after.status === "draft" && after.approvals === 0 && after.sends === 0, "and nothing was approved or sent: " + JSON.stringify(after));

    // ---------- 7. A review that fails while the score card is folded ----------
    await reopen(ATT, FOLD);
    const card = () => inShadow(p, (r) => { const c = r.querySelector("#ew-score"); return c ? { folded: c.classList.contains("folded"), words: (c.querySelector("#ew-score-words") || {}).textContent || "", h3: (c.querySelector("h3") || {}).textContent || "", arrow: c.querySelector("#ew-score-fold").getAttribute("aria-expanded"),
      note: (c.querySelector("#ew-score-note") || {}).textContent || "", run: (r.querySelector("#rv-run") || {}).textContent || "", runOff: !!(r.querySelector("#rv-run") || {}).disabled, msg: (r.querySelector("#review-card [role=status], #review-card .bad") || {}).textContent || "" } : null; });
    ok(await until(async () => !!(await card())), "the card \"Can someone new follow this?\" is on the page");
    let fc = await card();
    if (!fc.folded) await dela(p).locator("#ew-score-fold").click();
    fc = await card();
    ok(fc.folded && fc.words === "No review yet" && fc.arrow === "false", "folded, a document that was never reviewed says \"No review yet\": " + fc.words);
    await shot("fold-no-review", "#ew-ask");
    const reviews = async () => (await sql("select count(*)::int n from doc_independent_reviews where playbook_id = '" + FOLD + "'"))[0].n;
    await dela(p).locator("#ew-tab-review").click();
    for (const [how, fail] of [["the server answers with an error", async (route) => { await new Promise((r) => setTimeout(r, 1200)); await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "server_error" }) }); }],
      ["Dela AI cannot finish", async (route) => { await new Promise((r) => setTimeout(r, 1200)); await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, reason: "ai_failed", code: "provider_down" }) }); }],
      ["the connection drops", async (route) => { await new Promise((r) => setTimeout(r, 1200)); await route.abort("connectionreset"); }]]) {
      await p.route("**/documents/review", fail);
      await inShadow(p, (r) => { r.querySelector("#rv-run").click(); });
      ok(await until(async () => (await card()).words.includes("Updating..."), 5000), "a review is started while the card is folded, and the line says \"Updating...\"");
      ok(await until(async () => !(await card()).words.includes("Updating..."), 10000), "when " + how + ", \"Updating...\" goes away: " + (await card()).words);
      await p.unroute("**/documents/review", fail);
      fc = await card();
      st = await line(p);
      ok(fc.folded && fc.words === "No review yet" && fc.run === "Run review" && !fc.runOff, "the card is still folded and says what is true, and \"Run review\" can be clicked again: " + JSON.stringify([fc.words, fc.run]));
      ok(st.toasts.some((t) => t.startsWith("BAD: ")) || fc.msg, "the person is told it did not work: " + (st.toasts.join("|") || fc.msg));
      await dela(p).locator("#ew-score-fold").click();
      fc = await card();
      ok(!fc.folded && fc.h3 === "Can someone new follow this?" && fc.arrow === "true", "the arrow still opens the card");
      await dela(p).locator("#ew-score-fold").click();
      ok((await card()).folded, "and folds it again");
      await p.waitForTimeout(4200); // the notice goes away before the next try
    }
    ok(await reviews() === 0, "no review was stored by the three failed tries");
    await shot("fold-failed", "#ew-ask");
    // After the failures a review that works is shown on the folded line
    await inShadow(p, (r) => { r.querySelector("#rv-run").click(); });
    ok(await until(async () => (await reviews()) === 1 && /^Score \d+\/100 · /.test(((await card()) || {}).words || ""), 40000), "the next try works, and the folded line shows its score: " + ((await card()) || {}).words);
    // With the score switch off the folded line has the words and no number
    await sql("update feature_switches set state = 'off' where key = 'independent_review_score'; select 1");
    await reopen(ATT, FOLD);
    ok(await until(async () => !!(await card())), "the page is back");
    // A new browser starts with the card open: fold it again
    if (!(await card()).folded) await dela(p).locator("#ew-score-fold").click();
    fc = await card();
    ok(fc.folded && fc.words !== "" && !/Score|\/100|\d/.test(fc.words) && fc.words !== "No review yet", "with the score switched off the folded line says the result in words, with no number: " + fc.words);
    await sql("update feature_switches set state = 'everyone' where key = 'independent_review_score'; select 1");
    await p.evaluate(() => { const k = "dela_editor_layout3", v = JSON.parse(localStorage.getItem(k) || "{}"); v.fold = false; localStorage.setItem(k, JSON.stringify(v)); });

    // ---------- 8. An archived document, and one in the trash ----------
    await reopen(ATT, OLD);
    st = await line(p);
    ok(st.say === "This document is archived." && !st.buttons && !st.alone, "an archived document says so on the line, with no buttons: " + st.say);
    let c = await controls(p);
    ok(!c.bar.concat(c.ask).some((x) => ["ew-go-send", "ew-go-approve", "ew-go-delegate", "qc-send", "qc-approve", "qc-gig"].includes(x.id)), "and nothing offers to send, approve or delegate it");
    await reopen(ATT, BIN);
    st = await line(p);
    ok(st.say === "This document is in the trash." && !st.buttons && !st.alone, "a document in the trash says so, with no buttons: " + st.say);
    await quiet(p);
    ok(s.changing().length === 0, "opening them changed nothing");

    // ---------- 9. Another firm ----------
    await shut();
    s = await open(browser, OTHER, docUrl(DRAFT)); p = s.page;
    await quiet(p);
    await p.waitForTimeout(1200);
    const theirs = await inShadow(p, (r) => ({ page: !!r.querySelector(".dp-page"), text: r.querySelector(".dela").innerText }));
    ok(!theirs.page && !theirs.text.includes("Close a matter") && !theirs.text.includes("Check the trust balance"), "someone of another firm who opens the link to this firm's document is shown no document");
    // The picker, the steps and the people of the firm, asked for with that person's own login (the headers of a
    // request the page itself sent), and then with the reader's
    const asAsked = async (paths) => {
      const hd = s.heads();
      ok(!!hd, "the page's own login is at hand");
      return p.evaluate(async ([base, list, headers]) => { const out = []; for (const q of list) { const r = await fetch(base + q, { headers }); out.push({ q, status: r.status, body: await r.json().catch(() => null) }); } return out; }, [s.apiBase(), paths, hd]);
    };
    const firmPaths = ["/documents/picker?org=" + org, "/documents/picker?org=" + org + "&q=close", "/documents/steps?id=" + DRAFT, "/documents/members?org=" + org];
    await reopen(OTHER, THEIRS);
    ok((await line(p)).buttons === "Approve", "Otto's own document opens for him (he works alone, so he is offered \"Approve\" and no \"Send for review\", F10)");
    for (const a of await asAsked(firmPaths)) ok(a.status === 200 && JSON.stringify(a.body) === JSON.stringify({ ok: false, reason: "not_found" }), "another firm asking for " + a.q.split("?")[0] + " of this firm is told \"not found\" and nothing else: " + JSON.stringify(a.body));
    const own = await asAsked(["/documents/picker?org=" + org2]);
    ok(own[0].body.ok === true && own[0].body.documents.some((d) => d.id === THEIRS) && !own[0].body.documents.some((d) => d.title === "Close a matter"), "Otto's own picker lists his documents and none of this firm's");
    // The reader is a guest of the Library: the picker works for reading, and no person of the firm is named
    await reopen(READER, DRAFT);
    const rd = await asAsked(["/documents/members?org=" + org, "/documents/picker?org=" + org]);
    ok(JSON.stringify(rd[0].body) === JSON.stringify({ ok: true, team: false, members: [] }), "the reader, a guest of the Library, is given no list of the firm's people: " + JSON.stringify(rd[0].body));
    ok(rd[1].body.ok === true && rd[1].body.can_create === false, "and the picker tells the reader that documents cannot be created");
    await reopen(ATT, DRAFT);
    const mine = await asAsked(["/documents/members?org=" + org]);
    ok(mine[0].body.team === true && mine[0].body.members.length === 2 && !JSON.stringify(mine[0].body.members).includes(String(READER)) && JSON.stringify(mine[0].body.members).includes(String(EDITOR)), "the firm's own people are Ada and Eve; Rea, a guest, is not offered as a person to pick: " + mine[0].body.members.map((m) => m.name).join(", "));
    console.log(passed + " browser checks passed");
  } finally {
    await shut();
    for (const w of was) await sql("update feature_switches set state = '" + w.state + "' where key = '" + w.key + "'; select 1");
    for (const w of wasSettings) await sql("update settings set value = '" + JSON.stringify(w.value).replace(/'/g, "''") + "'::jsonb where key = '" + w.key + "'; select 1");
    await sql(`update library_roles set role = 'editor' where person_id = (select id from people where bd_member_id = ${EDITOR}) and role = 'viewer' and not guest; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
