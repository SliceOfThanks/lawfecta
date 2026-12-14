// Browser test of the pop-out chat (Stacey 2026-12-13, "the chat feels tight"): "Pop out" on the "Ask Dela AI" card
// makes it a window over the page that is dragged, resized, minimized and docked, and is remembered on the browser.
// Also: the message box that grows with typing, "New chat" in the title row, the draft card's two buttons side by
// side, and the notice when the month's Dela AI actions are used up (its sentence about the draft, and its two links).
// Real widgets, api and database; the AI is the stand-in in tests/pw/server.ts.
// Needs tools/dbtest.sh, then tests/pw/server.ts (port 8787, or BASE=http://127.0.0.1:<port>).   node tests/pw/doc-popout-test.js
// SHOTS=<folder> also saves pictures, in light and in dark.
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
  const ctx = await browser.newContext(viewport && viewport.width < 500 ? { viewport: viewport, hasTouch: true, isMobile: true } : { viewport: viewport || { width: 1500, height: 950 } });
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
const stepSel = (i) => '.dp-step[data-i="' + i + '"]';
const topOf = (page, sel) => inShadow(page, (r, s) => { const e = r.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top * 10) / 10 : null; }, sel);
const center = (page, sel) => inShadow(page, (r, s) => { r.querySelector(s).scrollIntoView({ block: "center" }); return window.scrollY; }, sel);
const near = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 2;
const theme = (page, dark) => inShadow(page, (r, d) => { const e = r.querySelector(".dela"); if (d) e.setAttribute("data-theme", "dark"); else e.removeAttribute("data-theme"); }, dark);
// A picture of one part, in light and in dark
const shot = async (page, sel, name) => {
  if (!SHOTS) return;
  const y = await page.evaluate(() => window.scrollY);
  for (const dark of [false, true]) { await theme(page, dark); await page.waitForTimeout(150); const l = sel ? dela(page).locator(sel).first() : page; await l.screenshot({ path: path.join(SHOTS, name + (dark ? "-dark" : "-light") + ".png") }); }
  await theme(page, false);
  await page.evaluate((v) => window.scrollTo(0, v), y);
};
const TA = '#ew-ask textarea[aria-label="Message about this document"]';
// The chat as the screen shows it
const chat = (page) => inShadow(page, (r) => {
  const b = r.querySelector("#ew-askbody"), chip = r.querySelector("#gc-chip .gc-chip-t"), last = b ? [...b.querySelectorAll("#gc-chat > .msg")].pop() : null, on = r.querySelector(".dp-page .gc-on");
  const cardOf = (c) => ({ id: c.getAttribute("data-draft"), status: c.getAttribute("data-status"), note: (c.querySelector(".gc-note") || {}).textContent || "", badge: (c.querySelector(".gc-st") || {}).textContent || "", text: c.innerText.replace(/\s+/g, " "),
    fresh: (c.querySelector(".gc-new") || {}).innerText || "", chips: [...c.querySelectorAll(".gc-new .dp-tag")].map((x) => x.textContent), was: c.querySelector(".gc-old") ? { open: c.querySelector(".gc-old").open, link: c.querySelector(".gc-old-s").textContent, text: c.querySelector(".gc-was").textContent } : null,
    buttons: [...c.querySelectorAll("button")].map((x) => x.textContent), assumed: [...c.querySelectorAll(".gc-assumed li")].map((x) => x.textContent), mark: (c.querySelector(".gc-assumed .badge") || {}).textContent || "", confirm: [...c.querySelectorAll(".gc-confirm li")].map((x) => x.textContent), say: (c.querySelector(".gc-say") || {}).textContent || "" });
  return { guided: !!r.querySelector("#gc-chat"), tab: (r.querySelector("#ew-tab-chat") || { getAttribute: () => "" }).getAttribute("aria-selected"), chip: chip ? chip.textContent : "", busy: !!r.querySelector(".gc-wait"),
    msgs: b ? [...b.querySelectorAll("#gc-chat > .msg, .chat > .msg")].map((m) => (m.classList.contains("user") ? "user: " : "assistant: ") + m.innerText.replace(/\s+/g, " ")) : [],
    reply: last && last.querySelector(".gc-reply") ? last.querySelector(".gc-reply").textContent : "", q: last && last.querySelector(".gc-q") ? last.querySelector(".gc-q").textContent : "",
    choices: last ? [...last.querySelectorAll(".gc-choice")].map((x) => x.textContent) : [], fixed: last ? [...last.querySelectorAll(".gc-fix")].map((x) => x.textContent) : [],
    cards: b ? [...b.querySelectorAll(".gc-card")].map(cardOf) : [], on: on ? (on.classList.contains("dp-step") ? "step " + (Number(on.getAttribute("data-i")) + 1) : on.classList.contains("dp-sec") ? "section " + on.querySelector(".dp-h").textContent : on.className) : "", marks: r.querySelectorAll(".dp-page .gc-on").length,
    starters: r.querySelector("#ew-starters") && r.querySelector("#ew-starters").getClientRects().length ? [...r.querySelectorAll("#ew-starters .ew-start")].map((x) => x.textContent) : [], cost: (r.querySelector("#gc-cost") || {}).textContent || "",
    hint: (r.querySelector("#ew-chat-hint") || {}).textContent || "", say: (r.querySelector("#gc-say") || {}).textContent || "", left: (r.querySelector("#gc-left") || {}).textContent || "", newChat: !!r.querySelector("#gc-new"), value: (r.querySelector('#ew-ask textarea[aria-label="Message about this document"]') || {}).value || "" };
});

const ATT = 4680;
const STEP = (id, text, extra = {}) => ({ id, text, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said", ...extra });
const DOC = {
  schema: 2, type: "sop", title: "Closing a matter, popped out", lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close every matter the same way.", scope: "Every matter that ends.", trigger: "The last invoice is paid.", before_you_start: ["Access to Clio", "The closing letter template"],
  steps: [STEP("st1", "Confirm that the last invoice is paid."), STEP("st2", "Send the closing letter to the client."), STEP("st3", "Return the original documents to the client.", { basis: "unknown" }),
    STEP("st4", "Decide whether any money stays in trust.", { attorney_decides: true, role: "Attorney", raci: { Attorney: "R,A" } })],
  decisions: [{ if: "Money is left in trust", then: "Stop and ask the attorney", attorney_decides: true, escalate_to: "Attorney" }],
  timing: "Within five business days of the last invoice.", quality_check: ["The closing letter is in the file"], quality_reviewer_role: "Attorney",
  done_when: "The matter shows as closed.", saved_in: "The closed matters folder", related_links: [{ label: "Closing letter template", url: "CLO-02" }],
};
const KEY = "dela_editor_layout3";
const kept = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "{}"), KEY);
// Where the parts of the page are now
const lay = (page) => inShadow(page, (r) => {
  const box = (e) => { if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), r: Math.round(b.right), b: Math.round(b.bottom) }; };
  const ask = r.querySelector("#ew-ask"), grid = r.querySelector("#ew-grid"), bub = r.querySelector("#ew-pop-bubble");
  return { vw: document.documentElement.clientWidth, vh: window.innerHeight, ask: box(ask), pop: !!(ask && ask.classList.contains("ew-pop")), inGrid: !!(ask && ask.parentNode === grid), fixed: ask ? getComputedStyle(ask).position : "",
    grid: grid ? grid.className : "", cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 0, doc: box(r.querySelector("#ew-grid > .dp-wrap")), page: box(r.querySelector(".dp-page")), outline: box(r.querySelector("#ew-outline")),
    head: ask ? [...ask.querySelectorAll(".ew-askhead > *, .ew-askhead .ew-hslot > *")].filter((x) => x.getClientRects().length && x.textContent && !x.classList.contains("ew-hslot")).map((x) => x.textContent) : [],
    tabs: ask ? [...ask.querySelectorAll(".ew-tab > span:first-child")].map((x) => x.textContent) : [], bubble: box(bub), bubbleText: bub ? bub.innerText.replace(/\s+/g, " ").trim() : "", dot: !!(bub && bub.querySelector(".ew-bubble-dot").getClientRects().length),
    popOut: !!r.querySelector("#ew-pop-out"), score: (r.querySelector("#ew-pop-score") || {}).textContent || "" };
});
const inside = (b, l) => b && b.x >= 0 && b.y >= 0 && b.r <= l.vw && b.b <= l.vh;
// The message box and what is around it
const compose = (page) => inShadow(page, (r) => {
  const ta = r.querySelector('#ew-ask textarea[aria-label="Message about this document"]'), send = [...r.querySelectorAll("#ew-ask .composer button")].filter((b) => b.textContent === "Send")[0], note = r.querySelector("#ew-ask .composer .ew-note");
  const a = ta.getBoundingClientRect(), b = send.getBoundingClientRect(), n = note ? note.getBoundingClientRect() : null, line = parseFloat(getComputedStyle(ta).lineHeight);
  return { h: Math.round(a.height), line: line, lines: Math.round((a.height - parseFloat(getComputedStyle(ta).paddingTop) - parseFloat(getComputedStyle(ta).paddingBottom) - 2) / line * 10) / 10, beside: b.left >= a.right - 1 && b.top < a.bottom && b.bottom > a.top,
    note: note ? note.querySelector("summary").textContent : "", noteH: n ? Math.round(n.height) : 0, noteAbove: n ? n.bottom <= a.top + 1 : false, scroll: getComputedStyle(ta).overflowY };
});
const drag = async (page, sel, dx, dy) => {
  const b = await inShadow(page, (r, s) => { const e = r.querySelector(s).getBoundingClientRect(); return { x: e.left, y: e.top, w: e.width, h: e.height }; }, sel);
  // The title bar is held on the words "Ask Dela AI", a corner in its middle
  const x = sel === "#ew-pop-bar" ? b.x + 40 : b.x + b.w / 2, y = b.y + b.h / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 }); await page.mouse.move(x + dx, y + dy, { steps: 4 }); await page.mouse.up();
  await page.waitForTimeout(150);
};

(async () => {
  const browser = await chromium.launch();
  let s, p, st, l;
  // Every switch goes back to what it was, whatever happens
  const before = await sql("select key, state from feature_switches");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'document_standard', 'playbook_library', 'document_editor_v2', 'editor_workspace', 'guided_document_chat'); select 1");
    await sql("update feature_switches set state = 'off' where key in ('independent_review', 'independent_review_score'); select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Pia Popout', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    // A new document on every run, so the test can run twice on one database
    const run = Date.now();
    const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
      values ('${ids.org}', '${DOC.title}', 'draft', 1, 100, 'pop${run}', '${ids.att}', 'sop', 'INT', 'INT-${run % 9000 + 600}') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '${JSON.stringify(DOC).replace(/'/g, "''")}', '${ids.att}'); select 1`);
    const openDoc = async (viewport, ctx) => {
      const o = ctx ? { ctx, page: await ctx.newPage() } : await open(browser, ATT, `&tab=library&pb=${pb}`, viewport);
      if (ctx) { await o.page.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library&pb=${pb}`); }
      await waitFor(o.page, "Confirm that the last invoice is paid.", 20000); return o;
    };
    const answered = async (n) => { if (!(await until(async () => { const c = await chat(p); return !c.busy && c.msgs.length >= n; }, 30000))) throw new Error("FAILED: Dela AI did not answer (" + n + " messages expected): " + JSON.stringify((await chat(p)).msgs)); return chat(p); };

    // ---------- Docked: the card as it was, with "Pop out" beside its heading ----------
    s = await openDoc(); p = s.page;
    await dela(p).locator("#ew-pop-out").waitFor({ timeout: 10000 });
    const docked = await lay(p);
    ok(!docked.pop && docked.inGrid && docked.cols === 3 && docked.grid.includes(" a") && docked.outline && docked.ask.x > docked.doc.r - 2 && docked.head.join("|") === "Ask Dela AI|Pop out",
      "docked: outline, document and \"Ask Dela AI\" are three columns, and the card's title row is \"Ask Dela AI\" and \"Pop out\": " + JSON.stringify({ cols: docked.cols, head: docked.head }));
    st = await inShadow(p, (r) => { const b = r.querySelector("#ew-pop-out").getBoundingClientRect(), a = r.querySelector("#ew-ask").getBoundingClientRect(), hd = r.querySelector("#ew-ask .ew-h").getBoundingClientRect(); return { right: a.right - b.right, sameRow: Math.abs((b.top + b.bottom) / 2 - (hd.top + hd.bottom) / 2) < 8, top: b.top - a.top }; });
    ok(st.right < 24 && st.sameRow && st.top < 30, "\"Pop out\" is at the top right of the card, on the line of its heading: " + JSON.stringify(st));

    // ---------- The message box: one line, growing to six, "Send" beside it, the notice one small line above ----------
    let c = await compose(p);
    ok(c.lines <= 1.2 && c.h < 48 && c.beside && c.note === "Never enter sensitive data. What counts" && c.noteAbove && c.noteH < 28, "the message box starts one line tall with \"Send\" beside it, and \"Never enter sensitive data. What counts\" is one small line above it: " + JSON.stringify(c));
    await dela(p).locator(TA).click();
    await p.keyboard.type("one"); await p.keyboard.press("Shift+Enter"); await p.keyboard.type("two"); await p.keyboard.press("Shift+Enter"); await p.keyboard.type("three");
    const c3 = await compose(p);
    ok(Math.abs(c3.lines - 3) < 0.3 && c3.h > c.h && c3.beside && c3.scroll === "hidden", "three lines typed: the box is three lines tall: " + JSON.stringify(c3));
    for (let i = 0; i < 7; i++) { await p.keyboard.press("Shift+Enter"); await p.keyboard.type("more " + i); }
    const c10 = await compose(p);
    ok(Math.abs(c10.lines - 6) < 0.3 && c10.scroll === "auto" && c10.beside, "ten lines typed: the box stops at six lines and scrolls inside: " + JSON.stringify(c10));
    await dela(p).locator(TA).fill("");
    ok((await compose(p)).h === c.h, "emptied, the box is one line again");
    await shot(p, "#ew-ask", "docked-ask");

    // ---------- "Pop out": a window over the page, bottom right, and the document takes the width ----------
    await dela(p).locator(TA).fill("typed before popping out");
    await dela(p).locator("#ew-pop-out").click();
    await dela(p).locator("#ew-ask.ew-pop").waitFor({ timeout: 10000 });
    l = await lay(p);
    ok(l.pop && !l.inGrid && l.fixed === "fixed" && l.ask.w === 460 && l.ask.h === 680 && l.vw - l.ask.r === 16 && l.vh - l.ask.b === 16 && inside(l.ask, l),
      "popped out: a window of 460 by 680 at the bottom right of the screen: " + JSON.stringify(l.ask));
    ok(l.cols === 2 && !/(^| )a( |$)/.test(l.grid) && l.doc.w > docked.doc.w + 300 && l.page.w >= docked.page.w && l.outline, "the document takes the width of the right column (no empty column): " + JSON.stringify({ cols: l.cols, was: docked.doc.w, now: l.doc.w, grid: l.grid }));
    ok(l.head.join("|") === "Ask Dela AI|Minimize|Dock" && l.tabs.join("|") === docked.tabs.join("|") && l.tabs.slice(0, 3).join("|") === "Chat|AI review|Checklist" && !l.popOut, "its title bar says \"Ask Dela AI\", \"Minimize\" and \"Dock\", over the same tabs: " + JSON.stringify([l.head, l.tabs]));
    ok((await chat(p)).value === "typed before popping out", "what was typed is kept");
    ok((await inShadow(p, (r) => r.activeElement && r.activeElement.id)) === "ew-pop-min", "the keyboard is on \"Minimize\" after \"Pop out\"");
    st = await kept(p);
    ok(st.pop === true && st.popMin === false, "popped out is remembered with the workspace's other choices: " + JSON.stringify(st));
    await dela(p).locator(TA).fill("");
    await shot(p, null, "popped-wide");

    // ---------- Dragged by its title bar; resized from a corner; both remembered ----------
    await drag(p, "#ew-pop-bar", -300, -120);
    const moved = await lay(p), k1 = await kept(p);
    ok(moved.ask.x === l.ask.x - 300 && moved.ask.y === l.ask.y - 120 && moved.ask.w === 460 && moved.ask.h === 680 && k1.popBox && k1.popBox.r === 316 && k1.popBox.b === 136 && k1.popBox.w === 460,
      "dragging the title bar moves the window, and the place is remembered: " + JSON.stringify(k1.popBox));
    await drag(p, "#ew-pop-grip", 60, 40);
    const sized = await lay(p), k2 = await kept(p);
    ok(sized.ask.w === 520 && sized.ask.h === 720 && sized.ask.x === moved.ask.x && sized.ask.y === moved.ask.y && k2.popBox.w === 520 && k2.popBox.h === 720, "dragging the bottom right corner resizes it, and the size is remembered: " + JSON.stringify(k2.popBox));
    await drag(p, "#ew-pop-grip-tl", 50, 30);
    l = await lay(p);
    ok(l.ask.w === 470 && l.ask.h === 690 && l.ask.r === sized.ask.r && l.ask.b === sized.ask.b, "the top left corner resizes it too, with the bottom right staying put: " + JSON.stringify(l.ask));
    // Dragged far off the screen, it stops at the edge
    await drag(p, "#ew-pop-bar", -3000, -3000);
    l = await lay(p);
    ok(inside(l.ask, l) && l.ask.x === 8 && l.ask.y === 8, "dragged past the edge, the window stops inside the screen: " + JSON.stringify(l.ask));
    await drag(p, "#ew-pop-bar", 500, 100);
    // The arrow keys on a corner resize it in steps
    await dela(p).locator("#ew-pop-grip").focus();
    const b4 = await lay(p);
    await p.keyboard.press("ArrowLeft"); await p.keyboard.press("ArrowUp");
    l = await lay(p);
    ok(l.ask.w === b4.ask.w - 20 && l.ask.h === b4.ask.h - 20, "the arrow keys on the corner resize the window");
    const boxNow = (await kept(p)).popBox;

    // ---------- Reload: still popped out, in the same place ----------
    await p.reload();
    await waitFor(p, "Confirm that the last invoice is paid.", 20000);
    await dela(p).locator("#ew-ask.ew-pop").waitFor({ timeout: 10000 });
    const again = await lay(p);
    ok(again.pop && again.ask.w === l.ask.w && again.ask.h === l.ask.h && again.ask.x === l.ask.x && again.ask.y === l.ask.y && JSON.stringify((await kept(p)).popBox) === JSON.stringify(boxNow), "after a reload it is still popped out, same place and size: " + JSON.stringify(again.ask));

    // ---------- The browser made smaller: the window stays on the screen ----------
    await p.setViewportSize({ width: 1100, height: 520 });
    await p.waitForTimeout(400);
    l = await lay(p);
    ok(l.pop && inside(l.ask, l) && l.ask.h <= 520 - 16, "in a smaller browser window it shrinks and stays on the screen: " + JSON.stringify(l.ask));
    // Tablet size: still a window, and the document has the width
    await p.setViewportSize({ width: 820, height: 900 });
    await p.waitForTimeout(600);
    l = await lay(p);
    ok(l.pop && inside(l.ask, l) && l.grid.includes("tab") && !/(^| )a( |$)/.test(l.grid) && l.doc.w > 600, "on a tablet-size screen it is still a window and the document has the width: " + JSON.stringify({ ask: l.ask, doc: l.doc.w, grid: l.grid }));
    await shot(p, null, "popped-tablet");
    await p.setViewportSize({ width: 1500, height: 950 });
    await p.waitForTimeout(600);

    // ---------- Keyboard: the buttons are reached with Tab ----------
    await dela(p).locator("#ew-pop-min").focus();
    const order = [await inShadow(p, (r) => r.activeElement ? r.activeElement.id : "")];
    await p.keyboard.press("Tab"); order.push(await inShadow(p, (r) => r.activeElement ? r.activeElement.id : ""));
    await p.keyboard.press("Shift+Tab"); order.push(await inShadow(p, (r) => r.activeElement ? r.activeElement.id : ""));
    ok(order.join("|") === "ew-pop-min|ew-pop-dock|ew-pop-min", "\"Minimize\" and \"Dock\" are reached with the Tab key: " + JSON.stringify(order));

    // ---------- "Minimize" (and Esc): the round button; a dot when Dela AI answered meanwhile ----------
    // The answer is held back for a moment, so it arrives after the window was minimized
    let mode = "slow";
    await p.route("**/api/playbooks/chat", async (route) => {
      if (route.request().method() !== "POST" || !mode) return route.fallback();
      if (mode === "slow") { await new Promise((r) => setTimeout(r, 1500)); return route.fallback(); }
      // The server's answer for a member with no actions left, as it gives it (reason no_credits_left)
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, reason: "no_credits_left" }) });
    });
    await dela(p).locator(TA).fill("Who runs the search?");
    await dela(p).getByRole("button", { name: "Send", exact: true }).click();
    await dela(p).locator("#ew-pop-min").click();
    mode = "";
    l = await lay(p);
    ok(!l.ask && l.bubble && l.bubbleText.includes("Ask Dela AI") && l.vw - l.bubble.r === 16 && l.vh - l.bubble.b === 16 && (await kept(p)).popMin === true, "\"Minimize\" folds the window to a round \"Ask Dela AI\" button at the bottom right: " + JSON.stringify(l.bubble));
    ok((await inShadow(p, (r) => { const b = r.querySelector("#ew-pop-bubble"); return r.activeElement === b && parseFloat(getComputedStyle(b).borderTopLeftRadius) >= b.getBoundingClientRect().height / 2; })), "the button is round and has the keyboard");
    ok(await until(async () => (await lay(p)).dot, 30000), "Dela AI answered while it was minimized: the button gets a dot");
    ok((await inShadow(p, (r) => r.querySelector("#ew-pop-bubble").textContent)).includes("Dela AI answered"), "and a screen reader hears \"Dela AI answered\"");
    const withDot = await lay(p);
    ok(withDot.bubble.w === l.bubble.w && withDot.bubble.h === l.bubble.h && withDot.bubbleText.includes("Ask Dela AI"), "the button keeps its shape and its words with the dot on it: " + JSON.stringify(withDot.bubble));
    await shot(p, null, "bubble-dot");
    await dela(p).locator("#ew-pop-bubble").click();
    l = await lay(p); st = await chat(p);
    ok(l.ask && !l.bubble && st.msgs.length === 2 && st.msgs[1].includes("The paralegal runs the search") && (await kept(p)).popMin === false, "clicking it opens the window again with the answer in it: " + JSON.stringify(st.msgs));
    await dela(p).locator(TA).focus();
    await p.keyboard.press("Escape");
    l = await lay(p);
    ok(!l.ask && l.bubble && !l.dot, "Esc minimizes the window (and the dot is gone once it was opened)");

    // ---------- "✦" on a step opens the popped-out chat, with the chip, and the step is marked ----------
    await dela(p).locator(stepSel(1) + " .gc-step-b").click();
    await dela(p).locator("#ew-ask.ew-pop").waitFor({ timeout: 10000 });
    await until(async () => (await chat(p)).chip !== "", 10000);
    st = await answered(3); l = await lay(p);
    ok(l.pop && l.ask && !l.bubble && st.tab === "true" && st.chip.startsWith("Step 2: Send the closing letter") && st.on === "step 2", "\"✦\" on step 2 opens the popped-out chat (it was minimized) with the chip, and the step is marked in the document: " + JSON.stringify({ chip: st.chip, on: st.on }));
    ok(l.doc.w > docked.doc.w + 300, "the document still has the full width behind it");
    await shot(p, null, "popped-step");

    // ---------- "New chat" in the title bar; the draft card's buttons side by side ----------
    ok(l.head.join("|") === "Ask Dela AI|New chat|Minimize|Dock" && (await inShadow(p, (r) => !r.querySelector("#gc-top").getClientRects().length)), "\"New chat\" is in the title bar and takes no line of its own: " + JSON.stringify(l.head));
    // A draft: the answers Dela AI offers are clicked until a draft card is there
    for (let i = 0; i < 4 && !(await chat(p)).cards.some((x) => x.status === "open"); i++) {
      const n = (await chat(p)).msgs.length;
      const skip = dela(p).locator("#gc-chat .gc-fix", { hasText: "Skip the questions" }).last();
      if (await skip.count()) await skip.click(); else { await dela(p).locator(TA).fill("Make it more specific"); await dela(p).getByRole("button", { name: "Send", exact: true }).click(); }
      await answered(n + 2);
    }
    st = await chat(p);
    const open1 = st.cards.filter((x) => x.status === "open").pop();
    ok(open1 && open1.buttons.includes("Add to playbook") && open1.buttons.includes("Change it"), "a draft card waits with \"Add to playbook\" and \"Change it\": " + JSON.stringify(open1 && open1.buttons));
    const side = await inShadow(p, (r, id) => { const cd = r.querySelector('.gc-card[data-draft="' + id + '"]'), a = cd.querySelector(".gc-add").getBoundingClientRect(), b = cd.querySelector(".gc-change").getBoundingClientRect(); return { sameLine: Math.abs(a.top - b.top) < 3, after: b.left >= a.right }; }, open1.id);
    ok(side.sameLine && side.after, "\"Add to playbook\" and \"Change it\" sit side by side: " + JSON.stringify(side));

    // ---------- The month's Dela AI actions are used up: the notice, with a draft waiting ----------
    mode = "used";
    await dela(p).locator(TA).fill("Add what done looks like");
    await dela(p).getByRole("button", { name: "Send", exact: true }).click();
    await dela(p).locator("#gc-say.gc-credits").waitFor({ timeout: 10000 });
    // The attorney side also gets the "Limit reached" box: it is closed
    const notNow = dela(p).getByRole("button", { name: "Not now", exact: true });
    if (await until(async () => (await notNow.count()) > 0, 3000)) await notNow.click();
    st = await inShadow(p, (r) => { const n = r.querySelector("#gc-say"); return { text: n.textContent, links: [...n.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")]) }; });
    ok(st.text === "You have used this month's included Dela AI actions. Add your own AI key in AI settings, or upgrade your plan. You can still add this draft to the playbook and edit by hand.", "with a draft waiting the notice adds \"You can still add this draft to the playbook and edit by hand.\": " + st.text);
    ok(st.links.length === 2 && st.links[0][0] === "AI settings" && /\?tab=ai$/.test(st.links[0][1]) && st.links[1][0] === "upgrade your plan" && /\?tab=(subscription|usage)$/.test(st.links[1][1]), "\"AI settings\" and \"upgrade your plan\" are links to the Settings and Subscription pages: " + JSON.stringify(st.links));
    ok(!(await dela(p).locator('.gc-card[data-draft="' + open1.id + '"] .gc-add').isDisabled()), "\"Add to playbook\" on the draft can still be clicked");
    await shot(p, "#ew-ask", "used-up-draft");

    // Without a draft waiting the sentence is not there
    mode = "";
    await dela(p).locator("#gc-new").click();
    await dela(p).locator(".gc-new-yes").click();
    ok(await until(async () => (await chat(p)).msgs.length === 0), "\"New chat\" and \"Clear it\" in the title bar empty the chat");
    mode = "used";
    await dela(p).locator(TA).fill("Who runs the search?");
    await dela(p).getByRole("button", { name: "Send", exact: true }).click();
    await dela(p).locator("#gc-say.gc-credits").waitFor({ timeout: 10000 });
    if (await until(async () => (await notNow.count()) > 0, 3000)) await notNow.click();
    st = await inShadow(p, (r) => r.querySelector("#gc-say").textContent);
    ok(st === "You have used this month's included Dela AI actions. Add your own AI key in AI settings, or upgrade your plan.", "with no draft waiting the notice is the usual one, without the sentence about the draft: " + st);
    mode = "";
    // The link goes to the Settings page
    await dela(p).locator("#gc-link-ai").click();
    ok(await until(async () => (await inShadow(p, (r) => !r.querySelector("#ew-ask") && [...r.querySelectorAll("h1")].some((x) => x.textContent === "Settings" || x.textContent === "AI settings"))), 10000), "\"AI settings\" opens the Settings page");
    await s.ctx.close();

    // ---------- "Dock": back in the right column, three columns again ----------
    s = await openDoc(); p = s.page;
    await p.evaluate(([k]) => localStorage.setItem(k, JSON.stringify({ pop: true })), [KEY]);
    await p.reload();
    await waitFor(p, "Confirm that the last invoice is paid.", 20000);
    await dela(p).locator("#ew-ask.ew-pop").waitFor({ timeout: 10000 });
    await dela(p).locator("#ew-pop-dock").click();
    await dela(p).locator("#ew-pop-out").waitFor({ timeout: 10000 });
    l = await lay(p);
    ok(!l.pop && l.inGrid && l.cols === 3 && l.ask.x > l.doc.r - 2 && Math.abs(l.doc.w - docked.doc.w) < 3 && !(await kept(p)).pop && !l.bubble, "\"Dock\" puts the card back in the right column: three columns as before: " + JSON.stringify({ cols: l.cols, doc: l.doc.w }));
    ok((await inShadow(p, (r) => r.activeElement && r.activeElement.id)) === "ew-pop-out", "the keyboard is on \"Pop out\" after \"Dock\"");

    // ---------- The score in short in the title bar ----------
    await sql("update feature_switches set state = 'everyone' where key in ('independent_review', 'independent_review_score'); select 1");
    await sql(`insert into person_review_auto (person_id, auto) values ('${ids.att}', true) on conflict (person_id) do update set auto = true; select 1`);
    await p.evaluate(([k]) => localStorage.setItem(k, JSON.stringify({ pop: true })), [KEY]);
    await p.reload();
    await waitFor(p, "Confirm that the last invoice is paid.", 20000);
    await dela(p).locator("#ew-ask.ew-pop").waitFor({ timeout: 10000 });
    ok(await until(async () => /^\d{1,3}\/100$/.test((await lay(p)).score), 40000), "with a review, the title bar shows the score in short: " + (await lay(p)).score);
    l = await lay(p);
    ok(l.head[0] === "Ask Dela AI" && l.head[1] === l.score && l.head.slice(-2).join("|") === "Minimize|Dock", "the title bar reads \"Ask Dela AI\", the score, \"Minimize\", \"Dock\": " + JSON.stringify(l.head));
    await shot(p, "#ew-ask", "popped-score");
    await sql("update feature_switches set state = 'off' where key in ('independent_review', 'independent_review_score'); select 1");
    await s.ctx.close();

    // ---------- A phone: no "Pop out", the full-screen sheet as before (even when a wider screen left it popped out) ----------
    s = await openDoc({ width: 393, height: 852 }); p = s.page;
    await p.evaluate(([k]) => localStorage.setItem(k, JSON.stringify({ pop: true, popMin: true })), [KEY]);
    await p.reload();
    await waitFor(p, "Confirm that the last invoice is paid.", 20000);
    await dela(p).locator("#ew-dock #ew-t-ask").click();
    await dela(p).locator("#ew-ask").waitFor({ timeout: 10000 });
    l = await lay(p);
    ok(!l.popOut && !l.pop && !l.bubble && l.inGrid && l.ask.x === 0 && l.ask.y === 0 && l.ask.w === l.vw && l.ask.h >= l.vh - 2, "on a phone there is no \"Pop out\" button and the chat is the full-screen sheet: " + JSON.stringify(l.ask));
    c = await compose(p);
    ok(c.beside && c.lines <= 1.2 && c.noteAbove, "the phone's message box is one line with \"Send\" beside it: " + JSON.stringify(c));
    await shot(p, null, "phone-sheet");

    console.log("\nAll " + passed + " checks passed.");
  } finally {
    for (const b of before) await sql("update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; select 1").catch(() => {});
    if (s) await s.ctx.close().catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
