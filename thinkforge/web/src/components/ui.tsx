import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { ApiError } from '../lib/api';
import { fmtPct } from '../lib/format';

const LABELS = ['', 'Foundational', 'Intermediate', 'Advanced', 'Expert', 'Formidable'];

/** Five ascending bars; filled bars = difficulty level. Label always present, so never colour-only. */
export function Difficulty({ level, showLabel = true, size = 'sm' }: { level: number; showLabel?: boolean; size?: 'sm' | 'md' }) {
  const h = size === 'md' ? [6, 9, 12, 15, 18] : [5, 7, 9, 11, 13];
  return (
    <span className="inline-flex items-center gap-2" title={`Difficulty ${level} of 5: ${LABELS[level]}`}>
      <span className="inline-flex items-end gap-[2px]" aria-hidden="true">
        {h.map((height, i) => (
          <span key={i} className={`w-[3px] rounded-[1px] ${i < level ? 'bg-accent' : 'bg-rule-strong'}`} style={{ height }} />
        ))}
      </span>
      {showLabel ? (
        <span className="text-[0.8125rem] text-text-soft">{LABELS[level]}</span>
      ) : (
        <span className="sr-only">{LABELS[level]}</span>
      )}
    </span>
  );
}

export function StatusMark({ status }: { status?: 'solved' | 'incorrect' | 'unattempted' }) {
  if (!status || status === 'unattempted') return null;
  return status === 'solved' ? (
    <span className="inline-flex items-center gap-1 text-[0.8125rem] text-good">
      <CheckIcon /> Solved
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[0.8125rem] text-bad">
      <CrossIcon /> Missed
    </span>
  );
}

export function CheckIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 8.5l3.2 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CrossIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
    </svg>
  );
}

export function SuccessRate({ rate, attempts }: { rate: number | null; attempts: number }) {
  if (!attempts) return <span className="text-muted">No attempts yet</span>;
  return (
    <span className="figures">
      {fmtPct(rate)} <span className="text-muted">of {attempts}</span>
    </span>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function LoadingBlock({ lines = 3, label = 'Loading' }: { lines?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={`h-5 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  title = 'This could not be loaded',
}: {
  error: ApiError | Error;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <div role="alert" className="panel px-6 py-8 text-center">
      <p className="font-serif text-xl">{title}</p>
      <p className="mt-2 text-sm text-text-soft">{error.message}</p>
      {onRetry ? (
        <button className="btn btn-secondary btn-sm mt-5" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-[10px] border border-dashed border-rule-strong px-6 py-12 text-center">
      <p className="font-serif text-xl">{title}</p>
      {children ? <div className="mx-auto mt-2 max-w-md text-sm text-text-soft">{children}</div> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function SectionHeading({ title, aside, id }: { title: string; aside?: ReactNode; id?: string }) {
  return (
    <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-rule pb-3">
      <h2 id={id} className="font-serif text-[1.625rem] font-medium leading-tight tracking-[-0.01em]">
        {title}
      </h2>
      {aside ? <div className="shrink-0 text-sm">{aside}</div> : null}
    </div>
  );
}

export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="text-accent underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}

export function Pagination({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="mt-8 flex items-center justify-between gap-3 text-sm" aria-label="Pagination">
      <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span className="figures text-text-soft">
        Page {page} of {totalPages}
      </span>
      <button className="btn btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}

export function Stat({ value, label, hint }: { value: ReactNode; label: string; hint?: string }) {
  return (
    <div>
      <div className="numeral text-[2rem] leading-none text-text">{value}</div>
      <div className="mt-2 text-[0.8125rem] text-text-soft">{label}</div>
      {hint ? <div className="text-xs text-muted">{hint}</div> : null}
    </div>
  );
}
