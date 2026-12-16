// Browser test of step 131 (docs/briefs/step-131-playbook-container.md): the playbook holds the whole process.
// Switch playbook_container off: the Library, the type picker and the document pages are as in step 127 and 109c (and
// "Remove checklist" on a gig asks on the page, never in a browser pop-up). Switch on:
// 1. the Library: "Firm playbooks and the documents inside them", tabs Playbooks, Documents, Files, "New playbook" and
//    "New document", playbook cards with numbered documents, "Always uses a checklist", "Not in a playbook (N)", a document
//    added to a second playbook stays in the first, "Remove playbook" asks on the page with "Keep it";
// 2. a playbook's page (?tab=library&playbook=ID): details, "Documents, in order" with the handle's "Move to" choices,
//    "+ Add a document", "How we handle it" (five boxes, "Save", the sensitive-data notice), a stale save, a reader;
// 3. a document's page: "Step N of M in <playbook>" for the playbook it was opened from (&in=ID), "Also in: ...";
// 4. "Linked checklist" on a Workflow, "Always use this checklist", the line about the next approved version, a reader;
// 5. the gig draft: "Attached because ...", Dela AI's milestones line, a failed grouping said plainly, "Remove it" / "Keep it";
// 6. "New document": Policy, Workflow, SOP, Checklist, no judgment type, the line about "How we handle it";
// 7. an older judgment document: "Move into a playbook", then "Archive the old document?" with "Archive it" / "Keep it".
// Until the server half of step 131 is on this branch (no library_headings.guidance column), the test answers the new
// routes itself (STUB below), so the screens are tested against the API contract in the brief; with the server half
// merged it runs against the real api and also checks what was saved.
//   node tests/pw/playbook-container-test.js   (with tests/pw/server.ts running; BASE=... for another port)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
// A page error or a browser pop-up is kept and reported at the next check, so the switches are always put back
let pageErr = null;
function ok(cond, msg) { if (pageErr) throw new Error("page error: " + pageErr.message); if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { if (pageErr) break; t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(150); }
  if (pageErr) throw new Error("page error: " + pageErr.message);
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
async function soon(check, ms) {
  const end = Date.now() + (ms || 8000);
  while (Date.now() < end && !pageErr) { if (await check().catch(() => false)) return true; await new Promise((r) => setTimeout(r, 150)); }
  return false;
}
async function waitSel(page, sel, ms) {
  try { await dela(page).locator(sel).first().waitFor({ state: "visible", timeout: ms || 10000 }); }
  catch (e) { throw new Error("FAILED: " + sel + " did not show. Page says:\n" + (await text(page).catch(() => "")).slice(0, 3000)); }
}
const $ = (page, sel) => dela(page).locator(sel).first();
const count = (page, sel) => dela(page).locator(sel).count();
const inner = (page, sel) => $(page, sel).innerText();
const btn = (page, name) => dela(page).getByRole("button", { name, exact: true }).first();
const active = (page) => page.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.activeElement; return a ? { id: a.id, text: a.textContent, data: a.getAttribute("data-id") } : {}; });
// Whether the focus is inside the element with this id (in the Dela AI widget)
const inMenu = (page, id) => page.evaluate((id) => { const a = document.querySelector(".dela-host").shadowRoot.activeElement; return !!(a && a.closest("#" + id)); }, id);
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name), fullPage: true });
// The documents of a playbook card on screen, in order, as "number title"
const cardDocs = (page, hid) => page.evaluate((hid) => [].map.call(document.querySelector(".dela-host").shadowRoot.querySelectorAll(`.lib2-pbcard[data-heading="${hid}"] .lib2-row`),
  (r) => ((r.querySelector(".lib2-num") || {}).textContent || "-") + " " + r.querySelector(".lib2-title").textContent), hid);
const pageDocs = (page) => page.evaluate(() => [].map.call(document.querySelector(".dela-host").shadowRoot.querySelectorAll("#lib2-pb-docs .lib2-row"), (r) => r.querySelector(".lib2-title").textContent));

const ATT = 4760, RD = 4762;
const SWITCHES = ["document_standard", "playbook_library", "profiles", "approved_view", "library_workspace", "file_uploads", "library_areas", "library_sources", "library_checklists",
  "library_headings", "ai_generation", "new_layout", "ask_dela_workspace", "dela_workspace_v2", "team_assignments", "flex_gigs", "engagements", "milestone_check", "hide_last_names", "live_payments",
  "document_editor_v2", "editor_workspace"];
const STEP = (stage, role, text) => ({ stage, role, text, attorney_decides: false, raci: { [role]: "R" } });
const BODY = {
  sop: (title) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], purpose: "Do it the same way each time.", steps: [{ text: "Open the matter system.", role: "Paralegal", raci: { Paralegal: "R" } }] }),
  policy: (title) => ({ schema: 2, type: "policy", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney"], purpose: "The rules for engagement letters.", statements: ["Every client signs an engagement letter."] }),
  workflow: (title) => ({ schema: 2, type: "workflow", title, lifecycle: "INT", owner_role: "Attorney", process_owner_role: "Attorney", roles: ["Paralegal", "Attorney"], role_kinds: { Paralegal: "staff", Attorney: "attorney" },
    start_point: "A new inquiry arrives.", end_point: "The client signs.", steps: [STEP("Intake", "Paralegal", "Log the inquiry."), STEP("Decision", "Attorney", "Decide whether to take the matter.")], decisions: [] }),
  playbook: (title) => ({ schema: 2, type: "playbook", title, lifecycle: "INT", roles: ["Attorney"], situations: ["A client is upset on the phone"], principles: ["Listen first, then answer."],
    hard_limits: ["Never promise an outcome."], fallbacks: [], scripts: ["I hear you. Let me find out and call you back today."], examples: ["A client called about a late filing."], preferred: "Call back the same day." }),
  checklist: (title) => ({ schema: 2, type: "checklist", title, items: [{ id: "it1", text: "Create the matter record", required: true, role: "" }, { id: "it2", text: "Confirm the conflict check", required: true, role: "attorney_only" }] }),
};

(async () => {
  const browser = await chromium.launch();
  let s, p, t;
  // The server half of step 131 adds the guidance column; until it is on this branch the test answers its routes
  const REAL = (await sql("select count(*)::int n from information_schema.columns where table_name = 'library_headings' and column_name = 'guidance'"))[0].n > 0;
  const STUB = !REAL;
  console.log(STUB ? "The server half of step 131 is not here yet: the new routes are answered by this test (API contract of the brief)." : "Running against the real api.");
  const before = await sql(`select key, state from feature_switches where key in (${SWITCHES.concat(["playbook_container"]).map((k) => "'" + k + "'").join(", ")})`);
  const hadSwitch = before.some((r) => r.key === "playbook_container");
  const sw = (keys, state) => sql(`update feature_switches set state = '${state}' where key in (${keys.map((k) => "'" + k + "'").join(", ")}); select 1`);

  // ---------- The stand-in for the step 131 routes (STUB only) ----------
  const store = { heads: [], always: {}, links: {}, approved: {}, seq: 0, saves: [], gf: {}, gig: null };
  const stamp = () => new Date(Date.UTC(2026, 11, 14) + (++store.seq) * 1000).toISOString();
  const out = () => JSON.parse(JSON.stringify(store.heads.map((H) => Object.assign({}, H, { request_id: undefined }))));
  const G0 = () => ({ principles: "", hard_limits: "", escalation: "", scripts: "", examples: "" });
  async function stubs(page, editor) {
    await page.route((u) => u.pathname.startsWith("/api/"), async (route) => {
      const req = route.request(), u = new URL(req.url()), at = u.pathname.slice(4), m = req.method();
      let body = {};
      try { body = m === "POST" ? JSON.parse(req.postData() || "{}") : {}; } catch (e) { body = {}; }
      const reply = (j) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
      const head = (id) => store.heads.find((x) => x.id === id);
      // The gig's checklist as the gig draft from an "always use" document answers it (both modes: the AI draft is not run here)
      if (m === "GET" && at === "/gigs/get" && store.gig && u.searchParams.get("id") === store.gig.id) {
        const j = await (await route.fetch()).json();
        const c = j.checklist && j.checklist.checklist;
        // The real api keeps auto_attached and its reason with the gig; the milestone result comes with the draft's answer
        if (c && STUB) Object.assign(c, { auto_attached: true, reason: { document_title: store.gig.doc, checklist_title: c.title } });
        if (c) Object.assign(c, store.gig.ms ? { milestones_from_checklist: true } : { milestones_error: store.gig.err });
        return reply(j);
      }
      if (!STUB) return route.fallback();
      if (m === "GET" && at === "/library") {
        const j = await (await route.fetch()).json();
        if (j.list) {
          j.container = true; j.list.container = true; j.list.headings_on = true; j.list.headings = out();
          (j.list.playbooks || []).forEach((x) => { if (store.always[x.id]) x.always_use = true; });
        }
        return reply(j);
      }
      if (m === "POST" && at.startsWith("/library/headings")) {
        if (!editor) return reply({ ok: false, reason: "not_allowed" });
        if (at === "/library/headings") {
          store.saves.push(body);
          const title = String(body.title || "").trim();
          if (body.id) {
            const H = head(body.id);
            if (!H) return reply({ ok: false, reason: "not_found", headings: out() });
            if (body.expected !== H.updated_at) return reply({ ok: false, reason: "stale", headings: out() });
            if (!title) return reply({ ok: false, reason: "title_needed" });
            Object.assign(H, { title, description: body.description === undefined ? H.description : String(body.description), area_key: body.area_key === undefined ? H.area_key : body.area_key || null,
              owner_role: body.owner_role === undefined ? H.owner_role : String(body.owner_role), guidance: body.guidance ? Object.assign(G0(), body.guidance) : H.guidance, updated_at: stamp() });
            return reply({ ok: true, changed: true, id: H.id, updated_at: H.updated_at, headings: out() });
          }
          if (!title) return reply({ ok: false, reason: "title_needed" });
          const dup = store.heads.find((x) => body.request_id && x.request_id === body.request_id);
          if (dup) return reply({ ok: true, changed: false, id: dup.id, updated_at: dup.updated_at, headings: out() });
          const H = { id: crypto.randomUUID(), title, description: String(body.description || ""), area_key: body.area_key || null, owner_role: "", guidance: G0(), sort: store.heads.length + 1, updated_at: stamp(), items: [], request_id: body.request_id };
          store.heads.push(H);
          return reply({ ok: true, changed: true, id: H.id, updated_at: H.updated_at, headings: out() });
        }
        if (at === "/library/headings/items") {
          const H = head(body.id);
          if (!H) return reply({ ok: false, reason: "not_found", headings: out() });
          if (JSON.stringify(H.items) === JSON.stringify(body.items)) return reply({ ok: true, changed: false, updated_at: H.updated_at, headings: out() });
          if (body.expected !== H.updated_at) return reply({ ok: false, reason: "stale", headings: out() });
          // Step 131: a document may sit in several playbooks; only this playbook changes
          H.items = body.items.slice(); H.updated_at = stamp();
          return reply({ ok: true, changed: true, updated_at: H.updated_at, headings: out() });
        }
        if (at === "/library/headings/take-out") {
          let n = 0;
          store.heads.forEach((H) => { const k = H.items.length; H.items = H.items.filter((x) => body.playbooks.indexOf(x) < 0); if (H.items.length !== k) { n += k - H.items.length; H.updated_at = stamp(); } });
          return reply({ ok: true, changed: n > 0, taken_out: n, headings: out() });
        }
        if (at === "/library/headings/order") {
          store.heads.sort((a, b) => { const i = body.ids.indexOf(a.id), j = body.ids.indexOf(b.id); return (i < 0 ? 999 : i) - (j < 0 ? 999 : j); });
          return reply({ ok: true, changed: true, headings: out() });
        }
        if (at === "/library/headings/remove") {
          const H = head(body.id);
          if (!H) return reply({ ok: false, reason: "not_found", headings: out() });
          if (body.expected !== H.updated_at) return reply({ ok: false, reason: "stale", headings: out() });
          store.heads = store.heads.filter((x) => x.id !== H.id);
          return reply({ ok: true, changed: true, headings: out() });
        }
        if (at === "/library/headings/guidance-from") {
          const H = head(body.heading_id);
          if (!H) return reply({ ok: false, reason: "not_found" });
          if (store.gf[body.request_id]) return reply({ ok: true, changed: false, heading: out().find((x) => x.id === H.id) });
          const b = (await sql(`select v.body, p.doc_type from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = '${body.playbook_id}'`))[0];
          if (!b || b.doc_type !== "playbook") return reply({ ok: false, reason: "bad_type" });
          const add = (k, v) => { const lines = (Array.isArray(v) ? v : v ? [v] : []).map((x) => (typeof x === "string" ? x : x.text || "")).filter(Boolean).join("\n"); if (lines) H.guidance[k] = H.guidance[k] ? H.guidance[k] + "\n\n" + lines : lines; };
          add("principles", [].concat(b.body.principles || [], b.body.preferred || [])); add("hard_limits", b.body.hard_limits); add("scripts", b.body.scripts); add("examples", b.body.examples);
          H.updated_at = stamp(); store.gf[body.request_id] = true;
          return reply({ ok: true, changed: true, heading: out().find((x) => x.id === H.id), headings: out() });
        }
      }
      if (m === "GET" && at === "/checklists/link") {
        const id = u.searchParams.get("sop"), L = store.links[id];
        if (!L) return route.fallback();
        return reply({ ok: true, may_edit: editor, link: Object.assign({}, L, { always_use: !!store.always[id] }), approved: store.approved[id] || null, always_use: !!store.always[id] });
      }
      if (m === "POST" && at === "/checklists/link" && body.action === "always") {
        const L = store.links[body.sop_id];
        if (!editor) return reply({ ok: false, reason: "not_allowed" });
        if (!L) return reply({ ok: false, reason: "no_link" });
        const was = !!store.always[body.sop_id]; store.always[body.sop_id] = !!body.on;
        return reply({ ok: true, changed: was !== !!body.on, link: Object.assign({}, L, { always_use: !!body.on }) });
      }
      return route.fallback();
    });
  }
  async function open(uid, query, opts) {
    // opts.init runs in the page before Dela AI starts (for example what the person chose on an earlier visit)
    const o = Object.assign({}, opts || {}), init = o.init;
    delete o.init;
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 }, o));
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => { pageErr = pageErr || e; });
    page.on("dialog", (d) => { pageErr = pageErr || new Error("no browser pop-up is expected: " + d.message()); d.dismiss().catch(() => {}); });
    await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
    await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
    if (!(opts && opts.plain)) await stubs(page, uid === ATT);
    await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${query || ""}`);
    await text(page);
    return { ctx, page };
  }

  try {
    await sw(["document_standard", "playbook_library", "profiles", "approved_view", "file_uploads", "library_areas", "library_headings", "library_checklists", "ai_generation", "team_assignments", "flex_gigs", "engagements"], "everyone");
    await sw(["library_workspace", "library_sources", "new_layout", "ask_dela_workspace", "dela_workspace_v2", "milestone_check", "hide_last_names", "live_payments", "document_editor_v2", "editor_workspace"], "off");
    if (!hadSwitch) await sql("insert into feature_switches (key, label, state) values ('playbook_container', 'Playbooks hold the whole process (step 131, test)', 'off') on conflict (key) do nothing; select 1");
    await sw(["playbook_container"], "off");
    for (const [bd, name] of [[ATT, "Pia Playbook"], [RD, "Rex Reader"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), 'attorney', 'att_pro', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, (select id from people where bd_member_id = ${RD}) rd, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`insert into org_members (org_id, person_id, member_role) values ('${ids.org}', '${ids.rd}', 'member') on conflict do nothing;
      insert into library_roles (org_id, person_id, role, added_by) values ('${ids.org}', '${ids.rd}', 'viewer', '${ids.att}') on conflict do nothing; select 1`);
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"solo","practice_areas":["Family law"],"jurisdictions":"California","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    // A run before this one leaves its records: this run starts clean
    await sql(`update playbooks set status = 'deleted', request_id = request_id || '-' || id where org_id = '${ids.org}' and status <> 'deleted';
      update library_headings set removed_at = now() where org_id = '${ids.org}' and removed_at is null; select 1`);
    const RUN = Date.now().toString(36);
    async function doc(title, type, c) {
      c = Object.assign({ status: "approved", approved: 1 }, c);
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, lifecycle, blocking, area_key, area_method, next_review_at)
        values ('${ids.org}', '${title}', '${c.status}', 1, ${c.approved || "null"}, 100, 'pc-${RUN}-${title}', '${ids.att}', '${type}', 'INT', 0, 'client_intake', 'manual', '2099-01-01') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, '${JSON.stringify(BODY[type](title)).replace(/'/g, "''")}', '${ids.att}'); select 1`);
      return id;
    }
    const wf = await doc("New client intake", "workflow");
    const conflict = await doc("Run the conflict check", "sop");
    const matter = await doc("Open a new client matter", "sop");
    const policy = await doc("Engagement letter policy", "policy");
    const judge = await doc("Difficult client calls", "playbook");
    const ck = await doc("Intake checklist", "checklist");
    // The Workflow's and the SOP's linked checklist (the link table of step 109c)
    for (const sop of [wf, conflict]) {
      await sql(`insert into playbook_checklist_links (org_id, sop_id, checklist_id, checklist_version, required, created_by) values ('${ids.org}', '${sop}', '${ck}', 1, false, '${ids.att}'); select 1`);
      store.links[sop] = { checklist_id: ck, title: "Intake checklist", required: false, checklist_version: 1, items: 2, pending: false, checklist_status: "approved" };
      store.approved[sop] = { checklist_id: ck, title: "Intake checklist", required: false, checklist_version: 1, always_use: false };
    }
    // A gig draft from the SOP with the checklist attached (as the gig draft attaches it when the SOP always uses it)
    const gig = (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, request_id)
      values ('${ids.org}', '${ids.att}', '${conflict}', 1, 'Conflict check help', '{"task":"Run conflict checks for new clients","outcome":"Every new client checked"}', 50000, 90000, 'draft', 'pc-g-${RUN}') returning id`))[0].id;
    const att1 = (await sql(`select dela_ck_gig_attach('${ids.att}', 'attorney', '${gig}', '${ck}') r`))[0].r;
    ok(att1 && att1.ok, "set up: the checklist is attached to the gig draft (" + JSON.stringify(att1) + ")");

    // ---------- Switch off: everything as in steps 127 and 109c ----------
    s = await open(ATT, "&tab=library", { plain: true }); p = s.page;
    await waitFor(p, "Browse by area", 15000);
    t = await text(p);
    ok(t.includes("Firm playbooks and their supporting files") && !t.includes("Firm playbooks and the documents inside them"), "switch off: the Library's line is as before");
    ok(await count(p, "#lib2-new-pb") === 0 && await count(p, "#lib2-tab-documents") === 0 && await count(p, "#lib2-new-heading") === 1, "switch off: no \"New playbook\", no \"Documents\" tab, step 127's \"New heading\" is there");
    ok((await inner(p, "#lib2-new")).includes("New playbook"), "switch off: the chooser button is still \"New playbook\"");
    await $(p, "#lib2-new").click();
    await waitSel(p, "#lib2-page-h");
    ok(await inner(p, "#lib2-page-h") === "New playbook" && await count(p, "#lib2-new-judgment") === 0, "switch off: the chooser page is as before");
    await $(p, "#lib2-draft").click();
    await waitSel(p, "#doc-types", 15000);
    ok(await count(p, '#doc-types [data-type="playbook"]') === 1 && await count(p, "#doc-types-judgment") === 0, "switch off: the type picker still offers the judgment type");
    await s.ctx.close();
    s = await open(ATT, "&tab=library&pb=" + wf, { plain: true }); p = s.page;
    await waitFor(p, "New client intake", 15000);
    await p.waitForLoadState("networkidle");
    ok(await count(p, "#ck-sop") === 0, "switch off: a Workflow has no \"Linked checklist\"");
    await s.ctx.close();
    s = await open(ATT, "&tab=library&pb=" + conflict, { plain: true }); p = s.page;
    await waitSel(p, "#ck-sop", 15000);
    ok(await count(p, "#ck-always") === 0, "switch off: the SOP's \"Linked checklist\" has no \"Always use this checklist\"");
    await s.ctx.close();
    s = await open(ATT, "&tab=library&pb=" + judge, { plain: true }); p = s.page;
    await waitFor(p, "Difficult client calls", 15000);
    await p.waitForLoadState("networkidle");
    ok(await count(p, "#pc-move") === 0, "switch off: an older judgment document has no \"Move into a playbook\"");
    await s.ctx.close();
    // "Remove checklist" asks on the page with the switch off too, never in a browser pop-up
    s = await open(ATT, "&tab=projects&gig=" + gig + "&view=details", { plain: true }); p = s.page;
    await waitSel(p, "#ck-gig-remove", 15000);
    ok(await count(p, "#ck-gig-auto") === 0, "switch off, no auto attach: no \"Attached because\" line");
    await $(p, "#ck-gig-remove").click();
    await waitSel(p, "#ck-gig-ask");
    ok((await inner(p, "#ck-gig-ask-q")) === "Remove the checklist from this gig? The checklist stays in your Library." && (await active(p)).id === "ck-gig-ask-q", "\"Remove checklist\" asks on the page (switch off), the focus on the question");
    ok(await $(p, "#ck-gig-remove").getAttribute("aria-expanded") === "true", "the button says the question is open");
    await btn(p, "Keep it").click();
    ok(await soon(async () => await count(p, "#ck-gig-ask") === 0 && (await active(p)).id === "ck-gig-remove"), "\"Keep it\": the question closes, the focus is back on \"Remove checklist\"");
    ok((await sql(`select count(*)::int n from gig_checklists where gig_id = '${gig}'`))[0].n === 1, "and the checklist stays on the gig");
    await s.ctx.close();

    await sw(["playbook_container"], "everyone");

    // ---------- 1. The Library: playbooks as containers ----------
    s = await open(ATT, "&tab=library"); p = s.page;
    await waitFor(p, "Firm playbooks and the documents inside them", 15000);
    ok(await inner(p, "#lib2-tab-playbooks") === "Playbooks" && await inner(p, "#lib2-tab-documents") === "Documents" && await count(p, "#lib2-tab-files") === 1, "tabs: Playbooks, Documents, Files");
    ok((await inner(p, "#lib2-new-pb")).includes("New playbook") && (await inner(p, "#lib2-new")).includes("New document"), "buttons \"New playbook\" and \"New document\"");
    ok(await count(p, "#lib2-new-heading") === 0, "no step 127 \"New heading\" with the switch on");
    t = await text(p);
    ok(t.includes("No playbooks yet") && await $(p, "#lib2-loose-h").textContent() === "Not in a playbook (6)", "no playbook yet: the documents are under \"Not in a playbook (6)\"");
    await $(p, "#lib2-new-pb").click();
    await waitSel(p, "#lib2-hpanel");
    ok(await soon(async () => (await active(p)).id === "lib2-hpanel-h"), "\"New playbook\" opens the panel, its heading has the focus");
    ok((await inner(p, "#lib2-hpanel")).includes("Playbook name") && ((await inner(p, "#lib2-hnotice")) || "").includes("Never enter sensitive data"), "the panel: \"Playbook name\" and the sensitive-data notice");
    await btn(p, "Create playbook").click();
    await waitFor(p, "Give the playbook a name.");
    ok(true, "a playbook needs a name");
    await $(p, "#lib2-hname").fill("Client intake");
    await btn(p, "Create playbook").click();
    // A new playbook with nothing to add opens its own page
    await waitSel(p, "#lib2-pb-docs", 15000);
    ok(await inner(p, "#lib2-page-h") === "Client intake" && new URL(p.url()).searchParams.get("playbook"), "the new playbook opens its own page, its address names it");
    const h1 = STUB ? store.heads[0].id : (await sql(`select id from library_headings where org_id = '${ids.org}' and title = 'Client intake' and removed_at is null`))[0].id;
    // Back to the list: make a second playbook, then add documents with the checkboxes
    await $(p, "#lib2-crumb-lib").click();
    await waitSel(p, `.lib2-pbcard[data-heading="${h1}"]`);
    await $(p, "#lib2-new-pb").click();
    await waitSel(p, "#lib2-hname");
    await $(p, "#lib2-hname").fill("Conflicts");
    await btn(p, "Create playbook").click();
    await waitSel(p, "#lib2-pb-docs", 15000);
    const h2 = STUB ? store.heads[1].id : (await sql(`select id from library_headings where org_id = '${ids.org}' and title = 'Conflicts' and removed_at is null`))[0].id;
    await $(p, "#lib2-crumb-lib").click();
    await waitSel(p, `.lib2-pbcard[data-heading="${h2}"]`);
    await btn(p, "Select").click();
    await waitSel(p, "#lib2-selbar");
    for (const id of [wf, conflict, matter]) await $(p, `#lib2-sel-none-${id}`).check();
    await btn(p, "Add to a playbook").click();
    await waitSel(p, `#lib2-hpick-${h1}`);
    await $(p, `#lib2-hpick-${h1}`).check();
    await dela(p).locator("#lib2-hpanel button.lib2-primary").first().click();
    ok(await soon(async () => (await cardDocs(p, h1)).length === 3), "three documents added to \"Client intake\"");
    ok(JSON.stringify(await cardDocs(p, h1)) === JSON.stringify(["1 New client intake", "2 Open a new client matter", "3 Run the conflict check"]), "the card numbers its documents in order (" + (await cardDocs(p, h1)).join(", ") + ")");
    t = await inner(p, `.lib2-pbcard[data-heading="${h1}"]`);
    ok(t.includes("3 documents") && t.includes("Workflow") && t.includes("SOP"), "the card: \"3 documents\", each with its type");
    ok((await $(p, "#lib2-loose-h").textContent()) === "Not in a playbook (3)", "\"Not in a playbook (3)\" at the bottom");
    // The conflict check goes into "Conflicts" as well: with the switch on it stays in "Client intake"
    await btn(p, "Select").click().catch(() => {});
    if (await count(p, "#lib2-selbar") === 0) await btn(p, "Select").click();
    await $(p, `#lib2-sel-${h1}-${conflict}`).check();
    await btn(p, "Add to a playbook").click();
    await waitSel(p, `#lib2-hpick-${h2}`);
    await $(p, `#lib2-hpick-${h2}`).check();
    await dela(p).locator("#lib2-hpanel button.lib2-primary").first().click();
    ok(await soon(async () => (await cardDocs(p, h2)).length === 1), "the SOP is added to \"Conflicts\"");
    ok((await cardDocs(p, h1)).includes("3 Run the conflict check"), "and it is still step 3 in \"Client intake\": one document, two playbooks");
    if (REAL) ok((await sql(`select count(*)::int n from library_heading_items where playbook_id = '${conflict}'`))[0].n === 2, "saved: the SOP is in two playbooks");
    // The handle's choices on a card row (keyboard path): Move up, then Take out of playbook on the other card
    if (await count(p, "#lib2-selbar")) await btn(p, "Done").click().catch(() => {});
    await $(p, `.lib2-pbcard[data-heading="${h1}"] .lib2-grip[data-id="${matter}"]`).click();
    await waitSel(p, `#lib2-move-${h1}-${matter}`);
    t = await inner(p, `#lib2-move-${h1}-${matter}`);
    ok(t.includes("Move up") && t.includes("Move down") && t.includes("Move to Conflicts") && t.includes("Take out of playbook") && t.includes("Close"), "the handle's choices: Move up, Move down, Move to Conflicts, Take out of playbook, Close");
    await dela(p).locator(`#lib2-move-${h1}-${matter} button`, { hasText: "Move up" }).click();
    ok(await soon(async () => JSON.stringify(await cardDocs(p, h1)) === JSON.stringify(["1 Open a new client matter", "2 New client intake", "3 Run the conflict check"])), "\"Move up\" moves it to step 1");
    ok(await soon(async () => (await inner(p, "#lib2-say")).includes("Moved to step 1 of 3 in Client intake")), "said: \"Moved to step 1 of 3 in Client intake\"");
    await $(p, `.lib2-pbcard[data-heading="${h2}"] .lib2-grip[data-id="${conflict}"]`).click();
    await waitSel(p, `#lib2-move-${h2}-${conflict}`);
    await dela(p).locator(`#lib2-move-${h2}-${conflict} button`, { hasText: "Take out of playbook" }).click();
    ok(await soon(async () => (await cardDocs(p, h2)).length === 0), "\"Take out of playbook\" takes it out of \"Conflicts\"");
    ok((await cardDocs(p, h1)).includes("3 Run the conflict check"), "and only out of that playbook");
    // Put it back for the document page below
    await $(p, `.lib2-pbcard[data-heading="${h1}"] .lib2-grip[data-id="${conflict}"]`).click();
    await waitSel(p, `#lib2-move-${h1}-${conflict}`);
    // "Move to Conflicts" moves it (out of "Client intake"); the selection bar's "Add to a playbook" adds
    await dela(p).locator(`#lib2-move-${h1}-${conflict} button`, { hasText: "Move to Conflicts" }).click();
    ok(await soon(async () => (await cardDocs(p, h2)).length === 1 && (await cardDocs(p, h1)).length === 2), "\"Move to Conflicts\" moves the SOP from one playbook to the other");
    if (await count(p, "#lib2-selbar") === 0) await btn(p, "Select").click();
    await $(p, `#lib2-sel-${h2}-${conflict}`).check();
    await btn(p, "Add to a playbook").click();
    await waitSel(p, `#lib2-hpick-${h1}`);
    await $(p, `#lib2-hpick-${h1}`).check();
    await dela(p).locator("#lib2-hpanel button.lib2-primary").first().click();
    ok(await soon(async () => (await cardDocs(p, h1)).length === 3 && (await cardDocs(p, h2)).length === 1), "added back to \"Client intake\" and still in \"Conflicts\"");
    // "Remove playbook" asks on the page; "Keep it" keeps it
    await $(p, `.lib2-hgrip[data-heading="${h2}"]`).click();
    await waitSel(p, `#lib2-hmenu-${h2}`);
    t = await inner(p, `#lib2-hmenu-${h2}`);
    ok(t.includes("Open playbook") && t.includes("Rename playbook") && t.includes("Remove playbook"), "the playbook's options: Open playbook, Rename playbook, Remove playbook");
    await $(p, `#lib2-hremove-${h2}`).click();
    await waitSel(p, `#lib2-hconfirm-${h2}`);
    ok((await inner(p, `#lib2-hconfirm-${h2}`)).includes("Remove the playbook \"Conflicts\"? Its documents stay in the Library"), "\"Remove playbook\" asks on the page");
    await dela(p).locator(`#lib2-hconfirm-${h2} button`, { hasText: "Keep it" }).click();
    ok(await soon(async () => await count(p, `#lib2-hconfirm-${h2}`) === 0 && await count(p, `.lib2-pbcard[data-heading="${h2}"]`) === 1), "\"Keep it\": the playbook stays");
    // The Documents tab: the flat list as it was
    await $(p, "#lib2-tab-documents").click();
    await waitSel(p, "#lib2-list-h");
    t = await text(p);
    ok(t.includes("All documents") && await count(p, ".lib2-pbcard") === 0 && t.includes("Engagement letter policy") && t.includes("Run the conflict check"), "the Documents tab lists every document, no playbook cards");
    await $(p, "#lib2-tab-playbooks").click();
    await waitSel(p, `.lib2-pbcard[data-heading="${h1}"]`);
    await shot(p, "playbook-container-library.png");
    await s.ctx.close();

    // ---------- 2. A playbook's own page ----------
    s = await open(ATT, "&tab=library&playbook=" + h1); p = s.page;
    await waitSel(p, "#lib2-pb-docs", 15000);
    t = await text(p);
    ok(await inner(p, "#lib2-page-h") === "Client intake" && (await inner(p, "#lib2-crumb-lib")) === "Library", "the playbook's page: its title and the breadcrumb back to the Library");
    ok(t.includes("What this playbook covers") && t.includes("Owner") && t.includes("Area") && t.includes("Documents, in order") && t.includes("How we handle it (optional)"), "the sections: What this playbook covers, Owner, Area, Documents, in order, How we handle it");
    ok(JSON.stringify(await pageDocs(p)) === JSON.stringify(["Open a new client matter", "New client intake", "Run the conflict check"]), "\"Documents, in order\" lists its three documents");
    // Details
    await $(p, "#lib2-pb-edit").click();
    await waitSel(p, "#lib2-pb-title");
    ok(((await inner(p, "#lib2-pb-info")) || "").includes("Never enter sensitive data"), "the sensitive-data notice where the details are typed");
    await $(p, "#lib2-pb-desc").fill("From the first call to an open matter");
    await $(p, "#lib2-pb-owner").fill("Intake paralegal");
    await $(p, "#lib2-pb-save").click();
    ok(await soon(async () => (await inner(p, "#lib2-pb-covers")) === "From the first call to an open matter" && (await inner(p, "#lib2-pb-owner-v")) === "Intake paralegal"), "\"Save details\": what it covers and the owner are shown");
    if (STUB) ok(store.saves.some((b) => b.id === h1 && b.owner_role === "Intake paralegal" && b.expected), "saved with owner_role and the expected time (POST /library/headings)");
    // The handle's "Move to" menu (keyboard path)
    await $(p, `.lib2-pbpage .lib2-grip[data-id="${conflict}"]`).click();
    await waitSel(p, `#lib2-pmove-${conflict}`);
    t = await inner(p, `#lib2-pmove-${conflict}`);
    ok(t.includes("Move up") && t.includes("Move to") && t.includes("Take out of playbook") && t.includes("Close"), "the handle's menu: Move up, Move to (a step), Take out of playbook, Close");
    await $(p, `#lib2-pmove-to-${conflict}`).selectOption("0");
    await $(p, `#lib2-pmove-go-${conflict}`).click();
    ok(await soon(async () => (await pageDocs(p))[0] === "Run the conflict check"), "\"Move to\" Step 1 moves it first");
    ok(await soon(async () => (await active(p)).data === conflict), "the focus stays on its handle");
    // Escape closes the menu
    await $(p, `.lib2-pbpage .lib2-grip[data-id="${wf}"]`).click();
    await waitSel(p, `#lib2-pmove-${wf}`);
    // The focus is in the menu before Escape is pressed (on GitHub the key once came before the focus moved)
    ok(await soon(async () => await inMenu(p, `lib2-pmove-${wf}`)), "the menu opens with the focus inside it");
    await p.keyboard.press("Escape");
    ok(await soon(async () => await count(p, `#lib2-pmove-${wf}`) === 0), "Escape closes the menu");
    ok(await soon(async () => (await active(p)).data === wf), "the focus back on the handle");
    // Fixed stays fixed: the menu opened and Escape pressed in the same moment (no time for a timer in between) closes it
    const closedAtOnce = await p.evaluate((id) => {
      const r = document.querySelector(".dela-host").shadowRoot;
      r.querySelector(`.lib2-pbpage .lib2-grip[data-id="${id}"]`).click();
      const opened = !!r.querySelector("#lib2-pmove-" + id);
      (r.activeElement || document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
      return opened && !r.querySelector("#lib2-pmove-" + id);
    }, wf);
    ok(closedAtOnce, "Escape right as the menu opens closes it (the focus is in the menu at once)");
    ok(await soon(async () => (await active(p)).data === wf), "and the focus is back on the handle");
    // "+ Add a document"
    await $(p, "#lib2-pb-add").click();
    await waitSel(p, "#lib2-pb-find");
    ok((await inner(p, "#lib2-pb-find-n")).includes("you can add") && await count(p, `#lib2-pb-found [data-add="${conflict}"]`) === 0, "\"+ Add a document\": a search of the Library without the documents already here");
    await $(p, "#lib2-pb-find").fill("engagement");
    await waitSel(p, `#lib2-pb-found [data-add="${policy}"]`);
    await $(p, `#lib2-pb-found [data-add="${policy}"]`).click();
    ok(await soon(async () => (await pageDocs(p)).slice(-1)[0] === "Engagement letter policy"), "\"Add\" puts the policy last");
    ok(await soon(async () => (await inner(p, "#lib2-say")).includes("\"Engagement letter policy\" added as step 4 of 4")), "said: added as step 4 of 4");
    await $(p, "#lib2-pb-add-done").click();
    // "How we handle it"
    t = await inner(p, "#lib2-pb-guide");
    ok(["Guiding principles", "Hard limits", "Escalation", "Scripts and templates", "Examples"].every((w) => t.includes(w)) && t.includes("Never enter sensitive data"), "\"How we handle it\": five labelled boxes and the sensitive-data notice");
    await dela(p).getByLabel("Guiding principles").fill("Every new client hears from us the same day.");
    await dela(p).getByLabel("Hard limits").fill("Never open a matter before the conflict check is clear.");
    await $(p, "#lib2-pb-guide-save").click();
    ok(await soon(async () => (await inner(p, "#lib2-say")).includes("\"How we handle it\" saved")), "\"Save\": \"How we handle it\" saved");
    if (STUB) ok(store.heads.find((x) => x.id === h1).guidance.hard_limits === "Never open a matter before the conflict check is clear.", "saved as guidance.hard_limits");
    else ok(JSON.stringify((await sql(`select guidance from library_headings where id = '${h1}'`))[0].guidance).includes("Never open a matter"), "saved in the playbook's guidance");
    // Someone else changes the playbook: this page's save is refused with the saved state
    if (STUB) { const H = store.heads.find((x) => x.id === h1); H.guidance.escalation = "Call the attorney on duty."; H.updated_at = stamp(); }
    else await sql(`update library_headings set guidance = jsonb_set(coalesce(guidance, '{}'), '{escalation}', '"Call the attorney on duty."'), updated_at = clock_timestamp() where id = '${h1}'; select 1`);
    await dela(p).getByLabel("Examples").fill("A typed change on an old page");
    await $(p, "#lib2-pb-guide-save").click();
    ok(await soon(async () => (await inner(p, "#lib2-pb-err")).includes("Someone changed this playbook a moment ago")), "a stale save: \"Someone changed this playbook a moment ago\"");
    ok(await soon(async () => await dela(p).getByLabel("Escalation").inputValue() === "Call the attorney on duty." && await dela(p).getByLabel("Examples").inputValue() === ""), "and the page shows what is saved");
    await shot(p, "playbook-container-page.png");
    await s.ctx.close();
    // A reader sees the text, no boxes or buttons
    s = await open(RD, "&tab=library&playbook=" + h1 + "&lib=" + ids.org); p = s.page;
    await waitSel(p, "#lib2-pb-guide", 15000);
    t = await inner(p, "#lib2-pb-guide");
    ok(t.includes("Guiding principles") && t.includes("Every new client hears from us the same day.") && t.includes("Call the attorney on duty."), "a reader reads \"How we handle it\" as text");
    ok(await count(p, "#lib2-pb-guide textarea, #lib2-pb-guide-save, #lib2-pb-add, #lib2-pb-edit, .lib2-grip") === 0, "a reader has no boxes, no handles, no \"+ Add a document\"");
    await s.ctx.close();

    // ---------- 3. A document's page: "Step N of M in <playbook>" and "Also in" ----------
    s = await open(ATT, "&tab=library&pb=" + conflict + "&in=" + h2); p = s.page;
    await waitSel(p, "#lib2-stepline", 15000);
    t = (await $(p, "#lib2-stepline").textContent()).replace(/\s+/g, " ");
    ok(t.includes("Step 1 of 1 in Conflicts"), "opened from \"Conflicts\": \"Step 1 of 1 in Conflicts\" (" + t + ")");
    ok((await $(p, "#lib2-also").textContent()).includes("Also in: Client intake"), "\"Also in: Client intake\" as a link");
    await dela(p).locator(`#lib2-also button[data-heading="${h1}"]`).click();
    await waitSel(p, "#lib2-pb-docs", 15000);
    ok(await inner(p, "#lib2-page-h") === "Client intake", "\"Also in\" opens that playbook's page");
    await $(p, `#lib2-pb-docs .lib2-row .lib2-title >> text="Run the conflict check"`).click();
    await waitSel(p, "#lib2-stepline", 15000);
    t = (await $(p, "#lib2-stepline").textContent()).replace(/\s+/g, " ");
    ok(t.includes("Step 1 of 4 in Client intake") && t.includes("Next step: Open a new client matter") && (await $(p, "#lib2-also").textContent()).includes("Also in: Conflicts"), "opened from \"Client intake\": \"Step 1 of 4 in Client intake\", a next step, \"Also in: Conflicts\"");
    ok(new URL(p.url()).searchParams.get("in") === h1, "the address names the playbook it was opened from (&in=)");
    ok(await count(p, "#lib2-crumb-pb") === 1, "the breadcrumb names the playbook");
    await s.ctx.close();

    // ---------- 4. "Linked checklist" on a Workflow, "Always use this checklist" ----------
    s = await open(ATT, "&tab=library&pb=" + wf); p = s.page;
    await waitSel(p, "#ck-sop", 15000);
    t = await inner(p, "#ck-sop");
    ok(t.includes("Linked checklist") && t.includes("Intake checklist") && t.includes("Always use this checklist") && t.includes("Attached by itself to every gig and Team work assignment made from this document. You can still remove it from one gig."), "a Workflow has \"Linked checklist\" with \"Always use this checklist\" and its line");
    ok(t.includes("Workflow") && !t.includes("this SOP"), "the card's words say Workflow");
    ok(!(await $(p, "#ck-always").isChecked()) && !(await $(p, "#ck-always").isDisabled()) && await count(p, "#ck-always-next") === 0, "not ticked, an editor may tick it");
    await $(p, "#ck-always").check();
    // A real change sends an approved document back to draft (as every change to the link does, step 109c)
    t = await waitFor(p, "attached by itself to every gig and Team work assignment made from this Workflow", 15000);
    if (REAL) ok(t.includes("The Workflow went back to draft") && (await sql(`select status from playbooks where id = '${wf}'`))[0].status === "draft", "ticked: said on the page, the approved Workflow goes back to draft");
    else ok(true, "ticked: said on the page");
    await waitSel(p, "#ck-always", 15000);
    ok(await soon(async () => await $(p, "#ck-always").isChecked() && (await active(p)).id === "ck-always"), "the tick is kept, the focus is back on it");
    ok((await inner(p, "#ck-always-next")).includes("This takes effect with the next approved version."), "the approved version does not always use it: \"This takes effect with the next approved version\"");
    if (REAL) ok((await sql(`select always_use from playbook_checklist_links where sop_id = '${wf}' and removed_at is null`))[0].always_use === true, "saved: always_use on the Workflow's link");
    await shot(p, "playbook-container-always.png");
    // Approved again: the approved version always uses the checklist, the line about the next version goes
    if (REAL) {
      // Approved again the way approval records the link (step 109c's snapshot at approval)
      await sql(`select dela_ck_link_snapshot('${wf}', 1, '${ids.att}'); update playbooks set status = 'approved' where id = '${wf}'; select 1`);
      await p.reload();
      ok((await sql(`select a.always_use from playbook_checklist_link_approvals a join playbooks p on p.id = a.sop_id and a.sop_version = p.approved_version where a.sop_id = '${wf}' order by a.id desc limit 1`))[0].always_use === true, "saved with the approval: the approved version always uses the checklist");
    } else { store.approved[wf] = Object.assign({}, store.approved[wf], { always_use: true }); await p.reload(); }
    await waitSel(p, "#ck-always", 15000);
    ok(await soon(async () => await $(p, "#ck-always").isChecked() && await count(p, "#ck-always-next") === 0), "approved with the tick: no line about the next approved version");
    await s.ctx.close();
    if (STUB) store.always[conflict] = true;
    else await sql(`update playbook_checklist_links set always_use = true where sop_id = '${conflict}' and removed_at is null; select 1`);
    s = await open(RD, "&tab=library&pb=" + wf); p = s.page;
    await waitSel(p, "#ck-sop", 15000);
    ok(await count(p, "#ck-always") === 1 && await $(p, "#ck-always").isDisabled() && await $(p, "#ck-always").isChecked(), "a reader sees the tick, disabled");
    await s.ctx.close();
    // The Library row says it
    s = await open(ATT, "&tab=library"); p = s.page;
    // GET /library's answer is read as it passes (a reload can make the body unreadable afterwards)
    let lj = null;
    await p.route((u) => u.pathname === "/api/library", async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const res = await route.fetch(), j = await res.json();
      lj = j;
      return route.fulfill({ response: res, json: j });
    });
    await p.reload();
    await soon(async () => !!lj, 15000);
    await waitSel(p, `.lib2-pbcard[data-heading="${h1}"]`, 15000);
    // The Library's rows carry always_use on the approved Workflow that always uses its checklist (GET /library)
    ok(!!(lj && lj.list && (lj.list.playbooks || []).some((x) => x.id === wf && x.always_use === true)), "GET /library: the approved Workflow's row has always_use");
    ok(await soon(async () => (await inner(p, `.lib2-pbcard[data-heading="${h1}"]`)).includes("Always uses a checklist")), "on the playbook card the SOP or Workflow row says \"Always uses a checklist\"");
    await s.ctx.close();

    // ---------- 5. The gig draft: attached by itself, Dela AI's milestones, a failed grouping, "Remove it" ----------
    if (REAL) await sql(`update gig_checklists set auto_attached = true where gig_id = '${gig}'; select 1`);
    store.gig = { id: gig, doc: "Run the conflict check", ms: true };
    s = await open(ATT, "&tab=projects&gig=" + gig + "&view=details"); p = s.page;
    await waitSel(p, "#ck-gig-auto", 15000);
    ok((await inner(p, "#ck-gig-auto")) === "Attached because \"Run the conflict check\" always uses \"Intake checklist\".", "\"Attached because \"Run the conflict check\" always uses \"Intake checklist\".\"");
    ok((await inner(p, "#ck-gig-auto-ms")) === "Dela AI grouped the freelancer's items into milestones. Change anything before you post.", "Dela AI's milestones line");
    await s.ctx.close();
    store.gig = { id: gig, doc: "Run the conflict check", ms: false, err: "ai_failed" };
    s = await open(ATT, "&tab=projects&gig=" + gig + "&view=details"); p = s.page;
    await waitSel(p, "#ck-gig-ms-err", 15000);
    t = await inner(p, "#ck-gig-ms-err");
    ok(t.includes("Dela AI did not make milestones from the checklist.") && t.includes("The checklist is attached.") && await count(p, "#ck-gig-auto-ms") === 0, "a failed grouping is said plainly, the checklist stays attached");
    ok(await count(p, "#ck-gig-suggest") === 1, "and \"✦ Suggest milestones from the checklist\" is offered");
    await $(p, "#ck-gig-remove").click();
    await waitSel(p, "#ck-gig-ask");
    await btn(p, "Remove it").click();
    ok(await soon(async () => (await sql(`select count(*)::int n from gig_checklists where gig_id = '${gig}'`))[0].n === 0), "\"Remove it\" removes the checklist from the gig");
    ok(await soon(async () => (await inner(p, "#ck-gig-say")).includes("The checklist is removed from this gig.") && await count(p, "#ck-gig-ask") === 0), "said in the status line, the question is gone");
    await s.ctx.close();
    store.gig = null;

    // ---------- 6. "New document": the type picker without the judgment type ----------
    s = await open(ATT, "&tab=library"); p = s.page;
    await waitSel(p, "#lib2-new", 15000);
    await $(p, "#lib2-new").click();
    await waitSel(p, "#lib2-page-h");
    ok(await inner(p, "#lib2-page-h") === "New document" && (await inner(p, "#lib2-new-judgment")).includes("Add it to a playbook under \"How we handle it\""), "\"New document\": the chooser, with the line about \"How we handle it\"");
    ok((await inner(p, "#lib2-checklist")).includes("Items to tick each time an SOP or Workflow is used."), "the Checklist choice: \"Items to tick each time an SOP or Workflow is used.\"");
    await $(p, "#lib2-draft").click();
    await waitSel(p, "#doc-types", 15000);
    const types = await dela(p).locator("#doc-types [data-type]").evaluateAll((els) => els.map((e) => e.getAttribute("data-type")));
    ok(JSON.stringify(types) === JSON.stringify(["policy", "workflow", "sop", "checklist"]), "the types: Policy, Workflow, SOP, Checklist, no judgment type (" + types.join(", ") + ")");
    ok((await inner(p, '#doc-types [data-type="checklist"]')).includes("Items to tick each time an SOP or Workflow is used."), "the Checklist card's line");
    ok((await inner(p, "#doc-types-judgment")) === "Looking for guidance on judgment calls? Add it to a playbook under \"How we handle it\".", "\"Looking for guidance on judgment calls? ...\"");
    await $(p, '#doc-types [data-type="checklist"]').focus();
    await p.keyboard.press("Enter");
    ok(await soon(async () => await count(p, "#ck-title") === 1), "the Checklist card opens with the keyboard, on the checklist page");
    await s.ctx.close();

    // ---------- 7. An older judgment document: "Move into a playbook", then "Archive the old document?" ----------
    s = await open(RD, "&tab=library&pb=" + judge); p = s.page;
    await waitFor(p, "Difficult client calls", 15000);
    await p.waitForLoadState("networkidle");
    ok(await count(p, "#pc-move") === 0, "a reader has no \"Move into a playbook\"");
    await s.ctx.close();
    s = await open(ATT, "&tab=library&pb=" + judge); p = s.page;
    await waitSel(p, "#pc-move", 15000);
    t = await inner(p, "#pc-move");
    ok(t.includes("This type is no longer used for new documents. Move its guidance into a playbook.") && t.includes("Create a playbook"), "the card: \"This type is no longer used for new documents...\" with a playbook picker and \"Create a playbook\"");
    await btn(p, "Move into a playbook").click();
    ok(await soon(async () => (await inner(p, "#pc-move-err")).includes("Choose a playbook first")), "nothing chosen: \"Choose a playbook first\"");
    // Fix (AI review issue 116): "Create a playbook" shows the sensitive data notice at its name box, and after
    // "Create playbook" the name as saved (sensitive data taken out) with the server's notice
    await btn(p, "Create a playbook").click();
    await waitSel(p, "#pc-move-name", 15000);
    ok((await inner(p, "#pc-move-notice")).startsWith("Never enter sensitive data:"), "\"Name of the new playbook\" has the sensitive data notice");
    if (!STUB) {
      await $(p, "#pc-move-name").fill("Calls about SSN 123-45-6789");
      await btn(p, "Create playbook").click();
      ok(await soon(async () => await count(p, "#pc-move-note") === 1), "after \"Create playbook\", a line under \"Playbook\"");
      ok((await inner(p, "#pc-move-note")).startsWith("Dela AI removed sensitive data"), "the line is the server's notice: " + await inner(p, "#pc-move-note"));
      const chosen = await $(p, "#pc-move-pick").evaluate((el) => el.options[el.selectedIndex].text);
      ok(chosen.includes("[removed: Social Security number]") && !chosen.includes("123-45-6789"), "the new playbook is chosen under its saved name: " + chosen);
      const heard = () => $(p, "#pc-move-say").evaluate((el) => el.textContent);
      ok(await soon(async () => { const x = await heard(); return x.includes("created and chosen") && x.includes("Dela AI removed sensitive data") && !x.includes("123-45-6789"); }),
        "what a screen reader hears names the saved name, without the number: " + await heard());
    }
    await $(p, "#pc-move-pick").selectOption(h1);
    ok(await soon(async () => await count(p, "#pc-move-note") === 0), "choosing another playbook takes the line away");
    await btn(p, "Move into a playbook").click();
    await waitSel(p, "#pc-move-done", 15000);
    ok((await inner(p, "#pc-move-done")) === "Added to \"Client intake\" under \"How we handle it\".", "\"Added to \"Client intake\" under \"How we handle it\".\"");
    ok((await inner(p, "#pc-move-ask-q")) === "Archive the old document?" && await count(p, "#pc-move-archive") === 1 && await count(p, "#pc-move-keep") === 1, "then \"Archive the old document?\" with \"Archive it\" and \"Keep it\"");
    const g1 = STUB ? store.heads.find((x) => x.id === h1).guidance : (await sql(`select guidance from library_headings where id = '${h1}'`))[0].guidance;
    ok(String(g1.hard_limits).includes("Never open a matter") && String(g1.hard_limits).includes("Never promise an outcome."), "the guidance is added after what was there, never over it");
    await shot(p, "playbook-container-move.png");
    await $(p, "#pc-move-archive").click();
    ok(await soon(async () => (await sql(`select status from playbooks where id = '${judge}'`))[0].status === "archived"), "\"Archive it\" archives the old document");
    await s.ctx.close();

    // The playbook page shows the added guidance
    s = await open(ATT, "&tab=library&playbook=" + h1); p = s.page;
    await waitSel(p, "#lib2-pb-guide", 15000);
    ok((await dela(p).getByLabel("Hard limits").inputValue()).includes("Never promise an outcome."), "the playbook's \"Hard limits\" now holds the old document's text");
    await s.ctx.close();

    // ---------- 8. Fix (step 131 check): the editor workspace, as members have it (document_editor_v2, editor_workspace) ----------
    await sw(["document_editor_v2", "editor_workspace"], "everyone");
    // The editor workspace hides the area line: the step line shows in a line of its own
    s = await open(ATT, "&tab=library&pb=" + conflict + "&in=" + h1); p = s.page;
    await waitSel(p, "#ew-grid", 15000);
    ok(await soon(async () => await count(p, "#lib2-stepline") === 1, 15000), "editor workspace: the page has the step line");
    ok(await soon(async () => await $(p, "#lib2-stepline").isVisible()), "editor workspace: the step line can be seen (it was inside the hidden area line)");
    t = (await inner(p, "#lib2-stepline")).replace(/\s+/g, " ");
    ok(/Step 1 of \d+ in Client intake/.test(t) && t.includes("Next step: Open a new client matter") && await $(p, "#lib2-also").isVisible(), "editor workspace: \"Step 1 of N in Client intake\", \"Next step\" and \"Also in\" read on the page: " + t);
    await $(p, "#lib2-step-next").click();
    ok(await soon(async () => (await inner(p, "#lib2-stepline")).includes("Step 2 of"), 15000), "editor workspace: \"Next step\" opens the next document, its step line shows");
    await shot(p, "playbook-container-editor-stepline.png");
    await s.ctx.close();
    // "Ask Dela AI" closed on an earlier visit: the page has no row of tabs, and the "Linked checklist" card still loads
    s = await open(ATT, "&tab=library&pb=" + conflict, { init: () => { try { localStorage.setItem("dela_editor_layout3", JSON.stringify({ ask: false })); } catch (e) { /* a page with no storage */ } } }); p = s.page;
    await waitSel(p, "#ew-grid", 15000);
    ok(await count(p, ".ew-tabs") === 0 && await count(p, "[role=tablist]") === 0, "\"Ask Dela AI\" closed: the page has no row of tabs");
    ok(await soon(async () => await count(p, "#ck-sop") === 1, 15000), "\"Ask Dela AI\" closed: the \"Linked checklist\" card still loads");
    ok((await inner(p, "#ck-sop")).includes("Always use this checklist") && await $(p, "#ck-always").isChecked(), "and it has \"Always use this checklist\", ticked");
    await s.ctx.close();
    await sw(["document_editor_v2", "editor_workspace"], "off");

    // ---------- 9. Fix (step 131 review): where a checklist or a draft starts, the screens say "New document" ----------
    // With the switch on, "New playbook" makes a playbook; the page that writes a document is "New document"
    // A draft refused for its area or files: the way back is "Back to New document" (the area and files need library_sources)
    await sw(["library_sources"], "everyone");
    s = await open(ATT, "&tab=library"); p = s.page;
    await p.route((u) => u.pathname === "/api/documents/draft", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, reason: "no_area" }) }));
    await waitSel(p, "#lib2-new", 15000);
    await $(p, "#lib2-new").click();
    await waitSel(p, "#lib2-np");
    ok(await inner(p, "#lib2-page-h") === "New document", "with files on: the page is \"New document\"");
    await $(p, "#lib2-draft").click();
    await waitSel(p, "#doc-types", 15000);
    await $(p, '#doc-types [data-type="sop"]').click();
    await waitFor(p, "Draft it with Dela AI", 15000);
    await dela(p).getByLabel("Process name", { exact: true }).fill("Open a visa matter");
    await btn(p, "Draft it with Dela AI").click();
    await waitSel(p, "#lib2-src-refused");
    ok(await inner(p, "#lib2-src-back") === "Back to New document", "a refused draft: the button back is \"Back to New document\" (it said \"Back to New playbook\")");
    await $(p, "#lib2-src-back").click();
    await waitSel(p, "#lib2-np");
    ok(await inner(p, "#lib2-page-h") === "New document", "\"Back to New document\" opens \"New document\" again");
    await s.ctx.close();
    await sw(["library_sources"], "off");
    // A gig draft while the firm has no approved checklist: "Write one in the Library (New document, then Checklist)"
    const lists = await sql(`select id, status, approved_version from playbooks where org_id = '${ids.org}' and doc_type = 'checklist' and status = 'approved'`);
    await sql(`update playbooks set status = 'draft', approved_version = null where org_id = '${ids.org}' and doc_type = 'checklist' and status = 'approved'; select 1`);
    try {
      const gig2 = (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, request_id)
        values ('${ids.org}', '${ids.att}', '${matter}', 1, 'Matter opening help', '{"task":"Open new client matters","outcome":"Every new matter opened"}', 50000, 90000, 'draft', 'pc-g2-${RUN}') returning id`))[0].id;
      s = await open(ATT, "&tab=projects&gig=" + gig2 + "&view=details"); p = s.page;
      await waitSel(p, "#ck-gig-choose", 15000);
      await $(p, "#ck-gig-choose").click();
      await waitSel(p, "#ck-gig-none");
      ok(await inner(p, "#ck-gig-none") === "Your Library has no approved checklist yet. Write one in the Library (New document, then Checklist) and approve it.", "a gig draft with no approved checklist names \"New document, then Checklist\" (it said \"New playbook\")");
      await s.ctx.close();
    } finally {
      for (const c of lists) await sql(`update playbooks set status = '${c.status}', approved_version = ${c.approved_version === null ? "null" : Number(c.approved_version)} where id = '${c.id}'; select 1`);
    }

    console.log("\nplaybook container (step 131): " + passed + " checks passed" + (STUB ? " (new routes answered by the test)" : ""));
  } finally {
    for (const r of before) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`);
    if (!hadSwitch) await sql("delete from feature_switches where key = 'playbook_container'; select 1");
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
