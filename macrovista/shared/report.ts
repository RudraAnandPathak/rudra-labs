/**
 * Research report builders. A report is plain data (`Report`): every figure, table and chart comes from the platform's snapshot data and its engines
 * (stats, trade, risk, scenarios, insights). Nothing here calls a model. An optional AI narrative can be attached afterwards, but only after it has passed the
 * same data-grounding check as the analyst, and it is always labelled.
 */
import { insightsFor, THRESHOLDS, type Insight } from './insights';
import type { DataSource } from './context-build';
import { scenarioResult, BuildError } from './context-build';
import { allTables, assessCountry, CATEGORY_LABEL, CATEGORY_ORDER, HIGH_QUARTILE, MISSING_TEXT, makeCtx, rollingSd, STALE_YEARS } from './risk';
import { fmtNumber, latest, purchasingPower, rebase, valueAt } from './stats';
import { balanceAt, hhi, partnerBreakdown, partnerYears, productBreakdown, totalAt, formatUsdThousand } from './trade';
import type { Country, IndicatorDef, IndicatorMeta, Point } from './types';
import registry from './registry.json';
import type { SourceRef } from './analyst-context';

export type ReportType = 'country' | 'comparison' | 'trade' | 'inflation' | 'risk' | 'scenario' | 'custom';
export const REPORT_TYPES: { id: ReportType; label: string; min: number; max: number; help: string }[] = [
  { id: 'country', label: 'Country economic report', min: 1, max: 1, help: 'Key indicators, history, structure, trade, exposure indicators and noteworthy changes for one economy.' },
  { id: 'comparison', label: 'Country comparison report', min: 2, max: 6, help: 'Side-by-side indicators, rankings and normalised histories for two to six economies.' },
  { id: 'trade', label: 'Global trade report', min: 1, max: 3, help: 'Goods trade, partners, product groups and concentration, with the largest traders worldwide.' },
  { id: 'inflation', label: 'Inflation analysis report', min: 1, max: 6, help: 'Inflation history, volatility, price-level change and purchasing power.' },
  { id: 'risk', label: 'Economic exposure report', min: 1, max: 3, help: 'Exposure indicators by category with the methodology and missing-data notes.' },
  { id: 'scenario', label: 'Economic scenario report', min: 1, max: 1, help: 'One simplified scenario with its baseline, assumptions, formulas and warnings. Not a forecast.' },
  { id: 'custom', label: 'Custom research report', min: 1, max: 6, help: 'Your own choice of indicators, countries and years.' },
];
export interface ReportTable { caption?: string; head: string[]; rows: (string | number)[][]; note?: string }
export interface ReportChart { title: string; unit: string; series: { name: string; pts: Point[] }[]; note?: string }
export interface ReportSection { heading: string; paragraphs?: string[]; tables?: ReportTable[]; charts?: ReportChart[] }
export interface Report {
  type: ReportType; title: string; subtitle: string; generatedAt: string; objective: string; countries: string[];
  summary: string[]; sections: ReportSection[]; methodology: string[]; limitations: string[]; sources: SourceRef[]; dataDates: string[];
  narrative?: { text: string; model: string; note: string };
}
export interface ReportRequest {
  type: ReportType; iso3s: string[]; indicators?: string[]; from?: number; to?: number; objective?: string;
  scenario?: 'oil' | 'fx' | 'rates' | 'recession' | 'disruption'; params?: Record<string, number | string | boolean>;
}
export interface ReportSource extends DataSource { meta?(): Promise<Record<string, IndicatorMeta> | null>; tradeFetchedAt?(): Promise<string | null> }

const INDS = registry.indicators as IndicatorDef[];
const ind = (id: string) => INDS.find((i) => i.id === id) as IndicatorDef;
const WDI_SRC: SourceRef = { label: 'World Bank, World Development Indicators (CC BY 4.0)', url: 'https://databank.worldbank.org/source/world-development-indicators' };
const WITS_SRC: SourceRef = { label: 'World Bank WITS TradeStats, UN Comtrade data (goods only)', url: 'https://wits.worldbank.org' };
const fmt = (id: string, v: number) => { const d = ind(id); return fmtNumber(v, d.kind, d.decimals); };
const cell = (id: string, pts: Point[] | undefined) => { const l = latest(pts); return l ? `${fmt(id, l.value)} (${l.year})` : 'not reported'; };
export const cleanText = (s: string, max = 300) => s.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

async function names(ds: ReportSource, isos: string[]): Promise<{ list: string[]; all: Country[] }> {
  const all = await ds.countries(); const list = isos.map((i) => { const c = all.find((x) => x.iso3 === i && !x.aggregate); if (!c) throw new BuildError('bad-topic', `Unknown country code ${i}`); return c.name; });
  return { list, all };
}
const chart = (id: string, isos: string[], nm: string[], ser: Record<string, Point[]>, from?: number, to?: number, title?: string): ReportChart => ({
  title: title ?? `${ind(id).label} (${ind(id).unit})`, unit: ind(id).unit,
  series: isos.map((iso, i) => ({ name: nm[i], pts: (ser[iso] ?? []).filter((p) => (from === undefined || p[0] >= from) && (to === undefined || p[0] <= to)) })).filter((s) => s.pts.length),
  note: [ind(id).basis, outlierNote(ser, isos)].filter(Boolean).join(' ') || undefined,
});
/** Very large spikes (for example hyperinflation) flatten every other line; say so instead of silently hiding them. */
function outlierNote(ser: Record<string, Point[]>, isos: string[]): string | undefined {
  const v = isos.flatMap((i) => (ser[i] ?? []).map((p) => Math.abs(p[1]))).sort((a, b) => a - b); if (v.length < 20) return undefined;
  const p90 = v[Math.floor(v.length * 0.9)] || 1; return v[v.length - 1] > 10 * Math.max(p90, 1) ? 'The vertical scale is set by an extreme value in the data, so the other lines look flat; the tables give their exact values.' : undefined;
}
const insightSection = (ins: Insight[]): ReportSection => ({
  heading: 'Noteworthy changes (rule-based)',
  paragraphs: ins.length ? ['These are automatic comparisons of the latest data with each country’s own earlier data, using fixed thresholds. They describe patterns, not causes.'] : ['No change in the data met the thresholds below.'],
  tables: ins.length ? [{ head: ['Indicator', 'What the data show', 'Comparison period', 'Size of change', 'Source'], rows: ins.slice(0, 8).map((i) => [i.indicator, i.explanation, i.comparisonPeriod, i.magnitude.text, i.source]) }] : undefined,
});

const KEY = ['gdp', 'gdppc', 'growth', 'inflation', 'unemployment', 'debt', 'cab', 'tradebal', 'exports', 'imports', 'fdi', 'pop'];
const STD_LIMITS = ['Annual data. Each indicator’s latest year differs by country; the year is shown beside every value.', 'GDP and GDP per capita are in current US dollars (nominal), which mixes real change, inflation and exchange-rate movements. Growth is real (constant prices). Percent-of-GDP values are ratios.', 'Missing values are shown as not reported; nothing is estimated or filled in.'];
const NOT_ADVICE = 'This report is for education and research. It is not investment, policy or legal advice.';

export async function buildReport(req: ReportRequest, ds: ReportSource, now: Date = new Date()): Promise<Report> {
  const spec = REPORT_TYPES.find((t) => t.id === req.type); if (!spec) throw new BuildError('bad-topic', 'Unknown report type');
  const isos = [...new Set(req.iso3s)];
  if (isos.length < spec.min || isos.length > spec.max) throw new BuildError('bad-topic', `${spec.label}: choose ${spec.min === spec.max ? spec.min : `${spec.min} to ${spec.max}`} ${spec.max === 1 ? 'country' : 'countries'}`);
  const { list: nm, all } = await names(ds, isos);
  const ser = async (id: string) => await ds.series(id);
  const used = new Set<string>(); const sections: ReportSection[] = []; const summary: string[] = []; const method: string[] = []; const limits: string[] = req.type === 'trade' ? [STD_LIMITS[0], STD_LIMITS[2]] : [...STD_LIMITS]; const sources: SourceRef[] = [WDI_SRC];
  const need = async (id: string) => { used.add(id); return ser(id); };
  const objective = cleanText(req.objective ?? '') || spec.help;
  let title = spec.label; let subtitle = nm.join(', ');

  if (req.type === 'country') {
    const iso = isos[0], name = nm[0];
    const S: Record<string, Point[]> = {}; for (const id of [...KEY, 'agri', 'industry', 'services', 'realrate']) S[id] = ((await need(id))[iso] ?? []) as Point[];
    const g10 = S.growth.slice(-10), avg = g10.length >= 5 ? g10.reduce((s, p) => s + p[1], 0) / g10.length : null;
    const L = (id: string) => latest(S[id]);
    if (L('gdp')) summary.push(`${name}’s nominal GDP was ${fmt('gdp', L('gdp')!.value)} in ${L('gdp')!.year} (current US dollars).`);
    if (L('gdppc')) summary.push(`GDP per person was ${fmt('gdppc', L('gdppc')!.value)} in ${L('gdppc')!.year} (current US dollars).`);
    if (avg !== null) summary.push(`Real GDP growth averaged ${avg.toFixed(1)}% a year over ${g10[0][0]}–${g10[g10.length - 1][0]}.`);
    if (L('inflation')) summary.push(`Consumer price inflation was ${fmt('inflation', L('inflation')!.value)} in ${L('inflation')!.year}.`);
    sections.push({ heading: 'Key indicators', tables: [{ head: ['Indicator', 'Latest value', 'Year', 'Unit and basis'], rows: KEY.map((id) => { const l = L(id); return [ind(id).label, l ? fmt(id, l.value) : 'not reported', l?.year ?? '', ind(id).basis ?? ind(id).unit]; }) }] });
    sections.push({ heading: 'History', charts: ['gdppc', 'growth', 'inflation', 'unemployment'].map((id) => chart(id, [iso], [name], { [iso]: S[id] })).filter((c) => c.series.length) });
    const st = ['agri', 'industry', 'services'].map((id) => ({ id, l: L(id) })); const sy = st.every((x) => x.l && x.l.year === st[0].l!.year);
    if (st.some((x) => x.l)) sections.push({ heading: 'Economic structure', tables: [{ head: ['Sector', '% of GDP (value added)', 'Year'], rows: st.map((x) => [ind(x.id).label, x.l ? x.l.value.toFixed(1) : 'not reported', x.l?.year ?? '']) , note: sy ? undefined : 'The three sectors are not all reported for the same year.' }] });
    const tf = await ds.trade(iso);
    if (tf) {
      sources.push(WITS_SRC); const y = tf.latestYear; const py = partnerYears(tf).at(-1);
      const rows: (string | number)[][] = [['Goods exports', formatUsdThousand(totalAt(tf, 'X', y) ?? NaN), y], ['Goods imports', formatUsdThousand(totalAt(tf, 'M', y) ?? NaN), y], ['Goods trade balance', formatUsdThousand(balanceAt(tf, y) ?? NaN), y]];
      const tabs: ReportTable[] = [{ head: ['Measure', 'Value', 'Year'], rows }];
      if (py) for (const fl of ['X', 'M'] as const) { const pb = partnerBreakdown(tf, fl, py); if (pb) tabs.push({ caption: `${fl === 'X' ? 'Main export' : 'Main import'} partners, ${py}`, head: ['Partner', 'US$', `Share of ${name}’s goods ${fl === 'X' ? 'exports' : 'imports'}`], rows: pb.rows.slice(0, 5).map((r) => [all.find((c) => c.iso3 === r.iso3)?.name ?? r.iso3, formatUsdThousand(r.value), `${(r.share * 100).toFixed(1)}%`]) }); }
      sections.push({ heading: 'Goods trade', tables: tabs, paragraphs: ['Goods only; services are not included.'] });
      limits.push('Trade figures cover goods only (World Bank WITS, UN Comtrade data), in US dollars at current prices.');
    } else limits.push(`No goods-trade record exists for ${name} in WITS, so no trade section is shown.`);
    const series = Object.fromEntries(await Promise.all(['debt', 'cab', 'extdebt', 'tradebal', 'imports', 'inflation', 'realrate', 'fdi', 'growth'].map(async (i) => [i, await ds.series(i)])));
    const rctx = makeCtx({ series, countries: new Set(all.filter((c) => !c.aggregate).map((c) => c.iso3)), summary: (await ds.summary()) ?? undefined, conc: (await ds.conc()) ?? undefined });
    sections.push(riskSection(iso, name, rctx, allTables(rctx)));
    const ins = insightsFor(iso, name, { series: { inflation: await ser('inflation'), growth: await ser('growth'), debt: await ser('debt'), cab: await ser('cab') } as never, trade: tf });
    sections.push(insightSection(ins)); summary.push(ins.length ? `${ins.length} noteworthy change${ins.length > 1 ? 's' : ''} met the report’s thresholds (see “Noteworthy changes”).` : 'No change in the data met the report’s noteworthy-change thresholds.');
    method.push('Key indicators are the latest observation each series reports for the country. Exposure indicators and noteworthy changes follow the methods described below.', ...insightMethod());
    title = `Country economic report: ${name}`; subtitle = 'Economic indicators, trade and exposure indicators';
  }

  if (req.type === 'comparison' || req.type === 'custom') {
    const ids = (req.type === 'comparison' ? (req.indicators?.length ? req.indicators : ['gdp', 'gdppc', 'growth', 'inflation', 'unemployment', 'debt', 'cab', 'tradebal']) : req.indicators ?? []).filter((i) => INDS.some((d) => d.id === i)).slice(0, 8);
    if (!ids.length) throw new BuildError('bad-topic', 'Choose at least one indicator');
    const S: Record<string, Record<string, Point[]>> = {}; for (const id of ids) S[id] = await need(id);
    const from = req.from, to = req.to;
    if (req.type === 'comparison') {
      sections.push({ heading: 'Indicators side by side', tables: [{ head: ['Indicator', ...nm], rows: ids.map((id) => [ind(id).label, ...isos.map((iso) => cell(id, S[id][iso]))]), note: 'Each cell is the latest value with its year. Years can differ between countries and indicators.' }] });
      sections.push({ heading: 'Rankings among the selected countries', tables: [{ head: ['Indicator', 'Highest to lowest (latest value)'], rows: ids.map((id) => { const r = isos.map((iso, i) => ({ n: nm[i], l: latest(S[id][iso]) })).filter((x) => x.l).sort((a, b) => b.l!.value - a.l!.value); return [ind(id).label, r.length ? r.map((x) => `${x.n} (${fmt(id, x.l!.value)}, ${x.l!.year})`).join(' > ') : 'not reported']; }) }] });
      if (ids.includes('gdppc')) { const rb = rebase(isos.map((iso) => ({ iso3: iso, pts: S.gdppc[iso] ?? [] })), from ?? 1990, to ?? 3000); sections.push({ heading: 'Normalised comparison: GDP per person', charts: [{ title: `GDP per person, index (common base year ${rb.baseYear ?? 'n/a'} = 100)`, unit: 'index', series: rb.out.map((s) => ({ name: nm[isos.indexOf(s.iso3)], pts: s.pts })).filter((s) => s.pts.length), note: 'Normalising shows relative change, not levels. Current US dollars.' }] }); }
      const top = ids.filter((i) => ['growth', 'inflation', 'gdppc'].includes(i));
      sections.push({ heading: 'Histories', charts: top.map((id) => chart(id, isos, nm, S[id], from, to)).filter((c) => c.series.length) });
      for (const iso of isos) { const g = latest(S.growth?.[iso]); if (g && summary.length < 6) summary.push(`${nm[isos.indexOf(iso)]}: real GDP growth ${fmt('growth', g.value)} (${g.year})${ids.includes('inflation') && latest(S.inflation?.[iso]) ? `, inflation ${fmt('inflation', latest(S.inflation[iso])!.value)} (${latest(S.inflation[iso])!.year})` : ''}.`); }
      title = `Country comparison: ${nm.join(' and ')}`; subtitle = 'Indicators, rankings and normalised histories';
      method.push('Rankings order only the selected countries by their latest value; they say nothing about countries not selected. Normalised charts divide each series by its value in a common base year.');
    } else {
      sections.push({ heading: 'Selected indicators', tables: [{ head: ['Indicator', 'Country', 'First value in range', 'Latest value', 'Change'], rows: ids.flatMap((id) => isos.map((iso, i) => { const w = (S[id][iso] ?? []).filter((p) => (from === undefined || p[0] >= from) && (to === undefined || p[0] <= to)); if (!w.length) return [ind(id).label, nm[i], 'not reported', 'not reported', '']; const a = w[0], b = w[w.length - 1]; const d = b[1] - a[1]; const unit = ind(id).kind === 'pct' ? ' pp' : ''; return [ind(id).label, nm[i], `${fmt(id, a[1])} (${a[0]})`, `${fmt(id, b[1])} (${b[0]})`, ind(id).kind === 'usd' || ind(id).kind === 'count' ? (a[1] > 0 ? `${((b[1] / a[1] - 1) * 100).toFixed(1)}%` : '') : `${d >= 0 ? '+' : ''}${d.toFixed(ind(id).decimals)}${unit}`]; })) }] });
      sections.push({ heading: 'Histories', charts: ids.map((id) => chart(id, isos, nm, S[id], from, to)).filter((c) => c.series.length) });
      summary.push(`${ids.length} indicator${ids.length > 1 ? 's' : ''} for ${nm.join(', ')}${from || to ? `, years ${from ?? 'first'}–${to ?? 'latest'}` : ''}.`);
      title = `Custom research report: ${ids.map((i) => ind(i).label).slice(0, 3).join(', ')}${ids.length > 3 ? ' and more' : ''}`; subtitle = nm.join(', ');
      method.push('The table gives the first and last observation inside the chosen years. For dollar and count series the change is a percentage; for ratios it is in percentage points.');
    }
  }

  if (req.type === 'inflation') {
    const infl = await need('inflation'), defl = await need('deflator'), cpi = await need('cpi');
    const rows = isos.map((iso, i) => { const p = infl[iso] ?? []; const l = latest(p); const w = p.slice(-10); const m = w.length >= 5 ? w.reduce((s, q) => s + q[1], 0) / w.length : null; const hi = w.length ? w.reduce((a, b) => (b[1] > a[1] ? b : a)) : null; const lo = w.length ? w.reduce((a, b) => (b[1] < a[1] ? b : a)) : null;
      return [nm[i], l ? `${l.value.toFixed(1)}% (${l.year})` : 'not reported', m !== null ? `${m.toFixed(1)}%` : 'n/a', hi ? `${hi[1].toFixed(1)}% (${hi[0]})` : 'n/a', lo ? `${lo[1].toFixed(1)}% (${lo[0]})` : 'n/a', latest(defl[iso]) ? `${latest(defl[iso])!.value.toFixed(1)}% (${latest(defl[iso])!.year})` : 'not reported']; });
    sections.push({ heading: 'Inflation at a glance', tables: [{ head: ['Country', 'Latest inflation (CPI)', 'Mean, last 10 observed years', 'Highest in window', 'Lowest in window', 'GDP deflator inflation (latest)'], rows, note: 'Consumer price inflation measures the annual change in a basket of household goods and services; the GDP deflator covers all domestic output.' }] });
    sections.push({ heading: 'Inflation history', charts: [chart('inflation', isos, nm, Object.fromEntries(isos.map((i) => [i, infl[i] ?? []])), req.from, req.to)].filter((c) => c.series.length) });
    const pp = isos.map((iso, i) => { const pts = cpi[iso] ?? []; if (pts.length < 2) return [nm[i], 'not reported', '', '']; const to = pts[pts.length - 1][0]; const from = Math.max(pts[0][0], to - 20); const r = purchasingPower(pts, valueAt(pts, from) !== null ? from : pts[0][0], to, 100); return r ? [nm[i], `${r.fromYear}–${r.toYear}`, `${r.cumulativePricePct.toFixed(0)}%`, `${r.remainingValue.toFixed(1)}`] : [nm[i], 'not reported', '', '']; });
    sections.push({ heading: 'Price level and purchasing power', tables: [{ head: ['Country', 'Period', 'Cumulative price rise (CPI index)', 'What 100 units of money in the first year buy in the last year (same basket)'], rows: pp, note: 'Uses the consumer price index; the first year is 20 years before the latest observation where available.' }] });
    const ins: Insight[] = []; for (const [i, iso] of isos.entries()) ins.push(...insightsFor(iso, nm[i], { series: { inflation: infl } }));
    sections.push(insightSection(ins.filter((x) => x.kind === 'inflation-level')));
    for (const r of rows.slice(0, 3)) summary.push(`${r[0]}: latest inflation ${r[1]}; mean over the last 10 observed years ${r[2]}.`);
    title = `Inflation analysis: ${nm.join(', ')}`; subtitle = 'Consumer price inflation, volatility and purchasing power';
    method.push('Inflation windows use the latest 10 observed years per country. Purchasing power uses the consumer price index; it ignores income changes and differences between households’ baskets.', `Noteworthy-change rule: ${THRESHOLDS.inflation}.`);
    limits.push('Food, energy and core inflation are not in the dataset.');
  }

  if (req.type === 'trade') {
    sources.push(WITS_SRC); const summ = await ds.summary(); const conc = await ds.conc();
    for (const [i, iso] of isos.entries()) {
      const tf = await ds.trade(iso); if (!tf) { sections.push({ heading: `${nm[i]}: goods trade`, paragraphs: [`No WITS goods-trade record exists for ${nm[i]}.`] }); limits.push(`${nm[i]} has no WITS goods-trade record.`); continue; }
      const y = tf.latestYear; const py = partnerYears(tf).at(-1)!; const tabs: ReportTable[] = [];
      tabs.push({ head: ['Measure', 'Value', 'Year'], rows: [['Goods exports', formatUsdThousand(totalAt(tf, 'X', y) ?? NaN), y], ['Goods imports', formatUsdThousand(totalAt(tf, 'M', y) ?? NaN), y], ['Goods trade balance', formatUsdThousand(balanceAt(tf, y) ?? NaN), y]] });
      for (const fl of ['X', 'M'] as const) { const pb = partnerBreakdown(tf, fl, py); if (pb) { const h = hhi(pb.rows); tabs.push({ caption: `${fl === 'X' ? 'Export' : 'Import'} partners, ${py}${h !== null ? `; concentration index ${Math.round(h)} (0–10,000)` : ''}`, head: ['Partner', 'US$', `Share of ${nm[i]}’s goods ${fl === 'X' ? 'exports' : 'imports'}`], rows: pb.rows.slice(0, 8).map((r) => [all.find((c) => c.iso3 === r.iso3)?.name ?? r.iso3, formatUsdThousand(r.value), `${(r.share * 100).toFixed(1)}%`]), note: pb.unattributed !== null ? `${((pb.unattributed / (pb.total ?? 1)) * 100).toFixed(1)}% of the total is not attributed to a country partner (regional aggregates, unspecified, re-exports).` : undefined }); } }
      for (const fl of ['X', 'M'] as const) { const pr = productBreakdown(tf, fl, y); if (pr) tabs.push({ caption: `${fl === 'X' ? 'Export' : 'Import'} product groups, ${y}`, head: ['Product group (HS chapters)', 'US$', `Share of ${nm[i]}’s goods ${fl === 'X' ? 'exports' : 'imports'}`], rows: pr.rows.slice(0, 6).map((r) => [`${r.label} (${r.hs})`, formatUsdThousand(r.value), `${(r.share * 100).toFixed(1)}%`]) }); }
      sections.push({ heading: `${nm[i]}: goods trade`, tables: tabs, charts: [{ title: `${nm[i]}: goods exports and imports (US$ billion, current prices)`, unit: 'US$ billion', series: [{ name: 'Exports', pts: tf.totals.X.filter((p) => p[0] >= (req.from ?? 1990)).map(([yr, v]) => [yr, v / 1e6] as [number, number]) }, { name: 'Imports', pts: tf.totals.M.filter((p) => p[0] >= (req.from ?? 1990)).map(([yr, v]) => [yr, v / 1e6] as [number, number]) }] }] });
      const x = totalAt(tf, 'X', y), m = totalAt(tf, 'M', y); if (x !== null && m !== null) { const bal = x - m; summary.push(`${nm[i]}: goods exports ${formatUsdThousand(x)}, imports ${formatUsdThousand(m)} in ${y}; a goods trade ${bal < 0 ? 'deficit' : 'surplus'} of ${formatUsdThousand(Math.abs(bal))}.`);
        const cn = (c: string) => all.find((q) => q.iso3 === c)?.name ?? c; const pe = partnerBreakdown(tf, 'X', py), pi = partnerBreakdown(tf, 'M', py), pg = productBreakdown(tf, 'X', y), pgi = productBreakdown(tf, 'M', y);
        if (pe?.rows[0]) summary.push(`Largest export destination (${py}): ${cn(pe.rows[0].iso3)}, ${(pe.rows[0].share * 100).toFixed(1)}% of ${nm[i]}’s goods exports${hhi(pe.rows) !== null ? `; export partner concentration index ${Math.round(hhi(pe.rows)!)} of 10,000` : ''}.`);
        if (pi?.rows[0]) summary.push(`Largest import source (${py}): ${cn(pi.rows[0].iso3)}, ${(pi.rows[0].share * 100).toFixed(1)}% of its goods imports.`);
        if (pg?.rows[0]) summary.push(`Largest export product group (${y}): ${pg.rows[0].label}, ${(pg.rows[0].share * 100).toFixed(1)}% of goods exports.${pgi?.rows[0] ? ` Largest import group: ${pgi.rows[0].label}, ${(pgi.rows[0].share * 100).toFixed(1)}% of goods imports.` : ''}`); }
      void conc;
    }
    if (summ) {
      const rows = Object.entries(summ).filter(([, r]) => r.X !== null).sort((a, b) => (b[1].X as number) - (a[1].X as number)).slice(0, 10).map(([iso, r]) => [all.find((c) => c.iso3 === iso)?.name ?? iso, formatUsdThousand(r.X as number), r.year]);
      const rows2 = Object.entries(summ).filter(([, r]) => r.M !== null).sort((a, b) => (b[1].M as number) - (a[1].M as number)).slice(0, 10).map(([iso, r]) => [all.find((c) => c.iso3 === iso)?.name ?? iso, formatUsdThousand(r.M as number), r.year]);
      sections.push({ heading: 'Largest goods traders in the data', tables: [{ caption: 'Top 10 by goods exports (latest reported year)', head: ['Country', 'Goods exports', 'Year'], rows }, { caption: 'Top 10 by goods imports (latest reported year)', head: ['Country', 'Goods imports', 'Year'], rows: rows2 }], paragraphs: ['Each country’s latest reported year is used, so years can differ. Economies without a WITS record are absent.'] });
    }
    title = `Global trade report: ${nm.join(', ')}`; subtitle = 'Goods trade, partners and concentration';
    method.push('Partner and product shares are shares of the named country’s own total goods exports or imports (its total with the whole world), not shares of world trade. The concentration index is the Herfindahl–Hirschman index over attributed country partners (sum of squared percentage shares, 0–10,000). Partner data exist only for 2000, 2005, 2010, 2015, 2020 and each country’s latest year.');
    limits.push('Goods only; services are not included. Values are US$ at current prices. The fuels group (HS 27) cannot be split into crude oil and refined products.');
  }

  if (req.type === 'risk') {
    const series = Object.fromEntries(await Promise.all(['debt', 'cab', 'extdebt', 'tradebal', 'imports', 'inflation', 'realrate', 'fdi', 'growth'].map(async (i) => [i, await ds.series(i)])));
    for (const i of ['debt', 'cab', 'extdebt', 'tradebal', 'imports', 'inflation', 'realrate', 'fdi', 'growth']) used.add(i);
    const rctx = makeCtx({ series, countries: new Set(all.filter((c) => !c.aggregate).map((c) => c.iso3)), summary: (await ds.summary()) ?? undefined, conc: (await ds.conc()) ?? undefined }); const tables = allTables(rctx);
    if (await ds.summary()) sources.push(WITS_SRC);
    for (const [i, iso] of isos.entries()) sections.push(riskSection(iso, nm[i], rctx, tables));
    sections.push({ heading: 'Volatility over time', charts: [{ title: 'Rolling 10-year standard deviation of GDP growth (percentage points)', unit: 'percentage points', series: isos.map((iso, i) => ({ name: nm[i], pts: rollingSd(series.growth[iso]) })).filter((s) => s.pts.length) }, { title: 'Rolling 10-year standard deviation of inflation (percentage points)', unit: 'percentage points', series: isos.map((iso, i) => ({ name: nm[i], pts: rollingSd(series.inflation[iso]) })).filter((s) => s.pts.length) }] });
    for (const [i, iso] of isos.entries()) { const r = assessCountry(iso, rctx, tables); const hi = r.categories.flatMap((c) => c.results).filter((x) => x.highQuartile).length; const cmp = r.categories.flatMap((c) => c.results).filter((x) => x.percentile !== null).length; summary.push(`${nm[i]}: ${hi} of ${cmp} comparable indicators are in the highest-exposure quartile among reporting countries (a relative position, not a rating).`); }
    title = `Economic exposure report: ${nm.join(', ')}`; subtitle = 'Exposure indicators by category';
    limits.push('There is no overall score or verdict. Relative position among reporting countries is not an absolute level of risk. Reserves, exchange-rate regime, banking-sector health, debt maturity and the currency of government debt are not in the data.');
  }

  if (req.type === 'scenario') {
    if (!req.scenario) throw new BuildError('bad-topic', 'Choose a scenario');
    const { res, name } = await scenarioResult(req.scenario, isos[0], req.params, ds); sources.push(WITS_SRC);
    const fmtV = (v: number | null, unit: string) => (v === null ? 'n/a' : unit === 'US$' ? fmtNumber(v, 'usd', 1) : Number(v.toPrecision(5)).toLocaleString('en-US'));
    const ORIG = { observation: 'Observation (published)', assumption: 'Assumption', model: 'Model result' } as const;
    sections.push({ heading: 'Scenario inputs', paragraphs: ['These values are assumptions set for this scenario. They are not predictions.'], tables: [{ head: ['Assumption', 'Value', 'Type'], rows: res.assumptions.map((a) => [a.label, a.value, ORIG[a.origin]]) }] });
    sections.push({ heading: 'Baseline and scenario results', tables: [{ head: ['Measure', 'Baseline', 'Scenario', 'Unit', 'Type', 'Note'], rows: res.rows.map((r) => [r.label, fmtV(r.before, r.unit), fmtV(r.after, r.unit), r.unit, ORIG[r.origin], r.note ?? '']) }] });
    sections.push({ heading: 'Formulas', paragraphs: res.formulas }); sections.push({ heading: 'Warnings', paragraphs: res.warnings.length ? res.warnings : ['None beyond the general limitations.'] });
    if (res.explanation.length) sections.push({ heading: 'Explanation', paragraphs: res.explanation });
    summary.push('THIS IS A HYPOTHETICAL SCENARIO, NOT A FORECAST. The results show a simplified first-round calculation under the stated assumptions.', `${res.title} for ${name}: ${res.rows.filter((r) => r.origin === 'model').length} model results are listed against observed baselines.`);
    title = `Scenario report: ${res.title}, ${name}`; subtitle = 'Simplified model, not a forecast'; method.push('Baselines are published observations (World Bank WDI and WITS) with their years. Results are computed with the formulas listed, using the assumptions shown.');
    limits.push('First-round accounting only: no feedback effects, policy responses or time path. Elasticities and pass-through values are uncertain and are labelled assumptions.');
  }

  method.push(...(req.type === 'risk' ? riskMethod() : []));
  limits.push(NOT_ADVICE);
  const meta = await ds.meta?.() ?? null; const dd: string[] = []; const seen = new Set<string>();
  for (const id of used) { const m = meta?.[id]; if (m) { const k = `${m.apiLastUpdated}|${m.fetchedAt.slice(0, 10)}`; if (!seen.has(k)) { seen.add(k); dd.push(`World Bank WDI: API last updated ${m.apiLastUpdated}; snapshot downloaded ${m.fetchedAt.slice(0, 10)}.`); } } }
  if (sources.includes(WITS_SRC)) { const f = await ds.tradeFetchedAt?.(); dd.push(`World Bank WITS trade snapshot${f ? ` downloaded ${f.slice(0, 10)}` : ''}; each country’s latest reported year is shown beside its values.`); }
  const codes = [...used].map((id) => ind(id)).filter(Boolean).map((d) => ({ label: `World Bank WDI ${d.code}: ${d.label}`, url: `https://data.worldbank.org/indicator/${d.code}` }));
  return { type: req.type, title, subtitle, generatedAt: now.toISOString(), objective, countries: nm, summary, sections: sections.filter((s) => s.paragraphs?.length || s.tables?.length || s.charts?.length), methodology: method, limitations: limits, sources: [...sources, ...codes], dataDates: dd };
}

function riskSection(iso: string, name: string, ctx: ReturnType<typeof makeCtx>, tables: ReturnType<typeof allTables>): ReportSection {
  const r = assessCountry(iso, ctx, tables);
  return {
    heading: `${name}: exposure indicators`,
    paragraphs: [`There is no overall score. “Position” is the share of reporting countries with a less exposed value (0–100); the highest-exposure quartile starts at ${HIGH_QUARTILE}. Indicators older than ${STALE_YEARS} years before the best-covered year are excluded.`],
    tables: CATEGORY_ORDER.map((c) => { const cat = r.categories.find((x) => x.category === c)!; return { caption: `${CATEGORY_LABEL[c]}. ${cat.statement}`, head: ['Indicator', 'Value', 'Observation or window', 'Type', 'Position (0–100)'], rows: cat.results.map((x) => [x.def.label, x.value ? `${x.value.value.toFixed(x.def.decimals)}${x.def.unit === 'pct' ? '%' : x.def.unit === 'pp' ? ' pp' : ''}` : MISSING_TEXT[x.missing!], x.value?.basis ?? '', x.def.derived ? 'Derived' : 'Observed', x.percentile !== null ? Math.round(x.percentile) : x.value ? 'context only' : '']) }; }),
  };
}
const riskMethod = () => ['Exposure position: for indicators where a higher (or lower) value plausibly means more exposure, a country’s position is the mid-rank share of reporting countries with a less exposed value. Indicators with no clear direction are shown for context and not counted. The category statement counts indicators in the highest-exposure quartile only when at least three are comparable.'];
const insightMethod = () => [`Noteworthy-change rules: inflation — ${THRESHOLDS.inflation}; growth — ${THRESHOLDS.growth}; volatility — ${THRESHOLDS.volatility}; debt — ${THRESHOLDS.debt}; current account — ${THRESHOLDS.cab}; trade balance — ${THRESHOLDS.tradeBalance}; import concentration — ${THRESHOLDS.concentration}.`];

// ------------------------------------------------------------------ CSV
const esc = (s: string | number) => { const t = String(s); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
/** All tables and chart series of a report in one CSV, each block preceded by a title row. Metadata, sources and dates are included. */
export function reportCsv(r: Report): string {
  const L: string[] = [];
  const row = (...c: (string | number)[]) => L.push(c.map(esc).join(','));
  row('MacroVista research report'); row('Title', r.title); row('Generated', r.generatedAt); row('Prepared by', 'MacroVista, a Rudra Labs project'); row('Objective', r.objective); row('Countries', r.countries.join('; ')); L.push('');
  r.summary.forEach((s, i) => row(i === 0 ? 'Summary' : '', s)); L.push('');
  for (const s of r.sections) {
    for (const t of s.tables ?? []) { row('Table', `${s.heading}${t.caption ? ` / ${t.caption}` : ''}`); row(...t.head); t.rows.forEach((x) => row(...x)); if (t.note) row('Note', t.note); L.push(''); }
    for (const c of s.charts ?? []) { const years = [...new Set(c.series.flatMap((x) => x.pts.map((p) => p[0])))].sort((a, b) => a - b); row('Chart data', `${s.heading} / ${c.title}`); row('year', ...c.series.map((x) => x.name)); for (const y of years) row(y, ...c.series.map((x) => x.pts.find((p) => p[0] === y)?.[1] ?? '')); L.push(''); }
  }
  r.dataDates.forEach((d, i) => row(i === 0 ? 'Data dates' : '', d)); r.sources.forEach((s, i) => row(i === 0 ? 'Sources' : '', s.label, s.url ?? '')); r.limitations.forEach((s, i) => row(i === 0 ? 'Limitations' : '', s));
  return L.join('\n') + '\n';
}

export const reportFileName = (r: Report, ext: string) => `macrovista-${r.type}-${r.countries.join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}-${r.generatedAt.slice(0, 10)}.${ext}`;
