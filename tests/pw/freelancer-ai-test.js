// Browser test, step 108 (docs/briefs/step-108-freelancer-ai-in-place.md): a freelancer has no Ask DELA page; an old link
// to it opens the Help Center, which has "Ask DELA how something works" (free answers from the guides). On a gig,
// "Draft my proposal with DELA" fills only the empty boxes and never the price or the days. On the Profile, "Your
// articles" has "Draft an article with DELA". Attorneys keep Ask DELA, and the switch brings the page back for freelancers.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/freelancer-ai-test.js
const { chromium } = require("playwright");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }

async function open(browser, uid, plan, query) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://www.lawfecta.co/**", (r) => r.fulfill({ status: 404, body: "" }));
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=${plan}` + (query ? "&" + query : ""));
  await text(page);
  return { ctx, page };
}
async function text(page) {
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
}
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 10000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(250); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(-1500));
}
const dela = (page) => page.locator(".dela-host");
const val = (page, sel) => page.evaluate((s) => { const e = document.querySelector(".dela-host").shadowRoot.querySelector(s); return e ? e.value : null; }, sel);
const has = (page, sel) => page.evaluate((s) => !!document.querySelector(".dela-host").shadowRoot.querySelector(s), sel);
const menu = (page) => page.evaluate(() => [].map.call(document.querySelector(".dela-host").shadowRoot.querySelectorAll("nav button, nav a"), (b) => b.textContent.trim()));
const byLabel = (page, label) => page.evaluate((l) => { const e = document.querySelector(".dela-host").shadowRoot.querySelector('[aria-label="' + l + '"]'); return e ? e.value : null; }, label);

(async () => {
  const browser = await chromium.launch();
  const KEYS = "'new_layout', 'help_center', 'ai_generation', 'profiles', 'community', 'flex_gigs', 'onboarding_widget', 'fl_writing_help', 'fl_ask_page', 'guided_onboarding', 'client_details_allowed'";
  const keep = await sql(`select key, state from feature_switches where key in (${KEYS})`);
  try {
    await sql(`update feature_switches set state = 'everyone' where key in ('new_layout', 'help_center', 'ai_generation', 'profiles', 'community', 'flex_gigs', 'onboarding_widget', 'fl_writing_help', 'client_details_allowed');
      update feature_switches set state = 'off' where key in ('fl_ask_page', 'guided_onboarding');
      insert into people (bd_member_id, display_name, email) values (2711, 'Fran Lance', 'fran@login.invalid'), (2712, 'Fay Free', 'fay2@login.invalid'), (2713, 'Abe Attorney', 'abe2@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = 2711), 'freelancer', 'fl_plus', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = 2712), 'freelancer', 'fl_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = 2713), 'attorney', 'att_pro', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (2711, 'access'), (2712, 'access'), (2713, 'access') on conflict do nothing; select 1`);
    const tag = "fa-" + Date.now();
    const gig = (await sql(`with a as (select id, dela_side_org(id, 'attorney') org from people where bd_member_id = 2713),
      pb as (insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) select org, 'Intake', 'approved', 1, 1, 100, '${tag}', id from a returning id),
      pv as (insert into playbook_versions (playbook_id, version, body, created_by) select pb.id, 1, '{"title":"Intake","steps":[{"text":"Call the new client"}]}', a.id from pb, a),
      g as (insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, kind)
        select a.org, a.id, pb.id, 1, 'Intake calls', '{"task":"Call new clients","outcome":"Every client called","steps":["Call","Log"]}', 30000, 60000, 'open', now(), now() + interval '14 days', '${tag}', 'one_off' from a, pb returning id, created_by),
      i as (insert into gig_invitations (gig_id, freelancer_id, invited_by) select g.id, (select id from people where bd_member_id = 2711), g.created_by from g)
      select id from g`))[0].id;

    // ---------- A freelancer: no Ask DELA page ----------
    let s = await open(browser, 2711, "", "tab=home");
    let p = s.page;
    let t = await waitFor(p, "Home");
    let m = await menu(p);
    ok(m.length > 3 && !m.some((x) => /Ask Dela AI/.test(x)), "the freelancer menu has no Ask Dela AI: " + m.join(" | "));
    ok(m.some((x) => /Work/.test(x)) && m.some((x) => /Earnings/.test(x)) && m.some((x) => /Help/.test(x)), "Work, Earnings and Help are there");
    ok(!t.includes("Open Ask Dela AI"), "Home has no link to the page");
    await s.ctx.close();

    s = await open(browser, 2711, "", "tab=ask");
    p = s.page;
    t = await waitFor(p, "Help Center");
    ok(t.includes("Ask Dela AI is now built into the places where you work"), "an old link to the page opens the Help Center and says where the help is");
    t = await waitFor(p, "Ask Dela AI how something works");
    ok(t.includes("free answers remaining today") && t.includes("do not use your Dela AI actions"), "the question box says the answers are free");
    const leftBefore = parseInt(await p.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector("#hc-ask-left").textContent), 10);
    await dela(p).locator("#hc-ask-q").fill("How do I send a proposal?");
    // Enter pressed twice in a row is one question and one free answer
    await dela(p).locator("#hc-ask-q").press("Enter");
    await dela(p).locator("#hc-ask-q").press("Enter");
    t = await waitFor(p, "Start with the first one");
    await p.waitForTimeout(600);
    const leftAfter = parseInt(await p.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector("#hc-ask-left").textContent), 10);
    ok(leftAfter === leftBefore - 1, "Dela AI answers in the Help Center, and Enter twice uses one free answer (" + leftBefore + " to " + leftAfter + ")");
    // Step 108b: when the guide points at a place to go, its button is under the answer and stays inside DELA
    const goBtn = await p.evaluate(() => { const a = document.querySelector(".dela-host").shadowRoot.querySelector("#hc-ask-go"); return a ? { href: a.getAttribute("href"), label: a.textContent.trim() } : null; });
    ok(goBtn && goBtn.href.indexOf("/dela") === 0 && goBtn.label.length > 1, "the guide's button shows under the answer: " + JSON.stringify(goBtn));
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "freelancer-ai-help.png") });
    await s.ctx.close();

    // ---------- Draft my proposal with DELA ----------
    s = await open(browser, 2711, "", "tab=work&gig=" + gig);
    p = s.page;
    t = await waitFor(p, "Your proposal");
    t = await waitFor(p, "Draft my proposal with Dela AI");
    ok(t.includes("never the price or the days") && t.includes("Never enter sensitive data or client information."), "the box says what Dela AI does not fill in and carries the sensitive data notice");
    await dela(p).locator('[aria-label="What it leaves out"]').fill("Travel is not included.");
    // Misuse: sensitive data in the notes is refused and nothing is drafted
    await dela(p).locator("#prop-draft-notes").fill("My SSN is 123-45-6789.");
    await dela(p).locator("#prop-draft-go").click();
    t = await waitFor(p, "Sensitive data never goes in Dela AI");
    ok(await byLabel(p, "What your price includes") === "", "notes with a Social Security number are refused and nothing is drafted");
    await dela(p).locator("#prop-draft-notes").fill("I can start Monday.");
    await dela(p).locator("#prop-draft-go").click();
    t = await waitFor(p, "Dela AI drafted:");
    ok(await byLabel(p, "What your price includes") === "Call each new client\nLog every call in Clio.", "what the price includes is drafted, without the sentence that named an amount");
    ok(await byLabel(p, "What it leaves out") === "Travel is not included.", "a box the freelancer wrote in is left as it was");
    ok((await byLabel(p, "Your relevant qualifications")).includes("Five years of intake calls"), "the qualifications are drafted");
    ok(await byLabel(p, "Your total price ($)") === "" && await byLabel(p, "Days to deliver") === "", "the price and the days stay empty");
    ok(await byLabel(p, "A short note to the attorney (optional)") === "", "a note with a blank to fill in is not put in the box");
    ok(t.includes("Left as you wrote it: What it leaves out") && t.includes("Dela AI could not write: Note to the attorney") && t.includes("Nothing is saved or sent"), "the message says what was drafted, kept and left out");
    ok(t.includes("Dela AI asks: When can you start?"), "Dela AI's question shows");
    ok(Number((await sql(`select count(*) n from proposals where gig_id = '${gig}'`))[0].n) === 0, "nothing was saved");
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "freelancer-ai-proposal.png"), fullPage: true });
    await s.ctx.close();

    // ---------- Draft an article with DELA ----------
    s = await open(browser, 2711, "", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your articles");
    ok(await has(p, "#pf-article-open"), "Your articles has the draft button");
    await dela(p).locator("#pf-article-open").click();
    await dela(p).locator("#pf-article-go").click();
    t = await waitFor(p, "Give Dela AI a topic and at least two points of your own first");
    await dela(p).locator("#pf-article-topic").fill("How I keep a discovery calendar from slipping");
    await dela(p).locator("#pf-article-notes").fill("I check the docket every morning. I enter the response date and the hearing date.");
    await dela(p).locator("#pf-article-go").click();
    t = await waitFor(p, "It is your article");
    ok(await val(p, "#pf-article-title") === "How I keep a discovery calendar from slipping", "the title is in its box");
    ok((await val(p, "#pf-article-body")).includes("## What I do each week"), "the article is in its box, with its headings");
    ok(t.includes("Copy title") && t.includes("Copy article") && t.includes("Nothing is published until you add it on the Lawfecta website"), "copy buttons, and nothing is published");
    ok(t.includes("It would be stronger with: Which calendar tool do you use?"), "what would make it stronger");
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "freelancer-ai-article.png"), fullPage: true });
    await s.ctx.close();

    // ---------- Step 108b: a freelancer whose profile is not ready is told why a gig does not open ----------
    await sql(`insert into people (bd_member_id, display_name, email) values (2714, 'Nell New', 'nell@login.invalid') on conflict do nothing;
      select dela_ensure_side((select id from people where bd_member_id = 2714), 'freelancer', 'fl_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = 2714), 'attorney', 'att_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (2714, 'access') on conflict do nothing; select 1`);
    s = await open(browser, 2714, "3", "tab=work&gig=" + gig);
    p = s.page;
    // A member with both workspaces who is on the other one is offered the switch on the page itself
    if ((await text(p)).includes("Switch to the freelancer workspace")) await dela(p).getByRole("button", { name: "Switch to the freelancer workspace" }).click();
    t = await waitFor(p, "You cannot open gigs yet");
    ok(t.includes("Finish my profile") && !t.includes("Draft my proposal with Dela AI"), "a freelancer with an unfinished profile is told what to finish, with the button");
    // A member with two workspaces sees the switch in the top bar on a tablet-width window
    await p.setViewportSize({ width: 800, height: 900 });
    await p.waitForTimeout(300);
    const segShown = await p.evaluate(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector(".top .nl-seg"); return !!e && getComputedStyle(e).display !== "none" && document.documentElement.scrollWidth <= 801; });
    ok(segShown, "at 800px wide the Attorney / Freelancer switch is in the top bar and the page still fits");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    ok(await p.evaluate(() => { const e = document.querySelector(".dela-host").shadowRoot.querySelector(".top .nl-seg"); return !e || getComputedStyle(e).display === "none"; }), "on a phone the switch stays under More");
    await s.ctx.close();

    // ---------- A plan that may not write articles: no draft button ----------
    s = await open(browser, 2712, "3", "tab=profile");
    p = s.page;
    t = await waitFor(p, "Your articles");
    ok(!(await has(p, "#pf-article-open")), "the Free plan has no draft button");
    await s.ctx.close();

    // ---------- An attorney keeps Ask DELA, and has the question box in the Help Center ----------
    s = await open(browser, 2713, "", "tab=home");
    p = s.page;
    await waitFor(p, "Home");
    m = await menu(p);
    ok(m.some((x) => /Ask Dela AI/.test(x)), "the attorney menu has Ask Dela AI");
    await s.ctx.close();
    s = await open(browser, 2713, "", "tab=help");
    p = s.page;
    t = await waitFor(p, "Ask Dela AI how something works");
    ok(!t.includes("Ask Dela AI is now built into the places where you work"), "no moved note for an attorney");
    await s.ctx.close();

    // ---------- The switch brings the page back for a freelancer ----------
    await sql("update feature_switches set state = 'everyone' where key = 'fl_ask_page'");
    s = await open(browser, 2711, "", "tab=ask");
    p = s.page;
    await waitFor(p, "Ask Dela AI");
    m = await menu(p);
    ok(m.some((x) => /Ask Dela AI/.test(x)), "with the switch on, the freelancer menu has Ask Dela AI again");
    ok(!(await text(p)).includes("Help Center"), "and the page opens");
    await s.ctx.close();

    // ---------- Step 108c: one guide to every freelancer helper ----------
    s = await open(browser, 2711, "", "tab=help");
    p = s.page;
    t = await waitFor(p, "For freelancers");
    ok(t.includes("Dela AI helpers for freelancers"), "the Help Center lists the guide to every freelancer helper");
    await s.ctx.close();
    s = await open(browser, 2711, "", "tab=help&article=dela-helpers-for-freelancers");
    p = s.page;
    t = await waitFor(p, "Why you would use it");
    ok(["Write with Dela AI", "Draft my proposal with Dela AI", "Check my proposal", "AI tools", "Check this for me", "Help me write a review", "Draft an article with Dela AI", "Ask Dela AI how something works"].every((w) => t.includes(w)), "the guide names every helper");
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
    await s.ctx.close();

    // ---------- Writing help off: no buttons ----------
    await sql("update feature_switches set state = 'off' where key in ('fl_ask_page', 'fl_writing_help')");
    s = await open(browser, 2711, "", "tab=help");
    t = await waitFor(s.page, "For freelancers");
    ok(!t.includes("Dela AI helpers for freelancers"), "with writing help off, the guide to the helpers is not listed");
    await s.ctx.close();
    s = await open(browser, 2711, "", "tab=work&gig=" + gig);
    p = s.page;
    t = await waitFor(p, "Your proposal");
    ok(!t.includes("Draft my proposal with Dela AI") && t.includes("Let Dela AI help with qualifications"), "with writing help off, the proposal form is as before");
    await s.ctx.close();

    console.log("\nfreelancer-ai-test: " + passed + " checks passed");
  } finally {
    for (const k of keep) await sql(`update feature_switches set state = '${k.state}' where key = '${k.key}'`);
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
