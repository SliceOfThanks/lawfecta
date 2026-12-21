// Browser test of step 125 (docs/briefs/step-125-doc-chat-fixes.md), Stacey's review of "Ask Dela AI" beside a document
// (2026-12-13): the document page uses the full width; a stage's role, system and other facts fold into one
// "Stage info (N)" toggle; the menu path box says it is optional; pictures can go with a chat message (behind the
// doc_chat_pictures switch); the free questions line counts the month; a draft can change several parts at once; and
// "This may also affect:" offers "Work on ... next".
// Real widgets, api and database; the AI is the stand-in in tests/pw/server.ts (guideAnswer, "Smith.ai").
// Needs tools/dbtest.sh, then tests/pw/server.ts (port 8787, or BASE=http://127.0.0.1:<port>).   node tests/pw/doc-chat-fixes-test.js
// SHOTS=<folder> also saves pictures of the page and the chat.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }

async function open(browser, uid, query, viewport) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 1600, height: 950 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  // The text reader of the picture check, as in images-test.js: it "finds" the words the test sets
  await page.route("**/tesseract.js@5.1.1/dist/tesseract.min.js", (r) => r.fulfill({ contentType: "application/javascript",
    body: "window.Tesseract = { recognize: function () { return new Promise(function (ok) { setTimeout(function () { ok({ data: { words: window.__OCR_WORDS || [] } }); }, 50); }); } };" }));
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
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const until = async (fn, ms) => { const end = Date.now() + (ms || 20000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
const stepSel = (i) => '.dp-step[data-i="' + i + '"]';
const TA = '#ew-ask textarea[aria-label="Message about this document"]';
const pic = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + ".png") }); };
// One stage as the screen shows it: what is in sight, and the folded facts
const stage = (page, i) => inShadow(page, (r, s) => {
  const c = r.querySelector(s), t = c.querySelector(".dp-tags"), b = t.querySelector(".dp-facts-b"), dl = t.querySelector(".dp-facts");
  return { badges: [...t.querySelectorAll(".badge")].map((x) => x.textContent), pills: [...t.querySelectorAll(".dp-tag")].map((x) => x.textContent), seen: t.innerText.replace(/\s+/g, " "),
    btn: b ? b.textContent.trim() : "", expanded: b ? b.getAttribute("aria-expanded") : "", label: b ? b.getAttribute("aria-label") : "",
    dt: dl ? [...dl.querySelectorAll("dt")].map((x) => x.textContent) : [], dd: dl ? [...dl.querySelectorAll("dd")].map((x) => x.textContent) : [] };
}, stepSel(i));
// The chat as the screen shows it
const chat = (page) => inShadow(page, (r) => {
  const b = r.querySelector("#ew-askbody"), chip = r.querySelector("#gc-chip .gc-chip-t"), pb = r.querySelector("#gc-pic");
  return { busy: !!r.querySelector(".gc-wait"), chip: chip ? chip.textContent : "", msgs: b ? [...b.querySelectorAll("#gc-chat > .msg")].map((m) => (m.classList.contains("user") ? "user: " : "assistant: ") + m.innerText.replace(/\s+/g, " ")) : [],
    picBtn: pb ? { shown: pb.style.display !== "none" && pb.getClientRects().length > 0, label: pb.getAttribute("aria-label"), text: pb.textContent.trim() } : null,
    chips: [...r.querySelectorAll("#ew-ask .gc-pic-chip")].map((x) => ({ text: x.innerText.trim(), x: (x.querySelector(".gc-x") || {}).getAttribute ? x.querySelector(".gc-x").getAttribute("aria-label") : "" })),
    userPics: b ? b.querySelectorAll("#gc-chat > .msg.user .gc-pics img.gc-pic").length : 0,
    left: (r.querySelector("#gc-left") || {}).innerText || "", tip: (r.querySelector("#gc-left-tip") || {}).textContent || "",
    cards: b ? [...b.querySelectorAll(".gc-card")].map((c) => ({ id: c.getAttribute("data-draft"), status: c.getAttribute("data-status"), note: (c.querySelector(".gc-note") || {}).textContent || "", for: [...c.querySelectorAll(".gc-for")].map((x) => x.textContent),
      parts: [...c.querySelectorAll(".gc-part")].map((x) => ({ head: x.querySelector(".gc-part-h").textContent, text: (x.querySelector(".gc-new") || {}).innerText || "", was: !!x.querySelector(".gc-old") })),
      buttons: [...c.querySelectorAll("button")].map((x) => x.textContent) })) : [],
    also: b ? [...b.querySelectorAll(".gc-also")].map((x) => ({ head: (x.querySelector(".gc-also-h") || {}).textContent || "", buttons: [...x.querySelectorAll(".gc-also-b")].map((y) => y.textContent), why: [...x.querySelectorAll(".gc-also-row .muted")].map((y) => y.textContent) })) : [] };
});
// A small PNG drawn in the page, a picture of a screen with no client information
async function screenPng(page) {
  const b64 = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 320; c.height = 200; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 320, 200);
    g.fillStyle = "#000"; g.font = "20px sans-serif"; g.fillText("Inbox  >  Compose", 16, 40); g.fillText("Saved replies", 16, 80); return c.toDataURL("image/png").split(",")[1]; });
  return Buffer.from(b64, "base64");
}

const ATT = 4590;
const STAGE = (id, text, extra = {}) => ({ id, text, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said", ...extra });
const DOC = {
  schema: 2, type: "workflow", title: "New lead intake and consult booking", lifecycle: "INT", owner_role: "Attorney", process_owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  start_point: "A new lead writes in.", end_point: "The consult is booked and confirmed.",
  steps: [
    STAGE("s1", "Answer the new lead the same day.", { stage: "Intake", system: "Helpwise", menu_path: "Helpwise > Inbox > Compose", handoff: "The lead's answers, in the matter notes, for the Attorney", target_time: "Same day", linked_sop: "INT-01 Intake call", rule: { name: "Local Rule 3.1", link: "https://courts.example.gov/rule", verify_by: "" } }),
    STAGE("s2", "Send the consult booking link.", { stage: "Booking", system: "Clio Grow" }),
    STAGE("s3", "Confirm the consult time with the lead.", { stage: "Confirm" }),
    STAGE("s4", "Decide whether to take the matter.", { stage: "Decide", attorney_decides: true, role: "Attorney", raci: { Attorney: "R,A" } }),
  ],
  decisions: [{ if: "The lead has a conflict", then: "Stop and ask the attorney", attorney_decides: true, escalate_to: "Attorney" }],
};

(async () => {
  const browser = await chromium.launch();
  let s, p, st, c;
  const before = await sql("select key, state from feature_switches");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'document_standard', 'playbook_library', 'document_editor_v2', 'editor_workspace', 'guided_document_chat', 'document_images', 'file_uploads'); select 1");
    await sql("update feature_switches set state = 'off' where key in ('doc_chat_pictures', 'independent_review', 'independent_review_score'); select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Fia Fixes', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    const run = Date.now();
    const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
      values ('${ids.org}', '${DOC.title}', 'draft', 1, 100, 'fix${run}', '${ids.att}', 'workflow', 'INT', 'INT-${run % 9000 + 700}') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '${JSON.stringify(DOC).replace(/'/g, "''")}', '${ids.att}'); select 1`);
    const saved = async () => (await sql(`select v.version, v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = '${pb}'`))[0];
    const openDoc = async (viewport) => { const o = await open(browser, ATT, `&tab=library&pb=${pb}`, viewport); await waitFor(o.page, "Answer the new lead the same day.", 20000); return o; };
    const answered = async (n) => { if (!(await until(async () => { const x = await chat(p); return !x.busy && x.msgs.length >= n; }, 30000))) throw new Error("FAILED: Dela AI did not answer (" + n + " messages expected): " + JSON.stringify((await chat(p)).msgs)); return chat(p); };

    // ---------- Full width (issue 1) ----------
    // With the compact layout (switch new_layout, as on the site) and without it
    const nlWas = (await sql("select state from feature_switches where key = 'new_layout'"))[0];
    for (const nl of ["off", "everyone"]) {
      if (nlWas) await sql(`update feature_switches set state = '${nl}' where key = 'new_layout'; select 1`);
      for (const w of [1920, 1600]) {
        s = await openDoc({ width: w, height: 950 }); p = s.page;
        st = await inShadow(p, (r) => { const e = r.querySelector(".wrap.ew-doc"); return e ? { nl: r.querySelector(".dela").classList.contains("nl"), max: getComputedStyle(e).maxWidth, width: Math.round(e.getBoundingClientRect().width), right: Math.round(e.getBoundingClientRect().right) } : null; });
        // The page runs to the window's right edge (the compact layout keeps its menu on the left)
        ok(st && st.max === "none" && st.width > 1120 && st.right >= w - 40, "at " + w + "px the document page uses the full width, not 1040 or 1120px: " + JSON.stringify(st));
        // The last page (compact layout, 1600px) stays open for the checks below
        if (!(nl === "everyone" && w === 1600)) await s.ctx.close();
      }
    }

    // ---------- A stage's facts fold into "Stage info (N)" (issue 7) ----------
    st = await stage(p, 0);
    ok(st.pills.length === 0 && st.dt.length === 0 && st.btn === "▸ Stage info (7)" && st.expanded === "false" && !st.seen.includes("Helpwise") && !st.seen.includes("Handoff") && !st.seen.includes("Local Rule"),
      "closed: stage 1 shows one \"Stage info (7)\" toggle and none of its role, system, path, handoff, target, SOP or rule: " + JSON.stringify(st));
    st = await stage(p, 3);
    ok(st.badges.includes("Attorney decides") && st.btn === "▸ Stage info (1)" && !st.seen.includes("Attorney ·"), "\"Attorney decides\" stays in sight on stage 4; its role is folded: " + JSON.stringify(st));
    await inShadow(p, (r, sel) => r.querySelector(sel).scrollIntoView({ block: "center" }), stepSel(0));
    await pic(p, "125-stage-info-closed");
    await dela(p).locator(stepSel(0) + " .dp-facts-b").click();
    st = await stage(p, 0);
    ok(st.expanded === "true" && st.btn === "▾ Stage info (7)" && st.dt.join("|") === "Role|System|Where|Handoff|Target|SOP|Rule"
      && st.dd.join("|") === "Paralegal|Helpwise|Helpwise > Inbox > Compose|The lead's answers, in the matter notes, for the Attorney|Same day|INT-01 Intake call|Local Rule 3.1",
      "open: a labeled list, one fact per line: " + JSON.stringify({ dt: st.dt, dd: st.dd }));
    ok(st.label === "Hide the role, system and other facts of stage 1", "the toggle says what it does: " + st.label);
    await pic(p, "125-stage-info-open");
    // Stage 2 stays folded: each stage has its own toggle
    ok((await stage(p, 1)).expanded === "false" && (await stage(p, 1)).btn === "▸ Stage info (2)", "stage 2 keeps its own toggle, still folded");
    // The open state survives a page drawn again (a narrow window, then wide again)
    await p.setViewportSize({ width: 900, height: 950 }); await p.waitForTimeout(900);
    await p.setViewportSize({ width: 1600, height: 950 }); await p.waitForTimeout(900);
    st = await stage(p, 0);
    ok(st.expanded === "true" && st.dt.length === 7, "stage 1's facts are still open after the page is drawn again: " + JSON.stringify(st.dt));
    // "Details" of the stage: the menu path box says it is optional (issue 4)
    await dela(p).getByRole("button", { name: "Details of stage 1", exact: true }).click();
    st = await inShadow(p, (r, sel) => r.querySelector(sel + " .dp-details").innerText, stepSel(0));
    ok(st.includes("Menu path and buttons (optional)"), "the stage's \"Details\" has \"Menu path and buttons (optional)\"");
    ok((await dela(p).locator(stepSel(0) + " .dp-details").getByLabel("Menu path for stage 1").getAttribute("placeholder")) === "Optional, for example: Clio Manage > Matters > Dates", "an empty path box says it is optional");
    await dela(p).locator(stepSel(0) + " .dp-details").getByRole("button", { name: "Done", exact: true }).click();
    st = await stage(p, 0);
    ok(st.expanded === "true" && st.dt.length === 7, "closing \"Details\" keeps the facts open");
    await dela(p).locator(stepSel(0) + " .dp-facts-b").click();
    st = await stage(p, 0);
    ok(st.expanded === "false" && st.dt.length === 0 && st.btn === "▸ Stage info (7)", "clicking again folds them");

    // ---------- Pictures in the chat: off ----------
    await until(async () => (await chat(p)).picBtn !== null, 15000);
    st = await chat(p);
    ok(st.picBtn && !st.picBtn.shown, "with doc_chat_pictures off, the chat has no \"Picture\" button: " + JSON.stringify(st.picBtn));
    await s.ctx.close();

    // ---------- A draft that changes several parts (issue 3), and "Work on ... next" ----------
    s = await openDoc(); p = s.page;
    const posts = [];
    p.on("request", (q) => { if (q.method() === "POST" && /\/playbooks\/chat(\?|$)/.test(new URL(q.url()).pathname + "?")) { try { posts.push(q.postDataJSON()); } catch (e) { /* not JSON */ } } });
    const v0 = await saved();
    await dela(p).locator(TA).fill("Smith.ai receptionist handles the work and does all steps, and the attorney approves.");
    await dela(p).getByRole("button", { name: "Send", exact: true }).click();
    st = await answered(2);
    c = st.cards[0];
    ok(st.cards.length === 1 && c.status === "open" && c.note === "The receptionist does the work" && c.for.includes("Changes 2 parts. They are added together and undone together.") && c.parts.length === 2,
      "one draft card changes two parts and says they go together: " + JSON.stringify(c));
    ok(c.parts[0].head.startsWith("Stage 1") && c.parts[1].head.startsWith("Stage 2") && c.parts[0].text.includes("by the Smith.ai receptionist") && c.parts[1].text.includes("by the Smith.ai receptionist") && c.parts.every((x) => x.was),
      "each part shows its name, its new wording and \"Show what it replaces\": " + JSON.stringify(c.parts));
    ok(c.buttons.join("|") === "Add to playbook|Change it", "the card has \"Add to playbook\" and \"Change it\": " + c.buttons.join("|"));
    ok(st.also.length === 1 && st.also[0].head === "This may also affect:" && st.also[0].buttons.join("|") === "Work on Stage 3 next" && st.also[0].why.join("") === "The receptionist may do this one too.",
      "\"This may also affect:\" offers \"Work on Stage 3 next\" with the reason: " + JSON.stringify(st.also));
    await pic(p, "125-multi-part-card");
    await dela(p).locator('.gc-card[data-draft="' + c.id + '"] button', { hasText: "Add to playbook" }).click();
    ok(await until(async () => (await chat(p)).cards[0].status === "applied" && (await saved()).version === v0.version + 1, 20000), "\"Add to playbook\" saves both parts as one new version");
    let sv = await saved();
    ok(sv.body.steps[0].text.includes("by the Smith.ai receptionist") && sv.body.steps[1].text.includes("by the Smith.ai receptionist") && sv.body.steps[2].text === DOC.steps[2].text && sv.body.steps[0].menu_path === DOC.steps[0].menu_path,
      "read back: stages 1 and 2 changed, stage 3 and stage 1's path as they were");
    await dela(p).locator('.gc-card[data-draft="' + c.id + '"] button', { hasText: "Undo" }).click();
    ok(await until(async () => (await chat(p)).cards[0].status === "undone", 20000), "\"Undo\" takes the draft back");
    sv = await saved();
    ok(sv.body.steps[0].text === DOC.steps[0].text && sv.body.steps[1].text === DOC.steps[1].text, "read back after \"Undo\": both parts are back as they were, together");
    // "Work on Stage 3 next" opens the chat on stage 3, and Dela AI speaks first
    const n0 = (await chat(p)).msgs.length;
    await dela(p).locator(".gc-also-b", { hasText: "Work on Stage 3 next" }).click();
    st = await answered(n0 + 1);
    const lastPost = posts[posts.length - 1] || {};
    ok(st.chip.startsWith("Stage 3: ") && lastPost.start === true && lastPost.focus && lastPost.focus.kind === "step" && lastPost.focus.step === "s3",
      "\"Work on Stage 3 next\" puts the chat on stage 3 and Dela AI speaks first: " + JSON.stringify({ chip: st.chip, focus: lastPost.focus }));

    // ---------- The free questions line counts the month (issue 5) ----------
    st = await chat(p);
    ok(st.left === "", "with many free questions left this month, no line about them: " + JSON.stringify(st.left));
    for (const [n, words] of [[3, "3 free questions from Dela AI left this month."], [1, "1 free question from Dela AI left this month."], [0, "Free questions for this month are used. Dela AI now writes a draft from what you told it."]]) {
      await p.unroute("**/playbooks/chat?id=*");
      await p.route("**/playbooks/chat?id=*", async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        const res = await route.fetch(), j = await res.json();
        await route.fulfill({ response: res, json: Object.assign({}, j, { questions_left: n }) });
      });
      await p.reload();
      await waitFor(p, "Answer the new lead the same day.", 20000);
      ok(await until(async () => (await chat(p)).left.startsWith(words), 15000), "with " + n + " left the line reads \"" + words + "\": " + JSON.stringify((await chat(p)).left));
      ok(!(await chat(p)).left.includes("in this chat"), "it no longer speaks of \"this chat\"");
    }
    await dela(p).getByRole("button", { name: "What free questions mean", exact: true }).click();
    st = await chat(p);
    ok(st.tip.includes("Those questions are free, up to a number each month.") && st.tip.includes("A draft you add to the document uses 1 Dela AI action."), "\"?\" opens a tip that says what free questions mean: " + st.tip);
    await dela(p).getByRole("button", { name: "What free questions mean", exact: true }).click();
    ok((await chat(p)).tip === "", "\"?\" again closes the tip");
    await p.unroute("**/playbooks/chat?id=*");
    await s.ctx.close();

    // ---------- Pictures in the chat: on (issue 2) ----------
    await sql("update feature_switches set state = 'everyone' where key = 'doc_chat_pictures'; select 1");
    s = await openDoc(); p = s.page;
    const sent = [];
    p.on("request", (q) => { if (q.method() === "POST" && new URL(q.url()).pathname.endsWith("/playbooks/chat")) { try { sent.push(q.postDataJSON()); } catch (e) { /* not JSON */ } } });
    ok(await until(async () => { const x = await chat(p); return x.picBtn && x.picBtn.shown; }, 15000), "with doc_chat_pictures on, the chat has a \"Picture\" button");
    st = await chat(p);
    ok(st.picBtn.label === "Add a picture" && st.picBtn.text === "Picture", "the button reads \"Picture\" and is named \"Add a picture\": " + JSON.stringify(st.picBtn));
    // The message box keeps its width beside the document: "Picture" is on its own line under it
    st = await inShadow(p, (r) => { const ta = r.querySelector('#ew-ask textarea[aria-label="Message about this document"]'), box = ta.closest(".composer"), pb = r.querySelector("#gc-pic");
      return { ta: Math.round(ta.getBoundingClientRect().width), box: Math.round(box.getBoundingClientRect().width), below: pb.getBoundingClientRect().top >= ta.getBoundingClientRect().bottom - 1 }; });
    ok(st.ta >= st.box * 0.6 && st.below, "the message box keeps most of the chat's width, with \"Picture\" under it: " + JSON.stringify(st));
    await p.evaluate(() => { window.__OCR_WORDS = []; });
    const [fc] = await Promise.all([p.waitForEvent("filechooser"), dela(p).locator("#gc-pic").click()]);
    await fc.setFiles({ name: "helpwise.png", mimeType: "image/png", buffer: await screenPng(p) });
    await waitFor(p, "Review image");
    await dela(p).getByLabel("Caption (what should the reader look at?)").fill("The Helpwise compose screen");
    await dela(p).getByLabel("This image contains no client information, passwords or account numbers.").check();
    await dela(p).getByRole("button", { name: "Save image", exact: true }).click();
    ok(await until(async () => (await chat(p)).chips.length === 1, 20000), "the picture shows as a chip above the message box");
    st = await chat(p);
    ok(st.chips[0].text.includes("The Helpwise compose screen") && st.chips[0].x === "Remove this picture", "the chip has the caption and an \"x\" named \"Remove this picture\": " + JSON.stringify(st.chips));
    await dela(p).locator(TA).fill("This is the screen where the saved reply is picked.");
    await pic(p, "125-chat-picture-chip");
    const m0 = (await chat(p)).msgs.length;
    await dela(p).getByRole("button", { name: "Send", exact: true }).click();
    st = await answered(m0 + 2);
    const withPic = sent.filter((x) => Array.isArray(x.image_ids) && x.image_ids.length === 1);
    ok(withPic.length === 1 && /^[0-9a-f-]{36}$/.test(withPic[0].image_ids[0]) && withPic[0].message === "This is the screen where the saved reply is picked.", "\"Send\" posts the message with the picture's id in image_ids: " + JSON.stringify(withPic.map((x) => x.image_ids)));
    ok(st.chips.length === 0 && st.userPics === 1, "after sending, the chip is gone and the picture shows in the member's message");
    const meta = (await sql(`select m.meta from document_chat_messages m join document_chats c on c.id = m.chat_id where c.playbook_id = '${pb}' and m.role = 'user' order by m.id desc limit 1`))[0].meta;
    ok(Array.isArray(meta.images) && meta.images.length === 1 && meta.images[0].id === withPic[0].image_ids[0], "the picture is kept with the message: " + JSON.stringify(meta.images));
    // The chat opened again shows the picture again
    await p.reload();
    await waitFor(p, "Answer the new lead the same day.", 20000);
    ok(await until(async () => (await chat(p)).userPics === 1, 15000), "opened again, the member's message still shows the picture");
    // A picture removed with its "x" is not sent
    const [fc2] = await Promise.all([p.waitForEvent("filechooser"), dela(p).locator("#gc-pic").click()]);
    await fc2.setFiles({ name: "second.png", mimeType: "image/png", buffer: await screenPng(p) });
    await waitFor(p, "Review image");
    await dela(p).getByLabel("Caption (what should the reader look at?)").fill("Second screen");
    await dela(p).getByLabel("This image contains no client information, passwords or account numbers.").check();
    await dela(p).getByRole("button", { name: "Save image", exact: true }).click();
    ok(await until(async () => (await chat(p)).chips.length === 1, 20000), "a second picture shows as a chip");
    await dela(p).getByRole("button", { name: "Remove this picture", exact: true }).click();
    ok((await chat(p)).chips.length === 0, "its \"x\" takes it off the message");
    const before2 = sent.length, m1 = (await chat(p)).msgs.length;
    await dela(p).locator(TA).fill("Who approves the consult?");
    await dela(p).getByRole("button", { name: "Send", exact: true }).click();
    await answered(m1 + 2);
    ok(sent.length > before2 && !sent.slice(before2).some((x) => x.image_ids), "the next message goes without a picture");
    await s.ctx.close();

    console.log("\nAll " + passed + " checks passed.");
  } finally {
    for (const r of before) await sql(`update feature_switches set state = '${r.state}' where key = '${r.key}'; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
