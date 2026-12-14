// Tests for tests/lib/bd_ids.ts: every test file gets website member numbers no other file gets (GitHub Tests run
// 49342795432, 2026-12-14, "people_bd_member_id_key"). Run after tools/dbtest.sh:   deno test -A tests/lib/bd_ids_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { pool } from "./pg_rpc.ts";
import { BLOCK_SIZE, FIRST, LAST, memberBlock } from "./bd_ids.ts";

Deno.test("each call gives a block that no other call gives, and the blocks never overlap", async () => {
  const blocks = await Promise.all(Array.from({ length: 20 }, () => memberBlock()));
  assertEquals(new Set(blocks).size, blocks.length, "no block is given twice, even when files ask at the same moment");
  const sorted = [...blocks].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) assert(sorted[i] - sorted[i - 1] >= BLOCK_SIZE, "a block ends before the next one starts");
  for (const b of blocks) assert(b >= FIRST && b + BLOCK_SIZE <= LAST, "inside the test range: " + b);
});

Deno.test("the test range is clear of real website members and of the SQL tests' people", async () => {
  assert(FIRST >= 100_000_000, "real website members have small numbers, such as 2396 to 2399, and the SQL tests stay below 100_000_000");
  assert(String(LAST - 1).length <= 9, "Dela AI accepts website member numbers of at most 9 digits");
  assert(998000113 < FIRST || 998000113 >= LAST, "supabase/tests/one_profile_test.sql uses 998000113");
  // The SQL tests in supabase/tests run first on the same database; none of their people sits in a block
  const b = await memberBlock();
  const r = (await pool.query("select count(*)::int n from people where bd_member_id between $1 and $2", [b, b + BLOCK_SIZE - 1])).rows[0];
  assertEquals(r.n, 0, "a new block holds nobody yet");
});

Deno.test("two test files that make a person with the same n get different numbers", async () => {
  const fileA = await memberBlock(), fileB = await memberBlock();
  for (let n = 0; n < 100; n++) assert(fileA + n !== fileB + n);
  await pool.query("insert into people (bd_member_id, display_name) values ($1, 'Block A'), ($2, 'Block B')", [fileA + 1, fileB + 1]);
  await pool.query("delete from people where bd_member_id in ($1, $2)", [fileA + 1, fileB + 1]);
});

Deno.test("close the database pool", async () => {
  await pool.end();
});
