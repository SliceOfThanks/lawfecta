// Step 112: headings in the Library (docs/briefs/step-112-library-headings.md). Pure helpers for the server; the
// database (migration 0241) checks every change: who may make it, the firm, the order and the last change time.

// A heading's name as a request sends it: trimmed, inner runs of spaces made one. The database refuses an empty name
// and one over 80 characters with a plain reason.
export function headingTitle(x: unknown): string {
  return typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, 200) : "";
}

// The short line under a heading's name (optional)
export function headingNote(x: unknown): string {
  return typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, 600) : "";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A list of playbook or heading ids, in order. null when it is not a list of ids at all, or too long to be one page's
// list (the database applies the setting library.heading_max_steps to the steps of a heading).
export function idList(x: unknown, most = 500): string[] | null {
  if (!Array.isArray(x) || x.length > most) return null;
  const out: string[] = [];
  for (const v of x) {
    if (typeof v !== "string" || !UUID.test(v.trim())) return null;
    out.push(v.trim().toLowerCase());
  }
  return out;
}

