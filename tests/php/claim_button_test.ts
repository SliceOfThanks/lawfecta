// deno test -A tests/php/claim_button_test.ts   (needs php)
// Step 101: the "Claim this listing" button on a profile page. It shows on claim listings to visitors only.
import { assert } from "jsr:@std/assert@1.0.19";

async function render(shown: number, plan: number, viewer: number): Promise<string> {
  const out = await new Deno.Command("php", { args: ["tests/php/render_claim_button.php", String(shown), String(plan), String(viewer)] }).output();
  assert(out.success, new TextDecoder().decode(out.stderr));
  return new TextDecoder().decode(out.stdout);
}

Deno.test("a signed-out visitor sees the button on a claim listing, with the member's claim link", async () => {
  const html = await render(710, 6, 0);
  assert(html.includes("Claim this listing") && html.includes("/claim?m=710"));
  assert((await render(711, 15, 0)).includes("/claim?m=711"), "the attorney claim plan too");
});

Deno.test("no button on a listing that is not on a claim plan", async () => {
  assert(!(await render(688, 3, 0)).includes("Claim this listing"));
});

Deno.test("Fix: the signed-in owner does not see the button on their own listing (BD encrypts the login cookie)", async () => {
  assert(!(await render(710, 6, 710)).includes("Claim this listing"), "the owner, read through getUser()");
  assert((await render(710, 6, 686)).includes("Claim this listing"), "another signed-in member still sees it");
});
