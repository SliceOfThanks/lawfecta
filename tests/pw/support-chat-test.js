// Fix (Stacey 2026-12-09): on a phone the website's HelpCrunch chat bubble and its "What's your question?" pop-up sat on
// DELA's bottom menu. On the DELA page, on a screen narrower than 900 pixels, the bubble is now hidden; "Chat with
// support" in More and on the Help page opens the chat, and closing the chat hides the bubble again. A wide screen keeps
// the bubble. HelpCrunch itself is not loaded here: a stand-in takes its place, with HelpCrunch's own command names
// (openChat, onChatOpen, onChatClose, onNewUnreadChat) and page names in several shapes.
//   node tests/pw/support-chat-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
// The stand-in chat. o.shape: "wrapper" (a box with the class helpcrunch-iframe-wrapper, the default), "id" (a box whose
// only HelpCrunch name is its id), "iframe" (a plain box holding an iframe loaded from helpcrunch), "popup" (the wrapper
// plus a separate "What's your question?" box). o.events: openChat says onChatOpen, as the real HelpCrunch does;
// o.once: only the first time. o.tall: the closed bubble with its pop-up is 260 pixels tall. o.late: HelpCrunch and its
// bubble arrive 2.5 seconds after the page, as when the website's own footer loads them. o.wait: DELA's wait for a chat
// that never opens, in milliseconds (a minute when not given, as on the site).
// window.__hcClose(silent) is the member closing the chat; silent: HelpCrunch does not say so.
function fakeChat(o) {
  if (window.top !== window) return;
  o = o || {};
  window.__delaHcTest = true;
  if (o.wait) window.__delaHcWait = o.wait;
  if (o.none) window.__delaHcNone = o.none;
  window.__hc = { calls: [], on: {}, opens: 0 };
  var closedH = o.tall ? "260px" : "64px";
  function box() { return document.querySelector("[data-fake-chat]"); }
  function chat(cmd, fn) {
    window.__hc.calls.push(cmd);
    if (cmd.indexOf("on") === 0) window.__hc.on[cmd] = fn;
    // o.unread: a reply was waiting before the page opened, and HelpCrunch says so as soon as DELA listens
    if (cmd === "onNewUnreadChat" && o.unread) setTimeout(function () { fn({ unreadChats: o.unread }); }, 50);
    var w = box();
    if (cmd === "openChat" && w && !window.__hc.dead) {
      w.style.width = "380px"; w.style.height = "600px";
      window.__hc.opens++;
      if (o.events && (!o.once || window.__hc.opens === 1) && window.__hc.on.onChatOpen) window.__hc.on.onChatOpen();
    }
  }
  function bubble() {
    var w = document.createElement("div");
    w.setAttribute("data-fake-chat", "1");
    w.style.cssText = "position:fixed;right:16px;bottom:16px;width:64px;height:" + closedH + ";z-index:2147483600;background:#8b2346";
    var f = document.createElement("iframe");
    f.style.cssText = "width:100%;height:100%;border:0";
    if (o.shape === "id") w.id = "helpcrunch-container";
    else if (o.shape === "iframe") { f.src = "about:blank#helpcrunch"; f.setAttribute("src", "about:blank?helpcrunch"); w.style.background = "transparent"; f.style.background = "#8b2346"; }
    else w.className = "helpcrunch-iframe-wrapper";
    w.appendChild(f);
    document.body.appendChild(w);
    if (o.shape === "popup") {
      var pop = document.createElement("div");
      pop.className = "helpcrunch-proactive-message";
      pop.setAttribute("data-fake-pop", "1");
      pop.textContent = "What's your question?";
      pop.style.cssText = "position:fixed;right:90px;bottom:24px;width:220px;height:48px;z-index:2147483600;background:#8b2346;color:#fff";
      document.body.appendChild(pop);
    }
  }
  window.__hcClose = function (silent) {
    var w = box();
    w.style.width = "64px"; w.style.height = closedH;
    if (!silent && window.__hc.on.onChatClose) window.__hc.on.onChatClose();
  };
  // form: "detail" sends { detail: { unreadChats: n } }, "number" sends n itself
  window.__hcReply = function (n, form) { var f = window.__hc.on.onNewUnreadChat; if (f) f(form === "detail" ? { detail: { unreadChats: n } } : form === "number" ? n : { unreadChats: n }); };
  // The chat's page part arrives now (a slow connection). A chat that was asked to open opens, and says so.
  window.__hcArrive = function () {
    bubble();
    if (window.__hc.calls.indexOf("openChat") >= 0) { var w = box(); w.style.width = "380px"; w.style.height = "600px"; if (window.__hc.on.onChatOpen) window.__hc.on.onChatOpen(); }
  };
  // o.nobox: the HelpCrunch command is there but nothing of the chat comes (its service is down, blocked or slow)
  var make = o.nobox ? function () {} : bubble;
  // o.late "manual": HelpCrunch and its bubble arrive when the test calls window.__hcCome()
  if (o.late === "manual") window.__hcCome = function () { window.HelpCrunch = chat; make(); };
  else if (o.late) setTimeout(function () { window.HelpCrunch = chat; make(); }, o.late === true ? 2500 : o.late);
  else { window.HelpCrunch = chat; document.addEventListener("DOMContentLoaded", make); }
}
async function open(browser, uid, query, w, h, chat) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  if (chat) await ctx.addInitScript(fakeChat, chat === true ? {} : chat);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message + "\n" + e.stack); });
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); const f = u.pathname.split("@")[1].split("/").slice(1).join("/"); route.fulfill({ path: path.join(ROOT, f), contentType: f.endsWith(".png") ? "image/png" : "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${query || ""}`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(200);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2500));
}
// What can be seen of the stand-in: the chat box (and the separate pop-up when there is one)
const seen = (page) => page.evaluate(() => {
  const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return getComputedStyle(el).display !== "none" && r.width > 0 && r.height > 0; };
  const w = document.querySelector("[data-fake-chat]"), pop = document.querySelector("[data-fake-pop]");
  const f = w && w.querySelector("iframe");
  const bar = document.querySelector(".dela-host").shadowRoot.querySelector(".nl-bar");
  return { box: vis(w) && vis(f), pop: vis(pop), h: w ? w.getBoundingClientRect().height : 0, bar: !!(bar && bar.offsetHeight), calls: (window.__hc || { calls: [] }).calls.slice() };
});
// Waits until the chat is shown (true) or hidden (false), up to ms (2.5 seconds unless given)
async function bubble(page, shown, ms) {
  try {
    await page.waitForFunction((want) => {
      const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return getComputedStyle(el).display !== "none" && r.width > 0 && r.height > 0; };
      const w = document.querySelector("[data-fake-chat]");
      // Hidden counts only when the stand-in is on the page: a chat that never came is not "hidden"
      if (!want && !w) return false;
      return (vis(w) && vis(w.querySelector("iframe"))) === want;
    }, shown, { timeout: ms || 2500 });
    return true;
  } catch (e) { return false; }
}
// Waits until DELA has looked at the chat n more times (it looks every 0.7 seconds while the chat is open)
async function looks(page, n) {
  const from = await page.evaluate(() => window.__delaHcState.looks);
  await page.waitForFunction((x) => window.__delaHcState.looks >= x, from + n, { timeout: 15000 });
}
// Waits until DELA has seen the chat open
const sawOpen = (page) => page.waitForFunction(() => window.__delaHcState.seen, null, { timeout: 5000 });
const lastBar = (page) => page.evaluate(() => { const b = [...document.querySelector(".dela-host").shadowRoot.querySelectorAll(".nl-bar button")].pop(); return { cls: b.className, label: b.getAttribute("aria-label") }; });
const dotOn = async (page) => (await lastBar(page)).cls.includes("hc-new");
const REMIND = "Never type ID numbers, account numbers, health or biometric details, or logins or passwords.";
async function openFromMore(page, name) {
  await dela(page).getByRole("button", { name: name || "More", exact: true }).click();
  await dela(page).getByRole("button", { name: "Chat with support", exact: true }).click();
}
// While the chat is open it covers the phone screen, so a second tap is sent straight to the buttons (as a quick double tap would)
async function tapAgain(page) {
  await dela(page).getByRole("button", { name: "More", exact: true }).dispatchEvent("click");
  await dela(page).getByRole("button", { name: "Chat with support", exact: true }).dispatchEvent("click");
}
const FL = 5180, ATT = 5181;

(async () => {
  const browser = await chromium.launch();
  let s, p, t, w;
  const before = {};
  for (const r of await sql("select key, state from feature_switches where key in ('new_layout', 'profiles')")) before[r.key] = r.state;
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('new_layout', 'profiles'); select 1");
    for (const [bd, name] of [[FL, "Cora Chat"], [ATT, "Ada Chat"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    // Cora has both sides, Ada is an attorney only
    await sql(`select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'freelancer', 'fl_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'attorney', 'att_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_free', 'staff_grant'); select 1`);

    // ---------- A phone (390 x 844), HelpCrunch without its open event, the wait at its real minute ----------
    s = await open(browser, FL, "&tab=home", 390, 844, true); p = s.page;
    w = await seen(p);
    ok(w.bar, "phone: the bottom menu is there");
    ok(await bubble(p, false), "phone: the chat bubble is hidden, so it does not cover the bottom menu");
    await dela(p).getByRole("button", { name: "More", exact: true }).click();
    t = await waitFor(p, "Chat with support");
    ok(t.includes("Help") && t.includes("Sign out") && !t.includes(REMIND), "phone: More lists \"Chat with support\" as one line, like the other items (the reminder is on the Help page)");
    await dela(p).getByRole("button", { name: "Chat with support", exact: true }).click();
    ok(await bubble(p, true) && (await seen(p)).h > 300 && (await seen(p)).calls.includes("openChat"), "phone: \"Chat with support\" closes More and opens the chat");
    ok(await p.evaluate(() => !document.querySelector(".dela-host").shadowRoot.querySelector(".nl-sheet")), "phone: the More menu is closed while the chat is open");
    await p.screenshot({ path: path.join(SHOTS, "support-chat-phone-open.png") });
    await p.evaluate(() => window.__hcClose());
    ok(await bubble(p, false, 1000), "phone: closing the chat (HelpCrunch says so) hides the bubble within a second");
    await openFromMore(p);
    ok(await bubble(p, true), "phone: the chat opens a second time");
    await sawOpen(p);
    await p.evaluate(() => window.__hcClose(true));
    ok(await bubble(p, false, 2000), "phone: when HelpCrunch does not say the chat closed, the bubble still hides within 2 seconds (the window shrank)");
    // A tap on "Chat with support" while the chat is open keeps it open
    await openFromMore(p);
    ok(await bubble(p, true), "phone: open again");
    await sawOpen(p);
    const st1 = await p.evaluate(() => ({ since: window.__delaHcState.since, seen: window.__delaHcState.seen }));
    await tapAgain(p);
    await looks(p, 2);
    const st2 = await p.evaluate(() => ({ since: window.__delaHcState.since, seen: window.__delaHcState.seen }));
    ok((await seen(p)).box && st1.since === st2.since && st2.seen, "phone: \"Chat with support\" while the chat is open keeps it open, and what Dela AI saw of it is kept");
    // A reply that arrives while the chat is open was read there: no dot afterwards
    await p.evaluate(() => window.__hcReply(1));
    await p.evaluate(() => window.__hcClose());
    ok(await bubble(p, false, 1000), "phone: after two openings one close hides the bubble");
    await p.waitForTimeout(300);
    ok(!(await dotOn(p)), "phone: a reply read in the open chat leaves no dot on More");
    // An answer from the Team while the bubble is hidden: a dot on More and "New reply" in the menu
    await p.evaluate(() => window.__hcReply(1));
    await p.waitForFunction(() => [...document.querySelector(".dela-host").shadowRoot.querySelectorAll(".nl-bar button")].pop().classList.contains("hc-new"), null, { timeout: 4000 });
    ok((await lastBar(p)).label === "More, new reply from support", "phone: a reply from the Team puts a dot on More and says so to a screen reader");
    ok(await bubble(p, false), "phone: the reply does not bring the bubble back over the menu");
    await p.evaluate(() => window.__hcReply(0));
    await p.waitForTimeout(200);
    ok(!(await dotOn(p)) && (await lastBar(p)).label === "More", "phone: HelpCrunch saying there are no unread replies clears the dot");
    await p.evaluate(() => window.__hcReply(1, "detail"));
    await p.waitForTimeout(200);
    ok(await dotOn(p), "phone: a reply count sent inside \"detail\" also puts the dot on More");
    await p.evaluate(() => window.__hcReply(0, "number"));
    await p.waitForTimeout(200);
    ok(!(await dotOn(p)), "phone: a plain number 0 clears it");
    await p.evaluate(() => window.__hcReply(2, "number"));
    await p.waitForTimeout(200);
    ok(await dotOn(p), "phone: a plain number 2 puts it back");
    await dela(p).getByRole("button", { name: "More, new reply from support", exact: true }).click();
    t = await waitFor(p, "New reply");
    ok(t.includes("Chat with support"), "phone: More shows \"New reply\" beside \"Chat with support\"");
    // Replies that come and go while More is open change the open menu at once
    await p.evaluate(() => window.__hcReply(0));
    await p.waitForTimeout(300);
    t = await text(p);
    ok(t.includes("Chat with support") && !t.includes("New reply"), "phone: with More open, HelpCrunch saying all is read removes \"New reply\" from the open menu");
    await p.evaluate(() => window.__hcReply(1));
    t = await waitFor(p, "New reply", 3000);
    ok(t.includes("Sign out"), "phone: a reply that arrives while More is open shows \"New reply\" in the open menu");
    // The dot stays when the member switches to the other workspace (one support chat per person)
    const sw = dela(p).getByRole("button", { name: /^Switch to (attorney|freelancer) workspace$/ });
    const other = (await sw.innerText()).includes("attorney") ? "Attorney workspace" : "Freelancer workspace";
    await sw.click();
    await p.waitForTimeout(800);
    await dela(p).getByRole("button", { name: "More, new reply from support", exact: true }).click();
    t = await waitFor(p, other, 8000);
    ok(t.includes("New reply") && (await bubble(p, false)), "phone, both sides: after switching to the other workspace the dot and \"New reply\" are still there and the bubble still hidden");
    await dela(p).getByRole("button", { name: "Chat with support, new reply", exact: true }).click();
    ok(await bubble(p, true) && !(await dotOn(p)), "phone, both sides: \"Chat with support\" in the other workspace opens the chat and clears the dot");
    await p.evaluate(() => window.__hcClose());
    ok(await bubble(p, false, 1000), "phone, both sides: closed again");
    // The Help page has the same way in, with the reminder
    await p.goto(`${BASE}/page/DELA-App?uid=${FL}&plan=&tab=help`);
    t = await waitFor(p, "Chat with support", 12000);
    ok(t.includes("Opens a chat with the Lawfecta Team. " + REMIND), "phone: the Help page has \"Chat with support\" under More help, with the reminder");
    ok(await bubble(p, false), "phone: the Help page also hides the bubble");
    await dela(p).getByRole("button", { name: /Chat with support/ }).first().click();
    ok(await bubble(p, true), "phone: \"Chat with support\" on the Help page opens the chat");
    await p.screenshot({ path: path.join(SHOTS, "support-chat-phone-help.png") });
    await s.ctx.close();

    // ---------- HelpCrunch's own open event (first open only), a 260-pixel bubble with pop-up, a 3-second wait ----------
    s = await open(browser, FL, "&tab=home", 390, 844, { events: true, once: true, tall: true, wait: 3000 }); p = s.page;
    ok(await bubble(p, false), "events: the bubble and its 260-pixel pop-up are hidden on a phone");
    await openFromMore(p);
    ok(await bubble(p, true), "events: \"Chat with support\" opens the chat");
    const ev1 = await p.evaluate(() => window.__delaHcState.since);
    await tapAgain(p);
    await looks(p, 6); // 4.2 seconds of DELA's checks, past the 3-second wait
    ok(await p.evaluate((x) => window.__delaHcState.since === x && window.__delaHcState.open, ev1), "events: a second tap does not restart Dela AI's watch of the open chat");
    ok((await seen(p)).box, "events: a second tap while the chat is open, with no second open event, does not hide the chat after the wait");
    await p.evaluate(() => window.__hcClose(true));
    ok(await bubble(p, false, 2000), "events: closed without HelpCrunch saying so, the tall bubble still hides (the window shrank)");
    await openFromMore(p);
    ok(await bubble(p, true), "events: opens again");
    await sawOpen(p);
    // The keyboard makes the open chat shorter (600 to 340 pixels): it stays open
    await p.evaluate(() => { document.querySelector("[data-fake-chat]").style.height = "340px"; });
    await looks(p, 3);
    ok((await seen(p)).box, "events: an open chat made shorter by the keyboard (600 to 340 pixels) stays open");
    await p.evaluate(() => { document.querySelector("[data-fake-chat]").style.height = "600px"; });
    await p.evaluate(() => window.__hcClose());
    ok(await bubble(p, false, 1000), "events: closed with HelpCrunch saying so, the bubble hides within a second");
    await p.evaluate(() => { window.__hc.dead = true; });
    await openFromMore(p);
    ok(await bubble(p, true), "events: when the chat does not open, the bubble shows so the member can tap it");
    ok(await bubble(p, false, 5000), "events: and it hides again after the wait, although it is tall");
    await s.ctx.close();

    // ---------- Other HelpCrunch page names are hidden too ----------
    for (const shape of ["id", "iframe", "popup"]) {
      s = await open(browser, FL, "&tab=home", 390, 844, { shape }); p = s.page;
      await p.waitForTimeout(600);
      w = await seen(p);
      ok(!w.box && !w.pop, "phone, HelpCrunch named by " + (shape === "id" ? "its id only" : shape === "iframe" ? "its frame's address only" : "a separate \"What's your question?\" box") + ": nothing of the chat shows");
      ok(await p.evaluate(() => getComputedStyle(document.querySelector("[data-fake-chat]")).display === "none"), "phone, " + shape + ": the outer box itself is hidden");
      const mb = await dela(p).getByRole("button", { name: "More", exact: true }).boundingBox();
      await p.mouse.click(mb.x + mb.width / 2, mb.y + mb.height / 2);
      ok(await p.evaluate(() => !!document.querySelector(".dela-host").shadowRoot.querySelector(".nl-sheet")), "phone, " + shape + ": a tap on the spot of More reaches More");
      await p.keyboard.press("Escape");
      await openFromMore(p);
      ok(await bubble(p, true), "phone, " + shape + ": \"Chat with support\" shows it");
      await p.evaluate(() => window.__hcClose());
      ok(await bubble(p, false, 1000) && !(await seen(p)).pop, "phone, " + shape + ": and closing hides it again");
      await s.ctx.close();
    }

    // ---------- The width where the bottom menu starts: 899 hides, 900 shows ----------
    s = await open(browser, FL, "&tab=home", 899, 900, true); p = s.page;
    w = await seen(p);
    ok(w.bar && await bubble(p, false), "899 pixels wide: the bottom menu is there and the bubble is hidden");
    await p.setViewportSize({ width: 900, height: 900 });
    ok(await bubble(p, true) && !(await seen(p)).bar, "900 pixels wide: the sidebar is there and the bubble shows");
    await p.setViewportSize({ width: 899, height: 900 });
    ok(await bubble(p, false), "back to 899 pixels: hidden again");
    await s.ctx.close();

    // ---------- A wide screen keeps the bubble, and the Help page opens the chat ----------
    s = await open(browser, FL, "&tab=help", 1280, 900, true); p = s.page;
    ok(await bubble(p, true), "wide screen: the chat bubble shows as before");
    t = await waitFor(p, "Chat with support", 12000);
    await dela(p).getByRole("button", { name: /Chat with support/ }).first().click();
    ok(await bubble(p, true) && (await seen(p)).h > 300, "wide screen: \"Chat with support\" on the Help page opens the chat");
    await p.evaluate(() => window.__hcClose());
    await p.waitForTimeout(1600);
    ok((await seen(p)).box && (await seen(p)).h < 100, "wide screen: after the chat closes the bubble is still there");
    // Closed without HelpCrunch saying so: DELA sees the window shrink, so a reply still puts the dot on More at phone width
    await dela(p).getByRole("button", { name: /Chat with support/ }).first().click();
    await sawOpen(p);
    await p.evaluate(() => window.__hcClose(true));
    await p.waitForFunction(() => !window.__delaHcState.open, null, { timeout: 4000 });
    await p.evaluate(() => window.__hcReply(1));
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForFunction(() => { const b = document.querySelector(".dela-host").shadowRoot.querySelectorAll(".nl-bar button"); return b.length && b[b.length - 1].classList.contains("hc-new"); }, null, { timeout: 6000 }).catch(() => null);
    ok(await dotOn(p) && await bubble(p, false), "wide screen: a chat closed without HelpCrunch saying so is seen as closed, so a reply gives the dot and the bubble hides when the window narrows");
    await s.ctx.close();

    // ---------- An attorney on a phone ----------
    s = await open(browser, ATT, "&tab=home", 390, 844, true); p = s.page;
    ok(await bubble(p, false), "attorney phone: the bubble is hidden");
    await dela(p).getByRole("button", { name: "More", exact: true }).click();
    t = await waitFor(p, "Attorney workspace");
    ok(t.includes("Chat with support"), "attorney phone: More has \"Chat with support\"");
    await dela(p).getByRole("button", { name: "Chat with support", exact: true }).click();
    ok(await bubble(p, true), "attorney phone: it opens the chat");
    await p.evaluate(() => window.__hcClose());
    ok(await bubble(p, false, 1000), "attorney phone: closing hides the bubble again");
    await s.ctx.close();

    // ---------- HelpCrunch loads after DELA (the website's own footer), on the Help page ----------
    s = await open(browser, FL, "&tab=help", 390, 844, { late: "manual" }); p = s.page;
    t = await waitFor(p, "Contact the Lawfecta Team", 12000);
    ok(!t.includes("Chat with support"), "late chat: before the chat arrives, the Help page has no \"Chat with support\"");
    await p.evaluate(() => window.__hcCome());
    t = await waitFor(p, "Chat with support", 12000);
    ok(t.includes("Opens a chat with the Lawfecta Team."), "late chat: \"Chat with support\" appears on the Help page once the chat arrives");
    ok(await bubble(p, false), "late chat: the bubble is hidden on a phone");
    await dela(p).getByRole("button", { name: /Chat with support/ }).first().click();
    ok(await bubble(p, true) && (await seen(p)).calls.includes("onChatClose") && (await seen(p)).calls.includes("openChat"), "late chat: Dela AI listens to it and opens it");
    await p.evaluate(() => window.__hcClose());
    ok(await bubble(p, false, 1000), "late chat: closing it hides the bubble again");
    await s.ctx.close();

    // ---------- HelpCrunch arrives after 10 seconds (a slow phone connection) ----------
    s = await open(browser, FL, "&tab=help", 390, 844, { late: 10500 }); p = s.page;
    t = await waitFor(p, "Contact the Lawfecta Team", 9000);
    ok(!t.includes("Chat with support"), "very late chat: before it arrives, no \"Chat with support\"");
    t = await waitFor(p, "Chat with support", 16000);
    ok(t.includes("Opens a chat with the Lawfecta Team."), "very late chat: after 10 seconds the Help page shows \"Chat with support\"");
    ok(await bubble(p, false) && (await seen(p)).calls.includes("onNewUnreadChat"), "very late chat: the bubble is hidden and Dela AI listens for replies");
    await p.evaluate(() => window.__hcReply(1));
    await p.waitForTimeout(200);
    ok(await dotOn(p), "very late chat: a reply puts the dot on More");
    await s.ctx.close();

    // ---------- A HelpCrunch-named box inside the same page box as DELA never hides DELA ----------
    s = await open(browser, FL, "&tab=home", 390, 844, true); p = s.page;
    // Placed once DELA has drawn itself (DELA empties its own box when it starts); a new box on the page makes DELA look again
    await p.evaluate(() => {
      let top = document.querySelector(".dela-host"); while (top.parentElement && top.parentElement !== document.body) top = top.parentElement;
      const x = document.createElement("span"); x.className = "helpcrunch-badge"; top.appendChild(x);
      const nudge = document.createElement("div"); document.body.appendChild(nudge); setTimeout(() => nudge.remove(), 50);
    });
    await p.waitForTimeout(800);
    ok(await p.evaluate(() => { const h = document.querySelector(".dela-host"); let el = h; while (el && el !== document.body) { if (getComputedStyle(el).display === "none" || el.hasAttribute("data-dela-hc")) return false; el = el.parentElement; } return h.getBoundingClientRect().height > 300; }), "phone: a HelpCrunch box inside Dela AI's own page box does not hide Dela AI");
    ok(await p.evaluate(() => { const x = document.querySelector(".helpcrunch-badge"); return x.hasAttribute("data-dela-hc") && getComputedStyle(x).display === "none"; }), "phone: Dela AI did look at that box: the HelpCrunch item itself is marked and hidden");
    await dela(p).getByRole("button", { name: "More", exact: true }).click();
    t = await waitFor(p, "Sign out");
    ok(t.includes("Chat with support"), "phone: the bottom menu still works and More opens");
    await s.ctx.close();

    // ---------- A HelpCrunch frame inside a website box that holds other content (a footer) ----------
    s = await open(browser, FL, "&tab=home", 390, 844, true); p = s.page;
    await p.evaluate(() => {
      const foot = document.createElement("footer"); foot.setAttribute("data-site-foot", "1");
      const words = document.createElement("p"); words.textContent = "Lawfecta footer links"; foot.appendChild(words);
      const holder = document.createElement("div"); const f = document.createElement("iframe"); f.setAttribute("src", "about:blank?helpcrunch"); holder.appendChild(f); foot.appendChild(holder);
      document.body.appendChild(foot);
    });
    await p.waitForTimeout(800);
    ok(await p.evaluate(() => { const foot = document.querySelector("[data-site-foot]"); const r = foot.querySelector("p").getBoundingClientRect(); return getComputedStyle(foot).display !== "none" && r.height > 0 && !foot.hasAttribute("data-dela-hc"); }), "phone: a website box holding a HelpCrunch frame and other content stays visible");
    ok(await p.evaluate(() => getComputedStyle(document.querySelector("[data-site-foot] div")).display === "none"), "phone: only the box holding nothing but the HelpCrunch frame is hidden");
    await s.ctx.close();

    // ---------- HelpCrunch is down: the command is there, nothing of the chat ever comes ----------
    s = await open(browser, FL, "&tab=home", 390, 844, { nobox: true, none: 2000 }); p = s.page;
    await openFromMore(p);
    t = await waitFor(p, "The chat could not open just now.", 8000);
    ok(t.includes("Open Help, then \"Contact the Lawfecta Team\"."), "chat down: \"Chat with support\" says the chat could not open and points to the contact form");
    // The chat was only slow: it arrives after the message and opens the chat it was asked for, so DELA shows it
    await p.evaluate(() => window.__hcArrive());
    ok(await bubble(p, true, 2500) && (await seen(p)).h > 300, "slow chat: a chat that arrives after the message is shown, not left open where it cannot be seen");
    await p.evaluate(() => window.__hcClose());
    ok(await bubble(p, false, 1000), "slow chat: closing it hides the bubble again");
    await s.ctx.close();

    // ---------- The chat arrives after DELA's wait (a minute on the site, 3 seconds here): it stays hidden ----------
    s = await open(browser, FL, "&tab=home", 390, 844, { nobox: true, none: 1500, wait: 3000 }); p = s.page;
    await openFromMore(p);
    await waitFor(p, "The chat could not open just now.", 8000);
    await p.waitForTimeout(3500);
    await p.evaluate(() => window.__hcArrive());
    await p.waitForTimeout(1000);
    ok(await bubble(p, false), "very slow chat: a chat that arrives after the wait stays hidden, so a late pop-up never covers the menu");
    await s.ctx.close();

    // ---------- A reply that was waiting before the page opened ----------
    s = await open(browser, FL, "&tab=home", 390, 844, { unread: 1 }); p = s.page;
    await p.waitForFunction(() => [...document.querySelector(".dela-host").shadowRoot.querySelectorAll(".nl-bar button")].pop().classList.contains("hc-new"), null, { timeout: 5000 });
    ok(await bubble(p, false), "waiting reply: when HelpCrunch says a reply is waiting as the page opens, More gets the dot and the bubble stays hidden");
    await s.ctx.close();

    // ---------- No chat on the page: no "Chat with support" ----------
    s = await open(browser, FL, "&tab=home", 390, 844, false); p = s.page;
    await dela(p).getByRole("button", { name: "More", exact: true }).click();
    t = await waitFor(p, "Sign out");
    ok(!t.includes("Chat with support"), "phone without HelpCrunch: More has no \"Chat with support\"");
    await s.ctx.close();
    console.log("\nALL " + passed + " SUPPORT CHAT CHECKS PASSED");
  } catch (e) {
    console.error(e.message || e);
    process.exitCode = 1;
  } finally {
    for (const k of Object.keys(before)) await sql(`update feature_switches set state = '${before[k]}' where key = '${k}'`).catch(() => null);
    await browser.close();
  }
})();
