// Step 96b-2: turning a help page into plain text and links, and choosing which pages to read. Nothing on a page is
// ever run; scripts, styles and forms are dropped before anything else is looked at.

export type PageLink = { url: string; text: string };
export type PageText = { url: string; title: string; text: string; links: PageLink[] };

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "-", mdash: "-", rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', hellip: "...", copy: "(c)", reg: "(R)", trade: "(TM)" };
export function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{2,8});/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 31 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : " ";
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}
const strip = (s: string) => decode(s.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

// Fix (attack test 2026-12-31, step 156): a page written to be slow ("<a href=" repeated, a tag never closed) made the
// patterns below try again from every "<", so one 30 KB page held the worker for two minutes. The page is now read in
// single passes: each helper walks the text once and never looks back.
const MAX_TAG = 4000;
// A "<" that never closes, or closes too far away, is text and not a tag
function tameTags(html: string): string {
  const out: string[] = [];
  let from = 0, gt = -1;
  for (let i = html.indexOf("<"); i >= 0; i = html.indexOf("<", i + 1)) {
    if (gt < i) gt = html.indexOf(">", i);
    if (gt < 0) { out.push(html.slice(from, i), html.slice(i).replaceAll("<", "&lt;")); from = html.length; break; }
    if (gt - i > MAX_TAG) { out.push(html.slice(from, i), "&lt;"); from = i + 1; }
  }
  out.push(html.slice(from));
  return out.join("");
}
// Everything from an opening mark to its closing mark is replaced by a space. An opening with no closing stays.
function dropBetween(html: string, open: string, close: string, tag: boolean): string {
  const lower = html.toLowerCase(), out: string[] = [];
  let from = 0, at = 0;
  while (true) {
    const i = lower.indexOf(open, at);
    if (i < 0) break;
    if (tag && /[a-z0-9_-]/.test(lower[i + open.length] ?? "")) { at = i + 1; continue; }
    const c = lower.indexOf(close, i + open.length);
    if (c < 0) break;
    const e = tag ? lower.indexOf(">", c) : c + close.length - 1;
    if (e < 0) break;
    out.push(html.slice(from, i), " ");
    from = at = e + 1;
  }
  out.push(html.slice(from));
  return out.join("");
}
const dropTags = (html: string, names: string[]) => names.reduce((h, n) => dropBetween(h, "<" + n, "</" + n, true), html);

// The page as plain text, its title and its https links (relative links made whole). Text is cut at maxChars.
export function readPage(body: string, base: string, type: string, maxChars = 12000): PageText {
  if (type === "text/plain") return { url: base, title: "", text: body.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, maxChars), links: [] };
  let html = tameTags(dropBetween(body, "<!--", "-->", false));
  let title = "";
  {
    const lower = html.toLowerCase(), t = lower.indexOf("<title"), g = t < 0 ? -1 : lower.indexOf(">", t), c = g < 0 ? -1 : lower.indexOf("</title", g);
    if (c >= 0) title = strip(html.slice(g + 1, Math.min(c, g + 1 + 2000))).slice(0, 160);
  }
  html = dropTags(html, ["script", "style", "noscript", "svg", "template", "iframe", "object", "form", "select", "head"]);
  const links: PageLink[] = [];
  const seen = new Set<string>();
  const low = html.toLowerCase();
  let at = 0, close = -1;
  while (links.length < 400) {
    const a = low.indexOf("<a", at);
    if (a < 0) break;
    const end = low.indexOf(">", a);
    if (end < 0) break;
    at = end + 1;
    if (!/[\s/]/.test(low[a + 2] ?? "")) continue;
    const hm = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(html.slice(a, end));
    if (!hm) continue;
    if (close < at) close = low.indexOf("</a", at);
    if (close < 0) break;
    const m = [hm[0], hm[1], hm[2], hm[3], html.slice(at, Math.min(close, at + 2000))];
    const href = decode((m[1] ?? m[2] ?? m[3] ?? "").trim());
    if (!href || /^(javascript|mailto|tel|data):/i.test(href)) continue;
    let u: URL;
    try { u = new URL(href, base); } catch { continue; }
    if (u.protocol !== "https:" || u.username || u.password) continue;
    u.hash = "";
    const key = u.href;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({ url: key, text: strip(m[4]).slice(0, 120) });
  }
  // Menus, headers and footers are links, not what the page explains
  const main = dropTags(html, ["nav", "header", "footer", "aside"]);
  const text = decode(main.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)\b[^>]*>/gi, "\n").replace(/<li\b[^>]*>/gi, "\n- ").replace(/<[^>]*>/g, " "))
    .replace(/[ \t\f\v]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, maxChars);
  return { url: base, title, text, links };
}

// The registrable part of a host name, roughly: "help.clio.com" and "www.clio.com" are the same site
const TWO_PART = new Set(["co", "com", "org", "net", "ac", "gov", "edu"]);
export function siteOf(host: string): string {
  const p = host.toLowerCase().replace(/\.$/, "").split(".");
  if (p.length >= 3 && TWO_PART.has(p[p.length - 2]) && p[p.length - 1].length === 2) return p.slice(-3).join(".");
  return p.slice(-2).join(".");
}
export function sameSite(a: string, b: string): boolean {
  try { return siteOf(new URL(a).hostname) === siteOf(new URL(b).hostname); } catch { return false; }
}

const HELP_WORD = /\b(help|support|docs|documentation|knowledge|kb|faqs?|guides?|learn|academy|resources|tutorials?|help-?center|supportcenter)\b/i;
const NOT_HELP = /(log-?in|sign-?in|sign-?up|register|pricing|plans|account|cart|checkout|logout|password|download|careers|jobs|contact-sales|demo|\.(pdf|zip|exe|dmg|png|jpe?g|gif|mp4)$)/i;

// On the product's own website, the links that lead to its help pages: on the same site, with a help word in the
// host, the first part of the path or the link's words. Best first.
export function helpLinks(links: PageLink[], productUrl: string, max = 3): string[] {
  const out: Array<{ u: string; s: number }> = [];
  for (const l of links) {
    if (!sameSite(l.url, productUrl)) continue;
    const u = new URL(l.url);
    if (NOT_HELP.test(u.pathname) || u.search.length > 80) continue;
    const label = u.hostname.split(".")[0], first = u.pathname.split("/").filter(Boolean)[0] ?? "";
    const inHost = HELP_WORD.test(label.replace(/-/g, " ")), inPath = HELP_WORD.test(first.replace(/-/g, " ")), inText = HELP_WORD.test(l.text);
    const s = (inHost ? 3 : 0) + (inPath ? 2 : 0) + (inText ? 1 : 0);
    // A help folder is read from the folder; a help subdomain or a link named "Help" from where the link points
    if (s > 0) out.push({ u: inPath && !inHost ? u.origin + "/" + first : u.origin + u.pathname.replace(/\/$/, ""), s });
  }
  const best = out.sort((a, b) => b.s - a.s).map((x) => x.u);
  return [...new Set(best)].slice(0, max);
}
// When the website links to no help pages, the usual addresses of a help center on the same site
export function guessHelpHomes(productUrl: string): string[] {
  try {
    const site = siteOf(new URL(productUrl).hostname);
    return ["https://help." + site, "https://support." + site, "https://docs." + site];
  } catch { return []; }
}

// The parts of a law office the reading looks for
export const TOPICS: Array<[string, RegExp]> = [
  ["matters", /\b(matters?|cases?|case files?)\b/i], ["contacts", /\b(contacts?|clients?|leads?|people)\b/i], ["documents", /\b(documents?|templates?|files?|folders?)\b/i],
  ["billing", /\b(bill(s|ing)?|invoic(e|es|ing)|payments?|time entr(y|ies)|trust|accounting)\b/i], ["calendars", /\b(calendars?|events?|deadlines?|schedul(e|ing))\b/i],
  ["intake", /\b(intake|forms?|questionnaires?)\b/i], ["e-signature", /\b(e-?signatures?|signing|sign documents?|envelopes?)\b/i], ["tasks", /\b(tasks?|to-?dos?|workflows?)\b/i],
];
export const TOPIC_NAMES = TOPICS.map((t) => t[0]);
export function topicsIn(text: string): string[] { return TOPICS.filter(([, re]) => re.test(text)).map(([n]) => n); }

// From the help home page, the pages on the topics a law office needs, covering as many topics as possible in n pages.
// Only pages on the help site itself (or its own site), never a link that leads somewhere else.
export function topicPages(links: PageLink[], home: string, n: number): string[] {
  if (n <= 0) return [];
  let homeUrl: URL;
  try { homeUrl = new URL(home); } catch { return []; }
  const cands: Array<{ url: string; topics: string[] }> = [];
  for (const l of links) {
    let u: URL;
    try { u = new URL(l.url); } catch { continue; }
    if (u.href.replace(/\/$/, "") === homeUrl.href.replace(/\/$/, "")) continue;
    if (u.hostname !== homeUrl.hostname && !sameSite(u.href, homeUrl.href)) continue;
    if (NOT_HELP.test(u.pathname) || u.search.length > 80) continue;
    const t = topicsIn(l.text + " " + decodeURIComponent(u.pathname).replace(/[-_/]/g, " "));
    if (t.length) cands.push({ url: u.href, topics: t });
  }
  const chosen: string[] = [], covered = new Set<string>();
  while (chosen.length < n && cands.length) {
    cands.sort((a, b) => b.topics.filter((x) => !covered.has(x)).length - a.topics.filter((x) => !covered.has(x)).length);
    const c = cands.shift()!;
    if (chosen.includes(c.url)) continue;
    chosen.push(c.url);
    c.topics.forEach((x) => covered.add(x));
  }
  return chosen;
}
