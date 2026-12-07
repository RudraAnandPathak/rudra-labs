/// <reference types="@cloudflare/workers-types" />
/**
 * POST /api/chat — general-purpose assistant backed by Google Gemini.
 * Secret required: GEMINI_API_KEY. Optional vars: GEMINI_MODEL, CHAT_HOURLY_LIMIT, CHAT_DAILY_CAP, IP_SALT.
 * Protections: same-origin check, validation, per-hashed-IP hourly limit, global daily cap, upstream timeout.
 * The key stays on the server; upstream error bodies are never returned to the browser.
 */
import { buildSystemPrompt, parseGeminiResponse, parseMessages, toGeminiContents, type SiteContext } from './_chat-lib';

interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  CHAT_HOURLY_LIMIT?: string;
  CHAT_DAILY_CAP?: string;
  IP_SALT?: string;
}

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function loadContext(env: Env, request: Request): Promise<SiteContext | null> {
  try {
    const res = await env.ASSETS.fetch(new URL('/chat-context.json', request.url));
    return res.ok ? ((await res.json()) as SiteContext) : null;
  } catch {
    return null;
  }
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ ok: false, error: 'Forbidden.' }, 403);
  if (!env.GEMINI_API_KEY) return json({ ok: false, error: 'The assistant is not configured yet.' }, 503);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }
  const parsed = parseMessages(body);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);

  // Rate limiting (needs D1). If D1 is missing, fail closed so the key cannot be drained.
  if (!env.DB) return json({ ok: false, error: 'The assistant is not configured yet.' }, 503);
  try {
    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
    const ipHash = await sha256(`${env.IP_SALT ?? 'rudra-labs'}:${ip}`);
    const hourly = Number(env.CHAT_HOURLY_LIMIT) || 20;
    const daily = Number(env.CHAT_DAILY_CAP) || 400;
    const since = (h: number) => `strftime('%Y-%m-%dT%H:%M:%fZ','now','-${h} hour')`;
    const mine = await env.DB.prepare(`SELECT COUNT(*) AS n FROM chat_usage WHERE ip_hash = ? AND created_at > ${since(1)}`).bind(ipHash).first<{ n: number }>();
    if ((mine?.n ?? 0) >= hourly) return json({ ok: false, error: 'You have sent a lot of messages. Please try again in a while.' }, 429);
    const all = await env.DB.prepare(`SELECT COUNT(*) AS n FROM chat_usage WHERE created_at > ${since(24)}`).first<{ n: number }>();
    if ((all?.n ?? 0) >= daily) return json({ ok: false, error: 'The assistant has reached its daily limit. Please try again tomorrow.' }, 429);
    await env.DB.prepare('INSERT INTO chat_usage (ip_hash) VALUES (?)').bind(ipHash).run();
    // Opportunistic cleanup of old rows.
    await env.DB.prepare(`DELETE FROM chat_usage WHERE created_at < ${since(48)}`).run();
  } catch {
    return json({ ok: false, error: 'The assistant is temporarily unavailable.' }, 503);
  }

  const ctx = await loadContext(env, request);
  const model = (env.GEMINI_MODEL || DEFAULT_MODEL).replace(/[^a-zA-Z0-9._-]/g, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt(ctx) }] },
        contents: toGeminiContents(parsed.messages),
        generationConfig: { maxOutputTokens: 1500 },
      }),
    });
    if (res.status === 429) return json({ ok: false, error: 'The assistant is busy right now (free-tier limit). Please try again in a minute.' }, 429);
    if (!res.ok) return json({ ok: false, error: 'The assistant could not answer right now. Please try again.' }, 502);
    const out = parseGeminiResponse(await res.json());
    if (out.blocked) return json({ ok: true, reply: 'Sorry, I cannot help with that request.' });
    if (!out.text) return json({ ok: false, error: 'The assistant returned an empty answer. Please try rephrasing.' }, 502);
    return json({ ok: true, reply: out.text });
  } catch {
    return json({ ok: false, error: 'The assistant timed out. Please try again.' }, 504);
  } finally {
    clearTimeout(timer);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ ok: false, error: 'Method not allowed.' }, 405);
