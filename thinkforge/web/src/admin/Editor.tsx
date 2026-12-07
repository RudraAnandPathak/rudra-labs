import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Markdown } from '../components/Markdown';
import { useToast } from '../components/Toast';
import { Difficulty, ErrorState, LoadingBlock } from '../components/ui';
import { api, ApiError, assetUrl } from '../lib/api';
import { fmtDateTime, fmtPct, typeLabel } from '../lib/format';
import { useApi, useUnsavedWarning } from '../lib/hooks';
import type { AdminCategory, AdminProblem, Asset, QuestionType } from '../lib/types';
import { AdminHeader } from './AdminApp';
import { MarkdownField } from './MarkdownField';
import { StateBadge } from './ProblemsList';

const KEYS = ['A', 'B', 'C', 'D', 'E'];
const DIFFS = ['Foundational', 'Intermediate', 'Advanced', 'Expert', 'Formidable'];

type Form = {
  title: string;
  statement: string;
  category_id: number | '';
  difficulty: number;
  question_type: QuestionType;
  options: string[];
  correct_option: string;
  numeric_answer: string;
  tolerance_mode: 'exact' | 'absolute' | 'relative';
  tolerance: string; // absolute value, or percentage for relative
  explanation: string;
  featured: boolean;
};

const EMPTY: Form = {
  title: '',
  statement: '',
  category_id: '',
  difficulty: 2,
  question_type: 'mcq',
  options: ['', '', '', ''],
  correct_option: '',
  numeric_answer: '',
  tolerance_mode: 'exact',
  tolerance: '',
  explanation: '',
  featured: false,
};

function fromProblem(p: AdminProblem): Form {
  return {
    title: p.title,
    statement: p.statement,
    category_id: p.category_id,
    difficulty: p.difficulty,
    question_type: p.question_type,
    options: p.question_type === 'mcq' ? p.options.map((o) => o.text) : ['', '', '', ''],
    correct_option: p.correct_option ?? '',
    numeric_answer: p.numeric_answer ?? '',
    tolerance_mode: p.tolerance_mode,
    tolerance:
      p.tolerance_mode === 'relative'
        ? String(+(p.tolerance * 100).toPrecision(10))
        : p.tolerance_mode === 'absolute'
          ? String(p.tolerance)
          : '',
    explanation: p.explanation,
    featured: p.featured,
  };
}

function toPayload(f: Form) {
  const tol = Number(f.tolerance || 0);
  return {
    title: f.title,
    statement: f.statement,
    category_id: f.category_id === '' ? 0 : f.category_id,
    difficulty: f.difficulty,
    question_type: f.question_type,
    ...(f.question_type === 'mcq'
      ? { options: f.options, correct_option: f.correct_option || undefined }
      : {
          numeric_answer: f.numeric_answer,
          tolerance_mode: f.tolerance_mode,
          tolerance: f.tolerance_mode === 'relative' ? tol / 100 : f.tolerance_mode === 'absolute' ? tol : 0,
        }),
    explanation: f.explanation,
    featured: f.featured,
  };
}

function localInputValue(iso: string | null): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function Preview({ f, number, categoryName }: { f: Form; number: string | null; categoryName: string }) {
  return (
    <article>
      <div className="flex items-end gap-6 border-b border-rule pb-6">
        <span className="numeral text-[3.5rem] leading-[0.85] text-accent">{number ?? '0000'}</span>
        <div>
          <h2 className="font-serif text-[1.75rem] leading-tight">{f.title || 'Untitled problem'}</h2>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-text-soft">
            <Difficulty level={f.difficulty} />
            <span>{categoryName || 'No field'}</span>
            <span>{typeLabel(f.question_type)}</span>
          </div>
        </div>
      </div>
      <div className="mt-6">
        {f.statement.trim() ? (
          <Markdown className="prose-problem">{f.statement}</Markdown>
        ) : (
          <p className="text-muted">The statement appears here.</p>
        )}
      </div>
      {f.question_type === 'mcq' ? (
        <div className="mt-6 space-y-2.5">
          {f.options.map((o, i) => (
            <div
              key={i}
              className={`flex items-start gap-4 rounded-lg border px-4 py-3 ${f.correct_option === KEYS[i] ? 'border-good/60' : 'border-rule'}`}
            >
              <span className="numeral flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-rule-strong text-text-soft">
                {KEYS[i]}
              </span>
              <Markdown className="prose-problem prose-compact min-w-0 flex-1 pt-0.5">{o || '*Empty option*'}</Markdown>
            </div>
          ))}
          <p className="text-xs text-muted">The green outline (correct answer) is only visible to you.</p>
        </div>
      ) : (
        <div className="mt-6 rounded-lg border border-rule p-4 text-sm text-text-soft">
          Visitors type a number. Correct answer: <span className="numeral text-text">{f.numeric_answer || 'not set'}</span>
        </div>
      )}
      <div className="mt-8 border-t border-rule pt-5">
        <h3 className="mb-3 font-serif text-xl">Solution (shown after answering)</h3>
        {f.explanation.trim() ? (
          <Markdown className="prose-problem">{f.explanation}</Markdown>
        ) : (
          <p className="text-sm text-muted">No solution written yet.</p>
        )}
      </div>
    </article>
  );
}

function AnswerTester({ f }: { f: Form }) {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<{ valid: boolean; correct?: boolean; message?: string; interpreted_as?: string } | null>(null);
  async function test() {
    try {
      setResult(await api('/api/admin/verify-test', { method: 'POST', admin: true, body: { ...toPayload(f), input } }));
    } catch (e) {
      setResult({ valid: false, message: (e as Error).message });
    }
  }
  return (
    <div className="rounded-lg border border-dashed border-rule-strong p-4">
      <label htmlFor="tester" className="label">
        Try an answer
      </label>
      <div className="flex gap-2">
        <input
          id="tester"
          className="field numeral"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setResult(null);
          }}
          placeholder={f.question_type === 'mcq' ? 'A' : 'e.g. 3.03'}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), test())}
        />
        <button type="button" className="btn btn-secondary" onClick={test} disabled={!input}>
          Check
        </button>
      </div>
      {result && (
        <p className={`mt-2 text-sm ${!result.valid ? 'text-text-soft' : result.correct ? 'text-good' : 'text-bad'}`} role="status">
          {!result.valid ? result.message : result.correct ? 'Accepted as correct' : 'Marked incorrect'}
          {result.interpreted_as ? <span className="text-muted"> (read as {result.interpreted_as})</span> : null}
        </p>
      )}
      <p className="mt-1 text-xs text-muted">Uses the same server-side checker as visitors. Nothing is recorded.</p>
    </div>
  );
}

export function Editor() {
  const { id } = useParams();
  const isNew = id === undefined || id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const cats = useApi<{ items: AdminCategory[] }>('/api/admin/categories', { admin: true });
  const existing = useApi<{ problem: AdminProblem }>(isNew ? null : `/api/admin/problems/${id}`, { admin: true });
  const [f, setF] = useState<Form>(EMPTY);
  const [saved, setSaved] = useState<string>(JSON.stringify(EMPTY));
  const [problem, setProblem] = useState<AdminProblem | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [view, setView] = useState<'write' | 'preview'>('write');
  const [scheduleAt, setScheduleAt] = useState(localInputValue(null));
  const [confirmDelete, setConfirmDelete] = useState('');
  const [showDelete, setShowDelete] = useState(false);

  useEffect(() => {
    if (existing.data) {
      const form = fromProblem(existing.data.problem);
      setF(form);
      setSaved(JSON.stringify(form));
      setProblem(existing.data.problem);
      if (existing.data.problem.state === 'scheduled') setScheduleAt(localInputValue(existing.data.problem.published_at));
    }
  }, [existing.data]);

  const dirty = JSON.stringify(f) !== saved;
  useUnsavedWarning(dirty);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((prev) => ({ ...prev, [k]: v }));
    // Clear the error for whatever was just edited.
    setErrors((prev) => {
      const related =
        k === 'options' || k === 'correct_option' ? ['options', 'correct_option'] : k === 'numeric_answer' ? ['numeric_answer'] : [k];
      const next = Object.fromEntries(
        Object.entries(prev).filter(([path]) => !related.some((r) => path === r || path.startsWith(`${r}.`))),
      );
      return Object.keys(next).length === Object.keys(prev).length ? prev : next;
    });
  };
  const categoryName = useMemo(() => cats.data?.items.find((c) => c.id === f.category_id)?.name ?? '', [cats.data, f.category_id]);

  async function save(publish?: { mode: 'draft' | 'now' | 'schedule'; at?: string }, label = 'Saved') {
    setBusy(publish?.mode ?? 'save');
    setErrors({});
    try {
      const body = { ...toPayload(f), ...(publish ? { publish } : {}) };
      const r = isNew
        ? await api<{ problem: AdminProblem }>('/api/admin/problems', { method: 'POST', admin: true, body })
        : await api<{ problem: AdminProblem; regraded: number }>(`/api/admin/problems/${id}`, { method: 'PUT', admin: true, body });
      const form = fromProblem(r.problem);
      setF(form);
      setSaved(JSON.stringify(form));
      setProblem(r.problem);
      const regraded = 'regraded' in r ? (r as { regraded: number }).regraded : 0;
      toast(regraded ? `${label}. ${regraded} earlier ${regraded === 1 ? 'answer was' : 'answers were'} regraded.` : label);
      if (isNew) navigate(`/admin/problems/${r.problem.id}`, { replace: true });
    } catch (e) {
      if (e instanceof ApiError && Array.isArray(e.details)) {
        const map: Record<string, string> = {};
        for (const d of e.details as { path: string; message: string }[]) map[d.path] = d.message;
        setErrors(map);
        toast('Fix the highlighted fields', 'error');
      } else {
        toast((e as Error).message, 'error');
      }
    } finally {
      setBusy(null);
    }
  }

  async function action(path: string, label: string, method = 'POST') {
    setBusy(path);
    try {
      const r = await api<{ problem?: AdminProblem }>(`/api/admin/problems/${problem!.id}${path}`, {
        method,
        admin: true,
        body: method === 'POST' ? {} : undefined,
      });
      if (r.problem) setProblem(r.problem);
      toast(label);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  }

  if (!isNew && existing.error) return <ErrorState error={existing.error} onRetry={existing.reload} />;
  if ((!isNew && !problem) || !cats.data) return <LoadingBlock lines={10} />;

  const state = problem?.state ?? 'draft';
  const err = (k: string) => errors[k];

  const editor = (
    <div className="space-y-7">
      <div>
        <label htmlFor="title" className="label">
          Title
        </label>
        <input
          id="title"
          className="field font-serif text-lg"
          value={f.title}
          maxLength={200}
          onChange={(e) => set('title', e.target.value)}
          aria-invalid={!!err('title')}
          placeholder="A short, specific title"
        />
        {err('title') && <p className="mt-1 text-xs text-bad">{err('title')}</p>}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="category" className="label">
            Field
          </label>
          <select
            id="category"
            className="field"
            value={f.category_id}
            onChange={(e) => set('category_id', e.target.value ? Number(e.target.value) : '')}
            aria-invalid={!!err('category_id')}
          >
            <option value="">Choose a field</option>
            {cats.data.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {err('category_id') && <p className="mt-1 text-xs text-bad">{err('category_id')}</p>}
        </div>
        <fieldset>
          <legend className="label">Question type</legend>
          <div className="grid grid-cols-2 gap-1 rounded-md border border-rule-strong p-1">
            {(['mcq', 'numerical'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={f.question_type === t}
                onClick={() => set('question_type', t)}
                disabled={!!problem && problem.attempts > 0 && problem.question_type !== t}
                className={`rounded px-3 py-1.5 text-sm ${f.question_type === t ? 'bg-surface-hover text-text' : 'text-text-soft hover:text-text'} disabled:opacity-40`}
              >
                {typeLabel(t)}
              </button>
            ))}
          </div>
          {problem && problem.attempts > 0 && <p className="mt-1 text-xs text-muted">Locked: this problem already has answers.</p>}
        </fieldset>
      </div>

      <fieldset>
        <legend className="label">Difficulty</legend>
        <div className="flex flex-wrap gap-1.5">
          {DIFFS.map((d, i) => (
            <button
              key={d}
              type="button"
              aria-pressed={f.difficulty === i + 1}
              onClick={() => set('difficulty', i + 1)}
              className={`rounded-full border px-3 py-1 text-sm ${f.difficulty === i + 1 ? 'border-accent bg-accent-wash text-text' : 'border-rule-strong text-text-soft hover:text-text'}`}
            >
              {i + 1}. {d}
            </button>
          ))}
        </div>
      </fieldset>

      <MarkdownField
        id="statement"
        label="Problem statement"
        rows={12}
        value={f.statement}
        onChange={(v) => set('statement', v)}
        error={err('statement')}
      />

      {f.question_type === 'mcq' ? (
        <fieldset>
          <legend className="label">Options and correct answer</legend>
          <div className="space-y-3">
            {f.options.map((o, i) => (
              <div key={i} className="grid grid-cols-[auto_1fr_auto] items-start gap-3">
                <label
                  className={`mt-1.5 flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm ${f.correct_option === KEYS[i] ? 'border-good text-good' : 'border-rule-strong text-text-soft'}`}
                  title="Mark as correct"
                >
                  <input
                    type="radio"
                    name="correct"
                    className="accent-[var(--good)]"
                    checked={f.correct_option === KEYS[i]}
                    onChange={() => set('correct_option', KEYS[i]!)}
                  />
                  <span className="numeral">{KEYS[i]}</span>
                </label>
                <textarea
                  className="field font-mono text-[0.8125rem]"
                  rows={Math.min(4, Math.max(1, o.split('\n').length))}
                  value={o}
                  aria-label={`Option ${KEYS[i]}`}
                  aria-invalid={!!err(`options.${i}`)}
                  onChange={(e) =>
                    set(
                      'options',
                      f.options.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                  placeholder={`Option ${KEYS[i]} (Markdown and $maths$ allowed)`}
                />
                <button
                  type="button"
                  className="btn btn-quiet btn-sm mt-1"
                  disabled={f.options.length <= 2}
                  aria-label={`Remove option ${KEYS[i]}`}
                  onClick={() => {
                    const opts = f.options.filter((_, j) => j !== i);
                    const ci = KEYS.indexOf(f.correct_option);
                    setF((prev) => ({
                      ...prev,
                      options: opts,
                      correct_option: ci === i ? '' : ci > i ? KEYS[ci - 1]! : prev.correct_option,
                    }));
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between gap-4">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={f.options.length >= 5}
              onClick={() => set('options', [...f.options, ''])}
            >
              Add option
            </button>
            <span className="text-xs text-muted">2 to 5 options. Select the correct one on the left.</span>
          </div>
          {(err('options') || err('correct_option')) && <p className="mt-2 text-xs text-bad">{err('options') ?? err('correct_option')}</p>}
        </fieldset>
      ) : (
        <fieldset className="space-y-4">
          <legend className="label">Correct answer</legend>
          <div className="grid gap-4 sm:grid-cols-[1fr_auto_10rem]">
            <div>
              <input
                className="field numeral text-lg"
                value={f.numeric_answer}
                onChange={(e) => set('numeric_answer', e.target.value)}
                placeholder="e.g. 3.0289 or 6.022e23"
                aria-label="Correct numerical answer"
                aria-invalid={!!err('numeric_answer')}
              />
              {err('numeric_answer') && <p className="mt-1 text-xs text-bad">{err('numeric_answer')}</p>}
            </div>
            <div className="grid grid-cols-3 gap-1 self-start rounded-md border border-rule-strong p-1" role="group" aria-label="Tolerance">
              {(['exact', 'absolute', 'relative'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={f.tolerance_mode === m}
                  onClick={() => set('tolerance_mode', m)}
                  className={`rounded px-2.5 py-1.5 text-sm capitalize ${f.tolerance_mode === m ? 'bg-surface-hover text-text' : 'text-text-soft'}`}
                >
                  {m}
                </button>
              ))}
            </div>
            {f.tolerance_mode !== 'exact' && (
              <div className="relative">
                <input
                  className="field figures pr-8"
                  inputMode="decimal"
                  value={f.tolerance}
                  onChange={(e) => set('tolerance', e.target.value)}
                  aria-label={f.tolerance_mode === 'relative' ? 'Relative tolerance in percent' : 'Absolute tolerance'}
                  placeholder={f.tolerance_mode === 'relative' ? '1' : '0.01'}
                  aria-invalid={!!err('tolerance')}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">
                  {f.tolerance_mode === 'relative' ? '%' : '±'}
                </span>
              </div>
            )}
          </div>
          <p className="text-xs text-muted">
            {f.tolerance_mode === 'exact'
              ? 'Integers are compared exactly at any size; decimals must match.'
              : f.tolerance_mode === 'absolute'
                ? `Accept answers within ±${f.tolerance || '0'} of the value.`
                : `Accept answers within ${f.tolerance || '0'}% of the value.`}
          </p>
          {err('tolerance') && <p className="text-xs text-bad">{err('tolerance')}</p>}
        </fieldset>
      )}

      <AnswerTester f={f} />

      <MarkdownField
        id="explanation"
        label="Solution and explanation"
        rows={10}
        value={f.explanation}
        onChange={(v) => set('explanation', v)}
        hint="Revealed after a visitor submits. Show the full reasoning."
      />

      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-[var(--accent)]"
          checked={f.featured}
          onChange={(e) => set('featured', e.target.checked)}
        />
        Feature on the homepage
      </label>
    </div>
  );

  return (
    <>
      <AdminHeader title={isNew ? 'New problem' : problem?.number_label ? `Problem ${problem.number_label}` : 'Edit draft'}>
        <Link to="/admin/problems" className="btn btn-quiet">
          All problems
        </Link>
        {problem?.number_label && problem.state === 'published' && (
          <a href={`/problem/${problem.number_label}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
            Open public page
          </a>
        )}
      </AdminHeader>

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <div className="mb-6 flex gap-1 border-b border-rule" role="tablist" aria-label="Editor view">
            {(['write', 'preview'] as const).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={`-mb-px border-b-2 px-4 py-2 text-sm ${view === v ? 'border-accent text-text' : 'border-transparent text-text-soft hover:text-text'}`}
              >
                {v === 'write' ? 'Write' : 'Preview'}
              </button>
            ))}
          </div>
          {view === 'write' ? editor : <Preview f={f} number={problem?.number_label ?? null} categoryName={categoryName} />}
        </div>

        <aside className="space-y-6 xl:sticky xl:top-8 xl:self-start">
          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Publication</h2>
              <StateBadge state={state} at={problem?.published_at} />
            </div>
            {problem?.published_at && state !== 'draft' && (
              <p className="mt-2 text-xs text-muted">
                {state === 'scheduled' ? 'Goes live' : 'Published'} {fmtDateTime(problem.published_at)}
              </p>
            )}
            {dirty && <p className="mt-3 text-xs text-accent">Unsaved changes</p>}
            <div className="mt-4 grid gap-2">
              {state === 'published' ? (
                <button className="btn btn-primary" disabled={!!busy || !dirty} onClick={() => save(undefined, 'Changes published')}>
                  {busy === 'save' ? 'Saving…' : 'Update published problem'}
                </button>
              ) : (
                <>
                  <button className="btn btn-primary" disabled={!!busy} onClick={() => save({ mode: 'now' }, 'Published')}>
                    {busy === 'now' ? 'Publishing…' : 'Publish now'}
                  </button>
                  <button
                    className="btn btn-secondary"
                    disabled={!!busy || (!dirty && !isNew && state === 'draft')}
                    onClick={() => save(state === 'scheduled' ? undefined : { mode: 'draft' }, 'Draft saved')}
                  >
                    {busy === 'save' || busy === 'draft' ? 'Saving…' : state === 'scheduled' ? 'Save changes' : 'Save draft'}
                  </button>
                </>
              )}
            </div>
            {state !== 'archived' && (
              <div className="mt-5 border-t border-rule pt-4">
                <label htmlFor="schedule" className="label">
                  {state === 'scheduled' ? 'Reschedule' : 'Schedule for later'}
                </label>
                <input
                  id="schedule"
                  type="datetime-local"
                  className="field"
                  value={scheduleAt}
                  onChange={(e) => setScheduleAt(e.target.value)}
                />
                <button
                  className="btn btn-secondary mt-2 w-full"
                  disabled={!!busy || !scheduleAt}
                  onClick={() =>
                    save(
                      { mode: 'schedule', at: new Date(scheduleAt).toISOString() },
                      `Scheduled for ${fmtDateTime(new Date(scheduleAt).toISOString())}`,
                    )
                  }
                >
                  {busy === 'schedule' ? 'Scheduling…' : 'Schedule'}
                </button>
                <p className="mt-1.5 text-xs text-muted">In your local time. The number is reserved now.</p>
              </div>
            )}
          </section>

          {problem && (
            <section className="panel p-5 text-sm">
              <h2 className="font-medium">Statistics</h2>
              <p className="figures mt-2 text-text-soft">
                {problem.attempts
                  ? `${problem.correct} of ${problem.attempts} correct (${fmtPct(problem.success_rate)})`
                  : 'No answers yet.'}
              </p>
              {problem.attempts > 0 && <p className="mt-2 text-xs text-muted">Changing the answer key regrades every earlier answer.</p>}
            </section>
          )}

          {problem && <AttachedImages problem={problem} onChange={(assets) => setProblem({ ...problem, assets })} />}

          {problem && (
            <section className="panel space-y-2 p-5">
              <h2 className="text-sm font-medium">Manage</h2>
              {(state === 'published' || state === 'scheduled') && (
                <button
                  className="btn btn-secondary btn-sm w-full"
                  disabled={!!busy}
                  onClick={() => action('/unpublish', 'Moved back to drafts')}
                >
                  Unpublish to draft
                </button>
              )}
              {state !== 'archived' ? (
                <button className="btn btn-secondary btn-sm w-full" disabled={!!busy} onClick={() => action('/archive', 'Archived')}>
                  Archive
                </button>
              ) : (
                <button
                  className="btn btn-secondary btn-sm w-full"
                  disabled={!!busy}
                  onClick={() => action('/restore', 'Restored as a draft')}
                >
                  Restore as draft
                </button>
              )}
              {!showDelete ? (
                <button className="btn btn-danger btn-sm w-full" onClick={() => setShowDelete(true)}>
                  Delete permanently
                </button>
              ) : (
                <div className="rounded-md border border-bad/40 p-3">
                  <p className="text-xs text-text-soft">
                    This removes the problem and its {problem.attempts} answers.{' '}
                    {problem.number_label ? `Number ${problem.number_label} is retired and never reused.` : ''} Type
                    <strong className="text-text"> delete </strong>to confirm.
                  </p>
                  <input
                    className="field mt-2"
                    value={confirmDelete}
                    onChange={(e) => setConfirmDelete(e.target.value)}
                    aria-label="Type delete to confirm"
                  />
                  <div className="mt-2 flex gap-2">
                    <button
                      className="btn btn-danger btn-sm"
                      disabled={confirmDelete !== 'delete' || !!busy}
                      onClick={async () => {
                        try {
                          await api(`/api/admin/problems/${problem.id}`, { method: 'DELETE', admin: true });
                          setSaved(JSON.stringify(f));
                          toast('Problem deleted');
                          navigate('/admin/problems');
                        } catch (e) {
                          toast((e as Error).message, 'error');
                        }
                      }}
                    >
                      Delete
                    </button>
                    <button
                      className="btn btn-quiet btn-sm"
                      onClick={() => {
                        setShowDelete(false);
                        setConfirmDelete('');
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}

function AttachedImages({ problem, onChange }: { problem: AdminProblem; onChange: (a: AdminProblem['assets']) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function upload(file: File) {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('alt', file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' '));
      fd.append('problem_id', String(problem.id));
      const { asset } = await api<{ asset: Asset }>('/api/admin/assets', { method: 'POST', body: fd, admin: true });
      onChange([
        ...problem.assets,
        {
          id: asset.id,
          r2_key: asset.r2_key,
          alt_text: asset.alt_text,
          content_type: asset.content_type,
          original_name: asset.original_name,
          url: asset.url,
        },
      ]);
      toast('Diagram attached');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }
  async function detach(assetId: string) {
    try {
      await api(`/api/admin/assets/${assetId}`, { method: 'PATCH', admin: true, body: { problem_id: null } });
      onChange(problem.assets.filter((a) => a.id !== assetId));
      toast('Diagram detached; it stays in the image library');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }
  async function setAlt(assetId: string, alt: string) {
    try {
      await api(`/api/admin/assets/${assetId}`, { method: 'PATCH', admin: true, body: { alt_text: alt } });
      onChange(problem.assets.map((a) => (a.id === assetId ? { ...a, alt_text: alt } : a)));
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }
  return (
    <section className="panel p-5">
      <h2 className="text-sm font-medium">Diagrams</h2>
      <p className="mt-1 text-xs text-muted">
        Shown beneath the statement. To place an image inside the text, use Image in the editor toolbar.
      </p>
      {problem.assets.length > 0 && (
        <ul className="mt-3 space-y-3">
          {problem.assets.map((a) => (
            <li key={a.id} className="flex items-start gap-3 text-xs">
              <img src={assetUrl(a.r2_key)} alt="" className="h-12 w-12 shrink-0 rounded border border-rule bg-white object-contain" />
              <div className="min-w-0 flex-1">
                <input
                  className="field py-1 text-xs"
                  defaultValue={a.alt_text}
                  placeholder="Caption / alt text"
                  aria-label="Caption"
                  onBlur={(e) => e.target.value !== a.alt_text && setAlt(a.id, e.target.value)}
                />
                <button type="button" className="mt-1 text-muted hover:text-bad" onClick={() => detach(a.id)}>
                  Detach
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <label className={`btn btn-secondary btn-sm mt-3 w-full ${busy ? 'opacity-60' : ''}`}>
        {busy ? 'Uploading…' : 'Attach a diagram'}
        <input
          type="file"
          className="hidden"
          accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
          disabled={busy}
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
        />
      </label>
    </section>
  );
}
