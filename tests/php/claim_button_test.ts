// deno test -A tests/php/claim_button_test.ts   (needs php)
// Step 101 (Stacey 2026-12-01: "The old profiles should never show"): every website profile page sends its visitor to
// the member's page in DELA, which decides between the claim page, the Talent profile and a short card.
import { assert } from "jsr:@std/assert@1.0.19";

async function render(shown: number, plan: number, viewer: number, bd = false): Promise<string> {
  const out = await new Deno.Command("php", { args: ["tests/php/render_claim_button.php", String(shown), String(plan), String(viewer), ...(bd ? ["bd"] : [])] }).output();
  assert(out.success, new TextDecoder().decode(out.stderr));
  return new TextDecoder().decode(out.stdout);
}

Deno.test("a claim listing's page goes to DELA", async () => {
  const html = await render(710, 6, 0);
  assert(html.includes('location.replace("/profile?m=710")') && html.includes("visibility:hidden"), html);
});

Deno.test("any member's page goes to DELA, signed in or not, the owner included", async () => {
  assert((await render(688, 3, 0)).includes('location.replace("/profile?m=688")'));
  assert((await render(688, 3, 688)).includes('location.replace("/profile?m=688")'));
  assert((await render(711, 15, 686)).includes('location.replace("/profile?m=711")'));
});

Deno.test("the Lawfecta Team can still open the old page with bd=1; no member, no redirect", async () => {
  assert(!(await render(688, 3, 0, true)).includes("location.replace"));
  assert(!(await render(0, 3, 0)).includes("location.replace"));
});
