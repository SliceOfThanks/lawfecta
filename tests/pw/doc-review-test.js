// Browser test of step 119h, parts M, G, H and I (the document page beside "Ask Dela AI"):
// M  the score stays on the card while typing, while a review runs, and after a saved change with "Review after every save" off
// G  the "AI review" tab in four parts: "Result", "What to fix (n)", "How Dela AI reviews this document", "About this review"
// H  an empty chat has its message box near the top with starter buttons; after one message the box is at the bottom
// I  "Work on this with Dela AI" opens "Chat" with the finding ready
// Real widgets, api and database; the AI is the stand-in in tests/pw/server.ts.
// Needs tools/dbtest.sh, then tests/pw/server.ts (port 8787, or BASE=http://127.0.0.1:<port>).   node tests/pw/doc-review-test.js
// SHOTS=<folder> also saves pictures of the "AI review" tab and the empty chat, in light and in dark.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); return (await r.json()).rows; }

async function open(browser, uid, viewport) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 1500, height: 950 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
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
const click = (page, name) => dela(page).getByRole("button", { name: name, exact: true }).first().click();
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const until = async (fn, ms) => { const end = Date.now() + (ms || 30000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 250)); } return false; };
const BD = 4300;
const ME = "(select id from people where bd_member_id = " + BD + ")";
const TA = '#ew-ask textarea[aria-label="Message about this document"]';

(async () => {
  const browser = await chromium.launch();
  const was0 = await sql("select key, state from feature_switches");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'playbook_library', 'document_standard', 'handoff_kit'); select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${BD}, 'Member ${BD}', '${BD}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side(${ME}, 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${BD}, 'access' where not exists (select 1 from access_list where bd_member_id = ${BD} and channel = 'access' and revoked_at is null); select 1`);
    await sql(`select dela_doc_firm_save(${ME}, '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);

    // ---------- A document to review: an SOP drafted by Dela AI ----------
    let s = await open(browser, BD);
    await click(s.page, "Library");
    await waitFor(s.page, "Document library");
    await click(s.page, "New document");
    await waitFor(s.page, "Pick what to build");
    await dela(s.page).getByRole("button", { name: /^SOP/ }).first().click();
    await waitFor(s.page, "About this process");
    await dela(s.page).getByLabel("Process name").fill("Run a conflict check");
    await click(s.page, "Draft it with Dela AI");
    await waitFor(s.page, "Quality check", 20000);
    await s.ctx.close();
    const doc = (await sql("select p.id from playbooks p join organizations o on o.id = p.org_id join people pe on pe.id = o.owner_person_id where pe.bd_member_id = " + BD + " order by p.created_at desc limit 1"))[0].id;
    const runs = async () => (await sql("select count(*)::int n from doc_independent_reviews where playbook_id = '" + doc + "'"))[0].n;

    const keys = "('document_editor_v2', 'editor_workspace', 'independent_review', 'independent_review_score')";
    const was = await sql("select key, state from feature_switches where key in " + keys);
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    await sql("insert into person_review_auto (person_id, auto) select id, true from people where bd_member_id = " + BD + " on conflict (person_id) do update set auto = true; select 1");
    try {
      s = await open(browser, BD);
      const p = s.page;
      const openDoc = async () => {
        const u = new URL(p.url()); u.searchParams.set("tab", "library"); u.searchParams.set("pb", doc);
        await p.goto(u.toString());
        await dela(p).locator("#ew-bar").waitFor({ timeout: 20000 });
        if (await dela(p).locator("#dp-new-draft").count()) await dela(p).locator("#dp-new-draft").click();
        await p.waitForTimeout(1000);
      };
      const type = async (words) => { await dela(p).locator(".dp-page .dp-t.rich").first().click(); await p.keyboard.press("End"); await p.keyboard.type(words); };
      const card = () => inShadow(p, (r) => { const c = r.querySelector("#ew-score"); return { num: (c.querySelector("#rv-num") || {}).textContent || "", old: c.classList.contains("old"), dim: c.querySelector("#rv-num") ? Number(getComputedStyle(c.querySelector("#rv-num")).opacity) : null,
        say: (c.querySelector("#ew-score-say") || {}).textContent || "", busy: (c.querySelector("#ew-score-busy") || {}).textContent || "", run: (c.querySelector("#ew-score-run") || {}).textContent || "", link: (c.querySelector("#ew-score-open") || {}).textContent || "" }; });
      const tabN = () => inShadow(p, (r) => { const c = r.querySelector("#ew-tab-review .ew-count"); return c && c.style.display !== "none" ? Number(c.textContent) : 0; });

      // ---------- H: the empty chat, before anything else is on the page ----------
      await openDoc();
      // "Review after every save" is on: the document has no review yet, so one runs by itself
      ok(await until(async () => (await runs()) === 1, 30000), "with \"Review after every save\" on, the first review runs by itself when the document is opened");
      await dela(p).locator("#ew-score #rv-num").waitFor({ timeout: 30000 });
      await openDoc();
      // The page is scrolled a little, so the card has its full height beside the document
      await p.mouse.move(500, 600); await p.mouse.wheel(0, 500); await p.waitForTimeout(400);
      let st = await inShadow(p, (r, q) => {
        const pane = r.querySelector("#ew-ask").getBoundingClientRect(), ta = r.querySelector(q).getBoundingClientRect(), hint = r.querySelector("#ew-chat-hint");
        const stb = [].map.call(r.querySelectorAll("#ew-starters .ew-start"), (b) => b.textContent), sr = r.querySelector("#ew-starters").getBoundingClientRect();
        return { tabs: [].map.call(r.querySelectorAll("#ew-ask [role=tab]"), (b) => b.firstChild.textContent).join("|"), hint: hint ? hint.textContent : "", hintAbove: !!hint && hint.getBoundingClientRect().bottom <= ta.top, gap: hint ? Math.round(ta.top - hint.getBoundingClientRect().bottom) : -1,
          topHalf: ta.bottom < pane.top + pane.height / 2, starters: stb, under: sr.top >= ta.bottom && sr.bottom < pane.bottom, seen: r.querySelector("#ew-starters").getClientRects().length > 0 };
      }, TA);
      ok(st.tabs === "Chat|AI review|Checklist|Delegate", "the tabs of Ask Dela AI are \"Chat\", \"AI review\", \"Checklist\" and \"Delegate\": " + st.tabs);
      ok(st.hint === "Ask a question or ask for a change." && st.hintAbove && st.gap < 140 && st.topHalf, "an empty chat has its message box right under the opening line, in the top half of the card: " + JSON.stringify(st));
      ok(st.seen && st.under && st.starters.join("|") === "Make this more specific|Find what is missing|Add a section|Fix what the review found", "under the box are the starter buttons, with \"Fix what the review found\" because the review has open items: " + st.starters.join("|"));
      if (SHOTS) {
        await p.screenshot({ path: path.join(SHOTS, "chat-empty-light.png") });
        await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
        await p.screenshot({ path: path.join(SHOTS, "chat-empty-dark.png") });
        await p.emulateMedia({ colorScheme: "light" });
      }

      // ---------- G: the "AI review" tab ----------
      await dela(p).locator("#ew-tab-review").click();
      st = await inShadow(p, (r) => {
        const c = r.querySelector("#review-card"), vis = (el) => !!el && el.getClientRects().length > 0 && el.checkVisibility();
        return { heads: [].map.call(c.querySelectorAll(".rv-h"), (x) => x.textContent), settingsOpen: r.querySelector("#rv-settings").open, aboutOpen: r.querySelector("#rv-about").open, switchSeen: vis(r.querySelector("#rv-auto")), aboutSeen: vis(r.querySelector("#rv-about li")),
          title: c.innerText.includes("Can someone new follow this?"), intro: c.innerText.includes("See whether a qualified person"), badge: r.querySelector("#rv-badge").textContent, when: r.querySelector("#rv-when").textContent, sum: r.querySelector("#rv-summary").textContent,
          resNum: (r.querySelector("#rv-res-num") || {}).textContent || "", cardBand: (r.querySelector("#ew-score-band") || {}).textContent || "none", cardNum: r.querySelector("#ew-score #rv-num").textContent, nums: r.querySelectorAll("#rv-num").length,
          counts: [].map.call(r.querySelectorAll("#rv-counts .rv-ct"), (x) => x.textContent), groups: [].map.call(r.querySelectorAll(".rv-group"), (g) => g.querySelector(".rv-g").textContent + ": " + [].map.call(g.querySelectorAll(".rv-item .rv-t"), (x) => x.textContent).join(", ")),
          items: [].map.call(r.querySelectorAll("#rv-result .rv-group .rv-item"), (x) => ({ open: x.classList.contains("open"), exp: x.querySelector(".rv-top").getAttribute("aria-expanded"), more: vis(x.querySelector(".rv-more")), row: x.querySelector(".rv-top").innerText.replace(/\s+/g, " ").trim(), work: vis(x.querySelector(".rv-work")) ? x.querySelector(".rv-work").textContent : "" })),
          labs: [].map.call(r.querySelectorAll("#rv-result .rv-item.open .rv-lab"), (x) => x.textContent), openText: (r.querySelector("#rv-result .rv-item.open .rv-more") || { innerText: "" }).innerText, all: (r.querySelector("#rv-work-all") || {}).textContent || "",
          body: r.querySelector("#ew-askbody").innerText, waiting: !!r.querySelector("#ew-waiting-h"), sg: r.querySelectorAll("#ew-askbody [id^='sg-item-']").length, old: [].some.call(r.querySelectorAll("#ew-askbody button"), (b) => b.textContent === "Ask Dela AI to help fix this") };
      });
      ok(st.heads.join("|") === "Result|What to fix (2)|How Dela AI reviews this document|About this review", "the tab has four headed parts in this order: " + st.heads.join("|"));
      ok(!st.settingsOpen && !st.switchSeen && !st.aboutOpen && !st.aboutSeen, "\"How Dela AI reviews this document\" and \"About this review\" are closed until clicked");
      ok(!st.title && !st.intro, "the title \"Can someone new follow this?\" and its intro sentence are not repeated on the tab");
      ok(st.badge === st.cardBand && /^Version \d+ · .*\d/.test(st.when) && st.sum.includes("cannot tell who approves") && st.resNum === st.cardNum && st.nums === 1, "\"Result\" shows the same words as the score card, the score, the version with its date, and a short summary: " + JSON.stringify([st.badge, st.resNum, st.when, st.sum]));
      ok(st.counts.join("|") === "1 Blocking|1 Important|0 Check with a person|0 Improvement", "four small counters: " + st.counts.join("|"));
      ok(st.groups.join(" / ") === "Blocking (1): Approval owner not named / Important (1): Template not reachable", "the findings are grouped by kind, blocking first: " + st.groups.join(" / "));
      ok(st.items.length === 2 && st.items[0].open && st.items[0].exp === "true" && st.items[0].more && !st.items[1].open && st.items[1].exp === "false" && !st.items[1].more, "the first blocking finding is open when the tab opens, and the rest are closed");
      ok(st.items[0].row.includes("Approval owner not named") && st.items[0].row.includes("Steps, step 1") && st.items[1].row.includes("Template not reachable") && !st.items[1].row.includes("The whole document"), "a closed finding is one line with its title, and the open one also names its section: " + st.items.map((x) => x.row).join(" / "));
      ok(st.labs.join("|") === "What the document says|A new person would ask|What to add" && st.openText.includes("Search the party names") && st.openText.includes("Who approves this, and may I go on before approval?") && st.openText.includes("Name the approving role and the stop rule."), "an open finding has three labeled lines: " + st.labs.join("|"));
      ok(st.items.every((x) => x.work === "Work on this with Dela AI") && st.all === "Work through these with Dela AI" && !st.old, "every finding has the main button \"Work on this with Dela AI\", also on the closed row, and the top has \"Work through these with Dela AI\"");
      ok(!st.body.includes("No suggestions waiting") && !st.waiting && st.sg === 0 && !st.body.includes("Suggested edits"), "with no text change waiting there is no \"No suggestions waiting\" box");
      const c0 = await card();
      ok((await tabN()) === 2 && c0.link === "See what to fix (2)", "the number on the tab (2) equals the heading \"What to fix (2)\" and the score card's \"See what to fix (2)\"");
      // A finding opens on click
      await dela(p).locator("#rv-result .rv-item").nth(1).locator(".rv-top").click();
      st = await inShadow(p, (r) => { const x = r.querySelectorAll("#rv-result .rv-group .rv-item")[1]; return { open: x.classList.contains("open"), exp: x.querySelector(".rv-top").getAttribute("aria-expanded"), labs: [].map.call(x.querySelectorAll(".rv-lab"), (l) => l.textContent).join("|"), text: x.querySelector(".rv-more").innerText,
        btns: [].map.call(x.querySelectorAll("button"), (b) => b.textContent).filter((t) => ["Work on this with Dela AI", "Go to section", "Does not apply"].indexOf(t) >= 0).join("|") }; });
      ok(st.open && st.exp === "true" && st.labs === "What the document says|A new person would ask|What to add" && st.text.includes("Nothing in this part of the document covers this.") && st.text.includes("Where is the template?") && st.text.includes("Say where the template is kept."), "a click on a closed finding opens it with its three labeled lines");
      ok(st.btns === "Work on this with Dela AI|Go to section|Does not apply", "its buttons are \"Work on this with Dela AI\", \"Go to section\" and \"Does not apply\": " + st.btns);
      await dela(p).locator("#rv-settings summary").click();
      await dela(p).locator("#rv-about summary").click();
      st = await inShadow(p, (r) => ({ set: r.querySelector("#rv-settings").innerText.replace(/\s+/g, " "), sw: r.querySelector("#rv-auto").checked, run: r.querySelector("#rv-run").textContent, about: [].map.call(r.querySelectorAll("#rv-about li"), (x) => x.textContent) }));
      ok(st.sw && st.set.includes("Review after every save") && st.set.includes("On: Dela AI reviews the document each time you save it, so the score is always current.") && st.set.includes("Who will follow this document?") && st.set.includes("Reviews the saved version now.") && st.run === "Run review again", "\"How Dela AI reviews this document\" holds \"Who will follow this document?\", the \"Review after every save\" switch with what it does, and the run button: " + st.set);
      ok(st.about.length >= 5 && st.about.some((x) => x.startsWith("Never given: your firm profile")) && st.about.some((x) => x.includes("It changes nothing and it approves nothing.")), "\"About this review\" is a short bullet list of what the reviewer sees and does not see (" + st.about.length + " lines)");
      await dela(p).locator("#rv-settings summary").click(); await dela(p).locator("#rv-about summary").click();
      ok(await inShadow(p, (r) => !r.querySelector("#rv-settings").open && !r.querySelector("#rv-about").open), "a second click closes them again");
      if (SHOTS) {
        await inShadow(p, (r) => { r.querySelector("#ew-askbody").scrollTop = 0; });
        await p.screenshot({ path: path.join(SHOTS, "ai-review-light.png") });
        await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
        await p.screenshot({ path: path.join(SHOTS, "ai-review-dark.png") });
        await p.emulateMedia({ colorScheme: "light" });
      }

      // ---------- M: the score never disappears ----------
      const before = await card();
      ok(/^\d{1,3}\/100$/.test(before.num) && !before.old && !before.say && !before.run, "nothing changed: the number shows as it is, with no note and no button: " + JSON.stringify(before));
      await type(" Typed and not saved.");
      ok(await until(async () => (await card()).say !== "", 5000), "the card is painted again when the document changes");
      let c = await card();
      ok(c.num === before.num && c.old && c.dim < 1 && c.say === "You have unsaved changes. The score updates when you save." && !c.run, "while typing the same score stays, dimmed, with one line about unsaved changes and no \"Run review again\" button: " + JSON.stringify(c));
      st = await inShadow(p, (r) => ({ say: (r.querySelector("#rv-say") || {}).textContent || "", num: (r.querySelector("#rv-res-num") || {}).textContent || "", top: !!r.querySelector("#rv-run-top"), items: r.querySelectorAll("#rv-result .rv-item").length }));
      ok(st.say === "You have unsaved changes. The score updates when you save." && st.num === before.num && !st.top && st.items === 2 && (await tabN()) === 2, "the same under \"Result\" on the tab: the score and the things to fix stay: " + JSON.stringify(st));
      // Saved and being reviewed: the old number stays with "Updating..."
      let hold = true;
      const slow = async (route) => { for (let i = 0; i < 40 && hold; i++) await new Promise((r) => setTimeout(r, 250)); await route.continue(); };
      await p.route("**/documents/review", slow);
      const r1 = await runs();
      await dela(p).locator("#dp-save").click();
      ok(await until(async () => (await card()).busy === "Updating...", 15000), "after a save the review runs by itself");
      c = await card();
      ok(c.num === before.num && c.busy === "Updating..." && !c.run && !c.say, "while the review runs the old score stays with \"Updating...\" beside it: " + JSON.stringify(c));
      hold = false;
      ok(await until(async () => (await runs()) === r1 + 1 && (await card()).busy === "", 30000), "then the new review replaces it");
      await p.unroute("**/documents/review", slow);
      c = await card();
      ok(/^\d{1,3}\/100$/.test(c.num) && !c.old && !c.say && !c.run && c.link === "See what to fix (2)" && (await tabN()) === 2, "the new score shows with no note, and the tab's number follows the new review: " + JSON.stringify(c));
      // "Review after every save" off, and the saved document changed
      await sql("update person_review_auto set auto = false where person_id = " + ME + "; select 1");
      await openDoc();
      const ver = (await sql("select current_version v from playbooks where id = '" + doc + "'"))[0].v;
      await type(" Saved with the automatic review off.");
      ok(await until(async () => (await card()).say !== "", 5000), "with \"Review after every save\" off the card also says the changes are not saved");
      const r2 = await runs();
      await dela(p).locator("#dp-save").click();
      ok(await until(async () => (await card()).say.startsWith("From version"), 15000), "after the save the card says which version the score is from");
      c = await card();
      ok(c.num === before.num && c.old && c.say === "From version " + ver + ". The document changed since." && c.run === "Run review again" && (await runs()) === r2, "with \"Review after every save\" off and a saved change, the old score stays with \"From version " + ver + ". The document changed since.\" and the button \"Run review again\": " + JSON.stringify(c));
      await dela(p).locator("#ew-tab-review").click();
      st = await inShadow(p, (r) => ({ heads: [].map.call(r.querySelectorAll("#review-card .rv-h"), (x) => x.textContent).join("|"), say: (r.querySelector("#rv-say") || {}).textContent || "", top: (r.querySelector("#rv-run-top") || {}).textContent || "", num: (r.querySelector("#rv-res-num") || {}).textContent || "" }));
      ok(st.say === "From version " + ver + ". The document changed since." && st.top === "Run review again" && st.num === before.num && st.heads.startsWith("Result|What to fix (2)|") && (await tabN()) === 2 && c.link === "See what to fix (2)", "under \"Result\" the old score stays with the same line and \"Run review again\", and the three numbers still match: " + JSON.stringify(st));
      await dela(p).locator("#rv-run-top").click();
      ok(await until(async () => (await runs()) === r2 + 1 && !(await card()).old && (await card()).num !== "", 30000), "\"Run review again\" under \"Result\" runs one review and the score is current again");

      // ---------- I: from a finding straight to the chat ----------
      await dela(p).locator("#ew-tab-review").click();
      await dela(p).locator("#rv-result .rv-item").first().locator(".rv-top").waitFor({ timeout: 15000 });
      await inShadow(p, (r) => { r.querySelector(".ew-doc, .dp-page").scrollIntoView(); window.scrollTo(0, 0); });
      const closedRow = dela(p).locator("#rv-result .rv-group[data-kind=important] .rv-item").first();
      ok(!(await closedRow.evaluate((x) => x.classList.contains("open"))), "the important finding is closed");
      await dela(p).locator("#rv-result .rv-group[data-kind=blocking] .rv-item .rv-work").click();
      st = await inShadow(p, (r, q) => { const hd = [].filter.call(r.querySelectorAll(".dp-page .dp-h"), (x) => x.textContent === "Steps")[0]; return { tab: r.querySelector("#ew-tab-chat").getAttribute("aria-selected"), typed: r.querySelector(q).value, msgs: r.querySelectorAll("#ew-askbody .msg").length, steps: Math.round(hd.getBoundingClientRect().top), h: window.innerHeight }; }, TA);
      ok(st.tab === "true" && st.typed.includes("Approval owner not named") && st.typed.includes("Steps, step 1") && st.typed.includes("Who approves this") && st.msgs === 0, "\"Work on this with Dela AI\" opens \"Chat\" with the finding and its section ready in the box: " + st.typed.slice(0, 100));
      ok(st.steps > -500 && st.steps < st.h, "and the document goes to that section: " + st.steps);
      await dela(p).locator(TA).fill("");
      await dela(p).locator("#ew-tab-review").click();
      await closedRow.locator(".rv-work").click();
      st = await inShadow(p, (r, q) => ({ tab: r.querySelector("#ew-tab-chat").getAttribute("aria-selected"), typed: r.querySelector(q).value }), TA);
      ok(st.tab === "true" && st.typed.includes("Template not reachable") && st.typed.includes("The whole document"), "the button on a closed row does the same, with no need to open the finding first");
      await dela(p).locator(TA).fill("");
      await dela(p).locator("#ew-tab-review").click();
      await dela(p).locator("#rv-work-all").click();
      st = await inShadow(p, (r, q) => ({ tab: r.querySelector("#ew-tab-chat").getAttribute("aria-selected"), typed: r.querySelector(q).value }), TA);
      ok(st.tab === "true" && st.typed.includes("Approval owner not named"), "\"Work through these with Dela AI\" starts with the first blocking finding");
      await dela(p).locator(TA).fill("");

      // ---------- H: after one message the box is at the bottom ----------
      await dela(p).locator("#ew-starters .ew-start", { hasText: "Make this more specific" }).click();
      await dela(p).locator("#ew-askbody .msg.assistant").first().waitFor({ timeout: 30000 });
      st = await inShadow(p, (r, q) => {
        const pane = r.querySelector("#ew-ask").getBoundingClientRect(), ta = r.querySelector(q).getBoundingClientRect(), send = [].find.call(r.querySelectorAll("#ew-askbody .composer button"), (b) => b.textContent === "Send").getBoundingClientRect();
        return { msgs: [].map.call(r.querySelectorAll("#ew-askbody .msg"), (m) => m.className.replace("msg ", "") + ": " + m.textContent), starters: r.querySelector("#ew-starters").getClientRects().length > 0, hint: !!r.querySelector("#ew-chat-hint"), lowerHalf: ta.top > pane.top + pane.height / 2, fromBottom: Math.round(pane.bottom - send.bottom), value: r.querySelector(q).value };
      }, TA);
      ok(st.msgs.length === 2 && st.msgs[0] === "user: Make this more specific" && st.msgs[1].startsWith("assistant: ") && st.value === "", "a starter button puts its words in the box and sends them as a typed message is sent: " + st.msgs.join(" / "));
      ok(!st.starters && !st.hint && st.lowerHalf && st.fromBottom >= 0 && st.fromBottom < 60, "once there are messages the message box is at the bottom of the card and the starter buttons are gone: " + JSON.stringify({ lowerHalf: st.lowerHalf, fromBottom: st.fromBottom }));

      // ---------- G: a text change that waits for "Accept" or "Reject" ----------
      const D9 = (await sql("select p.current_version v from playbooks p where p.id = '" + doc + "'"))[0];
      const body9 = (await sql("select body from playbook_versions where playbook_id = '" + doc + "' and version = " + D9.v))[0].body;
      const made = (await sql("select dela_pb_suggest('" + JSON.stringify({ person_id: (await sql("select id from people where bd_member_id = " + BD))[0].id, id: doc, kind: "ai", note: "Tighten the timing", proposed: { ...body9, timing: "Within two business days of the request." } }).replace(/'/g, "''") + "'::jsonb) r"))[0].r;
      ok(made.ok, "one text change from the chat waits on the document: " + JSON.stringify(made));
      await openDoc();
      await dela(p).locator("#ew-tab-review").click();
      st = await inShadow(p, (r) => { const b = r.querySelector("#ew-askbody"), hd = r.querySelector("#ew-waiting-h"), it = b.querySelector("[id^='sg-item-']");
        return { first: b.firstElementChild === hd, h: hd ? hd.textContent : "", above: !!it && it.getBoundingClientRect().top < r.querySelector("#review-card").getBoundingClientRect().top, btns: it ? [].map.call(it.querySelectorAll("button[data-sg]"), (x) => x.textContent).join("|") : "", text: b.innerText,
          fix: r.querySelector("#rv-fix-h").textContent }; });
      ok(st.first && st.h === "Changes waiting for your OK (1)" && st.above && st.btns === "Accept|Reject" && st.text.includes("Tighten the timing") && !st.text.includes("No suggestions waiting"), "the waiting change sits at the top under \"Changes waiting for your OK (1)\" with \"Accept\" and \"Reject\": " + JSON.stringify({ h: st.h, btns: st.btns }));
      ok(st.fix === "What to fix (2)" && (await tabN()) === 2, "the waiting change is not counted as a thing to fix: the tab still says 2, as the heading does");
      await s.ctx.close();
    } finally {
      for (const w of was) await sql("update feature_switches set state = '" + w.state + "' where key = '" + w.key + "'; select 1");
    }

    console.log("\n" + passed + " browser checks passed");
  } finally {
    await browser.close();
    for (const w of was0) await sql("update feature_switches set state = '" + w.state + "' where key = '" + w.key + "'; select 1");
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
