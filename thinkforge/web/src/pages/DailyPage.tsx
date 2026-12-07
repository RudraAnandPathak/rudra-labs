import { useState } from 'react';
import { Link } from 'react-router';
import { Markdown } from '../components/Markdown';
import { Difficulty, EmptyState, ErrorState, LoadingBlock, Pagination, SectionHeading, Skeleton, StatusMark } from '../components/ui';
import { countdown, fmtDay, fmtInt, fmtPct, typeLabel } from '../lib/format';
import { useApi, useDocumentMeta } from '../lib/hooks';
import type { DailyToday, Paged, ProblemSummary } from '../lib/types';

type ArchiveItem = { date: string; problem: ProblemSummary; participation: { attempts: number; correct: number } };

export function DailyPage() {
  useDocumentMeta('Daily challenge', 'One featured THINKFORGE problem every day, with an archive of previous daily challenges.');
  const today = useApi<DailyToday>('/api/daily');
  const [page, setPage] = useState(1);
  const archive = useApi<Paged<ArchiveItem>>(`/api/daily/archive?page=${page}&page_size=15`);
  const d = today.data;
  const p = d?.problem;

  return (
    <div className="wrap pb-10 pt-12">
      <h1 className="font-serif text-[2.75rem] leading-tight tracking-[-0.02em]">Daily challenge</h1>
      <p className="mt-3 max-w-2xl text-text-soft">
        A new problem is featured every day{d ? ` at ${offsetLabel(d)}` : ''}. It is chosen automatically from the archive unless the
        publisher has picked one by hand.
      </p>

      <section className="mt-10" aria-label="Today">
        {today.error ? (
          <ErrorState error={today.error} onRetry={today.reload} />
        ) : !d ? (
          <Skeleton className="h-72 w-full" />
        ) : !p ? (
          <EmptyState title="No challenge today">A daily challenge appears once at least one problem is published.</EmptyState>
        ) : (
          <div className="panel grid gap-10 p-6 md:p-10 lg:grid-cols-[minmax(0,1fr)_16rem]">
            <div className="min-w-0">
              <p className="text-sm text-text-soft">
                {fmtDay(d.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
              <Link to={`/problem/${p.number_label}`} className="group mt-5 block">
                <span className="numeral block text-[5rem] leading-[0.85] text-accent md:text-[7rem]">{p.number_label}</span>
                <span className="mt-5 block font-serif text-[2rem] leading-tight group-hover:text-accent-strong">{p.title}</span>
              </Link>
              <Markdown inline className="prose-problem mt-4 text-text-soft">
                {p.excerpt}
              </Markdown>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link to={`/problem/${p.number_label}`} className="btn btn-primary px-6 py-3 text-base">
                  {p.my_status && p.my_status !== 'unattempted' ? 'Review your answer' : 'Solve this problem'}
                </Link>
                <StatusMark status={p.my_status} />
              </div>
            </div>
            <dl className="grid grid-cols-2 content-start gap-6 border-t border-rule pt-6 lg:grid-cols-1 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <div>
                <dt className="text-[0.8125rem] text-muted">Difficulty</dt>
                <dd className="mt-2">
                  <Difficulty level={p.difficulty} size="md" />
                </dd>
              </div>
              <div>
                <dt className="text-[0.8125rem] text-muted">Field</dt>
                <dd className="mt-1">
                  {p.category.name}, {typeLabel(p.question_type).toLowerCase()}
                </dd>
              </div>
              <div>
                <dt className="text-[0.8125rem] text-muted">Attempted today</dt>
                <dd className="numeral mt-1 text-[1.75rem] leading-none">{fmtInt(d.participation?.attempts)}</dd>
              </div>
              <div>
                <dt className="text-[0.8125rem] text-muted">Solved today</dt>
                <dd className="numeral mt-1 text-[1.75rem] leading-none">{fmtInt(d.participation?.correct)}</dd>
              </div>
              <div>
                <dt className="text-[0.8125rem] text-muted">All-time success rate</dt>
                <dd className="numeral mt-1 text-[1.75rem] leading-none">{fmtPct(p.success_rate)}</dd>
              </div>
              <div>
                <dt className="text-[0.8125rem] text-muted">Next challenge in</dt>
                <dd className="figures mt-1">{countdown(d.resets_at)}</dd>
              </div>
            </dl>
          </div>
        )}
      </section>

      <section className="mt-16" aria-labelledby="previous">
        <SectionHeading id="previous" title="Previous daily challenges" />
        {archive.error ? (
          <ErrorState error={archive.error} onRetry={archive.reload} />
        ) : !archive.data ? (
          <LoadingBlock lines={6} />
        ) : archive.data.items.length === 0 ? (
          <EmptyState title="Nothing here yet">Past challenges are listed here from tomorrow onwards.</EmptyState>
        ) : (
          <>
            <ol className="divide-y divide-rule border-y border-rule">
              {archive.data.items.map((item) => (
                <li key={item.date}>
                  <Link
                    to={`/problem/${item.problem.number_label}`}
                    className="group grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-4 py-4 hover:bg-surface-hover/60 md:grid-cols-[8rem_4.5rem_minmax(0,1fr)_9rem_9rem]"
                  >
                    <span className="figures text-sm text-text-soft">
                      {fmtDay(item.date, { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                    <span className="numeral hidden text-[1.25rem] text-muted group-hover:text-accent md:block">
                      {item.problem.number_label}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-serif text-[1.125rem] group-hover:text-accent-strong">
                        <span className="numeral mr-2 text-muted md:hidden">{item.problem.number_label}</span>
                        {item.problem.title}
                      </span>
                      <StatusMark status={item.problem.my_status} />
                    </span>
                    <span className="col-start-2 md:col-start-auto">
                      <Difficulty level={item.problem.difficulty} />
                    </span>
                    <span className="figures col-start-2 text-sm text-text-soft md:col-start-auto md:text-right">
                      {item.participation.correct} of {item.participation.attempts} solved that day
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            <Pagination page={page} totalPages={archive.data.total_pages} onPage={setPage} />
          </>
        )}
      </section>
    </div>
  );
}

function offsetLabel(d: DailyToday): string {
  // Express the reset instant in the visitor's own time.
  const t = new Date(d.resets_at);
  return `${t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} your time`;
}
