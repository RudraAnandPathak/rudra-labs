"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from "react";
import type { Bill, HistoryPoint, Tariff } from "../schema";
import { billToPoint, toPoints, type Point } from "../analytics";

export interface Settings {
  tolerance: number;
  consentAi: boolean;
  sanctionedLoadKw: number | null;
}
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}
export interface State {
  hydrated: boolean;
  bills: Bill[];
  activeBillId: string | null;
  history: HistoryPoint[]; // from CSV or manual entry; bills contribute their own point
  tariffs: Tariff[];
  activeTariffId: string | null;
  settings: Settings;
  chat: ChatMessage[];
}

const KEY = "billsage:v1";
export const initialState: State = { hydrated: false, bills: [], activeBillId: null, history: [], tariffs: [], activeTariffId: null, settings: { tolerance: 1, consentAi: false, sanctionedLoadKw: null }, chat: [] };

type Action =
  | { type: "hydrate"; state: Partial<State> }
  | { type: "saveBill"; bill: Bill }
  | { type: "removeBill"; id: string }
  | { type: "setActive"; id: string | null }
  | { type: "addHistory"; points: HistoryPoint[] }
  | { type: "removeHistory"; id: string }
  | { type: "clearHistory" }
  | { type: "saveTariff"; tariff: Tariff }
  | { type: "removeTariff"; id: string }
  | { type: "setActiveTariff"; id: string | null }
  | { type: "settings"; patch: Partial<Settings> }
  | { type: "chat"; messages: ChatMessage[] }
  | { type: "reset" };

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "hydrate":
      return { ...s, ...a.state, settings: { ...s.settings, ...(a.state.settings ?? {}) }, hydrated: true };
    case "saveBill": {
      const exists = s.bills.some((b) => b.id === a.bill.id);
      const bills = exists ? s.bills.map((b) => (b.id === a.bill.id ? a.bill : b)) : [...s.bills, a.bill];
      return { ...s, bills, activeBillId: a.bill.id };
    }
    case "removeBill": {
      const bills = s.bills.filter((b) => b.id !== a.id);
      return { ...s, bills, activeBillId: s.activeBillId === a.id ? (bills.at(-1)?.id ?? null) : s.activeBillId };
    }
    case "setActive":
      return { ...s, activeBillId: a.id };
    case "addHistory":
      return { ...s, history: [...s.history, ...a.points] };
    case "removeHistory":
      return { ...s, history: s.history.filter((p) => p.id !== a.id) };
    case "clearHistory":
      return { ...s, history: [] };
    case "saveTariff": {
      const exists = s.tariffs.some((t) => t.id === a.tariff.id);
      return { ...s, tariffs: exists ? s.tariffs.map((t) => (t.id === a.tariff.id ? a.tariff : t)) : [...s.tariffs, a.tariff], activeTariffId: s.activeTariffId ?? a.tariff.id };
    }
    case "removeTariff":
      return { ...s, tariffs: s.tariffs.filter((t) => t.id !== a.id), activeTariffId: s.activeTariffId === a.id ? null : s.activeTariffId };
    case "setActiveTariff":
      return { ...s, activeTariffId: a.id };
    case "settings":
      return { ...s, settings: { ...s.settings, ...a.patch } };
    case "chat":
      return { ...s, chat: a.messages.slice(-40) };
    case "reset":
      return { ...initialState, hydrated: true };
  }
}

interface Ctx {
  state: State;
  dispatch: (a: Action) => void;
  activeBill: Bill | null;
  activeTariff: Tariff | null;
  points: Point[];
  clearAll: () => void;
  storageOk: boolean;
}
const C = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [storageOk, setStorageOk] = useState(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      dispatch({ type: "hydrate", state: raw ? JSON.parse(raw) : {} });
    } catch {
      setStorageOk(false);
      dispatch({ type: "hydrate", state: {} });
    }
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    try {
      const { hydrated, ...rest } = state;
      localStorage.setItem(KEY, JSON.stringify(rest));
    } catch {
      setStorageOk(false);
    }
  }, [state]);

  const clearAll = useCallback(() => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    dispatch({ type: "reset" });
  }, []);

  const value = useMemo<Ctx>(() => {
    const activeBill = state.bills.find((b) => b.id === state.activeBillId) ?? null;
    const activeTariff = state.tariffs.find((t) => t.id === state.activeTariffId) ?? null;
    const billPoints = state.bills.map(billToPoint).filter((p): p is HistoryPoint => p !== null);
    const points = toPoints([...billPoints, ...state.history]);
    return { state, dispatch, activeBill, activeTariff, points, clearAll, storageOk };
  }, [state, clearAll, storageOk]);

  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useStore(): Ctx {
  const v = useContext(C);
  if (!v) throw new Error("useStore must be used inside StoreProvider");
  return v;
}
