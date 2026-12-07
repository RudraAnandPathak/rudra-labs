import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { PROJECT_SCHEMA_VERSION, type Circuit, type ComponentInstance, type Project, type ProjectCategory, type SimulationSession } from '../types/project';
import { getDef } from '../registry';
import { uid } from '../lib/id';

/** localStorage that never throws (private mode, sandboxed frames, quota). */
let storageOk = true;
const safeStorage: StateStorage = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { storageOk = false; return null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); storageOk = true; } catch { storageOk = false; } },
  removeItem: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
export const isStorageAvailable = () => storageOk;

export function newProject(name: string, category: ProjectCategory, description = '', circuit?: Circuit, templateId?: string): Project {
  const now = Date.now();
  return {
    schemaVersion: PROJECT_SCHEMA_VERSION, id: uid(), name: name.trim() || 'Untitled project', description, category,
    createdAt: now, updatedAt: now,
    circuit: circuit ? structuredClone(circuit) : { components: [], wires: [] },
    board: { pinModes: {}, serialBaud: 115200, primaryBoard: circuit ? derivePrimaryBoard(circuit) : undefined },
    code: [{ id: uid(), name: 'main.ino', language: 'arduino-cpp', content: '// Code Studio arrives in Phase 3.\nvoid setup() {}\nvoid loop() {}\n', updatedAt: now }],
    simulations: [], sensorReadings: [], iot: [],
    pcb: { widthMm: 100, heightMm: 80, layers: 2, status: 'not-started' },
    docs: { overview: description, notes: '' },
    templateId,
  };
}

/** Next free reference designator for a prefix, e.g. R3. */
export function nextRef(c: Circuit, prefix: string): string {
  const used = new Set(c.components.map((x) => x.ref));
  let n = 1;
  while (used.has(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}

/** Board instance the rest of the platform treats as "the" microcontroller. */
export function derivePrimaryBoard(c: Circuit): string | undefined {
  return c.components.find((x) => getDef(x.type)?.category === 'Development Boards')?.id;
}

interface History { past: Circuit[]; future: Circuit[] }

interface ProjectState {
  projects: Record<string, Project>;
  activeId: string | null;
  recentComponents: string[];
  history: History;
  /** Snapshot taken at the start of a drag so the whole gesture is one undo step. */
  pending: Circuit | null;
  lastSavedAt: number | null;

  create: (p: Project) => string;
  open: (id: string | null) => void;
  remove: (id: string) => void;
  duplicate: (id: string) => string | null;
  updateMeta: (id: string, patch: Partial<Pick<Project, 'name' | 'description' | 'category' | 'docs'>>) => void;
  /** Apply a circuit change. record=false is for in-progress drags (call beginGesture first). */
  editCircuit: (fn: (c: Circuit) => Circuit, record?: boolean) => void;
  beginGesture: () => void;
  endGesture: () => void;
  undo: () => void;
  redo: () => void;
  addComponent: (type: string, x: number, y: number) => ComponentInstance | null;
  logSimulation: (s: Omit<SimulationSession, 'id' | 'at'>) => void;
  markSaved: () => void;
  setPinMode: (pin: string, mode: Project['board']['pinModes'][string] | null) => void;
}

const MAX_HISTORY = 100;

export const useProjects = create<ProjectState>()(
  persist(
    (set, get) => {
      const active = () => { const { activeId, projects } = get(); return activeId ? projects[activeId] : undefined; };
      const writeCircuit = (circuit: Circuit) => {
        const p = active();
        if (!p) return;
        const board = { ...p.board, primaryBoard: derivePrimaryBoard(circuit) };
        set((s) => ({ projects: { ...s.projects, [p.id]: { ...p, circuit, board, updatedAt: Date.now() } }, lastSavedAt: Date.now() }));
      };
      return {
        projects: {}, activeId: null, recentComponents: [], history: { past: [], future: [] }, pending: null, lastSavedAt: null,

        create: (p) => { set((s) => ({ projects: { ...s.projects, [p.id]: p }, activeId: p.id, history: { past: [], future: [] } })); return p.id; },
        open: (id) => set({ activeId: id, history: { past: [], future: [] }, pending: null }),
        remove: (id) => set((s) => {
          const projects = { ...s.projects }; delete projects[id];
          return { projects, activeId: s.activeId === id ? null : s.activeId };
        }),
        duplicate: (id) => {
          const src = get().projects[id];
          if (!src) return null;
          const copy: Project = { ...structuredClone(src), id: uid(), name: `${src.name} (copy)`, createdAt: Date.now(), updatedAt: Date.now() };
          set((s) => ({ projects: { ...s.projects, [copy.id]: copy } }));
          return copy.id;
        },
        updateMeta: (id, patch) => set((s) => s.projects[id] ? { projects: { ...s.projects, [id]: { ...s.projects[id], ...patch, updatedAt: Date.now() } } } : s),

        editCircuit: (fn, record = true) => {
          const p = active();
          if (!p) return;
          const before = p.circuit;
          const after = fn(structuredClone(before));
          if (record) set((s) => ({ history: { past: [...s.history.past, before].slice(-MAX_HISTORY), future: [] } }));
          writeCircuit(after);
        },
        beginGesture: () => { const p = active(); if (p) set({ pending: p.circuit }); },
        endGesture: () => {
          const { pending } = get();
          const p = active();
          if (!pending || !p) return set({ pending: null });
          if (JSON.stringify(pending) !== JSON.stringify(p.circuit)) {
            set((s) => ({ history: { past: [...s.history.past, pending].slice(-MAX_HISTORY), future: [] } }));
          }
          set({ pending: null });
        },
        undo: () => {
          const p = active(); const { past, future } = get().history;
          if (!p || !past.length) return;
          const prev = past[past.length - 1];
          set({ history: { past: past.slice(0, -1), future: [p.circuit, ...future] } });
          writeCircuit(prev);
        },
        redo: () => {
          const p = active(); const { past, future } = get().history;
          if (!p || !future.length) return;
          set({ history: { past: [...past, p.circuit], future: future.slice(1) } });
          writeCircuit(future[0]);
        },
        addComponent: (type, x, y) => {
          const def = getDef(type);
          const p = active();
          if (!def || !p) return null;
          const inst: ComponentInstance = { id: uid(), type, ref: nextRef(p.circuit, def.refPrefix), x, y, rotation: 0, props: { ...def.defaults } };
          get().editCircuit((c) => ({ ...c, components: [...c.components, inst] }));
          set((s) => ({ recentComponents: [type, ...s.recentComponents.filter((t) => t !== type)].slice(0, 12) }));
          return inst;
        },
        logSimulation: (sim) => {
          const p = active();
          if (!p) return;
          const entry: SimulationSession = { ...sim, id: uid(), at: Date.now() };
          set((s) => ({ projects: { ...s.projects, [p.id]: { ...p, simulations: [entry, ...p.simulations].slice(0, 100) } } }));
        },
        markSaved: () => set({ lastSavedAt: Date.now() }),
        setPinMode: (pin, mode) => {
          const p = active();
          if (!p) return;
          const pinModes = { ...p.board.pinModes };
          if (mode) pinModes[pin] = mode; else delete pinModes[pin];
          set((s) => ({ projects: { ...s.projects, [p.id]: { ...p, board: { ...p.board, pinModes }, updatedAt: Date.now() } }, lastSavedAt: Date.now() }));
        },
      };
    },
    {
      name: 'circuitforge.v1',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ projects: s.projects, activeId: s.activeId, recentComponents: s.recentComponents }),
    },
  ),
);

export const useActiveProject = () => useProjects((s) => (s.activeId ? s.projects[s.activeId] : undefined));
