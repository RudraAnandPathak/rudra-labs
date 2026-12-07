import { useCallback } from "react";
import { z } from "zod";
import { EMPTY_PROFILE, type Profile } from "../lib/analyzer";
import { applicationSchema, type Application } from "../lib/planner";
import { useStored } from "../lib/storage";
import { MAX_COMPARE } from "../lib/compare";

const ids = z.array(z.string().max(60)).max(200);
export function useSaved() {
  const [saved, setSaved] = useStored<string[]>("saved", [], ids);
  const toggle = useCallback((id: string) => setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])), [setSaved]);
  return { saved, toggle, isSaved: (id: string) => saved.includes(id) };
}
export function useRecent() {
  const [recent, setRecent] = useStored<string[]>("recent", [], ids);
  const add = useCallback((id: string) => setRecent((r) => [id, ...r.filter((x) => x !== id)].slice(0, 8)), [setRecent]);
  return { recent, add };
}
export function useCompare() {
  const [selected, setSelected] = useStored<string[]>("compare", [], ids);
  const toggle = useCallback((id: string): boolean => {
    let ok = true;
    setSelected((s) => { if (s.includes(id)) return s.filter((x) => x !== id); if (s.length >= MAX_COMPARE) { ok = false; return s; } return [...s, id]; });
    return ok;
  }, [setSelected]);
  return { selected, toggle, remove: (id: string) => setSelected((s) => s.filter((x) => x !== id)), clear: () => setSelected([]), has: (id: string) => selected.includes(id), full: selected.length >= MAX_COMPARE };
}
const profileSchema = z.object({}).passthrough() as unknown as z.ZodType<Profile>;
export function useProfile() {
  const [profile, setProfile] = useStored<Profile>("profile", EMPTY_PROFILE, profileSchema);
  const merged: Profile = { ...EMPTY_PROFILE, ...profile };
  return { profile: merged, setProfile: (p: Profile) => setProfile(p), reset: () => setProfile(EMPTY_PROFILE) };
}
export function useApplications() {
  const [apps, setApps, ok] = useStored<Application[]>("applications", [], z.array(applicationSchema));
  const upsert = useCallback((a: Application) => setApps((all) => (all.some((x) => x.id === a.id) ? all.map((x) => (x.id === a.id ? { ...a, updatedAt: new Date().toISOString() } : x)) : [...all, a])), [setApps]);
  const remove = useCallback((id: string) => setApps((all) => all.filter((x) => x.id !== id)), [setApps]);
  return { apps, upsert, remove, storageOk: ok };
}
export function useTrackedScholarships() {
  const [ids, setIds] = useStored<string[]>("tracked-scholarships", [], z.array(z.string().max(80)).max(100));
  const toggle = useCallback((id: string) => setIds((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])), [setIds]);
  return { ids, toggle, isTracked: (id: string) => ids.includes(id) };
}
export function useSearchHistory() {
  const [history, setHistory] = useStored<string[]>("search-history", [], z.array(z.string().max(120)).max(20));
  const add = useCallback((q: string) => { const t = q.trim(); if (t.length < 2) return; setHistory((h) => [t, ...h.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 8)); }, [setHistory]);
  return { history, add, clear: () => setHistory([]) };
}
