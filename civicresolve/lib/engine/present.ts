import { DEPT_BY_ID, serviceSources } from "../data";
import type { Service } from "../data/types";

/** Compact view of a service for lists and search results. */
export function summarizeService(s: Service) {
  const d = DEPT_BY_ID[s.departmentId];
  return { id: s.id, name: s.name, category: s.category, state: s.state, summary: s.summary, department: d ? { id: d.id, name: d.name } : null, portalUrl: s.portalUrl ?? null, verification: s.verification, lastVerified: s.lastVerified, documentCount: s.documents.length, stepCount: s.steps.length, hasRules: s.rules.length > 0 };
}
/** Full record with the department and every source resolved, for the detail page. */
export function describeService(s: Service) {
  const d = DEPT_BY_ID[s.departmentId];
  return { ...s, department: d ?? null, sourceDetails: serviceSources(s) };
}
