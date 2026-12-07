/**
 * Global Risk Monitor: calculations. Pure functions, no UI.
 *
 * Design rules
 *  - No composite score and no country label. Each indicator is shown with its observed value, its year and (where meaningful) where it sits among
 *    all reporting countries. Position among peers is relative, not an absolute threshold.
 *  - A category summary is a transparent count ("k of n comparable indicators are in the highest-exposure quartile"), never a rating.
 *  - Missing, stale (older than STALE_YEARS before the data's reference year) or thinly observed values are excluded and reported as such. Nothing is filled in.
 */
import type { Point, SeriesMap } from './types';
import { referenceYear } from './stats';

export type RiskCategory = 'fiscal' | 'external' | 'inflation' | 'financial' | 'growth';
export const CATEGORY_LABEL: Record<RiskCategory, string> = {
  fiscal: 'Fiscal', external: 'External', inflation: 'Inflation', financial: 'Currency and financial exposure', growth: 'Economic growth',
};
export const CATEGORY_ORDER: RiskCategory[] = ['fiscal', 'external', 'inflation', 'financial', 'growth'];
export const STALE_YEARS = 5;
export const HIGH_QUARTILE = 75;

export type Direction = 'higher' | 'lower' | 'none';
export type Unit = 'pct' | 'pp' | 'hhi';

export interface RiskTradeInput {
  conc?: Record<string, { year: number; impHHI: number | null; expHHI: number | null }>;
  summary?: Record<string, { year: number; X: number | null; M: number | null; fuelX: number | null; fuelM: number | null }>;
}
export interface RiskInput extends RiskTradeInput {
  series: Record<string, SeriesMap>;
  /** ISO3 codes of real countries (not aggregates). Peer position is computed over these only. */
  countries: Set<string>;
}

export interface MetricDef {
  id: string; category: RiskCategory; label: string; unit: Unit; decimals: number;
  /** Which direction means more exposure. 'none': shown for context, never counted. */
  direction: Direction;
  /** Registry indicator ids (or 'trade') this metric is built from. */
  needs: string[];
  /** Plain-language formula. */
  how: string;
  why: string;
  caveat: string;
  derived: boolean;
}
export interface MetricValue { value: number; year: number; basis: string }
export type MissingReason = 'no-data' | 'stale' | 'too-few-observations';

export const METRICS: MetricDef[] = [
  { id: 'debt.level', category: 'fiscal', label: 'Central government debt', unit: 'pct', decimals: 1, direction: 'higher', needs: ['debt'], derived: false,
    how: 'Latest observation of central government debt, % of GDP.', why: 'A larger debt stock means more of future income is committed to repayment and interest.',
    caveat: 'Central government only (not state, local or public-enterprise debt). Who holds the debt, its currency and maturity are not in this dataset and matter a great deal.' },
  { id: 'debt.change', category: 'fiscal', label: 'Change in debt over about ten years', unit: 'pp', decimals: 1, direction: 'higher', needs: ['debt'], derived: true,
    how: 'Latest debt/GDP minus the observation closest to ten years earlier (within ±2 years), in percentage points.', why: 'Shows whether the debt burden has been rising or falling.',
    caveat: 'Depends on the two end years chosen. GDP shocks move the ratio even if borrowing does not.' },
  { id: 'cab.level', category: 'external', label: 'Current account balance', unit: 'pct', decimals: 1, direction: 'lower', needs: ['cab'], derived: false,
    how: 'Latest current account balance, % of GDP. Lower (more negative) = larger deficit.', why: 'A deficit means the economy relies on net foreign financing.',
    caveat: 'A deficit is not a problem on its own, for example when it funds productive investment and is financed by long-term inflows.' },
  { id: 'extdebt.level', category: 'external', label: 'External debt', unit: 'pct', decimals: 1, direction: 'higher', needs: ['extdebt'], derived: false,
    how: 'Latest external debt stocks, % of gross national income (low- and middle-income economies only).', why: 'Debt owed to non-residents has to be repaid in foreign currency or refinanced abroad.',
    caveat: 'Not reported for high-income economies, so absence does not mean low external debt.' },
  { id: 'tradebal.level', category: 'external', label: 'Trade balance (goods and services)', unit: 'pct', decimals: 1, direction: 'lower', needs: ['tradebal'], derived: false,
    how: 'Latest exports minus imports of goods and services, % of GDP.', why: 'A persistent deficit adds to external financing needs.', caveat: 'Net exporters of commodities can swing sharply with prices.' },
  { id: 'imports.level', category: 'external', label: 'Import dependence (imports of goods and services)', unit: 'pct', decimals: 1, direction: 'higher', needs: ['imports'], derived: false,
    how: 'Latest imports of goods and services, % of GDP.', why: 'Large import shares make an economy more exposed to foreign prices and supply disruption.',
    caveat: 'Small, open economies and entrepot hubs naturally show high values, including re-exports.' },
  { id: 'fuelimp.share', category: 'external', label: 'Fuel share of goods imports', unit: 'pct', decimals: 1, direction: 'higher', needs: ['trade'], derived: true,
    how: 'WITS fuels group (HS 27) imports ÷ total goods imports, latest reported year.', why: 'Heavy dependence on imported fuels links the economy to energy prices.',
    caveat: 'HS 27 mixes crude oil, refined products, gas and coal. Goods only. Net fuel exporters show a low value for good reasons.' },
  { id: 'imphhi.level', category: 'external', label: 'Import partner concentration (HHI)', unit: 'hhi', decimals: 0, direction: 'higher', needs: ['trade'], derived: true,
    how: 'Herfindahl–Hirschman index (0–10,000) of import shares across attributed country partners, latest year with a partner breakdown.', why: 'A few dominant suppliers make supply disruption or a bilateral dispute more consequential.',
    caveat: 'Reflects reported origin of goods. Partner data exist only for selected years. Concentration is not the same as vulnerability: it depends on how substitutable the goods are.' },
  { id: 'infl.level', category: 'inflation', label: 'Consumer price inflation', unit: 'pct', decimals: 1, direction: 'higher', needs: ['inflation'], derived: false,
    how: 'Latest annual consumer price inflation, %.', why: 'Rapid price rises erode purchasing power and make planning harder.', caveat: 'Very low or negative inflation (deflation) can also signal weakness; this indicator only counts high inflation as exposure.' },
  { id: 'infl.sd15', category: 'inflation', label: 'Inflation volatility (15 years)', unit: 'pp', decimals: 1, direction: 'higher', needs: ['inflation'], derived: true,
    how: 'Sample standard deviation of annual inflation over the 15 years ending at the latest observation (at least 10 observations).', why: 'Unstable inflation is harder to anticipate and contract around.',
    caveat: 'A single spike inflates the figure. Standard deviation grows with the average level of inflation.' },
  { id: 'infl.high20', category: 'inflation', label: 'Years with inflation above 10% (20 years)', unit: 'pct', decimals: 0, direction: 'higher', needs: ['inflation'], derived: true,
    how: 'Share of observed years in the 20 years ending at the latest observation in which inflation exceeded 10% (at least 15 observations).', why: 'A record of repeated high inflation is a sign of historical instability.',
    caveat: 'The 10% line is a convention for this indicator, not an official threshold.' },
  { id: 'infl.trend', category: 'inflation', label: 'Change in average inflation (last 5 vs previous 5 years)', unit: 'pp', decimals: 1, direction: 'none', needs: ['inflation'], derived: true,
    how: 'Mean inflation over the latest 5 observed years minus the mean over the 5 observed years before that (at least 4 observations in each).', why: 'Shows the direction of travel.', caveat: 'Shown for context only; it is not counted in the category summary.' },
  { id: 'realrate.level', category: 'financial', label: 'Real interest rate', unit: 'pct', decimals: 1, direction: 'none', needs: ['realrate'], derived: false,
    how: 'Latest real lending interest rate, %.', why: 'Shows the inflation-adjusted cost of borrowing.', caveat: 'Coverage is thin, and a high or low real rate can be good or bad depending on circumstances, so it is not counted in the category summary.' },
  { id: 'extdebt.fin', category: 'financial', label: 'External debt (foreign-currency exposure proxy)', unit: 'pct', decimals: 1, direction: 'none', needs: ['extdebt'], derived: false,
    how: 'Same observation as External debt. The share of that debt denominated in foreign currency is not in this dataset, so total external debt is used as an upper-bound proxy.', why: 'Debt owed abroad is mostly in foreign currency, so exchange-rate falls raise its local-currency burden.',
    caveat: 'This is a proxy, not a measure of foreign-currency debt. Shown for context here and counted only once, in the External category.' },
  { id: 'fingap.level', category: 'financial', label: 'Foreign direct investment inflows plus current account balance', unit: 'pct', decimals: 1, direction: 'lower', needs: ['fdi', 'cab'], derived: true,
    how: 'FDI net inflows (% of GDP) + current account balance (% of GDP), latest year in which both are observed. Negative = the deficit exceeds FDI inflows, so other (often shorter-term) financing is needed.', why: 'An indicator of how much of any external deficit is covered by relatively stable inflows.',
    caveat: 'Neither series captures portfolio or bank flows. Not a measure of financing stress itself.' },
  { id: 'growth.sd20', category: 'growth', label: 'GDP growth volatility (20 years)', unit: 'pp', decimals: 1, direction: 'higher', needs: ['growth'], derived: true,
    how: 'Sample standard deviation of annual real GDP growth over the 20 years ending at the latest observation (at least 15 observations).', why: 'Volatile growth means income and employment are less predictable.', caveat: 'Small economies and resource exporters are naturally more volatile. One crisis year can dominate.' },
  { id: 'growth.contr20', category: 'growth', label: 'Years of GDP contraction (20 years)', unit: 'pct', decimals: 0, direction: 'higher', needs: ['growth'], derived: true,
    how: 'Share of observed years in the 20 years ending at the latest observation with negative real GDP growth (at least 15 observations).', why: 'Counts how often output has fallen.', caveat: 'A contraction year of -0.1% counts the same as -10%; see the worst year below.' },
  { id: 'growth.worst', category: 'growth', label: 'Worst annual GDP growth (20 years)', unit: 'pct', decimals: 1, direction: 'lower', needs: ['growth'], derived: true,
    how: 'Lowest annual real GDP growth in the 20 years ending at the latest observation (at least 15 observations).', why: 'Shows the depth of the worst downturn on record in the window.', caveat: 'Often the 2020 pandemic year, which was a global shock.' },
  { id: 'growth.mean10', category: 'growth', label: 'Average GDP growth (10 years)', unit: 'pct', decimals: 1, direction: 'lower', needs: ['growth'], derived: true,
    how: 'Mean annual real GDP growth over the 10 years ending at the latest observation (at least 8 observations).', why: 'Slow trend growth makes debts and deficits harder to carry.', caveat: 'Slower growth is common in richer economies at the technological frontier, so it is not exposure on its own.' },
];
export const metricById = (id: string) => METRICS.find((m) => m.id === id);

// ---------------------------------------------------------------- helpers
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
export function sampleSd(a: number[]): number | null {
  if (a.length < 2) return null;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
}
const lastPt = (pts?: Point[]) => (pts && pts.length ? pts[pts.length - 1] : null);
const inWindow = (pts: Point[], end: number, len: number) => pts.filter((p) => p[0] > end - len && p[0] <= end);

export interface Ctx { ref: Record<string, number | null>; tradeRef: number | null; input: RiskInput }
/** Reference years: the latest year with broad reporting (100 countries, or half the best-covered year for thin series). */
export function makeCtx(input: RiskInput): Ctx {
  const ref: Record<string, number | null> = {};
  const exclude = new Set<string>();   // aggregates are already absent from `countries`; referenceYear is given real countries via the filter below
  for (const [id, s] of Object.entries(input.series)) {
    const filtered: SeriesMap = {};
    for (const iso of input.countries) if (s[iso]) filtered[iso] = s[iso];
    // At least 100 countries, or half of the best-covered year for thinly reported series (e.g. government debt), so staleness is still detected.
    const perYear = new Map<number, number>();
    for (const pts of Object.values(filtered)) for (const [y] of pts) perYear.set(y, (perYear.get(y) ?? 0) + 1);
    const peak = Math.max(0, ...perYear.values());
    ref[id] = peak ? referenceYear(filtered, exclude, Math.min(100, Math.ceil(peak / 2))) : null;
  }
  const ys = Object.values(input.summary ?? {}).map((r) => r.year);
  const tally = new Map<number, number>(); ys.forEach((y) => tally.set(y, (tally.get(y) ?? 0) + 1));
  const common = [...tally.entries()].filter(([, n]) => n >= 100).map(([y]) => y);
  return { ref, tradeRef: common.length ? Math.max(...common) : null, input };
}
const fresh = (ctx: Ctx, id: string, year: number) => { const r = ctx.ref[id]; return r === null || r === undefined ? true : year >= r - STALE_YEARS; };

export type Computed = { ok: MetricValue } | { missing: MissingReason };
const ok = (value: number, year: number, basis: string): Computed => ({ ok: { value, year, basis } });
const miss = (r: MissingReason): Computed => ({ missing: r });

/** Value of one metric for one country, or the reason it is missing. */
export function computeMetric(def: MetricDef, iso: string, ctx: Ctx): Computed {
  const S = ctx.input.series;
  const pts = (id: string) => S[id]?.[iso];
  const latestOf = (id: string): Computed => {
    const l = lastPt(pts(id)); if (!l) return miss('no-data');
    if (!fresh(ctx, id, l[0])) return miss('stale');
    return ok(l[1], l[0], `${l[0]}`);
  };
  const windowed = (id: string, len: number, minObs: number): { w: Point[]; end: number } | Computed => {
    const p = pts(id); const l = lastPt(p); if (!p || !l) return miss('no-data');
    if (!fresh(ctx, id, l[0])) return miss('stale');
    const w = inWindow(p, l[0], len);
    if (w.length < minObs) return miss('too-few-observations');
    return { w, end: l[0] };
  };
  const isComputed = (x: unknown): x is Computed => !!x && typeof x === 'object' && ('ok' in (x as object) || 'missing' in (x as object));
  const span = (w: Point[]) => `${w[0][0]}–${w[w.length - 1][0]}, ${w.length} observations`;

  switch (def.id) {
    case 'debt.level': return latestOf('debt');
    case 'cab.level': return latestOf('cab');
    case 'extdebt.level': case 'extdebt.fin': return latestOf('extdebt');
    case 'tradebal.level': return latestOf('tradebal');
    case 'imports.level': return latestOf('imports');
    case 'infl.level': return latestOf('inflation');
    case 'realrate.level': return latestOf('realrate');
    case 'debt.change': {
      const p = pts('debt'); const l = lastPt(p); if (!p || !l) return miss('no-data');
      if (!fresh(ctx, 'debt', l[0])) return miss('stale');
      let best: Point | null = null;
      for (const q of p) { const d = Math.abs(q[0] - (l[0] - 10)); if (d <= 2 && q[0] < l[0] && (!best || d < Math.abs(best[0] - (l[0] - 10)))) best = q; }
      return best ? ok(l[1] - best[1], l[0], `${best[0]} to ${l[0]}`) : miss('too-few-observations');
    }
    case 'fuelimp.share': {
      const r = ctx.input.summary?.[iso]; if (!r || r.M === null || r.fuelM === null || !(r.M > 0)) return miss('no-data');
      if (ctx.tradeRef !== null && r.year < ctx.tradeRef - STALE_YEARS) return miss('stale');
      return ok((r.fuelM / r.M) * 100, r.year, `${r.year}, WITS goods imports`);
    }
    case 'imphhi.level': {
      const r = ctx.input.conc?.[iso]; if (!r || r.impHHI === null) return miss('no-data');
      return ok(r.impHHI, r.year, `${r.year}, attributed country partners`);
    }
    case 'infl.sd15': { const x = windowed('inflation', 15, 10); if (isComputed(x)) return x; const sd = sampleSd(x.w.map((p) => p[1])); return sd === null ? miss('too-few-observations') : ok(sd, x.end, span(x.w)); }
    case 'infl.high20': { const x = windowed('inflation', 20, 15); if (isComputed(x)) return x; return ok((x.w.filter((p) => p[1] > 10).length / x.w.length) * 100, x.end, span(x.w)); }
    case 'infl.trend': {
      const p = pts('inflation'); const l = lastPt(p); if (!p || !l) return miss('no-data');
      if (!fresh(ctx, 'inflation', l[0])) return miss('stale');
      const a = p.slice(-5), b = p.slice(-10, -5);
      if (a.length < 4 || b.length < 4 || a[0][0] - b[b.length - 1][0] > 3) return miss('too-few-observations');
      return ok(mean(a.map((q) => q[1])) - mean(b.map((q) => q[1])), l[0], `${a[0][0]}–${l[0]} vs ${b[0][0]}–${b[b.length - 1][0]}`);
    }
    case 'fingap.level': {
      const f = pts('fdi'), c = pts('cab'); if (!f || !c) return miss('no-data');
      const cm = new Map(c); let best: { y: number; v: number } | null = null;
      for (const [y, v] of f) if (cm.has(y)) best = { y, v: v + (cm.get(y) as number) };
      if (!best) return miss('no-data');
      if (!fresh(ctx, 'cab', best.y)) return miss('stale');
      return ok(best.v, best.y, `${best.y}`);
    }
    case 'growth.sd20': { const x = windowed('growth', 20, 15); if (isComputed(x)) return x; const sd = sampleSd(x.w.map((p) => p[1])); return sd === null ? miss('too-few-observations') : ok(sd, x.end, span(x.w)); }
    case 'growth.contr20': { const x = windowed('growth', 20, 15); if (isComputed(x)) return x; return ok((x.w.filter((p) => p[1] < 0).length / x.w.length) * 100, x.end, span(x.w)); }
    case 'growth.worst': { const x = windowed('growth', 20, 15); if (isComputed(x)) return x; const m = x.w.reduce((a, b) => (b[1] < a[1] ? b : a)); return ok(m[1], m[0], `${m[0]} (lowest of ${span(x.w)})`); }
    case 'growth.mean10': { const x = windowed('growth', 10, 8); if (isComputed(x)) return x; return ok(mean(x.w.map((p) => p[1])), x.end, span(x.w)); }
  }
  return miss('no-data');
}

// ---------------------------------------------------------------- peers
export interface PeerTable { metric: MetricDef; values: Map<string, MetricValue>; sorted: number[] }
/** Metric values for every real country (the peer universe) plus the reasons for missing ones are computed on demand per country. */
export function peerTable(def: MetricDef, ctx: Ctx): PeerTable {
  const values = new Map<string, MetricValue>();
  for (const iso of ctx.input.countries) { const r = computeMetric(def, iso, ctx); if ('ok' in r) values.set(iso, r.ok); }
  return { metric: def, values, sorted: [...values.values()].map((v) => v.value).sort((a, b) => a - b) };
}
/** Share (0–100) of reporting countries with a strictly lower exposure than `value`. For direction 'none' this is simply the position by value. */
export function exposurePercentile(table: PeerTable, value: number): number | null {
  const n = table.sorted.length; if (n < 20) return null;
  const below = table.sorted.filter((v) => v < value).length;
  const equal = table.sorted.filter((v) => v === value).length;
  const lowerValueShare = ((below + 0.5 * equal) / n) * 100;      // mid-rank of the value among reporting countries
  return table.metric.direction === 'lower' ? 100 - lowerValueShare : lowerValueShare;
}

export interface MetricResult {
  def: MetricDef; value: MetricValue | null; missing: MissingReason | null;
  /** Position among reporting countries on an exposure scale (100 = most exposed). null when the metric has no direction or too few peers. */
  percentile: number | null; peers: number; highQuartile: boolean | null;
}
export interface CategorySummary {
  category: RiskCategory; label: string; results: MetricResult[];
  /** Metrics with a direction that have a usable value. */
  comparable: number; highCount: number; missing: number;
  /** false when fewer than 3 comparable indicators exist, in which case no count statement is made. */
  sufficient: boolean;
  statement: string;
}
export interface CountryRisk { iso3: string; categories: CategorySummary[] }

export function assessCountry(iso: string, ctx: Ctx, tables: Map<string, PeerTable>): CountryRisk {
  const categories = CATEGORY_ORDER.map((category) => {
    const results: MetricResult[] = METRICS.filter((m) => m.category === category).map((def) => {
      const r = computeMetric(def, iso, ctx);
      if ('missing' in r) return { def, value: null, missing: r.missing, percentile: null, peers: tables.get(def.id)?.sorted.length ?? 0, highQuartile: null };
      const t = tables.get(def.id) as PeerTable;
      const percentile = def.direction === 'none' ? null : exposurePercentile(t, r.ok.value);
      return { def, value: r.ok, missing: null, percentile, peers: t.sorted.length, highQuartile: percentile === null ? null : percentile >= HIGH_QUARTILE };
    });
    const comparable = results.filter((r) => r.percentile !== null).length;
    const highCount = results.filter((r) => r.highQuartile).length;
    const missing = results.filter((r) => r.value === null).length;
    const sufficient = comparable >= 3;
    const statement = sufficient
      ? `${highCount} of ${comparable} comparable indicators are in the highest-exposure quartile among reporting countries. This is a relative position, not a rating.`
      : `Too few comparable indicators (${comparable}) to summarise this category. Indicators with data are still listed.`;
    return { category, label: CATEGORY_LABEL[category], results, comparable, highCount, missing, sufficient, statement };
  });
  return { iso3: iso, categories };
}
export function allTables(ctx: Ctx): Map<string, PeerTable> {
  const m = new Map<string, PeerTable>(); for (const d of METRICS) m.set(d.id, peerTable(d, ctx)); return m;
}

// ---------------------------------------------------------------- history and export
/** Rolling statistic over a window of years, for trend charts. Years with fewer than `minObs` observations in the window are skipped (no filling). */
export function rolling(pts: Point[] | undefined, win: number, minObs: number, fn: (v: number[]) => number | null): Point[] {
  if (!pts) return [];
  const out: Point[] = [];
  for (const [y] of pts) {
    const w = pts.filter((p) => p[0] > y - win && p[0] <= y).map((p) => p[1]);
    if (w.length >= minObs) { const v = fn(w); if (v !== null && Number.isFinite(v)) out.push([y, v]); }
  }
  return out;
}
export const rollingSd = (pts: Point[] | undefined, win = 10, minObs = 8) => rolling(pts, win, minObs, sampleSd);

export const MISSING_TEXT: Record<MissingReason, string> = {
  'no-data': 'Not reported in the platform data for this country',
  stale: `Last observation is more than ${STALE_YEARS} years older than the latest year most countries report, so it is not compared`,
  'too-few-observations': 'Too few observations in the window to calculate',
};
export const METHOD_SOURCE: Record<string, string> = {
  debt: 'World Bank WDI GC.DOD.TOTL.GD.ZS', cab: 'World Bank WDI BN.CAB.XOKA.GD.ZS', extdebt: 'World Bank WDI DT.DOD.DECT.GN.ZS', tradebal: 'World Bank WDI NE.RSB.GNFS.ZS',
  imports: 'World Bank WDI NE.IMP.GNFS.ZS', inflation: 'World Bank WDI FP.CPI.TOTL.ZG', realrate: 'World Bank WDI FR.INR.RINR', fdi: 'World Bank WDI BX.KLT.DINV.WD.GD.ZS',
  growth: 'World Bank WDI NY.GDP.MKTP.KD.ZG', trade: 'World Bank WITS TradeStats (UN Comtrade data)',
};
export const sourceOf = (def: MetricDef) => def.needs.map((n) => METHOD_SOURCE[n] ?? n).join('; ');

export function riskCsv(rows: { country: string; risk: CountryRisk }[]): string {
  const esc = (s: string | number) => { const t = String(s); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const head = ['country', 'category', 'indicator', 'value', 'unit', 'observation', 'basis', 'derived', 'peers_reporting', 'exposure_percentile', 'highest_quartile', 'missing_reason', 'source'];
  const lines = [head.join(',')];
  for (const { country, risk } of rows) for (const c of risk.categories) for (const r of c.results) {
    lines.push([
      country, c.label, r.def.label, r.value ? r.value.value.toFixed(r.def.decimals + 2) : '', r.def.unit === 'pct' ? '% (see indicator)' : r.def.unit === 'pp' ? 'percentage points' : 'HHI 0-10000',
      r.value?.year ?? '', r.value?.basis ?? '', r.def.derived ? 'derived by MacroVista' : 'observed', r.peers, r.percentile === null ? '' : r.percentile.toFixed(0),
      r.highQuartile === null ? '' : r.highQuartile ? 'yes' : 'no', r.missing ? MISSING_TEXT[r.missing] : '', sourceOf(r.def),
    ].map(esc).join(','));
  }
  return lines.join('\n') + '\n';
}
