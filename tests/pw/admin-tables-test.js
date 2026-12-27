// Browser test: every button in an admin table stays inside its card, so it can be clicked (Stacey 2026-12-01: the
// Settings page's "Change" button sat past the right edge and could not be reached). Long words, codes and settings
// that hold a nested list used to stretch a table wider than its card. Checked on every admin page with every
// section open, at a laptop width and a narrow one, in the new layout and the old one.
//   node tests/pw/admin-tables-test.js   (with tests/pw/server.ts running)
const { chromium } = require("playwright");
const path = require("path");

const BASE = "http://127.0.0.1:8787";
const ROOT = path.join(__dirname, "..", "..");
let passed = 0;
function ok(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); passed++; console.log("ok", msg); }
async function sql(q) { const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) }); const j = await r.json(); if (j.error) throw new Error("sql: " + j.error); return j.rows; }

const OWN = 4995;
const TABS = ["todo", "control", "guide", "help", "training", "overview", "access", "people", "plans", "settings", "switches", "aifiles", "verify", "catalog", "gigs", "meet", "pay", "disputes", "reviews", "agencies", "recurring", "trials", "usage", "code", "team", "pipeline", "referrals", "move", "security", "holds", "discussions", "resources", "vault", "programs", "products", "audit", "jobs"];

(async () => {
  const browser = await chromium.launch();
  const before = (await sql("select state from feature_switches where key = 'new_layout'"))[0].state;
  try {
    await sql(`insert into people (bd_member_id, display_name, email) values (${OWN}, 'Tara Tableowner', '${OWN}@test.invalid') on conflict (bd_member_id) do nothing;
      select dela_ensure_side((select id from people where bd_member_id = ${OWN}), 'attorney', 'att_free', 'staff_grant');
      insert into access_list (bd_member_id, channel) select ${OWN}, 'access' where not exists (select 1 from access_list where bd_member_id = ${OWN} and channel = 'access' and revoked_at is null);
      insert into staff_roles (person_id, role) select id, 'owner' from people where bd_member_id = ${OWN} and not exists (select 1 from staff_roles r where r.person_id = people.id and r.role = 'owner' and r.revoked_at is null); -- A Pipeline row with a long firm name and address, so that page's table and its three buttons are measured
      insert into pipeline_attorneys (bd_member_id, name, firm, practice_area, website, city, state) values (4996, 'Petra Pipelinewidthcheck', 'Pipelinewidthcheck Family and Estate Law Group', 'Family Law', 'https://pipelinewidthcheck-family-and-estate-law-group.example', 'San Francisco', 'CA') on conflict do nothing; select 1`);
    for (const [layout, width] of [["everyone", 1280], ["everyone", 1000], ["off", 1000], ["everyone", 460]]) {
      await sql(`update feature_switches set state = '${layout}' where key = 'new_layout'; select 1`);
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      await ctx.route("https://cdn.jsdelivr.net/**", (route) => { const u = new URL(route.request().url()); route.fulfill({ path: path.join(ROOT, u.pathname.split("@")[1].split("/").slice(1).join("/")), contentType: "application/javascript" }); });
      await ctx.route("https://fonts.googleapis.com/**", (r) => r.abort());
      const page = await ctx.newPage();
      page.on("pageerror", (e) => { throw new Error("page error: " + e.message); });
      const where = (layout === "off" ? "old layout" : "new layout") + ", " + width + " wide";
      for (const tab of TABS) {
        await page.goto(`${BASE}/page/DELA-Admin?uid=${OWN}&plan=&tab=${tab}`);
        await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.querySelector(".dela") && h.shadowRoot.querySelector(".dela").textContent.length > 200; });
        await page.waitForTimeout(500);
        // Open every closed section, so the tables inside are measured too
        await page.evaluate(() => { const r = document.querySelector(".dela-host").shadowRoot; r.querySelectorAll(".secbody[hidden]").forEach((d) => { d.hidden = false; }); r.querySelectorAll("details:not([open])").forEach((d) => { d.open = true; }); });
        await page.waitForTimeout(200);
        const off = await page.evaluate(() => {
          const r = document.querySelector(".dela-host").shadowRoot, out = [], vw = document.documentElement.clientWidth;
          r.querySelectorAll("table").forEach((t) => {
            const box = (t.closest(".scroll") || t.parentElement).getBoundingClientRect();
            t.querySelectorAll("button, select, a").forEach((b) => {
              const bb = b.getBoundingClientRect();
              if (bb.width && (bb.right > box.right + 1 || bb.right > vw)) out.push((b.innerText || b.getAttribute("aria-label") || b.tagName).trim().slice(0, 30));
              // A button's word is never split across lines ("Cha / nge")
              if (bb.width && b.tagName === "BUTTON" && (b.innerText || "").trim().indexOf(" ") < 0 && bb.height > 2.2 * parseFloat(getComputedStyle(b).fontSize) + 20) out.push("split: " + (b.innerText || "").trim().slice(0, 30));
            });
          });
          return [...new Set(out)];
        });
        ok(off.length === 0, `${tab} (${where}): every button in its tables is inside the card` + (off.length ? " (off the edge: " + off.join(", ") + ")" : ""));
      }
      // The setting Stacey could not change: its Change button is on screen and opens the form
      if (width === 1000 && layout === "everyone") {
        await page.goto(`${BASE}/page/DELA-Admin?uid=${OWN}&plan=&tab=settings`);
        await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); return h && h.shadowRoot && h.shadowRoot.textContent.includes("claim.plan_ids"); });
        await page.evaluate(() => { document.querySelector(".dela-host").shadowRoot.querySelectorAll(".secbody[hidden]").forEach((d) => { d.hidden = false; }); });
        const row = page.locator(".dela-host tr", { hasText: "claim.plan_ids" });
        const btn = row.getByRole("button", { name: "Change" });
        await btn.scrollIntoViewIfNeeded();
        await btn.click({ trial: true, timeout: 3000 });
        await btn.click();
        ok(await page.locator(".dela-host").getByText("New value").first().isVisible(), "settings: Change on claim.plan_ids can be clicked and opens the form");
      }
      await ctx.close();
    }
    console.log(`\n${passed} checks passed`);
  } finally {
    await sql(`update feature_switches set state = '${before}' where key = 'new_layout'; select 1`);
    await browser.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
