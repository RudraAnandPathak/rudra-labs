"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BarChart3, FileText, Gauge, Home, LineChart, Menu, MessageSquareText, PiggyBank, ScanLine, Settings, ShieldCheck, Table2, Upload, X, Scale } from "lucide-react";
import { StoreProvider, useStore } from "../lib/client/store";
import { cx } from "./ui";

export const NAV = [
  { href: "/app/dashboard/", label: "Dashboard", Icon: Home },
  { href: "/app/upload/", label: "Upload bill", Icon: Upload },
  { href: "/app/analysis/", label: "Bill analysis", Icon: ScanLine },
  { href: "/app/checker/", label: "Calculation checker", Icon: ShieldCheck },
  { href: "/app/analytics/", label: "Consumption", Icon: BarChart3 },
  { href: "/app/forecast/", label: "Forecast", Icon: LineChart },
  { href: "/app/tariffs/", label: "Tariffs", Icon: Table2 },
  { href: "/app/savings/", label: "Savings", Icon: PiggyBank },
  { href: "/app/assistant/", label: "Assistant", Icon: MessageSquareText },
  { href: "/app/complaint/", label: "Complaint draft", Icon: Scale },
  { href: "/app/reports/", label: "Reports", Icon: FileText },
  { href: "/app/settings/", label: "Settings & privacy", Icon: Settings },
];

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="BillSage sections" className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, Icon }) => {
        const on = path === href || path === href.slice(0, -1);
        return (
          <Link key={href} href={href} onClick={onNavigate} aria-current={on ? "page" : undefined} className={cx("flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium transition-colors", on ? "bg-brand text-white" : "text-ink hover:bg-brand-wash")}>
            <Icon className="size-[18px] shrink-0" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function ActiveBillChip() {
  const { activeBill, state } = useStore();
  if (!state.hydrated) return null;
  return (
    <p className="mt-6 rounded-lg bg-paper px-3 py-2.5 text-xs leading-relaxed text-muted">
      {activeBill ? (
        <>
          <span className="font-semibold text-ink">Working on</span>
          <br />
          {activeBill.provider ?? activeBill.utility} bill{activeBill.periodEnd ? `, ${activeBill.periodEnd}` : ""}
        </>
      ) : (
        "No bill loaded yet."
      )}
    </p>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-semibold text-ink">
      <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-brand text-white">
        <Gauge className="size-[18px]" />
      </span>
      BillSage
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <StoreProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">
        Skip to content
      </a>
      <div className="mx-auto flex min-h-screen max-w-[88rem]">
        <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-line bg-surface px-4 py-6 lg:flex">
          <Brand />
          <div className="mt-8">
            <Nav />
          </div>
          <ActiveBillChip />
        </aside>
        <div className="min-w-0 flex-1">
          <div className="no-print flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
            <Brand />
            <button type="button" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((o) => !o)} className="grid size-11 place-items-center rounded-lg border border-line" aria-label={open ? "Close menu" : "Open menu"}>
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
          {open && (
            <div id="mobile-nav" className="no-print border-b border-line bg-surface px-4 py-3 lg:hidden">
              <Nav onNavigate={() => setOpen(false)} />
            </div>
          )}
          <main id="main" className="settle px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
            {children}
          </main>
        </div>
      </div>
    </StoreProvider>
  );
}
