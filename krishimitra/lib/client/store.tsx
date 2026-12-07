"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import type { Area } from "../units";
import type { SoilInput } from "../soil";
import type { MandiPrice } from "../market";

export interface Plot { id: string; name: string; area: Area; cropId: string | null }
export interface FarmProfile {
  name: string; state: string; district: string; lat: number | null; lon: number | null;
  area: Area; soilType: string; water: "rainfed" | "limited" | "assured"; crops: string[]; plots: Plot[];
}
export interface CalendarEntry { id: string; cropId: string; sowingDate: string; durationDays: number | null; done: string[] }
export interface Scenario { id: string; name: string; area: Area; costs: Record<string, number>; expectedYieldQuintal: number; pricePerQuintal: number }
export interface WeatherSnapshot { place?: string; fetchedAt: string; source: string; summary: string; meanEt0: number | null; rainMm: number; days: number }
export interface MarketSnapshot { fetchedAt: string; source: string; summary: string }
export interface ChatMessage { role: "user" | "assistant"; content: string; meta?: { confidence?: string; basis?: string[]; needsOfficialCheck?: boolean } }
export interface Settings { consentAi: boolean }

export interface State {
  hydrated: boolean; lang: Lang; farm: FarmProfile | null; soil: { values: SoilInput; savedAt: string } | null;
  calendars: CalendarEntry[]; scenarios: Scenario[]; weather: WeatherSnapshot | null; market: MarketSnapshot | null;
  imported: { prices: MandiPrice[]; fileName: string; importedAt: string } | null; chat: ChatMessage[]; settings: Settings;
}
export const KEY = "krishimitra:v1";
export const initialState: State = { hydrated: false, lang: "en", farm: null, soil: null, calendars: [], scenarios: [], weather: null, market: null, imported: null, chat: [], settings: { consentAi: false } };

export type Action =
  | { type: "hydrate"; state: Partial<State> } | { type: "lang"; lang: Lang } | { type: "farm"; farm: FarmProfile | null }
  | { type: "soil"; soil: State["soil"] } | { type: "saveCalendar"; entry: CalendarEntry } | { type: "removeCalendar"; id: string }
  | { type: "toggleTask"; id: string; task: string } | { type: "saveScenario"; scenario: Scenario } | { type: "removeScenario"; id: string }
  | { type: "weather"; weather: WeatherSnapshot | null } | { type: "market"; market: MarketSnapshot | null }
  | { type: "imported"; imported: State["imported"] } | { type: "chat"; messages: ChatMessage[] } | { type: "settings"; patch: Partial<Settings> } | { type: "reset" };

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "hydrate": return { ...s, ...a.state, settings: { ...s.settings, ...(a.state.settings ?? {}) }, hydrated: true };
    case "lang": return { ...s, lang: a.lang };
    case "farm": return { ...s, farm: a.farm };
    case "soil": return { ...s, soil: a.soil };
    case "saveCalendar": return { ...s, calendars: s.calendars.some((c) => c.id === a.entry.id) ? s.calendars.map((c) => (c.id === a.entry.id ? a.entry : c)) : [...s.calendars, a.entry] };
    case "removeCalendar": return { ...s, calendars: s.calendars.filter((c) => c.id !== a.id) };
    case "toggleTask": return { ...s, calendars: s.calendars.map((c) => (c.id === a.id ? { ...c, done: c.done.includes(a.task) ? c.done.filter((x) => x !== a.task) : [...c.done, a.task] } : c)) };
    case "saveScenario": return { ...s, scenarios: s.scenarios.some((c) => c.id === a.scenario.id) ? s.scenarios.map((c) => (c.id === a.scenario.id ? a.scenario : c)) : [...s.scenarios, a.scenario].slice(-8) };
    case "removeScenario": return { ...s, scenarios: s.scenarios.filter((c) => c.id !== a.id) };
    case "weather": return { ...s, weather: a.weather };
    case "market": return { ...s, market: a.market };
    case "imported": return { ...s, imported: a.imported };
    case "chat": return { ...s, chat: a.messages.slice(-30) };
    case "settings": return { ...s, settings: { ...s.settings, ...a.patch } };
    case "reset": return { ...initialState, lang: s.lang, hydrated: true };
  }
}

interface Ctx { state: State; dispatch: (a: Action) => void; clearAll: () => void; storageOk: boolean; exportProfile: () => string; importProfile: (json: string) => string | null }
const C = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [storageOk, setStorageOk] = useState(true);
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); dispatch({ type: "hydrate", state: raw ? JSON.parse(raw) : {} }); } catch { setStorageOk(false); dispatch({ type: "hydrate", state: {} }); }
  }, []);
  useEffect(() => { if (state.hydrated) document.documentElement.lang = state.lang; }, [state.hydrated, state.lang]);
  useEffect(() => {
    if (!state.hydrated) return;
    try { const { hydrated: _h, ...rest } = state; void _h; localStorage.setItem(KEY, JSON.stringify(rest)); } catch { setStorageOk(false); }
  }, [state]);
  const clearAll = useCallback(() => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } dispatch({ type: "reset" }); }, []);
  const exportProfile = useCallback(() => JSON.stringify({ app: "krishimitra", version: 1, exportedAt: new Date().toISOString(), farm: state.farm, soil: state.soil, calendars: state.calendars, scenarios: state.scenarios }, null, 2), [state]);
  const importProfile = useCallback((text: string): string | null => {
    try {
      const d = JSON.parse(text);
      if (d?.app !== "krishimitra" || typeof d.version !== "number") return "This is not a KrishiMitra profile file.";
      dispatch({ type: "hydrate", state: { farm: d.farm ?? null, soil: d.soil ?? null, calendars: Array.isArray(d.calendars) ? d.calendars : [], scenarios: Array.isArray(d.scenarios) ? d.scenarios : [] } });
      return null;
    } catch { return "The file could not be read."; }
  }, []);
  const value = useMemo<Ctx>(() => ({ state, dispatch, clearAll, storageOk, exportProfile, importProfile }), [state, clearAll, storageOk, exportProfile, importProfile]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function useStore(): Ctx { const v = useContext(C); if (!v) throw new Error("useStore must be used inside StoreProvider"); return v; }
/** Text in the chosen language. Use `tr("English", "हिन्दी")` for interface text and `t(bi)` for data text. */
export function useI18n() {
  const { state } = useStore();
  const lang = state.lang;
  return { lang, tr: (en: string, hi: string) => (lang === "hi" ? hi || en : en), t: (v: { en: string; hi: string }) => (lang === "hi" ? v.hi || v.en : v.en) };
}
