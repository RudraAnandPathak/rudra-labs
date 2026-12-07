import { useSyncExternalStore } from "react";
/** Papers the user has collected for comparison and reports. Stored only in this browser (localStorage, best effort); no accounts, nothing is sent anywhere. */
const KEY = "neuroscope.basket.v1"; const MAX = 40;
let ids: number[] = [];
try { const raw = localStorage.getItem(KEY); if (raw) { const a = JSON.parse(raw); if (Array.isArray(a)) ids = a.filter(n => Number.isInteger(n)).slice(0, MAX); } } catch { /* storage unavailable */ }
const subs = new Set<() => void>();
const emit = () => { try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* ignore */ } subs.forEach(f => f()); };
export const basket = {
  get: () => ids,
  has: (i: number) => ids.includes(i),
  add(i: number) { if (!ids.includes(i) && ids.length < MAX) { ids = [...ids, i]; emit(); } },
  remove(i: number) { ids = ids.filter(x => x !== i); emit(); },
  clear() { ids = []; emit(); },
  max: MAX,
};
export function useBasket(): number[] { return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => ids); }
