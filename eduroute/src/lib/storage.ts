import { useCallback, useEffect, useRef, useState } from "react";
import type { ZodType } from "zod";

const PREFIX = "eduroute:v1:";
export function readStore<T>(key: string, fallback: T, schema?: ZodType<T>): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    if (schema) { const r = schema.safeParse(parsed); return r.success ? r.data : fallback; }
    return parsed as T;
  } catch { return fallback; }
}
export function writeStore<T>(key: string, value: T): boolean {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; } catch { return false; }
}
export function clearAllStores() { try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch { /* storage unavailable */ } }
/** Local state mirrored to localStorage (no accounts). Falls back to memory if storage is blocked. */
export function useStored<T>(key: string, initial: T, schema?: ZodType<T>): [T, (v: T | ((p: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(() => readStore(key, initial, schema));
  const [ok, setOk] = useState(true);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } setOk(writeStore(key, value)); }, [key, value]);
  useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === PREFIX + key) setValue(readStore(key, initial, schema)); };
    window.addEventListener("storage", on); return () => window.removeEventListener("storage", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback((v: T | ((p: T) => T)) => setValue(v), []);
  return [value, set, ok];
}
/** What this app keeps in the browser, for the privacy page. Values are never read out, only their sizes. */
export function listStores(): { key: string; bytes: number }[] {
  try { return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).map((k) => ({ key: k.slice(PREFIX.length), bytes: (localStorage.getItem(k) ?? "").length })).sort((a, b) => a.key.localeCompare(b.key)); } catch { return []; }
}
/** Deletes everything EduRoute stored in this browser (local and session storage). Returns how many entries were removed. */
export function deleteAllLocalData(): number {
  let n = 0;
  try { for (const store of [localStorage, sessionStorage]) for (const k of Object.keys(store).filter((x) => x.startsWith(PREFIX))) { store.removeItem(k); n++; } } catch { /* storage unavailable */ }
  return n;
}
