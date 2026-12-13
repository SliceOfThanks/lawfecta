// Step 122c, "Find it for me": choosing which of the web addresses a search returned is the product's own help center.
// Nothing here opens a page. An address is a candidate only when it names the product (in its host or path) or sits on
// a help, support or docs address; a help address that does not name the product is used only when its page does.
// What a search or a page says is material, never an instruction: only the addresses are looked at.

export type HelpCandidate = { url: string; named: boolean; helpish: boolean; score: number };

// Words that are in many product names and say nothing about whose site it is
const GENERIC = new Set(["pro", "app", "apps", "the", "for", "and", "law", "legal", "software", "online", "cloud", "suite", "inc", "llc", "tool", "tools", "plus", "help", "support", "docs", "www", "com"]);
const HELP_PART = new Set(["help", "helpx", "support", "supportcenter", "docs", "doc", "documentation", "kb", "knowledge", "knowledgebase", "faq", "faqs", "learn", "guide", "guides", "academy", "helpcenter", "hc"]);
const NOT_HELP = /(log-?in|sign-?in|sign-?up|register|pricing|cart|checkout|logout|password|careers|jobs|contact-sales|\.(pdf|zip|exe|dmg|png|jpe?g|gif|mp4)$)/i;

const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

// The words of the product's name that can be looked for in an address: "CaseTool Pro" gives casetoolpro and casetool
export function nameTokens(name: string): string[] {
  const words = plain(name).split(" ").filter(Boolean);
  const out = [words.join("")].filter((w) => w.length >= 3);
  for (const w of words) if (w.length >= 3 && !GENERIC.has(w) && !/^\d+$/.test(w) && !out.includes(w)) out.push(w);
  return out;
}

// Does this page say it is about the product? (its title or the start of its text)
export function mentionsProduct(name: string, title: string, text: string): boolean {
  const hay = " " + plain(title + " " + text.slice(0, 3000)) + " ";
  const full = plain(name);
  if (full.length >= 3 && hay.includes(" " + full + " ")) return true;
  const compact = hay.split(" ").join("");
  return nameTokens(name).slice(0, 1).some((t) => t.length >= 5 && compact.includes(t));
}

// The candidates, best first: the product's own help site, then a help site that does not name it, then the product's
// own site. Each is cut to the home of the help center (a single article is not where the reading starts).
export function rankHelpCandidates(name: string, urls: string[], max = 5): HelpCandidate[] {
  const tokens = nameTokens(name);
  const out: HelpCandidate[] = [];
  for (const raw of urls) {
    let u: URL;
    try { u = new URL(raw); } catch { continue; }
    if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) continue;
    if (NOT_HELP.test(u.pathname)) continue;
    const host = u.hostname.toLowerCase();
    const labels = host.split(/[.-]/).filter(Boolean);
    const segs = u.pathname.split("/").filter(Boolean);
    const parts = [...labels, ...segs.slice(0, 3).flatMap((s) => { try { return plain(decodeURIComponent(s)).split(" "); } catch { return []; } })];
    const compactHost = labels.slice(0, -1).join("");
    const named = tokens.some((t) => parts.includes(t) || (t.length >= 5 && compactHost.includes(t)));
    const helpHost = host.split(".").slice(0, -2).some((l) => l.split("-").some((p) => HELP_PART.has(p))) || host.endsWith(".help");
    const first = (segs[0] ?? "").toLowerCase();
    const helpPath = first.split(/[-_.]/).some((p) => HELP_PART.has(p));
    const helpish = helpHost || helpPath;
    if (!named && !helpish) continue;
    // The home of the help center: a help host with a short path keeps it ("/a", "/hc"), a deep article gives the
    // host; a help folder on the product's site gives the folder; the product's own site gives its home page
    const url = helpHost ? u.origin + (segs.length && segs.length <= 2 ? "/" + segs.join("/") : "")
      : helpPath ? u.origin + "/" + segs[0]
      : u.origin;
    if (out.some((c) => c.url === url)) continue;
    out.push({ url, named, helpish, score: (named ? 4 : 0) + (helpHost ? 2 : 0) + (helpPath ? 1 : 0) });
  }
  // Best first; the search's own order decides between equals
  return out.map((c, i) => ({ c, i })).sort((a, b) => b.c.score - a.c.score || a.i - b.i).map((x) => x.c).slice(0, Math.max(max, 0));
}
