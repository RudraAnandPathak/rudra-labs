import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import type { Card } from "../lib/shared/types";
import { authorLine, fmt } from "../lib/format";
import { discColor } from "../lib/colors";
import { useCorpus } from "../lib/CorpusContext";

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <header className="mx-auto max-w-[1280px] px-5 pt-10 pb-6 md:pt-14">
      <div className="eyebrow">{eyebrow}</div>
      <h1 className="mt-2 text-4xl md:text-5xl leading-[1.05]">{title}</h1>
      {children && <div className="mt-4 max-w-3xl text-[15px] leading-relaxed text-mute">{children}</div>}
    </header>
  );
}
export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <main id="main" className={`mx-auto ${wide ? "max-w-[1600px]" : "max-w-[1280px]"} px-5 pb-20`}>{children}</main>;
}
export function Loading({ label = "Loading" }: { label?: string }) {
  return <div role="status" className="flex items-center gap-3 py-10 text-mute"><span className="h-2 w-2 rounded-full bg-violet pulse" /><span className="mono text-xs tracking-wide">{label}…</span></div>;
}
export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return <div role="alert" className="panel border-rose/40 p-4 text-sm"><div className="text-rose">{message}</div>{retry && <button className="btn mt-3" onClick={retry}>Retry</button>}</div>;
}
export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return <div className="panel p-4"><div className="eyebrow !text-mute">{label}</div><div className="mono mt-2 text-3xl text-bright">{value}</div>{note && <div className="mt-1 text-xs text-mute">{note}</div>}</div>;
}
export function Tag({ children, color }: { children: ReactNode; color?: string }) {
  return <span className="chip" style={color ? { borderColor: color + "88", color } : undefined}>{children}</span>;
}
export function SourceLine({ children }: { children: ReactNode }) { return <p className="mt-2 text-xs leading-relaxed text-dim">{children}</p>; }

export function DisciplineTag({ k }: { k: number }) {
  const c = useCorpus(); const label = c?.manifest.disciplines[k]?.label ?? "";
  return <span className="inline-flex items-center gap-1.5 text-xs text-silver"><span className="h-2 w-2 rounded-full" style={{ background: discColor(k) }} />{label}</span>;
}
const SRC = ["OpenAlex", "arXiv", "Europe PMC"], TYPE = ["Article", "Preprint", "Review"];
export const sourceName = (i: number) => SRC[i] ?? "Unknown";
export const typeName = (i: number) => TYPE[i] ?? "Article";

export function PaperMeta({ c }: { c: Card }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mute">
      <DisciplineTag k={c.k} />
      <span className="mono">{c.d.length > 4 ? c.d : c.y}</span>
      <span>{c.v || "Venue not listed"}</span>
      <span className="chip">{typeName(c.ty)}</span>
      <span className="chip">{sourceName(c.s)}</span>
      <span title="Citation count as reported by the provider. It measures attention, not quality." className="mono">{c.c === null ? "citations: n/a" : `${fmt(c.c)} citations`}</span>
    </div>
  );
}
export function PaperLink({ c, children }: { c: Card; children?: ReactNode }) {
  return <Link to={`/paper/${c.i}`} className="font-serif text-lg leading-snug text-bright hover:text-cyan2">{children ?? c.t}</Link>;
}
export function PaperCard({ c, extra }: { c: Card; extra?: ReactNode }) {
  return (
    <article className="panel p-4">
      <PaperLink c={c} />
      <div className="mt-1 text-sm text-silver">{authorLine(c.a, c.n)}</div>
      <PaperMeta c={c} />
      {extra}
    </article>
  );
}
export function Pager({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const nums = new Set([1, 2, page - 1, page, page + 1, pages - 1, pages].filter(p => p >= 1 && p <= pages));
  const list = [...nums].sort((a, b) => a - b);
  return (
    <nav aria-label="Pagination" className="mt-6 flex flex-wrap items-center gap-2">
      <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      {list.map((p, i) => <span key={p} className="flex items-center gap-2">{i > 0 && list[i - 1] !== p - 1 && <span className="text-dim">…</span>}
        <button className={`btn ${p === page ? "btn-primary" : ""}`} aria-current={p === page ? "page" : undefined} onClick={() => onPage(p)}>{p}</button></span>)}
      <button className="btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      <span className="ml-2 text-xs text-mute">Page {page} of {pages}</span>
    </nav>
  );
}
export function Callout({ title, children, tone = "info" }: { title: string; children: ReactNode; tone?: "info" | "warn" }) {
  return <div className={`rounded-xl border p-4 text-sm leading-relaxed ${tone === "warn" ? "border-amber/40 bg-amber/5" : "border-violet/30 bg-violet/5"}`}><div className={`eyebrow ${tone === "warn" ? "!text-amber" : ""}`}>{title}</div><div className="mt-1 text-silver">{children}</div></div>;
}
export function Tabs<T extends string>({ value, onChange, tabs, label }: { value: T; onChange: (v: T) => void; tabs: { id: T; label: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1 rounded-xl border border-line bg-ink p-1">
      {tabs.map(t => <button key={t.id} role="tab" aria-selected={value === t.id} className={`rounded-lg px-3 py-1.5 text-sm ${value === t.id ? "bg-violet/25 text-white" : "text-mute hover:text-bright"}`} onClick={() => onChange(t.id)}>{t.label}</button>)}
    </div>
  );
}
