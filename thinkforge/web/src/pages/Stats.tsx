import { Link } from 'react-router';
import { ActivityChart, HBars } from '../components/Charts';
import { EmptyState, ErrorState, LoadingBlock, SectionHeading } from '../components/ui';
import { fmtInt, fmtPct, timeAgo, typeLabel } from '../lib/format';
import { useApi, useDocumentMeta } from '../lib/hooks';
import type { ProblemSummary, StatsData } from '../lib/types';

function RankedList({ items, metric }: { items: ProblemSummary[]; metric: (p: ProblemSummary) => string }) {
  if (!items.length) return <p className="text-sm text-muted">Not enough answers yet.</p>;
  return (
    <ol className="divide-y divide-rule border-y border-rule">
      {items.map((p) => (
        <li key={p.number}>
          <Link to={`/problem/${p.number_label}`} className="group flex items-baseline gap-4 py-3">
            <span className="numeral w-14 shrink-0 text-[1.125rem] text-muted group-hover:text-accent">{p.number_label}</span>
            <span className="min-w-0 flex-1 truncate font-serif text-[1.0625rem] group-hover:text-accent-strong">{p.title}</span>
            <span className="figures shrink-0 text-sm text-text-soft">{metric(p)}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export function Stats() {
  useDocumentMeta(
    'Statistics',
    'Live THINKFORGE statistics: submissions, success rates, the hardest problems and the most popular fields.',
  );
  const { data, error, loading, reload } = useApi<StatsData>('/api/stats');

  if (error)
    return (
      <div className="wrap py-16">
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  if (loading || !data)
    return (
      <div className="wrap py-16">
        <LoadingBlock lines={10} label="Loading statistics" />
      </div>
    );

  const t = data.totals;
  const cats = [...data.categories].sort((a, b) => b.attempts - a.attempts);

  return (
    <div className="wrap pb-10 pt-12">
      <h1 className="font-serif text-[2.75rem] leading-tight tracking-[-0.02em]">Statistics</h1>
      <p className="mt-3 max-w-2xl text-text-soft">Computed live from every recorded answer.</p>

      <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-8 border-y border-rule py-8 md:grid-cols-5">
        {[
          ['Published problems', fmtInt(t.problems)],
          ['Answers submitted', fmtInt(t.submissions)],
          ['Correct answers', fmtInt(t.correct)],
          ['Overall success rate', fmtPct(t.success_rate, 1)],
          ['Participants', fmtInt(t.participants)],
        ].map(([k, v]) => (
          <div key={k}>
            <dd className="numeral text-[2.5rem] leading-none">{v}</dd>
            <dt className="mt-2 text-[0.8125rem] text-muted">{k}</dt>
          </div>
        ))}
      </dl>

      <section className="mt-14" aria-labelledby="activity">
        <SectionHeading id="activity" title="Activity" />
        <ActivityChart data={data.activity} height={240} caption="Answers per day, last 30 days (UTC)" />
      </section>

      <div className="mt-14 grid gap-14 lg:grid-cols-2">
        <section aria-labelledby="fields">
          <SectionHeading id="fields" title="Most popular fields" />
          {cats.some((c) => c.attempts > 0) ? (
            <HBars
              caption="Answers submitted per field"
              rows={cats.map((c) => ({
                key: c.slug,
                label: c.name,
                value: c.attempts,
                note: c.success_rate === null ? undefined : `${fmtPct(c.success_rate)} correct`,
                tooltip: `${c.name}: ${c.problems} problems, ${c.attempts} answers, ${fmtPct(c.success_rate)} correct`,
              }))}
            />
          ) : (
            <EmptyState title="No answers yet" />
          )}
        </section>
        <section aria-labelledby="difficulty">
          <SectionHeading id="difficulty" title="Difficulty distribution" />
          <HBars
            caption="Published problems per difficulty level"
            rows={data.difficulty.map((d) => ({
              key: String(d.level),
              label: d.label,
              value: d.problems,
              note: d.attempts ? `${fmtPct(d.success_rate)} solved` : undefined,
              tooltip: `${d.label}: ${d.attempts} answers, ${fmtPct(d.success_rate)} correct`,
            }))}
          />
          <div className="mt-8 grid grid-cols-2 gap-6 border-t border-rule pt-6">
            {data.question_types.map((q) => (
              <div key={q.question_type}>
                <p className="text-sm text-text-soft">{typeLabel(q.question_type)}</p>
                <p className="numeral mt-1 text-[1.75rem] leading-none">{fmtPct(q.success_rate)}</p>
                <p className="figures mt-1.5 text-xs text-muted">
                  {fmtInt(q.problems)} problems, {fmtInt(q.attempts)} answers
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-14 grid gap-14 lg:grid-cols-2">
        <section aria-labelledby="most-attempted">
          <SectionHeading id="most-attempted" title="Most attempted" />
          <RankedList items={data.most_attempted} metric={(p) => `${fmtInt(p.attempts)} answers`} />
        </section>
        <section aria-labelledby="hardest">
          <SectionHeading
            id="hardest"
            title="Most difficult"
            aside={<span className="text-xs text-muted">Min. {data.min_attempts_for_ranking} answers</span>}
          />
          <RankedList items={data.most_difficult} metric={(p) => `${fmtPct(p.success_rate)} solved`} />
        </section>
      </div>

      <section className="mt-14" aria-labelledby="recent">
        <SectionHeading id="recent" title="Recent activity" />
        {data.recent_activity.length === 0 ? (
          <p className="text-sm text-muted">No answers yet.</p>
        ) : (
          <ul className="divide-y divide-rule border-y border-rule text-sm">
            {data.recent_activity.map((a, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3">
                <span className={a.is_correct ? 'text-good' : 'text-bad'}>{a.is_correct ? 'Solved' : 'Missed'}</span>
                <Link to={`/problem/${String(a.number).padStart(4, '0')}`} className="min-w-0 flex-1 truncate hover:text-accent">
                  <span className="numeral mr-2 text-muted">{String(a.number).padStart(4, '0')}</span>
                  <span className="font-serif text-[1.0625rem]">{a.title}</span>
                </Link>
                <span className="text-text-soft">{a.handle ?? 'Anonymous'}</span>
                <span className="figures w-20 text-right text-muted">{timeAgo(a.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
