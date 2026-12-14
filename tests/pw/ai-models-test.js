// Browser test of the admin card "AI models" (step 130, docs/briefs/step-130-ai-model-choice.md).
// The owner sees which AI runs Dela AI, refreshes the model lists, tests a model, chooses Claude as the main AI with
// OpenAI as the secondary, and saves with a reason. A Team member who is not an owner does not get the card.
// The real admin widget, api and database, with OpenAI and Claude stand-ins (tests/pw/server.ts).
//   node tests/pw/ai-models-test.js   (with tests/pw/server.ts running)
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
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 4000));
}
const dela = (page) => page.locator(".dela-host");
const options = (page, id) => dela(page).locator("#" + id + " option").allTextContents();

const OWN = 4991, SUP = 4992;
const KEYS = ["ai.default_provider", "ai.model.openai", "ai.model.anthropic", "ai.model.transcribe", "ai.secondary_on"];

(async () => {
  const browser = await chromium.launch();
  const was = await sql(`select key, value::text as v from settings where key in (${KEYS.map((k) => "'" + k + "'").join(",")})`);
  try {
    for (const [bd, name, role] of [[OWN, "Olive Modelowner", "owner"], [SUP, "Sid Support", "support"]]) {
      await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
        select dela_ensure_side((select id from people where bd_member_id = ${bd}), 'attorney', 'att_free', 'staff_grant');
        insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null);
        insert into staff_roles (person_id, role) select id, '${role}' from people where bd_member_id = ${bd} and not exists (select 1 from staff_roles r where r.person_id = people.id and r.role = '${role}' and r.revoked_at is null); select 1`);
    }
    await sql(`delete from ai_models; delete from ai_model_refreshes;
      update settings set value = '"openai"' where key = 'ai.default_provider'; update settings set value = '"gpt-5.4-mini"' where key = 'ai.model.openai';
      update settings set value = '"claude-opus-5-5"' where key = 'ai.model.anthropic'; update settings set value = 'false' where key = 'ai.secondary_on'; select 1`);

    // ---------- 1. The owner sees what runs now ----------
    let ctx = await context(browser);
    let page = await ctx.newPage();
    page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
    page.on("dialog", (d) => d.accept());
    await page.goto(`${BASE}/page/DELA-Admin?uid=${OWN}&plan=`);
    await text(page);
    await dela(page).getByRole("tab", { name: "AI and files" }).click();
    let t = await waitFor(page, "Now running.");
    ok(t.includes("AI models") && t.includes("Main AI: OpenAI, gpt-5.4-mini. Secondary AI: Claude, claude-opus-5-5 (off). Speech to text: gpt-transcribe."), "the card says which AI and model run now, and that the secondary is off");
    ok(t.includes("The lists have not been read yet: press \"Refresh the list now\"."), "before the first refresh the card says how to fill the lists");
    ok((await options(page, "aim-openai")).join("|") === "gpt-5.4-mini" && (await options(page, "aim-anthropic")).join("|") === "claude-opus-5-5", "the model in use shows in each dropdown even with an empty list");

    // ---------- 2. Refresh the list now ----------
    await dela(page).getByRole("button", { name: "Refresh the list now" }).click();
    await waitFor(page, "OpenAI: 4 models.");
    t = await waitFor(page, "Last refresh: ");
    ok(t.includes("Claude: 2 models."), "the refresh says how many models each provider offers");
    const oa = await options(page, "aim-openai"), cl = await options(page, "aim-anthropic"), sp = await options(page, "aim-speech");
    ok(oa.join("|") === "gpt-5.4|gpt-5.4-mini", "the OpenAI dropdown lists the chat models, newest first, and no speech or embedding model: " + oa.join("|"));
    ok(cl.join("|") === "Claude Sonnet 5.5 (claude-sonnet-5-5)|Claude Opus 5.5 (claude-opus-5-5)", "the Claude dropdown lists Claude's models by name, newest first: " + cl.join("|"));
    ok(sp.join("|") === "gpt-transcribe|whisper-1", "the speech dropdown lists only speech models: " + sp.join("|"));
    ok(!oa.concat(cl).some((x) => x.includes("New")), "nothing is marked New on the first fill");
    ok(await dela(page).locator("#aim-openai").inputValue() === "gpt-5.4-mini" && await dela(page).locator("#aim-anthropic").inputValue() === "claude-opus-5-5", "the refresh did not change the chosen models");

    // A model that appears later is marked New, and the choice still does not move
    await sql(`insert into ai_models (provider, model_id, kind, display_name, released_at) values ('anthropic', 'claude-opus-6', 'chat', 'Claude Opus 6', now()); select 1`);
    await page.reload();
    await text(page);
    await dela(page).getByRole("tab", { name: "AI and files" }).click();
    await waitFor(page, "Now running.");
    ok((await options(page, "aim-anthropic"))[0] === "Claude Opus 6 (claude-opus-6) - New", "a newly released model is first in the list and marked New");
    ok(await dela(page).locator("#aim-anthropic").inputValue() === "claude-opus-5-5", "a new release never changes the chosen model");
    await sql(`delete from ai_models where model_id = 'claude-opus-6'; select 1`);

    // ---------- 3. Test this model ----------
    await dela(page).locator("#aim-anthropic").selectOption("claude-sonnet-5-5");
    await dela(page).getByRole("button", { name: "Test this model" }).nth(1).click();
    t = await waitFor(page, "Claude (claude-sonnet-5-5) answered in");
    ok(t.includes("Claude here"), "\"Test this model\" shows the model's answer");
    ok((await sql("select value::text as v from settings where key = 'ai.model.anthropic'"))[0].v === '"claude-opus-5-5"', "testing a model does not save it");

    // ---------- 4. Nothing changed, then Claude as the main AI with the secondary on ----------
    await dela(page).locator("#aim-anthropic").selectOption("claude-opus-5-5");
    await dela(page).getByRole("button", { name: "Save AI models" }).click();
    await waitFor(page, "Nothing changed.");
    await dela(page).locator("#aim-anthropic").selectOption("claude-sonnet-5-5");
    await dela(page).locator("#aim-main").selectOption("anthropic");
    await dela(page).locator("#aim-second").selectOption("true");
    await dela(page).locator("#aim-reason").fill("Browser test: Claude as the main AI");
    await dela(page).getByRole("button", { name: "Save AI models" }).click();
    await waitFor(page, "Saved. Dela AI uses these choices from the next request.");
    t = await waitFor(page, "Main AI: Claude, claude-sonnet-5-5. Secondary AI: OpenAI, gpt-5.4-mini (steps in when the main AI fails).");
    const now = Object.fromEntries((await sql(`select key, value::text as v from settings where key in (${KEYS.map((k) => "'" + k + "'").join(",")})`)).map((r) => [r.key, r.v]));
    ok(now["ai.default_provider"] === '"anthropic"' && now["ai.model.anthropic"] === '"claude-sonnet-5-5"' && now["ai.secondary_on"] === "true" && now["ai.model.openai"] === '"gpt-5.4-mini"', "the choices are saved as settings: " + JSON.stringify(now));
    ok(Number((await sql("select count(*)::int as n from settings_history where reason = 'Browser test: Claude as the main AI' and key in ('ai.default_provider', 'ai.model.anthropic', 'ai.secondary_on')"))[0].n) === 3, "each change is in the settings history with the reason typed");
    ok(t.includes("Which model answered, last 7 days (Lawfecta's key)"), "the card has the table of which model answered");
    await dela(page).locator("#ai-models").screenshot({ path: path.join(SHOTS, "130-admin-ai-models.png") });

    // ---------- 5. Ask Dela AI now runs on Claude ----------
    const used0 = Number((await sql("select count(*)::int as n from ai_usage where provider = 'anthropic' and source = 'lawfecta' and task = 'key_test'"))[0].n);
    ok(used0 >= 1, "the test question is in the usage log on Lawfecta's Claude key");
    await ctx.close();

    // ---------- 6. A Team member who is not an owner does not get the card ----------
    ctx = await context(browser);
    page = await ctx.newPage();
    page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
    await page.goto(`${BASE}/page/DELA-Admin?uid=${SUP}&plan=`);
    t = await text(page);
    const tab = dela(page).getByRole("tab", { name: "AI and files" });
    if (await tab.count()) { await tab.click(); await page.waitForTimeout(800); t = await text(page); }
    ok(!t.includes("Now running.") && !(await dela(page).locator("#ai-models").count()), "a Team member who is not an owner sees no \"AI models\" card");
    await ctx.close();
    console.log("\nAll " + passed + " checks passed.");
  } catch (e) {
    console.error(e.message || e);
    process.exitCode = 1;
  } finally {
    for (const r of was) await sql(`update settings set value = '${r.v.replace(/'/g, "''")}'::jsonb where key = '${r.key}'; select 1`).catch(() => {});
    await sql("delete from ai_models; select 1").catch(() => {});
    await browser.close();
  }
})();
