import { useState } from "react";
import { Link } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { loadMilestones } from "../lib/stats";
import { useAsync } from "../lib/data";
import { Callout, ErrorBox, Loading, Page, PageHeader } from "../components/ui";
import { DISC_COLORS } from "../lib/colors";
import { doiUrl } from "../lib/format";

export default function Timeline() {
  const corpus = useCorpus(); const s = useAsync(async () => corpus ? loadMilestones(corpus) : new Promise<never>(() => {}), [corpus]); const [disc, setDisc] = useState("");
  if (!corpus || s.status === "loading") return <Page><Loading /></Page>; if (s.status === "error") return <Page><ErrorBox message={s.error} retry={s.reload} /></Page>;
  const ds = corpus.manifest.disciplines; const list = s.data.milestones.filter(m => !disc || m.discipline === disc);
  return (<><PageHeader eyebrow="Research timeline" title="Landmark papers, in order">
    A short, hand-chosen set of influential papers. Each entry's title, year and authors were checked against Crossref or OpenAlex by DOI. The list is a selection, not a ranking of importance, and it leaves out far more than it includes.</PageHeader>
    <Page><div className="mb-4"><Callout title="Publication date is not discovery date">The date shown is when the paper was published. Experiments, observations or proofs often happened earlier, and ideas were often developed by many people before one paper. Where the underlying event date differs from publication, it is shown separately.</Callout></div>
      <div className="mb-6 flex flex-wrap gap-1.5" role="group" aria-label="Filter by discipline"><button className={`chip ${!disc ? "chip-on" : ""}`} onClick={() => setDisc("")}>All</button>{ds.map((d, i) => <button key={d.slug} className={`chip ${disc === d.slug ? "chip-on" : ""}`} aria-pressed={disc === d.slug} onClick={() => setDisc(disc === d.slug ? "" : d.slug)}><span className="h-2 w-2 rounded-full" style={{ background: DISC_COLORS[i] }} />{d.label}</button>)}</div>
      <ol className="relative ml-2 border-l border-line2 pl-6 md:ml-24">{list.map(m => { const di = ds.findIndex(d => d.slug === m.discipline); const yr = m.eventYear ?? m.year; return (
        <li key={m.doi} className="relative pb-8"><span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-void" style={{ background: DISC_COLORS[di] }} />
          <div className="mono absolute -left-[118px] top-0 hidden w-20 text-right text-lg text-bright md:block">{yr}</div><div className="mono text-lg text-bright md:hidden">{yr}</div>
          <article className="panel p-4"><h2 className="text-lg leading-snug">{m.title}</h2><p className="mt-1 text-sm text-silver">{m.why}</p>
            <p className="mt-2 text-xs text-mute">{m.authors.join(", ")}{m.nAuthors > m.authors.length ? ` and ${m.nAuthors - m.authors.length} more` : ""} · {m.venue || "venue not listed"} · published {m.year}{m.eventYear && m.eventYear !== m.year ? ` (event ${m.eventYear})` : ""}</p>
            <p className="mt-2 flex flex-wrap items-center gap-3 text-xs"><a href={doiUrl(m.doi)!} target="_blank" rel="noopener noreferrer">DOI {m.doi} ↗</a><span className="text-dim">verified via {m.verifiedBy}</span><Link to={`/search?q=${encodeURIComponent(m.doi)}&field=doi`}>In the index?</Link></p></article></li>); })}</ol>
      <p className="text-xs text-dim">Retrieved {s.data.retrieved}. {s.data.milestones.length} entries verified{s.data.dropped.length ? `, ${s.data.dropped.length} dropped for failing verification` : "; none failed verification"}. Descriptions are NeuroScope's own wording.</p></Page></>);
}
