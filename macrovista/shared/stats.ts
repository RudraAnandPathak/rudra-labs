import type { Kind, Point, SeriesMap } from './types';

export function latest(pts: Point[] | undefined): { year: number; value: number } | null {
  if (!pts || !pts.length) return null;
  const [year, value] = pts[pts.length - 1];
  return { year, value };
}
export function valueAt(pts: Point[] | undefined, year: number): number | null {
  const p = pts?.find((q) => q[0] === year);
  return p ? p[1] : null;
}
/** Most recent year in which at least `minCount` countries report a value. Used so rankings compare like with like. */
export function referenceYear(series: SeriesMap, exclude: Set<string>, minCount = 100): number | null {
  const counts = new Map<number, number>();
  for (const [iso, pts] of Object.entries(series)) {
    if (exclude.has(iso)) continue;
    for (const [y] of pts) counts.set(y, (counts.get(y) ?? 0) + 1);
  }
  const years = [...counts.entries()].filter(([, n]) => n >= minCount).map(([y]) => y);
  return years.length ? Math.max(...years) : null;
}
export interface RankRow { iso3: string; value: number }
export function rankAt(series: SeriesMap, year: number, opts: { exclude?: Set<string>; only?: Set<string>; dir: 'desc' | 'asc'; n: number }): RankRow[] {
  const rows: RankRow[] = [];
  for (const [iso, pts] of Object.entries(series)) {
    if (opts.exclude?.has(iso)) continue;
    if (opts.only && !opts.only.has(iso)) continue;
    const v = valueAt(pts, year);
    if (v !== null) rows.push({ iso3: iso, value: v });
  }
  rows.sort((a, b) => (opts.dir === 'desc' ? b.value - a.value : a.value - b.value));
  return rows.slice(0, opts.n);
}
/** Compound annual rate between two values over a number of years, in percent. */
export function annualisedPct(from: number, to: number, years: number): number | null {
  if (!(from > 0) || !(to > 0) || years <= 0) return null;
  return (Math.pow(to / from, 1 / years) - 1) * 100;
}

export interface PurchasingPower {
  fromYear: number; toYear: number; amount: number;
  cpiFrom: number; cpiTo: number;
  /** Amount of money needed in toYear to buy what `amount` bought in fromYear. */
  equivalentCost: number;
  /** What `amount` of money in fromYear is worth in toYear terms (same basket, toYear prices): amount * cpiFrom / cpiTo. */
  remainingValue: number;
  cumulativePricePct: number;
  annualisedPct: number | null;
}
/** Uses a consumer price index. Returns null if either year is missing: no interpolation, no substitution. */
export function purchasingPower(cpi: Point[] | undefined, fromYear: number, toYear: number, amount: number): PurchasingPower | null {
  const a = valueAt(cpi, fromYear), b = valueAt(cpi, toYear);
  if (a === null || b === null || !(a > 0) || !(b > 0) || !Number.isFinite(amount)) return null;
  return {
    fromYear, toYear, amount, cpiFrom: a, cpiTo: b,
    equivalentCost: amount * (b / a),
    remainingValue: amount * (a / b),
    cumulativePricePct: (b / a - 1) * 100,
    annualisedPct: toYear === fromYear ? null : annualisedPct(a, b, toYear - fromYear),
  };
}

export function fmtNumber(v: number, kind: Kind, decimals: number): string {
  if (!Number.isFinite(v)) return 'n/a';
  const abs = Math.abs(v);
  if (kind === 'usd') {
    const s = v < 0 ? '-' : '';
    if (abs >= 1e12) return `${s}$${(abs / 1e12).toFixed(2)} trillion`;
    if (abs >= 1e9) return `${s}$${(abs / 1e9).toFixed(1)} billion`;
    if (abs >= 1e6) return `${s}$${(abs / 1e6).toFixed(1)} million`;
    return `${s}$${Math.round(abs).toLocaleString('en-US')}`;
  }
  if (kind === 'count') {
    if (abs >= 1e9) return `${(v / 1e9).toFixed(2)} billion`;
    if (abs >= 1e6) return `${(v / 1e6).toFixed(1)} million`;
    return Math.round(v).toLocaleString('en-US');
  }
  if (kind === 'pct') return `${v.toFixed(decimals)}%`;
  return v.toFixed(decimals);
}

export function toCsv(rows: (string | number | null)[][]): string {
  const esc = (x: string | number | null) => { const s = x === null ? '' : String(x); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return rows.map((r) => r.map(esc).join(',')).join('\n') + '\n';
}

/** Re-bases series to 100 at the latest year in [from, to] where every series has a value. Series are returned unchanged in shape; null base means no common year. */
export function rebase(list: { iso3: string; pts: Point[] }[], from: number, to: number): { baseYear: number | null; out: { iso3: string; pts: Point[] }[] } {
  const sets = list.filter((s) => s.pts.some(([y]) => y >= from && y <= to)).map((s) => new Map(s.pts.filter(([y]) => y >= from && y <= to).map(([y, v]) => [y, v])));
  if (!sets.length) return { baseYear: null, out: [] };
  let base: number | null = null;
  for (let y = from; y <= to; y++) if (sets.every((m) => m.has(y) && (m.get(y) as number) !== 0)) { base = y; break; }
  if (base === null) return { baseYear: null, out: [] };
  return { baseYear: base, out: list.filter((s) => s.pts.some(([y]) => y === base)).map((s) => { const b = s.pts.find(([y]) => y === base)![1]; return { iso3: s.iso3, pts: s.pts.filter(([y]) => y >= base! && y <= to).map(([y, v]): Point => [y, (v / b) * 100]) }; }) };
}
/** Divides a series by population in the same year. Years without a population value are dropped, not filled. */
export function perCapita(pts: Point[], pop: Point[] | undefined): Point[] {
  if (!pop) return [];
  const pm = new Map(pop.map(([y, v]) => [y, v]));
  return pts.filter(([y]) => (pm.get(y) ?? 0) > 0).map(([y, v]): Point => [y, v / pm.get(y)!]);
}

export interface EventWindow { rows: Point[]; before: Point | null; at: Point | null; after: Point | null; low: Point | null; high: Point | null; covered: boolean }
/** Observations from `focus - span` to `focus + span`, with the values one year before, at and one year after the focus year. No filling of gaps. */
export function eventWindow(pts: Point[] | undefined, focus: number, span = 5): EventWindow {
  const rows = (pts ?? []).filter(([y]) => y >= focus - span && y <= focus + span);
  const get = (y: number) => rows.find((p) => p[0] === y) ?? null;
  const low = rows.length ? rows.reduce((a, b) => (b[1] < a[1] ? b : a)) : null;
  const high = rows.length ? rows.reduce((a, b) => (b[1] > a[1] ? b : a)) : null;
  return { rows, before: get(focus - 1), at: get(focus), after: get(focus + 1), low, high, covered: rows.length > 0 };
}
