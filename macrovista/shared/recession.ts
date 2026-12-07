/**
 * Experimental contraction-risk model. Target: real GDP growth below zero NEXT year (annual data; this is not the NBER/ CEPR "recession" definition).
 * Logistic regression on a cross-country panel, trained on early years and tested on later years it never saw. Reports discrimination (AUC), calibration,
 * Brier score against the base rate, and false-positive / false-negative rates. Never a certainty: shocks like 2009 and 2020 are mostly unforecastable from these inputs.
 */
import type { Point } from './types';
export const RECESSION_VERSION = '1.0.0';
export const FEATURES = ['Growth this year', 'Growth last year', 'Inflation (capped at 50%)', 'Current account balance, % of GDP'] as const;
export type SeriesMap = Record<string, Point[] | undefined>;
export interface Row { iso: string; year: number; x: number[]; y: 0 | 1 }
const val = (pts: Point[] | undefined) => { const m = new Map<number, number>(); (pts ?? []).forEach(([y, v]) => m.set(y, v)); return m; };
export function featuresAt(g: Map<number, number>, i: Map<number, number>, c: Map<number, number>, year: number): number[] | null {
  const a = g.get(year), b = g.get(year - 1), inf = i.get(year), ca = c.get(year);
  if ([a, b, inf, ca].some((v) => v === undefined || !Number.isFinite(v as number))) return null;
  return [a as number, b as number, Math.max(-5, Math.min(50, inf as number)), ca as number];
}
export function buildPanel(isos: string[], growth: SeriesMap, infl: SeriesMap, cab: SeriesMap): Row[] {
  const rows: Row[] = [];
  for (const iso of isos) { const g = val(growth[iso]), i = val(infl[iso]), c = val(cab[iso]); for (const [yr] of g) { const nx = g.get(yr + 1); if (nx === undefined) continue; const x = featuresAt(g, i, c, yr); if (x) rows.push({ iso, year: yr, x, y: nx < 0 ? 1 : 0 }); } }
  return rows;
}
export interface Model { mu: number[]; sd: number[]; w: number[]; b: number }
const sig = (z: number) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
export function predict(m: Model, x: number[]): number { let z = m.b; for (let k = 0; k < x.length; k++) z += m.w[k] * ((x[k] - m.mu[k]) / m.sd[k]); return sig(z); }
/** Ridge-regularised logistic regression by gradient descent on standardised features. */
export function fitLogit(rows: Row[], l2 = 1, iters = 800, lr = 0.5): Model {
  const d = rows[0].x.length, n = rows.length; const mu = new Array(d).fill(0), sd = new Array(d).fill(0);
  rows.forEach((r) => r.x.forEach((v, k) => (mu[k] += v / n))); rows.forEach((r) => r.x.forEach((v, k) => (sd[k] += (v - mu[k]) ** 2 / n))); for (let k = 0; k < d; k++) sd[k] = Math.sqrt(sd[k]) || 1;
  const Z = rows.map((r) => r.x.map((v, k) => (v - mu[k]) / sd[k])); const w = new Array(d).fill(0); let b = Math.log((rows.filter((r) => r.y).length + 1) / (rows.filter((r) => !r.y).length + 1));
  for (let it = 0; it < iters; it++) { const gw = new Array(d).fill(0); let gb = 0; for (let i = 0; i < n; i++) { let z = b; for (let k = 0; k < d; k++) z += w[k] * Z[i][k]; const e = sig(z) - rows[i].y; gb += e; for (let k = 0; k < d; k++) gw[k] += e * Z[i][k]; } b -= (lr * gb) / n; for (let k = 0; k < d; k++) w[k] -= lr * (gw[k] / n + (l2 * w[k]) / n); }
  return { mu, sd, w, b };
}
export const auc = (p: number[], y: number[]): number | null => { const pos = p.filter((_, i) => y[i]), neg = p.filter((_, i) => !y[i]); if (!pos.length || !neg.length) return null; let s = 0; for (const a of pos) for (const c of neg) s += a > c ? 1 : a === c ? 0.5 : 0; return s / (pos.length * neg.length); };
export interface Evaluation { split: number; nTrain: number; nTest: number; baseRateTrain: number; baseRateTest: number; auc: number | null; brier: number; brierBase: number; threshold: number; fpr: number | null; fnr: number | null; precision: number | null; calibration: { lo: number; hi: number; n: number; predicted: number; observed: number }[]; weights: { feature: string; weight: number }[] }
export function evaluate(rows: Row[], split = 2005, l2 = 1): { model: Model; ev: Evaluation } | null {
  const tr = rows.filter((r) => r.year + 1 <= split), te = rows.filter((r) => r.year > split); if (tr.length < 500 || te.length < 500 || tr.filter((r) => r.y).length < 30) return null;
  const model = fitLogit(tr, l2); const p = te.map((r) => predict(model, r.x)), y: number[] = te.map((r) => r.y); const bt = tr.filter((r) => r.y).length / tr.length, be = y.filter((v) => v === 1).length / y.length;
  const brier = p.reduce((s, v, i) => s + (v - y[i]) ** 2, 0) / p.length, brierBase = y.reduce((s, v) => s + (bt - v) ** 2, 0) / y.length;
  const th = 0.25; let tp = 0, fp = 0, tn = 0, fn = 0; p.forEach((v, i) => { const pr = v >= th; if (pr && y[i]) tp++; else if (pr) fp++; else if (y[i]) fn++; else tn++; });
  const bins = [0, 0.1, 0.2, 0.3, 0.5, 1.0001]; const calibration = bins.slice(0, -1).map((lo, k) => { const hi = bins[k + 1]; const idx = p.map((v, i) => (v >= lo && v < hi ? i : -1)).filter((i) => i >= 0); return { lo, hi: Math.min(hi, 1), n: idx.length, predicted: idx.length ? idx.reduce((s, i) => s + p[i], 0) / idx.length : 0, observed: idx.length ? idx.reduce((s, i) => s + y[i], 0) / idx.length : 0 }; });
  return { model, ev: { split, nTrain: tr.length, nTest: te.length, baseRateTrain: bt, baseRateTest: be, auc: auc(p, y), brier, brierBase, threshold: th, fpr: fp + tn ? fp / (fp + tn) : null, fnr: fn + tp ? fn / (fn + tp) : null, precision: tp + fp ? tp / (tp + fp) : null, calibration, weights: FEATURES.map((f, k) => ({ feature: f, weight: model.w[k] })) } };
}
/** Probability for one country, or null when any input is missing for the latest year (no probability is invented). */
export function countryProbability(m: Model, g: Point[] | undefined, i: Point[] | undefined, c: Point[] | undefined, refYear: number) {
  const gm = val(g); const yr = [...gm.keys()].sort((a, b) => b - a)[0]; if (yr === undefined || refYear - yr > 1) return null; const x = featuresAt(gm, val(i), val(c), yr); return x ? { year: yr, p: predict(m, x), inputs: x } : null;
}
