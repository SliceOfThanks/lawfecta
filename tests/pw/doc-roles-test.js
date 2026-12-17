// Browser test of plan sections R, Y and AA: the "Roles" section of a document is one pill per role, "+ Add role"
// opens the role picker (the firm's roles, the member categories as a tree, "Type your own role"), a role is renamed
// and removed everywhere it is used, and "Reviewed by" and the owner are the same dropdown, with "People in your firm"
// for a firm with a team. Real widgets, api and database; AI stand-in (tests/pw/server.ts). The member categories and
// the firm's team are stand-ins set here (page.route), so the checks do not depend on what the test database holds.
// Needs tools/dbtest.sh, then tests/pw/server.ts.   node tests/pw/doc-roles-test.js   (BASE picks the server)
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

// The same values, whatever the order of the keys (the database gives them back in its own order)
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, q) => { o[q] = x[q]; return o; }, {}) : x));
// The member categories the picker is given: two levels, a job title on some
const TREE = { ok: true, empty: false, synced_at: "2026-12-12T08:00:08Z", max_roles: 20, tops: [
  { key: "p40", name: "Paralegal Services", title: "Paralegal", subs: [{ key: "s308", name: "Family Law", title: "Family Law" }, { key: "s309", name: "Civil Litigation", title: "Civil Litigation" }] },
  { key: "p44", name: "Law Clerk Services", title: "Law clerk", subs: [{ key: "s500", name: "Legal Research", title: "Legal Research" }] },
  { key: "p41", name: "Litigation & Trial Support", title: "Litigation & Trial Support", subs: [{ key: "s715", name: "Document Translation", title: "Translator" }, { key: "s716", name: "Courtroom Support", title: "Courtroom Support" }] },
] };
// What the stand-ins answer: fake.team (null: what the server says, a firm of one), fake.firmRole (null: the real answer)
const fake = { team: null, firmRole: null, firmAsked: [] };

async function open(browser, uid, theme) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, colorScheme: theme || "light" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    const rel = u.pathname.split("@")[1].split("/").slice(1).join("/");
    route.fulfill({ path: path.join(ROOT, rel), contentType: "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("**/api/documents/role-categories**", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(TREE) }));
  await page.route("**/api/playbooks/get?**", async (route) => {
    const res = await route.fetch(), j = await res.json();
    if (fake.team && j && j.ok !== false) j.people = { team: true, members: fake.team };
    await route.fulfill({ response: res, contentType: "application/json", body: JSON.stringify(j) });
  });
  await page.route("**/api/documents/firm/role", async (route) => {
    fake.firmAsked.push(JSON.parse(route.request().postData() || "{}").name);
    if (fake.firmRole) await route.fulfill({ contentType: "application/json", body: JSON.stringify(fake.firmRole) }); else await route.continue();
  });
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
// Step 125: a step's role, system and other facts fold into "Step info (N)". This opens it and reads them the way the
// old tags read: the role and the system alone, the rest as "Label: value", plus any tag still shown
const facts = (page, sel) => inShadow(page, (r, s) => { const c = r.querySelector(s); if (!c) return []; const b = c.querySelector(".dp-tags .dp-facts-b"); if (b && b.getAttribute("aria-expanded") !== "true") b.click();
  return [...c.querySelectorAll(".dp-tags .dp-tag")].map((x) => x.textContent).concat([...c.querySelectorAll(".dp-tags .dp-facts dt")].map((dt) => (dt.textContent === "Role" || dt.textContent === "System" ? "" : dt.textContent + ": ") + dt.nextElementSibling.textContent)); }, sel);
async function makeMember(bd, side, plan) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, 'Member ${bd}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side((select id from people where bd_member_id = ${bd}), '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}
// The "Roles" section as the page shows it
const rolesState = (page) => inShadow(page, (r) => {
  const l = r.querySelector("#role-line"); if (!l) return null;
  const box = l.querySelector(".role-add");
  return { note: l.querySelector(".role-note").textContent, top: Math.round(l.getBoundingClientRect().top),
    pills: [].map.call(l.querySelectorAll(".role-pill[data-role]"), (x) => ({ name: x.getAttribute("data-role"), text: (x.querySelector(".role-name") || {}).textContent || "", x: !!x.querySelector('button.role-x[aria-label="Remove the role ' + x.getAttribute("data-role") + '"]'), more: !!x.querySelector("button.role-more") })),
    addPill: (l.querySelector("button.role-addpill") || {}).textContent || null, oldBox: !!r.querySelector('input[aria-label="Roles"]'),
    ask: l.querySelector(".role-ask") ? { text: l.querySelector(".role-ask-t").textContent, who: [].map.call(l.querySelectorAll(".role-ask select option"), (o) => o.textContent), buttons: [].map.call(l.querySelectorAll(".role-ask button"), (b) => b.textContent) } : null,
    say: [].map.call(l.querySelectorAll(".role-say"), (x) => (x.hidden ? "" : x.textContent)).filter(Boolean),
    box: box ? { search: !!box.querySelector('input[aria-label="Search roles"]'), heads: [].map.call(box.querySelectorAll(".role-grp-h"), (x) => x.textContent),
      firm: [].map.call(box.querySelectorAll("#role-firm .role-opt"), (x) => x.querySelector("span").textContent),
      tops: [].map.call(box.querySelectorAll(".role-top"), (x) => ({ key: x.getAttribute("data-key"), name: x.querySelector(".role-top-b").textContent.replace(/^[▸▾]/, ""), bold: Number(getComputedStyle(x.querySelector(".role-top-b")).fontWeight) >= 700, open: x.querySelector(".role-top-b").getAttribute("aria-expanded") === "true",
        add: x.querySelector(".role-top-add").textContent, addOff: x.querySelector(".role-top-add").disabled, subs: [].map.call(x.querySelectorAll(".role-sub"), (b) => b.querySelector("span").textContent), indent: x.querySelector(".role-sub") ? Math.round(x.querySelector(".role-sub").getBoundingClientRect().left - x.querySelector(".role-top-b").getBoundingClientRect().left) : null })),
      none: (box.querySelector("#role-none") || {}).textContent || null, own: !!box.querySelector('input[aria-label="Type your own role"]'), tip: [].map.call(box.querySelectorAll(".role-own-grp .role-tip"), (x) => x.textContent).join("|"),
      keep: box.querySelector(".role-keep") ? { text: box.querySelector(".role-keep").textContent, on: box.querySelector(".role-keep input").checked } : null } : null };
});
// A dropdown of the page, by its label
const selectState = (page, label) => inShadow(page, (r, a) => {
  const s = [].filter.call(r.querySelectorAll("select"), (x) => x.getAttribute("aria-label") === a)[0]; if (!s) return null;
  const hint = s.parentNode.querySelector(".role-hint");
  return { picker: s.classList.contains("role-pick-s"), value: s.selectedOptions[0] ? s.selectedOptions[0].textContent : null, options: [].map.call(s.querySelectorAll("option"), (o) => o.textContent),
    plain: [].map.call(s.children, (o) => (o.tagName === "OPTION" ? o.textContent : "")).filter(Boolean),
    groups: [].map.call(s.querySelectorAll("optgroup"), (g) => ({ label: g.label, options: [].map.call(g.querySelectorAll("option"), (o) => o.textContent) })),
    hint: hint && !hint.hidden ? hint.textContent : "", box: !!s.parentNode.querySelector(".role-add"), top: Math.round(s.getBoundingClientRect().top) };
}, label);
const pick = (page, label, option) => dela(page).locator('select[aria-label="' + label + '"]').selectOption({ label: option });
// Clicks one thing inside the page (no scrolling by the test) and says where another thing was before and after
const clickStill = (page, sel, watch) => inShadow(page, (r, a) => { const w = () => Math.round(r.querySelector(a[1]).getBoundingClientRect().top); const t0 = w(); r.querySelector(a[0]).click(); return [t0, w()]; }, [sel, watch]);
const pill = (page, name) => dela(page).locator('#role-line .role-pill[data-role="' + name + '"]');

(async () => {
  const browser = await chromium.launch();
  const before = await sql("select key, state from feature_switches where key in ('document_editor_v2', 'editor_workspace', 'handoff_kit', 'document_standard', 'ai_generation', 'playbook_library', 'approved_view')");
  try {
    await sql("update feature_switches set state = 'everyone' where key in ('ai_generation', 'playbook_library', 'document_standard', 'document_editor_v2', 'editor_workspace'); update feature_switches set state = 'off' where key = 'handoff_kit'; select 1");
    await makeMember(4490, "attorney", "att_business");
    const MINE = "org_id = (select o.id from organizations o join people pe on pe.id = o.owner_person_id where pe.bd_member_id = 4490)";
    const ME = (await sql("select id from people where bd_member_id = 4490"))[0].id;
    let MARIA = "", SAM = "";

    // ---------- A draft SOP from a starter: its roles were saved as a list typed with commas ("Attorney, Paralegal") ----------
    let s = await open(browser, 4490), p = s.page;
    await click(p, "Library");
    await waitFor(p, "Document library");
    await click(p, "New document");
    await waitFor(p, "Save and continue");
    await dela(p).getByLabel("Firm size").selectOption("2-5");
    await click(p, "Save and continue");
    await dela(p).locator("summary", { hasText: "INT | Intake and conflicts" }).click();
    await dela(p).locator(".row", { hasText: "Run a conflict check" }).getByRole("button", { name: "Start" }).click();
    await waitFor(p, "About this process");
    await click(p, "Draft it with Dela AI");
    await dela(p).locator("#ew-bar").waitFor({ timeout: 30000 });
    await dela(p).locator("#role-line").waitFor({ timeout: 15000 });
    const docId = (await sql("select id from playbooks where title = 'Run a conflict check' and " + MINE + " order by created_at desc limit 1"))[0].id;
    const reopen = async (theme) => { await s.ctx.close(); s = await open(browser, 4490, theme); p = s.page; const u = new URL(p.url()); u.searchParams.set("tab", "library"); u.searchParams.set("pb", docId); await p.goto(u.toString()); await dela(p).locator("#role-line").waitFor({ timeout: 20000 }); await p.waitForTimeout(800); };
    // What the browser last kept on the server (the working copy), once the page says it is saved
    const kept = async () => {
      await dela(p).locator("#dp-status", { hasText: /^Saved / }).waitFor({ state: "attached", timeout: 15000 });
      return (await sql("select body from playbook_working where playbook_id = '" + docId + "' order by updated_at desc limit 1"))[0].body;
    };
    const shot = async (name, sel) => {
      // The section the thing sits in, so the picture shows it in its place (a passing notice is waited out first)
      for (let i = 0; i < 40 && (await inShadow(p, (r) => !!r.querySelector(".toast:not(.role-toast)"))); i++) await p.waitForTimeout(250);
      const el = dela(p).locator(sel).first();
      for (const theme of ["light", "dark"]) {
        await p.emulateMedia({ colorScheme: theme }); await p.waitForTimeout(300);
        await el.screenshot({ path: path.join(SHOTS, name + "-" + theme + ".png") });
      }
      await p.emulateMedia({ colorScheme: "light" }); await p.waitForTimeout(200);
    };
    const stored = (await sql("select v.body->'roles' roles from playbook_versions v join playbooks pb on pb.id = v.playbook_id and pb.current_version = v.version where pb.id = '" + docId + "'"))[0].roles;

    // ---------- Each role is a pill with an "x" ----------
    let st = await rolesState(p);
    ok(stored.join(", ") === "Attorney, Paralegal" && st.pills.map((x) => x.name).join("|") === "Attorney|Paralegal" && st.pills.every((x) => x.x && x.more && x.text === x.name) && !st.oldBox,
      "a document whose roles were saved as the comma list \"" + stored.join(", ") + "\" opens with one pill per role, each with an \"x\", and the comma box is gone");
    ok(st.note === "Job titles, never people's names" && st.addPill === "+ Add role" && !(await text(p)).includes("from your firm profile; roles, never names"), "the small print is \"Job titles, never people's names\" and the last pill is \"+ Add role\"");
    await shot("roles-pills", ".dp-sec:has(#role-line)");

    // ---------- "+ Add role" opens the picker ----------
    await dela(p).locator("#role-line .role-addpill").click();
    await dela(p).locator("#role-line .role-top").first().waitFor({ timeout: 8000 });
    st = await rolesState(p);
    ok(st.box && st.box.search && st.box.heads.join("|") === "Your firm's roles|Roles by kind of work|Type your own role" && st.box.own && st.box.tip === "A job title, not a person's name",
      "the picker has a search box, \"Your firm's roles\", the member categories and \"Type your own role\" with the line \"A job title, not a person's name\": " + st.box.heads.join("|"));
    ok(st.box.firm.includes("Supervising attorney") && st.box.firm.includes("Legal assistant") && !st.box.firm.includes("Paralegal"), "\"Your firm's roles\" lists the roles of the firm profile that the document does not have yet: " + st.box.firm.join(", "));
    ok(st.box.tops.map((t) => t.name).join("|") === "Paralegal Services|Law Clerk Services|Litigation & Trial Support" && st.box.tops.every((t) => t.bold && !t.open && !t.subs.length), "the top levels are bold headings, closed at first");
    ok(st.box.tops[0].add === "Added" && st.box.tops[0].addOff && st.box.tops[1].add === "+ Law clerk" && st.box.tops[2].add === "+ Add as a role", "a top level offers its job title, and one the document already has says \"Added\": " + st.box.tops.map((t) => t.add).join(" | "));
    ok(st.box.keep && st.box.keep.text === "Save this role for the firm" && st.box.keep.on, "the firm's owner sees \"Save this role for the firm\", ticked");
    await dela(p).locator('.role-top[data-key="p40"] .role-top-b').click();
    st = await rolesState(p);
    ok(st.box.tops[0].open && st.box.tops[0].subs.join("|") === "Family Law|Civil Litigation" && st.box.tops[0].indent >= 16 && !st.box.tops[1].open, "a click on a top level opens it: its sub-levels are listed under it, indented by " + st.box.tops[0].indent + "px");
    await shot("roles-picker", ".dp-sec:has(#role-line)");
    await dela(p).locator('.role-top[data-key="p40"] .role-top-b').click();
    ok(!(await rolesState(p)).box.tops[0].open, "a second click closes it");

    // The search finds a sub-level, across all levels
    await dela(p).getByLabel("Search roles").fill("translat");
    st = await rolesState(p);
    ok(st.box.tops.length === 1 && st.box.tops[0].key === "p41" && st.box.tops[0].open && st.box.tops[0].subs.join("|") === "Document Translation" && !st.box.firm.length, "the search \"translat\" finds the sub-level \"Document Translation\" and opens its top level");
    await dela(p).getByLabel("Search roles").fill("law");
    st = await rolesState(p);
    ok(st.box.tops.map((t) => t.key).join("|") === "p40|p44" && st.box.tops[0].subs.join("|") === "Family Law" && st.box.tops[0].open && !st.box.tops[1].open && st.box.firm.length === 0, "the search \"law\" finds a sub-level (its top level opens) and a top level by its name (closed): " + JSON.stringify(st.box.tops.map((t) => [t.name, t.subs])));
    await dela(p).getByLabel("Search roles").fill("zzz");
    st = await rolesState(p);
    ok(!st.box.tops.length && st.box.none === "No role matches \"zzz\". Type your own role below." && (await inShadow(p, (r) => r.querySelector("#role-none-box .role-opt span").textContent)) === "Add \"zzz\" as a role", "a search with no match says so, and offers the words as a role: " + st.box.none);
    await dela(p).getByLabel("Search roles").fill("");

    // A top level adds the general role
    let at = await clickStill(p, '.role-top[data-key="p44"] .role-top-add', "#role-line"), top0;
    await pill(p, "Law clerk").waitFor({ timeout: 8000 });
    st = await rolesState(p);
    ok(st.pills.map((x) => x.name).join("|") === "Attorney|Paralegal|Law clerk" && !st.box && Math.abs(at[1] - at[0]) <= 2, "a click on a top level adds the general role \"Law clerk\" as a pill, and the page does not jump (" + at.join(" to ") + ")");
    // A sub-level adds the specific one
    await dela(p).locator("#role-line .role-addpill").click();
    await dela(p).locator('.role-top[data-key="p40"] .role-top-b').click();
    await dela(p).locator('.role-top[data-key="p40"] .role-sub', { hasText: "Family Law" }).click();
    await pill(p, "Paralegal · Family Law").waitFor({ timeout: 8000 });
    // A sub-level with a job title of its own adds that title
    await dela(p).locator("#role-line .role-addpill").click();
    await dela(p).getByLabel("Search roles").fill("translation");
    await dela(p).locator('.role-top[data-key="p41"] .role-sub', { hasText: "Document Translation" }).click();
    await pill(p, "Translator").waitFor({ timeout: 8000 });
    // "Type your own role"
    await dela(p).locator("#role-line .role-addpill").click();
    await dela(p).getByLabel("Type your own role").fill("  Associate   attorney ");
    await dela(p).getByLabel("Type your own role").press("Enter");
    await pill(p, "Associate attorney").waitFor({ timeout: 8000 });
    st = await rolesState(p);
    ok(st.pills.map((x) => x.name).join("|") === "Attorney|Paralegal|Law clerk|Paralegal · Family Law|Translator|Associate attorney", "a sub-level adds the specific role, one with its own job title adds that title, and \"Type your own role\" adds a free role: " + st.pills.map((x) => x.name).join(", "));
    let body = await kept();
    ok(JSON.stringify(body.roles) === JSON.stringify(["Attorney", "Paralegal", "Law clerk", "Paralegal · Family Law", "Translator", "Associate attorney"])
      && canon(body.role_categories) === canon({ "Law clerk": { top: "p44" }, "Paralegal · Family Law": { top: "p40", sub: "s308" }, Translator: { top: "p41", sub: "s715" } }),
      "the saved document holds the six roles, and each role from the tree keeps its member category: " + JSON.stringify(body.role_categories));
    // An existing role is not added twice
    await dela(p).locator("#role-line .role-addpill").click();
    await dela(p).getByLabel("Type your own role").fill("law CLERK");
    await click(p, "Add");
    await p.waitForTimeout(300);
    ok((await rolesState(p)).pills.length === 6, "typing a role the document already has (in other capitals) adds nothing");
    // "Save this role for the firm" reached the firm profile
    const firmRoles = (await sql("select body->'documents'->'roles' r from firm_profiles where " + MINE))[0].r.map((x) => x.name);
    ok(firmRoles.includes("Associate attorney") && firmRoles.includes("Law clerk") && fake.firmAsked.includes("Associate attorney"), "with \"Save this role for the firm\" ticked, the new roles are in the firm profile too: " + firmRoles.join(", "));

    // ---------- The new pill is an option in a step's "Role" dropdown and a column in "Who does what" ----------
    await dela(p).locator('.dp-step[data-i="0"] .dp-det').click();
    let sel = await selectState(p, "Responsible role for step 1");
    ok(sel && ["Law clerk", "Paralegal · Family Law", "Translator", "Associate attorney"].every((r) => sel.options.includes(r)), "the new roles are options in a step's \"Role\" dropdown: " + sel.options.join(", "));
    await dela(p).locator("#ew-more").click();
    await dela(p).locator("#ew-more-menu").getByRole("menuitem", { name: "Details", exact: true }).click();
    await dela(p).locator("#raci-card").waitFor({ timeout: 8000 });
    const cols = () => inShadow(p, (r) => [].map.call(r.querySelectorAll("#raci-card thead th"), (x) => x.textContent).slice(1));
    ok((await cols()).join("|") === "Attorney|Paralegal|Law clerk|Paralegal · Family Law|Translator|Associate attorney", "and columns in \"Who does what\", in the order of the pills");

    // ---------- The pill's menu moves it left or right: the order of the columns ----------
    await pill(p, "Law clerk").locator(".role-more").click();
    let menu = await inShadow(p, (r) => [].map.call(r.querySelectorAll("#role-line .role-menu button"), (b) => b.textContent + (b.disabled ? " (off)" : "")));
    ok(menu.join("|") === "Rename|Move left|Move right", "the pill's menu has \"Rename\", \"Move left\" and \"Move right\"");
    at = await clickStill(p, "#role-line .role-menu button:nth-child(2)", "#role-line");
    await p.waitForTimeout(300);
    st = await rolesState(p);
    ok(st.pills.map((x) => x.name).slice(0, 3).join("|") === "Attorney|Law clerk|Paralegal" && (await cols()).slice(0, 3).join("|") === "Attorney|Law clerk|Paralegal" && Math.abs(at[1] - at[0]) <= 2, "\"Move left\" moves the pill and its column in \"Who does what\", with no jump");
    await pill(p, "Attorney").locator(".role-more").click();
    menu = await inShadow(p, (r) => [].map.call(r.querySelectorAll("#role-line .role-menu button"), (b) => b.textContent + (b.disabled ? " (off)" : "")));
    ok(menu.join("|") === "Rename|Move left (off)|Move right", "the first pill cannot move left");
    await p.keyboard.press("Escape");
    const menuOpen = () => inShadow(p, (r) => !!r.querySelector("#role-line .role-menu"));
    ok(!(await menuOpen()), "Escape closes the menu");
    await pill(p, "Attorney").locator(".role-more").click();
    await dela(p).locator("#role-line .role-note").click();
    ok(!(await menuOpen()), "and so does a click anywhere else");

    // ---------- "Reviewed by" is a dropdown of the roles; a firm of one has no "People in your firm" ----------
    sel = await selectState(p, "Reviewed by");
    ok(sel && sel.picker && !sel.groups.length && sel.options.join("|") === "Choose a role|Attorney|Law clerk|Paralegal|Paralegal · Family Law|Translator|Associate attorney|+ Add new role" && !(await inShadow(p, (r) => !!r.querySelector('[aria-label="Reviewed by (role)"]'))),
      "\"Reviewed by\" is a dropdown of the document's roles, then \"+ Add new role\", with no \"People in your firm\" for a firm of one: " + sel.options.join(" | "));
    await pick(p, "Reviewed by", "Paralegal");
    body = await kept();
    ok(body.quality_reviewer_role === "Paralegal" && !body.quality_reviewer_person, "picking a role saves it as the quality reviewer, with no person");
    // "+ Add new role" in the dropdown opens the same box in place, and the new role is chosen
    await pick(p, "Reviewed by", "+ Add new role");
    await dela(p).locator(".role-pick .role-add .role-top").first().waitFor({ timeout: 8000 });
    sel = await selectState(p, "Reviewed by");
    ok(sel.box && sel.value === "Paralegal", "\"+ Add new role\" opens the same box under the dropdown, in place");
    await shot("roles-reviewed-by-add", ".dp-sec:has(.role-pick)");
    await dela(p).locator(".role-pick").getByLabel("Type your own role").fill("Compliance reviewer");
    at = await clickStill(p, ".role-pick .role-own-row button", 'select[aria-label="Reviewed by"]');
    await pill(p, "Compliance reviewer").waitFor({ timeout: 8000 });
    sel = await selectState(p, "Reviewed by");
    body = await kept();
    ok(sel.value === "Compliance reviewer" && !sel.box && Math.abs(at[1] - at[0]) <= 2 && body.quality_reviewer_role === "Compliance reviewer" && body.roles.includes("Compliance reviewer"), "the new role is added to the document's roles and chosen, and the page does not jump (" + at.join(" to ") + ")");
    await pick(p, "Reviewed by", "Paralegal");

    // ---------- The owner under "Details" is the same dropdown ----------
    sel = await selectState(p, "Owner (role)");
    ok(sel && sel.picker && sel.options[sel.options.length - 1] === "+ Add new role" && sel.options.includes("Compliance reviewer") && !sel.groups.length, "the owner under \"Details\" is the same dropdown: " + sel.options.join(" | "));
    await pick(p, "Owner (role)", "Paralegal");
    body = await kept();
    ok(body.owner_role === "Paralegal", "picking the owner saves the role");

    // ---------- Renaming a pill renames the role everywhere it is used ----------
    const uses = (b, role) => ({ steps: b.steps.filter((x) => x.role === role).length, raci: b.steps.filter((x) => x.raci && x.raci[role]).length, reviewer: b.quality_reviewer_role === role, owner: b.owner_role === role, listed: b.roles.includes(role) });
    const was = uses(body, "Paralegal");
    ok(was.steps >= 1 && was.raci >= 1 && was.reviewer && was.owner, "before the rename, \"Paralegal\" does steps, is in the chart, is the quality reviewer and the owner: " + JSON.stringify(was));
    await pill(p, "Paralegal").locator(".role-name").click();
    await dela(p).getByLabel("New name for the role Paralegal").fill("Attorney");
    await dela(p).getByLabel("New name for the role Paralegal").press("Enter");
    st = await rolesState(p);
    ok(st.say.join("") === "\"Attorney\" is already a role in this document. Choose another name." && st.pills.some((x) => x.name === "Paralegal"), "a name another role already has is refused in plain words: " + st.say.join(""));
    await dela(p).getByLabel("New name for the role Paralegal").fill("Senior paralegal");
    top0 = (await rolesState(p)).top;
    await dela(p).getByLabel("New name for the role Paralegal").press("Enter");
    await pill(p, "Senior paralegal").waitFor({ timeout: 8000 });
    st = await rolesState(p);
    body = await kept();
    const now = uses(body, "Senior paralegal"), gone = uses(body, "Paralegal");
    ok(st.pills.map((x) => x.name).join("|") === "Attorney|Law clerk|Senior paralegal|Paralegal · Family Law|Translator|Associate attorney|Compliance reviewer" && Math.abs(st.top - top0) <= 2, "the pill reads \"Senior paralegal\", in the same place, with no jump");
    ok(canon(now) === canon(was) && !gone.steps && !gone.raci && !gone.reviewer && !gone.owner && !gone.listed && !JSON.stringify(body).includes("\"Paralegal\""), "the saved document uses \"Senior paralegal\" in every step, chart cell, the quality reviewer and the owner, and \"Paralegal\" nowhere: " + JSON.stringify(now));
    ok((await selectState(p, "Reviewed by")).value === "Senior paralegal" && (await selectState(p, "Owner (role)")).value === "Senior paralegal" && (await cols())[2] === "Senior paralegal", "and so do \"Reviewed by\", the owner and the chart on the page");
    await pill(p, "Senior paralegal").locator(".role-name").click();
    await dela(p).getByLabel("New name for the role Senior paralegal").press("Escape");
    ok((await rolesState(p)).pills[2].name === "Senior paralegal" && !(await inShadow(p, (r) => !!r.querySelector(".role-rename"))), "Escape leaves the name as it was");

    // ---------- "x" on a role nothing uses removes it at once, with "Undo" ----------
    await pill(p, "Translator").locator(".role-x").click();
    await p.waitForTimeout(300);
    st = await rolesState(p);
    let toast = await inShadow(p, (r) => { const t = r.querySelector(".role-toast"); return t ? { text: t.querySelector("span").textContent, undo: !!t.querySelector("button") && t.querySelector("button").textContent } : null; });
    ok(!st.pills.some((x) => x.name === "Translator") && !st.ask && toast && toast.text === "\"Translator\" was removed." && toast.undo === "Undo", "\"x\" on a role nothing uses removes it at once and offers \"Undo\"");
    await dela(p).locator(".role-toast button").click();
    await pill(p, "Translator").waitFor({ timeout: 8000 });
    body = await kept();
    ok((await rolesState(p)).pills[4].name === "Translator" && canon(body.role_categories.Translator) === canon({ top: "p41", sub: "s715" }), "\"Undo\" puts it back in its place, with its member category");

    // ---------- "x" on a role that is used asks who takes its work ----------
    const nSteps = body.steps.filter((x) => x.role === "Senior paralegal" || (x.raci && x.raci["Senior paralegal"])).length;
    await pill(p, "Senior paralegal").locator(".role-x").click();
    st = await rolesState(p);
    const want = nSteps + " steps, the owner and the quality reviewer use this role. Choose who does them now.";
    ok(st.ask && st.ask.text === "Remove \"Senior paralegal\"? " + want && st.pills.some((x) => x.name === "Senior paralegal"), "\"x\" on a role that is used asks first: " + (st.ask || {}).text);
    ok(st.ask.who.join("|") === "Attorney|Law clerk|Paralegal · Family Law|Translator|Associate attorney|Compliance reviewer" && st.ask.buttons.join("|") === "Move and remove|Cancel", "with a dropdown of the other roles, \"Move and remove\" and \"Cancel\"");
    await shot("roles-remove-ask", ".dp-sec:has(#role-line)");
    await click(p, "Cancel");
    st = await rolesState(p);
    ok(!st.ask && st.pills.some((x) => x.name === "Senior paralegal"), "\"Cancel\" changes nothing");
    await pill(p, "Senior paralegal").locator(".role-x").click();
    await dela(p).getByLabel("Who does this work now").selectOption({ label: "Law clerk" });
    await click(p, "Move and remove");
    await p.waitForTimeout(400);
    st = await rolesState(p);
    body = await kept();
    const moved = uses(body, "Law clerk"), left = uses(body, "Senior paralegal");
    ok(!st.pills.some((x) => x.name === "Senior paralegal") && moved.steps === was.steps && moved.reviewer && moved.owner && !left.steps && !left.raci && !left.listed && !JSON.stringify(body).includes("Senior paralegal"),
      "\"Move and remove\" takes the role off and gives its steps, the owner and the quality reviewer to \"Law clerk\": " + JSON.stringify(moved));
    toast = await inShadow(p, (r) => (r.querySelector(".role-toast span") || {}).textContent);
    ok(toast === "\"Senior paralegal\" was removed. \"Law clerk\" does that work now.", "and says so: " + toast);
    ok((await cols()).indexOf("Senior paralegal") < 0 && (await cols()).length === st.pills.length, "the chart has no column for the removed role");

    // ---------- A firm with a team: "People in your firm" ----------
    // Two real people join the firm (a save keeps a person only when they are on the firm's team); the list the page
    // is given says who holds which role of the firm profile
    const ORG = (await sql("select org_id from playbooks where id = '" + docId + "'"))[0].org_id;
    await sql(`insert into people (bd_member_id, display_name, email) values (4491, 'Maria Lopez', '4491@test.invalid'), (4492, 'Sam Reed', '4492@test.invalid') on conflict (bd_member_id) do nothing;
      insert into org_members (org_id, person_id, member_role) select '${ORG}', id, case when bd_member_id = 4492 then 'manager' else 'member' end from people where bd_member_id in (4491, 4492) on conflict do nothing; select 1`);
    MARIA = (await sql("select id from people where bd_member_id = 4491"))[0].id; SAM = (await sql("select id from people where bd_member_id = 4492"))[0].id;
    fake.team = [{ person_id: ME, name: "Member 4490", member_role: "owner", roles: ["Attorney"] }, { person_id: MARIA, name: "Maria Lopez", member_role: "member", roles: ["Supervising attorney"] }, { person_id: SAM, name: "Sam Reed", member_role: "manager", roles: [] }];
    await reopen();
    sel = await selectState(p, "Reviewed by");
    ok(sel.groups.length === 1 && sel.groups[0].label === "People in your firm" && sel.groups[0].options.join("|") === "Member 4490 · Attorney|Maria Lopez · Supervising attorney|Sam Reed" && sel.value === "Law clerk",
      "for a firm with a team, \"Reviewed by\" lists \"People in your firm\" by name with their role: " + sel.groups[0].options.join(" | "));
    await pick(p, "Reviewed by", "Maria Lopez · Supervising attorney");
    await pill(p, "Supervising attorney").waitFor({ timeout: 8000 });
    sel = await selectState(p, "Reviewed by");
    body = await kept();
    ok(sel.value === "Maria Lopez · Supervising attorney" && body.quality_reviewer_person === MARIA && body.quality_reviewer_role === "Supervising attorney" && body.roles.includes("Supervising attorney"),
      "picking a person shows the name, and saves the person's id and the role (the role joins the document's roles)");
    ok(!JSON.stringify(body).includes("Maria Lopez"), "the saved document holds the person's id, never the name");
    await shot("roles-reviewed-by-person", ".dp-sec:has(.role-pick)");
    // A person with no role of their own in the firm profile keeps the role that is chosen
    await pick(p, "Reviewed by", "Sam Reed");
    sel = await selectState(p, "Reviewed by");
    body = await kept();
    ok(sel.value === "Sam Reed · Supervising attorney" && body.quality_reviewer_person === SAM && body.quality_reviewer_role === "Supervising attorney", "a person with no role of their own keeps the role already chosen: " + sel.value);
    // Picking a role again takes the person off
    await pick(p, "Reviewed by", "Attorney");
    body = await kept();
    ok(body.quality_reviewer_role === "Attorney" && !body.quality_reviewer_person, "picking a role alone takes the person off");
    await pick(p, "Reviewed by", "Maria Lopez · Supervising attorney");
    // The owner under "Details" lists people too
    await dela(p).locator("#ew-more").click();
    await dela(p).locator("#ew-more-menu").getByRole("menuitem", { name: "Details", exact: true }).click();
    await dela(p).locator("#raci-card").waitFor({ timeout: 8000 });
    sel = await selectState(p, "Owner (role)");
    ok(sel.groups.length === 1 && sel.groups[0].options.includes("Sam Reed"), "the owner under \"Details\" lists the firm's people too");
    await pick(p, "Owner (role)", "Sam Reed");
    sel = await selectState(p, "Owner (role)");
    body = await kept();
    ok(sel.value === "Sam Reed · Law clerk" && body.owner_person === SAM && body.owner_role === "Law clerk" && body.quality_reviewer_person === MARIA, "picking a person as the owner saves owner_person beside the role: " + sel.value);
    // The owner of the firm sees "Save this role for the firm"; a plain refusal is shown in plain words
    fake.firmRole = { ok: false, reason: "firm_profile_first" };
    await dela(p).locator("#role-line .role-addpill").click();
    await dela(p).locator("#role-line .role-top").first().waitFor({ timeout: 8000 });
    ok(((await rolesState(p)).box.keep || {}).on === true, "the firm's owner, in a team, sees \"Save this role for the firm\"");
    await dela(p).getByLabel("Type your own role").fill("Docket clerk");
    await click(p, "Add");
    await pill(p, "Docket clerk").waitFor({ timeout: 8000 });
    await waitFor(p, "not saved for the firm");
    toast = await inShadow(p, (r) => (r.querySelector(".toast.bad") || {}).textContent);
    ok(toast === "\"Docket clerk\" was added to this document, but not saved for the firm. Save your firm profile first. Then a role can be saved for the firm.", "when the firm profile refuses, the role stays in the document and the reason is in plain words: " + toast);
    fake.firmRole = null;
    await kept();

    // ---------- The same dropdown in a step's "Details", on a decision card and on a time rule (plan R, V, AA) ----------
    const topOf = (q) => inShadow(p, (r, a) => Math.round(r.querySelector(a).getBoundingClientRect().top), q);
    // "+ Add new role" from one of those dropdowns: the box opens in place, the role is typed, and the thing stays where it was
    const addFrom = async (label, host, name) => {
      await pick(p, label, "+ Add new role");
      const box = dela(p).locator(host + " .role-add");
      await box.waitFor({ timeout: 8000 });
      if (await box.locator(".role-keep input").count()) await box.locator(".role-keep input").uncheck();
      await box.getByLabel("Type your own role").fill(name);
      await box.getByRole("button", { name: "Add", exact: true }).scrollIntoViewIfNeeded();
      const t0 = await topOf(host);
      await inShadow(p, (r, a) => [].filter.call(r.querySelectorAll(a + " .role-add button"), (b) => b.textContent === "Add")[0].click(), host);
      await pill(p, name).waitFor({ timeout: 8000 });
      return [t0, await topOf(host)];
    };
    const S1 = '.dp-step[data-i="0"]';
    await dela(p).locator(S1 + " .dp-det").click();
    sel = await selectState(p, "Responsible role for step 1");
    ok(sel.picker && sel.options[0] === "Choose" && sel.options[sel.options.length - 1] === "+ Add new role" && sel.groups.length === 1 && sel.groups[0].label === "People in your firm" && sel.groups[0].options.includes("Maria Lopez · Supervising attorney"),
      "a step's \"Role\" under \"Details\" is the same dropdown, with \"People in your firm\" and \"+ Add new role\": " + sel.options.join(" | "));
    await pick(p, "Responsible role for step 1", "Attorney");
    body = await kept();
    ok(body.steps[0].role === "Attorney" && !body.steps[0].person && (await facts(p, S1)).includes("Attorney"), "choosing a role saves it on the step, with no person, and the step's tag follows at once");
    at = await addFrom("Responsible role for step 1", S1, "Intake clerk");
    sel = await selectState(p, "Responsible role for step 1");
    body = await kept();
    ok(Math.abs(at[1] - at[0]) <= 2 && sel.value === "Intake clerk" && body.steps[0].role === "Intake clerk" && body.roles.includes("Intake clerk") && await dela(p).locator(S1 + " .dp-details").count() === 1,
      "\"+ Add new role\" from a step adds the role, chooses it for the step, keeps \"Details\" open, and the page does not jump (" + at.join(" to ") + ")");
    ok((await cols()).includes("Intake clerk"), "and \"Who does what\" has a column for it");
    await pick(p, "Responsible role for step 1", "Maria Lopez · Supervising attorney");
    sel = await selectState(p, "Responsible role for step 1");
    body = await kept();
    ok(sel.value === "Maria Lopez · Supervising attorney" && body.steps[0].person === MARIA && body.steps[0].role === "Supervising attorney", "picking a person for a step saves \"person\" (the id) beside the role: " + sel.value);
    await dela(p).locator(S1 + " .dp-details").getByRole("button", { name: "Done", exact: true }).click();
    ok((await facts(p, S1)).includes("Maria Lopez · Supervising attorney"), "inside the firm the step's tag reads \"Maria Lopez · Supervising attorney\"");
    await shot("roles-step-details-picker", S1);
    // A decision card
    if (!(await dela(p).locator("#dp-rows-decisions .dp-dec").count())) await dela(p).locator("#dp-rows-decisions .dp-row-add").first().click();
    const D1 = '#dp-rows-decisions .dp-dec[data-i="0"]';
    await dela(p).locator(D1).waitFor({ timeout: 8000 });
    await dela(p).locator(D1).scrollIntoViewIfNeeded();
    sel = await selectState(p, "Escalate to, decision 1");
    ok(sel.picker && sel.options[0] === "Choose a role" && sel.options[sel.options.length - 1] === "+ Add new role" && sel.groups.length === 1 && sel.options.includes("Intake clerk"), "\"Escalate to\" on a decision card is the same dropdown: " + sel.options.join(" | "));
    at = await addFrom("Escalate to, decision 1", D1, "Risk partner");
    await pick(p, "Escalate to, decision 1", "Sam Reed");
    sel = await selectState(p, "Escalate to, decision 1");
    body = await kept();
    ok(Math.abs(at[1] - at[0]) <= 2 && sel.value === "Sam Reed · Risk partner" && body.decisions[0].escalate_to === "Risk partner" && body.decisions[0].escalate_person === SAM && body.roles.includes("Risk partner"),
      "a new role added from the decision is chosen there with no jump (" + at.join(" to ") + "), and picking a person saves \"escalate_person\": " + sel.value);
    await shot("roles-decision-picker", D1);
    // A time rule
    await dela(p).locator("#tr-add").click();
    const trN = await dela(p).locator("#tr-list .tr-card").count(), TR = "#tr-list .tr-card:nth-of-type(" + trN + ")", who = "Who, time rule " + trN;
    await dela(p).locator(TR).scrollIntoViewIfNeeded();
    await dela(p).locator('[aria-label="Do this, time rule ' + trN + '"]').fill("Calendar the hearing.");
    sel = await selectState(p, who);
    ok(sel.picker && sel.options[0] === "Choose a role" && sel.options[sel.options.length - 1] === "+ Add new role" && sel.groups.length === 1 && sel.options.includes("Risk partner"), "\"Who\" on a time rule is the same dropdown: " + sel.options.join(" | "));
    at = await addFrom(who, TR, "Docketing clerk");
    ok(await dela(p).locator("#tr-list .tr-card").count() === trN && (await selectState(p, who)).value === "Docketing clerk", "a new role added from the time rule is chosen there");
    await pick(p, who, "Sam Reed");
    sel = await selectState(p, who);
    body = await kept();
    const rule = body.time_rules.filter((x) => x.do === "Calendar the hearing.")[0] || {};
    ok(Math.abs(at[1] - at[0]) <= 2 && sel.value === "Sam Reed · Docketing clerk" && rule.who === "Docketing clerk" && rule.who_person === SAM,
      "with no jump (" + at.join(" to ") + "), and picking a person saves \"who_person\": " + sel.value);
    ok(!JSON.stringify(body).includes("Sam Reed") && !JSON.stringify(body).includes("Maria Lopez"), "the saved document holds ids only, never a name");
    await shot("roles-time-rule-picker", TR);
    ok(["Intake clerk", "Risk partner", "Docketing clerk"].every((x) => body.roles.includes(x)) && (await cols()).slice(-3).join("|") === "Intake clerk|Risk partner|Docketing clerk", "the three new roles are in the one list, and the chart's last columns: " + (await cols()).slice(-3).join("|"));

    // ---------- A role added under "Roles" at the top is in the dropdowns lower down at once, with no reload ----------
    await dela(p).locator("#role-line").scrollIntoViewIfNeeded();
    await dela(p).locator("#role-line .role-addpill").click();
    const topBox = dela(p).locator("#role-line .role-add");
    await topBox.waitFor({ timeout: 8000 });
    if (await topBox.locator(".role-keep input").count()) await topBox.locator(".role-keep input").uncheck();
    await topBox.getByLabel("Type your own role").fill("Court runner");
    await topBox.getByLabel("Type your own role").press("Enter");
    await pill(p, "Court runner").waitFor({ timeout: 8000 });
    const esc = await selectState(p, "Escalate to, decision 1"), whoSel = await selectState(p, who);
    ok(esc.options.includes("Court runner") && esc.value === "Sam Reed · Risk partner", "a role added with \"+ Add role\" under \"Roles\" is in \"Escalate to\" straight away, and the choice made there is kept: " + esc.options.join(" | "));
    ok(whoSel.options.includes("Court runner") && whoSel.value === "Sam Reed · Docketing clerk", "and in a time rule's \"Who\": " + whoSel.options.join(" | "));
    await pick(p, "Escalate to, decision 1", "Court runner");
    await pick(p, who, "Court runner");
    body = await kept();
    ok(body.decisions[0].escalate_to === "Court runner" && !body.decisions[0].escalate_person && (body.time_rules.filter((x) => x.do === "Calendar the hearing.")[0] || {}).who === "Court runner" && body.roles.includes("Court runner"),
      "the new role can be chosen in both, and is saved there: " + JSON.stringify([body.decisions[0].escalate_to, (body.time_rules.filter((x) => x.do === "Calendar the hearing.")[0] || {}).who]));
    // Back to the choices made before, for the checks that follow
    await pick(p, "Escalate to, decision 1", "Risk partner"); await pick(p, "Escalate to, decision 1", "Sam Reed");
    await pick(p, who, "Docketing clerk"); await pick(p, who, "Sam Reed");
    ok((await selectState(p, "Escalate to, decision 1")).value === "Sam Reed · Risk partner" && (await selectState(p, who)).value === "Sam Reed · Docketing clerk", "and the earlier choices can be made again");
    await kept();

    // ---------- A person who is no longer on the team: the role alone, with "Pick a person" ----------
    await sql("update org_members set status = 'removed' where org_id = '" + ORG + "' and person_id = '" + MARIA + "'; select 1");
    fake.team = fake.team.filter((m) => m.person_id !== MARIA);
    await reopen();
    sel = await selectState(p, "Reviewed by");
    ok(sel.value === "Supervising attorney" && sel.hint === "Pick a person" && !sel.options.some((o) => o.includes("Maria")), "a reviewer who left the team shows as the role alone, with \"Pick a person\": " + sel.value + " / " + sel.hint);

    // ---------- Someone who is not the firm's owner or a manager has no "Save this role for the firm" ----------
    fake.team = [{ person_id: MARIA, name: "Maria Lopez", member_role: "owner", roles: ["Supervising attorney"] }, { person_id: ME, name: "Member 4490", member_role: "member", roles: [] }];
    fake.firmAsked.length = 0;
    await reopen();
    await dela(p).locator("#role-line .role-addpill").click();
    await dela(p).locator("#role-line .role-top").first().waitFor({ timeout: 8000 });
    st = await rolesState(p);
    ok(st.box && st.box.keep === null && !(await text(p)).includes("Save this role for the firm"), "someone who is not the owner or a manager does not see \"Save this role for the firm\"");
    await dela(p).getByLabel("Type your own role").fill("Records clerk");
    await click(p, "Add");
    await pill(p, "Records clerk").waitFor({ timeout: 8000 });
    await kept();
    ok(!fake.firmAsked.length, "and their new role goes to the document only: the firm profile is not asked");
    fake.team = null;

    // ---------- The limit: a 21st role is refused in plain words ----------
    await reopen();
    let n = (await rolesState(p)).pills.length;
    await dela(p).locator("#role-line .role-addpill").click();
    await dela(p).locator("#role-line .role-keep input").uncheck();
    await dela(p).locator("#role-line .role-add").getByRole("button", { name: "Close" }).click();
    for (let i = n + 1; i <= TREE.max_roles; i++) {
      await dela(p).locator("#role-line .role-addpill").click();
      await dela(p).getByLabel("Type your own role").fill("Extra role " + i);
      await dela(p).getByLabel("Type your own role").press("Enter");
      await pill(p, "Extra role " + i).waitFor({ timeout: 8000 });
    }
    st = await rolesState(p);
    ok(st.pills.length === TREE.max_roles, "the document holds " + st.pills.length + " roles");
    await dela(p).locator("#role-line .role-addpill").click();
    await dela(p).locator("#role-line .role-top").first().waitFor({ timeout: 8000 });
    st = await rolesState(p);
    const full = "This document has " + TREE.max_roles + " roles, the most a document can hold. Remove one before you add another.";
    ok(st.say.join("") === full && st.box.keep && st.box.keep.on === false, "at the limit the box says so at once (and \"Save this role for the firm\" stayed unticked): " + st.say.join(""));
    await dela(p).getByLabel("Type your own role").fill("One too many");
    await dela(p).getByLabel("Type your own role").press("Enter");
    await p.waitForTimeout(300);
    await dela(p).locator('.role-top[data-key="p41"] .role-top-add').click();
    await p.waitForTimeout(300);
    st = await rolesState(p);
    ok(st.pills.length === TREE.max_roles && !st.pills.some((x) => x.name === "One too many") && st.say.join("") === full && st.box, "a 21st role, typed or picked, is refused with the plain line and nothing is added");
    await shot("roles-limit", ".dp-sec:has(#role-line)");
    await dela(p).locator("#role-line .role-add").getByRole("button", { name: "Close" }).click();
    body = await kept();
    ok(body.roles.length === TREE.max_roles && !(await sql("select body->'documents'->'roles' r from firm_profiles where " + MINE))[0].r.some((x) => /^Extra role/.test(x.name)), "the saved document holds " + TREE.max_roles + " roles, and none of the unticked ones went to the firm profile");

    // ---------- Saving a version keeps it all ----------
    const v0 = (await sql("select current_version v from playbooks where id = '" + docId + "'"))[0].v;
    await dela(p).locator("#dp-save").click();
    for (let i = 0; i < 60 && (await sql("select current_version v from playbooks where id = '" + docId + "'"))[0].v === v0; i++) await p.waitForTimeout(250);
    const ver = (await sql("select v.body from playbook_versions v join playbooks pb on pb.id = v.playbook_id and pb.current_version = v.version where pb.id = '" + docId + "'"))[0].body;
    ok(ver.roles.length === TREE.max_roles && ver.role_categories["Paralegal · Family Law"].sub === "s308" && ver.quality_reviewer_role === "Supervising attorney" && ver.owner_role === "Law clerk" && ver.owner_person === SAM,
      "the saved version holds the roles, their categories, the quality reviewer and the owner with the person");

    // ---------- Reading (not editing): the roles are quiet pills, and a person shows beside the role inside the firm ----------
    // An approved version in use opens for reading (the "approved_view" switch), until "Edit" starts a new draft
    await sql("update feature_switches set state = 'everyone' where key = 'approved_view'; update playbooks set status = 'approved', approved_version = current_version where id = '" + docId + "'; select 1");
    fake.team = [{ person_id: ME, name: "Member 4490", member_role: "owner", roles: ["Attorney"] }, { person_id: SAM, name: "Sam Reed", member_role: "manager", roles: [] }];
    await reopen();
    const read = await inShadow(p, (r) => { const l = r.querySelector("#role-line"), pills = [].slice.call(l.querySelectorAll(".role-pill"));
      return { ro: !!r.querySelector(".dp-page.ro"), pills: pills.map((x) => x.textContent), allRo: pills.every((x) => x.classList.contains("ro")), buttons: l.querySelectorAll("button, input, select").length, note: !!l.querySelector(".role-note"),
        bg: pills.length ? getComputedStyle(pills[0]).backgroundColor : "", ink: pills.length ? getComputedStyle(pills[0]).color : "", sentence: [].some.call(r.querySelectorAll(".dp-page p.dp-t"), (x) => x.textContent === pills.map((y) => y.textContent).join(", ")),
        dec: (r.querySelector('#dp-rows-decisions .dp-dec[data-i="0"] .dp-dec-read') || {}).textContent || "",
        who: [].map.call(r.querySelectorAll(".tr-read .tr-marks .dp-tag"), (x) => x.textContent), selects: r.querySelectorAll(".dp-page select").length }; });
    ok(read.ro && read.pills.length === TREE.max_roles && read.allRo && read.buttons === 0 && !read.note && !read.sentence && read.selects === 0, "someone who reads sees one quiet pill per role, with nothing to click and no comma sentence: " + read.pills.slice(0, 4).join(" | "));
    ok(read.dec.includes("Escalate to: Sam Reed · Risk partner."), "a decision reads \"Escalate to: Sam Reed · Risk partner.\" inside the firm: " + read.dec);
    ok(read.who.includes("Sam Reed · Docketing clerk"), "a time rule's mark reads \"Sam Reed · Docketing clerk\": " + read.who.join(" | "));
    read.step = await facts(p, '.dp-step[data-i="0"]');
    ok(read.step.includes("Supervising attorney") && !read.step.some((x) => x.includes("Maria")), "a step whose person left the team reads as the role alone: " + read.step.join(" | "));
    await shot("roles-read-pills", ".dp-sec:has(#role-line)");
    console.log("\nALL " + passed + " DOCUMENT ROLE CHECKS PASSED");
  } finally {
    for (const b of before) await sql("update feature_switches set state = '" + b.state + "' where key = '" + b.key + "'; select 1");
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
