/**
 * Advanced comparison: pure functions that put countries side by side on indicators, trade ratios and indexed histories.
 * Every row states its VALUE BASIS (nominal, real, per person, percent of GDP, percent, count) so that different kinds of numbers are never mixed.
 * Nothing is estimated: a ratio needs both parts for the same year, otherwise the cell says why it is empty.
 */
import { balanceAt, totalAt, type TradeFile } from './trade';
import { fmtNumber, latest, referenceYear, valueAt } from './stats';
import type { Point, SeriesMap } from './types';

export type Basis = 'Nominal, current US$' | 'Nominal, current US$, per person' | 'Nominal, current US$, goods only' | 'Nominal, current US$, goods only, per person' | 'Real (constant prices), annual %' | 'Annual price change, %' | 'Percent of labour force' | 'Percent of GDP (nominal, goods only)' | 'Count of people';
export interface Cell { value: number | null; year: number | null; text: string; why?: string }
export interface CompareRow {
  id: string; label: string; basis: Basis;
  /** Whether more of this is "higher"; ranks are by value, high to low. No judgement of good or bad is made. */
  cells: Record<string, Cell>;
  rankInSelection: Record<string, number>;
  /** 0–100: share of reporting economies whose latest comparable value is lower (mid-rank). Only for single indicators. */
  worldPosition: Record<string, number | null>;
}
export interface CompareInput { isos: string[]; series: Record<string, SeriesMap>; trade: Record<string, TradeFile | null>; aggregates: Set<string> }

const usd = (v: number) => fmtNumber(v, 'usd', 1);
const near = (pts: Point[] | undefined, year: number, lag = 1): { year: number; value: number } | null => { for (let d = 0; d <= lag; d++) { const v = valueAt(pts, year - d); if (v !== null) return { year: year - d, value: v }; } return null; };
const empty = (why: string): Cell => ({ value: null, year: null, text: 'not reported', why });

function worldPos(series: SeriesMap, aggregates: Set<string>, iso: string): number | null {
  const ref = referenceYear(series, aggregates, 100); const own = latest(series[iso]); if (ref === null || !own || own.year < ref - 2) return null;
  const vals: number[] = []; for (const [k, pts] of Object.entries(series)) { if (aggregates.has(k)) continue; const l = latest(pts); if (l && l.year >= ref - 2) vals.push(l.value); }
  if (vals.length < 50) return null; const below = vals.filter((v) => v < own.value).length, eq = vals.filter((v) => v === own.value).length; return Math.round(((below + 0.5 * eq) / vals.length) * 100);
}

export function buildComparison(inp: CompareInput): CompareRow[] {
  const { isos, series: S, trade: T, aggregates } = inp; const rows: CompareRow[] = [];
  const add = (id: string, label: string, basis: Basis, cell: (iso: string) => Cell, world?: string) => {
    const cells = Object.fromEntries(isos.map((i) => [i, cell(i)])); const ranked = isos.filter((i) => cells[i].value !== null).sort((a, b) => (cells[b].value as number) - (cells[a].value as number));
    const rank: Record<string, number> = {}; ranked.forEach((iso, k) => { rank[iso] = k > 0 && cells[iso].value === cells[ranked[k - 1]].value ? rank[ranked[k - 1]] : k + 1; });
    rows.push({ id, label, basis, cells, rankInSelection: rank, worldPosition: Object.fromEntries(isos.map((i) => [i, world && S[world] ? worldPos(S[world], aggregates, i) : null])) });
  };
  const own = (id: string, fmt: (v: number) => string) => (iso: string): Cell => { const l = latest(S[id]?.[iso]); return l ? { value: l.value, year: l.year, text: `${fmt(l.value)} (${l.year})` } : empty('no observation in the platform data'); };
  add('gdp', 'GDP', 'Nominal, current US$', own('gdp', usd), 'gdp');
  add('gdppc', 'GDP per person', 'Nominal, current US$, per person', own('gdppc', (v) => `$${Math.round(v).toLocaleString('en-US')}`), 'gdppc');
  add('growth', 'GDP growth', 'Real (constant prices), annual %', own('growth', (v) => `${v.toFixed(1)}%`), 'growth');
  add('inflation', 'Inflation (consumer prices)', 'Annual price change, %', own('inflation', (v) => `${v.toFixed(1)}%`), 'inflation');
  add('unemployment', 'Unemployment', 'Percent of labour force', own('unemployment', (v) => `${v.toFixed(1)}%`), 'unemployment');
  add('pop', 'Population', 'Count of people', own('pop', (v) => fmtNumber(v, 'count', 0)));
  const tradeCell = (flow: 'X' | 'M' | 'B', per: 'abs' | 'pop' | 'gdp') => (iso: string): Cell => {
    const f = T[iso]; if (!f) return empty('no WITS goods-trade record');
    const y = f.latestYear; const raw = flow === 'B' ? balanceAt(f, y) : totalAt(f, flow, y); if (raw === null) return empty(`no ${flow === 'X' ? 'export' : flow === 'M' ? 'import' : 'balance'} total for ${y}`);
    const v = raw * 1000; if (per === 'abs') return { value: v, year: y, text: `${usd(v)} (${y})` };
    if (per === 'pop') { const p = near(S.pop?.[iso], y); return p ? { value: v / p.value, year: y, text: `$${Math.round(v / p.value).toLocaleString('en-US')} (${y}${p.year !== y ? `; population ${p.year}` : ''})` } : empty(`no population for ${y}`); }
    const g = near(S.gdp?.[iso], y); return g ? { value: (v / g.value) * 100, year: y, text: `${((v / g.value) * 100).toFixed(1)}% (${y}${g.year !== y ? `; GDP ${g.year}` : ''})` } : empty(`no GDP for ${y}`);
  };
  add('x', 'Goods exports', 'Nominal, current US$, goods only', tradeCell('X', 'abs'));
  add('m', 'Goods imports', 'Nominal, current US$, goods only', tradeCell('M', 'abs'));
  add('b', 'Goods trade balance', 'Nominal, current US$, goods only', tradeCell('B', 'abs'));
  add('xpc', 'Goods exports per person', 'Nominal, current US$, goods only, per person', tradeCell('X', 'pop'));
  add('mpc', 'Goods imports per person', 'Nominal, current US$, goods only, per person', tradeCell('M', 'pop'));
  add('xgdp', 'Goods exports relative to GDP', 'Percent of GDP (nominal, goods only)', tradeCell('X', 'gdp'));
  add('mgdp', 'Goods imports relative to GDP', 'Percent of GDP (nominal, goods only)', tradeCell('M', 'gdp'));
  return rows;
}

/**
 * Real GDP index chained from published annual real growth rates: index(t) = index(t-1) x (1 + growth(t)/100), 100 in the base year.
 * Gaps in the growth series break the chain (the index stops), so a missing year is never bridged.
 */
export function realGdpIndex(growth: Point[] | undefined, baseYear: number): Point[] {
  if (!growth) return []; const by = new Map(growth); if (!by.has(baseYear + 1) && !by.has(baseYear)) return [];
  const out: Point[] = [[baseYear, 100]]; let idx = 100;
  for (let y = baseYear + 1; ; y++) { const g = by.get(y); if (g === undefined) break; idx *= 1 + g / 100; out.push([y, idx]); }
  return out.length > 1 ? out : [];
}
/** The earliest base year from which every selected country has an unbroken growth chain of more than `min` years; null if none. */
export function commonRealBase(growth: Record<string, Point[] | undefined>, isos: string[], min = 10): number | null {
  const ys = isos.map((i) => (growth[i] ?? []).map((p) => p[0])); if (!ys.length || ys.some((a) => !a.length)) return null;
  const lo = Math.max(...ys.map((a) => Math.min(...a))) - 1, hi = Math.min(...ys.map((a) => Math.max(...a)));
  for (let b = lo; b <= hi - min; b++) if (isos.every((i) => realGdpIndex(growth[i], b).length > min)) return b; return null;
}
