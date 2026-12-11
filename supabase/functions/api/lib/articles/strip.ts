// Step 114: a picture for a public article keeps only the picture. Phone photos carry hidden details (often the GPS
// place where the photo was taken, the phone, the time); those are dropped before the file is saved, because the
// article is public. A JPG keeps only its turn (orientation), so an upright photo stays upright. Returns null when the
// file is not a whole PNG or JPG. Nothing after the picture's end is kept.

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
// The only PNG chunks kept: those that draw the picture (with its colours and animation). Everything else is dropped,
// such as words, times, camera details, content credentials (which can name the author) and makers' private data.
const PNG_KEEP = new Set(["IHDR", "PLTE", "tRNS", "IDAT", "IEND", "gAMA", "cHRM", "sRGB", "iCCP", "sBIT", "pHYs", "bKGD", "acTL", "fcTL", "fdAT"]);

function cat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

function stripPng(b: Uint8Array): Uint8Array | null {
  const parts: Uint8Array[] = [b.subarray(0, 8)];
  let i = 8, sawEnd = false;
  while (i + 12 <= b.length) {
    const len = ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
    const type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    const end = i + 12 + len;
    if (len > 0x7fffffff || end > b.length) return null;
    if (PNG_KEEP.has(type)) parts.push(b.subarray(i, end));
    i = end;
    if (type === "IEND") { sawEnd = true; break; }
  }
  return sawEnd ? cat(parts) : null;
}

// The orientation (1 to 8) in a JPG's Exif block, 0 when there is none
function orientation(seg: Uint8Array): number {
  if (seg.length < 14 || String.fromCharCode(...seg.subarray(0, 6)) !== "Exif\u0000\u0000") return 0;
  const t = seg.subarray(6), le = t[0] === 0x49 && t[1] === 0x49;
  if (!le && !(t[0] === 0x4d && t[1] === 0x4d)) return 0;
  const u16 = (o: number) => o + 2 <= t.length ? (le ? t[o] | (t[o + 1] << 8) : (t[o] << 8) | t[o + 1]) : -1;
  const u32 = (o: number) => o + 4 <= t.length ? (le ? (t[o] | (t[o + 1] << 8) | (t[o + 2] << 16)) + t[o + 3] * 0x1000000 : t[o] * 0x1000000 + ((t[o + 1] << 16) | (t[o + 2] << 8) | t[o + 3])) : -1;
  const ifd = u32(4), n = u16(ifd);
  if (ifd < 8 || n < 0) return 0;
  for (let k = 0; k < Math.min(n, 400); k++) {
    const e = ifd + 2 + k * 12;
    if (u16(e) === 0x0112) { const v = u16(e + 8); return v >= 1 && v <= 8 ? v : 0; }
  }
  return 0;
}

// A new, tiny Exif block that holds the orientation and nothing else
function orientationSegment(o: number): Uint8Array {
  const body = [0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0];
  const len = body.length + 2;
  return new Uint8Array([0xff, 0xe1, len >> 8, len & 0xff, ...body]);
}

function stripJpg(b: Uint8Array): Uint8Array | null {
  const parts: Uint8Array[] = [b.subarray(0, 2)];
  let i = 2, turn = 0, wroteTurn = false;
  while (i < b.length) {
    if (b[i] !== 0xff) return null;
    while (i < b.length && b[i] === 0xff) i++;
    const m = b[i++];
    if (m === undefined) return null;
    if (m === 0xd9) { parts.push(new Uint8Array([0xff, 0xd9])); return cat(parts); }
    if ((m >= 0xd0 && m <= 0xd7) || m === 0x01) { parts.push(new Uint8Array([0xff, m])); continue; }
    if (i + 2 > b.length) return null;
    const len = (b[i] << 8) | b[i + 1], end = i + len;
    if (len < 2 || end > b.length) return null;
    const seg = b.subarray(i + 2, end);
    if (m === 0xe1) { turn = turn || orientation(seg); i = end; continue; }
    if ((m >= 0xe2 && m <= 0xef) || m === 0xfe) { i = end; continue; }
    // The orientation goes right after the JFIF block (or first, when there is none), before the picture's own data
    if (!wroteTurn && m !== 0xe0) { if (turn > 1) parts.push(orientationSegment(turn)); wroteTurn = true; }
    parts.push(b.subarray(i - 2, end));
    i = end;
    // The picture data after a start of scan: kept up to the next marker (a stuffed 0xFF00 and the restart markers are
    // part of the data). A progressive JPG has more tables and scans after it; the loop goes on with them. Anything
    // after the end marker (a second image, a motion photo, a maker's block, any of which can hold a GPS place) is
    // dropped.
    if (m === 0xda) {
      let j = i;
      while (j + 1 < b.length && !(b[j] === 0xff && b[j + 1] !== 0x00 && !(b[j + 1] >= 0xd0 && b[j + 1] <= 0xd7) && b[j + 1] !== 0xff)) j++;
      if (j + 1 >= b.length) return null;
      parts.push(b.subarray(i, j));
      i = j;
    }
  }
  return null;
}

export function stripImage(b: Uint8Array): { bytes: Uint8Array; type: "png" | "jpg" } | null {
  if (b.length > 8 && PNG_SIG.every((x, k) => b[k] === x)) { const s = stripPng(b); return s ? { bytes: s, type: "png" } : null; }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) { const s = stripJpg(b); return s ? { bytes: s, type: "jpg" } : null; }
  return null;
}
