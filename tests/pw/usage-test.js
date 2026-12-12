// Browser test of step 9b, attorney usage limits: the yellow banner at 80%, the meter at the bottom of DELA, the Usage
// page with three bars and the reset date, the pop-up when the saved-documents limit is hit (Upgrade, Not now), a
// read-only document after a downgrade, and the admin Usage tab (bonus actions with a required note).
//   node tests/pw/usage-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, widget, uid, query) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  // Step 43: the folded sections of "Agreement and work" are open, as with "Open all sections" (the folded page has its own checks in engagements-test.js)
  await ctx.addInitScript((all) => { try { if (all) (localStorage.setItem("dela_eg_all", "1"), localStorage.setItem("dela_pf_all", "1")); else localStorage.removeItem("dela_eg_all"); } catch (e) { /* no storage */ } }, true);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=${query || ""}`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("root", "arg", "return (" + f + ")(root, arg)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
const click = (page, name) => dela(page).getByRole("button", { name, exact: true }).first().click();
const label = (page, name) => dela(page).getByLabel(name, { exact: true }).first();
async function sign(page, name, version) {
  await label(page, "Type your full name to sign").fill(name);
  await label(page, "I agree to sign electronically").check();
  await click(page, "Sign version " + version);
}
const ATT = 4200, TEAM = 4201;

(async () => {
  const browser = await chromium.launch();
  let s, p, t;
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('playbook_library', 'ai_generation', 'document_standard'); update feature_switches set state = 'off' where key = 'usage_limits_enforced'; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Uma Usage', '${ATT}@test.invalid'), (${TEAM}, 'Tess Team', '${TEAM}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${TEAM}), 'attorney', 'att_pro', 'staff_grant');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${ATT}, ${TEAM}]) x where not exists (select 1 from access_list where bd_member_id = x and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = ${TEAM} and not exists (select 1 from staff_roles s where s.person_id = people.id and s.role = 'owner'); select 1`);
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, (select id from people where bd_member_id = ${TEAM}) team, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    // The step 9b numbers on Attorney Free (other browser tests may have changed the plan)
    const d = (await sql(`select dela_admin_plan_draft('${ids.team}', 'att_free', '{"features":{"att.playbooks_saved":{"enabled":true,"limit":3},"ai.runs":{"enabled":true,"limit":50},"storage.mb":{"enabled":true,"limit":1024}}}') r`))[0].r;
    await sql(`select dela_admin_plan_approve('${ids.team}', ${d.version_id}); select 1`);
    // 40 of 50 actions used this month, and 4 documents saved (one over the limit of 3)
    await sql(`insert into quota_usage (person_id, side, feature_key, period_start, used) values ('${ids.att}', 'attorney', 'ai.runs', dela_period_start('month'), 40) on conflict (person_id, side, feature_key, period_start) do update set used = 40; select 1`);
    for (let i = 0; i < 4; i++) await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, updated_at) values ('${ids.org}', 'Usage doc ${i}', 'draft', 1, 50, 'use${i}', '${ids.att}', now() - make_interval(days => ${i})); select 1`);
    const oldest = (await sql(`select id from playbooks where org_id = '${ids.org}' and title = 'Usage doc 3'`))[0].id;

    // ---------- The banner, the meter and the Usage page ----------
    s = await open(browser, "DELA-App", ATT, "&tab=home");
    p = s.page;
    t = await waitFor(p, "You've used 40 of 50 Dela AI actions this month.");
    ok(await dela(p).locator(".usage-banner").getByText("Upgrade to Plus").count() === 1, "the yellow banner at 80% with an Upgrade button");
    t = await waitFor(p, "Dela AI actions: 40 of 50 this month");
    ok(true, "the meter at the bottom of Dela AI");
    // Fix (UI review 2026-11-08): AI settings counts the same 40 as the meter and the "left this month" line
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=ai`);
    t = await waitFor(p, "Included Dela AI actions used");
    ok(/Included Dela AI actions used\s*40\b/.test(t) && t.includes("10 of 50 Dela AI actions left this month"), "AI settings: 40 used and 10 of 50 left, the same as the meter");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=usage`);
    t = await waitFor(p, "Your plan: Attorney Free");
    ok(t.includes("4 of 3 saved") && t.includes("40 of 50 this month") && t.includes("of 1 GB used") && t.includes("Dela AI actions reset on"), "the Usage page: three counts and the reset date");
    ok(await dela(p).getByRole("progressbar").count() === 3, "three progress bars");
    ok(!t.includes("read-only"), "nothing is read-only while blocking is off");

    // ---------- Step 109: with the switch usage_sidebar on, the count is a percentage meter in the sidebar ----------
    const nlWas = (await sql("select jsonb_object_agg(key, state) sw from feature_switches where key in ('new_layout', 'ask_dela_workspace', 'usage_sidebar', 'usage_sidebar_fl')"))[0].sw;
    ok(nlWas.usage_sidebar === "off", "the switch usage_sidebar starts off");
    // Switch off: the compact workspace keeps the line at the bottom of the page and has no meter
    await sql("update feature_switches set state = 'everyone' where key in ('new_layout', 'ask_dela_workspace'); select 1");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library`);
    t = await waitFor(p, "Dela AI actions: 40 of 50 this month");
    ok(await inShadow(p, (root) => !!root.querySelector(".nl-side") && !root.querySelector(".nl-usage") && root.querySelectorAll(".usage-meter").length === 1), "switch off: the sidebar has no meter and the line at the bottom stays");
    await sql("update feature_switches set state = 'everyone' where key = 'usage_sidebar'; select 1");
    const shown = (page, sel) => page.waitForFunction((q) => { const h = document.querySelector(".dela-host"); return !!(h && h.shadowRoot && h.shadowRoot.querySelector(q)); }, sel);
    const meter = (page, where) => page.evaluate((sel) => { const b = document.querySelector(".dela-host").shadowRoot.querySelector(sel + " .nl-usage"); if (!b) return null; const r = b.getBoundingClientRect(), bar = b.querySelector(".bar"), ring = b.querySelector(".usage-ring"); if (!bar) return { hidden: b.hidden }; const fill = bar.firstChild;
      return { hidden: b.hidden, text: b.innerText.replace(/\s+/g, " ").trim(), tip: b.getAttribute("data-tip"), label: b.getAttribute("aria-label"), now: bar.getAttribute("aria-valuenow"), barShown: getComputedStyle(bar).display !== "none", ringShown: getComputedStyle(ring).display !== "none", ringText: ring.textContent.trim(),
        fill: getComputedStyle(fill).backgroundColor, w: Math.round(r.width), bottom: r.bottom, sepTop: b.nextElementSibling ? b.nextElementSibling.getBoundingClientRect().top : 0 }; }, where || ".nl-side");
    for (const tb of ["home", "talent", "library"]) {
      await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=${tb}`);
      await shown(p, ".nl-side .nl-usage:not([hidden])");
      const m = await meter(p);
      ok(m.text === "Dela AI actions 80% used 40 of 50 this month" && m.now === "80" && m.barShown && !m.ringShown, "the sidebar meter on " + tb + ": " + m.text);
      ok(m.tip === "Dela AI actions: 40 of 50 this month (80% used)" && m.label === m.tip + ". Open Usage & Limits", "the meter's spoken name has the count, the percentage and where it leads");
      ok(await inShadow(p, (root) => root.querySelectorAll(".usage-meter").length === 0) && !(await text(p)).includes("Dela AI actions: 40 of 50"), "no usage line at the bottom of the page in the compact workspace (" + tb + ")");
      ok(m.bottom <= m.sepTop && await inShadow(p, (root) => { const it = [...root.querySelectorAll(".nl-side .nl-item")].map((x) => x.innerText.trim()); const i = it.findIndex((x) => x.startsWith("Dela AI actions")); return it[i + 1] === "Settings" && it[i + 2] === "Help" && it[i + 3] === "Collapse sidebar"; }), "the meter sits right above Settings, Help and Collapse sidebar");
    }
    await p.screenshot({ path: path.join(SHOTS, "usage-sidebar-open.png") });
    // Folded: a ring with the percentage; the words come back on Expand
    await click(p, "Collapse sidebar");
    await shown(p, ".nl-side.mini .nl-usage:not([hidden])");
    let m5 = await meter(p);
    ok(m5.ringShown && !m5.barShown && m5.ringText === "80%" && m5.w === 44, "folded, the meter is a 44-pixel ring that says 80%");
    await p.screenshot({ path: path.join(SHOTS, "usage-sidebar-folded.png") });
    await dela(p).getByRole("button", { name: "Expand sidebar", exact: true }).click();
    await shown(p, ".nl-side:not(.mini) .nl-usage:not([hidden])");
    // The colors: yellow from the warning level, red at the limit
    for (const [used, pc, sub, rgb] of [[10, 20, "10 of 50 this month", "brand"], [45, 90, "45 of 50 this month", "rgb(217, 164, 0)"], [50, 100, "None left this month", null], [60, 100, "None left this month", null]]) {
      await sql(`update quota_usage set used = ${used} where person_id = '${ids.att}' and feature_key = 'ai.runs' and period_start = dela_period_start('month'); select 1`);
      await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library`);
      await shown(p, ".nl-side .nl-usage:not([hidden])");
      m5 = await meter(p);
      const tone = await inShadow(p, (root, v) => { const x = document.createElement("i"); x.style.background = v; root.querySelector(".dela").appendChild(x); const c = getComputedStyle(x).backgroundColor; x.remove(); return c; }, rgb === "brand" ? "var(--brand)" : rgb || "var(--bad)");
      ok(m5.text === `Dela AI actions ${pc}% used ${sub}` && m5.now === String(pc) && m5.fill === tone, `${used} of 50 used: ${m5.text}, bar ${m5.fill}`);
    }
    await sql(`update quota_usage set used = 40 where person_id = '${ids.att}' and feature_key = 'ai.runs' and period_start = dela_period_start('month'); select 1`);
    // The switch per person: "staff" leaves this attorney (not on the Lawfecta Team) with the bottom line; "list" gives the meter
    await sql("update feature_switches set state = 'staff' where key = 'usage_sidebar'; select 1");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library`);
    await waitFor(p, "Dela AI actions: 40 of 50 this month");
    ok(await inShadow(p, (root) => !root.querySelector(".nl-usage") && root.querySelectorAll(".usage-meter").length === 1), "switch on Lawfecta Team only: this attorney keeps the bottom line and has no meter");
    await sql("update feature_switches set state = 'list' where key = 'usage_sidebar'; select 1");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library`);
    await shown(p, ".nl-side .nl-usage:not([hidden])");
    ok(await inShadow(p, (root) => root.querySelectorAll(".usage-meter").length === 0), "switch on Access list: an attorney on the list has the meter and no bottom line");
    await sql("update feature_switches set state = 'everyone' where key = 'usage_sidebar'; select 1");
    // The count cannot be read: the box stays hidden and the menu keeps working
    await p.route("**/api/usage*", (r) => r.abort());
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library`);
    await text(p); await p.waitForTimeout(800);
    ok((await meter(p)).hidden && await inShadow(p, (root) => getComputedStyle(root.querySelector(".nl-side .nl-usage")).display === "none"), "when the usage count cannot be read the box stays hidden");
    await click(p, "Help");
    await p.waitForFunction(() => { const h = document.querySelector(".dela-host"), c = h && h.shadowRoot && h.shadowRoot.querySelector(".nl-side [aria-current=page]"); return c && c.innerText.trim() === "Help"; });
    ok(true, "and Settings, Help and Collapse sidebar still work");
    await p.unroute("**/api/usage*");
    // One click opens Settings, Subscription, Usage & Limits
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library`);
    await shown(p, ".nl-side .nl-usage:not([hidden])");
    await dela(p).locator(".nl-side .nl-usage").click();
    t = await waitFor(p, "Your plan usage");
    ok(await dela(p).locator("#sub-tab-usage[aria-selected=true]").count() === 1 && t.includes("40 of 50 this month"), "the meter opens Usage & Limits with the same count");
    // After an Ask DELA answer the meter shows the new count without a reload
    await click(p, "Ask Dela AI");
    await waitFor(p, "What Dela AI is using");
    await dela(p).getByLabel("Your message", { exact: true }).fill("Please ask me what you need about intake");
    await click(p, "Send");
    await p.waitForFunction(() => { const h = document.querySelector(".dela-host"), b = h && h.shadowRoot && h.shadowRoot.querySelector(".nl-side .nl-usage"); return b && !b.hidden && !b.innerText.includes("40 of 50"); }, null, { timeout: 20000 });
    m5 = await meter(p);
    const usedNow = (await sql(`select used from quota_usage where person_id = '${ids.att}' and feature_key = 'ai.runs' and period_start = dela_period_start('month')`))[0].used;
    ok(usedNow > 40 && m5.text.includes(usedNow + " of 50 this month") && m5.text.includes((usedNow * 2) + "% used"), "after an Ask Dela AI answer the sidebar meter moved to " + m5.text + " without a reload");
    await sql(`update quota_usage set used = 40 where person_id = '${ids.att}' and feature_key = 'ai.runs' and period_start = dela_period_start('month'); select 1`);
    // A phone has no sidebar: the meter is the first thing in the More menu, and it leads to the same place
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library`);
    await text(p);
    await dela(p).locator(".nl-bar").getByRole("button", { name: "More", exact: true }).click();
    await shown(p, ".nl-sheet .nl-usage:not([hidden])");
    m5 = await meter(p, ".nl-sheet");
    ok(m5.text === "Dela AI actions 80% used 40 of 50 this month" && await inShadow(p, (root) => { const bs = root.querySelectorAll(".nl-sheet button"); return bs[1].classList.contains("nl-usage"); }), "on a phone the meter is the first item of the More menu: " + m5.text);
    await p.screenshot({ path: path.join(SHOTS, "usage-more-phone.png") });
    await dela(p).locator(".nl-sheet .nl-usage").click();
    t = await waitFor(p, "Your plan usage");
    ok(await inShadow(p, (root) => !root.querySelector(".nl-sheet")), "tapping it closes the menu and opens Usage & Limits");
    await p.setViewportSize({ width: 1200, height: 900 });
    // A plan with no limit on DELA actions, and the freelancer side, have no meter
    const d109 = (await sql(`select dela_admin_plan_draft('${ids.team}', 'att_free', '{"features":{"att.playbooks_saved":{"enabled":true,"limit":3},"ai.runs":{"enabled":true,"limit":null},"storage.mb":{"enabled":true,"limit":1024}}}') r`))[0].r;
    await sql(`select dela_admin_plan_approve('${ids.team}', ${d109.version_id}); select 1`);
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library`);
    await text(p); await p.waitForTimeout(800);
    ok((await meter(p)).hidden && await inShadow(p, (root) => getComputedStyle(root.querySelector(".nl-side .nl-usage")).display === "none"), "no meter when the plan has no limit on Dela AI actions");
    const d109b = (await sql(`select dela_admin_plan_draft('${ids.team}', 'att_free', '{"features":{"att.playbooks_saved":{"enabled":true,"limit":3},"ai.runs":{"enabled":true,"limit":50},"storage.mb":{"enabled":true,"limit":1024}}}') r`))[0].r;
    await sql(`select dela_admin_plan_approve('${ids.team}', ${d109b.version_id}); select 1`);
    await sql(`select dela_ensure_side('${ids.att}', 'freelancer', 'fl_free', 'staff_grant')`);
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=home`);
    await shown(p, ".nl-side .nl-usage:not([hidden])");
    await dela(p).getByRole("button", { name: "Freelancer", exact: true }).first().click();
    await p.waitForFunction(() => { const h = document.querySelector(".dela-host"); return !!(h && h.shadowRoot && h.shadowRoot.querySelector(".nl-side") && !h.shadowRoot.querySelector(".nl-side").innerText.includes("Talent")); });
    await p.waitForTimeout(800);
    ok(nlWas.usage_sidebar_fl === "off", "the switch usage_sidebar_fl starts off");
    ok(await inShadow(p, (root) => !!root.querySelector(".nl-side") && !root.querySelector(".nl-usage")) && !(await text(p)).includes("Dela AI actions"), "with the freelancer switch off, the freelancer side of the same person has no Dela AI actions meter");

    // ---------- Step 110: the same meter for the freelancer side, behind its own switch usage_sidebar_fl ----------
    const flLimit = (await sql(`select (dela_usage('${ids.att}', 'freelancer')->'actions'->>'limit')::int n`))[0].n;
    ok(flLimit > 0, "the freelancer plan counts Dela AI actions: " + flLimit + " a month");
    const flSet = (n) => sql(`insert into quota_usage (person_id, side, feature_key, period_start, used) values ('${ids.att}', 'freelancer', 'ai.runs', dela_period_start('month'), ${n}) on conflict (person_id, side, feature_key, period_start) do update set used = excluded.used; select 1`);
    const flSays = (n) => "Dela AI actions " + Math.min(100, Math.round(n * 100 / flLimit)) + "% used " + n + " of " + flLimit + " this month";
    const side = async (name) => {
      await dela(p).getByRole("button", { name, exact: true }).first().click();
      await p.waitForFunction((att) => { const h = document.querySelector(".dela-host"), sb = h && h.shadowRoot && h.shadowRoot.querySelector(".nl-side"); return !!sb && sb.innerText.includes("Talent") === att; }, name === "Attorney");
    };
    const meterHas = (words) => p.waitForFunction((w) => { const h = document.querySelector(".dela-host"), b = h && h.shadowRoot && h.shadowRoot.querySelector(".nl-side .nl-usage"); return !!b && !b.hidden && b.innerText.replace(/\s+/g, " ").includes(w); }, words, { timeout: 20000 });
    // A reload of the test page may come back on either side: go to the freelancer side if it is not there yet
    const openFl = async () => {
      await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=home`);
      await shown(p, ".nl-side");
      await text(p);
      if (await inShadow(p, (root) => root.querySelector(".nl-side").innerText.includes("Talent"))) await side("Freelancer");
      await shown(p, ".nl-side .nl-usage:not([hidden])");
      await meterHas(" of " + flLimit + " this month");
    };
    await flSet(12);
    await sql("update feature_switches set state = 'everyone' where key = 'usage_sidebar_fl'; select 1");
    await openFl();
    let m6 = await meter(p);
    ok(m6.text === flSays(12) && !(await inShadow(p, (root) => root.querySelector(".nl-side").innerText.includes("Talent"))), "the freelancer side has the meter with its own count: " + m6.text);
    ok(await inShadow(p, (root) => { const b = root.querySelector(".nl-side .nl-usage"), s = root.querySelector(".nl-side"); const items = [...s.querySelectorAll(".nl-item")]; return items.indexOf(b) > -1 && /Settings/.test(items[items.indexOf(b) + 1].innerText); }), "it sits just above Settings, as on the attorney side");
    await p.screenshot({ path: path.join(SHOTS, "usage-sidebar-freelancer.png") });
    ok(await inShadow(p, (root) => !root.querySelector(".usage-meter") && !root.querySelector(".usage-banner")), "the freelancer side gets no bottom line and no attorney banner");
    // It opens the freelancer's own Usage & Limits
    await dela(p).locator(".nl-side .nl-usage").click();
    t = await waitFor(p, "Dela AI actions this month");
    ok(await dela(p).locator("#sub-tab-usage[aria-selected=true]").count() === 1 && t.replace(/\s+/g, " ").includes("12 of " + flLimit), "the freelancer meter opens Settings, Subscription, Usage & Limits with the same count");
    // The two sides never mix: the attorney side still reads 40 of 50
    await side("Attorney");
    await meterHas("40 of 50 this month");
    ok((await meter(p)).text === "Dela AI actions 80% used 40 of 50 this month", "switching to Attorney shows the attorney count, not the freelancer one");
    // Anything sent to DELA reads the count again a moment later, without a reload: the count changed behind the page's back
    await flSet(25);
    await side("Freelancer");
    await meterHas("25 of " + flLimit + " this month");
    m6 = await meter(p);
    ok(m6.text === flSays(25), "after a request the freelancer meter reads the count again without a reload: " + m6.text);
    // At the limit
    await flSet(flLimit);
    await side("Attorney"); await side("Freelancer");
    await meterHas("None left this month");
    m6 = await meter(p);
    ok(m6.text === "Dela AI actions 100% used None left this month", "at the limit the freelancer meter says none left: " + m6.text);
    await flSet(12);
    await side("Attorney"); await side("Freelancer");
    await meterHas("12 of " + flLimit + " this month");
    // AI review of step 110: the read after a request comes from the new code, not from the 60 seconds the page keeps
    // a count. The count changes behind the page's back, then one switch away and back: two requests close together
    // make one read per side at most, and the new number shows well inside the 60 seconds.
    await p.waitForTimeout(1600);
    await flSet(30);
    let usageReads = 0;
    const countReads = (req) => { if (/\/usage(\?|$)/.test(req.url()) && req.method() === "GET") usageReads++; };
    p.on("request", countReads);
    const t0 = Date.now();
    await side("Attorney"); await side("Freelancer");
    await meterHas("30 of " + flLimit + " this month");
    const took = Date.now() - t0;
    await p.waitForTimeout(1500);
    m6 = await meter(p);
    ok(m6.text === flSays(30) && took < 30000 && usageReads >= 1 && usageReads <= 2, "the new count shows " + took + " ms after the request, long before the 60 seconds are over, with " + usageReads + " read(s) of the count");
    p.off("request", countReads);
    // A slow freelancer count that arrives after the switch to Attorney never shows on the attorney side
    await side("Attorney");
    await meterHas("40 of 50 this month");
    await p.waitForTimeout(1600);
    await flSet(7);
    let held = 0;
    await p.route("**/api/usage*", async (r) => { held++; await new Promise((res) => setTimeout(res, 2500)); await r.continue(); });
    await side("Freelancer");
    await p.waitForTimeout(1700);
    await side("Attorney");
    const seen = [];
    for (let i = 0; i < 18; i++) { const mm = await meter(p); if (!mm.hidden) seen.push(mm.text); await p.waitForTimeout(300); }
    await p.unroute("**/api/usage*");
    ok(held > 0 && seen.length > 0 && seen.every((x) => x === "Dela AI actions 80% used 40 of 50 this month"), "a late freelancer count never shows on the attorney side (" + held + " held, saw: " + [...new Set(seen)].join(" | ") + ")");
    await side("Freelancer");
    await meterHas("7 of " + flLimit + " this month");
    await flSet(12);
    await side("Attorney"); await side("Freelancer");
    await meterHas("12 of " + flLimit + " this month");
    // Folded: the ring, as on the attorney side
    await click(p, "Collapse sidebar");
    await shown(p, ".nl-side.mini .nl-usage:not([hidden])");
    m6 = await meter(p);
    ok(m6.ringShown && !m6.barShown && m6.ringText === Math.round(1200 / flLimit) + "%" && m6.w === 44 && m6.tip === "Dela AI actions: 12 of " + flLimit + " this month (" + Math.round(1200 / flLimit) + "% used)", "folded, the freelancer meter is a 44-pixel ring that says " + m6.ringText);
    await dela(p).getByRole("button", { name: "Expand sidebar", exact: true }).click();
    await shown(p, ".nl-side:not(.mini) .nl-usage:not([hidden])");
    // A phone: first item of the More menu
    await p.setViewportSize({ width: 390, height: 844 });
    await dela(p).locator(".nl-bar").getByRole("button", { name: "More", exact: true }).click();
    await shown(p, ".nl-sheet .nl-usage:not([hidden])");
    m6 = await meter(p, ".nl-sheet");
    ok(m6.text === flSays(12) && await inShadow(p, (root) => root.querySelectorAll(".nl-sheet button")[1].classList.contains("nl-usage")), "on a phone the freelancer meter is the first item of the More menu: " + m6.text);
    await dela(p).locator(".nl-sheet .nl-usage").click();
    await waitFor(p, "Dela AI actions this month");
    await p.setViewportSize({ width: 1200, height: 900 });
    // The count cannot be read: the box stays hidden. The switch off: the box is gone.
    await p.route("**/api/usage*", (r) => r.abort());
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=home`);
    await shown(p, ".nl-side"); await text(p);
    if (await inShadow(p, (root) => root.querySelector(".nl-side").innerText.includes("Talent"))) await side("Freelancer");
    await p.waitForTimeout(1500);
    ok((await meter(p)).hidden, "when the freelancer count cannot be read the box stays hidden");
    await p.unroute("**/api/usage*");
    await sql("update feature_switches set state = 'off' where key = 'usage_sidebar_fl'; select 1");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=home`);
    await shown(p, ".nl-side"); await text(p);
    if (await inShadow(p, (root) => root.querySelector(".nl-side").innerText.includes("Talent"))) await side("Freelancer");
    await p.waitForTimeout(800);
    ok(await inShadow(p, (root) => !root.querySelector(".nl-usage")), "with the freelancer switch off again the box is gone");
    await sql("update feature_switches set state = 'everyone' where key = 'usage_sidebar_fl'; select 1");
    // Each side has its own switch: attorney off and freelancer on
    await sql("update feature_switches set state = 'off' where key = 'usage_sidebar'; select 1");
    await openFl();
    ok((await meter(p)).text === flSays(12), "with only the freelancer switch on, the freelancer keeps the meter");
    await side("Attorney");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library`);
    t = await waitFor(p, "Dela AI actions: 40 of 50 this month");
    ok(await inShadow(p, (root) => !root.querySelector(".nl-usage") && root.querySelectorAll(".usage-meter").length === 1), "and the attorney side keeps the old line at the bottom, with no meter");
    await sql("update feature_switches set state = 'everyone' where key = 'usage_sidebar'; select 1");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=home`);
    await shown(p, ".nl-side .nl-usage:not([hidden])");
    for (const k of Object.keys(nlWas)) await sql(`update feature_switches set state = '${nlWas[k]}' where key = '${k}'; select 1`);
    await sql(`delete from quota_usage where person_id = '${ids.att}' and side = 'freelancer' and feature_key = 'ai.runs'; select 1`);
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library`);
    t = await waitFor(p, "Dela AI actions: 40 of 50 this month");
    ok(await inShadow(p, (root) => !root.querySelector(".nl-usage") && root.querySelectorAll(".usage-meter").length === 1), "the old layout has no sidebar and keeps the line at the bottom of the page");

    // ---------- Blocking on: the read-only document and the pop-up ----------
    await sql("update feature_switches set state = 'everyone' where key = 'usage_limits_enforced'; select 1");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=usage`);
    t = await waitFor(p, "read-only because your plan saves fewer documents");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library&pb=${oldest}`);
    t = await waitFor(p, "Upgrade to edit this document.", 10000);
    ok(await dela(p).locator("#doc-locked").count() === 1, "a read-only document says so at the top, with Upgrade");
    // The pop-up when the saved-documents limit is hit: only that action stops, with Upgrade and Not now
    await sql("update feature_switches set state = 'off' where key = 'document_standard'; select 1");
    await p.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=&tab=library`);
    t = await waitFor(p, "Document library");
    ok(t.includes("Upgrade to edit this document."), "the Library marks the read-only document with a lock");
    await click(p, "New document");
    await click(p, "Start blank");
    const dlg = dela(p).getByRole("dialog", { name: "Limit reached" });
    await dlg.waitFor({ timeout: 8000 });
    const dt = await dlg.innerText();
    ok(dt.includes("You've saved 4 of 3 documents on Free.") && dt.includes("Upgrade to Plus to save more."), "the pop-up says the numbers and the next plan: " + dt.slice(0, 160));
    ok(await dlg.getByRole("link", { name: "Upgrade to Plus", exact: true }).count() === 1, "the pop-up has Upgrade");
    // Step 123 (Stacey 2026-12-12): Upgrade never leaves the page the member is working on. It opens the plans of this
    // workspace inside Dela AI in a new tab, and the box says nothing is lost.
    const upLink = dlg.getByRole("link", { name: "Upgrade to Plus", exact: true });
    const upHref = await upLink.getAttribute("href");
    ok(upHref.includes("tab=subscription") && upHref.includes("sub=compare") && !upHref.includes("/account/") && await upLink.getAttribute("target") === "_blank", "Upgrade opens Compare Plans inside Dela AI in a new tab, not the website: " + upHref);
    ok(dt.includes("Nothing you made is lost.") && dt.includes("The plans open in a new tab and this page stays as it is."), "the pop-up says the work is kept and the plans open in a new tab");
    await dlg.getByRole("button", { name: "Not now", exact: true }).click();
    ok(await dela(p).getByRole("dialog", { name: "Limit reached" }).count() === 0, "Not now closes it");
    // The link's page: Subscription on "Compare Plans", attorney plans only
    await p.goto(BASE + upHref);
    t = await waitFor(p, "Compare attorney plans", 15000);
    ok(await dela(p).getByRole("tab", { name: "Compare Plans" }).getAttribute("aria-selected") === "true" && !t.includes("Freelancer Plus"), "the Upgrade link lands on Compare Plans with attorney plans only");
    // A plan the Lawfecta Team set (this attorney, the owner, the test accounts): the review sends them to the team,
    // never to the website, whose upgrade page cannot change that plan
    await dela(p).getByRole("button", { name: "Upgrade to Plus" }).click();
    const rv = dela(p).getByRole("dialog", { name: "Review your plan change" });
    await rv.waitFor({ timeout: 8000 });
    const rt = await rv.innerText();
    ok(rt.includes("The Lawfecta Team set your Dela AI plan, so the website cannot change it for you.") && await rv.getByRole("button", { name: "Contact the Lawfecta Team", exact: true }).count() === 1 && await rv.getByRole("link").count() === 0,
      "a plan set by the team: the review offers Contact the Lawfecta Team and no website link");
    await rv.getByRole("button", { name: "Cancel" }).click();
    // The same attorney on a plan from the website membership: the review opens the website in a new tab
    await sql(`update side_profiles set plan_source = 'bd' where person_id = '${ids.att}' and side = 'attorney'; select 1`);
    await p.goto(BASE + upHref);
    await waitFor(p, "Compare attorney plans", 15000);
    await dela(p).getByRole("button", { name: "Upgrade to Plus" }).click();
    await rv.waitFor({ timeout: 8000 });
    const go = rv.getByRole("link", { name: "Continue to the Lawfecta website" });
    ok(await go.getAttribute("href") === "/account/upgrade" && await go.getAttribute("target") === "_blank" && (await rv.innerText()).includes("The website opens in a new tab."), "a plan from the website membership: the review opens the website's upgrade page in a new tab");
    await rv.getByRole("button", { name: "Cancel" }).click();
    await sql(`update side_profiles set plan_source = 'staff_grant' where person_id = '${ids.att}' and side = 'attorney'; select 1`);
    await sql("update feature_switches set state = 'everyone' where key = 'document_standard'; select 1");
    await s.ctx.close();
    await sql("update feature_switches set state = 'off' where key = 'usage_limits_enforced'; select 1");

    // ---------- The Lawfecta Team: the Usage tab and bonus actions ----------
    s = await open(browser, "DELA-Admin", TEAM, "&tab=control");
    p = s.page;
    await dela(p).getByRole("tab", { name: "Usage", exact: true }).click();
    t = await waitFor(p, "Member 4200");
    ok(t.includes("Attorney Free") && t.includes("40 of 50") && t.includes("4 of 3"), "the admin list shows the plan and each count");
    const row = dela(p).locator("tr", { hasText: "Member 4200" });
    await label(p, "Bonus actions for Member 4200").fill("25");
    await row.getByRole("button", { name: "Grant bonus actions" }).click();
    await waitFor(p, "Add a note saying why.");
    ok(true, "a bonus needs a note");
    await label(p, "Note for the bonus for Member 4200").fill("Launch week");
    // Fix (AI review 0.9.0, payments 2): a double click grants the bonus once
    await row.getByRole("button", { name: "Grant bonus actions" }).dblclick();
    t = await waitFor(p, "includes 25 bonus");
    ok(t.includes("40 of 75"), "the bonus raises this month's limit");
    ok((await sql(`select coalesce(sum(amount), 0)::int n from usage_bonus where person_id = '${ids.att}'`))[0].n === 25, "a double click on Grant bonus actions adds the bonus once");

    // ---------- Step 9: the Trials tab (the Pro trial check, Dry run until the BD endpoints are connected) ----------
    // Fix (Stacey's Trials screenshot, 2026-11-08): an old run from before BD was connected must not keep saying "BD not connected yet"
    await sql(`insert into trial_runs (mode, trigger, started_at, finished_at, error, checked, counts) values ('dry_run', 'manual', now() - interval '2 hours', now() - interval '2 hours', 'bd_trial_api_not_confirmed', 0, '{}'::jsonb); select 1`);
    await dela(p).getByRole("tab", { name: "Trials", exact: true }).click();
    t = await waitFor(p, "Pro trial check");
    ok(t.includes("Trial downgrade mode: Dry run") && t.includes("Plans 5, 10, 11, 12, 13, 14 are never changed") && t.includes("at 2:00 AM Pacific"), "the Trials tab shows the mode and the never-changed plans");
    await dela(p).getByRole("button", { name: "Run the check now (Dry run)" }).click();
    // The test server has a BD key, so the run talks to its stand-in BD and finds nobody to change
    t = await waitFor(p, "Nothing to do", 10000);
    ok(t.includes("Run now") && t.includes("Dry run"), "a run on demand is logged as a Dry run");
    ok(!(await text(p)).includes("BD not connected yet: waiting for the BD check"), "after a connected run, the old not-connected run no longer shows the BD not connected label");
    await dela(p).getByRole("button", { name: "Switch to Live" }).click();
    t = await waitFor(p, "Trial downgrade mode: Live (lists only while the daily check is off)", 10000);
    ok((await sql("select value #>> '{}' v from settings where key = 'trial.downgrade_mode'"))[0].v === "live", "Switch to Live changes the Trial downgrade mode setting");
    await dela(p).getByRole("button", { name: "Switch to Dry run" }).click();
    await waitFor(p, "Trial downgrade mode: Dry run", 10000);
    await s.ctx.close();
    console.log(passed + " browser checks passed");
  } catch (e) {
    if (s && s.page) await s.page.screenshot({ path: path.join(SHOTS, "usage-fail.png"), fullPage: true }).catch(() => {});
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
