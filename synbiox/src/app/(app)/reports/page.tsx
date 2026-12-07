"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, FileText, Sparkles } from "lucide-react";
import { AiLabel, Button, Chip, Empty, ErrorState, Input, LoadingBlock, PageHeader, Panel, PanelTitle, Select, cx } from "@/components/ui";
import type { AnalysisResponse } from "@/components/AnalysisView";
import type { ComparisonResponse } from "@/components/ComparisonView";
import { ApiClientError, apiGet, apiPost } from "@/lib/api";
import { LAST_GRAPH_KEY } from "@/lib/graph";
import { citation, downloadText, exportDocx, exportPdf, tableToCsv, toCsv, type Block, type ReportModel } from "@/lib/report";
import type { GEdge, GNode, Publication, Trial } from "@/lib/types";
import { useWorkspace, ws } from "@/lib/workspace";

const SECTION_KEYS = [
  ["overview", "Research overview"],
  ["background", "Scientific background"],
  ["findings", "Key findings"],
  ["comparison", "Research comparison"],
  ["relationships", "Biomedical relationships"],
  ["trials", "Clinical trial information"],
  ["ai", "AI-generated explanation"],
  ["references", "References"],
] as const;
type SectionKey = (typeof SECTION_KEYS)[number][0];

function ReportBuilder() {
  const sp = useSearchParams();
  const w = useWorkspace();
  const paperParam = sp.get("paper");
  const [title, setTitle] = useState("SynBioX research report");
  const [subtitle, setSubtitle] = useState("");
  const [author, setAuthor] = useState("");
  const [background, setBackground] = useState("");
  const [extra, setExtra] = useState<Publication[]>([]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [sections, setSections] = useState<Set<SectionKey>>(new Set(SECTION_KEYS.map(([k]) => k)));
  const [comparisonId, setComparisonId] = useState("");
  const [trialQuery, setTrialQuery] = useState("");
  const [trials, setTrials] = useState<Trial[]>([]);
  const [trialsBusy, setTrialsBusy] = useState(false);
  const [graph, setGraph] = useState<{ savedAt: string; nodes: GNode[]; edges: GEdge[] } | null>(null);
  const [analysing, setAnalysing] = useState<string | null>(null);
  const [err, setErr] = useState<ApiClientError | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LAST_GRAPH_KEY);
      if (raw) setGraph(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    if (!paperParam) return;
    apiGet<{ publication: Publication }>("publications/get", { id: paperParam })
      .then((r) => {
        setExtra([r.publication]);
        setChosen((s) => new Set(s).add(r.publication.id));
        setTitle(`Research report: ${r.publication.title.slice(0, 90)}`);
      })
      .catch((e) => setErr(e));
  }, [paperParam]);
  useEffect(() => {
    if (!comparisonId && w.comparisons[0]) setComparisonId(w.comparisons[0].id);
  }, [w.comparisons, comparisonId]);

  const pool = useMemo(() => {
    const m = new Map<string, Publication>();
    extra.forEach((p) => m.set(p.id, p));
    w.saved.forEach((s) => m.set(s.pub.id, s.pub));
    return [...m.values()];
  }, [extra, w.saved]);
  const pubs = pool.filter((p) => chosen.has(p.id));
  const analysisFor = (p: Publication) => (w.analyses.find((a) => a.paperId === p.id && a.mode === w.mode) ?? w.analyses.find((a) => a.paperId === p.id))?.result as AnalysisResponse | undefined;
  const comparison = w.comparisons.find((c) => c.id === comparisonId)?.result as ComparisonResponse | undefined;

  async function analyse(p: Publication) {
    setAnalysing(p.id);
    setErr(null);
    try {
      const r = await apiPost<AnalysisResponse>("ai/analyze", { mode: w.mode, paper: { id: p.id, title: p.title, authors: p.authorString, journal: p.journal, year: p.pubYear, doi: p.doi, url: p.url, abstract: p.abstract ?? "" } });
      ws.addAnalysis({ paperId: p.id, title: p.title, mode: w.mode, result: r });
    } catch (e) {
      setErr(e as ApiClientError);
    } finally {
      setAnalysing(null);
    }
  }

  async function loadTrials() {
    if (!trialQuery.trim()) return;
    setTrialsBusy(true);
    try {
      const r = await apiGet<{ results: Trial[] }>("trials/search", { condition: trialQuery, pageSize: 8, sort: "relevance" });
      setTrials(r.results);
    } catch (e) {
      setErr(e as ApiClientError);
    } finally {
      setTrialsBusy(false);
    }
  }

  const pubKey = pubs.map((p) => p.id).join();
  const model: ReportModel = useMemo(() => {
    const out: ReportModel = { title, subtitle: subtitle || undefined, author: author || undefined, createdAt: new Date().toISOString(), sections: [], references: [] };
    const refIndex = (p: Publication) => pubs.findIndex((x) => x.id === p.id) + 1;
    if (sections.has("overview") && pubs.length) {
      out.sections.push({
        heading: "Research overview",
        blocks: [
          { type: "p", text: `This report covers ${pubs.length} publication${pubs.length > 1 ? "s" : ""} retrieved from ${[...new Set(pubs.map((p) => p.provider))].join(" and ")}.` },
          { type: "table", head: ["#", "Title", "Journal", "Year", "Type"], rows: pubs.map((p) => [String(refIndex(p)), p.title, p.journal ?? "-", p.pubYear ?? "-", p.source === "PPR" ? "Preprint" : p.pubTypes[0] ?? "-"]) },
        ],
      });
    }
    if (sections.has("background") && background.trim()) out.sections.push({ heading: "Scientific background", blocks: background.split(/\n{2,}/).map((t) => ({ type: "p", text: t.trim() }) as Block) });
    if (sections.has("findings") && pubs.length) {
      const blocks: Block[] = [];
      for (const p of pubs) {
        const a = analysisFor(p);
        if (a?.analysis.keyFindings?.length) {
          blocks.push({ type: "p", text: `[${refIndex(p)}] ${p.title}` });
          blocks.push({ type: "ai", text: a.analysis.keyFindings.map((f) => `- ${f.finding}${f.evidence ? ` (${f.evidence})` : ""}`).join("\n") });
        } else if (p.abstract) {
          blocks.push({ type: "p", text: `[${refIndex(p)}] ${p.title.replace(/\.$/, "")}. Abstract: ${p.abstract.slice(0, 1200)}${p.abstract.length > 1200 ? "..." : ""}` });
        }
      }
      if (blocks.length) out.sections.push({ heading: "Key findings", blocks: [...blocks, { type: "note", text: "Findings marked AI-generated were extracted by Gemini from abstracts only. Others quote the published abstract." }] });
    }
    if (sections.has("comparison") && comparison) {
      const labels = Object.keys(comparison.labels);
      out.sections.push({
        heading: "Research comparison",
        blocks: [
          { type: "p", text: labels.map((l) => `${l}: ${comparison.labels[l].title}`).join("; ") },
          { type: "table", head: ["Dimension", ...labels], rows: (comparison.comparison.dimensions ?? []).map((d) => [d.dimension, ...labels.map((l) => d.cells?.[l] ?? "-")]) },
          ...(comparison.comparison.overallSynthesis ? [{ type: "ai", text: comparison.comparison.overallSynthesis } as Block] : []),
          { type: "note", text: comparison.disclaimer },
        ],
      });
    }
    if (sections.has("relationships") && graph?.edges.length) {
      const name = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id;
      out.sections.push({
        heading: "Biomedical relationships",
        blocks: [
          { type: "p", text: `Relationships from the SynBioX knowledge graph session saved ${new Date(graph.savedAt).toLocaleString("en-GB")}. Each was retrieved from the source shown.` },
          { type: "table", head: ["From", "Relationship", "To", "Source"], rows: graph.edges.filter((e) => e.type !== "mentions").slice(0, 40).map((e) => [name(e.source), `${e.label}${typeof e.score === "number" ? ` (score ${e.score.toFixed(2)})` : ""}`, name(e.target), e.provenance.name]) },
          { type: "note", text: "Association scores summarise evidence strength and do not establish causation." },
        ],
      });
    }
    if (sections.has("trials") && trials.length) {
      out.sections.push({
        heading: "Clinical trial information",
        blocks: [
          { type: "table", head: ["NCT ID", "Title", "Status", "Phase", "Sponsor"], rows: trials.map((t) => [t.nctId, t.title, t.status.replace(/_/g, " ").toLowerCase(), t.phases.join("/") || "-", t.sponsor ?? "-"]) },
          { type: "note", text: `From ClinicalTrials.gov (query: "${trialQuery}"). A registered trial is not evidence that an intervention is safe or effective.` },
        ],
      });
    }
    if (sections.has("ai") && pubs.length) {
      const blocks: Block[] = [];
      for (const p of pubs) {
        const a = analysisFor(p);
        if (a?.analysis.summary) blocks.push({ type: "ai", text: `[${refIndex(p)}] ${a.analysis.summary}${a.analysis.limitations?.length ? `\nLimitations: ${a.analysis.limitations.map((l) => l.limitation).join("; ")}` : ""}${a.analysis.consensusNote ? `\n${a.analysis.consensusNote}` : ""}` });
      }
      if (blocks.length) out.sections.push({ heading: "AI-generated explanation", blocks });
    }
    if (sections.has("references")) out.references = pubs;
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, subtitle, author, background, pubKey, sections, comparison, graph, trials, w.analyses, w.mode]);

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/-$/, "") || "synbiox-report";
  async function run(kind: "pdf" | "docx" | "csv") {
    setExporting(kind);
    try {
      if (kind === "pdf") await exportPdf(model, `${slug}.pdf`);
      else if (kind === "docx") await exportDocx(model, `${slug}.docx`);
      else {
        downloadText(`${slug}-references.csv`, toCsv(pubs), "text/csv");
        if (trials.length) downloadText(`${slug}-trials.csv`, tableToCsv(["nct_id", "title", "status", "phases", "sponsor", "start", "completion", "url"], trials.map((t) => [t.nctId, t.title, t.status, t.phases.join("/"), t.sponsor ?? "", t.startDate ?? "", t.completionDate ?? "", t.url])), "text/csv");
      }
    } finally {
      setExporting(null);
    }
  }

  return (
    <>
      <PageHeader title="Report generation" description="Assemble publications, AI analyses, comparisons, knowledge-graph relationships and trials into a branded report. Download it as PDF or Word, or export the data as CSV." />
      {err && <div className="mb-4"><ErrorState error={err} /></div>}
      <div className="grid xl:grid-cols-[420px_minmax(0,1fr)] gap-6">
        <div className="flex flex-col gap-5">
          <Panel>
            <PanelTitle>Details</PanelTitle>
            <div className="flex flex-col gap-3">
              <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
              <Input label="Subtitle (optional)" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
              <Input label="Prepared for (optional)" value={author} onChange={(e) => setAuthor(e.target.value)} />
            </div>
          </Panel>
          <Panel>
            <PanelTitle aside={<span className="text-xs text-muted">{chosen.size} selected</span>}>Publications</PanelTitle>
            {pool.length === 0 ? (
              <Empty title="No saved publications.">Save papers from the <a href="/research/" className="text-cyan hover:underline">research explorer</a> to include them.</Empty>
            ) : (
              <ul className="max-h-80 overflow-y-auto scrollbar-thin space-y-2 pr-1">
                {pool.map((p) => {
                  const a = analysisFor(p);
                  return (
                    <li key={p.id} className="text-[13px]">
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input type="checkbox" className="accent-cyan h-4 w-4 mt-0.5" checked={chosen.has(p.id)} onChange={() => setChosen((s) => { const n = new Set(s); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n; })} />
                        <span className="text-soft line-clamp-2">{p.title}</span>
                      </label>
                      <div className="ml-6 mt-1">
                        {a ? <AiLabel /> : p.abstract ? (
                          <button className="text-xs text-[#b9a3ff] hover:underline inline-flex items-center gap-1" onClick={() => analyse(p)} disabled={!!analysing}>
                            <Sparkles size={11} /> {analysing === p.id ? "Analysing…" : "Add AI analysis"}
                          </button>
                        ) : <span className="text-xs text-muted">No abstract</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
          <Panel>
            <PanelTitle>Sections</PanelTitle>
            <div className="flex flex-wrap gap-1.5">
              {SECTION_KEYS.map(([k, l]) => (
                <button key={k} onClick={() => setSections((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })} aria-pressed={sections.has(k)} className={cx("rounded-full border px-2.5 py-1 text-xs", sections.has(k) ? "border-cyan/60 bg-cyan/10 text-cyan" : "border-line text-muted")}>{l}</button>
              ))}
            </div>
            {sections.has("background") && (
              <label className="block mt-4">
                <span className="text-[13px] text-muted">Scientific background (your text)</span>
                <textarea value={background} onChange={(e) => setBackground(e.target.value)} rows={4} className="mt-1.5 w-full rounded-lg bg-navy/70 border border-line p-3 text-sm" placeholder="Write a short background. Leave empty to omit." />
              </label>
            )}
            {sections.has("comparison") && (
              <div className="mt-4">
                {w.comparisons.length ? (
                  <Select label="Comparison to include" value={comparisonId} onChange={(e) => setComparisonId(e.target.value)}>
                    {w.comparisons.map((c) => <option key={c.id} value={c.id}>{c.papers.map((p) => p.title.slice(0, 30)).join(" vs ")}</option>)}
                  </Select>
                ) : <p className="text-xs text-muted">No comparisons yet. <a href="/compare/" className="text-cyan hover:underline">Create one</a>.</p>}
              </div>
            )}
            {sections.has("relationships") && <p className="text-xs text-muted mt-3">{graph ? `Uses your last knowledge-graph session (${graph.edges.length} relationships).` : "Explore the knowledge graph first to include relationships."}</p>}
            {sections.has("trials") && (
              <form className="flex gap-2 mt-4 items-end" onSubmit={(e) => { e.preventDefault(); void loadTrials(); }}>
                <div className="flex-1"><Input label="Trials for condition" value={trialQuery} onChange={(e) => setTrialQuery(e.target.value)} placeholder="e.g. asthma" /></div>
                <Button type="submit" disabled={trialsBusy}>{trialsBusy ? "…" : "Fetch"}</Button>
              </form>
            )}
          </Panel>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => run("pdf")} disabled={!!exporting || !model.sections.length && !model.references.length}><Download size={15} /> {exporting === "pdf" ? "Building PDF…" : "Download PDF"}</Button>
            <Button onClick={() => run("docx")} disabled={!!exporting || !model.sections.length && !model.references.length}><FileText size={15} /> {exporting === "docx" ? "Building…" : "Download DOCX"}</Button>
            <Button onClick={() => run("csv")} disabled={!!exporting || (!pubs.length && !trials.length)}>CSV data</Button>
          </div>
        </div>

        <section aria-label="Report preview" className="rounded-2xl bg-soft text-navy p-8 md:p-10 shadow-2xl min-h-[600px]">
          <div className="flex items-center justify-between border-b-2 border-cyan pb-3 mb-8">
            <span className="font-medium">SynBio<span className="text-[#00a8cc]">X</span></span>
            <span className="text-xs text-[#7a8496]">Where Science Connects</span>
          </div>
          <h2 className="font-serif text-3xl leading-tight">{title}</h2>
          {subtitle && <p className="text-[#505c73] mt-2">{subtitle}</p>}
          <p className="text-xs text-[#7a8496] mt-2 mb-8">Preview. Generated with SynBioX{author ? ` for ${author}` : ""}.</p>
          {model.sections.length === 0 && !model.references.length && <p className="text-[#505c73]">Select publications and sections to build your report.</p>}
          {model.sections.map((s) => (
            <div key={s.heading} className="mb-8">
              <h3 className="text-lg font-semibold border-t-2 border-cyan/70 pt-3 mb-3 inline-block">{s.heading}</h3>
              {s.blocks.map((b, i) =>
                b.type === "p" ? <p key={i} className="font-serif text-[15px] leading-relaxed mb-3">{b.text}</p>
                : b.type === "note" ? <p key={i} className="text-xs italic text-[#6e788c] mb-3">{b.text}</p>
                : b.type === "ai" ? <div key={i} className="border-l-2 border-violet pl-3 mb-3"><p className="text-[11px] font-semibold text-violet mb-1">AI-generated (Gemini)</p><p className="text-[14px] whitespace-pre-line">{b.text}</p></div>
                : b.type === "bullets" ? <ul key={i} className="list-disc pl-5 mb-3 text-[14px]">{b.items.map((it, j) => <li key={j}>{it}</li>)}</ul>
                : (
                  <div key={i} className="overflow-x-auto mb-3">
                    <table className="w-full text-[12.5px] border-collapse">
                      <thead><tr>{b.head.map((h) => <th key={h} className="text-left bg-[#ecf3fc] p-2 font-semibold">{h}</th>)}</tr></thead>
                      <tbody>{b.rows.map((r, j) => <tr key={j} className="border-b border-[#d2dae6] align-top">{r.map((c, k) => <td key={k} className="p-2">{c}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                ),
              )}
            </div>
          ))}
          {model.references.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold border-t-2 border-cyan/70 pt-3 mb-3 inline-block">References</h3>
              <ol className="text-[13px] space-y-2">
                {model.references.map((p, i) => <li key={p.id}>[{i + 1}] {citation(p)} <a href={p.url} className="text-[#0a87bf] break-all">{p.url}</a></li>)}
              </ol>
            </div>
          )}
          <p className="text-[11px] text-[#8793a8] mt-10 border-t border-[#d2dae6] pt-3">SynBioX by Rudra Labs. For education and research; not medical advice.</p>
          {pubs.some((p) => p.source === "PPR") && <Chip tone="warn" className="mt-3">Includes preprints that have not been peer reviewed</Chip>}
        </section>
      </div>
    </>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <ReportBuilder />
    </Suspense>
  );
}
