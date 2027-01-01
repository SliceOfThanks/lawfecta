// Browser test of plan sections W and X, the hand-off: what a freelancer's read-only copy of a document and the
// attorney's hand-off say about time rules and related documents. Time rules read as sentences ("After the respondent
// is served, within 30 days: ...") with the "Hard deadline" mark and "Where this comes from", never a calendar date
// and never a person. Related documents are listed as "Comes before", "Comes next" and "Used with this". A freelancer
// opens only a document the firm attached to the gig ("Reference documents"); one that is not shared shows its title
// only to a hired freelancer and is left out for an invited one. Light and dark, a wide window and a phone.
// Real widgets, api and database. Every switch and setting is put back at the end.
// Needs tools/dbtest.sh, then tests/pw/server.ts.   node tests/pw/doc-handoff-test.js   (BASE picks the server)
const { chromium, devices } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }
const ATT = 5720, INVITED = 5721, HIRED = 5722;
const WIDE = { viewport: { width: 1500, height: 950 } }, PHONE = devices["iPhone 13"];

async function open(browser, uid, query, opts) {
  const ctx = await browser.newContext(Object.assign({}, opts || WIDE));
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
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2500));
}
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const q = (v) => "'" + String(v).replace(/'/g, "''") + "'";
async function makeMember(bd, side, plan, name) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, ${q(name)}, '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
  return (await sql(`select id from people where bd_member_id = ${bd}`))[0].id;
}

// The document: seven steps, three roles, one step the attorney decides
const STEPS = ["Open the matter in Clio and check the intake form.", "Draft the closing letter from the firm's template.", "Approve the closing letter.", "Send the closing letter to the client.",
  "Reconcile the trust ledger for the matter.", "Export the ledger report and save it to the matter.", "Archive the file."];
const WHO = ["Paralegal", "Paralegal", "Attorney", "Paralegal", "Bookkeeper", "Bookkeeper", "Paralegal"];
const SENT = ["After step 5, within 30 days: Send the ledger report to the attorney.", "After the respondent is served, within 30 days: File the response.", "After the trigger, the same day: Open the closing checklist."];
const KEPT = "After step 1, within 2 business days: Tell the client the matter is closing.";
const body = (ids) => ({ schema: 2, type: "sop", title: "Close a matter", lifecycle: "CLS", owner_role: "Paralegal", owner_person: ids.mate, roles: ["Attorney", "Paralegal", "Bookkeeper"], role_kinds: { Attorney: "attorney", Paralegal: "staff", Bookkeeper: "staff" },
  purpose: "Close a matter the same way every time.", scope: "Every matter that ends.", trigger: "The work on the matter is finished.; or Bill a matter is completed.", before_you_start: ["Access to Clio"],
  steps: STEPS.map((t, i) => Object.assign({ id: "st" + (i + 1), text: t, role: WHO[i], raci: { [WHO[i]]: "R,A" }, attorney_decides: i === 2, not_judgment: false, system: "Clio", menu_path: "Clio > Matters", minutes: null, rule: null, stage: "", handoff: "", target_time: "", linked_sop: "", screenshot: "", images: [], basis: "said" }, i === 4 ? { person: ids.mate } : {})),
  decisions: [], quality_check: ["The ledger shows a zero balance"], quality_reviewer_role: "Attorney", quality_reviewer_person: ids.mate, done_when: "The file is archived.", saved_in: "Clio",
  triggers: [{ id: "g1", kind: "event", text: "The work on the matter is finished." }, { id: "g2", kind: "document", doc: ids.B, step: "", title: "Bill a matter", code: "" }],
  time_rules: [
    { id: "t1", after: { kind: "step", text: "", step: "st5" }, amount: 30, unit: "days", do: "Send the ledger report to the attorney.", who: "Bookkeeper", who_person: ids.mate, hard: true, source: { name: "Trust rule 1.15", link: "https://example.org/rule" } },
    { id: "t2", after: { kind: "step", text: "", step: "st1" }, amount: 2, unit: "business_days", do: "Tell the client the matter is closing.", who: "Paralegal", hard: false, source: { name: "", link: "" } },
    { id: "t3", after: { kind: "text", text: "the respondent is served", step: "" }, amount: 30, unit: "days", do: "File the response.", who: "", hard: true, source: { name: "Cal. Fam. Code 2020", link: "" } },
    { id: "t4", after: { kind: "trigger", text: "", step: "" }, amount: null, unit: "same_day", do: "Open the closing checklist.", who: "Paralegal", hard: false, source: { name: "", link: "" } }],
  no_deadlines: false, time_rules_recheck_months: 6,
  timing: "After step 5, within 30 days: Send the ledger report to the attorney. (Hard deadline, Bookkeeper)\nAfter step 1, within 2 business days: Tell the client the matter is closing. (Paralegal)\nAfter the respondent is served, within 30 days: File the response. (Hard deadline)\nAfter the trigger, the same day: Open the closing checklist. (Paralegal)",
  timing_rule: { name: "Trust rule 1.15", link: "https://example.org/rule", verify_by: "2027-01-31" },
  related_links: [{ label: "Bill a matter", url: "", kind: "before", doc: ids.B }, { label: "Client letters playbook", url: "", kind: "next", doc: ids.PB }, { label: "Confidentiality policy", url: "", kind: "with", doc: ids.POLICY },
    { label: "Court forms page", url: "https://example.org/forms", kind: "with" }] });

// What a hand-off shows of the time rules and the related documents, inside the element "sel"
const handoff = (page, sel) => inShadow(page, (r, sel) => {
  const host = r.querySelector(sel);
  if (!host) return null;
  const rules = host.querySelector(".ho-rules"), rel = host.querySelector(".ho-related");
  return { head: rules ? rules.querySelector(".doc-h").textContent : null,
    rules: rules ? [].map.call(rules.querySelectorAll(".ho-rule"), (x) => ({ s: x.querySelector(".tr-gig").textContent, hard: [].map.call(x.querySelectorAll(".badge"), (b) => b.textContent).join("|"), who: (x.querySelector(".ho-who") || { textContent: "" }).textContent,
      from: (x.querySelector(".ho-from") || { textContent: "" }).textContent, link: (x.querySelector(".ho-from a") || { href: "" }).href })) : [],
    trigger: rules && rules.querySelector(".ho-trigger") ? rules.querySelector(".ho-trigger").textContent : "",
    relHead: rel ? rel.querySelector(".doc-h").textContent : null, groups: rel ? [].map.call(rel.querySelectorAll(".ho-rel-h"), (x) => x.textContent) : [],
    items: rel ? [].map.call(rel.querySelectorAll(".ho-rel-i"), (x) => ({ kind: x.parentNode.getAttribute("data-kind"), text: x.firstChild.textContent, say: (x.querySelector(".ho-rel-say") || { textContent: "" }).textContent.trim(), open: !!x.querySelector(".ho-rel-open"), href: (x.querySelector("a") || { href: "" }).href })) : [],
    note: rel && rel.querySelector(".ho-rel-note") ? rel.querySelector(".ho-rel-note").textContent : "", text: host.innerText };
}, sel);
// Light and dark of what is on the screen now
async function shots(page, name, locator) {
  for (const scheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: scheme }); await page.waitForTimeout(300);
    if (locator) await locator.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(SHOTS, name + "-" + scheme + ".png") });
  }
  await page.emulateMedia({ colorScheme: "light" });
}
// The colors of the marks, to see that dark mode is drawn and not light colors on a dark page
const colors = (page, sel) => inShadow(page, (r, sel) => {
  const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
  const host = r.querySelector(sel), s = host.querySelector(".ho-rule .tr-gig"), tag = host.querySelector(".ho-from") || host.querySelector(".dp-tag");
  let card = host; while (card && getComputedStyle(card).backgroundColor === "rgba(0, 0, 0, 0)") card = card.parentElement;
  return { ink: lum(getComputedStyle(s).color), back: card ? lum(getComputedStyle(card).backgroundColor) : 1, tagInk: lum(getComputedStyle(tag).color), tagBack: lum(getComputedStyle(tag).backgroundColor) };
}, sel);

(async () => {
  const browser = await chromium.launch();
  let s, p, st, t;
  // Everything this test changes is put back at the end (doc-phone-test.js does the same)
  const was0 = await sql("select key, state from feature_switches");
  const set0 = await sql("select key, value::text v from settings where key in ('verify.freelancer_linkedin')");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('playbook_library', 'ai_generation', 'document_standard', 'new_layout', 'document_editor_v2', 'editor_workspace', 'handoff_kit', 'flex_gigs', 'engagements', 'profiles', 'library_areas'); update feature_switches set state = 'off' where key in ('talent_search', 'automate_delegate'); select 1");
    await sql("update settings set value = 'false' where key = 'verify.freelancer_linkedin'; select 1");
    const att = await makeMember(ATT, "attorney", "att_business", "Ada Owner");
    const mate = await makeMember(5723, "attorney", "att_free", "Maria Lopez");
    const invited = await makeMember(INVITED, "freelancer", "fl_plus", "Fran Free"), hired = await makeMember(HIRED, "freelancer", "fl_plus", "Hank Hired");
    for (const bd of [INVITED, HIRED]) await sql(`insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) select id, 'freelancer', '{"first_name":"F"}', '{}', 100, now() from people where bd_member_id = ${bd} on conflict do nothing;
      select dela_profile_refresh(id, 'freelancer') from people where bd_member_id = ${bd}`);
    const org = (await sql(`select dela_side_org('${att}', 'attorney') o`))[0].o;
    await sql(`insert into org_members (org_id, person_id, member_role) values ('${org}', '${mate}', 'member') on conflict do nothing; select 1`);
    // The firm profile for documents, so the page does not ask for it first
    await sql(`insert into firm_profiles (org_id, body, updated_by) values ('${org}', '{"documents":{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","systems":{"practice_management":["Clio"]},"roles":[{"name":"Attorney","kind":"attorney","person_id":"${att}","email":""},{"name":"Paralegal","kind":"staff","person_id":"","email":""},{"name":"Bookkeeper","kind":"staff","person_id":"","email":""}]}}', '${att}') on conflict (org_id) do nothing; select 1`);
    // Documents, approved, written straight to the tables (a second run on the same database uses the ones it made)
    const make = async (key, type, title, b) => {
      const had = (await sql(`select id from playbooks where request_id = ${q(key)} and org_id = '${org}'`))[0];
      if (had) return had.id;
      const id = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, lifecycle, owner_role, last_reviewed_at, area_key)
        values ('${org}', ${q(title)}, 'approved', 1, 1, 100, ${q(key)}, '${att}', '${type}', ${type === "sop" ? "'CLS'" : "''"}, 'Paralegal', (now() at time zone dela_tz())::date, (select key from library_area_catalog where default_enabled order by sort limit 1)) returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${id}', 1, ${q(JSON.stringify(b(id)))}, '${att}'); select 1`);
      return id;
    };
    const B = await make("handoff-b", "sop", "Bill a matter", () => ({ schema: 2, type: "sop", title: "Bill a matter", purpose: "Send the final invoice.", steps: [{ text: "Send the final invoice.", role: "Paralegal" }] }));
    const PB = await make("handoff-pb", "playbook", "Client letters playbook", () => ({ schema: 2, type: "playbook", title: "Client letters playbook", preferred: "Write in plain words.", hard_limits: ["Never promise a result."] }));
    const POLICY = await make("handoff-pol", "policy", "Confidentiality policy", () => ({ schema: 2, type: "policy", title: "Confidentiality policy", purpose: "Keep client matters private.", rules_must: ["Lock your screen."] }));
    const A = await make("handoff-a", "sop", "Close a matter", () => body({ mate, B, PB, POLICY }));
    // A document made before these fields: one Timing sentence and a plain link
    const OLD = await make("handoff-old", "sop", "Old closing steps", () => ({ schema: 2, type: "sop", title: "Old closing steps", lifecycle: "CLS", owner_role: "Paralegal", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
      purpose: "Close a matter the old way.", scope: "Every matter.", trigger: "The last invoice is paid.", before_you_start: ["Access to Clio"], timing: "Within 2 business days of the last invoice.", timing_rule: { name: "Firm policy 4", link: "", verify_by: "2027-01-31" },
      quality_check: ["The file is complete"], done_when: "The file is archived.", saved_in: "Clio", related_links: [{ label: "Matter checklist", url: "" }],
      steps: ["Open the matter in Clio.", "Send the closing letter.", "Archive the file."].map((x) => ({ text: x, role: "Paralegal", raci: { Paralegal: "R,A" }, attorney_decides: false, menu_path: "Clio > Matters" })) }));
    // Gigs: one posted for steps 5 and 6 with the Playbook attached (one freelancer invited, one hired), one still a
    // draft (the attorney's own hand-off page), and one posted from the older document
    const gig = async (key, doc, title, nos, status) => {
      let id = ((await sql(`select id from gigs where request_id = ${q(key)} and org_id = '${org}'`))[0] || {}).id;
      if (id) return id;
      id = (await sql(`insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
        values ('${org}', '${att}', '${doc}', 1, ${q(title)}, ${q(JSON.stringify({ title, task: "You will reconcile the trust ledger and export the report.", outcome: "The ledger report is saved to the matter.", steps: nos ? nos.map((n) => STEPS[n - 1]) : ["Open the matter in Clio."], tools: ["Clio"] }))}, 30000, 60000, ${q(key)}) returning id`))[0].id;
      if (nos) await sql(`select dela_gig_steps_set('${att}', '${id}', array[${nos.join(",")}])`);
      if (status === "open") await sql(`update gigs set status = 'open', opened_at = now(), closes_at = now() + interval '14 days' where id = '${id}'; select 1`);
      return id;
    };
    const GIG = await gig("handoff-g1", A, "Reconcile and report the trust ledger", [5, 6], "open");
    const DRAFT = await gig("handoff-g2", A, "Trust ledger, draft", [5, 6], "draft");
    const OLDGIG = await gig("handoff-g3", OLD, "Old closing steps for a matter", null, "open");
    await sql(`select dela_gig_reference('${att}', '${GIG}', '${PB}', true); select dela_gig_reference('${att}', '${DRAFT}', '${PB}', true)`);
    await sql(`insert into gig_invitations (gig_id, freelancer_id, invited_by) select g, '${invited}', '${att}' from unnest(array['${GIG}', '${OLDGIG}']::uuid[]) g where not exists (select 1 from gig_invitations i where i.gig_id = g and i.freelancer_id = '${invited}'); select 1`);
    if (!(await sql(`select 1 from agreements where gig_id = '${GIG}' and freelancer_person = '${hired}'`)).length) {
      const pr = (await sql(`insert into proposals (gig_id, freelancer_id, status, price_cents, sent_at) values ('${GIG}', '${hired}', 'selected', 50000, now()) returning id`))[0].id;
      await sql(`insert into agreements (gig_id, proposal_id, attorney_org, attorney_person, freelancer_person, total_cents, status) values ('${GIG}', '${pr}', '${org}', '${att}', '${hired}', 50000, 'active'); select 1`);
    }
    console.log("seeded", JSON.stringify({ A, GIG, DRAFT, OLDGIG }));

    const CARD = ".card.watermarked";
    const noDate = (x) => !/\d{4}-\d{2}-\d{2}|\b(January|February|March|April|June|July|August|September|October|November|December) \d{1,2}\b/.test(x);

    // ---------- An invited freelancer's read-only copy (wide window) ----------
    s = await open(browser, INVITED, "&tab=work&gig=" + GIG); p = s.page;
    await waitFor(p, "The work handed to you");
    st = await handoff(p, CARD);
    ok(st.head === "Timing" && JSON.stringify(st.rules.map((x) => x.s)) === JSON.stringify(SENT), "the freelancer's copy shows each time rule of their steps, and the rules for the whole document, as a sentence: " + st.rules.map((x) => x.s).join(" | "));
    ok(!st.text.includes("Tell the client the matter is closing"), "a rule that counts from a step the firm keeps is not shown");
    ok(st.rules.map((x) => x.hard).join(",") === "Hard deadline,Hard deadline," && st.rules.map((x) => x.who).join(",") === "Bookkeeper,,Paralegal", "a hard deadline carries the \"Hard deadline\" mark, and each rule names the role");
    ok(st.rules[0].from === "Where this comes from: Trust rule 1.15" && st.rules[0].link === "https://example.org/rule" && st.rules[1].from === "Where this comes from: Cal. Fam. Code 2020" && st.rules[1].link === "" && st.rules[2].from === "", "\"Where this comes from\" names the rule, with its link when there is one");
    ok(st.trigger === "The trigger: The work on the matter is finished; or another document of the firm is finished.", "a rule that counts from the trigger says what the trigger is, without naming another document: " + st.trigger);
    ok(noDate(st.text) && !st.text.includes("2027"), "no calendar date anywhere in the copy");
    ok(!st.text.includes("Maria Lopez") && !st.text.includes("Check this rule again"), "no person of the firm and nothing of the firm's own reminder");
    const nos = await inShadow(p, (r) => [].map.call(r.querySelectorAll(".card.watermarked ol li"), (x) => x.value).join(","));
    ok(nos === "5,6", "the steps keep the document's own numbers, so \"After step 5\" points at step 5: " + nos);
    ok(st.relHead === "Related documents and links" && st.groups.join("|") === "Comes next|Used with this", "the related documents are listed under \"Comes next\" and \"Used with this\": " + st.groups.join("|"));
    ok(JSON.stringify(st.items) === JSON.stringify([{ kind: "next", text: "Client letters playbook", say: "", open: true, href: "" }, { kind: "with", text: "Court forms page", say: "", open: false, href: "https://example.org/forms" }]),
      "the Playbook the firm attached to the gig has \"Open\"; the outside page is a link: " + JSON.stringify(st.items));
    t = await text(p);
    ok(!t.includes("Bill a matter") && !t.includes("Confidentiality policy"), "a related document that is not shared with the gig is left out for an invited freelancer");
    await dela(p).locator(CARD + " .ho-rel-open").click();
    await p.waitForTimeout(300);
    const opened = await inShadow(p, (r, id) => { const d = r.querySelector("#ref-doc-" + id); return d ? { open: d.open, text: d.innerText, focus: r.activeElement === d.querySelector("summary"), seen: d.getBoundingClientRect().top >= 0 && d.getBoundingClientRect().top < window.innerHeight } : null; }, PB);
    ok(opened && opened.open && opened.focus && opened.seen && opened.text.includes("Preferred approach: Write in plain words."), "\"Open\" opens that document under \"Reference documents (read only)\" and moves there: " + JSON.stringify(opened));
    let c = await colors(p, CARD);
    ok(c.ink < c.back && c.tagInk < c.tagBack, "light: dark words on a light card");
    await shots(p, "handoff-freelancer-wide", dela(p).locator(CARD + " .ho-rules"));
    await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
    c = await colors(p, CARD);
    ok(c.ink > c.back && c.tagInk > c.tagBack, "dark: light words on a dark card, for the sentences and for the marks: " + JSON.stringify(c));
    await p.emulateMedia({ colorScheme: "light" });
    // A link gives no access: the freelancer has no way to the firm's document through its own address
    await p.goto(`${BASE}/page/DELA-App?uid=${INVITED}&plan=&tab=library&pb=${B}`);
    await p.waitForTimeout(1500);
    t = await text(p);
    ok(!t.includes("Send the final invoice") && !t.includes("Bill a matter"), "opening the firm's document by its address shows the freelancer nothing of it");
    await s.ctx.close();

    // ---------- The same copy on a phone ----------
    s = await open(browser, INVITED, "&tab=work&gig=" + GIG, PHONE); p = s.page;
    await waitFor(p, "The work handed to you");
    st = await handoff(p, CARD);
    ok(await fits(p) && st.rules.length === 3 && st.items.length === 2, "on a phone the copy shows the same rules and related documents, and the page is not wider than the screen");
    const wideBits = await inShadow(p, (r) => [].filter.call(r.querySelectorAll(".card.watermarked .ho-rules *, .card.watermarked .ho-related *"), (x) => x.getBoundingClientRect().right > window.innerWidth + 1).length);
    ok(wideBits === 0, "no sentence, mark or link runs off the side of the phone");
    await shots(p, "handoff-freelancer-phone", dela(p).locator(CARD + " .ho-rules"));
    await s.ctx.close();

    // ---------- A hired freelancer: the title only of a document that is not shared ----------
    s = await open(browser, HIRED, "&tab=work&gig=" + GIG); p = s.page;
    await waitFor(p, "The work handed to you");
    st = await handoff(p, CARD);
    ok(st.groups.join("|") === "Comes before|Comes next|Used with this" && st.items.map((x) => x.text).join("|") === "Bill a matter|Client letters playbook|Confidentiality policy|Court forms page", "a hired freelancer sees all three groups: " + st.items.map((x) => x.text).join("|"));
    ok(st.items[0].say === "Title only. This document is not shared with this gig." && !st.items[0].open && !st.items[0].href && st.items[2].say === st.items[0].say && !st.items[2].open && st.items[1].open, "a document that is not shared shows its title only, with nothing to open: " + JSON.stringify(st.items[0]));
    ok(JSON.stringify(st.rules.map((x) => x.s)) === JSON.stringify(SENT) && !st.text.includes("Maria Lopez"), "and the same time rules, with roles only");
    t = await text(p);
    ok(!t.includes("Send the final invoice") && !t.includes("Lock your screen"), "nothing of what those documents say is on the page");
    await shots(p, "handoff-hired-wide", dela(p).locator(CARD + " .ho-related"));
    await s.ctx.close();

    // ---------- A document made before these fields ----------
    s = await open(browser, INVITED, "&tab=work&gig=" + OLDGIG); p = s.page;
    await waitFor(p, "The work handed to you");
    st = await handoff(p, CARD);
    ok(st.rules.length === 1 && st.rules[0].s === "Within 2 business days of the last invoice." && st.rules[0].hard === "" && st.rules[0].from === "Where this comes from: Firm policy 4" && !st.text.includes("2027"), "an older document's Timing sentence reads as one rule, without its old \"verify by\" date: " + JSON.stringify(st.rules));
    ok(st.groups.join("|") === "Used with this" && st.items.length === 1 && st.items[0].text === "Matter checklist" && !st.items[0].open, "and its older link is listed under \"Used with this\"");
    await s.ctx.close();

    // ---------- The attorney's hand-off: the gig draft's review page ----------
    s = await open(browser, ATT, "&tab=projects&gig=" + DRAFT); p = s.page;
    await dela(p).locator("#gs-continue").waitFor({ timeout: 15000 });
    await dela(p).locator("#gs-continue").click();
    await dela(p).locator("#gs-fl-preview").waitFor({ timeout: 15000 });
    await p.waitForTimeout(400);
    st = await handoff(p, "#gs-fl-preview");
    ok(st.text.startsWith("Exactly what an invited or hired freelancer gets") && JSON.stringify(st.rules.map((x) => x.s)) === JSON.stringify(SENT) && st.rules[0].hard === "Hard deadline" && st.rules[0].from === "Where this comes from: Trust rule 1.15",
      "the attorney's review of the draft shows the same time rules the freelancer gets: " + st.rules.map((x) => x.s).join(" | "));
    ok(st.groups.join("|") === "Comes before|Comes next|Used with this" && st.items.map((x) => x.text + "=" + x.say).join("|") === "Bill a matter=Not shared with this gig. A freelancer you hire sees the title only.|Client letters playbook=Shared with this gig. The freelancer can open it.|Confidentiality policy=Not shared with this gig. A freelancer you hire sees the title only.|Court forms page=",
      "and every related document, each saying what the freelancer gets of it: " + st.items.map((x) => x.text + "=" + x.say).join("|"));
    ok(st.note === "A link gives a freelancer no access. To let them open a document, attach it under \"Reference documents\" on this gig. Only an approved Policy or Playbook can be attached." && st.items.every((x) => !x.open), "with one line on how sharing works, and no \"Open\" button on the attorney's side: " + st.note);
    ok(!st.text.includes("Maria Lopez") && noDate(st.text) && !st.text.includes("Tell the client the matter is closing"), "no person, no date, and no rule of a step the firm keeps");
    await shots(p, "handoff-attorney-review-wide", dela(p).locator("#gs-fl-preview .ho-rules"));
    await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
    c = await colors(p, "#gs-fl-preview");
    ok(c.ink > c.back && c.tagInk > c.tagBack, "dark: the attorney's review is drawn in dark colors too");
    await p.emulateMedia({ colorScheme: "light" });
    await s.ctx.close();
    s = await open(browser, ATT, "&tab=projects&gig=" + DRAFT, PHONE); p = s.page;
    await dela(p).locator("#gs-continue").waitFor({ timeout: 15000 });
    await dela(p).locator("#gs-continue").click();
    await dela(p).locator("#gs-fl-preview").waitFor({ timeout: 15000 });
    await p.waitForTimeout(400);
    st = await handoff(p, "#gs-fl-preview");
    ok(await fits(p) && st.rules.length === 3 && st.items.length === 4, "the attorney's review on a phone shows the same, and fits the screen");
    await shots(p, "handoff-attorney-review-phone", dela(p).locator("#gs-fl-preview .ho-rules"));
    await s.ctx.close();
    // Fix (Stacey 2026-12-29, a screenshot): "Recipient Review & Acceptance" in Ask Dela AI stopped with "That did not
    // work (Node.appendChild: Argument 1 is not an object.)" for a gig draft that hands over the whole document, because
    // a whole document has no "steps 5 and 6 of 8" line to show. A part and a whole document must both open.
    const WHOLE = await gig("handoff-g4", OLD, "Old closing steps, draft", null, "draft");
    const swWs = (await sql("select jsonb_object_agg(key, state) sw from feature_switches where key in ('ask_dela_workspace', 'dela_workspace_v2')"))[0].sw;
    await sql("update feature_switches set state = 'everyone' where key in ('ask_dela_workspace', 'dela_workspace_v2'); select 1");
    try {
      s = await open(browser, ATT, "&tab=delegate&ws=preview&draft=" + WHOLE); p = s.page;
      t = await waitFor(p, "Recipient Review & Acceptance", 15000);
      for (let i = 0; i < 60; i++) { t = await text(p); if (t.includes("That did not work") || t.includes("What successful completion requires")) break; await p.waitForTimeout(250); }
      ok(!t.includes("That did not work") && t.includes("Work package: Old closing steps, draft") && t.includes("What successful completion requires") && t.includes("Archive the file.") && await dela(p).locator("#dw-pack .ho-part").count() === 0 && await dela(p).locator(".dw-off").count() === 3,
        "the recipient preview opens for a draft that hands over the whole document, with every step and no \"steps of\" line: " + t.slice(0, 300).split("\n").join(" | "));
      await s.ctx.close();
      s = await open(browser, ATT, "&tab=delegate&ws=preview&draft=" + DRAFT); p = s.page;
      await waitFor(p, "Recipient Review & Acceptance", 15000);
      for (let i = 0; i < 60; i++) { t = await text(p); if (t.includes("That did not work") || t.includes("What successful completion requires")) break; await p.waitForTimeout(250); }
      ok(!t.includes("That did not work") && (await dela(p).locator("#dw-pack .ho-part").innerText()).includes("The freelancer does steps 5 and 6 of this document's"), "and for a draft that hands over a part, it still says which steps the freelancer does");
      await s.ctx.close();
    } finally { for (const k of Object.keys(swWs || {})) await sql(`update feature_switches set state = '${swWs[k]}' where key = '${k}'; select 1`); }

    // ---------- The attorney's hand-off: the "Delegate" tab of the document ----------
    s = await open(browser, ATT, "&tab=library&pb=" + A); p = s.page;
    await dela(p).locator(".dp-page").waitFor({ timeout: 20000 });
    await dela(p).locator("#dp-open-delegate").click();
    await dela(p).locator("#ew-askbody #ew-delegate #dg-go").waitFor({ timeout: 15000 });
    st = await handoff(p, "#ew-delegate");
    ok(st.rules.length === 4 && st.rules.map((x) => x.s).includes(KEPT) && st.text.includes("The time rules that go with this hand-off:"), "\"Delegate\" with the whole document lists every time rule: " + st.rules.map((x) => x.s).join(" | "));
    await dela(p).locator("#dg-part").check();
    await dela(p).locator("#dg-none").click();
    st = await handoff(p, "#ew-delegate");
    ok(st.rules.length === 0 && st.items.length === 0, "with no step chosen there is nothing to hand over yet");
    await dela(p).locator("#dg-step-5").check();
    await dela(p).locator("#dg-step-6").check();
    await p.waitForTimeout(200);
    st = await handoff(p, "#ew-delegate");
    ok(JSON.stringify(st.rules.map((x) => x.s)) === JSON.stringify(SENT) && st.rules[0].hard === "Hard deadline" && st.rules[0].who === "Bookkeeper" && st.rules[0].from === "Where this comes from: Trust rule 1.15",
      "with steps 5 and 6 chosen, the rules are the ones that go with them, in the same words the freelancer reads: " + st.rules.map((x) => x.s).join(" | "));
    ok(st.groups.join("|") === "Comes before|Comes next|Used with this" && st.items.map((x) => x.text).join("|") === "Bill a matter|Client letters playbook|Confidentiality policy|Court forms page", "and the related documents in their three groups");
    ok(st.note === "A link gives a freelancer no access. To let them open one of these documents, attach it to the gig draft under \"Reference documents\". Only an approved Policy or Playbook can be attached.", "with the line that a link gives no access: " + st.note);
    ok(!st.text.includes("Maria Lopez") && noDate(st.text), "the hand-off names roles only, and no date");
    await dela(p).locator("#dg-step-1").check();
    await p.waitForTimeout(200);
    st = await handoff(p, "#ew-delegate");
    ok(st.rules.length === 4 && st.rules[1].s === KEPT, "ticking step 1 brings its rule into the hand-off");
    await dela(p).locator("#dg-step-1").uncheck();
    await shots(p, "handoff-delegate-wide", dela(p).locator("#ew-delegate #dg-rules"));
    await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
    c = await colors(p, "#ew-delegate");
    ok(c.ink > c.back && c.tagInk > c.tagBack, "dark: the \"Delegate\" tab is drawn in dark colors too");
    await p.emulateMedia({ colorScheme: "light" });
    await s.ctx.close();

    console.log("\nALL " + passed + " CHECKS PASSED");
  } finally {
    await browser.close();
    for (const w of was0) await sql("update feature_switches set state = '" + w.state + "' where key = '" + w.key + "'; select 1");
    for (const w of set0) await sql("update settings set value = " + q(w.v) + "::jsonb where key = '" + w.key + "'; select 1");
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
