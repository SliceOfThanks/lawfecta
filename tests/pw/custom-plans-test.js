// Step 97b: custom plans that lower the fee (docs/briefs/step-97b-custom-plans.md). The owner, on the admin Plans page:
// "New custom plan", a mistake (a fee that is not lower), a draft, Approve, giving it to a member by member number,
// the member's Subscription page showing the fee they are charged, Take back, Retire. A team member who is not the
// owner sees the plans without the buttons.
//   node tests/pw/custom-plans-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(__dirname, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0, popups = [];
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, uid, query, widget) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => { popups.push(d.message()); d.accept(); });
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); const f = u.pathname.split("@")[1].split("/").slice(1).join("/"); route.fulfill({ path: path.join(ROOT, f), contentType: f.endsWith(".png") ? "image/png" : "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget || "DELA-App"}?uid=${uid}&plan=${query || ""}`);
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(200);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2500));
}
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const person = (bd) => `(select id from people where bd_member_id = ${bd})`;
async function makeMember(bd, side, plan, name) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side(${person(bd)}, '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}
const staff = (bd, role) => sql(`insert into staff_roles (person_id, role) select ${person(bd)}, '${role}' where not exists (select 1 from staff_roles where person_id = ${person(bd)} and role = '${role}' and revoked_at is null); select 1`);
const OWNER = 6471, HELPER = 6472, ATT = 6473, FREE_FL = 6474; // numbers no other suite uses
const NAME = "CoLab Partner " + (Date.now() % 100000);
const card = (p) => dela(p).locator("#custom-plans .card[data-cp]", { hasText: NAME });
const cardText = (p) => card(p).first().innerText();

(async () => {
  const browser = await chromium.launch();
  let s, p, t, before = null;
  try {
    before = (await sql("select jsonb_object_agg(key, state) sw from feature_switches where key in ('new_layout', 'profiles')"))[0].sw;
    await sql("update feature_switches set state = 'everyone' where key in ('new_layout', 'profiles'); select 1");
    await makeMember(OWNER, "attorney", "att_free", "Olive Owner");
    await makeMember(HELPER, "attorney", "att_free", "Sana Support");
    await makeMember(ATT, "attorney", "att_pro", "Ava Partner");
    await staff(OWNER, "owner");
    await staff(HELPER, "support");
    await sql(`update side_profiles set custom_plan = null, custom_source = null where person_id = ${person(ATT)}; select 1`);

    // ---------- The owner makes a custom plan ----------
    s = await open(browser, OWNER, "&tab=plans", "DELA-Admin"); p = s.page;
    await dela(p).locator("#custom-plans").waitFor({ timeout: 10000 });
    t = await sr(p, "return r.querySelector('#custom-plans').innerText");
    ok(t.includes("A custom plan gives chosen members a lower platform fee") && t.includes("New custom plan"), "the Plans page has the card \"Custom plans\" with the button \"New custom plan\"");
    ok(await sr(p, "return r.querySelector('#cp-form').hidden"), "the form is closed until asked for");
    await dela(p).locator("#cp-new").click();
    ok(!(await sr(p, "return r.querySelector('#cp-form').hidden")) && (await sr(p, "return r.activeElement && r.activeElement.id")) === "cp-name", "\"New custom plan\" opens four boxes with the cursor in the name");
    const labels = await sr(p, "return [...r.querySelectorAll('#cp-form label > span')].map((x) => x.textContent)");
    ok(labels.length === 4 && labels[0] === "Who it is for" && labels[2].startsWith("Platform fee, in percent"), "the four boxes are labelled: " + labels.join(" | "));
    // A fee that is not lower is refused in plain words
    await dela(p).locator("#cp-name").fill(NAME);
    await dela(p).locator("#cp-fee").fill("5");
    await dela(p).locator("#cp-create").click();
    await waitFor(p, "A custom plan is for a fee lower than the standard fee");
    ok((await sql(`select count(*)::int n from custom_plans where name = '${NAME}'`))[0].n === 0, "5% is the standard fee: nothing is saved, and the page says to type a lower percent");
    await dela(p).locator("#cp-fee").fill("3");
    await dela(p).locator("#cp-create").click();
    await card(p).first().waitFor({ timeout: 8000 });
    t = await cardText(p);
    ok(t.includes("Draft: nobody has it yet") && t.includes("3% platform fee for attorneys (client side). The standard fee is 5%.") && t.includes("Approve") && t.includes("Throw the draft away"), "the plan is saved as a draft with its fee and the standard fee side by side: " + t.replace(/\n/g, " | "));
    await p.screenshot({ path: path.join(SHOTS, "97b-1-draft.png"), fullPage: true });

    // ---------- Approve, then give it to a member ----------
    popups = [];
    await card(p).getByRole("button", { name: "Approve", exact: true }).click();
    await card(p).locator(".badge", { hasText: "Approved" }).waitFor({ timeout: 8000 });
    ok(popups.length === 1 && popups[0].includes("are charged 3% instead of 5%") && popups[0].includes("cannot be changed afterwards"), "Approve asks first and says what it means: " + popups[0]);
    t = await cardText(p);
    ok(t.includes("Members on it: 0") && t.includes("Give to this member") && t.includes("Link to a website plan") && t.includes("Retire this plan"), "approved: who has it, giving it, linking it and retiring it are on the card");
    await card(p).getByRole("button", { name: "Give to this member" }).click();
    ok((await sql(`select count(*)::int n from side_profiles where custom_plan is not null and person_id = ${person(ATT)}`))[0].n === 0, "\"Give to this member\" with no number does nothing");
    await card(p).getByLabel("Member number to give " + NAME + " to").fill("999999991");
    await card(p).getByRole("button", { name: "Give to this member" }).click();
    await waitFor(p, "No Dela AI member has this member number.");
    await card(p).getByLabel("Member number to give " + NAME + " to").fill(String(ATT));
    await card(p).getByRole("button", { name: "Give to this member" }).click();
    await card(p).locator("td", { hasText: "Ava Partner (member " + ATT + ")" }).waitFor({ timeout: 8000 });
    t = await cardText(p);
    ok(t.includes("Members on it: 1") && t.includes("Attorney Pro") && t.includes("Given by hand") && t.includes("Take back"), "the member is listed with their own standard plan, and can be taken off again");
    const fees = (await sql(`select dela_plan_fee_bps(${person(ATT)}, 'attorney') a, dela_plan_fee_bps(${person(HELPER)}, 'attorney') b, (select plan_code from side_profiles where person_id = ${person(ATT)} and side = 'attorney') plan`))[0];
    ok(fees.a === 300 && fees.b === 500 && fees.plan === "att_pro", "on the server the member is charged 3%, everyone else 5%, and the member's own plan is unchanged: " + JSON.stringify(fees));
    await p.screenshot({ path: path.join(SHOTS, "97b-2-approved.png"), fullPage: true });
    await s.ctx.close();

    // ---------- The member sees the fee they are charged ----------
    s = await open(browser, ATT, "&tab=subscription"); p = s.page;
    t = await waitFor(p, "Platform fee on jobs");
    ok(t.includes("3% with your \"" + NAME + "\" plan (the standard fee is 5%)"), "the member's Subscription page says 3% with the plan's name, and what the standard fee is");
    await p.screenshot({ path: path.join(SHOTS, "97b-3-member.png"), fullPage: true });
    await s.ctx.close();
    s = await open(browser, HELPER, "&tab=subscription"); p = s.page;
    t = await waitFor(p, "Platform fee on jobs");
    ok(!t.includes(NAME) && t.includes("5%"), "another member sees 5% and nothing of the custom plan");
    await s.ctx.close();
    // Step 153: a freelancer on Free reads the Free plan's fee and the paid plans' fee; on a paid plan, the paid fee
    await makeMember(FREE_FL, "freelancer", "fl_free", "Fay Free");
    s = await open(browser, FREE_FL, "&tab=subscription"); p = s.page;
    t = await waitFor(p, "Platform fee on jobs");
    let fn = await dela(p).locator("#sub-fee-note").innerText();
    ok(fn.includes("you do not need a subscription to be hired") && fn.includes("On the Free plan the platform fee on a job is 7.5%") && fn.includes("On Freelancer Plus or higher it is 5%"), "a freelancer on Free: the Subscription page says 7.5% on Free and 5% on a paid plan: " + fn);
    ok(/Platform fee on jobs[\s\S]{0,40}7\.5%/.test(t), "and the plan's own line shows 7.5%");
    await p.screenshot({ path: path.join(SHOTS, "153-subscription-free.png"), fullPage: true });
    await s.ctx.close();
    await sql(`update side_profiles set plan_code = 'fl_plus' where side = 'freelancer' and person_id = ${person(FREE_FL)}; select 1`);
    s = await open(browser, FREE_FL, "&tab=subscription"); p = s.page;
    t = await waitFor(p, "Platform fee on jobs");
    fn = await dela(p).locator("#sub-fee-note").innerText();
    ok(fn.includes("Freelancers on the Free plan pay a 7.5% platform fee on a job. Paid plans pay 5%.") && /Platform fee on jobs[\s\S]{0,40}5%/.test(t) && !/Platform fee on jobs[\s\S]{0,40}7\.5%/.test(t), "on a paid plan the page says 5% for them: " + fn);
    await s.ctx.close();

    // ---------- A team member who is not the owner looks, without buttons ----------
    s = await open(browser, HELPER, "&tab=plans", "DELA-Admin"); p = s.page;
    await card(p).first().waitFor({ timeout: 10000 });
    t = await sr(p, "return r.querySelector('#custom-plans').innerText");
    ok(t.includes(NAME) && t.includes("1 member on it.") && !t.includes("New custom plan") && !t.includes("Retire this plan") && !t.includes("Give to this member"), "a team member who is not the owner sees the plan and how many have it, with no button to change anything");
    await s.ctx.close();

    // ---------- Take back, give again, retire ----------
    s = await open(browser, OWNER, "&tab=plans", "DELA-Admin"); p = s.page;
    await card(p).first().waitFor({ timeout: 10000 });
    // The button is named after the member, whose name the sign-in above may have changed
    await card(p).getByRole("button", { name: /^Take the plan back from / }).click();
    await waitFor(p, "Members on it: 0");
    ok((await sql(`select dela_plan_fee_bps(${person(ATT)}, 'attorney') a`))[0].a === 500, "\"Take back\" puts the member on the standard fee");
    // Fix (agent check of step 153, step 24): the fee box of a standard plan is locked, and it has to look locked.
    // It was white with dark text, the same as the two price boxes above it
    await p.getByRole("button", { name: "Edit", exact: true }).first().click();
    await waitFor(p, "Back to plans");
    ok(await sr(p, "const f = r.querySelector('#plan-fee'), m = r.querySelector('.card input[type=number]:not(#plan-fee)'); return f.disabled && getComputedStyle(f).backgroundColor !== getComputedStyle(m).backgroundColor && getComputedStyle(f).cursor === 'not-allowed'"), "the locked fee box of a standard plan is greyed, unlike the price boxes");
    await p.getByRole("button", { name: "Back to plans" }).click();
    await card(p).first().waitFor({ timeout: 10000 });
    await card(p).getByLabel("Member number to give " + NAME + " to").fill(String(ATT));
    await card(p).getByRole("button", { name: "Give to this member" }).click();
    await waitFor(p, "Members on it: 1");
    popups = [];
    await card(p).getByRole("button", { name: "Retire this plan" }).click();
    await card(p).locator(".badge", { hasText: "Retired" }).waitFor({ timeout: 8000 });
    ok(popups.length === 1 && popups[0].includes("Its 1 member is charged the standard fee on new agreements from now on") && popups[0].includes("cannot be undone"), "Retire asks first and says who is affected: " + popups[0]);
    const end = (await sql(`select dela_plan_fee_bps(${person(ATT)}, 'attorney') a, (select status from custom_plans where name = '${NAME}') st, (select count(*)::int from side_profiles where custom_plan is not null and person_id = ${person(ATT)}) has`))[0];
    ok(end.a === 500 && end.st === "retired" && end.has === 0, "retired: the member is back on 5% and the plan is kept on record: " + JSON.stringify(end));
    t = await cardText(p);
    ok(!t.includes("Give to this member") && !t.includes("Retire this plan") && t.includes("It gave attorneys (client side) a platform fee of 3%. Nobody is on it now; it is kept for the record."), "a retired plan has no buttons left and reads as past: " + t.replace(/\n/g, " | "));
    ok(await sr(p, "return !r.querySelector('#cp-fee').placeholder"), "the fee box is empty, with no grey number that looks typed in");
    await s.ctx.close();
    console.log("\nALL " + passed + " CHECKS PASSED");
  } finally {
    if (before) await sql(`update feature_switches f set state = x.value from jsonb_each_text('${JSON.stringify(before)}'::jsonb) x where f.key = x.key; select 1`).catch(() => {});
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
