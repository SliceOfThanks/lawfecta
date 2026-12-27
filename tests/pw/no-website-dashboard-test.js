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
    const body = path === "/dela" ? "<h1>Dela AI</h1><p id='q'>" + new URL(route.request().url()).search + "</p>"
      : path.toLowerCase().startsWith("/search_results") ? "<h1>Website search results</h1>"
      : path.toLowerCase().startsWith("/account") ? "<h1>Website page " + path + "</h1>"
      : "<p>You are logged in. <a id='dash' href='/account/home'>Go to your dashboard</a> <a id='bare' href='/account/'>Account</a>" +
        " <a id='abs' href='" + SITE + "/Account/Home?x=1'>Home</a> <a id='up' href='/account/upgrade'>Upgrade</a>" +
        " <a id='other' href='http://other.test/account/home'>Other site</a>" +
        " <a id='find' href='" + SITE + "/search_results'>Find talent</a> <a id='findq' href='/Search_Results/?q=paralegal'>Paralegals</a>" +
        " <a id='near' href='/search_results_help'>Help</a> <a id='otherfind' href='http://other.test/search_results'>Other search</a>" +
        " <form id='sf' action='/search_results' method='get'><input name='q' value='intake'><button id='sgo' type='submit'>Search</button></form></p>";
    route.fulfill({ status: 200, contentType: "text/html", body: "<html><head>" + head + "</head><body>" + body + "</body></html>" });
  });

  for (const p of ["/account/home", "/account/home/", "/account", "/ACCOUNT/HOME?tab=1"]) {
    await page.goto(SITE + p);
    await page.waitForURL(SITE + "/dela");
    check((await page.textContent("h1")) === "Dela AI", label + ": opening " + p + " lands on /dela");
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
  // Fix (Stacey 2026-12-12): the email verification link landed on /account/contact. Every /account page goes to /dela,
  // except the few DELA links to: upgrade (and its sub-pages), usage, bookmarks, writing articles.
  for (const p of ["/account/contact", "/Account/Contact/?verified=1", "/account/password", "/account/profile", "/account/billing"]) {
    await page.goto(SITE + p);
    await page.waitForURL(SITE + "/dela");
    check((await page.textContent("h1")) === "Dela AI", label + ": opening " + p + " lands on /dela");
  }
  for (const p of ["/account/upgrade/checkout", "/account/usage", "/account/favorite-members", "/account/articles/add", "/account/articles/view"]) {
    await page.goto(SITE + p);
    check(page.url() === SITE + p && (await page.textContent("h1")) === "Website page " + p, label + ": " + p + " still opens");
  }
  await page.goto(SITE + "/login");
  await page.evaluate(() => { const a = document.createElement("a"); a.id = "contact"; a.href = "/account/contact"; a.textContent = "Contact details"; document.body.appendChild(a); });
  await page.click("#contact");
  await page.waitForURL(SITE + "/dela");
  check(true, label + ": a link to /account/contact goes to /dela");
  // Stacey 2026-12-21: nobody opens the website's search results page; everyone goes to Talent in Dela AI.
  for (const p of ["/search_results", "/search_results/", "/Search_Results", "/search_results?q=paralegal&location_value=Denver"]) {
    await page.goto(SITE + p);
    await page.waitForURL(SITE + "/dela?tab=talent");
    check((await page.textContent("h1")) === "Dela AI" && (await page.textContent("#q")) === "?tab=talent", label + ": opening " + p + " lands on /dela?tab=talent");
  }
  await page.goto(SITE + "/login");
  await page.goto(SITE + "/search_results");
  await page.waitForURL(SITE + "/dela?tab=talent");
  await page.goBack();
  check(page.url() === SITE + "/login", label + ": Back from Talent goes to the page before, not to the search results (" + page.url() + ")");
  check((await page.getAttribute("#find", "href")) === "/dela?tab=talent", label + ": a full link to /search_results points to /dela?tab=talent");
  check((await page.getAttribute("#findq", "href")) === "/dela?tab=talent", label + ": a link to /Search_Results/ with search words points to /dela?tab=talent");
  check((await page.getAttribute("#near", "href")) === "/search_results_help", label + ": a page with a longer name is left alone");
  check((await page.getAttribute("#otherfind", "href")) === "http://other.test/search_results", label + ": another site's search link is left alone");
  check((await page.getAttribute("#dash", "href")) === "/dela", label + ": the dashboard link still points to plain /dela");
  await page.click("#sgo");
  await page.waitForURL(SITE + "/dela?tab=talent");
  check(seen.indexOf("/search_results") >= 0 && (await page.textContent("h1")) === "Dela AI", label + ": a search form sent to /search_results lands on /dela?tab=talent");
  await browser.close();
  await upgradePage(label, head);
}

// The upgrade page as the website draws it (Stacey's screenshot 2026-12-01): the site header with its own Logout,
// then a row with the account menu on the left and the upgrade form on the right.
const HEADER = "<header id='site-head'><nav><a href='/'>Lawfecta</a> <a href='/account/home'>My Account</a> <a href='/logout'>Logout</a></nav></header>";
const MENU = "<div class='col-md-3' id='menu'><div class='box'><h3>Stacey Lake</h3><a href='/pro/686'>View Public Listing</a><p>Member ID #686</p><p>Plan: Free</p>" +
  "<a href='/account/upgrade'>Upgrade Listing</a><ul><li><a href='/account/refer'>Refer and earn</a></li><li><a href='/account/home'>My Dashboard</a></li>" +
  "<li><a href='/account/profile'>Manage Listing</a></li><li><a href='/account/leads'>Manage Leads</a></li><li><a href='/account/reviews'>Manage Reviews</a></li>" +
  "<li><a href='/account/billing'>Billing Information</a></li><li><a href='/account/password'>Change Password</a></li><li><a href='/logout'>- Logout</a></li></ul></div></div>";
const FORM = "<div class='col-md-9' id='content'><div class='panel'><h2>Upgrade Your Membership Level</h2><form method='post' action='/account/upgrade'>" +
  "<label><input type='radio' name='plan' value='9'> Agency Business</label><label><input type='radio' name='plan' value='7' checked> Plus</label>" +
  "<label><input type='radio' name='plan' value='8'> Pro</label><button id='go' type='submit'>Continue with Upgrade</button></form></div></div>";
const PAGE_CSS = "<style>.row{display:flex}.col-md-3{width:25%}.col-md-9{width:75%;margin-left:0}</style>";

async function upgradePage(label, head) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const posts = [];
  await page.route(SITE + "/**", (route) => {
    const r = route.request(), path = new URL(r.url()).pathname;
    if (r.method() === "POST") { posts.push(path + " " + r.postData()); return route.fulfill({ status: 200, contentType: "text/html", body: "<html><head>" + head + "</head><body><h1>Checkout for plan</h1></body></html>" }); }
    const body = path === "/account/upgrade" ? HEADER + "<div class='container'><div class='row'>" + MENU + FORM + "</div></div>"
      : path === "/account/favorite-members" ? HEADER + "<div class='row'><div class='col-md-12' id='content'><h1>My Favorites</h1></div></div>"
      : "<h1>" + path + "</h1>";
    route.fulfill({ status: 200, contentType: "text/html", body: "<html><head>" + PAGE_CSS + head + "</head><body>" + body + "</body></html>" });
  });
  await page.goto(SITE + "/account/upgrade");
  await page.waitForSelector("#dela-back");
  check(!(await page.isVisible("#menu")), label + ": the website's account menu is hidden on the upgrade page");
  check(await page.isVisible("#site-head"), label + ": the site header (with its own Logout) stays");
  check(await page.evaluate(() => getComputedStyle(document.body).visibility) === "visible", label + ": the page is shown");
  const w = await page.evaluate(() => [document.getElementById("content").getBoundingClientRect().width, document.querySelector(".row").getBoundingClientRect().width]);
  check(Math.abs(w[0] - w[1]) < 2, label + ": the upgrade box fills the width (" + w.join(" of ") + ")");
  check((await page.getAttribute("#dela-back a", "href")) === "/dela", label + ": a Back to Dela AI link is above the upgrade box");
  await page.click("text=Pro");
  await page.click("#go");
  await page.waitForSelector("text=Checkout for plan");
  check(posts.length === 1 && posts[0] === "/account/upgrade plan=8", label + ": Continue with Upgrade sends the chosen plan to the website (" + posts.join(", ") + ")");
  check(page.url() === SITE + "/account/upgrade", label + ": and the member stays on the website's upgrade step, not sent to Dela AI");

  await page.goto(SITE + "/account/favorite-members");
  await page.waitForSelector("h1");
  check(await page.isVisible("#site-head") && await page.isVisible("h1"), label + ": a page without the menu is left as it is");
  check(await page.evaluate(() => getComputedStyle(document.body).visibility) === "visible", label + ": and is shown");
  await browser.close();
}

// Fix (Stacey 2026-12-24): "Login To Create Post" in the website's admin area logs in as Team Lawfecta (plan 4, Admin - Blog
// Author) and opens an /account page to write the post, and the script sent it to /dela. A member on plan 4 opens every
// /account page as the website draws it; everyone else still goes to /dela. The widget DELA-Plan-Flag on /dela says the plan.
async function adminPlan(label, head) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const page = await ctx.newPage();
  let plan = "4", flag = true;
  const seen = [];
  await page.route(SITE + "/**", (route) => {
    const u = new URL(route.request().url()), path = u.pathname;
    seen.push(path + u.search);
    const say = flag ? "<script>window.dela_bd_plan=\"" + plan + "\";</script>" : "";
    const body = path === "/dela" ? say + "<h1>Dela AI</h1>"
      : path === "/account/upgrade" ? HEADER + "<div class='container'><div class='row'>" + MENU + FORM + "</div></div>"
      : path.toLowerCase().startsWith("/account") ? HEADER + "<div class='row'>" + MENU + "<div class='col-md-9' id='content'><h1>Website page " + path + u.search + "</h1><form><input name='post_title'></form></div></div>"
      : "<p><a id='dash' href='/account/home'>Dashboard</a> <a id='find' href='/search_results'>Find</a></p><h1>Page " + path + "</h1>";
    route.fulfill({ status: 200, contentType: "text/html", body: "<html><head>" + PAGE_CSS + head + "</head><body>" + body + "</body></html>" });
  });
  const login = async (uid) => { await ctx.clearCookies(); if (uid) await ctx.addCookies([{ name: "userid", value: uid, url: SITE }]); };
  const lands = async (p, want, what) => {
    await page.goto(SITE + p);
    await page.waitForURL(SITE + want);
    await page.waitForSelector("h1");
    check(page.url() === SITE + want, label + ": " + what + " (" + page.url() + ")");
  };

  // Plan 4, first /account page after logging in: once through /dela, then straight back to the page asked for
  await login("2387");
  await page.goto(SITE + "/login");
  seen.length = 0;
  await lands("/account/attorney-resources/add?id=75", "/account/attorney-resources/add?id=75", "plan 4 opens the page to write an Attorney Resources post");
  check(seen.join(" ") === "/account/attorney-resources/add?id=75 /dela /account/attorney-resources/add?id=75", label + ": the first time it passes through /dela once and comes back (" + seen.join(" ") + ")");
  check(await page.isVisible("#menu") && !(await page.$("#dela-back")), label + ": plan 4 keeps the website's account menu and gets no Back to Dela AI link");
  check((await page.getAttribute("#menu a[href='/account/home']", "href")) === "/account/home", label + ": plan 4's account links are left alone");
  check(await page.evaluate(() => getComputedStyle(document.body).visibility) === "visible", label + ": the page is shown");
  // After that, every /account page opens at once
  for (const p of ["/account", "/account/home", "/account/paralegal-courses/add", "/account/events/add", "/Account/Articles/Add", "/account/contact"]) {
    seen.length = 0;
    await page.goto(SITE + p);
    await page.waitForSelector("h1");
    check(page.url() === SITE + p && seen.length === 1, label + ": plan 4 opens " + p + " without leaving it (" + seen.join(" ") + ")");
  }
  await page.goto(SITE + "/account/upgrade");
  await page.waitForSelector("#go");
  check(await page.isVisible("#menu") && !(await page.$("#dela-back")), label + ": plan 4 sees the upgrade page as the website draws it");
  await page.goto(SITE + "/about");
  check((await page.getAttribute("#dash", "href")) === "/account/home", label + ": on other pages plan 4's dashboard link is left alone");
  check((await page.getAttribute("#find", "href")) === "/dela?tab=talent", label + ": the search results link still points to Talent for plan 4");
  await lands("/search_results", "/dela?tab=talent", "plan 4 opening /search_results still lands on Talent");
  await page.click("#site-head a[href='/account/home']").catch(() => {});
  await lands("/dela", "/dela", "plan 4 can open /dela and stays there");
  check((await page.textContent("h1")) === "Dela AI", label + ": /dela does not send plan 4 anywhere when no /account page was asked for");

  // Another member in the same browser (the Team logs in as a member): the plan is not carried over
  await login("2397");
  plan = "8";
  await lands("/account/home", "/dela", "a member on another plan in the same browser goes to /dela, without the login page in between");
  await lands("/account/attorney-resources/add", "/dela", "and cannot stay on a page to write a post");
  check((await page.textContent("h1")) === "Dela AI", label + ": /dela does not send that member back");
  // The same login, but its plan was changed from 4 to another: /dela forgets it
  await login("2387");
  plan = "4";
  await lands("/account/home", "/account/home", "plan 4 again: back on /account");
  plan = "3";
  await page.goto(SITE + "/dela");
  await page.waitForSelector("h1");
  await lands("/account/home", "/dela", "after the plan is changed away from 4, /dela forgets it and /account goes to /dela");
  // The login and logout pages forget the plan
  plan = "4";
  await lands("/account/home", "/account/home", "plan 4 once more");
  plan = "8";
  await page.goto(SITE + "/logout");
  await lands("/account/home", "/dela", "after the logout page, /account goes to /dela");
  plan = "4";
  await lands("/account/home", "/account/home", "plan 4 once more after logging in");
  plan = "8";
  await page.goto(SITE + "/login/token/abc");
  await lands("/account/home", "/dela", "after a login page, /account goes to /dela");
  // Not logged in, and a visitor who writes the plan into the browser by hand for another login
  await login("");
  plan = "0";
  await lands("/account/home", "/dela", "a visitor who is not logged in goes to /dela");
  await login("2398");
  await page.evaluate(() => localStorage.setItem("dela_bd_plan", "4|2387"));
  await lands("/account/home", "/dela", "a plan remembered for another login is not used");
  // A back address that is not an /account page of this site is never followed
  plan = "4";
  await login("2387");
  for (const bad of ["//other.test/account/home", "http://other.test/account/home", "/pricing", "/accounting"]) {
    await page.goto(SITE + "/about");
    await page.evaluate((b) => sessionStorage.setItem("dela_account_back", b), bad);
    await lands("/dela", "/dela", "/dela does not follow the back address " + bad);
  }
  // Before DELA-Plan-Flag is installed nothing changes: every member goes to /dela and stays there
  flag = false;
  await page.goto(SITE + "/logout");
  seen.length = 0;
  await lands("/account/attorney-resources/add", "/dela", "without DELA-Plan-Flag on /dela, the page goes to /dela as before");
  check(seen.length === 2, label + ": and nothing goes round in a circle (" + seen.join(" ") + ")");
  await browser.close();

  // A browser that keeps nothing (storage switched off): plan 4 lands on /dela once, with no circle
  const b2 = await chromium.launch();
  const p2 = await b2.newPage();
  await p2.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new Error("off"); } }); });
  const seen2 = [];
  await p2.route(SITE + "/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    seen2.push(path);
    route.fulfill({ status: 200, contentType: "text/html", body: "<html><head>" + head + "</head><body>" + (path === "/dela" ? "<script>window.dela_bd_plan=\"4\";</script><h1>Dela AI</h1>" : "<h1>" + path + "</h1>") + "</body></html>" });
  });
  await p2.goto(SITE + "/account/home");
  await p2.waitForURL(SITE + "/dela");
  await p2.waitForTimeout(500);
  check(p2.url() === SITE + "/dela" && seen2.join(" ") === "/account/home /dela", label + ": a browser that keeps nothing lands on /dela once, no circle (" + seen2.join(" ") + ")");
  await b2.close();
}

(async () => {
  await run("as written", snippet);
  await run("on one line", oneLine);
  await adminPlan("as written", snippet);
  await adminPlan("on one line", oneLine);
  console.log(failed ? failed + " failed" : "all passed");
  process.exit(failed ? 1 : 0);
})();
