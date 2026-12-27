// Browser test of plan section J: the "Checklist" tab of "Ask Dela AI" on the document page (editor workspace on).
// One line that answers "can I approve?", "Fix before approval", "Suggestions (optional)", "Go to it" and
// "Work on this with Dela AI" on each row, and "Next step" with a line under each button. With the editor workspace
// off the older quality panel still works. Real widgets, api and database; AI stand-in (tests/pw/server.ts).
// Needs tools/dbtest.sh, then tests/pw/server.ts.   node tests/pw/doc-checklist-test.js   (BASE picks the server)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }

async function open(browser, uid, theme) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, colorScheme: theme || "light" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    const rel = u.pathname.split("@")[1].split("/").slice(1).join("/");
    route.fulfill({ path: path.join(ROOT, rel), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=`);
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
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2000));
}
const click = (page, name) => dela(page).getByRole("button", { name: name, exact: true }).first().click();
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
async function makeMember(bd, side, plan) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, 'Member ${bd}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}
// The "Checklist" tab as the page shows it
const tabState = (page) => inShadow(page, (r) => {
  const q = r.querySelector("#ew-askbody #quality-check"), one = (s) => (q && q.querySelector(s) ? q.querySelector(s).innerText.trim() : null);
  if (!q) return null;
  return { answer: one("#qc-answer"), bad: q.querySelector("#qc-answer").classList.contains("bad"), heads: [].map.call(q.querySelectorAll("h3"), (x) => x.textContent),
    rows: [].map.call(q.querySelectorAll(".qc-row"), (x) => ({ id: x.getAttribute("data-check"), level: x.classList.contains("blocking") ? "blocking" : "attention", title: x.querySelector(".qc-title").textContent, more: !!x.querySelector("details"), open: !!(x.querySelector("details") || {}).open,
      buttons: [].map.call(x.querySelectorAll("button"), (b) => b.textContent) })),
    passed: one(".qc-passed summary"), passedOpen: !!(q.querySelector(".qc-passed") || {}).open, about: one(".qc-about summary"), aboutOpen: q.querySelector(".qc-about").open, aboutText: q.querySelector(".qc-about p").textContent,
    send: one("#qc-send"), sendOff: !!(q.querySelector("#qc-send") || {}).disabled, sendSay: one("#qc-send-say"), approve: one("#qc-approve"), approveOff: !!(q.querySelector("#qc-approve") || {}).disabled, approveSay: one("#qc-approve-say"),
    buttons: [].map.call(q.querySelectorAll("button"), (b) => b.textContent), text: q.innerText, order: [].map.call(q.children, (x) => x.id || x.className) };
});

(async () => {
  const browser = await chromium.launch();
  const before = await sql("select key, state from feature_switches where key in ('document_editor_v2', 'editor_workspace', 'handoff_kit', 'document_standard', 'ai_generation', 'playbook_library')");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'playbook_library', 'document_standard', 'document_editor_v2', 'editor_workspace'); update feature_switches set state = 'off' where key = 'handoff_kit'; select 1");
    await makeMember(4470, "attorney", "att_business");
    const MINE = "org_id = (select o.id from organizations o join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 4470)";

    // ---------- A draft SOP from a starter ----------
    let s = await open(browser, 4470), p = s.page;
    // F10: the Library gets a second person who can change a draft (an Editor), so "Send for review" is offered;
    // a firm of one is not offered it (tests/pw/doc-header-test.js). Removed again at the end.
    await sql(`insert into people (bd_member_id, display_name, email) values (4479, 'Tessa Teammate', '4479@test.invalid') on conflict (bd_member_id) do nothing;
      insert into org_members (org_id, person_id, member_role, status) values ((select o.id from organizations o join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 4470 and o.kind in ('attorney_personal', 'firm') limit 1), (select id from people where bd_member_id = 4479), 'member', 'active') on conflict (org_id, person_id) do update set status = 'active';
      insert into library_roles (org_id, person_id, role, guest, added_by) values ((select o.id from organizations o join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 4470 and o.kind in ('attorney_personal', 'firm') limit 1), (select id from people where bd_member_id = 4479), 'editor', false, (select id from people where bd_member_id = 4470)) on conflict (org_id, person_id) do update set role = 'editor', guest = false, removed_at = null; select 1`);
    await click(p, "Library");
    await waitFor(p, "Document library");
    await click(p, "New document");
    await waitFor(p, "Save and continue");
    await dela(p).getByLabel("Firm size").selectOption("2-5");
    await click(p, "Save and continue");
    await dela(p).locator("summary", { hasText: "INT | Intake and conflicts" }).click();
    await dela(p).locator(".row", { hasText: "Run a conflict check" }).getByRole("button", { name: "Start" }).click();
    await waitFor(p, "About this process");
    await click(p, "Draft it with Dela AI");
    await dela(p).locator("#ew-bar").waitFor({ timeout: 30000 });
    await dela(p).locator("#ew-tab-checklist").click();
    const docId = (await sql("select id from playbooks where title = 'Run a conflict check' and " + MINE + " order by created_at desc limit 1"))[0].id;
    const reopen = async () => { await s.ctx.close(); s = await open(browser, 4470); p = s.page; const u = new URL(p.url()); u.searchParams.set("tab", "library"); u.searchParams.set("pb", docId); await p.goto(u.toString()); await dela(p).locator(".dp-page").waitFor({ timeout: 20000 }); await p.waitForTimeout(800); };
    const shot = async (name) => {
      await inShadow(p, (r) => { r.querySelector("#ew-askbody").scrollTop = 0; }); await p.evaluate(() => window.scrollTo(0, 0));
      await p.screenshot({ path: path.join(SHOTS, name + "-light.png") });
      await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(SHOTS, name + "-dark.png") });
      await p.emulateMedia({ colorScheme: "light" }); await p.waitForTimeout(200);
    };

    // ---------- Nothing blocks approval: the one-line answer, the suggestions and the next step ----------
    let st = await tabState(p);
    const nSugg = (await sql("select attention, blocking from playbooks where id = '" + docId + "'"))[0];
    ok(st && nSugg.blocking === 0 && nSugg.attention >= 2 && st.answer === "Ready to approve. " + nSugg.attention + " optional suggestions." && !st.bad && st.order[0] === "qc-answer", "with nothing blocking, the tab opens with the one-line answer and the real count: " + st.answer);
    ok(st.heads.join("|") === "Suggestions (optional)|Next step" && st.rows.length === nSugg.attention && st.rows.every((r) => r.level === "attention"), "\"Suggestions (optional)\" heads one row per optional item, and there is no \"Fix before approval\" heading: " + st.heads.join("|"));
    const skipped = st.rows.find((r) => r.id === "skipped"), hand = st.rows.find((r) => r.id === "handoffs");
    ok(st.rows.every((r) => r.buttons.includes("Work on this with Dela AI")), "every row has \"Work on this with Dela AI\"");
    ok(skipped && /^Answer \d+ skipped process questions?$/.test(skipped.title) && !skipped.buttons.includes("Go to it") && hand && hand.buttons[0] === "Go to it", "a row about a step has \"Go to it\", and a row with no place in the document does not: " + JSON.stringify([skipped, hand]));
    ok(skipped.more && !skipped.open && !st.text.includes("You skipped:"), "the long detail (the skipped questions) is closed at first");
    await dela(p).locator('.qc-row[data-check="skipped"] summary').click();
    ok((await inShadow(p, (r) => r.querySelector('.qc-row[data-check="skipped"] details p').textContent)).startsWith("You skipped: "), "a click on \"Details\" opens the list of skipped questions");
    const nPass = (await inShadow(p, (r) => r.querySelectorAll(".qc-passed li").length));
    ok(nPass > 1 && st.passed === nPass + " checks passed" && !st.passedOpen, "\"" + st.passed + "\" is the real count and stays closed");
    ok(st.about === "About this checklist" && !st.aboutOpen && st.aboutText.includes("do not confirm it is legally correct") && st.order[1].includes("qc-about"), "the note that the checks do not confirm the document is legally correct is under \"About this checklist\", closed until clicked");
    ok(!st.text.includes("Items marked") && !st.text.includes("Nothing is required before approval") && !st.text.includes("Required before approval"), "the two grey paragraphs and the badges are gone");
    ok(st.send === "Send for review" && !st.sendOff && st.sendSay === "Asks the author and the administrator to read this draft. Nothing is approved yet.", "\"Send for review\" says what it does: " + st.sendSay);
    ok(st.approve === "Approve this document" && !st.approveOff && st.approveSay === "Makes version 1 the approved procedure your team and freelancers follow.", "\"Approve this document\" says what it does, with the real version number: " + st.approveSay);
    ok(!st.buttons.includes("Save") && !st.buttons.includes("Approve") && !st.buttons.some((b) => b.includes("Explain these findings")) && (await inShadow(p, (r) => !r.querySelector("#ew-askbody [data-helper=explain_findings]"))), "the tab has no \"Save\" and no \"Explain these findings\": " + st.buttons.join("|"));
    await shot("checklist-ready");

    // ---------- "Go to it" scrolls the document to the step ----------
    const top = () => inShadow(p, (r) => { const el = r.querySelector('.dp-step[data-i="1"]'), b = el.getBoundingClientRect(); return { top: Math.round(b.top), here: el.classList.contains("rv-here"), focus: r.activeElement === el }; });
    await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, el = r.querySelector('.dp-step[data-i="1"]'); let x = el; while (x && x.nodeType === 1) { if (x.scrollHeight > x.clientHeight + 4) x.scrollTop = x.scrollHeight; x = x.parentNode && x.parentNode.host ? x.parentNode.host : x.parentNode; } window.scrollTo(0, document.documentElement.scrollHeight); });
    const before2 = await top();
    await dela(p).locator('.qc-row[data-check="handoffs"]').getByRole("button", { name: /^Go to it/ }).click();
    await p.waitForTimeout(300);
    const after2 = await top();
    ok(before2.top < 0 && after2.top >= 0 && after2.top < 500 && after2.here && after2.focus, "\"Go to it\" scrolls the document to the step the item is about and marks it: " + JSON.stringify([before2, after2]));

    // ---------- "Work on this with Dela AI" opens "Chat" with the item ----------
    await dela(p).locator('.qc-row[data-check="handoffs"]').getByRole("button", { name: /^Work on this with Dela AI/ }).click();
    await p.waitForTimeout(400);
    let chat = await inShadow(p, (r) => { const t = r.querySelector('#ew-ask textarea[aria-label="Message about this document"]'); return { tab: r.querySelector("#ew-tab-chat").getAttribute("aria-selected"), typed: t ? t.value : "", focus: r.activeElement === t }; });
    ok(chat.tab === "true" && chat.typed.includes("Each step says what it hands on") && chat.typed.includes("pass the work to another role") && chat.focus, "\"Work on this with Dela AI\" opens \"Chat\" with the item in the message box: " + chat.typed.slice(0, 120));

    // ---------- With the editor workspace off, the older panel beside the document still works ----------
    await sql("update feature_switches set state = 'off' where key = 'editor_workspace'; select 1");
    await reopen();
    let old = await inShadow(p, (r) => { const q = r.querySelector(".dp-side #dp-quality #quality-check"); return q ? { text: q.innerText, buttons: [].map.call(q.querySelectorAll("button"), (b) => b.textContent), helper: !!q.querySelector("[data-helper=explain_findings]"), tab: !!r.querySelector("#ew-ask"), answer: !!q.querySelector("#qc-answer") } : null; });
    ok(old && !old.tab && !old.answer && old.text.includes("Quality check") && old.text.includes("Items marked \"Required before approval\" must be fixed first.") && old.text.includes("checks passed") && old.text.includes("Suggestion"), "with the editor workspace off, the older quality panel is beside the document with its own words");
    ok(old.buttons.includes("Save") && old.buttons.includes("Send for review") && old.buttons.includes("Approve") && !old.buttons.includes("Approve this document") && old.helper, "the older panel keeps \"Save\", \"Send for review\", \"Approve\" and \"Explain these findings\": " + old.buttons.join("|"));
    await sql("update feature_switches set state = 'everyone' where key = 'editor_workspace'; select 1");

    // ---------- A blocking item: the answer changes, and approval is off with the reason ----------
    // Two Accountable people on step 1 (a version is never changed in real use: the test database is told to allow it once)
    await sql("set local session_replication_role = replica; update playbook_versions set body = jsonb_set(body, '{steps,0,raci}', '{\"Paralegal\": \"R,A\", \"Attorney\": \"A\"}') where playbook_id = '" + docId + "' and version = 1; select 1");
    await reopen();
    await dela(p).locator("#ew-bar").waitFor({ timeout: 15000 });
    const badge = await inShadow(p, (r) => r.querySelector("#ew-tab-checklist").innerText.replace(/\s+/g, " "));
    await dela(p).locator("#ew-tab-checklist").click();
    st = await tabState(p);
    ok(st.answer === "1 thing to fix before approval." && st.bad && badge.includes("1"), "with one blocking item the answer is \"1 thing to fix before approval.\", and the tab carries the count: " + badge);
    ok(st.heads.join("|") === "Fix before approval|Suggestions (optional)|Next step" && st.rows[0].level === "blocking" && st.rows.filter((r) => r.level === "blocking").length === 1, "\"Fix before approval\" comes first with its row, then \"Suggestions (optional)\": " + st.heads.join("|"));
    ok(st.rows[0].id === "one_a" && st.rows[0].buttons[0] === "Go to it" && st.rows[0].buttons[1] === "Work on this with Dela AI" && st.rows[0].title.length < 120, "the blocking row says what to do and has \"Go to it\" and \"Work on this with Dela AI\": " + JSON.stringify(st.rows[0]));
    ok(st.approve === "Approve this document" && st.approveOff && st.approveSay === "Off until you fix the 1 thing under \"Fix before approval\".", "\"Approve this document\" is off and its line says what blocks it: " + st.approveSay);
    ok(st.sendOff && st.sendSay === st.approveSay, "\"Send for review\" is off for the same reason");
    await dela(p).locator("#qc-approve").click({ force: true }).catch(() => {});
    await p.waitForTimeout(500);
    ok((await sql("select status from playbooks where id = '" + docId + "'"))[0].status === "draft", "a click on the button while it is off approves nothing");
    await shot("checklist-blocked");
    // Someone who may edit but not approve sees "Send for review" only
    const noApprove = async (route) => { const r = await route.fetch(); const j = await r.json(); if (j && j.approver) j.approver.can_approve = false; await route.fulfill({ response: r, json: j }); };
    await p.route("**/playbooks/get?*", noApprove);
    await p.reload(); await dela(p).locator("#ew-bar").waitFor({ timeout: 20000 }); await p.waitForTimeout(800);
    await dela(p).locator("#ew-tab-checklist").click();
    st = await tabState(p);
    ok(st.send === "Send for review" && st.approve === null, "a person who may not approve sees \"Send for review\" and no \"Approve this document\"");
    await p.unroute("**/playbooks/get?*", noApprove);
    await reopen();
    await dela(p).locator("#ew-tab-checklist").click();
    // The one-click fix stays on the row and lifts the block
    await dela(p).locator('.qc-row[data-check="one_a"]').getByRole("button", { name: /^Fix it/ }).click();
    await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot, t = r.querySelector("#ew-tab-checklist"); const c = t && t.querySelector(".ew-count"); return t && (!c || c.style.display === "none"); }, null, { timeout: 20000 });
    await p.waitForTimeout(800);
    await dela(p).locator("#ew-tab-checklist").click();
    st = await tabState(p);
    ok(st.answer.startsWith("Ready to approve.") && !st.heads.includes("Fix before approval") && !st.approveOff && /^Makes version \d+ the approved procedure/.test(st.approveSay), "after the fix the answer is \"Ready to approve.\" and approval is on again: " + st.answer + " " + st.approveSay);

    // ---------- Approving from the tab still works ----------
    const v = Number(/version (\d+)/.exec(st.approveSay)[1]);
    await dela(p).locator("#qc-approve").click();
    for (let i = 0; i < 40 && (await sql("select status from playbooks where id = '" + docId + "'"))[0].status !== "approved"; i++) await p.waitForTimeout(300);
    const done = (await sql("select status, approved_version from playbooks where id = '" + docId + "'"))[0];
    ok(done.status === "approved" && done.approved_version === v, "\"Approve this document\" approves the version its line named: " + JSON.stringify(done));
    await reopen();
    await dela(p).locator("#ew-bar").waitFor({ timeout: 15000 });
    await dela(p).locator("#ew-tab-checklist").click();
    st = await tabState(p);
    ok(st && st.send === null && st.approve === null && st.answer.startsWith("Nothing to fix."), "once approved, the tab offers no \"Send for review\" or \"Approve this document\": " + st.answer + " [" + st.buttons.join("|") + "]");
    console.log(passed + " browser checks passed");
  } finally {
    for (const b of before) await sql("update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; select 1");
    await sql("update library_roles set removed_at = now() where removed_at is null and person_id = (select id from people where bd_member_id = 4479); update org_members set status = 'removed' where person_id = (select id from people where bd_member_id = 4479); select 1").catch(() => null);
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
