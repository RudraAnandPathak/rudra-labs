/** Colour-scale helpers for choropleths. */
export function quantile(sorted: number[], q: number) {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** Colour stops from robust quantiles (2nd–98th percentile) so outliers do not wash out the map. */
export function makeStops(values: number[], ramp: string[], diverging = false): [number, string][] {
  const s = [...values].filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return [[0, ramp[0]], [1, ramp[ramp.length - 1]]];
  if (diverging) {
    const m = Math.max(Math.abs(quantile(s, 0.02)), Math.abs(quantile(s, 0.98))) || 1;
    return ramp.map((c, i) => [-m + (2 * m * i) / (ramp.length - 1), c]);
  }
  const stops: [number, string][] = ramp.map((c, i) => [quantile(s, 0.02 + (0.96 * i) / (ramp.length - 1)), c]);
  for (let i = 1; i < stops.length; i++) if (stops[i][0] <= stops[i - 1][0]) stops[i][0] = stops[i - 1][0] + 1e-9 * (i + 1);
  return stops;
}

