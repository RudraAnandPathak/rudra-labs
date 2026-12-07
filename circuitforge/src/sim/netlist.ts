import type { Circuit, ComponentInstance } from '../types/project';
import type { ComponentDef } from '../registry/types';
import { getDef } from '../registry';

export const pinKey = (inst: string, pin: string) => `${inst}:${pin}`;

export interface Net {
  id: number;
  name: string;
  pins: { inst: ComponentInstance; def: ComponentDef; pin: string }[];
}

export interface Netlist {
  nets: Net[];
  netOf: (inst: string, pin: string) => number;
  parts: { inst: ComponentInstance; def: ComponentDef }[];
}

/**
 * Build electrical nets: wires join pins; some pins are joined inside a part
 * (all ground pins of one part; board rails of equal voltage).
 */
export function buildNetlist(circuit: Circuit): Netlist {
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r)!;
    let c = k;
    while (parent.get(c) !== r) { const n = parent.get(c)!; parent.set(c, r); c = n; }
    return r;
  };
  const union = (a: string, b: string) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };

  const parts = circuit.components.map((inst) => ({ inst, def: getDef(inst.type)! })).filter((p) => p.def);
  for (const { inst, def } of parts) {
    for (const p of def.pins) parent.set(pinKey(inst.id, p.id), pinKey(inst.id, p.id));
    const grounds = def.pins.filter((p) => p.kind === 'ground');
    for (let i = 1; i < grounds.length; i++) union(pinKey(inst.id, grounds[0].id), pinKey(inst.id, grounds[i].id));
    if (def.sim?.kind === 'board') {
      const byV = new Map<number, string>();
      for (const [pin, v] of Object.entries(def.sim.rails)) {
        if (!def.pins.some((p) => p.id === pin)) continue;
        const prev = byV.get(v);
        if (prev) union(pinKey(inst.id, prev), pinKey(inst.id, pin)); else byV.set(v, pin);
      }
    }
  }
  for (const w of circuit.wires) {
    const a = pinKey(w.from.inst, w.from.pin), b = pinKey(w.to.inst, w.to.pin);
    if (parent.has(a) && parent.has(b)) union(a, b);
  }

  const index = new Map<string, number>();
  const nets: Net[] = [];
  for (const { inst, def } of parts) {
    for (const p of def.pins) {
      const root = find(pinKey(inst.id, p.id));
      let id = index.get(root);
      if (id === undefined) { id = nets.length; index.set(root, id); nets.push({ id, name: '', pins: [] }); }
      nets[id].pins.push({ inst, def, pin: p.id });
    }
  }
  for (const n of nets) {
    const g = n.pins.find((p) => p.def.pins.find((q) => q.id === p.pin)?.kind === 'ground');
    const best = g ?? [...n.pins].sort((a, b) => a.inst.ref.localeCompare(b.inst.ref, undefined, { numeric: true }))[0];
    n.name = g ? 'GND' : best ? `${best.inst.ref}.${best.def.pins.find((q) => q.id === best.pin)?.name ?? best.pin}` : `N${n.id}`;
  }
  return { nets, parts, netOf: (inst, pin) => (parent.has(pinKey(inst, pin)) ? index.get(find(pinKey(inst, pin))) ?? -1 : -1) };
}
