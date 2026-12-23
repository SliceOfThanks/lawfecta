// Browser test of step 143 release 2: Dela AI writes a document in the background (switches gen_progress and
// gen_background). After "Generate SOP now" the server answers at once with a job and the page asks every few seconds
// how it stands. The card then says the member may leave or close Lawfecta, and the browser no longer asks before the
// tab is closed. A member who stays on the chat gets the document opened by itself; a member on another page gets the
// pop-up in the bottom left corner ("Your SOP is ready", "Open SOP"), which opens the document and marks the job seen.
// A page loaded again in the middle shows the running writing again (the card and the menu line) and writes no second
// document. A job seen in another tab loses its pop-up here. A writing that fails, or does not finish in time, gives
// the "could not be written" pop-up with the reason. With gen_background off, in the browser or only on the server
// ("background_off"), the page behaves as in release 1.
// What the AI review found for release 1 holds for a background writing too: the card shows only in the chat it is
// written from and another chat gets one waiting line, also for a writing taken over after a reload; one request is
// kept for each chat; a member with two workspaces sees nothing of one in the other, and nothing of it is marked
// seen there; "Sign out" clears what is kept and the page stops asking the server. A writing answered at once while
// the member had already left the chat keeps its pop-up, which only this browser has.
// Step 143 fix 1 (AI reviews 144 and 135), sections 14 to 17: reads that keep failing ("We lost touch with Dela AI")
// and a sign in that ended; gen_background turned off while Dela AI writes; a plan at its limit for saved documents;
// a writing that did not finish in time and is clicked again.
// The stand-in AI answers at once, so POST /test/draftwait (tests/pw/server.ts) makes the draft slow or makes it fail.
// Real widgets, api and database. Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/gen-bg-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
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
// ATT: an attorney. BOTH: a member with an Attorney and a Freelancer workspace.
const ATT = 5847, BOTH = 5848, LIM = 5849; // LIM: a member whose plan is at its limit for saved documents (step 143 fix 1)
const FIRM = '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}';
const OTHER_LINE = "Dela AI is writing a document from another chat. You can generate this one when it is done.";
const TITLE = "Closing a matter"; // the title the stand-in AI gives the chat's playbook
const WIDE = { viewport: { width: 1500, height: 950 }, deviceScaleFactor: 2 };
const LEAVE = (word) => "You can leave this page or close Lawfecta. Dela AI tells you when your " + word + " is ready: in the bottom left corner of the page, in Notifications, and by email if you have left.";
const KEEP = "Keep this browser tab open. You can open other pages in Dela AI or work in other tabs: Dela AI tells you here when your SOP is ready.";

// Every request the page sends to the api is noted: "POST /documents/draft/start"
async function pageIn(ctx, tab, uid) {
  const page = await ctx.newPage();
  page.log = [];
  page.on("request", (q) => { const u = new URL(q.url()); if (u.pathname.startsWith("/api/")) page.log.push(q.method() + " " + u.pathname.slice(4)); });
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.leaveAsked = 0;
  page.on("dialog", (d) => { if (d.type() === "beforeunload") page.leaveAsked++; d.accept().catch(() => null); });
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid || ATT}&plan=&tab=${tab || "home"}`);
  await page.locator(".dela-host").locator(".nl-side").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForTimeout(700);
  return page;
}
async function open(browser, uid) {
  const ctx = await browser.newContext(WIDE);
  const page = await pageIn(ctx, "home", uid);
  await toChat(page);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
async function toChat(page) {
  await dela(page).locator(".nl-side .nl-item").filter({ hasText: "Ask Dela AI" }).first().click();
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
  const card = one("[data-gen=card]"), side = [].slice.call(r.querySelectorAll(".nl-gen")).filter(vis)[0] || null;
  const pops = [].slice.call(r.querySelectorAll("#gen-pops .gen-pop"));
  const others = [].slice.call(r.querySelectorAll(".gen-other")).filter(vis).map((e) => ({ id: e.id, text: txt(e) }));
  const toasts = [].slice.call(r.querySelectorAll(".toast")).filter(vis).map(txt);
  return { card: vis(card), cardId: card ? card.id : "", others: others, typed: (one("#dw-msg") || {}).value || "", cardCount: r.querySelectorAll("[data-gen=card]").length, head: card ? txt(card.querySelector(".gen-top b")) : "", stage: card ? txt(card.querySelector("[data-gen=stage]")) : "",
    left: card ? txt(card.querySelector("[data-gen=left]")) : "", keep: card ? txt(card.querySelector(".gen-keep")) : "", same: !!(card && card.__seenByTest),
    side: !!side, sideText: side ? txt(side.querySelector(".g-top")) : "", sideSub: side ? txt(side.querySelector(".g-sub")) : "",
    aw: txt(one("#aw-gen")), awOff: !!(one("#aw-gen") || {}).disabled, go: txt(one("#dw-build-go")), goOff: !!(one("#dw-build-go") || {}).disabled,
    pops: pops.map((p) => ({ id: p.id, bad: p.classList.contains("bad"), head: txt(p.querySelector("b")), line: txt(p.querySelector(".small")), go: txt(p.querySelector(".gen-pop-go")), x: (p.querySelector(".gen-pop-x") || { getAttribute: () => "" }).getAttribute("aria-label") })),
    said: txt(one("#dw-live")), toasts: toasts, at: txt(one(".nl-side .nl-item[aria-current=page]")), doc: vis(one(".dp-page")), docTitle: txt(one(".dp-page h1")), msg: vis(one("#dw-msg")) };
});
const mark = (page) => inShadow(page, (r) => { const c = r.querySelector("[data-gen=card]"); if (c) c.__seenByTest = true; return !!c; });
// The browser's question before the tab is closed: a page that wants it answers a "beforeunload" event by cancelling it
const asksBeforeLeaving = (page) => page.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
// The member comes back to this tab from another one: the browser tells the page it can be seen again
const comesBack = (page) => page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); });
const kept = (page, k) => page.evaluate((key) => { try { return JSON.parse(localStorage.getItem("dela.gen." + key) || "null"); } catch (e) { return "unreadable"; } }, k);
const keep = (page, k, v) => page.evaluate(([key, val]) => { if (val === null) localStorage.removeItem("dela.gen." + key); else localStorage.setItem("dela.gen." + key, JSON.stringify(val)); }, [k, v]);
const menu = (page, name) => dela(page).locator(".nl-side .nl-item", { hasText: name }).first();
const count = (page, what) => page.log.filter((x) => x === what).length;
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
const member = async (uid, name, side, plan) => sql(`insert into people (bd_member_id, display_name, email) values (${uid}, '${name}', '${uid}@test.invalid') on conflict (bd_member_id) do nothing;
  select dela_ensure_side((select id from people where bd_member_id = ${uid}), '${side}', '${plan}', 'staff_grant');
  insert into access_list (bd_member_id, channel) select ${uid}, 'access' where not exists (select 1 from access_list where bd_member_id = ${uid} and channel = 'access' and revoked_at is null); select 1`);
// The click on "Generate SOP now", and what the server answered to POST /documents/draft/start
async function generate(page, button) {
  const answer = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/documents/draft/start" && r.request().method() === "POST", { timeout: 30000 });
  await dela(page).locator(button || "#aw-gen").click();
  const res = await answer;
  return { sent: JSON.parse(res.request().postData() || "{}"), got: await res.json() };
}
// What the countdown reads for a usual time of "est" seconds, between 0 and 12 seconds into the writing
function countdowns(est) {
  const out = [];
  for (let t = 0; t <= 12; t += 0.5) {
    const left = est - t;
    out.push(left > 90 ? "About " + Math.ceil(left / 60) + " minutes left" : left > 5 ? "About " + (Math.ceil(left / 5) * 5) + " seconds left" : left > 0 ? "A few seconds left" : "Taking a little longer than usual. Dela AI is still working.");
  }
  return out;
}

(async () => {
  // PW_CHROMIUM names another Chromium for a machine whose Playwright has none of its own; GitHub does not set it
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const keys = "('playbook_library', 'ai_generation', 'document_standard', 'document_editor_v2', 'editor_workspace', 'document_images', 'swimlane_editor', 'client_details_allowed', 'sop_one_document', 'sop_two_types', 'dela_conversation', 'new_layout', 'dela_workspace_v2', 'ai_helpers', 'file_uploads', 'ask_dela_workspace', 'gen_progress', 'gen_background')";
  const was = await sql("select key, state from feature_switches where key in " + keys);
  const TIMEOUT = "documents.draft_job.timeout_seconds";
  const wasTimeout = await sql(`select value from settings where key = '${TIMEOUT}'`);
  const FAILS = "documents.draft_job.poll_fails";
  const wasFails = await sql(`select value from settings where key = '${FAILS}'`);
  let s;
  try {
    ok(was.some((w) => w.key === "gen_background") && was.some((w) => w.key === "gen_progress"), "the switches gen_progress and gen_background exist (gen_background is " + (was.filter((w) => w.key === "gen_background")[0] || {}).state + " before this test)");
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Bea Background', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const me = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${me.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    // A job left by an earlier run of this file is not this run's business
    await sql(`update doc_draft_jobs set seen_at = coalesce(seen_at, now()) where person_id = '${me.att}'; select 1`);
    const docs = async () => Number((await sql(`select count(*)::int n from playbooks where org_id = '${me.org}' and title = '${TITLE}'`))[0].n);
    const jobs = async () => Number((await sql(`select count(*)::int n from doc_draft_jobs where person_id = '${me.att}'`))[0].n);
    const job = async (id) => (await sql(`select status, reason, attempt, playbook_id, seen_at is not null as seen, notified_at is not null as told, doc_type, side from doc_draft_jobs where id = '${id}'`))[0];
    const fromChat = async (chatId) => Number((await sql(`select count(*)::int n from playbooks where from_chat = '${chatId}'`))[0].n);

    // FROM=13b (or 14 to 17) starts at that section of step 143 fix 1, for a quick run while working on it
    let p, st, g, j, pop;
    if (!process.env.FROM) {
    // ---------- 1. The member stays on the chat: pending, the page asks again and again, the SOP opens by itself ----------
    s = await open(browser);
    p = s.page;
    await newChat(p);
    // This browser's own usual time (200 seconds) is not what the card shows: the server's measured time is
    await keep(p, "secs", [200]); await keep(p, "req", null); await keep(p, "pops", null);
    st = await seen(p);
    ok(!st.card && !st.side && st.aw === "Generate SOP now", "before the click: no card, no menu line, the button reads \"Generate SOP now\"");
    ok(count(p, "GET /documents/draft/jobs") === 1, "when Dela AI opens, the page asks once for writings that ended while the member was away (" + count(p, "GET /documents/draft/jobs") + ")");
    const had = await docs(), hadJobs = await jobs();
    // Fix (Stacey's agent report of 2026-12-22): until three writings are measured, the wait shown is the setting, 90 seconds (it was 60)
    const measured = Number((await sql("select count(*)::int n from doc_draft_jobs where status = 'ready' and finished_at is not null"))[0].n);
    await draftWait(13000);
    g = await generate(p);
    ok(measured >= 3 || Number(g.got.job.estimate_seconds) === 90, "with fewer than three writings measured (" + measured + "), the wait shown is the setting, 90 seconds: " + g.got.job.estimate_seconds);
    ok(g.got.ok === true && g.got.pending === true && g.got.job && g.got.job.status === "working" && !g.got.id, "POST /documents/draft/start answers at once with a job that is being written: " + JSON.stringify({ pending: g.got.pending, status: (g.got.job || {}).status }));
    ok(typeof g.sent.request_id === "string" && g.sent.request_id.length > 10 && g.got.job.request_id === g.sent.request_id, "the job belongs to this click's request");
    const job1 = g.got.job.id, est = Number(g.got.job.estimate_seconds);
    ok(await until(async () => (await seen(p)).keep === LEAVE("SOP"), 5000), "the card says the member may leave: \"" + LEAVE("SOP") + "\"");
    st = await seen(p);
    await mark(p);
    ok(st.card && st.cardCount === 1 && st.head === "Dela AI is writing your SOP" && st.aw === "Writing your SOP..." && st.awOff, "the card reads \"Dela AI is writing your SOP\" and the button cannot be clicked twice");
    ok(est > 0 && countdowns(est).indexOf(st.left) >= 0, "the countdown comes from the server's usual time (" + est + " seconds), not from this browser's 200 seconds: " + st.left);
    ok(st.side && st.sideText === "Writing your SOP", "the left menu shows \"Writing your SOP\"");
    ok(!(await asksBeforeLeaving(p)), "in the background the browser asks nothing when the tab is closed");
    ok(await until(async () => /You can leave this page or close Lawfecta/.test((await seen(p)).said), 3000), "a screen reader hears that the member may leave: " + (await seen(p)).said);
    await dela(p).locator("#dw-gen-card").scrollIntoViewIfNeeded();
    await axe(p, "the chat with the writing card in the background", ".dela");
    await p.screenshot({ path: path.join(SHOTS, "gen-bg-card.png") });
    await dela(p).locator("#dw-gen-card").screenshot({ path: path.join(SHOTS, "gen-bg-card-only.png") });
    ok(await until(async () => count(p, "GET /documents/draft/jobs") >= 3, 12000), "the page asks how the writing stands every few seconds");
    st = await seen(p);
    ok(st.same && st.card && !st.doc && !st.pops.length, "while Dela AI writes the card stays the same one and nothing else shows");
    ok(await until(async () => (await seen(p)).doc, 20000), "the member stayed on the chat: the SOP opens by itself in the Library");
    st = await seen(p);
    ok(st.at === "Library" && !st.card && !st.side, "on the Library page, with no card and no menu line left");
    await p.waitForTimeout(800);
    st = await seen(p);
    ok(!st.pops.length, "and no pop-up: the member is already reading the SOP (" + JSON.stringify(st.pops.map((x) => x.head)) + ")");
    ok(await until(async () => (await job(job1)).seen, 5000), "the job is marked seen on the server");
    j = await job(job1);
    ok(j.status === "ready" && j.attempt === 1 && typeof j.playbook_id === "string", "the job ended ready, with its document");
    ok((await docs()) === had + 1 && (await jobs()) === hadJobs + 1, "one document and one job were written");
    ok(count(p, "POST /documents/draft/start") === 1 && count(p, "POST /documents/draft") === 0, "the long request of release 1 (POST /documents/draft) was never sent");
    ok((await kept(p, "req")) === null, "the kept request is cleared once the document is written");
    ok(JSON.stringify(await kept(p, "secs")) === "[200]", "this browser's own usual time is left alone: the server measures the writings now");
    ok(!((await kept(p, "pops")) || []).length, "no pop-up is kept in the browser");
    const asked1 = count(p, "GET /documents/draft/jobs");
    await p.waitForTimeout(9000);
    ok(count(p, "GET /documents/draft/jobs") === asked1, "once the writing ended the page stops asking (" + asked1 + " reads in all)");
    await loadAgain(p, "home");
    ok(!(await seen(p)).pops.length && !(await seen(p)).side, "after the page is loaded again nothing comes back: the member saw this SOP");
    await s.ctx.close(); s = null;

    // ---------- 2. The member is on another page when it ends: the pop-up, which opens the SOP and marks the job seen ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    await draftWait(9000);
    g = await generate(p, "#dw-build-go");
    ok(g.got.pending === true, "the button in \"Your playbook so far\" starts a background writing too");
    const job2 = g.got.job.id;
    await menu(p, "Projects").click();
    ok(await until(async () => { const x = await seen(p); return !x.msg && x.side; }, 8000), "on \"Projects\" the menu line still shows \"Writing your SOP\"");
    ok(!(await asksBeforeLeaving(p)), "and the browser asks nothing when the tab is closed");
    ok(await until(async () => (await seen(p)).pops.length === 1, 20000), "when the SOP is ready a pop-up appears in the bottom left corner");
    st = await seen(p);
    pop = st.pops[0];
    ok(pop.id === "gen-pop" && !pop.bad && pop.head === "Your SOP is ready" && pop.line === TITLE && pop.go === "Open SOP" && pop.x === "Close: your SOP is ready", "it reads \"Your SOP is ready\", the title and \"Open SOP\": " + JSON.stringify([pop.head, pop.line, pop.go]));
    ok(!st.doc && !st.msg && !st.side, "nothing was opened over the member, and the menu line is gone");
    j = await job(job2);
    ok(j.status === "ready" && !j.seen && j.told, "on the server the job is ready and not seen yet, and the member got the notification");
    ok(!((await kept(p, "pops")) || []).length, "the browser keeps no copy of this pop-up: the server knows the job");
    await p.waitForTimeout(300);
    await axe(p, "a page with the \"ready\" pop-up of a background writing", ".dela");
    await p.screenshot({ path: path.join(SHOTS, "gen-bg-pop.png") });
    await menu(p, "Home").click();
    await p.waitForTimeout(1000);
    ok((await seen(p)).pops.length === 1, "the pop-up stays on \"Home\"");
    // The member closed Lawfecta and comes back: the pop-up is there again, from the server
    await loadAgain(p, "talent");
    st = await seen(p);
    ok(st.pops.length === 1 && st.pops[0].head === "Your SOP is ready" && st.pops[0].line === TITLE && st.pops[0].go === "Open SOP" && !st.doc, "after the page is loaded again the pop-up is back: " + JSON.stringify(st.pops.map((x) => x.head)));
    ok(!(await job(job2)).seen, "the job is still not seen");
    await dela(p).locator(".gen-pop-go").click();
    ok(await until(async () => (await seen(p)).doc, 15000), "\"Open SOP\" opens the SOP in the Library");
    st = await seen(p);
    ok(st.at === "Library" && st.docTitle.indexOf(TITLE) >= 0, "it is the SOP that was written: " + st.docTitle.slice(0, 60));
    ok(await until(async () => !(await seen(p)).pops.length, 5000), "and the pop-up is gone");
    ok(await until(async () => (await job(job2)).seen, 5000), "the job is marked seen on the server");
    await loadAgain(p, "home");
    ok(!(await seen(p)).pops.length, "it does not come back when the page is loaded again");
    ok((await docs()) === had + 2, "one more document was written, not two");
    await s.ctx.close(); s = null;

    // ---------- 3. The page is loaded again in the middle: the running writing is shown again, no second document ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    await draftWait(24000);
    const before3 = await docs(), jobs3 = await jobs();
    const t3 = Date.now();
    g = await generate(p);
    const job3 = g.got.job.id;
    ok(g.got.pending === true, "a third writing starts in the background");
    await p.waitForTimeout(3000);
    p.log.length = 0;
    await p.reload();
    await dela(p).locator(".nl-side").waitFor({ state: "attached", timeout: 20000 });
    ok(p.leaveAsked === 0, "the reload raised no leave question");
    ok(await until(async () => (await seen(p)).side, 8000), "after the reload the menu line \"Writing your SOP\" comes back by itself");
    st = await seen(p);
    const m3 = /^(\d+):(\d\d) so far$/.exec(st.sideSub) || [0, 0, -99], soFar = Number(m3[1]) * 60 + Number(m3[2]), real = (Date.now() - t3) / 1000;
    ok(st.sideText === "Writing your SOP" && soFar >= real - 4 && soFar <= real + 4, "with the time since the click, not since the reload: " + st.sideSub + " (" + Math.round(real) + " seconds since the click)");
    ok(!(await asksBeforeLeaving(p)) && !st.pops.length, "the browser asks nothing when the tab is closed, and there is no pop-up yet");
    // The chat is opened again from "Chats & pages"
    await toChat(p);
    await dela(p).locator("#dw-pages").click();
    await dela(p).locator("#dw-pages-list button", { hasText: /close a matter|Closing a matter/i }).first().click();
    await dela(p).locator("#aw-gen").waitFor({ timeout: 15000 });
    await p.waitForTimeout(400);
    st = await seen(p);
    ok(st.card && st.cardCount === 1 && st.head === "Dela AI is writing your SOP" && st.keep === LEAVE("SOP"), "in the chat the card is back and says the member may leave: " + st.head);
    ok(st.aw === "Writing your SOP..." && st.awOff && st.goOff, "both buttons read \"Writing your SOP...\" and cannot be clicked: no second writing can be started");
    ok(await until(async () => (await seen(p)).doc, 30000), "the member is on the chat when it ends: the SOP opens by itself");
    await p.waitForTimeout(800);
    st = await seen(p);
    ok(!st.pops.length && !st.side && !st.card, "with no pop-up, no menu line and no card left");
    ok(count(p, "POST /documents/draft/start") === 0 && count(p, "POST /documents/draft") === 0, "after the reload the page only asked how the writing stands: nothing was started again");
    ok(await until(async () => (await job(job3)).seen, 5000), "the job is marked seen");
    ok((await docs()) === before3 + 1 && (await jobs()) === jobs3 + 1, "exactly one document and one job exist for it");
    ok((await kept(p, "req")) === null, "the kept request is cleared, so the next click in this chat writes a new document");
    await s.ctx.close(); s = null;

    // ---------- 4. Two tabs, and a policy: a job seen in one tab loses its pop-up in the other ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    await dela(p).locator("#dw-build-type-b").click();
    ok(await until(async () => (await seen(p)).go === "Generate policy now", 5000), "after \"Write a policy instead\" the button reads \"Generate policy now\"");
    await draftWait(12000);
    g = await generate(p, "#dw-build-go");
    const job4 = g.got.job.id;
    ok(g.got.pending === true && g.sent.type === "policy", "a policy is written in the background");
    ok(await until(async () => (await seen(p)).keep === LEAVE("policy"), 5000), "the card says \"policy\": " + (await seen(p)).keep.slice(0, 60));
    await menu(p, "Library").click();
    // A second tab of the same member, opened while Dela AI writes
    const p2 = await pageIn(s.ctx, "projects");
    ok(await until(async () => (await seen(p2)).side, 8000), "a second tab opened in the middle shows the menu line too");
    st = await seen(p2);
    ok(st.sideText === "Writing your policy" && !(await asksBeforeLeaving(p2)), "it reads \"Writing your policy\", and that tab may be closed as well");
    ok(await until(async () => (await seen(p)).pops.length === 1 && (await seen(p2)).pops.length === 1, 25000), "when the policy is ready both tabs show the pop-up");
    pop = (await seen(p)).pops[0];
    const pop2 = (await seen(p2)).pops[0];
    ok(pop.head === "Your policy is ready" && pop.go === "Open policy" && pop2.head === "Your policy is ready" && pop2.go === "Open policy" && pop2.line.length > 3, "both read \"Your policy is ready\" and \"Open policy\": " + JSON.stringify([pop.line, pop2.line]));
    ok(!(await seen(p)).doc && !(await seen(p2)).doc && !(await seen(p2)).side, "nothing was opened in either tab, and the menu line is gone");
    ok((await job(job4)).doc_type === "policy" && !(await job(job4)).seen, "the job is a policy and is not seen yet");
    await dela(p2).locator(".gen-pop-x").click();
    ok(await until(async () => !(await seen(p2)).pops.length, 5000), "the close button in the second tab removes the pop-up there");
    ok(await until(async () => (await job(job4)).seen, 5000), "and marks the job seen on the server");
    ok((await seen(p)).pops.length === 1, "the first tab, which the member is not looking at, still shows it");
    await comesBack(p);
    ok(await until(async () => !(await seen(p)).pops.length, 6000), "when the member comes back to the first tab the pop-up goes away: it was seen in the other tab");
    ok(!(await seen(p)).doc, "and nothing was opened there");
    await loadAgain(p, "home");
    ok(!(await seen(p)).pops.length, "it does not come back when the page is loaded again");
    await s.ctx.close(); s = null;

    // ---------- 5. The writing fails: the pop-up says why; the next click asks for the same document ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    const before5 = await docs(), jobs5 = await jobs();
    await draftWait("down:6000");
    g = await generate(p);
    const job5 = g.got.job.id, req5 = g.sent.request_id;
    ok(g.got.pending === true, "a writing that will fail starts in the background");
    await menu(p, "Projects").click();
    ok(await until(async () => (await seen(p)).pops.length === 1, 40000), "Dela AI fails while the member is on \"Projects\": a pop-up appears");
    pop = (await seen(p)).pops[0];
    ok(pop.bad && pop.head === "Your SOP could not be written" && pop.go === "Open the chat" && pop.x === "Close: your SOP could not be written", "it reads \"Your SOP could not be written\" and \"Open the chat\"");
    ok(pop.line.length > 30 && /Nothing was saved\.$/.test(pop.line) && !/undefined|\[object|\u2014/.test(pop.line), "with the reason in plain words: " + pop.line);
    j = await job(job5);
    ok(j.status === "failed" && !j.seen && j.reason.length > 0, "on the server the job failed (" + j.reason + ") and is not seen yet");
    ok(!(await seen(p)).side && !(await asksBeforeLeaving(p)), "the menu line is gone and the browser asks nothing");
    await p.waitForTimeout(300);
    await axe(p, "a page with the \"could not be written\" pop-up of a background writing", ".dela");
    await p.screenshot({ path: path.join(SHOTS, "gen-bg-pop-failed.png") });
    await loadAgain(p, "projects");
    st = await seen(p);
    ok(st.pops.length === 1 && st.pops[0].bad && st.pops[0].head === "Your SOP could not be written" && st.pops[0].line === pop.line, "after the page is loaded again the pop-up is back with the same reason");
    await dela(p).locator(".gen-pop-go").click();
    ok(await until(async () => { const x = await seen(p); return x.msg && x.at === "Ask Dela AI" && !x.pops.length && x.aw === "Generate SOP now" && !x.awOff; }, 15000), "\"Open the chat\" opens the chat it was written from, where the button can be clicked again, and removes the pop-up");
    ok(await until(async () => (await job(job5)).seen, 5000), "the job is marked seen");
    // It fails again while the member waits on the chat: a message on the page, no pop-up
    await draftWait("down:5000");
    g = await generate(p);
    ok(g.sent.request_id === req5 && g.got.pending === true && g.got.job.id === job5, "the next click asks for the same document: the same request and the same job, started again");
    ok(await until(async () => (await seen(p)).toasts.length > 0, 40000), "it fails while the member is on the chat: the page says so");
    st = await seen(p);
    ok(!st.pops.length && !st.card && !st.side && st.aw === "Generate SOP now" && !st.awOff && st.toasts[0].length > 10, "in a message, with no pop-up, and the button can be clicked again: " + st.toasts[0]);
    ok(await until(async () => (await job(job5)).seen, 5000), "that failure is marked seen at once");
    // Now Dela AI answers at once: the document comes with the answer, no waiting
    await draftWait("");
    g = await generate(p);
    ok(g.sent.request_id === req5 && g.got.ok === true && !g.got.pending && typeof g.got.id === "string" && g.got.job.id === job5, "the third click, answered at once, carries the document: " + JSON.stringify({ ok: g.got.ok, pending: !!g.got.pending }));
    ok(await until(async () => (await seen(p)).doc, 15000), "and the SOP opens in the Library");
    await p.waitForTimeout(800);
    ok(!(await seen(p)).pops.length, "with no pop-up");
    j = await job(job5);
    ok(j.status === "ready" && j.attempt === 3 && j.seen, "one job, on its third attempt, ready and seen");
    ok((await docs()) === before5 + 1 && (await jobs()) === jobs5 + 1, "one document and one job in all: the failures saved nothing");
    await s.ctx.close(); s = null;

    // ---------- 6. A writing that does not finish in time; then it ends after all ----------
    await sql(`update settings set value = '6'::jsonb where key = '${TIMEOUT}'; select 1`);
    s = await open(browser); p = s.page;
    await newChat(p);
    const before6 = await docs();
    await draftWait(22000);
    g = await generate(p);
    const job6 = g.got.job.id;
    await menu(p, "Projects").click();
    ok(await until(async () => (await seen(p)).pops.length === 1, 20000), "the writing runs past the set time (6 seconds in this test): a pop-up appears");
    pop = (await seen(p)).pops[0];
    ok(pop.bad && pop.head === "Your SOP could not be written" && pop.line === "Dela AI did not finish in time. Open the chat and click the button again. If your document was written after all, it opens." && pop.go === "Open the chat", "it says Dela AI did not finish in time: " + pop.line);
    j = await job(job6);
    ok(j.status === "failed" && j.reason === "timed_out" && !j.seen, "on the server the job is \"timed_out\"");
    ok(!(await seen(p)).side, "the menu line is gone");
    // Dela AI finishes late: the document exists, so the member is told the truth
    ok(await until(async () => (await job(job6)).status === "ready", 30000), "Dela AI finishes after all, and the server records the document");
    await comesBack(p);
    ok(await until(async () => { const x = (await seen(p)).pops; return x.length === 1 && !x[0].bad; }, 8000), "the pop-up changes to the good news the next time the page asks");
    pop = (await seen(p)).pops[0];
    ok(pop.head === "Your SOP is ready" && pop.go === "Open SOP", "it reads \"Your SOP is ready\" and \"Open SOP\"");
    await dela(p).locator(".gen-pop-go").click();
    ok(await until(async () => (await seen(p)).doc, 15000), "\"Open SOP\" opens it");
    ok(await until(async () => (await job(job6)).seen, 5000) && (await docs()) === before6 + 1, "the job is seen and one document was written");
    await s.ctx.close(); s = null;
    await sql(`update settings set value = '${JSON.stringify(wasTimeout[0].value)}'::jsonb where key = '${TIMEOUT}'; select 1`);

    // ---------- 7. Another chat opened while Dela AI writes in the background ----------
    // The card belongs to the chat the document is written from. Another chat shows one waiting line and its buttons
    // wait; when the writing ends they work again in place. The same holds for a writing taken over after a reload.
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "req", null); await keep(p, "pops", null);
    await draftWait("hold");
    g = await generate(p);
    const A7 = g.sent.from_chat, idA7 = g.sent.request_id, job7a = g.got.job.id;
    ok(g.got.pending === true && typeof A7 === "string" && A7.length > 10, "chat A: a writing starts in the background");
    let map = await kept(p, "req");
    ok(map && Object.keys(map).length === 1 && map[A7] && map[A7].req === idA7, "in the background too, the request is kept under its own chat");
    ok(await until(async () => (await seen(p)).keep === LEAVE("SOP"), 5000), "chat A shows the card");
    await dela(p).locator("#chat-new").click();
    await p.waitForTimeout(400);
    st = await seen(p);
    ok(!st.card && st.side && st.sideText === "Writing your SOP", "a new chat shows no card; the menu line still says \"Writing your SOP\"");
    await newChat(p, SECOND);
    st = await seen(p);
    ok(!st.card && st.cardCount === 0, "chat B, opened while chat A's SOP is written, shows no card");
    ok(st.aw === "Generate SOP now" && st.awOff && st.go === "Generate SOP now" && st.goOff, "its two buttons keep their name \"Generate SOP now\" and wait: " + JSON.stringify([st.aw, st.awOff, st.go, st.goOff]));
    ok(st.others.length === 1 && st.others[0].id === "dw-gen-other" && st.others[0].text === OTHER_LINE, "one line under the button says why: " + JSON.stringify(st.others));
    await dela(p).locator("#dw-gen-other").scrollIntoViewIfNeeded();
    await axe(p, "another chat while Dela AI writes in the background", ".dela");
    await inShadow(p, (r) => { r.querySelector("#aw-gen").click(); r.querySelector("#dw-build-go").click(); });
    await p.waitForTimeout(600);
    ok(count(p, "POST /documents/draft/start") === 1 && count(p, "POST /documents/draft") === 0, "a click on the waiting button asks for nothing");
    await dela(p).locator(".nl-gen").click();
    ok(await until(async () => { const x = await seen(p); return x.card && x.cardId === "dw-gen-card" && x.aw === "Writing your SOP..." && !x.others.length && x.keep === LEAVE("SOP"); }, 10000), "a click on the menu line opens chat A, with its card and \"Writing your SOP...\"");
    await openChatAgain(p, true);
    st = await seen(p);
    ok(!st.card && st.others.length === 1 && st.awOff && st.aw === "Generate SOP now", "back in chat B: no card, the line and the waiting button");
    await dela(p).locator("#dw-msg").fill("half a sentence");
    await draftWait("");
    ok(await until(async () => (await seen(p)).pops.length === 1, 25000), "chat A's SOP is ready while chat B is open: the corner pop-up appears");
    st = await seen(p);
    ok(st.pops[0].head === "Your SOP is ready" && st.pops[0].go === "Open SOP" && st.msg && !st.doc, "\"Your SOP is ready\" with \"Open SOP\", and chat B stays open");
    ok(st.aw === "Generate SOP now" && !st.awOff && st.go === "Generate SOP now" && !st.goOff && !st.others.length && !st.side, "chat B's buttons work again and the line is gone");
    ok(st.typed === "half a sentence", "what the member was typing in chat B is still there: " + st.typed);
    j = await job(job7a);
    ok(j.status === "ready" && !j.seen, "the job is ready and not seen: the member has not opened the SOP");
    ok((await kept(p, "req")) === null && (await fromChat(A7)) === 1, "chat A's kept request is cleared, and chat A has one document");
    await dela(p).locator(".gen-pop-x").click();
    ok(await until(async () => (await job(job7a)).seen, 5000), "the close button marks the job seen");
    await dela(p).locator("#dw-msg").fill("");
    // Chat B's SOP is being written when the page is loaded again: the writing is taken over from the server
    await draftWait("hold");
    g = await generate(p);
    const B7 = g.sent.from_chat, job7b = g.got.job.id;
    ok(g.got.pending === true && B7 !== A7 && g.sent.request_id !== idA7, "chat B starts a writing of its own, with its own request");
    p.log.length = 0;
    await p.reload();
    await dela(p).locator(".nl-side").waitFor({ state: "attached", timeout: 20000 });
    ok(await until(async () => (await seen(p)).side, 8000), "after a reload the menu line comes back");
    await toChat(p);
    await openChatAgain(p, false);
    st = await seen(p);
    ok(!st.card && st.cardCount === 0 && st.others.length === 1 && st.others[0].text === OTHER_LINE, "after the reload chat A, which is not being written, shows no card and the waiting line: " + JSON.stringify(st.others));
    ok(st.aw === "Generate SOP now" && st.awOff && st.goOff, "and its buttons wait");
    await openChatAgain(p, true);
    st = await seen(p);
    ok(st.card && st.cardId === "dw-gen-card" && st.cardCount === 1 && st.keep === LEAVE("SOP") && st.aw === "Writing your SOP..." && !st.others.length, "chat B, which is being written, shows the card and \"Writing your SOP...\"");
    await openChatAgain(p, false);
    await dela(p).locator("#dw-msg").fill("still typing");
    await draftWait("");
    ok(await until(async () => (await seen(p)).pops.length === 1, 25000), "chat B's SOP is ready while chat A is open: the corner pop-up appears");
    st = await seen(p);
    ok(st.msg && !st.doc && !st.awOff && !st.goOff && !st.others.length && !st.side && !st.card, "chat A stays open, its buttons work again and the line is gone");
    ok(st.typed === "still typing", "what the member was typing in chat A is still there: " + st.typed);
    ok(count(p, "POST /documents/draft/start") === 0 && count(p, "POST /documents/draft") === 0, "since the reload nothing was started again");
    j = await job(job7b);
    ok(j.status === "ready" && !j.seen && (await kept(p, "req")) === null, "the job is ready and not seen, and chat B's kept request is cleared");
    await dela(p).locator(".gen-pop-go").click();
    ok(await until(async () => (await seen(p)).doc, 15000), "\"Open SOP\" opens the SOP");
    ok(await until(async () => (await job(job7b)).seen, 5000) && (await fromChat(B7)) === 1, "the job is seen and chat B has one document");
    await s.ctx.close(); s = null;

    // ---------- 8. One kept request for each chat, in the background too ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "req", null);
    await draftWait("hold");
    g = await generate(p);
    const A8 = g.sent.from_chat, idA8 = g.sent.request_id, job8 = g.got.job.id;
    ok(g.got.pending === true, "chat A: a writing starts");
    await draftWait("down");
    ok(await until(async () => (await seen(p)).toasts.length > 0, 30000), "it fails while the member is on the chat");
    map = await kept(p, "req");
    ok(map && Object.keys(map).length === 1 && map[A8] && map[A8].req === idA8, "after the failure chat A's request stays kept");
    await draftWait("");
    await dela(p).locator("#chat-new").click();
    await p.waitForTimeout(400);
    await newChat(p, SECOND);
    g = await generate(p);
    const B8 = g.sent.from_chat;
    ok(B8 !== A8 && g.sent.request_id !== idA8 && g.got.ok === true && !g.got.pending && typeof g.got.id === "string", "chat B asks with a request of its own and gets its SOP at once");
    ok(await until(async () => (await seen(p)).doc, 15000), "chat B's SOP opens");
    map = await kept(p, "req");
    ok(map && Object.keys(map).length === 1 && map[A8] && map[A8].req === idA8, "finishing chat B's document removes chat B's kept request only: chat A's is still kept");
    await toChat(p);
    await openChatAgain(p, false);
    g = await generate(p);
    ok(g.sent.from_chat === A8 && g.sent.request_id === idA8 && g.got.job.id === job8, "\"Generate SOP now\" in chat A again sends chat A's same request and gets the same job");
    ok(await until(async () => (await seen(p)).doc, 15000), "its SOP opens");
    j = await job(job8);
    ok(j.status === "ready" && j.attempt === 2 && (await fromChat(A8)) === 1 && (await fromChat(B8)) === 1, "one job on its second attempt, and one document for each chat");
    ok((await kept(p, "req")) === null, "nothing is kept any more");
    // A request kept by the first build of this step (one entry, for one chat) is still read
    await toChat(p);
    await openChatAgain(p, false);
    await keep(p, "req", { chat: A8, req: "kept-by-the-first-build", at: Date.now() });
    await draftWait("hold");
    g = await generate(p);
    ok(g.sent.from_chat === A8 && g.sent.request_id === "kept-by-the-first-build", "a request kept in the older form is sent again for its chat");
    await draftWait("");
    ok(await until(async () => (await seen(p)).doc, 25000), "and its SOP opens");
    ok((await kept(p, "req")) === null, "the kept request is cleared");
    await s.ctx.close(); s = null;

    // ---------- 9. A member with two workspaces: a background writing of one never shows in the other ----------
    // The server lists the jobs of one workspace. While the member is in the other one, this tab lets the writing go:
    // nothing of it shows there, nothing is marked seen, and its own workspace shows it again.
    await member(BOTH, "Bo Background", "attorney", "att_business");
    await member(BOTH, "Bo Background", "freelancer", "fl_free");
    const bo = (await sql(`select (select id from people where bd_member_id = ${BOTH}) id, dela_side_org((select id from people where bd_member_id = ${BOTH}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${bo.id}', '${FIRM}'::jsonb)`);
    await sql(`update doc_draft_jobs set seen_at = coalesce(seen_at, now()) where person_id = '${bo.id}'; select 1`);
    const boDocs = async () => Number((await sql(`select count(*)::int n from playbooks where org_id = '${bo.org}' and title = '${TITLE}'`))[0].n);
    const boJobs = async () => Number((await sql(`select count(*)::int n from doc_draft_jobs where person_id = '${bo.id}'`))[0].n);
    const before9 = await boDocs(), jobs9 = await boJobs();
    s = await open(browser, BOTH); p = s.page;
    const side = (name) => dela(p).locator(".nl-seg button", { hasText: name });
    const toSide = async (name) => { await side(name).click(); return until(async () => (await side(name).getAttribute("aria-pressed")) === "true", 10000); };
    await newChat(p);
    await keep(p, "req", null); await keep(p, "pops", null);
    await draftWait("hold");
    g = await generate(p);
    const A9 = g.sent.from_chat, id9 = g.sent.request_id, job9 = g.got.job.id;
    ok(g.got.pending === true && (await job(job9)).side === "attorney", "a member with both workspaces starts an SOP in the Attorney workspace");
    ok(await until(async () => (await seen(p)).keep === LEAVE("SOP"), 5000), "the card shows");
    let reads9 = count(p, "GET /documents/draft/jobs");
    ok(await toSide("Freelancer"), "the member switches to the Freelancer workspace while Dela AI writes");
    ok(await until(async () => count(p, "GET /documents/draft/jobs") > reads9, 8000), "the page asks for the Freelancer workspace's own writings");
    await p.waitForTimeout(1200);
    st = await seen(p);
    ok(!st.side && !st.card && !st.pops.length, "the Freelancer workspace shows no \"Writing your SOP\" line, no card and no pop-up");
    ok(!(await asksBeforeLeaving(p)), "and the browser asks nothing when the tab is closed");
    j = await job(job9);
    ok(j.status === "working" && !j.seen, "on the server the job is still being written, and not seen");
    // Back in the Attorney workspace while it is still written: the writing is shown again
    ok(await toSide("Attorney"), "the member switches back to the Attorney workspace");
    ok(await until(async () => { const x = await seen(p); return x.side && x.sideText === "Writing your SOP"; }, 10000), "the menu line \"Writing your SOP\" comes back, without loading the page again");
    await dela(p).locator(".nl-gen").click();
    ok(await until(async () => { const x = await seen(p); return x.card && x.cardCount === 1 && x.keep === LEAVE("SOP") && x.aw === "Writing your SOP..."; }, 10000), "and it opens the chat with its card");
    // In the Freelancer workspace when the SOP is ready
    ok(await toSide("Freelancer"), "the member switches to the Freelancer workspace again");
    await p.waitForTimeout(1200);
    await draftWait("");
    ok(await until(async () => (await job(job9)).status === "ready", 25000), "the SOP is ready while the member is in the Freelancer workspace");
    await comesBack(p);
    await p.waitForTimeout(5000);
    st = await seen(p);
    ok(!st.pops.length && !st.doc && !st.side, "nothing of it shows in the Freelancer workspace, also after the page asked the server again");
    j = await job(job9);
    ok(!j.seen && j.told, "the job is not marked seen there, and the member got the notification");
    map = await kept(p, "req");
    ok(map && map[A9] && map[A9].req === id9 && !((await kept(p, "pops")) || []).length, "its request stays kept and no pop-up is kept in the browser");
    ok(await toSide("Attorney"), "the member switches back to the Attorney workspace");
    ok(await until(async () => (await seen(p)).pops.length === 1, 10000), "the pop-up shows there, without loading the page again");
    st = await seen(p);
    ok(st.pops[0].head === "Your SOP is ready" && st.pops[0].line === TITLE && st.pops[0].go === "Open SOP" && !st.doc, "it reads \"Your SOP is ready\" with the title");
    ok((await kept(p, "req")) === null && !(await job(job9)).seen, "the kept request is cleared now, and the job is still not seen");
    // The pop-up belongs to the Attorney workspace: the Freelancer workspace hides it and does not take it away
    ok(await toSide("Freelancer"), "the member switches to the Freelancer workspace with the pop-up showing");
    await p.waitForTimeout(600);
    await comesBack(p);
    await p.waitForTimeout(1500);
    ok(!(await seen(p)).pops.length && !(await job(job9)).seen, "the Freelancer workspace does not show it, and the job stays not seen");
    ok(await toSide("Attorney"), "back in the Attorney workspace");
    ok(await until(async () => (await seen(p)).pops.length === 1, 10000), "the pop-up is there again");
    await dela(p).locator(".gen-pop-go").click();
    ok(await until(async () => (await seen(p)).doc, 15000), "\"Open SOP\" opens the SOP in the attorney's Library");
    st = await seen(p);
    ok(st.at === "Library" && st.docTitle.indexOf(TITLE) >= 0 && !st.pops.length, "on the Library page of the Attorney workspace, and the pop-up is gone");
    ok(await until(async () => (await job(job9)).seen, 5000), "the job is marked seen now");
    ok((await boDocs()) === before9 + 1 && (await boJobs()) === jobs9 + 1, "one document and one job in all");
    await s.ctx.close(); s = null;

    // ---------- 10. "Sign out" while Dela AI writes: what is kept leaves the browser and the page stops asking ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    await draftWait("hold");
    g = await generate(p);
    const job10 = g.got.job.id;
    ok(g.got.pending === true, "a writing starts in the background");
    ok(await until(async () => count(p, "GET /documents/draft/jobs") >= 3, 12000), "the page asks how the writing stands");
    const keys10 = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("dela.gen.") === 0));
    ok((await keys10()).indexOf("dela.gen.req") >= 0, "the browser keeps this chat's request: " + (await keys10()).join(", "));
    // The sign-out request is held for nine seconds, so the page is still there for two more of its usual reads
    await p.route("**/api/sign-out", async (route) => { await new Promise((r) => setTimeout(r, 9000)); route.continue().catch(() => null); });
    await dela(p).locator("button.avatar").click();
    await dela(p).getByRole("menuitem", { name: "Sign out" }).click();
    await p.waitForTimeout(300);
    const reads10 = count(p, "GET /documents/draft/jobs");
    await p.waitForTimeout(8200);
    ok(p.url().includes("/page/DELA-App"), "the page is still open while the sign-out is on its way");
    ok(count(p, "GET /documents/draft/jobs") === reads10, "after \"Sign out\" the page no longer asks the server about writings (" + reads10 + " reads before, " + count(p, "GET /documents/draft/jobs") + " after)");
    ok((await keys10()).length === 0, "and no entry starting with \"dela.gen.\" is left in the browser: " + JSON.stringify(await keys10()));
    await p.waitForURL((u) => !u.pathname.includes("/page/DELA-App"), { timeout: 20000 });
    await p.waitForLoadState("domcontentloaded");
    ok((await keys10()).length === 0, "nothing was kept again before the page left");
    j = await job(job10);
    ok(j.status === "working" && !j.seen, "on the server the writing goes on, and is not seen");
    await draftWait("");
    ok(await until(async () => (await job(job10)).status === "ready", 25000), "Dela AI finishes it after the member signed out");
    j = await job(job10);
    ok(!j.seen && j.told, "and the member is told by a notification: the job stays not seen until they open it");
    await s.ctx.close(); s = null;
    await sql(`update doc_draft_jobs set seen_at = coalesce(seen_at, now()) where id = '${job10}'; select 1`);

    // ---------- 11. Answered at once, but the member had already left the chat ----------
    // The server marks a job it answers at once as seen, so it never lists it: the pop-up is this browser's alone. It
    // must stay when the page asks the server again, and be kept for a reload, as in release 1.
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "req", null); await keep(p, "pops", null);
    const before11 = await docs();
    // Step 143 fix 1 (AI review 144, tests 8): no part of this depends on how fast the machine is. Dela AI answers at
    // once, and the server's answer is held back on its way to the page until the member is on "Projects".
    await draftWait("");
    let letGo11 = () => {};
    const held11 = new Promise((r) => { letGo11 = r; });
    await p.route("**/api/documents/draft/start", async (route) => { const res = await route.fetch(); await held11; await route.fulfill({ response: res }); });
    const answer11 = p.waitForResponse((r) => new URL(r.url()).pathname === "/api/documents/draft/start" && r.request().method() === "POST", { timeout: 30000 });
    const asked11 = p.waitForRequest((q) => new URL(q.url()).pathname === "/api/documents/draft/start", { timeout: 30000 });
    await dela(p).locator("#aw-gen").click();
    await asked11;
    await menu(p, "Projects").click();
    ok(await until(async () => (await seen(p)).at === "Projects", 10000), "the member is on \"Projects\" before the server's answer reaches the page");
    letGo11();
    const got11 = await (await answer11).json();
    await p.unroute("**/api/documents/draft/start");
    ok(got11.ok === true && !got11.pending && typeof got11.id === "string" && got11.job && got11.job.status === "ready", "the server answers the click at once with the SOP, after the member went to \"Projects\"");
    ok(await until(async () => (await seen(p)).pops.length === 1, 10000), "a pop-up appears: \"Your SOP is ready\"");
    ok((await job(got11.job.id)).seen, "on the server that job is already seen, so the server will not list it");
    await comesBack(p);
    await p.waitForTimeout(1500);
    st = await seen(p);
    ok(st.pops.length === 1 && st.pops[0].head === "Your SOP is ready" && st.pops[0].line === TITLE, "the pop-up stays after the page asked the server again");
    let k11 = (await kept(p, "pops")) || [];
    ok(k11.length === 1 && k11[0].id === got11.id && k11[0].side === "attorney" && k11[0].who === me.att, "it is kept in this browser for this member's Attorney workspace");
    await loadAgain(p, "home");
    st = await seen(p);
    ok(st.pops.length === 1 && st.pops[0].head === "Your SOP is ready" && st.pops[0].go === "Open SOP", "after the page is loaded again the pop-up is back");
    await dela(p).locator(".gen-pop-go").click();
    ok(await until(async () => (await seen(p)).doc, 15000), "\"Open SOP\" opens the SOP");
    ok(await until(async () => !(await seen(p)).pops.length, 5000) && !((await kept(p, "pops")) || []).length, "the pop-up is gone and no longer kept");
    ok((await docs()) === before11 + 1, "one document was written");
    await s.ctx.close(); s = null;

    // ---------- 12. The server says the background is off ("background_off"): the page falls back to release 1 ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "secs", [30]); await keep(p, "req", null);
    // The page was loaded with the switch on; it is turned off before the click
    await sql("update feature_switches set state = 'off' where key = 'gen_background'; select 1");
    const before7 = await docs(), jobs7 = await jobs();
    await draftWait(8000);
    const t7 = Date.now();
    g = await generate(p);
    ok(g.got.ok === false && g.got.reason === "background_off", "POST /documents/draft/start answers \"background_off\"");
    ok(await until(async () => count(p, "POST /documents/draft") === 1, 5000), "the page then sends the long request of release 1 (POST /documents/draft), once");
    await p.waitForTimeout(1500);
    st = await seen(p);
    ok(st.card && st.keep === KEEP, "the card says to keep the browser tab open, as in release 1: " + st.keep.slice(0, 40));
    ok(st.left === "About 30 seconds left" || st.left === "About 25 seconds left", "the countdown comes from this browser's usual time (30 seconds): " + st.left);
    ok(await asksBeforeLeaving(p), "and closing the tab raises the browser's question, as in release 1");
    const reads7 = count(p, "GET /documents/draft/jobs");
    ok(await until(async () => (await seen(p)).doc, 20000), "the SOP opens by itself when it is ready");
    await p.waitForTimeout(600);
    st = await seen(p);
    ok(!st.pops.length && !st.card && !st.side && !(await asksBeforeLeaving(p)), "with no pop-up, and the browser asks nothing any more");
    const secs7 = await kept(p, "secs"), took7 = Math.round((Date.now() - t7) / 1000);
    ok(Array.isArray(secs7) && secs7.length === 2 && secs7[0] === 30 && Math.abs(secs7[1] - took7) <= 4, "this browser remembers how long it took, as in release 1: " + JSON.stringify(secs7));
    ok(count(p, "GET /documents/draft/jobs") === reads7, "and the page did not ask the server about jobs while it waited");
    ok((await docs()) === before7 + 1 && (await jobs()) === jobs7, "one document was written and no job was made");
    await s.ctx.close(); s = null;

    // ---------- 13. gen_background off when the page loads: release 1; the server is asked about writings once, at the start ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "secs", [30]); await keep(p, "req", null); await keep(p, "pops", null);
    const before8 = await docs();
    await draftWait(6000);
    await dela(p).locator("#aw-gen").click();
    ok(await until(async () => (await seen(p)).card, 8000), "switch off: the card shows");
    st = await seen(p);
    ok(st.keep === KEEP && (await asksBeforeLeaving(p)), "switch off: the card says to keep the tab open and the browser asks before the tab is closed");
    await menu(p, "Projects").click();
    ok(await until(async () => (await seen(p)).pops.length === 1, 20000), "switch off: the member went to \"Projects\" and gets the pop-up of release 1");
    pop = (await seen(p)).pops[0];
    ok(pop.head === "Your SOP is ready" && pop.go === "Open SOP", "switch off: it reads \"Your SOP is ready\" and \"Open SOP\"");
    ok(((await kept(p, "pops")) || []).length === 1, "switch off: the pop-up is kept in this browser, as in release 1");
    ok(count(p, "POST /documents/draft") === 1 && count(p, "POST /documents/draft/start") === 0 && count(p, "GET /documents/draft/jobs") === 1 && count(p, "POST /documents/draft/seen") === 0,
      "switch off: only the long request of release 1 was sent, and the server was asked about writings once, when Dela AI opened (step 143 fix 1), and never while the page waited: " + count(p, "GET /documents/draft/jobs"));
    await dela(p).locator(".gen-pop-go").click();
    ok(await until(async () => (await seen(p)).doc, 15000), "switch off: \"Open SOP\" opens the SOP");
    ok((await docs()) === before8 + 1 && (await jobs()) === jobs7, "switch off: one document, no job");
    await s.ctx.close(); s = null;

    }
    // ---------- 13b. Step 143 fix 1 (agent report of 2026-12-23): the card never says "Keep this browser tab open" first ----------
    await sql("update feature_switches set state = 'everyone' where key = 'gen_background'; select 1");
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "req", null); await keep(p, "pops", null);
    // The server's answer to the start is held back, so the time before it is as long as the test needs
    let letGo13 = () => {};
    const held13 = new Promise((r) => { letGo13 = r; });
    await p.route("**/api/documents/draft/start", async (route) => { const res = await route.fetch(); await held13; await route.fulfill({ response: res }); });
    await draftWait("hold");
    const asked13 = p.waitForRequest((q) => new URL(q.url()).pathname === "/api/documents/draft/start", { timeout: 30000 });
    await dela(p).locator("#aw-gen").click();
    await asked13;
    ok(await until(async () => (await seen(p)).card, 5000), "the card shows while the page still waits for the server's first answer");
    const lines13 = [];
    for (let i = 0; i < 12; i++) { const x = await seen(p); lines13.push(x.keep); await p.waitForTimeout(250); }
    st = await seen(p);
    ok(lines13.every((t) => t === "") && !(await inShadow(p, (r) => { const e = r.querySelector("[data-gen=keep]"); return !!e && e.getClientRects().length > 0; })),
      "for those three seconds the card has no last line: it never reads \"Keep this browser tab open\" (" + JSON.stringify(lines13.filter(Boolean).slice(0, 1)) + ")");
    ok(st.head === "Dela AI is writing your SOP" && /left$/.test(st.left) && st.awOff, "the heading, the countdown and the faded button are there");
    ok(!/Keep this browser tab open/.test(st.said) && /^Dela AI is writing your SOP\. .* left\.$/.test(st.said), "a screen reader is not told to keep the tab open either: " + st.said);
    ok(await asksBeforeLeaving(p), "until the server has answered, closing the tab still raises the browser's question");
    letGo13();
    ok(await until(async () => (await seen(p)).keep === LEAVE("SOP"), 5000), "when the server answers that it writes in the background, the last line appears: \"You can leave this page or close Lawfecta...\"");
    ok(!(await asksBeforeLeaving(p)), "and the browser asks nothing any more");
    await p.unroute("**/api/documents/draft/start");
    await draftWait("");
    ok(await until(async () => (await seen(p)).doc, 30000), "the SOP opens by itself when it is ready");
    await s.ctx.close(); s = null;
    // The server says the background is off: then, and only then, the line to keep the tab open
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "req", null); await keep(p, "pops", null);
    await sql("update feature_switches set state = 'off' where key = 'gen_background'; select 1");
    await draftWait(6000);
    g = await generate(p);
    ok(g.got.reason === "background_off" && await until(async () => (await seen(p)).keep === KEEP, 5000), "after \"background_off\" the last line reads \"Keep this browser tab open...\"");
    ok(await until(async () => /^Keep this browser tab open/.test((await seen(p)).said), 3000), "and a screen reader hears it");
    ok(await until(async () => (await seen(p)).doc, 30000), "the SOP opens by itself when it is ready");
    await s.ctx.close(); s = null;

    // ================= Step 143 fix 1 (AI reviews 144 and 135) =================
    await sql("update feature_switches set state = 'everyone' where key = 'gen_background'; select 1");

    // ---------- 14. The reads keep failing: after the set number the page stops asking and says where to look ----------
    await sql(`update settings set value = '2'::jsonb where key = '${FAILS}'; select 1`);
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "req", null); await keep(p, "pops", null);
    const before14 = await docs();
    await draftWait("hold");
    g = await generate(p);
    const job14 = g.got.job.id, req14 = g.sent.request_id;
    ok(g.got.pending === true && await until(async () => (await seen(p)).keep === LEAVE("SOP"), 5000), "a writing runs in the background and the card says the member may leave");
    const reads14 = count(p, "GET /documents/draft/jobs");
    await p.route("**/api/documents/draft/jobs", (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "server_error" }) }));
    ok(await until(async () => (await seen(p)).pops.length === 1, 25000), "the server stops answering the page's reads: after the set number of failed reads (2 in this test) a pop-up appears");
    st = await seen(p); pop = st.pops[0];
    ok(pop.bad && pop.head === "We lost touch with Dela AI" && pop.go === "Open Library" && pop.x === "Close: We lost touch with Dela AI", "it reads \"We lost touch with Dela AI\", with \"Open Library\": " + JSON.stringify(pop));
    ok(pop.line === "Your SOP may still be written. Look in your Library or in Notifications in a minute, or reload this page.", "and says where to look: " + pop.line);
    ok(!st.card && !st.side && st.aw === "Generate SOP now" && !st.awOff, "the card and the menu line are gone, and the button can be clicked again");
    ok(await until(async () => (await seen(p)).said === "We lost touch with Dela AI. Look in your Library or Notifications.", 3000), "a screen reader hears it: " + (await seen(p)).said);
    const failed14 = count(p, "GET /documents/draft/jobs") - reads14;
    ok(failed14 >= 2 && failed14 <= 3, "the page gave up after the number of failed reads in Settings (2): " + failed14);
    const stopped14 = count(p, "GET /documents/draft/jobs");
    await p.waitForTimeout(9500);
    ok(count(p, "GET /documents/draft/jobs") === stopped14, "and it no longer asks every few seconds");
    j = await job(job14);
    ok(j.status === "working" && !j.seen && count(p, "POST /documents/draft/seen") === 0, "Dela AI writes on, and nothing was marked seen");
    ok(((await kept(p, "req")) || {})[g.sent.from_chat] && (await kept(p, "req"))[g.sent.from_chat].req === req14, "the request stays kept, so a click asks for the same document");
    await p.waitForTimeout(300);
    await axe(p, "the chat with the \"We lost touch with Dela AI\" pop-up", ".dela");
    await p.screenshot({ path: path.join(SHOTS, "gen-bg-lost-touch.png") });
    // The server answers again and the member comes back to the tab: the truth is shown again
    await p.unroute("**/api/documents/draft/jobs");
    await comesBack(p);
    ok(await until(async () => { const x = await seen(p); return x.card && x.side && !x.pops.length && x.awOff; }, 10000), "the server answers again: the card and the menu line are back and the pop-up is gone");
    await draftWait("");
    ok(await until(async () => (await seen(p)).doc, 30000), "and the SOP opens by itself when it is ready");
    ok((await docs()) === before14 + 1 && (await job(job14)).attempt === 1, "one document, from the one writing");
    await s.ctx.close(); s = null;
    // The sign in ended while Dela AI writes: the page says so and stops asking at once
    s = await open(browser); p = s.page;
    await newChat(p);
    await draftWait("hold");
    g = await generate(p);
    const job14b = g.got.job.id;
    ok(await until(async () => (await seen(p)).keep === LEAVE("SOP"), 5000), "another writing runs in the background");
    await p.route("**/api/documents/draft/jobs", (route) => route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "unauthorized" }) }));
    ok(await until(async () => inShadow(p, (r) => /Your sign in ended/.test(r.textContent || "")), 12000), "the server answers \"not signed in\": the page reads \"Your sign in ended\"");
    await p.waitForTimeout(500);
    const ended14 = count(p, "GET /documents/draft/jobs");
    await p.waitForTimeout(9500);
    ok(count(p, "GET /documents/draft/jobs") === ended14, "and the page stopped asking the server (" + ended14 + " reads)");
    await draftWait("");
    ok(await until(async () => (await job(job14b)).status === "ready", 30000), "Dela AI still finished that SOP on the server");
    await sql(`update doc_draft_jobs set seen_at = now() where id = '${job14b}'; select 1`);
    await s.ctx.close(); s = null;
    await sql(`update settings set value = '${JSON.stringify(wasFails[0].value)}'::jsonb where key = '${FAILS}'; select 1`);

    // ---------- 15. gen_background is turned off while Dela AI writes: the writing still ends on the page, once ----------
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "req", null); await keep(p, "pops", null);
    const before15 = await docs(), jobs15 = await jobs();
    await draftWait("hold");
    g = await generate(p);
    const job15 = g.got.job.id;
    ok(g.got.pending === true && await until(async () => (await seen(p)).keep === LEAVE("SOP"), 5000), "a writing runs in the background");
    await sql("update feature_switches set state = 'off' where key = 'gen_background'; select 1");
    const reads15 = count(p, "GET /documents/draft/jobs");
    ok(await until(async () => count(p, "GET /documents/draft/jobs") >= reads15 + 2, 12000), "with the switch off the page still asks how its writing stands");
    st = await seen(p);
    ok(st.card && st.side && st.awOff && !st.pops.length, "and the card stays: the switch being off takes nothing away from a writing that is running");
    await draftWait("");
    ok(await until(async () => (await seen(p)).doc, 30000), "the SOP opens by itself when it is ready");
    ok((await job(job15)).status === "ready" && (await docs()) === before15 + 1 && (await jobs()) === jobs15 + 1, "one job, ready, and one document");
    ok(count(p, "POST /documents/draft") === 0 && count(p, "POST /documents/draft/start") === 1, "nothing was written a second time in the older way");
    await s.ctx.close(); s = null;
    // The page is loaded again after the switch was turned off: the writing is still shown, and the button waits
    await sql("update feature_switches set state = 'everyone' where key = 'gen_background'; select 1");
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "req", null); await keep(p, "pops", null);
    const before15b = await docs(), jobs15b = await jobs();
    await draftWait("hold");
    g = await generate(p);
    const job15b = g.got.job.id;
    ok(g.got.pending === true, "another writing runs in the background");
    await sql("update feature_switches set state = 'off' where key = 'gen_background'; select 1");
    await loadAgain(p, "projects");
    ok(await until(async () => (await seen(p)).side, 8000), "the page is loaded again with the switch off: the left menu still shows \"Writing your SOP\"");
    ok(count(p, "GET /documents/draft/jobs") >= 1, "because the page asked the server once when Dela AI opened");
    await dela(p).locator(".nl-gen").first().click();
    ok(await until(async () => { const x = await seen(p); return x.msg && x.card && x.awOff && x.aw === "Writing your SOP..."; }, 15000), "the menu line opens the chat, where the card is back and the button cannot be clicked: no second SOP can be asked for");
    await draftWait("");
    ok(await until(async () => (await seen(p)).doc, 30000), "the SOP opens by itself when it is ready");
    ok((await job(job15b)).status === "ready" && (await docs()) === before15b + 1 && (await jobs()) === jobs15b + 1, "one job, ready, and one document");
    ok(count(p, "POST /documents/draft") === 0, "the older way of writing was never used for it");
    await s.ctx.close(); s = null;
    await sql("update feature_switches set state = 'everyone' where key = 'gen_background'; select 1");

    // ---------- 16. A plan at its limit for saved documents, with background writing on ----------
    const wasEnforced = (await sql("select state from feature_switches where key = 'usage_limits_enforced'"))[0].state;
    await sql("update feature_switches set state = 'everyone' where key = 'usage_limits_enforced'; select 1");
    try {
      await member(LIM, "Lia Limit", "attorney", "att_plus");
      const lim = (await sql(`select (select id from people where bd_member_id = ${LIM}) att, dela_side_org((select id from people where bd_member_id = ${LIM}), 'attorney') org`))[0];
      await sql(`select dela_doc_firm_save('${lim.att}', '${FIRM}'::jsonb)`);
      const max = Number((await sql(`select dela_pb_limit('${lim.org}') n`))[0].n);
      ok(max > 0 && max < 60, "the plan of this member has a limit for saved documents: " + max);
      await sql(`insert into playbooks (org_id, title, request_id, created_by) select '${lim.org}', 'Kept ' || g, 'lim143-' || g, '${lim.att}' from generate_series(1, ${max}) g
        where not exists (select 1 from playbooks where org_id = '${lim.org}' and request_id = 'lim143-' || g); select 1`);
      await sql(`update doc_draft_jobs set seen_at = coalesce(seen_at, now()) where person_id = '${lim.att}'; select 1`);
      const limDocs = async () => Number((await sql(`select count(*)::int n from playbooks where org_id = '${lim.org}'`))[0].n);
      const limJobs = async () => (await sql(`select status, reason, seen_at is not null as seen from doc_draft_jobs where person_id = '${lim.att}' order by started_at desc`));
      const modalText = (page) => inShadow(page, (r) => { const m = r.querySelector(".dela-modal[aria-label='Limit reached']"); return m ? (m.textContent || "") : ""; });
      s = await open(browser, LIM); p = s.page;
      await newChat(p);
      const had16 = await limDocs(), jobs16 = (await limJobs()).length;
      await draftWait("");
      await dela(p).locator("#aw-gen").click();
      ok(await until(async () => /Limit reached/.test(await modalText(p)), 10000), "at " + max + " of " + max + " saved documents the click opens the \"Limit reached\" pop-up at once");
      st = await seen(p);
      ok(new RegExp("You've saved " + max + " of " + max + " documents").test(await modalText(p)), "it names the limit: " + (await modalText(p)).slice(0, 90));
      ok(await until(async () => (await seen(p)).said === "Your plan's limit for saved documents is reached. Nothing was written.", 3000) && !st.card && !st.side && !st.pops.length, "the page says nothing was written, with no card and no pop-up in the corner");
      ok(count(p, "POST /documents/draft/start") === 0 && count(p, "POST /documents/draft") === 0 && (await limDocs()) === had16 && (await limJobs()).length === jobs16, "Dela AI was not asked: no request, no job, no document");
      await dela(p).locator(".dela-modal").getByRole("button", { name: "Not now" }).click();
      // The page's own count is out of date (another tab saved the last document): the server refuses at once
      await p.route("**/api/usage", async (route) => { const res = await route.fetch(); const u = await res.json(); if (u && u.playbooks) u.playbooks.used = 0; await route.fulfill({ response: res, json: u }); });
      g = await generate(p);
      ok(g.got.ok === false && g.got.reason === "playbook_limit" && !g.got.pending && g.got.job && g.got.job.status === "failed", "with an out-of-date count on the page, the server itself refuses at once: " + JSON.stringify({ reason: g.got.reason, pending: !!g.got.pending }));
      ok(await until(async () => /Limit reached/.test(await modalText(p)), 10000), "and the \"Limit reached\" pop-up opens");
      st = await seen(p);
      ok(await until(async () => (await seen(p)).said === "Your plan's limit for saved documents is reached. Nothing was written.", 3000) && !st.card && !st.side && !st.pops.length && st.aw === "Generate SOP now", "nothing was written, and no card, menu line or corner pop-up is left");
      const lj = await limJobs();
      ok(lj.length === jobs16 + 1 && lj[0].status === "failed" && lj[0].reason === "playbook_limit" && await until(async () => (await limJobs())[0].seen, 5000) && (await limDocs()) === had16, "the job is closed and seen, and no document was saved");
      await p.unroute("**/api/usage");
      await s.ctx.close(); s = null;
    } finally {
      await sql(`update feature_switches set state = '${wasEnforced}' where key = 'usage_limits_enforced'; select 1`);
    }

    // ---------- 17. Did not finish in time, and the member clicks again: the first writing is waited for, not written twice ----------
    await sql(`update settings set value = '6'::jsonb where key = '${TIMEOUT}'; select 1`);
    s = await open(browser); p = s.page;
    await newChat(p);
    await keep(p, "req", null); await keep(p, "pops", null);
    const before17 = await docs(), jobs17 = await jobs();
    await draftWait("hold");
    g = await generate(p);
    const job17 = g.got.job.id, req17 = g.sent.request_id;
    ok(await until(async () => (await seen(p)).toasts.some((t) => /did not finish in time/.test(t)), 25000), "the writing runs past the set time (6 seconds in this test) while the member is on the chat: the page says so");
    st = await seen(p);
    ok(st.toasts[0] === "Dela AI did not finish in time. Open the chat and click the button again. If your document was written after all, it opens.", "in words that no longer say nothing was saved: " + st.toasts[0]);
    ok(await until(async () => { const x = await seen(p); return !x.card && x.aw === "Generate SOP now" && !x.awOff; }, 5000), "the button can be clicked again");
    j = await job(job17);
    ok(j.status === "failed" && j.reason === "timed_out" && j.attempt === 1, "on the server the job is \"timed_out\"");
    // Dela AI is still writing that first try (the stand-in is held). The member clicks again.
    g = await generate(p);
    ok(g.sent.request_id === req17 && g.got.ok === true && g.got.pending === true && g.got.job.id === job17 && g.got.job.status === "working", "the click asks for the same document, and the server answers that it is being written");
    j = await job(job17);
    ok(j.attempt === 1 && j.status === "working", "it is still the first writing (attempt " + j.attempt + "): Dela AI was not asked a second time");
    ok(await until(async () => { const x = await seen(p); return x.card && x.awOff && x.keep === LEAVE("SOP"); }, 6000), "the card is back");
    await p.waitForTimeout(9000);
    st = await seen(p);
    ok(st.card && !st.pops.length && (await job(job17)).status === "working", "and it is not reported as late a second time while that first writing may still end");
    await draftWait("");
    ok(await until(async () => (await seen(p)).doc, 30000), "the first writing ends, and the SOP opens by itself");
    j = await job(job17);
    ok(j.status === "ready" && j.attempt === 1 && (await docs()) === before17 + 1 && (await jobs()) === jobs17 + 1, "one job, one attempt, one document");
    await s.ctx.close(); s = null;
    await sql(`update settings set value = '${JSON.stringify(wasTimeout[0].value)}'::jsonb where key = '${TIMEOUT}'; select 1`);
  } finally {
    await draftWait("").catch(() => null);
    if (s) await s.ctx.close().catch(() => null);
    if (wasTimeout.length) await sql(`update settings set value = '${JSON.stringify(wasTimeout[0].value)}'::jsonb where key = '${TIMEOUT}'; select 1`);
    if (wasFails.length) await sql(`update settings set value = '${JSON.stringify(wasFails[0].value)}'::jsonb where key = '${FAILS}'; select 1`);
    for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    await browser.close();
  }
  console.log(passed + " checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
