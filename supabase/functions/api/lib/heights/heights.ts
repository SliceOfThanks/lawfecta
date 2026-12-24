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

// The fields of the website's purchase report that Dela AI keeps for the Lawfecta Team's "to look at" list: short
// plain values only, and never a field whose name suggests a card, a password, a key or an account number.
const NEVER = ["card", "cvv", "cvc", "password", "passwd", "secret", "token", "ssn", "account_number", "routing", "iban", "api_key", "apikey"];
export function purchasePayload(raw: Record<string, unknown>, maxKeys = 40): Record<string, string> {
  const out: Record<string, string> = {};
  let n = 0;
  for (const k of Object.keys(raw)) {
    if (n >= maxKeys) break;
    const name = k.slice(0, 60), low = name.toLowerCase();
    if (NEVER.some((w) => low.includes(w))) continue;
    const v = raw[k];
    if (typeof v !== "string" && typeof v !== "number" && typeof v !== "boolean") continue;
    out[name] = String(v).slice(0, 200);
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
