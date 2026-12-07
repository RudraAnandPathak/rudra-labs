import { describe, expect, it } from 'vitest';
import type { Circuit, ComponentInstance, Wire } from '../types/project';
import { simulate } from './solver';
import { runErc } from './erc';
import { getDef } from '../registry';

let n = 0;
const part = (type: string, ref: string, props: Record<string, string | number | boolean> = {}): ComponentInstance =>
  ({ id: ref, type, ref, x: 0, y: 0, rotation: 0, props: { ...getDef(type)!.defaults, ...props } });
const w = (a: string, b: string): Wire => {
  const [ai, ap] = a.split('.'); const [bi, bp] = b.split('.');
  return { id: `w${n++}`, from: { inst: ai, pin: ap }, to: { inst: bi, pin: bp } };
};
const volt = (r: ReturnType<typeof simulate>, inst: string, pin: string) => r.netV[r.netlist.netOf(inst, pin)];

describe('DC solver', () => {
  it('solves a voltage divider', () => {
    const c: Circuit = {
      components: [part('dc-supply', 'V1', { voltage: 10 }), part('resistor', 'R1', { resistance: 1000 }), part('resistor', 'R2', { resistance: 3000 }), part('ground', 'G1')],
      wires: [w('V1.+', 'R1.A'), w('R1.B', 'R2.A'), w('R2.B', 'V1.-'), w('V1.-', 'G1.G')],
    };
    const r = simulate(c);
    expect(r.ok).toBe(true);
    expect(volt(r, 'R1', 'B')).toBeCloseTo(7.5, 2);
    expect(r.parts.R1.i).toBeCloseTo(2.5e-3, 5);
  });

  it('computes LED current through a series resistor', () => {
    const c: Circuit = {
      components: [part('dc-supply', 'V1', { voltage: 5 }), part('resistor', 'R1', { resistance: 150 }), part('led', 'D1', { color: 'red' }), part('ground', 'G1')],
      wires: [w('V1.+', 'R1.A'), w('R1.B', 'D1.A'), w('D1.K', 'V1.-'), w('V1.-', 'G1.G')],
    };
    const r = simulate(c);
    // (5 − 2.0) / (150 + 10) = 18.75 mA
    expect(r.parts.D1.i!).toBeCloseTo(0.01875, 4);
    expect(r.parts.D1.state).toBe('conducting');
    expect(r.messages.filter((m) => m.level === 'error')).toHaveLength(0);
  });

  it('flags an LED with no resistor', () => {
    const c: Circuit = {
      components: [part('dc-supply', 'V1', { voltage: 5 }), part('led', 'D1'), part('ground', 'G1')],
      wires: [w('V1.+', 'D1.A'), w('D1.K', 'V1.-'), w('V1.-', 'G1.G')],
    };
    const r = simulate(c);
    expect(r.ok).toBe(false);
    expect(r.messages.some((m) => m.level === 'error' && m.text.includes('D1'))).toBe(true);
  });

  it('keeps a reverse-biased LED off', () => {
    const c: Circuit = {
      components: [part('dc-supply', 'V1', { voltage: 3 }), part('resistor', 'R1'), part('led', 'D1'), part('ground', 'G1')],
      wires: [w('V1.+', 'R1.A'), w('R1.B', 'D1.K'), w('D1.A', 'V1.-'), w('V1.-', 'G1.G')],
    };
    const r = simulate(c);
    expect(r.parts.D1.state).toBe('off');
    expect(Math.abs(r.parts.D1.i!)).toBeLessThan(1e-6);
  });

  it('drives an LED from an Arduino GPIO and checks pin current', () => {
    const c: Circuit = {
      components: [part('arduino-uno-r3', 'U1', { 'gpio:D13': 'HIGH' }), part('resistor', 'R1', { resistance: 220 }), part('led', 'D1')],
      wires: [w('U1.D13', 'R1.A'), w('R1.B', 'D1.A'), w('D1.K', 'U1.GND')],
    };
    const r = simulate(c);
    const i = r.parts.D1.i!;
    expect(i).toBeCloseTo((5 - 2) / (25 + 220 + 10), 4);
    expect(r.messages.filter((m) => m.level !== 'info')).toHaveLength(0);
  });

  it('evaluates logic gates', () => {
    const mk = (a: boolean, b: boolean) => simulate({
      components: [part('logic-input', 'IN1', { high: a }), part('logic-input', 'IN2', { high: b }), part('gate-and', 'U1'), part('ground', 'G1')],
      wires: [w('IN1.OUT', 'U1.A'), w('IN2.OUT', 'U1.B'), w('IN1.GND', 'G1.G'), w('IN2.GND', 'G1.G')],
    }).parts.U1.state;
    expect(mk(true, true)).toBe('HIGH');
    expect(mk(true, false)).toBe('LOW');
  });

  it('regulates with an AMS1117 and detects dropout', () => {
    const run = (vin: number) => simulate({
      components: [part('dc-supply', 'V1', { voltage: vin }), part('ams1117', 'U1'), part('resistor', 'R1', { resistance: 330 }), part('ground', 'G1')],
      wires: [w('V1.+', 'U1.VIN'), w('U1.VOUT', 'R1.A'), w('R1.B', 'G1.G'), w('U1.GND', 'G1.G'), w('V1.-', 'G1.G')],
    });
    expect(volt(run(5), 'U1', 'VOUT')!).toBeCloseTo(3.3, 1);
    const low = run(3.6);
    expect(low.parts.U1.state).toBe('dropout');
    expect(volt(low, 'U1', 'VOUT')!).toBeCloseTo(2.4, 1);
  });

  it('flags over-voltage on a 3.3 V module', () => {
    const r = simulate({
      components: [part('dc-supply', 'V1', { voltage: 5 }), part('nrf24l01', 'M1'), part('ground', 'G1')],
      wires: [w('V1.+', 'M1.VCC'), w('M1.GND', 'G1.G'), w('V1.-', 'G1.G')],
    });
    expect(r.messages.some((m) => m.level === 'error' && m.text.includes('M1'))).toBe(true);
  });
});

describe('Transient', () => {
  it('charges an RC to ≈63 % at one time constant', () => {
    const c: Circuit = {
      components: [part('dc-supply', 'V1', { voltage: 5 }), part('resistor', 'R1', { resistance: 1000 }), part('capacitor', 'C1', { capacitance: 100e-6 }), part('ground', 'G1')],
      wires: [w('V1.+', 'R1.A'), w('R1.B', 'C1.A'), w('C1.B', 'G1.G'), w('V1.-', 'G1.G')],
    };
    const r = simulate(c, { mode: 'transient', tStop: 0.5, dt: 0.0005 });
    const net = r.netlist.netOf('C1', 'A');
    const k = r.trace!.t.findIndex((t) => t >= 0.1 - 1e-9);
    expect(r.trace!.nets[net][k] / 5).toBeGreaterThan(0.61);
    expect(r.trace!.nets[net][k] / 5).toBeLessThan(0.65);
  });
});

describe('ERC', () => {
  it('warns about HC-SR04 ECHO into an ESP32', () => {
    const msgs = runErc({ components: [part('esp32-devkit', 'U1'), part('hc-sr04', 'M1')], wires: [w('M1.ECHO', 'U1.GPIO18'), w('M1.VCC', 'U1.5V'), w('M1.GND', 'U1.GND')] });
    expect(msgs.some((m) => m.text.includes('ECHO'))).toBe(true);
  });
  it('detects shorted rails', () => {
    const msgs = runErc({ components: [part('arduino-uno-r3', 'U1')], wires: [w('U1.5V', 'U1.3V3')] });
    expect(msgs.some((m) => m.level === 'error')).toBe(true);
  });
});

describe('fmt', () => {
  it('keeps integer zeros', async () => {
    const { fmt } = await import('./solver');
    expect(fmt(220, 'Ω')).toBe('220 Ω');
    expect(fmt(0.00099, 'A')).toBe('990 µA');
    expect(fmt(0.0118, 'A')).toBe('11.8 mA');
    expect(fmt(1, 's')).toBe('1 s');
    expect(fmt(10000, 'Ω')).toBe('10 kΩ');
  });
});
