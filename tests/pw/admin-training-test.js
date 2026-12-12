// Browser test of the admin page "Dela AI training" (step 122b, docs/briefs/step-122-dela-ai-guided-conversation.md).
// The Lawfecta Team writes training for a top-level category and a state rule: the page is in the menu, each form
// shows the sensitive data notice, a refused form says why in plain words, "Save draft", "Make live" and "Retire" do
// what they say and keep every version, two clicks make one entry, and a member who is not on the Team sees nothing.
//   node tests/pw/admin-training-test.js   (with tests/pw/server.ts running)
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
async function context(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await ctx.route("https://fonts.googleapis.com/**", (r) => r.abort());
  return ctx;
}
async function load(page, widget, uid, query) {
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=${query || ""}`);
  return text(page);
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 3000));
}
const dela = (page) => page.locator(".dela-host");

const OWN = 4985, MEM = 4986;
const MK = "p9851", HR = "p9852", SUB = "s9851";
const mine = `(select id from people where bd_member_id = ${OWN})`;
// Kept versions cannot be deleted in real use; the test's own rows go, so other suites find the database as it was
async function cleanUp() {
  await sql(`alter table dela_training_versions disable trigger dela_training_versions_append_only;
    alter table dela_state_rule_versions disable trigger dela_state_rule_versions_append_only;
    delete from dela_training_versions where training_id in (select id from dela_training where created_by = ${mine});
    delete from dela_state_rule_versions where rule_id in (select id from dela_state_rules where created_by = ${mine});
    alter table dela_training_versions enable trigger dela_training_versions_append_only;
    alter table dela_state_rule_versions enable trigger dela_state_rule_versions_append_only;
    delete from dela_training where created_by = ${mine}; delete from dela_state_rules where created_by = ${mine};
    delete from bd_categories where key in ('${MK}', '${HR}', '${SUB}'); select 1`);
}

(async () => {
  const browser = await chromium.launch();
  let ctx;
  const before = (await sql("select state from feature_switches where key = 'dela_training'"))[0].state;
  try {
    for (const [bd, name, side, plan] of [[OWN, "Tia Trainingowner", "attorney", "att_free"], [MEM, "Milo Member", "freelancer", "fl_free"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
    }
    await sql(`insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = ${OWN} and not exists (select 1 from staff_roles r where r.person_id = people.id and r.role = 'owner' and r.revoked_at is null); select 1`);
    await cleanUp();
    await sql(`update feature_switches set state = 'off' where key = 'dela_training';
      insert into bd_categories (key, kind, bd_id, top_key, parent_key, name, sort) values ('${MK}', 'top', 9851, '${MK}', null, 'Marketing & Business Development', 9851),
        ('${HR}', 'top', 9852, '${HR}', null, 'Human Resources', 9852), ('${SUB}', 'sub', 98510, '${MK}', null, 'Email Marketing', 1); select 1`);
    const count = async (q) => Number((await sql(q))[0].n);

    // ---------- 1. The page is in the menu and opens with its two tabs ----------
    ctx = await context(browser);
    let page = await ctx.newPage();
    page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
    page.on("dialog", (d) => d.accept());
    let t = await load(page, "DELA-Admin", OWN, "&tab=help");
    ok(t.includes("Dela AI training"), "the admin menu lists \"Dela AI training\"");
    await load(page, "DELA-Admin", OWN, "&tab=training");
    t = await waitFor(page, "While it is off, Dela AI uses nothing from this page");
    ok(t.includes("The switch dela_training is off."), "the page says the switch is off");
    ok(await dela(page).locator("#trn-tab-cat").getAttribute("aria-selected") === "true" && (await dela(page).locator("#trn-tab-cat").innerText()).trim() === "Category training"
      && (await dela(page).locator("#trn-tab-rules").innerText()).trim() === "State rules", "two tabs: \"Category training\" (open) and \"State rules\"");
    ok(!t.includes("—"), "no em dashes on the page");
    const sel = dela(page).locator("#trn-top");
    await sel.selectOption(MK);
    t = await waitFor(page, "No training for this category yet");
    ok((await sel.locator("option").allInnerTexts()).some((x) => x.trim() === "Marketing & Business Development"), "the select lists the website's top-level categories");

    // ---------- 2. Add training: the notice, a refused form, a draft ----------
    await dela(page).locator("#trn-add").click();
    t = await waitFor(page, "Add training");
    ok((await dela(page).locator("#trn-sensitive").innerText()).startsWith("Never enter sensitive data"), "the form shows the sensitive data notice at the top");
    ok(await dela(page).locator("#trn-f-top").inputValue() === MK, "the form starts on the category chosen in the list");
    ok(["Save draft", "Make live"].every((b) => t.includes(b)) && await dela(page).locator("#trn-retire").count() === 0, "a new entry has \"Save draft\" and \"Make live\", and no \"Retire\" yet");
    ok((await dela(page).locator("#trn-f-subs label").allInnerTexts()).map((x) => x.trim()).join("|") === "Email Marketing", "the sub categories of the chosen category are offered as checkboxes");
    await dela(page).locator("#trn-save").click();
    await waitFor(page, "Write a title of at least 3 characters.");
    await dela(page).locator("#trn-f-title").fill("Email campaigns");
    await dela(page).locator("#trn-f-body").fill("The client's SSN is 123-45-6789.");
    await dela(page).locator("#trn-save").click();
    await waitFor(page, "Sensitive data never goes in Dela AI");
    ok(await count(`select count(*) as n from dela_training where created_by = ${mine}`) === 0, "a refused form saves nothing");
    await dela(page).locator("#trn-f-body").fill("Ask who approves each email before it is sent, and who owns the list.");
    await dela(page).locator("#trn-f-subs input").first().check();
    await dela(page).locator("#trn-f-keys").fill("Newsletter, drip campaign");
    await dela(page).locator("#trn-save").dblclick();
    await waitFor(page, "Version 1");
    ok((await dela(page).locator("#trn-state .badge").innerText()).trim() === "Draft", "\"Save draft\" saves it as a draft, version 1");
    ok(await count(`select count(*) as n from dela_training where created_by = ${mine}`) === 1, "two clicks on \"Save draft\" make one entry");
    ok(await dela(page).locator("#trn-retire").count() === 1, "a saved entry has \"Retire\"");
    await page.screenshot({ path: path.join(SHOTS, "admin-training-form.png"), fullPage: true });

    // ---------- 3. Make live, edit, versions ----------
    await dela(page).locator("#trn-live").click();
    await waitFor(page, "Version 2");
    ok((await dela(page).locator("#trn-state .badge").innerText()).trim() === "Live", "\"Make live\" on a saved draft makes it Live, version 2");
    await dela(page).locator("#trn-f-body").fill("Ask who approves each email before it is sent, who owns the list, and who checks the links.");
    await dela(page).locator("#trn-live").click();
    await waitFor(page, "Version 4");
    const row = (await sql(`select status, version, body, sub_keys, keywords from dela_training where created_by = ${mine}`))[0];
    ok(row.status === "live" && row.version === 4 && row.body.includes("who checks the links") && row.sub_keys.join() === SUB && row.keywords.join("|") === "newsletter|drip campaign",
      "\"Make live\" on a changed form saves the change and makes it Live");
    const hist = (await sql(`select version || ':' || action as v from dela_training_versions where training_id in (select id from dela_training where created_by = ${mine}) order by version`)).map((x) => x.v).join(" ");
    ok(hist === "1:created 2:live 3:saved 4:live", "every version is kept (" + hist + ")");
    await dela(page).locator("#trn-back").click();
    t = await waitFor(page, "+ Add training");
    const cells = (await dela(page).locator("#trn-table tbody tr").first().locator("td").allInnerTexts()).map((x) => x.trim());
    ok(cells[0] === "Email campaigns" && cells[1] === "Live" && cells[2] === "4" && cells[3].includes(" by "), "the list shows the title, the status, the version and who changed it last: " + cells.join(" | "));
    ok((await sel.locator("option").allInnerTexts()).some((x) => x.trim() === "Marketing & Business Development (1 Live)"), "the select counts the Live entries of a category");
    await page.screenshot({ path: path.join(SHOTS, "admin-training-list.png"), fullPage: true });
    await dela(page).locator("#trn-top").selectOption(HR);
    await waitFor(page, "No training for this category yet");
    ok(await dela(page).locator("#trn-table").count() === 0, "another category does not show the marketing entry");
    await dela(page).locator("#trn-top").selectOption(MK);
    await waitFor(page, "Email campaigns");
    await dela(page).getByRole("button", { name: "Edit Email campaigns", exact: true }).click();
    await waitFor(page, "Version 4");
    await dela(page).locator("#trn-retire").click();
    await waitFor(page, "Version 5");
    ok((await dela(page).locator("#trn-state .badge").innerText()).trim() === "Retired", "\"Retire\" takes it out of use and keeps it");
    await dela(page).locator("#trn-back").click();
    await waitFor(page, "+ Add training");

    // ---------- 4. State rules ----------
    await dela(page).locator("#trn-tab-rules").click();
    t = await waitFor(page, "No state rules yet.");
    await dela(page).locator("#trn-rule-add").click();
    t = await waitFor(page, "Add state rule");
    ok((await dela(page).locator("#trn-sensitive").innerText()).startsWith("Never enter sensitive data"), "the rule form shows the sensitive data notice");
    ok((await dela(page).locator("#trn-rule-note").innerText()).trim() === "Dela AI recommends a Live rule to attorneys and asks them to confirm it. Check the source before you make a rule Live.", "and the notice about checking the source");
    ok(["State", "Topic", "Categories it applies to", "Trigger words", "What the playbook must contain", "Source link", "Effective from", "Effective until", "Save draft", "Make live"].every((x) => t.includes(x)), "the form has every box and button");
    const states = (await dela(page).locator("#trn-r-state option").allInnerTexts()).map((x) => x.trim());
    ok(states[0] === "All states (US)" && states.includes("California") && states.length === 52, "the state select starts with \"All states (US)\" and lists the 50 states and the District of Columbia");
    await dela(page).locator("#trn-r-state").selectOption("CA");
    await dela(page).locator("#trn-r-topic").fill("Test rule about AI use");
    await dela(page).locator("#trn-r-tops input[value=" + MK + "]").check();
    await dela(page).locator("#trn-r-triggers").fill("AI, research");
    await dela(page).locator("#trn-r-need").fill("TEST ONLY: the playbook names who checks AI output.");
    await dela(page).locator("#trn-r-source").fill("http://example.com/rule");
    await dela(page).locator("#trn-save").click();
    await waitFor(page, "Use the source's full https address");
    await dela(page).locator("#trn-r-source").fill("");
    await dela(page).locator("#trn-r-from").fill("2026-01-01");
    await dela(page).locator("#trn-live").click();
    await waitFor(page, "Add the source link before you make the rule Live.");
    const r1 = (await sql(`select status, version from dela_state_rules where created_by = ${mine}`))[0];
    ok(r1.status === "draft" && r1.version === 1, "a rule with no source is saved as a draft and does not go Live");
    await dela(page).locator("#trn-r-source").fill("https://example.com/ca/rule");
    await dela(page).locator("#trn-live").click();
    await waitFor(page, "Version 3");
    ok((await dela(page).locator("#trn-state .badge").innerText()).trim() === "Live", "with its source the rule goes Live");
    const r2 = (await sql(`select state, status, top_keys, triggers, source_url, effective_from::text as f, effective_until from dela_state_rules where created_by = ${mine}`))[0];
    ok(r2.state === "CA" && r2.status === "live" && r2.top_keys.join() === MK && r2.triggers.join("|") === "ai|research" && r2.source_url === "https://example.com/ca/rule" && r2.f === "2026-01-01" && r2.effective_until === null,
      "the rule is kept as entered");
    ok(await count(`select count(*) as n from dela_state_rules where created_by = ${mine}`) === 1, "the refused tries made no second rule");
    await page.screenshot({ path: path.join(SHOTS, "admin-training-rule-form.png"), fullPage: true });
    await dela(page).locator("#trn-back").click();
    await waitFor(page, "+ Add state rule");
    const rc = (await dela(page).locator("#trn-rules-table tbody tr").first().locator("td").allInnerTexts()).map((x) => x.trim());
    ok(rc[0] === "California" && rc[1] === "Test rule about AI use" && rc[2] === "Live" && rc[3] === "From 2026-01-01", "the table shows the state, the topic, the status and the dates: " + rc.join(" | "));
    await page.screenshot({ path: path.join(SHOTS, "admin-training-rules.png"), fullPage: true });
    // A Live rule whose dates are over says so
    await sql(`update dela_state_rules set effective_until = date '2026-02-01' where created_by = ${mine}; select 1`);
    await load(page, "DELA-Admin", OWN, "&tab=training");
    await waitFor(page, "While it is off");
    await dela(page).locator("#trn-tab-rules").click();
    await waitFor(page, "Not in effect today");
    await dela(page).getByRole("button", { name: "Edit Test rule about AI use", exact: true }).click();
    await waitFor(page, "Version 3");
    await dela(page).locator("#trn-retire").click();
    await waitFor(page, "Version 4");
    ok((await dela(page).locator("#trn-state .badge").innerText()).trim() === "Retired", "\"Retire\" retires the rule");
    ok(await count(`select count(*) as n from audit_log where actor_id = ${mine} and object_type in ('dela_training', 'dela_state_rule')`) >= 9, "every change is in the audit record");
    await ctx.close();

    // ---------- 5. A member who is not on the Team never sees the page ----------
    ctx = await context(browser);
    page = await ctx.newPage();
    page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
    t = await load(page, "DELA-Admin", MEM, "&tab=training");
    ok(t.includes("Lawfecta Team only") && !t.includes("Category training") && !t.includes("State rules"), "a member who is not on the Team sees \"Lawfecta Team only\" and no training page");
    await ctx.close();
    console.log("\nAll " + passed + " checks passed.");
  } catch (e) {
    console.error(e.message || e);
    process.exitCode = 1;
  } finally {
    await cleanUp().catch((e) => console.error("clean up: " + e.message));
    await sql(`update feature_switches set state = '${before}' where key = 'dela_training'; select 1`).catch(() => {});
    await browser.close();
  }
})();
