import { useEffect, useState } from "react";
import type { DataSource } from "./shared/types";

const cache = new Map<string, Promise<unknown>>();
export class DataError extends Error { constructor(message: string, public status?: number) { super(message); this.name = "DataError"; } }

/** Fetch JSON. A missing static file is answered by Cloudflare Pages with index.html (HTTP 200), so the content type is checked. */
export async function getJson<T>(path: string, { live = false, timeoutMs = 30000, init }: { live?: boolean; timeoutMs?: number; init?: RequestInit } = {}): Promise<T> {
  const key = init?.body ? `${path}::${String(init.body)}` : path;
  if (!live && cache.has(key)) return cache.get(key) as Promise<T>;
  const p = (async () => {
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(path, { ...init, signal: ctrl.signal, headers: { Accept: "application/json", ...(init?.headers ?? {}) } });
      const type = r.headers.get("content-type") ?? "";
      if (!type.includes("json")) throw new DataError(r.ok ? "This endpoint is not available in the current deployment." : `Request failed (HTTP ${r.status}).`, r.status);
      const body = await r.json();
      if (!r.ok) throw new DataError((body as { error?: string })?.error ?? `Request failed (HTTP ${r.status}).`, r.status);
      return body as T;
    } catch (e) {
      if ((e as Error).name === "AbortError") throw new DataError("The request timed out.");
      if (e instanceof DataError) throw e;
      throw new DataError("Network error: the data could not be loaded.");
    } finally { clearTimeout(timer); }
  })();
  if (!live) { cache.set(key, p); p.catch(() => cache.delete(key)); }
  return p;
}

export const browserSource: DataSource = {
  json: <T,>(path: string) => getJson<T>(path),
  bin: async (path: string) => {
    const r = await fetch(path);
    if (!r.ok || (r.headers.get("content-type") ?? "").includes("html")) throw new DataError(`Could not load ${path}.`, r.status);
    return r.arrayBuffer();
  },
};

export type AsyncState<T> = { status: "loading" } | { status: "error"; error: string } | { status: "ready"; data: T };
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []): AsyncState<T> & { reload: () => void } {
  const [state, setState] = useState<AsyncState<T>>({ status: "loading" });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true; setState({ status: "loading" });
    fn().then(d => alive && setState({ status: "ready", data: d })).catch(e => alive && setState({ status: "error", error: e instanceof Error ? e.message : String(e) }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { ...state, reload: () => setN(x => x + 1) };
}
