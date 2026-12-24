// deno test -A tests/php/plan_flag_test.ts   (needs php)
// Stacey 2026-12-24: plan 4, Admin - Blog Author, may open the website's /account pages; everyone else goes to /dela.
// DELA-Plan-Flag sits on the /dela page and tells the browser the member's plan number, and nothing else.
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";

const flag = (n: string) => `<script>window.dela_bd_plan="${n}";</script>`;
const BS = String.fromCharCode(92);

async function run(uid: string, plan: string, logged = true, cookie = "", nodb = false): Promise<{ html: string; query: string }> {
  const args = ["tests/php/render_plan_flag.php", uid, plan, logged ? "1" : "0", cookie, ...(nodb ? ["nodb"] : [])];
  const out = await new Deno.Command("php", { args }).output();
  assert(out.success, new TextDecoder().decode(out.stderr));
  return { html: new TextDecoder().decode(out.stdout), query: new TextDecoder().decode(out.stderr) };
}
const render = async (uid: string, plan: string, logged = true, cookie = "", nodb = false) => (await run(uid, plan, logged, cookie, nodb)).html;

Deno.test("a logged-in member on plan 4 gets exactly the plan 4 flag", async () => {
  assertEquals(await render("987654", "4"), flag("4"));
});

Deno.test("a logged-in member on plan 3 gets exactly the plan 3 flag", async () => {
  assertEquals(await render("987654", "3"), flag("3"));
});

Deno.test("logged out prints 0 and asks the database nothing", async () => {
  const r = await run("0", "4", false);
  assertEquals(r.html, flag("0"));
  assertEquals(r.query, "");
});

Deno.test("a userid cookie that the website does not accept prints 0", async () => {
  const r = await run("987654", "4", false);
  assertEquals(r.html, flag("0"));
  assertEquals(r.query, "");
});

Deno.test("no users_data row prints 0, and so does a missing database name", async () => {
  assertEquals(await render("987654", "norow"), flag("0"));
  assertEquals(await render("987654", "4", true, "", true), flag("0"));
});

Deno.test("two different userid cookies print 0; the same one twice is fine", async () => {
  assertEquals(await render("987654", "4", true, "userid=111222; other=1; userid=987654"), flag("0"));
  assertEquals(await render("987654", "4", true, "userid=987654; other=1; userid=987654"), flag("4"));
});

Deno.test("a plan value that is not a number prints only digits", async () => {
  assertEquals(await render("987654", '4";alert(1)//'), flag("4"));
  assertEquals(await render("987654", '</script><script>alert(1)'), flag("0"));
  assertEquals(await render("987654", "-7"), flag("0"));
  assertEquals(await render("987654", ""), flag("0"));
});

Deno.test("the output holds no backslash and no member id", async () => {
  for (const plan of ["4", "3", '4";alert(1)//', "norow"]) {
    const html = await render("987654", plan);
    assert(!html.includes(BS), html);
    assert(!html.includes("987654"), html);
  }
});

Deno.test("the query reads only the plan of the member in the cookie, as a number", async () => {
  assertEquals((await run("987654", "4")).query, "SELECT subscription_id FROM users_data WHERE user_id=987654 LIMIT 1");
  assertEquals((await run("55 OR 1=1", "4")).query, "SELECT subscription_id FROM users_data WHERE user_id=55 LIMIT 1");
});

Deno.test("the widget code follows the website's widget rules", async () => {
  const src = await Deno.readTextFile("widgets/DELA-Plan-Flag.php");
  assert(src.startsWith("<?php"));
  assert(!src.includes(BS), "no backslash");
  assert(!src.includes("preg_"), "no regex functions");
  assert(!src.includes("https://"), "no https addresses");
  assert(!src.includes("[widget="), "no widget shortcodes");
  assert(src.includes("Version 1.0.0"));
  assert(!src.includes("dela_pass") && !src.includes("DELA_BD_SECRET"), "does not depend on DELA-Auth");
});
