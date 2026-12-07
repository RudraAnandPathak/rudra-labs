import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Difficulty, EmptyState, ErrorState, LoadingBlock, Pagination } from '../components/ui';
import { fmtDateTime, fmtPct, timeAgo, typeLabel } from '../lib/format';
import { useApi } from '../lib/hooks';
import type { AdminProblemRow, Paged, ProblemState } from '../lib/types';
import { AdminHeader } from './AdminApp';

const STATES: { value: 'all' | ProblemState; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'draft', label: 'Drafts' },
  { value: 'archived', label: 'Archived' },
];

export function StateBadge({ state, at }: { state: ProblemState; at?: string | null }) {
  const styles: Record<ProblemState, string> = {
    published: 'border-good/40 text-good',
    scheduled: 'border-accent/50 text-accent',
    draft: 'border-rule-strong text-text-soft',
    archived: 'border-rule text-muted',
  };
  const label = { published: 'Published', scheduled: 'Scheduled', draft: 'Draft', archived: 'Archived' }[state];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs ${styles[state]}`}
      title={state === 'scheduled' && at ? `Goes live ${fmtDateTime(at)}` : undefined}
    >
      {label}
    </span>
  );
}

export function ProblemsList() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const state = params.get('state') ?? 'all';
  const page = Number(params.get('page') ?? 1);

  useEffect(() => {
    const id = setTimeout(() => {
      if ((params.get('q') ?? '') === q.trim()) return;
      const next = new URLSearchParams(params);
      if (q.trim()) next.set('q', q.trim());
      else next.delete('q');
      next.delete('page');
      setParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const path = useMemo(() => {
    const p = new URLSearchParams({ state, page: String(page), page_size: '30' });
    if (params.get('q')) p.set('q', params.get('q')!);
    return `/api/admin/problems?${p}`;
  }, [params, state, page]);
  const { data, error, loading, reload } = useApi<Paged<AdminProblemRow>>(path, { admin: true });

  return (
    <>
      <AdminHeader title="Problems" description="Drafts, scheduled and published problems.">
        <Link to="/admin/problems/new" className="btn btn-primary">
          New problem
        </Link>
      </AdminHeader>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filter by state">
          {STATES.map((s) => (
            <button
              key={s.value}
              role="tab"
              aria-selected={state === s.value}
              className={`rounded-md px-3 py-1.5 text-sm ${state === s.value ? 'bg-surface text-text' : 'text-text-soft hover:text-text'}`}
              onClick={() => setParams(s.value === 'all' ? {} : { state: s.value })}
            >
              {s.label}
            </button>
          ))}
        </div>
        <input
          className="field max-w-xs"
          type="search"
          placeholder="Search title, text or number"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search problems"
        />
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <LoadingBlock lines={8} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No problems here"
          action={
            <Link className="btn btn-primary btn-sm" to="/admin/problems/new">
              Write a problem
            </Link>
          }
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="text-xs text-muted">
                <tr className="border-b border-rule">
                  <th className="py-2 font-normal">No.</th>
                  <th className="py-2 font-normal">Title</th>
                  <th className="py-2 font-normal">State</th>
                  <th className="py-2 font-normal">Difficulty</th>
                  <th className="py-2 text-right font-normal">Solved</th>
                  <th className="py-2 text-right font-normal">Updated</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id} className="border-b border-rule hover:bg-surface-hover/50">
                    <td className="numeral py-3 pr-3 text-base text-muted">{p.number_label ?? 'n/a'}</td>
                    <td className="py-3 pr-4">
                      <Link to={`/admin/problems/${p.id}`} className="font-medium hover:text-accent">
                        {p.title}
                      </Link>
                      <div className="text-xs text-muted">
                        {p.category.name}, {typeLabel(p.question_type).toLowerCase()}
                        {p.featured ? ', featured' : ''}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <StateBadge state={p.state} at={p.published_at} />
                    </td>
                    <td className="py-3 pr-4">
                      <Difficulty level={p.difficulty} />
                    </td>
                    <td className="figures py-3 text-right">
                      {p.attempts ? `${p.correct}/${p.attempts} (${fmtPct(p.success_rate)})` : 'n/a'}
                    </td>
                    <td className="py-3 text-right text-muted">{timeAgo(p.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={data.total_pages}
            onPage={(n) => {
              const next = new URLSearchParams(params);
              next.set('page', String(n));
              setParams(next);
            }}
          />
        </>
      )}
    </>
  );
}
