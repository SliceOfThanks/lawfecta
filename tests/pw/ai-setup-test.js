// Browser test of step 143, the two setups on AI options (docs/briefs/step-143-ai-options.md, mock-up 2):
// the member's own API key (three screens and "Your key works") and the Dela AI MCP connector for ChatGPT or Claude
// (three screens and "ChatGPT is connected"). One question per screen, the ways out, the links to the other companies,
// a key that passes, keys that fail (nothing is saved), the firm choice for a Business owner only, "Replace key",
// the approval check, and that the key itself never shows anywhere.
// The setups are opened on their own through the test door in app/dela-app.js (the address with aiow_test=1, test
// server only), so these checks do not depend on the AI options page. The last part opens them through the page too.
// Needs tools/dbtest.sh, then tests/pw/server.ts (port 8787, or BASE).   node tests/pw/ai-setup-test.js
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
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }
const b64u = (b) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const REDIRECT = "https://claude.ai/api/mcp/auth_callback";

// Fixed member numbers no other suite uses
const ATT = 5361, FL = 5362, OWNER = 5363, CLAUDE = 5364, APP_ATT = 5365, APP_FL = 5366, PAGE = 5367;
const person = (bd) => `(select id from people where bd_member_id = ${bd})`;
// Made-up keys for the OpenAI and Claude stand-ins of tests/pw/server.ts: one ending "bad" is refused, any other passes
const KEY_GOOD = "sk-proj-setup-browser-test-key-aaaaaaaa7k2Q"; // rules-ok: made-up test key
const KEY_BAD = "sk-proj-setup-browser-test-key-bbbbbbbbbad"; // rules-ok: made-up test key
const KEY_CLAUDE = "sk-ant-setup-browser-test-key-cccccccc9x4Z"; // rules-ok: made-up test key
const KEY_FIRM = "sk-proj-setup-browser-test-key-dddddddd3m8F"; // rules-ok: made-up test key
const KEYS = [KEY_GOOD, KEY_BAD, KEY_CLAUDE, KEY_FIRM];

const said = []; // every console line of every page, to check that no key is ever written there
async function open(browser, uid, query, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1200, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] }, opts || {}));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("console", (m) => said.push(m.text()));
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://claude.ai/**", (r) => r.fulfill({ body: "<h1>Back in Claude</h1>", contentType: "text/html" }));
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=&aiow_test=1` + (query ? "&" + query : ""));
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
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(-1500));
}
// One setup, opened on its own. The step is the container's data-step: 1, 2, 3 or "done"
const mountKey = async (page, step, scope) => { await page.evaluate(([s, c]) => window.__aiowTest.key(s, c), [step || 1, scope || null]); await dela(page).locator("#kw").waitFor(); };
const mountApp = async (page) => { await page.evaluate(() => window.__aiowTest.app()); await dela(page).locator("#aw").waitFor(); };
const at = async (page, id, step) => { await dela(page).locator(`#${id}[data-step="${step}"]`).waitFor({ timeout: 10000 }); await page.waitForTimeout(80); };
const inner = (page, sel) => dela(page).locator(sel).first().innerText();
// What has the keyboard focus inside the app
const focused = (page) => page.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.activeElement; return a ? (a.id || a.tagName.toLowerCase()) : ""; });
// The key must never be readable on the page: not in its words, its markup or its address
async function noKeyShown(page, what) {
  const seen = await page.evaluate(() => document.querySelector(".dela-host").shadowRoot.innerHTML + " " + document.body.innerText + " " + location.href);
  ok(KEYS.every((k) => !seen.includes(k)), "the key is not in the page's words, markup or address " + what);
}

const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const axe = async (page, what, within) => {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
  const v = await page.evaluate(async (w) => {
    const r = await window.axe.run({ include: [[".dela-host", w]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return r.violations.map((x) => x.id + " (" + x.impact + "): " + x.nodes.slice(0, 3).map((n) => n.target.join(" ") + " [" + (n.failureSummary || "").split("\n").slice(1, 3).join("; ").slice(0, 160) + "]").join(" || "));
  }, within);
  ok(v.length === 0, "accessibility rules pass on " + what + (v.length ? ": " + v.join(" ### ") : ""));
};

async function makeMember(bd, side, plan) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, 'Setup ${side} ${bd}', 'setup${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side(${person(bd)}, '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and revoked_at is null and channel = 'access'); select 1`);
}
// What GET /ai answers for this member (the same function the api calls)
const aiState = async (bd, side) => (await sql(`select dela_ai_state(${person(bd)}, '${side}') s`))[0].s;
const keyRows = async (bd) => (await sql(`select count(*)::int n from ai_keys where added_by = ${person(bd)} and status <> 'removed'`))[0].n;

// What ChatGPT or Claude does before it sends the member to Lawfecta (as in connector-test.js)
async function startSignIn(name) {
  const reg = await (await fetch(API + "/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: name, redirect_uris: [REDIRECT] }) })).json();
  const verifier = b64u(crypto.randomBytes(32));
  const challenge = b64u(crypto.createHash("sha256").update(verifier).digest());
  const q = new URLSearchParams({ response_type: "code", client_id: reg.client_id, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: "S256", state: "xyz" });
  const a = await fetch(API + "/oauth/authorize?" + q, { redirect: "manual" });
  return { client: reg.client_id, verifier, req: new URL(a.headers.get("location")).searchParams.get("req") };
}
// The member approves on the Lawfecta page in another browser tab, and the app finishes its side
async function approve(ctx, uid, name) {
  const si = await startSignIn(name);
  const pg = await ctx.newPage();
  await pg.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await pg.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await pg.route("https://claude.ai/**", (r) => r.fulfill({ body: "<h1>Back in the app</h1>", contentType: "text/html" }));
  await pg.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=&tab=connect&req=` + encodeURIComponent(si.req));
  await waitFor(pg, name + " wants to connect to Dela AI");
  await Promise.all([pg.waitForURL(/claude\.ai/), dela(pg).getByRole("button", { name: "Approve", exact: true }).first().click()]);
  const tok = await (await fetch(API + "/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code: new URL(pg.url()).searchParams.get("code"), redirect_uri: REDIRECT, client_id: si.client, code_verifier: si.verifier }) })).json();
  if (!String(tok.access_token).startsWith("dm_")) throw new Error("FAILED: the test approval did not finish");
  await pg.close();
}

(async () => {
  const browser = await chromium.launch();
  const SWITCHES = "'byok', 'mcp_connector', 'voice_input', 'ai_generation', 'new_layout', 'settings_tabs'";
  const before = await sql(`select key, state from feature_switches where key in (${SWITCHES})`);
  const providersBefore = (await sql("select value::text v from settings where key = 'ai.byok_providers'"))[0].v;
  try {
    await sql(`update feature_switches set state = 'everyone' where key in ('byok', 'mcp_connector', 'voice_input', 'ai_generation'); select 1`);
    await makeMember(ATT, "attorney", "att_plus");
    await makeMember(FL, "freelancer", "fl_plus");
    await makeMember(OWNER, "attorney", "att_business");
    await makeMember(CLAUDE, "attorney", "att_plus");
    await makeMember(APP_ATT, "attorney", "att_plus");
    await makeMember(APP_FL, "freelancer", "fl_free");
    await makeMember(PAGE, "attorney", "att_plus");
    // A second run on the same database starts clean: no key, no choice and no connected app left from the run before
    const mine = `(select id from people where bd_member_id in (${[ATT, FL, OWNER, CLAUDE, APP_ATT, APP_FL, PAGE].join(", ")}))`;
    await sql(`update ai_keys set status = 'removed', removed_at = now() where added_by in ${mine} and status <> 'removed';
      delete from ai_prefs where person_id in ${mine}; update mcp_connections set revoked_at = now() where person_id in ${mine} and revoked_at is null; select 1`);

    // ================= The key setup =================
    let s = await open(browser, ATT);
    let p = s.page;
    ok(await p.evaluate(() => !!window.__aiowTest), "the test door is there on the test server with aiow_test=1");
    await mountKey(p);
    await at(p, "kw", 1);
    let t = await inner(p, "#kw");
    ok(t.includes("STEP 1 OF 3") || t.includes("Step 1 of 3"), "key setup, screen 1: says Step 1 of 3");
    ok((await inner(p, "#kw h1")) === "Which company is your API key with?", "key setup, screen 1: the question is \"Which company is your API key with?\"");
    ok(await dela(p).locator("#kw h1").count() === 1 && await dela(p).locator("#kw input, #kw select").count() === 0, "key setup, screen 1: one question, and no box to fill in yet");
    ok((await inner(p, "#kw-openai")).replace(/\s+/g, " ") === "OpenAI The company that makes ChatGPT" && (await inner(p, "#kw-anthropic")).replace(/\s+/g, " ") === "Anthropic The company that makes Claude", "key setup, screen 1: two choices, OpenAI and Anthropic, each with the app it makes");
    ok(t.includes("What is an API key?") && t.includes("A long password from OpenAI or Anthropic. It lets Dela AI use your account with them, and they bill you for what you use. It is separate from a ChatGPT or Claude subscription."), "key setup, screen 1: \"What is an API key?\" is explained in plain words");
    ok(t.includes("Don't have one and not sure you want one?") && t.includes("You don't need it. Dela AI already works with your plan.") && (await inner(p, "#kw-leave")) === "Go back", "key setup, screen 1: a way out for a member with no key");
    ok((await inner(p, "#kw-back")).includes("Back to AI options"), "key setup: \"Back to AI options\" is at the top");
    ok((await focused(p)) === "h1", "key setup: the keyboard focus is on the screen's heading");
    await axe(p, "key setup, screen 1", "#kw");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-key-1.png"), fullPage: true });
    await dela(p).locator("#kw-leave").click();
    await waitFor(p, "Setup closed: leave");
    ok(true, "key setup: \"Go back\" leaves the setup");
    await mountKey(p);
    await dela(p).locator("#kw-back").click();
    await waitFor(p, "Setup closed: leave");
    ok(await keyRows(ATT) === 0, "key setup: \"Back to AI options\" leaves the setup, and nothing was saved");

    // Screen 2, per company
    await mountKey(p);
    await dela(p).locator("#kw-anthropic").click();
    await at(p, "kw", 2);
    t = await inner(p, "#kw");
    ok((await inner(p, "#kw h1")) === "Get your key from Anthropic" && t.includes("Each button opens Anthropic in a new tab. This page stays open."), "key setup, screen 2 (Anthropic): heading and the line about new tabs");
    const link = async (sel) => dela(p).locator(sel).first().evaluate((a) => ({ href: a.getAttribute("href"), target: a.target, rel: a.rel, text: a.textContent }));
    let bill = await link("#kw-bill"), keys = await link("#kw-keys");
    ok(bill.href === "https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage" && bill.text === "Open Claude billing help (new tab)" && keys.href === "https://platform.claude.com/keys/api-keys" && keys.text === "Open Claude API keys (new tab)", "key setup, screen 2 (Anthropic): the two buttons go to Claude's billing help and API keys");
    ok([bill, keys].every((a) => a.target === "_blank" && a.rel === "noopener noreferrer"), "key setup, screen 2: both links open a new tab and are marked noopener noreferrer");
    ok(!t.includes("OpenAI"), "key setup, screen 2: only the chosen company is shown");
    ok((await focused(p)) === "h1", "key setup, screen 2: the focus moved to the new heading");
    await dela(p).locator("#kw-prev").click();
    await at(p, "kw", 1);
    ok(true, "key setup, screen 2: \"Back\" returns to screen 1");
    await dela(p).locator("#kw-openai").click();
    await at(p, "kw", 2);
    t = await inner(p, "#kw");
    bill = await link("#kw-bill"); keys = await link("#kw-keys");
    ok((await inner(p, "#kw h1")) === "Get your key from OpenAI" && bill.href === "https://platform.openai.com/settings/organization/billing/overview" && bill.text === "Open OpenAI billing (new tab)" && keys.href === "https://platform.openai.com/api-keys" && keys.text === "Open OpenAI API keys (new tab)", "key setup, screen 2 (OpenAI): heading and the two buttons to OpenAI's billing and API keys");
    ok(t.includes("Add a way to pay. OpenAI bills you for what you use.") && t.includes("Create a key and copy it. OpenAI shows the key only once.") && await dela(p).locator("#kw ol.aiow-todo > li").count() === 2, "key setup, screen 2: two things to do");
    ok((await inner(p, "#kw-have")) === "I have my key" && (await inner(p, "#kw-prev")) === "Back" && await dela(p).locator("#kw input").count() === 0, "key setup, screen 2: \"I have my key\" and \"Back\", still no box");
    ok(!/\$|minute|cents/.test(t), "key setup, screen 2: no prices and no time promises");
    await axe(p, "key setup, screen 2", "#kw");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-key-2.png"), fullPage: true });

    // Screen 3
    await dela(p).locator("#kw-have").click();
    await at(p, "kw", 3);
    t = await inner(p, "#kw");
    ok((await inner(p, "#kw h1")) === "Paste your OpenAI key" && (t.includes("STEP 3 OF 3") || t.includes("Step 3 of 3")), "key setup, screen 3: \"Paste your OpenAI key\", Step 3 of 3");
    const box = await dela(p).locator("#kw-key").evaluate((i) => ({ type: i.type, auto: i.getAttribute("autocomplete"), spell: i.getAttribute("spellcheck"), label: i.labels[0] ? i.labels[0].textContent : "" }));
    ok(box.type === "password" && box.auto === "off" && box.spell === "false" && box.label === "Your API key", "key setup, screen 3: one password box named \"Your API key\", with no autocomplete or spell check");
    ok(t.includes("Paste it here only. Never send your key to anyone by email or chat, the Lawfecta Team included.") && t.includes("Dela AI tests the key first. Nothing changes unless the test passes. The key is stored encrypted and only its last 4 characters are ever shown."), "key setup, screen 3: the line about never sending the key and the notice that nothing changes unless the test passes");
    ok(!(await dela(p).locator("#kw-more").evaluate((d) => d.open)) && (await inner(p, "#kw-more summary")) === "More options", "key setup, screen 3: \"More options\" is folded");
    ok((await dela(p).locator("#kw-use option").allTextContents()).join("|") === "All AI tasks (recommended)|Chat and documents only" && await dela(p).locator("#kw-use").inputValue() === "all", "key setup, screen 3: \"Use this key for\" has the two choices, all AI tasks first");
    ok(await dela(p).locator("#kw-who").count() === 0 && !t.includes("Who can use this key"), "key setup, screen 3: a member who does not own a Business firm has no \"Who can use this key\"");
    ok((await inner(p, "#kw-test")) === "Test and turn on" && await dela(p).locator("#kw-msg").getAttribute("role") === "status", "key setup, screen 3: the button is \"Test and turn on\", with a status line");
    await axe(p, "key setup, screen 3", "#kw");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-key-3.png"), fullPage: true });

    // An empty box
    await dela(p).locator("#kw-test").click();
    await p.waitForTimeout(150);
    ok((await inner(p, "#kw-msg")) === "Paste your key first." && (await focused(p)) === "kw-key" && await dela(p).locator("#kw-msg").getAttribute("role") === "alert", "an empty box: \"Paste your key first.\" and the focus goes to the box");
    const unchanged = async (what) => { const a = await aiState(ATT, "attorney"); ok(await keyRows(ATT) === 0 && a.own_key === null && a.mode === "lawfecta", "after " + what + ": no key is saved and Dela AI still runs on the plan's actions"); };
    await unchanged("an empty box");

    // A key OpenAI refuses
    await dela(p).locator("#kw-key").fill(KEY_BAD);
    await dela(p).locator("#kw-test").click();
    await waitFor(p, "OpenAI did not accept this key.");
    ok((await inner(p, "#kw-msg")).replace(/\s+/g, " ") === "OpenAI did not accept this key. Check that you copied the whole key and that it is from OpenAI, then try again. Nothing was changed.", "a refused key: what happened, what to check, and that nothing was changed");
    ok(await dela(p).locator("#kw-msg").getAttribute("role") === "alert" && await dela(p).locator("#kw[data-step='3']").count() === 1 && !(await dela(p).locator("#kw-test").isDisabled()), "a refused key: the message is an alert, the screen stays, and the button works again");
    await axe(p, "key setup, screen 3 with a failed test", "#kw");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-key-3-failed.png"), fullPage: true });
    await noKeyShown(p, "after a refused key");
    await unchanged("a refused key");

    // A billing problem, and the company not answering (the api's own answers, given here in its place)
    const answerOnce = (body) => p.route("**/api/ai/key", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(body) }), { times: 1 });
    await answerOnce({ ok: false, reason: "key_test_failed", code: "no_credit" });
    await dela(p).locator("#kw-key").fill(KEY_GOOD);
    await dela(p).locator("#kw-test").click();
    await waitFor(p, "declined the test because of a billing issue");
    ok((await inner(p, "#kw-msg")).replace(/\s+/g, " ").startsWith("OpenAI declined the test because of a billing issue. Check billing or credit on your OpenAI account, then try again. Nothing was changed."), "a billing problem: plain words, what to do, and that nothing was changed");
    const fix = await link("#kw-msg a");
    ok(fix.href === "https://platform.openai.com/settings/organization/billing/overview" && fix.text === "Open OpenAI billing (new tab)" && fix.target === "_blank" && fix.rel === "noopener noreferrer", "a billing problem: the button to OpenAI's billing page is in the message");
    await unchanged("a billing problem");
    for (const code of ["provider_down", "rate_limited"]) {
      await answerOnce({ ok: false, reason: "key_test_failed", code });
      await dela(p).locator("#kw-test").click();
      await waitFor(p, "We couldn't test your key right now.");
      ok((await inner(p, "#kw-msg")).replace(/\s+/g, " ") === "We couldn't test your key right now. Try again in a few minutes. Nothing was changed.", "the company not answering (" + code + "): try again in a few minutes, nothing was changed");
      await dela(p).locator("#kw-key").fill(KEY_GOOD);
    }
    await answerOnce({ ok: false, reason: "on_hold" });
    await dela(p).locator("#kw-test").click();
    await waitFor(p, "Nothing was changed.");
    ok((await inner(p, "#kw-msg")).endsWith("Nothing was changed.") && (await inner(p, "#kw-msg")).length > 30, "any other refusal: the app's own words, then \"Nothing was changed.\"");
    await unchanged("the company not answering");
    // Any other reason a key fails: the company is named, and the word "provider" is never used
    for (const [code, words] of [["model_not_found", "The key did not work. This key cannot use the AI model Dela AI asked for. Nothing was changed."], ["bad_request", "The key did not work. OpenAI could not handle this request. Nothing was changed."], ["something_new", "The key did not work. OpenAI refused it. Nothing was changed."]]) {
      await answerOnce({ ok: false, reason: "key_test_failed", code });
      await dela(p).locator("#kw-test").click();
      await waitFor(p, "The key did not work.");
      const m = (await inner(p, "#kw-msg")).replace(/\s+/g, " ");
      ok(m === words && !/provider/i.test(m), "a key that fails for another reason (" + code + "): \"" + words + "\"");
      await dela(p).locator("#kw-key").fill(KEY_GOOD);
    }
    // The request number: the same key sent again after a lost connection keeps it, another key gets a new one
    const idOnce = (drop) => new Promise((res) => p.route("**/api/ai/key", (r) => { res(JSON.parse(r.request().postData()).request_id); if (drop) r.abort(); else r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, reason: "key_test_failed", code: "provider_down" }) }); }, { times: 1 }));
    let idA = idOnce(true);
    await dela(p).locator("#kw-test").click();
    idA = await idA;
    await waitFor(p, "Please try again.");
    let idB = idOnce(true);
    await dela(p).locator("#kw-test").click();
    idB = await idB;
    await waitFor(p, "Please try again.");
    ok(/^[0-9a-f-]{36}$/.test(idA) && idA === idB, "the same key sent again after a lost connection keeps its request number");
    await dela(p).locator("#kw-key").fill(KEY_BAD);
    let idC = idOnce(false);
    await dela(p).locator("#kw-test").click();
    idC = await idC;
    await waitFor(p, "We couldn't test your key right now.");
    ok(/^[0-9a-f-]{36}$/.test(idC) && idC !== idA, "another key pasted in the box is sent with a new request number");
    await unchanged("a lost connection");

    // A Claude key under OpenAI, and the button that switches
    await dela(p).locator("#kw-key").fill(KEY_CLAUDE);
    await dela(p).locator("#kw-test").click();
    await waitFor(p, "That looks like a Claude key.");
    ok((await inner(p, "#kw-msg")).replace(/\s+/g, " ").startsWith("That looks like a Claude key. Go back to step 1 and choose Anthropic, or paste your OpenAI key."), "a Claude key under OpenAI: caught in plain words");
    ok((await inner(p, "#kw-switch")) === "Switch to Anthropic", "a Claude key under OpenAI: a button offers to switch");
    await unchanged("a key from the other company");
    await dela(p).locator("#kw-switch").click();
    await waitFor(p, "Paste your Anthropic key");
    ok(await dela(p).locator("#kw[data-step='3']").count() === 1 && await dela(p).locator("#kw-key").inputValue() === KEY_CLAUDE, "\"Switch to Anthropic\" stays on screen 3, for Anthropic, with the pasted key still in the box");
    ok((await inner(p, "#kw-msg")) === "Changed to Anthropic. Click \"Test and turn on\".", "after the switch the status line says what to do next");
    await noKeyShown(p, "after the switch");
    await unchanged("the switch");

    // A good OpenAI key, with "Chat and documents only"
    await dela(p).locator("#kw-prev").click();
    await at(p, "kw", 2);
    await dela(p).locator("#kw-prev").click();
    await at(p, "kw", 1);
    await dela(p).locator("#kw-openai").click();
    await at(p, "kw", 2);
    await dela(p).locator("#kw-have").click();
    await at(p, "kw", 3);
    ok(await dela(p).locator("#kw-key").inputValue() === "", "going back and forward does not keep a key in the box");
    await dela(p).locator("#kw-more summary").click();
    ok((await inner(p, "#kw-more")).includes("With \"Chat and documents only\", other AI tasks use the actions included in your plan."), "\"More options\" says what \"Chat and documents only\" means");
    await dela(p).locator("#kw-use").selectOption("chat");
    await dela(p).locator("#kw-key").fill(KEY_GOOD);
    let sent = null;
    p.on("request", (r) => { if (r.url().endsWith("/api/ai/key") && r.method() === "POST") sent = r; });
    await dela(p).locator("#kw-test").click();
    await at(p, "kw", "done");
    t = await inner(p, "#kw");
    ok((await inner(p, "#kw h2")) === "Your key works" && t.includes("Dela AI now runs on your OpenAI account. Your included Dela AI actions are saved.") && t.includes("You can turn this off any time in Settings, AI options."), "a good key: \"Your key works\", what changed and how to undo it");
    ok(!t.includes("One thing to know") && await dela(p).locator("#kw-talk").count() === 0, "an OpenAI key: no note about Talk");
    ok(await dela(p).locator("#kw-key").count() === 0 && (await focused(p)) === "h2", "a good key: the box is gone and the focus is on the result");
    const body = JSON.parse(sent.postData());
    ok(Object.keys(body).sort().join(",") === "key,provider,request_id,scope,use_for" && body.provider === "openai" && body.scope === "person" && body.use_for === "chat" && /^[0-9a-f-]{36}$/.test(body.request_id) && !sent.url().includes("sk-"), "the save is the same request as before (provider, key, scope, use_for, request_id), with the key in the body only");
    let a = await aiState(ATT, "attorney");
    ok(a.mode === "own_key" && a.own_key && a.own_key.provider === "openai" && a.own_key.last4 === KEY_GOOD.slice(-4) && a.own_key.use_for === "chat" && a.own_key.status === "active", "GET /ai now reports the OpenAI key (last 4 only), \"chat\", and that Dela AI runs on it");
    await noKeyShown(p, "after a good key");
    await axe(p, "key setup, the result", "#kw");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-key-done.png"), fullPage: true });
    await dela(p).locator("#kw-done").click();
    await waitFor(p, "Setup closed: done");
    ok(true, "\"Done\" closes the setup");

    // "Replace key" opens screen 3 for the company of the saved key
    await mountKey(p, 3);
    await at(p, "kw", 3);
    ok((await inner(p, "#kw h1")) === "Paste your OpenAI key" && await dela(p).locator("#kw-key").inputValue() === "", "\"Replace key\" opens on screen 3, for the saved key's company, with an empty box");
    ok(await dela(p).locator("#kw-use").inputValue() === "chat" && await dela(p).locator("#kw-more").evaluate((d) => d.open), "\"Replace key\" keeps \"Chat and documents only\" from the key being replaced, and shows it");
    await mountKey(p, 1);
    await dela(p).locator("#kw-openai").click();
    await at(p, "kw", 2);
    await dela(p).locator("#kw-have").click();
    await at(p, "kw", 3);
    ok(await dela(p).locator("#kw-use").inputValue() === "all", "a setup from its first screen starts on \"All AI tasks (recommended)\"");
    await mountKey(p, 3);
    await at(p, "kw", 3);
    await dela(p).locator("#kw-prev").click();
    await at(p, "kw", 2);
    ok((await inner(p, "#kw h1")) === "Get your key from OpenAI", "from \"Replace key\", \"Back\" goes to screen 2");
    await s.ctx.close();

    // A Claude key: the result has the note about Talk
    s = await open(browser, CLAUDE);
    p = s.page;
    await mountKey(p);
    await dela(p).locator("#kw-anthropic").click();
    await at(p, "kw", 2);
    await dela(p).locator("#kw-have").click();
    await at(p, "kw", 3);
    ok((await inner(p, "#kw h1")) === "Paste your Anthropic key", "a Claude key: screen 3 asks for the Anthropic key");
    await dela(p).locator("#kw-key").fill(KEY_GOOD);
    await dela(p).locator("#kw-test").click();
    await waitFor(p, "That looks like an OpenAI key.");
    ok((await inner(p, "#kw-msg")).replace(/\s+/g, " ").startsWith("That looks like an OpenAI key. Go back to step 1 and choose OpenAI, or paste your Anthropic key.") && await keyRows(CLAUDE) === 0, "an OpenAI key under Anthropic: caught the same way, nothing saved");
    await dela(p).locator("#kw-key").fill(KEY_CLAUDE);
    await dela(p).locator("#kw-test").click();
    await at(p, "kw", "done");
    t = await inner(p, "#kw");
    ok(t.includes("Dela AI now runs on your Anthropic account. Your included Dela AI actions are saved.") && t.includes("One thing to know: Talk (speaking in place of typing) still uses your included actions with a Claude key."), "a Claude key: the result names Anthropic and has the note about Talk");
    a = await aiState(CLAUDE, "attorney");
    ok(a.mode === "own_key" && a.own_key.provider === "anthropic" && a.own_key.use_for === "all", "a Claude key is saved for all AI tasks");
    await noKeyShown(p, "after a Claude key");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-key-done-claude.png"), fullPage: true });
    await s.ctx.close();

    // The owner of a firm on Business: "Who can use this key"
    s = await open(browser, OWNER);
    p = s.page;
    ok((await aiState(OWNER, "attorney")).may_manage_firm_key === true, "the Business owner may add a key for the firm");
    await mountKey(p, 3);
    await at(p, "kw", 3);
    await dela(p).locator("#kw-more summary").click();
    ok((await dela(p).locator("#kw-who option").allTextContents()).join("|") === "Only me|Everyone in my firm" && await dela(p).locator("#kw-who").inputValue() === "person" && (await inner(p, "#kw-more")).includes("Who can use this key"), "a Business owner sees \"Who can use this key\" under \"More options\", with \"Only me\" chosen");
    await axe(p, "key setup, screen 3 for a Business owner with More options open", "#kw");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-key-3-owner.png"), fullPage: true });
    // Another person in the owner's firm, who chose nothing: a firm key must not change that
    await sql(`insert into org_members (org_id, person_id, member_role) select dela_side_org(${person(OWNER)}, 'attorney'), ${person(PAGE)}, 'member'
        where not exists (select 1 from org_members where org_id = dela_side_org(${person(OWNER)}, 'attorney') and person_id = ${person(PAGE)}); select 1`);
    ok((await aiState(OWNER, "attorney")).mode === "lawfecta" && (await aiState(PAGE, "attorney")).mode === "lawfecta", "before the firm key: the owner and the other firm member both run on the plan's actions");
    await mountKey(p, 3, "org");
    await at(p, "kw", 3);
    ok(await dela(p).locator("#kw-who").inputValue() === "org" && await dela(p).locator("#kw-more").evaluate((d) => d.open), "opened for the firm key, \"Everyone in my firm\" is already chosen and shown");
    await dela(p).locator("#kw-key").fill(KEY_FIRM);
    sent = null;
    p.on("request", (r) => { if (r.url().endsWith("/api/ai/key") && r.method() === "POST") sent = r; });
    await dela(p).locator("#kw-test").click();
    await at(p, "kw", "done");
    t = await inner(p, "#kw");
    ok((await inner(p, "#kw-result")) === "Your firm key works and is saved. Dela AI now runs on it for you. Each person in your firm turns it on for themselves in Settings, AI options. A person's own key is used first." && !t.includes("Your included Dela AI actions are saved") && !t.includes("Everyone in your firm now runs") && t.includes("You can turn this off any time in Settings, AI options."), "a firm key: the result says it runs for the owner, and that each person turns it on for themselves");
    a = await aiState(OWNER, "attorney");
    ok(a.mode === "own_key", "a firm key: Dela AI is turned on to run on it for the owner who pressed \"Test and turn on\"");
    const other = await aiState(PAGE, "attorney");
    ok(other.mode === "lawfecta" && other.firm_key && other.firm_key.last4 === KEY_FIRM.slice(-4) && other.firm_key.mine === false, "a firm key: the other firm member is covered by it and still runs on the plan's actions");
    ok(JSON.parse(sent.postData()).scope === "org" && a.firm_key && a.firm_key.last4 === KEY_FIRM.slice(-4) && a.own_key === null && (await sql(`select scope from ai_keys where added_by = ${person(OWNER)} and status <> 'removed'`))[0].scope === "org", "a firm key is saved for the firm, not as the owner's own key");
    await noKeyShown(p, "after a firm key");
    // The firm key is replaced and "use my own key" cannot be turned on: the result says where to turn it on, and claims nothing
    await sql(`update ai_prefs set mode = 'lawfecta' where person_id = ${person(OWNER)}; update ai_keys set use_for = 'chat' where scope = 'org' and added_by = ${person(OWNER)} and status <> 'removed'; select 1`);
    await mountKey(p, 3, "org");
    await at(p, "kw", 3);
    ok(await dela(p).locator("#kw-use").inputValue() === "chat" && await dela(p).locator("#kw-who").inputValue() === "org", "\"Replace key\" for the firm key keeps \"Chat and documents only\" from the firm key");
    await p.route("**/api/ai/mode", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, reason: "byok_off" }) }), { times: 1 });
    await dela(p).locator("#kw-key").fill(KEY_FIRM);
    await dela(p).locator("#kw-test").click();
    await at(p, "kw", "done");
    t = await inner(p, "#kw");
    ok((await inner(p, "#kw-result")) === "Your firm key works and is saved. Turn it on in Settings, AI options." && !t.includes("now runs") && !t.includes("You can turn this off") && (await aiState(OWNER, "attorney")).mode === "lawfecta", "a firm key that could not be turned on: \"Your firm key works and is saved. Turn it on in Settings, AI options.\"");
    // The owner already has a key of their own (AI review 138, the third result): the firm key is saved, the owner's own key
    // stays the one in use, and the result does not say Dela AI now runs on the firm key for them
    await mountKey(p, 3, "person");
    await at(p, "kw", 3);
    await dela(p).locator("#kw-more").evaluate((d) => { d.open = true; });
    await dela(p).locator("#kw-who").selectOption("person");
    await dela(p).locator("#kw-key").fill(KEY_GOOD);
    await dela(p).locator("#kw-test").click();
    await at(p, "kw", "done");
    a = await aiState(OWNER, "attorney");
    ok(a.own_key && a.own_key.last4 === KEY_GOOD.slice(-4) && a.mode === "own_key", "the owner saves a key of their own beside the firm key");
    await mountKey(p, 3, "org");
    await at(p, "kw", 3);
    await dela(p).locator("#kw-key").fill(KEY_FIRM);
    await dela(p).locator("#kw-test").click();
    await at(p, "kw", "done");
    t = await inner(p, "#kw");
    a = await aiState(OWNER, "attorney");
    ok((await inner(p, "#kw-result")) === "Your firm key works and is saved. Each person in your firm turns it on for themselves in Settings, AI options. A person's own key is used first." && !t.includes("now runs on it for you") && !t.includes("Turn it on in Settings"), "a firm key saved by an owner who has their own key: the result says each person turns it on, and that a person's own key is used first");
    ok(a.own_key && a.own_key.last4 === KEY_GOOD.slice(-4) && a.firm_key && a.firm_key.last4 === KEY_FIRM.slice(-4) && a.mode === "own_key", "and the owner's own key is still saved beside the firm key");
    await noKeyShown(p, "after a firm key saved beside the owner's own key");
    await sql(`delete from org_members where person_id = ${person(PAGE)} and member_role = 'member' and org_id = dela_side_org(${person(OWNER)}, 'attorney'); select 1`);
    await s.ctx.close();

    // Only the companies the settings allow; and the switch off
    await sql(`update settings set value = '["openai"]'::jsonb where key = 'ai.byok_providers'; select 1`);
    s = await open(browser, FL);
    p = s.page;
    await mountKey(p);
    ok(await dela(p).locator("#kw-openai").count() === 1 && await dela(p).locator("#kw-anthropic").count() === 0, "screen 1 offers only the companies the settings allow");
    await sql(`update settings set value = '${providersBefore}'::jsonb where key = 'ai.byok_providers'; update feature_switches set state = 'off' where key = 'byok'; select 1`);
    await mountKey(p, 3);
    await at(p, "kw", 3);
    ok((await inner(p, "#kw")).includes("Adding your own key opens soon.") && await dela(p).locator("#kw-key").count() === 0 && await dela(p).locator("#kw-test").count() === 0, "with own keys switched off, screen 3 says it opens soon and has no box");
    await sql(`update feature_switches set state = 'everyone' where key = 'byok'; select 1`);
    await s.ctx.close();

    // A phone: the two choices stack and nothing runs off the side
    s = await open(browser, FL, "", { viewport: { width: 390, height: 800 } });
    p = s.page;
    await mountKey(p);
    let tops = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; return [r.querySelector("#kw-openai").getBoundingClientRect().top, r.querySelector("#kw-anthropic").getBoundingClientRect().top, document.documentElement.scrollWidth]; });
    ok(tops[1] > tops[0] + 20 && tops[2] <= 390, "on a phone the two choices stack and the screen fits (" + tops[2] + "px)");
    await dela(p).locator("#kw-openai").click();
    await at(p, "kw", 2);
    await dela(p).locator("#kw-have").click();
    await at(p, "kw", 3);
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, "on a phone screens 2 and 3 fit");
    // After a step change the screen scrolls to the top of the setup: its heading is in view and not under the app's top bar
    await p.waitForTimeout(200);
    const seen = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot, h1 = r.querySelector("#kw h1"), b = h1.getBoundingClientRect(); const top = r.elementFromPoint(b.left + 20, b.top + b.height / 2); return { top: b.top, hit: top === h1 || h1.contains(top) }; });
    ok(seen.top >= 0 && seen.top < 400 && seen.hit, "on a phone the new screen's heading is in view after a step change, not under the top bar (" + Math.round(seen.top) + "px)");
    await s.ctx.close();

    // ================= The app setup (the Dela AI MCP connector) =================
    s = await open(browser, APP_ATT);
    p = s.page;
    let calls = 0;
    p.on("request", (r) => { if (r.url().endsWith("/api/connections")) calls++; });
    await mountApp(p);
    await at(p, "aw", 1);
    t = await inner(p, "#aw");
    ok((await inner(p, "#aw h1")) === "Which app do you use?" && (t.includes("STEP 1 OF 3") || t.includes("Step 1 of 3")) && await dela(p).locator("#aw h1").count() === 1 && await dela(p).locator("#aw input").count() === 0, "app setup, screen 1: one question, \"Which app do you use?\"");
    ok((await inner(p, "#aw-chatgpt")).replace(/\s+/g, " ") === "ChatGPT From OpenAI" && (await inner(p, "#aw-claude")).replace(/\s+/g, " ") === "Claude From Anthropic", "app setup, screen 1: two choices, ChatGPT and Claude");
    ok(t.includes("What connecting does") && t.includes("It lets the app read your Dela AI documents and save drafts for you, when you ask it to. It cannot pay, hire, sign, send messages, delete anything or see your passwords or AI keys."), "app setup, screen 1 (attorney): what connecting does and what it cannot do");
    ok(t.includes("What is MCP?") && t.includes("MCP is the standard way apps such as ChatGPT and Claude connect to other tools. Dela AI has an MCP connector, and these steps add it to your app."), "app setup, screen 1: \"What is MCP?\" is explained once");
    ok(t.includes("Never enter sensitive data in Dela AI, and that includes what you type in ChatGPT or Claude for Dela AI: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords."), "app setup, screen 1: the sensitive data notice");
    ok((await inner(p, "#aw-back")).includes("Back to AI options") && (await focused(p)) === "h1", "app setup: \"Back to AI options\" is at the top and the focus is on the heading");
    await axe(p, "app setup, screen 1", "#aw");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-app-1.png"), fullPage: true });

    await dela(p).locator("#aw-chatgpt").click();
    await at(p, "aw", 2);
    t = await inner(p, "#aw");
    ok((await inner(p, "#aw h1")) === "Copy your Dela AI MCP address" && t.includes("You will paste this into ChatGPT in the next step."), "app setup, screen 2: \"Copy your Dela AI MCP address\"");
    const addr = await dela(p).locator("#aw-addr").inputValue();
    ok(addr === API + "/mcp" && await dela(p).locator("#aw-addr").getAttribute("aria-label") === "Your Dela AI MCP address" && await dela(p).locator("#aw-addr").evaluate((i) => i.readOnly), "app setup, screen 2: the address is shown in a box that cannot be changed: " + addr);
    ok((await inner(p, "#aw-copy")) === "Copy MCP address" && (await inner(p, "#aw-next")) === "Next" && (await inner(p, "#aw-copied")) === "", "app setup, screen 2: \"Copy MCP address\" and \"Next\"");
    await dela(p).locator("#aw-copy").click();
    await waitFor(p, "MCP address copied");
    ok((await p.evaluate(() => navigator.clipboard.readText())) === addr && await dela(p).locator("#aw-copied").getAttribute("role") === "status", "\"Copy MCP address\" puts the address on the clipboard and says \"MCP address copied\"");
    await axe(p, "app setup, screen 2", "#aw");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-app-2.png"), fullPage: true });
    // The browser refuses to copy: the page does not say it copied
    await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("no")); document.execCommand = () => false; });
    await dela(p).locator("#aw-copy").click();
    await waitFor(p, "Select the address and copy it.");
    ok((await inner(p, "#aw-copied")) === "Select the address and copy it.", "when the browser does not copy, the page says \"Select the address and copy it.\" in place of \"MCP address copied\"");

    await dela(p).locator("#aw-next").click();
    await at(p, "aw", 3);
    t = (await inner(p, "#aw")).replace(/\s+/g, " ");
    const bold = async () => (await dela(p).locator("#aw ol.aiow-todo b").allTextContents()).join("|");
    ok((await inner(p, "#aw h1")) === "Add the Dela AI MCP connector in ChatGPT" && await dela(p).locator("#aw ol.aiow-todo > li").count() === 4, "app setup, screen 3 (ChatGPT): the heading and four steps");
    ok(t.includes("Open Plugins and choose Add custom MCP server. If you do not see it, look for Apps, then Create.") && t.includes("Type the name Lawfecta Dela AI and paste your MCP address. If it asks how to sign in, choose OAuth.") && t.includes("ChatGPT sends you to Lawfecta. Click Approve, then come back to this page."), "app setup, screen 3 (ChatGPT): the steps as written");
    ok((await bold()) === "Open ChatGPT.|Plugins|Add custom MCP server|Apps|Create|Lawfecta Dela AI|OAuth|Approve", "app setup, screen 3 (ChatGPT): the menu names are bold");
    let go = await link("#aw-open"), help = await link("#aw-help");
    ok(go.href === "https://chatgpt.com" && go.text === "Open ChatGPT (new tab)" && help.href === "https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt" && help.text === "See ChatGPT's own guide (new tab)" && [go, help].every((x) => x.target === "_blank" && x.rel === "noopener noreferrer"), "app setup, screen 3 (ChatGPT): the links open ChatGPT and its own guide in a new tab");
    ok(t.includes("Can't find the menu in step 2? Your ChatGPT plan may not allow custom MCP connectors, or your workspace admin may need to turn it on."), "app setup, screen 3: one box for \"Can't find the menu in step 2?\"");
    ok((await inner(p, "#aw-approved")) === "I approved it" && !(await dela(p).locator("#aw-msg").isVisible()), "app setup, screen 3: the button is \"I approved it\", and no message yet");
    await axe(p, "app setup, screen 3", "#aw");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-app-3.png"), fullPage: true });

    // No approval yet
    await dela(p).locator("#aw-approved").click();
    await waitFor(p, "Lawfecta has not received the approval yet.");
    ok((await inner(p, "#aw-msg")) === "Lawfecta has not received the approval yet. Finish the steps in ChatGPT, click Approve on the Lawfecta page, then check again." && await dela(p).locator("#aw-msg").getAttribute("role") === "status", "\"I approved it\" with no approval: the page says so and what to do");
    ok(await dela(p).locator("#aw-approved").count() === 0 && (await inner(p, "#aw-check-again")) === "Check again" && await dela(p).locator("#aw[data-step='3']").count() === 1, "the button becomes \"Check again\" and the screen stays");
    await axe(p, "app setup, screen 3 with no approval yet", "#aw");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-app-3-waiting.png"), fullPage: true });
    await dela(p).locator("#aw-check-again").click();
    await p.waitForTimeout(500);
    ok((await inner(p, "#aw-msg")).startsWith("Lawfecta has not received the approval yet.") && await dela(p).locator("#aw[data-step='3']").count() === 1, "\"Check again\" with no approval still says so");

    // Step 143 fix 1: an approval that arrived for the member's other workspace does not finish this workspace's setup
    const otherSide = await startSignIn("ChatGPT");
    await sql(`insert into mcp_connections (person_id, side, client_id, client_name) values (${person(APP_ATT)}, 'freelancer', '${otherSide.client}', 'ChatGPT'); select 1`);
    await dela(p).locator("#aw-check-again").click();
    await p.waitForTimeout(800);
    ok((await inner(p, "#aw-msg")).startsWith("Lawfecta has not received the approval yet.") && await dela(p).locator("#aw[data-step='3']").count() === 1, "a connection made in the other workspace is not taken for this workspace's approval");
    await sql(`update mcp_connections set revoked_at = now() where person_id = ${person(APP_ATT)} and side = 'freelancer'; select 1`);

    // Claude's steps
    await dela(p).locator("#aw-prev").click();
    await at(p, "aw", 2);
    await dela(p).locator("#aw-prev").click();
    await at(p, "aw", 1);
    await dela(p).locator("#aw-claude").click();
    await at(p, "aw", 2);
    ok((await inner(p, "#aw")).includes("You will paste this into Claude in the next step."), "app setup, screen 2 names Claude after choosing Claude");
    await dela(p).locator("#aw-next").click();
    await at(p, "aw", 3);
    t = (await inner(p, "#aw")).replace(/\s+/g, " ");
    go = await link("#aw-open"); help = await link("#aw-help");
    ok((await inner(p, "#aw h1")) === "Add the Dela AI MCP connector in Claude" && t.includes("Open Customize, then Connectors. Choose Add, then Custom, then Web.") && t.includes("Type the name Lawfecta Dela AI and paste your MCP address.") && !t.includes("OAuth") && t.includes("Claude sends you to Lawfecta. Click Approve, then come back to this page."), "app setup, screen 3 (Claude): Claude's own steps, and nothing about ChatGPT's sign in choice");
    ok((await bold()) === "Open Claude.|Customize|Connectors|Add|Custom|Web|Lawfecta Dela AI|Approve" && go.href === "https://claude.ai" && go.text === "Open Claude (new tab)" && help.href === "https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities" && help.text === "See Claude's own guide (new tab)", "app setup, screen 3 (Claude): bold menu names and Claude's links");
    ok((await inner(p, "#aw-approved")) === "I approved it" && !(await dela(p).locator("#aw-msg").isVisible()), "choosing another app starts its check afresh");

    // The member approves in another tab, then says so
    await approve(s.ctx, APP_ATT, "Claude");
    await p.bringToFront();
    await dela(p).locator("#aw-approved").click();
    await at(p, "aw", "done");
    t = (await inner(p, "#aw")).replace(/\s+/g, " ");
    ok((await inner(p, "#aw h2")) === "Claude is connected" && t.includes("The Dela AI MCP connector is now in your Claude.") && t.includes("Try it: in Claude, choose Lawfecta Dela AI and ask: \"What can you see in my Dela AI workspace?\"") && t.includes("You can disconnect any time in Settings, AI options."), "after the approval: \"Claude is connected\", a first thing to try, and how to disconnect");
    ok((await focused(p)) === "h2" && (await inner(p, "#aw-done")) === "Done", "the result has the focus and one button, \"Done\"");
    await axe(p, "app setup, the result", "#aw");
    await p.screenshot({ path: path.join(SHOTS, "ai-setup-app-done.png"), fullPage: true });
    await dela(p).locator("#aw-done").click();
    await waitFor(p, "Setup closed: done");
    ok(true, "\"Done\" closes the setup");

    // An app connected before the setup opened does not count as the new approval
    await mountApp(p);
    await dela(p).locator("#aw-claude").click();
    await at(p, "aw", 2);
    await dela(p).locator("#aw-next").click();
    await at(p, "aw", 3);
    await dela(p).locator("#aw-approved").click();
    await waitFor(p, "Lawfecta has not received the approval yet. Finish the steps in Claude");
    ok(await dela(p).locator("#aw[data-step='3']").count() === 1, "an app that was already connected is not taken for a new approval");
    // Leaving stops the quiet check that runs when the member comes back to this browser tab
    await dela(p).locator("#aw-back").click();
    await waitFor(p, "Setup closed: leave");
    calls = 0;
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await p.waitForTimeout(400);
    ok(calls === 0, "after leaving the setup, coming back to the browser tab checks nothing");
    await s.ctx.close();

    // Freelancer: its own sentence, and the quiet check when the member comes back to the tab
    s = await open(browser, APP_FL);
    p = s.page;
    calls = 0;
    p.on("request", (r) => { if (r.url().endsWith("/api/connections")) calls++; });
    await mountApp(p);
    t = await inner(p, "#aw");
    ok(t.includes("It lets the app read your gigs, jobs and messages and save proposal and reply drafts for you, when you ask it to. It cannot pay, hire, sign, send messages, delete anything or see your passwords or AI keys.") && !t.includes("documents"), "app setup, screen 1 (freelancer): the freelancer's own sentence");
    await dela(p).locator("#aw-chatgpt").click();
    await at(p, "aw", 2);
    calls = 0;
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await p.waitForTimeout(300);
    ok(calls === 0, "coming back to the tab on screen 2 checks nothing");
    await dela(p).locator("#aw-next").click();
    await at(p, "aw", 3);
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await p.waitForTimeout(500);
    ok(calls === 1 && await dela(p).locator("#aw[data-step='3']").count() === 1 && !(await dela(p).locator("#aw-msg").isVisible()), "coming back to the tab on screen 3 checks quietly: no approval, no message");
    await approve(s.ctx, APP_FL, "ChatGPT");
    await p.bringToFront();
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await at(p, "aw", "done");
    ok((await inner(p, "#aw h2")) === "ChatGPT is connected" && (await inner(p, "#aw")).includes("The Dela AI MCP connector is now in your ChatGPT."), "coming back after approving shows \"ChatGPT is connected\" without pressing anything");
    calls = 0;
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await p.waitForTimeout(300);
    ok(calls === 0, "on the result, coming back to the tab checks nothing more");
    await s.ctx.close();

    // The connector switched off
    await sql(`update feature_switches set state = 'off' where key = 'mcp_connector'; select 1`);
    s = await open(browser, FL);
    p = s.page;
    await mountApp(p);
    t = await inner(p, "#aw");
    ok(t.includes("This opens soon.") && await dela(p).locator("#aw button").count() === 1 && (await inner(p, "#aw button")).includes("Back to AI options") && await dela(p).locator("#aw-chatgpt").count() === 0, "with the connector switched off: \"This opens soon.\" and only the way back");
    await axe(p, "app setup while it is switched off", "#aw");
    await dela(p).locator("#aw-back").click();
    await waitFor(p, "Setup closed: leave");
    await sql(`update feature_switches set state = 'everyone' where key = 'mcp_connector'; select 1`);
    await s.ctx.close();

    // A phone
    s = await open(browser, APP_FL, "", { viewport: { width: 390, height: 800 } });
    p = s.page;
    await mountApp(p);
    tops = await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; return [r.querySelector("#aw-chatgpt").getBoundingClientRect().top, r.querySelector("#aw-claude").getBoundingClientRect().top, document.documentElement.scrollWidth]; });
    ok(tops[1] > tops[0] + 20 && tops[2] <= 390, "on a phone the two apps stack and the screen fits (" + tops[2] + "px)");
    await dela(p).locator("#aw-claude").click();
    await at(p, "aw", 2);
    await dela(p).locator("#aw-next").click();
    await at(p, "aw", 3);
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, "on a phone screens 2 and 3 of the app setup fit");
    await s.ctx.close();

    // ================= Through the AI options page (switch settings_tabs) =================
    await sql(`update feature_switches set state = 'everyone' where key in ('new_layout', 'settings_tabs'); select 1`);
    s = await open(browser, PAGE, "tab=aioptions&open=key");
    p = s.page;
    await dela(p).locator("#kw[data-step='1']").waitFor({ timeout: 15000 });
    ok((await inner(p, "#kw h1")) === "Which company is your API key with?", "the address ?tab=aioptions&open=key opens the key setup on screen 1");
    await dela(p).locator("#kw-openai").click();
    await at(p, "kw", 2);
    await dela(p).locator("#kw-have").click();
    await at(p, "kw", 3);
    await dela(p).locator("#kw-key").fill(KEY_GOOD);
    await dela(p).locator("#kw-test").click();
    await at(p, "kw", "done");
    await noKeyShown(p, "on the AI options page after a good key");
    await dela(p).locator("#kw-done").click();
    await dela(p).locator("#kw").waitFor({ state: "detached", timeout: 10000 });
    t = await waitFor(p, "AI options");
    ok(await dela(p).locator("#kw").count() === 0 && !p.url().includes("open=key"), "on the AI options page, \"Done\" closes the setup and the page is back");
    await s.ctx.close();
    s = await open(browser, PAGE, "tab=aioptions&open=app");
    p = s.page;
    await dela(p).locator("#aw[data-step='1']").waitFor({ timeout: 15000 });
    ok((await inner(p, "#aw h1")) === "Which app do you use?", "the address ?tab=aioptions&open=app opens the app setup on screen 1");
    await dela(p).locator("#aw-back").click();
    await dela(p).locator("#aw").waitFor({ state: "detached", timeout: 10000 });
    ok(!p.url().includes("open=app"), "on the AI options page, \"Back to AI options\" closes the app setup");
    await s.ctx.close();

    // The test door is not there without its word in the address
    s = await open(browser, FL);
    await s.page.goto(`${BASE}/page/DELA-App?uid=${FL}&plan=`);
    await text(s.page);
    ok(await s.page.evaluate(() => typeof window.__aiowTest === "undefined"), "without aiow_test=1 in the address the test door does not exist");
    await s.ctx.close();

    ok(said.every((line) => KEYS.every((k) => !line.includes(k))), "no key was written to the browser console (" + said.length + " lines read)");
    console.log("\nAll " + passed + " AI setup checks passed.");
  } finally {
    // Leave the switches and the setting as they were, for the suites that run after this one
    // Each one on its own, so one that fails does not stop the others or leave the browser open
    for (const b of before) { try { await sql(`update feature_switches set state = '${b.state}' where key = '${b.key}'; select 1`); } catch (e) { console.error("could not put back the switch " + b.key + ": " + (e.message || e)); } }
    try { await sql(`update settings set value = '${providersBefore}'::jsonb where key = 'ai.byok_providers'; select 1`); } catch (e) { console.error("could not put back ai.byok_providers: " + (e.message || e)); }
    try { await sql(`delete from org_members where person_id = ${person(PAGE)} and member_role = 'member'; select 1`); } catch (e) { console.error("could not take the test member out of the firm: " + (e.message || e)); }
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
