import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useFiles } from '../lib/data';
import { FAILURE_TEXT, NvdError, getCveLive, getEpssLive } from '../lib/nvdLive';
import { enrich, fromKev, severityOf, snapshotMap } from '../lib/vulnData';
import { BAND_TEXT, bandOf, parseVector, plainSummary, type Band } from '../lib/cvss';
import { fmtDate, hostOf, isCveId } from '../lib/format';
import type { Cve, KevItem } from '../lib/types';
import { Disclosure, Empty, ErrorState, ExtLink, Loading, Notice, Panel, Provenance } from '../components/ui';
import { KevBadge, SeverityBadge } from '../components/Badges';

const OFFICIAL_TAGS = ['Vendor Advisory', 'Patch', 'Mitigation', 'US Government Resource', 'Third Party Advisory'];

export default function VulnDetail() {
  const params = useParams();
  const id = (params.id ?? '').toUpperCase();
  const { data, loading, error, reload } = useFiles('vulns', 'notable', 'kev', 'cwe');
  const [live, setLive] = useState<{ cve: Cve | null; err: NvdError | null; done: boolean }>({ cve: null, err: null, done: false });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!isCveId(id)) return;
    let alive = true;
    setLive({ cve: null, err: null, done: false });
    getCveLive(id).then(async (c) => {
      if (!alive) return;
      if (c) { const ep: Awaited<ReturnType<typeof getEpssLive>> = await getEpssLive([id]).catch(() => ({})); if (!alive) return; setLive({ cve: { ...c, epss: ep[id] ?? null, origin: 'live' }, err: null, done: true }); }
      else setLive({ cve: null, err: new NvdError('not-found', FAILURE_TEXT['not-found']), done: true });
    }).catch((e) => alive && setLive({ cve: null, err: e instanceof NvdError ? e : new NvdError('network', FAILURE_TEXT.network), done: true }));
    return () => { alive = false; };
  }, [id, tick]);

  const kevMap = useMemo(() => new Map<string, KevItem>((data?.kev.items ?? []).map((k) => [k.id, k])), [data]);
  const snap = useMemo(() => (data ? snapshotMap(data.vulns, data.notable).get(id) ?? (kevMap.get(id) ? fromKev(kevMap.get(id)!) : undefined) : undefined), [data, id, kevMap]);

  if (!isCveId(id)) return <Empty>“{params.id}” is not a CVE identifier. A CVE ID looks like CVE-2021-44228. <Link to="/vulns" className="link">Back to search</Link></Empty>;
  if (loading) return <Loading label="Loading" />;
  if (error || !data) return <ErrorState message={error ?? 'No data'} onRetry={reload} />;

  const base = live.cve ?? snap;
  if (!base) {
    if (!live.done) return <Loading label="Asking NVD" />;
    return (
      <div className="space-y-4">
        <Link to="/vulns" className="link text-sm">← Vulnerability explorer</Link>
        <Notice tone={live.err?.kind === 'not-found' ? 'info' : 'warn'} title={live.err?.kind === 'not-found' ? `${id} was not found in NVD` : 'Could not retrieve this CVE'}>
          {live.err ? FAILURE_TEXT[live.err.kind] : ''} {live.err?.kind === 'not-found' ? 'Check the number. The ID may be reserved but not yet published, or mistyped.' : <button className="link" onClick={() => setTick((n) => n + 1)}>Try again</button>}
        </Notice>
      </div>
    );
  }
  const c = enrich(base, kevMap, base.epss ? { [id]: { score: base.epss.score, percentile: base.epss.percentile, date: base.epss.date ?? undefined } } : {});
  const sev = severityOf(c);
  const vec = parseVector(c.cvss?.vector);
  const k = kevMap.get(id);
  const cweNames = c.cwes.map((w) => ({ id: w, name: data.cwe.items.find((x) => x.id === w) }));
  const official = c.references.filter((r) => r.tags.some((t) => OFFICIAL_TAGS.includes(t)));
  const otherRefs = c.references.filter((r) => !official.includes(r));
  const snapshotOnly = !live.cve;

  return (
    <article className="space-y-6">
      <Link to="/vulns" className="link text-sm">← Vulnerability explorer</Link>
      <header className="panel panel-pad">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-mono text-2xl font-semibold text-white sm:text-3xl">{c.id}</h1>
          {c.cvss ? <SeverityBadge severity={sev} score={c.cvss.score} /> : <SeverityBadge severity="NONE" />}
          {c.kev && <KevBadge ransomware={c.kev.ransomware} />}
        </div>
        {c.nickname && <p className="mt-2 text-lg font-medium text-cy-soft">{c.nickname}</p>}
        <p className="mt-3 max-w-3xl text-[15px] leading-7 text-soft">{c.description}</p>
        <dl className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
          <div><dt className="label">Published</dt><dd className="text-white">{c.published ? fmtDate(c.published) : 'not in snapshot'}</dd></div>
          <div><dt className="label">Last modified</dt><dd className="text-white">{c.modified ? fmtDate(c.modified) : 'not in snapshot'}</dd></div>
          <div><dt className="label">NVD status</dt><dd className="text-white">{c.status ?? 'unknown'}</dd></div>
        </dl>
      </header>

      {live.err && live.err.kind !== 'not-found' && (
        <Notice tone="warn" title="Showing saved data">{FAILURE_TEXT[live.err.kind]} The record below comes from the offline snapshot and may be out of date. <button className="link" onClick={() => setTick((n) => n + 1)}>Refresh from NVD</button></Notice>
      )}
      {!live.done && snapshotOnly && <Notice tone="info" title="Refreshing from NVD">Showing the snapshot while the live record loads.</Notice>}
      {snapshotOnly && c.cvss === null && (
        <Notice tone="info" title="No NVD score in the snapshot">This entry comes from the CISA KEV catalogue. NVD data for it is not held offline, so no CVSS score is shown rather than guessing one.</Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="What this means in plain language">
            {c.cvss ? (
              <div className="space-y-3 text-sm leading-6 text-soft">
                <p><b className="text-white">{c.cvss.score?.toFixed(1)} ({sev.toLowerCase()}).</b> {BAND_TEXT[(sev as Band) in BAND_TEXT ? (sev as Band) : bandOf(c.cvss.score)]}</p>
                {plainSummary(c.cvss.vector) && <p>{plainSummary(c.cvss.vector)}</p>}
                <p className="text-ink-mute">CVSS describes how serious a flaw is in the abstract. It does not say whether anyone is using it. For that, check the exploited-in-the-wild status and the EPSS estimate on this page.</p>
              </div>
            ) : <p className="text-sm text-ink-mute">NVD has not published a CVSS score for this record yet. New CVEs often wait days or weeks for analysis.</p>}
            {vec && (
              <Disclosure summary={`Score breakdown (CVSS ${vec.version})`}>
                <dl className="mt-1 grid gap-2 sm:grid-cols-2">
                  {vec.metrics.map((m) => (
                    <div key={m.key} className="rounded-lg border border-ink-line bg-ink-900/60 p-2.5">
                      <dt className="label">{m.name}</dt>
                      <dd className="text-sm text-white">{m.value}</dd>
                      <dd className="mt-0.5 text-xs leading-5 text-ink-mute">{m.plain}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-2 break-all font-mono text-[11px] text-ink-mute">{c.cvss?.vector}</p>
                <p className="mt-1 text-xs text-ink-mute">Scored by {c.cvss?.scoredBy}.</p>
              </Disclosure>
            )}
          </Panel>

          <Panel title="Affected software">
            {c.affected.length === 0 ? <p className="text-sm text-ink-mute">NVD lists no product configuration for this record yet.</p> : (
              <ul className="divide-y divide-ink-line text-sm">
                {c.affected.map((a, i) => (
                  <li key={i} className="py-2 first:pt-0 last:pb-0">
                    <span className="font-medium capitalize text-white">{a.vendor} {a.product}</span>
                    <span className="ml-2 chip border-ink-line text-ink-mute">{a.kind === 'o' ? 'operating system' : a.kind === 'h' ? 'hardware' : 'application'}</span>
                    {a.versions.length > 0 && <p className="mt-0.5 font-mono text-xs text-ink-mute">{a.versions.join(' · ')}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Official advisories and patches" sub="References that NVD tags as a vendor advisory, patch, mitigation or government resource.">
            {official.length === 0 ? <p className="text-sm text-ink-mute">No tagged advisory is listed. Check the vendor's own security page.</p> : (
              <ul className="space-y-2">{official.map((r) => (
                <li key={r.url} className="text-sm"><ExtLink href={r.url}>{hostOf(r.url)}</ExtLink><span className="ml-2 font-mono text-[11px] text-ink-mute">{r.tags.join(', ')}</span><p className="break-all text-xs text-ink-mute">{r.url}</p></li>
              ))}</ul>
            )}
            {otherRefs.length > 0 && (
              <Disclosure summary={`Other references (${otherRefs.length})`}>
                <ul className="space-y-1.5 text-sm">{otherRefs.map((r) => <li key={r.url}><ExtLink href={r.url}>{hostOf(r.url)}</ExtLink> <span className="font-mono text-[11px] text-ink-mute">{r.tags.join(', ')}</span></li>)}</ul>
              </Disclosure>
            )}
            <p className="mt-3 text-xs text-ink-mute">Primary record: <ExtLink href={`https://nvd.nist.gov/vuln/detail/${c.id}`}>nvd.nist.gov/vuln/detail/{c.id}</ExtLink> · <ExtLink href={`https://www.cve.org/CVERecord?id=${c.id}`}>cve.org</ExtLink></p>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Exploited in the wild?">
            {k ? (
              <div className="space-y-2 text-sm leading-6 text-soft">
                <p><b className="text-rd">Yes.</b> CISA lists this vulnerability as exploited, added {fmtDate(k.added)}.</p>
                <p>Federal agencies were told to fix it by {fmtDate(k.due)}.</p>
                <p>Ransomware use: <b className="text-white">{k.ransomware ? 'known' : 'not reported'}</b>.</p>
                <p className="rounded-lg border border-ink-line bg-ink-900/60 p-2.5 text-xs leading-5">{k.action}</p>
                <ExtLink href={k.url}>CISA catalogue entry</ExtLink>
              </div>
            ) : <p className="text-sm leading-6 text-soft">Not in the CISA catalogue as of {fmtDate(data.kev.dateReleased)}. That does not prove it is safe; the catalogue lists only what CISA has confirmed.</p>}
          </Panel>
          <Panel title="Exploit prediction (EPSS)">
            {c.epss ? (
              <div className="text-sm leading-6 text-soft">
                <p className="text-3xl font-semibold text-white">{(c.epss.score * 100).toFixed(c.epss.score < 0.01 ? 2 : 1)}%</p>
                <p>Modelled chance of exploitation activity in the next 30 days. Higher than {(c.epss.percentile * 100).toFixed(0)}% of all scored CVEs.{c.epss.date ? ` Scored ${fmtDate(c.epss.date)}.` : ''}</p>
                <p className="mt-2 text-xs text-ink-mute">A prediction by FIRST, not a measurement.</p>
              </div>
            ) : <p className="text-sm text-ink-mute">No EPSS score is available.</p>}
          </Panel>
          <Panel title="Weakness type">
            {cweNames.length === 0 ? <p className="text-sm text-ink-mute">No weakness class assigned.</p> : (
              <ul className="space-y-2 text-sm">
                {cweNames.map((w) => (
                  <li key={w.id}><ExtLink href={`https://cwe.mitre.org/data/definitions/${w.id.replace('CWE-', '')}.html`}>{w.id}</ExtLink> <span className="text-white">{w.name?.name ?? ''}</span>
                    {w.name?.summary && <p className="mt-0.5 text-xs leading-5 text-ink-mute">{w.name.summary}</p>}</li>
                ))}
              </ul>
            )}
          </Panel>
          {c.why && <Panel title="Why it is widely discussed"><p className="text-sm leading-6 text-soft">{c.why}</p><p className="mt-2 text-xs text-ink-mute">Editorial note. Facts above come from NVD.</p></Panel>}
          <Panel title="Ask the analyst"><p className="text-sm text-soft">Get a plain explanation and defensive steps with sources.</p><Link className="btn mt-3" to={`/analyst?q=${encodeURIComponent(`Explain ${c.id}`)}`}>Explain {c.id}</Link></Panel>
        </div>
      </div>
      <Panel title="Where this record came from"><Provenance rec={c} extra={[{ label: 'Loaded', value: c.origin === 'live' ? 'live from NVD in this session' : 'from the offline snapshot' }]} /></Panel>
    </article>
  );
}
