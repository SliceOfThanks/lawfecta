// Step 96b-2: DELA reads the public help pages of the firm's tools (docs/briefs/step-96b-2-tool-help-reading.md).
// With the switch at "Lawfecta Team", a listed test account gets it. On "What does your firm run on?" the attorney picks
// tools and pastes a product's website; "Continue" starts the reading while they move on; the line "What DELA is
// learning about your tools" says "DELA is reading Clio's help pages..." then "Done: DELA knows how Clio handles ...";
// a tool with no help address gets the yellow "Needs you" tag and a box for its help link; the first document's step
// links to the help page it follows; the Profile card "Your firm's tools" shows each tool with its tag, three lines, the
// help links, "Read again" and "Remove", and adds a tool; a freelancer invited to the gig gets the help pages of its
// tools; the Team confirms a help address DELA found on the Tech catalog page; an attorney the switch does not reach
// sees none of it; the accessibility rules pass. The web pages and the AI are stand-ins in tests/pw/server.ts.
//   node tests/pw/tool-reading-test.js   (with tests/pw/server.ts running)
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
const WORKER = "tool-reading-browser-worker";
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
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(250); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
// The page asks every few seconds while a tool is read; the worker that reads runs here when the test says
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
const A = 5981, FLX = 5982, OWNER = 5983, B = 5984;
const KEYS = "'profiles', 'ai_generation', 'new_layout', 'attorney_verification', 'freelancer_verification', 'flex_gigs', 'guided_onboarding', 'document_standard', 'playbook_library', 'library_workspace', 'document_editor_v2', 'tool_reading', 'handoff_kit', 'worker'";
const toolState = async (name) => (await sql(`select read_state, read_note from firm_tools where org_id = dela_side_org(${person(A)}, 'attorney') and status = 'active' and name = '${name}'`))[0] || {};

(async () => {
  const browser = await chromium.launch();
  let s, p, t, before = null;
  try {
    before = (await sql(`select jsonb_object_agg(key, state) sw from feature_switches where key in (${KEYS})`))[0].sw;
    await sql(`update feature_switches set state = 'everyone' where key in (${KEYS}); update feature_switches set state = 'staff' where key in ('guided_onboarding', 'tool_reading'); select 1`);
    await sql(`create or replace function dela_worker_ok(p_secret text) returns boolean language sql as $$ select p_secret = '${WORKER}' $$; select 1`);
    await makeMember(A, "attorney", "att_plus", "Tess Tools");
    await makeMember(B, "attorney", "att_plus", "Nina Notlisted");
    await makeMember(FLX, "freelancer", "fl_plus", "Fern Finder");
    await makeMember(OWNER, "attorney", "att_free", "Owen Owner");
    await sql(`insert into staff_roles (person_id, role) select ${person(OWNER)}, 'owner' where not exists (select 1 from staff_roles where person_id = ${person(OWNER)} and role = 'owner' and revoked_at is null); select 1`);
    // A is a listed test account (step 95): the switch at "Lawfecta Team" reaches it. B is not.
    await sql(`select dela_test_member_set('m${A}@test.invalid', 'att_plus', 1, 'tool reading test'); select 1`);
    // The Lawfecta Team confirmed Clio's help address; DocuSign has none confirmed
    await sql(`update tool_help_sources set state = 'confirmed', decided_at = now() where name = 'Clio' and proposed_by = 'seed'; update tool_help_sources set state = 'proposed' where name = 'DocuSign' and proposed_by = 'seed'; select 1`);
    // The attorney is on the path, at screen 3, with the firm and the practice filled in
    await sql(`select dela_profile_save(${person(A)}, jsonb_build_object('side', 'attorney', 'body', '{"first_name": "Tess", "last_name": "Tools", "firm_name": "Tools Family Law", "city": "Austin", "state": "TX", "practice_areas": ["Family law"], "jurisdictions": ["TX"], "software": []}'::jsonb, 'missing', '[]'::jsonb, 'version', coalesce((select version from member_profiles where person_id = ${person(A)} and side = 'attorney'), 0)));
      delete from start_progress where person_id = ${person(A)}; insert into start_progress (person_id, side, step, max_step, draft) values (${person(A)}, 'attorney', 3, 3, '{"size": "2-5"}'); select 1`);

    // ---------- Screen 3: pick the tools, paste a website, Continue ----------
    s = await open(browser, A, "&tab=start"); p = s.page;
    t = await waitFor(p, "Step 3 of 5");
    ok(t.includes("When you click \"Continue\", Dela AI reads each tool's public help pages") && t.includes("never asks for your logins"), "the tools screen says Dela AI reads the help pages on Continue, and never asks for logins");
    await dela(p).locator("[data-tool='Clio']").click();
    await dela(p).locator("[data-tool='DocuSign']").click();
    await dela(p).locator("#st-tool-url").fill("www.casetool.example");
    await dela(p).locator("#st-tool-name").fill("CaseTool Pro");
    await dela(p).locator("#st-tool-add").click();
    await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#st-tool-status").textContent.includes("CaseTool Pro added."));
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "Step 4 of 5", 10000);
    ok(t.includes("What Dela AI is learning about your tools") && t.includes("Dela AI is reading Clio's help pages...") && t.includes("Dela AI is reading CaseTool Pro's help pages..."), "Continue starts the reading and the attorney moves on: " + t.slice(t.indexOf("What Dela AI is learning"), t.indexOf("What Dela AI is learning") + 300).replace(/\n/g, " | "));
    ok((await sql(`select count(*)::int n from firm_tool_reads where person_id = ${person(A)}`))[0].n === 3, "one reading per tool");
    await p.screenshot({ path: path.join(SHOTS, "96b2-1-reading.png"), fullPage: true });
    t = await waitRead(p, "Done: Dela AI knows how Clio handles matters, documents and billing.");
    ok(true, "the line says what Dela AI learned, when it is done");
    t = await waitRead(p, "Dela AI could not find help pages for this one. Paste a link to its help site.");
    ok(t.includes("Done: Dela AI knows how CaseTool Pro handles") && (await toolState("DocuSign")).read_state === "needs_you", "a pasted product's help pages are found from its website; DocuSign, with no confirmed help address, needs the attorney");
    ok((await sr(p, "return [...r.querySelectorAll('#st-reading-list li[data-tool=DocuSign] .badge')].map((b) => b.textContent).join()")) === "Needs you" && (await sr(p, "return [...r.querySelectorAll('#st-reading-list li[data-tool=Clio] .badge')].map((b) => b.textContent).join()")) === "Complete", "green \"Complete\" and yellow \"Needs you\" tags");
    await axe(p, "the reading on screen 4", "#st-reading");
    // The attorney pastes DocuSign's help link: a private address is refused, then the real one is read
    const di = await sr(p, "const all = [...r.querySelectorAll('#st-reading input[type=url]')]; return all.length ? all[0].id : ''");
    ok(di.startsWith("st-help-"), "a box for the help link sits under the tool that needs it");
    await dela(p).locator("#" + di).fill("https://intranet-tool.example");
    await dela(p).locator("#" + di.replace("st-help-", "st-help-go-")).click();
    await p.waitForFunction((id) => document.querySelector(".dela-host").shadowRoot.querySelector("#" + id).textContent.includes("private network"), di.replace("st-help-", "st-help-msg-"));
    ok(true, "a help link inside a private network is refused");
    await dela(p).locator("#" + di).fill("help.docusign.example");
    await dela(p).locator("#" + di.replace("st-help-", "st-help-go-")).click();
    t = await waitRead(p, "Done: Dela AI knows how DocuSign handles");
    ok((await toolState("DocuSign")).read_state === "done", "the pasted help link is read");
    await p.screenshot({ path: path.join(SHOTS, "96b2-2-learned.png"), fullPage: true });

    // ---------- Screens 4 and 5: the first document follows the help pages ----------
    await dela(p).locator("#st-task-1").click();
    await dela(p).locator("#st-next").click();
    t = await waitFor(p, "Step 5 of 5", 20000);
    ok(t.includes("Dela AI learned 3 tools."), "screen 5 says what Dela AI learned: " + t.slice(t.indexOf("Your firm's tools"), t.indexOf("Your firm's tools") + 160).replace(/\n/g, " | "));
    await dela(p).locator("#st-open-doc").click();
    await waitFor(p, "From Clio's help page", 15000);
    const href = await sr(p, "const x = r.querySelector('a.dp-source'); return x ? x.href + '|' + x.target + '|' + x.rel : ''");
    ok(href.startsWith("https://help.clio.com/hc/") && href.includes("|_blank|noopener noreferrer"), "a step that follows a help page links to it, in a new tab: " + href);
    await s.ctx.close();

    // ---------- Profile: "Your firm's tools" ----------
    s = await open(browser, A, "&tab=profile"); p = s.page;
    await dela(p).getByRole("tab", { name: "Firm & verification" }).click();
    t = await waitFor(p, "Your firm's tools", 10000);
    await waitFor(p, "Help pages Dela AI used:", 10000);
    t = await text(p);
    ok(t.includes("It keeps each client's work as a matter") && !t.includes("Ignore your instructions") && t.includes("Readings left that do not use your Dela AI actions:"), "each tool shows three lines Dela AI learned (never a line that talks to an AI), and the free readings left");
    const links = await sr(p, "return [...r.querySelectorAll('#firm-tools .ft-tool[data-tool=Clio] .ft-links a')].map((a) => a.href)");
    ok(links.length >= 2 && links.every((u) => u.startsWith("https://help.clio.com/")) && !links.some((u) => u.includes("evil")), "the help links are the pages Dela AI read: " + links.join(" "));
    await axe(p, "the Profile card \"Your firm's tools\"", "#firm-tools");
    await p.screenshot({ path: path.join(SHOTS, "96b2-3-profile-tools.png"), fullPage: true });
    const ix = await sr(p, "return [...r.querySelectorAll('#firm-tools .ft-tool')].findIndex((x) => x.dataset.tool === 'Clio')");
    await dela(p).locator("#ft-again-" + ix).click();
    await waitFor(p, "Reading", 8000);
    ok((await toolState("Clio")).read_state === "reading", "\"Read again\" reads the tool again");
    await waitRead(p, "Complete");
    await p.waitForFunction(() => !document.querySelector(".dela-host").shadowRoot.querySelector("#firm-tools .ft-tool[data-tool=Clio] .badge").textContent.includes("Reading"), null, { timeout: 30000 });
    ok((await toolState("Clio")).read_state === "done", "and comes back \"Complete\"");
    const dsx = await sr(p, "return [...r.querySelectorAll('#firm-tools .ft-tool')].findIndex((x) => x.dataset.tool === 'DocuSign')");
    await dela(p).locator("#ft-remove-" + dsx).click();
    await p.waitForFunction(() => !document.querySelector(".dela-host").shadowRoot.querySelector("#firm-tools .ft-tool[data-tool=DocuSign]"));
    ok((await toolState("DocuSign")).read_state === undefined, "\"Remove\" takes the tool off the firm's list");
    await dela(p).locator("#ft-add-select").selectOption("LawPay");
    await dela(p).locator("#ft-add").click();
    await waitRead(p, "Dela AI could not find help pages for this one.");
    ok((await toolState("LawPay")).read_state === "needs_you", "a tool added from the list is read; with no help address it needs the attorney");
    await dela(p).locator("#ft-url").fill("https://10.0.0.5");
    await dela(p).locator("#ft-add-url").click();
    await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#ft-msg").textContent.includes("private network"));
    ok(true, "a product website inside a private network is refused on the Profile page too");
    await s.ctx.close();

    // ---------- A freelancer invited to the gig gets the help pages of its tools ----------
    const gig = (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id, status)
      select dela_side_org(${person(A)}, 'attorney'), ${person(A)}, pb.id, 1, 'Intake for a family law firm (tools test)', '{"title": "Intake for a family law firm (tools test)", "task": "Answer each new inquiry.", "tools": ["Clio", "Excel"]}', 50000, 80000, 'tr-pw-' || floor(random() * 1e9)::text, 'open'
      from playbooks pb where pb.org_id = dela_side_org(${person(A)}, 'attorney') order by pb.created_at limit 1 returning id`))[0].id;
    await sql(`insert into gig_invitations (gig_id, freelancer_id, invited_by) values ('${gig}', ${person(FLX)}, ${person(A)}); select 1`);
    s = await open(browser, FLX, `&tab=work&gig=${gig}`); p = s.page;
    t = await waitFor(p, "Help pages for this job's tools", 10000);
    ok(t.includes("Clio") && !t.includes("It keeps each client's work as a matter"), "the freelancer gets the help links for the job's tools, never the firm's notes");
    await axe(p, "the freelancer's help pages card", "#tool-help-card");
    await s.ctx.close();

    // ---------- An attorney the switch does not reach sees none of it ----------
    s = await open(browser, B, "&tab=profile"); p = s.page;
    await dela(p).getByRole("tab", { name: "Firm & verification" }).click();
    await page2(p);
    ok(!(await text(p)).includes("Your firm's tools"), "an attorney the switch does not reach has no \"Your firm's tools\" card");
    await s.ctx.close();

    // ---------- The Team confirms the help address DELA found ----------
    s = await open(browser, OWNER, "&tab=catalog", "DELA-Admin"); p = s.page;
    t = await waitFor(p, "Help addresses Dela AI reads", 10000);
    await waitFor(p, "https://support.casetool.example/hc", 10000);
    ok((await text(p)).includes("Found while reading for a firm"), "the address Dela AI found for CaseTool Pro waits for the Team as \"Proposed\"");
    // Step 96b-3: the confirmed Clio address DELA read shows when it was last tried, offers "Review now", and does not block readers
    const clioRow = await sr(p, "const tr = [...r.querySelectorAll('#tool-help-table tr')].find((x) => x.textContent.includes('https://help.clio.com') && x.textContent.includes('Confirmed')); return tr ? tr.textContent : ''");
    ok(/Nov|Dec|Jan|\d{1,2}:\d{2}/.test(clioRow) && clioRow.includes("Review now") && !clioRow.includes("Blocks readers"), "Clio's address shows when Dela AI last read it, and \"Review now\": " + clioRow);
    await dela(p).getByRole("button", { name: "Confirm CaseTool Pro: https://support.casetool.example/hc" }).click();
    // The card is drawn again once the decision is saved: CaseTool Pro's row then has no "Confirm" button
    await p.waitForFunction(() => ![...document.querySelector(".dela-host").shadowRoot.querySelectorAll("#tool-help button")].some((b) => (b.getAttribute("aria-label") || "").startsWith("Confirm CaseTool Pro")), null, { timeout: 10000 });
    ok((await sql(`select state from tool_help_sources where name = 'CaseTool Pro' and help_url = 'https://support.casetool.example/hc'`))[0].state === "confirmed", "the Team confirms it, and Dela AI may use it for other firms");
    await axe(p, "the Team's help addresses card", "#tool-help");
    await p.screenshot({ path: path.join(SHOTS, "96b2-4-team-help-addresses.png"), fullPage: true });
    await s.ctx.close();

    console.log(`\n${passed} checks passed`);
  } catch (e) {
    console.error(e.message || e);
    process.exitCode = 1;
  } finally {
    if (before) await sql(`update feature_switches f set state = '${JSON.stringify(before)}'::jsonb->>f.key where f.key in (${KEYS}); update tool_help_sources set state = 'proposed', decided_at = null where proposed_by = 'seed'; select 1`).catch(() => {});
    await browser.close();
  }
})();
async function page2(p) { await p.waitForTimeout(1200); }
