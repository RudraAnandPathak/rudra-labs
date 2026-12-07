"use client";
import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, FileSearch, Bot } from "lucide-react";
import { api, type DocFull } from "@/lib/client/api";
import type { Answer } from "@/lib/core/ai";
import { answerExtractive } from "@/lib/core/ai";
import { buildChunks } from "@/lib/core/retrieval";
import { getPrefs } from "@/lib/client/storage";
import { EvidenceTab } from "../evidence";
import { Spinner, Notice } from "../ui";

interface Turn { q: string; a?: Answer; error?: string; model?: string | null }
const SUGGEST = ["What is the EMD amount?", "What is the last date to submit the bid?", "What documents must I submit?", "What experience is required?", "What are the penalties for delay?"];

export function Assistant({ doc }: { doc: DocFull }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [useAi, setUseAi] = useState(false);
  const [aiUp, setAiUp] = useState(false);
  const chunks = useRef<ReturnType<typeof buildChunks> | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { const p = getPrefs(); api.health().then((h) => { setAiUp(h.services.ai); setUseAi(h.services.ai && p.aiEnabled && p.aiConsent); }).catch(() => undefined); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [turns]);

  const ask = async (question: string) => {
    const text = question.trim(); if (!text || busy) return;
    setQ(""); setBusy(true); setTurns((t) => [...t, { q: text }]);
    const done = (x: Partial<Turn>) => setTurns((t) => t.map((y, i) => (i === t.length - 1 ? { ...y, ...x } : y)));
    try {
      if (useAi) {
        const hist = turns.filter((t) => t.a?.answerable && t.a.mode === "ai").slice(-3).map((t) => ({ q: t.q, a: t.a!.text.slice(0, 1500) }));
        const r = await api.aiAsk(doc.id, text, hist);
        done({ a: r.answer, model: r.model });
      } else {
        chunks.current ??= buildChunks(await api.pages(doc.id));
        done({ a: answerExtractive(text, doc.analysis!, chunks.current) });
      }
    } catch (e) { done({ error: (e as Error).message }); } finally { setBusy(false); }
  };

  return (
    <div className="grid gap-4">
      <Notice>{useAi
        ? "Answers come from Gemini, but only from passages found in this tender. Each answer must cite a passage, and any figure in it must appear in that passage, or it is not shown."
        : aiUp ? "Gemini is switched off, so answers are taken straight from the extracted details and the closest passages. Turn Gemini on in Settings for written answers." : "The AI service is not set up here, so answers are taken straight from the extracted details and the closest passages."}</Notice>

      <div className="card card-pad grid gap-4" style={{ minHeight: 320 }}>
        {turns.length === 0 && (
          <div className="grid gap-3"><div className="flex items-center gap-2 mute"><Bot size={18} /> Ask about this tender</div>
            <div className="flex flex-wrap gap-2">{SUGGEST.map((s) => <button key={s} className="btn btn-sm" onClick={() => void ask(s)}>{s}</button>)}</div></div>
        )}
        <div className="grid gap-5" aria-live="polite">
          {turns.map((t, i) => (
            <div key={i} className="grid gap-2 rise">
              <div className="justify-self-end max-w-[85%] rounded-2xl px-4 py-2.5" style={{ background: "color-mix(in srgb, var(--blue) 22%, transparent)" }}>{t.q}</div>
              {t.error ? <p role="alert" style={{ color: "var(--bad)" }}>{t.error}</p> : !t.a ? <div className="flex items-center gap-2 mute"><Spinner /> Searching the tender</div> : (
                <div className="grid gap-2.5 max-w-[92%]">
                  <div className="flex flex-wrap items-center gap-2">
                    {t.a.mode === "ai" && <span className="badge b-ai"><Sparkles size={12} /> Gemini, from cited passages</span>}
                    {t.a.mode === "extractive" && <span className="badge b-info"><FileSearch size={12} /> From the document</span>}
                    {t.a.mode === "none" && <span className="badge b-warn">Not found in the document</span>}
                  </div>
                  <p className="break-words">{t.a.text}</p>
                  {t.a.points.length > 0 && <ul className="grid gap-2 list-none p-0 m-0">{t.a.points.map((p, k) => <li key={k} className="quote text-sm">{p.text.slice(0, 420)}<div className="mt-1.5"><EvidenceTab evidence={[p.ref]} /></div></li>)}</ul>}
                  {t.a.mode === "ai" && t.a.citations.length > 0 && <div className="flex flex-wrap items-center gap-2 text-sm"><span className="hint">Sources</span>{t.a.citations.map((c, k) => <EvidenceTab key={k} evidence={[c]} />)}</div>}
                  <p className="hint">Based on the tender text only. It is not legal advice and may be wrong. Confirm with the issuing authority.</p>
                </div>
              )}
            </div>
          ))}
          <div ref={end} />
        </div>
      </div>

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
        <label htmlFor="q" className="sr-only">Your question</label>
        <input id="q" className="input" value={q} maxLength={500} placeholder="Ask a question about this tender" onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-primary" disabled={busy || q.trim().length < 3}>{busy ? <Spinner /> : <Send size={16} />} Ask</button>
      </form>
    </div>
  );
}
