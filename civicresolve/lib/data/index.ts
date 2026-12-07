import type { CategoryId, Department, GrievanceCategory, Scheme, Service, Source } from "./types";
import { SOURCES, SOURCE_BY_ID } from "./sources";
import { DEPARTMENTS } from "./departments";
import { SERVICES_UP } from "./services-up";
import { SERVICES_CENTRAL } from "./services-central";
import { SCHEMES } from "./schemes";
import { GRIEVANCE_CATEGORIES } from "./grievance";
import { CATEGORIES, CATEGORY_BY_ID } from "./categories";

/**
 * Registry. To add a state, create lib/data/services-<state>.ts, import it here and add it to SERVICE_PACKS,
 * then run `npm run data:validate`. Engines and APIs read only from this registry.
 */
const SERVICE_PACKS: Service[][] = [SERVICES_UP, SERVICES_CENTRAL];
export const SERVICES: Service[] = SERVICE_PACKS.flat();
export const DATASET_VERSION = "2026-12-01";
export { SOURCES, SOURCE_BY_ID, DEPARTMENTS, SCHEMES, GRIEVANCE_CATEGORIES, CATEGORIES, CATEGORY_BY_ID };

export const SERVICE_BY_ID: Record<string, Service> = Object.fromEntries(SERVICES.map((s) => [s.id, s]));
export const DEPT_BY_ID: Record<string, Department> = Object.fromEntries(DEPARTMENTS.map((d) => [d.id, d]));
export const SCHEME_BY_ID: Record<string, Scheme> = Object.fromEntries(SCHEMES.map((s) => [s.id, s]));
export const GRIEVANCE_BY_ID: Record<string, GrievanceCategory> = Object.fromEntries(GRIEVANCE_CATEGORIES.map((g) => [g.id, g]));

export const sourcesFor = (ids: string[]): Source[] => [...new Set(ids)].map((id) => SOURCE_BY_ID[id]).filter(Boolean);
export const serviceSources = (s: Service): Source[] => sourcesFor([...s.sources, ...s.documents.flatMap((d) => d.src), ...s.steps.flatMap((x) => x.src)]);

export const STATES = [{ code: "UP", name: { en: "Uttar Pradesh", hi: "उत्तर प्रदेश" } }];
export function categoryCounts(): Record<CategoryId, number> {
  const out = Object.fromEntries(CATEGORIES.map((c) => [c.id, 0])) as Record<CategoryId, number>;
  for (const s of SERVICES) out[s.category]++;
  for (const s of SCHEMES) if (!s.serviceId) out[s.category]++;
  return out;
}
export function servicesInCategory(c: CategoryId) { return SERVICES.filter((s) => s.category === c); }
