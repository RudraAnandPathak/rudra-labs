"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="14" fill="#0a1428" />
      <path d="M17 12h19l11 11v13" fill="none" stroke="#6f98ff" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M17 12v36h12" fill="none" stroke="#6f98ff" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M36 12v11h11" fill="none" stroke="#6f98ff" strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M24 28h12M24 35h8" stroke="#2f6bff" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="42" cy="42" r="8" fill="none" stroke="#f2b544" strokeWidth="3.6" />
      <path d="m48 48 7 7" stroke="#f2b544" strokeWidth="3.8" strokeLinecap="round" />
    </svg>
  );
}
export const Wordmark = ({ href = "/" }: { href?: string }) => (
  <Link href={href} className="inline-flex items-center gap-2.5 no-underline" style={{ color: "var(--text)" }} aria-label="TenderLens home">
    <Logo /><span className="display text-[1.18rem] font-semibold tracking-tight">TenderLens</span>
  </Link>
);

export function Footer() {
  return (
    <footer className="hairline mt-auto px-6 py-7 text-sm" style={{ background: "var(--bg-deep)" }}>
      <div className="max-w-[1240px] mx-auto flex flex-wrap items-center justify-between gap-4">
        <div className="grid gap-1"><span className="t2"><strong style={{ color: "var(--text)" }}>TenderLens</strong>: Understand Every Tender. Pursue Every Opportunity.</span><span className="mute">Built by Rudra Labs. An independent tool, not affiliated with any government portal.</span></div>
        <nav className="flex gap-5" aria-label="Footer"><Link href="/app/help/">Help</Link><Link href="/app/settings/">Settings and privacy</Link></nav>
      </div>
    </footer>
  );
}

/** Shown once per browser session. Short on purpose: it names the product and its maker, then gets out of the way. */
export function SplashScreen() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { if (sessionStorage.getItem("tl.splash")) return; sessionStorage.setItem("tl.splash", "1"); } catch { return; }
    setShow(true);
    const t = setTimeout(() => setShow(false), 1300);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center" style={{ background: "var(--bg-deep)" }} role="status" aria-label="Loading TenderLens">
      <div className="grid justify-items-center gap-4 rise">
        <Logo size={72} />
        <div className="display text-3xl font-semibold">TenderLens</div>
        <div className="bar" style={{ width: 180 }}><i style={{ width: "100%", transition: "width 1.2s ease" }} /></div>
        <div className="mute text-sm">A Rudra Labs product</div>
      </div>
    </div>
  );
}
