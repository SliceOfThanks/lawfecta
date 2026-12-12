// Browser test of plan section P: the "Delegate" content of a document, which leads to a Flex Gig draft (shown in the
// Delegate panel while the editor workspace is on). What to hand off (the whole document or only part of it, by step
// or by role), the summary, the steps that stay with the attorney, "Continue to the Flex Gig draft", the gig form with
// the same steps ticked, the draft Dela AI writes from those steps only, and suggested milestones with no prices. On a
// draft, on a Policy, at the plan's limit of open gigs and on an account without Flex Gigs it shows one line and no
// button. Real widgets, api and database; AI stand-in (tests/pw/server.ts).
// Needs tools/dbtest.sh, then tests/pw/server.ts.   node tests/pw/doc-delegate-test.js   (BASE picks the server)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
const RUN = Date.now() % 1000000;
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }

async function open(browser, uid, query) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    const rel = u.pathname.split("@")[1].split("/").slice(1).join("/");
    route.fulfill({ path: path.join(ROOT, rel), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${query || ""}`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2000));
}
const click = (page, name) => dela(page).getByRole("button", { name: name, exact: true }).first().click();
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
async function makeMember(bd, side, plan) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, 'Member ${bd}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}
// The document's seven steps: three roles, and one step the attorney decides
const STEPS = ["Open the matter in Clio and check the intake form.", "Draft the closing letter from the firm's template.", "Approve the closing letter.", "Send the closing letter to the client.",
  "Reconcile the trust ledger for the matter.", "Export the ledger report and save it to the matter.", "Archive the file."];
const WHO = ["Paralegal", "Paralegal", "Attorney", "Paralegal", "Bookkeeper", "Bookkeeper", "Paralegal"];
// The Delegate content as the page shows it
const tabState = (page) => inShadow(page, (r) => {
  const q = r.querySelector("#dp-panel #ew-delegate"), one = (s) => (q && q.querySelector(s) ? q.querySelector(s).innerText.trim() : null);
  if (!q) return null;
  return { blocked: one("#dg-blocked"), go: one("#dg-go"), goOff: !!(q.querySelector("#dg-go") || {}).disabled, goSay: one("#dg-go-say"), heads: [].map.call(q.querySelectorAll("h3"), (x) => x.textContent),
    choices: [].map.call(q.querySelectorAll(".gs-kind b"), (x) => x.textContent), mode: (q.querySelector("input[name=dg_mode]:checked") || {}).value || null,
    ways: [].map.call(q.querySelectorAll("#dg-ways button"), (b) => b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : "")),
    rows: [].map.call(q.querySelectorAll("#dg-steps .ho-check"), (x) => ({ no: Number(x.getAttribute("data-no")), ticked: x.querySelector("input").checked, off: x.querySelector("input").disabled, label: x.querySelector("label").textContent, who: x.querySelector(".dg-who").textContent })),
    links: [].map.call(q.querySelectorAll("#dg-steps .linkish"), (b) => b.textContent), roles: [].map.call(q.querySelectorAll(".dg-role"), (b) => b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : "")), rolesHelp: one("#dg-roles-help"),
    sum: one("#dg-sum-line"), stays: [].map.call(q.querySelectorAll("#dg-stays li"), (x) => x.textContent), buttons: [].map.call(q.querySelectorAll("button"), (b) => b.textContent), text: q.innerText,
    panelOrder: [].map.call(r.querySelector("#dp-panel").children, (x) => x.id || x.tagName), others: r.querySelector("#dg-others-h") ? r.querySelector("#dg-others-h").textContent : null, oldCard: r.querySelector("#dp-panel").innerText.includes("Post as a Flex Gig") };
});

(async () => {
  const browser = await chromium.launch();
  const KEYS = "'document_editor_v2', 'editor_workspace', 'handoff_kit', 'document_standard', 'ai_generation', 'playbook_library', 'flex_gigs', 'new_layout', 'team_assignments', 'talent_search', 'automate_delegate', 'library_areas'";
  const before = await sql("select key, state from feature_switches where key in (" + KEYS + ")");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'playbook_library', 'document_standard', 'document_editor_v2', 'editor_workspace', 'handoff_kit', 'flex_gigs', 'new_layout', 'team_assignments'); update feature_switches set state = 'off' where key in ('talent_search', 'automate_delegate'); select 1");
    await makeMember(4480, "attorney", "att_business");
    const MINE = "org_id = (select o.id from organizations o join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 4480)";

    // ---------- A draft SOP from a starter, then its steps are set to the seven of this test ----------
    let s = await open(browser, 4480), p = s.page;
    await click(p, "Library");
    await waitFor(p, "Document library");
    await click(p, "New document");
    // The firm profile is asked once (a second run on the same database goes straight to the choices)
    if (await waitFor(p, "Save and continue", 4000).then(() => true, () => false)) { await dela(p).getByLabel("Firm size").selectOption("2-5"); await click(p, "Save and continue"); }
    await waitFor(p, "Or start from a common process");
    await dela(p).locator("summary", { hasText: "CLS | " }).click();
    await dela(p).locator(".row", { hasText: "Close a matter" }).getByRole("button", { name: "Start" }).click();
    await waitFor(p, "About this process");
    await click(p, "Draft it with Dela AI");
    await dela(p).locator("#ew-bar").waitFor({ timeout: 30000 });
    const docId = (await sql("select id from playbooks where title = 'Close a matter' and " + MINE + " order by created_at desc limit 1"))[0].id;
    const steps = STEPS.map((t, i) => ({ id: "st" + (i + 1), text: t, role: WHO[i], raci: { [WHO[i]]: "R,A" }, attorney_decides: i === 2, not_judgment: false, system: "Clio", menu_path: "Clio > Matters", minutes: null, rule: null, stage: "", handoff: i === 1 ? "The draft letter goes to the attorney" : "", target_time: "", linked_sop: "", screenshot: "", images: [], basis: "said" }));
    const rules = [{ id: "t1", after: { kind: "step", text: "", step: "st5" }, amount: 30, unit: "days", do: "Send the ledger report to the attorney.", who: "Bookkeeper", hard: false, source: { name: "", link: "" } }];
    // Versions are append-only: the seven steps go in as the next version of the draft
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) select v.playbook_id, v.version + 1, v.body || jsonb_build_object('steps', $j$${JSON.stringify(steps)}$j$::jsonb, 'roles', '["Attorney","Paralegal","Bookkeeper"]'::jsonb,
      'role_kinds', '{"Attorney":"attorney","Paralegal":"staff","Bookkeeper":"staff"}'::jsonb, 'time_rules', $j$${JSON.stringify(rules)}$j$::jsonb, 'decisions', '[]'::jsonb, 'quality_check', '["The ledger shows a zero balance"]'::jsonb, 'done_when', '"The file is archived."'::jsonb), v.created_by
      from playbook_versions v join playbooks pb on pb.id = v.playbook_id and pb.current_version = v.version where pb.id = '${docId}';
      update playbooks set current_version = current_version + 1 where id = '${docId}'; select 1`);
    const openDoc = async (id, uid, query) => { await s.ctx.close(); s = await open(browser, uid || 4480, query); p = s.page; const u = new URL(p.url()); u.searchParams.set("tab", "library"); u.searchParams.set("pb", id); await p.goto(u.toString()); await dela(p).locator(".dp-page").waitFor({ timeout: 20000 }); await p.waitForTimeout(800); };
    const openPanel = async () => { await dela(p).locator("#dp-open-delegate").click(); await dela(p).locator("#dp-panel #ew-delegate").waitFor({ timeout: 8000 }); await p.waitForFunction(() => { const q = document.querySelector(".dela-host").shadowRoot.querySelector("#ew-delegate"); return q && !q.innerText.includes("Loading..."); }); await p.waitForTimeout(200); };
    const shot = async (name) => {
      await dela(p).locator("#dp-panel").scrollIntoViewIfNeeded();
      await p.screenshot({ path: path.join(SHOTS, name + "-light.png") });
      await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(SHOTS, name + "-dark.png") });
      await p.emulateMedia({ colorScheme: "light" }); await p.waitForTimeout(200);
    };
    await openDoc(docId);

    // ---------- A draft: one line, no button ----------
    await openPanel();
    let st = await tabState(p);
    const blocking = (await inShadow(p, (r) => r.querySelectorAll("#ew-askbody .qc-row.blocking").length));
    ok(blocking === 0, "the test's document has nothing that blocks approval");
    ok(st && st.blocked === "Approve this document first. Only an approved document can be handed off." && st.go === null && st.buttons.length === 0 && st.choices.length === 0, "on a draft the content is one line and no button: " + JSON.stringify(st && [st.blocked, st.buttons]));
    ok(!st.oldCard, "the old \"Post as a Flex Gig\" card is not in the panel");
    await shot("delegate-draft");

    // ---------- Approved: the whole document ----------
    await dela(p).locator("#dp-open-delegate").click();
    await dela(p).locator("#ew-tab-checklist").click();
    await dela(p).locator("#qc-approve").click();
    await p.waitForFunction(() => { const b = document.querySelector(".dela-host").shadowRoot.querySelector("#dp-state"); return b && /Approved/.test(b.textContent); }, null, { timeout: 15000 });
    ok((await sql("select status from playbooks where id = '" + docId + "'"))[0].status === "approved", "the document is approved");
    await openDoc(docId);
    await openPanel();
    st = await tabState(p);
    ok(st.blocked === null && st.heads[0] === "What do you want to hand off?" && st.choices.join("|") === "The whole document|Only part of it" && st.mode === "whole", "the content asks \"What do you want to hand off?\" with two choices, and starts on the whole document: " + st.choices.join("|"));
    ok(st.sum === "You are handing off 6 of 7 steps: 1, 2, 4, 5, 6 and 7." && st.stays.length === 1 && st.stays[0] === "3. Approve the closing letter. (Stays with the attorney)", "the whole document is every step a freelancer can do, and the attorney's step stays: " + st.sum + " / " + st.stays.join("|"));
    ok(st.go === "Continue to the Flex Gig draft" && !st.goOff && st.goSay === "Opens the gig draft with these steps filled in. Nothing is posted yet." && st.buttons.filter((b) => b.includes("Flex Gig")).length === 1, "one main button, with the line under it: " + st.goSay);
    ok(st.panelOrder[1] === "dg-card" && st.others === "Other ways to hand this off" && st.panelOrder.indexOf("dg-others-h") > 1 && st.panelOrder.indexOf("dg-others") > st.panelOrder.indexOf("dg-others-h") && !st.oldCard, "the other cards sit under \"Other ways to hand this off\", and the old card is gone: " + st.panelOrder.join("|"));
    ok(await inShadow(p, (r) => !!r.querySelector("#dg-others #tw-assign-open")), "\"Assign to your team\" is still there, under that heading");
    ok(!/\$|%/.test(st.text), "no price and no fee on the tab");
    await shot("delegate-whole");

    // ---------- Only part of it, by step ----------
    await dela(p).locator("#dg-part").check();
    st = await tabState(p);
    ok(st.mode === "part" && st.ways.join("|") === "By step*|By role" && st.links.join("|") === "Select all|Clear", "\"Only part of it\" opens the outline, by step first, with \"Select all\" and \"Clear\": " + st.ways.join("|"));
    ok(st.rows.length === 7 && st.rows.map((x) => x.no).join("") === "1234567" && st.rows[0].label === "1. Open the matter in Clio and check the intake form." && st.rows.map((x) => x.who).join("|") === "Paralegal|Paralegal|Stays with the attorney|Paralegal|Bookkeeper|Bookkeeper|Paralegal",
      "one line per step: a checkbox, the number, the first words and the role beside it: " + st.rows.map((x) => x.who).join("|"));
    ok(st.rows[2].off && !st.rows[2].ticked && st.rows.filter((x) => x.off).length === 1, "the step the attorney decides is shown, says \"Stays with the attorney\" and cannot be ticked");
    await dela(p).locator("#dg-step-3").click({ force: true }).catch(() => null);
    ok(!(await tabState(p)).rows[2].ticked, "a click on it does nothing");
    await dela(p).locator("#dg-none").click();
    st = await tabState(p);
    ok(st.rows.every((x) => !x.ticked) && st.sum === "No steps chosen yet. Tick at least one step." && st.goOff, "\"Clear\" unticks every step, and the button waits for a choice: " + st.sum);
    await dela(p).locator("#dg-step-2").check();
    await dela(p).locator("#dg-step-4").check();
    st = await tabState(p);
    ok(st.sum === "You are handing off 2 of 7 steps: 2 and 4." && !st.goOff && st.stays.length === 5 && st.stays[0].startsWith("1. Open the matter") && st.stays[1].includes("(Stays with the attorney)"), "ticking by hand: the summary and what stays with the firm follow: " + st.sum);
    await dela(p).locator("#dg-all").click();
    st = await tabState(p);
    ok(st.sum === "You are handing off 6 of 7 steps: 1, 2, 4, 5, 6 and 7." && !st.rows[2].ticked, "\"Select all\" ticks every step a freelancer can do, never the attorney's: " + st.sum);
    await dela(p).locator("#dg-none").click();
    await dela(p).locator("#dg-step-2").check();
    await shot("delegate-part-by-step");

    // ---------- Only part of it, by role ----------
    await dela(p).locator("#dg-by-role").click();
    st = await tabState(p);
    ok(st.ways.join("|") === "By step|By role*" && st.roles.join("|") === "Everything the Paralegal does (4 steps)|Everything the Bookkeeper does (2 steps)", "one button per role that does a step, with the real count, and none for the attorney's step: " + st.roles.join("|"));
    ok(st.rolesHelp.includes("Step 3 stays with the attorney."), "the role view says which step stays with the attorney: " + st.rolesHelp);
    await dela(p).locator(".dg-role", { hasText: "Bookkeeper" }).click();
    st = await tabState(p);
    ok(st.sum === "You are handing off 3 of 7 steps: 2, 5 and 6." && st.roles[1].endsWith("*") && !st.roles[0].endsWith("*"), "the role button ticks the steps that role does, beside the one ticked by hand: " + st.sum);
    await shot("delegate-part-by-role");
    await dela(p).locator(".dg-role", { hasText: "Paralegal" }).click();
    ok((await tabState(p)).sum === "You are handing off 6 of 7 steps: 1, 2, 4, 5, 6 and 7.", "a second role adds its steps");
    await dela(p).locator(".dg-role", { hasText: "Paralegal" }).click();
    ok((await tabState(p)).sum === "You are handing off 2 of 7 steps: 5 and 6.", "a click on a role that is all ticked takes its steps off again");
    await dela(p).locator("#dg-by-step").click();
    await dela(p).locator("#dg-step-2").check();
    st = await tabState(p);
    ok(st.rows.filter((x) => x.ticked).map((x) => x.no).join(",") === "2,5,6" && st.sum === "You are handing off 3 of 7 steps: 2, 5 and 6.", "the outline shows what the role button ticked: " + st.rows.filter((x) => x.ticked).map((x) => x.no).join(","));
    // The choice survives a redraw of the page (closing and opening the panel)
    await dela(p).locator("#dp-open-delegate").click();
    await openPanel();
    ok((await tabState(p)).sum === "You are handing off 3 of 7 steps: 2, 5 and 6.", "the choice is still there after the panel is closed and opened");

    // ---------- "Continue to the Flex Gig draft": the gig form with the same steps ticked ----------
    const gigsBefore = (await sql("select count(*)::int n from gigs where " + MINE))[0].n;
    await dela(p).locator("#dg-go").click();
    await waitFor(p, "Post a New Gig");
    await dela(p).locator("#gs-step-7").waitFor({ timeout: 8000 });
    let form = await inShadow(p, (r) => ({ doc: r.querySelector("#gs-doc").value, note: r.querySelector("#gs-from-doc").hidden ? null : r.querySelector("#gs-from-doc").textContent,
      ticked: [].filter.call(r.querySelectorAll("#gs-checks input"), (x) => x.checked).map((x) => x.id.replace("gs-step-", "")).join(","), off: [].filter.call(r.querySelectorAll("#gs-checks input"), (x) => x.disabled).map((x) => x.id.replace("gs-step-", "")).join(","),
      three: r.querySelector("#gs-step-3").parentNode.textContent }));
    ok(form.doc === docId && form.ticked === "2,5,6", "the gig form opens with the document chosen and the same steps ticked: " + form.ticked);
    ok(form.note && form.note.startsWith("From your document: steps 2, 5 and 6 of 7 are ticked below.") && form.note.includes("Nothing is posted yet."), "and says where the choice came from: " + form.note);
    ok(form.off === "3" && form.three.includes("Stays with the attorney."), "the attorney's step cannot be ticked on the form either");
    ok((await sql("select count(*)::int n from gigs where " + MINE))[0].n === gigsBefore, "nothing is created or posted by opening the form");
    await p.screenshot({ path: path.join(SHOTS, "delegate-gig-form-light.png"), fullPage: true });
    await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(SHOTS, "delegate-gig-form-dark.png"), fullPage: true });
    await p.emulateMedia({ colorScheme: "light" });

    // ---------- The draft: written from the chosen steps only, with suggested milestones and no prices ----------
    await dela(p).locator("#gs-bmin").fill("400");
    await click(p, "Draft with Dela AI");
    await dela(p).getByLabel("Gig title", { exact: true }).waitFor({ timeout: 20000 });
    const gig = (await sql("select id, status, title, public, milestones, budget_min_cents, (select dela_gig_step_nos(g.id)) nos from gigs g where " + MINE + " order by created_at desc limit 1"))[0];
    ok(gig.status === "draft" && JSON.stringify(gig.nos) === "[2,5,6]" && gig.budget_min_cents === 40000, "a draft gig was made for steps 2, 5 and 6, with the budget the attorney entered; nothing is posted");
    const desc = await inShadow(p, (r) => ({ title: r.querySelector('[aria-label="Gig title"]').value, task: r.querySelector('[aria-label="The task"]').value, steps: r.querySelector('[aria-label="Steps, one per line"]').value }));
    ok(desc.steps.split("\n").join("|") === [STEPS[1], STEPS[4], STEPS[5]].join("|"), "the description lists only the chosen steps: " + desc.steps.split("\n").join("|"));
    ok(desc.task.includes(STEPS[1]) && [0, 2, 3, 6].every((i) => !desc.task.includes(STEPS[i]) && !desc.steps.includes(STEPS[i])) && desc.title.startsWith("Part of: "), "Dela AI wrote it from those steps: no step the firm keeps is named");
    ok(JSON.stringify(gig.milestones.map((m) => m.title)) === JSON.stringify(["Step 2: Draft the closing letter from the firm's template.", "Steps 5 to 6: Reconcile the trust ledger for the matter."]) && gig.milestones.every((m) => m.share_pct === null && m.due === ""),
      "the milestones are one per group of chosen steps, titles only: " + JSON.stringify(gig.milestones));
    await click(p, "Continue to review");
    await dela(p).locator("#gig-ms-ideas").waitFor({ timeout: 8000 });
    const ms = await inShadow(p, (r) => ({ box: r.querySelector('[aria-label="Milestones, one per line"]').value, ideas: [].map.call(r.querySelectorAll("#gig-ms-ideas .gig-ms-idea"), (x) => x.innerText), all: r.querySelector("#gig-ms-ideas").innerText,
      bmax: r.querySelector('[aria-label="Budget to ($)"]').value, deadline: r.querySelector('[aria-label="Deadline"]').value }));
    ok(ms.box === "Step 2: Draft the closing letter from the firm's template.\nSteps 5 to 6: Reconcile the trust ledger for the matter." && ms.ideas.length === 2, "the milestones box holds the suggested titles, and the page shows where they came from");
    ok(ms.ideas[0].includes("What done looks like: Handed on: The draft letter goes to the attorney.") && ms.ideas[1].includes("Step 6 is finished: Export the ledger report and save it to the matter.") && ms.ideas[1].includes("Quality check: The ledger shows a zero balance."), "each says what done looks like, from the steps' own words and the quality check: " + ms.ideas[1].replace(/\n/g, " / "));
    ok(ms.ideas[1].includes("Due 30 days after step 5: Send the ledger report to the attorney.") && !/\d{4}-\d{2}-\d{2}/.test(ms.all), "a time rule that counts from a chosen step is said in words, with no date");
    ok(!/\$|%|\bUSD\b/.test(ms.all) && ms.all.includes("Titles only"), "the suggested milestones carry no prices");
    ok(ms.deadline === "", "the deadline is still the attorney's to enter");
    await dela(p).locator("#gig-ms-ideas").scrollIntoViewIfNeeded();
    await p.screenshot({ path: path.join(SHOTS, "delegate-gig-draft-light.png"), fullPage: true });
    await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(SHOTS, "delegate-gig-draft-dark.png"), fullPage: true });
    await p.emulateMedia({ colorScheme: "light" });
    ok((await sql("select count(*)::int n from gigs where status <> 'draft' and " + MINE))[0].n === 0, "nothing was posted by this flow");

    // ---------- A Policy: one line, no button ----------
    const pol = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, area_key)
      select o.id, 'Confidentiality policy', 'approved', 1, 1, 100, 'dg-pol-${RUN}', pe.id, 'policy', (select area_key from playbooks where id = '${docId}') from organizations o join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 4480 returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) select '${pol}', 1, '{"schema":2,"type":"policy","title":"Confidentiality policy","purpose":"Keep client matters private.","scope":"Everyone.","rules_must":["Lock your screen."],"rules_must_not":["Share a login."]}'::jsonb, created_by from playbooks where id = '${pol}'; select 1`);
    await openDoc(pol);
    await openPanel();
    st = await tabState(p);
    ok(st.blocked === "Only SOPs and Workflows can become a Flex Gig." && st.go === null && st.buttons.length === 0 && !st.oldCard, "on a Policy the content is one line and no button: " + st.blocked);
    await shot("delegate-policy");

    // ---------- The plan's limit of open gigs is reached: the real number, one line, no button ----------
    await makeMember(4481, "attorney", "att_free");
    const lim = (await sql("select dela_gigs_mine((select id from people where bd_member_id = 4481)) -> 'allowance' a"))[0].a;
    if (lim && !lim.unlimited && lim.limit > 0) {
      // The same document, in a second firm on the Free plan
      const doc2 = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, area_key)
        select o.id, 'Close a matter', 'approved', 1, 1, 100, 'dg-doc2-${RUN}', pe.id, 'sop', (select area_key from playbooks where id = '${docId}') from organizations o join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 4481 returning id, org_id`))[0];
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) select '${doc2.id}', 1, v.body, (select created_by from playbooks where id = '${doc2.id}') from playbook_versions v join playbooks pb on pb.id = v.playbook_id and pb.approved_version = v.version where pb.id = '${docId}'; select 1`);
      // The plan's open-gig allowance is all in use (the same reservation a posted gig makes)
      for (let n = 1; n <= lim.limit; n++) await sql(`select dela_quota_reserve((select id from people where bd_member_id = 4481), 'attorney', 'att.gigs_active', 1, 'dg-test:${RUN}:${n}', 'dg-test-${n}')`);
      const now = (await sql("select dela_gigs_mine((select id from people where bd_member_id = 4481)) -> 'allowance' a"))[0].a;
      ok(now.remaining === 0, "the plan's open gigs are all in use: " + now.remaining + " left of " + lim.limit);
      await openDoc(doc2.id, 4481);
      await openPanel();
      st = await tabState(p);
      ok(st.blocked && st.blocked.startsWith("Your plan allows " + lim.limit + " open gig" + (lim.limit === 1 ? " " : "s ") + "at a time") && st.blocked.includes("Close a gig on the Projects page or change your plan") && st.go === null && st.buttons.length === 0,
        "at the plan's limit of open gigs the content says so with the plan's own number (" + lim.limit + "), and has no button: " + st.blocked);
      await shot("delegate-limit");
    } else console.log("note: the Attorney Free plan has no limit of open gigs in this database, so the limit line was not checked");

    // ---------- An account without Flex Gigs: one line, no button ----------
    await sql("update feature_switches set state = 'off' where key = 'flex_gigs'; select 1");
    await openDoc(docId);
    await openPanel();
    st = await tabState(p);
    ok(st.blocked === "Flex Gigs are not open for your account yet. The Lawfecta Team turns them on." && st.go === null && st.buttons.length === 0 && !st.oldCard, "without Flex Gigs the content is one line and no button: " + st.blocked);
    await shot("delegate-gigs-off");
    await sql("update feature_switches set state = 'everyone' where key = 'flex_gigs'; select 1");

    // ---------- With the editor workspace off, the Delegate panel is as it was ----------
    await sql("update feature_switches set state = 'off' where key = 'editor_workspace'; select 1");
    await openDoc(docId);
    await dela(p).locator("#dp-open-delegate").click();
    await dela(p).locator("#dp-panel").waitFor();
    ok(await inShadow(p, (r) => !r.querySelector("#ew-delegate") && !r.querySelector("#dg-others-h") && r.querySelector("#dp-panel").innerText.includes("Post as a Flex Gig")), "with the editor workspace off the panel still has \"Post as a Flex Gig\" and none of the new content");
    await s.ctx.close();
    console.log("\nAll " + passed + " checks passed.");
  } finally {
    for (const b of before) await sql("update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; select 1");
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
