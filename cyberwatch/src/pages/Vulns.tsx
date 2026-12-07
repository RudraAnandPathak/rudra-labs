import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useFiles } from '../lib/data';
import { FAILURE_TEXT, NvdError, clearNvdCache, getEpssLive, onRateWait, searchLive } from '../lib/nvdLive';
import { NO_FILTERS, SORTS, enrich, liveWindow, matches, paginate, snapshotAll, sortCves, type Filters, type SortKey } from '../lib/vulnData';
import type { Cve, KevItem } from '../lib/types';
import { todayIso, fmtInt, fmtDate, isCveId } from '../lib/format';
import { Empty, ErrorState, Loading, Notice, PageHeader, Pagination, Select, SourceNote, Toggle, Field } from '../components/ui';
import CveRow from '../components/CveRow';

const PAGE = 20;
const WINDOW = 200;
type Src = 'live' | 'snapshot';
const DAYS = [{ value: '30', label: 'Last 30 days' }, { value: '7', label: 'Last 7 days' }, { value: '90', label: 'Last 90 days' }, { value: '120', label: 'Last 120 days' }, { value: '0', label: 'Any time' }];

interface Live { items: Cve[]; total: number; nextEnd: number; fetchedAt: string }

export default function Vulns() {
  const { data, loading, error, reload } = useFiles('vulns', 'notable', 'kev', 'cwe');
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') ?? '';
  const sev = sp.get('sev') ?? '';
  const kevOnly = sp.get('kev') === '1';
  const ransom = sp.get('ransom') === '1';
  const days = sp.get('days') ?? '30';
  const cwe = sp.get('cwe') ?? '';
  const sort = (sp.get('sort') as SortKey) || 'published';
  const src: Src = sp.get('src') === 'snapshot' ? 'snapshot' : 'live';
  const [draft, setDraft] = useState(q);
  const [page, setPage] = useState(1);
  const [live, setLive] = useState<Live | null>(null);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<NvdError | null>(null);
  const [wait, setWait] = useState(0);
  const token = useRef(0);

  const set = useCallback((patch: Record<string, string | null>) => {
    const n = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === '' || (k === 'days' && v === '30') || (k === 'sort' && v === 'published') || (k === 'src' && v === 'live')) n.delete(k); else n.set(k, v); }
    setSp(n, { replace: true });
    setPage(1);
  }, [sp, setSp]);

  useEffect(() => onRateWait(setWait), []);
  useEffect(() => setDraft(q), [q]);

  const kevMap = useMemo(() => new Map<string, KevItem>((data?.kev.items ?? []).map((k) => [k.id, k])), [data]);

  // ------------------------------------------------------------- live
  const runLive = useCallback(async () => {
    if (!data) return;
    const my = ++token.current;
    setBusy(true); setFail(null);
    try {
      const base = {
        keyword: q || undefined, severity: (sev || undefined) as 'CRITICAL' | undefined, kevOnly,
        pubStart: days !== '0' ? new Date(Date.now() - Number(days) * 86400000).toISOString().slice(0, 10) : undefined,
        pubEnd: days !== '0' ? todayIso() : undefined,
      };
      // A cheap request first, to learn the size of the result set; the newest window is then read from its end.
      const probe = await searchLive({ ...base, perPage: 1 });
      const w = liveWindow(probe.total, WINDOW);
      const res = probe.total === 0 ? probe : await searchLive({ ...base, startIndex: w.start, perPage: w.count });
      const ep = await getEpssLive(res.items.map((c) => c.id)).catch(() => ({}));
      if (my !== token.current) return;
      setLive({ items: res.items.map((c) => enrich(c, kevMap, ep)), total: probe.total, nextEnd: w.start, fetchedAt: res.fetchedAt });
    } catch (e) {
      if (my !== token.current) return;
      setFail(e instanceof NvdError ? e : new NvdError('network', FAILURE_TEXT.network));
      setLive(null);
    } finally { if (my === token.current) setBusy(false); }
  }, [data, q, sev, kevOnly, days, kevMap]);

  const older = useCallback(async () => {
    if (!live || live.nextEnd <= 0) return;
    const my = ++token.current;
    setBusy(true); setFail(null);
    try {
      const w = liveWindow(live.total, WINDOW, live.nextEnd);
      const res = await searchLive({
        keyword: q || undefined, severity: (sev || undefined) as 'CRITICAL' | undefined, kevOnly,
        pubStart: days !== '0' ? new Date(Date.now() - Number(days) * 86400000).toISOString().slice(0, 10) : undefined,
        pubEnd: days !== '0' ? todayIso() : undefined, startIndex: w.start, perPage: w.count,
      });
      const ep = await getEpssLive(res.items.map((c) => c.id)).catch(() => ({}));
      if (my !== token.current) return;
      setLive({ ...live, items: [...live.items, ...res.items.map((c) => enrich(c, kevMap, ep))], nextEnd: w.start });
    } catch (e) {
      if (my !== token.current) return;
      setFail(e instanceof NvdError ? e : new NvdError('network', FAILURE_TEXT.network));
    } finally { if (my === token.current) setBusy(false); }
  }, [live, q, sev, kevOnly, days, kevMap]);

  useEffect(() => { if (src === 'live' && data) void runLive(); }, [src, data, runLive]);

  // ------------------------------------------------------------- what is shown
  const snapshot = useMemo(() => (data ? snapshotAll(data.vulns, data.notable, data.kev.items) : []), [data]);
  const usingSnapshot = src === 'snapshot' || (fail !== null && !live);
  const filters: Filters = { ...NO_FILTERS, q: usingSnapshot ? q : '', severity: usingSnapshot ? sev : '', kevOnly: usingSnapshot ? kevOnly : false, ransomwareOnly: ransom, days: usingSnapshot ? Number(days) : 0, cwe };
  const base = usingSnapshot ? snapshot : live?.items ?? [];
  const shown = useMemo(() => sortCves(base.filter((c) => matches(c, filters, todayIso())), sort), [base, q, sev, kevOnly, ransom, days, cwe, sort, usingSnapshot]); // eslint-disable-line react-hooks/exhaustive-deps
  const pg = paginate(shown, page, PAGE);

  if (loading) return <Loading label="Loading the snapshot" />;
  if (error || !data) return <ErrorState message={error ?? 'No data'} onRetry={reload} />;

  const onSubmit = (e: FormEvent) => { e.preventDefault(); const v = draft.trim(); if (isCveId(v)) { window.location.hash = `#/vulns/${v.toUpperCase()}`; return; } set({ q: v }); };
  const cweOptions = data.cwe.items.map((c) => ({ value: c.id, label: `${c.id}: ${c.name}` }));
  const snapAge = data.vulns.fetched;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Module 02" title="Vulnerability explorer">
        Search the National Vulnerability Database live. Each result shows its CVSS score, affected software, whether CISA lists it as exploited, and links to the official records.
      </PageHeader>

      <form onSubmit={onSubmit} role="search" className="panel panel-pad space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="Search by CVE ID, product, vendor or keyword">
              {(id) => <input id={id} className="input w-full" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. CVE-2021-44228, openssl, fortinet, path traversal" autoComplete="off" />}
            </Field>
          </div>
          <button className="btn btn-primary sm:w-36" type="submit" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select label="CVSS v3 severity" value={sev} onChange={(v) => set({ sev: v })} options={[{ value: '', label: 'Any severity' }, { value: 'CRITICAL', label: 'Critical (9.0–10)' }, { value: 'HIGH', label: 'High (7.0–8.9)' }, { value: 'MEDIUM', label: 'Medium (4.0–6.9)' }, { value: 'LOW', label: 'Low (0.1–3.9)' }]} />
          <Select label="Published" value={days} onChange={(v) => set({ days: v })} options={DAYS} />
          <Select label="Sort by" value={sort} onChange={(v) => set({ sort: v })} options={SORTS.map((s) => ({ value: s.key, label: s.label }))} />
          <Select label="Weakness type (CWE)" value={cwe} onChange={(v) => set({ cwe: v })} options={[{ value: '', label: 'Any weakness' }, ...cweOptions.filter((o) => data.kev.items.some((k) => k.cwes.includes(o.value))).slice(0, 80)]} />
          <Select label="Data source" value={src} onChange={(v) => set({ src: v })} options={[{ value: 'live', label: 'NVD, live' }, { value: 'snapshot', label: 'Offline snapshot' }]} />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Toggle label="Exploited in the wild (CISA KEV)" checked={kevOnly} onChange={(v) => set({ kev: v ? '1' : null, ransom: v ? (ransom ? '1' : null) : null })} />
          <Toggle label="Used by ransomware" checked={ransom} onChange={(v) => set({ ransom: v ? '1' : null, kev: v ? '1' : (kevOnly ? '1' : null) })} hint="Flag from CISA's catalogue." />
          <button type="button" className="link text-sm" onClick={() => { setSp({}, { replace: true }); setDraft(''); setPage(1); }}>Reset all</button>
        </div>
      </form>

      {src === 'live' && busy && (
        <Notice tone="info" title="Querying NVD">
          {wait > 0 ? `NVD allows five requests per 30 seconds without a key. Waiting about ${Math.ceil(wait / 1000)} s for the next slot.` : 'Contacting services.nvd.nist.gov.'}
        </Notice>
      )}
      {src === 'live' && fail && (
        <Notice tone="warn" title={`Live NVD data is unavailable: ${FAILURE_TEXT[fail.kind]}`}>
          Showing the offline snapshot from {fmtDate(snapAge)} instead, filtered the same way. Results may be out of date.{' '}
          <button className="link" onClick={() => { clearNvdCache(); void runLive(); }}>Try NVD again</button>
        </Notice>
      )}
      {src === 'snapshot' && (
        <Notice tone="info" title="Offline snapshot">
          This list holds NVD records published in the 30 days before {fmtDate(snapAge)} (CRITICAL and HIGH only), the nineteen notable CVEs, and every entry in the CISA KEV catalogue. For anything else, switch the data source to live.
        </Notice>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2" aria-live="polite">
        <p className="text-sm text-soft">
          {busy && !live ? 'Searching…' : (
            <>
              <b className="text-white">{fmtInt(shown.length)}</b> {shown.length === 1 ? 'result' : 'results'}
              {src === 'live' && live && !usingSnapshot && <> shown from <b className="text-white">{fmtInt(live.items.length)}</b> loaded of <b className="text-white">{fmtInt(live.total)}</b> matching in NVD</>}
              {usingSnapshot && <> from the snapshot</>}
            </>
          )}
        </p>
        {live && !usingSnapshot && <p className="font-mono text-xs text-ink-mute">Queried {new Date(live.fetchedAt).toLocaleTimeString()}</p>}
      </div>

      {busy && !live && !usingSnapshot ? <Loading label="Waiting for NVD" /> : pg.rows.length === 0 ? (
        <Empty>No vulnerabilities match. Try fewer filters{src === 'live' ? ' or widen the published range' : ''}.</Empty>
      ) : (
        <ul className="space-y-2.5">{pg.rows.map((c) => <CveRow key={c.id} c={c} />)}</ul>
      )}
      <Pagination page={pg.page} pages={pg.pages} onPage={setPage} total={shown.length} size={PAGE} />

      {src === 'live' && live && !usingSnapshot && live.nextEnd > 0 && (
        <div className="panel panel-pad flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-soft">NVD returns results oldest first, so the newest {fmtInt(live.items.length)} of {fmtInt(live.total)} are loaded. Sorting applies to what is loaded.</p>
          <button className="btn" disabled={busy} onClick={() => void older()}>{busy ? 'Loading…' : `Load ${Math.min(WINDOW, live.nextEnd)} older`}</button>
        </div>
      )}
      <SourceNote source="NIST National Vulnerability Database API 2.0, CISA KEV, FIRST EPSS" url="https://nvd.nist.gov/developers/vulnerabilities" note="A CVSS score is a severity rating, not a risk rating. The exploited and EPSS markers help judge how urgent a fix is." />
    </div>
  );
}
