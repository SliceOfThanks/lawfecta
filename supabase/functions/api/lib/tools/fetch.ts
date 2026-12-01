// Step 96b-2: DELA reads public help pages. The one way DELA opens another website, so every rule is here:
// - public https addresses only: no IP addresses inside a network, no localhost, private, link-local, carrier NAT or
//   cloud metadata addresses, no other ports, no logins in the address (checkUrl, the webhooks' own check);
// - each redirect is checked again the same way, and only a few are followed;
// - a time limit on each page, a size limit on what is read, only text/html and text/plain;
// - never a cookie, a login or a key: the request carries no credentials at all;
// - step 96b-3: a site that turns automatic readers away (401, 403 or 429, or a bot check such as Cloudflare's "Just a
//   moment...") is "blocked". DELA never tries to get past a bot check: no browser emulation, no other reader name, no
//   retry tricks. The Lawfecta Team adds what DELA needs to know about that tool instead.
import { checkUrl, type Resolver } from "../webhooks/deliver.ts";

// types, agent and accept are for the one other reader that uses this fetch: the Tech catalog's published Google Sheet (CSV)
export type FetchLimits = { timeoutMs: number; maxBytes: number; maxRedirects: number; types?: string[]; agent?: string; accept?: string; allowHost?: (host: string) => boolean };
export type Fetched = { ok: true; url: string; type: string; body: string; cut: boolean } | { ok: false; reason: string; url?: string };

const TYPES = ["text/html", "text/plain", "application/xhtml+xml"];
// A plain name for the reader, with no contact details (the sites it reads are public help centers)
const AGENT = "Lawfecta-DELA-HelpReader/1 (reads public help pages)";
// Answers that mean "no automatic readers here"
const BLOCK_STATUS = [401, 403, 429];
const CHALLENGE = /<title[^>]*>\s*(just a moment|attention required|please wait\b|access denied|are you a robot|verify you are human|security check)|\bcf-chl-|_cf_chl_opt|_incapsula_resource/i;
// A captcha or a bot-check script on a page with almost no words is a bot check; a help page with a contact form, or
// with the script a site adds to every page, is not
const CAPTCHA = /g-recaptcha|hcaptcha|cf-turnstile|challenges\.cloudflare\.com|\/cdn-cgi\/challenge-platform|captcha-delivery|px-captcha/i;
export function isChallenge(body: string): boolean {
  const b = String(body ?? "").slice(0, 40000);
  if (CHALLENGE.test(b)) return true;
  if (!CAPTCHA.test(b)) return false;
  const words = b.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, " ").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return words.length < 1500;
}

export async function safeGet(f: typeof fetch, resolve: Resolver, raw: string, lim: FetchLimits): Promise<Fetched> {
  let url = String(raw ?? "").trim();
  for (let hop = 0; hop <= lim.maxRedirects; hop++) {
    const c = await checkUrl(url, resolve);
    if (!c.ok) return { ok: false, reason: c.reason, url };
    // The sheet reader follows Google only (docs.google.com and the googleusercontent.com host it redirects to)
    if (lim.allowHost && !lim.allowHost(c.url.hostname.toLowerCase())) return { ok: false, reason: "host_not_allowed", url: c.url.href };
    let r: Response;
    try {
      r = await f(c.url.href, {
        method: "GET", redirect: "manual", credentials: "omit", signal: AbortSignal.timeout(Math.max(lim.timeoutMs, 500)),
        headers: { accept: lim.accept ?? "text/html, text/plain;q=0.8", "user-agent": lim.agent ?? AGENT },
      });
    } catch (e) {
      return { ok: false, reason: /timeout|timed out|abort/i.test(String(e)) ? "timeout" : "could_not_connect", url: c.url.href };
    }
    if (r.status >= 300 && r.status < 400) {
      const loc = r.headers.get("location") ?? "";
      await r.body?.cancel().catch(() => {});
      if (!loc) return { ok: false, reason: "bad_redirect", url: c.url.href };
      try { url = new URL(loc, c.url).href; } catch { return { ok: false, reason: "bad_redirect", url: c.url.href }; }
      continue;
    }
    if (BLOCK_STATUS.includes(r.status)) { await r.body?.cancel().catch(() => {}); return { ok: false, reason: "blocked", url: c.url.href }; }
    if (r.status !== 200) {
      // A bot check can also come as 503: only its first part is read, to tell it from a site that is down
      if (r.status === 503) { const t = await r.text().catch(() => ""); if (isChallenge(t)) return { ok: false, reason: "blocked", url: c.url.href }; }
      else await r.body?.cancel().catch(() => {});
      return { ok: false, reason: "http_" + r.status, url: c.url.href };
    }
    const type = (r.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!(lim.types ?? TYPES).includes(type)) { await r.body?.cancel().catch(() => {}); return { ok: false, reason: "not_a_web_page", url: c.url.href }; }
    // Read only the first part of a long page; the rest is never downloaded
    const reader = r.body?.getReader();
    const parts: Uint8Array[] = [];
    let size = 0, cut = false;
    try {
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        const room = lim.maxBytes - size;
        if (value.length >= room) { parts.push(value.slice(0, Math.max(room, 0))); size += Math.max(room, 0); cut = true; break; }
        parts.push(value); size += value.length;
      }
    } catch (e) {
      if (!size) return { ok: false, reason: /timeout|timed out|abort/i.test(String(e)) ? "timeout" : "could_not_connect", url: c.url.href };
      cut = true;
    } finally {
      if (cut) await reader?.cancel().catch(() => {});
    }
    const all = new Uint8Array(size);
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.length; }
    const text = new TextDecoder("utf-8", { fatal: false }).decode(all);
    if (!lim.types && type !== "text/plain" && isChallenge(text)) return { ok: false, reason: "blocked", url: c.url.href };
    return { ok: true, url: c.url.href, type, body: text, cut };
  }
  return { ok: false, reason: "too_many_redirects", url };
}
