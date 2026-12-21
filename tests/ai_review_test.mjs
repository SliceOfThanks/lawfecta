// Tests for tools/ai_review.mjs without calling the real API.
// node --test tests/ai_review_test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ask, costOf, textOf, REVIEWERS, marker, reviewedRange, earlierReview } from "../tools/ai_review.mjs";

test("cost is measured from the token counts", () => {
  const usage = { input_tokens: 1_000_000, output_tokens: 100_000, cache_creation_input_tokens: 0, cache_read_input_tokens: 1_000_000 };
  assert.equal(costOf(usage, "claude-opus-5-5").toFixed(2), (4 + 2 + 0.2).toFixed(2));
  assert.equal(costOf(usage, "some-other-model"), null);
});

test("a declined review is reported, not hidden", () => {
  assert.match(textOf({ stop_reason: "refusal", content: [] }), /declined/);
  assert.equal(textOf({ stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text: "No problems found in this area." }] }), "No problems found in this area.");
});

test("each reviewer shares one cached copy of the changes and keeps refusal fallbacks on", async () => {
  let req;
  const fake = { beta: { messages: { create: async (r) => { req = r; return { content: [], usage: {} }; } } } };
  await ask(fake, "RULES AND DIFF", "You are the Security reviewer.");
  assert.equal(req.model, "claude-opus-5-5");
  assert.equal(req.fallbacks, "default");
  assert.deepEqual(req.betas, ["server-side-fallback-2026-07-01"]);
  assert.equal(req.messages[0].content[0].cache_control.type, "ephemeral");
  assert.equal(req.messages[0].content[1].text, "You are the Security reviewer.");
  assert.equal(REVIEWERS.length, 4);
});

test("without the API key it says what to set up and does not fail", () => {
  const out = join(mkdtempSync(join(tmpdir(), "rev-")), "r.md");
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY;
  execFileSync("node", ["tools/ai_review.mjs", "--base", "HEAD~1", "--out", out], { env });
  assert.match(readFileSync(out, "utf8"), /waiting on setup: add the ANTHROPIC_API_KEY secret/);
});

test("a release is reviewed once: the same commits again, or a second look after fixes, is skipped", () => {
  const A = "a".repeat(40), B = "b".repeat(40), C = "c".repeat(40), D = "d".repeat(40);
  const issues = [
    { number: 7, body: "# AI review of aaaaaaa..bbbbbbb\n\nold style, short ids only" },
    { number: 9, body: `# AI review of ddddddd..ccccccc\n${marker(D, C)}\n` },
    { number: 3, body: "DELA health report" },
  ];
  assert.deepEqual(reviewedRange(issues[1].body), { base: D, head: C });
  assert.deepEqual(earlierReview(issues, A, B), { number: 7, why: "same" });
  assert.deepEqual(earlierReview(issues, D, C), { number: 9, why: "same" });
  // a later commit of the same work, from the same starting commit
  assert.deepEqual(earlierReview(issues, A, C, (older, newer) => older === "bbbbbbb" && newer === C), { number: 7, why: "fixes" });
  // another chat's release from the same starting commit is a different release
  assert.equal(earlierReview(issues, A, C, () => false), null);
  // a new starting commit (the site moved on) is a new release
  assert.equal(earlierReview(issues, B, C, () => true), null);
});

test("a skipped review says which issue covers it, spends nothing and tells the workflow; --again reviews anyway", () => {
  const dir = mkdtempSync(join(tmpdir(), "rev-"));
  const out = join(dir, "r.md"), seen = join(dir, "seen.json"), ghOut = join(dir, "gh-out");
  const base = execFileSync("git", ["rev-parse", "HEAD~1"], { encoding: "utf8" }).trim();
  const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  writeFileSync(seen, JSON.stringify([{ number: 41, body: `# AI review of x\n${marker(base, head)}` }]));
  writeFileSync(ghOut, "");
  const env = { ...process.env, GITHUB_OUTPUT: ghOut };
  delete env.ANTHROPIC_API_KEY;
  execFileSync("node", ["tools/ai_review.mjs", "--base", "HEAD~1", "--head", "HEAD", "--out", out, "--seen", seen], { env });
  assert.match(readFileSync(out, "utf8"), /already reviewed in issue 41\. No second review was run/);
  assert.match(readFileSync(ghOut, "utf8"), /skipped=true/);
  execFileSync("node", ["tools/ai_review.mjs", "--base", "HEAD~1", "--head", "HEAD", "--out", out, "--seen", seen, "--again"], { env });
  assert.match(readFileSync(out, "utf8"), /waiting on setup/);
});
