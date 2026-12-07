/** Typed, cached access to TerraPulse data snapshots and live endpoints. */
import { useEffect, useState } from "react";
import type { Catalog, CountryInfo, Fact, Indicator, MapLayer, Projections, Series } from "./shared/types";

const cache = new Map<string, Promise<unknown>>();

export class DataError extends Error {
  constructor(message: string, public status?: number) { super(message); this.name = "DataError"; }
}

export async function getJson<T>(path: string, { live = false, timeoutMs = 20000 } = {}): Promise<T> {
  if (!live && cache.has(path)) return cache.get(path) as Promise<T>;
  const p = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(path, { signal: ctrl.signal, headers: { Accept: "application/json" } });
      const type = r.headers.get("content-type") ?? "";
      if (!type.includes("json")) throw new DataError(r.ok ? "This endpoint is not available in the current deployment." : `Request failed (${r.status}).`, r.status);
      const body = await r.json();
      if (!r.ok) throw new DataError(body?.error ?? `Request failed (${r.status}).`, r.status);
      return body as T;
    } catch (e) {
      if ((e as Error).name === "AbortError") throw new DataError("The request timed out.");
      if (e instanceof DataError) throw e;
      throw new DataError("Network error – the data could not be loaded.");
    } finally { clearTimeout(timer); }
  })();
  if (!live) {
    cache.set(path, p);
    p.catch(() => cache.delete(path));
  }
  return p;
}

export const api = {
  catalog: () => getJson<Catalog>("/data/catalog.json"),
  series: (id: string) => getJson<Series>(`/data/series/${id}.json`),
  zonal: () => getJson<{ zones: Record<string, [number, number][]>; baseline: string; unit: string; source: string }>("/data/series/gistemp_zonal.json"),
  disasters: () => getJson<{ by_type: Record<string, [number, number][]>; warning: string; source: string }>("/data/series/disasters.json"),
  indicator: (id: string) => getJson<Indicator>(`/data/indicators/${id}.json`),
  countries: () => getJson<CountryInfo[]>("/data/geo/countries-index.json"),
  layers: () => getJson<{ generated: string; layers: MapLayer[] }>("/data/layers.json"),
  projections: () => getJson<Projections>("/data/projections.json"),
  facts: () => getJson<Fact[]>("/data/facts.json"),
  validation: () => getJson<{ generated_at: string; summary: Record<string, number>; sources: Record<string, { status: string; checks: { check: string; passed: boolean; detail: string; severity: string }[] }>; cross_checks: { check: string; passed: boolean; detail: string }[] }>("/data/validation-report.json"),
};

export type AsyncState<T> = { status: "loading" } | { status: "error"; error: string } | { status: "ready"; data: T };

/** Load data with loading / error state. `deps` re-trigger the load. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []): AsyncState<T> & { reload: () => void } {
  const [state, setState] = useState<AsyncState<T>>({ status: "loading" });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    setState({ status: "loading" });
    fn().then(d => alive && setState({ status: "ready", data: d }))
      .catch(e => alive && setState({ status: "error", error: e instanceof Error ? e.message : String(e) }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { ...state, reload: () => setN(x => x + 1) };
}

export function useSources() {
  return useAsync(() => api.catalog().then(c => new Map(c.sources.map(s => [s.id, s]))));
}
