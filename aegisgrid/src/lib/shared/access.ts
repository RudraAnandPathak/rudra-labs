/**
 * AegisGrid Infrastructure Accessibility Index (experimental comparative index).
 *
 * NOT an official ranking. Formula:
 *   For each country c and indicator i, take the latest value v_ci reported in [refYear − maxAge, refYear].
 *   Normalise to 0–100:  access shares (% of population) are used as they are; the Logistics Performance
 *   Index (1–5) is rescaled as (v − 1) / 4 × 100.
 *   Score_c = Σ_i w_i · s_ci / Σ_i w_i   over the indicators available for c (missing values are EXCLUDED,
 *   never treated as zero), provided c has at least `minIndicators` indicators.
 *   Coverage_c = Σ_available w_i / Σ_all w_i.   Contribution_ci = w_i · s_ci / Σ_available w_i (sums to Score_c).
 *   Confidence: high if coverage ≥ 0.8 and all values within 3 years of the reference year; medium if
 *   coverage ≥ 0.6; otherwise low.
 */
import type { Indicator } from "./types";

export interface AccessIndicatorDef { id: string; label: string; scale: "percent" | "lpi"; defaultWeight: number; note: string }

export const ACCESS_INDICATORS: AccessIndicatorDef[] = [
  { id: "elec_access", label: "Electricity access", scale: "percent", defaultWeight: 1, note: "% of population with electricity (SDG 7.1.1)." },
  { id: "internet_users", label: "Internet use", scale: "percent", defaultWeight: 1, note: "% of population using the Internet (ITU)." },
  { id: "water_basic", label: "Basic drinking water", scale: "percent", defaultWeight: 1, note: "% with at least basic drinking water (JMP). 'Basic' is used because 'safely managed' is missing for many countries." },
  { id: "sanitation_basic", label: "Basic sanitation", scale: "percent", defaultWeight: 1, note: "% with at least basic sanitation (JMP)." },
  { id: "clean_cooking", label: "Clean cooking", scale: "percent", defaultWeight: 0.5, note: "% with clean cooking fuels and technologies (SDG 7.1.2)." },
  { id: "lpi", label: "Logistics performance", scale: "lpi", defaultWeight: 0.5, note: "World Bank LPI (1–5) rescaled to 0–100. A perception-survey proxy for transport and trade infrastructure." },
];

export interface AccessComponent { id: string; label: string; raw: number | null; year: number | null; score: number | null; weight: number; contribution: number }
export interface AccessResult { iso3: string; score: number | null; coverage: number; available: number; confidence: "high" | "medium" | "low" | "insufficient"; components: AccessComponent[]; rank?: number; oldestYear: number | null }

export function normalise(v: number, scale: AccessIndicatorDef["scale"]): number {
  const s = scale === "lpi" ? ((v - 1) / 4) * 100 : v;
  return Math.max(0, Math.min(100, s));
}

export function latestWithin(series: [number, number][] | undefined, refYear: number, maxAge: number): [number, number] | null {
  if (!series) return null;
  for (let i = series.length - 1; i >= 0; i--) {
    const [y] = series[i];
    if (y > refYear) continue;
    return refYear - y <= maxAge ? series[i] : null;
  }
  return null;
}

export interface AccessOptions { weights?: Record<string, number>; refYear: number; maxAge?: number; minIndicators?: number }

export function computeAccess(isos: string[], inds: Record<string, Indicator | undefined>, opts: AccessOptions): AccessResult[] {
  const maxAge = opts.maxAge ?? 6, minInd = opts.minIndicators ?? 4;
  const w = (id: string) => opts.weights?.[id] ?? ACCESS_INDICATORS.find(d => d.id === id)!.defaultWeight;
  const totalW = ACCESS_INDICATORS.reduce((s, d) => s + w(d.id), 0);
  const res: AccessResult[] = isos.map(iso => {
    let sw = 0, acc = 0, available = 0, oldest: number | null = null;
    const comps: AccessComponent[] = ACCESS_INDICATORS.map(d => {
      const p = latestWithin(inds[d.id]?.data[iso], opts.refYear, maxAge);
      const weight = w(d.id);
      if (!p) return { id: d.id, label: d.label, raw: null, year: null, score: null, weight, contribution: 0 };
      const s = normalise(p[1], d.scale);
      if (weight > 0) { sw += weight; acc += weight * s; available++; oldest = oldest === null ? p[0] : Math.min(oldest, p[0]); }
      return { id: d.id, label: d.label, raw: p[1], year: p[0], score: s, weight, contribution: 0 };
    });
    const ok = available >= minInd && sw > 0;
    const score = ok ? acc / sw : null;
    for (const c of comps) c.contribution = ok && c.score !== null && c.weight > 0 ? (c.weight * c.score) / sw : 0;
    const coverage = totalW ? sw / totalW : 0;
    const fresh = oldest !== null && opts.refYear - (oldest as number) <= 3;
    const confidence: AccessResult["confidence"] = !ok ? "insufficient" : coverage >= 0.8 && fresh ? "high" : coverage >= 0.6 ? "medium" : "low";
    return { iso3: iso, score, coverage, available, confidence, components: comps, oldestYear: oldest };
  });
  res.filter(r => r.score !== null).sort((a, b) => b.score! - a.score!).forEach((r, i) => { r.rank = i + 1; });
  return res;
}
