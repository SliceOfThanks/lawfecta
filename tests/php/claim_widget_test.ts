// deno test -A tests/php/claim_widget_test.ts
// Step 101: the website saves the DELA-Claim widget's script on one line (seen on www.lawfecta.co/claim, 2026-11-30).
// The script must still run that way: it replaces "Loading your listing..." with "Loading your listing, one moment...".
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";

function runOneLine(file: string): { html: string; fetched: string[] } {
  const src = Deno.readTextFileSync(file);
  const script = src.slice(src.indexOf("<script>") + 8, src.indexOf("</script>"));
  const oneLine = script.split("\n").map((l) => l.trim()).join("  ");
  const attrs: Record<string, string> = { "data-api-staging": "https://api.test" };
  const root = { innerHTML: "<p>Loading your listing...</p>", getAttribute: (k: string) => attrs[k] ?? null, setAttribute: (k: string, v: string) => { attrs[k] = v; }, querySelector: () => null };
  const fetched: string[] = [];
  const document = { getElementById: () => root, createElement: () => ({}), body: { appendChild: () => {} } };
  const fetch = (u: string) => { fetched.push(u); return new Promise(() => {}); };
  new Function("document", "fetch", "setTimeout", oneLine)(document, fetch, () => 0);
  return { html: root.innerHTML, fetched };
}

Deno.test("Fix: the claim widget runs when the website puts its script on one line", () => {
  const r = runOneLine("widgets/DELA-Claim.php");
  assert(r.html.includes("Loading your listing, one moment..."), "the script ran: " + r.html);
  assertEquals(r.fetched, ["https://api.test/bootstrap"], "it asks DELA's server for the version");
});

Deno.test("the security page widget runs on one line too", () => {
  const r = runOneLine("widgets/DELA-Security.php");
  assert(r.html.includes("one moment"), r.html);
});
