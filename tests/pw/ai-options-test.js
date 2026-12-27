// Step 143 (docs/briefs/step-143-ai-options.md), switch settings_tabs: Settings in three tabs (General, Subscription,
// AI options). This suite checks the AI options page (the status box, the MCP connector box and the own account box in
// every state), General without the AI cards, the Home card "Have an OpenAI or Claude API key?", the pointers from other
// pages, and that with the switch off the page is the one from before. The two setups have their own suite; here they
// are only opened and left.
// Needs tools/dbtest.sh, then tests/pw/server.ts.   node tests/pw/ai-options-test.js
const { chromium } = require("playwright");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const API = BASE + "/api";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
const b64u = (b) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const REDIRECT = "https://claude.ai/api/mcp/auth_callback";
const MEMBER_OPENAI = "sk-proj-member-browser-test-key-1111111111"; // rules-ok: made-up test key

// Members of this suite only (no other suite uses 14301 to 14306)
const ATT = 14301, FL = 14302, OWN = 14303, MEM = 14304, UNL = 14305, CLD = 14306;
const person = (bd) => `(select id from people where bd_member_id = ${bd})`;
const SWITCHES = "'settings_tabs', 'new_layout', 'byok', 'ai_generation', 'voice_input', 'mcp_connector', 'profiles', 'usage_sidebar', 'usage_sidebar_fl', 'ask_dela_workspace'";

async function makeMember(bd, side, plan, name) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side(${person(bd)}, '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}
const sw = (key, state) => sql(`update feature_switches set state = '${state}' where key = '${key}'; select 1`);
// A saved key put straight in the database (it cannot be tested with its company: the suite presses "Test key" only on
// the key saved through the page)
const putKey = (bd, side, provider, last4, more) => sql(`delete from ai_keys where scope = 'person' and person_id = ${person(bd)} and side = '${side}';
  insert into ai_keys (id, scope, person_id, side, provider, ciphertext, last4, added_by${more ? ", " + Object.keys(more).join(", ") : ""})
  values (gen_random_uuid(), 'person', ${person(bd)}, '${side}', '${provider}', 'not-a-real-key', '${last4}', ${person(bd)}${more ? ", " + Object.values(more).join(", ") : ""}); select 1`);
const mode = (bd, side, m) => sql(`insert into ai_prefs (person_id, side, mode) values (${person(bd)}, '${side}', '${m}') on conflict (person_id, side) do update set mode = excluded.mode; select 1`);
const modeNow = async (bd, side) => ((await sql(`select mode from ai_prefs where person_id = ${person(bd)} and side = '${side}'`))[0] || {}).mode || "lawfecta";
const keyNow = async (bd, side) => (await sql(`select status, last4 from ai_keys where scope = 'person' and person_id = ${person(bd)} and side = '${side}' and status <> 'removed'`))[0] || null;

// No standard plan has unlimited Dela AI actions, and a live plan version is locked: on this throwaway test database only,
// the lock is lifted for the one change and put back, so the page for an unlimited plan can be seen
const setLimit = (version, n) => sql(`alter table plan_features disable trigger plan_features_guard;
  update plan_features set quota_limit = ${n} where plan_version_id = ${version} and feature_key = 'ai.runs';
  alter table plan_features enable trigger plan_features_guard; select 1`);
// What Claude or ChatGPT does before it sends the member to Dela AI
async function startSignIn(name) {
  const reg = await (await fetch(API + "/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: name, redirect_uris: [REDIRECT] }) })).json();
  const verifier = b64u(crypto.randomBytes(32));
  const challenge = b64u(crypto.createHash("sha256").update(verifier).digest());
  const q = new URLSearchParams({ response_type: "code", client_id: reg.client_id, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: "S256", state: "xyz" });
  const a = await fetch(API + "/oauth/authorize?" + q, { redirect: "manual" });
  const loc = new URL(a.headers.get("location"));
  return { client: reg.client_id, verifier, req: loc.searchParams.get("req") };
}

async function open(browser, uid, query, width, dark) {
  const ctx = await browser.newContext({ viewport: { width: width || 1200, height: 900 }, colorScheme: dark ? "dark" : "light" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://claude.ai/**", (r) => r.fulfill({ body: "<h1>Back in Claude</h1>", contentType: "text/html" }));
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=` + (query ? "&" + query : ""));
  await text(page);
  return { ctx, page, uid };
}
async function go(s, query) { await s.page.goto(`${BASE}/page/DELA-App?uid=${s.uid}&plan=` + (query ? "&" + query : "")); return text(s.page); }
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");
const has = async (page, sel) => (await dela(page).locator(sel).count()) > 0;
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(250); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(-1800));
}
// The AI options page with its three boxes drawn; returns the page text
async function boxes(page) { await dela(page).locator("#aio-status").waitFor({ timeout: 10000 }); await dela(page).locator("#aio-key").waitFor(); return text(page); }
const state = (page) => dela(page).locator("#aio-status").getAttribute("data-state");
const chip = (page, which) => dela(page).locator("#aio-" + which + "-status").innerText();
const boxText = (page, id) => dela(page).locator("#" + id).innerText();
const subTabs = (page) => dela(page).locator("#nl-sub button").allInnerTexts();
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name), fullPage: true });

(async () => {
  const browser = await chromium.launch();
  let before = null, unlRow = null, s, p, t;
  try {
    before = (await sql(`select jsonb_object_agg(key, state) sw from feature_switches where key in (${SWITCHES})`))[0].sw;
    await sql(`update feature_switches set state = 'everyone' where key in ('new_layout', 'byok', 'ai_generation', 'voice_input', 'profiles');
      update feature_switches set state = 'off' where key in ('settings_tabs', 'mcp_connector', 'usage_sidebar', 'usage_sidebar_fl', 'ask_dela_workspace'); select 1`);
    await makeMember(ATT, "attorney", "att_plus", "Ada Options");
    await makeMember(FL, "freelancer", "fl_free", "Finn Options");
    await makeMember(OWN, "attorney", "att_business", "Olga Owner");
    await makeMember(MEM, "attorney", "att_free", "Milo Member");
    await makeMember(UNL, "freelancer", "fl_pro", "Uma Unlimited");
    await makeMember(CLD, "attorney", "att_free", "Cleo Claude");
    await sql(`delete from ai_keys where person_id in (${[ATT, FL, OWN, MEM, UNL, CLD].map(person).join(", ")}) or org_id = dela_side_org(${person(OWN)}, 'attorney');
      delete from ai_prefs where person_id in (${[ATT, FL, OWN, MEM, UNL, CLD].map(person).join(", ")});
      delete from ai_key_asks where person_id in (${[ATT, FL, OWN, MEM, UNL, CLD].map(person).join(", ")}); select 1`);
    const limit = (await sql(`select (select (e->>'limit')::int from jsonb_array_elements(dela_entitlements(${person(ATT)}, 'attorney')) e where e->>'key' = 'ai.runs') n`))[0].n;
    ok(limit > 0, "the attorney's plan has a number of Dela AI actions to read: " + limit);

    // ---------- 1. Switch off: the page from before ----------
    s = await open(browser, ATT, "tab=ai");
    p = s.page;
    t = await waitFor(p, "Which AI model Dela AI uses");
    ok(t.includes("AI and messages") && t.includes("This month") && t.includes("Talking to the AI") && t.includes("Use Dela AI in ChatGPT and Claude"), "switch off: Settings has its AI cards as before");
    ok((await subTabs(p)).join("|") === "Settings|Subscription", "switch off: the tab row is Settings and Subscription: " + (await subTabs(p)).join("|"));
    ok(!t.includes("AI options") && !(await has(p, "#aio")), "switch off: there is no AI options tab");
    t = await go(s, "tab=aioptions");
    t = await waitFor(p, "Which AI model Dela AI uses");
    ok(!(await has(p, "#aio")) && new URL(p.url()).searchParams.get("tab") === "ai", "switch off: a link to the AI options tab opens Settings as before");
    t = await go(s, "tab=home");
    t = await waitFor(p, "Do you already use ChatGPT or Claude?");
    ok((await has(p, "#key-ask")) && !(await has(p, "#key-have")), "switch off: Home asks the old question");
    t = await go(s, "tab=connect");
    t = await waitFor(p, "How to disconnect");
    ok(t.includes("find the card \"Use Dela AI in ChatGPT and Claude\" and click \"Disconnect\"") && t.includes("The steps are in Settings."), "switch off: the connect page points to the card in Settings as before");

    // ---------- 2. Switch on: three tabs, and General without the AI cards ----------
    await sw("settings_tabs", "everyone");
    t = await go(s, "tab=ai");
    t = await waitFor(p, "What Dela AI knows about you");
    ok((await subTabs(p)).join("|") === "General|Subscription|AI options", "the tab row is General, Subscription, AI options: " + (await subTabs(p)).join("|"));
    ok(await dela(p).locator("#nl-sub button[aria-current=page]").innerText() === "General", "an old link to tab=ai opens General");
    ok(t.includes("These settings are for your Attorney workspace only.") || t.includes("These settings are for your attorney workspace only."), "General keeps its first line");
    for (const gone of ["Which AI model Dela AI uses", "Use my own key", "Your own key", "Firm key", "This month", "Talking to the AI", "Use Dela AI in ChatGPT and Claude", "AI and messages", "To add your own OpenAI or Claude key"]) ok(!t.includes(gone), "General no longer has \"" + gone + "\"");
    ok((await has(p, "#set-appearance")) || t.includes("Account"), "General keeps the account cards");
    ok(!(await has(p, "#aio-general-note")), "General says nothing about a key while none needs attention");
    await shot(p, "143-general.png");
    await dela(p).locator("#nl-sub").getByRole("button", { name: "AI options", exact: true }).click();
    t = await boxes(p);
    ok(new URL(p.url()).searchParams.get("tab") === "aioptions", "the AI options tab has its own address");
    ok(await dela(p).locator("#nl-sub button[aria-current=page]").innerText() === "AI options", "AI options is the current tab");
    ok(await dela(p).locator("#aio h1").innerText() === "AI options", "the page heading is AI options");
    ok((await dela(p).locator("#aio h2").allInnerTexts()).join("|") === "Dela AI is ready to use|Two optional extras|Use Dela AI inside ChatGPT or Claude (MCP)|Run Dela AI on your own OpenAI or Claude account", "the headings in order: " + (await dela(p).locator("#aio h2").allInnerTexts()).join("|"));
    ok(!/DELA|\u2014/.test(t.replace(/LAWFECTA/g, "")), "the page has no old product name and no long dashes"); // name-ok: this check looks for the old name on the page

    // ---------- 3. The status box: ready ----------
    ok(await state(p) === "ready", "nothing set up: the status box is \"ready\"");
    t = await boxText(p, "aio-status");
    ok(t.includes("Dela AI is ready to use") && t.includes("You have " + limit + " of " + limit + " Dela AI actions left this month. They reset on the 1st of each month (Pacific time)."), "it says how many Dela AI actions are left, read from the plan: " + t.replace(/\n/g, " | "));
    ok(t.includes("You don't need to set anything up.") && t.includes("Need more actions? See plans."), "it says nothing needs setting up and links to the plans");
    ok(await dela(p).locator("#aio .aio-sect").innerText() === "Two optional extras" && (await text(p)).includes("For members who already use ChatGPT or Claude. Skip both if that is not you."), "the two extras have their small heading and line");

    // ---------- 4. The connector box: opens soon, then off with its button ----------
    t = await boxText(p, "aio-app");
    ok(await chip(p, "app") === "Off" && t.includes("Opens soon.") && !(await has(p, "#aio-app-connect")), "connector switched off and nothing connected: Opens soon, no button");
    await sw("mcp_connector", "everyone");
    await go(s, "tab=aioptions");
    await boxes(p);
    t = await boxText(p, "aio-app");
    ok(t.includes("Chat in ChatGPT or Claude as usual, and let it read your Dela AI documents and save drafts for you. This is the Dela AI MCP connector."), "attorney: the connector sentence names documents and drafts");
    ok(t.includes("Good for") && t.includes("People who already work in the ChatGPT or Claude app.") && t.includes("You need") && t.includes("A ChatGPT or Claude plan that allows custom MCP connectors.") && t.includes("Cost") && t.includes("Nothing extra from Lawfecta."), "the connector box has Good for, You need and Cost");
    ok(await dela(p).locator("#aio-app-connect").innerText() === "Connect ChatGPT or Claude", "the button is Connect ChatGPT or Claude");

    // ---------- 5. The own account box: off ----------
    t = await boxText(p, "aio-key");
    ok(await chip(p, "key") === "Off" && t.includes("Keep working in Lawfecta as usual. OpenAI or Anthropic bills you for what you use, and your included Dela AI actions are saved."), "own account: off, with its sentence");
    ok(t.includes("People who use Dela AI a lot.") && t.includes("An API key. A ChatGPT or Claude subscription does not include one.") && t.includes("Billed by OpenAI or Anthropic, by use."), "own account: Good for, You need and Cost");
    ok(await dela(p).locator("#aio-key-setup").innerText() === "Set up my API key" && !(await has(p, "#aio-key-manage")), "own account: the button is Set up my API key, and nothing to manage yet");
    await shot(p, "143-ai-options-ready.png");
    const band = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const tab = r.querySelector("#nl-sub .nl-sub-b:not([aria-current])"); return { heads: [...r.querySelectorAll("#aio .card>h2:first-child, #aio .card>.hhead:first-child")].map((e) => getComputedStyle(e).backgroundColor), radius: getComputedStyle(r.querySelector("#aio-app")).borderTopLeftRadius, tab: getComputedStyle(tab).color, cur: getComputedStyle(r.querySelector("#nl-sub .nl-sub-b[aria-current]")).color }; });
    ok(band.heads.length === 3 && band.heads.every((c) => c === "rgba(0, 0, 0, 0)") && band.radius === "18px", "the three boxes are rounded white cards with the heading inside, without the grey heading band: " + JSON.stringify(band));
    ok(band.tab === band.cur && band.tab === "rgb(139, 33, 70)", "the tab names are dark red, the one you are on and the others");
    await dela(p).locator("#aio-status").screenshot({ path: path.join(SHOTS, "143-status-ready.png") });

    // ---------- 6. The setups open in place of the page, and leave back to it ----------
    await dela(p).locator("#aio-key-setup").click();
    t = await waitFor(p, "Which company is your API key with?");
    ok(!(await has(p, "#aio-status")) && !(await has(p, "#nl-sub")) && new URL(p.url()).searchParams.get("open") === "key", "the key setup shows alone, without the three boxes or the tab row, at open=key");
    await shot(p, "143-setup-key-1.png");
    // Step 143 fix 2: the look follows Stacey's mock-up: the cards have no grey heading band, and the setup sits in one white card
    const look = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, w = r.querySelector(".aiow"), cs = getComputedStyle(w); return { bg: cs.backgroundColor, radius: cs.borderTopLeftRadius }; });
    ok(look.bg === "rgb(255, 255, 255)" && look.radius === "18px", "the setup screens sit in one white rounded card: " + JSON.stringify(look));
    await dela(p).locator("#kw-back").click();
    await boxes(p);
    ok((await has(p, "#nl-sub")) && !new URL(p.url()).searchParams.get("open"), "Back to AI options shows the three boxes and the tab row again");
    ok(await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; return r.activeElement && r.activeElement.tagName; }) === "H1", "after leaving a setup, focus is on the page heading");
    await dela(p).locator("#aio-app-connect").click();
    t = await waitFor(p, "Which app do you use?");
    ok(!(await has(p, "#aio-status")) && new URL(p.url()).searchParams.get("open") === "app", "the app setup shows alone at open=app");
    await dela(p).locator("#aw-back").click();
    await boxes(p);
    await go(s, "tab=aioptions&open=key");
    await waitFor(p, "Which company is your API key with?");
    ok(!(await has(p, "#aio-status")), "a link with open=key opens the key setup directly");
    await go(s, "tab=aioptions&open=app");
    await waitFor(p, "Which app do you use?");
    ok(true, "a link with open=app opens the app setup directly");
    await shot(p, "143-setup-app-1.png");
    await dela(p).locator("#aw-back").click();
    await boxes(p);
    await dela(p).locator("#aio-plans").click();
    await waitFor(p, "Your plan, what you have used");
    ok(new URL(p.url()).searchParams.get("tab") === "subscription" && !new URL(p.url()).searchParams.get("open"), "\"Need more actions? See plans.\" opens Subscription");

    // Own keys switched off: opens soon, no button, and a link to the setup does not open it
    await sw("byok", "off");
    await go(s, "tab=aioptions&open=key");
    await boxes(p);
    t = await boxText(p, "aio-key");
    ok(t.includes("Opens soon.") && !(await has(p, "#aio-key-setup")) && await chip(p, "key") === "Off", "own keys switched off: Opens soon, no button, and open=key shows the page");
    await sw("byok", "everyone");

    // ---------- 7. Home: the new card ----------
    t = await go(s, "tab=home");
    await dela(p).locator("#key-have").waitFor({ state: "visible", timeout: 10000 });
    t = await boxText(p, "key-have");
    ok(t.includes("Have an OpenAI or Claude API key?") && t.includes("Dela AI can run on it, so your included Dela AI actions are saved. An API key is separate from a ChatGPT or Claude subscription.") && t.includes("No key? You don't need one. Dela AI already works with your plan."), "Home: the card asks about an API key in the approved words");
    ok(!(await has(p, "#key-ask")) && (await dela(p).locator("#key-have button").allInnerTexts()).join("|") === "Show me how|Not now", "Home: two buttons, Show me how and Not now, and the old question is gone");
    await dela(p).locator("#key-have").screenshot({ path: path.join(SHOTS, "143-home-card.png") });
    await shot(p, "143-home.png");
    await dela(p).locator("#key-have-show").click();
    await waitFor(p, "Which company is your API key with?");
    ok(new URL(p.url()).searchParams.get("tab") === "aioptions" && new URL(p.url()).searchParams.get("open") === "key", "Home: Show me how opens the key setup on AI options");
    ok((await sql(`select count(*)::int n from ai_key_asks where person_id = ${person(ATT)}`))[0].n === 0, "Home: Show me how records nothing");
    t = await go(s, "tab=home");
    await dela(p).locator("#key-have").waitFor({ state: "visible", timeout: 10000 });
    await dela(p).locator("#key-have-later").click();
    await dela(p).locator("#key-have").waitFor({ state: "detached", timeout: 10000 });
    ok((await sql(`select answer from ai_key_asks where person_id = ${person(ATT)} and side = 'attorney'`))[0].answer === "none", "Home: Not now is saved as the answer");
    await p.reload();
    t = await waitFor(p, "Ask Dela AI");
    await p.waitForTimeout(1200);
    ok(!(await has(p, "#key-have")) && !(await has(p, "#key-ask")), "Home: after Not now the card is gone for good");
    ok(await modeNow(ATT, "attorney") === "lawfecta", "Home: Not now changes nothing about which AI runs");

    // ---------- 8. A key saved through the page as it was, then the new page shows it ----------
    await sw("settings_tabs", "off");
    await go(s, "tab=ai");
    await waitFor(p, "Which AI model Dela AI uses");
    await dela(p).getByText("Use my own key", { exact: true }).click();
    await waitFor(p, "Your own key");
    await dela(p).getByPlaceholder("Paste your key").first().fill(MEMBER_OPENAI);
    await dela(p).getByRole("button", { name: "Save and test" }).first().click();
    await waitFor(p, "ending " + MEMBER_OPENAI.slice(-4));
    await sw("settings_tabs", "everyone");
    await go(s, "tab=aioptions");
    await boxes(p);
    ok(await state(p) === "own", "a key in use: the status box is \"own\"");
    t = await boxText(p, "aio-status");
    ok(t.includes("Dela AI is running on your OpenAI account") && t.includes("OpenAI bills you for what you use. Your " + limit + " of " + limit + " included Dela AI actions are saved."), "it says Dela AI runs on the OpenAI account and the included actions are saved: " + t.replace(/\n/g, " | "));
    t = await boxText(p, "aio-key");
    ok(await chip(p, "key") === "On" && t.includes("Using your OpenAI key ending 1111.") && await dela(p).locator("#aio-key-off").innerText() === "Turn off", "own account: On, the key's last 4 characters, and Turn off");
    ok(!(await p.content()).includes(MEMBER_OPENAI) && !(await text(p)).includes(MEMBER_OPENAI), "the key itself is nowhere on the page");
    ok(!(await dela(p).locator("#aio-key-manage").getAttribute("open")), "Manage key is folded until asked for");
    await dela(p).locator("#aio-key-manage summary").click();
    t = await boxText(p, "aio-key-manage");
    ok(/\d+ AI tasks? ran on your key this month\. Your OpenAI billing page shows the cost\./.test(t) && t.includes("Used for: all AI tasks."), "Manage key: the month's count and what the key is used for: " + t.replace(/\n/g, " | "));
    ok(!t.includes("Talk (speaking in place of typing)"), "Manage key: no Talk line for an OpenAI key");
    ok((await dela(p).locator("#aio-key-manage button").allInnerTexts()).join("|") === "Test key|Replace key|Remove key", "Manage key: Test key, Replace key, Remove key");
    await shot(p, "143-ai-options-own.png");
    await dela(p).locator("#aio-key-test").click();
    await waitFor(p, "The key works.");
    ok(true, "Test key says the key works");
    await boxes(p);
    await dela(p).locator("#aio-key-manage summary").click();
    await dela(p).locator("#aio-key-replace").click();
    t = await waitFor(p, "Paste your");
    ok(!(await has(p, "#aio-status")) && !t.includes("Which company is your API key with?"), "Replace key opens the key setup at its paste screen");
    await dela(p).locator("#kw-back").click();
    await boxes(p);
    ok(await state(p) === "own" && (await keyNow(ATT, "attorney")).last4 === "1111", "leaving the setup changed nothing");

    // Turn off keeps the key; Turn back on
    await dela(p).locator("#aio-key-off").click();
    await waitFor(p, "is saved but not in use");
    ok(await state(p) === "ready" && await chip(p, "key") === "Off, key saved", "Turn off: Dela AI is ready on the included actions, and the box says Off, key saved");
    t = await boxText(p, "aio-key");
    ok(t.includes("Your OpenAI key ending 1111 is saved but not in use. Dela AI is using the actions included in your plan."), "Turn off: the saved key sentence");
    ok((await dela(p).locator("#aio-key button").allInnerTexts()).join("|") === "Turn back on|Remove key", "Turn off: the buttons are Turn back on and Remove key");
    ok(await modeNow(ATT, "attorney") === "lawfecta" && (await keyNow(ATT, "attorney")).status === "active", "Turn off: the key stays saved and only the choice changed");
    await shot(p, "143-ai-options-saved.png");
    await dela(p).locator("#aio-key-on").click();
    await waitFor(p, "Using your OpenAI key ending 1111.");
    ok(await state(p) === "own" && await chip(p, "key") === "On" && await modeNow(ATT, "attorney") === "own_key", "Turn back on: Dela AI runs on the key again");

    // ---------- 9. A key that stopped working ----------
    await sql(`update ai_keys set status = 'failed', last_error = 'no_credit', failed_since = '2026-12-18T15:00:00Z' where scope = 'person' and person_id = ${person(ATT)} and status <> 'removed'; select 1`);
    await go(s, "tab=aioptions");
    await boxes(p);
    ok(await state(p) === "attention" && await chip(p, "key") === "Needs attention", "a key that stopped working: the status box is \"attention\" and the own account box says Needs attention");
    t = await boxText(p, "aio-status");
    ok(t.includes("Dela AI needs your attention") && t.includes("Your OpenAI key stopped working on Dec 18, 2026. Your OpenAI account is out of credit or has no billing set up.") && t.includes("AI requests will not run until you fix the key or switch to the actions included in your plan."), "it says what happened, since when, and what it means: " + t.replace(/\n/g, " | "));
    ok(!/provider/i.test(t), "the problem is said without the word provider");
    ok((await dela(p).locator("#aio-status .aio-acts > *").allInnerTexts()).join("|") === "Open OpenAI billing (new tab)|Use my included actions|Replace key", "three ways out: billing, included actions, replace");
    const bill = dela(p).locator("#aio-fix-billing");
    ok((await bill.getAttribute("href")).startsWith("https://platform.openai.com/") && await bill.getAttribute("target") === "_blank" && await bill.getAttribute("rel") === "noopener noreferrer", "the billing link opens OpenAI in a new tab, safely");
    await shot(p, "143-ai-options-attention.png");
    // General says so too, because older notices and emails link there
    await go(s, "tab=ai");
    await dela(p).locator("#aio-general-note").waitFor({ timeout: 10000 });
    ok((await boxText(p, "aio-general-note")).includes("Your OpenAI key stopped working, so AI requests will not run."), "General says a key needs attention");
    await dela(p).locator("#aio-general-open").click();
    await boxes(p);
    ok(new URL(p.url()).searchParams.get("tab") === "aioptions", "and its link opens AI options");
    // Ask Dela AI: the failing key's "Fix my key" opens AI options
    // (the saved key is made unreadable, so the request stops at the key without reaching its company)
    await sql(`update ai_keys set ciphertext = 'not-a-real-key' where scope = 'person' and person_id = ${person(ATT)} and status <> 'removed'; select 1`);
    await go(s, "tab=delegate");
    await dela(p).getByLabel("Your message").fill("Make a checklist for opening a new matter");
    await dela(p).getByRole("button", { name: "Send", exact: true }).click();
    await dela(p).getByRole("button", { name: "Fix my key" }).waitFor({ timeout: 15000 });
    await dela(p).getByRole("button", { name: "Fix my key" }).click();
    await boxes(p);
    ok(new URL(p.url()).searchParams.get("tab") === "aioptions" && await state(p) === "attention", "Ask Dela AI: Fix my key opens AI options");
    ok(await modeNow(ATT, "attorney") === "own_key", "a failing key never moves the member to the included actions by itself");
    await dela(p).locator("#aio-fix-replace").click();
    await waitFor(p, "Paste your");
    await dela(p).locator("#kw-back").click();
    await boxes(p);
    // Another kind of failure has no billing button
    await sql(`update ai_keys set status = 'failed', failed_since = '2026-12-18T15:00:00Z', last_error = 'bad_key' where scope = 'person' and person_id = ${person(ATT)} and status <> 'removed'; select 1`);
    await go(s, "tab=aioptions");
    await boxes(p);
    t = await boxText(p, "aio-status");
    ok(!(await has(p, "#aio-fix-billing")) && t.includes("OpenAI did not accept the key. It may have been deleted or typed wrong."), "a key OpenAI no longer accepts: no billing button, and the reason in plain words");
    await dela(p).locator("#aio-use-included").click();
    await waitFor(p, "Dela AI is ready to use");
    ok(await state(p) === "ready" && await modeNow(ATT, "attorney") === "lawfecta", "Use my included actions switches to the included actions");
    ok(await chip(p, "key") === "Off, key saved" && (await keyNow(ATT, "attorney")).status === "failed", "and the key stays saved");

    // ---------- 10. Remove key ----------
    await dela(p).locator("#aio-key-remove").click();
    await dela(p).locator("#aio-key-setup").waitFor({ timeout: 10000 });
    ok(await chip(p, "key") === "Off" && await keyNow(ATT, "attorney") === null, "Remove key: the key is gone and the box offers the setup again");

    // "Own key" chosen with no key saved (possible from the page as it was): said plainly, with two ways out
    await mode(ATT, "attorney", "own_key");
    await go(s, "tab=aioptions");
    await boxes(p);
    t = await boxText(p, "aio-status");
    ok(await state(p) === "attention" && t.includes("no key is saved") && (await has(p, "#aio-use-included")) && (await has(p, "#aio-fix-setup")), "own key chosen with none saved: the status box says so and offers the included actions or the setup");
    await dela(p).locator("#aio-use-included").click();
    await waitFor(p, "Dela AI is ready to use");
    await s.ctx.close();

    // ---------- 11. A Claude key ----------
    await putKey(CLD, "attorney", "anthropic", "2222", { use_for: "'chat'" });
    await mode(CLD, "attorney", "own_key");
    s = await open(browser, CLD, "tab=aioptions");
    p = s.page;
    await boxes(p);
    t = await boxText(p, "aio-status");
    ok(await state(p) === "own" && t.includes("Dela AI is running on your Claude account") && t.includes("Anthropic bills you for what runs on your key."), "a Claude key: running on your Claude account, billed by Anthropic");
    ok(!t.includes("included Dela AI actions are saved"), "a key used for chat and documents only, with Talk on a Claude key: the status box does not say all included actions are saved: " + t.replace(/\n/g, " | "));
    await dela(p).locator("#aio-key-manage summary").click();
    t = await boxText(p, "aio-key");
    ok(t.includes("Using your Claude key ending 2222.") && t.includes("Used for: chat and documents only.") && t.includes("Talk (speaking in place of typing) still uses your included actions with a Claude key."), "a Claude key: what it is used for, and the Talk line");
    await sw("voice_input", "off");
    await go(s, "tab=aioptions");
    await boxes(p);
    ok(!(await boxText(p, "aio-key")).includes("Talk (speaking"), "with Talk switched off the Talk line is not shown");
    ok(!(await boxText(p, "aio-status")).includes("included Dela AI actions are saved"), "chat and documents only, Talk off: still no claim that the included actions are saved");
    await sql(`update ai_keys set use_for = 'all' where person_id = ${person(CLD)} and status <> 'removed'; select 1`);
    await go(s, "tab=aioptions");
    await boxes(p);
    t = await boxText(p, "aio-status");
    ok(t.includes("Anthropic bills you for what you use.") && t.includes("included Dela AI actions are saved."), "a Claude key for all AI tasks with Talk off: the included actions are saved");
    await sw("voice_input", "everyone");
    await go(s, "tab=aioptions");
    await boxes(p);
    t = await boxText(p, "aio-status");
    ok(t.includes("Anthropic bills you for what runs on your key.") && !t.includes("are saved"), "a Claude key for all AI tasks with Talk on: Talk still uses included actions, so no claim that they are saved");
    await sw("voice_input", "everyone");
    await s.ctx.close();

    // ---------- 12. A connected app ----------
    let si = await startSignIn("Claude");
    s = await open(browser, ATT, "tab=connect&req=" + encodeURIComponent(si.req));
    p = s.page;
    t = await waitFor(p, "Claude wants to connect to Dela AI");
    ok(t.includes("Open Settings, then AI options, and click Disconnect. It stops working right away.") && !t.includes("find the card"), "the approval page says where to disconnect: Settings, then AI options");
    await Promise.all([p.waitForURL(/claude\.ai/), dela(p).getByRole("button", { name: "Approve", exact: true }).click()]);
    const back = new URL(p.url());
    const tok = await (await fetch(API + "/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code: back.searchParams.get("code"), redirect_uri: REDIRECT, client_id: si.client, code_verifier: si.verifier }) })).json();
    ok(String(tok.access_token).startsWith("dm_"), "Claude is connected (the stand-in got its token)");
    await s.ctx.close();
    s = await open(browser, ATT, "tab=aioptions");
    p = s.page;
    await boxes(p);
    t = await boxText(p, "aio-app");
    ok(await chip(p, "app") === "On" && t.includes("Claude is connected through the Dela AI MCP connector."), "a connected app: On, and the app by name");
    ok(/Attorney workspace, connected [A-Z][a-z]{2} \d{1,2}, \d{4}, (last used [A-Z][a-z]{2} \d{1,2}, \d{4}|not used yet)\./.test(t), "it says the workspace, when it was connected and when it was last used: " + t.replace(/\n/g, " | "));
    ok(t.includes("In Claude, choose Lawfecta Dela AI and ask: \"What can you see in my Dela AI workspace?\""), "it gives a first thing to try");
    ok((await dela(p).locator("#aio-app .aio-app-disconnect").allInnerTexts()).join("|") === "Disconnect Claude" && await dela(p).locator("#aio-app-another").innerText() === "Connect another app", "the buttons are Disconnect Claude and Connect another app");
    await shot(p, "143-ai-options-connected.png");
    await dela(p).locator("#aio-app-another").click();
    await waitFor(p, "Which app do you use?");
    await dela(p).locator("#aw-back").click();
    await boxes(p);
    // A second app: each has its own Disconnect, and switching the connector off keeps the list and its Disconnect
    await sql(`insert into mcp_connections (person_id, side, client_id, client_name) select person_id, side, client_id, 'ChatGPT' from mcp_connections where person_id = ${person(ATT)} and revoked_at is null limit 1; select 1`);
    await sw("mcp_connector", "off");
    await go(s, "tab=aioptions");
    await boxes(p);
    const apps = await dela(p).locator("#aio-app .aio-app-disconnect").count();
    ok((await dela(p).locator("#aio-app .aio-app-disconnect").allInnerTexts()).sort().join("|") === "Disconnect ChatGPT|Disconnect Claude" && (await boxText(p, "aio-app")).includes("In ChatGPT or Claude, choose Lawfecta Dela AI and ask:"), "two connected apps: each has its own Disconnect");
    ok(apps === 2 && !(await has(p, "#aio-app-another")) && !(await boxText(p, "aio-app")).includes("Opens soon"), "connector switched off with an app connected: the app is still listed with Disconnect, and nothing new can be connected");
    await sw("mcp_connector", "everyone");
    while (await dela(p).locator("#aio-app .aio-app-disconnect").count()) {
      const n = await dela(p).locator("#aio-app .aio-app-disconnect").count();
      await dela(p).locator("#aio-app .aio-app-disconnect").first().click();
      await p.waitForFunction((k) => document.querySelector(".dela-host").shadowRoot.querySelectorAll("#aio-app .aio-app-disconnect").length < k, n, { timeout: 10000 });
    }
    await dela(p).locator("#aio-app-connect").waitFor({ timeout: 10000 });
    ok(await chip(p, "app") === "Off" && (await sql(`select count(*)::int n from mcp_connections where person_id = ${person(ATT)} and revoked_at is null`))[0].n === 0, "Disconnect: the app is gone from the list and its connection is ended");
    // Step 143 fix 1: a connection made in the member's other workspace is not listed here and has no Disconnect here; one line says where it is
    await sql(`insert into mcp_connections (person_id, side, client_id, client_name) select person_id, 'freelancer', client_id, 'ChatGPT' from mcp_connections where person_id = ${person(ATT)} limit 1; select 1`);
    await go(s, "tab=aioptions");
    await boxes(p);
    t = await boxText(p, "aio-app");
    ok(await chip(p, "app") === "Off" && !t.includes("is connected through the Dela AI MCP connector.") && await dela(p).locator("#aio-app .aio-app-disconnect").count() === 0 && (await boxText(p, "aio-app-other")) === "Your Freelancer workspace has 1 connected app. Switch workspaces to see or disconnect it.", "an app connected to the other workspace: not listed here, no Disconnect here, one line says where it is, and this workspace stays Off: " + t.replace(/\n/g, " | "));
    ok((await has(p, "#aio-app-connect")) && !(await has(p, "#aio-app-try")) && !(await has(p, "#aio-app-another")) && t.includes("Chat in ChatGPT or Claude as usual") && t.includes("Good for") && !t.includes("choose Lawfecta Dela AI and ask"), "an app connected to the other workspace only: this workspace still gets the facts and \"Connect ChatGPT or Claude\", and no \"try it\" line");
    await sql(`insert into mcp_connections (person_id, side, client_id, client_name) select person_id, 'attorney', client_id, 'Claude' from mcp_connections where person_id = ${person(ATT)} limit 1; select 1`);
    await go(s, "tab=aioptions");
    await boxes(p);
    t = await boxText(p, "aio-app");
    ok(await chip(p, "app") === "On" && (await dela(p).locator("#aio-app .aio-app-disconnect").allInnerTexts()).sort().join("|") === "Disconnect Claude" && (await boxText(p, "aio-app-other")) === "Your Freelancer workspace has 1 connected app. Switch workspaces to see or disconnect it." && (await boxText(p, "aio-app-try")) === "In Claude, choose Lawfecta Dela AI and ask: \"What can you see in my Dela AI workspace?\"" && (await has(p, "#aio-app-another")) && !(await has(p, "#aio-app-connect")), "one app in each workspace: only this workspace's app is listed, the other has its one line, this workspace is On, and the \"try it\" line names only this workspace's app");
    await sql(`update mcp_connections set revoked_at = now() where person_id = ${person(ATT)} and revoked_at is null; select 1`);
    // The connect page without a request points to AI options
    t = await go(s, "tab=connect");
    t = await waitFor(p, "How to disconnect");
    ok(t.includes("The steps are in Settings, AI options."), "the connect page says the steps are in Settings, AI options");
    await dela(p).getByRole("button", { name: "Open Settings, AI options", exact: true }).click();
    await boxes(p);
    ok(new URL(p.url()).searchParams.get("tab") === "aioptions", "and its button opens AI options");

    // ---------- 12b. Outages (AI review 138): the page says what could not be shown, and offers nothing it cannot do ----------
    // The list of connected apps cannot be read: the other two boxes still work, and box 2 offers no setup
    const connPath = (u) => new URL(u).pathname.endsWith("/api/connections"), aiPath = (u) => new URL(u).pathname.endsWith("/api/ai");
    await p.route(connPath, (r) => r.abort());
    await go(s, "tab=aioptions");
    await boxes(p);
    t = await boxText(p, "aio-app");
    ok(t.includes("Your connected apps could not be shown right now. Reload the page.") && await dela(p).locator("#aio-app .notice.bad").getAttribute("role") === "alert", "connected apps cannot be read: box 2 says so, as an alert");
    ok(!(await has(p, "#aio-app-connect")) && !(await has(p, "#aio-app-another")) && !(await has(p, "#aio-app-try")) && await dela(p).locator("#aio-app .aio-app-disconnect").count() === 0 && !t.includes("Good for") && !t.includes("Opens soon"), "connected apps cannot be read: box 2 offers no connect button, no facts and no \"Opens soon\"");
    ok((await has(p, "#aio-status")) && (await has(p, "#aio-key")) && (await boxText(p, "aio-key")).includes("Run Dela AI on your own OpenAI or Claude account"), "connected apps cannot be read: the status box and the own key box are still shown");
    await p.unroute(connPath);
    // The AI settings cannot be read: the page keeps its heading and says so, with none of the three boxes
    await p.route(aiPath, (r) => r.abort());
    await go(s, "tab=aioptions");
    await dela(p).locator(".notice.bad[role='alert']").first().waitFor({ timeout: 10000 });
    t = await text(p);
    ok(t.includes("AI options") && (await dela(p).locator(".notice.bad[role='alert']").first().innerText()).trim().length > 10 && !(await has(p, "#aio-status")) && !(await has(p, "#aio-app")) && !(await has(p, "#aio-key")), "AI settings cannot be read: the heading and one alert, and none of the three boxes: " + (await dela(p).locator(".notice.bad[role='alert']").first().innerText()));
    ok((await subTabs(p)).join("|") === "General|Subscription|AI options", "AI settings cannot be read: the three tabs are still there to leave by");
    await p.unroute(aiPath);
    await go(s, "tab=aioptions");
    await boxes(p);
    ok((await has(p, "#aio-status")) && (await has(p, "#aio-app-connect")), "after the outage, a reload shows the page again");

    // ---------- 13. Ask Dela AI with no actions left: "Add my own key" opens the key setup ----------
    await sql(`insert into quota_usage (person_id, side, feature_key, period_start, used) values (${person(ATT)}, 'attorney', 'ai.runs', dela_period_start('month'), ${limit})
      on conflict (person_id, side, feature_key, period_start) do update set used = excluded.used; select 1`);
    await go(s, "tab=aioptions");
    await boxes(p);
    ok((await boxText(p, "aio-status")).includes("You have 0 of " + limit + " Dela AI actions left this month."), "with the month's actions used the status box says 0 left");
    await go(s, "tab=delegate");
    await dela(p).getByLabel("Your message").fill("Make a checklist for opening a new matter");
    await dela(p).getByRole("button", { name: "Send", exact: true }).click();
    await dela(p).getByRole("button", { name: "Add my own key" }).waitFor({ timeout: 15000 });
    const pop = dela(p).getByRole("dialog").getByRole("button", { name: "Not now" });
    await pop.waitFor({ timeout: 5000 }).then(() => pop.click()).catch(() => null);
    await dela(p).getByRole("button", { name: "Add my own key" }).click();
    await waitFor(p, "Which company is your API key with?");
    ok(new URL(p.url()).searchParams.get("tab") === "aioptions" && new URL(p.url()).searchParams.get("open") === "key", "Ask Dela AI: Add my own key opens the key setup on AI options");
    await s.ctx.close();

    // ---------- 14. Freelancer: its own wording, the Home card, and no card once a key is saved ----------
    s = await open(browser, FL, "tab=aioptions");
    p = s.page;
    await boxes(p);
    t = await boxText(p, "aio-app");
    ok(t.includes("Chat in ChatGPT or Claude as usual, and let it read your gigs, jobs and messages and save proposal and reply drafts for you. This is the Dela AI MCP connector."), "freelancer: the connector sentence names gigs, jobs, messages and drafts");
    ok(!t.includes("Dela AI documents"), "freelancer: nothing about the attorney's documents");
    ok((await text(p)).includes("These settings are for your Freelancer workspace only.") || (await text(p)).includes("These settings are for your freelancer workspace only."), "freelancer: the page says it is for the freelancer workspace");
    await shot(p, "143-ai-options-freelancer.png");
    // A setup left open closes when the member goes to another page: coming back shows the three boxes
    await dela(p).locator("#aio-key-setup").click();
    await waitFor(p, "Which company is your API key with?");
    ok(new URL(p.url()).searchParams.get("open") === "key", "the key setup is open, and the address says so");
    await dela(p).locator(".nl-side .nl-item").filter({ hasText: /^Home$/ }).first().click();
    await dela(p).locator("#key-have").waitFor({ state: "visible", timeout: 10000 });
    await dela(p).locator(".nl-side .nl-item").filter({ hasText: /^Settings$/ }).first().click();
    await dela(p).locator("#nl-sub").getByRole("button", { name: "AI options", exact: true }).click();
    await boxes(p);
    ok(!(await has(p, "#kw")) && (await has(p, "#aio-app")) && (await has(p, "#aio-key-setup")) && new URL(p.url()).searchParams.get("open") === null, "open the key setup, go to Home, come back to AI options: the three boxes show, not the setup");
    await go(s, "tab=home");
    await dela(p).locator("#key-have").waitFor({ state: "visible", timeout: 10000 });
    ok(true, "freelancer: Home has the card");
    await putKey(FL, "freelancer", "openai", "3333");
    await p.reload();
    await text(p);
    await p.waitForTimeout(1500);
    ok(!(await has(p, "#key-have")), "Home: no card for a member who has a key");
    // The key was saved while the choice is still the included actions: Off, key saved
    await go(s, "tab=aioptions");
    await boxes(p);
    ok(await state(p) === "ready" && await chip(p, "key") === "Off, key saved", "a saved key that is not chosen shows as Off, key saved");
    await s.ctx.close();

    // ---------- 15. A plan with unlimited Dela AI actions ----------
    unlRow = (await sql(`select pf.plan_version_id v, pf.quota_limit q from plan_features pf where pf.plan_version_id = dela_effective_version(${person(UNL)}, 'freelancer') and pf.feature_key = 'ai.runs'`))[0];
    await setLimit(unlRow.v, "null");
    ok((await sql(`select count(*)::int n from ai_key_asks where person_id = ${person(UNL)}`))[0].n === 0, "the member on the unlimited plan has not answered the Home question");
    s = await open(browser, UNL, "tab=aioptions");
    p = s.page;
    await boxes(p);
    t = await boxText(p, "aio-status");
    ok(t.includes("Dela AI actions are included with your plan.") && !/\d+ of/.test(t) && !(await has(p, "#aio-plans")), "unlimited plan: no count and no link to the plans: " + t.replace(/\n/g, " | "));
    await go(s, "tab=home");
    await p.waitForTimeout(2500);
    ok(!(await has(p, "#key-have")) && !(await has(p, "#key-ask")), "unlimited plan: Home does not show the card");
    await setLimit(unlRow.v, unlRow.q);
    unlRow = null;
    await s.ctx.close();

    // ---------- 16. A firm key ----------
    await sql(`insert into org_members (org_id, person_id, member_role) select dela_side_org(${person(OWN)}, 'attorney'), ${person(MEM)}, 'member'
        where not exists (select 1 from org_members where org_id = dela_side_org(${person(OWN)}, 'attorney') and person_id = ${person(MEM)});
      insert into ai_keys (id, scope, org_id, provider, ciphertext, last4, added_by) values (gen_random_uuid(), 'org', dela_side_org(${person(OWN)}, 'attorney'), 'anthropic', 'not-a-real-key', '9999', ${person(OWN)}); select 1`);
    const firmSeen = (await sql(`select (dela_ai_state(${person(MEM)}, 'attorney')->'firm_key'->>'last4') l, (dela_ai_state(${person(MEM)}, 'attorney')->'firm_key'->>'mine') m`))[0];
    ok(firmSeen.l === "9999" && firmSeen.m === "false", "the firm member is covered by the firm key, and it is not theirs to manage");
    // The member, on the included actions: the firm key is theirs to turn on, never done for them
    s = await open(browser, MEM, "tab=aioptions");
    p = s.page;
    await boxes(p);
    t = await boxText(p, "aio-key");
    ok(await state(p) === "ready" && await chip(p, "key") === "Off" && t.includes("Your firm has a Claude key ending 9999. It is not in use for you: Dela AI is using the actions included in your plan."), "firm member on the included actions: the firm key is named and not in use");
    ok(!(await has(p, "#aio-key-setup")) && await dela(p).locator("#aio-key-on").innerText() === "Turn on", "firm member: no setup button, and Turn on");
    ok((await dela(p).locator("#aio-key .aio-acts").first().locator("button").allInnerTexts()).join("|") === "Turn on|Use my own key instead", "firm member on the included actions: \"Use my own key instead\" is next to Turn on");
    await dela(p).locator("#aio-key-on").click();
    await waitFor(p, "Using your firm's Claude key ending 9999.");
    ok(await state(p) === "firm" && await chip(p, "key") === "On", "firm member after Turn on: the status box is \"firm\"");
    t = await boxText(p, "aio-status");
    ok(t.includes("Dela AI is running on your firm's Claude account") && t.includes("Your firm owner set this up."), "it says Dela AI runs on the firm's account and that the firm owner set it up: " + t.replace(/\n/g, " | "));
    await dela(p).locator("#aio-key-manage summary").click();
    t = await boxText(p, "aio-key-manage");
    ok(t.includes("Firm key") && t.includes("Your firm owner added this key for the team.") && (await dela(p).locator("#aio-key-manage button").allInnerTexts()).join("|") === "Test key", "firm member: Manage key lists the firm key with Test key only");
    await shot(p, "143-ai-options-firm.png");
    // The firm key stops working: the member is told who fixes it, and gets no Replace or billing button
    await sql(`update ai_keys set status = 'failed', last_error = 'no_credit' where scope = 'org' and org_id = dela_side_org(${person(OWN)}, 'attorney') and status <> 'removed'; select 1`);
    await go(s, "tab=aioptions");
    await boxes(p);
    t = await boxText(p, "aio-status");
    ok(await state(p) === "attention" && t.includes("Your firm's Claude key stopped working.") && t.includes("until your firm owner fixes the key or you switch to the actions included in your plan."), "firm key stopped working, member: who fixes it and what the member can do");
    ok((await dela(p).locator("#aio-status .aio-acts > *").allInnerTexts()).join("|") === "Use my included actions", "firm member: the only way out is Use my included actions");
    // A member covered by the firm key can still add a key of their own, which is used first
    ok((await dela(p).locator("#aio-key .aio-acts").first().locator("button").allInnerTexts()).join("|") === "Turn off|Use my own key instead", "firm member using the firm key: \"Use my own key instead\" is next to Turn off");
    await dela(p).locator("#aio-key-own").click();
    await waitFor(p, "Which company is your API key with?");
    await dela(p).locator("#kw-openai").click();
    await dela(p).locator("#kw-have").click();
    await dela(p).locator("#kw-key").waitFor();
    ok(!(await has(p, "#kw-who")), "firm member adding their own key: no \"Who can use this key\" choice");
    await dela(p).locator("#kw-key").fill(MEMBER_OPENAI);
    await dela(p).locator("#kw-test").click();
    await waitFor(p, "Dela AI now runs on your OpenAI account.");
    await dela(p).locator("#kw-done").click();
    await boxes(p);
    const memKey = await keyNow(MEM, "attorney");
    ok(await state(p) === "own" && (await boxText(p, "aio-key")).includes("Using your OpenAI key ending " + MEMBER_OPENAI.slice(-4) + ".") && memKey && memKey.last4 === MEMBER_OPENAI.slice(-4) && !(await has(p, "#aio-key-own")), "firm member: their own key is saved and used before the firm's, and the button is gone");
    await s.ctx.close();
    // The owner: the firm key is listed apart, with Replace key and Remove key
    s = await open(browser, OWN, "tab=aioptions");
    p = s.page;
    await boxes(p);
    await dela(p).locator("#aio-key-manage summary").click();
    t = await boxText(p, "aio-key-manage");
    ok(t.includes("Firm key") && t.includes("Everyone in your firm can use this key. A person's own key is used first.") && (await dela(p).locator("#aio-firm button").allInnerTexts()).join("|") === "Test key|Replace key|Remove key", "firm owner: the firm key has Test key, Replace key and Remove key");
    await dela(p).locator("#aio-firm-remove").click();
    await dela(p).locator("#aio-key-setup").waitFor({ timeout: 10000 });
    ok((await sql(`select count(*)::int n from ai_keys where scope = 'org' and org_id = dela_side_org(${person(OWN)}, 'attorney') and status <> 'removed'`))[0].n === 0, "firm owner: Remove key removes the firm key");
    // Someone who may manage a firm key for their own firm, covered by another firm's key: that key is not theirs to replace or remove
    await sql(`insert into org_members (org_id, person_id, member_role) select dela_side_org(${person(CLD)}, 'attorney'), ${person(OWN)}, 'member'
        where not exists (select 1 from org_members where org_id = dela_side_org(${person(CLD)}, 'attorney') and person_id = ${person(OWN)});
      insert into ai_keys (id, scope, org_id, provider, ciphertext, last4, added_by) values (gen_random_uuid(), 'org', dela_side_org(${person(CLD)}, 'attorney'), 'openai', 'not-a-real-key', '7777', ${person(CLD)}); select 1`);
    const otherFirm = (await sql(`select dela_ai_state(${person(OWN)}, 'attorney') s`))[0].s;
    ok(otherFirm.may_manage_firm_key === true && otherFirm.firm_key && otherFirm.firm_key.last4 === "7777" && otherFirm.firm_key.mine === false, "the Business owner may manage a firm key, and is covered by another firm's key that is not theirs");
    await go(s, "tab=aioptions");
    await boxes(p);
    await dela(p).locator("#aio-key-manage summary").click();
    t = await boxText(p, "aio-key-manage");
    ok(t.includes("Your firm owner added this key for the team.") && !t.includes("Everyone in your firm can use this key.") && (await dela(p).locator("#aio-firm button").allInnerTexts()).join("|") === "Test key" && !(await has(p, "#aio-firm-replace")) && !(await has(p, "#aio-firm-remove")), "another firm's key: Test key only, no Replace key or Remove key, even for someone who may manage their own firm's key");
    await sql(`delete from ai_keys where scope = 'org' and org_id = dela_side_org(${person(CLD)}, 'attorney'); delete from org_members where person_id = ${person(OWN)} and org_id = dela_side_org(${person(CLD)}, 'attorney'); select 1`);
    await s.ctx.close();

    // ---------- 17. Phone width and dark appearance ----------
    await putKey(CLD, "attorney", "openai", "4f2a", { status: "'failed'", last_error: "'no_credit'", failed_since: "'2026-12-18T15:00:00Z'" });
    s = await open(browser, CLD, "tab=aioptions", 390);
    p = s.page;
    await boxes(p);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "phone width: the page does not scroll sideways");
    ok(await dela(p).locator("#nl-sub button").count() === 3, "phone width: the three tabs are there");
    await shot(p, "143-ai-options-phone.png");
    await s.ctx.close();
    s = await open(browser, CLD, "tab=aioptions", 1200, true);
    p = s.page;
    await boxes(p);
    const colors = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, c = (q) => getComputedStyle(r.querySelector(q)); return { bg: c("#aio-status").backgroundColor, ink: c("#aio-status h2").color }; });
    ok(colors.bg !== "rgb(253, 236, 235)" && colors.bg !== colors.ink, "dark appearance: the attention box has its dark colors: " + JSON.stringify(colors));
    await shot(p, "143-ai-options-dark.png");
    await s.ctx.close();
    await sql(`delete from ai_keys where person_id = ${person(CLD)}; select 1`);
    s = await open(browser, FL, "tab=aioptions", 1200, true);
    await boxes(s.page);
    await shot(s.page, "143-ai-options-dark-ready.png");
    await s.ctx.close();

    // ---------- 18. The words in messages elsewhere (read from the app's code: they need a failing key at its company) ----------
    const src = fs.readFileSync(path.join(ROOT, "app", "dela-app.js"), "utf8");
    ok(src.includes('(ST() ? "in Settings, AI options" : "on the AI keys page")') && src.includes('(ST() ? "in Settings, AI options" : "on the AI settings page")') && src.includes('function aioPlace() { return ST() ? "Settings, AI options" : setName(); }'), "the messages about a failing key name Settings, AI options with the switch on and read as before with it off");

    // ---------- 19. Switch off again: everything is as before, with a key saved ----------
    await sw("settings_tabs", "off");
    s = await open(browser, FL, "tab=ai");
    p = s.page;
    t = await waitFor(p, "Which AI model Dela AI uses");
    ok(t.includes("Your own key") && t.includes("ending 3333") && t.includes("This month") && (await subTabs(p)).join("|") === "Settings|Subscription", "switch off again: the old page shows the saved key, and the old tab row");
    await s.ctx.close();

    console.log("\nAll " + passed + " checks passed.");
  } catch (e) {
    console.error(e.message || e);
    process.exitCode = 1;
  } finally {
    if (unlRow) await setLimit(unlRow.v, unlRow.q).catch(() => {});
    // The month's used actions of section 13, and the firm of section 16, are put back even when a check failed
    await sql(`delete from quota_usage where person_id = ${person(ATT)} and feature_key = 'ai.runs'; select 1`).catch(() => {});
    await sql(`delete from ai_keys where scope = 'org' and org_id = dela_side_org(${person(CLD)}, 'attorney'); delete from org_members where person_id = ${person(OWN)} and org_id = dela_side_org(${person(CLD)}, 'attorney'); select 1`).catch(() => {});
    if (before) for (const k of Object.keys(before)) await sql(`update feature_switches set state = '${before[k]}' where key = '${k}'; select 1`).catch(() => {});
    await browser.close();
  }
})();
