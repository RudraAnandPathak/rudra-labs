import type { ReportSource } from '../../shared/report';
import type { Country, IndicatorMeta, SeriesMap } from '../../shared/types';
import type { TradeFile } from '../../shared/trade';

const cache = new Map<string, Promise<unknown>>();
function get<T>(file: string, optional = false): Promise<T | null> {
  let p = cache.get(file) as Promise<T | null> | undefined;
  if (!p) {
    p = fetch(`/data/${file}`).then((r) => { if (r.status === 404 && optional) return null; if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    p.catch(() => cache.delete(file)); cache.set(file, p);
  }
  return p;
}
/** Reads the same /data snapshot files as every other page. Trade files that are missing return null so reports say so instead of failing. */
export const webSource: ReportSource = {
  countries: async () => (await get<{ countries: Country[] }>('countries.json'))!.countries,
  series: async (id) => (await get<SeriesMap>(`series/${id}.json`))!,
  trade: (iso) => get<TradeFile>(`trade/${iso}.json`, true),
  summary: async () => (await get<{ rows: never }>('trade/summary.json', true))?.rows ?? null,
  conc: async () => (await get<{ rows: never }>('trade/concentration.json', true))?.rows ?? null,
  tradeFetchedAt: async () => (await get<{ fetchedAt?: string }>('trade/index.json', true))?.fetchedAt ?? null,
  meta: () => get<Record<string, IndicatorMeta>>('indicators.json', true),
};
