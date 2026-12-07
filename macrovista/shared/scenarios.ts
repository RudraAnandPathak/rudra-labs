/**
 * Economic Scenario Engine: simplified, transparent accounting models.
 *
 * What these are: first-round arithmetic on real baseline data using assumptions the user sets.
 * What these are NOT: forecasts. There are no feedback loops, no policy responses, no time dynamics beyond what is stated.
 * Every output line carries an `origin`:
 *   observation  = a number published by a statistical source (with its year)
 *   assumption   = a number the user (or a labelled default) supplied
 *   model        = computed here from observations and assumptions with the formula shown
 */
import type { Point } from './types';
import { totalAt, type TradeFile, partnerBreakdown, hhi } from './trade';

export type Origin = 'observation' | 'assumption' | 'model';
export interface Obs { value: number | null; year: number | null }
export interface Row { key: string; label: string; unit: string; origin: Origin; before: number | null; after: number | null; note?: string }
export interface Result {
  id: string; title: string; rows: Row[]; formulas: string[]; assumptions: { label: string; value: string; origin: Origin }[];
  warnings: string[]; explanation: string[];
}

/** Nearest observation at or before `year`, up to `maxLag` years earlier. The year used is always returned. */
export function obsAtOrBefore(pts: Point[] | undefined, year: number, maxLag = 3): Obs {
  if (!pts?.length) return { value: null, year: null };
  for (let y = year; y >= year - maxLag; y--) { const p = pts.find((q) => q[0] === y); if (p) return { value: p[1], year: y }; }
  return { value: null, year: null };
}

export interface Baseline {
  iso3: string; name: string; year: number;
  gdpUsd: Obs; importsPctGdp: Obs; exportsPctGdp: Obs; growth: Obs; inflation: Obs; debtPctGdp: Obs; extDebtPctGni: Obs;
  gcfPct: Obs; consPct: Obs; realRate: Obs; unemployment: Obs; currentAccountPctGdp: Obs;
  /** US$ (converted from US$ thousand) */
  exportsUsd: number | null; importsUsd: number | null; fuelExportsUsd: number | null; fuelImportsUsd: number | null;
}
const FUEL = '27-27_Fuels';
const lastVal = (pts: Point[] | undefined, y: number) => pts?.find((p) => p[0] === y)?.[1] ?? null;
export function buildBaseline(iso3: string, name: string, trade: TradeFile, s: Record<string, Point[] | undefined>): Baseline {
  const y = trade.latestYear;
  const x = totalAt(trade, 'X', y), m = totalAt(trade, 'M', y);
  const fx = lastVal(trade.products.X[FUEL], y), fm = lastVal(trade.products.M[FUEL], y);
  return {
    iso3, name, year: y,
    gdpUsd: obsAtOrBefore(s.gdp, y), importsPctGdp: obsAtOrBefore(s.imports, y), exportsPctGdp: obsAtOrBefore(s.exports, y),
    growth: obsAtOrBefore(s.growth, y), inflation: obsAtOrBefore(s.inflation, y), debtPctGdp: obsAtOrBefore(s.debt, y, 5),
    extDebtPctGni: obsAtOrBefore(s.extdebt, y, 3), gcfPct: obsAtOrBefore(s.gcf, y), consPct: obsAtOrBefore(s.consp, y),
    realRate: obsAtOrBefore(s.realrate, y, 3), unemployment: obsAtOrBefore(s.unemployment, y), currentAccountPctGdp: obsAtOrBefore(s.cab, y),
    exportsUsd: x === null ? null : x * 1000, importsUsd: m === null ? null : m * 1000,
    fuelExportsUsd: fx === null ? null : fx * 1000, fuelImportsUsd: fm === null ? null : fm * 1000,
  };
}
const pctOf = (v: number | null, gdp: number | null) => (v === null || gdp === null || gdp <= 0 ? null : (v / gdp) * 100);
const yrs = (o: Obs) => (o.year === null ? 'n/a' : String(o.year));

/* ------------------------------------------------------------------ A. Oil price shock */
export interface OilInputs { priceChangePct: number; passThrough: number; importDemandElasticity: number }
export const OIL_DEFAULTS: OilInputs = { priceChangePct: 30, passThrough: 0.5, importDemandElasticity: 0 };
export function oilShock(b: Baseline, p: OilInputs): Result {
  const dp = p.priceChangePct / 100, e = p.importDemandElasticity;
  const warnings: string[] = [];
  const gdp = b.gdpUsd.value;
  const fm0 = b.fuelImportsUsd, fx0 = b.fuelExportsUsd;
  if (fm0 === null || fx0 === null) warnings.push('Fuel trade values are missing for this country, so no oil-shock calculation can be made.');
  if (e * dp >= 1) warnings.push('The chosen demand elasticity and price rise would remove all fuel import volume; the result is capped at zero volume.');
  const fm1 = fm0 === null ? null : fm0 * (1 + dp) * Math.max(0, 1 - e * dp);
  const fx1 = fx0 === null ? null : fx0 * (1 + dp);
  const dNet = fm0 === null || fx0 === null || fm1 === null || fx1 === null ? null : (fx1 - fx0) - (fm1 - fm0);
  const bal0 = b.exportsUsd !== null && b.importsUsd !== null ? b.exportsUsd - b.importsUsd : null;
  const bal1 = bal0 === null || dNet === null ? null : bal0 + dNet;
  const bill0 = pctOf(fm0, gdp), bill1 = pctOf(fm1, gdp);
  const cpi = fm0 === null || fm1 === null || gdp === null ? null : p.passThrough * (((fm1 - fm0) / gdp) * 100);
  if (gdp === null) warnings.push('No GDP observation near this trade year, so results are shown in dollars but not as a share of GDP.');
  if (fm0 !== null && fx0 !== null && Math.abs(fx0 - fm0) < 0.02 * Math.max(fx0, fm0, 1)) warnings.push('This country’s fuel exports and imports are nearly equal, so the net effect is close to zero.');
  const net = fm0 !== null && fx0 !== null ? (fx0 > fm0 ? 'net exporter' : 'net importer') : 'unknown';
  return {
    id: 'oil', title: 'Oil price shock',
    rows: [
      { key: 'fuelX', label: 'Fuel exports', unit: 'US$', origin: 'model', before: fx0, after: fx1, note: `baseline: observation, WITS ${b.year}` },
      { key: 'fuelM', label: 'Fuel imports (energy import bill)', unit: 'US$', origin: 'model', before: fm0, after: fm1 },
      { key: 'net', label: 'Net fuel trade (exports minus imports)', unit: 'US$', origin: 'model', before: fm0 === null || fx0 === null ? null : fx0 - fm0, after: fm1 === null || fx1 === null ? null : fx1 - fm1 },
      { key: 'bal', label: 'Goods trade balance (all products)', unit: 'US$', origin: 'model', before: bal0, after: bal1, note: 'non-fuel trade held constant' },
      { key: 'bill', label: 'Fuel import bill', unit: '% of GDP', origin: 'model', before: bill0, after: bill1, note: `GDP year ${yrs(b.gdpUsd)}` },
      { key: 'cpi', label: 'One-off consumer price pressure (first round)', unit: 'percentage points of price level', origin: 'model', before: 0, after: cpi },
    ],
    formulas: [
      'Fuel imports after = Fuel imports before × (1 + Δp) × (1 − e × Δp)',
      'Fuel exports after = Fuel exports before × (1 + Δp)   (export volumes held fixed)',
      'Change in net fuel trade = ΔFuel exports − ΔFuel imports',
      'Price pressure (pp) = k × (ΔFuel imports ÷ GDP) × 100',
      'Δp = oil price change, e = import demand elasticity, k = share of the extra import cost passed to consumer prices',
    ],
    assumptions: [
      { label: 'Oil price change', value: `${p.priceChangePct}%`, origin: 'assumption' },
      { label: 'Import demand elasticity e', value: String(e), origin: 'assumption' },
      { label: 'Pass-through share k', value: String(p.passThrough), origin: 'assumption' },
      { label: 'Fuel trade proxy', value: 'WITS product group “Fuels” (HS 27: crude, refined products, gas, coal) moves one-for-one with the oil price', origin: 'assumption' },
    ],
    warnings,
    explanation: [
      `${b.name} is a ${net} of fuels in the ${b.year} trade data. A higher oil price raises the value of fuel exports and fuel imports by the same percentage when quantities are fixed, so the gain or loss depends on which is larger.`,
      'Gas and coal are inside the “Fuels” group and do not follow crude prices exactly; refining, subsidies, taxes and contracts mean consumer prices respond with delays and by different amounts.',
      'This is a first-round accounting result. It leaves out changes in output, exchange rates, central-bank action and second-round wage and price effects.',
    ],
  };
}

/* ------------------------------------------------------------------ B. Currency depreciation */
export interface FxInputs { depreciationPct: number; passThrough: number; exportElasticity: number; importElasticity: number; fxDebtShare: number }
export const FX_DEFAULTS: FxInputs = { depreciationPct: 15, passThrough: 0.3, exportElasticity: 0.5, importElasticity: 0.5, fxDebtShare: 1 };
export function currencyDepreciation(b: Baseline, p: FxInputs): Result {
  const warnings: string[] = [];
  const d = Math.min(Math.max(p.depreciationPct, 0), 95) / 100;
  if (p.depreciationPct !== d * 100) warnings.push('Depreciation was limited to between 0% and 95%.');
  const f = 1 / (1 - d) - 1;                                    // rise in local-currency price of a US$
  const m = b.importsPctGdp.value;
  const cpi = m === null ? null : p.passThrough * (m / 100) * f * 100;   // percentage points of price level
  const r = cpi === null ? null : Math.max(0, d * 100 - cpi);            // real depreciation, pp (stylised)
  const X0 = b.exportsUsd, M0 = b.importsUsd;
  const X1 = X0 === null || r === null ? null : X0 * (1 + (p.exportElasticity * r) / 100);
  const M1 = M0 === null || r === null ? null : M0 * Math.max(0, 1 - (p.importElasticity * r) / 100);
  const bal0 = X0 !== null && M0 !== null ? X0 - M0 : null, bal1 = X1 !== null && M1 !== null ? X1 - M1 : null;
  const gdp = b.gdpUsd.value;
  const ext = b.extDebtPctGni.value;
  const extAfter = ext === null ? null : ext * (1 + p.fxDebtShare * f);
  if (ext === null) warnings.push('No external-debt figure is published for this country (the series covers low- and middle-income economies), so debt exposure is not calculated.');
  if (m === null) warnings.push('No imports-to-GDP observation, so price pressure and real depreciation cannot be calculated.');
  if (p.exportElasticity + p.importElasticity < 1) warnings.push('The elasticities sum to less than 1 (the Marshall–Lerner condition). In dollar terms the model’s balance still improves because dollar prices are held fixed; the larger effect is the rise in the local-currency import bill shown below.');
  return {
    id: 'fx', title: 'Currency depreciation',
    rows: [
      { key: 'localPrice', label: 'Local-currency price of US$-priced goods', unit: '% change', origin: 'model', before: 0, after: f * 100 },
      { key: 'cpi', label: 'One-off consumer price pressure (first round)', unit: 'percentage points of price level', origin: 'model', before: 0, after: cpi, note: `imports ${m === null ? 'n/a' : m.toFixed(1)}% of GDP, ${yrs(b.importsPctGdp)}` },
      { key: 'real', label: 'Real depreciation (nominal less price pressure)', unit: 'percentage points', origin: 'model', before: 0, after: r },
      { key: 'X', label: 'Goods exports (US$ prices fixed)', unit: 'US$', origin: 'model', before: X0, after: X1 },
      { key: 'M', label: 'Goods imports (US$ prices fixed)', unit: 'US$', origin: 'model', before: M0, after: M1 },
      { key: 'bal', label: 'Goods trade balance', unit: 'US$', origin: 'model', before: bal0, after: bal1 },
      { key: 'balGdp', label: 'Goods trade balance', unit: '% of GDP', origin: 'model', before: pctOf(bal0, gdp), after: pctOf(bal1, gdp) },
      { key: 'ext', label: 'External debt, local-currency terms', unit: '% of GNI', origin: 'model', before: ext, after: extAfter, note: `observation ${yrs(b.extDebtPctGni)}` },
    ],
    formulas: [
      'Local price of US$ rises by f = 1 ÷ (1 − d) − 1',
      'Price pressure (pp) = φ × (Imports ÷ GDP) × f × 100',
      'Real depreciation (pp) = max(0, d × 100 − price pressure)',
      'Exports after = Exports × (1 + εx × real depreciation ÷ 100);  Imports after = Imports × (1 − εm × real depreciation ÷ 100)',
      'External debt after = External debt × (1 + s × f)',
      'd = depreciation against the US$, φ = pass-through, εx and εm = export and import volume elasticities, s = share of external debt in foreign currency',
    ],
    assumptions: [
      { label: 'Depreciation d', value: `${(d * 100).toFixed(1)}%`, origin: 'assumption' },
      { label: 'Pass-through φ', value: String(p.passThrough), origin: 'assumption' },
      { label: 'Export elasticity εx', value: String(p.exportElasticity), origin: 'assumption' },
      { label: 'Import elasticity εm', value: String(p.importElasticity), origin: 'assumption' },
      { label: 'Foreign-currency share of external debt s', value: String(p.fxDebtShare), origin: 'assumption' },
      { label: 'Invoicing', value: 'Export and import prices are fixed in US$, so only volumes change', origin: 'assumption' },
    ],
    warnings,
    explanation: [
      `If the currency of ${b.name} loses ${(d * 100).toFixed(0)}% of its US$ value, a US$ costs ${(f * 100).toFixed(1)}% more local currency. Imported goods and foreign-currency debt become more expensive in local terms.`,
      'Exports can gain price competitiveness, but volumes usually respond slowly (the “J-curve”), and exporters that rely on imported inputs gain less. The elasticities are the most uncertain numbers in this model; real values differ across countries and over time.',
      'Foreign-currency debt is shown as an upper bound when the share is set to 1, because part of external debt may be in local currency or hedged.',
    ],
  };
}

/* ------------------------------------------------------------------ C. Interest rates */
export interface RateInputs { changePp: number; repricingShare: number; growthSensitivity: number; years: number }
export const RATE_DEFAULTS: RateInputs = { changePp: 2, repricingShare: 0.3, growthSensitivity: 0.3, years: 2 };
export function interestRates(b: Baseline, p: RateInputs): Result {
  const warnings: string[] = [];
  const debt = b.debtPctGdp.value;
  const extra = debt === null ? null : (p.changePp / 100) * debt * p.repricingShare;      // % of GDP, first year
  const growth0 = b.growth.value;
  const dg = -p.growthSensitivity * p.changePp;                                            // pp per year
  const rr0 = b.realRate.value;
  if (debt === null) warnings.push('No central-government debt observation for this country, so borrowing-cost effects on public finances are not calculated.');
  if (rr0 === null) warnings.push('No real interest rate observation for this country; the baseline rate is shown as not available.');
  if (growth0 === null) warnings.push('No GDP growth observation for this trade year.');
  return {
    id: 'rates', title: 'Interest-rate change',
    rows: [
      { key: 'rr', label: 'Real interest rate', unit: '%', origin: 'model', before: rr0, after: rr0 === null ? null : rr0 + p.changePp, note: `observation ${yrs(b.realRate)}; inflation held constant` },
      { key: 'extra', label: 'Extra government interest cost in year 1', unit: '% of GDP', origin: 'model', before: 0, after: extra, note: debt === null ? undefined : `central-government debt ${debt.toFixed(1)}% of GDP, ${yrs(b.debtPctGdp)}` },
      { key: 'cumInt', label: 'Cumulative extra interest over the horizon', unit: '% of GDP', origin: 'model', before: 0, after: extra === null ? null : extra * p.years, note: 'rates held for the whole horizon; debt stock held constant' },
      { key: 'growth', label: 'GDP growth per year', unit: '%', origin: 'model', before: growth0, after: growth0 === null ? null : growth0 + dg },
      { key: 'level', label: 'GDP level versus baseline after the horizon', unit: '%', origin: 'model', before: 0, after: dg * p.years },
      { key: 'uip', label: 'Currency path implied by uncovered interest parity', unit: '% expected depreciation per year', origin: 'model', before: 0, after: p.changePp, note: 'identity; weak empirical support' },
    ],
    formulas: [
      'Extra interest (% GDP) = (Δr ÷ 100) × Debt ÷ GDP × s',
      'Growth after = Growth before − θ × Δr',
      'GDP level gap after n years = −θ × Δr × n',
      'UIP: expected depreciation per year ≈ Δr (a higher domestic rate is matched by an expected fall in the currency)',
      'Δr = rate change in percentage points, s = share of government debt repricing within a year, θ = growth sensitivity, n = years',
    ],
    assumptions: [
      { label: 'Rate change Δr', value: `${p.changePp} pp`, origin: 'assumption' },
      { label: 'Share of debt repricing within a year s', value: String(p.repricingShare), origin: 'assumption' },
      { label: 'Growth sensitivity θ', value: `${p.growthSensitivity} pp of growth per pp of rate`, origin: 'assumption' },
      { label: 'Horizon n', value: `${p.years} years`, origin: 'assumption' },
    ],
    warnings,
    explanation: [
      'Borrowing costs: higher rates raise what governments and firms pay when debt is refinanced or has a floating rate. The model uses central-government debt only.',
      `Investment and consumption: higher rates tend to lower both, but by amounts that depend on household debt, credit access and expectations. In ${b.name}, investment is ${b.gcfPct.value === null ? 'n/a' : b.gcfPct.value.toFixed(0) + '%'} and household consumption ${b.consPct.value === null ? 'n/a' : b.consPct.value.toFixed(0) + '%'} of GDP (${yrs(b.gcfPct)}); these shares show what is exposed, not how much each falls.`,
      'Currency: a higher rate often attracts capital and can lift the currency at first. Uncovered interest parity says the currency should then be expected to depreciate; actual exchange rates frequently contradict this. The growth sensitivity is the most uncertain input here.',
    ],
  };
}

/* ------------------------------------------------------------------ D. Global recession */
export function olsBeta(y: Point[] | undefined, x: Point[] | undefined, fromYear = 1990, minN = 15): { beta: number; r2: number; n: number; from: number; to: number } | null {
  if (!y || !x) return null;
  const xm = new Map(x.map((p) => [p[0], p[1]]));
  const pairs = y.filter((p) => p[0] >= fromYear && xm.has(p[0])).map((p) => [xm.get(p[0])!, p[1], p[0]] as const);
  if (pairs.length < minN) return null;
  const n = pairs.length, mx = pairs.reduce((s, q) => s + q[0], 0) / n, my = pairs.reduce((s, q) => s + q[1], 0) / n;
  let sxx = 0, sxy = 0, syy = 0;
  for (const [a, c] of pairs) { sxx += (a - mx) ** 2; sxy += (a - mx) * (c - my); syy += (c - my) ** 2; }
  if (sxx === 0 || syy === 0) return null;
  const beta = sxy / sxx;
  return { beta, r2: (sxy * sxy) / (sxx * syy), n, from: pairs[0][2], to: pairs[n - 1][2] };
}
export interface RecessionInputs { worldGrowthShockPp: number; beta: number; tradeElasticity: number; commodityElasticity: number; okun: number; regionShocks?: Record<string, number> }
export const RECESSION_DEFAULTS: RecessionInputs = { worldGrowthShockPp: -3, beta: 1, tradeElasticity: 1.5, commodityElasticity: 2, okun: 0.3 };
export function globalRecession(b: Baseline, trade: TradeFile, regionOf: (iso: string) => string, p: RecessionInputs, hist?: ReturnType<typeof olsBeta>): Result {
  const warnings: string[] = [];
  const g = p.worldGrowthShockPp;
  const dgC = p.beta * g;
  // Partner-weighted demand shock when regional shocks are given: Σ share_r × shock_r (shares of attributed exports)
  const pb = partnerBreakdown(trade, 'X', trade.latestYear);
  const regionShare: Record<string, number> = {};
  if (pb) for (const r of pb.rows) { const k = regionOf(r.iso3) || 'Unclassified'; regionShare[k] = (regionShare[k] ?? 0) + r.value; }
  const attributed = pb?.attributed ?? 0;
  let demandShock = g;
  if (p.regionShocks && attributed > 0) demandShock = Object.entries(regionShare).reduce((s, [r, v]) => s + (v / attributed) * (p.regionShocks![r] ?? 0), 0);
  const X0 = b.exportsUsd, M0 = b.importsUsd;
  const X1 = X0 === null ? null : X0 * (1 + (p.tradeElasticity * demandShock) / 100);
  const M1 = M0 === null ? null : M0 * (1 + (p.tradeElasticity * dgC) / 100);
  const comm = ['27-27_Fuels', '25-26_Minerals', '72-83_Metals'];
  const commX0 = comm.reduce((s, c) => s + (trade.products.X[c]?.find((q) => q[0] === trade.latestYear)?.[1] ?? 0), 0) * 1000;
  const commX1 = commX0 * (1 + (p.commodityElasticity * demandShock) / 100);
  const u0 = b.unemployment.value;
  const growth0 = b.growth.value;
  if (!hist) warnings.push('Not enough overlapping years with world growth to estimate a historical sensitivity; the country sensitivity is the value you entered.');
  else if (hist.r2 < 0.2) warnings.push(`The historical link between this country’s growth and world growth is weak (R² = ${hist.r2.toFixed(2)}), so a sensitivity based on it is unreliable.`);
  if (u0 === null) warnings.push('No unemployment observation, so the employment effect is not calculated.');
  const bal0 = X0 !== null && M0 !== null ? X0 - M0 : null, bal1 = X1 !== null && M1 !== null ? X1 - M1 : null;
  return {
    id: 'recession', title: 'Global recession',
    rows: [
      { key: 'world', label: 'World GDP growth shock', unit: 'percentage points', origin: 'assumption', before: 0, after: g },
      { key: 'growth', label: 'Country GDP growth', unit: '%', origin: 'model', before: growth0, after: growth0 === null ? null : growth0 + dgC },
      { key: 'X', label: 'Goods exports', unit: 'US$', origin: 'model', before: X0, after: X1 },
      { key: 'M', label: 'Goods imports', unit: 'US$', origin: 'model', before: M0, after: M1 },
      { key: 'bal', label: 'Goods trade balance', unit: 'US$', origin: 'model', before: bal0, after: bal1 },
      { key: 'comm', label: 'Fuel, mineral and metal exports (commodity demand)', unit: 'US$', origin: 'model', before: commX0, after: commX1 },
      { key: 'u', label: 'Unemployment rate', unit: '% of labour force', origin: 'model', before: u0, after: u0 === null ? null : Math.max(0, u0 - p.okun * dgC) },
    ],
    formulas: [
      'Country growth shock = β × world growth shock',
      'Exports after = Exports × (1 + ε × demand shock ÷ 100); demand shock = Σ (export share to region × regional shock), or the world shock if no regions are set',
      'Imports after = Imports × (1 + ε × country growth shock ÷ 100)',
      'Commodity exports after = Commodity exports × (1 + εc × demand shock ÷ 100)',
      'Unemployment after = Unemployment − okun × country growth shock',
      hist ? `β from history: OLS of the country’s annual real GDP growth on world growth, ${hist.from}–${hist.to}, n = ${hist.n}, β = ${hist.beta.toFixed(2)}, R² = ${hist.r2.toFixed(2)}` : 'β = user-entered value',
    ],
    assumptions: [
      { label: 'World growth shock', value: `${g} pp`, origin: 'assumption' },
      { label: 'Country sensitivity β', value: p.beta.toFixed(2), origin: 'assumption' },
      { label: 'Trade elasticity ε', value: String(p.tradeElasticity), origin: 'assumption' },
      { label: 'Commodity elasticity εc', value: String(p.commodityElasticity), origin: 'assumption' },
      { label: 'Okun coefficient', value: String(p.okun), origin: 'assumption' },
      { label: 'Commodity groups', value: 'Fuels, minerals and ores, metals (WITS groups)', origin: 'assumption' },
    ],
    warnings,
    explanation: [
      'A global slowdown reduces demand for a country’s exports roughly in proportion to how much it sells abroad and how sensitive that demand is. Commodity prices and volumes usually react more than other goods, which is why a larger elasticity is used for them here.',
      'Employment effects use an Okun-style rule of thumb; the relationship between growth and unemployment varies a lot between countries and labour markets.',
      'Regional exposure comes from where the country’s exports go (reported partner data); it does not capture indirect effects through third countries.',
    ],
  };
}
export function regionExposure(trade: TradeFile, regionOf: (iso: string) => string): { region: string; share: number; value: number }[] {
  const pb = partnerBreakdown(trade, 'X', trade.latestYear);
  if (!pb || !pb.total) return [];
  const m: Record<string, number> = {};
  for (const r of pb.rows) { const k = regionOf(r.iso3) || 'Unclassified'; m[k] = (m[k] ?? 0) + r.value; }
  return Object.entries(m).map(([region, value]) => ({ region, value, share: value / pb.total! })).sort((a, b) => b.value - a.value);
}

/* ------------------------------------------------------------------ E. Trade disruption */
export interface DisruptInputs { partner: string; lossPct: number; flows: 'imports' | 'exports' | 'both'; substitutionShare: number; pricePremiumPct: number; redirectShare: number }
export const DISRUPT_DEFAULTS: Omit<DisruptInputs, 'partner'> = { lossPct: 50, flows: 'both', substitutionShare: 0.6, pricePremiumPct: 10, redirectShare: 0.3 };
export function tradeDisruption(b: Baseline, trade: TradeFile, p: DisruptInputs, nameOf: (iso: string) => string): Result {
  const warnings: string[] = [];
  const y = trade.latestYear;
  const mb = partnerBreakdown(trade, 'M', y), xb = partnerBreakdown(trade, 'X', y);
  const M_AB = mb?.rows.find((r) => r.iso3 === p.partner)?.value ?? null;
  const X_AB = xb?.rows.find((r) => r.iso3 === p.partner)?.value ?? null;
  if (!mb || !xb) warnings.push('No partner breakdown is stored for the latest year.');
  if (M_AB === null && X_AB === null) warnings.push(`${nameOf(p.partner)} is not among the partners recorded for ${b.name}, so there is no trade to disrupt.`);
  const d = Math.min(Math.max(p.lossPct, 0), 100) / 100;
  const doM = p.flows !== 'exports', doX = p.flows !== 'imports';
  const M0 = trade.totals.M.find((q) => q[0] === y)?.[1] ?? null, X0 = trade.totals.X.find((q) => q[0] === y)?.[1] ?? null;
  const lostM = doM && M_AB !== null ? M_AB * d : 0, lostX = doX && X_AB !== null ? X_AB * d : 0;
  const replaced = lostM * p.substitutionShare, unreplaced = lostM - replaced;
  const M1 = M0 === null ? null : M0 - lostM + replaced * (1 + p.pricePremiumPct / 100);
  const X1 = X0 === null ? null : X0 - lostX * (1 - p.redirectShare);
  const k = 1000;
  const bal0 = M0 !== null && X0 !== null ? (X0 - M0) * k : null, bal1 = M1 !== null && X1 !== null ? (X1 - M1) * k : null;
  // Supplier concentration before/after, assuming replacement volume is spread over remaining suppliers in proportion to their current shares
  let hBefore: number | null = null, hAfter: number | null = null;
  const alt: { iso3: string; share: number }[] = [];
  if (mb) {
    hBefore = hhi(mb.rows);
    const others = mb.rows.filter((r) => r.iso3 !== p.partner), os = others.reduce((s, r) => s + r.value, 0);
    for (const r of others.slice(0, 5)) alt.push({ iso3: r.iso3, share: r.value / (mb.attributed || 1) });
    if (os > 0) hAfter = hhi([...others.map((r) => ({ value: r.value + (replaced * r.value) / os })), ...(M_AB !== null ? [{ value: Math.max(0, (M_AB ?? 0) - lostM) }] : [])]);
  }
  const gdp = b.gdpUsd.value;
  const unrepl = pctOf(unreplaced * k, gdp);
  return {
    id: 'disruption', title: `Trade disruption: ${b.name} and ${nameOf(p.partner)}`,
    rows: [
      { key: 'depM', label: `Share of ${b.name}’s imports coming from ${nameOf(p.partner)}`, unit: '%', origin: 'model', before: M_AB !== null && M0 ? (M_AB / M0) * 100 : null, after: M_AB !== null && M0 !== null && M1 !== null ? ((M_AB - lostM) / M1) * 100 : null, note: `baseline: observation, ${y}, as reported by ${b.name}` },
      { key: 'depX', label: `Share of exports going to ${nameOf(p.partner)}`, unit: '%', origin: 'model', note: `baseline: observation, ${y}`, before: X_AB !== null && X0 ? (X_AB / X0) * 100 : null, after: X_AB !== null && X0 !== null && X1 !== null ? ((X_AB - lostX) / X1) * 100 : null },
      { key: 'M', label: 'Goods imports', unit: 'US$', origin: 'model', before: M0 === null ? null : M0 * k, after: M1 === null ? null : M1 * k },
      { key: 'X', label: 'Goods exports', unit: 'US$', origin: 'model', before: X0 === null ? null : X0 * k, after: X1 === null ? null : X1 * k },
      { key: 'bal', label: 'Goods trade balance', unit: 'US$', origin: 'model', before: bal0, after: bal1 },
      { key: 'unrep', label: 'Imports not replaced (lost supply)', unit: '% of GDP', origin: 'model', before: 0, after: unrepl },
      { key: 'hhi', label: 'Supplier concentration (HHI, 0–10,000)', unit: 'index', origin: 'model', before: hBefore, after: hAfter, note: 'replacement spread across remaining suppliers pro rata' },
    ],
    formulas: [
      'Lost imports = Imports from partner × loss share;  Lost exports = Exports to partner × loss share',
      'Replaced imports = Lost imports × substitution share, bought at a price premium (1 + p)',
      'Imports after = Imports − Lost imports + Replaced × (1 + p)',
      'Exports after = Exports − Lost exports × (1 − redirect share)',
      'Concentration: HHI = Σ (supplier share × 100)²; replacement volumes are spread over the other suppliers in proportion to their current shares',
    ],
    assumptions: [
      { label: 'Partner', value: nameOf(p.partner), origin: 'assumption' },
      { label: 'Share of trade lost', value: `${(d * 100).toFixed(0)}%`, origin: 'assumption' },
      { label: 'Flows affected', value: p.flows, origin: 'assumption' },
      { label: 'Substitution share', value: String(p.substitutionShare), origin: 'assumption' },
      { label: 'Price premium on replacements', value: `${p.pricePremiumPct}%`, origin: 'assumption' },
      { label: 'Share of lost exports redirected', value: String(p.redirectShare), origin: 'assumption' },
    ],
    warnings: [...warnings, 'Supplier capacity and product-level substitutability are not known from this dataset; the substitution share is your assumption, not an estimate.'],
    explanation: [
      `Bilateral values are what ${b.name} itself reported to the UN for ${y}. ${alt.length ? `The next-largest suppliers are ${alt.slice(0, 3).map((a) => `${nameOf(a.iso3)} (${(a.share * 100).toFixed(0)}% of imports)`).join(', ')}; whether they could supply more is not known here.` : ''}`,
      'Unreplaced imports can be final goods or inputs; their cost to the economy depends on what they are, which this goods-total dataset does not show.',
      'A real disruption also changes prices, exchange rates and third-country trade. None of that is modelled here.',
    ],
  };
}


/** Allowed input ranges for every scenario control (also used to gate results, and by the analyst endpoint to validate requests). */
export const RANGE = {
  o1: [-80, 300] as const,
  o2: [0, 1] as const,
  o3: [0, 1] as const,
  f1: [0, 90] as const,
  f2: [0, 1] as const,
  f3: [0, 2] as const,
  f4: [0, 2] as const,
  f5: [0, 1] as const,
  r1: [-10, 15] as const,
  r2: [0, 1] as const,
  r3: [0, 2] as const,
  r4: [1, 5] as const,
  c1: [-10, 2] as const,
  c2: [0, 3] as const,
  c3: [0, 4] as const,
  c4: [0, 4] as const,
  c5: [0, 1] as const,
  c7: [-15, 0] as const,
  d2: [0, 100] as const,
  d3: [0, 1] as const,
  d4: [0, 100] as const,
  d5: [0, 1] as const,
};
