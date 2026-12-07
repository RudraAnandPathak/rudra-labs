import { Fragment, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Topic } from '../../shared/context-build';
import { MAX_QUESTION, useConversation, type AnalystReply, type Turn } from '../lib/analyst';

const inline = (t: string): ReactNode[] => t.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>));
/** Minimal, safe Markdown: paragraphs, bullet lists and bold. Nothing from the model is ever inserted as HTML. */
export function AnswerText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return <div className="space-y-2 text-[0.95rem] leading-6">{blocks.map((b, i) => {
    const lines = b.split('\n').filter(Boolean);
    return lines.every((l) => /^\s*[-*•]\s+/.test(l)) ? <ul key={i} className="list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*•]\s+/, ''))}</li>)}</ul> : <p key={i}>{inline(b.replace(/\n/g, ' '))}</p>;
  })}</div>;
}

const ORIGIN: Record<string, string> = { observation: 'Observed', derived: 'Derived', assumption: 'Assumption', model: 'Model result' };
function DataUsed({ r }: { r: AnalystReply }) {
  const c = r.context; if (!c) return null;
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-cobalt-deep">Data behind this answer ({c.facts.length} values{c.missing.length ? `, ${c.missing.length} not available` : ''})</summary>
      <div className="mt-2 max-h-72 overflow-auto rounded border border-rule bg-panel/70">
        <table className="w-full text-xs"><thead><tr className="text-left text-muted"><th className="p-1.5 font-medium">Value</th><th className="p-1.5 font-medium">Number</th><th className="p-1.5 font-medium">Type</th><th className="p-1.5 font-medium">Year</th></tr></thead>
          <tbody>{c.facts.map((f) => <tr key={f.id} className="border-t border-rule/60 align-top"><td className="p-1.5">{f.label}</td><td className="p-1.5 tabular-nums">{typeof f.value === 'number' ? Number(f.value.toPrecision(5)).toLocaleString('en-US') : f.value ?? 'n/a'} {f.unit}</td><td className="p-1.5">{ORIGIN[f.origin] ?? f.origin}</td><td className="p-1.5">{f.year ?? ''}</td></tr>)}</tbody></table>
      </div>
      {c.missing.length > 0 && <ul className="mt-2 list-disc pl-5 text-muted">{c.missing.map((m, i) => <li key={i}>Not available: {m}</li>)}</ul>}
      {c.warnings.length > 0 && <ul className="mt-2 list-disc pl-5 text-muted">{c.warnings.map((m, i) => <li key={i}>{m}</li>)}</ul>}
    </details>
  );
}
function Reply({ r }: { r: AnalystReply }) {
  const sources = r.sources ?? r.context?.sources ?? [];
  return (
    <div className="rounded border border-rule bg-panel/70 p-3">
      {r.status === 'verified' && r.answer && <>
        <AnswerText text={r.answer} />
        <p className="mt-2 text-xs text-muted">Every number in this answer was checked against the data below. The check cannot prove the reasoning is right.{r.cached ? ' (Saved answer.)' : ''}</p>
      </>}
      {r.status !== 'verified' && (
        <div role={r.status === 'error' ? 'alert' : 'status'} className="space-y-2 text-sm">
          <p className={r.status === 'error' ? 'text-loss' : 'text-ink'}>{r.message ?? 'No answer.'}{r.retryAfter ? ` Try again in about ${r.retryAfter} seconds.` : ''}</p>
          {r.issues && <p className="text-xs text-muted">Why it was not shown: {r.issues}.</p>}
          {r.fallback && <pre className="whitespace-pre-wrap rounded bg-paper p-2 text-xs leading-5">{r.fallback}</pre>}
        </div>
      )}
      <DataUsed r={r} />
      {sources.length > 0 && <p className="mt-3 text-xs leading-5 text-muted">Sources: {sources.map((s, i) => <Fragment key={i}>{i > 0 && '; '}{s.url ? <a className="text-cobalt underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a> : s.label}</Fragment>)}</p>}
      {r.disclaimer && r.status === 'verified' && <p className="mt-1 text-xs leading-5 text-muted">{r.disclaimer}</p>}
    </div>
  );
}

export function Thread({ turns, busy }: { turns: Turn[]; busy: boolean }) {
  return (
    <div className="space-y-4" aria-live="polite">
      {turns.map((t) => (
        <div key={t.id} className="space-y-2">
          <p className="rounded bg-cobalt/10 px-3 py-2 text-sm"><span className="font-medium">You: </span>{t.question}</p>
          {t.reply ? <Reply r={t.reply} /> : <p role="status" className="text-sm text-muted">{busy ? 'Reading the data and writing an answer…' : ''}</p>}
        </div>))}
    </div>
  );
}

export function QuestionBox({ onAsk, busy, disabled = false, placeholder = 'Ask a question about the data' }: { onAsk: (q: string) => void; busy: boolean; disabled?: boolean; placeholder?: string }) {
  const [q, setQ] = useState('');
  const send = () => { if (q.trim() && !busy && !disabled && q.length <= MAX_QUESTION) { onAsk(q); setQ(''); } };
  return (
    <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <div className="min-w-0 flex-1">
        <label htmlFor="aq" className="sr-only">Your question</label>
        <input id="aq" className="field w-full" value={q} maxLength={MAX_QUESTION} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} />
        <p className="mt-0.5 text-xs text-muted">{q.length}/{MAX_QUESTION}. Questions in English or Hindi.</p>
      </div>
      <button type="submit" className="btn self-start" disabled={busy || disabled || !q.trim()}>{busy ? 'Working…' : 'Ask'}</button>
    </form>
  );
}

/** Contextual entry point for any module: passes the module's current selection as the topic so nothing has to be re-entered. */
export function AskAnalyst({ topic, label = 'Explain with the AI analyst', suggestions }: { topic: Topic | null; label?: string; suggestions: string[] }) {
  const [open, setOpen] = useState(false); const conv = useConversation();
  if (!topic) return null;
  const href = `/analyst?topic=${encodeURIComponent(JSON.stringify(topic))}`;
  return (
    <div className="noprint">
      <button type="button" className="btn-quiet" aria-expanded={open} onClick={() => setOpen(!open)}>{label}</button>
      {open && (
        <section aria-label="AI analyst" className="mt-3 space-y-3 rounded-md border border-rule bg-panel p-4">
          <p className="text-sm text-muted">Answers use only the data for what you have selected on this page and are checked against it. Nothing is estimated.</p>
          <div className="flex flex-wrap gap-2">{suggestions.map((s) => <button key={s} type="button" className="rounded-full border border-rule bg-panel/70 px-3 py-1 text-sm hover:border-cobalt disabled:opacity-50" disabled={conv.busy} onClick={() => conv.ask(s, topic)}>{s}</button>)}</div>
          <QuestionBox onAsk={(q) => conv.ask(q, topic)} busy={conv.busy} />
          <Thread turns={conv.turns} busy={conv.busy} />
          <p className="text-xs"><Link className="text-cobalt underline" to={href}>Open in the full Economic Analyst</Link></p>
        </section>
      )}
    </div>
  );
}
