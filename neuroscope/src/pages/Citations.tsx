import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { Graph } from "../lib/citations";
import type { Card } from "../lib/shared/types";
import { Callout, ErrorBox, Loading, Page, PageHeader, SourceLine, Stat, Tabs } from "../components/ui";
import { PaperPicker } from "../components/PaperPicker";
import { BasketButton } from "../components/BasketButton";
import { useBasket } from "../lib/basket";
import Chart, { axis } from "../components/Chart";
import { DISC_COLORS } from "../lib/colors";
import { download, fmt } from "../lib/format";

interface Info { card: Card; refs: Card[]; extRefs: number; citing: Card[]; secondOrder: number; lineage: Card[] }
type View = "overview" | "tree" | "lineage" | "compare";

export default function Citations() {
  const corpus = useCorpus(); const [sp, setSp] = useSearchParams(); const id = sp.get("paper"); const [view, setView] = useState<View>("overview");
  const [info, setInfo] = useState<Info | null>(null); const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!corpus || !id || !/^\d+$/.test(id)) { setInfo(null); return; } let alive = true; setInfo(null); setErr(null); const g = new Graph(corpus); const n = Number(id);
    (async () => {
      if (n >= corpus.n) throw new Error("There is no paper with that identifier in the index.");
      const [r, cit] = await Promise.all([g.refs(n), g.citedBy(n)]);
      const chain = (await g.lineage(n, 6))[0] ?? [n];
      const second = new Set<number>(); await Promise.all(cit.slice(0, 200).map(async c => { for (const x of await g.citedBy(c)) if (x !== n) second.add(x); }));
      const cards = await corpus.cards([...new Set([n, ...r.r, ...cit, ...chain])]);
      const pick = (a: number[]) => a.map(x => cards.get(x)).filter((x): x is Card => !!x);
      return { card: cards.get(n)!, refs: pick(r.r).sort((a, b) => b.y - a.y), extRefs: r.x, citing: pick(cit).sort((a, b) => a.y - b.y), secondOrder: second.size, lineage: pick(chain) } as Info;
    })().then(v => alive && setInfo(v)).catch(e => alive && setErr(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, [corpus, id]);
  if (!corpus) return <Page><Loading label="Loading" /></Page>;

  return (
    <>
      <PageHeader eyebrow="Citation network explorer" title="Follow the trail of citations">
        See what a paper builds on, what built on it, and how ideas descend. Citations are measured within the index only, so counts are lower than the provider's global totals.
      </PageHeader>
      <Page>
        <div className="max-w-2xl"><PaperPicker onPick={c => setSp({ paper: String(c.i) })} /></div>
        {err && <div className="mt-4"><ErrorBox message={err} /></div>}
        {!id && !err && <div className="mt-6"><Callout title="Choose a paper">Search above, or open any paper and choose "Citation explorer". Try <Link to="/citations?paper=3328">a highly cited methods paper</Link>.</Callout></div>}
        {id && !info && !err && <Loading label="Tracing citations" />}
        {info && <>
          <header className="mt-6"><h2 className="max-w-4xl text-2xl leading-snug"><Link to={`/paper/${info.card.i}`} className="text-bright">{info.card.t}</Link></h2>
            <p className="mt-1 text-sm text-mute">{info.card.y} · {info.card.v || "venue not listed"}</p><div className="mt-3"><BasketButton id={info.card.i} /></div></header>
          <section className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
            <Stat label="Cited (provider)" value={info.card.c === null ? "n/a" : fmt(info.card.c)} note="global count" /><Stat label="Cited by (index)" value={info.citing.length} note="direct, in this sample" />
            <Stat label="Second-order reach" value={fmt(info.secondOrder)} note="cite the citing papers" /><Stat label="References (index)" value={info.refs.length} note={`${fmt(info.extRefs)} outside`} /><Stat label="Lineage depth" value={info.lineage.length} note="generations back" /></section>
          <div className="mt-4"><Callout title="Interpreting this">Citation count measures how often a paper has been cited, which reflects visibility, field size and age. It is not a measure of quality or truth. A paper can be cited because it is wrong, or ignored and later proven right.</Callout></div>
          <div className="mt-6"><Tabs label="Citation views" value={view} onChange={setView} tabs={[{ id: "overview", label: "Cited by and references" }, { id: "tree", label: "Citation tree" }, { id: "lineage", label: "Lineage" }, { id: "compare", label: "Compare timelines" }]} /></div>
          {view === "overview" && <Overview info={info} labels={corpus.manifest.disciplines.map(d => d.label)} />}
          {view === "tree" && <TreeView root={info.card} />}
          {view === "lineage" && <Lineage chain={info.lineage} />}
          {view === "compare" && <CompareTimelines base={info.card} />}
        </>}
      </Page>
    </>
  );
}

function Overview({ info, labels }: { info: Info; labels: string[] }) {
  const y0 = Math.min(info.card.y, ...info.citing.map(c => c.y)); const y1 = Math.max(...info.citing.map(c => c.y), info.card.y);
  const years = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i); const byY = new Map<number, number>(); info.citing.forEach(c => byY.set(c.y, (byY.get(c.y) ?? 0) + 1));
  const byD = new Map<number, number>(); info.citing.forEach(c => byD.set(c.k, (byD.get(c.k) ?? 0) + 1));
  return (<div className="mt-5 grid gap-5 lg:grid-cols-2">
    <section className="panel p-5"><h3 className="text-xl">Cited by ({info.citing.length})</h3>
      {info.citing.length > 0 ? <><Chart ariaLabel="Citing papers per year in the index" height={200} option={{ grid: { top: 10 }, xAxis: axis({ type: "category", data: years.map(String) }), yAxis: axis({ type: "value", minInterval: 1 }), series: [{ type: "bar", data: years.map(y => byY.get(y) ?? 0), itemStyle: { color: "#8b5cf6" } }] }} />
        <div className="mt-2 flex flex-wrap gap-1.5 text-xs">{[...byD].sort((a, b) => b[1] - a[1]).map(([k, n]) => <span key={k} className="chip"><span className="h-2 w-2 rounded-full" style={{ background: DISC_COLORS[k] }} />{labels[k]} {n}</span>)}</div>
        <ol className="mt-3 flex max-h-[420px] flex-col gap-2 overflow-auto scroll-thin">{info.citing.slice().reverse().map(c => <li key={c.i} className="text-sm"><Link to={`/paper/${c.i}`} className="text-bright">{c.t}</Link> <span className="text-mute">· {c.y}</span></li>)}</ol>
        <button className="btn mt-3" onClick={() => download(`citing-${info.card.i}.csv`, ["id,title,year,doi", ...info.citing.map(c => `${c.i},"${c.t.replace(/"/g, '""')}",${c.y},${c.doi ?? ""}`)].join("\n"), "text/csv")}>Export CSV</button></>
        : <p className="mt-3 text-sm text-mute">No paper in this index cites this one. That says nothing about the paper's global citations; the index is a sample.</p>}
      <SourceLine>Source: in-index citation links built from OpenAlex reference lists. Direction: citing → cited.</SourceLine></section>
    <section className="panel p-5"><h3 className="text-xl">References in the index ({info.refs.length})</h3>
      <p className="mt-1 text-sm text-mute">{fmt(info.extRefs)} further references point to works outside the index and are not shown.</p>
      <ol className="mt-3 flex max-h-[560px] flex-col gap-2 overflow-auto scroll-thin">{info.refs.map(c => <li key={c.i} className="text-sm"><Link to={`/paper/${c.i}`} className="text-bright">{c.t}</Link> <span className="text-mute">· {c.y} · {c.c === null ? "n/a" : fmt(c.c)} cites</span></li>)}{!info.refs.length && <li className="text-sm text-mute">No references link to indexed works.</li>}</ol></section>
  </div>);
}

function TreeNode({ card, dir, depth }: { card: Card; dir: "refs" | "cites"; depth: number }) {
  const corpus = useCorpus()!; const [open, setOpen] = useState(false); const [kids, setKids] = useState<Card[] | null>(null);
  const toggle = async () => { if (!open && !kids) { const g = new Graph(corpus); const ids = dir === "refs" ? (await g.refs(card.i)).r : await g.citedBy(card.i); const m = await corpus.cards(ids); setKids([...m.values()].sort((a, b) => (b.c ?? 0) - (a.c ?? 0)).slice(0, 25)); } setOpen(o => !o); };
  return (<li>
    <div className="flex items-start gap-2 py-1"><button className="mono mt-0.5 h-5 w-5 shrink-0 rounded border border-line2 text-xs text-mute hover:text-bright" aria-expanded={open} aria-label={`${open ? "Collapse" : "Expand"} ${card.t}`} onClick={toggle}>{open ? "−" : "+"}</button>
      <div className="text-sm"><Link to={`/paper/${card.i}`} className="text-bright">{card.t}</Link> <span className="text-mute">· {card.y} · {card.c === null ? "n/a" : fmt(card.c)} cites</span></div></div>
    {open && kids && <ul className="ml-3 border-l border-line pl-4">{kids.length ? kids.map(k => <TreeNode key={k.i} card={k} dir={dir} depth={depth + 1} />) : <li className="py-1 text-xs text-dim">None in this index.</li>}</ul>}
  </li>);
}
function TreeView({ root }: { root: Card }) {
  const [dir, setDir] = useState<"refs" | "cites">("cites");
  return (<section className="panel mt-5 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl">Citation tree</h3>
    <Tabs label="Tree direction" value={dir} onChange={setDir} tabs={[{ id: "cites", label: "Who cites it (descendants)" }, { id: "refs", label: "What it cites (ancestors)" }]} /></div>
    <p className="mt-2 text-xs text-mute">Expand any paper to see the next generation. Up to 25 most-cited entries are shown per level.</p>
    <ul key={dir} className="mt-3"><TreeNode card={root} dir={dir} depth={0} /></ul></section>);
}
function Lineage({ chain }: { chain: Card[] }) {
  return (<section className="panel mt-5 p-5"><h3 className="text-xl">Lineage of references</h3>
    <p className="mt-1 text-sm text-mute">Starting from this paper, each step follows the earliest-published reference found in the index (ties broken by citations). It traces one trail toward the foundations, not the whole history, and not the only possible path.</p>
    <ol className="mt-4 flex flex-col">{chain.map((c, i) => <li key={c.i} className="relative flex gap-4 pb-5"><div className="flex flex-col items-center"><span className="mono flex h-8 w-8 items-center justify-center rounded-full border border-violet/60 text-xs text-violet2">{c.y}</span>{i < chain.length - 1 && <span className="mt-1 w-px flex-1 bg-line2" />}</div>
      <div><Link to={`/paper/${c.i}`} className="font-serif text-lg text-bright">{c.t}</Link><div className="text-xs text-mute">{i === 0 ? "This paper" : "cited by the paper above"} · {c.c === null ? "n/a" : fmt(c.c)} citations</div></div></li>)}</ol>
    {chain.length < 2 && <p className="text-sm text-mute">No in-index references to follow from this paper.</p>}</section>);
}
function CompareTimelines({ base }: { base: Card }) {
  const corpus = useCorpus()!; const basket = useBasket(); const [ids, setIds] = useState<number[]>([base.i]);
  const [series, setSeries] = useState<{ card: Card; byYear: Record<number, number> }[]>([]);
  useEffect(() => { const g = new Graph(corpus); let alive = true; (async () => { const cs = await corpus.cards(ids); const out = []; for (const i of ids) { const c = cs.get(i); if (!c) continue; const cit = [...(await corpus.cards(await g.citedBy(i))).values()]; const by: Record<number, number> = {}; cit.forEach(x => { by[x.y] = (by[x.y] ?? 0) + 1; }); out.push({ card: c, byYear: by }); } if (alive) setSeries(out); })(); return () => { alive = false; }; }, [ids, corpus]);
  const all = series.flatMap(s => Object.keys(s.byYear).map(Number)); const y0 = Math.min(...series.map(s => s.card.y), ...(all.length ? all : [base.y])); const y1 = Math.max(...all, base.y); const years = Array.from({ length: Math.max(1, y1 - y0 + 1) }, (_, i) => y0 + i);
  return (<section className="panel mt-5 p-5"><h3 className="text-xl">Citation timelines</h3>
    <p className="mt-1 text-sm text-mute">Citing papers per year within the index. Add papers from your collection to compare. Papers of different ages and fields are not directly comparable.</p>
    <div className="mt-3 flex flex-wrap gap-2">{basket.filter(b => !ids.includes(b)).slice(0, 8).map(b => <button key={b} className="chip" onClick={() => setIds([...ids, b].slice(0, 5))}>+ paper {b}</button>)}{ids.length > 1 && <button className="chip" onClick={() => setIds([base.i])}>Reset</button>}{basket.length === 0 && <span className="text-xs text-dim">Your collection is empty. Use “Add to collection” on paper pages.</span>}</div>
    <Chart ariaLabel="Line chart comparing citing papers per year" height={320} option={{ legend: { data: series.map(s => s.card.t.slice(0, 40)) }, grid: { top: 56 }, xAxis: axis({ type: "category", data: years.map(String) }), yAxis: axis({ type: "value", minInterval: 1 }), series: series.map((s, k) => ({ name: s.card.t.slice(0, 40), type: "line", symbol: "circle", symbolSize: 5, data: years.map(y => s.byYear[y] ?? 0), lineStyle: { width: 2, color: DISC_COLORS[(k * 3) % 13] }, itemStyle: { color: DISC_COLORS[(k * 3) % 13] } })) }} />
    <SourceLine>Source: in-index citation links. Counts reflect the sample, not global citations.</SourceLine></section>);
}
