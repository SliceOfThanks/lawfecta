// The public list of help articles the website's Help button searches (docs/briefs/help-index-for-help-hub.md).
// The database picks the articles (dela_help_public_index: published, feature on for everyone). This file turns each
// one into the four fields the website widget reads: title, url, group and keywords.

export type HelpIndexRow = { slug?: unknown; title?: unknown; summary?: unknown; group?: unknown; screen?: unknown };
export type HelpIndexItem = { title: string; url: string; group: string; keywords: string };

// The longest "keywords" may be: the widget asks for under 200 characters
export const KEYWORDS_MAX = 199;

// Words that find nothing: too common to tell one guide from another
const SKIP = new Set(("a about after all also an and any are as at be before by can do does each for from get has have how if in into is it its " +
  "more no not of on one or other out own so that the their them then there they this to up use what when where which who why will with you your").split(" "));

// The link that opens one article: the Help Center page of the member app with the article named. A path on the
// website, starting with one "/".
export function helpArticleUrl(slug: string): string {
  return "/dela?tab=help&article=" + encodeURIComponent(slug);
}

// Extra search words for one article: the words of its summary, its address name and its page that the title does
// not already hold. Plain lower-case words separated by spaces, each once, cut at a whole word.
export function helpKeywords(title: string, summary: string, slug: string, screen: string): string {
  const words = (s: string) => String(s || "").toLowerCase().replace(/<[^>]*>/g, " ").replace(/[^a-z0-9]+/g, " ").split(" ").filter(Boolean);
  const seen = new Set(words(title));
  const out: string[] = [];
  let length = 0;
  for (const w of [...words(summary), ...words(slug), ...words(screen)]) {
    if (w.length < 2 || SKIP.has(w) || seen.has(w)) continue;
    if (length + (out.length ? 1 : 0) + w.length > KEYWORDS_MAX) break;
    seen.add(w);
    length += (out.length ? 1 : 0) + w.length;
    out.push(w);
  }
  return out.join(" ");
}

export function helpIndex(rows: HelpIndexRow[] | null | undefined): HelpIndexItem[] {
  const out: HelpIndexItem[] = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    const slug = String(r?.slug ?? ""), title = String(r?.title ?? "").trim(), group = String(r?.group ?? "").trim();
    // An item the widget could not use (no title, no category, no address of its own) is left out, never guessed
    if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(slug) || !title || !group) continue;
    out.push({ title, url: helpArticleUrl(slug), group, keywords: helpKeywords(title, String(r?.summary ?? ""), slug, String(r?.screen ?? "")) });
  }
  return out;
}
