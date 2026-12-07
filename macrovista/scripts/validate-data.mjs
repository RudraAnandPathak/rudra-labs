// Integrity checks on the committed snapshot. Fails the build on structural problems; never edits data.
import fs from 'node:fs';
const d = 'public/data/';
const reg = JSON.parse(fs.readFileSync('shared/registry.json', 'utf8'));
const meta = JSON.parse(fs.readFileSync(d + 'indicators.json', 'utf8'));
const countries = JSON.parse(fs.readFileSync(d + 'countries.json', 'utf8')).countries;
const iso = new Set(countries.map((c) => c.iso3));
const errors = [];
let points = 0;
for (const ind of reg.indicators) {
  const m = meta[ind.id];
  if (!m) { errors.push(`${ind.id}: missing metadata`); continue; }
  if (m.code !== ind.code) errors.push(`${ind.id}: code mismatch`);
  for (const k of ['name', 'sourceNote', 'sourceOrganization', 'apiLastUpdated', 'fetchedAt']) if (!m[k]) errors.push(`${ind.id}: metadata field ${k} empty`);
  const s = JSON.parse(fs.readFileSync(`${d}series/${ind.id}.json`, 'utf8'));
  for (const [c, pts] of Object.entries(s)) {
    if (!iso.has(c)) errors.push(`${ind.id}: unknown country ${c}`);
    let prev = -Infinity;
    for (const [y, v] of pts) {
      points++;
      if (!Number.isInteger(y) || y < 1900 || y > 2100) errors.push(`${ind.id}/${c}: bad year ${y}`);
      if (y <= prev) errors.push(`${ind.id}/${c}: years not strictly ascending at ${y}`);
      if (typeof v !== 'number' || !Number.isFinite(v)) errors.push(`${ind.id}/${c}: bad value at ${y}`);
      prev = y;
    }
    if (['agri', 'industry', 'services'].includes(ind.id) && pts.some(([, v]) => v < -5 || v > 105)) errors.push(`${ind.id}/${c}: value-added share outside -5..105`);
    if (['exports', 'imports'].includes(ind.id) && pts.some(([, v]) => v < 0 || v > 1000)) errors.push(`${ind.id}/${c}: trade share outside 0..1000`);
    if (ind.kind === 'count' && pts.some(([, v]) => v < 0)) errors.push(`${ind.id}/${c}: negative count`);
  }
}

// --- trade snapshot (WITS) ---
const td = d + 'trade/';
const tIdx = JSON.parse(fs.readFileSync(td + 'index.json', 'utf8'));
const tradeIso = new Set(countries.filter((c) => !c.aggregate).map((c) => c.iso3));
let tradeFiles = 0;
for (const [code, r] of Object.entries(tIdx.reporters)) {
  const f = td + code + '.json';
  if (!r.available) { if (fs.existsSync(f)) errors.push(`trade/${code}: marked unavailable but file exists`); continue; }
  tradeFiles++;
  const t = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const fl of ['X', 'M']) {
    const tot = new Map(t.totals[fl]);
    for (let i = 1; i < t.totals[fl].length; i++) if (t.totals[fl][i][0] <= t.totals[fl][i - 1][0]) errors.push(`trade/${code}/${fl}: years not ascending`);
    for (const [, v] of t.totals[fl]) if (!(v >= 0)) errors.push(`trade/${code}/${fl}: negative or invalid total`);
    for (const [y, p] of Object.entries(t.partners)) {
      let sum = 0;
      for (const [k, v] of Object.entries(p[fl])) { sum += v; if (!tradeIso.has(k)) errors.push(`trade/${code}/${fl}/${y}: partner ${k} is not a known country`); if (!(v > 0)) errors.push(`trade/${code}/${fl}/${y}/${k}: non-positive`); }
      const T = tot.get(Number(y)); if (T && sum / T > 1.15) errors.push(`trade/${code}/${fl}/${y}: partners sum to ${(sum / T * 100).toFixed(0)}% of the world total`);
    }
  }
}
if (tradeFiles < 150) errors.push('trade: too few reporters with data');
console.log(`validate-data: trade ${tradeFiles} reporters`);
const map = JSON.parse(fs.readFileSync(d + 'map.json', 'utf8'));
if (map.features.length < 150) errors.push('map has too few shapes');
console.log(`validate-data: ${reg.indicators.length} indicators, ${points} observations, ${countries.length} countries, ${map.features.length} map shapes`);
if (errors.length) { console.error(errors.slice(0, 30).join('\n')); process.exit(1); }
console.log('validate-data: OK');
