// Browser test of step 119i, three leftovers of the document page plan (attorney side, switch editor_workspace):
//   1. "Fill this in with Dela AI" under each line that still holds a placeholder in square brackets. With the guiding
//      chat off it opens the chat with the request in the box, not sent; with it on, the chat opens on that part.
//   2. "✦ Suggest related documents" in "Related documents and links": the firm's own documents this one mentions,
//      each with its reason and "Add". Nothing is added without a click. Another firm's document is never suggested.
//   3. "Uses" in a step's "Details": the Library document picker; the step then says "Uses: <title>".
// A reader sees "Uses" and none of the buttons. Light and dark, wide, 600 px and a phone (iPhone 13).
// Real widgets, api and database (tests/pw/server.ts). Every switch goes back to what it was at the end.
// Needs tools/dbtest.sh, then tests/pw/server.ts.   node tests/pw/doc-leftovers-test.js   (BASE picks the server;
// SHOTS, when set, is a folder that gets the pictures)
const { chromium, devices } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }

const PHONE = devices["iPhone 13"];
async function open(browser, uid, query, o) {
  o = o || {};
  const ctx = await browser.newContext(o.phone ? { ...PHONE, colorScheme: o.dark ? "dark" : "light" } : { viewport: o.size || { width: 1500, height: 950 }, colorScheme: o.dark ? "dark" : "light" });
  await ctx.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await ctx.route("https://fonts.googleapis.com/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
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
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2500));
}
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const until = async (fn, ms) => { const end = Date.now() + (ms || 20000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
const stepSel = (i) => '.dp-step[data-i="' + i + '"]';
const topOf = (page, sel) => inShadow(page, (r, s) => { const e = r.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top * 10) / 10 : null; }, sel);
const center = (page, sel) => inShadow(page, (r, s) => { r.querySelector(s).scrollIntoView({ block: "center" }); return window.scrollY; }, sel);
const near = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 2;
const markPage = (page) => inShadow(page, (r) => { r.querySelector(".dp-page").setAttribute("data-same", "1"); });
const samePage = (page) => inShadow(page, (r) => { const e = r.querySelector(".dp-page"); return !!e && e.getAttribute("data-same") === "1"; });
const TA = '#ew-ask textarea[aria-label="Message about this document"]';
// Every "Fill this in with Dela AI" on the page: where it sits and what it is about
// A step nobody confirmed keeps what is still open behind its "Not confirmed yet" line: this opens every such line
const openLines = (page) => inShadow(page, (r) => { for (let b; (b = r.querySelector('.dp-page .dp-ask-b[aria-expanded="false"]'));) b.click(); });
const fills = (page) => inShadow(page, (r) => [].map.call(r.querySelectorAll(".dp-page .dp-fill-b"), (b) => {
  const st = b.closest(".dp-step"), sec = b.closest(".dp-sec"), row = b.closest(".dp-fill");
  return { text: b.textContent, label: b.getAttribute("aria-label"), where: st ? "step " + (Number(st.getAttribute("data-i")) + 1) : "section " + sec.querySelector(".dp-h").textContent, named: (row.querySelector(".dp-fill-t") || {}).textContent || "", shown: b.getClientRects().length > 0 };
}));
const fillBtn = (page, label) => dela(page).getByRole("button", { name: label, exact: true }).first();
// The chat beside the document, as the screen shows it
const chat = (page) => inShadow(page, (r) => {
  const b = r.querySelector("#ew-askbody"), chip = r.querySelector("#gc-chip .gc-chip-t"), on = r.querySelector(".dp-page .gc-on");
  return { guided: !!r.querySelector("#gc-chat"), tab: (r.querySelector("#ew-tab-chat") || { getAttribute: () => "" }).getAttribute("aria-selected"), chip: chip ? chip.textContent : "", busy: !!r.querySelector(".gc-wait"),
    msgs: b ? [...b.querySelectorAll("#gc-chat > .msg, .chat > .msg")].map((m) => (m.classList.contains("user") ? "user: " : "assistant: ") + m.innerText.replace(/\s+/g, " ")) : [],
    on: on ? (on.classList.contains("dp-step") ? "step " + (Number(on.getAttribute("data-i")) + 1) : on.classList.contains("dp-sec") ? "section " + on.querySelector(".dp-h").textContent : on.className) : "",
    value: (r.querySelector('#ew-ask textarea[aria-label="Message about this document"]') || {}).value || "" };
});
// "Related documents and links": the suggestions and the "Used with this" group
const sug = (page) => inShadow(page, (r) => {
  const w = r.querySelector("#dl-sug");
  if (!w) return null;
  const g = r.querySelector('#dp-related .dl-group[data-kind="with"]');
  return { button: (w.querySelector("#dl-sug-b") || {}).textContent || "", off: !!(w.querySelector("#dl-sug-b") || {}).disabled, say: [].map.call(w.querySelectorAll(".dl-sug-say, .dl-say"), (x) => x.textContent).join(" | "),
    rows: [].map.call(w.querySelectorAll(".dl-sug-row"), (x) => ({ doc: x.getAttribute("data-doc"), title: (x.querySelector(".dl-title") || {}).textContent || "", why: (x.querySelector(".dl-sug-why") || {}).textContent || "", add: (x.querySelector(".dl-sug-add") || {}).textContent || "",
      label: (x.querySelector(".dl-sug-add") || { getAttribute: () => "" }).getAttribute("aria-label"), href: (x.querySelector("a") || {}).href || "" })),
    used: g ? [].map.call(g.querySelectorAll(".dl-row"), (x) => ({ doc: x.getAttribute("data-doc"), text: x.innerText.replace(/\s+/g, " ").trim() })) : [], last: r.querySelector("#dp-related").lastElementChild.id };
});
// One step: its "Uses" line and the "Uses" box in its "Details"
const uses = (page, i) => inShadow(page, (r, n) => {
  const c = r.querySelector('.dp-step[data-i="' + n + '"]'), u = c.querySelector(".dp-uses"), f = c.querySelector(".dp-usesf"), a = u ? u.querySelector("a") : null;
  return { line: u && u.getClientRects().length ? u.innerText.replace(/\s+/g, " ").trim() : "", href: a ? a.getAttribute("href") : "", target: a ? a.getAttribute("target") : "", gone: !!(u && u.querySelector(".badge.off")),
    box: f ? f.innerText.replace(/\s+/g, " ").trim() : null, buttons: f ? [].map.call(f.querySelectorAll("button"), (b) => b.textContent) : [], picker: !!(f && f.querySelector(".dk")),
    field: f ? f.closest(".dp-details > div").querySelector("label").textContent : "", hint: f ? (f.closest(".dp-details > div").querySelector(".small.muted") || {}).textContent || "" : "" };
}, i);
const options = (page) => inShadow(page, (r) => [].map.call(r.querySelectorAll(".dk .dk-opt"), (x) => ({ text: x.innerText.replace(/\s+/g, " ").trim(), doc: x.getAttribute("data-doc") })));
async function search(page, words) { await dela(page).locator(".dk .dk-in").fill(words); await page.waitForTimeout(900); return options(page); }
// Nothing on the page is wider than the screen, and the new parts fit in it
const fit = (page) => inShadow(page, (r) => {
  const w = document.documentElement.clientWidth, wide = [];
  [].forEach.call(r.querySelectorAll(".dp-page .dp-fill, .dp-page .dp-uses, .dp-page .dp-usesf, .dp-page #dl-sug, .dp-page .dl-sug-row, .dp-page #dl-sug-b, .dp-page .dl-sug-add"), (x) => { const b = x.getBoundingClientRect(); if (b.width && (b.right > w + 1 || b.left < -1)) wide.push(x.className + " " + Math.round(b.left) + ".." + Math.round(b.right)); });
  return { page: document.documentElement.scrollWidth <= w + 1, wide, w };
});
const theme = (page, dark) => inShadow(page, (r, d) => { const e = r.querySelector(".dela"); if (d) e.setAttribute("data-theme", "dark"); else e.removeAttribute("data-theme"); }, dark);
// A picture of the screen with one part in the middle, in light and in dark
const shot = async (page, sel, name) => {
  if (!SHOTS) return;
  const y = await page.evaluate(() => window.scrollY);
  if (sel) await inShadow(page, (r, q) => r.querySelector(q).scrollIntoView({ block: "center" }), sel);
  for (const dark of [false, true]) { await theme(page, dark); await page.waitForTimeout(200); await page.screenshot({ path: path.join(SHOTS, name + (dark ? "-dark" : "-light") + ".png") }); }
  await theme(page, false);
  await page.evaluate((v) => window.scrollTo(0, v), y);
};
// The colors of one element as the browser paints them (for the dark check)
const ink = (page, sel) => inShadow(page, (r, q) => { const e = r.querySelector(q); if (!e) return null; const c = getComputedStyle(e); return { color: c.color, bg: c.backgroundColor }; }, sel);
const light = (rgb) => { const m = /rgba?\((\d+), (\d+), (\d+)/.exec(rgb || ""); return m ? (Number(m[1]) + Number(m[2]) + Number(m[3])) / 3 : -1; };

const ATT = 4670, RD = 4671, OTHER = 4672;
const GAP_MENU = "[Add the menu path in your system]", GAP_WHERE = "[Add where the file is archived]", GAP_WHO = "[Add who signs off]", GAP_BOX = "[Add the mailbox name]";
const STEP = (id, text, extra = {}) => ({ id, text, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said", ...extra });
const BODY = (title, more = {}) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Do this work the same way every time.", scope: "Every matter.", trigger: "The work is asked for.", before_you_start: ["Access to Clio"],
  steps: [STEP("s1", "Open the matter in Clio."), STEP("s2", "Do the work.")], decisions: [], timing: "Within five business days.", quality_check: ["It is in the file"], quality_reviewer_role: "Attorney",
  done_when: "The work is done.", saved_in: "The matter folder", related_links: [], ...more });

(async () => {
  const browser = await chromium.launch();
  let s, p, st;
  // Every switch goes back to what it was, whatever happens
  const before = await sql("select key, state from feature_switches");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'document_standard', 'playbook_library', 'document_editor_v2', 'editor_workspace'); select 1");
    await sql("update feature_switches set state = 'off' where key in ('guided_document_chat', 'independent_review', 'independent_review_score'); select 1");
    for (const [bd, name] of [[ATT, "Lena Leftover"], [RD, "Rae Reader"], [OTHER, "Otto Other"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), 'attorney', 'att_business', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    const who = async (m) => (await sql(`select (select id from people where bd_member_id = ${m}) att, dela_side_org((select id from people where bd_member_id = ${m}), 'attorney') org`))[0];
    const me = await who(ATT), them = await who(OTHER), rd = await who(RD);
    await sql(`insert into org_members (org_id, person_id, member_role) values ('${me.org}', '${rd.att}', 'member') on conflict do nothing;
      insert into library_roles (org_id, person_id, role, added_by) values ('${me.org}', '${rd.att}', 'viewer', '${me.att}') on conflict do nothing; select 1`);
    await sql(`select dela_doc_firm_save('${me.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    // New documents on every run, so the test can run twice on one database
    const run = Date.now(), tag = String(run % 100000), n0 = run % 800 + 100;
    let made = 0;
    const make = async (ids, body, status) => {
      const code = "INT-" + (n0 + made++);
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
        values ('${ids.org}', '${body.title}', '${status || "draft"}', 1, 100, 'left${run}-${made}', '${ids.att}', 'sop', 'INT', '${code}') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, '${JSON.stringify(body).replace(/'/g, "''")}', '${ids.att}'); select 1`);
      return { id, code, title: body.title };
    };
    const saved = async (id) => (await sql(`select v.version, v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = '${id}'`))[0];
    const T = await make(me, BODY("Closing letter template " + tag));
    const B = await make(me, BODY("Bill a matter " + tag));
    const Z = await make(me, BODY("Old intake form " + tag), "trash");
    const X = await make(them, BODY("Elsewhere secret process " + tag));
    const A = await make(me, BODY("Close a matter " + tag, {
      purpose: "Close every matter the same way. " + GAP_WHO, scope: "Every matter that ends. Not the Elsewhere secret process " + tag + ", and not the old intake form " + tag + ".",
      before_you_start: ["Access to Clio", GAP_BOX],
      steps: [STEP("c1", "Check the trust balance in Clio.", { system: "Clio", menu_path: GAP_MENU, basis: "unknown" }), STEP("c2", "Send the closing letter template " + tag + " to the client."),
        STEP("c3", "Archive the file. " + GAP_WHERE + " Then tell the attorney. [Check the retention period]"), STEP("c4", "Mark the matter closed, [as the policy says](https://example.com/policy).")],
      done_when: "The matter shows as closed, and " + B.code + " is done.", related_links: [] }));
    const url = (d) => `&tab=library&pb=${d.id}`;
    const openDoc = async (uid, o) => { if (s) await s.ctx.close(); s = await open(browser, uid || ATT, url(A), o); p = s.page; await waitFor(p, "Check the trust balance in Clio.", 20000); await dela(p).locator("#dp-related").waitFor({ timeout: 20000 }); await p.waitForTimeout(500); await openLines(p); };
    const save = async (least) => { await dela(p).getByRole("button", { name: "Save", exact: true }).first().click(); if (!(await until(async () => (await saved(A.id)).version >= least))) throw new Error("FAILED: the document was not saved as version " + least); await p.waitForTimeout(400); return saved(A.id); };
    const LABEL = (gap, where) => "Fill this in with Dela AI: " + gap + " (" + where + ")";

    const used = async () => (await sql(`select count(*)::int n from ai_usage where person_id = '${me.att}'`))[0].n;
    const u0 = await used();

    // ====================== 1. "Fill this in with Dela AI" ======================
    await openDoc();
    st = await fills(p);
    ok(st.length === 5 && st.every((x) => x.text === "Fill this in with Dela AI" && x.shown), "every line that still holds a placeholder has \"Fill this in with Dela AI\" (5 on this page): " + JSON.stringify(st.map((x) => x.where)));
    ok(st.map((x) => x.where).sort().join("|") === ["section Before you start", "section Purpose", "step 1", "step 3", "step 3"].sort().join("|"), "they sit on step 1 (its menu path), step 3 (two) and under \"Purpose\" and \"Before you start\"; a step with a link in its words has none");
    ok(st.filter((x) => x.where === "step 3").map((x) => x.named).join("|") === GAP_WHERE + "|[Check the retention period]" && st.find((x) => x.where === "step 1").named === "", "a step with two placeholders names each; one placeholder needs no name");
    ok(st.find((x) => x.where === "step 1").label === LABEL(GAP_MENU, "step 1") && st.find((x) => x.where === "section Purpose").label === LABEL(GAP_WHO, "the section \"Purpose\""), "each button says to a screen reader what it fills in and where");
    await shot(p, stepSel(0), "01-fill-wide");

    // Guiding chat off: the chat opens as it works today, with the request in the box and nothing sent
    await center(p, stepSel(2));
    await markPage(p);
    let y0 = await topOf(p, stepSel(2));
    await fillBtn(p, LABEL(GAP_WHERE, "step 3")).click();
    await dela(p).locator(TA).waitFor({ timeout: 10000 });
    st = await chat(p);
    ok(!st.guided && st.tab === "true" && st.value === "Help me fill in " + GAP_WHERE + " in step 3. Ask me what you need to know." && st.msgs.length === 0, "guiding chat off: the \"Chat\" tab opens with the request in the box, not sent: " + JSON.stringify(st));
    ok(near(await topOf(p, stepSel(2)), y0), "the step did not move on the screen (" + y0 + " -> " + (await topOf(p, stepSel(2))) + ")");
    ok((await used()) === u0, "and no Dela AI action was used");

    // Typing the missing thing takes the button away, in place
    await center(p, '.dp-sec[data-gc="purpose"]');
    await markPage(p);
    y0 = await topOf(p, '.dp-sec[data-gc="purpose"] .dp-t');
    await dela(p).locator('.dp-sec[data-gc="purpose"] .dp-t').first().click();
    await p.keyboard.press("Control+A");
    await p.keyboard.type("Close every matter the same way. The attorney signs off.");
    await p.waitForTimeout(300);
    st = await fills(p);
    ok(!st.some((x) => x.where === "section Purpose") && st.length === 4 && await samePage(p) && near(await topOf(p, '.dp-sec[data-gc="purpose"] .dp-t'), y0), "once the words are typed the button under \"Purpose\" is gone, and the page was not drawn again");
    // The menu path of step 1, typed in "Details"
    await center(p, stepSel(0));
    y0 = await topOf(p, stepSel(0));
    await dela(p).getByRole("button", { name: "Details of step 1", exact: true }).click();
    await dela(p).getByLabel("Menu path for step 1", { exact: true }).fill("Clio > Matters > Trust");
    await p.waitForTimeout(200);
    st = await fills(p);
    ok(!st.some((x) => x.where === "step 1") && near(await topOf(p, stepSel(0)), y0), "typing the menu path in \"Details\" takes the button off step 1, and the step stays where it was");
    await dela(p).locator(stepSel(0) + " .dp-details-end button").click();
    let sv = await save(2);
    ok(sv.body.purpose === "Close every matter the same way. The attorney signs off." && sv.body.steps[0].menu_path === "Clio > Matters > Trust", "what was typed is saved (version " + sv.version + ")");

    // Guiding chat on: the chat opens on that step and the request is sent
    await sql("update feature_switches set state = 'everyone' where key = 'guided_document_chat'; select 1");
    await openDoc();
    await center(p, stepSel(2));
    y0 = await topOf(p, stepSel(2));
    await fillBtn(p, LABEL(GAP_WHERE, "step 3")).click();
    ok(await until(async () => { const c = await chat(p); return c.guided && !c.busy && c.msgs.length >= 2; }, 30000), "guiding chat on: Dela AI answers in the \"Chat\" tab");
    st = await chat(p);
    ok(st.msgs[0] === "user: Help me fill in " + GAP_WHERE + " in step 3. Ask me what you need to know." && st.chip.indexOf("Step 3: Archive the file.") === 0 && st.on === "step 3", "the chat is about step 3, and the request names the missing thing: " + JSON.stringify({ chip: st.chip, on: st.on, first: st.msgs[0] }));
    const meta = (await sql(`select m.meta from document_chat_messages m join document_chats c on c.id = m.chat_id where c.playbook_id = '${A.id}' and c.person_id = '${me.att}' and m.role = 'user' order by m.id desc limit 1`))[0].meta;
    ok(meta && meta.focus && meta.focus.kind === "step" && meta.focus.step === "c3", "the server was told which step: " + JSON.stringify(meta && meta.focus));
    ok(near(await topOf(p, stepSel(2)), y0), "the step did not move on the screen");
    // A section's placeholder opens the chat on that section
    await center(p, '.dp-sec[data-gc="before_you_start"]');
    await fillBtn(p, LABEL(GAP_BOX, "the section \"Before you start\"")).click();
    ok(await until(async () => { const c = await chat(p); return !c.busy && c.msgs.length >= 4; }, 30000), "a placeholder in a section gets its answer too");
    st = await chat(p);
    ok(st.chip === "Section: Before you start" && st.on === "section Before you start" && st.msgs[2] === "user: Help me fill in " + GAP_BOX + " in the section \"Before you start\". Ask me what you need to know.", "the chat is about the section \"Before you start\": " + JSON.stringify({ chip: st.chip, msg: st.msgs[2] }));
    await shot(p, '.dp-sec[data-gc="before_you_start"]', "02-fill-chat-wide");
    ok((await saved(A.id)).version === sv.version, "asking changed nothing in the document");

    // ====================== 2. "Suggest related documents" ======================
    await sql("update feature_switches set state = 'off' where key = 'guided_document_chat'; select 1");
    await openDoc();
    st = await sug(p);
    ok(st && st.button === "✦ Suggest related documents" && st.rows.length === 0 && st.say === "" && st.last === "dl-sug", "\"✦ Suggest related documents\" is at the bottom of \"Related documents and links\", with nothing under it yet");
    await center(p, "#dl-sug-b");
    await markPage(p);
    y0 = await topOf(p, "#dl-sug");
    await dela(p).locator("#dl-sug-b").click();
    ok(await until(async () => { const x = await sug(p); return x.rows.length > 0 && !x.off; }), "the suggestions come back");
    st = await sug(p);
    ok(st.rows.length === 2 && st.rows[0].doc === T.id && st.rows[0].title === T.title && st.rows[0].why === "Step 2 mentions \"" + T.title + "\"." && st.rows[1].doc === B.id && st.rows[1].why === "\"Done when\" mentions the ID " + B.code + ".",
      "each suggestion is a row with its reason: " + JSON.stringify(st.rows.map((x) => [x.title, x.why])));
    ok(st.rows.every((x) => x.add === "Add") && st.rows[0].label === "Add \"" + T.title + "\" under Used with this" && st.rows[0].href.includes("pb=" + T.id), "each has an \"Add\" button and opens the document in a new tab");
    ok(!JSON.stringify(st).includes("Elsewhere secret") && !JSON.stringify(st).includes("Old intake form"), "another firm's document and one in the trash are never suggested, though this document names both");
    ok(st.say === "Documents in your Library that this document mentions. Nothing is added until you click \"Add\"." && st.used.length === 0, "nothing is added yet, and the page says so");
    ok(near(await topOf(p, "#dl-sug"), y0) && await samePage(p), "the button stayed where it was and the page was not drawn again");
    await shot(p, "#dl-sug", "03-suggest-wide");
    // "Add" puts it under "Used with this"
    y0 = await topOf(p, "#dl-sug");
    await dela(p).locator(".dl-sug-add").first().click();
    await p.waitForTimeout(300);
    st = await sug(p);
    ok(st.used.length === 1 && st.used[0].doc === T.id && st.used[0].text.includes(T.title) && st.rows.length === 1 && st.rows[0].doc === B.id, "\"Add\" puts the document under \"Used with this\" and takes it off the suggestions: " + JSON.stringify(st.used));
    ok(near(await topOf(p, "#dl-sug"), y0) && await samePage(p), "the suggestions stayed where they were on the screen (" + y0 + " -> " + (await topOf(p, "#dl-sug")) + ")");
    ok((await saved(A.id)).version === sv.version, "nothing is saved until \"Save\"");
    sv = await save(sv.version + 1);
    ok(sv.body.related_links.length === 1 && sv.body.related_links[0].label === T.title && sv.body.related_links[0].kind === "with" && sv.body.related_links[0].doc === T.id && sv.body.related_links[0].url === "", "saved: the document is under \"Used with this\": " + JSON.stringify(sv.body.related_links));
    // Asked again: what is already there is not suggested; with nothing left the page says so
    await center(p, "#dl-sug-b");
    await dela(p).locator("#dl-sug-b").click();
    ok(await until(async () => { const x = await sug(p); return !x.off && x.rows.length === 1 && x.rows[0].doc === B.id; }), "asked again: only the document that is not linked yet");
    await dela(p).locator(".dl-sug-add").first().click();
    await p.waitForTimeout(300);
    await dela(p).locator("#dl-sug-b").click();
    ok(await until(async () => (await sug(p)).say === "Nothing to suggest yet."), "with nothing left: \"Nothing to suggest yet.\"");
    st = await sug(p);
    ok(st.used.map((x) => x.doc).join("|") === T.id + "|" + B.id && st.rows.length === 0, "both are under \"Used with this\"");
    sv = await save(sv.version + 1);

    // ====================== 3. "Uses" in a step's "Details" ======================
    await center(p, stepSel(1));
    await markPage(p);
    y0 = await topOf(p, stepSel(1));
    await dela(p).getByRole("button", { name: "Details of step 2", exact: true }).click();
    st = await uses(p, 1);
    ok(st.field === "Uses" && st.buttons.join("|") === "Choose a document" && st.line === "" && st.hint === "A document from your Library this step uses, for example a template. It shows under the step as \"Uses\". It does not give anyone access to that document.",
      "\"Details\" has \"Uses\" with \"Choose a document\" and one line of help: " + JSON.stringify(st));
    await dela(p).getByRole("button", { name: "Choose a document step 2 uses", exact: true }).click();
    await dela(p).locator(stepSel(1) + " .dk .dk-in").waitFor();
    ok((await uses(p, 1)).picker && near(await topOf(p, stepSel(1)), y0), "the Library search opens in place");
    let opts = await search(p, "secret");
    ok(opts.length === 0, "another firm's document is never offered: " + JSON.stringify(opts));
    opts = await search(p, "old intake");
    ok(opts.length === 0, "nor is one in the trash");
    opts = await search(p, "closing letter " + tag);
    ok(opts.length === 1 && opts[0].doc === T.id, "typing part of the title finds the template: " + JSON.stringify(opts));
    await dela(p).locator('.dk .dk-opt[data-doc="' + T.id + '"]').click();
    await p.waitForTimeout(300);
    st = await uses(p, 1);
    ok(st.line === "Uses: " + T.title && st.href.includes("pb=" + T.id) && st.target === "_blank" && !st.picker && st.buttons.join("|") === "Change|Remove" && st.box.includes(T.title), "one click picks it: the step says \"Uses: " + T.title + "\", as a link that opens in a new tab: " + JSON.stringify(st));
    ok(near(await topOf(p, stepSel(1)), y0) && await samePage(p), "the step stayed where it was and the page was not drawn again");
    await shot(p, stepSel(1), "04-uses-details-wide");
    await dela(p).locator(stepSel(1) + " .dp-details-end button").click();
    sv = await save(sv.version + 1);
    ok(sv.body.steps[1].uses.doc === T.id && sv.body.steps[1].uses.title === T.title && sv.body.steps.filter((x) => x.uses).length === 1, "saved on the step: " + JSON.stringify(sv.body.steps[1].uses));
    // Step 3 uses a document too, then it is removed again
    await center(p, stepSel(2));
    await dela(p).getByRole("button", { name: "Details of step 3", exact: true }).click();
    await dela(p).getByRole("button", { name: "Choose a document step 3 uses", exact: true }).click();
    await search(p, "bill a matter " + tag);
    await p.keyboard.press("Enter");
    await p.waitForTimeout(300);
    ok((await uses(p, 2)).line === "Uses: " + B.title, "the keyboard picks too (Enter)");
    y0 = await topOf(p, stepSel(2));
    await dela(p).getByRole("button", { name: "Remove the document step 3 uses", exact: true }).click();
    await p.waitForTimeout(200);
    st = await uses(p, 2);
    ok(st.line === "" && st.buttons.join("|") === "Choose a document" && near(await topOf(p, stepSel(2)), y0), "\"Remove\" takes it off, in place");
    await dela(p).locator(stepSel(2) + " .dp-details-end button").click();

    // The reading view, opened again: the line is there, light and dark
    await openDoc();
    st = await uses(p, 1);
    ok(st.line === "Uses: " + T.title && st.href.includes("pb=" + T.id) && (await uses(p, 2)).line === "", "opened again: step 2 says \"Uses: " + T.title + "\"");
    await shot(p, stepSel(1), "05-uses-line-wide");
    await theme(p, true);
    await p.waitForTimeout(200);
    const dk = { uses: await ink(p, stepSel(1) + " .dp-uses a"), fill: await ink(p, ".dp-fill-b"), sug: await ink(p, "#dl-sug-b"), page: await ink(p, ".dela") };
    ok(light(dk.uses.color) > 140 && light(dk.fill.color) > 140 && light(dk.sug.color) > 140 && light(dk.sug.bg) < 110, "in dark the new words are light on dark: " + JSON.stringify(dk));
    await theme(p, false);

    // The used document is renamed: the page says the new title; in the trash it shows as no longer available
    await sql(`update playbooks set title = 'Closing letter (new) ${tag}' where id = '${T.id}'; select 1`);
    await openDoc();
    ok((await uses(p, 1)).line === "Uses: Closing letter (new) " + tag, "a renamed document shows with its new title, with no save");
    await sql(`update playbooks set title = '${T.title}' where id = '${T.id}'; select 1`);

    // ====================== A reader sees "Uses" and none of the buttons ======================
    await openDoc(RD);
    st = await inShadow(p, (r) => ({ fills: r.querySelectorAll(".dp-fill-b").length, sug: !!r.querySelector("#dl-sug, #dl-sug-b"), pick: r.querySelectorAll(".dp-uses-pick, .dp-uses-x, .dp-usesf").length, details: r.querySelectorAll(".dp-det").length, ro: r.querySelector(".dp-page").classList.contains("ro") }));
    ok(st.ro && st.fills === 0 && !st.sug && st.pick === 0 && st.details === 0, "a reader has no \"Fill this in with Dela AI\", no \"Suggest related documents\" and no \"Details\": " + JSON.stringify(st));
    st = await uses(p, 1);
    ok(st.line === "Uses: " + T.title && st.href.includes("pb=" + T.id), "and reads \"Uses: " + T.title + "\" under step 2");
    ok((await text(p)).includes(GAP_WHERE), "the placeholder itself still shows, as words");
    await shot(p, stepSel(1), "06-reader-wide");
    // The used document goes to the trash, which a reader may not open: no title, no link
    await sql(`update playbooks set status = 'trash' where id = '${T.id}'; select 1`);
    await openDoc(RD);
    st = await uses(p, 1);
    ok(st.line === "Uses: A document No longer available" && st.href === "" && st.gone && !(await text(p)).includes("Uses: " + T.title), "a document the reader may not open is not named and has no link: " + JSON.stringify(st));
    await sql(`update playbooks set status = 'draft' where id = '${T.id}'; select 1`);

    // ====================== 600 px wide, and a phone (iPhone 13) ======================
    // A placeholder back in step 1 and nothing linked, so every new part shows on the small screens
    const b0 = (await saved(A.id)).body;
    b0.steps[0].menu_path = GAP_MENU; b0.related_links = [];
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${A.id}', ${sv.version + 1}, '${JSON.stringify(b0).replace(/'/g, "''")}', '${me.att}'); update playbooks set current_version = ${sv.version + 1} where id = '${A.id}'; select 1`);
    for (const [name, o] of [["600", { size: { width: 600, height: 900 } }], ["phone", { phone: true }]]) {
      await openDoc(ATT, o);
      st = await fills(p);
      ok(st.length === 4 && st.every((x) => x.shown), name + ": the \"Fill this in with Dela AI\" buttons show (" + st.length + ")");
      let f = await fit(p);
      ok(f.page && f.wide.length === 0, name + ": nothing is wider than the screen (" + f.w + " px): " + JSON.stringify(f.wide));
      await shot(p, stepSel(1), "07-" + name + "-steps");
      // "Uses" in "Details"
      await center(p, stepSel(1));
      await dela(p).getByRole("button", { name: "Details of step 2", exact: true }).click();
      await p.waitForTimeout(300);
      st = await uses(p, 1);
      f = await fit(p);
      ok(st.box.includes(T.title) && st.buttons.join("|") === "Change|Remove" && f.page && f.wide.length === 0, name + ": \"Uses\" in \"Details\" fits: " + JSON.stringify(f.wide));
      await shot(p, stepSel(1) + " .dp-usesf", "08-" + name + "-uses");
      await dela(p).locator(stepSel(1) + " .dp-details-end button").click();
      // The suggestions
      await center(p, "#dl-sug-b");
      y0 = await topOf(p, "#dl-sug");
      await dela(p).locator("#dl-sug-b").click();
      ok(await until(async () => { const x = await sug(p); return x.rows.length === 2 && !x.off; }), name + ": the suggestions come back");
      f = await fit(p);
      ok(f.page && f.wide.length === 0 && near(await topOf(p, "#dl-sug"), y0), name + ": the suggestions fit, and the button did not move: " + JSON.stringify(f.wide));
      await shot(p, "#dl-sug", "09-" + name + "-suggest");
      // "Fill this in with Dela AI" opens the chat over the document, with the request in the box
      await center(p, stepSel(0));
      await fillBtn(p, LABEL(GAP_MENU, "step 1")).click();
      await dela(p).locator(TA).waitFor({ timeout: 10000 });
      st = await chat(p);
      ok(st.value === "Help me fill in " + GAP_MENU + " in step 1. Ask me what you need to know." && st.msgs.length === 0, name + ": the chat opens with the request in the box");
      await shot(p, null, "10-" + name + "-fill-chat");
    }
    ok((await saved(A.id)).version === sv.version + 1, "the small screens changed nothing");

    console.log("\nAll " + passed + " checks passed.");
  } finally {
    for (const b of before) await sql("update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; select 1").catch(() => {});
    if (s) await s.ctx.close().catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
