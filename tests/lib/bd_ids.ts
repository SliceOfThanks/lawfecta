// Website member numbers (people.bd_member_id) for test people. Test use only.
//
// Each test file takes its own block of numbers from one sequence in the test database, so two files in the same
// run can never make the same person (GitHub Tests run 49342795432, 2026-12-14: library_invites_test.ts and another
// file both took 8_970_000 + RUN * 10 + n and failed with "people_bd_member_id_key"). The sequence keeps counting
// when the tests run again on the same database, so a second run never meets the first run's people either.
//
//   import { memberBlock } from "../../../tests/lib/bd_ids.ts";
//   const BD = await memberBlock();      // BD .. BD + BLOCK_SIZE - 1 belong to this file alone
//   const bd = BD + n;                   // a second kind of number in the same file: BD + 10_000 + n, and so on
//
// The numbers run from 200_000_000 to 899_999_999: far above real website members (a few thousand, such as 2396 to
// 2399), clear of the numbers the SQL tests in supabase/tests use (below 100_000_000, and 998000113), and never more
// than 9 digits, the most Dela AI accepts as a website member number (app.ts checks /^[0-9]{1,9}$/).
import { pool } from "./pg_rpc.ts";

export const FIRST = 200_000_000;
export const BLOCK_SIZE = 100_000;
export const LAST = 900_000_000; // the blocks stay below this, so every number has 9 digits

let seqReady: Promise<void> | null = null;

async function ensureSequence() {
  for (let attempt = 0; ; attempt++) {
    try {
      await pool.query("create sequence if not exists test_member_blocks");
      return;
    } catch (e) {
      // Two files starting at the same moment can both try to create it; the second one finds it made
      if (attempt >= 2) throw e;
    }
  }
}

/** The first number of a block of BLOCK_SIZE website member numbers that no other test file gets. */
export async function memberBlock(): Promise<number> {
  seqReady ??= ensureSequence();
  await seqReady;
  const k = Number((await pool.query("select nextval('test_member_blocks') as k")).rows[0].k);
  const first = FIRST + k * BLOCK_SIZE;
  if (first + BLOCK_SIZE > LAST) throw new Error("test member numbers ran out: run tools/dbtest.sh for a fresh test database");
  return first;
}
