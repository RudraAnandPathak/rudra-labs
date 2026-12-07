"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Bookmark, BookmarkCheck, ExternalLink, GitCompare, Sparkles } from "lucide-react";
import { AiLabel, Button, Chip, Disclaimer, Empty, ErrorState, Ident, Input, LoadingBlock, ModeToggle, Panel, PanelTitle, SourceNote } from "@/components/ui";
import { AnalysisView, type AnalysisResponse } from "@/components/AnalysisView";
import { CompareTray } from "@/components/CompareTray";
import { ApiClientError, apiPost } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import type { Publication } from "@/lib/types";
import { useWorkspace, ws } from "@/lib/workspace";

const FOCUS = [
  "",
  "Summarise the paper",
  "Explain the methodology step by step",
  "Explain the statistical results",
  "Identify study limitations",
  "Identify the research objectives",
];

interface TermResult {
  term: string;
  definition: string;
  explanation: string;
  relatedTerms?: string[];
  commonMisconception?: string | null;
  model: string;
  note: string;
}

function PaperView() {
  const id = useSearchParams().get("id") ?? "";
  const w = useWorkspace();
  const { data, error, loading, reload } = useApi<{ publication: Publication; retrievedAt: string; source: { name: string; url: string } }>(id ? "publications/get" : null, { id });
  const p = data?.publication;
  const [focus, setFocus] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiErr, setAiErr] = useState<ApiClientError | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [term, setTerm] = useState("");
  const [termBusy, setTermBusy] = useState(false);
  const [termRes, setTermRes] = useState<TermResult | null>(null);
  const [termErr, setTermErr] = useState<ApiClientError | null>(null);

  useEffect(() => {
    if (p) ws.visit({ type: "publication", id: p.id, label: p.title, href: `/research/paper/?id=${encodeURIComponent(p.id)}` });
  }, [p]);
  useEffect(() => {
    // Show the most recent saved analysis for this paper in the current mode, if any.
    if (!p) return;
    const prev = w.analyses.find((a) => a.paperId === p.id && a.mode === w.mode);
    setAnalysis(prev ? (prev.result as AnalysisResponse) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.id, w.mode]);

  async function analyse() {
    if (!p) return;
    setBusy(true);
    setAiErr(null);
    try {
      const r = await apiPost<AnalysisResponse>("ai/analyze", {
        mode: w.mode,
        focus,
        paper: { id: p.id, title: p.title, authors: p.authorString, journal: p.journal, year: p.pubYear, doi: p.doi, url: p.url, abstract: p.abstract ?? "", fullTextExcerpt: excerpt },
      });
      setAnalysis(r);
      ws.addAnalysis({ paperId: p.id, title: p.title, mode: w.mode, result: r });
    } catch (e) {
      setAiErr(e as ApiClientError);
    } finally {
      setBusy(false);
    }
  }

  async function explain(e: React.FormEvent) {
    e.preventDefault();
    if (!term.trim()) return;
    setTermBusy(true);
    setTermErr(null);
    try {
      const ctxSentence = p?.abstract?.split(/(?<=\.)\s/).find((s) => s.toLowerCase().includes(term.toLowerCase())) ?? "";
      setTermRes(await apiPost<TermResult>("ai/explain", { term, context: ctxSentence, mode: w.mode }));
    } catch (er) {
      setTermErr(er as ApiClientError);
    } finally {
      setTermBusy(false);
    }
  }

  if (!id) return <Empty title="No publication selected.">Open a paper from the <a className="text-cyan" href="/research/">research explorer</a>.</Empty>;
  if (loading) return <LoadingBlock label="Retrieving publication record" lines={8} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!p) return null;
  const saved = ws.isSaved(w, p.id);
  const inCompare = w.compare.some((x) => x.id === p.id);

  return (
    <>
      <a href="/research/" className="text-sm text-muted hover:text-soft">
        Research explorer
      </a>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-6 mt-3">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2 mb-3">
            <Chip tone={p.source === "PPR" ? "warn" : "neutral"}>{p.source === "PPR" ? "Preprint (not peer reviewed)" : p.sourceLabel}</Chip>
            {p.pubTypes.slice(0, 3).map((t) => (
              <Chip key={t}>{t}</Chip>
            ))}
            {p.isOpenAccess && <Chip tone="ok">Open access</Chip>}
          </div>
          <h1 className="font-serif text-[1.9rem] md:text-[2.3rem] leading-[1.15] text-white">{p.title}</h1>
          <p className="text-soft/75 mt-3 text-[14.5px]">{p.authors.join(", ") || p.authorString}</p>
          <p className="text-muted text-sm mt-1">{[p.journal, p.pubDate ?? p.pubYear].filter(Boolean).join(", ")}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3">
            {p.doi && <Ident href={`https://doi.org/${p.doi}`}>DOI {p.doi}</Ident>}
            {p.pmid && <Ident href={`https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`}>PMID {p.pmid}</Ident>}
            {p.pmcid && <Ident href={`https://pmc.ncbi.nlm.nih.gov/articles/${p.pmcid}/`}>{p.pmcid}</Ident>}
          </div>
          <div className="flex flex-wrap gap-2 mt-5">
            <Button onClick={() => ws.toggleSave(p)} aria-pressed={saved} className={saved ? "border-cyan/50 text-cyan" : ""}>
              {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />} {saved ? "Saved to workspace" : "Save"}
            </Button>
            <Button onClick={() => ws.toggleCompare(p)} aria-pressed={inCompare} disabled={!inCompare && w.compare.length >= 5}>
              <GitCompare size={16} /> {inCompare ? "Remove from comparison" : "Add to comparison"}
            </Button>
            <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm text-soft hover:text-white border border-line">
              <ExternalLink size={15} /> Original publication
            </a>
          </div>

          <section className="mt-8" aria-labelledby="abs">
            <h2 id="abs" className="text-[17px] text-white font-medium mb-3">
              Abstract
            </h2>
            {p.abstract ? (
              <div className="reading text-soft/90 whitespace-pre-line">{p.abstract}</div>
            ) : (
              <p className="text-muted">This record has no abstract. AI analysis needs an abstract; open the original publication instead.</p>
            )}
          </section>

          {(p.meshTerms.length > 0 || p.keywords.length > 0) && (
            <section className="mt-6">
              <h2 className="text-[15px] text-white font-medium mb-2">Subject headings and keywords</h2>
              <div className="flex flex-wrap gap-1.5">
                {[...p.meshTerms, ...p.keywords].slice(0, 24).map((t, i) => (
                  <a key={t + i} href={`/research/?q=${encodeURIComponent(`"${t}"`)}`} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-soft/80 hover:border-cyan/50 hover:text-cyan">
                    {t}
                  </a>
                ))}
              </div>
            </section>
          )}
          {p.fullTextUrls.length > 0 && (
            <section className="mt-6">
              <h2 className="text-[15px] text-white font-medium mb-2">Full-text links</h2>
              <ul className="text-sm space-y-1">
                {p.fullTextUrls.map((f) => (
                  <li key={f.url}>
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-cyan hover:underline">
                      {f.label}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="mt-6">
            <SourceNote sources={[data!.source]} retrievedAt={data!.retrievedAt} />
          </div>

          <section className="mt-10" aria-labelledby="analyst">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 id="analyst" className="font-serif text-2xl text-white">
                AI research analyst
              </h2>
              <ModeToggle mode={w.mode} onChange={ws.setMode} />
            </div>
            {!analysis && !busy && (
              <p className="text-sm text-muted mb-4 max-w-[68ch]">
                Gemini reads only the text on this page and explains objectives, methods, findings, statistics and limitations. It separates what the study reported from how the authors interpret it.
              </p>
            )}
            <div className="flex flex-col md:flex-row gap-3 md:items-end mb-3">
              <label className="flex flex-col gap-1.5 flex-1">
                <span className="text-[13px] text-muted">Focus (optional)</span>
                <select value={focus} onChange={(e) => setFocus(e.target.value)} className="h-10 rounded-lg bg-navy/70 border border-line px-2.5 text-sm">
                  {FOCUS.map((f) => (
                    <option key={f} value={f}>
                      {f || "Full analysis"}
                    </option>
                  ))}
                </select>
              </label>
              <Button variant="ai" onClick={analyse} disabled={busy || !p.abstract}>
                <Sparkles size={16} /> {busy ? "Analysing…" : analysis ? "Analyse again" : "Analyse this paper"}
              </Button>
            </div>
            <details className="mb-5">
              <summary className="text-[13px] text-muted cursor-pointer hover:text-soft">Add text from the full paper for deeper methodology analysis</summary>
              <textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value.slice(0, 20000))}
                rows={6}
                placeholder="Paste the methods or results section here (up to 20,000 characters). It is sent to the analyst together with the abstract."
                className="mt-2 w-full rounded-lg bg-navy/70 border border-line p-3 text-sm font-serif"
              />
              <p className="text-xs text-muted mt-1">{excerpt.length.toLocaleString("en")} / 20,000 characters</p>
            </details>
            {busy && <LoadingBlock label="Gemini is reading the publication" lines={6} />}
            {aiErr && <ErrorState error={aiErr} onRetry={analyse} />}
            {analysis && !busy && <AnalysisView r={analysis} />}
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <Panel>
            <PanelTitle>Explain a term</PanelTitle>
            <form onSubmit={explain} className="flex gap-2">
              <div className="flex-1">
                <Input aria-label="Scientific term" placeholder="e.g. hazard ratio" value={term} onChange={(e) => setTerm(e.target.value)} />
              </div>
              <Button type="submit" variant="ai" disabled={termBusy || !term.trim()}>
                {termBusy ? "…" : "Explain"}
              </Button>
            </form>
            {termErr && <div className="mt-3"><ErrorState error={termErr} compact /></div>}
            {termRes && (
              <div className="ai-surface rounded-r-xl p-4 mt-4 text-[14px]">
                <AiLabel />
                <p className="text-white mt-2">{termRes.term}</p>
                <p className="text-soft/90 mt-1">{termRes.definition}</p>
                <p className="text-soft/80 mt-2">{termRes.explanation}</p>
                {termRes.commonMisconception && <p className="text-soft/80 mt-2"><span className="text-[#b9a3ff]">Common misconception: </span>{termRes.commonMisconception}</p>}
                {termRes.relatedTerms?.length ? <p className="text-xs text-muted mt-2">Related: {termRes.relatedTerms.join(", ")}</p> : null}
                <p className="text-xs text-muted mt-2">{termRes.note}</p>
              </div>
            )}
          </Panel>
          <Panel>
            <PanelTitle>Keep exploring</PanelTitle>
            <ul className="text-sm space-y-2">
              <li><a className="text-cyan hover:underline" href={`/assistant/?paper=${encodeURIComponent(p.id)}`}>Ask the assistant about this paper</a></li>
              <li><a className="text-cyan hover:underline" href={`/reports/?paper=${encodeURIComponent(p.id)}`}>Create a report from this paper</a></li>
              {p.meshTerms[0] && <li><a className="text-cyan hover:underline" href={`/graph/?q=${encodeURIComponent(p.meshTerms[0])}`}>Open &ldquo;{p.meshTerms[0]}&rdquo; in the knowledge graph</a></li>}
            </ul>
          </Panel>
          <Disclaimer>SynBioX supports education and research. Nothing here is medical advice; a single study does not establish scientific consensus.</Disclaimer>
        </aside>
      </div>
      <CompareTray />
    </>
  );
}

export default function PaperPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <PaperView />
    </Suspense>
  );
}
