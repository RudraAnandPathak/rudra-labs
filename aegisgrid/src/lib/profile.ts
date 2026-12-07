import type { Country, CountryIndex, Indicator, Series } from "./shared/types";
import { latestAtOrBefore } from "./shared/stats";

/** Indicators shown on country profiles, in comparisons and offered in Report Studio. */
export const PROFILE_GROUPS: { category: string; label: string; ids: string[] }[] = [
  { category: "energy", label: "Energy", ids: ["elec_access", "elec_access_rural", "clean_cooking", "renewables_share_elec", "low_carbon_share_elec", "elec_demand_pc", "elec_generation"] },
  { category: "transport", label: "Transport", ids: ["air_passengers", "container_teu", "rail_km", "lpi"] },
  { category: "water", label: "Water & sanitation", ids: ["water_basic", "water_safely", "sanitation_basic", "sanitation_safely", "water_stress"] },
  { category: "digital", label: "Digital", ids: ["internet_users", "broadband_subs", "mobile_subs"] },
  { category: "context", label: "Context", ids: ["population", "urban_pop_share", "pop_density", "gdp_pc_ppp"] },
];
export const PROFILE_IDS = PROFILE_GROUPS.flatMap(g => g.ids);

/** World Bank region name → aggregate code (names in the API carry stray trailing spaces). */
export function regionCode(c: Country | undefined, idx: CountryIndex): string | null {
  if (!c) return null;
  return idx.groups.find(g => g.name.trim() === c.region.trim())?.code ?? null;
}

export interface Latest { value: number; year: number }
export function latest(s: Series | undefined, maxYear = 9999, maxAge = Infinity): Latest | null {
  const p = latestAtOrBefore(s, maxYear, maxAge);
  return p ? { year: p[0], value: p[1] } : null;
}

/** Value about `years` before the latest point (exact year, else nearest earlier within 2 years). */
export function earlier(s: Series | undefined, from: number, years = 10): Latest | null {
  if (!s) return null;
  const target = from - years;
  for (let y = target; y >= target - 2; y--) { const p = s.find(([yy]) => yy === y); if (p) return { year: p[0], value: p[1] }; }
  return null;
}

export function indexBy(inds: Indicator[]): Record<string, Indicator> { return Object.fromEntries(inds.map(i => [i.id, i])); }
