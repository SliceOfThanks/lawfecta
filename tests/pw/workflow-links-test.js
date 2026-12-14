// Browser test of step 126 (docs/briefs/step-126-workflow-links.md): a Workflow's "Start and end points" links it to
// what starts it and what comes next. "Starts when" is a list of triggers (something happens, or another Library
// document or one of its stages is finished), "Finished when" stays a sentence, and "Next after this is done" names the
// documents to follow. Each link shows on the other document too. Behind the switch workflow_links.
// Real widgets, api and database (tests/pw/server.ts).
// Needs tools/dbtest.sh, then tests/pw/server.ts.   node tests/pw/workflow-links-test.js   (BASE picks the server; SHOTS,
// when set, is a folder that gets pictures of the section)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }

async function open(browser, uid, query, size, theme) {
  const ctx = await browser.newContext({ viewport: size || { width: 1500, height: 950 }, colorScheme: theme || "light" });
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
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2000));
}
const btn = (page, name) => dela(page).getByRole("button", { name, exact: true }).first();
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const flat = (s) => String(s || "").replace(/\s+/g, " ").trim();
// The section as the page shows it
const flow = (page) => inShadow(page, (r) => {
  const f = r.querySelector("#dp-flow");
  if (!f) return null;
  const t = (e) => (e ? e.innerText.replace(/\s+/g, " ").trim() : "");
  return {
    labels: [].map.call(f.querySelectorAll(":scope > .dp-pair > .dp-pair-l"), (x) => x.textContent),
    chain: t(f.querySelector("#dl-chain")), chainBold: t(f.querySelector("#dl-chain b")),
    triggers: [].map.call(f.querySelectorAll("#dp-triggers .tg-card"), (c) => ({ kind: c.getAttribute("data-kind"), doc: c.getAttribute("data-doc"), text: t(c.querySelector(".tg-line") || c.querySelector(".dp-t")), value: c.querySelector("select") ? c.querySelector("select").value : null })),
    after: [].map.call(f.querySelectorAll(".wl-after-rows .dl-row"), (x) => ({ doc: x.getAttribute("data-doc"), text: t(x) })),
    next: [].map.call(f.querySelectorAll("#dp-next .dl-row"), (x) => ({ doc: x.getAttribute("data-doc"), text: t(x), theirs: x.classList.contains("dl-theirs"), remove: !!x.querySelector(".dl-x"), href: (x.querySelector("a") || {}).href || "", target: (x.querySelector("a") || { getAttribute: () => "" }).getAttribute("target") })),
    hint: t(f.querySelector(".tg-hint")), nextHint: t(f.querySelector("#dp-next .dl-hint")), addNext: !!f.querySelector(".wl-add"), addTrigger: !!f.querySelector(".tg-add"),
    controls: f.querySelectorAll("button, select, input, [contenteditable=true]").length,
  };
});
const options = (page) => inShadow(page, (r) => [].map.call(r.querySelectorAll(".dk .dk-opt"), (x) => ({ text: x.innerText.replace(/\s+/g, " ").trim(), doc: x.getAttribute("data-doc") })));
// Type into the open picker and wait for the list that answers those words: until "want" holds (or 10 seconds), and
// never less than the picker's own pause after typing
async function search(page, words, want) {
  await dela(page).locator(".dk .dk-in").fill(words);
  await page.waitForTimeout(400);
  const end = Date.now() + 10000;
  let op = await options(page);
  while (Date.now() < end && !(want ? want(op) : op.length)) { await page.waitForTimeout(200); op = await options(page); }
  return op;
}

const ATT = 7126, OTHER = 7127;
const STAGE = (id, stage, text, extra = {}) => ({ id, stage, text, role: "Paralegal", raci: {}, handoff: "", target_time: "", basis: "said", ...extra });
const WF = (title, more = {}) => ({ schema: 2, type: "workflow", title, lifecycle: "INT", owner_role: "Attorney", process_owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  start_point: "A consult is booked.", end_point: "The intake form is complete.", steps: [STAGE("w1", "Book", "Book the consult."), STAGE("w2", "Form", "Send the intake form."), STAGE("w3", "Check", "Check the form.")],
  decisions: [], related_links: [], ...more });
const SOP = (title, more = {}) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Do this work the same way every time.", scope: "Every matter.", trigger: "The work is asked for.", before_you_start: [], steps: [{ id: "s1", text: "Open the matter.", role: "Paralegal" }, { id: "s2", text: "Send the engagement letter.", role: "Paralegal" }],
  decisions: [], timing: "", quality_check: [], done_when: "Done.", related_links: [], ...more });

(async () => {
  const browser = await chromium.launch();
  let s, p, tgMaxBefore = null;
  const keys = "('document_standard', 'playbook_library', 'document_editor_v2', 'editor_workspace', 'workflow_links')";
  const before = await sql("select key, state from feature_switches where key in " + keys);
  try {
    ok(before.some((b) => b.key === "workflow_links"), "the switch workflow_links exists (migration 0440)");
    await sql("update feature_switches set state = 'everyone' where key in " + keys + " and key <> 'workflow_links'; update feature_switches set state = 'off' where key = 'workflow_links'; select 1");
    for (const m of [ATT, OTHER]) await sql(`insert into people (bd_member_id, display_name, email) values (${m}, 'Member ${m}', '${m}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${m}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${m}, 'access' where not exists (select 1 from access_list where bd_member_id = ${m} and channel = 'access' and revoked_at is null); select 1`);
    const run = Date.now(), tag = String(run % 100000), n0 = run % 800 + 100;
    const who = async (m) => (await sql(`select (select id from people where bd_member_id = ${m}) att, dela_side_org((select id from people where bd_member_id = ${m}), 'attorney') org`))[0];
    const me = await who(ATT), them = await who(OTHER);
    let made = 0;
    const make = async (ids, body) => {
      const code = "INT-" + (n0 + made++);
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
        values ('${ids.org}', '${body.title}', 'draft', 1, 100, 'wl${run}-${made}', '${ids.att}', '${body.type}', 'INT', '${code}') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, '${JSON.stringify(body).replace(/'/g, "''")}', '${ids.att}'); select 1`);
      return { id, code, title: body.title };
    };
    const saved = async (id) => (await sql(`select v.version, v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = '${id}'`))[0];
    const A = await make(me, WF("Consult intake " + tag));
    const B = await make(me, WF("Matter opening " + tag, { start_point: "" }));
    const C = await make(me, SOP("Engagement letter " + tag));
    const D = await make(me, WF("Welcome call " + tag));
    const X = await make(them, WF("Elsewhere hidden flow " + tag));
    const url = (d) => `&tab=library&pb=${d.id}`;
    const save = async (d, least) => { await btn(p, "Save").click(); let sv = await saved(d.id); for (let i = 0; i < 40 && sv.version < least; i++) { await p.waitForTimeout(250); sv = await saved(d.id); } return sv; };
    const reopen = async (d, sel, size, theme) => { if (s) await s.ctx.close(); s = await open(browser, ATT, url(d), size, theme); p = s.page; await waitFor(p, d.title, 20000); await dela(p).locator(sel || "#dp-flow").waitFor({ timeout: 20000 }); await p.waitForTimeout(500); };
    const shot = async (name) => { if (!SHOTS) return; await inShadow(p, (r) => r.querySelector("#dp-flow").scrollIntoView({ block: "center" })); await p.waitForTimeout(250); await p.screenshot({ path: path.join(SHOTS, name + ".png") }); };

    // ---------- Switch off: the section is as it was ----------
    await reopen(A, ".dp-page");
    let old = await inShadow(p, (r) => ({ flow: !!r.querySelector("#dp-flow"), heads: [].map.call(r.querySelectorAll(".dp-page .dp-h"), (x) => x.textContent), labels: [].map.call(r.querySelectorAll(".dp-pair-l"), (x) => x.textContent) }));
    ok(!old.flow && old.heads.includes("Start and end points") && old.labels.includes("Starts when") && old.labels.includes("Finished when") && !old.labels.includes("Next after this is done"), "with the switch off a Workflow keeps the two typed lines: " + JSON.stringify(old.labels));

    // ---------- Switch on: an older Workflow ----------
    await sql("update feature_switches set state = 'everyone' where key = 'workflow_links'; select 1");
    await reopen(A);
    let f = await flow(p);
    ok(f.labels.join("|") === "Starts when|Finished when|Next after this is done", "the section has \"Starts when\", \"Finished when\" and \"Next after this is done\": " + JSON.stringify(f.labels));
    ok(f.triggers.length === 1 && f.triggers[0].kind === "event" && f.triggers[0].text === "A consult is booked." && f.hint.startsWith("What starts this workflow"), "the typed \"Starts when\" of an older Workflow is its first trigger: " + JSON.stringify(f.triggers));
    ok(f.addTrigger && f.addNext && !f.next.length && !f.chain && f.nextHint.startsWith("Optional."), "\"+ Add a trigger\" and \"+ Add the next document\" are there, nothing is linked yet and there is no chain line");
    await shot("01-older-workflow");

    // ---------- Starts when: another document is finished ----------
    await btn(p, "+ Add a trigger").click();
    ok((await inShadow(p, (r) => [].map.call(r.querySelectorAll(".tg-choose button"), (b) => b.textContent))).join("|") === "Something happens|Another document is finished|Cancel", "\"+ Add a trigger\" offers \"Something happens\" and \"Another document is finished\"");
    await btn(p, "Another document is finished").click();
    await dela(p).locator(".dk .dk-in").waitFor();
    let op = await search(p, "elsewhere", (o) => o.some((x) => x.text.startsWith("Create")));
    ok(!op.some((o) => o.doc === X.id) && !op.some((o) => o.text.includes("Elsewhere hidden")), "a document of another firm is never offered: " + JSON.stringify(op));
    op = await search(p, "", (o) => [B, C, D].every((d) => o.some((x) => x.doc === d.id)));
    ok(!op.some((o) => o.doc === A.id) && [B, C, D].every((d) => op.some((o) => o.doc === d.id)), "the list holds this firm's other documents of every type, never the open one");
    op = await search(p, "ngagement letter " + tag, (o) => o.length === 1 && o[0].doc === C.id);
    ok(op.length === 1 && op[0].doc === C.id, "typing part of a title finds the SOP");
    await dela(p).locator('.dk-opt[data-doc="' + C.id + '"]').evaluate((el) => el.click());
    await dela(p).locator('#dp-triggers .tg-card[data-doc="' + C.id + '"] select:not([disabled])').waitFor();
    f = await flow(p);
    ok(f.triggers.length === 2 && f.triggers[1].kind === "document" && f.triggers[1].doc === C.id && f.triggers[1].text === "When " + C.title + " (" + C.code + ") is completed." && f.triggers[1].value === "", "the SOP is the second trigger, the whole document by default: " + JSON.stringify(f.triggers[1]));
    ok(f.chain === C.title + " → then " + A.title && f.chainBold === A.title, "the chain line shows the SOP, then this workflow in bold: " + f.chain);
    let sv = await save(A, 2);
    ok(sv.version === 2 && sv.body.triggers.length === 2 && sv.body.triggers[1].doc === C.id && sv.body.start_point === "A consult is booked.; or " + C.title + " (" + C.code + ") is completed.", "saved: the list, and \"Starts when\" in words for exports and Dela AI: " + sv.body.start_point);
    // One step of it
    const sel = dela(p).locator('#dp-triggers .tg-card[data-doc="' + C.id + '"] select');
    ok((await sel.locator("option").allTextContents()).join("|") === "The whole document is completed|Step 1: Open the matter.|Step 2: Send the engagement letter.", "the box offers the whole document or one of its steps");
    await sel.selectOption({ label: "Step 2: Send the engagement letter." });
    sv = await save(A, 3);
    ok(sv.body.triggers[1].step === "s2" && sv.body.start_point === "A consult is booked.; or Step 2, Send the engagement letter, of " + C.title + " (" + C.code + ") is done.", "one step of it can start the workflow: " + sv.body.start_point);

    // ---------- Next after this is done ----------
    await btn(p, "+ Add the next document").click();
    await dela(p).locator(".dk .dk-in").waitFor();
    op = await search(p, "atter opening " + tag, (o) => o.length === 1 && o[0].doc === B.id);
    ok(op.length === 1 && op[0].doc === B.id && op[0].text.includes("Workflow"), "the next document is found by part of its title: " + JSON.stringify(op));
    await dela(p).locator('.dk-opt[data-doc="' + B.id + '"]').evaluate((el) => el.click());
    await dela(p).locator('#dp-next .dl-row[data-doc="' + B.id + '"]').waitFor();
    f = await flow(p);
    ok(f.next.length === 1 && f.next[0].doc === B.id && f.next[0].text.includes(B.title) && f.next[0].text.includes(B.code) && f.next[0].remove && f.next[0].href.includes("pb=" + B.id) && f.next[0].target === "_blank", "one click adds it as a row that opens it in a new tab: " + JSON.stringify(f.next));
    ok(f.chain === C.title + " → then " + A.title + " → then " + B.title, "the chain line now runs to the next document: " + f.chain);
    // The same document again
    await btn(p, "+ Add the next document").click();
    await dela(p).locator(".dk .dk-in").waitFor();
    await search(p, "atter opening " + tag, (o) => o.some((x) => x.doc === B.id));
    await dela(p).locator('.dk-opt[data-doc="' + B.id + '"]').evaluate((el) => el.click());
    await waitFor(p, "That document is already under \"Next after this is done\".");
    ok((await flow(p)).next.length === 1, "the same document is not added twice");
    await btn(p, "Cancel").click();
    sv = await save(A, 4);
    const nx = sv.body.related_links.filter((l) => l.kind === "next");
    ok(nx.length === 1 && nx[0].doc === B.id && nx[0].label === B.title, "saved as a link of the kind \"next\": " + JSON.stringify(sv.body.related_links));
    await shot("02-linked");

    // ---------- The other side ----------
    await reopen(B);
    f = await flow(p);
    ok(f.after.length === 1 && f.after[0].doc === A.id && f.after[0].text === "Comes after Workflow " + A.title + " " + A.code + " Draft Set in " + A.title, "the next workflow says it comes after this one, and where that was set: " + JSON.stringify(f.after));
    ok(f.chain === A.title + " → then " + B.title && !f.triggers.some((g) => g.kind === "document"), "its chain line starts with the first workflow, and it gets no trigger of its own: " + f.chain);
    await reopen(C, "#dp-related");
    const starts = await inShadow(p, (r) => { const x = r.querySelector("#dl-starts"); return x ? x.innerText.replace(/\s+/g, " ").trim() : ""; });
    ok(starts === "This document starts: " + A.title + " (when step 2 is done)", "the SOP says which workflow it starts: " + starts);
    // A Workflow that starts when this one is done shows under "Next after this is done"
    const dBody = WF(D.title, { start_point: "", triggers: [{ id: "g1", kind: "document", doc: A.id, step: "", title: A.title, code: A.code }] });
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${D.id}', 2, '${JSON.stringify(dBody).replace(/'/g, "''")}', '${me.att}'); update playbooks set current_version = 2 where id = '${D.id}'; select 1`);
    await reopen(A);
    f = await flow(p);
    const th = f.next.filter((x) => x.theirs);
    ok(th.length === 1 && th[0].doc === D.id && th[0].text === "Workflow " + D.title + " " + D.code + " Draft starts when this is done Set in " + D.title && !th[0].remove, "a workflow whose trigger is this one shows under \"Next after this is done\", read only: " + JSON.stringify(th));
    ok(f.chain === C.title + " → then " + A.title + " → then " + B.title + ", " + D.title, "the chain line names both next documents: " + f.chain);

    // ---------- Remove asks first ----------
    const rm = "Remove \"" + B.title + "\" from Next after this is done";
    await btn(p, rm).click();
    ok((await flow(p)).next.filter((x) => !x.theirs).length === 1, "the first click asks \"Remove?\" and removes nothing");
    await btn(p, rm).click();
    sv = await save(A, 5);
    ok(!sv.body.related_links.some((l) => l.kind === "next") && (await flow(p)).next.filter((x) => !x.theirs).length === 0, "the second click removes it, and the save keeps it out");
    // Every trigger taken out empties "Starts when"
    for (let i = 0; i < 2; i++) { const b = dela(p).locator("#dp-triggers .dl-x").first(); await b.click(); await dela(p).locator("#dp-triggers .dl-x").first().click(); await p.waitForTimeout(200); }
    sv = await save(A, 6);
    ok(sv.body.triggers.length === 0 && sv.body.start_point === "", "with every trigger removed, \"Starts when\" is empty: " + JSON.stringify(sv.body.triggers));

    // ---------- The trigger limit (documents.triggers.max) ----------
    // At the limit the page says so instead of offering "+ Add a trigger", so no trigger is dropped on save. The
    // number comes from the setting: 2 here, put back at the end.
    tgMaxBefore = (await sql(`select value::text v from settings where key = 'documents.triggers.max'`))[0].v;
    await sql(`update settings set value = '2'::jsonb where key = 'documents.triggers.max'; select 1`);
    const fullBody = WF(A.title, { start_point: "A consult is booked.; or A retainer is signed.", triggers: [{ id: "g1", kind: "event", text: "A consult is booked." }, { id: "g2", kind: "event", text: "A retainer is signed." }] });
    const fv = (await saved(A.id)).version + 1;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${A.id}', ${fv}, '${JSON.stringify(fullBody).replace(/'/g, "''")}', '${me.att}'); update playbooks set current_version = ${fv} where id = '${A.id}'; select 1`);
    await reopen(A);
    f = await flow(p);
    const full = await inShadow(p, (r) => { const x = r.querySelector("#dp-triggers .tg-full"); return x ? x.innerText.trim() : ""; });
    ok(f.triggers.length === 2 && !f.addTrigger && full === "This workflow has the most triggers it can have (2). Remove one to add another.", "at the limit there is no \"+ Add a trigger\", and the page says why: " + full);
    await dela(p).locator("#dp-triggers .dl-x").first().click(); await dela(p).locator("#dp-triggers .dl-x").first().click(); await p.waitForTimeout(200);
    f = await flow(p);
    ok(f.triggers.length === 1 && f.addTrigger && !(await inShadow(p, (r) => !!r.querySelector("#dp-triggers .tg-full"))), "with one removed, \"+ Add a trigger\" is back");
    await sql(`update settings set value = '${tgMaxBefore}'::jsonb where key = 'documents.triggers.max'; select 1`); tgMaxBefore = null;

    // ---------- A trigger whose step was taken out of the other document ----------
    const lostBody = WF(A.title, { start_point: "", triggers: [{ id: "g1", kind: "document", doc: C.id, step: "s-gone", title: C.title, code: C.code, step_no: 9, step_text: "A step that was removed." }] });
    const lv = (await saved(A.id)).version + 1;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${A.id}', ${lv}, '${JSON.stringify(lostBody).replace(/'/g, "''")}', '${me.att}'); update playbooks set current_version = ${lv} where id = '${A.id}'; select 1`);
    await reopen(A);
    await p.waitForTimeout(800);
    f = await flow(p);
    const lost = await inShadow(p, (r) => { const c = r.querySelector("#dp-triggers .tg-card[data-kind=document]"); return c ? { bad: c.classList.contains("bad"), warn: (c.querySelector(".tg-warn") || {}).textContent || "", pick: c.querySelector("select") ? c.querySelector("select").selectedOptions[0].textContent : "" } : null; });
    ok(lost && lost.bad && lost.warn === "This step no longer exists. Pick another." && lost.pick === "Pick another step" && f.triggers[0].text.startsWith("When a step of " + C.title), "a trigger whose step was removed says so and asks for another: " + JSON.stringify(lost) + " " + f.triggers[0].text);

    // ---------- "Create" from the next-document search ----------
    const newTitle = "Fee schedule " + tag;
    await btn(p, "+ Add the next document").click();
    await dela(p).locator(".dk .dk-in").waitFor();
    op = await search(p, newTitle, (o) => o.some((x) => x.text === "Create \"" + newTitle + "\" as a new draft"));
    ok(op.some((x) => x.text === "Create \"" + newTitle + "\" as a new draft"), "a title not in the Library offers to create it: " + JSON.stringify(op));
    await dela(p).locator(".dk .dk-new").evaluate((el) => el.click());
    await waitFor(p, "Draft created and linked. Open it to fill it in.");
    const drafted = (await sql(`select id, status from playbooks where title = '${newTitle.replace(/'/g, "''")}'`))[0];
    f = await flow(p);
    ok(drafted && f.next.some((x) => x.doc === drafted.id && x.text.includes(newTitle)), "the new draft is drafted and listed under \"Next after this is done\": " + JSON.stringify(f.next));

    // ---------- The reading view ----------
    await sql(`update playbooks set status = 'archived' where id = '${D.id}'; select 1`);
    await sql(`update playbooks set status = 'archived' where id = '${A.id}'; select 1`);
    const aBody = WF(A.title, { triggers: [{ id: "g1", kind: "event", text: "A consult is booked." }, { id: "g2", kind: "document", doc: C.id, step: "", title: C.title, code: C.code }], related_links: [{ label: B.title, url: "", kind: "next", doc: B.id }] });
    const v = (await saved(A.id)).version + 1;
    await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${A.id}', ${v}, '${JSON.stringify(aBody).replace(/'/g, "''")}', '${me.att}'); update playbooks set current_version = ${v} where id = '${A.id}'; select 1`);
    await reopen(A);
    f = await flow(p);
    ok(!f.next.some((x) => x.doc === D.id) && !f.chain.includes(D.title), "an archived workflow that starts after this one is no longer named: " + f.chain);
    const ro = await inShadow(p, (r) => r.querySelector(".dp-page").classList.contains("ro"));
    ok(ro && f.controls === 0 && f.triggers.length === 2 && f.triggers[1].text === "When " + C.title + " (" + C.code + ") is completed." && f.next.length === 1 && f.next[0].doc === B.id, "in the reading view the triggers and the next document read as text and links, with nothing to change: " + JSON.stringify(f));
    await shot("03-reading");
    // An archived next document stays listed, with no link, as "No longer available"
    await sql(`update playbooks set status = 'archived' where id = '${B.id}'; select 1`);
    await reopen(A);
    const gone = await inShadow(p, (r) => [].map.call(r.querySelectorAll("#dp-next .dl-row"), (x) => ({ text: [].map.call(x.querySelectorAll(".dl-title, .badge"), (y) => y.textContent.trim()).join(" "), link: !!x.querySelector("a") })));
    ok(gone.length === 1 && gone[0].text === B.title + " No longer available" && !gone[0].link, "an archived next document reads \"No longer available\", with no link: " + JSON.stringify(gone));
    console.log("\nALL " + passed + " CHECKS PASSED");
  } catch (e) {
    console.error(e.message || e);
    process.exitCode = 1;
  } finally {
    if (tgMaxBefore) await sql(`update settings set value = '${tgMaxBefore}'::jsonb where key = 'documents.triggers.max'; select 1`).catch(() => {});
    await sql(before.map((b) => "update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; ").join("") + "select 1").catch(() => {});
    if (s) await s.ctx.close().catch(() => {});
    await browser.close();
  }
})();
