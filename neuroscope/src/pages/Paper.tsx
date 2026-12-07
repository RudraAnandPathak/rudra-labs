import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { Graph } from "../lib/citations";
import { analyzeAbstract } from "../lib/shared/analysis";
import type { Card, Detail, RefsEntry } from "../lib/shared/types";
import { Callout, DisciplineTag, ErrorBox, Loading, Page, PaperMeta, Tag, sourceName, typeName } from "../components/ui";
import { BasketButton } from "../components/BasketButton";
import { doiUrl, fmt } from "../lib/format";

interface Data { card: Card; detail: Detail; refs: RefsEntry; refCards: Card[]; citing: Card[]; similar: { card: Card; score: number }[]; extTop: { oa: string; t: string; y: number | null; doi: string | null; c: number | null }[]; instNames: string[][] }

export default function Paper() {
  const { id } = useParams(); const corpus = useCorpus(); const n = Number(id);
  const [d, setD] = useState<Data | null>(null); const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!corpus) return; let alive = true; setD(null); setErr(null);
    (async () => {
      if (!Number.isInteger(n) || n < 0 || n >= corpus.n) throw new Error("There is no paper with that identifier in the index.");
      const g = new Graph(corpus);
      const [card, detail, refs, citedBy, sim] = await Promise.all([corpus.card(n), corpus.detail(n), g.refs(n), g.citedBy(n), g.similar(n)]);
      if (!card || !detail) throw new Error("This record could not be loaded.");
      const need = [...new Set([...refs.r, ...citedBy.slice(0, 30), ...sim.slice(0, 8).map(s => s.id)])];
      const cards = await corpus.cards(need);
      const ext = await g.external();
      const extTop = refs.e.map(oa => ({ oa, e: ext[oa] })).filter(x => x.e).map(x => ({ oa: x.oa, t: x.e![0], y: x.e![1], doi: x.e![2], c: x.e![3] })).sort((a, b) => (b.c ?? 0) - (a.c ?? 0));
      const meta = await corpus.json<[string, string, string][]>("/data/meta-institutions.json");
      const instNames = detail.au.map(a => a[2].map(i => meta[i]?.[1]).filter(Boolean) as string[]);
      const pick = (ids: number[]) => ids.map(i => cards.get(i)).filter((x): x is Card => !!x);
      return { card, detail, refs, refCards: pick(refs.r).sort((a, b) => b.y - a.y), citing: pick(citedBy.slice(0, 30)).sort((a, b) => (b.c ?? 0) - (a.c ?? 0)), similar: sim.slice(0, 8).map(s => ({ card: cards.get(s.id)!, score: s.score })).filter(s => s.card), extTop, instNames } as Data;
    })().then(r => alive && setD(r)).catch(e => alive && setErr(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, [corpus, n]);

  const analysis = useMemo(() => d ? analyzeAbstract(d.detail.ab, { type: corpus?.manifest.types[d.card.ty], venue: d.card.v, source: corpus?.manifest.sources[d.card.s] }) : null, [d, corpus]);
  if (err) return <Page><div className="pt-12"><ErrorBox message={err} /><Link className="btn mt-4" to="/search">Back to search</Link></div></Page>;
  if (!corpus || !d || !analysis) return <Page><Loading label="Loading paper" /></Page>;
  const { card: c, detail: dt } = d; const doi = doiUrl(c.doi);
  const ids = dt.ids || {};

  return (
    <Page>
      <article className="pt-10">
        <div className="eyebrow">Paper intelligence</div>
        <h1 className="mt-2 max-w-4xl text-3xl leading-tight md:text-4xl">{c.t}</h1>
        <p className="mt-3 max-w-4xl text-silver">
          {dt.au.length ? dt.au.slice(0, 12).map((a, i) => <span key={i}>{i > 0 && ", "}<Link to={`/search?q=${encodeURIComponent(a[0])}&field=author`}>{a[0]}</Link>{d.instNames[i]?.length ? <sup className="text-dim" title={d.instNames[i].join("; ")}> ◦</sup> : null}</span>) : "Authors not listed"}
          {dt.au.length > 12 && <span className="text-mute"> and {c.n - 12} more</span>}
        </p>
        <PaperMeta c={c} />
        <div className="mt-4 flex flex-wrap gap-2">
          <BasketButton id={c.i} />
          <Link className="btn" to={`/graph?paper=${c.i}`}>Open in knowledge graph</Link>
          <Link className="btn" to={`/citations?paper=${c.i}`}>Citation explorer</Link>
          {doi && <a className="btn" href={doi} target="_blank" rel="noopener noreferrer">DOI ↗</a>}
          {dt.url && dt.url !== doi && <a className="btn" href={dt.url} target="_blank" rel="noopener noreferrer">Source ↗</a>}
        </div>
      </article>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-6">
          <section className="panel p-5" aria-labelledby="abs"><h2 id="abs" className="text-xl">Abstract</h2>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-silver">{dt.ab}</p>
            <p className="mt-3 text-xs text-dim">Text as supplied by {sourceName(c.s)}. NeuroScope reads abstracts only, not full texts.</p></section>

          <section className="panel p-5" aria-labelledby="struct"><h2 id="struct" className="text-xl">Structured reading</h2>
            <p className="mt-1 text-sm text-mute">Sentences below are quoted from the abstract and placed by cue words{analysis.structured ? " and the abstract's own section headings" : ""}. They are what the authors report, not established fact. "Not stated" means the abstract does not say.</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {analysis.sections.map(s => (
                <div key={s.key} className={`rounded-xl border p-3 ${s.available ? "border-line2" : "border-line bg-ink/60"}`}>
                  <div className="eyebrow">{s.label}</div>
                  {s.available ? s.extracts.map((e, i) => <blockquote key={i} className="mt-2 border-l-2 border-violet/50 pl-3 text-sm leading-relaxed text-silver">{e.sentence}<div className="mt-1 text-[11px] text-dim">{e.basis === "labelled" ? "from labelled section" : `matched wording: ${e.cues.join(", ")}`}</div></blockquote>)
                    : <p className="mt-2 text-sm text-dim">{s.note}</p>}
                </div>))}
            </div>
          </section>

          <section className="panel p-5" aria-labelledby="ev"><h2 id="ev" className="text-xl">How to weigh this paper</h2>
            <p className="mt-2 text-sm leading-relaxed text-silver">{analysis.evidence.statement}</p>
            <div className="mt-3 flex flex-wrap gap-2"><Tag>{analysis.evidence.kind}</Tag>{analysis.methods.map(m => <Tag key={m} color="#22d3ee">{m}</Tag>)}</div>
            {analysis.sampleSizes.length > 0 && <div className="mt-3 text-sm text-mute">Sample sizes mentioned: {analysis.sampleSizes.map((s, i) => <span key={i} className="mono mr-3 text-silver" title={s.sentence}>{fmt(s.value)} {s.unit}</span>)}</div>}
            {analysis.evidence.hedges.length > 0 && <p className="mt-2 text-xs text-mute">Cautious wording found: {analysis.evidence.hedges.join(", ")}.</p>}
            {analysis.evidence.strong.length > 0 && <p className="mt-1 text-xs text-mute">Strong wording found: {analysis.evidence.strong.join(", ")}. Strong wording is the authors' framing, not proof.</p>}
            <ul className="mt-3 list-disc pl-5 text-xs leading-relaxed text-mute">{analysis.evidence.caveats.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </section>

          <section className="panel p-5" aria-labelledby="refs"><h2 id="refs" className="text-xl">References</h2>
            <p className="mt-1 text-sm text-mute">{dt.nref !== null ? `${fmt(dt.nref)} references listed by the source. ` : "Reference count not available. "}{d.refCards.length} of them are in this index and linked below; {fmt(d.refs.x)} point outside it.</p>
            <ol className="mt-3 flex flex-col gap-2">{d.refCards.map(r => <li key={r.i} className="text-sm"><Link to={`/paper/${r.i}`} className="text-bright">{r.t}</Link> <span className="text-mute">· {r.y} · {r.c === null ? "n/a" : fmt(r.c)} cites</span></li>)}</ol>
            {d.extTop.length > 0 && <details className="mt-4"><summary className="cursor-pointer text-sm text-violet2">Most-cited references outside the index ({d.extTop.length})</summary>
              <ul className="mt-2 flex flex-col gap-1.5 text-sm text-mute">{d.extTop.slice(0, 20).map(e => <li key={e.oa}>{e.doi ? <a href={doiUrl(e.doi)!} target="_blank" rel="noopener noreferrer">{e.t}</a> : e.t} <span className="text-dim">· {e.y ?? "n.d."} · {e.c === null ? "n/a" : fmt(e.c)} cites</span></li>)}</ul>
              <p className="mt-2 text-xs text-dim">Only the most frequently referenced outside works carry titles here; the rest are counted but not named.</p></details>}
            {d.refs.r.length === 0 && d.refs.x === 0 && <p className="mt-3 text-sm text-dim">No reference list is available for this record.</p>}
          </section>

          <section className="panel p-5" aria-labelledby="cit"><h2 id="cit" className="text-xl">Cited by (within the index)</h2>
            <p className="mt-1 text-sm text-mute">{d.citing.length ? `${d.citing.length === 30 ? "Top 30 by citations" : d.citing.length + " paper" + (d.citing.length === 1 ? "" : "s")} in this index cite this paper.` : "No paper in this index cites this one."} The provider reports {c.c === null ? "no citation count" : <b className="mono text-silver">{fmt(c.c)}</b>} overall; the index is only a sample, so its internal count is lower. Citation counts reflect attention, not quality.</p>
            <ol className="mt-3 flex flex-col gap-2">{d.citing.map(r => <li key={r.i} className="text-sm"><Link to={`/paper/${r.i}`} className="text-bright">{r.t}</Link> <span className="text-mute">· {r.y}</span></li>)}</ol>
          </section>
        </div>

        <aside className="flex flex-col gap-6" aria-label="Record details">
          <section className="panel p-5 text-sm"><h2 className="text-lg">Record</h2>
            <dl className="mt-3 grid grid-cols-[110px_1fr] gap-y-2 text-mute">
              <dt>Discipline</dt><dd><DisciplineTag k={c.k} /></dd>
              <dt>Published</dt><dd className="mono text-silver">{c.d}</dd>
              <dt>Venue</dt><dd className="text-silver">{dt.vn || c.v || "Not listed"}</dd>
              <dt>Type</dt><dd className="text-silver">{typeName(c.ty)}</dd>
              <dt>DOI</dt><dd className="mono break-all text-silver">{c.doi ?? "none"}</dd>
              <dt>Access</dt><dd className="text-silver">{c.oa ? "Open access" : "Not marked open"}{dt.lic ? ` · ${dt.lic}` : ""}</dd>
              <dt>Source</dt><dd className="text-silver">{sourceName(c.s)}</dd>
              {Object.entries(ids).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd className="mono break-all text-silver">{v}</dd></Fragment>)}
            </dl>
            <p className="mt-3 text-[11px] leading-relaxed text-dim">Publication date is when the paper appeared, not when a result was obtained or discovered.</p>
          </section>
          {(dt.tp.length > 0 || dt.kw.length > 0) && <section className="panel p-5"><h2 className="text-lg">Topics and keywords</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">{dt.tp.map(t => <Link key={t} to={`/search?q=${encodeURIComponent(t)}`} className="hover:no-underline"><Tag color="#34d399">{t}</Tag></Link>)}{dt.kw.slice(0, 14).map(t => <Link key={t} to={`/search?q=${encodeURIComponent(t)}`} className="hover:no-underline"><Tag>{t}</Tag></Link>)}</div>
            <p className="mt-2 text-[11px] text-dim">Assigned by the data provider's classifier; not verified by NeuroScope.</p></section>}
          <section className="panel p-5"><h2 className="text-lg">Related by wording</h2>
            <p className="mt-1 text-xs text-mute">Nearest neighbours by LSA similarity. This is shared vocabulary, <b>not</b> citation.</p>
            <ol className="mt-3 flex flex-col gap-2.5">{d.similar.map(s => <li key={s.card.i} className="text-sm"><Link to={`/paper/${s.card.i}`} className="text-bright">{s.card.t}</Link><div className="mono text-[11px] text-dim">{s.card.y} · similarity {s.score.toFixed(2)}</div></li>)}</ol></section>
        </aside>
      </div>
      <div className="mt-8"><Callout title="Reading note">Everything above is derived from metadata and the abstract. A paper's conclusion is the authors' claim; it becomes an established finding only when independent work reproduces and builds on it.</Callout></div>
    </Page>
  );
}
