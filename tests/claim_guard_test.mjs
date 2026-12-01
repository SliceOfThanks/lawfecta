// node --test tests/claim_guard_test.mjs
// Step 101 guard (Stacey 2026-12-01). Several chats release to the same site from different branches, and a release
// from a branch without the claim work took the claim fixes off the site (839d88d, 2026-11-30). This test fails on any
// branch that is missing them, so that branch cannot pass Tests and cannot be released.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const has = (p) => existsSync(new URL("../" + p, import.meta.url));

test("the claim page and its widgets are here", () => {
  for (const f of ["app/dela-claim.js", "widgets/DELA-Claim.php", "widgets/DELA-ClaimButton.php"]) assert.ok(has(f), "missing " + f);
  const page = read("app/dela-claim.js");
  assert.ok(page.includes("D.profilePage"), "the claim page shows the real Talent profile");
  assert.ok(!/minlength: "/.test(page), "no browser minlength on the password box");
  assert.ok(read("shared/dela-core.js").includes("D.profilePage = function"), "the shared Talent profile renderer");
});

test("the claim routes and the trial notice are here", () => {
  const api = read("supabase/functions/api/app.ts");
  for (const r of ["GET /public/claim", "POST /public/claim/code", "POST /public/claim/confirm", "POST /public/claim/password", "POST /public/claim/remove", "dela_claim_trial_of", "claim_prepare_save", "GET /public/profile", "/admin/profile-links"]) assert.ok(api.includes(r), "missing " + r);
  const app = read("app/dela-app.js");
  assert.ok(app.includes("claimTrialNote"), "the trial notice on Home and Subscription");
  assert.ok(app.includes("D.profilePage"), "Talent uses the shared profile renderer");
});

test("the claim migrations are here", () => {
  const names = readdirSync(new URL("../supabase/migrations/", import.meta.url));
  for (const m of ["0189_claim_in_dela.sql", "0192_claim_signed_in_not_claimed.sql", "0193_claim_trial_shown.sql", "0197_claim_prepared.sql", "0200_public_profile.sql"]) assert.ok(names.includes(m), "missing migration " + m);
});
