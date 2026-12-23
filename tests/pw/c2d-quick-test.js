// Browser test of step 142, part B1: the quick answers card in Ask Dela AI (switch chat_to_draft).
// With the switch off, "Generate SOP now" writes the draft as before: no card and no request for quick answers.
// With it on, the first click asks Dela AI what is left (the buttons read "Checking what is left..."), and the card
// "Quick answers before I write it" shows the points under the newest answer: a choice, "Use this" on Dela AI's
// suggestion, a typed answer, "Does not apply", and "Change" to reopen a point. "Write it with these answers" sends
// the answered points as quick_answers; "Write it now" sends none. The card belongs to its chat and keeps its answers.
// A failed draft keeps the answers and leaves every button ready. A failed, empty or slow check never holds the draft
// back, a second click on "Generate SOP now" writes at once, and the firm profile page in between loses no answer.
// Real widgets, api and database; the AI is the stand-in in tests/pw/server.ts.
// Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/c2d-quick-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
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
const ATT = 5771;
const QA = "/ai/chat/quick-answers", DRAFT = "/documents/draft";

async function open(browser, qaWait) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
  // Only this test shortens how long the page waits for the check before it writes without it
  if (qaWait) await ctx.addInitScript((ms) => { window.__delaQaWait = ms; }, qaWait);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  // Every request this test is about, in the order it was sent
  const sent = [];
  page.on("request", (q) => { if (q.method() !== "POST") return; const u = q.url(); if (u.includes(QA) || u.includes(DRAFT)) sent.push({ what: u.includes(QA) ? "qa" : "draft", body: JSON.parse(q.postData() || "{}") }); });
  await page.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=`);
  await page.locator(".dela-host").locator(".dela").first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  return { ctx, page, sent };
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
async function until(fn, ms) { const end = Date.now() + (ms || 10000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; }
// A chat that has Dela AI's first answer, with "Generate SOP now" under it and on the card at the right
async function chatWith(page, words) {
  await dela(page).getByRole("button", { name: "Ask Dela AI", exact: true }).first().click();
  await dela(page).locator("#dw-msg").waitFor({ timeout: 15000 });
  await dela(page).locator("#dw-msg").fill(words);
  await dela(page).getByRole("button", { name: "Send" }).first().click();
  await dela(page).locator("#dw-build").waitFor({ timeout: 20000 });
  await dela(page).locator("#aw-gen").waitFor({ timeout: 10000 });
}
// What the card shows
const card = (page) => inShadow(page, (r) => {
  const c = r.querySelector("#qa-card"), t = (e) => ((e || {}).textContent || "").replace(/\s+/g, " ").trim();
  const gen = { under: t(r.querySelector("#aw-gen")), side: t(r.querySelector("#dw-build-go")), underOff: !!(r.querySelector("#aw-gen") || {}).disabled, sideOff: !!(r.querySelector("#dw-build-go") || {}).disabled };
  if (!c) return { on: false, gen, ask: !!r.querySelector("#dw-ask") };
  const q = (el, s) => [].slice.call(el.querySelectorAll(s));
  return { on: true, gen, ask: !!r.querySelector("#dw-ask"), h: t(c.querySelector("#qa-h")), sub: t(c.querySelector("#qa-sub")), note: t(c.querySelector(".ew-note summary")), focus: (r.activeElement || {}).id || "",
    inChat: !!c.closest(".dw-msgs"), afterAnswer: !!(c.previousElementSibling && c.previousElementSibling.classList.contains("dw-turn")),
    // Every control is a real button or box, so the keyboard reaches all of them
    odd: q(c, "[onclick], [role=button], a, div[tabindex], span[tabindex]").map((e) => e.tagName).join(","),
    points: q(c, ".qa-point").map((p) => ({ id: p.getAttribute("data-id"), q: t(p.querySelector(".qa-q")), choices: q(p, ".qa-choice").map(t), sug: t(p.querySelector(".qa-sug")), use: !!p.querySelector(".qa-use"),
      box: !!p.querySelector(".qa-in"), typed: (p.querySelector(".qa-in") || {}).value || "", hint: (p.querySelector(".qa-in") || { getAttribute() { return ""; } }).getAttribute("placeholder") || "", na: t(p.querySelector(".qa-na")),
      a: t(p.querySelector(".qa-a")), change: !!p.querySelector(".qa-change") })),
    go: t(c.querySelector("#qa-go")), goOff: !!c.querySelector("#qa-go").disabled, skip: t(c.querySelector("#qa-skip")), skipOff: !!c.querySelector("#qa-skip").disabled };
});
const point = (page, id) => dela(page).locator('.qa-point[data-id="' + id + '"]');
const docs = async () => (await sql(`select count(*)::int n from playbooks where created_by = (select id from people where bd_member_id = ${ATT})`))[0].n;
// The draft opened in the Library: the chat is gone from the screen and one more document is saved
const written = async (page, before) => (await until(async () => (await docs()) === before + 1, 25000)) && (await until(async () => !(await inShadow(page, (r) => !!r.querySelector("#dw-build"))), 15000));
const drafts = (sent) => sent.filter((x) => x.what === "draft");
const asks = (sent) => sent.filter((x) => x.what === "qa");

(async () => {
  const browser = await chromium.launch();
  const keys = "('playbook_library', 'ai_generation', 'document_standard', 'document_editor_v2', 'editor_workspace', 'client_details_allowed', 'sop_one_document', 'sop_two_types', 'dela_conversation', 'new_layout', 'dela_workspace_v2', 'ai_helpers', 'file_uploads', 'ask_dela_workspace')";
  const was = await sql("select key, state from feature_switches where key in " + keys + " or key = 'chat_to_draft'");
  let s;
  try {
    ok(was.some((w) => w.key === "chat_to_draft"), "the switch chat_to_draft exists");
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; update feature_switches set state = 'off' where key = 'chat_to_draft'; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Quinn Quick', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const me = (await sql(`select (select id from people where bd_member_id = ${ATT}) att`))[0];
    await sql(`select dela_doc_firm_save('${me.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);

    // ---------- Switch off: today's behaviour ----------
    s = await open(browser);
    let p = s.page, n0 = await docs();
    await chatWith(p, "Run one. Please write down how we close a matter.");
    let c = await card(p);
    ok(!c.on && c.gen.under === "Generate SOP now" && c.gen.side === "Generate SOP now", "switch off: both buttons read \"Generate SOP now\" and there is no card");
    await dela(p).locator("#dw-build-go").click();
    ok(await written(p, n0), "switch off: one click writes the draft and opens it");
    ok(asks(s.sent).length === 0 && drafts(s.sent).length === 1 && !("quick_answers" in drafts(s.sent)[0].body) && !!drafts(s.sent)[0].body.from_chat && /\[To confirm: the point\]/.test(drafts(s.sent)[0].body.text || ""),
      "switch off: no request for quick answers, and the draft request is the one from before (no quick_answers): " + Object.keys(drafts(s.sent)[0].body).join(", "));
    await s.ctx.close(); s = null;

    // ---------- Switch on: the card, every kind of answer, the chat it belongs to, a failed try ----------
    await sql("update feature_switches set state = 'everyone' where key = 'chat_to_draft'; select 1");
    s = await open(browser); p = s.page; n0 = await docs();
    await chatWith(p, "Run two. Please write down how we close a matter.");
    c = await card(p);
    ok(!c.on && c.gen.under === "Generate SOP now" && c.ask, "switch on: before the click the page is as before, with Dela AI's question card");
    // The check is held for a moment so the words on the buttons can be read
    const slow = async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue(); };
    await p.route("**" + QA, slow);
    await dela(p).locator("#aw-gen").click();
    ok(await until(async () => { const x = await card(p); return x.gen.under === "Checking what is left..." && x.gen.side === "Checking what is left..."; }, 5000), "after the click both buttons read \"Checking what is left...\"");
    await dela(p).locator("#qa-card").waitFor({ timeout: 20000 });
    await p.unroute("**" + QA, slow);
    // AI review of the step (Tests 1): the focus is put a moment after the card is drawn, so it is waited for, not timed
    await until(async () => (await card(p)).focus === "qa-h", 10000);
    c = await card(p);
    ok(asks(s.sent).length === 1 && !!asks(s.sent)[0].body.chat_id && !!asks(s.sent)[0].body.request_id && drafts(s.sent).length === 0, "the page asked for quick answers once, with the chat and a request id, and wrote nothing yet");
    ok(c.h === "Quick answers before I write it" && c.sub === "3 short answers will make the first draft more complete. Each one is optional." && c.points.length === 3, "the card shows 3 points: " + c.h + " / " + c.sub);
    ok(c.note === "Never enter sensitive data. What counts", "the card has the sensitive data notice with \"What counts\": " + c.note);
    ok(c.inChat && c.afterAnswer && !c.ask, "the card stands under the newest answer, in place of Dela AI's question card");
    ok(c.focus === "qa-h", "the focus is on the card's heading: " + c.focus);
    // Step 142 fix 1: the heading is the largest text of the card. The website sets its own root font size (10px on
    // www.lawfecta.co, from its style sheet), so the heading's size must not hang on it.
    const sizes = () => inShadow(p, (r) => { const px = (e) => parseFloat(getComputedStyle(e).fontSize), q = r.querySelector("#qa-card");
      return { h: px(q.querySelector(".qa-h")), w: getComputedStyle(q.querySelector(".qa-h")).fontWeight, q: px(q.querySelector(".qa-q")), most: Math.max(...[...q.querySelectorAll("p, button, input, summary, label, span")].map(px)) }; });
    const z1 = await sizes();
    await p.evaluate(() => { document.documentElement.style.fontSize = "10px"; });
    const z2 = await sizes();
    await p.evaluate(() => { document.documentElement.style.fontSize = ""; });
    ok(z1.h >= 18 && Number(z1.w) >= 700 && z1.h > z1.q && z1.h > z1.most, "the heading is bold and larger than the questions and every other text of the card: " + JSON.stringify(z1));
    ok(z2.h === z1.h && z2.h > z2.q && z2.h > z2.most, "and it stays so on a page whose root font size is 10px, as on the website: " + JSON.stringify(z2));
    ok(c.odd === "" && c.points.every((x) => x.box && x.hint === "Type your answer" && x.na === "Does not apply"), "every point has the box \"Type your answer\" and the button \"Does not apply\", and every control is a button or a box");
    ok(c.go === "Write it with these answers" && c.skip === "Write it now" && !c.goOff && !c.skipOff && c.gen.under === "Generate SOP now", "the card has \"Write it with these answers\" and \"Write it now\", and the buttons are ready");
    const withChoices = c.points.filter((x) => x.choices.length)[0], withSug = c.points.filter((x) => x.use && x !== withChoices)[0], plain = c.points.filter((x) => x !== withChoices && x !== withSug)[0];
    ok(withChoices && withSug && plain && /^Dela AI suggests: /.test(withSug.sug), "one point has choices, one has \"Dela AI suggests: ...\" with \"Use this\", one is plain: " + JSON.stringify(c.points.map((x) => [x.id, x.choices.length, x.use])));
    if (SHOTS) await dela(p).locator("#qa-card").screenshot({ path: path.join(SHOTS, "c2d-quick-card.png") });

    // "Does not apply", then "Change", then a choice
    await point(p, withChoices.id).locator(".qa-na").click();
    let st = (await card(p)).points.filter((x) => x.id === withChoices.id)[0];
    ok(/^Marked: does not apply/.test(st.a) && st.change && !st.box, "\"Does not apply\" shows \"Marked: does not apply\" with \"Change\": " + st.a);
    await point(p, withChoices.id).locator(".qa-change").click();
    st = (await card(p)).points.filter((x) => x.id === withChoices.id)[0];
    ok(st.box && !st.a && st.choices.join("|") === withChoices.choices.join("|"), "\"Change\" reopens the point");
    await point(p, withChoices.id).locator(".qa-choice").first().click();
    st = (await card(p)).points.filter((x) => x.id === withChoices.id)[0];
    ok(st.a === "Your answer: " + withChoices.choices[0] + " Change", "a choice shows as \"Your answer: ...\": " + st.a);
    // "Use this"
    const sugText = withSug.sug.replace(/^Dela AI suggests: /, "").replace(/ Use this$/, "");
    await point(p, withSug.id).locator(".qa-use").click();
    st = (await card(p)).points.filter((x) => x.id === withSug.id)[0];
    ok(st.a === "Your answer: " + sugText + " Change", "\"Use this\" takes Dela AI's suggestion as the answer: " + st.a);
    // A typed answer, set with the Enter key, reopened and changed
    await point(p, plain.id).locator(".qa-in").fill("The office manager, by phone");
    await point(p, plain.id).locator(".qa-in").press("Enter");
    st = (await card(p)).points.filter((x) => x.id === plain.id)[0];
    ok(st.a === "Your answer: The office manager, by phone Change", "a typed answer is set with the Enter key: " + st.a);
    await point(p, plain.id).locator(".qa-change").click();
    st = (await card(p)).points.filter((x) => x.id === plain.id)[0];
    ok(st.box && st.typed === "The office manager, by phone", "\"Change\" puts a typed answer back in the box");
    await point(p, plain.id).locator(".qa-in").fill("The office manager, by email");
    if (SHOTS) await dela(p).locator("#qa-card").screenshot({ path: path.join(SHOTS, "c2d-quick-answered.png") });

    // The card belongs to this chat: a new chat has none, and coming back shows it with the answers
    await dela(p).locator("#chat-new").click();
    ok(await until(async () => !(await card(p)).on, 5000), "a new chat shows no card");
    await dela(p).locator("#dw-pages").click();
    await dela(p).locator(".dw-chat").filter({ hasText: /Run two/ }).first().click();
    await dela(p).locator("#qa-card").waitFor({ timeout: 15000 });
    c = await card(p);
    ok(c.points.filter((x) => x.id === withChoices.id)[0].a === "Your answer: " + withChoices.choices[0] + " Change" && c.points.filter((x) => x.id === withSug.id)[0].a === "Your answer: " + sugText + " Change" && c.points.filter((x) => x.id === plain.id)[0].typed === "The office manager, by email",
      "back in the chat, the card is there with the answers kept");
    ok(asks(s.sent).length === 1, "and the points were not asked for a second time");

    // A draft that fails keeps the answers and leaves the buttons ready
    const fail = (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, reason: "ai_failed" }) });
    await p.route("**" + DRAFT, fail);
    await dela(p).locator("#qa-go").click();
    ok(await until(async () => drafts(s.sent).length === 1 && !(await card(p)).goOff && (await card(p)).go === "Write it with these answers", 15000), "a draft that fails leaves \"Write it with these answers\" ready");
    await p.unroute("**" + DRAFT, fail);
    c = await card(p);
    ok(c.on && !c.skipOff && !c.gen.underOff && !c.gen.sideOff && c.gen.side === "Generate SOP now" && c.points.filter((x) => x.id === withChoices.id)[0].a.startsWith("Your answer: ") && c.points.filter((x) => x.id === plain.id)[0].typed === "The office manager, by email" && (await docs()) === n0,
      "the card and its answers are still there, every button is ready, and nothing was written");
    // "Write it with these answers"
    await dela(p).locator("#qa-go").click();
    ok(await written(p, n0), "\"Write it with these answers\" writes the draft and opens it");
    const d2 = drafts(s.sent), b2 = d2[d2.length - 1].body, by = (q) => (b2.quick_answers || []).filter((x) => x.question === q)[0] || {};
    ok(d2.length === 2 && d2[0].body.request_id === b2.request_id, "the second try used the same request id, so one document is written");
    ok(Array.isArray(b2.quick_answers) && b2.quick_answers.length === 3 && b2.from_chat === asks(s.sent)[0].body.chat_id, "the draft request carries 3 quick answers and the chat");
    ok(by(withChoices.q).how === "said" && by(withChoices.q).answer === withChoices.choices[0], "the choice goes as the member's own word (how: said)");
    ok(by(withSug.q).how === "suggested" && by(withSug.q).answer === sugText, "\"Use this\" goes with how: suggested");
    ok(by(plain.q).how === "said" && by(plain.q).answer === "The office manager, by email", "what is typed in the box goes as an answer without the Enter key (how: said)");
    ok(asks(s.sent).length === 1, "the points were asked for once in the whole run");
    await s.ctx.close(); s = null;

    // ---------- "Write it now" sends no answers ----------
    s = await open(browser); p = s.page; n0 = await docs();
    await chatWith(p, "Run three. Please write down how we close a matter.");
    await dela(p).locator("#dw-build-go").click();
    await dela(p).locator("#qa-card").waitFor({ timeout: 20000 });
    c = await card(p);
    await point(p, c.points[0].id).locator(".qa-na").click();
    await dela(p).locator("#qa-skip").click();
    ok(await written(p, n0), "\"Write it now\" writes the draft and opens it");
    ok(drafts(s.sent).length === 1 && !("quick_answers" in drafts(s.sent)[0].body) && !!drafts(s.sent)[0].body.from_chat, "\"Write it now\" sends no quick answers");
    await s.ctx.close(); s = null;

    // ---------- A second click on "Generate SOP now" while the card shows writes at once ----------
    s = await open(browser); p = s.page; n0 = await docs();
    await chatWith(p, "Run four. Please write down how we close a matter.");
    await dela(p).locator("#aw-gen").click();
    await dela(p).locator("#qa-card").waitFor({ timeout: 20000 });
    c = await card(p);
    await point(p, c.points[c.points.length - 1].id).locator(".qa-na").click();
    await dela(p).locator("#dw-build-go").click();
    ok(await written(p, n0), "a second click on \"Generate SOP now\" while the card shows writes the draft at once");
    const b4 = drafts(s.sent)[0].body;
    ok(asks(s.sent).length === 1 && drafts(s.sent).length === 1 && (b4.quick_answers || []).length === 1 && b4.quick_answers[0].how === "na" && b4.quick_answers[0].answer === "" && b4.quick_answers[0].question === c.points[c.points.length - 1].q,
      "it asks nothing again and sends the one point marked \"Does not apply\" (how: na): " + JSON.stringify(b4.quick_answers));
    await s.ctx.close(); s = null;

    // ---------- A check that fails never holds the draft back ----------
    s = await open(browser); p = s.page; n0 = await docs();
    await chatWith(p, "Run five. Please write down how we close a matter.");
    const broken = (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "server_error" }) });
    await p.route("**" + QA, broken);
    await dela(p).locator("#aw-gen").click();
    ok(await written(p, n0), "when the check for quick answers fails, the draft is written all the same");
    ok(asks(s.sent).length === 1 && drafts(s.sent).length === 1 && !("quick_answers" in drafts(s.sent)[0].body), "one failed check, one draft request, no quick answers");
    await s.ctx.close(); s = null;

    // An empty list (nothing to ask, or the day's free preparations are used up) goes straight on as well
    s = await open(browser); p = s.page; n0 = await docs();
    await chatWith(p, "Run six. Please write down how we close a matter.");
    const none = (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, points: [], source: "lawfecta" }) });
    await p.route("**" + QA, none);
    await dela(p).locator("#dw-build-go").click();
    ok(await written(p, n0), "with no points to ask, the draft is written at once");
    ok(drafts(s.sent).length === 1 && !("quick_answers" in drafts(s.sent)[0].body) && !(await card(p)).on, "no card was shown and no quick answers were sent");
    await s.ctx.close(); s = null;

    // ---------- A slow check: a second click does not wait for it ----------
    s = await open(browser); p = s.page; n0 = await docs();
    await chatWith(p, "Run seven. Please write down how we close a matter.");
    const stuck = async (route) => { await new Promise((r) => setTimeout(r, 20000)); await route.abort().catch(() => null); };
    await p.route("**" + QA, stuck);
    await dela(p).locator("#aw-gen").dblclick();
    await p.waitForTimeout(1200);
    c = await card(p);
    ok(c.gen.under === "Checking what is left..." && !c.gen.underOff && !c.gen.sideOff && drafts(s.sent).length === 0 && asks(s.sent).length === 1, "a double click counts as one click: the check runs once and the buttons stay ready");
    await dela(p).locator("#dw-build-go").click();
    ok(await written(p, n0), "a second click while the check is slow writes the draft without waiting");
    ok(drafts(s.sent).length === 1 && !("quick_answers" in drafts(s.sent)[0].body), "and sends no quick answers");
    await s.ctx.close(); s = null;

    // ---------- A slow check and no second click: the page waits its time, then writes by itself (AI review, Tests 5) ----------
    s = await open(browser, 2500); p = s.page; n0 = await docs();
    await chatWith(p, "Run nine. Please write down how we close a matter.");
    await p.route("**" + QA, stuck);
    await dela(p).locator("#aw-gen").click();
    await p.waitForTimeout(900);
    c = await card(p);
    ok(c.gen.under === "Checking what is left..." && drafts(s.sent).length === 0 && asks(s.sent).length === 1 && (await docs()) === n0, "one click, a check that does not answer: the page waits and has written nothing yet");
    ok(await written(p, n0), "when the wait runs out the draft is written with no second click");
    ok(asks(s.sent).length === 1 && drafts(s.sent).length === 1 && !("quick_answers" in drafts(s.sent)[0].body) && !(await card(p)).on, "one check, one draft request, no quick answers and no card");
    await s.ctx.close(); s = null;

    // ---------- No Dela AI actions left: the card still comes, and the draft is refused with the limit's words (AI review, Tests 1) ----------
    s = await open(browser); p = s.page; n0 = await docs();
    await chatWith(p, "Run ten. Please write down how we close a matter.");
    const left = async () => (await sql(`select (e->>'remaining')::int r from jsonb_array_elements(dela_entitlements('${me.att}', 'attorney')) e where e->>'key' = 'ai.runs'`))[0].r;
    const quota = (await sql(`select id, used from quota_usage where feature_key = 'ai.runs' and person_id in ('${me.att}', dela_quota_subject('${me.att}', 'attorney', 'ai.runs')) and period_start = dela_period_start('month') order by used desc limit 1`))[0];
    ok(!!quota && (await left()) > 0, "the member has Dela AI actions, and a count to change");
    await sql(`update quota_usage set used = used + ${await left()} where id = ${quota.id}; select 1`);
    try {
      ok((await left()) === 0, "the member now has no Dela AI actions left");
      await dela(p).locator("#aw-gen").click();
      await dela(p).locator("#qa-card").waitFor({ timeout: 20000 });
      c = await card(p);
      ok(c.on && c.points.length >= 1 && asks(s.sent).length === 1 && (await left()) === 0, "with no actions left the quick answers card still comes: preparing it uses none (" + c.points.length + " points)");
      await dela(p).locator("#qa-skip").click();
      let said = "";
      ok(await until(async () => { said = await inShadow(p, (r) => [].slice.call(r.querySelectorAll(".toast.bad")).map((t) => t.textContent).join(" | ")); return drafts(s.sent).length === 1 && /Dela AI actions/.test(said); }, 20000),
        "the draft itself is refused, and the page says the month's Dela AI actions are used: " + said);
      await p.waitForTimeout(500);
      c = await card(p);
      ok((await docs()) === n0 && c.on && !c.goOff && !c.skipOff, "no document was written, and the card stays with its buttons ready");
    } finally { await sql(`update quota_usage set used = ${quota.used} where id = ${quota.id}; select 1`); }
    await s.ctx.close(); s = null;

    // ---------- The firm profile page in between: the answers are kept and nothing is asked twice ----------
    s = await open(browser); p = s.page; n0 = await docs();
    await chatWith(p, "Run eight. Please write down how we close a matter.");
    await dela(p).locator("#aw-gen").click();
    await dela(p).locator("#qa-card").waitFor({ timeout: 20000 });
    c = await card(p);
    await point(p, c.points[0].id).locator(".qa-in").fill("We send one email and close the inquiry");
    let turned = 0;
    const firmFirst = (route) => { if (turned++) return route.fallback(); return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, reason: "firm_profile_needed" }) }); };
    await p.route("**" + DRAFT, firmFirst);
    await dela(p).locator("#qa-go").click();
    ok(await written(p, n0), "after the firm profile page the draft is written without another click");
    const d8 = drafts(s.sent), b8 = d8[d8.length - 1].body;
    ok(d8.length === 2 && asks(s.sent).length === 1 && (b8.quick_answers || []).length === 1 && b8.quick_answers[0].answer === "We send one email and close the inquiry" && b8.quick_answers[0].how === "said" && b8.quick_answers[0].question === c.points[0].q,
      "the answer given before the firm profile page went with the draft, and the points were asked for once: " + JSON.stringify(b8.quick_answers));
    await s.ctx.close(); s = null;
  } finally {
    if (s) await s.ctx.close().catch(() => null);
    for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    await browser.close();
  }
  console.log(passed + " checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
