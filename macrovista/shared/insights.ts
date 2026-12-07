/**
 * Deterministic insights engine.
 * Finds statistically noteworthy changes in the platform's own data using fixed, documented rules. No model is involved and no causes are asserted.
 * Every insight lists the observations it rests on, the comparison period, the size of the change, the source and a neutral explanation.
 */
import { hhi, partnerBreakdown, partnerYears, balanceAt, totalAt, type TradeFile } from './trade';
import type { Point, SeriesMap } from './types';
import { sampleSd } from './risk';

export type InsightKind = 'inflation-level' | 'growth-change' | 'growth-volatility' | 'import-concentration' | 'trade-balance' | 'debt-change' | 'current-account';
export interface Insight {
  id: string; kind: InsightKind; iso3: string; country: string;
  indicator: string;
  /** The observations the insight rests on. */
  observations: { label: string; year: number; value: number; unit: string }[];
  comparisonPeriod: string;
  magnitude: { value: number; unit: string; text: string };
  /** Standardised size of the change (unitless); used only to rank insights. */
  strength: number;
  source: string;
  explanation: string;
  /** Always present: what the insight does not say. */
  caveat: string;
}
export const CAVEAT = 'This describes a pattern in the data. It does not explain why it happened, and it is not a forecast.';
export const THRESHOLDS = {
  inflation: 'latest inflation differs from the mean of the previous 10 observed years by at least 2 percentage points and by at least 1.5 standard deviations of that period (at least 8 earlier observations)',
  growth: 'latest real GDP growth differs from the mean of the previous 5 observed years by at least 2 percentage points',
  volatility: 'the standard deviation of GDP growth over the latest 10 observed years is at least 1.5 times or at most two-thirds of the previous 10 years, and differs by at least 0.5 percentage points',
  concentration: 'the import partner concentration index (HHI) changed by at least 25% and at least 150 points between the earliest partner year from 2005 and the latest, 5 or more years apart',
  tradeBalance: 'the goods trade balance as a share of total goods trade moved by at least 5 percentage points compared with 5 years earlier, or changed sign',
  debt: 'central government debt/GDP changed by at least 5 percentage points compared with about 5 years earlier (±1 year)',
  cab: 'the current account balance/GDP changed by at least 3 percentage points compared with about 5 years earlier (±1 year)',
};

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const fix = (v: number, d = 1) => v.toFixed(d);
const last = (p?: Point[]) => (p && p.length ? p[p.length - 1] : null);
const near = (p: Point[] | undefined, year: number, tol: number): Point | null => { let best: Point | null = null; for (const q of p ?? []) { const d = Math.abs(q[0] - year); if (d <= tol && (!best || d < Math.abs(best[0] - year))) best = q; } return best; };
const WDI = (code: string) => `World Bank WDI ${code}`;

export interface InsightInput { series: Record<string, SeriesMap>; trade?: TradeFile | null }

/** Insights for one country. Missing data simply yields no insight for that rule. */
export function insightsFor(iso3: string, country: string, inp: InsightInput): Insight[] {
  const out: Insight[] = []; const S = (id: string) => inp.series[id]?.[iso3];
  const infl = S('inflation'), gr = S('growth'), debt = S('debt'), cab = S('cab');

  { // 1 inflation level vs own history
    const l = last(infl);
    if (infl && l) {
      const prior = infl.filter((p) => p[0] < l[0] && p[0] >= l[0] - 10);
      if (prior.length >= 8) {
        const m = mean(prior.map((p) => p[1])), sd = Math.max(sampleSd(prior.map((p) => p[1])) ?? 0, 0.5), d = l[1] - m;
        if (Math.abs(d) >= 2 && Math.abs(d) >= 1.5 * sd) out.push({
          id: `${iso3}.inflation-level`, kind: 'inflation-level', iso3, country, indicator: 'Consumer price inflation',
          observations: [{ label: 'Latest', year: l[0], value: l[1], unit: '%' }, { label: `Mean of ${prior.length} earlier years (${prior[0][0]}–${prior[prior.length - 1][0]})`, year: prior[prior.length - 1][0], value: m, unit: '%' }],
          comparisonPeriod: `${prior[0][0]}–${prior[prior.length - 1][0]} compared with ${l[0]}`,
          magnitude: { value: d, unit: 'percentage points', text: `${d > 0 ? '+' : ''}${fix(d)} percentage points versus the earlier average` },
          strength: Math.abs(d) / sd, source: WDI('FP.CPI.TOTL.ZG'),
          explanation: `Inflation in ${country} was ${fix(l[1])}% in ${l[0]}, ${d > 0 ? 'above' : 'below'} its average of ${fix(m)}% over the previous ${prior.length} observed years (${prior[0][0]}–${prior[prior.length - 1][0]}).`, caveat: CAVEAT,
        });
      }
    }
  }
  { // 2 growth change vs recent average
    const l = last(gr);
    if (gr && l) {
      const prior = gr.filter((p) => p[0] < l[0] && p[0] >= l[0] - 5);
      if (prior.length >= 4) {
        const m = mean(prior.map((p) => p[1])), sd = Math.max(sampleSd(prior.map((p) => p[1])) ?? 0, 1), d = l[1] - m;
        if (Math.abs(d) >= 2) out.push({
          id: `${iso3}.growth-change`, kind: 'growth-change', iso3, country, indicator: 'Real GDP growth',
          observations: [{ label: 'Latest', year: l[0], value: l[1], unit: '%' }, { label: `Mean of previous ${prior.length} years`, year: prior[prior.length - 1][0], value: m, unit: '%' }],
          comparisonPeriod: `${prior[0][0]}–${prior[prior.length - 1][0]} compared with ${l[0]}`,
          magnitude: { value: d, unit: 'percentage points', text: `${d > 0 ? '+' : ''}${fix(d)} percentage points versus the previous ${prior.length}-year average` },
          strength: Math.abs(d) / sd, source: WDI('NY.GDP.MKTP.KD.ZG'),
          explanation: `Real GDP growth in ${country} was ${fix(l[1])}% in ${l[0]}, compared with an average of ${fix(m)}% over ${prior[0][0]}–${prior[prior.length - 1][0]}.`, caveat: CAVEAT,
        });
      }
    }
  }
  { // 3 growth volatility
    const l = last(gr);
    if (gr && l) {
      const a = gr.filter((p) => p[0] > l[0] - 10), b = gr.filter((p) => p[0] <= l[0] - 10 && p[0] > l[0] - 20);
      if (a.length >= 8 && b.length >= 8) {
        const sa = sampleSd(a.map((p) => p[1]))!, sb = sampleSd(b.map((p) => p[1]))!;
        if (sb > 0 && Math.abs(sa - sb) >= 0.5 && (sa / sb >= 1.5 || sa / sb <= 2 / 3)) out.push({
          id: `${iso3}.growth-volatility`, kind: 'growth-volatility', iso3, country, indicator: 'Volatility of real GDP growth',
          observations: [{ label: `Standard deviation ${a[0][0]}–${l[0]}`, year: l[0], value: sa, unit: 'percentage points' }, { label: `Standard deviation ${b[0][0]}–${b[b.length - 1][0]}`, year: b[b.length - 1][0], value: sb, unit: 'percentage points' }],
          comparisonPeriod: `${b[0][0]}–${b[b.length - 1][0]} compared with ${a[0][0]}–${l[0]}`,
          magnitude: { value: sa - sb, unit: 'percentage points', text: `${sa > sb ? 'more' : 'less'} variable: ${fix(sa)} vs ${fix(sb)} percentage points (ratio ${fix(sa / sb, 2)})` },
          strength: Math.abs(Math.log(sa / sb)) * 2, source: WDI('NY.GDP.MKTP.KD.ZG'),
          explanation: `Year-to-year variation in real GDP growth in ${country} was ${sa > sb ? 'higher' : 'lower'} over ${a[0][0]}–${l[0]} (standard deviation ${fix(sa)} points) than over ${b[0][0]}–${b[b.length - 1][0]} (${fix(sb)} points). A single crisis year can drive this.`, caveat: CAVEAT,
        });
      }
    }
  }
  const change = (pts: Point[] | undefined, minAbs: number, kind: InsightKind, indicator: string, code: string, noun: string): void => {
    const l = last(pts); if (!pts || !l) return;
    const b = near(pts, l[0] - 5, 1); if (!b || b[0] >= l[0]) return;
    const d = l[1] - b[1]; if (Math.abs(d) < minAbs) return;
    out.push({
      id: `${iso3}.${kind}`, kind, iso3, country, indicator,
      observations: [{ label: 'Latest', year: l[0], value: l[1], unit: '% of GDP' }, { label: 'Earlier', year: b[0], value: b[1], unit: '% of GDP' }],
      comparisonPeriod: `${b[0]} compared with ${l[0]}`,
      magnitude: { value: d, unit: 'percentage points of GDP', text: `${d > 0 ? '+' : ''}${fix(d)} percentage points of GDP over ${l[0] - b[0]} years` },
      strength: Math.abs(d) / minAbs, source: WDI(code),
      explanation: `${noun} in ${country} went from ${fix(b[1])}% of GDP in ${b[0]} to ${fix(l[1])}% in ${l[0]}.`, caveat: CAVEAT,
    });
  };
  change(debt, 5, 'debt-change', 'Central government debt', 'GC.DOD.TOTL.GD.ZS', 'Central government debt');
  change(cab, 3, 'current-account', 'Current account balance', 'BN.CAB.XOKA.GD.ZS', 'The current account balance');

  const t = inp.trade;
  if (t) {
    const py = partnerYears(t).filter((y) => y >= 2005);
    if (py.length >= 2) {
      const y0 = py[0], y1 = py[py.length - 1];
      const h0 = partnerBreakdown(t, 'M', y0), h1 = partnerBreakdown(t, 'M', y1);
      const a = h0 ? hhi(h0.rows) : null, b = h1 ? hhi(h1.rows) : null;
      if (a !== null && b !== null && y1 - y0 >= 5 && Math.abs(b - a) >= 150 && Math.abs(b / a - 1) >= 0.25) out.push({
        id: `${iso3}.import-concentration`, kind: 'import-concentration', iso3, country, indicator: 'Import partner concentration (HHI)',
        observations: [{ label: 'Latest', year: y1, value: b, unit: 'index' }, { label: 'Earlier', year: y0, value: a, unit: 'index' }],
        comparisonPeriod: `${y0} compared with ${y1}`,
        magnitude: { value: b - a, unit: 'index points', text: `${b > a ? '+' : ''}${Math.round(b - a)} index points (${fix((b / a - 1) * 100, 0)}%)` },
        strength: Math.abs(b / a - 1) * 4, source: 'World Bank WITS (UN Comtrade data), goods only',
        explanation: `Goods imports of ${country} were ${b > a ? 'more' : 'less'} concentrated among partner countries in ${y1} (index ${Math.round(b)}) than in ${y0} (index ${Math.round(a)}). A higher index means a few partners account for more of the total.`, caveat: CAVEAT,
      });
    }
    const y1 = t.latestYear, y0 = y1 - 5;
    const sh = (y: number) => { const x = totalAt(t, 'X', y), m = totalAt(t, 'M', y), b = balanceAt(t, y); return x !== null && m !== null && b !== null && x + m > 0 ? (b / (x + m)) * 100 : null; };
    const s0 = sh(y0), s1 = sh(y1);
    if (s0 !== null && s1 !== null && (Math.abs(s1 - s0) >= 5 || Math.sign(s0) !== Math.sign(s1) && Math.abs(s1 - s0) >= 1)) out.push({
      id: `${iso3}.trade-balance`, kind: 'trade-balance', iso3, country, indicator: 'Goods trade balance as a share of total goods trade',
      observations: [{ label: 'Latest', year: y1, value: s1, unit: '% of exports plus imports' }, { label: 'Earlier', year: y0, value: s0, unit: '% of exports plus imports' }],
      comparisonPeriod: `${y0} compared with ${y1}`,
      magnitude: { value: s1 - s0, unit: 'percentage points', text: `${s1 - s0 > 0 ? '+' : ''}${fix(s1 - s0)} percentage points` },
      strength: Math.abs(s1 - s0) / 5, source: 'World Bank WITS (UN Comtrade data), goods only',
      explanation: `The goods trade balance of ${country} moved from ${fix(s0)}% of total goods trade in ${y0} to ${fix(s1)}% in ${y1} (positive = exports exceed imports). Services are not included.`, caveat: CAVEAT,
    });
  }
  return out.sort((a, b) => b.strength - a.strength);
}

/** Scans every country for one rule and returns the most notable. Used for dashboard highlights. */
export function scanInflation(series: SeriesMap, names: Record<string, string>, n = 5): Insight[] {
  const out: Insight[] = [];
  for (const iso of Object.keys(names)) { const pts = series[iso]; if (!pts) continue; const r = insightsFor(iso, names[iso], { series: { inflation: { [iso]: pts } } }).find((i) => i.kind === 'inflation-level'); if (r) out.push(r); }
  return out.sort((a, b) => b.strength - a.strength).slice(0, n);
}

/** Same scan for the growth-change rule, for dashboard highlights. */
export function scanGrowth(series: SeriesMap, names: Record<string, string>, n = 5): Insight[] {
  const out: Insight[] = [];
  for (const iso of Object.keys(names)) { const pts = series[iso]; if (!pts) continue; const r = insightsFor(iso, names[iso], { series: { growth: { [iso]: pts } } }).find((i) => i.kind === 'growth-change'); if (r) out.push(r); }
  return out.sort((a, b) => b.strength - a.strength).slice(0, n);
}
