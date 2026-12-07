"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Activity, BookOpen, Box, Dna, FileText, FlaskConical, FolderHeart, GitCompare, Globe, LayoutDashboard, Library, Menu, MessagesSquare, Network, Pill, X,
} from "lucide-react";
import { Logo } from "./Logo";
import { cx } from "./ui";
import { useWorkspace } from "@/lib/workspace";

const NAV: { group: string; items: { href: string; label: string; icon: typeof Activity }[] }[] = [
  { group: "Overview", items: [{ href: "/dashboard/", label: "Dashboard", icon: LayoutDashboard }] },
  {
    group: "Explore",
    items: [
      { href: "/research/", label: "Research explorer", icon: BookOpen },
      { href: "/diseases/", label: "Disease intelligence", icon: Activity },
      { href: "/genes/", label: "Genes & proteins", icon: Dna },
      { href: "/drugs/", label: "Drug intelligence", icon: Pill },
      { href: "/trials/", label: "Clinical trials", icon: FlaskConical },
      { href: "/graph/", label: "Knowledge graph", icon: Network },
    ],
  },
  {
    group: "Analyse",
    items: [
      { href: "/compare/", label: "Research comparison", icon: GitCompare },
      { href: "/assistant/", label: "AI research assistant", icon: MessagesSquare },
      { href: "/reports/", label: "Reports", icon: FileText },
    ],
  },
  {
    group: "Learn",
    items: [
      { href: "/library/", label: "Knowledge library", icon: Library },
      { href: "/visual-lab/", label: "Visual lab", icon: Box },
      { href: "/observatory/", label: "Global observatory", icon: Globe },
    ],
  },
  { group: "You", items: [{ href: "/workspace/", label: "Workspace", icon: FolderHeart }] },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname() ?? "";
  const w = useWorkspace();
  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {NAV.map((g) => (
        <div key={g.group}>
          <p className="px-3 mb-1.5 text-xs text-muted/80">{g.group}</p>
          <ul className="flex flex-col gap-0.5">
            {g.items.map((it) => {
              const active = path === it.href || path.startsWith(it.href) || path === it.href.slice(0, -1);
              const Icon = it.icon;
              const badge = it.href === "/compare/" ? w.compare.length : it.href === "/workspace/" ? w.saved.length : 0;
              return (
                <li key={it.href}>
                  <a
                    href={it.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] transition-colors",
                      active ? "bg-cyan/10 text-white" : "text-soft/75 hover:text-white hover:bg-white/5",
                    )}
                  >
                    <Icon size={17} className={active ? "text-cyan" : "text-muted"} aria-hidden />
                    <span className="flex-1">{it.label}</span>
                    {badge > 0 && <span className="text-xs tabular-nums text-muted">{badge}</span>}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div className="atmosphere min-h-screen">
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-line/70 bg-navy/80 backdrop-blur px-3 py-5 z-30">
        <Link href="/" className="px-3 mb-7" aria-label="SynBioX home">
          <Logo />
        </Link>
        <div className="flex-1 overflow-y-auto scrollbar-thin pr-1">
          <NavList />
        </div>
        <p className="px-3 pt-4 text-[11px] text-muted/70 leading-snug">
          For education and research. Not for diagnosis or treatment decisions.
          <br />A Rudra Labs product.
        </p>
      </aside>

      <div className="lg:hidden sticky top-0 z-40 flex items-center justify-between px-4 h-14 border-b border-line/70 bg-navy/85 backdrop-blur">
        <Link href="/" aria-label="SynBioX home">
          <Logo size={24} />
        </Link>
        <button onClick={() => setOpen(true)} className="p-2 rounded-lg text-soft hover:bg-white/5" aria-label="Open navigation" aria-expanded={open}>
          <Menu size={20} />
        </button>
      </div>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-deep border-r border-line px-3 py-4 overflow-y-auto">
            <div className="flex items-center justify-between px-3 mb-5">
              <Logo size={24} />
              <button onClick={() => setOpen(false)} className="p-2 rounded-lg hover:bg-white/5" aria-label="Close navigation" autoFocus>
                <X size={18} />
              </button>
            </div>
            <NavList onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main id="main" className="lg:pl-64">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10 py-8 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
