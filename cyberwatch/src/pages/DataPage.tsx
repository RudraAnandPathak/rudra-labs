import { useMemo, useState } from 'react';
import { useFiles } from '../lib/data';
import type { Prov } from '../lib/types';
import { ageDays, fmtDate, fmtInt } from '../lib/format';
import { Disclosure, Empty, ErrorState, ExtLink, Loading, PageHeader, Pagination, Panel, SearchInput, Select, SourceNote } from '../components/ui';
import { ConfidenceBadge, VerificationBadge } from '../components/Badges';
import { Columns, COLORS } from '../components/Charts';
import { paginate } from '../lib/vulnData';

interface Row { id: string; label: string; rec: Prov }

export default function DataPage() {
  const { data, loading, error, reload } = useFiles('manifest', 'kev', 'vulns', 'notable', 'advisories', 'news', 'incidents', 'timeline', 'history');
  const [ds, setDs] = useState('kev');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const rows: Row[] = useMemo(() => {
    if (!data) return [];
    switch (ds) {
      case 'kev': return data.kev.items.map((k) => ({ id: k.id, label: `${k.id} ${k.name}`, rec: k }));
      case 'vulns': return [...data.vulns.items, ...data.notable.items].map((c) => ({ id: c.id, label: `${c.id} ${c.nickname ?? ''}`.trim(), rec: c }));
      case 'advisories': return data.advisories.items.map((a) => ({ id: a.id, label: `${a.id} ${a.title}`, rec: a }));
      case 'news': return data.news.items.map((n) => ({ id: n.id, label: n.title, rec: n }));
      case 'hibp': return data.incidents.hibp.items.map((b) => ({ id: b.id, label: b.name, rec: b }));
      case 'events': return data.incidents.events.items.map((e) => ({ id: e.id, label: e.name, rec: e }));
      default: return data.timeline.items.map((t) => ({ id: t.id, label: t.title, rec: t }));
    }
  }, [data, ds]);
  const shown = useMemo(() => { const n = q.trim().toLowerCase(); return n ? rows.filter((r) => r.label.toLowerCase().includes(n) || r.id.toLowerCase().includes(n)) : rows; }, [rows, q]);

  if (loading) return <Loading label="Loading the data catalogue" />;
  if (error || !data) return <ErrorState message={error ?? 'No data'} onRetry={reload} />;
  const m = data.manifest;
  const pg = paginate(shown, page, 8);
  const runs = [...data.history.runs].slice(-12);

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Module 10" title="Data and transparency">
        Where every record comes from, when it was collected, how it was verified and how far to trust it. Nothing on this site is invented: a record that cannot cite a source is not shown.
      </PageHeader>

      <Panel title="Datasets" sub={`Generated ${fmtDate(m.generatedAt.slice(0, 10))}. Counts are records in each file served by this site.`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead><tr><th className="th">Dataset</th><th className="th">Source</th><th className="th text-right">Records</th><th className="th">Verification</th><th className="th">Confidence</th><th className="th">Retrieved</th></tr></thead>
            <tbody>
              {m.datasets.map((d) => {
                const age = ageDays(d.retrieved);
                return (
                  <tr key={d.id}>
                    <td className="td align-top"><b className="text-white">{d.label}</b><p className="mt-0.5 max-w-xs text-xs leading-5 text-ink-mute">{d.note}</p></td>
                    <td className="td align-top">{d.url ? <ExtLink href={d.url}>{d.source}</ExtLink> : d.source}</td>
                    <td className="td text-right align-top font-mono">{fmtInt(d.records)}</td>
                    <td className="td align-top"><VerificationBadge v={d.verification} /></td>
                    <td className="td align-top"><ConfidenceBadge c={d.confidence} /></td>
                    <td className="td align-top font-mono text-xs">{fmtDate(d.retrieved)}<br /><span className={age > 7 ? 'text-amber' : 'text-ink-mute'}>{age <= 0 ? 'today' : `${age} d ago`}{age > 7 ? ', stale' : ''}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-5 text-ink-mute">The live NVD explorer, CVE detail pages and EPSS scores are fetched from their providers when you use them. Everything else is a dated snapshot refreshed by the update script.</p>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Verification status" sub="Who stands behind a record.">
          <dl className="space-y-3 text-sm leading-6">
            {Object.entries(m.verification).map(([k, v]) => (<div key={k}><dt><VerificationBadge v={k as never} /></dt><dd className="mt-1 text-soft">{v}</dd></div>))}
          </dl>
        </Panel>
        <Panel title="Confidence" sub="How much weight a single record can carry. It is about the sourcing, not the severity of the event.">
          <dl className="space-y-3 text-sm leading-6">
            {Object.entries(m.confidence).map(([k, v]) => (<div key={k}><dt><ConfidenceBadge c={k as never} /></dt><dd className="mt-1 text-soft">{v}</dd></div>))}
          </dl>
        </Panel>
      </div>

      <section aria-labelledby="prov">
        <h2 id="prov" className="mb-1 text-xl font-semibold">Record provenance explorer</h2>
        <p className="mb-3 text-sm text-ink-mute">Every record carries six fields: original source, source URL, publication date, retrieval date, verification status and confidence. Look up any record.</p>
        <div className="panel panel-pad mb-3 grid gap-3 sm:grid-cols-2">
          <Select label="Dataset" value={ds} onChange={(v) => { setDs(v); setPage(1); }} options={[{ value: 'kev', label: 'CISA KEV' }, { value: 'vulns', label: 'NVD snapshot and notable CVEs' }, { value: 'advisories', label: 'CERT-In advisories' }, { value: 'news', label: 'News stories' }, { value: 'hibp', label: 'Data breaches (HIBP)' }, { value: 'events', label: 'Notable incidents (Wikidata)' }, { value: 'timeline', label: 'Timeline entries' }]} />
          <SearchInput label="Find a record" value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Name or ID" />
        </div>
        {pg.rows.length === 0 ? <Empty>No record matches.</Empty> : (
          <ul className="space-y-2.5">
            {pg.rows.map((r) => (
              <li key={r.id} className="rounded-lg border border-ink-line bg-ink-900/60 p-4">
                <p className="text-sm font-medium text-white">{r.label}</p>
                <dl className="mt-2 grid gap-x-6 gap-y-1 font-mono text-[11.5px] sm:grid-cols-[auto,1fr]">
                  <dt className="text-ink-mute">Original source</dt><dd className="text-soft">{r.rec.source}</dd>
                  <dt className="text-ink-mute">Source URL</dt><dd className="break-all"><a className="link" href={r.rec.url} target="_blank" rel="noreferrer noopener">{r.rec.url}</a></dd>
                  <dt className="text-ink-mute">Publication date</dt><dd className="text-soft">{r.rec.published ?? 'not stated by the source'}</dd>
                  <dt className="text-ink-mute">Retrieval date</dt><dd className="text-soft">{r.rec.retrieved}</dd>
                  <dt className="text-ink-mute">Verification</dt><dd className="text-soft">{r.rec.verification}</dd>
                  <dt className="text-ink-mute">Confidence</dt><dd className="text-soft">{r.rec.confidence}</dd>
                </dl>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={pg.page} pages={pg.pages} onPage={setPage} total={shown.length} size={8} />
      </section>

      <Panel title="Update history" sub="Record counts at each data refresh, so changes can be seen over time.">
        {runs.length < 2 ? <p className="text-sm text-ink-mute">Only one refresh has been recorded so far. A chart appears once there are two or more.</p> : (
          <Columns data={runs.map((r) => ({ date: r.date.slice(5), kev: r.kevCount }))} x="date" series={[{ key: 'kev', name: 'KEV entries', color: COLORS.rd }]} height={200} />
        )}
        <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead><tr><th className="th">Date</th><th className="th text-right">KEV</th><th className="th text-right">NVD snapshot</th><th className="th text-right">Advisories</th><th className="th text-right">News</th><th className="th text-right">Breaches</th></tr></thead>
          <tbody>{[...runs].reverse().map((r) => (<tr key={r.date}><td className="td font-mono">{r.date}</td><td className="td text-right font-mono">{fmtInt(r.kevCount)}</td><td className="td text-right font-mono">{fmtInt(r.vulnSnapshot)}</td><td className="td text-right font-mono">{fmtInt(r.advisories)}</td><td className="td text-right font-mono">{fmtInt(r.newsStories)}</td><td className="td text-right font-mono">{fmtInt(r.breaches)}</td></tr>))}</tbody></table></div>
      </Panel>

      <Panel title="Known limits of this data">
        <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-soft">
          <li><b className="text-white">Public records are not a census.</b> Incident data over-represents large, English-language and consumer breaches.</li>
          <li><b className="text-white">Geography is thin.</b> Only some incidents carry a country. Breach country is estimated from the domain extension and omitted for generic ones.</li>
          <li><b className="text-white">Wikidata is community edited</b> and can be incomplete or wrong. Its records are rated lower confidence.</li>
          <li><b className="text-white">CERT-In has no data feed.</b> Advisories are read from its public web pages with polite fetching; the original page is the authority.</li>
          <li><b className="text-white">News is reporting.</b> It is never upgraded to confirmed. Duplicate detection errs on the side of showing more.</li>
          <li><b className="text-white">NVD scores lag.</b> New CVEs can wait weeks for a CVSS score. Monthly CVSS counts cover only CVEs that have a v3.x score.</li>
          <li><b className="text-white">The analyst is retrieval only.</b> It can quote and combine records but does not reason beyond them.</li>
          <li><b className="text-white">Snapshots age.</b> Anything marked stale above should be refreshed with the update script before relying on it.</li>
        </ul>
      </Panel>

      <Panel title="Licences and attribution">
        <ul className="space-y-1.5 text-sm text-soft">
          <li>NIST NVD and CISA KEV: US government works, public domain.</li>
          <li>EPSS: FIRST, free to use with attribution.</li>
          <li>MITRE CWE: © The MITRE Corporation, free to use under its terms.</li>
          <li>Have I Been Pwned breach data: <ExtLink href={data.incidents.hibp.licenseUrl}>{data.incidents.hibp.license}</ExtLink>, attribution to haveibeenpwned.com.</li>
          <li>Wikidata: <ExtLink href={data.incidents.events.licenseUrl}>{data.incidents.events.license}</ExtLink>.</li>
          <li>News headlines and short excerpts belong to their publishers and link back to the original article.</li>
          <li>CERT-In advisories: titles, dates and short excerpts, with links to the original publication.</li>
        </ul>
      </Panel>
      <Disclosure summary="How to verify a record yourself"><p className="text-sm leading-6 text-soft">Open the source URL in any record. For a CVE, compare with nvd.nist.gov. For a KEV entry, compare with the CISA catalogue. For a CERT-In advisory, open it on cert-in.org.in. If a record here differs from its source, the source is right: please treat it as a bug.</p></Disclosure>
      <SourceNote source="CYBERWATCH data manifest" note="Datasets are described in manifest.json, served alongside the site." />
    </div>
  );
}
