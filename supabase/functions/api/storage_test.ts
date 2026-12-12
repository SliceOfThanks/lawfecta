// The storage adapter against a stand-in for Supabase Storage.
//   deno test -A supabase/functions/api/storage_test.ts
import { assertEquals } from "jsr:@std/assert@1.0.19";
import { supabaseStorage } from "./lib/files/storage.ts";

// Text files (txt, csv, md) come back compressed, and a compressed answer has no content-length. The size must still
// be found, or every text upload stops at "The upload did not reach DELA" (ChatGPT test, 2026-11-05).
Deno.test("size: a text file whose HEAD answer has no content-length still has a size", async () => {
  const seen: string[] = [];
  const f = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input);
    seen.push((init.method ?? "GET") + " " + url.replace(/^.*\/storage\/v1/, "") + " " + JSON.stringify(init.headers ?? {}));
    if (url.includes("/object/info/")) return Response.json({ name: "a.txt", size: 173 });
    if ((init.method ?? "GET") === "HEAD") return new Response(null, { status: 200, headers: { "content-encoding": "gzip" } });
    return new Response("x".repeat(173));
  }) as typeof fetch;
  const s = supabaseStorage("https://p.supabase.co", "service", f);
  assertEquals(await s.size("org/conf/a.txt"), 173);
});

Deno.test("size: a file that is not there has no size", async () => {
  const f = (async () => new Response("{}", { status: 404 })) as typeof fetch;
  assertEquals(await supabaseStorage("https://p.supabase.co", "service", f).size("org/none.txt"), null);
});

Deno.test("size: a normal answer with content-length is used as it is", async () => {
  const f = (async (_i: string | URL | Request, init: RequestInit = {}) => (init.method === "HEAD" ? new Response(null, { status: 200, headers: { "content-length": "89759" } }) : new Response("{}", { status: 500 }))) as typeof fetch;
  assertEquals(await supabaseStorage("https://p.supabase.co", "service", f).size("org/img/a.png"), 89759);
});

// Fix (Stacey 2026-12-10): the website keeps listing photos as WEBP, and DELA copies them into the dela-files bucket.
// The bucket refused image/webp, so the copy failed and attorneys saw only the member's initial on the profile.
// Every picture type the app writes into dela-files must be one the migrations allow there.
Deno.test("bucket types: every profile picture type Dela AI stores is allowed in dela-files", async () => {
  const dir = new URL("../../migrations/", import.meta.url);
  const names = [];
  for await (const e of Deno.readDir(dir)) if (e.name.endsWith(".sql")) names.push(e.name);
  const allowed = new Set<string>();
  for (const n of names.sort()) {
    const sql = await Deno.readTextFile(new URL(n, dir));
    for (const m of sql.matchAll(/(?:insert into storage\.buckets[\s\S]{0,200}?'dela-files'|update storage\.buckets[\s\S]{0,40}?allowed_mime_types)[\s\S]{0,400}?array\[([^\]]*)\]/g)) {
      if (!m[0].includes("dela-files") && !sql.slice(m.index!, m.index! + 900).includes("'dela-files'")) continue;
      for (const t of m[1].matchAll(/'([a-z]+\/[a-z0-9.+-]+)'/g)) allowed.add(t[1]);
    }
  }
  const app = await Deno.readTextFile(new URL("./app.ts", import.meta.url));
  const written = [...new Set([...app.matchAll(/"(image\/(?:png|jpeg|webp))"/g)].map((x) => x[1]))];
  for (const t of ["image/png", "image/jpeg", "image/webp"]) assertEquals(written.includes(t), true, "app.ts writes " + t);
  for (const t of written) assertEquals(allowed.has(t), true, t + " is not allowed in the dela-files bucket");
});
