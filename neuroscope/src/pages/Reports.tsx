import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { Graph } from "../lib/citations";
import { basket, useBasket } from "../lib/basket";
import { buildPaper, comparePair, cosine, type PairReport, type Paper } from "../lib/compare";
import { SECTION_LABELS, auditReport, buildReport, inlineText, reportMarkdown, type SectionId } from "../lib/report";
import { Callout, Loading, Page, PageHeader } from "../components/ui";
import { PaperPicker } from "../components/PaperPicker";
import { download } from "../lib/format";

export default function Reports() {
  const corpus = useCorpus(); const ids = useBasket();
  const [papers, setPapers] = useState<Paper[]>([]); const [pairs, setPairs] = useState<PairReport[]>([]); const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("Research report"); const [author, setAuthor] = useState(""); const [note, setNote] = useState(""); const [exporting, setExporting] = useState<"" | "pdf" | "docx">(""); const [err, setErr] = useState("");
  const [on, setOn] = useState<Record<SectionId, boolean>>({ scope: true, papers: true, reported: true, comparison: true, disagreements: true, caveats: true });
  const key = ids.join(",");
  useEffect(() => {
    if (!corpus || !ids.length) { setPapers([]); setPairs([]); return; } let alive = true; setBusy(true); const g = new Graph(corpus);
    (async () => { await corpus.loadLsa(); const ps: Paper[] = [];
      for (const i of ids) { const [card, detail, r, c] = await Promise.all([corpus.card(i), corpus.detail(i), g.refs(i), g.citedBy(i)]); if (card && detail) ps.push(buildPaper(card, detail, r.r, c, corpus.manifest.types, corpus.manifest.sources)); }
      const out: PairReport[] = []; for (let x = 0; x < ps.length && x < 6; x++) for (let y = x + 1; y < ps.length && y < 6; y++) { const a = corpus.docVector(ps[x].card.i), b = corpus.docVector(ps[y].card.i); out.push(comparePair(ps[x], ps[y], a && b ? cosine(a, b) : null)); }
      return { ps, out }; })().then(r => { if (alive) { setPapers(r.ps); setPairs(r.out); } }).finally(() => alive && setBusy(false));
    return () => { alive = false; };
  }, [corpus, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const report = useMemo(() => corpus && papers.length ? buildReport(papers, pairs, { title, author, note, sections: on, indexBuilt: corpus.manifest.retrieved, indexWorks: corpus.manifest.counts.works, types: corpus.manifest.types, sources: corpus.manifest.sources }) : null, [corpus, papers, pairs, title, author, note, on]);
  const audit = useMemo(() => report ? auditReport(report, papers) : null, [report, papers]);
  if (!corpus) return <Page><Loading /></Page>;
  const doExport = async (kind: "pdf" | "docx") => { if (!report) return; setExporting(kind); setErr(""); try { const m = await import("../lib/reportExport"); const base = (title.trim() || "neuroscope-report").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "report"; await (kind === "pdf" ? m.exportPdf(report, base + ".pdf") : m.exportDocx(report, base + ".docx")); } catch (e) { setErr("Export failed: " + (e instanceof Error ? e.message : String(e))); } finally { setExporting(""); } };

  return (<><PageHeader eyebrow="Report studio" title="Turn a collection into a sourced report">
    Collect papers, choose what to include, and export a PDF or Word document. The report is assembled from each paper's metadata and quoted abstract sentences; every statement carries a citation, and the studio checks that each citation resolves and each quote is verbatim.</PageHeader>
    <Page wide><div className="mx-auto grid max-w-[1280px] gap-6 lg:grid-cols-[340px_1fr]">
      <aside className="flex flex-col gap-5">
        <section className="panel p-4"><h2 className="text-lg">Your collection ({ids.length}/{basket.max})</h2><div className="mt-3"><PaperPicker onPick={c => basket.add(c.i)} placeholder="Add a paper" /></div>
          <ul className="mt-3 flex flex-col gap-1.5">{papers.map((p, i) => <li key={p.card.i} className="flex items-start gap-2 text-sm"><span className="mono text-violet2">[{i + 1}]</span><span className="flex-1 text-silver">{p.card.t}</span><button className="text-mute hover:text-rose" aria-label={`Remove ${p.card.t}`} onClick={() => basket.remove(p.card.i)}>×</button></li>)}</ul>
          {ids.length === 0 && <p className="mt-3 text-xs text-dim">Empty. Add papers here or with “Add to collection” on any paper page. <Link to="/search">Search</Link></p>}
          {ids.length > 0 && <button className="mt-3 text-xs text-mute hover:text-rose" onClick={() => basket.clear()}>Clear collection</button>}</section>
        <section className="panel p-4"><h2 className="text-lg">Report details</h2>
          <label className="mt-3 block text-xs text-mute">Title<input className="input mt-1" value={title} maxLength={140} onChange={e => setTitle(e.target.value)} /></label>
          <label className="mt-3 block text-xs text-mute">Author (optional)<input className="input mt-1" value={author} maxLength={120} onChange={e => setAuthor(e.target.value)} /></label>
          <label className="mt-3 block text-xs text-mute">Your note (optional, shown as uncited author text)<textarea className="input mt-1 min-h-24" value={note} maxLength={2000} onChange={e => setNote(e.target.value)} /></label>
          <fieldset className="mt-3"><legend className="text-xs text-mute">Sections</legend>{(Object.keys(SECTION_LABELS) as SectionId[]).map(k => <label key={k} className="mt-1.5 flex items-center gap-2 text-sm text-silver"><input type="checkbox" checked={on[k]} onChange={e => setOn(s => ({ ...s, [k]: e.target.checked }))} />{SECTION_LABELS[k]}</label>)}</fieldset></section>
        <section className="panel p-4"><h2 className="text-lg">Export</h2><div className="mt-3 grid grid-cols-2 gap-2"><button className="btn btn-primary justify-center" disabled={!report || !!exporting} onClick={() => doExport("pdf")}>{exporting === "pdf" ? "Building…" : "PDF"}</button><button className="btn justify-center" disabled={!report || !!exporting} onClick={() => doExport("docx")}>{exporting === "docx" ? "Building…" : "Word (.docx)"}</button></div>
          <button className="btn mt-2 w-full justify-center" disabled={!report} onClick={() => report && download("neuroscope-report.md", reportMarkdown(report), "text/markdown")}>Markdown</button>
          {err && <p role="alert" className="mt-2 text-xs text-rose">{err}</p>}
          <p className="mt-2 text-[11px] leading-relaxed text-dim">PDF uses a standard Latin font, so some special symbols are transliterated (for example Greek letters become words). Word keeps every character.</p></section>
      </aside>

      <section aria-label="Report preview" className="min-w-0">
        {busy && <Loading label="Preparing the report" />}
        {!ids.length && !busy && <Callout title="Start by collecting papers">Add at least one paper. Two or more unlock the comparison and disagreement sections.</Callout>}
        {report && audit && <>
          <div className={`mb-4 rounded-xl border p-3 text-sm ${audit.ok ? "border-emerald-500/40 bg-emerald-500/5" : "border-rose/40 bg-rose/5"}`} role="status">
            <b className={audit.ok ? "text-emerald-300" : "text-rose"}>{audit.ok ? "Traceability check passed" : "Traceability check failed"}</b>
            <span className="text-mute"> · {audit.citations} citations all resolve to a listed reference · {audit.quotes} quoted sentences {audit.quotesNotVerbatim.length ? `(${audit.quotesNotVerbatim.length} not verbatim)` : "verified word-for-word against the abstracts"}.</span></div>
          <article className="rounded-2xl border border-line bg-[#f7f6fd] p-8 text-[#1c2040] shadow-2xl md:p-12">
            <h2 className="!font-serif text-3xl font-semibold !text-[#14143a]">{report.title}</h2>{report.author && <p className="mt-1 text-[#5a6290]">{report.author}</p>}
            <p className="mt-1 text-xs italic text-[#5a6290]">Generated {report.generated.slice(0, 10)} with NeuroScope · index built {report.indexBuilt}</p>
            {report.sections.map(s => <section key={s.id} className="mt-7"><h3 className="!font-serif text-xl !text-[#3c28a0]">{s.heading}</h3>
              {s.blocks.map((b, i) => b.t === "p" ? <p key={i} className="mt-2 text-[15px] leading-relaxed">{inlineText(b.inl)}</p>
                : b.t === "quote" ? <blockquote key={i} className="mt-2 border-l-4 border-violet pl-4 text-sm italic leading-relaxed text-[#3c426e]"><span className="not-italic text-[#5a6290]">{b.label}: </span>“{b.text}” [{b.cite}]</blockquote>
                : b.t === "ul" ? <ul key={i} className="mt-2 list-disc pl-5 text-[15px] leading-relaxed">{b.items.map((it, j) => <li key={j}>{inlineText(it)}</li>)}</ul>
                : b.t === "note" ? <p key={i} className="mt-2 text-xs italic text-[#6e7496]">{b.text}</p>
                : <div key={i} className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{b.head.map(h => <th key={h} className="bg-[#ece9fc] p-2">{h}</th>)}</tr></thead><tbody>{b.rows.map((r, j) => <tr key={j} className="border-b border-[#d2d4e6]">{r.map((c, k) => <td key={k} className="p-2 align-top">{c}</td>)}</tr>)}</tbody></table></div>)}</section>)}
            <section className="mt-7"><h3 className="!font-serif text-xl !text-[#3c28a0]">References</h3><ol className="mt-2 flex flex-col gap-1.5 text-sm">{report.references.map(r => <li key={r.n}>[{r.n}] {r.authors} ({r.year}). <i>{r.title}</i>.{r.venue ? ` ${r.venue}.` : ""} {r.doi && <a className="!text-[#2563eb]" href={`https://doi.org/${r.doi}`} target="_blank" rel="noopener noreferrer">https://doi.org/{r.doi}</a>}</li>)}</ol></section>
          </article></>}
      </section></div></Page></>);
}
