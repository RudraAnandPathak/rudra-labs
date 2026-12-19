import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { NAV } from "../nav";
import ChatWidget from "./ChatWidget";
import StudentToggle from "./student/StudentToggle";

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="TerraPulse home">
      <img src="/favicon.svg" alt="" className="h-8 w-8" />
      <span className="leading-none">
        <span className="block font-display text-xl tracking-tight text-ink">TerraPulse</span>
        <span className="hidden whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.22em] text-mute sm:block">Rudra Labs · 05</span>
      </span>
    </Link>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo({ top: 0 }); }, [loc.pathname]);
  useEffect(() => {
    const item = NAV.find(n => n.path === loc.pathname);
    document.title = item && item.path !== "/" ? `${item.label} – TerraPulse` : "TerraPulse – Global Environmental & Climate Intelligence";
  }, [loc.pathname]);
  const primary = NAV.slice(1, 10);
  const secondary = NAV.slice(10);
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-lime focus:px-3 focus:py-2 focus:text-void">Skip to content</a>
      <header className="sticky top-0 z-50 border-b border-line/70 bg-void/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-8">
          <Logo />
          <nav aria-label="Primary" className="hidden items-center gap-0 xl:flex">
            {primary.map(n => (
              <NavLink key={n.path} to={n.path} className={({ isActive }) => `rounded-full px-2.5 py-1.5 text-[13px] transition ${isActive ? "bg-forest-2 text-lime" : "text-ink-2 hover:text-ink"}`}>{n.short}</NavLink>
            ))}
            <span className="mx-1.5 hidden h-5 w-px bg-line 2xl:block" />
            {secondary.map(n => (
              <NavLink key={n.path} to={n.path} className={({ isActive }) => `hidden rounded-full px-2.5 py-1.5 2xl:block text-[13px] transition ${isActive ? "bg-forest-2 text-lime" : "text-ink-2 hover:text-ink"}`}>{n.short}</NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <StudentToggle />
            <button className="btn 2xl:hidden" aria-label="Menu" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(o => !o)}>
              <span aria-hidden>{open ? "✕" : "☰"}</span><span className="hidden sm:inline">Menu</span>
            </button>
          </div>
        </div>
        {open && (
          <nav id="mobile-nav" aria-label="Mobile" className="max-h-[80vh] overflow-auto border-t border-line bg-midnight px-4 pb-6 pt-2 2xl:hidden">
            <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
              {NAV.map(n => (
                <li key={n.path}>
                  <NavLink to={n.path} className={({ isActive }) => `block rounded-xl px-3 py-2.5 ${isActive ? "bg-forest-2" : "hover:bg-forest"}`}>
                    <span className="block text-sm text-ink">{n.label}</span><span className="block text-xs text-mute">{n.blurb}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="mt-16 border-t border-line bg-midnight/60">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-[1.2fr_2fr] md:px-8">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-sm text-mute">Understand our planet. Track its changes. Examine its possible futures – with every number traced to its scientific source.</p>
          </div>
          <div className="grid grid-cols-2 gap-6 text-sm sm:grid-cols-3">
            {[NAV.slice(0, 5), NAV.slice(5, 10), NAV.slice(10)].map((col, i) => (
              <ul key={i} className="space-y-2">{col.map(n => <li key={n.path}><Link className="text-ink-2 hover:text-lime" to={n.path}>{n.label}</Link></li>)}</ul>
            ))}
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-8 text-xs text-mute md:px-8">
          Data: NASA (GISS, GIBS, POWER, FIRMS), NOAA (GML, NCEI), Copernicus (C3S, CAMS, Sentinel-5P), NSIDC, FAO, UMD / Global Forest Watch, GWIS, EM-DAT, World Bank, WashU ACAG, University of Hawaiʻi, Natural Earth. TerraPulse is an independent Rudra Labs project and is not affiliated with or endorsed by these organisations.
        </div>
      </footer>
      <ChatWidget />
    </div>
  );
}
