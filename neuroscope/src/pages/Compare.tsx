import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { Graph } from "../lib/citations";
import { basket, useBasket } from "../lib/basket";
import { buildPaper, comparePair, cosine, type PairReport, type Paper } from "../lib/compare";
import { Callout, ErrorBox, Loading, Page, PageHeader, Tag, sourceName, typeName } from "../components/ui";
import { PaperPicker } from "../components/PaperPicker";
import { authorLine, fmt } from "../lib/format";

export default function Compare() {
  const corpus = useCorpus(); const b = useBasket(); const [sp, setSp] = useSearchParams();
  const urlIds = (sp.get("p") ?? "").split(",").filter(x => /^\d+$/.test(x)).map(Number).slice(0, 4);
  const ids = urlIds.length ? urlIds : b.slice(0, 4);
  const [papers, setPapers] = useState<Paper[]>([]); const [pairs, setPairs] = useState<PairReport[]>([]); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const key = ids.join(",");
  useEffect(() => {
    if (!corpus || ids.length < 1) { setPapers([]); setPairs([]); return; } let alive = true; setBusy(true); setErr(null); const g = new Graph(corpus);
    (async () => {
      await corpus.loadLsa();
      const ps: Paper[] = [];
      for (const i of ids) { const [card, detail, r, c] = await Promise.all([corpus.card(i), corpus.detail(i), g.refs(i), g.citedBy(i)]); if (card && detail) ps.push(buildPaper(card, detail, r.r, c, corpus.manifest.types, corpus.manifest.sources)); }
      const out: PairReport[] = [];
      for (let x = 0; x < ps.length; x++) for (let y = x + 1; y < ps.length; y++) { const va = corpus.docVector(ps[x].card.i), vb = corpus.docVector(ps[y].card.i); out.push(comparePair(ps[x], ps[y], va && vb ? cosine(va, vb) : null)); }
      return { ps, out };
    })().then(r => { if (alive) { setPapers(r.ps); setPairs(r.out); } }).catch(e => alive && setErr(e instanceof Error ? e.message : String(e))).finally(() => alive && setBusy(false));
    return () => { alive = false; };
  }, [corpus, key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!corpus) return <Page><Loading /></Page>;
  const set = (next: number[]) => setSp(next.length ? { p: next.join(",") } : {});
  const title = (i: number) => papers.find(p => p.card.i === i)?.card.t ?? `Paper ${i}`;
  const rows: [string, (p: Paper) => React.ReactNode][] = [
    ["Published", p => <span className="mono">{p.card.d}</span>], ["Venue", p => p.detail.vn || p.card.v || "Not listed"], ["Type and source", p => `${typeName(p.card.ty)} · ${sourceName(p.card.s)}`],
    ["Citations (provider)", p => <span className="mono">{p.card.c === null ? "n/a" : fmt(p.card.c)}</span>], ["Cited by (in index)", p => <span className="mono">{p.citedBy.length}</span>],
    ["Study kind", p => p.analysis.evidence.kind], ["Methods mentioned", p => p.analysis.methods.length ? <div className="flex flex-wrap gap-1">{p.analysis.methods.map(m => <Tag key={m} color="#22d3ee">{m}</Tag>)}</div> : <span className="text-dim">Not stated</span>],
    ["Sample sizes mentioned", p => p.analysis.sampleSizes.length ? p.analysis.sampleSizes.map(s => `${fmt(s.value)} ${s.unit}`).join(", ") : <span className="text-dim">Not stated</span>],
    ["Evidence wording", p => <span className="text-xs">{p.analysis.evidence.statement}</span>],
    ["Question / objective", p => sec(p, "question") ?? sec(p, "objectives")], ["Main findings (as reported)", p => sec(p, "findings")], ["Limitations stated", p => sec(p, "limitations")],
  ];
  return (<>
    <PageHeader eyebrow="Paper comparison lab" title="Compare papers side by side">
      Set up to four papers next to each other. The lab separates what each paper reports from what can be said about how they relate, and it only raises a possible disagreement when the evidence in the abstracts supports it.
    </PageHeader>
    <Page wide>
      <div className="mx-auto max-w-[1280px]">
        <div className="max-w-2xl"><PaperPicker onPick={c => set([...ids.filter(x => x !== c.i), c.i].slice(0, 4))} placeholder="Add a paper to compare (up to 4)" /></div>
        <div className="mt-3 flex flex-wrap gap-2">{ids.map(i => <span key={i} className="chip">{title(i).slice(0, 50)}<button aria-label={`Remove paper ${i}`} className="ml-1 text-mute hover:text-rose" onClick={() => { set(ids.filter(x => x !== i)); basket.remove(i); }}>×</button></span>)}
          {!urlIds.length && b.length > 0 && <span className="text-xs text-dim">Using your collection.</span>}</div>
        {err && <div className="mt-4"><ErrorBox message={err} /></div>}
        {ids.length < 2 && !busy && <div className="mt-6"><Callout title="Choose at least two papers">Search above, or add papers to your collection from any paper page, then return here.</Callout></div>}
        {busy && <Loading label="Comparing" />}
        {papers.length >= 2 && !busy && <>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-line scroll-thin"><table className="data min-w-[720px]" style={{ tableLayout: "fixed" }}>
            <thead><tr><th style={{ width: 150 }}></th>{papers.map(p => <th key={p.card.i} className="!normal-case !tracking-normal"><Link to={`/paper/${p.card.i}`} className="font-serif text-[15px] text-bright">{p.card.t}</Link><div className="mt-1 text-xs font-normal text-mute">{authorLine(p.card.a, p.card.n, 3)}</div></th>)}</tr></thead>
            <tbody>{rows.map(([l, f]) => <tr key={l}><td className="eyebrow !text-mute">{l}</td>{papers.map(p => <td key={p.card.i} className="text-sm leading-relaxed text-silver">{f(p)}</td>)}</tr>)}</tbody></table></div>
          <p className="mt-2 text-xs text-dim">Findings and limitations are quoted from abstracts and are the authors' claims. "Not stated" means the abstract is silent, not that the paper lacks it.</p>
          <h2 className="mt-10 text-2xl">How these papers relate</h2>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">{pairs.map(r => <section key={r.a + "-" + r.b} className="panel p-5">
            <h3 className="font-serif text-lg leading-snug text-bright">{title(r.a).slice(0, 60)} <span className="text-mute">↔</span> {title(r.b).slice(0, 60)}</h3>
            <dl className="mt-3 grid grid-cols-[170px_1fr] gap-y-1.5 text-sm text-mute"><dt>Wording similarity (LSA)</dt><dd className="mono text-silver">{r.similarity === null ? "n/a" : r.similarity.toFixed(2)}</dd><dt>Direct citation</dt><dd className="text-silver">{r.directCitation === "none" ? "Neither cites the other (within the index)" : r.directCitation}</dd>
              <dt>Shared references</dt><dd className="text-silver">{r.sharedRefs.length}</dd><dt>Shared topics</dt><dd className="text-silver">{r.sharedTopics.join("; ") || "none"}</dd><dt>Shared keywords</dt><dd className="text-silver">{r.sharedKeywords.join("; ") || "none"}</dd><dt>Shared authors</dt><dd className="text-silver">{r.sharedAuthors.join("; ") || "none"}</dd></dl>
            <div className={`mt-4 rounded-xl border p-3 text-sm leading-relaxed ${r.possibleDisagreements.length ? "border-amber/40 bg-amber/5" : "border-line bg-ink"}`}><b className="text-silver">{r.possibleDisagreements.length ? "Possible disagreement (needs reading)" : "Assessment"}</b><p className="mt-1 text-mute">{r.verdict}</p>
              {r.possibleDisagreements.map((d, i) => <div key={i} className="mt-2 grid gap-2 md:grid-cols-2 text-xs"><blockquote className="border-l-2 border-violet/50 pl-2 text-silver">{d.aSentence}<div className="text-dim">reads as: {d.aPolarity}</div></blockquote><blockquote className="border-l-2 border-cyan/50 pl-2 text-silver">{d.bSentence}<div className="text-dim">reads as: {d.bPolarity}</div></blockquote><div className="text-dim md:col-span-2">Shared terms: {d.shared.join(", ")}</div></div>)}</div></section>)}</div>
        </>}
      </div>
    </Page></>);
}
function sec(p: Paper, k: string): React.ReactNode { const s = p.analysis.sections.find(x => x.key === k); return s?.available ? <div className="flex flex-col gap-2">{s.extracts.slice(0, 2).map((e, i) => <span key={i}>{e.sentence}</span>)}</div> : <span className="text-dim">Not stated</span>; }
