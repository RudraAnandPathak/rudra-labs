export type Delivery = "snapshot" | "cached_api" | "live" | "derived" | "experimental";
export type SourceStatus = "operational" | "partially_operational" | "awaiting_credentials" | "unavailable" | "historical_snapshot";
export type Category = "energy" | "transport" | "water" | "digital" | "urban" | "economy" | "environment" | "investment";

export interface ValidationCheck { check: string; passed: boolean; detail: string; severity: string }

export interface SourceEntry {
  id: string; name: string; provider: string; url: string; origin_url: string; delivery: Delivery; format: string; coverage: string;
  license: string; category: string; collected_at: string; status: SourceStatus; error: string | null; records?: number; period?: string;
  unit?: string; intermediary?: string; code?: string; limitations: string[]; description?: string; size_bytes?: number; upstream_updated?: string | null;
  missing?: MissingStats; validation: { status: string; checks: ValidationCheck[] };
}

export interface Catalog {
  generated_at: string; build_seconds: number; sources: SourceEntry[];
  live_sources: { id: string; name: string; provider: string; endpoint: string; delivery: Delivery; credentials: string | null; upstream: string }[];
  not_integrated: { name: string; reason: string }[]; fetch_failures: { url: string; error: string; at: string }[];
}

export interface MissingStats { countries_total: number; countries_with_any: number; countries_recent_5y: number; median_latest_year: number | null; share_missing_recent: number }

export type Series = [number, number][];
export interface Indicator {
  id: string; code: string; title: string; unit: string; category: Category; provider: string; higher_is: "better" | "worse" | "neutral";
  description: string; limitations: string[]; source: "worldbank" | "owid"; source_id: string; origin_url: string; collected_at: string;
  years: [number, number] | null; missing: MissingStats; data: Record<string, Series>; groups: Record<string, Series>;
}
export interface IndicatorMeta { id: string; title: string; unit: string; category: Category; provider: string; higher_is: string; years: [number, number] | null; description: string; source: string; countries: number; recent: number }

export interface Country {
  iso3: string; iso2: string; name: string; region: string; income: string; capital: string | null; lon: number | null; lat: number | null;
  bbox?: [number, number, number, number]; centroid?: [number, number]; in_map: boolean;
}
export interface CountryIndex { countries: Country[]; groups: { code: string; name: string }[] }

export interface Project {
  id: string; name: string; iso3: string | null; country: string | null; region: string | null; category: "energy" | "transport" | "water" | "digital" | "urban";
  classified_by: string; status: string; approved: string | null; closing: string | null; commitment_usd: number | null; agency: string | null;
  borrower: string | null; instrument: string | null; url: string; p2a_updated: string | null;
}
export interface ProjectsFile { retrieved: string; projects: Project[]; excluded: Record<string, number>; source: string }

export interface Cable { id: string; name: string; countries: string[]; length_km: number | null; year: number | null }
export interface CablesFile { cables: Cable[]; links: { a: string; b: string; n: number }[]; per_country: Record<string, number> }

export interface EnergyMix { sources: string[]; unit: string; data: Record<string, Record<string, (number | null)[]>> }

export interface Fact { id: string; source: string; title: string; text: string; type: string }
