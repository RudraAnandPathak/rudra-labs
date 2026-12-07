/// <reference types="@cloudflare/workers-types" />
import { Index } from '../../shared/retrieval';
import { MAX_QUESTION, refusal } from '../../shared/grounding';
import { answerSays, MAX_HISTORY_TURNS, type Turn } from '../../shared/says';
import { buildRouter, type AiEnv } from '../../shared/ai/router';
import type { Chunk } from '../../shared/types';

interface Env extends AiEnv { ASSETS: Fetcher }

const WINDOW_MS = 60_000;
const LIMIT = 8;

let indexPromise: Promise<Index> | null = null;
const hits = new Map<string, number[]>();

async function getIndex(env: Env, origin: string): Promise<Index> {
  indexPromise ??= (async () => {
    const res = await env.ASSETS.fetch(new URL('/data/corpus.json', origin));
    if (!res.ok) throw new Error('corpus unavailable');
    const j = (await res.json()) as { chunks: Chunk[] };
    return new Index(j.chunks);
  })();
  try { return await indexPromise; } catch (e) { indexPromise = null; throw e; }
}

// Best-effort per-isolate limit. A Cloudflare WAF rate-limiting rule is the recommended real control.
function limited(ip: string): boolean {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > LIMIT;
}

const json = (o: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  if (limited(ip)) return json(refusal('Too many questions in a short time. Please wait a minute and try again.'), 429, { 'retry-after': '60' });
  if (Number(request.headers.get('content-length') ?? 0) > 20_000) return json(refusal('Request too large.'), 413);
  let body: { question?: unknown; history?: unknown; lang?: unknown };
  try { body = await request.json(); } catch { return json(refusal('Invalid request.'), 400); }
  const question = typeof body.question === 'string' ? body.question : '';
  const history: Turn[] = Array.isArray(body.history)
    ? (body.history as { q?: unknown; a?: unknown }[]).filter((t) => typeof t?.q === 'string' && typeof t?.a === 'string').slice(-MAX_HISTORY_TURNS).map((t) => ({ q: String(t.q).slice(0, 300), a: String(t.a).slice(0, 300) }))
    : [];
  const lang = body.lang === 'en' || body.lang === 'hi' ? body.lang : 'auto';
  if (question.length > MAX_QUESTION) return json(refusal(`Please keep the question under ${MAX_QUESTION} characters.`), 400);
  const origin = new URL(request.url).origin;
  try {
    const index = await getIndex(env, origin);
    // Only provider name, outcome and failure kind are logged. Never questions, prompts, keys or responses.
    const router = buildRouter(env, undefined, (e) => console.log(JSON.stringify({ ev: 'ai', ...e })));
    const res = await answerSays({ question, history, lang }, { index, router });
    return json(res);
  } catch {
    return json(refusal('The service could not answer right now. Please try again later.'), 503);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: 'Use POST' }, 405, { allow: 'POST' });
