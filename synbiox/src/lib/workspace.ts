"use client";
// Personal research workspace persisted in this browser's localStorage (no accounts).
import { useSyncExternalStore } from "react";
import type { Publication } from "./types";

export interface SavedPub {
  pub: Publication;
  savedAt: string;
  collections: string[];
  note?: string;
}
export interface Collection { id: string; name: string; createdAt: string }
export interface RecentEntity { type: "disease" | "gene" | "protein" | "drug" | "trial" | "publication" | "graph"; id: string; label: string; href: string; at: string }
export interface RecentSearch { module: string; query: string; href: string; at: string }
export interface ComparisonRecord { id: string; at: string; papers: { id: string; title: string }[]; mode: string; result: unknown }
export interface WorkspaceDoc { id: string; name: string; kind: string; charCount: number; chunkCount: number; stored: boolean; uploadedAt: string; expiresAt: string; chunks?: string[]; preview?: string }
export interface AnalysisRecord { id: string; at: string; paperId: string; title: string; mode: string; result: unknown }

export interface WorkspaceState {
  version: 1;
  saved: SavedPub[];
  collections: Collection[];
  recentEntities: RecentEntity[];
  recentSearches: RecentSearch[];
  compare: Publication[];
  comparisons: ComparisonRecord[];
  analyses: AnalysisRecord[];
  documents: WorkspaceDoc[];
  mode: "beginner" | "research";
}

const KEY = "synbiox.workspace.v1";
const EMPTY: WorkspaceState = {
  version: 1,
  saved: [],
  collections: [],
  recentEntities: [],
  recentSearches: [],
  compare: [],
  comparisons: [],
  analyses: [],
  documents: [],
  mode: "beginner",
};

let state: WorkspaceState = EMPTY;
let loaded = false;
let storageOk = true;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) state = { ...EMPTY, ...(JSON.parse(raw) as Partial<WorkspaceState>) };
  } catch {
    storageOk = false;
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try {
      state = { ...EMPTY, ...(JSON.parse(e.newValue) as Partial<WorkspaceState>) };
      listeners.forEach((l) => l());
    } catch {
      /* ignore */
    }
  });
}

function persist() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
    storageOk = true;
  } catch {
    // Quota exceeded: drop the heaviest optional data and retry once.
    state = { ...state, comparisons: state.comparisons.slice(0, 3), analyses: state.analyses.slice(0, 5), documents: state.documents.map((d) => ({ ...d, chunks: d.stored ? undefined : d.chunks })) };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      storageOk = false;
    }
  }
}

export function update(fn: (s: WorkspaceState) => WorkspaceState) {
  load();
  state = fn(state);
  persist();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useWorkspace(): WorkspaceState {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => EMPTY,
  );
}

export function storageAvailable() {
  return storageOk;
}

const now = () => new Date().toISOString();
const slimPub = (p: Publication): Publication => ({ ...p, abstract: p.abstract?.slice(0, 6000), meshTerms: p.meshTerms.slice(0, 12), keywords: p.keywords.slice(0, 12) });

export const ws = {
  toggleSave(p: Publication) {
    update((s) =>
      s.saved.some((x) => x.pub.id === p.id)
        ? { ...s, saved: s.saved.filter((x) => x.pub.id !== p.id) }
        : { ...s, saved: [{ pub: slimPub(p), savedAt: now(), collections: [] }, ...s.saved].slice(0, 500) },
    );
  },
  isSaved: (s: WorkspaceState, id: string) => s.saved.some((x) => x.pub.id === id),
  setNote(id: string, note: string) {
    update((s) => ({ ...s, saved: s.saved.map((x) => (x.pub.id === id ? { ...x, note } : x)) }));
  },
  createCollection(name: string): string {
    const id = Math.random().toString(36).slice(2, 10);
    update((s) => ({ ...s, collections: [...s.collections, { id, name: name.slice(0, 80), createdAt: now() }] }));
    return id;
  },
  deleteCollection(id: string) {
    update((s) => ({ ...s, collections: s.collections.filter((c) => c.id !== id), saved: s.saved.map((x) => ({ ...x, collections: x.collections.filter((c) => c !== id) })) }));
  },
  toggleInCollection(pubId: string, colId: string) {
    update((s) => ({
      ...s,
      saved: s.saved.map((x) => (x.pub.id === pubId ? { ...x, collections: x.collections.includes(colId) ? x.collections.filter((c) => c !== colId) : [...x.collections, colId] } : x)),
    }));
  },
  visit(e: Omit<RecentEntity, "at">) {
    update((s) => ({ ...s, recentEntities: [{ ...e, at: now() }, ...s.recentEntities.filter((r) => !(r.type === e.type && r.id === e.id))].slice(0, 40) }));
  },
  search(module: string, query: string, href: string) {
    if (!query.trim()) return;
    update((s) => ({ ...s, recentSearches: [{ module, query, href, at: now() }, ...s.recentSearches.filter((r) => !(r.module === module && r.query === query))].slice(0, 40) }));
  },
  toggleCompare(p: Publication) {
    update((s) =>
      s.compare.some((x) => x.id === p.id)
        ? { ...s, compare: s.compare.filter((x) => x.id !== p.id) }
        : s.compare.length >= 5
          ? s
          : { ...s, compare: [...s.compare, slimPub(p)] },
    );
  },
  clearCompare() {
    update((s) => ({ ...s, compare: [] }));
  },
  addComparison(rec: Omit<ComparisonRecord, "id" | "at">) {
    update((s) => ({ ...s, comparisons: [{ ...rec, id: Math.random().toString(36).slice(2, 10), at: now() }, ...s.comparisons].slice(0, 10) }));
  },
  addAnalysis(rec: Omit<AnalysisRecord, "id" | "at">) {
    update((s) => ({ ...s, analyses: [{ ...rec, id: Math.random().toString(36).slice(2, 10), at: now() }, ...s.analyses.filter((a) => !(a.paperId === rec.paperId && a.mode === rec.mode))].slice(0, 20) }));
  },
  addDocument(d: WorkspaceDoc) {
    update((s) => ({ ...s, documents: [d, ...s.documents.filter((x) => x.id !== d.id)].slice(0, 10) }));
  },
  removeDocument(id: string) {
    update((s) => ({ ...s, documents: s.documents.filter((d) => d.id !== id) }));
  },
  setMode(mode: "beginner" | "research") {
    update((s) => ({ ...s, mode }));
  },
  clearHistory() {
    update((s) => ({ ...s, recentEntities: [], recentSearches: [] }));
  },
  clearAll() {
    update(() => EMPTY);
  },
  exportJson(): string {
    load();
    return JSON.stringify({ exportedAt: now(), app: "SynBioX", ...state }, null, 2);
  },
  importJson(text: string) {
    const parsed = JSON.parse(text) as Partial<WorkspaceState>;
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.saved)) throw new Error("This file is not a SynBioX workspace export.");
    update(() => ({ ...EMPTY, ...parsed, version: 1 }));
  },
};
