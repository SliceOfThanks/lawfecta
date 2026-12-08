// Step 109a: Library areas (docs/briefs/step-109a-library-areas.md). Pure helpers for the server; the database
// (migration 0232) holds the catalog and checks every change.

// The eight areas Lawfecta provides, in catalog order (keys never change)
export const AREA_KEYS = ["client_intake", "matter_management", "billing", "firm_operations", "people_training", "technology_security", "marketing", "risk_compliance"] as const;
export const DEFAULT_AREAS = AREA_KEYS.slice(0, 4);

// The seven old categories (playbooks.lifecycle) and the area each moved to (dela_lib_area_backfill in 0232)
export const LIFECYCLE_AREA: Record<string, string> = {
  INT: "client_intake", ENG: "client_intake", MAT: "matter_management", DOC: "matter_management", CLS: "matter_management", BIL: "billing", ADM: "firm_operations",
};

// An area key as a request sends it: "" for none (clears), otherwise the trimmed lowercase key, or null when it cannot be
// a key at all (the route answers bad_area without asking the database)
export function areaKey(x: unknown): string | null {
  if (x === null || x === undefined) return "";
  if (typeof x !== "string") return null;
  const k = x.trim().toLowerCase();
  if (k === "") return "";
  return /^[a-z_]{1,40}$/.test(k) ? k : null;
}

// A last-change time sent back by the page: kept exactly as the server gave it (microseconds matter), or null
export function changeTime(x: unknown): string | null {
  if (typeof x !== "string") return null;
  const t = x.trim().slice(0, 40);
  return t && !Number.isNaN(Date.parse(t)) ? t : null;
}
