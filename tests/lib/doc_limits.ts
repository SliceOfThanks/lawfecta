// The document limits for tests that read the document model alone (no api, no database): the numbers in
// config/decisions.json, handed to the model the way the api hands over the settings at the start of a request.
// Importing this file is enough. Test use only.
import { setDocLimits } from "../../supabase/functions/api/lib/documents/model.ts";

const cfg = JSON.parse(await Deno.readTextFile(new URL("../../config/decisions.json", import.meta.url)));
const all: Record<string, unknown> = {};
for (const s of cfg.sections) for (const it of s.items) all[it.key] = it.value;
export const SHEET_LIMITS = { roles: all["documents.roles.max"], role_chars: all["documents.roles.name_max_chars"], time_rules: all["documents.time_rules.max"],
  triggers: all["documents.triggers.max"], firm_roles: all["documents.firm_roles.max"], gig_milestones: all["gig.milestones.max"] } as Record<string, number>;
setDocLimits(SHEET_LIMITS);
