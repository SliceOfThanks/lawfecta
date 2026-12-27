// Step 114: community articles written in DELA. The article is kept in DELA's own marks, the same marks as the
// profile's long text plus a subheading and a video line:
//   ## Heading            ### Subheading          - a point            1. a numbered point
//   **bold**  *italic*    ![what it shows](art:<uuid>.png)   (a picture uploaded for an article)
//   ![what it shows](web:/images/x.jpg)                     (a picture already on the Lawfecta website, kept on import)
//   !video(https://www.youtube.com/watch?v=...)              (YouTube, Vimeo or Loom, on a line of its own)
// The website's HTML is built here from the marks, word by word with every word escaped, so nothing a member types
// becomes code on the website.
import { videoInfo } from "../documents/marks.ts";
import { stripContact, type ContactKind } from "../profiles/contact.ts";

export const ART_REF = /^art:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpg)$/;
// A picture already on the website: a picture file only (never a page that does something when it is opened)
export const WEB_REF = /^web:\/[A-Za-z0-9._~%\/-]{1,300}\.(?:png|jpe?g|gif|webp)$/i;
const PIC = /!\[([^\]\n]{0,160})\]\(((?:art|web):[^)\s]{1,320})\)/g;
const VIDEO_LINE = /^!video\((https:\/\/[^\s()]{1,300})\)$/;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export type ArticleCheck = { pictures: string[]; videos: number; badVideo: boolean };
// What the article holds: the picture refs (in order) and the number of videos. A video line from another site is bad.
export function articleCheck(body: string): ArticleCheck {
  const pictures: string[] = [];
  let videos = 0, badVideo = false;
  for (const raw of String(body ?? "").split("\n")) {
    const l = raw.trim();
    const v = /^!video\((.*)\)$/.exec(l);
    if (v) { if (videoInfo(v[1])) videos++; else badVideo = true; continue; }
    for (const m of l.matchAll(PIC)) if (ART_REF.test(m[2]) || WEB_REF.test(m[2])) pictures.push(m[2]);
  }
  return { pictures, videos, badVideo };
}

// Cleans what a member typed: line ends, marks DELA does not know dropped to plain words, contact details removed from
// the words and from each picture's description (a picture ref and a video line stay as they are). A website picture
// (web:) is kept only when allowWeb holds it (the pictures the article already had from the website) or allowWeb is
// "all" (an article read in from the website): a member cannot type one in.
export function articleClean(body: string, max: number, allowWeb: Set<string> | "all" = new Set()): { body: string; kinds: ContactKind[] } {
  const kinds = new Set<ContactKind>();
  const out: string[] = [];
  const webOk = (ref: string) => WEB_REF.test(ref) && (allowWeb === "all" || allowWeb.has(ref));
  for (const raw of String(body ?? "").replace(/\r\n?/g, "\n").slice(0, max).split("\n")) {
    const l = raw.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/\s+$/, "");
    const v = /^\s*!video\((.*)\)\s*$/.exec(l);
    if (v) { const u = v[1].trim(); if (videoInfo(u)) out.push("!video(" + u + ")"); continue; }
    const kept: string[] = [];
    // A picture mark that is not an article's own (a profile picture, an outside address) is dropped
    const masked = l.replace(/!\[([^\]\n]{0,160})\]\(([^)\n]{0,400})\)/g, (_m, alt: string, ref: string) => {
      if (!ART_REF.test(ref) && !webOk(ref)) return "";
      const a = stripContact(alt.replace(/[\u0001]/g, ""));
      a.kinds.forEach((k) => kinds.add(k));
      kept.push("![" + a.text.replace(/[\[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160) + "](" + ref + ")");
      return "\u0001" + (kept.length - 1) + "\u0001";
    });
    const r = stripContact(masked);
    r.kinds.forEach((k) => kinds.add(k));
    out.push(r.text.replace(/\u0001(\d+)\u0001/g, (_m, i) => kept[Number(i)] ?? ""));
  }
  return { body: out.join("\n").replace(/\n{3,}/g, "\n\n").trim(), kinds: [...kinds] };
}

function inline(text: string, pic: (ref: string) => string): string {
  let out = "", rest = text;
  const re = /(\*\*([^*\n]+)\*\*)|(\*([^*\n]+)\*)|(!\[([^\]\n]{0,160})\]\(((?:art|web):[^)\s]{1,320})\))/;
  while (rest) {
    const m = re.exec(rest);
    if (!m) { out += esc(rest); break; }
    out += esc(rest.slice(0, m.index));
    if (m[1]) out += "<strong>" + esc(m[2]) + "</strong>";
    else if (m[3]) out += "<em>" + esc(m[4]) + "</em>";
    else { const src = pic(m[7]); if (src) out += '<img src="' + esc(src) + '" alt="' + esc(m[6] || "Picture") + '" style="max-width:100%;height:auto">'; }
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

// The website's HTML for an article. pic(ref) gives the public address of a picture ("" leaves it out).
export function articleHtml(body: string, pic: (ref: string) => string): string {
  const out: string[] = [];
  let list = "";
  const close = () => { if (list) { out.push("</" + list + ">"); list = ""; } };
  for (const raw of String(body ?? "").split("\n")) {
    const l = raw.trim();
    let m: RegExpExecArray | null;
    if (!l) { close(); continue; }
    if ((m = VIDEO_LINE.exec(l))) {
      close();
      const v = videoInfo(m[1]);
      if (v) out.push('<div class="dela-video" style="position:relative;padding-top:56.25%;margin:12px 0"><iframe src="' + esc(v.embed) + '" title="' + v.site + ' video" style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen loading="lazy"></iframe></div>');
      continue;
    }
    if ((m = /^(#{1,4}) (.+)$/.exec(l))) { close(); out.push(m[1].length <= 2 ? "<h2>" + inline(m[2], pic) + "</h2>" : "<h3>" + inline(m[2], pic) + "</h3>"); continue; }
    if ((m = /^[-*] (.+)$/.exec(l)) || (m = /^[0-9]{1,3}[.)] (.+)$/.exec(l))) {
      const kind = /^[-*] /.test(l) ? "ul" : "ol";
      if (list !== kind) { close(); out.push("<" + kind + ">"); list = kind; }
      out.push("<li>" + inline(m[1], pic) + "</li>");
      continue;
    }
    close();
    out.push("<p>" + inline(l, pic) + "</p>");
  }
  close();
  return out.join("\n");
}

// The article as plain words (for the sensitive data check, the shortest length and a short preview). A picture's
// description counts as words: it is published too.
export function articleText(body: string): string {
  return String(body ?? "").split("\n").map((l) => l.trim()).filter((l) => !VIDEO_LINE.test(l))
    .map((l) => l.replace(PIC, (_m, alt) => " " + alt + " ").replace(/^#{1,4} /, "").replace(/^[-*] /, "").replace(/^[0-9]{1,3}[.)] /, "").replace(/\*\*([^*\n]+)\*\*/g, (_m, a) => a).replace(/\*([^*\n]+)\*/g, (_m, a) => a).trim())
    .filter(Boolean).join("\n");
}

const ENT: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', mdash: "-", ndash: "-", hellip: "..." };
const unent = (s: string) => s.replace(/&(#?[a-z0-9]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? (/^#\d+$/.test(n) ? String.fromCharCode(Number(n.slice(1))) : m));

// The words of a website post (title and text), to see when the Lawfecta Team changed the post on the website
export function websiteWords(title: string, html: string, siteUrl: string): string {
  const t = unent(String(title ?? "").replace(/<[^>]*>/g, " "));
  return (t + "\n" + articleText(articleFromHtml(html, siteUrl))).replace(/\s+/g, " ").trim().toLowerCase();
}

// A title or topic as the website shows it: no marks that could become code on the website's pages
export const plainLine = (s: string, max: number) => String(s ?? "").replace(/[<>"`\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// An article written on the website before step 114, read into DELA's marks so it can be edited in DELA. Headings,
// lists, bold, italic, the website's own pictures and videos from the three sites are kept; anything else gives its words.
// ownPics: the start of the member's own DELA picture address ("<api>/articles/picture?p=<member>&f="); such a picture
// comes back as the article's own picture (art:), so a change the Team made on the website keeps the member's pictures.
export function articleFromHtml(html: string, siteUrl: string, ownPics = ""): string {
  let h = String(html ?? "").replace(/<(script|style)[^>]*>[\s\S]*?<\/\1\s*>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
  const host = (() => { try { return new URL(siteUrl).hostname.replace(/^www\./, ""); } catch { return ""; } })();
  h = h.replace(/<iframe[^>]*\ssrc=["']([^"']+)["'][^>]*>[\s\S]*?<\/iframe>/gi, (_m, src) => { const v = videoInfo(String(src).replace(/^\/\//, "https://")); return v ? "\n!video(" + v.embed.replace("youtube-nocookie.com/embed/", "youtube.com/embed/") + ")\n" : ""; });
  h = h.replace(/<img[^>]*>/gi, (tag) => {
    const src = (/\ssrc=["']([^"']+)["']/i.exec(tag) || [])[1] || "", alt = unent((/\salt=["']([^"']*)["']/i.exec(tag) || [])[1] || "").replace(/[\[\]\n]/g, " ").trim().slice(0, 160);
    const own = ownPics ? unent(src) : "";
    if (own && own.startsWith(ownPics)) {
      const file = own.slice(ownPics.length).split("&")[0];
      if (ART_REF.test("art:" + file)) return "\n![" + (alt || "Picture") + "](art:" + file + ")\n";
    }
    let path = "";
    if (/^\/[A-Za-z0-9._~%\/-]{1,300}$/.test(src)) path = src;
    else { try { const u = new URL(src); if (u.protocol === "https:" && host && u.hostname.replace(/^www\./, "") === host) path = u.pathname; } catch { /* not an address */ } }
    return path && WEB_REF.test("web:" + path) ? "\n![" + (alt || "Picture") + "](web:" + path + ")\n" : "";
  });
  h = h.replace(/<h([1-2])[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, _n, t) => "\n## " + t.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() + "\n");
  h = h.replace(/<h([3-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, _n, t) => "\n### " + t.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() + "\n");
  h = h.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_m, inner) => { let n = 0; return "\n" + inner.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_x: string, t: string) => "\n" + (++n) + ". " + t.replace(/\s+/g, " ").trim()) + "\n"; });
  h = h.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_m, t) => "\n- " + t.replace(/\s+/g, " ").trim());
  h = h.replace(/<(strong|b)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi, (_m, _t, _a, t) => { const x = t.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(); return x && !x.includes("*") ? "**" + x + "**" : x; });
  h = h.replace(/<(em|i)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi, (_m, _t, _a, t) => { const x = t.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(); return x && !x.includes("*") ? "*" + x + "*" : x; });
  h = h.replace(/<\s*(br)\s*\/?>/gi, "\n").replace(/<\/(p|div|ul|ol|blockquote)\s*>/gi, "\n\n").replace(/<[^>]*>/g, "");
  return unent(h).split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
