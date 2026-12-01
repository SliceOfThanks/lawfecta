// Phone layout of the three list pages Stacey reported on 2026-12-01: the Inbox, Projects > Gigs and Projects > Engagements.
// Inbox: a page drawn wide and then narrowed (phone turned, window resized) kept two squeezed columns, one letter per line.
// Gigs and Engagements: the filter buttons shared a line with the search box and were squeezed to one word per line.
// The lists come from the real api, with their rows swapped for fixed ones in the server's own shapes.
//   node tests/pw/phone-lists-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(__dirname, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(200);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2500));
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("root", "arg", "return (" + f + ")(root, arg)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const ATT = 5351;
const person = `(select id from people where bd_member_id = ${ATT})`;
const KEYS = "'flex_gigs', 'engagements', 'gig_chat', 'profiles', 'new_layout'";
const G = (n) => "00000000-0000-0000-0000-0000000035" + String(n).padStart(2, "0");

const threads = [
  { id: G(1), kind: "gig", other_name: "Example Lantern Legal", gig_title: "Send the Welcome Packet and Intake Follow-Up Sheets", last_text: "Blah blah blah", last_mine: false, last_at: "2026-11-17T20:54:00Z", created_at: "2026-11-10T00:00:00Z", unread: 1 },
  { id: G(2), kind: "gig", other_name: "Thornton Family Law Group (QA)", gig_title: "Custody modification exhibits and filing", last_text: "Second test message", last_mine: true, last_at: "2026-11-17T16:26:00Z", created_at: "2026-11-10T00:00:00Z", unread: 1 },
  { id: G(3), kind: "intro", other_name: "Okoro and Whitfield Estate Planning and Probate Partners of Greater Sacramento (QA)", gig_title: "Trust funding checklist", last_text: "Hello", last_mine: false, last_at: "2026-11-17T16:26:00Z", created_at: "2026-11-10T00:00:00Z", unread: 1 }];
const gigs = [
  { id: G(11), title: "Client intake coordinator", status: "filled", kind: "one_off", proposals: 3, questions_open: 0, budget_min_cents: 40000, budget_max_cents: 80000 },
  { id: G(12), title: "Old closed gig", status: "closed", kind: "one_off", proposals: 0, questions_open: 0, budget_min_cents: null, budget_max_cents: null, closed_at: "2026-10-01T00:00:00Z" }];
const eng = (n, title, who, status, needs) => ({ id: G(20 + n), gig_id: G(20 + n), gig_title: title, status, total_cents: 120000, updated_at: "2026-11-1" + n + "T00:00:00Z", sign_by: needs === "sign" ? "2099-11-20T00:00:00Z" : null, other_name: who, milestones: 2, accepted: 0, earned_cents: 0, needs_me: needs, next: null });
const engagements = [eng(1, "Family law intake packets", "Avery Collins", "active", null), eng(2, "Welcome packet", "Maria Rojas", "signing", "sign"), eng(3, "Discovery responses", "Tomas Reyes", "signed", null)];

// Every filter button keeps its words on few lines: no button narrower than 70 pixels, none taller than 3 lines of text
async function pillsLook(page, sel) {
  return inShadow(page, (root, s) => [...root.querySelectorAll(s + " .pills button")].map((b) => { const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), t: b.textContent }; }), sel);
}

(async () => {
  const browser = await chromium.launch();
  let before = null;
  try {
    before = (await sql(`select jsonb_object_agg(key, state) sw from feature_switches where key in (${KEYS})`))[0].sw;
    await sql(`update feature_switches set state = 'everyone' where key in (${KEYS})`);
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Petra Phone', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side(${person}, 'attorney', 'att_pro', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
    p.on("dialog", (d) => d.accept());
    await p.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); const f = u.pathname.split("@")[1].split("/").slice(1).join("/"); route.fulfill({ path: path.join(ROOT, f), contentType: f.endsWith(".png") ? "image/png" : f.endsWith(".svg") ? "image/svg+xml" : "application/javascript" }); });
    await p.route("https://fonts.googleapis.com/**", (r) => r.abort());
    await p.route("**/api/**", async (route) => {
      const url = new URL(route.request().url());
      const res = await route.fetch();
      let j; try { j = await res.json(); } catch (e) { return route.fulfill({ response: res }); }
      if (route.request().method() === "GET" && url.pathname.endsWith("/threads") && j) { j.on = true; j.threads = threads; }
      if (url.pathname.endsWith("/gigs") && j && Array.isArray(j.gigs)) j.gigs = gigs;
      if (url.pathname.endsWith("/engagements") && j && Array.isArray(j.engagements)) { j.on = true; j.engagements = engagements; }
      return route.fulfill({ response: res, json: j });
    });

    // ---------- Inbox: drawn wide, then narrowed to a phone ----------
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=inbox`);
    await waitFor(p, "Quick preview");
    const wideLook = await inShadow(p, (root) => ({ grid: getComputedStyle(root.querySelector(".inbox-cols")).display, pane: !!root.querySelector("#inbox-preview").offsetParent }));
    ok(wideLook.grid === "grid" && wideLook.pane, "wide: the list and the quick preview sit side by side: " + JSON.stringify(wideLook));
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    const narrow = await inShadow(p, (root) => {
      const list = root.querySelector(".inbox-listcard").getBoundingClientRect(), name = root.querySelector(".inbox-row .inbox-name").getBoundingClientRect();
      return { pane: !!root.querySelector("#inbox-preview").offsetParent, list: Math.round(list.width), name: Math.round(name.width), nameH: Math.round(name.height), sel: root.querySelectorAll(".inbox-row.sel").length };
    });
    ok(!narrow.pane && narrow.list >= 300 && narrow.name >= 120 && narrow.nameH <= 70 && narrow.sel === 0, "narrowed to a phone: the preview goes away and the list takes the full width, names on one or two lines: " + JSON.stringify(narrow));
    ok(await fits(p), "narrowed to a phone: no sideways scrolling on the Inbox");
    await p.screenshot({ path: path.join(SHOTS, "phone-inbox.png"), fullPage: true });
    await dela(p).locator(".inbox-row", { hasText: "Example Lantern Legal" }).first().click();
    await waitFor(p, "← Inbox");
    ok(await dela(p).locator("#inbox-list").count() === 0, "on a phone one tap on a row opens the conversation (no preview step)");
    await p.setViewportSize({ width: 1200, height: 900 });
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=inbox`);
    await waitFor(p, "Quick preview");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    await p.setViewportSize({ width: 1200, height: 900 });
    await p.waitForTimeout(400);
    ok(await inShadow(p, (root) => !!root.querySelector("#inbox-preview").offsetParent && root.querySelectorAll(".inbox-row.sel").length === 1), "widened again: the quick preview comes back with one conversation chosen");

    // ---------- Projects > Gigs and Engagements on a phone ----------
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=projects`);
    await waitFor(p, "Overview");
    await dela(p).locator("#pj-tab-gigs").click();
    await waitFor(p, "Your gigs (2)");
    const gp = await pillsLook(p, "#pj-panel");
    ok(gp.length === 4 && gp.every((b) => b.w >= 70 && b.h <= 70), "Gigs on a phone: each filter button keeps its words together: " + JSON.stringify(gp));
    const gfind = await inShadow(p, (root) => { const f = root.querySelector("#pj-panel .pj-find").getBoundingClientRect(), b = [...root.querySelectorAll("#pj-panel .pills button")].map((x) => x.getBoundingClientRect()); return { below: b.every((r) => f.top >= r.bottom - 1), w: Math.round(f.width) }; });
    ok(gfind.below && gfind.w >= 280, "Gigs on a phone: the search box sits under the filter buttons, full width, covering none of them: " + JSON.stringify(gfind));
    ok(await fits(p), "Gigs on a phone: no sideways scrolling");
    await p.screenshot({ path: path.join(SHOTS, "phone-gigs.png"), fullPage: true });
    await dela(p).locator("#pj-tab-engagements").click();
    await waitFor(p, "Engagements (");
    const ep = await pillsLook(p, "#pj-panel");
    ok(ep.length >= 3 && ep.every((b) => b.w >= 70 && b.h <= 70), "Engagements on a phone: each filter button keeps its words together: " + JSON.stringify(ep));
    const efind = await inShadow(p, (root) => { const f = root.querySelector("#pj-panel .pj-find").getBoundingClientRect(), b = [...root.querySelectorAll("#pj-panel .pills button")].map((x) => x.getBoundingClientRect()); return { below: b.every((r) => f.top >= r.bottom - 1), w: Math.round(f.width) }; });
    ok(efind.below && efind.w >= 280, "Engagements on a phone: the search box sits under the filter buttons, covering none of them: " + JSON.stringify(efind));
    ok(await fits(p), "Engagements on a phone: no sideways scrolling");
    await p.screenshot({ path: path.join(SHOTS, "phone-engagements.png"), fullPage: true });

    // Wide screens keep the buttons and the search box on one line
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.waitForTimeout(300);
    const wideRow = await inShadow(p, (root) => { const f = root.querySelector("#pj-panel .pj-find").getBoundingClientRect(), b = root.querySelector("#pj-panel .pills button").getBoundingClientRect(); return Math.abs((f.top + f.bottom) / 2 - (b.top + b.bottom) / 2) < 30; });
    ok(wideRow, "wide: the filter buttons and the search box stay on one line");
    await ctx.close();
    console.log("\n" + passed + " checks passed");
  } finally {
    if (before) await sql(`update feature_switches f set state = s.value #>> '{}' from jsonb_each('${JSON.stringify(before)}'::jsonb) s where f.key = s.key`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
