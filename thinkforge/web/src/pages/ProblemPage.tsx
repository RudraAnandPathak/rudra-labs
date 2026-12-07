import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { AnswerPanel } from '../components/AnswerPanel';
import { ActivityChart, HBars, OutcomeBar } from '../components/Charts';
import { Markdown } from '../components/Markdown';
import { ProblemCard } from '../components/ProblemList';
import { CheckIcon, CrossIcon, Difficulty, ErrorState, LoadingBlock, Skeleton } from '../components/ui';
import { assetUrl } from '../lib/api';
import { fmtDate, fmtInt, fmtPct, typeLabel } from '../lib/format';
import { useApi, useDocumentMeta } from '../lib/hooks';
import type { ProblemResponse, ProblemStats, Reveal } from '../lib/types';
import { NotFound } from './NotFound';

function fillTimeline(t: ProblemStats['timeline']) {
  const map = new Map(t.map((d) => [d.day, d]));
  const out = [];
  for (let i = 29; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    out.push(map.get(day) ?? { day, attempts: 0, correct: 0 });
  }
  return out;
}

function RevealSection({ reveal, options }: { reveal: Reveal; options: { key: string; text: string }[] | null }) {
  const ok = reveal.result.is_correct;
  const ca = reveal.correct_answer;
  const total = reveal.answer_distribution.reduce((s, d) => s + d.count, 0);
  return (
    <section aria-labelledby="result-heading" className="reveal-in mt-10 space-y-10">
      <div className={`rounded-[10px] border p-6 md:p-7 ${ok ? 'border-good/50 bg-good-wash' : 'border-bad/40 bg-bad-wash'}`}>
        <h2 id="result-heading" className={`flex items-center gap-2.5 font-serif text-[1.75rem] ${ok ? 'text-good' : 'text-bad'}`}>
          {ok ? <CheckIcon className="h-6 w-6" /> : <CrossIcon className="h-6 w-6" />}
          {ok ? 'Correct' : 'Not correct'}
        </h2>
        <dl className="mt-5 grid gap-6 sm:grid-cols-3">
          <div>
            <dt className="text-[0.8125rem] text-text-soft">You answered</dt>
            <dd className="numeral mt-1 text-[1.5rem] text-text">{reveal.result.submitted_answer}</dd>
          </div>
          <div>
            <dt className="text-[0.8125rem] text-text-soft">Correct answer</dt>
            <dd className="numeral mt-1 text-[1.5rem] text-text">{ca.type === 'mcq' ? ca.option : ca.value}</dd>
            {ca.type === 'numerical' && <dd className="mt-1 text-xs text-muted">{ca.tolerance_text}</dd>}
          </div>
          <div>
            <dt className="text-[0.8125rem] text-text-soft">Points</dt>
            <dd className="numeral mt-1 text-[1.5rem] text-text">{reveal.result.points}</dd>
            <dd className="mt-1 text-xs text-muted">
              Submitted {fmtDate(reveal.result.submitted_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
            </dd>
          </div>
        </dl>
        {ca.type === 'mcq' && ca.text && (
          <div className="mt-5 border-t border-rule pt-4">
            <Markdown className="prose-problem prose-compact">{`**${ca.option}.** ${ca.text}`}</Markdown>
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-4 border-b border-rule pb-3 font-serif text-[1.625rem]">Solution</h2>
        {reveal.explanation.trim() ? (
          <Markdown className="prose-problem">{reveal.explanation}</Markdown>
        ) : (
          <p className="text-text-soft">The publisher has not added a written solution for this problem.</p>
        )}
      </div>

      {total > 0 && (
        <div>
          <h2 className="mb-4 border-b border-rule pb-3 font-serif text-[1.625rem]">How others answered</h2>
          <HBars
            caption={`${fmtInt(total)} ${total === 1 ? 'answer' : 'answers'} submitted${options ? '' : ' (most common values)'}`}
            legend={['Correct answer', 'Other answers']}
            rows={reveal.answer_distribution.map((d) => ({
              key: d.answer,
              label: options ? `Option ${d.answer}` : d.answer,
              value: d.count,
              note: total ? `${Math.round((d.count / total) * 100)}%` : undefined,
              highlight: ca.type === 'mcq' ? d.answer === ca.option : d.answer === ca.value,
            }))}
          />
        </div>
      )}

      {reveal.related.length > 0 && (
        <div>
          <h2 className="mb-5 border-b border-rule pb-3 font-serif text-[1.625rem]">Related problems</h2>
          <div className="grid gap-5 md:grid-cols-2">
            {reveal.related.map((p) => (
              <ProblemCard key={p.number} p={p} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function ProblemPage() {
  const { num = '' } = useParams();
  const n = /^\d{1,7}$/.test(num) ? Number(num) : NaN;
  const { data, error, loading, reload, setData } = useApi<ProblemResponse>(Number.isFinite(n) && n > 0 ? `/api/problems/${n}` : null);
  const [justRevealed, setJustRevealed] = useState(false);
  const revealRef = useRef<HTMLDivElement>(null);
  const p = data?.problem;
  useDocumentMeta(p ? `Problem ${p.number_label}: ${p.title}` : 'Problem', p?.excerpt);

  useEffect(() => {
    if (justRevealed) revealRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [justRevealed]);

  if (!Number.isFinite(n) || n <= 0 || error?.status === 404) return <NotFound what="problem" />;
  if (error) {
    return (
      <div className="wrap py-16">
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  }
  if (loading || !data || !p) {
    return (
      <div className="wrap py-14">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-6 h-12 w-2/3" />
        <div className="mt-10 max-w-3xl">
          <LoadingBlock lines={6} label="Loading problem" />
        </div>
      </div>
    );
  }

  const stats = data.reveal?.stats ?? data.stats;
  const onReveal = (r: Reveal) => {
    setData({ ...data, reveal: r, stats: r.stats, problem: { ...p, attempts: r.stats.attempts, correct: r.stats.correct } });
    setJustRevealed(true);
  };

  return (
    <article className="wrap pb-10 pt-10">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link to="/problems" className="hover:text-text">
          Problems
        </Link>
        <span className="mx-2" aria-hidden="true">
          /
        </span>
        <Link to={`/problems?category=${p.category.slug}`} className="hover:text-text">
          {p.category.name}
        </Link>
      </nav>

      {p.archived && (
        <p className="mt-6 rounded-lg border border-rule-strong bg-bg-raised px-4 py-3 text-sm text-text-soft">
          This problem has been archived. It remains here for reference but no longer accepts answers.
        </p>
      )}

      <header className="mt-8 grid gap-6 border-b border-rule pb-8 lg:grid-cols-[auto_1fr] lg:items-end lg:gap-10">
        <div className="numeral text-[4.5rem] leading-[0.85] text-accent md:text-[6.5rem]" aria-label={`Problem ${p.number_label}`}>
          {p.number_label}
        </div>
        <div>
          <h1 className="font-serif text-[2.25rem] leading-[1.1] tracking-[-0.015em] md:text-[2.875rem]">{p.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-text-soft">
            <Difficulty level={p.difficulty} size="md" />
            <span>{p.category.name}</span>
            <span>{typeLabel(p.question_type)}</span>
            <span>Published {fmtDate(p.published_at, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </div>
        </div>
      </header>

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-16">
        <div className="min-w-0">
          <Markdown className="prose-problem">{p.statement}</Markdown>

          {p.assets.length > 0 && (
            <div className="mt-8 grid gap-6">
              {p.assets.map((a) => (
                <figure key={a.key} className="max-w-[30rem]">
                  <img src={assetUrl(a.key)} alt={a.alt} loading="lazy" className="w-full rounded-lg border border-rule bg-white" />
                  {a.alt && <figcaption className="mt-2 text-sm text-muted">{a.alt}</figcaption>}
                </figure>
              ))}
            </div>
          )}

          <div className="mt-10 max-w-[68ch]">
            <AnswerPanel problem={p} reveal={data.reveal} onReveal={onReveal} />
          </div>

          <div ref={revealRef} className="max-w-[68ch] scroll-mt-24">
            {data.reveal && <RevealSection reveal={data.reveal} options={p.options} />}
          </div>
        </div>

        <aside className="space-y-8 lg:sticky lg:top-24 lg:self-start" aria-label="Problem statistics">
          <div>
            <h2 className="mb-4 text-sm font-medium text-text">Statistics</h2>
            <dl className="grid grid-cols-3 gap-4 lg:grid-cols-1 lg:gap-5">
              <div>
                <dd className="numeral text-[1.875rem] leading-none">{fmtInt(stats.attempts)}</dd>
                <dt className="mt-1.5 text-[0.8125rem] text-muted">Attempts</dt>
              </div>
              <div>
                <dd className="numeral text-[1.875rem] leading-none">{fmtInt(stats.correct)}</dd>
                <dt className="mt-1.5 text-[0.8125rem] text-muted">Solved</dt>
              </div>
              <div>
                <dd className="numeral text-[1.875rem] leading-none">{fmtPct(stats.success_rate)}</dd>
                <dt className="mt-1.5 text-[0.8125rem] text-muted">Success rate</dt>
              </div>
            </dl>
            {stats.attempts > 0 && (
              <div className="mt-5">
                <OutcomeBar correct={stats.correct} attempts={stats.attempts} />
              </div>
            )}
          </div>
          {stats.attempts > 0 && (
            <div className="border-t border-rule pt-6">
              <ActivityChart data={fillTimeline(stats.timeline)} height={120} caption="Attempts, last 30 days" />
            </div>
          )}
          {p.last_daily_date && (
            <p className="border-t border-rule pt-6 text-sm text-text-soft">
              Featured as the daily challenge on{' '}
              {fmtDate(`${p.last_daily_date}T12:00:00Z`, { day: 'numeric', month: 'long', year: 'numeric' })}.
            </p>
          )}
        </aside>
      </div>
    </article>
  );
}
