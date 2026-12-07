"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, Bot, Building2, ClipboardList, Columns3, FileCheck2, Home, Landmark, ListChecks, Megaphone, Menu, Route, ScanText, Search, Settings, X, Languages } from "lucide-react";
import { useI18n, useStore } from "../lib/client/store";
import { cx } from "./ui";

export const NAV = [
  { href: "/app/dashboard/", en: "Dashboard", hi: "डैशबोर्ड", Icon: Home },
  { href: "/app/services/", en: "Find a service", hi: "सेवा खोजें", Icon: Search },
  { href: "/app/eligibility/", en: "Eligibility", hi: "पात्रता जाँच", Icon: ListChecks },
  { href: "/app/checklist/", en: "Documents", hi: "दस्तावेज़ सूची", Icon: FileCheck2 },
  { href: "/app/guide/", en: "Step-by-step guide", hi: "चरण-दर-चरण गाइड", Icon: Route },
  { href: "/app/assistant/", en: "AI assistant", hi: "AI सहायक", Icon: Bot },
  { href: "/app/schemes/", en: "Schemes", hi: "योजनाएँ", Icon: Landmark },
  { href: "/app/grievance/", en: "Grievance assistant", hi: "शिकायत सहायक", Icon: Megaphone },
  { href: "/app/forms/", en: "Form explainer", hi: "फ़ॉर्म समझें", Icon: ScanText },
  { href: "/app/departments/", en: "Departments", hi: "विभाग निर्देशिका", Icon: Building2 },
  { href: "/app/tracker/", en: "My applications", hi: "मेरे आवेदन", Icon: ClipboardList },
  { href: "/app/compare/", en: "Compare", hi: "तुलना", Icon: Columns3 },
  { href: "/app/settings/", en: "Settings and privacy", hi: "सेटिंग और गोपनीयता", Icon: Settings },
];

export function LangToggle({ dark }: { dark?: boolean }) {
  const { state, dispatch } = useStore();
  return (
    <div role="group" aria-label="Language / भाषा" className={cx("inline-flex items-center rounded-lg border p-0.5 text-sm font-bold", dark ? "border-white/30" : "border-line bg-surface")}>
      <Languages className={cx("mx-1.5 hidden size-4 sm:block", dark ? "text-white/80" : "text-muted")} aria-hidden />
      {(["en", "hi"] as const).map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={state.lang === l} onClick={() => dispatch({ type: "lang", lang: l })}
          className={cx("min-h-9 rounded-md px-2.5 transition-colors sm:px-3", state.lang === l ? (dark ? "bg-white text-navy" : "bg-royal text-white") : dark ? "text-white hover:bg-white/10" : "text-navy hover:bg-blue-wash")}>
          {l === "en" ? "English" : "हिन्दी"}
        </button>
      ))}
    </div>
  );
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  const { lang } = useI18n();
  return (
    <nav aria-label={lang === "hi" ? "सिविकरिज़ॉल्व के भाग" : "CivicResolve sections"} className="flex flex-col gap-0.5">
      {NAV.map(({ href, en, hi, Icon }) => {
        const on = path === href || path === href.slice(0, -1);
        return (
          <Link key={href} href={href} onClick={onNavigate} aria-current={on ? "page" : undefined}
            className={cx("flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-semibold transition-colors", on ? "bg-white text-navy" : "text-white/90 hover:bg-white/10")}>
            <Icon className="size-[18px] shrink-0" aria-hidden />
            {lang === "hi" ? hi : en}
          </Link>
        );
      })}
    </nav>
  );
}

export function Brand({ dark = true }: { dark?: boolean }) {
  return (
    <Link href="/" className={cx("flex shrink-0 items-center gap-2 font-display text-base font-extrabold sm:gap-2.5 sm:text-xl", dark ? "text-white" : "text-navy")}>
      <svg aria-hidden viewBox="0 0 64 64" className="size-8 shrink-0"><rect width="64" height="64" rx="15" fill={dark ? "#315eca" : "#101b35"} /><path d="M45 20.5A17 17 0 1 0 45 43.5" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" /><circle cx="45" cy="20.5" r="4.6" fill="#48c6d9" /><circle cx="45" cy="43.5" r="4.6" fill="#48c6d9" /></svg>
      CivicResolve
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { tr } = useI18n();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">{tr("Skip to content", "सीधे सामग्री पर जाएँ")}</a>
      <div className="mx-auto flex min-h-screen max-w-[92rem]">
        <aside className="dark-surface no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto bg-navy px-4 py-6 lg:flex">
          <Brand />
          <div className="mt-8"><Nav /></div>
          <p className="mt-auto pt-6 text-xs leading-relaxed text-white/75">{tr("Uttar Pradesh first. Every fact shows its official source.", "पहले उत्तर प्रदेश। हर जानकारी के साथ आधिकारिक स्रोत।")}</p>
        </aside>
        <div className="min-w-0 flex-1">
          <div className="dark-surface no-print flex items-center justify-between gap-2 bg-navy px-3 py-3 sm:px-4 lg:hidden">
            <Brand />
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <LangToggle dark />
              <button type="button" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((o) => !o)} className="grid size-11 place-items-center rounded-lg border border-white/30 text-white" aria-label={open ? tr("Close menu", "मेन्यू बंद करें") : tr("Open menu", "मेन्यू खोलें")}>
                {open ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
            </div>
          </div>
          {open && <div id="mobile-nav" className="dark-surface no-print border-t border-white/10 bg-navy px-3 py-3 sm:px-4 lg:hidden"><Nav onNavigate={() => setOpen(false)} /></div>}
          <div className="no-print hidden items-center justify-end gap-3 border-b border-line bg-white/80 px-8 py-3 lg:flex">
            <span className="mr-auto flex items-center gap-2 text-xs text-muted"><BookOpen className="size-4" aria-hidden />{tr("Your data stays on this device. CivicResolve does not submit anything for you.", "आपका डेटा इसी डिवाइस पर रहता है। सिविकरिज़ॉल्व आपकी ओर से कुछ जमा नहीं करता।")}</span>
            <LangToggle />
          </div>
          <main id="main" className="px-5 py-8 sm:px-8 lg:px-12 lg:py-10"><motion.div key={pathname} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }}>{children}</motion.div></main>
        </div>
      </div>
    </>
  );
}
