// Browser test of Step 2: the playbook library, built with DELA, chat suggestions, comments, approval, exports, team,
// and Import from Scribe with the review screen and the blur tool. Real widgets, api and database; AI and storage stand-ins
// (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/playbooks-test.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }
const PNG64 = "iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAK0lEQVR4nO3NMQ0AAAgDsAlDCYqRhQw4mvRvpvpExGKxWCwWi8VisVj8N16B+mj7BBLoxAAAAABJRU5ErkJggg==";

async function open(browser, uid, viewport) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 1200, height: 900 }, acceptDownloads: true });
  // Step 43: the folded sections of "Agreement and work" are open, as with "Open all sections" (the folded page has its own checks in engagements-test.js)
  await ctx.addInitScript((all) => { try { if (all) (localStorage.setItem("dela_eg_all", "1"), localStorage.setItem("dela_pf_all", "1")); else localStorage.removeItem("dela_eg_all"); } catch (e) { /* no storage */ } }, true);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept(d.type() === "prompt" ? "Keep it" : undefined));
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    const rel = u.pathname.split("@")[1].split("/").slice(1).join("/");
    route.fulfill({ path: path.join(ROOT, rel), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${uid}&plan=`);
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
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await text(page); if (t.includes(words)) return t; await page.waitForTimeout(200); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2000));
}
const tab = (page, name) => dela(page).getByRole("tab", { name: name, exact: true }).first().click();
const click = (page, name, opts) => dela(page).getByRole("button", Object.assign({ name: name, exact: true }, opts || {})).first().click();
async function makeMember(bd, side, plan) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, 'Member ${bd}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}

(async () => {
  const browser = await chromium.launch();
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'playbook_library', 'scribe_import', 'file_uploads', 'voice_input')");
    await makeMember(2200, "attorney", "att_business");
    await makeMember(2201, "attorney", "att_free");
    await makeMember(2202, "freelancer", "fl_free");

    // ---------- Build a playbook with DELA ----------
    let s = await open(browser, 2200);
    const p = s.page;
    await click(p, "Library");
    let t = await waitFor(p, "Document library");
    ok(t.includes("0 documents (no cap on your plan)"), "the library opens with the count and the plan's cap");
    await click(p, "New document");
    await dela(p).getByLabel("Describe the task").fill("When a new family law client signs, we run a conflict check, send the engagement letter and open the file.");
    await click(p, "Draft it with Dela AI");
    t = await waitFor(p, "Dela AI's questions");
    ok(t.includes("Who signs the engagement letter?") && t.includes("Still missing"), "Dela AI drafts the playbook and asks for what is missing");
    // Home counts the new draft, and "Open the Library" opens the list, not the last playbook (Stacey's test 2026-11-05)
    await click(p, "Home");
    await p.waitForTimeout(800);
    const tile = await dela(p).locator(".stat-tile", { hasText: "Draft documents" }).innerText();
    ok(tile.startsWith("1") || tile.includes("\n1\n") || tile.trim().split("\n").includes("1"), "Home shows 1 draft playbook (" + tile.split("\n").join(" ") + ")");
    await click(p, "Open the Library");
    t = await waitFor(p, "Document library");
    ok(t.includes("1 document"), "Open the Library shows the list of playbooks");
    await dela(p).locator(".work", { hasText: "New client intake" }).first().click();
    t = await waitFor(p, "Dela AI's questions");
    await dela(p).getByLabel("Your answers").fill("The attorney signs. California. The paralegal opens the file in Clio.");
    await click(p, "Fill these in");
    t = await waitFor(p, "Every required part is filled");
    ok(t.includes("Complete: 100%") && t.includes("Version 2"), "the answers fill every required part as version 2");
    await click(p, "Approve");
    t = await waitFor(p, "last approved: version 2");
    ok(t.includes("Approved") && t.includes("next review"), "the administrator approves it and a review date is set");
    await p.screenshot({ path: path.join(SHOTS, "2-playbook-read.png"), fullPage: true });

    // ---------- Chat: a change becomes a suggestion ----------
    await tab(p, "Chat");
    await dela(p).getByLabel("Message about this document").fill("Who runs the conflict check?");
    await click(p, "Send");
    await waitFor(p, "The paralegal runs the conflict check");
    ok(true, "chat answers a question about the playbook");
    await dela(p).getByLabel("Message about this document").fill("Please add a step to send the welcome email");
    await click(p, "Send");
    t = await waitFor(p, "Suggested edits (1)");
    ok(t.includes("Nothing has changed yet: it is waiting on the \"Suggested edits\" tab") && t.includes("Suggested edits ("), "a requested change becomes a suggestion");
    await tab(p, "Suggested edits (1)");
    t = await waitFor(p, "Add a welcome email");
    ok(t.includes("Send the welcome email"), "the suggestion shows what would change");
    await click(p, "Accept");
    t = await waitFor(p, "Version 3");
    ok(t.includes("Draft") && t.includes("last approved: version 2"), "accepting saves version 3, which needs approving again");

    // ---------- Comment with suggested text ----------
    await tab(p, "Read");
    await waitFor(p, "Quality checks");
    await dela(p).getByRole("button", { name: "Comment" }).first().click();
    await dela(p).getByLabel("Comment").fill("Mention the retainer");
    await dela(p).getByText("Suggest new text for this part").click();
    await dela(p).getByLabel("Suggested text").fill("A signed engagement letter, the retainer paid, and an opened file");
    await click(p, "Send");
    await waitFor(p, "Suggested edits (1)");
    await tab(p, "Suggested edits (1)");
    await waitFor(p, "the retainer paid");
    await click(p, "Accept");
    await waitFor(p, "Version 4");
    await tab(p, "Read");
    t = await waitFor(p, "the retainer paid");
    ok(true, "a comment's suggested text is accepted into version 4");
    await tab(p, "Activity");
    t = await waitFor(p, "Accepted a suggestion");
    ok(t.includes("First draft by Dela AI") && t.includes("Dela AI filled in answers") && t.includes("Approved") && t.includes("Suggested a change"), "the activity log lists every event");

    // ---------- Versions: restore ----------
    await tab(p, "Versions");
    await waitFor(p, "Version 2 (approved)");
    await dela(p).getByRole("button", { name: "Restore" }).nth(1).click();
    await waitFor(p, "Restored as version 5");
    ok(true, "an earlier version is restored as a new version");

    // ---------- Exports ----------
    await tab(p, "Export");
    await waitFor(p, "Step checklist (.csv)");
    for (const [label, ext] of [["Word (.docx)", "docx"], ["Markdown (.md)", "md"], ["Step checklist (.csv)", "csv"]]) {
      const [dl] = await Promise.all([p.waitForEvent("download"), click(p, label)]);
      const file = path.join(SHOTS, "export." + ext);
      await dl.saveAs(file);
      ok(dl.suggestedFilename().startsWith("Dela AI - New client intake - v5") && dl.suggestedFilename().endsWith("." + ext) && fs.statSync(file).size > 100, "export downloads as " + ext + " with the title and version in its name");
    }
    ok(fs.readFileSync(path.join(SHOTS, "export.md"), "utf8").includes("1. Run the conflict check"), "the Markdown export holds the numbered steps");

    // ---------- What am I missing ----------
    await click(p, "← Library");
    await click(p, "What am I missing?");
    await waitFor(p, "Conflict check");
    ok(true, "Dela AI suggests playbooks the firm is missing");

    // ---------- Team ----------
    await click(p, "Team");
    await dela(p).getByLabel("BD member ID").fill("2201");
    await click(p, "Add");
    t = await waitFor(p, "Member 2201");
    ok(t.includes("Editor"), "the owner adds an editor (Business has 3 seats)");
    await dela(p).getByRole("button", { name: "Close library team" }).click();

    // ---------- Import from Scribe ----------
    await click(p, "Import from Scribe");
    await waitFor(p, "Import a guide from Scribe");
    const guide = `<!doctype html><html><head><title>File a motion</title><script>window.parent.hacked = 1</script></head><body><h1>File a motion</h1>
      <div><p>Click File, then Save as PDF</p><img src="data:image/png;base64,${PNG64}"></div>
      <div><p>Upload the PDF on the court website</p><img src="https://images.scribehow.com/step2.png"></div>
      <div><p>Upload the filed copy to Clio</p><img src="https://evil.example.com/track.png"></div></body></html>`;
    await dela(p).locator("input[type=file]").first().setInputFiles({ name: "File a motion.html", mimeType: "text/html", buffer: Buffer.from(guide) });
    await click(p, "Read the guide");
    await p.waitForTimeout(300);
    t = await text(p);
    ok(!t.includes("Review your guide"), "without the tick box nothing is read");
    await dela(p).locator("#dela-scribe-tick").check();
    await click(p, "Read the guide");
    t = await waitFor(p, "Review your guide", 15000);
    const vals = await p.evaluate(() => [...document.querySelector(".dela-host").shadowRoot.querySelectorAll("textarea[aria-label^='Step ']")].map((x) => x.value));
    ok(vals.length === 3 && vals[0] === "Click File, then Save as PDF" && vals[2] === "Upload the filed copy to Clio", "the guide's three steps are on the review screen");
    ok(await p.evaluate(() => !window.hacked), "a script inside the Scribe file never runs");
    ok((await dela(p).locator("img[alt^='Screenshot for step']").count()) === 2, "two screenshots kept; the one from an unknown address was skipped");

    // Blur part of the first screenshot
    await dela(p).getByRole("button", { name: "Blur part of this image" }).first().click();
    const canvas = dela(p).locator("canvas");
    await canvas.waitFor();
    const box = await canvas.boundingBox();
    await p.mouse.move(box.x + 5, box.y + 5);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width - 5, box.y + box.height - 5);
    await p.mouse.up();
    await click(p, "Save the blurred screenshot");
    await waitFor(p, "Blurred screenshot saved");
    const dropped = await sql("select count(*)::int n from files where name like 'Scribe File a motion step 1%' and status = 'deleted'");
    ok(dropped[0].n === 1, "the unblurred original is deleted");

    await dela(p).getByLabel("Step 2").fill("Upload the PDF on the court e-filing website");
    await dela(p).getByLabel("Step 2").blur();
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(SHOTS, "2-scribe-review.png"), fullPage: true });
    await click(p, "Build my document");
    t = await waitFor(p, "File a motion", 10000);
    await waitFor(p, "Complete: 100%");
    t = await text(p);
    ok(t.includes("Screenshot"), "the built playbook keeps the screenshots with their steps");
    const src = await sql("select source from playbooks where title = 'File a motion' and source = 'scribe'");
    ok(src[0] && src[0].source === "scribe", "the playbook records it came from Scribe");

    // ---------- Step 76: connect the firm's Scribe account and pick a guide from the list (Stacey 2026-11-23) ----------
    const sr = (fn, arg) => p.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
    await click(p, "← Library");
    await waitFor(p, "Document library");
    await click(p, "Import from Scribe");
    await waitFor(p, "From an exported file");
    await p.waitForTimeout(500);
    ok(await sr("return !r.querySelector('#scribe-card')"), "with the switch off the page offers the file import only");
    await sql("update feature_switches set state = 'everyone' where key = 'scribe_connect'");
    await click(p, "Cancel");
    await click(p, "Import from Scribe");
    await waitFor(p, "From your Scribe account");
    ok(await sr("var c = r.querySelector('#scribe-card'), f = r.querySelector('#scribe-file'); return c.compareDocumentPosition(f) & 4 && r.querySelector('#scribe-key').type === 'password' && !!r.querySelector('label[for=scribe-key]')"), "the account card sits above the file card, and the key box is a labelled password box");
    await click(p, "Connect Scribe");
    await waitFor(p, "Paste the key from Scribe first.");
    await dela(p).locator("#scribe-key").fill("not a key");
    await click(p, "Connect Scribe");
    await waitFor(p, "That does not look like a Scribe key.");
    await dela(p).locator("#scribe-key").fill("sc_browsertest1234567890.wrongkey");
    await click(p, "Connect Scribe");
    t = await waitFor(p, "Scribe did not accept this key.");
    ok(t.includes("Nothing was saved."), "a key Scribe refuses is not saved, and the page says so");
    await dela(p).locator("#scribe-key").fill("sc_browsertest1234567890.noplan");
    await click(p, "Connect Scribe");
    await waitFor(p, "plan does not include the connection");
    ok((await sql("select count(*)::int n from scribe_connections"))[0].n === 0, "no connection is stored for a refused key");
    await dela(p).locator("#scribe-key").fill("sc_browsertest1234567890.isgood");
    await click(p, "Connect Scribe");
    t = await waitFor(p, "Showing 25 of 27 guides.", 15000);
    ok(t.includes("Connected") && t.includes("Key ending in good") && t.includes("Serve a subpoena") && t.includes("3 steps") && !t.includes("isgood"), "connected: the card shows the last 4 characters, never the key, and lists the firm's guides");
    ok(await sr("return !r.querySelector('#scribe-key')"), "the key box is gone once connected");
    const sealed = await sql("select ciphertext, last4 from scribe_connections where status = 'active'");
    ok(sealed.length === 1 && sealed[0].ciphertext.startsWith("v1.") && !sealed[0].ciphertext.includes("isgood") && sealed[0].last4 === "good", "the key is stored sealed");
    await click(p, "Show more guides");
    await waitFor(p, "Showing 27 of 27 guides.");
    ok(await sr("return r.querySelector('#scribe-more').style.display === 'none' && r.querySelectorAll('#scribe-list li').length === 27"), "Show more brings the rest, then goes away");
    await dela(p).locator("#scribe-q").fill("subpoena");
    await dela(p).locator("#scribe-q").press("Enter");
    await waitFor(p, "1 guide fits.");
    ok(await sr("return r.querySelectorAll('#scribe-list li').length === 1"), "the search narrows the list");
    await p.screenshot({ path: path.join(SHOTS, "2-scribe-account.png"), fullPage: true });
    await dela(p).getByRole("button", { name: "Import Serve a subpoena" }).click();
    await waitFor(p, "Tick the box");
    ok(!(await text(p)).includes("Review your guide"), "without the tick box nothing is read from Scribe");
    await dela(p).locator("#dela-scribe-tick").check();
    await dela(p).getByRole("button", { name: "Import Serve a subpoena" }).click();
    await waitFor(p, "Review your guide", 15000);
    const sv = await p.evaluate(() => [...document.querySelector(".dela-host").shadowRoot.querySelectorAll("textarea[aria-label^='Step ']")].map((x) => x.value));
    ok(sv.length === 3 && sv[0] === "Open the subpoena form" && sv[2] === "Send it to the process server", "the guide's three steps are on the review screen: " + JSON.stringify(sv));
    ok((await dela(p).locator("img[alt^='Screenshot for step']").count()) === 1, "the screenshot from Scribe's address came in; the one from an unknown address was skipped");
    ok((await sql("select source from playbook_imports where title = 'Serve a subpoena'"))[0].source === "scribe", "the import is recorded as coming from Scribe");
    // Disconnect asks once, erases the key, and the connect form comes back
    await click(p, "← Library");
    await waitFor(p, "Document library");
    await click(p, "Import from Scribe");
    await waitFor(p, "Key ending in good");
    await click(p, "Disconnect");
    await waitFor(p, "Disconnect this Scribe account?");
    await click(p, "Keep it connected");
    ok((await sql("select count(*)::int n from scribe_connections where status = 'active'"))[0].n === 1, "Keep it connected changes nothing");
    await click(p, "Disconnect");
    await click(p, "Yes, disconnect");
    await waitFor(p, "Disconnected. The saved key was erased.");
    ok(await sr("return !!r.querySelector('#scribe-key')") && (await sql("select ciphertext from scribe_connections"))[0].ciphertext === "removed", "after disconnecting the sealed key is erased and the connect form is back");
    // Leave it connected for the editor's check below
    await dela(p).locator("#scribe-key").fill("sc_browsertest1234567890.isgood");
    await click(p, "Connect Scribe");
    await waitFor(p, "Showing 25 of 27 guides.", 15000);
    await s.ctx.close();

    // ---------- Editor in the firm's library ----------
    s = await open(browser, 2201);
    await click(s.page, "Library");
    await waitFor(s.page, "Document library");
    await dela(s.page).getByLabel("Library").selectOption({ index: 1 });
    t = await waitFor(s.page, "New client intake");
    ok(t.includes("Your access to this Library: Editor"), "the editor opens the firm's library from the picker");
    ok(!t.includes("Team"), "only the administrator manages the team");
    // Step 76: an editor uses the firm's Scribe connection and cannot see or change the key
    await click(s.page, "Import from Scribe");
    t = await waitFor(s.page, "Showing 25 of 27 guides.", 15000);
    ok(t.includes("Key ending in good") && (await dela(s.page).getByRole("button", { name: "Disconnect", exact: true }).count()) === 0 && (await dela(s.page).locator("#scribe-key").count()) === 0, "an editor sees the firm's guides, with no key box and no Disconnect");
    await click(s.page, "Cancel");
    await waitFor(s.page, "New client intake");
    await dela(s.page).getByText("New client intake").first().click();
    await waitFor(s.page, "Complete:");
    t = await text(s.page);
    ok((await dela(s.page).getByRole("button", { name: "Approve", exact: true }).count()) === 0 && t.includes("Send for review"), "an editor can send for review but not approve");
    await s.ctx.close();

    // Upload a file right on the New playbook page and draft from it alone (Stacey 2026-11-05)
    s = await open(browser, 2200);
    await click(s.page, "Library");
    await waitFor(s.page, "Document library");
    await click(s.page, "New document");
    await click(s.page, "Upload a new file");
    await dela(s.page).getByLabel("Choose a file").setInputFiles({ name: "Billing steps.txt", mimeType: "text/plain", buffer: Buffer.from("Step 1. Pull the time entries.\nStep 2. Review the draft invoices.\nStep 3. Send the invoices.") });
    await click(s.page, "Upload");
    t = await waitFor(s.page, "Tick the box");
    ok(t.includes("Tick the box to confirm"), "uploading here needs the no client information tick");
    await dela(s.page).getByLabel("This file has no sensitive data", { exact: false }).check();
    await click(s.page, "Upload");
    t = await waitFor(s.page, "is ready. Dela AI will draft from it", 15000);
    ok(t.includes("Billing steps.txt is ready"), "the file uploads from the New playbook page");
    await click(s.page, "Draft it with Dela AI");
    t = await waitFor(s.page, "Dela AI's questions", 15000);
    ok(t.includes("Dela AI's questions"), "Dela AI drafts from the uploaded file with no description");
    await s.ctx.close();

    // Phone
    s = await open(browser, 2200, { width: 390, height: 844 });
    await click(s.page, "Library");
    await waitFor(s.page, "Document library");
    ok(await s.page.evaluate(() => document.documentElement.scrollWidth) <= 392, "the library fits a phone screen");
    await s.page.screenshot({ path: path.join(SHOTS, "2-library-phone.png") });
    await s.ctx.close();

    // ---------- Step 45: Ask DELA as a chat-first workspace ----------
    await sql("update feature_switches set state = 'everyone' where key = 'ask_dela_workspace'; select 1");
    s = await open(browser, 2200, { width: 1280, height: 900 });
    await click(s.page, "Ask Dela AI");
    t = await waitFor(s.page, "What Dela AI is using");
    ok(t.includes("What would you like to get off your plate?") && t.includes("Describe the work or what keeps going wrong. We'll work through it together.") && t.includes("+ New chat"), "Ask Dela AI opens on a blank chat with the question, and New chat is a secondary button");
    ok(t.includes("Naming a document in your message does not attach it.") && /Documents \(0 of 3\)/.test(t) && t.includes("None chosen.") && t.includes("Choose a document or send a message. The actions that fit appear here."), "the panel says what Dela AI is using: nothing chosen yet, and no next action before a message");
    const cols = await s.page.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const a = r.querySelector(".aw-main").getBoundingClientRect(), b = r.querySelector(".aw-side").getBoundingClientRect(); return b.left > a.right - 1; });
    ok(cols, "at 1280 wide the panel sits beside the chat");
    await click(s.page, "Add a document");
    await dela(s.page).locator(".aw-opt input").first().check();
    t = await text(s.page);
    ok(/Documents \(1 of 3\)/.test(t) && t.includes("Approved, version") && await dela(s.page).getByRole("button", { name: /^Remove .* from this chat$/ }).count() === 1, "a chosen document is listed with its type and approved version, and can be removed");
    // ChatGPT check 12: after an answer the DELA actions count is read again, without leaving the page
    const reread = [];
    s.page.on("request", (q) => { const u = q.url(); if (/\/api\/(ai|usage)(\?|$)/.test(u)) reread.push(u.split("/api")[1]); });
    await dela(s.page).getByLabel("Your message", { exact: true }).fill("Please ask me what you need about intake");
    await click(s.page, "Send");
    t = await waitFor(s.page, "Suggested answers", 15000);
    await s.page.waitForTimeout(600);
    ok(reread.includes("/ai") && reread.includes("/usage") && await dela(s.page).locator("#chat-credits").count() === 1, "after an answer the Dela AI actions left are read again on the same page: " + reread.join(", "));
    ok(t.includes("I used your document.") && t.includes("Which matters does this cover?") && !t.includes("CHOICES:") && !t.includes("QUESTION:"), "Dela AI answered from the chosen document and its one question shows as text, with the choices as buttons");
    const before45 = (await sql("select count(*)::int n from ai_messages"))[0].n;
    await click(s.page, "New matters only");
    await s.page.waitForTimeout(300);
    ok(await dela(s.page).getByLabel("Your message", { exact: true }).inputValue() === "New matters only" && (await sql("select count(*)::int n from ai_messages"))[0].n === before45, "a choice only fills the message box; nothing is sent");
    t = await text(s.page);
    ok(t.includes("Create a draft from this chat →") && t.includes("Starting a new chat keeps your earlier chats and drafts."), "after a message, the next actions fit the chat");
    await s.page.setViewportSize({ width: 320, height: 800 });
    await s.page.waitForTimeout(350);
    ok(await s.page.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const a = r.querySelector(".aw-main").getBoundingClientRect(), b = r.querySelector(".aw-side").getBoundingClientRect(); return document.documentElement.scrollWidth <= window.innerWidth + 1 && b.top >= a.bottom - 1; }), "320 wide: one column, the panel under the chat, no sideways scrolling");
    await s.page.setViewportSize({ width: 1280, height: 900 });
    await s.page.waitForTimeout(250);
    await s.page.screenshot({ path: path.join(SHOTS, "ask-dela-workspace.png"), fullPage: true });
    // A draft from the chat: the chat is its material, the draft stays linked, nothing is approved
    await dela(s.page).locator("#aw-draft").click();
    await s.page.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot; const ta = r.querySelector('textarea[aria-label="Describe the task"], textarea[aria-label^="Paste an existing checklist"]'); return ta && ta.value.includes("Me: Please ask me what you need about intake"); }, null, { timeout: 15000 });
    ok(true, "Create a draft from this chat opens New document with the chat as its material");
    await click(s.page, "Draft it with Dela AI");
    await waitFor(s.page, "Dela AI's questions", 15000);
    const linked = await sql("select p.status, p.approved_version, (select saved_at is not null from ai_chats c where c.id = p.from_chat) kept from playbooks p where p.from_chat is not null");
    ok(linked.length === 1 && linked[0].status === "draft" && linked[0].approved_version === null && linked[0].kept === true, "one draft, linked to its chat, not approved, and the chat is kept: " + JSON.stringify(linked));
    await click(s.page, "Ask Dela AI");
    t = await waitFor(s.page, "Drafts from this chat");
    ok(/Documents \(1 of 3\)/.test(t), "back in the chat: its draft is listed and its document is still chosen");
    // ---------- Step 46: DELA instructions ----------
    t = await waitFor(s.page, "No firm guidance yet.");
    await click(s.page, "Open Dela AI instructions");
    t = await waitFor(s.page, "What should Dela AI do differently?");
    ok(t.includes("Firm guidance (0)") && t.includes("My preferences (0)") && t.includes("Change history") && t.includes("It does not change how Dela AI works until the administrator approves it."), "Dela AI instructions opens in place of the chat, with its three tabs and the proposal note");
    await dela(s.page).locator("#rule-go").click();
    await s.page.waitForTimeout(200);
    ok((await dela(s.page).locator("#rules-say").innerText()).includes("Write at least a few words."), "an empty instruction is refused in words");
    await dela(s.page).locator("#rule-new").fill("For intake work, ask who confirms missing documents before preparing a handoff.");
    await dela(s.page).locator("#rule-go").click();
    t = await waitFor(s.page, "Proposed, not in use");
    ok(t.includes("Firm guidance (1)") && t.includes("Dela AI does not follow it until the Library administrator approves it.") && (await sql("select count(*)::int n from firm_rules where status = 'approved'"))[0].n === 0, "a new line is a proposal: listed, labeled not in use, and nothing is approved");
    await dela(s.page).getByRole("button", { name: /^Approve: / }).click();
    t = await waitFor(s.page, "Approved, in use");
    ok(t.includes("1 line of firm guidance in use") && await dela(s.page).getByRole("button", { name: /^Retire: / }).count() === 1, "the administrator approves it; the panel counts it and it can be retired");
    await dela(s.page).locator("#rules-tab-personal").click();
    await dela(s.page).locator("#rule-new").fill("Give me checklists as numbered steps.");
    await dela(s.page).locator("#rule-go").click();
    t = await waitFor(s.page, "My preferences (1)");
    ok(t.includes("In use") && t.includes("1 preference of your own"), "a preference is the person's own and is in use at once");
    await dela(s.page).locator("#rules-tab-history").click();
    t = await waitFor(s.page, "Firm guidance. Proposed by you");
    ok(t.includes("Your preference."), "the change history lists both, with who and when");
    await click(s.page, "← Back to the chat");
    await waitFor(s.page, "Drafts from this chat");
    await click(s.page, "+ New chat");
    t = await waitFor(s.page, "None chosen.");
    ok(!t.includes("Drafts from this chat") && (await sql("select count(*)::int n from ai_chats where archived_at is null and person_id = (select id from people where bd_member_id = 2200)"))[0].n >= 1, "New chat starts clean and the earlier chat is still stored");
    await s.ctx.close();

    // ---------- Step 75a: the Ask DELA workspace as the ten workflow mockups draw it ----------
    await sql("update feature_switches set state = 'everyone' where key in ('new_layout', 'dela_workspace_v2', 'recorder', 'automate_delegate', 'ai_helpers', 'client_details_allowed'); select 1");
    try {
      s = await open(browser, 2200, { width: 1500, height: 950 });
      // Stacey 2026-11-24: where the website carries Userback's feedback button, DELA tells it who the member is
      await s.page.evaluate(() => { window.Userback = { identify: (id, info) => { window.__ub = { id: id, info: info }; } }; });
      await click(s.page, "Ask Dela AI");
      // Step 77 (Stacey's mockup of 2026-11-23, "EXACTLY (colors & all)"): the first screen of Ask DELA
      t = await waitFor(s.page, "Conversation context");
      const sr77 = (fn) => s.page.evaluate((f) => new Function("r", f)(document.querySelector(".dela-host").shadowRoot), fn);
      await dela(s.page).locator("#dw-add-improve").waitFor({ state: "visible", timeout: 10000 });
      const first = await sr77(`const q = (x) => r.querySelector(x), cs = (x, p) => getComputedStyle(q(x))[p], b = (x) => q(x).getBoundingClientRect();
        return { h1: q(".dw-head-ask h1").textContent, sub: q(".dw-head-ask .dw-sub").textContent, ico: cs(".dw-ico", "backgroundColor"), acts: [...r.querySelectorAll(".dw-head-acts button")].map((x) => x.textContent.trim()),
          hero: q("#dw-hero-h").textContent, heroBg: cs(".dw-hero", "backgroundImage"), art: q(".dw-art").getAttribute("aria-hidden"), line: q("#dw-ctx-line").textContent, manage: q("#dw-manage").textContent.trim(),
          ph: q("#dw-msg").placeholder, row: [...r.querySelectorAll(".dw-composer-row > *")].filter((x) => getComputedStyle(x).display !== "none").map((x) => x.textContent.trim()).filter(Boolean), send: cs(".dw-send", "backgroundColor"), lock: q("#dw-lock span.grow").textContent, usage1: q("#dw-lock #dw-usage-link").textContent + "#" + !!q(".dw-credits") + "#" + q("#chat-credits").textContent + "#" + q("#dw-lock .dw-usage").textContent.slice(0, 9),
          startH: q("#dw-start-h").textContent, starts: [...r.querySelectorAll(".dw-start b")].map((x) => x.textContent), tints: [...r.querySelectorAll(".dw-start")].map((x) => getComputedStyle(x).backgroundColor),
          oldNav: !!q(".dw-nav"), oldCap: !!q(".dw-capture"), example: !!q("#chat-example"), w: Math.round(b(".dw-wrap").width),
          side: b(".dw-hero").right <= b("#aw-using").left + 1 && Math.abs(b(".dw-hero").top - b("#aw-using").top) < 2, boxIn: b(".dw-fresh").right < b("#aw-using").right - 40 && b(".dw-fresh").top >= b(".dw-hero").bottom,
          oneRow: new Set([...r.querySelectorAll(".dw-start")].map((x) => Math.round(x.getBoundingClientRect().top))).size === 1, sendRight: b(".dw-send").right > b("#dw-msg").right - 4, over: [...r.querySelectorAll(".dw-first *")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === "visible").length };`);
      ok(first.h1 === "Ask Dela AI" && first.sub === "Your delegation partner for processes, playbooks and getting work done." && first.acts.join("|") === "Chats & pages|New chat", "the title row has the sparkle square, the title, the one sentence, and the buttons Chats & pages and New chat: " + JSON.stringify(first.acts));
      ok(first.hero === "What would you like to get off your plate?" && t.includes("Describe a task, recurring problem, or process you want to improve.") && first.art === "true", "the blue band asks the one question, and its drawing is hidden from screen readers");
      ok(first.line === "No firm profile yet · No playbooks selected" || first.line === "Firm profile in use · No playbooks selected", "Conversation context says in one line what Dela AI reads, from the firm's own records: " + first.line);
      ok(first.manage === "Manage" && first.ph === "Tell Dela AI what you need help with..." && first.row.join("|") === "Add|Talk|Record my screen|Improve my request|Send" && first.sendRight, "one message box with Add, Talk, Record my screen, Improve my request and Send (Stacey 2026-11-24: the last two are buttons of their own): " + first.row.join("|"));
      ok(first.lock === "Never enter sensitive data: SSNs, account numbers, health details, passwords. Client names and case facts are fine.", "the line under the box is Stacey's client information rule, in the mockup's place");
      ok(first.usage1.startsWith("View details#false#") && first.usage1.split("#")[2].length > 10 && first.usage1.endsWith("#AI usage:"), "the first screen shows AI usage: View details in the same strip, as the conversation does (Stacey 2026-11-23); the number is kept for screen readers: " + first.usage1);
      ok(first.startH === "Not sure where to start?" && first.starts.join("|") === "Find work to delegate|Create a playbook|Improve a process", "three ways to start: " + first.starts.join("|"));
      ok(first.ico === "rgb(245, 235, 241)" && first.heroBg.includes("rgb(220, 237, 254)") && first.send === "rgb(146, 35, 70)" && first.tints.join("|") === "rgb(232, 241, 254)|rgb(228, 247, 243)|rgb(255, 242, 230)", "the colors are the mockup's: pink square, blue band, dark red Send, and the blue, teal and peach cards: " + JSON.stringify([first.ico, first.send, first.tints]));
      ok(!first.oldNav && !first.oldCap && !first.example, "the left menu, the three large buttons and the example are gone from this page");
      ok(first.w < 820 || (first.side && first.boxIn && first.oneRow), "on a wide screen the band and the context card sit side by side, the message box ends before the context card's edge, and the three cards share one row (page area " + first.w + ")");
      ok(first.over === 0, "nothing on the first screen runs past its box");
      await s.page.screenshot({ path: path.join(SHOTS, "77-ask-dela-first.png"), fullPage: true });
      await s.page.waitForFunction(() => !!window.__ub, null, { timeout: 10000 });
      const ub = await s.page.evaluate(() => ({ told: window.__ub, kept: window.Userback.user_data }));
      ok(ub.told.id === "2200" && ub.kept.id === "2200" && /@test\.invalid$/.test(ub.told.info.email) && ub.told.info.name.length > 0, "the feedback button is told the member's number, name and email, and nothing else: " + JSON.stringify(ub.told));
      // "+ Add": the ways to show DELA the work. The keyboard opens it, moves in it and closes it.
      await dela(s.page).locator("#dw-add").focus();
      await s.page.keyboard.press("ArrowDown");
      const addList = await sr77(`return { open: r.querySelector("#dw-add").getAttribute("aria-expanded"), items: [...r.querySelectorAll("#dw-add-list .dw-item b")].map((x) => x.textContent), at: (r.activeElement || {}).id }`);
      ok(addList.open === "true" && addList.items.join("|") === "Add a playbook as a source|Upload screenshots|Attach a file|Import from Scribe" && addList.at === "dw-add-source", "Add opens from the keyboard with a playbook as a source, Upload screenshots, Attach a file and Import from Scribe; Record my screen and Improve my request are no longer in it: " + JSON.stringify(addList));
      await s.page.keyboard.press("Escape");
      ok((await sr77(`return r.querySelector("#dw-add").getAttribute("aria-expanded") + "|" + getComputedStyle(r.querySelector("#dw-add-list")).display + "|" + (r.activeElement || {}).id`)) === "false|none|dw-add", "Escape closes the list and the Add button has the focus again");
      await dela(s.page).locator("#dw-add-improve").click();
      ok(await sr77(`return getComputedStyle(r.querySelector("#dw-improve")).display !== "none" && /Uses 1 Dela AI action/.test(r.querySelector("#dw-improve").textContent) && r.querySelector("#dw-add-improve").getAttribute("aria-expanded") === "true"`), "the button Improve my request opens its line with what it costs, before anything is used");
      await dela(s.page).locator("#dw-add-improve").click();
      ok(await sr77(`return getComputedStyle(r.querySelector("#dw-improve")).display === "none"`), "a second click closes it");
      // Step 79: screenshots are uploaded right in the message box and attached to the message
      await dela(s.page).locator("#dw-msg").fill("Kept while uploading");
      await dela(s.page).locator("#dw-shot-file").setInputFiles([{ name: "Intake screen.png", mimeType: "image/png", buffer: Buffer.from(PNG64, "base64") }, { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("x") }]);
      await dela(s.page).locator(".dw-composer .chips").waitFor({ timeout: 15000 });
      const shot = await sr77(`return { chips: [...r.querySelectorAll(".dw-composer .chips > span")].map((x) => x.textContent.replace("×", "").trim()), msg: r.querySelector("#dw-msg").value }`);
      ok(shot.chips.join("|") === "Intake screen.png" && shot.msg === "Kept while uploading", "a chosen screenshot is uploaded and attached; a file that is not a picture is left out; what was typed stays: " + JSON.stringify(shot));
      ok((await sql("select count(*)::int n from files where name = 'Intake screen.png' and status = 'ready'"))[0].n === 1, "the screenshot is saved to the firm's Files and passed the check");
      await dela(s.page).getByRole("button", { name: "Remove Intake screen.png" }).click();
      ok((await dela(s.page).locator(".dw-composer .chips").count()) === 0, "the screenshot can be taken off the message again");
      await dela(s.page).locator("#dw-msg").fill("");
      await dela(s.page).locator("#dw-cap-record").click();
      await waitFor(s.page, "Record a process", 15000);
      ok(true, "Record my screen opens the recorder");
      await click(s.page, "Ask Dela AI");
      await waitFor(s.page, "Conversation context", 15000);
      await dela(s.page).locator("#dw-add").click();
      await dela(s.page).locator("#dw-cap-scribe").click();
      await waitFor(s.page, "Read the guide", 15000);
      ok(true, "Import from Scribe in the Add list opens the Scribe import");
      await click(s.page, "Ask Dela AI");
      await waitFor(s.page, "Conversation context", 15000);
      // The three starting cards go where they say
      await dela(s.page).locator("#dw-start-create").click();
      await waitFor(s.page, "Draft it with Dela AI", 15000);
      ok(true, "Create a playbook opens a new document");
      await click(s.page, "Ask Dela AI");
      await waitFor(s.page, "Conversation context", 15000);
      // "Chats & pages": the earlier chats and the workspace pages
      await dela(s.page).locator("#dw-pages").click();
      const pg = await sr77(`return { chats: r.querySelectorAll("#dw-pages-list .dw-chat").length, kept: r.querySelector("#chat-kept").textContent, items: [...r.querySelectorAll("#dw-pages-list .dw-item")].map((x) => x.textContent.trim()), right: r.querySelector("#dw-pages-list").getBoundingClientRect().right <= r.querySelector(".dw-wrap").getBoundingClientRect().right + 2 }`);
      ok(pg.chats >= 1 && pg.kept === "Chats and drafts remain separate records. Starting a new chat does not delete previous work." && pg.items[0] === "My playbooks" && pg.items[pg.items.length - 1] === "Dela AI instructions" && pg.right, "Chats & pages lists the earlier chats, says a new chat deletes nothing, and lists the workspace pages: " + pg.items.join(", "));
      await s.page.mouse.click(5, 400);
      ok((await sr77(`return getComputedStyle(r.querySelector("#dw-pages-list")).display`)) === "none", "a click elsewhere closes the list");
      // Step 78 (Stacey 2026-11-23: "only show the most recent 3-5 ... the user can still pull in older context items easily"):
      // "Manage" opens the source picker: what is selected, the five changed most recently, and a search over all of them
      await dela(s.page).locator("#dw-manage").click();
      await dela(s.page).locator("#dw-src").waitFor({ timeout: 8000 });
      const pick = await sr77(`const d = r.querySelector("#dw-src"); return { modal: d.getAttribute("aria-modal"), at: (r.activeElement || {}).id, caps: [...d.querySelectorAll(".dw-cap")].map((x) => x.textContent), rows: d.querySelectorAll(".dw-src-row").length, count: r.querySelector("#dw-src-count").textContent }`);
      ok(pick.modal === "true" && pick.at === "dw-src-q" && pick.caps.join("|") === "Selected for this chat|Changed most recently" && pick.rows >= 1 && pick.rows <= 5 && pick.count.startsWith("0 of 3 selected"), "the source picker opens with the search box in focus and at most five recent playbooks: " + JSON.stringify(pick));
      await dela(s.page).locator("#dw-src-q").fill("zzz-nothing");
      ok((await dela(s.page).locator("#dw-src-list").innerText()).includes("No playbook has those words in its name."), "a search with no match says so");
      await dela(s.page).locator("#dw-src-q").fill("client intake");
      await dela(s.page).locator("#dw-src .dw-src-row").first().waitFor();
      const hit = await sr77(`const rows = [...r.querySelectorAll("#dw-src .dw-src-row")]; return { n: rows.length, first: rows[0].textContent, cap: r.querySelector("#dw-src .dw-cap").textContent }`);
      ok(hit.n >= 1 && /New client intake/.test(hit.first) && /Approved, version/.test(hit.first) && /fit/.test(hit.cap), "typing part of a name finds a playbook that is not among the recent ones: " + JSON.stringify(hit));
      await dela(s.page).locator("#dw-src .dw-src-row").first().getByRole("button", { name: /^Select .* for this chat$/ }).click();
      await dela(s.page).locator("#dw-src-q").fill("");
      const sel1 = await sr77(`const d = r.querySelector("#dw-src"); return { count: r.querySelector("#dw-src-count").textContent, on: d.querySelectorAll(".dw-src-row.on").length, remove: [...d.querySelectorAll(".dw-src-row.on button")].map((x) => x.textContent) }`);
      ok(sel1.count.startsWith("1 of 3 selected") && sel1.on === 1 && sel1.remove.join("") === "Remove", "one click selects it; it moves under Selected with a Remove button: " + JSON.stringify(sel1));
      await s.page.keyboard.press("Escape");
      ok((await dela(s.page).locator("#dw-src").count()) === 0 && (await sr77(`return (r.activeElement || {}).id`)) === "dw-manage" && (await dela(s.page).locator("#dw-ctx-line").innerText()).endsWith("1 playbook selected"), "Escape closes the picker, the focus goes back to Manage, and the card's line counts the selection");
      await dela(s.page).locator("#dw-add").click();
      ok(await dela(s.page).locator("#dw-add-source").count() === 1, "Add also offers a playbook as a source");
      await s.page.keyboard.press("Escape");
      // On a short screen the message box still covers nothing
      await s.page.setViewportSize({ width: 1500, height: 520 });
      await s.page.waitForTimeout(200);
      ok((await sr77(`return getComputedStyle(r.querySelector(".dw-fresh .composer")).position`)) === "static", "Fix: on a new chat the message box sits in its own place, also on a short screen");
      // Narrow: everything stacks and nothing is cut
      await s.page.setViewportSize({ width: 420, height: 900 });
      await s.page.waitForTimeout(300);
      const narrow = await sr77(`const b = (x) => r.querySelector(x).getBoundingClientRect(); return { stack: b("#aw-using").top >= b(".dw-hero").bottom, cards: new Set([...r.querySelectorAll(".dw-start")].map((x) => Math.round(x.getBoundingClientRect().top))).size, wide: r.querySelector(".dela").scrollWidth <= r.querySelector(".dela").clientWidth + 1 }`);
      ok(narrow.stack && narrow.cards === 3 && narrow.wide, "on a narrow screen the context card goes under the band, the three cards stack, and the page does not scroll sideways: " + JSON.stringify(narrow));
      await s.page.setViewportSize({ width: 1500, height: 950 });
      await s.page.waitForTimeout(200);
      // Step 78: a conversation in progress, as the second mockup draws it
      await dela(s.page).locator("#dw-msg").fill("Which intake steps could a freelancer do?");
      await dela(s.page).locator(".dw-send").click();
      await dela(s.page).locator(".dw-2 .dw-turn.ai .dw-ans-acts").first().waitFor({ timeout: 20000 });
      const going = await sr77(`const q = (x) => r.querySelector(x), b = (x) => q(x).getBoundingClientRect(), cs = (x, p) => getComputedStyle(q(x))[p];
        return { hero: !!q(".dw-hero"), starts: !!q(".dw-start"), top: !!q(".dw-chat-top"), me: q(".dw-turn.me .msg.user").textContent, meRight: b(".dw-turn.me .dw-av").left > b(".dw-turn.me .msg.user").right - 2, av: q(".dw-turn.me .dw-av").textContent.length,
          text: q(".dw-ans-text").textContent, bar: q(".dw-srcbar").textContent, okH: (q(".dw-tasks.ok h3") || {}).textContent, okRows: [...r.querySelectorAll(".dw-tasks.ok li b")].map((x) => x.textContent), keepRows: [...r.querySelectorAll(".dw-tasks.keep li b")].map((x) => x.textContent),
          chips: [...r.querySelectorAll(".dw-chip")].map((x) => x.textContent), acts: [...r.querySelectorAll(".dw-ans-acts button")].map((x) => x.textContent.trim()), all: q(".dw-conv").textContent,
          ctxLine: q("#dw-ctx-line").textContent, sel: [...r.querySelectorAll("#aw-using .dw-srcsel b")].map((x) => x.textContent), manage: q("#dw-manage").textContent.trim(), next: q("#dw-next-h").textContent + "|" + q("#dw-next-p").textContent,
          under: b(".dw-2 .composer").top >= b(".dw-msgs").bottom - 2, ph: q("#dw-msg").placeholder, usage: q(".dw-usage").innerText + "#" + q("#dw-usage-link").textContent + "#" + Math.round(b("#dw-lock").height), newBg: cs("#chat-new", "backgroundColor"), meBg: cs(".dw-turn.me .msg.user", "backgroundColor"), okBg: q(".dw-tasks.ok h3") ? cs(".dw-tasks.ok h3", "backgroundColor") : "", nextBg: cs("#aw-next", "backgroundColor"), side: b(".dw-conv").right <= b("#aw-using").left + 1 };`);
      ok(!going.hero && !going.starts && !going.top && going.me === "Which intake steps could a freelancer do?" && going.meRight && going.av >= 1, "the member's words sit at the right in a blue bubble with their initials; the band and cards are gone");
      ok(going.text.startsWith("Based on your intake process") && !going.all.includes("TASK:") && /New client intake/.test(going.bar) && /Version \d+ · Approved/.test(going.bar) && going.bar.includes("View source"), "Dela AI's answer names the playbook it used, with its version and View source: " + going.bar);
      ok(going.okH === "Tasks that can be delegated" && going.okRows.join("|") === "Run the conflict search" && going.chips.includes("Source: Step 1") && !going.all.includes("A step that is not there") && !going.all.includes("Not attached"), "the tasks Dela AI named are listed with the real step each comes from; a step or a playbook that does not exist is never shown: " + JSON.stringify([going.okRows, going.keepRows, going.chips]));
      ok(going.acts.includes("Review delegation tasks") && going.acts.includes("Correct Dela AI's understanding"), "the next steps sit under the answer: " + going.acts.join(", "));
      ok(going.ctxLine === "The sources Dela AI can use for this conversation." && going.sel.length === 1 && /New client intake/.test(going.sel[0]) && going.manage === "Manage sources", "the context card shows only what is selected, and Manage sources: " + JSON.stringify(going.sel));
      ok(going.next.startsWith("What happens next?|Review the suggested tasks") && going.next.includes("Nothing is published or shared until you decide to proceed."), "What happens next says what to do and that nothing is published");
      ok(going.under && going.ph === "Ask a follow-up or describe the next step..." && going.usage.includes("AI usage:") && going.usage.split("#")[1] === "View details" && Number(going.usage.split("#")[2]) < 90 && going.side, "the message box is under the messages, with the safety line and AI usage in one strip");
      ok(going.newBg === "rgb(146, 35, 70)" && going.meBg === "rgb(220, 235, 251)" && going.okBg === "rgb(227, 244, 234)" && going.nextBg === "rgb(253, 241, 228)", "the colors are the mockup's: dark red New chat, blue bubble, green task heading, peach What happens next: " + JSON.stringify([going.newBg, going.meBg, going.okBg, going.nextBg]));
      await s.page.screenshot({ path: path.join(SHOTS, "78-ask-dela-conversation.png"), fullPage: true });
      await dela(s.page).locator("#dw-correct").click();
      ok((await dela(s.page).locator("#dw-msg").inputValue()).startsWith("That is not quite right. Correction: ") && (await sr77(`return (r.activeElement || {}).id`)) === "dw-msg", "Correct Dela AI's understanding puts a start in the message box and sends nothing");
      await dela(s.page).locator("#dw-msg").fill("");
      // The sources are kept with the answer: they are there again after the page is opened anew
      await s.page.reload();
      await waitFor(s.page, "Conversation context", 20000);
      await dela(s.page).locator("#dw-pages").click();
      const pg2 = await sr77(`return { caps: [...r.querySelectorAll("#dw-pages-list .dw-cap")].map((x) => x.textContent), save: !!r.querySelector("#dw-chat-save"), del: !!r.querySelector("#dw-chat-del"), q: !!r.querySelector("#dw-pages-q") }`);
      if (pg2.caps[0] !== "This chat") { await dela(s.page).locator("#dw-pages-list .dw-chat").first().click(); await dela(s.page).locator(".dw-2 .dw-turn.ai").first().waitFor({ timeout: 15000 }); await dela(s.page).locator("#dw-pages").click(); }
      const pg3 = await sr77(`return { caps: [...r.querySelectorAll("#dw-pages-list .dw-cap")].map((x) => x.textContent), save: !!r.querySelector("#dw-chat-save"), del: !!r.querySelector("#dw-chat-del"), q: !!r.querySelector("#dw-pages-q") }`);
      ok(pg3.caps.join("|") === "This chat|Earlier chats|Workspace pages" && pg3.save && pg3.del && pg3.q, "Chats & pages has a search box, and Save to library and Delete this chat for the open chat: " + JSON.stringify(pg3));
      await dela(s.page).locator("#dw-pages-q").fill("decisions");
      const pg4 = await sr77(`return { items: [...r.querySelectorAll("#dw-pages-list .dw-item")].map((x) => x.textContent.trim()), at: (r.activeElement || {}).id, caps: [...r.querySelectorAll("#dw-pages-list .dw-cap")].map((x) => x.textContent) }`);
      ok(pg4.items.join("|") === "Decisions & blockers" && pg4.at === "dw-pages-q" && !pg4.caps.includes("This chat"), "typing in it narrows the chats and pages and keeps the cursor in the box: " + JSON.stringify(pg4));
      await dela(s.page).locator("#dw-pages-q").fill("");
      await s.page.keyboard.press("Escape");
      ok(await sr77(`return r.querySelectorAll(".dw-tasks.ok li").length === 1 && /New client intake/.test(r.querySelector(".dw-srcbar").textContent)`), "after opening the chat again the answer still shows its source and its tasks");
      await dela(s.page).locator("#dw-manage").click();
      await dela(s.page).locator("#dw-src").waitFor({ timeout: 8000 });
      await click(s.page, "Open My playbooks");
      // Screen 2: My Playbooks
      t = await waitFor(s.page, "Playbook library");
      ok(t.includes("My Playbooks") && t.includes("Selected for Dela AI") && t.includes("Don't have an approved playbook?") && t.includes("+ Create playbook") && t.includes("View versions & history"), "My Playbooks has the table, what is selected for Dela AI and the way to start without a playbook");
      await dela(s.page).locator(".dw-table tbody tr").first().waitFor({ timeout: 10000 });
      ok((await dela(s.page).locator(".dw-table thead th").allInnerTexts()).map((x) => x.trim()).join("|") === "Playbook|Owner role|Version|Status|Action", "the table has the mockup's five columns");
      ok((await dela(s.page).locator(".top .where").innerText()).replace(/\s+/g, " ").trim() === "Ask Dela AI / My Playbooks Library" && s.page.url().includes("ws=playbooks"), "the top bar reads Ask Dela AI / My Playbooks Library and the page has its own address: " + s.page.url());
      await dela(s.page).getByRole("group", { name: "Show" }).getByRole("button", { name: "Approved", exact: true }).click();
      await s.page.waitForTimeout(300);
      const apTags = (await dela(s.page).locator(".dw-table tbody .dw-tag").allInnerTexts()).map((x) => x.trim());
      ok(apTags.length >= 1 && apTags.every((x) => x === "Approved") && await dela(s.page).getByRole("button", { name: /^Selected for Dela AI$|^Remove .* from Dela AI's working context$/ }).count() >= 1, "the Approved filter keeps approved playbooks, and the selected one says so: " + apTags.join(","));
      await dela(s.page).locator("#dw-search").fill("zzzz nothing");
      await waitFor(s.page, "No playbook fits. Try another filter or fewer words.");
      await dela(s.page).locator("#dw-search").fill("");
      await dela(s.page).locator("#dw-chat-about").click();
      t = await waitFor(s.page, "Conversation context");
      ok(!s.page.url().includes("ws=") && await dela(s.page).locator(".dw-ctx.on").count() === 1, "Chat about this playbook goes back to the chat with the playbook still selected");
      // Screen 5: DELA instructions as its own page
      await dela(s.page).locator("#dw-pages").click();
      await dela(s.page).locator("#dw-instr").click();
      t = await waitFor(s.page, "How context is used");
      ok(t.includes("Dela AI Instructions & Firm Context") && t.includes("Assignment context") && t.includes("Propose a new instruction") && t.includes("Missing or conflicting information") && t.includes("Scope: Firm") && !t.includes("← Back to the chat"), "Dela AI instructions is a page with four tabs, the scope on each line and the two cards at the right");
      const before75 = (await sql("select count(*)::int n from firm_rules where status = 'proposed'"))[0].n;
      await dela(s.page).locator("#rule-new").fill("Confirm dates with the exact time zone before scheduling.");
      await dela(s.page).locator("#rule-go").click();
      await dela(s.page).locator("#rule-review").waitFor({ timeout: 5000 });
      ok((await dela(s.page).locator("#rule-review").innerText()).includes("Check your proposal before you send it") && (await dela(s.page).locator("#rule-go").innerText()) === "Send proposal" && (await sql("select count(*)::int n from firm_rules where status = 'proposed'"))[0].n === before75, "Review proposed change reads the proposal back and sends nothing yet");
      await dela(s.page).locator("#rule-go").click();
      t = await waitFor(s.page, "Proposed, not in use");
      ok((await sql("select count(*)::int n from firm_rules where status = 'proposed'"))[0].n === before75 + 1, "Send proposal makes one proposal");
      await dela(s.page).locator("#dw-unresolved").click();
      await s.page.waitForTimeout(300);
      ok(await dela(s.page).locator("#rules-filter").inputValue() === "proposed" && await dela(s.page).locator("#rules-card .rule-row").count() === before75 + 1, "View unresolved decisions shows the proposals that wait");
      // The address opens the page directly, and Ask DELA in the top bar goes back to the chat
      await s.page.reload();
      t = await waitFor(s.page, "How context is used", 15000);
      ok(s.page.url().includes("ws=instructions"), "the instructions page opens from its own address");
      await dela(s.page).locator(".top .where .dw-crumb").click();
      await waitFor(s.page, "Conversation context");
      // Step 75d, screen 10: one queue of what waits, with who resolves it
      await dela(s.page).locator("#dw-pages").click();
      await dela(s.page).locator("#dw-pages-list .dw-item", { hasText: "Decisions & blockers" }).click();
      t = await waitFor(s.page, "Decision queue", 15000);
      await dela(s.page).locator("#dw-queue .dw-qrow").first().waitFor({ timeout: 10000 });
      ok(t.includes("Decisions, Blockers & Work Progress") && s.page.url().includes("ws=decisions") && await dela(s.page).getByRole("group", { name: "Show" }).getByRole("button").count() === 6, "the decision queue is a page with its own address and six filters");
      await dela(s.page).getByRole("group", { name: "Show" }).getByRole("button", { name: /^Needs decision/ }).click();
      await dela(s.page).locator("#dw-queue .dw-qrow", { hasText: "A Dela AI instruction is proposed" }).first().click();
      t = await text(s.page);
      ok(t.includes("Decision details") && (await dela(s.page).locator("#dw-q-next").innerText()).includes("Dela AI does not follow it until it is approved.") && t.includes("Authorized resolver") && (await dela(s.page).locator("#dw-q-go").innerText()) === "Open Dela AI instructions" && t.includes("Event history"), "a proposed instruction waits in the queue with its next step and who resolves it");
      await dela(s.page).locator("#dw-q-go").click();
      await waitFor(s.page, "How context is used");
      ok(await dela(s.page).locator("#rules-filter").inputValue() === "proposed", "the item opens the place where it is resolved");
      await dela(s.page).locator(".top .where .dw-crumb").click();
      await waitFor(s.page, "Conversation context");
      // Step 75d, screen 7: changes and version approval
      await dela(s.page).locator("#dw-pages").click();
      await dela(s.page).locator("#dw-pages-list .dw-item", { hasText: "Playbook changes" }).click();
      await waitFor(s.page, "Choose a playbook", 15000);
      await dela(s.page).getByRole("button", { name: /^Review changes in / }).first().click();
      t = await waitFor(s.page, "Version states", 15000);
      ok(t.includes("Playbook Changes & Version Approval") && t.includes("Proposed revision ·") && t.includes("Impact review") && t.includes("Existing assignments") && t.includes("Approval authority") && s.page.url().includes("ws=changes") && s.page.url().includes("doc="), "the changes page shows the revision, the impact review and the version states, at its own address");
      ok(t.includes("No proposed changes are waiting.") || await dela(s.page).locator(".dw-sg").count() >= 1, "it lists the proposed changes, or says none wait");
      ok(await dela(s.page).locator("#dw-chg-hist").count() === 1 && t.includes("Approved changes create a new version. Existing work does not silently switch versions."), "it offers the version history and says a new version never replaces work in motion");
      await dela(s.page).locator(".top .where .dw-crumb").click();
      await waitFor(s.page, "Conversation context");
      await dela(s.page).locator("#dw-pages").click();
      if (await dela(s.page).locator("#dw-pages-list .dw-item", { hasText: "Gig drafts" }).count()) await dela(s.page).locator("#dw-pages-list .dw-item", { hasText: "Gig drafts" }).click(); else await s.page.keyboard.press("Escape");
      await s.page.setViewportSize({ width: 390, height: 800 });
      await s.page.waitForTimeout(300);
      ok(await s.page.evaluate(() => document.documentElement.scrollWidth) <= 392, "a workspace page fits a phone screen");
      await s.ctx.close();
      // The line under the message box follows the client information switch: with it off, client names are not invited
      await sql("update feature_switches set state = 'off' where key = 'client_details_allowed'; select 1");
      const s2 = await open(browser, 2200, { width: 1500, height: 950 });
      await click(s2.page, "Ask Dela AI");
      await waitFor(s2.page, "Conversation context");
      const lock2 = await dela(s2.page).locator("#dw-lock").innerText();
      ok(lock2.includes("Never enter sensitive data") && !lock2.includes("are fine") && lock2.includes("Leave out client names and case details too."), "with the client details switch off, the line under the box does not say client names are fine: " + lock2);
      await s2.ctx.close();
    } finally { await sql("update feature_switches set state = 'off' where key in ('new_layout', 'dela_workspace_v2', 'recorder', 'automate_delegate', 'ai_helpers', 'client_details_allowed'); select 1"); }

    // ---------- Step 118a (docs/briefs/step-118a-dela-conversation.md): building a playbook as a conversation ----------
    const K118 = "('new_layout', 'dela_workspace_v2', 'recorder', 'file_uploads', 'document_standard')";
    const sw118 = (await sql("select jsonb_object_agg(key, state) sw from feature_switches where key in " + K118))[0].sw;
    // Step 122: the switches this part turns on are put back at the end, so a later suite on the same database sees
    // the pages as they were (GitHub runs every browser suite on one database)
    const sw122 = (await sql("select jsonb_object_agg(key, state) sw from feature_switches where key in ('tool_web_search', 'tool_reading', 'dela_training', 'tool_picker')"))[0].sw;
    await sql("update feature_switches set state = 'everyone' where key in " + K118 + "; select 1");
    try {
      // Off: the answer has no card and the old button stays
      s = await open(browser, 2200, { width: 1500, height: 950 });
      await click(s.page, "Ask Dela AI");
      await waitFor(s.page, "Conversation context");
      await dela(s.page).locator("#dw-msg").fill("Please write down how we close a matter.");
      await click(s.page, "Send");
      await dela(s.page).locator("#aw-draft").waitFor({ timeout: 15000 });
      t = await text(s.page);
      ok(!t.includes("Your playbook so far") && !t.includes("Generate playbook now") && t.includes("Save as a playbook draft"), "with dela_conversation off, Ask Dela AI is as before");
      await s.ctx.close();

      await sql("update feature_switches set state = 'everyone' where key = 'dela_conversation'; select 1");
      await sql("update feature_switches set state = 'everyone' where key in ('tool_web_search', 'tool_reading', 'dela_training', 'tool_picker'); select 1");
      await sql("insert into bd_categories (key, kind, bd_id, top_key, parent_key, name, sort) values ('p990122', 'top', 990122, 'p990122', null, 'Zebra Focus Work', 9900) on conflict do nothing; select 1");
      s = await open(browser, 2200, { width: 1500, height: 950 });
      await click(s.page, "Ask Dela AI");
      await waitFor(s.page, "Conversation context");
      await dela(s.page).locator("#dw-msg").fill("Please write down how we close a matter.");
      const used0 = (await sql("select coalesce(sum(used),0)::int u from quota_usage where feature_key = 'ai.runs'"))[0].u;
      await click(s.page, "Send");
      t = await waitFor(s.page, "Your playbook so far", 15000);
      ok(t.includes("You close a matter by checking the trust balance") && t.includes("Who sends the closing letter?") && !t.includes("PLAYBOOK:") && !t.includes("HAVE:"), "Dela AI says back what it understood and asks one question; its PLAYBOOK line never shows");
      const card = await dela(s.page).locator("#dw-build").innerText();
      ok(card.includes("Closing a matter") && card.includes("Dela AI has 3 of 8 parts.") && /What starts it\s*Dela AI has this/.test(card) && /Who does each part\s*Not yet/.test(card) && card.includes("You can generate it at any time."), "the card lists what Dela AI has and what it does not have yet: " + card.replace(/\s+/g, " "));
      ok(await dela(s.page).locator("#aw-gen").count() === 1 && await dela(s.page).locator("#dw-build-go").isEnabled() && await dela(s.page).locator("#aw-draft").count() === 0, "\"Generate playbook now\" is under the answer and on the card, after the first answer");
      const offers = await dela(s.page).locator("#dw-offers button").allInnerTexts();
      ok(offers.join("|") === "Record my screen|Upload screenshots|Paste a tool's help link" && t.includes("Show Dela AI instead of typing"), "the ways to show the work that Dela AI offered are buttons: " + offers.join("|"));
      ok(t.includes("This question did not count as a Dela AI action.") && (await sql("select coalesce(sum(used),0)::int u from quota_usage where feature_key = 'ai.runs'"))[0].u === used0, "Dela AI's question used no Dela AI action, and the answer says so");
      await dela(s.page).locator("#dw-of-link").click();
      await dela(s.page).locator("#dw-link-go").click();
      ok((await dela(s.page).locator("#dw-link").innerText()).includes("Paste the link first."), "the help link form asks for a link before it sends anything");
      await dela(s.page).locator("#dw-of-link").click();
      await click(s.page, "The paralegal");
      ok(await dela(s.page).locator("#dw-msg").inputValue() === "The paralegal", "a suggested answer only fills the message box");
      // Step 122a (Stacey 2026-12-12: the card "A useful next question" held answers and no question)
      const askCard = (await dela(s.page).locator("#dw-ask").innerText()).replace(/\s+/g, " ");
      ok(askCard.startsWith("Dela AI's question Who sends the closing letter?") && !t.includes("A useful next question") && (await dela(s.page).locator("#dw-ask-q").innerText()) === "Who sends the closing letter?", "the card is headed \"Dela AI's question\" and shows the question itself above its answers: " + askCard);
      const askBtns = await dela(s.page).locator("#dw-ask button").allInnerTexts();
      ok(askBtns.slice(-4).join("|") === "Not sure|Skip for now|Not applicable|Show me an example" && askBtns.length > 4, "every question also offers Not sure, Skip for now, Not applicable and Show me an example: " + askBtns.join("|"));
      const card122 = (await dela(s.page).locator("#dw-build").innerText()).replace(/\s+/g, " ");
      ok((await dela(s.page).locator("#dw-build-mode").innerText()) === "Writing down how your firm does it today" && card122.includes("Still to confirm where the closing letter template is saved who files the paper file These are marked \"To confirm\" in the draft.") && !card122.includes("<b>"),
        "the card says what the attorney is doing and lists the points still to confirm, as plain text: " + card122);
      const rules122 = (await dela(s.page).locator("#dw-build-rules").innerText()).replace(/\s+/g, " ");
      ok(rules122.startsWith("Rules to keep in mind the attorney signs the closing letter Confirmed by you state rule on keeping closed files Attorney to verify") && !rules122.includes("dropped") && rules122.includes("Dela AI does not decide which rules apply."),
        "the card lists the rules to keep in mind, each as confirmed or to verify: " + rules122);
      // Step 122c: a tool the attorney named that Dela AI has no help pages for gets a card: paste the link, or "Find it for me"
      await dela(s.page).locator("#dw-tools").waitFor({ timeout: 15000 });
      const tools122 = (await dela(s.page).locator("#dw-tools").innerText()).replace(/\s+/g, " ");
      ok(tools122.includes("Needs a help center (2)") && /Clio\s*No help center/.test(tools122) && /Made Up Tool 9\s*No help center/.test(tools122) && (await dela(s.page).locator("#dw-tool-find-0").innerText()).trim() === "Find it for me (uses 1 Dela AI action)" && tools122.includes("An action is used when Dela AI finds the tool's help site, also when that site then does not let Dela AI read it. A search that finds nothing uses none."),
        "each tool with no help pages has a card, and the button states its cost in Dela AI actions: " + tools122);
      await dela(s.page).locator("#dw-tool-read-0").click();
      ok((await dela(s.page).locator("#dw-tool-0").innerText()).includes("Paste the link first."), "\"Read this link\" asks for a link before it sends anything");
      const used122 = (await sql("select coalesce(sum(used),0)::int u from quota_usage where feature_key = 'ai.runs'"))[0].u;
      await dela(s.page).locator("#dw-tool-find-1").click();
      for (let i = 0; i < 40 && !/No Dela AI action was used|could not find/.test(await dela(s.page).locator("#dw-tools").innerText()); i++) await s.page.waitForTimeout(500);
      ok(/No Dela AI action was used/.test(await dela(s.page).locator("#dw-tools").innerText()) && (await sql("select coalesce(sum(used),0)::int u from quota_usage where feature_key = 'ai.runs'"))[0].u === used122,
        "a search that finds nothing says so and uses no Dela AI action: " + (await dela(s.page).locator("#dw-tool-1").innerText()).replace(/\s+/g, " "));
      // Step 122 fix (ChatGPT check of 2026-12-13, step 18): after a search that used an action, the count by the
      // message box stayed at the old number. The page now reads the actions left again when a find ends well.
      {
        let aiReads = 0;
        const seen = (req) => { if (req.method() === "GET" && /\/ai$/.test(new URL(req.url()).pathname)) aiReads++; };
        const found = (route) => route.fulfill({ json: { ok: true, tool_id: "00000000-0000-4000-8000-000000000122", help_url: "https://help.example.com/", state: "reading", charged: 1, source: "lawfecta" } });
        await s.page.route("**/tools/find", found);
        s.page.on("request", seen);
        await dela(s.page).locator("#dw-tool-find-0").click();
        for (let i = 0; i < 30 && aiReads === 0; i++) await s.page.waitForTimeout(200);
        s.page.off("request", seen);
        await s.page.unroute("**/tools/find", found);
        ok(aiReads > 0 && await dela(s.page).locator("#chat-credits").count() === 1, "after a find that used an action, the Dela AI actions left by the message box are read again");
      }
      // Step 122d (Stacey 2026-12-13): the tools card has a plain name, folds, shows each tool as a pill with an X,
      // has a picker (search, the list by category, "Add tool"), says when a help site cannot be read, and a
      // progress check no longer redraws the chat (the page jumped up every 5 seconds).
      {
        const D = dela(s.page), tools = () => D.locator("#dw-tools"), flat = async (sel) => (await D.locator(sel).innerText()).replace(/\s+/g, " ");
        ok((await D.locator("#dw-tools-h").innerText()).startsWith("Add the tech tools you use for this ") && !(await flat("#dw-tools")).includes("Your tools' help pages"), "the card is named for what to do: " + await D.locator("#dw-tools-h").innerText());
        const pills0 = await flat("#dw-tool-pills");
        ok(/Clio No help center/.test(pills0) && /Made Up Tool 9 No help center/.test(pills0) && await D.locator("#dw-pill-x-0").getAttribute("aria-label") === "Remove Clio from this " + (await D.locator("#dw-tools-h").innerText()).split(" ").pop(),
          "each tool is a pill that says whether its help center is attached, with an X: " + pills0);
        ok((await D.locator(".dw-tool-msg").count()) >= 1, "a search that found nothing is said in a notice that stands out");
        // Hide and Show
        await D.locator("#dw-tools-toggle").click();
        ok(await D.locator("#dw-tools-body").count() === 0 && (await D.locator("#dw-tools-toggle").innerText()) === "Show" && await D.locator("#dw-tools-toggle").getAttribute("aria-expanded") === "false" && /Clio No help center/.test(await flat("#dw-tool-pills")),
          "\"Hide\" folds the card; the pills stay");
        await D.locator("#dw-pill-b-0").click();
        ok(await D.locator("#dw-tools-body").count() === 1 && await s.page.evaluate(() => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a && a.id; }) === "dw-tool-url-0",
          "clicking a pill that says \"No help center\" opens the card at that tool's link box");
        // The page stays put while Dela AI reads: only the card is repainted
        let toolsReads = 0, clioState = { read_state: "reading", note: "" };
        const toolsRoute = (route) => { if (route.request().method() !== "GET") return route.continue(); toolsReads++; return route.fulfill({ json: { ok: true, on: true, can_edit: true, free_left: 5, pages_left: 50,
          tools: [{ id: "00000000-0000-4000-8000-000000000123", name: "Clio", url: "", source: "catalog", read_state: clioState.read_state, note: clioState.note, help_url: "", lines: [], covers: [], links: [] }] } }); };
        const findOk = (route) => route.fulfill({ json: { ok: true, tool_id: "00000000-0000-4000-8000-000000000123", help_url: "https://help.example.com/", state: "reading", charged: 0, source: "lawfecta" } });
        await s.page.route(/\/tools$/, toolsRoute);
        await s.page.route("**/tools/find", findOk);
        await D.locator("#dw-tool-find-0").click();
        for (let i = 0; i < 30 && !/Clio Reading help pages/.test(await flat("#dw-tool-pills")); i++) await s.page.waitForTimeout(200);
        ok(/Clio Reading help pages/.test(await flat("#dw-tool-pills")) && (await flat("#dw-tools-reading")).includes("Dela AI is reading (1)"), "a tool being read is in its own group and its pill says so: " + await flat("#dw-tool-pills"));
        await D.locator("#dw-tool-url-1").fill("https://help.madeup.example/start");
        await D.locator("#dw-msg").evaluate((el) => { el.dataset.kept = "yes"; });
        await s.page.evaluate(() => window.scrollTo(0, 260));
        const y0 = await s.page.evaluate(() => window.pageYOffset), reads0 = toolsReads;
        for (let i = 0; i < 40 && toolsReads < reads0 + 1; i++) await s.page.waitForTimeout(250);
        await s.page.waitForTimeout(400);
        ok(toolsReads > reads0 && await s.page.evaluate(() => window.pageYOffset) === y0 && await D.locator("#dw-msg").evaluate((el) => el.dataset.kept) === "yes" && await D.locator("#dw-tool-url-1").inputValue() === "https://help.madeup.example/start",
          "Fix: a progress check repaints the tools card only; the page stays where it is, the chat is not redrawn and a typed link is kept");
        // A help site that turns automatic readers away
        clioState = { read_state: "needs_you", note: "blocked" };
        for (let i = 0; i < 40 && !/Clio Help site cannot be read/.test(await flat("#dw-tool-pills")); i++) await s.page.waitForTimeout(250);
        const blocked = await D.locator("#dw-tools-blocked").count() ? await flat("#dw-tools-blocked") : "";
        ok(/Clio Help site cannot be read/.test(await flat("#dw-tool-pills")) && blocked.includes("Cannot be read automatically (1)") && blocked.includes("does not let automatic readers in") && blocked.includes("The Lawfecta Team has been told") && await D.locator("#dw-tool-find-0").count() === 0 && await D.locator("#dw-tool-url-0").count() === 0,
          "a help site that cannot be read is said plainly, and its link box and search are put away: " + blocked);
        await D.locator("#dw-tool-retry-0").click();
        ok(await D.locator("#dw-tool-url-0").count() === 1 && (await flat("#dw-tool-0")).includes("Paste a different public help page"), "\"Try a different link\" brings the link box back");
        await s.page.unroute(/\/tools$/, toolsRoute);
        await s.page.unroute("**/tools/find", findOk);
        // The picker: search, the list by category, "Add tool". Picking only fills the message box.
        const adds = [];
        const addRoute = (route) => { adds.push(JSON.parse(route.request().postData() || "{}")); return route.fulfill({ json: { ok: false, reason: "paste_its_website" } }); };
        await s.page.route("**/tools/add", addRoute);
        const sentBefore = (await sql("select count(*)::int n from ai_messages"))[0].n;
        await D.locator("#dw-msg").fill("");
        await D.locator("#dw-tool-search").fill("smoke");
        const hits = await flat("#dw-tool-matches");
        ok(hits.includes("Smokeball (Practice management)"), "the search finds a tool on the list and names its category: " + hits);
        await D.locator("#dw-tool-hit-0").click();
        ok(await D.locator("#dw-msg").inputValue() === "We use Smokeball for this work." && /Smokeball No help center/.test(await flat("#dw-tool-pills")) && adds.length === 1 && adds[0].name === "Smokeball" && (await flat("#dw-tool-pick-msg")).includes("was added to your message and to your firm's tools, where Dela AI reads its help pages. The message is not sent until you click \"Send\"."),
          "picking a tool adds its pill and puts a sentence in the message box: " + await D.locator("#dw-msg").inputValue());
        const groups = await D.locator("#dw-tool-list optgroup").evaluateAll((els) => els.map((e) => e.label));
        ok(groups.includes("Practice management") && groups[groups.length - 1] === "Other tools" && (await D.locator("#dw-tool-list option").allInnerTexts()).includes("Smokeball"), "the list is grouped by category, \"Other tools\" last: " + groups.join("|"));
        await D.locator("#dw-tool-search").fill("zz");
        ok((await flat("#dw-tool-matches")).includes("No tool with that name is on the list. Click \"Add tool\" to add it."), "a name that is not listed points at \"Add tool\"");
        await D.locator("#dw-tool-search").fill("Zed Tracker");
        await D.locator("#dw-tool-add").click();
        ok(await D.locator("#dw-msg").inputValue() === "We use Smokeball and Zed Tracker for this work." && /Zed Tracker No help center/.test(await flat("#dw-tool-pills")) && adds.length === 1 && (await flat("#dw-tools-need")).includes("Zed Tracker"),
          "\"Add tool\" adds a tool that is not listed, with its own link box: " + await D.locator("#dw-msg").inputValue());
        await D.locator("#dw-tool-search").fill("clio");
        await D.locator("#dw-tool-add").click();
        ok((await flat("#dw-tool-pick-msg")).includes("Clio is already on this card."), "a tool already on the card is not added twice");
        // The X: a picked tool leaves the message too; a tool Dela AI listed is kept off this playbook
        const pillOf = async (name) => { const n = await D.locator("#dw-tool-pills .dw-pill").count(); for (let i = 0; i < n; i++) if ((await D.locator("#dw-pill-" + i).innerText()).includes(name)) return i; return -1; };
        await D.locator("#dw-pill-x-" + await pillOf("Zed Tracker")).click();
        ok(await pillOf("Zed Tracker") === -1 && await D.locator("#dw-msg").inputValue() === "We use Smokeball for this work.", "the X takes a picked tool off the card and out of the message");
        await D.locator("#dw-pill-x-" + await pillOf("Made Up Tool 9")).click();
        const goneKept = await s.page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("dela.tools.gone.") === 0).map((k) => localStorage.getItem(k)).join(" "));
        ok(await pillOf("Made Up Tool 9") === -1 && goneKept.includes("Made Up Tool 9") && (await flat("#dw-pill-msg")).includes("Made Up Tool 9 was taken off this") && (await flat("#dw-pill-msg")).includes("It stays in your firm's tools."),
          "the X takes a tool Dela AI listed off this playbook and says how to bring it back: " + await flat("#dw-pill-msg"));
        ok((await sql("select count(*)::int n from ai_messages"))[0].n === sentBefore, "nothing on the tools card sends a message");
        await s.page.unroute("**/tools/add", addRoute);
        await D.locator("#dw-msg").fill("");
        await s.page.evaluate(() => window.scrollTo(0, 0));
      }
      // Step 122b: the card says which kind of work Dela AI is focused on, and the attorney can change it
      const focus122 = (await dela(s.page).locator("#dw-build-focus").innerText()).replace(/\s+/g, " ");
      ok(focus122.startsWith("Focus: not chosen yet Choose") && focus122.includes("Dela AI uses Lawfecta's guidance for this kind of work only."), "the card shows the focus, here none yet, with \"Choose\": " + focus122);
      await dela(s.page).locator("#dw-focus-change").click();
      await dela(s.page).locator("#dw-focus-pick").waitFor({ timeout: 15000 });
      await dela(s.page).locator("#dw-focus-pick").selectOption("p990122");
      await dela(s.page).locator("#dw-focus-use").click();
      const focus122b = (await dela(s.page).locator("#dw-build-focus").innerText()).replace(/\s+/g, " ");
      ok(focus122b.startsWith("Focus: Zebra Focus Work Change") && focus122b.includes("You chose this focus. Dela AI uses it from your next message.") && await dela(s.page).locator("#dw-focus-pick").count() === 0,
        "the focus the attorney chose shows on the card, with \"Change\": " + focus122b);
      const sent122 = (await sql("select count(*)::int n from ai_messages"))[0].n;
      await dela(s.page).locator("#dw-ask button", { hasText: "Show me an example" }).click();
      await s.page.waitForTimeout(300);
      ok(await dela(s.page).locator("#dw-msg").inputValue() === "Show me an example" && (await sql("select count(*)::int n from ai_messages"))[0].n === sent122, "a fixed answer only fills the message box; nothing is sent");
      await s.page.screenshot({ path: path.join(SHOTS, "ask-dela-conversation.png"), fullPage: true });
      await s.page.setViewportSize({ width: 320, height: 800 });
      await s.page.waitForTimeout(300);
      const wide118 = await s.page.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; return [...r.querySelectorAll("#dw-build, #dw-build *, #dw-offers, #dw-offers *, #aw-gen")].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).map((e) => e.tagName + "." + e.className + "#" + e.id).join(" , "); });
      ok(wide118 === "", "320 wide: the card, the offers and the button stay inside the screen: " + wide118);
      await s.page.setViewportSize({ width: 1500, height: 950 });
      // A firm that has never written a document has no firm profile: the Library asks for it once, with the chat carried along
      // AI review issue 51: this part must always run, so the test says so when an earlier part saved a profile
      ok((await sql("select count(*)::int n from firm_profiles fp join organizations o on o.id = fp.org_id join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 2200 and fp.body ? 'documents'"))[0].n === 0, "the test firm has no firm profile for documents before this part");
      {
        const nA = (await sql("select count(*)::int n from playbooks"))[0].n;
        await dela(s.page).locator("#aw-gen").click();
        t = await waitFor(s.page, "Your firm profile for documents", 20000);
        ok((await sql("select count(*)::int n from playbooks"))[0].n === nA, "with no firm profile yet, \"Generate playbook now\" opens the firm profile form and writes nothing");
        // Step 118a fix (check of 2026-12-11, steps 11, 12 and 16): the form says what happens next, and saving it
        // writes the playbook from the conversation. No wizard and no type to pick in between.
        ok(t.includes("One thing first: your firm profile") && (await dela(s.page).locator("#gen-firm-note").innerText()) === "Save this once. Dela AI then writes your playbook from the conversation." && !t.includes("New document"), "the firm profile form says that Dela AI writes the playbook after it is saved");
        await dela(s.page).locator("#gen-firm-back").click();
        await waitFor(s.page, "Your playbook so far", 15000);
        ok((await sql("select count(*)::int n from playbooks"))[0].n === nA, "\"Back to the conversation\" returns to the chat and writes nothing");
        await dela(s.page).locator("#aw-gen").click();
        await waitFor(s.page, "One thing first: your firm profile", 20000);
        await dela(s.page).locator("select[aria-label='Firm size']").selectOption({ index: 1 });
        await dela(s.page).getByRole("button", { name: "Save and continue" }).click();
        for (let i = 0; i < 60 && (await sql("select count(*)::int n from playbooks"))[0].n === nA; i++) await s.page.waitForTimeout(500);
        await dela(s.page).locator(".dp-page, #pb-title, h1").first().waitFor({ timeout: 30000 });
        const first = await sql("select p.title, p.status, p.doc_type, p.from_chat is not null linked from playbooks p order by p.created_at desc limit 1");
        ok((await sql("select count(*)::int n from playbooks"))[0].n === nA + 1 && first[0].title === "Closing a matter" && first[0].status === "draft" && first[0].doc_type === "sop" && first[0].linked === true, "after the firm profile is saved, Dela AI writes one draft from the conversation, as the kind of document Dela AI named: " + JSON.stringify(first));
        t = await text(s.page);
        ok(!t.includes("New document") && !t.includes("One thing first"), "the draft opens; the new-document wizard never shows");
        await click(s.page, "Ask Dela AI");
        await waitFor(s.page, "Your playbook so far", 15000);
      }
      // The firm profile for documents is saved, as on a firm that has written a document before
      const fp118 = await sql("select dela_doc_firm_save_side(pe.id, 'attorney', '{\"size\":\"2-5\",\"practice_areas\":[\"Family law\"],\"jurisdictions\":\"Texas\",\"roles\":[{\"name\":\"Paralegal\",\"kind\":\"staff\"},{\"name\":\"Attorney\",\"kind\":\"attorney\"}],\"systems\":{}}'::jsonb) r from people pe where pe.bd_member_id = 2200");
      ok(fp118[0].r.ok === true, "the firm profile for documents is saved: " + JSON.stringify(fp118[0].r));
      // Step 119f (check 3 of 2026-12-12): at the plan's limit for saved documents, "Generate playbook now" says so at once.
      // Dela AI is not asked to write, and the page never says it is writing.
      {
        let asked = 0;
        const full = async (route) => { const r = await route.fetch(); const j = await r.json(); if (j && j.playbooks) { j.playbooks.limit = 3; j.playbooks.used = 3; } await route.fulfill({ response: r, json: j }); };
        const count = (route) => { asked++; route.continue(); };
        await s.page.route("**/usage", full);
        await s.page.route("**/documents/draft", count);
        const nL = (await sql("select count(*)::int n from playbooks"))[0].n;
        await dela(s.page).locator("#dw-build-go").dblclick();
        await s.page.getByRole("dialog", { name: "Limit reached" }).first().waitFor({ timeout: 15000 });
        await s.page.waitForTimeout(1200);
        const pops = await s.page.getByRole("dialog", { name: "Limit reached" }).count();
        const tL = await s.page.evaluate(() => document.querySelector(".dela-host").shadowRoot.textContent);
        ok(pops === 1 && asked === 0 && (await sql("select count(*)::int n from playbooks"))[0].n === nL && !tL.includes("is writing your playbook") && tL.includes("Nothing was written") && await dela(s.page).locator("#dw-build-go").isEnabled(),
          "at the saved-document limit, \"Generate playbook now\" opens \"Limit reached\" at once, once for two quick clicks: nothing is written, the page never says it is writing, and the button is ready again");
        // Step 123 (Stacey 2026-12-12, "i lost all the work"): the conversation says it is kept and how to go on, and Upgrade opens in a new tab
        const upL = s.page.getByRole("dialog", { name: "Limit reached" }).getByRole("link", { name: /^Upgrade/ });
        ok(tL.includes("This conversation is saved and nothing is lost.") && tL.includes("click \"Generate playbook now\"") && await upL.getAttribute("target") === "_blank" && (await upL.getAttribute("href")).includes("sub=compare"),
          "at the limit the conversation says it is saved, and Upgrade opens the plans in a new tab so the conversation stays on the page");
        await s.page.keyboard.press("Escape");
        await s.page.unroute("**/usage", full);
        await s.page.unroute("**/documents/draft", count);
      }
      // Generate now, with five parts still missing: one draft, linked to the chat, not approved. Two clicks write one.
      const n0 = (await sql("select count(*)::int n from playbooks"))[0].n;
      // AI review of step 119f: a limit of 0 means "no limit", so the playbook is written
      const noCap = async (route) => { const r = await route.fetch(); const j = await r.json(); if (j && j.playbooks) { j.playbooks.limit = 0; j.playbooks.used = 5; } await route.fulfill({ response: r, json: j }); };
      await s.page.route("**/usage", noCap);
      // Step 122 fix (the check's step 24 could not run: plan limit): what the draft is asked to write carries the
      // open points and the rules, marked so that nothing is guessed
      let draft122 = "";
      const grab122 = (req) => { if (req.method() === "POST" && req.url().includes("/documents/draft")) draft122 = req.postData() || ""; };
      s.page.on("request", grab122);
      await dela(s.page).locator("#dw-build-go").dblclick();
      for (let i = 0; i < 60 && (await sql("select count(*)::int n from playbooks"))[0].n === n0; i++) await s.page.waitForTimeout(500);
      s.page.off("request", grab122);
      ok(draft122.includes("[To confirm: the point]") && draft122.includes("where the closing letter template is saved") && draft122.includes("[Attorney to verify: the rule]") && draft122.includes("state rule on keeping closed files")
        && draft122.includes("Rules the attorney confirmed for this work") && draft122.includes("the attorney signs the closing letter"),
        "the draft request carries the open points as \"To confirm\", the unconfirmed rule as \"Attorney to verify\" and the confirmed rule to build in");
      await waitFor(s.page, "Closing a matter", 30000);
      await s.page.waitForFunction(() => !document.querySelector(".dela-host").shadowRoot.querySelector("#dw-build"), null, { timeout: 15000 });
      await s.page.unroute("**/usage", noCap);
      ok(true, "the draft opens in the Library (with a saved-document limit of 0, which means no limit)");
      const made = await sql("select p.title, p.status, p.approved_version, p.from_chat is not null linked from playbooks p order by p.created_at desc limit 1");
      ok((await sql("select count(*)::int n from playbooks"))[0].n === n0 + 1 && made[0].title === "Closing a matter" && made[0].status === "draft" && made[0].approved_version === null && made[0].linked === true, "\"Generate playbook now\" writes one draft from the chat, with Dela AI's title, linked to the chat, not approved: " + JSON.stringify(made));
      await s.ctx.close();

      // ---------- Step 119a (docs/briefs/step-119a-editor-workspace.md): the editor workspace ----------
      const root = (page) => page.locator(".dela-host");
      const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
      const openDoc = async (width) => {
        const x = await open(browser, 2200, { width, height: 950 });
        await click(x.page, "Library");
        await dela(x.page).getByText("Closing a matter").first().click();
        await dela(x.page).locator(".dp-page").waitFor({ timeout: 15000 });
        return x;
      };
      const ed0 = (await sql("select state from feature_switches where key = 'document_editor_v2'"))[0].state;
      const hk0 = (await sql("select state from feature_switches where key = 'handoff_kit'"))[0].state;
      await sql("update feature_switches set state = 'everyone' where key in ('document_editor_v2', 'handoff_kit'); select 1");
      try {
        s = await openDoc(1500);
        ok(await dela(s.page).locator("#ew-bar").count() === 0 && await dela(s.page).locator("#ew-outline").count() === 0, "with editor_workspace off, an open document is as before");
        await s.ctx.close();

        await sql("update feature_switches set state = 'everyone' where key = 'editor_workspace'; select 1");
        s = await openDoc(1500);
        await dela(s.page).locator("#ew-bar").waitFor({ timeout: 15000 });
        // Step 119f: the simple page. At first the document, the outline and Ask Dela AI show (step 119h: both parts are on until the person turns one off), and the workflow
        // card, the line of links, the Area line, the big notice and the plan banner are off the page.
        await s.page.waitForTimeout(1500);
        let st = await inShadow(s.page, (r) => {
          const seen = (q) => [].some.call(r.querySelectorAll(q), (x) => x.getClientRects().length > 0);
          return { pressed: [].map.call(r.querySelectorAll(".ew-tog"), (b) => b.textContent + "=" + b.getAttribute("aria-pressed")).join(","), outline: !!r.querySelector("#ew-outline"), ask: !!r.querySelector("#ew-ask"),
            wf: seen("#wf-card"), crumb: seen(".lib2-crumb"), big: seen(".notice-wrap"), banner: seen(".limit-banner"), back: seen("#ew-head .ew-back"),
            notes: [].map.call(r.querySelectorAll(".ew-note summary"), (x) => x.textContent), hint: (r.querySelector("#ew-chat-hint") || {}).textContent || "", sub: r.querySelector("#dp-id").textContent };
        });
        ok(st.pressed === "Outline=true,Ask Dela AI=true,Full screen=false" && st.outline && st.ask, "at first the document shows with the outline and Ask Dela AI both on: " + st.pressed);
        ok(!st.wf && !st.crumb && !st.big && !st.banner && st.back, "the workflow card, the line of links, the big notice and the plan banner are off the page, and \"← Library\" is in the header: " + JSON.stringify(st));
        ok(st.notes.length === 2 && st.notes.every((t) => t === "Never enter sensitive data. What counts") && st.hint.startsWith("Ask a question or ask for a change."), "the sensitive data rule is one line above the document and above the chat box, and the chat starts with one sentence: " + JSON.stringify([st.notes, st.hint]));
        await dela(s.page).locator(".ew-note summary").first().click();
        ok((await inShadow(s.page, (r) => r.querySelector(".ew-note p").textContent)).includes("government ID numbers"), "a click on the line opens the full list of sensitive data");
        await s.page.screenshot({ path: path.join(SHOTS, "119f-page-light.png"), fullPage: true });
        await s.page.emulateMedia({ colorScheme: "dark" });
        await s.page.waitForTimeout(300);
        st = await inShadow(s.page, (r) => { const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
          const one = (q) => { const el = r.querySelector(q); if (!el) return null; let b = el, bg = "rgba(0, 0, 0, 0)"; while (b && b.nodeType === 1 && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { bg = getComputedStyle(b).backgroundColor; b = b.parentNode && b.parentNode.host ? b.parentNode.host : b.parentNode; } return Math.round(Math.abs(lum(getComputedStyle(el).color) - lum(bg)) * 100); };
          r.querySelector("#ew-more").click();
          return { title: one("#ew-title"), menu: one("#ew-more-menu .ew-menu-i"), askH: one("#ew-ask .ew-h"), tab: one("#ew-ask .ew-tab"), bar: one("#ew-toolbar .ew-tb-b"), score: one("#ew-score .ew-score-h"), theme: getComputedStyle(r.querySelector("#ew-head")).backgroundColor }; });
        ok(["title", "menu", "askH", "tab", "bar"].every((k) => st[k] !== null && st[k] >= 40) && st.theme !== "rgb(255, 255, 255)", "in dark mode the header, the \"More\" menu, the side card and the formatting bar are dark with words that can be read: " + JSON.stringify(st));
        await s.page.screenshot({ path: path.join(SHOTS, "119f-page-dark.png"), fullPage: true });
        await inShadow(s.page, (r) => r.querySelector("#ew-more").click());
        await s.page.emulateMedia({ colorScheme: "light" });
        st = await inShadow(s.page, (r) => ({ stages: [].map.call(r.querySelectorAll("#ew-stages li"), (l) => l.textContent), now: r.querySelector("#ew-stages li.now").textContent, cur: r.querySelectorAll("#ew-stages [aria-current=step]").length,
          links: [].map.call(r.querySelectorAll("#ew-outline .ew-link .ew-name"), (l) => l.textContent), secs: [].map.call(r.querySelectorAll(".dp-page .dp-sec .dp-h"), (l) => l.textContent), ask: !!r.querySelector("#ew-ask textarea"), on: r.querySelector("#ew-outline .ew-link.on .ew-name").textContent,
          pressed: [].map.call(r.querySelectorAll(".ew-tog"), (b) => b.textContent + "=" + b.getAttribute("aria-pressed")).join(","), page: !!r.querySelector(".dp-page"), quality: [].map.call(r.querySelectorAll("#ew-ask [role=tab]"), (b) => b.firstChild.textContent + "=" + b.getAttribute("aria-selected")).join(",") === "Chat=true,AI review=false,Checklist=false,Delegate=false" }));
        ok(st.stages.join("|") === "1You are here: Build|2Later: Team review|3Later: Approve|4Later: Delegate" && st.now === "1You are here: Build" && st.cur === 1, "a draft shows the four numbered stages with Build marked: " + st.stages.join("|"));
        ok(st.links.length === st.secs.length && st.links.length >= 8 && st.links.join("|") === st.secs.join("|") && st.links.includes("Steps") && st.on === st.links[0], "the outline lists the document's own sections in order, the first one marked: " + st.links.join("|"));
        ok(st.ask && st.page && st.quality && st.pressed === "Outline=true,Ask Dela AI=true,Full screen=false", "the page stays, Ask Dela AI is beside it with its four tabs, and both parts show at first: " + st.pressed);

        // Step 119b: the three tabs of Ask DELA hold what was beside the document
        st = await inShadow(s.page, (r) => ({ sideQ: !!r.querySelector(".dp-side #dp-quality"), sideN: !!r.querySelector(".dp-side #newcomer-card"), chat: !!r.querySelector('#ew-askbody textarea[aria-label="Message about this document"]') }));
        ok(!st.sideQ && !st.sideN && st.chat, "with Ask Dela AI open, \"Chat\" shows first and the quality panel is no longer beside the page: " + JSON.stringify(st));
        await dela(s.page).locator('#ew-askbody textarea[aria-label="Message about this document"]').fill("Add a step for the closing letter.");
        await dela(s.page).locator("#ew-tab-review").click();
        st = await inShadow(s.page, (r) => ({ sel: r.querySelector("#ew-tab-review").getAttribute("aria-selected"), text: r.querySelector("#ew-askbody").innerText, nc: !!r.querySelector("#ew-askbody #newcomer-card"), run: (r.querySelector("#ew-askbody #newcomer-run") || {}).textContent, n: r.querySelectorAll("#newcomer-card").length }));
        ok(st.sel === "true" && !st.text.includes("No suggestions waiting.") && st.nc && st.n === 1 && st.run === "✦ Check as someone new" && st.text.includes("Can someone new follow this?"), "\"AI review\" holds the check as someone new, with its own name and button, and no empty box about suggestions: " + st.text.slice(0, 200));
        await dela(s.page).locator("#ew-tab-review").press("ArrowRight");
        st = await inShadow(s.page, (r) => ({ sel: r.querySelector("#ew-tab-checklist").getAttribute("aria-selected"), focus: r.activeElement && r.activeElement.id, q: (r.querySelector("#ew-askbody #dp-quality") || { innerText: "" }).innerText, n: r.querySelectorAll("#dp-quality").length, buttons: [].map.call(r.querySelectorAll("#ew-askbody #dp-quality button"), (b) => b.textContent).join("|") }));
        ok(st.sel === "true" && st.focus === "ew-tab-checklist" && st.n === 1 && st.q.length > 20, "the right arrow moves to \"Checklist\", which holds the quality panel with its own actions: " + st.q.slice(0, 120).replace(/\n/g, " ") + " [" + st.buttons + "]");
        await dela(s.page).locator("#ew-tab-chat").click();
        ok(await dela(s.page).locator('#ew-askbody textarea[aria-label="Message about this document"]').inputValue() === "Add a step for the closing letter.", "a message being typed is still there after a visit to the other tabs");
        await dela(s.page).locator('#ew-askbody textarea[aria-label="Message about this document"]').fill("");
        await dela(s.page).locator("#ew-t-ask").click();
        st = await inShadow(s.page, (r) => ({ sideQ: !!r.querySelector(".dp-side #dp-quality") && r.querySelector(".dp-side #dp-quality").innerText.length > 20, sideN: !!r.querySelector(".dp-side #newcomer-card"), ask: !!r.querySelector("#ew-ask") }));
        ok(st.sideQ && st.sideN && !st.ask, "with Ask Dela AI closed, the quality panel and the check as someone new are beside the document as before");
        await dela(s.page).locator("#ew-t-ask").click();

        // A click in the outline goes to that section and marks it
        await dela(s.page).locator("#ew-outline .ew-link", { hasText: "Timing" }).click();
        await s.page.waitForTimeout(400);
        st = await inShadow(s.page, (r) => { const hd = [].filter.call(r.querySelectorAll(".dp-page .dp-h"), (x) => x.textContent === "Timing")[0]; return { top: Math.round(hd.getBoundingClientRect().top), on: r.querySelector("#ew-outline .ew-link.on .ew-name").textContent, focus: r.activeElement === hd }; });
        ok(st.top >= -5 && st.top < 250 && st.on === "Timing" && st.focus, "a click on \"Timing\" in the outline brings that section to the top, marks it and moves the keyboard there: " + JSON.stringify(st));

        // The last section cannot reach the top of the screen: it is still the one marked after a click on it
        await dela(s.page).locator("#ew-outline .ew-link").last().click();
        await s.page.waitForTimeout(400);
        st = await inShadow(s.page, (r) => ({ on: r.querySelector("#ew-outline .ew-link.on .ew-name").textContent, last: [].slice.call(r.querySelectorAll("#ew-outline .ew-link .ew-name")).pop().textContent }));
        ok(st.on === st.last, "a click on the last section marks it, even when the page cannot scroll it to the top: " + JSON.stringify(st));

        // Scrolling marks the section being read
        await inShadow(s.page, (r) => { const hd = [].filter.call(r.querySelectorAll(".dp-page .dp-h"), (x) => x.textContent === "Steps")[0]; hd.scrollIntoView({ block: "start" }); });
        await s.page.waitForTimeout(400);
        ok(await inShadow(s.page, (r) => r.querySelector("#ew-outline .ew-link.on .ew-name").textContent) === "Steps", "scrolling to \"Steps\" marks it in the outline");

        // A message being typed to DELA survives hiding the outline; the choice is remembered
        await dela(s.page).locator("#ew-ask textarea").fill("Who does step 2?");
        await dela(s.page).locator("#ew-t-outline").click();
        st = await inShadow(s.page, (r) => ({ outline: !!r.querySelector("#ew-outline"), typed: r.querySelector("#ew-ask textarea").value, grid: r.querySelector("#ew-grid").className, kept: localStorage.getItem("dela_editor_layout3") }));
        ok(!st.outline && st.typed === "Who does step 2?" && st.grid === "ew-grid a" && st.kept === "{\"outline\":false,\"ask\":true,\"tablet\":\"\",\"fold\":false,\"askW\":0}", "\"Outline\" hides the outline, keeps the message being typed, and the browser remembers: " + JSON.stringify(st));
        await dela(s.page).locator("#ew-t-ask").click();
        st = await inShadow(s.page, (r) => ({ outline: !!r.querySelector("#ew-outline"), ask: !!r.querySelector("#ew-ask"), page: !!r.querySelector(".dp-page"), grid: r.querySelector("#ew-grid").className }));
        ok(!st.outline && !st.ask && st.page && st.grid === "ew-grid", "with both off, the document is alone");
        await s.page.reload();
        await click(s.page, "Library");
        await dela(s.page).getByText("Closing a matter").first().click();
        await dela(s.page).locator("#ew-bar").waitFor({ timeout: 15000 });
        ok(await dela(s.page).locator("#ew-outline").count() === 0 && await dela(s.page).locator("#ew-ask").count() === 0, "the layout is still the same after the page is loaded again");
        await dela(s.page).locator("#ew-t-outline").click();
        await dela(s.page).locator("#ew-t-ask").click();
        ok(await dela(s.page).locator("#ew-outline").count() === 1 && await dela(s.page).locator("#ew-ask").count() === 1, "both buttons bring their part back");

        // Full screen hides DELA's menus; leaving the document puts them back
        const vis0 = await inShadow(s.page, (r) => [].filter.call(r.querySelectorAll("nav,[role=tablist],header"), (n) => n.offsetParent !== null && !n.closest("#ew-grid")).length);
        await dela(s.page).locator("#ew-t-full").click();
        st = await inShadow(s.page, (r) => ({ hidden: r.querySelectorAll(".ew-hide").length, label: r.querySelector("#ew-t-full").textContent, pressed: r.querySelector("#ew-t-full").getAttribute("aria-pressed"), page: !!r.querySelector(".dp-page"), bar: r.querySelector("#ew-bar").offsetParent !== null }));
        ok(st.hidden > 0 && st.label === "Exit full screen" && st.pressed === "true" && st.page && st.bar, "\"Full screen\" hides Dela AI's menus and keeps the document and its buttons: " + JSON.stringify(st) + ", menus before " + vis0);
        await dela(s.page).locator("#ew-t-full").click();
        st = await inShadow(s.page, (r) => ({ hidden: r.querySelectorAll(".ew-hide").length, label: r.querySelector("#ew-t-full").textContent }));
        ok(st.hidden === 0 && st.label === "Full screen", "\"Exit full screen\" puts the menus back");
        // Esc (the browser leaving its own full screen) puts the menus back too
        await dela(s.page).locator("#ew-t-full").click();
        await s.page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); else document.dispatchEvent(new Event("fullscreenchange")); });
        await s.page.waitForTimeout(500);
        st = await inShadow(s.page, (r) => ({ hidden: r.querySelectorAll(".ew-hide").length, label: r.querySelector("#ew-t-full").textContent, page: !!r.querySelector(".dp-page") }));
        ok(st.hidden === 0 && st.label === "Full screen" && st.page, "leaving the browser's full screen (Esc) puts the menus back and the button reads \"Full screen\": " + JSON.stringify(st));
        // A document sent for review shows "Review"; a draft shows "Build" again
        await sql("update playbooks set status = 'in_review' where title = 'Closing a matter'; select 1");
        await click(s.page, "← Library");
        await dela(s.page).getByText("Closing a matter").first().click();
        await dela(s.page).locator("#ew-bar").waitFor({ timeout: 15000 });
        st = await inShadow(s.page, (r) => [].map.call(r.querySelectorAll("#ew-stages li"), (l) => l.textContent).join("|"));
        ok(st === "\u2713Done: Build|2You are here: Team review|3Later: Approve|4Later: Delegate", "a document sent for review shows Build done and Team review marked: " + st);
        await sql("update playbooks set status = 'draft' where title = 'Closing a matter'; select 1");
        await click(s.page, "← Library");
        await dela(s.page).getByText("Closing a matter").first().click();
        await dela(s.page).locator("#ew-bar").waitFor({ timeout: 15000 });
        await dela(s.page).locator("#ew-t-full").click();
        await click(s.page, "← Library");
        await s.page.waitForTimeout(800);
        ok(await inShadow(s.page, (r) => r.querySelectorAll(".ew-hide").length) === 0, "leaving the document from full screen puts the menus back");
        await s.ctx.close();

        // ---------- Step 121 (docs/briefs/step-121-independent-reviewer.md): the independent review ----------
        await sql("update feature_switches set state = 'everyone' where key = 'independent_review'; select 1");
        // Step 119g: the review runs by itself unless the person turned that off. The checks below run it by hand,
        // so it is off for them; the automatic review has its own checks further down.
        await sql("insert into person_review_auto (person_id, auto) select id, false from people on conflict (person_id) do update set auto = false; select 1");
        try {
          s = await openDoc(1400);
          await dela(s.page).locator("#ew-tab-review").click();
          st = await inShadow(s.page, (r) => ({ card: !!r.querySelector("#ew-askbody #review-card"), old: !!r.querySelector("#newcomer-card"), text: (r.querySelector("#review-card") || { textContent: "" }).textContent, run: (r.querySelector("#rv-run") || {}).textContent, aud: [].map.call(r.querySelectorAll("#rv-audience option"), (o) => o.textContent).slice(0, 3).join("|") }));
          ok(st.card && !st.old && st.run === "Run review" && st.text.includes("Not reviewed yet") && st.text.includes("About this review") && st.text.includes("Never given: your firm profile") && st.aud === "Choose who (recommended)|Paralegal|Legal assistant", "with the switch on, \"AI review\" holds the independent review in place of the old check, and says what the reviewer is and is not given: " + st.run + " [" + st.aud + "]");
          const rv0 = (await sql("select count(*)::int n from doc_independent_reviews"))[0].n;
          // Step 119h: "Who will follow this document?" is under "How Dela AI reviews this document", closed until clicked
          await dela(s.page).locator("#rv-settings summary").click();
          await dela(s.page).locator("#rv-audience").selectOption({ label: "Paralegal" });
          // Step 119f: before any review, the card at the top of Ask Dela AI has one button, "Run review"
          st = await inShadow(s.page, (r) => ({ btn: (r.querySelector("#ew-score-run") || {}).textContent || "", text: (r.querySelector("#ew-score") || { innerText: "" }).innerText.replace(/\s+/g, " ") }));
          ok(st.btn === "Run review" && st.text.includes("Can someone new follow this?") && st.text.includes("Independent AI assessment"), "before any review, the card at the top of Ask Dela AI offers one button, \"Run review\": " + JSON.stringify(st));
          await dela(s.page).locator("#rv-run-top").dblclick();
          try { await dela(s.page).locator("#rv-result .rv-item").first().waitFor({ timeout: 20000 }); } catch (e) { throw new Error("the review did not show findings. The page says: " + await inShadow(s.page, (r) => r.querySelector("#review-card").innerText.slice(-300) + " // " + [].map.call(r.querySelectorAll(".toast,[role=alert]"), (x) => x.textContent).join(" | "))); }
          st = await inShadow(s.page, (r) => ({ badge: r.querySelector("#rv-badge").textContent, counts: r.querySelector("#rv-counts").textContent, items: [].map.call(r.querySelectorAll(".rv-item"), (x) => x.textContent), dropped: (r.querySelector("#rv-dropped") || {}).textContent, run: r.querySelector("#rv-run").textContent, score: !!r.querySelector("#rv-score"), text: r.querySelector("#review-card").innerText }));
          ok(st.badge === "Needs essential information" && st.counts.startsWith("1 Blocking1 Important") && st.items.length === 2 && st.items[0].includes("Approval owner not named") && st.items[0].includes("A new person would ask") && st.items[0].includes("Who approves this") && st.items[1].includes("Nothing in this part of the document covers this.") && !st.text.includes("Made-up quote") && /1 finding was left out/.test(st.dropped || "") && st.run === "Run review again" && !st.score, "a run lists the blocking finding first with its quote and question, leaves out the finding whose quote is not in the document and says so, and shows no score: " + st.badge + " / " + st.counts + " / " + st.dropped);
          ok((await sql("select count(*)::int n from doc_independent_reviews"))[0].n === rv0 + 1, "a double click on \"Run independent review\" saves one review");
          // "Does not apply" needs a reason; the finding stays on the record
          const second = dela(s.page).locator(".rv-item").nth(1);
          // Step 119h: a finding is a closed row until clicked
          await second.locator(".rv-top").click();
          await second.getByRole("button", { name: "Does not apply" }).click();
          await second.getByRole("button", { name: "Save reason" }).click();
          ok((await second.locator(".rv-why").textContent()) === "Say in a few words why it does not apply.", "\"Does not apply\" without a reason is refused in words");
          await second.getByLabel("Why this does not apply").fill("Our templates are in the matter folder every freelancer gets.");
          await second.getByRole("button", { name: "Save reason" }).click();
          await dela(s.page).locator("#rv-aside").waitFor({ timeout: 15000 });
          st = await inShadow(s.page, (r) => ({ counts: r.querySelector("#rv-counts").textContent, open: r.querySelectorAll("#rv-result > .rv-item").length, aside: r.querySelector("#rv-aside").textContent }));
          ok(st.counts.startsWith("1 Blocking0 Important") && st.aside.includes("Template not reachable") && st.aside.includes("every freelancer gets") && (await sql("select count(*)::int n from doc_review_dismissals"))[0].n === 1, "the finding set aside leaves the counts, stays on the card with its reason, and is recorded: " + st.counts);
          // "Go to section" moves the page; "Ask DELA to help fix this" hands the finding to the firm-aware chat
          await dela(s.page).locator(".rv-item").first().getByRole("button", { name: "Go to section" }).click();
          await s.page.waitForTimeout(400);
          st = await inShadow(s.page, (r) => { const hd = [].filter.call(r.querySelectorAll(".dp-page .dp-h"), (x) => x.textContent === "Steps")[0]; return Math.round(hd.getBoundingClientRect().top); });
          ok(st > -400 && st < 700, "\"Go to section\" brings the steps into view: " + st);
          await dela(s.page).locator(".rv-item").first().getByRole("button", { name: "Work on this with Dela AI" }).click();
          st = await inShadow(s.page, (r) => ({ tab: r.querySelector("#ew-tab-chat").getAttribute("aria-selected"), typed: r.querySelector('#ew-ask textarea[aria-label="Message about this document"]').value }));
          ok(st.tab === "true" && st.typed.includes("Approval owner not named") && st.typed.includes("Who approves this"), "\"Work on this with Dela AI\" opens \"Chat\" with the finding ready to send, and sends nothing by itself: " + st.typed.slice(0, 90));
          await dela(s.page).locator('#ew-ask textarea[aria-label="Message about this document"]').fill("");
          const sent = await sql("select audience, status, rubric_version from doc_independent_reviews order by created_at desc limit 1");
          ok(sent[0].audience === "Paralegal" && sent[0].status === "needs_essential" && sent[0].rubric_version.length > 0, "the review is saved with who it was written for and its status: " + JSON.stringify(sent[0]));
          // An edit makes the review out of date
          const purpose = dela(s.page).getByRole("textbox", { name: "Purpose", exact: true });
          await purpose.click(); await purpose.press("End"); await purpose.pressSequentially(" The office manager approves every closing before the letter goes out.");
          await s.page.waitForTimeout(3500);
          await click(s.page, "← Library");
          // The typing is saved on the way out: the Library list is there once the document page is gone
          await dela(s.page).locator("#ew-bar").waitFor({ state: "detached", timeout: 15000 });
          await dela(s.page).getByText("Closing a matter").first().click();
          await dela(s.page).locator("#ew-bar").waitFor({ timeout: 15000 });
          await dela(s.page).locator("#ew-tab-review").click();
          st = await inShadow(s.page, (r) => ({ text: r.querySelector("#review-card").innerText, run: r.querySelector("#rv-run").textContent, na: [].filter.call(r.querySelectorAll(".rv-item button"), (b) => b.textContent === "Does not apply").length }));
          ok(st.text.includes("The document changed since.") && st.run === "Run review again" && st.na === 0, "after the document changes, the card says the document changed since the review and nothing can be set aside on it");
          await dela(s.page).locator("#rv-run-top").click();
          await dela(s.page).locator("#rv-none").waitFor({ timeout: 20000 });
          st = await inShadow(s.page, (r) => ({ badge: r.querySelector("#rv-badge").textContent, none: r.querySelector("#rv-none").textContent, text: r.querySelector("#review-card").innerText }));
          ok(st.badge === "Ready for attorney review" && st.none.includes("This is not an approval") && !st.text.includes("The document changed since."), "\"Run review again\" on the fixed document says \"Ready for attorney review\", and that this is not an approval");
          ok((await sql("select status, approved_version from playbooks where title = 'Closing a matter'"))[0].approved_version === null, "the review approved nothing: the document is still a draft with no approved version");
          // Step 119e: with the score switch on, the card shows the number, how it is worked out and the help link
          // Step 119f: the review is in view at the top of the side card, on every tab. With the score switch off it
          // shows the review's own result and no number.
          st = await inShadow(s.page, (r) => ({ card: !!r.querySelector("#ew-score"), num: !!r.querySelector("#rv-num"), old: !!r.querySelector("#rv-score"), status: (r.querySelector("#ew-score-status") || {}).textContent || "", h: (r.querySelector("#ew-score .ew-score-h") || {}).textContent || "" }));
          ok(st.card && !st.num && !st.old && st.status === "Ready for attorney review" && st.h === "Can someone new follow this?", "with independent_review_score off, the card at the top of Ask Dela AI shows the result and no number: " + JSON.stringify(st));
          await sql("update feature_switches set state = 'everyone' where key = 'independent_review_score'; select 1");
          await click(s.page, "← Library");
          await dela(s.page).getByText("Closing a matter").first().click();
          await dela(s.page).locator("#ew-bar").waitFor({ timeout: 15000 });
          await dela(s.page).locator("#ew-score #rv-num").waitFor({ timeout: 15000 });
          st = await inShadow(s.page, (r) => ({ tab: r.querySelector("#ew-ask [role=tab][aria-selected=true]").textContent, num: r.querySelector("#rv-num").textContent, band: (r.querySelector("#ew-score-band") || {}).textContent || "", tip: r.querySelector("#ew-score .rv-tip").getAttribute("title"), href: r.querySelector("#rv-score-help").getAttribute("href"), open: r.querySelector("#ew-score-open").textContent, one: r.querySelectorAll("#rv-num").length }));
          const want = Number(st.num.split("/")[0]) >= 90 ? "Ready" : Number(st.num.split("/")[0]) >= 75 ? "Nearly ready" : Number(st.num.split("/")[0]) >= 50 ? "Needs work" : "Not ready";
          ok(/^\d{1,3}\/100$/.test(st.num) && st.band === want && st.tip.includes("weights add up to 100") && st.href.endsWith("?tab=help&article=independent-review-score") && st.one === 1,
            "with the score switch on, the number out of 100 and its words show at the top of Ask Dela AI, above the tabs, with the rule and a link to the help article: " + JSON.stringify(st));
          // Pictures for the release message: the score card in light and in dark
          await s.page.screenshot({ path: path.join(SHOTS, "119f-score-light.png") });
          await s.page.emulateMedia({ colorScheme: "dark" });
          await s.page.waitForTimeout(300);
          st = await inShadow(s.page, (r) => { const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
            const one = (q) => { const el = r.querySelector(q); if (!el) return null; let b = el, bg = "rgba(0, 0, 0, 0)"; while (b && b.nodeType === 1 && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { bg = getComputedStyle(b).backgroundColor; b = b.parentNode && b.parentNode.host ? b.parentNode.host : b.parentNode; } return Math.round(Math.abs(lum(getComputedStyle(el).color) - lum(bg)) * 100); };
            return { h: one("#ew-score .ew-score-h"), num: one("#ew-score #rv-num") }; });
          ok(st.h !== null && st.h >= 40 && st.num !== null && st.num >= 40, "in dark mode the score card's heading and number can be read: " + JSON.stringify(st));
          await s.page.screenshot({ path: path.join(SHOTS, "119f-score-dark.png") });
          await s.page.emulateMedia({ colorScheme: "light" });
          await dela(s.page).locator("#ew-score-open").click();
          ok(await inShadow(s.page, (r) => r.querySelector("#ew-ask [role=tab][aria-selected=true]").textContent.startsWith("AI review") && !!r.querySelector("#review-card")), "the link under the score opens the \"AI review\" tab with the findings");
          // The document changes: the card says so and offers one button
          await dela(s.page).locator(".dp-page .dp-t.rich").first().click();
          await s.page.keyboard.press("End");
          await s.page.keyboard.type(" Checked each week.");
          await dela(s.page).locator("#dp-save").click();
          await dela(s.page).locator("#ew-score-run").waitFor({ timeout: 15000 });
          st = await inShadow(s.page, (r) => ({ btn: r.querySelector("#ew-score-run").textContent, num: !!r.querySelector("#rv-num"), text: r.querySelector("#ew-score").innerText.replace(/\s+/g, " ") }));
          ok(st.btn === "Run review again" && st.num && st.text.includes("The document changed since."), "after the document changes, the card keeps the last score, says the document changed since, and has one button, \"Run review again\": " + JSON.stringify(st));
          // AI review of step 119f: the button on the card itself runs the review, once for two quick clicks
          const rvC = (await sql("select count(*)::int n from doc_independent_reviews"))[0].n;
          await dela(s.page).locator("#ew-score-run").dblclick();
          await dela(s.page).locator("#ew-score #rv-num").waitFor({ timeout: 30000 });
          await s.page.waitForTimeout(800);
          ok((await sql("select count(*)::int n from doc_independent_reviews"))[0].n === rvC + 1, "\"Run review again\" on the card runs the review, and two quick clicks save one review");
          // Someone who cannot run a review: the page and the card still show, with no button
          {
            let mode = "none";
            const x = await open(browser, 2200, { width: 1500, height: 950 });
            await x.page.route("**/playbooks/get?*", async (route) => { const r = await route.fetch(); const j = await r.json(); if (j && j.review) { j.review.can_run = false; if (mode === "none") j.review.latest = null; else if (j.review.latest) j.review.latest.stale = true; } await route.fulfill({ response: r, json: j }); });
            await click(x.page, "Library");
            await dela(x.page).getByText("Closing a matter").first().click();
            await dela(x.page).locator("#ew-score").waitFor({ timeout: 15000 });
            const a = await inShadow(x.page, (r) => ({ page: !!r.querySelector(".dp-page"), btn: !!r.querySelector("#ew-score-run"), text: r.querySelector("#ew-score").innerText.replace(/\s+/g, " "), full: r.querySelector(".ew-note-full").textContent }));
            mode = "stale";
            await click(x.page, "← Library");
            await dela(x.page).getByText("Closing a matter").first().click();
            await dela(x.page).locator("#ew-score").waitFor({ timeout: 15000 });
            const b = await inShadow(x.page, (r) => ({ page: !!r.querySelector(".dp-page"), btn: !!r.querySelector("#ew-score-run"), text: r.querySelector("#ew-score").innerText.replace(/\s+/g, " ") }));
            ok(a.page && !a.btn && a.text.includes("No review yet.") && b.page && !b.btn && b.text.includes("The document changed since."), "for someone who cannot run a review the document and the card still show, with no button: " + JSON.stringify([a, b]));
            // Leaving the document brings the page notice and the plan banner back: the page is no longer marked
            await click(x.page, "← Library");
            const l1 = await inShadow(x.page, (r) => ({ mark: !!r.querySelector(".wrap.ew-doc"), hidden: [].some.call(r.querySelectorAll(".notice-wrap,.limit-banner"), (n) => getComputedStyle(n).display === "none") }));
            await click(x.page, "Ask Dela AI");
            await x.page.waitForTimeout(600);
            const l2 = await inShadow(x.page, (r) => ({ mark: !!r.querySelector(".wrap.ew-doc"), hidden: [].some.call(r.querySelectorAll(".notice-wrap,.limit-banner"), (n) => getComputedStyle(n).display === "none") }));
            ok(!l1.mark && !l1.hidden && !l2.mark && !l2.hidden, "after leaving a document, the page notice and the plan banner are not hidden on the Library or on Ask Dela AI: " + JSON.stringify([l1, l2]));
            await x.ctx.close();
            // The words behind "What counts" are the page notice from settings: they follow the sensitive data rule
            const sens = (await sql("select value #>> '{}' v from settings where key = 'data.notice_text_sensitive'"))[0].v;
            await sql("update feature_switches set state = 'everyone' where key = 'client_details_allowed'; select 1");
            let full2 = "";
            try {
              const y = await open(browser, 2200, { width: 1500, height: 950 });
              await click(y.page, "Library");
              await dela(y.page).getByText("Closing a matter").first().click();
              await dela(y.page).locator("#ew-bar").waitFor({ timeout: 15000 });
              full2 = await inShadow(y.page, (r) => r.querySelector(".ew-note-full").textContent);
              await y.ctx.close();
            } finally { await sql("update feature_switches set state = 'off' where key = 'client_details_allowed'; select 1"); }
            ok(a.full.length > 40 && a.full !== sens && full2 === sens, "the words behind \"What counts\" follow the sensitive data rule and the notice in settings: " + JSON.stringify([a.full.slice(0, 60), full2.slice(0, 60)]));
            // The area: named under the title; the Area line shows by itself while no area is chosen; "Area" in "More" opens and closes it
            const la0 = (await sql("select state from feature_switches where key = 'library_areas'"))[0].state;
            const docA = (await sql("select p.id from playbooks p join organizations o on o.id = p.org_id join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 2200 and p.title = 'Closing a matter' and p.status = 'draft' order by p.created_at desc limit 1"))[0].id;
            const areaA = (await sql("select area_key k from playbooks where id = '" + docA + "'"))[0].k;
            await sql("update feature_switches set state = 'everyone' where key = 'library_areas'; update playbooks set area_key = null where id = '" + docA + "'; select 1");
            try {
              const z = await open(browser, 2200, { width: 1500, height: 950 });
              const line = () => inShadow(z.page, (r) => { const l = r.querySelector("#lib2-arealine"); return { shown: !!l && l.getClientRects().length > 0, sub: r.querySelector("#dp-id").textContent }; });
              const openA = async () => { const u = new URL(z.page.url()); u.searchParams.set("tab", "library"); u.searchParams.set("pb", docA); await z.page.goto(u.toString()); await dela(z.page).locator("#ew-bar").waitFor({ timeout: 20000 }); await z.page.waitForTimeout(1200); };
              await openA();
              const a1 = await line();
              await sql("update playbooks set area_key = 'matter_management' where id = '" + docA + "'; select 1");
              await openA();
              const a2 = await line();
              // Step 119g: the area is a dropdown in the header, between the status and "Delegate"; "More" has no "Area"
              const head = () => inShadow(z.page, (r) => {
                const kids = [].slice.call(r.querySelector("#ew-sub").children), at = (q) => kids.findIndex((k) => k.matches(q) || !!k.querySelector(q));
                const sel = r.querySelector("#ew-area-sel");
                return { order: [at("#ew-type"), at("#ew-area-sel"), at("#dp-state")], inBar: !!r.querySelector("#ew-bar #dp-open-delegate"), value: sel ? sel.value : null, label: sel ? sel.options[sel.selectedIndex].textContent : "", sub: r.querySelector("#dp-id").textContent,
                  menu: [].map.call(r.querySelectorAll("#ew-more-menu .ew-menu-i"), (b) => b.textContent).join("|") };
              });
              const a3 = await head();
              ok(a1.shown === false && a2.shown === false && a3.order[0] >= 0 && a3.order[0] < a3.order[1] && a3.order[1] < a3.order[2] && a3.inBar && a3.value === "matter_management" && !a3.sub.includes("Matter management") && !/(^|\|)Area(\||$)/.test(a3.menu),
                "the area is a chip in the line under the title, between the type and the status (F7), the line at the top left is gone and \"More options\" has no \"Area\": " + JSON.stringify([a1, a2, a3]));
              const other = await inShadow(z.page, (r) => { const o = [].find.call(r.querySelector("#ew-area-sel").options, (x) => x.value && x.value !== "matter_management"); return o.value; });
              await dela(z.page).locator("#ew-area-sel").selectOption(other);
              await waitFor(z.page, "Area saved");
              const a4 = await head();
              ok((await sql("select area_key k from playbooks where id = '" + docA + "'"))[0].k === other && a4.value === other, "choosing another area in the dropdown saves it: " + other);
              await sql("update playbooks set area_key = null where id = '" + docA + "'; select 1");
              await openA();
              const a5 = await head();
              ok(a5.value === "" && a5.label === "Choose an area", "a document with no area shows \"Choose an area\" in the same dropdown: " + JSON.stringify(a5));
              await z.ctx.close();
            } finally { await sql("update feature_switches set state = '" + la0 + "' where key = 'library_areas'; update playbooks set area_key = " + (areaA ? "'" + areaA + "'" : "null") + " where id = '" + docA + "'; select 1"); }
          }
          // ---------- Step 119g (Stacey 2026-12-12): one scrolling area, Export in "More", the automatic review ----------
          {
            const meG = "(select id from people where bd_member_id = 2200)";
            const docG = (await sql("select p.id from playbooks p join organizations o on o.id = p.org_id join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 2200 and p.title = 'Closing a matter' and p.status = 'draft' order by p.created_at desc limit 1"))[0].id;
            const runsG = async () => (await sql("select count(*)::int n from doc_independent_reviews where playbook_id = '" + docG + "'"))[0].n;
            const until = async (fn, ms) => { const end = Date.now() + (ms || 30000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 300)); } return false; };
            const g = await open(browser, 2200, { width: 1500, height: 950 });
            const openG = async () => { const u = new URL(g.page.url()); u.searchParams.set("tab", "library"); u.searchParams.set("pb", docG); await g.page.goto(u.toString()); await dela(g.page).locator("#ew-bar").waitFor({ timeout: 20000 }); await g.page.waitForTimeout(1200); };
            const typeAndSave = async (words) => { await dela(g.page).locator(".dp-page .dp-t.rich").first().click(); await g.page.keyboard.press("End"); await g.page.keyboard.type(words); await dela(g.page).locator("#dp-save").click(); };
            try {
              await openG();
              // Step 119h: an empty chat has its box at the top and nothing to scroll, so one message is sent first
              await dela(g.page).locator('#ew-askbody textarea[aria-label="Message about this document"]').fill("Who does step 1?");
              await dela(g.page).locator("#ew-askbody .composer button", { hasText: "Send" }).click();
              await dela(g.page).locator("#ew-askbody .msg.assistant").first().waitFor({ timeout: 30000 });
              const sc = await inShadow(g.page, (r) => {
                const oy = (q) => { const e = r.querySelector(q); return e ? getComputedStyle(e).overflowY : null; };
                const pane = r.querySelector("#ew-ask").getBoundingClientRect(), send = [].find.call(r.querySelectorAll("#ew-askbody .composer button"), (b) => b.textContent === "Send").getBoundingClientRect();
                return { pane: oy("#ew-ask"), body: oy("#ew-askbody"), chat: oy("#ew-askbody .chat"), inside: send.bottom <= pane.bottom + 1 && send.bottom <= window.innerHeight, paneFits: pane.bottom <= window.innerHeight + 1, hc: document.documentElement.classList.contains("dela-hc-doc") };
              });
              ok(sc.pane === "hidden" && sc.body === "hidden" && sc.chat === "auto" && sc.inside && sc.paneFits && sc.hc, "beside the document only the messages scroll: the card and the tab do not, \"Send\" stays inside the card, and the support bubble is off this page: " + JSON.stringify(sc));
              await dela(g.page).locator("#ew-tab-checklist").click();
              const ckText = await inShadow(g.page, (r) => r.querySelector("#ew-askbody").innerText);
              await dela(g.page).locator("#ew-more").click();
              const ex = await inShadow(g.page, (r) => ({ h: (r.querySelector("#ew-export-h") || {}).textContent, n: r.querySelectorAll("#ew-more-menu [id^=ew-export-]").length - 1 }));
              await dela(g.page).locator("#ew-more").click();
              ok(!/Export/.test(ckText) && /^Export/.test(ex.h || "") && ex.n === 5, "\"Export\" is in the \"More\" menu with its five formats, and no longer under the checklist: " + JSON.stringify(ex));
              // The automatic review: on for this person, a saved version gets its review with no click
              await sql("update person_review_auto set auto = true where person_id = " + meG + "; select 1");
              await openG();
              await until(async () => !(await inShadow(g.page, (r) => !!r.querySelector("#ew-score-busy"))), 30000);
              const r0 = await runsG();
              await typeAndSave(" Auto one.");
              ok(await until(async () => (await runsG()) === r0 + 1, 30000), "with \"Review after every save\" on, saving the document runs one review with no click");
              await dela(g.page).locator("#ew-score #rv-num").waitFor({ timeout: 30000 });
              await g.page.waitForTimeout(1500);
              ok((await runsG()) === r0 + 1 && !(await inShadow(g.page, (r) => !!r.querySelector("#ew-score-run"))), "the new score shows by itself, once, and the card has no button to press");
              // Off under "Review": nothing runs by itself, and the button is back
              await dela(g.page).locator("#ew-tab-review").click();
              // Step 119h: the switch is under "How Dela AI reviews this document", closed until clicked
              await dela(g.page).locator("#rv-settings summary").click();
              const sw = await inShadow(g.page, (r) => ({ on: r.querySelector("#rv-auto").checked, text: r.querySelector("#rv-auto-row").innerText.replace(/\s+/g, " ") }));
              ok(sw.on && sw.text.includes("Review after every save"), "the \"AI review\" tab has the \"Review after every save\" switch under \"How Dela AI reviews this document\", on: " + JSON.stringify(sw));
              await dela(g.page).locator("#rv-auto").click();
              ok(await until(async () => (await sql("select auto from person_review_auto where person_id = " + meG))[0].auto === false, 10000), "turning the switch off is saved for the person");
              await typeAndSave(" Auto two.");
              await dela(g.page).locator("#ew-score-run").waitFor({ timeout: 15000 });
              await g.page.waitForTimeout(2500);
              ok((await runsG()) === r0 + 1 && (await inShadow(g.page, (r) => r.querySelector("#ew-score-run").textContent)) === "Run review again", "with the switch off a save runs no review, and the card offers \"Run review again\"");
              // On again: the document changed since its review, so the review runs at once
              await dela(g.page).locator("#ew-tab-review").click();
              await dela(g.page).locator("#rv-auto").click();
              ok(await until(async () => (await runsG()) === r0 + 2, 30000), "turning the switch back on reviews the changed document at once");
              await until(async () => !(await inShadow(g.page, (r) => !!r.querySelector("#ew-score-busy"))), 30000);
              // Fixed in step 119g: "Save" reads the document again. When that answer came back after the review's
              // answer, it carried the older state and the new score never showed (seen in GitHub's Tests).
              await dela(g.page).locator("#ew-score #rv-num").waitFor({ timeout: 30000 });
              const slow = async (route) => { await new Promise((r) => setTimeout(r, 3000)); await route.continue(); };
              await g.page.route("**/playbooks/get", slow);
              await typeAndSave(" Auto three.");
              ok(await until(async () => (await runsG()) === r0 + 3, 30000), "a save runs its review while the document is still being read again");
              await g.page.waitForTimeout(4500);
              await g.page.unroute("**/playbooks/get", slow);
              const late = await inShadow(g.page, (r) => ({ num: !!r.querySelector("#ew-score #rv-num"), run: !!r.querySelector("#ew-score-run"), busy: !!r.querySelector("#ew-score-busy") }));
              ok(late.num && !late.run && !late.busy && (await runsG()) === r0 + 3, "the new score shows even when the document's own answer comes back after the review's: " + JSON.stringify(late));
            } finally { await sql("update person_review_auto set auto = false where person_id = " + meG + "; select 1"); await g.ctx.close(); }
          }
          await sql("update feature_switches set state = 'off' where key = 'independent_review_score'; select 1");
          await s.ctx.close();
        } finally { await sql("update feature_switches set state = 'off' where key in ('independent_review', 'independent_review_score'); select 1"); }

        // A tablet-size screen (Stacey 2026-12-13): "Ask Dela AI" is beside the document, and "Outline" opens over
        // the document's left without closing it
        s = await openDoc(820);
        await dela(s.page).locator("#ew-bar").waitFor({ timeout: 15000 });
        ok(await dela(s.page).locator("#ew-outline").count() === 0 && await dela(s.page).locator("#ew-ask").count() === 1 && await dela(s.page).locator(".dp-page").count() === 1, "on a tablet-size screen the document opens with \"Ask Dela AI\" beside it and the outline closed");
        await dela(s.page).locator("#ew-t-outline").click();
        st = await inShadow(s.page, (r) => ({ outline: !!r.querySelector("#ew-outline"), ask: !!r.querySelector("#ew-ask"), close: r.querySelector("#ew-outline .ew-close").offsetParent !== null, over: r.querySelector("#ew-app,.dela") ? r.host.scrollWidth <= r.host.clientWidth + 1 : true }));
        ok(st.outline && st.ask && st.close && st.over, "\"Outline\" opens it over the document with a Close button, \"Ask Dela AI\" stays, and nothing runs off the side");
        await dela(s.page).locator("#ew-t-ask").click();
        ok(await dela(s.page).locator("#ew-ask").count() === 0, "\"Ask Dela AI\" turns the card off");
        await dela(s.page).locator("#ew-t-ask").click();
        if (await dela(s.page).locator("#ew-outline").count() === 0) await dela(s.page).locator("#ew-t-outline").click();
        await dela(s.page).locator("#ew-outline .ew-link", { hasText: "Timing" }).click();
        await s.page.waitForTimeout(400);
        ok(await dela(s.page).locator("#ew-outline").count() === 0 && await inShadow(s.page, (r) => r.activeElement && r.activeElement.textContent) === "Timing", "picking a section closes the outline and goes there");
        await s.ctx.close();

        // ---------- Step 119c (docs/briefs/step-119c-suggested-edits-in-place.md): suggested edits beside their section ----------
        {
          const D9 = (await sql("select p.id, p.current_version v, pe.id person from playbooks p join organizations o on o.id = p.org_id join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 2200 and p.title = 'Closing a matter' and p.status = 'draft' order by p.created_at desc limit 1"))[0];
          await sql("update playbooks set title = 'Suggested edits test' where id = '" + D9.id + "'; select 1");
          const body9 = (await sql("select body from playbook_versions where playbook_id = '" + D9.id + "' and version = " + D9.v))[0].body;
          const suggest = async (p) => (await sql("select dela_pb_suggest('" + JSON.stringify({ person_id: D9.person, id: D9.id, ...p }).replace(/'/g, "''") + "'::jsonb) r"))[0].r;
          const two = await suggest({ kind: "ai", note: "Tighten the timing", proposed: { ...body9, timing: "Within two business days of the last invoice.", purpose: "So that every closed matter leaves nothing open." } });
          const com = await suggest({ kind: "comment", part: "step:1", comment: "Name the tool", note: "Name the tool", proposed: { text: "Check the trust balance in Clio first." } });
          const old = await suggest({ kind: "ai", base_version: D9.v - 1, note: "An older idea", proposed: { ...body9, trigger: "When the last invoice is paid in full." } });
          const kpi = await suggest({ kind: "ai", note: "Add a measure", proposed: { ...body9, kpis: [{ name: "Days to close", target: "5" }] } });
          ok(two.ok && com.ok && old.ok && kpi.ok, "four suggested edits wait on the test document: " + JSON.stringify([two, com, old, kpi]));
          const open9 = async () => { const x = await open(browser, 2200, { width: 1500, height: 950 }); await click(x.page, "Library"); await dela(x.page).getByText("Suggested edits test").first().click(); await dela(x.page).locator(".dp-page").waitFor({ timeout: 15000 }); /* step 119f: the outline is closed at first */ if (await dela(x.page).locator("#ew-t-outline").count() && !(await dela(x.page).locator("#ew-outline").count())) await dela(x.page).locator("#ew-t-outline").click(); return x; };
          const cards = (page) => inShadow(page, (r) => [...r.querySelectorAll(".dp-page .dp-sec")].filter((x) => x.querySelector(".ew-sg")).map((x) => ({ sec: x.querySelector(".dp-h").textContent,
            cards: [...x.querySelectorAll(".ew-sg")].map((c) => { c.querySelectorAll("details").forEach((d) => { d.open = true; }); return c; }).map((c) => ({ text: c.innerText.replace(/\s+/g, " "), btns: [...c.querySelectorAll("button[data-sg]")].map((b) => b.textContent).join("|") })) })));
          const vers = async () => (await sql("select count(*)::int n from playbook_versions where playbook_id = '" + D9.id + "'"))[0].n;
          const status = async (id) => (await sql("select status from playbook_suggestions where id = '" + id + "'"))[0].status;

          // With the editor workspace off, nothing shows in the document
          await sql("update feature_switches set state = 'off' where key = 'editor_workspace'; select 1");
          s = await open9();
          ok((await cards(s.page)).length === 0, "with editor_workspace off, no suggested edit shows in the document");
          await s.ctx.close();
          await sql("update feature_switches set state = 'everyone' where key = 'editor_workspace'; select 1");

          s = await open9();
          // Step 119e: the card is short. The old and new wording sits behind "Show the change", closed until clicked
          const short9 = await inShadow(s.page, (r) => { const d = [...r.querySelectorAll(".dp-page .ew-sg details.ew-sg-more")]; return { n: d.length, open: d.filter((x) => x.open).length, sum: d[0] ? d[0].querySelector("summary").textContent.trim() : "" }; });
          ok(short9.n >= 4 && short9.open === 0 && short9.sum === "Show the change", "each suggested edit card is short, with the wording behind a closed \"Show the change\": " + JSON.stringify(short9));
          await dela(s.page).locator(".dp-sec .ew-sg details.ew-sg-more summary").first().click();
          ok(await inShadow(s.page, (r) => r.querySelector(".dp-sec .ew-sg details.ew-sg-more").open), "a click on \"Show the change\" opens the wording inside the card");
          let c9 = await cards(s.page);
          const at = (name) => (c9.filter((x) => x.sec === name)[0] || { cards: [] }).cards;
          // Check of 2026-12-12: a suggestion for a part this kind of document has no section for shows above the first section, with its buttons
          const loose9 = await inShadow(s.page, (r) => { const b = r.querySelector(".dp-page #ew-sg-loose"), c = b && b.querySelector(".ew-sg"); if (c) c.querySelectorAll("details").forEach((d) => { d.open = true; }); return { n: b ? b.querySelectorAll(".ew-sg").length : 0, text: c ? c.innerText.replace(/\s+/g, " ") : "", btns: c ? [...c.querySelectorAll("button[data-sg]")].map((x) => x.textContent).join("|") : "", first: b && b.nextElementSibling ? (b.nextElementSibling.querySelector(".dp-h") || {}).textContent : "" }; });
          ok(loose9.n === 1 && loose9.text.includes("Add a measure") && loose9.text.includes("does not show as a section") && loose9.btns === "Reject" && loose9.first === "Purpose", "a suggestion for a part with no section shows above the first section, with \"Reject\" only: " + JSON.stringify(loose9));
          ok(c9.map((x) => x.sec).join("|") === "Purpose|Trigger|Steps|Timing", "a suggested edit shows under each section it changes, and only there: " + c9.map((x) => x.sec).join("|"));
          ok(at("Timing").length === 1 && at("Timing")[0].text.includes("Dela AI suggested edit") && at("Timing")[0].text.includes("Part of one suggestion (2 sections)") && at("Timing")[0].text.includes("Tighten the timing")
            && at("Timing")[0].text.includes("Within two business days of the last invoice.") && !at("Timing")[0].text.includes("nothing open") && at("Timing")[0].btns === "Accept|Reject"
            && at("Timing")[0].text.includes("\"Accept\" and \"Reject\" decide the whole suggestion, in all 2 sections.") && at("Timing")[0].text.includes("Accepting saves a new draft version. It approves nothing."),
            "the card under \"Timing\" shows its own wording only, says it is part of one suggestion for 2 sections, and that accepting approves nothing: " + JSON.stringify(at("Timing")));
          ok(at("Purpose")[0].text.includes("So that every closed matter leaves nothing open.") && at("Purpose")[0].btns === "Accept|Reject", "the same suggestion shows under \"Purpose\" with its wording there");
          ok(at("Steps").length === 1 && at("Steps")[0].text.includes("Suggested edit from ") && at("Steps")[0].text.includes("Step 1") && at("Steps")[0].text.includes("Check the trust balance in Clio first.") && !at("Steps")[0].text.includes("Part of one suggestion"), "a suggestion from a comment shows under \"Steps\", for its step: " + JSON.stringify(at("Steps")));
          ok(at("Trigger")[0].text.includes("Made for version " + (D9.v - 1) + ". The document has changed since, so it cannot be accepted.") && at("Trigger")[0].btns === "Reject", "a suggestion made for an earlier version cannot be accepted, only rejected: " + JSON.stringify(at("Trigger")));
          const flags = await inShadow(s.page, (r) => [...r.querySelectorAll("#ew-outline .ew-link")].filter((b) => b.querySelector(".ew-flag-sg")).map((b) => b.querySelector(".ew-name").textContent).join("|"));
          ok(flags === "Purpose|Trigger|Steps|Timing", "the outline marks those sections \"Suggested edit\": " + flags);
          // "See the whole suggestion" opens the Review tab, which lists all four, also the one with no section in this document
          await dela(s.page).locator(".dp-sec .ew-sg button", { hasText: "See the whole suggestion" }).first().click();
          st = await inShadow(s.page, (r) => ({ sel: r.querySelector("#ew-tab-review").getAttribute("aria-selected"), n: r.querySelectorAll("#ew-askbody [id^='sg-item-']").length, text: r.querySelector("#ew-askbody").innerText, moved: !!r.querySelector("#sg-moved") }));
          ok(st.sel === "true" && st.n === 4 && st.text.includes("Add a measure") && st.text.includes("KPIs") && !st.moved, "\"See the whole suggestion\" opens \"Review\", which lists all four suggestions with their buttons: " + JSON.stringify({ sel: st.sel, n: st.n, moved: st.moved }));
          await s.page.screenshot({ path: path.join(SHOTS, "editor-suggested-edit.png"), fullPage: true });

          // Reject from the card, with two fast clicks: decided once, no wording changes, no new version
          const v0 = await vers();
          let decides = 0;
          s.page.on("request", (q) => { if (q.url().includes("/playbooks/decide")) decides++; });
          await dela(s.page).locator(".dp-sec .ew-sg button[data-sg='" + com.suggestion_id + "'][data-do='reject']").dblclick();
          for (let i = 0; i < 40 && await status(com.suggestion_id) === "open"; i++) await s.page.waitForTimeout(250);
          await waitFor(s.page, "Rejected", 15000);
          await dela(s.page).locator(".dp-page").waitFor({ timeout: 15000 });
          c9 = await cards(s.page);
          ok(await status(com.suggestion_id) === "rejected" && await vers() === v0 && c9.map((x) => x.sec).join("|") === "Purpose|Trigger|Timing", "\"Reject\" on the card rejects the suggestion once, saves no version, and the card is gone: " + c9.map((x) => x.sec).join("|"));
          ok(decides === 1, "two fast clicks on \"Reject\" send one decision: " + decides);

          // Accept from the card under "Timing", with two fast clicks: one new draft version with both sections changed, nothing approved
          await dela(s.page).locator(".dp-sec .ew-sg button[data-sg='" + two.suggestion_id + "'][data-do='accept']").last().dblclick();
          for (let i = 0; i < 40 && await status(two.suggestion_id) === "open"; i++) await s.page.waitForTimeout(250);
          await waitFor(s.page, "Nothing was approved.", 15000);
          await dela(s.page).locator(".dp-page").waitFor({ timeout: 15000 });
          const after = (await sql("select p.current_version v, p.approved_version a, p.status, (select body from playbook_versions x where x.playbook_id = p.id and x.version = p.current_version) body from playbooks p where p.id = '" + D9.id + "'"))[0];
          ok(await status(two.suggestion_id) === "accepted" && await vers() === v0 + 1 && after.v === D9.v + 1 && after.a === null && after.status === "draft" && after.body.timing === "Within two business days of the last invoice." && after.body.purpose === "So that every closed matter leaves nothing open.",
            "\"Accept\" on one card accepts the whole suggestion once: one new draft version with both sections changed, and nothing approved: " + JSON.stringify({ v: after.v, a: after.a, status: after.status }));
          ok((await cards(s.page)).length === 0 && (await text(s.page)).includes("Within two business days of the last invoice."), "the cards are gone and the document shows the accepted wording");
          ok(decides === 2, "two fast clicks on \"Accept\" send one decision: " + (decides - 1));
          // Asked for in the chat beside the document: the document stays open and the suggestion shows under its sections
          await dela(s.page).locator("#ew-tab-chat").click();
          await dela(s.page).locator('#ew-askbody textarea[aria-label="Message about this document"]').fill("Please add a welcome email step");
          await dela(s.page).locator("#ew-askbody button", { hasText: "Send" }).click();
          await dela(s.page).locator(".dp-page .ew-sg").first().waitFor({ timeout: 30000 });
          c9 = await cards(s.page);
          st = await inShadow(s.page, (r) => ({ page: !!r.querySelector(".dp-page"), chat: r.querySelector("#ew-askbody").innerText }));
          ok(st.page && c9.map((x) => x.sec).join("|") === "Purpose|Steps" && c9[1].cards[0].text.includes("Add a welcome email step") && c9[1].cards[0].text.includes("Send the welcome email.") && st.chat.includes("Nothing has changed yet: it shows under the section it changes, and on the \"AI review\" tab."),
            "a change asked for in the chat beside the document becomes a suggestion that shows under its sections, and the document stays open: " + c9.map((x) => x.sec).join("|"));
          await s.ctx.close();

          // Changes typed and not saved as a version: a Dela AI suggestion is not accepted over them
          const body10 = (await sql("select body from playbook_versions where playbook_id = '" + D9.id + "' and version = " + after.v))[0].body;
          const five = await suggest({ kind: "ai", note: "Say where it is saved", proposed: { ...body10, timing: "Within one business day." } });
          // Accepting saved the document under the title in its body: the test's own title is put back
          await sql("update playbooks set title = 'Suggested edits test' where id = '" + D9.id + "'; select 1");
          s = await open9();
          const editB = dela(s.page).getByRole("button", { name: "Edit", exact: true });
          if (await editB.count()) await editB.first().click();
          const purpose9 = dela(s.page).getByRole("textbox", { name: "Purpose", exact: true });
          await purpose9.click();
          await purpose9.pressSequentially(" Typed by the attorney.");
          await dela(s.page).locator(".dp-sec .ew-sg button[data-sg='" + five.suggestion_id + "'][data-do='accept']").click();
          await waitFor(s.page, "those changes are not saved as a version yet", 15000);
          ok(await status(five.suggestion_id) === "open" && await vers() === v0 + 1, "with unsaved changes on the page, \"Accept\" decides nothing and says why");
          // "Reject" with unsaved typing, two fast clicks: one decision, no new version, and what was typed is still there
          let rejects = 0;
          s.page.on("request", (q) => { if (q.url().includes("/playbooks/decide")) rejects++; });
          await dela(s.page).locator(".dp-sec .ew-sg button[data-sg='" + five.suggestion_id + "'][data-do='reject']").dblclick();
          for (let i = 0; i < 40 && await status(five.suggestion_id) === "open"; i++) await s.page.waitForTimeout(250);
          await waitFor(s.page, "Rejected", 15000);
          await dela(s.page).locator(".dp-page").waitFor({ timeout: 15000 });
          ok(await status(five.suggestion_id) === "rejected" && rejects === 1 && await vers() === v0 + 1 && (await sql("select count(*)::int n from playbook_working where playbook_id = '" + D9.id + "' and body::text like '%Typed by the attorney.%'"))[0].n === 1 && (await text(s.page)).includes("are back in the document"), "\"Reject\" with unsaved typing decides once, saves no version, and keeps what was typed: " + JSON.stringify({ rejects, v: await vers() - v0 }));
          await s.ctx.close();

          // ---- Step 119e: the editor as in Stacey's mockups ----
          s = await open9();
          st = await inShadow(s.page, (r) => ({ head: !!r.querySelector("#ew-head"), title: (r.querySelector("#ew-title") || {}).textContent, sub: (r.querySelector("#dp-id") || {}).textContent, tabs: r.querySelectorAll(".dp-tabs").length,
            pill: !!r.querySelector("#ew-stage-pill, .ew-stage-pill"), now: (r.querySelector("#ew-stages li.now") || {}).textContent, say: (r.querySelector("#ew-guide-say") || {}).textContent, line: !!r.querySelector("#ew-approved-line"), more: (r.querySelector("#ew-more") || {}).textContent, menu: r.querySelector("#ew-more-menu").style.display }));
          ok(st.head && st.title === "Closing a matter" && /^SOP · .*Version \d+$/.test(st.sub) && st.tabs === 0 && st.more === "More options" && st.menu === "none", "the document header shows the title, \"SOP · ... · Version N\" (inside \"Document details\") and \"More options\", and the old row of tabs is gone: " + JSON.stringify(st));
          ok(!st.pill && st.now === "1You are here: Build" && String(st.say).startsWith("You are writing this document.") && !st.line, "the stage line marks the stage and says what to do next (the \"Build stage\" pill is gone), and a draft that was never approved has no line about an approved version: " + st.say);
          await dela(s.page).locator("#ew-more").click();
          st = await inShadow(s.page, (r) => ({ items: [].map.call(r.querySelectorAll("#ew-more-menu .ew-menu-i"), (b) => b.textContent.replace(/\(\d+\)/, "(n)")).join("|"), exp: r.querySelector("#ew-more").getAttribute("aria-expanded") }));
          ok(st.items === "Post a Flex Gig|Comments (n)|Activity|Versions|Files (n)|Details|Word|PDF|Markdown|Web page|Step checklist" && st.exp === "true", "\"More options\" opens \"Post a Flex Gig\", Comments, Activity, Versions, Files and Details, and holds \"Export\": " + st.items);
          await dela(s.page).locator("#ew-more-menu .ew-menu-i", { hasText: "Versions" }).click();
          await dela(s.page).locator("#ew-back").waitFor({ timeout: 15000 });
          st = await inShadow(s.page, (r) => ({ back: r.querySelector("#ew-back").textContent, h: r.querySelector("#ew-back-row h2").textContent, page: !!r.querySelector(".dp-page"), tabs: r.querySelectorAll(".dp-tabs").length, text: r.textContent.includes("Version 1") }));
          ok(st.back === "← Back to the document" && st.h === "Versions" && !st.page && st.tabs === 0 && st.text, "\"Versions\" from the menu opens the versions page with \"← Back to the document\": " + JSON.stringify(st));
          await dela(s.page).locator("#ew-more").click();
          ok(await inShadow(s.page, (r) => [].map.call(r.querySelectorAll("#ew-more-menu .ew-menu-i"), (b) => b.textContent)[1]) === "Document", "on another page the menu has \"Document\" after \"Post a Flex Gig\"");
          await dela(s.page).locator("#ew-more").click();
          await dela(s.page).locator("#ew-back").click();
          await dela(s.page).locator(".dp-page").waitFor({ timeout: 15000 });
          ok(await dela(s.page).locator("#ew-back").count() === 0, "\"← Back to the document\" brings the document back");
          // The formatting bar: bold on chosen words is saved as a mark and the pill says the draft is not saved as a version
          const edit11 = dela(s.page).getByRole("button", { name: "Edit", exact: true });
          if (await edit11.count()) await edit11.first().click();
          await dela(s.page).locator("#ew-toolbar").waitFor({ timeout: 15000 });
          st = await inShadow(s.page, (r) => [].map.call(r.querySelectorAll("#ew-toolbar button"), (b) => b.getAttribute("aria-label")).join("|"));
          ok(st === "Bold|Italic|Underline|Bulleted list|Link the chosen words|Undo", "the formatting bar above the document has Bold, Italic, Underline, a list, a link and Undo: " + st);
          await dela(s.page).locator("#ew-toolbar button[aria-label='Bold']").click();
          await waitFor(s.page, "Click in the text you want to change first.", 10000);
          const timing11 = dela(s.page).getByRole("textbox", { name: "Do this, time rule 1", exact: true });
          await timing11.click();
          await s.page.keyboard.press("Control+A");
          // Check of 2026-12-12: one formatting bar. With the cursor in a long text, the fuller set of buttons sits in the bar above the document
          st = await inShadow(s.page, (r) => ({ bars: r.querySelectorAll(".dp-fmt").length, docked: !!r.querySelector("#ew-toolbar .dp-fmt.docked"), short: r.querySelector("#ew-toolbar .ew-tb-static").offsetParent !== null }));
          ok(st.bars === 1 && st.docked && !st.short, "with the cursor in a text there is one formatting bar, above the document: " + JSON.stringify(st));
          await dela(s.page).locator("#ew-toolbar .dp-fmt button[aria-label='Bold']").click();
          let bold11 = 0;
          for (let i = 0; i < 40 && !bold11; i++) { await s.page.waitForTimeout(250); bold11 = (await sql("select count(*)::int n from playbook_working where playbook_id = '" + D9.id + "' and body->>'timing' like '**%**'"))[0].n; }
          st = await inShadow(s.page, (r) => ({ saved: (r.querySelector("#ew-saved") || {}).textContent, b: !!r.querySelector(".dp-page .dp-t b, .dp-page .dp-t strong") }));
          ok(bold11 === 1 && st.b && st.saved === "All changes saved", "\"Bold\" on chosen words shows them bold, keeps them as a mark in the draft, and the header says \"All changes saved\" once the draft is kept: " + JSON.stringify({ bold11, ...st }));
          // The pill says the same after the page is drawn again
          await dela(s.page).locator("#ew-more").click();
          await dela(s.page).locator("#ew-more-menu .ew-menu-i", { hasText: "Activity" }).click();
          await dela(s.page).locator("#ew-back").click();
          await dela(s.page).locator(".dp-page").waitFor({ timeout: 15000 });
          ok(await inShadow(s.page, (r) => (r.querySelector("#ew-saved") || {}).textContent) === "All changes saved", "the header still reads \"All changes saved\" after a visit to \"Activity\" and back");
          // ---- Check of 2026-12-12 (steps 17, 19, 20): an accepted suggestion was undone by an old working copy ----
          const wk = async () => (await sql("select count(*)::int n from playbook_working where playbook_id = '" + D9.id + "'"))[0].n;
          const cur9 = async () => (await sql("select current_version v from playbooks where id = '" + D9.id + "'"))[0].v;
          const timing12 = dela(s.page).getByRole("textbox", { name: "Do this, time rule 1", exact: true });
          const boldBtn = dela(s.page).locator("#ew-toolbar .dp-fmt button[aria-label='Bold']");
          // Bold off (the saved version has it bold), then on again: the page reads as the saved version, so no working copy is kept
          await timing12.click(); await s.page.keyboard.press("Control+A"); await boldBtn.click();
          for (let i = 0; i < 40 && await wk() === 0; i++) await s.page.waitForTimeout(250);
          ok(await wk() === 1, "a change to the text is kept as a working copy");
          await s.page.keyboard.press("Control+A"); await boldBtn.click();
          for (let i = 0; i < 40 && await wk() === 1; i++) await s.page.waitForTimeout(250);
          ok(await wk() === 0, "when the text reads as the saved version again, no working copy is left behind");
          const ask12 = async (words) => {
            await dela(s.page).locator("#ew-tab-chat").click();
            await dela(s.page).locator('#ew-askbody textarea[aria-label="Message about this document"]').fill(words);
            await dela(s.page).locator("#ew-askbody button", { hasText: "Send" }).click();
            await dela(s.page).locator(".dp-page .ew-sg").first().waitFor({ timeout: 30000 });
            return (await sql("select id from playbook_suggestions where playbook_id = '" + D9.id + "' and status = 'open' order by created_at desc limit 1"))[0].id;
          };
          const sgA = await ask12("Please add a welcome email step");
          await dela(s.page).locator(".dp-sec .ew-sg button[data-sg='" + sgA + "'][data-do='reject']").first().click();
          await waitFor(s.page, "Rejected", 15000);
          st = await inShadow(s.page, (r) => ({ cards: r.querySelectorAll(".dp-page .ew-sg").length, flags: r.querySelectorAll("#ew-outline .ew-flag-sg").length }));
          ok(st.cards === 0 && st.flags === 0, "when \"Rejected\" shows, the card and the outline marks are gone: " + JSON.stringify(st));
          await dela(s.page).locator(".dp-page").waitFor({ timeout: 15000 });
          const v12 = await cur9();
          const sgB = await ask12("Please add a welcome email step");
          await dela(s.page).locator(".dp-sec .ew-sg button[data-sg='" + sgB + "'][data-do='accept']").first().click();
          await waitFor(s.page, "Nothing was approved.", 15000);
          for (let i = 0; i < 40 && await status(sgB) === "open"; i++) await s.page.waitForTimeout(250);
          await dela(s.page).locator(".dp-page").waitFor({ timeout: 15000 });
          await s.page.waitForTimeout(1500);
          st = await inShadow(s.page, (r) => ({ words: r.querySelector(".dp-page").innerText.includes("Send the welcome email."), stale: (r.querySelector("#dp-stale") || { textContent: "" }).textContent, sub: r.querySelector("#dp-id").textContent }));
          ok(await cur9() === v12 + 1 && await wk() === 0 && st.words && !st.stale.includes("newer version") && st.sub.endsWith("Version " + (v12 + 1)),
            "after \"Accept\" the document holds the accepted words, exactly one version was added, and nothing says a newer version was saved: " + JSON.stringify({ v: await cur9(), was: v12, wk: await wk(), ...st }));
          await dela(s.page).locator("#ew-more").click();
          await dela(s.page).locator("#ew-more-menu .ew-menu-i", { hasText: "Versions" }).click();
          await dela(s.page).locator("#ew-back").waitFor({ timeout: 15000 });
          st = await inShadow(s.page, (r) => ({ sub: r.querySelector("#dp-id").textContent, list: (function () { var n = Number(r.querySelector("#dp-id").textContent.split("Version ").pop()); var c = r.querySelector("#dp-id").closest(".ew-head, .card, header") ; var t = ""; [].forEach.call(r.querySelectorAll("*"), function (e) { if (!e.children.length && !(c && c.contains(e))) t += " " + e.textContent; }); return t.includes("Version " + n) && !t.includes("Version " + (n + 1)); })() }));
          ok(await cur9() === v12 + 1 && st.sub.endsWith("Version " + (v12 + 1)) && st.list, "\"Versions\" lists the same newest version the header names, and opening it saved nothing more: " + JSON.stringify(st));
          await dela(s.page).locator("#ew-back").click();
          await dela(s.page).locator(".dp-page").waitFor({ timeout: 15000 });
          ok((await inShadow(s.page, (r) => r.querySelector(".dp-page").innerText)).includes("Send the welcome email."), "the accepted words are still there after a visit to \"Versions\"");
          await s.ctx.close();
          // Switch off: the old screen, with its row of tabs and no new header
          await sql("update playbooks set title = 'Suggested edits test' where id = '" + D9.id + "'; update feature_switches set state = 'off' where key = 'editor_workspace'; select 1");
          s = await open9();
          st = await inShadow(s.page, (r) => ({ head: !!r.querySelector("#ew-head"), bar: !!r.querySelector("#ew-toolbar"), tabs: [].map.call(r.querySelectorAll(".dp-tabs [role=tab]"), (b) => b.textContent.replace(/ \(\d+\)/, "")).join("|") }));
          ok(!st.head && !st.bar && st.tabs === "Document|Chat|Suggested edits|Comments|Activity|Versions|Files", "with editor_workspace off the old screen shows, with its row of tabs: " + JSON.stringify(st));
          await s.ctx.close();
          await sql("update feature_switches set state = 'everyone' where key = 'editor_workspace'; select 1");
          // ---------- Step 119g: an approved document shows "Edit"; someone who can only read sees "View only" ----------
          {
            const docE = (await sql("select p.id from playbooks p join organizations o on o.id = p.org_id join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 2200 and p.title = 'Closing a matter' order by p.created_at desc limit 1"))[0].id;
            const apr = (await sql("select dela_pb_status((select id from people where bd_member_id = 2200), '" + docE + "', 'approve') r"))[0].r;
            ok(apr && apr.ok === true, "the test document is approved for this check: " + JSON.stringify(apr));
            const av0 = (await sql("select state from feature_switches where key = 'approved_view'"))[0].state;
            await sql("update feature_switches set state = 'everyone' where key = 'approved_view'; select 1");
            let viewer = false;
            const e = await open(browser, 2200, { width: 1500, height: 950 });
            await e.page.route("**/playbooks/get?*", async (route) => { const r = await route.fetch(); const j = await r.json(); if (viewer && j && j.role) { j.role = "viewer"; if (j.review) j.review.can_run = false; } await route.fulfill({ response: r, json: j }); });
            const openE = async () => { const u = new URL(e.page.url()); u.searchParams.set("tab", "library"); u.searchParams.set("pb", docE); await e.page.goto(u.toString()); await dela(e.page).locator("#ew-bar").waitFor({ timeout: 20000 }); await e.page.waitForTimeout(1000); };
            const lookE = () => inShadow(e.page, (r) => ({ edit: (r.querySelector("#ew-head #dp-new-draft") || {}).textContent || "", only: (r.querySelector("#ew-viewonly") || {}).textContent || "", bar: !!r.querySelector("#ew-toolbar"), typing: r.querySelectorAll(".dp-page [contenteditable=true]").length, note: (r.querySelector("#dp-inuse") || { innerText: "" }).innerText.replace(/\s+/g, " ") }));
            await openE();
            const e1 = await lookE();
            ok(e1.edit === "Edit" && !e1.only && !e1.bar && e1.typing === 0 && e1.note.includes("click \"Edit\" at the top"), "an approved document in use shows one \"Edit\" button in the header, and nothing can be typed yet: " + JSON.stringify(e1));
            await dela(e.page).locator("#ew-head #dp-new-draft").click();
            await dela(e.page).locator("#ew-toolbar").waitFor({ timeout: 15000 });
            const e2 = await lookE();
            ok(e2.bar && e2.typing > 0 && !e2.edit, "\"Edit\" opens a new draft with the formatting bar, ready to type in: " + JSON.stringify(e2));
            ok((await sql("select status, approved_version v from playbooks where id = '" + docE + "'"))[0].status === "approved", "opening the draft changed nothing yet: the approved version is still in use");
            viewer = true;
            await openE();
            const e3 = await lookE();
            ok(e3.only === "View only" && !e3.edit && !e3.bar && e3.typing === 0, "someone who can only read sees \"View only\" and no \"Edit\": " + JSON.stringify(e3));
            await e.ctx.close();
            await sql("update feature_switches set state = '" + av0 + "' where key = 'approved_view'; select 1");
          }
        }
        void root;
      } finally { await sql("update feature_switches set state = 'off' where key = 'editor_workspace'; update feature_switches set state = '" + ed0 + "' where key = 'document_editor_v2'; update feature_switches set state = '" + hk0 + "' where key = 'handoff_kit'; select 1"); }
    } finally { await sql("update feature_switches set state = 'off' where key = 'dela_conversation'; delete from bd_categories where key = 'p990122'; " + Object.entries({ ...(sw122 || {}), ...(sw118 || {}) }).map(([k, v]) => "update feature_switches set state = '" + v + "' where key = '" + k + "'; ").join("") + "select 1"); }

    // ---------- Freelancer ----------
    s = await open(browser, 2202);
    t = await text(s.page);
    ok(!t.includes("Library"), "freelancers have no library tab in Phase 1");
    await s.ctx.close();

    console.log("\n" + passed + " browser checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
