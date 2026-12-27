// Step 148 (docs/briefs/step-148-community-programs.md): what Dela AI needs from Heights Platform, where a program's
// course is held. Two calls: enroll a student in a course or bundle, and take them out of it.
// The real connection is NOT written yet, on purpose. The audit (docs/audits/community-2026-12/AUDIT.md, 4.2) found
// the calls in a web search only: the address, the field names and the way the API key is sent are proven by one real
// Heights call before the connection is written. Until then every call answers "heights_not_connected": the
// enrollment then shows "Heights: problem" with that reason, and nothing is sent anywhere. Tests pass a stand-in.
export type HeightsStudent = { email: string; name: string };
export type HeightsTarget = { id: string; kind: "course" | "bundle" };
// retry false: trying again cannot help (for example the email is not accepted)
export type HeightsRes = { ok: true } | { ok: false; error: string; retry?: boolean };

export interface HeightsApi {
  // Creates the student when the email is new, then enrolls them. Enrolling twice must be harmless.
  enroll(student: HeightsStudent, target: HeightsTarget): Promise<HeightsRes>;
  // Takes the student out of the course or bundle. A student who is not in it answers ok.
  unenroll(student: HeightsStudent, target: HeightsTarget): Promise<HeightsRes>;
}

const NO: HeightsRes = { ok: false, error: "heights_not_connected", retry: false };
export const heightsNotConnected: HeightsApi = { enroll: () => Promise.resolve(NO), unenroll: () => Promise.resolve(NO) };

// The fields of the website's purchase report that Dela AI keeps for the Lawfecta Team's "to look at" list. The name
// of every field is kept, so the Team can learn how the website names things. A value is kept only for a field that
// identifies the purchase (an id, a product, a member, an event, a type, a status). Every other value is replaced by
// "(not kept)": no amount, no email, phone or address, nothing of a card. A field whose name suggests a card, a
// password, a key or an account number is left out whole.
const NEVER = ["card", "cvv", "cvc", "cc_", "ccnum", "pan", "exp_", "expir", "password", "passwd", "secret", "token", "ssn", "account_number", "routing", "iban", "api_key", "apikey"];
const KEEP = new Set(["id", "ids", "product", "sku", "member", "user", "event", "type", "status", "action", "order", "purchase", "transaction", "refund", "refunded"]);
const PERSONAL = new Set(["email", "mail", "phone", "tel", "mobile", "address", "street", "city", "zip", "postal", "name", "first", "last", "ip", "amount", "price", "total", "subtotal", "tax", "paid", "fee", "discount", "currency"]);
export const NOT_KEPT = "(not kept)";
export function purchasePayload(raw: Record<string, unknown>, maxKeys = 40): Record<string, string> {
  const out: Record<string, string> = {};
  let n = 0;
  for (const k of Object.keys(raw)) {
    if (n >= maxKeys) break;
    const name = k.slice(0, 60), low = name.toLowerCase();
    if (NEVER.some((w) => low.includes(w))) continue;
    const v = raw[k];
    if (typeof v !== "string" && typeof v !== "number" && typeof v !== "boolean") continue;
    const words = name.replace(/([a-z0-9])([A-Z])/g, (_m, a: string, b: string) => a + " " + b).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const keep = words.some((w) => KEEP.has(w)) && !words.some((w) => PERSONAL.has(w));
    out[name] = keep ? String(v).slice(0, 200) : NOT_KEPT;
    n++;
  }
  return out;
}

// The first of the candidate field names that the report carries with a value
export function pickField(raw: Record<string, unknown>, names: unknown): string {
  if (!Array.isArray(names)) return "";
  for (const n of names) {
    if (typeof n !== "string") continue;
    const v = raw[n];
    if ((typeof v === "string" || typeof v === "number") && String(v).trim() !== "") return String(v).trim().slice(0, 200);
  }
  return "";
}
