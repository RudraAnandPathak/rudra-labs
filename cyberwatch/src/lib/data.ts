import { useEffect, useState } from 'react';
import type {
  AdvisoryFile, CweFile, HistoryFile, IncidentsFile, KevFile, Manifest, NewsFile, NotableFile, TimelineFile, TrendsFile, VulnFile,
} from './types';

/** Every dataset the site ships. Loaded on demand, once, and kept for the session. */
export interface Files {
  manifest: Manifest; kev: KevFile; vulns: VulnFile; notable: NotableFile; cwe: CweFile; advisories: AdvisoryFile; news: NewsFile;
  incidents: IncidentsFile; timeline: TimelineFile; trends: TrendsFile; history: HistoryFile;
}
export type FileName = keyof Files;

const cache = new Map<string, Promise<unknown>>();

export function loadFile<K extends FileName>(name: K): Promise<Files[K]> {
  let p = cache.get(name);
  if (!p) {
    p = fetch(`./data/${name}.json`).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${name}.json (HTTP ${r.status}).`);
      return r.json();
    });
    p.catch(() => cache.delete(name)); // a failed load can be retried
    cache.set(name, p);
  }
  return p as Promise<Files[K]>;
}

export interface Async<T> { data: T | null; error: string | null; loading: boolean; reload: () => void }

export function useFile<K extends FileName>(name: K): Async<Files[K]> {
  const [state, setState] = useState<{ data: Files[K] | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    loadFile(name).then(
      (d) => alive && setState({ data: d, error: null, loading: false }),
      (e: Error) => alive && setState({ data: null, error: e.message, loading: false }),
    );
    return () => { alive = false; };
  }, [name, n]);
  return { ...state, reload: () => setN((x) => x + 1) };
}

/** Several files at once. */
export function useFiles<K extends FileName>(...names: K[]): { data: { [P in K]: Files[P] } | null; error: string | null; loading: boolean; reload: () => void } {
  const key = names.join('|');
  const [state, setState] = useState<{ data: { [P in K]: Files[P] } | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.all(names.map((nm) => loadFile(nm))).then(
      (arr) => {
        if (!alive) return;
        const out = {} as { [P in K]: Files[P] };
        names.forEach((nm, i) => { (out as Record<string, unknown>)[nm] = arr[i]; });
        setState({ data: out, error: null, loading: false });
      },
      (e: Error) => alive && setState({ data: null, error: e.message, loading: false }),
    );
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, n]);
  return { ...state, reload: () => setN((x) => x + 1) };
}
