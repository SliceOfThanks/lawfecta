// Browser test of step 147 (docs/briefs/step-147-community-vault.md): the Member Vault. With the switch off the
// Community page is as before; "Coming soon" while a vault has no source; the admin page "Member Vault" (an embed
// code from a host that is not allowed and a javascript: address refused, only the address kept, on and off); the
// attorney vault and the freelancer vault in their frames, never mixed; the Lawfecta Team looking at both; a slow
// vault and a failed one with "Try again" and "Open in a new tab"; a script embed; the website page with a stand-in
// page; and every new screen at a phone's width.
// Needs tools/dbtest.sh, then tests/pw/server.ts.   BASE=http://127.0.0.1:8787 node tests/pw/community-vault-test.js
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

const TAG = "v" + Date.now();
const A_URL = `https://app.baseline.is/embed/attorney-vault-${TAG}?key=k1&theme=light`;
const A_CODE = `<iframe src="https://app.baseline.is/embed/attorney-vault-${TAG}?key=k1&amp;theme=light" width="100%" height="800" frameborder="0" onload="document.title='HACKED'" allowfullscreen></iframe><script>document.title='HACKED'</script>`;
const F_URL = `https://baseline.is/embed/freelancer-vault-${TAG}`;
const S_URL = "https://cdn.baseline.is/embed.js";
const S_CODE = `<div id="baseline-embed"></div><script async src="${S_URL}" data-guide="fl-${TAG}" onload="document.title='HACKED'"></script>`;
const SITE_URL = "https://www.lawfecta.co/member-vault-attorneys";
const standIn = (title, text) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="font-family:system-ui;margin:0;padding:24px"><h1 style="font-size:22px">${title}</h1><p id="who">${text}</p><p>Stand-in for the test. The real content comes from the vault's source.</p></body></html>`;
// What the pages asked the vault hosts for, by context
let asked = [], slowMs = 0;
async function open(browser, uid, extra, size, widget) {
  const ctx = await browser.newContext({ viewport: size || { width: 1400, height: 950 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
  page.on("dialog", (d) => d.accept());
  await page.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  // Stand-ins for the vault's sources: Baseline's two hosts, its script, and a page of the Lawfecta website
  const vault = async (route) => {
    const u = route.request().url();
    asked.push(u);
    if (slowMs) await new Promise((r) => setTimeout(r, slowMs));
    if (u === S_URL) return route.fulfill({ contentType: "application/javascript", body: `var s = document.currentScript; var d = document.createElement("p"); d.id = "who"; d.textContent = "Script embed for " + s.getAttribute("data-guide") + (s.getAttribute("onload") ? " WITH ONLOAD" : ""); document.body.appendChild(d); try { window.top.document.title = "HACKED"; } catch (e) { d.textContent += " (cannot reach the page)"; }` });
    if (u.includes("attorney-vault")) return route.fulfill({ contentType: "text/html", body: standIn("Attorney vault stand-in", "For attorneys") });
    if (u.includes("freelancer-vault")) return route.fulfill({ contentType: "text/html", body: standIn("Freelancer vault stand-in", "For freelancers and agencies") });
    if (u === SITE_URL) return route.fulfill({ contentType: "text/html", body: standIn("Website page stand-in", "A page of the Lawfecta website with the plugin's shortcode") });
    return route.fulfill({ status: 404, contentType: "text/html", body: "not found" });
  };
  await page.route("https://app.baseline.is/**", vault);
  await page.route("https://baseline.is/**", vault);
  await page.route("https://cdn.baseline.is/**", vault);
  await page.route("https://www.lawfecta.co/member-vault-*", vault);
  await page.route("https://evil.example/**", (r) => { asked.push(r.request().url()); r.abort(); });
  await page.goto(`${BASE}/page/${widget || "DELA-App"}?uid=${uid}&plan=` + (extra || ""));
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela").textContent.length > 20; });
  await page.waitForTimeout(150);
  return { ctx, page };
}
const dela = (page) => page.locator(".dela-host");
const sr = (pg, fn, arg) => pg.evaluate(([f, a]) => new Function("r", "a", f)(document.querySelector(".dela-host").shadowRoot, a), [fn, arg]);
const shot = (pg, name) => pg.screenshot({ path: path.join(SHOTS, "147-" + name + ".png"), fullPage: false });
const toast = async (pg, words) => { await dela(pg).getByText(words).first().waitFor({ timeout: 10000 }); };
const ATT = 4860, FL = 4861, FL2 = 4862, TEAM = 4863;
const SW = ["profiles", "talent_search", "new_layout", "community", "community_hub", "master_pages", "hide_last_names", "community_vault"];
const SET = ["community.vault_hosts", "community.vault_site_page", "community.vault_wait_seconds", "community.vault_height_px"];
const wide = (p) => p.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; const vw = document.documentElement.clientWidth; const bad = [...r.querySelectorAll("#community-page *, .dela-modal, .dela-modal *, .card, .card *")].filter((e) => { const b = e.getBoundingClientRect(); const scroller = e.closest(".hb-nav, .hb-spacetabs, .scroll"); return b.width > 0 && !scroller && (b.right > vw + 1 || b.left < -1); }).map((e) => e.tagName + "." + e.className + ":" + Math.round(e.getBoundingClientRect().right)); return { vw, page: document.documentElement.scrollWidth, bad: bad.slice(0, 5) }; });
const frameText = async (p, part) => {
  for (let i = 0; i < 100; i++) {
    for (const f of p.frames()) { if (f === p.mainFrame()) continue; const t = await f.evaluate(() => (document.querySelector("#who") || {}).textContent || "").catch(() => ""); if (t && (!part || t.includes(part))) return t; }
    await p.waitForTimeout(100);
  }
  return "";
};
const vaultState = (p) => sr(p, `var f = r.querySelector("#hb-v-iframe"); var q = function (s) { var e = r.querySelector(s); return e ? e.textContent.trim() : null; };
  return { title: q("#hb-v-title"), sub: q("#hb-v-sub"), who: q("#hb-v-who"), state: q("#hb-v-state"), soon: q("#hb-v-soon"), hero: q(".hb-vault-hero h3"), tiles: [...r.querySelectorAll(".hb-vault-tile h4")].map((x) => x.textContent),
    frame: !!f, src: f ? f.getAttribute("src") : null, srcdoc: f ? f.getAttribute("srcdoc") : null, sandbox: f ? f.getAttribute("sandbox") : null, ftitle: f ? f.getAttribute("title") : null, ref: f ? f.getAttribute("referrerpolicy") : null,
    tab: (r.querySelector("#hb-v-newtab") || { getAttribute: function () { return null; } }).getAttribute("href"), tabTarget: (r.querySelector("#hb-v-newtab") || { getAttribute: function () { return null; } }).getAttribute("target"),
    team: !!r.querySelector("#hb-v-team"), status: r.querySelector("#hb-v-status") ? !r.querySelector("#hb-v-status").hidden : null, slow: r.querySelector("#hb-v-slow") ? !r.querySelector("#hb-v-slow").hidden : null, foot: q("#hb-v-foot") }`);
const goVault = async (p) => { await dela(p).locator('#hb-nav button[data-view="vault"]').click(); await dela(p).locator("#hb-v-title").waitFor(); };

(async () => {
  const browser = await chromium.launch();
  let was = null, setWas = null, rowsWas = null, s = null;
  try {
    was = await sql("select key, state from feature_switches where key in ('" + SW.join("','") + "')");
    setWas = await sql("select key, value from settings where key in ('" + SET.join("','") + "')");
    rowsWas = await sql("select * from community_vaults");
    await sql(`update settings set value = '["baseline.is", "*.baseline.is"]'::jsonb where key = 'community.vault_hosts'`); // the stand-in hosts of this test
    await sql("update feature_switches set state = 'everyone' where key in ('" + SW.join("','") + "'); update feature_switches set state = 'off' where key = 'community_vault'; select 1");
    await sql(`update community_vaults set enabled = false, source_type = 'baseline', embed_kind = 'frame', embed_url = '', embed_data = '{}', site_path = '';
      update settings set value = '["baseline.is", "*.baseline.is"]' where key = 'community.vault_hosts'; update settings set value = 'false' where key = 'community.vault_site_page';
      update settings set value = '12' where key = 'community.vault_wait_seconds'; update settings set value = '900' where key = 'community.vault_height_px';
      insert into people (bd_member_id, display_name, email) values (${ATT}, 'Alex Morgan', '${ATT}@test.invalid'), (${FL}, 'Jordan Mills', '${FL}@test.invalid'), (${FL2}, 'Riley Frost', '${FL2}@test.invalid'), (${TEAM}, 'Tess Team', '${TEAM}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${ATT}), 'attorney', 'att_free', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${TEAM}), 'attorney', 'att_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL}), 'freelancer', 'fl_pro', 'staff_grant');
      select dela_ensure_side((select id from people where bd_member_id = ${FL2}), 'freelancer', 'fl_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) select x, 'access' from unnest(array[${ATT}, ${FL}, ${FL2}, ${TEAM}]) x where not exists (select 1 from access_list where bd_member_id = x and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'support' from people where bd_member_id = ${TEAM} and not exists (select 1 from staff_roles s where s.person_id = people.id);
      insert into member_profiles (person_id, side, body, missing, score) select id, 'attorney', '{"first_name":"Alex","last_name":"Morgan","firm_name":"Morgan Legal"}', '{}', 100 from people where bd_member_id = ${ATT} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Jordan","last_name":"Mills"}', '{}', 100 from people where bd_member_id = ${FL} on conflict do nothing;
      insert into member_profiles (person_id, side, body, missing, score) select id, 'freelancer', '{"first_name":"Riley","last_name":"Frost"}', '{}', 100 from people where bd_member_id = ${FL2} on conflict do nothing;
      select 1`);

    // ---------- The switch off: the Community page is as it was ----------
    s = await open(browser, ATT, "&tab=community"); let p = s.page;
    await dela(p).locator("#hb-welcome").waitFor();
    await dela(p).locator("#hb-spaces").waitFor();
    let st = await sr(p, `return { nav: [...r.querySelectorAll("#hb-nav button")].map((b) => b.textContent).join(","), card: !!r.querySelector("#hb-vaultcard"), words: /Vault/.test(r.querySelector("#community-page").textContent), panels: [...r.querySelectorAll(".hb-overview .hb-panel h2")].map((x) => x.textContent).join("|") }`);
    ok(st.nav === "Overview,Discussions,Articles,Events" && !st.card && !st.words, "with the switch off the row of links and the Overview are as before: " + st.nav + " / " + st.panels);
    await s.ctx.close();
    await sql("update feature_switches set state = 'everyone' where key = 'community_vault'; select 1");

    // ---------- No source yet: "Coming soon", for the attorney and for the freelancer ----------
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-vaultcard").waitFor();
    st = await sr(p, `var c = r.querySelector("#hb-vaultcard"); return { nav: [...r.querySelectorAll("#hb-nav button")].map((b) => b.textContent).join(","), h2: c.querySelector("h2").textContent, h3: c.querySelector("h3").textContent, line: c.querySelector(".hb-meta").textContent, link: c.querySelector("#hb-open-vault").textContent, after: c.previousElementSibling ? c.previousElementSibling.id : "" }`);
    ok(st.nav === "Overview,Discussions,Articles,Events,Member Vault", "\"Member Vault\" is the last link in the row: " + st.nav);
    ok(st.h2 === "Member Vault" && st.h3 === "Attorney Member Vault" && st.line === "Benefits, tools and curated content." && st.link === "Open vault" && st.after === "hb-event", "the Overview has the \"Member Vault\" card under \"Upcoming event\", as the mockups draw it");
    await shot(p, "1-overview-card");
    await dela(p).locator("#hb-open-vault").click();
    await dela(p).locator("#hb-v-soon").waitFor();
    st = await vaultState(p);
    ok(st.title === "Attorney Member Vault" && st.sub === "Member benefits curated for attorneys." && st.who === "For attorneys" && st.state === "Coming soon", "the attorney's vault page: " + st.title + " / " + st.sub);
    ok(st.hero === "Your practice benefits" && st.tiles.join("|") === "Law firm tools|Professional development|Member offers|Practice growth" && /^Coming soon\. The Lawfecta Team is setting up this vault\./.test(st.soon), "with no source it says \"Coming soon\", in the mockups' design: " + st.tiles.join(", "));
    ok(!st.frame && !st.tab && !st.team, "no frame, no link out, and no Team buttons for a member");
    ok((await sr(p, `return r.querySelector('#hb-nav button[data-view="vault"]').getAttribute("aria-selected")`)) === "true", "the \"Member Vault\" link is marked as the page you are on");
    await shot(p, "2-soon-attorney");
    await s.ctx.close();
    s = await open(browser, FL, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-vaultcard").waitFor();
    ok((await sr(p, `return r.querySelector("#hb-vaultcard h3").textContent`)) === "Freelancer Member Vault", "the freelancer's card names the freelancer vault");
    await goVault(p);
    st = await vaultState(p);
    ok(st.title === "Freelancer Member Vault" && st.sub === "Member benefits for freelancers and agencies." && st.who === "For freelancers and agencies" && st.hero === "Your professional benefits"
      && st.tiles.join("|") === "Freelance business tools|Career development|Member offers|Business growth" && !st.frame, "the freelancer's vault page says \"Coming soon\" with its own words");
    await s.ctx.close();

    // ---------- The admin page "Member Vault" ----------
    s = await open(browser, TEAM, "&tab=vault", null, "DELA-Admin"); p = s.page;
    await dela(p).locator("#vt-attorney").waitFor({ timeout: 20000 });
    st = await sr(p, `var c = function (id) { var e = r.querySelector(id); return { h: e.querySelector("h2").textContent, state: e.querySelector(".badge").textContent, heads: [...e.querySelectorAll("h3")].map((x) => x.textContent).join("|"), buttons: [...e.querySelectorAll("button")].map((x) => x.textContent).join("|"), opts: [...e.querySelectorAll("select option")].map((x) => x.textContent + (x.disabled ? " [disabled]" : "")).join("|"), url: e.querySelector("[id$='-url']").textContent }; };
      return { h: r.querySelector("h1").textContent.trim(), a: c("#vt-attorney"), f: c("#vt-freelancer"), menu: [...r.querySelectorAll("button, a")].some((b) => b.textContent.trim() === "Member Vault"), notice: !!r.querySelector("#vt-switch"), text: r.querySelector("#vt-attorney").textContent }`);
    ok(/^Member Vault/.test(st.h) && st.menu && !st.notice, "the admin page \"Member Vault\" is in the menu and opens");
    ok(st.a.h === "Attorney vault" && st.f.h === "Freelancer and agency vault" && st.a.state === "Off: members see \"Coming soon\"" && st.a.url === "No address saved yet.", "two cards, both off and empty: " + st.a.h + " / " + st.f.h);
    ok(st.a.heads === "Source|Beacon embed code|Lawfecta website page|On or off" && st.a.buttons === "Use this source|Save embed code|Save page|Turn on for members" && st.a.opts === "Beacon embed|Lawfecta website page (off for now) [disabled]", "each card: its source, the embed code, the website page (off for now) and on or off: " + st.a.buttons);
    ok(/only when its host is on this list: baseline\.is, \*\.baseline\.is\./.test(st.text), "the page names the allowed hosts from settings");
    await dela(p).locator("#vt-attorney-on").click();
    await toast(p, "A vault that is on needs a source that works.");
    await dela(p).locator("#vt-attorney-embed-save").click();
    await toast(p, "Paste the embed code first.");
    await dela(p).locator("#vt-attorney-embed").fill('<iframe src="https://evil.example/embed/steal"></iframe>');
    await dela(p).locator("#vt-attorney-embed-save").click();
    await toast(p, "not on the list of allowed hosts, so it was not saved. Host: evil.example.");
    ok(true, "an embed code from a host that is not allowed is refused, and the host is named");
    await dela(p).locator("#vt-attorney").waitFor();
    await dela(p).locator("#vt-attorney-embed").fill('<iframe src="javascript:alert(1)"></iframe>');
    await dela(p).locator("#vt-attorney-embed-save").click();
    await toast(p, "That address cannot be used.");
    await dela(p).locator("#vt-attorney-embed").fill("<script>alert(1)</script>");
    await dela(p).locator("#vt-attorney-embed-save").click();
    await toast(p, "No address was found in what you pasted.");
    ok((await sql("select count(*)::int n from community_vaults where embed_url <> ''"))[0].n === 0, "a javascript: address and a bare script are refused; nothing was saved");
    await dela(p).locator("#vt-attorney-embed").fill(A_CODE);
    await dela(p).locator("#vt-attorney-embed-save").click();
    await toast(p, "Embed code saved.");
    await dela(p).locator("#vt-attorney-url code").waitFor();
    st = await sr(p, `return { url: r.querySelector("#vt-attorney-url code").textContent, frames: r.querySelectorAll("iframe, script").length, box: r.querySelector("#vt-attorney-embed").value, by: (r.querySelector("#vt-attorney-by") || {}).textContent, title: document.title }`);
    ok(st.url === A_URL && st.frames === 0 && st.box === "" && st.title !== "HACKED", "only the address inside the code is kept, shown as plain text; nothing of the code runs on the admin page: " + st.url);
    ok(/^Last changed by .+ on .+\.$/.test(st.by || ""), "the card says who changed it last: " + st.by);
    const kept = (await sql("select embed_url, embed_kind, enabled from community_vaults where audience = 'attorney'"))[0];
    ok(kept.embed_url === A_URL && kept.embed_kind === "frame" && kept.enabled === false, "the database holds the address and the vault is still off");
    await dela(p).locator("#vt-attorney-on").click();
    await toast(p, "Turned on. Members see this vault now.");
    await dela(p).locator("#vt-attorney-off").waitFor();
    ok((await sr(p, `return r.querySelector("#vt-attorney .badge").textContent`)) === "On: members see this vault", "\"Turn on for members\" turns the attorney vault on");
    await dela(p).locator("#vt-freelancer-embed").fill(F_URL);
    await dela(p).locator("#vt-freelancer-embed-save").click();
    await toast(p, "Embed code saved.");
    await dela(p).locator("#vt-freelancer-url code").waitFor();
    await dela(p).locator("#vt-freelancer-path").fill("https://evil.example/page");
    await dela(p).locator("#vt-freelancer-path-save").click();
    await toast(p, "Type the page as the part after the website's address");
    ok(true, "a website page with a host in it is refused");
    await shot(p, "3-admin");
    ok((await sql("select count(*)::int n from audit_log where action = 'community_vault_saved' and at > now() - interval '5 minutes'"))[0].n >= 3, "each change is in the audit record");
    ok(!asked.length, "the admin page asked no vault host for anything: " + asked.join(", "));
    await s.ctx.close();

    // ---------- The attorney vault in its frame; the freelancer vault is still "Coming soon" ----------
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    const answers = [];
    p.on("response", async (res) => { if (res.url().includes("/api/community/vault")) answers.push(await res.text().catch(() => "")); });
    await dela(p).locator("#hb-vaultcard").waitFor();
    await goVault(p);
    await dela(p).locator("#hb-v-iframe").waitFor();
    ok((await frameText(p, "For attorneys")) === "For attorneys", "the attorney vault loads in its frame");
    await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#hb-v-status").hidden);
    st = await vaultState(p);
    ok(st.src === A_URL && st.ftitle === "Attorney Member Vault" && st.ref === "strict-origin" && /allow-scripts/.test(st.sandbox) && !/allow-top-navigation/.test(st.sandbox) && !st.srcdoc, "the frame has a title, is sandboxed and cannot move the page away: " + st.sandbox);
    ok(st.tab === A_URL && st.tabTarget === "_blank" && st.status === false && st.slow === false && /Reload the vault/.test(st.foot) && !st.team, "\"Open in a new tab\" leads to the same address; the loading line is gone; no Team buttons");
    ok(answers.length >= 1 && answers.every((a) => a.includes("attorney-vault") && !a.includes("freelancer-vault")) && asked.every((u) => !u.includes("freelancer-vault")), "the attorney's browser was sent and asked for the attorney vault only");
    ok((await p.title()) !== "HACKED", "nothing of the pasted code ran in the page");
    await shot(p, "4-attorney-vault");
    await s.ctx.close();
    s = await open(browser, FL, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-vaultcard").waitFor();
    await goVault(p);
    await dela(p).locator("#hb-v-soon").waitFor();
    ok(!(await vaultState(p)).frame, "the freelancer vault has an address but is not on: the freelancer still sees \"Coming soon\"");
    await s.ctx.close();

    // ---------- The Lawfecta Team looks at both, also before a vault is on ----------
    asked = [];
    s = await open(browser, TEAM, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-vaultcard").waitFor();
    await goVault(p);
    await dela(p).locator("#hb-v-iframe").waitFor();
    st = await sr(p, `var t = r.querySelector("#hb-v-team"); return { buttons: [...t.querySelectorAll("button")].map((b) => b.textContent + ":" + b.getAttribute("aria-pressed")).join("|"), note: r.querySelector("#hb-v-team-note").textContent, link: r.querySelector("#hb-v-admin").getAttribute("href") }`);
    ok(st.buttons === "Attorney vault:true|Freelancer vault:false" && /you can look at both vaults/.test(st.note) && st.link === "/dela-admin?tab=vault", "the Team gets \"Attorney vault\" and \"Freelancer vault\" and a link to the admin page");
    await dela(p).locator('#hb-v-team button[data-vault="freelancer"]').click();
    await dela(p).locator("#hb-v-title", { hasText: "Freelancer Member Vault" }).waitFor();
    await dela(p).locator("#hb-v-iframe").waitFor();
    ok((await frameText(p, "For freelancers")) === "For freelancers and agencies", "the Team sees the freelancer vault before it is on");
    st = await sr(p, `return { note: r.querySelector("#hb-v-team-note").textContent, src: r.querySelector("#hb-v-iframe").getAttribute("src") }`);
    ok(st.src === F_URL && /not turned on yet: members see "Coming soon"/.test(st.note), "and is told that members do not see it yet");
    await shot(p, "5-team-preview");
    await s.ctx.close();
    await sql(`select dela_admin_vault_save((select id from people where bd_member_id = ${TEAM}), '{"audience":"freelancer","enabled":true}'::jsonb)`);

    // ---------- The freelancer vault; a second freelancer on the free plan sees the same ----------
    asked = [];
    for (const uid of [FL, FL2]) {
      s = await open(browser, uid, "&tab=community"); p = s.page;
      const got = [];
      p.on("response", async (res) => { if (res.url().includes("/api/community/vault")) got.push(await res.text().catch(() => "")); });
      await dela(p).locator("#hb-vaultcard").waitFor();
      await goVault(p);
      await dela(p).locator("#hb-v-iframe").waitFor();
      ok((await frameText(p, "For freelancers")) === "For freelancers and agencies", "the freelancer vault loads in its frame for member " + uid);
      st = await vaultState(p);
      ok(st.src === F_URL && st.title === "Freelancer Member Vault" && !st.team && got.every((a) => !a.includes("attorney-vault")), "and nothing of the attorney vault reaches this browser");
      if (uid === FL) await shot(p, "6-freelancer-vault");
      await s.ctx.close();
    }
    ok(asked.length >= 2 && asked.every((u) => u.startsWith("https://baseline.is/embed/freelancer-vault")), "the freelancers' browsers asked only for the freelancer vault");

    // ---------- A slow vault: "Try again" and "Open in a new tab"; a failed answer: "Try again" ----------
    await sql("update settings set value = '3' where key = 'community.vault_wait_seconds'; select 1");
    slowMs = 6000;
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-vaultcard").waitFor();
    await goVault(p);
    await dela(p).locator("#hb-v-status", { hasText: "Loading your vault..." }).waitFor();
    ok(true, "while the vault loads the page says \"Loading your vault...\"");
    await dela(p).locator("#hb-v-slow").waitFor({ state: "visible", timeout: 6000 });
    st = await sr(p, `var e = r.querySelector("#hb-v-slow"); return { text: e.querySelector("p").textContent, retry: e.querySelector("#hb-v-retry").textContent, tab: e.querySelector("#hb-v-slow-tab").textContent, href: e.querySelector("#hb-v-slow-tab").getAttribute("href"), status: r.querySelector("#hb-v-status").hidden }`);
    ok(st.text === "The vault is taking longer than usual to load." && st.retry === "Try again" && st.tab === "Open in a new tab" && st.href === A_URL && st.status, "after the wait from settings it offers \"Try again\" and \"Open in a new tab\"");
    await shot(p, "7-slow");
    await p.waitForFunction(() => document.querySelector(".dela-host").shadowRoot.querySelector("#hb-v-slow").hidden, null, { timeout: 15000 });
    ok(true, "when the vault arrives after all, the notice goes away");
    slowMs = 0;
    await dela(p).locator("#hb-v-reload").click();
    await dela(p).locator("#hb-v-iframe").waitFor();
    ok((await frameText(p, "For attorneys")) === "For attorneys", "\"Reload the vault\" loads it again");
    await p.route("**/api/community/vault*", (r) => r.abort());
    await dela(p).locator('#hb-nav button[data-view="overview"]').click();
    await dela(p).locator("#hb-vaultcard").waitFor();
    await dela(p).locator('#hb-nav button[data-view="vault"]').click();
    await dela(p).locator("#hb-v-error").waitFor();
    st = await sr(p, `var e = r.querySelector("#hb-v-error"); return { text: e.querySelector("p").textContent, again: e.querySelector("#hb-v-again").textContent, frame: !!r.querySelector("#hb-v-iframe") }`);
    ok(st.text === "The Member Vault could not load just now." && st.again === "Try again" && !st.frame, "when the server does not answer the page says so and shows no broken frame");
    await p.unroute("**/api/community/vault*");
    await dela(p).locator("#hb-v-again").click();
    await dela(p).locator("#hb-v-iframe").waitFor();
    ok(true, "\"Try again\" brings the vault back");
    await s.ctx.close();
    await sql("update settings set value = '12' where key = 'community.vault_wait_seconds'; select 1");

    // ---------- A script embed: its own sandboxed page, the script's address and data values, nothing else ----------
    s = await open(browser, TEAM, "&tab=vault", null, "DELA-Admin"); p = s.page;
    await dela(p).locator("#vt-freelancer").waitFor({ timeout: 20000 });
    await dela(p).locator("#vt-freelancer-embed").fill(S_CODE);
    await dela(p).locator("#vt-freelancer-embed-save").click();
    await toast(p, "Embed code saved.");
    await dela(p).locator("#vt-freelancer-url", { hasText: "(a script)" }).waitFor();
    ok((await sr(p, `return r.querySelector("#vt-freelancer-url code").textContent`)) === S_URL, "a script embed code gives the script's address");
    await s.ctx.close();
    s = await open(browser, FL, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-vaultcard").waitFor();
    await goVault(p);
    await dela(p).locator("#hb-v-iframe").waitFor();
    const said = await frameText(p, "Script embed");
    ok(said === `Script embed for fl-${TAG} (cannot reach the page)`, "the script runs inside the frame with its data value, without its onload, and cannot reach the Dela AI page: " + said);
    st = await vaultState(p);
    ok(!st.src && /<script src="https:\/\/cdn\.baseline\.is\/embed\.js" data-guide="fl-/.test(st.srcdoc) && !/onload|baseline-embed/.test(st.srcdoc) && st.sandbox === "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" && !st.tab,
      "the frame holds a page of Dela AI's own making, has no access to the site's login, and offers no link to a script");
    ok((await p.title()) !== "HACKED", "the page's title is untouched");
    await s.ctx.close();

    // ---------- The later source: a page of the Lawfecta website (a stand-in page here) ----------
    const team = `(select id from people where bd_member_id = ${TEAM})`;
    await sql(`update settings set value = 'true' where key = 'community.vault_site_page'; select dela_admin_vault_save(${team}, '{"audience":"attorney","site_path":"/member-vault-attorneys"}'::jsonb)`);
    s = await open(browser, TEAM, "&tab=vault", null, "DELA-Admin"); p = s.page;
    await dela(p).locator("#vt-attorney").waitFor({ timeout: 20000 });
    ok((await sr(p, `return [...r.querySelectorAll("#vt-attorney-type option")].map((x) => x.textContent + (x.disabled ? " [disabled]" : "")).join("|")`)) === "Beacon embed|Lawfecta website page", "with its setting on, \"Lawfecta website page\" can be chosen");
    await dela(p).locator("#vt-attorney-type").selectOption("site_page");
    await dela(p).locator("#vt-attorney-type-save").click();
    await toast(p, "Source changed.");
    await s.ctx.close();
    asked = [];
    s = await open(browser, ATT, "&tab=community"); p = s.page;
    await dela(p).locator("#hb-vaultcard").waitFor();
    await goVault(p);
    await dela(p).locator("#hb-v-iframe").waitFor();
    ok((await frameText(p, "A page of the Lawfecta website")) === "A page of the Lawfecta website with the plugin's shortcode", "the attorney vault now shows the website page in its frame");
    st = await vaultState(p);
    ok(st.src === SITE_URL && st.tab === SITE_URL && asked.every((u) => u === SITE_URL), "its address is on the website's own host, and Baseline is not asked: " + st.src);
    await shot(p, "8-site-page");
    await s.ctx.close();
    await sql(`select dela_admin_vault_save(${team}, '{"audience":"attorney","source_type":"baseline"}'::jsonb); update settings set value = 'false' where key = 'community.vault_site_page'; select dela_admin_vault_save(${team}, '{"audience":"freelancer","embed_url":"${F_URL}","embed_kind":"frame"}'::jsonb)`);

    // ---------- A phone's width: nothing runs off the side ----------
    s = await open(browser, FL2, "&tab=community", { width: 390, height: 800 }); p = s.page;
    await dela(p).locator("#hb-vaultcard").waitFor();
    let w = await wide(p);
    ok(w.page <= w.vw + 1 && !w.bad.length, "the Overview with the \"Member Vault\" card fits a phone: " + JSON.stringify(w));
    await dela(p).locator('#hb-nav button[data-view="vault"]').scrollIntoViewIfNeeded();
    await goVault(p);
    await dela(p).locator("#hb-v-iframe").waitFor();
    await frameText(p, "For freelancers");
    w = await wide(p);
    st = await sr(p, `var f = r.querySelector("#hb-v-iframe").getBoundingClientRect(); return { w: Math.round(f.width), h: Math.round(f.height) }`);
    ok(w.page <= w.vw + 1 && !w.bad.length && st.w <= 390 && st.h >= 400 && st.h <= 800, "the vault in its frame fits a phone, and the frame is no taller than the screen: " + JSON.stringify(w) + " " + JSON.stringify(st));
    await shot(p, "9-phone-vault");
    await sql(`select dela_admin_vault_save(${team}, '{"audience":"freelancer","enabled":false}'::jsonb)`);
    await dela(p).locator("#hb-v-reload").click();
    await dela(p).locator("#hb-v-soon").waitFor();
    w = await wide(p);
    ok(w.page <= w.vw + 1 && !w.bad.length, "\"Coming soon\" fits a phone: " + JSON.stringify(w));
    await p.evaluate(() => window.scrollTo(0, 0));
    await shot(p, "10-phone-soon");
    await s.ctx.close();
    s = await open(browser, TEAM, "&tab=vault", { width: 390, height: 800 }, "DELA-Admin"); p = s.page;
    await dela(p).locator("#vt-freelancer").waitFor({ timeout: 20000 });
    w = await wide(p);
    ok(w.page <= w.vw + 1 && !w.bad.length, "the admin page \"Member Vault\" fits a phone: " + JSON.stringify(w));
    await dela(p).locator("#vt-attorney").scrollIntoViewIfNeeded();
    await shot(p, "11-phone-admin");
    await s.ctx.close();
    s = await open(browser, TEAM, "&tab=community", { width: 390, height: 800 }); p = s.page;
    await dela(p).locator("#hb-vaultcard").waitFor();
    await goVault(p);
    await dela(p).locator("#hb-v-team").waitFor();
    w = await wide(p);
    ok(w.page <= w.vw + 1 && !w.bad.length, "the Team's view of a vault fits a phone: " + JSON.stringify(w));
    await s.ctx.close(); s = null;
    console.log("community vault browser tests passed:", passed);
  } finally {
    if (s) await s.ctx.close().catch(() => undefined);
    if (was) for (const w of was) await sql(`update feature_switches set state = '${w.state}' where key = '${w.key}'; select 1`);
    if (setWas) for (const x of setWas) await sql(`update settings set value = '${JSON.stringify(x.value).replace(/'/g, "''")}'::jsonb where key = '${x.key}'; select 1`);
    if (rowsWas) for (const r of rowsWas) await sql(`update community_vaults set enabled = ${r.enabled}, source_type = '${r.source_type}', embed_kind = '${r.embed_kind}', embed_url = '${String(r.embed_url).replace(/'/g, "''")}', embed_data = '${JSON.stringify(r.embed_data).replace(/'/g, "''")}'::jsonb, site_path = '${r.site_path}' where audience = '${r.audience}'; select 1`);
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
