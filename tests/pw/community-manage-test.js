// Browser test of step 145 (docs/briefs/step-145-community-manage.md): Community discussions, managed. A label on a
// new discussion and the label filter; an image added, shown and removed; a reply to a reply, two levels deep, folded
// when long; the Lawfecta Team's Pin, Close discussion, Reopen and Remove image; the admin page "Discussions" with its
// actions and the label list; and every Community screen at a phone's width.
// Needs tools/dbtest.sh, then tests/pw/server.ts on port 8787.   node tests/pw/community-manage-test.js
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
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
async function open(browser, uid, extra, size, widget) {
  const ctx = await browser.newContext({ viewport: size || { width: 1400, height: 950 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto(`${BASE}/page/${widget || "DELA-App"}?uid=${uid}&plan=` + (extra || ""));
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const shot = (pg, name) => pg.screenshot({ path: path.join(SHOTS, "145-" + name + ".png") });
const toast = async (pg, words) => { await dela(pg).getByText(words).first().waitFor({ timeout: 10000 }); };
const ATT = 4850, FL = 4851, FL2 = 4852, TEAM = 4853;
const SW = ["profiles", "talent_search", "new_layout", "community", "community_hub", "master_pages", "hide_last_names", "client_details_allowed"];
const TAG = "Mng" + Date.now();
const thread = async (pg, title) => { await dela(pg).locator(".hb-title", { hasText: title }).first().click(); await dela(pg).locator("#hb-thread #hb-t-title").waitFor(); };
const shut = async (pg) => { await dela(pg).locator("#hb-t-close").click(); await dela(pg).locator("#hb-thread").waitFor({ state: "detached" }); };

(async () => {
  const browser = await chromium.launch();
  let was = null;
  try {
    was = await sql("select key, state from feature_switches where key in ('" + SW.join("','") + "')");
    await sql("update feature_switches set state = 'everyone' where key in ('" + SW.join("','") + "'); select 1");
    await sql(`insert into people (bd_member_id, display_name, email) values (${ATT}, 'Alex Morgan', '${ATT}@test.invalid'), (${FL}, 'Jordan Mills', '${FL}@test.invalid'), (${FL2}, 'Riley Frost', '${FL2}@test.invalid'), (${TEAM}, 'Tess Team', '${TEAM}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${TEAM}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL2}), 'freelancer', 'fl_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${ATT}, ${FL}, ${FL2}, ${TEAM}]) x where not exists (select 1 from access_list where bd_member_id = x and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'support' from people where bd_member_id = ${TEAM} and not exists (select 1 from staff_roles s where s.person_id = people.id);
      insert into member_profiles (person_id, side, body, missing, score) select id, 'attorney', '{"first_name":"Alex","last_name":"Morgan","firm_name":"Morgan Legal"}', '{}', 100 from people where bd_member_id = ${ATT} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Jordan","last_name":"Mills"}', '{}', 100 from people where bd_member_id = ${FL} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Riley","last_name":"Frost"}', '{}', 100 from people where bd_member_id = ${FL2} on conflict do nothing;
      update community_labels set hidden = false where name in ('Delegation', 'Using Lawfecta');
      update community_topics set pinned_at = null where board = 'everyone';
      select 1`);
    const T = `Briefing checklist ${TAG}`, T2 = `A newer question ${TAG}`;

    // ---------- The attorney: a label and an image on a new discussion ----------
    let s = await open(browser, ATT, "&tab=community"), p = s.page;
    await dela(p).locator("#hb-nav button", { hasText: "Discussions" }).click();
    await dela(p).locator("#hb-new").click();
    await dela(p).locator("#hb-compose").waitFor();
    let st = await sr(p, `var m = r.querySelector("#hb-compose"); return { labels: [...m.querySelectorAll("#hb-c-label option")].map((o) => o.textContent), add: m.querySelector("#hb-c-img-add").textContent, sure: m.querySelector(".hb-sure").textContent, ticked: m.querySelector("#hb-c-img-ok").checked, hint: m.querySelector("#hb-c-imgs .muted").textContent }`);
    ok(st.labels[0] === "No label" && st.labels.includes("Delegation") && st.labels.includes("Using Lawfecta") && st.labels.length >= 9, "the composer offers \"No label\" and the label list: " + st.labels.length);
    ok(st.add === "Add image" && /This image shows no client or sensitive data/.test(st.sure) && !st.ticked && /JPG or PNG, up to 3 images, 5 MB each/.test(st.hint), "\"Add image\" with its notice, an unticked box and the limits from settings: " + st.hint);
    await dela(p).locator("#hb-c-img-add").click();
    ok(/Tick the box first/.test(await sr(p, `return r.querySelector("#hb-c-imgs .hb-msg").textContent`)), "without the tick no image is taken");
    await dela(p).locator("#hb-c-img-ok").check();
    await dela(p).locator("#hb-compose .hb-file").setInputFiles({ name: "notes.png", mimeType: "image/png", buffer: Buffer.from("this is not a picture at all") });
    await dela(p).locator("#hb-c-imgs .hb-msg", { hasText: "Choose a JPG or PNG image." }).waitFor();
    ok(true, "a file that is no picture is refused, whatever its name says");
    await dela(p).locator("#hb-compose .hb-file").setInputFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
    ok((await sr(p, `return r.querySelectorAll("#hb-compose .hb-thumb").length`)) === 0, "a PDF is refused in the page");
    await dela(p).locator("#hb-compose .hb-file").setInputFiles({ name: "example.png", mimeType: "image/png", buffer: PNG });
    await dela(p).locator("#hb-compose .hb-thumb img").waitFor();
    await dela(p).locator("#hb-c-label").selectOption({ label: "Delegation" });
    await dela(p).locator("#hb-c-title").fill(T);
    await dela(p).locator("#hb-c-text").fill("Here is the checklist we use. See the example.");
    await shot(p, "1-compose");
    await dela(p).locator("#hb-c-post").click();
    await dela(p).locator("#hb-thread #hb-t-title").waitFor();
    st = await sr(p, `var m = r.querySelector("#hb-thread"); var im = m.querySelector(".hb-post.first .hb-img img"); return { label: (m.querySelector("#hb-t-label") || {}).textContent, img: !!im, src: im ? im.src : "", link: im ? im.closest("a").target : "", rm: [...m.querySelectorAll(".hb-post.first .hb-img button")].map((b) => b.textContent).join(",") }`);
    ok(st.label === "Delegation", "the discussion carries its label");
    ok(st.img && /community\//.test(st.src) && st.link === "_blank" && st.rm === "Remove image", "its image shows, opens larger in a new tab, and its owner can remove it");
    await p.waitForFunction(() => { const im = document.querySelector(".dela-host").shadowRoot.querySelector("#hb-thread .hb-img img"); return im && im.complete && im.naturalWidth > 0; });
    ok(true, "the image loads from private storage through its link");
    const T1 = (await sql(`select id from community_topics where title = '${T}'`))[0].id;
    ok((await sql(`select count(*)::int n from community_images where topic_id = '${T1}' and status = 'open'`))[0].n === 1, "one image is on the post");
    // The author edits the words (so there is earlier wording for the admin page)
    await dela(p).locator("#hb-thread .hb-post.first .hb-acts button", { hasText: "Edit" }).click();
    ok((await sr(p, `return r.querySelector("#hb-e-label").selectedOptions[0].textContent`)) === "Delegation", "editing shows the label, to change it");
    await dela(p).locator("#hb-thread .hb-post.first textarea.hb-e-text").fill("Here is the checklist we use.");
    await dela(p).locator("#hb-thread .hb-post.first button", { hasText: "Save changes" }).click();
    await toast(p, "Discussion saved.");
    await s.ctx.close();

    // ---------- Freelancers: a reply, replies to it, two levels, the name of the member answered ----------
    s = await open(browser, FL, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav button", { hasText: "Discussions" }).click();
    await thread(p, T);
    await dela(p).locator("#hb-reply").fill("First level reply.");
    await dela(p).locator("#hb-reply-send").click();
    await dela(p).locator("#hb-thread .hb-post[data-reply]").waitFor();
    await s.ctx.close();
    s = await open(browser, FL2, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav button", { hasText: "Discussions" }).click();
    await thread(p, T);
    await dela(p).locator("#hb-thread .hb-post[data-reply] .hb-a-reply").first().click();
    st = await sr(p, `var b = r.querySelector("#hb-thread .hb-replybox"); return { to: b.querySelector(".hb-meta").textContent, note: b.querySelector(".hb-callout").textContent, add: !!b.querySelector("#hb-r-img-add") }`);
    ok(/^Replying to Jordan/.test(st.to) && /confidential client information/.test(st.note) && st.add, "\"Reply\" under a reply opens a box there: " + st.to);
    await dela(p).locator("#hb-thread .hb-replybox textarea").fill("Second level, by Riley.");
    await dela(p).locator("#hb-thread .hb-replybox .hb-r-send").click();
    await dela(p).locator("#hb-thread .hb-kids .hb-post").waitFor();
    st = await sr(p, `var k = r.querySelector("#hb-thread .hb-kids"); return { n: k.querySelectorAll(".hb-post").length, text: k.querySelector(".hb-body").textContent, under: k.closest(".hb-post").querySelector(".hb-body").textContent, h: r.querySelector("#hb-replies-h").textContent }`);
    ok(st.n === 1 && st.text === "Second level, by Riley." && st.under === "First level reply." && st.h === "2 replies", "the answer sits under the reply it answers, and both count as replies");
    await s.ctx.close();
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav button", { hasText: "Discussions" }).click();
    await thread(p, T);
    await dela(p).locator("#hb-thread .hb-kids .hb-post .hb-a-reply").click();
    await dela(p).locator("#hb-thread .hb-replybox textarea").fill("Answering Riley.");
    await dela(p).locator("#hb-thread .hb-replybox .hb-r-send").click();
    await dela(p).locator("#hb-thread .hb-kids .hb-to").waitFor();
    st = await sr(p, `var k = r.querySelectorAll("#hb-thread .hb-kids"); return { branches: k.length, n: k[0].querySelectorAll(".hb-post").length, deeper: k[0].querySelectorAll(".hb-kids").length, to: k[0].querySelector(".hb-to").textContent.trim() }`);
    ok(st.branches === 1 && st.n === 2 && st.deeper === 0 && st.to === "@Riley F.", "a reply to a nested reply stays on the second level and names the member answered as an attorney may see them: " + st.to);
    await dela(p).locator("#hb-thread > .modal-body > .hb-post[data-reply] > .hb-acts .hb-a-reply").click();
    await dela(p).locator("#hb-thread .hb-replybox textarea").fill("A third one in the branch.");
    await dela(p).locator("#hb-thread .hb-replybox .hb-r-send").click();
    await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelectorAll("#hb-thread .hb-kids .hb-post").length === 3);
    ok(true, "the branch you answered in stays open");
    await shot(p, "2-nested");
    await shut(p);
    // A newer discussion, so pinning has something to jump over
    await dela(p).locator("#hb-new").click();
    await dela(p).locator("#hb-c-title").fill(T2);
    await dela(p).locator("#hb-c-text").fill("Posted later.");
    await dela(p).locator("#hb-c-post").click();
    await dela(p).locator("#hb-thread #hb-t-title").waitFor();
    await shut(p);
    await p.waitForFunction((t) => [...document.querySelector(".dela-host").shadowRoot.querySelectorAll("#hb-results .hb-title")].some((b) => b.textContent === t), T2);
    // The label filter
    st = await sr(p, `return [...r.querySelectorAll("#hb-results .hb-title")].map((b) => b.textContent)`);
    ok(st.indexOf(T2) < st.indexOf(T) && st.indexOf(T2) >= 0, "the newer discussion is above the older one");
    await dela(p).locator("#hb-label").selectOption({ label: "Delegation" });
    await p.waitForFunction((t) => { const x = [...document.querySelector(".dela-host").shadowRoot.querySelectorAll("#hb-results .hb-title")].map((b) => b.textContent); return x.includes(t[0]) && !x.includes(t[1]); }, [T, T2]);
    ok(/Delegation/.test(await sr(p, `return r.querySelector("#hb-results .hb-row .hb-meta").textContent`)), "the label filter shows the labelled discussion only, with its label on the row");
    await dela(p).locator("#hb-label").selectOption({ label: "Using Lawfecta" });
    await dela(p).locator("#hb-results", { hasText: "No discussions match this view." }).waitFor();
    ok(true, "a label nobody used shows nothing");
    await dela(p).locator("#hb-label").selectOption("");
    await s.ctx.close();

    // A reader who did not write in the branch finds it folded
    s = await open(browser, FL, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav button", { hasText: "Discussions" }).click();
    await thread(p, T);
    st = await sr(p, `var k = r.querySelector("#hb-thread .hb-kids"); return { posts: k.querySelectorAll(".hb-post").length, more: (k.querySelector(".hb-more") || {}).textContent }`);
    ok(st.posts === 0 && st.more === "Show 3 replies", "a branch of three is folded: " + st.more);
    await dela(p).locator("#hb-thread .hb-more").click();
    ok((await sr(p, `return r.querySelectorAll("#hb-thread .hb-kids .hb-post").length`)) === 3, "and opens on a click");
    await s.ctx.close();

    // ---------- The Lawfecta Team in Community: pin, remove an image, close ----------
    s = await open(browser, TEAM, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav button", { hasText: "Discussions" }).click();
    await thread(p, T);
    st = await sr(p, `return [...r.querySelectorAll("#hb-thread .hb-post.first .hb-acts button")].map((b) => b.textContent).join(",")`);
    ok(st === "Reply,Pin,Close discussion,Change label,Move,Remove", "the Team's actions on a discussion: " + st);
    await dela(p).locator("#hb-m-pin").click();
    await dela(p).locator("#hb-t-pinned").waitFor();
    ok((await sr(p, `return r.querySelector("#hb-m-pin").textContent`)) === "Unpin", "pinned, and the button now reads Unpin");
    await dela(p).locator("#hb-thread .hb-post.first .hb-img button", { hasText: "Remove image" }).click();
    await dela(p).locator("#hb-thread .hb-post.first .hb-tools button", { hasText: "Remove this image" }).click();
    await toast(p, "Write the reason first");
    await dela(p).locator("#hb-thread .hb-post.first .hb-tools input").fill("Shows a client name");
    await dela(p).locator("#hb-thread .hb-post.first .hb-tools button", { hasText: "Remove this image" }).click();
    await toast(p, "Image removed. Its owner was told why.");
    await p.waitForFunction(() => !document.querySelector(".dela-host").shadowRoot.querySelector("#hb-thread .hb-post.first .hb-img"));
    ok((await sql(`select status, removed_reason from community_images where topic_id = '${T1}'`))[0].status === "removed", "the Team removes one image with a reason, and the post stays");
    await dela(p).locator("#hb-m-close").click();
    await dela(p).locator("#hb-thread .hb-post.first .hb-tools input").fill("Answered, and drifting off topic");
    await dela(p).locator("#hb-thread .hb-post.first .hb-tools button", { hasText: "Close this discussion" }).click();
    await dela(p).locator("#hb-t-closed").waitFor();
    st = await sr(p, `var m = r.querySelector("#hb-thread"); return { note: m.querySelector("#hb-t-closed").textContent, tag: !!m.querySelector("#hb-t-closed-tag"), box: !!m.querySelector("#hb-reply"), replies: m.querySelectorAll(".hb-a-reply").length, re: !!m.querySelector("#hb-m-reopen") }`);
    ok(st.note === "The Lawfecta Team closed this discussion. Reason: Answered, and drifting off topic. You can still read it. To continue, start a new discussion." && st.tag, "closed, with the reason: " + st.note);
    ok(!st.box && st.replies === 0 && st.re, "no reply box, no Reply links, and \"Reopen discussion\" for the Team");
    await shot(p, "3-closed");
    await shut(p);
    await p.waitForFunction((t) => { const x = document.querySelector(".dela-host").shadowRoot.querySelector("#hb-results .hb-row .hb-title"); return x && x.textContent === t; }, T);
    st = await sr(p, `var rows = [...r.querySelectorAll("#hb-results .hb-row")]; return { first: rows[0].querySelector(".hb-title").textContent, meta: rows[0].querySelector(".hb-meta").textContent }`);
    ok(st.first === T && /Pinned/.test(st.meta) && /Closed/.test(st.meta), "the pinned discussion is first in its space, above the newer one, tagged Pinned and Closed");
    await s.ctx.close();

    // A member reads the closed discussion and cannot answer
    s = await open(browser, FL2, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-nav button", { hasText: "Discussions" }).click();
    await thread(p, T);
    st = await sr(p, `var m = r.querySelector("#hb-thread"); return { note: !!m.querySelector("#hb-t-closed"), box: !!m.querySelector("#hb-reply"), acts: [...new Set([...m.querySelectorAll(".hb-acts button")].map((b) => b.textContent))].join(","), body: m.querySelector(".hb-post.first .hb-body").textContent }`);
    ok(st.note && !st.box && st.acts === "Report" && st.body === "Here is the checklist we use.", "a member reads it, sees why it is closed, and can only report: " + st.acts);
    ok((await sql(`select dela_hub_reply((select id from people where bd_member_id = ${FL2}), 'freelancer', jsonb_build_object('topic_id', '${T1}', 'body', 'late')) ->> 'reason' x`))[0].x === "closed", "and the server refuses a reply sent anyway");
    await s.ctx.close();

    // ---------- The admin page "Discussions" ----------
    s = await open(browser, TEAM, "&tab=discussions", null, "DELA-Admin"); p = s.page;
    await dela(p).locator("#dq-table").waitFor({ timeout: 20000 });
    st = await sr(p, `return { h: r.querySelector("h1").textContent.trim(), tiles: [...r.querySelectorAll("#dq-stats .tile .muted")].map((x) => x.textContent).join("|"), spaces: r.querySelector("#dq-spaces").textContent, heads: [...r.querySelectorAll("#dq-table th")].map((x) => x.textContent).join(","), states: [...r.querySelectorAll("#dq-state option")].map((x) => x.textContent).join(","), menu: [...r.querySelectorAll(".anav .nl-item, .anav button")].map((b) => b.textContent.trim()).includes("Discussions") }`);
    ok(/^Discussions/.test(st.h) && st.tiles === "Need an answer|Reported posts waiting|New discussions, last 7 days|New replies, last 7 days", "the admin page shows its four numbers: " + st.tiles);
    ok(/Everyone \d+ · Freelancer Lounge \d+ · Agency Owners Lounge \d+ · Attorney Room \d+ · Help with Lawfecta \d+/.test(st.spaces) && /Up to 3 pinned in one space/.test(st.spaces), "and the open discussions of each space");
    ok(st.heads === "Discussion,Space,Label,Replies,Last activity,State,Actions" && st.states === "Every state,Needs an answer,Solved,Reported,Pinned,Closed,Removed,Has images", "the table and the state filter");
    ok(st.menu, "\"Discussions\" is in the admin menu");
    await dela(p).locator("#dq-q").fill(TAG);
    await dela(p).locator("#dq-go").click();
    await p.waitForFunction((t) => document.querySelector(".dela-host").shadowRoot.querySelectorAll("#dq-table tbody tr[data-topic]").length === 2, TAG);
    st = await sr(p, `var row = r.querySelector('#dq-table tr[data-topic="' + a + '"]'); return { cells: [...row.children].map((c) => c.textContent.trim()), open: row.querySelector("a").getAttribute("href") }`, T1);
    ok(st.cells[1] === "Everyone" && st.cells[2] === "Delegation" && st.cells[3] === "4" && /Pinned/.test(st.cells[5]) && /Closed/.test(st.cells[5]), "the row: space, label, replies and state: " + st.cells.slice(1, 6).join(" | "));
    ok(st.open === "/dela?tab=community&topic=" + T1, "\"Open\" leads to the discussion in Community");
    await sql(`update settings set value = 'false'::jsonb where key = 'community.edits_clear'`); // on since migration 0810
    await dela(p).locator(`#dq-table tr[data-topic="${T1}"] button`, { hasText: "Manage" }).click();
    await dela(p).locator("#dq-manage").waitFor();
    await shot(p, "4-admin");
    await dela(p).locator("#dq-edits-show").click();
    await dela(p).locator("#dq-edits", { hasText: "See the example." }).waitFor();
    ok(/Before the edit it said:/.test(await sr(p, `return r.querySelector("#dq-edits").textContent`)), "\"Earlier wording\" shows what the post said before the edit");
    // Fix (AI review, issue 147): erasing kept words is off until Stacey decides, so the button is not offered
    ok(!(await sr(p, `return !!r.querySelector("#dq-clear")`)), "with the setting community.edits_clear off there is no \"Clear earlier wording\" button");
    await sql(`update settings set value = 'true'::jsonb where key = 'community.edits_clear'`);
    await dela(p).locator("#dq-edits-show").click();
    await dela(p).locator("#dq-clear").waitFor();
    await dela(p).locator("#dq-clear").click();
    await dela(p).locator("#dq-edits", { hasText: "Cleared by the Lawfecta Team" }).waitFor();
    await sql(`update settings set value = 'false'::jsonb where key = 'community.edits_clear'`);
    ok((await sql(`select old_body from community_edits where topic_id = '${T1}'`))[0].old_body === "", "\"Clear earlier wording\" empties it");
    await dela(p).locator("#dq-reopen").click();
    await toast(p, "Reopened.");
    await dela(p).locator("#dq-manage #dq-close").waitFor();
    await dela(p).locator("#dq-m-label").selectOption({ label: "Using Lawfecta" });
    await dela(p).locator("#dq-label-save").click();
    await toast(p, "Label saved.");
    await dela(p).locator("#dq-manage").waitFor();
    await dela(p).locator("#dq-m-space").selectOption({ label: "Freelancer Lounge" });
    await dela(p).locator("#dq-move").click();
    await toast(p, "cannot read that space");
    await dela(p).locator("#dq-m-space").selectOption({ label: "Attorney Room" });
    await dela(p).locator("#dq-move").click();
    await toast(p, "Moved. The author was told.");
    await p.waitForFunction((id) => { const row = document.querySelector(".dela-host").shadowRoot.querySelector('#dq-table tr[data-topic="' + id + '"]'); return row && row.children[1].textContent === "Attorney Room" && row.children[2].textContent === "Using Lawfecta"; }, T1);
    ok(true, "reopened, relabelled, refused for a space its author cannot read, and moved to the Attorney Room");
    await dela(p).locator("#dq-manage #dq-remove").click();
    await toast(p, "Write the reason first");
    // The label list
    await dela(p).locator("#dq-l-new").fill("Intake " + TAG.slice(-6));
    await dela(p).locator("#dq-l-add").click();
    await toast(p, "Label added.");
    await dela(p).locator(`#dq-labels tr[data-label="Intake ${TAG.slice(-6)}"]`).waitFor();
    await dela(p).locator(`#dq-labels tr[data-label="Intake ${TAG.slice(-6)}"] button`, { hasText: "Hide" }).click();
    await toast(p, "The label is hidden.");
    await dela(p).locator(`#dq-labels tr[data-label="Intake ${TAG.slice(-6)}"] .badge`, { hasText: "Hidden" }).waitFor();
    ok((await sql(`select hidden from community_labels where name = 'Intake ${TAG.slice(-6)}'`))[0].hidden === true, "the Team adds a label and hides it");
    await s.ctx.close();
    // A member cannot open the admin list
    const refused = await sql(`select 1 x from staff_roles where person_id = (select id from people where bd_member_id = ${FL})`);
    ok(refused.length === 0, "the freelancer is not on the Team");

    // ---------- A phone's width: nothing runs off the side ----------
    s = await open(browser, FL2, "&tab=community", { width: 390, height: 800 }); p = s.page;
    const wide = () => p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const vw = document.documentElement.clientWidth; const bad = [...r.querySelectorAll("#community-page *, .dela-modal, .dela-modal *")].filter((e) => { const b = e.getBoundingClientRect(); const scroller = e.closest(".hb-nav, .hb-spacetabs"); return b.width > 0 && !scroller && (b.right > vw + 1 || b.left < -1); }).map((e) => e.tagName + "." + e.className + ":" + Math.round(e.getBoundingClientRect().right)); return { vw, page: document.documentElement.scrollWidth, bad: bad.slice(0, 5) }; });
    await dela(p).locator("#hb-welcome").waitFor();
    await dela(p).locator("#hb-recent-list .hb-row").first().waitFor();
    let w = await wide();
    ok(w.page <= w.vw + 1 && !w.bad.length, "the Overview fits a phone: " + JSON.stringify(w));
    await shot(p, "5-phone-overview");
    await dela(p).locator("#hb-nav button", { hasText: "Discussions" }).click();
    await dela(p).locator("#hb-results .hb-row").first().waitFor();
    w = await wide();
    ok(w.page <= w.vw + 1 && !w.bad.length, "Discussions fits a phone: " + JSON.stringify(w));
    await dela(p).locator("#hb-new").click();
    await dela(p).locator("#hb-compose").waitFor();
    w = await wide();
    ok(w.page <= w.vw + 1 && !w.bad.length, "the composer fits a phone: " + JSON.stringify(w));
    await dela(p).locator("#hb-c-cancel").click();
    await sql(`update community_topics set board = 'everyone' where id = '${T1}'; select 1`);
    await dela(p).locator("#hb-spacetabs button", { hasText: "Help with Lawfecta" }).click();
    await dela(p).locator("#hb-spacetabs button", { hasText: "Everyone" }).click();
    await thread(p, T);
    await dela(p).locator("#hb-thread .hb-more").click();
    await dela(p).locator("#hb-thread .hb-kids .hb-post .hb-a-reply").first().click();
    w = await wide();
    ok(w.page <= w.vw + 1 && !w.bad.length, "a discussion with nested replies and an open reply box fits a phone: " + JSON.stringify(w));
    await shot(p, "6-phone-thread");
    await s.ctx.close();
    console.log("community manage browser tests passed:", passed);
  } finally {
    if (was) for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
