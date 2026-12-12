// Browser test of step 119h: the document page on a phone, on a tablet-size screen and on a wide screen.
// The layout follows the screen (a page drawn wide and then made narrow draws itself again, and typed text stays);
// on a phone the header is two short rows, the formatting bar scrolls inside itself, "Outline" and "Ask Dela AI" are
// two buttons at the bottom that open full-screen sheets, and "Delegate" is in "More"; the plan banner and the
// website's "Support" side tab are off the document page and back on every other page; on a wide screen both parts
// are on until the person turns one off; a click in the outline never moves the document out of its column.
// Real widgets, api and database (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/doc-phone-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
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
const ATT = 5590;
const PHONE = devices["iPhone 13"];

// The website's "Support" side tab (its feedback button) is on every page of the website, outside Dela AI
const SUPPORT_TAB = () => { const add = () => { if (document.querySelector("ubdiv")) return; const t = document.createElement("ubdiv"); t.id = "site-support-tab"; t.textContent = "Support"; t.style.cssText = "position:fixed;right:0;top:45%;z-index:999;background:#333;color:#fff;padding:6px 10px"; document.body.appendChild(t); }; if (document.body) add(); else document.addEventListener("DOMContentLoaded", add); };

async function open(browser, opts, query) {
  const ctx = await browser.newContext(Object.assign({ acceptDownloads: true }, opts));
  await ctx.addInitScript(SUPPORT_TAB);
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
// The document page, drawn: the header is there and the layout has settled
async function docReady(page) {
  await dela(page).locator(".dp-page").waitFor({ timeout: 15000 });
  await dela(page).locator("#ew-head").waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
}
const layout = (page) => inShadow(page, (r) => {
  const box = (q) => { const el = r.querySelector(q); if (!el || !el.getClientRects().length) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
  return { grid: r.querySelector("#ew-grid").className, outline: box("#ew-outline"), doc: box("#ew-grid > .dp-wrap"), ask: box("#ew-ask"), bar: box("#ew-toolbar"), dock: box("#ew-dock"), head: box("#ew-head"),
    pressed: [].map.call(r.querySelectorAll(".ew-tog, .ew-dock-b"), (b) => b.textContent + "=" + b.getAttribute("aria-pressed")).join(","), vw: window.innerWidth, vh: window.innerHeight, y: Math.round(window.scrollY),
    lock: document.documentElement.classList.contains("dela-ew-lock") };
});
const STEP = (t) => ({ text: t, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } });
const BODY = (title) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close every matter the same way so nothing is left open.", scope: "Every matter that ends.", trigger: "The final invoice is paid.", before_you_start: ["Access to Clio"],
  steps: [STEP("Check the trust balance."), STEP("Send the closing letter."), STEP("Archive the file."), STEP("Mark the matter closed in Clio."), STEP("Send the client survey."), STEP("File the engagement letter.")],
  timing: "Within two business days.", quality_check: ["The letter is in the file"], done_when: "The matter is closed in Clio.", related_links: [{ name: "Closing letter template", url: "https://example.com/template" }] });

(async () => {
  const browser = await chromium.launch();
  let s, p, st;
  // Fixed stays fixed: this test once left its switches on, and the next test in the run opened a different Library.
  const was0 = await sql("select key, state from feature_switches");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('playbook_library', 'ai_generation', 'document_standard', 'library_workspace', 'new_layout', 'dela_workspace_v2', 'document_editor_v2', 'document_editor_tools', 'editor_workspace', 'handoff_kit', 'flex_gigs'); select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Pia Phone', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_pro', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    const make = async (key, title) => {
      const had = (await sql(`select id from playbooks where request_id = '${key}'`))[0];
      if (had) return had.id;
      const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle) values ('${ids.org}', '${title}', 'draft', 1, 80, '${key}', '${ids.att}', 'sop', 'INT') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '${JSON.stringify(BODY(title)).replace(/'/g, "''")}', '${ids.att}'); select 1`);
      return pb;
    };
    const A = await make("phone-doc-a", "Close a matter and tell the client it is closed");
    const B = await make("phone-doc-b", "Second phone document");
    const docUrl = (id) => "&tab=library&pb=" + id;

    // ---------- A phone (iPhone 13): the page is never wider than the screen ----------
    s = await open(browser, PHONE, docUrl(A)); p = s.page;
    await docReady(p);
    st = await layout(p);
    ok(/\bphone\b/.test(st.grid) && st.dock && !st.outline && !st.ask, "on a phone the document comes first, with a bar at the bottom and both parts closed: " + st.grid);
    ok(await fits(p) && st.bar && st.bar.r <= st.vw && st.bar.l >= 0, "on a phone the page is not wider than the screen, with the formatting bar showing: " + JSON.stringify(st.bar));
    await dela(p).locator(".dp-page .dp-sec .dp-t.rich").first().click();
    await p.waitForTimeout(400);
    st = await inShadow(p, (r) => { const tb = r.querySelector("#ew-toolbar"), b = tb.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right), inner: tb.scrollWidth, own: tb.clientWidth, flow: getComputedStyle(tb).overflowX, wrap: getComputedStyle(tb).flexWrap, vw: window.innerWidth, tools: tb.querySelectorAll("button").length }; });
    ok(await fits(p) && st.right <= st.vw && st.h <= 64 && st.wrap === "nowrap" && st.flow === "auto" && st.tools >= 6, "with the cursor in the text, the formatting bar is one row that scrolls sideways inside itself and the page still fits: " + JSON.stringify(st));
    await p.evaluate(() => window.scrollTo(0, 700));
    await p.waitForTimeout(300);
    st = await layout(p);
    ok(st.y > 300 && st.bar.t >= 0 && st.bar.t <= 4 && await fits(p), "scrolled down, the formatting bar stays at the top of the screen: " + JSON.stringify(st.bar));
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);

    // The header is two short rows, and the document starts near the top
    st = await inShadow(p, (r) => {
      const box = (el) => { const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), h: Math.round(b.height) }; };
      const head = r.querySelector("#ew-head"), title = r.querySelector("#ew-title"), row1 = r.querySelector("#ew-head .ew-head-top"), row2 = r.querySelector("#ew-head .ew-head-row2");
      const h1 = r.querySelector(".dp-page .dp-title") || r.querySelector(".dp-page h1"), first = r.querySelector(".dp-page .dp-sec .dp-h");
      const names = [].filter.call(row1.querySelectorAll("button"), (b) => !b.closest("#ew-more-menu")).map((b) => b.getAttribute("aria-label") || b.textContent).join("|");
      return { head: box(head), row1: box(row1), row2: box(row2), names, cut: title.scrollWidth > title.clientWidth, lines: Math.round(title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight)), flow: getComputedStyle(title).textOverflow,
        row2Text: row2.innerText.replace(/\s+/g, " ").trim(), h1: box(h1), first: first.textContent, firstBox: box(first), dock: box(r.querySelector("#ew-dock")), vh: window.innerHeight,
        stage: (r.querySelector("#ew-stage1") || {}).textContent, stages: !!r.querySelector("#ew-stages"), pill: !!r.querySelector("#ew-stage-pill"), full: !!r.querySelector("#ew-t-full"), note: (r.querySelector(".notice.ew-line") || { innerText: "" }).innerText.trim(), noteH: r.querySelector(".notice.ew-line") ? Math.round(r.querySelector(".notice.ew-line").getBoundingClientRect().height) : 0 };
    });
    ok(st.names === "Back to the Library|Save|More" && st.cut && st.lines === 1 && st.flow === "ellipsis" && st.row1.h <= 60, "row 1 of the header: the back arrow, the title on one line cut with \"...\", \"Save\" and \"More\": " + JSON.stringify([st.names, st.row1]));
    ok(st.row2Text.startsWith("Draft Saved") && st.row2.h <= 44 && st.head.h <= 120, "row 2 of the header: the status and \"Saved\" (and the area when the document has one): " + JSON.stringify([st.row2Text, st.head]));
    ok(st.stage === "Step 1 of 4: Build" && !st.stages && !st.pill && !st.full, "the stage is one short line, \"Step 1 of 4: Build\", with no \"Build stage\" pill and no \"Full screen\": " + st.stage);
    ok(st.note === "Draft, not approved. Not in use yet." && st.noteH <= 40, "the draft notice is one small line: " + st.note + " (" + st.noteH + " pixels)");
    ok(st.h1.t > 0 && st.h1.t < st.vh * 0.72 && st.h1.t < st.dock.t - 40, "the document's first heading is in view, under the line that says what to do next and above the bar at the bottom: " + JSON.stringify([st.h1, st.dock, st.vh]));
    await p.screenshot({ path: path.join(SHOTS, "119h-phone-document.png") });

    // ---------- "Ask Dela AI": a sheet that covers the screen ----------
    await p.evaluate(() => window.scrollTo(0, 420));
    await p.waitForTimeout(300);
    const y0 = (await layout(p)).y;
    ok((await inShadow(p, (r) => r.querySelector("#ew-t-ask").textContent)) === "Ask Dela AI", "the bar at the bottom has \"Outline\" and \"Ask Dela AI\"");
    await dela(p).locator("#ew-t-ask").click();
    await dela(p).locator("#ew-ask").waitFor();
    await p.waitForTimeout(300);
    st = await inShadow(p, (r) => {
      const pane = r.querySelector("#ew-ask").getBoundingClientRect(), send = [].find.call(r.querySelectorAll("#ew-askbody .composer button"), (b) => b.textContent === "Send").getBoundingClientRect(), close = r.querySelector("#ew-ask .ew-close").getBoundingClientRect();
      const top = r.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2), low = r.elementFromPoint(20, window.innerHeight - 6);
      return { l: Math.round(pane.left), t: Math.round(pane.top), w: Math.round(pane.width), h: Math.round(pane.height), vw: window.innerWidth, vh: window.innerHeight, sendB: Math.round(send.bottom), sendT: Math.round(send.top), closeR: Math.round(close.right), closeT: Math.round(close.top),
        over: !!(top && top.closest("#ew-ask")) && !!(low && low.closest("#ew-ask")), tabs: [].map.call(r.querySelectorAll("#ew-ask [role=tab]"), (b) => b.firstChild.textContent).join("|"), lock: document.documentElement.classList.contains("dela-ew-lock"), flow: getComputedStyle(document.documentElement).overflowY, focus: (r.activeElement || {}).textContent };
    });
    ok(st.l === 0 && st.t === 0 && st.w === st.vw && st.h >= st.vh - 1 && st.over, "\"Ask Dela AI\" opens a sheet that covers the screen: " + JSON.stringify(st));
    ok(st.sendT > 0 && st.sendB <= st.vh && st.tabs === "Chat|AI review|Checklist|Delegate", "the sheet keeps the tabs, and \"Send\" is on the screen (an empty chat has its message box near the top): " + JSON.stringify([st.sendT, st.sendB, st.vh, st.tabs]));
    ok(st.closeT < 40 && st.closeR > st.vw - 40 && st.focus === "Close", "\"Close\" is at the top right of the sheet, and the keyboard starts there");
    ok(st.lock && st.flow === "hidden" && await fits(p), "the page behind the sheet does not scroll");
    await dela(p).locator('#ew-askbody textarea[aria-label="Message about this document"]').fill("Who sends the closing letter?");
    await p.screenshot({ path: path.join(SHOTS, "119h-phone-ask.png") });
    await dela(p).locator("#ew-ask .ew-close").click();
    await p.waitForTimeout(300);
    st = await layout(p);
    ok(!st.ask && !st.lock && Math.abs(st.y - y0) <= 2 && st.pressed === "Outline=false,Ask Dela AI=false", "\"Close\" returns to the document at the same place: " + JSON.stringify([st.y, y0, st.pressed]));
    await dela(p).locator("#ew-t-ask").click();
    ok(await dela(p).locator('#ew-askbody textarea[aria-label="Message about this document"]').inputValue() === "Who sends the closing letter?", "a message being typed is still in the sheet when it is opened again");
    await dela(p).locator('#ew-askbody textarea[aria-label="Message about this document"]').fill("");
    await dela(p).locator("#ew-ask .ew-close").click();

    // ---------- "Outline": a tap on a heading closes the sheet and goes there ----------
    await dela(p).locator("#ew-t-outline").click();
    await dela(p).locator("#ew-outline").waitFor();
    st = await inShadow(p, (r) => { const b = r.querySelector("#ew-outline").getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), vw: window.innerWidth, vh: window.innerHeight, close: r.querySelector("#ew-outline .ew-close").getClientRects().length > 0, lock: document.documentElement.classList.contains("dela-ew-lock"), links: [].map.call(r.querySelectorAll("#ew-outline .ew-name"), (x) => x.textContent) }; });
    ok(st.l === 0 && st.t === 0 && st.w === st.vw && st.h >= st.vh - 1 && st.close && st.lock && st.links.includes("Timing") && st.links.includes("Related documents and links"), "\"Outline\" opens a sheet that covers the screen, with \"Close\" and the document's sections: " + st.links.join("|"));
    await p.screenshot({ path: path.join(SHOTS, "119h-phone-outline.png") });
    await dela(p).locator("#ew-outline .ew-link", { hasText: "Timing" }).click();
    await p.waitForTimeout(500);
    st = await inShadow(p, (r) => { const hd = [].filter.call(r.querySelectorAll(".dp-page .dp-h"), (x) => x.textContent === "Timing")[0].getBoundingClientRect(), tb = r.querySelector("#ew-toolbar").getBoundingClientRect(), dk = r.querySelector("#ew-dock").getBoundingClientRect();
      return { outline: !!r.querySelector("#ew-outline"), top: Math.round(hd.top), bar: Math.round(tb.bottom), dock: Math.round(dk.top), lock: document.documentElement.classList.contains("dela-ew-lock"), focus: (r.activeElement || {}).textContent }; });
    ok(!st.outline && !st.lock && st.top >= st.bar - 1 && st.top < st.dock - 20 && st.focus === "Timing" && await fits(p), "a tap on \"Timing\" closes the sheet and shows that heading, under the formatting bar: " + JSON.stringify(st));

    // ---------- "Post a Flex Gig" is in "More" on a phone, and opens the sheet on the "Delegate" tab ----------
    await p.evaluate(() => window.scrollTo(0, 0));
    st = await inShadow(p, (r) => ({ head: !!r.querySelector("#ew-head #dp-open-delegate"), menu: [].map.call(r.querySelectorAll("#ew-more-menu .ew-menu-i"), (b) => b.textContent) }));
    ok(!st.head && st.menu[0] === "Post a Flex Gig" && st.menu.indexOf("Delegate") < 0, "on a phone \"Post a Flex Gig\" is not in the header: it is the first choice in \"More\": " + st.menu.slice(0, 3).join("|"));
    await dela(p).locator("#ew-more").click();
    await dela(p).locator("#ew-more-delegate").click();
    await p.waitForTimeout(400);
    st = await inShadow(p, (r) => { const a = r.querySelector("#ew-ask"), t = r.querySelector("#ew-tab-delegate"), b = a ? a.getBoundingClientRect() : null, bar = a ? a.querySelector(".ew-tabs") : null;
      return { sheet: !!a && Math.round(b.width) >= window.innerWidth - 2 && Math.round(b.top) <= 1, on: t ? t.getAttribute("aria-selected") : "", body: !!r.querySelector("#ew-askbody #ew-delegate"), panel: !!r.querySelector("#dp-panel"), tabsFit: !!bar && bar.scrollWidth <= bar.clientWidth + 1,
        tabs: a ? [].map.call(a.querySelectorAll(".ew-tab"), (x) => x.firstChild.textContent).join("|") : "" }; });
    ok(st.sheet && st.on === "true" && st.body && !st.panel && st.tabs === "Chat|AI review|Checklist|Delegate" && await fits(p), "\"Post a Flex Gig\" in \"More\" opens the \"Ask Dela AI\" sheet on the \"Delegate\" tab, not a panel: " + JSON.stringify(st));
    ok(st.tabsFit, "the four tabs fit a phone's width");
    await p.screenshot({ path: path.join(SHOTS, "phone-delegate-tab.png") });
    await dela(p).locator("#ew-ask .ew-close").click();
    await s.ctx.close();

    // ---------- The plan banner and the "Support" side tab: off the document page, back everywhere else ----------
    await sql(`insert into quota_usage (person_id, side, feature_key, period_start, used) select id, 'attorney', 'ai.runs', dela_period_start('month'), 100000 from people where bd_member_id = ${ATT} on conflict (person_id, side, feature_key, period_start) do update set used = 100000; select 1`);
    const hidden = (page) => inShadow(page, (r) => { const b = r.querySelector(".limit-banner"), t = document.querySelector("#site-support-tab"); return { banner: b ? b.getClientRects().length > 0 : null, words: b ? b.textContent.slice(0, 60) : "", tab: t ? t.getClientRects().length > 0 : null }; });
    for (const size of [["a phone", PHONE], ["a wide screen", { viewport: { width: 1400, height: 900 } }]]) {
      s = await open(browser, size[1], docUrl(A)); p = s.page;
      await docReady(p);
      await p.waitForFunction(() => !!document.querySelector(".dela-host").shadowRoot.querySelector(".limit-banner"), null, { timeout: 15000 });
      st = await hidden(p);
      ok(st.banner === false && st.tab === false && /Dela AI actions|limit of your plan/.test(st.words), "on " + size[0] + " the plan banner and the \"Support\" tab do not show on the document page: " + JSON.stringify(st));
      await inShadow(p, (r) => r.querySelector("#ew-head .ew-head-top button").click());
      await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot; return !r.querySelector("#ew-head") && !!r.querySelector(".limit-banner"); }, null, { timeout: 15000 });
      await p.waitForTimeout(300);
      st = await hidden(p);
      ok(st.banner === true && st.tab === true, "back on the Library list both show again: " + JSON.stringify(st));
      await s.ctx.close();
    }
    // Leaving the document by the menu (not by the back button) brings them back too
    s = await open(browser, { viewport: { width: 1400, height: 900 } }, docUrl(A)); p = s.page;
    await docReady(p);
    await dela(p).getByRole("button", { name: "Home", exact: true }).first().click();
    await p.waitForFunction(() => !!document.querySelector(".dela-host").shadowRoot.querySelector(".limit-banner"), null, { timeout: 15000 });
    await p.waitForTimeout(300);
    st = await hidden(p);
    ok(st.banner === true && st.tab === true && !(await p.evaluate(() => document.documentElement.classList.contains("dela-ew-doc") || document.documentElement.classList.contains("dela-hc-doc"))), "after going to Home from an open document, the banner and the \"Support\" tab are back: " + JSON.stringify(st));
    await s.ctx.close();
    await sql(`delete from quota_usage where feature_key = 'ai.runs' and person_id = (select id from people where bd_member_id = ${ATT}); select 1`);

    // ---------- A wide screen: both parts on until the person turns one off ----------
    s = await open(browser, { viewport: { width: 1400, height: 900 } }, docUrl(A)); p = s.page;
    await docReady(p);
    st = await layout(p);
    ok(st.grid === "ew-grid o a" && st.outline && st.ask && st.pressed === "Outline=true,Ask Dela AI=true,Full screen=false" && !st.dock, "on a wide screen a document opens with \"Outline\" and \"Ask Dela AI\" both on: " + st.pressed);
    ok(await inShadow(p, (r) => !!r.querySelector("#ew-head #dp-open-delegate") && !r.querySelector("#ew-more-delegate") && r.querySelector("#ew-head #dp-open-delegate").textContent === "Post a Flex Gig"), "on a wide screen \"Post a Flex Gig\" is in the header, not in \"More\"");
    await dela(p).locator("#ew-t-outline").click();
    st = await layout(p);
    ok(st.grid === "ew-grid a" && !st.outline && st.ask && await p.evaluate(() => localStorage.getItem("dela_editor_layout3")) === "{\"outline\":false,\"ask\":true,\"tablet\":\"\",\"fold\":false,\"askW\":0}", "\"Outline\" turns the outline off and the browser remembers it");
    await p.reload();
    await docReady(p);
    st = await layout(p);
    ok(st.grid === "ew-grid a" && !st.outline && st.ask, "after the page is loaded again the outline is still off and \"Ask Dela AI\" still on: " + st.pressed);
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=${docUrl(B)}`);
    await docReady(p);
    st = await layout(p);
    ok((await text(p)).includes("Second phone document") && st.grid === "ew-grid a" && !st.outline && st.ask, "the next document opens the same way: outline off, \"Ask Dela AI\" on");
    await dela(p).locator("#ew-t-outline").click();
    await dela(p).locator("#ew-t-ask").click();
    st = await layout(p);
    ok(st.grid === "ew-grid o" && st.outline && !st.ask && st.pressed === "Outline=true,Ask Dela AI=false,Full screen=false", "each button turns its own part on or off: " + st.pressed);
    await dela(p).locator("#ew-t-ask").click();

    // ---------- A page drawn wide, then made as narrow as a phone ----------
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=${docUrl(A)}`);
    await docReady(p);
    const box = dela(p).locator(".dp-page .dp-sec .dp-t.rich").first();
    await box.click();
    await p.keyboard.press("End");
    await p.keyboard.type(" Typed before the screen got small.");
    await dela(p).locator('#ew-askbody textarea[aria-label="Message about this document"]').fill("A question typed on the wide screen");
    st = await layout(p);
    ok(st.grid === "ew-grid o a" && st.doc.w > 400, "drawn at 1400 pixels the page has its three columns: " + JSON.stringify([st.outline.w, st.doc.w, st.ask.w]));
    await p.setViewportSize({ width: 390, height: 800 });
    await p.waitForFunction(() => { const g = document.querySelector(".dela-host").shadowRoot.querySelector("#ew-grid"); return g && /phone/.test(g.className); }, null, { timeout: 8000 });
    await p.waitForTimeout(400);
    st = await layout(p);
    const typed = await inShadow(p, (r) => r.querySelector(".dp-page .dp-sec .dp-t.rich").textContent);
    ok(/\bphone\b/.test(st.grid) && st.dock && !st.outline && !st.ask && st.doc.w >= 330 && await fits(p), "made 390 pixels wide, the same page draws itself again as the phone layout, the document across the screen: " + JSON.stringify([st.grid, st.doc]));
    ok(typed.includes("Typed before the screen got small."), "the text typed in the document is still there: " + typed);
    await dela(p).locator("#ew-t-ask").click();
    ok(await dela(p).locator('#ew-askbody textarea[aria-label="Message about this document"]').inputValue() === "A question typed on the wide screen", "and so is the message that was being typed to Dela AI");
    await dela(p).locator('#ew-askbody textarea[aria-label="Message about this document"]').fill("");
    await dela(p).locator("#ew-ask .ew-close").click();
    await p.setViewportSize({ width: 1400, height: 900 });
    await p.waitForFunction(() => { const g = document.querySelector(".dela-host").shadowRoot.querySelector("#ew-grid"); return g && g.className === "ew-grid o a"; }, null, { timeout: 8000 });
    st = await layout(p);
    ok(st.outline && st.ask && !st.dock && !st.lock && (await inShadow(p, (r) => r.querySelector(".dp-page .dp-sec .dp-t.rich").textContent)).includes("Typed before the screen got small."), "made wide again, the three columns are back with the typed text");
    await s.ctx.close();

    // ---------- A tablet-size screen: one part at a time, in view, remembered; then made wide ----------
    s = await open(browser, { viewport: { width: 820, height: 700 } }, docUrl(A)); p = s.page;
    await docReady(p);
    st = await layout(p);
    ok(st.grid === "ew-grid narrow" && !st.outline && !st.ask && !st.dock && st.pressed === "Outline=false,Ask Dela AI=false,Full screen=false" && await fits(p), "on a tablet-size screen the document comes first with both parts closed, and nothing runs off the side: " + st.grid);
    await dela(p).locator(".dp-page .dp-sec .dp-t.rich").first().click();
    await p.waitForTimeout(300);
    ok(await fits(p), "with the cursor in the text (the full formatting bar), the tablet page still fits the screen");
    await p.setViewportSize({ width: 700, height: 700 });
    await p.waitForTimeout(400);
    ok(await fits(p) && (await layout(p)).grid === "ew-grid narrow", "and at 700 pixels too");
    await p.setViewportSize({ width: 820, height: 700 });
    await p.evaluate(() => window.scrollTo(0, 0));
    await dela(p).locator("#ew-t-ask").click();
    await p.waitForTimeout(400);
    st = await layout(p);
    ok(st.ask && !st.outline && st.ask.t >= 0 && st.ask.b <= st.vh + 1 && await fits(p), "\"Ask Dela AI\" opens over the document and is brought into view, \"Send\" included: " + JSON.stringify([st.ask, st.vh]));
    await dela(p).locator("#ew-t-outline").click();
    await p.waitForTimeout(400);
    st = await layout(p);
    ok(st.outline && !st.ask && st.outline.t >= 0 && st.outline.t < st.vh - 100 && await fits(p), "\"Outline\" takes its place, in view: one part at a time");
    await p.reload();
    await docReady(p);
    st = await layout(p);
    ok(st.grid === "ew-grid narrow o" && st.outline && !st.ask, "after the page is loaded again the tablet page remembers which part was open: " + st.grid);

    // Step 119h, the outline click: a page opened narrow with the outline open, then made wide
    await p.setViewportSize({ width: 1400, height: 700 });
    await p.waitForFunction(() => { const g = document.querySelector(".dela-host").shadowRoot.querySelector("#ew-grid"); return g && !/narrow/.test(g.className); }, null, { timeout: 8000 });
    await p.waitForTimeout(400);
    const before = await layout(p);
    ok(before.grid === "ew-grid o a" && before.outline.w === 200 && before.ask.w === 340 && before.doc.w > 400 && before.outline.r <= before.doc.l && before.doc.r <= before.ask.l, "made wide, the page has the outline, the document and the card side by side: " + JSON.stringify([before.outline.w, before.doc.w, before.ask.w]));
    await dela(p).locator("#ew-outline .ew-link", { hasText: "Related documents and links" }).click();
    await p.waitForTimeout(500);
    st = await layout(p);
    const hd = await inShadow(p, (r) => { const x = [].filter.call(r.querySelectorAll(".dp-page .dp-h"), (n) => n.textContent === "Related documents and links")[0].getBoundingClientRect(); return { t: Math.round(x.top), on: r.querySelector("#ew-outline .ew-link.on .ew-name").textContent, vh: window.innerHeight }; });
    ok(st.grid === "ew-grid o a" && st.outline && st.ask && st.outline.w === before.outline.w && st.doc.w === before.doc.w && st.ask.w === before.ask.w && st.doc.l === before.doc.l && st.ask.l === before.ask.l,
      "a click on \"Related documents and links\" in the outline keeps the outline, the document and the card in place: " + JSON.stringify([st.outline, st.doc, st.ask]));
    ok(st.bar.l >= st.doc.l && st.bar.r <= st.doc.r && st.bar.r <= st.ask.l, "the formatting bar stays inside the document's column and does not lie over the \"Ask Dela AI\" card: " + JSON.stringify([st.bar, st.ask]));
    ok(hd.on === "Related documents and links" && hd.t >= st.bar.b - 1 && hd.t < hd.vh, "the heading that was clicked is marked and shows under the formatting bar: " + JSON.stringify([hd, st.bar]));
    await dela(p).locator("#ew-outline .ew-link", { hasText: "Steps" }).click();
    await p.waitForTimeout(500);
    st = await layout(p);
    const hd2 = await inShadow(p, (r) => Math.round([].filter.call(r.querySelectorAll(".dp-page .dp-h"), (n) => n.textContent === "Steps")[0].getBoundingClientRect().top));
    ok(st.outline && st.outline.w === 200 && st.y > 100 && hd2 >= st.bar.b && hd2 <= st.bar.b + 40, "a click on \"Steps\" scrolls it to just under the formatting bar, not behind it: heading at " + hd2 + ", bar ends at " + st.bar.b);
    await s.ctx.close();

    // ---------- The score beside "Ask Dela AI" on the phone bar, and the dark look ----------
    await sql("update feature_switches set state = 'everyone' where key in ('independent_review', 'independent_review_score'); select 1");
    try {
      s = await open(browser, Object.assign({}, PHONE, { colorScheme: "dark" }), docUrl(B)); p = s.page;
      await docReady(p);
      // The review runs by itself when the document opens; the bar names the score at the next scroll
      let words = "";
      for (let i = 0; i < 40 && !/^Ask Dela AI \u00b7 \d+$/.test(words); i++) { await p.waitForTimeout(500); await p.evaluate(() => window.scrollBy(0, 4)); words = await inShadow(p, (r) => r.querySelector("#ew-t-ask").textContent); }
      ok(/^Ask Dela AI \u00b7 \d+$/.test(words), "with a score, the bar reads \"Ask Dela AI\" with the score beside it: " + words);
      await dela(p).locator("#ew-t-ask").click();
      await dela(p).locator("#ew-ask #rv-num").waitFor({ timeout: 15000 });
      st = await inShadow(p, (r) => { const send = [].find.call(r.querySelectorAll("#ew-askbody .composer button"), (b) => b.textContent === "Send").getBoundingClientRect(), pane = r.querySelector("#ew-ask");
        return { num: r.querySelector("#rv-num").textContent, sendB: Math.round(send.bottom), vh: window.innerHeight, bg: getComputedStyle(pane).backgroundColor, tabs: r.querySelectorAll("#ew-ask [role=tab]").length }; });
      ok(st.num === words.split(" \u00b7 ")[1] + "/100" && st.tabs === 4 && st.sendB <= st.vh && st.bg !== "rgb(255, 255, 255)", "the sheet holds the score card, the tabs and \"Send\" on the screen, dark in the dark look: " + JSON.stringify(st));
      await dela(p).locator("#ew-ask .ew-close").click();
      await dela(p).locator("#ew-t-outline").click();
      st = await inShadow(p, (r) => { const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; }; const on = getComputedStyle(r.querySelector("#ew-outline .ew-link.on")); return { bg: lum(on.backgroundColor), ink: lum(on.color), sheet: lum(getComputedStyle(r.querySelector("#ew-outline")).backgroundColor) }; });
      ok(st.sheet < 0.2 && st.bg < 0.3 && st.ink - st.bg > 0.4, "in the dark look the outline sheet is dark and the marked section can be read: " + JSON.stringify(st));
      await s.ctx.close();
    } finally { await sql("update feature_switches set state = 'off' where key in ('independent_review', 'independent_review_score'); select 1"); }

    // ---------- Light and dark pictures of the phone page ----------
    if (process.env.SHOTS) {
      for (const scheme of ["light", "dark"]) {
        s = await open(browser, Object.assign({}, PHONE, { colorScheme: scheme }), docUrl(A)); p = s.page;
        await docReady(p);
        await p.screenshot({ path: path.join(SHOTS, "119h-phone-document-" + scheme + ".png") });
        await dela(p).locator("#ew-t-ask").click(); await p.waitForTimeout(400);
        await p.screenshot({ path: path.join(SHOTS, "119h-phone-ask-" + scheme + ".png") });
        await dela(p).locator("#ew-ask .ew-close").click();
        await dela(p).locator("#ew-t-outline").click(); await p.waitForTimeout(400);
        await p.screenshot({ path: path.join(SHOTS, "119h-phone-outline-" + scheme + ".png") });
        await s.ctx.close();
      }
    }
    console.log("\nALL " + passed + " CHECKS PASSED");
  } finally {
    await browser.close();
    for (const w of was0) await sql("update feature_switches set state = '" + w.state + "' where key = '" + w.key + "'; select 1");
    await sql(`delete from quota_usage where feature_key = 'ai.runs' and person_id = (select id from people where bd_member_id = ${ATT}); select 1`);
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
