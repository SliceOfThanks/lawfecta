// Browser test of step 119h, section L (docs/briefs/step-119h-document-page-simple-and-guided.md): the "Type" picker
// under "More", "Details" explains each choice.
// - an "i" beside the heading "Type" with a tooltip, and one line under the picker that changes with the choice;
// - each line and each list of sections matches SECTIONS in supabase/functions/api/lib/documents/model.ts;
// - a line on checklists, only with library_checklists on; the link "Which type should I use?" to the help article;
// - before "Change type" runs, one line says which sections are kept and which are set aside; the change still works;
// - the help article opens for an attorney with editor_workspace on, and is hidden with it off.
// Real widgets, api and database; AI stand-in (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/doc-type-test.js      (DELA_TEST_BASE picks the server; the default is port 8787)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.DELA_TEST_BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
let passed = 0, pageErr = null;
function ok(cond, msg) { if (pageErr) throw new Error("page error: " + pageErr.message); if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, uid, query) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { pageErr = pageErr || e; });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${query || ""}`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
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
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);

// The sections of each type as the server holds them (SECTIONS in model.ts), without "Header" and "Change log"
// The page calls the "related_links" section "Related documents and links" (the server's list keeps its older label)
const PAGE_LABEL = { related_links: "Related documents and links" };
function modelSections() {
  const src = fs.readFileSync(path.join(ROOT, "supabase/functions/api/lib/documents/model.ts"), "utf8");
  const block = src.slice(src.indexOf("export const SECTIONS"), src.indexOf("};", src.indexOf("export const SECTIONS")));
  const out = {};
  for (const type of ["sop", "workflow", "playbook", "policy"]) {
    const at = block.indexOf("\n  " + type + ": ["), next = block.indexOf("}],", at);
    out[type] = [...block.slice(at, next + 2).matchAll(/key: "([a-z_]+)", label: "([^"]+)"/g)].map((m) => [m[1], PAGE_LABEL[m[1]] || m[2]]).filter((x) => x[0] !== "header" && x[0] !== "change_log");
  }
  return out;
}

const ATT = 4760;
const SWITCHES = ["document_standard", "playbook_library", "library_areas", "library_checklists", "document_editor_v2", "editor_workspace", "help_center", "new_layout", "ai_generation", "flex_gigs", "independent_review"];
const SOP_BODY = {
  schema: 2, type: "sop", title: "Send the monthly invoices", lifecycle: "BIL", owner_role: "Bookkeeper", roles: ["Attorney", "Bookkeeper"], purpose: "Send every invoice on the first working day.",
  scope: "Every open matter with unbilled time.", trigger: "The month ends.", before_you_start: ["Access to the billing system"], timing: "First working day of the month.", quality_check: ["Each invoice matches the time entries"],
  done_when: "Every invoice is sent.", saved_in: "The billing system", related_links: [], decisions: [],
  steps: [{ text: "Run the unbilled time report.", raci: { Bookkeeper: "R,A" }, role: "Bookkeeper" }, { text: "Approve the invoices.", raci: { Attorney: "R,A" }, role: "Attorney", attorney_decides: true }],
};
const LINES = {
  sop: "SOP: Step-by-step instructions for one task, with who does each step, a quality check and what done looks like. Use it for work you hand to someone.",
  workflow: "Workflow: The stages of a process that passes between several people, start to finish, with the handoffs, a target time for each stage and KPIs.",
  playbook: "Playbook: How your firm handles a situation that needs judgment: guiding principles, the preferred approach, fallbacks, hard limits and examples. It has no fixed steps.",
  policy: "Policy: A rule everyone follows: who it applies to, what must and must not happen, and who approves an exception.",
};
const CK_LINE = "Looking for a checklist? A checklist is its own document in the Library, linked to an SOP. Open the SOP, go to the \"Linked checklist\" card and click \"Link checklist\" or \"Create a checklist\".";

(async () => {
  const browser = await chromium.launch();
  let s;
  const before = await sql(`select key, state from feature_switches where key in (${SWITCHES.map((k) => "'" + k + "'").join(", ")})`);
  const sw = (keys, state) => sql(`update feature_switches set state = '${state}' where key in (${keys.map((k) => "'" + k + "'").join(", ")}); select 1`);
  try {
    await sw(SWITCHES.filter((k) => k !== "independent_review"), "everyone");
    await sw(["independent_review"], "off");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Tess Types', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_pro', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"solo","practice_areas":["Family"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Bookkeeper","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    await sql(`update playbooks set status = 'deleted', request_id = request_id || '-' || id where org_id = '${ids.org}' and status <> 'deleted'; select 1`);
    const RUN = Date.now().toString(36);
    const sop = (await sql(`insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type, area_key, area_method, lifecycle, status, current_version, next_review_at)
      values ('${ids.org}', 'Send the monthly invoices', 'dtpw-sop-${RUN}', '${ids.att}', 100, 'sop', 'billing', 'manual', 'BIL', 'draft', 1, '2099-01-01') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${sop}', 1, '${JSON.stringify(SOP_BODY).replace(/'/g, "''")}', '${ids.att}'); select 1`);

    const openDetails = async () => {
      const x = await open(browser, ATT, "&tab=library&pb=" + sop);
      await dela(x.page).locator("#ew-more").waitFor({ timeout: 15000 });
      await dela(x.page).locator("#ew-more").click();
      await dela(x.page).locator("#ew-more-menu .ew-menu-i", { hasText: "Details" }).click();
      await dela(x.page).locator("#doc-type-card").waitFor({ timeout: 10000 });
      return x;
    };
    const card = (page) => inShadow(page, (r) => {
      const c = r.querySelector("#doc-type-card"), q = (k) => c.querySelector(k), tip = q("#doc-type-tip"), warn = q("#doc-type-warn"), a = q("#doc-type-help"), sel = q("select");
      return { h: q("h3").firstChild.textContent, tip: tip ? { text: tip.textContent, title: tip.getAttribute("title"), label: tip.getAttribute("aria-label"), tab: tip.getAttribute("tabindex"), inHead: tip.parentNode === q("h3"), seen: tip.getClientRects().length > 0 } : null,
        line: (q("#doc-type-line") || {}).textContent, warn: warn && !warn.hidden ? warn.textContent : "", ck: (q("#doc-type-ck") || {}).textContent || "",
        link: a ? { text: a.textContent, href: a.getAttribute("href"), target: a.target, rel: a.rel } : null, options: [].map.call(sel.options, (o) => o.textContent).join("|"), value: sel.value, said: sel.getAttribute("aria-describedby"),
        order: [].map.call(c.querySelectorAll("#doc-type-line, #doc-type-warn, #doc-type-ck, #doc-type-help, select, button"), (n) => n.id || n.tagName + ":" + n.textContent).join(" > ") };
    });

    // ---------- The "i", the line and the link ----------
    s = await openDetails();
    let p = s.page, c = await card(p);
    ok(c.h === "Type" && c.tip && c.tip.text === "i" && c.tip.inHead && c.tip.seen && c.tip.tab === "0", "an \"i\" sits beside the heading \"Type\", reachable by keyboard: " + JSON.stringify(c.tip));
    ok(c.tip.title.startsWith("The type decides which sections a document has.") && c.tip.title.includes("Only SOPs and Workflows can become a Flex Gig.") && c.tip.label === "About the types: " + c.tip.title, "its tooltip says what the type decides, names the four types and which can become a Flex Gig");
    ok(c.options === "SOP|Workflow|Playbook|Policy" && c.value === "sop" && c.line === LINES.sop && c.warn === "", "under the picker, one line says what an SOP is for, and nothing warns while the type is unchanged: " + c.line);
    ok(c.said === "doc-type-line doc-type-warn", "the picker is described by the line and the warning for screen readers");
    ok(c.order === "SELECT:SOPWorkflowPlaybookPolicy > BUTTON:Change type > doc-type-line > doc-type-warn > doc-type-ck > doc-type-help", "the picker and \"Change type\" come first, then the line, the warning, the checklist line and the link: " + c.order);
    ok(c.ck === CK_LINE, "a line says where checklists are, with the real names \"Linked checklist\", \"Link checklist\" and \"Create a checklist\"");
    const names = await inShadow(p, (r) => ({ h: (r.querySelector("#ck-sop-h") || {}).textContent, create: (r.querySelector("#ck-create") || {}).textContent }));
    ok(names.h === "Linked checklist" && names.create === "Create a checklist", "the SOP's page has the \"Linked checklist\" card with \"Create a checklist\", as the line says: " + JSON.stringify(names));
    ok(c.link && c.link.text === "Which type should I use?" && c.link.href.endsWith("?tab=help&article=which-document-type") && c.link.target === "_blank" && c.link.rel === "noopener", "the link \"Which type should I use?\" points at the help article and opens a new tab: " + JSON.stringify(c.link));
    const [tabNew] = await Promise.all([s.ctx.waitForEvent("page"), dela(p).locator("#doc-type-help").click()]);
    ok(new URL(tabNew.url()).search === "?tab=help&article=which-document-type", "a click on the link opens a new tab at the article's address: " + tabNew.url());
    await tabNew.close();

    // ---------- The line changes with the choice, and matches the sections the server holds ----------
    const M = modelSections();
    const sel = dela(p).locator("#doc-type-card select");
    for (const type of ["workflow", "playbook", "policy"]) {
      await sel.selectOption(type);
      c = await card(p);
      const W = { workflow: "Workflow", playbook: "Playbook", policy: "Policy" }[type];
      const has = (list, k) => list.some((x) => x[0] === k);
      const stay = M[type].filter((x) => has(M.sop, x[0])).map((x) => x[1]), aside = M.sop.filter((x) => !has(M[type], x[0])).map((x) => x[1]);
      const want = "If you change this to " + W + ": Dela AI moves what you wrote into the sections of a " + W + " and saves it as a new version. "
        + (stay.length ? "Kept as sections: " + stay.join(", ") + ". " : "No section stays as it is. ") + "Set aside, because a " + W + " has no such section: " + aside.join(", ") + ". The version you have now stays under \"Versions\".";
      ok(c.line === LINES[type], "choosing " + W + " changes the line: " + c.line);
      ok(c.warn === want && aside.length > 0, "before the change, one line says which sections are kept and which are set aside, from the server's own list: " + c.warn);
    }
    ok(M.policy.map((x) => x[1]).join("|") === "Purpose|Scope|The rules|Exceptions and who approves them|Related documents and links" && M.workflow.some((x) => x[1] === "KPIs") && M.playbook.some((x) => x[1] === "Hard limits") && M.sop.some((x) => x[1] === "Quality check"),
      "each line names parts that type really has (rules and exceptions, KPIs, hard limits, a quality check)");
    ok((await sql(`select doc_type from playbooks where id = '${sop}'`))[0].doc_type === "sop" && (await sql(`select count(*)::int n from playbook_versions where playbook_id = '${sop}'`))[0].n === 1, "choosing in the list changes nothing until \"Change type\" is clicked");
    await sel.selectOption("sop");
    c = await card(p);
    ok(c.line === LINES.sop && c.warn === "", "back on the document's own type, the warning goes away");

    // ---------- "Change type" still works ----------
    await sel.selectOption("policy");
    await dela(p).locator("#doc-type-card").getByRole("button", { name: "Change type", exact: true }).click();
    await waitFor(p, "Now a Policy", 20000);
    const after = (await sql(`select p.doc_type, p.current_version v, (select body->>'type' from playbook_versions where playbook_id = p.id and version = p.current_version) t, (select body->>'type' from playbook_versions where playbook_id = p.id and version = 1) t1 from playbooks p where p.id = '${sop}'`))[0];
    ok(after.doc_type === "policy" && after.t === "policy" && after.v === 2 && after.t1 === "sop", "\"Change type\" makes the document a Policy as a new version, and version 1 is still the SOP: " + JSON.stringify(after));
    await dela(p).locator("#ew-more").waitFor({ timeout: 15000 });
    if (!(await dela(p).locator("#doc-type-card").count())) { await dela(p).locator("#ew-more").click(); await dela(p).locator("#ew-more-menu .ew-menu-i", { hasText: "Details" }).click(); }
    await dela(p).locator("#doc-type-card").waitFor({ timeout: 10000 });
    c = await card(p);
    ok(c.value === "policy" && c.line === LINES.policy && c.warn === "", "the card then shows the Policy line: " + c.line);
    await dela(p).locator("#doc-type-card select").selectOption("sop");
    c = await card(p);
    ok(c.warn.startsWith("If you change this to SOP: Dela AI moves what you wrote into the sections of an SOP and saves it as a new version. Kept as sections: Purpose, Scope, Related documents and links. Set aside, because an SOP has no such section: The rules, Exceptions and who approves them."), "from a Policy to an SOP the line names the Policy's own sections that are set aside: " + c.warn);
    // The earlier version is where the line says: "More", "Versions", and "Restore" brings the SOP back
    await dela(p).locator("#ew-more").click();
    await dela(p).locator("#ew-more-menu .ew-menu-i", { hasText: "Versions" }).click();
    await waitFor(p, "Version 1");
    await dela(p).getByRole("button", { name: "Restore", exact: true }).last().click(); // the oldest version is the last row
    await waitFor(p, "Restored as version", 15000);
    const back = (await sql(`select p.doc_type, p.current_version v, (select body->'steps'->0->>'text' from playbook_versions where playbook_id = p.id and version = p.current_version) step,
      (select note from playbook_versions where playbook_id = p.id and version = p.current_version) note from playbooks p where p.id = '${sop}'`))[0];
    ok(back.doc_type === "sop" && back.note === "Restored version 1" && back.step === "Run the unbilled time report.", "the version from before the change is under \"Versions\" in \"More\", and \"Restore\" brings the SOP back with its steps: " + JSON.stringify(back));

    // ---------- The help article ----------
    // The link carries no member on the stand-in site, so the same address is opened with the member (as the site's login does)
    await s.ctx.close();
    s = await open(browser, ATT, "&tab=help&article=which-document-type");
    const help = s.page;
    let t = await waitFor(help, "Which document type should I use: SOP, workflow, playbook or policy?", 15000);
    ok(t.includes("What this guide covers") && t.includes("Only SOPs and Workflows can become a Flex Gig") && t.includes("Linked checklist"), "that address shows the article \"Which document type should I use: SOP, workflow, playbook or policy?\"");
    const row = (await sql("select audience, switch_key, screen, status from help_articles where slug = 'which-document-type'"))[0];
    ok(row && row.audience === "attorney" && row.switch_key === "editor_workspace" && row.status === "published", "the article is for attorneys and tied to the switch editor_workspace: " + JSON.stringify(row));
    await s.ctx.close();

    // ---------- Switches off ----------
    await sw(["library_checklists", "help_center", "flex_gigs"], "off");
    s = await openDetails(); p = s.page;
    c = await card(p);
    ok(c.ck === "" && !c.link && c.tip && !c.tip.title.includes("Flex Gig") && c.line === LINES.sop, "with checklists, the Help Center and Flex Gigs off, the checklist line, the link and the Flex Gig words are gone, and the line stays");
    await s.ctx.close();
    await sw(["help_center"], "everyone");
    await sw(["editor_workspace"], "off");
    s = await open(browser, ATT, "&tab=help&article=which-document-type");
    await s.page.waitForTimeout(1500);
    t = await text(s.page);
    ok(!t.includes("What this guide covers") && (await sql(`select (dela_help_list((select id from people where bd_member_id = ${ATT}), 'attorney')->'articles') @> '[{"slug":"which-document-type"}]' as seen`))[0].seen === false, "with editor_workspace off, the article is not offered");
    await s.ctx.close();
    console.log("\n" + passed + " checks passed");
  } finally {
    for (const b of before) await sql(`update feature_switches set state = '${b.state}' where key = '${b.key}'; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
