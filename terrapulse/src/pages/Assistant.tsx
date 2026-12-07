import { useEffect, useRef, useState } from "react";
import { Callout, PageHeader } from "../components/ui";
import { askAssistant, type AssistantAnswer } from "../lib/assistantClient";

const EXAMPLES = [
  "Why are global temperatures increasing?",
  "What is happening to forest coverage in India?",
  "Compare environmental indicators between India and Brazil.",
  "What does atmospheric methane concentration indicate?",
  "Summarize recent wildfire observations in Australia.",
  "Explain the relationship between deforestation and climate change.",
  "How fast is Arctic sea ice declining?",
  "What do the CMIP6 projections show for Nigeria?",
];

interface Turn { q: string; a?: AssistantAnswer; error?: string; pending?: boolean }

const MODE_LABEL: Record<AssistantAnswer["mode"], string> = {
  ai: "AI summary of retrieved data", retrieval: "Retrieved data (AI unavailable)", offline: "Offline retrieval (no AI)",
};

export default function Assistant() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const busy = turns.some(t => t.pending);
  useEffect(() => { const el = scroller.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); }, [turns]);

  const ask = async (question: string) => {
    if (!question.trim() || busy) return;
    setQ("");
    setTurns(t => [...t, { q: question, pending: true }]);
    try {
      const a = await askAssistant(question);
      setTurns(t => t.map((x, i) => (i === t.length - 1 ? { q: question, a } : x)));
    } catch (e) {
      setTurns(t => t.map((x, i) => (i === t.length - 1 ? { q: question, error: (e as Error).message } : x)));
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Module 11 · AI Research Assistant" title={<>Ask the <span className="italic text-cyan">data</span></>}
        intro="Questions are answered from TerraPulse's own datasets and a curated set of scientific explainers. Every answer separates retrieved facts, scientific background and interpretation, and cites its sources." />
      <div className="mx-auto grid max-w-7xl gap-6 px-4 md:px-8 lg:grid-cols-[1fr_300px]">
        <div className="card flex h-[72vh] min-h-[520px] flex-col">
          <div ref={scroller} className="flex-1 space-y-6 overflow-auto p-5" aria-live="polite">
            {turns.length === 0 && (
              <div className="py-6 text-center">
                <p className="font-display text-2xl text-ink">What would you like to investigate?</p>
                <div className="mx-auto mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
                  {EXAMPLES.map(e => <button key={e} className="chip" onClick={() => ask(e)}>{e}</button>)}
                </div>
              </div>
            )}
            {turns.map((t, i) => (
              <div key={i} className="space-y-3">
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-forest-2 px-4 py-3 text-sm text-ink">{t.q}</div>
                {t.pending && <div className="flex items-center gap-2 text-sm text-mute"><span className="h-2 w-2 animate-ping rounded-full bg-lime" />Retrieving datasets and composing an answer…</div>}
                {t.error && <div role="alert" className="rounded-xl border border-alert/30 bg-alert/5 p-3 text-sm text-alert">{t.error}</div>}
                {t.a && <AnswerView a={t.a} />}
              </div>
            ))}
          </div>
          <form className="flex gap-2 border-t border-line p-3" onSubmit={e => { e.preventDefault(); ask(q); }}>
            <label htmlFor="ask" className="sr-only">Your question</label>
            <input id="ask" className="field flex-1" maxLength={600} placeholder="Ask about temperature, CO₂, forests, fires, oceans, water, or a country…" value={q} onChange={e => setQ(e.target.value)} />
            <button className="btn-primary" disabled={busy || q.trim().length < 3}>Ask</button>
          </form>
        </div>
        <aside className="space-y-4">
          <Callout title="How answers are produced">1. Your question is matched against TerraPulse datasets, computed statistics and explainer notes (keyword retrieval; countries are detected by name). 2. Google Gemini writes an answer using only that evidence; if Gemini is unavailable, Cloudflare Workers AI is tried instead. 3. If neither returns a valid answer, you receive the retrieved evidence directly.</Callout>
          <Callout title="What is sent to Google">Your question and the retrieved TerraPulse evidence (public scientific data) are sent to the Google Gemini API to write the answer. Do not include personal information in questions.</Callout>
          <Callout tone="warn" title="Limitations">The assistant can be wrong. It only knows what TerraPulse has loaded, cannot browse the web and does not make causal claims from correlations. Check the cited sources for anything important.</Callout>
        </aside>
      </div>
    </div>
  );
}

function AnswerView({ a }: { a: AssistantAnswer }) {
  const paragraphs = a.answer.split(/\n{2,}/);
  return (
    <div className="max-w-[95%] rounded-2xl rounded-bl-sm border border-line bg-charcoal/70 p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${a.mode === "ai" ? "bg-cyan/15 text-cyan" : "bg-warn/15 text-warn"}`}>{MODE_LABEL[a.mode]}</span>
        {a.model && <span className="font-mono text-[10px] text-mute">{a.provider ? `${a.provider} · ` : ""}{a.model}</span>}
        {a.countries.length > 0 && <span className="text-[11px] text-mute">Countries detected: {a.countries.join(", ")}</span>}
      </div>
      {a.notice && <p className="mb-2 text-xs text-warn">{a.notice}</p>}
      <div className="space-y-3 text-sm leading-relaxed text-ink-2">
        {paragraphs.map((p, i) => <Para key={i} text={p} />)}
      </div>
      {a.citations.length > 0 && (
        <details className="mt-3 border-t border-line pt-2" open={a.mode !== "ai"}>
          <summary className="cursor-pointer text-xs text-mute">Sources ({a.citations.length})</summary>
          <ol className="mt-2 space-y-1 text-xs">
            {a.citations.map(c => (
              <li key={c.n} id={`c-${c.n}`} className="flex gap-2">
                <span className="num text-mute">[{c.n}]</span>
                <span className={`rounded px-1 font-mono text-[9px] uppercase ${c.type === "data" ? "bg-cyan/15 text-cyan" : c.type === "explanation" ? "bg-violet/15 text-violet" : "bg-lime/10 text-lime"}`}>{c.type}</span>
                <span className="text-ink-2">{c.title} – {c.url ? <a className="link" href={c.url} target="_blank" rel="noopener noreferrer">{c.source}</a> : c.source}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

function Para({ text }: { text: string }) {
  const lines = text.split("\n");
  const head = /^(#+\s*)?(\*\*)?(Retrieved data|Scientific (background|explanation)|Interpretation|TerraPulse interpretation|Relevant datasets|Limitations)[:]?(\*\*)?:?$/i.test(lines[0].trim());
  return (
    <div>
      {lines.map((l, i) => {
        const clean = l.replace(/^#+\s*/, "").replace(/\*\*/g, "");
        if (i === 0 && head) return <p key={i} className="mb-1 text-[11px] font-medium uppercase tracking-wider text-lime-dim">{clean.replace(/:$/, "")}</p>;
        return <p key={i} className={clean.startsWith("•") || clean.startsWith("- ") ? "pl-3" : ""}>{renderCites(clean.replace(/^- /, "• "))}</p>;
      })}
    </div>
  );
}

/** Turns [1], [1, 3] and [2-4] into links to the numbered sources. */
function renderCites(s: string) {
  const parts = s.split(/(\[\d+(?:\s*[,–-]\s*\d+)*\])/g);
  return parts.map((p, i) => {
    if (!/^\[\d/.test(p)) return <span key={i}>{p}</span>;
    const first = p.match(/\d+/)![0];
    return <a key={i} href={`#c-${first}`} className="num mx-0.5 text-[11px] text-cyan">{p}</a>;
  });
}
