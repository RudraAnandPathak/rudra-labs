import { Fragment, type ReactNode, useId, useState } from 'react';
import type { Prov } from '../lib/types';
import { fmtDate, hostOf } from '../lib/format';
import { ConfidenceBadge, VerificationBadge } from './Badges';

export function PageHeader({ eyebrow, title, children, right }: { eyebrow?: string; title: string; children?: ReactNode; right?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl">
        {eyebrow && <p className="label mb-2 text-cy">{eyebrow}</p>}
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{title}</h1>
        {children && <div className="mt-3 text-[15px] leading-7 text-ink-mute">{children}</div>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </header>
  );
}

export function Panel({ title, sub, right, children, className = '' }: { title?: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel panel-pad ${className}`}>
      {(title || right) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {sub && <p className="mt-1 text-[13px] leading-5 text-ink-mute">{sub}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, tone = 'cy' }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'cy' | 'rd' | 'bl' | 'amber' | 'grn' }) {
  const c = { cy: 'text-cy', rd: 'text-rd-soft', bl: 'text-bl-soft', amber: 'text-amber', grn: 'text-grn' }[tone];
  return (
    <div className="panel panel-pad">
      <p className="label">{label}</p>
      <p className={`mt-2 font-display text-3xl font-bold tabular-nums ${c}`}>{value}</p>
      {sub && <p className="mt-1 text-xs leading-5 text-ink-mute">{sub}</p>}
    </div>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-10 text-sm text-ink-mute">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-cy/30 border-t-cy" aria-hidden />
      {label}…
    </div>
  );
}

export function ErrorState({ message, onRetry, title = 'This could not be loaded' }: { message: string; onRetry?: () => void; title?: string }) {
  return (
    <div role="alert" className="rounded-xl border border-rd/40 bg-rd/10 p-4 text-sm">
      <p className="font-semibold text-rd-soft">{title}</p>
      <p className="mt-1 text-soft">{message}</p>
      {onRetry && <button className="btn btn-sm mt-3" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'bad'; title?: string; children: ReactNode }) {
  const c = { info: 'border-cy/30 bg-cy/5', warn: 'border-amber/40 bg-amber/5', bad: 'border-rd/40 bg-rd/10' }[tone];
  return (
    <div role={tone === 'info' ? 'note' : 'alert'} className={`rounded-xl border p-3.5 text-[13px] leading-6 ${c}`}>
      {title && <p className="mb-0.5 font-semibold text-white">{title}</p>}
      <div className="text-soft">{children}</div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-ink-line p-8 text-center text-sm text-ink-mute">{children}</div>;
}

export function Pagination({ page, pages, onPage, total, size }: { page: number; pages: number; onPage: (p: number) => void; total: number; size: number }) {
  if (pages <= 1) return <p className="mt-3 text-xs text-ink-mute">{total.toLocaleString('en-IN')} result{total === 1 ? '' : 's'}</p>;
  const from = (page - 1) * size + 1, to = Math.min(total, page * size);
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-ink-mute">Showing {from.toLocaleString('en-IN')}–{to.toLocaleString('en-IN')} of {total.toLocaleString('en-IN')}</p>
      <div className="flex items-center gap-2">
        <button className="btn btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">Previous</button>
        <span className="px-2 font-mono text-xs text-ink-mute" aria-live="polite">Page {page} of {pages}</span>
        <button className="btn btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">Next</button>
      </div>
    </nav>
  );
}

export function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="label mb-1.5 block">{label}</label>
      {children(id)}
    </div>
  );
}

export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <Field label={label}>
      {(id) => (
        <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )}
    </Field>
  );
}

export function SearchInput({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <Field label={label}>
      {(id) => <input id={id} type="search" className="input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} autoComplete="off" spellCheck={false} />}
    </Field>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border border-ink-line bg-ink-900 px-3 text-sm text-white" title={hint}>
      <input type="checkbox" className="h-4 w-4 accent-cyan-400" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="scroll-thin flex gap-1 overflow-x-auto rounded-lg border border-ink-line bg-ink-900 p-1">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={`min-h-[40px] shrink-0 rounded-md px-3.5 text-sm font-medium transition ${value === t.id ? 'bg-cy/15 text-cy-soft' : 'text-ink-mute hover:text-white'}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Disclosure({ summary, children, defaultOpen = false }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-lg border border-ink-line bg-ink-900/60">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 px-3.5 text-sm font-medium text-white">
        <span>{summary}</span>
        <span aria-hidden className="text-ink-mute transition group-open:rotate-180">▾</span>
      </summary>
      <div className="border-t border-ink-line px-3.5 py-3 text-sm">{children}</div>
    </details>
  );
}

/** "Source: X · retrieved 24 Nov 2026". Sits under every chart and table. */
export function SourceNote({ source, url, retrieved, note }: { source: string; url?: string | null; retrieved?: string; note?: ReactNode }) {
  return (
    <p className="mt-3 text-[11.5px] leading-5 text-ink-mute">
      <span className="label !text-[10px]">Source</span>{' '}
      {url ? <a className="link" href={url} target="_blank" rel="noreferrer noopener">{source}</a> : source}
      {retrieved && <> · retrieved {fmtDate(retrieved)}</>}
      {note && <> · {note}</>}
    </p>
  );
}

/** The six provenance fields for one record. Compact by default, full on request. */
export function Provenance({ rec, extra }: { rec: Prov; extra?: { label: string; value: ReactNode }[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <VerificationBadge v={rec.verification} />
        <ConfidenceBadge c={rec.confidence} />
        <button className="font-mono text-[11px] text-ink-mute underline decoration-dotted underline-offset-2 hover:text-white" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {open ? 'hide provenance' : 'provenance'}
        </button>
      </div>
      {open && (
        <dl id={id} className="mt-2 grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 rounded-lg border border-ink-line bg-ink-900 p-3 font-mono text-[11.5px]">
          <dt className="text-ink-mute">Original source</dt><dd className="text-white">{rec.source}</dd>
          <dt className="text-ink-mute">Source URL</dt><dd className="break-all"><a className="link" href={rec.url} target="_blank" rel="noreferrer noopener">{rec.url}</a></dd>
          <dt className="text-ink-mute">Published</dt><dd className="text-white">{rec.published ? fmtDate(rec.published) : 'not stated by the source'}</dd>
          <dt className="text-ink-mute">Retrieved</dt><dd className="text-white">{fmtDate(rec.retrieved)}</dd>
          <dt className="text-ink-mute">Verification</dt><dd className="text-white">{rec.verification}</dd>
          <dt className="text-ink-mute">Confidence</dt><dd className="text-white">{rec.confidence}</dd>
          {extra?.map((e) => (<Fragment key={e.label}><dt className="text-ink-mute">{e.label}</dt><dd className="text-white">{e.value}</dd></Fragment>))}
        </dl>
      )}
    </div>
  );
}

export function ExtLink({ href, children }: { href: string; children?: ReactNode }) {
  return <a className="link break-words" href={href} target="_blank" rel="noreferrer noopener">{children ?? hostOf(href)}<span className="sr-only"> (opens in a new tab)</span> <span aria-hidden className="text-[10px]">↗</span></a>;
}
