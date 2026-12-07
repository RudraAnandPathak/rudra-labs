export interface WbPage { page: number; pages: number; total: number; lastupdated: string | null; rows: WbRow[] }
export interface WbRow { countryiso3code: string; date: string; value: number | null; country?: { id: string; value: string } }
export function parseWbPage(json: unknown): WbPage;
export function rowsToSeries(rows: WbRow[], keep?: Set<string>): Record<string, [number, number][]>;
