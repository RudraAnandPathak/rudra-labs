import { describe, expect, it, vi } from 'vitest';
import { handle } from '../functions/api/wb';
import { parseWbPage, rowsToSeries } from '../shared/wb.js';

const page = (rows: unknown[]) => [{ page: 1, pages: 1, total: rows.length, lastupdated: '2026-11-11' }, rows];
const row = (iso: string, date: string, value: number | null) => ({ countryiso3code: iso, date, value });
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
let n = 0;
const req = (q: string, method = 'GET', ip?: string) => new Request(`https://x.test/api/wb?${q}`, { method, headers: { 'cf-connecting-ip': ip ?? `10.0.0.${++n}` } });

describe('normaliser', () => {
  it('drops nulls, sorts ascending, rejects aggregates without ISO3 codes', () => {
    const s = rowsToSeries([row('IND', '2002', 3), row('IND', '2000', 1), row('IND', '2001', null), row('', '2000', 5), { countryiso3code: 'IND', date: 'abc', value: 1 }]);
    expect(s).toEqual({ IND: [[2000, 1], [2002, 3]] });
  });
  it('keeps 8 significant digits', () => { expect(rowsToSeries([row('IND', '2000', 1.234567891234)]).IND[0][1]).toBe(1.2345679); });
  it('filters with keep set', () => { expect(Object.keys(rowsToSeries([row('IND', '2000', 1), row('USA', '2000', 2)], new Set(['USA'])))).toEqual(['USA']); });
  it('throws on the World Bank error shape and on junk', () => {
    expect(() => parseWbPage([{ message: [{ id: '120', value: 'Invalid value' }] }])).toThrow(/Invalid value/);
    expect(() => parseWbPage({})).toThrow();
  });
});

describe('/api/wb', () => {
  it('rejects non-GET, bad country and unknown indicator without calling upstream', async () => {
    const f = vi.fn();
    expect((await handle(req('country=IND&indicator=gdp', 'POST'), { fetchImpl: f })).status).toBe(405);
    expect((await handle(req('country=IN&indicator=gdp'), { fetchImpl: f })).status).toBe(400);
    expect((await handle(req('country=IND&indicator=../../x'), { fetchImpl: f })).status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it('fetches the registered code, normalises, and reports the source', async () => {
    const f = vi.fn(async () => ok(page([row('IND', '2001', 2), row('IND', '2000', 1)])));
    const r = await handle(req('country=ind&indicator=inflation'), { fetchImpl: f as unknown as typeof fetch, now: () => 0 });
    const b = await r.json() as any;
    expect(r.status).toBe(200);
    expect(b.points).toEqual([[2000, 1], [2001, 2]]);
    expect(b.code).toBe('FP.CPI.TOTL.ZG');
    expect(b.apiLastUpdated).toBe('2026-11-11');
    expect(String((f.mock.calls[0] as unknown[])[0])).toContain('/country/IND/indicator/FP.CPI.TOTL.ZG');
  });
  it('serves from cache without calling upstream', async () => {
    const store = new Map<string, Response>();
    const cache = { match: async (k: Request) => store.get(k.url)?.clone(), put: async (k: Request, v: Response) => { store.set(k.url, v); } } as unknown as Cache;
    const f = vi.fn(async () => ok(page([row('USA', '2000', 1)])));
    await handle(req('country=USA&indicator=gdp'), { fetchImpl: f as unknown as typeof fetch, cache });
    const second = await handle(req('country=USA&indicator=gdp'), { fetchImpl: f as unknown as typeof fetch, cache });
    expect(second.headers.get('x-cache')).toBe('HIT');
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('returns 502 for upstream errors and unreadable bodies; never invents data', async () => {
    expect((await handle(req('country=USA&indicator=gdp'), { fetchImpl: (async () => new Response('x', { status: 503 })) as typeof fetch })).status).toBe(502);
    expect((await handle(req('country=USA&indicator=gdp'), { fetchImpl: (async () => ok([{ message: [{ value: 'bad' }] }])) as typeof fetch })).status).toBe(502);
  });
  it('times out with 504', async () => {
    vi.useFakeTimers();
    const f = ((_u: string, init: RequestInit) => new Promise((_res, rej) => init.signal!.addEventListener('abort', () => rej(new Error('aborted'))))) as unknown as typeof fetch;
    const p = handle(req('country=USA&indicator=gdp'), { fetchImpl: f });
    await vi.advanceTimersByTimeAsync(8100);
    expect((await p).status).toBe(504);
    vi.useRealTimers();
  });
  it('rate-limits one IP after 30 requests', async () => {
    const f = (async () => ok(page([]))) as unknown as typeof fetch;
    let last = 200;
    for (let i = 0; i < 32; i++) last = (await handle(req('country=USA&indicator=gdp', 'GET', '9.9.9.9'), { fetchImpl: f })).status;
    expect(last).toBe(429);
  });
});
