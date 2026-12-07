/**
 * CircuitForge electrical solver — Modified Nodal Analysis (MNA) in Norton form.
 *
 * - DC operating point with piecewise-linear diodes/LEDs/Zeners, behavioural 5 V logic gates,
 *   regulators and microcontroller rails/GPIO, iterated until device states settle.
 * - Transient analysis with backward-Euler capacitor companion models.
 *
 * Every source in the registry has a finite internal resistance, so all sources are stamped as
 * Norton equivalents and the system is a plain conductance matrix G·v = i (ground excluded).
 */
import type { Circuit } from '../types/project';
import { buildNetlist, type Netlist } from './netlist';
import { ledVf } from '../registry/basic';

export type Level = 'error' | 'warning' | 'info';
export interface SimMessage { level: Level; text: string; inst?: string }
export interface PartResult {
  inst: string; ref: string;
  v?: number; i?: number; p?: number;
  brightness?: number; state?: string;
  pins?: Record<string, { v: number; i: number }>;
}
export interface MeterReading { inst: string; ref: string; kind: 'V' | 'A'; value: number }
export interface SimResult {
  ok: boolean;
  mode: 'dc' | 'transient';
  netV: (number | null)[];
  groundNet: number;
  parts: Record<string, PartResult>;
  meters: MeterReading[];
  messages: SimMessage[];
  iterations: number;
  netlist: Netlist;
  supplyPowerW: number;
  trace?: { t: number[]; nets: Record<number, number[]> };
}

const GMIN = 1e-12;
const G_OFF = 1e-9;
const G_SWITCH = 1e3;
const G_AMMETER = 1e4;
const LOGIC_V = 5, LOGIC_TH = 2.5, G_LOGIC = 1 / 50;

type Dev =
  | { t: 'G'; a: number; b: number; g: number; owner: string; role: string }
  | { t: 'N'; a: number; b: number; g: number; v: number; owner: string; role: string }
  | { t: 'I'; a: number; b: number; i: number; owner: string }
  | { t: 'D'; a: number; k: number; vf: number; ron: number; vz?: number; owner: string }
  | { t: 'C'; a: number; b: number; c: number; owner: string }
  | { t: 'GATE'; ins: number[]; out: number; op: string; owner: string }
  | { t: 'LIN'; out: number; gnd: number; high: boolean; owner: string }
  | { t: 'REG'; vin: number; out: number; gnd: number; vout: number; dropout: number; topology: string; owner: string };

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : d);

export const fmt = (v: number, unit: string) => {
  const a = Math.abs(v);
  if (a === 0) return `0 ${unit}`;
  const s = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n']] as const;
  const trim = (x: string) => (x.includes('.') && !x.includes('e') ? x.replace(/0+$/, '').replace(/\.$/, '') : x);
  for (const [m, p] of s) if (a >= m * 0.9995) return `${trim((v / m).toPrecision(3))} ${p}${unit}`;
  return `${(v / 1e-12).toPrecision(3)} p${unit}`;
};

/** Gaussian elimination with partial pivoting. Returns null if singular. */
export function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-18) return null;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

export interface SimOptions { mode?: 'dc' | 'transient'; tStop?: number; dt?: number }

export function simulate(circuit: Circuit, opts: SimOptions = {}): SimResult {
  const mode = opts.mode ?? 'dc';
  const nl = buildNetlist(circuit);
  const messages: SimMessage[] = [];
  const empty = (ok: boolean): SimResult => ({ ok, mode, netV: [], groundNet: -1, parts: {}, meters: [], messages, iterations: 0, netlist: nl, supplyPowerW: 0 });

  const simParts = nl.parts.filter((p) => p.def.sim);
  if (!simParts.length) { messages.push({ level: 'info', text: 'Nothing to simulate yet — add a source and some simulated parts.' }); return empty(false); }

  /* ---- reference node ---- */
  const groundNets = new Set<number>();
  for (const { inst, def } of nl.parts) {
    if (def.sim?.kind === 'ground') groundNets.add(nl.netOf(inst.id, def.sim.pin));
    if (def.sim?.kind === 'board') for (const g of def.sim.grounds) if (def.pins.some((p) => p.id === g)) groundNets.add(nl.netOf(inst.id, g));
  }
  let groundNet = -1;
  if (groundNets.size) {
    groundNet = [...groundNets][0];
    if (groundNets.size > 1) messages.push({ level: 'info', text: `${groundNets.size} separate ground nets were found; all are treated as 0 V. Wire them together if they share a reference.` });
  } else {
    const src = nl.parts.find((p) => p.def.sim?.kind === 'vsource');
    if (!src || src.def.sim?.kind !== 'vsource') { messages.push({ level: 'error', text: 'No ground reference. Add a Ground symbol, a board GND pin, or a battery/supply.' }); return empty(false); }
    groundNet = nl.netOf(src.inst.id, src.def.sim.neg);
    messages.push({ level: 'info', text: `No ground symbol — ${src.inst.ref} (−) is used as the 0 V reference.` });
  }

  /* ---- matrix index ---- */
  const idx = new Map<number, number>();
  nl.nets.forEach((n) => { if (n.id !== groundNet) idx.set(n.id, idx.size); });
  const N = idx.size;
  const ix = (net: number) => (net === groundNet || net < 0 ? -1 : idx.get(net)!);

  /* ---- devices ---- */
  const devs: Dev[] = [];
  const refOf = new Map(nl.parts.map((p) => [p.inst.id, p.inst.ref]));
  for (const { inst, def } of nl.parts) {
    const s = def.sim; if (!s) continue;
    const n = (pin: string) => ix(nl.netOf(inst.id, pin));
    const P = inst.props;
    switch (s.kind) {
      case 'resistor': case 'load': {
        const r = Math.max(num(P[s.prop], 1000), 1e-6);
        devs.push({ t: 'G', a: n(s.a), b: n(s.b), g: 1 / r, owner: inst.id, role: 'r' }); break;
      }
      case 'inductor': devs.push({ t: 'G', a: n(s.a), b: n(s.b), g: 100, owner: inst.id, role: 'r' }); break;
      case 'ldr': {
        const lux = Math.max(num(P.lux, 100), 0.01);
        const r = Math.min(Math.max(15000 * Math.pow(lux / 10, -0.7), 50), 2e6);
        devs.push({ t: 'G', a: n(s.a), b: n(s.b), g: 1 / r, owner: inst.id, role: 'r' }); break;
      }
      case 'pot': {
        const R = Math.max(num(P.resistance, 10000), 1), pos = Math.min(Math.max(num(P.position, 50), 0), 100) / 100;
        devs.push({ t: 'G', a: n(s.a), b: n(s.w), g: 1 / Math.max(R * pos, 1e-3), owner: inst.id, role: 'aw' });
        devs.push({ t: 'G', a: n(s.w), b: n(s.b), g: 1 / Math.max(R * (1 - pos), 1e-3), owner: inst.id, role: 'wb' }); break;
      }
      case 'capacitor': devs.push({ t: 'C', a: n(s.a), b: n(s.b), c: Math.max(num(P[s.prop], 1e-6), 1e-15), owner: inst.id }); break;
      case 'vsource': devs.push({ t: 'N', a: n(s.pos), b: n(s.neg), g: 1 / (s.rInternal ?? 0.01), v: num(P[s.prop], 5), owner: inst.id, role: 'src' }); break;
      case 'isource': devs.push({ t: 'I', a: n(s.pos), b: n(s.neg), i: num(P[s.prop], 0.01), owner: inst.id }); break;
      case 'diode': {
        const vf = def.symbol === 'led' ? ledVf(String(P.color ?? 'red')) : s.vf;
        const vz = s.zener ? num(P.vz, s.zener) : undefined;
        devs.push({ t: 'D', a: n(s.a), k: n(s.k), vf, ron: s.led ? 10 : 0.1, vz, owner: inst.id }); break;
      }
      case 'switch': if (P.closed === true) devs.push({ t: 'G', a: n(s.a), b: n(s.b), g: G_SWITCH, owner: inst.id, role: 'sw' }); break;
      case 'ammeter': devs.push({ t: 'G', a: n(s.pos), b: n(s.neg), g: G_AMMETER, owner: inst.id, role: 'am' }); break;
      case 'module-supply': {
        const vref = def.operatingV ? Math.min(Math.max(5, def.operatingV[0]), def.operatingV[1]) : 5;
        devs.push({ t: 'G', a: n(s.vcc), b: n(s.gnd), g: s.currentmA / 1000 / vref, owner: inst.id, role: 'load' }); break;
      }
      case 'logic': devs.push({ t: 'GATE', ins: s.inputs.map((p) => nl.netOf(inst.id, p)), out: n(s.out), op: s.op, owner: inst.id }); break;
      case 'logic-input': devs.push({ t: 'LIN', out: n(s.out), gnd: n(s.gnd), high: P.high === true, owner: inst.id }); break;
      case 'regulator': devs.push({ t: 'REG', vin: n(s.vin), out: n(s.vout), gnd: n(s.gnd), vout: num(P[s.prop], 5), dropout: s.dropout, topology: s.topology, owner: inst.id }); break;
      case 'board': {
        const g = n(s.grounds.find((x) => def.pins.some((p) => p.id === x)) ?? '');
        for (const [pin, v] of Object.entries(s.rails)) if (def.pins.some((p) => p.id === pin)) devs.push({ t: 'N', a: n(pin), b: g, g: 1 / 0.1, v, owner: inst.id, role: `rail:${pin}` });
        for (const p of def.pins) {
          const mode = P[`gpio:${p.id}`];
          if (mode === 'HIGH' || mode === 'LOW') devs.push({ t: 'N', a: n(p.id), b: g, g: 1 / 25, v: mode === 'HIGH' ? s.logicV : 0, owner: inst.id, role: `gpio:${p.id}` });
        }
        break;
      }
      default: break;
    }
  }

  /* ---- state ---- */
  const dState = new Map<Dev, 'off' | 'on' | 'z'>();
  const gateOut = new Map<Dev, boolean>();
  const regMode = new Map<Dev, 'reg' | 'drop' | 'off'>();
  const capV = new Map<Dev, number>();
  devs.forEach((d) => { if (d.t === 'D') dState.set(d, 'off'); if (d.t === 'GATE') gateOut.set(d, false); if (d.t === 'REG') regMode.set(d, 'reg'); if (d.t === 'C') capV.set(d, 0); });

  const V = (x: number[], i: number) => (i < 0 ? 0 : x[i]);
  let dt = 0;

  const assemble = () => {
    const A = Array.from({ length: N }, () => new Array(N).fill(0));
    const b = new Array(N).fill(0);
    for (let i = 0; i < N; i++) A[i][i] += GMIN;
    const G = (a: number, c: number, g: number) => {
      if (a >= 0) A[a][a] += g; if (c >= 0) A[c][c] += g;
      if (a >= 0 && c >= 0) { A[a][c] -= g; A[c][a] -= g; }
    };
    const I = (a: number, c: number, i: number) => { if (a >= 0) b[a] += i; if (c >= 0) b[c] -= i; };
    for (const d of devs) {
      switch (d.t) {
        case 'G': G(d.a, d.b, d.g); break;
        case 'N': G(d.a, d.b, d.g); I(d.a, d.b, d.v * d.g); break;
        case 'I': I(d.a, d.b, d.i); break;
        case 'D': {
          const st = dState.get(d);
          if (st === 'on') { const g = 1 / d.ron; G(d.a, d.k, g); I(d.a, d.k, d.vf * g); }
          else if (st === 'z') { const g = 1 / d.ron; G(d.a, d.k, g); I(d.k, d.a, (d.vz ?? 0) * g); }
          else G(d.a, d.k, G_OFF);
          break;
        }
        case 'C': if (dt > 0) { const g = d.c / dt; G(d.a, d.b, g); I(d.a, d.b, g * capV.get(d)!); } break;
        case 'GATE': G(d.out, -1, G_LOGIC); I(d.out, -1, (gateOut.get(d) ? LOGIC_V : 0) * G_LOGIC); break;
        case 'LIN': G(d.out, d.gnd, G_LOGIC); I(d.out, d.gnd, (d.high ? LOGIC_V : 0) * G_LOGIC); break;
        case 'REG': {
          const m = regMode.get(d);
          if (m === 'reg') { G(d.out, d.gnd, 20); I(d.out, d.gnd, d.vout * 20); }
          else if (m === 'drop') { G(d.out, d.vin, 20); I(d.out, d.vin, -d.dropout * 20); } // output follows input minus dropout
          break;
        }
      }
    }
    return { A, b };
  };

  /** Re-evaluate non-linear device states; returns true if anything changed. */
  const update = (x: number[]) => {
    let changed = false;
    for (const d of devs) {
      if (d.t === 'D') {
        const vd = V(x, d.a) - V(x, d.k), st = dState.get(d)!;
        let next = st;
        if (st === 'on') { if ((vd - d.vf) / d.ron < 0) next = 'off'; }
        else if (st === 'z') { if ((-vd - (d.vz ?? 0)) / d.ron < 0) next = 'off'; }
        else if (vd > d.vf + 1e-9) next = 'on';
        else if (d.vz !== undefined && -vd > d.vz + 1e-9) next = 'z';
        if (next !== st) { dState.set(d, next); changed = true; }
      } else if (d.t === 'GATE') {
        const ins = d.ins.map((net) => (net === groundNet ? 0 : idx.has(net) ? V(x, idx.get(net)!) : 0) > LOGIC_TH);
        const [a, b2 = false] = ins;
        const out = ({ AND: a && b2, OR: a || b2, NOT: !a, NAND: !(a && b2), NOR: !(a || b2), XOR: a !== b2, XNOR: a === b2 } as Record<string, boolean>)[d.op];
        if (out !== gateOut.get(d)) { gateOut.set(d, out); changed = true; }
      } else if (d.t === 'REG') {
        const vin = V(x, d.vin) - V(x, d.gnd);
        let m: 'reg' | 'drop' | 'off';
        if (d.topology === 'boost') m = vin < 2.5 ? 'off' : 'reg';
        else m = vin <= d.dropout + 0.05 ? 'off' : vin >= d.vout + d.dropout ? 'reg' : 'drop';
        if (m !== regMode.get(d)) { regMode.set(d, m); changed = true; }
      }
    }
    return changed;
  };

  let totalIter = 0;
  let singular = false;
  const solvePoint = (): number[] | null => {
    for (let it = 0; it < 200; it++) {
      totalIter++;
      const { A, b } = assemble();
      const x = N ? solveLinear(A, b) : [];
      if (!x) { singular = true; return null; }
      if (!update(x)) return x;
      if (it === 199) { messages.push({ level: 'warning', text: 'Solver did not settle (oscillating logic loop?). Results show the last iteration.' }); return x; }
    }
    return null;
  };

  /* ---- run ---- */
  let x: number[] | null;
  let trace: SimResult['trace'];
  if (mode === 'transient') {
    const tStop = Math.max(opts.tStop ?? 0.01, 1e-6);
    dt = Math.max(opts.dt ?? tStop / 400, tStop / 5000);
    const t: number[] = [];
    const nets: Record<number, number[]> = {};
    nl.nets.forEach((n) => (nets[n.id] = []));
    x = null;
    for (let time = 0; time <= tStop + dt / 2; time += dt) {
      x = solvePoint();
      if (!x) break;
      for (const d of devs) if (d.t === 'C') capV.set(d, V(x, d.a) - V(x, d.b));
      t.push(time);
      nl.nets.forEach((n) => nets[n.id].push(n.id === groundNet ? 0 : V(x!, idx.get(n.id)!)));
    }
    trace = { t, nets };
  } else {
    x = solvePoint();
  }
  if (!x) {
    messages.push({ level: 'error', text: singular ? 'The circuit matrix is singular — usually a loop of ideal elements or an isolated sub-circuit with no reference.' : 'Simulation failed.' });
    return empty(false);
  }

  /* ---- floating nets: not connected to ground through any conducting element ---- */
  const adj = new Map<number, number[]>();
  const link = (a: number, b: number) => { adj.set(a, [...(adj.get(a) ?? []), b]); adj.set(b, [...(adj.get(b) ?? []), a]); };
  for (const d of devs) {
    if (d.t === 'G' || d.t === 'N' || d.t === 'I') link(d.a, d.b);
    else if (d.t === 'D' && dState.get(d) !== 'off') link(d.a, d.k);
    else if (d.t === 'C' && mode === 'transient') link(d.a, d.b);
    else if (d.t === 'GATE') link(d.out, -1);
    else if (d.t === 'LIN') link(d.out, d.gnd);
    else if (d.t === 'REG' && regMode.get(d) === 'reg') link(d.out, d.gnd);
    else if (d.t === 'REG' && regMode.get(d) === 'drop') link(d.out, d.vin);
  }
  const reach = new Set<number>([-1]);
  const queue = [-1];
  while (queue.length) for (const n of adj.get(queue.shift()!) ?? []) if (!reach.has(n)) { reach.add(n); queue.push(n); }
  const netV: (number | null)[] = nl.nets.map((n) => (n.id === groundNet ? 0 : reach.has(idx.get(n.id)!) ? V(x!, idx.get(n.id)!) : null));

  /* ---- per-part results & safety checks ---- */
  const parts: Record<string, PartResult> = {};
  const meters: MeterReading[] = [];
  const msg = (level: Level, inst: string, text: string) => messages.push({ level, inst, text: `${refOf.get(inst)}: ${text}` });
  const part = (id: string) => (parts[id] ??= { inst: id, ref: refOf.get(id) ?? id });
  let supplyPowerW = 0;

  for (const d of devs) {
    const p = part(d.owner);
    switch (d.t) {
      case 'G': {
        const v = V(x, d.a) - V(x, d.b), i = v * d.g;
        if (d.role === 'am') { meters.push({ inst: d.owner, ref: p.ref, kind: 'A', value: i }); p.i = i; }
        else if (d.role === 'aw' || d.role === 'wb') { p.p = (p.p ?? 0) + v * i; if (d.role === 'aw') { p.i = i; } }
        else if (d.role === 'load') { p.v = v; p.i = i; p.p = v * i; }
        else { p.v = v; p.i = i; p.p = v * i; }
        break;
      }
      case 'N': {
        const vt = V(x, d.a) - V(x, d.b), i = d.g * (d.v - vt);
        if (d.role === 'src') { p.v = vt; p.i = i; p.p = vt * i; supplyPowerW += Math.max(vt * i, 0); }
        else { p.pins ??= {}; p.pins[d.role.split(':')[1]] = { v: vt, i: Math.abs(i) < 1e-9 ? 0 : i }; supplyPowerW += Math.max(vt * i, 0); }
        break;
      }
      case 'I': { p.i = d.i; p.v = V(x, d.a) - V(x, d.b); p.p = p.v * d.i; break; }
      case 'D': {
        const vd = V(x, d.a) - V(x, d.k), st = dState.get(d);
        const i = st === 'on' ? (vd - d.vf) / d.ron : st === 'z' ? -(-vd - (d.vz ?? 0)) / d.ron : vd * G_OFF;
        p.v = vd; p.i = i; p.p = vd * i; p.state = st === 'on' ? 'conducting' : st === 'z' ? 'zener breakdown' : 'off';
        break;
      }
      case 'C': { p.v = V(x, d.a) - V(x, d.b); break; }
      case 'GATE': { p.state = gateOut.get(d) ? 'HIGH' : 'LOW'; p.v = V(x, d.out); break; }
      case 'LIN': { p.state = d.high ? 'HIGH' : 'LOW'; p.v = V(x, d.out) - V(x, d.gnd); break; }
      case 'REG': {
        const vin = V(x, d.vin) - V(x, d.gnd), vo = V(x, d.out) - V(x, d.gnd);
        p.v = vo; p.state = regMode.get(d) === 'reg' ? 'regulating' : regMode.get(d) === 'drop' ? 'dropout' : 'off';
        p.pins = { in: { v: vin, i: 0 } };
        break;
      }
    }
  }

  for (const { inst, def } of nl.parts) {
    const s = def.sim; const r = parts[inst.id]; if (!s || !r) continue;
    const P = inst.props;
    const ai = Math.abs(r.i ?? 0), ap = Math.abs(r.p ?? 0);
    if (s.kind === 'diode') {
      const max = num(P.maxCurrent, def.symbol === 'led' ? 0.02 : 1);
      if (def.symbol === 'led') r.brightness = Math.min(Math.max((r.i ?? 0) / max, 0), 1.5);
      if ((r.i ?? 0) > max * 1.5) msg('error', inst.id, `${fmt(r.i!, 'A')} exceeds the ${fmt(max, 'A')} rating — the part would be damaged. Add or increase a series resistor.`);
      else if ((r.i ?? 0) > max) msg('warning', inst.id, `${fmt(r.i!, 'A')} is above the ${fmt(max, 'A')} continuous rating.`);
      if (def.symbol === 'led' && (r.v ?? 0) < -5) msg('warning', inst.id, `Reverse voltage ${fmt(-r.v!, 'V')} exceeds the typical 5 V LED limit.`);
    }
    if (s.kind === 'resistor' && inst.type === 'resistor') {
      const rating = num(P.powerRating, 0.25);
      if (ap > rating * 2) msg('error', inst.id, `Dissipates ${fmt(ap, 'W')} — over twice its ${fmt(rating, 'W')} rating; it will overheat.`);
      else if (ap > rating) msg('warning', inst.id, `Dissipates ${fmt(ap, 'W')}, above its ${fmt(rating, 'W')} rating.`);
    }
    if (inst.type === 'fuse' && ai > num(P.rating, 1)) msg('error', inst.id, `${fmt(ai, 'A')} exceeds the ${fmt(num(P.rating, 1), 'A')} rating — the fuse would blow.`);
    if (s.kind === 'vsource' && ai > 5) msg('error', inst.id, `Supplying ${fmt(ai, 'A')} — this looks like a short circuit.`);
    if (s.kind === 'capacitor' && Math.abs(r.v ?? 0) > num(P.voltageRating, 1e9)) msg('warning', inst.id, `${fmt(Math.abs(r.v!), 'V')} exceeds the ${fmt(num(P.voltageRating, 0), 'V')} voltage rating.`);
    if (s.kind === 'voltmeter') {
      const a = netV[nl.netOf(inst.id, s.pos)], b = netV[nl.netOf(inst.id, s.neg)];
      meters.push({ inst: inst.id, ref: inst.ref, kind: 'V', value: a === null || b === null ? NaN : a - b });
    }
    if (s.kind === 'module-supply' || s.kind === 'regulator' || (def.operatingV && s.kind !== 'board' && s.kind !== 'vsource')) {
      const vccPin = s.kind === 'module-supply' ? s.vcc : s.kind === 'regulator' ? s.vin : undefined;
      const gndPin = s.kind === 'module-supply' ? s.gnd : s.kind === 'regulator' ? s.gnd : undefined;
      if (vccPin && gndPin && def.operatingV) {
        const a = netV[nl.netOf(inst.id, vccPin)], b = netV[nl.netOf(inst.id, gndPin)];
        if (a !== null && b !== null) {
          const v = a - b, [lo, hi] = def.operatingV;
          r.v = v;
          if (v > hi + 0.05) msg(def.regulatedBreakout ? 'warning' : 'error', inst.id, def.regulatedBreakout
            ? `${fmt(v, 'V')} supply is above the ${hi} V rating of the bare IC. Safe only if your breakout has an on-board regulator.`
            : `${fmt(v, 'V')} supply exceeds its ${lo}–${hi} V rating — this can damage it.`);
          else if (v > 0.5 && v < lo - 0.05) msg('warning', inst.id, `${fmt(v, 'V')} supply is below its ${lo}–${hi} V range; it may not work reliably.`);
          else if (v <= 0.5 && s.kind === 'module-supply') msg('info', inst.id, 'not powered.');
        } else if (s.kind === 'module-supply') msg('info', inst.id, 'supply pins are not connected.');
      }
    }
    if (s.kind === 'logic') for (const pin of s.inputs) {
      const net = nl.nets[nl.netOf(inst.id, pin)];
      if (net && net.pins.length < 2) msg('warning', inst.id, `input ${pin} is floating (read as LOW here; real CMOS inputs float unpredictably).`);
    }
    if (s.kind === 'regulator' && r.state === 'dropout') msg('warning', inst.id, `input too low to regulate ${fmt(num(P[s.prop], 5), 'V')} — output is in dropout.`);
    if (s.kind === 'regulator' && r.v !== undefined) {
      const iout = Math.abs(sumCurrentInto(nl, devs, x, ix, nl.netOf(inst.id, s.vout), inst.id));
      r.i = iout; r.pins = { ...(r.pins ?? {}), out: { v: r.v, i: iout } };
      if (iout * 1000 > s.maxmA) msg('warning', inst.id, `output current ${fmt(iout, 'A')} exceeds ${s.maxmA} mA.`);
      if (s.topology === 'linear') { const vin = r.pins.in?.v ?? 0; r.p = Math.max(vin - (r.v ?? 0), 0) * iout; if (r.p > 1) msg('warning', inst.id, `dissipates ${fmt(r.p, 'W')} as heat — needs a heatsink or a buck converter.`); }
    }
    if (s.kind === 'board' && r.pins) {
      let usb = 0;
      for (const [pin, { i }] of Object.entries(r.pins)) {
        if (Object.prototype.hasOwnProperty.call(s.rails, pin)) { usb += Math.max(i, 0); continue; }
        const ma = Math.abs(i) * 1000;
        if (ma > s.gpioAbsMaxmA) msg('error', inst.id, `${pin} sources/sinks ${ma.toFixed(1)} mA — above the ${s.gpioAbsMaxmA} mA absolute maximum. Use a transistor/MOSFET driver.`);
        else if (ma > s.gpioMaxmA) msg('warning', inst.id, `${pin} carries ${ma.toFixed(1)} mA — above the ${s.gpioMaxmA} mA recommended per-pin limit.`);
      }
      if (usb > 0.5) msg('warning', inst.id, `rails supply ${fmt(usb, 'A')} — more than a USB port typically provides (500 mA). Use an external supply.`);
    }
  }

  const ok = !messages.some((m) => m.level === 'error');
  return { ok, mode, netV, groundNet, parts, meters, messages, iterations: totalIter, netlist: nl, supplyPowerW, trace };
}

/** Current flowing out of a net into all devices except `exclude` (i.e. the load current a driver supplies). */
function sumCurrentInto(nl: Netlist, devs: Dev[], x: number[], ix: (n: number) => number, net: number, exclude: string): number {
  const node = ix(net);
  const V = (i: number) => (i < 0 ? 0 : x[i]);
  let total = 0;
  for (const d of devs) {
    if (d.owner === exclude) continue;
    if (d.t === 'G' || d.t === 'N') {
      const i = d.t === 'G' ? d.g * (V(d.a) - V(d.b)) : d.g * (V(d.a) - V(d.b) - d.v);
      if (d.a === node) total += i; else if (d.b === node) total -= i;
    } else if (d.t === 'D') {
      const vd = V(d.a) - V(d.k);
      const i = vd > d.vf ? (vd - d.vf) / d.ron : 0;
      if (d.a === node) total += i; else if (d.k === node) total -= i;
    }
  }
  void nl;
  return total;
}
