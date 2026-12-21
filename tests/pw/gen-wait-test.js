// Browser test of step 143 release 1: the wait while Dela AI writes a document from a chat (switch gen_progress).
// After "Generate SOP now" a card under the button says what Dela AI is doing, with a bar and a countdown that change
// each second without a redraw; the left menu shows a line "Writing your SOP"; the browser asks before the tab is
// closed; a member who stays on the chat gets the document opened in the Library, and a member who went to another
// page gets a pop-up in the bottom left corner ("Your SOP is ready", "Open SOP"), or one that says why it could not be
// written. The "ready" pop-up is kept in this browser for this member, so a reload does not lose it. The estimate is
// this browser's own earlier times, and a click after a reload asks for the same document.
// With the switch off the page is the one from before.
// The stand-in AI answers at once, so POST /test/draftwait (tests/pw/server.ts) makes the draft slow or makes it fail.
// Real widgets, api and database. Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/gen-wait-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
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
const ATT = 5843;
const TITLE = "Closing a matter"; // the title the stand-in AI gives the chat's playbook
// Two device pixels for each pixel, so the pictures can be used in the help articles
const WIDE = { viewport: { width: 1500, height: 950 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

async function open(browser, look) {
  const ctx = await browser.newContext(look || WIDE);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept().catch(() => null));
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  // The member reaches the chat from the menu, as on the site: "Ask Dela AI" in the left menu, or in the bottom menu of a phone
  await page.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=home`);
  await page.locator(".dela-host").locator(".nl-side").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForTimeout(700);
  await toChat(page);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
async function toChat(page) {
  const phone = page.viewportSize().width < 900;
  await dela(page).locator(phone ? ".nl-bar button" : ".nl-side .nl-item").filter({ hasText: "Ask Dela AI" }).first().click();
  await dela(page).locator("#dw-msg").waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
}
// The whole page loaded again, on another page of Dela AI
async function loadAgain(page, tab) {
  await page.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=${tab}`);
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
  return { card: vis(card), cardId: card ? card.id : "", cardCount: r.querySelectorAll("[data-gen=card]").length, head: card ? txt(card.querySelector(".gen-top b")) : "", stage: card ? txt(card.querySelector("[data-gen=stage]")) : "",
    stageRole: card ? card.querySelector("[data-gen=stage]").getAttribute("role") : "", left: card ? txt(card.querySelector("[data-gen=left]")) : "", keep: card ? txt(card.querySelector(".gen-keep")) : "",
    bar: bar ? bar.getBoundingClientRect().width : 0, track: bar ? bar.parentNode.getBoundingClientRect().width : 0, same: !!(card && card.__seenByTest), cardBox: box(card),
    side: !!side, sideText: side ? txt(side.querySelector(".g-top")) : "", sideSub: side ? txt(side.querySelector(".g-sub")) : "", sideSaid: side ? side.getAttribute("aria-label") : "", sideBox: box(side), sideAny: r.querySelectorAll(".nl-gen").length,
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
async function newChat(page) {
  await dela(page).locator("#dw-msg").fill("Please write down how we close a matter.");
  await dela(page).getByRole("button", { name: "Send" }).first().click();
  await dela(page).locator("#aw-gen").waitFor({ timeout: 20000 });
  await dela(page).locator("#dw-build-go").waitFor({ timeout: 20000 });
  await page.waitForTimeout(300);
}

(async () => {
  // PW_CHROMIUM names another Chromium for a machine whose Playwright has none of its own; GitHub does not set it
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const keys = "('playbook_library', 'ai_generation', 'document_standard', 'document_editor_v2', 'editor_workspace', 'document_images', 'swimlane_editor', 'client_details_allowed', 'sop_one_document', 'sop_two_types', 'dela_conversation', 'new_layout', 'dela_workspace_v2', 'ai_helpers', 'file_uploads', 'ask_dela_workspace', 'gen_progress')";
  const was = await sql("select key, state from feature_switches where key in " + keys);
  let s;
  try {
    ok(was.some((w) => w.key === "gen_progress"), "the switch gen_progress exists (" + (was.filter((w) => w.key === "gen_progress")[0] || {}).state + " before this test)");
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Wanda Wait', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const me = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${me.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    const docs = async () => Number((await sql(`select count(*)::int n from playbooks where org_id = '${me.org}' and title = '${TITLE}'`))[0].n);
    const policies = async () => Number((await sql(`select count(*)::int n from playbooks where org_id = '${me.org}' and title = '${TITLE}' and doc_type = 'policy'`))[0].n);

    // ---------- 1. The member stays on the chat: the card, the menu line, the leave question, then the Library ----------
    // This browser's usual time is 8 seconds and Dela AI takes 23, so every line of the countdown is seen
    s = await open(browser);
    let p = s.page;
    await newChat(p);
    await keep(p, "secs", [8]); await keep(p, "req", null); await keep(p, "pops", null);
    let st = await seen(p);
    ok(!st.card && !st.side && st.sideAny === 1 && st.aw === "Generate SOP now" && st.go === "Generate SOP now", "before the click: no card, the menu line is hidden, both buttons read \"Generate SOP now\"");
    ok(!(await asksBeforeLeaving(p)), "before the click the browser has nothing to ask when the tab is closed");
    const had = await docs();
    await draftWait(23000);
    const t0 = Date.now();
    await dela(p).locator("#aw-gen").click();
    ok(await until(async () => (await seen(p)).card, 8000), "after \"Generate SOP now\" a card shows under the button");
    st = await seen(p);
    await mark(p);
    ok(st.cardId === "dw-gen-card" && st.cardCount === 1 && st.head === "Dela AI is writing your SOP", "the card is under the newest answer, once, and reads \"Dela AI is writing your SOP\": " + st.head);
    ok(st.aw === "Writing your SOP..." && st.awOff && st.go === "Writing your SOP..." && st.goOff, "both buttons read \"Writing your SOP...\" and cannot be clicked twice");
    ok(st.stage === "Reading your conversation" && st.stageRole === "status", "the stage line starts with \"Reading your conversation\" and is read out when it changes: " + st.stage);
    ok(/^About (5|10) seconds left$/.test(st.left), "the countdown comes from this browser's usual time (8 seconds): " + st.left);
    ok(st.keep === "Keep this browser tab open. You can open other pages in Dela AI or work in other tabs: Dela AI tells you here when your SOP is ready.", "the card says to keep the tab open and that other pages can be used: " + st.keep);
    ok(st.side && st.sideText === "Writing your SOP" && /^\d:\d\d so far$/.test(st.sideSub), "the left menu shows \"Writing your SOP\" with the time so far: " + st.sideText + " / " + st.sideSub);
    ok(/^Writing your SOP: .+\. Open the chat$/.test(st.sideSaid || ""), "the menu line is named for a screen reader: " + st.sideSaid);
    ok(await asksBeforeLeaving(p), "while Dela AI writes, closing or reloading the tab raises the browser's question");
    const bar1 = st.bar, sub1 = st.sideSub;
    await dela(p).locator("#dw-gen-card").scrollIntoViewIfNeeded();
    await axe(p, "the chat with the writing card and the menu line", ".dela");
    await p.screenshot({ path: path.join(SHOTS, "gen-wait-card.png") });
    await dela(p).locator("#dw-gen-card").screenshot({ path: path.join(SHOTS, "gen-wait-card-only.png") });
    await dela(p).locator(".nl-side").screenshot({ path: path.join(SHOTS, "gen-wait-menu-line.png") });
    ok(await until(async () => (await seen(p)).stage === "Writing the steps", 6000), "the stage line changes to \"Writing the steps\"");
    st = await seen(p);
    ok(st.bar > bar1 && st.bar < st.track, "the bar grows: " + Math.round(bar1) + " then " + Math.round(st.bar) + " of " + Math.round(st.track) + " pixels");
    ok(st.sideSub !== sub1, "the time in the menu line counts up: " + sub1 + " then " + st.sideSub);
    ok(await until(async () => (await seen(p)).stage === "Checking the draft against the document standard", 8000), "then to \"Checking the draft against the document standard\"");
    ok(await until(async () => /^(A few seconds left|Taking a little longer)/.test((await seen(p)).left), 6000), "near the usual time the countdown reads \"A few seconds left\"");
    ok(await until(async () => (await seen(p)).left === "Taking a little longer than usual. Dela AI is still working.", 8000), "past the usual time: \"Taking a little longer than usual. Dela AI is still working.\"");
    st = await seen(p);
    ok(st.same && st.cardCount === 1, "the countdown changed in place: the card is the same one, the page was not drawn again");
    ok(st.bar <= st.track * 0.97, "the bar never reads as finished while Dela AI still writes: " + Math.round(st.bar) + " of " + Math.round(st.track));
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
    ok(await until(async () => (await seen(p)).left === "This is taking much longer than usual. Dela AI is still working.", 12000), "past 2.5 times the usual time: \"This is taking much longer than usual. Dela AI is still working.\" (" + Math.round((Date.now() - t0) / 1000) + " seconds in)");
    ok(await until(async () => (await seen(p)).doc, 15000), "the member stayed on the chat: the document opens in the Library, as before");
    const took = Math.round((Date.now() - t0) / 1000);
    st = await seen(p);
    ok(!st.pops.length && !st.card && !st.side && st.at === "Library", "by itself, on the Library page, with no pop-up, no card and no menu line left");
    ok(!(await asksBeforeLeaving(p)), "once the writing ended the browser asks nothing when the tab is closed");
    const secs = await kept(p, "secs");
    ok(Array.isArray(secs) && secs.length === 2 && secs[0] === 8 && Math.abs(secs[1] - took) <= 3, "this browser remembers how long it took (" + took + " seconds): " + JSON.stringify(secs));
    ok((await kept(p, "req")) === null, "the kept request is cleared once the document is written");
    ok(!((await kept(p, "pops")) || []).length, "no pop-up is kept for a document that was opened at once");
    ok((await docs()) === had + 1, "one document was written");
    await s.ctx.close(); s = null;

    // ---------- 2. The member goes to another page: nothing opens over them, a pop-up in the bottom left corner ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    // The middle one of the last five times is the estimate: 40 here, whatever the order
    await keep(p, "secs", [200, 5, 40, 7, 90]);
    await draftWait(6000);
    await dela(p).locator("#dw-build-go").click();
    ok(await until(async () => (await seen(p)).card, 8000), "the button in \"Your playbook so far\" starts the same wait");
    st = await seen(p);
    ok(st.cardCount === 1 && st.left === "About 40 seconds left", "one card, and the estimate is the middle one of the last five times (40 seconds): " + st.left);
    await menu(p, "Projects").click();
    ok(await until(async () => { const x = await seen(p); return !x.msg && x.side; }, 8000), "on \"Projects\" the menu line still shows \"Writing your SOP\"");
    ok(await asksBeforeLeaving(p), "and the browser still asks before the tab is closed");
    await dela(p).locator(".nl-gen").click();
    ok(await until(async () => { const x = await seen(p); return x.msg && x.card && x.cardId === "dw-gen-card" && x.at === "Ask Dela AI"; }, 8000), "a click on the menu line opens the attorney's chat page (\"Ask Dela AI\" is the marked item of the menu), with the card");
    await menu(p, "Projects").click();
    await until(async () => !(await seen(p)).msg, 8000);
    ok(await until(async () => (await seen(p)).pops.length === 1, 15000), "when the SOP is ready a pop-up appears");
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
    const keptPops = await kept(p, "pops");
    ok(Array.isArray(keptPops) && keptPops.length === 1 && keptPops[0].who === me.att && keptPops[0].side === "attorney" && keptPops[0].title === TITLE && typeof keptPops[0].id === "string" && keptPops[0].org === me.org,
      "the pop-up is kept in this browser for this member and side, with only what opens the document: " + JSON.stringify(Object.keys((keptPops || [{}])[0] || {})));
    await loadAgain(p, "projects");
    st = await seen(p);
    ok(st.pops.length === 1 && st.pops[0].head === "Your SOP is ready" && st.pops[0].line === TITLE && st.pops[0].go === "Open SOP" && !st.msg && !st.doc, "after the whole page is loaded again on \"Projects\" the pop-up is still there");
    await keep(p, "pops", [{ ...keptPops[0], who: "00000000-0000-4000-8000-000000000000" }]);
    await loadAgain(p, "projects");
    ok(!(await seen(p)).pops.length, "a pop-up kept for another person is not shown");
    await keep(p, "pops", [{ ...keptPops[0], side: "freelancer" }]);
    await loadAgain(p, "projects");
    ok(!(await seen(p)).pops.length, "a pop-up kept for the member's other side is not shown");
    await keep(p, "pops", keptPops);
    await loadAgain(p, "home");
    ok((await seen(p)).pops.length === 1, "the member's own pop-up shows again");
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
    ok(!((await kept(p, "pops")) || []).length, "and the browser keeps no entry for it");
    ok((await docs()) === had + 2, "one more document was written, not two");
    await s.ctx.close(); s = null;

    // ---------- 3. The close button, and a policy ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "secs", [20]);
    const hadPolicies = await policies();
    await dela(p).locator("#dw-build-type-b").click();
    ok(await until(async () => (await seen(p)).go === "Generate policy now", 5000), "after \"Write a policy instead\" the button reads \"Generate policy now\"");
    await draftWait(7000);
    await dela(p).locator("#dw-build-go").click();
    ok(await until(async () => (await seen(p)).card, 8000), "the card shows for a policy");
    st = await seen(p);
    ok(st.head === "Dela AI is writing your policy" && st.go === "Writing your policy..." && /when your policy is ready\.$/.test(st.keep) && st.sideText === "Writing your policy", "with a policy the words say \"policy\": " + JSON.stringify([st.head, st.go, st.sideText]));
    ok(await until(async () => (await seen(p)).stage === "Writing the policy", 6000), "and the stage line reads \"Writing the policy\"");
    await menu(p, "Library").click();
    ok(await until(async () => (await seen(p)).pops.length === 1, 15000), "the member went to the Library's list: the pop-up appears there too");
    pop = (await seen(p)).pops[0];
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

    // ---------- 4. The writing fails while the member is away ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "secs", [20]);
    const before4 = await docs();
    await draftWait("down:5000");
    await dela(p).locator("#aw-gen").click();
    ok(await until(async () => (await seen(p)).card, 8000), "the card shows");
    await menu(p, "Projects").click();
    ok(await until(async () => (await seen(p)).pops.length === 1, 30000), "Dela AI fails while the member is on \"Projects\": a pop-up appears");
    pop = (await seen(p)).pops[0];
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
    await s.ctx.close(); s = null;

    // ---------- 5. A reload in the middle: the next click asks for the same document ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "secs", [20]); await keep(p, "req", null);
    const before5 = await docs();
    await draftWait(5000);
    const firstReq = p.waitForRequest((q) => q.url().includes("/documents/draft") && q.method() === "POST", { timeout: 20000 });
    await dela(p).locator("#aw-gen").click();
    const id1 = JSON.parse((await firstReq).postData() || "{}").request_id;
    const keptReq = await kept(p, "req");
    ok(id1 && keptReq && keptReq.req === id1 && typeof keptReq.chat === "string", "the request is kept in this browser for this chat while Dela AI writes");
    await p.waitForTimeout(800);
    let asked = 0;
    p.on("dialog", (d) => { if (d.type() === "beforeunload") asked++; });
    await p.reload();
    await dela(p).locator(".nl-side").waitFor({ state: "attached", timeout: 20000 });
    await p.waitForTimeout(700);
    await toChat(p);
    ok(asked === 1, "the reload raised the browser's leave question once");
    st = await seen(p);
    ok(!st.card && !st.side && !(await asksBeforeLeaving(p)), "after the reload the page shows no wait");
    // The chat is opened again from "Chats & pages"
    await dela(p).locator("#dw-pages").click();
    await dela(p).locator("#dw-pages-list button", { hasText: /close a matter|Closing a matter/i }).first().click();
    await dela(p).locator("#aw-gen").waitFor({ timeout: 15000 });
    await p.waitForTimeout(400);
    const secondReq = p.waitForRequest((q) => q.url().includes("/documents/draft") && q.method() === "POST", { timeout: 20000 });
    await dela(p).locator("#aw-gen").click();
    const id2 = JSON.parse((await secondReq).postData() || "{}").request_id;
    ok(id2 === id1, "the click after the reload asks for the same document (the same request)");
    ok(await until(async () => (await seen(p)).doc, 25000), "the document opens in the Library");
    await p.waitForTimeout(6000); // the first request, cut off by the reload, has ended on the server by now
    const wrote = (await docs()) - before5;
    ok(wrote === 1, "exactly one document exists for it: no second one was written (" + wrote + ")");
    ok((await kept(p, "req")) === null, "and the kept request is cleared");
    await s.ctx.close(); s = null;

    // ---------- 6. A phone: the pop-up sits above the bottom menu ----------
    s = await open(browser, PHONE); p = s.page;
    await newChat(p);
    await keep(p, "secs", [20]);
    await draftWait(6000);
    await dela(p).locator("#aw-gen").click();
    ok(await until(async () => (await seen(p)).card, 8000), "on a phone the card shows under the button");
    st = await seen(p);
    ok(st.cardBox.x >= 0 && st.cardBox.right <= 390 && st.cardBox.w > 200, "and fits the screen: " + Math.round(st.cardBox.x) + " to " + Math.round(st.cardBox.right) + " of 390");
    await dela(p).locator("#dw-gen-card").scrollIntoViewIfNeeded();
    await p.screenshot({ path: path.join(SHOTS, "gen-wait-card-phone.png") });
    await dela(p).locator(".nl-bar button").filter({ hasText: "Projects" }).first().click();
    ok(await until(async () => (await seen(p)).pops.length === 1, 20000), "the member opens \"Projects\" from the bottom menu: the pop-up appears when the SOP is ready");
    st = await seen(p); pop = st.pops[0];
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

    // ---------- 7. Switch off: the page from before ----------
    await sql("update feature_switches set state = 'off' where key = 'gen_progress'; select 1");
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "req", null);
    // A pop-up kept from the time the switch was on is not shown
    await keep(p, "pops", keptPops);
    const secsOff = JSON.stringify(await kept(p, "secs"));
    await draftWait(4000);
    await dela(p).locator("#aw-gen").click();
    await p.waitForTimeout(1500);
    st = await seen(p);
    ok(!st.card && st.cardCount === 0 && st.sideAny === 0 && !st.pops.length, "switch off: no card, no menu line and no pop-up");
    ok(st.aw === "Writing your SOP..." && st.awOff, "switch off: the button reads \"Writing your SOP...\" as before");
    ok(!(await asksBeforeLeaving(p)), "switch off: the browser asks nothing when the tab is closed");
    ok((await kept(p, "req")) === null, "switch off: no request is kept in the browser");
    await menu(p, "Projects").click();
    ok(await until(async () => (await seen(p)).doc, 15000), "switch off: the document opens in the Library when it is ready, as before, wherever the member is");
    st = await seen(p);
    ok(!st.pops.length && JSON.stringify(await kept(p, "secs")) === secsOff, "switch off: no pop-up, and no time is remembered");
    await s.ctx.close(); s = null;
  } finally {
    await draftWait("").catch(() => null);
    if (s) await s.ctx.close().catch(() => null);
    for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    await browser.close();
  }
  console.log(passed + " checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
