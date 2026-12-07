/// <reference types="@cloudflare/workers-types" />
import registry from '../../shared/registry.json';
import { parseWbPage, rowsToSeries } from '../../shared/wb.js';

/**
 * Live check against the World Bank API for ONE country and ONE registered indicator.
 * Inputs are validated against the registry (no free-form upstream URLs), responses are cached, upstream has a timeout.
 * GET /api/wb?country=IND&indicator=gdp
 */
const ALLOWED = new Map(registry.indicators.map((i) => [i.id, i.code]));
const TTL = 6 * 3600;
const TIMEOUT_MS = 8000;
const WINDOW_MS = 60_000, LIMIT = 30;
const hits = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  const a = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  a.push(now); hits.set(ip, a);
  if (hits.size > 5000) hits.clear();
  return a.length > LIMIT;
}
const json = (o: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...extra } });

export interface Deps { fetchImpl?: typeof fetch; cache?: Cache | null; now?: () => number }

export async function handle(request: Request, deps: Deps = {}): Promise<Response> {
  if (request.method !== 'GET') return json({ error: 'Use GET' }, 405, { allow: 'GET' });
  const url = new URL(request.url);
  const country = (url.searchParams.get('country') ?? '').toUpperCase();
  const indicator = url.searchParams.get('indicator') ?? '';
  if (!/^[A-Z]{3}$/.test(country)) return json({ error: 'country must be a 3-letter ISO code' }, 400);
  const code = ALLOWED.get(indicator);
  if (!code) return json({ error: 'unknown indicator' }, 400);
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  if (limited(ip)) return json({ error: 'Too many requests. Wait a minute.' }, 429, { 'retry-after': '60' });

  const cacheKey = new Request(`https://macrovista.cache/wb/${country}/${indicator}`);
  const cached = await deps.cache?.match(cacheKey);
  if (cached) return new Response(cached.body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'x-cache': 'HIT' } });

  const f = deps.fetchImpl ?? fetch;
  const upstream = `https://api.worldbank.org/v2/country/${country}/indicator/${code}?format=json&per_page=200&date=1960:2100`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await f(upstream, { signal: ctl.signal, headers: { 'user-agent': 'MacroVista/0.1 (Rudra Labs)' } });
    if (!res.ok) return json({ error: 'World Bank API unavailable', status: res.status }, 502);
    const page = parseWbPage(await res.json());
    const points = rowsToSeries(page.rows)[country] ?? [];
    const body = JSON.stringify({ country, indicator, code, points, apiLastUpdated: page.lastupdated, fetchedAt: new Date((deps.now ?? Date.now)()).toISOString(), source: 'World Bank API v2 (live)' });
    const out = new Response(body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${TTL}`, 'x-cache': 'MISS' } });
    if (deps.cache) await deps.cache.put(cacheKey, out.clone());
    return out;
  } catch (e) {
    const timedOut = ctl.signal.aborted;
    return json({ error: timedOut ? 'World Bank API timed out' : 'Could not read the World Bank API response' }, timedOut ? 504 : 502);
  } finally { clearTimeout(timer); }
}

export const onRequest: PagesFunction = async ({ request }) => handle(request, { cache: typeof caches !== 'undefined' ? (caches as unknown as { default: Cache }).default : null });
