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
  listing: { kind: "freelancer", name: "Jane Para", company: "", city: "Austin", state: "TX", category: "", description: "Ten years of litigation support.", website: "" },
  profile: { ok: true, person_id: null, name: "Jane Para", headline: "Litigation paralegal", summary: "Ten years of litigation support.", experience: "Paralegal at a firm - 5 years", education: "", practice_areas: ["Litigation"], software: [], skills: ["Discovery drafting"],
    services: [{ title: "Discovery responses", for_whom: "Small firms", price_from_cents: 4500, price_to_cents: 6500, unit: "hour", example: true }], categories: [], timezone: "", hours: "", capacity_hours_week: null, state: "TX", company: "", agencies: [],
    availability: "available", available_now: true, readiness: "", verification: "", reviews: { count: 0, average: null }, samples_allowed: false, samples: [], photo_url: "", images: {},
    promotions: [{ title: "10% off your first project", text: "New clients get 10% off.", code: "WELCOME10", ends: "", example: true }], articles: [{ title: "Five things", text: "A short checklist.", at: "", example: true }], articles_ok: true, example_parts: ["experience", "skills"] } };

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
    if (u.pathname === "/public/profile") {
      const m = u.searchParams.get("m");
      if (m === "1") return j({ ok: true, mode: "claim" });
      if (m === "3") return j({ ok: true, mode: "profile", profile: Object.assign({}, LISTING.profile, { name: "Pat Real", example_parts: [], services: [{ title: "Real service", for_whom: "", price_from_cents: 5000, price_to_cents: null, unit: "hour" }], promotions: [], articles: [] }), hire_url: "/dela?tab=talent&person=abc" });
      return j({ ok: true, mode: "card", card: { kind: "attorney", name: "Ann Atty", company: "Atty Law", city: "Dallas", state: "TX", headline: "" } });
    }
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
  ok(await q("#cl-profile .tp-head") && await q("#tp-tab-services") && await q("#tp-tab-reviews"), "final pass: the listing shows as its Talent profile, with the same header and tabs");
  ok((await text()).includes("Sections marked Example show what you could add") && await q(".tp-example"), "final pass: examples are marked");
  ok(!(await q("#tp-invite-btn")) && !(await q("#tp-bookmark")), "no attorney buttons on the claim page");
  ok((await root().evaluate((h) => h.shadowRoot.querySelector("#cl-listing-line").textContent)) === "Jane Para, Austin, TX", "Fix (check 101 final): the claim card names the listing and its place");
  ok(!(await root().evaluate((h) => h.shadowRoot.querySelector("#cl-claim").classList.contains("blue"))), "Fix (check 101 final): the claim button is the dark red main button, not blue");
  await click("#tp-tab-services"); await page.waitForTimeout(150);
  ok((await text()).includes("Discovery responses") && !(await text()).includes("WELCOME10"), "the Services tab shows services");
  await click("#tp-tab-promotions"); await page.waitForTimeout(150);
  ok((await text()).includes("WELCOME10") && await q(".tp-example") && !(await q("#tp-promotion-write")), "step 112: the example promotion has its own Promotions tab, marked Example");
  await click("#tp-tab-reviews"); await page.waitForTimeout(150);
  ok((await text()).includes("Reviews from attorneys show here after your first completed job"), "no example reviews: the Reviews tab says how reviews come");
  await page.screenshot({ path: path.join(SHOTS, "claim-page-profile.png"), fullPage: true });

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

  // Public profiles (Stacey 2026-12-01): the website's profile pages come here instead of the old profile
  await page.goto("https://site.test/profile?m=3");
  await page.waitForFunction(() => { const h = document.querySelector("#dela-claim .dela-host"); return h && h.shadowRoot.querySelector("#pp-profile .tp-head"); }, null, { timeout: 10000 });
  ok((await text()).includes("Pat Real") && (await text()).includes("Real service") && !(await q(".tp-example")) && await q("#pp-open"), "a member who shows in Talent gets the Talent profile, with no examples, and an Open in DELA button");
  ok(!(await q("#tp-invite-btn")) && !(await q("#cl-claim")), "no attorney buttons and no claim buttons on a public profile");
  await page.goto("https://site.test/profile?m=4");
  await page.waitForFunction(() => { const h = document.querySelector("#dela-claim .dela-host"); return h && h.shadowRoot.querySelector("#pp-card"); }, null, { timeout: 10000 });
  ok((await text()).includes("Ann Atty") && (await text()).includes("Attorney, Atty Law, Dallas, TX"), "anyone else gets a short card");
  await page.goto("https://site.test/profile?m=1");
  await page.waitForURL(/claim\?m=1$/, { timeout: 10000 });
  ok(true, "a claim listing's profile address goes on to its claim page");

  await page.goto("https://site.test/claim?m=2");
  await page.waitForFunction(() => { const h = document.querySelector("#dela-claim .dela-host"); return h && /not valid/.test(h.shadowRoot.textContent); }, null, { timeout: 10000 });
  ok(true, "a link that is not valid says so");
  ok(errors.length === 0 && dialogs.length === 0, "no page errors and no browser pop-ups: " + errors.concat(dialogs).join(" | "));
  await browser.close();
  console.log(passed + " claim page checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
