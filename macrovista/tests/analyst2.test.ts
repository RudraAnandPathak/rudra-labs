import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { asciiDigits, describeCheck, factSheet, validateAnswer, type AnalystContext } from '../shared/analyst-context';
import { BuildError, buildContext, comparisonContext, countryContext, indicatorContext, resolveTopic, riskContext, scenarioResult, tradeContext, type DataSource } from '../shared/context-build';
import { oilShock, buildBaseline } from '../shared/scenarios';

const rd = (f: string) => JSON.parse(readFileSync(`public/data/${f}`, 'utf8'));
export const fsSource: DataSource = {
  countries: async () => rd('countries.json').countries,
  series: async (id) => rd(`series/${id}.json`),
  trade: async (iso) => (existsSync(`public/data/trade/${iso}.json`) ? rd(`trade/${iso}.json`) : null),
  summary: async () => rd('trade/summary.json').rows,
  conc: async () => rd('trade/concentration.json').rows,
};
const lastOf = (id: string, iso: string) => { const p = rd(`series/${id}.json`)[iso]; return p[p.length - 1]; };

describe('context builders use the real snapshot', () => {
  it('country profile facts equal the latest published values, with years and sources', async () => {
    const c = await countryContext('IND', fsSource);
    const g = lastOf('growth', 'IND');
    const f = c.facts.find((x) => x.id === 'growth.latest')!;
    expect([f.value, f.year, f.origin]).toEqual([g[1], g[0], 'observation']);
    expect(c.sources.map((s) => s.label).join()).toMatch(/World Bank/);
    expect(c.facts.find((x) => x.id === 'growth.avg10')!.origin).toBe('derived');
  });
  it('lists missing data instead of filling it (Japan has no central government debt in the snapshot)', async () => {
    const c = await countryContext('JPN', fsSource);
    expect(c.facts.some((x) => x.id === 'debt.latest')).toBe(false);
    expect(c.missing.join(' ')).toMatch(/Central government debt.*not reported for Japan/i);
  });
  it('indicator context includes recent observations, extremes and a rank at the common reference year', async () => {
    const c = await indicatorContext('inflation', ['IND', 'DEU'], fsSource);
    expect(c.facts.filter((f) => f.id.startsWith('inflation.IND.') && /\.\d{4}$/.test(f.id)).length).toBeGreaterThan(8);
    expect(c.facts.some((f) => f.id === 'inflation.IND.rank')).toBe(true);
    expect(c.facts.find((f) => f.id === 'inflation.IND.max')!.origin).toBe('derived');
  });
  it('comparison keeps each country’s own observation year and reports gaps', async () => {
    const c = await comparisonContext(['DEU', 'JPN'], ['debt', 'growth'], fsSource);
    expect(c.facts.find((f) => f.id === 'growth.DEU')!.year).toBe(lastOf('growth', 'DEU')[0]);
    expect(c.missing.join(' ')).toMatch(/not reported for Japan/);
    await expect(comparisonContext(['DEU'], undefined, fsSource)).rejects.toBeInstanceOf(BuildError);
  });
  it('trade context carries partners, shares, concentration and mirror data; a country without a WITS record says so', async () => {
    const c = await tradeContext('IND', 'USA', fsSource);
    expect(c.facts.some((f) => f.id.startsWith('partnershare.X.'))).toBe(true);
    expect(c.facts.some((f) => f.id === 'hhi.M')).toBe(true);
    expect(c.facts.some((f) => f.id === 'bi.mexp')).toBe(true);
    const n = await tradeContext('SRB', undefined, fsSource);
    expect(n.facts).toEqual([]); expect(n.missing.join(' ')).toMatch(/No WITS goods-trade record/);
  });
  it('risk context has no score and records missing indicators', async () => {
    const c = await riskContext(['BRA'], fsSource);
    expect(c.facts.some((f) => f.id === 'risk.BRA.debt.level')).toBe(true);
    expect(JSON.stringify(c.facts)).not.toMatch(/score|unsafe/i);
    expect(c.warnings.join(' ')).toMatch(/no overall risk score/i);
  });
  it('scenario context is exactly the scenario engine’s own output', async () => {
    const { ctx } = await buildContext({ type: 'scenario', scenario: 'oil', iso3: 'IND', params: { priceChangePct: 30 } }, 'what if oil rises 30%', fsSource);
    const t = rd('trade/IND.json'); const ser = Object.fromEntries(['gdp', 'imports', 'exports', 'growth', 'inflation', 'debt', 'extdebt', 'gcf', 'consp', 'realrate', 'unemployment', 'cab'].map((s) => [s, rd(`series/${s}.json`)['IND']]));
    const direct = oilShock(buildBaseline('IND', 'India', t, ser), { priceChangePct: 30, passThrough: 0.5, importDemandElasticity: 0 });
    const row = direct.rows.find((r) => r.after !== null && r.origin === 'model')!;
    expect(ctx.facts.find((f) => f.id === `${row.key}.after`)!.value).toBe(row.after);
    expect(ctx.warnings.join(' ')).toMatch(/not forecasts/);
  });
  it('rejects scenario inputs outside the engine’s allowed range and countries without a trade record', async () => {
    await expect(scenarioResult('oil', 'IND', { priceChangePct: 5000 }, fsSource)).rejects.toThrow(/priceChangePct must be between/);
    await expect(scenarioResult('oil', 'SRB', {}, fsSource)).rejects.toMatchObject({ code: 'no-data' });
    await expect(scenarioResult('disruption', 'IND', { partner: 'XXX' }, fsSource)).rejects.toBeInstanceOf(BuildError);
  });
});

describe('question to topic', () => {
  const countries = rd('countries.json').countries;
  it.each([
    ['How is India\'s economy performing?', { type: 'country', iso3: 'IND' }],
    ['How does Germany compare with Japan?', { type: 'compare', iso3s: ['DEU', 'JPN'] }],
    ['What are the major economic vulnerabilities of Brazil?', { type: 'risk', iso3s: ['BRA'] }],
    ['How has inflation changed in India?', { type: 'indicator', indicator: 'inflation', iso3s: ['IND'] }],
    ['Who are the main trading partners of Germany?', { type: 'trade', iso3: 'DEU' }],
    ['भारत की अर्थव्यवस्था कैसी है?', { type: 'country', iso3: 'IND' }],
    ['भारत में महंगाई कैसी रही?', { type: 'indicator', indicator: 'inflation', iso3s: ['IND'] }],
    ['What is GDP?', { type: 'auto' }],
  ])('%s', (q, expected) => { expect(resolveTopic(q as string, countries)).toMatchObject(expected as object); });
  it('does not invent a country from an unrelated word', () => { expect(resolveTopic('Explain purchasing power', countries)).toEqual({ type: 'auto' }); });
  it('a general question gets an explicit "no data attached" context', async () => {
    const { ctx } = await buildContext({ type: 'auto' }, 'What is a trade deficit?', fsSource);
    expect(ctx.kind).toBe('general'); expect(ctx.facts).toEqual([]); expect(ctx.missing.length).toBe(1);
  });
});

const ctx: AnalystContext = {
  kind: 'indicator', title: 't', subject: 'India', rules: [], formulas: [], warnings: [], missing: [],
  sources: [{ label: 'World Bank WDI FP.CPI.TOTL.ZG', url: 'https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG' }],
  facts: [
    { id: 'inflation.IND.2020', label: 'India: inflation, 2020', value: 6.2, unit: '%', origin: 'observation', year: 2020, group: 'inflation.IND' },
    { id: 'inflation.IND.2024', label: 'India: inflation, 2024', value: 4.95, unit: '%', origin: 'observation', year: 2024, group: 'inflation.IND' },
    { id: 'gdp.latest', label: 'India: GDP', value: 3.9e12, unit: 'current US$', origin: 'observation', year: 2024 },
  ],
};
describe('answer validation', () => {
  const ok = (t: string, q = '') => validateAnswer(t, ctx, q).ok;
  it('accepts numbers that are in the data, rounded, scaled, or a difference/percentage change within a group', () => {
    expect(ok('Inflation was 6.2% in 2020 and 4.95% in 2024. GDP was about $3.9 trillion in 2024.')).toBe(true);
    expect(ok('Inflation fell by 1.25 percentage points between 2020 and 2024.')).toBe(true);
    expect(ok('That is a fall of about 20.2% from 2020.')).toBe(true);          // (6.2-4.95)/6.2
  });
  it('rejects a fabricated statistic, even a plausible one, and a year that is not in the data', () => {
    const c = validateAnswer('Inflation was 7.1% in 2022.', ctx); expect(c.ok).toBe(false); expect(c.unsupportedNumbers).toEqual([7.1]); expect(c.unsupportedYears).toEqual([2022]);
  });
  it('rejects source names, web addresses and forecast language that were not supplied, but allows the supplied ones and negations', () => {
    expect(validateAnswer('According to the IMF, inflation was 6.2% in 2020.', ctx).unsupportedSources).toEqual(['IMF']);
    expect(ok('Data come from the World Bank (2020: 6.2%).')).toBe(true);
    expect(validateAnswer('See https://example.com/data for 6.2% in 2020.', ctx).unsupportedUrls).toHaveLength(1);
    expect(ok('See https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG (6.2% in 2020).')).toBe(true);
    expect(validateAnswer('Inflation is forecast to reach 6.2% in 2020.', ctx).forecastWording).toEqual(['forecast']);
    expect(ok('This is not a forecast: inflation was 6.2% in 2020.')).toBe(true);
  });
  it('ignores list numbering and small counting integers, but not small numbers presented as statistics', () => {
    expect(ok('1. Inflation was 6.2% in 2020.\n2. It was 4.95% in 2024.\nThere are 2 observations.')).toBe(true);
    expect(validateAnswer('Inflation rose 5.5%.', ctx).unsupportedNumbers).toEqual([5.5]);
  });
  it('allows numbers the user wrote in the question', () => { expect(ok('Under your 30% assumption the result differs.', 'What if oil rises 30%?')).toBe(true); });
  it('handles Hindi: Devanagari digits and lakh/crore words are checked, not skipped', () => {
    expect(asciiDigits('४.९५')).toBe('4.95');
    expect(ok('२०२४ में मुद्रास्फीति ४.९५ प्रतिशत थी।')).toBe(true);
    expect(validateAnswer('२०२४ में मुद्रास्फीति ९.९ प्रतिशत थी।', ctx).unsupportedNumbers).toEqual([9.9]);
  });
  it('empty answers fail and the failure is described', () => { const c = validateAnswer('  ', ctx); expect(c.ok).toBe(false); expect(describeCheck(c)).toMatch(/empty/); });
  it('fact sheet contains only context values', () => {
    const s = factSheet(ctx); expect(s).toMatch(/6\.2 % \(2020\)/); expect(s).not.toMatch(/7\.1/);
  });
});

describe('validator strength', () => {
  it('rarely accepts an invented percentage by chance: measured over every value 0.1–99.9 against a real 15-year indicator context', async () => {
    const c = await indicatorContext('inflation', ['IND', 'DEU'], fsSource);
    let accepted = 0, total = 0;
    for (let v = 0.1; v < 100; v += 0.1) { total++; if (validateAnswer(`It was ${v.toFixed(1)}% last year.`, c).unsupportedNumbers.length === 0) accepted++; }
    expect(accepted / total).toBeLessThan(0.2);
    console.info(`chance acceptance of an invented percentage: ${((accepted / total) * 100).toFixed(1)}% (${accepted}/${total})`);
  });
});

import { readableValue } from '../shared/analyst-context';
import { contextText } from '../functions/api/analyst';
describe('readable figures for the analyst', () => {
  it('rounds money, percentages and counts the way an analyst would say them', () => {
    expect(readableValue(3956067000000, 'current US$')).toBe('$3.96 trillion'); expect(readableValue(7.566662, 'annual %')).toBe('7.6'); expect(readableValue(-0.5113081, '% of GDP')).toBe('-0.5');
    expect(readableValue(1463866000, 'people')).toBe('1.46 billion'); expect(readableValue(2702.48, 'current US$')).toBe('$2,702'); expect(readableValue(431400000000, 'US$')).toBe('$431.4 billion');
  });
  it('the prompt context no longer shows seven-digit raw values, and a readable answer passes the number check', async () => {
    const { ctx } = await buildContext({ type: 'country', iso3: 'IND' }, 'How is India doing?', fsSource); const { text } = contextText(ctx);
    expect(text).not.toMatch(/7\.566662|2\.398849|3956067000000/); expect(text).toMatch(/\$3\.96 trillion/);
    const good = 'India’s economy grew 7.6% in 2025 (real GDP growth), with consumer price inflation at 2.4% (2025) and unemployment at 4.2% of the labour force (2025). Nominal GDP is $3.96 trillion (2025) and the population is 1.46 billion people (2025).';
    expect(validateAnswer(good, ctx, 'How is India doing?').ok).toBe(true);
    expect(validateAnswer(good.replace('7.6%', '9.9%'), ctx, 'How is India doing?').ok).toBe(false);
    expect(factSheet(ctx)).not.toMatch(/7\.56666/);
  });
});
