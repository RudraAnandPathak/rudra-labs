/** Research-activity trend engine. Inputs are publication COUNTS per year (OpenAlex aggregates). The labels describe changes in
 * publication volume or share only; they never say that a topic is a breakthrough or that the science is better. */
export function median(a: number[]): number { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
export function mean(a: number[]): number { return a.reduce((s, v) => s + v, 0) / a.length; }

/** Theil–Sen estimator: median of all pairwise slopes; intercept as in scipy.stats.theilslopes (median(y) - slope * median(x)). */
export function theilSen(xs: number[], ys: number[]): { slope: number; intercept: number } {
  const slopes: number[] = [];
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) if (xs[j] !== xs[i]) slopes.push((ys[j] - ys[i]) / (xs[j] - xs[i]));
  const slope = slopes.length ? median(slopes) : 0;
  return { slope, intercept: median(ys) - slope * median(xs) };
}

/** Normal CDF via a high-accuracy erfc (absolute error < 1.2e-7). */
export function normCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.5 * x);
  const erfc = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return z >= 0 ? 1 - 0.5 * erfc : 0.5 * erfc;
}

/** Mann–Kendall trend test against time (Kendall tau-b, tie-corrected normal approximation with continuity correction, two-sided).
 * Time has no ties, so the variance of S only needs the tie correction for the observed series. */
export function mannKendall(ys: number[]): { s: number; tau: number; z: number; p: number; n: number } {
  const n = ys.length; let s = 0;
  for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) s += Math.sign(ys[j] - ys[i]);
  const counts = new Map<number, number>(); for (const v of ys) counts.set(v, (counts.get(v) ?? 0) + 1);
  const ties = [...counts.values()].filter(c => c > 1);
  const n0 = (n * (n - 1)) / 2, n1 = ties.reduce((a, t) => a + (t * (t - 1)) / 2, 0);
  const tau = n0 - n1 > 0 ? s / Math.sqrt(n0 * (n0 - n1)) : 0;
  const variance = (n * (n - 1) * (2 * n + 5) - ties.reduce((a, t) => a + t * (t - 1) * (2 * t + 5), 0)) / 18;
  const z = s === 0 || variance <= 0 ? 0 : (s - Math.sign(s)) / Math.sqrt(variance);
  return { s, tau, z, p: Math.min(1, 2 * (1 - normCdf(Math.abs(z)))), n };
}

export function cagr(first: number, last: number, years: number): number | null {
  if (first <= 0 || last <= 0 || years <= 0) return null;
  return Math.pow(last / first, 1 / years) - 1;
}

export type TrendClass = "rapid growth" | "growing" | "stable" | "declining" | "too small to classify" | "insufficient data";
export interface TrendOptions { minRecentPerYear: number; window: number; alpha: number; rapidRatio: number; growRatio: number; declineRatio: number }
export const DEFAULT_TREND: TrendOptions = { minRecentPerYear: 300, window: 3, alpha: 0.05, rapidRatio: 2, growRatio: 1.25, declineRatio: 0.8 };
export interface TrendResult {
  id: string; name: string; years: number[]; counts: number[]; shares: number[]; baseline: number; recent: number; ratio: number | null;
  shareRatio: number | null; slopeSharePP: number; slopeCount: number; tau: number; p: number; cagrCount: number | null; label: TrendClass; reason: string;
}

/** Classify one topic. `totals` are the discipline's total publications per year (same years, same length), used to remove general growth. */
export function classifyTrend(id: string, name: string, years: number[], counts: number[], totals: number[], opt: TrendOptions = DEFAULT_TREND): TrendResult {
  const n = years.length;
  const shares = counts.map((c, i) => (totals[i] > 0 ? c / totals[i] : 0));
  const w = Math.min(opt.window, Math.floor(n / 2));
  const base = n ? mean(counts.slice(0, w)) : 0, recent = n ? mean(counts.slice(n - w)) : 0;
  const baseShare = n ? mean(shares.slice(0, w)) : 0, recentShare = n ? mean(shares.slice(n - w)) : 0;
  const base0: TrendResult = { id, name, years, counts, shares, baseline: base, recent, ratio: base > 0 ? recent / base : null, shareRatio: baseShare > 0 ? recentShare / baseShare : null,
    slopeSharePP: 0, slopeCount: 0, tau: 0, p: 1, cagrCount: null, label: "insufficient data", reason: "" };
  if (n < 6) return { ...base0, reason: "Fewer than six years of data." };
  const ts = theilSen(years, shares), tc = theilSen(years, counts), mk = mannKendall(shares);
  const res = { ...base0, slopeSharePP: ts.slope * 100, slopeCount: tc.slope, tau: mk.tau, p: mk.p, cagrCount: cagr(Math.max(base, 1), Math.max(recent, 1), n - w) };
  if (recent < opt.minRecentPerYear) return { ...res, label: "too small to classify", reason: `Averages ${Math.round(recent)} works a year recently, below the ${opt.minRecentPerYear} needed for a stable signal.` };
  const r = res.shareRatio ?? (res.ratio ?? 1);
  const sig = mk.p < opt.alpha;
  if (sig && ts.slope > 0 && r >= opt.rapidRatio) return { ...res, label: "rapid growth", reason: `Its share of the discipline's output grew ${r.toFixed(1)}× (Mann–Kendall p = ${fmtP(mk.p)}).` };
  if (sig && ts.slope > 0 && r >= opt.growRatio) return { ...res, label: "growing", reason: `Share of the discipline's output up ${((r - 1) * 100).toFixed(0)}% (p = ${fmtP(mk.p)}).` };
  if (sig && ts.slope < 0 && r <= opt.declineRatio) return { ...res, label: "declining", reason: `Share of the discipline's output down ${((1 - r) * 100).toFixed(0)}% (p = ${fmtP(mk.p)}).` };
  return { ...res, label: "stable", reason: sig ? "A statistically detectable but small change in share." : "No statistically detectable change in share." };
}
export function fmtP(p: number): string { return p < 0.001 ? "< 0.001" : p.toFixed(3); }

/** Relative change in the share of A's works that also carry topics of B between two periods. */
export function connectionChange(counts: Record<string, number>, totalsA: Record<string, number>, early: [number, number], late: [number, number]) {
  const sum = (src: Record<string, number>, [a, b]: [number, number]) => { let s = 0; for (let y = a; y <= b; y++) s += src[String(y)] ?? 0; return s; };
  const e = sum(counts, early) / Math.max(1, sum(totalsA, early)), l = sum(counts, late) / Math.max(1, sum(totalsA, late));
  return { earlyShare: e, lateShare: l, ratio: e > 0 ? l / e : null, ppChange: (l - e) * 100 };
}
