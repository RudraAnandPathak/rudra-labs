import { useCallback, useRef, useState } from 'react';
import type { Topic } from '../../shared/context-build';

export interface ContextInfo { kind: string; title: string; subject: string; facts: { id: string; label: string; value: number | string | null; unit: string; origin: string; year: number | null; source: string | null }[]; missing: string[]; warnings: string[]; sources: { label: string; url?: string }[] }
export interface AnalystReply {
  status: 'verified' | 'limited' | 'unavailable' | 'error';
  reason?: string; message?: string; answer?: string; issues?: string; fallback?: string; disclaimer?: string; model?: string; cached?: boolean;
  context?: ContextInfo; sources?: { label: string; url?: string }[]; retryAfter?: string;
}
export interface Turn { id: number; question: string; reply: AnalystReply | null }
export const MAX_QUESTION = 500;

/** Calls POST /api/analyst. The browser only sends the question, a topic selector and up to four earlier messages; the server builds all data context itself. */
export async function askAnalyst(question: string, topic: Topic, history: { role: 'user' | 'assistant'; text: string }[], signal?: AbortSignal): Promise<AnalystReply> {
  try {
    const res = await fetch('/api/analyst', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, topic, history }), signal });
    let b: any = null; try { b = await res.json(); } catch { /* not JSON */ }
    if (b && typeof b.status === 'string') return { ...b, retryAfter: res.headers.get('retry-after') ?? undefined };
    if (res.status === 404) return { status: 'unavailable', reason: 'not_deployed', message: 'The analyst endpoint is not available here. It runs only on a deployment (Cloudflare Pages) with the Gemini key configured.' };
    if (res.status === 429) return { status: 'error', message: 'Too many questions. Wait a minute and try again.' };
    return { status: 'error', message: b?.error ?? `The analyst could not be reached (HTTP ${res.status}).` };
  } catch (e) {
    if ((e as Error).name === 'AbortError') return { status: 'error', message: 'Cancelled.' };
    return { status: 'error', message: 'The analyst could not be reached. Check your connection and try again.' };
  }
}

export function useConversation() {
  const [turns, setTurns] = useState<Turn[]>([]); const [busy, setBusy] = useState(false);
  const ctl = useRef<AbortController | null>(null); const seq = useRef(0);
  const ask = useCallback(async (question: string, topic: Topic) => {
    const q = question.trim(); if (!q || q.length > MAX_QUESTION) return;
    const id = ++seq.current; const prior = turns.filter((t) => t.reply).slice(-2);
    const history = prior.flatMap((t) => [{ role: 'user' as const, text: t.question }, ...(t.reply?.status === 'verified' && t.reply.answer ? [{ role: 'assistant' as const, text: t.reply.answer }] : [])]).slice(-4);
    setTurns((t) => [...t, { id, question: q, reply: null }]); setBusy(true);
    ctl.current?.abort(); ctl.current = new AbortController();
    const reply = await askAnalyst(q, topic, history, ctl.current.signal);
    setTurns((t) => t.map((x) => (x.id === id ? { ...x, reply } : x))); setBusy(false);
  }, [turns]);
  const clear = () => { ctl.current?.abort(); setTurns([]); setBusy(false); };
  return { turns, busy, ask, clear };
}
