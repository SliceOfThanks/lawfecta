// Step 96b-3: what DELA knows about a tool when its help site cannot be read (docs/briefs/step-96b-3-tool-materials.md).
// Clio's confirmed help address answers with 403 and a "Just a moment..." bot check, as on the live check of 2026-11-29.
// The attorney adds Clio and reads "Clio's help site does not let automatic readers in. The Lawfecta Team adds what DELA
// needs to know about it." The owner sees "Blocks readers" on the Tech catalog page, adds a PDF and a video with its
// captions to Clio in "What DELA knows when a help site cannot be read" (the notice "Do not upload client information"
// is there), and sees DELA's note with each step's source (the PDF's page, the video's time). The attorney's Clio is
// then "Complete", "From the Lawfecta Team's materials", and a freelancer invited to a gig with Clio sees the files'
// titles, never a link to the private files. The accessibility rules pass. The web pages and the AI are stand-ins in
// tests/pw/server.ts.
//   node tests/pw/tool-materials-test.js   (with tests/pw/server.ts running)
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
const WORKER = "tool-materials-browser-worker";
async function worker() { for (let i = 0; i < 3; i++) await fetch(BASE + "/api/worker", { method: "POST", headers: { "x-dela-worker": WORKER } }).catch(() => {}); }
async function open(browser, uid, query, widget) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: "America/Chicago" });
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
async function waitRead(page, words, ms) {
  const end = Date.now() + (ms || 30000);
  let t = "";
  while (Date.now() < end) { await worker(); t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(1500); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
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
// A small real PDF with one line of text on each page
function makePdf(pages) {
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  pages.forEach((t, i) => {
    const st = `BT /F1 12 Tf 72 720 Td (${t}) Tj ET`;
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`);
    objs.push(`<< /Length ${st.length} >>\nstream\n${st}\nendstream`);
  });
  let out = "%PDF-1.4\n";
  const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(out, "latin1");
}
const MP4 = Buffer.from([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32, 0, 0, 0, 0, 0x6d, 0x70, 0x34, 0x32, 0x69, 0x73, 0x6f, 0x6d, 1, 2, 3, 4]);
const VTT = "WEBVTT\n\n00:00:01.000 --> 00:00:04.000\nIn Clio, open Billing.\n\n00:04:05.500 --> 00:04:09.000\nOpen the bill, then click Send.\n";

const A = 5991, FLX = 5992, OWNER = 5993;
const KEYS = "'profiles', 'ai_generation', 'new_layout', 'attorney_verification', 'flex_gigs', 'guided_onboarding', 'document_standard', 'playbook_library', 'tool_reading', 'worker'";
const BLOCKED = "https://help.blocked-clio.example";

(async () => {
  const browser = await chromium.launch();
  let s, p, t, before = null, clioWas = [];
  try {
    before = (await sql(`select jsonb_object_agg(key, state) sw from feature_switches where key in (${KEYS})`))[0].sw;
    clioWas = await sql("select id, state from tool_help_sources where lower(name) = 'clio'");
    await sql(`update feature_switches set state = 'everyone' where key in (${KEYS}); update feature_switches set state = 'staff' where key in ('guided_onboarding', 'tool_reading'); select 1`);
    await sql(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$; select 1`);
    await makeMember(A, "attorney", "att_plus", "Cleo Clio");
    await makeMember(FLX, "freelancer", "fl_plus", "Finn Freelancer");
    await makeMember(OWNER, "attorney", "att_free", "Olga Owner");
    await sql(`insert into staff_roles (person_id, role) select ${person(OWNER)}, 'owner' where not exists (select 1 from staff_roles where person_id = ${person(OWNER)} and role = 'owner' and revoked_at is null); select 1`);
    await sql(`select dela_test_member_set('m${A}@test.invalid', 'att_plus', 1, 'tool materials test'); select 1`);
    // Clio's confirmed help address sits behind a bot check
    await sql(`select dela_admin_tool_help_add(${person(OWNER)}, 'Clio', '${BLOCKED}'); select 1`);
    await sql(`select dela_profile_save(${person(A)}, jsonb_build_object('side', 'attorney', 'body', '{"first_name": "Cleo", "last_name": "Clio", "firm_name": "Clio Users Law", "city": "Austin", "state": "TX", "practice_areas": ["Family law"], "jurisdictions": ["TX"], "software": []}'::jsonb, 'missing', '[]'::jsonb, 'version', coalesce((select version from member_profiles where person_id = ${person(A)} and side = 'attorney'), 0))); select 1`);

    // ---------- The attorney adds Clio: its help site blocks readers, and the card says why ----------
    s = await open(browser, A, "&tab=profile"); p = s.page;
    await dela(p).getByRole("tab", { name: "Firm & verification" }).click();
    await waitFor(p, "Your firm's tools", 10000);
    await dela(p).locator("#ft-add-select").selectOption("Clio");
    await dela(p).locator("#ft-add").click();
    t = await waitRead(p, "Clio's help site does not let automatic readers in. The Lawfecta Team adds what Dela AI needs to know about it.");
    ok(!t.includes("Dela AI could not find help pages for this one"), "never \"could not find help pages\" for a site that blocks readers");
    ok((await sr(p, "return r.querySelector('#firm-tools .ft-tool[data-tool=Clio] .badge').textContent")) === "The Team adds it", "the tag says the Team adds it");
    ok((await sr(p, "return !!r.querySelector('#firm-tools .ft-tool[data-tool=Clio] input[type=url]')")) === false, "no box asking the attorney for a link that cannot help");
    await p.screenshot({ path: path.join(SHOTS, "96b3-1-blocked.png"), fullPage: true });
    await s.ctx.close();

    // ---------- The owner: "Blocks readers", then a PDF and a video with its captions for Clio ----------
    s = await open(browser, OWNER, "&tab=catalog", "DELA-Admin"); p = s.page;
    await waitFor(p, "Help addresses Dela AI reads", 10000);
    t = await waitFor(p, "What Dela AI knows when a help site cannot be read", 10000);
    const row = await sr(p, "const tr = [...r.querySelectorAll('#tool-help-table tr')].find((x) => x.textContent.includes('blocked-clio')); return tr ? tr.textContent : ''");
    ok(row.includes("Blocks readers") && /\d{4}|\d{1,2}:\d{2}/.test(row) && row.includes("Review now"), "the address is marked \"Blocks readers\" with the date Dela AI last tried, and offers \"Review now\": " + row);
    await waitFor(p, "Do not upload client information.");
    await p.waitForFunction(() => !!document.querySelector(".dela-host").shadowRoot.querySelector("#tm-name"));
    await dela(p).locator("#tm-name").selectOption("Clio");
    await p.waitForFunction(() => { const x = document.querySelector(".dela-host").shadowRoot.querySelector("#tm-product"); return x && x.dataset.tool === "Clio"; });
    await dela(p).locator("#tm-file").setInputFiles({ name: "clio-billing.pdf", mimeType: "application/pdf", buffer: makePdf(["Clio Billing guide. Matters hold the bills.", "To create a bill, open Billing, click New bill, then Generate."]) });
    await dela(p).locator("#tm-file-title").fill("Clio billing guide");
    await dela(p).locator("#tm-add-file").click();
    await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot; return !!r.querySelector('#tm-table tr[data-material="Clio billing guide"]') && !!r.querySelector("#tm-lines"); }, null, { timeout: 20000 });
    ok((await sql("select status, storage_path like 'team/tools/%' p from tool_team_materials where title = 'Clio billing guide'"))[0].p === true, "the PDF is in private storage");
    await dela(p).locator("#tm-file").setInputFiles({ name: "clio-billing.mp4", mimeType: "video/mp4", buffer: MP4 });
    await dela(p).locator("#tm-file-title").fill("Clio billing video");
    await dela(p).locator("#tm-transcript").setInputFiles({ name: "clio-billing.vtt", mimeType: "text/vtt", buffer: Buffer.from(VTT) });
    await dela(p).locator("#tm-add-file").click();
    await p.waitForFunction(() => { const tr = document.querySelector(".dela-host").shadowRoot.querySelector('#tm-table tr[data-material="Clio billing video"]'); return tr && tr.textContent.includes("Ready"); }, null, { timeout: 20000 });
    t = await waitFor(p, "Source: Clio billing video, at 4:05", 15000);
    ok(t.includes("Source: Clio billing guide, page 2") && t.includes("words from clio-billing.vtt"), "Dela AI's note names each step's source: the PDF's page and the video's time");
    ok(t.includes("Clio keeps each client's work as a matter"), "the Team sees the note Dela AI wrote");
    await axe(p, "the Team materials card", "#tool-materials");
    await p.screenshot({ path: path.join(SHOTS, "96b3-2-team-materials.png"), fullPage: true });
    await s.ctx.close();

    // ---------- The attorney's Clio now has the Team's note ----------
    s = await open(browser, A, "&tab=profile"); p = s.page;
    await dela(p).getByRole("tab", { name: "Firm & verification" }).click();
    t = await waitFor(p, "From the Lawfecta Team's materials", 15000);
    ok((await sr(p, "return r.querySelector('#firm-tools .ft-tool[data-tool=Clio] .badge').textContent")) === "Complete" && t.includes("Clio keeps each client's work as a matter"), "Clio is \"Complete\", from the Lawfecta Team's materials");
    const src = await sr(p, "return [...r.querySelectorAll('#firm-tools .ft-tool[data-tool=Clio] .ft-team-sources li')].map((x) => x.textContent + (x.querySelector('a') ? ' (link)' : ''))");
    ok(src.includes("Clio billing guide") && src.includes("Clio billing video"), "the Team's materials are listed by title, never as a link to the file: " + src.join(", "));
    await axe(p, "the Profile card with the Team's note", "#firm-tools");
    await p.screenshot({ path: path.join(SHOTS, "96b3-3-attorney-team-note.png"), fullPage: true });
    await s.ctx.close();

    // ---------- A freelancer invited to a gig with Clio ----------
    const pb = (await sql(`insert into playbooks (org_id, title, request_id, created_by) values (dela_side_org(${person(A)}, 'attorney'), 'Bill a client (materials test)', 'tm-pb-' || floor(random() * 1e9)::text, ${person(A)}) returning id`))[0].id;
    const gig = (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id, status)
      values (dela_side_org(${person(A)}, 'attorney'), ${person(A)}, '${pb}', 1, 'Monthly bills in Clio (materials test)', '{"title": "Monthly bills in Clio (materials test)", "task": "Make the monthly bills.", "tools": ["Clio"]}', 50000, 80000, 'tm-pw-' || floor(random() * 1e9)::text, 'open') returning id`))[0].id;
    await sql(`insert into gig_invitations (gig_id, freelancer_id, invited_by) values ('${gig}', ${person(FLX)}, ${person(A)}); select 1`);
    s = await open(browser, FLX, `&tab=work&gig=${gig}`); p = s.page;
    t = await waitFor(p, "Help pages for this job's tools", 10000);
    ok(t.includes("Clio billing guide (From the Lawfecta Team's materials)") && !t.includes("Clio keeps each client's work"), "the freelancer sees the files' titles from the Team's materials, never the note");
    ok((await sr(p, "return [...r.querySelectorAll('#tool-help-card a')].filter((a) => a.href.includes('storage') || a.href.includes('team/tools')).length")) === 0, "no link to a private file");
    await axe(p, "the freelancer's help card with the Team's materials", "#tool-help-card");
    await s.ctx.close();

    console.log(`\n${passed} tool materials checks passed`);
  } catch (e) {
    console.error(e.message);
    if (p) await p.screenshot({ path: path.join(SHOTS, "96b3-failure.png"), fullPage: true }).catch(() => null);
    process.exitCode = 1;
  } finally {
    // Leave Clio's help addresses as they were, and the switches
    for (const c of clioWas) await sql(`update tool_help_sources set state = '${c.state}' where id = '${c.id}'; select 1`).catch(() => null);
    await sql(`update tool_help_sources set state = 'rejected' where help_url = '${BLOCKED}'; select 1`).catch(() => null);
    if (before) for (const [k, v] of Object.entries(before)) await sql(`update feature_switches set state = '${v}' where key = '${k}'; select 1`).catch(() => null);
    await browser.close();
  }
})();
