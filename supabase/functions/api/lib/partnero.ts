// Partnero adapter: tells Partnero about an affiliate's referral when its first payment counts, and takes it back
// on a reversal. Partnero works out the affiliate's commission from its own program settings.
// Needs PARTNERO_API_KEY (a Supabase secret Stacey adds) and the setting referrals.partnero_sync = true.
// Built from Partnero's public API reference (POST /v1/transactions with customer, partner, key, amount;
// DELETE /v1/transactions/{key}). The build sandbox cannot reach partnero.com, so the first Staging test with a real
// Partnero account checks the field names and the amount unit before the setting is turned on for real.
export const PARTNERO_API = "https://api.partnero.com/v1";

export type PartneroSale = { key: string; customerKey: string; name: string; email: string; affiliateKey: string; amountCents: number };
export type PartneroResult = { ok: true; note?: string } | { ok: false; retry: boolean; error: string };

// One transaction key per referral, so a retry or a second message can never count twice
export const saleKey = (referralId: number | string) => `dela-ref-${referralId}`;

async function call(method: string, path: string, apiKey: string, body: unknown, fetchFn: typeof fetch): Promise<Response> {
  return await fetchFn(PARTNERO_API + path, {
    method,
    headers: { authorization: `Bearer ${apiKey}`, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
}

function failure(status: number, text: string): PartneroResult {
  return { ok: false, retry: status === 0 || status === 429 || status >= 500, error: `partnero ${status} ${text.slice(0, 160)}`.trim() };
}

export async function sendSale(s: PartneroSale, apiKey: string, fetchFn: typeof fetch = fetch): Promise<PartneroResult> {
  // A missing key is retried: the job waits a while in case Stacey is adding it
  if (!apiKey) return { ok: false, retry: true, error: "partnero_key_missing" };
  if (!Number.isInteger(s.amountCents) || s.amountCents <= 0) return { ok: false, retry: false, error: "no_sale_amount_for_plan" };
  try {
    const res = await call("POST", "/transactions", apiKey, {
      key: s.key,
      amount: s.amountCents / 100,
      action: "sale",
      customer: { key: s.customerKey, name: s.name, email: s.email },
      partner: { key: s.affiliateKey },
      options: { create_customer: true },
    }, fetchFn);
    const text = await res.text().catch(() => "");
    if (res.ok) return { ok: true };
    // Already recorded on an earlier try
    if ((res.status === 409 || res.status === 422) && /already|exists|taken/i.test(text)) return { ok: true, note: "already_recorded" };
    return failure(res.status, text);
  } catch (e) {
    return failure(0, "network " + String(e));
  }
}

export async function refundSale(key: string, apiKey: string, fetchFn: typeof fetch = fetch): Promise<PartneroResult> {
  if (!apiKey) return { ok: false, retry: true, error: "partnero_key_missing" };
  try {
    const res = await call("DELETE", "/transactions/" + encodeURIComponent(key), apiKey, null, fetchFn);
    const text = await res.text().catch(() => "");
    if (res.ok || res.status === 404) return { ok: true, note: res.status === 404 ? "not_in_partnero" : undefined };
    return failure(res.status, text);
  } catch (e) {
    return failure(0, "network " + String(e));
  }
}
