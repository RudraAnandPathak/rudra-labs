/**
 * Time-series engine shared by the browser (Historical Analysis) and Workers.
 * Mirrors pipeline/terrapulse_pipeline/timeseries.py; tests check agreement.
 */
export type Point = [number | string, number];

export function toDecimal(t: number | string): number {
  if (typeof t === "number") return t;
  if (t.includes("-Q")) {
    const [y, q] = t.split("-Q");
    return Number(y) + (Number(q) - 0.5) / 4;
  }
  if (t.length === 10) {
    const d = new Date(t + "T00:00:00Z");
    const start = Date.UTC(d.getUTCFullYear(), 0, 1);
    return d.getUTCFullYear() + ((d.getTime() - start) / 86400000 + 0.5) / 365.25;
  }
  if (t.length === 7) return Number(t.slice(0, 4)) + (Number(t.slice(5, 7)) - 0.5) / 12;
  return Number(t.slice(0, 4));
}

export function yearOf(t: number | string): number {
  return typeof t === "number" ? Math.floor(t) : Number(String(t).slice(0, 4));
}

export interface Trend {
  slope: number; intercept: number; se: number; ci95: [number, number]; pValue: number;
  r2: number; n: number; nEff: number; lag1: number;
}

/** OLS trend with lag-1 autocorrelation-adjusted effective sample size (Santer et al. 2000). */
export function olsTrend(xs: number[], ys: number[]): Trend {
  const n = xs.length;
  if (n < 3) throw new Error("At least 3 observations are required for a trend.");
  const mx = mean(xs), my = mean(ys);
  let sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); }
  if (sxx === 0) throw new Error("Time values are constant.");
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const resid = ys.map((y, i) => y - (intercept + slope * xs[i]));
  const r1 = lag1(resid);
  let nEff = r1 > 0 ? (n * (1 - r1)) / (1 + r1) : n;
  nEff = Math.max(Math.min(nEff, n), 3);
  const sse = resid.reduce((a, e) => a + e * e, 0);
  const s2 = sse / (nEff - 2);
  const se = s2 > 0 ? Math.sqrt(s2 / sxx) : 0;
  const df = Math.max(nEff - 2, 1);
  const t = se > 0 ? slope / se : Infinity;
  const pValue = se > 0 ? 2 * (1 - tCdf(Math.abs(t), df)) : 0;
  const tc = tPpf975(df);
  const ssTot = ys.reduce((a, y) => a + (y - my) ** 2, 0);
  return { slope, intercept, se, ci95: [slope - tc * se, slope + tc * se], pValue, r2: ssTot ? 1 - sse / ssTot : 0, n, nEff, lag1: r1 };
}

/** Centred moving average; null where the full window is not available. */
export function movingAverage(ys: (number | null)[], window: number): (number | null)[] {
  if (window < 1 || !Number.isInteger(window)) throw new Error("Window must be a positive integer.");
  const half = Math.floor(window / 2);
  return ys.map((_, i) => {
    const lo = i - half, hi = lo + window;
    if (lo < 0 || hi > ys.length) return null;
    const seg = ys.slice(lo, hi).filter((v): v is number => v !== null);
    return seg.length === window ? mean(seg) : null;
  });
}

/** Re-express values as anomalies from the mean of a baseline period (inclusive years). */
export function anomalies(points: Point[], baseStart: number, baseEnd: number): Point[] {
  const base = points.filter(([t]) => { const y = yearOf(t); return y >= baseStart && y <= baseEnd; }).map(p => p[1]);
  if (!base.length) throw new Error(`No observations in baseline ${baseStart}–${baseEnd}.`);
  const m = mean(base);
  return points.map(([t, v]) => [t, v - m]);
}

/** Annual means from sub-annual points; years with fewer than `minCount` observations are dropped. */
export function annualMeans(points: Point[], minCount = 1): Point[] {
  const by = new Map<number, number[]>();
  for (const [t, v] of points) { const y = yearOf(t); (by.get(y) ?? by.set(y, []).get(y)!).push(v); }
  return [...by.entries()].filter(([, v]) => v.length >= minCount).sort((a, b) => a[0] - b[0]).map(([y, v]) => [y, mean(v)]);
}

/** Year-over-year differences for annual series. */
export function yearOverYear(points: Point[]): Point[] {
  const out: Point[] = [];
  for (let i = 1; i < points.length; i++) {
    if (yearOf(points[i][0]) - yearOf(points[i - 1][0]) === 1) out.push([points[i][0], points[i][1] - points[i - 1][1]]);
  }
  return out;
}

export interface PeriodComparison {
  a: { start: number; end: number; mean: number; n: number };
  b: { start: number; end: number; mean: number; n: number };
  difference: number; welchT: number; pValue: number;
}

/** Compare the means of two periods with Welch's t-test (assumes independent observations – stated in UI). */
export function comparePeriods(points: Point[], a: [number, number], b: [number, number]): PeriodComparison {
  const sel = ([s, e]: [number, number]) => points.filter(([t]) => { const y = yearOf(t); return y >= s && y <= e; }).map(p => p[1]);
  const xa = sel(a), xb = sel(b);
  if (xa.length < 2 || xb.length < 2) throw new Error("Each period needs at least two observations.");
  const ma = mean(xa), mb = mean(xb), va = variance(xa), vb = variance(xb);
  const se = Math.sqrt(va / xa.length + vb / xb.length);
  const t = se > 0 ? (mb - ma) / se : 0;
  const df = se > 0 ? (va / xa.length + vb / xb.length) ** 2 / ((va / xa.length) ** 2 / (xa.length - 1) + (vb / xb.length) ** 2 / (xb.length - 1)) : 1;
  return {
    a: { start: a[0], end: a[1], mean: ma, n: xa.length }, b: { start: b[0], end: b[1], mean: mb, n: xb.length },
    difference: mb - ma, welchT: t, pValue: se > 0 ? 2 * (1 - tCdf(Math.abs(t), df)) : 1,
  };
}

/** Single change-point detection (Pettitt 1979): returns the most likely shift time and approximate p-value. */
export function pettitt(points: Point[]): { index: number; time: number | string; K: number; pValue: number; before: number; after: number } | null {
  const n = points.length;
  if (n < 8) return null;
  const x = points.map(p => p[1]);
  let best = 0, idx = 0;
  // U_t = Σ_{i≤t} Σ_{j>t} sign(x_i − x_j), via the recurrence U_t = U_{t−1} + Σ_j sign(x_t − x_j). O(n²).
  let U = 0;
  for (let t = 0; t < n - 1; t++) {
    let s = 0;
    for (let j = 0; j < n; j++) s += Math.sign(x[t] - x[j]);
    U += s;
    if (Math.abs(U) > best) { best = Math.abs(U); idx = t; }
  }
  const p = Math.min(1, 2 * Math.exp((-6 * best * best) / (n ** 3 + n ** 2)));
  return { index: idx, time: points[idx][0], K: best, pValue: p, before: mean(x.slice(0, idx + 1)), after: mean(x.slice(idx + 1)) };
}

export function filterRange(points: Point[], start: number, end: number): Point[] {
  return points.filter(([t]) => { const y = yearOf(t); return y >= start && y <= end; });
}

export function mean(a: number[]): number { return a.reduce((s, v) => s + v, 0) / a.length; }
export function variance(a: number[]): number { const m = mean(a); return a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1); }

function lag1(e: number[]): number {
  const m = mean(e);
  let num = 0, den = 0;
  for (let i = 0; i < e.length; i++) { den += (e[i] - m) ** 2; if (i) num += (e[i] - m) * (e[i - 1] - m); }
  return den ? num / den : 0;
}

export function tCdf(t: number, df: number): number {
  const x = df / (df + t * t);
  return 1 - 0.5 * betainc(df / 2, 0.5, x);
}

export function tPpf975(df: number): number {
  let lo = 0, hi = 50;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (tCdf(mid, df) < 0.975) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

function lgamma(z: number): number {
  // Lanczos approximation
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * z))) - lgamma(1 - z);
  z -= 1;
  let a = c[0];
  const t = z + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i] / (z + i);
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

function betainc(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(Math.log(x) * a + Math.log(1 - x) * b + lgamma(a + b) - lgamma(a) - lgamma(b));
  return x < (a + 1) / (a + b + 2) ? (front * cf(a, b, x)) / a : 1 - (front * cf(b, a, 1 - x)) / b;
}

function cf(a: number, b: number, x: number): number {
  const tiny = 1e-30;
  let c = 1, d = 1 - ((a + b) * x) / (a + 1);
  d = 1 / (Math.abs(d) > tiny ? d : tiny);
  let h = d;
  for (let m = 1; m < 300; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d; d = 1 / (Math.abs(d) > tiny ? d : tiny);
    c = 1 + aa / c; c = Math.abs(c) > tiny ? c : tiny; h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d; d = 1 / (Math.abs(d) > tiny ? d : tiny);
    c = 1 + aa / c; c = Math.abs(c) > tiny ? c : tiny;
    const del = d * c; h *= del;
    if (Math.abs(del - 1) < 1e-12) break;
  }
  return h;
}
