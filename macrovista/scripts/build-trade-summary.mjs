// Builds public/data/trade/summary.json: one compact row per reporter, used for rankings and scenario exposure tables.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const dir = 'public/data/trade';
const rows = {};
for (const f of readdirSync(dir)) {
  if (!/^[A-Z]{3}\.json$/.test(f)) continue;
  const t = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')); const y = t.latestYear;
  const v = (pts) => pts?.find((p) => p[0] === y)?.[1] ?? null;
  rows[t.iso3] = { year: y, X: v(t.totals.X), M: v(t.totals.M), fuelX: v(t.products.X['27-27_Fuels']), fuelM: v(t.products.M['27-27_Fuels']) };
}
writeFileSync(`${dir}/summary.json`, JSON.stringify({ unit: 'US$ thousand, current prices, latest reported year per country', rows }));
console.log('summary rows:', Object.keys(rows).length);

// Concentration of partners (HHI over attributed country partners, same formula as shared/trade.ts hhi) at each country's latest partner year.
const hhi = (vals) => { const s = vals.reduce((a, b) => a + b, 0); return vals.length < 2 || !(s > 0) ? null : vals.reduce((a, v) => a + Math.pow((v / s) * 100, 2), 0); };
const conc = {};
for (const f of readdirSync(dir)) {
  if (!/^[A-Z]{3}\.json$/.test(f)) continue;
  const t = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  const ys = Object.keys(t.partners ?? {}).map(Number).sort((a, b) => a - b);
  if (!ys.length) continue;
  const y = ys[ys.length - 1]; const p = t.partners[y];
  conc[t.iso3] = { year: y, impHHI: hhi(Object.values(p.M ?? {})), expHHI: hhi(Object.values(p.X ?? {})) };
}
writeFileSync(`${dir}/concentration.json`, JSON.stringify({ unit: 'HHI 0–10,000 over attributed country partners, latest year with a partner breakdown', rows: conc }));
console.log('concentration rows:', Object.keys(conc).length);
