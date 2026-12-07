import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, ServerOff, ExternalLink, BookMarked } from 'lucide-react';
import { PageHeader, TYPE_ICON, cx, Loading, ErrorNote } from '../../components/ui';
import { retrieve } from '../../lib/search';
import type { EntityType } from '../../content/types';

export const MODES = [
  ['explain', 'Historical explanation'], ['compare', 'Comparative analysis'], ['timeline', 'Timeline generation'], ['context', 'Historical context'],
  ['person', 'Personality research'], ['civs', 'Civilisation comparison'], ['document', 'Document explanation'], ['sources', 'Source recommendations'],
  ['related', 'Related-event discovery'], ['summary', 'Research summary'],
] as const;
const EXAMPLES = ['Why did the Roman Empire decline?', 'How did the Silk Road influence world trade?', 'What distinguished the Mauryan and Gupta administrations?', 'What were the consequences of the Industrial Revolution?', 'How did the Indian Constitution develop?'];

interface Reply { text: string; model: string; records: { type: EntityType; title: string; href: string }[]; sources: { n: number; label: string; publisher: string; url?: string; type: string }[] }
interface Msg { role: 'user' | 'model'; text: string; reply?: Reply }

function Rich({ text }: { text: string }) {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = esc(text)
    .replace(/^### (.*)$/gm, '<h4 class="mt-3 font-semibold text-gold2">$1</h4>').replace(/^## (.*)$/gm, '<h3 class="display mt-3 text-[22px] font-semibold text-gold2">$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/^[-*] (.*)$/gm, '<li class="ml-5 list-disc">$1</li>')
    .replace(/\[(\d{1,2})\]/g, '<sup class="text-gold">[$1]</sup>')
    .replace(/\[(Established|Debated|Unverified|Primary source|Secondary source)\]/g, (_, t) => `<span class="mr-1 rounded-full border px-1.5 text-[10.5px] ${t === 'Established' ? 'border-emerald-300/40 text-emerald-300' : t === 'Unverified' ? 'border-orange-300/50 text-orange-300' : 'border-amber-300/50 text-amber-200'}">${t}</span>`);
  return <div className="whitespace-pre-wrap text-[15px] leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function AssistantPage({ query }: { query: URLSearchParams }) {
  const [mode, setMode] = useState<string>('explain');
  const [q, setQ] = useState(query.get('q') ?? '');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ text: string; offline?: boolean } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { void end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);
  const preview = q.trim().length > 3 ? retrieve(q, 5) : [];

  const ask = async (question: string) => {
    if (!question.trim() || busy) return;
    setErr(null); setBusy(true); setQ('');
    const history = msgs.slice(-6).map((m) => ({ role: m.role, text: m.text.slice(0, 4000) }));
    setMsgs((m) => [...m, { role: 'user', text: question }]);
    try {
      const r = await fetch('./api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, mode, history }) });
      const isJson = r.headers.get('content-type')?.includes('json');
      if (!isJson) throw Object.assign(new Error('offline'), { offline: true });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? `Server error ${r.status}`);
      setMsgs((m) => [...m, { role: 'model', text: j.text, reply: j }]);
    } catch (e) {
      const offline = (e as { offline?: boolean }).offline || e instanceof TypeError;
      setErr({ text: offline ? 'The ChronoVerse AI server is not reachable from this page.' : (e as Error).message, offline });
    }
    setBusy(false);
  };

  return (
    <>
      <PageHeader kicker="ChronoVerse AI — Historical Research Assistant" title="Ask a historical question">Powered by Google Gemini through the ChronoVerse server (your key never reaches the browser). Each answer is grounded in the ChronoVerse records it consulted, cites their sources by number, and labels claims as established, debated or unverified.</PageHeader>
      <div className="mx-auto grid max-w-[1240px] gap-6 px-5 py-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <div><p className="mb-1.5 text-[12px] font-semibold text-gold">Mode</p><div className="flex flex-col gap-0.5">{MODES.map(([id, l]) => <button key={id} onClick={() => setMode(id)} className={cx('rounded-lg px-3 py-1.5 text-left text-[14px]', mode === id ? 'bg-gold/15 text-gold2' : 'text-mist hover:bg-deep')}>{l}</button>)}</div></div>
          <div><p className="mb-1.5 text-[12px] font-semibold text-gold">Try</p><ul className="space-y-1">{EXAMPLES.map((x) => <li key={x}><button onClick={() => ask(x)} className="text-left text-[13px] text-mist hover:text-gold">{x}</button></li>)}</ul></div>
        </aside>
        <section className="flex min-h-[560px] flex-col rounded-2xl border border-rule2 bg-navy">
          <div className="flex-1 space-y-5 overflow-y-auto p-5 scroll-thin">
            {msgs.length === 0 && !err && <div className="text-mist"><Sparkles className="mb-2 text-gold" /><p>Ask about any period, person, civilisation, event or document. Answers draw first on ChronoVerse's records; anything beyond them is marked <span className="text-orange-300">Unverified</span>.</p></div>}
            {msgs.map((m, i) => m.role === 'user' ? (
              <div key={i} className="ml-auto max-w-[80%] rounded-2xl bg-gold/15 px-4 py-3 text-[15px]">{m.text}</div>
            ) : (
              <div key={i} className="max-w-[92%] rounded-2xl border border-rule2 bg-deep/60 p-4">
                <Rich text={m.text} />
                {m.reply && m.reply.sources.length > 0 && (
                  <div className="mt-4 border-t border-rule pt-3"><p className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-gold"><BookMarked size={13} />Sources provided to the assistant</p>
                    <ol className="space-y-0.5 text-[13px] text-mist">{m.reply.sources.map((s) => <li key={s.n}><span className="text-gold">[{s.n}]</span> {s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="underline decoration-gold/40 hover:text-gold">{s.label}</a> : <i>{s.label}</i>} — {s.publisher} <span className="text-fog">({s.type})</span>{s.url && <ExternalLink size={10} className="ml-1 inline" />}</li>)}</ol>
                  </div>
                )}
                {m.reply && m.reply.records.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{m.reply.records.map((r) => { const I = TYPE_ICON[r.type]; return <a key={r.href} href={r.href} className="inline-flex items-center gap-1 rounded-full border border-rule2 px-2 py-0.5 text-[12px] text-mist hover:border-gold hover:text-gold"><I size={12} />{r.title}</a>; })}</div>}
                {m.reply && <p className="mt-2 text-[11px] text-fog">Generated by {m.reply.model}. AI output can be wrong — verify against the cited sources.</p>}
              </div>
            ))}
            {busy && <Loading label="Consulting the archive…" />}
            {err && (err.offline ? (
              <div className="rounded-xl border border-amber/40 bg-amber/5 p-5"><p className="flex items-center gap-2 font-semibold text-amber"><ServerOff size={16} />AI assistant unavailable here</p><p className="mt-1 text-[14px] text-mist">Answers are generated by a server function so the Gemini API key stays private. Deploy ChronoVerse to Cloudflare Pages with the <span className="font-mono">GEMINI_API_KEY</span> secret to enable it. Meanwhile, the archive search below shows which records it would consult.</p></div>
            ) : <ErrorNote>{err.text}</ErrorNote>)}
            <div ref={end} />
          </div>
          {preview.length > 0 && <div className="border-t border-rule px-5 py-2 text-[12px] text-fog">Records the assistant will consult: {preview.map((d) => <a key={d.ref.href} href={d.ref.href} className="mr-2 text-gold hover:underline">{d.ref.title}</a>)}</div>}
          <form className="flex gap-2 border-t border-rule p-3" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
            <textarea className="h-12 flex-1 resize-none rounded-2xl border border-rule2 bg-deep px-4 py-3 text-[15px] text-ivory placeholder:text-fog focus:border-gold focus:outline-none" value={q} maxLength={2000} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(q); } }} placeholder="e.g. What distinguished the Mauryan and Gupta administrations?" aria-label="Your question" />
            <button className="grid h-12 w-12 place-items-center rounded-full bg-gold text-night disabled:opacity-40" disabled={busy || !q.trim()} aria-label="Send"><Send size={18} /></button>
          </form>
        </section>
      </div>
    </>
  );
}
