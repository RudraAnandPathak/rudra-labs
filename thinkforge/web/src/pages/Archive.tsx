import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ProblemRows } from '../components/ProblemList';
import { EmptyState, ErrorState, LoadingBlock, Pagination } from '../components/ui';
import { fmtInt } from '../lib/format';
import { useApi, useDocumentMeta } from '../lib/hooks';
import { useIdentity } from '../lib/identity';
import type { Meta, Paged, ProblemSummary } from '../lib/types';

const SORTS = [
  ['newest', 'Newest first'],
  ['oldest', 'Oldest first'],
  ['number', 'By number'],
  ['difficulty', 'Hardest first'],
  ['least_solved', 'Lowest success rate'],
  ['most_solved', 'Most solved'],
  ['most_attempted', 'Most attempted'],
] as const;

const FILTER_KEYS = ['q', 'category', 'difficulty', 'type', 'from', 'to', 'progress'] as const;

export function Archive() {
  useDocumentMeta('Problem archive', 'Search and filter every published THINKFORGE problem by field, difficulty, type and date.');
  const [params, setParams] = useSearchParams();
  const { hasIdentity } = useIdentity();
  const meta = useApi<Meta>('/api/meta');
  const [q, setQ] = useState(params.get('q') ?? '');

  // Debounce the search box into the URL.
  useEffect(() => {
    const id = window.setTimeout(() => {
      if ((params.get('q') ?? '') !== q.trim()) update({ q: q.trim() || null });
    }, 300);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  function update(patch: Record<string, string | null>, resetPage = true) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    if (resetPage) next.delete('page');
    setParams(next, { replace: true });
  }

  const apiPath = useMemo(() => {
    const p = new URLSearchParams();
    for (const k of [...FILTER_KEYS, 'sort', 'page']) {
      const v = params.get(k);
      if (v) p.set(k, v);
    }
    p.set('page_size', '25');
    return `/api/problems?${p.toString()}`;
  }, [params]);
  const list = useApi<Paged<ProblemSummary>>(apiPath);

  const difficulties = (params.get('difficulty') ?? '').split(',').filter(Boolean).map(Number);
  const toggleDifficulty = (d: number) => {
    const set = new Set(difficulties);
    if (set.has(d)) set.delete(d);
    else set.add(d);
    update({ difficulty: [...set].sort().join(',') || null });
  };
  const activeFilters = FILTER_KEYS.filter((k) => params.get(k)).length;
  const page = Number(params.get('page') ?? 1);

  return (
    <div className="wrap pb-10 pt-12">
      <header className="max-w-3xl">
        <h1 className="font-serif text-[2.75rem] leading-tight tracking-[-0.02em]">Problem archive</h1>
        <p className="mt-3 text-text-soft">Every problem keeps its number for good. Search by title, statement or number (try “#12”).</p>
      </header>

      <section aria-label="Search and filters" className="mt-10 space-y-5">
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            Search problems
          </label>
          <svg
            viewBox="0 0 20 20"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="M13 13l4 4" strokeLinecap="round" />
          </svg>
          <input
            id="search"
            type="search"
            className="field py-3 pl-10 text-base"
            placeholder="Search problems"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoComplete="off"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1fr]">
          <div>
            <label className="label" htmlFor="f-category">
              Field
            </label>
            <select
              id="f-category"
              className="field"
              value={params.get('category') ?? ''}
              onChange={(e) => update({ category: e.target.value || null })}
            >
              <option value="">All fields</option>
              {meta.data?.categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name} ({c.problems})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-type">
              Question type
            </label>
            <select
              id="f-type"
              className="field"
              value={params.get('type') ?? ''}
              onChange={(e) => update({ type: e.target.value || null })}
            >
              <option value="">Any type</option>
              <option value="mcq">Multiple choice</option>
              <option value="numerical">Numerical</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-from">
              Published from
            </label>
            <input
              id="f-from"
              type="date"
              className="field"
              value={params.get('from') ?? ''}
              onChange={(e) => update({ from: e.target.value || null })}
            />
          </div>
          <div>
            <label className="label" htmlFor="f-to">
              Published to
            </label>
            <input
              id="f-to"
              type="date"
              className="field"
              value={params.get('to') ?? ''}
              onChange={(e) => update({ to: e.target.value || null })}
            />
          </div>
          <div>
            <label className="label" htmlFor="f-progress">
              Your progress
            </label>
            <select
              id="f-progress"
              className="field"
              value={params.get('progress') ?? ''}
              onChange={(e) => update({ progress: e.target.value || null })}
              aria-describedby={hasIdentity ? undefined : 'progress-hint'}
            >
              <option value="">Everything</option>
              <option value="unattempted">Not attempted</option>
              <option value="solved">Solved</option>
              <option value="incorrect">Missed</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <fieldset className="flex flex-wrap items-center gap-2">
            <legend className="sr-only">Difficulty</legend>
            <span className="mr-1 text-[0.8125rem] text-text-soft">Difficulty</span>
            {(meta.data?.difficulties ?? []).map((d) => {
              const on = difficulties.includes(d.level);
              return (
                <button
                  key={d.level}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleDifficulty(d.level)}
                  className={`rounded-full border px-3 py-1 text-[0.8125rem] transition-colors ${
                    on ? 'border-accent bg-accent-wash text-text' : 'border-rule-strong text-text-soft hover:border-muted hover:text-text'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </fieldset>
          <div className="flex items-center gap-3">
            {activeFilters > 0 && (
              <button
                className="btn btn-quiet btn-sm"
                onClick={() => {
                  setQ('');
                  setParams(params.get('sort') ? { sort: params.get('sort')! } : {}, { replace: true });
                }}
              >
                Clear filters
              </button>
            )}
            <label className="sr-only" htmlFor="f-sort">
              Sort
            </label>
            <select
              id="f-sort"
              className="field w-auto"
              value={params.get('sort') ?? 'newest'}
              onChange={(e) => update({ sort: e.target.value })}
            >
              {SORTS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>
        {!hasIdentity && (
          <p id="progress-hint" className="text-xs text-muted">
            Progress filters start working after your first answer from this browser.
          </p>
        )}
      </section>

      <section className="mt-8" aria-live="polite" aria-busy={list.loading}>
        {list.error ? (
          <ErrorState error={list.error} onRetry={list.reload} />
        ) : list.loading && !list.data ? (
          <LoadingBlock lines={8} label="Loading problems" />
        ) : list.data && list.data.items.length === 0 ? (
          <EmptyState
            title={activeFilters ? 'No problems match these filters' : 'No problems published yet'}
            action={
              activeFilters ? (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setQ('');
                    setParams({}, { replace: true });
                  }}
                >
                  Clear filters
                </button>
              ) : undefined
            }
          >
            {activeFilters ? 'Try a broader search or remove a filter.' : 'Check back soon.'}
          </EmptyState>
        ) : list.data ? (
          <div className={list.loading ? 'opacity-60 transition-opacity' : ''}>
            <p className="figures mb-3 text-sm text-muted">
              {fmtInt(list.data.total)} {list.data.total === 1 ? 'problem' : 'problems'}
            </p>
            <ProblemRows items={list.data.items} />
            <Pagination page={page} totalPages={list.data.total_pages} onPage={(p) => update({ page: String(p) }, false)} />
          </div>
        ) : null}
      </section>
    </div>
  );
}
