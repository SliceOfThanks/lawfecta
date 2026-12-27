// Made-up website numbers for the API tests: a member number (people.bd_member_id), a post, a category, a plan.
// Each call hands out a block of 1,000 whole numbers that no other test file gets, and no later run on the same
// database gets again. Test use only.
//
//   import { numberBlock } from "../../../tests/lib/test_numbers.ts";
//   const BD = await numberBlock();   // once, at the top of the test file; a second kind of number takes a second block
//   const bd = BD + n;                // n from 0 to 999
//
// Why (GitHub Tests run 49977950772, 2026-12-17): every test file built its member numbers from the clock, for example
// 8_600_000 + RUN * 10 + n with RUN = Date.now() % 1000000, and the files' first numbers were only 100,000 apart. So
// two files picked the same numbers whenever they loaded a whole number of ten seconds apart. In that run
// nudges_test.ts (8_960_000) loaded exactly 36.000 seconds before library_areas_test.ts (8_600_000), and the run failed
// with: duplicate key value violates unique constraint "people_bd_member_id_key".
// All the test files share one database and each runs in its own worker, so the numbers are handed out by that
// database: a sequence made here the first time a test asks. tools/rules_check.py (rule test-number-from-clock)
// refuses a test file that builds such a number from the clock again.
import { pool } from "./pg_rpc.ts";

/** How many numbers one block holds: block, block + 1, ... block + 999. */
export const BLOCK = 1000;
// 30,000,000 to 89,999,999. Positive (the people table asks for that), eight digits like the numbers the tests used
// before, and inside a 32-bit whole number (a website category number is one). Nothing else lives there: the
// database tests in supabase/tests leave people up to 1,250,103, their other fixed numbers are 24,012,345 and below or
// 96,000,001 and above, and the real accounts on the site are far lower (686, 2396 to 2399) or far higher (99...).
export const FIRST = 30_000_000, BLOCKS = 60_000;
const SEQUENCE = "dela_test_number_blocks";

/** The first number of a block that is this caller's alone. Use it and the 999 numbers after it. */
export async function numberBlock(): Promise<number> {
  // The lock makes two test files that start at the same moment (deno test --parallel) take turns making the sequence
  await pool.query(`do $$ begin
    if to_regclass('public.${SEQUENCE}') is null then
      perform pg_advisory_xact_lock(7305001);
      create sequence if not exists public.${SEQUENCE} minvalue 0 start 0 maxvalue ${BLOCKS - 1} no cycle;
    end if;
  end $$`);
  let k: number;
  try {
    k = Number((await pool.query(`select nextval('public.${SEQUENCE}') as k`)).rows[0].k);
  } catch (e) {
    throw new Error("This test database has handed out all " + BLOCKS + " blocks of test numbers. Build it again with tools/dbtest.sh.", { cause: e });
  }
  return FIRST + k * BLOCK;
}
