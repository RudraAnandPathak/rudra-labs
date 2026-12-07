const PREFIX: Record<string, number> = { p: 1e-12, n: 1e-9, u: 1e-6, µ: 1e-6, m: 1e-3, '': 1, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };

/**
 * Parse engineering notation: "4.7k", "100n", "2.2uF", "1M", "0.5", "3e-3", "4k7" (→ 4700).
 * Returns NaN when the text is not a number.
 */
export function parseSI(text: string): number {
  const t = text.trim().replace(/\s+/g, '').replace(/(Ω|ohms?|Hz|[VAFHWs])$/i, '');
  if (!t) return NaN;
  const rkm = /^(\d+)([pnuµmkKMG])(\d+)$/.exec(t); // 4k7 style
  if (rkm) return Number(`${rkm[1]}.${rkm[3]}`) * PREFIX[rkm[2]];
  const m = /^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)([pnuµmkKMG]?)$/i.exec(t);
  if (!m) return NaN;
  return Number(m[1]) * (PREFIX[m[2]] ?? NaN);
}

export function formatSI(v: number, unit = '', digits = 4): string {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return `0 ${unit}`.trim();
  const a = Math.abs(v);
  const steps: [number, string][] = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  for (const [m, p] of steps) if (a >= m * 0.99995) return `${Number((v / m).toPrecision(digits))} ${p}${unit}`.trim();
  return `${v.toExponential(2)} ${unit}`.trim();
}

/** E-series preferred values (one decade). */
export const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
export const E24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];

/** Smallest E-series value ≥ v (round up keeps LED current at or below target). */
export function nextStandard(v: number, series = E24): number {
  if (!(v > 0)) return NaN;
  const dec = Math.pow(10, Math.floor(Math.log10(v)));
  for (const s of series) { const c = Number((s * dec).toPrecision(3)); if (c >= v * 0.9999) return c; }
  return Number((series[0] * dec * 10).toPrecision(3));
}
