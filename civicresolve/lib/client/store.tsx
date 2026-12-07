"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import type { ApplicationRecord } from "../engine/types";
import type { EligibilityProfile } from "../engine/eligibility";

export interface ChatMessage { role: "user" | "assistant"; content: string; meta?: { confidence?: string; sources?: { id: string; title: string; url: string }[]; needsOfficialCheck?: boolean; unavailable?: boolean } }
export interface Settings { consentAi: boolean; highContrast: boolean; largeText: boolean }
export interface State {
  hydrated: boolean; lang: Lang;
  saved: string[]; recent: string[]; compare: string[];
  docsHave: Record<string, string[]>; stepsDone: Record<string, string[]>;
  profile: EligibilityProfile; applications: ApplicationRecord[];
  chat: ChatMessage[]; settings: Settings;
}
export const KEY = "civicresolve:v1";
export const initialState: State = { hydrated: false, lang: "en", saved: [], recent: [], compare: [], docsHave: {}, stepsDone: {}, profile: {}, applications: [], chat: [], settings: { consentAi: false, highContrast: false, largeText: false } };

export type Action =
  | { type: "hydrate"; state: Partial<State> } | { type: "lang"; lang: Lang }
  | { type: "toggleSaved"; id: string } | { type: "viewed"; id: string } | { type: "toggleCompare"; id: string } | { type: "clearCompare" }
  | { type: "toggleDoc"; serviceId: string; docId: string } | { type: "toggleStep"; serviceId: string; stepId: string } | { type: "resetGuide"; serviceId: string }
  | { type: "profile"; profile: EligibilityProfile } | { type: "saveApp"; record: ApplicationRecord } | { type: "removeApp"; id: string }
  | { type: "chat"; messages: ChatMessage[] } | { type: "settings"; patch: Partial<Settings> } | { type: "reset" };

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "hydrate": return { ...s, ...a.state, settings: { ...s.settings, ...(a.state.settings ?? {}) }, hydrated: true };
    case "lang": return { ...s, lang: a.lang };
    case "toggleSaved": return { ...s, saved: toggle(s.saved, a.id) };
    case "viewed": return { ...s, recent: [a.id, ...s.recent.filter((x) => x !== a.id)].slice(0, 8) };
    case "toggleCompare": return { ...s, compare: s.compare.includes(a.id) ? s.compare.filter((x) => x !== a.id) : [...s.compare, a.id].slice(-3) };
    case "clearCompare": return { ...s, compare: [] };
    case "toggleDoc": return { ...s, docsHave: { ...s.docsHave, [a.serviceId]: toggle(s.docsHave[a.serviceId] ?? [], a.docId) } };
    case "toggleStep": return { ...s, stepsDone: { ...s.stepsDone, [a.serviceId]: toggle(s.stepsDone[a.serviceId] ?? [], a.stepId) } };
    case "resetGuide": return { ...s, stepsDone: { ...s.stepsDone, [a.serviceId]: [] } };
    case "profile": return { ...s, profile: a.profile };
    case "saveApp": return { ...s, applications: s.applications.some((r) => r.id === a.record.id) ? s.applications.map((r) => (r.id === a.record.id ? a.record : r)) : [a.record, ...s.applications] };
    case "removeApp": return { ...s, applications: s.applications.filter((r) => r.id !== a.id) };
    case "chat": return { ...s, chat: a.messages.slice(-30) };
    case "settings": return { ...s, settings: { ...s.settings, ...a.patch } };
    case "reset": return { ...initialState, lang: s.lang, settings: { ...initialState.settings, highContrast: s.settings.highContrast, largeText: s.settings.largeText }, hydrated: true };
  }
}

interface Ctx { state: State; dispatch: (a: Action) => void; clearAll: () => void; storageOk: boolean; exportData: () => string; importData: (json: string) => string | null }
const C = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [storageOk, setStorageOk] = useState(true);
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); dispatch({ type: "hydrate", state: raw ? JSON.parse(raw) : {} }); } catch { setStorageOk(false); dispatch({ type: "hydrate", state: {} }); }
  }, []);
  useEffect(() => {
    if (!state.hydrated) return;
    document.documentElement.lang = state.lang;
    document.documentElement.dataset.contrast = state.settings.highContrast ? "high" : "normal";
    document.documentElement.dataset.text = state.settings.largeText ? "large" : "normal";
  }, [state.hydrated, state.lang, state.settings.highContrast, state.settings.largeText]);
  useEffect(() => {
    if (!state.hydrated) return;
    try { const { hydrated: _h, ...rest } = state; void _h; localStorage.setItem(KEY, JSON.stringify(rest)); } catch { setStorageOk(false); }
  }, [state]);
  const clearAll = useCallback(() => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } dispatch({ type: "reset" }); }, []);
  const exportData = useCallback(() => JSON.stringify({ app: "civicresolve", version: 1, exportedAt: new Date().toISOString(), saved: state.saved, applications: state.applications, docsHave: state.docsHave, stepsDone: state.stepsDone, profile: state.profile }, null, 2), [state]);
  const importData = useCallback((text: string): string | null => {
    try {
      const d = JSON.parse(text);
      if (d?.app !== "civicresolve" || typeof d.version !== "number") return "This is not a CivicResolve backup file.";
      dispatch({ type: "hydrate", state: { saved: Array.isArray(d.saved) ? d.saved : [], applications: Array.isArray(d.applications) ? d.applications : [], docsHave: d.docsHave ?? {}, stepsDone: d.stepsDone ?? {}, profile: d.profile ?? {} } });
      return null;
    } catch { return "The file could not be read."; }
  }, []);
  const value = useMemo<Ctx>(() => ({ state, dispatch, clearAll, storageOk, exportData, importData }), [state, clearAll, storageOk, exportData, importData]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function useStore(): Ctx { const v = useContext(C); if (!v) throw new Error("useStore must be used inside StoreProvider"); return v; }
/** Text in the chosen language. Use `tr("English", "हिन्दी")` for interface text and `t(bi)` for data text. */
export function useI18n() {
  const { state } = useStore();
  const lang = state.lang;
  return { lang, tr: (en: string, hi: string) => (lang === "hi" ? hi || en : en), t: (v: { en: string; hi: string }) => (lang === "hi" ? v.hi || v.en : v.en) };
}
