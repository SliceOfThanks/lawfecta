// Browser test of step 134 release 2: SOP and Policy only (switch sop_two_types).
// An SOP shows "Never without the Attorney" under "Decision points and escalation" and has the boxes "Scripts and
// templates" and "Examples" under "Details"; an older Playbook-type document and a Workflow say they are an older type
// and offer "Change to an SOP", which moves every part in code; the type list offers "SOP" and "Policy"; the chat's
// card says what Dela AI will write, the member can switch, and the button is named for it ("Generate SOP now",
// "Generate policy now"). With the switch off the page is the one from before.
// Real widgets, api and database. Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/sop-two-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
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
const ATT = 5770;
const WIDE = { viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 };

async function open(browser, uid, query, wait) {
  const ctx = await browser.newContext(WIDE);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${query || ""}`);
  await page.locator(".dela-host").locator(wait || ".dp-page, .doc-grid").first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(700);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
async function until(fn, ms) { const end = Date.now() + (ms || 10000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 250)); } return false; }
const seen = (page) => inShadow(page, (r) => {
  const q = (s) => [].slice.call(r.querySelectorAll(s)), vis = (e) => !!e && e.getClientRects().length > 0, txt = (s) => ((r.querySelector(s) || {}).textContent || "").trim();
  const dec = q(".dp-page .dp-sec").filter((x) => (x.querySelector(".dp-h") || {}).textContent === "Decision points and escalation")[0];
  return { heads: q(".dp-page .dp-sec .dp-h").map((x) => x.textContent.trim()), never: dec && dec.querySelector("#st-never-h") ? dec.querySelector("#st-never-h").textContent : "",
    neverItems: dec ? q(".dp-page .dp-sec ul[aria-label='Never without the Attorney'] li").map((x) => (x.textContent || "").trim()).filter(Boolean) : [], neverNote: txt("#st-never-n"),
    boxes: q(".so-box").filter(vis).map((b) => b.querySelector(".so-name").textContent + " · " + b.querySelector(".so-sum").textContent),
    outBoxes: q("#ew-outline .so-out").map((b) => b.textContent.trim() + (b.classList.contains("filled") ? " •" : "")),
    shares: q(".so-share input").map((c) => c.id + "=" + c.checked), exportTicks: q(".so-ex-row").map((x) => x.textContent.trim()),
    older: txt("#st-older"), toSop: vis(r.querySelector("#st-to-sop")), types: q("select[aria-label='Change the type'] option").map((o) => o.textContent), typeLine: txt("#ew-type") };
});

const STEP = (text, role, stage) => ({ text, role: role || "Paralegal", stage: stage || "", raci: { [role || "Paralegal"]: "R" } });
const SOP = (title, more) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Handle a fee question the same way every time.", scope: "Every invoice question.", trigger: "A client questions an invoice.", before_you_start: ["Access to Clio"],
  steps: [STEP("Call the client within one business day."), STEP("Walk through the invoice."), STEP("Record the outcome in Clio.")],
  decisions: [{ if: "the client asks for a discount", then: "Tell the Attorney.", attorney_decides: true, escalate_to: "Attorney" }], done_when: "The outcome is recorded in Clio.", ...(more || {}) });
const JUDGMENT = { schema: 2, type: "playbook", title: "Handling a fee dispute", lifecycle: "BIL", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  situations: ["A client refuses to pay"], principles: ["Keep the client."], preferred: "Call the client within one business day.\nOffer to walk through the invoice.", fallbacks: ["Offer a payment plan of up to three months"],
  hard_limits: ["Write off more than $500"], escalation: [{ issue: "The client mentions a bar complaint", decider_role: "Attorney", how_fast: "the same day" }], scripts: ["Thank you for raising this."], examples: ["A client disputed two hours of research and paid after a call."] };
const FLOW = { schema: 2, type: "workflow", title: "Client intake", lifecycle: "INT", owner_role: "Attorney", process_owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  start_point: "A new inquiry arrives.", end_point: "The engagement letter is signed.", steps: [STEP("Log the inquiry.", "Paralegal", "Inquiry"), STEP("Run the conflict check.", "Paralegal", "Conflicts"), STEP("Decide whether to take the matter.", "Attorney", "Decision")] };

(async () => {
  const browser = await chromium.launch();
  const keys = "('playbook_library', 'ai_generation', 'document_standard', 'document_editor_v2', 'editor_workspace', 'document_images', 'swimlane_editor', 'client_details_allowed', 'sop_one_document', 'sop_two_types', 'dela_conversation', 'new_layout', 'dela_workspace_v2', 'ai_helpers', 'file_uploads', 'ask_dela_workspace')";
  const was = await sql("select key, state from feature_switches where key in " + keys);
  let s;
  try {
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Tess Two', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const me = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${me.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    const run = Date.now();
    let made = 0;
    const make = async (body) => {
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle)
        values ('${me.org}', '${body.title}', 'draft', 1, 80, 'sop2-${run}-${++made}', '${me.att}', '${body.type}', 'INT') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, '${JSON.stringify(body).replace(/'/g, "''")}', '${me.att}'); select 1`);
      return id;
    };
    const A = await make(SOP("Answering a fee question")), J = await make(JUDGMENT), W = await make(FLOW), N = await make(SOP("Sending an invoice", { hard_limits: ["Change an hourly rate"] }));
    const url = (id) => "&tab=library&pb=" + id;
    const kept = async (id) => ((await sql(`select body from playbook_working where playbook_id = '${id}' and person_id = '${me.att}'`))[0] || {}).body || null;
    const keptWhen = async (id, fn) => { let b = null; const okay = await until(async () => { b = await kept(id); return !!(b && fn(b)); }, 12000); return okay ? b : null; };
    const type = async (id) => (await sql(`select doc_type t, current_version v from playbooks where id = '${id}'`))[0];

    // ---------- An SOP: "Never without the Attorney" on the page, two more boxes under "Details" ----------
    s = await open(browser, ATT, url(A));
    let p = s.page, st = await seen(p);
    ok(st.never === "Never without the Attorney" && /always sees it/.test(st.neverNote), "an editor sees \"Never without the Attorney\" under the decision points, with what it means: " + st.neverNote);
    ok(st.outBoxes.join("|").includes("Scope •|Scripts and templates|Examples|Related documents"), "the Outline lists \"Scripts and templates\" and \"Examples\" after \"Scope\": " + st.outBoxes.join("|"));
    await dela(p).locator("ul[aria-label='Never without the Attorney']").locator("xpath=following-sibling::*[1] | ..").locator("button, input, [contenteditable]").first().waitFor({ timeout: 5000 }).catch(() => null);
    await dela(p).locator(".ew-tab", { hasText: "Details" }).click();
    await p.waitForTimeout(400);
    st = await seen(p);
    ok(st.boxes.includes("Scripts and templates · not added") && st.boxes.includes("Examples · not added"), "\"Details\" has the two boxes, empty: " + st.boxes.join(" | "));
    ok(st.exportTicks.includes("Scripts and templates") && st.exportTicks.includes("Examples"), "\"What an export includes\" has a tick for each");
    await dela(p).locator("#so-box-scripts summary").click();
    ok((await seen(p)).shares.includes("so-share-scripts=true"), "\"Scripts and templates\" is shared with the freelancer unless the attorney unticks it");
    await dela(p).locator("#so-share-scripts").uncheck();
    const k1 = await keptWhen(A, (b) => b.box_share && b.box_share.scripts === false);
    ok(k1 && k1.box_share.examples === true && k1.box_share.kpis === false, "the tick is saved in the document: " + JSON.stringify(k1 && k1.box_share));
    await p.screenshot({ path: path.join(SHOTS, "sop-two-details.png") });
    await s.ctx.close(); s = null;

    // An SOP that already has an entry shows it
    // The "Type" list is under the "More options" button, "Details"
    const details = async () => { await dela(p).locator("#ew-more").click(); await dela(p).locator(".ew-menu-i", { hasText: /^Details$/ }).click(); await dela(p).locator("select[aria-label='Change the type']").waitFor({ timeout: 8000 }).catch(() => null); return await seen(p); };
    s = await open(browser, ATT, url(N)); p = s.page; st = await seen(p);
    ok(st.neverItems.join("|").includes("Change an hourly rate"), "an SOP with an entry shows it on the page: " + st.neverItems.join("|"));
    st = await details();
    ok(JSON.stringify(st.types) === JSON.stringify(["SOP", "Policy"]), "the type list offers \"SOP\" and \"Policy\" only: " + st.types.join(", "));
    await s.ctx.close(); s = null;

    // ---------- An older Playbook-type document: "Change to an SOP" ----------
    s = await open(browser, ATT, url(J)); p = s.page; st = await seen(p);
    ok(/This is a Playbook, an older document type\. It still works as it is\. New documents are SOPs or Policies\./.test(st.older) && st.toSop, "an older Playbook-type document says so and offers \"Change to an SOP\": " + st.older.slice(0, 140));
    ok(/"Hard limits" becomes "Never without the Attorney"/.test(st.older) && /no Dela AI actions are used/.test(st.older), "it says where each part goes and that no Dela AI actions are used");
    ok(/"Never without the Attorney" is always shown to a freelancer you hire\. "Scripts and templates" and "Examples" start not shared/.test(st.older), "it says who sees the parts afterwards");
    st = await details();
    ok(JSON.stringify(st.types) === JSON.stringify(["SOP", "Playbook", "Policy"]), "its type list keeps its own type and adds no other older type: " + st.types.join(", "));
    await p.screenshot({ path: path.join(SHOTS, "sop-two-older.png") });
    await dela(p).locator("#st-to-sop").click();
    ok(await until(async () => (await type(J)).t === "sop", 15000), "one click makes it an SOP");
    ok((await type(J)).v === 2 && (await sql(`select body->>'type' t from playbook_versions where playbook_id = '${J}' and version = 1`))[0].t === "playbook", "as a new version, with the version before kept");
    await p.locator(".dela-host").locator(".dp-page").first().waitFor({ timeout: 15000 });
    ok(await until(async () => { const x = await seen(p); return x.heads.includes("Purpose") && x.neverItems.join("|").includes("Write off more than $500") && !x.older; }, 15000), "the page is now the SOP page, with the hard limit under \"Never without the Attorney\" and no notice");
    // Stacey's check of 2026-12-18: after the change the header said "All changes saved" while the "Review" tab said
    // "You have unsaved changes." Nothing is unsaved after "Change to an SOP".
    // "Save" tells the truth about it: with nothing unsaved it makes no new version
    await p.waitForTimeout(1500);
    await dela(p).locator("#ew-tab-review").click().catch(() => null);
    await p.waitForTimeout(800);
    const hostText = await p.evaluate(() => { const r = document.querySelector(".dela-host"); return ((r && r.shadowRoot ? r.shadowRoot : r) || document.body).textContent || ""; });
    ok(hostText.indexOf("You have unsaved changes.") < 0, "after \"Change to an SOP\" the \"Review\" tab does not say \"You have unsaved changes.\"");
    await dela(p).locator("#dp-save").click();
    await p.waitForTimeout(2500);
    ok((await type(J)).v === 2, "after \"Change to an SOP\" the page holds nothing unsaved: \"Save\" makes no new version (version " + (await type(J)).v + ")");
    await s.ctx.close(); s = null;

    // ---------- A Workflow: the same button ----------
    s = await open(browser, ATT, url(W)); p = s.page; st = await seen(p);
    ok(/This is a Workflow, an older document type/.test(st.older) && /"Starts when" becomes "Trigger"/.test(st.older), "a Workflow says so and says where its parts go: " + st.older.slice(0, 120));
    await dela(p).locator("#st-to-sop").click();
    const toastSeen = p.locator(".dela-host").first().evaluate((el) => new Promise((res) => { const r = el.shadowRoot || el; const t0 = Date.now(); const tick = () => { const m = /Now an? [A-Za-z]+/.exec(r.textContent || ""); if (m) res(m[0]); else if (Date.now() - t0 > 15000) res(""); else setTimeout(tick, 100); }; tick(); }));
    ok(await until(async () => (await type(W)).t === "sop", 15000), "one click makes the Workflow an SOP");
    ok((await toastSeen) === "Now an SOP", "the message reads \"Now an SOP\": " + (await toastSeen));
    const wb = (await sql(`select body from playbook_versions where playbook_id = '${W}' and version = 2`))[0].body;
    ok(wb.trigger === "A new inquiry arrives." && wb.done_when === "The engagement letter is signed." && wb.steps.map((x) => x.stage).join("|") === "Inquiry|Conflicts|Decision", "\"Starts when\", \"Finished when\" and the stages moved: " + wb.trigger + " / " + wb.done_when);
    await s.ctx.close(); s = null;

    // ---------- The chat: what Dela AI will write, the switch, and the button's name ----------
    s = await open(browser, ATT, "", ".dela"); p = s.page;
    await p.waitForTimeout(800);
    await dela(p).getByRole("button", { name: "Ask Dela AI", exact: true }).first().click();
    await dela(p).locator("#dw-msg").waitFor({ timeout: 15000 });
    await dela(p).locator("#dw-msg").fill("Please write down how we close a matter.");
    await dela(p).getByRole("button", { name: "Send" }).first().click();
    await dela(p).locator("#dw-build").waitFor({ timeout: 20000 });
    let card = await dela(p).locator("#dw-build").innerText();
    ok(/Dela AI will write this as an SOP \(work that is done, in steps or with decisions\)\./.test(card) && card.includes("Write a policy instead"), "the card says Dela AI will write an SOP and offers a Policy: " + card.replace(/\s+/g, " ").slice(-260));
    ok((await dela(p).locator("#dw-build-go").innerText()).trim() === "Generate SOP now" && (await dela(p).locator("#aw-gen").innerText()).trim() === "Generate SOP now", "both buttons read \"Generate SOP now\"");
    await dela(p).locator("#dw-build-type-b").click();
    ok(await until(async () => (await dela(p).locator("#dw-build-go").count()) === 1 && (await dela(p).locator("#dw-build-go").innerText()).trim() === "Generate policy now", 5000), "after \"Write a policy instead\" the button reads \"Generate policy now\", and the page is drawn once");
    ok((await dela(p).locator("#dw-build-type").innerText()).includes("a Policy (a rule with no steps)") && (await dela(p).locator("#dw-build-type-b").innerText()).trim() === "Write an SOP instead", "and the card says a Policy, with the way back");
    await p.screenshot({ path: path.join(SHOTS, "sop-two-chat.png") });
    // AI review of 2026-12-18 (issue 124): the button's name is not enough. What it sends is what is written.
    const sentReq = p.waitForRequest((q) => q.url().includes("/documents/draft") && q.method() === "POST", { timeout: 20000 }).catch(() => null);
    await dela(p).locator("#dw-build-go").click();
    const sent = await sentReq, sentBody = sent ? JSON.parse(sent.postData() || "{}") : {};
    ok(sentBody.type === "policy" && sentBody.type_agreed === true, "\"Generate policy now\" asks the server for a policy the member agreed to: " + JSON.stringify({ type: sentBody.type, type_agreed: sentBody.type_agreed }));
    await s.ctx.close(); s = null;

    // ---------- Switch off: the page from before ----------
    await sql("update feature_switches set state = 'off' where key = 'sop_two_types'; select 1");
    s = await open(browser, ATT, url(A)); p = s.page; st = await seen(p);
    ok(!st.never && !st.outBoxes.join("|").includes("Scripts and templates"), "switch off: an SOP with no entry has no \"Never without the Attorney\" and no new boxes: " + st.outBoxes.join("|"));
    await s.ctx.close();
    s = await open(browser, ATT, url(N)); p = s.page; st = await seen(p);
    ok(st.neverItems.join("|").includes("Change an hourly rate"), "switch off: an entry that exists still shows on the page");
    await s.ctx.close(); s = null;
  } finally {
    if (s) await s.ctx.close().catch(() => null);
    for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    await browser.close();
  }
  console.log(passed + " checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
