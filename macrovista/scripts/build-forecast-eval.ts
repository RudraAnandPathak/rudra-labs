/** Build public/data/forecast/evaluation.json: pooled out-of-sample evaluation of every model on every country. Run: npx vite-node scripts/build-forecast-eval.ts */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { evaluatePool, quantile, FORECAST_VERSION, type Target } from '../shared/forecast';
const rd = (f: string) => JSON.parse(readFileSync(`public/data/${f}`, 'utf8'));
const isos: string[] = rd('countries.json').countries.filter((c: { iso3?: string }) => c.iso3).map((c: { iso3: string }) => c.iso3);
const cfg: { t: Target; file: string; log?: boolean }[] = [{ t: 'growth', file: 'growth' }, { t: 'inflation', file: 'inflation' }, { t: 'unemployment', file: 'unemployment' }];
const refYear = 2024; const out: Record<string, unknown> = { version: FORECAST_VERSION, builtAt: new Date().toISOString(), refYear, targets: {} };
for (const c of cfg) {
  const s = rd(`series/${c.file}.json`); const p = evaluatePool(isos.filter((i) => s[i]).map((i) => ({ id: i, pts: s[i] })), c.t, refYear);
  const q: Record<string, { lo: number; hi: number; n: number }> = {};
  for (const h of Object.keys(p.errors)) { const e = p.errors[h][p.best] ?? []; q[h] = { lo: quantile(e, 0.1), hi: quantile(e, 0.9), n: e.length }; }
  (out.targets as Record<string, unknown>)[c.t] = { countries: p.n, best: p.best, models: p.models, q };
}
mkdirSync('public/data/forecast', { recursive: true }); writeFileSync('public/data/forecast/evaluation.json', JSON.stringify(out));
console.log('wrote evaluation.json', Object.entries(out.targets as Record<string, { best: string; countries: number }>).map(([k, v]) => `${k}:${v.best}(${v.countries})`).join(' '));
