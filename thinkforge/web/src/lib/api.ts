export const API_BASE = ((import.meta.env.VITE_API_BASE as string | undefined) ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

const PARTICIPANT_KEY = 'thinkforge.participant.v1';
const ADMIN_KEY = 'thinkforge.publisher.v1';

function safeGet(store: () => Storage, key: string): string | null {
  try {
    return store().getItem(key);
  } catch {
    return null;
  }
}
function safeSet(store: () => Storage, key: string, value: string | null) {
  try {
    if (value === null) store().removeItem(key);
    else store().setItem(key, value);
  } catch {
    /* storage unavailable (private mode); the session simply won't persist */
  }
}

export const participantToken = {
  get: () => safeGet(() => localStorage, PARTICIPANT_KEY),
  set: (v: string | null) => {
    safeSet(() => localStorage, PARTICIPANT_KEY, v);
    window.dispatchEvent(new Event('thinkforge:identity'));
  },
};

export const adminToken = {
  get: () => safeGet(() => sessionStorage, ADMIN_KEY),
  set: (v: string | null) => {
    safeSet(() => sessionStorage, ADMIN_KEY, v);
    window.dispatchEvent(new Event('thinkforge:admin'));
  },
};

type RequestOptions = {
  method?: string;
  body?: unknown;
  admin?: boolean;
  signal?: AbortSignal;
};

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const isForm = opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (opts.admin) {
    const t = adminToken.get();
    if (t) headers.Authorization = `Bearer ${t}`;
  } else {
    const p = participantToken.get();
    if (p) headers['X-Participant-Token'] = p;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
      signal: opts.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'network', 'Could not reach the THINKFORGE server. Check your connection and try again.');
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const e = (data as { error?: { code: string; message: string; details?: unknown } } | null)?.error;
    if (opts.admin && res.status === 401) adminToken.set(null);
    throw new ApiError(res.status, e?.code ?? 'http_error', e?.message ?? `Request failed (${res.status}).`, e?.details);
  }
  return data as T;
}

export function assetUrl(key: string): string {
  return `${API_BASE}/api/assets/${key}`;
}

/** Ensures this browser has an anonymous identity; creates one on first use. */
let creating: Promise<string> | null = null;
export async function ensureParticipant(): Promise<string> {
  const existing = participantToken.get();
  if (existing) return existing;
  creating ??= api<{ token: string }>('/api/participants', { method: 'POST' })
    .then((r) => {
      participantToken.set(r.token);
      return r.token;
    })
    .finally(() => {
      creating = null;
    });
  return creating;
}
