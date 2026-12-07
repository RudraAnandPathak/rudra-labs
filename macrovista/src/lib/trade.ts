import { useEffect, useState } from 'react';
import type { TradeFile } from '../../shared/trade';
import type { Loaded } from './data';

export interface TradeIndex {
  source: { id: string; organisation: string; dataset: string; url: string; api: string; unit: string; coverage: string; productClassification: string; licence: string };
  prepared: string | null; fetchedAt: string; partnerYears: number[];
  partnerNames: Record<string, string>;
  reporters: Record<string, { available: boolean; firstYear?: number; latestYear?: number; partnerYears?: number[] }>;
  failed: string[];
}
const cache = new Map<string, Promise<unknown>>();
function load<T>(file: string): Promise<T> {
  let p = cache.get(file) as Promise<T> | undefined;
  if (!p) {
    p = fetch(`/data/trade/${file}`).then((r) => { if (!r.ok) throw new Error(r.status === 404 ? 'no trade file for this country' : `HTTP ${r.status}`); return r.json() as Promise<T>; });
    p.catch(() => cache.delete(file)); cache.set(file, p);
  }
  return p;
}
export const clearTradeCache = () => cache.clear();
function useFile<T>(file: string | null): Loaded<T> {
  const [s, setS] = useState<Loaded<T>>({ data: null, error: null });
  useEffect(() => {
    if (!file) { setS({ data: null, error: null }); return; }
    let live = true; setS({ data: null, error: null });
    load<T>(file).then((d) => live && setS({ data: d, error: null }), (e: Error) => live && setS({ data: null, error: e.message }));
    return () => { live = false; };
  }, [file]);
  return s;
}
export const useTradeIndex = () => useFile<TradeIndex>('index.json');
export const useTrade = (iso3: string | null) => useFile<TradeFile>(iso3 ? `${iso3}.json` : null);
export const useTradeSummary = () => useFile<{ unit: string; rows: NonNullable<import('../../shared/risk').RiskTradeInput['summary']> }>('summary.json');
export const useTradeConcentration = () => useFile<{ unit: string; rows: NonNullable<import('../../shared/risk').RiskTradeInput['conc']> }>('concentration.json');

/** Trade files for several countries at once (null where a country has no WITS record). */
export function useTradeMany(isos: string[]): { data: Record<string, TradeFile | null> | null; error: string | null } {
  const key = isos.join(',');
  const [s, setS] = useState<{ data: Record<string, TradeFile | null> | null; error: string | null }>({ data: null, error: null });
  useEffect(() => {
    let live = true; setS({ data: null, error: null });
    Promise.all(isos.map((i) => load<TradeFile>(`${i}.json`).then((f) => [i, f] as const, (e: Error) => (/no trade file/.test(e.message) ? ([i, null] as const) : Promise.reject(e)))))
      .then((r) => live && setS({ data: Object.fromEntries(r), error: null }), (e: Error) => live && setS({ data: null, error: e.message }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return s;
}
