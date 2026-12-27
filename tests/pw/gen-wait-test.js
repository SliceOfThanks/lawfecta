// Browser test of step 143 release 1: the wait while Dela AI writes a document from a chat (switch gen_progress).
// After "Generate SOP now" a card under the button says what Dela AI is doing, with a bar and a countdown that change
// each second without a redraw; the left menu shows a line "Writing your SOP"; the browser asks before the tab is
// closed; a member who stays on the chat gets the document opened in the Library, and a member who went to another
// page gets a pop-up in the bottom left corner ("Your SOP is ready", "Open SOP"), or one that says why it could not be
// written. The "ready" pop-up is kept in this browser for this member, so a reload does not lose it. The estimate is
// this browser's own earlier times, and a click after a reload asks for the same document.
// With the switch off the page is the one from before.
// AI review of step 143 (GitHub issue 131): one kept request for each chat; a second chat opened meanwhile shows no
// card; the two workspaces never mix; "Sign out" clears what was kept; two tabs keep each other's pop-ups; each way a
// writing can fail while the member is away; a failure on the chat; an agency owner on its own chat page.
// The stand-in AI answers at once, so POST /test/draftwait (tests/pw/server.ts) makes the draft slow, makes it fail, or
// holds it until the test lets it go ("hold"). No check depends on how fast the machine is: the test decides when the
// document is ready, and section 1 moves the page's own clock (Playwright's page.clock) to read each line of the
// countdown at an exact second.
// Real widgets, api and database. Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/gen-wait-test.js      (BASE=http://127.0.0.1:<port> for a server on another port;
//                                        ONLY=7,8 runs only those sections)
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
// How long Dela AI takes to write the draft: milliseconds, "down" (it fails), "down:<milliseconds>", or "" (at once)
async function draftWait(mode) { await fetch(BASE + "/test/draftwait", { method: "POST", body: String(mode) }); }
const ONLY = (process.env.ONLY || "").split(",").map((x) => x.trim()).filter(Boolean);
async function section(n, fn) { if (ONLY.length && ONLY.indexOf(String(n)) < 0) return; console.log("---------- section " + n + " ----------"); await fn(); }
// ATT: an attorney. BOTH: a member with an Attorney and a Freelancer workspace. OWN: the owner of an agency that hires.
const ATT = 5843, BOTH = 5844, OWN = 5845;
const FIRM = '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}';
const OTHER_LINE = "Dela AI is writing a document from another chat. You can generate this one when it is done.";
const TITLE = "Closing a matter"; // the title the stand-in AI gives the chat's playbook
// Two device pixels for each pixel, so the pictures can be used in the help articles
const WIDE = { viewport: { width: 1500, height: 950 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

// One more tab in a browser context. opts.uid: the member (ATT when left out). opts.clock: the test moves the page's clock.
async function openPage(ctx, opts) {
  const o = opts || {}, page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept().catch(() => null));
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  if (o.clock) await page.clock.install();
  // The member reaches the chat from the menu, as on the site: "Ask Dela AI" in the left menu, or in the bottom menu of a phone
  await page.goto(`${BASE}/page/DELA-App?uid=${o.uid || ATT}&plan=&tab=home`);
  await page.locator(".dela-host").locator(".nl-side").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForTimeout(700);
  await toChat(page);
  return page;
}
async function open(browser, look, opts) {
  const ctx = await browser.newContext(look || WIDE);
  return { ctx, page: await openPage(ctx, opts) };
}
const dela = (page) => page.locator(".dela-host");
async function toChat(page) {
  const phone = page.viewportSize().width < 900;
  await dela(page).locator(phone ? ".nl-bar button" : ".nl-side .nl-item").filter({ hasText: "Ask Dela AI" }).first().click();
  await dela(page).locator("#dw-msg").waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
}
// The whole page loaded again, on another page of Dela AI
async function loadAgain(page, tab, uid) {
  await page.goto(`${BASE}/page/DELA-App?uid=${uid || ATT}&plan=&tab=${tab}`);
  await dela(page).locator(".nl-side").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForTimeout(1500);
}
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
async function until(fn, ms) { const end = Date.now() + (ms || 10000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; }
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const axe = async (page, what, within) => {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
  const v = await page.evaluate(async (w) => {
    const r = await window.axe.run({ include: [[".dela-host", w]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return r.violations.map((x) => x.id + " (" + x.impact + "): " + x.nodes.slice(0, 3).map((n) => n.target.join(" ") + " [" + (n.failureSummary || "").split("\n").slice(1, 3).join("; ").slice(0, 160) + "]").join(" || "));
  }, within);
  ok(v.length === 0, "accessibility rules pass on " + what + (v.length ? ": " + v.join(" ### ") : ""));
};
// What the member sees of the wait, read from the page
const seen = (page) => inShadow(page, (r) => {
  const one = (s) => r.querySelector(s), vis = (e) => !!e && e.getClientRects().length > 0, txt = (e) => (e ? e.textContent || "" : "").trim();
  const box = (e) => { if (!vis(e)) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, right: b.right, bottom: b.bottom, w: b.width, h: b.height }; };
  const card = one("[data-gen=card]"), side = [].slice.call(r.querySelectorAll(".nl-gen")).filter(vis)[0] || null, bar = card ? card.querySelector("[data-gen=bar]") : null;
  const pops = [].slice.call(r.querySelectorAll("#gen-pops .gen-pop"));
  const others = [].slice.call(r.querySelectorAll(".gen-other")).filter(vis).map((e) => ({ id: e.id, text: txt(e) }));
  return { card: vis(card), cardId: card ? card.id : "", cardCount: r.querySelectorAll("[data-gen=card]").length, head: card ? txt(card.querySelector(".gen-top b")) : "", stage: card ? txt(card.querySelector("[data-gen=stage]")) : "",
    stageRole: card ? card.querySelector("[data-gen=stage]").getAttribute("role") : "", left: card ? txt(card.querySelector("[data-gen=left]")) : "", keep: card ? txt(card.querySelector(".gen-keep")) : "",
    bar: bar ? bar.getBoundingClientRect().width : 0, track: bar ? bar.parentNode.getBoundingClientRect().width : 0, same: !!(card && card.__seenByTest), cardBox: box(card),
    side: !!side, sideText: side ? txt(side.querySelector(".g-top")) : "", sideSub: side ? txt(side.querySelector(".g-sub")) : "", sideSaid: side ? side.getAttribute("aria-label") : "", sideBox: box(side), sideAny: r.querySelectorAll(".nl-gen").length,
    others: others, typed: (one("#dw-msg") || {}).value || "", toast: txt(one(".toast")),
    aw: txt(one("#aw-gen")), awOff: !!(one("#aw-gen") || {}).disabled, go: txt(one("#dw-build-go")), goOff: !!(one("#dw-build-go") || {}).disabled,
    pops: pops.map((p) => ({ id: p.id, bad: p.classList.contains("bad"), head: txt(p.querySelector("b")), line: txt(p.querySelector(".small")), go: txt(p.querySelector(".gen-pop-go")), x: (p.querySelector(".gen-pop-x") || { getAttribute: () => "" }).getAttribute("aria-label"), box: box(p) })),
    barBox: box(one(".nl-bar")), at: txt(one(".nl-side .nl-item[aria-current=page]")), mini: !!one(".nl-side.mini"), doc: vis(one(".dp-page")), msg: vis(one("#dw-msg")) };
});
const mark = (page) => inShadow(page, (r) => { const c = r.querySelector("[data-gen=card]"); if (c) c.__seenByTest = true; return !!c; });
// The browser's question before the tab is closed: a page that wants it answers a "beforeunload" event by cancelling it
const asksBeforeLeaving = (page) => page.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
const kept = (page, k) => page.evaluate((key) => { try { return JSON.parse(localStorage.getItem("dela.gen." + key) || "null"); } catch (e) { return "unreadable"; } }, k);
const keep = (page, k, v) => page.evaluate(([key, val]) => { if (val === null) localStorage.removeItem("dela.gen." + key); else localStorage.setItem("dela.gen." + key, JSON.stringify(val)); }, [k, v]);
const menu = (page, name) => dela(page).locator(".nl-side .nl-item", { hasText: name }).first();
const theme = (page, mode) => inShadow(page, (r, m) => r.querySelector(".dela").setAttribute("data-theme", m), mode);
// A new chat in which Dela AI has a playbook to write: the "Generate SOP now" buttons are on the page afterwards
const FIRST = "Please write down how we close a matter.", SECOND = "Second chat: please write down how we close a matter.";
async function newChat(page, text) {
  await dela(page).locator("#dw-msg").fill(text || FIRST);
  await dela(page).getByRole("button", { name: "Send" }).first().click();
  await dela(page).locator("#aw-gen").waitFor({ timeout: 20000 });
  await dela(page).locator("#dw-build-go").waitFor({ timeout: 20000 });
  await page.waitForTimeout(300);
}
// An earlier chat is opened again from "Chats & pages": the second chat by its own words, the first by not having them
async function openChatAgain(page, second) {
  await dela(page).locator("#dw-pages").click();
  const rows = dela(page).locator("#dw-pages-list button").filter({ hasText: /close a matter|Closing a matter/i });
  await (second ? rows.filter({ hasText: "Second chat" }) : rows.filter({ hasNotText: "Second chat" })).first().click();
  await dela(page).locator("#aw-gen").waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);
}
// Every request that asks Dela AI for a draft, as the page sends it: the chat it is written from and its request ID
function drafts(page) {
  const list = [];
  page.on("request", (q) => { if (q.url().includes("/documents/draft") && q.method() === "POST") { const j = JSON.parse(q.postData() || "{}"); list.push({ chat: j.from_chat, id: j.request_id }); } });
  return list;
}
const member = async (uid, name, side, plan) => sql(`insert into people (bd_member_id, display_name, email) values (${uid}, '${name}', '${uid}@test.invalid') on conflict (bd_member_id) do nothing;
  select dela_ensure_side((select id from people where bd_member_id = ${uid}), '${side}', '${plan}', 'staff_grant');
  insert into access_list (bd_member_id, channel) select ${uid}, 'access' where not exists (select 1 from access_list where bd_member_id = ${uid} and channel = 'access' and revoked_at is null); select 1`);

(async () => {
  // PW_CHROMIUM names another Chromium for a machine whose Playwright has none of its own; GitHub does not set it
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const keys = "('playbook_library', 'ai_generation', 'document_standard', 'document_editor_v2', 'editor_workspace', 'document_images', 'swimlane_editor', 'client_details_allowed', 'sop_one_document', 'sop_two_types', 'dela_conversation', 'new_layout', 'dela_workspace_v2', 'ai_helpers', 'file_uploads', 'ask_dela_workspace', 'gen_progress', 'agency_team', 'agency_hiring')";
  const was = await sql("select key, state from feature_switches where key in " + keys);
  let s, keptPops = null;
  try {
    ok(was.some((w) => w.key === "gen_progress"), "the switch gen_progress exists (" + (was.filter((w) => w.key === "gen_progress")[0] || {}).state + " before this test)");
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    await member(ATT, "Wanda Wait", "attorney", "att_business");
    const me = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${me.att}', '${FIRM}'::jsonb)`);
    const docs = async () => Number((await sql(`select count(*)::int n from playbooks where org_id = '${me.org}' and title = '${TITLE}'`))[0].n);
    const fromChat = async (chatId) => Number((await sql(`select count(*)::int n from playbooks where from_chat = '${chatId}'`))[0].n);
    const policies = async () => Number((await sql(`select count(*)::int n from playbooks where org_id = '${me.org}' and title = '${TITLE}' and doc_type = 'policy'`))[0].n);

    // ---------- 1. The member stays on the chat: the card, the menu line, the leave question, then the Library ----------
    // AI review of step 143 (tests 3): this section depended on short windows of real time. Now the page's clock is
    // held by the test (page.clock) and Dela AI's answer is held by the test server ("hold"), so each line of the
    // countdown is read at an exact second. This browser's usual time is 40 seconds.
    await section(1, async () => {
      s = await open(browser, WIDE, { clock: true });
      const p = s.page;
      await newChat(p);
      await keep(p, "secs", [40]); await keep(p, "req", null); await keep(p, "pops", null);
      let st = await seen(p);
      ok(!st.card && !st.side && st.sideAny === 1 && st.aw === "Generate SOP now" && st.go === "Generate SOP now", "before the click: no card, the menu line is hidden, both buttons read \"Generate SOP now\"");
      ok(!(await asksBeforeLeaving(p)), "before the click the browser has nothing to ask when the tab is closed");
      const had = await docs();
      await draftWait("hold");
      // From here the page's time moves only when the test moves it
      await p.clock.pauseAt((await p.evaluate(() => Date.now())) + 200);
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).card, 8000), "after \"Generate SOP now\" a card shows under the button");
      st = await seen(p);
      await mark(p);
      ok(st.cardId === "dw-gen-card" && st.cardCount === 1 && st.head === "Dela AI is writing your SOP", "the card is under the newest answer, once, and reads \"Dela AI is writing your SOP\": " + st.head);
      ok(st.aw === "Writing your SOP..." && st.awOff && st.go === "Writing your SOP..." && st.goOff, "both buttons read \"Writing your SOP...\" and cannot be clicked twice");
      ok(st.stage === "Reading your conversation" && st.stageRole === "status", "the stage line starts with \"Reading your conversation\" and is read out when it changes: " + st.stage);
      ok(st.left === "About 40 seconds left", "the countdown comes from this browser's usual time (40 seconds): " + st.left);
      ok(st.keep === "Keep this browser tab open. You can open other pages in Dela AI or work in other tabs: Dela AI tells you here when your SOP is ready.", "the card says to keep the tab open and that other pages can be used: " + st.keep);
      ok(st.side && st.sideText === "Writing your SOP" && st.sideSub === "0:00 so far", "the left menu shows \"Writing your SOP\" with the time so far: " + st.sideText + " / " + st.sideSub);
      ok(/^Writing your SOP: .+\. Open the chat$/.test(st.sideSaid || ""), "the menu line is named for a screen reader: " + st.sideSaid);
      ok(st.others.length === 0, "the line about another chat does not show in the chat that is being written");
      ok(await asksBeforeLeaving(p), "while Dela AI writes, closing or reloading the tab raises the browser's question");
      const bar1 = st.bar;
      await p.clock.runFor(10000);
      st = await seen(p);
      ok(st.stage === "Writing the steps" && st.left === "About 30 seconds left", "10 seconds in: \"Writing the steps\" and \"About 30 seconds left\": " + st.stage + " / " + st.left);
      ok(st.bar > bar1 && st.bar < st.track, "the bar grows: " + Math.round(bar1) + " then " + Math.round(st.bar) + " of " + Math.round(st.track) + " pixels");
      ok(st.sideSub === "0:10 so far", "the time in the menu line counts up: " + st.sideSub);
      await p.clock.runFor(22000);
      st = await seen(p);
      ok(st.stage === "Checking the draft against the document standard" && st.left === "About 10 seconds left", "32 seconds in: \"Checking the draft against the document standard\" and \"About 10 seconds left\": " + st.stage + " / " + st.left);
      await p.clock.runFor(5000);
      ok((await seen(p)).left === "A few seconds left", "37 seconds in, near the usual time: \"A few seconds left\"");
      await p.clock.runFor(5000);
      st = await seen(p);
      ok(st.left === "Taking a little longer than usual. Dela AI is still working.", "42 seconds in, past the usual time: \"Taking a little longer than usual. Dela AI is still working.\"");
      ok(st.same && st.cardCount === 1, "the countdown changed in place: the card is the same one, the page was not drawn again");
      ok(st.bar <= st.track * 0.97, "the bar never reads as finished while Dela AI still writes: " + Math.round(st.bar) + " of " + Math.round(st.track));
      await p.clock.runFor(60000);
      st = await seen(p);
      ok(st.left === "This is taking much longer than usual. Dela AI is still working." && st.sideSub === "1:42 so far", "102 seconds in, past 2.5 times the usual time: \"This is taking much longer than usual. Dela AI is still working.\" (" + st.sideSub + ")");
      ok(st.bar <= st.track * 0.97 && st.same, "and the bar still does not read as finished, in the same card");
      // The timing is read. The clock runs by itself again for the scans and pictures, which change no line any more.
      await p.clock.resume();
      const t1 = Date.now();
      await dela(p).locator("#dw-gen-card").scrollIntoViewIfNeeded();
      // The dark colors: the card and the menu line can be read
      await theme(p, "dark");
      await p.waitForTimeout(300);
      await axe(p, "the writing card and the menu line in the dark colors", ".dela");
      await p.screenshot({ path: path.join(SHOTS, "gen-wait-card-dark.png") });
      await theme(p, "auto");
      // The sidebar made small: the line is a small spinner with the same name. (This draws the page again.)
      await dela(p).locator(".nl-fold").click();
      await p.waitForTimeout(400);
      st = await seen(p);
      ok(st.mini && st.side && st.sideBox.w <= 48 && /^Writing your SOP: /.test(st.sideSaid || "") && st.card, "with the sidebar collapsed the menu line is a small spinner with the same name, and the card stays: " + Math.round(st.sideBox.w) + " pixels wide");
      await dela(p).locator(".nl-side").screenshot({ path: path.join(SHOTS, "gen-wait-menu-line-collapsed.png") });
      await dela(p).locator(".nl-fold").click();
      await p.waitForTimeout(400);
      ok((await seen(p)).card && !(await seen(p)).doc, "Dela AI is still writing: nothing has opened");
      await draftWait("");
      ok(await until(async () => (await seen(p)).doc, 20000), "the member stayed on the chat: the document opens in the Library, as before");
      const real = Math.ceil((Date.now() - t1) / 1000);
      st = await seen(p);
      ok(!st.pops.length && !st.card && !st.side && st.at === "Library", "by itself, on the Library page, with no pop-up, no card and no menu line left");
      ok(!(await asksBeforeLeaving(p)), "once the writing ended the browser asks nothing when the tab is closed");
      const secs = await kept(p, "secs");
      ok(Array.isArray(secs) && secs.length === 2 && secs[0] === 40 && secs[1] >= 102 && secs[1] <= 102 + real + 2, "this browser remembers how long it took (102 seconds on the page's clock, then " + real + " more): " + JSON.stringify(secs));
      ok((await kept(p, "req")) === null, "the kept request is cleared once the document is written");
      ok(!((await kept(p, "pops")) || []).length, "no pop-up is kept for a document that was opened at once");
      ok((await docs()) === had + 1, "one document was written");
      await s.ctx.close(); s = null;
    });

    // ---------- 2. The member goes to another page: nothing opens over them, a pop-up in the bottom left corner ----------
    await section(2, async () => {
      s = await open(browser); const p = s.page;
      await newChat(p);
      const had = await docs();
      // The middle one of the last five times is the estimate: 40 here, whatever the order
      await keep(p, "secs", [200, 5, 40, 7, 90]); await keep(p, "req", null); await keep(p, "pops", null);
      await draftWait("hold");
      await dela(p).locator("#dw-build-go").click();
      ok(await until(async () => (await seen(p)).card, 8000), "the button in \"Your playbook so far\" starts the same wait");
      let st = await seen(p);
      ok(st.cardCount === 1 && /^About (35|40) seconds left$/.test(st.left), "one card, and the estimate is the middle one of the last five times (40 seconds): " + st.left);
      await dela(p).locator("#dw-gen-card").scrollIntoViewIfNeeded();
      await axe(p, "the chat with the writing card and the menu line", ".dela");
      await p.screenshot({ path: path.join(SHOTS, "gen-wait-card.png") });
      await dela(p).locator("#dw-gen-card").screenshot({ path: path.join(SHOTS, "gen-wait-card-only.png") });
      await dela(p).locator(".nl-side").screenshot({ path: path.join(SHOTS, "gen-wait-menu-line.png") });
      await menu(p, "Projects").click();
      ok(await until(async () => { const x = await seen(p); return !x.msg && x.side; }, 8000), "on \"Projects\" the menu line still shows \"Writing your SOP\"");
      ok(await asksBeforeLeaving(p), "and the browser still asks before the tab is closed");
      await dela(p).locator(".nl-gen").click();
      ok(await until(async () => { const x = await seen(p); return x.msg && x.card && x.cardId === "dw-gen-card" && x.at === "Ask Dela AI"; }, 8000), "a click on the menu line opens the attorney's chat page (\"Ask Dela AI\" is the marked item of the menu), with the card");
      await menu(p, "Projects").click();
      await until(async () => !(await seen(p)).msg, 8000);
      ok(!(await seen(p)).pops.length, "no pop-up while Dela AI still writes");
      await draftWait("");
      ok(await until(async () => (await seen(p)).pops.length === 1, 20000), "when the SOP is ready a pop-up appears");
      st = await seen(p);
      let pop = st.pops[0];
      ok(pop.id === "gen-pop" && !pop.bad && pop.head === "Your SOP is ready" && pop.line === TITLE && pop.go === "Open SOP", "it reads \"Your SOP is ready\", the title and \"Open SOP\": " + JSON.stringify([pop.head, pop.line, pop.go]));
      ok(/^Close: /.test(pop.x || ""), "its close button is named: " + pop.x);
      ok(!st.doc && !st.msg, "nothing was opened over the member: the page is still \"Projects\"");
      const view = p.viewportSize();
      ok(pop.box.x >= 0 && pop.box.x < 40 && view.height - pop.box.bottom < 40 && view.height - pop.box.bottom >= 0 && pop.box.w <= 340, "it sits in the bottom left corner: " + JSON.stringify({ left: Math.round(pop.box.x), fromBottom: Math.round(view.height - pop.box.bottom), wide: Math.round(pop.box.w) }));
      ok(!st.side && !(await asksBeforeLeaving(p)), "the menu line is gone and the browser asks nothing any more");
      await p.waitForTimeout(300);
      await axe(p, "a page with the \"ready\" pop-up", ".dela");
      await p.screenshot({ path: path.join(SHOTS, "gen-wait-pop-wide.png") });
      await dela(p).locator("#gen-pop").screenshot({ path: path.join(SHOTS, "gen-wait-pop-only.png") });
      await theme(p, "dark");
      await p.waitForTimeout(300);
      await axe(p, "the \"ready\" pop-up in the dark colors", ".dela");
      await p.screenshot({ path: path.join(SHOTS, "gen-wait-pop-dark.png") });
      await theme(p, "auto");
      // It stays on other pages until it is opened or closed
      await menu(p, "Home").click();
      await p.waitForTimeout(1200);
      ok((await seen(p)).pops.length === 1, "the pop-up is still there on \"Home\"");
      await menu(p, "Talent").click();
      await p.waitForTimeout(1200);
      ok((await seen(p)).pops.length === 1 && (await seen(p)).pops[0].head === "Your SOP is ready", "and on \"Talent\"");
      // It is kept in this browser for this member, so a reload does not lose it
      keptPops = await kept(p, "pops");
      ok(Array.isArray(keptPops) && keptPops.length === 1 && keptPops[0].who === me.att && keptPops[0].side === "attorney" && keptPops[0].title === TITLE && typeof keptPops[0].id === "string" && keptPops[0].org === me.org,
        "the pop-up is kept in this browser for this member and side, with only what opens the document: " + JSON.stringify(Object.keys((keptPops || [{}])[0] || {})));
      await loadAgain(p, "projects");
      st = await seen(p);
      ok(st.pops.length === 1 && st.pops[0].head === "Your SOP is ready" && st.pops[0].line === TITLE && st.pops[0].go === "Open SOP" && !st.msg && !st.doc, "after the whole page is loaded again on \"Projects\" the pop-up is still there");
      const stranger = { ...keptPops[0], key: "00000000-0000-4000-8000-0000000000a1", who: "00000000-0000-4000-8000-000000000000" }, otherSide = { ...keptPops[0], key: "00000000-0000-4000-8000-0000000000a2", side: "freelancer" };
      await keep(p, "pops", [stranger]);
      await loadAgain(p, "projects");
      ok(!(await seen(p)).pops.length, "a pop-up kept for another person is not shown");
      await keep(p, "pops", [otherSide]);
      await loadAgain(p, "projects");
      ok(!(await seen(p)).pops.length, "a pop-up kept for the member's other side is not shown");
      // AI review of step 143 (privacy 1): what is kept for another person or the other workspace stays kept, next to the member's own
      await keep(p, "pops", [stranger, otherSide, keptPops[0]]);
      await loadAgain(p, "home");
      ok((await seen(p)).pops.length === 1, "the member's own pop-up shows again, alone, with two more kept for another person and the other workspace");
      // The keyboard: "Open SOP" and the close button are reached with Tab, one after the other
      const focused = () => inShadow(p, (r) => { const a = r.activeElement; return a ? (a.className || "") + "|" + (a.textContent || "").trim() : ""; });
      await dela(p).locator(".gen-pop-go").focus();
      ok((await focused()) === "linkish gen-pop-go|Open SOP", "\"Open SOP\" takes the keyboard focus");
      await p.keyboard.press("Tab");
      ok(/gen-pop-x/.test(await focused()), "Tab goes on to the close button: " + await focused());
      const ring = await inShadow(p, (r) => { const c = getComputedStyle(r.activeElement); return c.outlineStyle + " " + c.outlineWidth + " / " + c.boxShadow; });
      ok(!/^none /.test(ring) || !/ \/ none$/.test(ring), "the close button shows where the focus is: " + ring.slice(0, 80));
      // The sidebar made small and wide again: the close button can be clicked either way
      for (const state of ["wide", "collapsed"]) {
        await dela(p).locator(".gen-pop-x").click({ trial: true, timeout: 5000 });
        await dela(p).locator(".gen-pop-go").click({ trial: true, timeout: 5000 });
        ok(true, "with the sidebar " + state + " the close button and \"Open SOP\" can be clicked");
        // "Collapse sidebar" sits under the pop-up's corner, so it is clicked by the keyboard here
        if (state === "wide") { await dela(p).locator(".nl-fold").focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(400); ok((await seen(p)).mini && (await seen(p)).pops.length === 1, "the sidebar collapses and the pop-up stays"); }
      }
      await p.screenshot({ path: path.join(SHOTS, "gen-wait-pop-collapsed.png") });
      await dela(p).locator(".nl-fold").focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(400);
      await dela(p).locator(".gen-pop-go").focus();
      await p.keyboard.press("Enter");
      ok(await until(async () => (await seen(p)).doc, 15000), "Enter on \"Open SOP\" opens the document in the Library, after a reload too");
      ok(await until(async () => !(await seen(p)).pops.length, 5000), "and the pop-up is gone");
      const left = (await kept(p, "pops")) || [];
      ok(left.length === 2 && left.every((x) => x.key !== keptPops[0].key) && left.some((x) => x.key === stranger.key) && left.some((x) => x.key === otherSide.key), "the browser keeps no entry for it, and still keeps the two that are not this member's to see: " + left.length);
      await keep(p, "pops", null);
      ok((await docs()) === had + 1, "one document was written, not two");
      await s.ctx.close(); s = null;
    });

    // ---------- 3. The close button, and a policy ----------
    await section(3, async () => {
      s = await open(browser); const p = s.page;
      await newChat(p);
      await keep(p, "secs", [60]); await keep(p, "pops", null);
      const hadPolicies = await policies();
      await dela(p).locator("#dw-build-type-b").click();
      ok(await until(async () => (await seen(p)).go === "Generate policy now", 5000), "after \"Write a policy instead\" the button reads \"Generate policy now\"");
      await draftWait("hold");
      await dela(p).locator("#dw-build-go").click();
      ok(await until(async () => (await seen(p)).card, 8000), "the card shows for a policy");
      const st = await seen(p);
      ok(st.head === "Dela AI is writing your policy" && st.go === "Writing your policy..." && /when your policy is ready\.$/.test(st.keep) && st.sideText === "Writing your policy", "with a policy the words say \"policy\": " + JSON.stringify([st.head, st.go, st.sideText]));
      // With a usual time of 60 seconds this stage shows from second 9 to second 45
      ok(await until(async () => (await seen(p)).stage === "Writing the policy", 25000), "and the stage line reads \"Writing the policy\"");
      await menu(p, "Library").click();
      await until(async () => !(await seen(p)).msg, 8000);
      await draftWait("");
      ok(await until(async () => (await seen(p)).pops.length === 1, 20000), "the member went to the Library's list: the pop-up appears there too");
      const pop = (await seen(p)).pops[0];
      ok(pop.head === "Your policy is ready" && pop.go === "Open policy" && pop.x === "Close: your policy is ready", "it reads \"Your policy is ready\" and \"Open policy\": " + JSON.stringify([pop.head, pop.go, pop.x]));
      ok(!(await seen(p)).doc, "the Library's list stays as it is: the document is not opened over it");
      ok((await policies()) === hadPolicies + 1, "a policy was written");
      ok(((await kept(p, "pops")) || []).length === 1, "the browser keeps the pop-up");
      await dela(p).locator(".gen-pop-x").click();
      ok(await until(async () => !(await seen(p)).pops.length, 5000), "the close button removes the pop-up");
      ok(!((await kept(p, "pops")) || []).length, "and the browser keeps no entry for it");
      await loadAgain(p, "home");
      ok(!(await seen(p)).pops.length && !(await seen(p)).doc, "it does not come back when the page is loaded again");
      await s.ctx.close(); s = null;
    });

    // ---------- 4. The writing fails while the member is away ----------
    await section(4, async () => {
      s = await open(browser); const p = s.page;
      await newChat(p);
      await keep(p, "secs", [20]);
      const before4 = await docs();
      await draftWait("hold");
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).card, 8000), "the card shows");
      await menu(p, "Projects").click();
      await until(async () => !(await seen(p)).msg, 8000);
      await draftWait("down");
      ok(await until(async () => (await seen(p)).pops.length === 1, 30000), "Dela AI fails while the member is on \"Projects\": a pop-up appears");
      const pop = (await seen(p)).pops[0];
      ok(pop.bad && pop.head === "Your SOP could not be written" && pop.go === "Open the chat" && pop.line.length > 20 && !/undefined|\[object/.test(pop.line), "it reads \"Your SOP could not be written\", the reason and \"Open the chat\": " + pop.line);
      ok(!/\u2014/.test(pop.line + pop.head), "in plain words");
      ok(!(await seen(p)).side && !(await asksBeforeLeaving(p)), "the menu line is gone and the browser asks nothing");
      ok(JSON.stringify(await kept(p, "secs")) === "[20]", "a writing that failed does not change the usual time");
      ok((await docs()) === before4, "and no document was saved");
      await p.waitForTimeout(300);
      await axe(p, "a page with the \"could not be written\" pop-up", ".dela");
      await p.screenshot({ path: path.join(SHOTS, "gen-wait-pop-failed.png") });
      await dela(p).locator("#gen-pop").screenshot({ path: path.join(SHOTS, "gen-wait-pop-failed-only.png") });
      await dela(p).locator(".gen-pop-go").click();
      ok(await until(async () => { const x = await seen(p); return x.msg && x.at === "Ask Dela AI" && !x.pops.length && x.aw === "Generate SOP now" && !x.awOff; }, 10000), "\"Open the chat\" opens the attorney's chat page, where the button can be clicked again, and removes the pop-up");
      await draftWait("");
      await s.ctx.close(); s = null;
    });

    // ---------- 5. A reload in the middle: the next click asks for the same document ----------
    await section(5, async () => {
      s = await open(browser); const p = s.page;
      await newChat(p);
      await keep(p, "secs", [20]); await keep(p, "req", null);
      const before5 = await docs();
      // Step 143 fix 1 (AI review 135): no fixed pause. Dela AI is held until the test lets it go, so the request cut
      // off by the reload and the click after it end at the same moment, whatever the speed of the machine.
      await draftWait("hold");
      const firstReq = p.waitForRequest((q) => q.url().includes("/documents/draft") && q.method() === "POST", { timeout: 20000 });
      await dela(p).locator("#aw-gen").click();
      const sent1 = JSON.parse((await firstReq).postData() || "{}"), id1 = sent1.request_id;
      const keptReq = await kept(p, "req");
      ok(id1 && keptReq && Object.keys(keptReq).length === 1 && keptReq[sent1.from_chat] && keptReq[sent1.from_chat].req === id1 && typeof keptReq[sent1.from_chat].at === "number", "the request is kept in this browser under its chat while Dela AI writes");
      await p.waitForTimeout(800);
      let asked = 0;
      p.on("dialog", (d) => { if (d.type() === "beforeunload") asked++; });
      await p.reload();
      await dela(p).locator(".nl-side").waitFor({ state: "attached", timeout: 20000 });
      await p.waitForTimeout(700);
      await toChat(p);
      ok(asked === 1, "the reload raised the browser's leave question once");
      const st = await seen(p);
      ok(!st.card && !st.side && !(await asksBeforeLeaving(p)), "after the reload the page shows no wait");
      // The chat is opened again from "Chats & pages"
      await openChatAgain(p);
      const secondReq = p.waitForRequest((q) => q.url().includes("/documents/draft") && q.method() === "POST", { timeout: 20000 });
      await dela(p).locator("#aw-gen").click();
      const id2 = JSON.parse((await secondReq).postData() || "{}").request_id;
      ok(id2 === id1, "the click after the reload asks for the same document (the same request)");
      ok((await docs()) === before5, "nothing is saved while Dela AI is still writing");
      await draftWait("");
      ok(await until(async () => (await seen(p)).doc, 25000), "the document opens in the Library");
      // Both requests were let go together. The count is read four times over two seconds and must stay at one.
      const counts5 = [];
      for (let i = 0; i < 4; i++) { counts5.push((await docs()) - before5); await p.waitForTimeout(500); }
      const wrote = counts5[counts5.length - 1];
      ok(counts5.every((n) => n === 1), "exactly one document exists for it: no second one was written (" + counts5.join(", ") + ")");
      ok((await kept(p, "req")) === null, "and the kept request is cleared");
      await s.ctx.close(); s = null;
    });

    // ---------- 6. A phone: the pop-up sits above the bottom menu ----------
    await section(6, async () => {
      s = await open(browser, PHONE); const p = s.page;
      await newChat(p);
      await keep(p, "secs", [20]); await keep(p, "pops", null);
      await draftWait("hold");
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).card, 8000), "on a phone the card shows under the button");
      let st = await seen(p);
      ok(st.cardBox.x >= 0 && st.cardBox.right <= 390 && st.cardBox.w > 200, "and fits the screen: " + Math.round(st.cardBox.x) + " to " + Math.round(st.cardBox.right) + " of 390");
      await dela(p).locator("#dw-gen-card").scrollIntoViewIfNeeded();
      await p.screenshot({ path: path.join(SHOTS, "gen-wait-card-phone.png") });
      await dela(p).locator(".nl-bar button").filter({ hasText: "Projects" }).first().click();
      await until(async () => !(await seen(p)).msg, 8000);
      await draftWait("");
      ok(await until(async () => (await seen(p)).pops.length === 1, 20000), "the member opens \"Projects\" from the bottom menu: the pop-up appears when the SOP is ready");
      st = await seen(p); const pop = st.pops[0];
      ok(st.barBox && pop.box.bottom <= st.barBox.y, "it sits above the bottom menu, not on it: the pop-up ends at " + Math.round(pop.box.bottom) + ", the menu starts at " + Math.round(st.barBox.y));
      ok(pop.box.x >= 0 && pop.box.right <= 390, "and fits the screen: " + Math.round(pop.box.x) + " to " + Math.round(pop.box.right) + " of 390");
      await p.waitForTimeout(300);
      await axe(p, "a phone page with the \"ready\" pop-up", ".dela");
      await p.screenshot({ path: path.join(SHOTS, "gen-wait-pop-phone.png") });
      await dela(p).locator(".nl-bar button").filter({ hasText: "Home" }).first().click({ timeout: 5000 });
      await p.waitForTimeout(800);
      ok((await seen(p)).pops.length === 1, "the bottom menu can still be tapped with the pop-up showing");
      await dela(p).locator(".gen-pop-x").tap();
      ok(await until(async () => !(await seen(p)).pops.length, 5000), "a tap on the close button removes it");
      await s.ctx.close(); s = null;
    });

    // ---------- 7. Another chat opened meanwhile, and one kept request for each chat ----------
    // AI review of step 143 (tests 1, payments 1, tests 5)
    await section(7, async () => {
      s = await open(browser); const p = s.page;
      const sent = drafts(p);
      await newChat(p);
      await keep(p, "secs", [20]); await keep(p, "req", null); await keep(p, "pops", null);
      await draftWait("hold");
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).card && sent.length === 1, 8000), "chat A: the card shows and one request was sent");
      const A = sent[0].chat, idA = sent[0].id;
      let map = await kept(p, "req");
      ok(map && Object.keys(map).length === 1 && map[A] && map[A].req === idA, "the request is kept under chat A");
      // Chat B is started while Dela AI writes chat A's SOP
      await dela(p).locator("#chat-new").click();
      await p.waitForTimeout(400);
      let st = await seen(p);
      ok(!st.card && st.side && st.sideText === "Writing your SOP", "a new chat shows no card; the menu line still says \"Writing your SOP\"");
      await newChat(p, SECOND);
      st = await seen(p);
      ok(!st.card && st.cardCount === 0, "chat B, opened while chat A's SOP is written, shows no card");
      ok(st.aw === "Generate SOP now" && st.awOff && st.go === "Generate SOP now" && st.goOff, "its two buttons keep their name \"Generate SOP now\" and wait: " + JSON.stringify([st.aw, st.awOff, st.go, st.goOff]));
      ok(st.others.length === 1 && st.others[0].id === "dw-gen-other" && st.others[0].text === OTHER_LINE, "one line under the button says why: " + JSON.stringify(st.others));
      ok(st.side && (await asksBeforeLeaving(p)), "the menu line shows and the browser still asks before the tab is closed");
      await dela(p).locator("#dw-gen-other").scrollIntoViewIfNeeded();
      await axe(p, "another chat while Dela AI writes", ".dela");
      await p.screenshot({ path: path.join(SHOTS, "gen-wait-other-chat.png") });
      await inShadow(p, (r) => { r.querySelector("#aw-gen").click(); r.querySelector("#dw-build-go").click(); });
      await p.waitForTimeout(600);
      ok(sent.length === 1, "a click on the waiting button asks for nothing");
      // The menu line opens the chat that is being written, not the one that happens to be open
      await dela(p).locator(".nl-gen").click();
      ok(await until(async () => { const x = await seen(p); return x.card && x.cardId === "dw-gen-card" && x.aw === "Writing your SOP..." && !x.others.length; }, 10000), "a click on the menu line opens chat A, with its card and \"Writing your SOP...\"");
      await openChatAgain(p, true);
      st = await seen(p);
      ok(!st.card && st.others.length === 1 && st.awOff && st.aw === "Generate SOP now", "back in chat B: no card, the line and the waiting button");
      await dela(p).locator("#dw-msg").fill("half a sentence");
      await draftWait("");
      ok(await until(async () => (await seen(p)).pops.length === 1, 20000), "chat A's SOP is ready while chat B is open: the corner pop-up appears");
      st = await seen(p);
      ok(st.pops[0].head === "Your SOP is ready" && st.pops[0].go === "Open SOP" && st.msg && !st.doc, "\"Your SOP is ready\" with \"Open SOP\", and chat B stays open");
      ok(st.aw === "Generate SOP now" && !st.awOff && st.go === "Generate SOP now" && !st.goOff && !st.others.length && !st.side, "chat B's buttons work again and the line is gone");
      ok(st.typed === "half a sentence", "what the member was typing in chat B is still there: " + st.typed);
      ok((await kept(p, "req")) === null && (await fromChat(A)) === 1, "chat A's kept request is cleared, and chat A has one document");
      await dela(p).locator(".gen-pop-x").click();
      await dela(p).locator("#dw-msg").fill("");
      // A reload in the middle of chat B's writing, then a document in chat A, then chat B again
      await draftWait("hold");
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).card && sent.length === 2, 8000), "chat B: the card shows and a request was sent");
      const B = sent[1].chat, idB = sent[1].id;
      ok(B !== A && idB !== idA, "chat B has its own request");
      await p.reload();
      await dela(p).locator(".nl-side").waitFor({ state: "attached", timeout: 20000 });
      await p.waitForTimeout(700);
      await toChat(p);
      await draftWait("");
      ok(await until(async () => (await fromChat(B)) === 1, 20000), "the request cut off by the reload ends on the server: chat B's SOP is written");
      await openChatAgain(p, false);
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).doc, 25000), "meanwhile a document is written in chat A");
      ok(sent.length === 3 && sent[2].chat === A && sent[2].id !== idA && sent[2].id !== idB, "with a request of its own");
      map = await kept(p, "req");
      ok(map && Object.keys(map).length === 1 && map[B] && map[B].req === idB, "finishing chat A's document removes chat A's kept request only: chat B's is still kept");
      await toChat(p);
      await openChatAgain(p, true);
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => sent.length === 4, 8000) && sent[3].chat === B && sent[3].id === idB, "\"Generate SOP now\" in chat B again sends chat B's same request ID");
      ok(await until(async () => (await seen(p)).doc, 25000), "its document opens");
      ok((await fromChat(B)) === 1 && (await kept(p, "req")) === null, "chat B has exactly one document, and nothing is kept any more");
      // A kept request older than the hour, and one kept for another chat, are not used
      await toChat(p);
      await openChatAgain(p, true);
      const C = "00000000-0000-4000-8000-0000000000c1", D = "00000000-0000-4000-8000-0000000000d1", now = Date.now();
      await keep(p, "req", { [B]: { req: "kept-over-an-hour-ago", at: now - 3700000 }, [C]: { req: "kept-for-another-chat", at: now - 60000 }, [D]: { req: "another-chat-over-an-hour-ago", at: now - 7200000 } });
      await draftWait("hold");
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => sent.length === 5, 8000), "chat B: a request was sent");
      ok(sent[4].chat === B && ["kept-over-an-hour-ago", "kept-for-another-chat", "another-chat-over-an-hour-ago", idB].indexOf(sent[4].id) < 0 && /^[0-9a-f-]{36}$/.test(sent[4].id), "a request kept over an hour ago, or kept for another chat, is not sent again: a new request ID is used");
      map = await kept(p, "req");
      ok(map && map[B] && map[B].req === sent[4].id && map[C] && map[C].req === "kept-for-another-chat" && !map[D], "the new request is kept under chat B, the other chat's entry is untouched, and the entry older than the hour is dropped: " + Object.keys(map || {}).length + " kept");
      await draftWait("down");
      ok(await until(async () => { const x = await seen(p); return !x.card && !x.awOff; }, 30000), "this writing is made to fail");
      map = await kept(p, "req");
      ok(map && map[B] && map[B].req === sent[4].id && map[C], "after a failure the request stays kept, so the next click asks for the same document");
      await keep(p, "req", null);
      await draftWait("");
      await s.ctx.close(); s = null;
    });

    // ---------- 8. A member with two workspaces: nothing of one shows in the other ----------
    // AI review of step 143 (privacy 1)
    await section(8, async () => {
      await member(BOTH, "Bo Both", "attorney", "att_business");
      await member(BOTH, "Bo Both", "freelancer", "fl_free");
      const bo = (await sql(`select (select id from people where bd_member_id = ${BOTH}) id, dela_side_org((select id from people where bd_member_id = ${BOTH}), 'attorney') org`))[0];
      await sql(`select dela_doc_firm_save('${bo.id}', '${FIRM}'::jsonb)`);
      s = await open(browser, WIDE, { uid: BOTH }); const p = s.page;
      const side = (name) => dela(p).locator(".nl-seg button", { hasText: name });
      await newChat(p);
      await keep(p, "secs", [20]); await keep(p, "req", null); await keep(p, "pops", null);
      await draftWait("hold");
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).card, 8000), "a member with both workspaces starts an SOP in the Attorney workspace");
      await side("Freelancer").click();
      ok(await until(async () => (await side("Freelancer").getAttribute("aria-pressed")) === "true" && !(await seen(p)).msg, 10000), "and switches to the Freelancer workspace while Dela AI writes");
      await p.waitForTimeout(800);
      let st = await seen(p);
      ok(!st.side && !st.card, "the Freelancer workspace shows no \"Writing your SOP\" line: the writing belongs to the Attorney workspace");
      ok(await asksBeforeLeaving(p), "the browser still asks before the tab is closed");
      await draftWait("");
      ok(await until(async () => ((await kept(p, "pops")) || []).length === 1, 20000), "the SOP is ready while the member is in the Freelancer workspace");
      const k = (await kept(p, "pops"))[0];
      ok(k.who === bo.id && k.side === "attorney" && k.org === bo.org, "its pop-up is kept for the Attorney workspace, where it was started: " + k.side);
      await p.waitForTimeout(600);
      st = await seen(p);
      ok(!st.pops.length && !st.doc, "nothing of it shows in the Freelancer workspace");
      // Pop-ups kept for another person and for this member's Freelancer workspace
      const stranger = { ...k, key: "00000000-0000-4000-8000-0000000000b1", who: "00000000-0000-4000-8000-000000000000", title: "A stranger's SOP" }, mineFl = { ...k, key: "00000000-0000-4000-8000-0000000000b2", side: "freelancer", title: "Kept for the Freelancer workspace" };
      await keep(p, "pops", [k, stranger, mineFl]);
      await side("Attorney").click();
      ok(await until(async () => (await seen(p)).pops.length === 1, 10000), "back in the Attorney workspace the pop-up shows, without loading the page again");
      st = await seen(p);
      ok(st.pops[0].head === "Your SOP is ready" && st.pops[0].line === TITLE && st.pops.length === 1, "only this workspace's own: " + JSON.stringify(st.pops.map((x) => x.line)));
      await dela(p).locator(".gen-pop-go").click();
      ok(await until(async () => (await seen(p)).doc, 15000), "\"Open SOP\" opens the draft in the attorney's Library");
      st = await seen(p);
      ok(st.at === "Library" && !st.pops.length, "on the Library page of the Attorney workspace, and the pop-up is gone");
      const left = (await kept(p, "pops")) || [];
      ok(left.length === 2 && left.some((x) => x.key === stranger.key) && left.some((x) => x.key === mineFl.key), "the two pop-ups that belong elsewhere stay kept");
      await keep(p, "pops", null);
      await s.ctx.close(); s = null;
    });

    // ---------- 9. "Sign out" clears what this step keeps in the browser ----------
    // AI review of step 143 (security 1, privacy 2)
    await section(9, async () => {
      s = await open(browser); const p = s.page;
      const mine = { who: me.att, side: "attorney", key: "00000000-0000-4000-8000-0000000000e1", word: "SOP", title: "Closing the Smith matter", id: "00000000-0000-4000-8000-0000000000e2", org: me.org };
      await keep(p, "pops", [mine]);
      await keep(p, "req", { [mine.key]: { req: "a-kept-request", at: Date.now() } });
      await keep(p, "secs", [20, 30]);
      await p.evaluate(() => localStorage.setItem("not.dela.gen", "stays"));
      await loadAgain(p, "home");
      ok((await seen(p)).pops.length === 1 && (await seen(p)).pops[0].line === "Closing the Smith matter", "a kept \"ready\" pop-up shows, with the document's title");
      const keys = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("dela.gen.") === 0));
      ok((await keys()).length === 3, "the browser holds three entries of this step: " + (await keys()).join(", "));
      await dela(p).locator("button.avatar").click();
      await dela(p).getByRole("menuitem", { name: "Sign out" }).click();
      await p.waitForURL((u) => !u.pathname.includes("/page/DELA-App"), { timeout: 20000 });
      await p.waitForLoadState("domcontentloaded");
      ok((await keys()).length === 0, "after \"Sign out\" no entry starting with \"dela.gen.\" is left in the browser: " + JSON.stringify(await keys()));
      ok((await p.evaluate(() => localStorage.getItem("not.dela.gen"))) === "stays", "an entry that is not this step's is left alone");
      await s.ctx.close(); s = null;
      // Signing out while Dela AI writes raises no leave question (AI review of step 143 after fixes, tests 1)
      s = await open(browser); const q = s.page;
      await newChat(q);
      await keep(q, "secs", [20]); await keep(q, "req", null);
      await draftWait(5000);
      const sentOut = q.waitForRequest((r) => r.url().includes("/documents/draft") && r.method() === "POST", { timeout: 20000 });
      await dela(q).locator("#aw-gen").click();
      await sentOut;
      await q.waitForTimeout(800);
      let askedOut = 0;
      q.on("dialog", (d) => { if (d.type() === "beforeunload") askedOut++; });
      await dela(q).locator("button.avatar").click();
      await dela(q).getByRole("menuitem", { name: "Sign out" }).click();
      await q.waitForURL((u) => !u.pathname.includes("/page/DELA-App"), { timeout: 20000 });
      ok(askedOut === 0, "signing out while Dela AI writes raises no leave question: " + askedOut);
      await q.waitForTimeout(5500);
      await s.ctx.close(); s = null;
    });

    // ---------- 10. Two tabs of one browser keep each other's pop-ups ----------
    // AI review of step 143 (tests 7)
    await section(10, async () => {
      const ctx = await browser.newContext(WIDE);
      s = { ctx };
      const p1 = await openPage(ctx);
      await keep(p1, "secs", [20]); await keep(p1, "req", null); await keep(p1, "pops", null);
      const p2 = await openPage(ctx);
      const away = async (p, text) => {
        await p.bringToFront();
        await newChat(p, text);
        await draftWait("hold");
        await dela(p).locator("#aw-gen").click();
        await until(async () => (await seen(p)).card, 8000);
        await menu(p, "Projects").click();
        await until(async () => !(await seen(p)).msg, 8000);
        await draftWait("");
      };
      await away(p1, FIRST);
      ok(await until(async () => (await seen(p1)).pops.length === 1, 20000), "tab 1: \"Your SOP is ready\"");
      const k1 = (await kept(p1, "pops"))[0].key;
      await away(p2, SECOND);
      ok(await until(async () => (await seen(p2)).pops.length === 2, 20000), "tab 2 gets a pop-up of its own and shows tab 1's as well");
      let all = (await kept(p2, "pops")) || [];
      ok(all.length === 2 && all.some((x) => x.key === k1), "the browser keeps both: tab 2 did not write over tab 1's pop-up");
      const k2 = all.filter((x) => x.key !== k1)[0].key;
      ok(await until(async () => (await seen(p1)).pops.length === 2, 8000), "tab 1 shows both too");
      // The newest pop-up is the first one: tab 2 closes its own
      await p2.bringToFront();
      await dela(p2).locator("#gen-pop .gen-pop-x").click();
      ok(await until(async () => (await seen(p2)).pops.length === 1, 5000), "tab 2 closes its own pop-up");
      all = (await kept(p2, "pops")) || [];
      ok(all.length === 1 && all[0].key === k1, "closing it removes that one only: tab 1's pop-up is still kept");
      ok(await until(async () => (await seen(p1)).pops.length === 1, 8000), "and tab 1 shows one pop-up");
      await p1.bringToFront();
      await loadAgain(p1, "projects");
      ok((await seen(p1)).pops.length === 1 && ((await kept(p1, "pops")) || []).some((x) => x.key === k1) && k2 !== k1, "tab 1 loaded again still has its pop-up");
      await dela(p1).locator(".gen-pop-go").click();
      ok(await until(async () => (await seen(p1)).doc, 15000), "\"Open SOP\" in tab 1 opens the draft");
      ok(!((await kept(p1, "pops")) || []).length, "and nothing is kept any more");
      ok(await until(async () => !(await seen(p2)).pops.length, 8000), "tab 2 no longer shows it either");
      await ctx.close(); s = null;
    });

    // ---------- 11. Each way a writing can fail while the member is away, and a failure on the chat ----------
    // AI review of step 143 (tests 2). The request for the draft is held on its way (a Playwright route) until the
    // member is on "Projects"; the server itself then answers, except for the plan limit and the lost connection.
    await section(11, async () => {
      s = await open(browser); const p = s.page;
      const sent = drafts(p);
      await newChat(p);
      await keep(p, "secs", [20]); await keep(p, "req", null); await keep(p, "pops", null);
      const before = await docs();
      let way = null;
      await p.route((u) => u.pathname.endsWith("/documents/draft"), async (route) => {
        const w = way;
        if (!w) return route.continue();
        await w.gate;
        if (w.kind === "lost") return route.abort("connectionfailed");
        if (w.kind === "limit") return route.fulfill({ json: { ok: false, reason: "playbook_limit", count: 3, limit: 3 } });
        return route.continue();
      });
      // One failure: the click, the member on "Projects", what goes wrong, then the pop-up and "Open the chat"
      const fails = async (kind, wrong, put) => {
        let go; way = { kind, gate: new Promise((r) => { go = r; }) };
        await dela(p).locator("#aw-gen").click();
        ok(await until(async () => (await seen(p)).card, 8000), kind + ": the card shows");
        await menu(p, "Projects").click();
        await until(async () => !(await seen(p)).msg, 8000);
        if (wrong) await sql(wrong);
        go();
        ok(await until(async () => (await seen(p)).pops.length === 1, 20000), kind + ": a pop-up appears on \"Projects\"");
        if (put) await sql(put);
        way = null;
        const st = await seen(p), pop = st.pops[0];
        ok(pop.bad && pop.head === "Your SOP could not be written" && pop.go === "Open the chat" && !/undefined|\[object|\u2014/.test(pop.line), kind + ": \"Your SOP could not be written\" with \"Open the chat\"");
        ok(!st.side && !st.doc && !(await asksBeforeLeaving(p)), kind + ": the menu line is gone, nothing was opened and the browser asks nothing");
        await dela(p).locator(".gen-pop-go").click();
        ok(await until(async () => { const x = await seen(p); return x.msg && x.at === "Ask Dela AI" && !x.pops.length && !x.card && x.aw === "Generate SOP now" && !x.awOff && !x.goOff; }, 10000), kind + ": \"Open the chat\" opens the chat, with no card and a button that works");
        return pop.line;
      };
      let line = await fails("firm profile", `update firm_profiles set body = body - 'documents' where org_id = '${me.org}'; select 1`, `select dela_doc_firm_save('${me.att}', '${FIRM}'::jsonb)`);
      ok(line === "Dela AI needs your firm profile first. Open the chat and click the button again.", "firm profile needed: " + line);
      line = await fails("limit");
      ok(line === "Your plan's limit for saved documents is reached. Nothing was written.", "plan limit reached: " + line);
      line = await fails("documents off", "update feature_switches set state = 'off' where key = 'document_standard'; select 1", "update feature_switches set state = 'everyone' where key = 'document_standard'; select 1");
      ok(line === "The document standard is not open for your account yet. Nothing was saved.", "documents switched off: " + line);
      line = await fails("lost");
      ok(/ Nothing was opened\. Open the chat and click the button again: the same SOP is asked for, never a second one\.$/.test(line) && line.length > 110, "a lost connection: " + line);
      ok(sent.length === 4 && sent.every((x) => x.id === sent[0].id), "the four tries asked for the same document (one request ID)");
      ok((await docs()) === before && JSON.stringify(await kept(p, "secs")) === "[20]", "nothing was written, and the usual time did not change");
      // A failure while the member stays on the chat
      await draftWait("hold");
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).card, 8000), "on the chat: the card shows");
      await draftWait("down");
      ok(await until(async () => !(await seen(p)).card, 30000), "Dela AI fails while the member stays on the chat: the card is gone");
      let st = await seen(p);
      ok(st.msg && !st.pops.length && !st.side && !st.doc && !(await asksBeforeLeaving(p)), "no pop-up and no menu line: the member is still on the chat");
      ok(st.toast.length > 10 && !/undefined|\[object/.test(st.toast), "the page says what went wrong: " + st.toast);
      ok(st.aw === "Generate SOP now" && !st.awOff && st.go === "Generate SOP now" && !st.goOff, "both buttons read \"Generate SOP now\" and work again");
      await draftWait("");
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).doc, 25000), "one more click writes the SOP and opens it");
      await p.waitForTimeout(1500);
      ok(sent.length === 6 && sent[5].id === sent[0].id, "still the same request");
      ok((await docs()) === before + 1 && (await fromChat(sent[0].chat)) === 1, "after five failures and one click, exactly one document exists");
      ok((await kept(p, "req")) === null, "and the kept request is cleared");
      await s.ctx.close(); s = null;
    });

    // ---------- 12. The owner of an agency that hires: the chat page is "ask" ----------
    // AI review of step 143 (tests 4)
    await section(12, async () => {
      await member(OWN, "Olga Owner", "freelancer", "fl_business");
      // (an earlier run of this test on the same database left the agency as a firm: see the end of this file)
      await sql(`update organizations set kind = 'agency' where kind = 'firm' and owner_person_id = (select id from people where bd_member_id = ${OWN}) and not exists (select 1 from organizations o where o.kind = 'agency' and o.owner_person_id = (select id from people where bd_member_id = ${OWN})); select 1`);
      await sql(`select dela_agency_ensure((select id from people where bd_member_id = ${OWN}))`);
      const saved = (await sql(`select dela_doc_firm_save_side((select id from people where bd_member_id = ${OWN}), 'freelancer', '${FIRM}'::jsonb) r`))[0].r;
      ok(saved && saved.ok, "setup: an agency owner (Freelancer Business) whose agency hires, with its firm profile saved");
      s = await open(browser, WIDE, { uid: OWN }); const p = s.page;
      await newChat(p);
      await keep(p, "secs", [20]); await keep(p, "req", null); await keep(p, "pops", null);
      let st = await seen(p);
      ok(st.at === "Ask Dela AI" && st.aw === "Generate SOP now", "an agency owner has \"Ask Dela AI\" with \"Generate SOP now\"");
      await draftWait("hold");
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).card, 8000), "the card shows for an agency owner");
      st = await seen(p);
      ok(st.side && st.sideText === "Writing your SOP", "and the menu line");
      await menu(p, "Work").click();
      ok(await until(async () => { const x = await seen(p); return !x.msg && x.side; }, 8000), "on \"Work\" the menu line still shows");
      await dela(p).locator(".nl-gen").click();
      ok(await until(async () => { const x = await seen(p); return x.msg && x.card && x.cardId === "dw-gen-card" && x.at === "Ask Dela AI"; }, 10000), "a click on the menu line opens the agency's chat page, with the card");
      await draftWait("");
      ok(await until(async () => (await seen(p)).doc, 25000), "the owner stayed on the chat: the SOP opens by itself");
      st = await seen(p);
      ok(st.at === "Library" && !st.pops.length && !st.side, "in the agency's Library, with no pop-up");
      // A failure while the owner is on another page: "Open the chat" opens the agency's chat page
      await toChat(p);
      await dela(p).locator("#chat-new").click();
      await p.waitForTimeout(400);
      await newChat(p, SECOND);
      await draftWait("hold");
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).card, 8000), "a second chat: the card shows");
      await menu(p, "Work").click();
      await until(async () => !(await seen(p)).msg, 8000);
      await draftWait("down");
      ok(await until(async () => (await seen(p)).pops.length === 1, 30000), "Dela AI fails while the owner is on \"Work\": a pop-up appears");
      ok((await seen(p)).pops[0].head === "Your SOP could not be written" && (await seen(p)).pops[0].go === "Open the chat", "\"Your SOP could not be written\" with \"Open the chat\"");
      await dela(p).locator(".gen-pop-go").click();
      ok(await until(async () => { const x = await seen(p); return x.msg && x.at === "Ask Dela AI" && !x.pops.length && x.aw === "Generate SOP now" && !x.awOff; }, 10000), "\"Open the chat\" opens the agency's chat page, where the button works");
      ok(await until(async () => (await seen(p)).typed === "" && (await inShadow(p, (r) => r.querySelectorAll(".dw-turn").length)) >= 2, 10000), "with the second chat's conversation on it");
      await draftWait("");
      await s.ctx.close(); s = null;
    });

    // ---------- 14. A browser that has measured no writing yet: the first countdown ----------
    // Fix (Stacey's agent report of 2026-12-22): the first guess was 60 seconds and the real waits were 75 to 85, so
    // the card read "Taking a little longer than usual" for about 20 seconds. The first guess is 90 seconds.
    await section(14, async () => {
      s = await open(browser, WIDE, { clock: true });
      const p = s.page;
      await newChat(p);
      await keep(p, "secs", null); await keep(p, "req", null); await keep(p, "pops", null);
      await draftWait("hold");
      await p.clock.pauseAt((await p.evaluate(() => Date.now())) + 200);
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => (await seen(p)).card, 8000), "with no writing measured in this browser, the card shows after the click");
      let st = await seen(p);
      // Step 143 fix 1 (AI review 144, payments 2): the first wait is the server's number, sent with the member's own
      // data: the setting (90 seconds) until three background writings are measured, then their middle value.
      const first14 = Number((await sql("select dela_draft_job_estimate() n"))[0].n), measured14 = Number((await sql("select count(*)::int n from doc_draft_jobs where status = 'ready' and finished_at is not null"))[0].n);
      ok(first14 >= 5 && (measured14 >= 3 || first14 === 90), "the server's first wait is the setting, 90 seconds, until three writings are measured (" + measured14 + " measured, " + first14 + " seconds)");
      const reads14 = (left) => left > 90 ? "About " + Math.ceil(left / 60) + " minutes left" : left > 5 ? "About " + (Math.ceil(left / 5) * 5) + " seconds left" : "A few seconds left";
      ok(st.left === reads14(first14), "the first countdown reads \"" + reads14(first14) + "\": " + st.left);
      if (first14 !== 90) { await draftWait(""); ok(await until(async () => (await seen(p)).doc, 20000), "the SOP opens when Dela AI answers"); await s.ctx.close(); s = null; return; }
      await p.clock.runFor(80000);
      st = await seen(p);
      ok(st.left === "About 10 seconds left", "80 seconds in, where the real waits ended, the card still counts down: " + st.left);
      await p.clock.runFor(12000);
      ok((await seen(p)).left === "Taking a little longer than usual. Dela AI is still working.", "92 seconds in, past the first guess: \"Taking a little longer than usual. Dela AI is still working.\"");
      await draftWait("");
      ok(await until(async () => (await seen(p)).doc, 20000), "the SOP opens when Dela AI answers");
      await s.ctx.close(); s = null;
    });

    // ---------- 15. Step 143 fix 1: the first wait follows the setting, and a second SOP from one chat keeps both pop-ups ----------
    await section(15, async () => {
      const EST = "documents.draft_job.estimate_seconds";
      const wasEst = (await sql(`select value from settings where key = '${EST}'`))[0].value;
      const measured = Number((await sql("select count(*)::int n from doc_draft_jobs where status = 'ready' and finished_at is not null"))[0].n);
      await sql(`update settings set value = '150'::jsonb where key = '${EST}'; select 1`);
      try {
        s = await open(browser); const p = s.page;
        await newChat(p);
        await keep(p, "secs", null); await keep(p, "req", null); await keep(p, "pops", null);
        const had = await docs();
        await draftWait("hold");
        await dela(p).locator("#aw-gen").click();
        ok(await until(async () => (await seen(p)).card, 8000), "the card shows after the click");
        let st = await seen(p);
        // With three or more writings measured in this database the server's number is their middle value, not the setting
        ok(measured >= 3 || st.left === "About 3 minutes left", "the setting was changed to 150 seconds, and the first countdown follows it with no change to the code: " + st.left);
        await menu(p, "Projects").click();
        await until(async () => !(await seen(p)).msg, 8000);
        await draftWait("");
        ok(await until(async () => (await seen(p)).pops.length === 1, 20000), "the first SOP is ready while the member is on \"Projects\": one pop-up");
        const first = ((await kept(p, "pops")) || [])[0];
        // The same chat again, and a second SOP from it, while the first pop-up is still unopened
        await toChat(p);
        await openChatAgain(p);
        st = await seen(p);
        ok(st.pops.length === 1 && st.aw === "Generate SOP now" && !st.awOff, "back on the chat the first pop-up is still there, and the button can be clicked again");
        await draftWait("hold");
        await dela(p).locator("#aw-gen").click();
        ok(await until(async () => (await seen(p)).card, 8000), "the second writing starts");
        await menu(p, "Projects").click();
        await until(async () => !(await seen(p)).msg, 8000);
        await draftWait("");
        ok(await until(async () => (await seen(p)).pops.length === 2, 20000), "the second SOP is ready: now two pop-ups, the first one was not replaced (" + (await seen(p)).pops.length + ")");
        st = await seen(p);
        ok(st.pops.every((x) => !x.bad && x.head === "Your SOP is ready" && x.go === "Open SOP"), "both read \"Your SOP is ready\" with \"Open SOP\"");
        const both = (await kept(p, "pops")) || [];
        ok(both.length === 2 && first && both[1].id === first.id && both[0].id !== first.id && both[0].key !== both[1].key, "both are kept in this browser, the newest first, each for its own document");
        ok((await docs()) === had + 2, "two documents were written, one for each click");
        await p.reload();
        await dela(p).locator(".nl-side").waitFor({ state: "attached", timeout: 20000 });
        ok(await until(async () => (await seen(p)).pops.length === 2, 8000), "after the page is loaded again both pop-ups are back");
        await dela(p).locator(".gen-pop-go").first().click();
        ok(await until(async () => (await seen(p)).doc, 15000), "\"Open SOP\" on the upper one opens the newest SOP");
        ok(await until(async () => (await seen(p)).pops.length === 1, 5000) && ((await kept(p, "pops")) || []).length === 1 && (await kept(p, "pops"))[0].id === first.id, "and the first SOP's pop-up is still waiting");
        await dela(p).locator(".gen-pop-x").first().click();
        ok(await until(async () => !(await seen(p)).pops.length, 5000) && !((await kept(p, "pops")) || []).length, "closing it leaves none");
        await s.ctx.close(); s = null;
      } finally {
        await sql(`update settings set value = '${JSON.stringify(wasEst)}'::jsonb where key = '${EST}'; select 1`);
      }
    });

    // ---------- 13. Switch off: the page from before ----------
    await section(13, async () => {
      await sql("update feature_switches set state = 'off' where key = 'gen_progress'; select 1");
      s = await open(browser); const p = s.page;
      await newChat(p);
      await keep(p, "req", null);
      // A pop-up kept from the time the switch was on is not shown
      await keep(p, "pops", keptPops || [{ who: me.att, side: "attorney", key: "00000000-0000-4000-8000-0000000000f1", word: "SOP", title: TITLE, id: "00000000-0000-4000-8000-0000000000f2", org: me.org }]);
      const secsOff = JSON.stringify(await kept(p, "secs"));
      await draftWait(4000);
      await dela(p).locator("#aw-gen").click();
      await p.waitForTimeout(1500);
      let st = await seen(p);
      ok(!st.card && st.cardCount === 0 && st.sideAny === 0 && !st.pops.length && !st.others.length, "switch off: no card, no menu line and no pop-up");
      ok(st.aw === "Writing your SOP..." && st.awOff, "switch off: the button reads \"Writing your SOP...\" as before");
      ok(!(await asksBeforeLeaving(p)), "switch off: the browser asks nothing when the tab is closed");
      ok((await kept(p, "req")) === null, "switch off: no request is kept in the browser");
      await menu(p, "Projects").click();
      ok(await until(async () => (await seen(p)).doc, 15000), "switch off: the document opens in the Library when it is ready, as before, wherever the member is");
      st = await seen(p);
      ok(!st.pops.length && JSON.stringify(await kept(p, "secs")) === secsOff, "switch off: no pop-up, and no time is remembered");
      await s.ctx.close(); s = null;
    });
  } finally {
    await draftWait("").catch(() => null);
    if (s) await s.ctx.close().catch(() => null);
    for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    // The firm profile and the switch that section 11 takes away for a moment are back, whatever happened
    await sql(`select dela_doc_firm_save((select id from people where bd_member_id = ${ATT}), '${FIRM}'::jsonb)`).catch(() => null);
    // The agency made for section 12 must not stay an agency: other suites count the agencies they made
    await sql(`update organizations set kind = 'firm' where kind = 'agency' and owner_person_id = (select id from people where bd_member_id = ${OWN}); select 1`).catch(() => null);
    await browser.close();
  }
  console.log(passed + " checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
