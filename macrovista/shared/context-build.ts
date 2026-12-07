/**
 * Context builders for the economic analyst.
 *
 *   question -> resolveTopic -> builders -> real snapshot data -> shared analytical engine -> AnalystContext
 *
 * Every number in a context comes from the snapshot files (World Bank WDI, WITS) or from the existing engines (risk, scenarios, trade).
 * Builders never estimate or fill gaps; they list what is missing. They run on the server (Pages Function) against the same /data files the site serves,
 * so the browser cannot supply its own "facts".
 */
import type { AnalystContext, ContextFact, SourceRef } from './analyst-context';
import { ANALYST_RULES, scenarioContext } from './analyst-context';
import { allTables, assessCountry, makeCtx, CATEGORY_LABEL, STALE_YEARS, type RiskTradeInput } from './risk';
import {
  buildBaseline, currencyDepreciation, DISRUPT_DEFAULTS, FX_DEFAULTS, globalRecession, interestRates, oilShock, OIL_DEFAULTS, olsBeta, RANGE, RATE_DEFAULTS, RECESSION_DEFAULTS, regionExposure, tradeDisruption, type Result,
} from './scenarios';
import { rankAt, referenceYear } from './stats';
import { balanceAt, bilateralWith, hhi, partnerBreakdown, partnerYears, productBreakdown, totalAt, tradeGrowthPct, type TradeFile } from './trade';
import type { Country, IndicatorDef, Point, SeriesMap } from './types';
import registry from './registry.json';

export interface DataSource {
  countries(): Promise<Country[]>;
  series(id: string): Promise<SeriesMap>;
  trade(iso3: string): Promise<TradeFile | null>;
  summary(): Promise<RiskTradeInput['summary'] | null>;
  conc(): Promise<RiskTradeInput['conc'] | null>;
}

export type Topic =
  | { type: 'auto' }
  | { type: 'country'; iso3: string }
  | { type: 'compare'; iso3s: string[]; indicators?: string[] }
  | { type: 'indicator'; indicator: string; iso3s: string[] }
  | { type: 'trade'; iso3: string; partner?: string }
  | { type: 'risk'; iso3s: string[] }
  | { type: 'scenario'; scenario: 'oil' | 'fx' | 'rates' | 'recession' | 'disruption'; iso3: string; params?: Record<string, number | string | boolean> };

const INDS = registry.indicators as IndicatorDef[];
const ind = (id: string) => INDS.find((i) => i.id === id);
export const KNOWN_INDICATORS = INDS.map((i) => i.id);
export class BuildError extends Error { constructor(public code: 'bad-topic' | 'no-data', message: string) { super(message); } }

const WDI: SourceRef = { label: 'World Bank World Development Indicators', url: 'https://databank.worldbank.org/source/world-development-indicators' };
const WITS: SourceRef = { label: 'World Bank WITS TradeStats (UN Comtrade data)', url: 'https://wits.worldbank.org' };
const last = (p?: Point[]) => (p && p.length ? p[p.length - 1] : null);
const unitOf = (i: IndicatorDef) => i.unit;
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

function fact(id: string, label: string, value: number | string | null, unit: string, origin: ContextFact['origin'], year?: number | null, source?: string, group?: string): ContextFact {
  return { id, label, value, unit, origin, year: year ?? null, source, group };
}
const base = (kind: AnalystContext['kind'], title: string, subject: string, facts: ContextFact[], sources: SourceRef[], missing: string[], warnings: string[] = [], formulas: string[] = []): AnalystContext =>
  ({ kind, title, subject, facts, formulas, warnings, rules: ANALYST_RULES, sources, missing });

async function nameOf(ds: DataSource, iso: string): Promise<string> {
  const c = (await ds.countries()).find((x) => x.iso3 === iso);
  if (!c || c.aggregate) throw new BuildError('bad-topic', `Unknown country code ${iso}`);
  return c.name;
}

// ------------------------------------------------------------------ country profile
const KEY = ['gdp', 'gdppc', 'growth', 'inflation', 'unemployment', 'debt', 'cab', 'tradebal', 'exports', 'imports', 'fdi', 'pop'];
const HIST = ['growth', 'inflation', 'gdppc'];
export async function countryContext(iso: string, ds: DataSource): Promise<AnalystContext> {
  const name = await nameOf(ds, iso);
  const facts: ContextFact[] = []; const missing: string[] = [];
  for (const id of KEY) {
    const d = ind(id)!; const pts = (await ds.series(id))[iso]; const l = last(pts);
    if (!l) { missing.push(`${d.label} is not reported for ${name}.`); continue; }
    facts.push(fact(`${id}.latest`, `${d.label} (${d.basis ?? d.unit})`, l[1], unitOf(d), 'observation', l[0], `World Bank WDI ${d.code}`, `${id}`));
  }
  for (const id of HIST) {
    const d = ind(id)!; const pts = ((await ds.series(id))[iso] ?? []).slice(-8);
    for (const [y, v] of pts) facts.push(fact(`${id}.${y}`, `${d.label}, ${y}`, v, unitOf(d), 'observation', y, `World Bank WDI ${d.code}`, `${id}`));
  }
  const g = ((await ds.series('growth'))[iso] ?? []).slice(-10);
  if (g.length >= 5) facts.push(fact('growth.avg10', `Average real GDP growth over the latest ${g.length} observed years (${g[0][0]}–${g[g.length - 1][0]})`, mean(g.map((p) => p[1])), '% a year', 'derived', g[g.length - 1][0], 'MacroVista calculation from World Bank WDI', 'growth'));
  return base('country-profile', 'Country economic profile', name, facts, [WDI], missing, ['Values are the latest each series reports for this country; years differ between indicators. GDP and GDP per capita are in current US dollars, so they are not adjusted for inflation.']);
}

// ------------------------------------------------------------------ indicator (single indicator, one or more countries)
export async function indicatorContext(indicator: string, iso3s: string[], ds: DataSource): Promise<AnalystContext> {
  const d = ind(indicator); if (!d) throw new BuildError('bad-topic', `Unknown indicator ${indicator}`);
  if (!iso3s.length || iso3s.length > 6) throw new BuildError('bad-topic', 'Choose between one and six countries');
  const s = await ds.series(indicator); const countries = await ds.countries();
  const real = new Set(countries.filter((c) => !c.aggregate).map((c) => c.iso3));
  const ref = referenceYear(Object.fromEntries(Object.entries(s).filter(([k]) => real.has(k))), new Set(), 100);
  const facts: ContextFact[] = []; const missing: string[] = []; const names: string[] = [];
  for (const iso of iso3s) {
    const name = await nameOf(ds, iso); names.push(name);
    const pts = s[iso] ?? []; if (!pts.length) { missing.push(`${d.label} is not reported for ${name}.`); continue; }
    const w = pts.slice(-15); const grp = `${indicator}.${iso}`;
    for (const [y, v] of w) facts.push(fact(`${grp}.${y}`, `${name}: ${d.label}, ${y}`, v, unitOf(d), 'observation', y, `World Bank WDI ${d.code}`, grp));
    const lo = w.reduce((a, b) => (b[1] < a[1] ? b : a)), hi = w.reduce((a, b) => (b[1] > a[1] ? b : a));
    facts.push(fact(`${grp}.min`, `${name}: lowest value in ${w[0][0]}–${w[w.length - 1][0]}`, lo[1], unitOf(d), 'derived', lo[0], 'MacroVista calculation', grp), fact(`${grp}.max`, `${name}: highest value in ${w[0][0]}–${w[w.length - 1][0]}`, hi[1], unitOf(d), 'derived', hi[0], 'MacroVista calculation', grp));
    if (ref !== null && real.has(iso)) {
      const at = pts.find((p) => p[0] === ref);
      if (at) {
        const rows = rankAt(s, ref, { exclude: new Set(countries.filter((c) => c.aggregate).map((c) => c.iso3)), dir: 'desc', n: 1000 });
        const pos = rows.findIndex((r) => r.iso3 === iso) + 1;
        if (pos) facts.push(fact(`${grp}.rank`, `${name}: rank by ${d.label} in ${ref} (1 = highest) among countries reporting`, pos, `of ${rows.length}`, 'derived', ref, 'MacroVista calculation', `${grp}.rank`));
      } else missing.push(`${name} has no ${ref} observation, so it is not ranked against other countries.`);
    }
  }
  return base('indicator', `Indicator: ${d.label}`, names.join(', '), facts, [{ label: `World Bank WDI ${d.code}`, url: `https://data.worldbank.org/indicator/${d.code}` }, WDI], missing,
    [d.basis ?? d.unit, `Up to the latest 15 observed years per country are listed. ${d.tip}`.trim()]);
}

// ------------------------------------------------------------------ comparison (several countries, several indicators)
export async function comparisonContext(iso3s: string[], indicators: string[] | undefined, ds: DataSource): Promise<AnalystContext> {
  if (iso3s.length < 2 || iso3s.length > 6) throw new BuildError('bad-topic', 'Choose between two and six countries to compare');
  const inds = (indicators?.length ? indicators : ['gdppc', 'growth', 'inflation', 'unemployment', 'debt', 'cab', 'tradebal']).filter((i) => ind(i)).slice(0, 8);
  const facts: ContextFact[] = []; const missing: string[] = []; const names: string[] = [];
  for (const iso of iso3s) names.push(await nameOf(ds, iso));
  for (const id of inds) {
    const d = ind(id)!; const s = await ds.series(id);
    iso3s.forEach((iso, n) => {
      const l = last(s[iso]); const grp = `${id}`;
      if (!l) { missing.push(`${d.label} is not reported for ${names[n]}.`); return; }
      facts.push(fact(`${id}.${iso}`, `${names[n]}: ${d.label}`, l[1], unitOf(d), 'observation', l[0], `World Bank WDI ${d.code}`, grp));
    });
  }
  return base('comparison', 'Country comparison', names.join(' and '), facts, [WDI], missing, ['Each value is the latest the series reports for that country; the year is shown and differs between countries. Compare years before drawing conclusions.', 'Nominal (current US$), real (constant prices), per-person and percent-of-GDP values are not interchangeable; the unit is stated for each.']);
}

// ------------------------------------------------------------------ trade
export async function tradeContext(iso: string, partner: string | undefined, ds: DataSource): Promise<AnalystContext> {
  const name = await nameOf(ds, iso); const f = await ds.trade(iso);
  if (!f) return base('trade-profile', 'Goods trade profile', name, [], [WITS], [`No WITS goods-trade record exists for ${name}.`], ['Goods trade only; services are not included.']);
  const y = f.latestYear; const facts: ContextFact[] = []; const missing: string[] = [];
  const names = Object.fromEntries((await ds.countries()).map((c) => [c.iso3, c.name]));
  const src = 'World Bank WITS (UN Comtrade data)'; const usd = 'US$ thousand';
  for (const fl of ['X', 'M'] as const) { const v = totalAt(f, fl, y); if (v !== null) facts.push(fact(`total.${fl}`, `${name}: goods ${fl === 'X' ? 'exports' : 'imports'}, world total`, v, usd, 'observation', y, src, `total.${fl}`)); }
  const bal = balanceAt(f, y); if (bal !== null) facts.push(fact('total.bal', `${name}: goods trade balance (exports minus imports)`, bal, usd, 'derived', y, 'MacroVista calculation', 'total.bal'));
  for (const fl of ['X', 'M'] as const) { const g = tradeGrowthPct(f, fl, Math.max(f.firstYear, 2000), y); if (g !== null) facts.push(fact(`growth.${fl}`, `${name}: change in goods ${fl === 'X' ? 'exports' : 'imports'}, ${Math.max(f.firstYear, 2000)} to ${y}`, g, '%', 'derived', y, 'MacroVista calculation')); }
  const py = partnerYears(f).at(-1);
  if (py) for (const fl of ['X', 'M'] as const) {
    const pb = partnerBreakdown(f, fl, py); if (!pb) continue;
    pb.rows.slice(0, 5).forEach((r, i) => { facts.push(fact(`partner.${fl}.${r.iso3}`, `${name}: ${fl === 'X' ? 'exports to' : 'imports from'} ${names[r.iso3] ?? r.iso3}`, r.value, usd, 'observation', py, src, `partner.${fl}`)); facts.push(fact(`partnershare.${fl}.${r.iso3}`, `${name}: share of goods ${fl === 'X' ? 'exports going to' : 'imports coming from'} ${names[r.iso3] ?? r.iso3}`, r.share * 100, '% of world total', 'derived', py, 'MacroVista calculation')); void i; });
    const h = hhi(pb.rows); if (h !== null) facts.push(fact(`hhi.${fl}`, `${name}: ${fl === 'X' ? 'export' : 'import'} partner concentration (Herfindahl–Hirschman index, 0–10,000)`, h, 'index', 'derived', py, 'MacroVista calculation'));
  } else missing.push(`No partner breakdown is available for ${name}.`);
  for (const fl of ['X', 'M'] as const) {
    const pr = productBreakdown(f, fl, y); if (!pr) continue;
    pr.rows.slice(0, 5).forEach((r) => facts.push(fact(`product.${fl}.${r.code}`, `${name}: ${r.label} share of goods ${fl === 'X' ? 'exports' : 'imports'}`, r.share * 100, '% of world total', 'derived', y, 'MacroVista calculation from WITS')));
  }
  if (partner) {
    const pf = await ds.trade(partner); const pName = names[partner] ?? partner; const py2 = py ?? y;
    const b = bilateralWith(f, partner, pf, py2);
    const add = (id: string, label: string, v: number | null) => { if (v !== null) facts.push(fact(id, label, v, usd, 'observation', py2, src, `bilateral`)); };
    add("bi.exp", `${name} reports exports to ${pName}`, b.reportedByA.exportsToB); add("bi.imp", `${name} reports imports from ${pName}`, b.reportedByA.importsFromB);
    if (b.reportedByB) { add('bi.mexp', `${pName} reports exports to ${name}`, b.reportedByB.exportsToA); add('bi.mimp', `${pName} reports imports from ${name}`, b.reportedByB.importsFromA); }
    else missing.push(`${pName} has no WITS record, so the partner's own reported figures are not available.`);
  }
  return base('trade-profile', 'Goods trade profile', name + (partner ? ` and ${names[partner] ?? partner}` : ''), facts, [WITS], missing,
    ['Goods only; services are not included. Values are US$ thousand at current prices. Partner data exist only for selected years. The fuels group (HS 27) cannot be split into crude oil and refined products.']);
}

// ------------------------------------------------------------------ risk
export async function riskContext(iso3s: string[], ds: DataSource): Promise<AnalystContext> {
  if (!iso3s.length || iso3s.length > 3) throw new BuildError('bad-topic', 'Choose between one and three countries');
  const ids = ['debt', 'cab', 'extdebt', 'tradebal', 'imports', 'inflation', 'realrate', 'fdi', 'growth'];
  const series = Object.fromEntries(await Promise.all(ids.map(async (i) => [i, await ds.series(i)])));
  const countries = new Set((await ds.countries()).filter((c) => !c.aggregate).map((c) => c.iso3));
  const ctx = makeCtx({ series, countries, summary: (await ds.summary()) ?? undefined, conc: (await ds.conc()) ?? undefined });
  const tables = allTables(ctx); const facts: ContextFact[] = []; const missing: string[] = []; const names: string[] = []; const notes: string[] = [];
  for (const iso of iso3s) {
    const name = await nameOf(ds, iso); names.push(name); const risk = assessCountry(iso, ctx, tables);
    for (const c of risk.categories) {
      notes.push(`${name}, ${c.label}: ${c.statement}`);
      for (const r of c.results) {
        if (!r.value) { missing.push(`${name}: ${r.def.label} unavailable (${r.missing}).`); continue; }
        const unit = r.def.unit === 'pct' ? '%' : r.def.unit === 'pp' ? 'percentage points' : 'index';
        facts.push(fact(`risk.${iso}.${r.def.id}`, `${name}: ${r.def.label} (${CATEGORY_LABEL[r.def.category]}; ${r.value.basis})`, r.value.value, unit, r.def.derived ? 'derived' : 'observation', r.value.year, r.def.needs.join(', ')));
        if (r.percentile !== null) facts.push(fact(`risk.${iso}.${r.def.id}.pos`, `${name}: exposure position for ${r.def.label}, among ${r.peers} reporting countries (100 = most exposed)`, Math.round(r.percentile), 'of 100', 'derived', r.value.year, 'MacroVista calculation'));
      }
    }
  }
  return base('risk', 'Economic exposure indicators', names.join(', '), facts, [WDI, WITS], missing,
    ['There is no overall risk score. Exposure position is relative to other reporting countries, not an absolute threshold. Missing indicators are not treated as low exposure.', `Observations older than ${STALE_YEARS} years before the best-covered year are excluded.`, ...notes]);
}

// ------------------------------------------------------------------ scenario
const SCENARIO_SERIES = ['gdp', 'imports', 'exports', 'growth', 'inflation', 'debt', 'extdebt', 'gcf', 'consp', 'realrate', 'unemployment', 'cab'];
function numParam(p: Record<string, number | string | boolean> | undefined, key: string, dflt: number, range: readonly [number, number]): number {
  const v = p?.[key]; if (v === undefined) return dflt;
  const n = Number(v); if (!Number.isFinite(n) || n < range[0] || n > range[1]) throw new BuildError('bad-topic', `${key} must be between ${range[0]} and ${range[1]}`);
  return n;
}
export async function scenarioResult(scenario: string, iso: string, params: Record<string, number | string | boolean> | undefined, ds: DataSource): Promise<{ res: Result; name: string }> {
  const name = await nameOf(ds, iso); const f = await ds.trade(iso);
  if (!f) throw new BuildError('no-data', `No WITS trade record exists for ${name}, so the scenario engine cannot build a baseline.`);
  const ser = Object.fromEntries(await Promise.all(SCENARIO_SERIES.map(async (s) => [s, (await ds.series(s))[iso]])));
  const b = buildBaseline(iso, name, f, ser); const countries = await ds.countries();
  const regionOf = (i: string) => countries.find((c) => c.iso3 === i)?.region ?? ''; const nm = (i: string) => countries.find((c) => c.iso3 === i)?.name ?? i;
  const P = params;
  switch (scenario) {
    case 'oil': return { name, res: oilShock(b, { priceChangePct: numParam(P, 'priceChangePct', OIL_DEFAULTS.priceChangePct, RANGE.o1), passThrough: numParam(P, 'passThrough', OIL_DEFAULTS.passThrough, RANGE.o2), importDemandElasticity: numParam(P, 'importDemandElasticity', OIL_DEFAULTS.importDemandElasticity, RANGE.o3) }) };
    case 'fx': return { name, res: currencyDepreciation(b, { depreciationPct: numParam(P, 'depreciationPct', FX_DEFAULTS.depreciationPct, RANGE.f1), passThrough: numParam(P, 'passThrough', FX_DEFAULTS.passThrough, RANGE.f2), exportElasticity: numParam(P, 'exportElasticity', FX_DEFAULTS.exportElasticity, RANGE.f3), importElasticity: numParam(P, 'importElasticity', FX_DEFAULTS.importElasticity, RANGE.f4), fxDebtShare: numParam(P, 'fxDebtShare', FX_DEFAULTS.fxDebtShare, RANGE.f5) }) };
    case 'rates': return { name, res: interestRates(b, { changePp: numParam(P, 'changePp', RATE_DEFAULTS.changePp, RANGE.r1), repricingShare: numParam(P, 'repricingShare', RATE_DEFAULTS.repricingShare, RANGE.r2), growthSensitivity: numParam(P, 'growthSensitivity', RATE_DEFAULTS.growthSensitivity, RANGE.r3), years: numParam(P, 'years', RATE_DEFAULTS.years, RANGE.r4) }) };
    case 'recession': {
      const world = (await ds.series('growth'))['WLD']; const hist = olsBeta(ser.growth, world); const useHist = P?.useHistoricalBeta !== false && !!hist;
      const rc = { worldGrowthShockPp: numParam(P, 'worldGrowthShockPp', RECESSION_DEFAULTS.worldGrowthShockPp, RANGE.c1), beta: useHist ? (hist as NonNullable<typeof hist>).beta : numParam(P, 'beta', RECESSION_DEFAULTS.beta, RANGE.c2),
        tradeElasticity: numParam(P, 'tradeElasticity', RECESSION_DEFAULTS.tradeElasticity, RANGE.c3), commodityElasticity: numParam(P, 'commodityElasticity', RECESSION_DEFAULTS.commodityElasticity, RANGE.c4), okun: numParam(P, 'okun', RECESSION_DEFAULTS.okun, RANGE.c5) };
      return { name, res: globalRecession(b, f, regionOf, rc, hist) };
    }
    case 'disruption': {
      const partner = String(P?.partner ?? ''); if (!/^[A-Z]{3}$/.test(partner)) throw new BuildError('bad-topic', 'A trade partner (ISO3 code) is required');
      const top = new Set([...(partnerBreakdown(f, 'M', f.latestYear)?.rows ?? []).slice(0, 8), ...(partnerBreakdown(f, 'X', f.latestYear)?.rows ?? []).slice(0, 8)].map((r) => r.iso3));
      if (!top.has(partner)) throw new BuildError('bad-topic', 'The partner must be one of the main trading partners');
      const flows = P?.flows === 'imports' || P?.flows === 'exports' ? P.flows : 'both';
      return { name, res: tradeDisruption(b, f, { partner, flows, lossPct: numParam(P, 'lossPct', DISRUPT_DEFAULTS.lossPct, RANGE.d2), substitutionShare: numParam(P, 'substitutionShare', DISRUPT_DEFAULTS.substitutionShare, RANGE.d3), pricePremiumPct: numParam(P, 'pricePremiumPct', DISRUPT_DEFAULTS.pricePremiumPct, RANGE.d4), redirectShare: numParam(P, 'redirectShare', DISRUPT_DEFAULTS.redirectShare, RANGE.d5) }, nm) };
    }
  }
  throw new BuildError('bad-topic', 'Unknown scenario');
}
export async function scenarioTopicContext(scenario: string, iso: string, params: Record<string, number | string | boolean> | undefined, ds: DataSource): Promise<AnalystContext> {
  const { res, name } = await scenarioResult(scenario, iso, params, ds);
  const c = scenarioContext(res, name);
  c.warnings = [...c.warnings, 'These are results of a simplified model under the stated assumptions. They are not forecasts and not published statistics.'];
  return c;
}

// ------------------------------------------------------------------ general / education
export function generalContext(note?: string): AnalystContext {
  return base('general', 'General economics explanation', 'No platform data attached', [], [{ label: 'General economic concepts (no MacroVista dataset attached to this question)' }],
    [note ?? 'No country or dataset was identified in the question, so no figures can be given.'], ['Explain concepts in general terms only. Do not quote statistics. Suggest a country or indicator the user can select to get data-based answers.']);
}

// ------------------------------------------------------------------ resolving a free question
const ALIASES: Record<string, string> = { 'united states': 'USA', 'us': 'USA', 'usa': 'USA', 'america': 'USA', 'uk': 'GBR', 'britain': 'GBR', 'united kingdom': 'GBR', 'russia': 'RUS', 'south korea': 'KOR', 'korea': 'KOR', 'uae': 'ARE', 'turkey': 'TUR', 'vietnam': 'VNM', 'iran': 'IRN', 'egypt': 'EGY',
  'भारत': 'IND', 'इंडिया': 'IND', 'जर्मनी': 'DEU', 'जापान': 'JPN', 'ब्राज़ील': 'BRA', 'ब्राजील': 'BRA', 'चीन': 'CHN', 'अमेरिका': 'USA', 'रूस': 'RUS', 'फ्रांस': 'FRA', 'ब्रिटेन': 'GBR', 'पाकिस्तान': 'PAK', 'बांग्लादेश': 'BGD', 'श्रीलंका': 'LKA' };
export function detectCountries(q: string, countries: Country[]): string[] {
  const text = ` ${q.toLowerCase().replace(/['’]s\b/g, '').replace(/[^\p{L}\p{M}\p{N}\s'’-]/gu, ' ')} `; const hits: { i: number; iso: string }[] = [];
  const add = (needle: string, iso: string) => { const k = ` ${needle.toLowerCase()} `; const i = text.indexOf(k); if (i >= 0 && !hits.some((h) => h.iso === iso)) hits.push({ i, iso }); };
  for (const c of [...countries].filter((x) => !x.aggregate).sort((a, b) => b.name.length - a.name.length)) { if (c.name.length >= 4) add(c.name, c.iso3); }
  for (const [k, v] of Object.entries(ALIASES)) if (countries.some((c) => c.iso3 === v)) add(k, v);
  return hits.sort((a, b) => a.i - b.i).map((h) => h.iso).slice(0, 3);
}
const INTENTS: [string, RegExp][] = [
  ['risk', /\b(risk|vulnerab|exposure|fragil|crisis|stress)\w*|जोखिम|कमज़ोर|कमजोर/i], ['trade', /\b(trade|export|import|partner|tariff|deficit surplus)\w*|व्यापार|निर्यात|आयात/i],
  ['compare', /\b(compar|versus|vs\.?|than|against|differ)\w*|तुलना/i],
];
const IND_WORDS: [string, RegExp][] = [['inflation', /inflat|prices|cpi|महंगाई|मुद्रास्फीति/i], ['growth', /\bgrowth|gdp growth|वृद्धि/i], ['debt', /\bdebt|कर्ज|ऋण/i], ['unemployment', /unemploy|jobs|बेरोज़गारी|बेरोजगारी/i], ['cab', /current account/i], ['gdppc', /per capita|per person|income/i]];
/** Chooses the topic for a free-text question. The result only names countries and indicators that exist in the data; unknown things are never guessed. */
export function resolveTopic(question: string, countries: Country[]): Topic {
  const isos = detectCountries(question, countries); const intent = INTENTS.find(([, re]) => re.test(question))?.[0];
  const inds = IND_WORDS.filter(([, re]) => re.test(question)).map(([i]) => i);
  if (!isos.length) return { type: 'auto' };
  if (intent === 'risk') return { type: 'risk', iso3s: isos };
  if (intent === 'trade' && isos.length <= 2) return { type: 'trade', iso3: isos[0], partner: isos[1] };
  if (isos.length >= 2) return { type: 'compare', iso3s: isos, indicators: inds.length ? inds : undefined };
  if (inds.length) return { type: 'indicator', indicator: inds[0], iso3s: isos };
  return { type: 'country', iso3: isos[0] };
}

export async function buildContext(topic: Topic, question: string, ds: DataSource): Promise<{ ctx: AnalystContext; topic: Topic }> {
  let t = topic;
  if (t.type === 'auto') t = resolveTopic(question, await ds.countries());
  switch (t.type) {
    case 'auto': return { ctx: generalContext(), topic: t };
    case 'country': return { ctx: await countryContext(t.iso3, ds), topic: t };
    case 'compare': return { ctx: await comparisonContext(t.iso3s, t.indicators, ds), topic: t };
    case 'indicator': return { ctx: await indicatorContext(t.indicator, t.iso3s, ds), topic: t };
    case 'trade': return { ctx: await tradeContext(t.iso3, t.partner, ds), topic: t };
    case 'risk': return { ctx: await riskContext(t.iso3s, ds), topic: t };
    case 'scenario': return { ctx: await scenarioTopicContext(t.scenario, t.iso3, t.params, ds), topic: t };
  }
}
export { regionExposure };
