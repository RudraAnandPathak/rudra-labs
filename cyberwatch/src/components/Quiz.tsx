import { useState } from 'react';
import type { QuizQ } from '../content/lessons';
import { gradeQuiz } from '../lib/quiz';

/** A quiz with immediate feedback. Choosing an answer locks it and explains why; a score appears when all are answered. */
export default function Quiz({ questions, title, onRestart }: { questions: (QuizQ & { from?: string })[]; title: string; onRestart?: () => void }) {
  const [picks, setPicks] = useState<(number | null)[]>(() => questions.map(() => null));
  const done = picks.every((p) => p !== null);
  const g = gradeQuiz(questions, picks);
  const reset = () => { setPicks(questions.map(() => null)); onRestart?.(); };
  return (
    <section aria-label={title} className="space-y-4">
      {questions.map((q, qi) => {
        const pick = picks[qi]; const answered = pick !== null;
        return (
          <fieldset key={qi} className="panel panel-pad" disabled={answered}>
            <legend className="mb-3 text-[15px] font-medium leading-6 text-white"><span className="mr-2 font-mono text-xs text-cy">{qi + 1}/{questions.length}</span>{q.q}{q.from && <span className="ml-2 chip border-ink-line text-ink-mute">{q.from}</span>}</legend>
            <div className="space-y-2">
              {q.options.map((o, oi) => {
                const right = oi === q.answer; const chosen = pick === oi;
                const cls = !answered ? 'border-ink-line bg-ink-900/60 text-soft hover:border-cy/40' : right ? 'border-grn/60 bg-grn/10 text-white' : chosen ? 'border-rd/60 bg-rd/10 text-white' : 'border-ink-line bg-ink-900/40 text-ink-mute';
                return (
                  <button key={oi} type="button" className={`flex min-h-[44px] w-full items-start gap-3 rounded-lg border p-3 text-left text-sm leading-6 transition ${cls}`} aria-pressed={chosen}
                    onClick={() => setPicks((p) => p.map((x, i) => (i === qi ? oi : x)))}>
                    <span className="font-mono text-xs text-ink-mute">{String.fromCharCode(65 + oi)}</span><span>{o}</span>
                    {answered && right && <span className="sr-only"> (correct answer)</span>}
                    {answered && chosen && !right && <span className="sr-only"> (your answer, incorrect)</span>}
                  </button>
                );
              })}
            </div>
            {answered && <p className="mt-3 text-sm leading-6 text-soft" role="status"><b className={pick === q.answer ? 'text-grn' : 'text-rd'}>{pick === q.answer ? 'Correct. ' : 'Not quite. '}</b>{q.why}</p>}
          </fieldset>
        );
      })}
      {done && (
        <div className="panel panel-pad flex flex-wrap items-center justify-between gap-3" role="status">
          <p className="text-sm text-white"><b className="text-2xl">{g.correct}/{g.total}</b> <span className="ml-2 text-soft">{g.pct >= 80 ? 'Well done.' : g.pct >= 50 ? 'A good start. Re-read the explanations for the ones you missed.' : 'Worth another look at the lesson, then try again.'}</span></p>
          <button className="btn" onClick={reset}>Try again</button>
        </div>
      )}
    </section>
  );
}
