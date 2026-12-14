// Step 132 (AI review, issue 103): tools/deploy_function.sh refuses a commit that does not contain the version the
// pages run, the same rule as dela_code_release. The tools it calls (git, gh, curl, npx) are stand-ins here: nothing is
// deployed and nothing reaches GitHub or Supabase.
// Run: node --test tests/deploy_function_test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const SHA = "a".repeat(40), LIVE = "b".repeat(40);
const SCRIPT = process.env.DEPLOY_SCRIPT || "tools/deploy_function.sh";

function run({ compare = "ahead", live = LIVE, tests = "success" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "deploy-"));
  mkdirSync(join(dir, "tools"));
  mkdirSync(join(dir, "bin"));
  copyFileSync(SCRIPT, join(dir, "tools", "deploy_function.sh"));
  const stub = (name, body) => {
    writeFileSync(join(dir, "bin", name), "#!/bin/bash\n" + body + "\n");
    chmodSync(join(dir, "bin", name), 0o755);
  };
  stub("git", `if [ "$1" = rev-parse ]; then echo ${SHA}; fi`);
  stub("gh", `if [ "$1" = run ]; then echo ${tests}; elif [ "$1" = api ]; then echo "$2" >> "${dir}/asked"; echo "${compare}"; fi`);
  stub("curl", `echo '{"ok":true,"code_version":"${live}"}'`);
  stub("npx", `echo deployed >> "${dir}/deployed"`);
  const r = spawnSync("bash", [join(dir, "tools", "deploy_function.sh"), SHA], {
    encoding: "utf8",
    env: { ...process.env, PATH: join(dir, "bin") + ":" + process.env.PATH },
  });
  return {
    code: r.status,
    out: r.stdout + r.stderr,
    deployed: existsSync(join(dir, "deployed")),
    asked: existsSync(join(dir, "asked")) ? readFileSync(join(dir, "asked"), "utf8").trim() : "",
  };
}

test("a commit that contains the version the pages run is deployed, after GitHub was asked in that order", () => {
  for (const compare of ["ahead", "identical"]) {
    const r = run({ compare });
    assert.equal(r.code, 0, r.out);
    assert.equal(r.deployed, true, compare);
    assert.equal(r.asked, `repos/SliceOfThanks/lawfecta/compare/${LIVE}...${SHA}`);
  }
});

test("a commit that does not contain the version the pages run is refused, and nothing is deployed", () => {
  for (const compare of ["diverged", "behind", ""]) {
    const r = run({ compare });
    assert.equal(r.code, 2, r.out);
    assert.equal(r.deployed, false, `GitHub said ${compare || "nothing"}`);
    assert.match(r.out, /does not contain/);
    assert.match(r.out, /Nothing was deployed/);
  }
});

test("when the health page does not say which version the pages run, nothing is deployed", () => {
  const r = run({ live: "" });
  assert.equal(r.code, 2, r.out);
  assert.equal(r.deployed, false);
  assert.match(r.out, /Could not read the version the pages run/);
});

test("the commit the pages already run is deployed without asking GitHub", () => {
  const r = run({ live: SHA, compare: "diverged" });
  assert.equal(r.code, 0, r.out);
  assert.equal(r.deployed, true);
  assert.equal(r.asked, "");
});

test("the older checks still hold: GitHub Tests must have passed", () => {
  const r = run({ tests: "failure" });
  assert.equal(r.code, 2, r.out);
  assert.equal(r.deployed, false);
});
