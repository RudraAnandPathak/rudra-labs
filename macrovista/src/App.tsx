import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Skeleton, usePointerLight } from './components/motion';
import { Landing } from './pages/Landing';
import { Explorer } from './pages/Explorer';
import { CountryPage, CountriesIndex } from './pages/Country';
import { InflationPage } from './pages/Inflation';
import { TradeExplorer } from './pages/Trade';
const NetworkPage = lazy(() => import('./pages/Network').then((m) => ({ default: m.NetworkPage })));
const ScenarioPage = lazy(() => import('./pages/Scenarios').then((m) => ({ default: m.ScenarioPage })));
const TimelinePage = lazy(() => import('./pages/Timeline').then((m) => ({ default: m.TimelinePage })));
const RiskPage = lazy(() => import('./pages/Risk').then((m) => ({ default: m.RiskPage })));
const AnalystPage = lazy(() => import('./pages/Analyst').then((m) => ({ default: m.AnalystPage })));
const ReportsPage = lazy(() => import('./pages/Reports').then((m) => ({ default: m.ReportsPage })));
const ForecastPage = lazy(() => import('./pages/Forecast').then((m) => ({ default: m.ForecastPage })));
const ComparePage = lazy(() => import('./pages/Compare').then((m) => ({ default: m.ComparePage })));
import { SourcesPage, StatusPage, NotFound } from './pages/Info';

const GROUPS: { title: string; items: [string, string][] }[] = [
  { title: 'Overview', items: [['/', 'Overview']] },
  { title: 'Economy', items: [['/explorer', 'Economy explorer'], ['/countries', 'Country profiles'], ['/inflation', 'Inflation'], ['/trade', 'Trade explorer'], ['/network', 'Relationship map'], ['/compare', 'Compare']] },
  { title: 'Analytics', items: [['/scenarios', 'Scenario engine'], ['/forecast', 'Predictive intelligence'], ['/risk', 'Risk monitor'], ['/timeline', 'Timeline']] },
  { title: 'Research', items: [['/analyst', 'Economic analyst'], ['/reports', 'Reports']] },
  { title: 'Data', items: [['/sources', 'Data sources'], ['/status', 'Build status']] },
];
export const NAV: [string, string][] = GROUPS.flatMap((g) => g.items);
const moduleOf = (path: string) => (path === '/' ? 'home' : path.startsWith('/country') ? 'country' : path.split('/')[1]);

function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
      <defs><linearGradient id="mv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7ee6ff" /><stop offset="1" stopColor="#a78bfa" /></linearGradient></defs>
      <rect width="64" height="64" rx="14" fill="#0b1630" stroke="url(#mv)" strokeWidth="2" />
      <path d="M12 47V21l13 17 7-12 7 12 13-17v26" fill="none" stroke="url(#mv)" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="52" cy="17" r="4" fill="#f5b544" />
    </svg>
  );
}

export default function App() {
  const [open, setOpen] = useState(false); const loc = useLocation(); usePointerLight();
  const navRef = useRef<HTMLElement | null>(null); const ind = useRef<HTMLSpanElement | null>(null);
  // The indicator slides to the active link. Measured after render so it follows wrapping and the mobile menu.
  useLayoutEffect(() => {
    const nav = navRef.current, el = ind.current; if (!nav || !el) return; const a = nav.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!a) { el.style.opacity = '0'; return; } el.style.opacity = '1'; el.style.height = `${a.offsetHeight}px`; el.style.transform = `translateY(${a.offsetTop}px)`;
  }, [loc.pathname, open]);
  const link = (to: string) => ({ isActive }: { isActive: boolean }) => `nav-link ${isActive || (to === '/countries' && loc.pathname.startsWith('/country/')) ? 'active' : ''}`;
  const mod = moduleOf(loc.pathname);
  return (
    <div data-module={mod} className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      <div className="atmosphere noprint" aria-hidden="true" /><div className="noise noprint" aria-hidden="true" />
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-panel focus:px-3 focus:py-2">Skip to content</a>
      <aside className="noprint glass z-20 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:rounded-none lg:border-y-0 lg:border-l-0">
        <div className="flex items-center justify-between px-4 py-3 lg:block lg:py-5">
          <Link to="/" className="flex items-center gap-3" onClick={() => setOpen(false)}>
            <Mark />
            <span className="leading-tight"><span className="display block text-xl">MacroVista</span><span className="block text-xs text-muted">Global economic intelligence</span></span>
          </Link>
          <button type="button" className="btn-quiet lg:hidden" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>Menu</button>
        </div>
        <nav id="nav" ref={navRef} aria-label="Main" className={`${open ? 'block' : 'hidden'} relative px-2 pb-3 lg:block`}>
          <span ref={ind} className="nav-ind" aria-hidden="true" style={{ opacity: 0 }} />
          {GROUPS.map((g) => (
            <div key={g.title} role="group" aria-label={g.title}>
              {g.title !== 'Overview' && <p className="nav-group" aria-hidden="true">{g.title}</p>}
              {g.items.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} className={link(to)} onClick={() => setOpen(false)}>{label}</NavLink>)}
            </div>
          ))}
        </nav>
        <p className="hidden px-4 pb-5 pt-3 text-xs leading-5 text-muted lg:block"><span className="pulse-dot mr-2 align-middle" aria-hidden="true" />Real World Bank data. Every figure shows its source, unit and date. Nothing is estimated or filled in.</p>
      </aside>
      <main id="main" className="min-w-0 px-4 py-6 sm:px-8 lg:px-10">
        <Suspense fallback={<Skeleton lines={4} className="mt-6 max-w-2xl" />}>
          <div key={loc.pathname} className="page-in">
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/explorer" element={<Explorer />} />
              <Route path="/countries" element={<CountriesIndex />} />
              <Route path="/country/:iso" element={<CountryPage />} />
              <Route path="/inflation" element={<InflationPage />} />
              <Route path="/trade" element={<TradeExplorer />} />
              <Route path="/network" element={<NetworkPage />} />
              <Route path="/scenarios" element={<ScenarioPage />} />
              <Route path="/timeline" element={<TimelinePage />} />
              <Route path="/risk" element={<RiskPage />} />
              <Route path="/analyst" element={<AnalystPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/forecast" element={<ForecastPage />} />
              <Route path="/sources" element={<SourcesPage />} />
              <Route path="/status" element={<StatusPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
        </Suspense>
        <footer className="mt-12 border-t border-rule pt-4 text-xs leading-5 text-muted">MacroVista is an educational research tool by Rudra Labs. Data: World Bank, World Development Indicators (CC BY 4.0). It is not investment, policy or financial advice.</footer>
      </main>
    </div>
  );
}
