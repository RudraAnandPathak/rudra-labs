// POST /api/chat — "Ask Orbit", the OrbitWatch AI analyst (Google Gemini, free tier).
// The key lives only in the GEMINI_API_KEY Pages secret; it never reaches the browser.

import { json } from '../_lib/celestrak.js';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
// Tried in order; a model that 404s (renamed / not available to this key) falls through.
const DEFAULT_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.5-flash'];

export const LIMITS = { messages: 12, messageChars: 2000, contextChars: 6000 };

const SYSTEM = `You are "Orbit", the AI analyst inside OrbitWatch, a live satellite and space-debris tracker built by Rudra Labs.
- Answer ANY question the user asks, space-related or not, clearly and accurately.
- When a "Live context" block is provided, it is real data computed in the user's browser from CelesTrak GP (orbital element) data using the SGP4 model. Use it for questions about the selected object, and say the numbers come from OrbitWatch's live data.
- SGP4 positions are estimates that drift as element sets age; mention this when precision matters.
- Never invent satellite facts (owners, launch dates, missions). If you are unsure, say so.
- Keep answers concise (under ~250 words unless asked for more). Use short paragraphs or bullet points. Plain text or light Markdown only.
- If the user writes in Hindi, reply in Hindi.`;

export function validateBody(body) {
  if (!body || typeof body !== 'object') return 'Invalid JSON body';
  const { messages, context } = body;
  if (!Array.isArray(messages) || messages.length === 0) return 'messages must be a non-empty array';
  if (messages.length > LIMITS.messages) return `At most ${LIMITS.messages} messages`;
  for (const m of messages) {
    if (!m || (m.role !== 'user' && m.role !== 'model')) return 'Each message needs role "user" or "model"';
    if (typeof m.text !== 'string' || !m.text.trim()) return 'Each message needs text';
    if (m.text.length > LIMITS.messageChars) return `Messages are limited to ${LIMITS.messageChars} characters`;
  }
  if (messages[messages.length - 1].role !== 'user') return 'Last message must be from the user';
  if (context != null && (typeof context !== 'string' || context.length > LIMITS.contextChars)) return 'Invalid context';
  return null;
}

export function buildPayload({ messages, context }) {
  const contents = messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] }));
  if (context) {
    const last = contents[contents.length - 1];
    last.parts = [{ text: `Live context (OrbitWatch, computed now):\n${context}\n\nUser question:\n${last.parts[0].text}` }];
  }
  return {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents,
    generationConfig: { temperature: 0.5, maxOutputTokens: 1024 },
  };
}

export function extractText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts.map((p) => p.text || '').join('').trim();
}

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) {
    return json({ error: 'The AI analyst is not configured yet (missing GEMINI_API_KEY secret).' }, 503);
  }
  const len = Number(request.headers.get('content-length') || 0);
  if (len > 40000) return json({ error: 'Request too large' }, 413);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid JSON body' }, 400); }
  const problem = validateBody(body);
  if (problem) return json({ error: problem }, 400);

  const payload = JSON.stringify(buildPayload(body));
  const models = [env.GEMINI_MODEL, ...DEFAULT_MODELS].filter((m, i, a) => m && a.indexOf(m) === i);

  for (const model of models) {
    let res;
    try {
      res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: payload,
      });
    } catch {
      return json({ error: 'Could not reach the AI service. Please try again.' }, 502);
    }
    if (res.status === 404) continue; // model not available to this key — try the next one
    if (res.status === 429) {
      return json({ error: 'Orbit is getting a lot of questions right now (free-tier limit). Please try again in a minute.' }, 429, { 'retry-after': '60' });
    }
    if (!res.ok) return json({ error: `AI service error (${res.status}). Please try again.` }, 502);
    const data = await res.json();
    const text = extractText(data);
    if (!text) {
      const reason = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason;
      return json({ error: reason ? `No answer was returned (${reason}).` : 'No answer was returned.' }, 502);
    }
    return json({ text, model }, 200, { 'cache-control': 'no-store' });
  }
  return json({ error: 'No configured Gemini model is available for this API key. Set GEMINI_MODEL.' }, 502);
}
