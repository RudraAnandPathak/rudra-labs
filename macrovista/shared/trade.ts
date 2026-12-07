import type { Point } from './types';
import { annualisedPct } from './stats';

/** Units: US$ thousand, current prices, merchandise (goods) only. Source: World Bank WITS TradeStats (UNSD Comtrade). */
export type Flow = 'X' | 'M';
export interface TradeFile {
  iso3: string; unit: string; firstYear: number; latestYear: number;
  totals: Record<Flow, Point[]>;
  products: Record<Flow, Record<string, Point[]>>;
  /** Partner breakdown exists only for anchor years (and the latest year). Only country partners are kept; regional aggregates are excluded to avoid double counting. */
  partners: Record<string, Record<Flow, Record<string, number>>>;
}
export interface ProductGroup { code: string; label: string; hs: string }
export const PRODUCT_GROUPS: ProductGroup[] = [
  { code: '01-05_Animal', label: 'Animal products', hs: 'HS 01–05' },
  { code: '06-15_Vegetable', label: 'Vegetable products', hs: 'HS 06–15' },
  { code: '16-24_FoodProd', label: 'Food, beverages, tobacco', hs: 'HS 16–24' },
  { code: '25-26_Minerals', label: 'Minerals and ores', hs: 'HS 25–26' },
  { code: '27-27_Fuels', label: 'Fuels (crude and refined petroleum, gas, coal)', hs: 'HS 27' },
  { code: '28-38_Chemicals', label: 'Chemicals and pharmaceuticals', hs: 'HS 28–38' },
  { code: '39-40_PlastiRub', label: 'Plastics and rubber', hs: 'HS 39–40' },
  { code: '41-43_HidesSkin', label: 'Hides and leather', hs: 'HS 41–43' },
  { code: '44-49_Wood', label: 'Wood, paper', hs: 'HS 44–49' },
  { code: '50-63_TextCloth', label: 'Textiles and clothing', hs: 'HS 50–63' },
  { code: '64-67_Footwear', label: 'Footwear and headgear', hs: 'HS 64–67' },
  { code: '68-71_StoneGlas', label: 'Stone, glass, gems', hs: 'HS 68–71' },
  { code: '72-83_Metals', label: 'Metals', hs: 'HS 72–83' },
  { code: '84-85_MachElec', label: 'Machinery and electronics', hs: 'HS 84–85' },
  { code: '86-89_Transport', label: 'Vehicles, aircraft, ships', hs: 'HS 86–89' },
  { code: '90-99_Miscellan', label: 'Miscellaneous (instruments, arms, other)', hs: 'HS 90–99' },
];
export const FLOW_LABEL: Record<Flow, string> = { X: 'Exports', M: 'Imports' };

const at = (pts: Point[] | undefined, y: number) => pts?.find((p) => p[0] === y)?.[1] ?? null;
export const totalAt = (f: TradeFile, flow: Flow, year: number) => at(f.totals[flow], year);
export function balanceAt(f: TradeFile, year: number): number | null {
  const x = totalAt(f, 'X', year), m = totalAt(f, 'M', year);
  return x === null || m === null ? null : x - m;
}
export const partnerYears = (f: TradeFile): number[] => Object.keys(f.partners).map(Number).sort((a, b) => a - b);

export interface PartnerRow { iso3: string; value: number; /** share of the reporter's world total for that flow and year, 0..1 */ share: number }
export interface PartnerBreakdown { year: number; total: number | null; rows: PartnerRow[]; attributed: number; /** world total minus the sum of country partners (aggregates, unspecified, re-exports etc.) */ unattributed: number | null }
export function partnerBreakdown(f: TradeFile, flow: Flow, year: number): PartnerBreakdown | null {
  const p = f.partners[String(year)]?.[flow];
  if (!p) return null;
  const total = totalAt(f, flow, year);
  const entries = Object.entries(p).sort((a, b) => b[1] - a[1]);
  const attributed = entries.reduce((s, [, v]) => s + v, 0);
  return {
    year, total, attributed,
    unattributed: total === null ? null : Math.max(0, total - attributed),
    rows: entries.map(([iso3, value]) => ({ iso3, value, share: total ? value / total : attributed ? value / attributed : 0 })),
  };
}
/** Herfindahl–Hirschman index over the attributed partner shares, 0–10,000. Null with fewer than two partners. */
export function hhi(rows: { value: number }[]): number | null {
  const s = rows.reduce((a, r) => a + r.value, 0);
  if (rows.length < 2 || !(s > 0)) return null;
  return rows.reduce((a, r) => a + Math.pow((r.value / s) * 100, 2), 0);
}
export const topShare = (rows: PartnerRow[], n: number) => rows.slice(0, n).reduce((s, r) => s + r.share, 0);

export interface ProductRow { code: string; label: string; hs: string; value: number; share: number }
export interface ProductBreakdown { year: number; total: number | null; rows: ProductRow[]; unclassified: number | null }
export function productBreakdown(f: TradeFile, flow: Flow, year: number): ProductBreakdown | null {
  const total = totalAt(f, flow, year);
  const rows = PRODUCT_GROUPS.map((g) => ({ ...g, value: at(f.products[flow][g.code], year) }))
    .filter((r): r is ProductGroup & { value: number } => r.value !== null && r.value > 0)
    .map((r) => ({ ...r, share: total ? r.value / total : 0 })).sort((a, b) => b.value - a.value);
  if (!rows.length) return null;
  const sum = rows.reduce((s, r) => s + r.value, 0);
  return { year, total, rows, unclassified: total === null ? null : total - sum };
}

/** Annualised growth between two years of a flow total. Null when either value is missing or not positive. */
export function tradeGrowthPct(f: TradeFile, flow: Flow, fromYear: number, toYear: number): number | null {
  const a = totalAt(f, flow, fromYear), b = totalAt(f, flow, toYear);
  return a === null || b === null ? null : annualisedPct(a, b, toYear - fromYear);
}

export interface Bilateral {
  year: number; a: string; b: string;
  /** As reported by A (reporter A's customs records) */
  reportedByA: { exportsToB: number | null; importsFromB: number | null; balance: number | null };
  /** As reported by B (mirror) when B's file has the year */
  reportedByB: { exportsToA: number; importsFromA: number } | null;
  /** Reported A→B exports divided by B's reported imports from A. Differences come from freight/insurance valuation, timing, re-exports and classification. */
  mirrorRatioAtoB: number | null;
}
export function bilateral(a: TradeFile, b: TradeFile | null, year: number): Bilateral {
  const x = a.partners[String(year)]?.X[b?.iso3 ?? ''] ?? null;
  return buildBilateral(a, b, year, x);
}
export function bilateralWith(a: TradeFile, partnerIso: string, b: TradeFile | null, year: number): Bilateral {
  const x = a.partners[String(year)]?.X[partnerIso] ?? null;
  return buildBilateral(a, b, year, x, partnerIso);
}
function buildBilateral(a: TradeFile, b: TradeFile | null, year: number, x: number | null, partnerIso?: string): Bilateral {
  const iso = partnerIso ?? b?.iso3 ?? '';
  const m = a.partners[String(year)]?.M[iso] ?? null;
  const hasYear = a.partners[String(year)] !== undefined;
  // A year with a partner breakdown but no row for this partner means the reporter recorded no trade with it (or did not report it).
  const xv = hasYear ? x ?? 0 : null, mv = hasYear ? m ?? 0 : null;
  const byB = b && b.partners[String(year)] ? { exportsToA: b.partners[String(year)].X[a.iso3] ?? 0, importsFromA: b.partners[String(year)].M[a.iso3] ?? 0 } : null;
  return {
    year, a: a.iso3, b: iso,
    reportedByA: { exportsToB: xv, importsFromB: mv, balance: xv !== null && mv !== null ? xv - mv : null },
    reportedByB: byB,
    mirrorRatioAtoB: xv !== null && byB && byB.importsFromA > 0 ? xv / byB.importsFromA : null,
  };
}

export interface NetNode { id: string; value: number; share: number; exports: number; imports: number }
export interface NetLink { source: string; target: string; exports: number; imports: number; total: number }
/** Ego network: the centre country and its top partners by exports+imports. Every link is a reported value; nothing is inferred. */
export function egoNetwork(f: TradeFile, year: number, topN: number): { nodes: NetNode[]; links: NetLink[]; year: number } | null {
  const px = f.partners[String(year)]; if (!px) return null;
  const ids = new Set([...Object.keys(px.X), ...Object.keys(px.M)]);
  const rows = [...ids].map((id) => ({ id, exports: px.X[id] ?? 0, imports: px.M[id] ?? 0 })).map((r) => ({ ...r, total: r.exports + r.imports })).sort((a, b) => b.total - a.total).slice(0, topN);
  const world = (totalAt(f, 'X', year) ?? 0) + (totalAt(f, 'M', year) ?? 0);
  return {
    year,
    nodes: rows.map((r) => ({ id: r.id, value: r.total, share: world ? r.total / world : 0, exports: r.exports, imports: r.imports })),
    links: rows.map((r) => ({ source: f.iso3, target: r.id, exports: r.exports, imports: r.imports, total: r.total })),
  };
}

export function formatUsdThousand(v: number): string {
  const usd = v * 1000;
  const a = Math.abs(usd); const sign = usd < 0 ? '-' : '';
  if (a >= 1e12) return `${sign}$${(a / 1e12).toFixed(2)} trillion`;
  if (a >= 1e9) return `${sign}$${(a / 1e9).toFixed(1)} billion`;
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(1)} million`;
  return `${sign}$${Math.round(a).toLocaleString('en-US')}`;
}
