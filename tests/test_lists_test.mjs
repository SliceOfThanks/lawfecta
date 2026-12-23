// node --test tests/test_lists_test.mjs
// The Tests workflow must really run every test file. "node a.js b.js" ran only a.js, so the claim page suite
// (tests/pw/claim-page-test.js) never ran in GitHub although the old check counted it (found 2026-12-01).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { check, testFiles } from "../tools/test_lists.mjs";

const workflow = readFileSync(new URL("../.github/workflows/tests.yml", import.meta.url), "utf8");

test("the Tests workflow runs every test file in this repo", () => {
  assert.deepEqual(check(workflow, testFiles()), []);
});

test("the claim page suite has a node line of its own", () => {
  assert.ok(testFiles().includes("tests/pw/claim-page-test.js"));
  assert.ok(workflow.split("\n").some((l) => l.trim() === "SHOTS=shots node tests/pw/claim-page-test.js"));
});

test("two files after one node are caught", () => {
  const bad = "      SHOTS=shots node tests/pw/a-test.js tests/pw/b-test.js\n";
  const problems = check(bad, ["tests/pw/a-test.js", "tests/pw/b-test.js"]);
  assert.ok(problems.some((p) => p.startsWith("One node command starts only its first file")));
  assert.ok(problems.some((p) => p.endsWith(": tests/pw/b-test.js")), "b-test.js is reported as not run");
});

test("a browser suite named only in a comment or another command is caught", () => {
  const bad = "# tests/pw/a-test.js\n      echo tests/pw/a-test.js\n";
  assert.equal(check(bad, ["tests/pw/a-test.js"]).length, 1);
});

test("one file per node line passes, with or without settings in front", () => {
  const good = "      SHOTS=shots node tests/pw/a-test.js\n      node tests/pw/b-test.js\n      node --test tests/x_test.mjs tests/y_test.mjs\n";
  assert.deepEqual(check(good, ["tests/pw/a-test.js", "tests/pw/b-test.js", "tests/x_test.mjs", "tests/y_test.mjs"]), []);
});

test("other test files only need to be named on a command", () => {
  assert.deepEqual(check("  npx deno test -A tests/php/auth_test.ts\n", ["tests/php/auth_test.ts"]), []);
  assert.equal(check("  npx deno test -A\n", ["tests/php/auth_test.ts"]).length, 1);
});

test("the check of the test numbers stays last on its line (AI review, GitHub issue 127)", () => {
  const files = ["supabase/functions/api/a_test.ts", "supabase/functions/api/b_test.ts", "tests/lib/test_numbers_test.ts"];
  const last = "  npx deno test -A supabase/functions/api/a_test.ts supabase/functions/api/b_test.ts tests/lib/test_numbers_test.ts\n";
  assert.deepEqual(check(last, files), []);
  const after = "  npx deno test -A supabase/functions/api/a_test.ts tests/lib/test_numbers_test.ts supabase/functions/api/b_test.ts\n";
  const problems = check(after, files);
  assert.equal(problems.length, 1);
  assert.ok(problems[0].startsWith("Keep tests/lib/test_numbers_test.ts last") && problems[0].includes("supabase/functions/api/b_test.ts"));
});
