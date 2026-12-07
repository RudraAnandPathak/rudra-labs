import { Link } from 'react-router';
import { ActivityChart } from '../components/Charts';
import { Markdown } from '../components/Markdown';
import { ProblemCard, ProblemRows } from '../components/ProblemList';
import { Difficulty, EmptyState, ErrorState, Skeleton, SectionHeading, StatusMark, TextLink } from '../components/ui';
import { countdown, fmtDay, fmtInt, fmtPct, typeLabel } from '../lib/format';
import { useApi, useDocumentMeta } from '../lib/hooks';
import type { DailyToday, HomeData } from '../lib/types';

function DailyPanel({ daily }: { daily: DailyToday }) {
  const p = daily.problem;
  return (
    <section aria-labelledby="daily-heading" className="panel relative overflow-hidden p-6 md:p-8">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="daily-heading" className="text-sm text-text-soft">
          Daily challenge, {fmtDay(daily.date, { weekday: 'long', day: 'numeric', month: 'long' })}
        </h2>
        <span className="figures text-xs text-muted">Next in {countdown(daily.resets_at)}</span>
      </div>
      {p ? (
        <>
          <Link to={`/problem/${p.number_label}`} className="group mt-6 block">
            <span className="numeral block text-[4.5rem] leading-[0.9] text-accent md:text-[5.5rem]">{p.number_label}</span>
            <span className="mt-4 block font-serif text-[1.75rem] leading-tight text-text group-hover:text-accent-strong">{p.title}</span>
          </Link>
          <Markdown inline className="prose-problem prose-compact mt-3 text-text-soft">
            {p.excerpt}
          </Markdown>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-text-soft">
            <Difficulty level={p.difficulty} size="md" />
            <span>{p.category.name}</span>
            <span>{typeLabel(p.question_type)}</span>
            <StatusMark status={p.my_status} />
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-5">
            <span className="figures text-sm text-text-soft">
              {daily.participation?.attempts
                ? `${fmtInt(daily.participation.attempts)} attempted today, ${fmtInt(daily.participation.correct)} solved`
                : 'Nobody has attempted it today yet'}
            </span>
            <Link to={`/problem/${p.number_label}`} className="btn btn-primary">
              {p.my_status && p.my_status !== 'unattempted' ? 'Review your answer' : 'Attempt today’s challenge'}
            </Link>
          </div>
        </>
      ) : (
        <p className="mt-6 text-text-soft">The first daily challenge appears as soon as a problem is published.</p>
      )}
    </section>
  );
}

function HomeSkeleton() {
  return (
    <div className="wrap grid gap-10 py-16 lg:grid-cols-[1fr_1.05fr]">
      <div className="space-y-5">
        <Skeleton className="h-16 w-4/5" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-3/4" />
      </div>
      <Skeleton className="h-80 w-full" />
    </div>
  );
}

export function Home() {
  useDocumentMeta(
    '',
    'THINKFORGE is an open archive of numbered problems in mathematics, physics and computation, with server-checked answers and full solutions.',
  );
  const { data, error, loading, reload } = useApi<HomeData>('/api/home');

  if (loading && !data) return <HomeSkeleton />;
  if (error || !data) {
    return (
      <div className="wrap py-16">
        <ErrorState error={error ?? new Error('No data')} onRetry={reload} />
      </div>
    );
  }

  const t = data.totals;
  return (
    <>
      {data.settings.site_announcement ? (
        <div className="border-b border-rule bg-accent-wash">
          <p className="wrap py-2.5 text-sm text-text">{data.settings.site_announcement}</p>
        </div>
      ) : null}

      <section className="wrap grid items-start gap-12 pb-16 pt-14 md:pt-20 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <div className="lg:pt-6">
          <h1 className="font-serif text-[3rem] font-normal leading-[1.02] tracking-[-0.025em] text-text sm:text-[4rem] lg:text-[4.75rem]">
            Think.
            <br />
            Solve.
            <br />
            Discover.
          </h1>
          <p className="mt-8 max-w-[34rem] text-[1.125rem] leading-relaxed text-text-soft">
            A numbered archive of problems in mathematics, physics and computation. Each has a single answer, checked on the server. Commit
            to yours and the full solution opens.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link to="/problems" className="btn btn-primary px-6 py-3 text-base">
              Explore problems
            </Link>
            <Link to="/daily" className="btn btn-secondary px-6 py-3 text-base">
              Today’s challenge
            </Link>
          </div>
          <dl className="mt-14 grid max-w-md grid-cols-3 gap-6 border-t border-rule pt-6">
            {[
              ['Problems published', t.problems],
              ['Answers submitted', t.submissions],
              ['Correct solutions', t.correct],
            ].map(([label, value]) => (
              <div key={label as string}>
                <dd className="numeral text-[1.875rem] leading-none text-text">{fmtInt(value as number)}</dd>
                <dt className="mt-2 text-[0.8125rem] leading-snug text-muted">{label}</dt>
              </div>
            ))}
          </dl>
        </div>
        <DailyPanel daily={data.daily} />
      </section>

      <section className="wrap py-10" aria-labelledby="recent">
        <SectionHeading id="recent" title="Recently published" aside={<TextLink to="/problems">Full archive</TextLink>} />
        {data.recent.length ? (
          <ProblemRows items={data.recent} />
        ) : (
          <EmptyState title="No problems yet">The archive opens with the first published problem.</EmptyState>
        )}
      </section>

      {data.featured.length > 0 && (
        <section className="wrap py-10" aria-labelledby="featured">
          <SectionHeading
            id="featured"
            title="Featured advanced problems"
            aside={<TextLink to="/problems?difficulty=3,4,5&sort=difficulty">More hard problems</TextLink>}
          />
          <div className="grid gap-5 md:grid-cols-2">
            {data.featured.map((p) => (
              <ProblemCard key={p.number} p={p} />
            ))}
          </div>
        </section>
      )}

      <section className="wrap py-10" aria-labelledby="categories">
        <SectionHeading id="categories" title="Fields" />
        <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {data.categories.map((c) => (
            <li key={c.slug} className="border-b border-rule">
              <Link to={`/problems?category=${c.slug}`} className="group flex items-baseline justify-between gap-4 py-4">
                <span>
                  <span className="block font-serif text-[1.1875rem] text-text group-hover:text-accent-strong">{c.name}</span>
                  <span className="mt-0.5 block text-[0.8125rem] text-muted">{c.description}</span>
                </span>
                <span className="figures shrink-0 text-sm text-text-soft">{fmtInt(c.problems)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap py-10" aria-labelledby="platform">
        <SectionHeading id="platform" title="Platform activity" aside={<TextLink to="/stats">All statistics</TextLink>} />
        <div className="grid gap-10 lg:grid-cols-[2fr_1fr]">
          <ActivityChart data={data.activity} caption="Answers submitted per day, last 30 days" />
          <dl className="grid grid-cols-2 content-start gap-x-6 gap-y-8">
            <div>
              <dd className="numeral text-[2rem] leading-none">{fmtPct(t.success_rate)}</dd>
              <dt className="mt-2 text-[0.8125rem] text-muted">Overall success rate</dt>
            </div>
            <div>
              <dd className="numeral text-[2rem] leading-none">{fmtInt(t.participants)}</dd>
              <dt className="mt-2 text-[0.8125rem] text-muted">Participants</dt>
            </div>
            <div>
              <dd className="numeral text-[2rem] leading-none">{fmtInt(data.categories.filter((c) => c.problems > 0).length)}</dd>
              <dt className="mt-2 text-[0.8125rem] text-muted">Active fields</dt>
            </div>
            <div>
              <dd className="numeral text-[2rem] leading-none">{fmtInt(data.activity.reduce((s, d) => s + d.attempts, 0))}</dd>
              <dt className="mt-2 text-[0.8125rem] text-muted">Answers in 30 days</dt>
            </div>
          </dl>
        </div>
      </section>
    </>
  );
}
