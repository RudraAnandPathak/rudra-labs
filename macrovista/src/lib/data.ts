import { useEffect, useState, type CSSProperties } from 'react';
import registryJson from '../../shared/registry.json';
import type { Country, IndicatorDef, IndicatorMeta, Registry, SeriesMap } from '../../shared/types';

export const registry = registryJson as Registry;
export const indicators = registry.indicators;
export const indicatorById = (id: string): IndicatorDef | undefined => indicators.find((i) => i.id === id);

const cache = new Map<string, Promise<unknown>>();
function load<T>(file: string): Promise<T> {
  let p = cache.get(file) as Promise<T> | undefined;
  if (!p) {
    p = fetch(`/data/${file}`).then((r) => { if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    p.catch(() => cache.delete(file));
    cache.set(file, p);
  }
  return p;
}
export function clearDataCache() { cache.clear(); }

export interface Loaded<T> { data: T | null; error: string | null }
function useLoad<T>(file: string): Loaded<T> {
  const [s, setS] = useState<Loaded<T>>({ data: null, error: null });
  useEffect(() => {
    let live = true;
    setS({ data: null, error: null });
    load<T>(file).then((d) => live && setS({ data: d, error: null }), (e: Error) => live && setS({ data: null, error: e.message }));
    return () => { live = false; };
  }, [file]);
  return s;
}

export const useCountries = () => { const r = useLoad<{ countries: Country[]; fetchedAt: string }>('countries.json'); return { ...r, data: r.data?.countries ?? null }; };
export const useMeta = () => useLoad<Record<string, IndicatorMeta>>('indicators.json');
export const useSeries = (id: string) => useLoad<SeriesMap>(`series/${id}.json`);
export const useMap = () => useLoad<GeoJSON.FeatureCollection<GeoJSON.Geometry, { iso3: string; name: string }>>('map.json');

/** Loads several series at once. Returns only when all are ready. */
export function useSeriesMany(ids: string[]): Loaded<Record<string, SeriesMap>> {
  const key = ids.join('|');
  const [s, setS] = useState<Loaded<Record<string, SeriesMap>>>({ data: null, error: null });
  useEffect(() => {
    let live = true;
    setS({ data: null, error: null });
    Promise.all(ids.map((i) => load<SeriesMap>(`series/${i}.json`))).then(
      (arr) => live && setS({ data: Object.fromEntries(ids.map((i, n) => [i, arr[n]])), error: null }),
      (e: Error) => live && setS({ data: null, error: e.message }),
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return s;
}

export const PALETTE = ['#38d3f5', '#f5b544', '#34d399', '#c4a7ff', '#ff8a7a', '#9fb3d9'];
/** Shared chart styling so every chart reads as one system. */
export const CHART = { grid: '#1b2a47', tick: '#a0adc6', ink: '#e8edf7' };
export const TIP: CSSProperties = { fontSize: 13, borderRadius: 8, border: '1px solid #2c3d62', background: 'rgba(8,14,30,.96)', color: '#e8edf7', boxShadow: '0 12px 30px -12px rgba(0,0,0,.8)' };
export const MAX_COMPARE = 6;

export function indicatorUrl(code: string, iso2?: string) { return `${registry.source.indicatorUrl}${code}${iso2 ? `?locations=${iso2}` : ''}`; }
export function download(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ForecastEval { version: string; builtAt: string; refYear: number; targets: Record<string, { countries: number; best: string; models: Record<string, { h: number; n: number; mae: number; rmse: number; mase: number | null; bias: number }[]>; q: Record<string, { lo: number; hi: number; n: number }> }> }
export const useForecastEval = () => useLoad<ForecastEval>('forecast/evaluation.json');
