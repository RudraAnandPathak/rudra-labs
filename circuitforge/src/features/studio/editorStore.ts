import { create } from 'zustand';
import type { ComponentInstance, PinRef, Wire } from '../../types/project';
import type { SimResult } from '../../sim/solver';

export type ViewMode = 'schematic' | 'breadboard' | 'pcb';

interface EditorState {
  selected: string[];
  selectedWire: string | null;
  tool: 'select' | 'pan';
  view: ViewMode;
  zoom: number;
  pan: { x: number; y: number };
  wireStart: PinRef | null;
  /** Live mode re-solves the DC operating point on every edit and lets you click switches. */
  live: boolean;
  result: SimResult | null;
  transient: SimResult | null;
  clipboard: { components: ComponentInstance[]; wires: Wire[] } | null;
  paletteOpen: boolean;
  inspectorOpen: boolean;
  bottomOpen: boolean;
  bottomTab: 'messages' | 'results' | 'nodes' | 'transient' | 'history';
  inspectorWidth: number;
  set: (p: Partial<Omit<EditorState, 'set'>>) => void;
}

export const useEditor = create<EditorState>((set) => ({
  selected: [], selectedWire: null, tool: 'select', view: 'schematic', zoom: 1, pan: { x: 40, y: 40 },
  wireStart: null, live: false, result: null, transient: null, clipboard: null,
  paletteOpen: true, inspectorOpen: true, bottomOpen: true, bottomTab: 'messages', inspectorWidth: 320,
  set: (p) => set(p),
}));
