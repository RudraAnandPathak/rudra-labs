import type { Project } from '../types/project';

/** Talks to the optional CircuitForge server (Cloudflare Pages Functions in /functions). */
export interface Health { ok: boolean; db: boolean; ai: boolean; model?: string }

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `Server responded ${res.status}`);
  return body as T;
}

export async function health(): Promise<Health | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch('./api/health', { signal: ctrl.signal, headers: { accept: 'application/json' } });
    clearTimeout(t);
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return null;
    return await res.json();
  } catch { return null; }
}

export const listRemote = () => fetch('./api/projects').then((r) => json<{ projects: Project[] }>(r));
export const pushRemote = (p: Project) => fetch(`./api/projects/${encodeURIComponent(p.id)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p) }).then((r) => json<{ ok: true }>(r));

export interface AiReply { text: string; model: string }
export const askAi = (body: { question: string; task: string; context: string; history: { role: 'user' | 'model'; text: string }[] }) =>
  fetch('./api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => json<AiReply>(r));
