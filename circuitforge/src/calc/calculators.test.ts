import { describe, expect, it } from 'vitest';
import { calculators } from './calculators';
import { parseSI, nextStandard, formatSI } from './units';

const calc = (id: string, raw: Record<string, string>) => {
  const c = calculators.find((x) => x.id === id)!;
  const all = Object.fromEntries(c.inputs.map((i) => [i.key, raw[i.key] ?? i.def]));
  const v = Object.fromEntries(Object.entries(all).map(([k, s]) => [k, parseSI(s)]));
  return c.compute(v, all);
};
const primary = (r: ReturnType<typeof calc>) => r.outputs.find((o) => o.primary)!.value;

describe('units', () => {
  it('parses engineering notation', () => {
    expect(parseSI('4.7k')).toBeCloseTo(4700);
    expect(parseSI('4k7')).toBeCloseTo(4700);
    expect(parseSI('100n')).toBeCloseTo(1e-7);
    expect(parseSI('2.2uF')).toBeCloseTo(2.2e-6);
    expect(parseSI('1M')).toBe(1e6);
    expect(parseSI('15mA')).toBeCloseTo(0.015);
    expect(parseSI('abc')).toBeNaN();
    expect(parseSI('')).toBeNaN();
  });
  it('rounds up to E24', () => {
    expect(nextStandard(200)).toBe(200);
    expect(nextStandard(205)).toBe(220);
    expect(nextStandard(1001)).toBe(1100);
  });
  it('formats SI', () => { expect(formatSI(0.0155, 'A')).toBe('15.5 mA'); });
});

describe('calculators', () => {
  it('all 16 exist', () => expect(calculators).toHaveLength(16));
  it("Ohm's law solves the missing value", () => {
    expect(primary(calc('ohms-law', { V: '5', I: '', R: '220' }))).toBeCloseTo(5 / 220);
    expect(primary(calc('ohms-law', { V: '', I: '0.02', R: '250' }))).toBeCloseTo(5);
    expect(calc('ohms-law', { V: '5', I: '1', R: '5' }).error).toBeTruthy();
  });
  it('LED resistor', () => {
    const r = calc('led-resistor', { Vs: '5', Vf: '2', I: '15m', n: '1' });
    expect(r.outputs[0].value).toBeCloseTo(200);
    expect(primary(r)).toBe(200);
    expect(calc('led-resistor', { Vs: '3', Vf: '3.2' }).error).toBeTruthy();
  });
  it('voltage divider with and without load', () => {
    expect(primary(calc('voltage-divider', { Vin: '5', R1: '1k', R2: '2k', RL: '' }))).toBeCloseTo(3.3333, 3);
    expect(primary(calc('voltage-divider', { Vin: '5', R1: '1k', R2: '2k', RL: '2k' }))).toBeCloseTo(2.5, 3);
  });
  it('resistor networks', () => {
    expect(primary(calc('series-resistance', { list: '220, 1k, 4k7' }))).toBeCloseTo(5920);
    expect(primary(calc('parallel-resistance', { list: '1k, 1k' }))).toBeCloseTo(500);
  });
  it('colour code 10 kΩ', () => expect(primary(calc('resistance', { b1: 'brown', b2: 'black', b3: 'orange', b4: 'gold' }))).toBe(10000));
  it('RC', () => {
    const r = calc('rc', { R: '10k', C: '100u', Vs: '5', t: '1' });
    expect(primary(r)).toBeCloseTo(1);
    expect(r.outputs.find((o) => o.label.startsWith('V(t)'))!.value).toBeCloseTo(5 * (1 - Math.exp(-1)));
  });
  it('capacitor energy & combos', () => {
    const r = calc('capacitor', { C: '100u', V: '10', list: '10u, 10u' });
    expect(primary(r)).toBeCloseTo(0.005);
    expect(r.outputs.find((o) => o.label === 'Series total')!.value).toBeCloseTo(5e-6);
  });
  it('PWM 8-bit', () => {
    const r = calc('pwm', { D: '50', V: '5', bits: '8', f: '490' });
    expect(primary(r)).toBeCloseTo(2.5);
    expect(r.outputs[1].plain).toBe('128 / 255');
  });
  it('555', () => {
    const r = calc('frequency', { f: '1k', R1: '1k', R2: '10k', C: '100n' });
    expect(r.outputs.find((o) => o.label === '555 frequency')!.value).toBeCloseTo(1.44 / (21000 * 1e-7));
  });
  it('battery and duty-cycled power', () => {
    expect(primary(calc('battery', { C: '2000', I: '100', k: '80' }))).toBeCloseTo(16);
    expect(primary(calc('power-consumption', { V: '3.7', Ion: '0.1', Isl: '0', ton: '6', T: '600' }))).toBeCloseTo(0.001);
  });
  it('regulator heat', () => expect(primary(calc('regulator', { Vin: '12', Vout: '5', I: '0.5' }))).toBeCloseTo(3.5));
});
