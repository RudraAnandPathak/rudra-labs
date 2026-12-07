// Downloads World Bank WDI data for every indicator in shared/registry.json into public/data (a dated snapshot).
// Usage: node scripts/fetch-worldbank.mjs [--only gdp,inflation]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseWbPage, rowsToSeries } from '../shared/wb.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public/data');
const reg = JSON.parse(fs.readFileSync(path.join(root, 'shared/registry.json'), 'utf8'));
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
const API = 'https://api.worldbank.org/v2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, tries = 4) {
  let err;
  for (let i = 0; i < tries; i++) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 60000);
      const res = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': 'MacroVista-data-fetch/0.1 (Rudra Labs)' } });
      clearTimeout(t);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (e) { err = e; await sleep(800 * 2 ** i); }
  }
  throw new Error(`${url}: ${err && err.message}`);
}

async function allPages(url) {
  let page = 1, pages = 1, rows = [], lastupdated = null;
  do {
    const p = parseWbPage(await get(`${url}&page=${page}`));
    rows = rows.concat(p.rows); pages = p.pages; lastupdated = p.lastupdated; page++;
  } while (page <= pages);
  return { rows, lastupdated };
}

fs.mkdirSync(path.join(out, 'series'), { recursive: true });

// Countries (aggregates are excluded except the World series WLD, kept as a reference line)
const c = await allPages(`${API}/country?format=json&per_page=400`);
const countries = c.rows
  .filter((r) => r.region && r.region.value !== 'Aggregates')
  .map((r) => ({ iso3: r.id, iso2: r.iso2Code, name: r.name, region: (r.region.value || '').trim(), income: (r.incomeLevel && r.incomeLevel.value) || '', capital: r.capitalCity || '', lon: r.longitude ? Number(r.longitude) : null, lat: r.latitude ? Number(r.latitude) : null }))
  .sort((a, b) => a.name.localeCompare(b.name));
countries.push({ iso3: 'WLD', iso2: '1W', name: 'World', region: 'Aggregate', income: '', capital: '', lon: null, lat: null, aggregate: true });
fs.writeFileSync(path.join(out, 'countries.json'), JSON.stringify({ source: 'World Bank country API', fetchedAt: new Date().toISOString(), countries }));
const keep = new Set(countries.map((x) => x.iso3));
console.log(`countries: ${countries.length - 1} economies + World`);

const metaPath = path.join(out, 'indicators.json');
const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};
for (const ind of reg.indicators) {
  if (only && !only.includes(ind.id)) continue;
  const m = await get(`${API}/indicator/${ind.code}?format=json`);
  const info = m[1] && m[1][0];
  if (!info) throw new Error('no indicator metadata for ' + ind.code);
  const { rows, lastupdated } = await allPages(`${API}/country/all/indicator/${ind.code}?format=json&per_page=20000&date=1960:2100`);
  const series = rowsToSeries(rows, keep);
  const years = Object.values(series).flatMap((s) => s.map((p) => p[0]));
  meta[ind.id] = {
    id: ind.id, code: ind.code, name: info.name, sourceNote: info.sourceNote || '', sourceOrganization: info.sourceOrganization || '',
    wbSource: info.source && info.source.value, apiLastUpdated: lastupdated, fetchedAt: new Date().toISOString(),
    firstYear: Math.min(...years), lastYear: Math.max(...years), countries: Object.keys(series).length,
  };
  fs.writeFileSync(path.join(out, 'series', `${ind.id}.json`), JSON.stringify(series));
  console.log(`${ind.id.padEnd(13)} ${ind.code.padEnd(20)} countries=${String(meta[ind.id].countries).padStart(3)} years=${meta[ind.id].firstYear}-${meta[ind.id].lastYear} updated=${lastupdated}`);
}
fs.writeFileSync(metaPath, JSON.stringify(meta, null, 1));
