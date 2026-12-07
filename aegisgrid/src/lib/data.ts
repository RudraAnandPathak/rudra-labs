import { useEffect, useState } from "react";
import type { CablesFile, Catalog, CountryIndex, EnergyMix, Fact, Indicator, IndicatorMeta, ProjectsFile } from "./shared/types";

const cache = new Map<string, Promise<unknown>>();

export class DataError extends Error {
  constructor(message: string, public status?: number) { super(message); this.name = "DataError"; }
}

export async function getJson<T>(path: string, { live = false, timeoutMs = 25000, init }: { live?: boolean; timeoutMs?: number; init?: RequestInit } = {}): Promise<T> {
  const key = init?.body ? `${path}::${String(init.body)}` : path;
  if (!live && cache.has(key)) return cache.get(key) as Promise<T>;
  const p = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(path, { ...init, signal: ctrl.signal, headers: { Accept: "application/json", ...(init?.headers ?? {}) } });
      const type = r.headers.get("content-type") ?? "";
      if (!type.includes("json")) throw new DataError(r.ok ? "This endpoint is not available in the current deployment." : `Request failed (HTTP ${r.status}).`, r.status);
      const body = await r.json();
      if (!r.ok) throw new DataError(body?.error ?? `Request failed (HTTP ${r.status}).`, r.status);
      return body as T;
    } catch (e) {
      if ((e as Error).name === "AbortError") throw new DataError("The request timed out.");
      if (e instanceof DataError) throw e;
      throw new DataError("Network error – the data could not be loaded.");
    } finally { clearTimeout(timer); }
  })();
  if (!live) { cache.set(key, p); p.catch(() => cache.delete(key)); }
  return p;
}

export const api = {
  catalog: () => getJson<Catalog>("/data/catalog.json"),
  countries: () => getJson<CountryIndex>("/data/countries.json"),
  indicatorIndex: () => getJson<IndicatorMeta[]>("/data/indicators/index.json"),
  indicator: (id: string) => getJson<Indicator>(`/data/indicators/${id}.json`),
  indicators: (ids: string[]) => Promise.all(ids.map(id => getJson<Indicator>(`/data/indicators/${id}.json`))),
  energyMix: () => getJson<EnergyMix>("/data/energy/mix.json"),
  projects: () => getJson<ProjectsFile>("/data/projects.json"),
  cables: () => getJson<CablesFile>("/data/digital/cables.json"),
  facts: () => getJson<Fact[]>("/data/facts.json"),
  validation: () => getJson<{ generated_at: string; summary: Record<string, number>; sources: Record<string, { status: string; checks: { check: string; passed: boolean; detail: string; severity: string }[] }> }>("/data/validation-report.json"),
};

export type AsyncState<T> = { status: "loading" } | { status: "error"; error: string } | { status: "ready"; data: T };

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []): AsyncState<T> & { reload: () => void } {
  const [state, setState] = useState<AsyncState<T>>({ status: "loading" });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    setState({ status: "loading" });
    fn().then(d => alive && setState({ status: "ready", data: d })).catch(e => alive && setState({ status: "error", error: e instanceof Error ? e.message : String(e) }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { ...state, reload: () => setN(x => x + 1) };
}

export function useCatalogMap() { return useAsync(() => api.catalog().then(c => new Map(c.sources.map(s => [s.id, s])))); }

/** Trigger a client-side file download. */
export function download(filename: string, content: string | Blob, type = "text/csv;charset=utf-8") {
  const blob = typeof content === "string" ? new Blob([content], { type }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
