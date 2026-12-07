import { useId, useState, type FormEvent } from 'react';
import { api, ApiError, ensureParticipant, participantToken } from '../lib/api';
import { useIdentity } from '../lib/identity';
import type { ProblemDetail, Reveal } from '../lib/types';
import { Markdown } from './Markdown';
import { CheckIcon, CrossIcon } from './ui';

const NUMBER_HINT = /^\s*[+\-−]?(\d[\d\s_,]*\.?\d*|\.\d+)\s*(([eE][+-]?\d+)|([x×*·]\s*10\s*\^\s*\(?[+-]?\d+\)?))?\s*$/;

async function submitAnswer(number: number, answer: string): Promise<Reveal> {
  await ensureParticipant();
  try {
    return (await api<{ reveal: Reveal }>(`/api/problems/${number}/submit`, { method: 'POST', body: { answer } })).reveal;
  } catch (e) {
    if (e instanceof ApiError && e.code === 'already_submitted') {
      return (e.details as { reveal: Reveal }).reveal;
    }
    if (e instanceof ApiError && e.code === 'participant_required') {
      // Stored identity is no longer valid on the server: start a fresh one and retry once.
      participantToken.set(null);
      await ensureParticipant();
      return (await api<{ reveal: Reveal }>(`/api/problems/${number}/submit`, { method: 'POST', body: { answer } })).reveal;
    }
    throw e;
  }
}

export function AnswerPanel({
  problem,
  reveal,
  onReveal,
}: {
  problem: ProblemDetail;
  reveal: Reveal | null;
  onReveal: (r: Reveal) => void;
}) {
  const [choice, setChoice] = useState<string>('');
  const [value, setValue] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useIdentity();
  const hintId = useId();
  const errId = useId();
  const locked = !!reveal;
  const answer = problem.question_type === 'mcq' ? choice : value.trim();
  const looksNumeric = problem.question_type === 'mcq' || NUMBER_HINT.test(value);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!answer || locked) return;
    if (!looksNumeric) {
      setError('That does not look like a number. Use digits, a decimal point, and optionally e-notation such as 1.2e-4.');
      return;
    }
    if (!confirming) {
      setError(null);
      setConfirming(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await submitAnswer(problem.number, answer);
      onReveal(r);
      void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  if (problem.archived) {
    return <div className="panel p-6 text-text-soft">This problem has been archived by the publisher and no longer accepts answers.</div>;
  }

  const submittedKey = reveal?.result.submitted_answer;
  const correctKey = reveal?.correct_answer.type === 'mcq' ? reveal.correct_answer.option : null;

  return (
    <form onSubmit={onSubmit} className="panel p-6 md:p-7" aria-labelledby="answer-heading" noValidate>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="answer-heading" className="font-serif text-[1.375rem]">
          {locked ? 'Your answer' : 'Submit your answer'}
        </h2>
        {!locked && <span className="text-xs text-muted">One attempt per browser identity</span>}
      </div>

      {problem.question_type === 'mcq' && problem.options ? (
        <fieldset className="mt-5" disabled={locked || busy}>
          <legend className="sr-only">Options</legend>
          <div className="space-y-2.5" role="radiogroup">
            {problem.options.map((o) => {
              const isChosen = locked ? submittedKey === o.key : choice === o.key;
              const isCorrect = correctKey === o.key;
              const tone = locked
                ? isCorrect
                  ? 'border-good bg-good-wash'
                  : isChosen
                    ? 'border-bad bg-bad-wash'
                    : 'border-rule opacity-70'
                : isChosen
                  ? 'border-accent bg-accent-wash'
                  : 'border-rule hover:border-rule-strong hover:bg-surface-hover';
              return (
                <label
                  key={o.key}
                  className={`flex cursor-pointer items-start gap-4 rounded-lg border px-4 py-3.5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus ${tone} ${locked ? 'cursor-default' : ''}`}
                >
                  <input
                    type="radio"
                    name="mcq"
                    value={o.key}
                    checked={isChosen}
                    onChange={() => {
                      setChoice(o.key);
                      setConfirming(false);
                    }}
                    className="sr-only"
                  />
                  <span
                    className={`numeral flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[0.95rem] ${
                      isChosen && !locked ? 'border-accent bg-accent text-accent-ink' : 'border-rule-strong text-text-soft'
                    }`}
                    aria-hidden="true"
                  >
                    {o.key}
                  </span>
                  <Markdown className="prose-problem prose-compact min-w-0 flex-1 pt-0.5">{o.text}</Markdown>
                  {locked && isCorrect && (
                    <span className="flex shrink-0 items-center gap-1 pt-1 text-xs text-good">
                      <CheckIcon /> Correct answer
                    </span>
                  )}
                  {locked && isChosen && !isCorrect && (
                    <span className="flex shrink-0 items-center gap-1 pt-1 text-xs text-bad">
                      <CrossIcon /> Your choice
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : (
        <div className="mt-5">
          <label htmlFor="numeric-answer" className="label">
            Numerical answer
          </label>
          {locked ? (
            <p className="numeral text-[1.75rem]">{submittedKey}</p>
          ) : (
            <>
              <input
                id="numeric-answer"
                className="field numeral max-w-sm py-3 text-[1.25rem]"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                placeholder="e.g. 42, -3.75 or 6.02e23"
                value={value}
                maxLength={64}
                onChange={(e) => {
                  setValue(e.target.value);
                  setConfirming(false);
                  setError(null);
                }}
                aria-describedby={`${hintId}${error ? ` ${errId}` : ''}`}
                aria-invalid={!!error}
                disabled={busy}
              />
              <p id={hintId} className="mt-2 text-xs text-muted">
                Integers, decimals, negative numbers and scientific notation (1.5e-3 or 1.5×10^-3) are accepted.
              </p>
            </>
          )}
        </div>
      )}

      {error && (
        <p id={errId} role="alert" className="mt-4 text-sm text-bad">
          {error}
        </p>
      )}

      {!locked && (
        <div className="mt-6 flex flex-wrap items-center gap-3" aria-live="polite">
          {confirming ? (
            <>
              <span className="text-sm text-text">
                Lock in <strong className="numeral text-base">{answer}</strong>? You can’t change it afterwards.
              </span>
              <button type="submit" className="btn btn-primary" disabled={busy} autoFocus>
                {busy ? 'Checking…' : 'Confirm answer'}
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => setConfirming(false)} disabled={busy}>
                Cancel
              </button>
            </>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={!answer}>
              Submit answer
            </button>
          )}
        </div>
      )}
    </form>
  );
}
