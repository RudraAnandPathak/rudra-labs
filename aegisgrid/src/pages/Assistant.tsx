import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Callout, PageHeader } from "../components/ui";
import { askAssistant, type AssistantAnswer, type ReportContext } from "../lib/assistantClient";
import { REPORT_KEY } from "../lib/report";

const EXAMPLES = [
  "Compare electricity access in India and Nigeria.",
  "What does the data show about renewable electricity in Brazil?",
  "Which infrastructure indicators are available for Kenya?",
  "Explain the difference between basic and safely managed water.",
  "How is internet use changing in Indonesia?",
  "What World Bank infrastructure projects are there in Bangladesh?",
  "What are the limitations of the power plant data?",
  "Summarise water and sanitation access in Ethiopia.",
];

interface Turn { q: string; a?: AssistantAnswer; error?: string; pending?: boolean }
const MODE_LABEL: Record<AssistantAnswer["mode"], string> = { ai: "AI summary of retrieved records", retrieval: "Retrieved records (AI unavailable)", offline: "Offline retrieval (no AI)" };

function loadReport(): ReportContext | null {
  try { const r = sessionStorage.getItem(REPORT_KEY); return r ? JSON.parse(r) as ReportContext : null; } catch { return null; }
}

export default function Assistant() {
  const [params] = useSearchParams();
  const [report, setReport] = useState<ReportContext | null>(() => (params.get("report") ? loadReport() : null));
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const busy = turns.some(t => t.pending);
  useEffect(() => { const el = scroller.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); }, [turns]);

  const ask = async (question: string) => {
    if (question.trim().length < 3 || busy) return;
    setQ("");
    setTurns(t => [...t, { q: question, pending: true }]);
    try {
      const a = await askAssistant(question, report);
      setTurns(t => t.map((x, i) => (i === t.length - 1 ? { q: question, a } : x)));
    } catch (e) {
      setTurns(t => t.map((x, i) => (i === t.length - 1 ? { q: question, error: (e as Error).message } : x)));
    }
  };

  return (
    <div>
      <PageHeader kicker="Module 12 · Research Assistant" title="Research Assistant">
        Answers are built from AegisGrid's own records: indicator values, dataset descriptions and explainer notes. Each answer separates retrieved data from background and interpretation, and cites dates, units and sources.
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="panel flex h-[72vh] min-h-[520px] flex-col">
          {report && (
            <div className="flex items-center justify-between gap-2 border-b border-rule bg-amber/5 px-4 py-2 text-xs">
              <span className="text-steel">Using report context: <b className="text-snow">{report.title}</b></span>
              <button className="chip" onClick={() => setReport(null)}>Remove</button>
            </div>
          )}
          <div ref={scroller} className="flex-1 space-y-6 overflow-auto p-5" aria-live="polite">
            {turns.length === 0 && (
              <div className="py-6 text-center">
                <p className="wide font-display text-2xl">What would you like to look into?</p>
                <div className="mx-auto mt-5 flex max-w-2xl flex-wrap justify-center gap-2">{EXAMPLES.map(e => <button key={e} className="chip" onClick={() => ask(e)}>{e}</button>)}</div>
              </div>
            )}
            {turns.map((t, i) => (
              <div key={i} className="space-y-3">
                <div className="ml-auto max-w-[85%] rounded-lg rounded-br-sm bg-volt/15 px-4 py-3 text-sm">{t.q}</div>
                {t.pending && <div className="flex items-center gap-2 text-sm text-fog"><span className="h-2 w-2 animate-ping rounded-full bg-volt" />Retrieving records and composing an answer…</div>}
                {t.error && <div role="alert" className="rounded-md border border-bad/30 bg-bad/5 p-3 text-sm text-bad">{t.error}</div>}
                {t.a && <AnswerView a={t.a} />}
              </div>
            ))}
          </div>
          <form className="flex gap-2 border-t border-rule p-3" onSubmit={e => { e.preventDefault(); ask(q); }}>
            <label htmlFor="ask" className="sr-only">Your question</label>
            <input id="ask" className="field flex-1" maxLength={600} placeholder="Ask about electricity, water, transport, connectivity or a country…" value={q} onChange={e => setQ(e.target.value)} />
            <button className="btn-primary" disabled={busy || q.trim().length < 3}>Ask</button>
          </form>
        </div>
        <aside className="space-y-4">
          <Callout title="How answers are produced">1. Your question is matched against AegisGrid records (keyword retrieval; countries are detected by name). 2. If the Cloudflare Workers AI model is available, it writes an answer using only those records. 3. Otherwise you get the retrieved records directly, which still works if the AI service is down.</Callout>
          <Callout tone="warn" title="Limitations">The assistant can be wrong, only knows what AegisGrid has loaded, and cannot browse the web. It will not discuss infrastructure vulnerabilities. Check the cited sources for anything important.</Callout>
          <Callout title="Privacy">Questions (and report context, if attached) are sent to AegisGrid's server and Cloudflare Workers AI to produce the answer. They are not stored by AegisGrid. Don't include personal information.</Callout>
        </aside>
      </div>
    </div>
  );
}

function AnswerView({ a }: { a: AssistantAnswer }) {
  return (
    <div className="max-w-[95%] rounded-lg rounded-bl-sm border border-rule bg-graphite p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${a.mode === "ai" ? "bg-volt/15 text-volt-2" : "bg-warn/15 text-warn"}`}>{MODE_LABEL[a.mode]}</span>
        {a.model && <span className="font-mono text-[10px] text-fog">{a.model}</span>}
        {a.countries.length > 0 && <span className="text-[11px] text-fog">Countries detected: {a.countries.join(", ")}</span>}
        {a.usedReport && <span className="text-[11px] text-amber">Report context used</span>}
      </div>
      {a.notice && <p className="mb-2 text-xs text-warn">{a.notice}</p>}
      <div className="space-y-3 text-sm leading-relaxed text-steel">{a.answer.split(/\n{2,}/).map((p, i) => <Para key={i} text={p} />)}</div>
      {a.citations.length > 0 && (
        <details className="mt-3 border-t border-rule pt-2" open={a.mode !== "ai"}>
          <summary className="cursor-pointer text-xs text-fog">Sources ({a.citations.length})</summary>
          <ol className="mt-2 space-y-1 text-xs">
            {a.citations.map(c => (
              <li key={c.n} className="flex gap-2">
                <span className="num text-fog">[{c.n}]</span>
                <span className={`rounded px-1 font-mono text-[9px] uppercase ${c.type === "data" ? "bg-volt/15 text-volt-2" : c.type === "explanation" ? "bg-violet/15 text-violet" : c.type === "report" ? "bg-amber/15 text-amber" : "bg-ok/10 text-ok"}`}>{c.type}</span>
                <span className="text-steel">{c.title} – {c.url && /^https:\/\//.test(c.url) ? <a className="link" href={c.url} target="_blank" rel="noopener noreferrer">{c.source}</a> : c.source}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

const HEAD = /^(#+\s*)?(\*\*)?(Retrieved data|Background|Interpretation|Relevant datasets|Limitations)(\*\*)?:?(\*\*)?$/i;
function Para({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div>
      {lines.map((l, i) => {
        const clean = l.replace(/^#+\s*/, "").replace(/\*\*/g, "");
        if (HEAD.test(l.trim())) return <p key={i} className="mb-1 font-mono text-[10.5px] uppercase tracking-wider text-volt-2">{clean.replace(/:$/, "")}</p>;
        return <p key={i} className={clean.startsWith("•") || clean.startsWith("- ") ? "pl-3" : ""}>{renderCites(clean.replace(/^- /, "• "))}</p>;
      })}
    </div>
  );
}

function renderCites(s: string) {
  return s.split(/(\[\d+\])/g).map((p, i) => (/^\[\d+\]$/.test(p) ? <span key={i} className="num mx-0.5 text-[11px] text-volt-2">{p}</span> : <span key={i}>{p}</span>));
}
