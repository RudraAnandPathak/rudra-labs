import { api, type DocFull, type DocSummary, type Stats } from "./api";
import type { CompanyProfile } from "../core/types";
import { evaluateEligibility, eligibilityCounts, hasEntries } from "../core/eligibility";

export interface WorkspaceData { docs: DocFull[]; list: DocSummary[]; profile: CompanyProfile | null; stats: Stats }

/** Loads the list, then each analysed tender's analysis (up to 40), the profile and the stats. All of it is real stored data. */
export async function loadWorkspace(): Promise<WorkspaceData> {
  const [list, profile, stats] = await Promise.all([api.listDocs(), api.getProfile(), api.stats()]);
  const analysed = list.filter((d) => d.processing === "analysed").slice(0, 40);
  const docs = await Promise.all(analysed.map((d) => api.getDoc(d.id)));
  return { docs, list, profile, stats };
}

export type Fit = "eligible" | "blocked" | "unknown";
/** A tender counts as an eligible opportunity only when the user's profile has no clause marked "not satisfied" and at least one clause is satisfied or potentially satisfied. */
export function fitFor(doc: DocFull, profile: CompanyProfile | null): Fit {
  if (!doc.analysis || !profile || !hasEntries(profile)) return "unknown";
  const c = eligibilityCounts(evaluateEligibility(doc.analysis.requirements, profile, doc.estValue ?? undefined));
  if (c.not_satisfied > 0) return "blocked";
  return c.satisfied + c.potentially > 0 ? "eligible" : "unknown";
}
