// Browser test of Refer and earn (Step 7b): the real widgets (through PHP), the real api and database.
// The dashboard card, the Refer and earn page, the public invite page, a new member saving an invite, the reward,
// misuse, phone width, and the admin Referrals tab.
// Needs: tools/dbtest.sh run first, then tests/pw/server.ts running on port 8787.
// node tests/pw/refer-test.js   (screenshots go to SHOTS, default ./shots)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }

async function newCtx(browser, opts) {
  const ctx = await browser.newContext(opts || { viewport: { width: 1200, height: 900 } });
  await ctx.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    const rel = u.pathname.split("@")[1].split("/").slice(1).join("/");
    route.fulfill({ path: path.join(ROOT, rel), contentType: "application/javascript" });
  });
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
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(200);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
const dela = (page) => page.locator(".dela-host");

(async () => {
  const browser = await chromium.launch();
  try {
    await sql(`update feature_switches set state = 'off' where key = 'referrals';
      insert into people (bd_member_id, display_name, registered_at) values (6601, 'Member 6601', now() - interval '300 days'), (6602, 'Member 6602', now() - interval '1 day')
      on conflict (bd_member_id) do update set registered_at = excluded.registered_at`);

    // Program off: the dashboard card hides itself; the page says coming soon
    let ctx = await newCtx(browser);
    let p = await open(ctx, "DELA-Refer-Card", 6601, "3");
    await p.waitForTimeout(1200);
    ok(await p.evaluate(() => document.getElementById("dela-refer-card").style.display === "none"), "program off: the dashboard card stays hidden");
    p = await open(ctx, "DELA-Refer", 6601, "3");
    ok((await text(p)).includes("coming soon"), "program off: the Refer and earn page says coming soon");
    await ctx.close();

    await sql("update feature_switches set state = 'everyone' where key = 'referrals'");

    // Logged out on the page
    ctx = await newCtx(browser);
    p = await open(ctx, "DELA-Refer", 0, "");
    ok((await text(p)).includes("Log in to refer and earn"), "logged out: asked to log in");

    // A long-time member (not on DELA's access list) gets a link from the dashboard card
    p = await open(ctx, "DELA-Refer-Card", 6601, "3");
    let t = await text(p);
    ok(t.includes("Give $25, get $25") && t.includes("Get my link"), "the card offers give and get amounts from settings");
    ok(!t.includes("Were you invited"), "an existing member is not asked who invited them");
    await dela(p).getByRole("button", { name: "Get my link" }).click();
    await p.waitForTimeout(300);
    ok((await text(p)).includes("Pick the side"), "the member must pick a side first");
    await dela(p).getByRole("button", { name: "Freelancer" }).click();
    await dela(p).getByRole("button", { name: "Get my link" }).click();
    await p.waitForTimeout(500);
    const link = await dela(p).locator("input[aria-label='Freelancer invite link']").inputValue();
    ok(link.includes("/invite?ref=FL-"), "the card shows the freelancer invite link");
    await p.screenshot({ path: path.join(SHOTS, "refer-card.png"), fullPage: true });
    const code = link.split("ref=")[1];

    // Refer and earn page: rules and a second side
    p = await open(ctx, "DELA-Refer", 6601, "3");
    t = await text(p);
    ok(t.includes("Your invite links") && t.includes("The rules") && t.includes("never for referring a client"), "the page shows links and the rules, including the legal referral line");
    await dela(p).getByRole("button", { name: "Add a link for my other side" }).click();
    await dela(p).getByRole("button", { name: "Attorney" }).click();
    await dela(p).getByRole("button", { name: "Get my link" }).click();
    await p.waitForTimeout(500);
    ok((await dela(p).locator("input[aria-label='Attorney invite link']").count()) === 1, "a second link for the attorney side");
    await p.screenshot({ path: path.join(SHOTS, "refer-page.png"), fullPage: true });
    await ctx.close();

    // A visitor opens the invite link, then joins and logs in as new member 6602
    ctx = await newCtx(browser);
    p = await open(ctx, "DELA-Invite", 0, "", "&ref=" + code);
    t = await text(p);
    ok(t.includes("Member invited you to Lawfecta") && t.includes("Join Lawfecta"), "the invite page shows the inviter's first name and a Join button");
    await p.screenshot({ path: path.join(SHOTS, "refer-invite.png"), fullPage: true });
    ok((await ctx.cookies()).some((c) => c.name === "dela_ref" && c.value === code), "the browser remembers the invite code");
    p = await open(ctx, "DELA-Invite", 0, "", "&ref=FL-NOPE00");
    ok((await text(p)).includes("not active"), "a made-up code still lets the visitor join, without promises");
    await ctx.addCookies([{ name: "dela_ref", value: code, url: BASE }]);

    p = await open(ctx, "DELA-Refer-Card", 6602, "3");
    t = await text(p);
    ok(t.includes("Member invited you"), "the new member's card asks to save the invite, with the inviter's name");
    await dela(p).getByRole("button", { name: "Save" }).click();
    await p.waitForTimeout(300);
    ok((await text(p)).includes("Pick the side you will use"), "saving needs a side");
    await dela(p).getByRole("button", { name: "I am an attorney" }).click();
    await dela(p).getByRole("button", { name: "Save" }).click();
    await p.waitForTimeout(600);
    t = await text(p);
    ok(t.includes("Invited by Member") && t.includes("waiting for a paid plan"), "saved: the new member sees who invited them and what happens next");
    ok(!(await ctx.cookies()).some((c) => c.name === "dela_ref"), "the remembered code is cleared once saved");

    // Paid plan, 30 days later still paid: rewards
    p = await open(ctx, "DELA-Refer-Card", 6602, "7");
    await text(p);
    await sql("update referrals set first_paid_seen_at = now() - interval '31 days' where code = '" + code + "'");
    p = await open(ctx, "DELA-Refer", 6602, "7");
    t = await text(p);
    ok(t.includes("Credit earned"), "after the hold the new member's invite shows credit earned");
    ok(/Attorney side\s*\$25/.test(t) && /Freelancer side\s*\$0/.test(t), "welcome credit is on the side the new member picked");
    await ctx.close();

    ctx = await newCtx(browser);
    p = await open(ctx, "DELA-Refer", 6601, "3");
    t = await text(p);
    ok(t.includes("Credit earned") && /Freelancer side\s*\$25/.test(t) && /Attorney side\s*\$0/.test(t), "the referrer sees the reward on the side of the link they shared");
    // Phone width
    await ctx.close();
    ctx = await newCtx(browser, { viewport: { width: 375, height: 800 }, isMobile: true });
    p = await open(ctx, "DELA-Refer-Card", 6601, "3");
    await text(p);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= 380), "the card fits a phone screen");
    await p.screenshot({ path: path.join(SHOTS, "refer-card-phone.png"), fullPage: true });
    // A member opening an invite while logged in is pointed to their own links
    p = await open(ctx, "DELA-Invite", 6601, "", "&ref=" + code);
    ok((await text(p)).includes("already a Lawfecta member"), "a logged-in member opening an invite is pointed to their own links");
    await ctx.close();

    // Admin Referrals tab
    await sql("insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = 1 and not exists (select 1 from staff_roles where role = 'owner' and revoked_at is null)");
    const ownerBd = (await sql("select p.bd_member_id from staff_roles s join people p on p.id = s.person_id where s.role = 'owner' and s.revoked_at is null limit 1"))[0].bd_member_id;
    ctx = await newCtx(browser);
    p = await open(ctx, "DELA-Admin", ownerBd, "");
    await text(p);
    await dela(p).getByRole("tab", { name: "Referrals" }).click();
    t = await text(p);
    ok(t.includes("Invites") && t.includes("Credit earned") && t.includes("Member 6602"), "the admin tab lists invites");
    await dela(p).getByRole("button", { name: "Take back" }).first().click();
    await p.waitForTimeout(600);
    t = await text(p);
    ok(t.includes("Credit taken back"), "the owner takes credit back with a reason");
    const bal = await sql("select coalesce(sum(amount_cents),0)::int as c from credit_ledger l join people p on p.id = l.person_id where p.bd_member_id in (6601, 6602)");
    ok(bal[0].c === 0, "both balances are back to zero, with the original entries kept");
    await p.screenshot({ path: path.join(SHOTS, "refer-admin.png"), fullPage: true });
    await ctx.close();
    await sql("update feature_switches set state = 'off' where key = 'referrals'");
    console.log(passed + " refer browser checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
