/**
 * Forecasting engine. Small, transparent models for short annual series, evaluated honestly:
 * rolling-origin backtests (out of sample), MAE / RMSE / bias / MASE (MAPE only where it is defined), empirical intervals with a measured coverage check,
 * and a benchmark comparison against the naive forecast. Nothing is filled in: a forecast is refused when the data are too short, broken or stale.
 * Forecasts are statistical extrapolations of history, not predictions and not scenario results.
 */
import type { Point } from './types';

export const FORECAST_VERSION = '1.0.0';
export type ModelId = 'naive' | 'mean10' | 'ses' | 'holt' | 'trend15' | 'ar1' | 'ar2' | 'ari1' | 'combo';
export interface ModelDef { id: ModelId; label: string; how: string; minObs: number }
export const MODELS: ModelDef[] = [
  { id: 'naive', label: 'Last value (naive)', how: 'Every future year equals the latest observation.', minObs: 2 },
  { id: 'mean10', label: 'Ten-year average', how: 'Every future year equals the mean of the latest ten observations.', minObs: 5 },
  { id: 'ses', label: 'Exponential smoothing', how: 'Weighted average with geometrically declining weights; the smoothing weight (0.05 to 0.95) is chosen by one-step error inside the training window.', minObs: 8 },
  { id: 'holt', label: 'Damped trend smoothing (Holt)', how: 'Level and trend smoothing with a damped trend (damping 0.8 to 0.98); parameters chosen by one-step error inside the training window.', minObs: 10 },
  { id: 'trend15', label: 'Linear trend (15 years)', how: 'Straight line fitted by least squares to the latest 15 observations and extended.', minObs: 10 },
  { id: 'ar1', label: 'Autoregressive AR(1)', how: 'y(t) = c + phi y(t-1), fitted by least squares on up to 40 observations; forecasts revert toward c/(1-phi).', minObs: 12 },
  { id: 'ar2', label: 'Autoregressive AR(2)', how: 'y(t) = c + phi1 y(t-1) + phi2 y(t-2), least squares; falls back to AR(1) if the fit is explosive.', minObs: 15 },
  { id: 'ari1', label: 'AR(1) on changes (ARIMA(1,1,0))', how: 'AR(1) fitted to year-on-year changes, then summed back to a level. Suited to trending levels.', minObs: 12 },
  { id: 'combo', label: 'Combination (AR(1), ten-year average, Holt)', how: 'Simple average of three forecasts. Averaging often beats picking one model.', minObs: 12 },
];
export const MODEL_BY_ID = Object.fromEntries(MODELS.map((m) => [m.id, m])) as Record<ModelId, ModelDef>;
export type Fitted = (h: number) => number;

// ---------------------------------------------------------------- linear algebra
function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length; const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null; [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
/** Least squares with an intercept column added; returns [intercept, ...coef]. */
export function ols(X: number[][], y: number[], ridge = 0): number[] | null {
  const k = X[0].length + 1; const A = Array.from({ length: k }, () => new Array(k).fill(0)); const b = new Array(k).fill(0);
  for (let i = 0; i < y.length; i++) { const r = [1, ...X[i]]; for (let a = 0; a < k; a++) { b[a] += r[a] * y[i]; for (let c = 0; c < k; c++) A[a][c] += r[a] * r[c]; } }
  for (let a = 1; a < k; a++) A[a][a] += ridge; return solve(A, b);
}
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const tail = <T,>(a: T[], n: number) => a.slice(Math.max(0, a.length - n));

// ---------------------------------------------------------------- models
function sesFit(y: number[]): { level: number; alpha: number } {
  let best = { sse: Infinity, level: y[y.length - 1], alpha: 0.5 };
  for (let a = 0.05; a <= 0.951; a += 0.05) { let l = y[0], sse = 0; for (let t = 1; t < y.length; t++) { sse += (y[t] - l) ** 2; l = l + a * (y[t] - l); } if (sse < best.sse) best = { sse, level: l, alpha: a }; }
  return best;
}
function holtFit(y: number[]): { level: number; trend: number; phi: number } {
  let best = { sse: Infinity, level: y[y.length - 1], trend: 0, phi: 0.9 };
  for (const a of [0.1, 0.2, 0.3, 0.5, 0.7, 0.9]) for (const bt of [0.05, 0.1, 0.2, 0.3]) for (const phi of [0.8, 0.9, 0.98]) {
    let l = y[0], b = y[1] - y[0], sse = 0;
    for (let t = 1; t < y.length; t++) { const f = l + phi * b; sse += (y[t] - f) ** 2; const ln = f + a * (y[t] - f); b = phi * b + bt * (ln - l - phi * b); l = ln; }
    if (sse < best.sse) best = { sse, level: l, trend: b, phi };
  }
  return best;
}
function ar(y: number[], p: 1 | 2): { c: number; phi: number[] } | null {
  const w = tail(y, 40); if (w.length < p + 6) return null; const X: number[][] = [], t: number[] = [];
  for (let i = p; i < w.length; i++) { X.push(p === 1 ? [w[i - 1]] : [w[i - 1], w[i - 2]]); t.push(w[i]); }
  const b = ols(X, t); if (!b) return null; return { c: b[0], phi: b.slice(1) };
}
const stable = (phi: number[]) => (phi.length === 1 ? Math.abs(phi[0]) < 0.999 : phi[0] + phi[1] < 0.999 && phi[1] - phi[0] < 0.999 && Math.abs(phi[1]) < 0.999);
function arPath(y: number[], p: 1 | 2): Fitted | null {
  const f = ar(y, p); if (!f || !stable(f.phi)) return p === 2 ? arPath(y, 1) : null; const last = y.slice(-2);
  return (h) => { let a = last[last.length - 1], b = last[last.length - 2] ?? a; let out = a; for (let k = 0; k < h; k++) { out = f.c + f.phi[0] * a + (f.phi.length > 1 ? f.phi[1] * b : 0); b = a; a = out; } return out; };
}
/** Fit one model to `y` (consecutive annual values, oldest first). Returns null when the model cannot be fitted. */
export function fitModel(id: ModelId, y: number[]): Fitted | null {
  if (y.length < MODEL_BY_ID[id].minObs || y.some((v) => !Number.isFinite(v))) return null;
  const last = y[y.length - 1];
  switch (id) {
    case 'naive': return () => last;
    case 'mean10': { const m = mean(tail(y, 10)); return () => m; }
    case 'ses': { const f = sesFit(y); return () => f.level; }
    case 'holt': { const f = holtFit(y); return (h) => { let s = 0, d = 1; for (let k = 1; k <= h; k++) { d *= f.phi; s += d; } return f.level + s * f.trend; }; }
    case 'trend15': { const w = tail(y, 15); const b = ols(w.map((_, i) => [i]), w); if (!b) return null; return (h) => b[0] + b[1] * (w.length - 1 + h); }
    case 'ar1': return arPath(y, 1);
    case 'ar2': return arPath(y, 2);
    case 'ari1': { const d = y.slice(1).map((v, i) => v - y[i]); const f = arPath(d, 1); if (!f) return null; return (h) => { let s = last; for (let k = 1; k <= h; k++) s += f(k); return s; }; }
    case 'combo': { const fs = (['ar1', 'mean10', 'holt'] as ModelId[]).map((m) => fitModel(m, y)); if (fs.some((f) => !f)) return null; return (h) => mean(fs.map((f) => (f as Fitted)(h))); }
  }
}

// ---------------------------------------------------------------- data preparation
export interface Run { years: number[]; y: number[] }
/** The latest unbroken run of consecutive years. Gaps are never bridged. */
export function lastRun(pts: Point[] | undefined): Run | null {
  if (!pts || !pts.length) return null; const s = [...pts].sort((a, b) => a[0] - b[0]); let i = s.length - 1;
  while (i > 0 && s[i][0] - s[i - 1][0] === 1) i--; const r = s.slice(i); return { years: r.map((p) => p[0]), y: r.map((p) => p[1]) };
}

// ---------------------------------------------------------------- backtesting and metrics
export interface BacktestRecord { origin: number; h: number; forecast: number; actual: number; error: number }
/** Rolling-origin (expanding window) out-of-sample test: fit on data up to the origin year only, forecast 1..H years ahead, compare with what happened. */
export function backtest(run: Run, id: ModelId, H: number, minTrain = 15): BacktestRecord[] {
  const out: BacktestRecord[] = []; const n = run.y.length;
  for (let o = Math.max(minTrain, MODEL_BY_ID[id].minObs) - 1; o < n - 1; o++) {
    const f = fitModel(id, run.y.slice(0, o + 1)); if (!f) continue;
    for (let h = 1; h <= H && o + h < n; h++) { const fc = f(h), a = run.y[o + h]; out.push({ origin: run.years[o], h, forecast: fc, actual: a, error: a - fc }); }
  }
  return out;
}
export interface Metrics { n: number; mae: number; rmse: number; bias: number; mase: number | null; mape: number | null; mapeNote?: string }
/** MASE scales by the in-sample mean absolute one-step change (the naive method's error). MAPE is reported only if no actual is near zero; otherwise it is undefined. */
export function metrics(recs: BacktestRecord[], y: number[]): Metrics | null {
  if (!recs.length) return null; const e = recs.map((r) => r.error); const n = e.length;
  const mae = mean(e.map(Math.abs)), rmse = Math.sqrt(mean(e.map((v) => v * v))), bias = mean(e);
  const scale = y.length > 1 ? mean(y.slice(1).map((v, i) => Math.abs(v - y[i]))) : 0;
  const acts = recs.map((r) => Math.abs(r.actual)); const sm = mean(acts); const near0 = Math.min(...acts) < Math.max(0.1 * sm, 1e-9);
  return { n, mae, rmse, bias, mase: scale > 0 ? mae / scale : null, mape: near0 ? null : mean(recs.map((r) => Math.abs(r.error / r.actual))) * 100, mapeNote: near0 ? 'Undefined: some actual values are zero or close to zero.' : undefined };
}
export const quantile = (a: number[], p: number): number => { const s = [...a].sort((x, y) => x - y); if (!s.length) return NaN; const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
export const MIN_INTERVAL_ERRORS = 15;
export interface Interval { lower: number; upper: number; level: number; basis: string; n: number }
/** Empirical interval from past out-of-sample errors at the same horizon. Not offered when there are too few errors to say anything. */
export function intervalFrom(forecast: number, errors: number[], level = 0.8, basis = 'own backtest errors'): Interval | null {
  if (errors.length < MIN_INTERVAL_ERRORS) return null; const a = (1 - level) / 2;
  return { lower: forecast + quantile(errors, a), upper: forecast + quantile(errors, 1 - a), level, basis, n: errors.length };
}
/** Honest coverage check: for each backtest record, build the interval from errors of EARLIER origins only and count how often the actual value fell inside. */
export function coverage(recs: BacktestRecord[], h: number, level = 0.8): { n: number; coverage: number } | null {
  const r = recs.filter((x) => x.h === h).sort((a, b) => a.origin - b.origin); let hit = 0, n = 0;
  for (let i = 0; i < r.length; i++) { const prior = r.slice(0, i).filter((p) => p.origin + h <= r[i].origin + 0).map((p) => p.error); const iv = intervalFrom(r[i].forecast, prior, level); if (!iv) continue; n++; if (r[i].actual >= iv.lower && r[i].actual <= iv.upper) hit++; }
  return n >= 10 ? { n, coverage: hit / n } : null;
}

// ---------------------------------------------------------------- full series forecast
export interface SeriesSpec { minObs: number; H: number; minTrain: number; maxStaleYears: number }
export const SPECS = {
  growth: { minObs: 25, H: 3, minTrain: 15, maxStaleYears: 2 }, inflation: { minObs: 25, H: 3, minTrain: 15, maxStaleYears: 2 },
  unemployment: { minObs: 20, H: 3, minTrain: 12, maxStaleYears: 2 }, trade: { minObs: 18, H: 3, minTrain: 10, maxStaleYears: 2 },
} as const satisfies Record<string, SeriesSpec>;
export type Target = keyof typeof SPECS;
export interface ModelResult { id: ModelId; path: number[]; backtest: BacktestRecord[]; byHorizon: (Metrics | null)[]; intervals: (Interval | null)[]; coverage: ({ n: number; coverage: number } | null)[]; stability: number[] }
export interface SeriesForecast {
  version: string; target: Target; lastYear: number; years: number[]; run: Run; H: number;
  models: ModelResult[]; selected: ModelId; selectedBasis: string; benchmark: { id: ModelId; rmse1: number | null; selectedRmse1: number | null; beatsBenchmark: boolean | null };
  warnings: string[];
}
export type Refusal = { refused: true; reason: string };
export interface PooledEval { best?: ModelId; errors?: Partial<Record<string, Partial<Record<ModelId, number[]>>>>; q?: Record<string, { lo: number; hi: number; n: number }> }

/** Forecast one series with every model, evaluate each out of sample, and choose one. `refYear` is the latest year most countries report (for the staleness test). */
export function forecastSeries(pts: Point[] | undefined, target: Target, refYear: number, pooled?: PooledEval, transform?: { to: (v: number) => number; from: (v: number) => number }): SeriesForecast | Refusal {
  const spec = SPECS[target]; const raw = lastRun(pts); if (!raw) return { refused: true, reason: 'No observations in the platform data.' };
  if (raw.y.length < spec.minObs) return { refused: true, reason: `Only ${raw.y.length} consecutive annual observations up to ${raw.years[raw.years.length - 1]}; at least ${spec.minObs} are needed. Gaps in the data are not filled.` };
  const lastYear = raw.years[raw.years.length - 1]; if (refYear - lastYear > spec.maxStaleYears) return { refused: true, reason: `The latest observation is for ${lastYear}, more than ${spec.maxStaleYears} years before the latest year most countries report (${refYear}).` };
  const run: Run = transform ? { years: raw.years, y: raw.y.map(transform.to) } : raw; const warnings: string[] = [];
  const models: ModelResult[] = [];
  for (const m of MODELS) {
    const f = fitModel(m.id, run.y); if (!f) continue; const bt = backtest(run, m.id, spec.H, spec.minTrain); if (!bt.length) continue;
    const full = (h: number) => f(h); const path = Array.from({ length: spec.H }, (_, i) => full(i + 1));
    const byHorizon = Array.from({ length: spec.H }, (_, i) => metrics(bt.filter((r) => r.h === i + 1), run.y));
    const intervals = path.map((p, i) => intervalFrom(p, bt.filter((r) => r.h === i + 1).map((r) => r.error)) ?? (pooled?.q?.[String(i + 1)] && m.id === pooled.best ? { lower: p + pooled.q[String(i + 1)].lo, upper: p + pooled.q[String(i + 1)].hi, level: 0.8, basis: 'pooled backtest errors across countries', n: pooled.q[String(i + 1)].n } : null));
    const cov = Array.from({ length: spec.H }, (_, i) => coverage(bt, i + 1));
    const prev = fitModel(m.id, run.y.slice(0, -1)); const stability = prev ? path.map((p, i) => p - prev(i + 2)) : [];
    models.push({ id: m.id, path, backtest: bt, byHorizon, intervals, coverage: cov, stability });
  }
  if (!models.length) return { refused: true, reason: 'No model could be fitted and tested on this series.' };
  const rm = (id: ModelId) => models.find((x) => x.id === id)?.byHorizon[0]?.rmse ?? null;
  const own = [...models].sort((a, b) => avgRmse(a) - avgRmse(b))[0];
  const pooledBest = pooled?.best; const pickPooled = pooledBest && models.find((m) => m.id === pooledBest);
  const selected = pickPooled ? pooledBest! : own.id;
  const selectedBasis = pickPooled ? 'Chosen from out-of-sample errors pooled across all countries (more reliable than one country\'s short history); this country\'s own ranking is shown beside it.' : 'Chosen from this country\'s own out-of-sample errors only; with few test years this choice is uncertain.';
  const bench = (['naive', 'mean10'] as ModelId[]).filter((id) => rm(id) !== null).sort((a, b) => (rm(a) as number) - (rm(b) as number))[0] ?? 'naive';
  const sr = rm(selected), br = rm(bench);
  if (sr !== null && br !== null && sr >= br && selected !== bench) warnings.push(`The selected model did not beat the simple ${MODEL_BY_ID[bench].label.toLowerCase()} benchmark for one-year-ahead errors in this country's history.`);
  if (target === 'inflation' && Math.max(...raw.y.slice(-10).map(Math.abs)) > 50) warnings.push('Inflation exceeded 50% within the last ten years; extrapolation is unreliable in high-inflation regimes.');
  warnings.push('Forecasts extrapolate past patterns. They cannot anticipate shocks such as pandemics, wars, crises or policy changes, and they are not predictions.');
  const sm = models.find((x) => x.id === selected)!; if (sm.coverage[0] && sm.coverage[0].coverage < 0.7) warnings.push(`The 80% interval contained the outcome only ${(sm.coverage[0].coverage * 100).toFixed(0)}% of the time one year ahead in earlier years, so treat it as too narrow.`);
  const backward = transform;
  const out: SeriesForecast = { version: FORECAST_VERSION, target, lastYear, years: Array.from({ length: spec.H }, (_, i) => lastYear + i + 1), run: raw, H: spec.H, models, selected, selectedBasis, benchmark: { id: bench, rmse1: br, selectedRmse1: sr, beatsBenchmark: sr !== null && br !== null ? sr < br : null }, warnings };
  void backward; return out;
}
const avgRmse = (m: ModelResult) => { const v = m.byHorizon.filter((x): x is Metrics => !!x).map((x) => x.mae); /* MAE: robust to the occasional huge miss */ return v.length ? mean(v) : Infinity; };
/** Forecast in transformed space (for example log) back to levels. Intervals map through the same function; they are exact for monotone transforms. */
export const toLevel = (f: SeriesForecast, from: (v: number) => number, id: ModelId = f.selected) => { const m = f.models.find((x) => x.id === id)!; return { path: m.path.map(from), intervals: m.intervals.map((i) => (i ? { ...i, lower: from(i.lower), upper: from(i.upper) } : null)) }; };

/** Pooled evaluation over many series: aggregate out-of-sample errors by model and horizon and pick the best model. Used to build `evaluation.json` at build time. */
export function evaluatePool(list: { id: string; pts: Point[] | undefined }[], target: Target, refYear: number, transform?: { to: (v: number) => number }): { n: number; models: Record<string, { h: number; n: number; mae: number; rmse: number; mase: number | null; bias: number; recent?: { n: number; rmse: number } }[]>; best: ModelId; errors: Record<string, Partial<Record<ModelId, number[]>>> } {
  const spec = SPECS[target]; const acc: Record<string, { errs: number[][]; recent: number[][]; mase: number[][] }> = {}; let count = 0; const errors: Record<string, Partial<Record<ModelId, number[]>>> = {};
  for (const s of list) {
    const raw = lastRun(s.pts); if (!raw || raw.y.length < spec.minObs || refYear - raw.years[raw.years.length - 1] > spec.maxStaleYears) continue;
    const run: Run = transform ? { years: raw.years, y: raw.y.map(transform.to) } : raw; count++;
    for (const m of MODELS) {
      const bt = backtest(run, m.id, spec.H, spec.minTrain); if (!bt.length) continue; const a = (acc[m.id] ??= { errs: Array.from({ length: spec.H }, () => []), recent: Array.from({ length: spec.H }, () => []), mase: Array.from({ length: spec.H }, () => []) });
      for (let h = 1; h <= spec.H; h++) { const r = bt.filter((x) => x.h === h); r.forEach((x) => { a.errs[h - 1].push(x.error); if (x.origin + h >= 2005) a.recent[h - 1].push(x.error); }); const mt = metrics(r, run.y); if (mt?.mase != null) a.mase[h - 1].push(mt.mase); ((errors[String(h)] ??= {})[m.id] ??= []).push(...r.map((x) => x.error)); }
    }
  }
  const models: Record<string, { h: number; n: number; mae: number; rmse: number; mase: number | null; bias: number; recent?: { n: number; rmse: number } }[]> = {};
  for (const [id, a] of Object.entries(acc)) models[id] = a.errs.map((e, i) => ({ h: i + 1, n: e.length, mae: mean(e.map(Math.abs)), rmse: Math.sqrt(mean(e.map((v) => v * v))), bias: mean(e), mase: a.mase[i].length ? mean(a.mase[i]) : null, recent: a.recent[i].length ? { n: a.recent[i].length, rmse: Math.sqrt(mean(a.recent[i].map((v) => v * v))) } : undefined }));
  // Selection criterion: mean MASE over horizons (scale-free, so hyperinflation or large economies cannot dominate); RMSE is still reported.
  const score = (r: { mase: number | null; mae: number }[]) => mean(r.map((x) => x.mase ?? Infinity));
  const best = Object.entries(models).sort((a, b) => score(a[1]) - score(b[1]))[0][0] as ModelId;
  return { n: count, models, best, errors };
}
