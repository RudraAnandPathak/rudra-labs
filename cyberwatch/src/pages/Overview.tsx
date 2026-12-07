import { Link } from 'react-router-dom';
import { useFiles } from '../lib/data';
import { fmtCompact, fmtDate, fmtInt } from '../lib/format';
import { ErrorState, Loading, Panel, SourceNote, Stat } from '../components/ui';
import { KevBadge, SeverityBadge, VerificationBadge } from '../components/Badges';
import CveRow from '../components/CveRow';
import { Logo } from '../components/Layout';

const MODULES = [
  { to: '/threats', n: '01', t: 'Global threat intelligence', d: 'Publicly reported breaches and incidents, a world map, categories, severity and trends, each with its source.' },
  { to: '/vulns', n: '02', t: 'Vulnerability explorer', d: 'Search all of the NIST NVD live: CVSS, affected software, advisories, exploited-in-the-wild status.' },
  { to: '/india', n: '03', t: 'Indian cybersecurity centre', d: 'CERT-In advisories, categorised and linked to the official publications.' },
  { to: '/news', n: '04', t: 'Security news', d: 'Twelve feeds, de-duplicated, with reporting kept apart from confirmed advisories.' },
  { to: '/phishing', n: '05', t: 'Phishing awareness lab', d: 'Fictional, harmless scenarios. Spot the warning signs and score yourself.' },
  { to: '/scorecard', n: '06', t: 'Security scorecard', d: 'Eighteen questions on everyday habits, scored privately in your browser.' },
  { to: '/timeline', n: '07', t: 'Threat timeline', d: 'Incidents, disclosures and milestones you can filter and explore by date.' },
  { to: '/analyst', n: '08', t: 'AI security analyst', d: 'Ask about a CVE, an advisory or a term. Answers come only from retrieved, cited sources.' },
  { to: '/learn', n: '09', t: 'Learning centre', d: 'Lessons, quizzes, a glossary and defensive guides for beginners.' },
  { to: '/data', n: '10', t: 'Data and transparency', d: 'Every record\'s source, date, verification status and confidence, and how each was decided.' },
];

export default function Overview() {
  const { data, loading, error, reload } = useFiles('manifest', 'kev', 'vulns', 'advisories', 'news', 'incidents', 'trends');
  return (
    <div className="space-y-10">
      <section className="panel relative overflow-hidden p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-cy/10 blur-3xl" aria-hidden />
        <div className="relative max-w-3xl">
          <div className="mb-5 flex items-center gap-3"><Logo size={40} /><p className="label text-cy">Digital threat intelligence and cybersecurity observatory</p></div>
          <h1 className="text-4xl font-bold leading-[1.1] sm:text-6xl">Understand the threats.<br /><span className="text-cy">Protect the digital world.</span></h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-ink-mute sm:text-lg">
            CYBERWATCH brings public vulnerability data, exploited-vulnerability intelligence, Indian advisories, security news and plain-language lessons into one place. Every record shows where it came from, when, and how much to trust it.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/vulns" className="btn btn-primary">Search vulnerabilities</Link>
            <Link to="/threats" className="btn">Open threat dashboard</Link>
            <Link to="/scorecard" className="btn">Check your habits</Link>
          </div>
        </div>
      </section>

      {loading && <Loading label="Loading the latest datasets" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (() => {
        const { kev, vulns, advisories, news, incidents, trends } = data;
        const crit = vulns.items.filter((v) => v.cvss?.severity === 'CRITICAL');
        const newestKev = kev.items.slice(0, 5);
        const latestAdv = advisories.items.slice(0, 4);
        const stories = news.items.slice(0, 6);
        const lastMonth = trends.nvdMonthly.filter((m) => m.total != null).slice(-2, -1)[0];
        return (
          <>
            <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Exploited in the wild (CISA KEV)" value={fmtInt(kev.count)} tone="rd" sub={`${fmtInt(trends.kevRansomwareCount)} with known ransomware use · catalogue of ${fmtDate(kev.dateReleased)}`} />
              <Stat label="New CVEs last full month" value={lastMonth ? fmtInt(lastMonth.total) : '—'} tone="cy" sub={lastMonth ? `NVD, published in ${lastMonth.month}` : undefined} />
              <Stat label="CERT-In advisories held" value={fmtInt(advisories.count)} tone="bl" sub={`latest ${fmtDate(advisories.items[0]?.issued)}`} />
              <Stat label="Breaches recorded (HIBP)" value={fmtInt(incidents.hibp.count)} tone="amber" sub={`${fmtCompact(incidents.hibp.items.reduce((s, b) => s + b.accounts, 0))} accounts in total`} />
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <Panel title="Newly added to the CISA exploited list" sub="Vulnerabilities CISA has evidence of being used in attacks. Patch these first." right={<Link to="/vulns?kev=1" className="link text-sm">All KEV</Link>}>
                <ul className="space-y-2.5">
                  {newestKev.map((k) => (
                    <li key={k.id} className="rounded-lg border border-ink-line bg-ink-900/60 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link className="font-mono text-sm text-cy-soft hover:underline" to={`/vulns/${k.id}`}>{k.id}</Link>
                        <KevBadge ransomware={k.ransomware} />
                      </div>
                      <p className="mt-1.5 text-sm text-white">{k.name}</p>
                      <p className="mt-1 font-mono text-[11.5px] text-ink-mute">{k.vendor} · {k.product} · added {fmtDate(k.added)}{k.due ? ` · due ${fmtDate(k.due)}` : ''}</p>
                    </li>
                  ))}
                </ul>
                <SourceNote source="CISA Known Exploited Vulnerabilities Catalog" url={kev.catalogUrl} retrieved={kev.items[0]?.retrieved} />
              </Panel>
              <Panel title="Newest critical vulnerabilities" sub={`Published in the last ${vulns.windowDays} days and scored CRITICAL on CVSS v3.x.`} right={<Link to="/vulns?sev=CRITICAL" className="link text-sm">More</Link>}>
                <ul className="space-y-2.5">{crit.slice(0, 4).map((c) => <CveRow key={c.id} c={c} />)}</ul>
                <SourceNote source="NIST National Vulnerability Database" url="https://nvd.nist.gov/" retrieved={vulns.fetched} note="snapshot; the explorer searches NVD live" />
              </Panel>
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <Panel className="lg:col-span-2" title="Latest from CERT-In" sub="Indian Computer Emergency Response Team advisories." right={<Link to="/india" className="link text-sm">All advisories</Link>}>
                <ul className="space-y-2.5">
                  {latestAdv.map((a) => (
                    <li key={a.id} className="rounded-lg border border-ink-line bg-ink-900/60 p-3">
                      <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs text-cy-soft">{a.id}</span><SeverityBadge severity={a.severity?.toUpperCase()} /></div>
                      <p className="mt-1.5 text-sm leading-5 text-white">{a.title}</p>
                      <p className="mt-1 font-mono text-[11.5px] text-ink-mute">Issued {fmtDate(a.issued)}</p>
                    </li>
                  ))}
                </ul>
              </Panel>
              <Panel className="lg:col-span-3" title="In the news" sub="Reporting is not confirmation. Official advisories are marked." right={<Link to="/news" className="link text-sm">All stories</Link>}>
                <ul className="divide-y divide-ink-line">
                  {stories.map((s) => (
                    <li key={s.id} className="py-3 first:pt-0 last:pb-0">
                      <a href={s.url} target="_blank" rel="noreferrer noopener" className="text-sm font-medium leading-5 text-white hover:text-cy-soft">{s.title}<span className="sr-only"> (opens in a new tab)</span></a>
                      <p className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11.5px] text-ink-mute">
                        <VerificationBadge v={s.verification} /> {s.publisher} · {fmtDate(s.published)}{s.also.length > 0 && ` · also ${s.also.map((a) => a.publisher).join(', ')}`}
                      </p>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          </>
        );
      })()}

      <section aria-labelledby="mods">
        <h2 id="mods" className="mb-4 text-xl font-semibold">Ten modules</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m) => (
            <Link key={m.to} to={m.to} className="panel panel-pad group transition hover:border-cy/50 hover:shadow-glow">
              <p className="font-mono text-xs text-cy">{m.n}</p>
              <h3 className="mt-1 text-base font-semibold group-hover:text-cy-soft">{m.t}</h3>
              <p className="mt-1.5 text-[13px] leading-6 text-ink-mute">{m.d}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
