// Step 109a: Library areas (docs/briefs/step-109a-library-areas.md). Pure helpers for the server; the database
// (migration 0233) holds the catalog and checks every change.

// The twelve areas Lawfecta provides, in catalog order (keys never change; migrations 0233 and 0245). All start on.
export const AREA_KEYS = ["client_intake", "matter_management", "legal_research_drafting", "billing", "firm_operations", "people_training", "marketing", "technology_security", "discovery_litigation", "filings_deadlines", "transactions_closings", "risk_compliance"] as const;
export const DEFAULT_AREAS = [...AREA_KEYS];

// The seven old categories (playbooks.lifecycle) and the area each moved to (dela_lib_area_backfill in 0233)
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
