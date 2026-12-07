import { latestAtOrBefore, pearson, regress, spearman, transform, type Regression, type Transform } from "./shared/stats";
import type { Indicator } from "./shared/types";

export interface Pair { iso: string; x: number; y: number; rawX: number; rawY: number; yearX: number; yearY: number }
export interface PairOptions { year: number; maxAge: number; tx: Transform; ty: Transform; maxGap?: number }

/** Pair each country's latest X and Y values within the window. Countries are dropped (and counted) when either value is missing,
 *  when a log transform meets a non-positive value, or when the two years are more than maxGap apart. */
export function buildPairs(X: Indicator, Y: Indicator, isos: string[], o: PairOptions): { pairs: Pair[]; dropped: { missing: number; nonPositive: number; yearGap: number } } {
  const pairs: Pair[] = [];
  const dropped = { missing: 0, nonPositive: 0, yearGap: 0 };
  for (const iso of isos) {
    const px = latestAtOrBefore(X.data[iso], o.year, o.maxAge), py = latestAtOrBefore(Y.data[iso], o.year, o.maxAge);
    if (!px || !py) { dropped.missing++; continue; }
    if (o.maxGap !== undefined && Math.abs(px[0] - py[0]) > o.maxGap) { dropped.yearGap++; continue; }
    const x = transform(px[1], o.tx), y = transform(py[1], o.ty);
    if (x === null || y === null) { dropped.nonPositive++; continue; }
    pairs.push({ iso, x, y, rawX: px[1], rawY: py[1], yearX: px[0], yearY: py[0] });
  }
  return { pairs, dropped };
}

export interface Analysis { n: number; pearson: { r: number; p: number }; spearman: { r: number; p: number }; reg: Regression; outliers: { iso: string; std: number; cooks: number; reason: string }[] }

/** Pearson, Spearman, OLS and influence diagnostics. Outliers: |standardised residual| > 2.5 or Cook's D > 4/n. */
export function analyse(pairs: Pair[]): Analysis {
  if (pairs.length < 5) throw new Error(`Only ${pairs.length} countries have both values in this window; at least 5 are needed.`);
  const xs = pairs.map(p => p.x), ys = pairs.map(p => p.y);
  const pe = pearson(xs, ys), sp = spearman(xs, ys), reg = regress(xs, ys);
  const n = pairs.length, cut = 4 / n;
  const outliers = pairs.map((p, i) => ({ iso: p.iso, std: reg.standardized[i], cooks: reg.cooks[i],
    reason: [Math.abs(reg.standardized[i]) > 2.5 ? "large residual" : "", reg.cooks[i] > cut ? "high influence" : ""].filter(Boolean).join(", ") }))
    .filter(o => o.reason).sort((a, b) => b.cooks - a.cooks);
  return { n, pearson: { r: pe.r, p: pe.p }, spearman: { r: sp.r, p: sp.p }, reg, outliers };
}
