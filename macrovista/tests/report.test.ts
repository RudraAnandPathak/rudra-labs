// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildReport, cleanText, REPORT_TYPES, reportCsv, type Report, type ReportSource } from '../shared/report';
import { chartSvg, reportHtml } from '../shared/report-html';
import { pdfSafe, reportPdfBytes } from '../src/lib/pdf';
import { fsSource } from './fs-source';

const rd = (f: string) => JSON.parse(readFileSync(`public/data/${f}`, 'utf8'));
const src: ReportSource = { ...fsSource, meta: async () => rd('indicators.json') };
const NOW = new Date('2026-11-28T12:00:00Z');
const last = (id: string, iso: string) => { const p = rd(`series/${id}.json`)[iso]; return p[p.length - 1]; };
const cells = (r: Report) => r.sections.flatMap((s) => s.tables ?? []).flatMap((t) => t.rows.flat().map(String));

describe('report content comes from the data and the engines', () => {
  it('country report shows the published latest values with their years', async () => {
    const r = await buildReport({ type: 'country', iso3s: ['IND'] }, src, NOW);
    const g = last('growth', 'IND'); const ki = r.sections.find((s) => s.heading === 'Key indicators')!.tables![0].rows.find((x) => x[0] === 'GDP growth')!;
    expect(ki[2]).toBe(g[0]); expect(String(ki[1])).toContain(g[1].toFixed(1));
    expect(r.title).toMatch(/India/); expect(r.generatedAt).toBe(NOW.toISOString());
    for (const h of ['Key indicators', 'History', 'Goods trade']) expect(r.sections.some((s) => s.heading === h)).toBe(true);
    expect(r.sources.some((s) => /World Bank/.test(s.label))).toBe(true); expect(r.dataDates.join(' ')).toMatch(/API last updated 20\d\d-\d\d-\d\d/);
  });
  it('a country without trade data says so instead of inventing a section', async () => {
    const r = await buildReport({ type: 'country', iso3s: ['SRB'] }, src, NOW);
    expect(r.sections.some((s) => s.heading === 'Goods trade')).toBe(false);
    expect(r.limitations.join(' ')).toMatch(/No goods-trade record exists for Serbia/);
  });
  it('comparison keeps each country’s own year and ranks the selected countries by latest value', async () => {
    const r = await buildReport({ type: 'comparison', iso3s: ['DEU', 'JPN'], indicators: ['growth', 'debt'] }, src, NOW);
    const side = r.sections[0].tables![0]; const row = side.rows.find((x) => x[0] === 'GDP growth')!;
    expect(String(row[1])).toContain(`(${last('growth', 'DEU')[0]})`);
    expect(String(side.rows.find((x) => x[0].toString().includes('debt'))![2])).toMatch(/not reported|\(\d{4}\)/);
    const rank = r.sections[1].tables![0].rows.find((x) => x[0] === 'GDP growth')![1] as string;
    const d = last('growth', 'DEU')[1], j = last('growth', 'JPN')[1]; expect(rank.indexOf(d > j ? 'Germany' : 'Japan')).toBeLessThan(rank.indexOf(d > j ? 'Japan' : 'Germany'));
  });
  it('percent values are formatted once (no doubled % signs) in every export', async () => {
    const r = await buildReport({ type: 'comparison', iso3s: ['IND', 'DEU'], indicators: ['growth', 'inflation', 'debt'] }, src, NOW);
    expect(JSON.stringify(r)).not.toMatch(/%%/); expect(reportCsv(r)).not.toMatch(/%%/); expect(reportHtml(r)).not.toMatch(/%%/);
    const f = join(mkdtempSync(join(tmpdir(), 'mvpdf-')), 'p.pdf'); writeFileSync(f, new Uint8Array(await reportPdfBytes(r, { compress: false }))); expect(execFileSync('pdftotext', [f, '-']).toString()).not.toMatch(/%%/);
  });
  it('a chart dominated by an extreme value says so', async () => {
    const r = await buildReport({ type: 'inflation', iso3s: ['BRA', 'DEU'] }, src, NOW);
    expect(r.sections.find((s) => s.heading === 'Inflation history')!.charts![0].note ?? '').toMatch(/extreme value/);
  });
  it('inflation report matches the series and purchasing-power uses the CPI index', async () => {
    const r = await buildReport({ type: 'inflation', iso3s: ['IND', 'ARG'] }, src, NOW);
    const t = r.sections[0].tables![0]; const i = last('inflation', 'IND'); expect(String(t.rows[0][1])).toBe(`${i[1].toFixed(1)}% (${i[0]})`);
    const pp = r.sections.find((s) => s.heading.startsWith('Price level'))!.tables![0]; expect(pp.rows[0][1]).toMatch(/^\d{4}–\d{4}$/);
    expect(r.limitations.join(' ')).toMatch(/Food, energy and core inflation are not in the dataset/);
  });
  it('trade report totals equal the trade file', async () => {
    const r = await buildReport({ type: 'trade', iso3s: ['IND'] }, src, NOW); const tf = rd('trade/IND.json');
    const t = r.sections[0].tables![0]; expect(t.rows[0][2]).toBe(tf.latestYear); expect(r.summary[0]).toMatch(/India: goods exports .* in \d{4}/);
    expect(r.sections.at(-1)!.heading).toBe('Largest goods traders in the data'); expect(r.limitations.join(' ')).toMatch(/Goods only/);
  });
  it('risk report has no score or verdict, shows statements as counts, and records missing data', async () => {
    const r = await buildReport({ type: 'risk', iso3s: ['BRA', 'JPN'] }, src, NOW);
    const txt = JSON.stringify(r); expect(txt).not.toMatch(/unsafe|safe country|low risk|high risk|risk score|score of \d|rating of/i); expect(r.limitations.join(' ')).toMatch(/no overall score or verdict/);
    expect(r.summary[0]).toMatch(/\d+ of \d+ comparable indicators are in the highest-exposure quartile/); expect(cells(r).join(' ')).toMatch(/not reported/i);
    expect(r.methodology.join(' ')).toMatch(/mid-rank/);
  });
  it('scenario report is labelled as not a forecast and equals the engine result', async () => {
    const r = await buildReport({ type: 'scenario', iso3s: ['IND'], scenario: 'oil', params: { priceChangePct: 30 } }, src, NOW);
    expect(r.summary[0]).toMatch(/NOT A FORECAST/); expect(r.sections.map((s) => s.heading)).toEqual(expect.arrayContaining(['Scenario inputs', 'Formulas', 'Warnings']));
    expect(cells(r)).toContain('Model result'); expect(cells(r)).toContain('Assumption'); expect(JSON.stringify(r)).not.toMatch(/\bforecasts? that\b|will rise to/i);
  });
  it('custom report honours the year window', async () => {
    const r = await buildReport({ type: 'custom', iso3s: ['IND'], indicators: ['growth'], from: 2000, to: 2010 }, src, NOW);
    const c = r.sections.find((s) => s.charts)!.charts![0]; expect(Math.min(...c.series[0].pts.map((p) => p[0]))).toBeGreaterThanOrEqual(2000); expect(Math.max(...c.series[0].pts.map((p) => p[0]))).toBeLessThanOrEqual(2010);
  });
  it('rejects the wrong number of countries, unknown codes, empty custom indicators and unknown scenarios', async () => {
    await expect(buildReport({ type: 'country', iso3s: ['IND', 'DEU'] }, src)).rejects.toThrow(/choose 1 country/);
    await expect(buildReport({ type: 'comparison', iso3s: ['IND'] }, src)).rejects.toThrow(/2 to 6/);
    await expect(buildReport({ type: 'country', iso3s: ['XXX'] }, src)).rejects.toThrow(/Unknown country/);
    await expect(buildReport({ type: 'custom', iso3s: ['IND'], indicators: [] }, src)).rejects.toThrow(/indicator/);
    await expect(buildReport({ type: 'scenario', iso3s: ['IND'] }, src)).rejects.toThrow(/scenario/);
    await expect(buildReport({ type: 'scenario', iso3s: ['IND'], scenario: 'oil', params: { priceChangePct: 9999 } }, src)).rejects.toThrow();
  });
  it('objective text is cleaned of control characters and capped', () => { expect(cleanText('a\u0000b\n\nc')).toBe('a b c'); expect(cleanText('x'.repeat(999)).length).toBe(300); });
  it('every report type builds', async () => {
    for (const t of REPORT_TYPES) {
      const r = await buildReport({ type: t.id, iso3s: ['IND', 'DEU'].slice(0, Math.max(t.min, 1) === 1 && t.max === 1 ? 1 : 2), indicators: ['growth', 'inflation'], scenario: 'oil' }, src, NOW);
      expect(r.summary.length).toBeGreaterThan(0); expect(r.limitations.length).toBeGreaterThan(0); expect(r.sources.length).toBeGreaterThan(0);
    }
  });
});

describe('exports', () => {
  it('HTML escapes content, has branding, date, sources, inline SVG charts and no scripts or external requests', async () => {
    const r = await buildReport({ type: 'country', iso3s: ['IND'], objective: '<script>alert(1)</script>' }, src, NOW);
    const h = reportHtml(r);
    expect(h).not.toMatch(/<script/i); expect(h).toContain('&lt;script&gt;'); expect(h).toContain('Rudra Labs'); expect(h).toContain('2026-11-28');
    expect(h).toMatch(/<svg[^>]*role="img"/); expect(h).not.toMatch(/(src|href)="https?:\/\/(?!(databank|data|wits)\.)/); expect(h).not.toMatch(/<link|<img|@import/);
    expect((h.match(/<polyline/g) ?? []).length).toBeGreaterThan(2); expect(h).toContain('@media print');
  });
  it('chart SVG draws every series, scales to the data and handles single points and empty series', () => {
    const svg = chartSvg({ title: 'T', unit: 'u', series: [{ name: 'A', pts: [[2000, 1], [2001, 3]] }, { name: 'B', pts: [[2000, -2]] }] });
    expect((svg.match(/<polyline/g) ?? []).length).toBe(1); expect(svg).toContain('<circle'); expect(svg).toContain('A</span>');
    expect(chartSvg({ title: 'E', unit: '', series: [] })).toBe('');
  });
  it('CSV carries metadata, tables, chart data, dates, sources and limitations; values are quoted correctly', async () => {
    const r = await buildReport({ type: 'comparison', iso3s: ['DEU', 'JPN'], indicators: ['growth', 'gdppc'] }, src, NOW); const c = reportCsv(r);
    expect(c).toMatch(/^MacroVista research report\n/); expect(c).toContain('Prepared by,"MacroVista, a Rudra Labs project"'); expect(c).toContain('Chart data'); expect(c).toContain('year,Germany,Japan');
    expect(c).toMatch(/Sources,.*World Bank/); expect(c).toMatch(/Limitations,/); expect(c).toMatch(/Data dates,/);
    const row = c.split('\n').find((l) => l.startsWith('2000,'))!; expect(row.split(',').length).toBe(3);
  });
  it('pdfSafe keeps Latin-1, maps common symbols and never emits characters jsPDF cannot draw', () => {
    expect(pdfSafe('β ≥ 1 → 5–6 “x” ₹ é')).toBe('beta >= 1 -> 5-6 "x" ? é');
    expect(/[^\x20-\x7E\xA0-\xFF\n]/.test(pdfSafe('日本 ₹ €'))).toBe(false);
  });
  it('PDF is a valid multi-page file with branding, date, sources and "Page i of N", and its text matches the report', async () => {
    const r = await buildReport({ type: 'country', iso3s: ['IND'] }, src, NOW);
    const bytes = new Uint8Array(await reportPdfBytes(r, { compress: false })); const dir = mkdtempSync(join(tmpdir(), 'mvpdf-')); const f = join(dir, 'r.pdf'); writeFileSync(f, bytes);
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe('%PDF-');
    const info = execFileSync('pdfinfo', [f]).toString(); const pages = Number(/Pages:\s+(\d+)/.exec(info)![1]); expect(pages).toBeGreaterThan(1); expect(info).toMatch(/Rudra Labs/);
    const t = execFileSync('pdftotext', ['-layout', f, '-']).toString();
    expect(t).toContain('Country economic report: India'); expect(t).toContain('Rudra Labs'); expect(t).toContain('generated 2026-11-28'); expect(t).toContain(`Page 1 of ${pages}`); expect(t).toContain(`Page ${pages} of ${pages}`);
    expect(t).toContain('Sources'); expect(t).toContain('Limitations'); expect(t).toMatch(/World Bank/);
    const g = last('growth', 'IND'); expect(t).toContain(g[1].toFixed(1)); expect(t).toContain(String(g[0]));
    const png = join(dir, 'p'); execFileSync('pdftoppm', ['-r', '40', '-png', '-f', '1', '-l', '2', f, png]); expect(readFileSync(`${png}-1.png`).length).toBeGreaterThan(1000);
  });
  it('PDF handles a scenario report and a report with an AI narrative, labelled', async () => {
    const r = await buildReport({ type: 'scenario', iso3s: ['IND'], scenario: 'oil', params: { priceChangePct: 30 } }, src, NOW);
    r.narrative = { text: 'First paragraph.\n\nSecond paragraph.', model: 'gemini-test', note: 'Test.' };
    const f = join(mkdtempSync(join(tmpdir(), 'mvpdf-')), 's.pdf'); writeFileSync(f, new Uint8Array(await reportPdfBytes(r, { compress: false })));
    const t = execFileSync('pdftotext', [f, '-']).toString(); expect(t).toContain('NOT A FORECAST'); expect(t).toContain('AI-written narrative'); expect(t).toContain('gemini-test');
  });
});

import { formatUsdThousand } from '../shared/trade';
describe('trade report corrections', () => {
  const NOW = new Date('2026-11-28T12:00:00Z');
  it('formats negative money with the sign first', () => { expect(formatUsdThousand(-240700000)).toBe('-$240.7 billion'); expect(formatUsdThousand(-1500)).toBe('-$1.5 million'); expect(formatUsdThousand(240700000)).toBe('$240.7 billion'); });
  it('labels shares as shares of the named country, plots billions, and has a substantive summary, dated sources and no irrelevant GDP caveat', async () => {
    const r = await buildReport({ type: 'trade', iso3s: ['IND'] }, fsSource as ReportSource, NOW); const all = JSON.stringify(r);
    expect(all).not.toMatch(/Share of world total/); expect(all).toMatch(/Share of India’s goods exports/); expect(all).toMatch(/Share of India’s goods imports/);
    expect(all).not.toMatch(/\$-/);
    const ch = r.sections.flatMap((s) => s.charts ?? [])[0]; expect(ch.unit).toBe('US$ billion'); expect(Math.max(...ch.series[0].pts.map((p) => p[1]))).toBeLessThan(1000);
    expect(r.summary.length).toBeGreaterThanOrEqual(4); expect(r.summary.join(' ')).toMatch(/deficit of \$240\.7 billion/); expect(r.summary.join(' ')).toMatch(/Largest export destination.*United States/);
    expect(r.limitations.join(' ')).not.toMatch(/GDP per capita are in current US dollars/); expect(r.dataDates.join(' ')).toMatch(/WITS trade snapshot downloaded 20\d\d-\d\d-\d\d/);
  });
  it('PDF keeps each small table on one page (no stranded rows) and shows the signed balance', async () => {
    const r = await buildReport({ type: 'trade', iso3s: ['IND'] }, fsSource as ReportSource, NOW);
    const f = join(mkdtempSync(join(tmpdir(), 'mvpdf-')), 't.pdf'); writeFileSync(f, new Uint8Array(await reportPdfBytes(r, { compress: false })));
    const pages = execFileSync('pdftotext', ['-layout', f, '-']).toString().split('\f'); expect(pages.join(' ')).toMatch(/-\$240\.7 billion/);
    const at = (t: string) => pages.findIndex((pg) => pg.includes(t)); expect(at('Textiles and clothing')).toBe(at('Fuels (crude and refined petroleum, gas, coal) (HS 27)')); expect(pages.some((pg) => /Top 10 by goods imports[\s\S]*642\.5 billion/.test(pg))).toBe(true);
  });
});
