import { Award, Bookmark, BarChart3, Gauge, ShieldCheck, Calculator, CalendarCheck, FileCheck2, Globe2, GraduationCap, Info, LayoutDashboard, Map, Menu, MessagesSquare, ScanSearch, ScrollText, Sparkles, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useCompare } from "../hooks/useAppState";
import { SearchBox } from "./SearchBox";

interface Item { to: string; label: string; icon: LucideIcon; end?: boolean }
const MAIN: Item[] = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/universities", label: "Universities", icon: GraduationCap },
  { to: "/featured", label: "Featured universities", icon: Sparkles },
  { to: "/ntu", label: "NTU flagship", icon: GraduationCap },
  { to: "/shortlist", label: "My shortlist", icon: Bookmark },
  { to: "/scholarships", label: "Scholarships", icon: Award },
  { to: "/compare", label: "Compare", icon: BarChart3 },
  { to: "/match", label: "Opportunity Match", icon: Sparkles },
  { to: "/analyzer", label: "Profile analyzer", icon: ScanSearch },
  { to: "/planner", label: "Application planner", icon: CalendarCheck },
  { to: "/counselor", label: "AI counselor", icon: MessagesSquare },
];
const TOOLS: Item[] = [
  { to: "/tools/map", label: "World map", icon: Map },
  { to: "/tools/cost", label: "Cost calculator", icon: Calculator },
  { to: "/tools/eligibility", label: "Eligibility checker", icon: ScrollText },
  { to: "/tools/checklist", label: "Document checklist", icon: FileCheck2 },
  { to: "/countries", label: "Country guides", icon: Globe2 },
];
const LAST: Item[] = [{ to: "/data-quality", label: "Data quality", icon: Gauge }, { to: "/privacy", label: "Privacy", icon: ShieldCheck }, { to: "/about", label: "About and data", icon: Info }];

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-5 pb-5 pt-6">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="7" fill="#1d2c5e" /><path d="M8 22 L14 10 L18 18 L24 8" stroke="#8fa8ff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <div className="leading-tight"><div className="font-serif text-[1.3rem] font-medium text-white">EduRoute</div><div className="text-[.72rem] text-[#9aa6c8]">by Rudra Labs</div></div>
    </div>
  );
}
function NavGroup({ items, title, badge }: { items: Item[]; title?: string; badge?: Record<string, number> }) {
  return (
    <div className="px-3">
      {title && <div className="px-2 pb-1 pt-4 text-[.74rem] font-medium text-[#8591b5]">{title}</div>}
      <ul className="space-y-0.5">
        {items.map((i) => (
          <li key={i.to}>
            <NavLink to={i.to} end={i.end} className={({ isActive }) => `flex min-h-[40px] items-center gap-3 rounded-[6px] px-2.5 text-[.92rem] ${isActive ? "nav-on bg-navy-2 font-medium text-white" : "text-[#c4cce4] hover:bg-navy hover:text-white"}`}>
              <i.icon size={17} aria-hidden /><span className="flex-1">{i.label}</span>
              {badge?.[i.to] ? <span className="rounded bg-blue px-1.5 text-xs text-white" aria-label={`${badge[i.to]} selected`}>{badge[i.to]}</span> : null}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
function NavBody() {
  const { selected } = useCompare();
  return (
    <nav aria-label="Primary" className="flex-1 overflow-y-auto pb-6">
      <NavGroup items={MAIN} badge={{ "/compare": selected.length }} />
      <NavGroup items={TOOLS} title="Tools" />
      <NavGroup items={LAST} title="EduRoute" />
    </nav>
  );
}
export function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false); const loc = useLocation(); const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => { window.scrollTo?.(0, 0); }, [loc.pathname]);
  useEffect(() => {
    if (!open) return; closeRef.current?.focus();
    const on = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", on); return () => document.removeEventListener("keydown", on);
  }, [open]);
  return (
    <div className="min-h-dvh lg:pl-[248px]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 hidden w-[248px] flex-col bg-ink lg:flex" aria-label="Sidebar"><Brand /><NavBody /></aside>
      <div data-print="hide" className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-paper/95 px-4 py-2.5 backdrop-blur lg:px-8">
        <button type="button" className="btn btn-sm lg:hidden" aria-label="Open menu" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(true)}><Menu size={18} /></button>
        <span className="font-serif text-lg text-ink lg:hidden">EduRoute</span>
        <div className="ml-auto w-full max-w-[520px] max-lg:hidden"><SearchBox /></div>
        <div className="ml-auto lg:hidden"><NavLink to="/search" className="btn btn-sm">Search</NavLink></div>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu" id="mobile-nav">
          <div className="absolute inset-0 bg-ink/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[min(300px,86vw)] flex-col bg-ink">
            <button ref={closeRef} type="button" className="absolute right-2 top-3 rounded p-2 text-white" aria-label="Close menu" onClick={() => setOpen(false)}><X size={20} /></button>
            <Brand /><NavBody />
          </div>
        </div>
      )}
      <main id="main" className="mx-auto w-full max-w-[1120px] px-4 pb-24 pt-7 lg:px-8" tabIndex={-1}>{children}</main>
    </div>
  );
}
