import { useId, useState, type ReactNode } from "react";
import { KIND_META, STATUS_META, fmtTime } from "../lib/format";
import type { DataKind, SourceMeta, SourceStatus } from "../lib/shared/types";

export function KindBadge({ kind, className = "" }: { kind: DataKind; className?: string }) {
  const m = KIND_META[kind];
  return (
    <span title={m.hint} className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${className}`}
      style={{ borderColor: m.color + "55", color: m.color, background: m.color + "12" }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />{m.label}
    </span>
  );
}

export function StatusBadge({ status }: { status: SourceStatus }) {
  const m = STATUS_META[status];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider"
      style={{ borderColor: m.color + "55", color: m.color, background: m.color + "12" }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />{m.label}
    </span>
  );
}

export function InfoTip({ children, label = "More information" }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="relative inline-flex">
      <button type="button" aria-label={label} aria-describedby={open ? id : undefined} aria-expanded={open}
        onClick={() => setOpen(o => !o)} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onBlur={() => setOpen(false)}
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-line text-[10px] text-mute hover:border-lime/50 hover:text-lime">i</button>
      {open && (
        <span id={id} role="tooltip" className="absolute bottom-6 left-1/2 z-50 w-64 -translate-x-1/2 rounded-xl border border-line bg-charcoal p-3 text-xs leading-relaxed text-ink-2 shadow-2xl">
          {children}
        </span>
      )}
    </span>
  );
}

export function Loading({ label = "Loading data" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-[160px] items-center justify-center gap-3 text-sm text-mute">
      <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime/50" /><span className="relative inline-flex h-3 w-3 rounded-full bg-lime" /></span>
      {label}…
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex min-h-[140px] flex-col items-center justify-center gap-3 rounded-xl border border-alert/30 bg-alert/5 p-6 text-center text-sm">
      <span className="text-alert">{message}</span>
      {onRetry && <button className="btn" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line p-6 text-center">
      <span className="text-sm text-ink-2">{title}</span>
      {children && <span className="max-w-md text-xs text-mute">{children}</span>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, intro, children }: { eyebrow: string; title: ReactNode; intro: ReactNode; children?: ReactNode }) {
  return (
    <header className="relative mx-auto max-w-7xl px-4 pb-8 pt-10 md:px-8 md:pt-16">
      <p className="eyebrow animate-rise">{eyebrow}</p>
      <h1 className="mt-3 max-w-4xl animate-rise font-display text-4xl leading-[1.05] text-ink md:text-6xl">{title}</h1>
      <p className="mt-4 max-w-3xl animate-rise text-base leading-relaxed text-ink-2 [animation-delay:80ms] md:text-lg">{intro}</p>
      {children && <div className="mt-6">{children}</div>}
    </header>
  );
}

export function Section({ title, kicker, children, aside, id }: { title: string; kicker?: string; children: ReactNode; aside?: ReactNode; id?: string }) {
  return (
    <section id={id} className="mx-auto max-w-7xl px-4 py-6 md:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          {kicker && <p className="eyebrow">{kicker}</p>}
          <h2 className="mt-1 font-display text-2xl text-ink md:text-3xl">{title}</h2>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Attribution line shown under every chart: provider, dataset, period, collection date, link. */
export function SourceLine({ source, extra }: { source?: SourceMeta; extra?: ReactNode }) {
  if (!source) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 text-[11px] text-mute">
      <KindBadge kind={source.kind} />
      <span>Source: <a className="link" href={source.origin_url} target="_blank" rel="noopener noreferrer">{source.provider}</a>{source.intermediary ? ` (via ${source.intermediary})` : ""}</span>
      <span>· {source.dataset}</span>
      {source.period && <span>· Period {source.period}</span>}
      {source.baseline && <span>· Baseline {source.baseline}</span>}
      <span>· Unit {source.unit}</span>
      {source.collected_at && <span>· Collected {fmtTime(source.collected_at)}</span>}
      <InfoTip label={`Limitations of ${source.dataset}`}><strong className="text-ink">Limitations.</strong> {source.limitations.join(" ")}</InfoTip>
      {extra}
    </div>
  );
}

export function StatCard({ label, value, unit, sub, kind, accent = "lime", children }: { label: string; value: ReactNode; unit?: string; sub?: ReactNode; kind?: DataKind; accent?: "lime" | "cyan" | "warn" | "alert"; children?: ReactNode }) {
  const color = { lime: "text-lime", cyan: "text-cyan", warn: "text-warn", alert: "text-alert" }[accent];
  return (
    <div className="card card-pad group relative overflow-hidden transition hover:border-lime/30">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs uppercase tracking-wider text-mute">{label}</p>
        {kind && <KindBadge kind={kind} />}
      </div>
      <p className={`mt-3 font-mono text-3xl tabular-nums ${color}`}>{value}<span className="ml-1 text-sm text-mute">{unit}</span></p>
      {sub && <p className="mt-1 text-xs text-mute">{sub}</p>}
      {children}
    </div>
  );
}

export function Segmented<T extends string | number>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-charcoal p-1">
      {options.map(o => (
        <button key={String(o.value)} role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}
          className={`rounded-full px-3 py-1 text-xs transition ${o.value === value ? "bg-lime text-void" : "text-ink-2 hover:text-ink"}`}>{o.label}</button>
      ))}
    </div>
  );
}

export function Callout({ tone = "info", title, children }: { tone?: "info" | "warn"; title: string; children: ReactNode }) {
  const c = tone === "warn" ? "border-warn/30 bg-warn/5" : "border-cyan/25 bg-cyan/5";
  const t = tone === "warn" ? "text-warn" : "text-cyan";
  return (
    <div className={`rounded-xl border ${c} p-4 text-sm leading-relaxed text-ink-2`}>
      <p className={`mb-1 font-medium ${t}`}>{title}</p>{children}
    </div>
  );
}
