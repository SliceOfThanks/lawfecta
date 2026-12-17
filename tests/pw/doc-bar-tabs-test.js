// Browser test of the formatting bar above the document and of the tab row of the "Ask Dela AI" card (the owner,
// 2026-12-13, fixes F1 and F2: the bar wrapped onto ragged rows with "Video" and "Undo" alone on a row, and the row of
// tabs was cut off at "Delega" with a scroll bar under it).
// The bar: one order in four groups ("B", "I", "U", "Highlight"; "Heading", "• List", "1. List", "Table"; "Link",
// "Image", "Video"; "Undo", "Redo" at the right end), checked at 390, 700, 1000 and 1300 pixels wide, light and dark:
// no row holds one button alone, no line is drawn at the start of a row, and the bar at rest shows the buttons of the
// bar in use in the same places. "Picture" is now "Image".
// The tabs: "Chat", "AI review", "Checklist" and "Delegate" always fit, in equal columns, with nothing to scroll, at
// card widths 320, 340 and 520 on a wide screen, on a tablet and in the phone's sheet.
// The "AI review" tab (fixes F8 and F9): every heading is a band across the panel, the summary shows three lines with
// "Show more", the four counters stay on one row, a finding is one line with a dot for its kind, the tab is one scroll
// area, and "How Dela AI reviews this document" names its two settings and what each does.
// Real widgets, api and database (tests/pw/server.ts). Needs tools/dbtest.sh, then tests/pw/server.ts.
//   node tests/pw/doc-bar-tabs-test.js      (BASE=http://127.0.0.1:<port> for a server on another port)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || path.join(ROOT, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }
const ATT = 5740;
const q = (v) => "'" + String(v).replace(/'/g, "''") + "'";

async function open(browser, opts, query) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/DELA-App?uid=${ATT}&plan=${query || ""}`);
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await dela(page).locator(".dp-page").waitFor({ timeout: 20000 });
  await dela(page).locator("#ew-toolbar").waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const inShadow = (page, fn, arg) => page.evaluate(([f, a]) => (new Function("r", "a", "return (" + f + ")(r, a)"))(document.querySelector(".dela-host").shadowRoot, a), [fn.toString(), arg]);
const pageText = (page) => page.evaluate(() => document.querySelector(".dela-host").shadowRoot.querySelector(".dela").innerText);
async function waitFor(page, words, ms) {
  const end = Date.now() + (ms || 8000);
  let t = "";
  while (Date.now() < end) { t = await pageText(page); if (t.includes(words)) return t; await page.waitForTimeout(150); }
  throw new Error("FAILED: did not see \"" + words + "\". Page says:\n" + t.slice(0, 2000));
}
const BOX = '.dp-page .dp-t.rich[aria-label="Purpose"]';
const NAMES = "B|I|U|Highlight|Heading|• List|1. List|Table|Link|Image|Video|Undo|Redo";

// The buttons of the bar that can be seen, the rows they stand on, and the lines between the groups
const bar = (page) => inShadow(page, (r) => {
  const tb = r.querySelector("#ew-toolbar"), seen = (x) => x.getClientRects().length > 0 && getComputedStyle(x).visibility !== "hidden";
  const fb = [].filter.call(tb.querySelectorAll(".ew-fb"), seen)[0];
  if (!fb) return { none: true, html: tb.className };
  const f = fb.getBoundingClientRect(), t = tb.getBoundingClientRect();
  const btns = [].filter.call(tb.querySelectorAll("button, select"), seen).map((b) => { const k = b.getBoundingClientRect(); return { name: b.textContent, label: b.getAttribute("aria-label"), title: b.getAttribute("title"), l: Math.round(k.left), r: Math.round(k.right), t: Math.round(k.top), b: Math.round(k.bottom), dx: Math.round(k.left - t.left), dy: Math.round(k.top - t.top), w: Math.round(k.width), h: Math.round(k.height) }; });
  const rows = [];
  btns.forEach((b) => { let row = rows.filter((x) => Math.abs(x.t - b.t) < 8)[0]; if (!row) { row = { t: b.t, names: [] }; rows.push(row); } row.names.push(b.name); });
  // A line between two groups is the ::before of the group to its right. The bar cuts off what lies more than 3 pixels to
  // the left of its own left edge, which is where the line of the first group of a row falls.
  const groups = [].filter.call(fb.querySelectorAll(".dp-fmt-groups .dp-fmt-g"), seen).map((g) => { const k = g.getBoundingClientRect(), bf = getComputedStyle(g, "::before");
    return { l: Math.round(k.left), r: Math.round(k.right), t: Math.round(k.top), n: g.querySelectorAll("button").length, end: g.classList.contains("end"), line: bf.display !== "none" && bf.content !== "none", lineX: k.left + parseFloat(bf.left || "0"), nowrap: getComputedStyle(g).flexWrap === "nowrap" }; });
  const clip = getComputedStyle(fb).clipPath;
  return { names: btns.map((b) => b.name).join("|"), btns, rows, groups, clip, fbL: f.left, fbR: Math.round(f.right), tbL: Math.round(t.left), tbR: Math.round(t.right), inner: tb.scrollWidth, own: tb.clientWidth,
    docked: !!tb.querySelector(".dp-fmt.docked"), rest: seen(tb.querySelector(".ew-fb.rest")), vw: window.innerWidth, sw: document.documentElement.scrollWidth, ink: getComputedStyle(fb.querySelector("button")).color, card: getComputedStyle(tb).backgroundColor };
});
// The row of tabs of the "Ask Dela AI" card
const tabs = (page) => inShadow(page, (r) => {
  const row = r.querySelector("#ew-ask .ew-tabs"), card = r.querySelector("#ew-ask"), k = row.getBoundingClientRect(), cs = getComputedStyle(row);
  const list = [].map.call(row.querySelectorAll(".ew-tab"), (b) => {
    const x = b.getBoundingClientRect(), full = b.querySelector(".ew-tab-f"), short = b.querySelector(".ew-tab-s"), shown = short && getComputedStyle(short).display !== "none" ? short : full, w = shown.getBoundingClientRect(), c = b.querySelector(".ew-count"), cr = c && c.style.display !== "none" ? c.getBoundingClientRect() : null;
    return { full: full.textContent, shown: shown.textContent, title: b.getAttribute("title"), said: b.innerText === undefined ? "" : [].map.call(b.childNodes, (n) => n.getAttribute && n.getAttribute("aria-hidden") === "true" ? "" : n.textContent).join(""),
      w: Math.round(x.width * 10) / 10, inRow: x.left >= k.left - 0.5 && x.right <= k.right + 0.5, wordIn: w.width > 0 && w.left >= x.left - 0.5 && w.right <= x.right + 0.5 && w.top >= x.top - 0.5 && w.bottom <= x.bottom + 0.5,
      countIn: !cr || (cr.left >= w.right - 0.5 && cr.right <= x.right + 0.5), count: cr ? c.textContent : "", fits: b.scrollWidth <= b.clientWidth, size: getComputedStyle(b).fontSize, badge: c ? getComputedStyle(c).fontSize : "" };
  });
  return { card: Math.round(card.getBoundingClientRect().width), sw: row.scrollWidth, cw: row.clientWidth, ox: cs.overflowX, short: row.classList.contains("short"), list, seen: k.width > 0 && k.height > 0, vw: window.innerWidth, pageSw: document.documentElement.scrollWidth };
});
const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };

const STEP = (t) => ({ text: t, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } });
const BODY = (title) => ({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
  purpose: "Close every matter the same way so nothing is left open.", scope: "Every matter that ends.", trigger: "The final invoice is paid.", before_you_start: ["Access to Clio"],
  steps: [STEP("Check the trust balance."), STEP("Send the closing letter."), STEP("Archive the file.")],
  timing: "Within two business days.", quality_check: ["The letter is in the file"], done_when: "The matter is closed in Clio.", related_links: [{ name: "Closing letter template", url: "https://example.com/template" }] });

(async () => {
  const browser = await chromium.launch();
  let s, p, st;
  // Everything this test changes is put back at the end
  const was0 = await sql("select key, state from feature_switches");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('playbook_library', 'ai_generation', 'document_standard', 'library_workspace', 'new_layout', 'dela_workspace_v2', 'document_editor_v2', 'document_editor_tools', 'editor_workspace', 'document_images', 'file_uploads', 'flex_gigs', 'profiles', 'approved_view'); update feature_switches set state = 'off' where key in ('automate_delegate'); select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Bea Bar', '${ATT}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_pro', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${ATT}, 'access' where not exists (select 1 from access_list where bd_member_id = ${ATT} and channel = 'access' and revoked_at is null); select 1`);
    const att = (await sql(`select id from people where bd_member_id = ${ATT}`))[0].id;
    const org = (await sql(`select dela_side_org('${att}', 'attorney') o`))[0].o;
    await sql(`insert into firm_profiles (org_id, body, updated_by) values ('${org}', '{"documents":{"size":"2-5","practice_areas":["Family law"],"jurisdictions":"Texas","systems":{"practice_management":["Clio"]},"roles":[{"name":"Attorney","kind":"attorney","person_id":"${att}","email":""},{"name":"Paralegal","kind":"staff","person_id":"","email":""}]}}', '${att}') on conflict (org_id) do nothing; select 1`);
    let A = ((await sql("select id from playbooks where request_id = 'bar-tabs-doc-a'"))[0] || {}).id;
    if (!A) {
      A = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, owner_role) values ('${org}', 'Close a matter, bar and tabs', 'draft', 1, 80, 'bar-tabs-doc-a', '${att}', 'sop', 'INT', 'Attorney') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${A}', 1, ${q(JSON.stringify(BODY("Close a matter, bar and tabs")))}, '${att}'); select 1`);
    }
    const docUrl = "&tab=library&pb=" + A;

    // ---------- F1: the formatting bar, at four widths, light and dark ----------
    for (const scheme of ["light", "dark"]) {
      for (const w of [1300, 1000, 700, 390]) {
        s = await open(browser, { viewport: { width: w, height: 800 }, colorScheme: scheme }, docUrl); p = s.page;
        const at = w + "px, " + scheme;
        const check = (b, what) => {
          ok(b.names === NAMES, at + ": the bar " + what + " reads \"B\", \"I\", \"U\", \"Highlight\"; \"Heading\", \"• List\", \"1. List\", \"Table\"; \"Link\", \"Image\", \"Video\"; \"Undo\", \"Redo\": " + b.names);
          ok(b.rows.every((x) => x.names.length >= 2), at + ": no row of the bar " + what + " holds one button alone: " + b.rows.map((x) => x.names.join(" ")).join(" / "));
          ok(b.groups.length === 4 && b.groups.map((g) => g.n).join("") === "4432" && b.groups.every((g) => g.nowrap), at + ": the bar " + what + " is four groups (4, 4, 3 and 2 buttons) that each stay on one row");
          // The line of a group is drawn only when a group stands to its left on the same row
          const firsts = b.groups.filter((g) => !b.groups.some((o) => Math.abs(o.t - g.t) < 8 && o.l < g.l));
          ok(/inset/.test(b.clip) && firsts.every((g) => !g.line || g.lineX <= b.fbL - 3) && b.groups.every((g) => !g.line || g.lineX < g.l + 13) && !b.groups[3].line,
            at + ": no line is drawn at the start or the end of a row of the bar " + what + " (" + firsts.length + " rows)");
          const redo = b.btns[b.btns.length - 1], last = b.groups[3];
          ok(redo.name === "Redo" && Math.abs(redo.r - b.fbR) <= 2 && b.groups.every((g) => g.t <= last.t + 8), at + ": \"Undo\" and \"Redo\" stand at the right end of the last row");
          ok(b.inner <= b.own && b.btns.every((x) => x.l >= b.tbL && x.r <= b.tbR && x.r <= b.vw) && b.sw <= b.vw, at + ": every button of the bar " + what + " is whole inside the bar and the screen");
        };
        const rest = await bar(p);
        ok(!rest.none && rest.rest && !rest.docked, at + ": before the cursor is in a text box the bar at rest shows");
        check(rest, "at rest");
        ok(!(await inShadow(p, (r) => r.querySelector("#ew-toolbar").innerText)).includes("Picture") && rest.btns.filter((x) => x.name === "Image")[0].label === "Image: click in the text first", at + ": the bar says \"Image\", not \"Picture\"");
        if (scheme === "dark") ok(Math.abs(lum(rest.ink) - lum(rest.card)) >= 0.4, at + ": in dark mode the words of the bar can be read on its dark background: " + rest.ink + " on " + rest.card);
        if (w === 1300 || w === 390) await p.screenshot({ path: path.join(SHOTS, "f1-bar-rest-" + w + "-" + scheme + ".png") });
        // The cursor goes into a longer text box: the same buttons in the same places
        await dela(p).locator(BOX).click();
        await dela(p).locator("#ew-toolbar .dp-fmt.docked").waitFor({ timeout: 8000 });
        await p.waitForTimeout(250);
        const act = await bar(p);
        ok(act.docked && !act.rest, at + ": with the cursor in \"Purpose\" the bar in use takes the place of the bar at rest");
        check(act, "in use");
        // Places are measured from the bar's own corner: the page may scroll a little when the text box is clicked
        const moved = act.btns.filter((x, i) => { const y = rest.btns[i]; return !y || y.name !== x.name || Math.abs(y.dx - x.dx) > 1 || Math.abs(y.dy - x.dy) > 1 || Math.abs(y.w - x.w) > 1 || Math.abs(y.h - x.h) > 1; }).map((x) => x.name);
        ok(act.btns.length === rest.btns.length && moved.length === 0, at + ": nothing moves when the text box gets the cursor (the same names in the same places): " + (moved.join(", ") || "none moved"));
        const im = act.btns.filter((x) => x.name === "Image")[0];
        ok(im.label === "Add an image" && im.title === "Add an image" && !act.names.includes("Picture"), at + ": the button reads \"Image\" and its tooltip \"Add an image\"");
        if (w === 1300 || w === 390) await p.screenshot({ path: path.join(SHOTS, "f1-bar-use-" + w + "-" + scheme + ".png") });
        await s.ctx.close();
      }
    }

    // ---------- F1: the buttons still do their work ----------
    s = await open(browser, { viewport: { width: 1300, height: 800 } }, docUrl); p = s.page;
    await dela(p).locator('#ew-toolbar button[aria-label="Image: click in the text first"]').click();
    await waitFor(p, "Click in the text where the image should go first.");
    await dela(p).locator(BOX).click();
    await dela(p).locator("#ew-toolbar .dp-fmt.docked").waitFor({ timeout: 8000 });
    const fmt = dela(p).locator("#ew-toolbar .dp-fmt");
    await fmt.getByRole("button", { name: "Heading and text style", exact: true }).click();
    st = await inShadow(p, (r) => [].filter.call(r.querySelectorAll("#ew-toolbar .dp-fmt button"), (b) => b.getClientRects().length > 0).map((b) => b.textContent || b.getAttribute("aria-label")).join("|"));
    ok(st === "Text|Heading|Small heading|Align left|Center|Align right|Justify|Clear|Close", "\"Heading\" opens the kinds of line, the four alignments, \"Clear\" and \"Close\": " + st);
    await fmt.getByRole("button", { name: "Text style: Heading", exact: true }).click();
    st = await inShadow(p, (r, sel) => ({ h: (r.querySelector(sel + " h3") || {}).textContent || "", main: r.querySelector("#ew-toolbar .dp-fmt-groups").getClientRects().length > 0 }), BOX);
    ok(st.h === "Close every matter the same way so nothing is left open." && st.main, "\"Heading\" turns the line the cursor stands in into a heading, and the bar is back: " + JSON.stringify(st));
    await fmt.getByRole("button", { name: "Heading and text style", exact: true }).click();
    await fmt.getByRole("button", { name: "Text style: Text", exact: true }).click();
    ok(await inShadow(p, (r, sel) => !r.querySelector(sel + " h3"), BOX), "\"Text\" turns it back into a plain line");
    await p.keyboard.press("Control+A");
    await fmt.getByRole("button", { name: "Bold", exact: true }).click();
    ok(await inShadow(p, (r, sel) => !!r.querySelector(sel + " b, " + sel + " strong"), BOX), "\"B\" makes the chosen words bold");
    await fmt.getByRole("button", { name: "Undo", exact: true }).click();
    ok(await inShadow(p, (r, sel) => !r.querySelector(sel + " b, " + sel + " strong"), BOX), "\"Undo\" takes the bold off again");
    await fmt.getByRole("button", { name: "Redo", exact: true }).click();
    ok(await inShadow(p, (r, sel) => !!r.querySelector(sel + " b, " + sel + " strong"), BOX), "\"Redo\" puts it back");
    await p.keyboard.press("Control+A");
    await fmt.getByRole("button", { name: "Link the chosen words", exact: true }).click();
    st = await inShadow(p, (r) => [].filter.call(r.querySelectorAll("#ew-toolbar .dp-fmt button"), (b) => b.getClientRects().length > 0).map((b) => b.textContent).join("|"));
    ok(st === "Add|Unlink|Cancel", "\"Link\" opens the box for the address with \"Add\", \"Unlink\" and \"Cancel\": " + st);
    await dela(p).locator("#ew-toolbar .dp-fmt input[aria-label=\"Link address\"]").fill("https://example.com/closing");
    await fmt.getByRole("button", { name: "Add", exact: true }).click();
    ok(await inShadow(p, (r, sel) => (r.querySelector(sel + " a") || {}).href === "https://example.com/closing", BOX), "\"Add\" links the chosen words");
    await p.keyboard.press("Control+A");
    await fmt.getByRole("button", { name: "Link the chosen words", exact: true }).click();
    await fmt.getByRole("button", { name: "Remove the link", exact: true }).click();
    st = await inShadow(p, (r, sel) => ({ a: !!r.querySelector(sel + " a"), main: r.querySelector("#ew-toolbar .dp-fmt-groups").getClientRects().length > 0 }), BOX);
    ok(!st.a && st.main, "\"Unlink\" takes the link off, and the bar is back: " + JSON.stringify(st));
    const [fc] = await Promise.all([p.waitForEvent("filechooser", { timeout: 8000 }), fmt.getByRole("button", { name: "Add an image", exact: true }).click()]);
    ok(!!fc && await inShadow(p, (r) => (r.querySelector("#dp-pic-file") || { getAttribute: () => "" }).getAttribute("aria-label")) === "Choose an image for the text", "\"Image\" opens the choice of a PNG or JPG file, named \"Choose an image for the text\"");
    await fmt.getByRole("button", { name: "Add a table", exact: true }).click();
    await fmt.getByRole("button", { name: "Add", exact: true }).click();
    await p.waitForTimeout(300);
    st = await inShadow(p, (r, sel) => { const tr = r.querySelector("#ew-toolbar .dp-fmt-trow"), seen = tr && tr.getClientRects().length > 0; const rows = {}; if (seen) [].forEach.call(tr.querySelectorAll("button"), (b) => { const t = Math.round(b.getBoundingClientRect().top / 8); rows[t] = (rows[t] || 0) + 1; });
      return { table: !!r.querySelector(sel + " table"), seen, alone: Object.keys(rows).filter((k) => rows[k] < 2).length, names: seen ? [].map.call(tr.querySelectorAll("button"), (b) => b.textContent).join("|") : "" }; }, BOX);
    ok(st.table && st.seen && st.alone === 0 && st.names === "+ Row|+ Column|− Row|− Column|Remove table", "\"Table\" adds a table, and the table's own tools show under the bar with no button alone on a row: " + JSON.stringify(st));
    await s.ctx.close();

    // ---------- F2: the four tabs at card widths 340, 320 and 520 on a wide screen, light and dark ----------
    const FULL = "Chat|AI review|Checklist|Delegate";
    const tabsOk = (t, at) => {
      ok(t.seen && t.list.map((x) => x.full).join("|") === FULL && t.list.map((x) => x.title).join("|") === FULL && t.list.every((x) => x.said.indexOf(x.full) === 0), at + ": the four tabs are named \"Chat\", \"AI review\", \"Checklist\" and \"Delegate\", as their tooltips and for a screen reader");
      ok(t.sw === t.cw && t.ox === "hidden" && t.pageSw <= t.vw, at + ": the row of tabs has nothing to scroll sideways (its width " + t.cw + ", its content " + t.sw + ", overflow-x " + t.ox + ")");
      const want = t.short ? "Chat|Review|Checks|Delegate" : FULL;
      ok(t.list.map((x) => x.shown).join("|") === want && t.list.every((x) => x.inRow && x.wordIn && x.countIn && x.fits), at + ": all four names show whole, each inside its tab: " + t.list.map((x) => x.shown + (x.count ? " (" + x.count + ")" : "")).join(", "));
      const ws = t.list.map((x) => x.w);
      ok(Math.max(...ws) - Math.min(...ws) <= 1 && t.list.every((x) => x.size === "13px" && parseFloat(x.badge) <= 11), at + ": the tabs are four equal columns (" + ws.join(", ") + ") with 13px words and a small number badge");
    };
    for (const scheme of ["light", "dark"]) {
      s = await open(browser, { viewport: { width: 1500, height: 900 }, colorScheme: scheme }, docUrl); p = s.page;
      await dela(p).locator("#ew-ask .ew-tabs").waitFor({ timeout: 10000 });
      const setW = async (w) => {
        const grip = dela(p).locator("#ew-grip");
        for (let i = 0; i < 12; i++) { const now = Number(await grip.getAttribute("aria-valuenow")); if (now === w) break; await grip.press(now < w ? "ArrowLeft" : "ArrowRight"); }
        await p.waitForTimeout(250);
      };
      for (const w of [340, 320, 520]) {
        await setW(w);
        let t = await tabs(p);
        ok(Math.abs(t.card - w) <= 1, "wide screen, " + scheme + ": the card is " + w + "px wide (" + t.card + ")");
        tabsOk(t, "card " + w + "px, " + scheme);
        if (w !== 320) ok(!t.short, "card " + w + "px, " + scheme + ": the full names \"AI review\" and \"Checklist\" show");
        await dela(p).locator("#ew-ask").screenshot({ path: path.join(SHOTS, "f2-tabs-" + w + "-" + scheme + ".png") });
      }
      // The hardest case: "AI review" and "Checklist" (the two tabs that can carry a number) each with a two-digit number, at
      // the narrowest card. The row is measured again when its width changes.
      await setW(340);
      await inShadow(p, (r) => [].forEach.call(r.querySelectorAll("#ew-ask .ew-tab .ew-count"), (c, i) => { if (i === 1 || i === 2) { c.textContent = "12"; c.style.display = ""; } }));
      await setW(320);
      let t = await tabs(p);
      ok(t.list.map((x) => x.count).join("|") === "|12|12|", "card 320px, " + scheme + ": \"AI review\" and \"Checklist\" carry the number 12 for this check");
      tabsOk(t, "card 320px with two-digit numbers, " + scheme);
      console.log("   at 320px with numbers the tabs read: " + t.list.map((x) => x.shown).join(", "));
      await dela(p).locator("#ew-ask").screenshot({ path: path.join(SHOTS, "f2-tabs-320-counts-" + scheme + ".png") });
      await setW(520);
      t = await tabs(p);
      ok(!t.short, "card 520px with two-digit numbers, " + scheme + ": the full names show");
      tabsOk(t, "card 520px with two-digit numbers, " + scheme);
      await setW(340);
      await s.ctx.close();
    }

    // ---------- F2: the tabs on a tablet and in the phone's sheet ----------
    for (const scheme of ["light", "dark"]) {
      for (const size of [["tablet 1000px", 1000], ["tablet 700px", 700], ["phone 390px", 390]]) {
        s = await open(browser, { viewport: { width: size[1], height: 800 }, colorScheme: scheme }, docUrl); p = s.page;
        const shown = await inShadow(p, (r) => { const row = r.querySelector("#ew-ask .ew-tabs"); return !!row && row.getClientRects().length > 0; });
        if (!shown) { await dela(p).locator("#ew-t-ask").click(); await dela(p).locator("#ew-ask .ew-tabs").waitFor({ timeout: 8000 }); await p.waitForTimeout(400); }
        const t = await tabs(p);
        tabsOk(t, size[0] + ", " + scheme);
        if (size[1] === 390) await p.screenshot({ path: path.join(SHOTS, "f2-tabs-phone-" + scheme + ".png") });
        await s.ctx.close();
      }
    }

    // ---------- F8 and F9: the "AI review" tab ----------
    await sql("update feature_switches set state = 'everyone' where key in ('independent_review', 'independent_review_score'); select 1");
    // "Review after every save" starts off for this member, so the review put in below stays on the page
    await sql(`insert into person_review_auto (person_id, auto) values ('${att}', false) on conflict (person_id) do update set auto = false; select 1`);
    let B = ((await sql("select id from playbooks where request_id = 'bar-tabs-doc-b'"))[0] || {}).id;
    if (!B) {
      B = (await sql(`insert into playbooks (org_id, title, status, current_version, completeness, request_id, created_by, doc_type, lifecycle, owner_role) values ('${org}', 'Close a matter, the review', 'draft', 1, 80, 'bar-tabs-doc-b', '${att}', 'sop', 'INT', 'Attorney') returning id`))[0].id;
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${B}', 1, ${q(JSON.stringify(BODY("Close a matter, the review")))}, '${att}'); select 1`);
    }
    const LONG = "The closing letter step does not say which template to use, who signs it, or where the signed copy is kept after it is sent";
    const F = (id, severity, title, section) => ({ id, severity, title, section, criterion: "roles", quote: "Send the closing letter.", absent: false, question: "Which letter do I send, and who signs it?", recommendation: "Name the template and the person who signs." });
    const FINDINGS = [F("f1", "blocking", "Nobody is named to approve the trust balance", "step-1"), F("f2", "blocking", LONG, "step-2"), F("f3", "important", "The archive location is not named", "step-3"), F("f4", "important", "No deadline for the closing letter", "timing"),
      F("f5", "verify", "Ask the bookkeeper how refunds are logged", "purpose"), F("f6", "improvement", "Say what the client receives", "done_when")];
    const SUMMARY = "A new person can start this procedure but cannot tell who approves the trust balance, which closing letter template to use, who signs the letter, where the signed copy is kept, or how long each of these steps may take before the matter counts as late. The steps are in a sensible order and the trigger is clear, so the gaps are about who decides and where things are kept, not about what happens when.";
    if (!(await sql(`select 1 from doc_independent_reviews where playbook_id = '${B}'`)).length) await sql(`insert into doc_independent_reviews (playbook_id, version, digest, audience, status, summary, criteria, findings, score, rubric_version, instruction_version, source, request_id, created_by)
      values ('${B}', 1, 'bar-tabs-digest', '', 'needs_essential', ${q(SUMMARY)}, '[]', ${q(JSON.stringify(FINDINGS))}::jsonb, 57, 'r1', 'i1', 'lawfecta', 'bar-tabs-review-1', '${att}'); select 1`);
    const ratio = (a, b) => { const l = (c) => { const m = c.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; }; const x = l(a), y = l(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const review = (page) => inShadow(page, (r) => {
      const body = r.querySelector("#ew-askbody"), card = r.querySelector("#review-card"), bb = body.getBoundingClientRect(), cs = getComputedStyle(body), seen = (x) => !!x && x.getClientRects().length > 0;
      const left = bb.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft), wide = body.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const bands = [].filter.call(card.querySelectorAll(".rv-h, .rv-g"), seen).map((x) => { const k = x.getBoundingClientRect(), c = getComputedStyle(x);
        return { text: x.textContent, dl: Math.round(k.left - left), dw: Math.round(k.width - wide), size: c.fontSize, weight: c.fontWeight, pt: c.paddingTop, pb: c.paddingBottom, bg: c.backgroundColor, ink: c.color, above: parseFloat(c.marginTop), kind: x.parentNode.getAttribute("data-kind") || "" }; });
      const sum = r.querySelector("#rv-summary"), sc = getComputedStyle(sum), more = r.querySelector("#rv-sum-more");
      const row = r.querySelector("#rv-counts"), rk = row.getBoundingClientRect();
      const cts = [].map.call(row.querySelectorAll(".rv-ct"), (x) => { const k = x.getBoundingClientRect(), lab = x.lastElementChild, lk = lab.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(lab); const wk = range.getBoundingClientRect();
        return { text: x.textContent, l: k.left, r: k.right, t: Math.round(k.top), h: Math.round(k.height), size: getComputedStyle(lab).fontSize, inBox: wk.left >= k.left - 0.5 && wk.right <= k.right + 0.5 && lk.bottom <= k.bottom + 0.5, inRow: k.left >= rk.left - 0.5 && k.right <= rk.right + 0.5, lines: Math.round(lk.height / parseFloat(getComputedStyle(lab).lineHeight)), cut: x.scrollWidth > x.clientWidth }; });
      const items = [].map.call(card.querySelectorAll(".rv-group .rv-item"), (x) => { const t = x.querySelector(".rv-t"), c = getComputedStyle(t), d = x.querySelector(".rv-dot"), k = x.getBoundingClientRect();
        return { open: x.classList.contains("open"), title: t.getAttribute("title"), text: t.textContent, size: c.fontSize, lines: Math.round(t.getBoundingClientRect().height / parseFloat(c.lineHeight)), dots: c.textOverflow, cut: t.scrollWidth > t.clientWidth, dot: d ? getComputedStyle(d).backgroundColor : "", dotW: d ? Math.round(d.getBoundingClientRect().width) : 0, kind: d ? d.getAttribute("data-kind") : "",
          where: seen(x.querySelector(".rv-in")), pad: getComputedStyle(x).paddingTop, inPanel: k.left >= bb.left - 0.5 && k.right <= bb.right + 0.5 }; });
      const labs = [].filter.call(card.querySelectorAll(".rv-item.open .rv-lab"), seen).map((x) => { const c = getComputedStyle(x); return { text: x.textContent, size: c.fontSize, caps: c.textTransform, ink: c.color }; });
      // Everything between the review and the "Ask Dela AI" card that can scroll
      const scrolls = []; for (let n = card; n && n.id !== "ew-ask"; n = n.parentNode) { const c = getComputedStyle(n); if (/auto|scroll/.test(c.overflowY)) scrolls.push(n.id || n.className); }
      const cc = getComputedStyle(card);
      return { bands, panel: cs.backgroundColor, cardBg: getComputedStyle(r.querySelector("#ew-ask")).backgroundColor, sum: { size: sc.fontSize, lines: Math.round(sum.getBoundingClientRect().height / parseFloat(sc.lineHeight)), more: seen(more) ? more.textContent : "", exp: more ? more.getAttribute("aria-expanded") : "", muted: getComputedStyle(r.querySelector("#rv-when")).color },
        cts, rowCut: row.scrollWidth > row.clientWidth, items, labs, scrolls, box: { border: [cc.borderTopWidth, cc.borderRightWidth, cc.borderBottomWidth, cc.borderLeftWidth].join(" "), pad: cc.padding, oy: cc.overflowY, shadow: cc.boxShadow, w: Math.round(card.getBoundingClientRect().width - wide) },
        bodyCut: body.scrollWidth > body.clientWidth, pageSw: document.documentElement.scrollWidth, vw: window.innerWidth };
    });
    const HEADS = "Result|What to fix (6)|Blocking (2)|Important (2)|Check with a person (1)|Improvement (1)|How Dela AI reviews this document|About this review";
    for (const scheme of ["light", "dark"]) {
      for (const size of [["wide, card 340px", 1500, 340], ["wide, card 320px", 1500, 320], ["phone 390px", 390, 0]]) {
        s = await open(browser, { viewport: { width: size[1], height: 900 }, colorScheme: scheme }, "&tab=library&pb=" + B); p = s.page;
        const at = size[0] + ", " + scheme;
        if (size[2]) { const grip = dela(p).locator("#ew-grip"); for (let i = 0; i < 12; i++) { const now = Number(await grip.getAttribute("aria-valuenow")); if (now === size[2]) break; await grip.press(now < size[2] ? "ArrowLeft" : "ArrowRight"); } }
        else await dela(p).locator("#ew-t-ask").click();
        await dela(p).locator("#ew-tab-review").click();
        await dela(p).locator("#ew-askbody #review-card #rv-counts").waitFor({ timeout: 15000 });
        await p.waitForTimeout(500);
        let v = await review(p);
        // F8.1: the headings are bands
        ok(v.bands.map((b) => b.text).join("|") === HEADS, at + ": the headings of the tab read, in order: " + v.bands.map((b) => b.text).join(" | "));
        ok(v.bands.every((b) => Math.abs(b.dl) <= 1 && Math.abs(b.dw) <= 1), at + ": every heading is a band that runs from edge to edge of the tab's panel: " + JSON.stringify(v.bands.map((b) => [b.dl, b.dw])));
        ok(v.bands.every((b) => b.size === "13px" && Number(b.weight) >= 700 && b.pt === "8px" && b.pb === "8px" && !/rgba\(0, 0, 0, 0\)|transparent/.test(b.bg)) && v.bands.every((b, i) => i === 0 || b.above >= 12), at + ": each band has a tinted background, 13px bold words, 8px above and below the words, and clear space above it");
        const low = v.bands.filter((b) => ratio(b.ink, b.bg) < 4.5).map((b) => b.text + " " + ratio(b.ink, b.bg).toFixed(2));
        ok(low.length === 0, at + ": the words of every band can be read on its tint (4.5 to 1 or better): " + (low.join(", ") || v.bands.map((b) => ratio(b.ink, b.bg).toFixed(1)).join(", ")));
        const tint = (k) => v.bands.filter((b) => b.kind === k)[0].bg, neutral = v.bands[0].bg;
        ok(v.bands[1].bg === neutral && tint("improvement") === neutral && new Set([neutral, tint("blocking"), tint("important"), tint("verify")]).size === 4, at + ": \"Result\", \"What to fix\" and \"Improvement\" use the neutral band, and \"Blocking\", \"Important\" and \"Check with a person\" each a tint of their own");
        // F8.2: the summary
        ok(v.sum.size === "14px" && v.sum.lines === 3 && v.sum.more === "Show more" && v.sum.exp === "false", at + ": the summary under \"Result\" is 14px, shows three lines, and has \"Show more\": " + JSON.stringify(v.sum));
        await dela(p).locator("#rv-sum-more").click();
        let v2 = await review(p);
        ok(v2.sum.lines > 3 && v2.sum.more === "Show less" && v2.sum.exp === "true", at + ": \"Show more\" opens the whole summary (" + v2.sum.lines + " lines) and the button reads \"Show less\"");
        await dela(p).locator("#rv-sum-more").click();
        v2 = await review(p);
        ok(v2.sum.lines === 3 && v2.sum.more === "Show more", at + ": \"Show less\" folds it back to three lines");
        // F8.3: the four counters
        ok(v.cts.map((c) => c.text).join("|") === "2 Blocking|2 Important|1 Check with a person|1 Improvement" && new Set(v.cts.map((c) => c.t)).size === 1 && new Set(v.cts.map((c) => c.h)).size === 1, at + ": the four counters stand on one row, all the same height (" + v.cts[0].h + "px)");
        ok(!v.rowCut && v.cts.every((c, i) => c.size === "12px" && c.inBox && c.inRow && !c.cut && (i === 0 || c.l >= v.cts[i - 1].r - 0.5)) && v.cts[0].lines === 1 && v.cts[1].lines === 1 && v.cts[3].lines === 1 && v.cts[2].lines <= 2,
          at + ": no counter's word is cut off or runs into the next box, in 12px (\"Check with a person\" on " + v.cts[2].lines + (v.cts[2].lines === 1 ? " line)" : " lines)"));
        // F8.4: the finding rows
        const shut = v.items.filter((x) => !x.open), longOne = v.items.filter((x) => x.title === LONG)[0];
        ok(v.items.length === 6 && shut.length === 5 && shut.every((x) => x.lines === 1 && x.size === "14px" && x.dots === "ellipsis" && x.title === x.text && !x.where && x.inPanel) && longOne.cut && !longOne.open, at + ": a closed finding is one 14px line; a long title ends in \"...\" and shows whole on hover");
        ok(v.items.every((x) => x.dotW === 8 && x.dot) && new Set(v.items.map((x) => x.kind + x.dot)).size === 4 && v.items.every((x) => parseFloat(x.pad) >= 12), at + ": each finding has a small dot in the colour of its kind, and the rows have room between them");
        ok(v.items[0].open && v.labs.map((l) => l.text).join("|") === "What the document says|A new person would ask|What to add" && v.labs.every((l) => l.size === "11px" && l.caps === "uppercase" && l.ink === v.sum.muted), at + ": the open finding keeps its three labelled lines, the labels in small grey capitals");
        // F8.5: one scroll area
        ok(v.scrolls.length === 1 && /ew-askbody/.test(v.scrolls[0]) && v.box.border === "0px 0px 0px 0px" && v.box.pad === "0px" && v.box.oy === "visible" && v.box.shadow === "none" && Math.abs(v.box.w) <= 1 && !v.bodyCut && v.pageSw <= v.vw,
          at + ": the tab is one scroll area, with no bordered box of its own inside the card: " + JSON.stringify([v.scrolls, v.box]));

        // F9: "How Dela AI reviews this document"
        const sett = () => inShadow(p, (r) => { const d = r.querySelector("#rv-settings"), seen = (x) => !!x && x.getClientRects().length > 0, sel = r.querySelector("#rv-audience"), sw = r.querySelector("#rv-auto"), run = r.querySelector("#rv-run"), warn = r.querySelector("#rv-aud-none"), last = d.lastElementChild;
          const rows = [].map.call(d.querySelectorAll(".rv-set"), (x) => { const n = x.querySelector(".rv-set-name"), sy = x.querySelector(".rv-set-say"), ctl = x.querySelector(".rv-set-ctl"), k = x.getBoundingClientRect(), ck = ctl.getBoundingClientRect(), nk = n.getBoundingClientRect();
            return { name: n.textContent, bold: Number(getComputedStyle(n).fontWeight) >= 700, say: sy.textContent, grey: getComputedStyle(sy).color, under: ck.top >= sy.getBoundingClientRect().bottom - 1, right: ck.left > nk.right, inside: ck.right <= k.right + 0.5 && ck.left >= k.left - 0.5 }; });
          return { open: d.open, head: d.querySelector("summary").textContent, rows, opts: [].map.call(sel.options, (o) => o.textContent), val: sel.value, warn: seen(warn) && warn.checkVisibility() ? warn.textContent : "", warnInk: getComputedStyle(warn).color, bg: getComputedStyle(r.querySelector("#ew-ask")).backgroundColor,
            role: sw.getAttribute("role"), on: sw.checked, word: r.querySelector("#rv-auto-state").textContent, swSeen: sw.checkVisibility(), run: run.textContent, runLast: last.id === "rv-run-row" && last.contains(run), runSay: last.textContent.replace(run.textContent, ""), old: d.innerText };
        });
        let g = await sett();
        ok(!g.open && !g.swSeen && g.head === "How Dela AI reviews this document", at + ": \"How Dela AI reviews this document\" is folded until clicked");
        await dela(p).locator("#rv-settings > summary").click();
        await p.waitForTimeout(200);
        g = await sett();
        ok(g.open && g.rows.map((x) => x.name).join("|") === "Who will follow this document?|Review after every save" && g.rows.every((x) => x.bold && x.inside && x.grey === v.sum.muted) && (size[1] < 600 || size[2] ? g.rows.every((x) => x.under) : true),
          at + ": inside are two settings with bold names, \"Who will follow this document?\" and \"Review after every save\", each with a grey sentence and its control under it on the narrow card");
        ok(g.rows[0].say === "Dela AI reads the document as this person would. A new assistant needs more detail than an experienced paralegal, so the score and the things to fix change with your choice.", at + ": the first setting says what the choice does: " + g.rows[0].say);
        ok(g.opts[0] === "Choose who (recommended)" && g.opts.includes("Paralegal") && g.val === "" && g.warn === "Not chosen yet. Dela AI reviews it for a general office professional." && ratio(g.warnInk, g.bg) >= 4.5, at + ": with nobody chosen the list reads \"Choose who (recommended)\" and an amber line says \"Not chosen yet. Dela AI reviews it for a general office professional.\"");
        ok(!/Written for|Automatic review|Not stated|Review settings/.test(g.old), at + ": the old words \"Written for\", \"Automatic review\", \"Not stated\" and \"Review settings\" are gone");
        ok(g.role === "switch" && !g.on && g.word === "Off" && g.rows[1].say === "Off: the score updates only when you click \"Run review\".", at + ": \"Review after every save\" is a switch that reads \"Off\", with what off means: " + g.rows[1].say);
        ok(g.run === "Run review again" && g.runLast && g.runSay === "Reviews the saved version now.", at + ": \"Run review again\" is the one button at the bottom of the section, with \"Reviews the saved version now.\"");
        await dela(p).locator("#rv-audience").selectOption({ label: "Paralegal" });
        g = await sett();
        ok(g.val === "Paralegal" && g.warn === "" && g.run === "Review again for this reader", at + ": with \"Paralegal\" chosen the amber line goes and the button reads \"Review again for this reader\"");
        await dela(p).locator("#rv-audience").selectOption({ index: 0 });
        g = await sett();
        ok(g.run === "Run review again" && g.warn !== "", at + ": back on \"Choose who (recommended)\" the button reads \"Run review again\" and the amber line is back");
        // The pictures are taken on a tall screen, so the whole tab shows in one
        await p.setViewportSize({ width: size[1], height: 2300 });
        await p.waitForTimeout(400);
        await (size[2] ? dela(p).locator("#ew-ask") : p).screenshot({ path: path.join(SHOTS, "f8-f9-review-" + (size[2] || "phone") + "-" + scheme + ".png") });
        await p.setViewportSize({ width: size[1], height: 900 });
        if (size[2] === 340 && scheme === "light") {
          // The switch saves the person's choice. No review is run here: the request for one is answered "not allowed".
          await p.route("**/documents/review", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, reason: "not_allowed" }) }));
          await dela(p).locator("#rv-auto").click();
          await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#rv-auto-state").textContent === "On", null, { timeout: 8000 });
          g = await sett();
          ok(g.on && g.rows[1].say === "On: Dela AI reviews the document each time you save it, so the score is always current. Each review uses a Dela AI action on Lawfecta's AI (none on your own key)." && (await sql(`select auto from person_review_auto where person_id = '${att}'`))[0].auto === true,
            "the switch turned on reads \"On\", says what on means and what a review uses, and the choice is saved: " + g.rows[1].say);
          await dela(p).locator("#rv-auto").click();
          await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#rv-auto-state").textContent === "Off", null, { timeout: 8000 });
          ok((await sql(`select auto from person_review_auto where person_id = '${att}'`))[0].auto === false, "turned off again it reads \"Off\" and that is saved");
        }
        await s.ctx.close();
      }
    }

    console.log("\nAll " + passed + " checks passed");
  } finally {
    for (const r of was0) await sql(`update feature_switches set state = ${q(r.state)} where key = ${q(r.key)}; select 1`).catch(() => null);
    await sql(`delete from person_review_auto where person_id in (select id from people where bd_member_id = ${ATT}); select 1`).catch(() => null);
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
