import type { PropValue } from '../types/project';

export type PinKind =
  | 'power' | 'ground' | 'digital' | 'analog' | 'pwm' | 'passive'
  | 'i2c' | 'spi' | 'uart' | 'input' | 'output' | 'nc' | 'control';

export interface PinDef {
  /** Stable id used by wires; unique within the component. */
  id: string;
  /** Label printed on the part. */
  name: string;
  kind: PinKind;
  /** Extra capabilities, e.g. ["ADC1_CH0", "PWM", "Touch"]. */
  functions?: string[];
  /** Side of the symbol body. Auto-laid-out if omitted. */
  side?: 'left' | 'right' | 'top' | 'bottom';
  /** Hardware caveats shown in the Pinout Lab, e.g. "input only", "strapping pin". */
  note?: string;
}

export type SimSupport = 'full' | 'partial' | 'visual';

/** Electrical behaviour used by the MNA solver (src/sim). Pin ids refer to PinDef.id. */
export type SimModel =
  | { kind: 'resistor'; a: string; b: string; prop: string }
  | { kind: 'pot'; a: string; w: string; b: string }
  | { kind: 'ldr'; a: string; b: string }
  | { kind: 'capacitor'; a: string; b: string; prop: string }
  | { kind: 'inductor'; a: string; b: string }
  | { kind: 'vsource'; pos: string; neg: string; prop: string; rInternal?: number }
  | { kind: 'isource'; pos: string; neg: string; prop: string }
  | { kind: 'ground'; pin: string }
  | { kind: 'diode'; a: string; k: string; vf: number; led?: boolean; zener?: number }
  | { kind: 'switch'; a: string; b: string }
  | { kind: 'load'; a: string; b: string; prop: string }
  | { kind: 'voltmeter'; pos: string; neg: string }
  | { kind: 'ammeter'; pos: string; neg: string }
  | { kind: 'logic'; op: 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR' | 'XNOR'; inputs: string[]; out: string; vcc?: string; gnd?: string }
  | { kind: 'logic-input'; out: string; gnd: string }
  | { kind: 'board'; logicV: number; gpioMaxmA: number; gpioAbsMaxmA: number; fiveVTolerant: boolean; rails: Record<string, number>; grounds: string[] }
  | { kind: 'regulator'; vin: string; vout: string; gnd: string; prop: string; dropout: number; maxIn: number; maxmA: number; topology: 'linear' | 'buck' | 'boost' }
  | { kind: 'module-supply'; vcc: string; gnd: string; currentmA: number };

export type SymbolKind =
  | 'resistor' | 'pot' | 'ldr' | 'capacitor' | 'inductor' | 'battery' | 'dcsource' | 'isource'
  | 'ground' | 'diode' | 'led' | 'zener' | 'switch' | 'button' | 'lamp' | 'motor' | 'fuse'
  | 'voltmeter' | 'ammeter' | 'gate' | 'logic-input' | 'npn' | 'nmos' | 'box';

export type Model3D =
  | 'board' | 'module' | 'ic' | 'resistor' | 'capacitor' | 'led' | 'servo' | 'motor'
  | 'display' | 'battery' | 'dome' | 'ultrasonic' | 'cylinder' | 'button' | 'none';

export interface PropSpec {
  key: string;
  label: string;
  unit?: string;
  type: 'number' | 'boolean' | 'select' | 'text';
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
}

export interface ComponentDef {
  id: string;
  name: string;
  category: string;
  description: string;
  pins: PinDef[];
  /** Absolute operating range of the supply pin(s), volts. */
  operatingV?: [number, number];
  electrical: Record<string, string>;
  compatibility: string[];
  simSupport: SimSupport;
  /** Why simulation is partial/visual — shown to the user, never hidden. */
  simNote?: string;
  sim?: SimModel;
  symbol: SymbolKind;
  model3d: Model3D;
  /** Body colour for breadboard view / 3D. */
  color?: string;
  refPrefix: string;
  defaults: Record<string, PropValue>;
  propSpecs: PropSpec[];
  tags: string[];
  /** Manufacturer / part family used to build a datasheet search link. No fabricated URLs. */
  datasheetQuery?: string;
  /** Supply range is for the bare IC; many breakouts add a regulator. Softens the over-voltage check to a caution. */
  regulatedBreakout?: boolean;
  /** Logic-high voltage this part drives onto its output pins (e.g. HC-SR04 ECHO = 5 V). */
  logicOutV?: number;
  /** Logic-level of inputs; if set, a higher-voltage signal into an input pin is flagged. */
  logicInMaxV?: number;
  /** Only set for parts where Claude-authored pin data should be double-checked against the vendor pinout. */
  pinDataNote?: string;
}
