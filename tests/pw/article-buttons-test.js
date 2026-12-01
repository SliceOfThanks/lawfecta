// node tests/pw/article-buttons-test.js
// Stacey 2026-12-01: on a freelancer's own profile, the Articles tab opens the website's own article pages
// ("Write an article on the Lawfecta website" and "Manage my articles") when their plan may write one, and otherwise
// says which plan does, with "See plans". Someone else's profile shows neither. Renders D.profilePage from shared/dela-core.js.
const fs = require("fs");
const { chromium } = require("playwright");

const core = fs.readFileSync("shared/dela-core.js", "utf8");
let failed = 0;
function check(ok, what) { console.log((ok ? "PASS " : "FAIL ") + what); if (!ok) failed++; }

async function render(page, own, x, o) {
  await page.setContent("<div id='host'></div>");
  await page.addScriptTag({ content: core });
  return page.evaluate(([own, x, o]) => {
    const host = document.getElementById("host");
    window.DELA.profilePage(host, Object.assign({ name: "Pat Nurse", person_id: "p1", services: [], articles: [], articles_ok: true }, x), Object.assign({ own: own, tab: "articles" }, o));
    const q = (sel) => host.querySelector(sel);
    return {
      write: q("#tp-article-write") && q("#tp-article-write").getAttribute("href"),
      writeText: q("#tp-article-write") && q("#tp-article-write").textContent,
      newTab: q("#tp-article-write") && q("#tp-article-write").getAttribute("target"),
      manage: q("#tp-article-manage") && q("#tp-article-manage").getAttribute("href"),
      plan: q("#tp-article-plan") && q("#tp-article-plan").textContent,
      planLink: q("#tp-article-plan a") && q("#tp-article-plan a").getAttribute("href"),
      text: host.textContent,
    };
  }, [own, x, o]);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on("pageerror", (e) => check(false, "no page error: " + e.message));

  let r = await render(page, true, {}, { articlesWrite: "/account/articles/add", articlesManage: "/account/articles/view" });
  check(r.write === "/account/articles/add" && r.writeText === "Write an article on the Lawfecta website", "Plus or higher: the write button opens the website's add page");
  check(r.newTab === "_blank", "it opens in a new tab, so DELA stays open");
  check(r.manage === "/account/articles/view", "Manage my articles opens the website's list of their articles");
  check(!r.plan, "no plan note when the plan may write");

  r = await render(page, true, {}, { articlesMinPlan: "Plus", articlesUpgrade: "/account/upgrade" });
  check(!r.write && !r.manage, "Free: no write or manage button");
  check(r.plan && r.plan.includes("comes with the Plus membership or higher on the website") && r.planLink === "/account/upgrade", "Free: told which plan writes articles, with the website's upgrade page (" + r.plan + ")");

  r = await render(page, false, { articles: [{ title: "How I build a chronology", text: "Start with the intake notes.", at: "2026-11-01" }] }, {});
  check(!r.write && !r.manage && !r.plan, "someone else's profile: neither the buttons nor the plan note");
  check(r.text.includes("How I build a chronology"), "their articles still show");

  await browser.close();
  console.log(failed ? failed + " failed" : "all passed");
  process.exit(failed ? 1 : 0);
})();
