import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DOMAINS, QUESTIONS } from '../content/scorecard';
import { scoreAnswers } from '../lib/scorecard';
import { Notice, PageHeader, Panel } from '../components/ui';
import { COLORS } from '../components/Charts';

export default function Scorecard() {
  const [step, setStep] = useState(0); // 0..5 domains, 6 = result
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const res = useMemo(() => scoreAnswers(answers), [answers]);
  const showResult = step >= DOMAINS.length;
  const dom = DOMAINS[Math.min(step, DOMAINS.length - 1)];
  const qs = QUESTIONS.filter((q) => q.domain === dom.id);
  const stepDone = qs.every((q) => answers[q.id] != null);
  const colour = res.overall >= 80 ? COLORS.grn : res.overall >= 60 ? COLORS.cy : res.overall >= 40 ? COLORS.amber : COLORS.rd;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Module 06" title="Security scorecard">
        Eighteen questions about everyday habits, scored out of 100 with the three most useful things to do next. It is educational, quick and entirely private.
      </PageHeader>
      <Notice tone="info" title="Private by design">
        Your answers stay in this browser tab. Nothing is saved, sent or logged, and closing the tab clears them. The score is a guide to habits, not a measurement of how secure you are: it cannot see your devices or accounts.
      </Notice>

      {!showResult && (
        <section aria-labelledby="dom" className="space-y-4">
          <ol className="flex flex-wrap gap-2" aria-label="Sections">
            {DOMAINS.map((d, i) => (
              <li key={d.id}><button type="button" onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}
                className={`chip !min-h-[36px] ${i === step ? 'border-cy/60 bg-cy/10 text-white' : QUESTIONS.filter((q) => q.domain === d.id).every((q) => answers[q.id] != null) ? 'border-grn/40 text-grn' : ''}`}>{i + 1}. {d.name}</button></li>
            ))}
          </ol>
          <div>
            <h2 id="dom" className="text-xl font-semibold">{dom.name}</h2>
            <p className="text-sm text-ink-mute">{dom.blurb}</p>
          </div>
          {qs.map((q, qi) => (
            <fieldset key={q.id} className="panel panel-pad">
              <legend className="mb-1 text-[15px] font-medium text-white"><span className="mr-2 font-mono text-xs text-cy">{String(QUESTIONS.indexOf(q) + 1).padStart(2, '0')}</span>{q.text}</legend>
              <p className="mb-3 text-[13px] leading-5 text-ink-mute">{q.why}</p>
              <div className="space-y-2">
                {q.options.map((o, oi) => {
                  const id = `${q.id}-${oi}`; const on = answers[q.id] === oi;
                  return (
                    <label key={id} htmlFor={id} className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm leading-6 transition ${on ? 'border-cy/60 bg-cy/10 text-white' : 'border-ink-line bg-ink-900/60 text-soft hover:border-cy/30'}`}>
                      <input id={id} type="radio" name={q.id} className="mt-1.5 h-4 w-4 accent-cyan-400" checked={on} onChange={() => setAnswers((a) => ({ ...a, [q.id]: oi }))} />
                      <span>{o.label}</span>
                    </label>
                  );
                })}
              </div>
              <span className="sr-only">Question {qi + 1} of {qs.length} in this section</span>
            </fieldset>
          ))}
          <div className="flex items-center justify-between gap-3">
            <button className="btn" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
            <p className="text-xs text-ink-mute" aria-live="polite">{res.answered} of {QUESTIONS.length} answered</p>
            <button className="btn btn-primary" disabled={!stepDone} onClick={() => setStep(step + 1)}>{step === DOMAINS.length - 1 ? 'See my score' : 'Next'}</button>
          </div>
          {!stepDone && <p className="text-right text-xs text-ink-mute">Answer every question in this section to continue.</p>}
        </section>
      )}

      {showResult && (
        <section className="space-y-6" aria-live="polite">
          {!res.complete && <Notice tone="warn" title="Some questions are unanswered">Unanswered questions score zero. <button className="link" onClick={() => setStep(Math.max(0, DOMAINS.findIndex((d) => QUESTIONS.some((q) => q.domain === d.id && answers[q.id] == null))))}>Go back and finish them.</button></Notice>}
          <Panel title="Your score">
            <div className="flex flex-wrap items-center gap-8">
              <div className="relative h-36 w-36 shrink-0" role="img" aria-label={`Score ${res.overall} out of 100`}>
                <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90"><circle cx="60" cy="60" r="52" fill="none" stroke="#1b2a4a" strokeWidth="10" /><circle cx="60" cy="60" r="52" fill="none" stroke={colour} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(res.overall / 100) * 326.7} 326.7`} /></svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-4xl font-bold text-white">{res.overall}</span><span className="text-xs text-ink-mute">out of 100</span></div>
              </div>
              <div className="min-w-[220px] flex-1">
                <p className="text-2xl font-semibold" style={{ color: colour }}>{res.tier.name}</p>
                <p className="mt-1 max-w-xl text-sm leading-6 text-soft">{res.tier.text}</p>
              </div>
            </div>
          </Panel>

          <Panel title="By area" sub="Each area is weighted by how much harm it usually prevents.">
            <ul className="space-y-3">
              {res.domains.map((d) => (
                <li key={d.id}>
                  <div className="flex items-baseline justify-between text-sm"><span className="text-white">{d.name} <span className="text-ink-mute">(weight {d.weight})</span></span><span className="font-mono text-soft">{d.pct}%</span></div>
                  <div className="mt-1 h-2 overflow-hidden rounded bg-ink-line" role="presentation"><div className="h-full rounded" style={{ width: `${d.pct}%`, background: d.pct >= 80 ? COLORS.grn : d.pct >= 50 ? COLORS.cy : d.pct >= 30 ? COLORS.amber : COLORS.rd }} /></div>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Do these next" sub="Ordered by how much each would raise your score.">
            {res.actions.length === 0 ? <p className="text-sm text-soft">You gave the strongest answer to every question. Keep it up, and revisit this each year.</p> : (
              <ol className="space-y-3">
                {res.actions.slice(0, 5).map((a, i) => {
                  const d = DOMAINS.find((x) => x.id === a.q.domain)!;
                  return (
                    <li key={a.q.id} className="rounded-lg border border-ink-line bg-ink-900/60 p-3.5">
                      <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs text-cy">{i + 1}</span><span className="chip border-ink-line text-ink-mute">{d.name}</span><span className="chip border-ink-line text-ink-mute">{a.q.effort}</span><span className="font-mono text-xs text-grn">+{a.impact.toFixed(1)} pts</span></div>
                      <p className="mt-2 text-sm leading-6 text-white">{a.q.fix}</p>
                      <Link to={`/learn/${d.lesson}`} className="link mt-1 inline-block text-sm">Read the lesson</Link>
                    </li>
                  );
                })}
              </ol>
            )}
            {res.actions.length > 5 && <p className="mt-3 text-xs text-ink-mute">{res.actions.length - 5} smaller improvements are not shown.</p>}
          </Panel>

          <div className="flex flex-wrap gap-3">
            <button className="btn" onClick={() => { setAnswers({}); setStep(0); }}>Start again</button>
            <button className="btn" onClick={() => setStep(0)}>Review answers</button>
            <Link className="btn" to="/phishing">Practise spotting phishing</Link>
          </div>
          <Notice tone="info" title="What this score is not">It is not a security audit and it says nothing about how an organisation is protected. Two people with the same score can face very different risks. Use it to choose your next few actions.</Notice>
        </section>
      )}
    </div>
  );
}
