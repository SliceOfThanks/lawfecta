// Browser test of step 134: one process document, the SOP (switch sop_one_document).
// An SOP's page keeps seven sections and the swimlane chart; its other parts are boxes under the "Details" tab of
// "Ask Dela AI"; "AI review" and "Checklist" are one "Review" tab; a step can start a phase; "Use my steps" draws the
// chart and the page says when the steps changed after it; "Write it with Dela AI" fills an empty box (AI stand-in in
// tests/pw/server.ts) and never keeps a made-up target; "Share with the freelancer" is saved in the document; a
// reader sees only the filled boxes; with the switch off the page is the one from before.
// Real widgets, api and database. Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/sop-one-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
const ATT = 5760, RD = 5761;
const WIDE = { viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 };

async function open(browser, uid, query) {
  const ctx = await browser.newContext(WIDE);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${query || ""}`);
  await page.locator(".dela-host").locator(".dp-page, .doc-grid").first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(700);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
async function until(fn, ms) { const end = Date.now() + (ms || 10000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 250)); } return false; }
// The page as a person sees it
const seen = (page) => inShadow(page, (r) => {
  const q = (s) => [].slice.call(r.querySelectorAll(s)), vis = (e) => !!e && e.getClientRects().length > 0;
  return { heads: q(".dp-page .dp-sec .dp-h").map((x) => x.textContent.trim()), tabs: q(".ew-tabs .ew-tab .ew-tab-f").map((x) => x.textContent.trim()),
    boxes: q(".so-box").filter(vis).map((b) => b.querySelector(".so-name").textContent + " · " + b.querySelector(".so-sum").textContent), boxesIn: (() => { const b = r.querySelector("#so-boxes"); return !b || !vis(b) ? "" : b.closest("#ew-ask") ? "pane" : b.closest("#so-more") ? "page" : "?"; })(),
    open: q(".so-box[open]").map((b) => b.getAttribute("data-box")), filled: q(".so-box.filled").map((b) => b.getAttribute("data-box")),
    outHeads: q("#ew-outline .so-out-h").map((x) => x.textContent), outBoxes: q("#ew-outline .so-out").map((b) => b.textContent.trim() + (b.classList.contains("filled") ? " •" : "")),
    fixH: (r.querySelector("#qc-fix-h") || {}).textContent || "", suggests: !!r.querySelector("#so-suggests-h"), phases: q(".so-phase").map((x) => x.textContent.trim()),
    chart: !!r.querySelector("#sl-sec"), fromBtn: (r.querySelector("#sl-from-stages") || {}).textContent || "", stale: vis(r.querySelector("#so-stale")), chartBoxes: q(".sl-box").length, stages: q(".sl-hdr[data-stage]").map((g) => g.getAttribute("aria-label")),
    shares: q(".so-share input").map((c) => c.id + "=" + c.checked), writes: q(".so-write").filter((w) => !w.hidden).map((w) => w.querySelector("button").id), lead: !!r.querySelector("#so-lead"), sens: /Never enter sensitive data/.test((r.querySelector("#so-sens") || {}).textContent || "") };
});

const STEP = (text, role, stage) => ({ text, role: role || "Paralegal", stage: stage || "", raci: { [role || "Paralegal"]: "R" } });
const BODY = (title, more) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "File every motion the same way so nothing is missed.", scope: "Every motion in a family law matter.", trigger: "The attorney asks for a motion.", before_you_start: ["Access to Clio"],
  steps: [STEP("Draft the motion."), STEP("Review the draft.", "Attorney"), STEP("File the motion with the court.")],
  timing: "Within two business days.", quality_check: ["The filed copy is in the file"], done_when: "The filed motion is saved in Clio.", related_links: [{ label: "Motion template", url: "https://example.com/template", kind: "with" }], ...(more || {}) });

(async () => {
  const browser = await chromium.launch();
  const keys = "('playbook_library', 'ai_generation', 'document_standard', 'document_editor_v2', 'editor_workspace', 'document_images', 'swimlane_editor', 'client_details_allowed', 'sop_one_document')";
  // Every switch goes back to what it was, whatever happens (the suites share one database)
  const was = await sql("select key, state from feature_switches where key in " + keys);
  let s;
  try {
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    for (const [bd, name] of [[ATT, "Sonia Sop"], [RD, "Rita Reader"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), 'attorney', 'att_business', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    const who = async (m) => (await sql(`select (select id from people where bd_member_id = ${m}) att, dela_side_org((select id from people where bd_member_id = ${m}), 'attorney') org`))[0];
    const me = await who(ATT), rd = await who(RD);
    await sql(`insert into org_members (org_id, person_id, member_role) values ('${me.org}', '${rd.att}', 'member') on conflict do nothing;
      insert into library_roles (org_id, person_id, role, added_by) values ('${me.org}', '${rd.att}', 'viewer', '${me.att}') on conflict do nothing; select 1`);
    await sql(`select dela_doc_firm_save('${me.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    const run = Date.now();
    let made = 0;
    const make = async (body) => {
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle)
        values ('${me.org}', '${body.title}', 'draft', 1, 80, 'sop1-${run}-${++made}', '${me.att}', 'sop', 'INT') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, '${JSON.stringify(body).replace(/'/g, "''")}', '${me.att}'); select 1`);
      return id;
    };
    const A = await make(BODY("Filing a motion")), B = await make(BODY("Serving a motion", { scope: "", quality_check: [], timing: "", related_links: [] }));
    const url = (id) => "&tab=library&pb=" + id;
    const kept = async (id) => ((await sql(`select body from playbook_working where playbook_id = '${id}' and person_id = '${me.att}'`))[0] || {}).body || null;
    const keptWhen = async (id, fn) => { let b = null; const okay = await until(async () => { b = await kept(id); return !!(b && fn(b)); }, 12000); return okay ? b : null; };

    // ---------- The page: seven sections and the chart ----------
    s = await open(browser, ATT, url(A));
    let p = s.page, st = await seen(p);
    ok(JSON.stringify(st.heads) === JSON.stringify(["Purpose", "Trigger", "Roles", "Before you start", "Steps", "Swimlane chart", "Decision points and escalation", "Done when"]), "the SOP page has the seven sections and the chart, in order: " + st.heads.join(", "));
    ok(JSON.stringify(st.tabs.slice(0, 3)) === JSON.stringify(["Chat", "Review", "Details"]) && !st.tabs.includes("AI review") && !st.tabs.includes("Checklist"), "\"Ask Dela AI\" has the tabs \"Chat\", \"Review\", \"Details\": " + st.tabs.join(", "));
    ok(JSON.stringify(st.outHeads) === JSON.stringify(["On the page", "More details"]), "the Outline has \"On the page\" and \"More details\"");
    ok(st.outBoxes.join("|") === "Timing •|Quality check •|KPIs|Scope •|Related documents •|Change log", "the Outline lists the boxes, with a full dot on the filled ones: " + st.outBoxes.join("|"));
    ok(st.boxes.length === 0, "the boxes are off the page until \"Details\" is opened");

    // ---------- "Details": the boxes, one line each ----------
    await dela(p).locator("#ew-tab-details").click();
    st = await seen(p);
    ok(st.boxesIn === "pane" && st.lead, "\"Details\" shows the boxes in the pane, under a line that says what they are");
    ok(st.sens, "the sensitive data notice shows at the top of the boxes");
    ok(st.boxes.join("|") === "Timing · 1 time rule|Quality check · 1 check|KPIs · not added|Scope · added|Related documents · 1 link|Change log · not added", "each closed box shows one line: " + st.boxes.join("|"));
    ok(st.open.length === 0, "every box starts closed");
    await p.screenshot({ path: path.join(SHOTS, "sop-one-details.png") });

    // KPIs: add one, and it is kept
    await dela(p).locator("#so-box-kpis summary").click();
    await dela(p).locator("#so-kpi-add").click();
    await dela(p).locator('.so-kpi input[aria-label="KPI name 1"]').fill("Filed within the deadline");
    await dela(p).locator('.so-kpi input[aria-label="Target of KPI 1"]').fill("95%");
    let b = await keptWhen(A, (x) => (x.kpis || []).length === 1 && x.kpis[0].target === "95%");
    ok(b && b.kpis[0].name === "Filed within the deadline", "a KPI typed in the box is saved with the SOP");
    st = await seen(p);
    ok(st.boxes.includes("KPIs · 1") && st.filled.includes("kpis") && st.outBoxes.includes("KPIs •"), "the box's line and the Outline's dot follow: " + st.boxes[2]);
    ok(st.shares.join("|").includes("so-share-kpis=false") && st.shares.join("|").includes("so-share-timing=true") && st.shares.join("|").includes("so-share-quality_check=true") && st.shares.join("|").includes("so-share-scope=true"),
      "\"Share with the freelancer\" starts off for KPIs and on for Timing, Quality check and Scope: " + st.shares.join(" "));
    ok(await inShadow(p, (r) => r.querySelector("#so-box-kpis .so-share-n").textContent) === "The freelancer does not see these. Dela AI still reads them to shape a gig and its milestones.", "the KPIs box says the freelancer does not see them");
    await dela(p).locator("#so-share-kpis").check();
    b = await keptWhen(A, (x) => x.box_share && x.box_share.kpis === true);
    ok(b && b.box_share.timing === true && b.box_share.quality_check === true && b.box_share.scope === true, "the tick is saved in the document, with the other boxes' choices: " + JSON.stringify(b && b.box_share));
    ok(await inShadow(p, (r) => r.querySelector("#so-box-kpis .so-share-n").textContent) === "The freelancer you hire sees these KPIs.", "the line under the tick changes with it");
    await p.reload(); await dela(p).locator(".dp-page").waitFor({ timeout: 20000 }); await p.waitForTimeout(700);
    await dela(p).locator("#ew-tab-details").click();
    st = await seen(p);
    ok(st.open.join() === "kpis" && st.shares.join("|").includes("so-share-kpis=true"), "after a reload the KPIs box is still open and still shared");
    ok(await inShadow(p, (r) => { const c = r.querySelector("#so-box-change_log"); return !c.querySelector(".so-share") && c.textContent.includes("It is not shared with the freelancer."); }), "\"Change log\" has no tick and says it is never shared");

    // The Outline goes to a box
    await dela(p).locator("#ew-tab-chat").click();
    await dela(p).locator('#ew-outline .so-out[data-box="timing"]').click();
    st = await seen(p);
    ok(st.boxesIn === "pane" && st.open.includes("timing"), "clicking \"Timing\" in the Outline opens \"Details\" with that box open");

    // ---------- "Review": one tab ----------
    await dela(p).locator("#ew-tab-review").click();
    st = await seen(p);
    ok(/^Must fix before approval \(\d+\)$/.test(st.fixH), "\"Review\" starts with \"Must fix before approval (n)\": " + st.fixH);
    ok(st.boxes.length === 0, "the boxes leave the screen on another tab");
    ok(await inShadow(p, (r) => !/Scope|Quality check|Related links/.test([].map.call(r.querySelectorAll("#dp-quality .qc-item, #dp-quality li"), (x) => x.textContent).join(" | ").replace(/quality check was/gi, ""))), "no check asks for a box to be filled");
    await p.screenshot({ path: path.join(SHOTS, "sop-one-review.png") });

    // ---------- Steps: a phase, and the chart from the steps ----------
    await dela(p).locator('button[aria-label="More actions for step 1"]').click();
    await dela(p).getByRole("menuitem", { name: "Start a phase here" }).click();
    st = await seen(p);
    ok(st.phases.length === 1, "\"Start a phase here\" puts a phase name over step 1");
    await dela(p).locator(".so-phase").first().fill("Draft");
    await dela(p).locator(".so-phase").first().blur();
    b = await keptWhen(A, (x) => x.steps[0].stage === "Draft");
    ok(!!b, "the phase name is saved on the step");
    ok(st.fromBtn === "Use my steps" && !st.stale, "the chart offers \"Use my steps\"");
    await dela(p).locator("#sl-from-stages").click();
    st = await seen(p);
    ok(st.chartBoxes === 3 && st.stages.length === 1 && /Draft/.test(st.stages[0]), "\"Use my steps\" draws one box a step, in the phase's column: " + st.stages.join(", "));
    ok(st.fromBtn === "Update from my steps" && !st.stale, "the button now reads \"Update from my steps\"");
    b = await keptWhen(A, (x) => x.swimlane && x.swimlane.boxes.length === 3 && !!x.swimlane.from_steps);
    ok(!!b, "the chart is saved on the SOP, with the mark of the steps it came from");
    await dela(p).locator('.dp-step[data-i="2"] .dp-step-main .dp-t').last().fill("File and serve the motion.");
    await dela(p).locator('.dp-step[data-i="2"] .dp-step-main .dp-t').last().blur();
    ok(await until(async () => (await seen(p)).stale), "after a step changes, the chart says the steps changed since it was drawn");
    await dela(p).locator("#sl-from-stages").click();
    ok(await until(async () => !(await seen(p)).stale), "\"Update from my steps\" draws it again and the note goes");
    await s.ctx.close(); s = null;

    // ---------- "Write it with Dela AI" in an empty box ----------
    s = await open(browser, ATT, url(B)); p = s.page;
    await dela(p).locator("#ew-tab-details").click();
    st = await seen(p);
    ok(st.boxes.join("|") === "Timing · not added|Quality check · not added|KPIs · not added|Scope · not added|Related documents · not added|Change log · not added", "an SOP with nothing extra shows every box as \"not added\"");
    await dela(p).locator("#so-box-quality_check summary").click();
    await dela(p).locator("#so-box-timing summary").click();
    st = await seen(p);
    ok(st.writes.includes("so-write-quality_check") && st.writes.includes("so-write-kpis") && st.writes.includes("so-write-scope") && !st.writes.includes("so-write-timing"), "the empty \"Quality check\", \"KPIs\" and \"Scope\" offer \"Write it with Dela AI\"; \"Timing\" never does: " + st.writes.join());
    ok(await inShadow(p, (r) => r.querySelector("#so-box-quality_check .so-write span").textContent) === "Uses 1 Dela AI action (none on your own AI key).", "the cost comes from settings");
    const before = Number((await sql(`select coalesce(sum(credits), 0) n from ai_usage where person_id = '${me.att}'`))[0].n);
    await dela(p).locator("#so-write-quality_check").click();
    b = await keptWhen(B, (x) => (x.quality_check || []).length === 2);
    ok(b && b.quality_check[0] === "Confirm the caption matches the court record", "Dela AI's checks land in the box and are saved");
    const after = Number((await sql(`select coalesce(sum(credits), 0) n from ai_usage where person_id = '${me.att}'`))[0].n);
    ok(after - before === 1, "it used 1 Dela AI action: " + (after - before));
    st = await seen(p);
    ok(st.boxes.includes("Quality check · 2 checks") && !st.writes.includes("so-write-quality_check"), "the box is filled and the button is gone");
    await dela(p).locator("#so-box-kpis summary").click();
    await dela(p).locator("#so-write-kpis").click();
    b = await keptWhen(B, (x) => (x.kpis || []).length === 2);
    ok(b && b.kpis[0].target === "" && b.kpis[0].owner_role === "" && b.kpis[1].owner_role === "Paralegal", "a KPI Dela AI writes never keeps a made-up target, or an owner who is not a role of the SOP: " + JSON.stringify(b && b.kpis.map((k) => [k.target, k.owner_role])));
    // What the attorney types while Dela AI works is never replaced (AI review 118)
    await dela(p).locator("#so-box-scope summary").click();
    let release; const gate = new Promise((r) => { release = r; });
    await p.route((u) => u.pathname.endsWith("/documents/box-write"), async (route) => { await gate; await route.continue(); });
    await dela(p).locator("#so-write-scope").click();
    await dela(p).locator("#so-box-scope .so-body .dp-t").first().fill("Every motion we serve by mail.");
    await dela(p).locator("#so-box-scope .so-body .dp-t").first().blur();
    release();
    b = await keptWhen(B, (x) => x.scope === "Every motion we serve by mail.");
    await p.waitForTimeout(1500);
    b = await kept(B);
    ok(b && b.scope === "Every motion we serve by mail.", "words typed in the box while Dela AI worked are kept, not replaced by its draft: " + (b && b.scope));
    await s.ctx.close(); s = null;

    // ---------- A reader: only what is filled, nothing to change ----------
    await sql(`update playbooks set current_version = 2 where id = '${A}';
      insert into playbook_versions (playbook_id, version, body, created_by) select playbook_id, 2, body, person_id from playbook_working where playbook_id = '${A}' and person_id = '${me.att}'; select 1`);
    s = await open(browser, RD, url(A)); p = s.page;
    st = await seen(p);
    ok(st.heads.join("|") === "Purpose|Trigger|Roles|Before you start|Steps|Swimlane chart|Decision points and escalation|Done when", "a reader sees the same page: " + st.heads.join("|"));
    if (!st.boxes.length && st.tabs.includes("Details")) { await dela(p).locator("#ew-tab-details").click(); st = await seen(p); }
    ok(st.boxes.length > 0 && !st.boxes.some((x) => x.includes("not added")) && !st.lead && st.shares.length === 0 && st.writes.length === 0, "a reader sees only the filled boxes (" + st.boxesIn + "), with no tick and no AI button: " + st.boxes.join("|"));
    await s.ctx.close(); s = null;

    // ---------- With the switch off the page is the one from before ----------
    await sql("update feature_switches set state = 'off' where key = 'sop_one_document'; select 1");
    s = await open(browser, ATT, url(B)); p = s.page;
    st = await seen(p);
    ok(st.heads.includes("Timing") && st.heads.includes("Quality check") && st.heads.includes("Scope") && !st.chart, "switch off: the SOP has its old sections and no chart: " + st.heads.join(", "));
    ok(st.tabs.includes("AI review") && st.tabs.includes("Checklist") && !st.tabs.includes("Details") && st.outHeads.length === 0, "switch off: the old tabs, and no boxes in the Outline: " + st.tabs.join(", "));
    await s.ctx.close(); s = null;
  } finally {
    if (s) await s.ctx.close().catch(() => null);
    for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    await browser.close();
  }
  console.log(passed + " checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
