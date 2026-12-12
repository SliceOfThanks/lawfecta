// The Tech catalog follows a Google Sheet (docs/briefs/catalog-sheet.md). The owner opens the admin area, Tech catalog:
// the card "Google Sheet" refuses the sheet's edit link, takes the published CSV link and reads it at once; a changed
// partner label shows after "Read the sheet now"; a "Maybe" in lawfecta_partner changes nothing and names the row; a
// sheet that removes 5 tools waits for "Confirm and replace the catalog" (and "Cancel"); "Download the current catalog"
// gives the template's columns. The card "Suggested by members" lists a firm's tool without the firm, "Copy as a row"
// copies a ready row, and once the Apps Script address is saved the suggestions are sent to it. The accessibility rules
// pass. Google and the Apps Script are stand-ins in tests/pw/server.ts.
//   node tests/pw/catalog-sheet-test.js   (with tests/pw/server.ts running)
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
const WORKER = "catalog-sheet-browser-worker";
async function worker() { for (let i = 0; i < 2; i++) await fetch(BASE + "/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }).catch(() => {}); }
async function sheet(csv) { await fetch(BASE + "/test/sheet", { method: "POST", body: csv }); }
async function open(browser, uid, query, widget) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: "America/Chicago", acceptDownloads: true });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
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
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(250); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const status = (p) => sr(p, "const x = r.querySelector('#sheet-status'); return x ? x.innerText : ''");
async function waitStatus(p, words) {
  const end = Date.now() + 10000;
  let t = "";
  while (Date.now() < end) { t = await status(p); if (t.includes(words)) return t; await p.waitForTimeout(250); }
  throw new Error("FAILED: the sheet card did not say \"" + words + "\". It says: " + t);
}
const person = (bd) => `(select id from people where bd_member_id = ${bd})`;
async function makeMember(bd, side, plan, name) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side(${person(bd)}, '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const axe = async (page, what, within) => {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
  const v = await page.evaluate(async (w) => {
    const r = await window.axe.run({ include: [[".dela-host", w]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return r.violations.map((x) => x.id + " (" + x.impact + "): " + x.nodes.slice(0, 3).map((n) => n.target.join(" ") + " [" + (n.failureSummary || "").split("\n").slice(1, 3).join("; ").slice(0, 160) + "]").join(" || "));
  }, within);
  ok(v.length === 0, "accessibility rules pass on " + what + (v.length ? ": " + v.join(" ### ") : ""));
};

const FILE = fs.readFileSync(path.join(ROOT, "data", "tech-catalog", "catalog-2026-11-05.csv"), "utf8");
const LINES = FILE.trimEnd().split(/\r?\n/);
const edit = (fn) => [LINES[0], ...LINES.slice(1).map(fn)].join("\n") + "\n";
const SHEET = "https://docs.google.com/spreadsheets/d/e/2PACX-browser-test/pub?gid=696827543&single=true&output=csv";
const SCRIPT = "https://script.google.com/macros/s/AKfycbBrowserTest0123456789/exec";
const OWNER = 6491, ATT = 6492;
const SUGGESTED = "Briefcase Pro Browser";

(async () => {
  const browser = await chromium.launch();
  let s, p, t;
  try {
    await sql(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$; select 1`);
    await sql(`update settings set value = '""' where key in ('catalog.sheet_csv_url', 'catalog.sheet_script_url'); select 1`);
    await makeMember(OWNER, "attorney", "att_free", "Olive Owner");
    await makeMember(ATT, "attorney", "att_plus", "Private Firmname");
    await sql(`insert into staff_roles (person_id, role) select ${person(OWNER)}, 'owner' where not exists (select 1 from staff_roles where person_id = ${person(OWNER)} and role = 'owner' and revoked_at is null); select 1`);
    await sql(`insert into firm_tools (org_id, name, url, source, added_by) select dela_side_org(${person(ATT)}, 'attorney'), '${SUGGESTED}', 'https://www.briefcasepro.example', 'pasted', ${person(ATT)}
      where not exists (select 1 from firm_tools where name = '${SUGGESTED}' and status = 'active'); select dela_catalog_suggestions_refresh(); select 1`);
    await sheet(FILE);

    // ---------- The owner saves the link: the edit link is refused, the published link is read at once ----------
    s = await open(browser, OWNER, "&tab=catalog", "DELA-Admin"); p = s.page;
    t = await waitFor(p, "Google Sheet link (published as CSV)", 10000);
    ok((await status(p)).includes("No sheet link is saved"), "no link yet: Dela AI does not read a sheet");
    ok(t.includes("Download the current catalog") && t.includes("Read the sheet now") && t.includes("Apps Script web address"), "the card has its buttons and both boxes");
    await dela(p).locator("#sheet-url").fill("https://docs.google.com/spreadsheets/d/1FUX/edit#gid=696827543");
    await dela(p).locator("#sheet-url-save").click();
    await waitFor(p, "That is not a link published as CSV");
    ok(true, "the sheet's edit link is refused with what to do instead");
    await dela(p).locator("#sheet-url").fill(SHEET);
    await dela(p).locator("#sheet-url-save").click();
    await p.waitForFunction(() => { const x = document.querySelector(".dela-host").shadowRoot.querySelector("#sheet-status"); return x && !x.innerText.includes("No sheet link"); }, null, { timeout: 10000 });
    t = await status(p);
    if (t.includes("Waiting for you")) {
      // The test database may hold another catalog from an earlier suite: take the sheet as it is
      await dela(p).locator("#sheet-confirm").click();
      t = await waitStatus(p, "Read");
    }
    ok(/Read \d{1,2}:\d{2}/.test(t) && t.includes("33 tools"), "saved and read at once: " + t);
    await p.screenshot({ path: path.join(SHOTS, "sheet-1-saved.png"), fullPage: true });

    // ---------- A partner label changed in the sheet ----------
    await sheet(edit((l) => (l.startsWith("clio-manage,") ? l.replace(/,No,active,(\d{4}-\d{2}-\d{2})$/, ",Yes,active,$1") : l)));
    await dela(p).locator("#sheet-read").click();
    t = await waitStatus(p, "1 changed (Clio Manage: lawfecta_partner Yes)");
    ok(true, "Read the sheet now: " + t.split("\n")[0]);
    const partner = await sr(p, "const tr = [...r.querySelectorAll('table tr')].find((x) => x.textContent.includes('clio-manage')); return tr ? tr.querySelector('[data-label=Partner]').textContent : ''");
    ok(partner === "Yes", "Clio Manage shows Yes under Partner");
    await dela(p).locator("#sheet-read").click();
    await waitStatus(p, "33 tools, no change");
    ok(true, "reading again: no change");

    // ---------- A mistake in the sheet changes nothing ----------
    const row = LINES.findIndex((l) => l.startsWith("mycase,")) + 1;
    await sheet(edit((l) => (l.startsWith("mycase,") ? l.replace(/,No,active,(\d{4}-\d{2}-\d{2})$/, ",Maybe,active,$1") : l)));
    await dela(p).locator("#sheet-read").click();
    t = await waitStatus(p, `Not read: row ${row}, column lawfecta_partner: Use Yes or No.`);
    ok(t.includes("Nothing changed"), "a Maybe names the row and column and changes nothing");
    ok((await sr(p, "return r.querySelectorAll('#sheet-problems tbody tr').length")) >= 1, "the problems are listed in a table");
    await axe(p, "the Google Sheet card with a problem", "#catalog-sheet");
    await p.screenshot({ path: path.join(SHOTS, "sheet-2-problem.png"), fullPage: true });

    // ---------- Five tools gone: waits; Cancel, then Confirm ----------
    const keep = LINES.filter((l) => !/^(stable|harvey|calendly|zoom|lawpay),/.test(l));
    await sheet(keep.join("\n") + "\n");
    await dela(p).locator("#sheet-read").click();
    t = await waitStatus(p, "Waiting for you: the sheet would remove 5 tools");
    ok(t.includes("Confirm and replace the catalog") && t.includes("Cancel"), "the read waits, with both buttons");
    ok(t.includes("Stable") && t.includes("Harvey"), "it names the tools it would remove");
    await axe(p, "the Google Sheet card waiting for the Team", "#catalog-sheet");
    await p.screenshot({ path: path.join(SHOTS, "sheet-3-waiting.png"), fullPage: true });
    await dela(p).locator("#sheet-cancel").click();
    t = await waitStatus(p, "Cancelled: the catalog stays as it was until the sheet changes.");
    ok((await text(p)).includes("Tools in the catalog now (33)"), "Cancel: still 33 tools");
    await sheet(keep.filter((l) => !l.startsWith("filevine,")).join("\n") + "\n");
    await dela(p).locator("#sheet-read").click();
    await waitStatus(p, "Waiting for you: the sheet would remove 6 tools");
    await dela(p).locator("#sheet-confirm").click();
    await waitFor(p, "Tools in the catalog now (27)");
    ok(true, "Confirm and replace the catalog: 27 tools");
    await sheet(FILE);
    await dela(p).locator("#sheet-read").click();
    t = await waitStatus(p, "6 added");
    ok((await text(p)).includes("Tools in the catalog now (33)"), "the sheet back as it was: 33 tools");

    // ---------- Download the current catalog ----------
    const [dl] = await Promise.all([p.waitForEvent("download"), dela(p).locator("#catalog-download").click()]);
    const csv = fs.readFileSync(await dl.path(), "utf8").replace(/^﻿/, "");
    ok(/^tech-catalog-\d{4}-\d{2}-\d{2}\.csv$/.test(dl.suggestedFilename()), "the file is named " + dl.suggestedFilename());
    ok(csv.split(/\r?\n/)[0] === LINES[0] && csv.trimEnd().split(/\r?\n/).length === 34, "the template's columns in order, and 33 tools");

    // ---------- Suggested by members ----------
    t = await text(p);
    ok(t.includes(SUGGESTED) && !t.includes("Private Firmname"), "the suggested tool is listed, never the member or firm");
    ok((await sr(p, "return r.querySelector('#suggest-status').textContent")).startsWith("Suggestions are not sent to the sheet: no Apps Script web address"), "the card says why nothing is sent yet");
    await dela(p).getByRole("button", { name: "Copy as a row: " + SUGGESTED }).click();
    await waitFor(p, "Copied. Paste it on the first empty row");
    const copied = (await p.evaluate(() => navigator.clipboard.readText())).split("\t");
    ok(copied.length === 31 && copied[0] === "briefcase-pro-browser" && copied[1] === SUGGESTED && copied[3] === "https://www.briefcasepro.example" && copied[28] === "No" && copied[29] === "active" && /^\d{4}-\d{2}-\d{2}$/.test(copied[30]),
      "Copy as a row: tool_id, name, website, Partner No, status active, today, in the catalog's 31 columns");
    await axe(p, "the Suggested by members card", "#catalog-suggestions");
    await p.screenshot({ path: path.join(SHOTS, "sheet-4-suggestions.png"), fullPage: true });
    await dela(p).locator("#script-url").fill(SCRIPT);
    await dela(p).locator("#script-url-save").click();
    await waitFor(p, "Suggestions are sent with the next read");
    await sql(`update jobs set idempotency_key = idempotency_key || ':done:' || id where kind = 'catalog_sheet_sync'; select 1`);
    await worker();
    const posts = await (await fetch(BASE + "/test/script-posts")).json();
    ok(posts.length >= 1 && posts.some((b) => JSON.parse(b).payload.includes(SUGGESTED)) && !posts.some((b) => b.includes("Private Firmname")), "the suggestion went to the Apps Script, signed, without the member");
    await p.reload();
    await waitFor(p, "Suggestions sent to the sheet");
    ok(true, "the card says they were sent");
    await s.ctx.close();
    console.log(`\n${passed} catalog sheet checks passed`);
  } catch (e) {
    console.error(e.message);
    if (p) await p.screenshot({ path: path.join(SHOTS, "sheet-failure.png"), fullPage: true }).catch(() => null);
    process.exitCode = 1;
  } finally {
    // The suites after this one run without a sheet
    await sql(`update settings set value = '""' where key in ('catalog.sheet_csv_url', 'catalog.sheet_script_url'); update jobs set status = 'canceled' where kind = 'catalog_sheet_sync' and status in ('queued', 'delayed'); select 1`).catch(() => null);
    await browser.close();
  }
})();
