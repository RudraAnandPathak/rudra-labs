import { E24, nextStandard } from './units';

export interface CalcInput { key: string; label: string; unit: string; def: string; optional?: boolean; hint?: string; type?: 'text' | 'select'; options?: string[] }
export interface CalcOutput { label: string; value: number; unit: string; primary?: boolean; plain?: string }
export interface CalcResult { outputs: CalcOutput[]; notes?: string[]; error?: string }
export interface Calculator {
  id: string; name: string; group: string; description: string; formula: string;
  inputs: CalcInput[];
  compute: (v: Record<string, number>, raw: Record<string, string>) => CalcResult;
}

const bad = (error: string): CalcResult => ({ outputs: [], error });
const pos = (...xs: number[]) => xs.every((x) => Number.isFinite(x) && x > 0);
const list = (s: string) => s.split(/[,;\s]+/).filter(Boolean);

export const BAND_COLORS = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];
const MULT: Record<string, number> = { black: 1, brown: 10, red: 100, orange: 1e3, yellow: 1e4, green: 1e5, blue: 1e6, violet: 1e7, grey: 1e8, white: 1e9, gold: 0.1, silver: 0.01 };
const TOL: Record<string, number> = { brown: 1, red: 2, green: 0.5, blue: 0.25, violet: 0.1, grey: 0.05, gold: 5, silver: 10, none: 20 };

export const calculators: Calculator[] = [
  {
    id: 'ohms-law', name: "Ohm's law", group: 'Fundamentals', description: 'Enter any two of voltage, current and resistance; the third is solved.', formula: 'V = I · R',
    inputs: [{ key: 'V', label: 'Voltage', unit: 'V', def: '5', optional: true }, { key: 'I', label: 'Current', unit: 'A', def: '', optional: true }, { key: 'R', label: 'Resistance', unit: 'Ω', def: '220', optional: true }],
    compute: ({ V, I, R }) => {
      const have = [V, I, R].filter(Number.isFinite).length;
      if (have < 2) return bad('Enter any two values.');
      if (have === 3) return bad('Leave one field empty — it will be solved.');
      if (!Number.isFinite(V)) return { outputs: [{ label: 'Voltage', value: I * R, unit: 'V', primary: true }, { label: 'Power', value: I * I * R, unit: 'W' }] };
      if (!Number.isFinite(I)) return R === 0 ? bad('R = 0 means infinite current (short).') : { outputs: [{ label: 'Current', value: V / R, unit: 'A', primary: true }, { label: 'Power', value: (V * V) / R, unit: 'W' }] };
      return I === 0 ? bad('I = 0 means infinite resistance (open).') : { outputs: [{ label: 'Resistance', value: V / I, unit: 'Ω', primary: true }, { label: 'Power', value: V * I, unit: 'W' }] };
    },
  },
  {
    id: 'power', name: 'Electrical power', group: 'Fundamentals', description: 'Power from any two of V, I, R.', formula: 'P = V·I = I²·R = V²/R',
    inputs: [{ key: 'V', label: 'Voltage', unit: 'V', def: '12', optional: true }, { key: 'I', label: 'Current', unit: 'A', def: '0.5', optional: true }, { key: 'R', label: 'Resistance', unit: 'Ω', def: '', optional: true }],
    compute: ({ V, I, R }) => {
      let v = V, i = I, r = R;
      if (Number.isFinite(v) && Number.isFinite(i)) r = v / i;
      else if (Number.isFinite(i) && Number.isFinite(r)) v = i * r;
      else if (Number.isFinite(v) && Number.isFinite(r) && r !== 0) i = v / r;
      else return bad('Enter any two values.');
      return { outputs: [{ label: 'Power', value: v * i, unit: 'W', primary: true }, { label: 'Voltage', value: v, unit: 'V' }, { label: 'Current', value: i, unit: 'A' }, { label: 'Resistance', value: r, unit: 'Ω' }] };
    },
  },
  {
    id: 'resistance', name: 'Resistor colour code', group: 'Fundamentals', description: 'Decode a 4-band resistor (two digits, multiplier, tolerance).', formula: 'R = (10·d₁ + d₂) × multiplier',
    inputs: [
      { key: 'b1', label: 'Band 1', unit: '', def: 'brown', type: 'select', options: BAND_COLORS.slice(1) },
      { key: 'b2', label: 'Band 2', unit: '', def: 'black', type: 'select', options: BAND_COLORS },
      { key: 'b3', label: 'Multiplier', unit: '', def: 'orange', type: 'select', options: Object.keys(MULT) },
      { key: 'b4', label: 'Tolerance', unit: '', def: 'gold', type: 'select', options: Object.keys(TOL) },
    ],
    compute: (_v, raw) => {
      const r = (BAND_COLORS.indexOf(raw.b1) * 10 + BAND_COLORS.indexOf(raw.b2)) * MULT[raw.b3];
      const t = TOL[raw.b4] / 100;
      return { outputs: [{ label: 'Resistance', value: r, unit: 'Ω', primary: true }, { label: 'Minimum', value: r * (1 - t), unit: 'Ω' }, { label: 'Maximum', value: r * (1 + t), unit: 'Ω' }], notes: [`Tolerance ±${TOL[raw.b4]} %`] };
    },
  },
  {
    id: 'capacitor', name: 'Capacitor', group: 'Fundamentals', description: 'Charge and stored energy, plus series/parallel combination of a list of capacitors.', formula: 'Q = C·V · E = ½·C·V² · 1/Cs = Σ1/Cᵢ · Cp = ΣCᵢ',
    inputs: [{ key: 'C', label: 'Capacitance', unit: 'F', def: '100u' }, { key: 'V', label: 'Voltage', unit: 'V', def: '12' }, { key: 'list', label: 'Combine (comma-separated)', unit: 'F', def: '10u, 22u, 47u', type: 'text', optional: true }],
    compute: ({ C, V }, raw) => {
      if (!pos(C) || !Number.isFinite(V)) return bad('Enter a positive capacitance and a voltage.');
      const outputs: CalcOutput[] = [{ label: 'Stored energy', value: 0.5 * C * V * V, unit: 'J', primary: true }, { label: 'Charge', value: C * V, unit: 'C' }];
      const cs = list(raw.list ?? '').map(parseEng);
      if (cs.length && cs.every((c) => c > 0)) {
        outputs.push({ label: 'Series total', value: 1 / cs.reduce((a, c) => a + 1 / c, 0), unit: 'F' }, { label: 'Parallel total', value: cs.reduce((a, c) => a + c, 0), unit: 'F' });
      }
      return { outputs };
    },
  },
  {
    id: 'voltage-divider', name: 'Voltage divider', group: 'Circuits', description: 'Unloaded output of R1 (top) and R2 (bottom). Optional load resistance in parallel with R2.', formula: 'Vout = Vin · R2 / (R1 + R2)',
    inputs: [{ key: 'Vin', label: 'Input voltage', unit: 'V', def: '5' }, { key: 'R1', label: 'R1 (top)', unit: 'Ω', def: '1k' }, { key: 'R2', label: 'R2 (bottom)', unit: 'Ω', def: '2k' }, { key: 'RL', label: 'Load (optional)', unit: 'Ω', def: '', optional: true }],
    compute: ({ Vin, R1, R2, RL }) => {
      if (!pos(R1, R2) || !Number.isFinite(Vin)) return bad('Enter Vin and positive R1, R2.');
      const r2 = pos(RL) ? (R2 * RL) / (R2 + RL) : R2;
      const out = (Vin * r2) / (R1 + r2);
      return { outputs: [{ label: 'Output voltage', value: out, unit: 'V', primary: true }, { label: 'Divider current', value: Vin / (R1 + r2), unit: 'A' }, { label: 'Ratio', value: r2 / (R1 + r2), unit: '' }],
        notes: [pos(RL) ? 'Includes loading by RL.' : 'Unloaded — a load on the output lowers Vout.', 'Tip: 5 V → 3.3 V for an ESP32 input: R1 = 1 kΩ, R2 = 2 kΩ gives 3.33 V.'] };
    },
  },
  {
    id: 'current-divider', name: 'Current divider', group: 'Circuits', description: 'Split of a total current between two parallel resistors.', formula: 'I₁ = I · R2 / (R1 + R2)',
    inputs: [{ key: 'I', label: 'Total current', unit: 'A', def: '100m' }, { key: 'R1', label: 'R1', unit: 'Ω', def: '100' }, { key: 'R2', label: 'R2', unit: 'Ω', def: '300' }],
    compute: ({ I, R1, R2 }) => pos(R1, R2) && Number.isFinite(I)
      ? { outputs: [{ label: 'Current in R1', value: (I * R2) / (R1 + R2), unit: 'A', primary: true }, { label: 'Current in R2', value: (I * R1) / (R1 + R2), unit: 'A' }, { label: 'Voltage across both', value: I * (R1 * R2) / (R1 + R2), unit: 'V' }] }
      : bad('Enter a current and two positive resistances.'),
  },
  {
    id: 'series-resistance', name: 'Series resistance', group: 'Circuits', description: 'Total of resistors in series (comma-separated, SI prefixes allowed).', formula: 'R = R₁ + R₂ + …',
    inputs: [{ key: 'list', label: 'Resistors', unit: 'Ω', def: '220, 1k, 4.7k', type: 'text' }],
    compute: (_v, raw) => {
      const rs = list(raw.list).map((s) => parseEng(s));
      if (!rs.length || rs.some((r) => !(r >= 0))) return bad('Enter one or more resistances, e.g. 220, 1k, 4k7.');
      return { outputs: [{ label: 'Total', value: rs.reduce((a, r) => a + r, 0), unit: 'Ω', primary: true }, { label: 'Count', value: rs.length, unit: '', plain: String(rs.length) }] };
    },
  },
  {
    id: 'parallel-resistance', name: 'Parallel resistance', group: 'Circuits', description: 'Equivalent of resistors in parallel.', formula: '1/R = 1/R₁ + 1/R₂ + …',
    inputs: [{ key: 'list', label: 'Resistors', unit: 'Ω', def: '1k, 1k, 2.2k', type: 'text' }],
    compute: (_v, raw) => {
      const rs = list(raw.list).map((s) => parseEng(s));
      if (!rs.length || rs.some((r) => !(r > 0))) return bad('Enter positive resistances.');
      return { outputs: [{ label: 'Equivalent', value: 1 / rs.reduce((a, r) => a + 1 / r, 0), unit: 'Ω', primary: true }] };
    },
  },
  {
    id: 'led-resistor', name: 'LED series resistor', group: 'Circuits', description: 'Resistor for an LED at a target current, rounded up to the next E24 value.', formula: 'R = (Vs − Vf) / I',
    inputs: [{ key: 'Vs', label: 'Supply voltage', unit: 'V', def: '5' }, { key: 'Vf', label: 'LED forward voltage', unit: 'V', def: '2.0', hint: 'red 2.0 · green 2.2 · blue/white 3.0–3.2' }, { key: 'I', label: 'Target current', unit: 'A', def: '15m' }, { key: 'n', label: 'LEDs in series', unit: '', def: '1' }],
    compute: ({ Vs, Vf, I, n }) => {
      const count = Math.max(1, Math.round(Number.isFinite(n) ? n : 1));
      const drop = Vs - Vf * count;
      if (!pos(I)) return bad('Target current must be positive.');
      if (drop <= 0) return bad(`Supply ${Vs} V is not above the total forward voltage ${(Vf * count).toFixed(2)} V.`);
      const r = drop / I, std = nextStandard(r, E24), iStd = drop / std;
      return { outputs: [{ label: 'Exact resistance', value: r, unit: 'Ω' }, { label: 'Nearest E24 (≥)', value: std, unit: 'Ω', primary: true }, { label: 'Actual current', value: iStd, unit: 'A' }, { label: 'Resistor power', value: iStd * iStd * std, unit: 'W' }],
        notes: [iStd * iStd * std > 0.125 ? 'Use at least a ½ W resistor.' : 'A ¼ W resistor is sufficient.'] };
    },
  },
  {
    id: 'battery', name: 'Battery life', group: 'Power', description: 'Runtime from capacity and average load, with a derating factor for usable capacity.', formula: 't = capacity × derating / I_avg',
    inputs: [{ key: 'C', label: 'Capacity', unit: 'mAh', def: '2000' }, { key: 'I', label: 'Average load', unit: 'mA', def: '80' }, { key: 'k', label: 'Usable fraction', unit: '%', def: '80' }],
    compute: ({ C, I, k }) => {
      if (!pos(C, I, k)) return bad('Enter positive capacity, load and usable fraction.');
      const h = (C * (k / 100)) / I;
      return { outputs: [{ label: 'Runtime', value: h, unit: 'h', primary: true, plain: `${h.toFixed(1)} h (${(h / 24).toFixed(2)} days)` }], notes: ['Real capacity falls with high discharge rates and low temperature.'] };
    },
  },
  {
    id: 'power-consumption', name: 'Power consumption (system)', group: 'Power', description: 'Average current of a duty-cycled device: active current for part of the time, sleep current otherwise.', formula: 'I_avg = I_on·D + I_sleep·(1 − D)',
    inputs: [{ key: 'V', label: 'Supply voltage', unit: 'V', def: '3.7' }, { key: 'Ion', label: 'Active current', unit: 'A', def: '120m' }, { key: 'Isl', label: 'Sleep current', unit: 'A', def: '10u' }, { key: 'ton', label: 'Active time per cycle', unit: 's', def: '5' }, { key: 'T', label: 'Cycle period', unit: 's', def: '600' }],
    compute: ({ V, Ion, Isl, ton, T }) => {
      if (!pos(V, T) || !(ton >= 0) || ton > T) return bad('Active time must be between 0 and the period.');
      const D = ton / T, I = Ion * D + Isl * (1 - D);
      return { outputs: [{ label: 'Average current', value: I, unit: 'A', primary: true }, { label: 'Average power', value: I * V, unit: 'W' }, { label: 'Duty cycle', value: D * 100, unit: '%', plain: `${(D * 100).toFixed(3)} %` }, { label: 'Charge per day', value: I * 24 * 1000, unit: 'mAh', plain: `${(I * 24000).toFixed(1)} mAh/day` }] };
    },
  },
  {
    id: 'energy', name: 'Energy consumption & cost', group: 'Power', description: 'Energy over time and its cost at a tariff.', formula: 'E = P · t',
    inputs: [{ key: 'P', label: 'Power', unit: 'W', def: '60' }, { key: 'h', label: 'Hours per day', unit: 'h', def: '8' }, { key: 'd', label: 'Days', unit: '', def: '30' }, { key: 'rate', label: 'Tariff (per kWh)', unit: '', def: '8' }],
    compute: ({ P, h, d, rate }) => {
      if (!(P >= 0 && h >= 0 && d >= 0)) return bad('Enter non-negative values.');
      const kwh = (P * h * d) / 1000;
      return { outputs: [{ label: 'Energy', value: kwh, unit: 'kWh', primary: true, plain: `${kwh.toFixed(2)} kWh` }, { label: 'Cost', value: kwh * (Number.isFinite(rate) ? rate : 0), unit: '', plain: (kwh * (Number.isFinite(rate) ? rate : 0)).toFixed(2) }], notes: ['Cost is in the same currency as the tariff you enter.'] };
    },
  },
  {
    id: 'regulator', name: 'Voltage regulation', group: 'Power', description: 'Linear regulator heat and efficiency vs a switching converter; LM317 output from R1/R2.', formula: 'P_loss = (Vin − Vout)·I · η = Vout/Vin · LM317: Vout = 1.25·(1 + R2/R1)',
    inputs: [{ key: 'Vin', label: 'Input voltage', unit: 'V', def: '12' }, { key: 'Vout', label: 'Output voltage', unit: 'V', def: '5' }, { key: 'I', label: 'Load current', unit: 'A', def: '500m' }, { key: 'eff', label: 'Switcher efficiency', unit: '%', def: '88' }, { key: 'R1', label: 'LM317 R1', unit: 'Ω', def: '240', optional: true }, { key: 'R2', label: 'LM317 R2', unit: 'Ω', def: '720', optional: true }],
    compute: ({ Vin, Vout, I, eff, R1, R2 }) => {
      if (!pos(Vin, Vout, I)) return bad('Enter positive voltages and current.');
      if (Vout >= Vin) return bad('A linear regulator needs Vin above Vout.');
      const loss = (Vin - Vout) * I, e = pos(eff) ? eff / 100 : 0.88;
      const out: CalcOutput[] = [{ label: 'Linear heat', value: loss, unit: 'W', primary: true }, { label: 'Linear efficiency', value: (Vout / Vin) * 100, unit: '%', plain: `${((Vout / Vin) * 100).toFixed(1)} %` }, { label: 'Switcher input current', value: (Vout * I) / (e * Vin), unit: 'A' }, { label: 'Switcher loss', value: Vout * I * (1 / e - 1), unit: 'W' }];
      if (pos(R1) && Number.isFinite(R2)) out.push({ label: 'LM317 output', value: 1.25 * (1 + R2 / R1), unit: 'V' });
      return { outputs: out, notes: [loss > 1 ? 'Over ~1 W a TO-220 linear regulator needs a heatsink; consider a buck converter.' : 'Heat is manageable for a TO-220 package in free air.'] };
    },
  },
  {
    id: 'rc', name: 'RC time constant', group: 'Signals', description: 'Charging time, voltage at time t, and −3 dB cutoff of an RC network.', formula: 'τ = R·C · V(t) = Vs(1 − e^(−t/τ)) · fc = 1/(2πRC)',
    inputs: [{ key: 'R', label: 'Resistance', unit: 'Ω', def: '10k' }, { key: 'C', label: 'Capacitance', unit: 'F', def: '100u' }, { key: 'Vs', label: 'Step voltage', unit: 'V', def: '5' }, { key: 't', label: 'At time', unit: 's', def: '1' }],
    compute: ({ R, C, Vs, t }) => {
      if (!pos(R, C)) return bad('Enter positive R and C.');
      const tau = R * C;
      const outputs: CalcOutput[] = [{ label: 'Time constant τ', value: tau, unit: 's', primary: true }, { label: '5τ (≈99 % charged)', value: 5 * tau, unit: 's' }, { label: 'Cutoff frequency', value: 1 / (2 * Math.PI * tau), unit: 'Hz' }];
      if (Number.isFinite(Vs) && t >= 0) outputs.push({ label: 'V(t) charging', value: Vs * (1 - Math.exp(-t / tau)), unit: 'V' });
      return { outputs };
    },
  },
  {
    id: 'frequency', name: 'Frequency & 555 astable', group: 'Signals', description: 'Period ↔ frequency, and the 555 astable frequency/duty from R1, R2, C.', formula: 'T = 1/f · f₅₅₅ = 1.44 / ((R1 + 2·R2)·C)',
    inputs: [{ key: 'f', label: 'Frequency', unit: 'Hz', def: '1k' }, { key: 'R1', label: '555 R1', unit: 'Ω', def: '1k', optional: true }, { key: 'R2', label: '555 R2', unit: 'Ω', def: '10k', optional: true }, { key: 'C', label: '555 C', unit: 'F', def: '100n', optional: true }],
    compute: ({ f, R1, R2, C }) => {
      if (!pos(f)) return bad('Frequency must be positive.');
      const out: CalcOutput[] = [{ label: 'Period', value: 1 / f, unit: 's', primary: true }, { label: 'Angular frequency', value: 2 * Math.PI * f, unit: 'rad/s' }];
      if (pos(R1, R2, C)) {
        const f5 = 1.44 / ((R1 + 2 * R2) * C);
        out.push({ label: '555 frequency', value: f5, unit: 'Hz' }, { label: '555 duty cycle', value: ((R1 + R2) / (R1 + 2 * R2)) * 100, unit: '%', plain: `${(((R1 + R2) / (R1 + 2 * R2)) * 100).toFixed(1)} %` });
      }
      return { outputs: out };
    },
  },
  {
    id: 'pwm', name: 'PWM duty cycle', group: 'Signals', description: 'Average voltage and the register value for a given duty cycle and resolution (Arduino analogWrite is 8-bit; ESP32 LEDC is configurable).', formula: 'V_avg = D · V_high · value = D · (2ⁿ − 1)',
    inputs: [{ key: 'D', label: 'Duty cycle', unit: '%', def: '40' }, { key: 'V', label: 'High level', unit: 'V', def: '5' }, { key: 'bits', label: 'Resolution', unit: 'bit', def: '8' }, { key: 'f', label: 'PWM frequency', unit: 'Hz', def: '490' }],
    compute: ({ D, V, bits, f }) => {
      if (!(D >= 0 && D <= 100)) return bad('Duty cycle must be 0–100 %.');
      const n = Math.round(bits), max = 2 ** n - 1;
      if (!(n >= 1 && n <= 16)) return bad('Resolution must be 1–16 bits.');
      const out: CalcOutput[] = [{ label: 'Average voltage', value: (D / 100) * V, unit: 'V', primary: true }, { label: 'Register value', value: Math.round((D / 100) * max), unit: '', plain: `${Math.round((D / 100) * max)} / ${max}` }];
      if (pos(f)) out.push({ label: 'High time', value: (D / 100) / f, unit: 's' }, { label: 'Period', value: 1 / f, unit: 's' });
      return { outputs: out };
    },
  },
];

/** Local copy of parseSI to avoid a cycle with the UI layer. */
function parseEng(s: string): number {
  const m = /^([-+]?\d*\.?\d+)([pnuµmkKMG]?)(\d*)(Ω|ohms?|F|H)?$/i.exec(s.trim());
  if (!m) return NaN;
  const P: Record<string, number> = { p: 1e-12, n: 1e-9, u: 1e-6, µ: 1e-6, m: 1e-3, '': 1, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
  const base = m[3] ? Number(`${m[1]}.${m[3]}`) : Number(m[1]);
  return base * (P[m[2]] ?? NaN);
}
