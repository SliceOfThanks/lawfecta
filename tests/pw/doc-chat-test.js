// Browser test of step 119h, release 4 (plan section T and "the guiding chat"): the chat beside a document keeps its
// conversation, works on one step or section, asks one short question at a time and shows a draft that is added with
// "Add to playbook" and taken back with "Undo".
// Real widgets, api and database; the AI is the stand-in in tests/pw/server.ts (guideAnswer).
// Needs tools/dbtest.sh, then tests/pw/server.ts (port 8787, or BASE=http://127.0.0.1:<port>).   node tests/pw/doc-chat-test.js
// SHOTS=<folder> also saves pictures of the chat, in light and in dark.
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
  const ctx = await browser.newContext(viewport && viewport.width < 500 ? { viewport: viewport, hasTouch: true, isMobile: true } : { viewport: viewport || { width: 1500, height: 950 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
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
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
// Runs a function inside the widget (r is its root)
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const until = async (fn, ms) => { const end = Date.now() + (ms || 20000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
const stepSel = (i) => '.dp-step[data-i="' + i + '"]';
const topOf = (page, sel) => inShadow(page, (r, s) => { const e = r.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top * 10) / 10 : null; }, sel);
const center = (page, sel) => inShadow(page, (r, s) => { r.querySelector(s).scrollIntoView({ block: "center" }); return window.scrollY; }, sel);
const near = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 2;
const theme = (page, dark) => inShadow(page, (r, d) => { const e = r.querySelector(".dela"); if (d) e.setAttribute("data-theme", "dark"); else e.removeAttribute("data-theme"); }, dark);
// A picture of one part, in light and in dark
const shot = async (page, sel, name) => {
  if (!SHOTS) return;
  const y = await page.evaluate(() => window.scrollY);
  for (const dark of [false, true]) { await theme(page, dark); await page.waitForTimeout(150); const l = sel ? dela(page).locator(sel).first() : page; await l.screenshot({ path: path.join(SHOTS, name + (dark ? "-dark" : "-light") + ".png") }); }
  await theme(page, false);
  await page.evaluate((v) => window.scrollTo(0, v), y);
};
const TA = '#ew-ask textarea[aria-label="Message about this document"]';
// The chat as the screen shows it
const chat = (page) => inShadow(page, (r) => {
  const b = r.querySelector("#ew-askbody"), chip = r.querySelector("#gc-chip .gc-chip-t"), last = b ? [...b.querySelectorAll("#gc-chat > .msg")].pop() : null, on = r.querySelector(".dp-page .gc-on");
  const cardOf = (c) => ({ id: c.getAttribute("data-draft"), status: c.getAttribute("data-status"), note: (c.querySelector(".gc-note") || {}).textContent || "", badge: (c.querySelector(".gc-st") || {}).textContent || "", text: c.innerText.replace(/\s+/g, " "),
    fresh: (c.querySelector(".gc-new") || {}).innerText || "", chips: [...c.querySelectorAll(".gc-new .dp-tag")].map((x) => x.textContent), was: c.querySelector(".gc-old") ? { open: c.querySelector(".gc-old").open, link: c.querySelector(".gc-old-s").textContent, text: c.querySelector(".gc-was").textContent } : null,
    buttons: [...c.querySelectorAll("button")].map((x) => x.textContent), assumed: [...c.querySelectorAll(".gc-assumed li")].map((x) => x.textContent), mark: (c.querySelector(".gc-assumed .badge") || {}).textContent || "", confirm: [...c.querySelectorAll(".gc-confirm li")].map((x) => x.textContent), say: (c.querySelector(".gc-say") || {}).textContent || "" });
  return { guided: !!r.querySelector("#gc-chat"), tab: (r.querySelector("#ew-tab-chat") || { getAttribute: () => "" }).getAttribute("aria-selected"), chip: chip ? chip.textContent : "", busy: !!r.querySelector(".gc-wait"),
    msgs: b ? [...b.querySelectorAll("#gc-chat > .msg, .chat > .msg")].map((m) => (m.classList.contains("user") ? "user: " : "assistant: ") + m.innerText.replace(/\s+/g, " ")) : [],
    reply: last && last.querySelector(".gc-reply") ? last.querySelector(".gc-reply").textContent : "", q: last && last.querySelector(".gc-q") ? last.querySelector(".gc-q").textContent : "",
    choices: last ? [...last.querySelectorAll(".gc-choice")].map((x) => x.textContent) : [], fixed: last ? [...last.querySelectorAll(".gc-fix")].map((x) => x.textContent) : [],
    cards: b ? [...b.querySelectorAll(".gc-card")].map(cardOf) : [], on: on ? (on.classList.contains("dp-step") ? "step " + (Number(on.getAttribute("data-i")) + 1) : on.classList.contains("dp-sec") ? "section " + on.querySelector(".dp-h").textContent : on.className) : "", marks: r.querySelectorAll(".dp-page .gc-on").length,
    starters: r.querySelector("#ew-starters") && r.querySelector("#ew-starters").getClientRects().length ? [...r.querySelectorAll("#ew-starters .ew-start")].map((x) => x.textContent) : [], cost: (r.querySelector("#gc-cost") || {}).textContent || "",
    hint: (r.querySelector("#ew-chat-hint") || {}).textContent || "", say: (r.querySelector("#gc-say") || {}).textContent || "", left: (r.querySelector("#gc-left") || {}).textContent || "", newChat: !!r.querySelector("#gc-new"), value: (r.querySelector('#ew-ask textarea[aria-label="Message about this document"]') || {}).value || "" };
});

const ATT = 4560, RD = 4561;
const STEP = (id, text, extra = {}) => ({ id, text, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said", ...extra });
const DOC = {
  schema: 2, type: "sop", title: "Closing a matter, the chat", lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close every matter the same way.", scope: "Every matter that ends.", trigger: "The last invoice is paid.", before_you_start: ["Access to Clio", "The closing letter template"],
  steps: [STEP("st1", "Confirm that the last invoice is paid."), STEP("st2", "Send the closing letter to the client."), STEP("st3", "Return the original documents to the client.", { basis: "unknown" }),
    STEP("st4", "Decide whether any money stays in trust.", { attorney_decides: true, role: "Attorney", raci: { Attorney: "R,A" } })],
  decisions: [{ if: "Money is left in trust", then: "Stop and ask the attorney", attorney_decides: true, escalate_to: "Attorney" }],
  timing: "Within five business days of the last invoice.", quality_check: ["The closing letter is in the file"], quality_reviewer_role: "Attorney",
  done_when: "The matter shows as closed.", saved_in: "The closed matters folder", related_links: [{ label: "Closing letter template", url: "CLO-02" }],
};
const others = (b, fields) => JSON.stringify(Object.keys(b).filter((k) => !fields.includes(k)).sort().map((k) => [k, b[k]]));

(async () => {
  const browser = await chromium.launch();
  let s, p, st;
  // Every switch goes back to what it was, whatever happens
  const before = await sql("select key, state from feature_switches");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'document_standard', 'playbook_library', 'document_editor_v2', 'editor_workspace'); select 1");
    await sql("update feature_switches set state = 'off' where key in ('guided_document_chat', 'independent_review', 'independent_review_score'); select 1");
    for (const [bd, name] of [[ATT, "Cleo Chat"], [RD, "Rae Reader"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), 'attorney', 'att_business', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, (select id from people where bd_member_id = ${RD}) rd, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`insert into org_members (org_id, person_id, member_role) values ('${ids.org}', '${ids.rd}', 'member') on conflict do nothing;
      insert into library_roles (org_id, person_id, role, added_by) values ('${ids.org}', '${ids.rd}', 'viewer', '${ids.att}') on conflict do nothing; select 1`);
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    // A new document on every run, so the test can run twice on one database
    const run = Date.now();
    const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
      values ('${ids.org}', '${DOC.title}', 'draft', 1, 100, 'chat${run}', '${ids.att}', 'sop', 'INT', 'INT-${run % 9000 + 600}') returning id`))[0].id;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '${JSON.stringify(DOC).replace(/'/g, "''")}', '${ids.att}'); select 1`);
    const saved = async () => (await sql(`select v.version, v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = '${pb}'`))[0];
    const versions = async () => (await sql(`select count(*)::int n from playbook_versions where playbook_id = '${pb}'`))[0].n;
    const used = async () => (await sql(`select count(*)::int n, coalesce(sum(credits), 0)::int credits from ai_usage where person_id = '${ids.att}'`))[0];
    const lastFocus = async () => (await sql(`select m.meta from document_chat_messages m join document_chats c on c.id = m.chat_id where c.playbook_id = '${pb}' and c.person_id = '${ids.att}' and m.role = 'user' order by m.id desc limit 1`))[0].meta;
    const openDoc = async (who, viewport) => { const o = await open(browser, who || ATT, `&tab=library&pb=${pb}`, viewport); await waitFor(o.page, "Confirm that the last invoice is paid.", 20000); return o; };
    const answered = async (n) => { if (!(await until(async () => { const c = await chat(p); return !c.busy && c.msgs.length >= n; }, 30000))) throw new Error("FAILED: Dela AI did not answer (" + n + " messages expected): " + JSON.stringify((await chat(p)).msgs)); return chat(p); };
    const pick = (name) => dela(p).locator("#gc-chat .gc-choice, #gc-chat .gc-fix", { hasText: name }).last().click();
    const cardBtn = (id, name) => dela(p).locator('.gc-card[data-draft="' + id + '"] button', { hasText: name });

    // ---------- With the switch off the chat is as it was ----------
    s = await openDoc(); p = s.page;
    st = await inShadow(p, (r) => ({ ai: r.querySelectorAll(".gc-sec-b, .gc-step-b, .gc-dec-b, .dp-add-ai, .gc-add, .gc-link").length, starters: [...r.querySelectorAll("#ew-starters .ew-start")].map((x) => x.textContent), cost: !!r.querySelector("#gc-cost"), guided: !!r.querySelector("#gc-chat"), tools: r.querySelectorAll('.dp-step[data-i="1"] .dp-tools button').length }));
    ok(st.ai === 0 && !st.guided && !st.cost && st.tools === 2 && st.starters.join("|") === "Make this more specific|Find what is missing|Add a section", "switch off: no ✦ buttons in the document, a step keeps its two tools and the chat has today's starters: " + JSON.stringify(st));
    await dela(p).locator("#ew-starters .ew-start", { hasText: "Find what is missing" }).click();
    await dela(p).locator("#ew-askbody .msg.assistant").first().waitFor({ timeout: 30000 });
    st = await chat(p);
    ok(!st.guided && st.msgs.length === 2 && st.msgs[0] === "user: Find what is missing" && st.cards.length === 0 && st.chip === "" && (await sql(`select count(*)::int n from document_chats where playbook_id = '${pb}'`))[0].n === 0, "switch off: the chat answers as before and nothing is kept: " + JSON.stringify(st.msgs));
    // A version saved through the page, so the versions compared below all went through the same save
    await dela(p).locator('.dp-sec[data-gc="scope"] .dp-t').first().click();
    await p.keyboard.press("End"); await p.keyboard.type(" Not matters that are only paused.");
    await dela(p).getByRole("button", { name: "Save", exact: true }).first().click();
    ok(await until(async () => (await saved()).version === 2), "the document is saved once through the page (version 2)");
    await s.ctx.close();

    // ---------- Switch on ----------
    await sql("update feature_switches set state = 'everyone' where key = 'guided_document_chat'; select 1");
    s = await openDoc(); p = s.page;
    // The line on what is free comes once the server has said this chat runs on Lawfecta's key
    await until(async () => (await chat(p)).cost !== "", 10000);
    st = await chat(p);
    ok(st.guided && st.hint === "Ask a question or ask for a change." && st.starters.join("|") === "Make this more specific|Find what is missing|Add a section" && st.cost === "Short questions are free. Writing a change uses Dela AI actions." && !st.newChat,
      "switch on: an empty chat has its starters and one line on what is free: " + JSON.stringify({ starters: st.starters, cost: st.cost }));

    // A vague ask: "Which part should I work on?", and no action is used
    let u0 = await used();
    await dela(p).locator("#ew-starters .ew-start", { hasText: "Make this more specific" }).click();
    st = await answered(2);
    ok(st.msgs[0] === "user: Make this more specific" && st.q === "Which part should I work on?" && ["Purpose", "Steps", "Quality check", "You choose for me"].every((c) => st.choices.includes(c)) && st.fixed.join("|") === "I don't know yet|Skip the questions" && st.value === "",
      "a vague ask gets \"Which part should I work on?\" with the sections to click, and the two fixed answers set apart: " + JSON.stringify(st.choices));
    let u1 = await used();
    ok(u1.n === u0.n && u1.credits === u0.credits && st.starters.length === 0, "that question used no Dela AI action, and the starters are gone once the chat has messages");
    await shot(p, "#ew-ask", "ask-part");

    // Clicking a section sets the chip
    await pick("Quality check");
    st = await answered(4);
    ok(st.chip === "Section: Quality check" && st.on === "section Quality check" && st.msgs[2] === "user: Quality check" && st.cards.length === 1 && st.cards[0].fresh.includes("A second person checks the result"), "clicking \"Quality check\" sets the chip, marks that section and Dela AI goes on with it: " + JSON.stringify({ chip: st.chip, on: st.on }));

    // The "x" on the chip returns the chat to the whole document
    await dela(p).locator("#gc-chip .gc-x").click();
    st = await chat(p);
    ok(st.chip === "" && st.marks === 0, "the \"x\" on the chip removes it and the mark on the section");
    await dela(p).locator(TA).fill("Who runs the search?");
    await dela(p).getByRole("button", { name: "Send", exact: true }).click();
    st = await answered(6);
    ok(st.msgs[5] === "assistant: The paralegal runs the search, and the attorney decides." && st.chip === "" && (await lastFocus()).focus.kind === "document", "the next message is about the whole document, and a plain answer shows as text");

    // "New chat" asks first, then clears
    await dela(p).locator("#gc-new").click();
    // "New chat" is in the card's title row, beside "Ask Dela AI" (Stacey 2026-12-13)
    ok((await inShadow(p, (r) => r.querySelector("#ew-ask .ew-askhead #ew-hslot").innerText.replace(/\s+/g, " "))).includes("Clear this chat? Clear it Keep it") && (await chat(p)).msgs.length === 6, "\"New chat\" asks first, in the card's title row");
    await dela(p).locator(".gc-new-yes").click();
    ok(await until(async () => (await chat(p)).msgs.length === 0), "\"Clear it\" empties the chat");
    st = await chat(p);
    ok(st.hint !== "" && st.starters.length === 3 && (await sql(`select count(*)::int n from document_chats where playbook_id = '${pb}' and closed_at is null`))[0].n === 0, "and the chat starts again with its starters");
    // "Clear it" removes what was said, as its words say (AI review of 0.68)
    const keptNow = (await sql(`select (select count(*)::int from document_chat_messages m join document_chats c on c.id = m.chat_id where c.playbook_id = '${pb}' and c.person_id = '${ids.att}') msgs, (select count(*)::int from document_chat_drafts where playbook_id = '${pb}' and person_id = '${ids.att}') drafts`))[0];
    ok(keptNow.msgs === 0 && keptNow.drafts === 0, "\"Clear it\" deletes the messages and the drafts of the chat: " + JSON.stringify(keptNow));
    // A member on their own AI key uses no Dela AI actions: the server says so and the line about actions is not shown
    {
      const o = await openDoc(), q = o.page;
      await q.route("**/playbooks/chat?id=*", async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        const res = await route.fetch(), j = await res.json();
        await route.fulfill({ response: res, json: Object.assign({}, j, { lawfecta_key: false, questions_left: null }) });
      });
      await q.reload();
      await waitFor(q, "Confirm that the last invoice is paid.", 20000);
      const loaded = await until(async () => !(await inShadow(q, (r) => { const b = [...r.querySelectorAll("#ew-askbody .composer button")].filter((x) => x.textContent === "Send")[0]; return !b || b.disabled; })), 15000);
      const own = await chat(q);
      ok(loaded && own.guided && own.starters.length === 3 && own.cost === "", "on the member's own AI key the chat has its starters and no line about Dela AI actions: " + JSON.stringify({ starters: own.starters, cost: own.cost }));
      await o.ctx.close();
    }

    // ---------- ✦ on step 2 ----------
    await center(p, stepSel(1));
    // Step 3 (nobody confirmed it) keeps "✦ Check this step with Dela AI" behind its "Not confirmed yet" line
    await dela(p).locator(stepSel(2) + " .dp-ask-b").click();
    await dela(p).locator(stepSel(1)).hover();
    st = await inShadow(p, (r) => { const tb = r.querySelector('.dp-step[data-i="1"] .dp-tools'), b = tb.querySelectorAll("button"), h = r.querySelector('.dp-sec[data-gc="purpose"]');
      return { first: b[0].textContent, title: b[0].getAttribute("title"), label: b[0].getAttribute("aria-label"), n: b.length, heads: r.querySelectorAll(".dp-page .gc-sec-b").length, secs: r.querySelectorAll(".dp-page .dp-sec").length, hTitle: h.querySelector(".gc-sec-b").getAttribute("title"), hText: h.querySelector(".dp-h").textContent, hWords: h.querySelector(".gc-sec-b").textContent, hOp: getComputedStyle(h.querySelector(".gc-sec-b")).opacity,
        addAi: [...r.querySelectorAll(".dp-add-ai")].map((x) => x.textContent + "@" + x.getAttribute("data-at")), adds: [...r.querySelectorAll(".gc-add")].map((x) => x.textContent), link: [...r.querySelectorAll(".gc-link")].map((x) => x.textContent) }; });
    ok(st.first === "✦" && st.title === "Work on this with Dela AI" && st.label === "Work on this with Dela AI: step 2" && st.n === 3, "a step's first tool is ✦ \"Work on this with Dela AI\": " + JSON.stringify({ first: st.first, n: st.n }));
    ok(st.heads === st.secs && st.hTitle === "Work on this with Dela AI" && st.hText === "Purpose" && st.hWords === "✦ Ask Dela AI" && st.hOp === "1", "every section heading has \"✦ Ask Dela AI\" beside it (always shown), and the heading's words are unchanged: " + st.heads + " of " + st.secs);
    ok(st.addAi.length === 5 && st.addAi[2] === "✦ Add a step with Dela AI@2" && st.adds.join("|") === "✦ Add a trigger with Dela AI|✦ Add a decision with Dela AI|✦ Add a time rule with Dela AI" && st.link.join("|") === "✦ Check this step with Dela AI",
      "\"✦ Add a step with Dela AI\" sits beside each \"+ Add a step\", and the trigger, decision and time rule lists each have theirs: " + JSON.stringify(st.adds));
    await shot(p, ".dp-main", "buttons-in-document");
    u0 = await used();
    await dela(p).locator(stepSel(1) + " .gc-step-b").click();
    st = await answered(1);
    ok(st.tab === "true" && st.chip === "Step 2: Send the closing letter to the client." && st.on === "step 2" && st.marks === 1, "✦ on step 2 opens \"Chat\" with the chip naming step 2 and the step marked: " + JSON.stringify({ chip: st.chip, on: st.on }));
    ok(st.msgs.length === 1 && st.reply === "Step 2: Send the closing letter to the client does not say where this is done." && st.q === "Which screen do you open?" && st.choices.join("|") === "The Trust tab|The Billing tab" && st.fixed.length === 2,
      "Dela AI speaks first: one sentence, one question, the answers to click: " + JSON.stringify({ reply: st.reply, q: st.q, choices: st.choices }));
    u1 = await used();
    ok(u1.credits === u0.credits, "the question is free");
    await shot(p, "#ew-ask", "question");
    await shot(p, null, "chip-and-step");

    // An answer leads to a draft card
    await pick("The Trust tab");
    st = await answered(3);
    let c1 = st.cards[0];
    ok(st.cards.length === 1 && c1.status === "open" && c1.note === "Say where it is done" && c1.fresh.includes("Send the closing letter to the client on the Trust tab.") && ["Paralegal", "Clio", "Where: Clio > Trust", "Handoff: The attorney gets the result"].every((x) => c1.chips.includes(x)),
      "an answer leads to a draft card with the new wording and its role, system, where and handoff as chips: " + JSON.stringify({ note: c1.note, chips: c1.chips }));
    ok(c1.buttons.join("|") === "Add to playbook|Change it" && c1.was && !c1.was.open && c1.was.link === "Show what it replaces" && c1.mark === "" && (await saved()).version === 2, "the card has \"Add to playbook\" and \"Change it\", and nothing is saved yet");
    await shot(p, "#ew-ask", "draft-card");
    await dela(p).locator('.gc-card[data-draft="' + c1.id + '"] .gc-old-s').click();
    await p.waitForTimeout(250);
    st = await chat(p);
    ok(st.cards[0].was.open && st.cards[0].was.link === "Hide what it replaces" && st.cards[0].was.text.includes("Send the closing letter to the client.") && !st.cards[0].was.text.includes("Trust tab"), "\"Show what it replaces\" opens the old wording inside the card: " + st.cards[0].was.text.replace(/\s+/g, " "));
    await shot(p, "#ew-ask", "draft-card-old-open");

    // "Add to playbook": only that step, one version, the page stays, "Undo"
    await center(p, stepSel(1));
    const v0 = await saved(), y0 = await topOf(p, stepSel(1)), w0 = await p.evaluate(() => window.scrollY), n0 = await versions();
    await cardBtn(c1.id, "Add to playbook").click();
    ok(await until(async () => (await chat(p)).cards[0].status === "applied" && (await saved()).version === v0.version + 1), "\"Add to playbook\" saves the draft");
    await p.waitForTimeout(600);
    let v1 = await saved();
    ok(await versions() === n0 + 1 && v1.body.steps[1].text === "Send the closing letter to the client on the Trust tab." && v1.body.steps[1].id === "st2" && v1.body.steps[1].menu_path === "Clio > Trust", "exactly one version is saved, with the new step 2");
    ok(JSON.stringify([v1.body.steps[0], v1.body.steps[2], v1.body.steps[3]]) === JSON.stringify([v0.body.steps[0], v0.body.steps[2], v0.body.steps[3]]) && v1.body.steps.length === 4 && others(v1.body, ["steps"]) === others(v0.body, ["steps"]), "every other step and every section is unchanged");
    st = await chat(p);
    ok(st.cards[0].badge === "Added" && st.cards[0].buttons.join("|") === "Undo" && (await inShadow(p, (r) => r.querySelector('.dp-step[data-i="1"] .dp-step-text').textContent.trim())) === "Send the closing letter to the client on the Trust tab.", "the card reads \"Added\" with \"Undo\", and the page shows the new step 2");
    ok(near(await topOf(p, stepSel(1)), y0) && await p.evaluate(() => window.scrollY) === w0, "the page did not move (step 2 at " + y0 + " then " + await topOf(p, stepSel(1)) + ")");
    await shot(p, "#ew-ask", "added-undo");

    // "Undo": one more version, once
    await cardBtn(c1.id, "Undo").click();
    ok(await until(async () => (await chat(p)).cards[0].status === "undone" && (await saved()).version === v0.version + 2), "\"Undo\" takes the change back");
    await p.waitForTimeout(600);
    let v2 = await saved();
    st = await chat(p);
    ok(await versions() === n0 + 2 && JSON.stringify(v2.body.steps[1]) === JSON.stringify(v0.body.steps[1]) && others(v2.body, ["steps"]) === others(v0.body, ["steps"]), "\"Undo\" restores step 2 with one more version");
    ok(st.cards[0].badge === "Undone" && st.cards[0].buttons.length === 0 && near(await topOf(p, stepSel(1)), y0), "the card reads \"Undone\", \"Undo\" is gone so it cannot be clicked twice, and the page did not move");

    // The part's starters, and "Change it"
    ok(st.starters.join("|") === "Make it more specific|Add what done looks like|Split into smaller steps|Add a step after this|Who should do this?" && st.chip.startsWith("Step 2:"), "with a step in focus the starters are the step's: " + JSON.stringify(st.starters));
    await dela(p).locator("#ew-starters .ew-start", { hasText: "Make it more specific" }).click();
    st = await answered(5);
    const c2 = st.cards[1];
    ok(st.msgs[3] === "user: Make it more specific" && c2 && c2.status === "open" && st.starters.length === 0, "a starter sends its words and leads to a draft; while a draft waits the starters are away");
    await cardBtn(c2.id, "Change it").click();
    st = await inShadow(p, (r) => ({ chg: (r.querySelector("#gc-chg .gc-chip-t") || {}).textContent || "", focus: r.activeElement === r.querySelector('#ew-ask textarea[aria-label="Message about this document"]') }));
    ok(st.chg === "Changing the draft" && st.focus, "\"Change it\" puts the cursor in the message box and says the next message changes the draft");
    await dela(p).locator(TA).fill("Also print the result");
    await dela(p).getByRole("button", { name: "Send", exact: true }).click();
    st = await answered(7);
    ok(st.cards.length === 3 && st.cards[1].status === "replaced" && st.cards[1].badge === "Replaced" && st.cards[1].buttons.length === 0 && st.cards[2].status === "open" && st.cards[2].fresh.includes("on the Trust tab, then print the result.") && (await sql(`select status from document_chat_drafts where id = '${c2.id}'`))[0].status === "replaced",
      "\"Change it\" leads to a new draft, and the old card reads as replaced: " + JSON.stringify(st.cards.map((c) => c.status)));

    // "Skip the questions" yields a draft, with what Dela AI assumed
    await center(p, stepSel(2));
    await dela(p).locator(stepSel(2)).hover();
    await dela(p).locator(stepSel(2) + " .gc-step-b").click();
    st = await answered(8);
    ok(st.chip === "Step 3: Return the original documents to the client." && st.on === "step 3" && st.q === "Which screen do you open?", "✦ on step 3 moves the chat to step 3");
    await pick("Skip the questions");
    st = await answered(10);
    const c3 = st.cards[3];
    ok(c3 && c3.status === "open" && c3.mark === "Dela AI's suggestion" && c3.assumed.join("|") === "The search is run in Clio." && c3.confirm.join("|") === "Check the name of the tab in Clio." && c3.text.includes("Confirm:"), "\"Skip the questions\" yields a draft that marks what Dela AI assumed and lists what to confirm: " + JSON.stringify({ assumed: c3.assumed, confirm: c3.confirm }));
    await shot(p, "#ew-ask", "draft-assumed");

    // ---------- A section heading; a double click on "Add to playbook" ----------
    await inShadow(p, (r) => r.querySelector('.dp-sec[data-gc="purpose"]').scrollIntoView({ block: "center" }));
    await dela(p).locator('.dp-sec[data-gc="purpose"]').hover();
    ok(await until(async () => (await inShadow(p, (r) => getComputedStyle(r.querySelector('.dp-sec[data-gc="purpose"] .gc-sec-b')).opacity)) === "1"), "a section shows its \"✦ Ask Dela AI\"");
    await shot(p, '.dp-sec[data-gc="purpose"]', "heading-button");
    await dela(p).locator('.dp-sec[data-gc="purpose"] .gc-sec-b').click();
    st = await answered(11);
    ok(st.chip === "Section: Purpose" && st.on === "section Purpose" && st.reply === "Purpose does not say where this is done." && st.choices.length === 2, "✦ on the \"Purpose\" heading opens the chat on that section, and Dela AI asks first");
    await pick("The Billing tab");
    st = await answered(13);
    const c4 = st.cards[4];
    ok(c4 && c4.note === "Clearer wording" && c4.fresh.includes("Close every matter the same way, including walk-in clients.") && c4.was.text.includes("Close every matter the same way."), "the draft for a section shows its new words, with the old ones behind \"Show what it replaces\"");
    const v3 = await saved(), n3 = await versions();
    await cardBtn(c4.id, "Add to playbook").dblclick();
    ok(await until(async () => (await chat(p)).cards[4].status === "applied"), "the section draft is added");
    await p.waitForTimeout(800);
    const v4 = await saved();
    ok(await versions() === n3 + 1 && v4.version === v3.version + 1 && v4.body.purpose === "Close every matter the same way, including walk-in clients." && others(v4.body, ["purpose"]) === others(v3.body, ["purpose"]), "a double click on \"Add to playbook\" saves one version, and only the purpose changed");
    ok((await sql(`select count(*)::int n from document_chat_drafts where id = '${c4.id}' and status = 'applied'`))[0].n === 1 && (await chat(p)).cards[4].buttons.join("|") === "Undo", "and the card offers \"Undo\"");

    // ---------- "✦ Add a step with Dela AI" between steps 2 and 3 ----------
    await center(p, stepSel(1));
    await dela(p).locator(stepSel(1)).hover();
    await dela(p).locator('.dp-add-ai[data-at="2"]').click();
    st = await answered(14);
    ok(st.chip.startsWith("Step 2:") && st.reply.startsWith("A new step goes after Step 2") && st.q === "What happens at this point?", "\"✦ Add a step with Dela AI\" after step 2 opens the chat on step 2 and Dela AI asks what happens there");
    await pick("The paralegal tells the attorney");
    st = await answered(16);
    const c5 = st.cards[5];
    ok(c5 && c5.note === "Add a step" && c5.fresh.includes("Tell the attorney the search is done.") && !c5.was, "the draft is one new step, and it replaces nothing");
    await cardBtn(c5.id, "Add to playbook").click();
    ok(await until(async () => (await chat(p)).cards[5].status === "applied"), "the new step is added");
    await p.waitForTimeout(600);
    const v5 = await saved();
    ok(v5.body.steps.length === 5 && v5.body.steps[2].text === "Tell the attorney the search is done." && v5.body.steps.map((x) => x.id).filter((x) => /^st\d$/.test(x)).join(",") === "st1,st2,st3,st4" && JSON.stringify([v5.body.steps[0], v5.body.steps[1], v5.body.steps[3], v5.body.steps[4]]) === JSON.stringify(v4.body.steps),
      "the step sits between the old steps 2 and 3, and the others are unchanged");
    ok(await dela(p).locator(".dp-page .dp-step").count() === 5 && (await inShadow(p, (r) => r.querySelector('.dp-step[data-i="2"] .dp-step-text').textContent.trim())) === "Tell the attorney the search is done.", "and the page shows it as step 3");

    // ---------- After a reload the conversation is still there ----------
    await s.ctx.close();
    s = await openDoc(); p = s.page;
    ok(await until(async () => (await chat(p)).cards.length === 6), "after a reload the conversation is back");
    st = await chat(p);
    ok(st.cards.map((c) => c.status).join(",") === "undone,replaced,open,open,applied,applied" && st.cards[5].buttons.join("|") === "Undo" && st.cards[0].badge === "Undone" && st.msgs.length === 16 && st.chip.startsWith("Step 2:") && st.on === "step 2",
      "each card shows where it stands, and the chat is still about step 2: " + st.cards.map((c) => c.status).join(","));

    // ---------- A draft whose part changed since ----------
    const v6 = await saved();
    await center(p, stepSel(3));
    await dela(p).locator(stepSel(3) + " .dp-step-text").click();
    await p.keyboard.press("Control+End"); await p.keyboard.type(" Use the courier.");
    await cardBtn(c3.id, "Add to playbook").click();
    ok(await until(async () => (await chat(p)).cards[3].status === "stale"), "a draft whose step was changed since is not added");
    st = await chat(p);
    const v7 = await saved();
    ok(st.cards[3].say === "This part changed since Dela AI wrote the draft." && st.cards[3].buttons.join("|") === "Ask Dela AI again" && st.cards[3].badge === "Out of date" && v7.version === v6.version + 1 && v7.body.steps[3].text === "Return the original documents to the client. Use the courier.",
      "what was typed is saved first, and the card says \"This part changed since Dela AI wrote the draft.\" with \"Ask Dela AI again\": " + JSON.stringify(st.cards[3].buttons));
    await shot(p, "#ew-ask", "changed");
    await cardBtn(c3.id, "Ask Dela AI again").click();
    st = await answered(18);
    ok(st.cards.length === 7 && st.cards[6].status === "open" && st.cards[6].fresh.includes("Use the courier on the Trust tab.") && st.chip.startsWith("Step 4: Return the original documents"), "\"Ask Dela AI again\" writes the draft again from the step as it is now");

    // ---------- A checklist row and a review finding open the focused chat ----------
    await dela(p).locator("#ew-tab-checklist").click();
    await dela(p).locator("#ew-askbody .qc-row .ai-btn").first().waitFor({ timeout: 10000 });
    const rowTitle = await inShadow(p, (r) => r.querySelector("#ew-askbody .qc-row .qc-title").textContent);
    ok((await chat(p)).marks === 0, "on another tab the mark on the document is gone");
    await dela(p).locator("#ew-askbody .qc-row .ai-btn").first().click();
    st = await answered(19);
    ok(st.tab === "true" && st.chip.startsWith("Checklist item: ") && st.chip.includes(rowTitle.slice(0, 20)) && st.reply.startsWith("This is about: ") && st.q === "Who approves this?" && st.value === "", "\"Work on this with Dela AI\" on a checklist row opens the chat on that item and Dela AI asks first: " + st.chip);
    ok((await lastFocus()).focus.kind === "check", "the item is the chat's focus");
    await s.ctx.close();
    await sql("update feature_switches set state = 'everyone' where key = 'independent_review'; select 1");
    await sql(`insert into person_review_auto (person_id, auto) values ('${ids.att}', false) on conflict (person_id) do update set auto = false; select 1`);
    s = await openDoc(); p = s.page;
    await dela(p).locator("#ew-tab-review").click();
    await dela(p).locator("#rv-run, #rv-run-top").first().click();
    await dela(p).locator("#ew-askbody .rv-work").first().waitFor({ timeout: 40000 });
    await dela(p).locator("#rv-work-all").click();
    st = await answered(20);
    ok(st.tab === "true" && st.chip.startsWith("Review finding: Approval owner not named") && st.on === "step 1" && st.q === "Who approves this?" && st.value === "", "\"Work through these with Dela AI\" opens the chat on the first blocking finding and its step: " + JSON.stringify({ chip: st.chip, on: st.on }));
    const f = (await lastFocus()).focus;
    ok(f.kind === "finding" && f.step === "st1" && f.text.includes("Approval owner not named"), "the finding and its step are the chat's focus");
    await sql("update feature_switches set state = 'off' where key = 'independent_review'; select 1");
    await s.ctx.close();

    // ---------- A reader gets answers only ----------
    s = await openDoc(RD); p = s.page;
    if (!(await dela(p).locator("#ew-ask").count())) await dela(p).locator("#ew-t-ask").first().click();
    st = await inShadow(p, (r) => ({ ai: r.querySelectorAll(".gc-sec-b, .gc-step-b, .gc-dec-b, .dp-add-ai, .gc-add, .gc-link").length, ro: r.querySelector(".dp-page").classList.contains("ro") }));
    let rc = await chat(p);
    ok(st.ro && st.ai === 0 && rc.guided && rc.starters.length === 0 && rc.hint === "Ask a question about this document." && rc.cards.length === 0, "a reader sees no ✦ buttons and no starters: " + JSON.stringify(st));
    await dela(p).locator(TA).fill("Make step 2 more specific");
    await dela(p).getByRole("button", { name: "Send", exact: true }).click();
    rc = await answered(2);
    ok(rc.msgs[1] === "assistant: The paralegal runs the search, and the attorney decides." && rc.cards.length === 0 && (await inShadow(p, (r) => r.querySelectorAll(".gc-add, .gc-choice, .gc-fix").length)) === 0, "a reader gets an answer in words, and no \"Add to playbook\"");
    await s.ctx.close();

    // ---------- A phone (390 wide): the sheet ----------
    s = await openDoc(ATT, { width: 390, height: 780 }); p = s.page;
    const fits = () => inShadow(p, (r) => { const a = r.querySelector("#ew-ask"), b = r.querySelector("#ew-askbody"), wide = [...a.querySelectorAll(".gc-card, .gc-chip, .gc-choices, .gc-acts, .composer, .gc-turn")].filter((x) => x.getClientRects().length && (x.getBoundingClientRect().right > window.innerWidth + 1 || x.getBoundingClientRect().left < -1)).map((x) => x.className);
      return { page: document.documentElement.scrollWidth <= window.innerWidth + 1, body: b.scrollWidth <= b.clientWidth + 1, wide: wide, sheet: Math.round(a.getBoundingClientRect().width) }; });
    st = await inShadow(p, (r) => ({ secOp: getComputedStyle(r.querySelector(".dp-page .gc-sec-b")).opacity, stepOp: getComputedStyle(r.querySelector('.dp-step[data-i="0"] .dp-tools')).opacity, sheet: !!r.querySelector("#ew-ask") }));
    ok(st.secOp === "1" && st.stepOp === "1" && !st.sheet, "on a phone the ✦ buttons always show");
    await inShadow(p, (r) => r.querySelector('.dp-step[data-i="1"]').scrollIntoView({ block: "center" }));
    await dela(p).locator(stepSel(1) + " .gc-step-b").click();
    st = await answered(21);
    ok(st.chip.startsWith("Step 2:") && st.choices.length === 2 && await dela(p).locator("#ew-grid.phone > #ew-ask").count() === 1, "✦ on a step opens the \"Ask Dela AI\" sheet with the chip and the answers to click");
    let fit = await fits();
    ok(fit.page && fit.body && fit.wide.length === 0 && fit.sheet === 390, "the chip, the choices and the cards fit a 390 wide screen without sideways scroll: " + JSON.stringify(fit));
    await shot(p, null, "phone-question");
    await pick("The Billing tab");
    st = await answered(23);
    fit = await fits();
    ok(st.cards[st.cards.length - 1].status === "open" && fit.page && fit.body && fit.wide.length === 0, "and so does the draft card with its two buttons: " + JSON.stringify(fit));
    st = await inShadow(p, (r) => { const send = [...r.querySelectorAll("#ew-askbody .composer button")].filter((b) => b.textContent === "Send")[0].getBoundingClientRect(); return { send: send.bottom <= window.innerHeight + 1 && send.top > 0 }; });
    ok(st.send, "\"Send\" stays on the screen");
    await shot(p, null, "phone-card");
    await s.ctx.close();

    console.log("\nAll " + passed + " checks passed.");
  } finally {
    for (const b of before) await sql("update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; select 1").catch(() => {});
    if (s) await s.ctx.close().catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
