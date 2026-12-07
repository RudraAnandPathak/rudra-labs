import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFiles } from '../lib/data';
import { fmtCompact, fmtDate, fmtInt } from '../lib/format';
import { Disclosure, Empty, ErrorState, ExtLink, Loading, Notice, PageHeader, Pagination, Panel, SearchInput, Select, SourceNote, Stat } from '../components/ui';
import { Columns, COLORS, HBars } from '../components/Charts';
import { CveChip, SeverityBadge, VerificationBadge, ConfidenceBadge } from '../components/Badges';
import { paginate } from '../lib/vulnData';
import { clipText } from '../lib/text';

const INDIA = /\b(india|indian|cert-in|aadhaar|upi|rbi|sebi|npci|bharat)\b/i;

export default function India() {
  const { data, loading, error, reload } = useFiles('advisories', 'news', 'incidents');
  const [q, setQ] = useState('');
  const [year, setYear] = useState('');
  const [sev, setSev] = useState('');
  const [cat, setCat] = useState('');
  const [page, setPage] = useState(1);

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.advisories.items.filter((a) => {
      if (year && !a.issued.startsWith(year)) return false;
      if (sev && (a.severity ?? 'Unrated') !== sev) return false;
      if (cat && !a.categories.includes(cat)) return false;
      if (needle && !`${a.id} ${a.title} ${a.summary} ${a.cves.join(' ')}`.toLowerCase().includes(needle)) return false;
      return true;
    }).sort((a, b) => b.issued.localeCompare(a.issued) || b.id.localeCompare(a.id));
  }, [data, q, year, sev, cat]);

  if (loading) return <Loading label="Loading CERT-In advisories" />;
  if (error || !data) return <ErrorState message={error ?? 'No data'} onRetry={reload} />;
  const { advisories, news, incidents } = data;
  const pg = paginate(rows, page, 12);
  const reset = () => setPage(1);
  const byMonth = Object.entries(advisories.items.reduce<Record<string, number>>((m, a) => { const k = a.issued.slice(0, 7); m[k] = (m[k] ?? 0) + 1; return m; }, {})).sort(([a], [b]) => a.localeCompare(b)).map(([month, n]) => ({ month, advisories: n }));
  const cats = Object.entries(advisories.byCategory).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
  const indiaNews = news.items.filter((n) => INDIA.test(`${n.title} ${n.excerpt}`)).slice(0, 8);
  const indiaBreaches = incidents.hibp.items.filter((b) => b.country?.iso === 356).sort((a, b) => b.accounts - a.accounts);
  const years = Object.keys(advisories.byYear).sort().reverse();
  const withCves = advisories.items.filter((a) => a.cves.length).length;

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Module 03" title="Indian cybersecurity centre">
        Advisories from CERT-In, India's national computer emergency response team, sorted and linked back to the official publications.
      </PageHeader>
      <Notice tone="info" title="Official source, indexed here for convenience">
        CERT-In publishes advisories as web pages with no data feed. Each entry here holds the identifier, title, date, severity, a short excerpt and the CVEs it names. The full text is on cert-in.org.in and is the version to rely on. Categories are assigned by CYBERWATCH from the title and text using fixed keyword rules, so treat them as a convenience.
      </Notice>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Key figures">
        <Stat label="Advisories indexed" value={fmtInt(advisories.count)} tone="cy" sub={Object.entries(advisories.byYear).sort().map(([y, n]) => `${y}: ${n}`).join(' · ')} />
        <Stat label="Critical severity" value={fmtInt(advisories.bySeverity.Critical ?? 0)} tone="rd" />
        <Stat label="High severity" value={fmtInt(advisories.bySeverity.High ?? 0)} tone="amber" />
        <Stat label="Name at least one CVE" value={fmtInt(withCves)} tone="bl" sub="others describe campaigns, not single flaws" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Advisories per month"><Columns data={byMonth} x="month" series={[{ key: 'advisories', name: 'Advisories', color: COLORS.cy }]} height={230} /></Panel>
        <Panel title="By category" sub="An advisory can sit in more than one category."><HBars data={cats} color={COLORS.bl} height={250} onPick={(n) => { setCat(n); reset(); }} /><p className="mt-2 text-xs text-ink-mute">Select a bar to filter the list.</p></Panel>
      </div>

      <section aria-labelledby="adv">
        <h2 id="adv" className="mb-3 text-xl font-semibold">Advisories</h2>
        <div className="panel panel-pad mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SearchInput label="Search" value={q} onChange={(v) => { setQ(v); reset(); }} placeholder="Title, product or CVE" />
          <Select label="Year" value={year} onChange={(v) => { setYear(v); reset(); }} options={[{ value: '', label: 'Any year' }, ...years.map((y) => ({ value: y, label: y }))]} />
          <Select label="Severity" value={sev} onChange={(v) => { setSev(v); reset(); }} options={[{ value: '', label: 'Any' }, { value: 'Critical', label: 'Critical' }, { value: 'High', label: 'High' }, { value: 'Medium', label: 'Medium' }, { value: 'Unrated', label: 'Unrated' }]} />
          <Select label="Category" value={cat} onChange={(v) => { setCat(v); reset(); }} options={[{ value: '', label: 'Any category' }, ...cats.map((c) => ({ value: c.name, label: c.name }))]} />
        </div>
        <p className="mb-2 text-sm text-soft" aria-live="polite"><b className="text-white">{rows.length}</b> of {advisories.count} advisories</p>
        {pg.rows.length === 0 ? <Empty>No advisories match.</Empty> : (
          <ul className="space-y-2.5">
            {pg.rows.map((a) => (
              <li key={a.id} className="rounded-lg border border-ink-line bg-ink-900/60 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <ExtLink href={a.url}>{a.id}</ExtLink>
                  <SeverityBadge severity={a.severity ? a.severity.toUpperCase() : 'NONE'} />
                  <span className="font-mono text-[11.5px] text-ink-mute">Issued {fmtDate(a.issued)}</span>
                </div>
                <h3 className="mt-2 text-[15px] font-medium leading-6 text-white">{a.title}</h3>
                {a.summary && <p className="mt-1.5 text-sm leading-6 text-soft">{clipText(a.summary, 340)}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {a.categories.map((c) => <span key={c} className="chip border-ink-line text-soft">{c}</span>)}
                  {a.cves.slice(0, 6).map((c) => <CveChip key={c} id={c} />)}
                  {a.cves.length > 6 && <span className="chip border-ink-line text-ink-mute">+{a.cves.length - 6} CVEs</span>}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2"><VerificationBadge v={a.verification} /><ConfidenceBadge c={a.confidence} /><span className="text-[11.5px] text-ink-mute">Retrieved {fmtDate(a.retrieved)}</span></div>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={pg.page} pages={pg.pages} onPage={setPage} total={rows.length} size={12} />
        <SourceNote source="CERT-In advisories index" url={advisories.officialIndex} retrieved={advisories.items[0]?.retrieved} note={advisories.note} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Reporting an incident in India" sub="Official channels. Confirm contact details on the official sites before use.">
          <ul className="space-y-3 text-sm leading-6 text-soft">
            <li><b className="text-white">Cyber fraud and online crime (citizens).</b> Report on the National Cyber Crime Reporting Portal, <ExtLink href="https://cybercrime.gov.in/">cybercrime.gov.in</ExtLink>. For financial fraud in progress, the national helpline is <b className="text-white">1930</b>; acting quickly improves the chance of freezing the transfer.</li>
            <li><b className="text-white">Incidents affecting organisations.</b> CERT-In accepts incident reports; see its <ExtLink href="https://www.cert-in.org.in/">official site</ExtLink> for the current reporting address and form.</li>
            <li><b className="text-white">Your bank or wallet.</b> Contact them first to block cards or accounts, then file the report.</li>
          </ul>
        </Panel>
        <Panel title="Where Indian breaches appear in public data" sub={`${indiaBreaches.length} HIBP breaches of sites on .in domains. Country is estimated from the domain.`}>
          {indiaBreaches.length === 0 ? <p className="text-sm text-ink-mute">None recorded.</p> : (
            <ul className="divide-y divide-ink-line text-sm">
              {indiaBreaches.slice(0, 7).map((b) => (<li key={b.id} className="flex items-center justify-between gap-3 py-2 first:pt-0"><ExtLink href={b.url}>{b.name}</ExtLink><span className="font-mono text-xs text-ink-mute">{fmtCompact(b.accounts)} accounts · {b.breachDate?.slice(0, 4)}</span></li>))}
            </ul>
          )}
          <p className="mt-2 text-xs text-ink-mute">Breaches of Indian companies on .com domains are not counted here. <Link className="link" to="/threats">See the full threat dashboard.</Link></p>
        </Panel>
      </div>

      <Panel title="India in the security news" sub="Stories in the current feed that mention India or Indian bodies. This is reporting, not confirmation.">
        {indiaNews.length === 0 ? <p className="text-sm text-ink-mute">None of the {news.count} stories currently held mention India. This changes with each update.</p> : (
          <ul className="divide-y divide-ink-line">{indiaNews.map((s) => (<li key={s.id} className="py-2.5 first:pt-0"><ExtLink href={s.url}>{s.title}</ExtLink><p className="mt-0.5 text-xs text-ink-mute">{s.publisher} · {fmtDate(s.published)}</p></li>))}</ul>
        )}
      </Panel>

      <Disclosure summary="How this index is built and what it leaves out">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-soft">
          <li>Pages are fetched politely from the public CERT-In site (a delay between requests, cached copies) and parsed into the fields shown. The original page is always linked.</li>
          <li>Years held: {years.join(', ')}. Older advisories exist on the CERT-In site. Pages that cannot be fetched are skipped rather than guessed.</li>
          <li>Severity is as stated on the advisory. Where CERT-In states none, it is shown as unrated.</li>
        </ul>
      </Disclosure>
    </div>
  );
}
