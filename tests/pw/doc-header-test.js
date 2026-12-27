// Browser test of step 119h, F7 (Stacey's mockup of 2026-12-13): the header of the document page in three rows, with
// every button and feature the older header had.
// Row 1: "← Library"; "Editor help", "Comments", "More options" (every line the "More" menu had, and "Post a Flex Gig").
// Row 2: the title with the pencil "Rename"; under it the type in words, the area as a quiet chip, the status, the
// save state ("All changes saved", "Saving...", "Not saved") and "Document details", which opens in place with the
// type, the ID, the version and when it was last saved; at the right "Outline", "Ask Dela AI", "Full screen", "Save".
// Row 3, the banner: the four numbered stages, then one sentence and its buttons. A blocker comes first, in amber:
// "1 issue before approval" with "Go to Step N", or "See them". The draft notice is its small print.
// A draft, a document in review, an approved document and a reader; a tablet-size screen; a phone keeps its header.
// F10: someone who works alone sees three stages ("1 Build", "2 Approve", "3 Delegate") and no "Send for review"
// anywhere; a Library with a second Administrator or Editor sees four, with "2 Team review". The boxes have two short lines.
// Real widgets, api and database (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/doc-header-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
const { chromium, devices } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
const ATT = 5629, MATE = 5630;
const PHONE = devices["iPhone 13"];
const WIDE = { viewport: { width: 1500, height: 950 } };
const TABLET = { viewport: { width: 820, height: 1000 } };

async function open(browser, opts, query) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=${query || ""}`);
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
async function docReady(page) {
  await dela(page).locator("#ew-head").waitFor({ timeout: 20000 });
  await dela(page).locator("#ew-bar").waitFor({ timeout: 20000 });
  await page.waitForTimeout(900);
}
async function until(fn, ms) { const end = Date.now() + (ms || 10000); while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; }
// The header and the banner as the page shows them
const look = (page) => inShadow(page, (r) => {
  const vis = (el) => !!(el && el.getClientRects().length), one = (q) => r.querySelector(q), t = (q) => (vis(one(q)) ? one(q).innerText.replace(/\s+/g, " ").trim() : null);
  const box = (q) => { const el = one(q); if (!vis(el)) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right) }; };
  const names = (q) => [].filter.call(r.querySelectorAll(q), vis).map((b) => b.innerText.replace(/\s+/g, " ").trim() + (b.disabled ? " (off)" : ""));
  const icon = (q) => !!(one(q) && one(q).querySelector("svg"));
  return { row1: names("#ew-row1 > button, #ew-row1 .ew-r1 > a, #ew-row1 .ew-r1 > button, #ew-row1 #ew-more"), icons: [icon("#ew-help"), icon("#ew-comments"), icon("#ew-more"), icon("#ew-t-outline"), icon("#ew-t-ask"), icon("#ew-t-full"), icon("#ew-rename")],
    help: one("#ew-help") ? { href: one("#ew-help").getAttribute("href"), target: one("#ew-help").getAttribute("target") } : null,
    title: t("#ew-title"), titleSize: one("#ew-title") ? parseFloat(getComputedStyle(one("#ew-title")).fontSize) : 0, pencil: vis(one("#ew-rename")), pencilName: one("#ew-rename") ? one("#ew-rename").getAttribute("aria-label") : null,
    sub: [].filter.call(r.querySelectorAll("#ew-sub > .ew-si"), vis).map((x) => { const c = x.cloneNode(true); [].forEach.call(c.querySelectorAll("select"), (k) => k.remove()); return c.textContent.replace(/\s+/g, " ").trim(); }), type: t("#ew-type"), state: t("#dp-state"), saved: t("#ew-saved"), savedColor: one("#ew-saved") ? getComputedStyle(one("#ew-saved")).color : "",
    savedTick: one("#ew-saved") ? getComputedStyle(one("#ew-saved"), "::before").content : "", viewOnly: t("#ew-viewonly"),
    area: t("#ew-area-lab"), areaRo: t("#ew-area-ro"), areaSel: one("#ew-area-sel") ? one("#ew-area-sel").value : null, areaSelTag: one("#ew-area-sel") ? one("#ew-area-sel").tagName : null, areaChip: box(".ew-area-chip"), areaSelBox: one("#ew-area-sel") ? (() => { const b = one("#ew-area-sel").getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; })() : null,
    detB: t("#ew-details-b"), detOpen: one("#ew-details-b") ? one("#ew-details-b").getAttribute("aria-expanded") : null, det: vis(one("#ew-details")), detText: t("#ew-details"), id: one("#dp-id") ? one("#dp-id").textContent : null, idSeen: vis(one("#dp-id")), status: one("#dp-status") ? one("#dp-status").textContent : null, statusIn: !!r.querySelector("#ew-details #dp-status"),
    acts: names("#ew-row2 .ew-head-acts button"), pressed: ["#ew-t-outline", "#ew-t-ask", "#ew-t-full"].map((q) => (one(q) ? one(q).getAttribute("aria-pressed") : null)),
    stages: [].map.call(r.querySelectorAll("#ew-bar #ew-stages li"), (l) => l.querySelector(".ew-stage-n").textContent + " " + l.querySelector("button").lastChild.textContent + (l.className ? "*" + l.className : "")),
    warn: !!(one("#ew-guide") && one("#ew-guide").classList.contains("warn")), say: t("#ew-guide-say"), stop: t("#ew-guide-stop"), what: t("#ew-guide-what"), guideBtns: names("#ew-guide .ew-guide-acts button"), gig: t("#ew-bar #dp-open-delegate"), gigInHead: !!r.querySelector("#ew-head #dp-open-delegate"),
    alone: t("#ew-guide-alone"), note: t("#ew-draft-note"), oldNote: [].filter.call(r.querySelectorAll(".notice"), (n) => vis(n) && n.textContent.indexOf("Draft, not approved.") === 0).length, barBg: one("#ew-bar") ? getComputedStyle(one("#ew-bar")).backgroundColor : "",
    menu: [].map.call(r.querySelectorAll("#ew-more-menu .ew-menu-i"), (b) => b.textContent.replace(/\(\d+\)/, "(n)") + (b.disabled ? " (off)" : "")), menuSeen: vis(one("#ew-more-menu")), exportH: (one("#ew-export-h") || {}).textContent || null,
    rows: { r1: box("#ew-row1"), r2: box("#ew-row2"), r3: box("#ew-bar"), stages: box("#ew-stages"), guide: box("#ew-guide"), title: box("#ew-title"), sub: box("#ew-sub"), acts: box("#ew-row2 .ew-head-acts"), back: box("#ew-row1 > button"), more: box("#ew-more") },
    view: (one("#ew-more-menu .ew-menu-i.on") || {}).textContent || "", focus: (r.activeElement || {}).id || (r.activeElement || {}).className || "" };
});
const STEP = (t, raci) => ({ text: t, role: "Paralegal", raci: raci || { Paralegal: "R", Attorney: "A" } });
const BODY = (title, bad) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close every matter the same way so nothing is left open.", scope: "Every matter that ends.", trigger: "The final invoice is paid.", before_you_start: ["Access to Clio"],
  steps: [STEP("Check the trust balance."), STEP("Send the closing letter."), STEP("Archive the file.", bad ? { Paralegal: "R,A", Attorney: "A" } : null), STEP("Mark the matter closed in Clio.")],
  timing: "Within two business days.", quality_check: ["The letter is in the file"], done_when: "The matter is closed in Clio.", related_links: [{ name: "Closing letter template", url: "https://example.com/template" }] });

(async () => {
  const browser = await chromium.launch();
  const keys = "('playbook_library', 'ai_generation', 'document_standard', 'library_workspace', 'library_areas', 'new_layout', 'dela_workspace_v2', 'document_editor_v2', 'document_editor_tools', 'editor_workspace', 'handoff_kit', 'flex_gigs', 'help_center', 'approved_view')";
  const was = await sql("select key, state from feature_switches where key in " + keys);
  let s, p, st;
  try {
    await sql("update feature_switches set state = 'everyone' where key in " + keys + "; select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Hetty Header', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_business', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const ids = (await sql(`select (select id from people where bd_member_id = ${ATT}) att, dela_side_org((select id from people where bd_member_id = ${ATT}), 'attorney') org`))[0];
    await sql(`select dela_doc_firm_save('${ids.att}', '{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","roles":[{"name":"Attorney","kind":"attorney"},{"name":"Paralegal","kind":"staff"}],"systems":{"practice_management":["Clio"]}}'::jsonb)`);
    const RUN = Date.now();
    const make = async (key, title, status, bad) => {
      // A new document on every run, so the test can run twice on one database
      key = key + "-" + RUN;
      const pb = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, area_key) values ('${ids.org}', '${title}', '${status}', 1, 80, '${key}', '${ids.att}', 'sop', 'INT', 'matter_management') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${pb}', 1, '${JSON.stringify(BODY(title, bad)).replace(/'/g, "''")}', '${ids.att}'); select 1`);
      return pb;
    };
    const A = await make("header-doc-a", "Closing a matter", "draft"), B = await make("header-doc-b", "Closing a blocked matter", "draft", true), C = await make("header-doc-c", "Closing a matter in review", "in_review"), E = await make("header-doc-e", "Closing a matter for good", "draft");
    const docUrl = (id) => "&tab=library&pb=" + id;
    const reopen = async (id, opts) => { if (s) await s.ctx.close(); s = await open(browser, opts || WIDE, docUrl(id)); p = s.page; await docReady(p); };
    const shot = async (name) => {
      const clip = async () => { const b = await inShadow(p, (r) => { const a = r.querySelector("#ew-head").getBoundingClientRect(), c = r.querySelector("#ew-bar").getBoundingClientRect(); return { x: 0, y: Math.max(0, Math.round(a.top) - 12), b: Math.round(c.bottom) + 16 }; }); const vw = p.viewportSize(); return { x: 0, y: b.y, width: vw.width, height: Math.min(vw.height - b.y, b.b - b.y) }; };
      await p.screenshot({ path: path.join(SHOTS, "header-" + name + "-light.png"), clip: await clip() });
      await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(SHOTS, "header-" + name + "-dark.png"), clip: await clip() });
      await p.emulateMedia({ colorScheme: "light" }); await p.waitForTimeout(200);
    };
    const MENU = "Post a Flex Gig|Comments (n)|Activity|Versions|Files (n)|Details|Word|PDF|Markdown|Web page|Step checklist";

    // ---------- A draft on a wide screen: the three rows ----------
    await reopen(A);
    st = await look(p);
    ok(st.row1.join("|") === "← Library|Editor help|Comments|More options" && st.icons.every(Boolean), "row 1 has \"← Library\" at the left and \"Editor help\", \"Comments\", \"More options\" at the right, each with a small icon: " + st.row1.join(" | "));
    ok(st.rows.back.l - st.rows.r1.l < 40 && st.rows.r1.r - st.rows.more.r < 40 && st.rows.r1.b <= st.rows.r2.t + 1 && st.rows.r1.b - st.rows.r1.t <= 52, "row 1 is slim and sits above the title: " + JSON.stringify(st.rows.r1));
    ok(st.title === "Closing a matter" && st.titleSize >= 24 && st.pencil && st.pencilName === "Rename", "row 2 has the title, large (" + st.titleSize + "px), with the pencil \"Rename\"");
    ok(st.sub.join(" / ") === "Standard operating procedure / Matter management / Draft / All changes saved / Document details" && st.rows.sub.t >= st.rows.title.b - 2,
      "under the title one line reads: the type in words, the area, the status, the save state, \"Document details\": " + st.sub.join(" / "));
    ok(st.savedTick.includes("✓") && /rgb\(33, 97, 61\)/.test(st.savedColor), "\"All changes saved\" is green with a tick: " + st.savedColor + " " + st.savedTick);
    ok(st.acts.join("|") === "Outline|Ask Dela AI|Full screen|Save" && st.rows.acts.l > st.rows.title.r && st.rows.acts.t < st.rows.sub.b, "at the right of row 2: \"Outline\", \"Ask Dela AI\", \"Full screen\", then \"Save\": " + st.acts.join(" | "));
    ok(st.stages.join("|") === "1 Build*now|2 Approve|3 Delegate" && st.rows.stages.t >= st.rows.r3.t && st.rows.guide.t >= st.rows.stages.b - 1 && st.rows.r3.t >= st.rows.r2.b, "row 3, the banner, has the numbered stages at its top (three for someone who works alone) and the sentence under them: " + st.stages.join(" | "));
    ok(!st.warn && st.say === "You are writing this document. When it is ready, approve it." && st.guideBtns.join("|") === "Approve" && st.alone === null,
      "with nothing blocking, the banner of someone who works alone has the sentence and \"Approve\", with no \"Send for review\" and no \"Working alone?\" line: " + st.say);
    ok(await inShadow(p, (r) => ![].some.call(r.querySelectorAll("button, a"), (b) => /Send for review/.test(b.textContent)) && !r.querySelector("#ew-go-send")), "nothing on the page offers \"Send for review\"");
    await dela(p).locator("#ew-tab-checklist").click();
    ok(await inShadow(p, (r) => !r.querySelector("#qc-send") && !!r.querySelector("#qc-approve") && !/Send for review/.test(r.querySelector("#ew-askbody").textContent)), "the \"Checklist\" tab's \"Next step\" has \"Approve this document\" and no \"Send for review\"");
    await dela(p).locator("#ew-tab-chat").click();
    // The boxes about a stage: two short lines, said to "you"
    await dela(p).locator("#ew-stage-b-1").click();
    const box1 = await inShadow(p, (r) => { const b = r.querySelector("#ew-stage-box"), a = b.querySelector("#ew-stage-help"); return { h: b.querySelector("h3").textContent, lines: [].map.call(b.querySelectorAll("p > b"), (x) => x.textContent.trim()), text: b.innerText.replace(/\s+/g, " "), link: a ? getComputedStyle(a).color : "", tips: [].filter.call(r.querySelectorAll(".ew-stage-b"), (x) => x.hasAttribute("title")).length }; });
    ok(box1.h === "Step 2: Approve" && box1.lines.join("|") === "What it means:|What to do next:" && box1.text.includes("What it means: You confirm this is how the work is done. Version 1 becomes the one in use.") && box1.text.includes("What to do next: Click \"Approve\". If something still has to be fixed first, the banner says what."),
      "the box about \"2 Approve\" has two lines, \"What it means\" and \"What to do next\": " + box1.text);
    ok(!/the author|Library administrator|Send for review/.test(box1.text), "for someone who works alone it names no author, no administrator and no \"Send for review\"");
    ok(box1.link !== "rgb(0, 0, 238)" && box1.tips === 0, "the link in the box has the app's link colour (" + box1.link + "), and the stages have no browser tooltip to cover the sentence");
    for (const i of [0, 2]) { await dela(p).locator("#ew-stage-b-" + i).click(); const tx = await inShadow(p, (r) => r.querySelector("#ew-stage-box").innerText); ok(!/the author|Library administrator|Send for review|Who can do it|What happens next/.test(tx) && /What it means:/.test(tx) && /What to do next:/.test(tx), "the box about stage " + (i + 1) + " is as short, and says \"you\""); }
    await p.keyboard.press("Escape");
    ok(st.gig === "Post a Flex Gig" && !st.gigInHead, "\"Post a Flex Gig\" is a button of the banner");
    ok(st.note === "Draft, not approved. Do not use this as an approved procedure." && st.oldNote === 0, "the draft notice is the banner's small print, and no longer a box of its own: " + st.note);
    ok(!st.det && st.detOpen === "false" && !st.idSeen && st.id === "SOP · Version 1", "\"Document details\" is closed at first; the type, ID and version wait inside it: " + st.id);
    ok(await fits(p), "the page fits a wide screen");
    await shot("draft-wide");

    // ---------- "More options": every line, and "Post a Flex Gig" ----------
    await dela(p).locator("#ew-more").click();
    st = await look(p);
    ok(st.menuSeen && st.menu.join("|") === MENU && st.exportH === "Export", "\"More options\" opens the menu with every line it had, and \"Post a Flex Gig\" first: " + st.menu.join(" | "));
    await p.keyboard.press("Escape");
    ok(!(await look(p)).menuSeen && (await look(p)).focus === "ew-more", "Escape closes the menu and the keyboard is back on \"More options\"");
    // Each page of the menu still opens, and the menu then starts with "Document"
    for (const [line, mark] of [["Activity", "Activity"], ["Versions", "Versions"], ["Files", "Files"], ["Comments", "Comments"]]) {
      await dela(p).locator("#ew-more").click();
      await dela(p).locator("#ew-more-menu .ew-menu-i", { hasText: line }).click();
      ok(await until(async () => (await look(p)).view.startsWith(mark), 8000), "\"" + line + "\" in \"More options\" opens its page");
    }
    st = await look(p);
    ok(st.menu[0] === "Post a Flex Gig" && st.menu[1] === "Document" && st.title === "Closing a matter" && st.stages.length === 3, "on another page the header and the banner stay, and the menu offers \"Document\"");
    await dela(p).locator("#ew-more").click();
    await dela(p).locator("#ew-more-menu .ew-menu-i", { hasText: "Document" }).click();
    ok(await until(async () => inShadow(p, (r) => !!r.querySelector(".dp-page .dp-title")), 8000), "\"Document\" brings the document back");
    await dela(p).locator("#ew-more").click();
    await dela(p).locator("#ew-more-menu .ew-menu-i", { hasText: "Details" }).click();
    ok(await until(async () => inShadow(p, (r) => !!r.querySelector("#dp-panel")), 8000), "\"Details\" in \"More options\" opens the details panel");
    await dela(p).locator("#ew-more").click();
    await dela(p).locator("#ew-more-menu .ew-menu-i", { hasText: "Details" }).click();
    await p.waitForTimeout(300);
    // "Post a Flex Gig" from the menu and from the banner open the "Delegate" tab
    await dela(p).locator("#ew-more").click();
    await dela(p).locator("#ew-more-delegate").click();
    const dgTab = (r) => { const t = r.querySelector("#ew-tab-delegate"); return !!t && t.getAttribute("aria-selected") === "true" && !!r.querySelector("#ew-askbody #ew-delegate"); };
    ok(await until(async () => inShadow(p, dgTab), 8000), "\"Post a Flex Gig\" in \"More options\" opens the \"Delegate\" tab of Ask Dela AI");
    await dela(p).locator("#ew-tab-chat").click();
    await dela(p).locator("#ew-bar #dp-open-delegate").click();
    ok(await until(async () => inShadow(p, dgTab), 8000), "\"Post a Flex Gig\" in the banner opens the same tab");

    // ---------- "Comments" and "Editor help" in row 1 ----------
    await dela(p).locator("#ew-comments").click();
    ok(await until(async () => (await look(p)).view.startsWith("Comments"), 8000) && await inShadow(p, (r) => r.querySelector("#ew-comments").getAttribute("aria-pressed") === "true"), "\"Comments\" in row 1 opens the comments, the page \"Comments\" of the menu opens");
    await dela(p).locator("#ew-more").click();
    await dela(p).locator("#ew-more-menu .ew-menu-i", { hasText: "Document" }).click();
    await until(async () => inShadow(p, (r) => !!r.querySelector(".dp-page .dp-title")), 8000);
    st = await look(p);
    ok(st.help && /\?tab=help&article=editor-workspace$/.test(st.help.href) && st.help.target === "_blank", "\"Editor help\" links to the Help Center article about this page, in a new tab: " + st.help.href);
    ok((await sql("select count(*)::int n from help_articles where slug = 'editor-workspace' and switch_key = 'editor_workspace'"))[0].n === 1, "that article is the one about the editor workspace, shown while its switch is on");
    await sql("update feature_switches set state = 'off' where key = 'help_center'; select 1");
    await reopen(A);
    ok((await look(p)).row1.join("|") === "← Library|Comments|More options", "with the Help Center off, row 1 has no \"Editor help\"");
    await sql("update feature_switches set state = 'everyone' where key = 'help_center'; select 1");

    // ---------- "Document details" opens in place ----------
    await dela(p).locator("#ew-details-b").click();
    st = await look(p);
    ok(st.det && st.detOpen === "true" && st.idSeen && st.statusIn && st.detText.includes("Type, ID and version SOP · Version 1") && st.detText.includes("Last saved") && st.detText.includes("Open \"Details\""), "\"Document details\" opens a box in place with the type, the ID, the version and when it was last saved: " + st.detText);
    ok(await inShadow(p, (r) => { const d = r.querySelector("#ew-details").getBoundingClientRect(), h = r.querySelector("#ew-head").getBoundingClientRect(), b = r.querySelector("#ew-bar").getBoundingClientRect(); return d.top >= h.top && d.bottom <= h.bottom + 1 && b.top >= d.bottom; }), "the box is inside the header, above the banner");
    await shot("details-wide");
    await dela(p).locator("#ew-details-more").click();
    ok(await until(async () => inShadow(p, (r) => !!r.querySelector("#dp-panel")), 8000) && (await look(p)).det, "\"Open \"Details\"\" in the box opens the details panel, and the box stays open");
    await dela(p).locator("#ew-details-more").click();
    await p.waitForTimeout(300);
    await dela(p).locator("#ew-details-b").focus();
    await dela(p).locator("#ew-details-b").click();
    ok(!(await look(p)).det, "a second click closes the box");

    // ---------- The area: a quiet chip under the title that opens the list of areas ----------
    st = await look(p);
    ok(st.area === "Matter management" && st.areaSel === "matter_management" && st.areaSelTag === "SELECT" && st.areaChip && st.areaChip.r - st.areaChip.l < 220 && Math.abs(st.areaSelBox.w - (st.areaChip.r - st.areaChip.l)) <= 2,
      "the area is a chip in the line under the title, as wide as its words, and the list of areas lies over it: " + JSON.stringify([st.area, st.areaChip, st.areaSelBox]));
    ok(await inShadow(p, (r) => !r.querySelector("#ew-details #ew-area-sel") && r.querySelectorAll("#ew-area-sel").length === 1 && !!r.querySelector(".ew-area-chip svg") && getComputedStyle(r.querySelector("#ew-area-sel")).opacity === "0"), "there is one area picker, with a small arrow, and no wide dropdown box in the header");
    const other = await inShadow(p, (r) => { const o = [].find.call(r.querySelector("#ew-area-sel").options, (x) => x.value && x.value !== "matter_management"); return { key: o.value, label: o.textContent }; });
    await dela(p).locator("#ew-area-sel").selectOption(other.key);
    ok(await until(async () => (await sql("select area_key k from playbooks where id = '" + A + "'"))[0].k === other.key, 8000), "choosing another area in the chip's list saves it: " + other.key);
    ok(await until(async () => (await look(p)).area === other.label, 8000), "the chip then reads the new area: " + other.label);
    await sql("update playbooks set area_key = null where id = '" + A + "'; select 1");
    await reopen(A);
    st = await look(p);
    ok(st.area === "Choose an area" && st.areaSel === "" && st.sub[1] === "Choose an area", "a document with no area shows \"Choose an area\" in the same chip");
    await dela(p).locator("#ew-area-sel").selectOption("matter_management");
    ok(await until(async () => (await sql("select area_key k from playbooks where id = '" + A + "'"))[0].k === "matter_management", 8000) && await until(async () => (await look(p)).area === "Matter management", 8000), "and an area is chosen there");

    // ---------- The pencil puts the cursor in the title; the save state changes as the document is kept ----------
    await dela(p).locator("#ew-rename").click();
    ok(await inShadow(p, (r) => { const a = r.activeElement; return !!a && a.classList.contains("dp-title") && a.isContentEditable; }), "the pencil puts the cursor in the document's title");
    const slow = async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue(); };
    await p.route("**/playbooks/working", slow);
    await p.keyboard.type(" today");
    ok(await until(async () => (await look(p)).title === "Closing a matter today", 3000), "what is typed in the title shows in the header at once");
    ok(await until(async () => (await look(p)).saved === "Saving...", 8000), "while the change is being kept the save state reads \"Saving...\"");
    ok(await until(async () => (await look(p)).saved === "All changes saved", 15000), "and \"All changes saved\" once it is kept");
    await p.unroute("**/playbooks/working", slow);
    st = await look(p);
    ok(/^Saved .+/.test(st.status) && st.statusIn, "when it was last saved is inside \"Document details\": " + st.status);
    const fail = (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, reason: "server_error" }) });
    await p.route("**/playbooks/working", fail);
    await p.keyboard.type("!");
    ok(await until(async () => (await look(p)).saved === "Not saved", 15000), "a change that could not be kept reads \"Not saved\"");
    st = await look(p);
    ok(/rgb\(138, 90, 0\)/.test(st.savedColor), "\"Not saved\" is amber: " + st.savedColor);
    await p.unroute("**/playbooks/working", fail);
    await p.keyboard.press("Backspace");
    ok(await until(async () => (await look(p)).saved === "All changes saved", 15000), "the next change that is kept brings \"All changes saved\" back");
    await dela(p).locator("#dp-save").click();
    ok(await until(async () => (await sql("select title t from playbooks where id = '" + A + "'"))[0].t === "Closing a matter today", 10000), "\"Save\" keeps the new title as a version");
    await docReady(p);
    st = await look(p);
    ok(st.title === "Closing a matter today" && /^SOP · (.+ · )?Version 2$/.test(st.id) && st.saved === "All changes saved", "the header then shows the new title and version 2: " + st.id);

    // ---------- "Outline", "Ask Dela AI" and "Full screen" work from row 2 ----------
    const parts = () => inShadow(p, (r) => ({ outline: !!r.querySelector("#ew-outline"), ask: !!r.querySelector("#ew-ask"), full: r.querySelector(".dela").classList.contains("ew-fs") || !!r.querySelector(".ew-fs"), label: r.querySelector("#ew-t-full").textContent }));
    let pt = await parts();
    ok(pt.outline && pt.ask && (await look(p)).pressed.join("|") === "true|true|false", "on a wide screen the outline and Ask Dela AI are on, and their buttons are pressed");
    await dela(p).locator("#ew-t-outline").click(); await p.waitForTimeout(300);
    await dela(p).locator("#ew-t-ask").click(); await p.waitForTimeout(300);
    pt = await parts();
    ok(!pt.outline && !pt.ask && (await look(p)).pressed.join("|") === "false|false|false", "\"Outline\" and \"Ask Dela AI\" each hide their part");
    await dela(p).locator("#ew-t-outline").click(); await p.waitForTimeout(300);
    await dela(p).locator("#ew-t-ask").click(); await p.waitForTimeout(300);
    await dela(p).locator("#ew-t-full").click(); await p.waitForTimeout(400);
    pt = await parts();
    ok(pt.outline && pt.ask && pt.full && pt.label === "Exit full screen", "and show it again; \"Full screen\" becomes \"Exit full screen\"");
    await dela(p).locator("#ew-t-full").click(); await p.waitForTimeout(400);
    ok((await parts()).label === "Full screen", "\"Exit full screen\" puts the page back");

    // ---------- A blocker: the amber banner, "1 issue before approval", "Go to Step 3" ----------
    await reopen(B);
    st = await look(p);
    ok(st.warn && st.stop === "1 issue before approval" && st.what && /step 3/i.test(st.what) && st.guideBtns.join("|") === "Go to Step 3 →|Approve (off)" && !st.alone,
      "with one blocker the banner reads \"1 issue before approval\", what it is, and \"Go to Step 3\"; \"Approve\" is off: " + st.what + " [" + st.guideBtns.join("|") + "]");
    ok(/rgb\(255, 246, 230\)/.test(st.barBg) && await inShadow(p, (r) => !!r.querySelector("#ew-guide .ew-guide-ic svg")), "the banner is amber, with a warning sign: " + st.barBg);
    ok(st.stages.length === 3 && st.gig === "Post a Flex Gig" && st.note.startsWith("Draft, not approved."), "the stages, \"Post a Flex Gig\" and the small print are still in the banner");
    ok(st.menu.slice(-5).every((x) => / \(off\)$/.test(x)), "the exports in \"More options\" are off while something blocks, as before");
    await shot("blocker-wide");
    await p.evaluate(() => window.scrollTo(0, 0));
    await dela(p).locator("#ew-go-step").click();
    await p.waitForTimeout(500);
    ok(await inShadow(p, (r) => { const a = r.activeElement, b = a && a.getBoundingClientRect(); return !!a && a.classList.contains("dp-step") && a.getAttribute("data-i") === "2" && b.top >= 0 && b.top < window.innerHeight; }), "\"Go to Step 3\" goes to step 3 of the document, as \"Go to it\" in the checklist does");
    await dela(p).locator("#ew-go-approve").click({ force: true }).catch(() => {});
    await p.waitForTimeout(400);
    ok((await sql("select status s from playbooks where id = '" + B + "'"))[0].s === "draft", "a click on \"Approve\" while it is off approves nothing");
    // Several blockers, or one that names no step: "See them" opens the "Checklist" tab
    const two = async (route) => { const r = await route.fetch(); const j = await r.json(); if (j && j.check && j.check.items) { j.check.items.push({ id: "test_extra", label: "Name the owner", detail: "Name the owner of this document.", status: "blocking" }); j.check.blocking = (j.check.blocking || 0) + 1; } await route.fulfill({ response: r, json: j }); };
    await p.route("**/playbooks/get?*", two);
    await p.reload(); await docReady(p);
    st = await look(p);
    ok(st.warn && st.stop === "2 issues before approval" && st.guideBtns.join("|") === "Go to Step 3 →|See them|Approve (off)", "with two blockers it reads \"2 issues before approval\", with \"Go to Step 3\" for the first and \"See them\": " + st.guideBtns.join("|"));
    await dela(p).locator("#ew-t-ask").click(); await p.waitForTimeout(300);
    await dela(p).locator("#ew-go-see").click(); await p.waitForTimeout(400);
    ok(await inShadow(p, (r) => { const t = r.querySelector("#ew-tab-checklist"), hd = r.querySelector("#ew-askbody #qc-fix-h"); return !!t && t.getAttribute("aria-selected") === "true" && !!hd && hd.getClientRects().length > 0; }), "\"See them\" opens Ask Dela AI on the \"Checklist\" tab, at \"Fix before approval\"");
    await p.unroute("**/playbooks/get?*", two);
    const noStep = async (route) => { const r = await route.fetch(); const j = await r.json(); if (j && j.check && j.check.items) j.check.items.forEach((it) => { if (it.status === "blocking") delete it.steps; }); await route.fulfill({ response: r, json: j }); };
    await p.route("**/playbooks/get?*", noStep);
    await p.reload(); await docReady(p);
    st = await look(p);
    ok(st.warn && st.stop === "1 issue before approval" && st.guideBtns.join("|") === "See them|Approve (off)", "a blocker that names no step gets \"See them\": " + st.guideBtns.join("|"));
    await p.unroute("**/playbooks/get?*", noStep);

    // ---------- A reader: plain words, no pencil, no "Save", no buttons in the banner ----------
    const reader = async (route) => { const r = await route.fetch(); const j = await r.json(); if (j && j.approver) j.approver.can_approve = false; if (j && j.role) j.role = "viewer"; await route.fulfill({ response: r, json: j }); };
    await reopen(A);
    await p.route("**/playbooks/get?*", reader);
    await p.reload(); await docReady(p);
    st = await look(p);
    ok(st.sub.join(" / ") === "Standard operating procedure / Matter management / Draft / View only / Document details" && st.areaRo === "Matter management" && st.areaSel === null && !st.area,
      "a reader sees the type, the area as plain words, the status, \"View only\" and \"Document details\": " + st.sub.join(" / "));
    ok(await inShadow(p, (r) => { const a = r.querySelector("#ew-area-ro"); return a.tagName === "SPAN" && !a.classList.contains("badge") && !r.querySelector(".ew-area-chip"); }), "for a reader the area is not a chip and not a pill");
    ok(!st.pencil && st.saved === null && st.acts.join("|") === "Outline|Ask Dela AI|Full screen" && st.row1.join("|") === "← Library|Editor help|Comments|More options", "a reader has no pencil, no save state and no \"Save\"; the other buttons stay: " + st.acts.join(" | "));
    ok(st.say === "This document is being written. It is not approved yet." && st.guideBtns.length === 0 && st.stages.length === 3 && st.note.startsWith("Draft, not approved."), "the banner tells a reader where the document stands, with no buttons");
    await dela(p).locator("#ew-details-b").click();
    ok(/SOP · (.+ · )?Version 2/.test((await look(p)).detText), "a reader can open \"Document details\"");
    await dela(p).locator("#ew-stage-b-0").click();
    ok(await inShadow(p, (r) => (r.querySelector("#ew-stage-box h3") || {}).textContent === "Step 1: Build"), "and the box about a stage");
    await shot("reader-wide");
    await p.unroute("**/playbooks/get?*", reader);

    // ---------- A document in review ----------
    await reopen(C);
    st = await look(p);
    ok(st.sub.join(" / ") === "Standard operating procedure / Matter management / In review / All changes saved / Document details" && st.stages.join("|") === "1 Build*now|2 Approve|3 Delegate", "a document sent for review earlier, for someone who works alone, shows \"In review\" under the title and reads as Build: " + st.stages.join(" | "));
    ok(st.say === "You are writing this document. When it is ready, approve it." && await inShadow(p, (r) => (r.querySelector("#ew-guide-sent") || {}).textContent === "Sent for review earlier. You can approve it yourself.") && st.guideBtns.join("|") === "Approve" && st.gig === "Post a Flex Gig" && st.acts.join("|") === "Outline|Ask Dela AI|Full screen|Save" && st.pencil && st.note.startsWith("Draft, not approved."),
      "its banner has \"Approve\", the small line \"Sent for review earlier. You can approve it yourself.\" and \"Post a Flex Gig\"; the header keeps \"Save\" and the pencil");
    await dela(p).locator("#ew-more").click();
    ok((await look(p)).menu.join("|") === MENU, "\"More options\" has the same lines for a document in review");
    await p.keyboard.press("Escape");
    await shot("review-wide");

    // ---------- An approved document: "Edit" in place of "Save", "Delegate" and "Post a Flex Gig" in the banner ----------
    await reopen(E);
    await dela(p).locator("#ew-go-approve").click();
    ok(await until(async () => (await sql("select status s from playbooks where id = '" + E + "'"))[0].s === "approved"), "\"Approve\" in the banner approves the document");
    await p.waitForFunction(() => { const r = document.querySelector(".dela-host").shadowRoot, l = r.querySelector("#ew-stages li.now"); return l && l.textContent.includes("Delegate"); }, null, { timeout: 15000 });
    await p.waitForTimeout(600);
    ok((await look(p)).guideBtns.join("|") === "Delegate", "the banner then offers \"Delegate\"");
    await reopen(E);
    st = await look(p);
    ok(st.sub.join(" / ") === "Standard operating procedure / Matter management / Approved / Document details" && st.acts.join("|") === "Outline|Ask Dela AI|Full screen|Edit" && !st.pencil && st.saved === null,
      "an approved document shows \"Approved\" under the title and \"Edit\" in place of \"Save\": " + st.sub.join(" / ") + " [" + st.acts.join("|") + "]");
    ok(st.say === "Approved. Version 1 is the one in use." && st.guideBtns.join("|") === "Delegate" && st.gig === "Post a Flex Gig" && st.note === null && st.oldNote === 0 && st.stages.join("|") === "✓ Build*done|✓ Approve*done|3 Delegate*now", "its banner names the version in use, with \"Delegate\" and \"Post a Flex Gig\", and no draft notice");
    await dela(p).locator("#ew-more").click();
    ok((await look(p)).menu.join("|") === MENU, "\"More options\" has the same lines for an approved document");
    await p.keyboard.press("Escape");
    await shot("approved-wide");
    await dela(p).locator("#dp-new-draft").click();
    await p.waitForTimeout(500);
    st = await look(p);
    ok(st.acts.join("|") === "Outline|Ask Dela AI|Full screen|Save" && st.pencil && st.saved === "All changes saved", "\"Edit\" opens a new draft: \"Save\", the pencil and the save state are back");
    // A draft next to an approved version: "View the approved version" is in the small print, "Approved version" in the menu
    await dela(p).locator(".dp-page .dp-t.rich").first().click(); await p.keyboard.press("End"); await p.keyboard.type(" Keep the file.");
    await dela(p).locator("#dp-save").click();
    ok(await until(async () => (await sql("select current_version v from playbooks where id = '" + E + "'"))[0].v === 2, 10000), "a change makes version 2, a draft");
    await docReady(p);
    st = await look(p);
    ok(st.note === "Draft, not approved. Do not use this as an approved procedure. View the approved version" && st.menu.includes("Approved version") && st.exportH === "Export this draft (marked DRAFT)", "the small print then offers \"View the approved version\", and \"More options\" has \"Approved version\": " + st.note);
    await dela(p).locator("#dp-view-approved").click();
    ok(await until(async () => (await look(p)).view === "Approved version", 8000), "\"View the approved version\" opens it");
    st = await look(p);
    ok(st.state === "Approved" && st.note === null && /^SOP · (.+ · )?Version 1$/.test(st.id), "on the approved version the header names that version: " + st.state + ", " + st.id);

    // ---------- A tablet-size screen: the same three rows ----------
    await reopen(A, TABLET);
    st = await look(p);
    ok(st.row1.join("|") === "← Library|Editor help|Comments|More options" && st.acts.join("|") === "Outline|Ask Dela AI|Full screen|Save" && st.sub.join(" / ") === "Standard operating procedure / Matter management / Draft / All changes saved / Document details" && st.stages.length === 3 && st.gig === "Post a Flex Gig" && st.note && await fits(p),
      "a tablet-size screen has the same three rows, and the page fits");
    ok(st.rows.r1.b <= st.rows.r2.t + 1 && st.rows.r2.b <= st.rows.r3.t + 1, "the rows are one under the other");
    await dela(p).locator("#ew-details-b").click();
    ok((await look(p)).det && await fits(p), "\"Document details\" opens in place there too");
    await dela(p).locator("#ew-more").click();
    ok(await inShadow(p, (r) => { const m = r.querySelector("#ew-more-menu").getBoundingClientRect(); return m.left >= 0 && m.right <= window.innerWidth; }), "the menu of \"More options\" is on the screen");
    await p.keyboard.press("Escape");
    await shot("draft-tablet");
    await reopen(B, TABLET);
    st = await look(p);
    ok(st.warn && st.guideBtns[0] === "Go to Step 3 →" && await fits(p), "the amber banner fits a tablet-size screen");
    await shot("blocker-tablet");

    // ---------- A phone keeps its two short rows and the bottom bar ----------
    await reopen(A, PHONE);
    const ph = await inShadow(p, (r) => {
      const vis = (el) => !!(el && el.getClientRects().length), row1 = r.querySelector("#ew-head .ew-head-top"), row2 = r.querySelector("#ew-head .ew-head-row2"), head = r.querySelector("#ew-head").getBoundingClientRect(), bar = r.querySelector("#ew-bar").getBoundingClientRect();
      return { phone: r.querySelector("#ew-head").classList.contains("phone"), names: [].filter.call(row1.querySelectorAll("button"), (b) => !b.closest("#ew-more-menu")).map((b) => b.getAttribute("aria-label") || b.textContent).join("|"), more: r.querySelector("#ew-more").textContent,
        row2: [].filter.call(row2.children, vis).map((x) => (x.querySelector("select") ? "[area]" : x.textContent)).join("|"), id: r.querySelector("#dp-id").textContent, idSeen: vis(r.querySelector("#dp-id")), areaSel: !!r.querySelector(".ew-head-row2 #ew-area-sel") && !r.querySelector(".ew-area-chip"),
        newRows: !!r.querySelector("#ew-row1, #ew-row2, #ew-help, #ew-comments, #ew-rename, #ew-details-b, #ew-details"), headH: Math.round(head.height), barH: Math.round(bar.height), stage: (r.querySelector("#ew-stage1") || {}).textContent, stages: !!r.querySelector("#ew-stages"),
        say: r.querySelector("#ew-guide-say").innerText.trim(), btns: [].map.call(r.querySelectorAll("#ew-guide .ew-guide-acts button"), (b) => b.textContent).join("|"), gig: !!r.querySelector("#dp-open-delegate"), smallPrint: !!r.querySelector("#ew-draft-note"),
        note: (r.querySelector(".notice.ew-line") || {}).textContent || "", dock: [].map.call(r.querySelectorAll("#ew-dock button"), (b) => b.textContent.split(" · ")[0]).join("|"), menu: [].map.call(r.querySelectorAll("#ew-more-menu .ew-menu-i"), (b) => b.textContent.replace(/\(\d+\)/, "(n)")).join("|") };
    });
    ok(ph.phone && ph.names === "Back to the Library|Save|More" && ph.more === "More" && ph.row2 === "Draft|All changes saved|[area]" && ph.idSeen && /^SOP · (.+ · )?Version 2$/.test(ph.id) && ph.areaSel && !ph.newRows,
      "a phone keeps its two short rows: back, the title, \"Save\", \"More\"; then the status, the save state and the area dropdown: " + JSON.stringify([ph.names, ph.row2, ph.id]));
    ok(ph.headH <= 110 && ph.stage === "Step 1 of 3: Build" && !ph.stages && ph.say === "You are writing this document. When it is ready, approve it." && ph.btns === "Approve" && !ph.gig && !ph.smallPrint && ph.note === "Draft, not approved. Not in use yet.",
      "its header is no taller (" + ph.headH + "px), and the banner is the short line with its buttons and the one-line draft notice");
    ok(ph.dock === "Outline|Ask Dela AI" && ph.menu === MENU && await fits(p), "the bottom bar has \"Outline\" and \"Ask Dela AI\", \"More\" has every line, and the page fits");
    await shot("draft-phone");
    await dela(p).locator("#ew-more").click();
    ok(await inShadow(p, (r) => { const m = r.querySelector("#ew-more-menu").getBoundingClientRect(); return m.width > 0 && m.left >= 0 && m.right <= window.innerWidth; }), "\"More\" opens its menu on the phone screen");
    await dela(p).locator("#ew-more").click();
    await reopen(B, PHONE);
    const pb = await inShadow(p, (r) => ({ stop: (r.querySelector("#ew-guide-stop") || {}).textContent, btns: [].filter.call(r.querySelectorAll("#ew-guide .ew-guide-acts button"), (b) => b.getClientRects().length > 0).map((b) => b.textContent + (b.disabled ? " (off)" : "")).join("|"), h: Math.round(r.querySelector("#ew-bar").getBoundingClientRect().height), ic: !!(r.querySelector(".ew-guide-ic") && r.querySelector(".ew-guide-ic").getClientRects().length) }));
    ok(pb.stop === "1 issue before approval" && pb.btns === "Go to Step 3 →" && !pb.ic && await fits(p), "with a blocker the phone banner is short: \"1 issue before approval\", what it is and \"Go to Step 3\" (the buttons that are off are not shown): " + JSON.stringify(pb));
    await shot("blocker-phone");
    await dela(p).locator("#ew-go-step").click();
    await p.waitForTimeout(500);
    ok(await inShadow(p, (r) => { const a = r.activeElement; return !!a && a.classList.contains("dp-step") && a.getAttribute("data-i") === "2"; }), "\"Go to Step 3\" works on a phone");


    // ---------- F10: a Library with a second Administrator or Editor sees four stages, with "Team review" ----------
    const mate = (role) => sql(`insert into people (bd_member_id, display_name, email) values (${MATE}, 'Tessa Teammate', '${MATE}@test.invalid') on conflict (bd_member_id) do nothing;
      insert into org_members (org_id, person_id, member_role, status) values ('${ids.org}', (select id from people where bd_member_id = ${MATE}), 'member', 'active') on conflict (org_id, person_id) do update set status = 'active';
      insert into library_roles (org_id, person_id, role, guest, added_by) values ('${ids.org}', (select id from people where bd_member_id = ${MATE}), '${role}', ${role === "commenter" || role === "viewer"}, '${ids.att}')
        on conflict (org_id, person_id) do update set role = excluded.role, guest = excluded.guest, removed_at = null; select 1`);
    // A Commenter alone does not make a review stage: still three stages
    await mate("commenter");
    await reopen(A);
    st = await look(p);
    ok(st.stages.join("|") === "1 Build*now|2 Approve|3 Delegate" && st.guideBtns.join("|") === "Approve", "a Library whose only other person is a Commenter still shows three stages and no \"Send for review\"");
    await mate("editor");
    await reopen(A);
    st = await look(p);
    ok(st.stages.join("|") === "1 Build*now|2 Team review|3 Approve|4 Delegate" && st.say === "You are writing this document. When it is ready, send it to be read or approve it." && st.guideBtns.join("|") === "Send for review|Approve" && st.alone === "Working alone? You can approve without sending it for review.",
      "with an Editor in the Library the four stages are back by themselves, stage 2 is \"Team review\", and \"Send for review\" is offered: " + st.stages.join(" | ") + " [" + st.guideBtns.join("|") + "]");
    await dela(p).locator("#ew-stage-b-1").click();
    const box2 = await inShadow(p, (r) => { const b = r.querySelector("#ew-stage-box"); return { h: b.querySelector("h3").textContent, lines: [].map.call(b.querySelectorAll("p > b"), (x) => x.textContent.trim()), text: b.innerText.replace(/\s+/g, " "), label: b.getAttribute("aria-label") }; });
    ok(box2.h === "Step 2: Team review" && box2.label === "About the Team review stage" && box2.lines.join("|") === "What it means:|What to do next:" && box2.text.includes("Administrators and Editors can read the draft and change it. Commenters can comment. Viewers can read.") && box2.text.includes("separate from the AI review") && box2.text.includes("The author or an Administrator clicks \"Approve\"."), "its box is \"Step 2: Team review\", with the same two lines: " + box2.text);
    await p.keyboard.press("Escape");
    await dela(p).locator("#ew-tab-checklist").click();
    ok(await inShadow(p, (r) => (r.querySelector("#qc-send") || {}).textContent === "Send for review" && !!r.querySelector("#qc-approve") && [].map.call(r.querySelectorAll(".ew-tab"), (t) => t.firstChild.textContent).includes("AI review")), "the \"Checklist\" tab offers \"Send for review\" again, and the pane's tab is still \"AI review\"");
    await shot("team-wide");
    await reopen(C);
    st = await look(p);
    ok(st.stages.join("|") === "✓ Build*done|2 Team review*now|3 Approve|4 Delegate" && st.say === "Waiting for the author or the administrator to read it." && st.guideBtns.join("|") === "Approve" && await inShadow(p, (r) => !r.querySelector("#ew-guide-sent")), "a document in review then shows \"2 Team review\" marked, and who it waits for");
    await reopen(C, PHONE);
    ok(await inShadow(p, (r) => r.querySelector("#ew-stage1").textContent) === "Step 2 of 4: Team review", "on a phone it reads \"Step 2 of 4: Team review\"");
    await dela(p).locator("#ew-stage1").click();
    ok(await inShadow(p, (r) => r.querySelector("#ew-stage-box h3").textContent) === "Step 2: Team review" && await fits(p), "and the box opens there and fits");
    await sql(`update library_roles set removed_at = now() where org_id = '${ids.org}' and person_id = (select id from people where bd_member_id = ${MATE}); select 1`);
    await reopen(A, PHONE);
    ok(await inShadow(p, (r) => r.querySelector("#ew-stage1").textContent) === "Step 1 of 3: Build", "with the Editor removed the firm works alone again: \"Step 1 of 3: Build\"");

    // ---------- With the editor workspace off the older header is as it was ----------
    await sql("update feature_switches set state = 'off' where key = 'editor_workspace'; select 1");
    if (s) await s.ctx.close();
    s = await open(browser, WIDE, docUrl(A)); p = s.page;
    await dela(p).locator(".dp-top").waitFor({ timeout: 20000 }); await p.waitForTimeout(600);
    const old = await inShadow(p, (r) => ({ head: !!r.querySelector("#ew-head, #ew-bar"), top: [].map.call(r.querySelectorAll(".dp-top button"), (b) => b.textContent).filter((x) => x).join("|"), id: r.querySelector("#dp-id").textContent, notice: [].some.call(r.querySelectorAll(".notice"), (n) => n.textContent.indexOf("Draft, not approved. Do not use this as an approved procedure.") === 0) }));
    ok(!old.head && /Save\|Delegate\|Details$/.test(old.top) && /Version 2$/.test(old.id) && old.notice, "with the editor workspace off the older header and the draft notice are unchanged: " + JSON.stringify(old));

    console.log("\nAll " + passed + " checks passed");
  } finally {
    await sql(`update library_roles set removed_at = now() where removed_at is null and person_id = (select id from people where bd_member_id = ${MATE}); update org_members set status = 'removed' where person_id = (select id from people where bd_member_id = ${MATE}); select 1`).catch(() => null);
    for (const w of was) await sql("update feature_switches set state = '" + w.state + "' where key = '" + w.key + "'; select 1").catch(() => null);
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
