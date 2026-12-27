// Browser test of plan section P: the "Delegate" tab of a document, which leads to a Flex Gig draft (the fourth tab of
// "Ask Dela AI"; "Post a Flex Gig" in the header and "Delegate" on the stage line open it). What to hand off (the whole document or only part of it, by step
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

async function open(browser, uid, query, size) {
  const ctx = await browser.newContext({ viewport: size || { width: 1500, height: 950 } });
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
  const q = r.querySelector("#ew-askbody #ew-delegate"), one = (s) => (q && q.querySelector(s) ? q.querySelector(s).innerText.trim() : null);
  if (!q) return null;
  return { blocked: one("#dg-blocked"), go: one("#dg-go"), goOff: !!(q.querySelector("#dg-go") || {}).disabled, goSay: one("#dg-go-say"), heads: [].map.call(q.querySelectorAll("h3"), (x) => x.textContent),
    choices: [].map.call(q.querySelectorAll(".gs-kind b"), (x) => x.textContent), mode: (q.querySelector("input[name=dg_mode]:checked") || {}).value || null,
    ways: [].map.call(q.querySelectorAll("#dg-ways button"), (b) => b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : "")),
    rows: [].map.call(q.querySelectorAll("#dg-steps .ho-check"), (x) => ({ no: Number(x.getAttribute("data-no")), ticked: x.querySelector("input").checked, off: x.querySelector("input").disabled, label: x.querySelector("label").textContent, who: x.querySelector(".dg-who").textContent })),
    links: [].map.call(q.querySelectorAll("#dg-steps .linkish"), (b) => b.textContent), roles: [].map.call(q.querySelectorAll(".dg-role"), (b) => b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : "")), rolesHelp: one("#dg-roles-help"),
    sum: one("#dg-sum-line"), stays: [].map.call(q.querySelectorAll("#dg-stays li"), (x) => x.textContent), buttons: [].map.call(q.querySelectorAll("button"), (b) => b.textContent), text: q.innerText,
    tabs: [].map.call(r.querySelectorAll("#ew-ask .ew-tab"), (b) => b.firstChild.textContent + (b.getAttribute("aria-selected") === "true" ? "*" : "")), head: (r.querySelector("#ew-bar #dp-open-delegate") || {}).textContent || null, panel: !!r.querySelector("#dp-panel"),
    bodyOrder: [].map.call(r.querySelector("#ew-askbody").children, (x) => x.id || x.tagName), others: r.querySelector("#dg-others-h") ? r.querySelector("#dg-others-h").textContent : null, moreOpen: r.querySelector("#dg-more") ? r.querySelector("#dg-more").open : null,
    otherCards: r.querySelector("#dg-others") ? r.querySelector("#dg-others").children.length : 0, oldCard: r.querySelector("#ew-askbody").innerText.includes("Post as a Flex Gig") };
});

(async () => {
  const browser = await chromium.launch();
  let seeded = false, hadStart = false;
  const KEYS = "'profiles', 'guided_onboarding', 'document_editor_v2', 'editor_workspace', 'handoff_kit', 'document_standard', 'ai_generation', 'playbook_library', 'flex_gigs', 'new_layout', 'team_assignments', 'talent_search', 'automate_delegate', 'library_areas', 'help_center', 'agency_team', 'agency_hiring'";
  const before = await sql("select key, state from feature_switches where key in (" + KEYS + ")");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'playbook_library', 'document_standard', 'document_editor_v2', 'editor_workspace', 'handoff_kit', 'flex_gigs', 'new_layout', 'team_assignments', 'help_center'); update feature_switches set state = 'off' where key in ('talent_search', 'automate_delegate'); select 1");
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
    // "Post a Flex Gig" in the header opens the "Delegate" tab of Ask Dela AI
    const openPanel = async () => { await dela(p).locator("#dp-open-delegate").click(); await dela(p).locator("#ew-askbody #ew-delegate").waitFor({ timeout: 8000 }); await p.waitForFunction(() => { const q = document.querySelector(".dela-host").shadowRoot.querySelector("#ew-delegate"); return q && !q.innerText.includes("Loading..."); }); await p.waitForTimeout(200); };
    const shot = async (name) => {
      await dela(p).locator("#ew-ask").scrollIntoViewIfNeeded();
      await p.screenshot({ path: path.join(SHOTS, name + "-light.png") });
      await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(SHOTS, name + "-dark.png") });
      await p.emulateMedia({ colorScheme: "light" }); await p.waitForTimeout(200);
    };
    await openDoc(docId);

    // ---------- The fourth tab, and the header button that opens it ----------
    let st = await inShadow(p, (r) => ({ tabs: [].map.call(r.querySelectorAll("#ew-ask .ew-tab"), (b) => b.firstChild.textContent + (b.getAttribute("aria-selected") === "true" ? "*" : "")), label: r.querySelector("#ew-ask .ew-tabs").getAttribute("aria-label"),
      head: r.querySelector("#ew-bar #dp-open-delegate").textContent, others: [].filter.call(r.querySelectorAll("#ew-head button"), (b) => b.textContent === "Delegate").length }));
    ok(st.tabs.join("|") === "Chat*|AI review|Checklist|Delegate" && st.label === "Ask Dela AI: chat, review, checklist and delegate", "\"Delegate\" is the fourth tab of Ask Dela AI, after \"Checklist\": " + st.tabs.join("|"));
    ok(st.head === "Post a Flex Gig" && st.others === 0, "the header button reads \"Post a Flex Gig\", and no button there reads \"Delegate\"");
    const wide = await inShadow(p, (r) => { const bar = r.querySelector("#ew-ask .ew-tabs"); return bar.scrollWidth <= bar.clientWidth + 1; });
    ok(wide, "the four tabs fit the card without scrolling sideways");
    // The panel can be made narrower (the right arrow key on its handle): at its narrowest "Delegate" is still in full view
    for (let i = 0; i < 3; i++) await dela(p).locator("#ew-grip").press("ArrowRight");
    const thin = await inShadow(p, (r) => { const bar = r.querySelector("#ew-ask .ew-tabs"), b = bar.getBoundingClientRect(), t = r.querySelector("#ew-tab-delegate").getBoundingClientRect(), g = r.querySelector("#ew-grip");
      return { w: Number(g.getAttribute("aria-valuenow")), min: Number(g.getAttribute("aria-valuemin")), card: Math.round(r.querySelector("#ew-ask").getBoundingClientRect().width), inside: t.width > 0 && t.left >= b.left - 1 && t.right <= b.right + 1, still: bar.scrollWidth <= bar.clientWidth + 1 }; });
    ok(thin.w === thin.min && thin.card <= thin.min + 1 && thin.inside && thin.still, "with Ask Dela AI at its narrowest (" + thin.min + "px) the \"Delegate\" tab is still in full view, with nothing to scroll sideways: " + JSON.stringify(thin));
    await dela(p).locator("#ew-grip").press("ArrowLeft");

    // ---------- A draft with something that blocks approval: one line, and no "Approve" ----------
    // Two Accountable people on step 1 (a version is never changed in real use: the test database is told to allow it once)
    const raci = (v) => sql("set local session_replication_role = replica; update playbook_versions set body = jsonb_set(body, '{steps,0,raci}', '" + JSON.stringify(v) + "') where playbook_id = '" + docId + "' and version = (select current_version from playbooks where id = '" + docId + "'); select 1");
    await raci({ Paralegal: "R,A", Attorney: "A" });
    await openDoc(docId);
    await openPanel();
    st = await tabState(p);
    ok(st.blocked === "1 thing blocks approval. Fix it on the \"Checklist\" tab, then approve this document. Only an approved document can be handed off." && st.buttons.length === 0 && st.go === null && !(await dela(p).locator("#dg-approve").count()),
      "with a blocking checklist item the tab says what blocks approval and has no \"Approve\" button: " + JSON.stringify([st.blocked, st.buttons]));
    ok(await inShadow(p, (r) => { const b = r.querySelector("#ew-go-approve"); return !!b && b.disabled; }), "and the stage line's own \"Approve\" is off as well");
    await raci({ Paralegal: "R,A" });
    await openDoc(docId);

    // ---------- A draft: one line, and "Approve" for someone who may approve ----------
    await openPanel();
    st = await tabState(p);
    const blocking = (await inShadow(p, (r) => r.querySelectorAll("#ew-askbody .qc-row.blocking").length));
    ok(blocking === 0, "the test's document has nothing that blocks approval");
    ok(st.tabs.join("|") === "Chat|AI review|Checklist|Delegate*" && !st.panel, "\"Post a Flex Gig\" opens the \"Delegate\" tab, and the old Delegate panel does not open: " + st.tabs.join("|"));
    ok(st && st.blocked === "Approve this document first. Only an approved document can be handed off." && st.go === null && st.buttons.join("|") === "Approve" && st.choices.length === 0, "on a draft the tab is one line and the one button \"Approve\": " + JSON.stringify(st && [st.blocked, st.buttons]));
    ok(!st.oldCard, "the old \"Post as a Flex Gig\" card is not on the tab");
    await shot("delegate-draft");
    // A second click on the header button keeps the tab open, and another tab can be shown and left again
    await dela(p).locator("#dp-open-delegate").click();
    ok((await tabState(p)).tabs[3] === "Delegate*", "a second click on \"Post a Flex Gig\" keeps the tab open");
    // The left arrow key goes from "Delegate" to "Checklist", and the right arrow from there back to "Delegate"
    await dela(p).locator("#ew-tab-delegate").press("ArrowLeft");
    ok(await inShadow(p, (r) => r.querySelector("#ew-tab-checklist").getAttribute("aria-selected") === "true" && !r.querySelector("#ew-delegate")), "the arrow keys move between the four tabs");
    await dela(p).locator("#ew-tab-checklist").press("ArrowRight");
    await dela(p).locator("#ew-askbody #ew-delegate").waitFor();

    // ---------- "Post a Flex Gig" with unsaved typing, and from another view ("Versions") ----------
    await dela(p).locator("#ew-tab-chat").click();
    const TYPED = "The closed matters folder " + RUN;
    const savedIn = () => sql("select v.body->>'saved_in' t, pb.current_version n from playbooks pb join playbook_versions v on v.playbook_id = pb.id and v.version = pb.current_version where pb.id = '" + docId + "'").then((x) => x[0]);
    const vBefore = (await savedIn()).n;
    await dela(p).locator('.dp-t[aria-label="Saved in"]').click();
    await p.keyboard.press("Control+A");
    await p.keyboard.type(TYPED);
    await dela(p).locator("#dp-open-delegate").click();
    await dela(p).locator("#ew-askbody #ew-delegate").waitFor({ timeout: 8000 });
    ok((await tabState(p)).tabs[3] === "Delegate*" && await inShadow(p, (r, a) => r.querySelector('.dp-t[aria-label="Saved in"]').textContent === a, TYPED), "\"Post a Flex Gig\" with unsaved typing opens the \"Delegate\" tab, and what was typed is still on the page");
    // From "Versions" (in "More"): the change is saved on the way, and the button brings the document back with the tab open
    await dela(p).locator("#ew-tab-chat").click();
    await dela(p).locator("#ew-more").click();
    await dela(p).locator("#ew-more-menu .ew-menu-i", { hasText: "Versions" }).click();
    await dela(p).locator("#ew-back-row").waitFor({ timeout: 15000 });
    ok(await inShadow(p, (r) => !r.querySelector("#ew-delegate") && r.querySelector("#ew-back-row h2").textContent === "Versions"), "\"Versions\" is open, and the \"Delegate\" tab is not");
    await dela(p).locator("#dp-open-delegate").click();
    await dela(p).locator("#ew-askbody #ew-delegate").waitFor({ timeout: 8000 });
    st = await tabState(p);
    ok(st.tabs[3] === "Delegate*" && !st.panel && await inShadow(p, (r, a) => !r.querySelector("#ew-back-row") && r.querySelector('.dp-t[aria-label="Saved in"]').textContent === a, TYPED),
      "\"Post a Flex Gig\" from \"Versions\" goes back to the document with the \"Delegate\" tab open, and the change is on the page");
    const kept = await savedIn();
    ok(kept.t === TYPED && kept.n === vBefore + 1, "the change was saved once, as the next version: version " + kept.n + ", \"" + kept.t + "\"");
    await p.waitForFunction(() => { const q = document.querySelector(".dela-host").shadowRoot.querySelector("#ew-delegate"); return q && !q.innerText.includes("Loading..."); });

    // ---------- "Approve" on the tab approves, as the stage line's button does. A double click approves once ----------
    const approvals = () => sql("select (select count(*)::int from document_changes where playbook_id = '" + docId + "' and kind = 'approval') a, (select count(*)::int from playbook_versions where playbook_id = '" + docId + "') v").then((x) => x[0]);
    const was = await approvals();
    let sent = 0;
    p.on("request", (q) => { if (q.method() === "POST" && q.url().includes("/playbooks/status")) sent++; });
    await dela(p).locator("#dg-approve").dblclick();
    await p.waitForFunction(() => { const b = document.querySelector(".dela-host").shadowRoot.querySelector("#dp-state"); return b && /Approved/.test(b.textContent); }, null, { timeout: 15000 });
    ok((await sql("select status from playbooks where id = '" + docId + "'"))[0].status === "approved", "\"Approve\" on the tab approves the document");
    await p.waitForTimeout(1200);
    const now2 = await approvals();
    ok(sent === 1 || sent === 2, "a double click sends one request (the page stops the second) or two (the server stops it): " + sent + " requests");
    ok(was.a === 0 && now2.a === 1 && now2.v === was.v, "a double click on \"Approve\" leaves exactly one approval in the database, and no new version: " + JSON.stringify([was, now2]));
    await p.waitForFunction(() => { const q = document.querySelector(".dela-host").shadowRoot.querySelector("#ew-askbody #ew-delegate"); return q && q.querySelector("#dg-go"); }, null, { timeout: 15000 });
    ok(true, "and the tab then asks what to hand off, without another click");

    // ---------- The stage line's "Delegate" opens the same tab ----------
    await openDoc(docId);
    ok((await tabState(p)) === null, "a document opens on the \"Chat\" tab");
    await dela(p).locator("#ew-go-delegate").click();
    await dela(p).locator("#ew-askbody #ew-delegate").waitFor({ timeout: 8000 });
    st = await inShadow(p, (r) => ({ on: r.querySelector("#ew-tab-delegate").getAttribute("aria-selected"), panel: !!r.querySelector("#dp-panel"), go: r.querySelector("#ew-go-delegate").textContent }));
    ok(st.on === "true" && !st.panel && st.go === "Delegate", "\"Delegate\" on the stage line opens the \"Delegate\" tab, not a panel");
    // Stage 4's box has one button that opens it too
    await dela(p).locator("#ew-tab-chat").click();
    await dela(p).locator("#ew-stages li:last-child button").click();
    await dela(p).locator("#ew-stage-delegate").click();
    await dela(p).locator("#ew-askbody #ew-delegate").waitFor({ timeout: 8000 });
    ok(await inShadow(p, (r) => r.querySelector("#ew-tab-delegate").getAttribute("aria-selected") === "true" && !r.querySelector("#ew-stage-box")), "the box about the \"Delegate\" stage has \"Open the \"Delegate\" tab\", which opens it and closes the box");

    // ---------- "Other ways to hand this off" with every way on: three cards ----------
    await sql("update feature_switches set state = 'everyone' where key in ('talent_search', 'automate_delegate'); select 1");
    await openDoc(docId);
    await openPanel();
    ok((await tabState(p)).otherCards === 0, "with all three ways on, the section is still closed at first and holds no card");
    await dela(p).locator("#dg-others-h").click();
    await dela(p).locator("#dg-others #automate-card h2").waitFor({ timeout: 10000 });
    await dela(p).locator("#dg-others #fits-card").getByText("Nobody is hired here.").waitFor({ timeout: 10000 });
    await dela(p).locator("#dg-others #tw-assign-open").waitFor({ timeout: 5000 });
    const ways = await inShadow(p, (r) => { const q = r.querySelector("#dg-others"); return { n: q.children.length, ids: [].map.call(q.children, (x) => x.id), heads: [].map.call(q.querySelectorAll("h2"), (x) => x.textContent.trim()), team: q.querySelector("#tw-assign-host").innerText.replace(/\s+/g, " ").trim(),
      shown: [].every.call(q.children, (x) => x.getClientRects().length > 0 && x.innerText.trim().length > 0) }; });
    ok(ways.n === 3 && ways.ids.join("|") === "automate-card|tw-assign-host|fits-card" && ways.shown, "with \"talent_search\" and \"automate_delegate\" on, \"Other ways to hand this off\" opens three cards: " + ways.ids.join("|"));
    ok(ways.heads.some((x) => x.includes("Automate or delegate")) && ways.heads.includes("Freelancers who fit this work") && ways.team.includes("Work for your own team.") && ways.team.includes("Assign to your team"), "automate, your own team and the freelancers who fit: " + ways.heads.join(" | "));
    await shot("delegate-other-ways-all");
    await sql("update feature_switches set state = 'off' where key in ('talent_search', 'automate_delegate'); select 1");

    // ---------- Approved: the whole document ----------
    await openDoc(docId);
    await openPanel();
    st = await tabState(p);
    ok(st.blocked === null && st.heads[0] === "What do you want to hand off?" && st.choices.join("|") === "The whole document|Only part of it" && st.mode === "whole", "the content asks \"What do you want to hand off?\" with two choices, and starts on the whole document: " + st.choices.join("|"));
    ok(st.sum === "You are handing off 6 of 7 steps: 1, 2, 4, 5, 6 and 7." && st.stays.length === 1 && st.stays[0] === "3. Approve the closing letter. (Stays with the attorney)", "the whole document is every step a freelancer can do, and the attorney's step stays: " + st.sum + " / " + st.stays.join("|"));
    ok(st.go === "Continue to the Flex Gig draft" && !st.goOff && st.goSay === "Opens the gig draft with these steps filled in. Nothing is posted yet." && st.buttons.filter((b) => b.includes("Flex Gig")).length === 1, "one main button, with the line under it: " + st.goSay);
    ok(st.bodyOrder.join("|") === "ew-delegate|dg-more" && st.others === "Other ways to hand this off" && st.moreOpen === false && st.otherCards === 0 && !st.oldCard, "under it, \"Other ways to hand this off\" is closed, and the old card is gone: " + st.bodyOrder.join("|"));
    ok(await inShadow(p, (r) => { const b = r.querySelector("#tw-assign-open"); return !b || b.getClientRects().length === 0; }), "while it is closed, \"Assign to your team\" is not shown");
    await dela(p).locator("#dg-others-h").click();
    await dela(p).locator("#dg-others #tw-assign-open").waitFor({ timeout: 5000 });
    ok((await tabState(p)).moreOpen === true && await inShadow(p, (r) => r.querySelector("#dg-others #tw-assign-open").getClientRects().length > 0), "a click opens it: \"Assign to your team\" is there");
    await shot("delegate-other-ways");
    await dela(p).locator("#dg-others-h").click();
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
    // The choice survives another tab and a redraw of the page
    await dela(p).locator("#ew-tab-chat").click();
    ok((await tabState(p)) === null, "another tab takes the content away");
    await openPanel();
    ok((await tabState(p)).sum === "You are handing off 3 of 7 steps: 2, 5 and 6.", "the choice is still there after another tab was shown and \"Post a Flex Gig\" was clicked again");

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
    const lk = await inShadow(p, (r) => { const a = r.querySelector("#ew-delegate #dg-type-help"); return a ? { text: a.textContent, href: a.getAttribute("href"), target: a.target } : null; });
    ok(lk && lk.text === "Which type should I use?" && lk.href.endsWith("?tab=help&article=which-document-type") && lk.target === "_blank", "with the link \"Which type should I use?\" to the help article, in a new tab: " + JSON.stringify(lk));
    await shot("delegate-policy");
    // With the Help Center off there is no link to an article nobody can open
    await sql("update feature_switches set state = 'off' where key = 'help_center'; select 1");
    await openDoc(pol);
    await openPanel();
    st = await tabState(p);
    ok(st.blocked === "Only SOPs and Workflows can become a Flex Gig." && !(await dela(p).locator("#dg-type-help").count()) && !st.text.includes("Which type should I use?") && await inShadow(p, (r) => !r.querySelector("#ew-delegate a")),
      "with the Help Center off, the Policy line has no \"Which type should I use?\" link");
    await sql("update feature_switches set state = 'everyone' where key = 'help_center'; select 1");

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

    // ---------- Tablet width: the older "Find someone to do this" entry opens the tab ----------
    // The last screen of the guided start, with this document as the first one (prepared here: the path itself has its own test)
    hadStart = (await sql("select count(*)::int n from start_progress where side = 'attorney' and person_id = (select id from people where bd_member_id = 4480)"))[0].n > 0;
    await sql(`update feature_switches set state = 'everyone' where key in ('profiles', 'guided_onboarding');
      insert into start_progress (person_id, side, step, max_step, doc_id) select id, 'attorney', 5, 5, '${docId}' from people where bd_member_id = 4480
      on conflict (person_id, side) do update set step = 5, max_step = 5, doc_id = excluded.doc_id, done_at = null, dismissed_at = null; select 1`);
    seeded = true;
    await s.ctx.close(); s = await open(browser, 4480, "&tab=start", { width: 820, height: 1000 }); p = s.page;
    await dela(p).locator("#st-find").waitFor({ timeout: 15000 });
    ok((await dela(p).locator("#st-find").innerText()) === "Find someone to do this", "the guided start ends with \"Find someone to do this\"");
    await dela(p).locator("#st-find").click();
    await dela(p).locator("#ew-askbody #ew-delegate").waitFor({ timeout: 20000 });
    await p.waitForFunction(() => { const q = document.querySelector(".dela-host").shadowRoot.querySelector("#ew-delegate"); return q && !q.innerText.includes("Loading..."); });
    st = await tabState(p);
    const tb = await inShadow(p, (r) => { const g = r.querySelector("#ew-grid"), a = r.querySelector("#ew-ask").getBoundingClientRect(), go = r.querySelector("#dg-go").getBoundingClientRect();
      return { narrow: g.classList.contains("narrow"), phone: g.classList.contains("phone"), seen: a.width > 0 && go.width > 0 && go.left >= 0 && go.right <= window.innerWidth + 1, doc: !!r.querySelector(".dp-page") }; });
    ok(tb.narrow && !tb.phone && tb.doc, "at 820px the document page is in its tablet layout");
    ok(st.tabs.join("|") === "Chat|AI review|Checklist|Delegate*" && !st.panel && st.go === "Continue to the Flex Gig draft" && tb.seen, "\"Find someone to do this\" opens the document with the \"Delegate\" tab in view, and no Delegate panel: " + st.tabs.join("|") + " " + JSON.stringify(tb));
    await p.screenshot({ path: path.join(SHOTS, "delegate-tablet-find-light.png") });
    for (const b of before) if (b.key === "profiles" || b.key === "guided_onboarding") await sql("update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; select 1");

    // ---------- The freelancer side has no "Delegate" tab ----------
    // An agency that hires has a Library of its own; it is on the freelancer side
    await sql("update feature_switches set state = 'everyone' where key in ('agency_team', 'agency_hiring'); select 1");
    await makeMember(4493, "freelancer", "fl_business");
    await s.ctx.close(); s = await open(browser, 4493, "&tab=agency"); p = s.page;
    await waitFor(p, "Business details", 15000);
    const agDoc = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type)
      select o.id, 'Agency intake', 'approved', 1, 1, 100, 'dg-ag-${RUN}', o.owner_person_id, 'sop' from organizations o where o.kind = 'agency' and o.owner_person_id = (select id from people where bd_member_id = 4493) returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) select '${agDoc}', 1, v.body, (select created_by from playbooks where id = '${agDoc}') from playbook_versions v join playbooks pb on pb.id = v.playbook_id and pb.approved_version = v.version where pb.id = '${docId}'; select 1`);
    await openDoc(agDoc, 4493);
    st = await inShadow(p, (r) => ({ ew: !!r.querySelector("#ew-ask"), tabs: [].map.call(r.querySelectorAll("#ew-ask .ew-tab"), (b) => b.firstChild.textContent), tab: !!r.querySelector("#ew-tab-delegate"), label: r.querySelector("#ew-ask .ew-tabs").getAttribute("aria-label"),
      gig: [].filter.call(r.querySelectorAll("#ew-head button"), (b) => b.textContent === "Post a Flex Gig").length }));
    ok(st.ew && st.tabs.join("|") === "Chat|AI review|Checklist" && !st.tab && st.label === "Ask Dela AI: chat, review and checklist", "a member on the freelancer side (an agency that hires) has three tabs and no \"Delegate\" tab: " + st.tabs.join("|"));
    ok(st.gig === 0, "and no \"Post a Flex Gig\" in the header");
    // "Delegate" on the stage line opens the Delegate panel for them, as before
    await dela(p).locator("#ew-go-delegate").click();
    await dela(p).locator("#dp-panel").waitFor({ timeout: 8000 });
    st = await inShadow(p, (r) => ({ label: r.querySelector("#dp-panel").getAttribute("aria-label"), head: r.querySelector("#dp-panel h2").textContent, shown: r.querySelector("#dp-panel").getClientRects().length > 0, tab: !!r.querySelector("#ew-delegate") || !!r.querySelector("#ew-tab-delegate") }));
    ok(st.label === "Delegate this document" && st.head === "Delegate" && st.shown, "\"Delegate\" on the stage line opens the Delegate panel for an agency: " + JSON.stringify(st));
    ok(!st.tab, "and nothing there opens the tab's content for them");

    // ---------- With the editor workspace off, the Delegate panel is as it was ----------
    await sql("update feature_switches set state = 'off' where key = 'editor_workspace'; select 1");
    await openDoc(docId);
    await dela(p).locator("#dp-open-delegate").click();
    await dela(p).locator("#dp-panel").waitFor();
    ok(await inShadow(p, (r) => !r.querySelector("#ew-delegate") && !r.querySelector("#dg-others-h") && r.querySelector("#dp-panel").innerText.includes("Post as a Flex Gig") && r.querySelector("#dp-open-delegate").textContent === "Delegate" && !!r.querySelector("#dp-panel #tw-assign-open")),
      "with the editor workspace off the button reads \"Delegate\" and its panel still has \"Post as a Flex Gig\" and \"Assign to your team\", and none of the new content");
    await s.ctx.close();
    console.log("\nAll " + passed + " checks passed.");
  } finally {
    for (const b of before) await sql("update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; select 1");
    // The guided start prepared for the tablet check is taken away again (a row that was there before is left finished)
    if (seeded) await sql((hadStart ? "update start_progress set done_at = now()" : "delete from start_progress") + " where side = 'attorney' and person_id = (select id from people where bd_member_id = 4480); select 1").catch(() => {});
    // The agency made for this test must not stay an agency: the agency test that runs later expects exactly one
    await sql("update organizations set kind = 'firm' where kind = 'agency' and owner_person_id = (select id from people where bd_member_id = 4493); select 1").catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
