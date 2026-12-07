import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import type { EntityRef } from '../content';

const safe: StateStorage = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
  removeItem: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

export interface ChallengeStat { played: number; total: number; best: number }

interface AppState {
  recent: (EntityRef & { at: number })[];
  stats: Record<string, ChallengeStat>;
  visit: (r: EntityRef) => void;
  clearRecent: () => void;
  record: (kind: string, score: number) => void;
  resetStats: () => void;
}

export const useApp = create<AppState>()(persist((set) => ({
  recent: [], stats: {},
  visit: (r) => set((s) => ({ recent: [{ ...r, at: Date.now() }, ...s.recent.filter((x) => !(x.type === r.type && x.id === r.id))].slice(0, 12) })),
  clearRecent: () => set({ recent: [] }),
  record: (kind, score) => set((s) => { const p = s.stats[kind] ?? { played: 0, total: 0, best: 0 }; return { stats: { ...s.stats, [kind]: { played: p.played + 1, total: p.total + score, best: Math.max(p.best, score) } } }; }),
  resetStats: () => set({ stats: {} }),
}), { name: 'chronoverse.v1', storage: createJSONStorage(() => safe) }));
