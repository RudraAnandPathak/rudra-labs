import { describe, it, expect, vi } from 'vitest';
import { cachedFetch, looksLikeJsonArray, parseCatnr, parseIntdesLaunch, escapeHtml } from '../functions/_lib/celestrak.js';
import { onRequestGet as gpHandler } from '../functions/api/gp/[group].js';
import { validateBody, buildPayload, extractText, onRequestPost as chat } from '../functions/api/chat.js';
import { onRequestGet as launchShare } from '../functions/l/[intdes].js';

function memoryKV() {
  const store = new Map();
  return {
    store,
    async get(k) { return store.has(k) ? store.get(k).value : null; },
    async getWithMetadata(k) { const e = store.get(k); return e ? { value: e.value, metadata: e.metadata } : { value: null, metadata: null }; },
    async put(k, value, opts = {}) { store.set(k, { value, metadata: opts.metadata }); },
    async delete(k) { store.delete(k); },
  };
}
const enc = (s) => new TextEncoder().encode(s).buffer;
const okFetch = (body = '[{"NORAD_CAT_ID":25544}]') => vi.fn(async () => new Response(body, { status: 200 }));

describe('cachedFetch (KV stale-while-revalidate)', () => {
  it('MISS fetches once and stores; HIT does not refetch', async () => {
    const kv = memoryKV(); const f = okFetch();
    const env = { ORBIT_KV: kv };
    const r1 = await cachedFetch({ env, key: 'gp:x', url: 'u', ttl: 7200, fetchImpl: f });
    expect(r1.headers.get('x-orbitwatch-cache')).toBe('MISS');
    expect(await r1.text()).toContain('25544');
    const r2 = await cachedFetch({ env, key: 'gp:x', url: 'u', ttl: 7200, fetchImpl: f });
    expect(r2.headers.get('x-orbitwatch-cache')).toBe('HIT');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('serves STALE immediately and refreshes in the background', async () => {
    const kv = memoryKV(); const f = okFetch('[2]');
    await kv.put('data:gp:x', enc('[1]'), { metadata: { fetchedAt: Date.now() - 3 * 3600e3 } });
    const pending = [];
    const r = await cachedFetch({ env: { ORBIT_KV: kv }, waitUntil: (p) => pending.push(p), key: 'gp:x', url: 'u', ttl: 7200, fetchImpl: f });
    expect(r.headers.get('x-orbitwatch-cache')).toBe('STALE');
    expect(await r.text()).toBe('[1]');
    await Promise.all(pending);
    expect(new TextDecoder().decode(kv.store.get('data:gp:x').value)).toBe('[2]');
  });

  it('backs off after an upstream error and does not hammer CelesTrak', async () => {
    const kv = memoryKV();
    const f = vi.fn(async () => new Response('Forbidden', { status: 403 }));
    const env = { ORBIT_KV: kv };
    const r1 = await cachedFetch({ env, key: 'gp:y', url: 'u', ttl: 7200, fetchImpl: f });
    expect(r1.status).toBe(503);
    const r2 = await cachedFetch({ env, key: 'gp:y', url: 'u', ttl: 7200, fetchImpl: f });
    expect(r2.status).toBe(503);
    expect(f).toHaveBeenCalledTimes(1);
    expect(kv.store.has('backoff:gp:y')).toBe(true);
    expect(kv.store.has('lock:gp:y')).toBe(false);
  });

  it('treats a non-JSON 200 ("No GP data found") as not-found without back-off', async () => {
    const kv = memoryKV();
    const r = await cachedFetch({ env: { ORBIT_KV: kv }, key: 'gp:z', url: 'u', ttl: 7200, fetchImpl: okFetch('No GP data found') });
    expect(r.status).toBe(404);
    expect(kv.store.has('backoff:gp:z')).toBe(false);
  });
});

describe('route guards', () => {
  it('rejects groups that are not allow-listed', async () => {
    const r = await gpHandler({ params: { group: 'everything' }, env: {} });
    expect(r.status).toBe(400);
  });
  it('validators', () => {
    expect(looksLikeJsonArray(enc('  \n[1]'))).toBe(true);
    expect(looksLikeJsonArray(enc('<html>'))).toBe(false);
    expect(parseCatnr('25544')).toBe(25544);
    expect(parseCatnr('101283')).toBe(101283);
    expect(parseCatnr('1;DROP')).toBeNull();
    expect(parseIntdesLaunch('2026-249')).toBe('2026-249');
    expect(parseIntdesLaunch('2026-249A')).toBeNull();
    expect(escapeHtml('<a href="x">')).toBe('&lt;a href=&quot;x&quot;&gt;');
  });
  it('launch share page has OG tags and forwards to the app', async () => {
    const r = await launchShare({ params: { intdes: '2026-249' }, request: new Request('https://orbitwatch.pages.dev/l/2026-249') });
    const html = await r.text();
    expect(html).toContain('og:title');
    expect(html).toContain('/?launch=2026-249');
  });
});

describe('chat endpoint', () => {
  it('validates input', () => {
    expect(validateBody({ messages: [] })).toMatch(/non-empty/);
    expect(validateBody({ messages: [{ role: 'user', text: 'x'.repeat(3000) }] })).toMatch(/limited/);
    expect(validateBody({ messages: [{ role: 'model', text: 'hi' }] })).toMatch(/Last message/);
    expect(validateBody({ messages: [{ role: 'user', text: 'hi' }] })).toBeNull();
  });
  it('injects live context into the last user turn', () => {
    const p = buildPayload({ messages: [{ role: 'user', text: 'How high is it?' }], context: 'ISS alt 420 km' });
    expect(p.contents[0].parts[0].text).toContain('ISS alt 420 km');
    expect(p.systemInstruction.parts[0].text).toContain('OrbitWatch');
  });
  it('extracts text from a Gemini response', () => {
    expect(extractText({ candidates: [{ content: { parts: [{ text: 'Hello ' }, { text: 'there' }] } }] })).toBe('Hello there');
  });
  it('returns 503 when the key is missing', async () => {
    const r = await chat({ request: new Request('https://x/api/chat', { method: 'POST', body: '{}' }), env: {} });
    expect(r.status).toBe(503);
  });
  it('falls back to the next model on 404', async () => {
    const calls = [];
    const orig = globalThis.fetch;
    globalThis.fetch = vi.fn(async (url) => {
      calls.push(url);
      if (calls.length === 1) return new Response('{}', { status: 404 });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }), { status: 200 });
    });
    try {
      const r = await chat({
        request: new Request('https://x/api/chat', { method: 'POST', body: JSON.stringify({ messages: [{ role: 'user', text: 'hi' }] }) }),
        env: { GEMINI_API_KEY: 'k' },
      });
      const j = await r.json();
      expect(j.text).toBe('ok');
      expect(calls).toHaveLength(2);
      expect(calls[0]).toContain('gemini-3.8-flash');
    } finally { globalThis.fetch = orig; }
  });
});
