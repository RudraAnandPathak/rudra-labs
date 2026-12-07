import type { ComponentDef, PinDef } from '../registry/types';
import type { ComponentInstance } from '../types/project';

export const GRID = 10;
export const snap = (v: number) => Math.round(v / GRID) * GRID;

export interface Size { w: number; h: number }
export interface Pt { x: number; y: number }

const TWO_TERMINAL = new Set(['resistor', 'capacitor', 'inductor', 'diode', 'led', 'zener', 'switch', 'button', 'lamp', 'motor', 'fuse', 'ldr', 'voltmeter', 'ammeter']);
const VERTICAL_SOURCE = new Set(['battery', 'dcsource', 'isource']);

/** All sizes are multiples of 20 so the centre stays on the 10-unit grid through rotation. */
export function bodySize(def: ComponentDef): Size {
  if (TWO_TERMINAL.has(def.symbol) && def.pins.length === 2) return { w: 80, h: 40 };
  if (def.symbol === 'pot') return { w: 80, h: 40 };
  if (VERTICAL_SOURCE.has(def.symbol)) return { w: 40, h: 80 };
  if (def.symbol === 'ground') return { w: 40, h: 40 };
  if (def.symbol === 'gate') return { w: 80, h: 60 };
  if (def.symbol === 'logic-input') return { w: 80, h: 40 };
  const side = (s: PinDef['side']) => def.pins.filter((p) => p.side === s).length;
  const rows = Math.max(side('left'), side('right'), 1);
  const cols = Math.max(side('top'), side('bottom'), 0);
  const isBoard = def.category === 'Development Boards';
  const w = Math.max(isBoard ? 180 : 140, cols * 20 + 40);
  return { w: Math.ceil(w / 20) * 20, h: Math.ceil((40 + rows * 20) / 20) * 20 };
}

/** Pin position in the component's unrotated local frame. */
export function localPin(def: ComponentDef, pinId: string): Pt {
  const s = bodySize(def);
  const p = def.pins.find((q) => q.id === pinId);
  if (!p) return { x: 0, y: 0 };
  if (TWO_TERMINAL.has(def.symbol) && def.pins.length === 2) return { x: def.pins[0].id === pinId ? 0 : s.w, y: 20 };
  if (def.symbol === 'pot') return pinId === 'W' ? { x: 40, y: 40 } : { x: pinId === 'A' ? 0 : 80, y: 20 };
  if (VERTICAL_SOURCE.has(def.symbol)) return { x: 20, y: p.side === 'top' ? 0 : 80 };
  if (def.symbol === 'ground') return { x: 20, y: 0 };
  if (def.symbol === 'gate') {
    if (p.side === 'right') return { x: 80, y: 30 };
    const ins = def.pins.filter((q) => q.side === 'left');
    return ins.length === 1 ? { x: 0, y: 30 } : { x: 0, y: ins[0].id === pinId ? 20 : 40 };
  }
  if (def.symbol === 'logic-input') return pinId === 'OUT' ? { x: 80, y: 20 } : { x: 40, y: 40 };
  const sameSide = def.pins.filter((q) => q.side === p.side);
  const i = sameSide.indexOf(p);
  switch (p.side) {
    case 'right': return { x: s.w, y: 40 + i * 20 };
    case 'top': return { x: 20 + i * 20, y: 0 };
    case 'bottom': return { x: 20 + i * 20, y: s.h };
    default: return { x: 0, y: 40 + i * 20 };
  }
}

export function rotatePt(p: Pt, s: Size, rot: number): Pt {
  const cx = s.w / 2, cy = s.h / 2;
  const dx = p.x - cx, dy = p.y - cy;
  switch (rot) {
    case 90: return { x: cx - dy, y: cy + dx };
    case 180: return { x: cx - dx, y: cy - dy };
    case 270: return { x: cx + dy, y: cy - dx };
    default: return p;
  }
}

export function pinWorld(inst: ComponentInstance, def: ComponentDef, pinId: string): Pt {
  const s = bodySize(def);
  const r = rotatePt(localPin(def, pinId), s, inst.rotation);
  return { x: inst.x + r.x, y: inst.y + r.y };
}

/** Axis-aligned bounds in world space (rotation keeps the centre fixed). */
export function instBounds(inst: ComponentInstance, def: ComponentDef) {
  const s = bodySize(def);
  const cx = inst.x + s.w / 2, cy = inst.y + s.h / 2;
  const sw = inst.rotation % 180 === 0 ? s.w : s.h;
  const sh = inst.rotation % 180 === 0 ? s.h : s.w;
  return { x: cx - sw / 2, y: cy - sh / 2, w: sw, h: sh };
}

/** Orthogonal wire route between two points (horizontal–vertical–horizontal). */
export function routeWire(a: Pt, b: Pt): Pt[] {
  if (a.x === b.x || a.y === b.y) return [a, b];
  const mx = snap((a.x + b.x) / 2);
  return [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b];
}

/** Nearest grid position to (x, y) where a body of size s does not overlap existing parts (with margin). */
export function freeSpot(x: number, y: number, s: Size, taken: { x: number; y: number; w: number; h: number }[], margin = 30): Pt {
  const fits = (px: number, py: number) => taken.every((b) => px + s.w + margin <= b.x || px >= b.x + b.w + margin || py + s.h + margin <= b.y || py >= b.y + b.h + margin);
  const sx = snap(x), sy = snap(y);
  if (fits(sx, sy)) return { x: sx, y: sy };
  for (let r = 1; r < 40; r++) {
    for (let i = -r; i <= r; i++) {
      for (const [dx, dy] of [[i, -r], [i, r], [-r, i], [r, i]]) {
        const px = sx + dx * 40, py = sy + dy * 40;
        if (fits(px, py)) return { x: px, y: py };
      }
    }
  }
  return { x: sx, y: sy };
}
