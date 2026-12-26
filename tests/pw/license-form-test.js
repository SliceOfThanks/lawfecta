// Step 154 (docs/briefs/step-154-license-form-and-bar-link.md).
// Fix: the "Add your bar license" pop-up on a laptop-size window. The form is taller than the window; it ran out of
// the bottom of the white card and "Send for the check" lay over the page behind it, so the license could not be sent
// (Stacey 2026-12-24, at "Book a call"). Now the form scrolls inside the card and the two buttons stay in view.
// New: the optional box "Link to your state bar profile (optional)" in the pop-up and on the Profile page, behind the
// switch license_bar_link; a bad link is refused under its box; the Lawfecta Team sees the link in the admin area.
//   node tests/pw/license-form-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(__dirname, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, uid, query, widget, size) {
  const ctx = await browser.newContext({ viewport: size || { width: 1280, height: 900 }, timezoneId: "America/Chicago" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); const f = u.pathname.split("@")[1].split("/").slice(1).join("/"); route.fulfill({ path: path.join(ROOT, f), contentType: f.endsWith(".png") ? "image/png" : "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget || "DELA-App"}?uid=${uid}&plan=${query || ""}`);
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
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const focusId = (p) => sr(p, "return r.activeElement ? r.activeElement.id : ''");
const person = (bd) => `(select id from people where bd_member_id = ${bd})`;
async function makeMember(bd, side, plan, name) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side(${person(bd)}, '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const axe = async (page, what, within) => {
  await page.evaluate(axeSrc);
  const res = await page.evaluate((w) => window.axe.run(w ? document.querySelector(".dela-host").shadowRoot.querySelector(w) : document.querySelector(".dela-host"), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } }), within || null);
  const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(bad.length === 0, "accessibility rules pass on " + what + (bad.length ? ": " + bad.map((v) => v.id + " " + v.nodes.map((n) => n.target.join(" ")).join(", ")).join("; ") : ""));
};
// Where the pop-up and its parts are on the screen
const boxes = (p) => sr(p, `const R = (e) => { const x = e.getBoundingClientRect(); return { top: Math.round(x.top), bottom: Math.round(x.bottom) }; };
  const d = r.querySelector('#lic-ask'), s = r.querySelector('#lic-send'), c = r.querySelector('#lic-cancel'), b = r.querySelector('#lic-body'), x = s.getBoundingClientRect();
  const hit = r.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2);
  return { vh: innerHeight, dlg: R(d), send: R(s), cancel: R(c), hit: hit ? hit.id : '', bodyScrolls: b ? b.scrollHeight > b.clientHeight : false, bodyStyle: b ? getComputedStyle(b).overflowY : '' };`);

const A = 6151, FLX = 6152, OWNER = 6153; // this suite's own numbers: the suites share one database on GitHub
const KEYS = "'profiles', 'ai_generation', 'new_layout', 'attorney_verification', 'freelancer_verification', 'flex_gigs', 'guided_onboarding', 'talent_search', 'gig_chat', 'meetings', 'license_bar_link'";
const LINK = "https://apps.calbar.ca.gov/attorney/Licensee/Detail/30" + A;

(async () => {
  const browser = await chromium.launch();
  let s, p, t, m, row, before = null;
  try {
    before = (await sql(`select jsonb_object_agg(key, state) sw from feature_switches where key in (${KEYS})`))[0].sw;
    await sql(`update feature_switches set state = 'everyone' where key in (${KEYS}); update feature_switches set state = 'off' where key = 'license_bar_link'; select 1`);
    await makeMember(A, "attorney", "att_plus", "Lena License");
    await makeMember(FLX, "freelancer", "fl_plus", "Fay Free");
    await makeMember(OWNER, "attorney", "att_free", "Olive Owner");
    await sql(`insert into staff_roles (person_id, role) select ${person(OWNER)}, 'owner' where not exists (select 1 from staff_roles where person_id = ${person(OWNER)} and role = 'owner' and revoked_at is null); select 1`);
    await sql(`update licenses set status = 'withdrawn' where person_id = ${person(A)}; select 1`);
    await sql(`select dela_profile_save(${person(FLX)}, jsonb_build_object('side', 'freelancer', 'body', '{"first_name": "Fay", "last_name": "Free", "headline": "Intake specialist for family law firms", "practice_areas": ["Family law"]}'::jsonb, 'missing', '[]'::jsonb, 'version', coalesce((select version from member_profiles where person_id = ${person(FLX)} and side = 'freelancer'), 0)));
      select dela_linkedin_submit(${person(FLX)}, 'https://www.linkedin.com/in/fay-free-${FLX}') where not exists (select 1 from linkedin_checks where person_id = ${person(FLX)});
      update linkedin_checks set status = 'verified', decided_at = now() where person_id = ${person(FLX)};
      select dela_profile_availability(${person(FLX)}, 'available'); select dela_profile_refresh(${person(FLX)}, 'freelancer'); select 1`);
    const fid = (await sql(`select id from people where bd_member_id = ${FLX}`))[0].id;

    // ---------- The fix: on a laptop-size window the buttons are inside the pop-up and can be clicked ----------
    // 751 by 693 is the window in Stacey's screenshot
    s = await open(browser, A, "&tab=talent&person=" + fid, null, { width: 751, height: 693 }); p = s.page;
    await waitFor(p, "Send message", 10000);
    await dela(p).getByRole("button", { name: "Send message" }).first().click();
    await dela(p).locator("#lic-ask").waitFor({ timeout: 8000 });
    m = await boxes(p);
    ok(m.dlg.bottom <= m.vh && m.dlg.top >= 0, "the pop-up fits inside the window: " + JSON.stringify(m));
    ok(m.send.bottom <= m.dlg.bottom && m.send.top >= m.dlg.top && m.cancel.bottom <= m.dlg.bottom, "\"Send for the check\" and \"Not now\" are inside the pop-up, not over the page behind it: " + JSON.stringify(m));
    ok(m.hit === "lic-send", "nothing covers \"Send for the check\": a click lands on it (" + m.hit + ")");
    ok(m.bodyScrolls && m.bodyStyle === "auto", "the form scrolls inside the pop-up");
    ok(!(await dela(p).locator("#lic-link").count()), "with the switch license_bar_link off there is no link box");
    await p.screenshot({ path: path.join(SHOTS, "150-1-license-popup-laptop.png") });
    // The last box of the form can be reached: the keyboard brings it into view inside the pop-up
    await dela(p).locator("#lic-email").focus();
    ok(await sr(p, "const e = r.querySelector('#lic-email').getBoundingClientRect(), b = r.querySelector('#lic-body').getBoundingClientRect(); return e.top >= b.top - 1 && e.bottom <= b.bottom + 1"), "the email box scrolls into view inside the pop-up");
    // An empty form: the message is under the box it is about, and that box is in view
    await dela(p).locator("#lic-send").click();
    await p.waitForFunction(() => { const x = document.querySelector(".dela-host").shadowRoot.querySelector("#lic-msg"); return x && x.textContent && x.textContent !== "Saving..."; });
    ok((await focusId(p)) === "lic-region" && await sr(p, "const e = r.querySelector('#lic-msg').getBoundingClientRect(), b = r.querySelector('#lic-body').getBoundingClientRect(); return e.top >= b.top - 1 && e.bottom <= b.bottom + 1"), "an empty form is not sent, and the reason shows in view under the state box");
    await axe(p, "the license pop-up on a laptop-size window", "#lic-ask");
    // A short phone-size window too
    await p.setViewportSize({ width: 390, height: 600 });
    // Step 154b (AI review 161): wait for the pop-up to take its new size, not for a fixed time
    await p.waitForFunction(() => { const d = document.querySelector(".dela-host").shadowRoot.querySelector("#lic-ask"); return innerWidth === 390 && d && d.getBoundingClientRect().right <= 390 && d.getBoundingClientRect().bottom <= innerHeight; }, null, { timeout: 8000 });
    m = await boxes(p);
    ok(m.dlg.bottom <= m.vh && m.send.bottom <= m.dlg.bottom && m.hit === "lic-send", "on a small window the buttons are still inside the pop-up: " + JSON.stringify(m));
    await dela(p).locator("#lic-cancel").click();
    await s.ctx.close();

    // ---------- The link to the state bar profile, in the pop-up ----------
    await sql("update feature_switches set state = 'everyone' where key = 'license_bar_link'; select 1");
    s = await open(browser, A, "&tab=talent&person=" + fid, null, { width: 751, height: 693 }); p = s.page;
    await waitFor(p, "Send message", 10000);
    await dela(p).getByRole("button", { name: "Send message" }).first().click();
    await dela(p).locator("#lic-ask").waitFor({ timeout: 8000 });
    t = await sr(p, "return r.querySelector('#lic-ask').innerText");
    ok(t.includes("Link to your state bar profile (optional)") && t.includes("You still confirm an email or have the video call."), "the pop-up has the optional link box with its line");
    m = await boxes(p);
    ok(m.send.bottom <= m.dlg.bottom && m.hit === "lic-send", "with the extra box the buttons are still inside the pop-up: " + JSON.stringify(m));
    await dela(p).locator("#lic-region").selectOption("CA");
    await dela(p).locator("#lic-num").fill("30" + A);
    await dela(p).locator("#lic-name").fill("Lena License");
    await dela(p).locator("#lic-m-video").check();
    await dela(p).locator("#lic-link").fill("javascript:alert(1)");
    await dela(p).locator("#lic-send").click();
    await p.waitForFunction(() => { const x = document.querySelector(".dela-host").shadowRoot.querySelector("#lic-msg"); return x && x.textContent && x.textContent !== "Saving..."; });
    t = await sr(p, "return r.querySelector('#lic-msg').textContent");
    ok(t.includes("That does not look like a link to a web page.") && (await focusId(p)) === "lic-link" && await sr(p, "return r.querySelector('#lic-link').getAttribute('aria-invalid') === 'true' && r.querySelector('#lic-msg').previousElementSibling.contains(r.querySelector('#lic-link'))"),
      "a bad link is refused, with the reason under the link box and the keyboard in it: " + t);
    // Step 154b (the check of 2026-12-26, note F): the refusal is in the error color, not grey like the hint above it
    ok(await sr(p, "const e = r.querySelector('#lic-msg'), hint = r.querySelector('#lic-body .hint, #lic-body .muted, #lic-body .small'); return e.className.split(' ').indexOf('bad') >= 0 && getComputedStyle(e).color !== getComputedStyle(r.querySelector('#lic-h')).color"), "the refusal in the pop-up is written in the error color");
    ok((await sql(`select count(*)::int n from licenses where person_id = ${person(A)} and status <> 'withdrawn'`))[0].n === 0, "no license was added with the bad link");
    await axe(p, "the license pop-up with a refused link", "#lic-ask");
    await p.screenshot({ path: path.join(SHOTS, "150-2-license-popup-link.png") });
    await dela(p).locator("#lic-link").fill(LINK.replace("https://", ""));
    await dela(p).locator("#lic-send").click();
    await p.waitForFunction(() => !document.querySelector(".dela-host").shadowRoot.querySelector("#lic-ask"), null, { timeout: 10000 });
    row = (await sql(`select status, profile_url from licenses where person_id = ${person(A)} and status <> 'withdrawn'`))[0];
    ok(row && row.status === "pending" && row.profile_url === LINK, "the license is sent with the link (https added), and still waits for the Lawfecta Team: " + JSON.stringify(row));
    await s.ctx.close();

    // ---------- Step 154b (AI review 161): the pop-up from "Book a call", while the license is being checked ----------
    s = await open(browser, A, "&tab=talent&person=" + fid, null, { width: 751, height: 693 }); p = s.page;
    await waitFor(p, "Book a call", 10000);
    await dela(p).getByRole("button", { name: "Book a call" }).first().click();
    await dela(p).locator("#lic-ask").waitFor({ timeout: 8000 });
    t = await sr(p, "return r.querySelector('#lic-ask').innerText");
    ok(t.includes("Your license is with the Lawfecta Team") && t.includes("Freelancers take calls only from verified attorneys."), "\"Book a call\" opens the pop-up for a license that is being checked: " + t.slice(0, 120));
    m = await sr(p, `const R = (e) => { const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, width: b.width, height: b.height }; };
      const d = R(r.querySelector('#lic-ask')), o = R(r.querySelector('#lic-ok')), hit = r.elementFromPoint(o.left + o.width / 2, o.top + o.height / 2);
      return { vh: innerHeight, dlg: d, ok: o, hit: hit ? hit.id : '' };`);
    ok(m.dlg.bottom <= m.vh && m.ok.bottom <= m.dlg.bottom && m.ok.top >= m.dlg.top && m.hit === "lic-ok", "its \"OK\" button is inside the pop-up and can be clicked: " + JSON.stringify(m));
    await dela(p).locator("#lic-ok").click();
    await p.waitForFunction(() => !document.querySelector(".dela-host").shadowRoot.querySelector("#lic-ask"), null, { timeout: 8000 });
    await s.ctx.close();

    // ---------- The Profile page: the link on a license being checked, and the box in "Add a license" ----------
    s = await open(browser, A, "&tab=profile"); p = s.page;
    await waitFor(p, "License verification", 10000);
    const lid = (await sql(`select id from licenses where person_id = ${person(A)} and status = 'pending'`))[0].id;
    ok((await sr(p, "const e = r.querySelector(a); return e ? e.value : null", "#lic-link-" + lid)) === LINK, "the Profile page shows the saved link on the license");
    await dela(p).locator("#lic-link-" + lid).fill("https://me:secret@apps.calbar.ca.gov/x");
    await dela(p).locator(".lic-link-row").getByRole("button", { name: "Save the link" }).click();
    await waitFor(p, "That does not look like a link to a web page.", 8000);
    ok((await sql(`select profile_url from licenses where id = '${lid}'`))[0].profile_url === LINK, "a bad link on the Profile page changes nothing");
    await dela(p).locator("#lic-link-" + lid).fill(LINK + "?v=2");
    await dela(p).locator(".lic-link-row").getByRole("button", { name: "Save the link" }).click();
    await waitFor(p, "Link saved. The Lawfecta Team can open it.", 8000);
    ok((await sql(`select profile_url from licenses where id = '${lid}'`))[0].profile_url === LINK + "?v=2", "a changed link is saved from the Profile page");
    await sr(p, "const d = [...r.querySelectorAll('details')].find((x) => x.querySelector('summary') && x.querySelector('summary').textContent === 'Add a license'); d.open = true");
    ok((await dela(p).locator("#prof-lic-link").count()) === 1 && (await text(p)).includes("Link to your state bar profile (optional)"), "\"Add a license\" on the Profile page has the link box");
    await axe(p, "the Profile page with the link boxes");
    await s.ctx.close();

    // ---------- The Lawfecta Team sees the link, with the website name, in the admin area ----------
    s = await open(browser, OWNER, "&tab=verify", "DELA-Admin"); p = s.page;
    await waitFor(p, "Attorney licenses", 10000);
    t = await sr(p, "const e = r.querySelector('[data-item=\"' + a + '\"] [data-bar-link]'); return e ? e.innerText : ''", lid);
    ok(t.includes("website: apps.calbar.ca.gov") && t.includes(LINK + "?v=2") && t.includes("The link does not show the license is theirs."), "the admin card shows the link, its website name and the caution: " + t);
    ok(await sr(p, "const e = r.querySelector('[data-item=\"' + a + '\"] [data-bar-link] a'); return e.target === '_blank' && e.rel.includes('noopener') && e.rel.includes('noreferrer') && e.getAttribute('href').indexOf('https://') === 0", lid), "the link opens in a new tab and tells the other website nothing about the admin area");
    ok((await sr(p, "return [...r.querySelectorAll('[data-item=\"' + a + '\"] details li')].map((x) => x.textContent).join(' | ')", lid)).includes("link set"), "the history lists the change of the link");
    await s.ctx.close();

    console.log("\nALL " + passed + " CHECKS PASSED");
  } finally {
    await sql(`update licenses set status = 'withdrawn' where person_id = ${person(A)}; select 1`).catch(() => {});
    if (before) await sql(`update feature_switches f set state = x.value from jsonb_each_text('${JSON.stringify(before)}'::jsonb) x where f.key = x.key; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
