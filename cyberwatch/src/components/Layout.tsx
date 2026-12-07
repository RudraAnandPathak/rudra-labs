import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useFile } from '../lib/data';
import { ageDays, fmtDate, isCveId } from '../lib/format';

const NAV: { to: string; label: string; end?: boolean }[] = [
  { to: '/', label: 'Overview', end: true },
  { to: '/threats', label: 'Threat intel' },
  { to: '/vulns', label: 'Vulnerabilities' },
  { to: '/india', label: 'India' },
  { to: '/news', label: 'News' },
  { to: '/timeline', label: 'Timeline' },
  { to: '/analyst', label: 'Analyst' },
  { to: '/phishing', label: 'Phishing lab' },
  { to: '/scorecard', label: 'Scorecard' },
  { to: '/learn', label: 'Learn' },
  { to: '/data', label: 'Data' },
];

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path d="M32 8 12 16v15c0 12.4 8.3 20.6 20 25 11.7-4.4 20-12.6 20-25V16L32 8Z" fill="rgba(34,211,238,0.08)" stroke="#22d3ee" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M19 32.5S25 24 32 24s13 8.5 13 8.5S39 41 32 41s-13-8.5-13-8.5Z" fill="none" stroke="#3b82f6" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="32" cy="32.5" r="4.5" fill="#f0555f" />
    </svg>
  );
}

function Freshness() {
  const { data } = useFile('manifest');
  if (!data) return null;
  const age = ageDays(data.retrieved);
  const stale = age > 7;
  return (
    <p className="flex items-center gap-2 font-mono text-[11px] text-ink-mute" title="When the shipped datasets were last retrieved from their sources. The vulnerability explorer can also query NVD live.">
      <span className={`h-1.5 w-1.5 rounded-full ${stale ? 'bg-amber' : 'bg-grn animate-pulseDot'}`} aria-hidden />
      Datasets retrieved {fmtDate(data.retrieved)}{age > 0 && ` · ${age} day${age === 1 ? '' : 's'} old`}{stale && ' · aging'}
    </p>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo({ top: 0 }); }, [loc.pathname]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = q.trim();
    if (!v) return;
    nav(isCveId(v) ? `/vulns/${v.toUpperCase()}` : `/vulns?q=${encodeURIComponent(v)}`);
    setQ('');
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-cy focus:px-3 focus:py-2 focus:text-ink-950">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-ink-line bg-ink-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1320px] items-center gap-4 px-4 py-2.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5" aria-label="CYBERWATCH home">
            <Logo />
            <span className="font-display text-[17px] font-bold tracking-[0.12em] text-white">CYBER<span className="text-cy">WATCH</span></span>
          </Link>
          <nav aria-label="Main" className="ml-3 hidden items-center xl:flex">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium transition ${isActive ? 'bg-cy/12 text-cy-soft' : 'text-ink-mute hover:text-white'}`}>{n.label}</NavLink>
            ))}
          </nav>
          <form onSubmit={submit} className="ml-auto hidden w-48 md:block 2xl:w-60" role="search">
            <label htmlFor="jump" className="sr-only">Jump to a CVE or search vulnerabilities</label>
            <input id="jump" className="input !min-h-[38px] font-mono text-[13px]" placeholder="CVE-2021-44228 or keyword" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <button className="btn btn-sm ml-auto xl:hidden md:ml-0" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}>
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
        {open && (
          <div id="mobile-nav" className="border-t border-ink-line bg-ink-900 px-4 pb-4 pt-2 xl:hidden">
            <form onSubmit={submit} className="my-2" role="search">
              <label htmlFor="jump-m" className="sr-only">Jump to a CVE or search vulnerabilities</label>
              <input id="jump-m" className="input font-mono text-[13px]" placeholder="CVE-2021-44228 or keyword" value={q} onChange={(e) => setQ(e.target.value)} />
            </form>
            <nav aria-label="Main" className="grid grid-cols-2 gap-1.5">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `flex min-h-[44px] items-center rounded-lg border px-3 text-sm font-medium ${isActive ? 'border-cy/50 bg-cy/10 text-cy-soft' : 'border-ink-line text-soft'}`}>{n.label}</NavLink>
              ))}
            </nav>
          </div>
        )}
        <div className="border-t border-ink-line/60 bg-ink-900/70">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-1.5 sm:px-6">
            <Freshness />
            <p className="font-mono text-[11px] text-ink-mute">Defensive education and intelligence · no scanning · no exploitation</p>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 sm:py-10">{children}</main>
      <footer className="border-t border-ink-line bg-ink-900/70">
        <div className="mx-auto grid max-w-[1320px] gap-6 px-4 py-8 text-[13px] leading-6 text-ink-mute sm:px-6 md:grid-cols-3">
          <div>
            <p className="font-display text-base font-semibold text-white">CYBER<span className="text-cy">WATCH</span></p>
            <p className="mt-1">Understand the threats. Protect the digital world.</p>
            <p className="mt-3">A defensive cybersecurity research and education platform. It never scans systems, runs exploits or collects credentials. Phishing examples are fictional and harmless.</p>
          </div>
          <div>
            <p className="label mb-2">Data and licences</p>
            <ul className="space-y-1">
              <li>NVD, CISA KEV, FIRST EPSS, MITRE CWE: public data from their publishers</li>
              <li>CERT-In: Government of India, linked to the official pages</li>
              <li>Have I Been Pwned breach list: CC BY 4.0</li>
              <li>Wikidata: CC0 · News: headlines and links only</li>
            </ul>
          </div>
          <div>
            <p className="label mb-2">Read this first</p>
            <ul className="space-y-1">
              <li><Link className="link" to="/data">How every record is sourced and rated</Link></li>
              <li>Scores and probabilities describe flaws in general, not your systems.</li>
              <li>Not legal, medical or professional security advice.</li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
