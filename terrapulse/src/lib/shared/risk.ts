/**
 * TerraPulse Environmental Pressure Index (EPI-TP).
 *
 * A transparent, indicator-based RELATIVE assessment. It ranks countries against each other on
 * documented environmental pressures. It is NOT a validated prediction of disasters or harm.
 *
 * Method
 * 1. Each indicator is computed per country from source data (see `compute`).
 * 2. Values are converted to percentile ranks (0–100) across all countries with data, with the
 *    sign chosen so that 100 = highest pressure. Percentiles are robust to the extreme skew of
 *    indicators such as water stress (values from <1 % to >1000 %).
 * 3. The composite score is the weighted mean of available indicator scores. Missing indicators
 *    are excluded and the remaining weights renormalised; a country needs at least
 *    `minIndicators` indicators, otherwise it is reported as "insufficient data".
 * 4. Coverage = share of total weight that had data; shown as a confidence measure.
 * 5. Contribution of indicator i = w_i · s_i / Σ w_j (over available j); contributions sum to the score.
 */
import type { Indicator, Projections } from "./types";

export interface RiskInputs {
  temperature_anomaly?: Indicator; precipitation?: Indicator; forest_share?: Indicator; tree_cover_loss?: Indicator;
  burnt_area?: Indicator; water_stress?: Indicator; pm25?: Indicator; land_area?: Indicator; projections?: Projections;
}

export interface RiskIndicatorDef {
  id: string; label: string; unit: string; direction: 1 | -1; defaultWeight: number; sources: string[];
  description: string; compute: (iso: string, d: RiskInputs) => { value: number; period: string } | null;
}

const series = (ind: Indicator | undefined, iso: string) => ind?.data[iso] ?? [];
const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

/** Mean of the last `n` years available for a country, requiring them to be recent (≥ minYear). */
function lastNMean(ind: Indicator | undefined, iso: string, n: number, minYear: number) {
  const s = series(ind, iso).filter(([y]) => y >= minYear);
  if (s.length < Math.min(n, 3)) return null;
  const tail = s.slice(-n);
  return { value: avg(tail.map(p => p[1])), period: `${tail[0][0]}–${tail[tail.length - 1][0]}` };
}

function landHa(d: RiskInputs, iso: string): number | null {
  const s = series(d.land_area, iso);
  return s.length ? s[s.length - 1][1] * 100 : null; // km² → ha
}

export const RISK_INDICATORS: RiskIndicatorDef[] = [
  {
    id: "warming", label: "Recent warming", unit: "°C vs 1991–2020", direction: 1, defaultWeight: 1, sources: ["country_temperature"],
    description: "Mean ERA5 temperature anomaly of the latest 5 complete years relative to 1991–2020.",
    compute: (iso, d) => lastNMean(d.temperature_anomaly, iso, 5, 2018),
  },
  {
    id: "drying", label: "Precipitation deficit", unit: "% vs 1991–2020", direction: -1, defaultWeight: 0.75, sources: ["country_precipitation"],
    description: "Change in mean annual precipitation over the latest 5 years compared with the 1991–2020 mean. Lower = drier.",
    compute: (iso, d) => {
      const s = series(d.precipitation, iso);
      const base = s.filter(([y]) => y >= 1991 && y <= 2020).map(p => p[1]);
      const recent = lastNMean(d.precipitation, iso, 5, 2018);
      if (base.length < 25 || !recent) return null;
      const b = avg(base);
      return b > 0 ? { value: ((recent.value - b) / b) * 100, period: recent.period } : null;
    },
  },
  {
    id: "forest_change", label: "Forest area change", unit: "percentage points / 10 yr", direction: -1, defaultWeight: 1, sources: ["country_forest_share"],
    description: "Change in forest share of land area over the latest 10 reported years (FAO). Negative = net forest loss.",
    compute: (iso, d) => {
      const s = series(d.forest_share, iso);
      if (s.length < 2) return null;
      const last = s[s.length - 1];
      const prev = s.find(([y]) => y === last[0] - 10);
      if (!prev || last[0] < 2015) return null;
      return { value: last[1] - prev[1], period: `${prev[0]}–${last[0]}` };
    },
  },
  {
    id: "tree_loss", label: "Tree cover loss rate", unit: "% of land area / yr", direction: 1, defaultWeight: 0.75, sources: ["country_tree_loss", "country_land_area"],
    description: "Mean annual tree cover loss (all drivers, UMD/GFW) in the latest 5 years as a share of land area. Includes temporary loss.",
    compute: (iso, d) => {
      const m = lastNMean(d.tree_cover_loss, iso, 5, 2018), land = landHa(d, iso);
      return m && land ? { value: (m.value / land) * 100, period: m.period } : null;
    },
  },
  {
    id: "fire", label: "Burnt area", unit: "% of land area / yr", direction: 1, defaultWeight: 0.75, sources: ["country_burnt_area", "country_land_area"],
    description: "Mean annual area burnt (GWIS) in the latest 5 complete years as a share of land area. Includes agricultural burning.",
    compute: (iso, d) => {
      const m = lastNMean(d.burnt_area, iso, 5, 2018), land = landHa(d, iso);
      return m && land ? { value: (m.value / land) * 100, period: m.period } : null;
    },
  },
  {
    id: "water_stress", label: "Water stress", unit: "% of available freshwater withdrawn", direction: 1, defaultWeight: 1, sources: ["country_water_stress"],
    description: "SDG 6.4.2 level of water stress (latest year, FAO AQUASTAT).",
    compute: (iso, d) => {
      const s = series(d.water_stress, iso);
      const last = s[s.length - 1];
      return last && last[0] >= 2015 ? { value: last[1], period: String(last[0]) } : null;
    },
  },
  {
    id: "air", label: "PM2.5 exposure", unit: "µg/m³", direction: 1, defaultWeight: 1, sources: ["country_pm25"],
    description: "Population-weighted annual PM2.5 (satellite-derived, WashU SatPM), latest year.",
    compute: (iso, d) => {
      const s = series(d.pm25, iso);
      const last = s[s.length - 1];
      return last && last[0] >= 2018 ? { value: last[1], period: String(last[0]) } : null;
    },
  },
  {
    id: "projected_warming", label: "Projected warming (SSP2-4.5, 2040–59)", unit: "°C vs 1995–2014", direction: 1, defaultWeight: 0.5, sources: ["cmip6_projections"],
    description: "CMIP6 ensemble-median projected change in annual temperature, intermediate scenario. A scenario projection, not a forecast.",
    compute: (iso, d) => {
      const v = d.projections?.data[iso]?.ssp245?.["2040-2059"];
      return typeof v === "number" ? { value: v, period: "2040–2059 (SSP2-4.5)" } : null;
    },
  },
];

/** Percentile rank in [0, 100] with mid-rank handling of ties. */
export function percentileRanks(values: Map<string, number>): Map<string, number> {
  const arr = [...values.entries()].sort((a, b) => a[1] - b[1]);
  const n = arr.length, out = new Map<string, number>();
  if (n === 1) { out.set(arr[0][0], 50); return out; }
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && arr[j + 1][1] === arr[i][1]) j++;
    const rank = (i + j) / 2;
    for (let k = i; k <= j; k++) out.set(arr[k][0], (rank / (n - 1)) * 100);
    i = j + 1;
  }
  return out;
}

export interface RiskComponent { id: string; label: string; raw: number | null; period: string | null; score: number | null; weight: number; contribution: number }
export interface RiskResult {
  iso3: string; score: number | null; band: string; coverage: number; available: number; components: RiskComponent[]; rank?: number;
}

export function band(score: number | null): string {
  if (score === null) return "Insufficient data";
  if (score >= 80) return "Very high relative pressure";
  if (score >= 60) return "High relative pressure";
  if (score >= 40) return "Moderate relative pressure";
  if (score >= 20) return "Low relative pressure";
  return "Very low relative pressure";
}

export function computeRisk(isoList: string[], inputs: RiskInputs, weights: Record<string, number> = {}, minIndicators = 5): RiskResult[] {
  const defs = RISK_INDICATORS;
  const raw = new Map<string, Map<string, { value: number; period: string }>>();
  for (const def of defs) {
    const m = new Map<string, { value: number; period: string }>();
    for (const iso of isoList) {
      const r = def.compute(iso, inputs);
      if (r && Number.isFinite(r.value)) m.set(iso, r);
    }
    raw.set(def.id, m);
  }
  const scores = new Map<string, Map<string, number>>();
  for (const def of defs) {
    const vals = new Map([...raw.get(def.id)!].map(([k, v]) => [k, v.value * def.direction]));
    scores.set(def.id, percentileRanks(vals));
  }
  const totalW = defs.reduce((s, d) => s + (weights[d.id] ?? d.defaultWeight), 0);
  const results: RiskResult[] = isoList.map(iso => {
    let sw = 0, acc = 0, available = 0;
    const comps: RiskComponent[] = defs.map(def => {
      const w = weights[def.id] ?? def.defaultWeight;
      const r = raw.get(def.id)!.get(iso) ?? null;
      const s = scores.get(def.id)!.get(iso);
      if (r && s !== undefined && w > 0) { sw += w; acc += w * s; available++; }
      return { id: def.id, label: def.label, raw: r?.value ?? null, period: r?.period ?? null, score: s ?? null, weight: w, contribution: 0 };
    });
    const ok = available >= minIndicators && sw > 0;
    const score = ok ? acc / sw : null;
    for (const c of comps) c.contribution = ok && c.score !== null && c.weight > 0 ? (c.weight * c.score) / sw : 0;
    return { iso3: iso, score, band: band(score), coverage: totalW ? sw / totalW : 0, available, components: comps };
  });
  const ranked = results.filter(r => r.score !== null).sort((a, b) => b.score! - a.score!);
  ranked.forEach((r, i) => { r.rank = i + 1; });
  return results;
}

/** Plain-language explanation of why a country received its score. */
export function explainRisk(r: RiskResult, name: string): string {
  if (r.score === null) return `${name} has data for only ${r.available} of ${r.components.length} indicators, which is below the minimum required, so no composite score is reported.`;
  const top = [...r.components].filter(c => c.score !== null && c.weight > 0).sort((a, b) => b.contribution - a.contribution);
  const high = top.filter(c => (c.score ?? 0) >= 75).map(c => c.label.toLowerCase());
  const low = top.filter(c => (c.score ?? 100) <= 25).map(c => c.label.toLowerCase());
  let s = `${name} scores ${r.score.toFixed(0)} / 100 (${r.band.toLowerCase()}), ranked ${r.rank} among scored countries, using ${r.available} of ${r.components.length} indicators (${Math.round(r.coverage * 100)} % of the total weight).`;
  if (high.length) s += ` The score is driven mainly by ${high.slice(0, 3).join(", ")}, where it ranks in the top quarter of countries.`;
  if (low.length) s += ` It ranks in the lowest quarter for ${low.slice(0, 3).join(", ")}.`;
  s += " Scores compare countries with each other; they do not measure absolute danger or predict events.";
  return s;
}
