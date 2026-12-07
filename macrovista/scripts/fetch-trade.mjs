// Downloads merchandise trade data from World Bank WITS (TradeStats, sourced from UN Comtrade) into public/data/trade/.
// Resumable: each API response is cached in .cache/wits. Usage: node scripts/fetch-trade.mjs [ISO3 ...]
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
const BASE = 'https://wits.worldbank.org/API/V1/SDMX/V21/datasource/tradestats-trade';
const HS = ['01-05_Animal','06-15_Vegetable','16-24_FoodProd','25-26_Minerals','27-27_Fuels','28-38_Chemicals','39-40_PlastiRub','41-43_HidesSkin','44-49_Wood','50-63_TextCloth','64-67_Footwear','68-71_StoneGlas','72-83_Metals','84-85_MachElec','86-89_Transport','90-99_Miscellan'];
const ANCHORS = [2000, 2005, 2010, 2015, 2020];
const FLOWS = { X: 'XPRT-TRD-VL', M: 'MPRT-TRD-VL' };
mkdirSync('.cache/wits', { recursive: true }); mkdirSync('public/data/trade', { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(path) {
  const key = '.cache/wits/' + path.replace(/[^A-Za-z0-9_-]+/g, '_') + '.json';
  if (existsSync(key)) return JSON.parse(readFileSync(key, 'utf8'));
  for (let a = 0; a < 5; a++) {
    try {
      const r = await fetch(`${BASE}/${path}?format=JSON`, { headers: { 'user-agent': 'MacroVista/0.2 (Rudra Labs)' }, signal: AbortSignal.timeout(60000) });
      const text = await r.text();
      if (r.status === 200 && text.startsWith('{')) { const j = JSON.parse(text); writeFileSync(key, JSON.stringify(j)); return j; }
      if (r.status === 404 || /NoRecordsFound/.test(text)) { writeFileSync(key, 'null'); return null; }
      if (r.status === 429 || r.status >= 500) { await sleep(2000 * (a + 1)); continue; }
      throw new Error('HTTP ' + r.status);
    } catch (e) { if (a === 4) throw new Error(`${path}: ${e.message}`); await sleep(1500 * (a + 1)); }
  }
}

/** SDMX-JSON -> rows {reporter, partner, product, year, value}. Dimension order: FREQ, REPORTER, PARTNER, PRODUCTCODE, INDICATOR. */
export function parse(j) {
  if (!j) return { rows: [], prepared: null, partners: {} };
  const dims = j.structure.dimensions.series;
  const get = (id) => dims.find((d) => d.id === id).values;
  const P = get('PARTNER'), C = get('PRODUCTCODE');
  const years = j.structure.dimensions.observation.find((d) => d.id === 'TIME_PERIOD').values.map((v) => Number(v.id));
  const pos = Object.fromEntries(dims.map((d, i) => [d.id, i]));
  const rows = [];
  for (const [k, s] of Object.entries(j.dataSets[0].series)) {
    const idx = k.split(':').map(Number);
    const partner = P[idx[pos.PARTNER]].id, product = C[idx[pos.PRODUCTCODE]].id;
    for (const [oi, ob] of Object.entries(s.observations)) {
      const v = ob[0];
      if (typeof v === 'number' && Number.isFinite(v)) rows.push({ partner, product, year: years[Number(oi)], value: Math.round(v) });
    }
  }
  return { rows, prepared: j.header.prepared, partners: Object.fromEntries(P.map((p) => [p.id, p.name])) };
}

async function pool(items, n, fn) {
  let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const it = items[i++]; await fn(it); } }));
}

const countries = JSON.parse(readFileSync('public/data/countries.json', 'utf8')).countries.filter((c) => !c.aggregate);
const countryIds = new Set(countries.map((c) => c.iso3));
const only = process.argv.slice(2);
const targets = only.length ? countries.filter((c) => only.includes(c.iso3)) : countries;
const partnerNames = {}; let prepared = null; const index = {}; let done = 0, failed = [];

await pool(targets, 4, async (c) => {
  const iso = c.iso3, rp = c.iso3.toLowerCase();
  try {
    const out = { iso3: iso, unit: 'US$ thousand, current prices', totals: { X: [], M: [] }, products: { X: {}, M: {} }, partners: {} };
    for (const [f, ind] of Object.entries(FLOWS)) {
      const t = parse(await call(`reporter/${rp}/year/all/partner/wld/product/all/indicator/${ind}`));
      prepared = prepared ?? t.prepared;
      for (const r of t.rows) {
        if (r.product === 'Total') out.totals[f].push([r.year, r.value]);
        else if (HS.includes(r.product)) (out.products[f][r.product] ||= []).push([r.year, r.value]);
      }
      out.totals[f].sort((a, b) => a[0] - b[0]);
      for (const k of Object.keys(out.products[f])) out.products[f][k].sort((a, b) => a[0] - b[0]);
    }
    const years = [...new Set([...out.totals.X, ...out.totals.M].map((p) => p[0]))].sort((a, b) => a - b);
    if (!years.length) { index[iso] = { available: false }; return; }
    const latest = years.at(-1);
    const pyears = [...new Set([...ANCHORS.filter((y) => years.includes(y)), latest])].sort((a, b) => a - b);
    for (const y of pyears) {
      out.partners[y] = { X: {}, M: {} };
      for (const [f, ind] of Object.entries(FLOWS)) {
        const p = parse(await call(`reporter/${rp}/year/${y}/partner/all/product/Total/indicator/${ind}`));
        Object.assign(partnerNames, p.partners);
        for (const r of p.rows) if (r.value > 0 && countryIds.has(r.partner) && r.partner !== iso) out.partners[y][f][r.partner] = r.value;
      }
    }
    out.firstYear = years[0]; out.latestYear = latest;
    writeFileSync(`public/data/trade/${iso}.json`, JSON.stringify(out));
    index[iso] = { available: true, firstYear: years[0], latestYear: latest, partnerYears: pyears };
  } catch (e) { failed.push(iso + ': ' + e.message); }
  if (++done % 10 === 0) console.log(`${done}/${targets.length}`);
});

if (!only.length) {
  writeFileSync('public/data/trade/index.json', JSON.stringify({
    source: { id: 'wits-tradestats', organisation: 'World Bank, World Integrated Trade Solution (WITS)', dataset: 'WITS TradeStats Trade (data source: UNSD Comtrade, "WITS-CMT")', url: 'https://wits.worldbank.org/', api: 'https://wits.worldbank.org/API/V1/SDMX/V21/datasource/tradestats-trade', unit: 'US$ thousand, current prices', coverage: 'Merchandise (goods) trade only; services excluded', productClassification: 'HS 2-digit chapters grouped into 16 WITS product groups', licence: 'WITS terms of use (World Bank open data)' },
    prepared, fetchedAt: new Date().toISOString(), partnerYears: ANCHORS, partnerNames, reporters: index, failed,
  }));
}
console.log('reporters with data:', Object.values(index).filter((x) => x.available).length, 'failed:', failed.length); failed.slice(0, 10).forEach((f) => console.log(f));
