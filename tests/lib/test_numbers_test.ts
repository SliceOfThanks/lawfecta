// Tests for tests/lib/test_numbers.ts, which hands the API tests their made-up website numbers.
// Fix (GitHub Tests run 49977950772, 2026-12-17): nudges_test.ts and library_areas_test.ts built the same member
// numbers from the clock and the run failed with a duplicate key. The numbers now come from the test database.
// This file runs last in the Tests workflow, so its last check looks at what every other test file left behind.
// Run after tools/dbtest.sh:   deno test -A tests/lib/test_numbers_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { pool } from "./pg_rpc.ts";
import { BLOCK, BLOCKS, FIRST, numberBlock } from "./test_numbers.ts";

const END = FIRST + BLOCKS * BLOCK; // the first number after the range

Deno.test("every caller gets a whole block of its own, also when many ask at the same moment", async () => {
  const blocks = await Promise.all(Array.from({ length: 40 }, () => numberBlock()));
  assertEquals(new Set(blocks).size, 40, "no block is handed out twice");
  for (const b of blocks) {
    assert(Number.isInteger(b) && b >= FIRST && b + BLOCK <= END && (b - FIRST) % BLOCK === 0, "a whole block inside the range: " + b);
    assert(b + BLOCK - 1 <= 2147483647, "every number fits a 32-bit whole number, which a website category number is");
  }
});

Deno.test("a block that was just handed out is free: no person holds one of its numbers", async () => {
  const b = await numberBlock();
  assertEquals((await pool.query("select count(*)::int n from people where bd_member_id between $1 and $2", [b, b + BLOCK - 1])).rows[0].n, 0);
  // Its numbers are accepted as website member numbers, the first and the last
  const ids = (await pool.query("insert into people (bd_member_id, display_name, email) values ($1, 'Number First', 'nf@test.invalid'), ($2, 'Number Last', 'nl@test.invalid') returning id", [b, b + BLOCK - 1])).rows;
  assertEquals(ids.length, 2);
});

Deno.test("another test file never gets a block this one holds: each file runs on its own, only the database keeps them apart", async () => {
  // Each test file runs in a worker of its own with its own database connections. A second process stands in for
  // the other file here: it loads the helper fresh and takes three blocks while this file takes three.
  const lib = new URL("./", import.meta.url).href;
  const other = new Deno.Command(Deno.execPath(), {
    args: ["eval", `import { pool } from "${lib}pg_rpc.ts"; import { numberBlock } from "${lib}test_numbers.ts";
      const b = [await numberBlock(), await numberBlock(), await numberBlock()]; await pool.end(); console.log(JSON.stringify(b));`],
    stdout: "piped", stderr: "piped",
  }).spawn();
  const mine = [await numberBlock(), await numberBlock(), await numberBlock()];
  const out = await other.output();
  assert(out.success, new TextDecoder().decode(out.stderr));
  const theirs = JSON.parse(new TextDecoder().decode(out.stdout).trim().split("\n").pop()!) as number[];
  assertEquals(theirs.length, 3);
  assertEquals(new Set([...mine, ...theirs]).size, 6, "six different blocks: " + JSON.stringify({ mine, theirs }));
  // A later run on the same database goes on where this one stopped: the database remembers, not the test file
  const next = await numberBlock();
  assert(next > Math.max(...mine, ...theirs), "the next block is a new one");
});

Deno.test("no test file made up a number of its own inside the range: every one that is there came from a block", async () => {
  // Every number in the range that a table holds lies in a block that was handed out. A test file that wrote a
  // number there by itself (a fixed number, or the clock again) would sooner or later sit in a block not yet given.
  const next = FIRST + (Number((await pool.query("select last_value from public.dela_test_number_blocks")).rows[0].last_value) + 1) * BLOCK;
  const ahead = (await pool.query(`select t, v from (
      select 'people' t, bd_member_id v from people union all select 'access_list', bd_member_id from access_list
      union all select 'bd_posts.post_id', post_id from bd_posts union all select 'bd_posts', bd_member_id from bd_posts
      union all select 'claim_listings', bd_member_id from claim_listings union all select 'claims', bd_member_id from claims
      union all select 'pipeline_attorneys', bd_member_id from pipeline_attorneys union all select 'test_accounts', bd_member_id from test_accounts
      union all select 'test_members', bd_member_id from test_members union all select 'trial_members', bd_user_id from trial_members
    ) x where v >= $1 and v < $2 order by v limit 5`, [next, END])).rows;
  assertEquals(ahead, [], "numbers in the range that no block covers");
});
