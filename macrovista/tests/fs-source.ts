import { existsSync, readFileSync } from 'node:fs';
import type { DataSource } from '../shared/context-build';

const rd = (f: string) => JSON.parse(readFileSync(`public/data/${f}`, 'utf8'));
/** DataSource over the committed snapshot files, for tests that run without a server. */
export const fsSource: DataSource & { tradeFetchedAt?: () => Promise<string | null> } = {
  countries: async () => rd('countries.json').countries,
  series: async (id) => rd(`series/${id}.json`),
  trade: async (iso) => (existsSync(`public/data/trade/${iso}.json`) ? rd(`trade/${iso}.json`) : null),
  summary: async () => rd('trade/summary.json').rows,
  conc: async () => rd('trade/concentration.json').rows,
  tradeFetchedAt: async () => (existsSync('public/data/trade/index.json') ? rd('trade/index.json').fetchedAt ?? null : null),
};
