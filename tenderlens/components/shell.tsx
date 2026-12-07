"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FileUp, Library, GitCompareArrows, CalendarClock, Settings, Sun, Moon, LifeBuoy } from "lucide-react";
import { Wordmark, Footer, SplashScreen } from "./brand";
import { ToastProvider } from "./ui";
import { getTheme, setTheme, type Theme } from "@/lib/client/storage";

const NAV = [
  { href: "/app/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/analyse/", label: "Analyse", icon: FileUp },
  { href: "/app/library/", label: "Library", icon: Library },
  { href: "/app/compare/", label: "Compare", icon: GitCompareArrows },
  { href: "/app/deadlines/", label: "Deadlines", icon: CalendarClock },
];
const MORE = [{ href: "/app/settings/", label: "Settings", icon: Settings }, { href: "/app/help/", label: "Help", icon: LifeBuoy }];

export function ThemeToggle() {
  const [t, setT] = useState<Theme>("dark");
  useEffect(() => setT(getTheme()), []);
  const next = t === "dark" ? "light" : "dark";
  return <button className="btn btn-ghost btn-icon" aria-label={`Switch to ${next} theme`} onClick={() => { setTheme(next); setT(next); }}>{t === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname() ?? "";
  const cur = (h: string) => (h === "/app/" ? path === "/app/" || path === "/app" : path.startsWith(h.replace(/\/$/, ""))) ? "page" : undefined;
  return (
    <ToastProvider>
      <SplashScreen />
      <a className="skip" href="#content">Skip to content</a>
      <nav className="rail" aria-label="Main">
        <div className="px-2 pb-5 pt-1"><Wordmark href="/app/" /></div>
        {NAV.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className="nav" aria-current={cur(href)}><Icon size={18} aria-hidden />{label}</Link>)}
        <div className="mt-auto grid gap-1 pt-4 hairline">
          {MORE.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className="nav" aria-current={cur(href)}><Icon size={18} aria-hidden />{label}</Link>)}
          <div className="flex items-center justify-between px-2 pt-2"><span className="mute text-xs">Theme</span><ThemeToggle /></div>
        </div>
      </nav>
      <div className="main">
        <header className="flex md:hidden items-center justify-between px-4 py-3 hairline" style={{ borderTop: 0, borderBottom: "1px solid var(--line)" }}><Wordmark href="/app/" /><div className="flex"><Link className="btn btn-ghost btn-icon" href="/app/settings/" aria-label="Settings"><Settings size={18} /></Link><ThemeToggle /></div></header>
        <main id="content" tabIndex={-1} className="flex-1">{children}</main>
        <Footer />
      </div>
      <nav className="bottombar" aria-label="Main">
        {NAV.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={cur(href)}><Icon size={20} aria-hidden />{label}</Link>)}
      </nav>
    </ToastProvider>
  );
}

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
      <div className="grid gap-1.5"><h1 className="text-[1.9rem] md:text-[2.2rem]">{title}</h1>{sub && <p className="t2 prose-narrow">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
