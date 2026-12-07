/** Statistics for the Correlation Lab and comparisons. Pure functions; tested against SciPy reference values. */
import { tCdf } from "./timeseries";

export interface XY { id: string; x: number; y: number }

export function mean(a: number[]) { return a.reduce((s, v) => s + v, 0) / a.length; }
export function sd(a: number[]) { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); }

export function pearson(xs: number[], ys: number[]): { r: number; p: number; n: number } {
  const n = xs.length;
  if (n < 3) throw new Error("At least 3 paired observations are needed.");
  const mx = mean(xs), my = mean(ys);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  if (sxx === 0 || syy === 0) throw new Error("One variable is constant, so correlation is undefined.");
  const r = Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
  const t = r * Math.sqrt((n - 2) / Math.max(1e-15, 1 - r * r));
  return { r, p: Math.abs(r) >= 1 ? 0 : 2 * (1 - tCdf(Math.abs(t), n - 2)), n };
}

/** Average ranks (ties share the mean rank). */
export function ranks(a: number[]): number[] {
  const idx = a.map((v, i) => [v, i] as const).sort((p, q) => p[0] - q[0]);
  const out = new Array<number>(a.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    for (let k = i; k <= j; k++) out[idx[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return out;
}

export function spearman(xs: number[], ys: number[]) { return pearson(ranks(xs), ranks(ys)); }

export interface Regression {
  slope: number; intercept: number; r2: number; seSlope: number; pSlope: number; n: number;
  residuals: number[]; standardized: number[]; leverage: number[]; cooks: number[];
}

/** Simple OLS y = a + b·x with residual diagnostics (standardised residuals, leverage, Cook's distance). */
export function regress(xs: number[], ys: number[]): Regression {
  const n = xs.length;
  if (n < 4) throw new Error("At least 4 observations are needed for regression diagnostics.");
  const mx = mean(xs), my = mean(ys);
  let sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); }
  if (sxx === 0) throw new Error("x is constant.");
  const slope = sxy / sxx, intercept = my - slope * mx;
  const residuals = ys.map((y, i) => y - (intercept + slope * xs[i]));
  const sse = residuals.reduce((s, e) => s + e * e, 0);
  const sst = ys.reduce((s, y) => s + (y - my) ** 2, 0);
  const s2 = sse / (n - 2);
  const seSlope = Math.sqrt(s2 / sxx);
  const t = seSlope > 0 ? slope / seSlope : Infinity;
  const leverage = xs.map(x => 1 / n + (x - mx) ** 2 / sxx);
  const standardized = residuals.map((e, i) => (s2 > 0 ? e / Math.sqrt(s2 * (1 - leverage[i])) : 0));
  const cooks = standardized.map((r, i) => (r * r / 2) * (leverage[i] / (1 - leverage[i])));
  return { slope, intercept, r2: sst ? 1 - sse / sst : 0, seSlope, pSlope: seSlope > 0 ? 2 * (1 - tCdf(Math.abs(t), n - 2)) : 0, n, residuals, standardized, leverage, cooks };
}

export type Transform = "linear" | "log10";
export function transform(v: number, t: Transform): number | null {
  if (t === "linear") return v;
  return v > 0 ? Math.log10(v) : null;
}

/** Interpret |r| using common rule-of-thumb wording; always paired with the caveat in the UI. */
export function strength(r: number): string {
  const a = Math.abs(r);
  const dir = r > 0 ? "positive" : "negative";
  if (a < 0.1) return "negligible";
  if (a < 0.3) return `weak ${dir}`;
  if (a < 0.5) return `moderate ${dir}`;
  if (a < 0.7) return `strong ${dir}`;
  return `very strong ${dir}`;
}

/** Percentage change between two values. */
export function pctChange(a: number, b: number): number | null { return a === 0 ? null : ((b - a) / Math.abs(a)) * 100; }

/** Compound annual growth rate between two points. */
export function cagr(a: number, b: number, years: number): number | null {
  if (a <= 0 || b <= 0 || years <= 0) return null;
  return (Math.pow(b / a, 1 / years) - 1) * 100;
}

/** Serialise rows to RFC 4180 CSV (quotes, commas, newlines escaped; formula-injection guarded). */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    if (v === null || v === undefined) return "";
    let s = String(v);
    // Prevent spreadsheet formula injection. A plain negative number such as "-52.5268" cannot be a formula and must stay numeric.
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s) && !/^-(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map(r => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function latestAtOrBefore(s: [number, number][] | undefined, year: number, maxAge = Infinity): [number, number] | null {
  if (!s?.length) return null;
  for (let i = s.length - 1; i >= 0; i--) if (s[i][0] <= year) return year - s[i][0] <= maxAge ? s[i] : null;
  return null;
}
