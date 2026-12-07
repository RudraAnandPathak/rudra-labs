import type { ComponentDef, PinDef, PinKind } from './types';

/**
 * Compact pin notation: "VCC:power GND:ground SDA:i2c SCL:i2c OUT:analog:ADC".
 * id[:kind[:function...]] — underscores in ids become spaces in the printed name.
 */
export function P(spec: string, side?: PinDef['side']): PinDef[] {
  return spec.trim().split(/\s+/).map((tok) => {
    const [id, kind = 'digital', ...fn] = tok.split(':');
    return {
      id,
      name: id.replace(/_/g, ' '),
      kind: kind as PinKind,
      functions: fn.length ? fn : undefined,
      side,
    };
  });
}

type Partial2 = Omit<ComponentDef, 'symbol' | 'model3d' | 'refPrefix' | 'defaults' | 'propSpecs' | 'tags' | 'electrical' | 'compatibility' | 'simSupport'> &
  Partial<Pick<ComponentDef, 'symbol' | 'model3d' | 'refPrefix' | 'defaults' | 'propSpecs' | 'tags' | 'electrical' | 'compatibility' | 'simSupport'>>;

/** Defaults for a breakout module / sensor / peripheral. */
export function module(d: Partial2): ComponentDef {
  return {
    symbol: 'box',
    model3d: 'module',
    refPrefix: 'M',
    defaults: {},
    propSpecs: [],
    tags: [],
    electrical: {},
    compatibility: [],
    simSupport: d.sim ? 'partial' : 'visual',
    ...d,
  };
}

/** Assign sides to pins that have none: split evenly left / right. */
export function autoSides(pins: PinDef[]): PinDef[] {
  if (pins.every((p) => p.side)) return pins;
  const half = Math.ceil(pins.length / 2);
  return pins.map((p, i) => (p.side ? p : { ...p, side: pins.length <= 4 ? 'left' : i < half ? 'left' : 'right' }));
}
