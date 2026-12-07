export type Kind = 'usd' | 'pct' | 'count' | 'index';
export interface IndicatorDef { id: string; code: string; label: string; group: string; unit: string; kind: Kind; decimals: number; tip: string; basis?: string }
export interface Registry { source: { id: string; organisation: string; dataset: string; apiDocs: string; indicatorUrl: string; licence: string; frequency: string }; indicators: IndicatorDef[] }
export interface IndicatorMeta { id: string; code: string; name: string; sourceNote: string; sourceOrganization: string; wbSource?: string; apiLastUpdated: string; fetchedAt: string; firstYear: number; lastYear: number; countries: number }
export interface Country { iso3: string; iso2: string; name: string; region: string; income: string; capital: string; lon: number | null; lat: number | null; aggregate?: boolean }
export type Point = [year: number, value: number];
export type SeriesMap = Record<string, Point[]>;
