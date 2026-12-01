// Browser test of the public claim page (docs/briefs/step-101-claim-in-dela.md), with a stand-in api so it needs no
// database. The DELA-Claim widget is served the way the website serves it: its script on ONE line (check 101).
// Covers: the listing with no contact details, a wrong code, the band and listing summary kept on the code step and
// after the claim (check 101), a short password showing the page's own message and not the browser's pop-up (check
// 101), the saved password, and a link that is not valid.   node tests/pw/claim-page-test.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }

const widget = fs.readFileSync(path.join(ROOT, "widgets/DELA-Claim.php"), "utf8");
const html = widget.slice(widget.indexOf("?>") + 2).replace(/https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/api/, "https://api.test")
  .split("\n").map((l) => l.trim()).join("  ");
const LISTING = { ok: true, can_email: true, email_hint: "ja***@example.com", trial_words: "Claiming is free. You start on the Free plan with a 7-day Pro trial.",
  listing: { kind: "freelancer", name: "Jane Para", company: "", city: "Austin", state: "TX", category: "", description: "Ten years of litigation support.", website: "" } };

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
  const errors = [], dialogs = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("dialog", (d) => { dialogs.push(d.message()); d.dismiss(); });
  await page.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    const j = (o) => route.fulfill({ contentType: "application/json", body: JSON.stringify(o) });
    if (u.hostname === "site.test") return route.fulfill({ contentType: "text/html", body: "<!doctype html><html><head><meta charset=\"utf-8\"></head><body>" + html + "</body></html>" });
    if (u.hostname === "cdn.test") return route.fulfill({ contentType: "text/javascript", body: fs.readFileSync(path.join(ROOT, u.pathname.slice(1)), "utf8") });
    if (u.hostname !== "api.test") return route.fulfill({ status: 404, body: "" });
    const body = (() => { try { return route.request().postDataJSON(); } catch { return null; } })();
    if (u.pathname === "/bootstrap") return j({ commit: "test", base: "https://cdn.test" });
    if (u.pathname === "/public/claim") return u.searchParams.get("m") === "1" ? j(LISTING) : j({ ok: false, reason: "link_not_valid" });
    if (u.pathname === "/public/claim/code") return j({ ok: true, sent_to: "ja***@example.com" });
    if (u.pathname === "/public/claim/confirm") return body.code === "123456" ? j({ ok: true, kind: "freelancer", email_hint: "ja***@example.com", set_token: "tok", forgot_url: "/login", trial_started: true, trial_plan: "Pro", trial_days: 7 }) : j({ ok: false, reason: "code_wrong" });
    if (u.pathname === "/public/claim/password") return j({ ok: true, login_url: "/login" });
    return route.fulfill({ status: 404, body: "" });
  });
  const root = () => page.locator("#dela-claim .dela-host");
  const text = () => root().evaluate((h) => h.shadowRoot.querySelector("main").textContent);
  const q = (sel) => root().evaluate((h, s) => !!h.shadowRoot.querySelector(s), sel);
  const click = (sel) => root().evaluate((h, s) => h.shadowRoot.querySelector(s).click(), sel);
  const type = (sel, v) => page.locator("#dela-claim .dela-host " + sel).fill(v);

  await page.goto("https://site.test/claim?m=1");
  await page.waitForFunction(() => { const h = document.querySelector("#dela-claim .dela-host"); return h && h.shadowRoot.querySelector("#cl-claim"); }, null, { timeout: 10000 });
  ok((await text()).includes("Jane Para") && (await text()).includes("7-day Pro trial"), "the widget runs with its script on one line and shows the listing");
  ok(!(await text()).includes("@example.com") || (await text()).includes("ja***@example.com"), "only a hint of the email");

  await click("#cl-claim");
  await page.waitForTimeout(200);
  ok(await q("#cl-code-box"), "the code step");
  ok(await q(".hero h1") && (await text()).includes("Jane Para, Austin, TX"), "Fix (check 101): the band and the listing summary stay on the code step");
  await type("#cl-code-box", "999999"); await click("#cl-confirm"); await page.waitForTimeout(200);
  ok((await text()).includes("That code is not right"), "a wrong code");
  await type("#cl-code-box", "123456"); await click("#cl-confirm"); await page.waitForTimeout(200);
  ok((await text()).includes("Your listing is yours") && (await text()).includes("7-day Pro trial"), "claimed");
  ok(await q(".hero h1") && (await text()).includes("Jane Para, Austin, TX"), "Fix (check 101): the band and the summary stay after the claim");

  await type("#cl-pw", "short1"); await page.locator("#dela-claim .dela-host #cl-pw-save").click(); await page.waitForTimeout(200);
  const valid = await root().evaluate((h) => h.shadowRoot.querySelector("#cl-pw").checkValidity());
  ok(valid && (await text()).includes("Use at least 10 characters, with a letter and a number."), "Fix (check 101): a short password shows the page's own message, not the browser's pop-up");
  await type("#cl-pw", "good-password-42"); await page.locator("#dela-claim .dela-host #cl-pw-save").click(); await page.waitForTimeout(200);
  ok((await text()).includes("Your password is saved"), "the password is saved");
  await page.screenshot({ path: path.join(SHOTS, "claim-page-saved.png") });

  await page.goto("https://site.test/claim?m=2");
  await page.waitForFunction(() => { const h = document.querySelector("#dela-claim .dela-host"); return h && /not valid/.test(h.shadowRoot.textContent); }, null, { timeout: 10000 });
  ok(true, "a link that is not valid says so");
  ok(errors.length === 0 && dialogs.length === 0, "no page errors and no browser pop-ups: " + errors.concat(dialogs).join(" | "));
  await browser.close();
  console.log(passed + " claim page checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
