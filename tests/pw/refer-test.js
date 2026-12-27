// Step 103: Refer and earn (docs/briefs/step-7b-partnero-referrals.md) through the real widgets, api and database.
// The switch off (website card hidden, no menu item), the website card for a member, links per side, the public
// invite page, a new member saving an invite with a side, the reward after the paid-plan wait, the Refer and earn
// page and the Home card inside DELA, a logged-in member opening an invite, phone width, and the admin Referrals page.
//   node tests/pw/refer-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(__dirname, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function newCtx(browser, opts) {
  const ctx = await browser.newContext(opts || { viewport: { width: 1280, height: 900 } });
  await ctx.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); const f = u.pathname.split("@")[1].split("/").slice(1).join("/"); route.fulfill({ path: path.join(ROOT, f), contentType: f.endsWith(".png") ? "image/png" : "application/javascript" }); });
  await ctx.route("https://fonts.googleapis.com/**", (r) => r.abort());
  return ctx;
}
async function open(ctx, widget, uid, plan, extra) {
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept(d.type() === "prompt" ? "Checked in test" : undefined));
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=${plan}${extra || ""}`);
  return page;
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(250);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2500));
}
const dela = (page) => page.locator(".dela-host");
const person = (bd) => `(select id from people where bd_member_id = ${bd})`;
const OLD = 6481, NEW = 6482, OWNER = 6483; // numbers no other suite uses

(async () => {
  const browser = await chromium.launch();
  let before = null, ctx, p, t;
  try {
    before = (await sql("select (select jsonb_object_agg(key, state) from feature_switches where key in ('referrals', 'new_layout')) sw, (select value from settings where key = 'access.mode') mode, (select jsonb_agg(jsonb_build_array(code, bd_plan_id)) from plans) plans"))[0];
    await sql(`update feature_switches set state = 'everyone' where key = 'new_layout';
      update feature_switches set state = 'off' where key = 'referrals';
      update settings set value = '"everyone"' where key = 'access.mode';
      update plans set bd_plan_id = null;
      update plans set bd_plan_id = x.bd from (values ('att_free',5),('att_plus',13),('att_pro',12),('att_business',14),('fl_free',3),('fl_plus',7),('fl_pro',8),('fl_business',9)) x(code, bd) where plans.code = x.code;
      delete from referrals where referred_person_id in (select id from people where bd_member_id in (${OLD}, ${NEW}));
      select 1`);
    // An older member and a staff owner; the new member joins during the test
    await sql(`insert into people (bd_member_id, display_name, email, registered_at) values (${OLD}, 'Member ${OLD}', 'm${OLD}@test.invalid', now() - interval '300 days'), (${OWNER}, 'Member ${OWNER}', 'm${OWNER}@test.invalid', now() - interval '300 days')
        on conflict (bd_member_id) do update set registered_at = excluded.registered_at;
      insert into staff_roles (person_id, role) select ${person(OWNER)}, 'owner' where not exists (select 1 from staff_roles where person_id = ${person(OWNER)} and role = 'owner' and revoked_at is null);
      select 1`);

    // ---------- Switch off ----------
    ctx = await newCtx(browser);
    p = await open(ctx, "DELA-Refer-Card", OLD, "3");
    await p.waitForTimeout(1500);
    ok(await p.evaluate(() => document.getElementById("dela-refer-card").style.display === "none"), "switch off: the website card stays hidden");
    p = await open(ctx, "DELA-App", OLD, "3");
    t = await text(p);
    ok(!t.includes("Refer and earn"), "switch off: no Refer and earn in Dela AI");
    await ctx.close();
    await sql("update feature_switches set state = 'everyone' where key = 'referrals'; select 1");

    // ---------- The older member gets links on the website card ----------
    ctx = await newCtx(browser);
    p = await open(ctx, "DELA-Refer-Card", OLD, "3");
    t = await text(p);
    ok(t.includes("Give $25, get $25") && t.includes("Get my link"), "the website card offers give and get amounts from settings");
    ok(!t.includes("Were you invited"), "an existing member is not asked who invited them");
    await dela(p).getByRole("button", { name: "Get my link" }).click();
    await waitFor(p, "Pick the side");
    ok(true, "the member must pick a side first");
    await dela(p).getByRole("button", { name: "Freelancer" }).click();
    await dela(p).getByRole("button", { name: "Get my link" }).click();
    await dela(p).locator("input[aria-label='Freelancer invite link']").waitFor();
    const link = await dela(p).locator("input[aria-label='Freelancer invite link']").inputValue();
    ok(link.includes("/invite?ref=FL-"), "the card shows the freelancer invite link");
    ok((await dela(p).getByRole("link", { name: "See details" }).getAttribute("href")) === "/dela?tab=refer", "See details opens the Refer and earn page in Dela AI");
    await p.screenshot({ path: path.join(SHOTS, "refer-card.png") });
    const code = link.split("ref=")[1];

    // ---------- The Refer and earn page inside DELA (menu item) ----------
    p = await open(ctx, "DELA-App", OLD, "3");
    await text(p);
    await dela(p).getByRole("button", { name: "Refer and earn" }).first().click();
    t = await waitFor(p, "The rules");
    ok(t.includes("Your invite links") && t.includes("never for referring a client"), "the menu item opens the page with links and the rules, including the legal referral line");
    await dela(p).getByRole("button", { name: "Add a link for my other side" }).click();
    await dela(p).getByRole("button", { name: "Attorney", exact: true }).click();
    await dela(p).getByRole("button", { name: "Get my link" }).click();
    await dela(p).locator("input[aria-label='Attorney invite link']").waitFor();
    ok(true, "a second link for the attorney side");
    await p.screenshot({ path: path.join(SHOTS, "refer-page.png"), fullPage: true });
    await ctx.close();

    // ---------- A visitor opens the invite, joins as a new member and saves the invite ----------
    ctx = await newCtx(browser);
    p = await open(ctx, "DELA-Invite", 0, "", "&ref=" + code);
    t = await text(p);
    ok(t.includes("Member invited you to Lawfecta") && t.includes("Join Lawfecta"), "the invite page shows the inviter's first name and a Join button");
    ok((await dela(p).getByRole("link", { name: "Join Lawfecta" }).getAttribute("href")) === "/join", "Join goes to the website's plan page");
    await p.screenshot({ path: path.join(SHOTS, "refer-invite.png") });
    ok((await ctx.cookies()).some((c) => c.name === "dela_ref" && c.value === code), "the browser remembers the invite code");
    p = await open(ctx, "DELA-Invite", 0, "", "&ref=FL-NOPE00");
    ok((await text(p)).includes("not active"), "a made-up code still lets the visitor join, without promises");
    await ctx.addCookies([{ name: "dela_ref", value: code, url: BASE }]);
    await sql(`insert into people (bd_member_id, display_name, email, registered_at) values (${NEW}, 'Member ${NEW}', 'm${NEW}@test.invalid', now() - interval '1 day') on conflict (bd_member_id) do update set registered_at = excluded.registered_at; select 1`);

    p = await open(ctx, "DELA-App", NEW, "5");
    t = await waitFor(p, "Member invited you");
    ok(true, "the new member's Home card in Dela AI asks to save the invite, with the inviter's name");
    const gaps = await p.evaluate(() => {
      const r = document.querySelector(".dela-host").shadowRoot, el = r.querySelector(".refer-home");
      const prev = el.previousElementSibling, next = el.nextElementSibling, b = el.getBoundingClientRect();
      return { above: prev ? b.top - prev.getBoundingClientRect().bottom : 99, below: next ? next.getBoundingClientRect().top - b.bottom : 99 };
    });
    ok(gaps.above >= 12 && gaps.below >= 12, "the Home card has space above and below like Home's other cards: " + JSON.stringify(gaps));
    await p.screenshot({ path: path.join(SHOTS, "refer-home.png"), fullPage: true });
    await dela(p).getByRole("button", { name: "Save", exact: true }).click();
    await waitFor(p, "Pick the side you will use");
    ok(true, "saving needs a side");
    await dela(p).getByRole("button", { name: "I am an attorney" }).click();
    await dela(p).getByRole("button", { name: "Save", exact: true }).click();
    t = await waitFor(p, "Invited by Member");
    ok(t.includes("waiting for a paid plan"), "saved: the new member sees who invited them and what happens next");
    ok(!(await ctx.cookies()).some((c) => c.name === "dela_ref"), "the remembered code is cleared once saved");

    // ---------- Paid plan, 30 days later still paid ----------
    p = await open(ctx, "DELA-Refer-Card", NEW, "12");
    await text(p);
    await sql(`update referrals set first_paid_seen_at = now() - interval '31 days' where referred_person_id = ${person(NEW)}; select 1`);
    p = await open(ctx, "DELA-Refer-Card", NEW, "12");
    await text(p);
    p = await open(ctx, "DELA-App", NEW, "12", "&tab=refer");
    t = await waitFor(p, "Credit earned");
    ok(/Attorney side\s*\$25/.test(t) && /Freelancer side\s*\$0/.test(t), "welcome credit is on the side the new member picked");
    await ctx.close();

    ctx = await newCtx(browser);
    p = await open(ctx, "DELA-App", OLD, "3", "&tab=refer");
    t = await waitFor(p, "Credit earned");
    ok(/Freelancer side\s*\$25/.test(t) && /Attorney side\s*\$0/.test(t), "the referrer sees the reward on the side of the link they shared");
    await ctx.close();

    ctx = await newCtx(browser, { viewport: { width: 375, height: 800 }, isMobile: true });
    p = await open(ctx, "DELA-Refer-Card", OLD, "3");
    await text(p);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= 380), "the website card fits a phone screen");
    await p.screenshot({ path: path.join(SHOTS, "refer-card-phone.png"), fullPage: true });
    p = await open(ctx, "DELA-Invite", OLD, "", "&ref=" + code);
    ok((await text(p)).includes("already a Lawfecta member"), "a logged-in member opening an invite is pointed to their own links");
    await ctx.close();

    // ---------- Admin Referrals page ----------
    ctx = await newCtx(browser);
    p = await open(ctx, "DELA-Admin", OWNER, "", "&tab=referrals");
    await text(p);
    if (!(await text(p)).includes("Invites")) { await dela(p).getByRole("button", { name: "Referrals" }).first().click(); }
    t = await waitFor(p, "Credit earned");
    ok(t.includes("Invites") && t.includes("Member " + NEW), "the admin page lists invites");
    await dela(p).getByRole("button", { name: "Take back" }).first().click();
    t = await waitFor(p, "Credit taken back");
    ok(true, "the owner takes credit back with a reason");
    const bal = await sql(`select coalesce(sum(amount_cents), 0)::int as c from credit_ledger where person_id in (${person(OLD)}, ${person(NEW)})`);
    ok(bal[0].c === 0, "both balances are back to zero, with the original entries kept");
    await p.screenshot({ path: path.join(SHOTS, "refer-admin.png"), fullPage: true });
    await ctx.close();
    console.log(passed + " refer browser checks passed");
  } finally {
    if (before) {
      const sw = before.sw || {};
      await sql(`update feature_switches set state = '${sw.referrals || "off"}' where key = 'referrals'; update feature_switches set state = '${sw.new_layout || "off"}' where key = 'new_layout';
        update settings set value = '${JSON.stringify(before.mode)}'::jsonb where key = 'access.mode';
        update plans set bd_plan_id = null; select 1`).catch(() => null);
      for (const [code, bd] of before.plans || []) if (bd !== null) await sql(`update plans set bd_plan_id = ${bd} where code = '${code}'; select 1`).catch(() => null);
    }
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
