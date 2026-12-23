// Browser test of Step 140, "Connect LinkedIn" (docs/briefs/step-140-connect-linkedin.md): with the switch off the
// LinkedIn check card is as before; with it on, the freelancer presses "Connect LinkedIn", signs in on LinkedIn's page
// (a stand-in here) and comes back verified; a name that differs goes to the Lawfecta Team, who see the LinkedIn name
// in the admin area; cancelling on LinkedIn changes nothing; the code never stays in the address.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/linkedin-connect-test.js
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

// What the stand-in LinkedIn does next for each member: { code } signs in as that person, { error } is "Cancel" there
const linkedin = {};
const seen = [];
async function open(browser, uid, admin) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("dela_pf_all", "1"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://www.lawfecta.co/**", (r) => r.fulfill({ status: 404, body: "" }));
  // LinkedIn's sign-in page: it sends the member back to the DELA page with a one-use code, or with "error" on Cancel
  await page.route("https://www.linkedin.com/**", (route) => {
    const u = new URL(route.request().url());
    seen.push(u);
    const next = linkedin[uid] || {};
    const back = `${BASE}/page/DELA-App?uid=${uid}&plan=&state=${encodeURIComponent(u.searchParams.get("state") || "")}` + (next.code ? "&code=" + encodeURIComponent(next.code) : "&error=" + (next.error || "user_cancelled_login"));
    route.fulfill({ status: 200, contentType: "text/html", body: `<!doctype html><title>LinkedIn stand-in</title><script>location.replace(${JSON.stringify(back)})</script>` });
  });
  await page.goto(`${BASE}/page/${admin ? "DELA-Admin" : "DELA-App"}?uid=${uid}&plan=` + (admin ? "" : "&tab=profile"));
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
  while (Date.now() < end) { t = await text(page).catch(() => ""); if (t.includes(words)) return t; await page.waitForTimeout(250); }
  throw new Error("FAILED: never saw \"" + words + "\". The page said: " + t.slice(0, 1500));
}
const card = (page) => dela(page).locator("#sec-verify");
const cardText = (page) => card(page).innerText();

(async () => {
  const browser = await chromium.launch();
  try {
    const before = (await sql("select jsonb_object_agg(key, state) sw from feature_switches where key in ('profiles', 'freelancer_verification', 'linkedin_connect')"))[0].sw;
    ok(before.linkedin_connect === "off", "the switch linkedin_connect starts off");
    await sql(`update feature_switches set state = 'everyone' where key in ('profiles', 'freelancer_verification');
      insert into people (bd_member_id, display_name, email) values (2611, 'Cora Connect', 'cora112@login.invalid'), (2612, 'Dana Differs', 'dana112@login.invalid'), (2613, 'Owen Owner112', 'owen112@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = 2611), 'freelancer', 'fl_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = 2612), 'freelancer', 'fl_plus', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = 2613), 'attorney', 'att_free', 'staff_grant');
      insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = 2613 on conflict do nothing;
      insert into access_list (bd_member_id, channel) values (2611, 'access'), (2612, 'access'), (2613, 'access') on conflict do nothing;
      select dela_profile_save((select id from people where bd_member_id = 2611), '{"side":"freelancer","body":{"first_name":"Cora","last_name":"Connect","headline":"Intake help"},"missing":[],"version":0}'::jsonb);
      select dela_profile_save((select id from people where bd_member_id = 2612), '{"side":"freelancer","body":{"first_name":"Dana","last_name":"Differs","headline":"Billing help"},"missing":[],"version":0}'::jsonb); select 1`);

    // ---------- 1. Switch off: the card is as before ----------
    let s = await open(browser, 2611), p = s.page;
    await waitFor(p, "LinkedIn check");
    let c = await cardText(p);
    ok(c.includes("The Lawfecta Team checks that the name on your LinkedIn profile") && await card(p).locator("#li-connect").count() === 0, "with the switch off there is no \"Connect LinkedIn\" button");
    ok(await card(p).getByRole("button", { name: "Ask for the check", exact: true }).count() === 1, "and \"Ask for the check\" is there as before");
    await s.ctx.close();

    // ---------- 2. Switch on: Connect LinkedIn, a matching name passes at once ----------
    await sql("update feature_switches set state = 'everyone' where key = 'linkedin_connect'; select 1");
    s = await open(browser, 2611); p = s.page;
    await waitFor(p, "Sign in to LinkedIn to pass this check right away");
    c = await cardText(p);
    ok(c.includes("Dela AI never sees your LinkedIn password") && c.includes("We never ask for ID documents or a passport"), "the card says what Dela AI gets from LinkedIn and what it never asks for");
    ok(await card(p).getByRole("button", { name: "Connect LinkedIn", exact: true }).count() === 1 && await card(p).getByRole("button", { name: "Ask for the check", exact: true }).count() === 1, "both buttons are in the card: \"Connect LinkedIn\" and \"Ask for the check\"");
    ok(c.includes("Not able to sign in to LinkedIn here? \"Ask for the check\" sends your address to the Lawfecta Team"), "the by-hand way is explained under the buttons");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-connect-card.png"), fullPage: true });
    // An address that is not a LinkedIn profile stays on the page
    await card(p).getByLabel("LinkedIn profile address", { exact: true }).fill("example.com/cora");
    await card(p).getByRole("button", { name: "Connect LinkedIn", exact: true }).click();
    await waitFor(p, "Paste your LinkedIn profile address");
    ok(seen.length === 0, "a wrong address does not go to LinkedIn");
    // The sign-in
    linkedin[2611] = { code: "Cora.Connect.acct-2611" };
    await card(p).getByLabel("LinkedIn profile address", { exact: true }).fill("linkedin.com/in/cora-connect");
    await card(p).getByRole("button", { name: "Connect LinkedIn", exact: true }).click();
    await waitFor(p, "Your LinkedIn check has passed. You signed in to LinkedIn and the name matches your Dela AI profile.", 20000);
    const went = seen[seen.length - 1];
    ok(went.pathname === "/oauth/v2/authorization" && went.searchParams.get("scope") === "openid profile" && went.searchParams.get("redirect_uri") === BASE + "/dela", "the member was sent to LinkedIn's sign-in, which is asked only for the name");
    c = await cardText(p);
    ok(/verified/i.test(c) && c.includes("https://linkedin.com/in/cora-connect"), "the card shows the address as Verified: " + c);
    ok(!p.url().includes("code=") && !p.url().includes("state=") && p.url().endsWith("?tab=profile"), "the one-use code is taken out of the address: " + p.url());
    let row = (await sql("select c.status, c.method, c.name_matches, c.decided_by, c.li_name from linkedin_checks c join people pe on pe.id = c.person_id where pe.bd_member_id = 2611 and c.status <> 'withdrawn'"))[0];
    ok(row.status === "verified" && row.method === "connect" && row.name_matches === true && row.decided_by === null && row.li_name === "Cora Connect", "the check passed by the sign-in, decided by Dela AI and by no staff person");
    ok((await sql("select count(*)::int n from notifications n join people pe on pe.id = n.person_id where pe.bd_member_id = 2611 and n.title = 'Your LinkedIn profile is checked' and n.channel = 'in_app'"))[0].n === 1, "the member got the notice");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-connect-passed.png"), fullPage: true });
    // The same address again does not leave the page
    const n0 = seen.length;
    await card(p).getByRole("button", { name: "Connect LinkedIn", exact: true }).click();
    await waitFor(p, "This LinkedIn address is already checked and verified. Nothing more is needed.");
    ok(seen.length === n0, "a verified address does not go to LinkedIn again");
    await s.ctx.close();

    // ---------- 3. Cancel on LinkedIn, then a name that differs goes to the Team ----------
    s = await open(browser, 2612); p = s.page;
    await waitFor(p, "Sign in to LinkedIn to pass this check right away");
    linkedin[2612] = { error: "user_cancelled_login" };
    await card(p).getByLabel("LinkedIn profile address", { exact: true }).fill("https://www.linkedin.com/in/dana-differs");
    await card(p).getByRole("button", { name: "Connect LinkedIn", exact: true }).click();
    await waitFor(p, "The LinkedIn sign-in was cancelled. Nothing changed. Press \"Connect LinkedIn\" to try again.", 20000);
    ok((await sql("select count(*)::int n from linkedin_checks c join people pe on pe.id = c.person_id where pe.bd_member_id = 2612"))[0].n === 0, "cancelling made no check");
    linkedin[2612] = { code: "Someone.Else.acct-2612" };
    await card(p).getByLabel("LinkedIn profile address", { exact: true }).fill("https://www.linkedin.com/in/dana-differs");
    await card(p).getByRole("button", { name: "Connect LinkedIn", exact: true }).click();
    await waitFor(p, "the name on LinkedIn is not the same as the name on your Dela AI profile, so the Lawfecta Team will check it by hand", 20000);
    c = await cardText(p);
    ok(c.includes("Waiting for the Lawfecta Team"), "the card shows the check is with the Lawfecta Team");
    // An old link opened again: a plain message, nothing changes
    await p.goto(`${BASE}/page/DELA-App?uid=2612&plan=&state=${"z".repeat(43)}&code=Dana.Differs.acct-x`);
    await waitFor(p, "That LinkedIn sign-in ran out or was used already. Press \"Connect LinkedIn\" to start again.", 20000);
    ok((await sql("select count(*)::int n from linkedin_checks c join people pe on pe.id = c.person_id where pe.bd_member_id = 2612"))[0].n === 1, "an old or made-up link made no check");
    await s.ctx.close();

    // ---------- 4. The Team sees the LinkedIn name, and decides by hand ----------
    s = await open(browser, 2613, true); p = s.page;
    await dela(p).getByRole("tab", { name: "Verification" }).click();
    let t = await waitFor(p, "Freelancer LinkedIn checks (");
    ok(t.includes("The member signed in to LinkedIn. Name on that LinkedIn account: Someone Else. It is not the same as the name on the Dela AI profile, so Dela AI left this one for you."), "the Team's list says the member signed in and shows the LinkedIn name");
    ok(!t.includes("Cora Connect"), "the check that passed by itself is not in the Team's list");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-connect-admin.png"), fullPage: true });
    await s.ctx.close();

    // ---------- 4b. Verified already: a sign-in that does not pass changes nothing (AI review issue 123) ----------
    s = await open(browser, 2611); p = s.page;
    await waitFor(p, "Sign in to LinkedIn to pass this check right away");
    c = await cardText(p);
    ok(c.includes("LinkedIn shares your name and profile photo with Dela AI. Dela AI keeps only your name."), "the card says what LinkedIn shares and what Dela AI keeps");
    linkedin[2611] = { code: "Cora.Newname.acct-2611" };
    await card(p).getByLabel("LinkedIn profile address", { exact: true }).fill("linkedin.com/in/cora-newname");
    await card(p).getByRole("button", { name: "Connect LinkedIn", exact: true }).click();
    await waitFor(p, "Your LinkedIn check is still verified and nothing changed.", 20000);
    row = (await sql("select c.status, c.url from linkedin_checks c join people pe on pe.id = c.person_id where pe.bd_member_id = 2611 and c.status <> 'withdrawn'"))[0];
    ok(row.status === "verified" && row.url === "https://linkedin.com/in/cora-connect", "a verified member keeps the verified check when the new sign-in does not pass");
    await s.ctx.close();

    // ---------- 5. With the "Profile sections" menu (step 130c): the way back from LinkedIn opens "LinkedIn check" ----------
    await sql(`insert into feature_switches (key, label, gate) values ('profile_menu', 'Freelancer Profile: one Profile sections menu (step 130c)', 'test') on conflict (key) do nothing;
      update feature_switches set state = 'everyone' where key in ('profile_menu', 'profile_header', 'profile_tabs');
      insert into people (bd_member_id, display_name, email) values (2614, 'Elle Menu', 'elle140@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = 2614), 'freelancer', 'fl_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (2614, 'access') on conflict do nothing;
      select dela_profile_save((select id from people where bd_member_id = 2614), '{"side":"freelancer","body":{"first_name":"Elle","last_name":"Menu","headline":"Intake help"},"missing":[],"version":0}'::jsonb); select 1`);
    s = await open(browser, 2614); p = s.page;
    linkedin[2614] = { code: "Elle.Menu.acct-2614" };
    await p.goto(`${BASE}/page/DELA-App?uid=2614&plan=&tab=profile`);
    await text(p);
    await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const b = r.querySelector("#pfb-go"); if (b) b.click(); });
    await waitFor(p, "Sign in to LinkedIn to pass this check right away");
    await card(p).getByLabel("LinkedIn profile address", { exact: true }).fill("linkedin.com/in/elle-menu");
    await card(p).getByRole("button", { name: "Connect LinkedIn", exact: true }).click();
    await waitFor(p, "Your LinkedIn check has passed. You signed in to LinkedIn and the name matches your Dela AI profile.", 20000);
    ok(await card(p).isVisible() && /verified/i.test(await cardText(p)), "with the Profile sections menu, the member comes back to the \"LinkedIn check\" part and sees it passed");
    await p.screenshot({ path: path.join(SHOTS, "linkedin-connect-menu.png"), fullPage: true });
    await s.ctx.close();

    // Fix (Stacey's check of step 140, 2026-12-18): with the menu, cancelling on LinkedIn came back to the card with no
    // message. The page drew the card again while the answer was on its way, and the answer went to the old card.
    await sql(`insert into people (bd_member_id, display_name, email) values (2616, 'Gia Cancel', 'gia140@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = 2616), 'freelancer', 'fl_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (2616, 'access') on conflict do nothing;
      select dela_profile_save((select id from people where bd_member_id = 2616), '{"side":"freelancer","body":{"first_name":"Gia","last_name":"Cancel","headline":"Intake help"},"missing":[],"version":0}'::jsonb); select 1`);
    s = await open(browser, 2616); p = s.page;
    linkedin[2616] = { error: "user_cancelled_login" };
    // LinkedIn's answer is slow here, so the page has drawn the card again before it arrives, as on the site.
    // Saving the availability is one of the things that draws the Profile page again.
    await p.route("**/linkedin/connect/finish", async (r) => { await new Promise((x) => setTimeout(x, 3000)); await r.continue(); });
    await p.goto(`${BASE}/page/DELA-App?uid=2616&plan=&tab=profile`);
    await text(p);
    await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const b = r.querySelector("#pfb-go"); if (b) b.click(); });
    await waitFor(p, "Sign in to LinkedIn to pass this check right away");
    await card(p).getByLabel("LinkedIn profile address", { exact: true }).fill("linkedin.com/in/gia-cancel");
    await card(p).getByRole("button", { name: "Connect LinkedIn", exact: true }).click();
    await waitFor(p, "Checking with LinkedIn...", 20000);
    await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; [].filter.call(r.querySelectorAll("button"), (x) => x.textContent.trim() === "Some hours only")[0].click(); });
    await waitFor(p, "The LinkedIn sign-in was cancelled. Nothing changed. Press \"Connect LinkedIn\" to try again.", 20000);
    ok((await cardText(p)).includes("The LinkedIn sign-in was cancelled."), "with the Profile sections menu, cancelling on LinkedIn shows its message in the card");
    // The message stays when the page draws the card again
    await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; r.querySelector("#li-msg").setAttribute("data-old", "1"); [].filter.call(r.querySelectorAll("button"), (x) => x.textContent.trim() === "Available for new work")[0].click(); });
    await p.waitForFunction(() => { const m = document.querySelector(".dela-host").shadowRoot.querySelector("#li-msg"); return m && !m.getAttribute("data-old"); }, null, { timeout: 15000 });
    ok((await cardText(p)).includes("The LinkedIn sign-in was cancelled."), "the message is still there after the page draws the card again");
    await s.ctx.close();

    // ---------- 6. The address typed is not the member's own: the name matches, the Team looks ----------
    await sql(`insert into people (bd_member_id, display_name, email) values (2615, 'Faye Honest', 'faye140@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = 2615), 'freelancer', 'fl_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (2615, 'access') on conflict do nothing;
      select dela_profile_save((select id from people where bd_member_id = 2615), '{"side":"freelancer","body":{"first_name":"Faye","last_name":"Honest","headline":"Intake help"},"missing":[],"version":0}'::jsonb); select 1`);
    s = await open(browser, 2615); p = s.page;
    linkedin[2615] = { code: "Faye.Honest.acct-2615" };
    await p.goto(`${BASE}/page/DELA-App?uid=2615&plan=&tab=profile`);
    await text(p);
    await p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const b = r.querySelector("#pfb-go"); if (b) b.click(); });
    await waitFor(p, "Sign in to LinkedIn to pass this check right away");
    await card(p).getByLabel("LinkedIn profile address", { exact: true }).fill("linkedin.com/in/a-well-known-paralegal");
    await card(p).getByRole("button", { name: "Connect LinkedIn", exact: true }).click();
    await waitFor(p, "the LinkedIn address you typed does not show that name, so the Lawfecta Team will check it by hand", 20000);
    ok((await sql("select c.status from linkedin_checks c join people pe on pe.id = c.person_id where pe.bd_member_id = 2615 and c.status <> 'withdrawn'"))[0].status === "pending", "someone else's address does not pass by a sign-in to one's own account");
    await s.ctx.close();

    await sql(`update feature_switches set state = 'off' where key in ('linkedin_connect', 'profile_menu', 'profile_header', 'profile_tabs');
      update feature_switches f set state = '${before.profiles}' where key = 'profiles'; update feature_switches set state = '${before.freelancer_verification}' where key = 'freelancer_verification'; select 1`);
    console.log("\n" + passed + " checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
