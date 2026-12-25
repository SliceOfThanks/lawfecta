// Browser test of the fix for the empty space above the header (Stacey 2026-12-25, phone and computer).
// The website's editor wraps the DELA-App widget in a paragraph. The browser splits it into an empty paragraph above
// the app and one below, and the website's stylesheet gives every paragraph a 10 pixel bottom margin, so the app
// started 10 pixels down the page. The app now hides an empty paragraph right beside it when it starts.
// Checked at a phone width and a computer width: the app starts at the very top; a paragraph with words stays.
// Needs no test server: the page is built here, with the website's paragraph rule, and shared/dela-core.js.
//   node tests/pw/page-gap-test.js
const { chromium } = require("playwright");
const path = require("path");
const assert = require("assert");

const CORE = path.join(__dirname, "..", "..", "shared", "dela-core.js");
// The /dela page as the website sends it: the widget's box and its script inside one paragraph
const PAGE = (before) => "<!doctype html><html><head><style>body{margin:0}p{margin:0 0 10px}</style></head><body>" +
  "<main><div class='web-page-content'>" + before + "<p><div id='dela-app'>Loading</div><script>window.widgetRan = 1;</script></p></div></main></body></html>";

(async () => {
  const browser = await chromium.launch();
  let n = 0;
  for (const [w, h, name] of [[393, 760, "phone"], [1440, 900, "computer"]]) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    const top = () => page.evaluate(() => Math.round(document.getElementById("dela-app").getBoundingClientRect().top + window.scrollY));

    await page.setContent(PAGE(""));
    assert.strictEqual(await top(), 10, name + ": before the app starts, the empty paragraph holds it 10 pixels down");
    await page.addScriptTag({ path: CORE });
    await page.evaluate(() => { window.DELA.mount(document.getElementById("dela-app")); });
    assert.strictEqual(await top(), 0, name + ": the app starts at the very top of the page"); n++;
    const below = await page.evaluate(() => { const r = document.getElementById("dela-app"), box = r.parentNode; return Math.round(box.getBoundingClientRect().bottom - r.getBoundingClientRect().bottom); });
    assert.strictEqual(below, 0, name + ": no empty paragraph is left under the app"); n++;

    // A paragraph with words above the app is the website's own content: it stays, with its margin
    await page.setContent(PAGE("<p id='keep'>A notice from the website</p>"));
    await page.addScriptTag({ path: CORE });
    await page.evaluate(() => { window.DELA.mount(document.getElementById("dela-app")); });
    const keep = await page.evaluate(() => { const k = document.getElementById("keep"); return { shown: getComputedStyle(k).display !== "none", gap: Math.round(document.getElementById("dela-app").getBoundingClientRect().top - k.getBoundingClientRect().bottom) }; });
    assert.ok(keep.shown, name + ": a paragraph with words is still shown"); n++;
    assert.strictEqual(keep.gap, 10, name + ": and it keeps its own margin"); n++;
    await page.context().close();
  }
  await browser.close();
  console.log("page-gap-test: " + n + " checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
