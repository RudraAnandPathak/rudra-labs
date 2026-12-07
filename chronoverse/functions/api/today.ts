import { fail, json, type Env } from '../_shared';

/**
 * Proxies Wikipedia's "On this day" feed (CC BY-SA) with a descriptive User-Agent, as Wikimedia's
 * API policy asks, and caches each date for six hours at the edge.
 */
interface WikiItem { text: string; year?: number; pages?: { titles?: { normalized?: string }; content_urls?: { desktop?: { page?: string } } }[] }

export const onRequestGet: PagesFunction<Env> = async ({ request, waitUntil }) => {
  const md = new URL(request.url).searchParams.get('md') ?? '';
  if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(md)) return fail(400, 'md must be MM-DD');
  const cache = caches.default;
  const key = new Request(`https://chronoverse.cache/today/${md}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  const [mm, dd] = md.split('-');
  const res = await fetch(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/all/${mm}/${dd}`, { headers: { 'user-agent': 'ChronoVerse/0.1 (Rudra Labs educational history platform)', accept: 'application/json' } });
  if (!res.ok) return fail(502, `Wikipedia feed returned ${res.status}`);
  const data = (await res.json()) as Record<'selected' | 'events' | 'births' | 'deaths', WikiItem[] | undefined>;
  const map = (xs: WikiItem[] | undefined, kind: 'event' | 'birth' | 'death', n: number) => (xs ?? []).filter((x) => typeof x.year === 'number').slice(0, n).map((x) => ({
    year: x.year as number, text: kind === 'event' ? x.text : `${kind === 'birth' ? 'Birth' : 'Death'} of ${x.text}`, kind,
    href: x.pages?.[0]?.content_urls?.desktop?.page, source: 'Wikipedia — On this day',
  }));
  const seen = new Set<string>();
  const events = [...map(data.selected, 'event', 10), ...map(data.events, 'event', 10)].filter((e) => { if (seen.has(e.text)) return false; seen.add(e.text); return true; }).slice(0, 12);
  const out = json({ md, items: [...events, ...map(data.births, 'birth', 5), ...map(data.deaths, 'death', 5)].sort((a, b) => a.year - b.year), license: 'CC BY-SA 4.0 (Wikipedia)' }, 200, { 'cache-control': 'public, max-age=21600' });
  waitUntil(cache.put(key, out.clone()));
  return out;
};
