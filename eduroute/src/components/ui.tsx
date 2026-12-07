import { dateLabel, displayStatus } from "../lib/sourceStatus";
import { AlertTriangle, ExternalLink, Info, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useData } from "./DataContext";
import { freshness, longDate } from "../lib/format";
import { UNAVAILABLE } from "../lib/types";

/** Provenance mark: solid dot = official source, ring = reference source, dash = information unavailable. */
export function Prov({ kind }: { kind: "official" | "reference" | "unavailable" }) {
  const label = kind === "official" ? "Official source" : kind === "reference" ? "Reference source" : "Information unavailable";
  return (
    <span className="inline-flex h-4 w-4 items-center justify-center align-[-2px]" role="img" aria-label={label} title={label}>
      {kind === "official" && <span className="h-2.5 w-2.5 rounded-full bg-blue" />}
      {kind === "reference" && <span className="h-2.5 w-2.5 rounded-full border-2 border-blue bg-transparent" />}
      {kind === "unavailable" && <span className="h-0.5 w-2.5 rounded bg-faint" />}
    </span>
  );
}
export function ProvLegend() {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      <span className="inline-flex items-center gap-1"><Prov kind="official" /> Official source</span>
      <span className="inline-flex items-center gap-1"><Prov kind="reference" /> Reference source</span>
      <span className="inline-flex items-center gap-1"><Prov kind="unavailable" /> Information unavailable</span>
    </p>
  );
}
/** One fact with its provenance mark and source link. */
export function Fact({ label, value, sourceId, wide }: { label: string; value: ReactNode | null | undefined; sourceId?: string | null; wide?: boolean }) {
  const { index } = useData();
  const src = sourceId ? index.sourceById.get(sourceId) : undefined;
  const missing = value === null || value === undefined || value === "";
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="text-[.8rem] font-medium text-muted">{label}</dt>
      <dd className="mt-0.5 flex items-start gap-2 text-[.95rem]">
        <span className="mt-[3px] shrink-0"><Prov kind={missing ? "unavailable" : src?.kind ?? "reference"} /></span>
        <span className={missing ? "text-faint" : ""}>
          {missing ? UNAVAILABLE : value}
          {!missing && src && (
            <a className="ml-2 whitespace-nowrap text-xs" href={src.url} target="_blank" rel="noopener noreferrer" title={`${src.organization}: ${src.title}, verified ${longDate(src.verifiedOn)}`}>
              source<ExternalLink size={11} className="ml-0.5 inline" aria-hidden />
            </a>
          )}
        </span>
      </dd>
    </div>
  );
}
export function Freshness({ verifiedOn }: { verifiedOn: string }) {
  const f = freshness(verifiedOn);
  const cls = f.level === "fresh" ? "chip-ok" : f.level === "aging" ? "chip-warn" : "chip-bad";
  return <span className={`chip ${cls}`} title={`Verified ${longDate(verifiedOn)}`}>{f.label}</span>;
}
export function PageHeader({ title, lead, actions }: { title: string; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-[62ch]">
        <h1>{title}</h1>
        {lead && <p className="mt-2 text-[.98rem] text-muted">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-start gap-2 px-6 py-8" role="status">
      <SearchX className="text-faint" size={22} aria-hidden />
      <h3 className="text-[1.1rem]">{title}</h3>
      {children && <p className="max-w-[56ch] text-sm text-muted">{children}</p>}
      {action}
    </div>
  );
}
export function ErrorState({ title = "Something went wrong", children, onRetry }: { title?: string; children?: ReactNode; onRetry?: () => void }) {
  return (
    <div className="panel border-bad/40 bg-bad-soft px-6 py-6" role="alert">
      <div className="flex items-center gap-2 font-medium text-bad"><AlertTriangle size={18} aria-hidden />{title}</div>
      {children && <p className="mt-1 text-sm text-text">{children}</p>}
      {onRetry && <button className="btn btn-sm mt-3" onClick={onRetry}>Try again</button>}
    </div>
  );
}
export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  return (
    <p className={`flex items-start gap-2 rounded-[6px] border px-3 py-2 text-[.84rem] ${tone === "warn" ? "border-warn/30 bg-warn-soft text-warn" : "border-line bg-blue-soft/50 text-muted"}`}>
      <Info size={15} className="mt-0.5 shrink-0" aria-hidden /><span>{children}</span>
    </p>
  );
}
export function Skeleton({ className = "" }: { className?: string }) { return <div className={`animate-pulse rounded bg-line/70 ${className}`} aria-hidden />; }
export function SourceList({ ids }: { ids: string[] }) {
  const { index } = useData();
  const list = [...new Set(ids)].map((id) => index.sourceById.get(id)).filter((s): s is NonNullable<typeof s> => !!s);
  if (!list.length) return null;
  return (
    <section aria-labelledby="sources-h" className="panel">
      <div className="panel-pad border-b border-line"><h3 id="sources-h">Sources</h3><p className="mt-1 text-sm text-muted">Every figure on this page comes from one of these pages. Check the date: policies and fees change.</p></div>
      <ul>
        {list.map((s) => (
          <li key={s.id} className="rule-row flex flex-wrap items-center gap-x-3 gap-y-1">
            <Prov kind={s.kind} />
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium">{s.organization}: {s.title}<ExternalLink size={12} className="ml-1 inline" aria-hidden /></a>
            <span className="text-xs text-muted">{dateLabel(s)} {longDate(s.verifiedOn)} · {displayStatus(s)}{s.academicYear ? ` · ${s.academicYear}` : ""} · confidence {s.confidence}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
export function LinkRow({ to, title, sub, right }: { to: string; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <Link to={to} className="rule-row flex items-center justify-between gap-4">
      <span><span className="block font-medium text-ink">{title}</span>{sub && <span className="block text-sm text-muted">{sub}</span>}</span>
      {right}
    </Link>
  );
}
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex overflow-hidden rounded-[6px] border border-line-2 bg-white">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={`min-h-[36px] border-r border-line-2 px-3 text-sm last:border-r-0 ${value === o.value ? "bg-navy font-medium text-white" : "hover:bg-[#eef1f8]"}`}>{o.label}</button>
      ))}
    </div>
  );
}
