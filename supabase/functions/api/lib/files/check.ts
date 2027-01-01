// Checks that an uploaded file really is the type its name says (by its contents, not its name), refuses files
// that carry active content, and reads its text for the AI. Files are only ever read, never run.
import { unzipSync } from "npm:fflate@0.8.2";
import { extractText, getDocumentProxy } from "npm:unpdf@1.4.0";

export const CONTENT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain",
  csv: "text/csv",
  md: "text/markdown",
  png: "image/png",
  jpg: "image/jpeg",
};

const MAX_TEXT = 400_000;
const MAX_PDF_PAGES = 300;

const starts = (b: Uint8Array, sig: number[]) => sig.every((x, i) => b[i] === x);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

function hasBytes(b: Uint8Array, needle: string): boolean {
  const n = ascii(needle);
  outer: for (let i = 0; i + n.length <= b.length; i++) {
    for (let j = 0; j < n.length; j++) if (b[i + j] !== n[j]) continue outer;
    return true;
  }
  return false;
}

// A cell that starts with = or @, or with + or - followed by a letter or bracket, is a formula
export function csvHasFormula(t: string): boolean {
  for (const line of t.split(/\r?\n/)) {
    for (const raw of line.split(",")) {
      const cell = raw.trim().replace(/^"/, "").trimStart();
      if (/^[=@]/.test(cell) || /^[+-][A-Za-z(]/.test(cell) || /^\t[=+@-]/.test(raw)) return true;
    }
  }
  return false;
}

export type Sniff = { ok: true; mime: string } | { ok: false; reason: "wrong_type" | "active_content" | "damaged" };

export function sniff(ext: string, b: Uint8Array): Sniff {
  if (b.length === 0) return { ok: false, reason: "damaged" };
  switch (ext) {
    case "pdf":
      if (!starts(b, ascii("%PDF-"))) return { ok: false, reason: "wrong_type" };
      // Scripts, launch actions and files hidden inside a PDF are refused
      if (["/JavaScript", "/JS ", "/JS(", "/JS<", "/Launch", "/EmbeddedFile", "/RichMedia"].some((k) => hasBytes(b, k))) return { ok: false, reason: "active_content" };
      return { ok: true, mime: CONTENT_TYPES.pdf };
    case "docx": {
      if (!starts(b, [0x50, 0x4b, 0x03, 0x04])) return { ok: false, reason: "wrong_type" };
      // Only the list of parts is read here; nothing is unpacked
      const names: string[] = [];
      try {
        unzipSync(b, { filter: (f) => { names.push(f.name); return false; } });
      } catch {
        return { ok: false, reason: "damaged" };
      }
      if (!names.includes("word/document.xml") || !names.includes("[Content_Types].xml")) return { ok: false, reason: "wrong_type" };
      if (names.some((n) => n.toLowerCase().endsWith("vbaproject.bin") || n.toLowerCase().startsWith("word/embeddings/"))) return { ok: false, reason: "active_content" };
      return { ok: true, mime: CONTENT_TYPES.docx };
    }
    case "xlsx": {
      if (!starts(b, [0x50, 0x4b, 0x03, 0x04])) return { ok: false, reason: "wrong_type" };
      const names: string[] = [];
      try {
        unzipSync(b, { filter: (f) => { names.push(f.name); return false; } });
      } catch {
        return { ok: false, reason: "damaged" };
      }
      if (!names.includes("xl/workbook.xml") || !names.includes("[Content_Types].xml")) return { ok: false, reason: "wrong_type" };
      // Macros, embedded objects and links to outside data are refused
      if (names.some((n) => n.toLowerCase().endsWith("vbaproject.bin") || n.toLowerCase().startsWith("xl/embeddings/") || n.toLowerCase().startsWith("xl/externallinks/"))) return { ok: false, reason: "active_content" };
      return { ok: true, mime: CONTENT_TYPES.xlsx };
    }
    case "png":
      return starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ? { ok: true, mime: CONTENT_TYPES.png } : { ok: false, reason: "wrong_type" };
    case "jpg":
      return starts(b, [0xff, 0xd8, 0xff]) ? { ok: true, mime: CONTENT_TYPES.jpg } : { ok: false, reason: "wrong_type" };
    case "txt":
    case "csv":
    case "md": {
      if (b.includes(0)) return { ok: false, reason: "wrong_type" };
      let t = "";
      try {
        t = new TextDecoder("utf-8", { fatal: true }).decode(b);
      } catch {
        return { ok: false, reason: "wrong_type" };
      }
      // A spreadsheet formula in a CSV cell runs when the file is opened in Excel, so CSVs with formulas are refused
      if (ext === "csv" && csvHasFormula(t)) return { ok: false, reason: "active_content" };
      return { ok: true, mime: CONTENT_TYPES[ext] };
    }
  }
  return { ok: false, reason: "wrong_type" };
}

// Fix (attack test 2026-12-31, step 156): a 200 KB Word file whose inside unpacked to 200 MB was unpacked whole in
// memory (a "zip bomb"). The parts that are read may unpack to UNPACK_MAX bytes in all; a file that asks for more is
// refused before anything is unpacked.
export const UNPACK_MAX = 30 * 1024 * 1024;
function roomFor(wanted: (name: string) => boolean) {
  let total = 0;
  return (f: { name: string; originalSize: number }) => {
    if (!wanted(f.name)) return false;
    total += f.originalSize;
    if (total > UNPACK_MAX) throw new Error("file_unpacks_too_large");
    return true;
  };
}

// Word: the visible text of each paragraph, one per line
function docxText(b: Uint8Array): string {
  const xml = new TextDecoder().decode(unzipSync(b, { filter: roomFor((n) => n === "word/document.xml") })["word/document.xml"]);
  return xml
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Excel: the shared text, inline text and the values of every sheet
function xlsxText(b: Uint8Array): string {
  const files = unzipSync(b, { filter: roomFor((n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n)) });
  const dec = new TextDecoder();
  const out: string[] = [];
  for (const [, data] of Object.entries(files)) {
    const xml = dec.decode(data);
    for (const m of xml.matchAll(/<(?:t|v)(?:\s[^>]*)?>([^<]*)<\/(?:t|v)>/g)) out.push(m[1]);
  }
  return out.join("\n").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

async function pdfText(b: Uint8Array): Promise<string> {
  const doc = await getDocumentProxy(new Uint8Array(b));
  if (doc.numPages > MAX_PDF_PAGES) return "";
  const { text } = await extractText(doc, { mergePages: true });
  return String(text ?? "").trim();
}

// Step 141 (Import from LinkedIn): the words of a PDF line by line, its page count, and the line in the largest
// letters on page 1 (on LinkedIn's "Save to PDF" file that is the person's name). A file locked with a password, a
// file that cannot be read and a file with more pages than allowed each say so. Nothing is kept.
export type PdfLines = { ok: true; text: string; pages: number; biggest: string } | { ok: false; reason: "protected" | "damaged" | "too_many_pages"; pages?: number };
export async function pdfLines(b: Uint8Array, maxPages: number): Promise<PdfLines> {
  try {
    const doc = await getDocumentProxy(new Uint8Array(b));
    const pages = doc.numPages;
    if (pages > Math.min(Math.max(maxPages, 1), MAX_PDF_PAGES)) return { ok: false, reason: "too_many_pages", pages };
    let text = "", biggest = "", top = 0;
    for (let n = 1; n <= pages && text.length < MAX_TEXT; n++) {
      const tc = await (await doc.getPage(n)).getTextContent();
      for (const raw of tc.items as Array<{ str?: string; height?: number; hasEOL?: boolean }>) {
        const str = String(raw.str ?? ""), h = Number(raw.height ?? 0);
        text += str + (raw.hasEOL ? "\n" : "");
        if (n === 1 && /\p{L}/u.test(str)) {
          if (h > top + 0.5) { top = h; biggest = str; }
          else if (Math.abs(h - top) <= 0.5 && biggest.length < 200) biggest += " " + str;
        }
      }
      text += "\n";
    }
    return { ok: true, text: text.slice(0, MAX_TEXT).trim(), pages, biggest: biggest.replace(/\s+/g, " ").trim() };
  } catch (e) {
    const name = String((e as { name?: unknown })?.name ?? "");
    return { ok: false, reason: name === "PasswordException" || /password/i.test(String(e)) ? "protected" : "damaged" };
  }
}

// Text for the AI. Images have none here; the AI looks at them directly when a member asks.
export async function readText(ext: string, b: Uint8Array): Promise<string> {
  let t = "";
  if (ext === "txt" || ext === "md" || ext === "csv") t = new TextDecoder().decode(b);
  else if (ext === "docx") t = docxText(b);
  else if (ext === "xlsx") t = xlsxText(b);
  else if (ext === "pdf") t = await pdfText(b);
  return t.slice(0, MAX_TEXT);
}

export async function sha256(b: Uint8Array): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as Uint8Array<ArrayBuffer>))].map((x) => x.toString(16).padStart(2, "0")).join("");
}
