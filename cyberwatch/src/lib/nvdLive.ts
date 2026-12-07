/**
 * Live NVD client. The browser calls the NVD REST API 2.0 directly (it allows cross-origin requests).
 *
 * Rules this client keeps, because NVD enforces them:
 *  - at most 5 requests in any rolling 30 seconds without an API key, so calls are queued and spaced, never fired in a burst;
 *  - one identical query is answered from memory (and session storage) for 15 minutes instead of asking again;
 *  - every failure is classified so the page can say what happened, and the caller falls back to the shipped snapshot.
 */
import type { Affected, Cve, Cvss, Ref } from './types';

export const NVD_API = 'https://services.nvd.nist.gov/rest/json/cves/2.0';
const WINDOW_MS = 30_000;
const MAX_IN_WINDOW = 5;
const TTL_MS = 15 * 60_000;
const TIMEOUT_MS = 25_000;

export type NvdFailure = 'rate-limited' | 'unavailable' | 'network' | 'timeout' | 'bad-response' | 'not-found';
export class NvdError extends Error {
  constructor(public kind: NvdFailure, message: string) { super(message); }
}
export const FAILURE_TEXT: Record<NvdFailure, string> = {
  'rate-limited': 'NVD is rate-limiting requests (it allows 5 per 30 seconds without an API key).',
  unavailable: 'The NVD service answered with an error. It is sometimes down for maintenance.',
  network: 'The browser could not reach NVD. You may be offline, or a network or extension is blocking it.',
  timeout: 'NVD did not answer in time.',
  'bad-response': 'NVD answered with something this page could not read.',
  'not-found': 'NVD has no record with that identifier.',
};

// ------------------------------------------------------------------------------------------ parse (mirrors scripts/data/nvd.py)

interface RawMetric { source?: string; type?: string; baseSeverity?: string; cvssData?: { version?: string; baseScore?: number; baseSeverity?: string; vectorString?: string } }
interface RawCve {
  id: string; published?: string; lastModified?: string; vulnStatus?: string;
  descriptions?: { lang: string; value: string }[];
  metrics?: Record<string, RawMetric[]>;
  weaknesses?: { description?: { value?: string }[] }[];
  configurations?: { nodes?: { cpeMatch?: { vulnerable?: boolean; criteria?: string; versionStartIncluding?: string; versionStartExcluding?: string; versionEndIncluding?: string; versionEndExcluding?: string }[] }[] }[];
  references?: { url?: string; tags?: string[] }[];
  cisaExploitAdd?: string; cisaActionDue?: string; cisaRequiredAction?: string;
}

export function pickCvss(metrics: Record<string, RawMetric[]> | undefined): Cvss | null {
  const m = metrics ?? {};
  for (const [key, ver] of [['cvssMetricV40', '4.0'], ['cvssMetricV31', '3.1'], ['cvssMetricV30', '3.0'], ['cvssMetricV2', '2.0']] as const) {
    const arr = m[key];
    if (!arr?.length) continue;
    const sorted = [...arr].sort((a, b) => (a.type === 'Primary' ? 0 : 1) - (b.type === 'Primary' ? 0 : 1));
    const x = sorted[0];
    const d = x.cvssData ?? {};
    const sev = d.baseSeverity ?? x.baseSeverity;
    return { version: ver, score: d.baseScore ?? null, severity: sev ? sev.toUpperCase() : null, vector: d.vectorString ?? null, scoredBy: x.type === 'Primary' ? 'NVD' : x.source ?? 'vendor' };
  }
  return null;
}

const CPE_RE = /^cpe:2\.3:([aho]):([^:]*):([^:]*):([^:]*)/;
export function affectedOf(configs: RawCve['configurations'], cap = 8): Affected[] {
  const out = new Map<string, Affected>();
  for (const conf of configs ?? []) {
    for (const node of conf.nodes ?? []) {
      for (const m of node.cpeMatch ?? []) {
        if (!m.vulnerable) continue;
        const g = CPE_RE.exec(m.criteria ?? '');
        if (!g) continue;
        const [, part, vendor, product, ver] = g;
        const rng: string[] = [];
        if (m.versionStartIncluding) rng.push('≥ ' + m.versionStartIncluding);
        if (m.versionStartExcluding) rng.push('> ' + m.versionStartExcluding);
        if (m.versionEndIncluding) rng.push('≤ ' + m.versionEndIncluding);
        if (m.versionEndExcluding) rng.push('< ' + m.versionEndExcluding);
        if (!rng.length && !['*', '-', ''].includes(ver)) rng.push('= ' + ver);
        const key = `${vendor}\u0000${product}`;
        let e = out.get(key);
        if (!e) { e = { vendor: vendor.replace(/_/g, ' '), product: product.replace(/_/g, ' '), kind: part, versions: [] }; out.set(key, e); }
        const v = rng.length ? rng.join(' and ') : 'all versions listed by NVD';
        if (!e.versions.includes(v) && e.versions.length < 4) e.versions.push(v);
      }
    }
  }
  return [...out.values()].slice(0, cap);
}

export function pickRefs(refs: RawCve['references'], cap = 6): Ref[] {
  const rank = (r: { tags?: string[] }) => {
    const t = new Set(r.tags ?? []);
    return t.has('Vendor Advisory') ? 0 : t.has('Patch') ? 1 : t.has('Third Party Advisory') ? 2 : t.has('Mitigation') ? 3 : 4;
  };
  const out: Ref[] = [];
  const seen = new Set<string>();
  for (const r of [...(refs ?? [])].sort((a, b) => rank(a) - rank(b))) {
    if (!r.url || seen.has(r.url) || !/^https?:/.test(r.url)) continue;
    seen.add(r.url);
    out.push({ url: r.url, tags: (r.tags ?? []).slice(0, 3) });
    if (out.length >= cap) break;
  }
  return out;
}

export function clip(s: string, n: number): string {
  s = s.trim();
  if (s.length <= n) return s;
  return s.slice(0, n).replace(/\s+\S*$/, '').replace(/[ ,;:-]+$/, '') + '…';
}

export function parseCve(item: { cve: RawCve } | RawCve, retrieved: string): Cve {
  const c: RawCve = 'cve' in item ? item.cve : item;
  const en = (c.descriptions ?? []).find((d) => d.lang === 'en');
  const cwes: string[] = [];
  for (const w of c.weaknesses ?? []) for (const d of w.description ?? []) if (d.value?.startsWith('CWE-') && !cwes.includes(d.value)) cwes.push(d.value);
  const published = c.published ? c.published.slice(0, 10) : null;
  const rec: Cve = {
    id: c.id, published, modified: c.lastModified ? c.lastModified.slice(0, 10) : null, status: c.vulnStatus ?? null,
    description: clip((en?.value ?? '').replace(/\s+/g, ' '), 900), cvss: pickCvss(c.metrics), cwes,
    affected: affectedOf(c.configurations), references: pickRefs(c.references),
    source: 'NIST National Vulnerability Database', url: `https://nvd.nist.gov/vuln/detail/${c.id}`, retrieved,
    verification: 'OFFICIAL', confidence: 'HIGH', origin: 'live',
  };
  if (c.cisaExploitAdd) rec.kev = { added: c.cisaExploitAdd, due: c.cisaActionDue ?? null, action: c.cisaRequiredAction ?? null };
  return rec;
}

// ------------------------------------------------------------------------------------------ queue + cache

const sent: number[] = [];
let chain: Promise<unknown> = Promise.resolve();
export const rateState = { waitingMs: 0 };
type Listener = (ms: number) => void;
const listeners = new Set<Listener>();
export function onRateWait(l: Listener): () => void { listeners.add(l); return () => { listeners.delete(l); }; }

async function slot(): Promise<void> {
  for (;;) {
    const now = Date.now();
    while (sent.length && now - sent[0] > WINDOW_MS) sent.shift();
    if (sent.length < MAX_IN_WINDOW) { sent.push(now); rateState.waitingMs = 0; listeners.forEach((l) => l(0)); return; }
    const wait = WINDOW_MS - (now - sent[0]) + 50;
    rateState.waitingMs = wait;
    listeners.forEach((l) => l(wait));
    await new Promise((r) => setTimeout(r, Math.min(wait, 1000)));
  }
}

const mem = new Map<string, { t: number; v: unknown }>();
function cacheGet<T>(key: string): T | null {
  const m = mem.get(key);
  if (m && Date.now() - m.t < TTL_MS) return m.v as T;
  try {
    const s = sessionStorage.getItem('cw:' + key);
    if (s) { const o = JSON.parse(s) as { t: number; v: T }; if (Date.now() - o.t < TTL_MS) { mem.set(key, o); return o.v; } }
  } catch { /* storage can be unavailable; the memory cache still works */ }
  return null;
}
function cachePut(key: string, v: unknown) {
  const o = { t: Date.now(), v };
  mem.set(key, o);
  try { sessionStorage.setItem('cw:' + key, JSON.stringify(o)); } catch { /* quota or disabled */ }
}
export function clearNvdCache() {
  mem.clear();
  try { Object.keys(sessionStorage).filter((k) => k.startsWith('cw:')).forEach((k) => sessionStorage.removeItem(k)); } catch { /* ignore */ }
}

async function request(params: Record<string, string | number | boolean | undefined>): Promise<unknown> {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v === true) qs.set(k, ''); else if (v !== undefined && v !== false) qs.set(k, String(v)); });
  const url = `${NVD_API}?${qs.toString().replace(/=(&|$)/g, '$1')}`;
  const hit = cacheGet<unknown>(url);
  if (hit) return hit;
  const run = async () => {
    await slot();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
      if (r.status === 403 || r.status === 429) throw new NvdError('rate-limited', FAILURE_TEXT['rate-limited']);
      if (r.status === 404) throw new NvdError('not-found', FAILURE_TEXT['not-found']);
      if (!r.ok) throw new NvdError('unavailable', `${FAILURE_TEXT.unavailable} (HTTP ${r.status})`);
      let body: unknown;
      try { body = await r.json(); } catch { throw new NvdError('bad-response', FAILURE_TEXT['bad-response']); }
      cachePut(url, body);
      return body;
    } catch (e) {
      if (e instanceof NvdError) throw e;
      if ((e as Error).name === 'AbortError') throw new NvdError('timeout', FAILURE_TEXT.timeout);
      throw new NvdError('network', FAILURE_TEXT.network);
    } finally { clearTimeout(timer); }
  };
  const next = chain.then(run, run);
  chain = next.catch(() => undefined);
  return next;
}

// ------------------------------------------------------------------------------------------ public API

export interface LiveQuery {
  keyword?: string; severity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'; kevOnly?: boolean;
  pubStart?: string; pubEnd?: string; startIndex?: number; perPage?: number;
}
export interface LiveResult { total: number; startIndex: number; items: Cve[]; fetchedAt: string }

const nvdStamp = (d: string, end = false) => `${d}T${end ? '23:59:59.999' : '00:00:00.000'}`;

export async function searchLive(q: LiveQuery): Promise<LiveResult> {
  const params: Record<string, string | number | boolean | undefined> = {
    resultsPerPage: q.perPage ?? 100, startIndex: q.startIndex ?? 0,
    keywordSearch: q.keyword?.trim() || undefined, cvssV3Severity: q.severity, hasKev: q.kevOnly || undefined,
  };
  if (q.pubStart || q.pubEnd) {
    params.pubStartDate = nvdStamp(q.pubStart ?? '1999-01-01');
    params.pubEndDate = nvdStamp(q.pubEnd ?? new Date().toISOString().slice(0, 10), true);
  }
  const body = (await request(params)) as { totalResults?: number; startIndex?: number; vulnerabilities?: { cve: RawCve }[] };
  if (!body || typeof body.totalResults !== 'number' || !Array.isArray(body.vulnerabilities)) throw new NvdError('bad-response', FAILURE_TEXT['bad-response']);
  const now = new Date().toISOString().slice(0, 10);
  return { total: body.totalResults, startIndex: body.startIndex ?? 0, items: body.vulnerabilities.map((v) => parseCve(v, now)), fetchedAt: new Date().toISOString() };
}

export async function getCveLive(id: string): Promise<Cve | null> {
  const body = (await request({ cveId: id.toUpperCase() })) as { vulnerabilities?: { cve: RawCve }[] };
  const v = body?.vulnerabilities?.[0];
  if (!v) return null;
  return parseCve(v, new Date().toISOString().slice(0, 10));
}

export async function getEpssLive(ids: string[]): Promise<Record<string, { score: number; percentile: number; date?: string }>> {
  if (!ids.length) return {};
  const url = `https://api.first.org/data/v1/epss?cve=${encodeURIComponent(ids.slice(0, 80).join(','))}`;
  const hit = cacheGet<Record<string, { score: number; percentile: number }>>(url);
  if (hit) return hit;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15_000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) return {};
    const d = (await r.json()) as { data?: { cve: string; epss: string; percentile: string; date?: string }[] };
    const out: Record<string, { score: number; percentile: number; date?: string }> = {};
    for (const x of d.data ?? []) out[x.cve] = { score: Number(x.epss), percentile: Number(x.percentile), date: x.date };
    cachePut(url, out);
    return out;
  } catch { return {}; } finally { clearTimeout(timer); }
}
