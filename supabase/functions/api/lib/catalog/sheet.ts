// The Tech catalog kept in a Google Sheet (brief docs/briefs/catalog-sheet.md). DELA reads the sheet's "Tools" tab,
// published to the web as CSV, through the same checks and the same preview and confirm as an uploaded file
// (csv.ts readCatalog, dela_catalog_preview, dela_catalog_confirm). This file holds the parts that are not database
// work: which links are accepted, the plain words the admin page and the Team's notice show, and the signed message
// that writes members' suggested tools on the sheet's "Suggested by members" tab through a small Apps Script.
import { hmacHex } from "../crypto.ts";

// The published CSV link of one tab: docs.google.com/spreadsheets/d/e/<id>/pub?gid=..&single=true&output=csv
// (File, Share, Publish to the web). A link that downloads CSV from a sheet shared by link (export?format=csv) works
// the same way. The sheet's own edit link is refused with a reason that says what to do instead.
export function sheetUrlCheck(raw: unknown): { ok: true; url: string } | { ok: false; reason: string } {
  const s = String(raw ?? "").trim();
  if (!s) return { ok: true, url: "" };
  let u: URL;
  try { u = new URL(s); } catch { return { ok: false, reason: "sheet_link_not_google" }; }
  if (s.length > 500 || u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443") || u.hostname !== "docs.google.com" || !u.pathname.startsWith("/spreadsheets/d/")) {
    return { ok: false, reason: "sheet_link_not_google" };
  }
  const csv = u.searchParams.get("output") === "csv" || u.searchParams.get("format") === "csv" || (u.searchParams.get("tqx") ?? "").includes("out:csv");
  if (!csv) return { ok: false, reason: "sheet_link_not_csv" };
  u.hash = "";
  return { ok: true, url: u.href };
}

// The Apps Script web app: script.google.com/macros/s/<id>/exec (or /a/macros/<domain>/s/<id>/exec for a Google
// Workspace account). Nothing else is ever sent the suggestions.
export function scriptUrlCheck(raw: unknown): { ok: true; url: string } | { ok: false; reason: string } {
  const s = String(raw ?? "").trim();
  if (!s) return { ok: true, url: "" };
  let u: URL;
  try { u = new URL(s); } catch { return { ok: false, reason: "script_link_bad" }; }
  if (s.length > 500 || u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443") || u.hostname !== "script.google.com" ||
    !/^\/(a\/macros\/[a-z0-9.-]+|macros)\/s\/[A-Za-z0-9_-]{10,200}\/exec$/.test(u.pathname)) {
    return { ok: false, reason: "script_link_bad" };
  }
  return { ok: true, url: u.origin + u.pathname };
}

// The only hosts the sheet reader and the script sender follow: Google answers a published link or a web app with a
// redirect to a googleusercontent.com host that holds the file or the script's answer.
export const sheetHost = (h: string) => h === "docs.google.com" || h.endsWith(".googleusercontent.com");
export const scriptHost = (h: string) => h === "script.google.com" || h === "script.googleusercontent.com";

type Detail = Record<string, any>;
const names = (xs: unknown, max = 5) => {
  const a = Array.isArray(xs) ? xs.map(String) : [];
  return a.slice(0, max).join(", ") + (a.length > max ? ` and ${a.length - max} more` : "");
};
const shown = (v: unknown): string => {
  const s = Array.isArray(v) ? v.map(String).join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : v === null || v === undefined ? "empty" : String(v);
  return s === "" ? "empty" : s;
};

// What changed, in a line: "1 changed (Clio Manage: lawfecta_partner Yes)". A short new value is shown; a long one is
// only named.
export function changesText(d: Detail): string {
  if (d.first) return `first catalog: ${d.rows} tools`;
  const parts: string[] = [];
  if (d.added) parts.push(`${d.added} added (${names(d.added_names)})`);
  if (d.changed) {
    const ch = (Array.isArray(d.changed_tools) ? d.changed_tools : []).slice(0, 5).map((c: Detail) => {
      const fs = Object.entries(c.fields ?? {}).map(([k, v]) => (shown(v).length <= 40 ? `${k} ${shown(v)}` : k));
      return `${c.name}: ${fs.join(", ")}`;
    });
    parts.push(`${d.changed} changed (${ch.join("; ")}${d.changed > 5 ? `; and ${d.changed - 5} more` : ""})`);
  }
  if (d.removed) parts.push(`${d.removed} removed (${names(d.removed_names)})`);
  let out = `${d.rows} tools, ` + (parts.length ? parts.join(", ") : "no change");
  const cats = Array.isArray(d.new_categories) ? d.new_categories : [];
  if (cats.length) out += `. New ${cats.length === 1 ? "category" : "categories"}: ${cats.join(", ")}`;
  return out;
}

const REASONS: Record<string, string> = {
  timeout: "Google did not answer in time. Dela AI tries again at the next read.",
  could_not_connect: "Dela AI could not reach Google. Dela AI tries again at the next read.",
  not_a_web_page: "the link did not give a CSV file. In the sheet: File, Share, Publish to the web, choose the Tools tab and \"Comma-separated values (.csv)\", then paste the new link here.",
  blocked: "Google turned the reader away. Check that the Tools tab is still published to the web.",
  too_large: "the sheet is larger than Dela AI reads (setting catalog.sheet_max_kb).",
  http_404: "Google says this link does not exist (404). Publish the Tools tab again and paste the new link here.",
  http_400: "Google refused the link (400). Publish the Tools tab again and paste the new link here.",
  sheet_link_not_google: "the saved link is not a Google Sheets link.",
  sheet_link_not_csv: "the saved link is not published as CSV.",
  too_many_redirects: "Google sent Dela AI through too many redirects.",
  host_not_allowed: "the link sent Dela AI to a website that is not Google's. Paste the published link from the sheet again.",
  no_saved_by: "nobody has saved the sheet link yet.",
  forbidden: "the person who saved the link is no longer on the Lawfecta Team. Save the link again.",
};
export function reasonText(reason: string): string {
  return REASONS[reason] ?? (reason.startsWith("http_") ? `Google answered with an error (${reason.slice(5)}). Dela AI tries again at the next read.` : `the link cannot be read (${reason}).`);
}

// The plain words for the last read, shown on the admin card and sent in the Team's notice
export function sheetMessage(st: Detail | null | undefined): string {
  if (!st || !st.result) return "Not read yet.";
  const d: Detail = st.detail ?? {};
  switch (st.result) {
    case "no_change": return `${d.rows} tools, no change`;
    case "updated": return changesText(d);
    case "waiting": return `Waiting for you: the sheet would remove ${d.removed} tools (${names(d.removed_names, 8)})` +
      (d.added || d.changed ? `, add ${d.added} and change ${d.changed}` : "") + ". Nothing changed yet.";
    case "cancelled": return "Cancelled: the catalog stays as it was until the sheet changes.";
    case "problems": {
      const ps: Detail[] = Array.isArray(d.problems) ? d.problems : [];
      const p = ps[0] ?? { row: 1, column: "", problem: "The sheet could not be read." };
      return `Not read: row ${p.row}${p.column ? `, column ${p.column}` : ""}: ${p.problem}` + (ps.length > 1 ? ` (and ${ps.length - 1} more, listed below)` : "") + " Nothing changed.";
    }
    case "unreachable": return `Not read: ${reasonText(String(d.reason ?? ""))} Nothing changed.`;
    default: return String(st.result);
  }
}

// The suggestion's Copy as a row: the catalog's columns in order, tab separated, ready to paste on the sheet's Tools
// tab. What DELA knows is filled in (tool_id from the name, the name, the website, status active, Partner No, today);
// the Team fills in the rest. A cell a spreadsheet would run as a formula starts with an apostrophe.
export function toolIdFrom(name: string): string {
  return String(name ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "") || "tool";
}
export function suggestionRow(columns: readonly string[], s: { name: string; website: string }, today: string): string {
  const v: Record<string, string> = { tool_id: toolIdFrom(s.name), name: s.name, website: s.website, status: "active", lawfecta_partner: "No", last_reviewed: today };
  return columns.map((c) => {
    const x = String(v[c] ?? "").split("\t").join(" ").split("\n").join(" ");
    return /^[=+@-]/.test(x) ? "'" + x : x;
  }).join("\t");
}

// The message to the Apps Script. Apps Script cannot read request headers, so the signature travels in the body:
// {"payload": "<the JSON text>", "signature": "<HMAC-SHA256 of that text with CATALOG_SHEET_SECRET, hex>"}. The
// payload carries the time it was sent; the script refuses a message older than 10 minutes.
export async function signedSuggestions(secret: string, suggestions: unknown[], nowMs: number): Promise<string> {
  const payload = JSON.stringify({ kind: "dela.catalog_suggestions", sent_at: new Date(nowMs).toISOString(), suggestions });
  return JSON.stringify({ payload, signature: await hmacHex(secret, payload) });
}
