// Browser test of step 148 (docs/briefs/step-148-community-programs.md): My Programs and program tools. The admin
// page "Programs" (create a program, headings, tools, a tool on another site refused, enroll by hand, the history);
// "Learning" and "My Programs" in Community (the empty state, a program's card, the program page with "Go to course"
// and its tools, a tool open inside Dela AI, the fallback when it does not show); "My tools" on the freelancer's Work
// page; what a member who is not enrolled and an attorney see; the switch off; and every new screen at a phone's width.
// Needs tools/dbtest.sh, then tests/pw/server.ts.   BASE=http://127.0.0.1:8794 node tests/pw/community-programs-test.js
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
// The tool pages live on the Lawfecta website. Here a stand-in answers for that host, so nothing leaves this machine.
const SITE = "https://www.lawfecta.co";
const seen = [];
let hang = false;
async function open(browser, uid, extra, size, widget) {
  const ctx = await browser.newContext({ viewport: size || { width: 1400, height: 950 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route(SITE + "/**", (route) => {
    seen.push(route.request().url());
    if (hang) return; // never answered: the frame stays empty, as when the page is slow or stopped
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Tool</title><body style='font-family:sans-serif;padding:24px'><h1 id='tool-h'>Tool page on the Lawfecta website</h1><p>" + new URL(route.request().url()).pathname + "</p></body>" });
  });
  await page.goto(`${BASE}/page/${widget || "DELA-App"}?uid=${uid}&plan=` + (extra || ""));
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const shot = (pg, name) => pg.screenshot({ path: path.join(SHOTS, "148-" + name + ".png") });
const toast = async (pg, words) => { await dela(pg).getByText(words).first().waitFor({ timeout: 10000 }); };
const ATT = 4880, FL = 4881, FL2 = 4882, TEAM = 4883;
const SW = ["profiles", "talent_search", "new_layout", "community", "community_hub", "community_programs", "master_pages", "flex_gigs"];
const TAG = "Prg" + Date.now();
const NAME = `Paratechnologist Program ${TAG}`;
const learning = async (pg) => { await dela(pg).locator("#hb-nav button", { hasText: "Learning" }).click(); await dela(pg).locator("#pg-h").waitFor(); };
// Nothing on the page reaches past the screen's right edge (the row of links scrolls sideways by design)
const wide = (pg, sel) => pg.evaluate((s) => { const r = document.querySelector(".dela-host").shadowRoot; const vw = document.documentElement.clientWidth;
  const bad = [...r.querySelectorAll(s)].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && !e.closest(".hb-nav, .hb-spacetabs, .scroll") && (b.right > vw + 1 || b.left < -1); }).map((e) => e.tagName + "." + e.className + ":" + Math.round(e.getBoundingClientRect().right));
  return { vw, page: document.documentElement.scrollWidth, bad: bad.slice(0, 5) }; }, sel);

(async () => {
  const browser = await chromium.launch();
  let was = null, wasSet = null;
  try {
    was = await sql("select key, state from feature_switches where key in ('" + SW.join("','") + "')");
    wasSet = await sql("select key, value::text as value from settings where key in ('site.url', 'programs.tool_load_seconds')");
    await sql("update feature_switches set state = 'everyone' where key in ('" + SW.join("','") + "'); select 1");
    await sql(`update settings set value = '"${SITE}"'::jsonb where key = 'site.url'; update settings set value = '3'::jsonb where key = 'programs.tool_load_seconds';
      insert into people (bd_member_id, display_name, email) values (${ATT}, 'Alex Morgan', '${ATT}@test.invalid'), (${FL}, 'Jordan Mills', '${FL}@test.invalid'), (${FL2}, 'Riley Frost', '${FL2}@test.invalid'), (${TEAM}, 'Lawfecta Team', '${TEAM}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${TEAM}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL2}), 'freelancer', 'fl_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${ATT}, ${FL}, ${FL2}, ${TEAM}]) x where not exists (select 1 from access_list where bd_member_id = x and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'support' from people where bd_member_id = ${TEAM} and not exists (select 1 from staff_roles s where s.person_id = people.id);
      insert into member_profiles (person_id, side, body, missing, score) select id, 'attorney', '{"first_name":"Alex","last_name":"Morgan","firm_name":"Morgan Legal"}', '{}', 100 from people where bd_member_id = ${ATT} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Jordan","last_name":"Mills"}', '{}', 100 from people where bd_member_id = ${FL} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Riley","last_name":"Frost"}', '{}', 100 from people where bd_member_id = ${FL2} on conflict do nothing;
      update program_enrollments set active = false where person_id in (select id from people where bd_member_id in (${ATT}, ${FL}, ${FL2}));
      select 1`);

    // ---------- The switch off: the site looks as it does now ----------
    await sql("update feature_switches set state = 'off' where key = 'community_programs'; select 1");
    let s = await open(browser, FL, "&tab=community"), p = s.page;
    await dela(p).locator("#hb-nav").waitFor();
    let st = await sr(p, `return [...r.querySelectorAll("#hb-nav button")].map((x) => x.textContent).join("|")`);
    ok(st === "Overview|Discussions|Articles|Events", "with the switch off Community's row of links is unchanged: " + st);
    await s.ctx.close();
    s = await open(browser, FL, "&tab=work"); p = s.page;
    await dela(p).locator("h1", { hasText: "Work" }).waitFor();
    await p.waitForTimeout(400);
    ok(await dela(p).locator("#pg-mt, #pg-mt-bar, #pg-panel").count() === 0, "and the Work page has no \"My tools\" button and no trace of it");
    await s.ctx.close();
    s = await open(browser, FL, "&tab=community&program=11111111-1111-4111-8111-111111111111"); p = s.page;
    await dela(p).locator("#hb-nav").waitFor();
    ok(await dela(p).locator("#pg-h, #pg-gone, #pg-back").count() === 0 && await dela(p).locator("#hb-welcome").count() === 1, "a program link with the switch off lands on the Community overview");
    await s.ctx.close();
    await sql("update feature_switches set state = 'everyone' where key = 'community_programs'; select 1");

    // ---------- The Lawfecta Team: the admin page "Programs" ----------
    s = await open(browser, TEAM, "&tab=programs", null, "DELA-Admin"); p = s.page;
    await dela(p).locator("#pga-new").waitFor({ timeout: 20000 });
    st = await sr(p, `return { h: r.querySelector("h1").textContent.trim(), menu: [...r.querySelectorAll("button, a")].some((x) => x.textContent.trim() === "Programs"), look: r.querySelector("#pga-look h2").textContent, hook: r.querySelector("#pga-hook").textContent, heights: r.querySelector("#pga-heights").textContent }`);
    ok(/^Programs/.test(st.h) && st.menu, "the admin page \"Programs\" opens and is in the menu");
    ok(st.look === "Purchases to look at" && /Purchases from the website: Off/.test(st.hook) && /Heights Platform: Off/.test(st.heights), "it shows the list to look at, and both connections as off: " + st.hook + " / " + st.heights);
    await dela(p).locator("#pga-add").click();
    await toast(p, "Write a name of 2 to 80 letters.");
    await dela(p).locator("#pga-new-name").fill(NAME);
    await dela(p).locator("#pga-add").click();
    await dela(p).locator("#pga-form").waitFor();
    ok(await dela(p).getByText("The program is created and not published yet.").count() === 1, "a new program opens, not published yet");
    await dela(p).locator("#pga-summary").fill("Course lessons and the tools that go with them, for freelancers who serve law firms.");
    await dela(p).locator("#pga-product").fill(`${TAG}-41`);
    await dela(p).locator("#pga-course-id").fill("course-77");
    await dela(p).locator("#pga-course-url").fill("http://courses.example/para");
    await dela(p).locator("#pga-save").click();
    await toast(p, "The course link must start with https://");
    await dela(p).locator("#pga-course-url").fill("https://courses.example/para");
    await dela(p).locator("#pga-published").check();
    await dela(p).locator("#pga-save").click();
    await toast(p, "Program saved.");
    await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#pga-published").checked);
    await p.waitForTimeout(400);
    st = await sr(p, `return { aud: [...r.querySelectorAll("#pga-aud option")].map((x) => x.textContent).join("|"), refund: [...r.querySelectorAll("#pga-refund option")].map((x) => x.textContent).join("|"), cur: r.querySelector("#pga-refund").value, pub: r.querySelector("#pga-published").checked }`);
    ok(st.aud === "Freelancers and agencies|Attorneys|Both" && st.refund === "Keep access|Remove access" && st.cur === "keep" && st.pub, "the form offers who it is for and the refund rule, \"Keep access\" first: " + JSON.stringify(st));
    for (const g of ["Client onboarding", "Delivery"]) { await dela(p).locator("#pga-g-new").fill(g); await dela(p).locator("#pga-g-add").click(); await dela(p).locator(`#pga-groups tr[data-group="${g}"]`).waitFor(); }
    const addTool = async (title, line, page, group) => {
      await dela(p).locator("#pga-t-title").fill(title); await dela(p).locator("#pga-t-line").fill(line); await dela(p).locator("#pga-t-path").fill(page);
      await dela(p).locator("#pga-t-group").selectOption({ label: group });
      await dela(p).locator("#pga-t-add").click();
    };
    await addTool("Bad tool", "On another site", "https://evil.example/tool", "Delivery");
    await toast(p, "The page must be on www.lawfecta.co.");
    await addTool("Bad tool", "A script link", "javascript:alert(1)", "Delivery");
    await p.waitForTimeout(300);
    ok(await dela(p).locator('#pga-tools tr[data-tool="Bad tool"]').count() === 0, "a tool on another site and a javascript: link are refused, with the website's name in the message");
    await addTool("Intake workflow builder", "Map a firm's intake steps and hand them over.", SITE + "/tools/intake-builder", "Client onboarding");
    await dela(p).locator('#pga-tools tr[data-tool="Intake workflow builder"]').waitFor();
    await addTool("Handoff checklist", "What to give the attorney at the end of a task.", "/tools/handoff-checklist", "Delivery");
    await dela(p).locator('#pga-tools tr[data-tool="Handoff checklist"]').waitFor();
    await addTool("Draft tool", "Not ready yet.", "/tools/draft", "Delivery");
    await dela(p).locator('#pga-tools tr[data-tool="Draft tool"]').waitFor();
    await dela(p).locator('#pga-tools tr[data-tool="Draft tool"] button', { hasText: "Hide" }).click();
    await toast(p, "The tool is hidden.");
    await dela(p).locator('#pga-tools tr[data-tool="Draft tool"] button', { hasText: "Show" }).waitFor();
    st = await sr(p, `return [...r.querySelectorAll("#pga-tools-table tbody tr")].map((x) => x.getAttribute("data-tool") + "=" + x.querySelector("td:nth-child(3) input").value).join("|")`);
    ok(st === "Intake workflow builder=/tools/intake-builder|Handoff checklist=/tools/handoff-checklist|Draft tool=/tools/draft", "three tools, each kept as a path on the website, in heading order: " + st);
    // Enroll by hand, by website member number (signing in refreshed the member's name and email from the website)
    const who = (await sql(`select email, display_name as name from people where bd_member_id = ${FL}`))[0], EM = who.email;
    await dela(p).locator("#pga-e-who").fill(String(FL));
    await dela(p).locator("#pga-e-add").click();
    await toast(p, "Write a note first");
    await dela(p).locator("#pga-e-who").fill("nobody-here@test.invalid"); await dela(p).locator("#pga-e-note").fill("Paid by invoice 12");
    await dela(p).locator("#pga-e-add").click();
    await toast(p, "No member has that email or website member number");
    await dela(p).locator("#pga-e-who").fill(EM.toUpperCase());
    await dela(p).locator("#pga-e-add").click();
    await toast(p, "Member enrolled.");
    await dela(p).locator(`#pga-e-table tr[data-member="${EM}"]`).waitFor();
    st = await sr(p, `const t = r.querySelector("#pga-e-table tbody tr"); return { row: t.textContent, heads: [...r.querySelectorAll("#pga-e-table th")].map((x) => x.textContent).join(","), hist: r.querySelector("#pga-h-table tbody tr").textContent }`);
    ok(st.row.includes(who.name) && st.row.includes("website member " + FL) && /Enrolled/.test(st.row) && /By hand/.test(st.row) && /Heights: not sent/.test(st.row) && st.heads === "Member,State,How and when,Heights,", "the enrollment shows who, the state, how it came about and \"Heights: not sent\": " + st.row);
    ok(st.hist.includes(who.name) && /Enrolled/.test(st.hist) && /By hand/.test(st.hist) && /Paid by invoice 12/.test(st.hist), "and the history has the record with the note and who did it");
    await shot(p, "1-admin-program");
    // Remove, then enroll again: the history grows, nothing is changed
    await dela(p).locator(`#pga-e-table tr[data-member="${EM}"] input`).fill("Removed by mistake test");
    await dela(p).locator(`#pga-e-table tr[data-member="${EM}"] button`, { hasText: "Remove" }).click();
    await toast(p, "Member removed.");
    await dela(p).locator(`#pga-e-table tr[data-member="${EM}"] button`, { hasText: "Enroll again" }).waitFor();
    await dela(p).locator(`#pga-e-table tr[data-member="${EM}"] input`).fill("Back in after the test");
    await dela(p).locator(`#pga-e-table tr[data-member="${EM}"] button`, { hasText: "Enroll again" }).click();
    await toast(p, "Member enrolled again.");
    await dela(p).locator(`#pga-e-table tr[data-member="${EM}"] button`, { hasText: "Remove" }).waitFor();
    ok(await dela(p).locator("#pga-h-table tbody tr").count() === 3, "remove and enroll again leave three records in the history");
    await dela(p).locator("#pga-back").click();
    await dela(p).locator(`#pga-table tr[data-program="${NAME}"]`).waitFor();
    st = await sr(p, `return r.querySelector('#pga-table tr[data-program="' + a + '"]').textContent`, NAME);
    ok(/Published/.test(st) && /Freelancers and agencies/.test(st) && st.includes(`${TAG}-41`), "the list shows the program, published, who it is for and its digital product id: " + st);
    await shot(p, "2-admin-list");
    await s.ctx.close();
    const PID = (await sql(`select id from programs where name = '${NAME}'`))[0].id;
    const TID = (await sql(`select id from program_tools where program_id = '${PID}' and title = 'Intake workflow builder'`))[0].id;

    // ---------- A freelancer who is not enrolled ----------
    s = await open(browser, FL2, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav").waitFor();
    st = await sr(p, `return [...r.querySelectorAll("#hb-nav button")].map((x) => x.textContent).join("|")`);
    ok(st === "Overview|Discussions|Articles|Learning|Events", "\"Learning\" is in Community's row of links: " + st);
    await learning(p);
    await dela(p).locator("#pg-empty").waitFor();
    st = await sr(p, `return { h: r.querySelector("#pg-h").textContent, e: r.querySelector("#pg-empty").textContent, tabs: r.querySelectorAll("#hb-learn-tabs").length, sel: r.querySelector('#hb-nav button[aria-selected="true"]').textContent }`);
    ok(st.h === "My Programs" && /You are not enrolled in a program yet/.test(st.e) && st.sel === "Learning", "a member with no program sees a calm empty state under \"My Programs\"");
    ok(st.tabs === 0, "with one section in Learning there is no second row of buttons");
    ok(!(await sr(p, `return r.querySelector("#community-page").textContent`)).includes(TAG), "and nothing of a program they are not in");
    await shot(p, "3-empty");
    await s.ctx.close();
    s = await open(browser, FL2, `&tab=community&program=${PID}`); p = s.page;
    await dela(p).locator("#pg-gone").waitFor();
    st = await sr(p, `return r.querySelector("#community-page").textContent`);
    ok(/This is not open to you, or it is not there any more\./.test(st) && !st.includes("Intake workflow builder") && !st.includes(TAG), "a link to a program they are not in shows a plain \"not open to you\" and nothing of the program");
    ok(await dela(p).locator("iframe").count() === 0, "and no frame");
    await s.ctx.close();
    s = await open(browser, FL2, "&tab=work"); p = s.page;
    await dela(p).locator("h1", { hasText: "Work" }).waitFor();
    await p.waitForTimeout(500);
    ok(await dela(p).locator("#pg-mt").count() === 0, "a freelancer with no program has no \"My tools\" button on the Work page");
    await s.ctx.close();

    // ---------- The enrolled freelancer ----------
    s = await open(browser, FL, "&tab=community"); p = s.page;
    await learning(p);
    await dela(p).locator(`.pg-card[data-program="${PID}"]`).waitFor();
    st = await sr(p, `const c = r.querySelector(".pg-card"); return { text: c.textContent, n: r.querySelectorAll(".pg-card").length, btn: c.querySelector("button").textContent }`);
    ok(st.n === 1 && st.text.includes(NAME) && /Course on Heights · 2 tools/.test(st.text) && /Enrolled/.test(st.text) && st.btn === "Open program space", "My Programs shows the program's card: the course, 2 tools (the hidden one is not counted), \"Enrolled\"");
    await shot(p, "4-my-programs");
    await dela(p).locator(".pg-card button", { hasText: "Open program space" }).click();
    await dela(p).locator("#pg-name").waitFor();
    st = await sr(p, `return { name: r.querySelector("#pg-name").textContent, parts: [...r.querySelectorAll("#pg-parts button")].map((x) => x.textContent + ":" + x.getAttribute("aria-selected")).join("|"), groups: [...r.querySelectorAll("#pg-part .pg-grp")].map((x) => x.textContent).join("|"), tools: [...r.querySelectorAll(".pg-tool")].map((x) => x.querySelector("strong").textContent + ">" + x.querySelector("button").textContent).join("|"), all: r.querySelector("#community-page").textContent, back: r.querySelector("#pg-back").textContent }`);
    ok(st.name === NAME && st.parts === "Course:false|Tools:true" && st.back === "‹ My Programs", "the program page: its name, \"Course\" and \"Tools\", and the way back");
    ok(st.groups === "Client onboarding|Delivery" && st.tools === "Intake workflow builder>Open tool|Handoff checklist>Open tool", "the tools sit under the Team's headings, each with \"Open tool\": " + st.tools);
    ok(!st.all.includes("Draft tool") && !st.all.includes("/tools/"), "a hidden tool is not shown, and no tool address is on the page");
    await shot(p, "5-program-tools");
    await dela(p).locator('#pg-parts button[data-part="course"]').click();
    await dela(p).locator("#pg-course-go").waitFor();
    st = await sr(p, `const el = r.querySelector("#pg-course-go"); return { t: el.textContent, href: el.getAttribute("href"), target: el.target, rel: el.rel }`);
    ok(st.t === "Go to course" && st.href === "https://courses.example/para" && st.target === "_blank" && /noopener/.test(st.rel), "\"Go to course\" opens the program's course link in a new tab");
    await shot(p, "6-program-course");
    await dela(p).locator('#pg-parts button[data-part="tools"]').click();
    seen.length = 0;
    await dela(p).locator('.pg-tool[data-tool="' + TID + '"] button').click();
    await dela(p).locator("#pg-tool-name").waitFor();
    await dela(p).locator("iframe.pg-if.on").waitFor({ timeout: 10000 });
    st = await sr(p, `const f = r.querySelector("iframe.pg-if"), t = r.querySelector("#pg-tool-tab"); return { name: r.querySelector("#pg-tool-name").textContent, sub: r.querySelector(".pg-head .hb-sub").textContent, src: f.src, back: r.querySelector("#pg-tool-back").textContent, tab: t.textContent, href: t.href, target: t.target, menu: r.querySelectorAll(".nl-item").length, nav: r.querySelectorAll("#hb-nav button").length }`);
    ok(st.name === "Intake workflow builder" && st.sub === NAME + " · Tool" && st.back === "‹ Back to the program", "the tool opens inside Dela AI with its name and \"Back to the program\"");
    ok(st.src === SITE + "/tools/intake-builder" && seen.includes(SITE + "/tools/intake-builder"), "the frame shows the page on the Lawfecta website: " + st.src);
    ok(st.tab === "Open in a new tab" && st.href === SITE + "/tools/intake-builder" && st.target === "_blank", "\"Open in a new tab\" is at the top right and points at the same page");
    ok(st.menu > 3 && st.nav === 5, "the left menu and Community's row of links stay on screen");
    const frame = p.frames().find((f) => f.url() === SITE + "/tools/intake-builder");
    ok(frame && (await frame.locator("#tool-h").textContent()) === "Tool page on the Lawfecta website", "and the page inside the frame is the website's own");
    await shot(p, "7-tool-open");
    await dela(p).locator("#pg-tool-back").click();
    await dela(p).locator("#pg-name").waitFor();
    ok(await dela(p).locator(".pg-tool").count() === 2, "\"Back to the program\" returns to the program's tools");
    // The frame does not show: a clear fallback
    hang = true;
    await dela(p).locator(".pg-tool button").nth(1).click();
    await dela(p).locator(".pg-fall").waitFor({ timeout: 10000 });
    st = await sr(p, `const f = r.querySelector(".pg-fall"); return { t: f.textContent, a: f.querySelector("a").textContent, href: f.querySelector("a").href, frames: r.querySelectorAll("iframe").length, top: !!r.querySelector("#pg-tool-tab") }`);
    ok(/This tool did not open here/.test(st.t) && st.a === "Open in a new tab" && st.href === SITE + "/tools/handoff-checklist" && st.frames === 0 && st.top, "when the tool does not show in time, a clear message offers \"Open in a new tab\": " + st.t);
    await shot(p, "8-tool-fallback");
    hang = false;
    await dela(p).locator(".pg-fall button", { hasText: "Try again" }).click();
    await dela(p).locator("iframe.pg-if.on").waitFor({ timeout: 10000 });
    ok(true, "and \"Try again\" loads it");
    // A click on "Learning" in the row goes back to the list
    await dela(p).locator("#hb-nav button", { hasText: "Learning" }).click();
    await dela(p).locator(".pg-card").waitFor();
    ok(await dela(p).locator("#pg-h").count() === 1, "\"Learning\" in the row of links goes back to My Programs");
    await s.ctx.close();
    // The notice's link opens the program
    s = await open(browser, FL, `&tab=community&program=${PID}`); p = s.page;
    await dela(p).locator("#pg-name").waitFor();
    ok((await dela(p).locator("#pg-name").textContent()) === NAME, "the link in the enrollment notice opens the program");
    const note = await sql(`select title, link from notifications where person_id = (select id from people where bd_member_id = ${FL}) and link like '%program=${PID}' order by created_at desc limit 1`);
    ok(note.length === 1 && note[0].link === `/dela?tab=community&program=${PID}`, "and the member got that notice when they were enrolled: " + JSON.stringify(note));
    await s.ctx.close();

    // ---------- "My tools" on the freelancer's Work page ----------
    s = await open(browser, FL, "&tab=work"); p = s.page;
    await dela(p).locator("#pg-mt").waitFor();
    st = await sr(p, `const b = r.querySelector("#pg-mt").getBoundingClientRect(), h = r.querySelector("h1").getBoundingClientRect(), m = r.querySelector("main") || r.querySelector(".dela"); r.querySelector("h1").setAttribute("data-kept", "1"); return { t: r.querySelector("#pg-mt").textContent, right: b.left > h.left + 300, top: Math.abs(b.top - h.top) < 60, menu: r.querySelectorAll(".nl-item").length }`);
    ok(st.t === "My tools" && st.right && st.top, "\"My tools\" is at the top right of the Work page: " + JSON.stringify(st));
    const menuBefore = st.menu;
    await shot(p, "9-work-button");
    await dela(p).locator("#pg-mt").click();
    await dela(p).locator("#pg-panel .pg-t").first().waitFor();
    st = await sr(p, `const q = r.querySelector("#pg-panel"); return { head: q.querySelector(".pg-panel-h").textContent, grp: [...q.querySelectorAll(".pg-grp")].map((x) => x.textContent).join("|"), tools: [...q.querySelectorAll(".pg-t[data-tool] strong")].map((x) => x.textContent).join("|"), all: q.querySelector("#pg-panel-all").textContent, text: q.textContent }`);
    ok(/My tools/.test(st.head) && /From your programs/.test(st.head) && st.grp === NAME && st.tools === "Intake workflow builder|Handoff checklist" && st.all === "See all in My Programs", "the panel lists the tools of the member's programs: " + st.tools);
    ok(!st.text.includes("Draft tool") && !st.text.includes("/tools/"), "without the hidden tool and without addresses");
    await shot(p, "10-work-panel");
    await dela(p).locator("#pg-panel .pg-t[data-tool] button").first().click();
    await dela(p).locator("#pg-panel iframe.pg-if.on").waitFor({ timeout: 10000 });
    st = await sr(p, `const q = r.querySelector("#pg-panel"); return { name: q.querySelector("#pg-panel-tool").textContent, src: q.querySelector("iframe").src, tab: q.querySelector("#pg-panel-tab").textContent, kept: !!r.querySelector('h1[data-kept="1"]'), h1: r.querySelector("h1").textContent, menu: r.querySelectorAll(".nl-item").length, w: q.getBoundingClientRect().width, vw: document.documentElement.clientWidth }`);
    ok(st.name === "Intake workflow builder" && st.src === SITE + "/tools/intake-builder" && st.tab === "Open in a new tab", "\"Open\" shows the tool in the panel, with \"Open in a new tab\"");
    ok(st.kept && /^Work/.test(st.h1) && st.w < st.vw - 300, "the Work page underneath is the same page, not redrawn, and still shows beside the tool");
    ok(st.menu === menuBefore, "and the left menu did not change");
    await shot(p, "11-work-tool");
    await dela(p).locator("#pg-panel-back").click();
    await dela(p).locator("#pg-panel .pg-t[data-tool]").first().waitFor();
    await p.keyboard.press("Escape");
    await dela(p).locator("#pg-panel").waitFor({ state: "detached" });
    ok(await dela(p).locator('h1[data-kept="1"]').count() === 1, "Escape closes the panel and the member is where they were");
    await dela(p).locator("#pg-mt").click();
    await dela(p).locator("#pg-panel-all").click();
    await dela(p).locator("#pg-h").waitFor();
    ok(await dela(p).locator("#pg-panel").count() === 0 && await dela(p).locator(".pg-card").count() === 1, "\"See all in My Programs\" goes to Community, Learning");
    await s.ctx.close();

    // ---------- The attorney: never the freelancer's program or tools ----------
    s = await open(browser, ATT, `&tab=community&program=${PID}`); p = s.page;
    await dela(p).locator("#pg-gone").waitFor();
    st = await sr(p, `return r.querySelector("#community-page").textContent`);
    ok(/This is not open to you/.test(st) && !st.includes("Intake workflow builder") && !st.includes(TAG), "an attorney with the program's link sees nothing of it");
    await dela(p).locator("#pg-back").click();
    await dela(p).locator("#pg-empty").waitFor();
    ok(true, "and the attorney's own My Programs is the empty state");
    await s.ctx.close();
    for (const t of ["projects", "home"]) {
      s = await open(browser, ATT, "&tab=" + t); p = s.page;
      await p.waitForTimeout(700);
      ok(await dela(p).locator("#pg-mt, #pg-panel").count() === 0, "the attorney has no \"My tools\" on " + t);
      await s.ctx.close();
    }
    // Even an attorney who has a program of their own gets no "My tools" on project screens (it is on the freelancer's Work screens only)
    await sql(`select dela_program_enroll_set((select id from programs where name = '${NAME}'), (select id from people where bd_member_id = ${ATT}), true, 'hand', 'Wrong side on purpose', (select id from people where bd_member_id = ${TEAM}), null); select 1`);
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await learning(p);
    await dela(p).locator("#pg-empty").waitFor();
    ok(true, "an attorney enrolled by mistake in a freelancer program still sees none of it");
    await s.ctx.close();

    // ---------- A phone's width (390 px): nothing reaches past the screen ----------
    const PHONE = { width: 390, height: 800 };
    s = await open(browser, FL, "&tab=community", PHONE); p = s.page;
    await learning(p);
    await dela(p).locator(".pg-card").waitFor();
    let w = await wide(p, "#community-page *");
    ok(w.page <= w.vw + 1 && !w.bad.length, "My Programs fits a phone: " + JSON.stringify(w));
    await shot(p, "12-phone-list");
    await dela(p).locator(".pg-card button").click();
    await dela(p).locator(".pg-tool").first().waitFor();
    w = await wide(p, "#community-page *");
    ok(w.page <= w.vw + 1 && !w.bad.length, "the program page fits a phone: " + JSON.stringify(w));
    await shot(p, "13-phone-program");
    await dela(p).locator('#pg-parts button[data-part="course"]').click();
    w = await wide(p, "#community-page *");
    ok(w.page <= w.vw + 1 && !w.bad.length, "the course part fits a phone: " + JSON.stringify(w));
    await dela(p).locator('#pg-parts button[data-part="tools"]').click();
    await dela(p).locator(".pg-tool button").first().click();
    await dela(p).locator("iframe.pg-if.on").waitFor({ timeout: 10000 });
    w = await wide(p, "#community-page *");
    ok(w.page <= w.vw + 1 && !w.bad.length, "a tool open inside Dela AI fits a phone: " + JSON.stringify(w));
    await shot(p, "14-phone-tool");
    await s.ctx.close();
    s = await open(browser, FL2, "&tab=community", PHONE); p = s.page;
    await learning(p);
    await dela(p).locator("#pg-empty").waitFor();
    w = await wide(p, "#community-page *");
    ok(w.page <= w.vw + 1 && !w.bad.length, "the empty state fits a phone: " + JSON.stringify(w));
    await s.ctx.close();
    s = await open(browser, FL, "&tab=work", PHONE); p = s.page;
    await dela(p).locator("#pg-mt").waitFor();
    w = await wide(p, "#pg-mt-bar, #pg-mt-bar *");
    ok(w.page <= w.vw + 1 && !w.bad.length, "the \"My tools\" button fits a phone: " + JSON.stringify(w));
    await dela(p).locator("#pg-mt").click();
    await dela(p).locator("#pg-panel .pg-t[data-tool]").first().waitFor();
    w = await wide(p, "#pg-panel, #pg-panel *");
    ok(w.page <= w.vw + 1 && !w.bad.length, "the \"My tools\" panel fits a phone: " + JSON.stringify(w));
    await shot(p, "15-phone-panel");
    await dela(p).locator("#pg-panel .pg-t[data-tool] button").first().click();
    await dela(p).locator("#pg-panel iframe.pg-if.on").waitFor({ timeout: 10000 });
    w = await wide(p, "#pg-panel, #pg-panel *");
    ok(w.page <= w.vw + 1 && !w.bad.length, "a tool open in the panel fits a phone: " + JSON.stringify(w));
    await shot(p, "16-phone-panel-tool");
    await s.ctx.close();
    s = await open(browser, TEAM, "&tab=programs", PHONE, "DELA-Admin"); p = s.page;
    await dela(p).locator(`#pga-table tr[data-program="${NAME}"]`).waitFor({ timeout: 20000 });
    ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 391, "the admin list of programs has no sideways scroll on a phone");
    await dela(p).locator(`#pga-table tr[data-program="${NAME}"] button`).click();
    await dela(p).locator("#pga-form").waitFor();
    ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 391, "nor has the admin page of one program");
    await shot(p, "17-phone-admin");
    await s.ctx.close();
    console.log("community programs browser tests passed:", passed);
  } finally {
    if (was) for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    if (wasSet) for (const w of wasSet) await sql(`update settings set value = '${w.value.replace(/'/g, "''")}'::jsonb where key = '${w.key}'; select 1`);
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
