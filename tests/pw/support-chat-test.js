// Fix (Stacey 2026-12-09): on a phone the website's HelpCrunch chat bubble and its "What's your question?" pop-up sat on
// DELA's bottom menu. On the DELA page, on a screen narrower than 900 pixels, the bubble is now hidden; "Chat with
// support" in More and on the Help page opens the chat, and closing the chat hides the bubble again. A wide screen keeps
// the bubble. HelpCrunch itself is not loaded here: a stand-in with the same names (window.HelpCrunch, a fixed box
// with the class helpcrunch-iframe-wrapper) takes its place.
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
// The stand-in chat: a 64 x 64 bubble with a pop-up in the bottom right corner; "openChat" makes it a large window,
// window.__hcClose() is the member closing it (it tells DELA through onChatClose unless told not to)
function fakeChat(late) {
  if (window.top !== window) return;
  window.__delaHcWait = 3000;
  window.__hc = { calls: [], on: {} };
  function chat(cmd, fn) {
    window.__hc.calls.push(cmd);
    var w = document.querySelector(".helpcrunch-iframe-wrapper");
    if (cmd.indexOf("on") === 0) window.__hc.on[cmd] = fn;
    if (cmd === "openChat" && w && !window.__hc.dead) { w.style.width = "380px"; w.style.height = "600px"; }
  }
  // late: HelpCrunch arrives 2.5 seconds after the page, as when the website's own footer loads it
  if (late) setTimeout(function () { window.HelpCrunch = chat; }, 2500); else window.HelpCrunch = chat;
  window.__hcClose = function (silent) {
    var w = document.querySelector(".helpcrunch-iframe-wrapper");
    w.style.width = "64px"; w.style.height = "64px";
    if (!silent && window.__hc.on.onChatClose) window.__hc.on.onChatClose();
  };
  window.__hcReply = function (n) { if (window.__hc.on.onNewUnreadChat) window.__hc.on.onNewUnreadChat({ unreadChats: n }); };
  document.addEventListener("DOMContentLoaded", function () {
    var w = document.createElement("div");
    w.className = "helpcrunch-iframe-wrapper";
    w.style.cssText = "position:fixed;right:16px;bottom:16px;width:64px;height:64px;z-index:2147483600;background:#8b2346";
    w.appendChild(document.createElement("iframe")).style.cssText = "width:100%;height:100%;border:0";
    document.body.appendChild(w);
  });
}
async function open(browser, uid, query, w, h, chat) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  if (chat) await ctx.addInitScript(fakeChat, chat === "late");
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
// Where the bubble is and whether it can be seen, and where the bottom menu starts
const where = (page) => page.evaluate(() => {
  const w = document.querySelector(".helpcrunch-iframe-wrapper"), r = w.getBoundingClientRect();
  const bar = document.querySelector(".dela-host").shadowRoot.querySelector(".nl-bar");
  return { shown: getComputedStyle(w).display !== "none" && r.width > 0, h: r.height, barTop: bar && bar.offsetHeight ? bar.getBoundingClientRect().top : null, calls: window.__hc.calls.slice() };
});
const FL = 5180;

(async () => {
  const browser = await chromium.launch();
  let s, p, t;
  const before = {};
  for (const r of await sql("select key, state from feature_switches where key in ('new_layout', 'profiles')")) before[r.key] = r.state;
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('new_layout', 'profiles'); select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${FL}, 'Cora Chat', '${FL}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'freelancer', 'fl_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${FL}, 'access' where not exists (select 1 from access_list where bd_member_id = ${FL} and channel = 'access' and revoked_at is null); select 1`);

    // ---------- A phone (390 x 844): the bubble is hidden and the chat opens from More ----------
    s = await open(browser, FL, "&tab=home", 390, 844, true); p = s.page;
    await p.waitForTimeout(1800);
    let w = await where(p);
    ok(w.barTop !== null, "phone: the bottom menu is there");
    ok(!w.shown, "phone: the chat bubble and its pop-up are hidden, so they do not cover the bottom menu");
    await dela(p).getByRole("button", { name: "More", exact: true }).click();
    t = await waitFor(p, "Chat with support");
    ok(t.includes("Help") && t.includes("Sign out"), "phone: More lists \"Chat with support\" with the other items");
    await dela(p).getByRole("button", { name: "Chat with support", exact: true }).click();
    await p.waitForTimeout(300);
    w = await where(p);
    ok(w.shown && w.h > 200 && w.calls.includes("openChat"), "phone: \"Chat with support\" closes More and opens the chat");
    ok(await p.evaluate(() => !document.querySelector(".dela-host").shadowRoot.querySelector(".nl-sheet")), "phone: the More menu is closed while the chat is open");
    await p.screenshot({ path: path.join(SHOTS, "support-chat-phone-open.png") });
    await p.evaluate(() => window.__hcClose());
    await p.waitForTimeout(300);
    ok(!(await where(p)).shown, "phone: closing the chat hides the bubble again");
    // When HelpCrunch does not say the chat closed, the page sees the window shrink back to the bubble
    await dela(p).getByRole("button", { name: "More", exact: true }).click();
    await dela(p).getByRole("button", { name: "Chat with support", exact: true }).click();
    await p.waitForTimeout(900);
    ok((await where(p)).shown, "phone: the chat opens a second time");
    await p.evaluate(() => window.__hcClose(true));
    await p.waitForTimeout(1600);
    ok(!(await where(p)).shown, "phone: the bubble hides again even when the chat does not say it closed");
    // An answer from the Team while the bubble is hidden: a dot on More and "New reply" in the menu
    await p.evaluate(() => window.__hcReply(1));
    await p.waitForTimeout(200);
    const dot = await p.evaluate(() => { const b = [...document.querySelector(".dela-host").shadowRoot.querySelectorAll(".nl-bar button")].pop(); return { cls: b.className, label: b.getAttribute("aria-label") }; });
    ok(dot.cls.includes("hc-new") && dot.label === "More, new reply from support", "phone: a reply from the Team puts a dot on More and says so to a screen reader");
    ok(!(await where(p)).shown, "phone: the reply does not bring the bubble back over the menu");
    await dela(p).getByRole("button", { name: "More, new reply from support", exact: true }).click();
    t = await waitFor(p, "New reply");
    ok(t.includes("Chat with support"), "phone: More shows \"New reply\" beside \"Chat with support\"");
    await dela(p).getByRole("button", { name: /Chat with support/ }).first().click();
    await p.waitForTimeout(300);
    ok((await where(p)).shown && !(await p.evaluate(() => [...document.querySelector(".dela-host").shadowRoot.querySelectorAll(".nl-bar button")].pop().className)).includes("hc-new"), "phone: opening the chat shows it and clears the dot");
    await p.evaluate(() => window.__hcClose());
    await p.waitForTimeout(300);
    // If the chat never opens (HelpCrunch did not answer), the bubble hides again after the wait (3 seconds in this test, a minute on the site)
    await p.evaluate(() => { window.__hc.dead = true; });
    await dela(p).getByRole("button", { name: "More", exact: true }).click();
    await dela(p).getByRole("button", { name: "Chat with support", exact: true }).click();
    await p.waitForTimeout(500);
    ok((await where(p)).shown, "phone: when the chat does not open, the bubble shows so the member can tap it");
    await p.waitForTimeout(3600);
    ok(!(await where(p)).shown, "phone: and it hides again when nobody opened the chat");
    await p.evaluate(() => { window.__hc.dead = false; });
    // The Help page has the same way in
    await p.goto(`${BASE}/page/DELA-App?uid=${FL}&plan=&tab=help`);
    t = await waitFor(p, "Chat with support", 12000);
    ok(t.includes("Opens a chat with the Lawfecta Team. Never type ID numbers, account numbers or passwords."), "phone: the Help page has \"Chat with support\" under More help");
    await p.waitForTimeout(600);
    ok(!(await where(p)).shown, "phone: the Help page also hides the bubble");
    await dela(p).getByRole("button", { name: /Chat with support/ }).first().click();
    await p.waitForTimeout(300);
    ok((await where(p)).shown, "phone: \"Chat with support\" on the Help page opens the chat");
    await p.screenshot({ path: path.join(SHOTS, "support-chat-phone-help.png") });
    await s.ctx.close();

    // ---------- A wide screen keeps the bubble ----------
    s = await open(browser, FL, "&tab=home", 1280, 900, true); p = s.page;
    await p.waitForTimeout(600);
    ok((await where(p)).shown, "wide screen: the chat bubble shows as before");
    await s.ctx.close();

    // ---------- HelpCrunch loads after DELA (the website's own footer) ----------
    s = await open(browser, FL, "&tab=home", 390, 844, "late"); p = s.page;
    await p.waitForTimeout(5000);
    ok(!(await where(p)).shown, "late chat: the bubble is hidden on a phone");
    await dela(p).getByRole("button", { name: "More", exact: true }).click();
    await dela(p).getByRole("button", { name: "Chat with support", exact: true }).click();
    await p.waitForTimeout(300);
    w = await where(p);
    ok(w.shown && w.calls.includes("onChatClose") && w.calls.includes("openChat"), "late chat: DELA listens to it and opens it");
    await p.evaluate(() => window.__hcClose());
    await p.waitForTimeout(300);
    ok(!(await where(p)).shown, "late chat: closing it hides the bubble again");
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
