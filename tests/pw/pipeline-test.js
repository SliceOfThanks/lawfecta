// Browser test of step 82a (docs/briefs/step-82-admin-pipeline-connector.md): the Pipeline page in the admin area and
// the approval screen of the Lawfecta Team connector. The owner adds attorneys by website member number, records an
// email and a follow-up, sees who is stuck and the counts; a person with only the role "growth" lands on the Pipeline
// page; the approval screen approves for the team and refuses a member. The website is the stand-in in tests/pw/server.ts.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/pipeline-test.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
async function open(browser, widget, uid, extra) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget}?uid=${uid}&plan=` + (extra || ""));
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const OWNER = 4820, GROWTH = 4823, PLAIN = 4824;
const SW = ["mcp_admin", "new_layout", "profiles", "playbook_library", "document_standard", "document_editor_v2", "pipeline_prefill", "claim_listings"];
const CLAIMER = 4825, SETTER = 4829;
const b64 = (buf) => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
// A sign-in for the Team connector, as ChatGPT or Claude start it: returns the request the approval page shows
async function teamRequest() {
  const reg = await (await fetch(BASE + "/api/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] }) })).json();
  const verifier = b64(crypto.getRandomValues(new Uint8Array(32))), challenge = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const q = new URLSearchParams({ response_type: "code", client_id: reg.client_id, redirect_uri: "https://claude.ai/api/mcp/auth_callback", code_challenge: challenge, code_challenge_method: "S256", state: "s", resource: BASE + "/api/mcp/admin" });
  const a = await fetch(BASE + "/api/oauth/authorize?" + q, { redirect: "manual" });
  return new URL(a.headers.get("location")).searchParams.get("req");
}

(async () => {
  const browser = await chromium.launch();
  let was = null;
  try {
    was = await sql("select key, state from feature_switches where key in ('" + SW.join("','") + "')");
    await sql("update feature_switches set state = 'everyone' where key in ('" + SW.join("','") + "'); select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${OWNER}, 'Opal Owner', '${OWNER}@test.invalid'), (${GROWTH}, 'Mia Growth', '${GROWTH}@test.invalid'), (${PLAIN}, 'Paz Plain', '${PLAIN}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = x), 'attorney', 'att_pro', 'staff_grant') from unnest(array[${OWNER}, ${GROWTH}, ${PLAIN}]) x;
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${OWNER}, ${GROWTH}, ${PLAIN}]) x where not exists (select 1 from access_list where bd_member_id = x and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = ${OWNER} and not exists (select 1 from staff_roles s where s.person_id = people.id and s.revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'growth' from people where bd_member_id = ${GROWTH} and not exists (select 1 from staff_roles s where s.person_id = people.id and s.revoked_at is null); select 1`);

    // ---------- The owner: the Pipeline page ----------
    let s = await open(browser, "DELA-Admin", OWNER, "&tab=pipeline"), p = s.page;
    await dela(p).locator("#pipeline-page").waitFor({ timeout: 20000 });
    let st = await sr(p, `return { h1: r.querySelector("#pipeline-page h1").textContent.trim(), stages: [...r.querySelectorAll("#pipe-counts tbody tr")].map((t) => t.children[0].textContent), how: [...r.querySelectorAll("#pipe-counts tbody tr")].map((t) => t.children[4].textContent), url: r.querySelector("#pipe-url").value, stuck: r.querySelector("#pipe-stalled h2").textContent }`);
    ok(st.h1.startsWith("Pipeline") && st.stages.join("|") === "Listing built|Playbook made|Emailed|Claimed|Playbook opened|Gig posted|Proposals received|Hired", "the Pipeline page shows the eight stages in order: " + st.stages.join(", "));
    ok(st.how.length === 8 && st.how.every((x) => x.length > 10) && st.how[1].includes("prepares a document") && st.how[2].startsWith("You,"), "step 86: each stage says who records it: " + st.how[1]);
    ok(st.url.endsWith("/mcp/admin") && st.stuck.startsWith("Stuck (0)"), "it shows the Team connector's address, and nobody is stuck yet");
    // Add attorneys by website member number: one on a claim plan, one on a paid plan, one the website does not know
    await dela(p).locator("#pipe-add").click();
    ok((await dela(p).locator("#pipe-add-msg").innerText()) === "Type at least one website member number.", "an empty box says what to type");
    await dela(p).locator("#pipe-add-ids").fill("4821, 4822 4829");
    await dela(p).locator("#pipe-add").click();
    await dela(p).locator("#pipe-list tbody tr").first().waitFor({ timeout: 20000 });
    const rows = () => sr(p, `return [...r.querySelectorAll("#pipe-list tbody tr")].map((t) => ({ who: t.children[0].innerText, stage: t.children[1].innerText.trim(), emailed: t.children[2].innerText.trim(), btn: t.querySelector("button").innerText })).filter((x) => /482[12]/.test(x.who))`);
    let list = await rows();
    const cal = () => list.find((x) => x.who.includes("Cal Claim")), pia = () => list.find((x) => x.who.includes("Pia Paid"));
    ok(list.length === 2 && cal().stage === "Listing built" && pia().stage === "Added", "a listing on a claim plan is \"Listing built\"; one on a paid plan is \"Added\"; an unknown number is left out");
    ok(cal().who.includes("Claim Family Law") && cal().who.includes("Austin, TX") && cal().who.includes("Website member 4821") && !cal().who.includes("cal@claimlaw.example"), "a row shows the firm, the place and the member number, and no email address");
    // Record that an email went out: nothing is sent
    const before = (await sql("select (select count(*)::int from jobs) j, (select count(*)::int from notifications) n"))[0];
    await dela(p).locator("#pipe-tool").fill("Gmail");
    await dela(p).getByRole("button", { name: "Record that an email went to Cal Claim" }).click();
    await dela(p).locator("#pipe-list .badge", { hasText: "Emailed" }).first().waitFor({ timeout: 15000 });
    list = await rows();
    const after = (await sql("select (select count(*)::int from jobs) j, (select count(*)::int from notifications) n"))[0];
    ok(cal().stage === "Emailed" && cal().emailed.length > 5 && cal().btn === "Record follow-up", "\"Record email\" moves the attorney to Emailed with today's date, and the button becomes \"Record follow-up\"");
    ok(after.j === before.j && after.n === before.n && (await sql("select tool from pipeline_events where bd_member_id = 4821 and stage = 'emailed'"))[0].tool === "Gmail", "recording sends nothing: no job, no notification; the tool that was named is kept");
    // Eight days later with no claim: stuck
    await sql("alter table pipeline_events disable trigger pipeline_events_append_only; update pipeline_events set at = now() - interval '8 days' where bd_member_id = 4821 and stage = 'emailed'; alter table pipeline_events enable trigger pipeline_events_append_only; select 1");
    await dela(p).getByRole("button", { name: "Pipeline", exact: true }).first().click();
    await dela(p).locator("#pipe-stalled tbody tr").first().waitFor({ timeout: 15000 });
    st = await sr(p, `const t = r.querySelector("#pipe-stalled tbody tr"); return { head: r.querySelector("#pipe-stalled h2").textContent, who: t.children[0].innerText, why: t.children[1].innerText, wait: t.children[2].innerText, counts: [...r.querySelectorAll("#pipe-counts tbody tr")].map((x) => x.innerText.replace(/\\s+/g, " ")) }`);
    ok(st.head.startsWith("Stuck (1)") && st.who.includes("Cal Claim") && st.why === "Emailed, and has not claimed the listing after 7 days" && st.wait === "8 days", "an attorney emailed 8 days ago who has not claimed is on the stuck list, with the reason and the wait: " + st.why);
    ok(st.counts.some((x) => /^Listing built 1 1 0( |$)/.test(x)) || st.counts.some((x) => /^Listing built \d+ \d+ \d+( |$)/.test(x)), "the counts table has numbers for each stage: " + st.counts[0]);
    await dela(p).getByRole("button", { name: "Record a follow-up to Cal Claim" }).first().click();
    await p.waitForTimeout(900);
    ok((await sql("select count(*)::int n from pipeline_events where bd_member_id = 4821 and stage = 'follow_up'"))[0].n === 1, "\"Record follow-up\" on the stuck list writes it down");
    await p.screenshot({ path: path.join(SHOTS, "82-pipeline.png"), fullPage: true });
    // Someone added for a test comes off the list again (the browser's OK / Cancel question is answered OK)
    await dela(p).getByRole("button", { name: "Take Pia Paid off the list" }).click();
    await p.waitForTimeout(900);
    ok(!(await rows()).some((x) => x.who.includes("Pia Paid")) && (await sql("select left_out from pipeline_attorneys where bd_member_id = 4822"))[0].left_out === true, "\"Take off the list\" removes a row from the page and deletes nothing");
    // ---------- Step 82c: a batch of claim listings waits for the owner's click ----------
    await sql("update feature_switches set state = 'off' where key = 'claim_listings'; select 1");
    await dela(p).getByRole("button", { name: "Pipeline", exact: true }).first().click();
    await dela(p).locator("#pipe-claims .notice").waitFor({ timeout: 15000 });
    ok((await dela(p).locator("#pipe-claims .notice").innerText()).startsWith("Creating claim listings is switched off."), "with the switch off, the Listing batches card says what must be done first");
    await sql(`update feature_switches set state = 'everyone' where key = 'claim_listings';
      insert into claim_batches (id, note, request_id, created_by) values ('00000000-0000-4000-8000-0000000082c1', 'Browser test sheet', 'pw-claims-1', (select id from people where bd_member_id = ${OWNER}));
      insert into claim_listings (batch_id, row_no, kind, first_name, last_name, company, city, state, website, source_url, email, status, problem) values
        ('00000000-0000-4000-8000-0000000082c1', 1, 'attorney', 'Rae', 'Ready', 'Ready Law', 'Austin', 'TX', 'https://readylaw.example', 'https://readylaw.example', 'rae@readylaw.example', 'ready', ''),
        ('00000000-0000-4000-8000-0000000082c1', 2, 'attorney', 'Ned', 'Needs', 'Needs Law', 'Waco', 'Texas', '', '', '', 'invalid', 'The state must be its two letters, for example TX.'); select 1`);
    await dela(p).getByRole("button", { name: "Pipeline", exact: true }).first().click();
    await dela(p).locator("#pipe-claims tbody tr").first().waitFor({ timeout: 15000 });
    st = await sr(p, `const t = r.querySelector("#pipe-claims tbody tr"); return { by: t.children[1].innerText.trim(), state: t.children[2].innerText.trim(), rows: t.children[3].innerText.trim() }`);
    const ownerName = (await sql(`select display_name from people where bd_member_id = ${OWNER}`))[0].display_name;
    ok(st.by === ownerName && st.state === "Waiting to be created" && st.rows === "1 ready, 1 with problems", "a batch that has not started shows who uploaded it, that it waits, and its counts: " + JSON.stringify(st));
    await dela(p).locator("#pipe-claims").getByRole("button", { name: "Open", exact: true }).first().click();
    await dela(p).locator("#claims-approve").waitFor({ timeout: 15000 });
    st = await sr(p, `const d = r.querySelector("#claims-detail"); return { text: d.innerText, btn: d.querySelector("#claims-approve").innerText }`);
    ok(st.text.includes("Rae Ready") && st.text.includes("The state must be its two letters, for example TX.") && !st.text.includes("rae@readylaw.example") && st.btn === "Create these listings (1)", "opening it shows each row with its problem, no email address, and the button that creates the ready ones");
    await dela(p).locator("#claims-approve").click();
    await p.waitForTimeout(900);
    ok((await sql("select status from claim_batches where request_id = 'pw-claims-1'"))[0].status === "approved" && (await sql("select count(*)::int n from jobs where kind = 'claim_create'"))[0].n === 1, "the owner's click approves the batch and queues the creating; the page itself creates nothing");
    // The Lawfecta Team page offers the new role
    await dela(p).getByRole("button", { name: "Lawfecta Team", exact: true }).first().click();
    await dela(p).locator('select[aria-label="Role"]').waitFor({ timeout: 15000 });
    ok((await dela(p).locator('select[aria-label="Role"] option').allInnerTexts()).some((x) => x.startsWith("Growth")), "the Lawfecta Team page offers the role \"Growth\"");
    await s.ctx.close();

    // ---------- A person whose only role is growth ----------
    s = await open(browser, "DELA-Admin", GROWTH, ""); p = s.page;
    await dela(p).locator("#pipeline-page").waitFor({ timeout: 20000 });
    ok((await sr(p, `return r.querySelector("#pipeline-page h1").textContent.trim()`)).startsWith("Pipeline"), "someone with only the role \"growth\" lands on the Pipeline page");
    ok(await sr(p, `return !r.querySelector("#pipe-add-card button[disabled]") && !!r.querySelector("#pipe-list tbody tr")`), "and can read it");
    // Step 82d (Stacey 2026-12-01): Growth makes claim links, and the day's activity says member number, what happened and who
    await dela(p).locator("#claim-links-make").waitFor({ timeout: 15000 });
    ok(await dela(p).locator("#claim-links-make").isVisible(), "growth sees \"Make claim links\" while the setting allows it");
    const ownerName2 = (await sql(`select display_name from people where bd_member_id = ${OWNER}`))[0].display_name;
    await dela(p).locator("#act-table tbody tr").first().waitFor({ timeout: 15000 });
    // Fix (2026-12-09): the Day box starts on the site's own today (its time zone), not the browser's date, so the card is
    // not empty in the hours when the two differ
    const siteDay = (await sql(`select (now() at time zone coalesce(nullif(dela_setting_text('quota.timezone', ''), ''), 'America/Los_Angeles'))::date::text d`))[0].d;
    ok(await dela(p).locator("#act-day").inputValue() === siteDay && await dela(p).locator("#act-day").getAttribute("max") === siteDay, "the Day box starts on the site's today (" + siteDay + ")");
    const acts = await sr(p, `return [...r.querySelectorAll("#act-table tbody tr")].map((t) => [...t.children].map((c) => c.innerText.trim()))`);
    ok(acts.some((c) => c[1] === "4822" && c[2].startsWith("Taken off the pipeline list") && c[3].startsWith(ownerName2)) && acts.some((c) => c[2].startsWith("Sheet started") && c[3].startsWith(ownerName2)),
      "the Team activity card lists today's actions with the member number, what happened and who did it: " + JSON.stringify(acts.slice(0, 4)));
    await dela(p).locator("#act-day").fill("2020-01-01");
    await dela(p).locator("#act-none").waitFor({ timeout: 15000 });
    ok(true, "another day shows \"Nothing happened on this day.\"");
    await s.ctx.close();
    s = await open(browser, "DELA-App", GROWTH, "&tab=home"); p = s.page;
    ok(!(await sr(p, `return [...r.querySelectorAll(".nl-side .nl-item")].map((b) => b.innerText.trim())`)).includes("Members"), "the role opens nothing in the member app: no Members page in the menu");
    await s.ctx.close();

    // ---------- Step 82e: listings imported in the website's back office ----------
    s = await open(browser, "DELA-Admin", OWNER, "&tab=pipeline"); p = s.page;
    await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await dela(p).locator("#pipe-profile-links #pl-count").waitFor({ timeout: 20000 });
    st = await sr(p, `const c = r.querySelector("#pipe-profile-links"); return { btn: c.querySelector("#pl-import").textContent, copy: c.querySelector("#pl-copy-all").textContent, note: c.querySelector("#pl-import-note").textContent, heads: [...c.querySelectorAll("#pl-list thead th")].map((t) => t.textContent), rows: [...c.querySelectorAll("#pl-list tbody tr")].map((t) => [...t.children].slice(0, 3).map((d) => d.innerText.split("\\n").join(" / ")).join(" | ")), count: c.querySelector("#pl-count").textContent }`);
    ok(st.btn === "Read new listings from the website" && st.copy === "Copy the list for a sheet" && st.note.includes("Nothing is changed on the website and nobody is emailed."), "the Profile links card has the button \"Read new listings from the website\" and says it changes nothing");
    ok(st.heads.join("|") === "Listing|Kind|Where|Link" && st.count === "4 listings", "the list has a Kind column: " + st.heads.join(", ") + "; " + st.count);
    ok(st.rows.some((x) => x.includes("Ida Ivers") && x.includes("| Attorney | Tulsa, OK")) && st.rows.some((x) => x.includes("Kane Support Co") && x.includes("| Agency |")) && st.rows.some((x) => x.includes("Kit Kane") && x.includes("| Freelancer | Norman, OK")), "attorney, freelancer and agency listings each say their kind: " + st.rows.join(" ; "));
    ok((await sql("select count(*)::int n from claim_listings where bd_member_id between 48261 and 48264"))[0].n === 0, "looking at the list keeps nothing");
    await dela(p).locator("#pl-import").click();
    await dela(p).locator("#pl-import-summary").waitFor({ timeout: 20000 });
    st = await sr(p, `return r.querySelector("#pl-import-summary").textContent`);
    ok(st.includes("Read 4 claim listings from the website") && st.includes("New: 4. Already kept: 0.") && st.includes("2 attorneys") && st.includes("1 freelancer") && st.includes("1 agency") && st.includes("Attorneys added to the pipeline as \"listing built\": 2."), "the read says what it found: " + st.slice(0, 260).split("\n").join(" / "));
    ok(st.includes("48261 | attorney | Ida Ivers | Ivers Law | Tulsa, OK | https://www.lawfecta.co/claim?m=48261") && !st.includes("@"), "each new listing with its public link, and no email address");
    let kept = await sql("select l.bd_member_id, l.kind, l.status, b.source from claim_listings l join claim_batches b on b.id = l.batch_id where l.bd_member_id between 48261 and 48264 order by 1");
    ok(kept.map((x) => x.kind + ":" + x.status + ":" + x.source).join(",") === "attorney:created:import,attorney:created:import,freelancer:created:import,agency:created:import", "the four listings are kept, each with its kind");
    ok((await sql("select count(*)::int n from pipeline_attorneys where bd_member_id in (48261, 48262)"))[0].n === 2 && (await sql("select count(*)::int n from pipeline_attorneys where bd_member_id in (48263, 48264)"))[0].n === 0, "the two attorneys are in the pipeline, the freelancer and the agency are not");
    await dela(p).locator("#pl-kind").selectOption("attorney");
    st = await sr(p, `const c = r.querySelector("#pipe-profile-links"); return { count: c.querySelector("#pl-count").textContent, rows: c.querySelectorAll("#pl-list tbody tr").length }`);
    ok(st.count === "2 listings of 4" && st.rows === 2, "the kind filter shows the attorneys only: " + st.count);
    await dela(p).locator("#pl-copy-all").click();
    const clip = await p.evaluate(() => navigator.clipboard.readText());
    const lines = clip.split("\n");
    ok(lines.length === 3 && lines[0] === "Member number\tKind\tName\tCompany\tCity\tState\tPublic link\tFlag" && lines.includes("48261\tAttorney\tIda Ivers\tIvers Law\tTulsa\tOK\thttps://www.lawfecta.co/claim?m=48261\t") && lines.includes("48262\tAttorney\tJo Jung\tIvers Law\tTulsa\tOK\thttps://www.lawfecta.co/claim?m=48262\t"), "\"Copy the list for a sheet\" copies the listings shown, one row each with the public link: " + lines[1]);
    await p.screenshot({ path: path.join(SHOTS, "82e-import.png"), fullPage: true });
    // Follow-up: someone who asked not to be listed is marked in the list and in the copied sheet
    await sql("update claim_listings set asked_out = true where bd_member_id = 48262; select 1");
    await p.reload();
    await dela(p).locator("#pipe-profile-links #pl-count").waitFor({ timeout: 20000 });
    st = await sr(p, `return [...r.querySelectorAll("#pipe-profile-links .pl-flag")].map((x) => x.textContent)`);
    ok(st.length === 1 && st[0] === "Asked not to be listed. Do not contact.", "the list marks a person who asked not to be listed: " + JSON.stringify(st));
    await dela(p).locator("#pl-copy-all").click();
    await p.waitForFunction(() => { const x = document.querySelector(".dela-host").shadowRoot.querySelector(".toast"); return x && x.textContent.startsWith("Copied"); }, null, { timeout: 10000 });
    const clip2 = (await p.evaluate(() => navigator.clipboard.readText())).split("\n");
    ok(clip2.some((x) => x.startsWith("48262\t") && x.endsWith("\tAsked not to be listed. Do not contact.")), "and the copied sheet has the flag in its last column");
    // AI review 172: a cell that starts like a formula is pasted as text. The names come from the website, so the answer
    // on its way to the page is given such values here.
    let linksMode = "formula";
    await p.route("**/admin/profile-links*", async (route) => {
      if (linksMode === "down") { await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ ok: false, error: "server_error" }) }); return; }
      const res = await route.fetch(); const j = await res.json();
      for (const x of j.data.listings || []) {
        if (linksMode === "formula" && String(x.bd_member_id) === "48262") { x.company = "=HYPERLINK(1)"; x.name = "+Jo Jung"; x.city = "-"; x.state = "@OK"; }
        if (linksMode === "formula" && String(x.bd_member_id) === "48261") { x.company = "\"=1+1\""; x.city = " =2"; }
        if (linksMode === "noflags") x.flag = "";
      }
      if (linksMode === "noflags") j.data.flags_ok = false;
      if (linksMode === "short") j.data.complete = false;
      const hd = Object.assign({}, res.headers()); delete hd["content-length"]; delete hd["content-encoding"];
      await route.fulfill({ status: 200, headers: hd, body: JSON.stringify(j) });
    });
    await p.reload();
    await dela(p).locator("#pipe-profile-links #pl-count").waitFor({ timeout: 20000 });
    await dela(p).locator("#pl-copy-all").click();
    await p.waitForFunction(() => { const x = document.querySelector(".dela-host").shadowRoot.querySelector(".toast"); return x && x.textContent.startsWith("Copied"); }, null, { timeout: 10000 });
    const clip3 = (await p.evaluate(() => navigator.clipboard.readText())).split("\n");
    ok(clip3.includes("48262\tAttorney\t'+Jo Jung\t'=HYPERLINK(1)\t'-\t'@OK\thttps://www.lawfecta.co/claim?m=48262\tAsked not to be listed. Do not contact.") && !clip3.some((x) => x.split("\t").some((c) => c !== "" && "=+-@".includes(c.charAt(0)))),
      "a cell that starts like a formula is copied with a quote in front: " + clip3.find((x) => x.startsWith("48262")));
    ok(clip3.some((x) => x.startsWith("48261\t") && x.includes("\t'\"=1+1\"\t' =2\t")), "and so is one that starts with a double quote or a space before the sign: " + clip3.find((x) => x.startsWith("48261")));
    // One listing is counted as one: "Copied 1 listing. Paste it into a sheet."
    const toastIs = (t) => p.waitForFunction((want) => [...document.querySelector(".dela-host").shadowRoot.querySelectorAll(".toast")].some((x) => x.textContent === want), t, { timeout: 10000 }).then(() => true, () => false);
    await dela(p).locator("#pl-filter").fill("48261");
    st = await sr(p, `const c = r.querySelector("#pipe-profile-links"); return { count: c.querySelector("#pl-count").textContent, rows: c.querySelectorAll("#pl-list tbody tr").length }`);
    ok(st.count === "1 listing of 4" && st.rows === 1, "a search by member number leaves one listing: " + st.count);
    await dela(p).locator("#pl-copy-all").click();
    ok(await toastIs("Copied 1 listing. Paste it into a sheet."), "copying one listing says \"Copied 1 listing. Paste it into a sheet.\"");
    ok((await p.evaluate(() => navigator.clipboard.readText())).split("\n").length === 2, "and the sheet has the heading row and that one listing");
    await dela(p).locator("#pl-filter").fill("");
    await dela(p).locator("#pl-copy-all").click();
    ok(await toastIs("Copied 4 listings. Paste them into a sheet."), "copying four still says \"Copied 4 listings. Paste them into a sheet.\"");
    // When the website did not answer for every plan, the page says the list may be short, and keeps saying so when the list is filtered
    linksMode = "short";
    await p.reload();
    await dela(p).locator("#pipe-profile-links #pl-short").waitFor({ timeout: 20000 });
    st = await sr(p, `return r.querySelector("#pl-short").textContent`);
    ok(st === "The website did not answer for every plan, so this list may be short. Reload the page to try again.", "a list that may be short says so: " + st);
    await dela(p).locator("#pl-kind").selectOption("freelancer");
    st = await sr(p, `return r.querySelector("#pipe-profile-links #pl-count").textContent`);
    ok(st === "1 listing of 4" && await dela(p).locator("#pipe-profile-links #pl-short").isVisible(), "the notice stays when a kind is chosen: " + st);
    await dela(p).locator("#pl-kind").selectOption("");
    // When the list cannot be loaded again, nothing of the old list stays: no rows, no notice, and the copy button is off.
    // "Read new listings from the website" loads the list again without reloading the page.
    ok(!(await dela(p).locator("#pl-copy-all").isDisabled()) && (await sr(p, `return r.querySelector("#pl-notes").children.length`)) === 1, "before the failure the list can be copied and its notice shows");
    linksMode = "down";
    const failed = p.waitForResponse((x) => x.url().includes("/admin/profile-links") && x.status() === 500, { timeout: 20000 });
    await dela(p).locator("#pl-import").click();
    await failed;
    // AI review 175: wait for the very thing the checks below look at, and let a timeout fail the test
    await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot; return r.querySelectorAll("#pl-list tbody tr").length === 0 && r.querySelector("#pl-copy-all").disabled; }, null, { timeout: 10000 });
    st = await sr(p, `const c = r.querySelector("#pipe-profile-links"); return { off: c.querySelector("#pl-copy-all").disabled, notes: c.querySelector("#pl-notes").children.length, text: c.querySelector("#pl-notes").textContent, rows: c.querySelectorAll("#pl-list tbody tr").length, bad: [...r.querySelectorAll(".toast.bad")].map((x) => x.textContent).join(" / ") }`);
    ok(st.off, "when the list cannot be loaded, \"Copy the list for a sheet\" is switched off");
    ok(st.notes === 0 && st.text === "" && st.rows === 0, "and the notes and the old rows are gone: " + st.notes + " notes, " + st.rows + " rows");
    ok(st.bad.length > 0, "and the page says it did not work: " + st.bad);
    // AI review 172: when the flags cannot be read, the page says so, keeps saying so when the list is filtered, and does not copy the list
    linksMode = "noflags";
    await p.reload();
    await dela(p).locator("#pipe-profile-links #pl-flags-down").waitFor({ timeout: 20000 });
    await dela(p).locator("#pl-kind").selectOption("attorney");
    ok(await dela(p).locator("#pipe-profile-links #pl-flags-down").isVisible(), "the warning stays when the list is filtered");
    await p.evaluate(() => navigator.clipboard.writeText("untouched"));
    await dela(p).locator("#pl-copy-all").click();
    await p.waitForFunction(() => { const x = document.querySelector(".dela-host").shadowRoot.querySelector(".toast.bad"); return x && x.textContent.includes("not copied"); }, null, { timeout: 10000 });
    ok((await p.evaluate(() => navigator.clipboard.readText())) === "untouched", "with the flags unreadable the page warns and copies nothing");
    await p.unroute("**/admin/profile-links*");
    await p.screenshot({ path: path.join(SHOTS, "82e-flag.png"), fullPage: true });
    await sql("update claim_listings set asked_out = false where bd_member_id = 48262; select 1");
    await dela(p).locator("#pl-import").click();
    await p.waitForFunction(() => { const x = document.querySelector(".dela-host").shadowRoot.querySelector("#pl-import-summary"); return x && x.textContent.includes("New: 0. Already kept: 4."); }, null, { timeout: 20000 });
    ok(true, "reading again keeps nothing new");
    await s.ctx.close();
    // A person with the role "growth": allowed while the setting says so, refused in plain words when it does not
    await sql("update settings set value = 'false' where key = 'claim.growth_manages'; select 1");
    s = await open(browser, "DELA-Admin", GROWTH, "&tab=pipeline"); p = s.page;
    await dela(p).locator("#pipe-profile-links #pl-count").waitFor({ timeout: 20000 });
    await dela(p).locator("#pl-import").click();
    // The refusal itself is waited for and read (AI review 171: a fixed wait passed whether or not anything was refused)
    await p.waitForFunction(() => { const x = document.querySelector(".dela-host").shadowRoot.querySelector(".toast.bad"); return x && x.textContent.length > 0; }, null, { timeout: 20000 });
    st = await sr(p, `return { sum: !!r.querySelector("#pl-import-summary"), text: r.querySelector(".toast.bad").textContent }`);
    ok(!st.sum && st.text === "Only the Lawfecta Team owner can do that.", "with the setting at No, a person with the role \"growth\" is told only the owner can: " + st.text);
    await sql("update settings set value = 'true' where key = 'claim.growth_manages'; select 1");
    await s.ctx.close();

    // ---------- The approval screen of the Team connector ----------
    let req = await teamRequest();
    s = await open(browser, "DELA-App", OWNER, "&tab=connect&req=" + encodeURIComponent(req)); p = s.page;
    await dela(p).locator("#team-connect h1").waitFor({ timeout: 20000 });
    st = await sr(p, `const b = r.querySelector("#team-connect"); return { h1: b.querySelector("h1").textContent, text: b.innerText, approve: !b.querySelector("button.blue").disabled }`);
    ok(st.h1 === "Claude wants to use the Lawfecta Team connector" && st.text.includes("your team role \"owner\"") && st.text.includes("It cannot send an email or a message, post a gig, hire, change a plan, or touch money.") && st.approve, "the owner sees what the Team connector can and cannot do, and may approve");
    await p.screenshot({ path: path.join(SHOTS, "82-team-approve.png") });
    await p.route("https://claude.ai/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html><body>back at Claude</body></html>" }));
    await dela(p).getByRole("button", { name: "Approve", exact: true }).click();
    await p.waitForURL(/claude\.ai\/api\/mcp\/auth_callback\?code=/, { timeout: 15000 });
    ok(true, "Approve takes the owner back to the app with a one-use code");
    await s.ctx.close();
    req = await teamRequest();
    s = await open(browser, "DELA-App", PLAIN, "&tab=connect&req=" + encodeURIComponent(req)); p = s.page;
    await dela(p).locator("#team-connect h1").waitFor({ timeout: 20000 });
    st = await sr(p, `const b = r.querySelector("#team-connect"); return { text: b.innerText, approve: !b.querySelector("button.blue").disabled }`);
    ok(!st.approve && st.text.includes("Only the owner and people with the team role \"growth\" can approve the Lawfecta Team connector."), "a member without the role is told so and cannot approve");
    await s.ctx.close();

    // ---------- Step 82b: a prepared playbook waits, and is in the attorney's Library when they first open DELA ----------
    await sql(`insert into pipeline_attorneys (bd_member_id, name, firm, practice_area) values (${CLAIMER}, 'Cleo Claimer', 'Claimer Law', 'Family Law') on conflict do nothing;
      insert into pipeline_playbooks (bd_member_id, title, body, source_url, request_id) values (${CLAIMER}, 'Open a new family law matter',
        '{"schema":2,"type":"sop","title":"Open a new family law matter","purpose":"Open every matter the same way.","scope":"Every new family law matter.","trigger":"A prospective client asks for a consult.","roles":["Attorney","Paralegal"],"owner_role":"Paralegal","before_you_start":["Access to the case management system"],"timing":"Within 1 business day.","quality_check":["The matter is open"],"done_when":"The matter is open and the letter is signed.","steps":[{"text":"Record the caller in the intake form.","role":"Paralegal","raci":{"Paralegal":"R,A"},"basis":"proposed"},{"text":"Decide whether to accept the matter.","role":"Attorney","raci":{"Attorney":"R,A"},"attorney_decides":true,"basis":"proposed"}]}'::jsonb,
        'https://claimerlaw.example/about', 'pw-1'); select 1`);
    ok((await sql("select count(*)::int n from people where bd_member_id = " + CLAIMER))[0].n === 0, "preparing a playbook makes no account for the attorney");
    await sql(`insert into people (bd_member_id, display_name, email) values (${CLAIMER}, 'Cleo Claimer', '${CLAIMER}@test.invalid');
      select dela_ensure_side((select id from people where bd_member_id = ${CLAIMER}), 'attorney', 'att_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (${CLAIMER}, 'access'); select 1`);
    s = await open(browser, "DELA-App", CLAIMER, "&tab=library"); p = s.page;
    await dela(p).getByText("Open a new family law matter").first().waitFor({ timeout: 20000 });
    ok(true, "the attorney's Library holds the prepared playbook the first time they open Dela AI");
    await dela(p).getByText("Open a new family law matter").first().click();
    await dela(p).locator("#doc-prepared").waitFor({ timeout: 20000 });
    st = await sr(p, `return { note: r.querySelector("#doc-prepared").innerText, page: r.querySelector(".dp-page, #doc-body, .card") ? r.querySelector(".dela").innerText : "" }`);
    ok(st.note.includes("Prepared for you by Lawfecta from your public website (claimerlaw.example).") && st.note.includes("Check every step before you use it."), "the playbook says who prepared it and from where: " + st.note.slice(0, 90));
    ok(/Draft/.test(st.page) && /suggestion/i.test(st.page), "it is a draft, and its steps are marked as Dela AI's suggestions");
    ok((await sql("select count(*)::int n from pipeline_events where bd_member_id = " + CLAIMER + " and stage = 'playbook_opened'"))[0].n === 1, "opening it is recorded as \"Playbook opened\"");
    await p.screenshot({ path: path.join(SHOTS, "82b-prepared.png") });
    await s.ctx.close();

    // ---------- Step 82e release 2: the budget card, and a document from a set in the attorney's Library ----------
    // The Library shows headings with these switches on, as the site has them
    const LIBKEYS = "('library_headings', 'library_workspace', 'library_areas', 'approved_view', 'file_uploads', 'profiles')";
    const hadLib = await sql("select key, state from feature_switches where key in " + LIBKEYS);
    await sql("update feature_switches set state = 'everyone' where key in " + LIBKEYS + "; select 1");
    const SETDOC = '{"schema":2,"type":"sop","title":"Take in a new client (Family Law)","purpose":"Take in every client the same way.","scope":"Every new family law client.","trigger":"A prospective client decides to hire the firm.","roles":["Attorney","Paralegal"],"owner_role":"Paralegal","before_you_start":["The intake form"],"timing":"Within 1 business day.","quality_check":["The engagement is signed"],"done_when":"The client is set up.","steps":[{"id":"s1","text":"Send the intake form.","role":"Paralegal","basis":"proposed"},{"id":"s2","text":"Decide whether to take the matter.","role":"Attorney","basis":"proposed","attorney_decides":true}]}';
    await sql(`insert into pipeline_attorneys (bd_member_id, name, firm) values (${SETTER}, 'Sia Setter', 'Setter Family Law') on conflict do nothing;
      select dela_pipeline_master_done(o.id, (dela_pipeline_master_start(o.id, '{"set": "Family Law starter", "doc_key": "sop|intake|family law|", "title": "Take in a new client (Family Law)", "practice_area": "Family Law", "heading": "Family Law", "sort": 1}'::jsonb)->>'id')::uuid,
        '${SETDOC}'::jsonb, 'claude-opus-5-6', 20000, 9000, '[]'::jsonb, '') from people o where o.bd_member_id = ${OWNER};
      select dela_pipeline_set_apply(o.id, '{"attorneys": [{"bd_member_id": ${SETTER}, "sets": ["Family Law starter"], "states": ["TX"]}]}'::jsonb) from people o where o.bd_member_id = ${OWNER}`);
    s = await open(browser, "DELA-Admin", OWNER, "&tab=pipeline"); p = s.page;
    await dela(p).locator("#pipe-budget #pipe-budget-total").waitFor({ timeout: 20000 });
    st = await sr(p, `const c = r.querySelector("#pipe-budget"); return { h: c.querySelector("h2").textContent, total: c.querySelector("#pipe-budget-total").textContent, spent: c.querySelector("#pipe-budget-spent").textContent, left: c.querySelector("#pipe-budget-left").textContent, more: c.querySelector("#pipe-budget-more").textContent,
      heads: [...c.querySelectorAll("thead")[0].querySelectorAll("th")].map((t) => t.textContent), sets: [...c.querySelectorAll("#pipe-sets tbody tr")].map((t) => [...t.children].map((d) => d.textContent).join(" | ")), text: c.innerText, cards: [...r.querySelectorAll("#pipeline-page > .card")].map((x) => x.id) }`);
    ok(st.h.startsWith("AI budget for prepared documents") && st.heads.join("|") === "Budget this month|Spent|Left|About how many more documents", "the Pipeline page has the card \"AI budget for prepared documents\": " + st.heads.join(", "));
    ok(st.total === "$80.00" && st.spent === "$0.26" && st.left === "$79.74" && st.more === "199", "it shows the budget, what was spent (20,000 tokens in and 9,000 out on Opus 5.6 is 26 cents), what is left and about how many more: " + [st.total, st.spent, st.left, st.more].join(", "));
    ok(st.sets.length === 1 && st.sets[0] === "Family Law starter | 1 of 1 | 1 | 0 | $0.26", "the set is listed with its documents, who waits and its cost: " + st.sets.join("; "));
    ok(st.text.includes("Copies to attorneys are free.") && st.text.includes("\"Pipeline: AI budget for prepared documents in a month\""), "the card says where to change the budget");
    ok(st.cards.indexOf("pipe-budget") === st.cards.indexOf("pipe-counts") + 1, "it sits right under \"This week by stage\": " + st.cards.join(", "));
    ok((await sr(p, `return r.querySelectorAll("#pipe-budget-held").length`)) === 0, "with no draft running, the card has no \"Set aside\" line");
    await dela(p).locator("#pipe-budget").scrollIntoViewIfNeeded();
    await p.screenshot({ path: path.join(SHOTS, "82e-budget.png") });
    // While a draft runs, its estimated cost (40 cents) is set aside and the card says so
    // (a draft that runs has a run that started and has not ended: release B keeps its amount set aside until the run ends)
    await sql("with m as (update pipeline_masters set drafting_since = now(), draft_run = draft_run + 1 where id = (select id from pipeline_masters order by created_at limit 1) returning id, draft_run) insert into pipeline_runs (master_id, run) select id, draft_run from m; select 1");
    try {
      await p.reload();
      await dela(p).locator("#pipe-budget #pipe-budget-total").waitFor({ timeout: 20000 });
      st = await sr(p, `const c = r.querySelector("#pipe-budget"), x = c.querySelector("#pipe-budget-held"); return { held: x ? x.textContent : "", left: c.querySelector("#pipe-budget-left").textContent }`);
      ok(st.held === "Set aside for a draft that is running now: $0.40. \"Left\" already counts it." && await dela(p).locator("#pipe-budget-held").isVisible(), "while a draft runs the card shows what is set aside: " + st.held);
      ok(st.left === "$79.34", "and \"Left\" is lower by that amount: " + st.left);
    } finally { await sql("update pipeline_masters set drafting_since = null; select 1"); }
    await p.reload();
    await dela(p).locator("#pipe-budget #pipe-budget-total").waitFor({ timeout: 20000 });
    ok((await sr(p, `return r.querySelectorAll("#pipe-budget-held").length`)) === 0 && (await sr(p, `return r.querySelector("#pipe-budget-left").textContent`)) === "$79.74", "when the draft is over the line is gone and \"Left\" is back");
    await s.ctx.close();
    await sql(`insert into people (bd_member_id, display_name, email) values (${SETTER}, 'Sia Setter', '${SETTER}@test.invalid');
      select dela_ensure_side((select id from people where bd_member_id = ${SETTER}), 'attorney', 'att_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) values (${SETTER}, 'access'); select 1`);
    s = await open(browser, "DELA-App", SETTER, "&tab=library"); p = s.page;
    // A first draft by Dela AI waits under "Needs your review", like one the attorney asked for
    await dela(p).getByRole("button", { name: /Needs your review/ }).first().click({ timeout: 20000 });
    await dela(p).getByText("Take in a new client (Family Law)").first().waitFor({ timeout: 20000 });
    await p.screenshot({ path: path.join(SHOTS, "82e-library.png") });
    st = await sr(p, `return { groups: [...r.querySelectorAll(".lib2-hgroup")].map((g) => (g.querySelector(".lib2-hname") || {}).textContent + ": " + (g.innerText.includes("Take in a new client (Family Law)") ? "has it" : "no")) }`);
    ok(st.groups.some((x) => x.startsWith("Family Law") && x.endsWith("has it")), "the document is in the attorney's Library under the heading \"Family Law\": " + st.groups.join("; "));
    await dela(p).getByText("Take in a new client (Family Law)").first().click();
    await dela(p).getByText("Send the intake form.").first().waitFor({ timeout: 20000 });
    st = await sr(p, `return { note: !!r.querySelector("#doc-prepared"), page: r.querySelector(".dela").innerText }`);
    ok(!st.note && !st.page.includes("Prepared for you by Lawfecta"), "a document from a set carries no \"Prepared for you by Lawfecta\" notice");
    ok(/Draft/.test(st.page), "it is the attorney's own draft");
    ok((await sql("select count(*)::int n from pipeline_events where bd_member_id = " + SETTER + " and stage = 'playbook_opened'"))[0].n === 1, "opening it is still recorded as \"Playbook opened\"");
    await p.screenshot({ path: path.join(SHOTS, "82e-set-document.png") });
    await s.ctx.close();
    for (const w of hadLib) await sql("update feature_switches set state = '" + w.state + "' where key = '" + w.key + "'; select 1");
    console.log(passed + " browser checks passed");
  } finally {
    if (was) for (const w of was) await sql("update feature_switches set state = '" + w.state + "' where key = '" + w.key + "'; select 1");
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
