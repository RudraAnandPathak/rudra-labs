/**
 * Electrical Rule Check — fast static checks that run on every edit (no solve needed).
 * Catches wiring mistakes the DC solver cannot express: logic-level mismatches,
 * rails shorted together, and unpowered modules.
 */
import type { Circuit } from '../types/project';
import { buildNetlist } from './netlist';
import type { SimMessage } from './solver';

export function runErc(circuit: Circuit): SimMessage[] {
  const nl = buildNetlist(circuit);
  const out: SimMessage[] = [];
  const pinDef = (def: { pins: { id: string }[] }, id: string) => def.pins.find((p) => p.id === id) as { id: string; kind: string; name: string } | undefined;

  for (const net of nl.nets) {
    if (net.pins.length < 2) continue;
    const rails = new Map<number, string>();
    let hasGround = false;
    for (const { inst, def, pin } of net.pins) {
      const pd = pinDef(def, pin);
      if (pd?.kind === 'ground' || def.sim?.kind === 'ground') hasGround = true;
      if (def.sim?.kind === 'board' && def.sim.rails[pin] !== undefined) rails.set(def.sim.rails[pin], `${inst.ref}.${pd?.name ?? pin}`);
    }
    if (rails.size > 1) out.push({ level: 'error', text: `Rails shorted together: ${[...rails.values()].join(' ↔ ')} (${[...rails.keys()].join(' V vs ')} V).` });
    if (rails.size && hasGround) out.push({ level: 'error', text: `Power rail ${[...rails.values()][0]} is wired directly to ground — short circuit.` });

    // Logic level: 5 V output into a 3.3 V-only input.
    const drivers = net.pins.filter(({ def, pin }) => {
      const pd = pinDef(def, pin);
      return def.logicOutV && pd && !['power', 'ground', 'passive', 'input', 'nc', 'control'].includes(pd.kind);
    });
    const boardIn = net.pins.filter(({ def, pin }) => {
      const pd = pinDef(def, pin);
      return def.sim?.kind === 'board' && !def.sim.fiveVTolerant && pd && !['power', 'ground', 'nc', 'control'].includes(pd.kind) && def.sim.rails[pin] === undefined;
    });
    for (const d of drivers) for (const b of boardIn) {
      if (b.def.sim?.kind === 'board' && (d.def.logicOutV ?? 0) > b.def.sim.logicV + 0.3) {
        out.push({ level: 'warning', inst: b.inst.id, text: `${d.inst.ref}.${pinDef(d.def, d.pin)?.name} outputs ${d.def.logicOutV} V into ${b.inst.ref}.${pinDef(b.def, b.pin)?.name} (${b.def.sim.logicV} V logic, not 5 V tolerant). Add a voltage divider or level shifter.` });
      }
    }
    // 5 V board GPIO into a part whose inputs are limited (e.g. HC-05 RXD, SIM800L).
    const fiveVOut = net.pins.filter(({ def, pin }) => def.sim?.kind === 'board' && def.sim.logicV >= 5 && def.sim.rails[pin] === undefined && !['power', 'ground'].includes(pinDef(def, pin)?.kind ?? ''));
    const limitedIn = net.pins.filter(({ def, pin }) => def.logicInMaxV && def.sim?.kind !== 'board' && !['power', 'ground'].includes(pinDef(def, pin)?.kind ?? ''));
    for (const a of fiveVOut) for (const b of limitedIn) {
      out.push({ level: 'warning', inst: b.inst.id, text: `${a.inst.ref}.${pinDef(a.def, a.pin)?.name} (5 V logic) drives ${b.inst.ref}.${pinDef(b.def, b.pin)?.name}, rated ≤ ${b.def.logicInMaxV} V. Use a divider or level shifter.` });
    }
  }

  // Parts with signal wiring but unconnected supply pins.
  for (const { inst, def } of nl.parts) {
    const supply = def.pins.filter((p) => p.kind === 'power' || p.kind === 'ground');
    if (!supply.length || def.sim?.kind === 'board' || def.sim?.kind === 'vsource' || def.sim?.kind === 'ground') continue;
    const wired = (pin: string) => circuit.wires.some((w) => (w.from.inst === inst.id && w.from.pin === pin) || (w.to.inst === inst.id && w.to.pin === pin));
    const anySignal = def.pins.some((p) => p.kind !== 'power' && p.kind !== 'ground' && wired(p.id));
    const missing = supply.filter((p) => !wired(p.id) && !(p.kind === 'ground' && supply.some((q) => q.kind === 'ground' && q.id !== p.id && wired(q.id))));
    if (anySignal && missing.length) out.push({ level: 'warning', inst: inst.id, text: `${inst.ref}: ${missing.map((p) => p.name).join(', ')} not connected — the part is unpowered.` });
  }
  return out;
}
