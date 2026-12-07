import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";

export const NAV: { group: string; items: { to: string; label: string; code: string }[] }[] = [
  { group: "Overview", items: [
    { to: "/", label: "Dashboard", code: "00" },
    { to: "/atlas", label: "Infrastructure Atlas", code: "01" },
  ] },
  { group: "Systems", items: [
    { to: "/energy", label: "Energy", code: "02" },
    { to: "/transport", label: "Transport", code: "03" },
    { to: "/water", label: "Water & Sanitation", code: "04" },
    { to: "/digital", label: "Digital Observatory", code: "05" },
    { to: "/projects", label: "Development Tracker", code: "06" },
  ] },
  { group: "Analysis", items: [
    { to: "/countries", label: "Country Profiles", code: "07" },
    { to: "/access", label: "Accessibility Index", code: "08" },
    { to: "/correlation", label: "Correlation Lab", code: "09" },
    { to: "/history", label: "Historical Explorer", code: "10" },
  ] },
  { group: "Output", items: [
    { to: "/reports", label: "Report Studio", code: "11" },
    { to: "/assistant", label: "Research Assistant", code: "12" },
    { to: "/data", label: "Data Observatory", code: "13" },
    { to: "/methodology", label: "Methodology", code: "14" },
  ] },
];

export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path d="M16 2.5 28 9.25v13.5L16 29.5 4 22.75V9.25Z" fill="#0b1426" stroke="#3d8bff" strokeWidth="1.6" />
      <path d="M10 12h12M10 16h12M10 20h12M12 10v12M16 10v12M20 10v12" stroke="#3d8bff" strokeOpacity=".45" strokeWidth=".9" />
      <circle cx="16" cy="16" r="2.4" fill="#ffb020" />
      <circle cx="12" cy="12" r="1.1" fill="#6aa9ff" /><circle cx="20" cy="20" r="1.1" fill="#6aa9ff" /><circle cx="20" cy="12" r="1.1" fill="#6aa9ff" />
    </svg>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Modules" className="flex flex-col gap-5">
      {NAV.map(g => (
        <div key={g.group}>
          <div className="label mb-1.5 px-3">{g.group}</div>
          <ul className="flex flex-col">
            {g.items.map(it => (
              <li key={it.to}>
                <NavLink to={it.to} end={it.to === "/"} onClick={onNavigate}
                  className={({ isActive }) => `group flex items-center gap-3 rounded-md px-3 py-1.5 text-[13.5px] transition ${isActive ? "bg-volt/12 text-snow" : "text-steel hover:bg-panel hover:text-snow"}`}>
                  {({ isActive }) => (<>
                    <span className={`num text-[10px] ${isActive ? "text-amber" : "text-fog group-hover:text-volt-2"}`}>{it.code}</span>
                    <span>{it.label}</span>
                    {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-volt" aria-hidden />}
                  </>)}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [open]);

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded focus:bg-volt focus:px-3 focus:py-2 focus:text-white">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-rule bg-navy/95 backdrop-blur lg:flex">
        <Link to="/" className="flex items-center gap-2.5 border-b border-rule px-5 py-4">
          <Mark />
          <div className="leading-none">
            <div className="wide font-display text-[17px] font-semibold tracking-tight">AegisGrid</div>
            <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-fog">Rudra Labs · 06</div>
          </div>
        </Link>
        <div className="flex-1 overflow-y-auto px-2 py-5"><NavList /></div>
        <div className="border-t border-rule px-5 py-3 text-[10.5px] leading-relaxed text-fog">
          Public open data only. No accounts, no tracking.
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-rule bg-navy/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link to="/" className="flex items-center gap-2"><Mark size={24} /><span className="wide font-display font-semibold">AegisGrid</span></Link>
        <button className="btn px-2.5 py-1.5" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(o => !o)}>{open ? "Close" : "Menu"}</button>
      </header>
      {open && (
        <div id="mobile-nav" className="fixed inset-0 top-[53px] z-40 overflow-y-auto bg-navy px-3 py-5 lg:hidden"><NavList onNavigate={() => setOpen(false)} /></div>
      )}

      <div className="lg:pl-60">
        <main id="main" className="mx-auto max-w-[1440px] px-4 py-6 md:px-8 md:py-8">{children}</main>
        <footer className="mx-auto max-w-[1440px] border-t border-rule px-4 py-6 text-xs text-fog md:px-8">
          <div className="flex flex-col gap-2 md:flex-row md:justify-between">
            <p>AegisGrid aggregates public datasets from the World Bank, Our World in Data, WRI, OurAirports, Natural Earth, Wikidata and NASA. Figures carry their source, unit and year. It is a research tool, not an operational or security system.</p>
            <p className="shrink-0"><Link className="link" to="/data">Data sources</Link> · <Link className="link" to="/methodology">Methodology</Link></p>
          </div>
        </footer>
      </div>
    </div>
  );
}
