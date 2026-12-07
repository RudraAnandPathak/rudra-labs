import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { ask, type Answer } from "../lib/assistant";
import { Callout, Loading, Page, PageHeader } from "../components/ui";
import { doiUrl } from "../lib/format";

const EXAMPLES = ["What does the literature say about CRISPR off-target effects?", "How are transformers used for protein structure prediction?", "What methods are used to detect gravitational waves?", "What are the uncertainties in climate model projections?"];

function Cited({ text, onCite }: { text: string; onCite: (n: number) => void }) {
  const parts: ReactNode[] = []; let last = 0; const re = /\[(\d+)\]/g; let m: RegExpExecArray | null;
  while ((m = re.exec(text))) { if (m.index > last) parts.push(text.slice(last, m.index)); const n = Number(m[1]); parts.push(<button key={m.index} className="mono mx-0.5 rounded bg-violet/25 px-1.5 py-0.5 align-baseline text-[11px] text-violet2 hover:bg-violet/40" onClick={() => onCite(n)} aria-label={`Show source ${n}`}>{n}</button>); last = m.index + m[0].length; }
  parts.push(text.slice(last)); return <>{parts}</>;
}

export default function Assistant() {
  const corpus = useCorpus(); const [q, setQ] = useState(""); const [busy, setBusy] = useState(false); const [log, setLog] = useState<Answer[]>([]); const refs = useRef<Record<string, HTMLElement | null>>({});
  const submit = async (e?: FormEvent, text = q) => { e?.preventDefault(); const t = text.trim(); if (!corpus || t.length < 5 || busy) return; setBusy(true); setQ("");
    try { const a = await ask(corpus, t.slice(0, 500)); setLog(l => [a, ...l]); } finally { setBusy(false); } };
  return (<><PageHeader eyebrow="Research assistant" title="Ask a question, get cited evidence">
    The assistant looks up papers in the index first and answers only from what it finds. Every statement carries a numbered citation you can open. It reads titles, metadata and abstracts, not full papers.</PageHeader>
    <Page><div className="mx-auto max-w-3xl">
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row"><label htmlFor="aq" className="sr-only">Your question</label>
        <input id="aq" className="input text-base" placeholder="e.g. What do studies report about graphene's thermal conductivity?" value={q} maxLength={500} onChange={e => setQ(e.target.value)} disabled={!corpus} />
        <button className="btn btn-primary sm:w-28 justify-center" type="submit" disabled={busy || !corpus || q.trim().length < 5}>{busy ? "Working…" : "Ask"}</button></form>
      <div className="mt-3 flex flex-wrap gap-2">{EXAMPLES.map(x => <button key={x} className="chip text-left" onClick={() => submit(undefined, x)} disabled={busy || !corpus}>{x}</button>)}</div>
      <div className="mt-5"><Callout title="How to read answers" tone="warn">Answers summarise what retrieved papers report. A single paper's conclusion is not established fact, and the assistant may miss relevant work that is not in the index. Check the cited sources before relying on any statement.</Callout></div>
      {busy && <Loading label="Retrieving evidence and writing a cited answer" />}
      <div className="mt-6 flex flex-col gap-6">{log.map(a => { const id = a.at; return (
        <article key={id} className="panel p-5"><div className="eyebrow">Question</div><h2 className="mt-1 text-xl leading-snug">{a.question}</h2>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs"><span className={`chip ${a.mode === "model" ? "chip-on" : ""}`}>{a.mode === "model" ? `Written by language model (${(a.model ?? "").split("/").pop()}) from retrieved abstracts` : a.mode === "retrieval" ? "Retrieval only: verbatim passages" : "No matching evidence"}</span>{a.evidence.length > 0 && <span className="text-dim">{a.evidence.length} papers retrieved</span>}</div>
          <p className="mt-3 text-[15px] leading-relaxed text-silver"><Cited text={a.text} onCite={n => refs.current[`${id}-${n}`]?.scrollIntoView({ behavior: "smooth", block: "center" })} /></p>
          {a.notice && <p className="mt-2 text-xs text-amber">{a.notice}</p>}
          {a.evidence.length > 0 && <><h3 className="mt-5 text-sm uppercase tracking-wider text-mute">Sources</h3><ol className="mt-2 flex flex-col gap-2">{a.evidence.map(e => (
            <li key={e.n} ref={el => { refs.current[`${id}-${e.n}`] = el; }} className="rounded-xl border border-line bg-ink p-3 text-sm"><div className="flex gap-2"><span className="mono text-violet2">[{e.n}]</span><div>
              <Link to={`/paper/${e.id}`} className="font-serif text-[15px] text-bright">{e.title}</Link>
              <div className="text-xs text-mute">{e.authors} · {e.year}{e.venue ? ` · ${e.venue}` : ""} · {e.kind}{e.doi && <> · <a href={doiUrl(e.doi)!} target="_blank" rel="noopener noreferrer">DOI {e.doi}</a></>}</div>
              <blockquote className="mt-2 border-l-2 border-violet/50 pl-3 text-xs leading-relaxed text-mute">{e.passage}</blockquote></div></div></li>))}</ol></>}
        </article>); })}
        {!log.length && !busy && <p className="text-center text-sm text-dim">Your questions and answers appear here. NeuroScope has no accounts and keeps no history; this list lives only in this browser tab.</p>}</div>
    </div></Page></>);
}
