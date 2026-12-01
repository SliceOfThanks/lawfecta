// Brilliant Directories member listings through BD's API v2 (support.brilliantdirectories.com, API v2 articles).
// GET /api/v2/user/get/{user_id} returns { status, message: [record] }; GET /api/v2/user/fields lists the site's fields;
// PUT /api/v2/user/update changes a listing. Permissions are per endpoint on the key (BD admin, API keys, Permissions):
// a call the key may not make answers 403. Needs BD_API_KEY and the site.url setting.

export type BdResult<T> = { ok: true; data: T; next?: string } | { ok: false; status: number; error: string };

type Fetch = typeof fetch;

function base(siteUrl: string) {
  return siteUrl.replace(/\/+$/, "");
}

// as: how the fields are sent. "form" is BD's own format and the default; "json" and "multipart" are kept for endpoints
// that may need them
export type BdBody = "form" | "json" | "multipart";
export async function bdCall<T>(f: Fetch, siteUrl: string, key: string, method: string, path: string, form?: Record<string, string>, as: BdBody = "form"): Promise<BdResult<T>> { return await call<T>(f, siteUrl, key, method, path, form, as); }

async function call<T>(f: Fetch, siteUrl: string, key: string, method: string, path: string, form?: Record<string, string>, as: BdBody = "form"): Promise<BdResult<T>> {
  if (!key) return { ok: false, status: 0, error: "bd_api_key_missing" };
  const b = base(siteUrl);
  if (!b.startsWith("https://")) return { ok: false, status: 0, error: "bd_site_url_missing" };
  const body = (): BodyInit | undefined => {
    if (!form) return undefined;
    if (as === "json") return JSON.stringify(form);
    if (as === "multipart") { const fd = new FormData(); for (const [k, v] of Object.entries(form)) fd.append(k, v); return fd; }
    return new URLSearchParams(form).toString();
  };
  // multipart sets its own content type with the boundary
  const type: Record<string, string> = !form || as === "multipart" ? {} : { "content-type": as === "json" ? "application/json" : "application/x-www-form-urlencoded" };
  const send = (url: string) => f(url, { method, headers: { "X-Api-Key": key, accept: "application/json", ...type }, body: body(), redirect: "manual" });
  try {
    let res = await send(b + path);
    // hirelegalhelp.com moves www to the plain address; follow once on the same site, keeping the method
    if (res.status >= 300 && res.status < 400) {
      const to = res.headers.get("location") ?? "";
      const next = to ? new URL(to, b + "/").toString() : "";
      const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");
      if (!next.startsWith("https://") || host(next) !== host(b)) return { ok: false, status: res.status, error: "bd_redirect" };
      res = await send(next);
    }
    const out = await res.json().catch(() => null) as Record<string, unknown> | null;
    if (!res.ok || !out || out.status !== "success") {
      const msg = out && typeof out.message === "string" ? out.message.slice(0, 160) : "";
      return { ok: false, status: res.status, error: (`bd ${res.status} ${msg}`).trim() };
    }
    // Lists page with a next_page token (BD API v2 user/get and similar)
    return { ok: true, data: out.message as T, next: typeof out.next_page === "string" && out.next_page ? out.next_page : undefined };
  } catch (e) {
    return { ok: false, status: 0, error: "bd_unreachable " + String((e as Error)?.message ?? e).slice(0, 80) };
  }
}

export type BdMember = Record<string, unknown>;

export async function bdMember(f: Fetch, siteUrl: string, key: string, userId: number): Promise<BdResult<BdMember>> {
  const r = await call<unknown>(f, siteUrl, key, "GET", "/api/v2/user/get/" + Math.trunc(userId));
  // Fix (claims open to everyone): BD answers a member number it does not have with status "error" and a "not found"
  // message, not always with a 404. That read as "the website did not answer"; it is a missing member.
  if (!r.ok && r.status > 0 && notFoundText(r.error)) return { ok: false, status: 404, error: "bd_member_not_found" };
  if (!r.ok) return r;
  const rec = Array.isArray(r.data) ? r.data[0] : r.data;
  if (!rec || typeof rec !== "object") return { ok: false, status: 404, error: "bd_member_not_found" };
  return { ok: true, data: rec as BdMember };
}

export async function bdFields(f: Fetch, siteUrl: string, key: string): Promise<BdResult<unknown>> {
  return await call<unknown>(f, siteUrl, key, "GET", "/api/v2/user/fields");
}

export async function bdCategories(f: Fetch, siteUrl: string, key: string): Promise<BdResult<unknown>> {
  return await call<unknown>(f, siteUrl, key, "GET", "/api/v2/list_professions/tree");
}

// Every row of a BD list (list_professions, list_services), page by page with BD's next_page token. A page that fails
// fails the whole list, so a half list is never taken for the whole one.
// The website's words for "nobody matches" (it does not always send a 404 with them)
function notFoundText(error: string) { return /not\s*found|no\s+(user|member|record|result)s?\b|does\s*n[o']t\s+exist|invalid\s+user/i.test(error); }

export async function bdList(f: Fetch, siteUrl: string, key: string, path: string, maxPages = 60): Promise<BdResult<Array<Record<string, unknown>>>> {
  const rows: Array<Record<string, unknown>> = [];
  let page = "";
  for (let i = 0; i < maxPages; i++) {
    const r = await call<unknown>(f, siteUrl, key, "GET", path + (path.includes("?") ? "&" : "?") + "limit=100" + (page ? "&page=" + encodeURIComponent(page) : ""));
    // Fix (step 82d review, 2026-12-01): the website answers a search that finds nobody (for example an email address it
    // does not have) with HTTP 200, status "error" and "User not found". That is an empty list, not "the website did not
    // answer"; read as a failure, every new claim listing and every member move stopped at its email check.
    if (!r.ok && r.status > 0 && notFoundText(r.error)) return i === 0 ? { ok: false, status: 404, error: "bd_not_found" } : { ok: true, data: rows };
    if (!r.ok) return r;
    if (Array.isArray(r.data)) for (const x of r.data) if (x && typeof x === "object") rows.push(x as Record<string, unknown>);
    if (!r.next || r.next === page) return { ok: true, data: rows };
    page = r.next;
  }
  return { ok: false, status: 0, error: "bd_too_many_pages" };
}

export async function bdUpdate(f: Fetch, siteUrl: string, key: string, userId: number, fields: Record<string, string>): Promise<BdResult<unknown>> {
  return await call<unknown>(f, siteUrl, key, "PUT", "/api/v2/user/update", { ...fields, user_id: String(Math.trunc(userId)) });
}

// For the team's check of what the site holds: field names and value kinds, never the values
export function shapeOf(rec: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!rec || typeof rec !== "object") return out;
  for (const [k, v] of Object.entries(rec as Record<string, unknown>)) {
    out[k] = v === null || v === undefined || v === "" ? "empty" : Array.isArray(v) ? "list" : typeof v === "object" ? "object" : typeof v === "number" || /^[0-9]+$/.test(String(v)) ? "number" : "text";
  }
  return out;
}
