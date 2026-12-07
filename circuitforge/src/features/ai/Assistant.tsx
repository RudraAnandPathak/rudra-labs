import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, ServerOff, RefreshCw, Eye } from 'lucide-react';
import { askAi, health, type Health } from '../../lib/api';
import { useActiveProject } from '../../store/projects';
import { docsMarkdown } from '../studio/exporters';
import { Button, cx, inputCls, Modal, Panel, Tag } from '../../components/ui';

export const AI_TASKS = [
  ['explain-circuit', 'Explain this circuit'], ['compatibility', 'Check component compatibility'], ['pins', 'Explain pin connections'], ['review-code', 'Review embedded code'],
  ['wiring', 'Find wiring mistakes'], ['sim-errors', 'Explain simulation errors'], ['power', 'Estimate power consumption'], ['recommend', 'Recommend components'],
  ['docs', 'Generate documentation'], ['concept', 'Explain an engineering concept'], ['improve', 'Suggest design improvements'], ['starter-code', 'Generate starter code'],
] as const;

interface Msg { role: 'user' | 'model'; text: string }

/** Minimal, escape-first markdown: headings, bold, inline code, bullets. */
function Rich({ text }: { text: string }) {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = esc(text)
    .replace(/```[\w-]*\n([\s\S]*?)```/g, (_, c) => `<pre class="my-2 overflow-x-auto rounded-md bg-base p-3 font-mono text-[12px]">${c}</pre>`)
    .replace(/^### (.*)$/gm, '<h4 class="mt-3 font-semibold">$1</h4>').replace(/^## (.*)$/gm, '<h3 class="mt-3 font-semibold">$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code class="rounded bg-base px-1 font-mono text-[12px]">$1</code>')
    .replace(/^[-*] (.*)$/gm, '<li class="ml-5 list-disc">$1</li>')
    .replace(/\[(VERIFIED SIMULATION|CALCULATED ESTIMATE|DATASHEET|AI SUGGESTION)\]/g, (_, t) => `<span class="mr-1 rounded border px-1 text-[10px] ${t === 'VERIFIED SIMULATION' ? 'border-emerald-400/40 text-emerald-300' : t === 'AI SUGGESTION' ? 'border-amber-400/40 text-amber-300' : 'border-cyan-400/40 text-cyan-300'}">${t}</span>`);
  return <div className="whitespace-pre-wrap text-[14px] leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Assistant() {
  const project = useActiveProject();
  const [h, setH] = useState<Health | null | undefined>(undefined);
  const [task, setTask] = useState<string>('explain-circuit');
  const [useCtx, setUseCtx] = useState(true);
  const [q, setQ] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const check = () => { setH(undefined); health().then(setH); };
  useEffect(() => { check(); }, []);
  // Newer browsers return a Promise from scrollIntoView — never return it from an effect.
  useEffect(() => { void end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  const context = project && useCtx ? docsMarkdown(project).slice(0, 14000) : '';
  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const question = q.trim() || AI_TASKS.find((t) => t[0] === task)![1];
    if (busy) return;
    setErr(null); setBusy(true); setQ('');
    const history = msgs.slice(-8);
    setMsgs((m) => [...m, { role: 'user', text: question }]);
    try {
      const r = await askAi({ question, task, context, history });
      setMsgs((m) => [...m, { role: 'model', text: r.text }]);
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  };

  const ready = !!h?.ai;
  return (
    <div className="mx-auto grid h-full max-w-[1240px] gap-5 p-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="space-y-4">
        <Panel title={<span className="flex items-center gap-2"><Sparkles size={15} className="text-cyan" />CircuitForge Intelligence</span>}>
          <p className="text-[13px] text-dim">Gemini-powered engineering assistant. Answers label every claim as a verified simulation result, a calculated estimate, datasheet information or an AI suggestion.</p>
          <div className="mt-3">{h === undefined ? <Tag>Checking server…</Tag> : ready ? <Tag tone="ok">Connected · {h.model}</Tag> : <Tag tone="warn">Server not available</Tag>}</div>
        </Panel>
        <Panel title="Task">
          <div className="flex flex-col gap-1">
            {AI_TASKS.map(([id, label]) => <button key={id} onClick={() => setTask(id)} className={cx('rounded-md px-2.5 py-1.5 text-left text-[13px]', task === id ? 'bg-cyan/12 text-cyan' : 'text-dim hover:bg-raised hover:text-ink')}>{label}</button>)}
          </div>
        </Panel>
        <Panel title="Context">
          {project ? (
            <>
              <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={useCtx} onChange={(e) => setUseCtx(e.target.checked)} />Include “{project.name}”</label>
              <p className="mt-1 text-[12px] text-mute">Sends the BOM, netlist, pin map, ERC and solver results ({context.length.toLocaleString()} characters).</p>
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => setPreview(true)}><Eye size={14} />Preview context</Button>
            </>
          ) : <p className="text-[13px] text-dim">Open a project to let the assistant see your circuit.</p>}
        </Panel>
      </div>

      <section className="flex min-h-[520px] flex-col rounded-xl border border-line bg-panel">
        <div className="flex-1 space-y-4 overflow-y-auto p-5 scroll-thin">
          {!ready && h !== undefined && (
            <div className="rounded-xl border border-warn/30 bg-warn/5 p-5">
              <p className="flex items-center gap-2 font-semibold text-warn"><ServerOff size={16} />The AI assistant needs the CircuitForge server</p>
              <p className="mt-2 text-[13px] text-dim">Requests go through a server function so the Gemini API key never reaches the browser. This page could not reach <span className="font-mono">/api/health</span>{h && !h.ai ? ' or the server has no GEMINI_API_KEY configured' : ''}. Deploy the bundled Cloudflare Pages Functions and set the <span className="font-mono">GEMINI_API_KEY</span> secret to enable it. Nothing here pretends to answer without it.</p>
              <Button size="sm" className="mt-3" onClick={check}><RefreshCw size={14} />Check again</Button>
            </div>
          )}
          {msgs.length === 0 && ready && <p className="text-[14px] text-dim">Pick a task and press Send, or ask anything about your design.</p>}
          {msgs.map((m, i) => (
            <div key={i} className={cx('max-w-[85%] rounded-xl px-4 py-3', m.role === 'user' ? 'ml-auto bg-cyan/12 text-ink' : 'bg-base')}>{m.role === 'user' ? <p className="whitespace-pre-wrap text-[14px]">{m.text}</p> : <Rich text={m.text} />}</div>
          ))}
          {busy && <p className="text-[13px] text-dim">Thinking…</p>}
          {err && <p className="rounded-lg border border-err/30 bg-err/10 px-3 py-2 text-[13px] text-err">{err}</p>}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="flex gap-2 border-t border-line p-3">
          <textarea className={cx(inputCls, 'h-11 flex-1 resize-none py-2.5')} placeholder={ready ? `${AI_TASKS.find((t) => t[0] === task)![1]} — add details (optional)` : 'Assistant unavailable until the server is configured'} value={q} disabled={!ready} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} maxLength={4000} aria-label="Message" />
          <Button type="submit" variant="primary" disabled={!ready || busy}><Send size={15} />Send</Button>
        </form>
      </section>
      <Modal open={preview} onClose={() => setPreview(false)} title="Context sent to the assistant" wide><pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-lg bg-base p-3 font-mono text-[12px] text-dim scroll-thin">{context || 'No context.'}</pre></Modal>
    </div>
  );
}
