import { Link } from 'react-router';
import { fmtDate, fmtPct, typeLabel } from '../lib/format';
import type { ProblemSummary } from '../lib/types';
import { Markdown } from './Markdown';
import { Difficulty, StatusMark } from './ui';

/** Archive-style rows: number, title, category, difficulty, solve rate. Collapses to stacked rows on small screens. */
export function ProblemRows({ items, showDate = true }: { items: ProblemSummary[]; showDate?: boolean }) {
  return (
    <div role="table" aria-label="Problems" className="text-[0.9375rem]">
      <div
        role="row"
        className="hidden grid-cols-[4.5rem_minmax(0,1fr)_9.5rem_8rem_7rem] gap-4 border-b border-rule pb-2 text-xs text-muted md:grid"
      >
        <span role="columnheader">Number</span>
        <span role="columnheader">Problem</span>
        <span role="columnheader">Difficulty</span>
        <span role="columnheader" className="text-right">
          Solved by
        </span>
        <span role="columnheader" className="text-right">
          {showDate ? 'Published' : 'Type'}
        </span>
      </div>
      {items.map((p) => (
        <Link
          role="row"
          key={p.number}
          to={`/problem/${p.number_label}`}
          className="group grid grid-cols-[3.75rem_minmax(0,1fr)] gap-x-4 gap-y-1.5 border-b border-rule py-4 transition-colors hover:bg-surface-hover/60 md:grid-cols-[4.5rem_minmax(0,1fr)_9.5rem_8rem_7rem] md:items-center md:gap-4"
        >
          <span role="cell" className="numeral row-span-2 pt-0.5 text-[1.35rem] text-muted group-hover:text-accent md:row-span-1 md:pt-0">
            {p.number_label}
          </span>
          <span role="cell" className="min-w-0">
            <span className="block font-serif text-[1.125rem] leading-snug text-text group-hover:text-accent-strong">{p.title}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-muted">
              <span>{p.category.name}</span>
              <span className="md:hidden">{typeLabel(p.question_type)}</span>
              <StatusMark status={p.my_status} />
            </span>
          </span>
          <span role="cell" className="col-start-2 flex flex-wrap items-center gap-x-4 gap-y-1 md:col-start-auto md:block">
            <Difficulty level={p.difficulty} />
            <span className="figures text-[0.8125rem] text-text-soft md:hidden">
              {p.attempts ? `${fmtPct(p.success_rate)} solved of ${p.attempts}` : 'No attempts yet'}
            </span>
          </span>
          <span role="cell" className="figures hidden text-right text-text-soft md:block">
            {p.attempts ? (
              <>
                {p.correct}
                <span className="text-muted"> / {p.attempts}</span>
              </>
            ) : (
              <span className="text-muted">None yet</span>
            )}
          </span>
          <span role="cell" className="figures hidden text-right text-[0.8125rem] text-muted md:block">
            {showDate ? fmtDate(p.published_at, { day: 'numeric', month: 'short', year: '2-digit' }) : typeLabel(p.question_type)}
          </span>
        </Link>
      ))}
    </div>
  );
}

/** A featured problem: number set large, excerpt with mathematics, meta beneath. */
export function ProblemCard({ p }: { p: ProblemSummary }) {
  return (
    <Link
      to={`/problem/${p.number_label}`}
      className="group flex h-full flex-col rounded-[10px] border border-rule bg-surface p-6 transition-colors hover:border-rule-strong hover:bg-surface-hover"
    >
      <div className="flex items-start justify-between gap-4">
        <span className="numeral text-[2.5rem] leading-none text-accent">{p.number_label}</span>
        <Difficulty level={p.difficulty} />
      </div>
      <h3 className="mt-5 font-serif text-[1.375rem] leading-snug text-text">{p.title}</h3>
      <Markdown inline className="prose-problem prose-compact mt-2 line-clamp-3 text-text-soft">
        {p.excerpt}
      </Markdown>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5 text-[0.8125rem] text-muted">
        <span>{p.category.name}</span>
        <span className="figures">{p.attempts ? `${fmtPct(p.success_rate)} solved` : 'Unsolved so far'}</span>
      </div>
    </Link>
  );
}
