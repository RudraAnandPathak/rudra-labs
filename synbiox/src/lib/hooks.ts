"use client";
import { useCallback, useEffect, useState } from "react";
import { ApiClientError, apiGet } from "./api";

export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export interface AsyncState<T> {
  data: T | null;
  error: ApiClientError | null;
  loading: boolean;
  reload: () => void;
}

/** GET an API path whenever `key` changes (null key = idle). Aborts stale requests. */
export function useApi<T>(path: string | null, params: Record<string, string | number | boolean | undefined | null> = {}): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [loading, setLoading] = useState(false);
  const [nonce, setNonce] = useState(0);
  const paramsJson = JSON.stringify(params);
  const key = path ? `${path}?${paramsJson}` : null;
  useEffect(() => {
    if (!key || !path) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    apiGet<T>(path, JSON.parse(paramsJson) as Record<string, string>, ctrl.signal)
      .then((d) => setData(d))
      .catch((e) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setData(null);
        setError(e instanceof ApiClientError ? e : new ApiClientError(0, "error", String(e)));
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [key, path, paramsJson, nonce]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, loading, reload };
}

export function useReducedMotion(): boolean {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return r;
}
