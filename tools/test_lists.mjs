// node tools/test_lists.mjs
// Checks that the Tests workflow really runs every test file (used by the "Every test file is run below" step).
// A browser suite runs only when it has a line of its own that starts it with node, for example
//   SHOTS=shots node tests/pw/claim-page-test.js
// "node a.js b.js" runs a.js only and hands b.js to it as an argument, so b.js would never run (found 2026-12-01).
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const WORKFLOW = ".github/workflows/tests.yml";
const NUMBERS_CHECK = "tests/lib/test_numbers_test.ts";

// The words of one workflow line, with leading NAME=value settings dropped.
function command(line) {
  const words = line.trim().split(/\s+/).filter(Boolean);
  while (words.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[0])) words.shift();
  return words;
}

// Returns a list of problems (empty when the workflow runs every file).
export function check(workflow, files) {
  const problems = [];
  const lines = workflow.split("\n");
  const own = new Set(); // browser suites started by a "node <file>" line of their own
  for (const line of lines) {
    const w = command(line);
    if (w[0] !== "node" || w[1] === "--test") continue;
    const scripts = w.slice(1).filter((x) => x.endsWith(".js") || x.endsWith(".mjs"));
    if (scripts.length > 1) problems.push("One node command starts only its first file; put each on its own line: " + line.trim());
    if (w.length === 2) own.add(w[1]);
  }
  // The check of the test numbers reads what every API test file left behind, so it stays last on its deno test line.
  // A file added after it would run unseen by that check (AI review, GitHub issue 127).
  for (const line of lines) {
    const w = command(line);
    if (w.includes(NUMBERS_CHECK) && w.includes("deno") && w[w.length - 1] !== NUMBERS_CHECK) {
      problems.push("Keep " + NUMBERS_CHECK + " last on its line and add new test files before it: " + w[w.length - 1] + " comes after it");
    }
  }
  for (const f of files) {
    if (/^tests\/pw\/.*-test\.js$/.test(f)) {
      if (!own.has(f)) problems.push("Not run by the Tests workflow (needs its own line: SHOTS=shots node " + f + "): " + f);
    } else if (!workflow.includes(" " + f)) {
      problems.push("Not run by the Tests workflow: " + f);
    }
  }
  return problems;
}

// Every test file in the repo that the workflow must run.
export function testFiles(root = ROOT) {
  const list = (dir, ok) => readdirSync(root + dir).filter(ok).sort().map((n) => dir + "/" + n);
  return [
    ...list("supabase/functions/api", (n) => n.endsWith("_test.ts")),
    ...list("tests/php", (n) => n.endsWith("_test.ts")),
    ...list("tests/lib", (n) => n.endsWith("_test.ts")),
    ...list("tests/pw", (n) => n.endsWith("-test.js")),
    ...list("tests", (n) => n.endsWith("_test.mjs")),
  ];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const problems = check(readFileSync(ROOT + WORKFLOW, "utf8"), testFiles());
  for (const p of problems) console.log(p);
  if (problems.length) process.exit(1);
  console.log("Every test file is run by the Tests workflow");
}
