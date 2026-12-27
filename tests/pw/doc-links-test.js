// Browser test of plan sections X and Z (step 119h): "Related documents and links" and the list of triggers on the
// document page, with the Library document picker both use. A document from the Library is found by typing part of
// its title and linked with one click; the other document shows the link from its side; a trigger can be another
// document or one step of it. Real widgets, api and database (tests/pw/server.ts).
// Needs tools/dbtest.sh, then tests/pw/server.ts.   node tests/pw/doc-links-test.js   (BASE picks the server; SHOTS,
// when set, is a folder that gets pictures of both sections)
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
  // On the context, so a document opened in a new tab gets the same files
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
const topOf = (page, sel) => inShadow(page, (r, s) => { const e = r.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top * 10) / 10 : null; }, sel);
const center = (page, sel) => inShadow(page, (r, s) => { r.querySelector(s).scrollIntoView({ block: "center" }); return window.scrollY; }, sel);
const markPage = (page) => inShadow(page, (r) => { r.querySelector(".dp-page").setAttribute("data-same", "1"); });
const samePage = (page) => inShadow(page, (r) => { const e = r.querySelector(".dp-page"); return !!e && e.getAttribute("data-same") === "1"; });
const near = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 2;
// One group of "Related documents and links" as the page shows it
const group = (page, kind) => inShadow(page, (r, k) => {
  const g = r.querySelector('#dp-related .dl-group[data-kind="' + k + '"]');
  if (!g) return null;
  return { title: g.querySelector("h3").textContent, hint: (g.querySelector(".dl-hint") || {}).textContent || "", add: !!g.querySelector(".dl-add"),
    rows: [].map.call(g.querySelectorAll(".dl-row"), (x) => ({ text: x.innerText.replace(/\s+/g, " ").trim(), doc: x.getAttribute("data-doc"), href: (x.querySelector("a") || {}).href || "", target: (x.querySelector("a") || { getAttribute: () => "" }).getAttribute("target"),
      remove: !!x.querySelector(".dl-x"), theirs: x.classList.contains("dl-theirs"), from: (x.querySelector(".dl-from") || {}).textContent || "" })) };
}, kind);
const chain = (page) => inShadow(page, (r) => { const c = r.querySelector("#dl-chain"); return c ? { text: c.innerText.replace(/\s+/g, " ").trim(), bold: c.querySelector("b").textContent, links: [].map.call(c.querySelectorAll("a"), (a) => ({ text: a.textContent, href: a.href })) } : null; });
const triggers = (page) => inShadow(page, (r) => [].map.call(r.querySelectorAll("#dp-triggers .tg-card"), (c) => {
  const sel = c.querySelector("select");
  return { kind: c.getAttribute("data-kind"), text: (c.querySelector(".tg-line") || c.querySelector(".dp-t")).innerText.replace(/\s+/g, " ").trim(), bold: [].map.call(c.querySelectorAll(".tg-line b"), (b) => b.textContent),
    href: (c.querySelector(".tg-line a") || {}).href || "", value: sel ? sel.value : null, options: sel ? [].map.call(sel.options, (o) => o.textContent) : [], remove: !!c.querySelector(".dl-x") };
}));
const options = (page) => inShadow(page, (r) => [].map.call(r.querySelectorAll(".dk .dk-opt"), (x) => ({ text: x.innerText.replace(/\s+/g, " ").trim(), doc: x.getAttribute("data-doc"), on: x.classList.contains("on") })));
// Type into the open picker and wait for the list that answers those words
async function search(page, words) {
  await dela(page).locator(".dk .dk-in").fill(words);
  await page.waitForTimeout(900);
  return options(page);
}

const ATT = 4480, OTHER = 4481;
const STEP = (id, text, extra = {}) => ({ id, text, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" }, basis: "said", ...extra });
const BODY = (title, more = {}) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Do this work the same way every time.", scope: "Every matter.", trigger: "The work is asked for.", before_you_start: ["Access to Clio"],
  steps: [STEP("s1", "Open the matter in Clio."), STEP("s2", "Do the work.")], decisions: [], timing: "Within five business days.", quality_check: ["It is in the file"], quality_reviewer_role: "Attorney",
  done_when: "The work is done.", saved_in: "The matter folder", related_links: [], ...more });

(async () => {
  const browser = await chromium.launch();
  let s, p;
  // Step 135: the lock (current_format_lock) is on too, as on the site, so every save in this test passes it
  const keys = "('document_standard', 'playbook_library', 'document_editor_v2', 'editor_workspace', 'current_format_lock')";
  // The saved-documents limit of Attorney Free, set the way the admin area sets it
  let planLimit;
  const setLimit = async (n) => {
    await sql(`insert into people (bd_member_id, display_name, email) values (4483, 'Staff 4483', '4483@test.invalid') on conflict (bd_member_id) do nothing;
      insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = 4483 and not exists (select 1 from staff_roles x where x.person_id = people.id and x.role = 'owner'); select 1`);
    const d = (await sql(`select dela_admin_plan_draft((select id from people where bd_member_id = 4483), 'att_free', '${JSON.stringify({ features: { "att.playbooks_saved": { enabled: true, limit: n } } })}') r`))[0].r;
    await sql(`select dela_admin_plan_approve((select id from people where bd_member_id = 4483), ${d.version_id}); select 1`);
  };
  const before = await sql("select key, state from feature_switches where key in " + keys + " or key = 'usage_limits_enforced'");
  try {
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    for (const m of [ATT, OTHER]) await sql(`insert into people (bd_member_id, display_name, email) values (${m}, 'Member ${m}', '${m}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${m}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${m}, 'access' where not exists (select 1 from access_list where bd_member_id = ${m} and channel = 'access' and revoked_at is null); select 1`);
    // New documents on every run, so the test can run twice on one database
    const run = Date.now(), tag = String(run % 100000), n0 = run % 800 + 100;
    const who = async (m) => (await sql(`select (select id from people where bd_member_id = ${m}) att, dela_side_org((select id from people where bd_member_id = ${m}), 'attorney') org`))[0];
    const me = await who(ATT), them = await who(OTHER);
    let made = 0;
    const make = async (ids, body) => {
      const code = "INT-" + (n0 + made++);
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, doc_id)
        values ('${ids.org}', '${body.title}', 'draft', 1, 100, 'links${run}-${made}', '${ids.att}', 'sop', 'INT', '${code}') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, '${JSON.stringify(body).replace(/'/g, "''")}', '${ids.att}'); select 1`);
      return { id, code, title: body.title };
    };
    const saved = async (id) => (await sql(`select v.version, v.body from playbook_versions v join playbooks p on p.id = v.playbook_id and p.current_version = v.version where p.id = '${id}'`))[0];
    // The other document changed: a new version, as a save makes
    const newVersion = async (id, body) => { const v = (await saved(id)).version + 1; await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', ${v}, '${JSON.stringify(body).replace(/'/g, "''")}', '${me.att}'); update playbooks set current_version = ${v} where id = '${id}'; select 1`); };
    const billSteps = [STEP("b1", "Check the time entries."), STEP("b2", "Draft the invoice."), STEP("b3", "Get the attorney's approval.", { attorney_decides: true }), STEP("b4", "Send the invoice to the client."), STEP("b5", "Record the payment."), STEP("b6", "Send the final invoice.")];
    const A = await make(me, BODY("Close a matter " + tag, { trigger: "The final invoice is paid.", related_links: [{ label: "Closing letter template", url: "https://example.com/closing-letter" }] }));
    const B = await make(me, BODY("Archive the file " + tag));
    const C = await make(me, BODY("Bill a matter " + tag, { steps: billSteps }));
    const G = await make(me, BODY("Old intake form " + tag));
    const X = await make(them, BODY("Elsewhere secret process " + tag));
    const url = (d) => `&tab=library&pb=${d.id}`;
    const save = async (d, least) => { await btn(p, "Save").click(); let sv = await saved(d.id); for (let i = 0; i < 40 && sv.version < least; i++) { await p.waitForTimeout(250); sv = await saved(d.id); } return sv; };
    const reopen = async (d, words, q, size, theme) => { if (s) await s.ctx.close(); s = await open(browser, ATT, url(d) + (q || ""), size, theme); p = s.page; await waitFor(p, words || d.title, 20000); await dela(p).locator("#dp-related").waitFor({ timeout: 20000 }); await p.waitForTimeout(500); };
    const shot = async (name, sel) => { if (!SHOTS) return; await inShadow(p, (r, q) => r.querySelector(q).scrollIntoView({ block: "center" }), sel); await p.waitForTimeout(250); await p.screenshot({ path: path.join(SHOTS, name + ".png") }); };

    // ---------- What an older document shows ----------
    await reopen(A);
    let heads = await inShadow(p, (r) => [].map.call(r.querySelectorAll(".dp-page .dp-h"), (x) => x.textContent));
    ok(heads.includes("Trigger") && heads[heads.length - 1] === "Related documents and links" && !heads.includes("Related links"), "the last section is named \"Related documents and links\": " + heads.join(", "));
    ok((await inShadow(p, (r) => [].map.call(r.querySelectorAll("#ew-outline .ew-name"), (x) => x.textContent))).includes("Related documents and links"), "the outline names the section the same way");
    let gb = await group(p, "before"), gn = await group(p, "next"), gw = await group(p, "with");
    ok(gb.title === "Comes before" && gb.hint === "The document that leads into this one." && gn.title === "Comes next" && gn.hint === "The document to follow when this one is done." && gw.title === "Used with this"
      && gw.hint === "Templates, forms, checklists, policies and outside pages used while doing the work." && gb.add && gn.add && gw.add, "three groups, each with a one-line hint and its own \"+ Add\"");
    ok(gw.rows.length === 1 && gw.rows[0].text.includes("Closing letter template") && gw.rows[0].href === "https://example.com/closing-letter" && !gb.rows.length && !gn.rows.length, "an old document's link shows under \"Used with this\": " + JSON.stringify(gw.rows));
    ok(await chain(p) === null, "with no document before or after, there is no chain line");
    let tg = await triggers(p);
    ok(tg.length === 1 && tg[0].kind === "event" && tg[0].text === "The final invoice is paid." && (await text(p)).includes("What starts this work. Any one of these starts it."), "the old sentence shows as the first trigger, under the line that says any one of them starts the work: " + JSON.stringify(tg));
    await shot("01-old-document-wide-light", "#dp-related");

    // ---------- A document from the Library, found by typing part of its title ----------
    await center(p, '.dl-group[data-kind="next"] .dl-add');
    await markPage(p);
    let y0 = await topOf(p, '.dl-group[data-kind="next"] h3'), w0 = await p.evaluate(() => window.scrollY);
    await dela(p).getByRole("button", { name: "Add to Comes next", exact: true }).click();
    ok((await inShadow(p, (r) => [].map.call(r.querySelectorAll(".dl-choose button"), (b) => b.textContent))).join("|") === "A document from your Library|A web link|Cancel", "\"+ Add\" offers \"A document from your Library\" and \"A web link\"");
    ok(await samePage(p) && near(await topOf(p, '.dl-group[data-kind="next"] h3'), y0) && await p.evaluate(() => window.scrollY) === w0, "\"+ Add\" does not draw the page again and nothing moves");
    await btn(p, "A document from your Library").click();
    await dela(p).locator(".dk .dk-in").waitFor();
    let op = await search(p, "elsewhere");
    ok(!op.some((o) => o.doc) && !op.some((o) => o.text.includes("Elsewhere secret")) && op.length === 1 && op[0].text === "Create \"elsewhere\" as a new draft", "a document of another member's firm is never offered; with nothing found the box offers to create a draft: " + JSON.stringify(op));
    op = await search(p, "");
    ok(!op.some((o) => o.doc === A.id || o.doc === X.id) && [B, C, G].every((d) => op.some((o) => o.doc === d.id)), "the list holds this firm's other documents, never the open one");
    op = await search(p, "rchive the file " + tag);
    ok(op.length === 1 && op[0].doc === B.id && op[0].text === B.title + " SOP " + B.code + " Draft" && op[0].on, "typing part of a title finds the document, with its type, ID and \"Draft\": " + JSON.stringify(op));
    await shot("02-picker-wide-light", ".dk");
    // (A click made in the page, so the test itself scrolls nothing)
    y0 = await topOf(p, '.dl-group[data-kind="next"] h3'); w0 = await p.evaluate(() => window.scrollY);
    await dela(p).locator('.dk-opt[data-doc="' + B.id + '"]').evaluate((el) => el.click());
    gn = await group(p, "next");
    ok(gn.rows.length === 1 && gn.rows[0].doc === B.id && gn.rows[0].text.startsWith("SOP " + B.title + " " + B.code + " Draft") && gn.rows[0].href.includes("tab=library") && gn.rows[0].href.includes("pb=" + B.id) && gn.rows[0].target === "_blank" && gn.rows[0].remove,
      "one click adds it under \"Comes next\" as a row with its type, title, ID and status that opens the document in a new tab: " + JSON.stringify(gn.rows));
    ok(await samePage(p) && near(await topOf(p, '.dl-group[data-kind="next"] h3'), y0), "picking a document does not make the page jump (" + y0 + " then " + await topOf(p, '.dl-group[data-kind="next"] h3') + ", same page " + await samePage(p) + ")");
    let sv = await save(A, 2);
    let lk = sv.body.related_links;
    ok(sv.version === 2 && lk.length === 2 && lk[1].kind === "next" && lk[1].doc === B.id && lk[1].label === B.title && lk[1].url === "" && lk[0].kind === "with" && lk[0].label === "Closing letter template" && lk[0].url === "https://example.com/closing-letter",
      "the saved document holds the link with its kind and the document, and the old link as \"with\": " + JSON.stringify(lk));

    // ---------- A web link, with a name ----------
    await dela(p).getByRole("button", { name: "Add to Used with this", exact: true }).click();
    await btn(p, "A web link").click();
    ok((await inShadow(p, (r) => [].map.call(r.querySelectorAll(".dl-web label"), (x) => x.textContent))).join("|") === "Name|Web address" && (await inShadow(p, (r) => r.querySelector(".dl-web").innerText)).includes("Never enter sensitive data"), "a web link has two labeled boxes, \"Name\" and \"Web address\", and the sensitive data notice");
    await btn(p, "Add the link").click();
    ok((await inShadow(p, (r) => r.querySelector(".dl-say").textContent)) === "Give the link a name.", "a link without a name is not added");
    await dela(p).getByLabel("Name", { exact: true }).fill("Court e-filing page");
    await dela(p).getByLabel("Web address", { exact: true }).fill("http://example.com/efile");
    await btn(p, "Add the link").click();
    ok((await inShadow(p, (r) => r.querySelector(".dl-say").textContent)) === "Enter a web address that starts with https://", "an address that is not https is refused in plain words");
    await dela(p).getByLabel("Web address", { exact: true }).fill("https://example.com/efile");
    await btn(p, "Add the link").click();
    gw = await group(p, "with");
    ok(gw.rows.length === 2 && gw.rows[1].text.includes("Court e-filing page") && gw.rows[1].href === "https://example.com/efile", "the web link is added with its name under \"Used with this\": " + JSON.stringify(gw.rows[1]));
    // A second document under "Used with this" (archived later)
    await dela(p).getByRole("button", { name: "Add to Used with this", exact: true }).click();
    await btn(p, "A document from your Library").click();
    await dela(p).locator(".dk .dk-in").waitFor();
    await search(p, "old intake form " + tag);
    await dela(p).locator('.dk-opt[data-doc="' + G.id + '"]').click();
    sv = await save(A, 3);
    lk = sv.body.related_links;
    ok(sv.version === 3 && lk.length === 4 && lk[2].kind === "with" && lk[2].label === "Court e-filing page" && lk[2].url === "https://example.com/efile" && !lk[2].doc && lk[3].kind === "with" && lk[3].doc === G.id, "both are saved under \"with\": " + JSON.stringify(lk.slice(2)));

    // ---------- Remove asks first ----------
    await dela(p).getByRole("button", { name: "Remove \"Court e-filing page\" from Used with this", exact: true }).click();
    gw = await group(p, "with");
    ok(gw.rows.length === 3 && (await inShadow(p, (r) => [].filter.call(r.querySelectorAll("#dp-related .dl-x"), (b) => b.textContent === "Remove?").length)) === 1, "the first click on a remove button asks \"Remove?\" and removes nothing");
    await dela(p).getByRole("button", { name: "Remove \"Court e-filing page\" from Used with this", exact: true }).click();
    gw = await group(p, "with");
    ok(gw.rows.length === 2 && !gw.rows.some((x) => x.text.includes("Court e-filing page")), "the second click removes the link");

    // ---------- The chain line, and the other side ----------
    let ch = await chain(p);
    ok(ch && ch.text === A.title + " → then " + B.title && ch.bold === A.title && ch.links.length === 1 && ch.links[0].text === B.title && ch.links[0].href.includes("pb=" + B.id), "the chain line shows this document in bold, then the next one as a link: " + JSON.stringify(ch));
    await shot("03-related-wide-light", "#dp-related");
    let [pop] = await Promise.all([s.ctx.waitForEvent("page"), dela(p).locator("#dl-chain a").first().click()]);
    await waitFor(pop, "Do this work the same way every time.", 20000);
    await dela(pop).locator("#dp-related").waitFor({ timeout: 20000 });
    ok((await inShadow(pop, (r) => r.querySelector(".dp-title").textContent)) === B.title, "a click on the chain opens the right document in a new tab");
    gb = await group(pop, "before");
    ok(gb.rows.length === 1 && gb.rows[0].doc === A.id && gb.rows[0].theirs && gb.rows[0].from === "From " + A.title && !gb.rows[0].remove && gb.rows[0].href.includes("pb=" + A.id),
      "the other document shows this one under \"Comes before\", marked as coming from it, with no remove button: " + JSON.stringify(gb.rows));
    ch = await chain(pop);
    ok(ch && ch.bold === B.title && ch.links.length === 1 && ch.links[0].text === A.title && ch.text.startsWith(A.title), "its chain line shows the document before it: " + JSON.stringify(ch));
    ok((await saved(B.id)).body.related_links.length === 0, "nothing was written into the other document");
    await pop.close();

    // ---------- A trigger that is another document, or one step of it ----------
    await center(p, "#dp-triggers .tg-add");
    await markPage(p);
    y0 = await topOf(p, "#dp-triggers .tg-hint"); w0 = await p.evaluate(() => window.scrollY);
    await btn(p, "+ Add a trigger").click();
    ok((await inShadow(p, (r) => [].map.call(r.querySelectorAll(".tg-choose button"), (b) => b.textContent))).join("|") === "Something happens|Another document is finished|Cancel", "\"+ Add a trigger\" offers \"Something happens\" and \"Another document is finished\"");
    await btn(p, "Another document is finished").click();
    await dela(p).locator(".dk .dk-in").waitFor();
    op = await search(p, "ill a matter " + tag);
    ok(op.length === 1 && op[0].doc === C.id, "the same search finds the document: " + JSON.stringify(op));
    await dela(p).locator(".dk .dk-in").press("Enter");
    await dela(p).locator('.tg-card[data-kind="document"] select').waitFor();
    tg = await triggers(p);
    const name = C.title + " (" + C.code + ")";
    ok(tg.length === 2 && tg[1].kind === "document" && tg[1].value === "" && tg[1].options[0] === "The whole document is completed" && tg[1].text === "When " + name + " is completed." && tg[1].href.includes("pb=" + C.id),
      "Enter picks it; \"The whole document is completed\" is the default and it reads as a sentence: " + JSON.stringify(tg[1]));
    ok(tg[1].options.length === 7 && tg[1].options[6] === "Step 6: Send the final invoice." && tg[1].options[1] === "Step 1: Check the time entries.", "the dropdown lists that document's steps by number and first words: " + tg[1].options.join(" | "));
    ok(await samePage(p) && near(await topOf(p, "#dp-triggers .tg-hint"), y0) && await p.evaluate(() => window.scrollY) === w0, "adding a trigger does not draw the page again and nothing moves");
    await dela(p).locator('.tg-card[data-kind="document"] select').selectOption("b6");
    tg = await triggers(p);
    ok(tg[1].text === "When step 6, Send the final invoice, of " + name + " is done." && tg[1].bold.join("|") === "step 6, Send the final invoice|" + name && tg[0].text === "The final invoice is paid.",
      "picking a step reads as \"When step 6, Send the final invoice, of " + name + " is done.\", after the old sentence: " + JSON.stringify(tg));
    ok(await samePage(p) && near(await topOf(p, "#dp-triggers .tg-hint"), y0), "picking a step does not make the page jump");
    gb = await group(p, "before");
    ch = await chain(p);
    ok(gb.rows.length === 1 && gb.rows[0].doc === C.id && gb.rows[0].from === "From this document's trigger" && !gb.rows[0].remove && ch.text === C.title + " → then " + A.title + " → then " + B.title,
      "the trigger's document shows under \"Comes before\" by itself, and the chain line has all three: " + ch.text);
    await shot("04-trigger-wide-light", "#dp-triggers");
    sv = await save(A, 4);
    let g = sv.body.triggers;
    ok(sv.version === 4 && g.length === 2 && g[0].kind === "event" && g[0].text === "The final invoice is paid." && g[1].kind === "document" && g[1].doc === C.id && g[1].step === "b6" && g[1].step_no === 6 && /^[A-Za-z0-9_-]{1,40}$/.test(g[1].id)
      && sv.body.trigger === "The final invoice is paid.; or Step 6, Send the final invoice, of " + name + " is done.", "the saved document holds both triggers, the second with the document and the step: " + JSON.stringify(g) + " | " + sv.body.trigger);
    ok(sv.body.steps.length === 2 && sv.body.purpose === "Do this work the same way every time." && sv.body.related_links.length === 3, "the rest of the document is sent back whole");

    // "Something happens": a sentence, and remove asks first
    await btn(p, "+ Add a trigger").click();
    await btn(p, "Something happens").click();
    await dela(p).getByRole("textbox", { name: "Trigger 3", exact: true }).fill("The client asks to close the matter.");
    await p.waitForTimeout(300);
    await btn(p, "+ Add a trigger").click();
    await btn(p, "Cancel").click();
    tg = await triggers(p);
    ok(tg.length === 3 && tg[2].kind === "event" && tg[2].text === "The client asks to close the matter." && tg[2].remove, "\"Something happens\" adds a sentence as its own card");
    await dela(p).getByRole("button", { name: "Remove trigger 3", exact: true }).click();
    ok((await triggers(p)).length === 3 && (await inShadow(p, (r) => [].filter.call(r.querySelectorAll("#dp-triggers .dl-x"), (b) => b.textContent === "Remove?").length)) === 1, "removing a trigger asks first");
    await dela(p).getByRole("button", { name: "Remove trigger 3", exact: true }).click();
    ok((await triggers(p)).length === 2, "the second click removes the trigger");
    sv = await save(A, 4);
    await p.waitForTimeout(1200);
    ok((await saved(A.id)).body.triggers.length === 2, "the removed trigger is not saved");

    // ---------- The other end of a trigger ----------
    await reopen(C);
    const starts = await inShadow(p, (r) => { const x = r.querySelector("#dl-starts"); return x ? { text: x.innerText.replace(/\s+/g, " ").trim(), href: x.querySelector("a").href } : null; });
    gn = await group(p, "next");
    ok(starts && starts.text === "This document starts: " + A.title + " (when step 6 is done)" && starts.href.includes("pb=" + A.id), "the document the trigger points at says what it starts: " + JSON.stringify(starts));
    ok(gn.rows.length === 1 && gn.rows[0].doc === A.id && gn.rows[0].from === "From " + A.title && !gn.rows[0].remove, "and lists it under \"Comes next\", marked as coming from that document");
    // Plan section Z: the step itself carries a small mark, "Starts: <title>", a link that opens in a new tab
    const marks = () => inShadow(p, (r) => [].map.call(r.querySelectorAll(".dp-step .dp-starts"), (x) => { const a = x.querySelector("a"); return { step: Number(x.closest(".dp-step").getAttribute("data-i")) + 1, text: x.textContent, href: a.href, target: a.target, size: parseFloat(getComputedStyle(x).fontSize) }; }));
    let mk = await marks();
    ok(mk.length === 1 && mk[0].step === 6 && mk[0].text === "Starts: " + A.title && mk[0].href.includes("tab=library") && mk[0].href.includes("pb=" + A.id) && mk[0].target === "_blank" && mk[0].size < 14,
      "step 6 of the other document carries the small mark \"Starts: " + A.title + "\", a link in a new tab, and no other step does: " + JSON.stringify(mk));
    await shot("09-starts-mark-wide-light", '.dp-step[data-i="5"]');
    // It is tied to the step, so it goes with the step when the step is moved on the page
    const moveStep = async (n, way) => { await dela(p).getByRole("button", { name: "More actions for step " + n, exact: true }).click(); await dela(p).getByRole("menuitem", { name: way, exact: true }).click(); await p.waitForTimeout(300); };
    await moveStep(6, "Move up");
    mk = await marks();
    ok(mk.length === 1 && mk[0].step === 5 && await inShadow(p, (r) => r.querySelector('.dp-step[data-i="4"] .dp-step-text').textContent) === "Send the final invoice.", "after \"Move up\" the mark is on step 5, with its step: " + JSON.stringify(mk.map((x) => x.step)));
    await moveStep(5, "Move down");
    ok((await marks())[0].step === 6, "and back on step 6 after \"Move down\"");

    // ---------- The other document changes ----------
    const cb = (await saved(C.id)).body;
    await newVersion(C.id, { ...cb, steps: [billSteps[5], billSteps[0], billSteps[1], billSteps[2], billSteps[3], billSteps[4]] });
    await reopen(C);
    mk = await marks();
    ok(mk.length === 1 && mk[0].step === 1 && mk[0].text === "Starts: " + A.title, "after the step is moved to the top and saved, the mark is on step 1: " + JSON.stringify(mk.map((x) => x.step)));
    await reopen(A);
    tg = await triggers(p);
    ok(tg[1].text === "When step 1, Send the final invoice, of " + name + " is done." && tg[1].value === "b6", "after the step is moved in the other document, the trigger still names it, with its new number: " + tg[1].text);
    await newVersion(C.id, { ...cb, steps: billSteps.slice(0, 5) });
    await sql(`update playbooks set status = 'archived' where id = '${G.id}'; select 1`);
    await reopen(A);
    tg = await triggers(p);
    ok(tg[1].text.includes("This step no longer exists. Pick another.") && tg[1].options[0] === "Pick another step" && tg[1].options[1] === "The whole document is completed" && tg[1].options.length === 7 && tg[1].href.includes("pb=" + C.id),
      "after the step is deleted the trigger says \"This step no longer exists. Pick another.\", with the dropdown: " + JSON.stringify(tg[1]));
    gw = await group(p, "with");
    const gone = gw.rows.filter((x) => x.doc === G.id)[0];
    ok(gone && gone.text.includes(G.title) && gone.text.includes("No longer available") && !gone.href && gone.remove, "an archived linked document shows \"No longer available\" and no link: " + JSON.stringify(gone));
    await shot("05-missing-wide-light", "#dp-triggers");
    await shot("06-gone-wide-light", "#dp-related");
    await dela(p).locator('.tg-card[data-kind="document"] select').selectOption("b2");
    tg = await triggers(p);
    ok(tg[1].text === "When step 2, Draft the invoice, of " + name + " is done." && !tg[1].options.includes("Pick another step"), "picking another step puts the sentence right again: " + tg[1].text);
    sv = await save(A, 5);
    ok(sv.body.triggers[1].step === "b2", "and it is saved");

    // ---------- Not written yet: create it as a draft from the search ----------
    const fresh = "Open a new matter " + tag;
    await dela(p).getByRole("button", { name: "Add to Comes before", exact: true }).click();
    await btn(p, "A document from your Library").click();
    await dela(p).locator(".dk .dk-in").waitFor();
    op = await search(p, fresh);
    ok(op.length === 1 && op[0].text === "Create \"" + fresh + "\" as a new draft" && (await inShadow(p, (r) => r.querySelector(".dk-say").textContent)).includes("It counts toward your plan's saved documents."), "a title that is not in the Library can be created as a draft, and the box says it counts toward the plan: " + JSON.stringify(op));
    await dela(p).locator(".dk .dk-new").click();
    await dela(p).locator('.dl-group[data-kind="before"] .dl-row .dl-x').waitFor();
    const born = await sql(`select id, status, title from playbooks where title = '${fresh}' and org_id = '${me.org}'`);
    gb = await group(p, "before");
    ok(born.length === 1 && born[0].status === "draft" && gb.rows.some((x) => x.doc === born[0].id && x.remove && x.text.includes(fresh)), "one click makes an empty draft with that title and links it under \"Comes before\": " + JSON.stringify(born));
    // Fix step 135 (Stacey 2026-12-17): that draft is in the current format and opens in the new screen. It was saved
    // in the older format and opened on the older page, with no outline and no chat.
    const bornV = await sql(`select p.doc_type, v.body->>'schema' s, v.body->>'type' t from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version where p.id = '${born[0].id}'`);
    ok(bornV.length === 1 && bornV[0].s === "2" && bornV[0].t === "sop" && bornV[0].doc_type === "sop", "the draft made from the search is saved in the current format: " + JSON.stringify(bornV));
    const s2 = await open(browser, ATT, url(born[0]));
    await waitFor(s2.page, fresh, 20000);
    await dela(s2.page).locator("#ew-outline").waitFor({ timeout: 20000 });
    const bornText = await text(s2.page);
    ok(!bornText.includes("older format") && !bornText.includes("Move to the current format") && await dela(s2.page).locator("#dp-related").count() === 1, "and it opens in the new screen with the outline, not on the older page");
    await s2.ctx.close();
    sv = await save(A, 6);
    ok(sv.body.related_links.some((l) => l.kind === "before" && l.doc === born[0].id && l.label === fresh), "and the link is saved with the new document");

    // ---------- The plan's limit of saved documents ----------
    const freeM = 4482;
    await sql(`insert into people (bd_member_id, display_name, email) values (${freeM}, 'Member ${freeM}', '${freeM}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${freeM}), 'attorney', 'att_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${freeM}, 'access' where not exists (select 1 from access_list where bd_member_id = ${freeM} and channel = 'access' and revoked_at is null); select 1`);
    await sql("update feature_switches set state = 'everyone' where key = 'usage_limits_enforced'; select 1");
    // Attorney Free saves 2 documents for this part (put back at the end)
    planLimit = (await sql(`select pf.quota_limit l from plan_features pf where pf.feature_key = 'att.playbooks_saved' and pf.plan_version_id = dela_effective_version((select id from people where bd_member_id = ${freeM}), 'attorney')`))[0].l;
    await setLimit(2);
    const fr = await who(freeM);
    const room = async () => (await sql(`select dela_pb_list('${fr.att}', '${fr.org}') r`))[0].r;
    let lim = await room(), mine = null;
    ok(lim.ok && Number(lim.limit) === 2, "the plan has a limit of saved documents (" + lim.limit + ")");
    for (let i = Number(lim.count); i < Number(lim.limit) || !mine; i++) mine = await make(fr, BODY("Full library " + tag + " " + i));
    lim = await room();
    const nBefore = (await sql(`select count(*)::int n from playbooks where org_id = '${fr.org}'`))[0].n;
    await s.ctx.close(); s = await open(browser, freeM, url(mine)); p = s.page;
    await dela(p).locator("#dp-related").waitFor({ timeout: 20000 });
    await p.waitForTimeout(500);
    await dela(p).getByRole("button", { name: "Add to Comes next", exact: true }).click();
    await btn(p, "A document from your Library").click();
    await dela(p).locator(".dk .dk-in").waitFor();
    op = await search(p, "One too many " + tag);
    ok(op.length === 1 && op[0].text.startsWith("Create "), "with the library full the search still offers the draft");
    await dela(p).locator(".dk .dk-new").click();
    const full = await waitFor(p, "Limit reached", 15000);
    ok(full.includes("You've saved " + lim.count + " of " + lim.limit + " documents") && (await sql(`select count(*)::int n from playbooks where org_id = '${fr.org}'`))[0].n === nBefore && (await group(p, "next")).rows.length === 0,
      "at the plan's limit nothing is created or linked, and the app's own limit message says why (" + lim.count + " of " + lim.limit + ")");
    await btn(p, "Not now").click();

    // ---------- Pictures in the other sizes and colors, and the reading view ----------
    if (SHOTS) {
      await reopen(A, null, "", null, "dark");
      await shot("03-related-wide-dark", "#dp-related"); await shot("04-trigger-wide-dark", "#dp-triggers");
      for (const theme of ["light", "dark"]) {
        await reopen(A, null, "", { width: 393, height: 850 }, theme);
        await shot("03-related-phone-" + theme, "#dp-related"); await shot("04-trigger-phone-" + theme, "#dp-triggers");
      }
    }
    // The mark shows to someone who only reads, too (an archived document reads only)
    await sql(`update playbooks set status = 'archived' where id = '${C.id}'; select 1`);
    await reopen(C);
    mk = await marks();
    ok(await inShadow(p, (r) => r.querySelector(".dp-page").classList.contains("ro")) && mk.length === 1 && mk[0].step === 2 && mk[0].text === "Starts: " + A.title, "in the reading view step 2 carries the mark: " + JSON.stringify(mk));
    await sql(`update playbooks set status = 'draft' where id = '${C.id}'; select 1`);
    // An archived document reads only
    await sql(`update playbooks set status = 'archived' where id = '${A.id}'; select 1`);
    await reopen(A);
    const read = await inShadow(p, (r) => { const d = r.querySelector("#dp-related"), t = r.querySelector("#dp-triggers"); return { ro: r.querySelector(".dp-page").classList.contains("ro"), buttons: d.querySelectorAll("button").length + t.querySelectorAll("button, select, [contenteditable]").length,
      groups: [].map.call(d.querySelectorAll(".dl-group"), (g) => g.querySelector("h3").textContent + ": " + g.querySelectorAll("ul.dl-rows > li").length), links: d.querySelectorAll(".dl-rows a").length, trig: [].map.call(t.querySelectorAll(".tg-card"), (c) => c.innerText.replace(/\s+/g, " ").trim()) }; });
    ok(read.ro && read.buttons === 0 && read.groups.join("|") === "Comes before: 2|Comes next: 1|Used with this: 2" && read.links === 4, "in the reading view the three groups are lists of links, with nothing to click but the links: " + JSON.stringify(read));
    ok(read.trig.length === 2 && read.trig[0] === "The final invoice is paid." && read.trig[1] === "When step 2, Draft the invoice, of " + name + " is done.", "and the triggers read as sentences: " + JSON.stringify(read.trig));
    await shot("07-reading-wide-light", "#dp-related"); await shot("08-reading-trigger-wide-light", "#dp-triggers");
    if (SHOTS) {
      await reopen(A, null, "", null, "dark"); await shot("07-reading-wide-dark", "#dp-related"); await shot("08-reading-trigger-wide-dark", "#dp-triggers");
      for (const theme of ["light", "dark"]) { await reopen(A, null, "", { width: 393, height: 850 }, theme); await shot("07-reading-phone-" + theme, "#dp-related"); await shot("08-reading-trigger-phone-" + theme, "#dp-triggers"); }
    }
    console.log("\nALL " + passed + " CHECKS PASSED");
  } catch (e) {
    console.error(e.message || e);
    process.exitCode = 1;
  } finally {
    if (planLimit !== undefined) await setLimit(planLimit).catch(() => {});
    await sql(before.map((b) => "update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; ").join("") + "select 1").catch(() => {});
    if (s) await s.ctx.close().catch(() => {});
    await browser.close();
  }
})();
