// node tests/pw/no-website-dashboard-test.js
// Stacey 2026-12-01: a member who reaches the website's own member dashboard (/account/home), for example from the
// "you are logged in, go to your dashboard" link, must land on /dela instead. Checks widgets/DELA-No-Website-Dashboard.html
// in a real browser on a fake copy of the website, as written and squeezed onto one line (the website may do that).
const fs = require("fs");
const { chromium } = require("playwright");

const snippet = fs.readFileSync("widgets/DELA-No-Website-Dashboard.html", "utf8");
const oneLine = snippet.split("\n").map((l) => l.trim()).join(" ");
const SITE = "http://site.test";

let failed = 0;
function check(ok, what) {
  console.log((ok ? "PASS " : "FAIL ") + what);
  if (!ok) failed++;
}

async function run(label, head) {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const seen = [];
  await page.route(SITE + "/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    seen.push(path);
    const body = path === "/dela" ? "<h1>DELA</h1>"
      : path.toLowerCase().startsWith("/account") ? "<h1>Website page " + path + "</h1>"
      : "<p>You are logged in. <a id='dash' href='/account/home'>Go to your dashboard</a> <a id='bare' href='/account/'>Account</a>" +
        " <a id='abs' href='" + SITE + "/Account/Home?x=1'>Home</a> <a id='up' href='/account/upgrade'>Upgrade</a>" +
        " <a id='other' href='http://other.test/account/home'>Other site</a></p>";
    route.fulfill({ status: 200, contentType: "text/html", body: "<html><head>" + head + "</head><body>" + body + "</body></html>" });
  });

  for (const p of ["/account/home", "/account/home/", "/account", "/ACCOUNT/HOME?tab=1"]) {
    await page.goto(SITE + p);
    await page.waitForURL(SITE + "/dela");
    check((await page.textContent("h1")) === "DELA", label + ": opening " + p + " lands on /dela");
  }
  await page.goto(SITE + "/login");
  await page.goto(SITE + "/account/home");
  await page.waitForURL(SITE + "/dela");
  await page.goBack();
  check(page.url() === SITE + "/login", label + ": Back goes to the page before, not to the dashboard (" + page.url() + ")");

  await page.goto(SITE + "/login");
  check((await page.getAttribute("#dash", "href")) === "/dela", label + ": the login page's dashboard link points to /dela");
  check((await page.getAttribute("#bare", "href")) === "/dela", label + ": a link to /account/ points to /dela");
  check((await page.getAttribute("#abs", "href")) === "/dela", label + ": a full link to /Account/Home points to /dela");
  check((await page.getAttribute("#up", "href")) === "/account/upgrade", label + ": the upgrade page link is left alone");
  check((await page.getAttribute("#other", "href")) === "http://other.test/account/home", label + ": another site's link is left alone");

  // A link added after the page loaded (menus the website builds later) still goes to /dela when clicked
  await page.evaluate(() => {
    const a = document.createElement("a");
    a.id = "late";
    a.href = "/account/home";
    a.innerHTML = "<span id='late-inner'>My dashboard</span>";
    document.body.appendChild(a);
  });
  await page.click("#late-inner");
  await page.waitForURL(SITE + "/dela");
  check(true, label + ": a dashboard link added later goes to /dela");

  await page.goto(SITE + "/account/upgrade");
  check((await page.textContent("h1")) === "Website page /account/upgrade" && page.url().endsWith("/account/upgrade"), label + ": /account/upgrade still opens");
  await browser.close();
}

(async () => {
  await run("as written", snippet);
  await run("on one line", oneLine);
  console.log(failed ? failed + " failed" : "all passed");
  process.exit(failed ? 1 : 0);
})();
