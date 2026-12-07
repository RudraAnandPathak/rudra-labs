export type DataKind = "observed" | "satellite_estimate" | "reanalysis" | "modelled" | "projection" | "compiled";
export type SourceStatus = "operational" | "partially_operational" | "awaiting_credentials" | "unavailable" | "historical_snapshot";

export interface ValidationCheck { check: string; passed: boolean; detail: string; severity: "info" | "warning" | "error" }

export interface SourceMeta {
  id: string; provider: string; dataset: string; url: string; origin_url: string; kind: DataKind; unit: string;
  coverage: string; methodology: string; update_frequency: string; limitations: string[]; domain: string;
  intermediary: string | null; baseline: string | null; collected_at: string | null; period: string | null;
  records: number; status: SourceStatus; validation: { status: string; checks: ValidationCheck[] }; error: string | null;
}

export interface LiveSource { id: string; provider: string; dataset: string; endpoint: string; upstream: string; credentials: string | null; kind: DataKind }

export interface Catalog {
  generated_at: string; build_seconds: number; sources: SourceMeta[]; live_sources: LiveSource[];
  layers: { id: string; title: string; gibs_id?: string; status: SourceStatus; domain: string; kind: DataKind; time?: LayerTime | null; error?: string | null; provider: string }[];
  cross_checks: ValidationCheck[]; fetch_failures: { url: string; error: string; at: string }[];
}

export interface SeriesSummary {
  first: { t: string | number; v: number }; latest: { t: string | number; v: number }; min: number; max: number;
  trend: { window: string; per_decade: number; ci95_per_decade: [number, number]; p_value: number; r2: number; n_eff: number } | null;
}

export interface Series {
  id: string; source: string; title: string; unit: string; kind: DataKind; baseline: string | null; frequency: string; coverage?: string;
  points: [string | number, number][]; summary: SeriesSummary; deseasonalized?: [string, number][]; rolling?: [string, number][];
}

export interface Indicator {
  id: string; source: string; title: string; unit: string; kind: DataKind; baseline: string | null; coverage: string;
  years: [number, number] | null; countries: number; aggregation: "sum" | "mean" | "pop_weighted";
  world: [number, number][]; regions_year: number | null;
  regions_latest: Record<string, { value: number; method: string; countries_with_data: number; countries_total: number }>;
  data: Record<string, [number, number][]>;
}

export interface CountryInfo { iso3: string; name: string; continent: string; subregion: string; centroid: [number, number]; bbox: [number, number, number, number]; pop_est: number }

export interface LayerTime { start: string | null; end: string | null; default: string; step: string | null }
export interface MapLayer {
  id: string; gibs_id?: string; title: string; domain: string; kind: DataKind; protocol: "wmts" | "wms" | "xyz";
  description: string; limitation: string; provider: string; origin_url: string; status: SourceStatus; error?: string;
  tiles?: string; tms?: string; maxzoom?: number; ext?: string; time?: LayerTime | null; legend_url?: string | null;
  legend?: { label: string; color: string }[];
}

export interface Projections {
  source: string; unit: string; baseline: string; periods: string[]; scenarios: Record<string, string>; statistic: string;
  data: Record<string, Record<string, Record<string, number>>>;
  ipcc_global: { source: string; url: string; baseline: string; observed_2011_2020: { best: number; range: [number, number] }; very_likely_2081_2100: Record<string, [number, number]> };
}

export interface Fact { id: string; source: string; title: string; text: string; type: string }
