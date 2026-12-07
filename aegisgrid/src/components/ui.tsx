import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Delivery, SourceEntry, SourceStatus } from "../lib/shared/types";
import { DELIVERY_META, STATUS_META, fmtDate } from "../lib/format";

export function Badge({ color, children, title }: { color: string; children: ReactNode; title?: string }) {
  return (
    <span className="tag" style={{ borderColor: `${color}55`, color }} title={title}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: SourceStatus }) {
  const m = STATUS_META[status] ?? STATUS_META.unavailable;
  return <Badge color={m.color}>{m.label}</Badge>;
}

export function DeliveryBadge({ delivery }: { delivery: Delivery }) {
  const m = DELIVERY_META[delivery];
  return <Badge color={m.color} title={m.hint}>{m.label}</Badge>;
}

export function InfoTip({ text, label = "More information" }: { text: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="relative inline-block align-middle">
      <button type="button" aria-label={label} aria-expanded={open} aria-describedby={open ? id : undefined}
        onClick={() => setOpen(o => !o)} onBlur={() => setOpen(false)}
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-rule-2 font-mono text-[9px] text-fog hover:border-volt hover:text-snow">i</button>
      {open && (
        <span id={id} role="tooltip" className="absolute left-1/2 top-6 z-30 w-64 -translate-x-1/2 rounded-md border border-rule-2 bg-panel-2 p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-steel shadow-xl">
          {text}
        </span>
      )}
    </span>
  );
}

export function Loading({ label = "Loading data" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-10 text-sm text-fog">
      <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-volt opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-volt" /></span>
      {label}…
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="panel panel-pad flex flex-col items-start gap-3 border-bad/40">
      <div className="label text-bad">Data could not be loaded</div>
      <p className="text-sm text-steel">{message}</p>
      {onRetry && <button className="btn" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-rule-2 p-6 text-center">
      <div className="text-sm font-medium text-steel">{title}</div>
      {children && <div className="mt-1 text-xs text-fog">{children}</div>}
    </div>
  );
}

export function PageHeader({ kicker, title, children, actions }: { kicker: string; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-rule pb-6 md:flex-row md:items-end md:justify-between animate-in">
      <div className="max-w-3xl">
        <div className="kicker mb-2">{kicker}</div>
        <h1 className="wide text-3xl font-semibold tracking-tight text-snow md:text-[2.5rem] md:leading-[1.1]">{title}</h1>
        {children && <div className="mt-3 text-[15px] leading-relaxed text-steel">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ title, kicker, children, aside, className = "" }: { title: string; kicker?: string; children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <section className={`panel panel-pad ${className}`} aria-label={title}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          {kicker && <div className="label mb-1">{kicker}</div>}
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Source attribution line shown under every chart, map and table. */
export function SourceLine({ sources, extra }: { sources: (SourceEntry | undefined | { name: string; provider: string; origin_url: string; collected_at?: string; delivery?: Delivery; license?: string })[]; extra?: string }) {
  const list = sources.filter(Boolean) as { name: string; provider: string; origin_url: string; collected_at?: string; delivery?: Delivery; license?: string }[];
  if (!list.length && !extra) return null;
  return (
    <p className="mt-3 text-[11px] leading-relaxed text-fog">
      <span className="label mr-1.5">Source</span>
      {list.map((s, i) => (
        <span key={s.name + i}>
          {i > 0 && " · "}
          <a className="link" href={s.origin_url} target="_blank" rel="noopener noreferrer">{s.provider}</a>
          {s.license && <> ({s.license})</>}
          {s.collected_at && <>, collected {fmtDate(s.collected_at)}</>}
          {s.delivery && <> · {DELIVERY_META[s.delivery].label.toLowerCase()}</>}
        </span>
      ))}
      {extra && <> · {extra}</>}
    </p>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-md border border-rule-2 bg-graphite p-0.5">
      {options.map(o => (
        <button key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={`rounded px-2.5 py-1 text-xs transition ${value === o.value ? "bg-volt text-white" : "text-steel hover:text-snow"}`}>{o.label}</button>
      ))}
    </div>
  );
}

export function Callout({ tone = "info", title, children }: { tone?: "info" | "warn" | "experimental"; title: string; children: ReactNode }) {
  const c = tone === "warn" ? "#f2b84b" : tone === "experimental" ? "#ff6b5e" : "#6aa9ff";
  return (
    <div className="rounded-md border px-4 py-3 text-sm" style={{ borderColor: `${c}44`, background: `${c}0d` }}>
      <div className="label mb-1" style={{ color: c }}>{title}</div>
      <div className="leading-relaxed text-steel">{children}</div>
    </div>
  );
}

export function Stat({ label, value, unit, sub, accent }: { label: string; value: string; unit?: string; sub?: ReactNode; accent?: string }) {
  return (
    <div className="min-w-0">
      <div className="label truncate">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="num text-2xl font-medium" style={accent ? { color: accent } : undefined}>{value}</span>
        {unit && <span className="truncate text-xs text-fog">{unit}</span>}
      </div>
      {sub && <div className="mt-0.5 text-[11px] text-fog">{sub}</div>}
    </div>
  );
}

export function Select({ label, value, onChange, children, className = "" }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="label mb-1 block">{label}</label>
      <select id={id} className="field" value={value} onChange={e => onChange(e.target.value)}>{children}</select>
    </div>
  );
}

export function Legend({ stops, unit, missing = true }: { stops: [number, string][]; unit: string; missing?: boolean }) {
  if (stops.length < 2) return null;
  const grad = `linear-gradient(90deg, ${stops.map(s => s[1]).join(",")})`;
  const f = (v: number) => (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + "M" : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("en-US") : v.toFixed(Math.abs(v) < 10 ? 1 : 0));
  return (
    <div className="w-56 rounded-md border border-rule-2 bg-abyss/85 p-2.5 backdrop-blur">
      <div className="mb-1 truncate text-[10px] text-fog">{unit}</div>
      <div className="h-2 rounded-sm" style={{ background: grad }} />
      <div className="num mt-1 flex justify-between text-[10px] text-steel"><span>{f(stops[0][0])}</span><span>{f(stops[stops.length - 1][0])}</span></div>
      {missing && <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-fog"><span className="h-2 w-3 rounded-sm border border-rule-2 bg-[#0f1622]" /> No data in window</div>}
    </div>
  );
}

export function ModuleLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="link text-sm">{children}</Link>;
}
