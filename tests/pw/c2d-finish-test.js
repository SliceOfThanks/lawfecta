// Browser test of step 142, part B2 (docs/briefs/step-142-chat-to-sop-first-draft.md): the card "Can someone new follow
// this?" says what was written and what is left, "Finish this with Dela AI" goes through what is left as one short pass
// in the "Chat" tab, and the "AI review" tab marks a finding that came from the chat.
// 1  switch chat_to_draft off: the card, the chat and the "AI review" tab are as they were
// 2  the card's words, every count in singular and plural (the server's answer is changed on its way to the page)
// 3  switch on, a document made from a chat at version 1 with one "[To confirm: ...]" placeholder: the card, the tag
// 4  the pass: a failing start, the points, "Back", the summary, a refused write, one request for two clicks, the draft
//    card, "Add to playbook", the review that follows and the score before and after, "Undo", a finding set aside
// 5  "Cancel" keeps nothing, and "Nothing is left to answer."
// 6  no Dela AI actions left: the questions still come, the write is refused with the limit message, the answers stay
// 7  the document changes while a pass is open: the pass closes with its message and writes nothing
// Real widgets, api and database; the AI is the stand-in in tests/pw/server.ts.
// Needs tools/dbtest.sh, then tests/pw/server.ts (port 8787, or BASE=http://127.0.0.1:<port>).   node tests/pw/c2d-finish-test.js
// SHOTS=<folder> also saves pictures of the card and the pass, in light and in dark.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }

async function open(browser, uid, query, viewport) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 1500, height: 950 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${query || ""}`);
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
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
// Runs a function inside the widget (r is its root)
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const until = async (fn, ms) => { const end = Date.now() + (ms || 20000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
const theme = (page, dark) => inShadow(page, (r, d) => { const e = r.querySelector(".dela"); if (d) e.setAttribute("data-theme", "dark"); else e.removeAttribute("data-theme"); }, dark);
const shot = async (page, sel, name) => {
  if (!SHOTS) return;
  for (const dark of [false, true]) { await theme(page, dark); await page.waitForTimeout(150); await dela(page).locator(sel).first().screenshot({ path: path.join(SHOTS, name + (dark ? "-dark" : "-light") + ".png") }); }
  await theme(page, false);
};
// The card "Can someone new follow this?" as the screen shows it, top to bottom
const card = (page) => inShadow(page, (r) => {
  const c = r.querySelector("#ew-score"), t = (q) => { const e = c && c.querySelector(q); return e ? e.textContent : ""; };
  if (!c) return null;
  const top = (q) => { const e = c.querySelector(q); return e ? e.getBoundingClientRect().top : null; };
  return { box: !!c.querySelector("#c2d-box"), done: t("#c2d-done"), left: (c.querySelector("#c2d-left") || { innerText: "" }).innerText.replace(/\s*\n\s*/g, " | ").trim(), groups: [...c.querySelectorAll(".c2d-groups li")].map((x) => x.id + ": " + x.textContent),
    finish: t("#c2d-finish"), delta: t("#c2d-delta"), num: t("#rv-num"), band: t("#ew-score-band"), help: t("#rv-score-help"), link: t("#ew-score-open"), busy: t("#ew-score-busy"), say: t("#ew-score-say"),
    above: top("#c2d-box") !== null && top("#rv-num") !== null && top("#c2d-box") < top("#rv-num"), wide: c.scrollWidth <= c.clientWidth + 1, html: c.innerHTML.length };
});
// The finishing pass as the screen shows it
const pass = (page) => inShadow(page, (r) => {
  const f = r.querySelector("#fin-pass"), t = (q) => { const e = f && f.querySelector(q); return e ? e.textContent : ""; };
  if (!f) return { on: false, chat: !!r.querySelector("#gc-chat"), say: (r.querySelector("#gc-say") || {}).textContent || "" };
  const a = r.activeElement;
  return { on: true, chat: !!r.querySelector("#gc-chat"), h: t("#fin-h"), wait: t("#fin-wait"), count: t("#fin-count"), group: t("#fin-group"), q: t("#fin-q"), where: t("#fin-in"), yours: t("#fin-yours"), sug: t("#fin-sug .fin-sug-t"), use: t("#fin-use"),
    choices: [...f.querySelectorAll(".fin-choice")].map((x) => x.textContent), pressed: [...f.querySelectorAll('.fin-choice[aria-pressed="true"]')].map((x) => x.textContent), box: f.querySelector("#fin-box") ? f.querySelector("#fin-box").value : null, hint: f.querySelector("#fin-box") ? f.querySelector("#fin-box").placeholder : "",
    note: t("#fin-note"), notice: (f.querySelector(".ew-note summary") || {}).textContent || "", buttons: [...f.querySelectorAll("button")].filter((b) => !b.classList.contains("fin-choice")).map((b) => b.textContent + (b.disabled ? " (off)" : "")),
    sum: t("#fin-sum"), list: [...f.querySelectorAll("#fin-list li")].map((x) => x.innerText.replace(/\s*\n\s*/g, " / ")), err: t("#fin-say"), focus: a ? a.id || a.tagName : "", tab: r.querySelector("#ew-tab-chat").getAttribute("aria-selected"), wide: f.scrollWidth <= f.clientWidth + 1, reach: f.scrollHeight <= f.clientHeight + 1 || getComputedStyle(f).overflowY === "auto" };
});
// AI review of the step (Tests 1): the page puts the focus a moment after it draws, so a check never reads the pass
// after a fixed wait. This waits until the pass shows what the check is about to read, then returns what it shows.
// When that never comes it returns what is there, so the check that follows fails and says what it saw.
const passWhen = async (page, cond) => { let st = await pass(page); await until(async () => { st = await pass(page); return !!cond(st); }, 10000); return st; };
const msgs = (page) => inShadow(page, (r) => [...r.querySelectorAll("#gc-chat > .msg")].map((m) => (m.classList.contains("user") ? "user: " : "assistant: ") + m.innerText.replace(/\s+/g, " ")));
const cards = (page) => inShadow(page, (r) => [...r.querySelectorAll("#gc-chat .gc-card")].map((c) => ({ id: c.getAttribute("data-draft"), status: c.getAttribute("data-status"), text: c.innerText.replace(/\s+/g, " "), buttons: [...c.querySelectorAll("button")].map((x) => x.textContent) })));

const ATT = 5772;
const HOLE = "[To confirm: who approves]";
const STEP = (id, text, extra = {}) => ({ id, text, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said", ...extra });
// A document as the chat writes it: the first step starts with a point the chat left open
const DOC = {
  schema: 2, type: "sop", title: "Closing a matter, the finishing pass", lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close every matter the same way.", scope: "Every matter that ends.", trigger: "The last invoice is paid.", before_you_start: ["Access to Clio", "The closing letter template"],
  steps: [STEP("st1", HOLE + " Confirm that the last invoice is paid."), STEP("st2", "Send the closing letter to the client."), STEP("st3", "Return the original documents to the client."),
    STEP("st4", "Decide whether any money stays in trust.", { attorney_decides: true, role: "Attorney", raci: { Attorney: "R,A" } })],
  decisions: [{ if: "Money is left in trust", then: "Stop and ask the attorney", attorney_decides: true, escalate_to: "Attorney" }],
  timing: "Within five business days of the last invoice.", quality_check: ["The closing letter is in the file"], quality_reviewer_role: "Attorney",
  done_when: "The matter shows as closed.", saved_in: "The closed matters folder", related_links: [{ label: "Closing letter template", url: "CLO-02" }],
};
// A finding as the reviewer returns it, for the part that checks the card's words
const FND = (id, severity, extra = {}) => ({ id, criterion: "roles", section: "document", quote: "", absent: true, severity, title: "Finding " + id, impact: "x", question: "What about " + id + "?", recommendation: "Say it.", leftover: false, ...extra });

(async () => {
  const browser = await chromium.launch();
  let s, p, st;
  // Every switch goes back to what it was, whatever happens
  const before = await sql("select key, state from feature_switches");
  // Migration 0720 makes the switch and its two settings. Where it is not in the database yet, this run adds them
  // and removes them again.
  const made = { sw: !before.some((x) => x.key === "chat_to_draft"), settings: [] };
  try {
    if (made.sw) await sql("insert into feature_switches (key, label, gate) values ('chat_to_draft', 'From the Dela AI chat to a finished draft (step 142), added by a test', 'test'); select 1");
    for (const [k, v] of [["documents.chat.finish_max_parts", 12], ["documents.chat.quick_answers_max", 5]]) {
      if ((await sql(`select 1 from settings where key = '${k}'`)).length) continue;
      await sql(`insert into settings (key, value, label) values ('${k}', '${v}'::jsonb, 'added by a test'); select 1`);
      made.settings.push(k);
    }
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'document_standard', 'playbook_library', 'document_editor_v2', 'editor_workspace', 'guided_document_chat', 'independent_review', 'independent_review_score'); select 1");
    await sql("update feature_switches set state = 'off' where key = 'chat_to_draft'; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Fay Finish', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    await sql(`insert into person_review_auto (person_id, auto) values ('${ids.att}', true) on conflict (person_id) do update set auto = true; select 1`);
    // The chat the document was made from: three answers from the member. A new chat and a new document on every
    // run, so the test can run twice on one database.
    const run = Date.now();
    const chatId = (await sql(`insert into ai_chats (person_id, side, title) values ('${ids.att}', 'attorney', 'Closing a matter ${run}') returning id`))[0].id;
    for (const [i, m] of ["We close a matter when the last invoice is paid.", "Here is the next question.", "The paralegal sends the closing letter.", "Here is the next question.", "The attorney decides about money in trust.", "It is ready to write."].entries()) {
      await sql(`insert into ai_messages (chat_id, role, content, request_id) values ('${chatId}', '${i % 2 ? "assistant" : "user"}', '${m}', 'c2d${run}-${i}'); select 1`);
    }
    const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id, from_chat)
      values ('${ids.org}', '${DOC.title}', 'draft', 1, 100, 'c2d${run}', '${ids.att}', 'sop', 'INT', 'INT-${run % 9000 + 600}', '${chatId}') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '${JSON.stringify(DOC).replace(/'/g, "''")}', '${ids.att}'); select 1`);
    const saved = async () => (await sql(`select v.version, v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = '${pb}'`))[0];
    const reviews = async () => (await sql(`select count(*)::int n from doc_independent_reviews where playbook_id = '${pb}'`))[0].n;
    const chatRows = async () => (await sql(`select count(*)::int n from document_chat_messages m join document_chats c on c.id = m.chat_id where c.playbook_id = '${pb}'`))[0].n;
    const openDoc = async () => { const o = await open(browser, ATT, `&tab=library&pb=${pb}`); await waitFor(o.page, "Confirm that the last invoice is paid.", 20000); return o; };
    const again = async () => { await p.reload(); await text(p); await waitFor(p, "Confirm that the last invoice is paid.", 20000); await dela(p).locator("#ew-score #rv-num").waitFor({ timeout: 30000 }); await p.waitForTimeout(600); };
    const reviewed = async (n) => { ok(await until(async () => (await reviews()) === n && !(await card(p)).busy && !!(await card(p)).num, 40000), "review " + n + " of this document ran by itself and the card shows its number"); };
    // "Finish this with Dela AI", and the first point is on the screen
    const start = async () => {
      await dela(p).locator("#c2d-finish").click();
      if (!(await until(async () => !!(await pass(p)).count, 30000))) throw new Error("FAILED: the pass did not show its first point: " + JSON.stringify(await pass(p)) + " " + JSON.stringify(await card(p)));
    };
    const tags = () => inShadow(p, (r) => [...r.querySelectorAll("#review-card .rv-item")].filter((x) => x.querySelector(".c2d-tag")).map((x) => x.querySelector(".rv-t").textContent + ": " + x.querySelector(".c2d-tag").textContent));

    // ---------- 1. Switch off: nothing new ----------
    s = await openDoc(); p = s.page;
    await dela(p).locator("#ew-score #rv-num").waitFor({ timeout: 40000 });
    await reviewed(1);
    st = await card(p);
    ok(!st.box && !st.done && !st.left && !st.finish && !st.delta, "switch off: the card has no line about the draft, no \"What is left\" and no \"Finish this with Dela AI\": " + JSON.stringify(st));
    ok(/^\d+\/100$/.test(st.num) && st.help === "How the score works" && st.link === "See what to fix (2)", "switch off: the number, \"How the score works\" and \"See what to fix (2)\" are as before: " + st.num + " | " + st.link);
    const score1 = Number(st.num.split("/")[0]);
    await dela(p).locator("#ew-tab-review").click();
    await dela(p).locator("#review-card").waitFor();
    ok((await tags()).length === 0 && (await inShadow(p, (r) => r.querySelectorAll(".c2d-tag, #fin-pass, #c2d-box").length)) === 0, "switch off: no finding in \"AI review\" has the tag \"From your chat\"");
    await dela(p).locator("#ew-tab-chat").click();
    st = await pass(p);
    ok(!st.on && st.chat, "switch off: the \"Chat\" tab is the chat");

    // ---------- 2. The card's words: every count in singular and plural ----------
    // The server's answer is changed on its way to the page, so each wording is checked without building each case
    let shape = null;
    await p.route("**/playbooks/get?*", async (route) => {
      const res = await route.fetch(), j = await res.json();
      if (shape && j && j.review && j.review.latest) shape(j);
      await route.fulfill({ response: res, json: j });
    });
    shape = (j) => {
      j.review.c2d = { on: true, from_chat: true, facts: { steps: 9, decisions: 6, answers: 9 }, leftovers: [1, 2, 3].map((n) => ({ id: "l" + n, text: "Point " + n, section: "step-1", label: "Steps, step 1" })), before: { score: 50, version: 1 } };
      // One finding is about a placeholder (leftover): it is counted with the chat's three, never a second time
      j.review.latest.findings = [FND("f1", "blocking"), FND("f2", "blocking"), FND("f3", "blocking", { leftover: true }), FND("f4", "important"), FND("f5", "important"), FND("f6", "important"), FND("f7", "verify"), FND("f8", "verify"), FND("f9", "improvement")];
      j.review.latest.score = 86;
    };
    await again();
    st = await card(p);
    ok(st.done === "Your draft is written: 9 steps and 6 decision rules, from your 9 messages in the chat.", "the card first says what was written: " + st.done);
    ok(st.left === "What is left: | 3 answers left from your chat | 2 needed before anyone can start | 5 worth answering | 1 optional", "then what is left, one line per group in order: " + st.left);
    ok(st.groups.join("; ") === "c2d-g-chat: 3 answers left from your chat; c2d-g-needed: 2 needed before anyone can start; c2d-g-worth: 5 worth answering; c2d-g-optional: 1 optional", "each group line has its id, and the finding about a placeholder is counted once: " + st.groups.join("; "));
    ok(st.finish === "Finish this with Dela AI" && st.delta === "Was 50 at version 1. Now 86." && st.num === "86/100", "the button \"Finish this with Dela AI\" and the score before and after: " + st.delta);
    ok(st.above && st.link === "See what to fix (9)" && st.help === "How the score works" && st.wide, "these lines stand above the number; the number, \"How the score works\" and \"See what to fix (9)\" stay, and nothing runs off the card");
    await shot(p, "#ew-score", "card-left");
    // Step 142 fix 1: the green answer of the checks says that the review card still lists open points
    { const keep = shape; shape = (j) => { keep(j); if (j.check) { j.check.blocking = 0; j.check.items = (j.check.items || []).map((it) => (it.status === "blocking" ? { ...it, status: "pass" } : it)); } }; await again(); shape = keep; }
    await dela(p).locator((await dela(p).locator("#ew-tab-checklist").count()) ? "#ew-tab-checklist" : "#ew-tab-review").click();
    await dela(p).locator("#qc-answer").waitFor();
    const qc = await inShadow(p, (r) => r.querySelector("#qc-answer").textContent);
    ok(/^Ready to approve\. .* The review card above still lists 11 open points\. You can approve with them open\.$/.test(qc), "\"Ready to approve.\" names the card's open points: " + qc);
    await dela(p).locator("#ew-tab-chat").click();
    await again();
    // Step 142 fix 1: a score that fell or stayed after the member's answers is not said as "Was 70 ... Now 68."
    for (const [was, now] of [[70, 68], [86, 86]]) {
      const keep = shape;
      shape = (j) => { keep(j); j.review.c2d.before = { score: was, version: 1 }; j.review.latest.score = now; };
      await again();
      st = await card(p);
      ok(st.delta === "Your answers are in the document. The score was " + was + " at version 1 and is " + now + " now: the review reads the new wording too and can find new points in it." && st.num === now + "/100",
        "a score that did not go up (" + was + " to " + now + ") is said in words that do not read as a failure: " + st.delta);
      shape = keep;
    }
    await again();
    // The folded one-line form of the card is unchanged
    await dela(p).locator("#ew-score-fold").click();
    st = await inShadow(p, (r) => ({ line: r.querySelector("#ew-score-words").textContent, c2d: r.querySelectorAll("#ew-score #c2d-box").length }));
    ok(st.c2d === 0 && st.line.startsWith("Score 86/100"), "the card made small is one line as before: " + st.line);
    await dela(p).locator("#ew-score-fold").click();
    ok((await card(p)).box, "opened again, the card shows what is left");
    shape = (j) => { j.review.c2d = { on: true, from_chat: true, facts: { steps: 1, decisions: 1, answers: 1 }, leftovers: [{ id: "l1", text: "Point", section: "purpose", label: "Purpose" }], before: null }; j.review.latest.findings = [FND("f1", "blocking"), FND("f2", "verify"), FND("f3", "improvement")]; };
    await again();
    st = await card(p);
    ok(st.done === "Your draft is written: 1 step and 1 decision rule, from your 1 message in the chat." && st.left === "What is left: | 1 answer left from your chat | 1 needed before anyone can start | 1 worth answering | 1 optional" && !st.delta, "one of each is said in the singular, and without an earlier score there is no before and after: " + st.done + " " + st.left);
    shape = (j) => { j.review.c2d = { on: true, from_chat: true, facts: { steps: 2, decisions: 0, answers: null }, leftovers: [], before: null }; j.review.latest.findings = []; };
    await again();
    st = await card(p);
    ok(st.done === "Your draft is written: 2 steps." && st.left === "Nothing is left to answer." && !st.finish && st.groups.length === 0, "no decision rules and someone else's chat: those words are left out; with nothing left the card says so and has no button: " + st.done + " " + st.left);
    shape = (j) => { j.review.c2d = { on: true, from_chat: false, facts: { steps: 4, decisions: 1, answers: null }, leftovers: [], before: null }; j.review.latest.findings = [FND("f1", "improvement"), FND("f2", "improvement")]; };
    await again();
    st = await card(p);
    ok(!st.done && st.left === "What is left: | 2 optional" && st.finish === "Finish this with Dela AI", "a document that was not made from a chat has no line about the draft, and a group with nothing is left out: " + st.left);
    shape = null;
    await p.unroute("**/playbooks/get?*");
    await s.ctx.close();

    // ---------- 3. Switch on: the card of a document made from a chat ----------
    await sql("update feature_switches set state = 'everyone' where key = 'chat_to_draft'; select 1");
    s = await openDoc(); p = s.page;
    await dela(p).locator("#ew-score #rv-num").waitFor({ timeout: 40000 });
    await dela(p).locator("#c2d-box").waitFor({ timeout: 20000 });
    st = await card(p);
    ok(st.done === "Your draft is written: 4 steps and 1 decision rule, from your 3 messages in the chat.", "the first draft of a document made from a chat says what was written: " + st.done);
    // The reviewer's blocking finding quotes the placeholder, so it is the chat's point; "Template not reachable" is the review's own
    ok(st.groups.join("; ") === "c2d-g-chat: 1 answer left from your chat; c2d-g-worth: 1 worth answering", "what is left: the chat's open point once, and the review's own finding: " + st.groups.join("; "));
    ok(st.finish === "Finish this with Dela AI" && !st.delta && st.above && st.num === score1 + "/100" && st.link === "See what to fix (2)", "the button is there, a first review has no before and after, and the number and \"See what to fix (2)\" are unchanged: " + JSON.stringify({ num: st.num, link: st.link }));
    await dela(p).locator("#ew-tab-review").click();
    await dela(p).locator("#review-card").waitFor();
    st = await tags();
    ok(st.join("; ") === "Approval owner not named: From your chat", "in \"AI review\" only the finding about the placeholder has the tag \"From your chat\": " + st.join("; "));
    await shot(p, "#review-card", "review-tag");
    await dela(p).locator("#ew-tab-chat").click();
    await shot(p, "#ew-score", "card-first-draft");

    // ---------- 4. The finishing pass ----------
    const plans = [], writes = [];
    p.on("request", (q) => {
      if (q.method() !== "POST") return;
      const at = new URL(q.url()).pathname;
      try { if (at.endsWith("/documents/finish/plan")) plans.push(q.postDataJSON()); else if (at.endsWith("/playbooks/chat")) writes.push(q.postDataJSON()); } catch (e) { /* not JSON */ }
    });
    // The start fails once: the pass says so, and "Try again" asks with the same request id
    let failPlan = true;
    await p.route("**/documents/finish/plan", async (route) => {
      if (failPlan) { failPlan = false; await route.fulfill({ json: { ok: false, reason: "server_error" } }); return; }
      await new Promise((r) => setTimeout(r, 700));
      await route.continue();
    });
    const rows0 = await chatRows(), msgs0 = await msgs(p);
    // Two clicks on the button start one pass
    await inShadow(p, (r) => { const b = r.querySelector("#c2d-finish"); b.click(); b.click(); });
    await dela(p).locator("#fin-pass #fin-say").waitFor({ timeout: 20000 });
    st = await pass(p);
    ok(plans.length === 1 && st.on && !st.chat && st.h === "Finish this with Dela AI" && st.tab === "true" && st.err.length > 5 && st.buttons.join("|") === "Try again|Cancel", "two clicks start one pass; when the start fails the pass says why, with \"Try again\" and \"Cancel\": " + JSON.stringify({ plans: plans.length, err: st.err, buttons: st.buttons }));
    await dela(p).locator("#fin-again").click();
    await dela(p).locator("#fin-wait").waitFor({ timeout: 5000 });
    st = await pass(p);
    ok(st.wait === "Dela AI is preparing your questions..." && st.buttons.join("|") === "Cancel", "while Dela AI prepares, the pass says \"Dela AI is preparing your questions...\"");
    await dela(p).locator("#fin-count").waitFor({ timeout: 30000 });
    ok(plans.length === 2 && plans[0].id === pb && plans[0].request_id && plans[0].request_id === plans[1].request_id, "\"Try again\" asks with the same request id");
    await p.unroute("**/documents/finish/plan");
    st = await passWhen(p, (x) => x.count === "Point 1 of 3" && x.focus === "fin-q");
    // Who the document is for comes first, with the choices the server sent and nothing to type
    ok(st.count === "Point 1 of 3" && st.group === "Needed before anyone can start" && st.q === "Who will follow this document?" && st.focus === "fin-q", "the first point asks who will follow the document, and the keyboard is on its question: " + JSON.stringify({ count: st.count, group: st.group, q: st.q, focus: st.focus }));
    ok(st.choices.length >= 5 && st.choices.includes("Paralegal") && st.choices.includes("Outside service") && !st.choices.includes("") && st.box === null && !st.sug && st.buttons.join("|") === "Later|Back (off)|Cancel", "its answers are the server's list of who a document is written for, with no box, no suggestion and no \"Does not apply\": " + JSON.stringify({ choices: st.choices, buttons: st.buttons }));
    await dela(p).locator("#fin-later").click();
    st = await passWhen(p, (x) => x.count === "Point 2 of 3" && x.focus === "fin-q");
    ok(st.count === "Point 2 of 3" && st.group === "From your chat" && st.q.length > 3 && st.where.startsWith("In: ") && st.where.length > 5 && st.focus === "fin-q", "\"Later\" moves to the next point, the chat's open one, which says where it sits: " + JSON.stringify({ count: st.count, group: st.group, q: st.q, where: st.where }));
    ok(st.notice.startsWith("Never enter sensitive data.") && st.notice.includes("What counts") && st.sug.startsWith("Dela AI suggests: ") && st.sug.length > 20 && st.use === "Use this" && st.hint === "Type your answer" && st.box === "", "it has the sensitive data notice, Dela AI's suggestion with \"Use this\" and a box \"Type your answer\": " + st.sug);
    ok(st.buttons.join("|") === (st.use ? "Use this|" : "") + "Save answer|Does not apply|Later|Back|Cancel" && st.wide && st.reach, "its buttons are \"Save answer\", \"Does not apply\", \"Later\", \"Back\" and \"Cancel\", nothing runs off the side and every button can be reached: " + st.buttons.join("|"));
    await shot(p, "#ew-ask", "pass-point");
    // "Back" shows the earlier point with what was chosen, and it can be changed
    await dela(p).locator("#fin-back").click();
    st = await passWhen(p, (x) => x.count === "Point 1 of 3" && !!x.yours);
    ok(st.count === "Point 1 of 3" && st.yours === "Left for later.", "\"Back\" returns to the earlier point and shows what was chosen: " + st.yours);
    await dela(p).locator(".fin-choice", { hasText: "Paralegal" }).first().click();
    ok((await passWhen(p, (x) => x.count === "Point 2 of 3")).count === "Point 2 of 3", "an answer clicked there replaces it and moves on");
    // An empty box is not an answer
    await dela(p).locator("#fin-save").click();
    st = await passWhen(p, (x) => !!x.note && x.focus === "fin-box");
    ok(st.count === "Point 2 of 3" && st.note === "Type your answer first, or choose \"Later\"." && st.focus === "fin-box", "\"Save answer\" with an empty box asks for an answer and stays on the point: " + st.note);
    await dela(p).locator("#fin-box").fill("The managing attorney approves the closing.");
    await dela(p).locator("#fin-save").click();
    st = await passWhen(p, (x) => x.count === "Point 3 of 3" && x.focus === "fin-q");
    ok(st.count === "Point 3 of 3" && st.group === "Worth answering" && st.focus === "fin-q", "a typed answer is kept and the pass moves to the review's own finding, under \"Worth answering\": " + JSON.stringify({ count: st.count, group: st.group, q: st.q }));
    await dela(p).locator("#fin-back").click();
    st = await passWhen(p, (x) => x.count === "Point 2 of 3" && !!x.yours);
    ok(st.yours === "Your answer: The managing attorney approves the closing." && st.box === "The managing attorney approves the closing.", "\"Back\" shows the typed answer, in the box, ready to change: " + st.yours);
    await dela(p).locator("#fin-box").fill("The office manager approves the closing.");
    // The keyboard alone: the box, then "Save answer" with the Enter key
    await dela(p).locator("#fin-save").focus();
    await p.keyboard.press("Enter");
    ok((await passWhen(p, (x) => x.count === "Point 3 of 3")).count === "Point 3 of 3", "the changed answer is saved with the keyboard");
    await dela(p).locator("#fin-na").click();
    await dela(p).locator("#fin-sum").waitFor();
    st = await passWhen(p, (x) => !!x.sum && x.focus === "fin-sum");
    ok(st.sum === "3 of 3 answered." && st.focus === "fin-sum" && st.list.length === 3 && st.list[2].endsWith("Marked: does not apply") && st.list[1].endsWith("Your answer: The office manager approves the closing.") && st.list[0].endsWith("Your answer: Paralegal"), "after the last point the summary counts the answers and lists them: " + st.sum + " " + JSON.stringify(st.list));
    await dela(p).locator("#fin-back").click();
    st = await passWhen(p, (x) => x.count === "Point 3 of 3" && !!x.yours);
    ok(st.count === "Point 3 of 3" && st.yours === "Marked: does not apply", "\"Back\" from the summary returns to the last point: " + st.yours);
    await dela(p).locator("#fin-later").click();
    await dela(p).locator("#fin-sum").waitFor();
    st = await pass(p);
    ok(st.sum === "2 of 3 answered. 1 left for later." && st.buttons.join("|") === "Write these into the document|Back|Cancel" && st.wide, "with one point left for later: \"2 of 3 answered. 1 left for later.\", and \"Write these into the document\", \"Back\", \"Cancel\"");
    await shot(p, "#ew-ask", "pass-summary");
    ok((await chatRows()) === rows0 && writes.length === 0, "nothing was sent or kept on the server while answering");
    // A refused write keeps the answers; pressing again sends the same request
    let failWrite = true;
    await p.route("**/playbooks/chat", async (route) => {
      if (route.request().method() === "POST" && failWrite) { failWrite = false; await route.fulfill({ json: { ok: false, reason: "ai_failed", source: "lawfecta" } }); return; }
      await route.continue();
    });
    await dela(p).locator("#fin-write").click();
    await dela(p).locator("#fin-pass #fin-say").waitFor({ timeout: 20000 });
    st = await pass(p);
    ok(st.on && st.err.length > 5 && st.sum === "2 of 3 answered. 1 left for later." && st.list.length === 2 && st.buttons[0] === "Write these into the document", "a refused write says why in the usual words and keeps the answers: " + st.err);
    // Two clicks send one request
    await inShadow(p, (r) => { const b = r.querySelector("#fin-write"); b.click(); b.click(); });
    await dela(p).locator("#gc-chat .gc-card").waitFor({ timeout: 40000 });
    await p.unroute("**/playbooks/chat");
    ok(writes.length === 2 && writes[0].request_id === writes[1].request_id && writes[1].attempt === 1, "pressing again sends the same request id, and two clicks send one request: " + writes.length);
    const w = writes[1], fin = w.finish || {};
    ok(w.id === pb && w.focus && w.focus.kind === "document" && w.message === undefined && w.start === undefined, "the write goes to the chat beside the document, about the whole document, with no message typed by the page");
    ok(fin.audience === "Paralegal" && (fin.answers || []).length === 1 && fin.answers[0].how === "said" && fin.answers[0].answer === "The office manager approves the closing." && fin.answers[0].source === "leftover" && !!fin.answers[0].id && !!fin.answers[0].question && !JSON.stringify(fin).includes("later"),
      "it carries who the document is for and the one answer, with its point; the point left for later is not sent: " + JSON.stringify(fin));
    st = await pass(p);
    const cs = await cards(p);
    ok(!st.on && st.chat && cs.length === 1 && cs[0].status === "open" && cs[0].buttons.includes("Add to playbook") && cs[0].text.includes("Changes 3 parts") && cs[0].text.includes("Written for: Paralegal"), "the pass closes and the chat shows Dela AI's draft with \"Add to playbook\": " + JSON.stringify(cs[0]));
    ok((await msgs(p)).length === msgs0.length + 2 && (await saved()).version === 1, "the chat has the answers as one message and the draft as the next, and the document is not changed yet");
    await shot(p, "#ew-ask", "pass-draft");
    // "Add to playbook": one new version, the review runs again, and the card shows the score before and after
    await dela(p).locator('.gc-card[data-draft="' + cs[0].id + '"] button', { hasText: "Add to playbook" }).click();
    ok(await until(async () => (await saved()).version === 2), "\"Add to playbook\" saves the answers as one new version");
    const body2 = (await saved()).body;
    ok(body2.audience === "Paralegal" && !JSON.stringify(body2).includes(HOLE), "that version holds who the document is for, and the placeholder is gone");
    await reviewed(2);
    await dela(p).locator("#c2d-delta").waitFor({ timeout: 20000 });
    st = await card(p);
    ok(new RegExp("^Was " + score1 + " at version 1\\. Now \\d+\\.$").test(st.delta) && st.delta.endsWith("Now " + st.num.split("/")[0] + ".") && !st.done, "after the review the card says the score before and after, and no longer speaks of the first draft: " + st.delta);
    ok(!st.groups.some((x) => x.startsWith("c2d-g-chat")), "the chat's open point is no longer counted: " + (st.left || "nothing"));
    await shot(p, "#ew-score", "card-after");
    // "Undo" puts the document back, and the card follows the review of that version
    await dela(p).locator("#gc-chat .gc-card button", { hasText: "Undo" }).first().click();
    ok(await until(async () => (await saved()).version === 3), "\"Undo\" saves the earlier wording as version 3");
    await reviewed(3);
    ok(await until(async () => (await card(p)).groups.join("; ") === "c2d-g-chat: 1 answer left from your chat; c2d-g-worth: 1 worth answering", 20000), "after \"Undo\" the card counts the chat's open point again: " + (await card(p)).left);
    // A finding set aside as not applying leaves the card's count
    await dela(p).locator("#ew-tab-review").click();
    const item = dela(p).locator('#review-card .rv-item', { hasText: "Template not reachable" }).first();
    if (!(await item.evaluate((x) => x.classList.contains("open")))) await item.locator(".rv-top").click();
    await item.getByRole("button", { name: "Does not apply", exact: true }).click();
    await item.getByLabel("Why this does not apply").fill("The template is linked in the related documents.");
    await item.getByRole("button", { name: "Save reason", exact: true }).click();
    ok(await until(async () => { const c = await card(p); return !!c && c.groups.join("; ") === "c2d-g-chat: 1 answer left from your chat"; }, 20000), "a finding set aside is no longer counted on the card: " + ((await card(p)) || {}).left);

    // ---------- 5. "Cancel" keeps nothing, and "Nothing is left to answer." ----------
    await dela(p).locator("#ew-tab-chat").click();
    const rows1 = await chatRows(), msgs1 = await msgs(p), sent1 = writes.length;
    await start();
    // The first point with a box (the point about who the document is for has none)
    if ((await pass(p)).box === null) { await dela(p).locator("#fin-later").click(); await passWhen(p, (x) => x.box !== null); }
    await dela(p).locator("#fin-box").fill("An answer that is thrown away.");
    await dela(p).locator("#fin-cancel").click();
    await p.waitForTimeout(400);
    st = await pass(p);
    ok(!st.on && st.chat && !st.say && JSON.stringify(await msgs(p)) === JSON.stringify(msgs1) && (await chatRows()) === rows1 && writes.length === sent1 && (await saved()).version === 3, "\"Cancel\" returns to the chat as it was: nothing was written and nothing was kept");
    // Starting again begins a new pass, without the thrown away answer
    await start();
    st = await pass(p);
    ok(st.count.startsWith("Point 1 of ") && !st.yours, "a new pass starts at the first point with no answers");
    // With every point left for later there is nothing to write
    const total = Number(st.count.split(" of ")[1]);
    for (let i = 0; i < total; i++) { await dela(p).locator("#fin-later").click(); await p.waitForTimeout(120); }
    st = await pass(p);
    ok(st.sum === "Nothing answered yet." && st.buttons.join("|") === "Back|Cancel", "with no answers the summary says \"Nothing answered yet.\" and has only \"Back\" and \"Cancel\"");
    await dela(p).locator("#fin-cancel").click();
    await p.waitForTimeout(300);
    // The server finds nothing left: the pass says so and closes
    await p.route("**/documents/finish/plan", (route) => route.fulfill({ json: { ok: false, reason: "nothing_left" } }));
    await dela(p).locator("#c2d-finish").click();
    ok(await until(async () => { const x = await pass(p); return !x.on && x.say === "Nothing is left to answer."; }, 15000), "when the server finds nothing left, the pass says \"Nothing is left to answer.\" and closes");
    await p.unroute("**/documents/finish/plan");
    // Another document closes the pass: it belongs to one document
    await start();
    const other = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
      values ('${ids.org}', 'Another document ${run}', 'draft', 1, 100, 'c2dx${run}', '${ids.att}', 'sop', 'INT', 'INT-${run % 9000 + 601}') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${other}', 1, '${JSON.stringify({ ...DOC, title: "Another document " + run }).replace(/'/g, "''")}', '${ids.att}'); select 1`);
    // Inside the app, without loading the page again: the Library, then the other document, then this one again
    const go = async (title) => {
      await dela(p).getByRole("button", { name: "\u2190 Library", exact: true }).first().click();
      await dela(p).getByText(title).first().click();
      await dela(p).locator("#ew-score").waitFor({ timeout: 30000 });
      await dela(p).locator("#ew-tab-chat").click();
      await p.waitForTimeout(500);
    };
    await go("Another document " + run);
    st = await pass(p);
    ok(!st.on && st.chat, "another document opens with its chat, not with the pass");
    await go(DOC.title);
    st = await pass(p);
    ok(!st.on && st.chat && !st.say, "and the first document then shows its chat again: opening another document closed the pass");

    // ---------- 6. No Dela AI actions left (AI review of the step, Tests 1) ----------
    // Preparing the questions uses no action, so they still come, with Dela AI's suggestions. Writing the answers
    // into the document does: it is refused, the pass keeps the answers and the page shows the limit message.
    const left = async () => (await sql(`select (e->>'remaining')::int r from jsonb_array_elements(dela_entitlements('${ids.att}', 'attorney')) e where e->>'key' = 'ai.runs'`))[0].r;
    const quota = (await sql(`select id, used from quota_usage where feature_key = 'ai.runs' and person_id in ('${ids.att}', dela_quota_subject('${ids.att}', 'attorney', 'ai.runs')) and period_start = dela_period_start('month') order by used desc limit 1`))[0];
    ok(!!quota && (await left()) > 0, "the member has Dela AI actions, and a count to change");
    const v6 = (await saved()).version, rows6 = await chatRows(), plans6 = plans.length, writes6 = writes.length;
    await sql(`update quota_usage set used = used + ${await left()} where id = ${quota.id}; select 1`);
    try {
      ok((await left()) === 0, "the member now has no Dela AI actions left");
      await start();
      if ((await pass(p)).box === null) { await dela(p).locator("#fin-later").click(); await passWhen(p, (x) => x.box !== null); }
      st = await pass(p);
      ok(plans.length === plans6 + 1 && st.sug.startsWith("Dela AI suggests: ") && st.sug.length > 20 && (await left()) === 0, "with no actions left the questions still come, with Dela AI's suggestion: " + st.sug);
      await dela(p).locator("#fin-box").fill("The office manager approves the closing.");
      await dela(p).locator("#fin-save").click();
      await p.waitForTimeout(150);
      for (let i = 0; i < 12 && !(await pass(p)).sum; i++) { await dela(p).locator("#fin-later").click(); await p.waitForTimeout(120); }
      st = await pass(p);
      ok(/^1 of \d+ answered\./.test(st.sum) && st.list.length === 1, "one point is answered: " + st.sum);
      const sum6 = st.sum;
      await dela(p).locator("#fin-write").click();
      await dela(p).locator("#fin-pass #fin-say").waitFor({ timeout: 20000 });
      ok(await until(async () => /Limit reached/.test(await inShadow(p, (r) => r.textContent)), 10000), "the write is refused and the page shows \"Limit reached\"");
      const popup = await inShadow(p, (r) => { const m = r.querySelector('.dela-modal[aria-label="Limit reached"]'); return m ? m.textContent : ""; });
      ok(popup.includes("You've used this month's Dela AI actions."), "it says the month's Dela AI actions are used: " + popup.slice(0, 160));
      await dela(p).locator(".dela-modal").getByRole("button", { name: "Not now", exact: true }).click();
      st = await pass(p);
      ok(st.on && st.err.includes("Dela AI actions") && st.sum === sum6 && st.list.length === 1 && st.list[0].endsWith("Your answer: The office manager approves the closing.") && st.buttons[0] === "Write these into the document",
        "the pass stays open with the answer kept, the limit message and \"Write these into the document\" ready: " + st.err);
      ok(writes.length === writes6 + 1 && (await chatRows()) === rows6 && (await saved()).version === v6, "one request was sent, and nothing was written to the chat or the document");
    } finally { await sql(`update quota_usage set used = ${quota.used} where id = ${quota.id}; select 1`); }
    // With actions again the same answers are written: nothing has to be typed twice
    await dela(p).locator("#fin-write").click();
    await dela(p).locator('#gc-chat .gc-card[data-status="open"]').first().waitFor({ timeout: 40000 });
    ok(!(await pass(p)).on && writes.length === writes6 + 2 && writes[writes.length - 1].request_id === writes[writes.length - 2].request_id && (await saved()).version === v6, "with actions again, the same press writes the draft (same request id); the document waits for \"Add to playbook\"");

    // ---------- 7. The document changes while a pass is open (AI review of the step, Tests 4) ----------
    // A colleague saves a new version. The pass belongs to the version it started from: it closes with its message
    // and writes nothing.
    await start();
    if ((await pass(p)).box === null) { await dela(p).locator("#fin-later").click(); await passWhen(p, (x) => x.box !== null); }
    await dela(p).locator("#fin-box").fill("An answer to the earlier version.");
    await dela(p).locator("#fin-save").click();
    await p.waitForTimeout(150);
    ok((await pass(p)).on, "a pass is open with an answer in it");
    const rows7 = await chatRows(), writes7 = writes.length, body7 = (await saved()).body;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', ${v6 + 1}, '${JSON.stringify({ ...body7, purpose: "Close every matter the same way, as a colleague now words it." }).replace(/'/g, "''")}', '${ids.att}');
      update playbooks set current_version = ${v6 + 1} where id = '${pb}'; select 1`);
    await go(DOC.title);
    ok(await until(async () => { const x = await pass(p); return !x.on && x.chat && x.say === "The document changed, so the finishing pass closed. Your answers were not written. Start it again from the card \"Can someone new follow this?\"."; }, 15000),
      "when the document has a newer version the pass closes and says so: " + (await pass(p)).say);
    ok(writes.length === writes7 && (await chatRows()) === rows7 && (await saved()).version === v6 + 1 && (await saved()).body.purpose === "Close every matter the same way, as a colleague now words it.", "nothing of the pass was sent or written: the document is the colleague's version");
    await s.ctx.close(); s = null;

    // ---------- 8. Step 142 fix 1: a decision in a draft card reads as a sentence, and a long label is cut between words ----------
    // (the agent's report of 2026-12-22: "If Nobody picks up the one callback. then Leave one voicemail ...",
    // "the same day.. Escalate to: Attorney" and "Step 6: ... [To confirm: how de")
    const LONG = "Leave one voicemail that names the firm and asks the person to call back during office hours. [To confirm: how detailed the voicemail may be]";
    const FIXDOC = { ...DOC, title: "Calling a lead back " + run, steps: [STEP("s1", LONG, { system: "Clio" }), STEP("s2", "Write the note.")],
      decisions: [{ if: "Nobody picks up the one callback.", then: "Leave one voicemail and do not call again.", attorney_decides: true, escalate_to: "Attorney" },
        { if: "The caller is upset", then: "Pass it to the Attorney the same day.", attorney_decides: false, escalate_to: "Attorney" },
        { if: "Clio shows a conflict", then: "Attorney reviews it before Friday", attorney_decides: false, escalate_to: "" }] };
    const fix = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
      values ('${ids.org}', '${FIXDOC.title}', 'draft', 1, 100, 'c2dfix${run}', '${ids.att}', 'sop', 'INT', 'INT-${run % 9000 + 602}') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${fix}', 1, '${JSON.stringify(FIXDOC).replace(/'/g, "''")}', '${ids.att}'); select 1`);
    s = await open(browser, ATT, `&tab=library&pb=${fix}`); p = s.page;
    await waitFor(p, "Write the note.", 20000);
    await dela(p).locator("#ew-tab-chat").click();
    const talk = () => inShadow(p, (r) => ({ busy: !!r.querySelector(".gc-wait"), n: r.querySelectorAll("#gc-chat > .msg").length, chip: (r.querySelector("#gc-chip .gc-chip-t") || {}).textContent || "",
      reply: (([...r.querySelectorAll("#gc-chat > .msg .gc-reply")].pop()) || {}).textContent || "", lines: [...r.querySelectorAll("#gc-chat .gc-card .gc-new li")].map((x) => x.textContent) }));
    const said = async (n) => { if (!(await until(async () => { const c = await talk(); return !c.busy && c.n >= n; }, 30000))) throw new Error("FAILED: Dela AI did not answer: " + JSON.stringify(await talk())); return talk(); };
    await inShadow(p, (r) => r.querySelector('.dp-step[data-i="0"]').scrollIntoView({ block: "center" }));
    await dela(p).locator('.dp-step[data-i="0"]').hover();
    // The page names the step itself before the server answers: the request is held until that name is read
    let letGo = null;
    const held = new Promise((res) => { letGo = res; });
    const hold = async (route) => { if (route.request().method() === "POST") await held; await route.continue(); };
    await p.route("**/playbooks/chat", hold);
    await dela(p).locator('.dp-step[data-i="0"] .gc-step-b').click();
    const CUT = "Step 1: Leave one voicemail that names the firm and asks the person to call back...";
    await until(async () => !!(await talk()).chip, 10000);
    const mine = (await talk()).chip;
    letGo();
    st = await said(1);
    await p.unroute("**/playbooks/chat", hold);
    ok(mine === CUT && mine.length <= 88, "the page names a long step up to a whole word and ends with three dots, with no opened placeholder left hanging: " + mine);
    ok(st.chip === CUT, "and the name is the same once the server has answered: " + st.chip);
    // (the stand-in AI drops the dots at the end of the name it was given)
    ok(st.reply === CUT.slice(0, -3) + " does not say where this is done.", "the server names the step with the same words as the page: " + st.reply);
    await inShadow(p, (r) => r.querySelector('.dp-sec[data-gc="decisions"]').scrollIntoView({ block: "center" }));
    await dela(p).locator('.dp-sec[data-gc="decisions"]').hover();
    await dela(p).locator('.dp-sec[data-gc="decisions"] .gc-sec-b').click();
    st = await said(2);
    await dela(p).locator("#gc-chat .gc-choice", { hasText: "The Billing tab" }).last().click();
    await dela(p).locator("#gc-chat .gc-card .gc-new li").first().waitFor({ timeout: 30000 });
    st = await said(4);
    ok(st.lines[0] === "If nobody picks up the one callback, then leave one voicemail and do not call again. Escalate to: Attorney. The attorney decides this.", "a decision reads as one sentence, each part with one period: " + st.lines[0]);
    ok(st.lines[1] === "If the caller is upset, then pass it to the Attorney the same day. Escalate to: Attorney.", "no doubled period before \"Escalate to:\": " + st.lines[1]);
    ok(st.lines[2] === "If Clio shows a conflict, then Attorney reviews it before Friday.", "a tool and a role keep their capital: " + st.lines[2]);
    ok(st.lines[3] === "If the client is under 18, then ask the attorney before going on. Escalate to: Attorney." && st.lines.length === 4, "and so does the decision Dela AI added: " + JSON.stringify(st.lines));
    ok(!st.lines.some((x) => /\.\.( |$)|\. then |If [A-Z][a-z]+ (?!shows)/.test(x)), "no line has two periods in a row, \". then\" or a capital after \"If\" that is not a name");
    await s.ctx.close(); s = null;

    console.log("\nAll " + passed + " checks passed.");
  } finally {
    for (const b of before) await sql("update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; select 1").catch(() => {});
    if (made.sw) await sql("delete from feature_switches where key = 'chat_to_draft'; select 1").catch(() => {});
    for (const k of made.settings) await sql(`delete from settings where key = '${k}'; select 1`).catch(() => {});
    if (s) await s.ctx.close().catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
