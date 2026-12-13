// Member numbers made from the clock must never clash between test files.
// Every test file runs on one database in one "deno test" call. A file builds its numbers as
// base + RUN * 10 + n (RUN comes from the clock, read at a different moment in each file), which
// spans about 10,000,000 numbers. So each such base needs a block that no other file touches:
// 100_000_000 + k * 20_000_000, a different k for every range. No database needed.
// Run:   deno test -A supabase/functions/api/test_numbers_test.ts
import { assertEquals } from "jsr:@std/assert@1.0.19";

const FLOOR = 100_000_000; // below this live the fixed numbers tests and seeds use
const SPAN = 10_000_100; // RUN * 10 is under 10,000,000; a little room for the last + n
const DIRS = ["supabase/functions/api", "tests/php"];
const CLOCK = /(\d{1,3}(?:_\d{3})+) \+ \(?(?:RUN|Date\.now)/g;

Deno.test("clock-made member numbers: every test file has a range of its own", () => {
  const root = new URL("../../../", import.meta.url);
  const found: Array<{ file: string; line: number; base: number }> = [];
  for (const dir of DIRS) {
    for (const e of Deno.readDirSync(new URL(dir + "/", root))) {
      if (!e.isFile || !e.name.endsWith("_test.ts") || e.name === "test_numbers_test.ts") continue;
      const lines = Deno.readTextFileSync(new URL(dir + "/" + e.name, root)).split("\n");
      lines.forEach((text, i) => {
        for (const m of text.matchAll(CLOCK)) found.push({ file: dir + "/" + e.name, line: i + 1, base: Number(m[1].replaceAll("_", "")) });
      });
    }
  }
  const low = found.filter((f) => f.base < FLOOR).map((f) => `${f.file}:${f.line} uses ${f.base}`);
  assertEquals(low, [], "a base under 100_000_000 sits where other files' numbers can land; give it a free block (100_000_000 + k * 20_000_000)");
  const clash: string[] = [];
  const sorted = found.filter((f) => f.base >= FLOOR).sort((a, b) => a.base - b.base);
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length && sorted[j].base <= sorted[i].base + SPAN; j++) {
      if (sorted[j].file !== sorted[i].file) clash.push(`${sorted[i].file}:${sorted[i].line} (${sorted[i].base}) and ${sorted[j].file}:${sorted[j].line} (${sorted[j].base})`);
    }
  }
  assertEquals(clash, [], "two test files can make the same member number; move one to a free block");
});
