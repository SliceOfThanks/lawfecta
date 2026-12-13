// Browser test of plan sections N and U: the stage line of the document page as a guide, and the score card that folds.
// N: four numbered steps with the current one marked; one line under them that says where the document stands and
// what to do next, with the buttons that do it (the same code path as the "Checklist" tab); a blocking item shows in
// the banner ("1 issue before approval", "Go to Step N"), and turns "Approve" off; a reader sees no buttons; a step opens a
// box with the link to the help article and Escape closes it; no "Build stage" pill; the same on a phone.
// U: the card "Can someone new follow this?" folds to one line and opens again, the choice survives a reload and a
// finished review; the tab row stays in view; a handle on the pane's left edge changes its width (320 to 520).
// Real widgets, api and database; AI stand-in (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/doc-stages-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
const { chromium, devices } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
const ATT = 5610, MATE = 5611;
const PHONE = devices["iPhone 13"];
const WIDE = { viewport: { width: 1500, height: 950 } };

async function open(browser, opts, query) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=${query || ""}`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
async function docReady(page) {
  await dela(page).locator(".dp-page").waitFor({ timeout: 20000 });
  await dela(page).locator("#ew-bar").waitFor({ timeout: 20000 });
  await page.waitForTimeout(700);
}
async function until(fn, ms) { const end = Date.now() + (ms || 10000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; }
// The stage line as the page shows it
const stageState = (page) => inShadow(page, (r) => {
  const g = r.querySelector("#ew-guide"), box = r.querySelector("#ew-stage-box"), vis = (el) => !!(el && el.getClientRects().length);
  return { steps: [].map.call(r.querySelectorAll("#ew-stages li"), (l) => ({ n: l.querySelector(".ew-stage-n").textContent, sr: l.querySelector(".sr").textContent, word: l.querySelector("button").lastChild.textContent, cls: l.className, cur: l.getAttribute("aria-current") || "", button: l.firstChild.tagName === "BUTTON", open: l.querySelector("button").getAttribute("aria-expanded") })),
    one: (r.querySelector("#ew-stage1") || {}).textContent || "", pill: !!r.querySelector("#ew-stage-pill, .ew-stage-pill"), pillWords: /\b(Build|Review|Approve|Delegate) stage\b/.test(r.querySelector("#ew-bar").innerText),
    say: g ? g.querySelector("#ew-guide-say").innerText.replace(/\s+/g, " ").trim() : null, buttons: g ? [].map.call(g.querySelectorAll(".ew-guide-acts button"), (b) => b.textContent + (b.disabled ? " (off)" : "")).join("|") : null,
    see: vis(r.querySelector("#ew-go-see")), alone: (r.querySelector("#ew-guide-alone") || {}).textContent || "", acts: !!(g && g.querySelector(".ew-guide-acts")),
    box: box ? { h: box.querySelector("h3").textContent, text: box.innerText.replace(/\s+/g, " "), link: (box.querySelector("#ew-stage-help") || {}).textContent || "", href: (box.querySelector("#ew-stage-help") || { getAttribute: () => "" }).getAttribute("href"), target: (box.querySelector("#ew-stage-help") || { getAttribute: () => "" }).getAttribute("target") } : null,
    focus: (r.activeElement || {}).id || "" };
});
const marks = (st) => st.steps.map((x) => x.n + " " + x.word + (x.cls ? " [" + x.cls + "]" : "")).join(" | ");
const STEP = (t) => ({ text: t, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } });
const BODY = (title) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close every matter the same way so nothing is left open.", scope: "Every matter that ends.", trigger: "The final invoice is paid.", before_you_start: ["Access to Clio"],
  steps: [STEP("Check the trust balance."), STEP("Send the closing letter."), STEP("Archive the file."), STEP("Mark the matter closed in Clio.")],
  timing: "Within two business days.", quality_check: ["The letter is in the file"], done_when: "The matter is closed in Clio.", related_links: [{ name: "Closing letter template", url: "https://example.com/template" }] });

(async () => {
  const browser = await chromium.launch();
  const keys = "('playbook_library', 'ai_generation', 'document_standard', 'library_workspace', 'new_layout', 'dela_workspace_v2', 'document_editor_v2', 'document_editor_tools', 'editor_workspace', 'handoff_kit', 'flex_gigs', 'independent_review', 'independent_review_score', 'help_center')";
  const was = await sql("select key, state from feature_switches where key in " + keys);
  let s, p, st;
  try {
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Stella Stage', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    // F10: the Library has a second person who can change a draft (an Editor), so the page shows the four stages
    // with "Team review"; a firm of one sees three stages (tests/pw/doc-header-test.js). Removed again at the end.
    await sql(`insert into people (bd_member_id, display_name, email) values (${MATE}, 'Tessa Teammate', '${MATE}@test.invalid') on conflict (bd_member_id) do nothing;
      insert into org_members (org_id, person_id, member_role, status) values ('${ids.org}', (select id from people where bd_member_id = ${MATE}), 'member', 'active') on conflict (org_id, person_id) do update set status = 'active';
      insert into library_roles (org_id, person_id, role, guest, added_by) values ('${ids.org}', (select id from people where bd_member_id = ${MATE}), 'editor', false, '${ids.att}') on conflict (org_id, person_id) do update set role = 'editor', guest = false, removed_at = null; select 1`);
    await sql("insert into person_review_auto (person_id, auto) values ('" + ids.att + "', true) on conflict (person_id) do update set auto = true; select 1");
    const make = async (key, title) => {
      const had = (await sql(`select id from playbooks where request_id = '${key}'`))[0];
      if (had) return had.id;
      const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle) values ('${ids.org}', '${title}', 'draft', 1, 80, '${key}', '${ids.att}', 'sop', 'INT') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '${JSON.stringify(BODY(title)).replace(/'/g, "''")}', '${ids.att}'); select 1`);
      return pb;
    };
    const A = await make("stages-doc-a", "Close a matter"), B = await make("stages-doc-b", "Close a matter alone"), C = await make("stages-doc-c", "Close a matter on a phone");
    const docUrl = (id) => "&tab=library&pb=" + id;
    const status = async (id) => (await sql("select status, approved_version, current_version from playbooks where id = '" + id + "'"))[0];
    const reopen = async (id, opts) => { if (s) await s.ctx.close(); s = await open(browser, opts || WIDE, docUrl(id)); p = s.page; await docReady(p); };
    const shot = async (name, sel) => {
      const target = sel ? dela(p).locator(sel) : p;
      await target.screenshot({ path: path.join(SHOTS, "stages-" + name + "-light.png") });
      await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
      await target.screenshot({ path: path.join(SHOTS, "stages-" + name + "-dark.png") });
      await p.emulateMedia({ colorScheme: "light" }); await p.waitForTimeout(200);
    };

    // ---------- N. A draft: four numbered steps with "Build" marked, the line, and its buttons ----------
    await reopen(A);
    st = await stageState(p);
    ok(st.steps.length === 4 && st.steps.map((x) => x.n + " " + x.word).join("|") === "1 Build|2 Team review|3 Approve|4 Delegate" && st.steps.every((x) => x.button), "a draft shows four numbered steps, each a button: " + marks(st));
    ok(st.steps[0].cls === "now" && st.steps[0].cur === "step" && st.steps[0].sr === "You are here: " && st.steps.filter((x) => x.cur).length === 1 && st.steps.slice(1).every((x) => x.cls === "" && x.sr === "Later: "), "\"1 Build\" is the one marked, and a screen reader hears \"You are here\"");
    ok(!st.pill && !st.pillWords, "there is no \"Build stage\" pill on a wide screen");
    ok(st.say === "You are writing this document. When it is ready, send it to be read or approve it." && st.buttons === "Send for review|Approve" && !st.see, "the line under the steps says what to do next, with \"Send for review\" and \"Approve\" at its right: " + st.say + " [" + st.buttons + "]");
    ok(st.alone === "Working alone? You can approve without sending it for review.", "someone who may send and approve reads that a review is not forced: " + st.alone);
    const where = await inShadow(p, (r) => { const b = (q) => r.querySelector(q).getBoundingClientRect(); return { stagesB: b("#ew-stages").bottom, guideT: b("#ew-guide").top, sayR: b("#ew-guide-say").right, actsL: b(".ew-guide-acts").left, actsT: b(".ew-guide-acts").top, sayT: b("#ew-guide-say").top, sayB: b("#ew-guide-say").bottom }; });
    ok(where.guideT >= where.stagesB - 1 && where.actsL >= where.sayR - 1 && where.actsT < where.sayB, "the line is under the steps and its buttons are at the right of the words: " + JSON.stringify(where));
    await shot("draft-wide");
    await shot("draft-line", "#ew-bar");

    // ---------- A step opens its box, with the link to the help article; Escape closes it ----------
    await dela(p).locator("#ew-stage-b-1").click();
    st = await stageState(p);
    ok(st.box && st.box.h === "Step 2: Team review" && st.steps[1].open === "true" && st.box.text.includes("What it means:") && st.box.text.includes("What to do next:") && !st.box.text.includes("Who can do it:") && !st.box.text.includes("What happens next:") && st.box.text.includes("separate from the AI review"), "a click on \"2 Team review\" opens a box with two lines: what the step means and what to do next");
    ok(st.box.link === "How a document moves from draft to delegated" && /\?tab=help&article=document-stages$/.test(st.box.href) && st.box.target === "_blank", "the box links to the help article in a new tab: " + st.box.href);
    await shot("step-box", "#ew-bar");
    await p.keyboard.press("Escape");
    st = await stageState(p);
    ok(!st.box && st.steps[1].open === "false" && st.focus === "ew-stage-b-1", "Escape closes the box and the keyboard is back on the step");
    await dela(p).locator("#ew-stage-b-0").click();
    ok((await stageState(p)).box.h === "Step 1: Build", "a click on \"1 Build\" opens the box about Build");
    await dela(p).locator("#ew-stage-b-3").click();
    ok((await stageState(p)).box.h === "Step 4: Delegate", "a click on another step changes the box to that step");
    await dela(p).locator("#ew-stage-b-3").click();
    ok(!(await stageState(p)).box, "a second click on the same step closes the box");
    // With the Help Center off the box has no link
    await sql("update feature_switches set state = 'off' where key = 'help_center'; select 1");
    await reopen(A);
    await dela(p).locator("#ew-stage-b-2").click();
    st = await stageState(p);
    ok(st.box && st.box.h === "Step 3: Approve" && !st.box.link, "with the Help Center off the box shows its words and no link");
    await sql("update feature_switches set state = 'everyone' where key = 'help_center'; select 1");

    // ---------- Only the buttons this person may use ----------
    const noApprove = async (route) => { const r = await route.fetch(); const j = await r.json(); if (j && j.approver) j.approver.can_approve = false; if (j && j.role === "administrator") j.role = "editor"; await route.fulfill({ response: r, json: j }); };
    await p.route("**/playbooks/get?*", noApprove);
    await p.reload(); await docReady(p);
    st = await stageState(p);
    ok(st.say === "You are writing this document. When it is ready, send it to be read." && st.buttons === "Send for review" && !st.alone, "a person who may edit and may not approve sees \"Send for review\" only, and no line about working alone: " + st.say + " [" + st.buttons + "]");
    await dela(p).locator("#ew-tab-checklist").click();
    ok(await inShadow(p, (r) => !!r.querySelector("#qc-send") && !r.querySelector("#qc-approve")), "the \"Checklist\" tab offers that person the same: \"Send for review\" and no \"Approve this document\"");
    await p.unroute("**/playbooks/get?*", noApprove);
    const reader = async (route) => { const r = await route.fetch(); const j = await r.json(); if (j && j.approver) j.approver.can_approve = false; if (j && j.role) j.role = "viewer"; await route.fulfill({ response: r, json: j }); };
    await p.route("**/playbooks/get?*", reader);
    await p.reload(); await docReady(p);
    st = await stageState(p);
    ok(st.steps.length === 4 && st.steps[0].cls === "now" && st.say === "This document is being written. It is not approved yet." && !st.acts && st.buttons === "" && !st.alone, "a reader sees the steps and the line, and no buttons: " + st.say);
    await dela(p).locator("#ew-stage-b-0").click();
    ok((await stageState(p)).box.h === "Step 1: Build", "a reader can still open the box about a step");
    await p.unroute("**/playbooks/get?*", reader);

    // ---------- A blocking item shows in the line, turns the buttons off, and "See them" opens the "Checklist" tab ----------
    // Two Accountable people on step 1 (a version is never changed in real use: the test database is told to allow it once)
    await sql("set local session_replication_role = replica; update playbook_versions set body = jsonb_set(body, '{steps,0,raci}', '{\"Paralegal\": \"R,A\", \"Attorney\": \"A\"}') where playbook_id = '" + A + "' and version = 1; select 1");
    await reopen(A);
    st = await stageState(p);
    ok(/^1 issue before approval Step 1 /.test(st.say) && !st.see, "with one blocking item the banner says \"1 issue before approval\" and what it is: " + st.say);
    ok(st.buttons === "Go to Step 1 →|Send for review (off)|Approve (off)" && !st.alone, "\"Send for review\" and \"Approve\" are off while something blocks: " + st.buttons);
    await dela(p).locator("#ew-tab-checklist").click();
    ok(await inShadow(p, (r) => r.querySelector("#qc-approve").disabled && r.querySelector("#qc-send").disabled && r.querySelector("#qc-answer").textContent === "1 thing to fix before approval."), "the \"Checklist\" tab says the same and its buttons are off too");
    await dela(p).locator("#ew-go-approve").click({ force: true }).catch(() => {});
    await p.waitForTimeout(500);
    ok((await status(A)).status === "draft", "a click on \"Approve\" while it is off approves nothing");
    await shot("blocked-line", "#ew-bar");
    // "Go to Step 1" goes to the step, as "Go to it" in the checklist does ("See them", for several items, is in doc-header-test.js)
    await dela(p).locator("#ew-go-step").click();
    await p.waitForTimeout(400);
    ok(await inShadow(p, (r) => { const a = r.activeElement; return !!a && a.classList.contains("dp-step") && a.getAttribute("data-i") === "0"; }), "\"Go to Step 1\" in the banner goes to step 1 of the document");
    await sql("set local session_replication_role = replica; update playbook_versions set body = jsonb_set(body, '{steps,0,raci}', '{\"Paralegal\": \"R\", \"Attorney\": \"A\"}') where playbook_id = '" + A + "' and version = 1; select 1");

    // ---------- "Send for review" from the line does what the tab's button does ----------
    await reopen(A);
    st = await stageState(p);
    ok(st.buttons === "Send for review|Approve" && !st.see, "with the item fixed the buttons are on again: " + st.buttons);
    await dela(p).locator("#ew-go-send").click();
    ok(await until(async () => (await status(A)).status === "in_review"), "\"Send for review\" on the line sends the document for review (its status is \"in review\")");
    await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot, l = r.querySelector("#ew-stages li.now"); return l && l.textContent.includes("Team review"); }, null, { timeout: 15000 });
    await p.waitForTimeout(500);
    st = await stageState(p);
    ok(st.steps[0].cls === "done" && st.steps[0].n === "✓" && st.steps[0].sr === "Done: " && st.steps[1].cls === "now" && st.steps[1].n === "2" && st.steps[1].cur === "step" && st.steps[2].cls === "" && st.steps[3].cls === "", "a document in review shows \"Build\" with a tick and \"2 Team review\" marked: " + marks(st));
    ok(st.say === "Waiting for the author or the administrator to read it." && st.buttons === "Approve" && !st.alone && !st.pill, "its line says who it waits for, with \"Approve\" for someone allowed, and no \"Back to draft\": " + st.say + " [" + st.buttons + "]");
    await dela(p).locator("#ew-tab-checklist").click();
    ok(await inShadow(p, (r) => !r.querySelector("#qc-send") && !!r.querySelector("#qc-approve") && !r.querySelector("#qc-approve").disabled), "the \"Checklist\" tab agrees: no \"Send for review\", and \"Approve this document\" is on");
    await shot("review-line", "#ew-bar");

    // ---------- "Approve" from the line approves, and the line then offers "Delegate" ----------
    await dela(p).locator("#ew-go-approve").click();
    ok(await until(async () => (await status(A)).status === "approved"), "\"Approve\" on the line approves the document");
    const doneA = await status(A);
    await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot, l = r.querySelector("#ew-stages li.now"); return l && l.textContent.includes("Delegate"); }, null, { timeout: 15000 });
    await p.waitForTimeout(500);
    st = await stageState(p);
    ok(doneA.approved_version === doneA.current_version && st.steps.slice(0, 3).every((x) => x.cls === "done" && x.n === "✓") && st.steps[3].cls === "now" && st.steps[3].n === "4", "an approved document shows three ticks and \"4 Delegate\" marked: " + marks(st));
    ok(st.say === "Approved. Version " + doneA.approved_version + " is the one in use." && st.buttons === "Delegate", "its line names the real version in use, with \"Delegate\": " + st.say + " [" + st.buttons + "]");
    await shot("approved-line", "#ew-bar");
    await dela(p).locator("#ew-go-delegate").click();
    await p.waitForTimeout(400);
    // Plan section P: the line's "Delegate" opens the "Delegate" tab of Ask Dela AI, as "Post a Flex Gig" in the header does
    const dgTab = (r) => { const t = r.querySelector("#ew-tab-delegate"); return !!t && t.getAttribute("aria-selected") === "true" && !!r.querySelector("#ew-askbody #ew-delegate") && !r.querySelector("#dp-panel") && r.querySelector("#dp-open-delegate").textContent === "Post a Flex Gig"; };
    ok(await inShadow(p, dgTab), "\"Delegate\" on the line opens the \"Delegate\" tab, the same one \"Post a Flex Gig\" in the header opens");
    await dela(p).locator("#ew-go-delegate").click();
    await p.waitForTimeout(300);
    ok(await inShadow(p, dgTab), "a second click keeps the tab open");

    // ---------- Review is not forced: a draft is approved straight from Build ----------
    await reopen(B);
    st = await stageState(p);
    ok(st.steps[0].cls === "now" && st.alone.startsWith("Working alone?"), "a second draft is at Build");
    await dela(p).locator("#ew-go-approve").click();
    ok(await until(async () => (await status(B)).status === "approved"), "\"Approve\" on the line approves a draft that was never sent for review");

    // ---------- A tablet-size screen: the same line, no pill ----------
    await reopen(C, { viewport: { width: 820, height: 1000 } });
    st = await stageState(p);
    ok(st.steps.length === 4 && !st.pill && !st.pillWords && st.buttons === "Send for review|Approve" && await fits(p), "on a tablet-size screen the steps, the line and its buttons show, with no pill, and the page fits");

    // ---------- A phone: "Step 1 of 4: Build", with the line and its buttons under it ----------
    await reopen(C, PHONE);
    st = await stageState(p);
    const ph = await inShadow(p, (r) => { const b = (q) => { const x = r.querySelector(q).getBoundingClientRect(); return { t: Math.round(x.top), b: Math.round(x.bottom), l: Math.round(x.left), r: Math.round(x.right) }; }; return { one: b("#ew-stage1"), guide: b("#ew-guide"), send: b("#ew-go-send"), approve: b("#ew-go-approve"), vw: window.innerWidth, tag: r.querySelector("#ew-stage1").tagName }; });
    ok(st.one === "Step 1 of 4: Build" && st.steps.length === 0 && !st.pill && !st.pillWords && ph.tag === "BUTTON", "on a phone the first line is \"Step 1 of 4: Build\", with no pill");
    ok(st.say === "You are writing this document. When it is ready, send it to be read or approve it." && st.buttons === "Send for review|Approve" && ph.guide.t >= ph.one.b - 1 && ph.send.t >= ph.one.b && ph.approve.r <= ph.vw && ph.send.l >= 0 && await fits(p), "the same line and buttons are under it and fit the screen: " + JSON.stringify(ph));
    await shot("draft-phone");
    await dela(p).locator("#ew-stage1").click();
    st = await stageState(p);
    ok(st.box && st.box.h === "Step 1: Build" && st.box.link === "How a document moves from draft to delegated" && await fits(p), "a tap on \"Step 1 of 4: Build\" opens the same box, and the page still fits");
    await shot("step-box-phone");
    await p.keyboard.press("Escape");
    ok(!(await stageState(p)).box, "Escape closes the box on a phone too");
    await dela(p).locator("#ew-go-send").click();
    ok(await until(async () => (await status(C)).status === "in_review"), "\"Send for review\" works from the phone line");
    await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot, l = r.querySelector("#ew-stage1"); return l && l.textContent === "Step 2 of 4: Team review"; }, null, { timeout: 15000 });
    await p.waitForTimeout(400);
    st = await stageState(p);
    ok(st.one === "Step 2 of 4: Team review" && st.say === "Waiting for the author or the administrator to read it." && st.buttons === "Approve", "in review the phone says \"Step 2 of 4: Team review\" with the line and \"Approve\"");

    // ---------- U. The score card folds to one line and opens again ----------
    await reopen(C);
    ok(await until(async () => inShadow(p, (r) => !!r.querySelector("#ew-score #rv-num") && !r.querySelector("#ew-score-busy")), 40000), "the document has a review with a score");
    const runs = async () => (await sql("select count(*)::int n from doc_independent_reviews where playbook_id = '" + C + "'"))[0].n;
    const card = () => inShadow(p, (r) => { const c = r.querySelector("#ew-score"), body = r.querySelector("#ew-askbody"), tabs = r.querySelector(".ew-tabs"), b = (el) => { const x = el.getBoundingClientRect(); return { t: Math.round(x.top), b: Math.round(x.bottom), h: Math.round(x.height) }; };
      return { folded: c.classList.contains("folded"), h: b(c).h, h3: (c.querySelector("h3") || {}).textContent || "", words: (c.querySelector("#ew-score-words") || {}).textContent || "", link: (c.querySelector("#ew-score-open") || {}).textContent || "", num: (c.querySelector("#rv-num") || {}).textContent || "",
        arrow: c.querySelector("#ew-score-fold").getAttribute("aria-expanded"), label: c.querySelector("#ew-score-fold").getAttribute("aria-label"), body: b(body), tabs: b(tabs), tab: r.querySelector(".ew-tab[aria-selected=true]").id, focus: (r.activeElement || {}).id || "" }; });
    const kept = () => p.evaluate(() => JSON.parse(localStorage.getItem("dela_editor_layout3") || "{}"));
    const openCard = await card();
    const toFix = Number((/\((\d+)\)/.exec(openCard.link) || [0, 0])[1]);
    ok(!openCard.folded && openCard.h3 === "Can someone new follow this?" && openCard.arrow === "true" && /^\d+\/100$/.test(openCard.num), "the card is open at first, with an arrow at its top right: " + openCard.label);
    const arrowAt = await inShadow(p, (r) => { const c = r.querySelector("#ew-score").getBoundingClientRect(), a = r.querySelector("#ew-score-fold").getBoundingClientRect(); return { right: Math.round(c.right - a.right), top: Math.round(a.top - c.top) }; });
    ok(arrowAt.right >= 0 && arrowAt.right < 24 && arrowAt.top >= 0 && arrowAt.top < 24, "the arrow is at the top right of the card: " + JSON.stringify(arrowAt));
    await shot("score-open", "#ew-ask");
    await dela(p).locator("#ew-score-fold").click();
    let fc = await card();
    const band = await inShadow(p, (r) => (r.querySelector("#ew-score-band") || {}).textContent || "");
    ok(fc.folded && !fc.h3 && fc.h <= 48 && fc.h < openCard.h - 40 && fc.arrow === "false" && fc.focus === "ew-score-fold", "a click on the arrow folds the card to one thin line (" + fc.h + "px, was " + openCard.h + "px), with the same arrow to open it again");
    ok(new RegExp("^Score " + openCard.num.replace("/", "\\/") + " · .+$").test(fc.words) && fc.link === (toFix ? toFix + " to fix" : "See the review"), "the folded line has the real score, its words and the count: " + fc.words + " · " + fc.link);
    ok(fc.body.h >= openCard.body.h + 40 && fc.tabs.t < openCard.tabs.t, "the tabs move up and their list is taller when the card is folded: " + openCard.body.h + "px, then " + fc.body.h + "px");
    ok((await kept()).fold === true, "the choice is kept on this browser");
    await shot("score-folded", "#ew-ask");
    await dela(p).locator("#ew-score-open").click();
    await p.waitForTimeout(300);
    fc = await card();
    ok(fc.tab === "ew-tab-review" && fc.folded, "the count in the folded line opens what to fix (the \"AI review\" tab), and the card stays folded");

    // The tab row stays in view when the content under it is scrolled
    const before = await card();
    const scrolled = await inShadow(p, (r) => { const b = r.querySelector("#ew-askbody"); b.scrollTop = 99999; return b.scrollTop; });
    await p.waitForTimeout(200);
    const after = await card();
    const pane = await inShadow(p, (r) => { const x = r.querySelector("#ew-ask").getBoundingClientRect(); return { t: Math.round(x.top), b: Math.round(x.bottom) }; });
    ok(scrolled > 50 && after.tabs.t === before.tabs.t && after.tabs.t >= pane.t && after.tabs.b <= pane.b && await inShadow(p, (r) => getComputedStyle(r.querySelector(".ew-tabs")).position === "sticky"), "with the tab's content scrolled " + scrolled + "px the row of tabs has not moved");

    // The fold survives a reload, and a review that finishes
    await p.reload(); await docReady(p);
    ok(await until(async () => inShadow(p, (r) => !!r.querySelector("#ew-score"))), "the page is back");
    fc = await card();
    ok(fc.folded && fc.words.startsWith("Score "), "after a reload the card is still folded: " + fc.words);
    const slow = async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue(); };
    await p.route("**/documents/review", slow);
    const r0 = await runs();
    await dela(p).locator("#ew-tab-review").click();
    await inShadow(p, (r) => { r.querySelector("#rv-run").click(); });
    ok(await until(async () => (await card()).words.includes("Updating..."), 5000), "while a review runs the folded line says \"Updating...\": " + (await card()).words);
    ok((await card()).folded, "the card does not open by itself while the review runs");
    ok(await until(async () => (await runs()) === r0 + 1 && !(await card()).words.includes("Updating..."), 40000), "the review finishes");
    await p.unroute("**/documents/review", slow);
    fc = await card();
    ok(fc.folded && /^Score \d+\/100 · /.test(fc.words), "after the review the card is still folded, with the score: " + fc.words);
    // A change that is saved is reviewed by itself ("Review after every save"): the card is painted again, still folded
    await dela(p).locator("#ew-tab-chat").click();
    if (await dela(p).locator("#dp-new-draft").count()) await dela(p).locator("#dp-new-draft").click();
    await dela(p).locator(".dp-page .dp-t.rich").first().click(); await p.keyboard.press("End"); await p.keyboard.type(" Keep the file.");
    await dela(p).locator("#dp-save").click();
    ok(await until(async () => (await runs()) === r0 + 2 && !(await card()).words.includes("Updating..."), 40000), "a saved change is reviewed by itself");
    await p.waitForTimeout(500);
    fc = await card();
    ok(fc.folded && /^Score \d+\/100 \u00b7 /.test(fc.words), "and the card that was painted again is still folded: " + fc.words);
    await dela(p).locator("#ew-score-fold").click();
    fc = await card();
    ok(!fc.folded && fc.h3 === "Can someone new follow this?" && fc.arrow === "true" && /^\d+\/100$/.test(fc.num) && (await kept()).fold === false, "the arrow opens the card again, and that is kept too");
    await p.reload(); await docReady(p);
    ok(await until(async () => inShadow(p, (r) => !!r.querySelector("#ew-score"))) && !(await card()).folded, "after a reload the card is open");

    // ---------- U. The handle on the pane's left edge ----------
    const widths = () => inShadow(p, (r) => ({ ask: Math.round(r.querySelector("#ew-ask").getBoundingClientRect().width), doc: Math.round(r.querySelector("#ew-grid > .dp-wrap").getBoundingClientRect().width), now: r.querySelector("#ew-grip").getAttribute("aria-valuenow"), grip: (() => { const g = r.querySelector("#ew-grip").getBoundingClientRect(), a = r.querySelector("#ew-ask").getBoundingClientRect(); return { left: Math.round(g.left - a.left), w: Math.round(g.width), h: Math.round(g.height) }; })(), role: r.querySelector("#ew-grip").getAttribute("role"), tab: r.querySelector("#ew-grip").tabIndex }));
    let w0 = await widths();
    ok(w0.ask === 340 && w0.grip.left <= 1 && w0.grip.w >= 6 && w0.grip.h > 200 && w0.role === "separator" && w0.tab === 0, "\"Ask Dela AI\" is 340 pixels wide at first, with a handle down its left edge that the keyboard can reach: " + JSON.stringify(w0));
    await dela(p).locator("#ew-grip").focus();
    await p.keyboard.press("ArrowLeft"); await p.keyboard.press("ArrowLeft");
    let w1 = await widths();
    ok(w1.ask === 380 && w1.doc === w0.doc - 40 && w1.now === "380", "the left arrow key makes the pane 20 pixels wider each time, and the document that much narrower: " + w1.ask + " and " + w1.doc);
    for (let i = 0; i < 12; i++) await p.keyboard.press("ArrowRight");
    w1 = await widths();
    ok(w1.ask === 320 && w1.now === "320", "the right arrow key makes it narrower, and it stops at 320 pixels: " + w1.ask);
    for (let i = 0; i < 14; i++) await p.keyboard.press("ArrowLeft");
    w1 = await widths();
    ok(w1.ask === 520 && w1.now === "520" && w1.doc === w0.doc - 180, "and it stops at 520 pixels: " + w1.ask);
    const drag = async (dx) => { const g = await dela(p).locator("#ew-grip").boundingBox(); await p.mouse.move(g.x + g.width / 2, g.y + 200); await p.mouse.down(); await p.mouse.move(g.x + g.width / 2 + dx / 2, g.y + 210, { steps: 4 }); await p.mouse.move(g.x + g.width / 2 + dx, g.y + 220, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(200); };
    await drag(100);
    w1 = await widths();
    ok(w1.ask === 420 && w1.doc === w0.doc - 80, "dragging the handle 100 pixels to the right makes the pane 100 pixels narrower: " + w1.ask);
    await shot("pane-wide");
    await drag(-300);
    ok((await widths()).ask === 520, "dragging far to the left stops at 520 pixels");
    await drag(600);
    ok((await widths()).ask === 320, "dragging far to the right stops at 320 pixels");
    await drag(-130);
    w1 = await widths();
    ok(w1.ask === 450 && (await kept()).askW === 450, "the width is kept on this browser: " + JSON.stringify(await kept()));
    await p.reload(); await docReady(p);
    w1 = await widths();
    ok(w1.ask === 450 && w1.now === "450", "after a reload the pane is as wide as it was left: " + w1.ask);
    // On a less wide screen the pane stops earlier, so the document keeps room
    await p.setViewportSize({ width: 1320, height: 950 }); await p.waitForTimeout(900);
    await dela(p).locator("#ew-grip").focus();
    for (let i = 0; i < 6; i++) await p.keyboard.press("ArrowLeft");
    w1 = await widths();
    ok(w1.ask > 450 && w1.ask < 520 && w1.doc >= 300 && w1.now === String(w1.ask) && await fits(p), "on a less wide screen the pane stops where the document still has 300 pixels: " + JSON.stringify([w1.ask, w1.doc]));
    await p.setViewportSize({ width: 1500, height: 950 }); await p.waitForTimeout(900);
    // The fold and the wider pane together, in both themes
    await dela(p).locator("#ew-score-fold").click();
    await shot("folded-and-wide");
    await dela(p).locator("#ew-score-fold").click();
    // On a tablet-size screen and on a phone there is no handle
    await reopen(C, { viewport: { width: 820, height: 1000 } });
    await p.waitForTimeout(400);
    ok(await inShadow(p, (r) => !!r.querySelector("#ew-ask") && !r.querySelector("#ew-grip")), "on a tablet-size screen \"Ask Dela AI\" is open beside the document and has no handle");
    await reopen(C, PHONE);
    await dela(p).locator("#ew-t-ask").click();
    await p.waitForTimeout(500);
    ok(await inShadow(p, (r) => !!r.querySelector("#ew-ask") && !r.querySelector("#ew-grip") && !!r.querySelector("#ew-score-fold")), "on a phone the sheet has no handle, and the card can still be folded");
    await dela(p).locator("#ew-score-fold").click();
    ok(await inShadow(p, (r) => r.querySelector("#ew-score").classList.contains("folded")) && await fits(p), "the card folds on a phone too");
    await shot("score-folded-phone");
    await dela(p).locator("#ew-score-fold").click();
    console.log(passed + " browser checks passed");
  } finally {
    for (const w of was) await sql("update feature_switches set state = '" + w.state + "' where key = '" + w.key + "'; select 1");
    await sql(`update library_roles set removed_at = now() where removed_at is null and person_id = (select id from people where bd_member_id = ${MATE}); update org_members set status = 'removed' where person_id = (select id from people where bd_member_id = ${MATE}); select 1`).catch(() => null);
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
