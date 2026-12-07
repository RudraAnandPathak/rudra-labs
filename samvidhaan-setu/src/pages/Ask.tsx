import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { AskResponse } from '../lib/types';
import { Notice, Page } from '../components/ui';

const EXAMPLES = ['What does Article 21 protect?', 'What are my rights if I am arrested?', 'Is privacy a fundamental right?', 'What did the Supreme Court decide in Kesavananda Bharati?', 'Which Article abolishes untouchability?', 'What is Article 124A and what happened to it?'];

export function AskPage() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<AskResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<{ q: string; a: string }[]>([]);
  const [lang, setLang] = useState<'auto' | 'en' | 'hi'>('auto');
  const [err, setErr] = useState('');
  async function submit(question: string) {
    const text = question.trim(); if (!text) return;
    setBusy(true); setErr(''); setRes(null);
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: text, history: history.slice(-3), lang }) });
      const j = (await r.json()) as AskResponse;
      if (j && typeof j.mode === 'string') { setRes(j); if (j.mode === 'ai-grounded') setHistory((h) => [...h, { q: text, a: j.structured?.directAnswer ?? j.answer }].slice(-3)); } else setErr('Unexpected response.');
    } catch { setErr('The answer service is not reachable right now. You can still browse the Constitution, judgments and rights pages.'); }
    setBusy(false);
  }
  const href = (u: string) => (u.startsWith('/') && !u.startsWith('//') && !u.includes('\\') ? u : '/');
  return (
    <Page title="Samvidhaan Says" lead="Ask about the Constitution, amendments, landmark judgments or key Acts. Answers are built only from the sources shown. If the sources do not support an answer, you will be told.">
      <Notice kind="warn"><b>Not legal advice.</b> This tool explains law in general terms. It cannot assess your personal case. For that, contact a lawyer or your District Legal Services Authority (NALSA helpline 15100). Do not enter personal or confidential details.</Notice>
      <form onSubmit={(e) => { e.preventDefault(); void submit(q); }}>
        <label htmlFor="ask">Your question (max 500 characters)</label>
        <textarea id="ask" value={q} maxLength={500} onChange={(e) => setQ(e.target.value)} placeholder="e.g. What does Article 14 say about equality?" />
        <label htmlFor="alang">Answer language</label>
        <select id="alang" value={lang} onChange={(e) => setLang(e.target.value as 'auto' | 'en' | 'hi')}><option value="auto">Same as question</option><option value="en">English</option><option value="hi">हिन्दी (Hindi)</option></select>
        {history.length > 0 && <p className="muted">Follow-up mode: your last {history.length} answered question(s) are used as context. <button type="button" className="pill" onClick={() => setHistory([])}>Start a new topic</button></p>}
        <div className="row"><button className="btn" disabled={busy || !q.trim()}>{busy ? 'Searching sources…' : 'Ask'}</button></div>
      </form>
      <div className="pillrow">{EXAMPLES.map((x) => <button key={x} className="pill" onClick={() => { setQ(x); void submit(x); }}>{x}</button>)}</div>
      {err && <p className="error" role="alert">{err}</p>}
      {res && (
        <section aria-live="polite" className={`answer ${res.mode}`}>
          <p><b>{res.mode === 'ai-grounded' ? 'Answer (AI-written, checked against the sources below)' : res.mode === 'sources-only' ? 'Source passages (no AI summary)' : 'No supported answer'}</b></p>
          {res.structured ? (
            <>
              <h3>Direct answer</h3><p>{res.structured.directAnswer}</p>
              {res.structured.provisions.length > 0 && <><h3>Relevant provisions</h3>{res.structured.provisions.map((x, i) => <div key={x.id + i}><p><b>{x.url ? <Link to={href(x.url)}>{x.title ?? x.id}</Link> : x.id}</b>: {x.point}</p><blockquote>{x.quote}</blockquote></div>)}</>}
              <h3>In simple words</h3><p>{res.structured.explanation}</p>
              {res.structured.judicial.length > 0 && <><h3>Judicial interpretation</h3>{res.structured.judicial.map((x, i) => <div key={x.id + i}><p><b>{x.url ? <Link to={href(x.url)}>{x.title ?? x.id}</Link> : x.id}</b>: {x.point}</p><blockquote>{x.quote}</blockquote></div>)}</>}
              <h3>Limits of this answer</h3><p>{res.structured.limitations}</p>
              <p className="muted">Quotes above are in the original English source text.{res.provider ? ` Written by: ${res.provider}.` : ''}</p>
            </>
          ) : <p>{res.answer}</p>}
          {res.notices.map((n, i) => <Notice key={i} kind="warn">{n}</Notice>)}
          {!res.structured && res.citations.length > 0 && <><h3>Sources</h3>{res.citations.map((c, i) => (<div key={c.id + i}><p><b><Link to={href(c.url)}>{c.title}</Link></b> <span className="muted">· {c.source}</span></p><blockquote>{c.quote}</blockquote></div>))}</>}
          <p className="source">{res.disclaimer}</p>
        </section>
      )}
      <h2>How this works</h2>
      <p>Your question is matched against a fixed library: the Constitution text, the amendment list, curated judgment summaries, and key Acts. The model may only use the passages found. Every quote is checked to be a verbatim extract and every Article, Section or case it names must appear in those passages. You can ask in Hindi or English, and follow-up questions use your last few answers as context. If a check fails, only the raw passages are shown.</p>
    </Page>
  );
}
